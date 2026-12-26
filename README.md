# Git Visualizer

Learn Git and GitHub by typing real commands. While you type, you see what each word means and what the command would do, on a map of the four places where work can be.

Git and GitHub are simulated in the browser. Nothing you type there touches your own repositories or your GitHub account.

## Start

```powershell
npm run dev
```

It opens at http://localhost:5180. Ctrl+C in the terminal stops it. On a fresh copy of the folder, run `npm install` once first.

Start with the **Tutorial** on the home page. It takes about 5 minutes and explains the screen while you use it.

## The map

Everything to read is in one card on the left: the task, your line, and what the line does. The map is on the right. Work moves from left to right, and the places never change their position.

| Place | Holds | Gets there with |
|---|---|---|
| 1 Your folder | The files you work on, with the lines you changed | editing |
| 2 Staging | What the next commit will save | `git add` |
| 3 Commits | Saved versions, newest on top, with branches, HEAD, tags and `origin/…` | `git commit` |
| 4 GitHub | The copy on the internet, with pull requests | `git push` |

- **While you type:** the map shows the result before you press Enter. Dashed means not real yet.
- **Now and Goal:** the switch shows the same map as it is, or as it should be at the end of the step.
- **Marks on a place:** "to do" when the step changes it, "changed" when something moved but the step is not finished, "done" when your line finishes it.
- **After Enter:** the command runs one move at a time. You can step back through everything you did.
- **Under the prompt:** every word of your line, explained while you type it.

"Map key", "Commands" and "History" at the top open beside the map. Click a file or a commit to see what is in it.

## Keys

| Key | Does |
|---|---|
| Tab, Up, Down | Complete a word, walk through old lines |
| F1 | A hint, in the test missions. The fourth one is the full answer. All other missions show the next command |
| F2 | Open the commands |
| F3 | Switch between Now and Goal |
| Alt+Left, Alt+Right | One move back or forward |

There are 37 missions in 7 chapters, about 4 hours, and a playground without tasks. Any way that works counts: the game looks at the repository, not at which command you typed.

## Your progress

It is saved in `progress.json` in this folder, with a second copy in the browser. "Reset progress" on the home page starts again from zero.

`npm run status` says in a few lines whether you are comfortable with Git: the first five chapters have to be known. Normal missions show the next command, so only the test missions count. A test is passed with one hint at most. If it took more, wait two days before you try again, because right after seeing the answer it proves nothing. Rewriting history and accidents are a bonus.

## Folders

| Folder | What it holds |
|---|---|
| `src/sim` | The simulated Git, GitHub and shell. Every command records each of its moves |
| `src/game` | Missions, tutorial, command cards, live preview and goals (`live.js`), playground, progress |
| `src/panels` | The map and its places, and the panel beside it |
| `src/components`, `src/views` | Terminal, editor, tutorial guide, mission screen, home page |
| `test` | Plays every mission letter by letter, and checks every picture |

## Add or swap parts

- **A place on the map:** add a `Zone` in `src/panels/Map.jsx`.
- **A card of the tutorial:** add an entry to `guide` in `src/game/tutorial.js`: what it points at, its text, and when it is done.
- **A chapter:** add a file to `src/game/missions` and list it in `index.js` there. The goal picture comes from the step's own answer.
- **A playground scene:** add an entry to `src/game/playground.js`.

## Tests

```powershell
npm test
```
