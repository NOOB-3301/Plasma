// Checks that a target notices every planted bug: each bug's test must pass on the clean shop and fail with the bug.
//   node testapp/bugs/run.mjs --target chromium [--only wrong-total,no-toast] [--jobs 2]
// Needs `npm ci && npm run build` in testapp/shop. Exit code 1 if a bug goes unnoticed, which is a wrong pass.
import { spawn } from "node:child_process";
import { readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
const arg = (name, or) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? or : process.argv[i + 1]; };
const target = arg("target", "chromium"), only = arg("only", "").split(",").filter(Boolean), jobs = Number(arg("jobs", 2));
const shop = join(import.meta.dirname, "../shop");
const bugs = JSON.parse(readFileSync(join(import.meta.dirname, "bugs.json"), "utf8")).filter((b) => !only.length || only.includes(b.id));
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

let runs = 0;
function e2e(test, bug) {
  const out = `.e2e-bugs/${process.pid}-${++runs}`; // e2e only writes inside its project
  return new Promise((done) => {
    const child = spawn(process.execPath, ["node_modules/e2e/dist/cli/bin.js", "run", "--target", target, "--workers", "1", "--output", out, "--trace=off", "--grep", `^${escape(test)}$`], { cwd: shop, env: { ...process.env, SHOP_BUG: bug, E2E_TELEMETRY_DISABLED: "1", NO_COLOR: "1" } });
    let text = "";
    child.stdout.on("data", (d) => (text += d)); child.stderr.on("data", (d) => (text += d));
    child.on("close", (code) => { rmSync(join(shop, out), { recursive: true, force: true }); done({ code, why: text.match(/([A-Z_]{6,}: .*)/)?.[1] ?? text.trim().split("\n").at(-1) }); });
  });
}

const clean = new Map();
for (const test of new Set(bugs.map((b) => b.test))) clean.set(test, null);
let wrong = 0;
async function pool(items, work) { const left = [...items]; await Promise.all(Array.from({ length: jobs }, async () => { while (left.length) await work(left.shift()); })); }
await pool(clean.keys(), async (test) => { const r = await e2e(test, ""); clean.set(test, r); if (r.code !== 0) { wrong++; console.log(`CLEAN FAILS  ${test}\n             ${r.why}`); } });
await pool(bugs, async (b) => {
  const r = await e2e(b.test, b.id);
  // 0: the bug went unnoticed. Above 1: the run broke, which says nothing about the bug.
  const verdict = clean.get(b.test).code !== 0 ? "no verdict" : r.code === 1 ? "caught" : r.code === 0 ? "UNNOTICED" : `BROKE (${r.code})`;
  if (verdict !== "caught" && !(target === "jsdom" && b.layout)) wrong++;
  console.log(`${verdict.padEnd(11)} ${b.id.padEnd(16)} ${b.says}\n${" ".repeat(29)}${r.why?.slice(0, 150)}`);
});
rmSync(join(shop, ".e2e-bugs"), { recursive: true, force: true });
console.log(`${target}: ${bugs.length} bugs, ${wrong} problems`);
process.exit(wrong ? 1 : 0);
