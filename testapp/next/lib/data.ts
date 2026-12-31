import "server-only";
// Fixed data plus what visitors send. Kept on globalThis because pages, actions and routes may load this file separately.
export interface Order { id: number; customer: string; status: string; total: number; items: string[] }
const names = ["Ada Lovelace", "Grace Hopper", "Alan Turing", "Edsger Dijkstra", "Barbara Liskov", "Donald Knuth", "Radia Perlman", "Tony Hoare"];
export const orders: Order[] = names.map((customer, i) => ({ id: 1001 + i, customer, status: ["paid", "pending", "shipped"][i % 3], total: 1950 + i * 1337, items: [["Desk", "Lamp"], ["Rug"], ["Chair", "Clock", "Shelf"]][i % 3] }));
export interface Feedback { name: string; score: number; text: string }
const store = globalThis as unknown as { feedback?: Map<string, Feedback[]> };
export const feedback: Map<string, Feedback[]> = (store.feedback ??= new Map());
export const money = (cents: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(cents / 100);
