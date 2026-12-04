"use client";

import * as React from "react";

export type Parcel = {
  id: string;
  lid: string;
  inside?: string;
  brand?: string;
  name: string;
  price?: string;
  description?: string;
  href?: string;
  actionLabel?: string;
};

export type ParcelOrnament = {
  src: string;
  x: number;
  y: number;
  width: number;
  rotate?: number;
};

export type ParcelTreeHeroProps = Omit<React.ComponentProps<"section">, "title"> & {
  parcels: Parcel[];
  floor?: string;
  star?: string;
  ornaments?: ParcelOrnament[];
  eyebrow?: React.ReactNode;
  title?: React.ReactNode;
  note?: React.ReactNode;
  action?: React.ReactNode;
  openId?: string | null;
  defaultOpenId?: string | null;
  onOpenChange?: (id: string | null) => void;
  onParcelAction?: (parcel: Parcel) => void;
  entrance?: boolean;
};

const VIEW_X = 1200;
const VIEW_Y = 596;
const TREE_TOP = 150;
const TREE_HALF = 330;
const TREE_HEIGHT = 750;
const LIGHT_X = 0.5;
const LIGHT_Y = 0.866;

const LAYOUT: number[][] = [
  [7,  940,  1359,  346,  254,  -92.1,  0],
  [4,  -126,  415,  370,  274,  5.6,  0],
  [3,  33,  1155,  320,  317,  11.6,  0],
  [9,  -247,  191,  512,  242,  -3.7,  0],
  [1,  2113,  460,  274,  275,  -68.6,  0],
  [4,  1205,  11,  346,  257,  7.2,  0],
  [11,  1839,  -249,  420,  172,  8.3,  0],
  [0,  322,  -201,  320,  319,  1.6,  0],
  [0,  1494,  1367,  280,  279,  69.6,  0],
  [6,  2419,  851,  363,  266,  2.6,  0],
  [0,  1026,  51,  320,  319,  -70.9,  0],
  [3,  566,  1111,  300,  298,  -5.0,  0],
  [11,  1783,  921,  448,  184,  2.6,  0],
  [0,  -245,  20,  250,  249,  -9.5,  0],
  [9,  2021,  27,  448,  212,  1.3,  0],
  [10,  885,  386,  420,  202,  106.1,  0],
  [2,  199,  871,  262,  261,  17.9,  0],
  [11,  453,  927,  512,  210,  0.7,  0],
  [7,  -288,  1393,  330,  242,  -105.2,  0],
  [1,  1617,  -225,  279,  280,  -91.5,  0],
  [9,  -125,  896,  480,  227,  -3.5,  0],
  [3,  2121,  -202,  262,  260,  -7.1,  0],
  [1,  154,  1455,  274,  275,  68.5,  0],
  [0,  1120,  -256,  320,  319,  72.8,  0],
  [9,  2539,  474,  512,  242,  2.4,  0],
  [6,  761,  3,  396,  290,  -15.2,  0],
  [2,  1486,  7,  262,  261,  -92.7,  0],
  [3,  -88,  639,  300,  298,  88.3,  0],
  [6,  1768,  470,  370,  271,  -4.8,  0],
  [11,  1819,  1500,  480,  197,  16.2,  0],
  [8,  2101,  240,  448,  193,  16.2,  0],
  [11,  151,  965,  480,  197,  -73.5,  0],
  [9,  446,  1353,  512,  242,  -95.2,  0],
  [2,  1532,  408,  262,  261,  -105.2,  0],
  [3,  1650,  188,  262,  260,  9.2,  0],
  [4,  1783,  269,  363,  270,  -17.0,  0],
  [1,  679,  932,  261,  262,  -18.6,  0],
  [1,  133,  691,  299,  300,  13.8,  0],
  [6,  -227,  1098,  346,  254,  18.7,  0],
  [2,  2390,  226,  320,  319,  -7.0,  0],
  [10,  741,  1431,  400,  192,  -18.6,  0],
  [5,  339,  1131,  396,  292,  -72.4,  0],
  [11,  1895,  244,  480,  197,  17.4,  0],
  [6,  1798,  996,  363,  266,  -9.8,  0],
  [8,  2520,  -27,  448,  193,  95.5,  0],
  [0,  2128,  1136,  280,  279,  85.5,  0],
  [4,  2191,  113,  396,  294,  -110.7,  0],
  [6,  2600,  217,  396,  290,  -109.3,  0],
  [8,  2602,  722,  400,  172,  90.5,  0],
  [2,  397,  21,  280,  279,  -109.7,  0],
  [1,  852,  219,  299,  300,  -15.9,  0],
  [6,  -211,  -214,  346,  254,  84.3,  0],
  [1,  27,  228,  319,  320,  9.7,  0],
  [10,  530,  -232,  512,  246,  -98.3,  0],
  [10,  2633,  1024,  480,  230,  98.6,  0],
  [0,  660,  1350,  280,  279,  16.3,  0],
  [11,  2638,  -205,  480,  197,  106.8,  0],
  [0,  1723,  25,  280,  279,  98.3,  0],
  [1,  1218,  1369,  299,  300,  11.4,  0],
  [3,  1409,  -241,  300,  298,  5.0,  0],
  [0,  -68,  1360,  320,  319,  -93.4,  0],
  [3,  675,  -24,  280,  278,  -0.5,  0],
  [11,  2529,  882,  480,  197,  -92.2,  0],
  [9,  862,  -220,  480,  227,  17.8,  0],
  [2,  2043,  893,  262,  261,  105.1,  0],
  [7,  182,  -30,  422,  310,  87.4,  0],
  [7,  534,  647,  422,  310,  93.4,  0],
  [10,  1972,  476,  448,  215,  109.4,  0],
  [11,  2238,  435,  512,  210,  19.8,  0],
  [0,  45,  659,  280,  279,  109.8,  0],
  [10,  -232,  700,  512,  246,  71.6,  0],
  [6,  730,  476,  396,  290,  70.5,  0],
  [7,  1883,  693,  422,  310,  1.6,  0],
  [0,  2299,  -18,  280,  279,  -74.1,  0],
  [9,  1490,  213,  440,  208,  15.5,  0],
  [6,  149,  477,  396,  290,  72.7,  0],
  [11,  1315,  209,  400,  164,  -113.7,  1],
  [1,  1487,  479,  249,  250,  -113.2,  1],
  [4,  1595,  742,  330,  245,  -114.1,  1],
  [7,  1048,  187,  330,  242,  114.0,  1],
  [8,  939,  529,  400,  172,  113.4,  1],
  [2,  773,  802,  250,  249,  114.3,  1],
  [6,  973,  1021,  330,  242,  0.0,  1],
  [9,  1462,  994,  400,  189,  0.0,  1],
  [10,  1350,  -247,  420,  202,  98.5,  0],
  [4,  797,  1071,  363,  270,  111.2,  0],
  [11,  2372,  1468,  480,  197,  -76.1,  0],
  [4,  2366,  700,  370,  274,  9.0,  0],
  [4,  2025,  1370,  396,  294,  20.7,  0],
  [8,  157,  1378,  420,  181,  13.4,  0],
  [11,  1106,  1178,  420,  172,  7.2,  0],
  [3,  2559,  1360,  280,  278,  -2.9,  0],
  [6,  1347,  1426,  363,  266,  73.2,  0],
  [8,  290,  649,  512,  220,  -97.6,  0],
  [7,  2420,  -253,  370,  271,  14.7,  0],
  [5,  1103,  1299,  396,  292,  87.9,  0],
  [5,  2258,  1371,  370,  272,  20.8,  0],
  [10,  -66,  -29,  480,  230,  -108.2,  0],
  [3,  412,  463,  280,  278,  18.8,  0],
  [8,  1346,  1157,  480,  206,  -17.5,  0],
  [6,  1880,  -66,  396,  290,  14.8,  0],
  [1,  2268,  912,  319,  320,  -17.9,  0],
  [10,  1733,  1357,  480,  230,  -16.0,  0],
  [3,  1888,  1140,  280,  278,  8.3,  0],
  [5,  2135,  666,  370,  272,  -18.3,  0],
  [11,  266,  233,  512,  210,  70.8,  0],
  [1,  1635,  1135,  279,  280,  110.9,  0],
  [2,  2383,  1121,  262,  261,  -12.8,  0],
  [0,  1671,  656,  280,  279,  83.7,  0],
  [4,  554,  208,  422,  314,  -3.5,  0],
  [3,  64,  -200,  280,  278,  71.0,  0],
  [3,  1214,  1146,  250,  248,  -2.2,  1],
];

const STYLE = `
.pth-root{--pth-ease:cubic-bezier(.2,.8,.2,1);--pth-out:cubic-bezier(.16,1,.3,1)}
.pth-scene{position:absolute;left:0;top:0;width:0;height:0;transform-origin:0 0}
.pth-box{position:absolute;transform:rotate(var(--r));translate:calc(var(--px,0) * var(--k) * 1px) calc(var(--py,0) * var(--k) * 1px);transition:translate .7s var(--pth-out)}
.pth-in .pth-box{animation:pth-in 1.2s var(--pth-out) both;animation-delay:var(--d)}
@keyframes pth-in{from{transform:translate(var(--dx),var(--dy)) rotate(calc(var(--r) + var(--dr)));opacity:0}16%{opacity:1}to{transform:rotate(var(--r));opacity:1}}
.pth-face{display:block;width:100%;height:100%;padding:0;margin:0;border:0;border-radius:3px;background:none;overflow:hidden;cursor:pointer;outline:none;
box-shadow:calc(var(--sx) * 2px) calc(var(--sy) * 2px) 4px rgb(0 0 0 / .38),calc(var(--sx) * 13px) calc(var(--sy) * 13px) 24px -3px rgb(0 0 0 / .58);
transition:transform .26s var(--pth-ease),box-shadow .26s var(--pth-ease),filter .26s var(--pth-ease)}
.pth-face:hover,.pth-face:focus-visible{transform:scale(1.04);filter:brightness(1.06);
box-shadow:calc(var(--sx) * 3px) calc(var(--sy) * 3px) 6px rgb(0 0 0 / .34),calc(var(--sx) * 30px) calc(var(--sy) * 30px) 46px -6px rgb(0 0 0 / .62)}
.pth-face:focus-visible{outline:2px solid oklch(0.93 0.07 88);outline-offset:3px}
.pth-face img,.pth-float img{display:block;width:100%;height:100%;object-fit:cover;pointer-events:none;user-select:none;-webkit-user-drag:none}
.pth-face::after{content:"";position:absolute;inset:0;border-radius:inherit;box-shadow:inset 0 0 0 1px rgb(255 255 255 / .06),inset 0 1px 0 rgb(255 255 255 / .14);pointer-events:none}
.pth-prop{position:absolute;max-width:none;height:auto;pointer-events:none;user-select:none;filter:drop-shadow(3px 6px 5px rgb(0 0 0 / .5));translate:calc(var(--px,0) * 9px) calc(var(--py,0) * 9px);transition:translate .7s var(--pth-out)}
.pth-in .pth-prop{animation:pth-fade .9s var(--pth-out) both;animation-delay:1.55s}
@keyframes pth-fade{from{opacity:0;scale:.86}to{opacity:1;scale:1}}
.pth-star{position:absolute;pointer-events:none;translate:calc(var(--px,0) * 9px) calc(var(--py,0) * 9px);transition:translate .7s var(--pth-out)}
.pth-star img{display:block;width:100%;height:auto;filter:drop-shadow(2px 5px 5px rgb(0 0 0 / .55))}
.pth-star::before{content:"";position:absolute;left:50%;top:50%;width:340%;height:340%;translate:-50% -50%;border-radius:50%;
background:radial-gradient(closest-side,rgb(255 214 138 / .42),rgb(255 196 110 / .13) 42%,transparent 70%);will-change:transform,opacity;animation:pth-glow 4.6s ease-in-out infinite}
@keyframes pth-glow{0%,100%{opacity:.62;transform:scale(.94)}50%{opacity:1;transform:scale(1.06)}}
.pth-in .pth-star{animation:pth-star 1.1s var(--pth-out) both;animation-delay:1.9s}
@keyframes pth-star{from{opacity:0;scale:.3;rotate:-50deg}to{opacity:1;scale:1;rotate:0deg}}
.pth-copy{position:absolute;display:flex;flex-direction:column;align-items:center;text-align:center;pointer-events:none}
.pth-copy > *{pointer-events:auto}
.pth-in .pth-copy{animation:pth-copy 1.1s var(--pth-out) backwards;animation-delay:1.7s}
@keyframes pth-copy{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
.pth-sweep{position:absolute;top:-30%;bottom:-30%;left:0;width:34%;pointer-events:none;opacity:.085;will-change:transform;
background:linear-gradient(90deg,transparent,rgb(255 238 208) 50%,transparent);animation:pth-sweep 11s linear infinite}
@keyframes pth-sweep{0%{transform:translateX(-130%) skewX(-18deg)}46%,100%{transform:translateX(430%) skewX(-18deg)}}
.pth-dim{position:absolute;inset:0;background:rgb(5 12 9 / .66);opacity:0;transition:opacity .5s var(--pth-ease)}
.pth-dim[data-on="1"]{opacity:1}
.pth-float{position:absolute;left:0;top:0;transition:transform .8s var(--pth-out);will-change:transform}
.pth-float .pth-tray,.pth-float .pth-lid{position:absolute;inset:0;border-radius:4px;overflow:hidden}
.pth-float .pth-tray{box-shadow:0 3px 8px rgb(0 0 0 / .4),0 34px 70px -10px rgb(0 0 0 / .7)}
.pth-float .pth-lid{box-shadow:0 2px 6px rgb(0 0 0 / .35),0 18px 34px -8px rgb(0 0 0 / .55);transition:transform .72s var(--pth-out)}
.pth-float[data-phase="2"] .pth-lid{transform:translate(var(--lx),var(--ly)) rotate(var(--lr))}
.pth-card{position:absolute;opacity:0;transform:translateY(12px);transition:opacity .34s var(--pth-ease),transform .5s var(--pth-out);pointer-events:none}
.pth-card[data-on="1"]{opacity:1;transform:none;pointer-events:auto;transition-delay:.24s}
@media (prefers-reduced-motion:reduce){
.pth-root *,.pth-root *::before,.pth-root *::after{animation:none !important;transition:none !important}
}
`;

function hash(n: number) {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
}

function useControllable(value: string | null | undefined, fallback: string | null, onChange?: (id: string | null) => void) {
  const [inner, setInner] = React.useState(fallback);
  const controlled = value !== undefined;
  const current = controlled ? value : inner;
  const set = React.useCallback(
    (next: string | null) => {
      if (!controlled) setInner(next);
      if (onChange) onChange(next);
    },
    [controlled, onChange],
  );
  return [current, set] as const;
}

export function ParcelTreeHero({
  parcels,
  floor,
  star,
  ornaments,
  eyebrow,
  title,
  note,
  action,
  openId,
  defaultOpenId = null,
  onOpenChange,
  onParcelAction,
  entrance = true,
  className,
  style,
  ref,
  ...rest
}: ParcelTreeHeroProps) {
  const rootRef = React.useRef(null as HTMLElement | null);
  const closeRef = React.useRef(null as HTMLButtonElement | null);
  const lastIndex = React.useRef(-1);
  const timers = React.useRef([] as number[]);
  const [size, setSize] = React.useState({ w: 0, h: 0 });
  const [current, setCurrent] = useControllable(openId, defaultOpenId, onOpenChange);
  const [shown, setShown] = React.useState(null as number | null);
  const [phase, setPhase] = React.useState(0 as number);
  const dialogId = React.useId();

  const setRefs = React.useCallback(
    (node: HTMLElement | null) => {
      rootRef.current = node;
      if (typeof ref === "function") ref(node);
      else if (ref) ref.current = node;
    },
    [ref],
  );

  React.useLayoutEffect(() => {
    const node = rootRef.current;
    if (!node) return;
    const measure = () => setSize({ w: node.clientWidth, h: node.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const scale = size.w > 0 ? Math.max(Math.min(size.h / 1120, size.w / 760), size.w / 2900, size.h / 1760) : 0;
  const halfW = scale > 0 ? size.w / (2 * scale) : 0;
  const halfH = scale > 0 ? size.h / (2 * scale) : 0;

  const boxes = React.useMemo(() => {
    const count = Math.max(parcels.length, 1);
    return LAYOUT.map((row, index) => {
      const slot = row[0] ?? 0;
      const x = row[1] ?? 0;
      const y = row[2] ?? 0;
      const w = row[3] ?? 0;
      const h = row[4] ?? 0;
      const r = row[5] ?? 0;
      const edge = row[6] === 1;
      const rad = (r * Math.PI) / 180;
      const dx = x - VIEW_X;
      const dy = y - VIEW_Y;
      const dist = Math.hypot(dx, dy) || 1;
      const fly = 520 + hash(index) * 420;
      return {
        index,
        parcel: parcels[slot % count],
        x,
        y,
        w,
        h,
        r,
        edge,
        dist,
        reach: Math.hypot(w, h) / 2,
        sx: LIGHT_X * Math.cos(rad) + LIGHT_Y * Math.sin(rad),
        sy: -LIGHT_X * Math.sin(rad) + LIGHT_Y * Math.cos(rad),
        fx: (dx / dist) * fly,
        fy: (dy / dist) * fly,
        fr: (hash(index + 50) - 0.5) * 46,
        depth: edge ? 4 : 2 + hash(index + 9) * 5,
      };
    });
  }, [parcels]);

  const visible = React.useMemo(
    () => boxes.filter((box) => Math.abs(box.x - VIEW_X) - box.reach < halfW + 30 && Math.abs(box.y - VIEW_Y) - box.reach < halfH + 30),
    [boxes, halfW, halfH],
  );

  const delays = React.useMemo(() => {
    const order = visible
      .filter((box) => !box.edge)
      .slice()
      .sort((a, b) => b.dist - a.dist);
    const map = new Map();
    order.forEach((box, rank) => map.set(box.index, 60 + (rank / Math.max(order.length, 1)) * 760));
    visible.filter((box) => box.edge).forEach((box, rank) => map.set(box.index, 900 + rank * 62));
    return map;
  }, [visible]);

  const resolve = React.useCallback(
    (id: string | null) => {
      if (id === null) return null;
      const last = boxes[lastIndex.current];
      if (last && last.parcel && last.parcel.id === id) return last.index;
      const pool = visible.filter((box) => box.parcel && box.parcel.id === id);
      const pick = pool.find((box) => box.edge) ?? pool[pool.length - 1];
      return pick ? pick.index : null;
    },
    [boxes, visible],
  );

  const clearTimers = React.useCallback(() => {
    timers.current.forEach((timer) => window.clearTimeout(timer));
    timers.current = [];
  }, []);

  const target = size.w > 0 ? resolve(current ?? null) : null;

  React.useEffect(() => {
    const reduced = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    clearTimers();
    if (target !== null && shown === null) {
      setShown(target);
      setPhase(0);
      if (reduced) {
        setPhase(2);
        return;
      }
      timers.current.push(window.setTimeout(() => setPhase(1), 30));
      timers.current.push(window.setTimeout(() => setPhase(2), 620));
      return;
    }
    if (target !== null && shown !== null && target !== shown) {
      setShown(target);
      setPhase(reduced ? 2 : 1);
      if (!reduced) timers.current.push(window.setTimeout(() => setPhase(2), 420));
      return;
    }
    if (target === null && shown !== null) {
      if (reduced) {
        setShown(null);
        setPhase(0);
        return;
      }
      setPhase(1);
      timers.current.push(window.setTimeout(() => setPhase(0), 460));
      timers.current.push(window.setTimeout(() => setShown(null), 1240));
    }
  }, [target]);

  React.useEffect(() => clearTimers, [clearTimers]);

  React.useEffect(() => {
    if (shown === null) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        setCurrent(null);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [shown, setCurrent]);

  React.useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    if (phase === 2 && target !== null && closeRef.current && root.contains(document.activeElement)) {
      closeRef.current.focus({ preventScroll: true });
    }
    if (shown === null && lastIndex.current >= 0 && root.contains(document.activeElement)) {
      const back = root.querySelector(`[data-pth-box="${lastIndex.current}"]`);
      if (back instanceof HTMLElement && document.activeElement === document.body) back.focus({ preventScroll: true });
    }
  }, [phase, target, shown]);

  const onMove = React.useCallback((event: React.PointerEvent) => {
    const root = rootRef.current;
    if (!root || event.pointerType === "touch") return;
    const rect = root.getBoundingClientRect();
    root.style.setProperty("--px", ((event.clientX - rect.left) / rect.width - 0.5).toFixed(3));
    root.style.setProperty("--py", ((event.clientY - rect.top) / rect.height - 0.5).toFixed(3));
  }, []);

  const onLeave = React.useCallback(() => {
    const root = rootRef.current;
    if (!root) return;
    root.style.setProperty("--px", "0");
    root.style.setProperty("--py", "0");
  }, []);

  const active = shown !== null ? boxes[shown] : undefined;
  const wide = size.w >= 760;
  let float = null as React.ReactNode;
  if (active && active.parcel && scale > 0) {
    const parcel = active.parcel;
    const aspect = active.w / active.h;
    const cardW = wide ? Math.min(340, size.w * 0.3) : Math.min(size.w - 32, 360);
    const gap = wide ? Math.max(28, size.w * 0.035) : 14;
    const long = aspect > 1.6;
    const lidUp = long || !wide;
    const slideX = lidUp ? -0.07 : -0.72;
    const slideY = lidUp ? (long ? -0.92 : -0.66) : -0.16;
    const tw = wide
      ? Math.min(size.w * (long ? 0.36 : 0.29), size.h * 0.5 * aspect, long ? 520 : 410)
      : Math.min(size.w * (long ? 0.78 : 0.5), size.h * 0.24 * aspect);
    const th = tw / aspect;
    const tx = wide ? (size.w - (tw * (1 - slideX) + gap + cardW)) / 2 + tw * (0.5 - slideX) : size.w / 2 + tw * 0.03;
    const ty = wide ? size.h / 2 - (th * slideY) / 2 : Math.max(26 + th * (0.5 - slideY), size.h * 0.34);
    const ox = size.w / 2 + (active.x - VIEW_X) * scale;
    const oy = size.h / 2 + (active.y - VIEW_Y) * scale;
    const from = `translate(${ox}px, ${oy}px) translate(-50%, -50%) rotate(${active.r}deg) scale(${(active.w * scale) / tw})`;
    const to = `translate(${tx}px, ${ty}px) translate(-50%, -50%) rotate(0deg) scale(1)`;
    const cardStyle = wide
      ? { left: tx + tw / 2 + gap, top: ty, width: cardW, marginTop: 0, translate: "0 -50%" }
      : { left: (size.w - cardW) / 2, top: ty + th / 2 + gap, width: cardW };
    float = (
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={dialogId}
        style={{ position: "absolute", inset: 0, zIndex: 40, pointerEvents: target !== null ? "auto" : "none" }}
      >
        <div className="pth-dim" data-on={phase > 0 && target !== null ? "1" : "0"} onClick={() => setCurrent(null)} />
        <div
          className="pth-float"
          data-phase={phase}
          style={
            {
              width: tw,
              height: th,
              transform: phase === 0 ? from : to,
              "--lx": `${slideX * 100}%`,
              "--ly": `${slideY * 100}%`,
              "--lr": lidUp ? "-5deg" : "-8deg",
            } as React.CSSProperties
          }
        >
          <div className="pth-tray">
            <img src={parcel.inside ?? parcel.lid} alt="" draggable={false} />
          </div>
          <div className="pth-lid">
            <img src={parcel.lid} alt="" draggable={false} />
          </div>
        </div>
        <div className="pth-card" data-on={phase === 2 && target !== null ? "1" : "0"} style={cardStyle}>
          <div
            style={{
              position: "relative",
              borderRadius: 16,
              padding: wide ? "26px 26px 24px" : "18px 20px 18px",
              background: "linear-gradient(180deg, oklch(0.975 0.012 85), oklch(0.945 0.018 82))",
              color: "oklch(0.24 0.035 160)",
              boxShadow: "0 1px 0 rgb(255 255 255 / .7) inset, 0 30px 60px -18px rgb(0 0 0 / .6), 0 2px 6px rgb(0 0 0 / .25)",
            }}
          >
            <button
              ref={closeRef}
              type="button"
              aria-label="Close"
              onClick={() => setCurrent(null)}
              style={{
                position: "absolute",
                right: 12,
                top: 12,
                width: 30,
                height: 30,
                borderRadius: 999,
                border: "1px solid oklch(0.24 0.035 160 / .18)",
                background: "transparent",
                color: "inherit",
                cursor: "pointer",
                display: "grid",
                placeItems: "center",
              }}
            >
              <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
                <path d="M2 2l8 8M10 2l-8 8" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" fill="none" />
              </svg>
            </button>
            {parcel.brand ? (
              <div style={{ fontSize: 11, letterSpacing: "0.22em", textTransform: "uppercase", color: "oklch(0.5 0.11 28)", fontWeight: 600 }}>
                {parcel.brand}
              </div>
            ) : null}
            <div
              id={dialogId}
              data-pth-serif=""
              style={{ marginTop: 8, fontSize: wide ? 30 : 24, lineHeight: 1.08, letterSpacing: "-0.01em", paddingRight: 28 }}
            >
              {parcel.name}
            </div>
            {parcel.description ? (
              <p style={{ margin: "10px 0 0", fontSize: 13.5, lineHeight: 1.5, color: "oklch(0.24 0.035 160 / .74)" }}>{parcel.description}</p>
            ) : null}
            <div style={{ marginTop: wide ? 20 : 14, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
              {parcel.price ? (
                <div data-pth-serif="" style={{ fontSize: 22 }}>
                  {parcel.price}
                </div>
              ) : (
                <span />
              )}
              <a
                href={parcel.href ?? "#"}
                onClick={(event) => {
                  if (!parcel.href) event.preventDefault();
                  if (onParcelAction) onParcelAction(parcel);
                }}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 8,
                  height: 40,
                  padding: "0 18px",
                  borderRadius: 999,
                  background: "oklch(0.29 0.055 160)",
                  color: "oklch(0.97 0.012 85)",
                  fontSize: 13.5,
                  fontWeight: 600,
                  textDecoration: "none",
                  boxShadow: "0 8px 18px -8px oklch(0.29 0.055 160 / .9)",
                }}
              >
                {parcel.actionLabel ?? "Add to bag"}
                <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
                  <path d="M2 7h9M7.5 3.5L11 7l-3.5 3.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
                </svg>
              </a>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const treeLeft = size.w / 2 - TREE_HALF * scale;
  const treeTop = size.h / 2 + (TREE_TOP - VIEW_Y) * scale;

  return (
    <section
      ref={setRefs}
      aria-label="Holiday gift collection"
      className={["pth-root", className].filter(Boolean).join(" ")}
      onPointerMove={onMove}
      onPointerLeave={onLeave}
      style={{
        position: "relative",
        isolation: "isolate",
        width: "100%",
        height: "min(100svh, 1200px)",
        minHeight: 460,
        overflow: "clip",
        backgroundColor: "oklch(0.3 0.055 160)",
        backgroundImage: floor ? `url(${floor})` : undefined,
        backgroundSize: "max(980px, 62%) auto",
        backgroundPosition: "center",
        color: "oklch(0.96 0.02 88)",
        ...style,
      }}
      {...rest}
    >
      <style>{STYLE}</style>
      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          inset: 0,
          background:
            "radial-gradient(34% 46% at 50% 50%, rgb(255 236 200 / .1), transparent 72%), linear-gradient(oklch(0.27 0.05 160 / .5), oklch(0.27 0.05 160 / .5))",
        }}
      />
      {scale > 0 ? (
        <div className={entrance ? "pth-in" : undefined} style={{ position: "absolute", inset: 0 }}>
          <div
            className="pth-scene"
            style={{ transform: `translate(${size.w / 2}px, ${size.h / 2}px) scale(${scale}) translate(${-VIEW_X}px, ${-VIEW_Y}px)` }}
          >
            {visible.map((box) =>
              box.parcel ? (
                <div
                  key={box.index}
                  className="pth-box"
                  style={
                    {
                      left: box.x - box.w / 2,
                      top: box.y - box.h / 2,
                      width: box.w,
                      height: box.h,
                      zIndex: box.index + 1,
                      visibility: shown === box.index ? "hidden" : "visible",
                      "--r": `${box.r}deg`,
                      "--k": box.depth.toFixed(2),
                      "--dx": `${box.fx.toFixed(0)}px`,
                      "--dy": `${box.fy.toFixed(0)}px`,
                      "--dr": `${box.fr.toFixed(1)}deg`,
                      "--d": `${(delays.get(box.index) ?? 0).toFixed(0)}ms`,
                      "--sx": box.sx.toFixed(3),
                      "--sy": box.sy.toFixed(3),
                    } as React.CSSProperties
                  }
                >
                  <button
                    type="button"
                    className="pth-face"
                    data-pth-box={box.index}
                    data-parcel={box.parcel.id}
                    tabIndex={box.edge && shown === null ? 0 : -1}
                    aria-label={`Open ${box.parcel.name}${box.parcel.brand ? ` by ${box.parcel.brand}` : ""}`}
                    onClick={() => {
                      lastIndex.current = box.index;
                      setCurrent(box.parcel ? box.parcel.id : null);
                    }}
                    style={{ position: "relative" }}
                  >
                    <img src={box.parcel.lid} alt="" draggable={false} decoding="async" />
                  </button>
                </div>
              ) : null,
            )}
            {(ornaments ?? []).map((item, index) => (
              <img
                key={`${item.src}-${index}`}
                className="pth-prop"
                src={item.src}
                alt=""
                draggable={false}
                style={{ left: item.x - item.width / 2, top: item.y, width: item.width, zIndex: 400, rotate: `${item.rotate ?? 0}deg`, transform: "translateY(-50%)" }}
              />
            ))}
            {star ? (
              <div className="pth-star" style={{ left: VIEW_X - 62, top: TREE_TOP - 96, width: 124, zIndex: 410 }}>
                <img src={star} alt="" draggable={false} style={{ position: "relative", rotate: "-7deg" }} />
              </div>
            ) : null}
          </div>
          <div
            aria-hidden="true"
            style={{
              position: "absolute",
              inset: 0,
              pointerEvents: "none",
              zIndex: 20,
              mixBlendMode: "soft-light",
              background: "radial-gradient(110% 90% at 18% 6%, rgb(255 206 150 / .5), transparent 58%), radial-gradient(120% 100% at 86% 100%, rgb(20 8 30 / .55), transparent 60%)",
            }}
          />
          <div
            aria-hidden="true"
            style={{
              position: "absolute",
              inset: 0,
              pointerEvents: "none",
              zIndex: 21,
              background: "radial-gradient(75% 70% at 50% 46%, transparent 52%, rgb(10 5 3 / .46) 100%)",
            }}
          />
          <div aria-hidden="true" className="pth-sweep" style={{ zIndex: 22 }} />
          <div
            className="pth-copy"
            style={{
                left: treeLeft,
                top: treeTop,
                width: TREE_HALF * 2 * scale,
                height: TREE_HEIGHT * scale,
                zIndex: 30,
                opacity: target !== null ? 0 : 1,
                transition: "opacity .4s var(--pth-ease)",
            }}
          >
            {eyebrow ? (
              <div
                style={{
                  position: "absolute",
                  top: "34%",
                  fontSize: `clamp(8.5px, ${12.5 * scale}px, 15px)`,
                  letterSpacing: "0.3em",
                  textIndent: "0.3em",
                  textTransform: "uppercase",
                  fontWeight: 600,
                  color: "oklch(0.86 0.09 86)",
                  whiteSpace: "nowrap",
                }}
              >
                {eyebrow}
              </div>
            ) : null}
            {title ? (
              <h2
                data-pth-serif=""
                style={{
                  position: "absolute",
                  top: "41%",
                  margin: 0,
                  fontSize: `clamp(21px, ${58 * scale}px, 72px)`,
                  lineHeight: 0.98,
                  letterSpacing: "-0.015em",
                  fontWeight: 500,
                  color: "oklch(0.965 0.022 88)",
                  textShadow: "0 2px 18px rgb(0 0 0 / .35)",
                }}
              >
                {title}
              </h2>
            ) : null}
            {action ? <div style={{ position: "absolute", top: "72.5%" }}>{action}</div> : null}
            {note ? (
              <div
                style={{
                  position: "absolute",
                  top: "86.5%",
                  fontSize: `clamp(9px, ${13.5 * scale}px, 16px)`,
                  color: "oklch(0.9 0.03 100 / .72)",
                  whiteSpace: "nowrap",
                }}
              >
                {note}
              </div>
            ) : null}
          </div>
          {float}
        </div>
      ) : null}
    </section>
  );
}

export default ParcelTreeHero;
