/** The panel that slides over the map: commands, history, how to read the map, a file, or a commit. One at a time. */
import { useEffect, useRef } from "react";
import { Button, Icon, Lines } from "../components/Bits.jsx";
import { delta, headTree, short, subject } from "../sim/core.js";
import { diffLines, hunks, lines } from "../sim/diff.js";
import Book from "./Book.jsx";

/** What one commit is and what it changed. */
function Commit({ s, id, repo, act }) {
  const commits = repo ? s.hub[repo]?.commits : s.commits, c = commits?.[id]; if (!c) return <p>This commit is not in the picture any more.</p>; const p = c.parents[0], a = p ? commits[p].tree : {};
  return <><p>Id <code>{short(id)}</code>, made by {c.by}. {c.parents.length > 1 ? `It joins two lines: ${c.parents.map(short).join(" and ")}.` : p ? `It comes after ${short(p)}, "${subject(commits[p])}".` : "It is the first commit."}</p>{act && <div className="acts"><Button kind="small" onClick={() => act.type(short(id))}>Put the id into my line</Button></div>}
    {delta(a, c.tree).map(d => <div key={d.path}><p className="fname">{d.path} <span>{d.kind}</span></p><Lines rows={hunks(a[d.path], c.tree[d.path]).flatMap(h => h.body)} /></div>)}</>;
}
/** One file, with the difference to the place on its right. */
function File({ s, p, where, act }) {
  const mine = where === "files", now = mine ? s.files[p] : s.index[p], base = mine ? s.index[p] : headTree(s)[p], cmp = s.init && base !== undefined && base !== now;
  return <><p>{cmp ? `Plus is new, minus is gone, compared to ${mine ? "the staging area" : "the last commit"}.` : now === undefined ? "" : mine && s.init && base !== undefined ? "Exactly what Git already has." : "The whole file."}</p>{now === undefined ? <p>The file is deleted here.</p> : <Lines rows={cmp ? diffLines(base, now) : lines(now).map(l => [" ", l])} />}{mine && act && now !== undefined && <div className="acts"><Button kind="small main" onClick={() => act.edit(p)}>Edit</Button></div>}</>;
}
/** Every command so far, with its moves. A click shows the map at that moment. */
function History({ track, at, seek }) {
  const G = []; track.frames.forEach((f, i) => { if (G.at(-1)?.id !== f.group) G.push({ id: f.group, line: f.line, code: f.code, L: [] }); G.at(-1).L.push([f, i]); });
  return <><p>Click a move to see the map at that moment.</p><ol className="history">{G.map(g => <li key={g.id}>{g.line && <h3 className={g.code ? "bad" : ""}>{g.line}</h3>}{g.L.map(([f, i]) => <button type="button" key={i} aria-current={i === at ? "step" : undefined} onClick={() => seek(i)}>{f.text}</button>)}</li>)}</ol></>;
}
const Key = ({ tour }) => <div className="keys-of"><p>Work moves from left to right, from 1 to 4.</p><dl>
  <div><dt><i className="num">1</i></dt><dd><b>Your folder.</b> Normal files. You edit them here.</dd></div>
  <div><dt><i className="num">2</i></dt><dd><b>Staging.</b> A waiting room. <code>git add</code> puts a change here, and the next commit takes everything in it.</dd></div>
  <div><dt><i className="num">3</i></dt><dd><b>Commits.</b> Each row is one saved version, the newest on top. The line leads from the older to the newer one.</dd></div>
  <div><dt><i className="num">4</i></dt><dd><b>GitHub.</b> The same commits, online. <code>git push</code> sends yours, <code>git fetch</code> brings theirs.</dd></div></dl>
  <h3>Signs</h3><dl>
  <div><dt><span className="tag branch">main</span></dt><dd>A branch: a name tag on one commit. It moves on with every new commit.</dd></div>
  <div><dt><span className="tag branch on"><i>HEAD</i>main</span></dt><dd>HEAD is you: the branch, and the commit, you work on.</dd></div>
  <div><dt><span className="tag remote">origin/main</span></dt><dd>Where the branch stood on GitHub when you last looked.</dd></div>
  <div><dt><i className="dash" /></dt><dd>Dashed: not real yet. Your line would do it, or the goal needs it.</dd></div>
  <div><dt><span className="mark"><Icon name="ring" />to do</span></dt><dd>The step changes this place.</dd></div>
  <div><dt><span className="mark on"><Icon name="check" />done</span></dt><dd>Your line finishes the step here.</dd></div>
  <div><dt><span className="mark some"><Icon name="ring" />changed</span></dt><dd>Something moved here, but the step is not finished.</dd></div></dl>
  <h3>Keys</h3><dl><div><dt><kbd>Tab</kbd></dt><dd>finishes a word</dd></div><div><dt><kbd>F1</kbd></dt><dd>a hint, in the test missions. The fourth one is the answer</dd></div><div><dt><kbd>F2</kbd></dt><dd>all commands</dd></div><div><dt><kbd>F3</kbd></dt><dd>switches between Now and Goal</dd></div><div><dt><kbd>Alt</kbd> <kbd>←</kbd></dt><dd>one move back in time. Alt → goes forward</dd></div></dl>
  <div className="acts"><Button kind="main" onClick={tour}>Play the tutorial</Button></div></div>;

export function Drawer({ d, onClose, tour, ...at }) {
  const box = useRef(null); useEffect(() => { box.current?.scrollTo(0, 0); }, [d.kind, d.p, d.id]);
  const c = d.kind === "commit" && (d.repo ? at.s.hub[d.repo]?.commits : at.s.commits)?.[d.id], title = { book: "Commands", history: "What you did so far", key: "How to read the map", file: `${d.p}, ${d.where === "files" ? "in your folder" : "in the staging area"}`, commit: c ? subject(c) : "Commit" }[d.kind];
  return <aside className="drawer" aria-label={title}><header><h2>{title}</h2><button type="button" className="btn small ghost square" aria-label="Close" title="Close (Esc)" onClick={onClose}><Icon name="close" /></button></header>
    <div className="inner" ref={box}>{d.kind === "book" ? <Book {...at} /> : d.kind === "history" ? <History {...at} /> : d.kind === "key" ? <Key tour={tour} /> : d.kind === "file" ? <File {...at} {...d} act={at.live ? at.act : null} /> : <Commit {...at} {...d} act={at.live && !d.repo ? at.act : null} />}</div></aside>;
}
