import { StrictMode, useEffect, useState, type FormEvent } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Navigate, NavLink, Outlet, Route, Routes, useLocation, useNavigate } from "react-router";
import { QueryClient, QueryClientProvider, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Moon, Sun } from "lucide-react";
import { api } from "./api.ts";
import { bug } from "./bugs.ts";
import { OrderPage, Orders } from "./orders.tsx";
import { NewProduct, ProductPage, Products } from "./products.tsx";
import { useUi } from "./store.ts";
import { Modal, Problem, Toast } from "./ui.tsx";
import "./index.css";

interface User { name: string; email: string }
const client = new QueryClient({ defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false, staleTime: 0 } } });
const useMe = () => useQuery({ queryKey: ["me"], queryFn: () => api<User>("/me"), staleTime: Infinity });

function Login() {
  const go = useNavigate(), qc = useQueryClient();
  const from = (useLocation().state as { from?: string } | null)?.from ?? "/orders";
  const login = useMutation({ mutationFn: (json: object) => api<User>("/login", { json }), onSuccess: (me) => { qc.setQueryData(["me"], me); void go(from, { replace: true }); } });
  const submit = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); login.mutate(Object.fromEntries(new FormData(e.currentTarget))); };
  return (
    <main className="grid min-h-screen place-items-center">
      <form onSubmit={submit} className="card grid w-80 gap-3">
        <h1 className="text-xl font-semibold">Sign in</h1>
        <label className="text-sm">Email<input name="email" type="email" required autoFocus autoComplete="username" className="field mt-1" /></label>
        <label className="text-sm">Password<input name="password" type="password" required autoComplete="current-password" className="field mt-1" /></label>
        {login.error && <Problem error={login.error} />}
        <button type="submit" className="btn btn-main justify-center" disabled={login.isPending}>Sign in</button>
      </form>
    </main>
  );
}

function Shell() {
  const me = useMe(), at = useLocation(), go = useNavigate(), qc = useQueryClient();
  const { theme, toggleTheme } = useUi();
  const [help, setHelp] = useState(false);
  const logout = useMutation({ mutationFn: () => api("/logout", { method: "POST" }), onSuccess: () => { qc.clear(); void go("/login"); } });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement).closest("input, textarea, select, [role=dialog], dialog")) return;
      if (e.key === "/") { e.preventDefault(); document.getElementById("search")?.focus(); }
      else if (e.key === "n") { e.preventDefault(); void go("/products/new"); }
      else if (e.key === "?") setHelp(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go]);
  if (me.error) return <Navigate to="/login" replace state={{ from: at.pathname + at.search }} />;
  if (!me.data) return <p className="p-6">Loading</p>;
  return (
    <>
      <header className="sticky top-0 z-30 flex h-14 items-center gap-6 border-b border-slate-200 bg-white px-6 dark:border-slate-700 dark:bg-slate-800">
        <strong>Shop</strong>
        <nav aria-label="Main" className="flex gap-4 text-sm">{[["/orders", "Orders"], ["/products", "Products"], ["/activity", "Activity"]].map(([to, title]) => <NavLink key={to} to={to} className={({ isActive }) => (isActive ? "font-semibold underline" : "")}>{title}</NavLink>)}</nav>
        <div className="ml-auto flex items-center gap-3 text-sm">
          <button type="button" className="btn" aria-pressed={theme === "dark"} onClick={toggleTheme}>{theme === "dark" ? <Moon size={16} aria-hidden /> : <Sun size={16} aria-hidden />}Dark theme</button>
          <span>{me.data.name}</span>
          <button type="button" className="btn" onClick={() => logout.mutate()}>Sign out</button>
        </div>
      </header>
      <main className="mx-auto max-w-5xl p-6"><Outlet /></main>
      {help && <Modal title="Keyboard shortcuts" onClose={() => setHelp(false)}><dl className="mt-3 grid grid-cols-[4rem_1fr] gap-y-1 text-sm"><dt><kbd>/</kbd></dt><dd>Search</dd><dt><kbd>n</kbd></dt><dd>New product</dd><dt><kbd>?</kbd></dt><dd>This list</dd></dl></Modal>}
    </>
  );
}

function Activity() {
  const [visitors, setVisitors] = useState<number | null>(null);
  useEffect(() => {
    const live = new EventSource("/api/live");
    live.addEventListener("visitors", (e) => setVisitors(JSON.parse(e.data).visitors));
    return () => live.close();
  }, []);
  const slow = useMutation({ mutationFn: () => api<{ report: string }>("/slow") });
  const fail = useMutation({ mutationFn: () => api("/fail") });
  return (
    <>
      <h1 className="text-2xl font-semibold">Activity</h1>
      <div className="mt-4 grid grid-cols-3 gap-4">
        <section aria-label="Visitors" className="card"><h2 className="font-medium">Visitors now</h2><p className="text-3xl" data-testid="visitors" aria-live="off">{visitors ?? "..."}</p></section>
        <section aria-label="Slow report" className="card"><h2 className="font-medium">Slow report</h2><button type="button" className="btn my-2" disabled={slow.isPending} onClick={() => slow.mutate()}>{slow.isPending ? "Working" : "Run report"}</button>{slow.data && <p>{slow.data.report}</p>}</section>
        <section aria-label="Sales report" className="card"><h2 className="font-medium">Sales report</h2><button type="button" className="btn my-2" onClick={() => fail.mutate()}>Load sales</button>{fail.error && !bug("swallowed-error") && <Problem error={fail.error} />}</section>
      </div>
    </>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={client}>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route element={<Shell />}>
            <Route index element={<Navigate to="/orders" replace />} />
            <Route path="orders" element={<Orders />} /><Route path="orders/:id" element={<OrderPage />} />
            <Route path="products" element={<Products />} /><Route path="products/new" element={<NewProduct />} /><Route path="products/:id" element={<ProductPage />} />
            <Route path="activity" element={<Activity />} />
            <Route path="*" element={<><h1 className="text-2xl font-semibold">Page not found</h1><NavLink to="/orders">Back to orders</NavLink></>} />
          </Route>
        </Routes>
        <Toast />
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);
