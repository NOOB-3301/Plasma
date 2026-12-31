// How many tokens an agent reads for the shop's orders page and for refunding an order, in Plasma and as Playwright's
// ARIA snapshot. The snapshot needs no browser here: Playwright's own page script runs under jsdom, on the page's real
// markup. jsdom has no layout, so what is hidden only by position or size would still be listed; nothing on this page is.
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import vm from "node:vm";
import { encode } from "gpt-tokenizer/encoding/o200k_base";
const root = join(import.meta.dirname, ".."), shopRequire = createRequire(join(root, "testapp/shop/package.json")), here = createRequire(import.meta.url);
export const count = (text) => encode(text).length;

/** The snapshot `page.ariaSnapshot({ mode })` makes. */
export async function ariaSnapshot(url, mode = "ai") {
  const { JSDOM, CookieJar } = await import(shopRequire.resolve("jsdom")).then((m) => m.default ?? m);
  // The address signs in with a cookie and redirects; jsdom keeps the jar for the page's own requests.
  const jar = new CookieJar(), first = await fetch(url, { redirect: "manual" }), to = new URL(first.headers.get("location"), url).href;
  for (const c of first.headers.getSetCookie()) jar.setCookieSync(c, url);
  const dom = await JSDOM.fromURL(to, { runScripts: "outside-only", resources: undefined, pretendToBeVisual: true, cookieJar: jar });
  const w = dom.window, cookie = jar.getCookieStringSync(to);
  w.fetch = (u, o = {}) => fetch(new URL(u, w.location.href), { ...o, headers: { ...o.headers, cookie } });
  w.matchMedia ??= () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  Object.assign(w, { Request, Response, Headers, TextEncoder, TextDecoder });
  for (const l of w.document.querySelectorAll('link[rel="stylesheet"]')) { const s = w.document.createElement("style"); s.textContent = await (await fetch(l.href)).text(); l.replaceWith(s); }
  const script = w.document.querySelector("script[src]");
  w.eval(await (await fetch(script.src)).text());
  for (let i = 0; i < 100 && !w.document.querySelector("tbody tr"); i++) await new Promise((r) => setTimeout(r, 50));
  if (!w.document.querySelector("tbody tr")) throw new Error("the shop did not start under jsdom");
  const bundle = readFileSync(here.resolve("playwright-core").replace(/index\.\w+$/, "lib/coreBundle.js"), "utf8");
  const at = bundle.indexOf("src/generated/injectedScriptSource.ts\"() {"), line = bundle.slice(at).match(/source\d+ = ('(?:[^'\\]|\\.)*');/s)[1];
  const source = vm.runInNewContext(line);
  // Boxes decide what is visible; without layout every element gets one.
  w.Element.prototype.getBoundingClientRect = () => new w.DOMRect(0, 0, 10, 10);
  w.Element.prototype.checkVisibility = function () { for (let e = this; e; e = e.parentElement) if (w.getComputedStyle(e).display === "none") return false; return true; };
  const out = w.eval(`(() => { const module = {}; ${source}
    const s = new (module.exports.InjectedScript())(window, { isUnderTest: false, sdkLanguage: "javascript", testIdAttributeName: "data-testid", stableRafCount: 1, browserName: "chromium", isUtilityWorld: false, customEngines: [] });
    return s.ariaSnapshot(document.body, { mode: ${JSON.stringify(mode)} }); })()`);
  dom.window.close();
  return typeof out === "string" ? out : out.full ?? out.text ?? JSON.stringify(out);
}
if (process.argv[1] === import.meta.filename) for (const mode of ["ai", "default"]) {
  const t = await ariaSnapshot(process.argv[2], mode);
  console.log(mode, count(t), "tokens\n" + t.slice(0, 700));
}
