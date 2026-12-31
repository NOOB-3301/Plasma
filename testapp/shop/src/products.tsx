import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm, type Resolver } from "react-hook-form";
import { z } from "zod";
import { api, type Product } from "./api.ts";
import { bug } from "./bugs.ts";
import { date, money } from "./format.ts";
import { useUi } from "./store.ts";
import { Problem, useDebounced } from "./ui.tsx";

interface ProductList { products: Product[]; count: number; next: number | null }
export function Products() {
  const [text, setText] = useState("");
  const q = useDebounced(text), end = useRef<HTMLDivElement>(null);
  const list = useInfiniteQuery({
    queryKey: ["products", q], initialPageParam: 0,
    queryFn: ({ pageParam }) => api<ProductList>(`/products?${new URLSearchParams({ q, cursor: String(pageParam) })}`),
    getNextPageParam: (last: ProductList) => last.next,
  });
  const { fetchNextPage, hasNextPage, isFetchingNextPage } = list;
  useEffect(() => {
    if (!hasNextPage || isFetchingNextPage) return;
    const seen = new IntersectionObserver(([e]) => { if (e.isIntersecting) void fetchNextPage(); }, { rootMargin: "100px" });
    seen.observe(end.current!);
    return () => seen.disconnect();
  }, [fetchNextPage, hasNextPage, isFetchingNextPage]);
  const rows = list.data?.pages.flatMap((p) => p.products) ?? [];
  return (
    <>
      <div className="flex items-center justify-between"><h1 className="text-2xl font-semibold">Products</h1><Link to="/products/new" className="btn btn-main">New product</Link></div>
      <div className="my-4 flex items-end justify-between">
        <label className="text-sm">Search products<input id="search" type="search" className="field mt-1" value={text} onChange={(e) => setText(e.target.value)} /></label>
        <p className="text-sm" data-testid="count">{list.data ? `${rows.length} of ${list.data.pages[0].count} products` : "Loading"}</p>
      </div>
      <ul aria-label="Products" className="grid grid-cols-3 gap-3">
        {rows.map((p) => (
          <li key={p.id} className="card"><h2 className="truncate font-medium"><Link to={`/products/${p.id}`}>{p.name}</Link></h2><p className="text-sm text-slate-600 dark:text-slate-300">{p.sku}</p><p className="mt-2 flex justify-between text-sm"><span>{money(p.price)}</span><span>{p.stock ? `${p.stock} in stock` : "Sold out"}</span></p></li>
        ))}
      </ul>
      <div ref={end} className="h-8 text-center text-sm">{isFetchingNextPage ? "Loading more" : !hasNextPage && list.data ? "That is all of them" : ""}</div>
    </>
  );
}

const Form = z.object({
  name: z.string().trim().min(1, "Enter a name").max(60, "Use at most 60 characters"),
  sku: z.string().regex(/^SKU-\d{3}$/, "Use the form SKU-123"),
  price: z.string().refine((v) => bug("skip-validation") || (v !== "" && Number(v) > 0), "Enter a price above 0"),
  stock: z.string().regex(/^\d+$/, "Enter a whole number"),
  category: z.string().min(1, "Choose a category"),
  available: z.string().min(1, "Choose a date"),
  description: z.string(), shipping: z.enum(["standard", "express", "pickup"]), active: z.boolean(),
  image: z.custom<FileList>().optional().refine((f) => !f?.[0] || f[0].type.startsWith("image/"), "Choose an image file"),
});
type Fields = z.infer<typeof Form>;
const resolver: Resolver<Fields> = async (values) => {
  const r = Form.safeParse(values);
  if (r.success) return { values: r.data, errors: {} };
  const errors: Record<string, { type: string; message: string }> = {};
  for (const issue of r.error.issues) errors[String(issue.path[0])] ??= { type: issue.code, message: issue.message };
  return { values: {}, errors };
};

export function NewProduct() {
  const go = useNavigate(), client = useQueryClient(), show = useUi((s) => s.show);
  const { register, handleSubmit, watch, formState: { errors } } = useForm<Fields>({ resolver, defaultValues: { name: "", sku: "", price: "", stock: "0", category: "", available: "", description: "", shipping: "standard", active: true } });
  const file = watch("image")?.[0];
  const busy = useRef(false); // `isPending` only shows after a render, later than a double click's second click
  const [preview, setPreview] = useState("");
  useEffect(() => {
    if (!file?.type.startsWith("image/")) return setPreview("");
    const reader = new FileReader();
    reader.onload = () => setPreview(String(reader.result));
    reader.readAsDataURL(file);
    return () => reader.abort();
  }, [file]);
  const save = useMutation({
    onSettled: () => { busy.current = false; },
    mutationFn: (v: Fields) => {
      const body = new FormData();
      for (const [k, x] of Object.entries(v)) if (k !== "image") body.set(k, String(x));
      if (file) body.set("image", file);
      return api<Product>("/products", { body });
    },
    onSuccess: (p) => { void client.invalidateQueries({ queryKey: ["products"] }); show(`${p.name} saved`); void go(bug("wrong-route") ? "/orders" : `/products/${p.id}`); },
  });
  const field = (name: keyof Fields) => ({ ...register(name), id: name, "aria-invalid": errors[name] ? true : undefined, "aria-describedby": errors[name] ? `${name}-error` : undefined });
  const error = (name: keyof Fields) => errors[name] && <p id={`${name}-error`} hidden={bug("hidden-error")} className="mt-1 text-sm text-red-700 dark:text-red-300">{errors[name].message}</p>;
  const row = "text-sm font-medium";
  return (
    <>
      <h1 className="text-2xl font-semibold">New product</h1>
      <form noValidate className="card relative mt-4 grid max-w-2xl grid-cols-2 gap-4" onSubmit={handleSubmit((v) => { if (busy.current && !bug("double-submit")) return; busy.current = true; save.mutate(v); })}>
        <div className="col-span-2"><label htmlFor="name" className={row}>Name</label><input {...field("name")} className="field mt-1" />{error("name")}</div>
        <div><label htmlFor="sku" className={row}>SKU</label><input {...field("sku")} placeholder="SKU-123" className="field mt-1" />{error("sku")}</div>
        <div><label htmlFor="category" className={row}>Category</label><select {...field("category")} className="field mt-1"><option value="">Choose one</option><option value="furniture">Furniture</option><option value="lighting">Lighting</option><option value="textiles">Textiles</option></select>{error("category")}</div>
        <div><label htmlFor="price" className={row}>Price</label><input {...field("price")} type="number" step="0.01" className="field mt-1" />{error("price")}</div>
        <div><label htmlFor="stock" className={row}>Stock</label><input {...field("stock")} type="number" min="0" className="field mt-1" />{error("stock")}</div>
        <div><label htmlFor="available" className={row}>Available from</label><input {...field("available")} type="date" className="field mt-1" />{error("available")}</div>
        <div><label htmlFor="image" className={row}>Picture</label><input {...field("image")} type="file" accept="image/*" className="mt-1 block w-full text-sm" />{error("image")}{preview && <img src={preview} alt={`Preview of ${file?.name}`} className="mt-2 h-16 rounded border" />}</div>
        <div className="col-span-2"><label htmlFor="description" className={row}>Description</label><textarea {...field("description")} rows={3} className="field mt-1" /></div>
        <fieldset className="col-span-2 flex gap-4 text-sm"><legend className={`${row} mb-1`}>Shipping</legend>
          {["standard", "express", "pickup"].map((s) => <label key={s} className="flex items-center gap-1.5"><input type="radio" value={s} {...register("shipping")} />{s[0].toUpperCase() + s.slice(1)}</label>)}
        </fieldset>
        <label className="col-span-2 flex items-center gap-2 text-sm"><input type="checkbox" {...register("active")} />Show in the shop</label>
        {save.error && <div className="col-span-2"><Problem error={save.error} /></div>}
        <div className="col-span-2 flex justify-end gap-2">
          <Link to="/products" className="btn">Cancel</Link>
          <button type="submit" className="btn btn-main" disabled={bug("disabled-submit") || (save.isPending && !bug("double-submit"))}>{save.isPending ? "Saving" : "Save product"}</button>
        </div>
        {bug("covered-button") && <div className="absolute inset-x-0 bottom-0 h-16" />}
      </form>
    </>
  );
}

export function ProductPage() {
  const id = Number(useParams().id);
  const { data: p, error } = useQuery({ queryKey: ["product", id], queryFn: () => api<Product>(`/products/${id}`) });
  if (error) return <Problem error={error} />;
  if (!p) return <p>Loading product {id}</p>;
  const facts: [string, string][] = [["SKU", p.sku], ["Price", money(p.price)], ["Stock", String(p.stock)], ["Category", p.category], ["Available from", date(p.available)], ["Shipping", p.shipping], ["Shown in the shop", p.active ? "Yes" : "No"], ["Picture", p.image ? `${p.image.name} (${p.image.size} bytes)` : "None"]];
  return (
    <>
      <h1 className="text-2xl font-semibold">{p.name}</h1>
      <dl className="card mt-4 grid max-w-xl grid-cols-[10rem_1fr] gap-y-2 text-sm">{facts.map(([k, v]) => <div key={k} className="contents"><dt className="font-medium">{k}</dt><dd>{v}</dd></div>)}</dl>
      {p.description && <p className="mt-4 whitespace-pre-line">{p.description}</p>}
      <Link to="/products" className="btn mt-4">All products</Link>
    </>
  );
}
