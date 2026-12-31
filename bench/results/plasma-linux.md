# Benchmark, 2026-12-31, commit 62dd0d7

Intel(R) Xeon(R) Processor @ 2.60GHz, 4 cores, 16868.6 MB memory, linux 6.18.44-fc-v5796 x64, Node v22.24.0. Load average before 3.7, after 3.0. Median of 10 runs (3 for memory and suites), then the lowest and highest.

|  | Plasma, plasma 0.1.0 |
|---|---|
| On disk | 9.7 MB |
| Start to first page | 11.9 ms (11.2 ms to 17.2 ms) |
| Memory, 1 page | 22.7 MB (22.6 MB to 22.7 MB) |
| Memory, 10 pages | 130.9 MB (130.9 MB to 131.3 MB) |
| Empty page | 1.2 ms (1.1 ms to 1.2 ms) |
| Load article | 8.0 ms (7.6 ms to 8.6 ms) |
| Load tables | 8.2 ms (7.2 ms to 14.4 ms) |
| Load dashboard | 7.5 ms (7.3 ms to 7.8 ms) |
| Load shop orders | 286 ms (285 ms to 287 ms) |
| Load shop products | 283 ms (282 ms to 285 ms) |
| React, first 30 rows | 4.9 ms (4.8 ms to 5.0 ms) |
| React, first 1,000 rows | 113 ms (112 ms to 115 ms) |
| React, re-render of 1,000 rows | 90.8 ms (90.1 ms to 90.9 ms) |

## Plasma against its targets

| | Target, under | Median | |
|---|---|---|---|
| Program | 10.0 MB | 9.7 MB | met |
| Start to first page | 10.0 ms | 11.9 ms | **missed** |
| Empty page | 1.0 ms | 1.2 ms | **missed** |
| 10 pages (shop orders) | 60.0 MB | 130.9 MB | **missed** |
| React, first 30 rows | 5.9 ms | 4.9 ms | met |
| React, re-render of 1,000 rows | 50.0 ms | 90.8 ms | **missed** |

## Tokens

Counted with the o200k tokenizer (Claude's own isn't public; the proportions carry over, the counts not exactly).

- Orders page, first look: 247; with nothing left out: 679.
- Open, refund an order, check it, commands included: 391 (273 + 100 + 18).
- Playwright's ARIA snapshot of the same page: 3146 tokens in the mode made for agents, 2518 tokens in the plain one. Its own page script, run under jsdom rather than in Chromium.

Plasma's load times hold the start of a `plasma` command, and it waits until the page is at rest, not for the `load` event: the shop's pages have a 250 ms timer (a debounced search box) that it waits for.

