/** Scenes without a task. Add one here and it shows up on the station. */
import { T1, start } from "./missions/01-three-places.js";
import { shared } from "./missions/04-github.js";

export const scenes = [
  { id: "empty", title: "Empty folder", scene: "One file, no repository. Begin with `git init`.", view: ["nodes", "files"], setup: k => k.file("timetable.txt", T1) },
  { id: "branches", title: "Two branches", scene: "main and night have both moved on. Try merge, rebase or cherry-pick, then Start over and try another one.", view: ["nodes", "steps"], setup: k => { start(k); k.sh("git switch -c night").commit("Add the night train", { "night.txt": "23:10 Harbour\n" }).commit("Add the sleeper", { "night.txt": "23:10 Harbour\n23:55 Lighthouse\n" }).sh("git switch main").commit("Add signals", { "signals.txt": "north=green\n" }).quiet(); } },
  { id: "github", title: "With GitHub", scene: "A clone of ced/yard. Mika has pushed since then. Try fetch, pull, push and pull requests.", view: ["nodes", "hub"], setup: k => { shared(k); k.mate("ced/yard", "main", "Add the ferry", { "ferry.txt": "every hour\n" }); } }
].map(x => ({ ...x, from: "juno", steps: null }));
export const sceneById = Object.fromEntries(scenes.map(x => [x.id, x]));
