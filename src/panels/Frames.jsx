/** The frames on the right. Every frame has the same tabs. A view that is already open somewhere else trades places. */
import { Button } from "../components/Bits.jsx";
import { viewById, views } from "./index.js";

/** Put view id into frame n. Pure, so that keys and tabs do the same. */
export const swap = (open, n, id) => { const o = [...open], j = o.indexOf(id); if (j >= 0) o[j] = o[n]; o[n] = id; return o; };
export function Frames({ open, setOpen, pinned, onPin, ...at }) {
  const spare = views.find(v => !open.includes(v.id));
  return <div className={`frames n${open.length}`}>{open.map((id, n) => { const { View, name } = viewById[id]; return <section className="frame" key={n} aria-label={name}><header><div className="tabs" role="group" aria-label={`View in frame ${n + 1}`}>{views.map(v => <button type="button" key={v.id} aria-pressed={v.id === id} onClick={() => setOpen(swap(open, n, v.id))}>{v.name}</button>)}</div>
    {n === 0 && <><Button kind="small ghost" aria-pressed={pinned} title="Use these views in every mission, instead of the ones each mission suggests" onClick={onPin}>{pinned ? "Unpin views" : "Pin views"}</Button>{open.length < 3 && spare && <Button kind="small ghost" onClick={() => setOpen([...open, spare.id])}>Add frame</Button>}</>}{open.length > 1 && <Button kind="small ghost" aria-label={`Close ${name}`} onClick={() => setOpen(open.filter((_, i) => i !== n))}>Close</Button>}</header><div className="pane"><View key={id} {...at} /></div></section>; })}</div>;
}
