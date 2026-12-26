/**
 * The map: one picture of the four places, always in the same order. Your folder, the staging area, your commits, GitHub.
 * s: the world to draw. real: the world as it is, when s is only a preview or the goal; what differs is dashed. prev: one move before.
 * goal: the places that this step changes. hit: the places that have changed, or would. lit: the places of the move on screen. line: what is being typed, or ran last.
 */
import { Button, Icon, Rich } from "../components/Bits.jsx";
import { headId } from "../sim/core.js";
import Github from "./Github.jsx";
import { Graph, places } from "./Graph.jsx";
import { localLabels, lostNodes } from "./layout.js";
import { folderRows, news, stagedRows } from "./rows.js";

/** Does this place have to change, and has it? It is only done when the whole step is. */
function Mark({ keys, goal, hit, wins }) {
  const want = keys.filter(k => goal?.includes(k)); if (!want.length) return null; const moved = want.every(k => hit.includes(k)), done = moved && wins;
  return <span className={`mark ${done ? "on" : moved ? "some" : ""}`}><Icon name={done ? "check" : "ring"} />{done ? "done" : moved ? "changed" : "to do"}</span>;
}
function Zone({ n, name, sub, id, lit, mark, children }) { return <section className={`zone z-${id} ${lit ? "lit" : ""}`} data-tour={id} aria-label={name}><header><h3><i aria-hidden="true">{n}</i>{name}</h3><p><Rich text={sub} /></p>{mark}</header><div className="inside">{children}</div></section>; }
/** The arrow between two places. It lights up while a command carries something along it. */
const Way = ({ on }) => <div className={`way ${on ? `on ${on}` : ""}`} aria-hidden="true"><svg viewBox="0 0 24 16"><path d="M2 8h18M14 2l6 6-6 6" /></svg></div>;

/** One file: its name, a sentence, and the lines that changed. */
function Row({ r, planned, onOpen, onEdit }) {
  const L = r.lines.slice(0, r.lines.length > 4 ? 3 : 4), more = r.lines.length - L.length;
  return <li className={`file ${r.tone} ${planned ? "planned" : ""}`}><div><button type="button" onClick={onOpen}><b>{r.p}</b><span>{r.word}</span></button>{onEdit && <Button kind="small ghost" aria-label={`Edit ${r.p}`} onClick={onEdit}>Edit</Button>}</div>
    {L.length > 0 && <pre>{L.map(([c, t], i) => <span key={i} className={c === "+" ? "add" : "del"}>{c} {t || " "}</span>)}{more > 0 && <span>and {more} more lines</span>}</pre>}</li>;
}
export function Places({ s, real, prev, goal, hit, wins, lit, line, act, live, open }) {
  const F = folderRows(s), I = stagedRows(s), nf = real ? news(F, folderRows(real)) : new Set(), ni = real ? news(I, stagedRows(real)) : new Set(), outside = !s.inside && !s.init, lost = lostNodes(s), some = headId(s) || Object.keys(s.commits).length > 0, hub = Object.keys(s.hub).length > 0;
  const mark = (...keys) => <Mark keys={keys} {...{ goal, hit, wins }} />, on = (re, way = "to") => re.test(line ?? "") ? way : "";
  const list = (rows, set, where) => <ul>{rows.map(r => <Row key={r.p} r={r} planned={set.has(r.p)} onOpen={() => open({ kind: "file", p: r.p, where })} onEdit={where === "files" && live && r.here && act ? () => act.edit(r.p) : null} />)}</ul>;
  return <div className={`map ${hub ? "far" : ""}`}><p className="owner">On your computer</p>{hub && <p className="owner net">On the internet</p>}
    <Zone n="1" id="files" name="Your folder" sub="The files you work on." lit={lit.includes("files")} mark={mark("files")}>{outside ? <p className="none">No project here yet. Clone one, then step inside with <code>cd</code>.</p> : <>{list(F, nf, "files")}{!F.length && <p className="none">The folder is empty.</p>}{s.stash.length > 0 && <p className="shelf"><b>On the shelf</b> (git stash): {s.stash.length} {s.stash.length === 1 ? "pack" : "packs"} of unfinished work.</p>}</>}</Zone>
    <Way on={on(/^git add/)} />
    <Zone n="2" id="index" name="Staging" sub="`git add` puts changes here." lit={lit.includes("index")} mark={mark("index")}>{!s.init ? <p className="none">Starts with <code>git init</code>.</p> : I.length ? list(I, ni, "index") : <p className="none">Empty.</p>}</Zone>
    <Way on={on(/^git commit/)} />
    <Zone n="3" id="commits" name="Commits" sub="`git commit` saves here. Newest on top." lit={lit.includes("nodes") || lit.includes("labels")} mark={mark("nodes", "labels")}>{s.op && <p className="busy">A {s.op.kind} is waiting for you. Finish it, or stop it with <code>--abort</code>.</p>}
      {!some ? <p className="none">{s.init ? <>None yet. The first one goes on the branch <code>{s.head.ref}</code>.</> : <>Starts with <code>git init</code>.</>}</p> : <Graph name="Your commits" commits={s.commits} labels={localLabels(s)} def={s.refs.main ? "main" : Object.keys(s.refs)[0]} lost={lost} was={prev && new Set(Object.keys(prev.commits))} known={real && new Set(Object.keys(real.commits))} from={real && places(localLabels(real))} onPick={id => open({ kind: "commit", id })} />}</Zone>
    {hub && <><Way on={on(/^git push|^gh /) || on(/^git (fetch|pull|clone)/, "back")} /><Zone n="4" id="hub" name="GitHub" sub="`git push` sends here. `git fetch` looks." lit={lit.includes("hub")} mark={mark("hub")}><Github {...{ s, prev, real, act, live, open }} /></Zone></>}</div>;
}
