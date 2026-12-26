'use strict';
/**
 * phev_range.js - a plug-in hybrid's electric range, learned from its own electric driving, and the car's one range
 * figure split into petrol and electric. The model is eDrive's (range_model.js, an unmodified copy of
 * cauliflowermossgrape/idrive7-apps apps/edrive/range.js, MIT); this file feeds it and keeps its state on disk.
 *
 * A stretch runs between two charge readings STRETCH_MS or more apart (short ones would count as standing, and the
 * charge comes in 0.1 % steps). It teaches only when the engine was known to be off all through it.
 * Plain Node 8 (the car's 8.16.2).
 */
const fs = require('fs');
const { RangeModel } = require('./range_model');

const KWH_PER_PCT = 0.12;        // a 330e's 12 kWh battery
const RESERVE = 8;               // %, about where the engine starts by itself
const STRETCH_MS = 30000;
const GAP_MS = 120000;           // readings further apart (the car slept, was charged) start afresh
const RPM_FRESH_MS = 5000, STEP_MS = 2000, SAVE_MS = 120000;
const isNum = (v) => typeof v === 'number' && isFinite(v);

/** Every leaf a finite number, as the model's state is; anything else is a damaged file. */
const sound = (v) => isNum(v) || (!!v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).every((k) => sound(v[k])));

/**
 * The car sends one range. meaning: 'fuel' (petrol only), 'total' (petrol + electric) or 'unknown' (not checked yet:
 * shown as plain RANGE, never called petrol). A total is given only when both parts are known.
 */
function splitRange(carKm, evKm, meaning) {
    const car = isNum(carKm) ? carKm : null, ev = isNum(evKm) ? evKm : null;
    if (meaning === 'fuel') return { fuelKm: car, totalKm: car !== null && ev !== null ? car + ev : null, label: 'FUEL' };
    if (meaning === 'total') return { fuelKm: car !== null && ev !== null ? Math.max(0, car - ev) : null, totalKm: car, label: 'FUEL' };
    return { fuelKm: car, totalKm: null, label: 'RANGE' };
}

class PhevRange {
    constructor(file, log, now) {
        this.file = file; this.log = log; this.now = now || Date.now;
        this.st = this._load();
        this.model = new RangeModel(this.st);
        this.tC = null; this.rpmV = null; this.rpmT = 0; this.speedT = 0;
        this.last = null;                // the last charge reading's time
        this.savedAt = this.now();
        this._begin(null);
    }

    _load() {
        let s;
        try { s = fs.readFileSync(this.file, 'utf8'); } catch (e) { return {}; }
        try {
            const st = JSON.parse(s);
            if (st && !isNum(st) && sound(st) && Object.keys(st).every((k) => !isNum(st[k]))) return st;
        } catch (e) { /* below */ }
        this.log.warn('electric range: ' + this.file + ' is damaged, learning starts again');
        return {};
    }

    _begin(soc) { this.seg = { soc, t: this.now(), km: 0, engine: false }; }

    _engineOff() { return isNum(this.rpmV) && this.rpmV < 400 && this.now() - this.rpmT < RPM_FRESH_MS; }

    ambient(c) { this.tC = isNum(c) ? c : null; }

    rpm(v) {
        this.rpmV = isNum(v) ? v : null; this.rpmT = this.now();
        if (!this._engineOff()) this.seg.engine = true;
    }

    speed(kmh) {
        const now = this.now();
        if (isNum(kmh) && this.speedT) this.seg.km += Math.max(0, kmh) * Math.min(STEP_MS, Math.max(0, now - this.speedT)) / 3600000;
        this.speedT = now;
        if (!this._engineOff()) this.seg.engine = true;
    }

    /** A charge reading, %. */
    soc(pct) {
        if (!isNum(pct)) return;
        const now = this.now(), g = this.seg, gap = this.last === null || now - this.last > GAP_MS || now < this.last;
        this.last = now;
        if (gap || g.soc === null) return this._begin(pct);
        if (!this._engineOff()) g.engine = true;
        if (now - g.t < STRETCH_MS) return;
        // near the reserve the car manages the charge itself: nothing to learn there
        if (!g.engine && Math.min(g.soc, pct) > RESERVE + 1) {
            try { this.model.learn(g.soc - pct, (now - g.t) / 3600000, g.km, this.tC, KWH_PER_PCT, true, 0); } catch (e) {
                this.log.warn('electric range: the saved learning is damaged, it starts again (' + (e && e.message || e) + ')');
                this.st = {}; this.model = new RangeModel(this.st);
            }
        }
        this._begin(pct);
        if (now - this.savedAt >= SAVE_MS) this.save();
    }

    /** Electric km left at a charge of `pct` %, or null while there is no reading or too little learned (5 km). */
    evKm(pct) {
        if (!isNum(pct)) return null;
        const r = this.model.range(Math.max(0, pct - RESERVE), this.tC, KWH_PER_PCT, true, null, 0);
        return r && isNum(r.mid) ? r.mid : null;
    }

    save() {
        this.savedAt = this.now();
        try {
            fs.writeFileSync(this.file + '.tmp', JSON.stringify(this.st));
            fs.renameSync(this.file + '.tmp', this.file);
        } catch (e) { this.log.warn('electric range: not saved (' + (e && e.message || e) + ')'); }
    }
}

module.exports = { PhevRange, splitRange };
