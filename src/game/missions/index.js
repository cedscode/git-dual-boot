/** All chapters, in order. Drop in a file, add it to the list: the home page, the tests and the command list pick it up. */
import places from "./01-three-places.js";
import branches from "./02-branches.js";
import undo from "./03-undo.js";
import github from "./04-github.js";
import prs from "./05-pull-requests.js";
import rewrite from "./06-rewrite.js";
import accidents from "./07-accidents.js";

export const chapters = [places, branches, undo, github, prs, rewrite, accidents];
export const missions = chapters.flatMap(c => c.missions.map(m => ({ ...m, chapter: c.id })));
export const byId = Object.fromEntries(missions.map(m => [m.id, m]));
