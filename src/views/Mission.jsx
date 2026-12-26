/** A mission, a playground or the tutorial: everything to read is in one card on the left, the map is on the right. */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button, Icon, Rich } from "../components/Bits.jsx";
import { Editor, Terminal, prompt } from "../components/Terminal.jsx";
import { cardById } from "../game/cards.js";
import { Play, answers } from "../game/play.js";
import { Tour } from "../components/Tour.jsx";
import { after, finish, helped, mark, next as upNext } from "../game/progress.js";
import { goalOf, nextOf, peek } from "../game/live.js";
import { Track, readTime, touched } from "../game/track.js";
import { clone } from "../sim/core.js";
import { Card } from "../panels/Book.jsx";
import { Drawer } from "../panels/Drawer.jsx";
import { Places } from "../panels/Map.jsx";

const HINT = ["Give me a hint", "Another hint", "Show the command", "Show the full answer"];
const begin = (m, at) => { const play = new Play(m, { at }); return { play, track: new Track(play.sim.s, at ? `Welcome back. You are on step ${at + 1}.` : undefined) }; };

/** The one thing to do next, spelled out. */
function Next({ todo, editing }) {
  if (!todo) return <div className="next off"><b>Next</b><p>The step can't be finished from here. Press “Start step over” below.</p></div>;
  const a = todo.do, file = typeof a !== "string", inside = file && editing === a.edit;
  return <div className="next"><b>Next{todo.of > 1 && <span> {todo.at} of {todo.of}</span>}</b>
    {inside ? <p>Make the file look like this, then press Save:</p> : editing ? <p>Close the editor with Esc. Then type this and press Enter:</p> : <p>Type this in the terminal and press Enter:</p>}
    {inside ? <pre>{a.text}</pre> : <code>{file ? `edit ${a.edit}` : a}</code>}</div>;
}

/** What to do now. Always on top, always the biggest text. Help stays one quiet line below it. */
function Task({ m, p, play, goal, tell, todo, editing, onHint, onRewind, onAgain, go }) {
  const st = play.step, [open, setOpen] = useState(null), next = m.guide ? upNext(p) : after(m.id), flip = k => setOpen(open === k ? null : k);
  if (!m.steps) return <article className="slip" data-tour="task"><h2>{m.title}</h2><p className="scene"><Rich text={m.scene} /></p><div className="help"><button type="button" onClick={onAgain}>Start over</button></div></article>;
  if (play.won) return <article className="slip" data-tour="task"><h2>{m.guide ? "That was the tutorial." : "Mission complete."}</h2><p className="scene">{play.asked ? `With ${play.asked} ${play.asked === 1 ? "hint" : "hints"}.` : m.solo ? "Without a single hint." : "Every step is done."}</p><div className="acts">{next ? <Button kind="main" onClick={() => go(`m/${next.id}`)}>{m.guide ? "Go to" : "Next"}: {next.title}</Button> : <Button kind="main" onClick={() => go("")}>All missions</Button>}<Button kind="ghost" onClick={onAgain}>Play again</Button></div></article>;
  return <article className="slip" data-tour="task"><h2><Rich text={st.goal} /></h2>{play.i === 0 && <p className="scene"><Rich text={m.scene} /></p>}
    {tell ? <Next todo={todo} editing={editing} /> : m.solo && <div className="next solo"><b>Next</b><p>Work out the command yourself: this mission is a test. Stuck? Press “{HINT[Math.min(play.hints, 3)]}”.</p></div>}
    <div className="help">{!tell && play.hints <= 3 && <button type="button" onClick={onHint} title="F1">{HINT[play.hints]}</button>}{!m.solo && st.cards.map(c => <button type="button" key={c} aria-expanded={open === c} onClick={() => flip(c)}>What is <code>{c}</code>?</button>)}{!m.solo && goal?.moves.length > 0 && <button type="button" aria-expanded={open === "moves"} onClick={() => flip("moves")}>What has to happen?</button>}<button type="button" onClick={onRewind} title="Back to the start of this step">Start step over</button></div>
    {play.hints > 0 && <ul className="hints">{st.hints.slice(0, play.hints).map((h, i) => <li key={i}><Rich text={h} /></li>)}</ul>}
    {play.hints > 3 && <div className="answer">{answers(st, play.sim.s).map((a, i) => typeof a === "string" ? <code key={i}>{a}</code> : <div key={i}><p>Put this into <code>{a.edit}</code>:</p><pre>{a.text}</pre></div>)}</div>}
    {open === "moves" ? <ol className="todo">{goal.moves.slice(0, 7).map((t, i) => <li key={i}>{t}</li>)}{goal.moves.length > 7 && <li>and {goal.moves.length - 7} more</li>}</ol> : open && st.cards.includes(open) && <Card c={cardById[open]} />}</article>;
}

/** Under the prompt, while you type: what your line would do. */
const plan = (t, edit) => {
  const list = L => L.length > 1 ? <ol>{L.slice(0, L.length > 4 ? 3 : 4).map((x, i) => <li key={i}>{x}</li>)}{L.length > 4 && <li>and {L.length - 3} more</li>}</ol> : L[0], key = edit ? "Save" : "Enter";
  if (!t || (!t.ok && t.open)) return null; const [kind, top, text] = !t.ok ? ["not", "Git would not accept this yet", t.said] : t.opens ? ["", `${key} will do this`, `The editor opens with ${t.opens}.`] : t.wins ? ["wins", `${key} finishes the step`, list(t.moves)] : ["", `${key} will do this`, list(t.moves)];
  return <div className={`tell ${kind}`} aria-live="polite"><p className="which">{top}</p><div className="what">{text}</div></div>;
};
export function Mission({ m, p, update, set, go, calm }) {
  const free = !m.steps, [G, setG] = useState(() => begin(m, free || m.guide ? 0 : Math.min(p.at[m.id] ?? 0, m.steps.length - 1))), { play, track } = G, [, bump] = useState(0);
  const [log, setLog] = useState([]), [at, setAt] = useState(0), [run, setRun] = useState(false), [said, setSaid] = useState(null), [edit, setEdit] = useState(null), [side, setSide] = useState(null), [view, setView] = useState("now"), [touring, setTouring] = useState(!!m.guide), term = useRef(null), past = useRef([]), [line, setText] = useState(""), [draft, setDraft] = useState(null);
  const last = track.frames.length - 1, live = at === last, pace = p.settings.pace, instant = pace === "off";
  useEffect(() => { if (!run) return; if (at >= last) { setRun(false); return; } const t = setTimeout(() => setAt(a => Math.min(a + 1, last)), readTime(track.frames[at].text, pace)); return () => clearTimeout(t); }, [run, at, last, pace, track]);
  /** While you type, the pictures belong to the present again. */
  const setLine = v => { setText(v); setView("now"); setRun(false); setAt(track.frames.length - 1); };
  const goal = useMemo(() => goalOf(play), [play, play.i, play.start]); // eslint-disable-line
  const now = track.frames[last], try_ = useMemo(() => !live ? null : edit ? draft !== null ? peek(play, "", { path: edit.path, text: draft }) : null : line.trim() ? peek(play, line) : null, [play, live, edit, draft, line, now]);
  const tell = !m.solo && !free && !touring, todo = useMemo(() => tell ? nextOf(play) : null, [play, tell, play.i, now]); // eslint-disable-line
  const seek = useCallback(i => { setRun(false); setView("now"); setAt(Math.max(0, Math.min(i, track.frames.length - 1))); }, [track]);
  /** Takes in what one line did: the recording, what was said, and the save. */
  const take = r => {
    setView("now"); const from = track.push(r.line, r.frames, r.code); if (r.note) track.push("", [{ text: r.note, s: clone(play.sim.s) }]);
    const all = track.frames.length - 1; if (instant || all === from) { setAt(all); setRun(false); } else { setAt(from); setRun(true); }
    if (r.done?.length) { setSaid({ kind: "good", text: r.done.map(d => d.why).join(" ") + (r.note ? ` ${r.note}` : "") }); if (m.guide) { if (r.won) set({ toured: true }); } else if (r.won) update(q => finish(q, m.id, play.asked)); else update(q => mark(q, m.id, play.i)); } else setSaid(r.near && !r.editor ? { kind: "near", text: r.near } : null);
  };
  const openEditor = f => { setSide(null); setView("now"); setDraft(null); setEdit(f); setRun(false); setAt(track.frames.length - 1); };
  const type = line => {
    setText(""); const before = prompt(play.sim.s); if (!line.trim()) return;
    const r = play.run(line); setLog(L => r.clear ? [] : [...L.slice(-200), { p: before, line, out: r.out }]); take(r); if (r.editor) openEditor(r.editor); bump(n => n + 1);
  };
  const save = (path, text) => { take(play.save(path, text)); setEdit(null); setTimeout(() => term.current?.focus()); };
  const act = { run: line => { type(line); term.current?.focus(); }, type: t => term.current?.type(t), edit: path => openEditor({ path, text: play.sim.s.files[path] ?? "" }) };
  const hint = () => { const n = play.asked; play.hint(); if (m.solo && play.asked > n) update(q => helped(q, m.id)); bump(x => x + 1); }, rewind = () => { track.push("", [{ text: "Back to the start of this step.", s: clone(play.rewind()) }]); setAt(track.frames.length - 1); setRun(false); setEdit(null); setSaid(null); setLog(L => [...L, { line: null, out: [{ t: "Rewound to the start of this step.", c: "dim" }] }]); term.current?.focus(); };
  const again = () => { setG(begin(m, 0)); setAt(0); setRun(false); setText(""); setLog([]); setSaid(null); setEdit(null); if (m.guide) setTouring(true); else if (!free) update(q => mark(q, m.id, 0)); };
  const show = kind => setSide(d => d?.kind === kind ? null : { kind }), flip = () => { if (goal) { setView(v => v === "goal" ? "now" : "goal"); setRun(false); setAt(track.frames.length - 1); } };
  const leave = useCallback(() => { setTouring(false); if (!p.settings.toured) set({ toured: true }); }, [p.settings.toured]); // eslint-disable-line
  const keys = useRef(null); keys.current = e => {
    if (e.key === "F1") { e.preventDefault(); if (play.step && !tell) hint(); } else if (e.key === "F2") { e.preventDefault(); show("book"); } else if (e.key === "F3") { e.preventDefault(); flip(); } else if (e.key === "Escape" && side) { e.preventDefault(); setSide(null); term.current?.focus(); }
    else if (e.altKey && !e.ctrlKey && e.key === "ArrowLeft") { e.preventDefault(); seek(at - 1); } else if (e.altKey && !e.ctrlKey && e.key === "ArrowRight") { e.preventDefault(); seek(at + 1); }
  };
  useEffect(() => { const f = e => keys.current(e); window.addEventListener("keydown", f); return () => window.removeEventListener("keydown", f); }, []);
  const f = track.frames[Math.min(at, last)], planned = view === "now" && try_?.ok && try_.moved, far = view === "goal", mode = far ? "goal" : try_?.wins ? "wins" : planned ? "typing" : live ? "" : "past", n = m.steps?.length ?? 0, hit = try_ ? try_.ok ? try_.hit : [] : touched(play.start, now.s);
  const world = far ? goal.s : planned ? try_.s : f.s, fresh = live && !planned && !far, tools = [["key", "Map key"], ["book", "Commands"], ["history", "History"]];
  // Below the terminal, until you type again: what the last command did. The last word on a finished step replaces its moves.
  const ended = live && !run, good = ended && said?.kind === "good", note = last > 0 && (f.line || !live || said) && <div className={`note ${good ? "good" : live ? "" : "past"}`} aria-live="polite"><div>{!live && f.line && <p className="when">Earlier: <code>{f.line}</code></p>}<p>{good && <Icon name="check" />}{good ? <Rich text={said.text} /> : f.text}</p>{ended && said?.kind === "near" && <p className="near"><Rich text={said.text} /></p>}</div>
    <div className={"keys"}>{!live && !run && <Button kind="small main" onClick={() => seek(last)}>Back to now</Button>}<button type="button" aria-label="One move back" title="One move back (Alt+Left)" disabled={at === 0} onClick={() => seek(at - 1)}><Icon name="prev" /></button><button type="button" aria-label={run ? "Pause" : "Play this command again"} title={run ? "Pause" : "Play this command again"} onClick={() => { if (run) setRun(false); else { if (live) setAt(track.frames.findIndex(x => x.group === f.group)); setRun(true); } }}><Icon name={run ? "pause" : "play"} /></button><button type="button" aria-label="One move forward" title="One move forward (Alt+Right)" disabled={live} onClick={() => seek(at + 1)}><Icon name="next" /></button></div></div>;
  return <main className="desk"><header className="bar"><Button kind="small ghost" onClick={() => go("")}><Icon name="back" />All missions</Button><h1>{m.title}</h1>{n > 0 && <><ol className="stops" aria-hidden="true">{m.steps.map((_, i) => <li key={i} className={i < play.i ? "done" : i === play.i ? "on" : ""} />)}</ol><span className="count">{play.won ? "All steps done" : `Step ${play.i + 1} of ${n}`}</span></>}
      <div className="tools" data-tour="tools">{tools.map(([k, t]) => <Button key={k} kind="small ghost" aria-pressed={side?.kind === k} onClick={() => show(k)}>{t}</Button>)}</div></header>
    <section className="left"><Task key={`${play.i}`} {...{ m, p, play, goal, go, tell, todo }} editing={edit?.path} onHint={hint} onRewind={rewind} onAgain={again} /><div className="type" data-tour="shell">{edit ? <Editor key={edit.path} file={edit} onSave={save} onText={setDraft} onClose={() => { setEdit(null); setTimeout(() => term.current?.focus()); }}>{plan(try_, true)}</Editor> : <Terminal ref={term} log={log} s={play.sim.s} past={past} onRun={type} line={line} setLine={setLine} wins={!!try_?.wins} note={note}>{plan(try_)}</Terminal>}</div></section>
    <section className={`right ${mode}`}><div className="over"><h2>{far ? "The goal: your map after this step" : planned ? edit ? "Your map, if you save" : "Your map, if you press Enter" : live ? "Your map now" : "Your map, earlier"}</h2>
        {goal && <div className="switch" role="group" aria-label="Which map (F3)" data-tour="switch"><button type="button" aria-pressed={!far} onClick={() => { if (far) flip(); }}>Now</button><button type="button" aria-pressed={far} onClick={() => { if (!far) flip(); }}>Goal</button></div>}</div>
      <div className="sheet" data-tour="map"><Places s={world} real={far ? play.start : planned ? now.s : null} prev={far ? null : planned ? now.s : track.frames[at - 1]?.s ?? null} goal={goal?.hit ?? null} hit={far ? [] : hit} wins={!!try_?.wins} lit={far || planned || !f.line || (live && !run && f.still) ? [] : f.hit} line={try_ && !edit ? line : run ? f.line : ""} act={act} live={fresh} open={setSide} /></div>
      {side && <Drawer d={side} onClose={() => { setSide(null); term.current?.focus(); }} tour={() => m.guide ? (again(), setSide(null)) : go("tutorial")} s={world} live={fresh} step={play.step} solo={m.solo} {...{ track, at, seek, act }} />}</section>
    {touring && <Tour c={{ s: play.sim.s, peek: try_?.ok ? try_.s : null, goal: far }} busy={run} type={t => { setLine(t); term.current?.focus(); }} onEnd={leave} />}</main>;
}
