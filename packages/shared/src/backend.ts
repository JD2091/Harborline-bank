/* Backend interface (same shape idea as Suraksha js/backend.js) plus the
   polling loop both implementations use. Data Fabric has no push, so
   everything polls, with jitter (so 200 phones don't fire together) and
   exponential backoff on errors. */
import type { AuthState, Choice, Health, PlayerRecord, PublicState, VoteRecord } from "./types";

export type Unsub = () => void;

export interface PresenterBackend {
  readonly kind: "mock" | "datafabric";
  readonly sessionId: string;
  /** Connects and, for Data Fabric, signs the presenter in (UiPath SSO redirect). */
  init(): Promise<AuthState>;
  /** Current epoch stored in the session record (read at init). */
  epoch(): number;
  /** Best estimate of the platform clock, in ms. Round windows are kept in this clock. */
  serverNow(): number;
  publish(state: PublicState): Promise<void>;
  /** Polls votes of the rounds `rounds()` returns (usually the current one). */
  watchVotes(rounds: () => string[], cb: (votes: VoteRecord[]) => void): Unsub;
  /** One full read of this epoch's votes, for the leaderboard. */
  fetchAllVotes(): Promise<VoteRecord[]>;
  watchPlayers(cb: (players: PlayerRecord[]) => void): Unsub;
  onHealth(cb: (h: Health) => void): Unsub;
  /** Starts a new epoch: phones wipe their local scores and rejoin. Returns the new epoch. */
  reset(): Promise<number>;
  /** Deletes stored votes and players of earlier epochs (data retention). Returns the number deleted. */
  purgeOldEpochs(): Promise<number>;
  /** Mock only: add n fake votes to a round. */
  simulate?(roundId: string, n: number): Promise<void>;
  /** Demo only: n simulated voters join, spread over spreadMs. Once per epoch. */
  startAudience?(n: number, spreadMs: number): void;
  /** Demo only: the simulated audience votes in a round over the vote window. Once per epoch and round. */
  simulateRound?(roundId: string, correct: Choice, windowMs: number): void;
  /** Demo only: cancels votes and joins that are still scheduled. */
  stopSimulation?(): void;
}

export interface VoterBackend {
  readonly kind: "mock" | "datafabric";
  readonly sessionId: string;
  /** Where the phone keeps its own state. The mock uses sessionStorage so each tab acts as its own phone. */
  readonly store: Pick<Storage, "getItem" | "setItem" | "removeItem"> | undefined;
  init(): Promise<void>;
  deviceId(): string;
  /** Polls the session state. `fast()` says whether a vote is open (poll faster). */
  watchState(cb: (s: PublicState | null) => void, fast: () => boolean): Unsub;
  join(nick: string, epoch: number): Promise<void>;
  vote(roundId: string, choice: Choice, epoch: number, nick: string): Promise<void>;
}

/* ---------- polling ---------- */

export interface PollOptions {
  intervalMs: () => number;
  /** ± fraction of the interval added at random (default 0.25). */
  jitter?: number;
  maxBackoffMs?: number;
  onResult?: (ok: boolean) => void;
}

/** Runs `fn` now and then repeatedly. Errors back off exponentially (up to maxBackoffMs). */
export function poll(fn: () => Promise<void>, o: PollOptions): Unsub {
  let stopped = false, timer: ReturnType<typeof setTimeout> | undefined, failures = 0;
  const run = async () => {
    if (stopped) return;
    try { await fn(); failures = 0; o.onResult?.(true); }
    catch { failures++; o.onResult?.(false); }
    if (stopped) return;
    const base = o.intervalMs() * (failures ? Math.min(2 ** failures, (o.maxBackoffMs ?? 15000) / o.intervalMs()) : 1);
    const j = o.jitter ?? 0.25;
    timer = setTimeout(run, Math.max(250, base * (1 + (Math.random() * 2 - 1) * j)));
  };
  void run();
  return () => { stopped = true; if (timer) clearTimeout(timer); };
}

/** Turns success/failure signals into a health value: 2+ consecutive failures = degraded. */
export class HealthTracker {
  private fails = 0;
  private subs = new Set<(h: Health) => void>();
  private cur: Health = "live";
  constructor(initial: Health = "live") { this.cur = initial; }
  get value() { return this.cur; }
  report(ok: boolean) { this.fails = ok ? 0 : this.fails + 1; this.set(this.fails >= 2 ? "degraded" : "live"); }
  set(h: Health) { if (h !== this.cur) { this.cur = h; this.subs.forEach((f) => f(h)); } }
  on(cb: (h: Health) => void): Unsub { this.subs.add(cb); cb(this.cur); return () => this.subs.delete(cb); }
}

/* ---------- device id ---------- */

const DEVICE_KEY = "pfl-device-id";
export function getDeviceId(store: Pick<Storage, "getItem" | "setItem"> | undefined = safeLocalStorage()): string {
  let id = store?.getItem(DEVICE_KEY) ?? "";
  if (!/^[a-z0-9]{12}$/.test(id)) {
    const b = new Uint8Array(12);
    crypto.getRandomValues(b);
    id = Array.from(b, (x) => "abcdefghijklmnopqrstuvwxyz0123456789"[x % 36]).join("");
    try { store?.setItem(DEVICE_KEY, id); } catch { /* private mode: id lasts for this page only */ }
  }
  return id;
}

export function safeLocalStorage(): Storage | undefined {
  try { return typeof localStorage === "undefined" ? undefined : localStorage; } catch { return undefined; }
}
