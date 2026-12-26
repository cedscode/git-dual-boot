/** Small pieces that every screen uses. */
export const Rich = ({ text = "" }) => text.split(/(`[^`]+`)/).map((t, i) => t[0] === "`" && t.length > 2 ? <code key={i}>{t.slice(1, -1)}</code> : t);
export const Button = ({ kind = "", ...o }) => <button type="button" className={`btn ${kind}`} {...o} />;
const ICONS = { back: "M10 3 5 8l5 5", go: "M3 8h10M9 4l4 4-4 4", play: "M5 3v10l8-5z", pause: "M5.5 3.5v9M10.5 3.5v9", prev: "M12 3.5v9L5.5 8zM4 3.5v9", next: "M4 3.5v9L10.5 8zM12 3.5v9", close: "M4 4l8 8M12 4l-8 8", check: "M3 8.5 6.5 12 13 4.5", ring: "M8 3a5 5 0 1 0 0 10A5 5 0 0 0 8 3", plus: "M8 3v10M3 8h10" };
export const Icon = ({ name }) => <svg className="icon" viewBox="0 0 16 16" aria-hidden="true"><path d={ICONS[name]} /></svg>;
/** Lines of a diff: [["+", "text"], …] */
export const Lines = ({ rows }) => <pre className="lines">{rows.map(([c, t], i) => <span key={i} className={c === "+" ? "add" : c === "-" ? "del" : /^(<{7}|={7}|>{7})/.test(t) ? "clash" : ""}>{c}{" "}{t || " "}</span>)}</pre>;
