'use strict';
const assert = require('assert');
const { HvPower } = require('../shared/hv_power');

/** Stands in for the kit's DidReader: answers by identifier. */
function rig(vals) {
    const r = { t: 1e6, asked: 0, vals };
    const read = async (c) => { r.asked++; const v = r.vals[c.did]; return v === undefined ? null : v; };
    r.reader = { read, value: async (k, list) => { for (const c of list) { const v = await read(c); if (v !== null) return v; } return null; } };
    r.p = new HvPower(r.reader, () => r.t);
    return r;
}
(async () => {
    let r = rig({ DD68: 350, DD69: -60 });
    assert.strictEqual(r.p.kw(), null);
    await r.p.poll();
    assert.strictEqual(r.p.kw(), 21);
    let one = r.asked; r.vals.DD69 = 40; await r.p.poll();
    assert.strictEqual(r.asked, one + 1, 'the voltage is not asked again at once');
    assert.strictEqual(r.p.kw(), -14, 'charging');
    r.t += 2999; assert.strictEqual(r.p.kw(), -14);
    r.t += 1; assert.strictEqual(r.p.kw(), null, 'stale');

    r = rig({ DD68: 350, DD69: -60 }); await r.p.poll(); one = r.asked; r.t += 5000; await r.p.poll(); assert(r.asked > one + 1, 'the voltage again after 5 s');
    r = rig({ DD69: -60 }); await r.p.poll(); assert.strictEqual(r.p.kw(), null, 'no voltage');
    r = rig({ DD68: 350 }); await r.p.poll(); assert.strictEqual(r.p.kw(), null, 'no current');

    r = rig({});
    for (let i = 0; i < 3; i++) await r.p.poll();
    const n = r.asked; assert(n > 0);
    r.t += 59999; await r.p.poll(); assert.strictEqual(r.asked, n, 'left alone for a minute');
    r.vals = { DD68: 350, DD69: -60 };
    r.t += 1; await r.p.poll(); assert.strictEqual(r.p.kw(), 21, 'back after a minute');
    r.vals = {}; r.t += 500; const m = r.asked; await r.p.poll(); assert(r.asked > m, 'the misses count from zero again');
    console.log('hv_power: ok');
})().catch((e) => { console.error(e); process.exit(1); });
