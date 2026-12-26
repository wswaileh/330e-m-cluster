#!/usr/bin/env python3
"""Draw the 330e M view's dials once, here, as pictures: hud/art/<name>.json (run after tools/m330e_scale.py or bake_fonts.py).

    UV_CACHE_DIR=... uv run --no-project --with numpy python tools/bake_art.py

Up to 0.1.2 a shader worked the whole outline out for every pixel of the cluster, every frame; on a real car that made
the instrument cluster restart. Now the car only looks a picture up, and adds what moves (shaders.js mview).

One picture of a single channel (the kind of texture the glyph atlases are): the left dial, SIZE px from the panel's top
left corner, and the right one mirrored onto it. In it, two across:
  the speed side unlit (panel, line, marks, numbers, small dials' rims), and its metal, lit
  the revs' two, mirrored
and under them, at half size: where the needle's colour glows, the needle's strip, the redline's strip, the small dials'
coloured ends.
dials.json for km/h, dials_us.json for mph. Everything is grey (0..1): the colours are the shader's.
"""
import base64, json, os, zlib
import numpy as np

HUD = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'apps', 'm330e_cluster', 'hud')
SIZE = W, H = 790, 648
RAIL, DEEP = 20.0, 112.0                      # px in from the line: the metal's own white line, the track's inner edge (m330e_scale.py TRACK)
EDGE_R = 80.0                                 # that edge's roundness at the corners (m330e_scale.py EDGE_R)
KM, MPH, RPM = (13, 2), (10, 2), (7, 2)       # numbered marks, steps per number

WIDGETS = json.load(open(os.path.join(HUD, 'layouts', 'm330e.json')))['widgets']
M = WIDGETS[0]
assert M['type'] == 'mview'
X, Y = np.meshgrid(np.arange(W) + 0.5, np.arange(H) + 0.5)
clip = lambda a: np.clip(a, 0.0, 1.0)
cov = lambda d: clip(0.5 - d)
smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(clip((x - a) / (b - a)))
over = lambda c, v, a: c + (v - c) * clip(a)


def outline():
    """For every pixel: s, the arc length from the flank of the nearest point of the line, and sd, px in from it (+ inside);
    sr, the arc length where the line from the focus through the pixel meets the outline, and px across that line per px of sr."""
    best, s, sd = np.full(X.shape, 1e6), np.zeros(X.shape), np.zeros(X.shape)
    sr, kr, sl = np.full(X.shape, -1e4), np.ones(X.shape), np.zeros(X.shape)
    fx, fy = X - M['focus'][0], Y - M['focus'][1]
    fl = np.maximum(np.hypot(fx, fy), 1e-3)
    fx, fy = fx / fl, fy / fl
    acc = 0.0
    for (ax, ay), (bx, by), (cx, cy, r, turn) in zip(M['path'], M['path'][1:], M['arcs']):
        if r:
            a0 = np.arctan2(ay - cy, ax - cx)
            rel = np.arctan2((ax - cx) * (Y - cy) - (ay - cy) * (X - cx), (ax - cx) * (X - cx) + (ay - cy) * (Y - cy))
            h = clip(rel / turn)
            ux, uy = np.cos(a0 + turn * h), np.sin(a0 + turn * h)
            nx, ny, tx, ty, along, n = cx + ux * r, cy + uy * r, -uy, ux, turn * r * h, turn * r
            mx, my = M['focus'][0] - cx, M['focus'][1] - cy
            mb = mx * fx + my * fy
            di = mb * mb - (mx * mx + my * my) + r * r
            ht = np.where(di > 0, np.sqrt(np.maximum(di, 0)) - mb, -1.0)
            px, py = mx + fx * ht, my + fy * ht
            hh = np.arctan2((ax - cx) * py - (ay - cy) * px, (ax - cx) * px + (ay - cy) * py) / turn
            ex, ey = -py / r, px / r
        else:
            n = np.hypot(bx - ax, by - ay)
            tx, ty = np.full(X.shape, (bx - ax) / n), np.full(X.shape, (by - ay) / n)
            h = clip(((X - ax) * tx + (Y - ay) * ty) / n)
            nx, ny, along = ax + (bx - ax) * h, ay + (by - ay) * h, h * n
            den = fx * (by - ay) - fy * (bx - ax)
            den = np.where(np.abs(den) < 1e-6, 1e-6, den)
            gx, gy = ax - M['focus'][0], ay - M['focus'][1]
            hh, ht = (gx * fy - gy * fx) / den, (gx * (by - ay) - gy * (bx - ax)) / den
            ex, ey = tx, ty
        dx, dy = X - nx, Y - ny
        dist = np.hypot(dx, dy)
        near = dist < best
        best = np.where(near, dist, best)
        s = np.where(near, acc + along, s)
        sd = np.where(near, tx * dy - ty * dx, sd)
        hit = (ht > 0) & (hh >= -0.003) & (hh <= 1.003)
        sr = np.where(hit, acc + hh * n, sr)
        kr = np.where(hit, np.abs(fx * ey - fy * ex) * fl / np.maximum(ht, 1e-3), kr)
        sl = np.where(hit, ht - fl, sl)
        acc += n
    return best, s, sd, sr, kr, sl


best, S, sd, SR, kr, sl = outline()
s0, s1 = M['scale']
near = best < 200
within = cov((SR - s1) * kr) * cov((s0 - SR) * kr) * (SR > 0)
nearly = cov((SR - s1) * kr - 4) * (SR > 0)                # up to the last mark, with room for the needle
# the panel's edge: round at the corners, where sd's own comes to a point
pd = sd.copy()
for cx, cy, dx, dy in M['inner']:
    qx, qy = X - cx, Y - cy
    ql = np.hypot(qx, qy)
    pd = np.where((sd > 60) & (qx * dx + qy * dy > ql), DEEP + EDGE_R - ql, pd)


# the small dials stand on the outline itself: a rim its own way from the line, their scale along it
q = M['small']
SMALL = [{'d': q['gap'] + sd, 'f': (S - q[k]) / q['long'], 'at': (sd < -14) & (sd > -q['gap'] - 3) & (np.abs(S - q[k] - q['long'] / 2) < q['long'] / 2 + 6) & (X < 330)} for k in ('top', 'low')]
in_small = SMALL[0]['at'] | SMALL[1]['at']


def text(c, us, right):
    """The texts that never change, as shared/hud_text.js sets them, over the picture of one side."""
    page = np.zeros((H, 1920))
    grey = {'fg': 1.0, 'soft': 0.67, 'dim': 0.51}
    for w in WIDGETS:
        if not w.get('baked') or w.get('toggle') == ('!units=us' if us else 'units=us') or (w['x'] > 960) != right: continue
        font = json.load(open(os.path.join(HUD, 'fonts', w['font'] + '.json')))
        ink = np.frombuffer(base64.b64decode(font['alpha']), np.uint8).reshape(font['height'], font['width'])
        t, gap = w['text'].replace('{{u:speedLc}}', 'mph' if us else 'km/h'), w.get('spacing', 0)
        assert '{' not in t, w['id']
        wide = sum(font['glyphs'][ch]['advance'] for ch in t) + gap * (len(t) - 1)
        pen = w['x'] + {'left': 0, 'right': w['w'] - wide, 'center': np.floor((w['w'] - wide) / 2 + 0.5)}[w['align']]
        for ch in t:
            g = font['glyphs'][ch]
            x, y = int(np.floor(pen + g['ox'] + 0.5)), w['y']
            here = page[y:y + g['h'], x:x + g['w']]
            np.maximum(here, ink[g['y']:g['y'] + g['h'], g['x']:g['x'] + g['w']] / 255 * grey[w['color']], out=here)
            pen += g['advance'] + gap
    return np.maximum(c, page[:, ::-1][:, :W] if right else page[:, :W])


def seg(ax, ay, bx, by, down=0):
    dx, dy = bx - ax, by - ay
    t = clip(((X - ax) * dx + (Y - down - ay) * dy) / (dx * dx + dy * dy))
    return np.hypot(X - ax - dx * t, Y - down - ay - dy * t)


def unlit(numbers, steps):
    (tX, tY), (mX, mY), (bX, bY) = M['panel'][:3]
    up = Y < mY
    slope = np.where(up, (mX - tX) / (mY - tY), (bX - mX) / (bY - mY))
    inner = (np.where(up, tX + (Y - tY) * slope, mX + (Y - mY) * slope) - X) / np.hypot(1, slope)
    c = 0.052 - 0.022 * clip((X - 180) / 470)
    c = c * clip(inner + 0.5) * smooth(DEEP - 0.7, DEEP + 0.7, pd) * (Y >= tY) * (sd > 0)
    foot, (ex, ey, bend) = M['path'][0], M['step']
    ends = cov(S - s1 - 3.5) * near * (X <= foot[0])
    c = over(c, 0.8, cov(np.abs(sd + 6) - 0.6) * ends * 0.55)
    c = over(c, 0.96, cov(np.abs(sd) - 1.5) * ends)
    # the step up by the map, fading out (the picture ends at x 790)
    fade = (1 - smooth(bend - 6, W - 4, X)) * (X > foot[0] - 2)
    c = over(c, 0.8, cov(np.minimum(seg(*foot, bend, ey, 6), seg(bend, ey, ex, ey, 6)) - 0.6) * fade * 0.55)
    c = over(c, 0.96, cov(np.minimum(seg(*foot, bend, ey), seg(bend, ey, ex, ey)) - 1.5) * fade)
    stp = (s1 - s0) / (numbers * steps)
    k = np.floor((S - s0) / stp + 0.5)
    al = np.abs(S - s0 - k * stp)
    ok = (k >= 0) & (k <= numbers * steps) & (sd > 0) & near
    big = np.mod(k, steps) < 0.5
    w = 3.8 - sd * 0.1
    c = over(c, 0.96, np.where(big, cov(al - w) * cov(sd - 13), cov(al - 0.9) * cov(sd - 7.5)) * ok)
    c = over(c, 0.0, cov(al - w + 2) * cov(sd - 10.5) * big * ok)
    # from each notch a thin light towards its number
    kk = np.floor((SR - s0) / (stp * steps) + 0.5)
    lx_ = clip((sd - 14) / 46)
    c = over(c, 0.8, cov(np.abs(SR - s0 - kk * stp * steps) * kr - (1.3 - 0.9 * lx_)) * (1 - lx_) * 0.75 * (1 - smooth(0.62, 0.86, kk / numbers)) * (kk >= 0) * (kk <= numbers) * (sd > 14) * near)
    for q in SMALL:       # the small dials' rims with their three marks
        long = M['small']['long']
        c = np.where(q['at'], over(c, 0.8, cov(np.abs(q['d']) - 1.0) * cov((np.abs(q['f'] - 0.5) - 0.5) * long - 0.7) * 0.8), c)
        for j in range(3): c = np.where(q['at'], over(c, 0.8, cov(np.abs(q['f'] - j * 0.5) * long - 0.7) * cov(np.abs(q['d'] - 4) - 4)), c)
    return c, al


def lit(numbers, steps):
    stp = (s1 - s0) / (numbers * steps)
    # it reaches less far in along the bottom, where the scale starts
    g = (1 - clip((sd - RAIL) / ((DEEP - RAIL) * (0.5 + 0.5 * smooth(s0 - 60, s0 + 330, SR))))) ** 1.25
    m = (SR - s0) / stp
    e = (m - np.floor(m + 0.5)) * stp * kr
    seam = m >= 0.5
    c = 0.64 * (0.96 + 0.08 * np.mod(m, 1)) * g * (1 - 0.45 * cov(np.abs(e) - 0.6) * seam) + 0.13 * g * cov(np.abs(e - 1.6) - 0.6) * seam
    c = over(c, 0.96, cov(np.abs(sd - RAIL) - 1.5) + 0.5 * g * cov(np.abs((SR - s0) * kr - 1) - 0.8))
    c = c * cov(RAIL - sd - 1.5) * cov(sd - DEEP) * within * near
    for q in SMALL:       # and the small dials' metal
        x = clip((q['d'] - 6) / 20)
        metal = over(0.5 * (1 - x) ** 1.4, 0.93, cov(np.abs(q['d'] - 6) - 0.8) * 0.8) * cov(6 - q['d']) * cov(q['d'] - 26) * (q['f'] >= 0) * (q['f'] <= 1)
        c = np.where(q['at'], metal, c)
    return c


nx = clip((sd - 12) / (DEEP - 12))
needle = cov(13 - sd) * cov(pd - DEEP + 1) * (1 - smooth(112, 128, sl)) * (1 - 0.25 * nx) * nearly * near * (sd > 0)
for q in SMALL: needle = np.where(q['at'], cov(4 - q['d']) * cov(q['d'] - 24) * (1 - 0.5 * clip((q['d'] - 6) / 20)), needle)
dots = 1 - smooth(1.0, 2.2, np.hypot(np.mod(X, 6) - 3, np.mod(Y, 6) - 3))
glow = 0.5 * cov(sd - RAIL + 2) * cov(2 - sd)
glow = np.maximum(glow, np.where(pd > DEEP - 2, 0.75 * cov(np.abs(pd - DEEP) - 0.8) + (pd > DEEP) * np.exp((DEEP - pd) / 24) * (0.34 + 0.4 * dots), 0))
glow = glow * nearly * near * (sd > 0)


# the rims' coloured ends: 0.45 where they start, 1 where they stop (petrol, charge: only the start; the shader's colours)
ends = np.zeros(X.shape)
for q in SMALL: ends = np.where(q['at'] & (q['d'] < 10), np.where(q['f'] < 0.13, 0.45, np.where(q['f'] > 0.86, 1.0, 0.0)), ends)


def half(c): return c.reshape(H // 2, 2, W // 2, 2).mean(axis=(1, 3))


def save(name, us):
    rpm, al = unlit(*RPM)
    red = cov(np.abs(sd - 6) - 2.6) * cov(6.5 - al) * (S <= s1) * near
    big = np.vstack([np.hstack([text(unlit(*(MPH if us else KM))[0], us, False), lit(*(MPH if us else KM))]), np.hstack([text(rpm, us, True), lit(*RPM)])])
    low = np.hstack([half(glow), half(needle), half(red), half(ends)])
    px = np.round(clip(np.vstack([big, low])) * 255).astype(np.uint8)
    assert max(px.shape) <= 2048
    z = base64.b64encode(zlib.compress(px.tobytes(), 9)).decode('ascii')
    with open(os.path.join(HUD, 'art', name + '.json'), 'w') as f:
        json.dump({'w': px.shape[1], 'h': px.shape[0], 'partW': W, 'partH': H, 'z': z}, f, separators=(',', ':'))
    print('%-9s %dx%d, %.2f MB, packed %.2f MB' % (name, px.shape[1], px.shape[0], px.size / 1e6, len(z) / 1e6))


if __name__ == '__main__':
    os.makedirs(os.path.join(HUD, 'art'), exist_ok=True)
    save('dials', False)
    save('dials_us', True)
