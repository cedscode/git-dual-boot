/** A mission or a playground: task and terminal on the left, on the right what you have, what you are typing, and where the step should end. */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button, Icon, Rich } from "../components/Bits.jsx";
import { Editor, Terminal, prompt } from "../components/Terminal.jsx";
import { cardById } from "../game/cards.js";
import { Play, answers } from "../game/play.js";
import { after, finish, mark } from "../game/progress.js";
import { goalOf, peek } from "../game/live.js";
import { PLACES, Track, readTime, touched } from "../game/track.js";
import { clone } from "../sim/core.js";
import { Card } from "../panels/Book.jsx";
import { Frames, swap } from "../panels/Frames.jsx";
import { panels } from "../panels/ids.js";
import { viewById } from "../panels/index.js";

const HINT = ["Give me a hint", "Another hint", "Show the command", "Show the full answer"];
const begin = (m, at) => { const play = new Play(m, { at }); return { play, track: new Track(play.sim.s, at ? `Welcome back. You are on step ${at + 1}.` : undefined) }; };

/** The places the step changes. Each gets its tick once you have changed it, or would with this line. */
function Compare({ goal, hit, typing, wins, edit }) {
  const name = Object.fromEntries(PLACES), odd = hit.filter(k => !goal.hit.includes(k));
  if (wins) return <div className="compare"><p className="finish">This finishes the step. {edit ? "Save the file." : "Press Enter."}</p></div>;
  return <div className="compare">{goal.hit.length ? <p>This step changes</p> : <p>{goal.moves.length ? "The pictures stay the same in this step." : "This step only asks or tries something. The pictures stay the same."}</p>}
    {goal.hit.length + odd.length > 0 && <ul>{goal.hit.map(k => { const on = hit.includes(k); return <li key={k} className={on ? "on" : ""}><Icon name={on ? "check" : "ring"} />{name[k]}<span className="hide">{on ? typing ? ", your line would" : ", changed" : ", not yet"}</span></li>; })}{odd.map(k => <li key={k} className="odd" title={`${typing ? "Your line would also change" : "You also changed"} this, but the goal does not`}><Icon name="close" />{name[k]}<span className="hide">, not part of the goal</span></li>)}</ul>}</div>;
}
function Task({ m, play, goal, said, onHint, onRewind, onAgain, go }) {
  const st = play.step, [open, setOpen] = useState(null), next = after(m.id);
  if (!m.steps) return <article className="slip"><p><Rich text={m.scene} /></p><div className="acts"><Button kind="small" onClick={onAgain}>Start over</Button></div></article>;
  return <article className="slip">{play.i === 0 && !play.won && <p className="scene"><Rich text={m.scene} /></p>}
    {said && <p className={`said ${said.kind}`} aria-live="polite"><Rich text={said.text} /></p>}
    {play.won ? <><h2>Mission complete.</h2><p>{play.asked ? `With ${play.asked} ${play.asked === 1 ? "hint" : "hints"}. ` : "Without a single hint. "}The views and the terminal stay open, so look around.</p><div className="acts">{next ? <Button kind="main" onClick={() => go(`m/${next.id}`)}>Next: {next.title}</Button> : <Button kind="main" onClick={() => go("")}>All missions</Button>}<Button onClick={onAgain}>Play again</Button></div></> : <>
      <h2><Rich text={st.goal} /></h2>
      {!m.solo && goal?.moves.length > 0 && <details open><summary>What has to happen</summary><ol className="todo">{goal.moves.slice(0, 7).map((t, i) => <li key={i}>{t}</li>)}{goal.moves.length > 7 && <li>and {goal.moves.length - 7} more</li>}</ol></details>}
      {!m.solo && <div className="chips">{st.cards.map(c => <button type="button" key={c} aria-expanded={open === c} onClick={() => setOpen(open === c ? null : c)}>{c}</button>)}</div>}{!m.solo && open && st.cards.includes(open) && <Card c={cardById[open]} />}
      {play.hints > 0 && <ul className="hints">{st.hints.slice(0, play.hints).map((h, i) => <li key={i}><Rich text={h} /></li>)}</ul>}
      {play.hints > 3 && <div className="answer">{answers(st, play.sim.s).map((a, i) => typeof a === "string" ? <code key={i}>{a}</code> : <div key={i}><p>Put this into <code>{a.edit}</code>:</p><pre>{a.text}</pre></div>)}</div>}
      <div className="acts">{play.hints <= 3 && <Button kind="small" onClick={onHint} title="F1">{HINT[play.hints]}</Button>}<Button kind="small ghost" onClick={onRewind} title="Back to the start of this step">Rewind step</Button></div></>}</article>;
}

/** The line as it is right now: what it would do, or why it would not work yet. */
function Trying({ t, edit }) {
  return <><p className="which">{edit ? "If you save now" : "If you press Enter now"}</p>{!t.ok && t.open ? <p className="what not">Keep typing. The last word is not finished.</p> : !t.ok ? <p className="what not">Git would not accept this yet{t.said && <span>{t.said}</span>}</p> : t.opens ? <p className="what">The editor opens with {t.opens}.</p> : t.moves.length > 1 ? <ol className="what">{t.moves.slice(0, t.moves.length > 4 ? 3 : 4).map((x, i) => <li key={i}>{x}</li>)}{t.moves.length > 4 && <li>and {t.moves.length - 3} more</li>}</ol> : <p className="what">{t.moves[0]}</p>}</>;
}
export function Mission({ m, p, update, set, go, calm }) {
  const free = !m.steps, [G, setG] = useState(() => begin(m, free ? 0 : Math.min(p.at[m.id] ?? 0, m.steps.length - 1))), { play, track } = G, [, bump] = useState(0);
  const [log, setLog] = useState([]), [at, setAt] = useState(0), [run, setRun] = useState(false), [said, setSaid] = useState(null), [edit, setEdit] = useState(null), [open, setOpen] = useState(() => { const L = (p.settings.pin ?? m.view).filter(v => panels.includes(v)); return L.length ? L : m.view; }), term = useRef(null), past = useRef([]), [line, setText] = useState(""), [draft, setDraft] = useState(null);
  const last = track.frames.length - 1, live = at === last, pace = p.settings.pace, instant = pace === "off";
  useEffect(() => { if (!run) return; if (at >= last) { setRun(false); return; } const t = setTimeout(() => setAt(a => Math.min(a + 1, last)), readTime(track.frames[at].text, pace)); return () => clearTimeout(t); }, [run, at, last, pace, track]);
  /** While you type, the pictures belong to the present again. */
  const setLine = v => { setText(v); setRun(false); setAt(track.frames.length - 1); };
  const goal = useMemo(() => { const g = goalOf(play); if (g) track.learn(g.s); return g; }, [play, play.i, play.start]); // eslint-disable-line
  const now = track.frames[last], try_ = useMemo(() => !live ? null : edit ? draft !== null ? peek(play, "", { path: edit.path, text: draft }) : null : line.trim() ? peek(play, line) : null, [play, live, edit, draft, line, now]);
  const seek = useCallback(i => { setRun(false); setAt(Math.max(0, Math.min(i, track.frames.length - 1))); }, [track]);
  /** Takes in what one line did: the recording, what was said, and the save. */
  const take = r => {
    const from = track.push(r.line, r.frames, r.code); if (r.note) track.push("", [{ text: r.note, s: clone(play.sim.s) }]);
    const all = track.frames.length - 1; if (instant || all === from) { setAt(all); setRun(false); } else { setAt(from); setRun(true); }
    if (r.done?.length) { setSaid({ kind: "good", text: r.done.map(d => d.why).join(" ") + (r.note ? ` ${r.note}` : "") }); if (r.won) update(q => finish(q, m.id, play.asked)); else update(q => mark(q, m.id, play.i)); } else setSaid(r.near && !r.editor ? { kind: "near", text: r.near } : null);
  };
  const openEditor = f => { setDraft(null); setEdit(f); setRun(false); setAt(track.frames.length - 1); };
  const type = line => {
    setText(""); const before = prompt(play.sim.s); if (!line.trim()) { setLog(L => [...L, { p: before, line, out: [] }]); return; }
    const r = play.run(line); setLog(L => r.clear ? [] : [...L.slice(-200), { p: before, line, out: r.out }]); take(r); if (r.editor) openEditor(r.editor); bump(n => n + 1);
  };
  const save = (path, text) => { take(play.save(path, text)); setEdit(null); setTimeout(() => term.current?.focus()); };
  const act = { run: line => { type(line); term.current?.focus(); }, type: t => term.current?.type(t), edit: path => openEditor({ path, text: play.sim.s.files[path] ?? "" }) };
  const hint = () => { play.hint(); bump(n => n + 1); }, rewind = () => { track.push("", [{ text: "Back to the start of this step.", s: clone(play.rewind()) }]); setAt(track.frames.length - 1); setRun(false); setEdit(null); setSaid(null); setLog(L => [...L, { line: null, out: [{ t: "Rewound to the start of this step.", c: "dim" }] }]); term.current?.focus(); };
  const again = () => { setG(begin(m, 0)); setAt(0); setRun(false); setText(""); setLog([]); setSaid(null); setEdit(null); if (!free) update(q => mark(q, m.id, 0)); };
  const arrange = L => { setOpen(L); if (p.settings.pin) set({ pin: L }); };
  const keys = useRef(null); keys.current = e => {
    if (e.key === "F1") { e.preventDefault(); if (play.step) hint(); } else if (e.key === "F2") { e.preventDefault(); if (!open.includes("book")) arrange(open.length > 1 ? swap(open, open.length - 1, "book") : [...open, "book"]); }
    else if (e.altKey && !e.ctrlKey && e.key === "ArrowLeft") { e.preventDefault(); seek(at - 1); } else if (e.altKey && !e.ctrlKey && e.key === "ArrowRight") { e.preventDefault(); seek(at + 1); } else if (e.altKey && !e.ctrlKey && /^Digit[1-5]$/.test(e.code)) { e.preventDefault(); arrange(swap(open, 0, panels[+e.code[5] - 1])); }
  };
  useEffect(() => { const f = e => keys.current(e); window.addEventListener("keydown", f); return () => window.removeEventListener("keydown", f); }, []);
  const f = track.frames[Math.min(at, last)], show = try_?.ok && try_.moved, mode = show ? "typing" : live ? "" : "past", n = m.steps?.length ?? 0, hidden = goal && Object.values(viewById).find(v => v.shows && !open.includes(v.id) && v.shows.some(x => goal.hit.includes(x)) && !open.some(o => viewById[o].shows?.some(x => goal.hit.includes(x))));
  return <main className="desk"><header className="bar"><Button kind="small ghost" onClick={() => go("")}><Icon name="back" />All missions</Button><h1>{m.title}</h1>{n > 0 && <><ol className="stops" aria-hidden="true">{m.steps.map((_, i) => <li key={i} className={i < play.i ? "done" : i === play.i ? "on" : ""} />)}</ol><span className="count">{play.won ? "All steps done" : `Step ${play.i + 1} of ${n}`}</span></>}</header>
    <section className="left"><Task key={`${play.i}`} {...{ m, play, goal, said, go }} onHint={hint} onRewind={rewind} onAgain={again} />{edit ? <Editor key={edit.path} file={edit} onSave={save} onText={setDraft} onClose={() => { setEdit(null); setTimeout(() => term.current?.focus()); }} /> : <Terminal ref={term} log={log} s={play.sim.s} past={past} onRun={type} line={line} setLine={setLine} wins={!!try_?.wins} />}</section>
    <section className="right"><div className={`now-line ${try_?.wins ? "wins" : mode}`}><div className="tell">{try_ ? <Trying t={try_} edit={edit} /> : <><p className="which">{f.line ? <code>{f.line}</code> : "Right now"}{f.of > 1 && ` move ${f.n} of ${f.of}`}</p><p className="what" key={at} aria-live="polite">{f.text}</p></>}</div>
      {goal && <div><Compare goal={goal} typing={!!try_} hit={try_ ? try_.ok ? try_.hit : [] : touched(play.start, now.s)} wins={try_?.wins} edit={!!edit} />{hidden && !try_?.wins && <Button kind="small ghost" onClick={() => arrange(swap(open, 0, hidden.id))}>Show the {hidden.name} view</Button>}</div>}</div>
      <Frames open={open} setOpen={arrange} pinned={!!p.settings.pin} onPin={() => set({ pin: p.settings.pin ? null : open })} goal={goal} start={play.start} mode={mode} saving={!!edit} real={show ? now.s : null} s={show ? try_.s : f.s} prev={show ? now.s : track.frames[at - 1]?.s ?? null} {...{ track, at, seek, act, set, calm }} live={live && !show} step={play.step} solo={m.solo} settings={p.settings} />
      <div className="player"><div className="keys"><button type="button" aria-label="One move back" title="One move back (Alt+Left)" disabled={at === 0} onClick={() => seek(at - 1)}><Icon name="prev" /></button><button type="button" aria-label={run ? "Pause" : "Play this command again"} title={run ? "Pause" : "Play this command again"} disabled={!last} onClick={() => { if (run) setRun(false); else { if (live) setAt(track.frames.findIndex(x => x.group === f.group)); setRun(true); } }}><Icon name={run ? "pause" : "play"} /></button><button type="button" aria-label="One move forward" title="One move forward (Alt+Right)" disabled={live} onClick={() => seek(at + 1)}><Icon name="next" /></button></div>
        <input id="scrub" type="range" min="0" max={Math.max(last, 1)} value={at} disabled={!last} onChange={e => seek(+e.target.value)} aria-label="Every move so far" />
        <span className="spot">{last ? `Move ${at} of ${last}` : "No moves yet"}</span>{!live && !run && <Button kind="small main" onClick={() => seek(last)}>Back to now</Button>}
        <label>Speed <select id="pace" value={pace} onChange={e => set({ pace: e.target.value })}><option value="normal">normal</option><option value="slow">slow</option><option value="off">off</option></select></label></div></section></main>;
}
