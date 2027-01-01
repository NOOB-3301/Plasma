# Benchmark, 2027-01-01, commit 4b8199c

Apple M5, 10 cores, 17179.9 MB memory, darwin 25.4.0 arm64, Node v24.22.3. Load average before 2.8, after 3.5. Median of 10 runs (3 for memory and suites), then the lowest and highest.

|  | Chromium headless shell, Playwright, Google Chrome for Testing 161.0.8219.4 | Plasma, plasma 0.1.0 | agent-browser, agent-browser 0.45.1 | Blood Browser, blood-browser 0.1.14 |
|---|---|---|---|---|
| On disk | 220.5 MB | 8.4 MB | 417.6 MB | 26.3 MB |
| Start to first page | 81.4 ms (78.4 ms to 241 ms) | 6.3 ms (5.9 ms to 22.4 ms) | 519 ms (512 ms to 1512 ms) | 10.2 ms (9.8 ms to 51.6 ms) |
| Memory, 1 page | 72.7 MB (71.6 MB to 72.8 MB) | 12.6 MB (11.5 MB to 12.6 MB) | 430.4 MB (427.4 MB to 431.8 MB) | 17.7 MB (17.7 MB to 17.7 MB) |
| Memory, 10 pages | 458.2 MB (454.0 MB to 463.4 MB) | 59.8 MB (59.8 MB to 59.8 MB) | 767.7 MB (742.7 MB to 773.0 MB) | 131.1 MB (131.0 MB to 132.1 MB) |
| Empty page | 29.3 ms (23.8 ms to 43.7 ms) | 0.73 ms (0.73 ms to 0.76 ms) | 33.2 ms (25.5 ms to 56.0 ms) | 3.2 ms (2.9 ms to 4.0 ms) |
| Load article | 5.0 ms (3.8 ms to 38.0 ms) | 2.7 ms (2.5 ms to 3.2 ms) | 13.9 ms (12.5 ms to 18.9 ms) | 0.78 ms (0.68 ms to 1.0 ms) |
| Load tables | 3.7 ms (3.1 ms to 6.5 ms) | 2.6 ms (2.5 ms to 3.1 ms) | 12.8 ms (11.7 ms to 16.8 ms) | 0.72 ms (0.69 ms to 0.98 ms) |
| Load dashboard | 4.0 ms (3.2 ms to 4.3 ms) | 2.7 ms (2.4 ms to 3.1 ms) | 13.4 ms (11.8 ms to 19.8 ms) | 0.71 ms (0.67 ms to 0.85 ms) |
| Load shop orders | 6.3 ms (5.2 ms to 10.9 ms) | 11.0 ms (10.8 ms to 11.7 ms) | 19.2 ms (17.2 ms to 28.1 ms) | 10.6 ms (10.2 ms to 13.3 ms) |
| Load shop products | 5.9 ms (5.4 ms to 7.1 ms) | 10.6 ms (10.3 ms to 11.2 ms) | 18.4 ms (17.5 ms to 22.1 ms) | 10.0 ms (9.5 ms to 12.0 ms) |
| Load article, connection open | 5.0 ms (3.8 ms to 38.0 ms) | 0.67 ms (0.58 ms to 0.84 ms) | - | 0.78 ms (0.68 ms to 1.0 ms) |
| Load tables, connection open | 3.7 ms (3.1 ms to 6.5 ms) | 0.58 ms (0.56 ms to 0.73 ms) | - | 0.72 ms (0.69 ms to 0.98 ms) |
| Load dashboard, connection open | 4.0 ms (3.2 ms to 4.3 ms) | 0.62 ms (0.58 ms to 0.68 ms) | - | 0.71 ms (0.67 ms to 0.85 ms) |
| Load shop orders, connection open | 6.3 ms (5.2 ms to 10.9 ms) | 8.5 ms (8.3 ms to 9.0 ms) | - | 10.6 ms (10.2 ms to 13.3 ms) |
| Load shop products, connection open | 5.9 ms (5.4 ms to 7.1 ms) | 8.2 ms (8.1 ms to 8.5 ms) | - | 10.0 ms (9.5 ms to 12.0 ms) |
| Until shop orders are shown | 33.1 ms (26.4 ms to 35.3 ms) | 10.8 ms (10.5 ms to 11.9 ms) | 25.7 ms (23.0 ms to 33.5 ms) | 36.3 ms (35.2 ms to 56.0 ms) |
| Until shop products are shown | 33.2 ms (32.1 ms to 45.0 ms) | 10.5 ms (10.1 ms to 11.3 ms) | 24.1 ms (22.5 ms to 27.7 ms) | 37.1 ms (36.1 ms to 39.9 ms) |
| React, first 30 rows | 3.6 ms (3.4 ms to 3.8 ms) | 1.7 ms (1.6 ms to 1.8 ms) | 1.3 ms (1.1 ms to 8.7 ms) | 3.4 ms (3.3 ms to 3.6 ms) |
| React, first 1,000 rows | 12.1 ms (11.6 ms to 16.3 ms) | 26.6 ms (26.2 ms to 27.0 ms) | 10.2 ms (9.7 ms to 13.7 ms) | 73.6 ms (71.3 ms to 77.8 ms) |
| React, re-render of 1,000 rows | 5.0 ms (4.9 ms to 5.7 ms) | 14.5 ms (14.3 ms to 14.9 ms) | 4.7 ms (4.2 ms to 5.0 ms) | 61.7 ms (60.9 ms to 62.9 ms) |

| Shop e2e suite | 1 worker | 4 workers | Tests |
|---|---|---|---|
| chromium | 6788 ms (6779 ms to 7508 ms) | 3000 ms (2941 ms to 3069 ms) | 27 passed (27) |
| chromium-dev | 9090 ms (9086 ms to 9381 ms) | 5507 ms (5438 ms to 5560 ms) | 27 passed (27) |
| plasma | 4723 ms (4709 ms to 4817 ms) | 2272 ms (2261 ms to 2380 ms) | 27 passed (27) |
| plasma-dev | 6512 ms (6484 ms to 6528 ms) | 3098 ms (3046 ms to 3164 ms) | 27 passed (27) |

## Plasma against its targets

| | Target, under | Median | |
|---|---|---|---|
| Program | 10.0 MB | 8.4 MB | met |
| Start to first page | 10.0 ms | 6.3 ms | met |
| Empty page | 1.0 ms | 0.73 ms | met |
| 10 pages (shop orders) | 60.0 MB | 59.8 MB | met |
| React, first 30 rows | 5.9 ms | 1.7 ms | met |
| React, re-render of 1,000 rows | 50.0 ms | 14.5 ms | met |

## Tokens

Counted with the o200k tokenizer (Claude's own isn't public; the proportions carry over, the counts not exactly).

- Orders page, first look: 247; with nothing left out: 679.
- Open, refund an order, check it, commands included: 391 (273 + 100 + 18).
- Playwright's ARIA snapshot of the same page: 3146 tokens in the mode made for agents, 2518 tokens in the plain one. Its own page script, run under jsdom rather than in Chromium.

- agent-browser on the same task: first look (`snapshot -i`, controls only) 2643; whole page (`snapshot`) 3002; open, refund and see it done 8414 (52 + 2648 + 9 + 2676 + 9 + 3020).

Plasma's load times hold the start of a `plasma` command; "connection open" is without it, through `plasma mcp`, as the browsers driven by Playwright always are. It answers when the page is at rest, with its data, not at the `load` event, which on the shop's pages comes before any order is there. "Until ... are shown" waits for the data in every browser.

- Lightpanda: slot, not measured
