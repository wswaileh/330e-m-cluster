#!/usr/bin/env python3
"""Bake the HUD's bitmap font atlases from the TTFs in tools/fonts-src/ (Barlow, Michroma, Orbitron, DSEG7, Outfit).

    UV_CACHE_DIR=... uv run --no-project --with pillow --with fonttools python tools/bake_fonts.py [app_id ...]

Runs on the Mac only (needs Pillow). The car never rasterizes fonts: it blits
these pre-drawn glyphs (shared/hud_text.js). Each app has its own set (FONTS below); output per
font, in apps/<app_id>/hud/fonts/<name>.json: the metrics plus the atlas as
one alpha byte per pixel (coverage), base64 in "alpha". JSON because the kit's
build packs the app's data folders into hud.pack, which holds JSON only, and
because then the car needs no PNG decoder. Barlow is SIL OFL 1.1; the licence
ships in each app's NOTICE.

Metrics: every glyph cell is the same height, from the highest ink to the lowest
ink across the font's glyph set, so a widget's y is the top of its tallest
character. `ox` shifts a cell from the pen position (ink overhang), `advance`
moves the pen. Digits get one shared advance (tabular), so a changing number
doesn't shift sideways.
"""
import base64, json, math, os
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, 'fonts-src')
APPS = os.path.join(HERE, '..', 'apps')

UPPER = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
DIGITS = '0123456789'
LOWER = 'abcdefghijklmnopqrstuvwxyz'
# the grids' own fonts, then the cluster's: Goldman (wide, squared: the nearest open face to BMW's M numerals), a
# little heavier than drawn, for every number and the gear; Archivo, a plain grotesque, for units and words
M330E_FONTS = [
    ('unit', 'BarlowCondensed-SemiBold.ttf', 34, UPPER + DIGITS + '/°%>·.: -'),
    ('head', 'BarlowCondensed-SemiBold.ttf', 24, UPPER + DIGITS + '/°%>·.: -'),
    ('n_big', 'Goldman-Regular.ttf', 104, DIGITS + 'PRNDSM-', 2),
    ('n_scale', 'Goldman-Regular.ttf', 35, DIGITS + 'e', 1.1, None, None, '', False),      # printed numbers only: closely set
    ('w_strip', 'Archivo[wdth,wght].ttf', 40, DIGITS + '+-:', 0, {'Weight': 580, 'Width': 86}),               # the strip at the bottom, as BMW sets it
    ('n_small', 'Goldman-Regular.ttf', 21, DIGITS + '-%°', 0.5),
    ('w_label', 'Archivo[wdth,wght].ttf', 25, UPPER + ' ', 0, 'Medium'),
    ('w_unit', 'Archivo[wdth,wght].ttf', 24, LOWER + UPPER + DIGITS + '/°. ', 0, 'Medium'),
]
# Tabler icons (outline), as a font of their own: a text widget with one of these letters draws one in its colour
ICONS = {'b': 'battery-3', 'g': 'gas-station', 't': 'temperature', 'o': 'droplet', 'z': 'bolt'}
FONTS = {'m330e_cluster': M330E_FONTS}
PAD = 2
ATLAS_W = 1024


def bake(out, name, file, size, chars, stroke=0, weight=None, subs=None, tuck='', tabular=True):
    """stroke: px of extra weight round every glyph (Michroma has one weight). weight: a named instance of a
    variable font (Orbitron: Regular .. Black), for the M theme's squared BMW-style gear, speed and numbers.
    subs: {char: glyph drawn for it} (Orbitron's zero is slashed; the M8's is plain, so its O stands in).
    tuck: characters added to a font after layouts were built on its cell height (° on value / y_val, Nov 7 2026):
    they don't count towards the cell, and one that rises above it is drawn lower so its top meets the cell's."""
    font = ImageFont.truetype(os.path.join(SRC, file), size)
    if isinstance(weight, dict):      # a point on the font's axes, where no named instance sits
        axes = [(a['name'].decode() if isinstance(a['name'], bytes) else a['name'], a['default']) for a in font.get_variation_axes()]
        assert set(weight) <= {n for n, _ in axes}, axes
        font.set_variation_by_axes([weight.get(n, d) for n, d in axes])
    elif weight: font.set_variation_by_name(weight)
    subs = subs or {}
    glyph = lambda c: subs.get(c, c)
    ink = [c for c in chars if c != ' ']
    box = lambda b: (math.floor(b[0]), math.floor(b[1]), math.ceil(b[2]), math.ceil(b[3]))      # (a part-pixel stroke)
    boxes = {c: box(font.getbbox(glyph(c), anchor='ls', stroke_width=stroke)) for c in ink}
    top = min(b[1] for c, b in boxes.items() if c not in tuck)
    bottom = max(b[3] for c, b in boxes.items() if c not in tuck)
    drop = {c: max(0, top - boxes[c][1]) for c in tuck if c in boxes}
    height = bottom - top + 2 * PAD
    tab = (max(font.getlength(glyph(d)) for d in DIGITS if d in chars) + 2 * stroke) if tabular and any(d in chars for d in DIGITS) else 0

    cells = []
    for c in chars:
        adv = font.getlength(glyph(c)) + (2 * stroke if c != ' ' else 0)
        if c == ' ':
            cells.append((c, None, 0, round(adv if adv else size * 0.25)))
            continue
        l, _, r, _ = boxes[c]
        w = r - l + 2 * PAD
        img = Image.new('L', (w, height), 0)
        ImageDraw.Draw(img).text((PAD - l, PAD - top + drop.get(c, 0)), glyph(c), font=font, fill=255, anchor='ls', stroke_width=stroke, stroke_fill=255)
        even = tab and c in DIGITS
        shift = (tab - adv) / 2 if even else 0
        cells.append((c, img, round(l - PAD + shift), round(tab if even else adv)))

    # simple row packing
    x = y = 0
    placed = {}
    for c, img, ox, adv in cells:
        if img is None:
            continue
        if x + img.width > ATLAS_W:
            x, y = 0, y + height
        placed[c] = (x, y)
        x += img.width
    atlas_h = y + height
    atlas = Image.new('L', (ATLAS_W, atlas_h), 0)
    glyphs = {}
    for c, img, ox, adv in cells:
        if img is None:
            glyphs[c] = {'x': 0, 'y': 0, 'w': 0, 'h': 0, 'ox': 0, 'advance': adv}
            continue
        gx, gy = placed[c]
        atlas.paste(img, (gx, gy))
        glyphs[c] = {'x': gx, 'y': gy, 'w': img.width, 'h': img.height, 'ox': ox, 'advance': adv}
    meta = {'source': file, 'size': size, 'cellHeight': height, 'baseline': PAD - top, 'glyphs': glyphs,
            'width': ATLAS_W, 'height': atlas_h, 'alpha': base64.b64encode(atlas.tobytes()).decode('ascii')}
    with open(os.path.join(out, name + '.json'), 'w') as f:
        json.dump(meta, f, separators=(',', ':'), ensure_ascii=False)
    print('%-6s %3dpx  cell height %3d  atlas %dx%d  %d glyphs' % (name, size, height, ATLAS_W, atlas_h, len(glyphs)))


def bake_icons(out, name, size, over=8):
    """The 24-unit outline icons (2 units wide, round ends) drawn `over` times too big and scaled down."""
    import xml.etree.ElementTree as ET
    from fontTools.pens.recordingPen import RecordingPen
    from fontTools.svgLib.path import parse_path
    cell, k = size + 2 * PAD, size * over / 24
    atlas, glyphs = Image.new('L', (ATLAS_W, cell), 0), {}
    for i, (c, icon) in enumerate(ICONS.items()):
        img = Image.new('L', (size * over, size * over), 0)
        d, r = ImageDraw.Draw(img), k
        def line(pts):
            pts = [(x * k, y * k) for x, y in pts]
            for a, b in zip(pts, pts[1:]): d.line([a, b], fill=255, width=round(2 * r))
            for x, y in pts: d.ellipse([x - r, y - r, x + r, y + r], fill=255)
        for el in ET.parse(os.path.join(SRC, 'tabler', icon + '.svg')).getroot():
            if el.get('stroke') == 'none' or not el.get('d'): continue
            pen = RecordingPen(); parse_path(el.get('d'), pen)
            at = start = None
            for op, pts in pen.value:
                if op == 'moveTo': at = start = pts[0]
                elif op == 'lineTo': line([at, pts[0]]); at = pts[0]
                elif op in ('curveTo', 'qCurveTo'):
                    P, n = [at] + list(pts), len(pts)
                    bern = {2: (1, 2, 1), 3: (1, 3, 3, 1)}[n]
                    line([tuple(sum(bern[j] * (1 - t / 24) ** (n - j) * (t / 24) ** j * P[j][a] for j in range(n + 1)) for a in (0, 1)) for t in range(25)])
                    at = pts[-1]
                elif op == 'closePath': line([at, start])
        atlas.paste(img.resize((size, size), Image.LANCZOS), (i * cell + PAD, PAD))
        glyphs[c] = {'x': i * cell, 'y': 0, 'w': cell, 'h': cell, 'ox': 0, 'advance': cell}
    meta = {'source': 'tabler', 'size': size, 'cellHeight': cell, 'baseline': cell, 'glyphs': glyphs,
            'width': ATLAS_W, 'height': cell, 'alpha': base64.b64encode(atlas.tobytes()).decode('ascii')}
    with open(os.path.join(out, name + '.json'), 'w') as f:
        json.dump(meta, f, separators=(',', ':'), ensure_ascii=False)
    print('%-6s %3dpx  %d icons' % (name, size, len(glyphs)))


if __name__ == '__main__':
    import sys
    for app in sys.argv[1:] or sorted(FONTS):
        out = os.path.join(APPS, app, 'hud', 'fonts')
        os.makedirs(out, exist_ok=True)
        print(app)
        for spec in FONTS[app]:
            bake(out, *spec)
        bake_icons(out, 'icons', 28)
        bake_icons(out, 'icons_l', 32)
