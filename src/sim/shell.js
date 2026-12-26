/** The terminal behind the glass: splits a line, runs it, and records every single move as a frame. */
import { GitError, clone, die, has } from "./core.js";
import { git } from "./git.js";
import { gh } from "./hub.js";

/** Words and signs of one line. Quotes keep words together. */
export function words(line) {
  const out = []; let cur = null, q = null;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (q) { if (c === q) q = null; else if (c === "\\" && q === '"' && '"\\$`'.includes(line[i + 1])) cur += line[++i]; else cur += c; continue; }
    if (c === "'" || c === '"') { q = c; cur ??= ""; continue; }
    if (c === "\\" && i + 1 < line.length) { cur = (cur ?? "") + line[++i]; continue; }
    if (/\s/.test(c)) { if (cur !== null) out.push({ w: cur }); cur = null; continue; }
    if (c === "#" && cur === null) break;
    const op = ["&&", "||", ">>"].find(o => line.startsWith(o, i)) ?? (";>|<".includes(c) ? c : null);
    if (op) { if (cur !== null) out.push({ w: cur }); cur = null; out.push({ op }); i += op.length - 1; continue; }
    cur = (cur ?? "") + c;
  }
  if (q) die(`bash: that quote ${q} is never closed`, 2);
  if (cur !== null) out.push({ w: cur }); return out;
}
const tidy = p => p.replace(/^\.\//, "").replace(/\/$/, "");
const needHere = (x, p) => { if (!x.s.inside) die(`Go into the folder first: cd ${x.s.folder}`, 1); if (p.startsWith("/") || p.startsWith("..") || p.startsWith("~")) die("This simulator only has the project folder.", 1); return tidy(p); };
const under = (s, d) => Object.keys(s.files).filter(p => p.startsWith(d + "/"));
const isDir = (s, p) => p === "." || p === "" || s.dirs.includes(p) || under(s, p).length > 0;

const tools = {
  pwd(x) { x.out(`/home/ced${x.s.inside ? "/" + x.s.folder : ""}`); },
  cd(x, [to = "~"]) {
    const s = x.s, t = to.replace(/\/$/, ""); if (!s.inside && t === s.folder && s.folder) { s.inside = true; return x.frame(`You are now inside the folder ${s.folder}.`); }
    if (s.inside && (t === ".." || t === "~")) { s.inside = false; return x.frame("You left the project folder."); }
    if (t === "." || (!s.inside && t === "~")) return; die(s.inside && isDir(s, t) ? "In this simulator you stay in the top folder of the project." : `bash: cd: ${to}: No such file or directory`, 1);
  },
  ls(x, args) {
    const s = x.s, all = args.some(a => /^-\w*a/.test(a)), dir = tidy(args.find(a => a[0] !== "-") ?? "."); if (!s.inside) return s.folder && x.out(s.folder + "/", "ref");
    if (!isDir(s, dir)) { if (has(s.files, dir)) return x.out(dir); die(`ls: cannot access '${dir}': No such file or directory`, 2); }
    const cut = dir === "." ? "" : dir + "/", names = new Set([...Object.keys(s.files), ...s.dirs.map(d => d + "/")].filter(p => p.startsWith(cut) && p !== cut).map(p => { const r = p.slice(cut.length), i = r.indexOf("/"); return i < 0 ? r : r.slice(0, i + 1); }));
    if (s.init && !cut) names.add(".git/"); const L = [...names].filter(n => all || n[0] !== ".").sort(); if (L.length) x.out(L.join("  "));
  },
  cat(x, args) { if (!args.length) die("cat: which file?", 1); for (const a of args) { const p = needHere(x, a); if (!has(x.s.files, p)) die(`cat: ${a}: ${isDir(x.s, p) ? "Is a directory" : "No such file or directory"}`, 1); if (x.s.files[p]) for (const l of x.s.files[p].replace(/\n$/, "").split("\n")) x.out(l, /^(<{7}|={7}|>{7})/.test(l) ? "err" : ""); } },
  echo(x, args) { x.out(args.join(" ")); },
  touch(x, args) { for (const a of args) { const p = needHere(x, a); x.s.files[p] ??= ""; } x.frame(`${args.join(", ")} is in the working tree.`); },
  mkdir(x, args) { for (const a of args.filter(a => a[0] !== "-")) { const p = needHere(x, a); if (isDir(x.s, p)) die(`mkdir: cannot create directory '${a}': File exists`, 1); x.s.dirs.push(p); } x.frame("New folder. Git does not track empty folders, only files."); },
  rm(x, args) {
    const r = args.some(a => /^-\w*r/i.test(a)), f = args.some(a => /^-\w*f/.test(a)); let n = 0;
    for (const a of args.filter(a => a[0] !== "-")) { const p = needHere(x, a); if (p === ".git") die("Deleting .git would throw away the whole history. The simulator does not do that.", 1); if (has(x.s.files, p)) { delete x.s.files[p]; n++; } else if (isDir(x.s, p) && p !== ".") { if (!r) die(`rm: cannot remove '${a}': Is a directory`, 1); under(x.s, p).forEach(q => { delete x.s.files[q]; n++; }); x.s.dirs = x.s.dirs.filter(d => d !== p); } else if (!f) die(`rm: cannot remove '${a}': No such file or directory`, 1); }
    if (n) x.frame("Gone from the working tree. The staging area and the nodes still have it.");
  },
  mv(x, [a, b]) { if (!a || !b) die("mv: missing file operand", 1); const p = needHere(x, a); let q = needHere(x, b); if (!has(x.s.files, p)) die(`mv: cannot stat '${a}': No such file or directory`, 1); if (isDir(x.s, q)) q += "/" + p.split("/").pop(); x.s.files[q] = x.s.files[p]; if (p !== q) delete x.s.files[p]; x.frame(`${p} is now called ${q}, only in the working tree.`); },
  cp(x, [a, b]) { if (!a || !b) die("cp: missing file operand", 1); const p = needHere(x, a); let q = needHere(x, b); if (!has(x.s.files, p)) die(`cp: cannot stat '${a}': No such file or directory`, 1); if (isDir(x.s, q)) q += "/" + p.split("/").pop(); x.s.files[q] = x.s.files[p]; x.frame(`A copy, ${q}, is in the working tree.`); },
  edit(x, [a]) { if (!a) die("Which file? For example: edit services.txt", 1); const p = needHere(x, a); if (isDir(x.s, p)) die(`${a} is a folder.`, 1); x.editor = { path: p, text: x.s.files[p] ?? "" }; },
  clear(x) { x.clear = true; },
  help(x) { x.out("git …   gh …   ls  cat  echo \"text\" > FILE  edit FILE  touch  mkdir  mv  cp  rm  cd  pwd  clear"); },
  git, gh
};
for (const e of ["nano", "vim", "vi", "code", "notepad"]) tools[e] = tools.edit;
export const TOOLS = Object.keys(tools);

/** One world and the terminal in front of it. */
export class Sim {
  constructor(s) { this.s = s; }
  /** Runs a line. Returns what was printed, and the frames: the world after every single move. */
  run(line) {
    const r = { line, out: [], frames: [], code: 0, editor: null, clear: false }, before = clone(this.s), was = JSON.stringify(before), self = this;
    const x = { get s() { return self.s; }, out: (t, c = "") => r.out.push(...String(t).split("\n").map(l => ({ t: l, c }))), frame: text => { r.frames.push({ text, s: clone(self.s) }); }, set editor(e) { r.editor = e; }, set clear(v) { r.clear = v; } };
    try {
      const W = words(line), jobs = []; let cur = { join: ";", w: [] };
      for (let i = 0; i < W.length; i++) { const t = W[i]; if (t.op === "|" || t.op === "<" || t.op === "||") die(`This simulator has no ${t.op} between commands.`, 2); if (t.op === "&&" || t.op === ";") { jobs.push(cur); cur = { join: t.op, w: [] }; } else if (t.op) { const f = W[++i]; if (!f?.w) die("bash: syntax error near unexpected token `newline'", 2); cur.to = { path: f.w, add: t.op === ">>" }; } else cur.w.push(t.w); }
      jobs.push(cur);
      for (const j of jobs) {
        if (j.join === "&&" && r.code) continue; const [name, ...args] = j.w; if (!name) { if (j.to) die("bash: nothing to write", 2); continue; }
        const at = r.out.length, kept = clone(this.s), frames = r.frames.length;
        try {
          r.code = 0; if (!has(tools, name)) die(`${name}: command not found. Type help to see what this simulator has.`, 127); if (j.to) needHere(x, j.to.path);
          r.code = tools[name](x, args) || 0;
          if (j.to) { const p = needHere(x, j.to.path), t = r.out.splice(at).map(l => l.t + "\n").join(""), old = this.s.files[p]; this.s.files[p] = (j.to.add ? old ?? "" : "") + t; x.frame(old === undefined ? `${p} is a new file in the working tree. Git does not track it yet.` : `${p} changed in the working tree, nowhere else.`); }
        } catch (e) { if (!(e instanceof GitError)) throw e; if (!e.keep) { this.s = kept; r.frames.length = frames; } r.code = e.code; if (e.message) x.out(e.message, "err"); }
      }
    } catch (e) { if (!(e instanceof GitError)) throw e; r.code = e.code; x.out(e.message, "err"); }
    if (!r.frames.length && line.trim()) r.frames.push({ text: r.code ? "That was refused, so nothing moved." : r.editor ? "The editor is open. Nothing moves until you save." : "This only looks. Nothing moved.", s: clone(this.s), still: true });
    else if (r.frames.length && JSON.stringify(r.frames.at(-1).s) !== JSON.stringify(this.s)) r.frames.at(-1).s = clone(this.s);
    r.before = before; r.moved = was !== JSON.stringify(this.s); return r;
  }
  /** What the editor does when you save. */
  save(path, text) { const old = this.s.files[path], before = clone(this.s); if (text && !text.endsWith("\n")) text += "\n"; this.s.files[path] = text; return { line: `save ${path}`, out: [], code: 0, before, moved: old !== text, frames: [{ text: old === undefined ? `${path} is a new file in the working tree.` : old === text ? "Saved without a change." : `${path} changed in the working tree, nowhere else.`, s: clone(this.s) }] }; }
}
