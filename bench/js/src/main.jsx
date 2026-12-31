import { drain, now, html } from "./fake-dom.js";
import { memo, useMemo, useState, useCallback, useEffect, useReducer, createContext, useContext } from "react";
import { createRoot } from "react-dom/client";
import { flushSync } from "react-dom";

// FNV-1a over UTF-16 units, so that every engine must build the same markup.
const checksum = (s) => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193); return (h >>> 0).toString(16).padStart(8, "0"); };

const NAMES = ["Ada", "Grace", "Alan", "Edsger", "Barbara", "Donald", "Radia", "Tony"];
const STATUS = ["paid", "pending", "refunded", "shipped"];
const makeRows = (n, round) => Array.from({ length: n }, (_, i) => ({
  id: 1000 + i, name: `${NAMES[(i * 7 + round) % 8]} ${String.fromCharCode(65 + (i % 26))}.`,
  status: STATUS[(i + round) % 4], total: ((i * 7919 + round * 104729) % 100000) / 100, tags: ["new", "vip", "gift"].slice(0, (i + round) % 4),
}));

const Theme = createContext("light");
const money = (v) => "$" + v.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
const Badge = ({ status }) => { const theme = useContext(Theme); return <span className={`badge ${status} ${theme}`}>{status}</span>; };
const Tags = memo(({ tags }) => <ul>{tags.map((t) => <li key={t}>{t}</li>)}</ul>);
function Row({ row, selected, onSelect }) {
  const [open, setOpen] = useState(false);
  const label = useMemo(() => `${row.name} (${row.id})`, [row.name, row.id]);
  return (
    <tr className={selected ? "row on" : "row"} data-id={row.id}>
      <td><input type="checkbox" checked={selected} onChange={() => onSelect(row.id)} aria-label={`Select ${label}`} /></td>
      <td><a href={`/orders/${row.id}`}>#{row.id}</a></td>
      <td>{label}</td>
      <td><Badge status={row.status} /></td>
      <td style={{ textAlign: "right", color: row.total > 500 ? "green" : "black" }}>{money(row.total)}</td>
      <td><Tags tags={row.tags} /></td>
      <td><button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? "Close" : "Open"}</button></td>
    </tr>
  );
}
let setData;
function App({ initial }) {
  const [rows, set] = useState(initial);
  const [selected, select] = useReducer((s, id) => (s === id ? 0 : id), 1003);
  setData = set;
  const onSelect = useCallback((id) => select(id), []);
  const sum = useMemo(() => rows.reduce((a, r) => a + r.total, 0), [rows]);
  useEffect(() => { document.title = `${rows.length} orders`; }, [rows.length]);
  return (
    <Theme.Provider value="light"><main><h1>Orders</h1><p>{rows.length} orders, {money(sum)}</p>
      <table><thead><tr>{["", "Order", "Customer", "Status", "Total", "Tags", ""].map((h, i) => <th key={i}>{h}</th>)}</tr></thead>
        <tbody>{rows.map((r) => <Row key={r.id} row={r} selected={r.id === selected} onSelect={onSelect} />)}</tbody></table>
    </main></Theme.Provider>
  );
}

const ROUNDS = globalThis.ROUNDS || 20;
const ms = (v) => v.toFixed(2).padStart(9);
function mount(n) {
  const host = document.createElement("div");
  const root = createRoot(host);
  const t = now();
  flushSync(() => root.render(<App initial={makeRows(n, 0)} />));
  const took = now() - t;
  drain();
  return { host, root, took };
}
const small = mount(30);
console.log(`time  first 30 rows    ${ms(small.took)} ms`);
console.log(`check first 30 rows    ${checksum(html(small.host))}`);
small.root.unmount(); drain();
const big = mount(1000);
console.log(`time  first 1000 rows  ${ms(big.took)} ms`);
console.log(`check first 1000 rows  ${checksum(html(big.host))}`);
const times = [];
for (let round = 1; round <= ROUNDS; round++) {
  const rows = makeRows(1000, round);
  const t = now();
  flushSync(() => setData(rows));
  times.push(now() - t);
  drain();
}
const sorted = [...times].sort((a, b) => a - b);
console.log(`time  update 1000 rows ${ms(times[0])} ms first, ${ms(sorted[sorted.length >> 1])} ms median, ${ms(sorted[0])} ms best of ${ROUNDS}`);
console.log(`check update 1000 rows ${checksum(html(big.host))} after ${ROUNDS} rounds, title "${document.title}"`);
