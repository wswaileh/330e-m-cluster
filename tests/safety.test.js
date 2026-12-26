'use strict';
/** What the driver sees when the car goes quiet: nothing old, nothing made up. */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const real = Date.now;
let skip = 0;
Date.now = () => real() + skip;
const { hu, hud, units, lines } = require('./stage')({});
const app = JSON.parse(fs.readFileSync(path.join(__dirname, '../apps/m330e_cluster/app.json'), 'utf8'));
const t = (k) => hud._token(k);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const V = 'de.bmw.infotainment.vehicle.';
const rpm = (v) => hu.feed(V + 'CDS', 'statusEngineSpeed2', { actualValueRPMEngineCrankshaft: v });
const speed = (v) => hu.feed(V + 'Vehicle2', 'statusCarSpeed2', { speedVehicleCentreOfGravity: v });
const temps = (oil, water) => hu.feed(V + 'CDS', 'statusEngineTemperature', { temperatureEngineDrive: water, temperatureEngineOilDrive: oil });
const gear = () => hu.feed('de.bmw.infrastructure.VehicleInformation', 'statusGearboxDrive', { statusActualGearDrive: 'G5', statusActualStageDrive: 'D' });
const state = (n) => hu.feed('de.bmw.infrastructure.VehicleCondition', 'VehicleCondition', { statusConditionVehicle: n });
const all = () => { rpm(2000 * 4); speed(100 * 64); temps(100 + 48, 90 + 48); gear(); };

(async () => {
    // made-up data only when asked for, and then marked
    const demo = app.settings.find((s) => s.key === 'demo');
    assert.strictEqual(demo.default, 'off');
    assert.deepStrictEqual(demo.options.map((o) => o[0]), ['off', 'on']);
    assert.strictEqual(hud._demoShown(), false);
    const data = hud.car.data;
    hud.car.data = () => Object.assign(data(), { demo: true });
    assert.strictEqual(hud._demoShown(), true, 'the DEMO tag stands by any made-up data');
    hud.car.data = data;

    await wait(50);
    const two = () => hud._mviewVals().slice(0, 2);
    assert.deepStrictEqual(two(), [-1, -1], 'no needles before data');
    all(); hud.rpmF = null;
    assert.strictEqual(t('speed'), '100'); assert.strictEqual(t('oil'), '100'); assert.strictEqual(t('gear'), 'D5');

    speed(65535); rpm(65535); temps(255, 255); hud.rpmF = null;
    assert.strictEqual(t('speed'), '--', 'the car says: no value'); assert.strictEqual(t('oil'), '--'); assert.strictEqual(t('coolant'), '--');
    assert.deepStrictEqual(two(), [-1, -1]);

    all(); skip += 5100; hud.rpmF = null;
    assert.strictEqual(t('speed'), '--', 'silence'); assert.deepStrictEqual(two(), [-1, -1]);
    skip += 10000;
    assert.strictEqual(t('oil'), '--'); assert.strictEqual(t('coolant'), '--');

    // sent on change only: kept while its provider is there, gone with it
    hu.feed('de.bmw.infrastructure.EnvironmentalInformation', 'ExteriorTemperature', { temperatureExterior: 116 });
    hu.feed('de.bmw.infotainment.KombiIF', 'statusRangeTankStatus', { fluidLevelFuelTank: 25, range: 290 });
    assert.strictEqual(t('gear'), 'D5'); assert.strictEqual(t('ambient'), '+18.0'); assert.strictEqual(t('range'), '290');
    Object.keys(hu.subs).forEach((i) => hu.subs[i].forEach((s) => { s.res.available = false; }));
    ['gear', 'ambient', 'range', 'fuelPct'].forEach((k) => assert(/^-*$/.test(t(k)), k + ' ' + t(k)));

    // the control units are left alone once the car is off, so it can sleep
    let asked = 0;
    const { ReadOnlyDiag } = require('../dist/m330e_cluster/source/javascript/kit/readonly-diag');
    ReadOnlyDiag.prototype.physical = async () => { asked++; return null; };
    hud.start(); hud._setNeeds([{ text: '{{hvSoc}} {{hvKw}}' }]);
    state(10); await wait(1000); assert(asked > 0, 'asks while the car is on');
    state(2); hud._setNeeds([{ text: '{{hvSoc}} {{hvKw}}' }]); await wait(450); asked = 0; await wait(1300);
    assert.strictEqual(asked, 0, 'silent when parked');

    // a car that never says its state: a while after it last moved or ran
    hud.vstate.state = undefined; hud.vstate.known = null;
    rpm(0); speed(5 * 64); assert.strictEqual(hud._mayAsk(), true);
    speed(0); skip += 179000; assert.strictEqual(hud._mayAsk(), true);
    skip += 2000; assert.strictEqual(hud._mayAsk(), false);
    rpm(900 * 4); assert.strictEqual(hud._mayAsk(), true, 'the engine runs');

    // Off is off in every drive mode
    const Page = require('../dist/m330e_cluster/source/javascript/page');
    const set = {}, page = Object.assign(Object.create(Page.prototype), { hud, ctx: hu.ctx, set: (k, v) => { set[k] = v; }, get: (k) => (k === 'byMode' ? true : null) });
    page.pickLook('off'); assert.deepStrictEqual(set, { byMode: false, hudLayout: 'off' });
    console.log('safety: ok');
    process.exit(0);
})().catch((e) => { console.error(e); console.error(lines.slice(-4).join('\n')); process.exit(1); });
