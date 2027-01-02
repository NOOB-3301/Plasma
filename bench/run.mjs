// Measures browsers side by side and writes bench/results/<label>.json and .md.
//   node bench/run.mjs [--runs 10] [--only chromium,plasma] [--skip-e2e] [--workers 1,2,4] [--label chromium]
// Needs `npm ci` in bench/, `npm ci && npm run build` in testapp/shop. A browser that isn't there is listed as such.
// Run it on a quiet machine: other work shows up as spread, and the load average is written down with the results.
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { cpus, loadavg, release, tmpdir, totalmem, homedir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { buildPage } from "./js/page.mjs";
import { startApps } from "./oracle/apps.mjs";
import { serveDir } from "./static-server.mjs";
import { ariaSnapshot, count } from "./tokens.mjs";

const root = join(import.meta.dirname, ".."), shop = join(root, "testapp/shop");
const arg = (name, or) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? or : process.argv[i + 1]; };
const RUNS = Number(arg("runs", 10)), only = arg("only", "").split(",").filter(Boolean), WORKERS = arg("workers", "1,2,4").split(",").map(Number);
const PAGES = [["article", "static", "/article.html"], ["tables", "static", "/tables.html"], ["dashboard", "static", "/dashboard.html"], ["shop orders", "shop", "/api/test/start?as=ada&next=/orders"], ["shop products", "shop", "/api/test/start?as=ada&next=/products"]];

// Pages whose content comes with a request after `load`, and a text that is there only then.
const SHOWN = [["shop orders", PAGES[3][2], "#1001"], ["shop products", PAGES[4][2], "in stock"]];
const show_in = async (context, url, text) => { const page = context.pages()[0] ?? await context.newPage(); await page.goto(url, { waitUntil: "commit" }); await page.getByText(text).first().waitFor({ state: "attached" }); };

// --- the browsers -----------------------------------------------------------------------------------------------
// `files`: what a user must have on disk. `start()`: a new process, ready for `open(url)`, which resolves once the page
// has loaded, and leaves the page open, as a new page or in place of the last one with `same`. `script(url)`: the lines
// a page wrote to its console. `blank()`: ms for an empty page. `pid`: the root of its processes. `e2e`: a target of testapp/shop/e2e.config.ts.
const BROWSERS = {
  chromium: {
    title: "Chromium headless shell, Playwright", e2e: ["chromium", "chromium-dev"],
    async find() {
      const { chromium } = await import("playwright").catch(() => ({}));
      if (!chromium) return { missing: "run `npm ci` in bench/" };
      // `chromium.launch()` picks the headless shell, but only `executablePath()` of a server tells where it is.
      const server = await chromium.launchServer().catch((e) => ({ error: e }));
      if (server.error) return { missing: /Executable doesn't exist/.test(server.error.message) ? "not installed (`npx playwright install chromium --only-shell`)" : server.error.message.split("\n")[0] };
      const bin = server.process().spawnfile;
      await server.close();
      return { files: dirname(bin), version: spawnSync(bin, ["--version"], { encoding: "utf8" }).stdout?.trim() };
    },
    async start() {
      const { chromium } = await import("playwright");
      const server = await chromium.launchServer(), browser = await chromium.connect(server.wsEndpoint());
      const context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
      return { pid: server.process().pid, open: async (url, same) => { const page = (same && context.pages()[0]) || await context.newPage(); await page.goto(url, { waitUntil: "load" }); },
        blank: () => timed(() => context.newPage()), shown: (url, text) => show_in(context, url, text),
        script: async (url) => { const page = await context.newPage(), out = []; page.on("console", (m) => out.push(m.text())); await page.goto(url, { waitUntil: "load" }); await page.waitForFunction(() => /orders/.test(document.title)); await page.close(); return out.join("\n"); }, stop: () => server.close() };
    },
  },
  plasma: {
    title: "Plasma", e2e: ["plasma", "plasma-dev"],
    async find() {
      const bin = [process.env.PLASMA, "dist/plasma", `dist/plasma-${process.platform}-${process.arch}`].filter(Boolean).map((f) => resolve(root, f)).find(existsSync);
      return bin ? { files: bin, bin, version: spawnSync(bin, ["--version"], { encoding: "utf8" }).stdout?.trim() } : { missing: "no dist/plasma yet" };
    },
    // What an agent does: one `plasma` command each time, talking to a background session. Its times hold the start of
    // that command, and `open` returns when the page is at rest, later than the `load` event the others wait for.
    async start({ bin }) {
      const session = `bench-${process.pid}-${++sessions}`;
      const cmd = async (...words) => { const r = await run(bin, [...words, "--session", session]); if (r.code !== 0) throw new Error(`${words.join(" ")}: ${r.out.trim().split("\n").slice(0, 2).join(" ")}`); return r.out; };
      let any = false;
      return {
        cmd, get pid() { return pidOf(session); }, stop: () => cmd("close"),
        async open(url, same) { await cmd(...(any && !same ? ["tabs", "new", url] : ["open", url])); any = true; },
        // Inside one process, so that this is the page alone.
        async blank() { const r = spawnSync(bin, ["run", "--time", "-"], { input: "tabs new about:blank\n".repeat(3), encoding: "utf8" }); return Number([...r.stdout.matchAll(/\((\d+) x 10 us\)/g)].at(-1)[1]) / 100; },
        async shown(url, text) { if (!(await cmd("open", url)).includes(text)) throw new Error(`${url} was answered without ${text}`); },
        async script(url) { await cmd("open", url); return cmd("log", "console", "--last", "50"); },
        connect: () => connectMcp(bin),
      };
    },
    async tokens(b, urls) {
      const s = await b.start(await b.find()), url = `${urls.shop}${PAGES[3][2]}`, aria = {};
      try {
        const steps = [["open", url], ["do", "click", "r3.Actions", "--then", "click", 'menuitem "Refund"'], ["check", "text", "Order 1003 refunded"]], out = [];
        for (const words of steps) out.push(count(`plasma ${words.join(" ")}`) + count(await s.cmd(...words)));
        for (const mode of ["ai", "default"]) aria[mode] = await ariaSnapshot(url, mode).then(count, (e) => ({ failed: e.message.split("\n")[0] }));
        await s.cmd("open", url);
        return { firstLook: count(await s.cmd("look")), wholePage: count(await s.cmd("look", "--all")), refund: out.reduce((a, b) => a + b), refundSteps: out, playwrightAria: aria };
      } finally { await s.stop(); }
    },
  },
  // Vercel's command line for agents: one command each time to a background process that drives its own Chrome.
  "agent-browser": {
    title: "agent-browser",
    async find() {
      const bin = join(root, "bench/node_modules/.bin/agent-browser"), pkg = join(root, "bench/node_modules/agent-browser"), chrome = join(homedir(), ".agent-browser/browsers");
      if (!existsSync(bin)) return { missing: "not installed (`npm i --no-save agent-browser && npx agent-browser install` in bench/)" };
      const native = readdirSync(join(pkg, "bin")).filter((f) => f.startsWith(`agent-browser-${process.platform}-${process.arch}`)).map((f) => join(pkg, "bin", f));
      return { files: [...native, ...(existsSync(chrome) ? [chrome] : [])], bin: native[0] ?? bin, version: spawnSync(bin, ["--version"], { encoding: "utf8" }).stdout?.trim() };
    },
    async start({ bin }) {
      const session = `bench-${process.pid}-${++sessions}`;
      const cmd = async (...words) => { const r = await run(bin, ["--session", session, ...words]); if (r.code !== 0) throw new Error(`${words.join(" ")}: ${r.out.trim().split("\n")[0]}`); return r.out; };
      const others = new Set(pidsOf("agent-browser")); let any = false, pid;
      return {
        cmd, get pid() { return pid; }, stop: () => cmd("close"),
        async open(url, same) { await cmd(...(any && !same ? ["tab", "new", url] : ["open", url])); any = true; pid ??= pidsOf("agent-browser").find((p) => !others.has(p)); },
        blank: () => timed(() => cmd("tab", "new", "about:blank")),
        async shown(url, text) { await cmd("open", url); await cmd("wait", "--text", text); },
        async script(url) { await cmd("console", "--clear"); await cmd("open", url); await cmd("wait", "--fn", "/orders/.test(document.title)"); return cmd("console"); },
      };
    },
    // The loop its own help teaches: open, snapshot, act on a reference, snapshot again.
    async tokens(b, urls) {
      const s = await b.start(await b.find()), out = [];
      const say = async (...words) => { const text = await s.cmd(...words); out.push(count(`agent-browser ${words.join(" ")}`) + count(text)); return text; };
      const ref = (text, re) => { const m = text.match(re); if (!m) throw new Error(`no ${re} in the snapshot`); return `@${m[1]}`; };
      try {
        await say("open", `${urls.shop}${PAGES[3][2]}`);
        const first = await say("snapshot", "-i"), whole = count(await s.cmd("snapshot"));
        await say("click", ref(first, /button "[^"]*1003[^"]*"[^\n]*?ref=(e\d+)/));
        await say("click", ref(await say("snapshot", "-i"), /menuitem "Refund[^"]*"[^\n]*?ref=(e\d+)/));
        const last = await say("snapshot");
        return { firstLook: count(first), wholePage: whole, refund: out.reduce((a, b) => a + b), refundSteps: out, seen: /refunded/i.test(last) };
      } finally { await s.stop(); }
    },
  },
  // BLOOD_BROWSER and LIGHTPANDA name the programs.
  "blood-browser": { title: "Blood Browser", find: () => named("BLOOD_BROWSER", "--version"), start: ({ bin }) => startCdp(bin, ["serve", "--cdp"], { BLOOD_BROWSER_TOKEN: "" }) },
  lightpanda: { title: "Lightpanda", find: () => named("LIGHTPANDA", "version"), start: ({ bin }) => startCdp(bin, ["serve", "--host", "127.0.0.1"], { LIGHTPANDA_DISABLE_TELEMETRY: "true" }) },
  // SLOT others: copy one of the above.
};

const named = async (name, ask) => { const bin = process.env[name]; return bin ? { files: bin, bin, version: spawnSync(bin, [ask], { encoding: "utf8" }).stdout?.trim() } : { missing: `${name} is not set` }; };
/** A browser that speaks the DevTools protocol, driven by Playwright. */
async function startCdp(bin, args, env = {}) {
  const { chromium } = await import("playwright"), port = 9400 + (++sessions % 200);
  const child = spawn(bin, [...args, "--port", String(port)], { stdio: "ignore", env: { ...process.env, ...env } });
  for (let i = 0; ; i++) { try { await fetch(`http://127.0.0.1:${port}/json/version`); break; } catch (e) { if (i > 1000) throw e; await new Promise((r) => setTimeout(r, 2)); } }
  const browser = await chromium.connectOverCDP(`http://127.0.0.1:${port}`), context = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  return { pid: child.pid, stop: async () => { const gone = new Promise((r) => child.once("exit", r)); await browser.close().catch(() => {}); child.kill(); await gone; },
    open: async (url, same) => { const page = (same && context.pages()[0]) || await context.newPage(); await page.goto(url, { waitUntil: "load" }); },
    blank: () => timed(() => context.newPage()), shown: (url, text) => show_in(context, url, text),
    script: async (url) => { const page = await context.newPage(), out = []; page.on("console", (m) => out.push(m.text())); await page.goto(url, { waitUntil: "load" }); await page.waitForFunction(() => /orders/.test(document.title)); await page.close(); return out.join("\n"); } };
}

/** `plasma mcp`, which an agent's program keeps running: one JSON message a line each way. */
async function connectMcp(bin) {
  const child = spawn(bin, ["mcp"], { stdio: ["pipe", "pipe", "ignore"] }), waiting = new Map();
  let rest = "", id = 0;
  child.stdout.on("data", (d) => { const lines = (rest + d).split("\n"); rest = lines.pop(); for (const l of lines) if (l.trim()) { const m = JSON.parse(l); waiting.get(m.id)?.(m); waiting.delete(m.id); } });
  const ask = (method, params) => new Promise((done) => { waiting.set(++id, done); child.stdin.write(JSON.stringify({ jsonrpc: "2.0", id, method, params }) + "\n"); });
  await ask("initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "bench", version: "1" } });
  return {
    async open(url) { const { result } = await ask("tools/call", { name: "open", arguments: { args: [url] } }); if (!result || result.isError || !result.content[0].text.includes(new URL(url).origin)) throw new Error(`mcp open ${url} failed`); },
    stop: () => new Promise((done) => { child.once("exit", done); child.kill(); }),
  };
}

let sessions = 0;
function pidsOf(text) { return spawnSync("ps", ["-axww", "-o", "pid=,args="], { encoding: "utf8" }).stdout.split("\n").filter((l) => l.includes(text) && !/ npm | sh -c | bench\/run\.mjs|--type=|chrome/.test(l)).map((l) => Number(l.trim().split(" ")[0])); }
function pidOf(session) {
  const list = spawnSync("ps", ["-axww", "-o", "pid=,args="], { encoding: "utf8" }).stdout.split("\n");
  return Number(list.find((l) => l.includes(`serve --session ${session}`))?.trim().split(" ")[0]);
}

// --- measuring --------------------------------------------------------------------------------------------------
const run = (cmd, args, opts = {}) => new Promise((done) => {
  const child = spawn(cmd, args, { stdio: ["ignore", "pipe", "pipe"], ...opts });
  let out = "";
  child.stdout.on("data", (d) => (out += d)); child.stderr.on("data", (d) => (out += d));
  child.on("error", (e) => done({ code: -1, out: e.message })); child.on("close", (code) => done({ code, out }));
});
const timed = async (work) => { const t = performance.now(); await work(); return performance.now() - t; };
const stats = (list) => { const s = [...list].sort((a, b) => a - b), m = s.length >> 1; return { median: s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2, min: s[0], max: s.at(-1), runs: list }; };
const sizeOf = (path) => { const s = statSync(path); return s.isDirectory() ? readdirSync(path).reduce((n, f) => n + sizeOf(join(path, f)), 0) : s.size; };
/** Memory of a process and all below it: shared pages are divided among those who share them (PSS). On a Mac: the
 * footprints that Activity Monitor shows, added up. */
export function pss(pid) {
  if (process.platform === "darwin") {
    const rows = spawnSync("ps", ["-axo", "pid=,ppid="], { encoding: "utf8" }).stdout.trim().split("\n").map((l) => l.trim().split(/\s+/).map(Number)), all = [pid];
    for (let i = 0; i < all.length; i++) for (const [p, up] of rows) if (up === all[i]) all.push(p);
    let sum = 0;
    for (const p of all) { const m = spawnSync("footprint", [String(p)], { encoding: "utf8" }).stdout.match(/Footprint: ([\d.]+) (KB|MB|GB)/); if (m) sum += m[1] * { KB: 2 ** 10, MB: 2 ** 20, GB: 2 ** 30 }[m[2]]; }
    return sum || null;
  }
  if (process.platform !== "linux") return null;
  const parents = new Map();
  for (const p of readdirSync("/proc")) if (/^\d+$/.test(p)) try { parents.set(Number(p), Number(readFileSync(`/proc/${p}/stat`, "utf8").replace(/^.*\) /s, "").split(" ")[1])); } catch {}
  const tree = [pid];
  for (let i = 0; i < tree.length; i++) for (const [p, up] of parents) if (up === tree[i]) tree.push(p);
  let kb = 0;
  for (const p of tree) try { kb += Number(readFileSync(`/proc/${p}/smaps_rollup`, "utf8").match(/^Pss:\s+(\d+)/m)[1]); } catch {}
  return kb * 1024;
}
async function repeat(work, n = RUNS) { const out = []; for (let i = 0; i < n; i++) out.push(await work()); return stats(out); }

async function measure(name, b, urls) {
  const found = await b.find(), r = { title: b.title, version: found.version };
  if (found.missing) return { ...r, missing: found.missing };
  r.disk = [found.files].flat().reduce((n, f) => n + sizeOf(f), 0);
  if (b.start) {
    r.firstPage = await repeat(async () => { let s; const t = await timed(async () => { s = await b.start(found); await s.open(`${urls.static}/index.html`); }); await s.stop(); return t; });
    r.load = {};
    const s = await b.start(found);
    for (const [title, app, path] of PAGES) { await s.open(urls[app] + path, true); r.load[title] = await repeat(() => timed(() => s.open(urls[app] + path, true))); }
    // Playwright's connection is open anyway.
    if (s.connect) {
      const c = await s.connect();
      r.connected = {};
      try { for (const [title, app, path] of PAGES) { await c.open(urls[app] + path); r.connected[title] = await repeat(() => timed(() => c.open(urls[app] + path))); } }
      finally { await c.stop(); }
    } else if (!s.cmd) r.connected = r.load;
    r.shown = {};
    for (const [title, path, text] of SHOWN) r.shown[title] = await repeat(() => timed(() => s.shown(urls.shop + path, text)));
    r.blank = await repeat(() => s.blank());
    const react = [];
    for (let i = 0; i < Math.min(RUNS, 5); i++) react.push(await s.script(`${urls.react}/`));
    const pick = (re) => stats(react.map((t) => Number(t.match(re)[1])));
    r.react = { first30: pick(/first 30 rows\s+([\d.]+)/), first1000: pick(/first 1000 rows\s+([\d.]+)/), update1000: pick(/([\d.]+) ms median/) };
    await s.stop();
    if (b.tokens) r.tokens = await b.tokens(b, urls).catch((e) => ({ failed: e.message.split("\n")[0] }));
    for (const count of [1, 10]) r[`memory${count}`] = await repeat(async () => {
      const m = await b.start(found);
      for (let i = 0; i < count; i++) await m.open(`${urls.shop}${PAGES[3][2]}`);
      await new Promise((done) => setTimeout(done, 1000));
      const bytes = pss(m.pid); await m.stop(); return bytes;
    }, Math.min(RUNS, 3));
  }
  return r;
}
/** The whole suite of testapp/shop as a user runs it: e2e's own start, the app's server, and every test. */
async function suite(target) {
  const out = {};
  for (const workers of WORKERS) {
    const dir = `.e2e-bench`, bad = [];
    out[workers] = await repeat(() => timed(async () => {
      const r = await run(process.execPath, ["node_modules/e2e/dist/cli/bin.js", "run", "--target", target, "--workers", String(workers), "--output", dir, "--trace=off"], { cwd: shop, env: { ...process.env, E2E_TELEMETRY_DISABLED: "1", NO_COLOR: "1" } });
      out.tests = r.out.match(/Tests\s+(.*)/)?.[1];
      if (r.code !== 0) bad.push(r.out.match(/([A-Z_]{6,}: .*)/)?.[1] ?? out.tests ?? `exit ${r.code}`);
    }), Math.min(RUNS, 3));
    if (bad.length) out[workers].failed = bad[0];
    rmSync(join(shop, dir), { recursive: true, force: true });
  }
  return out;
}

const result = { date: new Date().toISOString(), commit: spawnSync("git", ["rev-parse", "--short", "HEAD"], { cwd: root, encoding: "utf8" }).stdout.trim(), machine: { cpu: cpus()[0].model, cores: cpus().length, memory: totalmem(), system: `${process.platform} ${release()} ${process.arch}`, node: process.version, loadBefore: loadavg() }, runs: RUNS, browsers: {}, e2e: {} };
const { urls, stop } = await startApps(["static", "shop"]);
const reactDir = mkdtempSync(join(tmpdir(), "plasma-react-"));
await buildPage(reactDir);
const reactServer = await serveDir(reactDir);
urls.react = reactServer.url;
try {
  for (const [name, b] of Object.entries(BROWSERS)) {
    if (only.length && !only.includes(name)) continue;
    console.error(`measuring ${b.title}`);
    result.browsers[name] = await measure(name, b, urls).catch((e) => ({ title: b.title, missing: `failed: ${e.message.split("\n")[0]}` }));
    if (!process.argv.includes("--skip-e2e") && !result.browsers[name].missing) for (const t of b.e2e ?? []) { console.error(`measuring the e2e suite on ${t}`); result.e2e[t] = await suite(t); }
  }
  if (only.includes("jsdom")) result.e2e.jsdom = await suite("jsdom"); // no browser at all: what e2e, Node and the app cost
} finally { await reactServer.close(); await stop(); rmSync(reactDir, { recursive: true, force: true }); }
result.machine.loadAfter = loadavg();

// --- the table --------------------------------------------------------------------------------------------------
const show = (s, unit) => (!s ? "" : s.failed && !s.median ? `failed: ${s.failed}` : `${unit(s.median)} (${unit(s.min)} to ${unit(s.max)})${s.failed ? " FAILED" : ""}`);
const ms = (v) => (v >= 10000 ? `${(v / 1000).toFixed(1)} s` : `${v.toFixed(v < 1 ? 2 : v < 100 ? 1 : 0)} ms`), mb = (v) => (v === null ? "?" : `${(v / 1e6).toFixed(1)} MB`);
const list = Object.values(result.browsers), measured = list.filter((b) => !b.missing);
const row = (title, cell, of = measured) => `| ${title} | ${of.map((b) => cell(b) || "-").join(" | ")} |`;
let md = `# Benchmark, ${result.date.slice(0, 10)}, commit ${result.commit}\n\n${result.machine.cpu}, ${result.machine.cores} cores, ${mb(result.machine.memory)} memory, ${result.machine.system}, Node ${result.machine.node}. Load average before ${result.machine.loadBefore[0].toFixed(1)}, after ${result.machine.loadAfter[0].toFixed(1)}. Median of ${RUNS} runs (3 for memory and suites), then the lowest and highest.\n\n`;
if (measured.length) md += [row("", (b) => `${b.title}${b.version ? `, ${b.version}` : ""}`), `|---${"|---".repeat(measured.length)}|`, row("On disk", (b) => mb(b.disk)), row("Start to first page", (b) => show(b.firstPage, ms)), row("Memory, 1 page", (b) => show(b.memory1, mb)), row("Memory, 10 pages", (b) => show(b.memory10, mb)), row("Empty page", (b) => show(b.blank, ms)), ...PAGES.map(([t]) => row(`Load ${t}`, (b) => show(b.load?.[t], ms))), ...PAGES.map(([t]) => row(`Load ${t}, connection open`, (b) => show(b.connected?.[t], ms))), ...SHOWN.map(([t]) => row(`Until ${t} are shown`, (b) => show(b.shown?.[t], ms))), row("React, first 30 rows", (b) => show(b.react?.first30, ms)), row("React, first 1,000 rows", (b) => show(b.react?.first1000, ms)), row("React, re-render of 1,000 rows", (b) => show(b.react?.update1000, ms))].join("\n") + "\n\n";
if (Object.keys(result.e2e).length) md += [`| Shop e2e suite | ${WORKERS.map((w) => `${w} worker${w > 1 ? "s" : ""}`).join(" | ")} | Tests |`, `|---${"|---".repeat(WORKERS.length + 1)}|`, ...Object.entries(result.e2e).map(([t, r]) => `| ${t} | ${WORKERS.map((w) => show(r[w], ms)).join(" | ")} | ${r.tests ?? ""} |`)].join("\n") + "\n\n";
const p = result.browsers.plasma;
if (p?.disk) {
  const hit = (what, value, limit, unit) => `| ${what} | ${unit(limit)} | ${value === null ? "?" : unit(value)} | ${value === null ? "not measured" : value < limit ? "met" : "**missed**"} |`;
  md += ["## Plasma against its targets", "", "| | Target, under | Median | |", "|---|---|---|---|", hit("Program", p.disk, 10e6, mb), hit("Start to first page", p.firstPage.median, 10, ms), hit("Empty page", p.blank.median, 1, ms), hit("10 pages (shop orders)", p.memory10.median, 60e6, mb), hit("React, first 30 rows", p.react.first30.median, 5.9, ms), hit("React, re-render of 1,000 rows", p.react.update1000.median, 50, ms)].join("\n") + "\n\n";
  const t = p.tokens, aria = (v) => (typeof v === "number" ? `${v} tokens` : `could not be made here (${v.failed})`);
  md += `## Tokens\n\nCounted with the o200k tokenizer (Claude's own isn't public; the proportions carry over, the counts not exactly).\n\n- Orders page, first look: ${t.firstLook}; with nothing left out: ${t.wholePage}.\n- Open, refund an order, check it, commands included: ${t.refund} (${t.refundSteps.join(" + ")}).\n- Playwright's ARIA snapshot of the same page: ${aria(t.playwrightAria.ai)} in the mode made for agents, ${aria(t.playwrightAria.default)} in the plain one. Its own page script, run under jsdom rather than in Chromium.\n\n`;
  const other = result.browsers["agent-browser"]?.tokens;
  if (other) md += other.failed ? `- agent-browser: could not be counted (${other.failed}).\n\n` : `- agent-browser on the same task: first look (\`snapshot -i\`, controls only) ${other.firstLook}; whole page (\`snapshot\`) ${other.wholePage}; open, refund and see it done ${other.refund} (${other.refundSteps.join(" + ")})${other.seen ? "" : ", but the refund was not seen in its last snapshot"}.\n\n`;
  md += "Plasma's load times hold the start of a `plasma` command; \"connection open\" is without it, through `plasma mcp`, as the browsers driven by Playwright always are. It answers when the page is at rest, with its data, not at the `load` event, which on the shop's pages comes before any order is there. \"Until ... are shown\" waits for the data in every browser.\n\n";
}
for (const b of list.filter((x) => x.missing)) md += `- ${b.title}: ${b.missing}\n`;
const out = join(root, "bench/results"), label = arg("label", result.date.slice(0, 10));
mkdirSync(out, { recursive: true });
writeFileSync(join(out, `${label}.json`), JSON.stringify(result, null, 1) + "\n");
writeFileSync(join(out, `${label}.md`), md);
console.log(md);
