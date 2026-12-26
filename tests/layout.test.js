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
    [visible.CAMERA, GEAR, visible.BELT, [hole[0], hole[1], hole[0] + hole[2], hole[1] + hole[3]]].forEach((b) => assert(!hit(w, b), w.id + ' on ' + b));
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
    coolant: '120', ambient: '+40', time: '12:08', ampmLc: 'pm', 'u:speedLc': 'km/h', 'u:distLc': 'km', 'u:temp': '°C' };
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
// one icon family, numbers in the M-like face, words in the plain one
assert(!W.some((w) => w.type === 'icon'), 'no hand-drawn icons');
assert.deepStrictEqual(['dial_b_icon', 'dial_f_icon', 'dial_w_icon', 'dial_o_icon', 'range_icon'].map((i) => by(i).text), ['b', 'g', 't', 'o', 'g']);
texts.forEach((w) => assert(/^(icons|icons_l|n_big|n_scale|n_small|w_label|w_unit|w_strip)$/.test(w.font), w.id + ' font ' + w.font));
['speed', 'gear'].forEach((i) => assert.strictEqual(by(i).font, 'n_big'));
assert.strictEqual(texts.filter((w) => w.text === '{{coolant}}°' || w.text === '{{oil}}°').length, 2, 'water and oil in figures');
assert(!texts.some((w) => /BATT|WATER|FUEL/.test(w.text)), 'logos, not words');
assert.deepStrictEqual(texts.filter((w) => w.y > 660 && /\{\{(?!u:|ampm)/.test(w.text)).map((w) => w.text), ['{{time}}', '{{range}}', '{{ambient}}']);
// battery and oil in the top corners: their arcs and figures between the hood's edge and the contour, clear of both
{
    const m = by('mview'), T = m.dialTop, r = m.dial[2];
    assert.strictEqual(T.length, 4);
    for (let i = 0; i <= 20; i++) {
        const a = (T[2] + T[3] * i / 20) * Math.PI / 180, x = T[0] - r * Math.cos(a), y = T[1] - r * Math.sin(a);
        assert(y > visible.hoodY(x) + 10 && y > visible.hoodY(1920 - x) + 10, 'under the hood at ' + x + ',' + y);
    }
    ['dial_b', 'dial_b_icon'].forEach((k) => { const w = by(k), o = by(k.replace('_b', '_o')); assert.strictEqual(o.x, 1920 - w.x - w.w); assert.strictEqual(o.y, w.y); });
    ['dial_b', 'dial_o', 'dial_b_icon', 'dial_o_icon'].forEach((k) => { const w = by(k); [w.x, w.x + w.w].forEach((x) => assert(w.y > visible.hoodY(x), k + ' under the hood')); });
    assert(by('dial_b').y < by('dial_f').y && by('dial_o').y < by('dial_w').y);
}
console.log('layout: ok');
process.exit(0);
