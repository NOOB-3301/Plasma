import { bug } from "./bugs.ts";
const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const day = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
export const money = (cents: number) => (bug("currency-format") ? `$${cents / 100}` : usd.format(cents / 100));
export const date = (iso: string) => day.format(new Date(`${iso}T00:00:00Z`));
