// The shop's API as one `(req, res, next)` handler, without dependencies.
//
// Each session has its own copy of the seed data, so tests that run at the same time don't meet. POST
// /api/test/reset restores the caller's copy. GET /api/test/start?as=ada&bug=<id>&next=/orders sets the
// session up and redirects: `bug` turns on one planted bug (see testapp/bugs), read from the `bug` cookie
// by this file and by src/bugs.ts.
import { seed, STATUSES } from "./data.mjs";
const USER = { email: "ada@example.com", password: "correct horse", name: "Ada Lovelace" };
const PAGE = 20;

export function createApi({ slow = 600 } = {}) {
  const sessions = new Map();
  let made = 0;
  const open = () => { const id = `s${++made}`; sessions.set(id, seed()); return id; };

  return async function api(req, res, next) {
    const url = new URL(req.url, "http://shop.test");
    const path = url.pathname, q = url.searchParams;
    if (!path.startsWith("/api/")) return next();
    const cookies = Object.fromEntries((req.headers.cookie ?? "").split(/;\s*/).filter(Boolean).map((c) => [c.slice(0, c.indexOf("=")), decodeURIComponent(c.slice(c.indexOf("=") + 1))]));
    const bug = (name) => cookies.bug === name;
    const send = (status, body, headers = {}) => {
      res.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers });
      res.end(JSON.stringify(body));
    };
    const route = `${req.method} ${path}`;
    const id = Number(path.match(/\/(\d+)(\/|$)/)?.[1]);

    if (route === "GET /api/health") return send(200, { ok: true });
    if (route === "GET /api/test/start") {
      const set = [`bug=${q.get("bug") ?? ""}; Path=/${q.get("bug") ? "" : "; Max-Age=0"}`];
      if (q.get("as")) set.push(`sid=${open()}; Path=/; HttpOnly; SameSite=Lax`);
      const to = q.get("next") ?? "/";
      return res.writeHead(302, { location: /^\/(?![/\\])/.test(to) ? to : "/", "set-cookie": set }).end();
    }
    if (route === "POST /api/login") {
      const body = await json(req);
      if (body.email !== USER.email || body.password !== USER.password) return send(401, { error: "Wrong email or password" });
      return send(200, { name: USER.name, email: USER.email }, { "set-cookie": `sid=${open()}; Path=/; HttpOnly; SameSite=Lax` });
    }
    const shop = sessions.get(cookies.sid);
    if (route === "POST /api/test/reset") { if (shop) sessions.set(cookies.sid, seed()); else sessions.clear(); return send(200, { ok: true }); }
    if (!shop) return send(401, { error: "Please sign in" });

    if (route === "GET /api/me") return send(200, { name: USER.name, email: USER.email });
    if (route === "POST /api/logout") { sessions.delete(cookies.sid); return send(200, { ok: true }, { "set-cookie": "sid=; Path=/; Max-Age=0" }); }
    if (route === "GET /api/orders") {
      const text = (q.get("q") ?? "").toLowerCase(), status = q.get("status") ?? "", sort = q.get("sort") || "id";
      const key = sort.replace("-", ""), sign = sort.startsWith("-") ? -1 : 1;
      const list = shop.orders.filter((o) => (!status || o.status === status) && `${o.id} ${o.customer}`.toLowerCase().includes(text));
      const by = (o) => (bug("wrong-sort") && key === "total" ? String(o.total) : o[key]);
      list.sort((a, b) => sign * (by(a) < by(b) ? -1 : by(a) > by(b) ? 1 : 0) || a.id - b.id);
      const page = Math.max(1, Number(q.get("page")) || 1), at = (page - 1) * PAGE - (bug("page-off-by-one") && page > 1 ? 1 : 0);
      return send(200, { orders: list.slice(at, at + PAGE).map(({ items, notes, history, ...o }) => ({ ...o, count: items.length })), count: list.length, page, pages: Math.max(1, Math.ceil(list.length / PAGE)) });
    }
    if (/^\/api\/orders\/\d+(\/\w+)?$/.test(path)) {
      const order = shop.orders.find((o) => o.id === id);
      if (!order) return send(404, { error: `Order ${id} was not found` });
      const show = () => send(200, bug("wrong-total") ? { ...order, total: order.total - order.shipping } : order);
      if (req.method === "GET") return show();
      if (req.method === "DELETE") { shop.orders = shop.orders.filter((o) => o !== order); return send(200, { ok: true }); }
      if (path.endsWith("/refund") && req.method === "POST") {
        if (order.status === "refunded") return send(409, { error: `Order ${id} is already refunded` });
        order.status = "refunded"; order.history.push({ at: "2026-04-10", text: "Refunded" }); return show();
      }
      if (path.endsWith("/status") && req.method === "POST") {
        const { status } = await json(req);
        if (!STATUSES.includes(status)) return send(400, { error: "Unknown status" });
        order.status = status; order.history.push({ at: "2026-04-10", text: `Marked as ${status}` }); return show();
      }
      if (path.endsWith("/notes") && req.method === "POST") { order.notes.push({ id: order.notes.length + 1, text: String((await json(req)).text) }); return show(); }
    }
    if (route === "GET /api/products") {
      const text = (q.get("q") ?? "").toLowerCase(), from = Number(q.get("cursor")) || 0;
      const list = shop.products.filter((p) => `${p.name} ${p.sku}`.toLowerCase().includes(text));
      return send(200, { products: list.slice(from, from + 15), count: list.length, next: from + 15 < list.length ? from + 15 : null });
    }
    if (route === "POST /api/products") {
      const { fields, files } = multipart(await raw(req), req.headers["content-type"] ?? "");
      const price = Math.round(Number(fields.price) * 100);
      if (!fields.name || !Number.isFinite(price)) return send(400, { error: "Name and price are needed" });
      await wait(150); // long enough for a second click to arrive
      const file = files.image?.size ? files.image : null;
      const product = { id: shop.nextProduct++, name: fields.name, sku: fields.sku, price, stock: Number(fields.stock), category: fields.category, active: fields.active === "true", available: fields.available, description: fields.description, shipping: fields.shipping, image: file && { name: bug("upload-name") ? "file" : file.name, size: file.size, type: file.type } };
      shop.products.unshift(product);
      return send(201, product);
    }
    if (/^GET \/api\/products\/\d+$/.test(route)) {
      const product = shop.products.find((p) => p.id === id);
      return product ? send(200, product) : send(404, { error: `Product ${id} was not found` });
    }
    if (route === "GET /api/slow") { await wait(Math.min(5000, Number(q.get("ms")) || slow)); return send(200, { report: "57 orders, 60 products" }); }
    if (route === "GET /api/fail") return send(500, { error: "The report service is down" });
    if (route === "GET /api/live") {
      // Visitors: 41, 42, 43 ... one every 200 ms, up to 60.
      res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-store", connection: "keep-alive" });
      let n = 41;
      const tick = () => { res.write(`event: visitors\ndata: ${JSON.stringify({ visitors: n })}\n\n`); if (n++ === 60) clearInterval(timer); };
      const timer = setInterval(tick, 200); tick();
      req.on("close", () => clearInterval(timer));
      return;
    }
    return send(404, { error: "No such address" });
  };
}

const wait = (ms) => new Promise((done) => setTimeout(done, ms));
async function raw(req) { const parts = []; for await (const p of req) parts.push(p); return Buffer.concat(parts); }
async function json(req) { try { return JSON.parse((await raw(req)).toString() || "{}"); } catch { return {}; } }
function multipart(body, type) {
  const fields = {}, files = {}, boundary = type.match(/boundary="?([^";]+)/)?.[1];
  if (!boundary) return { fields, files };
  const mark = Buffer.from(`--${boundary}`);
  for (let at = body.indexOf(mark); at >= 0;) {
    const end = body.indexOf(mark, at + mark.length);
    if (end < 0) break;
    const part = body.subarray(at + mark.length + 2, end - 2), split = part.indexOf("\r\n\r\n");
    const head = part.subarray(0, split).toString(), data = part.subarray(split + 4);
    const name = head.match(/ name="([^"]*)"/)?.[1], file = head.match(/filename="([^"]*)"/)?.[1];
    if (file === undefined) fields[name] = data.toString();
    else files[name] = { name: file, size: data.length, type: head.match(/content-type:\s*(\S+)/i)?.[1] ?? "" };
    at = end;
  }
  return { fields, files };
}
