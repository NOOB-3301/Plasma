// The Plasma engine for e2e: `plasma({ app: { url } })` in a target. The browser does the finding, waiting and acting;
// this file translates between e2e's engine contract and the messages of `plasma serve --connect`.
import { readFileSync } from "node:fs";
import { core } from "./core.js";
import { glob, Network } from "./network.js";
import { findProgram, Program } from "./program.js";
export { findProgram } from "./program.js";
const VERSION = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")).version;
const KINDS = ["tap", "doubleTap", "multiTap", "secondaryTap", "longPress", "fill", "clear", "press", "check", "uncheck", "focus", "blur", "hover", "scrollIntoView", "scrollTo", "selectOption", "setInputFiles", "setInputFilePayloads", "dragTo", "swipe"];
const lacks = (what) => new core.EngineError("UNSUPPORTED_CAPABILITY", `unsupported: ${what}`, { retryable: false });
const wrong = (text) => new core.TestError("INVALID_ARGUMENT", text);
export function plasma(options) {
    const config = (text) => new core.ConfigurationError("INVALID_CONFIG", text);
    if (typeof options !== "object" || options === null)
        throw config("plasma() takes options, such as plasma({ app: { url: 'http://localhost:3000' } })");
    const known = new Set(["app", "path", "viewport", "allowUnsupported"]);
    for (const key of Object.keys(options))
        if (!known.has(key))
            throw config(`plasma() has no option ${key}; there is ${[...known].join(", ")}`);
    const { app, viewport } = options, allowed = options.allowUnsupported ?? [];
    if (!app || (typeof app.url === "string") === (typeof app.service === "string"))
        throw config("plasma() needs app.url or app.service");
    if (!Array.isArray(allowed) || allowed.some((x) => typeof x !== "string" || !x))
        throw config("allowUnsupported is a list of feature names, such as ['canvas']");
    if (viewport && !(viewport.width > 0 && viewport.height > 0))
        throw config("viewport needs a width and a height above 0");
    const fixed = app.url === undefined ? undefined : core.normalizeBaseUrl(app.url);
    return core.defineEngine({
        name: "plasma", version: VERSION, platform: "web",
        ...(app.service !== undefined && { service: app.service }),
        appIdentity: () => (fixed ? fixed.origin + fixed.basePath : `service:${app.service}`),
        async doctor({ projectRoot } = {}) {
            try {
                return [{ id: "browser", status: "pass", message: `Plasma at ${findProgram(options.path, projectRoot)}` }];
            }
            catch (error) {
                return [{ id: "browser", status: "fail", message: error.message }];
            }
        },
        async start({ services, projectRoot, signal }) {
            const base = fixed ?? core.normalizeBaseUrl((services?.[app.service]).url);
            const program = await Program.start(findProgram(options.path, projectRoot), signal);
            return {
                async launch({ onEvent, traced, signal }) {
                    const ctx = await program.ask("open", { ...viewport }, { signal, timeoutMs: 30_000 });
                    const client = new Client(program, ctx, base, allowed, onEvent ?? (() => { }), traced ?? false);
                    if (traced)
                        await client.ask("watch", { on: true });
                    return client.handle();
                },
                dispose: () => program.close(),
            };
        },
    });
}
/** Page functions run as source text; what they return comes back as JSON. */
function pageCode(fn, arg) {
    if (typeof fn !== "function" && typeof fn !== "string")
        throw wrong("evaluate takes a function or a string");
    if (arg !== undefined)
        core.validateJsonValue(arg, { label: "the argument" });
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
const unpack = (text) => (text === "" ? undefined : JSON.parse(text));
const time = (t) => { const ms = t instanceof Date ? t.getTime() : typeof t === "string" ? Date.parse(t) : t; if (!Number.isFinite(ms))
    throw wrong(`${String(t)} is not a time`); return ms; };
function ticks(t) {
    const ms = typeof t === "number" ? t : /^\d+(:\d\d){0,2}$/.test(t) ? t.split(":").reduce((sum, x) => sum * 60 + Number(x), 0) * 1000 : NaN;
    if (!Number.isFinite(ms) || ms < 0)
        throw wrong(`${t} is not a length of time: use milliseconds, "mm:ss" or "hh:mm:ss"`);
    return ms;
}
class Client {
    program;
    ctx;
    base;
    allowed;
    emit;
    traced;
    network;
    answers = [];
    downloads = [];
    turned = new Set();
    dialogs = [];
    closed;
    constructor(program, ctx, base, allowed, emit, traced) {
        this.program = program;
        this.ctx = ctx;
        this.base = base;
        this.allowed = allowed;
        this.emit = emit;
        this.traced = traced;
        this.network = new Network((m, params, call) => this.ask(m, params, call), base.href, (error) => emit({ type: "error", error }));
        program.listen(ctx, (event, first) => this.heard(event, first));
    }
    ask(m, params = {}, call) {
        const id = call?.screenId;
        const tab = id === undefined ? undefined : id === core.FIRST_SCREEN ? "first" : Number(id.slice(1));
        return this.program.ask(m, { ctx: this.ctx, ...(tab !== undefined && { tab }), ...params }, call);
    }
    heard(e, first) {
        const at = { screenId: `t${e.tab}`, ...(e.tab === first && { firstScreen: true }) };
        switch (e.type) {
            case "console": return this.emit({ type: "console", level: e.level, text: e.text, ...(e.url && { location: { url: e.url, line: e.line, column: e.column } }), ...at });
            case "pageError": {
                const [, name = "Error", message] = /^(?:Uncaught )?(?:([A-Z]\w*): )?([^]*)$/.exec(e.text);
                return this.emit({ type: "pageError", error: { name, message: message ?? e.text, stack: e.stack ?? "" }, ...at });
            }
            case "unsupported":
                if (!this.allowed.some((a) => e.name === a || e.name.startsWith(`${a} `)))
                    this.emit({ type: "error", error: new core.EngineError("UNSUPPORTED_CAPABILITY", `unsupported: ${e.name} (the page asked for it; allowUnsupported lets it pass)`, { retryable: false }) });
                return;
            case "url":
                for (const f of [...this.turned])
                    f();
                if (e.url !== "about:blank")
                    this.emit({ type: "navigation", line: `navigated to ${e.url.startsWith(this.base.origin) ? e.url.slice(this.base.origin.length) || "/" : e.url}` });
                return;
            case "dialog":
                this.dialogs.push({ type: e.kind, message: e.message, accepted: e.accepted });
                if (!this.answers.length && e.kind !== "beforeunload")
                    this.emit({ type: "error", error: new core.TestError("UNHANDLED_DIALOG", `the page opened a dialog that no handler answered, so it was dismissed: ${e.kind} "${e.message}". Call context.onDialog('accept') or 'dismiss' before the step that opens it`) });
                return;
            case "asked": return this.network.asked(e);
            case "request": return this.network.request(e);
            case "response":
                if (e.error || e.status >= 400 || this.traced)
                    this.emit({ type: "network", method: e.method, url: e.url, ...(e.status && { status: e.status }), ...(e.error && { error: e.error }), resourceType: String(e.kind).toLowerCase(), durationMs: e.ms, ...(e.mime && { contentType: e.mime }), responseBytes: e.size, ...(e.status >= 400 && /json|text/.test(e.mime) && { responseBody: Buffer.from(e.body, "base64").toString("utf8") }) });
                if (e.headers)
                    this.network.response(e);
                return;
            case "download": {
                this.downloads.push({ path: e.path, suggestedFilename: e.name });
                for (const f of [...this.turned])
                    f();
                return this.emit({ type: "download", data: new Blob([new Uint8Array(readFileSync(e.path))]), suggestedFilename: e.name });
            }
        }
    }
    /** Waits for something that changes with an address or a download. */
    until(look, call) {
        return new Promise((done, failed) => {
            const end = () => { this.turned.delete(again); call.signal.removeEventListener("abort", stop); };
            const stop = () => { end(); failed(call.signal.reason); };
            const again = async () => { try {
                const v = await look();
                if (v !== undefined) {
                    end();
                    done(v);
                }
            }
            catch (error) {
                end();
                failed(error);
            } };
            this.turned.add(again);
            call.signal.addEventListener("abort", stop, { once: true });
            void again();
        });
    }
    async go(url, wait, call) { await this.ask("navigate", { url: core.resolveNavigationUrl(url, this.base).url, wait }, call); }
    async tabs(call) { return this.ask("tabs", {}, call); }
    async current(call) {
        const { first, active, tabs } = await this.tabs(call), id = call.screenId === undefined ? active : call.screenId === core.FIRST_SCREEN ? first : Number(call.screenId.slice(1));
        const tab = tabs.find((t) => t.id === id);
        if (!tab)
            throw new core.EngineError("INVALID_STATE", "no page is open", { retryable: false });
        return tab;
    }
    async act(ref, action, call) {
        let plain = action;
        if (action.kind === "setInputFilePayloads")
            plain = { ...action, files: action.files.map((f) => ({ ...f, buffer: Buffer.from(f.buffer).toString("base64") })) };
        if (action.kind === "dragTo")
            plain = { ...action, target: action.target.id };
        await this.ask("act", { ref: ref.id, action: plain, agent: call.origin === "agent" }, call);
    }
    handle() {
        const picture = async (options, call) => new Uint8Array(Buffer.from(await this.ask("shot", { full: options.fullPage ?? false, ...(options.clip && { clip: options.clip }) }, call), "base64"));
        return {
            baseUrl: this.base.href, logs: true, errors: true, domClasses: true,
            navigate: ({ url, options = {} }, call) => {
                const { waitUntil = "domcontentloaded", ...rest } = options;
                if (Object.keys(rest).length)
                    throw wrong(`navigate has no option ${Object.keys(rest)[0]}`);
                if (!["domcontentloaded", "load", "networkidle"].includes(waitUntil))
                    throw wrong(`waitUntil is domcontentloaded, load or networkidle, not ${waitUntil}`);
                return this.go(url, waitUntil, call);
            },
            back: async (call) => { await this.ask("back", {}, call); },
            locate: (expr, call) => this.ask("locate", { expr }, call),
            actions: { kinds: KINDS, modifiers: true },
            perform: (ref, action, call) => this.act(ref, action, call),
            pointerActions: { kinds: ["tap"] },
            performAt: async (point, action, call) => { if (action.kind !== "tap")
                throw lacks(`${action.kind} at a point`); await this.ask("mouse", { do: "tap", x: point.x, y: point.y }, call); },
            measureViewportIntersection: async (ref, call) => { const ratio = await this.ask("ratio", { ref: ref.id }, call); return { intersects: ratio > 0, ratio }; },
            keyboard: {
                type: async ({ text, replace }, call) => { await this.ask("type", { text, replace: replace ?? false }, call); },
                press: async ({ key, modifiers = [] }, call) => { await this.ask("press", { key: [...modifiers, key].join("+") }, call); },
            },
            observe: async (options, call) => {
                const o = await this.ask("observe", {}, call), { tabs, active } = await this.tabs(call);
                return {
                    location: o.location, root: o.root, viewport: { width: o.width, height: o.height }, screens: { count: tabs.length, active: Math.max(0, tabs.findIndex((t) => t.id === active)) },
                    ...(options?.pixels && { pixels: { data: await picture(options, call), mediaType: "image/png", logicalWidth: o.width, scale: 1 } }),
                };
            },
            artifacts: { screenshot: async (options, call) => new Blob([await picture(options, call)], { type: "image/png" }) },
            screens: {
                list: async (call) => { const { first, active, tabs } = await this.tabs(call); return { screens: tabs.map((t) => ({ id: `t${t.id}`, title: t.title, location: t.location })), ...(tabs.some((t) => t.id === first) && { primaryId: `t${first}` }), ...(tabs.length && { activeId: `t${active}` }) }; },
                focus: async ({ id }, call) => { await this.ask("tab.focus", { tab: Number(id.slice(1)) }, call); },
                close: async ({ id }, call) => { await this.ask("tab.close", { tab: Number(id.slice(1)) }, call); },
                open: async (call) => ({ id: `t${await this.ask("tab.open", {}, call)}`, title: "", location: "about:blank" }),
                url: async (call) => (await this.current(call)).location,
                title: async (call) => (await this.current(call)).title,
            },
            storage: {
                get: async (call) => ({ data: new Blob([JSON.stringify({ plasma: 1, cookies: await this.ask("cookies", {}, call), origins: await this.ask("storage", {}, call) })]) }),
                set: async ({ data }, call) => {
                    let saved;
                    try {
                        saved = JSON.parse(await data.text());
                    }
                    catch { /* told below */ }
                    if (saved?.plasma !== 1)
                        throw new core.TestError("INVALID_ARGUMENT", "this saved session was not made by Plasma");
                    await this.ask("cookies.set", { clear: true, list: JSON.stringify(saved.cookies) }, call);
                    await this.ask("storage.set", { origins: saved.origins }, call);
                },
            },
            reset: async (call) => { await this.ask("reset", {}, call); },
            openApp: async (options, call) => { if (options?.restart)
                await this.ask("tabs.close", {}, call); await this.go(this.base.href, "domcontentloaded", call); },
            closeApp: async (call) => { await this.ask("tabs.close", {}, call); },
            resize: async (size, call) => { await this.ask("view", { ...size }, call); },
            flush: () => this.network.flush(),
            info: async (call) => { const { tabs } = await this.tabs(call); return { browser: `plasma ${VERSION}`, ...(tabs[0] && { url: tabs[0].location }) }; },
            extend: (step) => this.extension(step),
            dispose: () => (this.closed ??= (async () => { await this.network.flush().catch(() => { }); await this.program.ask("close", { ctx: this.ctx }).catch(() => { }); this.program.forget(this.ctx); })()),
        };
    }
    extension(step) {
        const timeout = (_, options) => options?.timeout;
        const fits = (want, got) => want === undefined || (typeof want === "string" ? want === got : want.test(got));
        const clock = (method, read) => step({ name: `context.clock.${method}` }, async (call, value) => { await this.ask("clock", { method, ms: read(value) }, call); });
        const downloads = (name, count) => step({ name, timeout }, async (call, trigger, options) => {
            const from = this.downloads.length, want = count(options);
            await trigger();
            const files = await this.until(() => (this.downloads.length - from >= want ? this.downloads.slice(from, from + want) : undefined), call);
            return name === "context.waitForDownload" ? files[0] : files;
        });
        return {
            metadata: { browser: "plasma", version: VERSION },
            app: { baseUrl: this.base.href.replace(/\/$/, "") },
            keyboard: (own, on) => ({
                ...own,
                down: on({ name: "screen.keyboard.down" }, async (call, key) => { await this.ask("key", { key, down: true }, call); }),
                up: on({ name: "screen.keyboard.up" }, async (call, key) => { await this.ask("key", { key, down: false }, call); }),
                insertText: on({ name: "screen.keyboard.insertText" }, async (call, text) => { await this.ask("insert", { text }, call); }),
            }),
            screen: (screen, on) => {
                const mouse = (what) => on({ name: `screen.mouse.${what}` }, async (call, x = 0, y = 0) => { await this.ask("mouse", { do: what, x, y }, call); });
                return {
                    locator: (selector, options) => core.customLocator(screen, { kind: "custom", type: "selector", value: selector }, { within: options?.within, api: "screen.locator" }),
                    frameLocator: () => { throw lacks("frames"); },
                    evaluate: on({ name: "screen.evaluate" }, async (call, fn, arg) => unpack(await this.ask("eval", { code: pageCode(fn, arg) }, call))),
                    reload: on({ name: "screen.reload", timeout: "navigation" }, async (call) => { await this.ask("reload", {}, call); }),
                    forward: on({ name: "screen.forward", timeout: "navigation" }, async (call) => { await this.ask("forward", {}, call); }),
                    waitForURL: on({ name: "screen.waitForURL", timeout: (_, o) => o?.timeout ?? "navigation", verifies: true }, async (call, url) => {
                        const wild = url === "" ? /^/ : typeof url === "string" && /[*{\\]/.test(url) ? glob(url, this.base.href) : undefined;
                        await this.until(async () => { const { location } = await this.current(call); return (wild ? wild.test(location) : core.urlMatches(location, url, this.base.href)) || undefined; }, call);
                    }),
                    /** The page as short text for a model. */
                    look: on({ name: "screen.look" }, (call, options) => this.ask("look", { all: options?.all ?? false }, call)),
                    mouse: { move: mouse("move"), down: mouse("down"), up: mouse("up"), wheel: mouse("wheel") },
                };
            },
            context: {
                route: step({ name: "context.route" }, (call, pattern, handler, options) => this.network.route(pattern, handler, options?.times, call)),
                unroute: step({ name: "context.unroute" }, (call, pattern) => this.network.unroute(pattern, call)),
                unrouteAll: step({ name: "context.unrouteAll" }, (call) => this.network.unroute(undefined, call)),
                waitForResponse: step({ name: "context.waitForResponse", timeout }, (call, pattern) => this.network.wait("response", pattern, call)),
                waitForRequest: step({ name: "context.waitForRequest", timeout }, (call, pattern) => this.network.wait("request", pattern, call)),
                trackRequests: async () => { throw lacks("context.trackRequests"); },
                cookies: step({ name: "context.cookies" }, async (call, urls) => {
                    const all = (await this.ask("cookies", {}, call)).map(({ expires, ...c }) => ({ ...c, ...(expires >= 0 && { expires }) }));
                    if (urls === undefined)
                        return all;
                    const list = [urls].flat().map((u) => new URL(u, this.base.href));
                    return all.filter((c) => list.some((u) => { const d = c.domain; const path = c.path; return (d.startsWith(".") ? u.hostname === d.slice(1) || u.hostname.endsWith(d) : u.hostname === d) && (u.pathname === path || u.pathname.startsWith(path.endsWith("/") ? path : `${path}/`)) && (!c.secure || u.protocol === "https:" || u.hostname === "localhost" || u.hostname === "127.0.0.1"); }));
                }),
                setCookies: step({ name: "context.setCookies" }, async (call, cookies) => {
                    for (const c of cookies)
                        if (!c.name || (c.url === undefined) === (c.domain === undefined))
                            throw wrong("a cookie needs a name, and either url or domain");
                    await this.ask("cookies.set", { list: JSON.stringify(cookies.map((c) => (c.url === undefined ? c : { ...c, url: new URL(c.url, this.base.href).href }))) }, call);
                }),
                clearCookies: step({ name: "context.clearCookies" }, async (call, filter = {}) => {
                    const all = await this.ask("cookies", {}, call);
                    await this.ask("cookies.set", { clear: true, list: JSON.stringify(all.filter((c) => !(fits(filter.name, c.name) && fits(filter.domain, c.domain) && fits(filter.path, c.path)))) }, call);
                }),
                setViewport: step({ name: "context.setViewport", viewport: (size) => ({ width: size.width, height: size.height, scale: 1 }) }, async (call, size) => { if (!(size?.width > 0 && size.height > 0))
                    throw wrong("setViewport needs a width and a height above 0"); await this.ask("view", { width: size.width, height: size.height }, call); }),
                emulateMedia: step({ name: "context.emulateMedia" }, async (call, media) => {
                    for (const k of Object.keys(media))
                        if (k !== "colorScheme" && k !== "reducedMotion")
                            throw lacks(`emulateMedia ${k}`);
                    await this.ask("view", { ...("colorScheme" in media && { dark: media.colorScheme === "dark" }), ...("reducedMotion" in media && { still: media.reducedMotion === "reduce" }) }, call);
                }),
                setNetwork: step({ name: "context.setNetwork" }, async (call, state) => { if (state !== "online" && state !== "offline")
                    throw wrong("setNetwork takes 'online' or 'offline'"); await this.ask("offline", { on: state === "offline" }, call); }),
                addInitScript: step({ name: "context.addInitScript" }, async (call, script, arg) => { await this.ask("init", { code: typeof script === "string" ? script : typeof script === "function" ? `(${script})(${arg === undefined ? "" : JSON.stringify(arg)})` : readFileSync(script.path, "utf8") }, call); }),
                // Scripts can't wait for the test to think, so the answer has to be given beforehand.
                onDialog: step({ name: "context.onDialog" }, async (call, handler) => {
                    if (typeof handler === "function")
                        throw lacks("onDialog with a function; use 'accept', 'dismiss' or { accept: true, text }, and context.dialogs() for what was asked");
                    const answer = typeof handler === "string" ? { accept: handler === "accept" } : handler;
                    this.answers.push(answer);
                    const tell = (c) => this.ask("dialogs", { ...(this.answers.at(-1) ?? { accept: false }) }, c);
                    await tell(call);
                    return async () => { const at = this.answers.indexOf(answer); if (at >= 0) {
                        this.answers.splice(at, 1);
                        await tell();
                    } };
                }),
                dialogs: () => [...this.dialogs],
                waitForDownload: downloads("context.waitForDownload", () => 1),
                waitForDownloads: downloads("context.waitForDownloads", (o) => o?.count ?? 1),
                clock: {
                    install: clock("install", (o) => time(o?.time ?? Date.now())),
                    pauseAt: clock("pauseAt", time), setFixedTime: clock("setFixedTime", time), setSystemTime: clock("setSystemTime", time),
                    resume: clock("resume", () => 0), runFor: clock("runFor", ticks), fastForward: clock("fastForward", ticks),
                },
            },
        };
    }
}
