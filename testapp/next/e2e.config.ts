import { existsSync } from "node:fs";
import type { E2EConfig } from "e2e";
import { defineConfig, server } from "e2e";
import { web } from "@e2e-dev/web";

const next = (mode: string) => server({ executable: "node", args: ({ port }) => ["node_modules/next/dist/bin/next", mode, "--port", String(port), "--hostname", "127.0.0.1"], env: { NEXT_TELEMETRY_DISABLED: "1" }, readyPath: "/api/orders", autoStart: false });
const targets: NonNullable<E2EConfig["targets"]>[number][] = [
  { name: "chromium", engine: web({ app: { service: "prod" } }) },
  { name: "chromium-dev", engine: web({ app: { service: "dev" } }) },
];
const ours = new URL("../../npm/plasma-e2e/dist/index.js", import.meta.url);
if (existsSync(ours)) {
  const { plasma } = await import(ours.href);
  targets.push({ name: "plasma", engine: plasma({ app: { service: "prod" } }) }, { name: "plasma-dev", engine: plasma({ app: { service: "dev" } }) });
}
export default defineConfig({ tests: ["e2e/*.e2e.ts"], services: { prod: next("start"), dev: next("dev") }, targets, retries: 0, telemetry: false, actionTimeout: 10_000, reporters: ["list"] });
