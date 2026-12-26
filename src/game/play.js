/** Plays a mission: runs lines, looks at the world, moves on to the next step. No screen in here. */
import { clone, headId, isAncestor, reach, status } from "../sim/core.js";
import { Sim } from "../sim/shell.js";
import { Kit, build } from "./kit.js";

/** What a step's check may look at. */
export function view(s, r = null) {
  const id = b => b === "HEAD" ? headId(s) : s.refs[b] ?? s.track[b] ?? null, node = b => s.commits[id(b)] ?? null;
  return {
    s, r, st: status(s), id, node, on: s.head.ref ?? null, op: s.op?.kind ?? null, out: r?.out.map(o => o.t).join("\n") ?? "",
    ran: re => !!r && r.code === 0 && re.test(r.line.trim()), saw: t => (r?.out ?? []).some(o => o.t.includes(t)),
    msg: b => node(b)?.msg.split("\n")[0] ?? "", tree: b => node(b)?.tree ?? {}, count: b => reach(s.commits, id(b)).size, holds: (b, x) => !!id(b) && !!x && isAncestor(s.commits, x, id(b)),
    file: p => s.files[p] ?? "", hub: n => s.hub[n], tip: (n, b) => { const R = s.hub[n]; return R?.commits[R.branches[b]] ?? null; }, marks: p => /^(<{7}|={7}|>{7})/m.test(s.files[p] ?? "")
  };
}
/** step(goal, [three hints], answer, why, check, { cards, event, near }). The answer is a line, a list of lines, { edit, text }, or a function that gets the world. */
export const step = (goal, hints, fix, why, check, o = {}) => ({ goal, hints, fix, why, check, cards: [], ...o });
export const answers = (st, s) => { const f = typeof st.fix === "function" ? st.fix(s) : st.fix; return Array.isArray(f) ? f : [f]; };
export const say = a => typeof a === "string" ? a : `edit ${a.edit}`;

export class Play {
  constructor(m, { at = 0 } = {}) { this.m = m; this.i = 0; this.hints = 0; this.asked = 0; this.secs = Date.now(); this.sim = new Sim(build(m)); this.enter(); if (at) this.skipTo(at); }
  get step() { return this.m.steps?.[this.i] ?? null; }
  get won() { return !!this.m.steps && this.i >= this.m.steps.length; }
  enter() { this.hints = 0; const st = this.step; this.note = null; if (st?.event) { const k = new Kit(this.sim); this.note = st.event(k); } this.start = clone(this.sim.s); this.seen = st ? { count: Object.keys(this.sim.s.commits).length } : null; }
  /** Come back to a mission in the middle: play the steps before it with their own answers. */
  skipTo(n) { while (this.i < n && this.step) { for (const a of answers(this.step, this.sim.s)) this.look(typeof a === "string" ? this.sim.run(a) : this.sim.save(a.edit, a.text)); if (this.stuck) break; } this.asked = 0; }
  run(line) { return this.look(this.sim.run(line)); }
  save(path, text) { return this.look(this.sim.save(path, text)); }
  look(r) {
    r.done = []; let live = r; while (this.step) { const st = this.step, p = view(this.sim.s, live); p.was = view(this.start); if (!st.check(p)) { r.near = r.done.length ? null : st.near?.(p) || null; break; } r.done.push({ i: this.i, why: st.why }); this.i++; this.enter(); live = null; if (this.note) break; }
    r.won = this.won && r.done.length > 0; r.note = r.done.length ? this.note : null; return r;
  }
  rewind() { this.sim.s = clone(this.start); return this.sim.s; }
  hint() { const st = this.step; if (!st) return; if (this.hints <= st.hints.length) { this.hints++; this.asked++; } }
}
