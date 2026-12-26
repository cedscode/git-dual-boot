/** Keeps progress in progress.json (through the dev server) and a copy in the browser. */
import { useCallback, useEffect, useRef, useState } from "react";
import { fresh, merge, normalize } from "./progress.js";

const KEY = "dual-boot-progress", local = () => { try { return JSON.parse(localStorage.getItem(KEY) ?? "null"); } catch { return null; } };
export function useProgress() {
  const [p, setP] = useState(null), [sync, setSync] = useState("loading"), cur = useRef(null), mode = useRef("loading"), timer = useRef(0);
  const put = useCallback(async (keepalive = false) => { clearTimeout(timer.current); timer.current = 0; if (mode.current === "browser") return; try { const r = await fetch("/api/progress", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(cur.current, null, 1), keepalive }); if (!r.ok) throw new Error(r.status); mode.current = "file"; setSync("file"); } catch { mode.current = "error"; setSync("error"); } }, []);
  const update = useCallback(f => { const next = { ...f(cur.current), saved: Date.now() }; cur.current = next; setP(next); try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* full or blocked: the file still has it */ } clearTimeout(timer.current); timer.current = setTimeout(put, 400); }, [put]);
  useEffect(() => {
    let live = true; (async () => {
      let file = null, m = "browser"; try { const r = await fetch("/api/progress"); if (r.status === 204) m = "file"; else if (r.ok && (r.headers.get("content-type") ?? "").includes("json")) { file = await r.json(); m = "file"; } } catch { /* no server */ }
      if (!live) return; mode.current = m; setSync(m); const mine = local(); cur.current = file && mine ? merge(file, mine) : normalize(file ?? mine ?? fresh()); setP(cur.current);
    })(); const flush = () => { if (timer.current) put(true); }; window.addEventListener("pagehide", flush); return () => { live = false; window.removeEventListener("pagehide", flush); };
  }, [put]);
  return { p, sync, update };
}
