# What layout needs from fonts

Names are a proposal; keep the shapes. All lengths are CSS pixels as `f32`, no hinting, no rounding
except where said (this is what Chromium does under `--font-render-hinting=none`).

```
pub struct Fonts                       // owns every loaded face and the caches
pub fn Fonts.font(mut f: Fonts, families: Vec<str>, size: f32, weight: u32, italic: bool) -> u32
    // a handle for "this family list at this size"; equal arguments give the same handle; never 0
@derive(Copy) pub struct Metrics {
    ascent: f32, descent: f32          // rounded to whole pixels, both positive
    line_gap: f32
    x_height: f32, cap_height: f32
    zero: f32                          // advance of "0" (`ch`)
    space: f32                         // advance of " "
    avg_char: f32, max_char: f32       // OS/2 xAvgCharWidth, and head xMax - xMin: widths of <input size> and <textarea cols>
}
pub fn Fonts.metrics(f: Fonts, font: u32) -> Metrics     // of the first available face
@derive(Copy) pub struct Glyph {
    id: u32
    face: u32                          // which face it came from (fallback is per character)
    at: u32                            // byte offset in the shaped text of the cluster it draws; several glyphs may share one
    adv: f32                           // advance including kerning
}
pub fn Fonts.shape(mut f: Fonts, font: u32, text: [u8], mut out: Vec<Glyph>) -> f32
    // valid UTF-8, one direction, one font; appends to `out`, returns the total advance.
    // Kerning (GPOS or kern), ligatures (`liga`), marks on their base with advance 0, fallback per character.
```

Layout shapes a run once and breaks lines by adding advances, so `at` must rise through a left-to-right run.
`line-height: normal` is round(ascent) + round(descent) + round(line_gap).
Letter spacing, word spacing and tabs are added by layout.
