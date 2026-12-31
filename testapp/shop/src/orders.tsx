import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Download, MoreHorizontal } from "lucide-react";
import { api, type Order, type OrderRow, type Status } from "./api.ts";
import { bug } from "./bugs.ts";
import { date, money } from "./format.ts";
import { useUi } from "./store.ts";
import { Confirm, Modal, Problem, Tabs, useDebounced } from "./ui.tsx";

const COLORS: Record<Status, string> = { pending: "bg-amber-100 text-amber-900", paid: "bg-green-100 text-green-900", shipped: "bg-blue-100 text-blue-900", refunded: "bg-slate-200 text-slate-800" };
const Badge = ({ status }: { status: Status }) => <span className={`rounded-full px-2 py-0.5 text-xs ${COLORS[status]}`}>{status}</span>;

function RowMenu({ order, onDelete }: { order: OrderRow; onDelete(): void }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const client = useQueryClient(), show = useUi((s) => s.show);
  const refund = useMutation({
    mutationFn: () => api(`/orders/${order.id}/refund`, { method: "POST" }),
    onSuccess: () => { show(`Order ${order.id} refunded`); return client.invalidateQueries({ queryKey: ["orders"] }); },
    onError: (e) => show(e.message),
  });
  useEffect(() => {
    if (!open) return;
    box.current!.querySelector<HTMLElement>("[role=menuitem]:not([aria-disabled=true])")?.focus();
    const away = (e: MouseEvent) => { if (!box.current!.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", away);
    return () => document.removeEventListener("mousedown", away);
  }, [open]);
  const close = () => { setOpen(false); box.current!.querySelector("button")!.focus(); };
  const item = "block w-full rounded px-3 py-1.5 text-left text-sm hover:bg-slate-100 focus:bg-slate-100 aria-disabled:opacity-50";
  return (
    <div ref={box} className="relative inline-block" onKeyDown={(e) => {
      if (e.key === "Escape") close();
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
      e.preventDefault();
      const all = [...box.current!.querySelectorAll<HTMLElement>("[role=menuitem]")];
      const at = all.indexOf(document.activeElement as HTMLElement);
      all[(at + (e.key === "ArrowDown" ? 1 : -1) + all.length) % all.length]?.focus();
    }}>
      <button type="button" className="btn px-1.5 py-1" aria-haspopup="menu" aria-expanded={open} aria-label={bug("missing-label") ? undefined : `Actions for order ${order.id}`} onClick={() => setOpen(!open)}><MoreHorizontal size={16} aria-hidden /></button>
      {open && (
        <div role="menu" aria-label={`Order ${order.id}`} className="absolute right-0 z-20 mt-1 w-40 rounded-md border border-slate-200 bg-white p-1 text-slate-900 shadow-lg">
          <button type="button" role="menuitem" tabIndex={-1} className={item} aria-disabled={order.status === "refunded"} onClick={() => { if (order.status === "refunded") return; close(); refund.mutate(); }}>Refund</button>
          <button type="button" role="menuitem" tabIndex={-1} className={item} onClick={() => { close(); onDelete(); }}>Delete</button>
        </div>
      )}
    </div>
  );
}

const COLUMNS = [["id", "Order"], ["customer", "Customer"], ["date", "Date"], ["status", "Status"], ["total", "Total"]] as const;
export function Orders() {
  const [params, setParams] = useSearchParams();
  const [text, setText] = useState(params.get("q") ?? "");
  const [doomed, setDoomed] = useState<OrderRow | null>(null);
  const q = useDebounced(text), client = useQueryClient(), show = useUi((s) => s.show);
  const status = params.get("status") ?? "", sort = params.get("sort") ?? "id", page = Number(params.get("page") ?? 1);
  const set = (change: Record<string, string>) => setParams((old) => {
    const next = new URLSearchParams(old);
    for (const [k, v] of Object.entries({ page: "", ...change })) if (v) next.set(k, v); else next.delete(k);
    return next;
  });
  useEffect(() => { if (q !== (params.get("q") ?? "")) set({ q }); }, [q]);
  const query = new URLSearchParams({ q, status, sort, page: String(page) }).toString();
  const orders = useQuery({ queryKey: ["orders", query], queryFn: () => api<{ orders: OrderRow[]; count: number; pages: number }>(`/orders?${query}`), placeholderData: keepPreviousData });
  const remove = useMutation({
    mutationFn: (id: number) => api(`/orders/${id}`, { method: "DELETE" }),
    onSuccess: async (_, id) => { setDoomed(null); if (!bug("stale-list")) await client.invalidateQueries({ queryKey: ["orders"] }); show(`Order ${id} deleted`); },
  });
  const data = orders.data;
  return (
    <>
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Orders</h1>
        <button type="button" className={`btn ${bug("off-screen") ? "absolute -left-[9999px]" : ""}`} onClick={() => show(`${data?.count ?? 0} orders exported`)}><Download size={16} aria-hidden />Export</button>
      </div>
      <form role="search" className="my-4 flex items-end gap-3" onSubmit={(e) => e.preventDefault()}>
        <label className="text-sm">Search orders<input id="search" type="search" className="field mt-1" value={text} onChange={(e) => setText(e.target.value)} placeholder="Number or customer" /></label>
        <label className="text-sm">Status
          <select className="field mt-1" value={status} onChange={(e) => set({ status: e.target.value })}>
            <option value="">All</option><option value="pending">Pending</option><option value="paid">Paid</option><option value="shipped">Shipped</option><option value="refunded">Refunded</option>
          </select>
        </label>
        <p className="ml-auto text-sm" data-testid="count">{data ? `${data.count} orders` : "Loading"}</p>
      </form>
      {orders.error && <Problem error={orders.error} />}
      <div className="card p-0">
        <table className="w-full border-collapse text-sm" aria-busy={orders.isFetching}>
          <caption className="sr-only">Orders</caption>
          <thead><tr className="border-b border-slate-200 text-left">
            {COLUMNS.map(([key, title]) => {
              const on = sort.replace("-", "") === key, down = on && sort.startsWith("-");
              return <th key={key} scope="col" aria-sort={on ? (down ? "descending" : "ascending") : undefined} className={`p-2 ${key === "total" ? "text-right" : ""}`}>
                <button type="button" className="inline-flex cursor-pointer items-center gap-1 font-semibold" onClick={() => set({ sort: on && !down ? `-${key}` : key })}>{title}{on && (down ? <ArrowDown size={12} aria-hidden /> : <ArrowUp size={12} aria-hidden />)}</button>
              </th>;
            })}
            <th scope="col" className="p-2"><span className="sr-only">Actions</span></th>
          </tr></thead>
          <tbody>
            {data?.orders.map((o) => (
              <tr key={o.id} className="border-b border-slate-100 last:border-0 dark:border-slate-700">
                <td className="p-2"><Link className="text-blue-700 underline dark:text-blue-300" to={`/orders/${o.id}`} replace={bug("broken-back")}>#{o.id}</Link></td>
                <td className="p-2">{o.customer}</td><td className="p-2">{date(o.date)}</td><td className="p-2"><Badge status={o.status} /></td>
                <td className="p-2 text-right tabular-nums">{money(o.total)}</td>
                <td className="p-2 text-right"><RowMenu order={o} onDelete={() => setDoomed(o)} /></td>
              </tr>
            ))}
          </tbody>
        </table>
        {data?.orders.length === 0 && <p className="p-6 text-center text-sm">No orders match.</p>}
      </div>
      <nav aria-label="Pages" className="mt-4 flex items-center justify-end gap-3 text-sm">
        <button type="button" className="btn" disabled={page <= 1} onClick={() => set({ page: String(page - 1) })}>Previous</button>
        <span>Page {page} of {data?.pages ?? 1}</span>
        <button type="button" className="btn" disabled={page >= (data?.pages ?? 1)} onClick={() => set({ page: String(page + 1) })}>Next</button>
      </nav>
      <Confirm open={!!doomed} title="Delete order?" action="Delete order" onClose={() => setDoomed(null)} onConfirm={() => doomed && remove.mutate(doomed.id)}>
        Order {doomed?.id} from {doomed?.customer} will be gone for good.
      </Confirm>
    </>
  );
}

export function OrderPage() {
  const id = Number(useParams().id), go = useNavigate(), client = useQueryClient(), show = useUi((s) => s.show);
  const [writing, setWriting] = useState(false);
  const order = useQuery({ queryKey: ["order", id], queryFn: () => api<Order>(`/orders/${id}`) });
  const save = (o: Order) => { client.setQueryData(["order", id], o); void client.invalidateQueries({ queryKey: ["orders"] }); };
  const status = useMutation({ mutationFn: (s: string) => api<Order>(`/orders/${id}/status`, { json: { status: s } }), onSuccess: (o) => { save(o); show(`Status changed to ${o.status}`); } });
  const note = useMutation({ mutationFn: (text: string) => api<Order>(`/orders/${id}/notes`, { json: { text } }), onSuccess: (o) => { save(o); setWriting(false); show("Note added"); } });
  useEffect(() => { if (bug("console-error") && order.data) console.error("Order view: missing key for item"); }, [order.data]);
  if (order.error) return <><h1 className="text-2xl font-semibold">Order {id}</h1><Problem error={order.error} /></>;
  if (!order.data) return <p>Loading order {id}</p>;
  const o = order.data;
  return (
    <>
      <button type="button" className="btn mb-3" onClick={() => go("/orders")}>All orders</button>
      <div className="flex items-center gap-3"><h1 className="text-2xl font-semibold">Order {o.id}</h1><Badge status={o.status} /></div>
      <p className="my-2 text-sm">{o.customer}, <a className="underline" href={`mailto:${o.email}`}>{o.email}</a>, {date(o.date)}</p>
      <div className="my-4 flex items-end gap-3">
        <label className="text-sm">Order status
          <select className="field mt-1" value={o.status} onChange={(e) => status.mutate(e.target.value)}>
            <option value="pending">Pending</option><option value="paid">Paid</option><option value="shipped">Shipped</option><option value="refunded">Refunded</option>
          </select>
        </label>
        <button type="button" className="btn" onClick={() => setWriting(true)}>Add note</button>
      </div>
      <Tabs label="Order details" tabs={[
        { id: "items", title: "Items", body: (
          <table className="w-full text-sm"><caption className="sr-only">Items</caption>
            <thead><tr className="text-left"><th scope="col">Item</th><th scope="col">Quantity</th><th scope="col" className="text-right">Amount</th></tr></thead>
            <tbody>{o.items.map((x) => <tr key={x.id}><td className="py-1">{x.name}</td><td>{x.quantity}</td><td className="text-right">{money(x.quantity * x.price)}</td></tr>)}</tbody>
            <tfoot>
              <tr><th scope="row" colSpan={2} className="text-left font-normal">Shipping</th><td className="text-right">{money(o.shipping)}</td></tr>
              <tr><th scope="row" colSpan={2} className="text-left">Total</th><td className="text-right font-semibold" data-testid="total">{money(o.total)}</td></tr>
            </tfoot>
          </table>) },
        { id: "history", title: "History", body: <ol className="list-decimal pl-5 text-sm">{o.history.map((h, i) => <li key={i}>{date(h.at)}: {h.text}</li>)}</ol> },
        { id: "notes", title: `Notes (${o.notes.length})`, body: o.notes.length ? <ul className="list-disc pl-5 text-sm">{o.notes.map((n) => <li key={n.id}>{n.text}</li>)}</ul> : <p className="text-sm">No notes yet.</p> },
      ]} />
      {writing && (
        <Modal title="Add note" onClose={() => setWriting(false)}>
          <form className="mt-3 grid gap-3" onSubmit={(e) => { e.preventDefault(); const text = String(new FormData(e.currentTarget).get("text")).trim(); if (text) note.mutate(text); }}>
            <label className="text-sm">Note<textarea name="text" rows={3} data-autofocus className="field mt-1" /></label>
            <div className="flex justify-end gap-2"><button type="button" className="btn" onClick={() => setWriting(false)}>Cancel</button><button type="submit" className="btn btn-main" disabled={note.isPending}>Save note</button></div>
          </form>
        </Modal>
      )}
    </>
  );
}
