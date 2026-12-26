/** View "book": every command, what its pieces mean, and what to watch out for. */
import { useState } from "react";
import { Button, Rich } from "../components/Bits.jsx";
import { GROUPS, cards } from "../game/cards.js";

export const Card = ({ c, act }) => <article className="card"><header><h3>{c.id}</h3>{act && c.id !== "conflict" && c.id !== "HEAD~1" && c.id[0] !== "." && <Button kind="small" onClick={() => act.type(c.id === "echo >>" ? "echo" : c.id)}>Type it</Button>}</header><p><Rich text={c.says} /></p><dl>{c.parts.map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl>{c.care && <p className="care">{c.care}</p>}</article>;
export default function Book({ act, step, solo }) {
  const [q, setQ] = useState(""), W = q.toLowerCase().split(/\s+/).filter(Boolean), hit = c => { const t = `${c.id} ${c.says} ${c.parts.flat().join(" ")} ${c.care}`.toLowerCase(); return W.every(w => t.includes(w)); }, now = !solo && !q && step ? cards.filter(c => step.cards.includes(c.id)) : [], rest = cards.filter(c => hit(c) && !now.includes(c));
  return <div className="book"><input id="find" type="search" placeholder="Search: undo, label, push…" aria-label="Search commands" value={q} onChange={e => setQ(e.target.value)} />
    {now.length > 0 && <section><h2>For this step</h2>{now.map(c => <Card key={c.id} c={c} act={act} />)}</section>}{GROUPS.map(g => [g, rest.filter(c => c.group === g)]).filter(([, L]) => L.length).map(([g, L]) => <section key={g}><h2>{g}</h2>{L.map(c => <Card key={c.id} c={c} act={act} />)}</section>)}{!rest.length && <p className="dim pad">No command matches. Try one word.</p>}</div>;
}
