export type Status = "pending" | "paid" | "shipped" | "refunded";
export interface OrderRow { id: number; customer: string; email: string; date: string; status: Status; total: number; count: number }
export interface Order extends OrderRow { shipping: number; items: { id: number; name: string; quantity: number; price: number }[]; notes: { id: number; text: string }[]; history: { at: string; text: string }[] }
export interface Product { id: number; name: string; sku: string; price: number; stock: number; category: string; active: boolean; available: string; description: string; shipping: string; image: { name: string; size: number; type: string } | null }

export class ApiError extends Error { constructor(public status: number, message: string) { super(message); } }
export async function api<T>(path: string, init?: { method?: string; json?: unknown; body?: FormData }): Promise<T> {
  const res = await fetch(`/api${path}`, {
    method: init?.method ?? (init?.json || init?.body ? "POST" : "GET"),
    headers: init?.json ? { "content-type": "application/json" } : undefined,
    body: init?.json ? JSON.stringify(init.json) : init?.body,
  });
  const body = await res.json();
  if (!res.ok) throw new ApiError(res.status, body.error ?? res.statusText);
  return body as T;
}
