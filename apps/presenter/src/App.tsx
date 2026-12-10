/* PRESENTER: drives the shared screen and publishes state the vote app renders.
   Ported from Suraksha js/presenter.js. Signed-in coded app (UiPath SSO). */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  acceptedVotes, buildScreens, countVotes, emptyCounts, KEYS, leaderboard, majority,
  next as navNext, phaseAt, prev as navPrev, revealedRounds, ROUND0, toPublicPhase,
  type AuthState, type Choice, type Counts, type Cursor, type Health, type Leader, type Nav, type PlayerRecord, type PublicState, type RoundWindow, type VoteRecord
} from "@pfl/shared";
import { story } from "@pfl/content";
import { Stage } from "./views";
import { BE, cfg, VOTE_SECS } from "./setup";

const ROUNDS = story.rounds;
const SCREENS = buildScreens(ROUNDS.length);
const NAV: Nav = { screens: SCREENS, hasDemo: (i) => !!ROUNDS[i].demo };
const LSK = "pfl-presenter-" + BE.sessionId;

interface Persisted { cur: Cursor; live: boolean; manual: Record<string, Counts>; windows: Record<string, RoundWindow>; voteSeq: Record<string, number>; epoch: number }
function loadPersisted(): Persisted {
  const base: Persisted = { cur: { s: 0, p: 0 }, live: true, manual: {}, windows: {}, voteSeq: {}, epoch: 0 };
  try { return { ...base, ...JSON.parse(localStorage.getItem(LSK) ?? "null") }; } catch { return base; }
}

export type Mode = "signin" | "connecting" | "live" | "demo" | "degraded" | "manual" | "offline";

export interface Derived {
  cur: Cursor;
  screen: (typeof SCREENS)[number];
  phase: ReturnType<typeof phaseAt>;
  counts: (roundId: string) => Counts;
  majorityOf: (roundId: string) => Choice | null;
  revealed: number[];
  players: number;
  leaders: Leader[];
  mode: Mode;
  live: boolean;
  voteLeft: (roundId: string) => number;
  pieces: string[];
}

export function App() {
  const [ps, setPs] = useState<Persisted>(loadPersisted);
  const [auth, setAuth] = useState<AuthState | null>(null);
  const [initFailed, setInitFailed] = useState(false);
  const [health, setHealth] = useState<Health>("offline");
  const [votes, setVotes] = useState<VoteRecord[]>([]);
  const [players, setPlayers] = useState<PlayerRecord[]>([]);
  const [toastMsg, setToastMsg] = useState("");
  const [help, setHelp] = useState(false);
  const [, setTick] = useState(0);
  const psRef = useRef(ps); psRef.current = ps;

  useEffect(() => { try { localStorage.setItem(LSK, JSON.stringify(ps)); } catch { /* ignore */ } }, [ps]);
  useEffect(() => { const t = setInterval(() => setTick((x) => x + 1), 1000); return () => clearInterval(t); }, []);

  const toastT = useRef<ReturnType<typeof setTimeout>>(undefined);
  const toast = useCallback((m: string, ms = 2800) => { setToastMsg(m); clearTimeout(toastT.current); toastT.current = setTimeout(() => setToastMsg(""), ms); }, []);

  const ok = !!auth?.ok;
  const epoch = ok ? BE.epoch() : ps.epoch;

  /* ---------- connect ---------- */
  const connect = useCallback(() => {
    BE.init().then((a) => {
      setAuth(a);
      if (!a.ok) return;
      // A new epoch on the server (reset from another laptop, or first run) invalidates local round windows.
      if (psRef.current.epoch !== BE.epoch()) setPs((p) => ({ ...p, epoch: BE.epoch(), windows: {}, voteSeq: {}, manual: {} }));
      if (cfg.demo) toast("Demo mode: a simulated audience joins and votes. Press → to step through.", 6000);
      else toast(BE.kind === "mock" ? "Test mode: open the vote app with ?backend=mock in other tabs" : "Signed in. LIVE");
    }).catch((e: Error) => { setInitFailed(true); toast("Can't reach Data Fabric. Manual mode. " + (e?.message ?? "")); });
  }, [toast]);
  useEffect(connect, [connect]);

  /* ---------- polling (only while signed in) ---------- */
  const cur = ps.cur, screen = SCREENS[cur.s], phase = phaseAt(NAV, cur);
  const roundNow = screen.t === "round" ? ROUNDS[screen.i!] : null;
  const roundNowRef = useRef<string | null>(null);
  roundNowRef.current = roundNow && (phase === "vote" || phase === "reveal" || phase === "demo") ? roundNow.id : null;

  useEffect(() => {
    if (!ok) return;
    const u1 = BE.onHealth(setHealth);
    const u2 = BE.watchVotes(() => (roundNowRef.current ? [roundNowRef.current] : []), (list) => {
      const r = roundNowRef.current;
      setVotes((old) => [...old.filter((v) => v.roundId !== r), ...list]);
    });
    const u3 = BE.watchPlayers(setPlayers);
    return () => { u1(); u2(); u3(); };
  }, [ok]);

  /* ---------- demo: simulated audience (?demo) ---------- */
  const openedAt = roundNow ? ps.windows[roundNow.id]?.openedAt : undefined;
  useEffect(() => {
    if (!ok || !cfg.demo) return;
    BE.startAudience?.(cfg.demo.audience, 12000);
  }, [ok, epoch]);
  useEffect(() => {
    if (!ok || !cfg.demo || !roundNow || phase !== "vote" || openedAt === undefined) return;
    BE.simulateRound?.(roundNow.id, roundNow.correct, VOTE_SECS * 1000);
  }, [ok, roundNow, phase, openedAt, epoch]);
  useEffect(() => () => BE.stopSimulation?.(), []);

  const finale = screen.t === "map" || screen.t === "leaders" || screen.t === "close";
  useEffect(() => {
    if (!ok || !finale) return;
    BE.fetchAllVotes().then(setVotes).catch(() => toast("Couldn't load all votes for the leaderboard. Retry with ← →"));
  }, [ok, finale, cur.s, toast]);

  /* ---------- derived ---------- */
  const live = ps.live && ok;
  const mode: Mode = initFailed ? "offline" : !auth ? "connecting" : !ok ? "signin" : !ps.live ? "manual" : health === "degraded" ? "degraded" : cfg.demo ? "demo" : "live";
  const revealed = revealedRounds(cur, ROUNDS.length);

  const countsCache = useMemo(() => {
    const m = new Map<string, Counts>();
    for (const r of ROUNDS) m.set(r.id, countVotes(acceptedVotes(votes, { sessionId: BE.sessionId, epoch, roundId: r.id, window: ps.windows[r.id] })));
    return m;
  }, [votes, epoch, ps.windows]);
  const counts = (rid: string) => (live ? countsCache.get(rid) ?? emptyCounts() : ps.manual[rid] ?? emptyCounts());

  const leaders = useMemo(() => leaderboard({
    sessionId: BE.sessionId, epoch, votes, players,
    rounds: revealed.map((i) => ({ id: ROUNDS[i].id, correct: ROUNDS[i].correct })), windows: ps.windows
  }), [votes, players, epoch, ps.windows, revealed.join(",")]); // eslint-disable-line react-hooks/exhaustive-deps

  const voteLeft = (rid: string) => {
    const w = ps.windows[rid]; if (!w) return VOTE_SECS;
    return Math.max(0, VOTE_SECS - Math.floor((BE.serverNow() - (w.restartedAt ?? w.openedAt)) / 1000));
  };

  const pieces: string[] = [];
  revealed.forEach((i) => ROUNDS[i].pieces.forEach((p) => {
    const twistShown = cur.s > ROUND0 + i || (cur.s === ROUND0 + i && phaseAt(NAV, cur) === "twistAns");
    if (!p.tw || twistShown) pieces.push(p.n);
  }));

  const playerCount = new Set(players.map((p) => p.deviceId)).size;
  const d: Derived = { cur, screen, phase, counts, majorityOf: (rid) => majority(counts(rid)), revealed, players: playerCount, leaders, mode, live, voteLeft, pieces };

  /* ---------- publish to phones ---------- */
  const publicState: PublicState = useMemo(() => {
    if (screen.t === "round" && phase) {
      const r = ROUNDS[screen.i!], p = toPublicPhase(phase);
      const s: PublicState = {
        screen: "round", epoch, roundIdx: screen.i!, roundId: r.id, total: ROUNDS.length, stage: r.stage, title: r.title,
        question: r.question.replace(/<[^>]+>/g, ""), phase: p,
        options: Object.fromEntries(KEYS.map((k) => [k, { l: r.options[k].l, s: r.options[k].s }])) as Record<Choice, { l: string; s: string }>
      };
      if (p === "vote") { s.voteSecs = VOTE_SECS; s.voteSeq = ps.voteSeq[r.id] ?? 0; }
      if (p === "reveal" || p === "twist") { s.correct = r.correct; s.correctLabel = r.options[r.correct].l; }
      return s;
    }
    if (finale) {
      return {
        screen: "finale", epoch, total: ROUNDS.length, players: playerCount,
        top: leaders.slice(0, 10).map(({ id, nick, score, rank }) => ({ id, nick, score, rank })),
        ranks: Object.fromEntries(leaders.map((p) => [p.id, [p.rank, p.score] as [number, number]]))
      };
    }
    return { screen: "lobby", epoch };
  }, [screen, phase, epoch, finale, leaders, playerCount, ps.voteSeq]);

  const pubJson = JSON.stringify(publicState);
  const lastPub = useRef("");
  useEffect(() => {
    if (!ok || pubJson === lastPub.current) return;
    const t = setTimeout(() => {
      lastPub.current = pubJson;
      BE.publish(JSON.parse(pubJson)).catch((e: Error) => { lastPub.current = ""; toast("Could not publish to phones: " + (e?.message ?? "")); });
    }, 150);
    return () => clearTimeout(t);
  }, [ok, pubJson, toast]);

  /* ---------- navigation with round windows (server time) ---------- */
  const go = useCallback((to: Cursor) => {
    setPs((p) => {
      const windows = { ...p.windows };
      const fromScreen = SCREENS[p.cur.s], fromPhase = phaseAt(NAV, p.cur);
      const toScreen = SCREENS[to.s], toPhase = phaseAt(NAV, to);
      const now = BE.serverNow();
      if (fromScreen.t === "round" && fromPhase === "vote" && !(to.s === p.cur.s && toPhase === "vote")) {
        const id = ROUNDS[fromScreen.i!].id;
        if (windows[id] && windows[id].closedAt === undefined) windows[id] = { ...windows[id], closedAt: now };
      }
      if (toScreen.t === "round" && toPhase === "vote") {
        const id = ROUNDS[toScreen.i!].id;
        windows[id] = windows[id] ? { ...windows[id], closedAt: undefined } : { openedAt: now };
      }
      return { ...p, cur: to, windows };
    });
  }, []);

  const actions = useMemo(() => ({
    next: () => go(navNext(NAV, psRef.current.cur)),
    prev: () => go(navPrev(NAV, psRef.current.cur)),
    goScreen: (s: number) => go({ s, p: 0 }),
    setManual: (rid: string, k: Choice, value: number) => setPs((p) => ({ ...p, manual: { ...p.manual, [rid]: { ...(p.manual[rid] ?? emptyCounts()), [k]: Math.max(0, Math.floor(value) || 0) } } })),
    toggleLive: () => {
      if (!ok) { toast("Not connected: manual counting only"); return; }
      setPs((p) => ({ ...p, live: !p.live }));
      toast(psRef.current.live ? "MANUAL: type the counts from the Zoom/Teams poll" : "LIVE: counting votes from the vote app");
    },
    restartVote: () => {
      const sc = SCREENS[psRef.current.cur.s];
      if (sc.t !== "round" || phaseAt(NAV, psRef.current.cur) !== "vote") return;
      const id = ROUNDS[sc.i!].id;
      setPs((p) => ({ ...p, windows: { ...p.windows, [id]: { ...p.windows[id], restartedAt: BE.serverNow() } }, voteSeq: { ...p.voteSeq, [id]: (p.voteSeq[id] ?? 0) + 1 } }));
    },
    signIn: () => { setAuth(null); setInitFailed(false); connect(); }
  }), [go, ok, toast, connect]);

  /* ---------- keyboard ---------- */
  const xAt = useRef(0);
  useEffect(() => {
    const onKey = async (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).tagName === "INPUT") return;
      const codeMap: Record<string, Choice> = { Digit1: "A", Digit2: "B", Digit3: "C", Digit4: "D", Numpad1: "A", Numpad2: "B", Numpad3: "C", Numpad4: "D" };
      const sc = SCREENS[psRef.current.cur.s], rid = sc.t === "round" ? ROUNDS[sc.i!].id : null;
      if (codeMap[e.code]) {
        if (!rid) return;
        if (live) { toast("Live mode: counts come from the vote app. Press L for manual."); return; }
        const k = codeMap[e.code], c = psRef.current.manual[rid]?.[k] ?? 0;
        actions.setManual(rid, k, c + (e.shiftKey ? -1 : 1));
        return;
      }
      switch (e.key) {
        case "ArrowRight": case " ": case "PageDown": e.preventDefault(); actions.next(); break;
        case "ArrowLeft": case "PageUp": e.preventDefault(); actions.prev(); break;
        case "Home": actions.goScreen(0); break;
        case "l": case "L": actions.toggleLive(); break;
        case "r": case "R": actions.restartVote(); break;
        case "0": if (rid && !live) setPs((p) => ({ ...p, manual: { ...p.manual, [rid]: emptyCounts() } })); break;
        case "s": case "S":
          if (!BE.simulate) { toast("Simulation only works in test (mock) mode"); break; }
          if (!rid || phaseAt(NAV, psRef.current.cur) !== "vote") { toast("Go to a vote step first"); break; }
          await BE.simulate(rid, 40); toast("Simulated 40 votes"); break;
        case "x": case "X":
          if (Date.now() - xAt.current < 1500) {
            xAt.current = 0;
            try {
              const ep = await BE.reset();
              lastPub.current = "";
              setVotes([]); setPlayers([]);
              setPs((p) => ({ ...p, epoch: ep, windows: {}, voteSeq: {}, manual: {} }));
              toast(`Session reset (epoch ${ep}): phones start fresh and rejoin`);
            } catch (er) { toast("Reset failed: " + (er as Error).message); }
          } else { xAt.current = Date.now(); toast("Press X again to reset the whole session"); }
          break;
        case "P":
          if (e.shiftKey && confirm("Delete all stored votes and players from earlier sessions (older epochs)?")) {
            try { toast(`Deleted ${await BE.purgeOldEpochs()} old records`); } catch (er) { toast("Purge failed: " + (er as Error).message); }
          }
          break;
        case "f": case "F": document.fullscreenElement ? void document.exitFullscreen() : void document.documentElement.requestFullscreen().catch(() => {}); break;
        case "?": setHelp((h) => !h); break;
        case "Escape": setHelp(false); break;
      }
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [actions, live, toast]);

  return <Stage d={d} story={story} actions={actions} help={help} setHelp={setHelp} toast={toastMsg} toastFn={toast} />;
}
