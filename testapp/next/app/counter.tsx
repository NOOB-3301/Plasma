"use client";
import { useState } from "react";
export function Counter() {
  const [n, setN] = useState(0);
  return <button type="button" className="rounded border border-slate-300 bg-white px-3 py-1" onClick={() => setN(n + 1)}>Clicked {n} times</button>;
}
