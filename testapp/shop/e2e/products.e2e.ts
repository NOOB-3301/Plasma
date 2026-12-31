import { expect, open, test } from "./shop.ts";
import type { WebScreen } from "@e2e-dev/web";

const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAEklEQVR42mNQCTuDFTEMLQkAdMVfAb6xRFEAAAAASUVORK5CYII=", "base64");
async function fillIn(screen: WebScreen, name = "Birch table") {
  await screen.getByLabel("Name").fill(name);
  await screen.getByLabel("SKU").fill("SKU-900");
  await screen.getByLabel("Category").selectOption("Furniture");
  await screen.getByLabel("Price").fill("1234.5");
  await screen.getByLabel("Stock").fill("7");
  await screen.getByLabel("Available from").fill("2026-05-04");
}

test("creates a product with every kind of field", async ({ screen }) => {
  await open(screen, "/products/new");
  await fillIn(screen);
  await screen.getByLabel("Description").fill("Two lines\nof text");
  await screen.getByRole("radio", "Express").check();
  await screen.getByRole("checkbox", "Show in the shop").uncheck();
  await screen.getByRole("button", "Save product").click({ timeout: 3000 });
  await expect(screen.getByRole("status")).toHaveText("Birch table saved");
  await expect(screen.getByRole("heading", "Birch table")).toBeVisible();
  await expect(screen).toHaveURL("/products/261");
  await expect(screen.getByRole("main")).toContainText(/SKU-900.*\$1,234\.50.*furniture.*4 May 2026.*express.*No/s);
});

test("shows what is wrong next to each field and saves nothing", async ({ screen }) => {
  await open(screen, "/products/new");
  await screen.getByLabel("SKU").fill("900");
  await screen.getByRole("button", "Save product").click();
  await expect(screen.getByText("Enter a name")).toBeVisible();
  await expect(screen.getByText("Use the form SKU-123")).toBeVisible();
  await expect(screen.getByText("Choose a category")).toBeVisible();
  await expect(screen.getByLabel("Name")).toBeFocused();
  await expect(screen.getByLabel("Name")).toHaveAttribute("aria-invalid", "true");
  await screen.getByLabel("Name").fill("Birch table");
  await expect(screen.getByText("Enter a name")).toHaveCount(0);
  await expect(screen).toHaveURL("/products/new");
});

test("refuses a price that is not above zero", async ({ screen }) => {
  await open(screen, "/products/new");
  await fillIn(screen);
  await screen.getByLabel("Price").fill("-5");
  await screen.getByRole("button", "Save product").click();
  await expect(screen.getByText("Enter a price above 0")).toBeVisible();
  await expect(screen).toHaveURL("/products/new");
});

test("uploads a picture with a preview and keeps its name", async ({ screen }) => {
  await open(screen, "/products/new");
  await fillIn(screen);
  await screen.getByLabel("Picture").setInputFiles({ name: "table.png", mimeType: "image/png", buffer: PNG });
  await expect(screen.getByRole("img", "Preview of table.png")).toBeVisible();
  await screen.getByRole("button", "Save product").click();
  await expect(screen.getByText(`table.png (${PNG.length} bytes)`)).toBeVisible();
});

test("a double click saves one product", async ({ screen }) => {
  await open(screen, "/products/new");
  await fillIn(screen, "Only once");
  await screen.getByRole("button", "Save product").dblclick();
  await expect(screen.getByRole("heading", "Only once")).toBeVisible();
  await screen.getByRole("link", "All products").click();
  await screen.getByLabel("Search products").fill("only once");
  await expect(screen.getByTestId("count")).toHaveText("1 of 1 products");
});

test("loads more products while scrolling, and searches them", async ({ screen }) => {
  await open(screen, "/products");
  await expect(screen.getByTestId("count")).toHaveText(/^(15|30) of 60 products$/);
  await expect.poll(async () => { await screen.scrollTo("bottom"); return screen.getByTestId("count").textContent(); }).toBe("60 of 60 products");
  await expect(screen.getByText("That is all of them")).toBeVisible();
  await expect(screen.getByRole("list", "Products").getByRole("listitem")).toHaveCount(60);
  await screen.getByLabel("Search products").fill("SKU-01");
  await expect(screen.getByTestId("count")).toHaveText("10 of 10 products");
});
