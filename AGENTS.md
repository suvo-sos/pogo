# AGENTS.md — Netlify Unwrapped: Pogo + Gift Guide

Read this before doing any work on this project. It is the single source of truth
for why the project exists, what is done, and what is left.

---

## 1. Why we are building this

**Netlify Unwrapped 2026** — a two-week holiday hackathon (Dec 1–14, 2026).

- **Week 1 (Dec 1–7): Gifting or games.** Submissions close **Mon Dec 7, 11:59pm PT
  = Tue Dec 8, 1:29pm IST.**
- **Week 2 (Dec 8–14): Work tools or year in review.** Closes Dec 14, 11:59pm PT.
- **Finale:** Dec 18 (all winners announced together).
- **Prizes:** Grand $3,000 / $1,500 / $1,000. Weekly top 3: $1,000 + 10k credits /
  $750 + 5k credits / $500 + 3k credits. Everyone who ships gets a showcase spot.
- **Judges:** Matt Biilmann (Netlify CEO) and Wade Wegner (SVP Product).
  Judging is **creativity, use of the Netlify primitive, and polish** — equal weight.
- **Rules that matter:** app must be new (built on/after Dec 1). Submit a live Netlify
  URL. Keep it live and free to use. No new production deploys after submission
  until winners are announced. Up to **2 apps per week, one per theme**, each a
  separate project.
- **Hackathon page:** https://www.netlify.com/unwrapped/

**We are building TWO apps for Week 1** (one per theme in the "Gifting or games" track):

| App | Theme | Netlify primitive | Status |
|-----|-------|-------------------|--------|
| **Pogo** | Holiday game to play after dinner | Netlify Server | Live, needs AI game content |
| **Gift Guide** | A gift guide for the impossible friend | Netlify Agent Runners | In progress — agent live, results show as a MascotCards deck (2026-12-05) |

**The bar (Suvo's words):** real and useful beats gimmicks. No cheap ideas.
No re-pitch of anything he already rejected (see §6). A pick must be genuinely
new and history-making, not something everyone will make.

---

## 2. Pogo — the holiday game (Netlify Server)

### What it is
A live game played after dinner by the whole family across ages — mom, dad,
grandma, sons — each on their own phone. A main AI on Netlify Server creates
weird questions live (e.g. guess the city by 3 emojis, guess real vs fake image),
family guesses on phones, the AI judges correct and scores live.
**The AI judge is the core, not the game itself.**

### What is DONE
- **Repo:** https://github.com/suvo-sos/pogo (public, branch `master`).
  Local copy: `~/workspace/netlify-unwrapped/pogo`.
  Git author: `suvo-sos <suvo.pad.uio@gmail.com>`.
- **Base:** home page + room create/join (4-letter code) + Netlify Server
  (WebSockets, in-memory rooms). Tested locally with 2 players in room ZGGQ.
- **Server:** `netlify/server/index.ts` — a long-running Node `http.Server` +
  `ws` via the upgrade event. **NOT a bare exported Express app** (WebSocket
  upgrades get 501 that way). WebSocket protocol: `create_room`, `join_room
  {code, name}`, `player_list` broadcast, `ping`/`pong`, `leave`. Clients
  reconnect on close. `/health` returns `{"ok":true,"rooms":0}`.
- **Live:** https://pogo-927.netlify.app — site name `pogo-927`
  (pogo.netlify.app was taken), site ID `f33ff0af-6998-40b9-bde0-ce882bde2262`,
  team "Suvo pad's team" (account ID 6b122f2b1b060c5083fdaf40, plan Free).
  Netlify login: **suvo.pad.uio@gmail.com** ("Suvo pad") — the new account,
  NOT suvo.uio@gmail.com.
- **UI:** shadcn (Tailwind v4 + Button/Input/Card/Badge) in the game palette
  (bg `#14101f`, card `#221c38`, border `#3a2f5e`, yellow `#ffb703`, muted
  `#b9b3d0`). Frontend is the React/Next.js app — `pages/index.js` is the full
  Home + Lobby (name input, Create Room, Join by code, room code + share link +
  Copy link, live player list with HOST badge, connection status, errors,
  placeholder game area, `?room=ABCD` deep link). Static export
  (`output: "export"` → `out/`); server serves `out/`; netlify.toml
  publish = `out`, command = `npm run build`.
- **Mobile optimised:** proper viewport via `next/head` in `pages/_app.js`
  (do NOT also put it in `_document.js` — that created a duplicate meta;
  `_document.js` exists with an empty Head), safe-area insets
  (`env(safe-area-inset-*)`, 1.5rem floor), `min-h-dvh`, lobby buttons h-12,
  `touch-action: manipulation`, no tap highlight, no text-size-adjust.
  Verified with a 390px mobile screenshot: fits, no overflow, big tap targets.
- **TypeScript:** set up 2026-12-04 (TS 5.9.3, `@types/react`, `@types/node`,
  `tsconfig.json`). `tsc --noEmit` clean, build passes. `netlify/server/` is
  excluded from type-checking (standalone Node server, not part of the Next app).
  **Do NOT install TypeScript 7** — Next.js 15 does not support it
  (build fails: "TypeScript 7.0.2 is not supported by this version of Next.js").
- **Login wall FIXED:** site was created Private (`sso_login: true`, account
  `site_sso_login: true`) returning HTTP 401. Fixed by a direct site-level API
  PATCH with Suvo's personal access token
  (`PATCH /api/v1/sites/{id} {"sso_login": false}`). `updateSite`/`updateAccount`
  via CLI OAuth and the account-level PATCH did NOT work. Site now returns
  HTTP 200. **Never record or repeat the token value.**
- **Deploy fix:** `NETLIFY_NEXT_PLUGIN_SKIP = "true"` in netlify.toml
  `[build.environment]` — the auto-detected `@netlify/plugin-nextjs` failed
  because publish/ had no `.next` output (Pogo is static + Netlify Server,
  not Next SSR).
- **Deploy quirk:** the Netlify CLI reports a 422 `JSONHTTPError: no records
  matched` and exit code 1, but the deploy still publishes and goes live.
  **Check the API/site state (published_deploy) and the live URL — do not
  trust the CLI exit code alone.**
- **Netlify CLI:** `npm install -g netlify-cli` (27.23.0). It vanished from
  /usr/bin after a VM/service restart once; reinstall if `netlify: command
  not found`. Login/config in `~/.config/netlify/config.json` survives.
- **Screenshots:** headless Chrome via
  `~/workspace/bin/kane-chrome.sh --headless --disable-gpu --no-sandbox
  --window-size=390,844 --screenshot=<path> --virtual-time-budget=6000 <url>`.
  A "Powered by Netlify" badge appears bottom-right in screenshots (free-plan
  badge, not part of the app).

### What is LEFT for Pogo
- **AI game content (the only outstanding work).** No AI question generator,
  no scoring, no timer, no emoji-city, no real-vs-fake content yet. The README
  states Suvo will give the main game content after the base is deployed.
  When he provides it: build the AI judge/questions on the server, redeploy,
  verify live. **Week 1 deadline: Dec 8, 1:29pm IST.**
- Do not start the AI content until Suvo gives it. Do not invent it.

---

## 3. Gift Guide — the gift-finding agent (Netlify Agent Runners)

### What it is
A gift guide app. **An agent finds the gift.** For the "impossible friend" —
someone hard to shop for. The agent is the core feature, powered by
**Netlify Agent Runners** (not Netlify Server — Agent Runners is the right
primitive here; Server was a forced fit for a gift guide).

### What is DONE
- **Decision (2026-12-04):** build a gift guide app, agent finds gifts, use
  Netlify Agent Runners. Whether this replaces Pogo or is a second app
  alongside Pogo is **unresolved** — Suvo did not answer that question.
  Assume second app (rules allow 2 per week) unless he says otherwise.
- **Gift results (2026-12-05):** after the agent finishes, the chat clears
  and gifts show as a **MascotCards deck** (`GiftDeck` in
  `components/gift-quiz.tsx`, component in `components/ui/mascot-cards.tsx`
  — the swipe-cards carousel is gone). Real product photo drawn into the
  card's character area via custom `render`, contain-fit in a padded tile;
  tilt / glare / squish / swipe / dock all live. Buy Now (with price) /
  Better Price / Share under the deck act on the front gift. Verified live
  on the Cloudflare preview 3x. **Still open: photo reliability is
  upstream** — some gifts arrive with no usable photo (search-image
  exact-URL match misses, 8s page scrape often empty on Amazon) and show
  the fallback mascot blob; a white product on a white packshot can read
  as a blank tile.
- **Codebase ready:** shadcn project structure, Tailwind CSS v4, TypeScript
  (see §2) — all in place in `~/workspace/netlify-unwrapped/pogo`.
  Default component path is **`/components/ui`** (already exists:
  `badge.tsx`, `button.tsx`, `card.tsx`, `input.tsx`). `components.json`
  aliases: `@/components`, `@/components/ui`, `@/lib`, `@/lib/utils`.
- **Home page REPLACED (2026-12-04):** the gift tree is now the home page
  (`pages/index.tsx` renders the Demo). The old Pogo home/lobby was moved to
  **`/pogo`** (`pages/pogo.js`) — not deleted, still live. `/gifts` is gone
  (404). So the site is now the Gift Guide first, Pogo game at /pogo.
  This settles the earlier open question: the Gift Guide is the main app.

### What is LEFT for Gift Guide
1. **Get the complete `parcel-tree-hero.tsx`** from Suvo. ~~Copy it to
   `/components/ui/parcel-tree-hero.tsx`. Run `npx tsc --noEmit` and
   `npm run build` to verify it compiles. Wire it into a page with real
   parcel data (gifts the agent found).~~ **DONE 2026-12-04** — Suvo sent
   the full file as `You_are_given.txt`; extracted to
   `components/ui/parcel-tree-hero.tsx`, demo to
   `components/parcel-tree-demo.tsx`, live page at `/gifts`. Build +
   type-check pass, deployed and screenshot-verified.
2. **Decide: separate app or same site as Pogo?** ~~If separate, create a new
   Netlify site + repo for the gift guide. If same site, it replaces Pogo's
   home. Ask Suvo — do not guess.~~ **DECIDED 2026-12-04:** same site — the
   gift tree IS the home page now. Pogo lobby moved to `/pogo` (still live).
3. **Build the gift-finding agent on Netlify Agent Runners.** Define what the
   user tells the agent about the person (interests, budget, what makes them
   impossible to shop for) and how the agent finds real gifts (products with
   links/prices). This is the core — do not build a static gift list and call
   it an agent.
4. **Deploy live** to Netlify and verify. Submit the live URL before
   **Dec 8, 1:29pm IST** (Week 1 deadline).

---

## 4. Tech stack

- **Netlify credits — DO NOT WASTE THEM (2026-12-04):** 11 production deploys
  burned **165 credits (15 per deploy)**. Only **~135 credits left** (~8 deploys)
  of the 300/month free plan; period resets Jan 4, 2027, but the hackathon
  deadline is Dec 8. **Rule: build + test locally, preview on Cloudflare
  Pages, deploy to Netlify ONLY for the final submission** (the hackathon
  needs a live Netlify URL). Even big changes go to Cloudflare first.
- **Local build/test (free):** `npm run build` to verify, then run the server
  locally: `PORT=8083 node netlify/server/index.ts` (do NOT use port 8080 —
  code-server — or 8081). Serves `out/` + `/health` + WebSocket rooms.
  Screenshot local with kane-chrome.sh against http://127.0.0.1:8083/.
- **Cloudflare Workers preview (free):** Worker **`pogo-gift-guide`**,
  https://pogo-gift-guide.suvo-pad.workers.dev/ — serves the static export
  (`out/`) via the ASSETS binding (`src/index.ts` + `wrangler.toml`).
  Deploy with `wrangler deploy` (needs `CLOUDFLARE_API_TOKEN` from
  `~/.config/cloudflare/api_token`; wrangler 4.171.0). The workers.dev
  subdomain `suvo-pad` was registered via the Cloudflare API. **Verified
  live in the real browser: gift tree renders.** NOTE: curl and browser.open
  from this VM CANNOT reach workers.dev (empty reply / 403) — that is a
  fetch-path quirk, not the Worker; verify via the live browser or the
  user's phone. The old Pages project `pogo-gift-guide.pages.dev` still
  exists but the Worker is now the preview. **Caveat: the Worker is
  static-only for now — it serves the gift-tree home page, but the Netlify
  Server (WebSocket rooms for `/pogo`) does NOT run there, so the `/pogo`
  lobby cannot connect on Cloudflare. The full game still needs Netlify.**
- **Netlify (final only):** `netlify deploy --build --prod`. See the deploy
  quirk in §2 — verify via API/live URL, not CLI exit code.

- **Next.js 15** (Pages Router, `pages/`), React 19, static export
  (`output: "export"` → `out/`).
- **Tailwind CSS v4** (`@tailwindcss/postcss`), styles in `styles/globals.css`.
- **shadcn/ui** — components in `components/ui/`, utils in `lib/utils.ts`
  (`cn()` helper). `components.json` style `new-york`, baseColor `neutral`,
  CSS variables on, `tsx: false` (pages are JS; components are TSX).
- **TypeScript 5.9.3** — for `.tsx` components only. Pages are `.js`.
  `tsconfig.json` exists; `netlify/server/` excluded from type-check.
- **Netlify Server** (`netlify/server/index.ts`) — Node `http.Server` + `ws`.
  Serves `out/` statically and handles `/ws` WebSocket upgrades + `/health`.
- **Netlify Agent Runners** — for the Gift Guide agent (not yet set up).

## 5. Project structure

```
~/workspace/netlify-unwrapped/pogo/
  netlify/
    server/index.ts      # Netlify Server: HTTP + WebSocket + /health
  pages/
    _app.js              # viewport meta (next/head), global CSS import
    _document.js         # empty Head (do NOT add viewport here)
    index.js             # Home + Lobby (full game UI)
  components/
    ui/                  # shadcn components + parcel-tree-hero.tsx (pending)
      badge.tsx  button.tsx  card.tsx  input.tsx
  lib/
    utils.ts             # cn() helper
  styles/
    globals.css          # Tailwind + game palette + mobile fixes
  netlify.toml           # publish = "out", NETLIFY_NEXT_PLUGIN_SKIP = "true"
  next.config.mjs        # output: "export"
  components.json        # shadcn config
  tsconfig.json          # TypeScript (TS 5.9.3)
  package.json
```

## 6. Rejected ideas — DO NOT re-pitch

All rejected 2026-12-04 for Netlify Unwrapped Week 1:
- **GiftLock** — family wishlist with duplicate-gift claim lock. Suvo called it
  cheap/bad.
- **Steal-A-Gift Live** — multiplayer White Elephant. Everyone will make it.
- **Find The Jingle** — cheap.
- **Dinner Band** — family band game, Server as conductor. He had already said no.
- **Sound Clash** — mystery sound on all phones, tap the matching picture. No.
- Floated but not picked: 2-pairs+1-imposter room game; imposter emoji game
  (4 normal + 1 imposter, imposter conveys a country with 3 emojis).

## 7. Standing rules for this project

- **Ask before building anything.** Discuss the idea first. (Lesson from
  2026-11-23: do not build without asking.)
- **Short replies, in English.** Suvo reads short messages. No sugarcoating.
  Funny like Akshay Kumar — quick desi wit, one-liners not lectures.
- **Verify live before claiming done.** Check the live URL and screenshot the
  surface he actually sees. Never present an unverified change as verified.
- **Do setup steps now, not later, when the site is already open** — he will
  forget and have to re-figure it out.
- **Git:** push all changes, don't ask (his standing instruction for this
  project, 2026-11-15). Commit author `suvo-sos <suvo.pad.uio@gmail.com>`.
- **WhatsApp:** send URLs as bare plain text, not markdown links — markdown
  links do NOT deliver as tappable links in WhatsApp.
- **Never record or repeat secret values** (tokens, keys, passwords).
- **Do not re-pitch rejected ideas** (§6) or deleted Hacksgiving ideas.
- **Do not mention Momo.** (Suvo, 2026-12-04: "momo is done… dont mention
  momo from now".)

## 8. Key links

- Hackathon: https://www.netlify.com/unwrapped/
- Pogo live: https://pogo-927.netlify.app
- Pogo repo: https://github.com/suvo-sos/pogo
- Pogo health: https://pogo-927.netlify.app/health
- Netlify admin: https://app.netlify.com/projects/pogo-927
