"use client";

import * as React from "react";
import type { Parcel } from "@/components/ui/parcel-tree-hero";
import { playClick } from "@/lib/sound";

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
    if (scored.length > 0) list = scored;
  }
  return list.slice(0, 6);
}

const SERIF = "'Instrument Serif', Georgia, 'Times New Roman', serif";

/** The AI dashboard: shows after the quiz is submitted, while the agent
 *  "works" through the answers to find gifts. Steps tick off one by one,
 *  then it hands the user the results. */
function AgentDashboard({
  answers,
  giftCount,
  onDone,
}: {
  answers: Record<string, string | null>;
  giftCount: number;
  onDone: () => void;
}) {
  const who = answers.who ?? "someone special";
  const budget = answers.budget ?? "any budget";
  const interest = answers.interest ?? "anything";
  const occasion = answers.occasion ?? "any occasion";
  const vibe = answers.vibe ?? "any vibe";

  const steps = [
    "Reading your answers",
    `Searching for gifts for ${who}`,
    `Filtering by ${budget}`,
    `Matching ${interest} picks`,
    `Checking ${occasion} ideas`,
    `Picking the most ${vibe} gifts`,
  ];

  const [doneCount, setDoneCount] = React.useState(0);
  const allDone = doneCount >= steps.length;

  React.useEffect(() => {
    if (allDone) return;
    const t = setTimeout(() => setDoneCount((c) => c + 1), 900);
    return () => clearTimeout(t);
  }, [doneCount, allDone]);

  React.useEffect(() => {
    if (allDone) playClick();
  }, [allDone]);

  const chips = [
    answers.who ? `For: ${answers.who}` : null,
    answers.budget ? `Budget: ${answers.budget}` : null,
    answers.interest ? `Into: ${answers.interest}` : null,
    answers.occasion ? `Occasion: ${answers.occasion}` : null,
    answers.vibe ? `Vibe: ${answers.vibe}` : null,
  ].filter(Boolean) as string[];

  return (
    <div style={{ width: "min(680px, 92vw)", margin: "0 auto", textAlign: "center", color: "oklch(0.965 0.022 88)" }}>
      <style>{`@keyframes pth-spin{to{transform:rotate(360deg)}}@keyframes pth-pulse{0%{box-shadow:0 0 0 0 rgba(74,222,128,.5)}70%{box-shadow:0 0 0 8px rgba(74,222,128,0)}100%{box-shadow:0 0 0 0 rgba(74,222,128,0)}}`}</style>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 10, marginBottom: 10 }}>
        <span
          style={{
            width: 10,
            height: 10,
            borderRadius: "50%",
            background: "#4ade80",
            animation: allDone ? "none" : "pth-pulse 1.6s ease-out infinite",
          }}
        />
        <span style={{ fontSize: 13, letterSpacing: "0.3em", textTransform: "uppercase", color: "#ffb703" }}>
          Gift Agent
        </span>
      </div>
      <h2 style={{ fontFamily: SERIF, fontSize: "clamp(34px, 6vw, 56px)", lineHeight: 1.05, margin: "0 0 10px", fontWeight: 500 }}>
        {allDone ? "Found your gifts." : "Finding your gifts…"}
      </h2>
      {chips.length > 0 && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, justifyContent: "center", margin: "0 0 28px" }}>
          {chips.map((c) => (
            <span
              key={c}
              style={{
                background: "oklch(0.965 0.022 88 / .12)",
                border: "1px solid oklch(0.965 0.022 88 / .25)",
                borderRadius: 999,
                padding: "7px 14px",
                fontSize: 13,
              }}
            >
              {c}
            </span>
          ))}
        </div>
      )}
      <div style={{ textAlign: "left", display: "flex", flexDirection: "column", gap: 14, margin: "0 auto", maxWidth: 420 }}>
        {steps.map((s, i) => {
          const isDone = i < doneCount;
          const isActive = i === doneCount;
          return (
            <div
              key={s}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 12,
                opacity: isDone || isActive ? 1 : 0.45,
                transition: "opacity .4s ease",
              }}
            >
              {isDone ? (
                <span
                  style={{
                    width: 22,
                    height: 22,
                    borderRadius: "50%",
                    background: "#ffb703",
                    color: "#14101f",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: 13,
                    fontWeight: 700,
                    flexShrink: 0,
                  }}
                >
                  ✓
                </span>
              ) : isActive ? (
                <span
                  style={{
                    width: 18,
                    height: 18,
                    borderRadius: "50%",
                    border: "2px solid oklch(0.965 0.022 88 / .25)",
                    borderTopColor: "#ffb703",
                    animation: "pth-spin 0.8s linear infinite",
                    flexShrink: 0,
                  }}
                />
              ) : (
                <span
                  style={{
                    width: 22,
                    height: 22,
                    borderRadius: "50%",
                    border: "1.5px solid oklch(0.965 0.022 88 / .3)",
                    flexShrink: 0,
                  }}
                />
              )}
              <span style={{ fontSize: 16 }}>{s}</span>
            </div>
          );
        })}
      </div>
      <div style={{ marginTop: 28, height: 6, borderRadius: 999, background: "oklch(0.965 0.022 88 / .15)", overflow: "hidden" }}>
        <div
          style={{
            height: "100%",
            width: `${(doneCount / steps.length) * 100}%`,
            background: "#ffb703",
            borderRadius: 999,
            transition: "width .6s ease",
          }}
        />
      </div>
      {allDone && (
        <div style={{ marginTop: 28 }}>
          <p style={{ margin: "0 0 18px", color: "oklch(0.9 0.03 100 / .75)", fontSize: 15 }}>
            Found {giftCount} gift{giftCount === 1 ? "" : "s"} that fit.
          </p>
          <button
            type="button"
            onClick={onDone}
            style={{
              background: "#ffb703",
              color: "#14101f",
              border: "none",
              borderRadius: 999,
              padding: "16px 36px",
              fontSize: 17,
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            See your gifts
          </button>
        </div>
      )}
    </div>
  );
}

export function GiftQuiz({ parcels }: { parcels: Parcel[] }) {
  const [step, setStep] = React.useState(0);
  const [answers, setAnswers] = React.useState<Record<string, string | null>>({});
  const [phase, setPhase] = React.useState<"quiz" | "working" | "results">("quiz");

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

  const results = React.useMemo(
    () => (phase !== "quiz" ? matchGifts(parcels, answers) : []),
    [phase, parcels, answers],
  );

  if (phase === "working") {
    return (
      <AgentDashboard
        answers={answers}
        giftCount={results.length}
        onDone={() => {
          playClick();
          setPhase("results");
        }}
      />
    );
  }

  if (phase === "results") {
    return (
      <div style={{ width: "min(680px, 92vw)", margin: "0 auto", textAlign: "center", color: "oklch(0.965 0.022 88)" }}>
        <div style={{ fontSize: 13, letterSpacing: "0.3em", textTransform: "uppercase", color: "#ffb703", marginBottom: 12 }}>
          Your gifts
        </div>
        <h2 style={{ fontFamily: SERIF, fontSize: "clamp(34px, 6vw, 56px)", lineHeight: 1.05, margin: "0 0 8px", fontWeight: 500 }}>
          Here is what fits.
        </h2>
        <p style={{ margin: "0 0 28px", color: "oklch(0.9 0.03 100 / .75)", fontSize: 15 }}>
          Picked from your answers. Tap one to see it.
        </p>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 14, textAlign: "left" }}>
          {results.map((p) => (
            <div
              key={p.id}
              style={{
                background: "oklch(0.22 0.04 270)",
                border: "1px solid oklch(0.35 0.05 270)",
                borderRadius: 16,
                padding: 14,
              }}
            >
              <div style={{ fontFamily: SERIF, fontSize: 22, lineHeight: 1.15 }}>{p.name}</div>
              <div style={{ marginTop: 6, fontSize: 13, color: "oklch(0.85 0.03 100 / .7)" }}>
                {[p.brand, p.price].filter(Boolean).join(" · ")}
              </div>
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={restart}
          style={{
            marginTop: 28,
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
    );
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
