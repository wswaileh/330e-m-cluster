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
assert(after.lag < 180, 'lag ' + after.lag);
// rests exactly on a reading, never past it; nothing without one; straight there after a pause
const h = new Glide(0.05); let t = 0, v; h.at(0, t, t);
for (let i = 0; i < 20; i++) { t += 33; v = h.at(100, 33, t); assert(v >= 0 && v <= 100); }
assert.strictEqual(v, 100); assert.strictEqual(h.at(null, t, t), null); assert.strictEqual(h.at(50, t + 33, t + 33), 50); assert.strictEqual(h.at(10, t + 5000, t + 5000), 10);
console.log('glide: ok ' + JSON.stringify({ before, after }));
