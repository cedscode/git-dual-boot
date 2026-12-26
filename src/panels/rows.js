/** What the first two places of the map show, in plain words. Pure data, no screen. */
import { delta, headTree, ignored } from "../sim/core.js";
import { diffLines } from "../sim/diff.js";

const changed = (a, b) => diffLines(a ?? "", b ?? "").filter(d => d[0] !== " ");
/** Your folder: every file, and how it compares to what Git already has. tone: new, edit, bad, ready or quiet. */
export function folderRows(s) {
  const head = headTree(s), stuck = new Set(s.op?.conflicts ?? []), rank = { bad: 0, edit: 1, new: 1, ready: 2, quiet: 3 };
  return [...new Set([...Object.keys(s.files), ...Object.keys(s.index)])].map(p => {
    const w = s.files[p], i = s.index[p], row = (word, tone, lines = []) => ({ p, word, tone, lines, here: w !== undefined });
    if (!s.init) return row("Git is not on yet", "quiet"); if (stuck.has(p)) return /^<{7}/m.test(w ?? "") ? row("conflict: open it and choose what stays", "bad") : row("conflict: looks solved, tell Git with git add", "edit");
    if (i === undefined) return ignored(s, p) ? row("ignored", "quiet") : row("new to Git", "new"); if (w === undefined) return row("deleted here, not staged", "edit");
    if (w !== i) return row(i !== head[p] ? "changed again after staging" : "changed, not staged yet", "edit", changed(i, w)); return i !== head[p] ? row("staged", "ready") : row("saved", "quiet");
  }).sort((a, b) => rank[a.tone] - rank[b.tone] || (a.p < b.p ? -1 : 1));
}
/** The staging area: only what the next commit will change. */
export function stagedRows(s) {
  if (!s.init) return []; const head = headTree(s), stuck = new Set(s.op?.conflicts ?? []);
  return delta(head, s.index).filter(d => !stuck.has(d.path)).map(d => ({ p: d.path, word: { new: "new file", modified: "changed lines", deleted: "will be deleted" }[d.kind], tone: "ready", lines: d.kind === "modified" ? changed(head[d.path], s.index[d.path]) : [], here: d.kind !== "deleted" }));
}
/** The rows that are different from another world. */
export const news = (rows, was) => { const W = new Map(was.map(r => [r.p, JSON.stringify([r.word, r.lines])])); return new Set(rows.filter(r => W.get(r.p) !== JSON.stringify([r.word, r.lines])).map(r => r.p)); };
