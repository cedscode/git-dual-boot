/** Chapter 4: a second repository, far away. */
import { step as S } from "../play.js";
import { T1, start } from "./01-three-places.js";
const URL = "https://github.com/ced/app.git", SIG = "login=on\nsignup=off\n";
/** The repository is on GitHub, and you have a clone of it. */
export const shared = (k, o = {}) => { k.hub("ced/app", { team: true, ...o }).mate("ced/app", "main", "Add the services", { "services.txt": T1 }).mate("ced/app", "main", "Add flags", { "flags.txt": SIG }); return k.cloned("ced/app"); };

export default {
  id: "github", topic: "GitHub", blurb: "Push, clone, fetch, pull, and what to do when a push is rejected.",
  missions: [
    { id: "d1", title: "The first push", mins: 6, view: ["nodes", "hub"], scene: "Your repository exists only on this computer. An empty one is waiting on GitHub: ced/app.", setup: k => { k.hub("ced/app"); start(k); },
      steps: [
        S(`Give the address a short name, \`origin\`: ${URL}`, ["A repository far away is called a remote.", "`git remote add`, then the name, then the address.", `\`git remote add origin ${URL}\``], `git remote add origin ${URL}`, "Only a name and an address. Nothing was sent.", p => p.s.remotes.origin?.repo === "ced/app", { cards: ["git remote"] }),
        S("Send `main` there, and let it remember its partner.", ["You push.", "The first time with `-u`, then remote, then branch.", "`git push -u origin main`"], "git push -u origin main", "There is a new label: origin/main. It says where GitHub stood when you last looked.", p => p.tip("ced/app", "main")?.id === p.id("main") && p.s.up.main === "origin/main", { cards: ["git push"], near: p => p.tip("ced/app", "main") && "It is there, but main does not know its partner. Push again with `-u`." }),
        S("Add the line `10000 cache` to `services.txt` and commit it.", ["Change, then commit.", "`-am` stages and commits.", "`echo \"10000 cache\" >> services.txt` then `git commit -am \"Add cache\"`"], ["echo \"10000 cache\" >> services.txt", "git commit -am \"Add cache\""], "main moved, origin/main did not. A commit never leaves your computer.", p => /cache/.test(p.tree("main")["services.txt"]), { cards: ["echo >>", "git commit"] }),
        S("Send it.", ["The partner is known now.", "Two words.", "`git push`"], "git push", "From now on, two words are enough.", p => /cache/.test(p.tip("ced/app", "main")?.tree["services.txt"]), { cards: ["git push"] })
      ] },
    { id: "d2", title: "A copy of everything", mins: 5, view: ["nodes", "hub"], scene: "A new computer. The repository is on GitHub: ced/app.", setup: k => { k.hub("ced/app", { team: true }).mate("ced/app", "main", "Add the services", { "services.txt": T1 }).mate("ced/app", "main", "Add flags", { "flags.txt": SIG }).mate("ced/app", "queue", "Add the queue", { "services.txt": "5030 queue\n" + T1 }); k.s.inside = false; k.s.folder = ""; },
      steps: [
        S(`Copy the repository: ${URL}`, ["You clone it.", "`git clone` and the address.", `\`git clone ${URL}\``], `git clone ${URL}`, "All nodes, all labels, and a remote called origin. No `git init` needed.", p => p.s.init && p.s.refs.main, { cards: ["git clone"] }),
        S("Step into the new folder.", ["It is called like the repository.", "`cd`", "`cd app`"], "cd app", "The most common mistake after a clone is to forget this.", p => p.s.inside, { cards: ["cd"] }),
        S("List all branches, also the ones on GitHub.", ["`git branch` has an option for all.", "`-a`", "`git branch -a`"], "git branch -a", "queue is only there as origin/queue. You have no label of your own for it yet.", p => p.ran(/^git branch/) && p.saw("origin/queue"), { cards: ["git branch"] }),
        S("Get `queue` as a branch of your own.", ["Just switch to it.", "Without `origin/`.", "`git switch queue`"], "git switch queue", "Git saw origin/queue and made a partner for it.", p => p.on === "queue" && p.s.up.queue === "origin/queue", { cards: ["git switch"] })
      ] },
    { id: "d3", title: "Fetch first, then pull", mins: 6, view: ["nodes", "hub"], scene: "Mika, a teammate, has pushed something. Look at it before you take it.", setup: k => { shared(k); k.mate("ced/app", "main", "Move metrics to 9025", { "services.txt": T1.replace("9010", "9025") }); },
      steps: [
        S("Ask Git how you compare with GitHub.", ["The usual question.", "Read the second line carefully.", "`git status`"], "git status", "\"Up to date\" is wrong. Git compares with origin/main, and that is only a memory.", p => p.ran(/^git status/), { cards: ["git status"] }),
        S("Bring that memory up to date, without touching your files.", ["Not pull yet.", "The careful half of a pull.", "`git fetch`"], "git fetch", "origin/main moved. main and your files did not.", p => p.id("origin/main") === p.tip("ced/app", "main").id && p.id("main") !== p.id("origin/main"), { cards: ["git fetch"], near: p => p.id("main") === p.id("origin/main") && "You merged as well. Rewind, and only fetch." }),
        S("See what is new: compare `main` with `origin/main`.", ["`git diff` or `git log` with two names.", "Two dots between the names.", "`git diff main origin/main`"], "git diff main origin/main", "Now you know what you will get.", p => p.ran(/^git (diff|log|show)/) && /origin\/main|@\{u|\.\./.test(p.r.line) && p.r.out.length > 0, { cards: ["git diff"] }),
        S("Take it.", ["Fetch and merge in one go.", "Two words.", "`git pull`"], "git pull", "A pull is a fetch and a merge. Here it was a fast-forward.", p => p.id("main") === p.id("origin/main"), { cards: ["git pull"] })
      ] },
    { id: "d4", title: "Rejected", mins: 7, view: ["nodes", "hub"], scene: "You committed, but Mika pushed first.", setup: k => { shared(k).commit("Turn signup on", { "flags.txt": "login=on\nsignup=on\n" }); k.mate("ced/app", "main", "Move metrics to 9025", { "services.txt": T1.replace("9010", "9025") }); },
      steps: [
        S("Try to push.", ["It will be rejected. That is fine.", "Two words.", "`git push`"], "git push", "GitHub has a node that you do not have. A push would throw it away.", p => /^git push/.test(p.r?.line ?? "") && p.r.code !== 0, { cards: ["git push"] }),
        S("Bring both sides together with a merge.", ["You need their node first.", "A plain pull asks how. Say it: `--no-rebase`.", "`git pull --no-rebase`"], "git pull --no-rebase", "A small merge node joins the two. With `--rebase` the line would stay straight.", p => p.holds("main", p.tip("ced/app", "main").id) && !p.op, { cards: ["git pull"] }),
        S("Push again.", ["The same command as before.", "Now you have everything.", "`git push`"], "git push", "Rejected means pull, then push. Never force.", p => p.tip("ced/app", "main").id === p.id("main") && p.holds("main", p.s.track["origin/main"]), { cards: ["git push"] })
      ] },
    { id: "d5", title: "Conflict on pull", solo: true, mins: 8, view: ["nodes", "files"], scene: "You and Mika both changed the port of api. Mika's 8055 is right.", setup: k => { shared(k).commit("api at 8050", { "services.txt": T1.replace("8040", "8050") }); k.mate("ced/app", "main", "api at 8055", { "services.txt": T1.replace("8040", "8055") }); },
      steps: [
        S("Get their work and solve the conflict. api runs on port `8055`.", ["Pull, edit, add, commit.", "Keep the line with 8055, no markers.", "`git pull --no-rebase`, edit, `git add services.txt`, `git commit`"], ["git pull --no-rebase", { edit: "services.txt", text: T1.replace("8040", "8055") }, "git add services.txt", "git commit"], "The same conflict as in a local merge. Only the other side came from GitHub.", p => !p.op && p.st.clean && p.holds("main", p.tip("ced/app", "main").id) && p.tree("main")["services.txt"] === T1.replace("8040", "8055"), { cards: ["git pull", "conflict"], near: p => p.r?.line.startsWith("save") && p.marks("services.txt") && "There are still markers in the file." }),
        S("Send the result.", ["You have everything now.", "Two words.", "`git push`"], "git push", "Both of you have the same history again.", p => p.tip("ced/app", "main").id === p.id("main"), { cards: ["git push"] })
      ] }
  ]
};
