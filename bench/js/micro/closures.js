// Closures: counters, captured loop variables, callbacks, hooks-like state.
const now = typeof performance !== "undefined" ? () => performance.now() : () => Date.now();
const say = typeof console !== "undefined" ? (s) => console.log(s) : print;
const run = (name, f) => { const t = now(); const r = f(); say(`time  ${name} ${(now() - t).toFixed(1)} ms`); say(`check ${name} ${r}`); };
run("counter", () => { const mk = () => { let n = 0; return () => ++n; }; const f = mk(), g = mk(); for (let i = 0; i < 500000; i++) { f(); if (i & 1) g(); } return f() * 10 + g(); });
run("loop capture", () => { let s = 0; for (let r = 0; r < 200; r++) { const fs = []; for (let i = 0; i < 200; i++) fs.push(() => i * r); for (const f of fs) s += f(); } return s; });
run("callbacks", () => { let s = 0; const each = (n, f) => { for (let i = 0; i < n; i++) f(i); }; each(500, (i) => each(500, (j) => { s = (s + i * j) | 0; })); return s; });
run("state cells", () => { const cells = []; let at = 0; const use = (init) => { const i = at++; if (!(i in cells)) cells[i] = init; return [cells[i], (v) => { cells[i] = v; }]; }; for (let r = 0; r < 60000; r++) { at = 0; const [a, setA] = use(1); const [b, setB] = use(2); setA(a + 1); setB((a + b) % 97); } return cells.join(); });
