/* Offline mock backend: tabs of the same browser share a localStorage
   "database" and poll it like they would poll Data Fabric. Open the
   presenter and several vote tabs with ?backend=mock to rehearse. */
import { getDeviceId, HealthTracker, poll, type PresenterBackend, type Unsub, type VoterBackend } from "./backend";
import { KEYS, type AuthState, type Choice, type PlayerRecord, type PublicState, type VoteRecord } from "./types";
import { makeAudience, pickChoice, seededRandom, voteDelays, type SimVoter } from "./simulate";
import { DEMO_AUDIENCE } from "./config";

interface Db { epoch: number; state: PublicState | null; votes: VoteRecord[]; players: PlayerRecord[]; seq: number }

const key = (sid: string) => "pfl-mock-db-" + sid;
const read = (sid: string): Db => {
  try { const d = JSON.parse(localStorage.getItem(key(sid)) || "null"); if (d) return d; } catch { /* fresh */ }
  return { epoch: 1, state: null, votes: [], players: [], seq: 0 };
};
const write = (sid: string, d: Db) => localStorage.setItem(key(sid), JSON.stringify(d));
const mutate = (sid: string, f: (d: Db) => void) => { const d = read(sid); f(d); write(sid, d); };
const rid = (d: Db) => "m" + (++d.seq).toString(36);

/** The simulated audience of an epoch. Seeded by the epoch, so it is the same after a reload;
 *  voters are drawn in order, so a bigger n (the S key) keeps the same first voters. */
const audienceOf = (n: number, epoch: number): SimVoter[] => makeAudience(n, seededRandom(epoch * 7919 + 17));

export class MockPresenter implements PresenterBackend {
  readonly kind = "mock" as const;
  private health = new HealthTracker();
  /* Demo simulation state (see startAudience / simulateRound). */
  private timers = new Set<ReturnType<typeof setTimeout>>();
  private size = DEMO_AUDIENCE.default;
  private audienceEpoch = -1;
  private roundsDone = new Set<string>();
  constructor(readonly sessionId: string) {}
  async init(): Promise<AuthState> { return { signedIn: true, ok: true, user: "mock presenter" }; }
  epoch() { return read(this.sessionId).epoch; }
  serverNow() { return Date.now(); }
  async publish(state: PublicState) { mutate(this.sessionId, (d) => { d.state = state; }); }
  watchVotes(rounds: () => string[], cb: (v: VoteRecord[]) => void): Unsub {
    return poll(async () => {
      const r = rounds(); if (!r.length) return;
      const d = read(this.sessionId);
      cb(d.votes.filter((v) => v.epoch === d.epoch && r.includes(v.roundId)));
    }, { intervalMs: () => 500, onResult: (ok) => this.health.report(ok) });
  }
  async fetchAllVotes() { const d = read(this.sessionId); return d.votes.filter((v) => v.epoch === d.epoch); }
  watchPlayers(cb: (p: PlayerRecord[]) => void): Unsub {
    return poll(async () => { const d = read(this.sessionId); cb(d.players.filter((p) => p.epoch === d.epoch)); }, { intervalMs: () => 700 });
  }
  onHealth(cb: Parameters<PresenterBackend["onHealth"]>[0]) { return this.health.on(cb); }
  async reset() { this.stopSimulation(); let e = 0; mutate(this.sessionId, (d) => { e = ++d.epoch; }); return e; }
  async purgeOldEpochs() {
    let n = 0;
    mutate(this.sessionId, (d) => {
      const before = d.votes.length + d.players.length;
      d.votes = d.votes.filter((v) => v.epoch === d.epoch);
      d.players = d.players.filter((p) => p.epoch === d.epoch);
      n = before - d.votes.length - d.players.length;
    });
    return n;
  }
  async simulate(roundId: string, n: number) {
    const now = Date.now();
    mutate(this.sessionId, (d) => {
      for (const { deviceId, nick } of audienceOf(n, d.epoch)) {
        this.addPlayer(d, deviceId, nick, now);
        const choice = KEYS[Math.floor(Math.random() * 4)];
        d.votes.push({ id: rid(d), sessionId: this.sessionId, epoch: d.epoch, roundId, deviceId, nick, choice, serverTs: now + Math.floor(Math.random() * 8000) });
      }
    });
  }

  /* ---------- demo: a simulated audience that joins and votes over time ---------- */
  startAudience(n: number, spreadMs: number) {
    this.size = n;
    const d0 = read(this.sessionId), epoch = d0.epoch;
    if (this.audienceEpoch === epoch) return;
    this.audienceEpoch = epoch;
    const joined = new Set(d0.players.filter((p) => p.epoch === epoch).map((p) => p.deviceId));
    for (const v of audienceOf(n, epoch)) {
      if (joined.has(v.deviceId)) continue; // joined before a reload
      this.later(Math.round(400 + spreadMs * Math.pow(Math.random(), 1.3)), epoch, () =>
        mutate(this.sessionId, (d) => this.addPlayer(d, v.deviceId, v.nick, Date.now())));
    }
  }

  simulateRound(roundId: string, correct: Choice, windowMs: number) {
    const d0 = read(this.sessionId), epoch = d0.epoch, key = epoch + ":" + roundId;
    if (this.roundsDone.has(key)) return;
    this.roundsDone.add(key);
    const aud = audienceOf(this.size, epoch);
    const ids = new Set(aud.map((v) => v.deviceId));
    if (d0.votes.some((v) => v.epoch === epoch && v.roundId === roundId && ids.has(v.deviceId))) return; // simulated before a reload
    // Everyone is in the room, even if the presenter skipped past the title screen.
    const now = Date.now();
    mutate(this.sessionId, (d) => { for (const v of aud) this.addPlayer(d, v.deviceId, v.nick, now); });
    const delays = voteDelays(aud.length, windowMs, Math.random);
    aud.forEach((v, i) => {
      const ms = delays[i];
      if (ms === null) return; // sits this round out
      this.later(ms, epoch, () => mutate(this.sessionId, (d) => d.votes.push({
        id: rid(d), sessionId: this.sessionId, epoch, roundId, deviceId: v.deviceId, nick: v.nick,
        choice: pickChoice(v.skill, correct, Math.random), serverTs: Date.now()
      })));
    });
  }

  stopSimulation() {
    this.timers.forEach((t) => clearTimeout(t));
    this.timers.clear();
  }

  /** Runs f after ms, unless the simulation was stopped or the session was reset (new epoch) meanwhile. */
  private later(ms: number, epoch: number, f: () => void) {
    const t = setTimeout(() => { this.timers.delete(t); if (read(this.sessionId).epoch === epoch) f(); }, ms);
    this.timers.add(t);
  }

  private addPlayer(d: Db, deviceId: string, nick: string, serverTs: number) {
    if (!d.players.some((p) => p.deviceId === deviceId && p.epoch === d.epoch))
      d.players.push({ id: rid(d), sessionId: this.sessionId, epoch: d.epoch, deviceId, nick, serverTs });
  }
}

export class MockVoter implements VoterBackend {
  readonly kind = "mock" as const;
  readonly store = typeof sessionStorage === "undefined" ? undefined : sessionStorage;
  private id: string;
  constructor(readonly sessionId: string) { this.id = getDeviceId(this.store); }
  async init() {}
  deviceId() { return this.id; }
  watchState(cb: (s: PublicState | null) => void, _fast: () => boolean): Unsub {
    return poll(async () => cb(read(this.sessionId).state), { intervalMs: () => 500 });
  }
  async join(nick: string, epoch: number) {
    mutate(this.sessionId, (d) => d.players.push({ id: rid(d), sessionId: this.sessionId, epoch, deviceId: this.id, nick, serverTs: Date.now() }));
  }
  async vote(roundId: string, choice: Choice, epoch: number, nick: string) {
    mutate(this.sessionId, (d) => d.votes.push({ id: rid(d), sessionId: this.sessionId, epoch, roundId, deviceId: this.id, nick, choice, serverTs: Date.now() }));
  }
}
