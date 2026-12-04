# Pogo — BASE ONLY

Week 1 (Gifting or games), Netlify Server only. Deadline: Tue Dec 8, 1:29pm IST.

This is the base only, as approved by Suvo. No AI question generator, no emoji-city game, no real/fake images, no scoring, no timer yet — Suvo will give the main game content after the base is deployed.

## What the base has
- Home page + room lobby (`pages/index.js`, React + shadcn UI on the game's own palette): name input, Create Room, Join Room with a 4-letter code, room code, shareable link + copy button, live player list, host badge, waiting state, placeholder game area ("AI questions will appear here"). Built with `next build` (static export) to `out/`, served by the Netlify Server.
- Netlify Server (`netlify/server/index.ts`): `http.Server` + `ws` via the upgrade event (NOT a bare exported Express app — WebSocket upgrades get 501 that way). Rooms live in memory only. Serves the static export from `out/` locally.
- WebSocket messages: `create_room`, `join_room {code, name}`, `player_list` broadcast, `ping`/`pong`, `leave`. Clients reconnect on close.

## Run locally
```bash
cd ~/workspace/netlify-unwrapped/pogo
npm install
npm run build   # static export to out/
npm run server  # serves out/ + WebSockets on http://localhost:8080 (or PORT env var)
```
Open http://localhost:8080 in two tabs, create a room in one, join with the code in the other — the player list updates live in both. (`npm run dev` serves the React app on :3000 for UI work; the WebSocket server is separate.)

## Deploy (Netlify)
```bash
npx netlify login
npx netlify init   # link/create site, credit-based plan required for Netlify Server
npx netlify deploy --prod
```
Server needs a credit-based Netlify plan (free during Early Access). If login/plan blocks deploy, that is the blocker to report — do not invent an account.
