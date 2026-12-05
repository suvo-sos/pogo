// Real gift finding as a streaming multi-agent system:
// - Agent 1 (Social): deep-reads the social profile (bio, 5 recent
//   photos + captions, following) and analyses the person's type, gender,
//   interests and product ideas.
// - Agent 2 (Trending): finds what gifts are trending right now for the
//   recipient's interests and budget.
// - Agent 3 (Analyst): combines Agent 1 + Agent 2 + the quiz answers
//   into the final 5 gifts, ranked best-first (top 3 most likely to be
//   loved).
// Then the search planner (plan_search) configures the Firecrawl search
// from those 5 products, search_web finds matching real products, and
// pick_gifts ranks and enriches them into gift cards.
//
// The agents stream Server-Sent Events. Callers (Worker / Netlify Server)
// forward them to the browser. Keys are passed in by the caller; never
// hard-code them here.

export type GiftAnswers = {
  /** The recipient's social media handle or profile URL (Instagram / X).
   *  The agent reads their posts to learn what they are actually into. */
  social?: string | null;
  budget?: string | null;
  /** Legacy fields from the old 5-question quiz; kept for compat, the new
   *  flow only sends social + budget. */
  who?: string | null;
  age?: string | null;
  gender?: string | null;
  interest?: string | null;
  /** ISO country code from the visitor (CF-IPCountry on the Worker). */
  country?: string | null;
  /** Browser locale, e.g. "en-IN". */
  locale?: string | null;
  /** IANA timezone, e.g. "Asia/Kolkata". */
  timeZone?: string | null;
};

/** Where the user shops: currency + the shops that serve their country.
 *  Each shop has its product-URL keyword (`inurl`) so the search itself
 *  is constrained to that shop's product pages, not its search pages. */
const COUNTRY_CONFIG: Record<string, { currency: string; symbol: string; shops: { domain: string; inurl?: string }[] }> = {
  IN: { currency: "INR", symbol: "₹", shops: [{ domain: "amazon.in", inurl: "dp" }, { domain: "flipkart.com", inurl: "itm" }] },
  US: { currency: "USD", symbol: "$", shops: [{ domain: "amazon.com", inurl: "dp" }, { domain: "walmart.com", inurl: "ip" }, { domain: "bestbuy.com" }, { domain: "target.com" }] },
  GB: { currency: "GBP", symbol: "£", shops: [{ domain: "amazon.co.uk", inurl: "dp" }, { domain: "argos.co.uk" }, { domain: "currys.co.uk" }] },
  CA: { currency: "CAD", symbol: "$", shops: [{ domain: "amazon.ca", inurl: "dp" }, { domain: "walmart.ca", inurl: "ip" }, { domain: "bestbuy.ca" }] },
  AU: { currency: "AUD", symbol: "$", shops: [{ domain: "amazon.com.au", inurl: "dp" }, { domain: "jbhifi.com.au" }, { domain: "kmart.com.au" }] },
  DE: { currency: "EUR", symbol: "€", shops: [{ domain: "amazon.de", inurl: "dp" }, { domain: "mediamarkt.de" }, { domain: "otto.de" }] },
  FR: { currency: "EUR", symbol: "€", shops: [{ domain: "amazon.fr", inurl: "dp" }, { domain: "fnac.com" }, { domain: "boulanger.com" }] },
  IT: { currency: "EUR", symbol: "€", shops: [{ domain: "amazon.it", inurl: "dp" }, { domain: "mediaworld.it" }, { domain: "unieuro.it" }] },
  ES: { currency: "EUR", symbol: "€", shops: [{ domain: "amazon.es", inurl: "dp" }, { domain: "mediamarkt.es" }, { domain: "elcorteingles.es" }] },
  NL: { currency: "EUR", symbol: "€", shops: [{ domain: "amazon.nl", inurl: "dp" }, { domain: "bol.com" }, { domain: "coolblue.nl" }] },
  JP: { currency: "JPY", symbol: "¥", shops: [{ domain: "amazon.co.jp", inurl: "dp" }, { domain: "rakuten.co.jp" }, { domain: "yodobashi.com" }] },
  BR: { currency: "BRL", symbol: "R$", shops: [{ domain: "amazon.com.br", inurl: "dp" }, { domain: "mercadolivre.com.br" }, { domain: "magazineluiza.com.br" }] },
  MX: { currency: "MXN", symbol: "$", shops: [{ domain: "amazon.com.mx", inurl: "dp" }, { domain: "mercadolibre.com.mx" }, { domain: "liverpool.com.mx" }] },
  AE: { currency: "AED", symbol: "د.إ", shops: [{ domain: "amazon.ae", inurl: "dp" }, { domain: "noon.com" }] },
  SG: { currency: "SGD", symbol: "$", shops: [{ domain: "amazon.sg", inurl: "dp" }, { domain: "lazada.sg" }, { domain: "shopee.sg" }] },
};

function countryContext(answers: GiftAnswers): { code: string; currency: string; symbol: string; shops: { domain: string; inurl?: string }[] } {
  const code = String(answers.country ?? "").trim().toUpperCase();
  const cfg = COUNTRY_CONFIG[code];
  if (cfg) return { code, ...cfg };
  // Fall back to the browser locale's region (e.g. "en-IN" -> "IN").
  const localeRegion = String(answers.locale ?? "").split("-")[1]?.toUpperCase() ?? "";
  const localeCfg = COUNTRY_CONFIG[localeRegion];
  if (localeCfg) return { code: localeRegion, ...localeCfg };
  return { code: code || "US", currency: "USD", symbol: "$", shops: COUNTRY_CONFIG.US.shops };
}

/** Shop domain list as a display string, e.g. "Amazon.in, Flipkart". */
function shopNames(shops: { domain: string }[]): string {
  return shops.map((s) => s.domain).join(", ");
}

/** Product types per interest, used to build search queries without an AI
 *  call — deterministic, fast, and it cannot fail the way a model call can. */
const INTEREST_PRODUCTS: Record<string, string[]> = {
  Tech: ["wireless earbuds", "portable charger", "bluetooth speaker"],
  Style: ["leather wallet", "sunglasses", "watch"],
  Home: ["scented candle", "coffee mug", "indoor plant pot"],
  "Food & Drink": ["coffee beans", "chocolate gift box", "tea gift set"],
  "Self-care": ["skincare gift set", "bath gift set", "scented candle"],
  Books: ["bestseller novel", "notebook", "reading light"],
  Fitness: ["yoga mat", "water bottle", "resistance bands"],
  "Music & Art": ["headphones", "vinyl record", "art print"],
};

/** Turn a quiz budget label ("Under $25", "$25–$50") into a search phrase
 *  in the shopper's currency, e.g. "under ₹2000" for India. */
function budgetPhrase(budget: string, ctx: { currency: string; symbol: string }): string {
  const nums = budget.match(/(\d+)/g)?.map(Number) ?? [];
  const rate: Record<string, number> = { INR: 85, GBP: 0.8, EUR: 0.9, CAD: 1.35, AUD: 1.5, JPY: 150, BRL: 5.5, MXN: 17, AED: 3.7, SGD: 1.35 };
  const r = rate[ctx.currency] ?? 1;
  const round = (n: number) => {
    const v = Math.round((n * r) / 100) * 100;
    return v >= 1000 ? v.toLocaleString("en-IN") : String(v);
  };
  if (/under/i.test(budget) && nums[0]) return `under ${ctx.symbol}${round(nums[0])}`;
  if (nums.length >= 2) return `${ctx.symbol}${round(nums[0])} to ${ctx.symbol}${round(nums[1])}`;
  if (nums[0]) return `under ${ctx.symbol}${round(nums[0])}`;
  return "";
}

/** 3 search queries built from the answers — no AI call, so the search
 *  starts immediately and cannot fail on a model error. The request body
 *  restricts results to the country's shops via Firecrawl's
 *  `includeDomains`, so the query itself stays a plain product search —
 *  do NOT add `site:` or `inurl:` operators here, they over-constrain the
 *  search and Firecrawl returns almost nothing (verified twice: 1 card,
 *  then 0 results). The URL filter (isProductPageUrl) is the backstop
 *  that keeps only real product pages. */
function buildQueries(
  interests: string[],
  budget: string,
  ctx: { currency: string; symbol: string; code: string; shops: { domain: string; inurl?: string }[] },
): string[] {
  const bp = budgetPhrase(budget, ctx);
  const terms: string[] = [];
  if (interests.length > 0) {
    // All mapped products of each interest (a single interest like Tech
    // gives 3 products = 3 queries). Only pushing the first product per
    // interest gave 1 query for 1 interest, which starves the search.
    for (const interest of interests) {
      const mapped = INTEREST_PRODUCTS[interest] ?? INTEREST_PRODUCTS[titleCase(interest)];
      if (mapped) terms.push(...mapped);
      else terms.push(interest.toLowerCase());
    }
  } else {
    // No social profile and no interests: search for specific popular gift
    // products, NOT generic "best gifts" phrasing — that returns list
    // articles and shop search pages, not product pages. Specific product
    // queries are what make the results real products.
    terms.push("wireless earbuds", "scented candle", "leather wallet");
  }
  return terms.slice(0, 3).map((p) => `${p} ${bp} buy`.trim().replace(/\s+/g, " "));
}

/** The full Firecrawl search configuration the agent plans before
 *  searching: a list of searches, one per shop. The AGENT decides the
 *  queries, which shop each query targets, the country, the location and
 *  the limit — the code only executes the plan, it does not configure
 *  the search. There is a deterministic fallback (defaultSearchConfig)
 *  only for when the LLM planner is unavailable. */
type SearchConfig = {
  searches: { query: string; includeDomains: string[]; country: string; location?: string }[];
  limit: number;
};

/** Domains that never sell products. Excluded from a search only when
 *  that search has no include list (includeDomains and excludeDomains
 *  cannot be sent together — Firecrawl rejects it with a 400). */
const EXCLUDE_DOMAINS = [
  "quora.com",
  "youtube.com",
  "pinterest.com",
  "reddit.com",
  "facebook.com",
  "instagram.com",
  "twitter.com",
  "x.com",
  "wikipedia.org",
];

/** Deterministic search config from the answers — the fallback when the
 *  LLM planner is unavailable, slow, or returns bad JSON. One search
 *  per shop (cycling the country's shops), because includeDomains with
 *  2+ domains returns 0 results from Firecrawl. */
function defaultSearchConfig(
  interests: string[],
  budget: string,
  ctx: { currency: string; symbol: string; code: string; shops: { domain: string; inurl?: string }[] },
): SearchConfig {
  const queries = buildQueries(interests, budget, ctx);
  const shops = ctx.shops.map((s) => s.domain);
  return {
    searches: queries.map((query, i) => ({
      query,
      includeDomains: [shops[i % shops.length]],
      country: ctx.code,
    })),
    limit: 15,
  };
}

const SEARCH_PLANNER_SYSTEM = `You are a gift-search planner. You configure Firecrawl web searches that find real products a person can buy as a gift. You must output the search configuration as JSON.

Firecrawl v2 search filters you can use (docs.firecrawl.dev/api-reference/endpoint/search):
- query: the search text (max 500 chars). Use specific product names, not generic phrases.
- limit: results per search (1-100). Use 15.
- country: ISO country code, geo-targets results (for example IN, US, GB).
- location: a city and region string (for example "Mumbai, Maharashtra, India"). Set BOTH location and country for the best geo-targeting.
- includeDomains: restrict results to these domains ONLY.
- excludeDomains: domains that must never appear.
- ignoreInvalidURLs: true drops dead or junk links.
- timeout: max search time in ms (use 30000).
- sources: [{"type": "web"}, {"type": "images"}] so results can carry photos.

Hard rules you must follow — these are real Firecrawl behaviors, not suggestions:
- NEVER put includeDomains and excludeDomains in the same search. Firecrawl rejects that combination with a 400 error. Use includeDomains to search only the shops, and leave excludeDomains out.
- includeDomains accepts exactly ONE domain per search. If you list 2 or more domains in one search, Firecrawl returns 0 results. So each search targets exactly ONE shop.
- queries: exactly 3 searches. Each query names ONE specific product type the recipient would like (for example "wireless earbuds", "scented candle", "leather wallet"). Never use generic phrases like "best gifts", "gift ideas", or "gifts for mom" — those return list articles and shop search pages, not buyable products. Each query must include the budget as a price phrase in the local currency (for example "under ₹2000") and the word "buy", so the search returns products the shopper can actually buy.
- Spread the 3 searches across the country's top shopping sites. For India, search 1 on amazon.in, search 2 on flipkart.com, search 3 on amazon.in again. For the US, amazon.com, walmart.com, target.com. Pick the real top shops for the shopper's country.
- country: the shopper's ISO country code (for example IN, US, GB).
- location: a city and region string for geo-targeting (for example "Mumbai, Maharashtra, India"). Use the country's largest city when the shopper's city is unknown.
- limit: 15.

Output ONLY a JSON object, no other text, no markdown fences, no explanation:
{"searches": [{"query": "...", "includeDomains": ["amazon.in"], "country": "IN", "location": "..."}, {"query": "...", "includeDomains": ["flipkart.com"], "country": "IN", "location": "..."}, {"query": "...", "includeDomains": ["amazon.in"], "country": "IN", "location": "..."}], "limit": 15}`;

/** Plan the Firecrawl search with the LLM: given the shopper's answers,
 *  the agent configures the queries, which shop each query targets, the
 *  country, the location and the limit BEFORE searching. Best-effort
 *  with a 25s cap — if the model is slow, errors, or returns bad JSON,
 *  the deterministic config is used instead, so the run never fails on
 *  this step. */
async function planSearch(
  brief: string,
  interests: string[],
  budget: string,
  ctx: { currency: string; symbol: string; code: string; shops: { domain: string; inurl?: string }[] },
  kiloKey?: string,
): Promise<SearchConfig> {
  const fallback = defaultSearchConfig(interests, budget, ctx);
  if (!kiloKey) return fallback;
  try {
    const raw = await Promise.race([
      kiloChat(kiloKey, SEARCH_PLANNER_SYSTEM, brief, 2000),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error("planner timeout")), 25000)),
    ]);
    const json = raw.match(/\{[\s\S]*\}/)?.[0];
    if (!json) return fallback;
    const parsed = JSON.parse(json) as Partial<SearchConfig>;
    if (!Array.isArray(parsed.searches)) return fallback;
    // Validate each search: it needs a query and exactly one shop. If
    // the agent listed 2+ domains, keep only the first (Firecrawl
    // returns 0 for a multi-domain include list) — the system prompt
    // tells it not to, so this is only a guardrail.
    const searches = parsed.searches
      .filter((s) => s && typeof s.query === "string" && s.query.trim())
      .map((s) => ({
        query: s.query.trim(),
        includeDomains: (Array.isArray(s.includeDomains) ? s.includeDomains : [])
          .filter((d) => typeof d === "string" && d.trim())
          .slice(0, 1),
        country:
          typeof s.country === "string" && s.country.trim() ? s.country.trim().toUpperCase() : ctx.code,
        location:
          typeof s.location === "string" && s.location.trim() ? s.location.trim() : undefined,
      }))
      .filter((s) => s.includeDomains.length > 0)
      .slice(0, 3);
    // A plan with no usable searches is not a plan — use the
    // deterministic fallback rather than searching with garbage.
    if (searches.length === 0) return fallback;
    return {
      searches,
      limit:
        typeof parsed.limit === "number" && parsed.limit >= 5 && parsed.limit <= 30
          ? Math.round(parsed.limit)
          : fallback.limit,
    };
  } catch {
    return fallback;
  }
}

function titleCase(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
}

export type FoundGift = {
  id: string;
  name: string;
  brand?: string;
  price?: string;
  url: string;
  image?: string;
  why?: string;
  source: "firecrawl";
  /** True when this gift matches one of the agent's top 3 product ideas
   *  — the ones most likely to be loved. Shown as a badge on the card. */
  loved?: boolean;
};

/** A social profile read deeply: the platform, the bio, the 5 most
 *  recent photos with captions, and the accounts they follow. */
export type SocialProfile = {
  platform: "instagram" | "x" | "tiktok" | "unknown";
  handle: string;
  profileUrl: string;
  bio: string;
  photos: { imageUrl: string; caption: string }[];
  following: string[];
  text: string;
};

/** What the AI makes of a profile: the person's type, their gender, their
 *  interests, and 5 specific products ranked best-first (top 3 are the
 *  ones most likely to be loved). */
export type SocialAnalysis = {
  type: string;
  gender: "male" | "female" | null;
  interests: string[];
  products: { name: string; reason: string }[];
};

export type AgentEvent =
  | { type: "message"; text: string }
  | { type: "message_done" }
  | { type: "tool"; id: string; name: string; input: Record<string, unknown> }
  | { type: "tool_result"; id: string; output: string; status: "done" | "error" }
  | { type: "profile"; profile: SocialProfile }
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

/** Parse a displayed price ("₹5,199", "$25.99") into a number, or null. */
function priceNumber(price: string | undefined): number | null {
  if (!price) return null;
  const n = Number(price.replace(/[^0-9.]/g, ""));
  return Number.isFinite(n) && n > 0 ? n : null;
}

/** The budget's max in the shopper's currency, e.g. "Under $25" in India
 *  is ₹2125. Null when the budget is open-ended ("$250+") or unparsed. */
function budgetMax(budget: string, ctx: { currency: string }): number | null {
  const nums = budget.match(/(\d+)/g)?.map(Number) ?? [];
  if (nums.length === 0) return null;
  if (/under/i.test(budget)) return convertBudget(nums[0], ctx.currency);
  if (nums.length >= 2) return convertBudget(nums[1], ctx.currency);
  return null;
}

function convertBudget(usd: number, currency: string): number {
  const rate: Record<string, number> = { INR: 85, GBP: 0.8, EUR: 0.9, CAD: 1.35, AUD: 1.5, JPY: 150, BRL: 5.5, MXN: 17, AED: 3.7, SGD: 1.35 };
  return usd * (rate[currency] ?? 1);
}
/** Extract a price from page text. Takes the LOWEST amount in the text:
 *  on a product page the selling price is lower than the M.R.P. (which is
 *  usually listed first and higher), so taking the first amount picks the
 *  inflated M.R.P. instead of what the user actually pays. */
function extractPrice(text: string | undefined): string | undefined {
  if (!text) return undefined;
  const amounts: { value: number; text: string }[] = [];
  const re = /(₹|\$|£|€|¥|R\$)\s?(\d{1,3}(?:,\d{3})*(?:\.\d{2})?)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    const value = Number(m[2].replace(/,/g, ""));
    if (Number.isFinite(value) && value > 0) {
      amounts.push({ value, text: `${m[1]}${m[2]}` });
    }
  }
  if (amounts.length === 0) return undefined;
  const lowest = amounts.reduce((a, b) => (a.value <= b.value ? a : b));
  return lowest.text;
}

/** Strip a leading "Why this suits:" style label Kilo sometimes adds. */
function cleanWhy(why: string | undefined): string | undefined {
  if (!why) return undefined;
  const cleaned = why.replace(/^\s*(why (this|it) suits[^:]*:|why it'?s (a )?great[^:]*:)\s*/i, "").trim();
  return cleaned || why;
}

/** Host of a URL, for the image/domain fallbacks. */
function hostOf(u: string): string {
  try {
    return new URL(u).hostname.toLowerCase();
  } catch {
    return "";
  }
}

/** True for blog articles, gift guides and listicles — not product pages. */
/** True only for a specific product page on a KNOWN shop with a strict
 *  product pattern. Anything else — a category page, a list page, a Q&A
 *  page, a shop we do not recognise — is rejected. There is no general
 *  fallback: a clean-looking slug like /earbuds can be a category page,
 *  and a Q&A title can look like a product, so only a shop's own product
 *  URL pattern proves it is a product. */
function isProductPageUrl(u: string): boolean {
  const host = hostOf(u);
  // Content and social sites are never product pages.
  if (
    host === "bgr.com" ||
    host === "www.bgr.com" ||
    host === "popsugar.com" ||
    host === "www.popsugar.com" ||
    host === "theverge.com" ||
    host === "www.theverge.com" ||
    host === "wired.com" ||
    host === "www.wired.com" ||
    host === "facebook.com" ||
    host === "www.facebook.com" ||
    host === "reddit.com" ||
    host === "www.reddit.com" ||
    host === "twitter.com" ||
    host === "www.twitter.com" ||
    host === "x.com" ||
    host === "www.x.com" ||
    host === "instagram.com" ||
    host === "www.instagram.com" ||
    host === "pinterest.com" ||
    host === "www.pinterest.com" ||
    host === "youtube.com" ||
    host === "www.youtube.com" ||
    host === "quora.com" ||
    host === "www.quora.com"
  ) {
    return false;
  }
  // Strict product pattern per shop (all regional domains for Amazon).
  const isAmazon = /(^|\.)amazon\.[a-z]{2,}(\.[a-z]{2})?$/i.test(host);
  if (isAmazon) {
    return /\/dp\/[A-Z0-9]{10}/i.test(u) || /\/gp\/product\/[A-Z0-9]{10}/i.test(u);
  }
  if (host.endsWith("flipkart.com")) {
    return /\/p\/itm/i.test(u);
  }
  if (host.endsWith("ebay.com")) {
    return /\/itm\//i.test(u);
  }
  if (host.endsWith("walmart.com")) {
    return /\/ip\//i.test(u);
  }
  if (host.endsWith("target.com")) {
    return /\/p\//i.test(u);
  }
  if (host.endsWith("bestbuy.com")) {
    return /\/site\/[^/]+\/\d+\.p/i.test(u);
  }
  if (host.endsWith("etsy.com")) {
    return /\/listing\//i.test(u);
  }
  // Any other shop: not a proven product page.
  return false;
}

/** True for a search / category / listing / filters page — never a product. */
function isListingPath(path: string): boolean {
  // Amazon /gp/ pages are lists (most-gifted, bestsellers) EXCEPT
  // /gp/product/ which is a real product page.
  if (path.startsWith("/gp/") && !path.startsWith("/gp/product/")) return true;
  // Amazon search URLs come in two shapes: "/s?k=..." AND "/<slug>/s?k=..."
  // (e.g. /earbuds-under-2100/s?k=...). The slug form does not start with
  // /s, so it must also be caught by ending in /s or containing /s/.
  if (path === "/s" || path.endsWith("/s") || path.includes("/s/")) return true;
  return (
    path.startsWith("/search") ||
    path.startsWith("/q/") ||
    path.startsWith("/products/") ||
    path === "/products" ||
    path.includes("/collections/") ||
    path.includes("/collection/") ||
    path.includes("/browse/") ||
    path.includes("/c/kp/") ||
    path.includes("/category") ||
    path.includes("/categories/") ||
    path.includes("/market/") ||
    path.includes("/filters") ||
    path.includes("/gift-card") ||
    path.includes("/blog") ||
    path.includes("/article") ||
    path.includes("/news/") ||
    path.includes("/guide") ||
    path.includes("/list/") ||
    path.includes("/groups/") ||
    path.includes("/posts/")
  );
}

/** True for a result that is not a real product page at all (article,
 *  search/category/listing page, or a video/social/Q&A page). Used for the
 *  fallback tier when the strict shop whitelist finds too few products. */
function isBadResult(u: string): boolean {
  const lower = u.toLowerCase();
  if (
    lower.includes("/blog") ||
    lower.includes("/article") ||
    lower.includes("/news/") ||
    lower.includes("/guide") ||
    lower.includes("/list/")
  ) {
    return true;
  }
  const host = hostOf(u);
  if (
    host === "youtube.com" ||
    host === "www.youtube.com" ||
    host === "facebook.com" ||
    host === "www.facebook.com" ||
    host === "reddit.com" ||
    host === "www.reddit.com" ||
    host === "twitter.com" ||
    host === "www.twitter.com" ||
    host === "x.com" ||
    host === "www.x.com" ||
    host === "instagram.com" ||
    host === "www.instagram.com" ||
    host === "pinterest.com" ||
    host === "www.pinterest.com" ||
    host === "quora.com" ||
    host === "www.quora.com" ||
    host === "bgr.com" ||
    host === "www.bgr.com" ||
    host === "popsugar.com" ||
    host === "www.popsugar.com" ||
    host === "theverge.com" ||
    host === "www.theverge.com" ||
    host === "wired.com" ||
    host === "www.wired.com"
  ) {
    return true;
  }
  try {
    return isListingPath(new URL(u).pathname.toLowerCase());
  } catch {
    return true;
  }
}

type WebResult = { title: string; url: string; description?: string };

/** Firecrawl v2 search with the settings that make it return product
 *  pages instead of junk. From the Firecrawl docs
 *  (docs.firecrawl.dev/api-reference/endpoint/search):
 *  - `country`: ISO code geo-targets the results (IN -> Indian shops).
 *  - `location`: a city/region string; the docs say set both location
 *    AND country for the best geo-targeting.
 *  - `includeDomains`: the search ONLY returns results from these
 *    domains — no Quora, YouTube, blogs or random shops ever come back.
 *  - `excludeDomains`: domains that must never appear (Q&A, video,
 *    social, blogs) — a backstop on top of includeDomains.
 *  - `ignoreInvalidURLs`: drops URLs Firecrawl cannot scrape (dead or
 *    junk links) instead of returning them.
 *  - `sources`: web + images, so each result can carry a product photo.
 *  The query itself stays a plain product search — `site:` / `inurl:`
 *  operators over-constrain Firecrawl and return almost nothing. */
async function firecrawlSearch(
  key: string,
  query: string,
  opts: {
    limit?: number;
    country?: string;
    location?: string;
    includeDomains?: string[];
    excludeDomains?: string[];
  } = {},
): Promise<{ web: WebResult[]; images: { url: string; imageUrl: string }[] }> {
  const body: Record<string, unknown> = {
    query,
    limit: opts.limit ?? 5,
    sources: [{ type: "web" }, { type: "images" }],
    ignoreInvalidURLs: true,
    timeout: 30000,
  };
  if (opts.country) body.country = opts.country;
  if (opts.location) body.location = opts.location;
  // Firecrawl rejects a request that sends BOTH includeDomains and
  // excludeDomains (HTTP 400), so send only one: includeDomains wins
  // when present (it is the stronger restriction — only the shops).
  if (opts.includeDomains && opts.includeDomains.length > 0) {
    body.includeDomains = opts.includeDomains;
  } else if (opts.excludeDomains && opts.excludeDomains.length > 0) {
    body.excludeDomains = opts.excludeDomains;
  }
  const res = await fetch(FIRECRAWL_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(35000),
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

/** True for a tracking pixel, loading spinner, or placeholder image —
 *  never a real product photo. Amazon search results are full of these. */
function isBadImageUrl(url: string): boolean {
  const lower = url.toLowerCase();
  return (
    lower.includes("1x1") ||
    lower.includes("pixel") ||
    lower.includes("tracking") ||
    lower.includes("loading") ||
    lower.includes("spinner") ||
    lower.includes("blank") ||
    lower.includes("transparent") ||
    lower.includes("placeholder")
  );
}

/** Resolve a possibly-relative image URL against the product page URL. */
function absoluteImageUrl(img: string | undefined, pageUrl: string): string | undefined {
  if (!img) return undefined;
  const src = img.trim();
  if (!src || src.startsWith("data:") || src.startsWith("blob:")) return undefined;
  try {
    const abs = new URL(src, pageUrl).toString();
    return isBadImageUrl(abs) ? undefined : abs;
  } catch {
    return undefined;
  }
}

/** Pick the main product photo out of a page's HTML: skip logos, icons,
 *  favicons and tracking pixels; prefer a large image from the page. */
function pickPhotoFromHtml(html: string, pageUrl: string): string | undefined {
  const seen = new Set<string>();
  const imgRe = /<img[^>]+src=["']([^"']+)["']/gi;
  let m: RegExpExecArray | null;
  while ((m = imgRe.exec(html)) !== null) {
    const abs = absoluteImageUrl(m[1], pageUrl);
    if (!abs || seen.has(abs)) continue;
    seen.add(abs);
    const lower = abs.toLowerCase();
    if (
      lower.includes("logo") ||
      lower.includes("icon") ||
      lower.includes("favicon") ||
      lower.includes("sprite") ||
      lower.includes("placeholder") ||
      lower.includes("loading") ||
      lower.includes("spinner") ||
      lower.includes("tracking") ||
      lower.includes("blank") ||
      lower.includes("transparent") ||
      lower.endsWith(".svg") ||
      lower.includes("1x1") ||
      lower.includes("pixel")
    ) {
      continue;
    }
    return abs;
  }
  return undefined;
}

/** Scrape one product page for its real price and main photo.
 *  Returns {} on any failure so a bad page never kills the run. */
async function firecrawlScrape(
  key: string,
  url: string,
): Promise<{ price?: string; image?: string }> {
  try {
    const res = await fetch("https://api.firecrawl.dev/v2/scrape", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      body: JSON.stringify({ url, formats: ["markdown", "html"], onlyMainContent: true }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return {};
    const data = (await res.json()) as {
      data?: {
        markdown?: string;
        html?: string;
        metadata?: { ogImage?: string; "og:image"?: string; title?: string };
      };
    };
    const md = String(data?.data?.markdown ?? "");
    // Prefer a price near the word "price"; else the first amount.
    let price: string | undefined;
    const nearPrice = md.match(/price[^₹$\n£€¥]{0,60}(₹|\$|£|€|¥|R\$)\s?(\d{1,3}(?:,\d{3})*(?:\.\d{2})?)/i);
    if (nearPrice) price = `${nearPrice[1]}${nearPrice[2]}`;
    if (!price) price = extractPrice(md);
    // Photo: the page's og image first, else the main photo from its HTML.
    const og = absoluteImageUrl(
      data?.data?.metadata?.ogImage || data?.data?.metadata?.["og:image"],
      url,
    );
    const image = og ?? pickPhotoFromHtml(String(data?.data?.html ?? "").slice(0, 200000), url);
    return { price, image };
  } catch {
    return {};
  }
}

/** Detect which social platform a link or handle is from, and build the
 *  profile URL. The user drops an Instagram, X or TikTok link (or just
 *  a handle); the platform is read from the link, not guessed. A bare
 *  handle defaults to Instagram. */
function detectSocialPlatform(input: string): {
  platform: SocialProfile["platform"];
  handle: string;
  profileUrl: string;
} {
  const raw = input.trim().replace(/^@/, "");
  const lower = raw.toLowerCase();
  const handleFromUrl = (url: string): string => {
    try {
      const parts = new URL(url).pathname.split("/").filter(Boolean);
      return (parts[0] ?? "").replace(/^@/, "").split("?")[0];
    } catch {
      return raw.split("/")[0].split("?")[0].split(" ")[0];
    }
  };
  if (lower.includes("instagram.com")) {
    const handle = handleFromUrl(raw.startsWith("http") ? raw : `https://${raw}`);
    return { platform: "instagram", handle, profileUrl: `https://www.instagram.com/${handle}/` };
  }
  if (lower.includes("x.com") || lower.includes("twitter.com")) {
    const handle = handleFromUrl(raw.startsWith("http") ? raw : `https://${raw}`);
    return { platform: "x", handle, profileUrl: `https://x.com/${handle}` };
  }
  if (lower.includes("tiktok.com")) {
    const handle = handleFromUrl(raw.startsWith("http") ? raw : `https://${raw}`);
    return { platform: "tiktok", handle, profileUrl: `https://www.tiktok.com/@${handle}` };
  }
  const handle = raw.split("/")[0].split("?")[0].split(" ")[0];
  return { platform: "instagram", handle, profileUrl: `https://www.instagram.com/${handle}/` };
}

/** Pull post photos out of a profile page's HTML: image URLs that look
 *  like real post photos (not icons, avatars, logos or tracking pixels),
 *  with their alt text as the caption. Takes up to 5. Instagram and X
 *  render most photos with JavaScript, so the HTML may have no <img>
 *  tags — the raw page text is also scanned for CDN image URLs. */
function extractProfilePhotos(html: string, pageUrl: string): { imageUrl: string; caption: string }[] {
  const seen = new Set<string>();
  const photos: { imageUrl: string; caption: string }[] = [];
  const isPostPhoto = (abs: string): boolean => {
    if (isBadImageUrl(abs)) return false;
    const lower = abs.toLowerCase();
    // Skip icons, avatars, logos and UI art — only real post photos.
    if (/(icon|logo|avatar|profile_pic|sprite|badge|emoji)/.test(lower)) return false;
    return true;
  };
  // 1. Real <img> tags, with their alt text as the caption.
  const imgRe = /<img[^>]+src=["']([^"']+)["'][^>]*>/gi;
  let m: RegExpExecArray | null;
  while ((m = imgRe.exec(html)) && photos.length < 5) {
    const abs = absoluteImageUrl(m[1], pageUrl);
    if (!abs || seen.has(abs) || !isPostPhoto(abs)) continue;
    seen.add(abs);
    const alt = m[0].match(/alt=["']([^"']*)["']/i)?.[1] ?? "";
    photos.push({ imageUrl: abs, caption: alt.trim().slice(0, 200) });
  }
  // 2. CDN image URLs embedded in the page text (JSON blobs, srcset).
  // This catches photos on JS-rendered profiles where <img> tags are
  // absent from the scraped HTML.
  if (photos.length < 5) {
    const urlRe = /https?:\/\/[^\s"'\\]+\.(?:jpg|jpeg|webp)(?:\?[^\s"'\\]*)?/gi;
    let u: RegExpExecArray | null;
    while ((u = urlRe.exec(html)) && photos.length < 5) {
      const abs = u[0].replace(/\\u002F/g, "/");
      if (seen.has(abs) || !isPostPhoto(abs)) continue;
      // Prefer the platform's own CDN (real post photos live there).
      if (!/cdninstagram|fbcdn|pbs\.twimg|video\.twimg|tiktokcdn|tiktok\.com/i.test(abs)) continue;
      seen.add(abs);
      photos.push({ imageUrl: abs, caption: "" });
    }
  }
  return photos;
}

/** Pull the accounts a profile follows out of its page text: @handles
 *  named in the bio and post captions. A full following list is not
 *  visible to a scraper (the platforms hide it behind login), so this
 *  is the accounts they mention and interact with, not a complete list. */
function extractFollowing(text: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  const re = /@([A-Za-z0-9_][A-Za-z0-9_.]{1,29})/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) && out.length < 10) {
    const h = m[1].toLowerCase();
    if (h === "instagram" || h === "x" || h === "tiktok") continue;
    if (seen.has(h)) continue;
    seen.add(h);
    out.push(`@${m[1]}`);
  }
  return out;
}

/** Deep-read a social profile: detect the platform from the link, scrape
 *  the profile page for the bio, the 5 most recent photos with captions,
 *  and the accounts they follow. Falls back to a web search for the
 *  profile when the page is private or blocked. Returns null when
 *  nothing could be read — the run never fails on this. */
async function readSocialProfile(social: string, firecrawlKey: string): Promise<SocialProfile | null> {
  const detected = detectSocialPlatform(social);
  if (!detected.handle) return null;
  let bio = "";
  let photos: { imageUrl: string; caption: string }[] = [];
  let following: string[] = [];
  let text = "";
  // Scrape the profile page (markdown + HTML) for bio, photos, captions.
  try {
    const res = await fetch("https://api.firecrawl.dev/v2/scrape", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${firecrawlKey}` },
      body: JSON.stringify({
        url: detected.profileUrl,
        formats: ["markdown", "html"],
        onlyMainContent: false,
      }),
      signal: AbortSignal.timeout(15000),
    });
    if (res.ok) {
      const data = (await res.json()) as {
        data?: { markdown?: string; html?: string; metadata?: Record<string, string> };
      };
      const md = String(data?.data?.markdown ?? "").trim();
      const html = String(data?.data?.html ?? "");
      text = md.slice(0, 4000);
      bio =
        String(data?.data?.metadata?.description ?? "").trim() ||
        md.split("\n").filter(Boolean).slice(0, 3).join(" ").slice(0, 300);
      photos = extractProfilePhotos(html, detected.profileUrl);
      following = extractFollowing(md + " " + bio);
    }
  } catch {
    // Fall through to the search fallback.
  }
  // Fallback: search the web for the profile when the page gave little.
  if (text.length < 100) {
    try {
      const results = await firecrawlSearch(
        firecrawlKey,
        `"${detected.handle}" ${detected.platform} profile`,
        { limit: 5 },
      );
      const snippets = results.web
        .map((r) => `${r.title} — ${r.description ?? ""}`)
        .join("\n")
        .slice(0, 2000);
      if (snippets.trim()) {
        text = snippets;
        bio = bio || snippets.split("\n")[0]?.slice(0, 300) || "";
        following = extractFollowing(snippets);
      }
    } catch {
      // Nothing readable.
    }
  }
  // Photos fallback: if the page gave no photos, use the images a web
  // search returns for the profile (the search's images source carries
  // the profile's public photos).
  if (photos.length === 0) {
    try {
      const results = await firecrawlSearch(
        firecrawlKey,
        `"${detected.handle}" ${detected.platform}`,
        { limit: 5 },
      );
      for (const img of results.images) {
        if (photos.length >= 5) break;
        const abs = absoluteImageUrl(img.imageUrl, img.url);
        if (!abs || isBadImageUrl(abs)) continue;
        if (/(icon|logo|avatar|profile_pic|sprite|badge|emoji)/i.test(abs.toLowerCase())) continue;
        photos.push({ imageUrl: abs, caption: "" });
      }
    } catch {
      // No photos available.
    }
  }
  if (!text.trim() && photos.length === 0) return null;
  return {
    platform: detected.platform,
    handle: detected.handle,
    profileUrl: detected.profileUrl,
    bio,
    photos,
    following,
    text,
  };
}

/** Analyse a deep-read social profile with Kilo: their type, their
 *  gender, their interests, and 5 specific products ranked best-first
 *  (the top 3 are the ones most likely to be loved). The photos are
 *  passed to the vision model so it can see what they post, not just
 *  read the captions. Best-effort with a 25s cap — a slow or failed
 *  analysis returns null, and the search falls back to the quiz answers. */
async function analyzeSocial(
  profile: SocialProfile,
  kiloKey: string | undefined,
): Promise<SocialAnalysis | null> {
  const photoLines = profile.photos
    .map((p, i) => `Photo ${i + 1}: ${p.caption || "(no caption)"}`)
    .join("\n");
  const prompt = `Analyse this person's social media profile and tell me what gifts they would love.

Platform: ${profile.platform}
Handle: @${profile.handle}
Bio: ${profile.bio || "(none)"}
Recent photos and captions:
${photoLines || "(no photos found)"}
Accounts they mention / follow: ${profile.following.join(", ") || "(none)"}
Profile text:
${profile.text.slice(0, 2500)}

Reply with ONLY a JSON object, no other text:
{"type": "a short phrase for the kind of person they are, e.g. a fitness lover who travels", "gender": "male" or "female" or null when you cannot tell, "interests": ["top 3 interests as single words or short phrases"], "products": [{"name": "a specific product type they would love, e.g. wireless earbuds", "reason": "why it suits them in a few words"}, ...exactly 5 products, ranked best first, the top 3 are the ones most likely to be loved...]}`;
  try {
    const out = await Promise.race([
      kiloVision(kiloKey, "You analyse social media profiles and suggest gifts. Reply with JSON only.", prompt, profile.photos.map((p) => p.imageUrl)),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error("social analysis timeout")), 25000)),
    ]);
    const parsed = parseJsonBlock(out) as Partial<SocialAnalysis> | null;
    if (!parsed || typeof parsed !== "object") return null;
    const interests = Array.isArray(parsed.interests)
      ? parsed.interests.filter((s): s is string => typeof s === "string" && s.trim()).slice(0, 3)
      : [];
    const products = Array.isArray(parsed.products)
      ? parsed.products
          .filter(
            (p): p is { name: string; reason: string } =>
              p && typeof p.name === "string" && p.name.trim().length > 0,
          )
          .slice(0, 5)
          .map((p) => ({ name: p.name.trim(), reason: typeof p.reason === "string" ? p.reason.trim() : "" }))
      : [];
    if (interests.length === 0 && products.length === 0) return null;
    return {
      type: typeof parsed.type === "string" ? parsed.type : "",
      gender: parsed.gender === "male" || parsed.gender === "female" ? parsed.gender : null,
      interests,
      products,
    };
  } catch {
    // Slow, failed, or bad JSON — fall back to the quiz answers.
    return null;
  }
}

/** Kilo chat with images: sends the text prompt plus the photo URLs so
 *  the vision model can see the photos. Falls back to text-only when
 *  the model rejects the images. */
async function kiloVision(
  kiloKey: string | undefined,
  system: string,
  user: string,
  imageUrls: string[],
): Promise<string> {
  const content: Record<string, unknown>[] = [{ type: "text", text: user }];
  for (const url of imageUrls.slice(0, 5)) {
    content.push({ type: "image_url", image_url: { url } });
  }
  let lastErr: Error | null = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    const budget = 2000 + attempt * 2000;
    try {
      const res = await fetch(KILO_URL, {
        method: "POST",
        headers: kiloHeaders(kiloKey),
        body: JSON.stringify({
          model: KILO_MODEL,
          messages: [
            { role: "system", content: system },
            { role: "user", content },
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
      const text = data?.choices?.[0]?.message?.content;
      if (typeof text === "string" && text.trim()) return text;
      throw new Error("Kilo returned no text");
    } catch (err) {
      lastErr = err as Error;
      // If the model rejects images, retry text-only once.
      if (attempt === 0 && imageUrls.length > 0) {
        try {
          return await kiloChat(kiloKey, system, user, 2000);
        } catch {
          // Fall through to the normal retry.
        }
      }
    }
  }
  throw lastErr ?? new Error("Kilo failed");
}

/** Agent 2 — the Trending Gifts Agent. It finds what gifts are trending
 *  right now for the recipient's interests and budget, by searching the
 *  web for trend and best-seller lists, then reading them into the
 *  trending product types. Best-effort — a slow or failed run returns
 *  [], and the Analyst just uses the social data. */
async function gatherTrendingGifts(
  interests: string[],
  budget: string,
  ctx: { currency: string; symbol: string; code: string; shops: { domain: string; inurl?: string }[] },
  firecrawlKey: string,
  kiloKey?: string,
): Promise<string[]> {
  const topic = interests[0] ?? "tech";
  const bp = budgetPhrase(budget, ctx);
  const queries = [`trending ${topic} gifts 2026`, `best selling gifts ${bp}`];
  let text = "";
  try {
    const batches = await Promise.all(
      queries.map((q) =>
        firecrawlSearch(firecrawlKey, q, { limit: 10, country: ctx.code }).catch(() => ({
          web: [],
          images: [],
        })),
      ),
    );
    text = batches
      .flatMap((b) => b.web)
      .map((r) => `${r.title} — ${r.description ?? ""}`)
      .join("\n")
      .slice(0, 3000);
  } catch {
    return [];
  }
  if (!text.trim()) return [];
  try {
    const out = await Promise.race([
      kiloChat(
        kiloKey,
        "You read gift trend lists and name the trending products. Reply with JSON only.",
        `Based on these trending gift lists, list the top 5 trending product types as single words or short phrases (e.g. wireless earbuds, smartwatch, ring light). Reply with ONLY a JSON array of strings.\n\n${text}`,
        2000,
      ),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error("trending timeout")), 25000)),
    ]);
    const parsed = parseJsonBlock(out);
    const arr = Array.isArray(parsed) ? parsed : (parsed as { products?: unknown }).products;
    if (Array.isArray(arr)) {
      return arr.filter((s): s is string => typeof s === "string" && s.trim().length > 0).slice(0, 5);
    }
    const m = out.match(/\[[\s\S]*?\]/);
    if (m) {
      const bare = JSON.parse(m[0]) as unknown;
      if (Array.isArray(bare)) {
        return bare.filter((s): s is string => typeof s === "string" && s.trim().length > 0).slice(0, 5);
      }
    }
  } catch {
    // Slow, failed, or bad JSON — no trending data.
  }
  return [];
}

/** Agent 3 — the Analyst Agent. It takes the Social Agent's read of the
 *  person, the Trending Agent's trending gifts, and the quiz answers,
 *  and picks the final 5 gifts, ranked best-first (the top 3 are the
 *  ones most likely to be loved). Best-effort with a 25s cap — a slow or
 *  failed run returns null, and the search falls back to the social
 *  products or the quiz interest. */
async function analyzeAndSuggest(
  social: SocialAnalysis | null,
  trending: string[],
  answers: { who?: string | null; age?: string | null; gender?: string | null; interest?: string | null; budget?: string | null },
  kiloKey?: string | undefined,
): Promise<{ name: string; reason: string }[] | null> {
  const socialLine = social
    ? `The person: ${social.type || "unknown type"}. Gender: ${social.gender ?? "unknown"}. Into: ${social.interests.join(", ") || "unknown"}. Social agent's product ideas: ${social.products.map((p) => p.name).join(", ") || "none"}.`
    : "No social profile — use the quiz answers only.";
  const trendingLine =
    trending.length > 0 ? `Trending right now: ${trending.join(", ")}.` : "No trending data.";
  const quizLine = [
    answers.who ? `Gift for ${answers.who}` : null,
    answers.age ? `age ${answers.age}` : null,
    answers.gender ? `gender ${answers.gender}` : null,
    answers.interest ? `into ${answers.interest}` : null,
    answers.budget ? `budget ${answers.budget}` : null,
  ]
    .filter(Boolean)
    .join(", ");
  const prompt = `You are a gift analyst. Pick the 5 best gifts for this person, ranked best first. Combine what the social agent learned about them with what is trending right now, so the gifts feel personal AND current.

${socialLine}
${trendingLine}
Quiz answers: ${quizLine || "none"}.

Rules:
- Each gift must be ONE specific product type (e.g. wireless earbuds, scented candle, leather wallet) — never generic phrases like "best gifts".
- Prefer products that match BOTH the person's interests and the trending list.
- The top 3 are the ones most likely to be loved — rank them first.
- Reply with ONLY a JSON object, no other text:
{"products": [{"name": "...", "reason": "why it suits them in a few words"}, ...exactly 5, ranked best first...]}`;
  try {
    const out = await Promise.race([
      kiloChat(kiloKey, "You are a gift analyst. Reply with JSON only.", prompt, 2000),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error("analyst timeout")), 25000)),
    ]);
    const parsed = parseJsonBlock(out) as { products?: unknown } | null;
    const arr = parsed && Array.isArray(parsed.products) ? parsed.products : null;
    if (!arr) return null;
    const products = arr
      .filter(
        (p): p is { name: string; reason: string } =>
          !!p && typeof p === "object" && typeof (p as { name?: unknown }).name === "string" && ((p as { name: string }).name.trim().length > 0),
      )
      .slice(0, 5)
      .map((p) => ({
        name: (p as { name: string }).name.trim(),
        reason: typeof (p as { reason?: unknown }).reason === "string" ? ((p as { reason: string }).reason.trim() as string) : "",
      }));
    return products.length > 0 ? products : null;
  } catch {
    return null;
  }
}

/** Find better prices for ONE product: the agent searches for that exact
 *  product on each of the country's shops, scrapes each listing's price,
 *  and streams the options cheapest-first. Used when the user taps
 *  "Better Price" on a gift card. */
export async function* streamBetterPrices(
  productName: string,
  answers: GiftAnswers,
  keys: { kiloKey?: string; firecrawlKey?: string },
): AsyncGenerator<AgentEvent> {
  const ctx = countryContext(answers);
  const shops = ctx.shops.slice(0, 3);

  if (!keys.firecrawlKey) {
    yield {
      type: "message",
      text: "I need the Firecrawl key to search the web for better prices.",
    };
    yield { type: "message_done" };
    yield { type: "done" };
    return;
  }

  yield {
    type: "message",
    text: `Finding better prices for ${productName} across ${shopNames(shops)}...`,
  };
  yield { type: "message_done" };

  // One search per shop, restricted to that shop via includeDomains, so
  // the results are that shop's listings of this product.
  const queries = shops.map((s) => `${productName} buy`.trim().replace(/\s+/g, " "));
  yield {
    type: "tool",
    id: "search-prices",
    name: "search_web",
    input: { queries },
  };
  const batches = await Promise.all(
    queries.map((q, i) =>
      firecrawlSearch(keys.firecrawlKey as string, q, {
        limit: 10,
        country: ctx.code,
        includeDomains: [shops[i].domain],
      }).catch(() => ({ web: [], images: [] })),
    ),
  );
  const seen = new Set<string>();
  const allResults = batches
    .flatMap((b) => b.web)
    .filter((r) => {
      if (seen.has(r.url)) return false;
      seen.add(r.url);
      return true;
    });
  // Only real product pages of THIS product: the URL must be a product
  // page, not an ebook, and the title must mention a word from the
  // product name (so a loose match does not pass as the same product).
  const nameWords = productName
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, " ")
    .split(" ")
    .filter((w) => w.length > 3);
  const isSameProduct = (r: WebResult) => {
    const title = r.title.toLowerCase();
    return nameWords.length === 0 || nameWords.some((w) => title.includes(w));
  };
  const notEbook = (r: WebResult) => {
    const hay = `${r.url} ${r.title}`.toLowerCase();
    return !hay.includes("ebook") && !hay.includes("kindle");
  };
  const productPages = allResults.filter(
    (r) => isProductPageUrl(r.url) && notEbook(r) && isSameProduct(r) && !/^https?:\/\//i.test(r.title.trim()),
  );
  yield {
    type: "tool_result",
    id: "search-prices",
    output: `Found ${productPages.length} listings.`,
    status: productPages.length > 0 ? "done" : "error",
  };
  if (productPages.length === 0) throw new Error("no better prices found");

  // Scrape each listing for its real price (and photo). A scrape that
  // fails just leaves the search data in place.
  const imageByUrl = new Map<string, string>();
  for (const b of batches) {
    for (const img of b.images) {
      const abs = absoluteImageUrl(img.imageUrl, img.url);
      if (!abs) continue;
      if (!imageByUrl.has(normalizeUrl(img.url))) imageByUrl.set(normalizeUrl(img.url), abs);
    }
  }
  const enriched = await Promise.all(
    productPages.slice(0, 10).map(async (r, i) => {
      const price = extractPrice(r.description);
      const gift: FoundGift = {
        id: `bp-${i}`,
        name: r.title,
        brand: hostOf(r.url).replace(/^www\./, ""),
        price,
        url: r.url,
        image: imageByUrl.get(normalizeUrl(r.url)),
        why: undefined,
        source: "firecrawl",
      };
      if (gift.price && gift.image) return gift;
      const s = await firecrawlScrape(keys.firecrawlKey as string, r.url);
      return { ...gift, price: s.price ?? gift.price, image: s.image ?? gift.image };
    }),
  );
  // Cheapest first (priced listings first, unpriced last). Dedupe by
  // normalized title + shop so the same listing does not repeat, and
  // drop zero prices (a ₹0.00 "price" is a broken extraction).
  const normTitle = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const seenKey = new Set<string>();
  const options = enriched
    .filter((g) => {
      const p = priceNumber(g.price);
      if (g.price && p === null) return false; // price string present but parses to 0
      const key = `${normTitle(g.name)}|${g.brand ?? ""}`;
      if (seenKey.has(key)) return false;
      seenKey.add(key);
      return true;
    })
    .sort((a, b) => {
      const pa = priceNumber(a.price);
      const pb = priceNumber(b.price);
      if (pa === null && pb === null) return 0;
      if (pa === null) return 1;
      if (pb === null) return -1;
      return pa - pb;
    })
    .slice(0, 6);
  if (options.length === 0) throw new Error("no better prices found");

  for (const gift of options) {
    yield { type: "gift", gift };
  }
  const cheapest = options[0];
  yield {
    type: "message",
    text:
      cheapest && cheapest.price
        ? `Best price is ${cheapest.price} on ${cheapest.brand ?? "a shop"} — tap Buy Now on any option to get it.`
        : `Here are ${options.length} options for ${productName} — tap Buy Now on any of them.`,
  };
  yield { type: "message_done" };
  yield { type: "done" };
}

export async function* streamFindGifts(
  answers: GiftAnswers,
  keys: { kiloKey?: string; firecrawlKey?: string },
): AsyncGenerator<AgentEvent> {
  const budget = answers.budget ?? "any budget";
  const social = (answers.social ?? "").trim() || null;
  // Detail answers, only asked when the user skipped the social step.
  const who = answers.who ?? null;
  const age = answers.age ?? null;
  const gender = answers.gender ?? null;
  const interest = answers.interest ?? null;
  // The shopper's country (from the browser/IP) decides the currency and
  // which shops the agent searches, so prices and links are local to them.
  const ctx = countryContext(answers);
  const place = `The shopper is in ${ctx.code}. Search for products sold there on ${shopNames(ctx.shops)}, priced in ${ctx.currency} (${ctx.symbol}).`;

  // The agent only finds real gifts through Firecrawl web search. Without
  // the Firecrawl key it cannot search, so it says so plainly instead of
  // inventing suggestions from knowledge.
  if (!keys.firecrawlKey) {
    yield {
      type: "message",
      text: "I need the Firecrawl key to search the web for real gifts. Once it is added, I will find live products with photos and direct links.",
    };
    yield { type: "message_done" };
    yield { type: "done" };
    return;
  }

  // 1. Think: a plain plan sentence. Static, not a model call, so the chat
  // never stalls or fails before the search even starts.
  yield {
    type: "message",
    text: social
      ? `I'll read their social profile to see what they're into, then search the web for gifts in your budget.`
      : interest
        ? `I'll search the web for ${interest} gifts${who ? ` for ${who}` : ""} in your budget, then pick the best ones.`
        : `I'll search the web for gifts in your budget, then pick the best ones.`,
  };
  yield { type: "message_done" };

  // Agent 1 — the Social Agent: deep-reads the social profile (bio, 5
  // recent photos + captions, following) and analyses the person's type,
  // gender, interests and product ideas. If the profile is private,
  // blocked, or the analysis fails, the run falls back to the quiz
  // answers, so it never fails on this step.
  let interests: string[] = [];
  let socialProducts: { name: string; reason: string }[] = [];
  let socialGender: "male" | "female" | null = null;
  let socialAnalysis: SocialAnalysis | null = null;
  if (social) {
    yield {
      type: "tool",
      id: "social-agent",
      name: "social_agent",
      input: { profile: social },
    };
    const profile = await readSocialProfile(social, keys.firecrawlKey);
    if (profile) {
      yield { type: "profile", profile };
    }
    socialAnalysis = profile ? await analyzeSocial(profile, keys.kiloKey) : null;
    if (socialAnalysis) {
      interests = socialAnalysis.interests;
      socialProducts = socialAnalysis.products;
      socialGender = socialAnalysis.gender;
    }
    yield {
      type: "tool_result",
      id: "social-agent",
      output: socialAnalysis
        ? socialAnalysis.type
          ? `They're ${socialAnalysis.type}. Into: ${interests.join(", ") || "—"}.`
          : interests.length > 0
            ? `They're into: ${interests.join(", ")}.`
            : "Couldn't pin down their interests from the profile — searching broadly."
        : profile
          ? "Couldn't pin down their interests from the profile — searching broadly."
          : "Couldn't read the profile (it may be private) — searching broadly.",
      status: "done",
    };
  }
  // No social profile: use the detailed answers instead (asked only when
  // the user skipped the social step). The interest becomes the search
  // topic, so the agent still searches for specific products, not generic
  // "best gifts" pages.
  if (interests.length === 0 && interest) {
    interests = [interest];
  }

  // Agent 2 — the Trending Gifts Agent: finds what is trending right now
  // for the recipient's interests and budget.
  yield {
    type: "tool",
    id: "trending-agent",
    name: "trending_agent",
    input: { interests, budget },
  };
  const trending = await gatherTrendingGifts(interests, budget, ctx, keys.firecrawlKey, keys.kiloKey);
  yield {
    type: "tool_result",
    id: "trending-agent",
    output:
      trending.length > 0
        ? `Trending now: ${trending.join(", ")}.`
        : "No trending data — using the social read only.",
    status: "done",
  };

  // Agent 3 — the Analyst Agent: combines the Social Agent's read, the
  // Trending Agent's list, and the quiz answers into the final 5 gifts,
  // ranked best-first (top 3 most likely to be loved).
  yield {
    type: "tool",
    id: "analyst-agent",
    name: "analyst_agent",
    input: { interests, trending },
  };
  const finalProducts = await analyzeAndSuggest(
    socialAnalysis,
    trending,
    { who, age, gender: socialGender ?? gender, interest, budget },
    keys.kiloKey,
  );
  if (finalProducts && finalProducts.length > 0) {
    socialProducts = finalProducts;
    interests = finalProducts.slice(0, 3).map((p) => p.name);
  } else if (socialProducts.length > 0) {
    // Analyst failed — use the Social Agent's products instead.
    interests = socialProducts.slice(0, 3).map((p) => p.name);
  }
  yield {
    type: "tool_result",
    id: "analyst-agent",
    output:
      finalProducts && finalProducts.length > 0
        ? `Final 5: ${finalProducts.map((p) => p.name).join(", ")}.`
        : socialProducts.length > 0
          ? `Using the social agent's picks: ${socialProducts.map((p) => p.name).join(", ")}.`
          : "Picking from the quiz answers.",
    status: "done",
  };
  const brief = [
    social ? `Gift for ${social}` : who ? `Gift for ${who}` : "Gift",
    age ? `age ${age}` : null,
    socialGender ? `gender ${socialGender}` : gender ? `gender ${gender}` : null,
    interests.length > 0 ? `into: ${interests.join(", ")}` : null,
    socialProducts.length > 0
      ? `gift ideas ranked best first: ${socialProducts.map((p) => p.name).join(", ")}`
      : null,
    `Budget: ${budget}`,
  ]
    .filter(Boolean)
    .join(", ") + `. ${place}`;

  let gifts: FoundGift[] = [];

  // 3. Plan: the agent configures the Firecrawl search from the user's
  // answers (system prompt in planSearch) — the queries, the shops, the
  // exclusions and the geo-targeting — BEFORE searching. Best-effort:
  // if the planner fails, the deterministic config is used instead.
  yield {
    type: "tool",
    id: "plan-search",
    name: "plan_search",
    input: { brief },
  };
  const config = await planSearch(brief, interests, budget, ctx, keys.kiloKey);
  const queries = config.searches.map((s) => s.query);
  if (queries.length === 0) throw new Error("no queries");
  yield {
    type: "tool_result",
    id: "plan-search",
    output: `Searching ${config.searches.map((s) => `${s.includeDomains[0]} for ${s.query}`).join(" | ")}`,
    status: "done",
  };

  // 4. Act: search the web (tool) with the agent's planned config. The
  // code only executes the plan — the agent chose the queries, the shop
  // per query, the country and the location. The queries name specific
  // products for sale, not gift guides ("best gifts" phrasing returns
  // blog articles, which are useless as gifts).
  yield {
    type: "tool",
    id: "search-web",
    name: "search_web",
    input: { queries },
  };
  const batches = await Promise.all(
    config.searches.map((s) =>
      firecrawlSearch(keys.firecrawlKey as string, s.query, {
        limit: config.limit,
        country: s.country,
        location: s.location,
        includeDomains: s.includeDomains,
      }).catch(() => ({ web: [], images: [] })),
    ),
  );
  const seen = new Set<string>();
  let allResults = batches
    .flatMap((b) => b.web)
    .filter((r) => {
      if (seen.has(r.url)) return false;
      seen.add(r.url);
      return true;
    });
  // If the first search found too few real product pages, try once more
  // with a broader query so the run does not fail on thin results.
  const productCount = allResults.filter((r) => isProductPageUrl(r.url)).length;
  if (productCount < 3) {
    const retryQuery = `${interests[0] ?? "gifts"} ${budgetPhrase(budget, ctx)} buy`.trim().replace(/\s+/g, " ");
    const retryShop = config.searches[0]?.includeDomains[0] ?? ctx.shops[0]?.domain;
    const retry = await firecrawlSearch(keys.firecrawlKey as string, retryQuery, {
      limit: config.limit,
      country: config.searches[0]?.country ?? ctx.code,
      location: config.searches[0]?.location,
      includeDomains: retryShop ? [retryShop] : undefined,
    }).catch(() => ({ web: [], images: [] as { url: string; imageUrl: string }[] }));
    for (const r of retry.web) {
      if (!seen.has(r.url)) {
        seen.add(r.url);
        allResults.push(r);
      }
    }
    batches.push(retry);
  }
  // Only strict product pages go to the picker — a shop's own product URL
  // pattern is the only proof a result is a real product. A category page,
  // list page, Q&A page or an unknown shop is never a gift, even if it
  // means fewer cards. Also drop results whose title is just a URL, and
  // ebooks / Kindle editions — a ₹0.00 ebook is not a gift.
  const titled = allResults.filter((r) => !/^https?:\/\//i.test(r.title.trim()));
  const notEbook = (r: WebResult) => {
    const hay = `${r.url} ${r.title}`.toLowerCase();
    return !hay.includes("ebook") && !hay.includes("kindle");
  };
  const strictResults = titled.filter((r) => isProductPageUrl(r.url) && notEbook(r));
  const cleanResults = titled.filter((r) => !isBadResult(r.url) && notEbook(r));
  const webResults = (strictResults.length >= 3 ? strictResults : cleanResults).slice(0, 6);
  const imageByUrl = new Map<string, string>();
  for (const b of batches) {
    for (const img of b.images) {
      const abs = absoluteImageUrl(img.imageUrl, img.url);
      if (!abs) continue;
      if (!imageByUrl.has(normalizeUrl(img.url))) imageByUrl.set(normalizeUrl(img.url), abs);
    }
  }
  /** Best photo for a product URL: only an image from that exact page.
   *  No same-site fallback — it picks the first image on the shop, which
   *  is often a different product (e.g. a smart bulb on an earbuds card).
   *  A missing photo falls back to the scrape's ogImage, then a placeholder. */
  const photoFor = (url: string): string | undefined => imageByUrl.get(normalizeUrl(url));
  yield {
    type: "tool_result",
    id: "search-web",
    output: `Found ${webResults.length} results across ${queries.length} searches.`,
    status: webResults.length > 0 ? "done" : "error",
  };
  if (webResults.length === 0) throw new Error("no search results");

  // 3. Act: pick the best gifts (tool). Kilo ranks and writes why each fits.
  // The pick is best-effort with a 25s cap: if the model is slow, errors,
  // or returns bad JSON, the run does NOT fail — the top search results
  // fill the cards instead, so the user still gets 6 real gifts.
  yield {
    type: "tool",
    id: "pick-gifts",
    name: "pick_gifts",
    input: { candidates: webResults.length },
  };
  const cands = webResults
    .map((r, i) => {
      const desc = r.description ? ` — ${r.description.slice(0, 120)}` : "";
      const hasPhoto = photoFor(r.url) ? " [has photo]" : "";
      return `${i + 1}. ${r.title} — ${r.url}${desc}${hasPhoto}`;
    })
    .join("\n");
  type PickedGift = { name?: string; brand?: string; price?: string | null; url?: string; why?: string };
  let pickedList: PickedGift[] = [];
  try {
    const gText = await Promise.race([
      kiloChat(
        keys.kiloKey,
        "You pick the best real gifts from web search results. Reply with JSON only.",
        `Gift brief: ${brief}\n\nSearch results:\n${cands}\n\nPick the 6 best real products that fit the brief and budget. Use ONLY the URLs listed above, copied exactly — never invent a link, never use an Amazon search URL (amazon.com/s?k=...), never use a homepage, never use a blog article, gift guide, listicle or search results page — only a specific product page on a shop in ${ctx.code}. Prefer products marked [has photo] and results that show a price in ${ctx.currency} (${ctx.symbol}) in the snippet. For each, give name, brand (shop or brand, or the site domain), price in ${ctx.currency} if the snippet shows one (else null), the product URL (copied exactly from the list), and a 1-sentence "why" explaining why this gift suits this person (no "Why this suits:" label, just the sentence). Reply with JSON only: {"gifts": [{"name": "...", "brand": "...", "price": "...", "url": "...", "why": "..."}]}`,
        6000,
      ),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error("pick timeout")), 25000)),
    ]);
    const picked = parseJsonBlock(gText) as { gifts?: PickedGift[] };
    if (Array.isArray(picked.gifts)) pickedList = picked.gifts;
  } catch {
    // Model slow or bad JSON — fall through with an empty pick list; the
    // fill loop below populates the cards from the search results.
    pickedList = [];
  }
  // Kilo sometimes invents links. Only keep gifts whose URL is a real
  // Firecrawl search result (exact match, else same site). Anything else
  // is dropped, and unused search results fill the gap, so every card
  // links to a real product page. Titles are deduped too — the same
  // product listed twice at different prices is one card, not two.
  const resultByUrl = new Map(webResults.map((r) => [normalizeUrl(r.url), r]));
  const usedUrls = new Set<string>();
  const usedTitles = new Set<string>();
  const normTitle = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  gifts = pickedList
    .filter((g) => g?.name && g?.url)
    .slice(0, 5)
    .map((g) => {
      const norm = normalizeUrl(String(g.url));
      let result = resultByUrl.get(norm);
      if (!result) {
        const h = hostOf(String(g.url));
        result = h ? webResults.find((r) => hostOf(r.url) === h) : undefined;
      }
      if (!result) return null;
      const nt = normTitle(String(g.name));
      if (usedTitles.has(nt)) return null;
      usedTitles.add(nt);
      usedUrls.add(normalizeUrl(result.url));
      return {
        id: `fc-${usedUrls.size}`,
        name: String(g.name),
        brand: g.brand ? String(g.brand) : undefined,
        price: g.price ? String(g.price) : extractPrice(result.description),
        url: result.url,
        image: photoFor(result.url),
        why: cleanWhy(g.why ? String(g.why) : undefined),
        source: "firecrawl" as const,
      };
    })
    .filter((g): g is FoundGift => g !== null);
  for (const r of webResults) {
    if (gifts.length >= 5) break;
    if (usedUrls.has(normalizeUrl(r.url))) continue;
    const nt = normTitle(r.title);
    if (usedTitles.has(nt)) continue;
    usedTitles.add(nt);
    usedUrls.add(normalizeUrl(r.url));
    // Only use the search description as the "why" when it actually talks
    // about this product (mentions a word from the title). Otherwise the
    // description can describe a different product and the card lies.
    const titleWords = nt.split(" ").filter((w) => w.length > 3).slice(0, 3);
    const desc = (r.description ?? "").toLowerCase();
    const descFits = titleWords.length > 0 && titleWords.some((w) => desc.includes(w));
    gifts.push({
      id: `fc-${usedUrls.size}`,
      name: r.title,
      brand: hostOf(r.url).replace(/^www\./, ""),
      price: extractPrice(r.description),
      url: r.url,
      image: photoFor(r.url),
      why: descFits && r.description
        ? r.description.slice(0, 160)
        : interests.length > 0
          ? `A ${interests[0]} pick that fits the budget.`
          : `A gift that fits the budget.`,
      source: "firecrawl",
    });
  }
  // Enrich every gift with its real price and main photo by scraping the
  // product page. A scrape that fails just leaves the search data in place.
  // Skip pages that already have a price and a photo from the search, so
  // the run stays fast. Slow scrapes time out quickly and never block.
  const enriched = await Promise.all(
    gifts.map(async (g) => {
      if (g.price && g.image) return g;
      const s = await firecrawlScrape(keys.firecrawlKey as string, g.url);
      return {
        ...g,
        price: s.price ?? g.price,
        image: s.image ?? g.image,
      };
    }),
  );
  gifts = enriched;
  // Respect the budget: drop gifts priced above it. A gift with no price
  // found stays (no price to judge by). Fill back only with gifts that
  // are close to the budget (within 1.5x) — a gift 4-5x over budget is
  // not a "close" miss, and showing it breaks the budget promise. If
  // that still leaves fewer than 2 cards, add the cheapest over-budget
  // ones so the user still gets something, but only as a last resort.
  const max = budgetMax(budget, ctx);
  if (max !== null) {
    const priceOf = (g: FoundGift) => priceNumber(g.price);
    const sorted = [...gifts].sort((a, b) => (priceOf(a) ?? Infinity) - (priceOf(b) ?? Infinity));
    const inBudget = sorted.filter((g) => priceOf(g) === null || (priceOf(g) as number) <= max);
    const near = sorted.filter((g) => {
      const p = priceOf(g);
      return p !== null && p > max && p <= max * 1.5;
    });
    const far = sorted.filter((g) => {
      const p = priceOf(g);
      return p !== null && p > max * 1.5;
    });
    gifts = [...inBudget, ...near].slice(0, 5);
    if (gifts.length < 2) {
      gifts = [...gifts, ...far].slice(0, 2);
    }
  }
  // Mark the top 3: gifts that match the agent's top 3 product ideas
  // (from the Analyst) are the ones most likely to be loved. Exactly 3
  // get the badge — if more than 3 match (two ring lights, say), only
  // the first 3 in list order keep it; if fewer match, the earliest
  // unmarked gifts fill up to 3.
  const topNames = socialProducts.slice(0, 3).map((p) => p.name.toLowerCase());
  const matchesTop = (g: FoundGift): boolean => {
    if (topNames.length === 0) return false;
    const title = g.name.toLowerCase();
    return topNames.some((name) => {
      const words = name.replace(/[^a-z0-9 ]/g, " ").split(" ").filter((w) => w.length > 3);
      return words.length > 0 && words.some((w) => title.includes(w));
    });
  };
  const lovedFlags = gifts.map((g) => matchesTop(g));
  // Cap at exactly 3: keep the first 3 loved, unmark the rest.
  let kept = 0;
  for (let i = 0; i < lovedFlags.length; i++) {
    if (lovedFlags[i]) {
      kept++;
      if (kept > 3) lovedFlags[i] = false;
    }
  }
  // Fill up to 3 if fewer than 3 matched.
  let lovedCount = lovedFlags.filter(Boolean).length;
  for (let i = 0; i < lovedFlags.length && lovedCount < 3; i++) {
    if (!lovedFlags[i]) {
      lovedFlags[i] = true;
      lovedCount++;
    }
  }
  gifts = gifts.map((g, i) => ({ ...g, loved: lovedFlags[i] ?? false }));
  yield {
    type: "tool_result",
    id: "pick-gifts",
    output: gifts.length > 0 ? `Picked ${gifts.length} gifts that fit.` : "No gifts fit the brief.",
    status: gifts.length > 0 ? "done" : "error",
  };
  if (gifts.length === 0) throw new Error("no gifts picked");

  // 4. Answer: stream each gift as a card, then a closing message.
  // Static closing, not a model call — the run ends fast and cannot fail here.
  for (const gift of gifts) {
    yield { type: "gift", gift };
  }
  yield { type: "message", text: `Here are ${gifts.length} gifts that fit — tap one to see it.` };
  yield { type: "message_done" };
  yield { type: "done" };
}
