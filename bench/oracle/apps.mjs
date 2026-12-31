// Starts the test apps on free ports, production builds: `const { urls, stop } = await startApps(["static", "shop"])`.
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { createServer } from "node:net";
import { join } from "node:path";
import { serveDir } from "../static-server.mjs";
const APPS = join(import.meta.dirname, "../../testapp");
const freePort = () => new Promise((done) => { const s = createServer().listen(0, "127.0.0.1", () => { const { port } = s.address(); s.close(() => done(port)); }); });
export async function startApps(names, { dev = false } = {}) {
  const urls = {}, stops = [];
  const stop = async () => { for (const s of stops) await s(); };
  try {
    for (const name of new Set(names)) {
      if (name === "static") { const s = await serveDir(join(APPS, "static")); urls.static = s.url; stops.push(s.close); continue; }
      const cwd = join(APPS, name), port = await freePort(), built = { shop: "dist/index.html", next: ".next/BUILD_ID" }[name];
      if (!existsSync(join(cwd, "node_modules")) || (!dev && !existsSync(join(cwd, built)))) throw new Error(`testapp/${name} is not ready: run \`npm ci && npm run build\` there`);
      const args = { shop: dev ? ["node_modules/vite/bin/vite.js", "--port", port, "--strictPort"] : ["server.mjs", "--port", port], next: ["node_modules/next/dist/bin/next", dev ? "dev" : "start", "--port", port, "--hostname", "127.0.0.1"] }[name];
      const child = spawn(process.execPath, args.map(String), { cwd, stdio: "ignore", detached: true, env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1" } });
      const gone = new Promise((done) => child.on("exit", done));
      stops.push(async () => { try { process.kill(-child.pid, "SIGTERM"); } catch {} await gone; }); // its own group: next starts another process
      urls[name] = `http://127.0.0.1:${port}`;
      for (let i = 0; ; i++) {
        try { await fetch(`${urls[name]}/${name === "shop" ? "api/health" : "api/orders"}`); break; } catch { if (i > 300 || child.exitCode !== null) throw new Error(`testapp/${name} did not start`); await new Promise((r) => setTimeout(r, 100)); }
      }
    }
    return { urls, stop };
  } catch (e) { await stop(); throw e; }
}
