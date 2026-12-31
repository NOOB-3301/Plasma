// Fixed seed data. Nothing here reads the clock or a random source, so every start gives the same shop.
const FIRST = ["Ada", "Grace", "Alan", "Edsger", "Barbara", "Donald", "Radia", "Tony", "Frances", "John", "Margaret", "Ken", "Hedy"];
const LAST = ["Lovelace", "Hopper", "Turing", "Dijkstra", "Liskov", "Knuth", "Perlman", "Hoare", "Allen", "Backus", "Hamilton"];
const THINGS = ["desk", "lamp", "chair", "shelf", "rug", "stool", "clock", "mirror", "bench"];
const STUFF = ["Oak", "Pine", "Steel", "Linen", "Walnut", "Glass", "Copper"];
export const STATUSES = ["pending", "paid", "shipped", "refunded"];
const day = (n) => new Date(Date.UTC(2026, 0, 5) + n * 86400000).toISOString().slice(0, 10);
const cents = (i) => 950 + ((i * 7919) % 98000);

export function seed() {
  const products = Array.from({ length: 60 }, (_, i) => ({
    id: 201 + i, name: `${STUFF[i % 7]} ${THINGS[(i * 4) % 9]}`, sku: `SKU-${String(i + 1).padStart(3, "0")}`,
    price: cents(i), stock: (i * 13) % 40, category: ["furniture", "lighting", "textiles"][i % 3], active: i % 5 !== 0, available: day(i % 28),
    description: "", shipping: "standard", image: null,
  }));
  const orders = Array.from({ length: 57 }, (_, i) => {
    const items = Array.from({ length: 1 + (i % 3) }, (_, k) => {
      const p = products[(i * 5 + k * 11 + 4) % products.length];
      return { id: k + 1, name: p.name, quantity: 1 + ((i * 3 + k) % 7), price: p.price };
    });
    const shipping = i % 4 === 0 ? 0 : 795;
    return {
      id: 1001 + i, customer: `${FIRST[(i * 3) % 13]} ${LAST[(i * 5) % 11]}`, email: `customer${i + 1}@example.com`,
      date: day((i * 17) % 90), status: STATUSES[(i * 3 + (i % 5)) % 3], items, shipping,
      total: items.reduce((s, x) => s + x.quantity * x.price, 0) + shipping, notes: [],
      history: [{ at: day((i * 17) % 90), text: "Order placed" }],
    };
  });
  return { products, orders, nextProduct: 261 };
}
