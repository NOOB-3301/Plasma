// 500 real public websites on the wall, all open at once, each in an isolated tab with something else going on.
//   node tools/real-sites.mjs [--sites 500] [--port 4300] [--no-open] [--processes 6] [--max-one 1600] [--max-all 6500]
// A window opens by itself; Ctrl-C ends it all. Nothing is sent to the sites: no forms, logins or orders.
// Limits in MB, looked at every second: near --max-all no more sites open; a process over --max-one is ended and its sites open in a new one, over
// --max-all the largest is ended, and everything ends when the computer starts to swap or the readings stop.
// --check <file> tries each site of --list in a process of its own and writes down those that open and aren't blank.
import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";

const arg = (name, or) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? or : process.argv[i + 1]; };
const here = import.meta.dirname, mac = process.platform === "darwin";
const program = process.env.PLASMA_PATH ?? join(here, "../dist", mac ? "plasma-darwin-arm64" : "plasma-linux-x64");
if (!existsSync(program)) { console.error(`${program} is not there: run tools/build.sh, or set PLASMA_PATH`); process.exit(1); }
if (!process.env.PLASMA_WALL) {
  const wall = spawn(process.execPath, [join(here, "wall.mjs"), "--port", arg("port", "4300"), ...(process.argv.includes("--no-open") ? ["--no-open"] : []), "--", process.execPath, ...process.argv.slice(1)], { stdio: "inherit" });
  for (const s of ["SIGINT", "SIGTERM"]) process.on(s, () => wall.kill(s));
  wall.on("exit", (code) => process.exit(code ?? 0));
}

async function main() {
  const wall = process.env.PLASMA_WALL, sites = readFileSync(arg("list", join(here, "real-sites.txt")), "utf8").trim().split("\n");
  const check = arg("check"), count = check ? sites.length : +arg("sites", 500), loading = +arg("loading", 24), procs = +arg("processes", 6), maxOne = +arg("max-one", check ? 450 : 1600), maxAll = +arg("max-all", 6500);
  const dir = mkdtempSync(join(tmpdir(), "real-")), kids = new Map(), good = [], feed = []; // kids: process id -> { kid, mb }
  let next = 0, open = 0, failed = 0, heavy = 0, acts = 0, all = 0, most = 0, ending = false, watcher;
  const end = (why) => {
    if (ending) return;
    ending = true;
    for (const { kid } of kids.values()) kid.kill("SIGKILL");
    watcher?.kill(); rmSync(dir, { recursive: true, force: true });
    if (check) writeFileSync(check, good.map((g) => g.join(" ")).join("\n") + "\n");
    console.log(`\n${why}: ${open} open, ${acts} actions, ${failed} failed, ${heavy} processes ended for their size, at most ${Math.round(most)} MB in all`);
    process.exit(0);
  };
  for (const s of ["SIGINT", "SIGTERM"]) process.on(s, () => end("stopped"));
  const nap = (ms) => new Promise((r) => setTimeout(r, ms));
  const say = (site, what) => { acts++; feed.push(`${new Date().toISOString().slice(11, 19)} ${site}: ${what}`); if (feed.length > 4) feed.shift(); };

  // The watch. On a Mac `top` counts what Activity Monitor shows, compressed memory included; `ps` would miss that.
  let heard = Date.now();
  const swap = () => mac ? parseFloat(execFileSync("sysctl", ["-n", "vm.swapusage"], { encoding: "utf8" }).match(/used = ([\d.]+)/)[1]) : 0, swap0 = swap();
  const kill = (k) => { k.heavy = true; heavy++; k.kid.kill("SIGKILL"); };
  function weigh(rows) {
    heard = Date.now(); all = 0;
    const mine = [];
    for (const [pid, mb] of rows) { const k = kids.get(pid); if (!k || k.heavy) continue; k.mb = mb; k.tabs = 0; if (mb > maxOne) kill(k); else { all += mb; mine.push(k); } }
    most = Math.max(most, all);
    mine.sort((a, b) => b.mb - a.mb);
    for (let sum = all; sum > maxAll && mine.length;) { const k = mine.shift(); sum -= k.mb; kill(k); }
  }
  if (mac) {
    watcher = spawn("top", ["-l", "0", "-s", "1", "-o", "mem", "-n", "900", "-stats", "pid,mem"], { stdio: ["ignore", "pipe", "ignore"] });
    let rest = "", rows = [];
    watcher.stdout.setEncoding("utf8").on("data", (d) => {
      const lines = (rest + d).split("\n"); rest = lines.pop();
      for (const l of lines) {
        if (l.startsWith("Processes:")) { if (rows.length) weigh(rows); rows = []; }
        const m = l.match(/^(\d+)\S*\s+(\d+)([BKMG])/); if (m) rows.push([+m[1], m[2] * { B: 0, K: 1 / 1024, M: 1, G: 1024 }[m[3]]]);
      }
    });
    watcher.on("exit", () => end("the memory readings ended"));
  } else setInterval(() => weigh([...kids.keys()].flatMap((pid) => { try { return [[pid, +readFileSync(`/proc/${pid}/statm`, "utf8").split(" ")[1] / 256]]; } catch { return []; } })), 1000);
  setInterval(() => {
    if (Date.now() - heard > 8000) end("no memory reading for 8 s");
    if (swap() - swap0 > 1500) end("the computer began to swap");
    if (mac && +execFileSync("sysctl", ["-n", "kern.memorystatus_level"]) < 12) end("the computer is short of memory");
    writeFileSync(join(wall, "feed.json"), JSON.stringify({ open, acts, last: feed }));
    if (process.stdout.isTTY) process.stdout.write(`\r${open} sites open, ${Math.round(all)} MB, ${acts} actions, ${failed} failed, ${heavy} processes ended for their size   `);
  }, 1000);

  async function browser(n) {
    const path = join(dir, String(n)), server = createServer();
    await new Promise((r) => server.listen(path, r));
    const joined = new Promise((r) => server.once("connection", r));
    const from = Date.now(), kid = spawn(program, ["serve", "--connect", path], { stdio: "ignore" }), k = { kid, mb: 0, tabs: 0 }, waiting = new Map();
    kids.set(kid.pid, k);
    const gone = new Promise((_, no) => { kid.once("error", no); kid.once("exit", () => { kids.delete(kid.pid); no(new Error("the browser ended")); }); });
    gone.catch(() => {});
    const socket = await Promise.race([joined, gone]).finally(() => server.close());
    let id = 0, rest = "";
    socket.on("error", () => {}).setEncoding("utf8").on("data", (d) => {
      const lines = (rest + d).split("\n"); rest = lines.pop();
      for (const l of lines) { const m = JSON.parse(l), w = waiting.get(m.id); waiting.delete(m.id); if (m.error) w?.[1](new Error(m.error.message)); else w?.[0](m.ok); }
    });
    k.ask = (m, body = {}) => new Promise((yes, no) => { gone.catch(no); waiting.set(++id, [yes, no]); socket.write(JSON.stringify({ id, m, t: 8000, ...body }) + "\n"); });
    await k.ask("close", { ctx: await k.ask("open", { width: 100, height: 100 }) });
    k.made = [from, Date.now()];
    return k;
  }
  // Pictures are named after the nanosecond their process began and the tab.
  const pictures = (k, ctx) => readdirSync(wall).filter((f) => { const [at, tab] = f.split(/[-.]/); return at / 1e6 >= k.made[0] - 1 && at / 1e6 <= k.made[1] + 1 && (ctx === undefined || +tab === ctx); });
  const wipe = (k, ctx) => { if (k?.made) for (const f of pictures(k, ctx)) rmSync(join(wall, f), { force: true }); };

  const pool = [], alive = (k) => kids.has(k.kid.pid) && !k.heavy;
  let starting = Promise.resolve();
  const fresh = () => starting = starting.catch(() => {}).then(() => browser(++made)); // one by one, so that their times tell them apart
  let made = 0;
  async function seat(i) {
    if (check) return fresh();
    if (pool.length < procs) { const k = fresh(); pool.push(k); return k; }
    const ready = await Promise.all(pool), dead = ready.findIndex((k) => !alive(k));
    if (dead >= 0) return pool[dead] = fresh();
    return ready.reduce((a, b) => a.mb + 8 * a.tabs <= b.mb + 8 * b.tabs ? a : b); // `tabs`: opened since the last reading
  }
  const again = new Set();
  const retry = (url) => { if (!check && !again.has(url)) { again.add(url); sites.push(url); } };

  // Opens site n; answers with what it takes to go on there, or nothing.
  async function load(n) {
    const url = sites[n], site = new URL(url).host.replace(/^www\./, "");
    let k, ctx;
    try {
      k = await seat(n); k.tabs++;
      ctx = await k.ask("open", { width: 1280, height: 800 });
      const q = (m, body) => k.ask(m, { ctx, ...body });
      await q("navigate", { url, wait: "commit", t: 12000 });
      if (!(await q("eval", { code: "document.body ? document.body.textContent.trim().length : 0" }) > 60)) await nap(1500);
      open++; say(site, "opened");
      return { k, ctx, q, n, site, url };
    } catch { failed++; if (k) { if (alive(k)) { if (ctx !== undefined) k.ask("close", { ctx }).catch(() => {}); } else retry(url); wipe(k, ctx); if (check) k.kid.kill("SIGKILL"); } }
  }
  async function act({ k, q, n, site }, steps, pause) {
    for (let i = 0, bad = 0; i < steps && bad < 4 && !ending; i++) {
      await nap(pause * (.5 + Math.random()));
      if (!alive(k)) return;
      try { say(site, await does[(n + i) % does.length](q, i, n * 7 + i)); bad = 0; } catch { bad++; }
    }
  }
  async function fill() {
    while (!ending && next < sites.length && open + busy < count) {
      if (all > maxAll * .88) { await nap(1000); continue; }
      busy++;
      const tab = await load(next++);
      busy--;
      if (!tab) continue;
      const done = () => { open--; if (alive(tab.k)) tab.k.ask("close", { ctx: tab.ctx }).catch(() => {}); else retry(tab.url); wipe(tab.k, tab.ctx); };
      if (!check) { act(tab, Infinity, 6000).then(() => { if (!ending) { done(); fill(); } }); continue; }
      await act(tab, 8, 500); await nap(1200);
      const picture = pictures(tab.k, tab.ctx).find((f) => f.endsWith(".png"));
      if (alive(tab.k) && picture) good.push([tab.url, Math.round(tab.k.mb), statSync(join(wall, picture)).size]);
      done(); tab.k.kid.kill("SIGKILL");
    }
  }
  let busy = 0;
  await Promise.all(Array.from({ length: loading }, fill));
  if (check) end("checked");
}

const short = (t) => t.replace(/\s+/g, " ").trim().slice(0, 48);
// Links whose words or address say that they change something are left alone.
const NO = "log.?out|sign.?(out|in|up)|log.?in|register|cart|basket|checkout|buy|order|pay|donate|subscribe|delete|remove|download|install|accept|agree|cookie|consent|account";
const js = (q, code) => q("eval", { code });
async function scroll(q, i) { return `scrolled to ${await js(q, `(() => { const end = Math.max(0, document.documentElement.scrollHeight - innerHeight); const y = Math.max(0, Math.min(end, scrollY + ${i % 8 < 5 ? 420 : -420})); scrollTo(0, y); return Math.round(y) })()`)} px`; }
// What goes on: each takes the page's `q`, the step and a number to pick by, and says what it did.
const does = [
  scroll,
  async (q, i, r) => {
    const t = await js(q, `(() => { const all = [...document.querySelectorAll("a,button")].filter((e) => { const b = e.getBoundingClientRect(); return b.width > 10 && b.height > 8 && b.top > 0 && b.bottom < innerHeight && b.left >= 0 && b.right < innerWidth && e.textContent.trim() }); const e = all[${r} % (all.length || 1)]; if (!e) return ""; e.style.outline = "3px solid #ff2020"; const b = e.getBoundingClientRect(); return JSON.stringify([e.textContent, b.left + b.width / 2, b.top + b.height / 2]) })()`);
    if (!t) return scroll(q, i);
    const [words, x, y] = JSON.parse(t); await q("mouse", { do: "move", x, y }); return `pointed at "${short(words)}"`;
  },
  async (q, i) => { const t = await js(q, `(() => { const all = [...document.querySelectorAll("h1,h2,h3")].filter((e) => e.textContent.trim()); const e = all[${i} % (all.length || 1)]; if (!e) return ""; e.scrollIntoView(); e.style.background = "#ffe14a"; e.style.color = "#000"; return e.textContent })()`); return t ? `marked the heading "${short(t)}"` : scroll(q, i); },
  async (q, i) => { const dark = i % 2 === 0; await q("view", { dark }); return `switched to ${dark ? "dark" : "light"} mode`; },
  async (q, i, r) => { const width = [390, 768, 1280][r % 3]; await q("view", { width, height: 800 }); return `resized to ${width} px wide`; },
  async (q, i, r) => { const [css, name] = [["a", "links"], ["img", "pictures"], ["button", "buttons"], ["p", "paragraphs"]][r % 4]; return `counted ${await js(q, `(() => { const all = document.querySelectorAll("${css}"); for (const e of all) e.style.outline = "2px solid #20c0ff"; return all.length })()`)} ${name}`; },
  async (q, i, r) => {
    if (i >= 7 || r % 8) return scroll(q, i); // once, and in some tabs: what the page before held isn't all given back
    const t = await js(q, `(() => { const no = /${NO}/i; const all = [...document.querySelectorAll("a[href]")].filter((a) => { const t = a.textContent.trim(); return t.length > 2 && t.length < 60 && a.host === location.host && a.protocol === "https:" && !a.hash && !a.search && !/\\.(pdf|zip|exe|dmg|apk|mp4)$/i.test(a.pathname) && a.pathname !== location.pathname && !no.test(t + a.pathname) }); const a = all[${r} % (all.length || 1)]; return a ? JSON.stringify([a.textContent, a.href]) : "" })()`);
    if (!t) return scroll(q, i);
    const [words, url] = JSON.parse(t); await q("navigate", { url, wait: "commit", t: 12000 }); return `followed the link "${short(words)}"`;
  },
];

if (process.env.PLASMA_WALL) await main();
