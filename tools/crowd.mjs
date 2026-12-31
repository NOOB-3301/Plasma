// Many isolated browsers at work in the test shop at once: each signs in, searches, opens an order and checks it.
//   node tools/crowd.mjs [--count 1000] [--processes 8] [--at-once 64] [--open 300] [--program dist/...] [--hold 0]
// `--at-once` work side by side; those that are done stay open, until more than `--open` are: then the oldest closes.
// Needs `npm ci && npm run build` in testapp/shop. Exit code 1 when any of them saw something wrong.
import { spawn, execFileSync } from "node:child_process";
import { createServer } from "node:net";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const root = join(import.meta.dirname, ".."), arg = (n, or) => { const i = process.argv.indexOf(`--${n}`); return i < 0 ? or : process.argv[i + 1]; };
const count = +arg("count", 1000), procs = +arg("processes", 8), width = +arg("at-once", 64), most = +arg("open", 300), hold = +arg("hold", 0);
const program = arg("program", join(root, `dist/plasma-${process.platform === "darwin" ? "darwin-arm64" : "linux-x64"}`));
const port = 4391, home = `http://127.0.0.1:${port}`, dir = mkdtempSync(join(tmpdir(), "crowd-"));
for (const s of ["SIGINT", "SIGTERM"]) process.on(s, () => { for (const k of kids) k.kill(); rmSync(dir, { recursive: true, force: true }); process.exit(130); });
const shop = spawn("node", [join(root, "testapp/shop/server.mjs"), "--port", String(port)], { stdio: "ignore" }), kids = [shop];

async function start(n) {
  const path = join(dir, String(n)), server = createServer();
  await new Promise((r) => server.listen(path, r));
  const joined = new Promise((r) => server.once("connection", r));
  const kid = spawn(program, ["serve", "--connect", path], { stdio: ["ignore", "ignore", "inherit"] });
  kids.push(kid);
  const s = await Promise.race([joined, new Promise((_, no) => { kid.once("error", no); kid.once("exit", (c) => no(new Error(`${program} ended (${c})`))); })]);
  server.close();
  const waiting = new Map(); let id = 0, rest = "";
  s.setEncoding("utf8").on("data", (d) => { const l = (rest + d).split("\n"); rest = l.pop(); for (const x of l) { const m = JSON.parse(x), w = waiting.get(m.id); if (w) { waiting.delete(m.id); m.error ? w[1](Object.assign(new Error(m.error.message), { code: m.error.code })) : w[0](m.ok); } } });
  s.on("error", () => {}).on("close", () => { for (const w of waiting.values()) w[1](new Error("the browser ended")); });
  return (m, body = {}) => new Promise((yes, no) => { waiting.set(++id, [yes, no]); s.write(JSON.stringify({ id, m, t: 60000, ...body }) + "\n"); });
}
const by = (kind, value) => ({ kind: "query", query: { kind, value: { kind: "string", value, exact: true } } });
const nap = () => new Promise((r) => setTimeout(r, 25));
// Finds one element and acts on it. A page may replace it in between; then look again.
async function act(ask, ctx, expr, action) {
  for (const end = Date.now() + 30000; Date.now() < end; await nap()) {
    const [at] = await ask("locate", { ctx, expr });
    if (at) try { return await ask("act", { ctx, ref: at.ref.id, action }); } catch (e) { if (e.code !== "NODE_STALE") throw e; }
  }
  throw new Error(`never saw ${JSON.stringify(expr.query.value.value)}`);
}
async function work(ask, k) {
  const ctx = await ask("open", { width: 1280, height: 800 }), order = String(1001 + (k % 57));
  await ask("navigate", { ctx, url: `${home}/api/test/start?as=ada&next=/orders`, wait: "load" });
  await act(ask, ctx, by("label", "Search orders"), { kind: "fill", value: order });
  await act(ask, ctx, by("text", `#${order}`), { kind: "tap" });
  const end = Date.now() + 30000;
  while (true) { const s = await ask("eval", { ctx, code: "location.pathname + ' ' + (document.querySelector('h1')?.textContent ?? '')" }); if (s === `/orders/${order} Order ${order}`) return ctx; if (Date.now() > end) throw new Error(`order ${order}: ended at ${JSON.stringify(s)}`); await nap(); }
}
let bad = 0, full = false;
try {
  for (let i = 0; ; i++) { try { await fetch(`${home}/api/health`); break; } catch { if (i > 50) throw new Error("the shop did not start"); await new Promise((r) => setTimeout(r, 100)); } }
  const asks = await Promise.all(Array.from({ length: procs }, (_, n) => start(n))), t = performance.now(), why = new Map();
  let next = 0, good = 0; const done = [];
  // A Mac short of memory starts to swap and everything on it stalls: stop opening before that.
  const guard = process.platform === "darwin" ? setInterval(() => { if (+execFileSync("sysctl", ["-n", "kern.memorystatus_level"]) < 12) full = true; }, 250) : undefined;
  await Promise.all(Array.from({ length: width }, async () => { while (next < count && !full) { const k = next++; try { const ask = asks[k % procs], ctx = await work(ask, k); good++; done.push([ask, ctx]); if (done.length + width > most) { const [a, c] = done.shift(); await a("close", { ctx: c }); } } catch (e) { bad++; why.set(e.message, (why.get(e.message) ?? 0) + 1); } if ((good + bad) % 100 === 0) console.log(`${good + bad} done, ${bad} wrong, ${((performance.now() - t) / 1000).toFixed(1)} s`); } }));
  clearInterval(guard);
  if (full) console.log(`stopped opening at ${good + bad}: less than 12% of memory is free`);
  console.log(`${good} of ${count} browsers did their work in ${((performance.now() - t) / 1000).toFixed(1)} s; ${done.length} are still open`);
  for (const [w, n] of why) console.log(`${n} x ${w}`);
  await new Promise((r) => setTimeout(r, hold * 1000));
} finally { for (const k of kids) k.kill(); rmSync(dir, { recursive: true, force: true }); }
process.exit(bad || full ? 1 : 0);
