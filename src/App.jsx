/** Loads the save, and picks the screen from the address: #/m/a1 is a mission, #/p/empty a playground, #/tutorial the tutorial. */
import { useCallback, useEffect, useState } from "react";
import { byId } from "./game/missions/index.js";
import { sceneById } from "./game/playground.js";
import { tutorial } from "./game/tutorial.js";
import { useProgress } from "./game/store.js";
import { Home } from "./views/Home.jsx";
import { Mission } from "./views/Mission.jsx";

const read = () => location.hash.replace(/^#\/?/, "").split("/").filter(Boolean);
export default function App() {
  const { p, sync, update } = useProgress(), [[view, arg], setRoute] = useState(read), [sys, setSys] = useState(() => matchMedia("(prefers-reduced-motion: reduce)").matches);
  useEffect(() => { const f = () => { setRoute(read()); window.scrollTo(0, 0); }, q = matchMedia("(prefers-reduced-motion: reduce)"), g = e => setSys(e.matches); window.addEventListener("hashchange", f); q.addEventListener("change", g); return () => { window.removeEventListener("hashchange", f); q.removeEventListener("change", g); }; }, []);
  const go = useCallback(to => { location.hash = `#/${to}`; }, []), motion = p?.settings.motion, calm = motion === "less" || (motion !== "full" && sys);
  useEffect(() => { document.documentElement.dataset.motion = calm ? "less" : "full"; }, [calm]);
  if (!p) return <main className="wait">Loading…</main>;
  const set = x => update(q => ({ ...q, settings: { ...q.settings, ...x } })), m = view === "m" ? byId[arg] : view === "p" ? sceneById[arg] : view === "tutorial" ? tutorial : null;
  return m ? <Mission key={m.id} m={m} {...{ p, update, set, go, calm }} /> : <Home {...{ p, sync, update, set, go }} />;
}
