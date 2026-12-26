/** The recording: every command, and the world after every single move. The map only ever gets one frame of it. */
import { clone, delta, headTree } from "../sim/core.js";

export const PLACES = [["files", "your folder"], ["index", "the staging area"], ["nodes", "the commits"], ["labels", "the branches"], ["hub", "GitHub"]];
const pick = {
  files: s => [s.files, s.dirs, s.stash, s.inside, s.folder], index: s => [delta(headTree(s), s.index).map(d => [d, s.index[d.path]]), s.op?.conflicts ?? 0], nodes: s => Object.keys(s.commits),
  labels: s => [s.refs, s.track, s.tags, s.init && s.head, s.up, s.remotes], hub: s => Object.values(s.hub).map(R => [R.name, R.branches, R.tags, R.prs])
};
/** Which of the five places are different between two worlds. The staging area counts as what it holds for the next commit, as on the map. */
export const touched = (a, b) => PLACES.map(([k]) => k).filter(k => JSON.stringify(pick[k](a)) !== JSON.stringify(pick[k](b)));

export class Track {
  constructor(s, text = "This is where you start.") { this.frames = []; this.group = 0; this.push("", [{ text, s: clone(s) }]); }
  /** Adds the frames of one command. Returns where they begin. */
  push(line, frames, code = 0) {
    const from = this.frames.length; this.group++;
    frames.forEach((f, i) => { const last = this.frames.at(-1)?.s; this.frames.push({ text: f.text, s: f.s, still: !!f.still, line, code, group: this.group, n: i + 1, of: frames.length, hit: last ? touched(last, f.s) : [] }); }); return from;
  }
}
/** How long a frame stays on screen: long enough to read its sentence. */
export const readTime = (text, pace) => Math.round(Math.max(1000, 500 + text.length * 30) * (pace === "slow" ? 1.7 : 1));
