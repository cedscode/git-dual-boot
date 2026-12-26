# Git Visualizer

Learn Git and GitHub by typing real commands. While you type, you see what each word means and what the command would do, next to what the step asks for.

Git and GitHub are simulated in the browser. Nothing you type there touches your own repositories or your GitHub account.

## Start

```powershell
npm run dev
```

It opens at http://localhost:5180. Ctrl+C in the terminal stops it. On a fresh copy of the folder, run `npm install` once first.

## What you see

- **Under the prompt:** every word of your line, explained while you type it, and what an unfinished word could become.
- **You:** your repository. As soon as the line would work, the picture shows the result. Blue dashes mean planned, not real yet. Enter makes it real.
- **Goal of this step:** the same picture as it should look at the end. It never shows the command.
- **This step changes:** the places the goal changes. Each gets a green tick when your line changes it too. A red one is a place the goal leaves alone.
- **What has to happen:** the moves of the step in words. Missions "on your own" leave this out.
- **Playback:** after Enter, the command runs one move at a time. You can step back through everything you did.

## The views

Every frame has the same tabs, so any view fits anywhere. A view that is already open in another frame trades places.

| View | Shows |
|---|---|
| Nodes | Your commits, with branches, HEAD, tags, `origin/…`, and lost nodes. Left to right, or top to bottom |
| Files | Every file in the working tree, the staging area and the last commit. Equal letters mean equal text |
| Steps | Every command taken apart into its moves, with a lamp for each place it touched |
| GitHub | The repositories there, with pull requests and reviews. The buttons type the `gh` command for you |
| Commands | What every command and every piece of it means |

Each mission suggests two views. **Pin views** keeps yours in every mission.

## Keys

| Key | Does |
|---|---|
| Tab, Up, Down | Complete a word, walk through old lines |
| Alt+Left, Alt+Right | One move back or forward |
| Alt+1 to Alt+5 | Change the view in the first frame |
| F1 | A hint. The fourth one is the full answer |
| F2 | Open the commands |

There are 37 missions in 7 chapters, about 4 hours, and a playground without tasks. Any way that works counts: the game looks at the repository, not at which command you typed.

## Your progress

It is saved in `progress.json` in this folder, with a second copy in the browser. "Reset progress" on the home page starts again from zero.

## Folders

| Folder | What it holds |
|---|---|
| `src/sim` | The simulated Git, GitHub and shell. Every command records each of its moves |
| `src/game` | Missions, command cards, live preview and goals (`live.js`), playground, progress |
| `src/panels` | The interchangeable views |
| `src/components`, `src/views` | Terminal, editor, mission screen, home page |
| `test` | Plays every mission letter by letter, and checks every picture |

## Add or swap parts

- **A view:** write a component in `src/panels`, add a line to `src/panels/index.js` and its id to `src/panels/ids.js`. The top of `index.js` lists what a view gets.
- **A chapter:** add a file to `src/game/missions` and list it in `index.js` there. The goal picture comes from the step's own answer.
- **A playground scene:** add an entry to `src/game/playground.js`.

## Tests

```powershell
npm test
```
