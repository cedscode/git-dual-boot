/** Scenes without a task. Add one here and it shows up on the home page. */
import { T1, start } from "./missions/01-three-places.js";
import { shared } from "./missions/04-github.js";

export const scenes = [
  { id: "empty", title: "Empty folder", scene: "One file, no repository. Begin with `git init`.", view: ["nodes", "files"], setup: k => k.file("services.txt", T1) },
  { id: "branches", title: "Two branches", scene: "main and worker have both moved on. Try merge, rebase or cherry-pick, then Start over and try another one.", view: ["nodes", "files"], setup: k => { start(k); k.sh("git switch -c worker").commit("Add the worker", { "worker.txt": "threads=2\n" }).commit("Give the worker more threads", { "worker.txt": "threads=8\n" }).sh("git switch main").commit("Add flags", { "flags.txt": "login=on\n" }).quiet(); } },
  { id: "github", title: "With GitHub", scene: "A clone of ced/app. Mika has pushed since then. Try fetch, pull, push and pull requests.", view: ["nodes", "hub"], setup: k => { shared(k); k.mate("ced/app", "main", "Add the backup", { "backup.txt": "every hour\n" }); } }
].map(x => ({ ...x, steps: null }));
export const sceneById = Object.fromEntries(scenes.map(x => [x.id, x]));
