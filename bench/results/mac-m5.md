# Benchmark, 2027-01-01, commit 576a20b

Apple M5, 10 cores, 17179.9 MB memory, darwin 25.4.0 arm64, Node v24.22.3. Load average before 2.8, after 4.0. Median of 10 runs (3 for memory and suites), then the lowest and highest.

|  | Chromium headless shell, Playwright, Google Chrome for Testing 161.0.8219.4 | Plasma, plasma 0.1.0 | agent-browser, agent-browser 0.45.1 | Blood Browser, blood-browser 0.1.14 |
|---|---|---|---|---|
| On disk | 220.5 MB | 8.1 MB | 417.6 MB | 26.3 MB |
| Start to first page | 77.9 ms (77.4 ms to 174 ms) | 6.7 ms (6.3 ms to 22.1 ms) | 534 ms (513 ms to 1324 ms) | 10.5 ms (9.8 ms to 44.6 ms) |
| Memory, 1 page | 71.6 MB (71.6 MB to 72.7 MB) | 12.6 MB (12.6 MB to 12.6 MB) | 434.9 MB (405.7 MB to 435.3 MB) | 17.7 MB (17.7 MB to 17.7 MB) |
| Memory, 10 pages | 458.3 MB (456.2 MB to 461.4 MB) | 59.8 MB (59.8 MB to 59.8 MB) | 766.7 MB (753.0 MB to 785.7 MB) | 130.0 MB (128.9 MB to 131.1 MB) |
| Empty page | 21.7 ms (20.9 ms to 22.4 ms) | 0.78 ms (0.75 ms to 0.84 ms) | 32.1 ms (26.7 ms to 40.4 ms) | 3.2 ms (3.1 ms to 4.1 ms) |
| Load article | 4.2 ms (3.3 ms to 31.3 ms) | 2.9 ms (2.7 ms to 3.2 ms) | 14.9 ms (13.4 ms to 20.2 ms) | 0.76 ms (0.73 ms to 1.00 ms) |
| Load tables | 3.6 ms (3.1 ms to 5.4 ms) | 3.0 ms (2.7 ms to 3.3 ms) | 15.1 ms (12.9 ms to 17.0 ms) | 0.74 ms (0.70 ms to 1.0 ms) |
| Load dashboard | 3.4 ms (3.1 ms to 4.1 ms) | 2.8 ms (2.6 ms to 3.0 ms) | 13.3 ms (12.0 ms to 16.7 ms) | 0.73 ms (0.69 ms to 0.88 ms) |
| Load shop orders | 5.8 ms (5.4 ms to 9.9 ms) | 12.0 ms (11.7 ms to 12.3 ms) | 19.8 ms (18.6 ms to 26.4 ms) | 10.6 ms (10.2 ms to 14.3 ms) |
| Load shop products | 5.8 ms (5.3 ms to 6.2 ms) | 11.0 ms (10.8 ms to 11.4 ms) | 18.9 ms (17.3 ms to 21.1 ms) | 10.4 ms (10.2 ms to 10.9 ms) |
| Load article, connection open | 4.2 ms (3.3 ms to 31.3 ms) | 0.73 ms (0.64 ms to 0.80 ms) | - | 0.76 ms (0.73 ms to 1.00 ms) |
| Load tables, connection open | 3.6 ms (3.1 ms to 5.4 ms) | 0.66 ms (0.63 ms to 0.86 ms) | - | 0.74 ms (0.70 ms to 1.0 ms) |
| Load dashboard, connection open | 3.4 ms (3.1 ms to 4.1 ms) | 0.67 ms (0.66 ms to 0.71 ms) | - | 0.73 ms (0.69 ms to 0.88 ms) |
| Load shop orders, connection open | 5.8 ms (5.4 ms to 9.9 ms) | 8.9 ms (8.5 ms to 9.3 ms) | - | 10.6 ms (10.2 ms to 14.3 ms) |
| Load shop products, connection open | 5.8 ms (5.3 ms to 6.2 ms) | 8.5 ms (8.4 ms to 10.2 ms) | - | 10.4 ms (10.2 ms to 10.9 ms) |
| Until shop orders are shown | 33.9 ms (26.2 ms to 41.1 ms) | 11.4 ms (11.0 ms to 12.0 ms) | 27.7 ms (25.0 ms to 38.8 ms) | 37.8 ms (36.0 ms to 58.3 ms) |
| Until shop products are shown | 33.2 ms (32.0 ms to 35.6 ms) | 10.5 ms (10.1 ms to 10.7 ms) | 24.8 ms (24.3 ms to 25.8 ms) | 38.6 ms (37.2 ms to 39.2 ms) |
| React, first 30 rows | 3.4 ms (3.3 ms to 3.6 ms) | 1.8 ms (1.7 ms to 1.9 ms) | 1.3 ms (1.2 ms to 9.7 ms) | 3.9 ms (3.8 ms to 4.1 ms) |
| React, first 1,000 rows | 11.6 ms (11.1 ms to 14.8 ms) | 38.1 ms (35.3 ms to 39.6 ms) | 11.4 ms (10.0 ms to 15.9 ms) | 81.8 ms (74.4 ms to 87.3 ms) |
| React, re-render of 1,000 rows | 4.8 ms (4.6 ms to 5.3 ms) | 34.2 ms (32.3 ms to 34.6 ms) | 4.9 ms (4.5 ms to 6.1 ms) | 65.3 ms (65.2 ms to 68.6 ms) |

| Shop e2e suite | 1 worker | 2 workers | 4 workers | Tests |
|---|---|---|---|---|
| chromium | 6822 ms (6756 ms to 7300 ms) | 4227 ms (4195 ms to 4298 ms) | 3035 ms (3023 ms to 3118 ms) | 27 passed (27) |
| chromium-dev | 9036 ms (8924 ms to 9115 ms) | 6648 ms (6567 ms to 6951 ms) | 5969 ms (5926 ms to 6151 ms) | 27 passed (27) |
| plasma | 4721 ms (4693 ms to 4738 ms) | 2972 ms (2944 ms to 3388 ms) | 2252 ms (2246 ms to 2378 ms) | 27 passed (27) |
| plasma-dev | 6428 ms (6424 ms to 6466 ms) | 3954 ms (3942 ms to 4378 ms) | 3176 ms (3041 ms to 3219 ms) | 27 passed (27) |

## Plasma against its targets

| | Target, under | Median | |
|---|---|---|---|
| Program | 10.0 MB | 8.1 MB | met |
| Start to first page | 10.0 ms | 6.7 ms | met |
| Empty page | 1.0 ms | 0.78 ms | met |
| 10 pages (shop orders) | 60.0 MB | 59.8 MB | met |
| React, first 30 rows | 5.9 ms | 1.8 ms | met |
| React, re-render of 1,000 rows | 50.0 ms | 34.2 ms | met |

## Tokens

Counted with the o200k tokenizer (Claude's own isn't public; the proportions carry over, the counts not exactly).

- Orders page, first look: 247; with nothing left out: 679.
- Open, refund an order, check it, commands included: 391 (273 + 100 + 18).
- Playwright's ARIA snapshot of the same page: 3146 tokens in the mode made for agents, 2518 tokens in the plain one. Its own page script, run under jsdom rather than in Chromium.

- agent-browser on the same task: first look (`snapshot -i`, controls only) 2643; whole page (`snapshot`) 3002; open, refund and see it done 8414 (52 + 2648 + 9 + 2676 + 9 + 3020).

Plasma's load times hold the start of a `plasma` command; "connection open" is without it, through `plasma mcp`, as the browsers driven by Playwright always are. It answers when the page is at rest, with its data, not at the `load` event, which on the shop's pages comes before any order is there. "Until ... are shown" waits for the data in every browser.

- Lightpanda: slot, not measured
