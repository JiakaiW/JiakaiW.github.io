#!/usr/bin/env python3
"""Turn a rendered image into a dot-matrix frame for dotmatrix.js (Floyd-Steinberg, 3 levels).

By default ink follows brightness; --invert makes ink follow darkness (a positive print in the
light theme).  The JJ chain card uses:
  python3 scripts/dither_render.py tech-docs/blender-JJ-Chain/JJ_Chain_2026.png \
      light.js --crop 150 60 870 780 --cols 120 --invert --small 0.45 --var __JJ_RENDER__
  and, for the dark theme, the same without --invert and with --var __JJ_RENDER_DARK__;
  the two outputs are concatenated into assets/js/jj-render-frame.js
Cell codes: 0 = full dot, 1 = small dot, 2 = empty.
"""
import argparse
import numpy as np
from PIL import Image, ImageFilter, ImageOps


def dither(img, cols, gamma=1.0, blur=2.5, small=0.25, invert=False):
    img = img.convert('L').filter(ImageFilter.GaussianBlur(blur))
    rows = round(cols * img.size[1] / img.size[0])
    g = ImageOps.autocontrast(img.resize((cols, rows), Image.LANCZOS), cutoff=1)
    a = np.asarray(g, dtype=float) / 255.0
    if invert: a = 1.0 - a
    a = a ** gamma
    levels = np.array([0.0, small, 1.0])           # ink coverage: empty, small dot (1/4 the area), full dot
    out = np.zeros(a.shape, dtype=int)
    for y in range(rows):
        for x in range(cols):
            v = a[y, x]
            i = int(np.argmin(np.abs(levels - v)))
            out[y, x] = i
            e = v - levels[i]
            if x + 1 < cols: a[y, x + 1] += e * 7 / 16
            if y + 1 < rows:
                if x > 0: a[y + 1, x - 1] += e * 3 / 16
                a[y + 1, x] += e * 5 / 16
                if x + 1 < cols: a[y + 1, x + 1] += e / 16
    code = {0: '2', 1: '1', 2: '0'}
    return [''.join(code[v] for v in row) for row in out]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('input'); ap.add_argument('output')
    ap.add_argument('--crop', type=int, nargs=4, metavar=('L', 'T', 'R', 'B'))
    ap.add_argument('--cols', type=int, default=120)
    ap.add_argument('--gamma', type=float, default=1.0)
    ap.add_argument('--small', type=float, default=0.25)
    ap.add_argument('--invert', action='store_true')
    ap.add_argument('--var', default='__JJ_RENDER__')
    a = ap.parse_args()
    img = Image.open(a.input)
    if a.crop: img = img.crop(tuple(a.crop))
    rows = dither(img, a.cols, a.gamma, small=a.small, invert=a.invert)
    with open(a.output, 'w') as fh:
        fh.write('window.%s = [\n' % a.var + ',\n'.join('"%s"' % r for r in rows) + '\n];\n')
    print('wrote %s: %dx%d' % (a.output, a.cols, len(rows)))


if __name__ == '__main__':
    main()
