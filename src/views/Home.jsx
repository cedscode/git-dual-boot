/** The home page: all missions, chapter by chapter. */
import { useState } from "react";
import { Button, Icon, Rich } from "../components/Bits.jsx";
import { chapters, missions } from "../game/missions/index.js";
import { scenes } from "../game/playground.js";
import { fresh, next } from "../game/progress.js";

export function Home({ p, update, set, go, sync }) {
  const n = next(p), done = missions.filter(m => p.done[m.id]).length, [sure, setSure] = useState(false);
  return <main className="home"><header className="mast"><div><h1>Git Visualizer</h1><p>Type real Git and GitHub commands. While you type, see what they would do, next to what the step asks for.</p></div>
    {n ? <button type="button" className="resume" onClick={() => go(`m/${n.id}`)}><small>{p.at[n.id] ? `Go on, step ${p.at[n.id] + 1}` : done ? "Next" : "Start here"}, about {n.mins} min</small><span>{n.title}</span><Icon name="go" /></button> : <p className="alldone">Every mission is done.</p>}</header>
    <section className="plan" aria-label="Missions">{chapters.map((c, i) => <div className="chapter" key={c.id}><div className="about"><header><h2>{i + 1}. {c.topic}</h2><span>{c.missions.filter(m => p.done[m.id]).length} of {c.missions.length}</span></header><p>{c.blurb}</p><span className="meter" aria-hidden="true"><i style={{ width: `${100 * c.missions.filter(m => p.done[m.id]).length / c.missions.length}%` }} /></span></div><ol>{c.missions.map(m => <li key={m.id} className={`${p.done[m.id] ? "done" : ""} ${m.id === n?.id ? "next" : ""}`}><button type="button" onClick={() => go(`m/${m.id}`)}><i aria-hidden="true">{p.done[m.id] && <Icon name="check" />}</i><span>{m.title}</span><small>{m.solo ? "on your own, " : ""}{m.mins} min{p.done[m.id] && <em className="hide">, done</em>}</small></button></li>)}</ol></div>)}
    <section className="play" aria-label="Playground"><h2>Playground</h2><p>No task. Type anything and watch.</p><div>{scenes.map(x => <button type="button" key={x.id} onClick={() => go(`p/${x.id}`)}><b>{x.title}</b><small><Rich text={x.scene} /></small></button>)}</div></section></section>
    <footer><span>{done} of {missions.length} missions done. {{ file: "Saved in progress.json.", browser: "Saved in this browser.", error: "The file could not be written, so progress is only in this browser.", loading: "" }[sync]}</span><label>Motion <select id="motion" value={p.settings.motion} onChange={e => set({ motion: e.target.value })}><option value="auto">like the system</option><option value="full">on</option><option value="less">off</option></select></label>
      {sure ? <span>Erase all progress? <Button kind="small" onClick={() => { update(() => fresh()); setSure(false); }}>Erase</Button> <Button kind="small ghost" onClick={() => setSure(false)}>Keep it</Button></span> : <Button kind="small ghost" onClick={() => setSure(true)}>Reset progress</Button>}</footer></main>;
}
