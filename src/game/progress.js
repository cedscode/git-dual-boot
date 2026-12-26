/** What is kept: finished missions, the step you were on, and your settings. No screen in here. */
import { missions } from "./missions/index.js";

export const fresh = () => ({ v: 1, saved: 0, done: {}, at: {}, settings: { pace: "normal", pin: null, down: false, lost: true, motion: "auto" } });
export const normalize = p => { const f = fresh(); return p && typeof p === "object" ? { ...f, ...p, done: { ...p.done }, at: { ...p.at }, settings: { ...f.settings, ...p.settings } } : f; };
/** Two copies of the save: everything finished in either of them counts, the rest comes from the newer one. */
export const merge = (a, b) => { a = normalize(a); b = normalize(b); const [old, now] = a.saved > b.saved ? [b, a] : [a, b]; return { ...now, done: { ...old.done, ...now.done } }; };
export const mark = (p, id, i) => ({ ...p, at: { ...p.at, [id]: i } });
export const finish = (p, id, hints) => { const at = { ...p.at }; delete at[id]; const was = p.done[id]; return { ...p, at, done: { ...p.done, [id]: { hints: was ? Math.min(was.hints, hints) : hints, times: (was?.times ?? 0) + 1 } } }; };
export const next = p => missions.find(m => !p.done[m.id]) ?? null;
export const after = id => missions[missions.findIndex(m => m.id === id) + 1] ?? null;
