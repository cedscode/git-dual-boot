/** The frames on the right. Every frame has the same tabs, and shows its view twice: you, and the goal of the step. */
import { Button, Icon } from "../components/Bits.jsx";
import { viewById, views } from "./index.js";

/** Put view id into frame n. A view that is already open somewhere else trades places. */
export const swap = (open, n, id) => { const o = [...open], j = o.indexOf(id); if (j >= 0) o[j] = o[n]; o[n] = id; return o; };
export function Frames({ open, setOpen, pinned, onPin, goal, start, mode, saving, ...at }) {
  const spare = views.find(v => !open.includes(v.id));
  return <div className={`frames n${open.length}`}>{open.map((id, n) => {
    const { View, name, shows } = viewById[id], pair = goal && shows, same = pair && !shows.some(x => goal.hit.includes(x)) && !(id === "files" && start.init !== goal.s.init);
    return <section className="frame" key={n} aria-label={name}><header><div className="tabs" role="group" aria-label={`View in frame ${n + 1}`}>{views.map(v => <button type="button" key={v.id} aria-pressed={v.id === id} onClick={() => setOpen(swap(open, n, v.id))}>{v.name}</button>)}</div>
      {n === 0 && <><Button kind="small ghost" aria-pressed={pinned} title="Use these views in every mission, instead of the ones each mission suggests" onClick={onPin}>{pinned ? "Views pinned" : "Pin views"}</Button>{open.length < 3 && spare && <Button kind="small ghost" onClick={() => setOpen([...open, spare.id])}><Icon name="plus" />Frame</Button>}</>}{open.length > 1 && <Button kind="small ghost square" aria-label={`Close ${name}`} title="Close this frame" onClick={() => setOpen(open.filter((_, i) => i !== n))}><Icon name="close" /></Button>}</header>
      <div className="fit"><div className={`pair ${pair ? "two" : ""}`}><div className={`half you ${mode}`}>{shows && <h2>{mode === "typing" ? saving ? "You, if you save" : "You, if you press Enter" : mode === "past" ? "You, earlier" : "You, now"}</h2>}<div className="pane"><View key={id} {...at} /></div></div>
        {pair && <div className="half goal"><h2>Goal of this step{same && <span>nothing changes here</span>}</h2><div className="pane"><View key={id} {...at} goal s={goal.s} prev={null} real={start} live={false} /></div></div>}</div></div></section>; })}</div>;
}
