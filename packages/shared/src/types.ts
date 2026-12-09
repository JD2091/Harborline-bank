/* Types shared by the presenter, the public vote app and the backends.
   Nothing in this package may contain story content or answers: the
   public vote app bundles it. */

export const KEYS = ["A", "B", "C", "D"] as const;
export type Choice = (typeof KEYS)[number];
export type Counts = Record<Choice, number>;
export const emptyCounts = (): Counts => ({ A: 0, B: 0, C: 0, D: 0 });
export const isChoice = (x: unknown): x is Choice => typeof x === "string" && (KEYS as readonly string[]).includes(x);

/** One vote as stored in Data Fabric (or the mock). `serverTs` is the platform's CreateTime, in ms. */
export interface VoteRecord {
  id: string;
  sessionId: string;
  epoch: number;
  roundId: string;
  deviceId: string;
  nick: string;
  choice: string; // validated by the tally, never trusted
  serverTs: number;
}

export interface PlayerRecord {
  id: string;
  sessionId: string;
  epoch: number;
  deviceId: string;
  nick: string;
  serverTs: number;
}

/** Phase names the phones understand. The presenter's "demo" maps to "reveal", "twistAns" to "twist". */
export type PublicPhase = "scene" | "vote" | "reveal" | "twist";

export interface PublicOption { l: string; s: string }

export interface LeaderEntry { id: string; nick: string; score: number; rank: number }

/** What the presenter publishes for phones. Answers appear only after the reveal. */
export type PublicState =
  | { screen: "lobby"; epoch: number }
  | {
      screen: "round";
      epoch: number;
      roundIdx: number;
      roundId: string;
      total: number;
      stage: string;
      title: string;
      question: string;
      phase: PublicPhase;
      options: Record<Choice, PublicOption>;
      /** Present only during "vote". Phones count down locally; voteSeq changes when the presenter restarts the timer. */
      voteSecs?: number;
      voteSeq?: number;
      /** Present only from "reveal" on. */
      correct?: Choice;
      correctLabel?: string;
    }
  | {
      screen: "finale";
      epoch: number;
      total: number;
      players: number;
      /** Top 10 for the list on phones. */
      top: LeaderEntry[];
      /** Every player's [rank, score], keyed by deviceId, so each phone can show its own rank. */
      ranks: Record<string, [number, number]>;
    };

export type Health = "live" | "degraded" | "offline";

export interface AuthState { signedIn: boolean; ok: boolean; user?: string }
