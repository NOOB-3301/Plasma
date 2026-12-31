"use client";
import { useActionState } from "react";
import { send } from "./actions";
export function FeedbackForm() {
  const [state, action, pending] = useActionState(send, {});
  const field = "mt-1 block w-full rounded border border-slate-300 bg-white px-2 py-1";
  return (
    <form action={action} noValidate className="my-4 grid gap-3">
      <label>Name<input name="name" className={field} aria-invalid={!!state.errors?.name} aria-describedby="name-error" /></label>
      {state.errors?.name && <p id="name-error" className="text-red-700">{state.errors.name}</p>}
      <label>Score<select name="score" defaultValue="4" className={field}>{[5, 4, 3, 2, 1].map((n) => <option key={n}>{n}</option>)}</select></label>
      <label>Message<textarea name="text" rows={3} className={field} aria-invalid={!!state.errors?.text} aria-describedby="text-error" /></label>
      {state.errors?.text && <p id="text-error" className="text-red-700">{state.errors.text}</p>}
      <button disabled={pending} className="justify-self-start rounded bg-blue-700 px-3 py-1 text-white disabled:opacity-50">{pending ? "Sending" : "Send"}</button>
      <p role="status">{state.ok}</p>
    </form>
  );
}
