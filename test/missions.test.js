/** Plays every mission with its own answers, and checks that no step is won before it is played. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { chapters, missions, PEOPLE } from "../src/game/missions/index.js";
import { cardById } from "../src/game/cards.js";
import { Play, answers, view } from "../src/game/play.js";
import { panels } from "../src/panels/ids.js";

test("ids are unique", () => { assert.equal(new Set(missions.map(m => m.id)).size, missions.length); assert.equal(new Set(chapters.map(c => c.id)).size, chapters.length); });
for (const m of missions) test(`${m.id} ${m.title}`, () => {
  assert.ok(PEOPLE[m.from], "unknown person"); for (const v of m.view) assert.ok(panels.includes(v), `unknown view ${v}`);
  const play = new Play(m);
  for (const [i, st] of m.steps.entries()) {
    assert.equal(play.i, i, `step ${i + 1} was skipped or not reached`); assert.equal(st.hints.length, 3); assert.ok(st.cards.length, "no card"); for (const c of st.cards) assert.ok(cardById[c], `no card ${c}`);
    const p = view(play.sim.s); p.was = view(play.start); assert.ok(!st.check(p), `step ${i + 1} is won before it is played`);
    if (m.steps.length) { const look = play.run("git --version"); assert.equal(look.done.length, 0, `step ${i + 1} is won by doing nothing`); }
    let r; for (const a of answers(st, play.sim.s)) { assert.equal(play.i, i, `step ${i + 1} is won before its last answer`); r = typeof a === "string" ? play.run(a) : play.save(a.edit, a.text); assert.ok(r.frames.length, "no frame"); }
    assert.equal(play.i, i + 1, `step ${i + 1} is not won by its own answer:\n${r.out.map(o => o.t).join("\n")}`);
  }
  assert.ok(play.won); const again = new Play(m, { at: m.steps.length - 1 }); assert.equal(again.i, m.steps.length - 1, "cannot come back to the last step");
});
