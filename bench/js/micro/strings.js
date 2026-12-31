// Strings: building, slicing, splitting, regular expressions, templates, Unicode, JSON.
const now = typeof performance !== "undefined" ? () => performance.now() : () => Date.now();
const say = typeof console !== "undefined" ? (s) => console.log(s) : print;
const run = (name, f) => { const t = now(); const r = f(); say(`time  ${name} ${(now() - t).toFixed(1)} ms`); say(`check ${name} ${r}`); };
run("append", () => { let s = ""; for (let i = 0; i < 300000; i++) s += String.fromCharCode(97 + (i % 26)); return s.length + s.slice(-3); });
run("char codes", () => { const s = "the quick brown fox ".repeat(5000); let h = 0; for (let i = 0; i < s.length; i++) h = (Math.imul(h, 31) + s.charCodeAt(i)) | 0; return h; });
run("split and join", () => { const s = Array.from({ length: 20000 }, (_, i) => "w" + (i % 100)).join(" "); let n = 0; for (let k = 0; k < 5; k++) n += s.split(" ").map((w) => w.toUpperCase()).join("-").length; return n; });
run("replace", () => { let n = 0; for (let i = 0; i < 20000; i++) n += ("$" + (i * 1234.5).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ",")).length; return n; });
run("match", () => { const text = "id=17; name=Ada; mail=ada@example.com; ".repeat(1000); let n = 0; for (const m of text.matchAll(/(\w+)=([^;]+);/g)) n += m[1].length * m[2].length; return n + (text.match(/\b[\w.]+@[\w.]+\b/g) || []).length; });
run("templates", () => { let n = 0; for (let i = 0; i < 150000; i++) n += `row-${i} ${i & 1 ? "odd" : "even"}`.length; return n; });
run("unicode", () => { const s = "naïve 日本語 😀 Straße"; return [s.length, [...s].length, s.toUpperCase(), s.normalize("NFD").length, s.indexOf("😀"), encodeURIComponent("é😀")].join("|"); });
run("JSON", () => { const o = Array.from({ length: 3000 }, (_, i) => ({ id: i, name: "n\"" + i, tags: ["a", null, 1.5e-7], ok: i % 2 === 0 })); const s = JSON.stringify(o); return s.length + JSON.parse(s).reduce((p, x) => p + x.id, 0); });
