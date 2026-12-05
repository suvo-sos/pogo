// Real gift finding as a streaming agent (ReAct-style):
// think (streamed message) -> act (tool: search the web) -> observe ->
// act (tool: pick the best gifts) -> answer (streamed message + gift cards).
//
// The agent uses two tools:
// - search_web (Firecrawl): finds real products on the web, with photos.
// - pick_gifts (Kilo): ranks the results and writes why each gift suits
//   the person. Without a Firecrawl key it suggests products from knowledge
//   instead, linked to a shop search.
//
// The agent streams Server-Sent Events. Callers (Worker / Netlify Server)
// forward them to the browser. Keys are passed in by the caller; never
// hard-code them here.

export type GiftAnswers = {
  who?: string | null;
  budget?: string | null;
  interest?: string | null;
  occasion?: string | null;
  vibe?: string | null;
};

export type FoundGift = {
  id: string;
  name: string;
  brand?: string;
  price?: string;
  url: string;
  image?: string;
  why?: string;
  source: "firecrawl" | "ai";
};

export type AgentEvent =
  | { type: "message"; text: string }
  | { type: "message_done" }
  | { type: "tool"; id: string; name: string; input: Record<string, unknown> }
  | { type: "tool_result"; id: string; output: string; status: "done" | "error" }
  | { type: "gift"; gift: FoundGift }
  | { type: "done" };

const KILO_URL = "https://api.kilo.ai/api/gateway/chat/completions";
const FIRECRAWL_URL = "https://api.firecrawl.dev/v2/search";
const KILO_MODEL = "kilo-auto/free";

function kiloHeaders(kiloKey: string | undefined): Record<string, string> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (kiloKey) headers["Authorization"] = `Bearer ${kiloKey}`;
  return headers;
}

async function kiloChat(
  kiloKey: string | undefined,
  system: string,
  user: string,
  maxTokens = 4000,
): Promise<string> {
  // The free model is a reasoning model: it can spend its whole token
  // budget thinking and return no text. Retry once with a bigger budget
  // before giving up, so one long reasoning trace does not kill the run.
  let lastErr: Error | null = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    const budget = maxTokens + attempt * 2000;
    try {
      const res = await fetch(KILO_URL, {
        method: "POST",
        headers: kiloHeaders(kiloKey),
        body: JSON.stringify({
          model: KILO_MODEL,
          messages: [
            { role: "system", content: system },
            { role: "user", content: user },
          ],
          max_tokens: budget,
          temperature: 0.3,
        }),
        signal: AbortSignal.timeout(60000),
      });
      if (!res.ok) throw new Error(`Kilo ${res.status}`);
      const data = (await res.json()) as {
        choices?: { message?: { content?: string | null } }[];
      };
      const content = data?.choices?.[0]?.message?.content;
      if (typeof content === "string" && content.trim()) return content;
      throw new Error("Kilo returned no text");
    } catch (err) {
      lastErr = err as Error;
    }
  }
  throw lastErr ?? new Error("Kilo failed");
}

/** Stream Kilo's reply text, token by token. Only forwards real content
 *  deltas (reasoning deltas are ignored). */
async function* kiloStream(
  kiloKey: string | undefined,
  system: string,
  user: string,
  maxTokens = 600,
): AsyncGenerator<string> {
  const res = await fetch(KILO_URL, {
    method: "POST",
    headers: kiloHeaders(kiloKey),
    body: JSON.stringify({
      model: KILO_MODEL,
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
      max_tokens: maxTokens,
      temperature: 0.7,
      stream: true,
    }),
    signal: AbortSignal.timeout(60000),
  });
  if (!res.ok || !res.body) throw new Error(`Kilo stream ${res.status}`);
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buf = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += decoder.decode(value, { stream: true });
      const lines = buf.split("\n");
      buf = lines.pop() ?? "";
      for (const line of lines) {
        const t = line.trim();
        if (!t.startsWith("data:")) continue;
        const payload = t.slice(5).trim();
        if (!payload || payload === "[DONE]") continue;
        try {
          const json = JSON.parse(payload) as {
            choices?: { delta?: { content?: string | null } }[];
          };
          const delta = json?.choices?.[0]?.delta?.content;
          if (typeof delta === "string" && delta) yield delta;
        } catch {
          // Partial JSON chunk; the rest arrives in the next chunk.
        }
      }
    }
  } finally {
    reader.releaseLock();
  }
}

function parseJsonBlock(text: string): Record<string, unknown> {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("no JSON in model reply");
  return JSON.parse(text.slice(start, end + 1)) as Record<string, unknown>;
}

function normalizeUrl(u: string): string {
  try {
    const p = new URL(u);
    const path = p.pathname.replace(/\/+$/, "") || "/";
    return `${p.protocol}//${p.hostname.toLowerCase()}${path}`;
  } catch {
    return u.trim().replace(/\/+$/, "");
  }
}

type WebResult = { title: string; url: string; description?: string };

async function firecrawlSearch(
  key: string,
  query: string,
  limit = 5,
): Promise<{ web: WebResult[]; images: { url: string; imageUrl: string }[] }> {
  const res = await fetch(FIRECRAWL_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
    body: JSON.stringify({
      query,
      limit,
      sources: [{ type: "web" }, { type: "images" }],
    }),
    signal: AbortSignal.timeout(30000),
  });
  if (!res.ok) throw new Error(`Firecrawl ${res.status}`);
  const data = (await res.json()) as {
    data?: {
      web?: { title?: string; url?: string; description?: string }[];
      images?: { url?: string; imageUrl?: string }[];
    };
  };
  const web = (data?.data?.web ?? [])
    .map((r) => ({
      title: String(r.title ?? ""),
      url: String(r.url ?? ""),
      description: r.description ? String(r.description) : undefined,
    }))
    .filter((r) => r.title && r.url);
  const images = (data?.data?.images ?? [])
    .map((r) => ({ url: String(r.url ?? ""), imageUrl: String(r.imageUrl ?? "") }))
    .filter((r) => r.url && r.imageUrl);
  return { web, images };
}

export async function* streamFindGifts(
  answers: GiftAnswers,
  keys: { kiloKey?: string; firecrawlKey?: string },
): AsyncGenerator<AgentEvent> {
  const who = answers.who ?? "someone special";
  const budget = answers.budget ?? "any budget";
  const interest = answers.interest ?? "anything";
  const occasion = answers.occasion ?? "any occasion";
  const vibe = answers.vibe ?? "any vibe";
  const brief = `Gift for ${who}. Budget: ${budget}. They are into: ${interest}. Occasion: ${occasion}. Vibe: ${vibe}.`;

  // 1. Think: stream the agent's opening plan.
  try {
    for await (const chunk of kiloStream(
      keys.kiloKey,
      "You are a gift-finding agent. Reply in 1-2 short sentences, plain words, first person.",
      `Write your plan for this gift search in 1-2 short sentences. Say what you will search for and how you will pick. Brief: ${brief}`,
      300,
    )) {
      yield { type: "message", text: chunk };
    }
  } catch {
    yield { type: "message", text: `I'll search the web for ${interest} gifts for ${who} in your budget, then pick the best ones.` };
  }
  yield { type: "message_done" };

  let gifts: FoundGift[] = [];

  if (keys.firecrawlKey) {
    // 2. Act: search the web (tool). Kilo writes the queries, Firecrawl runs them.
    const qText = await kiloChat(
      keys.kiloKey,
      "You write short web search queries for finding real gift products to buy online. Reply with JSON only.",
      `Based on this gift brief, write 3 different web search queries that will find real products to buy online. Each query should name a product type and include the budget when it helps. Reply with JSON only: {"queries": ["...", "...", "..."]}\n\nBrief: ${brief}`,
    );
    const parsed = parseJsonBlock(qText) as { queries?: unknown };
    const queries = (Array.isArray(parsed.queries) ? parsed.queries : [])
      .map((q) => String(q ?? "").trim())
      .filter(Boolean)
      .slice(0, 3);
    if (queries.length === 0) throw new Error("no queries");

    yield {
      type: "tool",
      id: "search-web",
      name: "search_web",
      input: { queries },
    };
    const batches = await Promise.all(
      queries.map((q) => firecrawlSearch(keys.firecrawlKey as string, q, 5).catch(() => ({ web: [], images: [] }))),
    );
    const seen = new Set<string>();
    const webResults = batches
      .flatMap((b) => b.web)
      .filter((r) => {
        if (seen.has(r.url)) return false;
        seen.add(r.url);
        return true;
      })
      .slice(0, 10);
    const imageByUrl = new Map<string, string>();
    for (const b of batches) {
      for (const img of b.images) imageByUrl.set(normalizeUrl(img.url), img.imageUrl);
    }
    yield {
      type: "tool_result",
      id: "search-web",
      output: `Found ${webResults.length} results across ${queries.length} searches.`,
      status: webResults.length > 0 ? "done" : "error",
    };
    if (webResults.length === 0) throw new Error("no search results");

    // 3. Act: pick the best gifts (tool). Kilo ranks and writes why each fits.
    yield {
      type: "tool",
      id: "pick-gifts",
      name: "pick_gifts",
      input: { candidates: webResults.length },
    };
    const cands = webResults
      .map((r, i) => `${i + 1}. ${r.title} — ${r.url}${r.description ? ` — ${r.description}` : ""}`)
      .join("\n");
    const gText = await kiloChat(
      keys.kiloKey,
      "You pick the best real gifts from web search results. Reply with JSON only.",
      `Gift brief: ${brief}\n\nSearch results:\n${cands}\n\nPick the 6 best real products that fit the brief and budget. Prefer real product pages (shops, Amazon, brand stores) over articles. For each, give name, brand (shop or brand, or the site domain), price if the snippet shows one (else null), the product URL, and a 1-2 sentence "why" explaining why this gift suits this person. Reply with JSON only: {"gifts": [{"name": "...", "brand": "...", "price": "...", "url": "...", "why": "..."}]}`,
    );
    const picked = parseJsonBlock(gText) as {
      gifts?: { name?: string; brand?: string; price?: string | null; url?: string; why?: string }[];
    };
    gifts = (Array.isArray(picked.gifts) ? picked.gifts : [])
      .filter((g) => g?.name && g?.url)
      .slice(0, 6)
      .map((g, i) => ({
        id: `fc-${i}`,
        name: String(g.name),
        brand: g.brand ? String(g.brand) : undefined,
        price: g.price ? String(g.price) : undefined,
        url: String(g.url),
        image: imageByUrl.get(normalizeUrl(String(g.url))),
        why: g.why ? String(g.why) : undefined,
        source: "firecrawl" as const,
      }));
    yield {
      type: "tool_result",
      id: "pick-gifts",
      output: gifts.length > 0 ? `Picked ${gifts.length} gifts that fit.` : "No gifts fit the brief.",
      status: gifts.length > 0 ? "done" : "error",
    };
    if (gifts.length === 0) throw new Error("no gifts picked");
  } else {
    // No Firecrawl key: suggest real products from knowledge (tool).
    yield {
      type: "tool",
      id: "suggest-gifts",
      name: "suggest_gifts",
      input: { brief },
    };
    const gText = await kiloChat(
      keys.kiloKey,
      "You suggest real, specific gift products people can buy online. Reply with JSON only.",
      `Gift brief: ${brief}\n\nSuggest 6 specific real products (with brand and product name) that fit this brief and budget. For each give name, brand, an approximate price (like "$25"), and a 1-2 sentence "why" explaining why this gift suits this person. Reply with JSON only: {"gifts": [{"name": "...", "brand": "...", "price": "...", "why": "..."}]}`,
    );
    const suggested = parseJsonBlock(gText) as {
      gifts?: { name?: string; brand?: string; price?: string; why?: string }[];
    };
    gifts = (Array.isArray(suggested.gifts) ? suggested.gifts : [])
      .filter((g) => g?.name)
      .slice(0, 6)
      .map((g, i) => ({
        id: `ai-${i}`,
        name: String(g.name),
        brand: g.brand ? String(g.brand) : undefined,
        price: g.price ? String(g.price) : undefined,
        url: `https://www.amazon.com/s?k=${encodeURIComponent(`${g.brand ?? ""} ${g.name}`.trim())}`,
        why: g.why ? String(g.why) : undefined,
        source: "ai" as const,
      }));
    yield {
      type: "tool_result",
      id: "suggest-gifts",
      output:
        gifts.length > 0
          ? `Suggested ${gifts.length} products (from knowledge — add a Firecrawl key for live web results).`
          : "No suggestions.",
      status: gifts.length > 0 ? "done" : "error",
    };
    if (gifts.length === 0) throw new Error("no gifts suggested");
  }

  // 4. Answer: stream each gift as a card, then a closing message.
  for (const gift of gifts) {
    yield { type: "gift", gift };
  }
  try {
    const top = gifts[0];
    for await (const chunk of kiloStream(
      keys.kiloKey,
      "You are a gift-finding agent. Reply in 1-2 short sentences, plain words, first person.",
      `Write a 1-2 sentence closing message. Say you found ${gifts.length} gifts and name the top pick${top ? ` (${top.name})` : ""} and why it is a great fit. Brief: ${brief}`,
      300,
    )) {
      yield { type: "message", text: chunk };
    }
  } catch {
    yield { type: "message", text: `Here are ${gifts.length} gifts that fit — tap one to see it.` };
  }
  yield { type: "message_done" };
  yield { type: "done" };
}
