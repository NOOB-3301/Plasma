// The React benchmark as a web page, on the browser's own DOM: `await buildPage(dir)` writes index.html and react.js.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { build } from "vite";
const src = join(import.meta.dirname, "src");
export async function buildPage(outDir) {
  await build({
    root: import.meta.dirname, configFile: false, logLevel: "error", publicDir: false, define: { "process.env.NODE_ENV": '"production"' },
    plugins: [{ name: "real-dom", enforce: "pre", resolveId: (id) => (id === "./fake-dom.js" ? join(src, "real-dom.js") : null) }],
    build: { outDir, emptyOutDir: true, minify: true, target: "es2022", lib: { entry: "src/main.jsx", formats: ["iife"], name: "bench", fileName: () => "react.js" } },
  });
  writeFileSync(join(outDir, "index.html"), '<!doctype html><title>React</title><body><script src="react.js"></script></body>');
}
