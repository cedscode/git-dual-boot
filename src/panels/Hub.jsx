/** View "hub": what GitHub has. Its buttons type the gh command for you. */
import { useState } from "react";
import { Button, Rich } from "../components/Bits.jsx";
import { clone, isAncestor, ME } from "../sim/core.js";
import { mergeable } from "../sim/hub.js";
import { Graph, places } from "./Graph.jsx";
import { hubLabels } from "./layout.js";
import { Detail } from "./Nodes.jsx";

const STATE = { open: "Open", merged: "Merged", closed: "Closed" };
function Pull({ s, R, p, act, live, mine }) {
  const [how, setHow] = useState("--merge"), [del, setDel] = useState(true), copy = clone(s), can = p.state === "open" ? mergeable(copy, copy.hub[R.name], copy.hub[R.name].prs.find(q => q.n === p.n)) : null;
  return <article className={`pull ${p.state}`}><header><b className="state">{STATE[p.state]}</b><h3>{p.title} <span>#{p.n}</span></h3></header><p>{p.by} wants to merge <code>{p.repo === R.name ? p.head : `${p.repo.split("/")[0]}:${p.head}`}</code> into <code>{p.base}</code></p>{p.body && <p>{p.body}</p>}
    {p.talk.map((t, i) => <p key={i} className={`talk ${t.kind}`}><b>{t.by}</b> {t.kind === "approved" ? "approved" : t.kind === "changes" ? "asked for changes" : "wrote"}{t.text && <>: <Rich text={t.text} /></>}</p>)}
    {can && <p className={can.ok ? "can" : "cannot"}>{can.ok ? "Ready to merge." : can.why}</p>}
    {can && live && <div className="acts">{p.by !== ME && <Button kind="small" onClick={() => act.run(`gh pr review ${p.n} --approve`)}>Approve</Button>}{mine && <><Button kind="small main" disabled={!can.ok} onClick={() => act.run(`gh pr merge ${p.n} ${how}${del ? " --delete-branch" : ""}`)}>Merge</Button><select id={`how${p.n}`} aria-label="Kind of merge" value={how} onChange={e => setHow(e.target.value)}><option value="--merge">with a merge node</option><option value="--squash">squashed into one node</option><option value="--rebase">rebased, one by one</option></select><label><input type="checkbox" checked={del} onChange={e => setDel(e.target.checked)} />delete the branch</label></>}</div>}</article>;
}
export default function Hub({ s, prev, act, live, settings, real }) {
  const names = Object.keys(s.hub), [tab, setTab] = useState(null), [sel, setSel] = useState(null), up = (s.remotes.upstream ?? s.remotes.origin)?.repo, name = names.includes(tab) ? tab : names.includes(up) ? up : names[0], R = s.hub[name];
  if (!R) return <div className="empty"><h3>Nothing on GitHub</h3><p>There is no repository there yet.</p></div>;
  const mine = R.name.split("/")[0] === ME || R.team, was = prev?.hub[name], L = hubLabels(R), from = s.hub[s.remotes.origin?.repo], b = s.head.ref, ask = live && from && up === name && from.branches[b] && !(from === R && b === R.def) && !R.prs.some(p => p.state === "open" && p.head === b && p.repo === from.name) && (from !== R || !isAncestor(R.commits, from.branches[b], R.branches[R.def])) && !R.prs.some(p => p.state === "merged" && p.head === b && p.tip === from.branches[b]);
  return <div className="hub"><div className="opts">{names.length > 1 ? <div className="repos" role="group" aria-label="Repository">{names.map(n => <button type="button" key={n} aria-pressed={n === name} onClick={() => { setTab(n); setSel(null); }}>{n}</button>)}</div> : <strong>{name}</strong>}{R.forkOf && <span>fork of {R.forkOf}</span>}{ask && <Button kind="small main" onClick={() => act.run("gh pr create --fill")}>Compare & pull request</Button>}</div>
    {L.length ? <Graph flow name={name} commits={R.commits} labels={L} def={R.def} down={settings.down} was={was && new Set(Object.keys(was.commits))} known={real && new Set(Object.keys(real.hub[name]?.commits ?? {}))} from={real && places(real.hub[name] ? hubLabels(real.hub[name]) : [])} sel={sel} onPick={setSel} /> : <div className="empty"><h3>An empty repository</h3><p>It fills with your first <code>git push</code>.</p></div>}
    {sel && <Detail commits={R.commits} id={sel} onClose={() => setSel(null)} />}
    {R.prs.length > 0 && <div className="pulls">{[...R.prs].reverse().map(p => <Pull key={`${name}${p.n}`} {...{ s, R, p, act, live, mine }} />)}</div>}</div>;
}
