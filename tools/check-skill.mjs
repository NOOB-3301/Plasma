// See check-skill.sh.
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { startApps } from "../bench/oracle/apps.mjs";

const root = join(import.meta.dirname, ".."), file = join(root, "skill/plasma/SKILL.md"), bin = process.env.PLASMA, bad = [];
const START = "<!-- commands: written by tools/check-skill.sh --write -->\n", END = "<!-- end -->";
let text = readFileSync(file, "utf8");
const table = spawnSync(bin, ["help", "--markdown"], { encoding: "utf8" }).stdout;
if (!table?.startsWith("| Command")) { console.error(`${bin} does not answer`); process.exit(1); }
const from = text.indexOf(START) + START.length, to = text.indexOf(END), renewed = text.slice(0, from) + table + text.slice(to);
if (process.argv.includes("--write")) writeFileSync(file, (text = renewed));
if (text !== renewed) bad.push("the table of commands is old: tools/check-skill.sh --write");
// No tokenizer here: four characters a token is a little high for English, low for code.
const tokens = Math.round(text.length / 4);
if (tokens > 1500) bad.push(`about ${tokens} tokens, more than 1500`);

const { urls, stop } = await startApps(["shop"]);
const dir = mkdtempSync(join(tmpdir(), "plasma-skill-"));
const env = { ...process.env, PLASMA_SESSION: `skill-${process.pid}`, PATH: `${dir}:${process.env.PATH}` };
const sh = (line) => spawnSync("sh", ["-c", line], { cwd: dir, env, encoding: "utf8", timeout: 30_000 });
writeFileSync(join(dir, "plasma"), `#!/bin/sh\nexec "${bin}" "$@"\n`, { mode: 0o755 });
let ran = 0;
try {
  sh(`plasma open "${urls.shop}/api/test/start?as=ada&next=/products"`);
  const blocks = [...text.matchAll(/```sh\n([\s\S]*?)```/g)].flatMap((m) => m[1].trim().split("\n"));
  const inline = [...text.matchAll(/`(plasma [^`]+)`/g)].map((m) => m[1]).filter((l) => !/<\w+>|^plasma (close|log net \d)/.test(l));
  for (const line of [...blocks, ...inline]) {
    const want = Number(line.match(/#.*exit (\d)$/)?.[1] ?? 0);
    const r = sh(line.replaceAll("localhost:3000", urls.shop));
    ran++;
    if (r.status !== want) bad.push(`${line}\n    exit ${r.status}, not ${want}: ${(r.stdout + r.stderr).trim().split("\n").slice(0, 4).join("\n    ")}`);
  }
  // The name in the config must exist, once the package is built. It can't be loaded outside a project that has e2e.
  const types = join(root, "npm/plasma-e2e/dist/index.d.ts");
  if (existsSync(types) && !/\bplasma\b/.test(readFileSync(types, "utf8"))) bad.push("plasma-e2e exports no plasma()");
} finally { sh("plasma close"); await stop(); rmSync(dir, { recursive: true, force: true }); }
for (const b of bad) console.log(`FAILED ${b}`);
console.log(`${ran} commands ran, about ${tokens} tokens, ${bad.length} problems`);
process.exit(bad.length ? 1 : 0);
