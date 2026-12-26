/** Chapter 4: a second repository, far away. */
import { step as S } from "../play.js";
import { T1, start } from "./01-three-places.js";
const URL = "https://github.com/ced/yard.git", SIG = "north=green\nsouth=red\n";
/** The repository is on GitHub, and you have a clone of it. */
export const shared = (k, o = {}) => { k.hub("ced/yard", { team: true, ...o }).mate("ced/yard", "main", "Add the timetable", { "timetable.txt": T1 }).mate("ced/yard", "main", "Add signals", { "signals.txt": SIG }); return k.cloned("ced/yard"); };

export default {
  id: "github", name: "Main line", topic: "GitHub", blurb: "Push, clone, fetch, pull, and what to do when a push is rejected.",
  missions: [
    { id: "d1", title: "The first push", mins: 6, view: ["nodes", "hub"], from: "juno", scene: "If this computer falls into the harbour, everything is gone. I made an empty repository on GitHub: ced/yard.", setup: k => { k.hub("ced/yard"); start(k); },
      steps: [
        S(`Give the address a short name, \`origin\`: ${URL}`, ["A repository far away is called a remote.", "`git remote add`, then the name, then the address.", `\`git remote add origin ${URL}\``], `git remote add origin ${URL}`, "Only a name and an address. Nothing was sent.", p => p.s.remotes.origin?.repo === "ced/yard", { cards: ["git remote"] }),
        S("Send `main` there, and let it remember its partner.", ["You push.", "The first time with `-u`, then remote, then branch.", "`git push -u origin main`"], "git push -u origin main", "There is a new label: origin/main. It says where GitHub stood when you last looked.", p => p.tip("ced/yard", "main")?.id === p.id("main") && p.s.up.main === "origin/main", { cards: ["git push"], near: p => p.tip("ced/yard", "main") && "It is there, but main does not know its partner. Push again with `-u`." }),
        S("Add the line `10:00 Lighthouse` to the timetable and commit it.", ["Change, then commit.", "`-am` stages and commits.", "`echo \"10:00 Lighthouse\" >> timetable.txt` then `git commit -am \"Add Lighthouse\"`"], ["echo \"10:00 Lighthouse\" >> timetable.txt", "git commit -am \"Add Lighthouse\""], "main moved, origin/main did not. A commit never leaves your computer.", p => /Lighthouse/.test(p.tree("main")["timetable.txt"]), { cards: ["echo >>", "git commit"] }),
        S("Send it.", ["The partner is known now.", "Two words.", "`git push`"], "git push", "From now on, two words are enough.", p => /Lighthouse/.test(p.tip("ced/yard", "main")?.tree["timetable.txt"]), { cards: ["git push"] })
      ] },
    { id: "d2", title: "A copy of everything", mins: 5, view: ["nodes", "hub"], from: "mika", scene: "New computer, empty desk. The repository is on GitHub: ced/yard.", setup: k => { k.hub("ced/yard", { team: true }).mate("ced/yard", "main", "Add the timetable", { "timetable.txt": T1 }).mate("ced/yard", "main", "Add signals", { "signals.txt": SIG }).mate("ced/yard", "freight", "Add the coal train", { "timetable.txt": "05:30 Coal train\n" + T1 }); k.s.inside = false; k.s.folder = ""; },
      steps: [
        S(`Copy the repository: ${URL}`, ["You clone it.", "`git clone` and the address.", `\`git clone ${URL}\``], `git clone ${URL}`, "All nodes, all labels, and a remote called origin. No `git init` needed.", p => p.s.init && p.s.refs.main, { cards: ["git clone"] }),
        S("Step into the new folder.", ["It is called like the repository.", "`cd`", "`cd yard`"], "cd yard", "The most common mistake after a clone is to forget this.", p => p.s.inside, { cards: ["cd"] }),
        S("List all branches, also the ones on GitHub.", ["`git branch` has an option for all.", "`-a`", "`git branch -a`"], "git branch -a", "freight is only there as origin/freight. You have no label of your own for it yet.", p => p.ran(/^git branch/) && p.saw("origin/freight"), { cards: ["git branch"] }),
        S("Get `freight` as a branch of your own.", ["Just switch to it.", "Without `origin/`.", "`git switch freight`"], "git switch freight", "Git saw origin/freight and made a partner for it.", p => p.on === "freight" && p.s.up.freight === "origin/freight", { cards: ["git switch"] })
      ] },
    { id: "d3", title: "Fetch first, then pull", mins: 6, view: ["nodes", "hub"], from: "mika", scene: "I just pushed something. Have a look before you take it.", setup: k => { shared(k); k.mate("ced/yard", "main", "Move Quarry to 09:25", { "timetable.txt": T1.replace("09:10", "09:25") }); },
      steps: [
        S("Ask Git how you compare with GitHub.", ["The usual question.", "Read the second line carefully.", "`git status`"], "git status", "\"Up to date\" is wrong. Git compares with origin/main, and that is only a memory.", p => p.ran(/^git status/), { cards: ["git status"] }),
        S("Bring that memory up to date, without touching your files.", ["Not pull yet.", "The careful half of a pull.", "`git fetch`"], "git fetch", "origin/main moved. main and your files did not.", p => p.id("origin/main") === p.tip("ced/yard", "main").id && p.id("main") !== p.id("origin/main"), { cards: ["git fetch"], near: p => p.id("main") === p.id("origin/main") && "You merged as well. Rewind, and only fetch." }),
        S("See what is new: compare `main` with `origin/main`.", ["`git diff` or `git log` with two names.", "Two dots between the names.", "`git diff main origin/main`"], "git diff main origin/main", "Now you know what you will get.", p => p.ran(/^git (diff|log|show)/) && /origin\/main|@\{u|\.\./.test(p.r.line) && p.r.out.length > 0, { cards: ["git diff"] }),
        S("Take it.", ["Fetch and merge in one go.", "Two words.", "`git pull`"], "git pull", "A pull is a fetch and a merge. Here it was a fast-forward.", p => p.id("main") === p.id("origin/main"), { cards: ["git pull"] })
      ] },
    { id: "d4", title: "Rejected", mins: 7, view: ["nodes", "hub"], from: "otto", scene: "I committed, Mika pushed first, and now GitHub says no. What did I do wrong? Nothing.", setup: k => { shared(k).commit("Open the south signal", { "signals.txt": "north=green\nsouth=green\n" }); k.mate("ced/yard", "main", "Move Quarry to 09:25", { "timetable.txt": T1.replace("09:10", "09:25") }); },
      steps: [
        S("Try to push.", ["It will be rejected. That is fine.", "Two words.", "`git push`"], "git push", "GitHub has a node that you do not have. A push would throw it away.", p => /^git push/.test(p.r?.line ?? "") && p.r.code !== 0, { cards: ["git push"] }),
        S("Bring both sides together with a merge.", ["You need their node first.", "A plain pull asks how. Say it: `--no-rebase`.", "`git pull --no-rebase`"], "git pull --no-rebase", "A small merge node joins the two. With `--rebase` the line would stay straight.", p => p.holds("main", p.tip("ced/yard", "main").id) && !p.op, { cards: ["git pull"] }),
        S("Push again.", ["The same command as before.", "Now you have everything.", "`git push`"], "git push", "Rejected means pull, then push. Never force.", p => p.tip("ced/yard", "main").id === p.id("main") && p.holds("main", p.s.track["origin/main"]), { cards: ["git push"] })
      ] },
    { id: "d5", title: "Head-on", solo: true, mins: 8, view: ["nodes", "files"], from: "juno", scene: "Same story, but both of you changed the Harbour train. Mika is right: it leaves at 08:55.", setup: k => { shared(k).commit("Harbour at 08:50", { "timetable.txt": T1.replace("08:40", "08:50") }); k.mate("ced/yard", "main", "Harbour at 08:55", { "timetable.txt": T1.replace("08:40", "08:55") }); },
      steps: [
        S("Get their work and solve the conflict. Harbour leaves at `08:55`.", ["Pull, edit, add, commit.", "Keep the line with 08:55, no markers.", "`git pull --no-rebase`, edit, `git add timetable.txt`, `git commit`"], ["git pull --no-rebase", { edit: "timetable.txt", text: T1.replace("08:40", "08:55") }, "git add timetable.txt", "git commit"], "The same conflict as in a local merge. Only the other side came from GitHub.", p => !p.op && p.st.clean && p.holds("main", p.tip("ced/yard", "main").id) && p.tree("main")["timetable.txt"] === T1.replace("08:40", "08:55"), { cards: ["git pull", "conflict"], near: p => p.r?.line.startsWith("save") && p.marks("timetable.txt") && "There are still markers in the file." }),
        S("Send the result.", ["You have everything now.", "Two words.", "`git push`"], "git push", "Both of you have the same history again.", p => p.tip("ced/yard", "main").id === p.id("main"), { cards: ["git push"] })
      ] }
  ]
};
