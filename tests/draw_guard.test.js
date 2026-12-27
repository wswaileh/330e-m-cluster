'use strict';
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { DrawGuard, SETTLE_MS, STEADY_MS, TWICE_MS } = require('../shared/draw_guard');
const log = { info() {}, warn() {}, error() {} };
const dir = () => fs.mkdtempSync(path.join(os.tmpdir(), 'guard-'));
let t = 1e6; const now = () => t, make = (d) => new DrawGuard(d, log, now);
const hold = (g) => { g.tick(true); t += SETTLE_MS; return g.tick(true); };

// stage by stage, each a minute on the display
let d = dir(), g = make(d);
assert.strictEqual(g.stage(), 1); assert(g.checking());
assert(g.begin()); assert.strictEqual(g.tick(false), false); g.tick(true); t += SETTLE_MS - 1; assert.strictEqual(g.tick(true), false);
g.tick(false); t += SETTLE_MS; assert.strictEqual(g.tick(true), false, 'time away does not count');
t += 1000; assert.strictEqual(g.tick(true), false, 'it must stay a while after coming back'); t += STEADY_MS; assert.strictEqual(g.tick(true), true);
// a display that blinks every 20 s still gets through, after a minute in all; one that never stays does not
{ const b = make(dir()); b.begin(); let n = 0, up = 0; while (n < 400) { n++; t += 500; const on = n % 40 !== 0; if (on) up++; if (b.tick(on)) break; } assert(n < 400 && up * 500 >= SETTLE_MS, 'n ' + n); }
{ const b = make(dir()); b.begin(); for (let n = 1; n < 1000; n++) { t += 500; assert.strictEqual(b.tick(n % 8 !== 0), false); } assert(b.lost('x'), 'still watched'); }
g = make(d); assert.strictEqual(g.stage(), 2, 'remembered'); g.begin(); assert(hold(g)); g.begin(); assert(hold(g));
assert(!g.checking()); g.begin(); assert.strictEqual(hold(g), false, 'nothing new passes'); assert.strictEqual(g.stage(), 3);
assert.strictEqual(g.lost('later'), false, 'long after: not held against the theme');
t += TWICE_MS + 1; assert.strictEqual(g.lost('much later'), false); t += TWICE_MS - 1; assert.strictEqual(g.lost('again'), true); assert.strictEqual(g.tripped.stage, 3);

// the map has a minute of its own
d = dir(); g = make(d); for (let i = 0; i < 3; i++) { g.begin(); hold(g); } assert(!g.checking() && !g.mapOk);
g.begin(); g.tick(true, false); t += SETTLE_MS - 1; g.tick(true, true); t += 10; g.tick(true, true); assert(!g.mapOk, 'its minute starts when it shows');
t += SETTLE_MS; g.tick(true, true); assert(g.mapOk && make(d).mapOk); g.begin(); g.lost('x'); assert(!make(d).mapOk);

// the display goes away soon after: off, remembered through restarts, that stage again when picked
d = dir(); g = make(d); g.begin(); assert(hold(g)); g.begin(); t += 2000;
assert.strictEqual(g.lost('went dark'), true); assert.strictEqual(g.lost('again'), false);
g = make(d); assert.deepStrictEqual(g.tripped, { stage: 2, why: 'went dark' }); assert(!g.endedEarly); g.clear(); assert.strictEqual(make(d).tripped, null); assert.strictEqual(g.stage(), 2);
// also once everything had passed
d = dir(); g = make(d); for (let i = 0; i < 3; i++) { g.begin(); hold(g); } g.begin(); assert(g.lost('x')); assert.strictEqual(g.stage(), 3); assert(g.checking());

// the app ended in that minute without a word; on purpose it doesn't count
d = dir(); g = make(d); g.begin(); g = make(d); assert(g.endedEarly && g.tripped.stage === 1); assert(!make(d).endedEarly);
d = dir(); g = make(d); g.begin(); g.down(); assert(!make(d).endedEarly);
// a damaged or older file starts over; no writing, no drawing
fs.writeFileSync(path.join(d, 'draw_guard.json'), '{"rev":1,"passed":3}'); assert.strictEqual(make(d).stage(), 1);
fs.writeFileSync(path.join(d, 'draw_guard.json'), '{oops'); assert.strictEqual(make(d).stage(), 1);
assert.strictEqual(new DrawGuard(path.join(d, 'nowhere'), log, now).begin(), false);
console.log('draw_guard: ok');
