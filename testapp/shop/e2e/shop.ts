// What every test starts from: a signed-in session with its own copy of the seed data, on `path`.
// SHOP_BUG turns on one planted bug (testapp/bugs/run.mjs sets it).
import { test } from "@e2e-dev/web";
import { expect } from "e2e";
import type { WebScreen } from "@e2e-dev/web";
export { expect, test };

const bug = process.env.SHOP_BUG ?? "";
export const start = (path: string, as = "ada") => `/api/test/start?${new URLSearchParams({ as, bug, next: path })}`;
export const open = (screen: WebScreen, path: string) => screen.navigate(start(path));
export const rows = (screen: WebScreen) => screen.getByRole("row").filter({ has: screen.getByRole("cell") });
