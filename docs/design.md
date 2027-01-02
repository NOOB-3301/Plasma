# Plasma: design

A headless browser for coding agents and e2e tests, written from scratch in pure Blood. One small
binary, short answers, light on memory, no Chrome or V8 or any other engine inside.

**The rule above all:** anything unsupported stops with an error that names it (`unsupported: canvas`).
It never counts as a pass. A wrong pass is the worst bug this product can have. If a feature is half
done, say so through `Page.unsupported(name)` rather than returning a plausible wrong value.

## Fixed decisions

- Blood 0.0.28, pinned. Blood's own `std` and `pkg/*` libraries are allowed. Nothing else is: no code
  copied or translated from other browsers, engines or libraries. Public specs and ideas are fine.
- Targets: `aarch64-apple-darwin` and `x86_64-linux`. Program under 10 MB. Start to first page under 10 ms.
- Not in the first version: video, audio, PDF, canvas, WebGL, WebAssembly, service
  workers, a visible window, extensions, a debugger.

## Packages (each depends only on those above it)

| Package | Holds |
|---|---|
| `dom` | node arena, attributes, HTML parser and serializer, tree edits, text content |
| `css` | tokenizer, parser, selectors, media queries, variables, cascade, `Computed` styles |
| `raster` | fonts (find, load, measure, glyphs), path filling, images, PNG output |
| `layout` | boxes from styles: block, inline, flex, grid, table, positioned, scrolling, hit testing |
| `netbase` | the pure part of `net`, same namespace: URLs, headers, MIME, request types. No I/O, so `page` and `web` may depend on it |
| `net` | HTTP/1.1 client, TLS, cookies, decompression, WebSocket, one poll loop |
| `page` | `Page`: one tab's plain data (document, styles, layout, queues, logs, storage). No JavaScript |
| `js` | the JavaScript engine. `Rt.page` is a `page.Page`, touched only by the garbage collector hook |
| `web` | JavaScript bindings: DOM, events, timers, fetch, storage, observers, forms, history |
| `agent` | accessibility tree, short view, changes, checks, actions (real clicks and typing), pages as Markdown |
| `cli` | the `plasma` program: commands, background session, MCP server, help, `scrape`, `map` and `crawl` |

`npm/` holds the e2e package, `testapp/` the test apps, `bench/` the benchmark scripts.

## JavaScript engine

- **Heap:** one `Vec<u64>` (`rt.heap`). An object, environment, function, array and so on is a cell of
  words named by its `u32` word index. No Blood `Box`/`Vec` per JavaScript object. A cell starts with a
  header word (kind, mark, size). String bytes live in a second heap, `rt.bytes: Vec<u8>`, Latin-1 or
  UTF-16; only string cells point into it, so the collector can compact it. This layout lets a page be
  copied or frozen with a memory copy later.
- **Values:** `u64`, NaN-boxed: doubles, `i32`, and tagged heap indexes. A dedicated bit pattern,
  `EXC`, is what a native or helper returns when it threw; the error value is in `rt.exc`.
- **Objects:** shapes (hidden classes) with inline caches; dense arrays have a separate element cell;
  big or churned objects switch to a dictionary.
- **Collector:** mark and sweep, non-moving, size-class free lists. **It runs only at interpreter
  safepoints (function entry, loop back-edge, event-loop turn), never inside a native or an
  allocation.** So a native that doesn't call back into JavaScript needs no rooting. One that does keeps
  what it holds in its argument window or pushes it with `rt.root(v)` / `rt.unroot_to(mark)`.
- **Natives:** `fn(mut Rt, Args) -> u64`, stored in a table; `Args` is a Copy struct with the
  register-window base, count, `this` and `new.target`. Natives can't do I/O: they queue work on
  `rt.page`, and the event loop does it.
- **Code:** register bytecode in `Vec<u32>`, compiled lazily, one function at a time, on first call,
  from the flat syntax tree in `js/ast.blood`.
- No dependence on the machine stack for JavaScript-to-JavaScript calls: one `run` loop pushes frames.
  Generators and async functions save and restore their register window.
- **Machine code** (`js/jit*.blood`, arm64 macOS only; elsewhere everything is interpreted). A function that runs often
  is compiled, one instruction at a time, to code that keeps every register in `rt.stack` and never calls into Blood:
  what a quick path can't do leaves with the instruction's place, and `Rt.run_mixed` runs that and goes back in. So
  the interpreter stays the one definition of what an instruction does, and may take over anywhere.
  - Meant for many short-lived tabs: an engine compiles nothing until it has made 200,000 calls and loop turns, so a
    page that only loads pays neither time nor memory. Resting tabs give their code back. Functions whose code keeps
    leaving return to the interpreter (`Rt.judge`).
  - Running it takes `js.Cpu`, the one use of `ffi` and `std.Unsafe`. `main` provides it and the event loop passes it
    down: `call_top`, `run_jobs_top` and other `_top` functions. Natives don't have it, so what they call is interpreted;
    one that ends by calling a script's function returns `rt.tail(..)` instead, and loops over callbacks are written
    in JavaScript (`js/hosted.blood`).
  - Check changes with `jstools.test262 --jit`, which compiles every function on its first call, and with `--jit --gc`.
- Designed for later: breakpoints (every statement has a position entry) and copying a loaded page.

## Data flow of one turn

`cli` loop: poll network and timers -> run one task in `js` -> drain microtasks -> run mutation, resize
and intersection observers and animation frames when due -> when someone asks (a hit test, a rect, a
screenshot, the agent's view), bring style and layout up to date from the dirty flags.

"Settled" means: no pending navigation, script, fetch or due timer (under 500 ms), and no animation frame
request beyond a few; long polls and WebSockets don't count. `do` returns after the page settles.

## Joining the parts

- `page.Page` owns everything one tab knows: `doc: dom.Doc`, `styles: css.Styles`, `tree: layout.Tree`, `fonts: raster.Fonts`,
  the media `env`, URL and history entries, timers and animation frames, observers, storage, console and page errors, dialogs,
  images, the clock, the list of unsupported features met, and two queues: `out: Vec<Command>` (what scripts asked of the
  outside: fetch, abort, socket, navigate, load script/style/image/font, download, ...) and replies the driver hands back by calling
  `web` functions with the command's id. `page` depends on dom, css, layout, raster and netbase (the types of net).
  `page.Command` is in `pkg/page/command.blood`.
- `web` does no I/O; what the driver calls to run scripts needs `js.Cpu`, its natives need nothing. `web.install(mut rt)` registers every class; `web.run_due(mut rt, now_ms)` runs due timers, frames,
  observers; `web.on_*` functions take replies. Files are one topic each and register through one list in `web/install.blood`.
- `agent/driver` holds `Tab { rt: js.Rt, ... }` and `Browser` (tabs, contexts, the one `net.Loop`): it does all I/O, feeds the
  parser, runs scripts in order, moves commands and replies, decides when the page has settled, and offers the user-level actions.
- An embedded frame is a `Tab` with a `parent` and an `owner` element, so an engine and a document of its own, whatever
  its site. Frames and pages reach each other only through commands the driver carries out (`driver/frames.blood`), which
  keeps their order. Reaching into a frame of the same site needs objects that stand for those of another engine: not there
  yet, and reported as unsupported.
- `crawl` is two processes: one watches, the other has the browser and is replaced when it dies, hangs or grows too large.
  All they share is the journal, `crawl.jsonl`, which only ever grows; a crawl goes on from it after any stop (`cli/journal.blood`).
- `agent` turns a tab into text; `cli` is only commands, the background process, MCP and output.
