# Twin Junction

Learn Git and GitHub by typing real commands, and watch what each one does: every node, label and file moves on screen, step by step.

Git and GitHub are simulated in the browser. Nothing you type there touches your own repositories or your GitHub account.

## Start

```powershell
npm run dev
```

It opens at http://localhost:5180. Ctrl+C in the terminal stops it. On a fresh copy of the folder, run `npm install` once first.

## What is in it

- **7 chapters, 37 missions**, about 4 hours: the three places, branches and merges, undoing things, GitHub, pull requests, rewriting history, real accidents.
- **A playground** with three scenes and no task.
- **Any way that works counts.** The game looks at the repository, not at which command you typed.

## The views

Every frame on the right has the same tabs, so any view fits anywhere. A view that is already open in another frame trades places.

| View | Shows |
|---|---|
| Nodes | Your commits as a track plan, with branches, HEAD, tags, `origin/…`, and lost nodes. Left to right, or top to bottom |
| Files | Every file in the working tree, the staging area and the last commit. Equal letters mean equal text |
| Steps | Every command taken apart into its moves, with a lamp for each place it touched |
| GitHub | The repositories there, with pull requests and reviews. The buttons type the `gh` command for you |
| Commands | What every command and every piece of it means |

Each mission suggests two views. **Pin views** keeps yours in every mission.

## Keys

| Key | Does |
|---|---|
| Alt+Left, Alt+Right | One move back or forward, through everything you did |
| Alt+1 to Alt+5 | Change the view in the first frame |
| F1 | A hint. The fourth one is the full answer |
| F2 | Open the commands |
| Tab, Up, Down | Complete a word, walk through old lines |

## Your progress

It is saved in `progress.json` in this folder, with a second copy in the browser. "Reset progress" on the station starts again from zero.

## Folders

| Folder | What it holds |
|---|---|
| `src/sim` | The simulated Git, GitHub and shell. Every command records each of its moves as a frame |
| `src/game` | Missions, command cards, playground, the recording, progress |
| `src/panels` | The interchangeable views |
| `src/components`, `src/views` | Terminal, editor, mission screen, station |
| `test` | Plays every mission with its own answers and checks every frame of the graph |

## Add or swap parts

- **A view:** write a component in `src/panels`, add a line to `src/panels/index.js` and its id to `src/panels/ids.js`. The top of `index.js` lists what a view gets.
- **A chapter:** add a file to `src/game/missions` and list it in `index.js` there.
- **A playground scene:** add an entry to `src/game/playground.js`.

## Tests

```powershell
npm test
```
