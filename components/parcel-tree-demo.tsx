"use client";

import * as React from "react";
import { ParcelTreeHero } from "@/components/ui/parcel-tree-hero";
import { GiftQuiz } from "@/components/gift-quiz";
import { playClick } from "@/lib/sound";
import type { Parcel, ParcelOrnament } from "@/components/ui/parcel-tree-hero";

const PARCELS: Parcel[] = [
  {
    id: "s1-dh-noir",
    lid: "https://cdn.21st.dev/assets/mirror/7d/7d97b2206c5b4f24424fe837181c52783e2c7a2d118a38262d215bdd0c566c42.webp",
    inside: "https://cdn.21st.dev/assets/mirror/db/db495f7b3be3c96d4d9864117cfe5baab4f84f5508e9a1cc2f3bf3ac7be990e8.webp",
    brand: "DHxWHY",
    name: "Noir Amber Candle",
    price: "$48",
    description: "Hand-poured amber and cedar candle in smoked glass, boxed with a book of matches.",
  },
  {
    id: "s2-ms-ivory",
    lid: "https://cdn.21st.dev/assets/mirror/77/775c519c0910dab9d248516acd2a828838dfcf5e9ead9e80b0074b32e45112fb.webp",
    inside: "https://cdn.21st.dev/assets/mirror/00/00ad2e19994a1e09d038971d0514bdbd3aa5629b243d374632da547f3c610b89.webp",
    brand: "Maestiq",
    name: "Lumiere Eau de Parfum",
    price: "$126",
    description: "A faceted crystal flacon of warm vanilla, neroli and white musk. 50 ml.",
  },
  {
    id: "s4-dh-crimson",
    lid: "https://cdn.21st.dev/assets/mirror/fe/feda6d535d2871ae54c894362579aae37f67d9240d42a99a1227d10610dc1630.webp",
    inside: "https://cdn.21st.dev/assets/mirror/29/294b570445b823756c9166c4c52c51c015e3073ac33852d0848b8080fc3ee18f.webp",
    brand: "DHxWHY",
    name: "Saddle Leather Card Set",
    price: "$92",
    description: "Full-grain card wallet and key fob, cut and stitched by hand.",
  },
  {
    id: "m1-ms-burgundy",
    lid: "https://cdn.21st.dev/assets/mirror/cf/cf518a8292a1e0edbabe9db909a5a2cec4ec6a0c5bccbda4465aeff4e35acb9c.webp",
    inside: "https://cdn.21st.dev/assets/mirror/32/328d144dafdd3241954b42948391702cf7e58a6ffdec5d292aec5624d522ad6d.webp",
    brand: "Maestiq",
    name: "Silk Twill Scarf",
    price: "$180",
    description: "Hand-rolled silk twill in burgundy and gold, 90 by 90 centimetres.",
  },
  {
    id: "m2-cc-stripe",
    lid: "https://cdn.21st.dev/assets/mirror/0e/0eeb50cb5beec1a5ba2c356d69499bcddc532cb681f777c4aa5ebaa753ee9001.webp",
    inside: "https://cdn.21st.dev/assets/mirror/a5/a5106d18c60d6e37d3be9e8aa2257f80fa1eac51e1949a85a1eabafdf2001ed7.webp",
    brand: "CCgather",
    name: "Twelve Truffle Assortment",
    price: "$42",
    description: "Twelve small-batch truffles, from dark cocoa to gold-flecked caramel.",
  },
  {
    id: "m3-dh-kraft",
    lid: "https://cdn.21st.dev/assets/mirror/aa/aac75c74390e71f6e09e510c40683555a4b4cc57119d8719adb65a379763d318.webp",
    inside: "https://cdn.21st.dev/assets/mirror/d2/d27afb8431fffee10f3784da48d27145c5c04a14d08657a377c9d74f0b49ad38.webp",
    brand: "DHxWHY",
    name: "Studio Wireless Headphones",
    price: "$249",
    description: "Matte black over-ear headphones with 40 hours of battery life.",
  },
  {
    id: "m4-ms-white",
    lid: "https://cdn.21st.dev/assets/mirror/d8/d8011426784af844040441e4d7fef785262a778aaa00e81ab9fb6362ed42bf2b.webp",
    inside: "https://cdn.21st.dev/assets/mirror/6f/6f0844f9d0399cc4aa6e3522d99c43553bb8ab2f3c176da0a183f144005f8af8.webp",
    brand: "Maestiq",
    name: "Winter Spa Trio",
    price: "$64",
    description: "Hand cream, a milled soap bar and a travel candle in white tea.",
  },
  {
    id: "l1-cc-red",
    lid: "https://cdn.21st.dev/assets/mirror/01/016702ed29f5886d4d3ce411162a0fca488ddf67bf2b4d0823137a623f48bfff.webp",
    inside: "https://cdn.21st.dev/assets/mirror/29/29ec70288ef371cfea126cdaa6ed962279ed3e225e4cc70744a32515eeace595.webp",
    brand: "CCgather",
    name: "Holiday 65 Keyboard",
    price: "$139",
    description: "Compact mechanical keyboard in cream and red, tuned for a soft, deep sound.",
  },
  {
    id: "l2-dh-ivory",
    lid: "https://cdn.21st.dev/assets/mirror/7d/7d6285cccf18d67f893cca73dd869ffa9dcf7efe8c07d9024231fd74e518e162.webp",
    inside: "https://cdn.21st.dev/assets/mirror/f1/f127ab006fe92e12bdd4dc84c5df8b82d9f5717ebd5a1e849136ca7eca2980c0.webp",
    brand: "DHxWHY",
    name: "Writer's Pen and Notebook",
    price: "$118",
    description: "Lacquered fountain pen with a leather-bound notebook, 160 pages.",
  },
  {
    id: "l3-ms-kraft",
    lid: "https://cdn.21st.dev/assets/mirror/4e/4efc23fa0ff3bd42edd0b558fc0db8e1b58c683057a3b318816c5da6bd044b55.webp",
    inside: "https://cdn.21st.dev/assets/mirror/4d/4d9c6b22044f4a80df482e8e52a408bfe6eefb494f44752f06606e31560b4d42.webp",
    brand: "Maestiq",
    name: "Reserve Red, 2021",
    price: "$58",
    description: "A velvety reserve red with notes of dark cherry, laid in wood wool.",
  },
  {
    id: "l4-cc-black",
    lid: "https://cdn.21st.dev/assets/mirror/bd/bdab1f56db76791407a9b4ffef442ffa341a52372665a8875a24f10400de1dce.webp",
    inside: "https://cdn.21st.dev/assets/mirror/be/be6a1e4d64bc654367af645f4468e238a910a725e263855ab19290352c8bce13.webp",
    brand: "CCgather",
    name: "Midnight Field Watch",
    price: "$210",
    description: "Steel field watch with a black dial and a hand-finished leather strap.",
  },
];

const ORNAMENTS: ParcelOrnament[] = [
  { src: "https://cdn.21st.dev/assets/mirror/be/be426248ebd2d18cb36b3250ded3c565dab95de5e70fd5d2410b94e05559671d.webp", x: 1012, y: 1118, width: 250, rotate: -24 },
  { src: "https://cdn.21st.dev/assets/mirror/74/74291ae2bd4cd56ea84798a945a0ec08d719cb9250dfb403c5cf79aefd846bcd.webp", x: 1668, y: 486, width: 230, rotate: 38 },
  { src: "https://cdn.21st.dev/assets/mirror/68/68d110952e4397da5f515f4e719da3741e0c856efa83b0423fa94c585d3267ec.webp", x: 742, y: 548, width: 86, rotate: -18 },
  { src: "https://cdn.21st.dev/assets/mirror/ec/ecdce10d1649992c9d5c3d459e7589dfb804bdca03d131ede11b2a8c13e1f702.webp", x: 1702, y: 912, width: 84, rotate: 24 },
  { src: "https://cdn.21st.dev/assets/mirror/5b/5bf45fb6e2f69abdc873a4785a3ccb739c1e3acdf98b8f9315361879d9a0f3ab.webp", x: 668, y: 968, width: 112, rotate: 12 },
];

const FLOOR = "https://cdn.21st.dev/assets/mirror/53/53e961caf5f8c0b75d95c3a76e72d2737fc84fa21ec96944fd5e559856d6c248.webp";
const STAR = "https://cdn.21st.dev/assets/mirror/6e/6e95a141d3d2d80e1c049b7008cc8727cd1e7a3a7a1949359cd0be1c8ca1bfeb.webp";
const TOUR = ["s2-ms-ivory", "l1-cc-red", "m1-ms-burgundy", "l4-cc-black", "m3-dh-kraft"];
const SERIF_FONT = "data:font/woff2;base64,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";

const DEMO_STYLE = `
@font-face{font-family:"PTH Serif";font-style:italic;font-weight:500;font-display:block;src:url(${SERIF_FONT}) format("woff2")}
.pth-demo [data-pth-serif]{font-family:"PTH Serif","Playfair Display",Georgia,"Times New Roman",serif;font-style:italic;font-weight:500}
.pth-demo-cta{display:inline-flex;align-items:center;gap:.6em;height:2.9em;padding:0 1.45em;border-radius:999px;font-weight:600;letter-spacing:.01em;text-decoration:none;
color:oklch(0.27 0.05 160);background:linear-gradient(180deg,oklch(0.975 0.02 88),oklch(0.92 0.04 84));
box-shadow:0 1px 0 rgb(255 255 255 / .8) inset,0 14px 26px -12px rgb(0 0 0 / .7);transition:transform .25s cubic-bezier(.2,.8,.2,1),box-shadow .25s}
@media (hover:hover){.pth-demo-cta:hover{transform:translateY(-2px);box-shadow:0 1px 0 rgb(255 255 255 / .8) inset,0 20px 30px -12px rgb(0 0 0 / .75)}}
.pth-demo-cta:focus-visible{outline:2px solid oklch(0.93 0.07 88);outline-offset:3px}
.pth-quiz-in{animation:pth-quiz-in .7s ease 1.5s both}
@keyframes pth-quiz-in{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
`;

export default function Demo({ autoplay = true }: { autoplay?: boolean }) {
  const [openId, setOpenId] = React.useState(null as string | null);
  const [touring, setTouring] = React.useState(autoplay);
  const [cleared, setCleared] = React.useState(false);

  React.useEffect(() => {
    if (!touring) return;
    let step = 0;
    let timer = 0;
    const open = () => {
      setOpenId(TOUR[step % TOUR.length] ?? null);
      step += 1;
      timer = window.setTimeout(close, 3000);
    };
    const close = () => {
      setOpenId(null);
      timer = window.setTimeout(open, 1500);
    };
    timer = window.setTimeout(open, 3100);
    return () => window.clearTimeout(timer);
  }, [touring]);

  const stopTour = React.useCallback(() => setTouring(false), []);

  return (
    <div className="pth-demo w-full" style={{ position: "relative" }} onPointerDownCapture={stopTour} onKeyDownCapture={stopTour}>
      <style>{DEMO_STYLE}</style>
      <ParcelTreeHero
        parcels={PARCELS}
        ornaments={ORNAMENTS}
        floor={FLOOR}
        star={STAR}
        openId={openId}
        onOpenChange={setOpenId}
        cleared={cleared}
        eyebrow={undefined}
        title="Let find the perfect gift for your loved ones."
        action={
          <a className="pth-demo-cta" href="#gifts" style={{ fontSize: "clamp(22px, 2.3vw, 30px)", padding: "20px 44px" }} onClick={(event) => { event.preventDefault(); playClick(); setCleared(true); }}>
            Find Gifts
          </a>
        }
        note={undefined}
      />
      {cleared ? (
        <div
          className="pth-quiz-in"
          style={{
            position: "absolute",
            inset: 0,
            zIndex: 50,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "24px 0",
            pointerEvents: "auto",
          }}
        >
          <GiftQuiz />
        </div>
      ) : null}
    </div>
  );
}
