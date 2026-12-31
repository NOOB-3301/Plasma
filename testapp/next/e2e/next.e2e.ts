import { expect } from "e2e";
import { test } from "@e2e-dev/web";

test("hydrates a client component on a server page", async ({ screen }) => {
  await screen.navigate("/", { waitUntil: "load" });
  await expect(screen).toHaveTitle("Shop");
  // The first click may come before hydration, so click until it counts.
  await expect(async () => {
    await screen.getByRole("button", /^Clicked/).click();
    await expect(screen.getByRole("button", /^Clicked/)).not.toHaveText("Clicked 0 times", { timeout: 200 });
  }).toPass();
});

test("moves between server-rendered routes on the client", async ({ screen }) => {
  await screen.navigate("/");
  await screen.getByRole("link", "8 orders").click();
  await expect(screen.getByRole("heading", "Orders")).toBeVisible();
  await expect(screen).toHaveTitle("Orders | Shop");
  await screen.getByRole("link", "#1003").click();
  await expect(screen.getByText("Alan Turing paid $46.24. It is shipped.")).toBeVisible();
  await expect(screen.getByRole("listitem")).toHaveText(["Chair", "Clock", "Shelf"]);
  await screen.back();
  await expect(screen).toHaveURL("/orders");
});

test("searches through the address", async ({ screen }) => {
  await screen.navigate("/orders");
  await screen.getByLabel("Customer").fill("ada");
  await screen.getByRole("button", "Search").click();
  await expect(screen).toHaveURL("/orders?q=ada");
  await expect(screen.getByRole("cell", "Ada Lovelace")).toBeVisible();
  await expect(screen.getByRole("cell", "Grace Hopper")).toHaveCount(0);
});

test("a server action checks the form, saves it and refreshes the page", async ({ screen }) => {
  await screen.navigate("/feedback");
  await screen.getByLabel("Message").fill("short");
  await screen.getByRole("button", "Send").click();
  await expect(screen.getByText("Enter your name")).toBeVisible();
  await expect(screen.getByText("Write at least 10 characters")).toBeVisible();
  await screen.getByLabel("Name").fill("Ada");
  await screen.getByLabel("Score").selectOption("5");
  await screen.getByLabel("Message").fill("The desk is excellent.");
  await screen.getByRole("button", "Send").click();
  await expect(screen.getByRole("status")).toHaveText("Thank you, Ada");
  await expect(screen.getByRole("list", "Sent by you").getByRole("listitem")).toHaveText("Ada gave 5: The desk is excellent.");
});

test("the API route filters, and an unknown order is a 404", async ({ screen, request, app }) => {
  const response = await request.get(`${app.baseUrl}/api/orders?status=pending`);
  expect(response.status).toBe(200);
  expect(((await response.json()) as { orders: { id: number }[] }).orders.map((o) => o.id)).toEqual([1002, 1005, 1008]);
  await screen.navigate("/orders/7");
  await expect(screen.getByRole("heading", "Nothing here")).toBeVisible();
});
