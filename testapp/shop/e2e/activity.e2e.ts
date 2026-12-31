import { expect, open, test } from "./shop.ts";

test("the visitor count goes up by itself", async ({ screen }) => {
  await open(screen, "/activity");
  const seen = async () => Number(await screen.getByTestId("visitors").textContent());
  await expect(screen.getByTestId("visitors")).toHaveText(/^\d+$/);
  const first = await seen();
  await expect.poll(seen).toBeGreaterThan(first);
});

test("a slow report says that it is working, then shows the answer", async ({ screen }) => {
  await open(screen, "/activity");
  await screen.getByRole("button", "Run report").click();
  await expect(screen.getByRole("button", "Working")).toBeDisabled();
  await expect(screen.getByText("57 orders, 60 products")).toBeVisible();
  await expect(screen.getByRole("button", "Run report")).toBeEnabled();
});

test("a failed request shows its error", async ({ screen }) => {
  await open(screen, "/activity");
  await screen.getByRole("button", "Load sales").click();
  await expect(screen.getByRole("alert")).toHaveText("The report service is down");
});

test("keyboard shortcuts work outside fields only", async ({ screen }) => {
  await open(screen, "/orders");
  await expect(screen.getByTestId("count")).toHaveText("57 orders");
  await screen.keyboard.press("/");
  await expect(screen.getByLabel("Search orders")).toBeFocused();
  await screen.keyboard.type("n");
  await expect(screen.getByLabel("Search orders")).toHaveValue("n");
  await expect(screen).toHaveURL("/orders?q=n"); // the search has run, so it can't navigate later
  await screen.getByLabel("Search orders").blur();
  await screen.keyboard.press("?");
  await expect(screen.getByRole("dialog", "Keyboard shortcuts")).toBeVisible();
  await screen.keyboard.press("Escape");
  await expect(screen.getByRole("dialog", "Keyboard shortcuts")).toBeHidden();
  await screen.keyboard.press("n");
  await expect(screen).toHaveURL("/products/new");
});
