/** When a chapter counts as known, and when it does not. */
import assert from "node:assert/strict";
import { test } from "node:test";
import { missions } from "../src/game/missions/index.js";
import { finish, fresh, helped, mark } from "../src/game/progress.js";
import { CORE, status } from "../src/game/status.js";

const DAY = 864e5, T0 = 1e12, level = (p, id) => status(p).topics.find(t => t.id === id).level;
test("nothing played", () => { for (const s of [status(null), status(fresh())]) { assert.equal(s.comfortable, false); assert.equal(s.core.known, 0); assert.ok(s.topics.every(t => t.level === "Not started")); } });
test("the core chapters exist, and every chapter has a test", () => { const s = status(null); assert.equal(s.core.of, CORE.length); assert.ok(s.topics.every(t => t.knownOf > 0)); });
test("missions that show the command prove nothing", () => { let p = fresh(); for (const m of missions) if (!m.solo) p = finish(p, m.id, 0, T0); assert.equal(status(p).core.known, 0); assert.equal(level(p, "places"), "Learning"); });
test("a test passed alone counts", () => { let p = finish(fresh(), "a5", 1, T0); assert.equal(level(p, "places"), "Known"); for (const m of missions) p = finish(p, m.id, 0, T0); assert.equal(status(p).comfortable, true); });
test("after too many hints, only a try two days later counts", () => { let p = finish(fresh(), "a5", 4, T0); assert.equal(p.done.a5.proof, 0); p = finish(p, "a5", 0, T0 + DAY); assert.equal(p.done.a5.proof, 0); p = finish(p, "a5", 0, T0 + 3 * DAY); assert.ok(p.done.a5.proof); p = finish(p, "a5", 0, T0 + 3 * DAY + 9); assert.ok(p.done.a5.proof); p = finish(p, "a5", 3, T0 + 9 * DAY); assert.equal(p.done.a5.proof, 0); });
test("leaving a mission does not wash the hints away", () => { let p = mark(helped(helped(fresh(), "a5"), "a5"), "a5", 1); p = finish(p, "a5", 0, T0); assert.equal(p.done.a5.hints, 2); assert.equal(p.done.a5.proof, 0); assert.equal(p.help.a5, undefined); });
