// Map, Set, WeakMap and symbols as keys.
const now = typeof performance !== "undefined" ? () => performance.now() : () => Date.now();
const say = typeof console !== "undefined" ? (s) => console.log(s) : print;
const run = (name, f) => { const t = now(); const r = f(); say(`time  ${name} ${(now() - t).toFixed(1)} ms`); say(`check ${name} ${r}`); };
run("number keys", () => { const m = new Map(); for (let i = 0; i < 100000; i++) m.set(i * 7, i); let s = 0; for (let i = 0; i < 100000; i++) s += m.get(i * 7); return s + m.size; });
run("string keys", () => { const m = new Map(); for (let i = 0; i < 60000; i++) { const k = "k" + (i % 3000); m.set(k, (m.get(k) || 0) + 1); } let s = 0; for (const [k, v] of m) s += k.length * v; return s; });
run("object keys", () => { const os = Array.from({ length: 5000 }, (_, i) => ({ i })); const w = new WeakMap(), m = new Map(); for (const o of os) { w.set(o, o.i); m.set(o, o.i * 2); } let s = 0; for (let k = 0; k < 10; k++) for (const o of os) s += w.get(o) + m.get(o); return s; });
run("set algebra", () => { const a = new Set(), b = new Set(); for (let i = 0; i < 40000; i++) { a.add(i * 2); b.add(i * 3); } let n = 0; for (const x of a) if (b.has(x)) n++; for (const x of [...a]) if (x % 4 === 0) a.delete(x); return n + ":" + a.size; });
run("order after delete", () => { const m = new Map([["a", 1], ["b", 2], ["c", 3]]); m.delete("a"); m.set("a", 4); const seen = []; for (const [k] of m) { seen.push(k); if (k === "b") m.set("d", 5); } return seen.join("") + [NaN, 0].map((k) => new Map([[NaN, "n"], [-0, "z"]]).get(k)).join(""); });
