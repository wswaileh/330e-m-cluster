'use strict';
const assert = require('assert');
const real = Date.now;
let skip = 0;
Date.now = () => real() + skip;
const { hu, hud, units, lines } = require('./stage')();
const t = (k) => hud._token(k);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const until = async (f, what) => { for (let i = 0; i < 60; i++) { if (f()) return; await wait(100); } throw new Error('never: ' + what + '\n' + lines.slice(-8).join('\n')); };
const EFF = 'de.bmw.infotainment.drivingexcitement.Efficiencytainment2';
const ALL = ['hvSoc', 'range', 'hvKw', 'hvTemp'];

(async () => {
    hud.setting = ((f) => (k) => f.call(hud, k))(hud.setting);
    ALL.forEach((k) => assert.strictEqual(t(k), '--', k + ' before data'));

    hud.start();
    hud._setNeeds([{ text: '{{hvSoc}} {{hvKw}}' }]);
    units['7:DDBC'] = [0x62, 0xDD, 0xBC, 0x02, 0x80];                          // 64.0 %
    units['7:DD68'] = [0x62, 0xDD, 0x68, 0x88, 0xB8];                          // 350.00 V
    units['7:DD69'] = [0x62, 0xDD, 0x69, 0xFF, 0xFF, 0xE7, 0x74];              // -62.84 A
    hu.feed('de.bmw.infotainment.KombiIF', 'statusRangeTankStatus', { fluidLevelFuelTank: 25, range: 290 });
    hu.feed(EFF, 'statusBatteryTemperature', { statusBatteryTemperature: { actualValueTemperatureHighVoltageStorage: 77 } });
    assert.deepStrictEqual([t('kwOut'), t('kwIn')], ['z', '']);
    await until(() => t('hvSoc') === '64' && t('hvKw') === '22', 'charge and power');
    assert.strictEqual(t('hvTemp'), '27');
    assert.strictEqual(t('range'), '290', 'the car\'s own figure, as it is');

    units['7:DD69'] = [0x62, 0xDD, 0x69, 0x00, 0x00, 0x0F, 0xA0];              // +40 A
    await until(() => t('hvKw') === '-14', 'charging');

    assert.deepStrictEqual([t('kwOut'), t('kwIn')], ['', 'z'], 'the charging bolt');

    // the car's signals reach the light: 36 km/h with the engine off
    const rpm = (v) => hu.feed('de.bmw.infotainment.vehicle.CDS', 'statusEngineSpeed2', { actualValueRPMEngineCrankshaft: v * 4 });
    const speed = (v) => hu.feed('de.bmw.infotainment.vehicle.Vehicle2', 'statusCarSpeed2', { speedVehicleCentreOfGravity: v * 64 });
    rpm(0); speed(36);
    assert.strictEqual(hud._mviewVals()[6], 1, 'electric: the speed glows blue');

    // the scales: 260 km/h and 7000 rpm are their ends
    const still = () => { hud.speedN.reset(); hud.rpmN.reset(); hud.rpmF = null; };
    speed(260); rpm(7000); still();
    assert.deepStrictEqual(hud._mviewVals().slice(0, 2), [1, 1]);
    assert.deepStrictEqual(hud._mviewTicks(), [13, 2, 7, 2], 'a number every 20 km/h, a mark every 10; a number every 1000 rpm');
    assert.strictEqual(hud._mviewVals()[6], 0, 'on the engine: red');
    speed(130); rpm(3500); still();
    assert.deepStrictEqual(hud._mviewVals().slice(0, 2), [0.5, 0.5]);

    // the four small dials: petrol, oil 50..150 C, battery, water 50..130 C; -1 (no mark) without a value
    const temps = (oil, water) => hu.feed('de.bmw.infotainment.vehicle.CDS', 'statusEngineTemperature', { temperatureEngineDrive: water + 48, temperatureEngineOilDrive: oil + 48 });
    assert.deepStrictEqual(hud._mviewVals().slice(3, 6), [-1, 0.64, -1], 'no oil or water yet');
    temps(100, 90);
    assert.deepStrictEqual(hud._mviewVals().slice(3, 6), [0.5, 0.64, 0.5]);

    // a plug-in hybrid's own modes by name, not as Comfort
    const drive = (v) => hu.feed('de.bmw.infotainment.drivingexcitement.FES', 'statusFESVehicleDynamicSwitchHMI', { actualValueModeDrivingExperience: v });
    [[17, 'HYBRID'], [18, 'HYBRID'], [20, 'ELECTRIC'], [22, 'BATTERY'], [15, 'SPORT'], [4, 'COMFORT']].forEach((m) => { drive(m[0]); assert.strictEqual(t('mode'), m[1], 'mode ' + m[0]); });

    // the needles glide to a new reading (glide.test.js has how), and rest exactly on it
    clearInterval(hud.tickTimer); speed(0); rpm(1000); still(); let clock = Date.now(); hud._needles(clock);
    speed(100); rpm(3000); hud._needles(clock += 33); hud._needles(clock += 33);
    assert(hud._mviewVals()[0] < 100 / 260 && hud._mviewVals()[1] < 3 / 7, 'not a jump');
    for (let i = 0; i < 20; i++) hud._needles(clock += 33);
    assert.strictEqual(hud.speedN.v, 100); assert.strictEqual(hud.rpmN.v, 3000);
    // how they move is the driver's pick, and changing it doesn't build the theme again
    { const built = hud._rebuild, at = hud.rpmN.at; let n = 0, how = null; hud._rebuild = () => { n++; }; hud.rpmN.at = function (a, b, c, h) { how = h; return at.call(this, a, b, c, h); };
        hud.ctx.settings.set('needles', 'quick'); hud._needles(clock += 33); assert.strictEqual(how, 'quick'); assert.strictEqual(n, 0, 'theme built again');
        hud.ctx.settings.set('needles', 'smooth'); hud._needles(clock += 33); assert.strictEqual(how, 'smooth'); hud._rebuild = built; delete hud.rpmN.at; }

    // the drive mode's accent (silver, blue, red) and the green of a charging battery, only while it is charging
    const vals = () => hud._mviewVals().slice(7), kw = hud.hvPower.kw;
    rpm(1500); still();
    drive(4); assert.strictEqual(vals()[1], 0); drive(17); assert.strictEqual(vals()[1], 1); drive(15); assert.strictEqual(vals()[1], 2); drive(4);
    [[12, 0], [0, 0], [-14, 1], [null, 0]].forEach((r) => { hud.hvPower.kw = () => r[0]; assert.strictEqual(vals()[0], r[1], r[0] + ' kW'); });
    hud.hvPower.kw = kw;

    // the battery unit goes quiet
    Object.keys(units).forEach((k) => delete units[k]);
    skip += 3100; assert.strictEqual(t('hvKw'), '--');
    skip += 17000; assert.strictEqual(t('hvSoc'), '--');
    assert.strictEqual(hud._mviewVals()[4], -1, 'no battery mark');
    assert.strictEqual(t('hvTemp'), '27');
    skip += 30 * 60000; assert.strictEqual(t('hvTemp'), '--');

    hud.stop();
    console.log('tokens: ok');
    process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
