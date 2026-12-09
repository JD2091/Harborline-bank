/* Shape of a story. Only types live here (erased at build time), so the
   public vote app never ships story text or answers. The story itself is
   in packages/content, which only the presenter and cheat sheet import. */
import type { Choice } from "./types";

export interface StoryOption {
  /** Label */ l: string;
  /** Subtitle */ s: string;
  /** Consequence, shown on the presenter screen only */ c: string;
}

export interface MapPiece {
  /** Name */ n: string;
  /** Short subtitle */ s: string;
  /** Index into Story.layers */ L: number;
  /** Unlocked by the plot twist */ tw?: boolean;
}

/** Infographic shown under the round's scene. Problem only: it must never hint at the answer. */
export type SceneViz =
  | { kind: "lanes"; caption: string; lanes: { name: string; steps: string[] }[] }
  | { kind: "systems"; caption: string; systems: { name: string; value: string; stale?: boolean }[] }
  | { kind: "checklist"; caption: string; items: { l: string; state: "missing" | "partial" }[] }
  | { kind: "hub"; caption: string; sources: { name: string; note: string }[]; target: { name: string; note: string } }
  | { kind: "pages"; caption: string; groups: { l: string; n: number; hot?: boolean }[] }
  | { kind: "tree"; caption: string; root: string; decision: string; leaves: { l: string; n: string; note: string; hot?: boolean }[] }
  | { kind: "journey"; caption: string; end: string; stages: { l: string; days: number; who: string; hot?: boolean }[] }
  | { kind: "incident"; caption: string; events: { t: string; l: string; sev?: boolean }[] };

export interface SceneInfo {
  stats: { n: string; l: string }[];
  viz: SceneViz;
}

export interface StoryRound {
  id: string;
  stage: string;
  title: string;
  /** "Name · Role" */
  who: string;
  /** The round's problem statement. May contain <b> for the key phrase (presenter only). */
  quote: string;
  /** May contain <b> for emphasis (presenter only). */
  facts: string[];
  /** May contain <span> for the accent word. Stripped before publishing to phones. */
  question: string;
  options: Record<Choice, StoryOption>;
  correct: Choice;
  /** Base name of a file in apps/presenter/public/media (".mp4" is tried first, then ".gif"). */
  demo?: string;
  why: string[];
  twist: { p: string; a: string; d: string };
  pieces: MapPiece[];
  /** Optional infographic for the scene phase. */
  scene?: SceneInfo;
}

export interface Story {
  event: { name: string; date: string; speakers: string; region: string };
  company: {
    name: string;
    blurb: string;
    facts: { n: string; l: string }[];
    quote: string;
    quoteWho: string;
    disclaimer: string;
  };
  rounds: StoryRound[];
  layers: string[];
  lens: { q: string; a: string }[];
  outcome: { n: string; l: string }[];
  close: { headline: [string, string]; thanks: string };
}
