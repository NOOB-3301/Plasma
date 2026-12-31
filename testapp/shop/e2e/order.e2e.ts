import { expect, open, test } from "./shop.ts";

test("the total is the items plus shipping", async ({ screen }) => {
  await open(screen, "/orders/1002");
  await expect(screen.getByRole("table", "Items").getByRole("cell", /^\$/)).toHaveCount(4);
  const amounts = (await screen.getByRole("table", "Items").getByRole("cell", /^\$/).allTextContents()).map((t) => Math.round(Number(t.replace(/[$,]/g, "")) * 100));
  const total = amounts.pop()!;
  expect(amounts).toHaveLength(3);
  expect(amounts.reduce((a, b) => a + b, 0)).toBe(total);
});

test("shows an order without writing errors to the console", async ({ screen, app }) => {
  await open(screen, "/orders/1002");
  await expect(screen.getByRole("heading", "Order 1002")).toBeVisible();
  await expect(screen.getByTestId("total")).toHaveText("$5,963.29");
  expect((await app.logs.snapshot()).filter((l) => l.level === "error").map((l) => l.text)).toEqual([]);
  expect(await app.errors.snapshot()).toEqual([]);
});

test("changes the status and records it under History", async ({ screen }) => {
  await open(screen, "/orders/1002");
  await screen.getByLabel("Order status").selectOption("Shipped");
  await expect(screen.getByRole("status")).toHaveText("Status changed to shipped");
  await screen.getByRole("tab", "History").click();
  await expect(screen.getByRole("tab", "History")).toBeSelected();
  await expect(screen.getByRole("tabpanel").getByRole("listitem")).toHaveText(["22 Jan 2026: Order placed", "10 Apr 2026: Marked as shipped"]);
  await screen.getByRole("tab", "History").press("ArrowRight");
  await expect(screen.getByRole("tab", /Notes/)).toBeFocused();
});

test("adds a note in the dialog, which keeps focus inside and gives it back", async ({ screen }) => {
  await open(screen, "/orders/1002");
  await screen.getByRole("button", "Add note").click();
  const dialog = screen.getByRole("dialog", "Add note");
  await expect(dialog.getByLabel("Note")).toBeFocused();
  await dialog.getByRole("button", "Save note").focus();
  await screen.keyboard.press("Tab");
  await expect(dialog.getByRole("button", "Close")).toBeFocused();
  await dialog.getByLabel("Note").fill("Leave it with the neighbour");
  await dialog.getByRole("button", "Save note").click();
  await expect(dialog).toBeHidden();
  await expect(screen.getByRole("button", "Add note")).toBeFocused();
  await screen.getByRole("tab", "Notes (1)").click();
  await expect(screen.getByText("Leave it with the neighbour")).toBeVisible();
});

test("an unknown order shows the server's message", async ({ screen }) => {
  await open(screen, "/orders/9999");
  await expect(screen.getByRole("alert")).toHaveText("Order 9999 was not found");
});
