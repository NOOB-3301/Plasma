import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { X } from "lucide-react";
import { bug } from "./bugs.ts";
import { useUi } from "./store.ts";

/** A question in a native modal dialog. */
export function Confirm({ open, title, children, action, onConfirm, onClose }: { open: boolean; title: string; children: ReactNode; action: string; onConfirm(): void; onClose(): void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => { const d = ref.current!; if (open && !d.open) d.showModal(); if (!open && d.open) d.close(); }, [open]);
  return (
    <dialog ref={ref} aria-labelledby={id} onClose={onClose} onCancel={(e) => { if (bug("escape-dialog")) e.preventDefault(); }} className="m-auto w-96 rounded-lg bg-white p-5 text-slate-900 shadow-xl">
      <h2 id={id} className="text-lg font-semibold">{title}</h2>
      <div className="mt-2 text-sm">{children}</div>
      <div className="mt-4 flex justify-end gap-2">
        <button type="button" className="btn" onClick={() => ref.current!.close()}>Cancel</button>
        <button type="button" className="btn btn-bad" onClick={onConfirm}>{action}</button>
      </div>
    </dialog>
  );
}

const FOCUSABLE = "a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex='0']";
/** A modal made by hand: traps Tab, closes on Escape and on the backdrop, gives focus back to what opened it. */
export function Modal({ title, children, onClose }: { title: string; children: ReactNode; onClose(): void }) {
  const box = useRef<HTMLDivElement>(null);
  const id = useId();
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    (box.current!.querySelector<HTMLElement>("[data-autofocus]") ?? box.current!).focus();
    return () => { if (!bug("focus-lost")) before?.focus(); };
  }, []);
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Escape") { e.stopPropagation(); onClose(); }
    if (e.key !== "Tab") return;
    const all = [...box.current!.querySelectorAll<HTMLElement>(FOCUSABLE)];
    const edge = e.shiftKey ? all[0] : all.at(-1);
    if (document.activeElement === edge || document.activeElement === box.current) { e.preventDefault(); (e.shiftKey ? all.at(-1) : all[0])?.focus(); }
  };
  return (
    <div className="fixed inset-0 z-40 grid place-items-center bg-slate-900/50" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={box} role="dialog" aria-modal="true" aria-labelledby={id} tabIndex={-1} onKeyDown={onKeyDown} className="w-[28rem] rounded-lg bg-white p-5 text-slate-900 shadow-xl">
        <div className="flex items-start justify-between">
          <h2 id={id} className="text-lg font-semibold">{title}</h2>
          <button type="button" className="btn border-0 px-1" aria-label="Close" onClick={onClose}><X size={16} aria-hidden /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Toast() {
  const { toast, hide } = useUi();
  useEffect(() => { if (!toast) return; const t = setTimeout(hide, 4000); return () => clearTimeout(t); }, [toast, hide]);
  return (
    <div role="status" className="pointer-events-none fixed right-4 bottom-4 z-50">
      {toast && <p key={toast.id} className="rounded-md bg-slate-900 px-4 py-2 text-sm text-white shadow-lg dark:bg-white dark:text-slate-900">{toast.text}</p>}
    </div>
  );
}

export function Tabs({ label, tabs }: { label: string; tabs: { id: string; title: string; body: ReactNode }[] }) {
  const [at, setAt] = useState(0);
  const move = (e: KeyboardEvent) => {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    const next = (at + step + tabs.length) % tabs.length;
    setAt(next);
    document.getElementById(`tab-${tabs[next].id}`)?.focus();
  };
  return (
    <div>
      <div role="tablist" aria-label={label} onKeyDown={move} className="flex gap-1 border-b border-slate-200">
        {tabs.map((t, i) => (
          <button key={t.id} type="button" role="tab" id={`tab-${t.id}`} aria-selected={i === at} aria-controls={`panel-${t.id}`} tabIndex={i === at ? 0 : -1} onClick={() => setAt(i)}
            className={`-mb-px border-b-2 px-3 py-2 text-sm ${i === at ? "border-blue-700 font-semibold" : "border-transparent"}`}>{t.title}</button>
        ))}
      </div>
      {tabs.map((t, i) => <div key={t.id} role="tabpanel" id={`panel-${t.id}`} aria-labelledby={`tab-${t.id}`} hidden={i !== at} className="py-3">{t.body}</div>)}
    </div>
  );
}

export function useDebounced<T>(value: T, ms = 250) {
  const [late, setLate] = useState(value);
  useEffect(() => { const t = setTimeout(() => setLate(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return late;
}
export const Problem = ({ error }: { error: Error }) => <p role="alert" className="my-3 rounded-md border border-red-300 bg-red-50 p-3 text-sm text-red-800">{error.message}</p>;
