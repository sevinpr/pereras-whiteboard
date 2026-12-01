import type { JSX } from "react";

export type ItemArt = (p: { lit: boolean; seed: number }) => JSX.Element;

export type KindArt = {
  Centrepiece: (p: { lit: boolean }) => JSX.Element;
  items: Record<string, ItemArt>;
  theme: { bg: string; panel: string; accent: string; accentInk: string };
};

export const INK = "#2b2118";

/** Defs shared by every SVG on the page: a hand-drawn wobble and a soft glow. */
export function SharedDefs() {
  return (
    <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden>
      <defs>
        <filter id="rough" x="-10%" y="-10%" width="120%" height="120%">
          <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="7" />
          <feDisplacementMap in="SourceGraphic" scale="2.5" />
        </filter>
        <filter id="glow" x="-60%" y="-60%" width="220%" height="220%">
          <feGaussianBlur stdDeviation="6" />
        </filter>
      </defs>
    </svg>
  );
}
