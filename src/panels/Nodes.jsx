/** View "nodes": your own repository, node by node. */
import { useState } from "react";
import { Button, Lines } from "../components/Bits.jsx";
import { delta, short, subject, treeOf } from "../sim/core.js";
import { hunks } from "../sim/diff.js";
import { Graph, places } from "./Graph.jsx";
import { localLabels, lostNodes } from "./layout.js";

/** What one node is and what it changed. */
export function Detail({ commits, id, act, onClose }) {
  const c = commits[id]; if (!c) return null; const p = c.parents[0], a = p ? commits[p].tree : {}, D = delta(a, c.tree);
  return <div className="detail"><header><h3>{subject(c)}</h3>{act && <Button kind="small" onClick={() => act.type(short(id))}>Type this id</Button>}<Button kind="small ghost" onClick={onClose}>Close</Button></header>
    <p>{short(id)} by {c.by}. {c.parents.length ? `${c.parents.length > 1 ? "Parents" : "Parent"}: ${c.parents.map(short).join(" and ")}.` : "The first node: it has no parent."}</p>
    {D.map(d => <div key={d.path}><p className="fname">{d.path} <span>{d.kind}</span></p><Lines rows={hunks(a[d.path], c.tree[d.path]).flatMap(h => h.body)} /></div>)}</div>;
}
export default function Nodes({ s, prev, act, settings, set, live, real, goal }) {
  const [sel, setSel] = useState(null), lost = settings.lost ? lostNodes(s) : new Set(), some = Object.keys(s.commits).length > 0;
  if (!s.init) return <div className="empty"><h3>No repository yet</h3><p>Nodes appear here after <code>git init</code> and your first commit{s.folder && !s.inside ? ". You are outside the folder." : "."}</p></div>;
  return <>{!goal && <div className="opts switches">{s.op && <strong className="warn">{s.op.kind} in progress</strong>}<label><input type="checkbox" checked={settings.down} onChange={e => set({ down: e.target.checked })} />Top to bottom</label><label title="Nodes without a label. Only the reflog still knows them."><input type="checkbox" checked={settings.lost} onChange={e => set({ lost: e.target.checked })} />Lost nodes</label></div>}
    {!some ? <div className="empty"><h3>No nodes yet</h3><p>HEAD is waiting at <code>{s.head.ref}</code>. The first commit makes the first node.</p></div> : <Graph name="Your repository" commits={s.commits} labels={localLabels(s)} def={s.refs.main ? "main" : Object.keys(s.refs)[0]} lost={lost} down={settings.down} was={prev && new Set(Object.keys(prev.commits))} known={real && new Set(Object.keys(real.commits))} from={real && places(localLabels(real))} sel={sel} onPick={setSel} />}
    {sel && treeOf(s, s.commits[sel] ? sel : null) && <Detail commits={s.commits} id={sel} act={live ? act : null} onClose={() => setSel(null)} />}</>;
}
