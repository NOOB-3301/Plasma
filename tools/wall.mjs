// Shows every Plasma tab of a command live, as a wall of small pictures in one window.
//   node tools/wall.mjs [--port 4300] [--no-open] -- npx e2e run --workers 52
// The command and all it starts get PLASMA_WALL, the folder where tabs leave their pictures. The wall stays up after
// the command ends; Ctrl-C closes it.
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const at = process.argv.indexOf("--"), own = at < 0 ? process.argv.slice(2) : process.argv.slice(2, at), command = at < 0 ? [] : process.argv.slice(at + 1);
if (!command.length) { console.error("usage: node tools/wall.mjs [--port 4300] [--no-open] -- command ..."); process.exit(2); }
const port = own.includes("--port") ? Number(own[own.indexOf("--port") + 1]) : 4300;
const dir = mkdtempSync(join(tmpdir(), "plasma-wall-"));
const seen = new Map(); // name -> { m, url, title, x, y }
let ended = null;

function look() {
  const files = readdirSync(dir), there = new Set(files);
  for (const name of seen.keys()) if (!there.has(name + ".png")) seen.delete(name); // the command took it away
  for (const f of files) {
    if (!f.endsWith(".png")) continue;
    const name = f.slice(0, -4);
    try {
      const m = statSync(join(dir, f)).mtimeMs;
      if (seen.get(name)?.m === m) continue;
      const [url, title, spot] = readFileSync(join(dir, name + ".txt"), "utf8").split("\n");
      const [x, y] = spot.split(" ").map(Number);
      seen.set(name, { m, url, title, x, y });
    } catch {} // being replaced: next time
  }
}

const html = `<!doctype html><meta charset=utf-8><title>Plasma wall</title><style>
body{margin:0;background:#0c0d10;color:#d7dae0;font:12px system-ui}
header{position:sticky;top:0;z-index:2;display:flex;gap:20px;align-items:center;padding:8px 12px;background:#15171c;font-variant-numeric:tabular-nums}
header b{font-size:18px;color:#fff}input{width:160px}
main{display:grid;gap:4px;padding:4px;grid-template-columns:repeat(auto-fill,minmax(var(--w,150px),1fr))}
figure{margin:0;position:relative;background:#1b1e25;outline:2px solid transparent;animation:pop .25s;cursor:zoom-in}
figure.busy{outline-color:#3ddc84}img{display:block;width:100%;aspect-ratio:16/10;object-fit:cover;object-position:top}
figcaption{padding:2px 4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:10px;color:#9aa0ab}
i{position:absolute;width:8px;height:8px;margin:-4px;border-radius:50%;background:#ff4d5e;box-shadow:0 0 0 2px #fff8}
main.tiny figure:not(.big) figcaption{display:none}main.tiny i{display:none}figure.big{position:fixed;inset:48px 5vw 5vh;z-index:3;cursor:zoom-out;overflow:auto;box-shadow:0 0 0 100vmax #000b}
@keyframes pop{from{transform:scale(.3);opacity:0}}@media(prefers-reduced-motion:reduce){figure{animation:none}}
</style><header><span><b id=n>0</b> browsers</span><span><b id=a>0</b> working now</span><span id=s></span><span id=f style="flex:1;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;color:#ff8d7a"></span><label>size <input id=z type=range min=36 max=480 value=150></label></header><main id=w></main><script>
const tiles=new Map,$=(i)=>document.getElementById(i);let since=0;
let own=false;const size=(v)=>{$("w").style.setProperty("--w",v+"px");$("w").classList.toggle("tiny",v<90)};$("z").oninput=()=>{own=true;size($("z").value)};
// All tiles fit the window until the slider is used.
function fit(){if(own||!tiles.size)return;const W=innerWidth-8,H=innerHeight-52;let c=1;while(Math.ceil(tiles.size/c)*(W/c*.625+(W/c<90?2:22))>H&&W/c>44)c++;const v=Math.min(480,Math.floor(W/c)-5);size(v);$("z").value=v}
function tile(name){const f=document.createElement("figure");f.append(document.createElement("img"),document.createElement("figcaption"),document.createElement("i"));f.onclick=()=>f.classList.toggle("big");$("w").append(f);return f}
async function tick(){try{const r=await(await fetch("list?since="+since)).json();since=r.now;
for(const t of r.tabs){let f=tiles.get(t.name);if(!f)tiles.set(t.name,f=tile(t.name));const[img,cap,dot]=f.children;img.src="i/"+t.name+"?"+t.m;img.alt=t.title||t.url;cap.textContent=t.url.replace(/^https?:\\/\\//,"")+" "+t.title;f.last=t.m;
dot.hidden=!(t.x>=0);if(t.x>=0){dot.style.left=t.x*100+"%";dot.style.top="calc((100% - 17px)*"+t.y+")"}}
if(r.feed)$("f").textContent=r.feed.open+" open now \u00b7 "+r.feed.acts+" actions \u00b7 "+r.feed.last.map(x=>x.slice(9)).join("  |  ");const there=new Set(r.names);for(const[k,f]of tiles)if(!there.has(k)){f.remove();tiles.delete(k)}fit();let a=0;for(const f of tiles.values()){const b=Date.now()-f.last<1500;f.classList.toggle("busy",b);a+=b}
$("n").textContent=tiles.size;$("a").textContent=a;$("s").textContent=r.ended===null?"running":"finished, exit code "+r.ended}catch{$("s").textContent="wall closed"}setTimeout(tick,250)}tick()
</script>`;

const server = createServer((q, a) => {
  const u = new URL(q.url, "http://x");
  if (u.pathname === "/") return a.writeHead(200, { "content-type": "text/html" }).end(html);
  if (u.pathname === "/list") {
    look();
    const since = Number(u.searchParams.get("since")), tabs = [];
    let now = since;
    for (const [name, t] of seen) if (t.m > since) { tabs.push({ name, ...t }); now = Math.max(now, t.m); }
    return a.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify({ now, tabs, names: [...seen.keys()], ended, feed: (() => { try { return JSON.parse(readFileSync(join(dir, "feed.json"), "utf8")); } catch { return null; } })() }));
  }
  const name = u.pathname.match(/^\/i\/(\d+-\d+)$/)?.[1];
  try { const png = readFileSync(join(dir, name + ".png")); a.writeHead(200, { "content-type": "image/png", "cache-control": "no-store" }).end(png); } catch { a.writeHead(404).end(); }
});
server.on("error", (e) => { console.error(`wall: ${e.message}`); rmSync(dir, { recursive: true, force: true }); process.exit(1); });
let child;
function stop() { child?.kill(); rmSync(dir, { recursive: true, force: true }); process.exit(ended ?? 130); }
process.on("SIGINT", stop); process.on("SIGTERM", stop);
server.listen(port, "127.0.0.1", () => {
  const url = `http://127.0.0.1:${port}/`;
  console.error(`wall: ${url}`);
  if (!own.includes("--no-open")) spawn(process.platform === "darwin" ? "open" : "xdg-open", [url], { stdio: "ignore" }).on("error", () => {});
  child = spawn(command[0], command.slice(1), { stdio: "inherit", env: { ...process.env, PLASMA_WALL: dir } });
  child.on("error", (e) => { console.error(`wall: ${e.message}`); ended = 127; });
  child.on("exit", (code) => { ended = code ?? 1; console.error("wall: the command ended; Ctrl-C closes the wall"); });
});
