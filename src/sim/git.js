/** Git, small but honest. Every handler changes the world move by move and calls x.frame() after each move. */
import { GitError, aheadBehind, clone, copy, delta, die, has, headId, headTree, ignored, isAncestor, ME, mergeBase, mergeTrees, newest, node, range, reach, repo, rev, short, status, subject, treeOf, upstream } from "./core.js";
import { diffLines, hunks } from "./diff.js";
import { syncReviews } from "./hub.js";

/** Reads options. spec: { "-m": "msg=", "--amend": "amend" }, a name with = takes a value, =? a value only as --x=y. */
export function opts(cmd, args, spec) {
  const o = { _: [], paths: null };
  for (let i = 0; i < args.length; i++) {
    let a = args[i], v = null; if (o.paths) { o.paths.push(a); continue; } if (a === "--") { o.paths = []; continue; }
    if (a[0] !== "-" || a === "-") { o._.push(a); continue; }
    const e = a.startsWith("--") ? a.indexOf("=") : -1; if (e > 0) { v = a.slice(e + 1); a = a.slice(0, e); }
    const put = k => { const d = spec[k]; if (!d) die(`The simulator does not know the option ${k} of ${cmd}.`, 129); if (d.endsWith("=")) { const n = d.slice(0, -1); v ??= args[++i]; if (v === undefined) die(`error: option \`${k.replace(/^-+/, "")}' requires a value`, 129); if (n === "msg" && o.msg !== undefined) o.msg += "\n\n" + v; else o[n] = v; v = null; } else o[d] = true; };
    if (a.startsWith("--") || spec[a]) { put(a); continue; }
    if (/^-\d+$/.test(a) && spec["-n"]) { o.n = a.slice(1); continue; }
    const S = a.slice(1); for (let k = 0; k < S.length; k++) { const f = "-" + S[k]; if (spec[f]?.endsWith("=") && k + 1 < S.length) { v = S.slice(k + 1); put(f); break; } put(f); }
  } return o;
}
const s7 = short, where = s => s.head.ref ?? null;
const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
const clean = p => p.replace(/^\.\//, "").replace(/\/$/, "");
/** Paths that a name on the command line means: a file, a folder, a dot or a *.txt. */
function match(all, arg) { const a = clean(arg); if (a === "." || a === "") return [...all]; if (a.includes("*")) { const r = new RegExp("^" + a.split("*").map(x => x.replace(/[.+^${}()|[\]\\?]/g, "\\$&")).join(".*") + "$"); return [...all].filter(p => r.test(p)); } return [...all].filter(p => p === a || p.startsWith(a + "/")); }
const log = (s, msg) => { s.reflog.unshift({ id: headId(s), msg }); };
/** Move whatever HEAD stands on: the branch, or HEAD itself. */
function move(s, id) { if (s.head.ref) s.refs[s.head.ref] = id; else s.head = { id }; }
const on = s => s.head.ref ? `The label ${s.head.ref}` : "HEAD";
const needCommit = s => headId(s) ?? die("fatal: your current branch does not have any commits yet");
const needNoOp = s => { if (s.op) die(`fatal: a ${s.op.kind} is still in progress. Finish it with git ${s.op.kind} --continue or stop it with git ${s.op.kind} --abort.`); };

/** Take the folder and the staging area from one tree to another, but never over work that is not saved. */
function shift(s, to, verb) {
  const from = headTree(s), lost = [], loose = [];
  for (const { path: p } of delta(from, to)) { const f = s.files[p], i = s.index[p]; if (f === to[p] && (i === to[p] || i === from[p])) continue; if (from[p] === undefined && i === undefined) { if (f !== undefined && f !== to[p]) loose.push(p); } else if (f !== from[p] || i !== from[p]) lost.push(p); }
  if (lost.length) die(`error: Your local changes to the following files would be overwritten by ${verb}:\n${lost.map(p => "\t" + p).join("\n")}\nPlease commit your changes or stash them before you ${verb === "checkout" ? "switch branches" : verb}.\nAborting`, 1);
  if (loose.length) die(`error: The following untracked working tree files would be overwritten by ${verb}:\n${loose.map(p => "\t" + p).join("\n")}\nPlease move or remove them before you ${verb === "checkout" ? "switch branches" : verb}.\nAborting`, 1);
  for (const { path: p } of delta(from, to)) for (const T of [s.files, s.index]) if (to[p] === undefined) delete T[p]; else T[p] = to[p];
}
/** Throw away everything that differs from a tree. Untracked files stay. */
function force(s, to) { for (const p of new Set([...Object.keys(s.index), ...Object.keys(headTree(s))])) if (to[p] === undefined) delete s.files[p]; Object.assign(s.files, to); s.index = { ...to }; }

function stat(x, a, b, total = true) {
  const D = delta(a, b); let plus = 0, minus = 0;
  for (const d of D) { const L = diffLines(a[d.path] ?? "", b[d.path] ?? ""), p = L.filter(l => l[0] === "+").length, m = L.filter(l => l[0] === "-").length; plus += p; minus += m; x.out(` ${d.path} | ${p + m} ${"+".repeat(Math.min(p, 20))}${"-".repeat(Math.min(m, 20))}`); }
  if (total) sum(x, D.length, plus, minus); return D;
}
const sum = (x, n, p, m) => x.out(` ${n} file${n === 1 ? "" : "s"} changed${p ? `, ${plural(p, "insertion")}(+)` : ""}${m ? `, ${plural(m, "deletion")}(-)` : ""}`);
const count = (a, b) => { let p = 0, m = 0; const D = delta(a, b); for (const d of D) for (const l of diffLines(a[d.path] ?? "", b[d.path] ?? "")) if (l[0] === "+") p++; else if (l[0] === "-") m++; return [D.length, p, m]; };
function patch(x, a, b) {
  for (const { path: p, kind } of delta(a, b)) {
    x.out(`diff --git a/${p} b/${p}`, "bold"); if (kind === "new") x.out("new file mode 100644", "bold"); if (kind === "deleted") x.out("deleted file mode 100644", "bold");
    x.out(`--- ${kind === "new" ? "/dev/null" : "a/" + p}`, "bold"); x.out(`+++ ${kind === "deleted" ? "/dev/null" : "b/" + p}`, "bold");
    for (const h of hunks(a[p] ?? "", b[p] ?? "")) { x.out(h.head, "hunk"); for (const [c, l] of h.body) x.out(c + l, c === "+" ? "add" : c === "-" ? "del" : ""); }
  }
}
export function decorate(s, id) {
  const L = [], h = s.head.ref; if (headId(s) === id) L.push(h ? `HEAD -> ${h}` : "HEAD");
  for (const [n, t] of Object.entries(s.tags)) if (t.id === id) L.push(`tag: ${n}`);
  for (const [n, t] of Object.entries(s.track)) if (t === id) L.push(n);
  for (const [n, t] of Object.entries(s.refs)) if (t === id && n !== h) L.push(n);
  return L.length ? ` (${L.join(", ")})` : "";
}
const DAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"], MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"], two = n => String(n).padStart(2, "0");
const date = t => { const d = new Date(t); return `${DAY[d.getUTCDay()]} ${MON[d.getUTCMonth()]} ${d.getUTCDate()} ${two(d.getUTCHours())}:${two(d.getUTCMinutes())}:00 ${d.getUTCFullYear()} +0000`; };
function entry(x, c, pre = "") { const P = pre ? pre.replace("*", "|") : ""; x.out(`${pre}commit ${c.id}${decorate(x.s, c.id)}`, "id"); if (c.parents.length > 1) x.out(`${P}Merge: ${c.parents.map(s7).join(" ")}`); x.out(`${P}Author: ${c.by} <${c.by}@local.example>`); x.out(`${P}Date:   ${date(c.t)}`); x.out(P.trimEnd()); for (const l of c.msg.split("\n")) x.out(`${P}    ${l}`); }

/** The drawing of git log --graph. */
function graph(x, ids, show) {
  let cols = []; const C = x.s.commits, seen = new Set(ids);
  for (const id of ids) {
    let i = cols.indexOf(id); if (i < 0) { cols.push(id); i = cols.length - 1; }
    show(C[id], cols.map((_, k) => k === i ? "*" : "|").join(" ") + " ");
    const P = C[id].parents.filter(p => seen.has(p)); if (!P.length) { cols.splice(i, 1); continue; }
    cols[i] = P[0];
    if (P[1] && !cols.includes(P[1])) { x.out(cols.map((_, k) => k === i ? "|\\" : "|").join(" ")); cols.splice(i + 1, 0, P[1]); }
    for (let k = cols.length - 1; k > 0; k--) if (cols.indexOf(cols[k]) < k) { x.out(cols.map((_, n) => n === k ? "" : "|").slice(0, k).join(" ") + "/" + cols.slice(k + 1).map(() => " /").join("")); cols.splice(k, 1); }
  }
}

function mergedMessage(s, name) { const into = s.head.ref; return `Merge ${has(s.track, name) ? "remote-tracking branch" : has(s.tags, name) ? "tag" : /^[0-9a-f]{4,}$/.test(name) ? "commit" : "branch"} '${name}'${into && into !== s.config["init.defaultBranch"] ? ` into ${into}` : ""}`; }
function conflictOut(x, L) { for (const c of L) x.out(c.kind === "modify/delete" ? `CONFLICT (modify/delete): ${c.path} was deleted on one side and changed on the other. The changed version is left in the tree.` : `CONFLICT (${c.kind}): Merge conflict in ${c.path}`, "err"); }
/** Put a merged tree in place, with the conflicts still open in the folder. */
function lay(s, r) { const bad = new Set(r.conflicts.map(c => c.path)), ours = headTree(s); for (const p of new Set([...Object.keys(ours), ...Object.keys(r.tree)])) { if (r.tree[p] === undefined) { delete s.files[p]; delete s.index[p]; } else { if (ours[p] !== r.tree[p] || bad.has(p)) s.files[p] = r.tree[p]; if (!bad.has(p)) s.index[p] = r.tree[p]; } } }
const guard = (s, tree, verb) => { const t = clone(s); shift(t, tree, verb); };
const needClean = (s, verb) => { const t = status(s); if (t.unstaged.length) die(`error: cannot ${verb}: You have unstaged changes.\nerror: Please commit or stash them.`, 1); if (t.staged.length) die(`error: cannot ${verb}: Your index contains uncommitted changes.\nerror: Please commit or stash them.`, 1); };

function doMerge(x, name, o = {}) {
  const s = x.s, id = rev(s, name, true) ?? die(`merge: ${name} - not something we can merge`, 1), me = headId(s);
  if (!me) { shift(s, treeOf(s, id), "merge"); move(s, id); log(s, `merge ${name}: Fast-forward`); return x.frame(`${on(s)} now points at ${s7(id)}, and the files are here.`); }
  if (isAncestor(s.commits, id, me)) return x.out("Already up to date.");
  const ff = isAncestor(s.commits, me, id);
  if (o.ffonly && !ff) die("fatal: Not possible to fast-forward, aborting.");
  if (ff && !o.noff && !o.squash) {
    const a = headTree(s), b = treeOf(s, id); guard(s, b, "merge"); x.out(`Updating ${s7(me)}..${s7(id)}`); x.out("Fast-forward");
    x.frame(`Nothing new happened on ${s.head.ref ?? "HEAD"} since the two split, so no new commit is needed. This is a fast-forward.`);
    shift(s, b, "merge"); move(s, id); log(s, `merge ${name}: Fast-forward`); stat(x, a, b); return x.frame(`${on(s)} simply slides forward to ${s7(id)}. The files follow.`);
  }
  const base = mergeBase(s.commits, me, id), r = mergeTrees(treeOf(s, base), headTree(s), treeOf(s, id), [s.head.ref ? "HEAD" : "HEAD", name]); needOpen(s, r.tree, "merge");
  if (base) x.frame(`Git finds the last commit both sides share: ${s7(base)}, "${subject(s.commits[base])}". It compares both sides with it.`);
  for (const p of r.auto) x.out(`Auto-merging ${p}`); const msg = o.msg ?? mergedMessage(s, name);
  if (r.conflicts.length) { lay(s, r); s.op = { kind: "merge", other: id, name, msg, conflicts: r.conflicts.map(c => c.path), orig: me, squash: !!o.squash }; conflictOut(x, r.conflicts); x.out("Automatic merge failed; fix conflicts and then commit the result."); x.frame(`Both sides changed the same lines in ${r.conflicts.map(c => c.path).join(", ")}. Git stops, writes both versions into your folder, and waits for you.`); return 1; }
  lay(s, r); if (o.squash) { x.out("Squash commit -- not updating HEAD"); x.out("Automatic merge went well; stopped before committing as requested"); s.squash = msg; return x.frame("All changes of the branch are in the staging area as one pile. No commit yet: you commit it yourself."); }
  x.frame("The changes of both sides are put together. Nothing collided.");
  const a = headTree(s), n = node(s, { tree: s.index, parents: [me, id], msg }); x.frame(`A merge commit, ${s7(n)}, with two parents: ${s7(me)} and ${s7(id)}.`);
  move(s, n); log(s, `merge ${name}: Merge made by the 'ort' strategy.`); x.out("Merge made by the 'ort' strategy."); stat(x, a, treeOf(s, n)); x.frame(`${on(s)} moves onto the merge commit. Now it holds both stories.`);
}
/** A merge may start with changes in the folder, as long as it does not touch those files. The staging area has to be clean. */
function needOpen(s, tree, verb) { if (status(s).staged.length) die(`error: Your local changes to the following files would be overwritten by ${verb}:\n${status(s).staged.map(d => "\t" + d.path).join("\n")}\nPlease commit your changes or stash them before you ${verb}.\nAborting`, 1); guard(s, tree, verb); }

/** Rebase, cherry-pick and revert all do the same: play the change of one node again, somewhere else. */
function replay(x) {
  const s = x.s, op = s.op;
  while (op.todo.length) {
    const id = op.todo[0], c = s.commits[id], par = c.parents[0] ?? null, back = op.kind === "revert", now = headTree(s);
    const r = back ? mergeTrees(c.tree, now, treeOf(s, par), ["HEAD", `parent of ${s7(id)} (${subject(c)})`]) : mergeTrees(treeOf(s, par), now, c.tree, ["HEAD", `${s7(id)} (${subject(c)})`]);
    const msg = back ? `Revert "${subject(c)}"\n\nThis reverts commit ${id}.` : c.msg;
    if (r.conflicts.length) { lay(s, r); for (const p of r.auto) x.out(`Auto-merging ${p}`); conflictOut(x, r.conflicts); op.conflicts = r.conflicts.map(k => k.path); op.msg = msg; op.now = id; x.out(`${back ? "error: could not revert" : "error: could not apply"} ${s7(id)}... ${subject(c)}`, "err"); x.out(`hint: Fix the files, then: git add FILE, git ${op.kind} --continue. To stop: git ${op.kind} --abort`, "dim"); x.frame(`${s7(id)} touches lines that look different here. Git stops at this one and waits for you.`); return 1; }
    op.todo.shift();
    if (!delta(now, r.tree).length) { x.out(op.kind === "rebase" ? `dropping ${s7(id)} ${subject(c)} -- patch contents already upstream` : `The change of ${s7(id)} is already here. Nothing to do.`); x.frame(`The change of ${s7(id)} is already here, so it is skipped.`); continue; }
    lay(s, r); made(x, c, msg, now);
  } return finish(x);
}
function made(x, c, msg, now) {
  const s = x.s, op = s.op, n = node(s, { tree: s.index, parents: [headId(s)], msg, by: op.kind === "revert" ? ME : c.by }); move(s, n); log(s, op.kind === "rebase" ? `rebase (pick): ${msg.split("\n")[0]}` : `${op.kind}: ${msg.split("\n")[0]}`);
  if (op.kind !== "rebase") { x.out(`[${s.head.ref ?? "detached HEAD"} ${s7(n)}] ${msg.split("\n")[0]}`); sum(x, ...count(now, s.commits[n].tree)); }
  x.frame(op.kind === "revert" ? `A new commit, ${s7(n)}, does the exact opposite of ${s7(c.id)}. The old commit stays in the history.` : `The change of ${s7(c.id)} is played again as a new commit, ${s7(n)}. Same change, new parent, so a new name.`);
}
function finish(x) {
  const s = x.s, op = s.op; if (op.kind === "rebase") { if (op.branch) { s.refs[op.branch] = headId(s); s.head = { ref: op.branch }; log(s, `rebase (finish): returning to refs/heads/${op.branch}`); } x.out(`Successfully rebased and updated ${op.branch ? "refs/heads/" + op.branch : "HEAD"}.`); s.op = null; x.frame(`${op.branch ? `The label ${op.branch}` : "HEAD"} moves to the end of the new row. The old commits are still there, but no label leads to them.`); }
  s.op = null;
}
function goOn(x, kind) {
  const s = x.s, op = s.op; if (op?.kind !== kind) die(`fatal: no ${kind} in progress`); if (op.conflicts.length) die(`error: ${kind === "merge" ? "Committing" : "Going on"} is not possible because you have unmerged files:\n${op.conflicts.map(p => "\t" + p).join("\n")}\nhint: Fix them up in the work tree, and then use 'git add <file>'.`);
  if (kind === "merge") return commit(x, op.msg);
  const id = op.todo.shift(), now = headTree(s); if (delta(now, s.index).length) made(x, s.commits[id], op.msg, now); else x.out(`Nothing is left of ${s7(id)}, so it is skipped.`); return replay(x);
}
function abort(x, kind) { const s = x.s, op = s.op; if (op?.kind !== kind) die(`fatal: There is no ${kind} to abort.`); force(s, treeOf(s, op.orig)); if (op.kind === "rebase" && op.branch) { s.head = { ref: op.branch }; s.refs[op.branch] = op.orig; } else move(s, op.orig); log(s, `${kind}: aborted`); s.op = null; x.frame(`Everything is back to where it was before the ${kind}.`); }

function commit(x, msg, o = {}) {
  const s = x.s, op = s.op, old = headId(s), before = o.amend ? treeOf(s, s.commits[old].parents[0]) : headTree(s), merge = op?.kind === "merge" && !op.squash;
  if (op?.conflicts.length) die(`error: Committing is not possible because you have unmerged files.\nhint: Fix them up in the work tree, and then use 'git add <file>'\nhint: as appropriate to mark resolution and make a commit.\nU\t${op.conflicts.join("\nU\t")}\nfatal: Exiting because of an unresolved conflict.`);
  if (!merge && !o.empty && !o.amend && !delta(headTree(s), s.index).length) { showStatus(x); return 1; }
  const parents = o.amend ? s.commits[old].parents : merge ? [old, op.other] : old ? [old] : [], n = node(s, { tree: s.index, parents, msg });
  x.frame(o.amend ? `Git cannot change a commit. It makes a new one, ${s7(n)}, next to the old ${s7(old)}, with the same parent.` : parents.length > 1 ? `A merge commit, ${s7(n)}, with two parents.` : `The staging area becomes a commit: ${s7(n)}.${old ? ` It points back at its parent, ${s7(old)}.` : " It is the very first one, so it has no parent."}`);
  move(s, n); if (merge || op?.kind === "merge") s.op = null; delete s.squash; log(s, `commit${o.amend ? " (amend)" : merge ? " (merge)" : old ? "" : " (initial)"}: ${msg.split("\n")[0]}`);
  x.out(`[${where(s) ?? "detached HEAD"}${old ? "" : " (root-commit)"} ${s7(n)}] ${msg.split("\n")[0]}`); if (delta(before, s.index).length) sum(x, ...count(before, s.index));
  x.frame(`${on(s)} moves to ${s7(n)}.${o.amend ? " The old commit has no label any more." : s.head.ref ? " HEAD stays attached to it." : " No branch comes along, because HEAD is detached."}`);
}

function trackLines(s) {
  const u = upstream(s); if (!u) return []; if (!s.track[u]) return [`Your branch is based on '${u}', but the upstream is gone.`]; if (!headId(s)) return [];
  const [a, b] = aheadBehind(s, headId(s), s.track[u]); return !a && !b ? [`Your branch is up to date with '${u}'.`] : a && b ? [`Your branch and '${u}' have diverged,`, `and have ${a} and ${b} different commits each, respectively.`] : a ? [`Your branch is ahead of '${u}' by ${plural(a, "commit")}.`, '  (use "git push" to publish your local commits)'] : [`Your branch is behind '${u}' by ${plural(b, "commit")}, and can be fast-forwarded.`, '  (use "git pull" to update your local branch)'];
}
const folded = (s, L) => [...new Set(L.map(p => { const parts = p.split("/"); for (let i = 1; i < parts.length; i++) { const d = parts.slice(0, i).join("/") + "/"; if (!Object.keys(s.index).some(q => q.startsWith(d))) return d; } return p; }))];
function showStatus(x) {
  const s = x.s, t = status(s), op = s.op, W = { new: "new file:   ", modified: "modified:   ", deleted: "deleted:    " };
  x.out(op?.kind === "rebase" ? `interactive rebase in progress; onto ${s7(op.onto)}` : s.head.ref ? `On branch ${s.head.ref}` : `HEAD detached at ${s7(s.head.id)}`, op?.kind === "rebase" || !s.head.ref ? "err" : ""); if (op?.kind === "rebase") x.out(`You are currently rebasing branch '${op.branch}' on '${s7(op.onto)}'.`); trackLines(s).forEach(l => x.out(l)); if (!headId(s)) x.out("\nNo commits yet");
  if (op && op.kind !== "rebase") x.out(op.conflicts.length ? op.kind === "merge" ? "\nYou have unmerged paths.\n  (fix conflicts and run \"git commit\")\n  (use \"git merge --abort\" to abort the merge)" : `\nYou are currently in a ${op.kind}.\n  (fix conflicts and run "git ${op.kind} --continue")` : `\nAll conflicts fixed but you are still ${op.kind === "merge" ? "merging" : `in a ${op.kind}`}.\n  (use "git ${op.kind === "merge" ? "commit" : op.kind + " --continue"}" to conclude it)`);
  else if (op) x.out(op.conflicts.length ? '  (fix conflicts and then run "git rebase --continue")\n  (use "git rebase --abort" to check out the original branch)' : '  (all conflicts fixed: run "git rebase --continue")');
  if (t.staged.length) { x.out(`\nChanges to be committed:\n  (use "git ${headId(s) ? "restore --staged" : "rm --cached"} <file>..." to unstage)`); t.staged.forEach(d => x.out(`\t${W[d.kind]}${d.path}`, "add")); }
  if (t.unmerged.length) { x.out('\nUnmerged paths:\n  (use "git add <file>..." to mark resolution)'); t.unmerged.forEach(p => x.out(`\tboth modified:   ${p}`, "del")); }
  if (t.unstaged.length) { x.out('\nChanges not staged for commit:\n  (use "git add <file>..." to update what will be committed)\n  (use "git restore <file>..." to discard changes in working directory)'); t.unstaged.forEach(d => x.out(`\t${W[d.kind]}${d.path}`, "del")); }
  if (t.untracked.length) { x.out('\nUntracked files:\n  (use "git add <file>..." to include in what will be committed)'); folded(s, t.untracked).forEach(p => x.out(`\t${p}`, "del")); }
  if (!t.staged.length) { const un = t.unstaged.length || t.unmerged.length; if (un) x.out('\nno changes added to commit (use "git add" and/or "git commit -a")'); else if (t.untracked.length) x.out('\nnothing added to commit but untracked files present (use "git add" to track)'); else if (!op) x.out(headId(s) ? "nothing to commit, working tree clean" : '\nnothing to commit (create/copy files and use "git add" to track)'); }
}
const validName = n => /^[A-Za-z0-9_][\w./-]*$/.test(n) && !/\.\.|\/$|\.lock$|\/\//.test(n);
function switchTo(x, name, o = {}) {
  const s = x.s; needNoOp(s); if (name === "-") name = s.prev ?? die("fatal: invalid reference: @{-1}"); const from = s.head.ref ?? headId(s);
  if (o.create) {
    if (!validName(name)) die(`fatal: '${name}' is not a valid branch name`); if (has(s.refs, name) && !o.reset) die(`fatal: a branch named '${name}' already exists`); const id = o.start ? rev(s, o.start) : headId(s);
    if (!id) { s.head = { ref: name }; x.out(`Switched to a new branch '${name}'`); return x.frame(`HEAD is attached to ${name}. The label appears with the first commit.`); }
    guard(s, treeOf(s, id), "checkout"); s.refs[name] = id; if (o.start && has(s.track, o.start)) s.up[name] = o.start; x.frame(`A new label, ${name}, on the commit ${s7(id)}. No files were copied.`); shift(s, treeOf(s, id), "checkout");
  } else if (!has(s.refs, name)) {
    const t = Object.keys(s.track).find(k => k.slice(k.indexOf("/") + 1) === name);
    if (t && !o.detach) { guard(s, treeOf(s, s.track[t]), "checkout"); s.refs[name] = s.track[t]; s.up[name] = t; x.out(`branch '${name}' set up to track '${t}'.`); x.frame(`Your own label ${name} appears next to ${t}.`); }
    else { const id = rev(s, name, true); if (!id) die(`fatal: invalid reference: ${name}`); if (!o.detach) die(`fatal: a branch is expected, got commit '${name}'\nhint: If you want to detach HEAD at the commit, try again with the --detach option.`);
      shift(s, treeOf(s, id), "checkout"); s.prev = from; s.head = { id }; log(s, `checkout: moving from ${from} to ${name}`); x.out(`HEAD is now at ${s7(id)} ${subject(s.commits[id])}`); x.out("You are in 'detached HEAD' state. A commit made here belongs to no branch.", "dim"); return x.frame(`HEAD stands directly on ${s7(id)}, on no branch. That is a detached HEAD.`); }
  } else if (o.detach) { s.head = { id: s.refs[name] }; s.prev = from; return x.frame("HEAD stands directly on the commit now, on no branch."); }
  if (s.head.ref === name) return x.out(`Already on '${name}'`);
  const a = headTree(s), b = treeOf(s, s.refs[name]), left = !s.head.ref && headId(s), n = delta(a, b).length; shift(s, b, "checkout"); s.head = { ref: name }; s.prev = from;
  if (left && !reach(s.commits, ...Object.values(s.refs), ...Object.values(s.track)).has(left)) x.out(`Warning: you are leaving 1 or more commits behind, not connected to any of your branches:\n  ${s7(left)} ${subject(s.commits[left])}`, "err");
  log(s, `checkout: moving from ${from} to ${name}`); x.out(`Switched to ${o.create ? "a new branch" : "branch"} '${name}'`); if (!o.create) trackLines(s).forEach(l => x.out(l)); x.frame(`HEAD is attached to ${name}.${n ? ` ${plural(n, "file")} in your folder changed to match it.` : " The files stay as they are."}`);
}
function restore(x, args, o) {
  const s = x.s; if (!args.length) die("fatal: you must specify path(s) to restore"); const src = o.source ? treeOf(s, rev(s, o.source)) : o.staged ? headTree(s) : s.index, all = new Set([...Object.keys(src), ...Object.keys(s.index)]), hit = [];
  for (const a of args) { const m = match(all, a); if (!m.length) die(`error: pathspec '${a}' did not match any file(s) known to git`, 1); hit.push(...m); }
  const into = [...(o.staged ? [s.index] : []), ...(!o.staged || o.worktree ? [s.files] : [])]; if (!o.staged && hit.some(p => s.op?.conflicts.includes(p))) die(`error: path '${hit[0]}' is unmerged`, 1);
  for (const p of hit) for (const T of into) if (src[p] === undefined) delete T[p]; else T[p] = src[p]; if (o.both) for (const p of hit) if (src[p] !== undefined) s.index[p] = src[p];
  x.frame(o.source ? `${hit.join(", ")} looks like it did in ${o.source}. The labels did not move.` : o.staged ? `${hit.join(", ")} left the staging area. Your edit is still in your folder.` : `${hit.join(", ")} is back to the staged version. The edit in your folder is gone for good.`);
}

// ---------- remotes ----------
const remoteRepo = (s, name) => { if (!has(s.remotes, name)) die(`fatal: '${name}' does not appear to be a git repository\nfatal: Could not read from remote repository.`); return s.hub[s.remotes[name].repo] ?? die(`remote: Repository not found.\nfatal: repository '${s.remotes[name].url}' not found`); };
export const urlOf = name => `https://github.com/${name}.git`;
export const repoOf = url => /(?:github\.com[/:])?([\w.-]+\/[\w.-]+?)(?:\.git)?\/?$/.exec(url)?.[1] ?? null;
function fetchFrom(x, name, o = {}) {
  const s = x.s, R = remoteRepo(s, name), L = [], old = { ...s.track };
  for (const [b, id] of Object.entries(R.branches)) { const k = `${name}/${b}`; if (s.track[k] === id) continue; copy(R.commits, s.commits, id); L.push(`${old[k] ? isAncestor(s.commits, old[k], id) ? `   ${s7(old[k])}..${s7(id)}` : ` + ${s7(old[k])}...${s7(id)}` : " * [new branch]     "}  ${b.padEnd(10)} -> ${k}${old[k] && !isAncestor(s.commits, old[k], id) ? "  (forced update)" : ""}`); }
  for (const [t, v] of Object.entries(R.tags)) if (!s.tags[t]) { copy(R.commits, s.commits, v.id); s.tags[t] = clone(v); L.push(` * [new tag]          ${t.padEnd(10)} -> ${t}`); }
  const gone = o.prune ? Object.keys(s.track).filter(k => k.startsWith(name + "/") && !has(R.branches, k.slice(name.length + 1))) : [];
  if (L.length) x.frame("The commits you did not have yet are copied into your repository. No label has moved.");
  for (const [b, id] of Object.entries(R.branches)) s.track[`${name}/${b}`] = id; for (const k of gone) { delete s.track[k]; L.push(` - [deleted]          (none)     -> ${k}`); }
  if (!L.length) return false; x.out(`From ${s.remotes[name].url.replace(/\.git$/, "")}`); L.forEach(l => x.out(l)); x.frame(`The remote labels (${name}/…) now show what GitHub has.${gone.length ? ` ${gone.join(", ")} is gone there, so it is gone here.` : ""} Your own branches and files did not move.`); return true;
}
function push(x, args) {
  const s = x.s, o = opts("git push", args, { "-u": "up", "--set-upstream": "up", "-f": "force", "--force": "force", "--force-with-lease": "lease", "-d": "del", "--delete": "del", "--tags": "tags" }); needCommit(s);
  let [name, ...specs] = o._; const cur = s.head.ref, up = upstream(s); if (!Object.keys(s.remotes).length) die("fatal: No configured push destination.\nEither specify the URL from the command-line or configure a remote repository using\n\n    git remote add <name> <url>");
  if (!name) { name = up ? up.split("/")[0] : has(s.remotes, "origin") ? "origin" : Object.keys(s.remotes)[0]; if (!o.tags) { if (!cur) die("fatal: You are not currently on a branch."); if (!up) die(`fatal: The current branch ${cur} has no upstream branch.\nTo push the current branch and set the remote as upstream, use\n\n    git push --set-upstream ${name} ${cur}\n`); } }
  const R = remoteRepo(s, name), jobs = []; if (R.name.split("/")[0] !== ME && !R.team) die(`remote: Permission to ${R.name}.git denied to ${ME}.\nfatal: unable to access '${s.remotes[name].url}': The requested URL returned error: 403`);
  if (o.tags) for (const t of Object.keys(s.tags)) if (!R.tags[t]) jobs.push({ tag: t }); if (!specs.length && !o.tags) specs = [cur ?? die("fatal: You are not currently on a branch.")];
  for (const q of specs) { let [a, b] = (o.del ? ":" + q : q).split(":"); let f = false; if (a[0] === "+") { a = a.slice(1); f = true; } if (a === "" && b) { jobs.push({ del: b }); continue; } if (a === "HEAD") a = cur; if (has(s.tags, a) && !has(s.refs, a)) jobs.push({ tag: a }); else if (!has(s.refs, a)) die(`error: src refspec ${a} does not match any\nerror: failed to push some refs to '${s.remotes[name].url}'`, 1); else jobs.push({ from: a, to: b || a, force: f || o.force }); }
  let moved = false; const L = [];
  for (const j of jobs) {
    if (j.tag) { if (R.tags[j.tag]) continue; copy(s.commits, R.commits, s.tags[j.tag].id); R.tags[j.tag] = clone(s.tags[j.tag]); L.push(` * [new tag]         ${j.tag} -> ${j.tag}`); moved = true; continue; }
    if (j.del) { if (!has(R.branches, j.del)) die(`error: unable to delete '${j.del}': remote ref does not exist\nerror: failed to push some refs to '${s.remotes[name].url}'`, 1); if (R.def === j.del) die(`remote: error: refusing to delete the current branch: refs/heads/${j.del}`, 1); delete R.branches[j.del]; delete s.track[`${name}/${j.del}`]; for (const p of R.prs) if (p.state === "open" && p.head === j.del && p.repo === R.name) p.state = "closed"; L.push(` - [deleted]         ${j.del}`); moved = true; continue; }
    const id = s.refs[j.from], old = R.branches[j.to], k = `${name}/${j.to}`; if (old === id) { if (o.up) s.up[j.from] = k; s.track[k] = id; continue; }
    const no = why => die(`To ${s.remotes[name].url}\n ! [rejected]        ${j.from} -> ${j.to} (${why})\nerror: failed to push some refs to '${s.remotes[name].url}'${why === "stale info" ? "" : `\nhint: Updates were rejected because ${why === "fetch first" ? "the remote contains work that you do not have locally." : "the tip of your current branch is behind its remote counterpart."}\nhint: Integrate the remote changes (e.g. 'git pull') before pushing again.`}`, 1);
    if (R.protect.includes(j.to) && old) die(`remote: error: GH006: Protected branch update failed for refs/heads/${j.to}.\nremote: error: Changes must be made through a pull request.\nTo ${s.remotes[name].url}\n ! [remote rejected] ${j.from} -> ${j.to} (protected branch hook declined)\nerror: failed to push some refs to '${s.remotes[name].url}'`, 1);
    const ff = !old || (s.commits[old] && isAncestor(s.commits, old, id)); if (old && o.lease && s.track[k] !== old) no("stale info"); if (!ff && !j.force && !o.lease) no(s.commits[old] ? "non-fast-forward" : "fetch first");
    copy(s.commits, R.commits, id); x.frame(`The commits that ${R.name} did not have are copied to GitHub.`); R.branches[j.to] = id; if (Object.keys(R.branches).length === 1) R.def = j.to; s.track[k] = id; if (o.up) s.up[j.from] = k; moved = true;
    L.push(old ? ff ? `   ${s7(old)}..${s7(id)}  ${j.from} -> ${j.to}` : ` + ${s7(old)}...${s7(id)} ${j.from} -> ${j.to} (forced update)` : ` * [new branch]      ${j.from} -> ${j.to}`); syncReviews(R, s); x.frame(`On GitHub, ${j.to} points at ${s7(id)}${ff ? "" : ", and the old commits there lost their label"}. Your ${k} remembers that.`);
  }
  if (!moved) { if (jobs.some(j => j.from) && o.up) x.out(`branch '${jobs[0].from}' set up to track '${s.up[jobs[0].from]}'.`); return x.out("Everything up-to-date"); }
  x.out(`To ${s.remotes[name].url}`); L.forEach(l => x.out(l)); if (o.up && jobs[0]?.from) x.out(`branch '${jobs[0].from}' set up to track '${s.up[jobs[0].from]}'.`); if (jobs.some(j => j.tag || j.del)) x.frame("GitHub has the same labels now.");
}
function rebaseOn(x, name) {
  const s = x.s, to = rev(s, name, true) ?? die(`fatal: invalid upstream '${name}'`), me = needCommit(s); needNoOp(s); needClean(s, "rebase");
  if (isAncestor(s.commits, to, me)) return x.out(`Current branch ${s.head.ref ?? "HEAD"} is up to date.`);
  if (isAncestor(s.commits, me, to)) { shift(s, treeOf(s, to), "rebase"); move(s, to); log(s, `rebase (finish): ${s.head.ref}`); x.out(`Successfully rebased and updated refs/heads/${s.head.ref}.`); return x.frame(`You had nothing of your own, so ${s.head.ref ?? "HEAD"} just slides forward to ${s7(to)}.`); }
  const todo = range(s.commits, to, me).reverse().filter(id => s.commits[id].parents.length < 2), branch = s.head.ref ?? null; x.frame(`These commits are only on ${branch ?? "this side"}: ${todo.map(s7).join(", ")}. They will be played again on top of ${name}.`);
  shift(s, treeOf(s, to), "rebase"); s.head = { id: to }; log(s, `rebase (start): checkout ${name}`); s.op = { kind: "rebase", branch, onto: to, orig: me, todo, conflicts: [] }; x.frame(`HEAD steps over to ${s7(to)}, the end of ${name}.`); return replay(x);
}
const picks = (x, kind, ids) => { const s = x.s; needNoOp(s); needClean(s, kind); s.op = { kind, todo: ids, orig: needCommit(s), conflicts: [] }; return replay(x); };

const cmds = {
  init(x, args) { const s = x.s, o = opts("git init", args, { "-b": "b=", "--initial-branch": "b=" }); if (s.init) return x.out("Reinitialized existing Git repository in /home/ced/" + s.folder + "/.git/"); s.init = true; s.head = { ref: o.b ?? s.config["init.defaultBranch"] }; x.out(`Initialized empty Git repository in /home/ced/${s.folder}/.git/`); x.frame("A hidden folder, .git, appears. It will hold every commit and every label. Your files are not in it yet."); },
  clone(x, args) {
    const s = x.s, o = opts("git clone", args, {}); if (s.inside && s.init) die("The simulator keeps one project at a time, and you are inside one already."); const name = repoOf(o._[0] ?? die("fatal: You must specify a repository to clone.")), R = s.hub[name] ?? die(`remote: Repository not found.\nfatal: repository '${o._[0]}' not found`), id = R.branches[R.def];
    Object.assign(s, { folder: o._[1] ?? name.split("/")[1], inside: false, init: true, files: {}, index: {}, commits: {}, refs: {}, track: {}, up: {}, head: { ref: R.def }, remotes: { origin: { url: urlOf(name), repo: name } }, dirs: [] }); x.out(`Cloning into '${s.folder}'...`);
    for (const [b, c] of Object.entries(R.branches)) { copy(R.commits, s.commits, c); s.track[`origin/${b}`] = c; } s.tags = clone(R.tags); x.frame("All commits of the repository are copied to your computer, with labels that say where GitHub stands: origin/…");
    if (id) { s.refs[R.def] = id; s.up[R.def] = `origin/${R.def}`; s.files = { ...treeOf(s, id) }; s.index = { ...s.files }; log(s, `clone: from ${urlOf(name)}`); } x.out(`remote: Enumerating objects: ${Object.keys(s.commits).length * 3}, done.`); x.frame(`You get your own label ${R.def}, and its files land in the new folder ${s.folder}. Step into it with cd.`);
  },
  config(x, args) { const s = x.s, a = args.filter(v => !["--global", "--local", "--get"].includes(v)); if (a[0] === "--list" || a[0] === "-l") return Object.entries(s.config).forEach(([k, v]) => x.out(`${k}=${v}`)); if (a.length === 1) return has(s.config, a[0]) ? x.out(s.config[a[0]]) : 1; if (a.length < 1) die("usage: git config [--global] <name> [<value>]", 129); s.config[a[0]] = a[1]; x.frame(`${a[0]} is now ${a[1]}.`); },
  status(x, args) {
    const s = x.s, o = opts("git status", args, { "-s": "short", "--short": "short", "-b": "b", "--branch": "b" }); if (!o.short) return showStatus(x); const t = status(s), M = { new: "A", modified: "M", deleted: "D" }, m = {};
    if (o.b) x.out(`## ${s.head.ref ?? "HEAD (no branch)"}${upstream(s) ? "..." + upstream(s) : ""}`); t.staged.forEach(d => { m[d.path] = M[d.kind] + " "; }); t.unstaged.forEach(d => { m[d.path] = (m[d.path]?.[0] ?? " ") + M[d.kind]; }); t.unmerged.forEach(p => { m[p] = "UU"; });
    for (const p of Object.keys(m).sort()) x.out(`${m[p]} ${p}`, m[p][1] === " " ? "add" : "del"); folded(s, t.untracked).forEach(p => x.out(`?? ${p}`, "del"));
  },
  add(x, args) {
    const s = x.s, o = opts("git add", args, { "-A": "all", "--all": "all", "-u": "upd", "--update": "upd", "-f": "force", "--force": "force" }), A = [...o._, ...(o.paths ?? [])]; if (!A.length && !o.all && !o.upd) { x.out("Nothing specified, nothing added.\nhint: Maybe you wanted to say 'git add .'?", "dim"); return; }
    const all = new Set([...Object.keys(s.files), ...Object.keys(s.index)]), P = new Set();
    for (const a of A.length ? A : ["."]) { const m = match(all, a); if (!m.length && a !== ".") die(`fatal: pathspec '${a}' did not match any files`); const no = m.filter(p => s.index[p] === undefined && ignored(s, p)); if (no.length && !o.force && a !== "." && no.length === m.length) die(`The following paths are ignored by one of your .gitignore files:\n${no.join("\n")}\nhint: Use -f if you really want to add them.`, 1); m.filter(p => (o.force || !no.includes(p)) && (!o.upd || s.index[p] !== undefined)).forEach(p => P.add(p)); }
    const hot = [...P].filter(p => s.index[p] !== s.files[p] || s.op?.conflicts.includes(p)).sort(), solved = hot.filter(p => s.op?.conflicts.includes(p)); if (!hot.length) return;
    for (const p of hot) { if (s.files[p] === undefined) delete s.index[p]; else s.index[p] = s.files[p]; if (hot.length < 5 || p === hot.at(-1)) { if (solved.includes(p)) s.op.conflicts = s.op.conflicts.filter(q => q !== p); x.frame(solved.includes(p) ? `${p} is staged, which tells Git: this conflict is solved.` : s.files[p] === undefined ? `The staging area now says: ${p} is deleted.` : hot.length < 5 ? `A copy of ${p}, as it is right now, goes to the staging area.` : `${hot.length} files are copied to the staging area.`); } }
    if (s.op) s.op.conflicts = s.op.conflicts.filter(q => !solved.includes(q));
  },
  commit(x, args) {
    const s = x.s, o = opts("git commit", args, { "-m": "msg=", "--message": "msg=", "-a": "all", "--all": "all", "--amend": "amend", "--no-edit": "same", "--allow-empty": "empty" }); if (o._.length) die(`error: pathspec '${o._[0]}' did not match any file(s) known to git\n(Did you forget the quotes around the message?)`, 1); if (o.amend) { needCommit(s); if (s.op) die(`fatal: You are in the middle of a ${s.op.kind} -- cannot amend.`); }
    if (s.op && s.op.kind !== "merge" && !o.amend) { if (s.op.conflicts.length) return commit(x, ""); return goOn(x, s.op.kind); }
    if (o.all) { const D = status(s).unstaged; for (const d of D) if (d.kind === "deleted") delete s.index[d.path]; else s.index[d.path] = s.files[d.path]; if (s.op) for (const p of s.op.conflicts) { if (s.files[p] === undefined) delete s.index[p]; else s.index[p] = s.files[p]; } if (s.op) s.op.conflicts = []; if (D.length) x.frame(`-a stages every tracked file that changed: ${D.map(d => d.path).join(", ")}.`); }
    const msg = o.msg ?? (s.op ? s.op.msg : o.amend ? s.commits[headId(s)].msg : s.squash ?? null); if (msg === null) { if (!delta(headTree(s), s.index).length) return commit(x, ""); die("The simulator has no editor for messages. Add one with -m \"what you did\".", 1); } if (!msg.trim()) die("Aborting commit due to empty commit message.", 1); return commit(x, msg, o);
  },
  log(x, args) {
    const s = x.s, o = opts("git log", args, { "--oneline": "one", "--graph": "graph", "--all": "all", "-n": "n=", "--stat": "stat", "-p": "patch", "--patch": "patch", "--decorate": "deco" }); let not = null; const tips = [], P = o.paths ?? [];
    for (const a of o._) { const r = /^(.*)\.\.(.*)$/.exec(a); if (r) { not = rev(s, r[1] || "HEAD"); tips.push(rev(s, r[2] || "HEAD")); } else if (rev(s, a, true)) tips.push(rev(s, a)); else if (match(Object.keys({ ...s.files, ...s.index }), a).length) P.push(a); else rev(s, a); }
    if (o.all) tips.push(...Object.values(s.refs), ...Object.values(s.track), ...Object.values(s.tags).map(t => t.id), headId(s)); else if (!tips.length) tips.push(needCommit(s));
    const hide = not ? reach(s.commits, not) : new Set(); let L = newest(s.commits, [...reach(s.commits, ...tips)].filter(i => !hide.has(i))); const D = id => delta(treeOf(s, s.commits[id].parents[0]), s.commits[id].tree); if (P.length) L = L.filter(id => D(id).some(d => P.some(p => match([d.path], p).length))); if (o.n) L = L.slice(0, +o.n);
    const show = (c, pre) => { if (o.one) x.out(`${pre}${s7(c.id)}${decorate(s, c.id)} ${subject(c)}`, "log"); else { entry(x, c, pre); if (c.id !== L.at(-1)) x.out(pre.replace("*", "|").trimEnd()); } const a = treeOf(s, c.parents[0]); if (o.stat && c.parents.length < 2) stat(x, a, c.tree); if (o.patch && c.parents.length < 2) patch(x, a, c.tree); }; if (o.graph) graph(x, L, show); else L.forEach(id => show(s.commits[id], ""));
  },
  show(x, args) {
    const s = x.s, o = opts("git show", args, { "--stat": "stat" }), a = o._[0] ?? "HEAD", f = /^([^:]+):(.+)$/.exec(a); if (f) { const t = treeOf(s, rev(s, f[1])); if (t[f[2]] === undefined) die(`fatal: path '${f[2]}' does not exist in '${f[1]}'`); return t[f[2]].replace(/\n$/, "").split("\n").forEach(l => x.out(l)); }
    if (s.tags[a]?.msg) { x.out(`tag ${a}`, "id"); x.out(`Tagger: ${ME}\n\n${s.tags[a].msg}\n`); } const c = s.commits[rev(s, a)]; entry(x, c); x.out(""); if (c.parents.length < 2) (o.stat ? stat : patch)(x, treeOf(s, c.parents[0]), c.tree);
  },
  diff(x, args) {
    const s = x.s, o = opts("git diff", args, { "--staged": "staged", "--cached": "staged", "--stat": "stat", "--name-only": "names" }), R = [], P = [...(o.paths ?? [])]; let three = false;
    for (const a of o._) { const r = /^(.*?)(\.{2,3})(.*)$/.exec(a); if (r) { three = r[2] === "..."; R.push(rev(s, r[1] || "HEAD"), rev(s, r[3] || "HEAD")); } else if (rev(s, a, true)) R.push(rev(s, a)); else if (match(Object.keys({ ...s.files, ...s.index }), a).length) P.push(a); else rev(s, a); }
    if (three) R[0] = mergeBase(s.commits, R[0], R[1]); const tracked = {}; for (const p of Object.keys(R.length ? { ...s.index, ...treeOf(s, R[0]) } : s.index)) if (s.files[p] !== undefined) tracked[p] = s.files[p];
    let a = R.length ? treeOf(s, R[0]) : o.staged ? headTree(s) : s.index, b = R.length > 1 ? treeOf(s, R[1]) : o.staged ? s.index : tracked; if (P.length) { const cut = T => Object.fromEntries(Object.entries(T).filter(([p]) => P.some(q => match([p], q).length))); a = cut(a); b = cut(b); }
    if (o.names) return delta(a, b).forEach(d => x.out(d.path)); if (o.stat) { if (delta(a, b).length) stat(x, a, b); return; } patch(x, a, b);
  },
  branch(x, args) {
    const s = x.s, o = opts("git branch", args, { "-d": "del", "--delete": "del", "-D": "kill", "-m": "ren", "--move": "ren", "-M": "ren", "-a": "all", "--all": "all", "-r": "rem", "--remotes": "rem", "-v": "v", "-vv": "vv", "--show-current": "cur", "-u": "up=", "--set-upstream-to": "up=", "--merged": "merged" });
    if (o.cur) return s.head.ref && x.out(s.head.ref);
    if (o.up) { const b = o._[0] ?? s.head.ref; if (!has(s.track, o.up)) die(`fatal: the requested upstream branch '${o.up}' does not exist`); s.up[b] = o.up; x.out(`branch '${b}' set up to track '${o.up}'.`); return x.frame(`${b} now knows its partner on GitHub: ${o.up}.`); }
    if (o.del || o.kill) { if (!o._.length) die("fatal: branch name required"); for (const b of o._) { if (!has(s.refs, b)) die(`error: branch '${b}' not found`, 1); if (s.head.ref === b) die(`error: cannot delete branch '${b}' used by worktree at '/home/ced/${s.folder}'`, 1); const safe = isAncestor(s.commits, s.refs[b], headId(s)) || (s.track[s.up[b]] && isAncestor(s.commits, s.refs[b], s.track[s.up[b]])); if (!o.kill && !safe) die(`error: the branch '${b}' is not fully merged\nhint: If you are sure you want to delete it, run 'git branch -D ${b}'`, 1); const id = s.refs[b]; delete s.refs[b]; delete s.up[b]; x.out(`Deleted branch ${b} (was ${s7(id)}).`); x.frame(`Only the label ${b} is gone. ${safe ? "Its commits are part of another branch, so nothing is lost." : "Its commits have no label now. Only the reflog still knows them."}`); } return; }
    if (o.ren) { const [a, b] = o._.length > 1 ? o._ : [s.head.ref, o._[0]]; if (!b) die("fatal: branch name required"); if (!validName(b)) die(`fatal: '${b}' is not a valid branch name`); if (a === b) return; if (has(s.refs, b)) die(`fatal: a branch named '${b}' already exists`); if (has(s.refs, a)) { s.refs[b] = s.refs[a]; delete s.refs[a]; if (s.up[a]) { s.up[b] = s.up[a]; delete s.up[a]; } } else if (s.head.ref !== a) die(`error: refname refs/heads/${a} not found`); if (s.head.ref === a) s.head = { ref: b }; return x.frame(`The label ${a} is called ${b} now. Same commit.`); }
    if (o._.length) { const [b, at] = o._; if (!validName(b)) die(`fatal: '${b}' is not a valid branch name`); if (has(s.refs, b)) die(`fatal: a branch named '${b}' already exists`); s.refs[b] = at ? rev(s, at) : headId(s) ?? die(`fatal: not a valid object name: '${s.head.ref}'`); if (at && has(s.track, at)) s.up[b] = at; return x.frame(`A new label, ${b}, on the commit ${s7(s.refs[b])}. HEAD did not move, so you are still on ${s.head.ref ?? "no branch"}.`); }
    if (!s.head.ref) x.out(`* (HEAD detached at ${s7(s.head.id)})`, "add"); const V = (b, id, u) => o.v || o.vv ? ` ${s7(id)} ${o.vv && u ? `[${u}${(() => { if (!s.track[u]) return ": gone"; const [a, c] = aheadBehind(s, id, s.track[u]); return a || c ? ": " + [a && `ahead ${a}`, c && `behind ${c}`].filter(Boolean).join(", ") : ""; })()}] ` : ""}${subject(s.commits[id])}` : "";
    if (!o.rem) for (const b of Object.keys(s.refs).sort()) if (!o.merged || isAncestor(s.commits, s.refs[b], headId(s))) x.out(`${b === s.head.ref ? "* " : "  "}${b}${V(b, s.refs[b], s.up[b])}`, b === s.head.ref ? "add" : ""); if (o.all || o.rem) for (const b of Object.keys(s.track).sort()) x.out(`  ${o.all ? "remotes/" : ""}${b}${V(b, s.track[b])}`, "del");
  },
  switch(x, args) { const o = opts("git switch", args, { "-c": "new=", "--create": "new=", "-C": "force=", "--detach": "detach", "-d": "detach" }); if (o.new || o.force) return switchTo(x, o.new ?? o.force, { create: true, reset: !!o.force, start: o._[0] }); if (!o._[0] && !o.detach) die("fatal: missing branch or commit argument"); return switchTo(x, o._[0] ?? "HEAD", { detach: o.detach }); },
  checkout(x, args) {
    const s = x.s, o = opts("git checkout", args, { "-b": "new=", "-B": "force=", "--detach": "detach" }); if (o.new || o.force) return switchTo(x, o.new ?? o.force, { create: true, reset: !!o.force, start: o._[0] }); if (o.paths) return restore(x, o.paths, o._[0] ? { source: o._[0], both: true } : {}); const a = o._[0]; if (!a) die("fatal: which branch?"); if (o._.length > 1) return restore(x, o._.slice(1), { source: a, both: true });
    if (a === "-" || has(s.refs, a) || Object.keys(s.track).some(k => k.slice(k.indexOf("/") + 1) === a)) return switchTo(x, a, o); if (rev(s, a, true)) return switchTo(x, a, { detach: true }); if (match(Object.keys(s.index), a).length) return restore(x, [a], {}); die(`error: pathspec '${a}' did not match any file(s) known to git`, 1);
  },
  restore(x, args) { const o = opts("git restore", args, { "--staged": "staged", "-S": "staged", "--worktree": "worktree", "-W": "worktree", "--source": "source=", "-s": "source=" }); return restore(x, [...o._, ...(o.paths ?? [])], o); },
  reset(x, args) {
    const s = x.s, o = opts("git reset", args, { "--soft": "soft", "--mixed": "mixed", "--hard": "hard" }); let to = "HEAD", P = [...(o.paths ?? [])]; for (const [i, a] of o._.entries()) { if (!i && rev(s, a, true)) to = a; else P.push(a); } const id = headId(s) || o._.length ? rev(s, to, true) : null; if (!id && !P.length) { if (headId(s)) rev(s, to); s.index = {}; return x.frame("The staging area is empty again."); }
    if (P.length) { const T = treeOf(s, id), all = new Set([...Object.keys(T), ...Object.keys(s.index)]); for (const a of P) { const m = match(all, a); if (!m.length) die(`fatal: ambiguous argument '${a}': unknown revision or path not in the working tree.`); for (const p of m) if (T[p] === undefined) delete s.index[p]; else s.index[p] = T[p]; } return x.frame(`${P.join(", ")} left the staging area. The working tree is untouched.`); }
    const was = headId(s), T = treeOf(s, id); if (o.soft && s.op) die("fatal: Cannot do a soft reset in the middle of a merge."); if (o.hard) force(s, T); s.op = null; move(s, id); if (was !== id || o.hard) log(s, `reset: moving to ${to}`); if (was !== id) x.frame(`${on(s)} jumps from ${s7(was)} to ${s7(id)}.${isAncestor(s.commits, id, was) ? " The commits after it lose their label." : ""}`);
    if (o.soft) { if (was !== id) x.frame("--soft stops here. The staging area and your files keep everything."); return; } s.index = { ...T };
    if (o.hard) { x.out(`HEAD is now at ${s7(id)} ${subject(s.commits[id])}`); return x.frame("--hard also overwrites the staging area and your files. Edits that were never committed are gone."); }
    const t = status(s); if (t.unstaged.length) { x.out("Unstaged changes after reset:"); t.unstaged.forEach(d => x.out(`${d.kind === "deleted" ? "D" : "M"}\t${d.path}`)); } x.frame("The staging area now matches that commit. Your files keep the changes.");
  },
  revert(x, args) { const s = x.s, o = opts("git revert", args, { "--no-edit": "same", "--continue": "cont", "--abort": "abort", "-m": "main=" }); if (o.cont) return goOn(x, "revert"); if (o.abort) return abort(x, "revert"); if (!o._.length) die("fatal: which commit?"); const ids = o._.map(a => rev(s, a)); for (const id of ids) if (s.commits[id].parents.length > 1 && o.main !== "1") die(`error: commit ${s7(id)} is a merge but no -m option was given.\nfatal: revert failed`); return picks(x, "revert", ids); },
  "cherry-pick"(x, args) { const s = x.s, o = opts("git cherry-pick", args, { "--continue": "cont", "--abort": "abort" }); if (o.cont) return goOn(x, "cherry-pick"); if (o.abort) return abort(x, "cherry-pick"); if (!o._.length) die("fatal: which commit?"); const ids = o._.flatMap(a => { const r = /^(.+)\.\.(.+)$/.exec(a); return r ? range(s.commits, rev(s, r[1]), rev(s, r[2])).reverse() : [rev(s, a)]; }); for (const id of ids) if (s.commits[id].parents.length > 1) die(`error: commit ${s7(id)} is a merge but no -m option was given.\nfatal: cherry-pick failed`); return picks(x, "cherry-pick", ids); },
  merge(x, args) { const s = x.s, o = opts("git merge", args, { "--no-ff": "noff", "--ff-only": "ffonly", "--squash": "squash", "--abort": "abort", "--continue": "cont", "-m": "msg=", "--no-edit": "same" }); if (o.abort) return abort(x, "merge"); if (o.cont) return goOn(x, "merge"); needNoOp(s); const n = o._[0] ?? upstream(s) ?? die("fatal: No remote for the current branch."); return doMerge(x, n, o); },
  rebase(x, args) { const s = x.s; if (args.includes("-i") || args.includes("--interactive")) die("The simulator has no interactive rebase. To squash, use: git reset --soft HEAD~2, then git commit."); const o = opts("git rebase", args, { "--continue": "cont", "--abort": "abort", "--skip": "skip" }); if (o.cont) return goOn(x, "rebase"); if (o.abort) return abort(x, "rebase"); if (o.skip) { if (s.op?.kind !== "rebase") die("fatal: no rebase in progress"); force(s, headTree(s)); s.op.conflicts = []; s.op.todo.shift(); return replay(x); } if (o._[1]) switchTo(x, o._[1]); return rebaseOn(x, o._[0] ?? upstream(s) ?? die("There is no tracking information for the current branch.", 1)); },
  stash(x, args) {
    const s = x.s, sub = args[0] && args[0][0] !== "-" ? args[0] : "push", rest = sub === args[0] ? args.slice(1) : args; if (sub === "list") return s.stash.forEach((t, i) => x.out(`stash@{${i}}: ${t.msg}`));
    if (sub === "push") { needCommit(s); needNoOp(s); const o = opts("git stash", rest, { "-m": "msg=", "--message": "msg=", "-u": "un", "--include-untracked": "un" }), t = status(s), un = o.un ? t.untracked : []; if (t.clean && !un.length) return x.out("No local changes to save"); const h = headId(s), tree = {}; for (const p of new Set([...Object.keys(s.index), ...un])) if (s.files[p] !== undefined) tree[p] = s.files[p]; const msg = `${o.msg ? "On" : "WIP on"} ${s.head.ref ?? "(no branch)"}: ${o.msg ?? `${s7(h)} ${subject(s.commits[h])}`}`; s.stash.unshift({ tree, base: h, msg }); x.frame("Your unfinished changes are packed and put on the shelf, the stash."); force(s, headTree(s)); for (const p of un) delete s.files[p]; x.out(`Saved working directory and index state ${msg}`); return x.frame("Your folder and the staging area are clean again, just like the last commit."); }
    if (sub === "clear") { s.stash = []; return x.frame("The shelf is empty."); } const i = +(/(\d+)/.exec(rest.find(a => a[0] !== "-") ?? "0")?.[1] ?? 0), t = s.stash[i] ?? die(s.stash.length ? `error: stash@{${i}} is not a valid reference` : "No stash entries found.", 1); if (sub === "show") return rest.includes("-p") ? patch(x, treeOf(s, t.base), t.tree) : void stat(x, treeOf(s, t.base), t.tree); if (sub === "drop") { s.stash.splice(i, 1); x.out(`Dropped stash@{${i}}`); return x.frame("That pack was thrown away."); }
    if (sub !== "pop" && sub !== "apply") die(`The simulator does not know git stash ${sub}.`); needNoOp(s); const base = treeOf(s, t.base), D = delta(base, t.tree), dirty = D.filter(d => s.files[d.path] !== s.index[d.path]); if (dirty.length) die(`error: Your local changes to the following files would be overwritten by merge:\n${dirty.map(d => "\t" + d.path).join("\n")}\nPlease commit your changes or stash them before you merge.\nAborting`, 1);
    const cut = {}; for (const d of D) if (s.files[d.path] !== undefined) cut[d.path] = s.files[d.path]; const part = T => Object.fromEntries(D.filter(d => T[d.path] !== undefined).map(d => [d.path, T[d.path]])), r = mergeTrees(part(base), cut, part(t.tree), ["Updated upstream", "Stashed changes"]);
    for (const d of D) { if (r.tree[d.path] === undefined) delete s.files[d.path]; else s.files[d.path] = r.tree[d.path]; if (base[d.path] === undefined && !r.conflicts.length) s.index[d.path] = s.files[d.path]; } if (r.conflicts.length) { conflictOut(x, r.conflicts); x.out("The stash entry is kept in case you need it again."); x.frame("The packed changes collide with what is here. Both versions are in the file, and the pack stays on the shelf."); return 1; }
    if (sub === "pop") { s.stash.splice(i, 1); } showStatus(x); if (sub === "pop") x.out(`Dropped stash@{${i}}`); x.frame(sub === "pop" ? "The pack comes off the shelf and your changes are back in your folder." : "Your changes are back, and a copy stays on the shelf.");
  },
  tag(x, args) { const s = x.s, o = opts("git tag", args, { "-a": "ann", "-m": "msg=", "-d": "del", "-l": "list", "--list": "list" }), [n, at] = o._; if (!n || o.list) return Object.keys(s.tags).sort().forEach(t => x.out(t)); if (o.del) { if (!s.tags[n]) die(`error: tag '${n}' not found.`, 1); delete s.tags[n]; x.out(`Deleted tag '${n}'`); return x.frame(`The tag ${n} is gone. The commit stays.`); } if (s.tags[n]) die(`fatal: tag '${n}' already exists`); if (!validName(n)) die(`fatal: '${n}' is not a valid tag name.`); if (o.ann && !o.msg) die("The simulator has no editor for messages. Add -m \"what this version is\".", 1); s.tags[n] = { id: at ? rev(s, at) : needCommit(s), msg: o.msg ?? null }; x.frame(`The tag ${n} is nailed to ${s7(s.tags[n].id)}. Unlike a branch, it never moves.`); },
  remote(x, args) {
    const s = x.s, [sub, n, url] = args; if (!sub) return Object.keys(s.remotes).forEach(r => x.out(r)); if (sub === "-v") return Object.entries(s.remotes).forEach(([r, v]) => { x.out(`${r}\t${v.url} (fetch)`); x.out(`${r}\t${v.url} (push)`); }); if (sub === "add") { if (!n || !url) die("usage: git remote add <name> <url>", 129); if (has(s.remotes, n)) die(`error: remote ${n} already exists.`, 3); s.remotes[n] = { url, repo: repoOf(url) }; return x.frame(`${n} is now a short name for that address. Nothing was sent or fetched.`); }
    if (!["remove", "rm", "set-url", "get-url"].includes(sub)) die(`The simulator does not know git remote ${sub}.`); if (!has(s.remotes, n)) die(`error: No such remote '${n}'`, 2); if (sub === "get-url") return x.out(s.remotes[n].url); if (sub === "set-url") { s.remotes[n] = { url, repo: repoOf(url ?? die("usage: git remote set-url <name> <url>", 129)) }; return x.frame(`${n} leads to a new address.`); } delete s.remotes[n]; for (const k of Object.keys(s.track)) if (k.startsWith(n + "/")) delete s.track[k]; for (const [b, u] of Object.entries(s.up)) if (u.startsWith(n + "/")) delete s.up[b]; x.frame(`The short name ${n} and its labels are gone.`);
  },
  fetch(x, args) { const s = x.s, o = opts("git fetch", args, { "--all": "all", "-p": "prune", "--prune": "prune" }), L = o.all ? Object.keys(s.remotes) : [o._[0] ?? upstream(s)?.split("/")[0] ?? "origin"]; L.forEach(n => fetchFrom(x, n, o)); },
  pull(x, args) {
    const s = x.s, o = opts("git pull", args, { "--rebase": "rebase", "--no-rebase": "merge", "--ff-only": "ffonly", "-p": "prune", "--prune": "prune", "--no-edit": "same" }); needNoOp(s); const up = upstream(s), [n, b] = o._; if (!up && !b) { fetchFrom(x, n ?? "origin", o); die(`There is no tracking information for the current branch.\nPlease specify which branch you want to merge with.\n\n    git pull <remote> <branch>\n\nIf you wish to set tracking information for this branch you can do so with:\n\n    git branch --set-upstream-to=origin/<branch> ${s.head.ref}\n`, 1); }
    const name = n ?? up.split("/")[0], full = b ? `${name}/${b}` : up; fetchFrom(x, name, o); if (!s.track[full]) die(`fatal: couldn't find remote ref ${full.slice(name.length + 1)}`); const me = headId(s), it = s.track[full], split = me && !isAncestor(s.commits, me, it) && !isAncestor(s.commits, it, me), cfg = s.config["pull.rebase"];
    if (split && !o.rebase && !o.merge && cfg === undefined && !o.ffonly) { const e = new GitError("hint: You have divergent branches and need to specify how to reconcile them.\nhint: You can do so by running one of the following commands:\nhint:   git pull --no-rebase   # merge\nhint:   git pull --rebase      # rebase\nhint:   git pull --ff-only     # fast-forward only\nfatal: Need to specify how to reconcile divergent branches.", 128); e.keep = true; throw e; }
    return o.rebase || (cfg === "true" && !o.merge) ? rebaseOn(x, full) : doMerge(x, full, { ...o, msg: `Merge branch '${full.slice(name.length + 1)}' of ${s.remotes[name].url.replace(/\.git$/, "")}` });
  },
  push,
  reflog(x) { const s = x.s; s.reflog.forEach((r, i) => r.id && x.out(`${s7(r.id)} HEAD@{${i}}: ${r.msg}`, "log")); },
  rm(x, args) { const s = x.s, o = opts("git rm", args, { "--cached": "cached", "-r": "r", "-f": "force", "--force": "force" }), P = [...o._, ...(o.paths ?? [])]; if (!P.length) die("fatal: No pathspec was given. Which files should I remove?"); const hit = P.flatMap(a => { const m = match(Object.keys(s.index), a); if (!m.length) die(`fatal: pathspec '${a}' did not match any files`); if (!o.r && !m.includes(clean(a)) && !a.includes("*")) die(`fatal: not removing '${a}' recursively without -r`); return m; }); if (!o.cached && !o.force) { const T = headTree(s), d = hit.filter(p => s.files[p] !== undefined && (s.files[p] !== s.index[p] || s.index[p] !== T[p])); if (d.length) die(`error: the following file has changes that are not committed:\n    ${d.join("\n    ")}\n(use --cached to keep the file, or -f to force removal)`, 1); } for (const p of hit) { delete s.index[p]; if (!o.cached) delete s.files[p]; x.out(`rm '${p}'`); } x.frame(o.cached ? `${hit.join(", ")} leaves the staging area, but the file stays in your folder.` : `${hit.join(", ")} is gone from the folder, and the deletion is staged.`); },
  mv(x, args) { const s = x.s, [a, b] = args.map(clean); if (!a || !b) die("usage: git mv <source> <destination>", 129); if (s.index[a] === undefined) die(`fatal: not under version control, source=${a}, destination=${b}`); const to = s.dirs.includes(b) || Object.keys(s.files).some(p => p.startsWith(b + "/")) ? `${b}/${a.split("/").pop()}` : b; if (s.files[to] !== undefined) die(`fatal: destination exists, source=${a}, destination=${to}`); s.files[to] = s.files[a]; s.index[to] = s.index[a]; delete s.files[a]; delete s.index[a]; x.frame(`${a} is called ${to} now, and the new name is staged too.`); },
  clean(x, args) { const s = x.s, o = opts("git clean", args, { "-n": "dry", "--dry-run": "dry", "-f": "force", "--force": "force", "-d": "d" }), L = status(s).untracked; if (!o.dry && !o.force) die("fatal: clean.requireForce is true and -f not given: refusing to clean"); const hit = L.filter(p => o.d || !folded(s, [p])[0].endsWith("/")); for (const p of hit) { x.out(`${o.dry ? "Would remove" : "Removing"} ${p}`); if (!o.dry) delete s.files[p]; } if (!o.dry && hit.length) x.frame("Untracked files are gone. Git never had them, so nothing can bring them back."); }
};
export const GIT = Object.keys(cmds);
export function git(x, [name, ...args]) {
  if (!name || name === "help" || name === "--help") return x.out(`git ${GIT.join(", ")}`); if (name === "--version") return x.out("git version 2.53.0 (simulated)"); if (!has(cmds, name)) die(["worktree", "bisect", "blame", "submodule", "filter-branch"].includes(name) ? `git ${name} is a real command, but this simulator does not have it.` : `git: '${name}' is not a git command. See 'git --help'.`, 1);
  if (!["init", "clone", "config"].includes(name) && (!x.s.init || !x.s.inside)) die("fatal: not a git repository (or any of the parent directories): .git"); return cmds[name](x, args);
}
