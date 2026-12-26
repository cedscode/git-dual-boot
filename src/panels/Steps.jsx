/** View "steps": every command, taken apart into its moves, and which places each move touched. */
import { useEffect, useRef } from "react";
import { PLACES } from "../game/track.js";

export default function Steps({ track, at, seek }) {
  const on = useRef(null), groups = []; track.frames.forEach((f, i) => { if (groups.at(-1)?.id !== f.group) groups.push({ id: f.group, line: f.line, code: f.code, L: [] }); groups.at(-1).L.push([f, i]); });
  useEffect(() => { const e = on.current, b = e?.closest(".moves"); if (b) b.scrollTop += e.getBoundingClientRect().bottom - b.getBoundingClientRect().bottom + 24 > 0 ? e.getBoundingClientRect().bottom - b.getBoundingClientRect().bottom + 24 : Math.min(0, e.getBoundingClientRect().top - b.getBoundingClientRect().top - 60); }, [at]);
  return <div className="moves"><div className="lamps head" aria-hidden="true"><span />{PLACES.map(([k, n]) => <b key={k}>{n}</b>)}</div>
    {groups.map(g => <section key={g.id}>{g.line && <h3 className={g.code ? "bad" : ""}>{g.line}</h3>}{g.L.map(([f, i]) => <button type="button" key={i} ref={i === at ? on : null} className={`lamps ${i === at ? "on" : ""} ${i > at ? "later" : ""}`} aria-current={i === at ? "step" : undefined} onClick={() => seek(i)}><span>{f.text}</span>{PLACES.map(([k, n]) => <i key={k} className={f.hit.includes(k) ? "lit" : ""}>{f.hit.includes(k) && <em className="hide">{n} changed</em>}</i>)}</button>)}</section>)}</div>;
}
