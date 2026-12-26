/** The terminal with its live explanation, and the editor that opens in its place. */
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { complete } from "../game/complete.js";
import { explain } from "../game/live.js";
import { headId, short } from "../sim/core.js";
import { Button } from "./Bits.jsx";

export function prompt(s) { const where = s.inside ? `~/${s.folder}` : "~", op = s.op ? `|${s.op.kind.toUpperCase()}` : "", b = s.init && s.inside ? s.head.ref ?? short(headId(s) ?? "") : ""; return { where, b: b && b + op }; }
const Prompt = ({ p }) => <><span className="pw">{p.where}</span>{p.b && <span className="pb"> ({p.b})</span>}<span className="pd"> $ </span></>;

/** Under the prompt: what every word means, while it is being typed. */
function Words({ line, s }) {
  if (!line.trim()) return <div className="words idle"><p>While you type, every word is explained here.</p></div>;
  const { words, could } = explain(line, s);
  return <div className="words"><ul>{words.map((x, i) => <li key={i} className={`${x.kind} ${x.says ? "" : x.open ? "open" : "odd"}`}><code>{x.w}</code><span>{x.says ?? (x.open ? (could.length ? "keep typing…" : "not known yet") : "not known here")}</span></li>)}</ul>
    {could.length > 0 && <div className="could"><b>Could become</b>{could.map(c => <p key={c.w}><code>{c.w}</code> {c.says}</p>)}</div>}</div>;
}
export const Terminal = forwardRef(function Terminal({ log, s, past, onRun, line, setLine, wins, note, children }, ref) {
  const [opts, setOpts] = useState([]), input = useRef(null), end = useRef(null), at = useRef(-1), old = past.current;
  useImperativeHandle(ref, () => ({ focus: () => input.current?.focus(), type: t => { setLine(l => (l && !/\s$/.test(l) ? l + " " : l) + t); input.current?.focus(); } }), []);
  useEffect(() => { const b = end.current; b.scrollTop = b.scrollHeight; }, [log, opts]);
  useEffect(() => { const b = end.current, o = new ResizeObserver(() => { b.scrollTop = b.scrollHeight; }); o.observe(b); return () => o.disconnect(); }, []); // the newest text stays in sight when the room changes
  const walk = d => { const n = Math.min(old.length - 1, Math.max(-1, at.current + d)); at.current = n; setLine(n < 0 ? "" : old[old.length - 1 - n]); };
  const key = e => {
    if (e.altKey) return; if (e.key === "Enter") { e.preventDefault(); if (line.trim() && old.at(-1) !== line) old.push(line); at.current = -1; setLine(""); setOpts([]); onRun(line); }
    else if (e.key === "ArrowUp") { e.preventDefault(); walk(1); } else if (e.key === "ArrowDown") { e.preventDefault(); walk(-1); }
    else if (e.key === "Tab" && !e.shiftKey && line.trim()) { e.preventDefault(); const c = complete(line, s); setLine(c.line); setOpts(c.options); }
    else if (e.key === "c" && e.ctrlKey && !String(getSelection())) { setLine(""); setOpts([]); }
  };
  return <div className="shell"><div className="console"><div className="term" ref={end} onClick={() => { if (!String(getSelection())) input.current?.focus(); }}><div aria-live="polite">{log.map((l, i) => <div key={i} className="entry">{l.line !== null && <div className="cmd"><Prompt p={l.p} />{l.line}</div>}{l.out.map((o, j) => <div key={j} className={`o ${o.c}`}>{o.t || " "}</div>)}</div>)}</div>{opts.length > 0 && <div className="o dim">{opts.join("  ")}</div>}</div>
    <label className={`cmd now ${wins ? "wins" : ""}`}><Prompt p={prompt(s)} /><input id="line" ref={input} value={line} onChange={e => { setLine(e.target.value); setOpts([]); }} onKeyDown={key} autoFocus autoComplete="off" autoCapitalize="off" spellCheck={false} aria-label="Command line" /></label></div>
    <div className="below">{line.trim() ? children : note}{(line.trim() || !note) && <Words line={line} s={s} />}</div></div>;
});

export function Editor({ file, onSave, onClose, onText, children }) {
  const [text, setText] = useState(file.text), save = () => onSave(file.path, text);
  return <div className="editor" onKeyDown={e => { if (e.key === "Escape") onClose(); else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") { e.preventDefault(); save(); } }}>
    <header><h2>{file.path}</h2><Button kind="ghost" onClick={onClose}>Close without saving</Button><Button kind="main" onClick={save}>Save</Button></header>
    <textarea id="editor" value={text} onChange={e => { setText(e.target.value); onText(e.target.value); }} autoFocus spellCheck={false} aria-label={`Contents of ${file.path}`} />
    {children}<p>The map follows while you type. Ctrl+S saves, Esc closes.</p></div>;
}
