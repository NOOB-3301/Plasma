// Serves the production build in dist/ and the API:  node server.mjs [--port 4180]
import { createServer } from "node:http";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { createApi } from "./server/api.mjs";
const dist = join(import.meta.dirname, "dist");
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml" };
if (!existsSync(join(dist, "index.html"))) { console.error("no dist/: run `npm run build` first"); process.exit(1); }
const flag = process.argv.indexOf("--port");
const port = Number(flag > 0 ? process.argv[flag + 1] : process.env.PORT ?? 4180);
const api = createApi();
createServer((req, res) => api(req, res, async () => {
  const path = normalize(new URL(req.url, "http://shop.test").pathname);
  const file = extname(path) ? path : "/index.html"; // client routes get the page
  try {
    const body = await readFile(join(dist, file));
    res.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream", "cache-control": file.startsWith("/assets/") ? "public, max-age=31536000, immutable" : "no-cache" }).end(body);
  } catch { res.writeHead(404, { "content-type": "text/plain" }).end("not found"); }
}).catch((e) => { console.error(e); res.writeHead(500).end(); })).listen(port, "127.0.0.1", () => console.log(`http://127.0.0.1:${port}`));
