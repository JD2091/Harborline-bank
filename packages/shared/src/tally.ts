/* The trusted tally. Public coded apps can add any record, so every check
   the Mumbai Firestore rules made now happens here, on the presenter:
   session and epoch match, round matches, choice is A–D, the vote arrived
   while that round was open (by server time), and only each device's
   latest vote counts. */
import { emptyCounts, isChoice, KEYS, type Choice, type Counts, type LeaderEntry, type PlayerRecord, type VoteRecord } from "./types";
import { displayNick } from "./nick";

/** A round's open window, in server time (ms). */
export interface RoundWindow {
  /** First time the vote opened. Votes before this are rejected. */
  openedAt: number;
  /** Latest (re)start of the timer, used for time-to-answer. Defaults to openedAt. */
  restartedAt?: number;
  /** Set when the presenter leaves the vote phase. Votes after this are rejected. */
  closedAt?: number;
}

export interface TallyScope {
  sessionId: string;
  epoch: number;
  roundId: string;
  window: RoundWindow | undefined;
  /** Allowance for clock skew and network delay at both edges of the window. */
  graceMs?: number;
}

export const DEFAULT_GRACE_MS = 3000;

export function isAccepted(v: VoteRecord, sc: TallyScope): boolean {
  const w = sc.window, g = sc.graceMs ?? DEFAULT_GRACE_MS;
  if (!w) return false;
  if (v.sessionId !== sc.sessionId || v.epoch !== sc.epoch || v.roundId !== sc.roundId) return false;
  if (!isChoice(v.choice) || !v.deviceId) return false;
  if (v.serverTs < w.openedAt - g) return false;
  if (w.closedAt !== undefined && v.serverTs > w.closedAt + g) return false;
  return true;
}

/** Accepted votes for one round, latest per device. */
export function acceptedVotes(votes: Iterable<VoteRecord>, sc: TallyScope): Map<string, VoteRecord> {
  const out = new Map<string, VoteRecord>();
  for (const v of votes) {
    if (!isAccepted(v, sc)) continue;
    const prev = out.get(v.deviceId);
    if (!prev || v.serverTs > prev.serverTs || (v.serverTs === prev.serverTs && v.id > prev.id)) out.set(v.deviceId, v);
  }
  return out;
}

export function countVotes(accepted: Map<string, VoteRecord>): Counts {
  const c = emptyCounts();
  for (const v of accepted.values()) c[v.choice as Choice]++;
  return c;
}

export const totalOf = (c: Counts) => KEYS.reduce((a, k) => a + c[k], 0);

/** The option with the most votes (first in A–D order on a tie), or null with no votes. */
export function majority(c: Counts): Choice | null {
  if (!totalOf(c)) return null;
  return KEYS.reduce<Choice>((a, k) => (c[k] > c[a] ? k : a), "A");
}

export interface LeaderInput {
  sessionId: string;
  epoch: number;
  votes: Iterable<VoteRecord>;
  players: Iterable<PlayerRecord>;
  /** Revealed rounds only. */
  rounds: { id: string; correct: Choice }[];
  windows: Record<string, RoundWindow>;
  graceMs?: number;
}

export interface Leader extends LeaderEntry { time: number; answered: number }

/** 1 point per revealed round answered correctly; ties broken by total time to a correct answer. */
export function leaderboard(inp: LeaderInput): Leader[] {
  const votes = [...inp.votes];
  const nicks = new Map<string, { nick: string; ts: number }>();
  for (const p of inp.players) {
    if (p.sessionId !== inp.sessionId || p.epoch !== inp.epoch) continue;
    const prev = nicks.get(p.deviceId);
    if (!prev || p.serverTs >= prev.ts) nicks.set(p.deviceId, { nick: p.nick, ts: p.serverTs });
  }
  const by = new Map<string, Leader>();
  const get = (id: string, fallbackNick: string) => {
    let e = by.get(id);
    if (!e) by.set(id, (e = { id, nick: displayNick(nicks.get(id)?.nick ?? fallbackNick, id), score: 0, time: 0, answered: 0, rank: 0 }));
    return e;
  };
  for (const r of inp.rounds) {
    const w = inp.windows[r.id];
    const acc = acceptedVotes(votes, { sessionId: inp.sessionId, epoch: inp.epoch, roundId: r.id, window: w, graceMs: inp.graceMs });
    for (const v of acc.values()) {
      const e = get(v.deviceId, v.nick);
      e.answered++;
      if (v.choice === r.correct) {
        e.score++;
        e.time += Math.max(0, v.serverTs - (w!.restartedAt ?? w!.openedAt));
      }
    }
  }
  const arr = [...by.values()].sort((a, b) => b.score - a.score || a.time - b.time || a.id.localeCompare(b.id));
  arr.forEach((p, i) => (p.rank = i + 1));
  return arr;
}
