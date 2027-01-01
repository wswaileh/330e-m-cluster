'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..'), dir = path.join(root, 'apps/m330e_cluster');
const app = JSON.parse(fs.readFileSync(path.join(dir, 'app.json'), 'utf8'));
const set = (k) => { const s = app.settings.find((x) => x.key === k); assert(s, 'setting ' + k); return s; };

assert.strictEqual(app.id, 'm330e_cluster');
assert.strictEqual(app.title, '330e M Cluster');
assert.strictEqual(app.version, '0.3.4');
assert.strictEqual(app.config.target, 'panel');
assert.deepStrictEqual(set('hudLayout').options.map((o) => o[0]), ['off', 'm330e']);
// nothing is drawn, and nothing starts with the car, until the driver says so; also on a car that saved the old defaults
[['hudLayout', 'off'], ['byMode', false], ['autoStart', false]].forEach((r) => { assert.strictEqual(set(r[0]).default, r[1], r[0]); assert(set(r[0]).reset >= 1, r[0]); });
['inComfort', 'inSport', 'inEco'].forEach((k) => assert.strictEqual(set(k).default, 'm330e', k));
['inHybrid', 'inElectric'].forEach((k) => assert.strictEqual(set(k).default, 'same', k));
['inComfort', 'inSport', 'inEco'].forEach((k) => assert.deepStrictEqual(set(k).options.map((o) => o[0]), ['off', 'm330e'], k));
['inHybrid', 'inElectric'].forEach((k) => assert.deepStrictEqual(set(k).options.map((o) => o[0]), ['same', 'off', 'm330e'], k));
assert.strictEqual(set('units').default, 'metric');
assert.strictEqual(set('cameraNotch').default, true);
assert.strictEqual(set('mapInTheme').default, true);
assert.strictEqual(set('holiday').default, 'off');
assert.strictEqual(set('tankLitres').default, 40);
assert(!app.settings.some((s) => s.key === 'rangeMeaning'), 'one range, the car\'s: nothing to choose');
assert.strictEqual(set('timeZone').default, 10013);
assert.strictEqual(set('clock').default, '24h');
assert.strictEqual(set('demo').default, 'off');
assert.strictEqual(set('needles').default, 'smooth'); assert.deepStrictEqual(set('needles').options.map((o) => o[0]), ['smooth', 'mview', 'quick']);
assert(/settings: \[.*'needles'/.test(fs.readFileSync(path.join(dir, 'main.js'), 'utf8')), 'needle movement on the page');
// the figures are plain white, day and night; the car dims its own display
assert.strictEqual(set('nightDim').default, 'off'); assert(set('nightDim').reset >= 1);
assert.deepStrictEqual(require('../shared/hud_themes').THEMES.m330e.fg, [255, 255, 255, 255]);
assert(/tabs: \['look', 'map', 'alerts', 'settings'\]/.test(fs.readFileSync(path.join(dir, 'main.js'), 'utf8')), 'only the tabs this cluster uses');
app.shared.forEach((f) => assert(fs.existsSync(path.join(root, 'shared', f)), f));
assert.deepStrictEqual(fs.readdirSync(path.join(root, 'apps')), ['m330e_cluster']);

// every layout offered is there, with every font it names
const hud = path.join(dir, 'hud');
assert.deepStrictEqual(fs.readdirSync(path.join(hud, 'layouts')), ['m330e.json'], 'no calibration screens');
['m330e'].forEach((l) => {
    const d = JSON.parse(fs.readFileSync(path.join(hud, 'layouts', l + '.json'), 'utf8'));
    d.widgets.forEach((w) => { if (w.font) assert(fs.existsSync(path.join(hud, 'fonts', w.font + '.json')), l + ' font ' + w.font); });
});
// the car's log keeps warnings and errors only
{
    const src = fs.readFileSync(path.join(root, 'kit/runtime/mgu.js'), 'utf8'), a = src.indexOf('const log = {};'), b = src.indexOf('\n});', a) + 4, got = [];
    const make = (env) => new Function('sdkLog', 'SPEC', 'fileLog', 'process', src.slice(a, b) + 'return log;')({ error() { got.push('sdk'); }, warn() { got.push('sdk'); }, info() { got.push('sdk info'); }, debug() {} }, { id: 'x' }, (l) => got.push(l), { env });
    const log = make({}); log.info('a'); log.debug('a'); assert.deepStrictEqual(got, []); log.warn('a'); log.error('a'); assert.deepStrictEqual(got, ['sdk', 'WARN', 'sdk', 'ERROR']);
}
console.log('app: ok');
