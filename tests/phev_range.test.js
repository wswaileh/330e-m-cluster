'use strict';
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { PhevRange, splitRange } = require('../shared/phev_range');

// carKm, evKm, meaning -> fuelKm, totalKm, label
[
    [290, 31, 'fuel', 290, 321, 'FUEL'], [321, 31, 'total', 290, 321, 'FUEL'], [20, 31, 'total', 0, 20, 'FUEL'],
    [321, null, 'total', null, 321, 'FUEL'], [290, null, 'fuel', 290, null, 'FUEL'], [300, 31, 'unknown', 300, null, 'RANGE'],
    [null, 31, 'fuel', null, null, 'FUEL'], [null, 31, 'total', null, null, 'FUEL'], [null, 31, 'unknown', null, null, 'RANGE'],
].forEach((r) => assert.deepStrictEqual(splitRange(r[0], r[1], r[2]), { fuelKm: r[3], totalKm: r[4], label: r[5] }, JSON.stringify(r)));

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'phev-'));
const log = { info() {}, warn() {} };
let n = 0;
function car(file) {
    const c = { t: 1e9, file: file || path.join(dir, 'r' + (n++) + '.json') };
    c.p = new PhevRange(c.file, log, () => c.t);
    // drive for `s` seconds at kmh, SOC falling evenly from a to b, read every 5 s
    c.drive = (s, kmh, a, b, rpm) => {
        for (let i = 0; i <= s; i++) {
            c.p.ambient(20); c.p.speed(kmh);
            if (rpm !== null) c.p.rpm(typeof rpm === 'function' ? rpm(i) : rpm || 0);
            if (i % 5 === 0) c.p.soc(a + (b - a) * i / s);
            c.t += 1000;
        }
    };
    return c;
}
const learned = (c) => JSON.stringify(c.p.st);

let c = car();
assert.strictEqual(c.p.evKm(64), null, 'nothing learned yet');
c.drive(200, 50, 60, 54);                              // 2.8 km
assert.strictEqual(c.p.evKm(48), null, 'under 5 km');

c = car(); c.drive(720, 50, 60, 40);                   // 10 km for 20 %
const km = c.p.evKm(48);
assert(km > 15 && km < 25, 'evKm(48) ' + km);
assert.strictEqual(c.p.evKm(8), 0, 'reserve');
assert.strictEqual(c.p.evKm(5), 0, 'below the reserve');
assert.strictEqual(c.p.evKm(null), null, 'no charge reading');

c.p.save();
const again = car(c.file); again.p.ambient(20);
assert(Math.abs(again.p.evKm(48) - km) < 1e-9, 'kept over a restart');

let was = learned(c);
c.t += 6 * 3600000; c.p.rpm(0); c.p.soc(90);           // charged while asleep
assert.strictEqual(learned(c), was, 'a charge teaches nothing');
assert(c.p.evKm(90) > km, 'the new charge counts at once');

c = car(); c.drive(300, 50, 60, 50, (i) => (i % 5 === 2 ? 900 : 0));   // the engine runs a moment in every stretch
assert(!c.p.st.learn, 'engine stretches teach nothing');

c = car(); c.drive(300, 50, 60, 50, null);             // no rpm signal at all
assert(!c.p.st.learn, 'no rpm signal, nothing learned');

c = car(); c.p.rpm(0); c.p.soc(60); c.drive(300, 50, 60, 70);
assert(!c.p.st.learn || c.p.evKm(60) === null, 'a rising charge gives no range');

['{"learn":', '[]', 'null', '{"learn":{"km":"x"}}', '{"learn":5}', '{"drive":{"v1":5},"learn":{"km":1,"pct":1}}'].forEach((s) => {
    const f = path.join(dir, 'bad' + (n++) + '.json');
    fs.writeFileSync(f, s);
    const d = car(f);
    assert.strictEqual(d.p.evKm(64), null, 'damaged file ' + s);
    d.drive(720, 50, 60, 40); assert(d.p.evKm(48) > 15, 'learns again after ' + s);
});
const ro = car(path.join(dir, 'no', 'such', 'dir.json')); ro.p.save();   // must not throw
console.log('phev_range: ok');
