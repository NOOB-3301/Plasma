// Promises and async functions. Prints when everything has settled, so the engine must drain its job queue.
const now = typeof performance !== "undefined" ? () => performance.now() : () => Date.now();
const say = typeof console !== "undefined" ? (s) => console.log(s) : print;
const report = async (name, f) => { const t = now(); const r = await f(); say(`time  ${name} ${(now() - t).toFixed(1)} ms`); say(`check ${name} ${r}`); };
(async () => {
  await report("await loop", async () => { let s = 0; for (let i = 0; i < 100000; i++) s += await i; return s; });
  await report("async calls", async () => { const f = async (x) => x + 1; let s = 0; for (let i = 0; i < 50000; i++) s += await f(i); return s; });
  await report("then chain", () => { let p = Promise.resolve(0); for (let i = 0; i < 50000; i++) p = p.then((v) => v + i); return p; });
  await report("all", async () => (await Promise.all(Array.from({ length: 30000 }, async (_, i) => i * 2))).reduce((a, b) => a + b, 0));
  await report("order", async () => { const out = []; const a = async () => { out.push(1); await null; out.push(4); }; const p = a(); out.push(2); Promise.resolve().then(() => out.push(5)); out.push(3); await p; await null; return out.join(""); });
  await report("rejections", async () => { let n = 0; for (let i = 0; i < 20000; i++) { try { await (i % 2 ? Promise.reject(new Error("no")) : i); } catch (e) { n += e.message.length; } finally { n++; } } return n + (await Promise.allSettled([1, Promise.reject(2)])).map((x) => x.status).join(); });
  await report("async generator", async () => { async function* g(n) { for (let i = 0; i < n; i++) yield i; } let s = 0; for await (const x of g(20000)) s += x; return s; });
})();
