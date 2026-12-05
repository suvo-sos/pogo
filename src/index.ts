import { streamFindGifts, type AgentEvent } from "./find-gifts";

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
      const answers = (await request.json().catch(() => ({}))) as Record<string, string | null>;
      // The visitor's country comes from Cloudflare (CF-IPCountry); the
      // agent uses it for local currency and shops. The browser's locale
      // and timezone arrive in the body as a fallback.
      const country = request.headers.get("CF-IPCountry") ?? undefined;
      const stream = new ReadableStream({
        async start(controller) {
          const encoder = new TextEncoder();
          try {
            for await (const event of streamFindGifts(
              { ...answers, country: answers.country ?? country },
              {
                kiloKey: env.KILO_API_KEY,
                firecrawlKey: env.FIRECRAWL_API_KEY,
              },
            )) {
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
      return new Response(stream, {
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
