# Benchmark, 2026-12-31, commit bf4c3ff

Intel(R) Xeon(R) Processor @ 2.60GHz, 4 cores, 16868.6 MB memory, linux 6.18.44-fc-v5796 x64, Node v22.24.0. Load average before 1.2, after 0.7. Median of 10 runs (3 for memory and suites), then the lowest and highest.

|  | Plasma, plasma 0.1.0 |
|---|---|
| On disk | 9.7 MB |
| Start to first page | 11.6 ms (10.5 ms to 16.5 ms) |
| Memory, 1 page | 18.5 MB (18.5 MB to 18.6 MB) |
| Memory, 10 pages | 127.0 MB (126.6 MB to 127.1 MB) |
| Empty page | 1.2 ms (1.1 ms to 1.3 ms) |
| Load article | 7.6 ms (7.0 ms to 8.4 ms) |
| Load tables | 7.9 ms (7.5 ms to 8.2 ms) |
| Load dashboard | 8.1 ms (7.5 ms to 8.8 ms) |
| Load shop orders | 287 ms (286 ms to 294 ms) |
| Load shop products | 284 ms (283 ms to 286 ms) |
| React, first 30 rows | 5.0 ms (4.8 ms to 5.1 ms) |
| React, first 1,000 rows | 113 ms (113 ms to 115 ms) |
| React, re-render of 1,000 rows | 91.8 ms (90.6 ms to 92.6 ms) |

## Plasma against its targets

| | Target, under | Median | |
|---|---|---|---|
| Program | 10.0 MB | 9.7 MB | met |
| Start to first page | 10.0 ms | 11.6 ms | **missed** |
| Empty page | 1.0 ms | 1.2 ms | **missed** |
| 10 pages (shop orders) | 60.0 MB | 127.0 MB | **missed** |
| React, first 30 rows | 5.9 ms | 5.0 ms | met |
| React, re-render of 1,000 rows | 50.0 ms | 91.8 ms | **missed** |

## Tokens

Counted with the o200k tokenizer (Claude's own isn't public; the proportions carry over, the counts not exactly).

- Orders page, first look: 247; with nothing left out: 679.
- Open, refund an order, check it, commands included: 391 (273 + 100 + 18).
- Playwright's ARIA snapshot of the same page: 3146 tokens in the mode made for agents, 2518 tokens in the plain one. Its own page script, run under jsdom rather than in Chromium.

Plasma's load times hold the start of a `plasma` command, and it waits until the page is at rest, not for the `load` event: the shop's pages have a 250 ms timer (a debounced search box) that it waits for.

