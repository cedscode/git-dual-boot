/** The recording: every command, and the world after every single move. The views only ever get one frame of it. */
import { clone } from "../sim/core.js";

export const PLACES = [["files", "Files"], ["index", "Staging"], ["nodes", "Nodes"], ["labels", "Labels"], ["hub", "GitHub"]];
const pick = {
  files: s => [s.files, s.dirs, s.stash, s.inside, s.folder], index: s => [s.index, s.op?.conflicts ?? 0], nodes: s => Object.keys(s.commits),
  labels: s => [s.refs, s.track, s.tags, s.init && s.head, s.up, s.remotes], hub: s => Object.values(s.hub).map(R => [R.name, R.branches, R.tags, R.prs])
};
/** Which of the five places are different between two worlds. */
export const touched = (a, b) => PLACES.map(([k]) => k).filter(k => JSON.stringify(pick[k](a)) !== JSON.stringify(pick[k](b)));

export class Track {
  constructor(s, text = "This is where you start.") { this.frames = []; this.names = new Map(); this.group = 0; this.push("", [{ text, s: clone(s) }]); }
  /** Adds the frames of one command. Returns where they begin. */
  push(line, frames, code = 0) {
    const from = this.frames.length; this.group++;
    frames.forEach((f, i) => { const last = this.frames.at(-1)?.s; this.learn(f.s); this.frames.push({ text: f.text, s: f.s, still: !!f.still, line, code, group: this.group, n: i + 1, of: frames.length, hit: last ? touched(last, f.s) : [] }); }); return from;
  }
  /** Versions of a file get letters in the order they appear. A letter never changes its meaning. */
  learn(s) { const see = t => { for (const [p, x] of Object.entries(t)) this.letter(p, x); }; for (const c of Object.values(s.commits).sort((a, b) => a.seq - b.seq)) see(c.tree); see(s.index); see(s.files); }
  /** The letter of a text without giving it one: a text that was never seen gets the next free letter. */
  look(path, text) { const m = this.names.get(path); return text === undefined ? null : m?.has(text) ? this.letter(path, text) : String.fromCharCode(65 + (m?.size ?? 0) % 26); }
  letter(path, text) { if (text === undefined) return null; let m = this.names.get(path); if (!m) this.names.set(path, m = new Map()); if (!m.has(text)) m.set(text, m.size); const n = m.get(text); return (n > 25 ? String.fromCharCode(64 + Math.floor(n / 26)) : "") + String.fromCharCode(65 + n % 26); }
}
/** How long a frame stays on screen: long enough to read its sentence. */
export const readTime = (text, pace) => Math.round(Math.max(1000, 500 + text.length * 30) * (pace === "slow" ? 1.7 : 1));
