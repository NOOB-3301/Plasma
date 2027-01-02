// Scores a run of wpt.mjs beside the same tests in Chrome, Firefox and Safari, and writes results/wpt.md, wpt.json and interop-2026.md.
//   node bench/conformance/report.mjs --work <folder of the run> --reference <folder> --revision <WPT commit> [--partial]
// The reference folder holds chrome.json, firefox.json and safari.json (wpt.fyi's summaries of the same WPT commit), runs.json (its /api/runs),
// interop.json (wpt.fyi's interop-data.json) and wpt-metadata (a checkout). See README.md for where each comes from.
import { readdirSync, readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const arg = (name, or) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? or : process.argv[i + 1]; };
const work = arg("work"), from = arg("reference"), revision = arg("revision"), to = arg("to", join(import.meta.dirname, "results"));
const read = (f) => JSON.parse(readFileSync(join(from, f), "utf8"));
const browsers = ["Plasma", "Chrome", "Firefox", "Safari"], runs = Object.fromEntries(read("runs.json").map((r) => [r.browser_name, r.browser_version.split(" ")[0]]));
const others = ["chrome", "firefox", "safari"].map((b) => read(`${b}.json`));
const mine = new Map(readFileSync(join(work, "results.jsonl"), "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)).map((r) => [r.test, r]));

// One form for all: whether the harness ended well, checks passed, checks seen. A picture or crash test is one check.
const ours = (r) => r.kind === "testharness" ? { ok: r.status === "OK", passed: r.passed ?? 0, seen: r.total ?? 0 } : { ok: true, passed: +(r.status === "PASS"), seen: 1, whole: true };
const theirs = (r) => !r || r.s === "S" ? undefined : r.s === "P" || r.s === "F" || (r.c[1] === 0 && r.s !== "O") ? { ok: r.s === "P" || r.s === "F", passed: +(r.s === "P"), seen: r.s === "P" || r.s === "F" ? 1 : 0 } : { ok: r.s === "O", passed: r.c[0], seen: r.c[1] };

const dirs = new Map(), kinds = new Map(), all = blank();
function blank() { return { tests: 0, checks: 0, full: [0, 0, 0, 0], passed: [0, 0, 0, 0] }; }
const ends = {};
let unmatched = 0;
for (const [test, r] of mine) {
  if (!others[0][test] || others[0][test].s === "S") { unmatched++; continue; } // not in Chrome's run: nothing to compare with
  const four = [ours(r), ...others.map((o) => theirs(o[test]))];
  // A browser that stops early never names the checks it didn't reach, so all are measured against the longest list.
  const checks = Math.max(1, ...four.map((x) => x?.seen ?? 0)), dir = test.split("/")[1];
  ends[r.status] = (ends[r.status] ?? 0) + 1;
  for (const s of [all, dirs.get(dir) ?? dirs.set(dir, blank()).get(dir), kinds.get(r.kind) ?? kinds.set(r.kind, blank()).get(r.kind)]) {
    s.tests++; s.checks += checks;
    four.forEach((x, i) => { if (!x) return; s.passed[i] += x.passed; if (x.ok && x.passed === checks) s.full[i]++; });
  }
}
const pct = (a, b) => `${(100 * a / b).toFixed(1)}%`, n = (x) => x.toLocaleString("en-US");
const row = (name, s) => `| ${name} | ${n(s.tests)} | ${s.full.map((x) => pct(x, s.tests)).join(" | ")} | ${n(s.checks)} | ${s.passed.map((x) => pct(x, s.checks)).join(" | ")} |`;
const head = (what) => `| ${what} | Tests | ${browsers.join(" | ")} | Checks | ${browsers.join(" | ")} |\n|---|--:|--:|--:|--:|--:|--:|--:|--:|--:|--:|`;
const names = { testharness: "Script tests", reftest: "Picture tests", crashtest: "Crash tests" };
const versions = `Chrome ${runs.chrome}, Firefox ${runs.firefox} and Safari ${runs.safari}`;
const plasma = arg("plasma", "0.2.0"), machine = arg("machine", ""), day = arg("day", new Date().toISOString().slice(0, 10));
mkdirSync(to, { recursive: true });
writeFileSync(join(to, "wpt.md"), `# Web Platform Tests

Plasma ${plasma}, ${day}${machine && `, ${machine}`}. WPT at commit \`${revision.slice(0, 10)}\`. The numbers of ${versions} are wpt.fyi's, from the same commit.

"Tests" counts files in which everything passed. "Checks" counts the single assertions in them; every browser is measured against the longest list
any of the four reported, so a file that stops early counts as failed from there on.

${head("Kind")}
${[...kinds].map(([k, s]) => row(names[k], s)).join("\n")}
${row("**All**", all)}

How the tests ended in Plasma: ${Object.entries(ends).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${n(v)} ${k}`).join(", ")}.
${n(unmatched)} more were run but are left out, because Chrome's run has no result for them.

## By folder

${head("Folder")}
${[...dirs].sort((a, b) => b[1].tests - a[1].tests).map(([k, s]) => row(k, s)).join("\n")}
`);
writeFileSync(join(to, "wpt.json"), JSON.stringify({ plasma, day, machine, revision, browsers: [plasma, runs.chrome, runs.firefox, runs.safari], all, kinds: Object.fromEntries(kinds), folders: Object.fromEntries(dirs), ends, unmatched }) + "\n");

// ---- Interop: the mean over a focus area's tests of the part of each that passed, as interop-scoring/main.js of results-analysis has it.

const labels = new Map(), meta = join(from, "wpt-metadata"), every = Object.keys(others[0]);
for (const f of readdirSync(meta, { recursive: true })) {
  if (!f.endsWith("META.yml")) continue;
  const dir = `/${f.slice(0, -"META.yml".length)}`;
  // One entry of the list `links` after the other; files differ in how far they indent it.
  const text = readFileSync(join(meta, f), "utf8"), indent = text.match(/^links:\s*\n( *)- /m)?.[1];
  for (const entry of indent === undefined ? [] : text.split(new RegExp(`^${indent}- `, "m")).slice(1)) {
    const label = entry.match(/^\s*label:\s*['"]?([^'"\s]+)/m)?.[1];
    if (!label) continue;
    const set = labels.get(label) ?? labels.set(label, new Set()).get(label);
    for (const [, test] of entry.matchAll(/^\s*(?:- )?test:\s*['"]?(.+?)['"]?\s*$/gm))
      if (test.endsWith("*")) { const start = dir + test.slice(0, -1); for (const e of every) if (e.startsWith(start)) set.add(e); } else set.add(dir + test);
  }
}
const score = (x) => !x ? 0 : Math.floor(1000 * (x.seen ? x.passed / x.seen : 0));
const interop = read("interop.json")["2026"], lines = [], sums = [0, 0, 0, 0];
for (const [, a] of Object.entries(interop.focus_areas)) {
  if (!a.countsTowardScore) continue;
  const tests = [...new Set(a.labels.flatMap((l) => [...labels.get(l) ?? []]))].filter((t) => others[0][t] && others[0][t].s !== "S");
  const s = [(t) => mine.has(t) ? ours(mine.get(t)) : undefined, ...others.map((o) => (t) => theirs(o[t]))].map((get) => Math.floor(tests.reduce((sum, t) => sum + score(get(t)), 0) / tests.length));
  if (!tests.length) { lines.push(`| ${a.description} | 0 | no tests found |`); continue; }
  s.forEach((x, i) => (sums[i] += x));
  lines.push(`| ${a.description} | ${n(tests.length)} | ${s.map((x) => `${(x / 10).toFixed(1)}%`).join(" | ")} |`);
}
const areas = lines.length;
writeFileSync(join(to, "interop-2026.md"), `# Interop 2026

Plasma ${plasma}, ${day}. The tests browser makers agreed to work on in 2026, scored the way the project does: for each test the part of its checks that
passed, then the mean over the tests of an area, then the mean over the areas. ${versions} are scored here by the same program from wpt.fyi's
summaries of WPT \`${revision.slice(0, 10)}\`; the official page is <https://wpt.fyi/interop-2026>.

| Focus area | Tests | ${browsers.join(" | ")} |
|---|--:|--:|--:|--:|--:|
${lines.join("\n")}
| **Mean** | | ${sums.map((x) => `**${(x / areas / 10).toFixed(1)}%**`).join(" | ")} |
`);
console.log(head("Kind") + "\n" + [...kinds].map(([k, s]) => row(names[k], s)).join("\n") + "\n" + row("All", all));
console.log(lines.join("\n"), "\n", sums.map((x) => (x / areas / 10).toFixed(1)).join(" "));
