// Runs web-platform-tests in Plasma: script tests (testharness), picture tests (reftest) and crash tests.
//   node bench/conformance/wpt.mjs --wpt <checkout> --manifest <MANIFEST.json> --work <folder> [--only dir,dir] [--kinds testharness,reftest,crashtest]
//     [--every n] [--processes 4] [--pages 10] [--max-one 1500] [--max-all 6000]
// Starts WPT's own server on *.wpt.localhost, so nothing is added to /etc/hosts. One line of JSON per test goes to <work>/results.jsonl;
// a run that was stopped goes on where it was. Every test gets a browser context of its own, and many are open at once. A test that was open
// when a process ended, hung or grew past --max-one MB runs again alone: only what it does alone counts against it.
import { execFile, execFileSync, spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { appendFileSync, existsSync, mkdirSync, mkdtempSync, openSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { inflateSync } from "node:zlib";

const arg = (name, or) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? or : process.argv[i + 1]; };
const wpt = resolve(arg("wpt")), work = resolve(arg("work")), manifest = resolve(arg("manifest"));
const only = arg("only")?.split(","), kinds = arg("kinds", "testharness,reftest,crashtest").split(","), every = +arg("every", 1);
const procs = +arg("processes", 4), pages = +arg("pages", 10), maxOne = +arg("max-one", 1500), maxAll = +arg("max-all", 6000);
const program = process.env.PLASMA_PATH ?? join(import.meta.dirname, "../../dist", process.platform === "darwin" ? "plasma-darwin-arm64" : "plasma-linux-x64");
const nap = (ms) => new Promise((r) => setTimeout(r, ms));
mkdirSync(work, { recursive: true });

// ---- The tests

function* entries(node, path = "") { for (const [k, v] of Object.entries(node)) if (Array.isArray(v)) for (const e of v.slice(1)) yield [`${path}/${k}`, e]; else yield* entries(v, `${path}/${k}`); }
const tests = [];
for (const kind of kinds) for (const [path, e] of entries(JSON.parse(readFileSync(manifest, "utf8")).items[kind])) {
  const url = e[0] ? (e[0].startsWith("/") ? e[0] : `/${e[0]}`) : path, more = e.at(-1) ?? {};
  if (more.jsshell || (only && !only.some((o) => url.startsWith(`/${o}`)))) continue;
  tests.push({ kind, url, long: more.timeout === "long", refs: kind === "reftest" ? e[1] : undefined, fuzzy: more.fuzzy, size: more.viewport_size });
}
// Tests with the same reference stay together; the rest is as the manifest has it.
const picked = tests.filter((_, i) => i % every === 0);
const out = join(work, "results.jsonl");
const done = new Set(existsSync(out) ? readFileSync(out, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l).test) : []);
const queue = picked.filter((t) => !done.has(t.url)), alone = [];
const total = queue.length;
let finished = 0;
const tally = {};
function record(t, result) {
  // WPT's server is gone: that says nothing about the browser. What is done is kept, and the same command goes on from here.
  if (/ERR_CONNECTION_FAILED: \S*wpt\.localhost:(8000|8443)/.test(result.message)) { console.error(`WPT's server stopped answering at ${t.url}, see ${join(work, "server.log")}; run the same command again`); end(); process.exit(1); }
  appendFileSync(out, JSON.stringify({ test: t.url, kind: t.kind, ...result }) + "\n");
  finished++; tally[result.status] = (tally[result.status] ?? 0) + 1;
}
const address = (url) => {
  const name = url.split(/[?#]/)[0].split("/").pop(), flags = name.split(".").slice(1), sub = flags.includes("www") ? "www." : "";
  return flags.includes("h2") ? `https://${sub}wpt.localhost:9000${url}` : flags.includes("https") || flags.includes("serviceworker") ? `https://${sub}wpt.localhost:8443${url}` : `http://${sub}wpt.localhost:8000${url}`;
};

// ---- WPT's server

if (await fetch("http://127.0.0.1:8000/").then(() => true, () => false)) { console.error("something else answers on port 8000: stop it first"); process.exit(1); }
execFileSync("sh", [join(import.meta.dirname, "certs.sh"), join(work, "ca")], { stdio: "ignore" });
const ca = join(work, "ca");
writeFileSync(join(work, "config.json"), JSON.stringify({
  browser_host: "wpt.localhost", alternate_hosts: { alt: "not-wpt.localhost" }, server_host: "127.0.0.1", check_subdomains: false,
  ports: { http: [8000, 8001], "http-local": [8002], "http-public": [8003], https: [8443, 8444], "https-local": [8445], "https-public": [8446], ws: [8666], wss: [8667], h2: [9000] },
  ssl: { type: "pregenerated", pregenerated: { host_key_path: join(ca, "host.key"), host_cert_path: join(ca, "host.pem"), ca_cert_path: join(ca, "cacert.pem") } },
}));
// The file WPT leaves to whoever runs it: how results get out.
writeFileSync(join(wpt, "resources/testharnessreport.js"), `setup({ output: false });
add_completion_callback((tests, status) => { window.__plasma = JSON.stringify({ s: status.status, m: status.message, t: tests.map((t) => [t.name, t.status]) }); window.__told?.(window.__plasma); });
`);
const log = openSync(join(work, "server.log"), "a");
const server = spawn("python3", ["wpt", "serve", "--config", join(work, "config.json")], { cwd: wpt, stdio: ["ignore", log, log], detached: true });
const stopServer = () => { try { process.kill(-server.pid, "SIGTERM"); } catch {} };
for (let i = 0; ; i++) {
  try { if ((await fetch("http://127.0.0.1:8000/resources/testharness.js", { headers: { host: "wpt.localhost:8000" } })).ok) break; } catch {}
  if (i > 60) { stopServer(); throw new Error("WPT's server did not start: run `python3 wpt serve` in the checkout to see why"); }
  await nap(500);
}

// ---- Plasma

const running = new Set();
class Program {
  static async start() {
    const p = new Program(), dir = mkdtempSync(join(tmpdir(), "wpt-")), listener = createServer();
    await new Promise((r) => listener.listen(join(dir, "s"), r));
    const socket = new Promise((r) => listener.once("connection", r));
    p.kid = spawn(program, ["serve", "--connect", join(dir, "s")], { stdio: "ignore", env: { ...process.env, SSL_CERT_FILE: join(ca, "cacert.pem") } });
    p.waiting = new Map(); p.last = 0; p.heard = Date.now(); p.open = new Set();
    p.gone = new Promise((r) => p.kid.once("exit", (code, by) => { p.ended = by ?? code; running.delete(p); for (const w of p.waiting.values()) w({ error: { code: "GONE" } }); p.waiting.clear(); rmSync(dir, { recursive: true, force: true }); r(); }));
    running.add(p);
    p.socket = await socket; listener.close();
    let rest = "";
    p.socket.on("error", () => {}).setEncoding("utf8").on("data", (d) => {
      p.heard = Date.now();
      const lines = (rest + d).split("\n"); rest = lines.pop();
      for (const l of lines) { const m = JSON.parse(l); if (m.event) continue; p.waiting.get(m.id)?.(m); p.waiting.delete(m.id); }
    });
    return p;
  }
  ask(m, params = {}) {
    if (this.ended !== undefined) return Promise.resolve({ error: { code: "GONE" } });
    const id = ++this.last;
    return new Promise((r) => { this.waiting.set(id, r); this.socket.write(JSON.stringify({ id, m, ...params }) + "\n"); });
  }
  // A program that doesn't answer the simplest question is stuck in one page.
  async watch() {
    while (this.ended === undefined) {
      const said = await Promise.race([this.ask("ping"), nap(20_000)]);
      if (!said && this.ended === undefined) { this.why = "TIMEOUT"; this.kid.kill("SIGKILL"); return; }
      await nap(1000);
    }
  }
}

// On a Mac `top` counts compressed memory, which `ps` leaves out.
let most = 0;
function weigh(rows) {
  let all = 0; const mine = [];
  for (const p of running) { const mb = rows.get(p.kid.pid) ?? 0; all += mb; mine.push([mb, p]); if (mb > maxOne) { p.why ??= "MEMORY"; p.kid.kill("SIGKILL"); } }
  most = Math.max(most, all);
  if (all > maxAll) { const [, p] = mine.sort((a, b) => b[0] - a[0])[0]; p.why ??= "MEMORY"; p.kid.kill("SIGKILL"); }
}
let scale;
if (process.platform === "darwin") {
  scale = spawn("top", ["-l", "0", "-s", "1", "-o", "mem", "-n", "60", "-stats", "pid,mem"], { stdio: ["ignore", "pipe", "ignore"] });
  let rest = "", rows = new Map();
  scale.stdout.setEncoding("utf8").on("data", (d) => {
    const lines = (rest + d).split("\n"); rest = lines.pop();
    for (const l of lines) { if (l.startsWith("Processes:")) { weigh(rows); rows = new Map(); } const m = l.match(/^(\d+)\S*\s+(\d+)([BKMG])/); if (m) rows.set(+m[1], m[2] * { B: 0, K: 1 / 1024, M: 1, G: 1024 }[m[3]]); }
  });
} else setInterval(() => { const rows = new Map(); for (const p of running) try { rows.set(p.kid.pid, +readFileSync(`/proc/${p.kid.pid}/status`, "utf8").match(/VmRSS:\s+(\d+)/)[1] / 1024); } catch {} weigh(rows); }, 1000).unref();

// A closed connection keeps its port for 30 s on a Mac, which has 16,000. Some tests ask the server in a tight loop, and with no port left the
// tests beside them fail. So no test starts while many ports wait.
let waiting = 0;
const ports = setInterval(() => execFile("netstat", ["-an", "-p", "tcp"], { maxBuffer: 1 << 26 }, (e, all) => { if (!e) waiting = all.split("TIME_WAIT").length - 1; }), 1000);
const calm = async () => { while (waiting > 3000) await nap(200); };

// ---- One test

const WAIT_RESULT = `window.__plasma ?? new Promise((r) => { window.__told = r })`;
// As wptrunner does it: loaded, fonts there, \`TestRendered\` sent, and the class \`reftest-wait\` gone.
const WAIT_PICTURE = `(async () => {
  const frame = () => new Promise((r) => requestAnimationFrame(() => r()));
  const e = document.documentElement;
  if (document.fonts?.ready) await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 3000))]);
  await frame(); await frame();
  if (e?.classList.contains('reftest-wait') || e?.classList.contains('test-wait')) {
    e.dispatchEvent(new Event('TestRendered', { bubbles: true }));
    while (e.classList.contains('reftest-wait') || e.classList.contains('test-wait')) await new Promise((r) => setTimeout(r, 20));
    await frame();
  }
  return 1 })()`;

async function withPage(p, size, f) {
  const ctx = (await p.ask("open", size)).ok;
  if (ctx === undefined) return { status: "GONE" };
  try { return await f(+ctx); } finally { void p.ask("close", { ctx: +ctx }); }
}
const broken = (e) => e.code === "GONE" ? { status: "GONE" } : e.code === "OPERATION_TIMEOUT" ? { status: "TIMEOUT" } : { status: "ERROR", message: `${e.code}: ${e.message}`.slice(0, 300) };

function harness(p, t) {
  return withPage(p, { width: 800, height: 600 }, async (ctx) => {
    // A little more than the harness gives itself, so that its own count of a late test arrives.
    const end = Date.now() + (t.long ? 62_000 : 12_000);
    const went = await p.ask("navigate", { ctx, url: address(t.url), wait: "ready", t: end - Date.now() });
    if (went.error) return broken(went.error);
    for (;;) {
      const got = await p.ask("eval", { ctx, code: WAIT_RESULT, t: Math.max(1, end - Date.now()) });
      if (got.error) { if (got.error.code === "EVALUATE_FAILED" && Date.now() < end) { await nap(100); continue; } return broken(got.error); }
      const body = JSON.parse(got.ok);
      return { status: ["OK", "ERROR", "TIMEOUT", "PRECONDITION_FAILED"][body.s] ?? "ERROR", message: body.m?.slice?.(0, 300), passed: body.t.filter((x) => x[1] === 0).length, total: body.t.length, failed: body.t.filter((x) => x[1] !== 0).map((x) => String(x[0]).slice(0, 160)).slice(0, 20) };
    }
  });
}

const shots = new Map();
async function shoot(p, url, size, long) {
  const key = `${url} ${size?.join("x")}`;
  if (shots.has(key)) return shots.get(key);
  const r = await withPage(p, { width: size?.[0] ?? 800, height: size?.[1] ?? 600 }, async (ctx) => {
    const t = long ? 60_000 : 10_000, end = Date.now() + t;
    const went = url.startsWith("about:") ? await p.ask("navigate", { ctx, url, t }) : await p.ask("navigate", { ctx, url: address(url), wait: "load", t });
    if (went.error) return broken(went.error);
    const ready = await p.ask("eval", { ctx, code: WAIT_PICTURE, t: Math.max(1, end - Date.now()) });
    if (ready.error) return broken(ready.error);
    const shot = await p.ask("shot", { ctx });
    return shot.error ? broken(shot.error) : { png: shot.ok, hash: createHash("sha1").update(shot.ok).digest("hex") };
  });
  return r;
}
/** RGBA of a PNG as Plasma writes them: a palette, RGB or RGBA. */
function pixels(b64) {
  const b = Buffer.from(b64, "base64"), w = b.readUInt32BE(16), h = b.readUInt32BE(20), depth = b[24], n = { 2: 3, 3: 1, 6: 4 }[b[25]], data = [];
  let colors;
  for (let i = 8; i < b.length;) { const len = b.readUInt32BE(i), name = b.toString("latin1", i + 4, i + 8), body = b.subarray(i + 8, i + 8 + len); if (name === "IDAT") data.push(body); if (name === "PLTE") colors = body; i += len + 12; }
  const raw = inflateSync(Buffer.concat(data)), row = Math.ceil(w * n * depth / 8), px = Buffer.alloc(w * h * 4, 255);
  let above = Buffer.alloc(row);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (row + 1)], line = Buffer.from(raw.subarray(y * (row + 1) + 1, (y + 1) * (row + 1)));
    for (let x = 0; x < row && f; x++) {
      const a = x >= n ? line[x - n] : 0, u = above[x], c = x >= n ? above[x - n] : 0;
      if (f === 1) line[x] += a; else if (f === 2) line[x] += u; else if (f === 3) line[x] += (a + u) >> 1;
      else { const q = a + u - c, pa = Math.abs(q - a), pb = Math.abs(q - u), pc = Math.abs(q - c); line[x] += pa <= pb && pa <= pc ? a : pb <= pc ? u : c; }
    }
    for (let x = 0; x < w; x++) {
      const to = (y * w + x) * 4;
      if (n === 1) { const at = x * depth, k = (line[at >> 3] >> (8 - depth - (at & 7))) & ((1 << depth) - 1); colors.copy(px, to, k * 3, k * 3 + 3); }
      else line.copy(px, to, x * n, x * n + n);
    }
    above = line;
  }
  return { w, h, px };
}
/** The largest difference of one channel, and how many pixels differ. */
function difference(a, b) {
  if (a.hash === b.hash) return [0, 0];
  const x = pixels(a.png), y = pixels(b.png);
  if (x.w !== y.w || x.h !== y.h) return [255, Infinity];
  let max = 0, count = 0;
  for (let i = 0; i < x.px.length; i += 4) { let d = 0; for (let k = 0; k < 4; k++) d = Math.max(d, Math.abs(x.px[i + k] - y.px[i + k])); if (d) { count++; if (d > max) max = d; } }
  return [max, count];
}
function allowed(t, ref, rel) {
  let any;
  for (const [key, range] of t.fuzzy ?? []) { if (!key) any ??= range; else if ((Array.isArray(key) ? key[1] : key) === ref && (!Array.isArray(key) || key[2] === rel)) return range; }
  return any ?? [[0, 0], [0, 0]];
}
async function picture(p, t) {
  const mine = await shoot(p, t.url, t.size, t.long);
  if (!mine.png) return mine;
  let last = "";
  for (const [ref, rel] of t.refs) {
    const theirs = await shoot(p, ref, t.size, t.long);
    if (!theirs.png) { if (theirs.status === "GONE") return theirs; last = `the reference: ${theirs.status}`; continue; }
    const key = `${ref} ${t.size?.join("x")}`;
    if (!shots.has(key)) { shots.set(key, theirs); if (shots.size > 1500) shots.delete(shots.keys().next().value); }
    const [max, count] = difference(mine, theirs), [[m0, m1], [c0, c1]] = allowed(t, ref, rel);
    const same = (max >= m0 && max <= m1 && count >= c0 && count <= c1) || (max === 0 && m0 === 0);
    if (same === (rel === "==")) return { status: "PASS" };
    last = `${rel} ${ref}: ${count} pixels differ by up to ${max}`;
  }
  return { status: "FAIL", message: last };
}
async function crash(p, t) { const r = await shoot(p, t.url, undefined, t.long); return r.png ? { status: "PASS" } : r; }
const one = async (p, t) => (await calm(), t.kind === "testharness" ? harness(p, t) : t.kind === "reftest" ? picture(p, t) : crash(p, t));

// ---- All of them

async function lane() {
  while (queue.length) {
    const p = await Program.start(); void p.watch();
    let count = 0;
    await Promise.all(Array.from({ length: pages }, async () => {
      // A new process now and then, so that one leak doesn't spoil the rest.
      while (queue.length && p.ended === undefined && count < 1500) {
        const t = queue.shift(); count++;
        const r = await one(p, t);
        if (r.status === "GONE") alone.push(t); else record(t, r);
      }
    }));
    p.kid.kill("SIGKILL"); await p.gone;
  }
}
async function single() {
  while (alone.length) {
    const t = alone.shift(), p = await Program.start(); void p.watch();
    const r = await one(p, t);
    record(t, r.status === "GONE" ? { status: p.why ?? "CRASH", message: p.why === "MEMORY" ? `more than ${maxOne} MB` : String(p.ended) } : r);
    p.kid.kill("SIGKILL"); await p.gone;
  }
}
const start = Date.now();
const say = setInterval(() => console.log(`${Math.round((Date.now() - start) / 1000)} s: ${finished} of ${total}, ${alone.length} to run alone, at most ${Math.round(most)} MB, ${JSON.stringify(tally)}`), +arg("say", 30) * 1000);
const end = () => { clearInterval(say); clearInterval(ports); for (const p of running) p.kid.kill("SIGKILL"); scale?.kill(); stopServer(); };
for (const s of ["SIGINT", "SIGTERM"]) process.on(s, () => { end(); process.exit(1); });
await Promise.all(Array.from({ length: procs }, lane));
await Promise.all(Array.from({ length: procs * 2 }, single));
end();
console.log(`${finished} tests in ${Math.round((Date.now() - start) / 1000)} s, at most ${Math.round(most)} MB: ${JSON.stringify(tally)}`);
process.exit(0);
