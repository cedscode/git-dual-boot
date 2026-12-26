/** The tutorial: the guide has to be able to wait for every line it asks for, and must never get stuck. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { explain, goalOf, peek } from "../src/game/live.js";
import { Play, answers } from "../src/game/play.js";
import { guide, tutorial } from "../src/game/tutorial.js";

test("the guide can be followed from the first card to the last", () => {
  const play = new Play(tutorial); let goal = false;
  for (const g of guide) {
    const c = line => { const t = line ? peek(play, line) : null; return { s: play.sim.s, peek: t?.ok ? t.s : null, goal }; }; if (!g.until) continue; assert.ok(!g.until(c()), `${g.title}: done before anyone did it`);
    if (/Goal/.test(g.text)) goal = true; else if (/Click Now/.test(g.text)) goal = false;
    else if (/do not press Enter/.test(g.text)) { assert.ok(g.until(c(g.line)), g.title); continue; } else if (/press Enter to make/.test(g.text)) play.run("git add notes.txt");
    else if (g.line) { assert.ok(explain(g.line, play.sim.s).words.every(w => w.says), g.line); assert.equal(play.run(g.line).code, 0, g.line); } else for (const a of answers(play.step, play.sim.s)) play.run(a);
    assert.ok(g.until(c()), `${g.title}: not noticed`);
  } assert.ok(play.won);
});
test("the guide also moves on for someone who is faster than the cards", () => { const p = new Play(tutorial); for (const st of tutorial.steps) for (const a of answers(st, p.sim.s)) p.run(a); assert.ok(p.won); for (const g of guide) if (g.until && !/Click/.test(g.text)) assert.ok(g.until({ s: p.sim.s, peek: null, goal: false }), g.title); });
test("every step of the tutorial has a goal to show", () => { const p = new Play(tutorial); for (const st of tutorial.steps) { assert.ok(goalOf(p).hit.length, st.goal); for (const a of answers(st, p.sim.s)) p.run(a); } });
