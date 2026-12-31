import { expect, start, test } from "./shop.ts";

test("a wrong password shows an error and stays on the form", async ({ screen }) => {
  await screen.navigate(start("/login", ""));
  await screen.getByLabel("Email").fill("ada@example.com");
  await screen.getByLabel("Password").fill("nope");
  await screen.getByRole("button", "Sign in").click();
  await expect(screen.getByRole("alert")).toHaveText("Wrong email or password");
  await expect(screen).toHaveURL("/login");
});

test("signing in returns to the page asked for, signing out ends the session", async ({ screen }) => {
  await screen.navigate(start("/products", ""));
  await expect(screen.getByRole("heading", "Sign in")).toBeVisible();
  await screen.getByLabel("Email").fill("ada@example.com");
  await screen.getByLabel("Password").fill("correct horse");
  await screen.getByLabel("Password").press("Enter");
  await expect(screen.getByRole("heading", "Products")).toBeVisible();
  await expect(screen).toHaveURL("/products");
  await screen.getByRole("button", "Sign out").click();
  await expect(screen.getByRole("heading", "Sign in")).toBeVisible();
  await screen.navigate("/orders");
  await expect(screen).toHaveURL("/login");
});

test("the theme is remembered after a reload", async ({ screen }) => {
  await screen.navigate(start("/orders"));
  const toggle = screen.getByRole("button", "Dark theme");
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await screen.reload();
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  expect(await screen.evaluate(() => document.documentElement.className)).toBe("dark");
});
