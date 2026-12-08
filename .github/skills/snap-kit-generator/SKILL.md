---
name: snap-kit-generator
description: Create or update a Snap Circuits kit JSON in src/data/kits/ from a kit name or manual URL/PDF. Use when adding a new kit or fixing an existing kit's parts list and jumper counts.
---

# Snap Circuits kit generator

Output: one file `src/data/kits/<id>.json`. Never invent data: every quantity must come from the kit's manual (parts list page). If the manual cannot be fetched or read, stop and report the blocker.

## Schema
```json
{
  "uuid": "v4 uuid (node -e \"console.log(crypto.randomUUID())\")",
  "id": "kebab-case, equals file name, e.g. sc-203",
  "name": "official kit name",
  "source": "https URL of the manual/parts list",
  "parts": [
    { "part": "<uuid of src/data/parts/*.json>", "count": 1 },
    { "part": "<uuid>", "values": ["1kohm", "1kohm", "100ohm"] }
  ],
  "jumpers": [{ "color": "red", "count": 1 }]
}
```
- Parts that have a non-empty `values` array in the part file use `values` (repeatable; repeat count = quantity; each entry must be one of the part's `values`). Parts without values use `count`.
- One entry per part uuid. Snap wires 1-7 are parts (`wire-1`..`wire-7`) with `count`.
- Colored jumper wires are NOT parts: record only color and count in `jumpers`. Colors: green, orange, purple, yellow, white, gray, red, black, blue.
- Accessories (fan blade, disc launcher, compass, propeller, disco cover, ...) are not recorded.

## Workflow
1. Find the manual (given URL/PDF, else search elenco.com / snapcircuits.net). Read the parts list: designator, name, quantity, values.
2. Map each listed part to a part in `src/data/parts/` (match by designator and name; read the JSON files). Parts that share a look are one part with `values` (resistor, capacitor, polarized capacitor, lamp, adjustable resistor).
3. If a part is missing from the library, use the `snap-part-generator` skill to add it (reference crop from `reference/docx-parts/manifest.json`), then continue. If a needed value is missing from a part's `values`, add it to the part file.
4. Write the kit JSON, then run `node scripts/validate-kit.mjs` until it passes.
5. Report: manual URL, parts you could not map, assumptions, and a quantity table for the main agent to check against the manual.
