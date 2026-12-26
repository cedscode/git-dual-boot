/**
 * The short answer to "is this course far enough?", for a person or for Claude. It works on plain data and changes nothing.
 * CORE are the chapters that comfort depends on. The others are a bonus and never hold anything up.
 * Normal missions show the next command, so finishing them proves nothing. Only the test missions count.
 */
import { chapters } from "./missions/index.js";
import { next, normalize } from "./progress.js";

export const CORE = ["places", "branches", "undo", "github", "prs"];

export function status(save) {
  const p = normalize(save), n = next(p), last = Math.max(0, ...Object.values(p.done).map(d => d.at ?? 0));
  const T = chapters.map(c => {
    const tests = c.missions.filter(m => m.solo), done = c.missions.filter(m => p.done[m.id]).length, known = tests.filter(m => p.done[m.id]?.proof).length, begun = done || c.missions.some(m => p.at[m.id]);
    return { id: c.id, topic: c.topic, core: CORE.includes(c.id), level: known === tests.length ? "Known" : !begun ? "Not started" : done < c.missions.length ? "Learning" : "Played through", done, of: c.missions.length, known, knownOf: tests.length, again: tests.filter(m => p.done[m.id] && !p.done[m.id].proof).map(m => m.title) };
  });
  const core = T.filter(t => t.core), known = core.filter(t => t.level === "Known").length;
  return { course: "Git", last, core: { known, of: core.length }, comfortable: known === core.length, next: n ? `${n.title}${p.at[n.id] ? ` from step ${p.at[n.id] + 1} of ${n.steps.length}` : ""}, about ${n.mins} minutes.` : "every mission is done.", topics: T };
}
