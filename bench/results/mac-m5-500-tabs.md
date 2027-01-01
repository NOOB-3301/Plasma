# The same 500 tabs in four browsers, 2027-01-01

Apple M5, 10 cores, 16 GB, macOS 26.4. Memory is the sum of the footprints that Activity Monitor shows, compressed and
swapped pages included, 1.5 s after the last tab opened. All 500 tabs stay open and idle. One run each; no tab failed.

| 500 tabs | Plasma (`4b8199c`) | Blood Browser 0.1.14 | agent-browser 0.45.1 | Chromium headless shell 161 |
|---|---|---|---|---|
| Light page (a to-do list, a shop, a chat or a light board) | 779 MB | 3,872 MB | 9,597 MB | 11,387 MB |
| Shop orders (React) | 3,292 MB | 8,696 MB | 17,181 MB | 21,929 MB |

- Each tab is isolated, with its own cookies and storage, except in agent-browser: there 500 tabs share one session, its
  lightest way. Ten separate sessions took 2,873 MB (light page) and 3,144 MB (shop orders).
- Plasma ran as 8 processes. 1,000 tabs took 1,577 MB (light page) and 6,707 MB (shop orders).
- Tabs that work take more: 1,000 light pages that were clicked and typed in for 240 s took 3,488 MB, with 81,813 checked
  steps and none wrong.
- Real sites take far more: 24 well-known front pages took 2,937 MB in Plasma. The other browsers were not measured on them.
