/** Where every node and label of a graph goes. Pure numbers, no screen. A column is a moment in time, a lane is a track. */
import { headId, reach } from "../sim/core.js";

const clean = L => L.filter(l => l.id);
/** The labels of your own repository. HEAD comes along with its branch, or alone when it is detached. */
export function localLabels(s) {
  const h = s.head.ref;
  return clean([...Object.entries(s.refs).map(([name, id]) => ({ key: `b:${name}`, name, id, kind: "branch", head: name === h })), ...(h ? [] : [{ key: "HEAD", name: "HEAD", id: s.head.id, kind: "head", head: true }]),
    ...Object.entries(s.track).map(([name, id]) => ({ key: `r:${name}`, name, id, kind: "remote" })), ...Object.entries(s.tags).map(([name, t]) => ({ key: `t:${name}`, name, id: t.id, kind: "tag" })), ...s.stash.map((t, i) => ({ key: `s:${s.stash.length - i}`, name: `stash@{${i}}`, id: t.base, kind: "stash" }))]);
}
export const hubLabels = R => clean([...Object.entries(R.branches).map(([name, id]) => ({ key: `b:${name}`, name, id, kind: "branch", locked: R.protect.includes(name) })), ...Object.entries(R.tags).map(([name, t]) => ({ key: `t:${name}`, name, id: t.id ?? t, kind: "tag" }))]);
/** Nodes that no label reaches any more, but the reflog still knows. */
export function lostNodes(s) { const live = reach(s.commits, headId(s), ...localLabels(s).map(l => l.id)); return new Set([...reach(s.commits, ...s.reflog.map(r => r.id))].filter(id => !live.has(id))); }

const rank = def => l => l.name === def ? 0 : l.name.endsWith(`/${def}`) ? 1 : l.kind === "branch" ? 2 : l.kind === "head" ? 3 : 4;
/** commits, labels, and the lost nodes to draw as well. Returns nodes with { id, col, lane }, edges, labels with their place in the pile. */
export function layout(commits, labels, { def = "main", lost = new Set() } = {}) {
  const ids = [...new Set([...reach(commits, ...labels.map(l => l.id)), ...lost])].sort((a, b) => commits[a].seq - commits[b].seq), col = new Map(ids.map((id, i) => [id, i])), at = new Map(), lanes = [];
  // Merge nodes hold on to the track they came from until they are reached.
  const kids = new Map(); for (const id of ids) for (const p of commits[id].parents.slice(1)) kids.set(p, [...(kids.get(p) ?? []), id]);
  const free = (lane, from, to) => !(lanes[lane] ?? []).some(([a, b]) => a < to && from < b);
  const k = rank(def), tips = [...labels].sort((a, b) => k(a) - k(b) || col.get(b.id) - col.get(a.id)).map(l => l.id);
  for (const tip of [...tips, ...[...ids].reverse()]) {
    if (at.has(tip)) continue; const chain = []; let id = tip; while (id && col.has(id) && !at.has(id)) { chain.push(id); id = commits[id].parents[0]; }
    const root = id && col.has(id) ? id : null, first = col.get(chain.at(-1)), end = Math.max(col.get(tip), ...(kids.get(tip) ?? []).map(x => col.get(x) - .5)) + .4;
    // Straight on, if nothing continues this track yet. Otherwise a track of its own.
    let lane = 0; if (root && free(at.get(root), col.get(root) + .4, end)) lane = at.get(root); else { const from = root ? col.get(root) + .1 : first - .4; while (!free(lane, from, end)) lane++; }
    (lanes[lane] ??= []).push([root ? col.get(root) + (at.get(root) === lane ? .4 : .1) : first - .4, end]); for (const c of chain) at.set(c, lane);
  }
  const pile = {}, out = [...labels].sort((a, b) => (b.head ? 1 : 0) - (a.head ? 1 : 0) || k(a) - k(b)).map(l => ({ ...l, i: pile[l.id] = (pile[l.id] ?? -1) + 1 }));
  return {
    nodes: ids.map(id => ({ id, c: commits[id], col: col.get(id), lane: at.get(id), lost: lost.has(id) })), labels: out, lanes: lanes.length, cols: ids.length,
    edges: ids.flatMap(id => commits[id].parents.filter(p => col.has(p)).map((p, i) => ({ key: `${commits[id].seq}-${i}`, from: p, to: id, second: i > 0, lost: lost.has(id) }))),
    high: lanes.map((_, n) => Math.max(0, ...ids.filter(id => at.get(id) === n).map(id => (pile[id] ?? -1) + 1)))
  };
}
