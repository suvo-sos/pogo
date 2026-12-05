"use client";

import * as React from "react";
import { useRouter } from "next/router";
import { playClick } from "@/lib/sound";

/** Shared state for the gift-finding flow, so it survives route changes
 *  between /questions, /agent and /final. The provider lives in _app.js,
 *  so it stays mounted while the pages change underneath it. */

export type ChatGift = {
  id: string;
  name: string;
  brand?: string;
  price?: string;
  url?: string;
  image?: string;
  why?: string;
  source: "firecrawl";
  loved?: boolean;
};

export const DETAIL_QUESTIONS = [
  {
    id: "who",
    text: "Who is the gift for?",
    options: ["Mom", "Dad", "Partner", "Friend", "Sibling", "Someone else"],
  },
  {
    id: "age",
    text: "How old are they?",
    options: ["Under 18", "18–25", "26–35", "36–50", "51–65", "65+"],
  },
  {
    id: "gender",
    text: "Gender?",
    options: ["Female", "Male"],
  },
  {
    id: "interest",
    text: "What are they into?",
    options: ["Tech", "Style", "Home", "Self-care", "Fitness", "Music & Art"],
  },
] as const;

/** Answers on the "Who is the gift for?" step that already settle the
 *  gender question — asking it again would be dumb. */
export const GENDER_BY_WHO: Record<string, string> = { Mom: "Female", Dad: "Male" };

export type StepDef =
  | { kind: "social" }
  | { kind: "detail"; q: (typeof DETAIL_QUESTIONS)[number] }
  | { kind: "budget" };

export const SHORT_STEPS: StepDef[] = [{ kind: "social" }, { kind: "budget" }];

export type GiftFlowValue = {
  answers: Record<string, string | null>;
  social: string;
  setSocial: (v: string) => void;
  steps: StepDef[];
  stepIdx: number;
  gifts: ChatGift[];
  submitSocial: (value: string | null) => void;
  chooseDetail: (id: string, value: string | null) => void;
  chooseBudget: (value: string | null) => void;
  restart: () => void;
  setGifts: (gifts: ChatGift[]) => void;
};

const GiftFlowContext = React.createContext<GiftFlowValue | null>(null);

export function useGiftFlow(): GiftFlowValue {
  const ctx = React.useContext(GiftFlowContext);
  if (!ctx) throw new Error("useGiftFlow must be used inside GiftFlowProvider");
  return ctx;
}

/** The green page shell the quiz, agent chat and deck all sit on — the
 *  same background and centering the quiz overlay used on the home page
 *  (green section bg oklch(0.3 0.055 160), centered 680px column).
 *  Fixed 100dvh + overflow hidden: the page itself never scrolls.
 *  Content inside must fit the viewport — each page's root is a flex
 *  column with height 100% and minHeight 0, and the flexible part
 *  (option grid / chat list / deck) shrinks to the space that's left. */
export const FLOW_PAGE_STYLE: React.CSSProperties = {
  background: "oklch(0.3 0.055 160)",
  height: "100dvh",
  overflow: "hidden",
  boxSizing: "border-box",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  padding: "24px 0",
};

export function FlowPage({ children }: { children: React.ReactNode }) {
  return <div style={FLOW_PAGE_STYLE}>{children}</div>;
}

/** Two paths: if the user gives the recipient's social media, only the
 *  budget is asked. If they skip it, the detailed questions (who / age /
 *  gender / into) are asked instead, so the agent still has something to
 *  work with. Every step is skippable. When the last step is answered the
 *  flow moves to /agent — the navigation happens here, on the user's
 *  action, so pressing back from /agent lands on /questions without
 *  being bounced forward again. */
export function GiftFlowProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [steps, setSteps] = React.useState<StepDef[]>(SHORT_STEPS);
  const [stepIdx, setStepIdx] = React.useState(0);
  const [social, setSocial] = React.useState("");
  const [answers, setAnswers] = React.useState<Record<string, string | null>>({});
  const [gifts, setGifts] = React.useState<ChatGift[]>([]);

  const submitSocial = (value: string | null) => {
    playClick();
    setAnswers((prev) => ({ ...prev, social: value }));
    if (value) {
      // Social provided — no detail questions, straight to budget.
      setSteps(SHORT_STEPS);
    } else {
      // Skipped — ask who / age / gender / into, then budget.
      setSteps([
        { kind: "social" },
        ...DETAIL_QUESTIONS.map((q) => ({ kind: "detail" as const, q })),
        { kind: "budget" },
      ]);
    }
    setStepIdx(1);
  };

  const chooseDetail = (id: string, value: string | null) => {
    playClick();
    // Picking Mom or Dad already answers the gender question — drop that
    // step from the queue instead of asking it a second time.
    const impliedGender = id === "who" && value ? GENDER_BY_WHO[value] ?? null : null;
    let nextSteps = steps;
    if (impliedGender) {
      const genderIdx = steps.findIndex(
        (s, i) => i > stepIdx && s.kind === "detail" && s.q.id === "gender",
      );
      if (genderIdx !== -1) {
        nextSteps = steps.filter((_, i) => i !== genderIdx);
        setSteps(nextSteps);
      }
    }
    setAnswers((prev) => ({
      ...prev,
      [id]: value,
      ...(impliedGender ? { gender: impliedGender } : null),
    }));
    if (stepIdx + 1 >= nextSteps.length) {
      router.push("/agent");
    } else {
      setStepIdx((i) => i + 1);
    }
  };

  const chooseBudget = (value: string | null) => {
    playClick();
    setAnswers((prev) => ({ ...prev, budget: value }));
    router.push("/agent");
  };

  const restart = () => {
    playClick();
    setAnswers({});
    setSocial("");
    setSteps(SHORT_STEPS);
    setStepIdx(0);
    setGifts([]);
  };

  const value: GiftFlowValue = {
    answers,
    social,
    setSocial,
    steps,
    stepIdx,
    gifts,
    submitSocial,
    chooseDetail,
    chooseBudget,
    restart,
    setGifts,
  };

  return <GiftFlowContext.Provider value={value}>{children}</GiftFlowContext.Provider>;
}
