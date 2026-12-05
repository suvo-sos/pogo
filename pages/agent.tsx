import * as React from "react";
import { useRouter } from "next/router";
import { AgentChat } from "@/components/gift-quiz";
import { FlowPage, useGiftFlow } from "@/components/gift-flow";

export default function AgentPage() {
  const { answers, gifts } = useGiftFlow();
  const router = useRouter();
  const hasAnswers = Object.keys(answers).length > 0;

  React.useEffect(() => {
    // No answers (direct load / refresh) — the run can't start, go back
    // to the questions. Results already exist (back from /final) — the
    // run already happened, go forward to them instead of re-running it.
    if (gifts.length > 0) router.replace("/final");
    else if (!hasAnswers) router.replace("/questions");
  }, [gifts.length, hasAnswers, router]);

  // While redirecting, keep the green shell up (no white flash, no crash).
  if (!hasAnswers || gifts.length > 0) return <FlowPage>{null}</FlowPage>;

  return (
    <FlowPage>
      <AgentChat />
    </FlowPage>
  );
}
