/** Small pieces that every screen uses. */
export const Rich = ({ text = "" }) => text.split(/(`[^`]+`)/).map((t, i) => t[0] === "`" && t.length > 2 ? <code key={i}>{t.slice(1, -1)}</code> : t);
export const Button = ({ kind = "", ...o }) => <button type="button" className={`btn ${kind}`} {...o} />;
/** Lines of a diff: [["+", "text"], …] */
export const Lines = ({ rows }) => <pre className="lines">{rows.map(([c, t], i) => <span key={i} className={c === "+" ? "add" : c === "-" ? "del" : /^(<{7}|={7}|>{7})/.test(t) ? "clash" : ""}>{c}{" "}{t || " "}</span>)}</pre>;
