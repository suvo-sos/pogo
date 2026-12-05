import { streamBetterPrices, streamFindGifts, type AgentEvent } from "./find-gifts";

type Env = {
  ASSETS: Fetcher;
  KILO_API_KEY?: string;
  FIRECRAWL_API_KEY?: string;
};

function toSSE(event: AgentEvent): string {
  return `event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/api/find-gifts" && request.method === "POST") {
      const body = (await request.json().catch(() => ({}))) as Record<string, string | null>;
      const answers = body;
      // The visitor's country comes from Cloudflare (CF-IPCountry); the
      // agent uses it for local currency and shops. The browser's locale
      // and timezone arrive in the body as a fallback.
      const country = request.headers.get("CF-IPCountry") ?? undefined;
      const keys = { kiloKey: env.KILO_API_KEY, firecrawlKey: env.FIRECRAWL_API_KEY };
      // "Better Price" mode: the user tapped it on a gift card, so the
      // agent searches for that one product across the shops instead of
      // finding new gifts.
      const stream =
        body.mode === "better-price" && typeof body.product === "string" && body.product.trim()
          ? streamBetterPrices(body.product.trim(), { ...answers, country: answers.country ?? country }, keys)
          : streamFindGifts({ ...answers, country: answers.country ?? country }, keys);
      const sse = new ReadableStream({
        async start(controller) {
          const encoder = new TextEncoder();
          try {
            for await (const event of stream) {
              controller.enqueue(encoder.encode(toSSE(event)));
            }
          } catch (err) {
            controller.enqueue(
              encoder.encode(
                `event: error\ndata: ${JSON.stringify({ message: String((err as Error)?.message ?? err) })}\n\n`,
              ),
            );
          } finally {
            controller.close();
          }
        },
      });
      return new Response(sse, {
        headers: {
          "Content-Type": "text/event-stream",
          "Cache-Control": "no-store",
          Connection: "keep-alive",
        },
      });
    }

    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<Env>;
