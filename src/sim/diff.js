/** Lines, differences and the three-way merge. No state in here. */
export const lines = t => t === "" || t == null ? [] : t.replace(/\n$/, "").split("\n");
export const text = L => L.length ? L.join("\n") + "\n" : "";

/** Pairs [i, j] of equal lines, the longest common run through both. */
export function pairs(a, b) {
  const n = a.length, m = b.length, T = Array.from({ length: n + 1 }, () => new Int32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) T[i][j] = a[i] === b[j] ? T[i + 1][j + 1] + 1 : Math.max(T[i + 1][j], T[i][j + 1]);
  const out = []; let i = 0, j = 0;
  while (i < n && j < m) { if (a[i] === b[j]) out.push([i++, j++]); else if (T[i + 1][j] >= T[i][j + 1]) i++; else j++; }
  return out;
}
/** [[" ", line], ["-", line], ["+", line]] */
export function diffLines(x, y) {
  const a = lines(x), b = lines(y), out = []; let i = 0, j = 0;
  for (const [p, q] of [...pairs(a, b), [a.length, b.length]]) {
    while (i < p) out.push(["-", a[i++]]);
    while (j < q) out.push(["+", b[j++]]);
    if (i < a.length && p < a.length) { out.push([" ", a[i]]); i++; j++; }
  }
  return out;
}
/** Hunks with three lines around each change, like git prints them. */
export function hunks(x, y, around = 3) {
  const D = diffLines(x, y), hot = D.map((d, i) => d[0] !== " " ? i : -1).filter(i => i >= 0), groups = [];
  for (const i of hot) { const g = groups.at(-1); if (g && i - g[1] <= around * 2) g[1] = i; else groups.push([i, i]); }
  return groups.map(([from, to]) => {
    const s = Math.max(0, from - around), e = Math.min(D.length, to + around + 1), count = (L, c) => L.filter(d => d[0] !== c).length;
    const before = D.slice(0, s), body = D.slice(s, e), na = count(body, "+"), nb = count(body, "-"), a = count(before, "+") + (na ? 1 : 0), b = count(before, "-") + (nb ? 1 : 0);
    return { head: `@@ -${a}${na === 1 ? "" : "," + na} +${b}${nb === 1 ? "" : "," + nb} @@`, body };
  });
}
const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);

/** Merge two versions that started from the same base. Where both changed the same place, markers stay in the text. */
export function merge3(base, ours, theirs, names = ["HEAD", "theirs"]) {
  if (ours === theirs) return { text: ours, conflict: false };
  if (ours === base) return { text: theirs, conflict: false };
  if (theirs === base) return { text: ours, conflict: false };
  const o = lines(base), a = lines(ours), b = lines(theirs), ma = new Map(pairs(o, a)), mb = new Map(pairs(o, b));
  const out = []; let i = 0, x = 0, y = 0, conflict = false;
  const region = (O, A, B) => {
    if (same(A, O)) return out.push(...B);
    if (same(B, O) || same(A, B)) return out.push(...A);
    const pre = [], post = []; A = [...A]; B = [...B];
    while (A.length && B.length && A[0] === B[0]) { pre.push(A.shift()); B.shift(); }
    while (A.length && B.length && A.at(-1) === B.at(-1)) { post.unshift(A.pop()); B.pop(); }
    conflict = true; out.push(...pre, `<<<<<<< ${names[0]}`, ...A, "=======", ...B, `>>>>>>> ${names[1]}`, ...post);
  };
  for (let k = 0; k <= o.length; k++) {
    if (k < o.length && !(ma.has(k) && mb.has(k))) continue;
    const p = k < o.length ? ma.get(k) : a.length, q = k < o.length ? mb.get(k) : b.length;
    region(o.slice(i, k), a.slice(x, p), b.slice(y, q));
    if (k < o.length) out.push(o[k]);
    i = k + 1; x = p + 1; y = q + 1;
  }
  return { text: text(out), conflict };
}
