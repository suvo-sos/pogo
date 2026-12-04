import { useEffect, useRef, useState } from "react";
import Head from "next/head";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

// Pogo — Home + Lobby, built with shadcn UI on the game's own palette.
// Same WebSocket protocol as the original public/index.html:
// create_room / join_room {code, name} / leave / ping, player_list broadcasts.
export default function Home() {
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [view, setView] = useState("home"); // "home" | "lobby"
  const [players, setPlayers] = useState([]);
  const [roomCode, setRoomCode] = useState("");
  const [shareLink, setShareLink] = useState("");
  const [status, setStatus] = useState("Connecting…");
  const [homeErr, setHomeErr] = useState("");
  const [joinErr, setJoinErr] = useState("");
  const [copied, setCopied] = useState(false);

  const wsRef = useRef(null);
  const myNameRef = useRef("");
  const myCodeRef = useRef("");
  const myIdRef = useRef("");
  const reconnectRef = useRef(null);

  function wsUrl() {
    const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
    return proto + "//" + window.location.host + "/ws";
  }

  function send(obj) {
    const ws = wsRef.current;
    if (ws && ws.readyState === 1) ws.send(JSON.stringify(obj));
  }

  function showLobby(code) {
    myCodeRef.current = code;
    setRoomCode(code);
    setShareLink(window.location.origin + window.location.pathname + "?room=" + code);
    setView("lobby");
    setStatus("Connected — live");
  }

  function showHome() {
    myCodeRef.current = "";
    setView("home");
    window.history.replaceState(null, "", window.location.pathname);
  }

  function connect() {
    const ws = new WebSocket(wsUrl());
    wsRef.current = ws;
    ws.onopen = () => {
      setStatus("Connected — live");
      if (myCodeRef.current && myNameRef.current) {
        send({ type: "join_room", code: myCodeRef.current, name: myNameRef.current });
      }
    };
    ws.onclose = () => {
      setStatus("Disconnected — reconnecting…");
      clearTimeout(reconnectRef.current);
      reconnectRef.current = setTimeout(connect, 2000);
    };
    ws.onerror = () => {
      try {
        ws.close();
      } catch (e) {}
    };
    ws.onmessage = (e) => {
      let m;
      try {
        m = JSON.parse(e.data);
      } catch {
        return;
      }
      if (m.type === "room_created" || m.type === "room_joined") {
        myIdRef.current = m.playerId;
        showLobby(m.code);
      } else if (m.type === "player_list") {
        if (m.code === myCodeRef.current) setPlayers(m.players);
      } else if (m.type === "error") {
        setJoinErr(m.message);
        setHomeErr(m.message);
      } else if (m.type === "left") {
        showHome();
      }
    };
  }

  useEffect(() => {
    // Deep link: ?room=ABCD pre-fills the join code
    const q = new URLSearchParams(window.location.search).get("room");
    if (q) setCode(q.toUpperCase().slice(0, 4));
    connect();
    const ping = setInterval(() => send({ type: "ping" }), 20000);
    return () => {
      clearInterval(ping);
      clearTimeout(reconnectRef.current);
      if (wsRef.current) wsRef.current.close();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handleCreate() {
    const n = name.trim() || "Player";
    myNameRef.current = n;
    if (!wsRef.current || wsRef.current.readyState !== 1) {
      setHomeErr("Not connected yet, wait a second.");
      return;
    }
    setHomeErr("");
    send({ type: "create_room", name: n });
  }

  function handleJoin() {
    const n = name.trim() || "Player";
    myNameRef.current = n;
    const c = code.trim().toUpperCase();
    if (c.length !== 4) {
      setJoinErr("Enter the 4-letter code.");
      return;
    }
    if (!wsRef.current || wsRef.current.readyState !== 1) {
      setJoinErr("Not connected yet, wait a second.");
      return;
    }
    setJoinErr("");
    send({ type: "join_room", code: c, name: n });
  }

  async function handleCopy() {
    const link = window.location.origin + window.location.pathname + "?room=" + roomCode;
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      prompt("Copy this link:", link);
    }
  }

  function handleLeave() {
    send({ type: "leave" });
    showHome();
  }

  const waitingMsg =
    players.length < 2
      ? "Waiting for players to join…"
      : players.length + " players in — waiting for the game to start.";

  const statusLine =
    status === "Connected — live" ? (
      <>
        Connected — <span className="font-bold text-[#7ee787]">live</span>
      </>
    ) : (
      status
    );

  return (
    <>
      <Head>
        <title>Pogo</title>
      </Head>
      <div className="flex min-h-dvh justify-center px-6 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] pl-[max(1.5rem,env(safe-area-inset-left))] pr-[max(1.5rem,env(safe-area-inset-right))]">
        <div className="w-full max-w-xl">
          {view === "home" ? (
            <div>
              <h1 className="mb-1 text-5xl font-extrabold tracking-tight">Pogo</h1>
              <p className="mb-6 text-base text-muted-foreground">
                Family joins a room on their phones. A main AI on the server creates weird
                questions live, judges answers, and scores them. Base only — the game content
                comes next.
              </p>

              <Card className="mb-4 rounded-2xl">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    Your name
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <Input
                    value={name}
                    maxLength={20}
                    placeholder="e.g. Suvo"
                    autoComplete="off"
                    onChange={(e) => setName(e.target.value)}
                    className="mb-3 h-14 rounded-xl text-lg"
                  />
                  <Button onClick={handleCreate} className="h-14 w-full rounded-xl text-lg font-bold">
                    Create Room
                  </Button>
                  <p className="mt-2 min-h-5 text-sm text-destructive">{homeErr}</p>
                </CardContent>
              </Card>

              <Card className="rounded-2xl">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    Join a room — 4-letter code
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex gap-2">
                    <Input
                      value={code}
                      maxLength={4}
                      placeholder="ABCD"
                      autoComplete="off"
                      onChange={(e) => setCode(e.target.value.toUpperCase())}
                      className="h-14 flex-1 rounded-xl text-center text-xl font-bold uppercase tracking-[0.3em]"
                    />
                    <Button
                      variant="ghost"
                      onClick={handleJoin}
                      className="h-14 rounded-xl border-2 border-primary px-6 text-lg font-bold text-primary hover:bg-accent"
                    >
                      Join
                    </Button>
                  </div>
                  <p className="mt-2 min-h-5 text-sm text-destructive">{joinErr}</p>
                </CardContent>
              </Card>

              <p className="mt-3 text-sm text-muted-foreground">{statusLine}</p>
            </div>
          ) : (
            <div>
              <h1 className="mb-1 text-5xl font-extrabold tracking-tight">
                Room <span className="text-primary">{roomCode}</span>
              </h1>
              <p className="mb-6 text-base text-muted-foreground">
                Share this link, everyone joins on their phone. No login.
              </p>

              <Card className="mb-4 rounded-2xl">
                <CardContent className="pt-6">
                  <div className="mb-4 text-center text-5xl font-bold tracking-[0.35em]">
                    {roomCode}
                  </div>
                  <div className="text-center">
                    <Button onClick={handleCopy} className="mr-2 h-12 rounded-xl px-5 text-base font-bold">
                      {copied ? "Copied!" : "Copy link"}
                    </Button>
                    <Button
                      variant="ghost"
                      onClick={handleLeave}
                      className="h-12 rounded-xl border-2 border-primary px-5 text-base font-bold text-primary hover:bg-accent"
                    >
                      Leave
                    </Button>
                  </div>
                  <p className="mt-3 break-all text-center text-sm text-muted-foreground">
                    {shareLink}
                  </p>
                </CardContent>
              </Card>

              <Card className="mb-4 rounded-2xl">
                <CardHeader className="pb-2">
                  <CardTitle className="text-lg font-bold">
                    Players ({players.length})
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <ul className="my-3 list-none p-0">
                    {players.map((p) => (
                      <li
                        key={p.id}
                        className="mb-2 flex items-center justify-between rounded-lg bg-background px-3 py-2.5"
                      >
                        <span className="text-base">
                          {p.name}
                          {p.id === myIdRef.current ? " (you)" : ""}
                        </span>
                        {p.isHost ? <Badge>HOST</Badge> : null}
                      </li>
                    ))}
                  </ul>
                  <p className="text-base text-muted-foreground">{waitingMsg}</p>
                </CardContent>
              </Card>

              <Card className="rounded-2xl">
                <CardHeader className="pb-2">
                  <CardTitle className="text-lg font-bold">Game area</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="rounded-xl border-2 border-dashed border-border p-7 text-center text-base text-muted-foreground">
                    🤖 AI questions will appear here.
                    <br />
                    Suvo will add the main game content next.
                  </div>
                </CardContent>
              </Card>

              <p className="mt-3 text-sm text-muted-foreground">{statusLine}</p>
            </div>
          )}
        </div>
      </div>
    </>
  );
}
