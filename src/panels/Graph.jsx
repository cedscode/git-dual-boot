/** The commits as a list, newest on top, with the lines between them on the left. Labels are tags on a row, and slide when they move to another one. */
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { layout } from "./layout.js";
import { short, subject } from "../sim/core.js";

/** Where every label stands, to compare two worlds. */
export const places = L => new Map(L.map(l => [l.key, `${l.id} ${!!l.head}`]));
const tone = lane => `var(--t${lane % 6})`, STEP = 20, DOT = 21, TURN = 26;
const TITLE = { branch: "A branch", remote: "Where the branch stood on GitHub when you last looked", tag: "A tag: a name that stays on this commit", stash: "Unfinished work on the shelf, started from this commit", head: "You are on this commit, and on no branch" };

/** known: the commits that really exist. Others are drawn as planned. from: where the labels are now, to mark the ones that move. */
export function Graph({ commits, labels, def, lost, was = null, onPick, name, known = null, from = null }) {
  const L = layout(commits, labels, { def, lost }), box = useRef(null), seen = useRef(new Map()), [ys, setYs] = useState({}), rows = [...L.nodes].reverse(), byId = new Map(L.nodes.map(n => [n.id, n])), planned = id => !!known && !known.has(id), fresh = id => was && !was.has(id) ? "new" : "";
  // The rows have different heights, so the lines are drawn after the rows have found their place.
  const measure = () => { const m = {}; for (const e of box.current.querySelectorAll(".row")) m[e.dataset.id] = e.offsetTop + DOT; setYs(o => JSON.stringify(o) === JSON.stringify(m) ? o : m); };
  useLayoutEffect(() => {
    measure(); const base = box.current.getBoundingClientRect(), now = new Map(), still = box.current.closest('[data-motion="less"]');
    for (const e of box.current.querySelectorAll("[data-k]")) { const r = e.getBoundingClientRect(), a = [r.left - base.left, r.top - base.top], b = seen.current.get(e.dataset.k); now.set(e.dataset.k, a); if (b && !still && Math.hypot(a[0] - b[0], a[1] - b[1]) > 2) e.animate([{ transform: `translate(${b[0] - a[0]}px, ${b[1] - a[1]}px)` }, { transform: "none" }], { duration: 550, easing: "cubic-bezier(.3, 0, .15, 1)" }); }
    seen.current = now;
  });
  useEffect(() => { const o = new ResizeObserver(measure); o.observe(box.current); return () => o.disconnect(); }, []);
  const me = L.labels.find(l => l.head), at = me?.id;
  useEffect(() => { const e = box.current.querySelector(`[data-id="${at}"]`), b = box.current.parentElement; if (!at || !e || b.scrollHeight <= b.clientHeight) return; const r = e.getBoundingClientRect(), q = b.getBoundingClientRect(); if (r.top < q.top) b.scrollTop += r.top - q.top - 8; else if (r.bottom > q.bottom) b.scrollTop += r.bottom - q.bottom + 8; }, [at, L.cols]);
  const x = n => 14 + n.lane * STEP, y = n => ys[n.id] ?? 0;
  /** From the older commit up to the newer one. A branch turns right after it starts, a merge right before it ends. */
  const line = e => { const a = byId.get(e.from), b = byId.get(e.to), xa = x(a), xb = x(b), ya = y(a), yb = y(b), m = TURN / 2; return e.second ? `M${xa} ${ya}L${xa} ${yb + TURN}C${xa} ${yb + m} ${xb} ${yb + m} ${xb} ${yb}` : `M${xa} ${ya}C${xa} ${ya - m} ${xb} ${ya - m} ${xb} ${ya - TURN}L${xb} ${yb}`; };
  return <div className="graph" ref={box} role="group" aria-label={`${name}: ${L.cols} commits, newest first`} style={{ "--lanes": `${L.lanes * STEP + 12}px` }}>
    <svg aria-hidden="true">{L.edges.map(e => <path key={e.key} className={`rail ${planned(e.to) ? "plan" : ""} ${e.lost ? "lost" : ""} ${fresh(e.to)}`} d={line(e)} style={{ stroke: e.lost ? undefined : tone(byId.get(e.second ? e.from : e.to).lane) }} />)}
      {L.nodes.map(n => <g key={n.c.seq} className={`node ${planned(n.id) ? "plan" : ""} ${n.lost ? "lost" : ""} ${fresh(n.id)}`} style={{ color: tone(n.lane) }} transform={`translate(${x(n)} ${y(n)})`}><circle className="disc" r="8" />{n.c.parents.length > 1 && <circle className="twice" r="3.5" />}</g>)}</svg>
    {rows.map(n => { const T = L.labels.filter(l => l.id === n.id), here = me?.id === n.id;
      return <button type="button" key={n.c.seq} data-id={n.id} className={`row ${here ? "me" : ""} ${planned(n.id) ? "plan" : ""} ${n.lost ? "lost" : ""} ${fresh(n.id)}`} onClick={() => onPick?.(n.id)}>
        <span className="msg">{subject(n.c)}</span>
        {T.length > 0 && <span className="tags">{T.map(l => <span key={l.key} data-k={l.key} title={TITLE[l.kind]} className={`tag ${l.kind === "tag" ? "version" : l.kind} ${l.head ? "on" : ""} ${from && from.get(l.key) !== `${l.id} ${!!l.head}` ? "moved" : ""}`}>{l.head && l.kind === "branch" && <i>HEAD</i>}{l.name}{l.locked && " (protected)"}</span>)}</span>}
        <span className="id">{planned(n.id) ? "new" : short(n.id)}{here && <b>you are here</b>}{n.lost && <b>no branch leads here</b>}</span></button>; })}</div>;
}
