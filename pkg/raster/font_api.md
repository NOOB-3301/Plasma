# Measuring text (for layout)

`raster.Fonts` holds every font. It is plain data, kept on the page or beside it. Text is UTF-8 bytes
(`str` auto-borrows to `[u8]`). All results are CSS pixels as `f32`.

```blood
let f = raster.Fonts.new(raster.Settings.host())
f.open()                                   // needs Fs, Env: once per program

// One number per distinct (families, size, weight, italic, spacings, features). Keep it with the
// `Inherited` style; `font` itself does a text lookup, so don't call it per text node.
let id: u32 = f.font(families, size, weight, italic)             // never 0
let id = f.font_with(raster.FontDesc { families, size: 14.0, letter_spacing: 1.0, features: "'tnum'" })

let m = f.metrics(id)                      // ascent, descent, line_gap, height (line-height: normal), x_height, cap_height, zero (ch), space, avg_char, max_char
let w = f.measure(id, "Settings")          // one word or a whole line; cached, ~7 ns when seen before
let w = f.shape(id, text, mut glyphs)      // adds Glyph { id, face, at, x, y, adv } in text order
f.advances(id, text, mut xs)               // xs[i] = x before byte i, xs[len] = width: line breaking, carets, hit tests
```

- `families` are lower case; styles keep names as written, so lower them first (`layout.Shaper` does). Generic names work.
- `letter_spacing` and `word_spacing` may be part of the font, and then widths and `adv` include them
  (letter spacing after every character, the last one too, as browsers do). If you add spacing yourself,
  use `font_with(.. ligatures: false ..)` for spaced text, because browsers drop ligatures there.
- Kerning is in `adv`. Marks have `adv` 0 and sit where `x`, `y` say. `at` never falls.
- Advances are rounded to 1/64 px on Linux, not at all on macOS (`Settings.rounding`).
- Kerning crosses spaces: `measure("a b")` can differ slightly from the sum of its words. Chromium shapes
  whole lines. Measuring words and adding `metrics.space` is close enough to find break points; use
  `measure` on the final line's text for its width when you can afford it.
- Text comes as it will be shown: collapse white space, apply `text-transform`, and split at tabs and
  newlines first. A control character measures like a space.
- `line-height: normal` is `m.height`. Baseline in a line box: `(line_height - ascent - descent) / 2 + ascent`.
- `raster.DEFAULT_MONO_SIZE`: `font-family: monospace` alone means 13px in browsers, not 16px. That is the
  cascade's business.

## Fonts that aren't loaded yet

Nothing above does I/O. The first use of a font notes it and answers from the next usable font (or a
guess of half an em per character). `f.needs_load()` then says the numbers were provisional:

```blood
loop {
    layout(..)
    if !f.load() { break }                 // needs Fs; false when nothing was missing
}
```

Two rounds are the usual most: one for the page's fonts, one for characters they lack. To keep a script's
forced layout right the first time, call `f.metrics(f.font(..))` and `f.load()` for new styles
before scripts run.

Provisional widths are never cached.

## Web fonts

`f.add_web(WebFace { family, weight, weight_max, italic, ranges })` per `@font-face` rule, giving a number.
After layout, `f.take_wanted_web()` lists the ones some text needs; fetch them, then call
`f.web_loaded(n, bytes)` (TTF, OTF, WOFF, WOFF2) or `f.web_failed(n)`, and lay out again.
`f.web_local(n, name)` serves `src: local(name)`. `f.clear_web()` starts a new page.

## Drawing

The display list takes shaped glyphs (`Op.Glyphs`) or text to shape again (`Op.Text`), both with the
baseline's position. Call `f.load_outlines()` once before painting.

`f.unsupported` lists what text needed and this package can't draw, such as `color emoji`.

Lines on text: `f.text_line(id, 1 | 2 | 4, thickness or 0)` gives the top (down from the baseline) and
thickness of an underline, overline or line-through; draw it with `Op.Line`.

# Painting

`display.blood` lists every `Op`; build a `DisplayList` in CSS pixels in painting order, then

```blood
let p = raster.Painter {}                  // keep it: caches glyphs, scaled images, shadows
let s = raster.Surface.new(1280, 720)      // device pixels
raster.fill_solid(mut s.px, 0xFFFFFFFF)    // the white canvas behind the page
p.paint(list, mut fonts, images, scale, scroll_x, scroll_y, raster.Area {}, mut s)
let file = s.shrink(800).png()
```

- `images: Vec<Pixels>`, from `raster.decode_image(bytes)`; `Paint.Image(n)` is an index into it.
- Helpers for style values: `list.round` (corner radii), `linear_line` (angle), `place_stops`,
  `fit_rect` (object-fit, background-size cover and contain), `list.push_layer` (opacity, filters).
- Boxes snap to device pixels as in Chromium; give unrounded layout positions.
- An SVG file: `SvgDoc.parse(text)`, `size()`, `draw(mut list, mut fonts, box, color)`. Inline `<svg>`:
  build the same `SvgDoc` with `add`, one node per element (`#text` for text), writing computed styles in
  as attributes (`fill`, `stroke`, `stroke-width`, `opacity`, `font-size`, ...).
- After a paint, `p.unsupported`, `fonts.unsupported` and `doc.unsupported` name what wasn't drawn.
