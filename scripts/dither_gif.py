#!/usr/bin/env python3
"""Dither a GIF/image into 3-level dot-matrix frame bitmaps for dotmatrix.js.

Usage: python3 scripts/dither_gif.py INPUT OUTPUT.js [--size 72] [--frames 10] [--var __BLOCH_FRAMES__]
Levels per cell: 0 = full dot, 1 = small dot, 2 = empty.
"""
import argparse, math
from PIL import Image, ImageOps

BAYER8 = [[0,32,8,40,2,34,10,42],[48,16,56,24,50,18,58,26],[12,44,4,36,14,46,6,38],
          [60,28,52,20,62,30,54,22],[3,35,11,43,1,33,9,41],[51,19,59,27,49,17,57,25],
          [15,47,7,39,13,45,5,37],[63,31,55,23,61,29,53,21]]

def dither_frame(img, n, wireframe=False):
    img = img.convert('L').resize((n, n), Image.LANCZOS)
    img = ImageOps.autocontrast(img, cutoff=1)
    px = img.load()
    rows = []
    for y in range(n):
        r = []
        for x in range(n):
            t = (BAYER8[y % 8][x % 8] + 0.5) / 64.0
            v = px[x, y] / 255.0 * 3.0 + (t - 0.5) * 1.15
            r.append('0' if v < 1.15 else ('1' if v < 2.05 else '2'))
        rows.append(r)
    if wireframe:  # composite sphere outline + equator (faint spheres vanish in dither)
        cx, cy, R = 0.50 * n, 0.60 * n, 0.33 * n
        for i in range(120):
            a = i / 120 * 2 * math.pi
            x, y = round(cx + R * math.cos(a)), round(cy + R * math.sin(a))
            if 0 <= x < n and 0 <= y < n and rows[y][x] == '2' and i % 2 == 0: rows[y][x] = '1'
            x, y = round(cx + R * math.cos(a)), round(cy + R * 0.28 * math.sin(a))
            if 0 <= x < n and 0 <= y < n and rows[y][x] == '2' and i % 3 == 0: rows[y][x] = '1'
    return [''.join(r) for r in rows]

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('input'); ap.add_argument('output')
    ap.add_argument('--size', type=int, default=72)
    ap.add_argument('--frames', type=int, default=10)
    ap.add_argument('--var', default='__BLOCH_FRAMES__')
    ap.add_argument('--wireframe', action='store_true')
    a = ap.parse_args()
    g = Image.open(a.input)
    total = getattr(g, 'n_frames', 1)
    picks = [round(i * (total - 1) / max(1, a.frames - 1)) for i in range(min(a.frames, total))]
    frames = []
    for fi in picks:
        g.seek(fi)
        frames.append(dither_frame(g.copy(), a.size, a.wireframe))
    js = 'window.%s = [\n' % a.var + ',\n'.join(
        '[' + ','.join('"%s"' % r for r in fr) + ']' for fr in frames) + '\n];\n'
    open(a.output, 'w').write(js)
    print('wrote %s: %d frames @ %dx%d' % (a.output, len(frames), a.size, a.size))

if __name__ == '__main__':
    main()
