/**
 * All views, in the order of their tabs. Any view fits into any frame.
 * To add one: write a component, add a line here, and add its id to ids.js.
 * A view gets: s (the world in this frame), prev (the world one move before), track and at (the whole recording), seek(i),
 * live (false while you look at the past), act { run, type, edit }, step, solo, settings, set.
 */
import Book from "./Book.jsx";
import Files from "./Files.jsx";
import Hub from "./Hub.jsx";
import Nodes from "./Nodes.jsx";
import Steps from "./Steps.jsx";

export const views = [
  { id: "nodes", name: "Nodes", View: Nodes },
  { id: "files", name: "Files", View: Files },
  { id: "steps", name: "Steps", View: Steps },
  { id: "hub", name: "GitHub", View: Hub },
  { id: "book", name: "Commands", View: Book }
];
export const viewById = Object.fromEntries(views.map(v => [v.id, v]));
