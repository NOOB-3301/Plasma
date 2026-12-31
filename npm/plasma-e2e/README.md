# plasma-e2e

Runs [e2e](https://github.com/e2e-inc/e2e) 0.27 (beta) tests in Plasma. Tests that import `test` from `@e2e-dev/web`
run unchanged. No Chromium is downloaded.

## Set up from a checkout

Not published. Build the program once, then point your config at the package:

```sh
cd /path/to/plasma && tools/build.sh linux     # or macos; writes dist/plasma-<system>
cd /path/to/your-app && npm i -D e2e@0.27.0-beta.2 @e2e-dev/web@0.18.0-beta.2 /path/to/plasma/npm/plasma-e2e
```

```ts
// e2e.config.ts
import { defineConfig, server } from "e2e";
import { plasma } from "plasma-e2e";

export default defineConfig({
  tests: ["e2e/**/*.e2e.ts"],
  services: { app: server({ executable: "npm", args: ({ port }) => ["run", "dev", "--", "--port", String(port)], readyPath: "/" }) },
  targets: [{ name: "plasma", engine: plasma({ app: { service: "app" } }) }],
});
```

Then `npx e2e run --target plasma`. `npx e2e doctor` says whether the program is found.

## Options

| Option | |
|---|---|
| `app` | `{ url }`, or `{ service }` for a `server()` of the config |
| `path` | the program. Without it: `PLASMA_PATH`, this package's `bin/`, the `dist/` of the checkout, `plasma` on PATH |
| `viewport` | `{ width, height }`, 1280 by 720 |
| `allowUnsupported` | features a page may ask for though Plasma lacks them, such as `["canvas"]` |

## What it can't do

A test fails with `UNSUPPORTED_CAPABILITY` and the feature's name (exit code 2) when it, **or the page itself**, uses something
Plasma lacks. `allowUnsupported` lets the page's own use pass; what depends on the feature is then missing from the page.

- frames, canvas, WebGL, video, PDF, WebAssembly, service workers; video recordings of a test
- `context.trackRequests`, `onDialog` with a function (scripts can't wait: give `'accept'`, `'dismiss'` or `{ accept: true, text }`
  beforehand, and read `context.dialogs()` afterwards), `emulateMedia` other than `colorScheme` and `reducedMotion`
- XPath, `text=/regexp/` and `role=` selectors in `screen.locator`; dragging to something outside the view; pointer actions at a point other than a tap

## Working on it

`src/` is compiled into `dist/` with `npm run build` (it uses the compiler and types of `testapp/shop`; run `npm ci` there first).
The package's own tests: link `testapp/shop/node_modules` to `test/node_modules`, then `npx e2e run --target plasma --grep '^(?!WRONG)'` in `test/`.
