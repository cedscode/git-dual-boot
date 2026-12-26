/** The whole world as one plain object: files, staging area, nodes, labels, and the repositories on GitHub. */
import { merge3 } from "./diff.js";

export const ME = "ced", START = Date.UTC(2026, 5, 21, 9, 0, 0);
export class GitError extends Error { constructor(text, code = 1) { super(text); this.code = code; } }
export const die = (text, code = 128) => { throw new GitError(text, code); };
export const clone = x => structuredClone(x);
export const has = (o, k) => Object.hasOwn(o, k);

export const world = (o = {}) => ({
  folder: "yard", inside: true, init: false, files: {}, dirs: [], index: {}, commits: {}, refs: {}, tags: {}, head: { ref: "main" },
  remotes: {}, track: {}, up: {}, stash: [], reflog: [], op: null, prev: null, config: { "user.name": ME, "user.email": `${ME}@twin-junction.example`, "init.defaultBranch": "main" }, hub: {}, seq: 0, ...o
});
export const repo = (name, o = {}) => ({ name, def: "main", commits: {}, branches: {}, tags: {}, prs: [], protect: [], reviewer: null, forkOf: null, ...o });

function hash(t) { let a = 0x811c9dc5, b = 0x9e3779b9; for (let i = 0; i < t.length; i++) { a = Math.imul(a ^ t.charCodeAt(i), 16777619); b = Math.imul(b ^ a, 2246822519) ^ (b >>> 13); } return ((a >>> 0).toString(16).padStart(8, "0") + (b >>> 0).toString(16).padStart(8, "0")); }
export const short = id => id.slice(0, 7);
/** The fingerprint of one version of a file. Equal text, equal fingerprint. */
export const blob = t => hash("blob" + t).slice(0, 4);

/** Make a node. It belongs to nobody until a label points at it. */
export function node(s, { tree, parents, msg, by = ME, into = s.commits }) {
  const seq = ++s.seq, id = hash(JSON.stringify([tree, parents, msg, by, seq])).slice(0, 12);
  into[id] = { id, parents, tree: { ...tree }, msg, by, seq, t: START + seq * 7 * 6e4 }; return id;
}
export const headId = s => s.head.ref ? s.refs[s.head.ref] ?? null : s.head.id;
export const treeOf = (s, id) => id ? s.commits[id].tree : {};
export const headTree = s => treeOf(s, headId(s));
export const subject = c => c.msg.split("\n")[0];

export function reach(commits, ...ids) { const seen = new Set(), todo = ids.filter(Boolean); while (todo.length) { const id = todo.pop(); if (seen.has(id) || !commits[id]) continue; seen.add(id); todo.push(...commits[id].parents); } return seen; }
export const isAncestor = (commits, a, b) => !a || reach(commits, b).has(a);
export const newest = (commits, ids) => [...ids].sort((a, b) => commits[b].seq - commits[a].seq);
export function mergeBase(commits, a, b) { const A = reach(commits, a), both = [...reach(commits, b)].filter(x => A.has(x)); return newest(commits, both)[0] ?? null; }
export const range = (commits, not, yes) => { const N = reach(commits, not); return newest(commits, [...reach(commits, yes)].filter(x => !N.has(x))); };
export function copy(from, to, id) { for (const x of reach(from, id)) if (!to[x]) to[x] = clone(from[x]); }

export function mergeTrees(base, ours, theirs, names) {
  const tree = {}, conflicts = [], auto = [];
  for (const p of new Set([...Object.keys(ours), ...Object.keys(theirs), ...Object.keys(base)])) {
    const o = base[p], a = ours[p], b = theirs[p];
    if (a === b) { if (a !== undefined) tree[p] = a; continue; }
    if (a === o) { if (b !== undefined) tree[p] = b; continue; }
    if (b === o) { if (a !== undefined) tree[p] = a; continue; }
    if (a === undefined || b === undefined) { tree[p] = a ?? b; conflicts.push({ path: p, kind: "modify/delete" }); continue; }
    const r = merge3(o ?? "", a, b, names); tree[p] = r.text; auto.push(p); if (r.conflict) conflicts.push({ path: p, kind: o === undefined ? "add/add" : "content" });
  }
  return { tree, conflicts, auto };
}

export function ignored(s, path) {
  let hit = false; for (let r of (s.files[".gitignore"] ?? "").split("\n")) {
    r = r.trim(); if (!r || r[0] === "#") continue; const not = r[0] === "!"; if (not) r = r.slice(1);
    const dir = r.endsWith("/"), root = r.replace(/\/$/, "").includes("/"), src = r.replace(/^\//, "").replace(/\/$/, "").split("**").map(x => x.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, "[^/]*").replace(/\?/g, "[^/]")).join(".*");
    if (new RegExp(`${root ? "^" : "(^|/)"}${src}${dir ? "/" : "(/|$)"}`).test(path)) hit = !not;
  } return hit;
}
const delta = (a, b) => [...new Set([...Object.keys(a), ...Object.keys(b)])].sort().filter(p => a[p] !== b[p]).map(p => ({ path: p, kind: a[p] === undefined ? "new" : b[p] === undefined ? "deleted" : "modified" }));
export { delta };
/** What stands where: staged (last commit against staging area), unstaged (staging area against folder), untracked. */
export function status(s) {
  const un = new Set(s.op?.conflicts ?? []), staged = delta(headTree(s), s.index).filter(d => !un.has(d.path));
  const all = delta(s.index, s.files), unstaged = all.filter(d => d.kind !== "new" && !un.has(d.path)), untracked = all.filter(d => d.kind === "new" && !un.has(d.path) && !ignored(s, d.path)).map(d => d.path);
  return { staged, unstaged, untracked, unmerged: [...un], clean: !staged.length && !unstaged.length && !un.size };
}
export const upstream = s => s.head.ref ? s.up[s.head.ref] ?? null : null;
export function aheadBehind(s, a, b) { return [range(s.commits, b, a).length, range(s.commits, a, b).length]; }

/** Turn a name such as HEAD~2, main, origin/main or a1b2c3d into a node. */
export function rev(s, name, quiet = false) {
  const no = () => quiet ? null : die(`fatal: ambiguous argument '${name}': unknown revision or path not in the working tree.`);
  const m = /^(.*?)((?:[~^]\d*)*)$/.exec(name), base = m[1] || "HEAD"; let id, at;
  if (base === "HEAD" || base === "@") id = headId(s);
  else if ((at = /^(?:HEAD)?@\{(\d+)\}$/.exec(base))) id = s.reflog[+at[1]]?.id;
  else if ((at = /^(.*)@\{(?:u|upstream)\}$/.exec(base))) id = s.track[s.up[at[1] || s.head.ref]];
  else if ((at = /^stash(?:@\{(\d+)\})?$/.exec(base))) id = s.stash[+(at[1] ?? 0)]?.base;
  else if (has(s.refs, base)) id = s.refs[base]; else if (has(s.tags, base)) id = s.tags[base].id; else if (has(s.track, base)) id = s.track[base];
  else if (/^[0-9a-f]{4,}$/.test(base)) id = Object.keys(s.commits).find(x => x.startsWith(base));
  if (!id) return no();
  for (const [, c, n] of m[2].matchAll(/([~^])(\d*)/g)) { const k = n === "" ? 1 : +n; if (c === "~") for (let i = 0; i < k; i++) { id = s.commits[id].parents[0]; if (!id) return no(); } else if (k) { id = s.commits[id].parents[k - 1]; if (!id) return no(); } }
  return id;
}
