// Arrays: index loops, push and pop, map, filter, reduce, sort, splice, holes, typed arrays.
const now = typeof performance !== "undefined" ? () => performance.now() : () => Date.now();
const say = typeof console !== "undefined" ? (s) => console.log(s) : print;
const run = (name, f) => { const t = now(); const r = f(); say(`time  ${name} ${(now() - t).toFixed(1)} ms`); say(`check ${name} ${r}`); };
run("index loop", () => { const a = []; for (let i = 0; i < 200000; i++) a.push(i * 2); let s = 0; for (let k = 0; k < 5; k++) for (let i = 0; i < a.length; i++) s += a[i]; return s; });
run("map filter reduce", () => { const a = Array.from({ length: 20000 }, (_, i) => i); let s = 0; for (let k = 0; k < 10; k++) s += a.map((x) => x * k).filter((x) => x % 3 === 0).reduce((p, x) => p + x, 0); return s; });
run("sort numbers", () => { let x = 12345; const a = Array.from({ length: 50000 }, () => (x = (x * 1103515245 + 12345) & 0x7fffffff)); a.sort((p, q) => p - q); return a[0] + ":" + a[25000] + ":" + a[49999]; });
run("sort is stable", () => { const a = Array.from({ length: 5000 }, (_, i) => ({ k: i % 7, i })); a.sort((p, q) => p.k - q.k); return a.every((v, i) => i === 0 || a[i - 1].k < v.k || a[i - 1].i < v.i); });
run("splice and slice", () => { const a = []; for (let i = 0; i < 3000; i++) a.splice(i >> 1, 0, i); let s = 0; for (let i = 0; i < 3000; i += 7) s += a.slice(i, i + 5).length + a.indexOf(i); return s + a[1500]; });
run("queue", () => { const q = []; let s = 0; for (let i = 0; i < 30000; i++) { q.push(i); q.push(i + 1); s += q.shift(); } return s + q.length; });
run("holes and spread", () => { const a = [1, , 3]; a[6] = 7; let n = 0; a.forEach(() => n++); return [n, a.length, [...a].filter((x) => x === undefined).length, a.flatMap((x) => [x, x]).length].join(); });
run("typed arrays", () => { const f = new Float64Array(1000), b = new Uint8Array(1000); for (let k = 0; k < 200; k++) for (let i = 0; i < 1000; i++) { f[i] += i * 0.5; b[i] += k; } return f[999] + b[3]; });
