#!/usr/bin/env python3
"""The 330e M view's contour and scale numbers, from one description (run after changing it: python3 tools/m330e_scale.py).

The contour is a chain of arcs. The shader (shaders.js mview) places the needle, the lit track and the
marks by arc length along it, from START to END; the numbers here are placed from the same arc length, from their mark
towards FOCUS, like the needle. So a value has one place, whatever shows it. The rev side is the mirror image.
"""
import json, math, os

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'apps', 'm330e_cluster', 'hud')
# From a photo of an M3's cluster (design/reference-m3.png next to the repo): its outline traced and fitted with arcs that
# run into each other without a kink (0.7 px off on average). BMW's sides are not straight but very slightly bowed, between
# tight corners. FOOT to BOTTOM is the bottom line; then (radius, degrees turned) from arc to arc; then straight to TOP_X
FOOT, BOTTOM = (712, 636), (315, 636)
ARCS = [(105, 44.5), (423, 13.1), (828, 12.3),      # the lower corner, the lower side
        (130, 61.7),                                # the corner on the flank
        (750, 16.1), (365, 27.3)]                   # the upper side, the shoulder
TOP_X = 742
# the four small dials: outside the line, their rim GAP px from it, LONG px along it, FROM px up and down from the flank
# (far enough up to clear BMW's parking brake light, shared/visible.js BRAKE)
GAP, LONG, FROM = 40, 150, 112
TRACK, EDGE_R = 112, 80        # the track's depth (DEEP in the shader), its inner edge's roundness at the corners
STEP = [850, 613, 742]         # the step up by the map: its inner end x, y and where it starts down to FOOT
START_X, END_X = 430, 698      # 0 on the bottom line, the top mark on the last piece
FOCUS = [816, 320]             # the needle, the lit track's end and its seams all point here, as BMW's do


def contour():
    pts, arcs, h = [FOOT, BOTTOM], [[0, 0, 0, 0]], math.pi       # h: the heading, clockwise on screen
    for r, deg in ARCS:
        (x, y), a = pts[-1], math.radians(deg)
        c = (x - r * math.sin(h), y + r * math.cos(h))
        h += a
        arcs.append([round(c[0], 3), round(c[1], 3), r, round(a, 6)])
        pts.append((c[0] + r * math.sin(h), c[1] - r * math.cos(h)))
    pts.append((TOP_X, pts[-1][1] + (TOP_X - pts[-1][0]) * math.tan(h)))
    arcs.append([0, 0, 0, 0])
    assert len(pts) == 9       # the shader's arrays
    return [[round(x, 3), round(y, 3)] for x, y in pts], arcs


def inner_corners(arcs):
    """The track's inner edge would come to a point behind the two tight corners; there it follows a circle of EDGE_R
    instead: for each, its centre x, y and the direction it faces / the cosine of half its turn (the shader's test)."""
    out, h = [], math.pi
    for g in arcs[1:-1]:
        if g[2] < 200:
            half, d = g[3] / 2, h + g[3] / 2 - math.pi / 2       # d: from the centre towards the corner
            k = (TRACK + EDGE_R - g[2]) / math.cos(half)
            out.append([round(v, 4) for v in (g[0] - math.cos(d) * k, g[1] - math.sin(d) * k, math.cos(d) / math.cos(half), math.sin(d) / math.cos(half))])
        h += g[3]
    return out


def at(path, arcs, s):
    """Point and inward normal at arc length s."""
    for i, g in enumerate(arcs):
        a, b = path[i], path[i + 1]
        n = abs(g[2] * g[3]) if g[2] else math.dist(a, b)
        if s <= n or i == len(arcs) - 1:
            k = s / n
            if g[2]:
                th = math.atan2(a[1] - g[1], a[0] - g[0]) + g[3] * k
                d = 1 if g[3] > 0 else -1
                return g[0] + g[2] * math.cos(th), g[1] + g[2] * math.sin(th), -math.cos(th) * d, -math.sin(th) * d
            tx, ty = (b[0] - a[0]) / n, (b[1] - a[1]) / n
            return a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, -ty, tx
        s -= n


def length_at_x(path, arcs, i, x):
    """Arc length where the straight piece i passes x."""
    s = sum(abs(g[2] * g[3]) if g[2] else math.dist(path[k], path[k + 1]) for k, g in enumerate(arcs[:i]))
    a, b = path[i], path[i + 1]
    return s + math.dist(a, b) * (x - a[0]) / (b[0] - a[0])


def main():
    file = os.path.join(ROOT, 'layouts', 'm330e.json')
    d = json.load(open(file))
    font = json.load(open(os.path.join(ROOT, 'fonts', 'n_scale.json')))
    path, arcs = contour()
    straight = [i for i, g in enumerate(arcs) if not g[2]]
    s0, s1 = round(length_at_x(path, arcs, straight[0], START_X), 2), round(length_at_x(path, arcs, straight[-1], END_X), 2)
    m = next(w for w in d['widgets'] if w['id'] == 'mview')
    m.update(path=path, arcs=arcs, scale=[s0, s1], focus=FOCUS, step=STEP, inner=inner_corners(arcs))
    flank = min((at(path, arcs, k / 4)[0], k / 4) for k in range(int(4 * s1)))[1]
    m.update(small={'gap': GAP, 'long': LONG, 'top': round(flank + FROM, 2), 'low': round(flank - FROM - LONG, 2)})
    for old in ('dial', 'dialAng', 'dialTop'): m.pop(old, None)
    by = {w['id']: w for w in d['widgets']}
    for top, low in (('b', 'f'), ('o', 'w')):
        for s, k in ((flank + FROM + LONG + 17, top), (flank - FROM - LONG - 24, low)):       # the icon past the arc's far end
            x, y, nx, ny = at(path, arcs, s)
            w = by['dial_%s_icon' % k]
            cx = x - nx * (GAP - 14)
            w['x'], w['y'] = round((1920 - cx if top == 'o' else cx) - w['w'] / 2), round(y - ny * (GAP - 14) - w['h'] / 2)
        for k, up in ((top, -28), (low, 28)):                                                 # the figures beside the flank
            w, y = by['dial_' + k], at(path, arcs, flank)[1]
            w['x'], w['y'] = (1920 - 44 if top == 'o' else 44) - w['w'] // 2, round(y + up - w['h'] / 2)
    for w in d['widgets']:
        for name, count in (('spd_us', 10), ('spd_km', 13), ('rpm', 7)):
            k = w['id'][len(name):]
            if not w['id'].startswith(name) or not k.isdigit(): continue
            ink = sum(font['glyphs'][c]['advance'] + w.get('spacing', 0) for c in w['text'])
            x, y, nx, ny = at(path, arcs, s0 + (s1 - s0) * int(k) / count)
            hw, hh = ink / 2, (font['cellHeight'] - 4) / 2
            f = int(k) / count
            # how far in: close under the top line, further from the bottom one, furthest on the flank (as in the photo)
            off = 62 * nx * nx + (36 if ny > 0 else 52) * ny * ny + math.hypot(nx * hw, ny * hh)
            rx, ry = FOCUS[0] - x, FOCUS[1] - y
            along = off * (rx * -ny + ry * nx) / (rx * nx + ry * ny)      # sideways, so it lies towards FOCUS
            along *= min(1, (1 - f) * 0.95)                               # straight under its mark at the top end
            cx, cy = x + nx * off - ny * along, y + ny * off + nx * along
            cx = min(cx, 742 - math.ceil(hw + 1))                         # clear of the driver camera
            if name == 'rpm': cx = 1920 - cx
            w['w'], w['h'] = 2 * math.ceil(hw + 1), font['cellHeight']
            w['x'], w['y'] = round(cx - w['w'] / 2), round(cy - w['h'] / 2)
    raw = json.dumps(d, indent=2, ensure_ascii=False)
    open(file, 'w').write(raw + ('\n' if open(file).read().endswith('\n') else ''))
    print('contour', len(path), 'points; scale', s0, s1)


if __name__ == '__main__':
    main()
