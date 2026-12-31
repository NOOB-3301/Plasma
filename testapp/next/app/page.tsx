import Link from "next/link";
import { orders } from "@/lib/data";
import { Counter } from "./counter";
export default function Home() {
  return (
    <>
      <h1 className="text-2xl font-semibold">Welcome</h1>
      <p className="my-3">There are <Link className="text-blue-700 underline" href="/orders">{orders.length} orders</Link> today.</p>
      <Counter />
    </>
  );
}
