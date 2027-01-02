# Benchmark, 2027-01-02, commit 130c43d

Apple M5, 10 cores, 17179.9 MB memory, darwin 25.4.0 arm64, Node v24.22.3. Load average before 1.5, after 3.9. Median of 10 runs (3 for memory and suites), then the lowest and highest.

|  | Chromium headless shell, Playwright, Google Chrome for Testing 161.0.8219.4 | Plasma, plasma 0.2.0 | Blood Browser, blood-browser 0.1.14 | Lightpanda, 1.0.12 |
|---|---|---|---|---|
| On disk | 220.5 MB | 8.5 MB | 26.3 MB | 94.0 MB |
| Start to first page | 73.9 ms (72.0 ms to 224 ms) | 4.7 ms (4.5 ms to 17.6 ms) | 11.1 ms (10.1 ms to 56.6 ms) | 16.1 ms (15.5 ms to 50.5 ms) |
| Memory, 1 page | 73.9 MB (72.8 MB to 74.9 MB) | 23.1 MB (23.1 MB to 23.1 MB) | 23.8 MB (23.7 MB to 23.8 MB) | 23.1 MB (23.1 MB to 24.1 MB) |
| Memory, 10 pages | 461.5 MB (458.4 MB to 466.8 MB) | 88.1 MB (88.1 MB to 88.1 MB) | 184.5 MB (184.3 MB to 185.5 MB) | 53.5 MB (53.5 MB to 53.5 MB) |
| Empty page | 21.8 ms (20.3 ms to 25.3 ms) | 0.58 ms (0.56 ms to 0.68 ms) | 3.3 ms (2.9 ms to 3.9 ms) | 1.3 ms (1.2 ms to 1.4 ms) |
| Load article | 4.4 ms (3.5 ms to 23.0 ms) | 2.1 ms (1.9 ms to 2.2 ms) | 0.81 ms (0.72 ms to 1.2 ms) | 1.6 ms (1.5 ms to 1.8 ms) |
| Load tables | 3.1 ms (2.9 ms to 7.4 ms) | 2.1 ms (2.0 ms to 2.2 ms) | 0.70 ms (0.67 ms to 0.81 ms) | 1.6 ms (1.5 ms to 1.7 ms) |
| Load dashboard | 3.4 ms (2.9 ms to 5.9 ms) | 2.1 ms (2.0 ms to 2.3 ms) | 0.68 ms (0.62 ms to 1.0 ms) | 1.6 ms (1.5 ms to 1.7 ms) |
| Load shop orders | 5.8 ms (5.0 ms to 11.6 ms) | 8.6 ms (8.3 ms to 9.0 ms) | 10.0 ms (9.5 ms to 11.0 ms) | 23.0 ms (22.7 ms to 28.6 ms) |
| Load shop products | 5.2 ms (4.9 ms to 8.3 ms) | 8.4 ms (8.3 ms to 8.5 ms) | 9.6 ms (9.3 ms to 12.7 ms) | 22.8 ms (22.6 ms to 23.6 ms) |
| Load article, connection open | 4.4 ms (3.5 ms to 23.0 ms) | 0.56 ms (0.51 ms to 0.70 ms) | 0.81 ms (0.72 ms to 1.2 ms) | 1.6 ms (1.5 ms to 1.8 ms) |
| Load tables, connection open | 3.1 ms (2.9 ms to 7.4 ms) | 0.51 ms (0.48 ms to 0.58 ms) | 0.70 ms (0.67 ms to 0.81 ms) | 1.6 ms (1.5 ms to 1.7 ms) |
| Load dashboard, connection open | 3.4 ms (2.9 ms to 5.9 ms) | 0.52 ms (0.50 ms to 0.56 ms) | 0.68 ms (0.62 ms to 1.0 ms) | 1.6 ms (1.5 ms to 1.7 ms) |
| Load shop orders, connection open | 5.8 ms (5.0 ms to 11.6 ms) | 6.6 ms (6.4 ms to 7.1 ms) | 10.0 ms (9.5 ms to 11.0 ms) | 23.0 ms (22.7 ms to 28.6 ms) |
| Load shop products, connection open | 5.2 ms (4.9 ms to 8.3 ms) | 6.5 ms (6.4 ms to 8.5 ms) | 9.6 ms (9.3 ms to 12.7 ms) | 22.8 ms (22.6 ms to 23.6 ms) |
| Until shop orders are shown | 33.4 ms (27.4 ms to 34.6 ms) | 8.6 ms (8.4 ms to 9.3 ms) | 34.5 ms (33.3 ms to 53.3 ms) | 49.2 ms (48.5 ms to 59.4 ms) |
| Until shop products are shown | 33.9 ms (31.8 ms to 36.0 ms) | 8.4 ms (8.2 ms to 8.6 ms) | 36.6 ms (35.2 ms to 37.8 ms) | 48.6 ms (47.8 ms to 50.2 ms) |
| React, first 30 rows | 3.2 ms (3.1 ms to 3.3 ms) | 1.5 ms (1.4 ms to 1.5 ms) | 3.2 ms (3.1 ms to 3.5 ms) | 3.3 ms (3.3 ms to 3.4 ms) |
| React, first 1,000 rows | 11.1 ms (10.8 ms to 12.0 ms) | 23.0 ms (22.9 ms to 24.2 ms) | 70.3 ms (70.0 ms to 70.6 ms) | 17.6 ms (16.0 ms to 20.8 ms) |
| React, re-render of 1,000 rows | 4.2 ms (4.0 ms to 4.2 ms) | 12.5 ms (12.5 ms to 12.7 ms) | 57.4 ms (56.4 ms to 58.6 ms) | 5.0 ms (4.9 ms to 5.5 ms) |

| Shop e2e suite | 4 workers | Tests |
|---|---|---|
| chromium | 2766 ms (2740 ms to 3362 ms) | 27 passed (27) |
| chromium-dev | 3920 ms (3896 ms to 4094 ms) | 27 passed (27) |
| plasma | 2268 ms (2249 ms to 2364 ms) | 27 passed (27) |
| plasma-dev | 2992 ms (2943 ms to 3098 ms) | 27 passed (27) |

## Plasma against its targets

| | Target, under | Median | |
|---|---|---|---|
| Program | 10.0 MB | 8.5 MB | met |
| Start to first page | 10.0 ms | 4.7 ms | met |
| Empty page | 1.0 ms | 0.58 ms | met |
| 10 pages (shop orders) | 60.0 MB | 88.1 MB | **missed** |
| React, first 30 rows | 5.9 ms | 1.5 ms | met |
| React, re-render of 1,000 rows | 50.0 ms | 12.5 ms | met |

## Tokens

Counted with the o200k tokenizer (Claude's own isn't public; the proportions carry over, the counts not exactly).

- Orders page, first look: 247; with nothing left out: 679.
- Open, refund an order, check it, commands included: 391 (273 + 100 + 18).
- Playwright's ARIA snapshot of the same page: 3146 tokens in the mode made for agents, 2518 tokens in the plain one. Its own page script, run under jsdom rather than in Chromium.

Plasma's load times hold the start of a `plasma` command; "connection open" is without it, through `plasma mcp`, as the browsers driven by Playwright always are. It answers when the page is at rest, with its data, not at the `load` event, which on the shop's pages comes before any order is there. "Until ... are shown" waits for the data in every browser.

