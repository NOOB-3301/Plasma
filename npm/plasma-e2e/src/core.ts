// e2e's own classes, from the copy that the project under test uses: errors of another copy would not be known to its
// runner. A linked checkout of this package has no `node_modules` of its own, so the project is asked first.
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { pathToFileURL } from "node:url";

type Core = typeof import("@e2e-dev/core/engine");

function fromProject(): string | undefined {
  for (let dir = process.cwd(); ; dir = dirname(dir)) {
    const root = join(dir, "node_modules", "@e2e-dev", "core");
    if (existsSync(join(root, "package.json"))) {
      const entry = JSON.parse(readFileSync(join(root, "package.json"), "utf8")).exports?.["./engine"];
      const file = typeof entry === "string" ? entry : entry?.default;
      if (file) return pathToFileURL(join(root, file)).href;
    }
    if (dirname(dir) === dir) return undefined;
  }
}

const found = fromProject();
export const core: Core = found ? await import(found) : await import("@e2e-dev/core/engine");
