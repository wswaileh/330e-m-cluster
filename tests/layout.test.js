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
    if ((us(a) && metric(b)) || (us(b) && metric(a)) || (/^kw_(out|in)$/.test(a.id) && /^kw_(out|in)$/.test(b.id))) return;
    assert(!hit(a, [b.x, b.y, b.x + b.w, b.y + b.h]), a.id + ' over ' + b.id);
}));
assert.deepStrictEqual(texts.filter(metric).map((w) => w.text), ['0', '30', '60', '90', '120', '150', '180', '210', '240']);
assert.deepStrictEqual(texts.filter((w) => /^rpm\d$/.test(w.id)).map((w) => w.text), ['0', '1', '2', '3', '4', '5', '6', '7']);

// the longest text each widget can show fits it, in glyphs its font has
const LONG = { speed: '240', gear: 'D8', mode: 'SPORT INDIVIDUAL', oil: '120', kwOut: 'z', kwIn: 'z', hvSoc: '100', evRange: '188', fuelRange: '888', totalRange: '888', fuelPct: '100', hvKw: '-88',
    hvTemp: '-20', coolant: '120', ambient: '+40', rangeNote: 'RANGE', time: '12:08', ampmLc: 'pm', 'u:speedLc': 'km/h', 'u:distLc': 'km', 'u:temp': '°C' };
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
['hvSoc', 'evRange', 'fuelPct', 'fuelRange', 'totalRange', 'rangeNote', 'hvKw', 'hvTemp', 'ambient', 'mode'].forEach((t) => assert(used.indexOf('{{' + t + '}}') >= 0, t));
assert.strictEqual(layout.mapLive, true);
const T = (themes.THEMES || themes)[layout.theme];
texts.forEach((w) => assert(Array.isArray(T[w.color || 'fg']), w.id + ' colour ' + w.color));
assert.strictEqual(by('ev_icon').color, 'ev'); assert.strictEqual(by('fuel_icon').color, 'petrol'); assert.strictEqual(by('kw_in').color, 'charge');
// one icon family, numbers in the M-like face, words in the plain one
assert(!W.some((w) => w.type === 'icon'), 'no hand-drawn icons');
assert.deepStrictEqual(['ev_icon', 'fuel_icon', 'hvtemp_icon', 'dial_b_icon', 'dial_f_icon', 'dial_w_icon', 'dial_o_icon'].map((i) => by(i).text), ['b', 'g', 't', 'b', 'g', 't', 'o']);
texts.forEach((w) => assert(/^(icons|icons_l|n_big|n_scale|n_small|w_label|w_unit)$/.test(w.font), w.id + ' font ' + w.font));
['speed', 'gear'].forEach((i) => assert.strictEqual(by(i).font, 'n_big'));
assert.strictEqual(texts.filter((w) => w.text === '{{coolant}}°' || w.text === '{{oil}}°').length, 2, 'water and oil in figures');
assert(!texts.some((w) => /BATT|WATER|FUEL/.test(w.text)), 'logos, not words');
assert.deepStrictEqual(texts.filter((w) => w.y > 660 && /\{\{(?!u:|ampm)/.test(w.text)).map((w) => w.text), ['{{time}}', '{{totalRange}}', '{{ambient}}']);
assert.strictEqual(by('mview').dialTop.length, 2);
console.log('layout: ok');
process.exit(0);
