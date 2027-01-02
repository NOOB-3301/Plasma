// Crawls a made-up site of 1,000 pages and checks that none is lost.
//   node tools/check-crawl.mjs [pages]      uses $PLASMA, else the program in dist/
// The site has links, a sitemap, robots.txt, redirects, a loop, missing and broken pages, a page that is slow, one that
// answers 503 once, a file, and scripts that add text. The browser process is killed in the middle, and the whole crawl once.
import http from "node:http";
import { spawn, execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const N = Number(process.argv[2] ?? 1000);
const plasma = process.env.PLASMA ?? path.resolve(`dist/plasma-${process.platform === "darwin" ? "darwin-arm64" : "linux-x64"}`);
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "plasma-crawl-"));
const hits = new Map();
const page = (n) => `<!doctype html><title>Page ${n}</title><link rel=stylesheet href=/s.css><nav><a href=/p/0>Home</a></nav><main><h1>Page ${n}</h1><p>${"Some words about it. ".repeat(20)}</p><p id=s></p>
<a href="/p/${n * 2 + 1}">a</a> <a href="/p/${n * 2 + 2}/#x">b</a> <a href="/old/${n}">old</a>${n === 3 ? "<a href=/missing>m</a><a href=/broken>b</a><a href=/private/x>p</a><a href=/doc.pdf>f</a><a href=/download>d</a><a href=/slow>s</a><a href=/busy>b</a><a href=/loop>l</a><a href=http://other.test/>o</a>" : ""}</main><script src=/s.js></script>`;
const server = http.createServer((q, r) => {
  const u = new URL(q.url, "http://x");
  hits.set(u.pathname, (hits.get(u.pathname) ?? 0) + 1);
  const send = (status, body, type = "text/html", more = {}) => { r.writeHead(status, { "content-type": type, ...more }); r.end(body); };
  const m = u.pathname.match(/^\/(p|old)\/(\d+)\/?$/);
  if (u.pathname === "/") return send(302, "", "text/html", { location: "/p/0" });
  if (m && Number(m[2]) < N) return m[1] === "p" ? send(200, page(Number(m[2]))) : Number(m[2]) < 20 ? send(301, "", "text/html", { location: `/p/${m[2]}` }) : send(200, page(Number(m[2])).replace("<main>", "<main>Old "));
  if (u.pathname === "/robots.txt") return send(200, "User-agent: *\nDisallow: /private\nDisallow: /old/2\nSitemap: http://" + q.headers.host + "/nothing\nSitemap: http://" + q.headers.host + "/map.xml\n", "text/plain");
  if (u.pathname === "/map.xml") return send(200, `<urlset><url><loc>http://${q.headers.host}/only-in-map</loc></url></urlset>`, "application/xml");
  if (u.pathname === "/only-in-map") return send(200, "<title>Map</title><main><h1>Only in the map</h1></main>");
  if (u.pathname === "/s.css") return send(200, "body{color:#222}", "text/css");
  if (u.pathname === "/s.js") return send(200, "document.getElementById('s').textContent='From a script'", "text/javascript");
  if (u.pathname === "/broken") return send(500, "no");
  if (u.pathname === "/busy" && hits.get("/busy") === 1) return send(503, "later", "text/html", { "retry-after": "1" });
  if (u.pathname === "/busy") return send(200, "<title>Busy</title><h1>Not busy now</h1>");
  if (u.pathname === "/slow") return void setTimeout(() => send(200, "<title>Slow</title><h1>Slow</h1>"), 1500);
  if (u.pathname === "/loop") return send(302, "", "text/html", { location: "/loop" });
  if (u.pathname === "/download") return send(200, "x".repeat(1e6), "application/zip");
  send(404, "missing");
});
await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
const base = `http://127.0.0.1:${server.address().port}`;
const out = path.join(dir, "site");
// Every old/2.. address is forbidden, /p/0..N-1 and the other old/ ones are pages.
const old = (n) => n >= 20 && !String(n).startsWith("2");
const want = new Set(["/only-in-map", "/busy", "/slow"]);
for (let n = 0; n < N; n++) { want.add(`/p/${n}`); if (old(n)) want.add(`/old/${n}`); }

const lines = () => fs.readFileSync(path.join(out, "crawl.jsonl"), "utf8").split("\n").flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } });
const saved = () => { try { return lines().filter((l) => l.page).length; } catch { return 0; } };
const inner = (pid) => { try { return execFileSync("pgrep", ["-P", String(pid)], { encoding: "utf8" }).split("\n").filter(Boolean).map(Number).filter((p) => execFileSync("ps", ["-o", "args=", "-p", String(p)], { encoding: "utf8" }).includes("--inner")); } catch { return []; } };
const rss = (pid) => { try { return Number(execFileSync("ps", ["-o", "rss=", "-p", String(pid)], { encoding: "utf8" })) / 1024; } catch { return 0; } };
const memory = [];
let sent = false;
function crawl(during) {
  return new Promise((done) => {
    const p = spawn(plasma, ["crawl", base, "-o", out, "--limit", String(N * 3)], { stdio: ["ignore", "pipe", "inherit"] });
    let text = "";
    p.stdout.on("data", (d) => (text += d));
    const t = setInterval(() => { const k = inner(p.pid)[0]; if (k) { const mb = rss(k); memory.push([saved(), Math.round(mb)]); if (mb > 900) { console.log("too much memory:", mb); process.kill(k, "SIGKILL"); } } during?.(p); }, 250);
    p.on("exit", (code, signal) => { clearInterval(t); done({ code, signal, text }); });
  });
}
const t0 = Date.now();
const first = await crawl((p) => {
  const n = saved();
  if (!sent && n > N / 5) { sent = true; const k = inner(p.pid)[0]; if (k) process.kill(k, "SIGKILL"); }
  // Only once the outer process has written down that the browser died.
  else if (n > N / 2 && lines().some((l) => l.crashed)) p.kill("SIGKILL");
});
await new Promise((ok) => setTimeout(ok, 1500));
const orphans = execFileSync("ps", ["-axo", "args="], { encoding: "utf8" }).split("\n").filter((l) => l.includes(out) && l.includes("--inner")).length;
const half = saved();
const second = await crawl();
const secs = (Date.now() - t0) / 1000;
server.close();

const all = lines();
const pages = all.filter((l) => l.page);
const got = new Set(pages.map((l) => new URL(l.page).pathname.replace(/\/$/, "")));
const failed = new Map(all.filter((l) => l.failed).map((l) => [new URL(l.failed).pathname, l.error]));
const skipped = new Map(all.filter((l) => l.skipped).map((l) => [new URL(l.skipped).pathname, l.why]));
let bad = 0;
const check = (what, ok, more = "") => { console.log(`${ok ? "ok     " : "failed "} ${what}${ok ? "" : ` ${more}`}`); if (!ok) bad++; };
const lost = [...want].filter((x) => !got.has(x));
const extra = [...got].filter((x) => !want.has(x));
check("the first run was stopped half way", first.signal === "SIGKILL" && half < want.size, `${JSON.stringify(first)} ${half}`);
check("no browser process stayed behind", orphans === 0, orphans);
check("the browser's death is in the journal", all.some((l) => l.crashed));
check(`all ${want.size} pages are there`, lost.length === 0, `missing ${lost.length}: ${lost.slice(0, 10)}`);
check("and no others", extra.length === 0, extra.slice(0, 10));
check("each once", pages.length === got.size && new Set(pages.map((l) => l.file)).size === pages.length, `${pages.length} lines for ${got.size}`);
check("every file has its page", pages.every((l) => { const t = fs.readFileSync(path.join(out, l.file), "utf8"); return t.includes(`url: ${JSON.stringify(l.page)}`) && (!l.page.includes("/p/") || (t.includes("From a script") && !t.includes("[Home]"))); }));
check("failures are told", failed.get("/missing") === "status 404" && failed.get("/broken") === "status 500" && failed.has("/loop") && second.text.includes("/missing: status 404"), JSON.stringify([...failed]));
check("a sitemap that isn't there is told", second.text.includes("/nothing: status 404"));
check("nothing else failed", [...failed.keys()].every((x) => ["/missing", "/broken", "/loop"].includes(x) || /^\/p\/|^\/old\//.test(x) && Number(x.split("/")[2]) >= N), JSON.stringify([...failed].slice(0, 9)));
check("robots.txt is kept", !hits.has("/private/x") && ![...hits.keys()].some((x) => /^\/old\/2/.test(x)) && skipped.get("/private/x") === "robots.txt");
check("files are left alone", !hits.has("/doc.pdf") && skipped.has("/doc.pdf") && skipped.has("/download") && !fs.existsSync("plasma-downloads"));
const late = memory.filter(([n]) => n > 100).map(([, m]) => m);
console.log(`${pages.length} pages in ${secs.toFixed(1)} s, browser process ${Math.min(...late)} to ${Math.max(...late)} MB after the first 100 pages`);
console.log(memory.filter((_, i) => i % Math.ceil(memory.length / 20) === 0).map(([n, m]) => `${n}:${m}`).join(" "));
console.log(second.text.split("\n").slice(0, 2).join("\n"));
if (!bad) fs.rmSync(dir, { recursive: true }); else console.log(`kept ${dir}`);
process.exit(bad ? 1 : 0);
