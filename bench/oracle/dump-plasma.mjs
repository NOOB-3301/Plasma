// Dumps the pages of pages.mjs from Plasma into oracle/dumps-plasma/, for compare.mjs. Pages that need clicks
// first are skipped and named: `plasma debug dump` takes only an address, and waits until the page is at rest. `--only shop-` as in dump-all.mjs.
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { startApps } from "./apps.mjs";
import { PAGES } from "./pages.mjs";
const i = process.argv.indexOf("--only"), only = i < 0 ? "" : process.argv[i + 1];
const bin = process.env.PLASMA ?? join(import.meta.dirname, `../../dist/plasma-${process.platform}-${process.arch}`);
const pages = PAGES.filter(([name]) => name.startsWith(only)), out = join(import.meta.dirname, "dumps-plasma");
mkdirSync(out, { recursive: true });
const run = (args) => new Promise((done) => { const c = spawn(bin, args), parts = []; c.stdout.on("data", (d) => parts.push(d)); c.on("close", (code) => done({ code, text: Buffer.concat(parts).toString() })); });
const { urls, stop } = await startApps(pages.map(([, app]) => app));
let failed = 0;
try {
  for (const [name, app, path, steps] of pages) {
    if (steps.some(([what]) => what !== "wait")) { console.log(`${name.padEnd(26)} skipped: needs steps`); continue; }
    const r = await run(["debug", "dump", urls[app] + path]);
    let n = -1;
    try { n = JSON.parse(r.text).elements.length; } catch {}
    if (n < 0) { failed++; console.log(`${name.padEnd(26)} FAILED, code ${r.code}: ${r.text.split("\n")[0].slice(0, 200)}`); continue; }
    writeFileSync(join(out, `${name}.json`), r.text);
    console.log(`${name.padEnd(26)} ${n} elements`);
  }
} finally { await stop(); }
process.exit(failed ? 1 : 0);
