# Where this stands (31 December 2026)

**Works, tested on Linux only:** opening pages, React 19 and Next.js test apps, real clicks and typing, checks, screenshots,
the e2e package (shop 27 of 27, Next 5 of 5, production and dev; 20 of 20 planted bugs caught, on builds from before the last
check fix), the skill file, the installer.

**Unfinished**

- The Mac program ran on a GitHub Mac (M2 Pro, macOS 15.8.3): self-test and 27 of 27 e2e tests. Not yet on an M5. `bench.yml` is started by hand
- Comparison with Chromium: `bench/results/ci-*.md`.
- Archives must be rebuilt from this commit: `tools/build.sh all && tools/package.sh`. Older ones lack the e2e package or the check fix.

**Known wrong or shaky**

- Fixed on 31 December: `check no text '"Refunds"'` passed although the text was there; so did `check text Refunds are shut` and a
  misspelt `check no txet ..`. Statements with words left over are now refused with exit code 2.
- `performance.getEntriesByType` returns an empty list instead of saying that it is unsupported.
- The test "plasma.Worker: the test's clock" failed once in a full run and passed twice alone. Not understood yet.

# What comes next

Numbers are from `bench/results/plasma-linux.md`. Order: what stops a real app from being tested first, then speed.

## 1. Prove it on a Mac

The Mac program is linked on Linux and has not run on a Mac. Run `plasma selftest` there first. The `bench` workflow does it
on a hosted Mac. Known from reading only: every libSystem name it needs is in macOS 15, the file is signed ad hoc, sockets
stay under the Mac's 104-byte limit, the font list goes to `~/Library/Caches/plasma`, certificates come from the Keychain.

## 2. Missing parts that real apps use

1. What embedded frames still lack: direct access between frames of one site, ports in `postMessage`, `sessionStorage` shared
   between them (each has its own, and nothing says so).
2. Canvas 2D (charts). Until then a chart page ends with `unsupported: canvas`.
3. `performance.getEntriesByType` answers an empty list instead of saying it isn't supported. That breaks the first rule
   of the design: fill it in from the request log or report it.
4. Service workers, WebAssembly, `crypto.subtle` beyond what is there, `window.open` handles.
5. More of the platform tests: pick the parts a failed app points at, not the whole list.

## Reading sites

`scrape`, `map` and `crawl` work: `tools/check-crawl.mjs` for a made-up site of 1,000 pages; the Rust book (113 pages) and 40 pages
each of the React and Next.js docs without a failure. Open:

- No real site of more than 113 pages has been tried.
- Pages with heavy scripts took up to 700 MB for the browser process, which is then started afresh.
- Next: an HTTP API, then PDF files and picking out fields.

## 3. Missed targets

| Target | Now | Where it goes, what to try |
|---|---|---|
| 1,000-row React re-render under 50 ms | about 91 ms | The interpreter. Allocation and calls first; a compiler to machine code is the larger step. |
| 10 orders pages under 60 MB | about 131 MB | 12 MB a tab, nearly all of it the script heap: a tab without scripts costs about 1 MB. Share the source and bytecode of the same script between tabs, give back the syntax tree after compiling, trim the heap after load. |
| Start to first page under 10 ms | about 11.9 ms | Two process starts (command, then background session) and the font list. `plasma run` has one. |
| Empty page under 1 ms | about 1.2 ms | Installing the web classes for every page. Copy a prepared heap: the layout allows a plain memory copy. |

`open` waits for timers under 500 ms, so a debounced search box adds its delay to every load. Waiting only for timers that
were set by something visible would be wrong now and then; an app can be tested with `--wait` meanwhile.

## 4. A debugger, page copies

Both are designed for (statement positions, a heap that can be copied) and not started.

## For a phone browser that uses these packages

- **Fonts and cache folder: done.** `raster.Settings { font_dirs, cache_dir }`, or the same two names in
  `agent.driver.Settings`. Empty means the system's. A list made for other folders is not reused. The defaults know Linux and
  the Mac; for Android pass `["/system/fonts"]`.
- **Requests: scripts' ones leave the page as a `page.Command`.** `Fetch`, `Script`, `Style`, `Image`, `Font`, `Preload`,
  `WsOpen`, `Navigate`, `OpenTab` and `Download` carry a `net.Request` with the address (`url`), the page's address (`page`)
  and the kind (`dest`). Exceptions to know:
  - `Reload` and `Traverse` carry no request: the address is the tab's own.
  - An inline module `Script` has its text in `source`.
  - `agent.driver` itself makes the requests for scripts found by the parser (`load.blood`), a module's imports
    (`modules.blood`) and background pictures (`picture.blood`), with `Page.request`, so with the same three fields, but
    not as commands. A content blocker belongs in `Browser.submit`, which every one but a socket and a download passes.
- **Time limits per turn: scripts only.** `rt.max_steps` stops a script; the driver sets it each turn. Style and layout run to
  the end. They need a deadline checked between subtrees and a way to go on later; a phone wants about 8 ms.
- **Touch: nothing yet.** Needed: `Touch`, `TouchEvent`, pointer events of type `touch`, `touch-action`, scrolling by drag
  with speed, and pinch zoom (a visual viewport apart from the layout viewport).
- **Memory per tab: `rt.memory()`** counts scripts, the document and its boxes. Needed: styles, glyphs and pictures
  too, and `drop_caches` (glyphs, decoded pictures, compiled code of idle functions) for when the system is short of memory.
