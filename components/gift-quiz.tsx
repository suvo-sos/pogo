"use client";

import * as React from "react";
import type { Parcel } from "@/components/ui/parcel-tree-hero";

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

export function GiftQuiz({ parcels }: { parcels: Parcel[] }) {
  const [step, setStep] = React.useState(0);
  const [answers, setAnswers] = React.useState<Record<string, string | null>>({});
  const done = step >= QUESTIONS.length;

  const choose = (value: string | null) => {
    const q = QUESTIONS[step];
    if (!q) return;
    setAnswers((prev) => ({ ...prev, [q.id]: value }));
    setStep((s) => s + 1);
  };

  const restart = () => {
    setAnswers({});
    setStep(0);
  };

  const results = React.useMemo(
    () => (done ? matchGifts(parcels, answers) : []),
    [done, parcels, answers],
  );

  if (done) {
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
      <div style={{ fontSize: 13, letterSpacing: "0.25em", textTransform: "uppercase", color: "oklch(0.9 0.03 100 / .65)", marginBottom: 10 }}>
        Question {step + 1} of {QUESTIONS.length}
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
