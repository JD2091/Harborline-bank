/* PUBLIC VOTE APP: renders whatever state the presenter publishes.
   Ported from Suraksha js/vote.js. It never sees answers until the reveal,
   and never imports story content. */
import { useCallback, useEffect, useRef, useState } from "react";
import logo from "@pfl/shared/uipath-logo.svg";
import { cleanNick, createVoterBackend, KEYS, loadConfig, nickError, type Choice, type PublicState } from "@pfl/shared";

const cfg = loadConfig();
const BE = createVoterBackend(cfg);
const LS = "pfl-voter-" + BE.sessionId;
const PRIVACY_URL = (import.meta.env.VITE_PFL_PRIVACY_URL as string | undefined) ?? "https://www.uipath.com/legal/privacy-policy";
const RETENTION = (import.meta.env.VITE_PFL_RETENTION_DAYS as string | undefined) ?? "30";

const ADJ = ["Turbo", "Agentic", "Bullish", "Prime", "Express", "Fearless", "Midnight", "Golden", "Rapid", "Chill", "Sharp", "Compound", "Liquid", "Steady"];
const NOUN = ["Teller", "Ledger", "Underwriter", "Auditor", "Vault", "Wire", "Escrow", "Mortgage", "Rate Lock", "Bot", "Architect", "Analyst", "Blue Chip", "Dividend"];
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
const randomNick = () => `${pick(ADJ)} ${pick(NOUN)}`;

interface Me { nick: string; joined: boolean; epoch?: number; votes: Record<string, Choice>; correct: Record<string, Choice> }
function loadMe(): Me {
  const base: Me = { nick: "", joined: false, votes: {}, correct: {} };
  try { return { ...base, ...JSON.parse(BE.store?.getItem(LS) ?? "null") }; } catch { return base; }
}
const buzz = (p: number | number[]) => { try { navigator.vibrate?.(p); } catch { /* not supported */ } };

export function App() {
  const [me, setMe] = useState<Me>(loadMe);
  const [state, setState] = useState<PublicState | null>(null);
  const [ready, setReady] = useState<"connecting" | "ok" | "failed">("connecting");
  const [online, setOnline] = useState(navigator.onLine);
  const [draft, setDraft] = useState(me.nick || randomNick());
  const [sending, setSending] = useState(false);
  const [err, setErr] = useState("");
  const stateRef = useRef(state); stateRef.current = state;
  const meRef = useRef(me); meRef.current = me;

  const save = useCallback((m: Me) => { setMe(m); try { BE.store?.setItem(LS, JSON.stringify(m)); } catch { /* storage full or blocked */ } }, []);

  /* ---------- connect and poll ---------- */
  useEffect(() => {
    let unsub = () => {};
    BE.init().then(() => {
      setReady("ok");
      unsub = BE.watchState(setState, () => stateRef.current?.screen === "round" && stateRef.current.phase === "vote");
    }).catch(() => setReady("failed"));
    const on = () => setOnline(true), off = () => setOnline(false);
    addEventListener("online", on); addEventListener("offline", off);
    return () => { unsub(); removeEventListener("online", on); removeEventListener("offline", off); };
  }, []);

  /* ---------- react to new state: epoch resets, revealed answers, vote buzz ---------- */
  const lastPhase = useRef("");
  useEffect(() => {
    if (!state) return;
    let m = meRef.current;
    if (m.epoch !== state.epoch) {
      const wasPlaying = m.epoch !== undefined;
      m = { ...m, epoch: state.epoch };
      if (wasPlaying) { // presenter reset the session: fresh scores, rejoin quietly
        m = { ...m, votes: {}, correct: {} };
        if (m.joined && m.nick) BE.join(m.nick, state.epoch).catch(() => {});
      }
      save(m);
    }
    if (state.screen === "round" && state.correct && !m.correct[state.roundId]) save({ ...m, correct: { ...m.correct, [state.roundId]: state.correct } });
    const ph = state.screen === "round" ? `${state.roundId}:${state.phase}` : state.screen;
    if (ph.endsWith(":vote") && lastPhase.current && !lastPhase.current.endsWith(":vote")) buzz([60, 40, 60]);
    if (ph !== lastPhase.current) setErr("");
    lastPhase.current = ph;
  }, [state, save]);

  /* ---------- actions ---------- */
  async function join() {
    const n = cleanNick(draft), e = nickError(n);
    if (e) { setErr(e); return; }
    if (!state) { setErr("Still connecting, one moment…"); return; }
    setSending(true); setErr("");
    try { await BE.join(n, state.epoch); save({ ...me, nick: n, joined: true, epoch: state.epoch }); }
    catch { setErr("Couldn't join. Check your connection and try again."); }
    setSending(false);
  }

  async function vote(k: Choice) {
    const s = state;
    if (!s || s.screen !== "round" || s.phase !== "vote" || sending) return;
    const prev = me.votes[s.roundId];
    const optimistic = { ...me, votes: { ...me.votes, [s.roundId]: k } };
    save(optimistic); setSending(true); setErr(""); buzz(25);
    try { await BE.vote(s.roundId, k, s.epoch, me.nick); }
    catch {
      const votes = { ...optimistic.votes }; if (prev) votes[s.roundId] = prev; else delete votes[s.roundId];
      save({ ...optimistic, votes });
      setErr("Vote didn't go through. Tap again.");
    }
    setSending(false);
  }

  /* ---------- render ---------- */
  const revealed = Object.keys(me.correct).length;
  const score = Object.keys(me.correct).filter((r) => me.votes[r] && me.votes[r] === me.correct[r]).length;

  let body: React.ReactNode;
  if (ready === "failed") body = <Failed />;
  else if (!me.joined) body = <Join draft={draft} setDraft={setDraft} onJoin={join} busy={sending || !state} connecting={!state} err={err} />;
  else if (!state || state.screen === "lobby") body = <Lobby nick={me.nick} onRename={() => { save({ ...me, joined: false }); setDraft(me.nick); }} />;
  else if (state.screen === "round") {
    const s = state;
    const head = <div className="kicker">Round {s.roundIdx + 1} of {s.total} · {s.stage}</div>;
    if (s.phase === "scene") body = <div className="center">{head}<h2>{s.title}</h2><div className="pulse" /><p>Listen to the story…<br />voting opens in a moment.</p></div>;
    else if (s.phase === "vote") body = <Vote s={s} head={head} mine={me.votes[s.roundId]} sending={sending} err={err} onVote={vote} />;
    else if (s.phase === "reveal") body = <Reveal s={s} mine={me.votes[s.roundId]} score={score} revealed={revealed} />;
    else body = <div className="center"><div className="big-emoji">⚡</div><h2>Plot twist!</h2><p>Eyes on the shared screen 👀<br />Does the answer change? <b>Say it in the chat!</b></p></div>;
  } else body = <Finale s={state} id={BE.deviceId()} nick={me.nick} />;

  const key = !me.joined ? "join" : state?.screen === "round" ? `${state.roundId}:${state.phase}` : state?.screen ?? "lobby";
  return (
    <div className="app">
      <header className="top">
        <img className="logo" src={logo} alt="UiPath" />
        {me.joined && <span className="chip">👤 {me.nick}</span>}
        {me.joined && revealed > 0 && <span className="chip">⭐ {score}/{revealed}</span>}
      </header>
      {!online && <div className="net">You're offline. Reconnecting…</div>}
      <main className="view" key={key}>{body}</main>
      <footer className="foot">
        Nickname only, nothing personal collected · data deleted after {RETENTION} days · <a href={PRIVACY_URL} target="_blank" rel="noreferrer">Privacy</a>
      </footer>
    </div>
  );
}

function Join(p: { draft: string; setDraft: (s: string) => void; onJoin: () => void; busy: boolean; connecting: boolean; err: string }) {
  return (
    <form onSubmit={(e) => { e.preventDefault(); p.onJoin(); }}>
      <div className="kicker">UiPath · Live session</div>
      <h1>You're the architect today.</h1>
      <p>Vote on each decision. Pick the best fit to climb the <b>Top Architects</b> leaderboard.</p>
      <label htmlFor="nick">Your nickname (shown on the shared screen)</label>
      <div className="namerow">
        <input id="nick" maxLength={20} autoComplete="off" value={p.draft} onChange={(e) => p.setDraft(e.target.value)} />
        <button type="button" className="dice" aria-label="New random nickname" onClick={() => p.setDraft(randomNick())}>🎲</button>
      </div>
      <button className="btn" disabled={p.busy}>{p.connecting ? "Connecting…" : "Join the session →"}</button>
      <div className="err" role="alert">{p.err}</div>
      <p className="hint">No sign-up. Keep nicknames friendly: they appear on screen.</p>
    </form>
  );
}

function Lobby({ nick, onRename }: { nick: string; onRename: () => void }) {
  return (
    <div className="center">
      <div className="big-emoji">🎬</div>
      <h2>You're in, {nick}!</h2>
      <p>Keep this tab open next to the webinar.<br />Voting buttons appear here automatically when a round opens.</p>
      <div className="legend">{KEYS.map((k) => <span key={k} style={{ background: `var(--${k})` }}>{k}</span>)}</div>
      <button className="btn ghost" onClick={onRename}>Change nickname</button>
    </div>
  );
}

type RoundState = Extract<PublicState, { screen: "round" }>;

/** Local countdown: starts when this phone first sees the vote (or a timer restart). The webinar delay makes server-synced clocks pointless. */
function useCountdown(s: RoundState) {
  const startRef = useRef<{ key: string; at: number }>({ key: "", at: 0 });
  const k = `${s.roundId}:${s.voteSeq ?? 0}`;
  if (startRef.current.key !== k) startRef.current = { key: k, at: Date.now() };
  const total = (s.voteSecs ?? 45) * 1000;
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 250); return () => clearInterval(t); }, []);
  const ms = Math.max(0, total - (now - startRef.current.at));
  return { ms, frac: ms / total };
}

function Vote({ s, head, mine, sending, err, onVote }: { s: RoundState; head: React.ReactNode; mine?: Choice; sending: boolean; err: string; onVote: (k: Choice) => void }) {
  const { ms, frac } = useCountdown(s);
  return (
    <div>
      {head}
      <h2>{s.question}</h2>
      <div className={`vtimer ${ms === 0 ? "done" : ms <= 10000 ? "low" : ""}`} aria-label="Time left">
        <span className="vsecs">{Math.ceil(ms / 1000)}</span><span className="vbar"><i style={{ width: `${frac * 100}%` }} /></span>
      </div>
      <div className={`opts ${mine ? "has-sel" : ""}`}>
        {KEYS.map((k) => (
          <button key={k} className={`opt ${mine === k ? "sel" : ""}`} onClick={() => onVote(k)} aria-pressed={mine === k}>
            <span className="k" style={{ background: `var(--${k})` }}>{k}</span>
            <span className="txt"><span className="t">{s.options[k].l}</span><span className="s">{s.options[k].s}</span></span>
          </button>
        ))}
      </div>
      <div className="locked">{sending ? "Sending…" : mine ? <>Locked in: <b>{mine}</b> · tap another to change</> : "Tap your pick"}</div>
      <div className="err" role="alert">{err}</div>
    </div>
  );
}

function Reveal({ s, mine, score, revealed }: { s: RoundState; mine?: Choice; score: number; revealed: number }) {
  const ok = !!mine && mine === s.correct;
  const cls = !mine ? "none" : ok ? "good" : "bad";
  return (
    <div className="center">
      <div className="kicker">Round {s.roundIdx + 1} · {s.stage}</div>
      <div className={`result ${cls}`}>
        <div className="big-emoji">{!mine ? "🙈" : ok ? "✅" : "🤔"}</div>
        <div className="head">{!mine ? "You sat this one out" : ok ? "Nailed it! 🎯" : `You picked ${mine}`}</div>
        <p>{!mine ? "Catch the next round!" : ok ? "+1 to your score" : "Listen to why. It's a great one to learn from."}</p>
        {s.correct && (
          <div className="bestfit card">
            <span className="k" style={{ background: `var(--${s.correct})` }}>{s.correct}</span>
            <div><div className="kicker">Best fit</div><b>{s.correctLabel}</b></div>
          </div>
        )}
      </div>
      <p>Your score: <b className="accent">{score}</b> of {revealed}</p>
    </div>
  );
}

function Finale({ s, id, nick }: { s: Extract<PublicState, { screen: "finale" }>; id: string; nick: string }) {
  const mine = s.ranks[id];
  return (
    <div className="center">
      <div className="kicker">Top Architects</div>
      {mine ? <><p>You finished</p><div className="rank">#{mine[0]}</div><p>of {Object.keys(s.ranks).length} · <b className="accent">{mine[1]}/{s.total}</b> correct</p></>
        : <><div className="big-emoji">🏁</div><h2>That's a wrap!</h2></>}
      <div className="toplist">{s.top.slice(0, 5).map((p) => <div key={p.id} className={p.id === id ? "me" : ""}><span className="mono">#{p.rank}</span> {p.nick} <b>{p.score}</b></div>)}</div>
      <p>Thanks for playing, {nick}!<br />Pick the problem first. Then the product.</p>
    </div>
  );
}

function Failed() {
  return (
    <div className="center">
      <div className="big-emoji">🛠️</div>
      <h2>Can't reach the voting service</h2>
      <p>Check your connection and refresh.<br />You can still answer in the webinar's poll or chat.</p>
      <button className="btn" onClick={() => location.reload()}>Refresh</button>
    </div>
  );
}
