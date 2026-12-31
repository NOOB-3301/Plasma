// The smallest DOM that react-dom's client renderer accepts, plus the few host functions it wants, so the
// benchmark runs in a bare JavaScript engine. Nothing here depends on an event loop: scheduled work goes
// into a queue that `drain` empties.
const G = globalThis;
if (typeof G.console === "undefined") G.console = { log: G.print, error: G.print, warn: G.print };
const queue = [];
G.queueMicrotask = (f) => { queue.push(f); };
G.setImmediate = (f) => { queue.push(f); return queue.length; };
G.clearImmediate = () => {};
export function drain() { while (queue.length) queue.shift()(); }
export const now = typeof performance !== "undefined" ? () => performance.now() : () => Date.now();

let created = 0;
export const counts = () => ({ created });

class Node {
  constructor(type, name) {
    this.nodeType = type; this.nodeName = name; this.ownerDocument = doc;
    this.parentNode = null; this.firstChild = null; this.lastChild = null;
    this.previousSibling = null; this.nextSibling = null; created++;
  }
  get childNodes() { const out = []; for (let c = this.firstChild; c; c = c.nextSibling) out.push(c); return out; }
  appendChild(child) { return this.insertBefore(child, null); }
  insertBefore(child, ref) {
    if (child.parentNode) child.parentNode.removeChild(child);
    const prev = ref ? ref.previousSibling : this.lastChild;
    child.parentNode = this; child.previousSibling = prev; child.nextSibling = ref;
    if (prev) prev.nextSibling = child; else this.firstChild = child;
    if (ref) ref.previousSibling = child; else this.lastChild = child;
    return child;
  }
  removeChild(child) {
    const { previousSibling: p, nextSibling: n } = child;
    if (p) p.nextSibling = n; else this.firstChild = n;
    if (n) n.previousSibling = p; else this.lastChild = p;
    child.parentNode = child.previousSibling = child.nextSibling = null;
    return child;
  }
  contains(other) { for (; other; other = other.parentNode) if (other === this) return true; return false; }
  addEventListener() {}
  removeEventListener() {}
  get textContent() {
    let s = ""; for (let c = this.firstChild; c; c = c.nextSibling) s += c.nodeType === 3 ? c.nodeValue : c.textContent; return s;
  }
  set textContent(v) {
    while (this.firstChild) this.removeChild(this.firstChild);
    if (v !== "") this.appendChild(doc.createTextNode(v));
  }
}
class Text extends Node {
  constructor(value) { super(3, "#text"); this.nodeValue = String(value); }
  get data() { return this.nodeValue; } set data(v) { this.nodeValue = String(v); }
}
class Style { setProperty(k, v) { this[k] = v; } }
class Element extends Node {
  constructor(name, ns) {
    super(1, ns ? name : name.toUpperCase()); this.tagName = this.nodeName; this.localName = name;
    this.namespaceURI = ns || "http://www.w3.org/1999/xhtml"; this.attributes = new Map(); this.style = new Style();
  }
  setAttribute(k, v) { this.attributes.set(k, String(v)); }
  getAttribute(k) { const v = this.attributes.get(k); return v === undefined ? null : v; }
  hasAttribute(k) { return this.attributes.has(k); }
  removeAttribute(k) { this.attributes.delete(k); }
}
const doc = new Node(9, "#document");
doc.ownerDocument = null;
doc.createElement = (n) => new Element(n);
doc.createElementNS = (ns, n) => new Element(n, ns);
doc.createTextNode = (t) => new Text(t);
doc.documentElement = doc.appendChild(new Element("html"));
doc.head = doc.documentElement.appendChild(new Element("head"));
doc.body = doc.documentElement.appendChild(new Element("body"));
doc.activeElement = doc.body;
doc.defaultView = G;
G.window = G.self = G;
G.document = doc;
G.Node = Node; G.Element = Element; G.HTMLElement = Element; G.HTMLIFrameElement = class {};
G.addEventListener = G.removeEventListener = () => {};
G.getSelection = () => null;
G.location = { protocol: "http:", href: "http://localhost/" };
if (typeof G.navigator === "undefined") G.navigator = { userAgent: "bench" };

const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
export function html(node) {
  if (node.nodeType === 3) return esc(node.nodeValue);
  let s = "<" + node.localName;
  if (node.className) s += ` class="${esc(node.className)}"`;
  for (const [k, v] of node.attributes) s += ` ${k}="${esc(v)}"`;
  const style = Object.keys(node.style).map((k) => `${k}:${node.style[k]}`).join(";");
  if (style) s += ` style="${esc(style)}"`;
  s += ">";
  for (let c = node.firstChild; c; c = c.nextSibling) s += html(c);
  return s + `</${node.localName}>`;
}
