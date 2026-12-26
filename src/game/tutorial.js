/** The tutorial: a small mission, and a guide that points at one thing at a time. It ends with work in all four places. */
import { headId, headTree, reach, status } from "../sim/core.js";
import { urlOf } from "../sim/git.js";
import { step as S } from "./play.js";

const count = s => reach(s.commits, headId(s)).size, staged = s => status(s).staged.length > 0, milk = s => /buy milk/.test(s.files["notes.txt"] ?? "");
export const tutorial = {
  id: "tutorial", title: "Tutorial: how to read the map", guide: true, scene: "One small project with one file, from your folder to GitHub.", setup: k => { k.s.folder = "notes"; k.file("notes.txt", "buy bread\n"); },
  steps: [
    S("Switch Git on in this folder.", ["Git has a command that begins a repository.", "It is short for initialize.", "`git init`"], "git init", "Git is on now.", p => p.s.init, { cards: ["git init"] }),
    S("Put `notes.txt` in the staging area.", ["You add a file to it.", "`git add`, and then the name of the file.", "`git add notes.txt`"], "git add notes.txt", "It waits for the next commit.", p => staged(p.s) || count(p.s) > 0, { cards: ["git add"] }),
    S("Save it as your first commit.", ["You commit what is staged.", "A commit needs a message: `-m`.", "`git commit -m \"First note\"`"], "git commit -m \"First note\"", "Saved. This version can always come back.", p => count(p.s) > 0, { cards: ["git commit"] }),
    S("Add the line `buy milk` to `notes.txt`.", ["Use `echo` or the Edit button.", "`>>` adds to the end of a file.", "`echo \"buy milk\" >> notes.txt`"], "echo \"buy milk\" >> notes.txt", "The file is different from the last commit now.", p => milk(p.s), { cards: ["echo >>"] }),
    S("Save this change as a second commit.", ["The same two commands as before.", "First add, then commit.", "`git add notes.txt`, then `git commit -m \"Add milk\"`"], ["git add notes.txt", "git commit -m \"Add milk\""], "Two rows, two versions.", p => count(p.s) > 1 && /buy milk/.test(headTree(p.s)["notes.txt"] ?? ""), { cards: ["git add", "git commit"] }),
    S("Send your commits to GitHub.", ["The command is push.", "The first time you say where to: `-u origin main`.", "`git push -u origin main`"], "git push -u origin main", "Your work is on GitHub, and `origin/main` remembers that.", p => !!p.s.hub["ced/notes"]?.branches.main, { cards: ["git push"], event: k => { k.hub("ced/notes").sh(`git remote add origin ${urlOf("ced/notes")}`); return "An empty repository waits for you on GitHub now."; } })
  ]
};
/**
 * on: the parts of the page to light up, by their data-tour name. The first one gets the card.
 * line: what to type. until(c): done when true, c is { s: the world, peek: the world if the typed line ran, goal: is the goal on screen }. Without it there is a Next button.
 */
export const guide = [
  { on: ["map"], title: "This is the map", text: "It shows where your work is. Work moves from left to right, and Git commands move it. We go through the places one by one." },
  { on: ["task"], title: "Your task", text: "Everything to read is in this one card: what to do, then your line, then what the line does." },
  { on: ["files"], title: "Place 1: your folder", text: "The normal files on your computer. There is one: `notes.txt`. Git does not watch it yet." },
  { on: ["shell", "files"], title: "Switch Git on", text: "Type this and press Enter. While you type, every word is explained below the line.", line: "git init", until: c => c.s.init },
  { on: ["index"], title: "Place 2: staging", text: "A waiting room. What you put here goes into the next commit. Everything else stays out." },
  { on: ["shell", "index"], title: "See it before it happens", text: "Type this, but do not press Enter yet. Watch the staging area.", line: "git add notes.txt", until: c => staged(c.s) || count(c.s) > 0 || (!!c.peek && staged(c.peek)) },
  { on: ["index", "shell"], title: "Dashed means: not real yet", text: "The map shows what your line would do. Now press Enter to make it real.", until: c => staged(c.s) || count(c.s) > 0 },
  { on: ["shell", "commits"], title: "Save a version", text: "A commit saves everything in the staging area, with a message about what you did.", line: "git commit -m \"First note\"", until: c => count(c.s) > 0 },
  { on: ["commits"], title: "Place 3: your commits", text: "Each row is one saved version. `main` is a branch: a name tag on a commit. `HEAD` means you: this is where you are." },
  { on: ["shell", "files"], title: "Change the file", text: "This adds a line to the end of the file.", line: "echo \"buy milk\" >> notes.txt", until: c => milk(c.s) },
  { on: ["files"], title: "What is different?", text: "The green line is new. It is only in your folder: not staged, not saved." },
  { on: ["switch"], title: "Where do I have to get to?", text: "Click Goal. The F3 key does the same.", until: c => c.goal },
  { on: ["map", "switch"], title: "The same map, at the end of the step", text: "Dashed parts are what this step changes. Here: one more commit. Click Now to go back.", until: c => !c.goal },
  { on: ["shell", "index", "commits"], title: "Your turn", text: "Make it look like the goal, with the same two commands as before. Stuck? Use the hint button above.", until: c => count(c.s) > 1 },
  { on: ["hub"], title: "Place 4: GitHub", text: "The same commits, on the internet, where your team can get them. This one is still empty." },
  { on: ["shell", "hub"], title: "Send it", text: "Push sends your commits up. The first time you also say where to.", line: "git push -u origin main", until: c => !!c.s.hub["ced/notes"]?.branches.main },
  { on: ["tools"], title: "When you are lost", text: "Map key explains every sign again. Commands lists what you can type. History takes you back to any moment." }
];
