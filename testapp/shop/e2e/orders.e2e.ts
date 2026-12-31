import { expect, open, rows, test } from "./shop.ts";

test("lists twenty orders with dates and amounts", async ({ screen }) => {
  await open(screen, "/orders");
  await expect(rows(screen)).toHaveCount(20);
  await expect(screen.getByTestId("count")).toHaveText("57 orders");
  await expect(rows(screen).nth(1).getByRole("cell")).toHaveText(["#1002", "Edsger Knuth", "22 Jan 2026", "paid", "$5,963.29", ""]);
});

test("refunds an order from the row menu", async ({ screen }) => {
  await open(screen, "/orders");
  await screen.getByRole("button", "Actions for order 1002").click();
  await screen.getByRole("menuitem", "Refund").click();
  await expect(screen.getByRole("status")).toHaveText("Order 1002 refunded");
  await expect(screen.getByRole("row", /#1002/)).toContainText("refunded");
  await screen.getByRole("button", "Actions for order 1002").click();
  await expect(screen.getByRole("menuitem", "Refund")).toBeDisabled();
});

test("sorts by total as numbers, both ways", async ({ screen }) => {
  await open(screen, "/orders");
  const totals = async () => (await screen.getByRole("cell", /^\$/).allTextContents()).map((t) => Number(t.replace(/[$,]/g, "")));
  await screen.getByRole("button", "Total").click();
  await expect(screen.getByRole("columnheader", "Total")).toHaveAttribute("aria-sort", "ascending");
  await expect(rows(screen).first()).toContainText("$263.86");
  const up = await totals();
  expect(up).toHaveLength(20);
  expect(up).toEqual([...up].sort((a, b) => a - b));
  await screen.getByRole("button", "Total").click();
  await expect(screen.getByRole("columnheader", "Total")).toHaveAttribute("aria-sort", "descending");
  await expect(rows(screen).first()).toContainText("$11,328.41");
  const down = await totals();
  expect(down).toEqual([...down].sort((a, b) => b - a));
});

test("filters by status and searches after a pause in typing", async ({ screen }) => {
  await open(screen, "/orders");
  await screen.getByLabel("Status").selectOption("Shipped");
  await expect(screen.getByTestId("count")).toHaveText("11 orders");
  await expect(screen).toHaveURL("/orders?status=shipped");
  await screen.getByLabel("Status").selectOption({ value: "" });
  await screen.getByLabel("Search orders").pressSequentially("knuth");
  await expect(screen.getByTestId("count")).toHaveText("6 orders");
  for (const text of await rows(screen).allTextContents()) expect(text).toContain("Knuth");
  await screen.getByLabel("Search orders").fill("nobody at all");
  await expect(screen.getByText("No orders match.")).toBeVisible();
});

test("pages follow each other without a gap or an overlap", async ({ screen }) => {
  await open(screen, "/orders");
  await expect(rows(screen).last()).toContainText("#1020");
  await expect(screen.getByRole("button", "Previous")).toBeDisabled();
  await screen.getByRole("button", "Next").click();
  await expect(screen.getByText("Page 2 of 3")).toBeVisible();
  await expect(rows(screen).first()).toContainText("#1021");
  await screen.getByRole("button", "Next").click();
  await expect(rows(screen)).toHaveCount(17);
  await expect(screen.getByRole("button", "Next")).toBeDisabled();
});

test("deletes an order after asking, and the list forgets it", async ({ screen }) => {
  await open(screen, "/orders");
  await screen.getByRole("button", "Actions for order 1003").click();
  await screen.getByRole("menuitem", "Delete").click();
  const dialog = screen.getByRole("dialog", "Delete order?");
  await expect(dialog).toContainText("Order 1003 from Radia Hamilton");
  await dialog.getByRole("button", "Delete order").click();
  await expect(screen.getByRole("status")).toHaveText("Order 1003 deleted");
  await expect(dialog).toBeHidden();
  await expect(screen.getByRole("link", "#1003")).toHaveCount(0);
  await expect(screen.getByTestId("count")).toHaveText("56 orders");
});

test("Escape closes the delete question and keeps the order", async ({ screen }) => {
  await open(screen, "/orders");
  await screen.getByRole("button", "Actions for order 1003").click();
  await screen.getByRole("menuitem", "Delete").click();
  await expect(screen.getByRole("dialog", "Delete order?")).toBeVisible();
  await screen.keyboard.press("Escape");
  await expect(screen.getByRole("dialog", "Delete order?")).toBeHidden({ timeout: 2000 });
  await expect(screen.getByRole("link", "#1003")).toBeVisible();
});

test("exports the list", async ({ screen }) => {
  await open(screen, "/orders");
  await expect(screen.getByTestId("count")).toHaveText("57 orders");
  await screen.getByRole("button", "Export").click({ timeout: 3000 });
  await expect(screen.getByRole("status")).toHaveText("57 orders exported");
});

test("back returns from an order to the list, forward to the order", async ({ screen }) => {
  await open(screen, "/orders");
  await screen.getByRole("link", "Products").click();
  await expect(screen.getByRole("heading", "Products")).toBeVisible();
  await screen.getByRole("link", "Orders").click();
  await expect(screen.getByRole("heading", "Orders")).toBeVisible();
  await screen.getByRole("link", "#1002").click();
  await expect(screen.getByRole("heading", "Order 1002")).toBeVisible();
  await screen.back();
  await expect(screen).toHaveURL("/orders");
  await expect(rows(screen)).toHaveCount(20);
  await screen.forward();
  await expect(screen.getByRole("heading", "Order 1002")).toBeVisible();
});
