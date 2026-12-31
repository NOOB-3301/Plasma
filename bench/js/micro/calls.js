// Function calls: recursion, arguments, defaults, rest, spread, apply, bind, tail of small helpers.
const now = typeof performance !== "undefined" ? () => performance.now() : () => Date.now();
const say = typeof console !== "undefined" ? (s) => console.log(s) : print;
const run = (name, f) => { const t = now(); const r = f(); say(`time  ${name} ${(now() - t).toFixed(1)} ms`); say(`check ${name} ${r}`); };
const fib = (n) => (n < 2 ? n : fib(n - 1) + fib(n - 2));
run("fib(27)", () => fib(27));
function add(a, b = 1, ...rest) { return a + b + rest.length; }
run("defaults and rest", () => { let s = 0; for (let i = 0; i < 300000; i++) s = (s + add(i) + add(i, 2) + add(i, 2, 3, 4)) | 0; return s; });
run("spread and apply", () => { const a = [1, 2, 3, 4]; let s = 0; for (let i = 0; i < 100000; i++) s += Math.max(...a, i & 7) + add.apply(null, a); return s; });
run("bind and call", () => { const o = { k: 3, f(x) { return this.k * x; } }; const g = o.f.bind({ k: 5 }); let s = 0; for (let i = 0; i < 200000; i++) s = (s + g(i) + o.f.call({ k: 2 }, i) + o.f(i)) | 0; return s; });
function count() { return arguments.length + (arguments[1] || 0); }
run("arguments object", () => { let s = 0; for (let i = 0; i < 200000; i++) s = (s + count(i, 2, 3)) | 0; return s; });
run("exceptions", () => { let s = 0; const f = (i) => { if (i % 3 === 0) throw new RangeError("x" + i); return 1; }; for (let i = 0; i < 60000; i++) { try { s += f(i); } catch (e) { s += e.message.length; } finally { s++; } } return s; });
