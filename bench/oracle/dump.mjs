// Dumps a page from Playwright's headless Chromium in the shape of FORMAT.md.
//   node oracle/dump.mjs <url> [--steps '<json>'] [--viewport 1280x720] [--out file.json.gz]
import { readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { gzipSync } from "node:zlib";

const COLLECT = readFileSync(join(import.meta.dirname, "collect.js"), "utf8").replace(/^\/\/.*\n/, "");
const SKIP = new Set("generic none presentation paragraph strong emphasis time code mark superscript subscript insertion deletion blockquote caption legend label".split(" "));

export async function dump(browser, url, { steps = [], viewport = [1280, 720] } = {}) {
  const context = await browser.newContext({ viewport: { width: viewport[0], height: viewport[1] }, reducedMotion: "reduce", locale: "en-US", timezoneId: "UTC" });
  try {
    const page = await context.newPage();
    const strip = (u) => { const at = new URL(u); return at.origin === new URL(url).origin ? at.pathname + at.search : u; };
    const console_ = [], sent = new Map();
    page.on("console", (m) => console_.push({ level: { warning: "warning", error: "error", debug: "debug" }[m.type()] ?? "info", text: m.text().replaceAll(new URL(url).origin, "") }));
    page.on("pageerror", (e) => console_.push({ level: "error", text: `${e.name}: ${e.message}` }));
    page.on("request", (r) => sent.set(r, { method: r.method(), url: strip(r.url()), status: 0, type: r.resourceType() }));
    page.on("response", (r) => { const s = sent.get(r.request()); if (s) s.status = r.status(); });
    await page.goto(url, { waitUntil: "load" });
    const quiet = () => page.waitForLoadState("networkidle", { timeout: 3000 }).catch(() => {}); // a live stream never goes quiet
    await quiet();
    for (const [what, a, b] of steps) {
      if (what === "click") await page.click(a);
      else if (what === "fill") await page.fill(a, b);
      else if (what === "press") await page.keyboard.press(a);
      else if (what === "select") await page.selectOption(a, b);
      else if (what === "hover") await page.hover(a);
      else if (what === "scroll") await page.evaluate((y) => scrollTo(0, y), a);
      else if (what === "wait") await page.waitForSelector(a, { state: "visible" });
      else if (what === "sleep") await page.waitForTimeout(a);
      else throw new Error(`unknown step ${what}`);
      if (what !== "sleep") await page.waitForTimeout(100);
    }
    if (steps.length) await quiet();
    await page.evaluate(async () => { await document.fonts.ready; for (const a of document.getAnimations()) try { a.finish(); } catch {} });
    const shot = await page.screenshot({ caret: "hide" });
    const seen = await page.evaluate(`(${COLLECT})()`);
    await addRoles(await context.newCDPSession(page), seen.elements);
    return { shot, data: { format: 1, browser: `chromium ${browser.version()}`, ...seen, console: console_, network: [...sent.values()] } };
  } finally { await context.close(); }
}

/** Chromium's own accessibility tree, matched to our elements by document order. */
async function addRoles(cdp, elements) {
  const ids = [];
  const walk = (n) => { if (n.nodeType === 1) ids.push(n.backendNodeId); for (const c of n.children ?? []) walk(c); };
  walk((await cdp.send("DOM.getDocument", { depth: -1 })).root);
  if (ids.length !== elements.length) throw new Error(`the page changed while it was read: ${ids.length} and ${elements.length} elements`);
  const at = new Map(ids.map((id, i) => [id, elements[i]]));
  for (const n of (await cdp.send("Accessibility.getFullAXTree")).nodes) {
    const el = at.get(n.backendDOMNodeId), role = n.role?.value === "image" ? "img" : n.role?.value;
    if (!el || n.ignored || !role || SKIP.has(role) || !/^[a-z]+$/.test(role)) continue;
    el.role = role;
    if (n.name?.value) el.name = n.name.value;
    const states = {};
    for (const { name, value: { value } } of n.properties ?? []) {
      if (name === "checked" || name === "pressed") states[name] = value === "mixed" ? "mixed" : value === true || value === "true";
      else if (name === "expanded" || name === "selected") states[name] = value === true;
      else if (name === "level") states.level = value;
      else if ((name === "disabled" || name === "focused" || name === "required") && value === true) states[name] = true;
      else if (name === "invalid" && value !== "false" && value !== false) states.invalid = true;
    }
    if (Object.keys(states).length) el.states = states;
  }
}

export function save(file, { data, shot }) {
  const picture = basename(file).replace(/\.json(\.gz)?$/, ".png");
  const text = JSON.stringify({ ...data, screenshot: picture });
  writeFileSync(file, file.endsWith(".gz") ? gzipSync(text, { level: 9 }) : text);
  writeFileSync(join(dirname(file), picture), shot);
}

if (process.argv[1] === import.meta.filename) {
  const arg = (name) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? undefined : process.argv[i + 1]; };
  const { chromium } = await import("playwright");
  const browser = await chromium.launch();
  const got = await dump(browser, process.argv[2], { steps: JSON.parse(arg("steps") ?? "[]"), viewport: (arg("viewport") ?? "1280x720").split("x").map(Number) });
  await browser.close();
  if (arg("out")) save(arg("out"), got); else console.log(JSON.stringify(got.data));
}
