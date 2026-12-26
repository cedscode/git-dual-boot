/** Draws nodes, lines and labels. Everything keeps its key, so a label slides to its new node instead of jumping. */
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { layout } from "./layout.js";
import { short, subject } from "../sim/core.js";

/** Where every label stands, to compare two worlds. */
export const places = L => new Map(L.map(l => [l.key, `${l.id} ${!!l.head}`]));
const CH = 7.3, cut = (t, n) => t.length > n ? t.slice(0, n - 1).trimEnd() + "…" : t, tone = lane => `var(--t${lane % 6})`;
const write = l => (l.locked ? `${l.name} (protected)` : l.name), HEADW = 44, wide = l => write(l).length * CH + 16 + (l.head && l.kind === "branch" ? HEADW : 0);

/** known: the nodes that really exist. Others are drawn as planned. from: where the labels are now, to mark the ones that move. */
export function Graph({ commits, labels, def, lost, down = false, was = null, sel, onPick, name, known = null, from = null, flow = false }) {
  const L = layout(commits, labels, { def, lost }), box = useRef(null), byId = new Map(L.nodes.map(n => [n.id, n])), tags = new Map(); for (const l of L.labels) tags.set(l.id, [...(tags.get(l.id) ?? []), l]);
  // Across: labels stand above their node, so neighbours need room for them.
  let gap = 108; if (!down) { const row = {}; for (const n of L.nodes) { const w = Math.max(0, ...(tags.get(n.id) ?? []).map(wide)), p = row[n.lane]; if (w) { if (p) gap = Math.max(gap, ((p.w + w) / 2 + 10) / (n.col - p.col)); row[n.lane] = { col: n.col, w }; } } }
  const edge = Math.max(56, ...L.labels.map(l => wide(l) / 2 + 12)), ys = []; let y = 14; for (const h of L.high) { y += h * 25 + 26; ys.push(y); y += 50; }
  const right = 26 + L.lanes * 30, pos = n => down ? [26 + n.lane * 30, 30 + (L.cols - 1 - n.col) * 46] : [edge + n.col * gap, ys[n.lane]];
  const W = down ? right + Math.max(280, ...L.nodes.map(n => (tags.get(n.id) ?? []).reduce((a, l) => a + wide(l) + 6, 0) + subject(n.c).length * 7.2 + 90)) : edge * 2 + (L.cols - 1) * gap, H = down ? L.cols * 46 + 14 : y;
  // A small graph grows into its frame, and one that is a little too big shrinks. Only a much bigger one scrolls.
  const [room, setRoom] = useState([0, 0]); useLayoutEffect(() => { const b = box.current, f = () => setRoom([b.offsetWidth, b.offsetHeight]), o = new ResizeObserver(f); f(); o.observe(b); return () => o.disconnect(); }, []);
  const k = down || !room[0] ? 1 : Math.min(flow ? 1 : 1.35, Math.max(.66, Math.min((room[0] - 2) / W, flow ? 1 : (room[1] - 2) / H)));
  const line = e => { const a = byId.get(e.from), b = byId.get(e.to), [x1, y1] = pos(a), [x2, y2] = pos(b); if (down) { const g = 40; return e.second ? `M${x1} ${y1}L${x1} ${y2 + g}C${x1} ${y2 + g / 2} ${x2} ${y2 + g / 2} ${x2} ${y2}` : `M${x1} ${y1}C${x1} ${y1 - g / 2} ${x2} ${y1 - g / 2} ${x2} ${y1 - g}L${x2} ${y2}`; } const g = Math.min(74, gap), m = g / 2; return e.second ? `M${x1} ${y1}L${x2 - g} ${y1}C${x2 - m} ${y1} ${x2 - m} ${y2} ${x2} ${y2}` : `M${x1} ${y1}C${x1 + m} ${y1} ${x1 + m} ${y2} ${x1 + g} ${y2}L${x2} ${y2}`; };
  const focus = L.labels.find(l => l.head) ?? L.labels.find(l => l.name === def) ?? L.labels[0], fid = focus?.id, look = fid ? pos(byId.get(fid)) : [0, 0];
  useEffect(() => { const b = box.current; if (!b) return; b.scrollTo({ left: down ? 0 : look[0] * k - b.clientWidth * .75, top: look[1] * k - b.clientHeight / 2 }); }, [look[0], look[1], down, k, room[0], room[1]]);
  const place = l => { const [x, yy] = pos(byId.get(l.id)); if (!down) return [x - wide(l) / 2, yy - 26 - (l.i + 1) * 25 + 2]; let o = right + 6; for (const k of tags.get(l.id)) { if (k === l) break; o += wide(k) + 6; } return [o, yy - 11]; };
  return <div className="graph" ref={box} tabIndex={0} role="group" aria-label={`${name}: ${L.cols} nodes`}><svg width={W * k} height={H * k} viewBox={`0 0 ${W} ${H}`}>
    {L.edges.map(e => <path key={e.key} className={`rail ${known && !known.has(e.to) ? "plan" : ""} ${e.lost ? "lost" : ""} ${was && !was.has(e.to) ? "new" : ""}`} d={line(e)} style={{ d: `path("${line(e)}")`, stroke: e.lost ? undefined : tone(byId.get(e.second ? e.from : e.to).lane) }} />)}
    {!down && L.labels.filter(l => l.i === 0).map(l => { const [x, yy] = pos(byId.get(l.id)); return <line key={l.id} className="pole" x1={x} x2={x} y1={yy - 26} y2={yy - 14} />; })}
    {L.nodes.map(n => { const [x, yy] = pos(n), on = sel === n.id, after = (tags.get(n.id) ?? []).reduce((a, l) => a + wide(l) + 6, right + 6), pick = () => onPick?.(on ? null : n.id);
      return <g key={n.c.seq} className={`node ${known && !known.has(n.id) ? "plan" : ""} ${n.lost ? "lost" : ""} ${on ? "sel" : ""} ${was && !was.has(n.id) ? "new" : ""}`} style={{ transform: `translate(${x}px, ${yy}px)`, color: tone(n.lane) }} role="button" tabIndex={0} aria-pressed={on} aria-label={`Node ${short(n.id)}, ${subject(n.c)}${n.lost ? ", no label reaches it" : ""}`} onClick={pick} onKeyDown={e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(); } }}>
        <title>{subject(n.c)}</title>{focus?.head && fid === n.id && <circle className="here" r="19" />}<circle className="disc" r="13" />{n.c.parents.length > 1 && <circle className="twice" r="6" />}
        {down ? <text className="msg" x={after - x} y="5"><tspan className="id">{known && !known.has(n.id) ? "new" : short(n.id)}</tspan>{"  "}{subject(n.c)}</text> : <><text className="id" y="33" textAnchor="middle">{known && !known.has(n.id) ? "new" : short(n.id)}</text><text className="msg" y="48" textAnchor="middle">{cut(subject(n.c), Math.floor(gap / 6.7))}</text></>}</g>; })}
    {L.labels.map(l => { const [x, yy] = place(l), w = wide(l), cap = l.head && l.kind === "branch" ? HEADW : 0; return <g key={l.key} className={`plate ${from && from.get(l.key) !== `${l.id} ${!!l.head}` ? "moved" : ""} ${l.kind} ${l.head ? "head-on" : ""}`} style={{ transform: `translate(${x}px, ${yy}px)` }}>
      <rect className="back" width={w} height="22" />{cap > 0 && <><rect className="cap" width={cap} height="22" /><text className="captext" x="7" y="15.5">HEAD</text></>}<text x={cap + 8} y="15.5">{write(l)}</text></g>; })}
  </svg></div>;
}
