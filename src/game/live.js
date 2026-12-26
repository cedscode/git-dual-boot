/** What happens while you type: every word explained, and the whole line tried out on a copy of the world. Nothing here changes the real one. */
import { clone, has, rev, short, subject } from "../sim/core.js";
import { Sim } from "../sim/shell.js";
import { candidates } from "./complete.js";
import { cards } from "./cards.js";
import { answers, view } from "./play.js";
import { touched } from "./track.js";

/** Try a line, or a text in the editor, without doing it. */
export function peek(play, line, edit = null) {
  const sim = new Sim(clone(play.sim.s)), r = edit ? sim.save(edit.path, edit.text) : sim.run(line), st = play.step; let wins = false;
  if (st) { const p = view(sim.s, r); p.was = view(play.start); try { wins = !!st.check(p); } catch { /* the world is not far enough for this check */ } }
  return { s: sim.s, ok: !r.code, moved: r.moved, moves: r.frames.map(f => f.text), said: r.out.find(o => o.c === "err")?.t ?? "", opens: r.editor?.path ?? null, wins, open: !edit && explain(line, play.sim.s).words.some(w => w.open), hit: touched(play.start, sim.s) };
}
/** What to type now: the first thing of the shortest rest of the answer that still finishes the step from here. null: no rest of it does. */
export function nextOf(play) {
  if (!play.step) return null; const all = answers(play.step, clone(play.start));
  for (let i = all.length - 1; i >= 0; i--) {
    const q = Object.assign(Object.create(Object.getPrototypeOf(play)), play, { sim: new Sim(clone(play.sim.s)) }), rest = all.slice(i); let wins = false;
    for (const a of rest) { const r = peek(q, typeof a === "string" ? a : "", typeof a === "string" ? null : { path: a.edit, text: a.text }); wins = r.wins; q.sim = new Sim(r.s); if (wins) break; }
    if (wins) return { do: rest[0], at: i + 1, of: all.length };
  }
  return null;
}
/** Where a step should end: its own answer, played on a copy. It shows the result and never the command. */
export function goalOf(play) {
  if (!play.step) return null; const sim = new Sim(clone(play.start)), moves = [];
  for (const a of answers(play.step, sim.s)) { const r = typeof a === "string" ? sim.run(a) : sim.save(a.edit, a.text); for (const f of r.frames) if (!f.still) moves.push(f.text); }
  const known = id => Object.keys(play.start.commits).some(x => x.startsWith(id)) || Object.values(play.start.hub).some(R => Object.keys(R.commits).some(x => x.startsWith(id)));
  return { s: sim.s, hit: touched(play.start, sim.s), moves: moves.map(t => t.replace(/\b[0-9a-f]{7}\b/g, id => known(id) ? id : "(new)")) };
}

const cmdOf = id => { const w = id.split(" "); return w[0] === "gh" ? w.slice(0, 3).join(" ") : w.slice(0, 2).join(" "); };
const SAYS = {}, OPTS = {};
for (const c of cards) if (/^(git|gh) /.test(c.id)) { const k = cmdOf(c.id); if (c.id === k) SAYS[k] = c.says; const O = OPTS[k] ??= {}; for (const [piece, says] of c.parts) for (const f of piece.split(" ")) if (f[0] === "-") O[f] ??= says; }
const more = (k, o) => { OPTS[k] = { ...o, ...OPTS[k] }; };
more("git branch", { "-a": "also the ones on GitHub" }); more("git commit", { "-am": "stage changed files, then the message" }); more("git push", { "-u": "remember the partner branch" }); more("git revert", { "--continue": "go on after a conflict", "--abort": "stop and go back" }); more("git cherry-pick", { "--continue": "go on after a conflict", "--abort": "stop and go back" }); more("git clean", { "-n": "only show what would go", "-f": "really delete" }); more("gh repo fork", { "--clone": "and copy it to this computer" }); more("gh pr review", { "--approve": "say yes", "--request-changes": "ask for changes" });
Object.assign(SAYS, { "git merge": SAYS["git merge"], "git rm": "Removes a file from the next commit.", "git clean": "Deletes files that Git does not track.", "git checkout": "The older command for switch and restore.", "gh repo fork": "Makes your own copy of a repository on GitHub." });
const TOOL = { git: "the Git program", gh: "GitHub on the command line", echo: "write this text", cat: "print a file", ls: "list the files", cd: "go into a folder", edit: "open a file in the editor", touch: "make an empty file", mkdir: "make a folder", rm: "delete a file from the folder", mv: "rename or move a file", cp: "copy a file", pwd: "where am I?", clear: "empty the terminal", help: "list the commands" };
const TEXT = { "-m": "the message", "-am": "the message", "--message": "the message", "--title": "the title", "-t": "the title", "--body": "the description", "-b": "the description" };

function name(w, s, k, before) {
  if (w === ".") return "everything in this folder"; if (/^https?:/.test(w)) return "the address of the repository";
  if (["-c", "-b"].includes(before) && /switch|checkout/.test(k)) return "the name of the new branch"; if (k === "git tag" && !has(s.tags, w)) return "the name of the tag";
  if (has(s.remotes, w)) return `short name of ${s.remotes[w].repo} on GitHub`; const id = s.init ? rev(s, w, true) : null, n = id && `commit ${short(id)}, "${subject(s.commits[id])}"`;
  if (has(s.refs, w)) return `the branch ${w}: ${n}`; if (has(s.track, w)) return `where GitHub's branch stood: ${n}`; if (has(s.tags, w)) return `the tag ${w}: ${n}`; if (has(s.files, w) || has(s.index, w)) return "a file"; if (id) return n;
  const far = Object.keys(s.track).find(t => t.endsWith(`/${w}`)); if (far && /^git (switch|checkout|push|pull)/.test(k)) return `the branch ${w} on GitHub`; if (has(s.hub, w)) return "a repository on GitHub";
  if (k === "git stash") return { push: "put away", pop: "take the last pack back", list: "what is on the shelf", apply: "take it back, but keep a copy", drop: "throw the last pack away", clear: "throw all packs away" }[w] ?? null;
  const at = w.indexOf(":"); if (k === "git show" && at > 0 && rev(s, w.slice(0, at), true)) return `the file ${w.slice(at + 1) || "…"} as it was in ${w.slice(0, at)}`;
  if (/\.\./.test(w)) return "from one commit to another"; if (/^gh pr/.test(k) && /^#?\d+$/.test(w)) return "the number of the pull request"; if (k === "git branch" || k === "git remote") return "a new name"; if (s.folder === w) return "the project folder"; return null;
}
/** Every word of the line with its meaning. A word that is not finished has says: null and what it could become. */
export function explain(line, s) {
  const raw = line.match(/(?:"[^"]*"?|'[^']*'?|[^\s"'>;|&])+|>>|&&|[;>|&]/g) ?? [], out = []; let W = [];
  raw.forEach((w, i) => {
    const last = i === raw.length - 1 && !/\s$/.test(line), before = W.at(-1), k = W[0] === "gh" ? W.slice(0, 3).join(" ") : W.slice(0, 2).join(" "); let says = null, kind = "name";
    if (w === "&&" || w === ";") { out.push({ w, says: w === ";" ? "then" : "then, if that worked", kind: "sign" }); W = []; return; }
    if (w === ">" || w === ">>") { says = w === ">" ? "replace the whole file with it" : "add it to the end of"; kind = "sign"; }
    else if (!W.length) { says = TOOL[w] ?? (/^(nano|vim?|code|notepad)$/.test(w) ? TOOL.edit : null); kind = "verb"; }
    else if (W[0] === "git" && W.length === 1) { says = SAYS[`git ${w}`] ?? null; kind = "verb"; }
    else if (W[0] === "gh" && W.length === 1) { says = { pr: "pull requests", repo: "repositories" }[w] ?? null; kind = "verb"; }
    else if (W[0] === "gh" && W.length === 2) { says = SAYS[`gh ${W[1]} ${w}`] ?? null; kind = "verb"; }
    else if (TEXT[before] && !(k === "git switch")) { says = TEXT[before] + (/^["'].*[^"']$|^["']$/.test(w) ? ". The quote is still open" : ""); kind = "text"; }
    else if (W[0] === "echo" && !["<", ">", ">>"].includes(before)) { says = "the text" + (/^["'].*[^"']$|^["']$/.test(w) ? ". The quote is still open" : ""); kind = "text"; }
    else if (before === ">" || before === ">>") says = has(s.files, w) ? "this file" : "a file that does not exist yet";
    else if (w[0] === "-" && w.length > 1) { says = OPTS[k]?.[w] ?? null; kind = "opt"; }
    else says = name(w, s, k, before);
    out.push({ w, says, kind, open: last && !says }); W.push(w);
  });
  const { w, W: V, hit } = candidates(line, s), could = !w || hit.includes(w) ? [] : hit.map(h => ({ w: h, says: V.length === 1 ? TOOL[h] : V[0] === "git" && V.length === 2 ? SAYS[`git ${h}`] : V[0] === "gh" && V.length === 3 ? SAYS[`gh ${V[1]} ${h}`] : name(h, s, "", "") })).sort((a, b) => (b.says ? 1 : 0) - (a.says ? 1 : 0)).slice(0, 4);
  return { words: out, could };
}
