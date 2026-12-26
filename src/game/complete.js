/** What the word at the end of the line could become. Used by the Tab key and by the live explanation. */
import { GIT } from "../sim/git.js";
import { TOOLS } from "../sim/shell.js";

const FILES = ["cat", "edit", "nano", "vim", "code", "rm", "mv", "cp", "touch", "ls"];
export function candidates(line, s) {
  const part = line.split(/&&|;/).pop().trimStart(), W = part.split(/\s+/), w = W.at(-1), files = [...new Set([...Object.keys(s.files), ...Object.keys(s.index)])], names = [...Object.keys(s.refs), ...Object.keys(s.track), ...Object.keys(s.tags), ...Object.keys(s.remotes), "HEAD"];
  const from = W.length === 1 ? TOOLS : W[0] === "cd" ? [s.folder] : FILES.includes(W[0]) || W.at(-2)?.includes(">") ? files : W[0] === "git" && W.length === 2 ? GIT : W[0] === "gh" ? W.length === 2 ? ["pr", "repo"] : W.length === 3 ? W[1] === "pr" ? ["create", "list", "view", "diff", "checkout", "review", "merge", "close"] : ["create", "fork", "clone", "view"] : [] : ["add", "rm"].includes(W[1]) ? files : W[0] === "git" ? [...names, ...files] : [];
  return { w, W, hit: [...new Set(from)].filter(x => x && x.startsWith(w)).sort() };
}
export function complete(line, s) {
  const { w, hit } = candidates(line, s); if (!hit.length) return { line, options: [] };
  let common = hit[0]; for (const h of hit) while (!h.startsWith(common)) common = common.slice(0, -1); return { line: line.slice(0, line.length - w.length) + common + (hit.length === 1 ? " " : ""), options: hit.length > 1 && common === w ? hit : [] };
}
