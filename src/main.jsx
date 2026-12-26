import { Component, StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import "./styles.css";

/** The net under every screen: a bug must not leave an empty page. */
class Net extends Component {
  state = { bug: null };
  static getDerivedStateFromError(bug) { return { bug }; }
  render() { return this.state.bug ? <main className="wait"><div><h1>The game stopped.</h1><p>{String(this.state.bug.message)}</p><p>Finished steps are saved. <a href="#/" onClick={() => setTimeout(() => location.reload())}>Reload at the station</a></p></div></main> : this.props.children; }
}
createRoot(document.getElementById("root")).render(<StrictMode><Net><App /></Net></StrictMode>);
