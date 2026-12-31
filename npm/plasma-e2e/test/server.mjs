// Pages for the package's own tests.
import { createServer } from "node:http";
const pages = {
  "/": `<!doctype html><title>Home</title><h1>Home</h1><a href=/two>Two</a> <a href=/two target=_blank>Popup</a> <a href=/file download=report.txt>Get</a>
    <button onclick="answer.textContent = confirm('Sure?') + ' ' + prompt('Name?', 'x')">Ask</button><p id=answer></p>
    <button onclick="fetch('/api/data').then(r => r.json()).then(d => list.textContent = d.items.join(), e => list.textContent = 'failed')">Load</button><p id=list data-testid=list></p>
    <button onclick="setTimeout(() => later.textContent = 'rung ' + new Date().toISOString(), 60000)">Alarm</button><p id=later></p>
    <input aria-label=Text oninput="localStorage.text = this.value"><input type=file aria-label=File onchange="answer.textContent = this.files[0].name + this.files[0].size">
    <div id=box style="width:80px;height:20px" onmouseover="this.textContent='over'" onclick="this.textContent=event.shiftKey ? 'shift' : 'plain'">Box</div>`,
  "/two": `<!doctype html><title>Two</title><h1>Two</h1><p id=c></p><p id=s></p><script>c.textContent = document.cookie; s.textContent = localStorage.text || 'none'</script>`,
  "/canvas": `<!doctype html><title>Canvas</title><h1>Canvas</h1><button onclick="document.createElement('canvas').getContext('2d')">Draw</button>`,
};
createServer((q, r) => {
  const path = q.url.split("?")[0];
  if (path === "/api/data") return r.writeHead(200, { "content-type": "application/json" }).end('{"items":["real"]}');
  if (path === "/file") return r.writeHead(200, { "content-type": "text/plain" }).end("hello");
  r.writeHead(pages[path] ? 200 : 404, { "content-type": "text/html" }).end(pages[path] ?? "<h1>404</h1>");
}).listen(Number(process.argv[2]), "127.0.0.1");
