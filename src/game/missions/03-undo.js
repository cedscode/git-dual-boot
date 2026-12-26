/** Chapter 3: every way back. */
import { step as S } from "../play.js";
import { T1, start } from "./01-three-places.js";
const base = k => { start(k); return k.commit("Add flags", { "flags.txt": "login=on\nsignup=off\n" }); };

export default {
  id: "undo", topic: "Undoing things", blurb: "Unstage, throw away, repair, go back, bring back. Almost nothing is ever lost.",
  missions: [
    { id: "c1", title: "Back out of the staging area", mins: 5, view: ["files", "steps"], scene: "services.txt contains nonsense, and it is staged already.", setup: k => { base(k).quiet(); k.file("services.txt", T1 + "99099 gggggggg\n").sh("git add services.txt"); },
      steps: [
        S("Take `services.txt` out of the staging area. The edit itself may stay for now.", ["`git status` names the command.", "`git restore` with an option.", "`git restore --staged services.txt`"], "git restore --staged services.txt", "The staging area got the version of the last commit. Your edit is still in the folder.", p => !p.st.staged.length && /gggg/.test(p.file("services.txt")), { cards: ["git restore"], near: p => !/gggg/.test(p.file("services.txt")) && "The edit is gone too. That is the next step. Press Rewind to see the difference." }),
        S("Now throw the edit away.", ["The same command without the option.", "It copies from the staging area to the folder.", "`git restore services.txt`"], "git restore services.txt", "This is one of the few things Git cannot undo. The edit was never in a node.", p => p.st.clean, { cards: ["git restore"] })
      ] },
    { id: "c2", title: "One small correction", mins: 5, view: ["nodes", "steps"], scene: "The last commit has a typo in its message, and a file is missing.", setup: k => { base(k).commit("Add teh api flag", { "flags.txt": "login=on\nsignup=off\napi=on\n" }).quiet(); k.file("api.txt", "GET /health\n"); },
      steps: [
        S("Give the last node a proper message: `Add the api flag`.", ["You do not want a second node.", "`git commit` can replace the last one: `--amend`.", "`git commit --amend -m \"Add the api flag\"`"], "git commit --amend -m \"Add the api flag\"", "It is a new node with a new name. The old one is still there, without a label.", p => p.count("main") === 3 && p.msg("main") === "Add the api flag", { cards: ["git commit --amend"], near: p => p.count("main") > 3 && "Now there are two nodes. Rewind, and use `--amend`." }),
        S("Put `api.txt` into that same node. Keep the message.", ["First stage the file.", "Then amend, with `--no-edit`.", "`git add api.txt` then `git commit --amend --no-edit`"], ["git add api.txt", "git commit --amend --no-edit"], "Amend takes whatever is staged. Only do it before you push.", p => p.count("main") === 3 && p.tree("main")["api.txt"], { cards: ["git add", "git commit --amend"] })
      ] },
    { id: "c3", title: "Three strengths", mins: 7, view: ["nodes", "files"], scene: "Reset moves a label back. One word decides how much else goes with it. Here are the two gentle kinds.", setup: k => { base(k).commit("wip", { "services.txt": T1 + "10000 cache\n" }).commit("wip again", { "services.txt": T1 + "10000 cache\n10030 search\n" }).quiet(); },
      steps: [
        S("Take back the last two nodes, but keep their changes staged.", ["`git reset` moves the label. Two back is `HEAD~2`.", "The gentlest strength is `--soft`.", "`git reset --soft HEAD~2`"], "git reset --soft HEAD~2", "Only the label moved. The staging area still holds everything.", p => p.count("main") === 2 && p.st.staged.length === 1 && !p.st.unstaged.length, { cards: ["git reset", "HEAD~1"], near: p => p.count("main") === 2 && "The changes are not staged any more. Rewind, and use `--soft`." }),
        S("Commit them as one node: `Add two services`.", ["Everything is staged already.", "An ordinary commit.", "`git commit -m \"Add two services\"`"], "git commit -m \"Add two services\"", "Two messy nodes became one good one. That is called squashing.", p => p.count("main") === 3 && p.msg("main") === "Add two services", { cards: ["git commit"] }),
        S("Take that one back too, this time without staging the changes.", ["The middle strength is the default.", "No option at all, or `--mixed`.", "`git reset HEAD~1`"], "git reset HEAD~1", "The staging area went back too. Your files kept the changes.", p => p.count("main") === 2 && !p.st.staged.length && p.st.unstaged.length === 1, { cards: ["git reset"], near: p => p.st.clean && "`--hard` took your files as well. Rewind." })
      ] },
    { id: "c4", title: "Recover after reset --hard", mins: 7, view: ["nodes", "steps"], scene: "Somebody ran reset --hard, and two commits are gone.", setup: k => { base(k).commit("Add cache", { "services.txt": T1 + "10000 cache\n" }).commit("Add search", { "services.txt": T1 + "10000 cache\n10030 search\n" }).quiet(); k.sh("git reset --hard HEAD~2"); },
      steps: [
        S("Check: does the log still know the lost nodes?", ["List the history.", "The short form is enough.", "`git log --oneline`"], "git log --oneline", "No. The log only follows labels, and no label leads there.", p => p.ran(/^git log/), { cards: ["git log"] }),
        S("Open the list of every place HEAD has been.", ["Git writes down every place where HEAD stood.", "ref + log", "`git reflog`"], "git reflog", "There it is: `HEAD@{1}`, the place before the reset.", p => p.ran(/^git reflog/), { cards: ["git reflog"] }),
        S("Bring `main` back to where it was before the reset.", ["Reset can also go forward.", "Take the name from the reflog.", "`git reset --hard HEAD@{1}`"], "git reset --hard HEAD@{1}", "The nodes were there all along. Only the label was missing.", p => p.count("main") === 4 && p.msg("main") === "Add search" && p.st.clean, { cards: ["git reset", "git reflog"] })
      ] },
    { id: "c5", title: "Undo in public", mins: 5, view: ["nodes", "steps"], scene: "A commit has to be undone, but it is on GitHub already and others have it.", setup: k => { k.hub("ced/app"); base(k).commit("Turn all flags off", { "flags.txt": "login=off\nsignup=off\n" }).commit("Add cache", { "services.txt": T1 + "10000 cache\n" }).sh("git remote add origin https://github.com/ced/app.git", "git push -u origin main").quiet(); },
      steps: [
        S("Undo `Turn all flags off`, the node before the last, with a new node.", ["Not reset. There is a command that makes the opposite of a node.", "`git revert` and `HEAD~1`.", "`git revert --no-edit HEAD~1`"], "git revert --no-edit HEAD~1", "Nothing was deleted. The history says: we did it, and then we took it back.", p => p.msg("main").startsWith("Revert") && /login=on/.test(p.tree("main")["flags.txt"]) && /cache/.test(p.tree("main")["services.txt"]), { cards: ["git revert", "HEAD~1"], near: p => p.msg("main").startsWith("Revert") && "That was the wrong node. Rewind, and look at `git log --oneline`." }),
        S("Send it to GitHub.", ["The branch knows its partner already.", "One short command.", "`git push`"], "git push", "No force needed, because you only added something.", p => p.tip("ced/app", "main")?.id === p.id("main"), { cards: ["git push"] })
      ] },
    { id: "c6", title: "Stash unfinished work", mins: 6, view: ["files", "nodes"], scene: "You are in the middle of an edit and have to change to another branch.", setup: k => { base(k).sh("git switch -c hotfix").commit("Turn api off", { "services.txt": T1.replace("8040 api", "8040 api (off)") }).sh("git switch main").quiet(); k.file("services.txt", T1 + "10000 cach"); },
      steps: [
        S("Try to switch to `hotfix`.", ["Just try it.", "It will be refused.", "`git switch hotfix`"], "git switch hotfix", "Git refuses, because your edit would be overwritten.", p => p.r?.code === 1 && /hotfix/.test(p.r.line) && p.on === "main", { cards: ["git switch"] }),
        S("Put your half-finished edit on the shelf.", ["The shelf is called stash.", "No option needed.", "`git stash`"], "git stash", "The folder is clean, and the edit is safe.", p => p.s.stash.length === 1 && p.st.clean, { cards: ["git stash"] }),
        S("Go to `hotfix` and come back to `main`.", ["Now it works.", "`git switch -` goes back to where you were.", "`git switch hotfix` then `git switch -`"], ["git switch hotfix", "git switch main"], "The shelf belongs to the whole repository, not to one branch.", p => p.on === "main" && p.s.prev === "hotfix", { cards: ["git switch"] }),
        S("Take your edit off the shelf.", ["The last pack comes back with one word.", "`pop`", "`git stash pop`"], "git stash pop", "Right where you left off.", p => !p.s.stash.length && /cach/.test(p.file("services.txt")), { cards: ["git stash"], near: p => /cach/.test(p.file("services.txt")) && p.s.stash.length && "It is back, but a copy is still on the shelf. `git stash drop` clears it." })
      ] },
    { id: "c7", title: "Committed on the wrong branch", solo: true, mins: 7, view: ["nodes", "files"], scene: "The docs were committed on main. They should be on a branch called docs.", setup: k => { base(k).commit("Write the docs", { "docs.txt": "three pages\n" }).quiet(); },
      steps: [
        S("Give the node a second label, `docs`. Stay on `main`.", ["A branch is only a label.", "Make it here, without switching.", "`git branch docs`"], "git branch docs", "The node is safe now, whatever happens to main.", p => p.s.refs.docs && p.on === "main" && p.tree("docs")["docs.txt"], { cards: ["git branch"] }),
        S("Move `main` one node back, files included.", ["Move a label: reset.", "Files included: the strongest one.", "`git reset --hard HEAD~1`"], "git reset --hard HEAD~1", "main is clean, and docs has the node.", p => p.on === "main" && p.count("main") === 2 && p.st.clean && p.tree("docs")["docs.txt"], { cards: ["git reset", "HEAD~1"] }),
        S("Step onto `docs`.", ["Switch.", "One name.", "`git switch docs`"], "git switch docs", "Label, reset, switch. The classic rescue in three commands.", p => p.on === "docs", { cards: ["git switch"] })
      ] }
  ]
};
