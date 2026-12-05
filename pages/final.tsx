import * as React from "react";
import { useRouter } from "next/router";
import { GiftDeck } from "@/components/gift-quiz";
import { FlowPage, useGiftFlow } from "@/components/gift-flow";

export default function FinalPage() {
  const { gifts, restart } = useGiftFlow();
  const router = useRouter();

  React.useEffect(() => {
    // No gifts (direct load / refresh) — nothing to show, go home.
    if (gifts.length === 0) router.replace("/home");
  }, [gifts.length, router]);

  // While redirecting, keep the green shell up (no white flash, no crash).
  if (gifts.length === 0) return <FlowPage>{null}</FlowPage>;

  return (
    <FlowPage>
      <GiftDeck
        gifts={gifts}
        onRestart={() => {
          restart();
          router.push("/home");
        }}
      />
    </FlowPage>
  );
}
