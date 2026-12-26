/** What you see while typing, and the goal picture. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { byId, missions } from "../src/game/missions/index.js";
import { explain, goalOf, nextOf, peek } from "../src/game/live.js";
import { Play, answers } from "../src/game/play.js";

for (const m of missions) test(`live ${m.id}`, () => {
  const play = new Play(m);
  for (const st of m.steps) {
    const g = goalOf(play), p = play.i; assert.ok(g, "no goal"); const L = answers(st, play.sim.s);
    for (const [n, a] of L.entries()) {
      const was = JSON.stringify(play.sim.s);
      if (typeof a === "string") { for (let i = 1; i <= a.length; i++) { peek(play, a.slice(0, i)); explain(a.slice(0, i), play.sim.s); } for (const w of explain(a, play.sim.s).words) assert.ok(w.says, `${a}: nothing is said about ${w.w}`); }
      const q = typeof a === "string" ? peek(play, a) : peek(play, "", { path: a.edit, text: a.text }); assert.equal(JSON.stringify(play.sim.s), was, "typing changed the world"); assert.equal(q.wins, n === L.length - 1, `${m.id} step ${p + 1}: ${a.edit ?? a}`);
      if (typeof a === "string") play.run(a); else play.save(a.edit, a.text);
    }
    assert.ok(!g.moves.some(t => /`|git [a-z]+ /.test(t)), `the goal gives the command away: ${g.moves}`);
  }
});
test("a step that does something has a place that changes", () => { for (const m of missions) { const p = new Play(m); for (const st of m.steps) { const g = goalOf(p); if (g.moves.length) assert.ok(g.hit.length || /--abort|switch/.test(String(st.fix)), `${m.id}: ${st.goal}`); for (const a of answers(st, p.sim.s)) typeof a === "string" ? p.run(a) : p.save(a.edit, a.text); } } });
test("unfinished words", () => { const s = new Play(byId.a2).sim.s, e = explain("git sta", s); assert.equal(e.words[1].says, null); assert.deepEqual(e.could.map(c => c.w), ["stash", "status"]); assert.match(explain("git commit -m \"Ad", s).words[3].says, /still open/); });
test("the preview shows what would happen", () => { const p = new Play(byId.a2), q = peek(p, "echo x >> services.txt"); assert.ok(q.ok && q.moved); assert.deepEqual(q.hit, ["files"]); assert.equal(peek(p, "git switch nowhere").ok, false); });
test("following Next, and nothing else, finishes every mission", () => { for (const m of missions) { const p = new Play(m); let n = 0; while (p.step) { const was = JSON.stringify(p.sim.s), t = nextOf(p); assert.ok(t, `${m.id} step ${p.i + 1}: no next`); assert.equal(JSON.stringify(p.sim.s), was); if (typeof t.do === "string") p.run(t.do); else p.save(t.do.edit, t.do.text); assert.ok(++n < 60, `${m.id}: goes in circles`); } } });
test("Next follows what was done already", () => { const p = new Play(byId.b1); while (!Array.isArray(p.step.fix)) p.run(nextOf(p).do); assert.equal(nextOf(p).at, 1); p.run(nextOf(p).do); assert.equal(nextOf(p).at, 2); p.run("git status"); assert.equal(nextOf(p).at, 2); });
