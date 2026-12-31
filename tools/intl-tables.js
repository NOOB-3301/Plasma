// Writes pkg/jslib/intl/tables.blood: English currency, unit, date and relative-time wording, read off
// the running node, which has the full ICU data. `node tools/intl-tables.js`
const fs = require('fs');
const path = require('path');

const LOCALES = ['en-US', 'en-GB', 'en-IN'];
const UNITS = ('acre bit byte celsius centimeter day degree fahrenheit fluid-ounce foot gallon gigabit gigabyte gram hectare hour inch '
  + 'kilobit kilobyte kilogram kilometer liter megabit megabyte meter microsecond mile mile-scandinavian milliliter millimeter '
  + 'millisecond minute month nanosecond ounce percent petabyte pound second stone terabit terabyte week yard year').split(' ');
const WIDTHS = ['short', 'long', 'narrow'];

let text = `/// English wording for Intl, written by tools/intl-tables.js. Don't edit by hand.\nnamespace jslib.intl\n\n`;
const esc = s => s.replace(/[\\"$\u007f-\uffff]/g, c => c === '$' ? '$$' : c === '\\' || c === '"' ? '\\' + c : `\\u{${c.charCodeAt(0).toString(16)}}`);
const list = (name, doc, items) => {
  text += `/// ${doc}\nconst ${name}: [str; ${items.length}] = [\n` + items.map(s => `    "${esc(s)}",\n`).join('') + ']\n\n';
};
// One string per locale; the later ones hold only what differs from the first.
const perLocale = (name, doc, keys, make) => {
  const base = new Map(keys.map(k => [k, make(LOCALES[0], k)]));
  list(name, doc, LOCALES.map((l, i) => keys.map(k => [k, make(l, k)]).filter(([k, v]) => i === 0 || v !== base.get(k)).map(([k, v]) => k + '|' + v).join(';')));
};

const part = (l, o, v, type) => new Intl.NumberFormat(l, o).formatToParts(v).find(p => p.type === type).value;
perLocale('CURRENCIES', 'For en-US, en-GB and en-IN: `code|digits|symbol|narrow symbol|name|plural`, joined by `;`. An empty symbol\n/// is the code, an empty narrow one is the symbol, an empty plural adds `s`. The later locales list only changes.',
  Intl.supportedValuesOf('currency'), (l, c) => {
    const get = (d, v, x) => part(l, { style: 'currency', currency: c, currencyDisplay: d, ...x }, v, 'currency');
    const symbol = get('symbol', 1), narrow = get('narrowSymbol', 1);
    const one = get('name', 1, { maximumFractionDigits: 0, minimumFractionDigits: 0 }), many = get('name', 2);
    const digits = new Intl.NumberFormat(l, { style: 'currency', currency: c }).resolvedOptions().maximumFractionDigits;
    return [digits, symbol === c ? '' : symbol, narrow === symbol ? '' : narrow, one, many === one + 's' ? '' : many].join('|');
  });

const unit = (l, u, d, v) => new Intl.NumberFormat(l, { style: 'unit', unit: u, unitDisplay: d }).format(v).replace(String(v), '');
perLocale('UNITS', 'Text after a number: `unit|short one|other|per|long one|other|per|narrow one|other|per`. The `per` form follows\n/// another unit, as in `km/h`.',
  UNITS, (l, u) => WIDTHS.map(d => {
    const probe = u === 'gram' ? 'meter' : 'gram';
    return [unit(l, u, d, 1), unit(l, u, d, 2), unit(l, `${probe}-per-${u}`, d, 2).replace(unit(l, probe, d, 2), '')].join('|');
  }).join('|'));
const odd = [];
for (const a of UNITS) for (const b of UNITS) {
  if (a === b || a === 'percent') continue;
  const u = `${a}-per-${b}`;
  const v = LOCALES.map(l => WIDTHS.map(d => {
    const rule = v => unit(l, a, d, v) + unit(l, `${b === 'gram' ? 'meter' : 'gram'}-per-${b}`, d, 2).replace(unit(l, b === 'gram' ? 'meter' : 'gram', d, 2), '');
    const got = [1, 2].map(v => unit(l, u, d, v));
    return got[0] === rule(1) && got[1] === rule(2) ? '|' : got.join('|');
  }).join('|'));
  if (v.some(x => /[^|]/.test(x))) odd.push(u + '|' + v.join('|'));
}
list('ODD_UNITS', 'Pairs of units with a name of their own: `unit`, then for each locale `short one|other|long one|other|narrow\n/// one|other`, empty when the usual rule gives it.', odd);

// Date patterns. Fields: W weekday, Y year, M month, D day, G era; lower case is two digits.
const at = new Date(Date.UTC(2020, 0, 4, 12));
const letter = p => ({ weekday: 'W', year: 'Y', era: 'G', month: p.value === '01' || p.value === '02' ? 'm' : 'M', day: /^0/.test(p.value) ? 'd' : 'D' })[p.type];
const END = { W: '1', Y: '2', M: '3', D: '4', m: '5', d: '6', G: '7' };
const encode = parts => parts.map(p => p.type === 'literal' ? p.value : p.source === 'endRange' ? END[letter(p)] : letter(p)).join('');
const combos = [];
for (const G of [0, 1]) for (const W of [0, 1]) for (const Y of [0, 1]) for (const M of [0, 1, 2, 3]) for (const D of [0, 1]) combos.push({ G, W, Y, M, D });
const options = c => ({ timeZone: 'UTC', ...(c.G && { era: 'short' }), ...(c.W && { weekday: 'long' }), ...(c.Y && { year: 'numeric' }), ...(c.M && { month: ['', 'numeric', 'short', 'long'][c.M] }), ...(c.D && { day: 'numeric' }) });
list('DATE_PATTERNS', 'Patterns by locale, joined by `;`, in the order era, weekday, year, month (none, number, short, long), day.\n/// W weekday, Y year, M month, D day, G era; `m` and `d` take two digits.',
  LOCALES.map(l => combos.map(c => c.G + c.W + c.Y + c.M + c.D ? encode(new Intl.DateTimeFormat(l, options(c)).formatToParts(at)) : '').join(';')));
list('RANGE_PATTERNS', 'The same without the era, each three times: when the year, the month or only the day differs. Digits 1 to 6\n/// are W, Y, M, D, m and d of the end date.',
  LOCALES.map(l => combos.filter(c => !c.G).map(c => {
    if (!(c.W + c.Y + c.M + c.D)) return ';;';
    const f = new Intl.DateTimeFormat(l, options(c));
    return [new Date(Date.UTC(2021, 1, 5, 12)), new Date(Date.UTC(2020, 1, 5, 12)), new Date(Date.UTC(2020, 0, 5, 12))].map(e => {
      const parts = f.formatRangeToParts(at, e);
      return parts.some(p => p.source !== 'shared') ? encode(parts) : '';
    }).join(';');
  }).join(';')));

const RELATIVE = ['second', 'minute', 'hour', 'day', 'week', 'month', 'quarter', 'year'];
perLocale('RELATIVE', 'For each unit and style: `past one|past other|future one|future other|last|this|next` around `#`.',
  RELATIVE.flatMap(u => ['long', 'short', 'narrow'].map(s => u + '-' + s)), (l, k) => {
    const [u, s] = k.split('-');
    const f = new Intl.RelativeTimeFormat(l, { style: s, numeric: 'always' }), a = new Intl.RelativeTimeFormat(l, { style: s, numeric: 'auto' });
    return [f.format(-1, u), f.format(-2, u), f.format(1, u), f.format(2, u)].map(x => x.replace(/\d/, '#')).concat([-1, 0, 1].map(v => { const x = a.format(v, u); return /\d/.test(x) ? '' : x; })).join('|');
  });

// Collation. Every sortable character of the Latin and punctuation blocks, grouped by primary weight.
{
  const strict = new Intl.Collator('en'), base = new Intl.Collator('en', { sensitivity: 'base' }), accent = new Intl.Collator('en', { sensitivity: 'accent' });
  const chars = [];
  for (const [a, b] of [[1, 0x250], [0x2000, 0x2070], [0x20a0, 0x20c1]]) for (let i = a; i < b; i++) chars.push(String.fromCharCode(i));
  const whole = chars.filter(c => c.normalize('NFD') === c && strict.compare(c, '') !== 0).sort(strict.compare);
  const words = [];
  let first = '';
  for (const c of whole) {
    const same = first && base.compare(first, c) === 0;
    if (!same) { if (first) words.push(0); first = c; }
    words.push(c.charCodeAt(0) | (same ? accent.compare(first, c) ? 2 : 1 : 0) << 14);
  }
  const numbers = (name, doc, l) => {
    text += `/// ${doc}\nconst ${name}: [u16; ${l.length}] = [\n`;
    for (let i = 0; i < l.length; i += 20) text += '    ' + l.slice(i, i + 20).join(', ') + ',\n';
    text += ']\n\n';
  };
  numbers('COLLATION', 'Characters in sorting order; 0 separates those that differ in more than accent and case. The top two bits:\n/// 1 differs from the first of its group in case or form, 2 in accent.', words);
  const marks = [];
  for (let i = 0x300; i < 0x370; i++) { const c = String.fromCharCode(i); if (c.normalize('NFD') === c && strict.compare('a' + c, 'a') !== 0) marks.push(c); }
  numbers('MARK_ORDER', 'Combining accents from lightest to heaviest.', marks.sort((x, y) => strict.compare('a' + x, 'a' + y)).map(c => c.charCodeAt(0)));
}

const out = path.join(__dirname, '../pkg/jslib/intl');
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'tables.blood'), text.trimEnd() + '\n');
console.log(text.length, 'bytes', odd.length, 'odd units');
