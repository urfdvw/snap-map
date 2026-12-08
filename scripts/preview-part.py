"""Usage: preview-part.py part.json reference.png out.png

Left: reference image. Right: the part svg at the same scale with contacts
marked (first = red, others = blue). Needs PyMuPDF (dev tool only).
"""
import json
import sys

import fitz

part_file, ref_png, out_png = sys.argv[1:4]
part = json.load(open(part_file))
w, h = part["size"]["w"], part["size"]["h"]
PX_PER_UNIT = 200 / 72 * 37.5  # reference crops: 200 dpi, 37.5 pt per unit
svg = fitz.open("svg", part["svg"].encode())
zoom = PX_PER_UNIT * w / svg[0].rect.width
pix = svg[0].get_pixmap(matrix=fitz.Matrix(zoom, zoom), alpha=False)
ref = fitz.Pixmap(ref_png)
H = max(ref.height, pix.height) + 10
ox = ref.width + 20
doc = fitz.open()
page = doc.new_page(width=ox + pix.width + 10, height=H)
MARGIN = 2 * 200 / 72  # reference crops include a 2 pt margin
page.insert_image(fitz.Rect(5, 5, 5 + ref.width, 5 + ref.height), pixmap=ref)
page.insert_image(fitz.Rect(ox + MARGIN, 5 + MARGIN, ox + MARGIN + pix.width, 5 + MARGIN + pix.height), pixmap=pix)
for i, c in enumerate(part["contacts"]):
    col = (1, 0, 0) if i == 0 else (0, 0, 1)
    page.draw_circle((ox + MARGIN + c["x"] * PX_PER_UNIT, 5 + MARGIN + c["y"] * PX_PER_UNIT), 3, color=col, fill=col)
page.get_pixmap(dpi=72).save(out_png)
print("wrote", out_png)
