import { readFile } from "node:fs/promises";
import { expect } from "e2e";
import { test } from "@e2e-dev/web";

test("routes answer, change, pass on and break requests", async ({ screen, context }) => {
  await screen.navigate("/");
  const load = screen.getByRole("button", "Load"), list = screen.getByTestId("list");
  await context.route("**/api/data", (r) => r.fulfill({ json: { items: ["mock"] } }), { times: 1 });
  const answered = context.waitForResponse("/api/data");
  await load.click();
  await expect(list).toHaveText("mock");
  expect(await (await answered).json()).toEqual({ items: ["mock"] });
  await load.click();
  await expect(list).toHaveText("real");
  await context.route(/api/, async (r) => { const d = (await (await r.fetch()).json()) as { items: string[] }; await r.fulfill({ json: { items: [...d.items, "more"] } }); });
  await load.click();
  await expect(list).toHaveText("real,more");
  await context.route({ method: "GET", url: "/api/data" }, (r) => r.abort());
  await load.click();
  await expect(list).toHaveText("failed");
  await context.unrouteAll();
  await load.click();
  await expect(list).toHaveText("real");
});

test("a route may hold a page while a click waits for it", async ({ screen, context }) => {
  await screen.navigate("/");
  await context.route("/two", async (r) => { await new Promise((done) => setTimeout(done, 80)); await r.continue(); });
  await screen.getByRole("link", "Two").click();
  await expect(screen).toHaveTitle("Two");
});

test("dialogs take the answer given beforehand", async ({ screen, context }) => {
  await screen.navigate("/");
  const off = await context.onDialog("accept");
  await screen.getByRole("button", "Ask").click();
  await expect(screen.locator("#answer")).toHaveText("true x");
  await off();
});

test("cookies and saved sessions", async ({ screen, context, app }) => {
  await context.setCookies([{ name: "a", value: "1", url: app.baseUrl }]);
  await screen.navigate("/");
  await screen.getByLabel("Text").fill("kept");
  const saved = await context.storage.get();
  await context.storage.clear();
  await screen.navigate("/two");
  await expect(screen.locator("#c")).toHaveText("");
  await expect(screen.locator("#s")).toHaveText("none");
  await context.storage.set(saved);
  await screen.navigate("/two");
  await expect(screen.locator("#c")).toHaveText("a=1");
  await expect(screen.locator("#s")).toHaveText("kept");
  expect((await context.cookies()).map((c) => c.name)).toEqual(["a"]);
  await context.clearCookies();
  expect(await context.cookies()).toEqual([]);
});

test("the test's clock", async ({ screen, context }) => {
  await context.clock.install({ time: "2030-01-01T00:00:00Z" });
  await screen.navigate("/");
  await screen.getByRole("button", "Alarm").click();
  await context.clock.pauseAt("2030-01-01T00:00:30Z");
  await expect(screen.locator("#later")).toHaveText("");
  await context.clock.runFor("01:00");
  await expect(screen.locator("#later")).toContainText("rung 2030-01-01T00:01:0");
  expect(await screen.evaluate(() => new Date().toISOString())).toBe("2030-01-01T00:01:30.000Z");
});

test("tabs, downloads, scripts, viewport", async ({ screen, context }) => {
  await context.addInitScript((n: number) => { (window as any).early = n; }, 7);
  await screen.navigate("/");
  expect(await screen.evaluate((x: number) => Promise.resolve({ sum: (window as any).early + x }), 1)).toEqual({ sum: 8 });
  await screen.getByRole("link", "Popup").click();
  await expect.poll(async () => (await context.screens()).length).toBe(2);
  const file = await context.waitForDownload(() => screen.getByRole("link", "Get").click());
  expect(file.suggestedFilename).toBe("report.txt");
  await context.setViewport({ width: 500, height: 400 });
  expect(await screen.evaluate(() => innerWidth)).toBe(500);
  // The picture must hold the whole page: 500 wide, and as tall as the document, which is taller than the view.
  await screen.evaluate(() => { const tall = document.createElement("div"); tall.id = "tall"; tall.style.height = "900px"; document.body.append(tall); });
  const height = await screen.evaluate(() => document.documentElement.scrollHeight);
  const png = await readFile(await screen.screenshot({ fullPage: true })); // e2e answers with the file's path
  expect(png.subarray(1, 4).toString("latin1")).toBe("PNG");
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([500, height]);
  expect(height).toBeGreaterThan(900);
  await screen.evaluate(() => document.getElementById("tall")!.remove());
  await screen.locator("#box").hover();
  await expect(screen.locator("#box")).toHaveText("over");
  await screen.locator("#box").click({ modifiers: ["Shift"] });
  await expect(screen.locator("#box")).toHaveText("shift");
  await screen.getByLabel("File").setInputFiles([{ name: "a.txt", mimeType: "text/plain", buffer: Buffer.from("abc") }]);
  await expect(screen.locator("#answer")).toHaveText("a.txt3");
});

// These three must fail, the first and last with exit code 2; `--target allow` lets the first pass.
test("WRONG canvas", async ({ screen }) => { await screen.navigate("/canvas"); await screen.getByRole("button", "Draw").click(); await expect(screen).toHaveTitle("Canvas"); });
test("WRONG dialog", async ({ screen }) => { await screen.navigate("/"); await screen.getByRole("button", "Ask").click(); await expect(screen).toHaveTitle("Home"); });
test("WRONG frames", async ({ screen }) => { await screen.navigate("/"); await expect(screen.frameLocator("iframe").getByText("x")).toBeVisible(); });

test("waitForURL reads wildcards, paths and patterns", async ({ screen }) => {
  await screen.navigate("/");
  await screen.getByRole("link", "Two").click();
  for (const url of ["**/two", "**/two**", "**/{one,two}", "/two", /two$/, ""]) await screen.waitForURL(url);
  for (const url of ["**/tw", "*/two", "/one"]) await expect(screen.waitForURL(url, { timeout: 200 })).rejects.toThrow();
});
