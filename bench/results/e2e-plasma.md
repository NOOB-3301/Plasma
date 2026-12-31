# The shop's e2e suite in Plasma

27 tests in 5 files (`testapp/shop`, production build), e2e 0.27.0-beta.2, `npx e2e run --target plasma --workers <n> --trace=off`.
Medians of 3 runs, 2026-12-31. All 27 tests passed in all 9 runs. Not compared with another browser here.

| Workers | Wall time of the command | "Duration" as e2e reports it |
|---|---|---|
| 1 | 6.94 s (6.91 to 6.96) | 5.84 s |
| 2 | 4.65 s (4.62 to 4.66) | 3.56 s |
| 4 | 3.83 s (3.83 to 3.86) | 2.76 s |

Files run in parallel, tests of a file in order, so the longest file (about 2 s) limits what more workers can win. Some tests
wait on purpose (a 300 ms pause in typing, a slow report, a visitor counter).

Machine: cloud virtual machine, 4 cores of an Intel Xeon at 2.60 GHz, 15 GB, Linux 6.18, Node 22.24. Other work was running on it:
the load average was 2.2 before the runs and 1.6 after them. Program: `blood build plasma.main --lto thin` (Blood 0.0.28), 10.5 MB.
`tools/build.sh` builds with `--opt 2`, which is smaller; it was not timed here.
