/**
 * All views, in the order of their tabs. Any view fits into any frame.
 * A view with "shows" can be drawn twice, as You and as Goal. It lists the places it draws (see PLACES in track.js).
 * To add one: write a component, add a line here, and add its id to ids.js.
 * A view gets: s (the world in this frame), prev (the world one move before), track and at (the whole recording), seek(i),
 * real (the world as it is now, when s is only a preview or a goal; null otherwise), goal (true in the goal picture),
 * live (false when s is not the present), act { run, type, edit }, step, solo, settings, set.
 */
import Book from "./Book.jsx";
import Files from "./Files.jsx";
import Hub from "./Hub.jsx";
import Nodes from "./Nodes.jsx";
import Steps from "./Steps.jsx";

export const views = [
  { id: "nodes", name: "Nodes", View: Nodes, shows: ["nodes", "labels"] },
  { id: "files", name: "Files", View: Files, shows: ["files", "index"] },
  { id: "steps", name: "Steps", View: Steps },
  { id: "hub", name: "GitHub", View: Hub, shows: ["hub"] },
  { id: "book", name: "Commands", View: Book }
];
export const viewById = Object.fromEntries(views.map(v => [v.id, v]));
