import { findGifts } from "./find-gifts";

type Env = {
  ASSETS: Fetcher;
  KILO_API_KEY?: string;
  FIRECRAWL_API_KEY?: string;
};

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/api/find-gifts" && request.method === "POST") {
      try {
        const answers = (await request.json()) as Record<string, string | null>;
        const result = await findGifts(answers, {
          kiloKey: env.KILO_API_KEY,
          firecrawlKey: env.FIRECRAWL_API_KEY,
        });
        return Response.json(result, { headers: { "Cache-Control": "no-store" } });
      } catch (err) {
        return Response.json(
          { error: "gift search failed", detail: String((err as Error)?.message ?? err) },
          { status: 502, headers: { "Cache-Control": "no-store" } },
        );
      }
    }

    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<Env>;
