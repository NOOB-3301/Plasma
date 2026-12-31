import type { Metadata } from "next";
import { cookies } from "next/headers";
import { feedback } from "@/lib/data";
import { FeedbackForm } from "./form";
export const metadata: Metadata = { title: "Feedback" };
export default async function Feedback() {
  const mine = feedback.get((await cookies()).get("visitor")?.value ?? "") ?? [];
  return (
    <>
      <h1 className="text-2xl font-semibold">Feedback</h1>
      <FeedbackForm />
      <h2 className="text-lg font-medium">Sent by you</h2>
      {mine.length ? <ul aria-label="Sent by you">{mine.map((f, i) => <li key={i}>{f.name} gave {f.score}: {f.text}</li>)}</ul> : <p>Nothing yet.</p>}
    </>
  );
}
