// Runs react-bench.js and micro/*.js in an engine and compares the "check" lines with expected.txt.
//   node js/run.mjs [--write] [command...]     default command: this node
import { spawnSync } from "node:child_process";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
const dir = import.meta.dirname;
const args = process.argv.slice(2), write = args[0] === "--write" && !!args.shift();
const cmd = args.length ? args : [process.execPath];
const files = ["react-bench.js", ...readdirSync(`${dir}/micro`).sort().map((f) => `micro/${f}`)];
let got = "", failed = false;
for (const f of files) {
  const r = spawnSync(cmd[0], [...cmd.slice(1), f], { cwd: dir, encoding: "utf8", timeout: 110_000 });
  const lines = (r.stdout || "").split("\n");
  console.log(`== ${f}`); for (const l of lines) if (l.startsWith("time")) console.log(l);
  if (r.status !== 0) { failed = true; console.log(`FAILED: ${r.error?.message ?? (r.stderr || "").trim().split("\n").slice(-3).join(" / ")}`); }
  got += `== ${f}\n` + lines.filter((l) => l.startsWith("check")).map((l) => l + "\n").join("");
}
if (write) writeFileSync(`${dir}/expected.txt`, got);
const want = readFileSync(`${dir}/expected.txt`, "utf8").split("\n"), have = got.split("\n");
let wrong = 0;
for (let i = 0; i < Math.max(want.length, have.length); i++) if (want[i] !== have[i] && wrong++ < 10) console.log(`DIFFERS\n  want ${want[i]}\n  got  ${have[i]}`);
console.log(wrong || failed ? `${wrong} lines differ` : "all checks match");
process.exit(wrong || failed ? 1 : 0);
