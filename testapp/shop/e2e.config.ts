import { existsSync } from "node:fs";
import type { E2EConfig } from "e2e";
import { defineConfig, server } from "e2e";
import { web } from "@e2e-dev/web";
import { jsdom } from "./e2e/jsdom-engine.ts";

// Targets: the browser, then which server. `npx e2e run --target jsdom` needs no browser at all.
const prod = server({ executable: "node", args: ({ port }) => ["server.mjs", "--port", String(port)], readyPath: "/api/health", autoStart: false });
const dev = server({ executable: "node", args: ({ port }) => ["node_modules/vite/bin/vite.js", "--port", String(port), "--strictPort"], readyPath: "/api/health", autoStart: false });
const targets: NonNullable<E2EConfig["targets"]>[number][] = [
  { name: "jsdom", engine: jsdom({ service: "prod" }) },
  { name: "chromium", engine: web({ app: { service: "prod" } }) },
  { name: "chromium-dev", engine: web({ app: { service: "dev" } }) },
];
// Our own browser, once npm/plasma-e2e is there.
const ours = new URL("../../npm/plasma-e2e/dist/index.js", import.meta.url);
if (existsSync(ours)) {
  const { plasma } = await import(ours.href);
  targets.push({ name: "plasma", engine: plasma({ app: { service: "prod" } }) }, { name: "plasma-dev", engine: plasma({ app: { service: "dev" } }) });
}
export default defineConfig({ tests: ["e2e/*.e2e.ts"], services: { prod, dev }, targets, retries: 0, telemetry: false, actionTimeout: 10_000, reporters: ["list"] });
