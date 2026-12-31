// Bundles src/ with production React into one plain script, react-bench.js, that runs in a bare engine.
import { build } from "vite";
import { rmSync, copyFileSync } from "node:fs";
const dir = import.meta.dirname;
await build({
  root: dir, configFile: false, logLevel: "warn", publicDir: false,
  define: { "process.env.NODE_ENV": '"production"' },
  build: { outDir: "out", emptyOutDir: true, minify: true, target: "es2022", lib: { entry: "src/main.jsx", formats: ["iife"], name: "bench", fileName: () => "react-bench.js" } },
});
copyFileSync(`${dir}/out/react-bench.js`, `${dir}/react-bench.js`);
rmSync(`${dir}/out`, { recursive: true });
