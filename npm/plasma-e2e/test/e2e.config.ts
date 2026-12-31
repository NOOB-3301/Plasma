import { defineConfig, server } from "e2e";
import { plasma } from "../dist/index.js";
const site = server({ executable: "node", args: ({ port }) => ["server.mjs", String(port)], readyPath: "/" });
export default defineConfig({
  tests: ["*.e2e.ts"], services: { site }, retries: 0, workers: 1, telemetry: false, actionTimeout: 5000, reporters: ["list"],
  targets: [{ name: "plasma", engine: plasma({ app: { service: "site" } }) }, { name: "allow", engine: plasma({ app: { service: "site" }, allowUnsupported: ["canvas"] }) }],
});
