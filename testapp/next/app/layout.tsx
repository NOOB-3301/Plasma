import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
export const metadata: Metadata = { title: { default: "Shop", template: "%s | Shop" }, icons: "data:," };
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="bg-slate-50 font-sans text-slate-900">
        <header className="border-b border-slate-200 bg-white"><nav aria-label="Main" className="mx-auto flex max-w-3xl gap-4 p-4"><Link href="/">Home</Link><Link href="/orders">Orders</Link><Link href="/feedback">Feedback</Link></nav></header>
        <main className="mx-auto max-w-3xl p-6">{children}</main>
      </body>
    </html>
  );
}
