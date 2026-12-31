# Benchmark, 2026-12-31, commit dec8975

Apple M5, 10 cores, 17179.9 MB memory, darwin 25.4.0 arm64, Node v24.22.3. Load average before 4.2, after 3.7. Median of 10 runs (3 for memory and suites), then the lowest and highest.

|  | Chromium headless shell, Playwright, Google Chrome for Testing 161.0.8219.4 | Plasma, plasma 0.1.0 | agent-browser, agent-browser 0.45.1 | Blood Browser, blood-browser 0.1.14 |
|---|---|---|---|---|
| On disk | 220.5 MB | 8.1 MB | 417.6 MB | 26.3 MB |
| Start to first page | 83.3 ms (78.2 ms to 200 ms) | 5.2 ms (5.1 ms to 17.6 ms) | 534 ms (506 ms to 1153 ms) | 10.5 ms (10.1 ms to 45.0 ms) |
| Memory, 1 page | 72.6 MB (71.6 MB to 72.7 MB) | 11.5 MB (11.5 MB to 11.5 MB) | 411.4 MB (386.9 MB to 425.7 MB) | 17.7 MB (17.6 MB to 17.7 MB) |
| Memory, 10 pages | 470.8 MB (455.1 MB to 472.9 MB) | 76.5 MB (59.8 MB to 76.5 MB) | 762.8 MB (758.4 MB to 776.4 MB) | 131.1 MB (130.0 MB to 131.1 MB) |
| Empty page | 25.6 ms (23.9 ms to 29.6 ms) | 1.1 ms (0.9 ms to 1.8 ms) | 26.7 ms (23.1 ms to 30.5 ms) | 3.6 ms (3.0 ms to 6.8 ms) |
| Load article | 5.0 ms (3.9 ms to 25.4 ms) | 2.6 ms (2.5 ms to 3.2 ms) | 11.8 ms (10.5 ms to 13.2 ms) | 0.7 ms (0.7 ms to 1.1 ms) |
| Load tables | 3.7 ms (3.3 ms to 4.5 ms) | 2.6 ms (2.3 ms to 3.1 ms) | 11.3 ms (10.6 ms to 13.5 ms) | 0.7 ms (0.7 ms to 0.8 ms) |
| Load dashboard | 3.9 ms (3.2 ms to 5.3 ms) | 2.5 ms (2.3 ms to 2.9 ms) | 11.2 ms (10.5 ms to 15.9 ms) | 0.7 ms (0.7 ms to 0.9 ms) |
| Load shop orders | 7.7 ms (5.6 ms to 12.2 ms) | 284 ms (275 ms to 290 ms) | 16.7 ms (16.1 ms to 29.5 ms) | 10.6 ms (10.1 ms to 17.4 ms) |
| Load shop products | 6.0 ms (5.4 ms to 7.5 ms) | 284 ms (282 ms to 288 ms) | 16.2 ms (14.2 ms to 19.7 ms) | 10.2 ms (9.6 ms to 10.4 ms) |
| React, first 30 rows | 3.4 ms (3.4 ms to 3.7 ms) | 1.5 ms (1.5 ms to 1.7 ms) | 1.2 ms (1.1 ms to 5.2 ms) | 3.6 ms (3.3 ms to 3.6 ms) |
| React, first 1,000 rows | 11.7 ms (11.3 ms to 13.8 ms) | 32.1 ms (31.9 ms to 33.6 ms) | 9.3 ms (8.5 ms to 11.3 ms) | 75.4 ms (71.8 ms to 76.8 ms) |
| React, re-render of 1,000 rows | 4.7 ms (4.5 ms to 5.2 ms) | 27.4 ms (27.4 ms to 28.8 ms) | 4.0 ms (3.9 ms to 4.7 ms) | 59.9 ms (59.4 ms to 61.9 ms) |

## Plasma against its targets

| | Target, under | Median | |
|---|---|---|---|
| Program | 10.0 MB | 8.1 MB | met |
| Start to first page | 10.0 ms | 5.2 ms | met |
| Empty page | 1.0 ms | 1.1 ms | **missed** |
| 10 pages (shop orders) | 60.0 MB | 76.5 MB | **missed** |
| React, first 30 rows | 5.9 ms | 1.5 ms | met |
| React, re-render of 1,000 rows | 50.0 ms | 27.4 ms | met |

## Tokens

Counted with the o200k tokenizer (Claude's own isn't public; the proportions carry over, the counts not exactly).

- Orders page, first look: 247; with nothing left out: 679.
- Open, refund an order, check it, commands included: 391 (273 + 100 + 18).
- Playwright's ARIA snapshot of the same page: 3146 tokens in the mode made for agents, 2518 tokens in the plain one. Its own page script, run under jsdom rather than in Chromium.

- agent-browser on the same task: first look (`snapshot -i`, controls only) 2643; whole page (`snapshot`) 3002; open, refund and see it done 8414 (52 + 2648 + 9 + 2676 + 9 + 3020).

Plasma's load times hold the start of a `plasma` command, and it waits until the page is at rest, not for the `load` event: the shop's pages have a 250 ms timer (a debounced search box) that it waits for.

- Lightpanda: slot, not measured
