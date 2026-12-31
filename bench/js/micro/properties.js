// Property reads and writes: same shape, several shapes, added and deleted keys, getters, prototype chain, enumeration.
const now = typeof performance !== "undefined" ? () => performance.now() : () => Date.now();
const say = typeof console !== "undefined" ? (s) => console.log(s) : print;
const run = (name, f) => { const t = now(); const r = f(); say(`time  ${name} ${(now() - t).toFixed(1)} ms`); say(`check ${name} ${r}`); };
run("same shape", () => { const o = { a: 1, b: 2, c: 3 }; for (let i = 0; i < 1000000; i++) { o.a = (o.b + o.c + i) | 0; o.b = o.a & 1023; } return o.a + o.b; });
run("four shapes", () => { const os = [{ v: 1 }, { a: 0, v: 2 }, { b: 0, c: 0, v: 3 }, { d: 0, v: 4, e: 0 }]; let s = 0; for (let i = 0; i < 800000; i++) s += os[i & 3].v; return s; });
run("build objects", () => { let last; let s = 0; for (let i = 0; i < 200000; i++) { last = { id: i, name: "n", next: null, on: true }; s += last.id & 3; } return s + last.id; });
run("spread and destructure", () => { let p = { a: 1, b: 2, c: 3 }; for (let i = 0; i < 100000; i++) { const { a, ...rest } = p; p = { ...rest, a: a + 1 }; } return JSON.stringify(p); });
run("computed keys", () => { const o = {}; for (let i = 0; i < 50000; i++) o["k" + (i % 5000)] = i; let s = 0; for (const k in o) s += o[k]; for (let i = 0; i < 5000; i += 2) delete o["k" + i]; return s + Object.keys(o).length; });
run("getters and chain", () => { const base = { get twice() { return this.n * 2; } }; const o = Object.create(Object.create(base)); o.n = 4; let s = 0; for (let i = 0; i < 300000; i++) s += o.twice; return s; });
run("entries", () => { const o = { x: 1, y: 2, z: 3 }; let s = 0; for (let i = 0; i < 50000; i++) for (const [k, v] of Object.entries(o)) s += v + k.length; return s; });
