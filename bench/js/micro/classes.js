// Classes: fields, private names, inheritance, super, static, accessors, instanceof, generators.
const now = typeof performance !== "undefined" ? () => performance.now() : () => Date.now();
const say = typeof console !== "undefined" ? (s) => console.log(s) : print;
const run = (name, f) => { const t = now(); const r = f(); say(`time  ${name} ${(now() - t).toFixed(1)} ms`); say(`check ${name} ${r}`); };
class Shape { #n; static made = 0; kind = "shape"; constructor(n) { this.#n = n; Shape.made++; } get n() { return this.#n; } area() { return 0; } grow(by) { this.#n += by; return this; } }
class Square extends Shape { kind = "square"; area() { return this.n * this.n + super.area(); } }
class Circle extends Shape { constructor(n) { super(n); this.kind = "circle"; } area() { return 3 * this.n * this.n; } }
run("construct", () => { let s = 0; for (let i = 0; i < 150000; i++) s += new Square(i & 7).n; return s + Shape.made; });
run("virtual calls", () => { const all = [new Square(2), new Circle(3), new Shape(4)]; let s = 0; for (let i = 0; i < 600000; i++) s += all[i % 3].area(); return s; });
run("private and chain", () => { const q = new Square(1); for (let i = 0; i < 300000; i++) q.grow(1).grow(-1); return q.n + q.kind + (q instanceof Shape) + (q instanceof Circle); });
run("generators", () => { function* upTo(n) { for (let i = 0; i < n; i++) yield i; } let s = 0; for (const x of upTo(200000)) s += x; return s; });
run("iterator protocol", () => { const it = { *[Symbol.iterator]() { yield* [1, 2, 3]; } }; let s = 0; for (let i = 0; i < 30000; i++) { const [a, ...r] = it; s += a + r.length; } return s; });
