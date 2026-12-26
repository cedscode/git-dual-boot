/** Chapter 6: moving and copying nodes. */
import { step as S } from "../play.js";
import { T1, start } from "./01-three-places.js";
import { shared } from "./04-github.js";
const SIG = "login=on\nsignup=off\n", base = k => { start(k); return k.commit("Add flags", { "flags.txt": SIG }); }, R = "ced/app";

export default {
  id: "rewrite", topic: "Rewriting history", blurb: "Rebase, cherry-pick, squash, tags. For nodes that only you have.",
  missions: [
    { id: "f1", title: "A new starting point", mins: 6, view: ["nodes", "steps"], scene: "queue started a while ago, and main has moved since. Make it look as if it had started today.", setup: k => { base(k).sh("git switch -c queue").commit("Add the queue", { "queue.txt": "5030 queue\n" }).commit("Add the mail queue", { "queue.txt": "5030 queue\n6010 mail\n" }).sh("git switch main").commit("Turn signup on", { "flags.txt": "login=on\nsignup=on\n" }).sh("git switch queue").quiet(); },
      steps: [
        S("Put your nodes on top of `main`. You are on `queue`.", ["Not merge. You give the branch a new base.", "`git rebase` and the branch you want to stand on.", "`git rebase main`"], "git rebase main", "Two new nodes with new names. The old ones are fading, look closely.", p => p.on === "queue" && !p.op && p.holds("queue", p.id("main")) && p.count("queue") === 5, { cards: ["git rebase"], near: p => p.node("HEAD")?.parents.length === 2 && "That was a merge. Rewind, and rebase." }),
        S("Bring `queue` into `main`.", ["Step onto main first.", "Then merge.", "`git switch main` then `git merge queue`"], ["git switch main", "git merge queue"], "After a rebase the merge is always a fast-forward. One straight line.", p => p.on === "main" && p.id("main") === p.id("queue"), { cards: ["git switch", "git merge"] })
      ] },
    { id: "f2", title: "Rebase with a conflict", mins: 8, view: ["nodes", "files"], scene: "The same again, but both sides changed the port of metrics.", setup: k => { base(k).sh("git switch -c metrics").commit("metrics at 9020", { "services.txt": T1.replace("9010", "9020") }).commit("Add the docs", { "docs.txt": "three pages\n" }).sh("git switch main").commit("metrics at 9015", { "services.txt": T1.replace("9010", "9015") }).sh("git switch metrics").quiet(); },
      steps: [
        S("Start the rebase onto `main`.", ["The same command as last time.", "It will stop in the middle.", "`git rebase main`"], "git rebase main", "Git plays one node at a time, and it stopped at the first. HEAD is detached while that goes on.", p => p.op === "rebase", { cards: ["git rebase"] }),
        S("metrics runs on port `9020`. Solve it in `services.txt` and stage the file.", ["Edit as with a merge.", "Then `git add`.", "edit the file, then `git add services.txt`"], [{ edit: "services.txt", text: T1.replace("9010", "9020") }, "git add services.txt"], "In a rebase HEAD is main's side, and the other side is your own node. The other way round.", p => p.op === "rebase" && !p.s.op.conflicts.length && p.s.index["services.txt"] === T1.replace("9010", "9020"), { cards: ["conflict", "git add"], near: p => p.s.index["services.txt"] && !p.s.op?.conflicts.length && "Staged, but the text is not right yet: three lines, metrics at 9020, no markers." }),
        S("Let the rebase go on.", ["Not commit.", "`git rebase` with an option.", "`git rebase --continue`"], "git rebase --continue", "The second node had no conflict, so it went through by itself.", p => !p.op && p.on === "metrics" && p.count("metrics") === 5 && p.holds("metrics", p.id("main")), { cards: ["git rebase"] })
      ] },
    { id: "f3", title: "Copy one node", mins: 5, view: ["nodes", "steps"], scene: "The branch experiment has three nodes. You need only one of them.", setup: k => { base(k).sh("git switch -c experiment").commit("Make everything pink", { "theme.txt": "colour=pink\n" }).commit("Fix the login", { "login.txt": "checks the password\n" }).commit("Replace the logo", { "logo.txt": "new\n" }).sh("git switch main").quiet(); },
      steps: [
        S("Find the id of `Fix the login`.", ["The log of another branch.", "Give its name.", "`git log --oneline experiment`"], "git log --oneline experiment", "You can read the log of any branch without going there.", p => p.ran(/^git (log|show)/) && p.saw("Fix the login"), { cards: ["git log"] }),
        S("Copy only that node to `main`.", ["You pick one cherry.", "`git cherry-pick` and the id. `experiment~1` works as well.", "`git cherry-pick experiment~1`"], "git cherry-pick experiment~1", "The same change with a new parent, so a new node. The original stays where it is.", p => p.on === "main" && p.count("main") === 3 && p.tree("main")["login.txt"] && !p.tree("main")["theme.txt"], { cards: ["git cherry-pick"], near: p => p.tree("main")["theme.txt"] && "The pink theme came along. Rewind." })
      ] },
    { id: "f4", title: "Squash before review", mins: 8, view: ["nodes", "hub"], scene: "Your branch has three nodes called wip, already pushed. Nobody else uses it.", setup: k => { shared(k, { protect: ["main"] }).sh("git switch -c docs").commit("wip", { "docs.txt": "one page\n" }).commit("wip 2", { "docs.txt": "two pages\n" }).commit("wip 3", { "docs.txt": "three pages\n" }).sh("git push -u origin docs"); },
      steps: [
        S("Turn the three nodes into one: `Write the docs`.", ["Back three nodes, but keep the changes staged.", "`git reset --soft HEAD~3`, then commit.", "`git reset --soft HEAD~3` then `git commit -m \"Write the docs\"`"], ["git reset --soft HEAD~3", "git commit -m \"Write the docs\""], "One node with everything in it. In real life `git rebase -i` does this too.", p => p.on === "docs" && p.count("docs") === 3 && p.msg("docs") === "Write the docs" && /three/.test(p.tree("docs")["docs.txt"]), { cards: ["git reset", "git commit"] }),
        S("Try a normal push.", ["It will be rejected.", "Look at the nodes to see why.", "`git push`"], "git push", "GitHub still has the old three. Your branch does not contain them any more.", p => /^git push\s*$/.test(p.r?.line.trim() ?? "") && p.r.code !== 0, { cards: ["git push"] }),
        S("Replace the branch on GitHub, the careful way.", ["This time force is right: it is your own branch.", "The careful kind looks first.", "`git push --force-with-lease`"], "git push --force-with-lease", "It would have refused if someone else had pushed in the meantime.", p => p.tip(R, "docs").id === p.id("docs"), { cards: ["git push --force-with-lease"] })
      ] },
    { id: "f5", title: "Tag a version", mins: 5, view: ["nodes", "hub"], scene: "This is the version you ship. Mark it, so that you can find it again.", setup: k => { shared(k); },
      steps: [
        S("Put a tag `v1.0` on this node, with a message.", ["A tag is a label that never moves.", "`-a` for the name, `-m` for the message.", "`git tag -a v1.0 -m \"First release\"`"], "git tag -a v1.0 -m \"First release\"", "Branches wander, tags stay.", p => p.s.tags["v1.0"]?.msg, { cards: ["git tag"], near: p => p.s.tags["v1.0"] && "The tag has no message. `git tag -d v1.0`, then again with `-a` and `-m`." }),
        S("Send the tag to GitHub.", ["A normal push leaves tags at home.", "Push it by name.", "`git push origin v1.0`"], "git push origin v1.0", "On GitHub, a tag can become a release.", p => p.hub(R).tags["v1.0"], { cards: ["git push", "git tag"] })
      ] },
    { id: "f6", title: "One straight line", solo: true, mins: 6, view: ["nodes", "hub"], scene: "Mika pushed first, so your push will be rejected. This time without a merge node.", setup: k => { shared(k).commit("Add the docs", { "docs.txt": "three pages\n" }); k.mate(R, "main", "Add the backup", { "backup.txt": "every hour\n" }); },
      steps: [
        S("Get Mika's node and put yours on top.", ["Pull, but not with a merge.", "`--rebase`", "`git pull --rebase`"], "git pull --rebase", "Your node was played again after Mika's.", p => p.holds("main", p.tip(R, "main").id) && p.node("main").parents.length === 1 && p.count("main") === 4 && !p.op, { cards: ["git pull", "git rebase"], near: p => p.node("main")?.parents.length === 2 && "There is a merge node. Rewind." }),
        S("Push.", ["No force needed.", "Two words.", "`git push`"], "git push", "One straight line. Many teams set `pull.rebase` to true for this.", p => p.tip(R, "main").id === p.id("main"), { cards: ["git push"] })
      ] }
  ]
};
