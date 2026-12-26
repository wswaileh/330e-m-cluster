'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..'), dir = path.join(root, 'apps/m330e_cluster');
const app = JSON.parse(fs.readFileSync(path.join(dir, 'app.json'), 'utf8'));
const set = (k) => { const s = app.settings.find((x) => x.key === k); assert(s, 'setting ' + k); return s; };

assert.strictEqual(app.id, 'm330e_cluster');
assert.strictEqual(app.title, '330e M Cluster');
assert.strictEqual(app.version, '0.1.1');
assert.strictEqual(app.config.target, 'panel');
assert.deepStrictEqual(set('hudLayout').options.map((o) => o[0]), ['off', 'm330e', 'grid', 'mapcal']);
['hudLayout', 'inComfort', 'inSport', 'inEco'].forEach((k) => assert.strictEqual(set(k).default, 'm330e', k));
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
assert(/tabs: \['look', 'map', 'alerts', 'settings'\]/.test(fs.readFileSync(path.join(dir, 'main.js'), 'utf8')), 'only the tabs this cluster uses');
app.shared.forEach((f) => assert(fs.existsSync(path.join(root, 'shared', f)), f));
assert.deepStrictEqual(fs.readdirSync(path.join(root, 'apps')), ['m330e_cluster']);

// every layout offered is there, with every font it names
const hud = path.join(dir, 'hud');
['m330e', 'grid', 'mapcal'].forEach((l) => {
    const d = JSON.parse(fs.readFileSync(path.join(hud, 'layouts', l + '.json'), 'utf8'));
    d.widgets.forEach((w) => { if (w.font) assert(fs.existsSync(path.join(hud, 'fonts', w.font + '.json')), l + ' font ' + w.font); });
});
console.log('app: ok');
