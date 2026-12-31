# Page dumps

One JSON file says what a page looks like to a browser at one moment. `dump.mjs` writes it from Chromium,
`plasma debug dump <url>` writes the same from Plasma, `compare.mjs` compares two. Files may be gzipped (`.json.gz`).

```jsonc
{
  "format": 1,
  "browser": "chromium 161.0.8219.4",      // free text
  "url": "/orders?page=2",                  // final address without the origin
  "title": "Orders",
  "viewport": [1280, 720],
  "page": [1280, 1514],                     // scrollWidth and scrollHeight of the root element
  "scroll": [0, 0],
  "styles": [ { "display": "block", "font-size": "16px" } ],   // distinct sets of computed values, see below
  "elements": [
    {
      "path": "1/0/2",                      // child-element indexes from <html>, which is ""
      "tag": "button",                      // local name, lower case
      "id": "save",                         // only if it has one
      "rect": [612.5, 40, 98.33, 32],       // getBoundingClientRect: x, y, width, height, 2 decimals; null without a box
      "text": "Save",                       // its own text nodes joined, white space collapsed, trimmed; only if not empty
      "value": "Ada",                       // input (not password), textarea and select: the current value
      "style": 0,                           // index into styles
      "role": "button",                     // ARIA role; absent for generic, none and text-like roles
      "name": "Save product",               // accessible name; absent when empty
      "states": { "disabled": true },       // see below; absent when empty
      "hit": "self"                         // interactive elements only, see below
    }
  ],
  "console": [ { "level": "error", "text": "..." } ],            // error, warning, info, debug; uncaught errors as "error"
  "network": [ { "method": "GET", "url": "/api/orders", "status": 200, "type": "fetch" } ],   // in the order they were sent
  "screenshot": "shop-orders.png"           // beside the file; the viewport, 1 image pixel per CSS pixel
}
```

**Elements** are all elements of the document in document order, `head` included, without shadow trees and frames.
An element without a box (`display: none`, `head`) has `rect: null` when `getClientRects()` is empty.

**Styles** hold these properties, spelled and valued as `getComputedStyle` gives them:
display, position, float, visibility, opacity, overflow-x, overflow-y, z-index, box-sizing, font-family, font-size, font-weight,
font-style, line-height, letter-spacing, text-align, text-transform, text-decoration-line, white-space-collapse, text-wrap-mode, color, background-color,
margin-top, margin-right, margin-bottom, margin-left, padding-top, padding-right, padding-bottom, padding-left,
border-top-width, border-right-width, border-bottom-width, border-left-width, border-top-color, border-top-left-radius,
flex-direction, flex-wrap, flex-grow, flex-shrink, flex-basis, justify-content, align-items, row-gap, column-gap,
grid-template-columns, transform, pointer-events, cursor.
Elements with `rect: null` have no `style`.

**Roles** are ARIA names (`img`, not `image`). Left out: generic, none, presentation, paragraph, strong, emphasis, time, code, mark,
superscript, subscript, insertion, deletion, blockquote, caption, legend, label, StaticText and any other role that a browser made up.
An element hidden from the accessibility tree has no role, name or states.

**States**, only when they hold or have a value: `checked` (true, false or "mixed"), `disabled` true, `expanded`, `selected`, `pressed` (true or
false when stated), `level` number, `focused` true, `required` true, `invalid` true.

**Hit**: for `a[href]`, `button`, `input` (not hidden), `select`, `textarea`, `summary`, `[tabindex]` and elements with an interactive role that
have a box, what `document.elementFromPoint` answers at the center of `rect`: `self` (the element or a descendant), `label` (its label), `outside` (the
center is not in the viewport), `none` (nothing there), or the path of the element that is in the way.

**Steps**, for a dump after some actions, are a JSON list, done in order; each waits for its element:
`["click", css]`, `["fill", css, text]`, `["press", key]`, `["select", css, value]`, `["hover", css]`, `["scroll", y]`, `["wait", css]`
(until it is visible), `["sleep", ms]`. Give them to either program with `--steps '<json>'`.
The dump is taken after the page has been quiet (no request for 500 ms), with animations finished.
