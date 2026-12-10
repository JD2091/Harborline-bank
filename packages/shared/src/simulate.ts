/* Simulated audience for the self-running demo (?demo). Pure helpers: no
   timers, no storage, and no story content. The presenter passes each round's
   correct choice in at runtime, because this package is bundled into the
   public vote app and must never contain answers. */
import { KEYS, type Choice } from "./types";
import { randomNick } from "./nick";

export type Rand = () => number;

export interface SimVoter { deviceId: string; nick: string; skill: number }

/** Small seeded PRNG (mulberry32), so an epoch's audience is the same after a reload. */
export function seededRandom(seed: number): Rand {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const simDeviceId = (i: number) => "sim" + i.toString().padStart(9, "0");

/** n voters with unique nicknames and a skill (chance of picking the right answer) in [0.3, 0.85].
 *  Voters are drawn one after another, so the first k are the same for any n ≥ k with the same seed. */
export function makeAudience(n: number, rand: Rand): SimVoter[] {
  const out: SimVoter[] = [], used = new Set<string>();
  for (let i = 0; i < n; i++) {
    let nick = randomNick(rand);
    for (let tries = 0; used.has(nick) && tries < 8; tries++) nick = randomNick(rand);
    if (used.has(nick)) { let k = 2; while (used.has(`${nick} ${k}`)) k++; nick = `${nick} ${k}`; }
    used.add(nick);
    out.push({ deviceId: simDeviceId(i), nick, skill: 0.3 + rand() * 0.55 });
  }
  return out;
}

/** The correct choice with probability `skill`, otherwise one of the other three at random. */
export function pickChoice(skill: number, correct: Choice, rand: Rand): Choice {
  if (rand() < skill) return correct;
  const others = KEYS.filter((k) => k !== correct);
  return others[Math.min(others.length - 1, Math.floor(rand() * others.length))];
}

/** When each voter votes, in ms after the vote opens, or null if they sit the round out (about 10%).
 *  Delays are front-loaded and fall within the first 60% of the window. */
export function voteDelays(n: number, windowMs: number, rand: Rand): (number | null)[] {
  const span = windowMs * 0.6;
  return Array.from({ length: n }, () => {
    if (rand() >= 0.9) return null;
    return Math.round(Math.min(span, 600 + (span - 600) * Math.pow(rand(), 1.6)));
  });
}
