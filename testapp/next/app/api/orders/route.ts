import { orders } from "@/lib/data";
export const dynamic = "force-dynamic";
export function GET(request: Request) {
  const status = new URL(request.url).searchParams.get("status");
  return Response.json({ orders: status ? orders.filter((o) => o.status === status) : orders });
}
