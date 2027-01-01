'use strict';
const assert = require('assert');
const { Glide } = require('../shared/glide');
// a steady pull, 40 km/h a second, sampled about every 80 ms as the car does (unevenly), drawn every `tick` ms
function run(tick, step) {
    let raw = 0, came = 0, next = 0, k = 0, was = null; const steps = []; let lag = 0;
    for (let t = 0; t < 3000; t += tick) {
        while (next <= t) { raw = next * 0.04; came = next; next += [70, 95, 80, 60, 100][k++ % 5]; }
        const v = step(raw, t, came);
        if (t > 500) { steps.push(v - was); lag = Math.max(lag, (t * 0.04 - v) / 0.04); }
        was = v;
    }
    const mean = steps.reduce((a, b) => a + b, 0) / steps.length;
    return { worst: Math.max.apply(null, steps.map((s) => Math.abs(s - mean))) / mean, lag };
}
let old = 0, last = 0;
const before = run(50, (raw, t) => { old += (raw - old) * (1 - Math.exp(-(t - last) / 80)); last = t; return old; });
const g = new Glide(0.05), after = run(33, (raw, t, came) => g.at(raw, came, t));
assert(after.worst < before.worst * 0.6, 'steadier: ' + JSON.stringify([before, after]));
assert(after.lag < 220, 'lag ' + after.lag);
// the revs as the car sends them (filmed on the 330e): a new value about every 117 ms, the same one repeated in between.
// The needle moved in one draw and stood for three; it has to keep moving
for (const every of [10, 20, 39, 58, 117]) {
    const r = new Glide(3), moved = []; let prev = null;
    for (let t = 0; t < 5000; t += 33) {
        const sent = Math.floor(t / every) * every, p = r.at(3000 - 0.3 * Math.floor(sent / 117) * 117, sent, t);
        if (t > 1000) moved.push(prev - p);
        prev = p;
    }
    const mean = moved.reduce((a, b) => a + b, 0) / moved.length;
    assert(Math.min.apply(null, moved) > mean * 0.6 && Math.max.apply(null, moved) < mean * 1.4, 'repeated every ' + every + ' ms: ' + moved.slice(0, 12).map((x) => x.toFixed(1)));
}
// rests exactly on a reading, never past it; nothing without one; straight there after a pause
const h = new Glide(0.05); let t = 0, v; h.at(0, t, t);
for (let i = 0; i < 20; i++) { t += 33; v = h.at(100, 33, t); assert(v >= 0 && v <= 100); }
assert.strictEqual(v, 100); assert.strictEqual(h.at(null, t, t), null); assert.strictEqual(h.at(50, t + 33, t + 33), 50); assert.strictEqual(h.at(10, t + 5000, t + 5000), 10);
console.log('glide: ok ' + JSON.stringify({ before, after }));
