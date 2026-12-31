// Compares two dumps, or two directories of them, by FORMAT.md:
//   node oracle/compare.mjs <expected> <actual> [--worst 10] [--px 1] [--min 0.95]
// Prints the share of elements whose box is within a pixel, then the worst boxes, each with the part of the error that
// did not come from its parent, so that the first cause is near the top. Exit code 1 below --min (default: never).
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
const load = (file) => { const b = readFileSync(file); return JSON.parse(b[0] === 0x1f ? gunzipSync(b) : b); };

export function compare(want, got, { px = 1 } = {}) {
  const have = new Map(got.elements.map((e) => [e.path, e])), errors = new Map();
  const r = { elements: 0, within: 0, missing: [], extra: 0, boxes: [], text: [], a11y: [], hit: [], styles: new Map() };
  const seen = new Set();
  for (const e of want.elements) {
    const g = have.get(e.path);
    if (!g || g.tag !== e.tag) { r.missing.push(`${e.path} <${e.tag}>`); r.elements += e.rect ? 1 : 0; continue; }
    seen.add(e.path);
    if (e.rect || g.rect) {
      r.elements++;
      const d = e.rect && g.rect ? e.rect.map((v, i) => g.rect[i] - v) : null;
      errors.set(e.path, d);
      const off = d ? Math.max(...d.map(Math.abs)) : Infinity;
      if (off <= px) r.within++;
      else {
        const up = errors.get(e.path.slice(0, Math.max(0, e.path.lastIndexOf("/")))) ?? [0, 0, 0, 0];
        const own = d ? Math.max(Math.abs(d[0] - up[0]), Math.abs(d[1] - up[1]), Math.abs(d[2]), Math.abs(d[3])) : Infinity;
        r.boxes.push({ at: `${e.path} <${e.tag}${e.id ? ` id=${e.id}` : ""}>`, text: e.text?.slice(0, 30), want: e.rect, got: g.rect, off, own });
      }
    }
    if ((e.text ?? "") !== (g.text ?? "") || (e.value ?? "") !== (g.value ?? "")) r.text.push(`${e.path} <${e.tag}> want ${JSON.stringify(e.text ?? e.value)} got ${JSON.stringify(g.text ?? g.value)}`);
    const tell = (x) => JSON.stringify([x.role ?? null, x.name ?? "", Object.fromEntries(Object.entries(x.states ?? {}).sort())]);
    if (tell(e) !== tell(g)) r.a11y.push(`${e.path} <${e.tag}> want ${tell(e)} got ${tell(g)}`);
    if (e.hit !== g.hit) r.hit.push(`${e.path} <${e.tag}> want ${e.hit} got ${g.hit}`);
    if (e.style !== undefined && g.style !== undefined) {
      const a = want.styles[e.style], b = got.styles[g.style];
      for (const p in a) if (!same(a[p], b[p])) { const m = r.styles.get(p) ?? { count: 0, first: `${e.path} <${e.tag}> want ${a[p]} got ${b[p]}` }; m.count++; r.styles.set(p, m); }
    }
  }
  r.extra = got.elements.filter((e) => !seen.has(e.path)).length;
  r.boxes.sort((a, b) => b.own - a.own || b.off - a.off);
  r.console = JSON.stringify(want.console) === JSON.stringify(got.console) ? 0 : 1;
  return r;
}
/** Equal up to a pixel in each number: used values depend on the layout, which has its own check. */
function same(a, b) {
  if (a === b) return true;
  if (typeof a !== "string" || typeof b !== "string") return false;
  const number = /-?\d+(?:\.\d+)?px/g, x = a.match(number) ?? [], y = b.match(number) ?? [];
  return x.length > 0 && x.length === y.length && a.replace(number, "") === b.replace(number, "") && x.every((v, i) => Math.abs(parseFloat(v) - parseFloat(y[i])) <= 1);
}

if (process.argv[1] === import.meta.filename) {
  const arg = (name, or) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? or : Number(process.argv[i + 1]); };
  const [a, b] = process.argv.slice(2), worst = arg("worst", 10), px = arg("px", 1), min = arg("min", 0);
  const many = statSync(a).isDirectory();
  const find = (dir, name) => [`${name}.json.gz`, `${name}.json`].map((f) => join(dir, f)).find(existsSync);
  const names = many ? readdirSync(a).filter((f) => /\.json(\.gz)?$/.test(f)).map((f) => f.replace(/\.json(\.gz)?$/, "")) : [""];
  let all = 0, good = 0, low = false;
  for (const name of names) {
    const file = many ? find(b, name) : b;
    if (!file) { console.log(`${name}: no dump`); low = true; continue; }
    const r = compare(load(many ? find(a, name) : a), load(file), { px });
    const share = r.elements ? r.within / r.elements : 1;
    all += r.elements; good += r.within; low ||= share < min;
    console.log(`${many ? `${name}: ` : ""}${(share * 100).toFixed(1)}% of ${r.elements} boxes within ${px} px; ${r.missing.length} missing, ${r.extra} extra elements; differ: ${r.text.length} texts, ${r.a11y.length} roles or names, ${r.hit.length} hit tests, ${r.styles.size} style properties${r.console ? ", console" : ""}`);
    if (many && process.argv.indexOf("--worst") < 0) continue;
    for (const x of r.boxes.slice(0, worst)) console.log(`  ${x.off === Infinity ? "box" : x.off.toFixed(1) + " px"}  (own ${x.own === Infinity ? "-" : x.own.toFixed(1)})  ${x.at} ${x.text ? JSON.stringify(x.text) : ""}  want ${JSON.stringify(x.want)} got ${JSON.stringify(x.got)}`);
    for (const [title, list] of [["missing", r.missing], ["text", r.text], ["role or name", r.a11y], ["hit test", r.hit]]) for (const l of list.slice(0, worst)) console.log(`  ${title}: ${l}`);
    for (const [p, m] of [...r.styles].sort((x, y) => y[1].count - x[1].count).slice(0, worst)) console.log(`  style ${p}: ${m.count} elements, first ${m.first}`);
  }
  if (many) console.log(`all: ${all ? ((good / all) * 100).toFixed(1) : 0}% of ${all} boxes within ${px} px`);
  process.exit(low ? 1 : 0);
}
