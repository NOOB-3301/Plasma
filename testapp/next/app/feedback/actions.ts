"use server";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { feedback } from "@/lib/data";
export interface State { ok?: string; errors?: { name?: string; text?: string } }
export async function send(_: State, form: FormData): Promise<State> {
  const name = String(form.get("name")).trim(), text = String(form.get("text")).trim(), score = Number(form.get("score"));
  const errors = { ...(!name && { name: "Enter your name" }), ...(text.length < 10 && { text: "Write at least 10 characters" }) };
  if (Object.keys(errors).length) return { errors };
  const jar = await cookies(), id = jar.get("visitor")?.value ?? crypto.randomUUID();
  jar.set("visitor", id, { httpOnly: true, sameSite: "lax" });
  feedback.set(id, [...(feedback.get(id) ?? []), { name, score, text }]);
  revalidatePath("/feedback");
  return { ok: `Thank you, ${name}` };
}
