// Writes pkg/jslib/date/zones.blood, the English names of time zones, from the data in the running node:
// `node tools/zone-names.js`. Reads the list of zones and their aliases from /usr/share/zoneinfo.
const fs = require('fs');
const path = require('path');

const root = '/usr/share/zoneinfo';
const all = new Set(['UTC', 'GMT']);
(function walk(d) {
  for (const e of fs.readdirSync(path.join(root, d), { withFileTypes: true })) {
    const n = d ? d + '/' + e.name : e.name;
    if (e.isDirectory()) { if (!/^(posix|right)$/.test(n)) walk(n); } else if (/^[A-Z]/.test(e.name)) all.add(n);
  }
})('');

const year = 2026;
const name = (z, t, style) => new Intl.DateTimeFormat('en-US', { timeZone: z, timeZoneName: style }).formatToParts(t).find(p => p.type === 'timeZoneName').value;
const minutes = (z, t) => {
  const m = name(z, t, 'longOffset').match(/GMT(?:([+-])(\d\d):(\d\d))?/);
  return m[1] ? (m[1] === '-' ? -1 : 1) * (m[2] * 60 + +m[3]) : 0;
};
const plain = s => /^GMT[+-]/.test(s) ? '' : s;

const zones = new Map(); // canonical name -> { key, aliases }
for (const z of [...all].sort()) {
  let canonical;
  try { canonical = new Intl.DateTimeFormat('en-US', { timeZone: z }).resolvedOptions().timeZone; } catch { continue; }
  if (!zones.has(canonical)) {
    const at = [0, 3, 6, 9].map(m => Date.UTC(year, m, 15));
    const off = at.map(t => minutes(canonical, t));
    const lo = at[off.indexOf(Math.min(...off))], hi = at[off.indexOf(Math.max(...off))];
    const dst = Math.max(...off) !== Math.min(...off);
    // A zone that gave up daylight time still needs its name for past dates.
    let past = /Casablanca|El_Aaiun/.test(canonical) ? 'Western European Summer Time' : canonical === 'Europe/Istanbul' ? 'Türkiye Summer Time' : '';
    for (let y = year; y >= 1970 && !past && !dst; y--) for (const m of [0, 6]) {
      const n = name(canonical, Date.UTC(y, m, 15), 'long');
      if (/ (Summer|Daylight) Time$/.test(n)) past = n;
    }
    const key = [name(canonical, lo, 'long'), dst ? name(canonical, hi, 'long') : past, name(canonical, lo, 'short'), dst ? name(canonical, hi, 'short') : ''].map(plain).join('|');
    zones.set(canonical, { key, aliases: [] });
  }
  if (z !== canonical) zones.get(canonical).aliases.push(z);
}
const groups = new Map();
for (const [z, { key, aliases }] of zones) {
  if (!groups.has(key)) groups.set(key, []);
  groups.get(key).push([z, ...aliases].join('~'));
}
const lines = [...groups].map(([k, l]) => k + '|' + l.join(','));
let text = `/// English time zone names, written by tools/zone-names.js. Don't edit by hand.
namespace jslib.date

/// Each entry: standard name, daylight name, their short forms, then the zones that use them. After
/// a zone come its aliases, each behind a \`~\`. An empty name prints as an offset.
const ZONE_NAMES: [str; ${lines.length}] = [
`;
for (const l of lines) text += `    "${l}",\n`;
const out = path.join(__dirname, '../pkg/jslib/date');
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'zones.blood'), text + ']\n');
console.log(zones.size, 'zones', lines.length, 'groups', lines.join('').length, 'bytes');
