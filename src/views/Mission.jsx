/** A mission or a playground: task and terminal on the left, interchangeable views on the right, playback in between. */
import { useCallback, useEffect, useRef, useState } from "react";
import { Button, Rich } from "../components/Bits.jsx";
import { Editor, Terminal, prompt } from "../components/Terminal.jsx";
import { PEOPLE } from "../game/missions/index.js";
import { cardById } from "../game/cards.js";
import { Play, answers } from "../game/play.js";
import { after, finish, mark } from "../game/progress.js";
import { Track, readTime } from "../game/track.js";
import { clone } from "../sim/core.js";
import { Card } from "../panels/Book.jsx";
import { Frames, swap } from "../panels/Frames.jsx";
import { panels } from "../panels/ids.js";

const HINT = ["Give me a hint", "Another hint", "Show the command", "Show the full answer"];
const begin = (m, at) => { const play = new Play(m, { at }); return { play, track: new Track(play.sim.s, at ? `Welcome back. You are on step ${at + 1}.` : undefined) }; };

function Task({ m, play, said, onHint, onRewind, onAgain, go }) {
  const st = play.step, who = PEOPLE[m.from], n = m.steps?.length ?? 0, [open, setOpen] = useState(null), next = after(m.id);
  if (!m.steps) return <article className="slip"><h1>{m.title}</h1><p><Rich text={m.scene} /></p><div className="acts"><Button kind="small" onClick={onAgain}>Start over</Button></div></article>;
  return <article className="slip"><header><h1>{m.title}</h1><ol className="stops" aria-label={`Step ${Math.min(play.i + 1, n)} of ${n}`}>{m.steps.map((_, i) => <li key={i} className={i < play.i ? "done" : i === play.i ? "on" : ""} />)}</ol></header>
    {(play.i === 0 || play.won) && !play.won && <p className="scene"><b>{who[0]}, {who[1].toLowerCase()}:</b> <Rich text={m.scene} /></p>}
    {said && <p className={`said ${said.kind}`} aria-live="polite"><Rich text={said.text} /></p>}
    {play.won ? <><h2>Mission complete.</h2><p>{play.asked ? `With ${play.asked} ${play.asked === 1 ? "hint" : "hints"}. ` : "Without a single hint. "}The views and the terminal stay open, so look around.</p><div className="acts">{next ? <Button kind="main" onClick={() => go(`m/${next.id}`)}>Next: {next.title}</Button> : <Button kind="main" onClick={() => go("")}>Back to the station</Button>}<Button onClick={onAgain}>Play again</Button></div></> : <>
      <p className="count">Step {play.i + 1} of {n}</p><h2><Rich text={st.goal} /></h2>
      {!m.solo && <div className="chips">{st.cards.map(c => <button type="button" key={c} aria-expanded={open === c} onClick={() => setOpen(open === c ? null : c)}>{c}</button>)}</div>}{!m.solo && open && st.cards.includes(open) && <Card c={cardById[open]} />}
      {play.hints > 0 && <ul className="hints">{st.hints.slice(0, play.hints).map((h, i) => <li key={i}><Rich text={h} /></li>)}</ul>}
      {play.hints > 3 && <div className="answer">{answers(st, play.sim.s).map((a, i) => typeof a === "string" ? <code key={i}>{a}</code> : <div key={i}><p>Put this into <code>{a.edit}</code>:</p><pre>{a.text}</pre></div>)}</div>}
      <div className="acts">{play.hints <= 3 && <Button kind="small" onClick={onHint} title="F1">{HINT[play.hints]}</Button>}<Button kind="small ghost" onClick={onRewind} title="Back to the start of this step">Rewind step</Button></div></>}</article>;
}

export function Mission({ m, p, update, set, go, calm }) {
  const free = !m.steps, [G, setG] = useState(() => begin(m, free ? 0 : Math.min(p.at[m.id] ?? 0, m.steps.length - 1))), { play, track } = G, [, bump] = useState(0);
  const [log, setLog] = useState([]), [at, setAt] = useState(0), [run, setRun] = useState(false), [said, setSaid] = useState(null), [edit, setEdit] = useState(null), [open, setOpen] = useState(() => { const L = (p.settings.pin ?? m.view).filter(v => panels.includes(v)); return L.length ? L : m.view; }), term = useRef(null), past = useRef([]);
  const last = track.frames.length - 1, live = at === last, pace = p.settings.pace, instant = pace === "off";
  useEffect(() => { if (!run) return; if (at >= last) { setRun(false); return; } const t = setTimeout(() => setAt(a => Math.min(a + 1, last)), readTime(track.frames[at].text, pace)); return () => clearTimeout(t); }, [run, at, last, pace, track]);
  const seek = useCallback(i => { setRun(false); setAt(Math.max(0, Math.min(i, track.frames.length - 1))); }, [track]);
  /** Takes in what one line did: the recording, what was said, and the save. */
  const take = r => {
    const from = track.push(r.line, r.frames, r.code); if (r.note) track.push("", [{ text: r.note, s: clone(play.sim.s) }]);
    const all = track.frames.length - 1; if (instant || all === from) { setAt(all); setRun(false); } else { setAt(from); setRun(true); }
    if (r.done?.length) { setSaid({ kind: "good", text: r.done.map(d => d.why).join(" ") + (r.note ? ` ${r.note}` : "") }); if (r.won) update(q => finish(q, m.id, play.asked)); else update(q => mark(q, m.id, play.i)); } else setSaid(r.near ? { kind: "near", text: r.near } : null);
  };
  const type = line => {
    const before = prompt(play.sim.s); if (!line.trim()) { setLog(L => [...L, { p: before, line, out: [] }]); return; }
    const r = play.run(line); setLog(L => r.clear ? [] : [...L.slice(-200), { p: before, line, out: r.out }]); if (r.editor) setEdit(r.editor); take(r); bump(n => n + 1);
  };
  const save = (path, text) => { take(play.save(path, text)); setEdit(null); setTimeout(() => term.current?.focus()); };
  const act = { run: line => { type(line); term.current?.focus(); }, type: t => term.current?.type(t), edit: path => setEdit({ path, text: play.sim.s.files[path] ?? "" }) };
  const hint = () => { play.hint(); bump(n => n + 1); }, rewind = () => { track.push("", [{ text: "Back to the start of this step.", s: clone(play.rewind()) }]); setAt(track.frames.length - 1); setRun(false); setEdit(null); setSaid(null); setLog(L => [...L, { line: null, out: [{ t: "Rewound to the start of this step.", c: "dim" }] }]); term.current?.focus(); };
  const again = () => { setG(begin(m, 0)); setAt(0); setRun(false); setLog([]); setSaid(null); setEdit(null); if (!free) update(q => mark(q, m.id, 0)); };
  const arrange = L => { setOpen(L); if (p.settings.pin) set({ pin: L }); };
  const keys = useRef(null); keys.current = e => {
    if (e.key === "F1") { e.preventDefault(); if (play.step) hint(); } else if (e.key === "F2") { e.preventDefault(); if (!open.includes("book")) arrange(open.length > 1 ? swap(open, open.length - 1, "book") : [...open, "book"]); }
    else if (e.altKey && !e.ctrlKey && e.key === "ArrowLeft") { e.preventDefault(); seek(at - 1); } else if (e.altKey && !e.ctrlKey && e.key === "ArrowRight") { e.preventDefault(); seek(at + 1); } else if (e.altKey && !e.ctrlKey && /^Digit[1-5]$/.test(e.code)) { e.preventDefault(); arrange(swap(open, 0, panels[+e.code[5] - 1])); }
  };
  useEffect(() => { const f = e => keys.current(e); window.addEventListener("keydown", f); return () => window.removeEventListener("keydown", f); }, []);
  const f = track.frames[Math.min(at, last)];
  return <main className="desk"><section className="left"><nav className="bar"><Button kind="ghost" onClick={() => go("")}>Station</Button></nav><Task key={`${play.i}`} {...{ m, play, said, go }} onHint={hint} onRewind={rewind} onAgain={again} />{edit ? <Editor key={edit.path} file={edit} onSave={save} onClose={() => { setEdit(null); setTimeout(() => term.current?.focus()); }} /> : <Terminal ref={term} log={log} s={play.sim.s} past={past} onRun={type} />}</section>
    <section className="right"><div className={`player ${live ? "" : "back"}`}><div className="keys"><button type="button" aria-label="One move back" title="Alt+Left" disabled={at === 0} onClick={() => seek(at - 1)}>◀</button><button type="button" aria-label={run ? "Pause" : "Play this command again"} onClick={() => { if (run) setRun(false); else { if (live) setAt(track.frames.findIndex(x => x.group === f.group)); setRun(true); } }}>{run ? "❚❚" : "▶"}</button><button type="button" aria-label="One move forward" title="Alt+Right" disabled={live} onClick={() => seek(at + 1)}>▶❘</button></div>
      <div className="tell"><p className="which">{f.line ? <code>{f.line}</code> : "Scene"}{f.of > 1 && ` move ${f.n} of ${f.of}`}</p><p className="what" key={at} aria-live="polite">{f.text}</p></div>
      <div className="when">{!live && !run && <Button kind="small main" onClick={() => seek(last)}>Back to now</Button>}<label>Playback <select id="pace" value={pace} onChange={e => set({ pace: e.target.value })}><option value="normal">normal</option><option value="slow">slow</option><option value="off">off</option></select></label></div>
      <input id="scrub" type="range" min="0" max={Math.max(last, 1)} value={at} disabled={!last} onChange={e => seek(+e.target.value)} aria-label="Every move so far" /></div>
      <Frames open={open} setOpen={arrange} pinned={!!p.settings.pin} onPin={() => set({ pin: p.settings.pin ? null : open })} s={f.s} prev={track.frames[at - 1]?.s ?? null} {...{ track, at, seek, live, act, set, calm }} step={play.step} solo={m.solo} settings={p.settings} /></section></main>;
}
