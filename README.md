# Plasma

**A small headless browser for coding agents and e2e tests, written from scratch in [Blood](https://github.com/anomalyco/blood).**
Its own HTML, CSS, layout and JavaScript engine in one 8.6 MB program. No Chrome inside.

[![Plasma trailer](docs/media/trailer.webp)](docs/media/trailer.mp4)

<sub>[Watch it with sound](docs/media/trailer.mp4) (20 s)</sub>

> **Early version.** Plasma is made for testing your own web apps, and does that well. On the open web, some sites fail to
> load or crash it. See [what it can't do yet](#what-it-cant-do-yet).

## What it looks like

Answers are short text, made to be read by an agent:

```console
$ plasma open localhost:3000/orders
Shop admin http://localhost:3000/orders
nav "Main": link "Orders" (current) | link "Products" | link "Activity"
h1 Orders
table "Orders" 20 rows: Order (link) | Customer | Date | Status | Total | [Actions: button, named per row]
r1 #1001 | Ada Lovelace | 5 Jan 2026 | pending | $326.26
r2 #1002 | Edsger Knuth | 22 Jan 2026 | paid | $5,963.29
(17 more rows: look table)

$ plasma do click r2.Actions
click r2.Actions: ok
~ button "Actions for order 1002" (expanded)
+ menu "Order 1002": menuitem "Refund" | menuitem "Delete"

$ plasma check count row 20
pass: count row 20
```

<sub>The first answer is shortened here.</sub>

## Tell your agent

Paste this into Claude Code, Codex, Cursor or any agent that can run commands:

```text
Use the Plasma browser to open, test and debug my web app.
Repo: https://github.com/NOOB-3301/Plasma
If `plasma` isn't installed, install it as the README's "Install" section says.
Then read its skill and follow it: https://raw.githubusercontent.com/NOOB-3301/Plasma/main/skill/plasma/SKILL.md
```

The skill is [`skill/plasma/SKILL.md`](skill/plasma/SKILL.md). The installer also puts it where Claude Code finds it, so there you can
just say "use the plasma browser to test my app on localhost:3000". Agents that speak MCP can run `plasma mcp` instead.

## Numbers

Apple M5, 16 GB, 2 January 2027, the newest release of each. Medians; the method and the ranges are in
[`bench/results`](bench/results/mac-m5-five-browsers.md).

| | Plasma 0.3.0 | Chromium headless shell 161 | agent-browser 0.45.1 | Lightpanda 1.0.12 | Blood Browser 0.1.14 |
|---|---|---|---|---|---|
| On disk | **8.6 MB** | 220.5 MB | 417.6 MB | 94.0 MB | 26.3 MB |
| Start to first page | **4.5 ms** | 73.2 ms | 461 ms | 15.7 ms | 9.6 ms |
| Memory, 10 React pages | 88.1 MB | 464 MB | 782 MB | **53.5 MB** | 185 MB |
| Memory, [500 React pages](bench/results/mac-m5-500-tabs.md) (1 January, an earlier Plasma) | **3.3 GB** | 21.9 GB | 17.2 GB | not measured | 8.7 GB |
| First look at a page, in tokens | **247** | - | 2,643 | - | - |
| React, re-render of 1,000 rows | 12.7 ms | 4.2 ms | **3.5 ms** | 4.9 ms | 56.3 ms |

**[Browser test benchmarks](bench/conformance/README.md)**: Web Platform Tests, Interop 2026 and test262, beside Chrome, Firefox and Safari.

Chromium is about three times faster at heavy JavaScript. Plasma compiles hot functions to machine code on Apple silicon;
on Linux it interprets them.

## Install

On an Apple silicon Mac with macOS 15 or later:

```sh
curl -fLO https://github.com/NOOB-3301/Plasma/releases/latest/download/plasma-macos-arm64.zip
unzip plasma-macos-arm64.zip && sh plasma/install.sh
```

It needs no sudo. It puts the program in `~/.plasma/bin`, links it into `~/.local/bin` if that is on your PATH (otherwise it
prints the line to add), copies the skill to `~/.claude/skills/plasma`, and ends with a self-test.

### Build it yourself

This is the way on x86-64 Linux, which has no download yet. You need Blood 0.0.28:

```sh
curl -fsSL https://raw.githubusercontent.com/anomalyco/blood/v0.0.28/tools/install/install.sh -o blood.sh
sh blood.sh --version 0.0.28

git clone https://github.com/NOOB-3301/Plasma && cd Plasma
tools/build.sh macos        # or linux; writes dist/plasma-darwin-arm64 or dist/plasma-linux-x64
dist/plasma-darwin-arm64 selftest
```

Put the program on your PATH as `plasma`.

## Use it

| Command | |
|---|---|
| `plasma open <url>` | load a page and show it |
| `plasma look [target]` | show the page, or one part in full |
| `plasma do <action> <target>` | click, fill, press, select, drag ..., then show what changed |
| `plasma check <statement>` | test something: exit code 0 or 1 |
| `plasma log [console\|net\|errors]` | console, requests and errors |
| `plasma shot [target]` | write a PNG |
| `plasma scrape [url]` | the content of a page as Markdown, JSON, HTML or links |
| `plasma map <url>` | the addresses of a site |
| `plasma crawl <url>` | save every page of a site as Markdown |
| `plasma mock <method> <url> <status>` | answer requests yourself |
| `plasma help` | the rest |

- **Coding agents:** see [Tell your agent](#tell-your-agent).
- **e2e tests:** [`plasma-e2e`](npm/plasma-e2e/README.md) runs [e2e](https://github.com/e2e-inc/e2e) suites in Plasma unchanged.

### Read a site

```sh
plasma scrape https://doc.rust-lang.org/book/ch04-01-what-is-ownership.html
plasma crawl https://doc.rust-lang.org/book/ --include '/book/**' -o rust-book
```

`scrape` runs the page's scripts and leaves out navigation, footers and the like; `--format json` adds links, HTML and metadata,
and `--shot page.png` takes a picture of the whole page too.
`crawl` writes one Markdown file a page and follows links and sitemaps within one host, as robots.txt allows. Stop it whenever you
like: the same command goes on where it was. It stops at 1,000 pages unless `--limit` says otherwise, and ends with a list of what
failed; `crawl.jsonl` in the folder has a line for every page. Pages with heavy scripts took up to 700 MB in tests; the crawl
starts its browser afresh to give memory back. Sites that refuse automated browsers refuse Plasma too; `--user-agent` lets you
say who you are.
`node tools/check-crawl.mjs` tries it on a made-up site of 1,000 pages, with failures and a browser that gets killed.

### 500 real sites at once

```sh
node tools/real-sites.mjs
```

opens a window with 500 real public websites from the [512KB Club](https://512kb.club), all live in isolated tabs: scrolling,
pointing, marking headings, changing size and theme, following a link. It sends no forms. On an M5 with 16 GB all 500 were open after
about 40 s and took up to 6 GB; the script ends processes that grow too large, and stops if the computer runs short of memory.
It needs the program in `dist/` (see above) or `PLASMA_PATH`. `tools/wall.mjs` shows the tabs of any other command this way.

## What it can't do yet

- **Not there:** canvas, WebGL, video, audio, PDF, WebAssembly, service workers, a visible window. A page that
  needs one ends with `unsupported: <name>` and exit code 3, never with a false pass.
- **Embedded frames** work, but a script can't reach into a frame of its own site (`contentDocument`) yet, only send it messages.
- **Real sites:** some crash it, and some don't finish loading.
- **Memory:** a process doesn't give back all memory of the tabs it closed. A page that takes more than 1 GB is stopped with an
  error and the other tabs go on; `plasma set memory <MB>` or `PLASMA_MEMORY=<MB>` changes that. Fonts, styles and pictures
  don't count yet, so a process can take more.

## How it is made

[docs/design.md](docs/design.md) has the design and its rules, [AGENTS.md](AGENTS.md) how to work on it, and
[docs/next.md](docs/next.md) what comes next. Tests run with `blood test`.
