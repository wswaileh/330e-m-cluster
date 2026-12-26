'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const real = Date.now;
let skip = 0;
Date.now = () => real() + skip;
const { hu, hud, units, lines, dataDir } = require('./stage')({ rangeMeaning: 'fuel' });
const t = (k) => hud._token(k);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (f, what) => { for (let i = 0; i < 60; i++) { if (f()) return; await wait(100); } throw new Error('never: ' + what + '\n' + lines.slice(-8).join('\n')); };
const EFF = 'de.bmw.infotainment.drivingexcitement.Efficiencytainment2';
const ALL = ['hvSoc', 'evRange', 'fuelRange', 'totalRange', 'hvKw', 'hvTemp'];

(async () => {
    hud.setting = ((f) => (k) => f.call(hud, k))(hud.setting);
    ALL.forEach((k) => assert.strictEqual(t(k), '--', k + ' before data'));
    assert.strictEqual(t('rangeNote'), '');

    hud.start();
    hud._setNeeds([{ text: '{{hvSoc}} {{evRange}} {{hvKw}}' }]);
    units['7:DDBC'] = [0x62, 0xDD, 0xBC, 0x02, 0x80];                          // 64.0 %
    units['7:DD68'] = [0x62, 0xDD, 0x68, 0x88, 0xB8];                          // 350.00 V
    units['7:DD69'] = [0x62, 0xDD, 0x69, 0xFF, 0xFF, 0xE7, 0x74];              // -62.84 A
    hu.feed('de.bmw.infotainment.KombiIF', 'statusRangeTankStatus', { fluidLevelFuelTank: 25, range: 290 });
    hu.feed(EFF, 'statusBatteryTemperature', { statusBatteryTemperature: { actualValueTemperatureHighVoltageStorage: 77 } });
    assert.deepStrictEqual([t('kwOut'), t('kwIn')], ['z', '']);
    await until(() => t('hvSoc') === '64' && t('hvKw') === '22', 'charge and power');
    assert.strictEqual(t('hvTemp'), '27');
    assert.strictEqual(t('evRange'), '--', 'nothing learned yet');
    assert.strictEqual(t('totalRange'), '--');
    assert.strictEqual(t('fuelRange'), '290');
    const ev = hud.phev.evKm;
    hud.phev.evKm = (pct) => (typeof pct === 'number' ? 31.4 : null);
    assert.strictEqual(t('evRange'), '31');
    assert.strictEqual(t('totalRange'), '321');
    hu.ctx.settings.values.rangeMeaning = 'total';
    assert.strictEqual(t('fuelRange'), '259'); assert.strictEqual(t('totalRange'), '290');
    hu.ctx.settings.values.rangeMeaning = 'unknown';
    assert.strictEqual(t('rangeNote'), 'RANGE'); assert.strictEqual(t('fuelRange'), '290'); assert.strictEqual(t('totalRange'), '--');

    units['7:DD69'] = [0x62, 0xDD, 0x69, 0x00, 0x00, 0x0F, 0xA0];              // +40 A
    await until(() => t('hvKw') === '-14', 'charging');

    assert.deepStrictEqual([t('kwOut'), t('kwIn')], ['', 'z'], 'the charging bolt');

    // the car's signals reach the learning: 36 km/h with the engine off
    const rpm = (v) => hu.feed('de.bmw.infotainment.vehicle.CDS', 'statusEngineSpeed2', { actualValueRPMEngineCrankshaft: v * 4 });
    const speed = (v) => hu.feed('de.bmw.infotainment.vehicle.Vehicle2', 'statusCarSpeed2', { speedVehicleCentreOfGravity: v * 64 });
    rpm(0); speed(36); hud.phev._begin(64); const km0 = hud.phev.seg.km;
    await until(() => hud.phev.seg.km > km0 + 0.008, 'distance');
    assert.strictEqual(hud.phev.seg.engine, false);
    assert.strictEqual(hud._mviewVals()[6], 1, 'electric: the speed glows blue');
    rpm(1500); await until(() => hud.phev.seg.engine, 'engine seen');
    assert(hud.phev.last > 0, 'the charge reaches the learning');

    // the scales: 240 km/h and 7000 rpm are their ends
    speed(240); rpm(7000); hud.rpmF = null;
    assert.deepStrictEqual(hud._mviewVals().slice(0, 2), [1, 1]);
    assert.strictEqual(hud._mviewVals()[6], 0, 'on the engine: red');
    speed(120); rpm(3500);
    assert.deepStrictEqual(hud._mviewVals().slice(0, 2), [0.5, 0.5]);

    // the four small dials: petrol, oil 50..150 C, battery, water 50..130 C; -1 (no mark) without a value
    const temps = (oil, water) => hu.feed('de.bmw.infotainment.vehicle.CDS', 'statusEngineTemperature', { temperatureEngineDrive: water + 48, temperatureEngineOilDrive: oil + 48 });
    assert.deepStrictEqual(hud._mviewVals().slice(3, 6), [-1, 0.64, -1], 'no oil or water yet');
    temps(100, 90);
    assert.deepStrictEqual(hud._mviewVals().slice(3, 6), [0.5, 0.64, 0.5]);
    hu.ctx.settings.values.rangeMeaning = 'unknown'; assert.strictEqual(t('rangeNote'), 'RANGE');
    hu.ctx.settings.values.rangeMeaning = 'fuel'; assert.strictEqual(t('rangeNote'), '');

    // a plug-in hybrid's own modes by name, not as Comfort
    const drive = (v) => hu.feed('de.bmw.infotainment.drivingexcitement.FES', 'statusFESVehicleDynamicSwitchHMI', { actualValueModeDrivingExperience: v });
    [[17, 'HYBRID'], [18, 'HYBRID'], [20, 'ELECTRIC'], [22, 'BATTERY'], [15, 'SPORT'], [4, 'COMFORT']].forEach((m) => { drive(m[0]); assert.strictEqual(t('mode'), m[1], 'mode ' + m[0]); });

    // the battery unit goes quiet
    Object.keys(units).forEach((k) => delete units[k]);
    skip += 3100; assert.strictEqual(t('hvKw'), '--');
    skip += 17000; assert.strictEqual(t('hvSoc'), '--'); assert.strictEqual(t('evRange'), '--');
    assert.strictEqual(hud._mviewVals()[4], -1, 'no battery mark');
    assert.strictEqual(t('hvTemp'), '27');
    skip += 30 * 60000; assert.strictEqual(t('hvTemp'), '--');

    hud.phev.evKm = ev; hud.stop();
    assert(fs.existsSync(path.join(dataDir, 'ev_range.json')), 'saved on exit');
    console.log('tokens: ok');
    process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
