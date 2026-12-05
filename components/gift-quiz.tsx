"use client";

import * as React from "react";
import { useRouter } from "next/router";
import { playClick } from "@/lib/sound";
import { HugeiconsIcon } from "@hugeicons/react";

// Huge Icons path data, inlined locally — importing from the
// @hugeicons/core-free-icons barrel pulls in 12k icon files and the
// build hits EMFILE (too many open files). Same artwork, no barrel.
const ArrowRight01Icon = [
  ["path", { d: "M9.00005 6C9.00005 6 15 10.4189 15 12C15 13.5812 9 18 9 18", stroke: "currentColor", strokeLinecap: "round", strokeLinejoin: "round", strokeWidth: "1.5", key: "0" }],
] as const;
const SkipForwardIcon = [
  ["path", { d: "M15.9273 12.6258C15.6729 13.8374 14.3192 14.7077 11.6119 16.4481C8.66747 18.3411 7.19522 19.2876 6.0027 18.9229C5.59881 18.7994 5.22681 18.5823 4.91445 18.2876C3.99219 17.4178 3.99219 15.6118 3.99219 12C3.99219 8.38816 3.99219 6.58224 4.91445 5.71235C5.22681 5.41773 5.59881 5.20057 6.0027 5.07707C7.19522 4.71243 8.66746 5.6589 11.6119 7.55186C14.3192 9.29233 15.6729 10.1626 15.9273 11.3742C16.0138 11.7865 16.0138 12.2135 15.9273 12.6258Z", stroke: "currentColor", strokeLinejoin: "round", strokeWidth: "1.5", key: "0" }],
  ["path", { d: "M19.9922 5V19", stroke: "currentColor", strokeLinecap: "round", strokeWidth: "1.5", key: "1" }],
] as const;
import { MascotCards, type MascotCard, type MascotShape } from "@/components/ui/mascot-cards";
import { useGiftFlow, type ChatGift } from "@/components/gift-flow";
import {
  Baby,
  Briefcase,
  Cake,
  CircleHelp,
  Coins,
  Coffee,
  CreditCard,
  Cpu,
  Dumbbell,
  Gem,
  GraduationCap,
  Heart,
  HeartHandshake,
  House,
  Mars,
  Music,
  Pencil,
  Plane,
  Shirt,
  Sparkles,
  Tag,
  Users,
  UsersRound,
  Venus,
  Wallet,
  type LucideIcon,
} from "lucide-react";

/** Premium font pairing: Syne for display (headings, gift names, the
 *  hero title) and Inter for body/UI text. */
const DISPLAY = "'Syne', 'Inter', system-ui, sans-serif";
const BODY = "'Inter', system-ui, -apple-system, 'Segoe UI', sans-serif";

/** Big icon for every answer, keyed by the exact option label. */
const OPTION_ICONS: Record<string, LucideIcon> = {
  // Who is it for?
  Mom: Heart,
  Dad: Coffee,
  Partner: HeartHandshake,
  Friend: Users,
  Sibling: UsersRound,
  "Someone else": CircleHelp,
  // How old?
  "Under 18": Baby,
  "18–25": GraduationCap,
  "26–35": Briefcase,
  "36–50": House,
  "51–65": Plane,
  "65+": Cake,
  // Gender
  Female: Venus,
  Male: Mars,
  // Into what?
  Tech: Cpu,
  Style: Shirt,
  Home: House,
  "Self-care": Sparkles,
  Fitness: Dumbbell,
  "Music & Art": Music,
  // Budget
  "Under $25": Coins,
  "$25–$50": Tag,
  "$50–$100": Wallet,
  "$100–$250": CreditCard,
  "$250+": Gem,
  "Custom price": Pencil,
};

type ChatProfile = {
  platform: string;
  handle: string;
  profileUrl: string;
  bio: string;
  photos: { imageUrl: string; caption: string }[];
  following: string[];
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
  | { kind: "profile"; profile: ChatProfile }
  | { kind: "gift"; gift: ChatGift };

const TOOL_LABELS: Record<string, string> = {
  social_agent: "Agent 1 — Reading their social profile",
  trending_agent: "Agent 2 — Finding trending gifts",
  analyst_agent: "Agent 3 — Picking your 5 gifts",
  read_social: "Reading their social profile",
  plan_search: "Planning the search",
  search_web: "Searching the web",
  pick_gifts: "Picking the best gifts",
};

/** Short screens: shrink the quiz so the whole step fits in 100dvh
 *  instead of scrolling the page. The option cards are the flexible
 *  part — smaller icons, tighter padding and gaps. Inline styles win
 *  over plain classes, so these rules use !important. */
const GQ_COMPACT_STYLE = `
@media (max-height: 760px) {
  .gq-title { font-size: 28px !important; margin-bottom: 16px !important; }
  .gq-dots { margin-bottom: 12px !important; }
  .gq-spacer { height: 28px !important; }
  .gq-grid { gap: 8px !important; }
  .gq-opt { padding: 12px 6px 10px !important; gap: 8px !important; }
  .gq-opt svg { width: 44px !important; height: 44px !important; }
  .gq-skip { margin-top: 16px !important; }
  .gq-custom { padding: 18px 16px 16px !important; gap: 10px !important; }
  .gq-custom svg { width: 36px !important; height: 36px !important; }
}
@media (max-height: 600px) {
  .gq-title { font-size: 24px !important; margin-bottom: 12px !important; }
  .gq-dots { margin-bottom: 10px !important; }
  .gq-spacer { height: 20px !important; }
  .gq-grid { gap: 6px !important; }
  .gq-opt { padding: 8px 6px !important; gap: 6px !important; font-size: 13px !important; }
  .gq-opt svg { width: 32px !important; height: 32px !important; }
  .gq-skip { margin-top: 12px !important; }
  .gq-custom { padding: 14px 14px 12px !important; gap: 8px !important; }
  .gq-custom svg { width: 28px !important; height: 28px !important; }
}
`;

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
          fontFamily: DISPLAY,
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

/** The deep-read profile, shown in the agent chat: the platform, the bio,
 *  the 5 most recent photos with their captions, and the accounts they
 *  follow. This is what the AI analysed to work out their type. */
function ProfileCard({ profile }: { profile: ChatProfile }) {
  const [failed, setFailed] = React.useState<Set<number>>(new Set());
  const platformLabel =
    profile.platform === "instagram" ? "Instagram" : profile.platform === "x" ? "X" : profile.platform === "tiktok" ? "TikTok" : "Social";
  const visiblePhotos = profile.photos.filter((_, i) => !failed.has(i));
  return (
    <div
      style={{
        background: "oklch(0.24 0.05 160)",
        border: "1px solid oklch(0.42 0.05 160)",
        borderRadius: 16,
        padding: 14,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
        <span style={{ background: "#ffb703", color: "#1d2b1a", borderRadius: 999, padding: "4px 12px", fontSize: 12, fontWeight: 800 }}>
          {platformLabel}
        </span>
        <span style={{ fontSize: 15, fontWeight: 700, color: "oklch(0.965 0.022 88)" }}>@{profile.handle}</span>
      </div>
      {profile.bio ? (
        <div style={{ marginTop: 8, fontSize: 14, lineHeight: 1.5, color: "oklch(0.9 0.03 100 / .8)" }}>{profile.bio}</div>
      ) : null}
      {visiblePhotos.length > 0 ? (
        <div>
          <div style={{ marginTop: 12, fontSize: 13, fontWeight: 700, color: "oklch(0.9 0.03 100 / .7)" }}>
            Recent photos ({visiblePhotos.length})
          </div>
          <div style={{ display: "flex", gap: 8, overflowX: "auto", marginTop: 8, paddingBottom: 4 }}>
            {visiblePhotos.map((p, i) => (
              <div key={i} style={{ flex: "0 0 120px", width: 120 }}>
                <img
                  src={p.imageUrl}
                  alt={p.caption || `Photo ${i + 1}`}
                  referrerPolicy="no-referrer"
                  onError={() => {
                    const origIndex = profile.photos.indexOf(p);
                    setFailed((prev) => new Set(prev).add(origIndex));
                  }}
                  style={{ width: 120, height: 120, objectFit: "cover", borderRadius: 10, display: "block" }}
                />
                {p.caption ? (
                  <div
                    style={{
                      marginTop: 4,
                      fontSize: 11,
                      lineHeight: 1.3,
                      color: "oklch(0.9 0.03 100 / .65)",
                      overflow: "hidden",
                      display: "-webkit-box",
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: "vertical",
                    }}
                  >
                    {p.caption}
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        </div>
      ) : null}
      {profile.following.length > 0 ? (
        <div style={{ marginTop: 10, fontSize: 13, lineHeight: 1.5, color: "oklch(0.9 0.03 100 / .7)" }}>
          Follows: {profile.following.join("  ")}
        </div>
      ) : null}
    </div>
  );
}

function GiftCard({
  gift,
  photoHeight = 200,
  onBetterPrice,
  fill = false,
}: {
  gift: ChatGift;
  photoHeight?: number;
  onBetterPrice?: (gift: ChatGift) => void;
  /** Stretch to the full height of the card row, so every card matches. */
  fill?: boolean;
}) {
  const [copied, setCopied] = React.useState(false);

  const shareGift = async () => {
    playClick();
    const text = `${gift.name}${gift.price ? ` — ${gift.price}` : ""}`;
    const url = gift.url ?? "";
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({ title: gift.name, text, url });
        return;
      } catch {
        // User cancelled, or share failed — fall through to copy.
      }
    }
    try {
      await navigator.clipboard.writeText(url ? `${text}\n${url}` : text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard unavailable — nothing to do.
    }
  };

  const cardStyle: React.CSSProperties = {
    display: fill ? "flex" : "block",
    flexDirection: fill ? "column" : undefined,
    height: fill ? "100%" : undefined,
    background: "oklch(0.24 0.05 160)",
    border: "1px solid oklch(0.42 0.05 160)",
    borderRadius: 16,
    overflow: "hidden",
    textDecoration: "none",
    color: "oklch(0.965 0.022 88)",
    textAlign: "left",
  };
  const body = (
    <>
      <div style={{ flexShrink: 0 }}>
        {gift.url ? (
          <a href={gift.url} target="_blank" rel="noreferrer" style={{ display: "block", textDecoration: "none", color: "inherit" }}>
            <GiftPhoto gift={gift} height={photoHeight} />
          </a>
        ) : (
          <GiftPhoto gift={gift} height={photoHeight} />
        )}
      </div>
      <div
        style={{
          padding: 14,
          flex: fill ? 1 : undefined,
          display: fill ? "flex" : undefined,
          flexDirection: fill ? "column" : undefined,
        }}
      >
        {gift.url ? (
          <a href={gift.url} target="_blank" rel="noreferrer" style={{ textDecoration: "none", color: "inherit" }}>
            <div style={{ fontFamily: DISPLAY, fontSize: 22, lineHeight: 1.15 }}>{gift.name}</div>
          </a>
        ) : (
          <div style={{ fontFamily: DISPLAY, fontSize: 22, lineHeight: 1.15 }}>{gift.name}</div>
        )}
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
        <div
          style={{
            display: "flex",
            gap: 8,
            marginTop: fill ? "auto" : 14,
            paddingTop: fill ? 16 : 0,
          }}
        >
          {gift.url ? (
            <a
              href={gift.url}
              target="_blank"
              rel="noreferrer"
              onClick={() => playClick()}
              style={{
                flex: 1,
                background: "#ce7f20",
                color: "#1d2b1a",
                borderRadius: 999,
                padding: "11px 10px",
                fontSize: 14,
                fontWeight: 700,
                textAlign: "center",
                textDecoration: "none",
                whiteSpace: "nowrap",
              }}
            >
              Buy Now
            </a>
          ) : null}
          <button
            type="button"
            onClick={() => {
              playClick();
              onBetterPrice?.(gift);
            }}
            style={{
              flex: 1,
              background: "transparent",
              color: "oklch(0.965 0.022 88)",
              border: "1px solid oklch(0.965 0.022 88 / .4)",
              borderRadius: 999,
              padding: "11px 10px",
              fontSize: 14,
              fontWeight: 700,
              textAlign: "center",
              cursor: "pointer",
              whiteSpace: "nowrap",
            }}
          >
            Better Price
          </button>
          <button
            type="button"
            onClick={shareGift}
            aria-label={copied ? "Link copied" : "Share this gift"}
            title={copied ? "Link copied" : "Share this gift"}
            style={{
              flexShrink: 0,
              width: 42,
              height: 42,
              borderRadius: "50%",
              border: "1px solid oklch(0.965 0.022 88 / .4)",
              background: copied ? "#ce7f20" : "transparent",
              color: copied ? "#1d2b1a" : "oklch(0.965 0.022 88)",
              fontSize: 18,
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {copied ? "✓" : "↗"}
          </button>
        </div>
      </div>
    </>
  );
  return <div style={cardStyle}>{body}</div>;
}

/** Better Price view: tapping "Better Price" on a gift shrinks that card
 *  to a compact header at the top and runs the agent again to find the
 *  same product on the other shops, cheapest first. Each option is a row
 *  with the shop, the price, and a Buy Now button; the cheapest gets a
 *  "Best price" badge. */
function BetterPriceView({ gift, onBack }: { gift: ChatGift; onBack: () => void }) {
  const [options, setOptions] = React.useState<ChatGift[]>([]);
  const [status, setStatus] = React.useState("");
  const [done, setDone] = React.useState(false);

  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/find-gifts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mode: "better-price",
            product: gift.name,
            locale: typeof navigator !== "undefined" ? navigator.language : undefined,
            timeZone:
              typeof Intl !== "undefined"
                ? Intl.DateTimeFormat().resolvedOptions().timeZone
                : undefined,
          }),
        });
        if (!res.ok || !res.body) throw new Error(`better-price ${res.status}`);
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
            if (ev === "message" && typeof payload?.text === "string") {
              setStatus(payload.text);
            } else if (ev === "gift") {
              const g = (payload?.gift ?? {}) as Record<string, unknown>;
              if (g?.name) {
                setOptions((prev) => [
                  ...prev,
                  {
                    id: String(g.id ?? `bp-${prev.length}`),
                    name: String(g.name),
                    brand: g.brand ? String(g.brand) : undefined,
                    price: g.price ? String(g.price) : undefined,
                    url: g.url ? String(g.url) : undefined,
                    image: g.image ? String(g.image) : undefined,
                    why: g.why ? String(g.why) : undefined,
                    source: "firecrawl" as const,
                  },
                ]);
              }
            }
          }
        }
      } catch {
        if (!cancelled) setStatus("Couldn't find better prices. Please try again.");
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

  return (
    <div style={{ width: "min(680px, 94vw)", height: "100%", margin: "0 auto", display: "flex", flexDirection: "column", minHeight: 0, color: "oklch(0.965 0.022 88)", textAlign: "left" }}>
      {/* The chosen gift, shrunk and moved up. */}
      <div
        style={{
          display: "flex",
          gap: 12,
          alignItems: "center",
          background: "oklch(0.24 0.05 160)",
          border: "1px solid oklch(0.42 0.05 160)",
          borderRadius: 16,
          padding: 10,
          marginBottom: 18,
          flexShrink: 0,
        }}
      >
        <div style={{ width: 64, height: 64, borderRadius: 12, overflow: "hidden", flexShrink: 0 }}>
          <GiftPhoto gift={gift} height={64} />
        </div>
        <div style={{ minWidth: 0, flex: 1 }}>
          <div
            style={{
              fontFamily: DISPLAY,
              fontSize: 18,
              lineHeight: 1.2,
              overflow: "hidden",
              display: "-webkit-box",
              WebkitLineClamp: 2,
              WebkitBoxOrient: "vertical",
            }}
          >
            {gift.name}
          </div>
          {gift.price ? (
            <div style={{ marginTop: 4, fontSize: 16, color: "#ffb703", fontWeight: 800 }}>{gift.price}</div>
          ) : null}
        </div>
      </div>

      <h2 style={{ fontFamily: DISPLAY, fontSize: "clamp(28px, 5vw, 38px)", lineHeight: 1.05, margin: "0 0 6px", fontWeight: 500, flexShrink: 0 }}>
        Better prices
      </h2>
      <p style={{ margin: "0 0 18px", fontSize: 15, color: "oklch(0.9 0.03 100 / .75)", flexShrink: 0 }}>
        {done
          ? options.length > 0
            ? `${options.length} option${options.length > 1 ? "s" : ""} for the same product, cheapest first.`
            : status || "No better prices found."
          : status || "Finding better prices..."}
      </p>

      {!done && options.length === 0 ? (
        <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 0" }}>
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
          <span style={{ fontSize: 15, color: "oklch(0.9 0.03 100 / .75)" }}>Checking the other shops...</span>
        </div>
      ) : null}

      {/* The options list is the flexible part: it scrolls internally
          when there are many shops, so the page itself never scrolls. */}
      <div style={{ display: "flex", flexDirection: "column", gap: 10, flex: 1, minHeight: 0, overflowY: "auto", paddingRight: 2 }}>
        {options.map((opt, i) => (
          <div
            key={opt.id}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 12,
              background: "oklch(0.24 0.05 160)",
              border: i === 0 && opt.price ? "1px solid #ffb703" : "1px solid oklch(0.42 0.05 160)",
              borderRadius: 14,
              padding: 12,
            }}
          >
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                <span style={{ fontSize: 14, fontWeight: 700, color: "oklch(0.965 0.022 88)" }}>
                  {opt.brand ?? "Shop"}
                </span>
                {i === 0 && opt.price ? (
                  <span
                    style={{
                      background: "#ce7f20",
                      color: "#1d2b1a",
                      borderRadius: 999,
                      padding: "3px 10px",
                      fontSize: 12,
                      fontWeight: 800,
                    }}
                  >
                    Best price
                  </span>
                ) : null}
              </div>
              <div
                style={{
                  marginTop: 3,
                  fontSize: 13,
                  color: "oklch(0.9 0.03 100 / .7)",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
              >
                {opt.name}
              </div>
            </div>
            {opt.price ? (
              <div style={{ fontSize: 18, color: "#ffb703", fontWeight: 800, whiteSpace: "nowrap" }}>{opt.price}</div>
            ) : null}
            {opt.url ? (
              <a
                href={opt.url}
                target="_blank"
                rel="noreferrer"
                onClick={() => playClick()}
                style={{
                  flexShrink: 0,
                  background: "#ce7f20",
                  color: "#1d2b1a",
                  borderRadius: 999,
                  padding: "10px 18px",
                  fontSize: 14,
                  fontWeight: 700,
                  textDecoration: "none",
                  whiteSpace: "nowrap",
                }}
              >
                Buy Now
              </a>
            ) : null}
          </div>
        ))}
      </div>

      <div style={{ display: "flex", justifyContent: "center", paddingTop: 20, flexShrink: 0 }}>
        <button
          type="button"
          onClick={onBack}
          style={{
            background: "transparent",
            border: "1px solid oklch(0.965 0.022 88 / .4)",
            color: "oklch(0.965 0.022 88)",
            borderRadius: 999,
            padding: "13px 28px",
            fontSize: 15,
            fontWeight: 700,
            cursor: "pointer",
          }}
        >
          ← Back to gifts
        </button>
      </div>
    </div>
  );
}

/** After the agent finishes, the chat clears and the gifts show as a
 *  MascotCards deck: one gift in front, glossy, tilting with the pointer,
 *  squishing on tap, swipe or dock to switch. The real product photo is
 *  drawn into the card's character area via the card's custom `render`,
 *  so the photo gets the same tilt / glare / squish treatment as the
 *  built-in mascots. Photos are contain-fit inside a padded tile (shop
 *  packshots are white-background, cover-fit floods the card white), and
 *  the deck only mounts once the photos have loaded, so the dock
 *  thumbnails paint the real photo instead of the fallback blob. The Buy
 *  Now / Better Price / Share buttons sit under the deck and always act
 *  on the gift in front. Gift names use a smaller nameSize (28, not 46):
 *  product titles are long and would wrap up into the photo area. */
const GIFT_DECK_COLORS = ["#ffb703", "#22c55e", "#f97316", "#3b82f6", "#a855f7", "#ec4899"];
const GIFT_DECK_SHAPES: MascotShape[] = ["cloud", "sprout", "pebble", "drop"];

export function GiftDeck({ gifts, onRestart }: { gifts: ChatGift[]; onRestart: () => void }) {
  const [betterPriceGift, setBetterPriceGift] = React.useState<ChatGift | null>(null);
  const [index, setIndex] = React.useState(0);
  const [copied, setCopied] = React.useState(false);
  const [imgsReady, setImgsReady] = React.useState(false);
  // On a phone (touch, no hover) the pointer tilt + glare are just noise:
  // there is no cursor to follow, and tracking the finger makes the deck
  // feel jittery. Turn them off on coarse pointers so the deck sits
  // still and smooth; the swipe/dock still works.
  const [isTouch, setIsTouch] = React.useState(false);
  React.useEffect(() => {
    if (typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches) {
      setIsTouch(true);
    }
  }, []);
  const imgCache = React.useRef(new Map<string, HTMLImageElement>());

  // Preload the product photos and only mount the deck once they have all
  // settled (loaded or failed, 4s cap). The deck paints its thumbnails
  // once and repaints the front card every frame, so mounting early would
  // freeze the thumbnails on the fallback blob and flash a blank photo.
  React.useEffect(() => {
    let done = false;
    const settle = () => {
      if (!done) {
        done = true;
        setImgsReady(true);
      }
    };
    const imgs = gifts
      .filter((g) => g.image)
      .map((g) => {
        const img = new Image();
        img.referrerPolicy = "no-referrer";
        img.src = g.image as string;
        imgCache.current.set(g.id, img);
        return img;
      });
    Promise.all(
      imgs.map(
        (im) =>
          im.complete
            ? Promise.resolve()
            : new Promise<void>((r) => {
                im.onload = () => r();
                im.onerror = () => r();
              }),
      ),
    ).then(settle);
    const t = setTimeout(settle, 4000);
    return () => {
      done = true;
      clearTimeout(t);
    };
  }, [gifts]);

  const cards = React.useMemo<MascotCard[]>(
    () =>
      gifts.map((g, i) => {
        const color = GIFT_DECK_COLORS[i % GIFT_DECK_COLORS.length];
        // Product titles are 40+ chars and wrap to 3 lines at 28px, which
        // climbs into the photo tile. Cap the card title at ~2 lines
        // (word boundary + ellipsis); the full title is on the Buy Now
        // page and was already shown on the chat gift card.
        const shortName =
          g.name.length <= 34 ? g.name : g.name.slice(0, 34).replace(/\s+\S*$/, "") + "…";
        return {
          name: shortName,
          tagline: `${g.brand ?? "Gift pick"}${g.price ? `\n${g.price}` : ""}`,
          description: g.why ? g.why.slice(0, 75) : "",
          color,
          shape: GIFT_DECK_SHAPES[i % GIFT_DECK_SHAPES.length],
          render: (ctx, info) => {
            const { width: w, height: h } = info;
            const img = imgCache.current.get(g.id);
            if (img && img.complete && img.naturalWidth > 0) {
              // Contain-fit the photo inside a padded, round-cornered tile.
              // Shop photos are white-background packshots: cover-fitting
              // them floods the whole card white and washes out the
              // brand/price line above it. Contained, the white stays
              // inside the photo and the dark card shows around it.
              const padX = w * 0.07;
              const padY = h * 0.09;
              const s = Math.min((w - padX * 2) / img.naturalWidth, (h - padY * 2) / img.naturalHeight) * (1 + info.squish * 0.04);
              const dw = img.naturalWidth * s;
              const dh = img.naturalHeight * s;
              const dx = (w - dw) / 2 + info.pointer.x * 10;
              const dy = (h - dh) / 2 - info.pointer.y * 6;
              const r = Math.min(dw, dh) * 0.08;
              ctx.save();
              ctx.beginPath();
              if (typeof ctx.roundRect === "function") ctx.roundRect(dx, dy, dw, dh, r);
              else ctx.rect(dx, dy, dw, dh);
              ctx.clip();
              ctx.drawImage(img, dx, dy, dw, dh);
              const gloss = ctx.createLinearGradient(dx, dy, dx + dw, dy + dh);
              gloss.addColorStop(0, "rgba(255,255,255,0.10)");
              gloss.addColorStop(0.5, "rgba(255,255,255,0)");
              ctx.fillStyle = gloss;
              ctx.fillRect(dx, dy, dw, dh);
              ctx.restore();
              return;
            }
            // No photo yet (or it failed to load): a glossy blob in the
            // gift's colour, with eyes and a smile, like the mascots.
            const r = Math.min(w, h) * 0.3;
            const cx = w / 2 + info.pointer.x * 10;
            const cy = h / 2 - info.pointer.y * 6;
            const grad = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.1, cx, cy, r);
            grad.addColorStop(0, "#ffffff");
            grad.addColorStop(0.25, color);
            grad.addColorStop(1, color);
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.ellipse(cx, cy, r, r * 0.86, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = "#0b0a12";
            const eyeH = Math.max(0.15, 1 - info.blink) * r * 0.12;
            for (const x of [-0.24, 0.24]) {
              ctx.beginPath();
              ctx.ellipse(cx + x * r, cy - 0.02 * r, r * 0.085, eyeH, 0, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.strokeStyle = "#0b0a12";
            ctx.lineWidth = Math.max(2, r * 0.04);
            ctx.beginPath();
            ctx.arc(cx, cy + r * 0.08, r * 0.22, Math.PI * 0.15, Math.PI * 0.85);
            ctx.stroke();
          },
        };
      }),
    [gifts],
  );

  if (betterPriceGift) {
    return <BetterPriceView gift={betterPriceGift} onBack={() => setBetterPriceGift(null)} />;
  }

  const gift = gifts[Math.min(index, gifts.length - 1)];

  const shareGift = async () => {
    playClick();
    const text = `${gift.name}${gift.price ? ` — ${gift.price}` : ""}`;
    const url = gift.url ?? "";
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({ title: gift.name, text, url });
        return;
      } catch {
        // User cancelled, or share failed — fall through to copy.
      }
    }
    try {
      await navigator.clipboard.writeText(url ? `${text}\n${url}` : text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard unavailable — nothing to do.
    }
  };

  if (!imgsReady) {
    return (
      <div style={{ width: "min(680px, 94vw)", height: "100%", margin: "0 auto", display: "flex", alignItems: "center", justifyContent: "center", textAlign: "center", color: "oklch(0.965 0.022 88)", fontSize: 16 }}>
        Laying out your gifts…
      </div>
    );
  }

  return (
    <div style={{ width: "min(680px, 94vw)", height: "100%", margin: "0 auto", display: "flex", flexDirection: "column", minHeight: 0, color: "oklch(0.965 0.022 88)", textAlign: "left" }}>
      {/* The deck is the flexible part: it takes whatever height is left
          after the badge and buttons, so the whole page fits in 100dvh.
          minHeight 0 on the deck itself lets it shrink below the card
          component's 360px floor on very short screens. */}
      <div style={{ width: "100%", flex: 1, minHeight: 0 }}>
        <MascotCards
          cards={cards}
          label={"YOUR\nGIFTS"}
          nameSize={28}
          tilt={isTouch ? 0 : 18}
          glare={!isTouch}
          background="transparent"
          cardColor="oklch(0.24 0.05 160)"
          textColor="#f4f4f5"
          mutedColor="oklch(0.85 0.03 100 / .75)"
          dockColor="#f4f4f5"
          actionLabel="Buy this gift"
          onIndexChange={(i) => {
            setIndex(i);
            setCopied(false);
          }}
          onAction={(card) => {
            const i = cards.indexOf(card);
            const g = gifts[i >= 0 ? i : 0];
            if (g?.url) window.open(g.url, "_blank", "noreferrer");
          }}
          style={{ width: "100%", height: "100%", minHeight: 0 }}
        />
      </div>
      {gift.loved ? (
        <div style={{ display: "flex", justifyContent: "center", marginTop: 8, flexShrink: 0 }}>
          <span style={{ background: "#ffb703", color: "#1d2b1a", borderRadius: 999, padding: "6px 14px", fontSize: 13, fontWeight: 800 }}>
            ★ Most likely to be loved
          </span>
        </div>
      ) : null}
      <div style={{ display: "flex", gap: 12, marginTop: 20, flexShrink: 0 }}>
        {gift.url ? (
          <a
            href={gift.url}
            target="_blank"
            rel="noreferrer"
            onClick={() => playClick()}
            style={{
              flex: 1,
              background: "#F97316",
              color: "#ffffff",
              borderRadius: 999,
              height: 52,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: "0 10px",
              fontSize: 17,
              fontWeight: 700,
              textAlign: "center",
              textDecoration: "none",
              whiteSpace: "nowrap",
            }}
          >
            Buy Now{gift.price ? ` — ${gift.price}` : ""}
          </a>
        ) : null}
        <button
          type="button"
          onClick={() => {
            playClick();
            setBetterPriceGift(gift);
          }}
          style={{
            flex: 1,
            background: "#ffffff",
            color: "#1d2b1a",
            border: "none",
            borderRadius: 999,
            height: 52,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "0 10px",
            fontSize: 15,
            fontWeight: 700,
            textAlign: "center",
            cursor: "pointer",
            whiteSpace: "nowrap",
          }}
        >
          Better Price
        </button>
        <button
          type="button"
          onClick={shareGift}
          aria-label={copied ? "Link copied" : "Share this gift"}
          title={copied ? "Link copied" : "Share this gift"}
          style={{
            flexShrink: 0,
            width: 52,
            height: 52,
            borderRadius: "50%",
            border: "none",
            background: copied ? "#F97316" : "#ffffff",
            color: copied ? "#ffffff" : "#1d2b1a",
            fontSize: 18,
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {copied ? "✓" : "↗"}
        </button>
      </div>
      <div style={{ display: "flex", justifyContent: "center", marginTop: 20, flexShrink: 0 }}>
        <button
          type="button"
          onClick={onRestart}
          style={{
            background: "transparent",
            border: "none",
            color: "oklch(0.9 0.03 100 / .7)",
            fontSize: 15,
            textDecoration: "underline",
            textUnderlineOffset: 4,
            cursor: "pointer",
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
    <div style={{ padding: "2px 0" }}>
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
          padding: "4px 0",
          color: "oklch(0.965 0.022 88)",
          fontSize: 15,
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
              background: "#ce7f20",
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
 *  no invented suggestions, no demo fallback. Answers come from the flow
 *  context; when the run finishes with gifts, they go into the context
 *  and the page moves to /final. If the run found no gifts (error), it
 *  stays on the chat so the error stays visible. */
export function AgentChat() {
  const { answers, restart, setGifts } = useGiftFlow();
  const router = useRouter();
  const [items, setItems] = React.useState<ChatItem[]>([]);
  const [done, setDone] = React.useState(false);
  const bottomRef = React.useRef<HTMLDivElement>(null);
  const msgId = React.useRef(0);

  const gifts = items.filter((it) => it.kind === "gift").map((it) => it.gift);

  // When the agent finishes, clear the chat and show the gifts on /final.
  // A short pause lets the closing message read first. If the run found
  // no gifts (error), stay on the chat so the error stays visible.
  React.useEffect(() => {
    if (!done || gifts.length === 0) return;
    const t = setTimeout(() => {
      setGifts(gifts);
      router.push("/final");
    }, 900);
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
          case "profile": {
            const p = (payload?.profile ?? {}) as Record<string, unknown>;
            if (!p?.handle) return prev;
            return [
              ...prev,
              {
                kind: "profile",
                profile: {
                  platform: String(p.platform ?? "unknown"),
                  handle: String(p.handle),
                  profileUrl: String(p.profileUrl ?? ""),
                  bio: typeof p.bio === "string" ? p.bio : "",
                  photos: Array.isArray(p.photos)
                    ? p.photos
                        .filter((ph): ph is Record<string, unknown> => !!ph && typeof ph === "object")
                        .map((ph) => ({
                          imageUrl: String(ph.imageUrl ?? ""),
                          caption: typeof ph.caption === "string" ? ph.caption : "",
                        }))
                        .filter((ph) => ph.imageUrl)
                        .slice(0, 5)
                    : [],
                  following: Array.isArray(p.following)
                    ? p.following.filter((f): f is string => typeof f === "string").slice(0, 10)
                    : [],
                },
              },
            ];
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
                  loved: g.loved === true,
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
    answers.social ? `For: ${answers.social}` : null,
    answers.who ? `For: ${answers.who}` : null,
    answers.age ? `Age: ${answers.age}` : null,
    answers.gender ? `Gender: ${answers.gender}` : null,
    answers.interest ? `Into: ${answers.interest}` : null,
    answers.budget ? `Budget: ${answers.budget}` : null,
  ].filter(Boolean) as string[];

  return (
    <div
      style={{
        width: "min(680px, 94vw)",
        height: "100%",
        minHeight: 0,
        margin: "0 auto",
        display: "flex",
        flexDirection: "column",
        color: "oklch(0.965 0.022 88)",
        textAlign: "left",
        padding: "0 4px",
        boxSizing: "border-box",
      }}
    >
      <style>{`@keyframes pth-spin{to{transform:rotate(360deg)}}@keyframes pth-blink{0%,100%{opacity:1}50%{opacity:0}}`}</style>
      {chips.length > 0 && (
        <div style={{ flexShrink: 0, display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 16 }}>
          {chips.map((c) => (
            <span
              key={c}
              style={{
                background: "#ce7f20",
                color: "#1d2b1a",
                borderRadius: 999,
                padding: "8px 16px",
                fontSize: 14,
                fontWeight: 700,
                lineHeight: 1.2,
                whiteSpace: "nowrap",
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
              <div key={item.id} style={{ padding: "2px 0" }}>
                <div
                  style={{
                    fontSize: 16,
                    lineHeight: 1.6,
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
          if (item.kind === "profile") {
            return <ProfileCard key={`profile-${item.profile.handle}`} profile={item.profile} />;
          }
          return <GiftCard key={item.gift.id} gift={item.gift} />;
        })}
        <div ref={bottomRef} />
      </div>
      {done ? (
        <div style={{ flexShrink: 0, display: "flex", justifyContent: "center", paddingTop: 12 }}>
          <button
            type="button"
            onClick={restart}
            style={{
              background: "#ce7f20",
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

const BUDGET_OPTIONS = ["Under $25", "$25–$50", "$50–$100", "$100–$250", "$250+"];

/** Sixth budget tile — tapping it opens a mini input for any amount. */
const CUSTOM_BUDGET = "Custom price";

/** Two paths: if the user gives the recipient's social media, only the
 *  budget is asked. If they skip it, the detailed questions (who / age /
 *  gender / into) are asked instead, so the agent still has something to
 *  work with. Every step is skippable. */
/** The quiz steps, rendered on /questions. The step state lives in the
 *  flow context so it survives route changes; answering the last step
 *  moves the flow to /agent (see gift-flow.tsx). The custom-price
 *  mini-form is the only state that stays local to this component. */
export function GiftQuiz() {
  const { steps, stepIdx, social, setSocial, submitSocial, chooseDetail, chooseBudget } = useGiftFlow();
  const [showCustomPrice, setShowCustomPrice] = React.useState(false);
  const [customPrice, setCustomPrice] = React.useState("");

  const step = steps[stepIdx];
  if (!step) return null;

  const skipButton = (onSkip: () => void, label: string) => (
    <button
      type="button"
      onClick={onSkip}
      className="gq-skip"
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
      {label}
    </button>
  );

  const optionGrid = (options: readonly string[], onPick: (v: string) => void) => (
    <div className="gq-grid" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(104px, 1fr))", gap: 10, maxWidth: 560, margin: "0 auto" }}>
      {options.map((opt) => {
        const Icon = OPTION_ICONS[opt];
        return (
          <button
            key={opt}
            type="button"
            onClick={() => onPick(opt)}
            className="gq-opt"
            style={{
              background: "oklch(0.965 0.022 88)",
              color: "#1d2b1a",
              border: "2px solid transparent",
              borderRadius: 18,
              padding: "16px 6px 12px",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: 10,
              fontSize: 14,
              lineHeight: 1.2,
              fontWeight: 700,
              textAlign: "center",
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
            {Icon ? <Icon size={56} strokeWidth={1.6} aria-hidden="true" /> : null}
            <span>{opt}</span>
          </button>
        );
      })}
    </div>
  );

  const priceValue = customPrice.replace(/[^0-9.]/g, "");

  return (
    <div style={{ width: "min(680px, 92vw)", height: "100%", margin: "0 auto", display: "flex", flexDirection: "column", minHeight: 0, textAlign: "center", color: "oklch(0.965 0.022 88)" }}>
      <style>{GQ_COMPACT_STYLE}</style>
      {/* margin: auto 0 centers the step when it fits, and top-aligns it
          when it doesn't — a very short screen clips the bottom (skip
          link) instead of the title. */}
      <div style={{ margin: "auto 0", width: "100%", minHeight: 0 }}>
      <div className="gq-dots" style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, marginBottom: 18 }}>
        {steps.map((_, i) => (
          <span
            key={i}
            style={{
              width: i === stepIdx ? 26 : 8,
              height: 8,
              borderRadius: 999,
              background: i <= stepIdx ? "#ffb703" : "oklch(0.965 0.022 88 / .3)",
              transition: "width .3s ease, background .3s ease",
            }}
          />
        ))}
      </div>

      {step.kind === "social" ? (
        <>
          <h2 className="gq-title" style={{ fontFamily: DISPLAY, fontSize: "clamp(26px, 5vw, 44px)", lineHeight: 1.05, margin: "0 0 14px", fontWeight: 500 }}>
            Paste The Social Media Of the person You wanted to Gift
          </h2>
          <div className="gq-spacer" style={{ height: 60 }} />
          {/* Input + buttons share one 440px column: the input is full
              width and the two buttons split the row equally. */}
          <div style={{ width: "100%", maxWidth: 440, margin: "0 auto" }}>
          {(() => {
            const v = social.toLowerCase();
            const platform = v.includes("instagram.com")
              ? "Instagram"
              : v.includes("x.com") || v.includes("twitter.com")
                ? "X"
                : v.includes("tiktok.com")
                  ? "TikTok"
                  : null;
            return platform ? (
              <div style={{ marginBottom: 12, fontSize: 14, color: "oklch(0.9 0.03 100 / .75)" }}>
                Detected: <span style={{ color: "#ffb703", fontWeight: 700 }}>{platform}</span> profile
              </div>
            ) : null;
          })()}
          <input
            type="text"
            value={social}
            onChange={(e) => setSocial(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && social.trim()) submitSocial(social.trim());
            }}
            placeholder="Paste their Instagram, X or TikTok link"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            style={{
              width: "100%",
              boxSizing: "border-box",
              background: "#ffffff",
              color: "#1d2b1a",
              border: "1.5px solid oklch(0.965 0.022 88 / .4)",
              borderRadius: 999,
              padding: "14px 18px",
              fontSize: 16,
              fontWeight: 600,
              outline: "none",
            }}
            onFocus={(e) => {
              (e.currentTarget as HTMLInputElement).style.borderColor = "#ffb703";
            }}
            onBlur={(e) => {
              (e.currentTarget as HTMLInputElement).style.borderColor = "transparent";
            }}
          />
          <div style={{ marginTop: 18, display: "flex", alignItems: "center", gap: 12, flexWrap: "nowrap", width: "100%" }}>
            <button
              type="button"
              onClick={() => social.trim() && submitSocial(social.trim())}
              disabled={!social.trim()}
              style={{
                background: "#F97316",
                border: "none",
                color: "#ffffff",
                borderRadius: 999,
                height: 52,
                flex: 1,
                padding: "0 8px",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 8,
                fontSize: 17,
                fontWeight: 700,
                cursor: social.trim() ? "pointer" : "default",
                opacity: social.trim() ? 1 : 0.45,
                minWidth: 0,
                whiteSpace: "nowrap",
              }}
            >
              Continue
              <HugeiconsIcon icon={ArrowRight01Icon} size={20} strokeWidth={2} />
            </button>
            <button
              type="button"
              onClick={() => submitSocial(null)}
              style={{
                background: "#ffffff",
                border: "none",
                color: "#1d2b1a",
                borderRadius: 999,
                height: 52,
                flex: 1,
                padding: "0 8px",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 8,
                fontSize: 15,
                fontWeight: 700,
                cursor: "pointer",
                minWidth: 0,
                whiteSpace: "nowrap",
              }}
            >
              Skip
              <HugeiconsIcon icon={SkipForwardIcon} size={18} strokeWidth={2} />
            </button>
          </div>
          </div>
        </>
      ) : step.kind === "detail" ? (
        <>
          <h2 className="gq-title" style={{ fontFamily: DISPLAY, fontSize: "clamp(34px, 6vw, 58px)", lineHeight: 1.05, margin: "0 0 26px", fontWeight: 500 }}>
            {step.q.text}
          </h2>
          {optionGrid(step.q.options, (v) => chooseDetail(step.q.id, v))}
          {skipButton(() => chooseDetail(step.q.id, null), "Skip this question")}
        </>
      ) : (
        <>
          <h2 className="gq-title" style={{ fontFamily: DISPLAY, fontSize: "clamp(34px, 6vw, 58px)", lineHeight: 1.05, margin: "0 0 26px", fontWeight: 500 }}>
            What's your budget?
          </h2>
          {showCustomPrice ? (
            <div
              className="gq-custom"
              style={{
                maxWidth: 420,
                margin: "0 auto",
                background: "oklch(0.965 0.022 88)",
                color: "#1d2b1a",
                borderRadius: 22,
                padding: "26px 20px 22px",
                boxShadow: "0 14px 34px rgb(0 0 0 / .4)",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 14,
              }}
            >
              <Pencil size={48} strokeWidth={1.6} aria-hidden="true" />
              <label htmlFor="custom-budget" style={{ fontSize: 15, fontWeight: 700 }}>
                Enter the price for the gift
              </label>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  background: "#ffffff",
                  borderRadius: 12,
                  padding: "10px 16px",
                  boxShadow: "0 4px 18px rgb(0 0 0 / .2)",
                }}
              >
                <span style={{ fontSize: 22, fontWeight: 800 }}>$</span>
                <input
                  id="custom-budget"
                  type="text"
                  inputMode="decimal"
                  autoFocus
                  value={customPrice}
                  onChange={(e) => setCustomPrice(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && priceValue) chooseBudget(`$${priceValue}`);
                  }}
                  placeholder="75"
                  style={{
                    width: 120,
                    border: "none",
                    outline: "none",
                    background: "transparent",
                    color: "#1d2b1a",
                    fontSize: 22,
                    fontWeight: 800,
                    padding: "0 0 0 6px",
                  }}
                />
              </div>
              <button
                type="button"
                disabled={!priceValue}
                onClick={() => chooseBudget(`$${priceValue}`)}
                style={{
                  background: "#ce7f20",
                  border: "none",
                  color: "#1d2b1a",
                  borderRadius: 999,
                  padding: "14px 36px",
                  fontSize: 16,
                  fontWeight: 700,
                  cursor: priceValue ? "pointer" : "default",
                  opacity: priceValue ? 1 : 0.45,
                  boxShadow: "0 4px 18px rgb(0 0 0 / .3)",
                }}
              >
                Continue
              </button>
              <button
                type="button"
                onClick={() => {
                  playClick();
                  setShowCustomPrice(false);
                }}
                style={{
                  background: "transparent",
                  border: "none",
                  color: "oklch(0.45 0.05 160)",
                  fontSize: 15,
                  textDecoration: "underline",
                  textUnderlineOffset: 4,
                  cursor: "pointer",
                }}
              >
                Back to options
              </button>
            </div>
          ) : (
            optionGrid([...BUDGET_OPTIONS, CUSTOM_BUDGET], (v) => {
              if (v === CUSTOM_BUDGET) {
                playClick();
                setShowCustomPrice(true);
                return;
              }
              chooseBudget(v);
            })
          )}
          {!showCustomPrice ? skipButton(() => chooseBudget(null), "Skip this question") : null}
        </>
      )}
      </div>
    </div>
  );
}
