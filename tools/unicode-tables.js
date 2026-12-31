// Writes pkg/jslib/regex/tables.blood and pkg/jslib/text/tables.blood from the Unicode data in the
// running node: `node tools/unicode-tables.js`. Needs a node whose Unicode version is the one wanted.
const fs = require('fs');
const path = require('path');
const out = path.join(__dirname, '../pkg/jslib');

const BINARY = `
ASCII AHex=ASCII_Hex_Digit Alphabetic=Alpha Any Assigned Bidi_Control=Bidi_C Bidi_Mirrored=Bidi_M
CI=Case_Ignorable Cased CWCF=Changes_When_Casefolded CWCM=Changes_When_Casemapped
CWL=Changes_When_Lowercased CWKCF=Changes_When_NFKC_Casefolded CWT=Changes_When_Titlecased
CWU=Changes_When_Uppercased Dash DI=Default_Ignorable_Code_Point Deprecated=Dep Diacritic=Dia Emoji
EComp=Emoji_Component EMod=Emoji_Modifier EBase=Emoji_Modifier_Base EPres=Emoji_Presentation
ExtPict=Extended_Pictographic Extender=Ext Gr_Base=Grapheme_Base Gr_Ext=Grapheme_Extend Hex_Digit=Hex
IDSB=IDS_Binary_Operator IDST=IDS_Trinary_Operator IDC=ID_Continue IDS=ID_Start Ideographic=Ideo
Join_Control=Join_C LOE=Logical_Order_Exception Lowercase=Lower Math NChar=Noncharacter_Code_Point
Pat_Syn=Pattern_Syntax Pat_WS=Pattern_White_Space QMark=Quotation_Mark Radical RI=Regional_Indicator
STerm=Sentence_Terminal SD=Soft_Dotted Terminal_Punctuation=Term UIdeo=Unified_Ideograph
Uppercase=Upper VS=Variation_Selector White_Space=space XIDC=XID_Continue XIDS=XID_Start
`.trim().split(/\s+/);

const CATEGORIES = `
Cased_Letter=LC Close_Punctuation=Pe Connector_Punctuation=Pc Cc=Control=cntrl Currency_Symbol=Sc
Dash_Punctuation=Pd Decimal_Number=Nd=digit Enclosing_Mark=Me Final_Punctuation=Pf Cf=Format
Initial_Punctuation=Pi Letter=L Letter_Number=Nl Line_Separator=Zl Ll=Lowercase_Letter
Combining_Mark=Mark=M Math_Symbol=Sm Lm=Modifier_Letter Modifier_Symbol=Sk Mn=Nonspacing_Mark
Number=N Open_Punctuation=Ps C=Other Lo=Other_Letter No=Other_Number Other_Punctuation=Po
Other_Symbol=So Paragraph_Separator=Zp Co=Private_Use Punctuation=P=punct Separator=Z
Space_Separator=Zs Mc=Spacing_Mark Cs=Surrogate Symbol=S Lt=Titlecase_Letter Cn=Unassigned
Lu=Uppercase_Letter
`.trim().split(/\s+/);

const SCRIPTS = `
Adlam=Adlm Ahom Anatolian_Hieroglyphs=Hluw Arabic=Arab Armenian=Armn Avestan=Avst Balinese=Bali
Bamum=Bamu Bassa_Vah=Bass Batak=Batk Bengali=Beng Beria_Erfe=Berf Bhaiksuki=Bhks Bopomofo=Bopo
Brahmi=Brah Braille=Brai Buginese=Bugi Buhid=Buhd Canadian_Aboriginal=Cans Carian=Cari
Caucasian_Albanian=Aghb Chakma=Cakm Cham Cherokee=Cher Chorasmian=Chrs Common=Zyyy Coptic=Qaac=Copt
Cuneiform=Xsux Cypriot=Cprt Cypro_Minoan=Cpmn Cyrillic=Cyrl Deseret=Dsrt Devanagari=Deva
Dives_Akuru=Diak Dogra=Dogr Duployan=Dupl Egyptian_Hieroglyphs=Egyp Elbasan=Elba Elymaic=Elym
Ethiopic=Ethi Garay=Gara Georgian=Geor Glagolitic=Glag Gothic=Goth Grantha=Gran Greek=Grek
Gujarati=Gujr Gunjala_Gondi=Gong Gurmukhi=Guru Gurung_Khema=Gukh Han=Hani Hangul=Hang
Hanifi_Rohingya=Rohg Hanunoo=Hano Hatran=Hatr Hebrew=Hebr Hiragana=Hira Imperial_Aramaic=Armi
Inherited=Zinh=Qaai Inscriptional_Pahlavi=Phli Inscriptional_Parthian=Prti Javanese=Java Kaithi=Kthi
Kannada=Knda Katakana=Kana Kawi Kayah_Li=Kali Kharoshthi=Khar Khitan_Small_Script=Kits Khmer=Khmr
Khojki=Khoj Khudawadi=Sind Kirat_Rai=Krai Lao=Laoo Latin=Latn Lepcha=Lepc Limbu=Limb Linear_A=Lina
Linear_B=Linb Lisu Lycian=Lyci Lydian=Lydi Mahajani=Mahj Makasar=Maka Malayalam=Mlym Mandaic=Mand
Manichaean=Mani Marchen=Marc Masaram_Gondi=Gonm Medefaidrin=Medf Meetei_Mayek=Mtei Mende_Kikakui=Mend
Meroitic_Cursive=Merc Meroitic_Hieroglyphs=Mero Miao=Plrd Modi Mongolian=Mong Mro=Mroo Multani=Mult
Myanmar=Mymr Nabataean=Nbat Nag_Mundari=Nagm Nandinagari=Nand New_Tai_Lue=Talu Newa Nko=Nkoo
Nushu=Nshu Nyiakeng_Puachue_Hmong=Hmnp Ogham=Ogam Ol_Chiki=Olck Ol_Onal=Onao Old_Hungarian=Hung
Old_Italic=Ital Old_North_Arabian=Narb Old_Permic=Perm Old_Persian=Xpeo Old_Sogdian=Sogo
Old_South_Arabian=Sarb Old_Turkic=Orkh Old_Uyghur=Ougr Oriya=Orya Osage=Osge Osmanya=Osma
Pahawh_Hmong=Hmng Palmyrene=Palm Pau_Cin_Hau=Pauc Phags_Pa=Phag Phoenician=Phnx Psalter_Pahlavi=Phlp
Rejang=Rjng Runic=Runr Samaritan=Samr Saurashtra=Saur Sharada=Shrd Shavian=Shaw Siddham=Sidd
Sidetic=Sidt SignWriting=Sgnw Sinhala=Sinh Sogdian=Sogd Sora_Sompeng=Sora Soyombo=Soyo Sundanese=Sund
Sunuwar=Sunu Syloti_Nagri=Sylo Syriac=Syrc Tagalog=Tglg Tagbanwa=Tagb Tai_Le=Tale Tai_Tham=Lana
Tai_Viet=Tavt Tai_Yo=Tayo Takri=Takr Tamil=Taml Tangsa=Tnsa Tangut=Tang Telugu=Telu Thaana=Thaa Thai
Tibetan=Tibt Tifinagh=Tfng Tirhuta=Tirh Todhri=Todr Tolong_Siki=Tols Toto Tulu_Tigalari=Tutg
Ugaritic=Ugar Unknown=Zzzz Vai=Vaii Vithkuqi=Vith Wancho=Wcho Warang_Citi=Wara Yezidi=Yezi Yi=Yiii
Zanabazar_Square=Zanb
`.trim().split(/\s+/);

const MAX = 0x110000;
const chars = [];
for (let c = 0; c < MAX; c++) chars.push(String.fromCodePoint(c));

// [start, end) pairs of the code points a one-character pattern matches.
function ranges(source) {
  const re = new RegExp(`^${source}$`, 'u');
  const r = [];
  let open = -1;
  for (let c = 0; c <= MAX; c++) {
    const hit = c < MAX && re.test(chars[c]);
    if (hit && open < 0) open = c;
    if (!hit && open >= 0) { r.push([open, c]); open = -1; }
  }
  return r;
}

function varint(to, n) {
  while (n > 127) { to.push(n & 127 | 128); n >>>= 7; }
  to.push(n);
}

function array(name, doc, bytes, type = 'u8') {
  let text = `/// ${doc}\nconst ${name}: [${type}; ${bytes.length}] = [\n`;
  for (let i = 0; i < bytes.length; i += 32) text += '    ' + bytes.slice(i, i + 32).join(', ') + ',\n';
  return text + ']\n\n';
}

function names(name, doc, list) {
  let text = `/// ${doc}\nconst ${name}: str = "`;
  return text + list.join(' ') + '"\n\n';
}

const head = `/// Unicode ${process.versions.unicode} data, written by tools/unicode-tables.js. Don't edit by hand.\n`;
let total = 0;

{
  const small = CATEGORIES.filter(c => { const a = c.split('=').find(x => x.length <= 2); return a.length === 2 && a !== 'LC'; });
  // Runs covering every code point: a byte with the category in the low 5 bits and the run length in
  // the top 3; length 0 means a varint with the real length follows.
  const cat = new Uint8Array(MAX);
  small.forEach((c, i) => { for (const [a, b] of ranges(`\\p{gc=${c.split('=')[0]}}`)) cat.fill(i, a, b); });
  const gc = [];
  for (let c = 0; c < MAX;) {
    let e = c + 1;
    while (e < MAX && cat[e] === cat[c]) e++;
    if (e - c < 8) gc.push(cat[c] | (e - c) << 5); else { gc.push(cat[c]); varint(gc, e - c); }
    c = e;
  }
  const sc = new Uint8Array(MAX).fill(255);
  SCRIPTS.forEach((s, i) => { for (const [a, b] of ranges(`\\p{sc=${s.split('=')[0]}}`)) sc.fill(i, a, b); });
  const scripts = [];
  for (let c = 0; c < MAX;) {
    let e = c + 1;
    while (e < MAX && sc[e] === sc[c]) e++;
    scripts.push(sc[c]); varint(scripts, e - c);
    c = e;
  }
  const ext = new Map();
  SCRIPTS.forEach((s, i) => { for (const [a, b] of ranges(`\\p{scx=${s.split('=')[0]}}`)) for (let c = a; c < b; c++) { if (!ext.has(c)) ext.set(c, []); ext.get(c).push(i); } });
  const scx = [];
  let last = 0;
  for (let c = 0; c < MAX;) {
    const l = ext.get(c);
    if (!l || l.length === 1 && l[0] === sc[c]) { c++; continue; }
    let e = c + 1;
    while (e < MAX && String(ext.get(e)) === String(l)) e++;
    varint(scx, c - last); varint(scx, e - c); scx.push(l.length, ...l);
    last = c = e;
  }
  const bin = [], at = [];
  for (const b of BINARY) {
    at.push(bin.length);
    if (['Any', 'ASCII'].includes(b)) continue;
    let prev = 0;
    for (const [a, e] of ranges(`\\p{${b.split('=')[0]}}`)) { varint(bin, a - prev); varint(bin, e - a); prev = e; }
  }
  at.push(bin.length);
  let text = head + 'namespace jslib.regex\n\n';
  text += names('BINARY_NAMES', 'Binary properties in table order, aliases joined by `=`.', BINARY);
  text += names('CATEGORY_NAMES', 'General categories in table order.', small);
  text += names('SCRIPT_NAMES', 'Scripts in table order.', SCRIPTS);
  text += array('CATEGORY_RUNS', 'Runs over all code points: category in the low 5 bits, length in the top 3, or 0 and a varint.', gc);
  text += array('SCRIPT_RUNS', 'Runs over all code points: script number (255 is none), then a varint length.', scripts);
  text += array('SCRIPT_EXTRA', 'Where Script_Extensions differs: varint gap, varint length, count, script numbers.', scx);
  text += array('BINARY_AT', 'Where each binary property starts in BINARY_RUNS.', at, 'u32');
  text += array('BINARY_RUNS', 'Pairs of varints: gap, then how many code points are in.', bin);
  fs.mkdirSync(path.join(out, 'regex'), { recursive: true });
  fs.writeFileSync(path.join(out, 'regex/tables.blood'), text.trimEnd() + '\n');
  const size = gc.length + scripts.length + scx.length + bin.length + at.length * 4 + [...BINARY, ...small, ...SCRIPTS].join(' ').length;
  console.log('regex', size, { gc: gc.length, sc: scripts.length, scx: scx.length, bin: bin.length });
}

{
  const utf8 = s => [...Buffer.from(s)];
  const compat = [];
  let prev = 0, single = 0;
  for (let c = 0x80; c < MAX;) {
    const s = chars[c], k = s.normalize('NFKD');
    if (c >= 0xd800 && c < 0xe000 || k === s.normalize('NFD')) { c++; continue; }
    const t = [...k];
    varint(compat, c - prev);
    if (t.length === 1) {
      const t0 = t[0].codePointAt(0);
      let e = c + 1;
      while (e < MAX && chars[e].normalize('NFKD') !== chars[e].normalize('NFD') && chars[e].normalize('NFKD') === String.fromCodePoint(t0 + e - c)) e++;
      varint(compat, (e - c) * 2); varint(compat, t0);
      prev = c = e; single++;
    } else {
      const b = utf8(k);
      varint(compat, b.length * 2 + 1); compat.push(...b);
      prev = ++c;
    }
  }
  const special = [];
  prev = 0;
  for (let c = 0; c < MAX; c++) {
    if (c >= 0xd800 && c < 0xe000) continue;
    const u = chars[c].toUpperCase();
    if ([...u].length > 1) { varint(special, c - prev); const b = utf8(u); special.push(b.length, ...b); prev = c; }
  }
  let text = head + 'namespace jslib.text\n\n';
  text += array('COMPAT', 'Compatibility decompositions: varint gap, then a varint n. Even n: n/2 characters mapping to\n/// consecutive ones from the varint that follows. Odd n: one character and n/2 bytes of UTF-8.', compat);
  text += array('UPPER_MANY', 'Characters whose uppercase is several: varint distance, byte count, UTF-8.', special);
  fs.mkdirSync(path.join(out, 'text'), { recursive: true });
  fs.writeFileSync(path.join(out, 'text/tables.blood'), text.trimEnd() + '\n');
  console.log('text', compat.length + special.length, { compat: compat.length, special: special.length });
}
