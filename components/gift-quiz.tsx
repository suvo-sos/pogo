"use client";

import * as React from "react";
import { playClick } from "@/lib/sound";

const QUESTIONS = [
  {
    id: "who",
    text: "Who is the gift for?",
    options: ["Mom", "Dad", "Partner", "Friend", "Sibling", "Grandparent", "Colleague", "Someone else"],
  },
  {
    id: "age",
    text: "How old are they?",
    options: ["Under 18", "18–25", "26–35", "36–50", "51–65", "65+"],
  },
  {
    id: "gender",
    text: "Gender?",
    options: ["Female", "Male", "Non-binary", "Prefer not to say"],
  },
  {
    id: "budget",
    text: "What's your budget?",
    options: ["Under $25", "$25–$50", "$50–$100", "$100–$250", "$250+"],
  },
  {
    id: "interest",
    text: "What are they into?",
    options: ["Tech", "Style", "Home", "Food & Drink", "Self-care", "Books", "Fitness", "Music & Art"],
  },
] as const;

const SERIF = "'Instrument Serif', Georgia, 'Times New Roman', serif";

type ChatGift = {
  id: string;
  name: string;
  brand?: string;
  price?: string;
  url?: string;
  image?: string;
  why?: string;
  source: "firecrawl";
};

type ChatItem =
  | { kind: "message"; id: number; text: string; streaming: boolean }
  | {
      kind: "tool";
      id: string;
      name: string;
      input: Record<string, unknown>;
      status: "running" | "done" | "error";
      output?: string;
    }
  | { kind: "gift"; gift: ChatGift };

const TOOL_LABELS: Record<string, string> = {
  search_web: "Searching the web",
  pick_gifts: "Picking the best gifts",
};

function GiftPhoto({ gift, height = 200 }: { gift: ChatGift; height?: number }) {
  const [failed, setFailed] = React.useState(false);
  if (!gift.image || failed) {
    return (
      <div
        style={{
          width: "100%",
          height,
          background: "linear-gradient(135deg, oklch(0.36 0.055 160), oklch(0.22 0.05 160))",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontFamily: SERIF,
          fontSize: 56,
          color: "#ffb703",
        }}
      >
        {gift.name.charAt(0).toUpperCase()}
      </div>
    );
  }
  return (
    <img
      src={gift.image}
      alt={gift.name}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      style={{ width: "100%", height, objectFit: "cover", display: "block" }}
    />
  );
}

function GiftCard({ gift, photoHeight = 200 }: { gift: ChatGift; photoHeight?: number }) {
  const inner = (
    <>
      <GiftPhoto gift={gift} height={photoHeight} />
      <div style={{ padding: 14 }}>
        <div style={{ fontFamily: SERIF, fontSize: 22, lineHeight: 1.15 }}>{gift.name}</div>
        {gift.brand ? (
          <div style={{ marginTop: 5, fontSize: 13, color: "oklch(0.85 0.03 100 / .7)" }}>{gift.brand}</div>
        ) : null}
        {gift.price ? (
          <div style={{ marginTop: 6, fontSize: 18, color: "#ffb703", fontWeight: 800 }}>{gift.price}</div>
        ) : null}
        {gift.why ? (
          <p style={{ margin: "10px 0 0", fontSize: 14, lineHeight: 1.5, color: "oklch(0.9 0.03 100 / .85)" }}>
            {gift.why}
          </p>
        ) : null}
        {gift.url ? (
          <div style={{ marginTop: 10, fontSize: 13, color: "#ffb703", fontWeight: 700 }}>View gift ↗</div>
        ) : null}
      </div>
    </>
  );
  const style: React.CSSProperties = {
    display: "block",
    background: "oklch(0.24 0.05 160)",
    border: "1px solid oklch(0.42 0.05 160)",
    borderRadius: 16,
    overflow: "hidden",
    textDecoration: "none",
    color: "oklch(0.965 0.022 88)",
    textAlign: "left",
  };
  return gift.url ? (
    <a href={gift.url} target="_blank" rel="noreferrer" style={style}>
      {inner}
    </a>
  ) : (
    <div style={style}>{inner}</div>
  );
}

/** After the agent finishes, the chat clears and the gifts show as swipe
 *  cards: a horizontal snap-scroll carousel, one gift per card. Swipe on
 *  a phone, scroll or use the arrows on a computer. */
function SwipeCards({ gifts, onRestart }: { gifts: ChatGift[]; onRestart: () => void }) {
  const trackRef = React.useRef<HTMLDivElement>(null);
  const [index, setIndex] = React.useState(0);
  const drag = React.useRef<{ startX: number; startLeft: number; active: boolean; moved: boolean }>({
    startX: 0,
    startLeft: 0,
    active: false,
    moved: false,
  });

  const cardStep = () => {
    const el = trackRef.current;
    if (!el) return 1;
    const card = el.querySelector<HTMLElement>("[data-swipe-card]");
    return card ? card.offsetWidth + 16 : 1;
  };
  const onScroll = () => {
    const el = trackRef.current;
    if (!el) return;
    setIndex(Math.min(gifts.length - 1, Math.max(0, Math.round(el.scrollLeft / cardStep()))));
  };
  const goTo = (i: number) => {
    const el = trackRef.current;
    if (!el) return;
    el.scrollTo({ left: Math.max(0, Math.min(gifts.length - 1, i)) * cardStep(), behavior: "smooth" });
  };
  // Drag to swipe: pointer drag scrolls the track, so a mouse drag works
  // like a touch swipe. Scroll-snap settles on the nearest card on release.
  // A drag suppresses the card link click, so swiping never opens a gift.
  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = trackRef.current;
    if (!el) return;
    drag.current = { startX: e.clientX, startLeft: el.scrollLeft, active: true, moved: false };
    try {
      el.setPointerCapture(e.pointerId);
    } catch {
      // Pointer capture is best-effort; the drag still works via bubbling.
    }
  };
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = trackRef.current;
    if (!el || !drag.current.active) return;
    const dx = e.clientX - drag.current.startX;
    if (Math.abs(dx) > 6) drag.current.moved = true;
    el.scrollLeft = drag.current.startLeft - dx;
  };
  const endDrag = () => {
    drag.current.active = false;
  };
  const onClickCapture = (e: React.MouseEvent<HTMLDivElement>) => {
    if (drag.current.moved) {
      e.preventDefault();
      e.stopPropagation();
      drag.current.moved = false;
    }
  };

  return (
    <div style={{ width: "min(680px, 94vw)", margin: "0 auto", color: "oklch(0.965 0.022 88)", textAlign: "left" }}>
      <h2 style={{ fontFamily: SERIF, fontSize: "clamp(30px, 6vw, 44px)", lineHeight: 1.05, margin: "0 0 6px", fontWeight: 500 }}>
        Your gifts
      </h2>
      <p style={{ margin: "0 0 18px", fontSize: 15, color: "oklch(0.9 0.03 100 / .75)" }}>
        Swipe through {gifts.length} gifts that fit. Tap one to see it.
      </p>
      <div
        ref={trackRef}
        onScroll={onScroll}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onClickCapture={onClickCapture}
        style={{
          display: "flex",
          gap: 16,
          overflowX: "auto",
          scrollSnapType: "x mandatory",
          paddingBottom: 8,
          WebkitOverflowScrolling: "touch",
          scrollbarWidth: "none",
          cursor: "grab",
          touchAction: "pan-x",
        }}
      >
        {gifts.map((g) => (
          <div key={g.id} data-swipe-card style={{ flex: "0 0 min(340px, 82vw)", scrollSnapAlign: "center" }}>
            <GiftCard gift={g} photoHeight={240} />
          </div>
        ))}
      </div>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 14, marginTop: 14 }}>
        <button
          type="button"
          aria-label="Previous gift"
          onClick={() => goTo(index - 1)}
          disabled={index === 0}
          style={{
            width: 40,
            height: 40,
            borderRadius: "50%",
            border: "1px solid oklch(0.965 0.022 88 / .35)",
            background: "transparent",
            color: "oklch(0.965 0.022 88)",
            fontSize: 18,
            cursor: index === 0 ? "default" : "pointer",
            opacity: index === 0 ? 0.35 : 1,
          }}
        >
          ←
        </button>
        <div style={{ display: "flex", gap: 7 }}>
          {gifts.map((g, i) => (
            <button
              key={g.id}
              type="button"
              aria-label={`Go to gift ${i + 1}`}
              onClick={() => goTo(i)}
              style={{
                width: i === index ? 26 : 8,
                height: 8,
                borderRadius: 999,
                border: "none",
                padding: 0,
                background: i === index ? "#ffb703" : "oklch(0.965 0.022 88 / .3)",
                cursor: "pointer",
                transition: "width .25s ease, background .25s ease",
              }}
            />
          ))}
        </div>
        <button
          type="button"
          aria-label="Next gift"
          onClick={() => goTo(index + 1)}
          disabled={index === gifts.length - 1}
          style={{
            width: 40,
            height: 40,
            borderRadius: "50%",
            border: "1px solid oklch(0.965 0.022 88 / .35)",
            background: "transparent",
            color: "oklch(0.965 0.022 88)",
            fontSize: 18,
            cursor: index === gifts.length - 1 ? "default" : "pointer",
            opacity: index === gifts.length - 1 ? 0.35 : 1,
          }}
        >
          →
        </button>
      </div>
      <div style={{ display: "flex", justifyContent: "center", paddingTop: 18 }}>
        <button
          type="button"
          onClick={onRestart}
          style={{
            background: "#ffb703",
            border: "none",
            color: "#1d2b1a",
            borderRadius: 999,
            padding: "14px 30px",
            fontSize: 16,
            fontWeight: 700,
            cursor: "pointer",
            boxShadow: "0 4px 18px rgb(0 0 0 / .3)",
          }}
        >
          Start over
        </button>
      </div>
    </div>
  );
}

function ToolCard({ item }: { item: Extract<ChatItem, { kind: "tool" }> }) {
  const [open, setOpen] = React.useState(false);
  const label = TOOL_LABELS[item.name] ?? item.name;
  return (
    <div
      style={{
        background: "oklch(0.965 0.022 88 / .06)",
        border: "1px solid oklch(0.965 0.022 88 / .18)",
        borderRadius: 12,
        overflow: "hidden",
      }}
    >
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        style={{
          display: "flex",
          alignItems: "center",
          gap: 10,
          width: "100%",
          background: "transparent",
          border: "none",
          padding: "10px 12px",
          color: "oklch(0.965 0.022 88)",
          fontSize: 14,
          cursor: "pointer",
          textAlign: "left",
        }}
      >
        {item.status === "running" ? (
          <span
            style={{
              width: 16,
              height: 16,
              borderRadius: "50%",
              border: "2px solid oklch(0.965 0.022 88 / .25)",
              borderTopColor: "#ffb703",
              animation: "pth-spin 0.8s linear infinite",
              flexShrink: 0,
            }}
          />
        ) : item.status === "done" ? (
          <span
            style={{
              width: 18,
              height: 18,
              borderRadius: "50%",
              background: "#ffb703",
              color: "#14101f",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 11,
              fontWeight: 700,
              flexShrink: 0,
            }}
          >
            ✓
          </span>
        ) : (
          <span
            style={{
              width: 18,
              height: 18,
              borderRadius: "50%",
              background: "#ef4444",
              color: "#fff",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 11,
              fontWeight: 700,
              flexShrink: 0,
            }}
          >
            ✕
          </span>
        )}
        <span style={{ flex: 1, minWidth: 0 }}>
          <span style={{ fontWeight: 600 }}>{label}</span>
          {item.output ? (
            <span style={{ display: "block", fontSize: 13, color: "oklch(0.9 0.03 100 / .65)", marginTop: 2 }}>
              {item.output}
            </span>
          ) : null}
        </span>
        <span aria-hidden style={{ flexShrink: 0, transform: open ? "rotate(180deg)" : "none", transition: "transform .2s" }}>
          ▾
        </span>
      </button>
      {open ? (
        <pre
          style={{
            margin: 0,
            borderTop: "1px solid oklch(0.965 0.022 88 / .12)",
            padding: 12,
            fontFamily: "ui-monospace, monospace",
            fontSize: 12,
            lineHeight: 1.5,
            overflow: "auto",
            maxHeight: 180,
            color: "oklch(0.9 0.03 100 / .8)",
            whiteSpace: "pre-wrap",
            wordBreak: "break-word",
          }}
        >
          {JSON.stringify(item.input, null, 2)}
        </pre>
      ) : null}
    </div>
  );
}

/** The agent chat: after the quiz is submitted, the Gift Agent works in
 *  the open. Its messages stream in, its tool calls show live, and each
 *  gift arrives as a card with a photo, a title and why it suits the
 *  person. It only shows real gifts found live on the web via Firecrawl —
 *  no invented suggestions, no demo fallback. */
function AgentChat({
  answers,
  onRestart,
}: {
  answers: Record<string, string | null>;
  onRestart: () => void;
}) {
  const [items, setItems] = React.useState<ChatItem[]>([]);
  const [done, setDone] = React.useState(false);
  const [showResults, setShowResults] = React.useState(false);
  const bottomRef = React.useRef<HTMLDivElement>(null);
  const msgId = React.useRef(0);

  const gifts = items.filter((it) => it.kind === "gift").map((it) => it.gift);

  // When the agent finishes, clear the chat and show the gifts as swipe
  // cards. A short pause lets the closing message read first. If the run
  // found no gifts (error), stay on the chat so the error stays visible.
  React.useEffect(() => {
    if (!done || gifts.length === 0) return;
    const t = setTimeout(() => setShowResults(true), 900);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done, gifts.length]);

  React.useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [items, done]);

  React.useEffect(() => {
    let cancelled = false;

    const applyEvent = (ev: string, payload: Record<string, unknown>) => {
      setItems((prev) => {
        switch (ev) {
          case "message": {
            const text = String(payload?.text ?? "");
            if (!text) return prev;
            const last = prev[prev.length - 1];
            if (last && last.kind === "message" && last.streaming) {
              return [...prev.slice(0, -1), { ...last, text: last.text + text }];
            }
            return [...prev, { kind: "message", id: ++msgId.current, text, streaming: true }];
          }
          case "message_done": {
            const last = prev[prev.length - 1];
            if (last && last.kind === "message") {
              return [...prev.slice(0, -1), { ...last, streaming: false }];
            }
            return prev;
          }
          case "tool": {
            return [
              ...prev,
              {
                kind: "tool",
                id: String(payload?.id ?? ""),
                name: String(payload?.name ?? "tool"),
                input: (payload?.input ?? {}) as Record<string, unknown>,
                status: "running" as const,
              },
            ];
          }
          case "tool_result": {
            const id = String(payload?.id ?? "");
            return prev.map((it) =>
              it.kind === "tool" && it.id === id
                ? { ...it, status: payload?.status === "error" ? ("error" as const) : ("done" as const), output: String(payload?.output ?? "") }
                : it,
            );
          }
          case "gift": {
            const g = (payload?.gift ?? {}) as Record<string, unknown>;
            if (!g?.name) return prev;
            return [
              ...prev,
              {
                kind: "gift",
                gift: {
                  id: String(g.id ?? `g-${prev.length}`),
                  name: String(g.name),
                  brand: g.brand ? String(g.brand) : undefined,
                  price: g.price ? String(g.price) : undefined,
                  url: g.url ? String(g.url) : undefined,
                  image: g.image ? String(g.image) : undefined,
                  why: g.why ? String(g.why) : undefined,
                  source: "firecrawl" as const,
                },
              },
            ];
          }
          default:
            return prev;
        }
      });
    };

    (async () => {
      try {
        const res = await fetch("/api/find-gifts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...answers,
            locale: typeof navigator !== "undefined" ? navigator.language : undefined,
            timeZone:
              typeof Intl !== "undefined"
                ? Intl.DateTimeFormat().resolvedOptions().timeZone
                : undefined,
          }),
        });
        if (!res.ok || !res.body) throw new Error(`find-gifts ${res.status}`);
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buf = "";
        for (;;) {
          const { done: rDone, value } = await reader.read();
          if (rDone) break;
          buf += decoder.decode(value, { stream: true });
          const parts = buf.split("\n\n");
          buf = parts.pop() ?? "";
          for (const part of parts) {
            const lines = part.split("\n");
            let ev = "";
            const dataLines: string[] = [];
            for (const line of lines) {
              if (line.startsWith("event:")) ev = line.slice(6).trim();
              else if (line.startsWith("data:")) dataLines.push(line.slice(5).trim());
            }
            const dataStr = dataLines.join("\n");
            if (!dataStr) continue;
            let payload: Record<string, unknown>;
            try {
              payload = JSON.parse(dataStr) as Record<string, unknown>;
            } catch {
              continue;
            }
            if (cancelled) return;
            if (ev === "error") throw new Error(String(payload?.message ?? "agent error"));
            applyEvent(ev, payload);
          }
        }
      } catch {
        if (!cancelled) {
          applyEvent("message", { text: "The live search didn't work. Please try again." });
          applyEvent("message_done", {});
        }
      } finally {
        if (!cancelled) {
          setDone(true);
          playClick();
        }
      }
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const chips = [
    answers.who ? `For: ${answers.who}` : null,
    answers.age ? `Age: ${answers.age}` : null,
    answers.gender ? answers.gender : null,
    answers.budget ? `Budget: ${answers.budget}` : null,
    answers.interest ? `Into: ${answers.interest}` : null,
  ].filter(Boolean) as string[];

  if (showResults && gifts.length > 0) {
    return <SwipeCards gifts={gifts} onRestart={onRestart} />;
  }

  return (
    <div
      style={{
        width: "min(680px, 94vw)",
        maxHeight: "92dvh",
        margin: "0 auto",
        display: "flex",
        flexDirection: "column",
        color: "oklch(0.965 0.022 88)",
        textAlign: "left",
      }}
    >
      <style>{`@keyframes pth-spin{to{transform:rotate(360deg)}}@keyframes pth-blink{0%,100%{opacity:1}50%{opacity:0}}`}</style>
      {chips.length > 0 && (
        <div style={{ flexShrink: 0, display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 12 }}>
          {chips.map((c) => (
            <span
              key={c}
              style={{
                background: "oklch(0.965 0.022 88 / .12)",
                border: "1px solid oklch(0.965 0.022 88 / .25)",
                borderRadius: 999,
                padding: "6px 12px",
                fontSize: 12,
              }}
            >
              {c}
            </span>
          ))}
        </div>
      )}
      <div style={{ flex: 1, overflowY: "auto", display: "flex", flexDirection: "column", gap: 12, paddingBottom: 8, minHeight: 0 }}>
        {items.map((item) => {
          if (item.kind === "message") {
            return (
              <div key={item.id} style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
                <span
                  aria-hidden
                  style={{
                    flexShrink: 0,
                    width: 28,
                    height: 28,
                    borderRadius: "50%",
                    background: "#ffb703",
                    color: "#14101f",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: 14,
                    fontWeight: 700,
                    marginTop: 2,
                  }}
                >
                  ✦
                </span>
                <div
                  style={{
                    background: "oklch(0.965 0.022 88 / .08)",
                    border: "1px solid oklch(0.965 0.022 88 / .14)",
                    borderRadius: 16,
                    borderTopLeftRadius: 4,
                    padding: "10px 14px",
                    fontSize: 15,
                    lineHeight: 1.55,
                    whiteSpace: "pre-wrap",
                    wordBreak: "break-word",
                  }}
                >
                  {item.text}
                  {item.streaming ? (
                    <span style={{ animation: "pth-blink 0.9s steps(1) infinite", color: "#ffb703" }}>▍</span>
                  ) : null}
                </div>
              </div>
            );
          }
          if (item.kind === "tool") {
            return <ToolCard key={item.id} item={item} />;
          }
          return <GiftCard key={item.gift.id} gift={item.gift} />;
        })}
        <div ref={bottomRef} />
      </div>
      {done ? (
        <div style={{ flexShrink: 0, display: "flex", justifyContent: "center", paddingTop: 12 }}>
          <button
            type="button"
            onClick={onRestart}
            style={{
              background: "#ffb703",
              border: "none",
              color: "#1d2b1a",
              borderRadius: 999,
              padding: "14px 30px",
              fontSize: 16,
              fontWeight: 700,
              cursor: "pointer",
              boxShadow: "0 4px 18px rgb(0 0 0 / .3)",
            }}
          >
            Start over
          </button>
        </div>
      ) : null}
    </div>
  );
}

export function GiftQuiz() {
  const [step, setStep] = React.useState(0);
  const [answers, setAnswers] = React.useState<Record<string, string | null>>({});
  const [phase, setPhase] = React.useState<"quiz" | "working">("quiz");

  const choose = (value: string | null) => {
    const q = QUESTIONS[step];
    if (!q) return;
    playClick();
    setAnswers((prev) => ({ ...prev, [q.id]: value }));
    if (step + 1 >= QUESTIONS.length) {
      setPhase("working");
    } else {
      setStep((s) => s + 1);
    }
  };

  const restart = () => {
    playClick();
    setAnswers({});
    setStep(0);
    setPhase("quiz");
  };

  if (phase === "working") {
    return <AgentChat answers={answers} onRestart={restart} />;
  }

  const q = QUESTIONS[step];
  if (!q) return null;

  return (
    <div style={{ width: "min(680px, 92vw)", margin: "0 auto", textAlign: "center", color: "oklch(0.965 0.022 88)" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, marginBottom: 18 }}>
        {QUESTIONS.map((_, i) => (
          <span
            key={i}
            style={{
              width: i === step ? 26 : 8,
              height: 8,
              borderRadius: 999,
              background: i <= step ? "#ffb703" : "oklch(0.965 0.022 88 / .3)",
              transition: "width .3s ease, background .3s ease",
            }}
          />
        ))}
      </div>
      <h2 style={{ fontFamily: SERIF, fontSize: "clamp(34px, 6vw, 58px)", lineHeight: 1.05, margin: "0 0 26px", fontWeight: 500 }}>
        {q.text}
      </h2>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", gap: 12, maxWidth: 560, margin: "0 auto" }}>
        {q.options.map((opt) => (
          <button
            key={opt}
            type="button"
            onClick={() => choose(opt)}
            style={{
              background: "oklch(0.965 0.022 88)",
              color: "#1d2b1a",
              border: "2px solid transparent",
              borderRadius: 18,
              padding: "16px 20px",
              fontSize: 17,
              fontWeight: 700,
              cursor: "pointer",
              boxShadow: "0 4px 18px rgb(0 0 0 / .25)",
              transition: "transform .12s ease, border-color .12s ease, box-shadow .12s ease",
            }}
            onMouseDown={(e) => {
              (e.currentTarget as HTMLButtonElement).style.transform = "scale(.97)";
              (e.currentTarget as HTMLButtonElement).style.borderColor = "#ffb703";
            }}
            onMouseUp={(e) => {
              (e.currentTarget as HTMLButtonElement).style.transform = "scale(1)";
            }}
            onMouseLeave={(e) => {
              (e.currentTarget as HTMLButtonElement).style.transform = "scale(1)";
              (e.currentTarget as HTMLButtonElement).style.borderColor = "transparent";
            }}
          >
            {opt}
          </button>
        ))}
      </div>
      <button
        type="button"
        onClick={() => choose(null)}
        style={{
          marginTop: 26,
          background: "transparent",
          border: "none",
          color: "oklch(0.9 0.03 100 / .7)",
          fontSize: 15,
          textDecoration: "underline",
          textUnderlineOffset: 4,
          cursor: "pointer",
        }}
      >
        Skip this question
      </button>
    </div>
  );
}
