/** The guide of the tutorial: dims the page, lights up the parts it talks about, and waits until you did it. It never blocks the page. */
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { guide } from "../game/tutorial.js";
import { Button, Rich } from "./Bits.jsx";

const PAD = 6, GAP = 14;
/** Where the card fits next to the lit part without covering any lit part. */
function spot(R, w, h) {
  const W = innerWidth, H = innerHeight, r = R[0], fit = (x, y) => [Math.max(10, Math.min(x, W - w - 10)), Math.max(10, Math.min(y, H - h - 10))];
  const over = ([x, y]) => R.reduce((a, b) => a + Math.max(0, Math.min(x + w, b.x + b.w) - Math.max(x, b.x)) * Math.max(0, Math.min(y + h, b.y + b.h) - Math.max(y, b.y)), 0);
  const L = [...R.flatMap(r => [fit(r.x, r.y - h - GAP), fit(r.x + r.w + GAP, r.y), fit(r.x - w - GAP, r.y), fit(r.x, r.y + r.h + GAP)]), fit(r.x + r.w - w - 16, r.y + r.h - h - 16), fit(10, H), fit(W, H), fit(W, 10)]; return L.reduce((a, b) => over(b) < over(a) - 1 ? b : a);
}
/** c: see tutorial.js. busy: a command is still being played on the map. */
export function Tour({ c, busy, type, onEnd }) {
  const [i, setI] = useState(0), [R, setR] = useState([]), [at, setAt] = useState([10, 10]), card = useRef(null), next = useRef(null), g = guide[i], ready = g && !busy && (g.until?.(c) ?? false);
  useEffect(() => { if (ready) setI(i + 1); }, [ready, i]);
  useEffect(() => { if (!g) onEnd(); }, [g, onEnd]);
  // The parts move when the map grows, so the light follows them.
  useEffect(() => {
    if (!g) return; let id, was = ""; const find = k => document.querySelector(`[data-tour="${k}"]`); if (innerWidth <= 1000) find(g.on[0])?.scrollIntoView({ block: "start" });
    const f = () => { const L = g.on.map(find).filter(Boolean).map(e => { const b = e.getBoundingClientRect(); return { x: b.x - PAD, y: b.y - PAD, w: b.width + 2 * PAD, h: b.height + 2 * PAD }; }), k = JSON.stringify([L, innerWidth, innerHeight]); if (k !== was) { was = k; setR(L); } id = requestAnimationFrame(f); }; f(); return () => cancelAnimationFrame(id);
  }, [g]);
  useLayoutEffect(() => { const e = card.current; if (e && R.length) setAt(spot(R, e.offsetWidth, e.offsetHeight)); }, [R, i]);
  useEffect(() => { if (g && !g.until) next.current?.focus({ preventScroll: true }); else document.getElementById("line")?.focus({ preventScroll: true }); }, [i, g]);
  if (!g) return null; const hole = r => `M${r.x + 12} ${r.y}h${r.w - 24}a12 12 0 0 1 12 12v${r.h - 24}a12 12 0 0 1-12 12h${24 - r.w}a12 12 0 0 1-12-12v${24 - r.h}a12 12 0 0 1 12-12z`;
  return <div className="tour"><svg aria-hidden="true"><path className="dim-all" fillRule="evenodd" d={`M0 0H${innerWidth}V${innerHeight}H0z${R.map(hole).join("")}`} />{R.map((r, k) => <path key={k} className="ringed" d={hole(r)} />)}</svg>
    <div className="coach" ref={card} role="group" aria-label="Tutorial" style={{ left: at[0], top: at[1] }}><div aria-live="polite"><p className="count">{i + 1} of {guide.length}</p><h2>{g.title}</h2><p><Rich text={g.text} /></p>{g.line && <code className="line">{g.line}</code>}</div>
      <div className="acts">{g.until ? g.line && <Button kind="small" onClick={() => type(g.line)}>Type it for me</Button> : <button type="button" ref={next} className="btn small main" onClick={() => setI(i + 1)}>{i === guide.length - 1 ? "Finish" : "Next"}</button>}<Button kind="small ghost" onClick={onEnd}>Leave the guide</Button></div></div></div>;
}
