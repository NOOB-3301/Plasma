# Plasma

**A small headless browser for coding agents and e2e tests, written from scratch in [Blood](https://github.com/anomalyco/blood).**
Its own HTML, CSS, layout and JavaScript engine in one 8.4 MB program. No Chrome inside.

[![Plasma trailer](docs/media/trailer.webp)](https://github.com/NOOB-3301/Plasma/releases/download/trailer/Plasma-trailer.mp4)

<sub>[Get the trailer with sound](https://github.com/NOOB-3301/Plasma/releases/tag/trailer) (20 s, 1080p)</sub>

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
If `plasma` isn't installed, build it as the README's "Build it" section says and put it on my PATH.
Then read its skill and follow it: https://raw.githubusercontent.com/NOOB-3301/Plasma/main/skill/plasma/SKILL.md
```

The skill is [`skill/plasma/SKILL.md`](skill/plasma/SKILL.md). To keep it in Claude Code for good, run this in the checkout:

```sh
mkdir -p ~/.claude/skills && cp -R skill/plasma ~/.claude/skills/
```

Then just say "use the plasma browser to test my app on localhost:3000". Agents that speak MCP can run `plasma mcp` instead.

## Numbers

Apple M5, 16 GB. Medians; the method and the ranges are in [`bench/results`](bench/results/mac-m5-jit.md).

| | Plasma | Chromium headless shell | agent-browser |
|---|---|---|---|
| On disk | **8.4 MB** | 220.5 MB | 417.6 MB |
| Start to first page | **6.3 ms** | 81.4 ms | 519 ms |
| Memory, 10 React pages | **59.8 MB** | 458 MB | 768 MB |
| Memory, [500 React pages](bench/results/mac-m5-500-tabs.md) | **3.3 GB** | 21.9 GB | 17.2 GB |
| First look at a page, in tokens | **247** | - | 2,643 |
| React, re-render of 1,000 rows | 14.5 ms | 5.0 ms | **4.7 ms** |

Chromium is about three times faster at heavy JavaScript. Plasma compiles hot functions to machine code on Apple silicon;
on Linux it interprets them.

## Build it

Runs on Apple silicon Macs and x86-64 Linux. There is no download yet. You need Blood 0.0.28:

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
| `plasma mock <method> <url> <status>` | answer requests yourself |
| `plasma help` | the rest |

- **Coding agents:** see [Tell your agent](#tell-your-agent).
- **e2e tests:** [`plasma-e2e`](npm/plasma-e2e/README.md) runs [e2e](https://github.com/e2e-inc/e2e) suites in Plasma unchanged.

## What it can't do yet

- **Not there:** canvas, WebGL, video, audio, embedded frames, PDF, WebAssembly, service workers, a visible window. A page that
  needs one ends with `unsupported: <name>` and exit code 3, never with a false pass.
- **Real sites:** some crash it, and some don't finish loading.
- **Memory:** a process doesn't give back all memory of the tabs it closed, and there is no limit yet: one real site made it
  grow to 33 GB. Watch it when you open sites you don't know.

## How it is made

[docs/design.md](docs/design.md) has the design and its rules, [AGENTS.md](AGENTS.md) how to work on it, and
[docs/next.md](docs/next.md) what comes next. Tests run with `blood test`.
