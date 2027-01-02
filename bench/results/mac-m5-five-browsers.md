# Benchmark, 2027-01-02, commit e9c5c4a

Apple M5, 10 cores, 17179.9 MB memory, darwin 25.4.0 arm64, Node v24.22.3. Load average before 1.5, after 3.1. Median of 10 runs (3 for memory and suites), then the lowest and highest.

|  | Chromium headless shell, Playwright, Google Chrome for Testing 161.0.8219.4 | Plasma, plasma 0.3.0 | agent-browser, agent-browser 0.45.1 | Blood Browser, blood-browser 0.1.14 | Lightpanda, 1.0.12 |
|---|---|---|---|---|---|
| On disk | 220.5 MB | 8.6 MB | 417.6 MB | 26.3 MB | 94.0 MB |
| Start to first page | 73.2 ms (71.5 ms to 184 ms) | 4.5 ms (4.3 ms to 18.9 ms) | 461 ms (451 ms to 1137 ms) | 9.6 ms (9.1 ms to 42.0 ms) | 15.7 ms (15.2 ms to 48.8 ms) |
| Memory, 1 page | 78.0 MB (72.8 MB to 78.1 MB) | 23.1 MB (23.1 MB to 24.1 MB) | 446.4 MB (412.2 MB to 451.3 MB) | 23.7 MB (23.7 MB to 23.8 MB) | 24.1 MB (23.1 MB to 24.1 MB) |
| Memory, 10 pages | 463.6 MB (462.6 MB to 468.8 MB) | 88.1 MB (88.1 MB to 88.1 MB) | 782.3 MB (782.2 MB to 812.9 MB) | 185.4 MB (184.5 MB to 186.5 MB) | 53.5 MB (53.5 MB to 53.5 MB) |
| Empty page | 21.2 ms (20.1 ms to 23.5 ms) | 0.57 ms (0.56 ms to 0.58 ms) | 25.1 ms (20.8 ms to 47.0 ms) | 3.1 ms (2.8 ms to 3.9 ms) | 1.3 ms (1.2 ms to 1.4 ms) |
| Load article | 3.7 ms (3.2 ms to 24.3 ms) | 2.0 ms (1.8 ms to 2.3 ms) | 10.6 ms (9.5 ms to 21.2 ms) | 0.73 ms (0.66 ms to 0.91 ms) | 1.6 ms (1.4 ms to 1.8 ms) |
| Load tables | 3.2 ms (3.0 ms to 4.2 ms) | 2.0 ms (1.9 ms to 2.1 ms) | 10.5 ms (9.6 ms to 15.8 ms) | 0.65 ms (0.62 ms to 0.90 ms) | 1.6 ms (1.4 ms to 1.7 ms) |
| Load dashboard | 3.2 ms (2.9 ms to 3.6 ms) | 2.0 ms (1.9 ms to 2.0 ms) | 10.5 ms (10.1 ms to 14.4 ms) | 0.72 ms (0.63 ms to 0.78 ms) | 1.7 ms (1.6 ms to 1.8 ms) |
| Load shop orders | 6.0 ms (5.2 ms to 10.6 ms) | 8.4 ms (8.1 ms to 9.0 ms) | 15.1 ms (14.4 ms to 25.0 ms) | 9.3 ms (9.0 ms to 14.4 ms) | 22.9 ms (22.6 ms to 29.7 ms) |
| Load shop products | 5.7 ms (5.0 ms to 11.1 ms) | 8.2 ms (8.0 ms to 8.6 ms) | 14.5 ms (12.6 ms to 17.1 ms) | 8.8 ms (8.6 ms to 9.0 ms) | 22.8 ms (22.5 ms to 23.3 ms) |
| Load article, connection open | 3.7 ms (3.2 ms to 24.3 ms) | 0.52 ms (0.46 ms to 0.70 ms) | - | 0.73 ms (0.66 ms to 0.91 ms) | 1.6 ms (1.4 ms to 1.8 ms) |
| Load tables, connection open | 3.2 ms (3.0 ms to 4.2 ms) | 0.45 ms (0.43 ms to 0.50 ms) | - | 0.65 ms (0.62 ms to 0.90 ms) | 1.6 ms (1.4 ms to 1.7 ms) |
| Load dashboard, connection open | 3.2 ms (2.9 ms to 3.6 ms) | 0.47 ms (0.46 ms to 0.55 ms) | - | 0.72 ms (0.63 ms to 0.78 ms) | 1.7 ms (1.6 ms to 1.8 ms) |
| Load shop orders, connection open | 6.0 ms (5.2 ms to 10.6 ms) | 6.7 ms (6.4 ms to 7.2 ms) | - | 9.3 ms (9.0 ms to 14.4 ms) | 22.9 ms (22.6 ms to 29.7 ms) |
| Load shop products, connection open | 5.7 ms (5.0 ms to 11.1 ms) | 6.4 ms (6.1 ms to 6.9 ms) | - | 8.8 ms (8.6 ms to 9.0 ms) | 22.8 ms (22.5 ms to 23.3 ms) |
| Until shop orders are shown | 32.1 ms (19.7 ms to 36.9 ms) | 8.5 ms (8.2 ms to 9.3 ms) | 20.4 ms (18.4 ms to 25.9 ms) | 34.8 ms (34.3 ms to 52.5 ms) | 49.0 ms (48.5 ms to 59.7 ms) |
| Until shop products are shown | 33.3 ms (14.6 ms to 41.2 ms) | 8.4 ms (8.1 ms to 8.7 ms) | 20.0 ms (18.0 ms to 23.6 ms) | 36.3 ms (35.2 ms to 36.6 ms) | 49.1 ms (48.3 ms to 49.5 ms) |
| React, first 30 rows | 3.1 ms (3.1 ms to 3.4 ms) | 1.4 ms (1.4 ms to 1.4 ms) | 1.1 ms (1.0 ms to 8.3 ms) | 3.2 ms (3.2 ms to 3.3 ms) | 3.3 ms (3.2 ms to 3.4 ms) |
| React, first 1,000 rows | 10.8 ms (10.8 ms to 12.1 ms) | 23.2 ms (23.0 ms to 24.2 ms) | 8.5 ms (8.1 ms to 11.2 ms) | 69.7 ms (69.7 ms to 71.0 ms) | 15.8 ms (15.6 ms to 19.9 ms) |
| React, re-render of 1,000 rows | 4.2 ms (4.0 ms to 4.3 ms) | 12.7 ms (12.6 ms to 13.2 ms) | 3.5 ms (3.4 ms to 4.1 ms) | 56.3 ms (56.0 ms to 56.7 ms) | 4.9 ms (4.8 ms to 5.0 ms) |

## Plasma against its targets

| | Target, under | Median | |
|---|---|---|---|
| Program | 10.0 MB | 8.6 MB | met |
| Start to first page | 10.0 ms | 4.5 ms | met |
| Empty page | 1.0 ms | 0.57 ms | met |
| 10 pages (shop orders) | 60.0 MB | 88.1 MB | **missed** |
| React, first 30 rows | 5.9 ms | 1.4 ms | met |
| React, re-render of 1,000 rows | 50.0 ms | 12.7 ms | met |

## Tokens

Counted with the o200k tokenizer (Claude's own isn't public; the proportions carry over, the counts not exactly).

- Orders page, first look: 247; with nothing left out: 679.
- Open, refund an order, check it, commands included: 391 (273 + 100 + 18).
- Playwright's ARIA snapshot of the same page: 3146 tokens in the mode made for agents, 2518 tokens in the plain one. Its own page script, run under jsdom rather than in Chromium.

- agent-browser on the same task: first look (`snapshot -i`, controls only) 2643; whole page (`snapshot`) 3002; open, refund and see it done 8414 (52 + 2648 + 9 + 2676 + 9 + 3020).

Plasma's load times hold the start of a `plasma` command; "connection open" is without it, through `plasma mcp`, as the browsers driven by Playwright always are. It answers when the page is at rest, with its data, not at the `load` event, which on the shop's pages comes before any order is there. "Until ... are shown" waits for the data in every browser.

Memory can't be compared with `mac-m5-jit.md` of 1 January, where 10 pages took Plasma 59.8 MB and Blood Browser 131.1 MB. Measured
again on 2 January, Plasma 0.1.0, 0.2.0 and 0.3.0 all take 88 MB, and the same Blood Browser program 185 MB. So the computer's state
changed, not the programs; why isn't known. Within one run the browsers can be compared.
