'use strict';
// The whole engine when the cluster goes dark: the theme goes off, stays off, and is not sent again after a reconnect.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const real = Date.now;
let skip = 0;
Date.now = () => real() + skip;
const { hu, hud, dataDir } = require('./stage')({ hudLayout: 'm330e', byMode: false, autoStart: true });
const set = hu.ctx.settings, file = path.join(dataDir, 'draw_guard.json');
const saved = () => JSON.parse(fs.readFileSync(file, 'utf8'));
const speed = (v) => hu.feed('de.bmw.infotainment.vehicle.Vehicle2', 'statusCarSpeed2', { speedVehicleCentreOfGravity: v * 64 });
const types = () => Array.from(hud.widgets.values()).map((x) => x.w.type).filter((t, i, a) => a.indexOf(t) === i).sort();
const kept = () => hud.clients.reduce((n, c) => n + c.layers.size, 0);
const ready = () => hud.clients.forEach((c) => { c.ready = true; });
const shown = () => hud._layerRefs().forEach((r) => r.c.emit('layer', r.ref, 'shown', ''));
const pass = () => { ready(); shown(); skip += 600; hud._tick(); skip += 61000; hud._tick(); ready(); };

hud.started = true; hud.vstate.hold = () => false; hud.vstate.drop = () => false;
const gone = (st) => { hud.client.emit('target', 'panel', st || 'shown', '', ''); hud.client.emit('target', 'panel', 'unavailable', '', ''); };
ready(); hud._rebuild(); assert.strictEqual(kept(), 0, 'no speed from the car yet: not known to be parked');
speed(0); hud._tick(); hud._rebuild();
assert.deepStrictEqual(types(), ['mview'], 'first the dials alone'); assert.strictEqual(hud.mapLayout, false);
assert.strictEqual(hud._layerRefs().length, 1); assert(/Check 1 of 3/.test(hud.statusText()));
assert(hud.pixelBytes < 5 * 1048576);
// the car's photo of Dec 27 2026: drawn, but no word that it is shown. The page says so, the renderer is asked, and its status counts
{
    let asked = 0; const st = hud.client.status; hud.client.status = () => { asked++; };
    ready(); skip += 11000; hud._tick(); skip += 11000; hud._tick(); assert(asked >= 2, 'asked ' + asked);
    assert(/not counting/.test(hud.statusText()) && /no word/.test(hud.statusText()), hud.statusText());
    const line = (s) => 'layer 7 effect of ' + hud.client.app + ' on panel, content z 1: ' + s;
    hud.client.emit('status', line('waiting - target parked')); hud._tick(); assert.strictEqual(hud.drawGuard.stage(), 1); assert(/not counting/.test(hud.statusText()));
    hud.client.emit('status', line('shown')); skip += 600; hud._tick(); skip += 20000; hud._tick();
    assert(/20 of 60 s/.test(hud.statusText()), hud.statusText()); assert.strictEqual(hud.drawGuard.stage(), 1);
    hud.client.status = st; hud.layerStates.clear(); hud._rebuild();
}
pass();
assert.strictEqual(hud.drawGuard.stage(), 2); assert.deepStrictEqual(types(), ['badge', 'fill', 'mview', 'stripe', 'text']); assert.strictEqual(hud.mapLayout, false);

// the car, Dec 27 2026: the cluster takes the theme off, BMW's shows, the renderer puts it back, over and over
{
    const ev = (s, holder, why) => hud.client.emit('target', 'panel', s, holder || '', why || '');
    ev('shown'); ev('waiting', '', 'slot locked'); assert.strictEqual(hud.activeName, 'm330e', 'a door-open warning'); ev('acquiring'); ev('shown');
    ev('waiting', '', 'taken: removed by the display'); assert.strictEqual(kept(), 0, 'not left to the renderer to put back'); assert.strictEqual(set.get('hudLayout'), 'm330e');
    assert(/removed by the display/.test(hud.statusText()), hud.statusText());
    skip += 91000; speed(0); hud._tick(); assert.strictEqual(hud.activeName, 'm330e'); ready(); ev('acquiring'); ev('shown');
    ev('waiting', '', 'taken: removed by the display'); assert.strictEqual(set.get('hudLayout'), 'off'); assert.strictEqual(kept(), 0);
    assert(/Switched off by itself/.test(hud.statusText()) && /removed by the display/.test(hud.statusText()), hud.statusText());
    skip += 700000; speed(0); hud._tick(); assert.strictEqual(kept(), 0, 'and stays off');
    set.set('hudLayout', 'm330e'); assert.strictEqual(hud.drawGuard.stage(), 2, 'that check again'); ready();
}

// not while driving
speed(40); skip += 600; hud._tick(); assert.strictEqual(hud.activeName, 'off'); assert.strictEqual(kept(), 0); assert(/Stop the car/.test(hud.statusText())); assert(/Stop the car/.test(hud.trouble()));
speed(0); skip += 600; hud._tick(); assert.strictEqual(hud.activeName, 'm330e'); ready();

// the cluster goes dark two seconds in
hud.client.emit('target', 'panel', 'idle', '', ''); hud.client.emit('target', 'panel', 'unavailable', '', '');
assert.strictEqual(hud.activeName, 'm330e', 'the display is only not up yet');
skip += 2000; hud.vstate.hold = () => true; gone(); hud.vstate.hold = () => false;      // a car state that says nothing is no excuse
assert.strictEqual(set.get('hudLayout'), 'off'); assert.strictEqual(set.get('byMode'), false); assert.strictEqual(set.get('autoStart'), false);
assert.strictEqual(hud.activeName, 'off'); assert.strictEqual(kept(), 0, 'nothing is held to be sent again');
assert.deepStrictEqual(saved().tripped.stage, 2); assert(/check 2 of 3/.test(hud.statusText()));
hud.client.emit('disconnected'); ready(); hud._rebuild(); skip += 5000; hud._tick(); assert.strictEqual(kept(), 0);
// a setting that points at the theme some other way doesn't bring it back; the driver's own pick does, from that check on
set.set('byMode', true); hud.driveMode = 'comfort'; hud._rebuild(); assert.strictEqual(kept(), 0); set.set('byMode', false);
skip += 91000; speed(0); hud._tick(); set.set('hudLayout', 'm330e'); assert.strictEqual(hud.activeName, 'm330e'); assert.strictEqual(hud.drawGuard.stage(), 2);

// the renderer closing the connection counts too; the car switching off doesn't
ready(); hud.client.emit('disconnected'); assert.strictEqual(set.get('hudLayout'), 'off');
skip += 91000; speed(0); hud._tick(); set.set('hudLayout', 'm330e'); ready(); hud.vstate.drop = () => true; hud.client.emit('disconnected'); hud.vstate.drop = () => false;
assert.strictEqual(set.get('hudLayout'), 'm330e'); assert.strictEqual(saved().tripped, null); assert.strictEqual(saved().drawing, 0);

// all three, then the map and driving
hud._rebuild(); pass(); assert.strictEqual(hud.drawGuard.stage(), 3); assert.strictEqual(hud.mapLayout, true); pass();
assert.strictEqual(hud.trouble(), '', 'all well: nothing to read on the Settings page'); assert(!hud.drawGuard.checking()); speed(90); skip += 600; hud._tick(); assert.strictEqual(hud.activeName, 'm330e'); assert(!/[Cc]heck/.test(hud.statusText()));
// no more of them, and no more picture data, than bimmer-lab's M view, which stays up on that car
{ const bytes = hud.sheets.reduce((n, q) => n + q.w * q.h * 4, 0); assert(hud._layerRefs().length <= 9 && bytes < 4000000, hud._layerRefs().length + ' layers, ' + bytes + ' bytes'); }
// a renderer restart: nothing was on the display on the new connection yet
hud.client.emit('target', 'panel', 'shown', '', ''); hud.targetWas = null; hud._rebuild(); ready(); hud.client.emit('target', 'panel', 'unavailable', '', '');
assert.strictEqual(set.get('hudLayout'), 'm330e'); pass();

// the map: its first minute only while parked, and watched
hud.waze.up = true; hud._tick(); assert.strictEqual(hud.setting('mapUp'), false, 'not while driving'); assert(/stay parked/.test(hud.statusText()));
speed(0); skip += 600; hud._tick(); assert.strictEqual(hud.mapShown, true); assert.strictEqual(saved().drawing, 3); shown();
speed(30); skip += 600; hud._tick(); assert.strictEqual(hud.mapShown, false);
speed(0); skip += 600; hud._tick(); pass(); assert(hud.drawGuard.mapOk); speed(30); skip += 600; hud._tick(); assert.strictEqual(hud.mapShown, true);

// long after: the layers come down, so the renderer can't put them straight back, and go up again guarded; twice is off
skip += 61000; gone(); assert.strictEqual(set.get('hudLayout'), 'm330e'); assert.strictEqual(kept(), 0); assert(/comes back by itself/.test(hud.statusText()));
ready(); skip += 60000; hud._tick(); assert.strictEqual(kept(), 0); skip += 31000; hud._tick(); assert.strictEqual(hud.activeName, 'm330e'); assert.strictEqual(saved().drawing, 3); pass();
gone('parked'); assert.strictEqual(set.get('hudLayout'), 'off'); assert(/twice/.test(saved().tripped.why));
console.log('guard_engine: ok');
process.exit(0);
