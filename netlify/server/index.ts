// Pogo — Netlify Server (base only)
// Long-running Node server: http.Server + ws via the upgrade event.
// Do NOT export a bare Express app — WebSocket upgrades get 501 that way.
// Rooms live in memory only. No AI game content in this base.
import http from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import { WebSocketServer } from "ws";
import type { WebSocket } from "ws";
import { streamBetterPrices, streamFindGifts } from "../../src/find-gifts.ts";

const PORT = Number(process.env.PORT || 8080);
// Static export output from `next build` (output: "export"). The React app
// lives here; public/ is copied into out/ by the export.
const PUBLIC_DIR = join(fileURLToPath(new URL(".", import.meta.url)), "..", "..", "out");

type Player = { id: string; name: string; isHost: boolean };
type Room = { code: string; players: Map<WebSocket, Player> };
const rooms = new Map<string, Room>();
const sockets = new Map<WebSocket, { room: string | null; playerId: string | null }>();

const MIME: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json",
  ".png": "image/png",
  ".svg": "image/svg+xml",
};

function newCode(): string {
  const letters = "ABCDEFGHJKMNPQRSTUVWXYZ"; // no I, L, O to avoid confusion
  let code = "";
  do {
    code = Array.from({ length: 4 }, () => letters[Math.floor(Math.random() * letters.length)]).join("");
  } while (rooms.has(code));
  return code;
}

function broadcast(room: Room) {
  const players = [...room.players.values()].map((p) => ({ id: p.id, name: p.name, isHost: p.isHost }));
  const msg = JSON.stringify({ type: "player_list", code: room.code, players });
  for (const ws of room.players.keys()) {
    if (ws.readyState === 1) ws.send(msg);
  }
}

function send(ws: WebSocket, obj: unknown) {
  if (ws.readyState === 1) ws.send(JSON.stringify(obj));
}

const server = http.createServer(async (req, res) => {
  if (req.url === "/health") {
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ ok: true, rooms: rooms.size }));
    return;
  }
  if (req.url === "/api/find-gifts" && req.method === "POST") {
    try {
      const chunks: Buffer[] = [];
      for await (const chunk of req) chunks.push(chunk as Buffer);
      const answers = JSON.parse(Buffer.concat(chunks).toString("utf-8")) as Record<string, string | null>;
      res.writeHead(200, {
        "content-type": "text/event-stream",
        "cache-control": "no-store",
        connection: "keep-alive",
      });
      try {
        const keys = { kiloKey: process.env.KILO_API_KEY, firecrawlKey: process.env.FIRECRAWL_API_KEY };
        const stream =
          answers.mode === "better-price" && typeof answers.product === "string" && answers.product.trim()
            ? streamBetterPrices(answers.product.trim(), answers, keys)
            : streamFindGifts(answers, keys);
        for await (const event of stream) {
          res.write(`event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`);
        }
      } catch (err) {
        res.write(`event: error\ndata: ${JSON.stringify({ message: String((err as Error)?.message ?? err) })}\n\n`);
      }
      res.end();
    } catch (err) {
      res.writeHead(502, { "content-type": "application/json", "cache-control": "no-store" });
      res.end(JSON.stringify({ error: "gift search failed", detail: String((err as Error)?.message ?? err) }));
    }
    return;
  }
  // Serve static files from out/ locally (Netlify serves these itself in prod).
  try {
    const path = normalize(join(PUBLIC_DIR, req.url === "/" ? "index.html" : decodeURIComponent(req.url!.split("?")[0])));
    if (!path.startsWith(PUBLIC_DIR)) throw new Error("bad path");
    const body = await readFile(path);
    res.writeHead(200, { "content-type": MIME[extname(path)] || "application/octet-stream" });
    res.end(body);
  } catch {
    res.writeHead(404, { "content-type": "text/plain" });
    res.end("not found");
  }
});

const wss = new WebSocketServer({ noServer: true });

server.on("upgrade", (req, socket, head) => {
  // Accept WS on any path (client uses /ws, and / as fallback).
  wss.handleUpgrade(req, socket, head, (ws) => wss.emit("connection", ws, req));
});

wss.on("connection", (ws) => {
  sockets.set(ws, { room: null, playerId: null });
  const playerId = `p-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e4)}`;

  ws.on("message", (raw) => {
    let msg: any;
    try { msg = JSON.parse(String(raw)); } catch { return; }
    const state = sockets.get(ws)!;

    if (msg.type === "ping") { send(ws, { type: "pong" }); return; }

    if (msg.type === "create_room") {
      const name = String(msg.name || "Player").slice(0, 20) || "Player";
      const code = newCode();
      const room: Room = { code, players: new Map() };
      rooms.set(code, room);
      const player: Player = { id: playerId, name, isHost: true };
      room.players.set(ws, player);
      state.room = code; state.playerId = playerId;
      send(ws, { type: "room_created", code, playerId, isHost: true });
      broadcast(room);
      return;
    }

    if (msg.type === "join_room") {
      const code = String(msg.code || "").toUpperCase().trim();
      const name = String(msg.name || "Player").slice(0, 20) || "Player";
      const room = rooms.get(code);
      if (!room) { send(ws, { type: "error", message: `No room ${code}` }); return; }
      // Rejoin: if this socket was already in a room, leave it first.
      if (state.room && state.room !== code) {
        const old = rooms.get(state.room);
        if (old) { old.players.delete(ws); broadcast(old); if (!old.players.size) rooms.delete(state.room); }
      }
      const player: Player = { id: playerId, name, isHost: room.players.size === 0 };
      room.players.set(ws, player);
      state.room = code; state.playerId = playerId;
      send(ws, { type: "room_joined", code, playerId, isHost: player.isHost });
      broadcast(room);
      return;
    }

    if (msg.type === "leave") {
      const room = state.room ? rooms.get(state.room) : undefined;
      if (room) {
        room.players.delete(ws);
        if (!room.players.size) rooms.delete(room.code); else broadcast(room);
      }
      state.room = null; state.playerId = null;
      send(ws, { type: "left" });
      return;
    }
  });

  ws.on("close", () => {
    const state = sockets.get(ws);
    if (state?.room) {
      const room = rooms.get(state.room);
      if (room) {
        room.players.delete(ws);
        if (!room.players.size) rooms.delete(room.code); else broadcast(room);
      }
    }
    sockets.delete(ws);
  });
});

server.listen(PORT, () => {
  console.log(`Pogo server on http://localhost:${PORT} (rooms in memory: ${rooms.size})`);
});
