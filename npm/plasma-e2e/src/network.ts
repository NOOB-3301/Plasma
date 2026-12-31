// Routes, and waiting for requests and responses.
import { readFileSync } from "node:fs";
import type { EngineCall, WebResponse } from "@e2e-dev/core/engine";
import { core } from "./core.ts";
import type { Message, PageEvent } from "./program.ts";
import type { Changes, Fulfilment, PageResponse, Pattern, WebRequest, WebRoute } from "./types.ts";

type Handler = (route: WebRoute) => void | Promise<void>;
type Route = { pattern: Pattern; handler: Handler; left: number };
type Pairs = [string, string][];
type Seen = { seq: number; request: WebRequest; response?: PageResponse };

const object = (pairs: Pairs = []) => { const out: Record<string, string> = {}; for (const [k, v] of pairs) { const n = k.toLowerCase(); out[n] = n in out ? `${out[n]}, ${v}` : v; } return out; };
const bytes = (text: string) => new Uint8Array(Buffer.from(text, "base64"));
const base64 = (body: string | Uint8Array) => Buffer.from(body as Uint8Array).toString("base64");
const same = (a: Pattern, b: Pattern) => { const key = (p: Pattern) => (typeof p === "string" || p instanceof RegExp ? String(p) : `${p.method.toUpperCase()} ${p.url}`); return key(a) === key(b); };

/** `*` stays inside a path segment, `**` does not, `{a,b}` picks, `\\` escapes. A path is one of the app's. */
export function glob(pattern: string, base: string): RegExp {
  const full = pattern.startsWith("/") ? new URL(base).origin + pattern : pattern;
  let out = "", deep = 0;
  for (let i = 0; i < full.length; i++) {
    const c = full[i]!;
    if (c === "\\" && i + 1 < full.length) out += full[++i]!.replace(/[^\w]/, "\\$&");
    else if (c === "*") { if (full[i + 1] === "*") { i++; if (full[i + 1] === "/" && (i === 1 || full[i - 2] === "/")) { i++; out += "(?:.*/)?"; } else out += ".*"; } else out += "[^/]*"; }
    else if (c === "{") { deep++; out += "(?:"; }
    else if (c === "}" && deep) { deep--; out += ")"; }
    else if (c === "," && deep) out += "|";
    else out += c.replace(/[^\w]/, "\\$&");
  }
  return new RegExp(`^${out}$`);
}

function response(url: string, status: number, headers: Record<string, string>, body: Uint8Array, statusText = ""): WebResponse {
  const text = new TextDecoder().decode(body);
  return { url, status, ok: status >= 200 && status < 300, statusText, headers, body: async () => body, text: async () => text, json: async () => JSON.parse(text) } as unknown as WebResponse;
}

export class Network {
  private routes: Route[] = [];
  private running = new Set<Promise<void>>();
  private readonly seen = new Map<number, Seen>();
  private watching = false;
  private readonly waiters = new Set<(item: Seen, done: boolean) => void>();
  constructor(private readonly ask: (m: string, params?: Message, call?: EngineCall) => Promise<any>, private readonly base: string, private readonly failed: (error: unknown) => void) {}

  private matches(pattern: Pattern, url: string, method: string) {
    const p = typeof pattern === "string" || pattern instanceof RegExp ? { url: pattern, method: undefined } : pattern;
    return (!p.method || p.method.toUpperCase() === method.toUpperCase()) && (typeof p.url === "string" ? glob(p.url, this.base) : new RegExp(p.url.source, p.url.flags.replace(/[gy]/g, ""))).test(url);
  }

  async route(pattern: Pattern, handler: Handler, times: number | undefined, call: EngineCall) {
    this.routes.unshift({ pattern, handler, left: times ?? Infinity });
    if (this.routes.length === 1) await this.ask("route", { on: true }, call);
  }
  async unroute(pattern: Pattern | undefined, call: EngineCall) {
    this.routes = pattern === undefined ? [] : this.routes.filter((r) => !same(r.pattern, pattern));
    if (!this.routes.length) await this.ask("route", { on: false }, call);
  }

  asked(e: PageEvent) {
    const work = this.answer(e).catch((error) => { this.failed(error); return this.ask("resolve", { req: e.req, do: "abort" }).catch(() => {}); }).then(() => { this.running.delete(work); });
    this.running.add(work);
  }
  async flush() { while (this.running.size) await Promise.all(this.running); }

  private async answer(e: PageEvent) {
    const headers: Pairs = e.headers;
    const request: WebRequest = { url: e.url, method: e.method, headers: object(headers), ...(e.body && { postData: Buffer.from(e.body, "base64").toString("utf8") }) };
    for (const route of [...this.routes]) {
      if (route.left <= 0 || !this.matches(route.pattern, e.url, e.method)) continue;
      if (--route.left <= 0) this.routes = this.routes.filter((r) => r !== route);
      let decided = false;
      const once = (work: () => Promise<unknown>) => async () => { if (decided) throw new core.TestError("INVALID_ARGUMENT", "the route was already decided"); decided = true; await work(); };
      let next = false;
      await route.handler({
        request,
        fetch: async () => {
          const r = await fetch(e.url, { method: e.method, headers: headers.filter(([k]) => !/^(host|connection|content-length|accept-encoding)$/i.test(k)), ...(e.body && { body: Buffer.from(e.body, "base64") }), redirect: "manual" });
          return response(r.url || e.url, r.status, Object.fromEntries(r.headers), new Uint8Array(await r.arrayBuffer()), r.statusText);
        },
        fulfill: (f: Fulfilment) => once(() => this.ask("resolve", { req: e.req, do: "fulfill", ...this.reply(f) }))(),
        continue: (c: Changes = {}) => once(() => this.ask("resolve", { req: e.req, do: "continue", ...this.change(c, headers) }))(),
        fallback: () => once(async () => { next = true; })(),
        abort: () => once(() => this.ask("resolve", { req: e.req, do: "abort" }))(),
      });
      if (!decided) throw new core.TestError("INVALID_ARGUMENT", `the route handler for ${e.method} ${e.url} returned without fulfill, continue, fallback or abort`);
      if (!next) return;
    }
    await this.ask("resolve", { req: e.req, do: "continue" });
  }
  private reply(f: Fulfilment): Message {
    const headers = new Map(Object.entries(f.headers ?? {}).map(([k, v]) => [k.toLowerCase(), v]));
    let body: string | Uint8Array = f.body ?? "";
    if (f.json !== undefined) { body = JSON.stringify(f.json); if (!headers.has("content-type")) headers.set("content-type", "application/json"); }
    if (f.path !== undefined) body = readFileSync(f.path);
    if (f.contentType) headers.set("content-type", f.contentType);
    return { status: f.status ?? 200, headers: [...headers], body: base64(body) };
  }
  private change(c: Changes, old: Pairs): Message {
    const headers = c.headers && [...old.filter(([k]) => !Object.keys(c.headers!).some((n) => n.toLowerCase() === k.toLowerCase())), ...Object.entries(c.headers).filter((h) => h[1] !== undefined)];
    return { ...(c.url && { url: new URL(c.url, this.base).href }), ...(c.method && { method: c.method }), ...(headers && { headers }), ...(c.postData !== undefined && { body: base64(c.postData) }) };
  }

  request(e: PageEvent) { const item: Seen = { seq: e.seq, request: { url: e.url, method: e.method, headers: object(e.headers), ...(e.body && { postData: Buffer.from(e.body, "base64").toString("utf8") }) } }; this.seen.set(e.seq, item); for (const w of this.waiters) w(item, false); }
  response(e: PageEvent) {
    const item = this.seen.get(e.seq);
    this.seen.delete(e.seq);
    if (!item || e.error) return;
    const r = response(e.url, e.status, object(e.headers), bytes(e.body));
    if (e.cut) { const no = async () => { throw new core.EngineError("UNSUPPORTED_CAPABILITY", `unsupported: the body of ${e.url} (only documents and fetches up to 256 KB are kept)`, { retryable: false }); }; Object.assign(r, { body: no, text: no, json: no }); }
    item.response = Object.assign(r, { request: item.request }) as PageResponse;
    for (const w of this.waiters) w(item, true);
  }

  /** The next request, or answered request, that fits. */
  async wait<T extends WebRequest | PageResponse>(what: "request" | "response", pattern: Pattern | ((item: T) => boolean | Promise<boolean>), call: EngineCall): Promise<T> {
    const armed = this.watching ? undefined : this.ask("watch", { on: true }, call);
    this.watching = true;
    return new Promise<T>((done, failed) => {
      const end = () => { this.waiters.delete(look); call.signal.removeEventListener("abort", stop); };
      const stop = () => { end(); failed(call.signal.reason); };
      const look = async (item: Seen, answered: boolean) => {
        if (answered !== (what === "response")) return;
        const value = (answered ? item.response : item.request) as T;
        try { if (typeof pattern === "function" ? await pattern(value) : this.matches(pattern, item.request.url, item.request.method)) { end(); done(value); } } catch (error) { end(); failed(error); }
      };
      this.waiters.add(look);
      call.signal.addEventListener("abort", stop, { once: true });
      armed?.catch((error) => { end(); failed(error); });
    });
  }
}
