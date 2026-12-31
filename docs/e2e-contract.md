# The e2e contract

What `e2e` 0.27 asks of a browser, for whoever writes `npm/plasma-e2e` and the browser side of it.
Read from the published `e2e@0.27.0-beta.2`, `@e2e-dev/core@0.27.0-beta.2`, `@e2e-dev/web@0.18.0-beta.2`
and the `e2e-inc/e2e` source. The npm `beta` tag is 0.27.0-beta.2; `latest` is 0.26.1, whose custom
engine contract (version 1) is different and not covered here.

The full reference ships in the package: `node_modules/e2e/docs/reference/engine.mdx` (types and rules),
`docs/reference/web.mdx` (what browser users expect), `docs/writing-an-engine.mdx`. When this page and
those differ, they win.

## 1. Two ways in

| | Own engine | CDP server |
|---|---|---|
| Config | `engine: plasma({ app: { url } })` | `engine: web({ app: { url }, connect: { cdpEndpoint: () => 'ws://…' } })` |
| We write | about 25 methods with plain JSON shapes | a large part of the Chrome DevTools Protocol, isolated worlds included |
| Who finds, waits, clicks | our browser, in one call each | their page scripts, many round trips per action |
| Tests that `import { test } from '@e2e-dev/web'` | run unchanged; `test` is the same object, only its types name `web()` | run unchanged |

**Use the own engine.** `web()` injects roughly 50 page helpers (`packages/dom/src/in-page`) that read
prototype getters, shadow roots, animations and layout; all of that must be exact for the CDP route to work,
and it costs several messages per step. The own engine lets one message do find, wait, act and settle.

## 2. Shape of the package

```ts
import { defineEngine, type Engine } from '@e2e-dev/core/engine';   // peerDependency: @e2e-dev/core ^0.27

export function plasma(options: { app: { url: string } | { service: string }, viewport?, binary?, … }): PlasmaEngine {
  return defineEngine({
    name: 'plasma', version: '<package version>', platform: 'web',
    service,                                   // when app.service names a server() service
    appIdentity: () => origin + basePath,      // stable across machines; no credentials, query or fragment
    async doctor() { return [{ id: 'browser', status: 'pass' | 'warn' | 'fail' | 'skip', message }]; },
    async start({ services, projectRoot, headed, signal, onEvent }) {   // once per worker: spawn the browser
      return {
        async launch({ overrides, signal, onEvent, onTiming, traced, id }) { return handle; },  // one isolated context
        async dispose({ signal, timeoutMs }) {},                                                  // stop the browser
      };
    },
  });
}
```

- `platform: 'web'` matters: tests filter on it and agent tool packs are scoped by it.
- Check options in the factory. Throw `ConfigurationError('INVALID_CONFIG', …)`; use `rejectUnknownKeys`.
- With `service`, read the URL from `services[name].url` in `start`.
- `provision` (optional, once per target before workers) is the place to download or locate the binary.
  Returning `{ limit: n }` caps workers.
- `start` failing fails every test on that worker, unretried. `start` and `launch` share `launchTimeout` (60 s).
- `launch` gives a handle with its **own cookies, storage, cache-visible state, routes and tabs**. Several can be
  open at once in one runtime. It opens no page: the test calls `screen.navigate()` or `app.open()`.
- Every `dispose` must be idempotent and safe after a partial start.
- Config, e2e's own types and error classes come only from `@e2e-dev/core/engine`.

Per worker the order is: `start` → for each attempt `launch` → `info` → (`storage.set`) → (`startVideo`) →
steps → `flush` → failure `observe` and `screenshot` → `flush` → `info` → (`stopVideo`) → handle `dispose` → … → runtime `dispose`.

## 3. The handle: every member

Everything but `dispose` is optional; a missing member makes the APIs that need it fail with
`UNSUPPORTED_CAPABILITY`. Groups must be whole (`perform` with `actions`, `performAt` with `pointerActions`,
`keyboard` with `type` and `press`, `screens` with `list`, `focus`, `close`, `storage` with `get` and `set`,
`artifacts` with `screenshot`, `startVideo` with `stopVideo`) or the attempt fails with `ENGINE_FAILURE`.
Each call's last argument is

```ts
interface EngineCall { signal: AbortSignal; timeoutMs: number; origin: 'test' | 'agent'; screenId?: string }
```

`screenId` is sent only when we declare `screens`; `'first'` (`FIRST_SCREEN`) means the first tab since the
last launch, restart or reset. No `screenId` means the focused tab.

| Member | Called for | Needed first? |
|---|---|---|
| `baseUrl: string` | labels, relative URL matching | yes |
| `navigate({ url, options? }, call)` | `screen.navigate`, agent. `options` may hold `waitUntil` | yes |
| `back(call)` | `screen.back` | yes |
| `observe(opts, call)` → `EngineSnapshot` | `screen.tree`, agent, failure evidence, `toHaveScreenshot` | yes |
| `locate(expr, call)` → `SemanticNode[]` | every query, read, wait and `expect(locator)` | yes |
| `perform(ref, action, call)`, `actions: { kinds, modifiers }` | every locator action | yes |
| `keyboard: { type({ text, replace? }), press({ key, modifiers? }) }` | `screen.keyboard`, `pressSequentially` | yes |
| `artifacts: { screenshot({ fullPage?, clip? }) → Blob }` | screenshots, failure evidence | yes |
| `screens: { list, focus, close, open?, url?, title? }` | tabs, `screen.url()`, **`expect(screen).toHaveURL/toHaveTitle`** | yes |
| `logs: true`, `errors: true` | `app.logs`, `app.errors`, `failOnAppError`, fed by `onEvent` | yes |
| `domClasses: true` | `toHaveClass` | yes |
| `storage: { get(call) → { data: Blob, expiresAt? }, set(data, call) }` | `test.setup` sessions, `context.storage` | yes |
| `reset(call)` | `context.storage.clear()`; leaves the app closed | yes |
| `openApp({ restart?, … }, call)`, `closeApp(call)` | `app.open`, `app.close` | yes |
| `flush(call)` | waits for running route and dialog handlers | yes |
| `info(call)` → `Record<string, string>` | trace page, 5 s, at most 8 facts | easy |
| `extend(step, screen)` | adds the browser-only API of section 8 | yes |
| `measureViewportIntersection(ref, call)` → `{ intersects, ratio? }` | `toBeInViewport` | soon |
| `performAt(point, action, call)`, `pointerActions: { kinds }` | `tapAt`, `tap({ position })`, agent `tap_at` | soon |
| `resize({ width, height }, call)` | agent only; tests use `context.setViewport` | soon |
| `artifacts.startVideo`, `stopVideo` | `video` mode | no: leave out |

## 4. Finding: `locate`

`locate` answers **once, at once**: all current matches in document order, `[]` for none. Never wait, never
complain about several. The runner polls at 0, 20, 50 and then every 100 ms, and enforces "exactly one".

```ts
type TextPattern = { kind: 'string'; value: string; exact: boolean } | { kind: 'regexp'; source: string; flags: string };
type LocatorExpression =
  | { kind: 'query'; query: SemanticQuery; scope?: LocatorExpression }
  | { kind: 'filter'; source; hasText?: TextPattern; hasNotText?: TextPattern; has?: LocatorExpression; hasNot?: LocatorExpression }
  | { kind: 'index'; source; index: number | 'first' | 'last' }
  | { kind: 'union'; left; right }                                        // locator.or(): document order, no duplicates
  | { kind: 'custom'; type: string; value: JsonValue; source?; scope? };  // ours: 'selector' and 'frame'
interface SemanticQuery {
  kind: 'role' | 'label' | 'placeholder' | 'text' | 'displayValue' | 'testId';
  value: TextPattern;                 // for 'role' the role name, 'image' for img
  name?: TextPattern;                 // role only
  states?: { checked?, disabled?, selected?, expanded?, pressed?: boolean };
  level?: number; visible?: boolean;
}
```

Rules a browser must follow (they are Playwright's):

- **String matching.** `exact: true` (the default in tests) is case-sensitive whole-string after collapsing
  white space and trimming; `exact: false` is case-insensitive substring; a regexp runs on the normalized
  text (for `placeholder`, on the raw attribute).
- **role.** Skips nodes out of the accessibility tree (`display:none`, `visibility:hidden`, `aria-hidden` subtree).
  Content behind a modal dialog or under `inert` still matches. Roles follow HTML-AAM, names accname.
  Missing `checked`, `disabled`, `selected`, `pressed` count as `false`; a node with no expanded state matches
  neither `expanded: true` nor `false`; `mixed` matches neither value of `checked` or `pressed`.
  `<form>` and `<section>` have a role only when named. `<input type=file>` is `button`.
- **text.** Element text content, innermost match only, never accessible names; input buttons match by value.
- **label.** First present of `aria-labelledby`, `aria-label`, associated `<label>`s. All matches, not innermost.
- **placeholder**, **testId** (`data-testid`, whole value), **displayValue** (current value of a field, or the
  selected option's label).
- **visible: true** drops nodes whose `states.hidden` is true: no box, zero size, `visibility:hidden`, closed `<details>`.
  `aria-hidden` and `opacity: 0` are visible. This must be the same predicate that fills `states.hidden`.
- **scope** means descendants of any match of the scope. `filter.hasText` reads the text content, `has` is relative to each node.
- **custom selector**: CSS, `xpath=` or leading `//`, `text=`, and `>>` chains with `nth=`. A selector we can't parse:
  `TestError('INVALID_LOCATOR')`. One we parse but don't support: `UNSUPPORTED_CAPABILITY`, never `[]`.

`resolveExpression(expr, nodes, options)` from core evaluates all of this over a tree given in JavaScript. It
is a good oracle for our own implementation, but shipping the whole tree for each poll is slow: resolve in the browser.

### What a node must carry

Every read and matcher takes its answer from the node `locate` returned; there is no other read call.

| `SemanticNode` field | Read by |
|---|---|
| `ref: { id, revision }` | `perform`. We choose `id`; the runner stamps `revision` on observed trees |
| `role`, `name` | `toHaveRole`, `toHaveAccessibleName`, the agent |
| `text` (full text content) | `toHaveText`, `toContainText`, `textContent`, `allTextContents` |
| `value` | `toHaveValue`, `inputValue`. Never for a password field: set `states.secure` instead |
| `states.checked / disabled / selected / expanded / pressed / focused / readonly` | `toBeChecked`, `toBeEnabled`, `toBeSelected`, `toBeExpanded`, `toBeFocused`, `toBeEditable` |
| `states.hidden` | `toBeVisible`, `isVisible`, `waitFor` |
| `states.empty` (only from `locate`) | `toBeEmpty` |
| `attributes` (lower-case names) | `getAttribute`, `toHaveAttribute`, `toHaveClass` |
| `rect` (viewport CSS px), `origin` (padding-box corner) | `boundingBox`, `tap({ position })`, element screenshots |
| `testId`, `level`, `inputPurpose`, `selection`, `selector` | queries, agent, replay cache |

In `observe`, cut `name` at 256 and `text`/`value` at 512 characters. In `locate`, never cut.
`selector` should be structural and anchored on an id or naming attribute; leave it out if it would be positional
all the way up. The replay cache stores it.

## 5. Observing

```ts
observe(options: { pixels?, pixelFallback?, comparable?, fullPage?, scale?: 'css' | 'device' }, call): Promise<{
  location?: string; root: SemanticNode; viewport: { width, height };
  truncated?: boolean; screens?: { count, active }; treeUnavailable?: true;
  pixels?: { data: Uint8Array /* PNG */; mediaType: 'image/png'; logicalWidth?; scale?; scroll?: { x, y } } }>
```

- The root's `ref.id` must stay the same across observations and restarts: `perform(root, { kind: 'swipe' })`
  is the page scroll. Keep refs of the previous observation usable or answer `NODE_STALE`.
- `inert` content and everything outside a modal dialog is left out of the tree (but `locate` still finds it).
- `treeUnavailable` never applies to us: an unsupported page must be an error.
- Leaving nodes out requires `truncated: true`.

## 6. Acting: `perform`

One call waits until the node can take the action, sends real input, and returns when it has been handled.
The runner resolves the locator, calls `perform(ref, action, call)`, and on a **retryable** `NODE_STALE` resolves
again and retries within the deadline. Nothing else is retried.

```ts
{ kind: 'tap' | 'doubleTap', modifiers?, pointer?: 'mouse' }   { kind: 'multiTap', count, modifiers?, pointer? }
{ kind: 'secondaryTap', modifiers? }                           { kind: 'longPress', durationMs? }   // 500 ms default
{ kind: 'fill', value, sensitive }   { kind: 'clear' }         { kind: 'press', key }
{ kind: 'check' | 'uncheck' | 'focus' | 'blur' | 'hover' | 'scrollIntoView' }
{ kind: 'selectOption', value: string /* label */ | { label } | { value } | { index } }
{ kind: 'setInputFiles', paths }     { kind: 'setInputFilePayloads', files: { name, mimeType, buffer: Uint8Array }[] }
{ kind: 'dragTo', target: NodeRef }  { kind: 'swipe', direction, distance /* 0..1 of the box */, durationMs, continuation? }
{ kind: 'scrollTo', edge }           // 'blur', 'setInputFilePayloads', 'multiTap', 'scrollTo' are not in LOCATOR_ACTION_KINDS: list them
```

Before pointer input (`tap` family, `check`, `hover`, `dragTo`), poll until the node is, in this order:
attached; has a non-empty box; still (same box on two animation frames); enabled (neither natively nor
`aria-disabled`, itself or an ancestor; not for `hover`); scrolled into view; and **hit**: the element at its center is the node, a descendant,
or its label's control. If covered, scroll it to other positions and look again. At the deadline throw
`NOT_ACTIONABLE` saying which test failed and what covers it.

- **tap**: move, `pointerdown/mousedown`, focus, `pointerup/mouseup`, `click`. Check the hit again right before pressing.
- **fill**: waits for visible, enabled, editable (follows a `<label>` to its control). Focuses, selects all, then inserts the text as one
  input: `beforeinput` and `input`, **no key events**, no `change` until blur. Date, time, color and range fields
  are set and get `input` and `change`. Checkbox or bad number text: `NOT_ACTIONABLE`. Must go through the native value
  setter so that React sees a change.
- **press**: focus the node, then `keydown`, (`beforeinput`, `input`), `keyup`, with default actions (Enter submits, Tab moves
  focus, Escape closes a dialog, Space clicks). Keys: `parseKey` in core.
- **keyboard.type**: real key events for each character to the focused field, at its caret; `NOT_ACTIONABLE` if nothing editable has focus.
- **check**: no-op if already there; otherwise click and confirm that the state changed; `uncheck` on a radio is `NOT_ACTIONABLE`.
- **selectOption**: waits for the option to exist and be enabled, sets it, fires `input` and `change`.
- **setInputFiles**: sets `files` with the right name, type and size, fires `input` and `change`; `[]` clears.
- **swipe**: wheel events at the node's center scrolling `distance` of the box; on the root, the container under the viewport's center.
- **sensitive** values never go to logs or events.

Return after the input's handlers, microtasks and any navigation it started have been committed. A test's next
step polls, so don't wait for the network when `origin` is `'test'`; for `'agent'` wait until the page has settled.

`CallBudget` in core does the deadline bookkeeping: `check()`, `send(input)`, `run(work)`.

## 7. Navigation, tabs, errors

- `navigate`: resolve with `resolveNavigationUrl(url, normalizeBaseUrl(base))`. `waitUntil` is `domcontentloaded` (default), `load`
  or `networkidle` (500 ms quiet); reject other options with `INVALID_ARGUMENT`. No connection: `EngineError('APP_UNREACHABLE', …)`.
  A 404 page is a success. 204 or a download: fail. Works when no tab is open (opens the first one).
- `back`, `reload`, `forward` wait for `load`. No history: fail and stay.
- `screens.list` → `{ screens: [{ id, title, location }], primaryId?, activeId? }` in opening order; ids are never reused and never `'first'`.
- Any read or action with no open tab: `EngineError('INVALID_STATE', …)`, which tests see as `APP_NOT_OPEN`.

| `EngineError` code | Use it when | `retryable` |
|---|---|---|
| `NODE_STALE` | the ref's node is gone or no longer matches, before any input | true |
| `FRAME_NOT_FOUND`, `FRAME_AMBIGUOUS` | frame lookups | true, false |
| `NOT_ACTIONABLE` | never became actionable, wrong kind of control | false |
| `ACTION_MAY_HAVE_COMMITTED` | failed or timed out after input went out | false |
| `OPERATION_TIMEOUT` | the budget ran out with nothing sent | false |
| `CANCELLED` | `signal` aborted for another reason (`isTimeoutReason` tells) | false |
| `UNSUPPORTED_CAPABILITY` | **anything Plasma does not implement** (stops the run with exit code 2, no retry) | false |
| `INVALID_STATE`, `APP_UNREACHABLE`, `ENGINE_FAILURE` | no tab, no server, our own bug | false |

`onEvent` (from `launch`) carries, as they happen:

```ts
{ type: 'console', level: 'error' | 'warning' | 'info' | 'debug', text, location?: { url, line?, column? }, screenId?, firstScreen? }
{ type: 'pageError', error: { name, message, stack }, screenId?, firstScreen? }   // uncaught errors and unhandled rejections
{ type: 'network', method, url, status?, statusText?, error?, resourceType?, durationMs?, contentType?, responseBytes?, responseBody? }
{ type: 'navigation', line: 'navigated to /login' }      { type: 'download', data: Blob, suggestedFilename? }
{ type: 'error', error }                                  // a route or dialog handler threw: fails the next step
{ type: 'system', level, text }                           // our own notes
```

Send `network` for failures and 4xx/5xx always, for API and document requests only when `traced`. Set `firstScreen: true`
**and** `screenId` on events of the first tab, or `screen.logs` is silently empty. An unsupported feature met by page code is best
reported as `{ type: 'error', error: new EngineError('UNSUPPORTED_CAPABILITY', 'unsupported: canvas', { retryable: false }) }`: it fails
the next step, or the attempt if there is none.

## 8. Browser extras: `extend(step, screen)`

Tests written for `@e2e-dev/web` use these. Return `{ context, app, screen, keyboard, metadata }`; build each method with
`step({ name, timeout?, label?, kind? }, (call, ...args) => …)` so that it is recorded and bounded.
Types can be copied by shape from `@e2e-dev/web`'s `WebContext`; export our own `test` typed the same way
(`import { test as base } from 'e2e'; export const test = base.extend<ContextFixtures<PlasmaContext, true, Overrides>>()`).

| Where | Members | Priority |
|---|---|---|
| `screen` | `locator(selector, { within? })` (with `customLocator`), `evaluate(fn \| string, arg?)`, `waitForURL`, `reload`, `forward` | first |
| `screen.keyboard` | core's plus `down`, `up`, `insertText` | soon |
| `screen.mouse` | `move`, `down`, `up`, `wheel` | soon |
| `screen.frameLocator` | frames | not in version 1: throw `UNSUPPORTED_CAPABILITY` |
| `context` | `route(pattern, handler, { times? })`, `unroute`, `unrouteAll`, `waitForResponse`, `waitForRequest`, `trackRequests` | first |
| `context` | `cookies`, `setCookies`, `clearCookies`, `setViewport`, `onDialog`, `addInitScript`, `waitForDownload(s)`, `newScreen(url?)` | first |
| `context.clock` | `install`, `pauseAt`, `resume`, `runFor`, `fastForward`, `setFixedTime`, `setSystemTime` | first (deterministic tests) |
| `context` | `emulateMedia`, `setNetwork('offline')` | soon |
| `app` | `baseUrl` (no trailing slash) | first |

A name core already gives a screen (`url`, `title`, `logs`, `navigate`, `back`, …) is refused with `INVALID_CONFIG`: `screen.url()` comes
from `screens.url`.

What the browser must be able to do for them:

- **Routes.** Pause a request before it is sent; ask the client; then fulfil (status, headers, body), continue (changed URL, method,
  headers, body), or abort. Newest route first; `fallback` goes on to the next. Covers documents, scripts, styles, images, fetch, XHR,
  EventSource. Survives `reset` and restarts. A handler must decide exactly once.
- **Glob** patterns: `*` within a segment, `**` across, `{a,b}`, `\` escapes, `?` is literal; relative ones resolve against the base URL.
- **Request log**: URL, method, lower-case headers, body, response status, headers, body on demand.
- **Dialogs**: `alert`, `confirm`, `prompt`, `beforeunload` pause page code until answered. Unhandled ones (but `beforeunload`) are dismissed and fail the next step.
- **Clock**: replace `Date`, `performance.now`, timers, animation frames, idle callbacks; run due timers in order; keep the test's own time real.
- **evaluate**: function source plus one JSON argument, awaits promises, JSON result. Class instances are refused. A throw is `EVALUATE_FAILED`.
- **addInitScript**: runs before page scripts in each new document.
- **storage.get**: cookies plus localStorage of every origin, and IndexedDB if used; our own format with a version marker in the bytes.
  `set` replaces, never merges.

## 9. Tests and config

```ts
// e2e.config.ts
import type { E2EConfig } from 'e2e';
import { server } from 'e2e';
export default {
  tests: ['e2e/**/*.e2e.ts'], workers: 2, retries: 0, reporters: ['list', 'junit'], failOnAppError: false,
  services: { shop: server({ executable: 'node', args: ({ port }) => ['server.mjs', '--port', String(port)], readyPath: '/api/health' }) },
  targets: [{ name: 'plasma', engine: plasma({ app: { service: 'shop' } }) }],
} satisfies E2EConfig;
```

```ts
import { expect } from 'e2e';
import { test } from '@e2e-dev/web';           // or our package
test.beforeEach(async ({ request, app }) => { await request.post(`${app.baseUrl}/api/test/reset`); });
test('refunds an order', async ({ screen }) => {
  await screen.navigate('/orders');
  await screen.getByRole('button', 'Actions for order 1001').click();
  await screen.getByRole('menuitem', 'Refund').click();
  await expect(screen.getByRole('status')).toHaveText('Order 1001 refunded');
});
```

- **Without a model** everything is `screen`, `Locator`, `expect`, `context`, `request`: no key, no network, no cache. This is what
  Plasma's own tests use.
- **With a model**: `agent.act('…')`, `agent.assert`, `agent.waitFor`, `agent.extract`, set up under `agents: { default: { model } }`. `act` reads `observe`,
  picks among the verbs our `kinds` unlock, and records a trace. With `cache` on, later runs replay the trace with no model call:
  each action re-finds its node by role, name, `testId`, `selector` in a fresh `observe`. `--strict-cache` forbids model calls, which is the CI mode.
  So stable names, `selector` and `location` in `observe` are what makes replay work on Plasma.
- **Defaults**: test 120 s, launch 60 s, action 30 s, `expect` 5 s, cleanup 30 s; retries 1 in CI else 0; workers 1 in CI else half the cores.
- **Parallelism**: files run in parallel across workers, tests of a file in order, unless `fullyParallel`. A Node process per worker, with one runtime each.
- **Command line**: `npx e2e run [files] --target <name> --workers n --grep … --reporter json --trace on`, `e2e list`, `e2e doctor`.
  Exit codes: 0 passed, 1 a test failed or timed out, 2 configuration (this is where `UNSUPPORTED_CAPABILITY` lands),
  3 infrastructure (`ENGINE_FAILURE`, `APP_UNREACHABLE`), 4 a runner bug, 130 interrupted.
- **Reporters**: `list`, `dot`, `line`, `json` (stdout), `junit`, `markdown`, `ctrf`; output in `.e2e/` with `trace.md` for each failed test.

## 10. A small working example

`testapp/shop/e2e/jsdom-engine.ts` fills in this contract in about 270 lines over jsdom, and the 27 shop tests pass on it with e2e
0.27.0-beta.2: `npx e2e run --target jsdom` in `testapp/shop`. It is a check of the tests and of this page, not a browser: it has no layout.
Learned from running it:

- The runner refuses a handle whose groups are not whole at launch, and an `extend` member with a core name.
- `--output` must lie inside the project.
- The `chromium` target downloads its browser on the first run if there is none; `e2e doctor` tells beforehand.
- React Router compares a link with the **rendered** location. A second click in the same few milliseconds, before React has committed the first
  navigation, replaces the history entry instead of adding one. A very fast browser will meet this more often than Chromium: returning from `perform` after the
  resulting render, not just after the event, keeps us like the others.
- `useMutation().isPending` shows only after a render. Two clicks of a `doubleTap` arrive before it, here as in Chromium's own fast double clicks.

## 11. Order of work

1. `start`, `launch`, `dispose`, `navigate`, `locate`, `perform` with `tap`, `fill`, `press`, `check`, `uncheck`, `selectOption`, `screens`, `logs`, `errors`.
   That runs most of `testapp/shop/e2e`.
2. `observe`, `screenshot`, `keyboard`, `back`, `storage`, `reset`, `openApp`, `closeApp`, `setInputFiles`, `info`, `extend` with `locator`, `evaluate`, cookies, dialogs.
3. Routes, request log, clock, hover, drag, scroll, pointer actions, viewport intersection.

Check each step with `testapp/bugs/run.mjs`: a planted bug whose test passes on Plasma is a wrong pass.
