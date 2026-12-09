/* Offline mock backend: tabs of the same browser share a localStorage
   "database" and poll it like they would poll Data Fabric. Open the
   presenter and several vote tabs with ?backend=mock to rehearse. */
import { getDeviceId, HealthTracker, poll, type PresenterBackend, type Unsub, type VoterBackend } from "./backend";
import { KEYS, type AuthState, type Choice, type PlayerRecord, type PublicState, type VoteRecord } from "./types";

interface Db { epoch: number; state: PublicState | null; votes: VoteRecord[]; players: PlayerRecord[]; seq: number }

const key = (sid: string) => "pfl-mock-db-" + sid;
const read = (sid: string): Db => {
  try { const d = JSON.parse(localStorage.getItem(key(sid)) || "null"); if (d) return d; } catch { /* fresh */ }
  return { epoch: 1, state: null, votes: [], players: [], seq: 0 };
};
const write = (sid: string, d: Db) => localStorage.setItem(key(sid), JSON.stringify(d));
const mutate = (sid: string, f: (d: Db) => void) => { const d = read(sid); f(d); write(sid, d); };
const rid = (d: Db) => "m" + (++d.seq).toString(36);

export class MockPresenter implements PresenterBackend {
  readonly kind = "mock" as const;
  private health = new HealthTracker();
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
  async reset() { let e = 0; mutate(this.sessionId, (d) => { e = ++d.epoch; }); return e; }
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
      for (let i = 0; i < n; i++) {
        const deviceId = "sim" + i.toString().padStart(9, "0");
        if (!d.players.some((p) => p.deviceId === deviceId && p.epoch === d.epoch))
          d.players.push({ id: rid(d), sessionId: this.sessionId, epoch: d.epoch, deviceId, nick: "Sim " + (i + 1), serverTs: now });
        const choice = KEYS[Math.floor(Math.random() * 4)];
        d.votes.push({ id: rid(d), sessionId: this.sessionId, epoch: d.epoch, roundId, deviceId, nick: "Sim " + (i + 1), choice, serverTs: now + Math.floor(Math.random() * 8000) });
      }
    });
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
