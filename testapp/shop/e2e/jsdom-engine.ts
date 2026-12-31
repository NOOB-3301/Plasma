// An e2e engine over jsdom: it checks the shop, its tests and the planted bugs on a machine without a browser,
// and shows in one file how the contract in docs/e2e-contract.md is filled in. It has no layout, so it can't
// see covered or off-screen controls, and it runs the production bundle as one classic script.
import { EngineError, defineEngine, parseKey, resolveExpression, resolveNavigationUrl, normalizeBaseUrl, type Engine, type EngineCall, type EngineService, type LocatorAction, type SemanticNode } from "@e2e-dev/core/engine";
import { CookieJar, JSDOM, VirtualConsole } from "jsdom";

type Win = JSDOM["window"] & Record<string, any>;
const fail = (code: "NOT_ACTIONABLE" | "NODE_STALE" | "INVALID_STATE" | "UNSUPPORTED_CAPABILITY", text: string) => new EngineError(code, text, { retryable: code === "NODE_STALE" });
const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));

const TAG_ROLE: Record<string, string> = { a: "link", button: "button", nav: "navigation", main: "main", header: "banner", table: "table", tr: "row", td: "cell", thead: "rowgroup", tbody: "rowgroup", ul: "list", ol: "list", li: "listitem", dialog: "dialog", fieldset: "group", textarea: "textbox", option: "option", p: "paragraph", h1: "heading", h2: "heading", h3: "heading" };
const INPUT_ROLE: Record<string, string> = { checkbox: "checkbox", radio: "radio", number: "spinbutton", search: "searchbox", file: "button", submit: "button", button: "button", range: "slider", text: "textbox", email: "textbox" };
function roleOf(el: Element): string | undefined {
  const own = el.getAttribute("role"), tag = el.localName;
  if (own) return own === "img" ? "image" : own;
  if (tag === "input") return INPUT_ROLE[(el as HTMLInputElement).type];
  if (tag === "select") return (el as HTMLSelectElement).multiple ? "listbox" : "combobox";
  if (tag === "a" && !el.hasAttribute("href")) return undefined;
  if (tag === "img") return el.getAttribute("alt") === "" ? undefined : "image";
  if (tag === "th") return el.getAttribute("scope") === "row" ? "rowheader" : "columnheader";
  if (tag === "section") return el.hasAttribute("aria-label") ? "region" : undefined;
  return TAG_ROLE[tag];
}
const clean = (s: string | null | undefined) => (s ?? "").replace(/\s+/g, " ").trim();
const FROM_CONTENT = new Set(["button", "link", "heading", "tab", "menuitem", "option", "cell", "row", "columnheader", "rowheader", "checkbox", "radio"]);
const BLOCK = new Set(["td", "th", "div", "p", "li", "dt", "dd"]);
function labelsOf(el: Element): string[] {
  const by = el.getAttribute("aria-labelledby");
  if (by) return [clean(by.split(/\s+/).map((id) => el.ownerDocument.getElementById(id)?.textContent ?? "").join(" "))];
  if (el.getAttribute("aria-label")) return [clean(el.getAttribute("aria-label"))];
  return [...((el as HTMLInputElement).labels ?? [])].map((l) => {
    const copy = l.cloneNode(true) as Element;
    copy.querySelectorAll("input, select, textarea").forEach((x) => x.remove());
    return clean(copy.textContent);
  });
}
function nameOf(el: Element, role?: string): string {
  const label = labelsOf(el).join(" ");
  if (label) return label;
  if (el.localName === "img") return clean(el.getAttribute("alt"));
  if (el.localName === "table") return clean(el.querySelector("caption")?.textContent);
  if (el.localName === "fieldset") return clean(el.querySelector("legend")?.textContent);
  return role && FROM_CONTENT.has(role) ? clean([...el.childNodes].map((n) => (n.nodeType !== 1 ? n.textContent : BLOCK.has((n as Element).localName) ? ` ${nameOf(n as Element, "cell")} ` : nameOf(n as Element, "cell"))).join("")) : "";
}
function hidden(el: Element): boolean {
  const win = el.ownerDocument.defaultView!;
  for (let at: Element | null = el; at; at = at.parentElement) { const s = win.getComputedStyle(at); if (s.display === "none" || s.visibility === "hidden") return true; }
  return false;
}
const disabled = (el: Element) => el.matches(":disabled") || el.closest("[aria-disabled=true]") !== null;

export function jsdom({ service }: { service: string }): Engine & EngineService<string, { readonly url: string }> {
  return defineEngine({
    name: "jsdom", version: "1.0.0", platform: "web", service, appIdentity: () => `service:${service}`,
    async start({ services }) {
      const base = normalizeBaseUrl((services![service] as { url: string }).url);
      return { async launch({ onEvent }: any) { return new Tab(base, onEvent ?? (() => {})).handle(); }, async dispose() {} };
    },
  }) as any;
}

class Tab {
  dom?: JSDOM; jar = new CookieJar(); saved: Record<string, string> = {}; ids = new WeakMap<Element, string>(); nodes = new Map<string, WeakRef<Element>>(); made = 0; seen: (() => void)[] = []; streams: AbortController[] = [];
  constructor(readonly base: ReturnType<typeof normalizeBaseUrl>, readonly emit: (event: any) => void) {}
  get win(): Win { if (!this.dom) throw fail("INVALID_STATE", "no page is open"); return this.dom.window as Win; }

  async load(input: string) {
    const { url } = resolveNavigationUrl(input, this.base);
    this.close();
    const log = new VirtualConsole(), at = { screenId: "t1", firstScreen: true };
    for (const [name, level] of Object.entries({ error: "error", warn: "warning", info: "info", log: "info", debug: "debug" })) log.on(name as any, (...a: any[]) => this.emit({ type: "console", level, text: a.map(String).join(" "), ...at }));
    log.on("jsdomError", (e: any) => this.emit({ type: "pageError", error: { name: e.cause?.name ?? "Error", message: e.cause?.message ?? e.message, stack: e.cause?.stack ?? "" }, ...at }));
    this.dom = await JSDOM.fromURL(url, { cookieJar: this.jar, runScripts: "dangerously", pretendToBeVisual: true, virtualConsole: log, beforeParse: (w) => this.prepare(w as unknown as Win) });
    for (const s of this.win.document.querySelectorAll("script[type=module][src]")) this.win.eval(await (await fetch(new URL(s.getAttribute("src")!, url))).text());
    await sleep(20);
  }
  close() {
    this.streams.forEach((s) => s.abort()); this.streams = []; this.seen = [];
    if (this.dom) { this.saved = { ...(this.win.localStorage as any) }; this.win.close(); this.dom = undefined; }
  }
  /** What the shop needs and jsdom lacks. */
  prepare(w: Win) {
    for (const [k, v] of Object.entries(this.saved)) w.localStorage.setItem(k, v);
    const cookies = (url: string) => ({ cookie: this.jar.getCookieStringSync(url) });
    w.fetch = async (input: string, init: any = {}) => {
      const url = new URL(input, w.location.href).href;
      let body = init.body;
      if (body instanceof w.FormData) {
        const form = new FormData();
        for (const [k, v] of body as any) {
          if (typeof v === "string") { form.append(k, v); continue; }
          const bytes = await new Promise<ArrayBuffer>((done) => { const r = new w.FileReader(); r.onload = () => done(r.result as ArrayBuffer); r.readAsArrayBuffer(v); });
          form.append(k, new Blob([new Uint8Array(bytes)], { type: v.type }), v.name);
        }
        body = form;
      }
      const res = await fetch(url, { ...init, body, headers: { ...init.headers, ...cookies(url) } });
      for (const c of res.headers.getSetCookie()) this.jar.setCookieSync(c, url);
      if (res.status >= 400) this.emit({ type: "network", method: init.method ?? "GET", url, status: res.status });
      return res;
    };
    const tab = this;
    w.EventSource = class extends w.EventTarget {
      stop = new AbortController();
      constructor(path: string) {
        super();
        tab.streams.push(this.stop);
        const url = new URL(path, w.location.href).href;
        void (async () => {
          let text = "";
          for await (const chunk of (await fetch(url, { signal: this.stop.signal, headers: cookies(url) })).body!.pipeThrough(new TextDecoderStream())) {
            text += chunk;
            for (let end; (end = text.indexOf("\n\n")) >= 0; text = text.slice(end + 2)) {
              const block = text.slice(0, end);
              (this as unknown as EventTarget).dispatchEvent(new w.MessageEvent(block.match(/^event: (.*)$/m)?.[1] ?? "message", { data: block.match(/^data: (.*)$/m)?.[1] ?? "" }));
            }
          }
        })().catch(() => {});
      }
      close() { this.stop.abort(); }
    };
    w.IntersectionObserver = class { on = true; constructor(readonly tell: (e: unknown[]) => void) { tab.seen.push(() => { if (this.on) this.tell([{ isIntersecting: true }]); }); } observe() {} unobserve() {} disconnect() { this.on = false; } };
    const dialog = w.HTMLDialogElement.prototype as any;
    dialog.showModal = function () { this.setAttribute("open", ""); this.querySelector("button")?.focus(); };
    dialog.close = function () { if (!this.open) return; this.removeAttribute("open"); w.setTimeout(() => this.dispatchEvent(new w.Event("close")), 0); };
  }

  node = (el: Element): SemanticNode => {
    let id = this.ids.get(el);
    if (!id) { id = `n${++this.made}`; this.ids.set(el, id); this.nodes.set(id, new WeakRef(el)); }
    const field = el as HTMLInputElement, role = roleOf(el), tag = el.localName, flag = (name: string) => (el.hasAttribute(name) ? el.getAttribute(name) === "true" : undefined);
    const holds = tag === "input" || tag === "textarea" || tag === "select", ticks = field.type === "checkbox" || field.type === "radio";
    const level = tag.match(/^h([1-6])$/)?.[1];
    return {
      ref: { id, revision: "" }, ...(role && { role }), name: nameOf(el, role),
      text: tag === "script" || tag === "style" ? "" : el.textContent ?? "",
      ...(holds && field.type !== "password" && !ticks && { value: field.value }),
      ...(el.hasAttribute("data-testid") && { testId: el.getAttribute("data-testid")! }), ...(level && { level: Number(level) }),
      states: {
        hidden: hidden(el), disabled: disabled(el), focused: el.ownerDocument.activeElement === el,
        ...(ticks ? { checked: field.checked } : {}), ...(field.type === "password" && tag === "input" && { secure: true }),
        ...Object.fromEntries((["selected", "expanded", "pressed"] as const).flatMap((k) => { const v = flag(`aria-${k}`); return v === undefined ? [] : [[k, v]]; })),
      },
      attributes: Object.fromEntries([...el.attributes].map((a) => [a.name, a.value])),
      children: [...el.children].map(this.node),
    };
  };
  tree() { return this.node(this.win.document.documentElement); }
  find(id: string): Element { const el = this.nodes.get(id)?.deref(); if (!el?.isConnected) throw fail("NODE_STALE", "the element is gone"); return el; }
  async ready(id: string, call: EngineCall): Promise<HTMLElement> {
    for (;;) {
      const el = this.find(id) as HTMLElement, why = hidden(el) ? "it is hidden" : disabled(el) ? "it is disabled" : this.behindModal(el) ? "a modal dialog covers it" : "";
      if (!why) return el;
      if (call.signal.aborted) throw fail("NOT_ACTIONABLE", why);
      await sleep(20);
    }
  }
  behindModal(el: Element) { const top = this.win.document.querySelector("dialog[open], [aria-modal=true]"); return top !== null && !top.contains(el); }

  mouse(el: Element, type: string, detail = 1) { return el.dispatchEvent(new this.win.MouseEvent(type, { bubbles: true, cancelable: true, detail })); }
  async click(el: HTMLElement, count = 1) {
    for (let n = 1; n <= count; n++) {
      if (this.mouse(el, "mousedown", n)) ((el.closest("button, a[href], input, select, textarea, [tabindex]") as HTMLElement) ?? this.win.document.body).focus();
      this.mouse(el, "mouseup", n);
      if (el.isConnected) this.mouse(el, "click", n);
    }
    if (count === 2) this.mouse(el, "dblclick", 2);
  }
  set(el: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement, value: string, events: string[]) {
    const proto = { input: this.win.HTMLInputElement, textarea: this.win.HTMLTextAreaElement, select: this.win.HTMLSelectElement }[el.localName as "input"]!.prototype;
    Object.getOwnPropertyDescriptor(proto, "value")!.set!.call(el, value);
    for (const e of events) el.dispatchEvent(new this.win.Event(e, { bubbles: true }));
  }
  key(combo: string) {
    const parsed = parseKey(combo);
    if (!parsed) throw fail("UNSUPPORTED_CAPABILITY", `key ${combo}`);
    const doc = this.win.document, el = (doc.activeElement ?? doc.body) as HTMLInputElement;
    const key = parsed.key.kind === "char" ? parsed.key.char : parsed.key.name === "Space" ? " " : parsed.key.name, shift = parsed.modifiers.includes("Shift");
    const go = el.dispatchEvent(new this.win.KeyboardEvent("keydown", { key, shiftKey: shift, bubbles: true, cancelable: true }));
    const typed = el.matches("textarea, input:not([type=checkbox], [type=radio], [type=file])");
    if (go && key.length === 1 && typed) this.set(el, el.value + key, ["input"]);
    if (go && key === "Enter" && el.localName === "input") el.form?.requestSubmit(el.form.querySelector<HTMLButtonElement>("[type=submit]"));
    if (go && (key === "Enter" || key === " ") && el.matches("button, a[href]")) el.click();
    if (go && key === "Tab") { const all = [...doc.querySelectorAll<HTMLElement>("a[href], button:enabled, input:enabled, select, textarea, [tabindex='0']")].filter((x) => x.tabIndex >= 0 && !hidden(x) && !this.behindModal(x)); all[(all.indexOf(el) + (shift ? -1 : 1) + all.length) % all.length]?.focus(); }
    const modal = doc.querySelector<any>("dialog[open]");
    if (go && key === "Escape" && modal && modal.dispatchEvent(new this.win.Event("cancel", { cancelable: true }))) modal.close();
    doc.activeElement?.dispatchEvent(new this.win.KeyboardEvent("keyup", { key, bubbles: true }));
  }
  async act(id: string, action: LocatorAction, call: EngineCall) {
    if (action.kind === "scrollTo" || action.kind === "scrollIntoView") { if (action.kind === "scrollTo" && action.edge === "bottom") for (let i = 0; i < 3; i++) { this.seen.splice(0).forEach((f) => f()); await sleep(40); } return; }
    if (action.kind === "focus") return (this.find(id) as HTMLElement).focus();
    if (action.kind === "blur") return (this.find(id) as HTMLElement).blur();
    const el = await this.ready(id, call), field = el as HTMLInputElement;
    switch (action.kind) {
      case "tap": return this.click(el);
      case "doubleTap": return this.click(el, 2);
      case "fill": case "clear": field.focus(); return this.set(field, action.kind === "fill" ? action.value : "", ["input"]);
      case "press": el.focus(); return this.key(action.key);
      case "check": case "uncheck": if (field.checked !== (action.kind === "check")) await this.click(el); return;
      case "selectOption": {
        const want = typeof action.value === "string" ? { label: action.value } : (action.value as { label?: string; value?: string; index?: number });
        const option = [...(el as unknown as HTMLSelectElement).options].find((o, i) => (want.label !== undefined ? clean(o.label) === want.label : want.value !== undefined ? o.value === want.value : i === want.index));
        if (!option) throw fail("NOT_ACTIONABLE", `no option ${JSON.stringify(want)}`);
        return this.set(field, option.value, ["input", "change"]);
      }
      case "setInputFilePayloads": {
        const files = action.files.map((f) => new this.win.File([new this.win.Uint8Array(f.buffer) as any], f.name, { type: f.mimeType }));
        Object.defineProperty(el, "files", { configurable: true, value: Object.assign(Object.create(this.win.FileList.prototype, { length: { value: files.length } }), files) });
        for (const e of ["input", "change"]) el.dispatchEvent(new this.win.Event(e, { bubbles: true }));
        return;
      }
      default: throw fail("UNSUPPORTED_CAPABILITY", action.kind);
    }
  }

  handle(): any {
    const history = (go: () => void) => async () => { go.call(this); await sleep(50); };
    const roleHidden = (n: SemanticNode) => { const el = this.find(n.ref.id); return hidden(el) || el.closest("[aria-hidden=true]") !== null; };
    return {
      baseUrl: this.base.href, logs: true, errors: true, domClasses: true,
      navigate: ({ url }: { url: string }) => this.load(url),
      back: history(() => this.win.history.back()),
      observe: async () => ({ location: this.win.location.href, root: { ...this.tree(), ref: { id: "root", revision: "" } }, viewport: { width: 1280, height: 720 } }),
      locate: async (expression: any) => resolveExpression(expression, [this.tree()], { textQuery: "text", roleHidden, labels: (n: SemanticNode) => labelsOf(this.find(n.ref.id)) }),
      actions: { kinds: ["tap", "doubleTap", "fill", "clear", "press", "check", "uncheck", "focus", "blur", "selectOption", "setInputFilePayloads", "scrollIntoView", "scrollTo"] },
      perform: async (ref: { id: string }, action: LocatorAction, call: EngineCall) => { await this.act(ref.id, action, call); await sleep(5); },
      keyboard: { type: async ({ text }: { text: string }) => { for (const c of text) this.key(c); }, press: async ({ key, modifiers = [] }: any) => { this.key([...modifiers, key].join("+")); await sleep(5); } },
      screens: {
        list: async () => (this.dom ? { screens: [{ id: "t1", title: this.win.document.title, location: this.win.location.href }], primaryId: "t1", activeId: "t1" } : { screens: [] }),
        focus: async () => {}, close: async () => this.close(), url: async () => this.win.location.href, title: async () => this.win.document.title,
      },
      extend: () => ({
        app: { baseUrl: this.base.href.replace(/\/$/, "") },
        screen: (_: unknown, step: any) => ({
          evaluate: step({ name: "screen.evaluate" }, async (_c: EngineCall, fn: unknown, arg: unknown) => JSON.parse(JSON.stringify(await (this.win.eval as any)(`(${fn})`)(arg)))),
          reload: step({ name: "screen.reload", timeout: "navigation" }, () => this.load(this.win.location.href)),
          forward: step({ name: "screen.forward", timeout: "navigation" }, history(() => this.win.history.forward())),
        }),
      }),
      dispose: async () => this.close(),
    };
  }
}
