'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const visible = require('../shared/visible');
const themes = require('../shared/hud_themes');
const layout = JSON.parse(fs.readFileSync(path.join(root, 'apps/m330e_cluster/hud/layouts/m330e.json'), 'utf8'));
const W = layout.widgets, texts = W.filter((w) => w.type === 'text'), by = (id) => W.find((w) => w.id === id);
const hit = (w, b) => w.x < b[2] && w.x + w.w > b[0] && w.y < b[3] && w.y + w.h > b[1];
const font = (n) => JSON.parse(fs.readFileSync(path.join(root, 'apps/m330e_cluster/hud/fonts', n + '.json'), 'utf8'));

require('./stage')();                                    // builds; the packed app is what loads the layout below
const Layouts = require('../dist/m330e_cluster/source/javascript/layouts');
new Layouts(path.join(root, 'dist'), { warn() {}, info() {}, error() {} }, [1920, 720]).load('m330e');
assert.deepStrictEqual(visible.check(W, 'panel').filter((s) => !/^(mview|strip_cover)/.test(s)), []);

const hole = by('mview').hole, GEAR = [1380, 660, 1460, 720];
W.filter((w) => ['text', 'icon', 'stripe'].indexOf(w.type) >= 0).forEach((w) => {
    [visible.CAMERA, GEAR, visible.BELT, visible.BRAKE, [hole[0], hole[1], hole[0] + hole[2], hole[1] + hole[3]]].forEach((b) => assert(!hit(w, b), w.id + ' on ' + b));
});
W.filter((w) => w.type === 'fill').forEach((w) => assert(!hit(w, GEAR), w.id));

const us = (w) => w.toggle === 'units=us', metric = (w) => w.toggle === '!units=us';
texts.forEach((a, i) => texts.slice(i + 1).forEach((b) => {
    if ((us(a) && metric(b)) || (us(b) && metric(a))) return;
    assert(!hit(a, [b.x, b.y, b.x + b.w, b.y + b.h]), a.id + ' over ' + b.id);
}));
assert.deepStrictEqual(texts.filter(metric).map((w) => w.text), ['0', '20', '40', '60', '80', '100', '120', '140', '160', '180', '200', '220', '240', '260']);
assert.deepStrictEqual(texts.filter((w) => /^rpm\d$/.test(w.id)).map((w) => w.text), ['0', '1', '2', '3', '4', '5', '6', '7']);

// the longest text each widget can show fits it, in glyphs its font has
const LONG = { speed: '260', gear: 'D8', mode: 'SPORT INDIVIDUAL', oil: '120', hvSoc: '100', range: '888', fuelPct: '100',
    coolant: '120', ambient: '+40.5', time: '12:08', ampmLc: 'pm', 'u:speedLc': 'km/h', 'u:distLc': 'km', 'u:temp': '°C' };
texts.forEach((w) => {
    const s = w.text.replace(/\{\{([^}]+)\}\}/g, (_, t) => (t.indexOf('temp:') === 0 ? '300' : LONG[t] || assert.fail('no sample for ' + t))), g = font(w.font).glyphs;
    const all = [s, w.text.replace(/\{\{[^}]+\}\}/g, '--')];
    all.forEach((x) => {
        let px = 0;
        x.split('').forEach((ch) => { if (ch === ' ' && !g[' ']) { px += 10; return; } assert(g[ch] || x !== s, w.id + ' has no "' + ch + '"'); px += g[ch] ? g[ch].advance : 0; });
        px += (w.spacing || 0) * x.length;
        assert(px <= w.w, w.id + ' "' + x + '" is ' + px + ' px in ' + w.w);
    });
});
const used = JSON.stringify(texts);
['hvSoc', 'fuelPct', 'range', 'ambient', 'mode'].forEach((t) => assert(used.indexOf('{{' + t + '}}') >= 0, t));
assert.strictEqual(layout.mapLive, true);
const T = (themes.THEMES || themes)[layout.theme];
texts.forEach((w) => assert(Array.isArray(T[w.color || 'fg']), w.id + ' colour ' + w.color));
// one range, the car's own figure at the bottom as on BMW's cluster; no battery power or temperature
assert.strictEqual(used.split('{{range}}').length, 2);
assert(!/evRange|fuelRange|totalRange|rangeNote|hvKw|hvTemp|kwOut|kwIn/.test(used));
// one mapping: every scale number stands at its own value's place on the contour, towards the needle's focus
{
    const m = by('mview'), len = (i) => (m.arcs[i][2] ? Math.abs(m.arcs[i][2] * m.arcs[i][3]) : Math.hypot(m.path[i + 1][0] - m.path[i][0], m.path[i + 1][1] - m.path[i][1]));
    const at = (s) => {
        let i = 0; while (i < m.arcs.length - 1 && s > len(i)) s -= len(i++);
        const g = m.arcs[i], a = m.path[i], b = m.path[i + 1], k = s / len(i);
        if (!g[2]) return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, -(b[1] - a[1]) / len(i), (b[0] - a[0]) / len(i)];
        const th = Math.atan2(a[1] - g[1], a[0] - g[0]) + g[3] * k, d = Math.sign(g[3]);
        return [g[0] + g[2] * Math.cos(th), g[1] + g[2] * Math.sin(th), -Math.cos(th) * d, -Math.sin(th) * d];
    };
    assert.strictEqual(m.path.length, m.arcs.length + 1);
    [['spd_km', 260, false], ['spd_us', 200, false], ['rpm', 7, true]].forEach((r) => texts.filter((w) => w.id.indexOf(r[0]) === 0 && /\d$/.test(w.id)).forEach((w) => {
        const p = at(m.scale[0] + (m.scale[1] - m.scale[0]) * Number(w.text) / r[1]);
        const cx = w.x + w.w / 2, dx = (r[2] ? 1920 - cx : cx) - p[0], dy = w.y + w.h / 2 - p[1];
        // inside the rail's marks, and between the normal at its mark and the line to the focus (the needle's), never beyond
        const fx = m.focus[0] - p[0], fy = m.focus[1] - p[1], tang = (x, y) => (y * p[2] - x * p[3]) / (x * p[2] + y * p[3]), t = tang(dx, dy), T = tang(fx, fy);
        assert(dx * p[2] + dy * p[3] > 36, w.id + ' on its mark');
        assert(t >= Math.min(0, T) - 0.05 && t <= Math.max(0, T) + 0.05, w.id + ' beside its mark ' + t + ' ' + T);
    }));
}
// the small dials keep off the parking brake light (a car photo, Dec 31 2026), and 260 off the camera's trim
{
    const m = by('mview'), B = visible.BRAKE, len = (i) => (m.arcs[i][2] ? m.arcs[i][2] * m.arcs[i][3] : Math.hypot(m.path[i + 1][0] - m.path[i][0], m.path[i + 1][1] - m.path[i][1]));
    const out = (s, d) => {
        let i = 0; while (i < m.arcs.length - 1 && s > len(i)) s -= len(i++);
        const g = m.arcs[i], a = m.path[i], b = m.path[i + 1];
        if (!g[2]) { const k = len(i), x = (b[0] - a[0]) / k, y = (b[1] - a[1]) / k; return [a[0] + x * s + y * d, a[1] + y * s - x * d]; }
        const t = Math.atan2(a[1] - g[1], a[0] - g[0]) + s / g[2]; return [g[0] + (g[2] + d) * Math.cos(t), g[1] + (g[2] + d) * Math.sin(t)];
    };
    [m.small.top, m.small.low].forEach((from) => { for (let s = from - 3; s <= from + m.small.long + 3; s += 2) [14, 42].forEach((d) => {
        const p = out(s, d), x = 1920 - p[0]; assert(Math.hypot(Math.max(B[0] - x, 0, x - B[2]), Math.max(B[1] - p[1], 0, p[1] - B[3])) >= 18, 'a small dial by the brake light ' + p);
    }); });
    const w = by('spd_km13'); assert(w.x + w.w <= 742, '260 behind the camera');
}
// nothing where the driver camera's body hides it (y to about 146 in the middle, a 330e's photos of Dec 2026)
W.filter((w) => ['text', 'stripe'].indexOf(w.type) >= 0).forEach((w) => assert(!hit(w, [770, 0, 1150, 146]), w.id + ' behind the camera'));
// one icon family, numbers in the M-like face, words in the plain one
assert(!W.some((w) => w.type === 'icon'), 'no hand-drawn icons');
assert.deepStrictEqual(['dial_b_icon', 'dial_f_icon', 'dial_w_icon', 'dial_o_icon', 'range_icon'].map((i) => by(i).text), ['b', 'g', 't', 'o', 'r']);
texts.forEach((w) => assert(/^(icons|icons_l|icons_r|n_big|n_scale|n_small|w_label|w_unit|w_strip|w_stripu)$/.test(w.font), w.id + ' font ' + w.font));
['speed', 'gear'].forEach((i) => assert.strictEqual(by(i).font, 'n_big'));
assert.strictEqual(texts.filter((w) => w.text === '{{coolant}}°' || w.text === '{{oil}}°').length, 2, 'water and oil in figures');
assert(!texts.some((w) => /BATT|WATER|FUEL/.test(w.text)), 'logos, not words');
assert.deepStrictEqual(texts.filter((w) => w.y > 650 && /\{\{(?!u:|ampm)/.test(w.text)).map((w) => w.text), ['{{time}}', '{{range}}', '{{ambient}}']);
// the four small dials: one shape, the same way from the line and from the flank, mirrored, in sight, figures clear of the line
{
    const m = by('mview'), q = m.small, len = m.arcs.map((g, i) => (g[2] ? g[2] * g[3] : Math.hypot(m.path[i + 1][0] - m.path[i][0], m.path[i + 1][1] - m.path[i][1])));
    const line = (s, out) => {
        let i = 0; while (s > len[i]) s -= len[i++];
        const g = m.arcs[i], a = m.path[i], b = m.path[i + 1];
        if (!g[2]) return [a[0] + (b[0] - a[0]) * s / len[i] + (b[1] - a[1]) / len[i] * out, a[1] + (b[1] - a[1]) * s / len[i] - (b[0] - a[0]) / len[i] * out];
        const t = Math.atan2(a[1] - g[1], a[0] - g[0]) + g[3] * s / len[i];
        return [g[0] + (g[2] + out) * Math.cos(t), g[1] + (g[2] + out) * Math.sin(t)];
    };
    const total = len.reduce((a, b) => a + b, 0), flank = Array.from({ length: Math.floor(total) }, (_, s) => s).reduce((a, s) => (line(s, 0)[0] < line(a, 0)[0] ? s : a), 0);
    assert(Math.abs((q.top - flank) - (flank - q.low - q.long)) <= 2, 'as far above the flank as below it');
    [q.top, q.low].forEach((from) => { for (let i = 0; i <= 20; i++) {
        const p = line(from + q.long * i / 20, q.gap);
        assert(p[0] > 4 && p[1] < 650 && p[1] > visible.hoodY(p[0]) + 12 && p[1] > visible.hoodY(1920 - p[0]) + 12, 'out of sight at ' + p);
    } });
    ['dial_b', 'dial_f', 'dial_b_icon', 'dial_f_icon'].forEach((k) => { const w = by(k), o = by(k.replace('_b', '_o').replace('_f', '_w')); assert.strictEqual(o.x, 1920 - w.x - w.w); assert.strictEqual(o.y, w.y); });
    ['dial_b', 'dial_f'].forEach((k) => { const w = by(k), ink = 68; for (let s = 0; s < total; s += 4) { const p = line(s, 8); assert(!(p[1] > w.y - 2 && p[1] < w.y + w.h + 2 && p[0] < w.x + w.w / 2 + ink / 2 && p[0] > 0 && p[0] < 300), k + ' on the line'); } });
    assert(by('dial_b').y < by('dial_f').y && by('dial_o').y < by('dial_w').y);
}
console.log('layout: ok');
process.exit(0);
