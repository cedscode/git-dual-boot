/** Plays every mission and checks what the views get: no two nodes on one spot, no line through a node, letters that stay. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { missions } from "../src/game/missions/index.js";
import { scenes } from "../src/game/playground.js";
import { Play, answers } from "../src/game/play.js";
import { Track, touched } from "../src/game/track.js";
import { complete } from "../src/game/complete.js";
import { finish, fresh, merge, next, normalize } from "../src/game/progress.js";
import { hubLabels, layout, localLabels, lostNodes } from "../src/panels/layout.js";

function sound(commits, labels, o, where) {
  const L = layout(commits, labels, o), spot = new Map(), at = new Map(L.nodes.map(n => [n.id, n]));
  for (const n of L.nodes) { const k = `${n.col},${n.lane}`; assert.ok(!spot.has(k), `${where}: two nodes on ${k}`); spot.set(k, n.id); }
  for (const l of L.labels) assert.ok(at.has(l.id), `${where}: ${l.name} has no node`);
  for (const e of L.edges) { const a = at.get(e.from), b = at.get(e.to); assert.ok(a.col < b.col, `${where}: a line runs backwards`); if (a.lane === b.lane) for (let c = a.col + 1; c < b.col; c++) assert.ok(!spot.has(`${c},${a.lane}`), `${where}: a line runs through a node`); }
}
function look(s, where) { const lost = lostNodes(s); sound(s.commits, localLabels(s), { lost }, where); sound(s.commits, localLabels(s), {}, where); for (const R of Object.values(s.hub)) sound(R.commits, hubLabels(R), { def: R.def }, `${where} ${R.name}`); }

for (const m of missions) test(`views of ${m.id}`, () => {
  const play = new Play(m), track = new Track(play.sim.s); look(play.sim.s, "start");
  for (const st of m.steps) for (const a of answers(st, play.sim.s)) { const r = typeof a === "string" ? play.run(a) : play.save(a.edit, a.text); track.push(r.line, r.frames, r.code); for (const f of r.frames) look(f.s, `${r.line}: ${f.text}`); }
  assert.ok(track.frames.every(f => f.text && f.of >= f.n));
});
for (const m of scenes) test(`playground ${m.id}`, () => { const play = new Play(m); look(play.sim.s, m.id); assert.equal(play.step, null); assert.equal(play.run("git status").won, false); });
test("the letters keep their meaning", () => { const p = new Play(missions[0]), t = new Track(p.sim.s), f = "timetable.txt", a = p.sim.s.files[f]; assert.equal(t.letter(f, a), "A"); const r = p.run(`echo x >> ${f}`); t.push(r.line, r.frames); assert.equal(t.letter(f, p.sim.s.files[f]), "B"); assert.equal(t.letter(f, a), "A"); });
test("touched names the places that moved", () => { const p = new Play(missions[0]); p.run("git init"); const r = p.run("git add timetable.txt"); assert.deepEqual(touched(r.before, p.sim.s), ["index"]); });
test("Tab", () => { const s = new Play(missions[1]).sim.s; assert.equal(complete("git sta", s).line, "git sta"); assert.deepEqual(complete("git sta", s).options, ["stash", "status"]); assert.equal(complete("git add ti", s).line, "git add timetable.txt "); assert.equal(complete("git switch ma", s).line, "git switch main "); });
test("progress", () => { let p = fresh(); assert.equal(next(p).id, "a1"); p = finish(p, "a1", 3); p = finish(p, "a1", 5); assert.deepEqual(p.done.a1, { hints: 3, times: 2 }); assert.equal(next(p).id, "a2"); assert.ok(merge({ ...fresh(), saved: 9 }, p).done.a1); assert.deepEqual(normalize("x"), fresh()); });
test("a label that is only ahead stays on the same track", () => { const p = new Play(scenes.find(x => x.id === "github")); p.run("git fetch"); const s = p.sim.s, L = layout(s.commits, localLabels(s)); assert.notEqual(s.refs.main, s.track["origin/main"]); assert.equal(L.lanes, 1); });
