// The drawings of the swimmers' challenges, in the same ink as the ship.
import type { CSSProperties } from "react";
import type { Fish } from "../state";
import type { SpotType } from "./common";

const INK = { stroke: "#2b2b2b", strokeWidth: 4, strokeLinejoin: "round", strokeLinecap: "round" } as const;
const THIN = { ...INK, strokeWidth: 3 } as const;

const FISH_COLOURS = ["#ffbe7a", "#f08a7b", "#ffe35c", "#9fd8b4", "#c9b3f2"] as const;

/** Three kinds of fish, drawn to the same outline box so that one cell of the shoal holds any. */
const FISH_KINDS = [
  (fill: string) => (
    <>
      <path d="M14 17 2 6v22z" fill={fill} {...THIN} />
      <ellipse cx="34" cy="17" rx="22" ry="13" fill={fill} {...THIN} />
      <path d="M27 9q5 8 0 16" fill="none" {...THIN} />
      <circle cx="46" cy="13" r="2.6" fill="#2b2b2b" />
    </>
  ),
  (fill: string) => (
    <>
      <path d="M13 17 3 9v16z" fill={fill} {...THIN} />
      <path d="M12 17q22-16 45 0-23 16-45 0z" fill={fill} {...THIN} />
      <path d="M22 17h16" fill="none" {...THIN} />
      <circle cx="47" cy="15" r="2.4" fill="#2b2b2b" />
    </>
  ),
  (fill: string) => (
    <>
      <path d="M16 17 4 8q4 9 0 18z" fill={fill} {...THIN} />
      <path d="M24 7l8-5 8 5" fill={fill} {...THIN} />
      <circle cx="35" cy="18" r="14" fill={fill} {...THIN} />
      <path d="M40 23q3 2 6 0" fill="none" {...THIN} />
      <circle cx="41" cy="14" r="2.6" fill="#2b2b2b" />
    </>
  ),
] as const;

/** Colour, kind and slant follow from where the fish is: nothing more to send, and the same on every frame. */
export function FishDrawing({ fish }: { fish: Fish }) {
  const seed = fish.x * 7 + fish.y * 3 + fish.size;
  const fill = FISH_COLOURS[seed % FISH_COLOURS.length] ?? FISH_COLOURS[0];
  const kind = FISH_KINDS[seed % FISH_KINDS.length] ?? FISH_KINDS[0];
  return (
    <svg
      viewBox="0 0 60 34"
      aria-hidden="true"
      style={{ position: "absolute", left: `${fish.x}%`, top: `${2 + fish.y * 0.95}%`, width: `${fish.size}%`, transform: `${fish.left ? "scaleX(-1) " : ""}rotate(${(seed % 5) * 3 - 6}deg)` }}
    >
      {kind(fill)}
    </svg>
  );
}

/** Weeds and pebbles along the bottom, pale enough never to pass for a fish. */
export function Seabed() {
  return (
    <svg viewBox="0 0 1776 90" preserveAspectRatio="none" aria-hidden="true" style={{ position: "absolute", left: 0, right: 0, bottom: 0, width: "100%", height: 90 }}>
      <path d="M0 90V62q220-30 440-6t440-4 440 4 456-8v42z" fill="#b9d3ec" />
      <path d="M150 74c-20-14 18-24 0-38s14-20 2-32M184 76c16-12-14-20 0-32M900 72c-18-12 16-22 0-34M1590 70c-20-14 18-24 0-38s14-18 2-28M1626 70c16-12-14-20 0-32" fill="none" stroke="#93b7d8" strokeWidth={10} strokeLinecap="round" />
    </svg>
  );
}

/** The top of the water in front of whatever floats in it. */
export function Swell({ height = 96 }: { height?: number }) {
  return (
    <svg viewBox="0 0 1776 96" preserveAspectRatio="none" aria-hidden="true" style={{ position: "absolute", left: 0, right: 0, bottom: 0, width: "100%", height }}>
      <path d="M0 96V30q74-34 148 0t148 0 148 0 148 0 148 0 148 0 148 0 148 0 148 0 148 0 148 0 148 0v66z" fill="#a9cbea" {...INK} />
    </svg>
  );
}

/** The side of the ship the ropes hang from. */
export function ShipSide() {
  return (
    <svg viewBox="0 0 1776 84" preserveAspectRatio="none" aria-hidden="true" style={{ position: "absolute", left: 0, right: 0, top: 0, width: "100%", height: 84 }}>
      <path d="M0 0h1776v58q-888 30-1776 0z" fill="#c73328" {...INK} />
      <path d="M0 22q888 26 1776 0" fill="none" stroke="#fbf8f1" strokeWidth={8} />
    </svg>
  );
}

const TWISTS = [14, 40, 66, 92, 118, 144, 170, 196] as const;

function RopeArt() {
  return (
    <>
      <path d="M30 4q10 50 0 104t0 104h28q-10-50 0-104T58 4z" fill="#e8c48a" {...INK} />
      {TWISTS.map((y) => <path key={y} d={`M33 ${y + 16}l22-14`} fill="none" stroke="#9c6f33" strokeWidth={5} strokeLinecap="round" />)}
      <path d="M32 212l-8 22M44 212v26M56 212l8 22" fill="none" {...INK} stroke="#9c6f33" />
      <path d="M24 196q20-12 40 0v18q-20 12-40 0z" fill="#c99a55" {...INK} />
    </>
  );
}

function CrateArt() {
  return (
    <>
      <path d="M8 10h144v140H8z" fill="#e8c48a" {...INK} />
      <path d="M8 56h144M8 104h144" fill="none" {...THIN} />
      <path d="M8 128 130 10h22v22L30 150H8z" fill="#d3a462" {...INK} />
      <path d="M8 10h22v140H8zM130 10h22v140h-22z" fill="#d9ad6c" {...INK} />
      {[24, 136].map((y) => [19, 141].map((x) => <circle key={`${x}:${y}`} cx={x} cy={y} r="3.5" fill="#2b2b2b" />))}
    </>
  );
}

const SPOT_ART = {
  ropes: { box: "0 0 88 244", ratio: 244 / 88, Art: RopeArt },
  crates: { box: "0 0 160 160", ratio: 1, Art: CrateArt },
} as const;

/** One rope or crate, `width` pixels wide. */
export function SpotDrawing({ type, width, style }: { type: SpotType; width: number; style?: CSSProperties }) {
  const { box, ratio, Art } = SPOT_ART[type];
  return (
    <svg viewBox={box} width={width} height={width * ratio} aria-hidden="true" style={{ flex: "none", display: "block", ...style }}>
      <Art />
    </svg>
  );
}

/** A lifebuoy, filling a square of `size`. */
export function Lifebuoy({ size }: { size: number }) {
  return (
    <svg viewBox="0 0 120 120" width={size} height={size} aria-hidden="true" style={{ display: "block" }}>
      <path fillRule="evenodd" d="M60 4a56 56 0 1 0 0 112A56 56 0 1 0 60 4zm0 33a23 23 0 1 1 0 46 23 23 0 1 1 0-46z" fill="#fbf8f1" {...INK} />
      {[0, 90, 180, 270].map((turn) => <path key={turn} d="M42 7a56 56 0 0 1 36 0L68 39a23 23 0 0 0-16 0z" fill="#c73328" {...INK} transform={`rotate(${turn + 45} 60 60)`} />)}
    </svg>
  );
}

/** Somebody with their cheeks full of air, and what gets out of them. */
export function Diver() {
  return (
    <svg viewBox="0 0 260 260" width={260} height={260} aria-hidden="true" style={{ flex: "none" }}>
      <circle cx="120" cy="150" r="82" fill="#ffd9b8" {...INK} />
      <path d="M40 132q80-26 160 0v-14q-22-54-80-54t-80 54z" fill="#2563a8" {...INK} />
      <path d="M62 136h50v34H62zM128 136h50v34h-50zM112 150h16" fill="#fbf8f1" {...INK} />
      <circle cx="90" cy="153" r="6" fill="#2b2b2b" />
      <circle cx="150" cy="153" r="6" fill="#2b2b2b" />
      <path d="M50 188q18-14 34 4M156 192q18-18 34-4" fill="none" {...INK} />
      <circle cx="120" cy="202" r="9" fill="#f08a7b" {...INK} />
      <circle cx="206" cy="86" r="13" fill="#fbf8f1" {...THIN} />
      <circle cx="232" cy="52" r="18" fill="#fbf8f1" {...THIN} />
      <circle cx="204" cy="22" r="9" fill="#fbf8f1" {...THIN} />
    </svg>
  );
}
