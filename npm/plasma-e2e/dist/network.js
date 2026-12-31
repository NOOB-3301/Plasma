// Routes, and waiting for requests and responses.
import { readFileSync } from "node:fs";
import { core } from "./core.js";
const object = (pairs = []) => { const out = {}; for (const [k, v] of pairs) {
    const n = k.toLowerCase();
    out[n] = n in out ? `${out[n]}, ${v}` : v;
} return out; };
const bytes = (text) => new Uint8Array(Buffer.from(text, "base64"));
const base64 = (body) => Buffer.from(body).toString("base64");
const same = (a, b) => { const key = (p) => (typeof p === "string" || p instanceof RegExp ? String(p) : `${p.method.toUpperCase()} ${p.url}`); return key(a) === key(b); };
/** `*` stays inside a path segment, `**` does not, `{a,b}` picks, `\\` escapes. A path is one of the app's. */
export function glob(pattern, base) {
    const full = pattern.startsWith("/") ? new URL(base).origin + pattern : pattern;
    let out = "", deep = 0;
    for (let i = 0; i < full.length; i++) {
        const c = full[i];
        if (c === "\\" && i + 1 < full.length)
            out += full[++i].replace(/[^\w]/, "\\$&");
        else if (c === "*") {
            if (full[i + 1] === "*") {
                i++;
                if (full[i + 1] === "/" && (i === 1 || full[i - 2] === "/")) {
                    i++;
                    out += "(?:.*/)?";
                }
                else
                    out += ".*";
            }
            else
                out += "[^/]*";
        }
        else if (c === "{") {
            deep++;
            out += "(?:";
        }
        else if (c === "}" && deep) {
            deep--;
            out += ")";
        }
        else if (c === "," && deep)
            out += "|";
        else
            out += c.replace(/[^\w]/, "\\$&");
    }
    return new RegExp(`^${out}$`);
}
function response(url, status, headers, body, statusText = "") {
    const text = new TextDecoder().decode(body);
    return { url, status, ok: status >= 200 && status < 300, statusText, headers, body: async () => body, text: async () => text, json: async () => JSON.parse(text) };
}
export class Network {
    ask;
    base;
    failed;
    routes = [];
    running = new Set();
    seen = new Map();
    watching = false;
    waiters = new Set();
    constructor(ask, base, failed) {
        this.ask = ask;
        this.base = base;
        this.failed = failed;
    }
    matches(pattern, url, method) {
        const p = typeof pattern === "string" || pattern instanceof RegExp ? { url: pattern, method: undefined } : pattern;
        return (!p.method || p.method.toUpperCase() === method.toUpperCase()) && (typeof p.url === "string" ? glob(p.url, this.base) : new RegExp(p.url.source, p.url.flags.replace(/[gy]/g, ""))).test(url);
    }
    async route(pattern, handler, times, call) {
        this.routes.unshift({ pattern, handler, left: times ?? Infinity });
        if (this.routes.length === 1)
            await this.ask("route", { on: true }, call);
    }
    async unroute(pattern, call) {
        this.routes = pattern === undefined ? [] : this.routes.filter((r) => !same(r.pattern, pattern));
        if (!this.routes.length)
            await this.ask("route", { on: false }, call);
    }
    asked(e) {
        const work = this.answer(e).catch((error) => { this.failed(error); return this.ask("resolve", { req: e.req, do: "abort" }).catch(() => { }); }).then(() => { this.running.delete(work); });
        this.running.add(work);
    }
    async flush() { while (this.running.size)
        await Promise.all(this.running); }
    async answer(e) {
        const headers = e.headers;
        const request = { url: e.url, method: e.method, headers: object(headers), ...(e.body && { postData: Buffer.from(e.body, "base64").toString("utf8") }) };
        for (const route of [...this.routes]) {
            if (route.left <= 0 || !this.matches(route.pattern, e.url, e.method))
                continue;
            if (--route.left <= 0)
                this.routes = this.routes.filter((r) => r !== route);
            let decided = false;
            const once = (work) => async () => { if (decided)
                throw new core.TestError("INVALID_ARGUMENT", "the route was already decided"); decided = true; await work(); };
            let next = false;
            await route.handler({
                request,
                fetch: async () => {
                    const r = await fetch(e.url, { method: e.method, headers: headers.filter(([k]) => !/^(host|connection|content-length|accept-encoding)$/i.test(k)), ...(e.body && { body: Buffer.from(e.body, "base64") }), redirect: "manual" });
                    return response(r.url || e.url, r.status, Object.fromEntries(r.headers), new Uint8Array(await r.arrayBuffer()), r.statusText);
                },
                fulfill: (f) => once(() => this.ask("resolve", { req: e.req, do: "fulfill", ...this.reply(f) }))(),
                continue: (c = {}) => once(() => this.ask("resolve", { req: e.req, do: "continue", ...this.change(c, headers) }))(),
                fallback: () => once(async () => { next = true; })(),
                abort: () => once(() => this.ask("resolve", { req: e.req, do: "abort" }))(),
            });
            if (!decided)
                throw new core.TestError("INVALID_ARGUMENT", `the route handler for ${e.method} ${e.url} returned without fulfill, continue, fallback or abort`);
            if (!next)
                return;
        }
        await this.ask("resolve", { req: e.req, do: "continue" });
    }
    reply(f) {
        const headers = new Map(Object.entries(f.headers ?? {}).map(([k, v]) => [k.toLowerCase(), v]));
        let body = f.body ?? "";
        if (f.json !== undefined) {
            body = JSON.stringify(f.json);
            if (!headers.has("content-type"))
                headers.set("content-type", "application/json");
        }
        if (f.path !== undefined)
            body = readFileSync(f.path);
        if (f.contentType)
            headers.set("content-type", f.contentType);
        return { status: f.status ?? 200, headers: [...headers], body: base64(body) };
    }
    change(c, old) {
        const headers = c.headers && [...old.filter(([k]) => !Object.keys(c.headers).some((n) => n.toLowerCase() === k.toLowerCase())), ...Object.entries(c.headers).filter((h) => h[1] !== undefined)];
        return { ...(c.url && { url: new URL(c.url, this.base).href }), ...(c.method && { method: c.method }), ...(headers && { headers }), ...(c.postData !== undefined && { body: base64(c.postData) }) };
    }
    request(e) { const item = { seq: e.seq, request: { url: e.url, method: e.method, headers: object(e.headers), ...(e.body && { postData: Buffer.from(e.body, "base64").toString("utf8") }) } }; this.seen.set(e.seq, item); for (const w of this.waiters)
        w(item, false); }
    response(e) {
        const item = this.seen.get(e.seq);
        this.seen.delete(e.seq);
        if (!item || e.error)
            return;
        const r = response(e.url, e.status, object(e.headers), bytes(e.body));
        if (e.cut) {
            const no = async () => { throw new core.EngineError("UNSUPPORTED_CAPABILITY", `unsupported: the body of ${e.url} (only documents and fetches up to 256 KB are kept)`, { retryable: false }); };
            Object.assign(r, { body: no, text: no, json: no });
        }
        item.response = Object.assign(r, { request: item.request });
        for (const w of this.waiters)
            w(item, true);
    }
    /** The next request, or answered request, that fits. */
    async wait(what, pattern, call) {
        const armed = this.watching ? undefined : this.ask("watch", { on: true }, call);
        this.watching = true;
        return new Promise((done, failed) => {
            const end = () => { this.waiters.delete(look); call.signal.removeEventListener("abort", stop); };
            const stop = () => { end(); failed(call.signal.reason); };
            const look = async (item, answered) => {
                if (answered !== (what === "response"))
                    return;
                const value = (answered ? item.response : item.request);
                try {
                    if (typeof pattern === "function" ? await pattern(value) : this.matches(pattern, item.request.url, item.request.method)) {
                        end();
                        done(value);
                    }
                }
                catch (error) {
                    end();
                    failed(error);
                }
            };
            this.waiters.add(look);
            call.signal.addEventListener("abort", stop, { once: true });
            armed?.catch((error) => { end(); failed(error); });
        });
    }
}
