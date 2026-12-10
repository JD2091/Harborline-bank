/* Data Fabric backend, written against @uipath/uipath-typescript 1.8.7.
   - Presenter: a normal coded app, so the signed-in presenter (UiPath SSO)
     has full read/write on the folder's entities.
   - Voter: a PUBLIC coded app (preview), so it can only add and read records.
     It reads the session record and adds Vote and Player records. */
import { UiPath } from "@uipath/uipath-typescript/core";
import { Entities, LogicalOperator, QueryFilterOperator } from "@uipath/uipath-typescript/entities";
import { getDeviceId, HealthTracker, poll, safeLocalStorage, type PresenterBackend, type Unsub, type VoterBackend } from "./backend";
import type { PflConfig } from "./config";
import type { AuthState, Choice, PlayerRecord, PublicState, VoteRecord } from "./types";

type Rec = Record<string, unknown> & { Id: string };
type Filter = { fieldName: string; operator: QueryFilterOperator; value: string };

const eq = (fieldName: string, value: string | number): Filter => ({ fieldName, operator: QueryFilterOperator.Equals, value: String(value) });

/** A record's server creation/update time. Data Fabric returns CreateTime/UpdateTime
 *  (see datafabric.test.ts); the other spellings the SDK docs mention are accepted too. */
export function serverTime(r: Record<string, unknown>, kind: "create" | "update" = "create"): number {
  const keys = kind === "create" ? ["CreateTime", "createTime", "CreatedTime", "createdTime"] : ["UpdateTime", "updateTime", "UpdatedTime", "updatedTime"];
  for (const k of keys) { const v = r[k]; if (v) { const t = Date.parse(String(v)); if (!Number.isNaN(t)) return t; } }
  return NaN;
}

/** Reads a custom field. Spike finding (staging, Dec 2026): fields created and written as camelCase
 *  (sessionId) come back PascalCase (SessionId), and the SDK returns record data unchanged. */
export function fld(r: Record<string, unknown>, name: string): unknown {
  return r[name] ?? r[name.charAt(0).toUpperCase() + name.slice(1)];
}
const str = (r: Rec, n: string) => String(fld(r, n) ?? "");

function toVote(r: Rec): VoteRecord {
  return { id: r.Id, sessionId: str(r, "sessionId"), epoch: Number(fld(r, "epoch")), roundId: str(r, "roundId"), deviceId: str(r, "deviceId"), nick: str(r, "nick"), choice: str(r, "choice"), serverTs: serverTime(r) };
}
function toPlayer(r: Rec): PlayerRecord {
  return { id: r.Id, sessionId: str(r, "sessionId"), epoch: Number(fld(r, "epoch")), deviceId: str(r, "deviceId"), nick: str(r, "nick"), serverTs: serverTime(r) };
}

class Store {
  readonly entities: Entities;
  constructor(sdk: UiPath, private cfg: PflConfig) { this.entities = new Entities(sdk); }
  private get opt() { return this.cfg.folderKey ? { folderKey: this.cfg.folderKey } : {}; }

  /** All records matching every filter, following pagination. */
  async queryAll(entity: string, filters: Filter[], selectedFields?: string[]): Promise<Rec[]> {
    const out: Rec[] = [];
    let cursor: unknown;
    for (let page = 0; page < 50; page++) {
      const res = (await this.entities.queryRecords({ name: entity }, {
        ...this.opt,
        filterGroup: { logicalOperator: LogicalOperator.And, queryFilters: filters },
        ...(selectedFields ? { selectedFields } : {}),
        ...(cursor ? { cursor } : { pageSize: 500 })
      } as never)) as unknown as { items: Rec[]; hasNextPage?: boolean; nextCursor?: unknown };
      out.push(...res.items);
      if (!res.hasNextPage || !res.nextCursor) break;
      cursor = res.nextCursor;
    }
    return out;
  }
  /** Public-app-safe read: one page of records by entity name (no server-side filter). */
  async listByName(entity: string, pageSize = 100): Promise<Rec[]> {
    const res = (await this.entities.getRecordsByName(entity, { ...this.opt, pageSize } as never)) as unknown as { items: Rec[] };
    return res.items ?? [];
  }
  insert(entity: string, data: Record<string, unknown>) { return this.entities.insertRecord({ name: entity }, data, this.opt) as Promise<Rec>; }
  update(entity: string, id: string, data: Record<string, unknown>) { return this.entities.updateRecord({ name: entity }, id, data, this.opt) as Promise<Rec>; }
  async deleteMany(entity: string, ids: string[]) {
    for (let i = 0; i < ids.length; i += 100) await this.entities.deleteRecords({ name: entity }, ids.slice(i, i + 100), this.opt);
  }
}

/* ---------- presenter ---------- */

export class DataFabricPresenter implements PresenterBackend {
  readonly kind = "datafabric" as const;
  readonly sessionId: string;
  private store!: Store;
  private recordId = "";
  private ep = 1;
  private seq = 0;
  private skew = 0;
  private skewSamples = 0;
  private health = new HealthTracker("offline");

  constructor(private cfg: PflConfig) { this.sessionId = cfg.sessionId; }

  async init(): Promise<AuthState> {
    const sdk = new UiPath(); // config from the coded app's meta tags (or uipath.json in local dev)
    await sdk.initialize(); // UiPath SSO: redirects to sign-in, completes on return
    if (!sdk.isAuthenticated()) return { signedIn: false, ok: false };
    this.store = new Store(sdk, this.cfg);
    const E = this.cfg.entities;
    // Reading the session doubles as the permission check: without the folder role this throws.
    const found = await this.store.queryAll(E.session, [eq("sessionId", this.sessionId)]);
    if (found.length) {
      const r = found[0];
      this.recordId = r.Id; this.ep = Number(fld(r, "epoch")) || 1; this.seq = Number(fld(r, "seq")) || 0;
    } else {
      const r = await this.store.insert(E.session, { sessionId: this.sessionId, epoch: 1, seq: 0, stateJson: JSON.stringify({ screen: "lobby", epoch: 1 }) });
      this.recordId = r.Id; this.ep = 1;
    }
    this.health.set("live");
    return { signedIn: true, ok: true };
  }

  epoch() { return this.ep; }
  serverNow() { return Date.now() + this.skew; }

  async publish(state: PublicState) {
    const t0 = Date.now();
    try {
      const r = await this.store.update(this.cfg.entities.session, this.recordId, { stateJson: JSON.stringify(state), seq: ++this.seq, epoch: this.ep });
      this.sampleSkew(r, t0, Date.now());
      this.health.report(true);
    } catch (e) { this.health.report(false); throw e; }
  }

  /** Estimate platform clock minus local clock from the update's server timestamp (moving average). */
  private sampleSkew(r: Record<string, unknown>, t0: number, t1: number) {
    const ts = serverTime(r, "update");
    if (Number.isNaN(ts)) return;
    const sample = ts - (t0 + t1) / 2;
    this.skewSamples = Math.min(this.skewSamples + 1, 10);
    this.skew += (sample - this.skew) / this.skewSamples;
  }

  watchVotes(rounds: () => string[], cb: (v: VoteRecord[]) => void): Unsub {
    return poll(async () => {
      const r = rounds(); if (!r.length) return;
      const all: VoteRecord[] = [];
      for (const roundId of r) {
        const recs = await this.store.queryAll(this.cfg.entities.vote, [eq("sessionId", this.sessionId), eq("epoch", this.ep), eq("roundId", roundId)]);
        all.push(...recs.map(toVote));
      }
      cb(all);
    }, { intervalMs: () => this.cfg.poll.votes, onResult: (ok) => this.health.report(ok) });
  }

  async fetchAllVotes() {
    const recs = await this.store.queryAll(this.cfg.entities.vote, [eq("sessionId", this.sessionId), eq("epoch", this.ep)]);
    return recs.map(toVote);
  }

  watchPlayers(cb: (p: PlayerRecord[]) => void): Unsub {
    return poll(async () => {
      const recs = await this.store.queryAll(this.cfg.entities.player, [eq("sessionId", this.sessionId), eq("epoch", this.ep)]);
      cb(recs.map(toPlayer));
    }, { intervalMs: () => this.cfg.poll.players, onResult: (ok) => this.health.report(ok) });
  }

  onHealth(cb: Parameters<PresenterBackend["onHealth"]>[0]) { return this.health.on(cb); }

  async reset() {
    this.ep += 1;
    await this.store.update(this.cfg.entities.session, this.recordId, { epoch: this.ep, seq: ++this.seq, stateJson: JSON.stringify({ screen: "lobby", epoch: this.ep }) });
    return this.ep;
  }

  async purgeOldEpochs() {
    const E = this.cfg.entities;
    const old = (f: Filter[]) => [...f, { fieldName: "epoch", operator: QueryFilterOperator.NotEquals, value: String(this.ep) }];
    const votes = await this.store.queryAll(E.vote, old([eq("sessionId", this.sessionId)]), ["Id"]);
    const players = await this.store.queryAll(E.player, old([eq("sessionId", this.sessionId)]), ["Id"]);
    await this.store.deleteMany(E.vote, votes.map((r) => r.Id));
    await this.store.deleteMany(E.player, players.map((r) => r.Id));
    return votes.length + players.length;
  }
}

/* ---------- voter (public coded app) ---------- */

export class DataFabricVoter implements VoterBackend {
  readonly kind = "datafabric" as const;
  readonly sessionId: string;
  readonly store = safeLocalStorage();
  private db!: Store;
  private id: string;

  constructor(private cfg: PflConfig) { this.sessionId = cfg.sessionId; this.id = getDeviceId(this.store); }

  async init() {
    const sdk = new UiPath(); // public mode: the platform supplies the app key; no sign-in for voters
    await sdk.initialize();
    // Public apps reach entities by binding name (bindings_v2.json, folder "."), never by folder key.
    this.db = new Store(sdk, { ...this.cfg, folderKey: undefined });
  }

  deviceId() { return this.id; }

  watchState(cb: (s: PublicState | null) => void, fast: () => boolean): Unsub {
    return poll(async () => {
      // Public apps may only list/get/insert records (no queryRecords filters), so list the few
      // session records and pick ours. PflSession uses access mode "all" in public/uipath.json.
      const recs = await this.db.listByName(this.cfg.entities.session);
      const mine = recs.find((r) => fld(r, "sessionId") === this.sessionId);
      const raw = mine ? fld(mine, "stateJson") : undefined;
      cb(raw ? (JSON.parse(String(raw)) as PublicState) : null);
    }, { intervalMs: () => (fast() ? this.cfg.poll.stateVote : this.cfg.poll.stateIdle), jitter: 0.3, maxBackoffMs: 20000 });
  }

  async join(nick: string, epoch: number) {
    await this.db.insert(this.cfg.entities.player, { sessionId: this.sessionId, epoch, deviceId: this.id, nick });
  }

  async vote(roundId: string, choice: Choice, epoch: number, nick: string) {
    await this.db.insert(this.cfg.entities.vote, { sessionId: this.sessionId, epoch, roundId, deviceId: this.id, nick, choice });
  }
}
