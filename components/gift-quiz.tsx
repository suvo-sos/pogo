"use client";

import * as React from "react";
import type { Parcel } from "@/components/ui/parcel-tree-hero";
import { playClick } from "@/lib/sound";
import {
  Agent,
  AgentContent,
  AgentHeader,
  AgentInstructions,
  AgentOutput,
  AgentTool,
  AgentTools,
} from "@/components/ui/agent";

const QUESTIONS = [
  {
    id: "who",
    text: "Who is the gift for?",
    options: ["Mom", "Dad", "Partner", "Friend", "Sibling", "Grandparent", "Colleague", "Someone else"],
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
  {
    id: "occasion",
    text: "What's the occasion?",
    options: ["Christmas", "Birthday", "Anniversary", "Thank you", "Just because"],
  },
  {
    id: "vibe",
    text: "What vibe should it have?",
    options: ["Practical", "Fun", "Luxurious", "Cozy", "Unique"],
  },
] as const;

const INTEREST_KEYWORDS: Record<string, string[]> = {
  Tech: ["headphone", "wireless", "tech", "gadget", "speaker", "charger", "studio"],
  Style: ["scarf", "silk", "leather", "style", "wallet", "card"],
  Home: ["candle", "home", "decor", "amber", "cedar"],
  "Food & Drink": ["truffle", "chocolate", "brew", "coffee", "food", "tea", "cocoa", "caramel"],
  "Self-care": ["perfume", "candle", "spa", "care", "bath", "scent", "vanilla", "musk"],
  Books: ["book"],
  Fitness: ["fitness", "sport"],
  "Music & Art": ["music", "headphone", "art", "studio"],
};

function priceOf(parcel: Parcel): number {
  const n = parseFloat((parcel.price ?? "").replace(/[^0-9.]/g, ""));
  return Number.isFinite(n) ? n : 0;
}

function inBudget(price: number, budget: string): boolean {
  if (budget === "Under $25") return price < 25;
  if (budget === "$25–$50") return price >= 25 && price <= 50;
  if (budget === "$50–$100") return price > 50 && price <= 100;
  if (budget === "$100–$250") return price > 100 && price <= 250;
  if (budget === "$250+") return price > 250;
  return true;
}

function matchGifts(parcels: Parcel[], answers: Record<string, string | null>): Parcel[] {
  let list = parcels.slice();
  const budget = answers.budget;
  if (budget) {
    const byBudget = list.filter((p) => inBudget(priceOf(p), budget));
    if (byBudget.length > 0) list = byBudget;
  }
  const interest = answers.interest;
  if (interest) {
    const keywords = INTEREST_KEYWORDS[interest] ?? [];
    const scored = list
      .map((p) => {
        const hay = `${p.name} ${p.description ?? ""} ${p.brand ?? ""}`.toLowerCase();
        const score = keywords.reduce((s, k) => (hay.includes(k) ? s + 1 : s), 0);
        return { p, score };
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .map((x) => x.p);
    if (scored.length > 0) {
      // Top up with the rest of the list so the fallback still shows
      // up to 6 gifts instead of a single match.
      const rest = list.filter((p) => !scored.includes(p));
      list = [...scored, ...rest];
    }
  }
  return list.slice(0, 6);
}

const SERIF = "'Instrument Serif', Georgia, 'Times New Roman', serif";

type ChatGift = {
  id: string;
  name: string;
  brand?: string;
  price?: string;
  url?: string;
  image?: string;
  why?: string;
  source: "firecrawl" | "ai" | "demo";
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
  suggest_gifts: "Suggesting gifts",
};

function GiftPhoto({ gift }: { gift: ChatGift }) {
  const [failed, setFailed] = React.useState(false);
  if (!gift.image || failed) {
    return (
      <div
        style={{
          width: "100%",
          height: 200,
          background: "linear-gradient(135deg, oklch(0.32 0.05 270), oklch(0.2 0.04 270))",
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
      style={{ width: "100%", height: 200, objectFit: "cover", display: "block" }}
    />
  );
}

function GiftCard({ gift }: { gift: ChatGift }) {
  const inner = (
    <>
      <GiftPhoto gift={gift} />
      <div style={{ padding: 14 }}>
        <div style={{ fontFamily: SERIF, fontSize: 22, lineHeight: 1.15 }}>{gift.name}</div>
        <div style={{ marginTop: 5, fontSize: 13, color: "oklch(0.85 0.03 100 / .7)" }}>
          {[gift.brand, gift.price].filter(Boolean).join(" · ")}
        </div>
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
    background: "oklch(0.22 0.04 270)",
    border: "1px solid oklch(0.35 0.05 270)",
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
 *  person. Falls back to demo gifts when the live search is unavailable. */
function AgentChat({
  answers,
  parcels,
  onRestart,
}: {
  answers: Record<string, string | null>;
  parcels: Parcel[];
  onRestart: () => void;
}) {
  const [items, setItems] = React.useState<ChatItem[]>([]);
  const [done, setDone] = React.useState(false);
  const bottomRef = React.useRef<HTMLDivElement>(null);
  const msgId = React.useRef(0);
  const sawGift = React.useRef(false);

  const demoGifts = React.useMemo(() => matchGifts(parcels, answers), [parcels, answers]);

  React.useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [items, done]);

  React.useEffect(() => {
    let cancelled = false;

    const addDemoFallback = () => {
      setItems((prev) => {
        if (sawGift.current) return prev;
        const demo: ChatItem[] = demoGifts.map((p) => ({
          kind: "gift",
          gift: {
            id: `demo-${p.id}`,
            name: p.name,
            brand: p.brand,
            price: p.price,
            source: "demo" as const,
          },
        }));
        return [...prev, ...demo];
      });
    };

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
            sawGift.current = true;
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
                  source: g.source === "firecrawl" ? ("firecrawl" as const) : ("ai" as const),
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
          body: JSON.stringify(answers),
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
          applyEvent("message", { text: "The live search didn't come through, so here are picks from the gift tree instead." });
          applyEvent("message_done", {});
        }
      } finally {
        if (!cancelled) {
          addDemoFallback();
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
    answers.budget ? `Budget: ${answers.budget}` : null,
    answers.interest ? `Into: ${answers.interest}` : null,
    answers.occasion ? `Occasion: ${answers.occasion}` : null,
    answers.vibe ? `Vibe: ${answers.vibe}` : null,
  ].filter(Boolean) as string[];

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
      <div style={{ flexShrink: 0, marginBottom: 12 }}>
        <Agent>
          <AgentHeader model="kilo-auto/free" name="Gift Agent" />
          <AgentContent>
            <AgentInstructions>
              Find real gifts for a person from their quiz answers. Search the web for real products, check they fit the budget, and explain why each gift suits them.
            </AgentInstructions>
            <AgentTools>
              <AgentTool
                value="search_web"
                tool={{
                  description: "Search the web for real gift products",
                  jsonSchema: {
                    type: "object",
                    properties: { queries: { type: "array", items: { type: "string" } } },
                    required: ["queries"],
                  },
                }}
              />
              <AgentTool
                value="pick_gifts"
                tool={{
                  description: "Pick the best gifts and explain why each fits",
                  jsonSchema: {
                    type: "object",
                    properties: { candidates: { type: "number" } },
                    required: ["candidates"],
                  },
                }}
              />
              <AgentTool
                value="suggest_gifts"
                tool={{
                  description: "Suggest real products from knowledge when web search is unavailable",
                  jsonSchema: {
                    type: "object",
                    properties: { brief: { type: "string" } },
                    required: ["brief"],
                  },
                }}
              />
            </AgentTools>
            <AgentOutput schema="interface Gift { name: string; brand?: string; price?: string; url: string; image?: string; why: string }" />
          </AgentContent>
        </Agent>
      </div>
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
              background: "transparent",
              border: "1px solid oklch(0.965 0.022 88 / .4)",
              color: "oklch(0.965 0.022 88)",
              borderRadius: 999,
              padding: "12px 26px",
              fontSize: 15,
              cursor: "pointer",
            }}
          >
            Start over
          </button>
        </div>
      ) : null}
    </div>
  );
}

export function GiftQuiz({ parcels }: { parcels: Parcel[] }) {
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
    return <AgentChat answers={answers} parcels={parcels} onRestart={restart} />;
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
      <div style={{ display: "flex", flexWrap: "wrap", gap: 12, justifyContent: "center" }}>
        {q.options.map((opt) => (
          <button
            key={opt}
            type="button"
            onClick={() => choose(opt)}
            style={{
              background: "oklch(0.965 0.022 88)",
              color: "#14101f",
              border: "none",
              borderRadius: 999,
              padding: "14px 24px",
              fontSize: 16,
              fontWeight: 600,
              cursor: "pointer",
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
