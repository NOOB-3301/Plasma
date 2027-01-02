# Browser test benchmarks

How much of the web platform Plasma has, measured with the tests browser makers use.

| Suite | What it covers | Results |
|---|---|---|
| [Web Platform Tests](https://web-platform-tests.org) | HTML, DOM, CSS, events, fetch and the rest, beside Chrome, Firefox and Safari | [results/wpt.md](results/wpt.md) |
| [Interop 2026](https://wpt.fyi/interop-2026) | The WPT tests browser makers agreed to work on this year | [results/interop-2026.md](results/interop-2026.md) |
| [test262](https://github.com/tc39/test262) | The JavaScript language | [results/test262.md](results/test262.md) |

Speed, memory and size are in [`../results`](../results).

## What the WPT numbers leave out

- Manual, print, WebDriver and accessibility-tree tests are not run.
- 3,827 script tests ask for real clicks and keys through `testdriver.js`. The runner doesn't answer those yet, so most of them count as failed.
- Plasma speaks HTTP/1.1 only, so the few HTTP/2 tests fail.
- The Mac ran out of network ports during the full run. The 578 tests that could not be opened were run again, and so were all crashes and 300 of the
  timeouts, picked at random: none of those 300 passed the second time. The runner now waits when ports run short.
- Plasma ran on a Mac with many tests open at once. The other browsers' numbers are wpt.fyi's, mostly from Linux, each with its own fonts.

## Run them again

WPT needs Python 3, Node 22 or later, and a build of Plasma in `dist/` (or `PLASMA_PATH`). It uses ports 8000 to 9000 and `*.localhost` names, so `/etc/hosts` stays as it is.

```sh
REV=378208ebc46feee452369329e2c06599f1d27ac8
mkdir -p ref && cd ref
git init -q wpt && git -C wpt fetch -q --depth 1 https://github.com/web-platform-tests/wpt $REV && git -C wpt checkout -q FETCH_HEAD
git clone -q --depth 1 https://github.com/web-platform-tests/wpt-metadata
curl -sfL --compressed "https://wpt.fyi/api/manifest?sha=$REV" -o manifest.json
curl -sfL https://raw.githubusercontent.com/web-platform-tests/wpt.fyi/main/webapp/static/interop-data.json -o interop.json
curl -sf "https://wpt.fyi/api/runs?label=stable&label=master&products=chrome,firefox,safari&sha=378208ebc4" -o runs.json
node -e 'for (const r of JSON.parse(fs.readFileSync("runs.json"))) console.log(r.browser_name, r.results_url)' |
  while read -r name url; do curl -sfL --compressed "$url" -o "$name.json"; done
cd ..
node bench/conformance/wpt.mjs --wpt ref/wpt --manifest ref/manifest.json --work ref/run --processes 6
node bench/conformance/report.mjs --work ref/run --reference ref --revision $REV
```

A run that was stopped goes on where it was when started again. `--only css,dom` runs some folders, `--every 150` a sample.
test262: `blood run --release jstools.test262.main -- <checkout> language built-ins annexB --width 4`.
