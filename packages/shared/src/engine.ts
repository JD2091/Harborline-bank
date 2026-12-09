/* Screen and phase navigation for the presenter.
   Ported from the Mumbai engine (Suraksha js/presenter.js: SCREENS, PH, next/prev). */
import type { PublicPhase } from "./types";

export type ScreenType = "title" | "org" | "lens" | "round" | "map" | "leaders" | "close";
export interface Screen { t: ScreenType; i?: number }

export type Phase = "scene" | "vote" | "reveal" | "demo" | "twist" | "twistAns";
export const PHASES: readonly Phase[] = ["scene", "vote", "reveal", "twist", "twistAns"];
export const PHASES_DEMO: readonly Phase[] = ["scene", "vote", "reveal", "demo", "twist", "twistAns"];

/** Index of the first round screen. */
export const ROUND0 = 3;

export function buildScreens(nRounds: number): Screen[] {
  return [
    { t: "title" }, { t: "org" }, { t: "lens" },
    ...Array.from({ length: nRounds }, (_, i) => ({ t: "round" as const, i })),
    { t: "map" }, { t: "leaders" }, { t: "close" }
  ];
}

export interface Cursor { s: number; p: number }

export interface Nav {
  screens: Screen[];
  /** Does round i have a demo phase? */
  hasDemo: (i: number) => boolean;
}

export const phasesFor = (nav: Nav, s: number): readonly Phase[] => {
  const sc = nav.screens[s];
  return sc?.t === "round" && nav.hasDemo(sc.i!) ? PHASES_DEMO : PHASES;
};

export function phaseAt(nav: Nav, c: Cursor): Phase | null {
  return nav.screens[c.s]?.t === "round" ? phasesFor(nav, c.s)[c.p] ?? null : null;
}

export function next(nav: Nav, c: Cursor): Cursor {
  const sc = nav.screens[c.s];
  if (sc.t === "round" && c.p < phasesFor(nav, c.s).length - 1) return { s: c.s, p: c.p + 1 };
  if (c.s < nav.screens.length - 1) return { s: c.s + 1, p: 0 };
  return c;
}

export function prev(nav: Nav, c: Cursor): Cursor {
  const sc = nav.screens[c.s];
  if (sc.t === "round" && c.p > 0) return { s: c.s, p: c.p - 1 };
  if (c.s > 0) {
    const s = c.s - 1;
    return { s, p: nav.screens[s].t === "round" ? phasesFor(nav, s).length - 1 : 0 };
  }
  return c;
}

/** Map a presenter phase to what phones show. */
export function toPublicPhase(p: Phase): PublicPhase {
  return p === "twistAns" ? "twist" : p === "demo" ? "reveal" : p;
}

/** Rounds whose answer has been revealed at cursor c (reveal phase or later). */
export function revealedRounds(c: Cursor, nRounds: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < nRounds; i++) {
    const si = ROUND0 + i;
    if (c.s > si || (c.s === si && c.p >= 2)) out.push(i);
  }
  return out;
}
