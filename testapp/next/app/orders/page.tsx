import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { money, orders } from "@/lib/data";
export const metadata: Metadata = { title: "Orders" };
export default async function Orders({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q = "" } = await searchParams;
  const list = orders.filter((o) => o.customer.toLowerCase().includes(q.toLowerCase()));
  return (
    <>
      <h1 className="text-2xl font-semibold">Orders</h1>
      <Form action="/orders" className="my-4 flex items-end gap-2">
        <label>Customer <input name="q" defaultValue={q} className="rounded border border-slate-300 bg-white px-2 py-1" /></label>
        <button className="rounded bg-blue-700 px-3 py-1 text-white">Search</button>
      </Form>
      {list.length ? (
        <table className="w-full bg-white text-sm">
          <thead><tr className="border-b text-left"><th scope="col" className="p-2">Order</th><th scope="col">Customer</th><th scope="col">Status</th><th scope="col" className="p-2 text-right">Total</th></tr></thead>
          <tbody>{list.map((o) => <tr key={o.id} className="border-b border-slate-100"><td className="p-2"><Link className="text-blue-700 underline" href={`/orders/${o.id}`}>#{o.id}</Link></td><td>{o.customer}</td><td>{o.status}</td><td className="p-2 text-right">{money(o.total)}</td></tr>)}</tbody>
        </table>
      ) : <p>No orders match.</p>}
    </>
  );
}
