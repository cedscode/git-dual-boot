/** View "files": every file in its three places. A letter is a version: equal letters, equal text. */
import { useState } from "react";
import { Button, Lines } from "../components/Bits.jsx";
import { headId, headTree, ignored, short } from "../sim/core.js";
import { diffLines, lines } from "../sim/diff.js";

const COLS = [["work", "Working tree", "your folder"], ["index", "Staging area", "the next node"], ["head", "Last commit", "where HEAD stands"]];
function word(s, p, w, i, h) {
  if (s.op?.conflicts?.includes(p)) return ["conflict", "bad"]; if (!s.init) return ["", ""]; if (i === undefined && h === undefined) return ignored(s, p) ? ["ignored", "mute"] : ["untracked", "new"];
  const a = i !== h, b = w !== i; if (i === undefined) return [w === undefined ? "deletion staged" : "not tracked any more", "staged"]; if (w === undefined) return ["deleted here", "edit"]; return a && b ? ["staged, then edited", "edit"] : a ? [h === undefined ? "new, staged" : "staged", "staged"] : b ? ["edited, not staged", "edit"] : ["all the same", "mute"];
}
export default function Files({ s, prev, track, act, live, real }) {
  const [sel, setSel] = useState(null), T = { work: s.files, index: s.index, head: headTree(s) }, P = real ?? prev, W = P && { work: P.files, index: P.index, head: headTree(P) }, paths = [...new Set(Object.values(T).flatMap(Object.keys))].sort(), id = headId(s);
  if (!s.inside && !s.init) return <div className="empty"><h3>No folder here yet</h3><p>Clone a repository, then step inside with <code>cd</code>.</p></div>;
  const open = sel && paths.includes(sel.p) ? sel : null, text = open && T[open.k][open.p], right = open && { work: "index", index: "head" }[open.k], base = right && T[right][open.p];
  return <><div className="files"><table><thead><tr><th scope="col">File</th>{COLS.map(([k, n, sub]) => <th scope="col" key={k}>{n}<small>{k === "head" && id ? short(id) : sub}</small></th>)}</tr></thead>
    <tbody>{paths.map(p => { const [t, c] = word(s, p, T.work[p], T.index[p], T.head[p]); return <tr key={p} className={c}><th scope="row">{p}<span className="word">{t}</span></th>{COLS.map(([k], n) => { const L = track.look(p, T[k][p]), moved = W && W[k][p] !== T[k][p]; return <td key={k} className={n && T[COLS[n - 1][0]][p] === T[k][p] && L ? "same" : ""}>{L ? <button type="button" key={L} className={`ver ${real && moved ? "changed" : ""} v${(L.charCodeAt(L.length - 1) - 65) % 6} ${moved ? "new" : ""}`} aria-pressed={open?.p === p && open.k === k} aria-label={`${p}, version ${L}, ${COLS[n][1]}`} onClick={() => setSel(open?.p === p && open.k === k ? null : { p, k })}>{L}</button> : <span className={`none ${moved ? "new" : ""} ${real && moved ? "changed" : ""}`} aria-label="not here">–</span>}</td>; })}</tr>; })}</tbody></table>
    {!paths.length && <p className="dim pad">The folder is empty.</p>}{s.stash.length > 0 && <p className="shelf"><b>On the shelf:</b> {s.stash.map((_, i) => `stash@{${i}}`).join(", ")}</p>}</div>
    {open && text !== undefined && <div className="detail"><header><h3>{open.p}, {COLS.find(c => c[0] === open.k)[1].toLowerCase()}</h3>{open.k === "work" && live && <Button kind="small" onClick={() => act.edit(open.p)}>Edit</Button>}<Button kind="small ghost" onClick={() => setSel(null)}>Close</Button></header>
      {right && s.init && base !== text && <p>Plus and minus: the difference to the {COLS.find(c => c[0] === right)[1].toLowerCase()}.</p>}<Lines rows={right && s.init && base !== undefined ? diffLines(base, text) : lines(text).map(l => [" ", l])} /></div>}</>;
}
