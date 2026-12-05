# Pogo + Gift Guide — Netlify Unwrapped Week 1

Two apps for **Netlify Unwrapped 2026, Week 1 (Gifting or games)** — one repo, one
live site. Built on/after Dec 1, 2026. Week 1 closes **Mon Dec 7, 11:59pm PT
= Tue Dec 8, 1:29pm IST**.

| App | What it is | Netlify primitive |
|-----|-----------|-------------------|
| **Gift Guide** (main) | An agent finds the gift for the impossible friend | Netlify Server (streaming agent) |
| **Pogo** | A live holiday game for the whole family after dinner | Netlify Server (WebSocket rooms) |

Live: https://pogo-927.netlify.app · Preview: https://pogo-gift-guide.suvo-pad.workers.dev

## Gift Guide — an agent finds the gift

For someone hard to shop for. Paste their social media, or answer a few
questions, and an agent finds **real products** (with photos, prices and buy
links) — no demo data, no made-up gifts.

**How it works**

1. **Home** (`/home`) — a gift tree. Tap a parcel, hit **Find Gifts**.
2. **Quiz** (`/questions`) — paste the person's social media (Instagram / X /
   TikTok), or skip and answer who they are, age, gender, interests, budget.
   Every step is skippable.
3. **Agent** (`/agent`) — three specialised agents run in the open, each as its
   own card in the chat:
   - **Agent 1 — Social:** deep-reads the profile (bio, 5 recent photos +
     captions, who they follow) and works out their type, interests and 5
     product ideas.
   - **Agent 2 — Trending:** searches the web for trending and best-selling
     gifts in their interests and budget.
   - **Agent 3 — Analyst:** combines both with the quiz answers into the
     final 5 gifts, ranked best-first.
   The agent then searches real shops for matching products — only real
   product pages (Amazon, Flipkart, eBay, Walmart, Target, Best Buy, Etsy),
   priced in the visitor's currency and within budget.
4. **Results** (`/final`) — the gifts show as a swipeable card deck with the
   real product photo. **Buy Now** opens the shop, **Better Price** re-searches
   that product across shops cheapest-first, **Share** sends the link.

**The agent** (`src/find-gifts.ts`) streams over SSE from `/api/find-gifts`.
It searches with [Firecrawl](https://www.firecrawl.dev) and reasons with
[Kilo](https://kilo.ai) (`kilo-auto/free`). The search planner is the agent
itself — it picks the shop, filters and query from the brief, not hardcoded
rules. Country-aware: the visitor's country picks the shops and currency
(India → Amazon.in + Flipkart, prices in ₹).

## Pogo — the family game

A live game played after dinner by the whole family across ages — mom, dad,
grandma, sons — each on their own phone. A main AI creates weird questions
live (guess the city by 3 emojis, real vs fake image), the family guesses on
their phones, the AI judges and scores live. **The AI judge is the core.**

Status: the lobby and rooms are live at `/pogo`. AI game content is the one
outstanding piece.

**Rooms:** create a room, share the 4-letter code, family joins from their
phones. WebSocket protocol: `create_room`, `join_room {code, name}`,
`player_list` broadcast, `ping`/`pong`, `leave`. Clients reconnect on close.
`/health` returns `{"ok":true,"rooms":0}`.

## Tech stack

- **Next.js 15** (Pages Router) + React 19, static export (`output: "export"` → `out/`)
- **Tailwind CSS v4** + shadcn/ui, TypeScript 5.9.3 (do not install TS 7 — Next 15 rejects it)
- **Netlify Server** (`netlify/server/index.ts`) — Node `http.Server` + `ws` via
  the upgrade event (not a bare Express export — upgrades 501 that way).
  Serves `out/`, handles WebSocket rooms and `/api/find-gifts`.
- **Cloudflare Worker** (`src/index.ts`) — serves the same static export via
  the ASSETS binding and the same `/api/find-gifts` endpoint, for previews.
- Fonts: Syne (display) + Inter (body). No page ever scrolls — every page is a
  fixed `100dvh` shell that fits the screen.

## Project structure

```
netlify/server/index.ts   # Netlify Server: HTTP + WebSocket rooms + /api/find-gifts
src/
  find-gifts.ts           # The gift-finding agent (3 agents + search planner + filters)
  index.ts                # Cloudflare Worker: serves out/ + /api/find-gifts
pages/
  index.tsx               # Redirects to /home
  home.tsx                # Gift tree
  questions.tsx           # Quiz
  agent.tsx               # Agent chat (SSE)
  final.tsx               # Gift deck
  pogo.js                 # Pogo lobby + game
components/
  gift-flow.tsx           # Shared flow state (answers, gifts) + routes logic
  gift-quiz.tsx           # Quiz, agent chat, gift deck, Better Price
  parcel-tree-demo.tsx    # Gift tree hero (demo parcels)
  ui/                     # shadcn components, parcel-tree-hero, mascot-cards, slide-up-text
lib/sound.ts              # Premium click chime (Web Audio, no file)
```

## Run locally

```bash
npm install
npm run build            # static export to out/
PORT=8083 node netlify/server/index.ts   # serves out/ + WebSockets + /api/find-gifts
```

Open http://localhost:8083. For the gift agent to work, set `FIRECRAWL_API_KEY`
and `KILO_API_KEY` in the environment (or `.env.local` — `npm run server`
loads it). Without the Firecrawl key the agent says so instead of faking
results.

`npm run dev` serves the React app on :3000 for UI work; the WebSocket
server is separate.

## Deploy

**Preview (Cloudflare Worker, free)** — this is where day-to-day changes go:

```bash
export CLOUDFLARE_API_TOKEN=$(cat ~/.config/cloudflare/api_token)
wrangler deploy
```

Live at https://pogo-gift-guide.suvo-pad.workers.dev. The Worker is static-only,
so the `/pogo` lobby cannot connect there — the full game needs Netlify.
Set `FIRECRAWL_API_KEY` and `KILO_API_KEY` as Worker secrets for the agent.

**Production (Netlify, final only)** — Netlify is the submission URL, and
production deploys cost 15 credits each, so this is only for the final
submission:

```bash
netlify deploy --build --prod
```

Live at https://pogo-927.netlify.app. Set `FIRECRAWL_API_KEY` and
`KILO_API_KEY` as site environment variables first, or the gift agent will
not work on the Netlify URL. `netlify.toml` sets `NETLIFY_NEXT_PLUGIN_SKIP =
"true"` — the auto-detected Next.js Runtime plugin fails because there is no
`.next` output (this is a static export + Netlify Server, not Next SSR).

Note: the Netlify CLI sometimes reports a 422 / exit 1 while the deploy
actually publishes — check the live URL, not the exit code.

## Links

- Hackathon: https://www.netlify.com/unwrapped/
- Live (Netlify): https://pogo-927.netlify.app
- Preview (Cloudflare): https://pogo-gift-guide.suvo-pad.workers.dev
- Repo: https://github.com/suvo-sos/pogo
- Netlify admin: https://app.netlify.com/projects/pogo-927
