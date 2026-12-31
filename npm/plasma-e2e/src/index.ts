// The Plasma engine for e2e: `plasma({ app: { url } })` in a target. The browser does the finding, waiting and acting;
// this file translates between e2e's engine contract and the messages of `plasma serve --connect`.
import { readFileSync } from "node:fs";
import type { Engine, EngineCall, EngineService, LocatorAction, SemanticNode } from "@e2e-dev/core/engine";
import { core } from "./core.ts";
import { glob, Network } from "./network.ts";
import { findProgram, Program, type Message, type PageEvent } from "./program.ts";
import type { ActionKind } from "./public.ts";
import type { ClockTime, Cookie, CookieFilter, DownloadedFile, PlasmaOptions } from "./types.ts";

export type * from "./types.ts";
export { findProgram } from "./program.ts";

const VERSION: string = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")).version;
const KINDS: ActionKind[] = ["tap", "doubleTap", "multiTap", "secondaryTap", "longPress", "fill", "clear", "press", "check", "uncheck", "focus", "blur", "hover", "scrollIntoView", "scrollTo", "selectOption", "setInputFiles", "setInputFilePayloads", "dragTo", "swipe"];

const lacks = (what: string) => new core.EngineError("UNSUPPORTED_CAPABILITY", `unsupported: ${what}`, { retryable: false });
const wrong = (text: string) => new core.TestError("INVALID_ARGUMENT", text);

export function plasma<Name extends string = string>(options: PlasmaOptions): Engine & EngineService<Name, { readonly url: string }> {
  const config = (text: string) => new core.ConfigurationError("INVALID_CONFIG", text);
  if (typeof options !== "object" || options === null) throw config("plasma() takes options, such as plasma({ app: { url: 'http://localhost:3000' } })");
  const known = new Set(["app", "path", "viewport", "allowUnsupported"]);
  for (const key of Object.keys(options)) if (!known.has(key)) throw config(`plasma() has no option ${key}; there is ${[...known].join(", ")}`);
  const { app, viewport } = options, allowed = options.allowUnsupported ?? [];
  if (!app || (typeof app.url === "string") === (typeof app.service === "string")) throw config("plasma() needs app.url or app.service");
  if (!Array.isArray(allowed) || allowed.some((x) => typeof x !== "string" || !x)) throw config("allowUnsupported is a list of feature names, such as ['canvas']");
  if (viewport && !(viewport.width > 0 && viewport.height > 0)) throw config("viewport needs a width and a height above 0");
  const fixed = app.url === undefined ? undefined : core.normalizeBaseUrl(app.url);
  return core.defineEngine({
    name: "plasma", version: VERSION, platform: "web",
    ...(app.service !== undefined && { service: app.service }),
    appIdentity: () => (fixed ? fixed.origin + fixed.basePath : `service:${app.service}`),
    async doctor({ projectRoot }: { projectRoot?: string } = {}) {
      try { return [{ id: "browser", status: "pass", message: `Plasma at ${findProgram(options.path, projectRoot)}` }]; }
      catch (error) { return [{ id: "browser", status: "fail", message: (error as Error).message }]; }
    },
    async start({ services, projectRoot, signal }: { services?: Readonly<Record<string, unknown>>; projectRoot: string; signal: AbortSignal }) {
      const base = fixed ?? core.normalizeBaseUrl((services?.[app.service!] as { url: string }).url);
      const program = await Program.start(findProgram(options.path, projectRoot), signal);
      return {
        async launch({ onEvent, traced, signal }: { onEvent?: (event: any) => void; traced?: boolean; signal: AbortSignal }) {
          const ctx: number = await program.ask("open", { ...viewport }, { signal, timeoutMs: 30_000 });
          const client = new Client(program, ctx, base, allowed, onEvent ?? (() => {}), traced ?? false);
          if (traced) await client.ask("watch", { on: true });
          return client.handle();
        },
        dispose: () => program.close(),
      };
    },
  } as any) as any;
}

/** Page functions run as source text; what they return comes back as JSON. */
function pageCode(fn: unknown, arg: unknown): string {
  if (typeof fn !== "function" && typeof fn !== "string") throw wrong("evaluate takes a function or a string");
  if (arg !== undefined) core.validateJsonValue(arg, { label: "the argument" } as any);
  const run = typeof fn === "function" ? `(${fn})(${arg === undefined ? "" : JSON.stringify(arg)})` : `(0, eval)(${JSON.stringify(fn)})`;
  return `(() => {
    const __name = (f) => f;
    const plain = (v, at) => {
      if (v === null || typeof v === "string" || typeof v === "boolean" || v === undefined) return;
      if (typeof v === "number") { if (!Number.isFinite(v)) throw new TypeError("evaluate can't return " + v + at); return; }
      const p = typeof v === "object" ? Object.getPrototypeOf(v) : 0;
      if (Array.isArray(v)) return v.forEach((x, i) => plain(x, at + "[" + i + "]"));
      if (p !== null && p !== Object.prototype) throw new TypeError("evaluate can return only JSON values, not " + (typeof v === "object" ? "a " + (v.constructor && v.constructor.name) : "a " + typeof v) + at);
      for (const k of Object.keys(v)) plain(v[k], at + "." + k);
    };
    const pack = (v) => { plain(v, ""); return v === undefined ? "" : JSON.stringify(v); };
    const v = ${run};
    return v && typeof v.then === "function" ? v.then(pack) : pack(v);
  })()`;
}
const unpack = (text: string) => (text === "" ? undefined : JSON.parse(text));

const time = (t: ClockTime): number => { const ms = t instanceof Date ? t.getTime() : typeof t === "string" ? Date.parse(t) : t; if (!Number.isFinite(ms)) throw wrong(`${String(t)} is not a time`); return ms; };
function ticks(t: number | string): number {
  const ms = typeof t === "number" ? t : /^\d+(:\d\d){0,2}$/.test(t) ? t.split(":").reduce((sum, x) => sum * 60 + Number(x), 0) * 1000 : NaN;
  if (!Number.isFinite(ms) || ms < 0) throw wrong(`${t} is not a length of time: use milliseconds, "mm:ss" or "hh:mm:ss"`);
  return ms;
}

type DialogAnswer = { accept: boolean; text?: string };

class Client {
  private readonly network: Network;
  private readonly answers: DialogAnswer[] = [];
  private readonly downloads: DownloadedFile[] = [];
  private readonly turned = new Set<() => void>();
  readonly dialogs: { type: string; message: string; accepted: boolean }[] = [];
  private closed: Promise<void> | undefined;

  constructor(private readonly program: Program, private readonly ctx: number, private readonly base: ReturnType<typeof core.normalizeBaseUrl>, private readonly allowed: readonly string[], private readonly emit: (event: any) => void, private readonly traced: boolean) {
    this.network = new Network((m, params, call) => this.ask(m, params, call), base.href, (error) => emit({ type: "error", error }));
    program.listen(ctx, (event, first) => this.heard(event, first));
  }

  ask<T = any>(m: string, params: Message = {}, call?: EngineCall): Promise<T> {
    const id = call?.screenId;
    const tab = id === undefined ? undefined : id === core.FIRST_SCREEN ? "first" : Number(id.slice(1));
    return this.program.ask<T>(m, { ctx: this.ctx, ...(tab !== undefined && { tab }), ...params }, call);
  }

  private heard(e: PageEvent, first: number) {
    const at = { screenId: `t${e.tab}`, ...(e.tab === first && { firstScreen: true }) };
    switch (e.type) {
      case "console": return this.emit({ type: "console", level: e.level, text: e.text, ...(e.url && { location: { url: e.url, line: e.line, column: e.column } }), ...at });
      case "pageError": { const [, name = "Error", message] = /^(?:Uncaught )?(?:([A-Z]\w*): )?([^]*)$/.exec(e.text)!; return this.emit({ type: "pageError", error: { name, message: message ?? e.text, stack: e.stack ?? "" }, ...at }); }
      case "unsupported": if (!this.allowed.some((a) => e.name === a || e.name.startsWith(`${a} `))) this.emit({ type: "error", error: new core.EngineError("UNSUPPORTED_CAPABILITY", `unsupported: ${e.name} (the page asked for it; allowUnsupported lets it pass)`, { retryable: false }) }); return;
      case "url": for (const f of [...this.turned]) f(); if (e.url !== "about:blank") this.emit({ type: "navigation", line: `navigated to ${e.url.startsWith(this.base.origin) ? e.url.slice(this.base.origin.length) || "/" : e.url}` }); return;
      case "dialog":
        this.dialogs.push({ type: e.kind, message: e.message, accepted: e.accepted });
        if (!this.answers.length && e.kind !== "beforeunload") this.emit({ type: "error", error: new core.TestError("UNHANDLED_DIALOG", `the page opened a dialog that no handler answered, so it was dismissed: ${e.kind} "${e.message}". Call context.onDialog('accept') or 'dismiss' before the step that opens it`) });
        return;
      case "asked": return this.network.asked(e);
      case "request": return this.network.request(e);
      case "response":
        if (e.error || e.status >= 400 || this.traced) this.emit({ type: "network", method: e.method, url: e.url, ...(e.status && { status: e.status }), ...(e.error && { error: e.error }), resourceType: String(e.kind).toLowerCase(), durationMs: e.ms, ...(e.mime && { contentType: e.mime }), responseBytes: e.size, ...(e.status >= 400 && /json|text/.test(e.mime) && { responseBody: Buffer.from(e.body, "base64").toString("utf8") }) });
        if (e.headers) this.network.response(e);
        return;
      case "download": {
        this.downloads.push({ path: e.path, suggestedFilename: e.name });
        for (const f of [...this.turned]) f();
        return this.emit({ type: "download", data: new Blob([new Uint8Array(readFileSync(e.path))]), suggestedFilename: e.name });
      }
    }
  }

  /** Waits for something that changes with an address or a download. */
  private until<T>(look: () => T | undefined | Promise<T | undefined>, call: EngineCall): Promise<T> {
    return new Promise<T>((done, failed) => {
      const end = () => { this.turned.delete(again); call.signal.removeEventListener("abort", stop); };
      const stop = () => { end(); failed(call.signal.reason); };
      const again = async () => { try { const v = await look(); if (v !== undefined) { end(); done(v); } } catch (error) { end(); failed(error); } };
      this.turned.add(again);
      call.signal.addEventListener("abort", stop, { once: true });
      void again();
    });
  }

  private async go(url: string, wait: string, call: EngineCall) { await this.ask("navigate", { url: core.resolveNavigationUrl(url, this.base).url, wait }, call); }
  private async tabs(call?: EngineCall): Promise<{ first: number; active: number; tabs: { id: number; title: string; location: string }[] }> { return this.ask("tabs", {}, call); }
  private async current(call: EngineCall) {
    const { first, active, tabs } = await this.tabs(call), id = call.screenId === undefined ? active : call.screenId === core.FIRST_SCREEN ? first : Number(call.screenId.slice(1));
    const tab = tabs.find((t) => t.id === id);
    if (!tab) throw new core.EngineError("INVALID_STATE", "no page is open", { retryable: false });
    return tab;
  }

  private async act(ref: { id: string }, action: LocatorAction, call: EngineCall) {
    let plain: any = action;
    if (action.kind === "setInputFilePayloads") plain = { ...action, files: action.files.map((f) => ({ ...f, buffer: Buffer.from(f.buffer).toString("base64") })) };
    if (action.kind === "dragTo") plain = { ...action, target: action.target.id };
    await this.ask("act", { ref: ref.id, action: plain, agent: call.origin === "agent" }, call);
  }

  handle(): any {
    const picture = async (options: { fullPage?: boolean; clip?: object }, call: EngineCall) => new Uint8Array(Buffer.from(await this.ask<string>("shot", { full: options.fullPage ?? false, ...(options.clip && { clip: options.clip }) }, call), "base64"));
    return {
      baseUrl: this.base.href, logs: true, errors: true, domClasses: true,
      navigate: ({ url, options = {} }: { url: string; options?: Record<string, unknown> }, call: EngineCall) => {
        const { waitUntil = "domcontentloaded", ...rest } = options;
        if (Object.keys(rest).length) throw wrong(`navigate has no option ${Object.keys(rest)[0]}`);
        if (!["domcontentloaded", "load", "networkidle"].includes(waitUntil as string)) throw wrong(`waitUntil is domcontentloaded, load or networkidle, not ${waitUntil}`);
        return this.go(url, waitUntil as string, call);
      },
      back: async (call: EngineCall) => { await this.ask("back", {}, call); },
      locate: (expr: unknown, call: EngineCall): Promise<SemanticNode[]> => this.ask("locate", { expr }, call),
      actions: { kinds: KINDS, modifiers: true },
      perform: (ref: { id: string }, action: LocatorAction, call: EngineCall) => this.act(ref, action, call),
      pointerActions: { kinds: ["tap"] },
      performAt: async (point: { x: number; y: number }, action: { kind: string }, call: EngineCall) => { if (action.kind !== "tap") throw lacks(`${action.kind} at a point`); await this.ask("mouse", { do: "tap", x: point.x, y: point.y }, call); },
      measureViewportIntersection: async (ref: { id: string }, call: EngineCall) => { const ratio = await this.ask<number>("ratio", { ref: ref.id }, call); return { intersects: ratio > 0, ratio }; },
      keyboard: {
        type: async ({ text, replace }: { text: string; replace?: boolean }, call: EngineCall) => { await this.ask("type", { text, replace: replace ?? false }, call); },
        press: async ({ key, modifiers = [] }: { key: string; modifiers?: string[] }, call: EngineCall) => { await this.ask("press", { key: [...modifiers, key].join("+") }, call); },
      },
      observe: async (options: { pixels?: boolean; fullPage?: boolean }, call: EngineCall) => {
        const o = await this.ask("observe", {}, call), { tabs, active } = await this.tabs(call);
        return {
          location: o.location, root: o.root, viewport: { width: o.width, height: o.height }, screens: { count: tabs.length, active: Math.max(0, tabs.findIndex((t) => t.id === active)) },
          ...(options?.pixels && { pixels: { data: await picture(options, call), mediaType: "image/png", logicalWidth: o.width, scale: 1 } }),
        };
      },
      artifacts: { screenshot: async (options: { fullPage?: boolean; clip?: object }, call: EngineCall) => new Blob([await picture(options, call)], { type: "image/png" }) },
      screens: {
        list: async (call: EngineCall) => { const { first, active, tabs } = await this.tabs(call); return { screens: tabs.map((t) => ({ id: `t${t.id}`, title: t.title, location: t.location })), ...(tabs.some((t) => t.id === first) && { primaryId: `t${first}` }), ...(tabs.length && { activeId: `t${active}` }) }; },
        focus: async ({ id }: { id: string }, call: EngineCall) => { await this.ask("tab.focus", { tab: Number(id.slice(1)) }, call); },
        close: async ({ id }: { id: string }, call: EngineCall) => { await this.ask("tab.close", { tab: Number(id.slice(1)) }, call); },
        open: async (call: EngineCall) => ({ id: `t${await this.ask<number>("tab.open", {}, call)}`, title: "", location: "about:blank" }),
        url: async (call: EngineCall) => (await this.current(call)).location,
        title: async (call: EngineCall) => (await this.current(call)).title,
      },
      storage: {
        get: async (call: EngineCall) => ({ data: new Blob([JSON.stringify({ plasma: 1, cookies: await this.ask("cookies", {}, call), origins: await this.ask("storage", {}, call) })]) }),
        set: async ({ data }: { data: Blob }, call: EngineCall) => {
          let saved: any;
          try { saved = JSON.parse(await data.text()); } catch { /* told below */ }
          if (saved?.plasma !== 1) throw new core.TestError("INVALID_ARGUMENT", "this saved session was not made by Plasma");
          await this.ask("cookies.set", { clear: true, list: JSON.stringify(saved.cookies) }, call);
          await this.ask("storage.set", { origins: saved.origins }, call);
        },
      },
      reset: async (call: EngineCall) => { await this.ask("reset", {}, call); },
      openApp: async (options: { restart?: boolean } | undefined, call: EngineCall) => { if (options?.restart) await this.ask("tabs.close", {}, call); await this.go(this.base.href, "domcontentloaded", call); },
      closeApp: async (call: EngineCall) => { await this.ask("tabs.close", {}, call); },
      resize: async (size: { width: number; height: number }, call: EngineCall) => { await this.ask("view", { ...size }, call); },
      flush: () => this.network.flush(),
      info: async (call: EngineCall) => { const { tabs } = await this.tabs(call); return { browser: `plasma ${VERSION}`, ...(tabs[0] && { url: tabs[0].location }) }; },
      extend: (step: any) => this.extension(step),
      dispose: () => (this.closed ??= (async () => { await this.network.flush().catch(() => {}); await this.program.ask("close", { ctx: this.ctx }).catch(() => {}); this.program.forget(this.ctx); })()),
    };
  }

  private extension(step: any) {
    const timeout = (_: unknown, options?: { timeout?: number }) => options?.timeout;
    const fits = (want: string | RegExp | undefined, got: string) => want === undefined || (typeof want === "string" ? want === got : want.test(got));
    const clock = (method: string, read: (value: any) => number) => step({ name: `context.clock.${method}` }, async (call: EngineCall, value: unknown) => { await this.ask("clock", { method, ms: read(value) }, call); });
    const downloads = (name: string, count: (options: any) => number) => step({ name, timeout }, async (call: EngineCall, trigger: () => Promise<void>, options?: { count?: number }) => {
      const from = this.downloads.length, want = count(options);
      await trigger();
      const files = await this.until(() => (this.downloads.length - from >= want ? this.downloads.slice(from, from + want) : undefined), call);
      return name === "context.waitForDownload" ? files[0] : files;
    });
    return {
      metadata: { browser: "plasma", version: VERSION },
      app: { baseUrl: this.base.href.replace(/\/$/, "") },
      keyboard: (own: object, on: any) => ({
        ...own,
        down: on({ name: "screen.keyboard.down" }, async (call: EngineCall, key: string) => { await this.ask("key", { key, down: true }, call); }),
        up: on({ name: "screen.keyboard.up" }, async (call: EngineCall, key: string) => { await this.ask("key", { key, down: false }, call); }),
        insertText: on({ name: "screen.keyboard.insertText" }, async (call: EngineCall, text: string) => { await this.ask("insert", { text }, call); }),
      }),
      screen: (screen: any, on: any) => {
        const mouse = (what: string) => on({ name: `screen.mouse.${what}` }, async (call: EngineCall, x = 0, y = 0) => { await this.ask("mouse", { do: what, x, y }, call); });
        return {
          locator: (selector: string, options?: { within?: any }) => core.customLocator(screen, { kind: "custom", type: "selector", value: selector }, { within: options?.within, api: "screen.locator" }),
          frameLocator: () => { throw lacks("frames"); },
          evaluate: on({ name: "screen.evaluate" }, async (call: EngineCall, fn: unknown, arg?: unknown) => unpack(await this.ask("eval", { code: pageCode(fn, arg) }, call))),
          reload: on({ name: "screen.reload", timeout: "navigation" }, async (call: EngineCall) => { await this.ask("reload", {}, call); }),
          forward: on({ name: "screen.forward", timeout: "navigation" }, async (call: EngineCall) => { await this.ask("forward", {}, call); }),
          waitForURL: on({ name: "screen.waitForURL", timeout: (_: unknown, o?: { timeout?: number }) => o?.timeout ?? "navigation", verifies: true }, async (call: EngineCall, url: string | RegExp) => {
            const wild = url === "" ? /^/ : typeof url === "string" && /[*{\\]/.test(url) ? glob(url, this.base.href) : undefined;
            await this.until(async () => { const { location } = await this.current(call); return (wild ? wild.test(location) : core.urlMatches(location, url, this.base.href)) || undefined; }, call);
          }),
          /** The page as short text for a model. */
          look: on({ name: "screen.look" }, (call: EngineCall, options?: { all?: boolean }) => this.ask("look", { all: options?.all ?? false }, call)),
          mouse: { move: mouse("move"), down: mouse("down"), up: mouse("up"), wheel: mouse("wheel") },
        };
      },
      context: {
        route: step({ name: "context.route" }, (call: EngineCall, pattern: any, handler: any, options?: { times?: number }) => this.network.route(pattern, handler, options?.times, call)),
        unroute: step({ name: "context.unroute" }, (call: EngineCall, pattern: any) => this.network.unroute(pattern, call)),
        unrouteAll: step({ name: "context.unrouteAll" }, (call: EngineCall) => this.network.unroute(undefined, call)),
        waitForResponse: step({ name: "context.waitForResponse", timeout }, (call: EngineCall, pattern: any) => this.network.wait("response", pattern, call)),
        waitForRequest: step({ name: "context.waitForRequest", timeout }, (call: EngineCall, pattern: any) => this.network.wait("request", pattern, call)),
        trackRequests: async () => { throw lacks("context.trackRequests"); },
        cookies: step({ name: "context.cookies" }, async (call: EngineCall, urls?: string | string[]) => {
          const all: Cookie[] = (await this.ask("cookies", {}, call)).map(({ expires, ...c }: any) => ({ ...c, ...(expires >= 0 && { expires }) }));
          if (urls === undefined) return all;
          const list = [urls].flat().map((u) => new URL(u, this.base.href));
          return all.filter((c) => list.some((u) => { const d = c.domain!; const path = c.path!; return (d.startsWith(".") ? u.hostname === d.slice(1) || u.hostname.endsWith(d) : u.hostname === d) && (u.pathname === path || u.pathname.startsWith(path.endsWith("/") ? path : `${path}/`)) && (!c.secure || u.protocol === "https:" || u.hostname === "localhost" || u.hostname === "127.0.0.1"); }));
        }),
        setCookies: step({ name: "context.setCookies" }, async (call: EngineCall, cookies: Cookie[]) => {
          for (const c of cookies) if (!c.name || (c.url === undefined) === (c.domain === undefined)) throw wrong("a cookie needs a name, and either url or domain");
          await this.ask("cookies.set", { list: JSON.stringify(cookies.map((c) => (c.url === undefined ? c : { ...c, url: new URL(c.url, this.base.href).href }))) }, call);
        }),
        clearCookies: step({ name: "context.clearCookies" }, async (call: EngineCall, filter: CookieFilter = {}) => {
          const all: Cookie[] = await this.ask("cookies", {}, call);
          await this.ask("cookies.set", { clear: true, list: JSON.stringify(all.filter((c) => !(fits(filter.name, c.name) && fits(filter.domain, c.domain!) && fits(filter.path, c.path!)))) }, call);
        }),
        setViewport: step({ name: "context.setViewport", viewport: (size: { width: number; height: number }) => ({ width: size.width, height: size.height, scale: 1 }) }, async (call: EngineCall, size: { width: number; height: number }) => { if (!(size?.width > 0 && size.height > 0)) throw wrong("setViewport needs a width and a height above 0"); await this.ask("view", { width: size.width, height: size.height }, call); }),
        emulateMedia: step({ name: "context.emulateMedia" }, async (call: EngineCall, media: Record<string, unknown>) => {
          for (const k of Object.keys(media)) if (k !== "colorScheme" && k !== "reducedMotion") throw lacks(`emulateMedia ${k}`);
          await this.ask("view", { ...("colorScheme" in media && { dark: media.colorScheme === "dark" }), ...("reducedMotion" in media && { still: media.reducedMotion === "reduce" }) }, call);
        }),
        setNetwork: step({ name: "context.setNetwork" }, async (call: EngineCall, state: string) => { if (state !== "online" && state !== "offline") throw wrong("setNetwork takes 'online' or 'offline'"); await this.ask("offline", { on: state === "offline" }, call); }),
        addInitScript: step({ name: "context.addInitScript" }, async (call: EngineCall, script: any, arg?: unknown) => { await this.ask("init", { code: typeof script === "string" ? script : typeof script === "function" ? `(${script})(${arg === undefined ? "" : JSON.stringify(arg)})` : readFileSync(script.path, "utf8") }, call); }),
        // Scripts can't wait for the test to think, so the answer has to be given beforehand.
        onDialog: step({ name: "context.onDialog" }, async (call: EngineCall, handler: "accept" | "dismiss" | DialogAnswer) => {
          if (typeof handler === "function") throw lacks("onDialog with a function; use 'accept', 'dismiss' or { accept: true, text }, and context.dialogs() for what was asked");
          const answer: DialogAnswer = typeof handler === "string" ? { accept: handler === "accept" } : handler;
          this.answers.push(answer);
          const tell = (c?: EngineCall) => this.ask("dialogs", { ...(this.answers.at(-1) ?? { accept: false }) }, c);
          await tell(call);
          return async () => { const at = this.answers.indexOf(answer); if (at >= 0) { this.answers.splice(at, 1); await tell(); } };
        }),
        dialogs: () => [...this.dialogs],
        waitForDownload: downloads("context.waitForDownload", () => 1),
        waitForDownloads: downloads("context.waitForDownloads", (o) => o?.count ?? 1),
        clock: {
          install: clock("install", (o?: { time?: ClockTime }) => time(o?.time ?? Date.now())),
          pauseAt: clock("pauseAt", time), setFixedTime: clock("setFixedTime", time), setSystemTime: clock("setSystemTime", time),
          resume: clock("resume", () => 0), runFor: clock("runFor", ticks), fastForward: clock("fastForward", ticks),
        },
      },
    };
  }
}
