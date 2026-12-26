/** The station: a line plan with one track per chapter. */
import { useState } from "react";
import { Button } from "../components/Bits.jsx";
import { chapters, missions } from "../game/missions/index.js";
import { scenes } from "../game/playground.js";
import { fresh, next } from "../game/progress.js";

export function Home({ p, update, set, go, sync }) {
  const n = next(p), done = missions.filter(m => p.done[m.id]).length, [sure, setSure] = useState(false);
  return <main className="home"><header className="mast"><div><h1>Twin Junction</h1><p>Learn Git and GitHub by typing real commands, and watch every node, label and file move.</p></div>
    {n ? <Button kind="main big" onClick={() => go(`m/${n.id}`)}><small>{p.at[n.id] ? `Go on, step ${p.at[n.id] + 1}` : done ? "Next stop" : "Start here"}, about {n.mins} min</small>{n.title}</Button> : <p className="alldone">Every mission is done.</p>}</header>
    <section className="plan" aria-label="Missions">{chapters.map((c, i) => <div className="track" key={c.id} style={{ "--c": `var(--t${i % 6})` }}><div className="about"><h2>{c.topic}</h2><p>{c.blurb}</p></div><ol>{c.missions.map(m => <li key={m.id} className={`${p.done[m.id] ? "done" : ""} ${m.id === n?.id ? "next" : ""}`}><button type="button" onClick={() => go(`m/${m.id}`)}><i aria-hidden="true" /><span>{m.title}</span><small>{p.done[m.id] ? "done" : `${m.mins} min`}{m.solo ? ", on your own" : ""}</small></button></li>)}</ol></div>)}</section>
    <section className="play"><h2>Playground</h2><p>No task. Try anything and watch what it does.</p><div>{scenes.map(x => <Button key={x.id} onClick={() => go(`p/${x.id}`)}>{x.title}</Button>)}</div></section>
    <footer><span>{done} of {missions.length} missions done. {{ file: "Saved in progress.json.", browser: "Saved in this browser.", error: "The file could not be written, so progress is only in this browser.", loading: "" }[sync]}</span><label>Motion <select id="motion" value={p.settings.motion} onChange={e => set({ motion: e.target.value })}><option value="auto">like the system</option><option value="full">on</option><option value="less">off</option></select></label>
      {sure ? <span>Erase all progress? <Button kind="small" onClick={() => { update(() => fresh()); setSure(false); }}>Erase</Button> <Button kind="small ghost" onClick={() => setSure(false)}>Keep it</Button></span> : <Button kind="small ghost" onClick={() => setSure(true)}>Reset progress</Button>}</footer></main>;
}
