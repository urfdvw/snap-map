---
name: snap-part-generator
description: Create or update a Snap Circuits part (元件) JSON in src/data/parts/ from a sketch or reference image. Use when adding a new component, redrawing a part from reference/docx-parts, or when a kit needs a part that is missing from the library.
---

# Snap part generator

Produces one JSON file per part: `src/data/parts/<id>.json`. Parts are components only; accessories (fan blades, discs, propellers, compass, disco cover, disc launcher) and colored jumper wires are NOT parts. The blue numbered snap wires (1–7) ARE parts.

## Inputs
- A reference image (sketch or crop from `reference/docx-parts/parts/*.png`) plus, for docx parts, its entry in `reference/docx-parts/manifest.json` (`designator`, `name`, `widthPt`, `heightPt`, `snapsPt`).
- The supported values if the part has several (e.g. resistor 100ohm/1kohm). If unknown, ask the user; if there are none use `[]`.

## Output schema
```json
{
  "uuid": "random UUID v4 (generate once, never change)",
  "id": "kebab-case slug, equals the file name, e.g. lamp-2-5v",
  "name": "Human readable name, e.g. Lamp 2.5V",
  "type": "wire|resistor|capacitor|inductor|light|semiconductor|switch|battery|motor|speaker|sensor|module|meter|other",
  "values": ["deduplicated supported values, [] if none"],
  "size": { "w": 2.41, "h": 0.6 },
  "contacts": [{ "x": 0.2, "y": 0.3 }],
  "labels": [{ "text": "C1", "x": 0.5, "y": 0.2 }],
  "svg": "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 241 60\"> ... </svg>"
}
```

## Geometry rules
- Unit = 1 grid cell = distance between adjacent snaps on the board. In the reference docx 1 unit = 37.5 pt. SVG user units: 100 per unit, so `viewBox="0 0 {w*100} {h*100}"` exactly.
- `size` = bounding box of the part in units: `widthPt / 37.5`, `heightPt / 37.5` (round to 2 decimals).
- `snapsPt` in the manifest are snap centers in pt relative to the part's bounding-box top-left: `x_units = snapsPt.x / 37.5`. They are only hints (may be empty or incomplete); verify against the image. In the png crop (200 dpi, 2 pt margin) 1 unit ≈ 104 px and the box origin is at px (5.6, 5.6).
- `contacts` = centers of every snap (stud) in units relative to the svg top-left. List the preferred anchor FIRST (top-left-most snap is fine). Every contact must differ from the first by a whole number of units (tolerance 0.15) so that all land on board nodes; if a measured offset is within tolerance, snap it to the whole number.
- `labels` = text printed on the part (designator, +/- marks, value text) with approximate positions. The same text must also be drawn inside the svg (labels are metadata for search).
- Draw in the natural unrotated orientation of the reference; the app rotates.

## SVG rules
- Self-contained: no scripts, `<image>`, `href`, `foreignObject`, event handlers. Use shapes/paths/text with generic `font-family` (`sans-serif`, `serif`).
- Keep body color, outline, snap studs (fill `#e0e0e0`, black outline, small inner circle), symbols (zigzag, diode triangle, ...) and text colors like the reference. Studs centered exactly on `contacts`.
- Skip unreadable/mirrored micro text; target under ~6 KB.
- A part with several values is ONE part (all resistors look the same). Do not print the value in the svg when it differs between values; draw the designator/generic text only.

## Parts that share one look
Several designators (R1..R5, L1/L2/L4) become ONE part with several `values`. Use the first designator's reference image and manifest entry for geometry. Draw only what is common to all of them: omit the specific designator and the value text, keep generic text (e.g. LAMP, RESISTOR) and symbols. Parts with a unique designator (U1, S1, B1) print it. `labels` may be `[]` when nothing is printed. The manifest is a JSON list; look entries up by `designator`. Shared-look sizes differ by <0.05 unit across designators; use the first one.
- Contacts 1.99 apart => snap to 2. Use `module` for multi-snap boards that are not a plain IC (receivers, sensors boards), `ic` for chips.
- Avoid GNU-only shell flags (macOS): edit files with your editor tool.

## Conventions learned from the first full run
- `id`: shared-look parts use a generic name (`resistor`, `lamp`, `adjustable-resistor`); unique parts use designator + name (`u1-music-ic`, `s5-3-terminal-switch`); LEDs by color (`led-red`). Names follow the same idea.
- `uuid`: generate with `node -e "console.log(crypto.randomUUID())"`, never hand-write one.
- `viewBox` must use double quotes. Put `fill`/`text-anchor` on each `<text>` (the preview ignores them on `<g>`; `textLength`, `font-weight` and `<pattern>` are also unreliable, so use explicit font sizes and plain lines).
- Pixel to svg conversion for a reference png: `svg = (px - 5.6) / 1.04` (or wrap the art in `translate(-5.6,-5.6) scale(0.9615)` and copy pixel coordinates). Tall crops can differ slightly; the manifest is the better source for stud spacing.
- `snapsPt` may be empty or may include studs of a neighbouring fragment in the crop (and decorative studs): trust the image. Decorative studs that are not on the grid are drawn but are NOT contacts. Ignore neighbouring fragments at crop edges.
- Studs: radius about 12, fill `#e0e0e0`, black outline. Draw studs after the body.
- `type` choices when unsure: transformer/coil `inductor`; fuse, jack, whistle chip, buzzer `other`; solar cell `battery`; diode, transistor and SCR `semiconductor`; lamp and LED `light`; multi-snap boards `module`; every U-numbered part (U1, U7, U24…) and any IC or IC socket is `module` (there is no `ic` type).
- Unreadable label: use a plausible id/name and flag it in the report.
- Unit rounding: offsets like 1.99/2.21 become whole units relative to contact 0 (e.g. 0.2, 2.2).

## Workflow
1. View the reference image. Determine name, type, values, snaps.
2. Write `src/data/parts/<id>.json`.
3. `node scripts/validate-part.mjs src/data/parts/<id>.json` and fix every error.
4. `python3 scripts/preview-part.py src/data/parts/<id>.json <reference.png> tmp/preview/<id>.png` (create the dir; `tmp/` is git-ignored scratch), view the output (reference left, render right, contacts: first red, others blue). Iterate until shape, colors, text and snap positions match.
5. Report id, name, values and doubts (unreadable text, guessed type). Never invent values you cannot read.
