/** Kit: what a mission uses to set its scene. */
import { clone, copy, node, repo, world } from "../sim/core.js";
import { Sim } from "../sim/shell.js";
import { urlOf } from "../sim/git.js";

export class Kit {
  constructor(sim = new Sim(world())) { this.sim = sim; }
  get s() { return this.sim.s; }
  file(path, text) { this.s.files[path] = text; return this; }
  /** Run lines quietly. Throws when one fails, so a broken setup is noticed by the tests. */
  sh(...lines) { for (const l of lines) { const r = this.sim.run(l); if (r.code) throw new Error(`setup failed: ${l}\n${r.out.map(o => o.t).join("\n")}`); } return this; }
  /** Write files and commit them. */
  commit(msg, files) { for (const [p, t] of Object.entries(files)) this.s.files[p] = t; return this.sh("git add -A", `git commit -m "${msg}"`); }
  /** An empty repository on GitHub. */
  hub(name, o = {}) { this.s.hub[name] = repo(name, o); return this; }
  /** Someone else commits on GitHub, while you are not looking. */
  mate(name, branch, msg, files, by = "mika") { const R = this.s.hub[name], from = R.branches[branch] ?? R.branches[R.def] ?? null, tree = { ...(from ? R.commits[from].tree : {}) }; for (const [p, t] of Object.entries(files)) if (t === null) delete tree[p]; else tree[p] = t; R.branches[branch] = node(this.s, { tree, parents: from ? [from] : [], msg, by, into: R.commits }); return this; }
  /** Start as if you had cloned it and stepped inside. */
  cloned(name) { this.s.inside = false; return this.sh(`git clone ${urlOf(name)}`, `cd ${name.split("/")[1]}`).quiet(); }
  /** Forget how the scene was built. */
  quiet() { this.s.reflog = this.s.reflog.slice(0, 1); this.s.prev = null; return this; }
}
export const build = m => { const k = new Kit(); m.setup?.(k); return clone(k.s); };
export { copy };
