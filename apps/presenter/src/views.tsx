/* Presenter screens. Story strings may contain <b>/<span> markup written by
   the presenters (trusted); nicknames always render as plain text. */
import { Fragment, useEffect, useState } from "react";
import QRCode from "qrcode";
import { KEYS, ROUND0, totalOf, type Choice, type SceneInfo, type Story, type StoryRound } from "@pfl/shared";
import { cfg, VOTE_SECS } from "./setup";
import logo from "@pfl/shared/uipath-logo.svg";
import type { Derived, Mode } from "./App";

interface Actions {
  next: () => void; prev: () => void; goScreen: (s: number) => void;
  setManual: (rid: string, k: Choice, v: number) => void; toggleLive: () => void; restartVote: () => void; signIn: () => void;
}
interface Props { d: Derived; story: Story; actions: Actions; help: boolean; setHelp: (b: boolean) => void; toast: string; toastFn: (m: string) => void }

const H = ({ html, as: Tag = "span", className }: { html: string; as?: "span" | "div" | "li" | "p" | "h2"; className?: string }) =>
  <Tag className={className} dangerouslySetInnerHTML={{ __html: html }} />;
const strip = (s: string) => s.replace(/<[^>]+>/g, "");
const shortUrl = (u: string) => u.replace(/^https?:\/\//, "").replace(/\/$/, "");

export function Stage({ d, story, actions, help, setHelp, toast, toastFn }: Props) {
  const R = story.rounds;
  const right = d.revealed.filter((i) => d.majorityOf(R[i].id) === R[i].correct).length;
  const voted = d.revealed.filter((i) => d.majorityOf(R[i].id) !== null).length;
  return (
    <div id="app">
      <header id="top">
        <div id="brand"><img className="logo" src={logo} alt="UiPath" /><span className="sep" /><span className="muted">Product Fit Live</span></div>
        <Journey d={d} story={story} onGo={actions.goScreen} />
        <div id="meta">
          <ModeBadge mode={d.mode} onClick={d.mode === "signin" || d.mode === "offline" ? actions.signIn : actions.toggleLive} />
          <div className="pillm" title="Voters joined">👥 {d.players}</div>
          <div className="pillm" title="Rounds where the room's majority was right">Room: {right}/{voted}</div>
        </div>
      </header>
      <main id="stage"><Screen d={d} story={story} actions={actions} toastFn={toastFn} /></main>
      <footer id="bottom">
        <div id="collected">{d.pieces.length ? d.pieces.map((n) => <span className="mini" key={n}>{n}</span>) : <span>The {story.company.name} product map fills in as you decide…</span>}</div>
        <button className="navbtn" onClick={actions.prev}>◀ Back</button>
        <button className="navbtn" onClick={actions.next}>Next ▶</button>
        <div className="keys"><kbd>?</kbd> help</div>
      </footer>
      {toast && <div id="toast">{toast}</div>}
      {help && <Help onClose={() => setHelp(false)} />}
    </div>
  );
}

function ModeBadge({ mode, onClick }: { mode: Mode; onClick: () => void }) {
  const m: Record<Mode, [string, string, string]> = {
    connecting: ["man", "Connecting…", "Connecting to UiPath"],
    signin: ["signin", "🔐 Sign in to go live", "Sign in with your UiPath account (needs the presenter folder role)"],
    live: ["live", "● LIVE", "Counting votes from the vote app. L switches to manual."],
    demo: ["live", "▶ DEMO", "Demo mode: a simulated audience votes. Nothing is sent to UiPath."],
    degraded: ["degraded", "⚠ DEGRADED", "Data Fabric calls are failing. Votes may lag. Press L for manual (Zoom/Teams poll)."],
    manual: ["man", "MANUAL", "Type the counts from the Zoom/Teams poll. L returns to live."],
    offline: ["man", "OFFLINE · MANUAL", "Data Fabric unreachable. Click to retry."]
  };
  const [cls, label, title] = m[mode];
  return <button id="mode" className={cls} title={title} onClick={onClick}>{label}</button>;
}

function Journey({ d, story, onGo }: { d: Derived; story: Story; onGo: (s: number) => void }) {
  const R = story.rounds, end = ROUND0 + R.length;
  const pills: [string, number][] = [["Start", 0], ...R.map((r, i) => [r.stage, ROUND0 + i] as [string, number]), ["Your map", end]];
  return (
    <nav id="journey">
      {pills.map(([n, si]) => {
        const s = d.cur.s;
        const now = s === si || (si === 0 && s < ROUND0) || (si === end && s > si);
        const done = !now && s > si && !(si === 0 && s < ROUND0);
        return <button key={si} className={`pill ${now ? "now" : done ? "done" : ""}`} onClick={() => onGo(si)}>{n}</button>;
      })}
    </nav>
  );
}

function Qr({ url, size }: { url: string; size: number }) {
  const [src, setSrc] = useState("");
  useEffect(() => { QRCode.toDataURL(url, { margin: 1, width: size, color: { dark: "#0d1117", light: "#ffffff" } }).then(setSrc).catch(() => setSrc("")); }, [url, size]);
  return <div className="qr" style={{ width: size + 20, height: size + 20 }}>{src ? <img src={src} width={size} height={size} alt={`QR code for ${url}`} /> : <span className="muted mono">{shortUrl(url)}</span>}</div>;
}

function JoinPanel({ players, toastFn }: { players: number; toastFn: (m: string) => void }) {
  const copy = () => navigator.clipboard?.writeText(cfg.voteUrl).then(() => toastFn("Vote link copied: paste it in the Zoom/Teams chat")).catch(() => toastFn(cfg.voteUrl));
  return (
    <div className="joinbox">
      <Qr url={cfg.voteUrl} size={200} />
      <div>
        <div className="kicker">Vote from your phone or a browser tab</div>
        <div className="joinurl mono">{shortUrl(cfg.voteUrl)}</div>
        <button className="navbtn" onClick={copy} style={{ marginTop: 10 }}>Copy link for chat</button>
        <div className="joincount"><b>{players}</b> joined</div>
      </div>
    </div>
  );
}

function Screen({ d, story, actions, toastFn }: { d: Derived; story: Story; actions: Actions; toastFn: (m: string) => void }) {
  const R = story.rounds, sc = d.screen;

  if (sc.t === "title") return (
    <div className="screen"><div className="title-grid">
      <div className="title-wrap">
        <div className="kicker">{story.event.name} · {story.event.date}</div>
        <h1>One bank.<br />Eight decisions.<br /><span className="accent">You pick the product.</span></h1>
        <p className="lead">An interactive journey through UiPath's newest products, told through the story of a US bank that has to go AI-first in 12 months.</p>
        <p className="lead" style={{ marginTop: 8, color: "var(--ink)" }}>{story.event.speakers}</p>
        <div className="legend">{KEYS.map((k) => <div className="chip" key={k}><div className="dot" style={{ background: `var(--${k})` }} />{k}</div>)}<div className="chip muted">Vote in the browser: link in the chat</div></div>
      </div>
      <JoinPanel players={d.players} toastFn={toastFn} />
    </div></div>
  );

  if (sc.t === "org") { const c = story.company; return (
    <div className="screen">
      <div className="kicker">Meet our company</div>
      <h2>{c.name}</h2>
      <p className="lead">{c.blurb}</p>
      <div className="grid facts">{c.facts.map((f) => <div className="card fact" key={f.l}><div className="n">{f.n}</div><div className="l">{f.l}</div></div>)}</div>
      <div className="quote">"<H html={c.quote} />"<span className="who">{c.quoteWho}</span></div>
      <div className="hint" style={{ marginTop: "auto" }}>{c.disclaimer}</div>
    </div>
  ); }

  if (sc.t === "lens") return <Lens story={story} />;

  if (sc.t === "round") return <Round r={R[sc.i!]} i={sc.i!} n={R.length} d={d} actions={actions} layers={story.layers} />;

  if (sc.t === "map") {
    const rightN = d.revealed.filter((i) => d.majorityOf(R[i].id) === R[i].correct).length;
    let delay = 0;
    return (
      <div className="screen">
        <div className="kicker">The finale</div>
        <h2>The {story.company.name} setup <span className="accent">you</span> designed</h2>
        <div className="map" style={{ gridTemplateColumns: `repeat(${story.layers.length}, minmax(0, 1fr))` }}>{story.layers.map((L, li) => (
          <div className="layer" key={L}><h4>{L}</h4>
            {R.flatMap((r) => r.pieces.filter((p) => p.L === li).map((p) => (
              <div key={p.n} className={`piece ${p.tw ? "tw" : ""}`} style={{ animationDelay: `${delay++ * 0.18}s` }}>{p.n}<small>{p.s}{p.tw ? " · plot twist" : ""}</small></div>
            )))}
          </div>
        ))}</div>
        <div className="outcome">
          <div className="card fact"><div className="n accent">{rightN}/{R.length}</div><div className="l">rounds the room got right</div></div>
          {story.outcome.map((o) => <div className="card fact" key={o.l}><div className="n">{o.n}</div><div className="l">{o.l}</div></div>)}
        </div>
      </div>
    );
  }

  if (sc.t === "leaders") {
    const lb = d.leaders, top = lb.slice(0, 3), rest = lb.slice(3, 10), order = [top[1], top[0], top[2]];
    const medal = ["🥈", "🥇", "🥉"], h = [150, 200, 120];
    if (!lb.length) return <div className="screen"><div className="kicker">Top Architects</div><h2>No votes yet</h2><p className="lead">Go live and run a round to see the leaderboard here.</p></div>;
    return (
      <div className="screen">
        <div className="kicker">Top Architects</div>
        <h2>The sharpest product pickers on the call</h2>
        <div className="podium">{order.map((p, i) => p
          ? <div className="pod" key={p.id} style={{ animationDelay: `${[0.6, 1.2, 0][i]}s` }}><div className="pnick">{medal[i]} {p.nick}</div><div className="pscore">{p.score}/{R.length}</div><div className="pbar" style={{ height: h[i] }}>#{p.rank}</div></div>
          : <div className="pod empty" key={i} />)}</div>
        {rest.length > 0 && <div className="restlist">{rest.map((p) => <div className="rrow" key={p.id}><span className="mono">#{p.rank}</span> {p.nick} <b>{p.score}</b></div>)}</div>}
        <div className="hint">{lb.length} players · ties broken by fastest correct answers</div>
      </div>
    );
  }

  // close
  return (
    <div className="screen"><div className="title-wrap">
      <div className="kicker">Take it home</div>
      <h1>{story.close.headline[0]}<br /><span className="accent">{story.close.headline[1]}</span></h1>
      <div className="grid closegrid">
        <div className="card"><h3 style={{ marginBottom: 12 }}>The decision lens</h3>
          {story.lens.map((l, i) => <div key={l.q} className="lensrow"><span className="mono accent">Q{i + 1}</span> <b>{l.q}</b><br /><H className="muted" html={l.a} /></div>)}
        </div>
        <div className="card cheat">
          <Qr url={cfg.cheatsheetUrl} size={190} />
          <h3>Get the cheat sheet</h3>
          <p className="mono">{shortUrl(cfg.cheatsheetUrl)}</p>
          <button className="navbtn" onClick={() => navigator.clipboard?.writeText(cfg.cheatsheetUrl).then(() => toastFn("Cheat sheet link copied for the chat"))}>Copy link for chat</button>
        </div>
      </div>
      <p className="lead" style={{ marginTop: 22 }}>{story.close.thanks}</p>
    </div></div>
  );
}

function Lens({ story }: { story: Story }) {
  const [open, setOpen] = useState<Record<number, boolean>>({});
  return (
    <div className="screen">
      <div className="kicker">Your decision lens</div>
      <h2>Five questions before you pick any product</h2>
      <p className="lead">Keep these in mind. Every round comes back to one of them.</p>
      <div className="grid lens">{story.lens.map((l, i) => (
        <button className="card" key={l.q} onClick={() => setOpen((o) => ({ ...o, [i]: !o[i] }))}>
          <div className="num">Q{i + 1}</div><div className="q">{l.q}</div>
          {/* Blur the answer itself (not an overlay), so a two-line question is never covered. */}
          <H as="div" className={`a ${open[i] ? "" : "hidden-a"}`} html={l.a} />
        </button>
      ))}</div>
      <div className="hint">The answers stay hidden for now. They unlock in the finale. (Click a card to peek.)</div>
    </div>
  );
}

function Round({ r, i, n, d, actions, layers }: { r: StoryRound; i: number; n: number; d: Derived; actions: Actions; layers: string[] }) {
  const ph = d.phase;
  const head = <div className="kicker">Round {i + 1} of {n} · {r.stage}</div>;

  if (ph === "scene") {
    const [name, role] = r.who.split(" · ");
    const initials = name.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
    return (
      <div className="screen">{head}<h2>{r.title}</h2>
        <div className="scene">
          <ul className="facts-list">{r.facts.map((f) => <H as="li" key={f} html={f} />)}</ul>
          <figure className="problem-quote">
            <H as="p" className="pq-text" html={r.quote} />
            <figcaption className="persona"><span className="avatar">{initials}</span><span><b>{name}</b>{role && <span className="role"> · {role}</span>}</span></figcaption>
          </figure>
        </div>
        {r.scene && <SceneInfographic s={r.scene} />}
        <H as="div" className="ask" html={r.question} />
      </div>
    );
  }

  if (ph === "vote") {
    const tot = totalOf(d.counts(r.id)), left = d.voteLeft(r.id);
    return (
      <div className="screen">{head}
        <h2>{strip(r.question)} <span className="votecount">{tot} vote{tot === 1 ? "" : "s"}</span>
          <button className={`votetimer ${left === 0 ? "done" : ""}`} title="Restart (R)" onClick={actions.restartVote}>{left}</button></h2>
        <Options r={r} d={d} mode="vote" actions={actions} />
        <div className="hint">{d.live && cfg.demo ? <>Demo: the simulated audience is voting. Press <kbd>→</kbd> to close voting and reveal.</> : d.live ? <>Voting is open in the vote app. Press <kbd>→</kbd> to close voting and reveal.</> : <>Manual mode: type the counts from the Zoom/Teams poll (or <kbd>1</kbd>–<kbd>4</kbd>). Press <kbd>→</kbd> to reveal.</>}</div>
      </div>
    );
  }

  if (ph === "reveal" || ph === "demo") {
    const m = d.majorityOf(r.id);
    return (
      <div className={`screen ${ph === "demo" ? "static" : ""}`}>{head}
        <h2>Best fit: {r.options[r.correct].l}
          {m !== null && (m === r.correct ? <span className="verdict y">✓ The room got it</span> : <span className="verdict n">✗ The room picked {m}</span>)}</h2>
        <div className="optwrap">{ph === "demo" ? <Demo name={r.demo!} /> : <Options r={r} d={d} mode="reveal" actions={actions} />}</div>
        <div className="why">{r.why.map((w) => <H as="div" className="card" key={w} html={w} />)}</div>
      </div>
    );
  }

  return (
    <div className="screen"><div className="twist-grid">
      <div className="twist">{head}<span className="bolt">⚡ PLOT TWIST</span>
        <div className="prompt">{r.twist.p}</div>
        {ph === "twistAns"
          ? <div className="ans"><div className="big">→ {r.twist.a}</div><p>{r.twist.d}</p></div>
          : <p className="hint" style={{ marginTop: 22, fontSize: 15 }}>Does the answer change? Ask the chat, then press <kbd>→</kbd>.</p>}
      </div>
      <TwistMap r={r} layers={layers} answered={ph === "twistAns"} />
    </div></div>
  );
}

/** Plot-twist side panel: this round's pick, then the piece the twist adds (hidden until the answer step). */
function TwistMap({ r, layers, answered }: { r: StoryRound; layers: string[]; answered: boolean }) {
  const picks = r.pieces.filter((p) => !p.tw), adds = r.pieces.filter((p) => p.tw);
  return (
    <div className="tw-map">
      <div className="sv-cap">How the map grows</div>
      <div className="tw-label">This round's pick</div>
      {picks.map((p) => <div className="tw-pick" key={p.n}><b>{p.n}</b><span>{p.s} · {layers[p.L]}</span></div>)}
      <div className="tw-link"><span className="tw-arrow" /><span className="tw-tag">⚡ plot twist</span></div>
      {adds.map((p) => answered
        ? <div className="tw-new added" key={p.n}><b>+ {p.n}</b><span>{p.s}</span><span className="tw-layer">Added to: {layers[p.L]}</span></div>
        : <div className="tw-new pending" key={p.n}><span className="tw-q">?</span><span>Does the map change?</span></div>)}
    </div>
  );
}

/** Problem-only infographic under a round's scene. Must never hint at the answer. */
function SceneInfographic({ s }: { s: SceneInfo }) {
  const v = s.viz;
  let body;
  if (v.kind === "lanes") {
    // A step that not every team mentions is where the versions disagree.
    const common = new Set(v.lanes[0]?.steps.filter((st) => v.lanes.every((l) => l.steps.includes(st))));
    body = <div className="sv-lanes">{v.lanes.map((l) => (
      <div className="sv-lane" key={l.name}><span className="sv-lname">{l.name}</span>
        <div className="sv-steps">{l.steps.map((st, i) => <Fragment key={st + i}>{i > 0 && <span className="sv-arrow">→</span>}<span className={`sv-step ${common.has(st) ? "" : "odd"}`}>{st}</span></Fragment>)}</div>
      </div>
    ))}</div>;
  } else if (v.kind === "hub") {
    // Several sources funnelled by hand into one place.
    body = <div className="sv-hub">
      <div className="sv-hub-src">{v.sources.map((x) => <div className="sv-hub-card" key={x.name}><b>{x.name}</b><span>{x.note}</span></div>)}</div>
      <div className="sv-hub-arrows">{v.sources.map((x) => <span key={x.name} className="sv-hub-arrow" />)}</div>
      <div className="sv-hub-card sv-hub-target"><b>{v.target.name}</b><span>{v.target.note}</span></div>
    </div>;
  } else if (v.kind === "pages") {
    body = <div className="sv-pages">{v.groups.map((g, gi) => (
      <div className={`sv-pgroup ${g.hot ? "hot" : ""}`} key={g.l}>
        <div className="sv-psq">{Array.from({ length: g.n }, (_, i) => <i key={i} style={{ animationDelay: `${0.2 + gi * 0.08 + i * 0.01}s` }} />)}</div>
        <div className="sv-plabel"><b>{g.n}</b> {g.l}</div>
      </div>
    ))}</div>;
  } else if (v.kind === "tree") {
    body = <div className="sv-tree">
      <div className="sv-tree-root">{v.root}</div>
      <div className="sv-tree-stem" />
      <div className="sv-tree-node"><span className="sv-tree-diamond" />{v.decision}</div>
      <div className="sv-tree-leaves">{v.leaves.map((x) => (
        <div className={`sv-tree-leaf ${x.hot ? "hot" : ""}`} key={x.l}><div className="n">{x.n}</div><b>{x.l}</b><span>{x.note}</span></div>
      ))}</div>
    </div>;
  } else if (v.kind === "journey") {
    body = <div className="sv-journey">
      <div className="sv-jtrack">{v.stages.map((x, i) => {
        const handoff = i > 0 && x.who !== v.stages[i - 1].who;
        return (
          <Fragment key={x.l}>
            {i > 0 && <div className="sv-jlink"><span className="sv-jdays" /><span className="sv-jrail">{handoff && <span className="sv-jhand" title="Handoff">⇄</span>}</span></div>}
            <div className={`sv-jstop ${x.hot ? "hot" : ""}`}><span className="sv-jdays">{x.days} {x.days === 1 ? "day" : "days"}</span><span className="sv-jrail"><span className="sv-jdot" /></span><b>{x.l}</b><span className="sv-jwho">{x.who}</span></div>
          </Fragment>
        );
      })}</div>
      <div className="sv-jend">{v.end} <span className="sv-key"><span className="sv-jhand">⇄</span> handoff between teams</span></div>
    </div>;
  } else if (v.kind === "incident") {
    body = <div className="sv-inc">{v.events.map((x) => (
      <div className={`sv-inc-row ${x.sev ? "sev" : ""}`} key={x.t}><span className="sv-inc-t">{x.t}</span><span className="sv-inc-dot" /><span className="sv-inc-l">{x.l}</span></div>
    ))}</div>;
  } else if (v.kind === "systems") {
    body = <div className="sv-systems">{v.systems.map((x, i) => (
      <div className="sv-sysw" key={x.name}>
        {i > 0 && <span className="sv-neq">≠</span>}
        <div className={`sv-sys ${x.stale ? "stale" : "fresh"}`}><div className="sv-sname">{x.name}</div><div className="sv-sval">{x.value}</div><div className="sv-stag">{x.stale ? "Out of date" : "Source of change"}</div></div>
      </div>
    ))}</div>;
  } else {
    body = <div className="sv-check">{v.items.map((x) => (
      <div className={`sv-item ${x.state}`} key={x.l}><span className="sv-ico">{x.state === "missing" ? "✗" : "◐"}</span>{x.l}<span className="sv-state">{x.state === "missing" ? "Missing" : "Partial"}</span></div>
    ))}</div>;
  }
  return (
    <div className="sviz">
      <div className="sv-stats">{s.stats.map((x) => <div className="sv-stat" key={x.l}><div className="n">{x.n}</div><div className="l">{x.l}</div></div>)}</div>
      <div className="sv-viz"><div className="sv-cap">{v.caption}{v.kind === "lanes" && <span className="sv-key"><i /> step only some teams mention</span>}</div>{body}</div>
    </div>
  );
}

function Options({ r, d, mode, actions }: { r: StoryRound; d: Derived; mode: "vote" | "reveal"; actions: Actions }) {
  const x = d.counts(r.id), tot = totalOf(x), manualEdit = !d.live && mode === "vote";
  return (
    <div className="opts">{KEYS.map((k) => {
      const o = r.options[k], pct = tot ? Math.round((x[k] * 100) / tot) : 0;
      const cls = mode === "reveal" ? (k === r.correct ? "right" : "wrong") : "";
      return (
        <div className={`opt ${cls}`} key={k}>
          <div className="k" style={{ background: `var(--${k})` }}>{k}</div>
          {cls === "right" ? <div className="badge">BEST FIT</div>
            : manualEdit ? <input className="cnt-in" type="number" min={0} aria-label={`Votes for ${k}`} value={x[k]} onChange={(e) => actions.setManual(r.id, k, Number(e.target.value))} />
            : <div className="cnt">{x[k]}</div>}
          <div className="lbl">{o.l}</div><div className="sub">{o.s}</div><div className="cons">{o.c}</div>
          <div className="pct">{tot ? pct + "%" : ""}</div>
          <div className="bar" style={{ width: `${pct}%`, background: `var(--${k})` }} />
        </div>
      );
    })}</div>
  );
}

/** Demo clip: tries media/<name>.mp4, then .gif, then shows a placeholder slot. */
function Demo({ name }: { name: string }) {
  const [stage, setStage] = useState<"mp4" | "gif" | "none">("mp4");
  useEffect(() => setStage("mp4"), [name]);
  const base = `media/${name}`;
  return (
    <div className="demo-overlay">
      {stage === "mp4" && <video key="v" src={`${base}.mp4`} autoPlay loop muted playsInline onError={() => setStage("gif")} />}
      {stage === "gif" && <img key="g" src={`${base}.gif`} alt="" onError={() => setStage("none")} />}
      {stage === "none" && <div className="demo-missing"><div className="kicker">Demo slot</div><h3>Recording pending: {name}</h3><p className="muted">Add apps/presenter/public/media/{name}.mp4</p></div>}
    </div>
  );
}

function Help({ onClose }: { onClose: () => void }) {
  return (
    <div id="help" onClick={onClose}><div className="card">
      <h3 style={{ marginBottom: 10 }}>Presenter controls</h3>
      <kbd>→</kbd> / <kbd>Space</kbd> next step · <kbd>←</kbd> back · <kbd>Home</kbd> start<br />
      <kbd>L</kbd> switch <b>Live</b> (vote app) ↔ <b>Manual</b> (Zoom/Teams poll counts)<br />
      Manual: type counts on each option, or <kbd>1</kbd>–<kbd>4</kbd> +1 · <kbd>Shift</kbd>+<kbd>1</kbd>–<kbd>4</kbd> −1 · <kbd>0</kbd> clear round<br />
      <kbd>R</kbd> restart the {VOTE_SECS}s vote countdown (or click it)<br />
      <kbd>S</kbd> simulate 40 votes (test mode only, during a vote)<br />
      Add <span className="mono">?demo</span> to the URL for a self-running demo with a simulated audience (<span className="mono">?demo=60</span> for 60 voters)<br />
      <kbd>X</kbd> twice quickly → reset the session (new epoch; phones rejoin)<br />
      <kbd>Shift</kbd>+<kbd>P</kbd> purge stored data from earlier sessions<br />
      <kbd>F</kbd> fullscreen · <kbd>Esc</kbd> close<br />
      <span className="muted" style={{ fontSize: 13 }}>Voters join from the link on the title slide. Paste it in the chat.</span>
    </div></div>
  );
}
