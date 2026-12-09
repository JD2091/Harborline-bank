#!/usr/bin/env node
/* Load test: N simulated voters against the real Data Fabric entities, using
   the same polling pattern as the vote app. Run it while the presenter steps
   through rounds; every time a vote opens, each voter votes after 1–10 s.

   Usage:
     PFL_BASE_URL=https://cloud.uipath.com PFL_ORG=<org> PFL_TENANT=<tenant> \
     PFL_TOKEN=<bearer token of the test external app> PFL_FOLDER_KEY=<folder key> \
     PFL_SESSION_ID=amer-rehearsal node tools/loadtest/simulate.mjs 200

   Caveat: real voters call through the public coded app's identity. This
   script uses an external app token, so per-identity throttling may differ.
   Confirm limits with your tenant admin (docs/ADMIN-SETUP.md) and use the Playwright
   smoke test for a real-browser check. Press X twice on the presenter afterwards. */
import { UiPath } from "@uipath/uipath-typescript/core";
import { Entities } from "@uipath/uipath-typescript/entities";

const N = Number(process.argv[2] ?? 200);
const env = (k, d) => process.env[k] ?? d ?? (() => { console.error(`Missing ${k}`); process.exit(2); })();
const sdk = new UiPath({ baseUrl: env("PFL_BASE_URL", "https://cloud.uipath.com"), orgName: env("PFL_ORG"), tenantName: env("PFL_TENANT"), secret: env("PFL_TOKEN") });
const E = new Entities(sdk);
const folder = { folderKey: env("PFL_FOLDER_KEY") };
const SID = env("PFL_SESSION_ID", "amer-rehearsal");
const ENT = { session: env("PFL_ENTITY_SESSION", "PflSession"), vote: env("PFL_ENTITY_VOTE", "PflVote"), player: env("PFL_ENTITY_PLAYER", "PflPlayer") };
const FAST = Number(env("PFL_POLL_STATE_VOTE_MS", 2000)), SLOW = Number(env("PFL_POLL_STATE_IDLE_MS", 5000));

const stats = { polls: 0, pollFail: 0, throttled: 0, votesOk: 0, votesFail: 0, lat: [], pollLat: [] };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const jitter = (ms) => ms * (0.7 + Math.random() * 0.6);
const pct = (a, p) => (a.length ? a.slice().sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * p))] : 0);
const isThrottle = (e) => /429|throttl|too many/i.test(String(e?.message ?? e) + String(e?.statusCode ?? ""));

// Same read pattern as the public vote app: list the few session records by name, pick ours.
// Custom fields come back PascalCase (spike finding), so read both spellings.
const fld = (r, n) => r?.[n] ?? r?.[n[0].toUpperCase() + n.slice(1)];
async function readState() {
  const res = await E.getRecordsByName(ENT.session, { ...folder, pageSize: 100 });
  const raw = fld((res.items ?? []).find((r) => fld(r, "sessionId") === SID), "stateJson");
  return raw ? JSON.parse(raw) : null;
}

async function voter(i) {
  const deviceId = ("lt" + i.toString(36)).padEnd(12, "0").slice(0, 12), nick = `Load ${i + 1}`;
  let joinedEpoch = null; const voted = new Set();
  await sleep(Math.random() * 5000); // staggered arrival
  for (;;) {
    let s = null;
    const p0 = Date.now();
    try { s = await readState(); stats.polls++; stats.pollLat.push(Date.now() - p0); }
    catch (e) { stats.pollFail++; if (isThrottle(e)) stats.throttled++; await sleep(jitter(SLOW * 2)); continue; }
    if (s && joinedEpoch !== s.epoch) {
      try { await E.insertRecord({ name: ENT.player }, { sessionId: SID, epoch: s.epoch, deviceId, nick }, folder); joinedEpoch = s.epoch; } catch { /* retry next poll */ }
    }
    const isVote = s?.screen === "round" && s.phase === "vote";
    const key = isVote ? `${s.epoch}:${s.roundId}` : "";
    if (isVote && !voted.has(key)) {
      voted.add(key);
      setTimeout(async () => {
        const t0 = Date.now();
        try {
          await E.insertRecord({ name: ENT.vote }, { sessionId: SID, epoch: s.epoch, roundId: s.roundId, deviceId, nick, choice: "ABCD"[Math.floor(Math.random() * 4)] }, folder);
          stats.votesOk++; stats.lat.push(Date.now() - t0);
        } catch (e) { stats.votesFail++; if (isThrottle(e)) stats.throttled++; }
      }, 1000 + Math.random() * 9000);
    }
    await sleep(jitter(isVote ? FAST : SLOW));
  }
}

console.log(`Starting ${N} simulated voters on session "${SID}". Step through rounds on the presenter. Ctrl+C to stop.`);
for (let i = 0; i < N; i++) void voter(i);
const report = () => {
  const l = stats.lat, q = stats.pollLat;
  console.log(`polls ${stats.polls} (fail ${stats.pollFail}) · votes ok ${stats.votesOk} fail ${stats.votesFail} · throttled ${stats.throttled} · vote latency p50 ${pct(l, 0.5)} ms p95 ${pct(l, 0.95)} ms · poll latency p50 ${pct(q, 0.5)} ms p95 ${pct(q, 0.95)} ms`);
};
setInterval(report, 10000);
// Optional PFL_DURATION_S: stop after that many seconds and print a final summary.
const duration = Number(process.env.PFL_DURATION_S ?? 0);
if (duration > 0) setTimeout(() => { console.log("FINAL"); report(); process.exit(0); }, duration * 1000);
