/** What is kept: finished missions, the step you were on, and your settings. No screen in here. */
import { missions } from "./missions/index.js";

export const fresh = () => ({ v: 1, saved: 0, done: {}, at: {}, help: {}, settings: { pace: "normal", motion: "auto", toured: false } });
export const normalize = p => { const f = fresh(); return p && typeof p === "object" ? { ...f, ...p, done: { ...p.done }, at: { ...p.at }, help: { ...p.help }, settings: { ...f.settings, ...p.settings } } : f; };
/** Two copies of the save: everything finished in either of them counts, the rest comes from the newer one. */
export const merge = (a, b) => { a = normalize(a); b = normalize(b); const [old, now] = a.saved > b.saved ? [b, a] : [a, b]; return { ...now, done: { ...old.done, ...now.done } }; };
export const mark = (p, id, i) => ({ ...p, at: { ...p.at, [id]: i } });
/** A hint is remembered until the mission is finished, also when you leave it or start it over. */
export const helped = (p, id) => ({ ...p, help: { ...p.help, [id]: (p.help?.[id] ?? 0) + 1 } });
const PAUSE = 2 * 864e5;
/** proof: when a mission was last finished with one hint at most, the first time or two days or more after the last try. More hints take it away. */
export const finish = (p, id, hints, now = Date.now()) => {
  const at = { ...p.at }, help = { ...p.help }, was = p.done[id], all = Math.max(hints, help[id] ?? 0), waited = !was || now - (was.at ?? 0) >= PAUSE; delete at[id]; delete help[id];
  return { ...p, at, help, done: { ...p.done, [id]: { hints: was ? Math.min(was.hints, all) : all, times: (was?.times ?? 0) + 1, at: now, proof: all > 1 ? 0 : waited ? now : was.proof ?? 0 } } };
};
export const next = p => missions.find(m => !p.done[m.id]) ?? null;
export const after = id => missions[missions.findIndex(m => m.id === id) + 1] ?? null;
