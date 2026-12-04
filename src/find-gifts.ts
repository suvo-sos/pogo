// Real gift finding: Kilo AI Gateway turns the quiz answers into web
// search queries, Firecrawl finds real products, Kilo picks the best fits.
// Runs in the Cloudflare Worker (and anywhere fetch exists). Keys are
// passed in by the caller; never hard-code them here.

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
  source: "firecrawl" | "ai";
};

const KILO_URL = "https://api.kilo.ai/api/gateway/chat/completions";
const FIRECRAWL_URL = "https://api.firecrawl.dev/v2/search";

async function kiloChat(
  kiloKey: string | undefined,
  system: string,
  user: string,
): Promise<string> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (kiloKey) headers["Authorization"] = `Bearer ${kiloKey}`;
  const res = await fetch(KILO_URL, {
    method: "POST",
    headers,
    body: JSON.stringify({
      model: "kilo-auto/free",
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
      max_tokens: 2000,
      temperature: 0.3,
    }),
    signal: AbortSignal.timeout(30000),
  });
  if (!res.ok) throw new Error(`Kilo ${res.status}`);
  const data = (await res.json()) as {
    choices?: { message?: { content?: string | null } }[];
  };
  const content = data?.choices?.[0]?.message?.content;
  if (typeof content === "string" && content.trim()) return content;
  throw new Error("Kilo returned no text");
}

function parseJsonBlock(text: string): Record<string, unknown> {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("no JSON in model reply");
  return JSON.parse(text.slice(start, end + 1)) as Record<string, unknown>;
}

async function firecrawlSearch(
  key: string,
  query: string,
  limit = 5,
): Promise<{ title: string; url: string; description?: string }[]> {
  const res = await fetch(FIRECRAWL_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
    body: JSON.stringify({ query, limit }),
    signal: AbortSignal.timeout(30000),
  });
  if (!res.ok) throw new Error(`Firecrawl ${res.status}`);
  const data = (await res.json()) as {
    data?: { web?: { title?: string; url?: string; description?: string }[] };
  };
  const web = data?.data?.web ?? [];
  return web
    .map((r) => ({
      title: String(r.title ?? ""),
      url: String(r.url ?? ""),
      description: r.description ? String(r.description) : undefined,
    }))
    .filter((r) => r.title && r.url);
}

export async function findGifts(
  answers: GiftAnswers,
  keys: { kiloKey?: string; firecrawlKey?: string },
): Promise<{ gifts: FoundGift[]; usedFirecrawl: boolean }> {
  const who = answers.who ?? "someone special";
  const budget = answers.budget ?? "any budget";
  const interest = answers.interest ?? "anything";
  const occasion = answers.occasion ?? "any occasion";
  const vibe = answers.vibe ?? "any vibe";
  const brief = `Gift for ${who}. Budget: ${budget}. They are into: ${interest}. Occasion: ${occasion}. Vibe: ${vibe}.`;

  if (keys.firecrawlKey) {
    // 1. Kilo turns the brief into 3 web search queries.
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

    // 2. Firecrawl searches the web for real products.
    const batches = await Promise.all(
      queries.map((q) => firecrawlSearch(keys.firecrawlKey as string, q, 5).catch(() => [])),
    );
    const seen = new Set<string>();
    const results = batches
      .flat()
      .filter((r) => {
        if (seen.has(r.url)) return false;
        seen.add(r.url);
        return true;
      })
      .slice(0, 10);
    if (results.length === 0) throw new Error("no search results");

    // 3. Kilo picks the best 6 as clean gifts.
    const cands = results
      .map((r, i) => `${i + 1}. ${r.title} — ${r.url}${r.description ? ` — ${r.description}` : ""}`)
      .join("\n");
    const gText = await kiloChat(
      keys.kiloKey,
      "You pick the best real gifts from web search results. Reply with JSON only.",
      `Gift brief: ${brief}\n\nSearch results:\n${cands}\n\nPick the 6 best real products that fit the brief and budget. Prefer real product pages (shops, Amazon, brand stores) over articles. For each, give name, brand (shop or brand, or the site domain), price if the snippet shows one (else null), and the product URL. Reply with JSON only: {"gifts": [{"name": "...", "brand": "...", "price": "...", "url": "..."}]}`,
    );
    const picked = parseJsonBlock(gText) as {
      gifts?: { name?: string; brand?: string; price?: string | null; url?: string }[];
    };
    const out: FoundGift[] = (Array.isArray(picked.gifts) ? picked.gifts : [])
      .filter((g) => g?.name && g?.url)
      .slice(0, 6)
      .map((g, i) => ({
        id: `fc-${i}`,
        name: String(g.name),
        brand: g.brand ? String(g.brand) : undefined,
        price: g.price ? String(g.price) : undefined,
        url: String(g.url),
        source: "firecrawl" as const,
      }));
    if (out.length === 0) throw new Error("no gifts picked");
    return { gifts: out, usedFirecrawl: true };
  }

  // No Firecrawl key: Kilo suggests real products directly, each linked to
  // a shop search so the user can buy it.
  const gText = await kiloChat(
    keys.kiloKey,
    "You suggest real, specific gift products people can buy online. Reply with JSON only.",
    `Gift brief: ${brief}\n\nSuggest 6 specific real products (with brand and product name) that fit this brief and budget. For each give name, brand, and an approximate price (like "$25"). Reply with JSON only: {"gifts": [{"name": "...", "brand": "...", "price": "..."}]}`,
  );
  const suggested = parseJsonBlock(gText) as {
    gifts?: { name?: string; brand?: string; price?: string }[];
  };
  const out: FoundGift[] = (Array.isArray(suggested.gifts) ? suggested.gifts : [])
    .filter((g) => g?.name)
    .slice(0, 6)
    .map((g, i) => ({
      id: `ai-${i}`,
      name: String(g.name),
      brand: g.brand ? String(g.brand) : undefined,
      price: g.price ? String(g.price) : undefined,
      url: `https://www.amazon.com/s?k=${encodeURIComponent(`${g.brand ?? ""} ${g.name}`.trim())}`,
      source: "ai" as const,
    }));
  if (out.length === 0) throw new Error("no gifts suggested");
  return { gifts: out, usedFirecrawl: false };
}
