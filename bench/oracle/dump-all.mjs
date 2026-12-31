// Dumps every page of pages.mjs from Chromium into oracle/dumps/. `--only shop-` keeps names that start with it.
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";
import { startApps } from "./apps.mjs";
import { dump, save } from "./dump.mjs";
import { PAGES } from "./pages.mjs";
const i = process.argv.indexOf("--only"), only = i < 0 ? "" : process.argv[i + 1];
const pages = PAGES.filter(([name]) => name.startsWith(only)), out = join(import.meta.dirname, "dumps");
mkdirSync(out, { recursive: true });
const { urls, stop } = await startApps(pages.map(([, app]) => app));
const browser = await chromium.launch();
try {
  for (const [name, app, path, steps] of pages) {
    const got = await dump(browser, urls[app] + path, { steps });
    save(join(out, `${name}.json.gz`), got);
    console.log(`${name.padEnd(26)} ${got.data.elements.length} elements, ${got.data.console.length} console lines`);
  }
} finally { await browser.close(); await stop(); }
