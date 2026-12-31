import { Suspense } from "react";
import { notFound } from "next/navigation";
import { money, orders } from "@/lib/data";
async function Items({ items }: { items: string[] }) {
  await new Promise((done) => setTimeout(done, 300)); // arrives later, in the same response
  return <ul className="list-disc pl-5">{items.map((i) => <li key={i}>{i}</li>)}</ul>;
}
export default async function Order({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const order = orders.find((o) => o.id === Number(id));
  if (!order) notFound();
  return (
    <>
      <h1 className="text-2xl font-semibold">Order {order.id}</h1>
      <p className="my-3">{order.customer} paid {money(order.total)}. It is {order.status}.</p>
      <Suspense fallback={<p>Loading items</p>}><Items items={order.items} /></Suspense>
    </>
  );
}
