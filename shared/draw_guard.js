'use strict';
/**
 * draw_guard.js - keeps a drawing the instrument cluster can't take off it. On Dec 26 2026 version 0.1.2 made a real 330e's
 * cluster go black and restart the moment the theme was picked (cluster-render's README, "Loss guard": layers too heavy
 * for the KOMBI restart it 1-3 s after they reach it). So:
 *
 *  - the first time, the theme comes up in STAGES, each on its own for SETTLE_MS: the dials alone, then the numbers, then
 *    the map. Only while the car stands still. What has passed is remembered for this REV of the drawing;
 *  - every time the theme comes up, the cluster's display going away within SETTLE_MS is taken as our doing: the theme is
 *    switched off, stays off through restarts, and the page says at which stage it happened. Only the driver turns it on again;
 *  - the cluster taking only our picture off, its display still there: down for AGAIN_MS, twice within TWICE_MS is off;
 *  - later than that a loss is not held against the theme, but its layers are taken down all the same (the renderer would
 *    put them straight back) and go up guarded again AGAIN_MS later; a second one within TWICE_MS switches the theme off;
 *  - the phone's map, the first time it shows, has a minute of its own, also only while parked (mapOk);
 *  - the app ending without a word in that time (the head unit restarted too) counts the same at the next start.
 *
 * Kept in <data>/draw_guard.json: { rev, passed, mapOk, drawing: stage or 0, tripped: { stage, why } or null }.
 * Plain Node 8 (the car's 8.16.2): no optional chaining, no ??, no dependencies.
 */
const fs = require('fs');
const path = require('path');

const REV = 3;                 // raise it when the drawing changes in a way that could weigh on the cluster: the stages run again
const STAGES = 3;
const SETTLE_MS = 60000;
const AGAIN_MS = 90000, TWICE_MS = 600000;

class DrawGuard {
    constructor(dir, log, now) {
        this.file = path.join(dir || '.', 'draw_guard.json');
        this.log = log; this.now = now || Date.now;
        this.shownAt = 0; this.blinkAt = 0;
        let st = null;
        try { st = JSON.parse(fs.readFileSync(this.file, 'utf8')); } catch (e) { /* none yet, or damaged: from the first stage */ }
        const ok = st && typeof st === 'object' && st.rev === REV;
        this.passed = ok && st.passed >= 0 && st.passed <= STAGES ? Math.floor(st.passed) : 0;
        this.mapOk = !!(ok && st.mapOk === true);
        this.lateAt = 0;
        this.drawing = 0;
        this.tripped = ok && st.tripped && typeof st.tripped === 'object' ? st.tripped : null;
        /** true: the last run ended while a drawing had not settled; the engine switches the theme off */
        this.endedEarly = !!(ok && st.drawing);
        if (this.endedEarly) this._trip(st.drawing, 'the app ended while it was coming up');
    }

    _save() {
        try { fs.writeFileSync(this.file, JSON.stringify({ rev: REV, passed: this.passed, mapOk: this.mapOk, drawing: this.drawing, tripped: this.tripped })); return true; }
        catch (e) { this.log.warn('draw guard: not saved (' + e.message + ')'); return false; }
    }

    _trip(stage, why) {
        this.drawing = 0; this.shownAt = 0;
        this.passed = Math.min(this.passed, stage - 1);
        this.mapOk = false;
        this.tripped = { stage, why };
        this.log.error('draw guard: switched off at stage ' + stage + ' of ' + STAGES + ': ' + why);
        this._save();
    }

    /** The stage to draw now, 1..STAGES. */
    stage() { return Math.min(STAGES, this.passed + 1); }
    checking() { return this.passed < STAGES; }

    /** Layers go up now. False when that can't be written down first: then nothing may be drawn. */
    begin() { this.drawing = this.stage(); this.shownAt = 0; return this._save(); }

    /** Every tick while something is up; shown: every layer is on the display; map: the phone's map with them. True once a stage has just passed. */
    tick(shown, map) {
        if (!this.drawing) return false;
        if (!shown || !!map !== this.withMap) { this.shownAt = 0; this.withMap = !!map; if (!shown) return false; }
        if (!this.shownAt) { this.shownAt = this.now(); return false; }
        if (this.now() - this.shownAt < SETTLE_MS) return false;
        const more = this.passed < this.drawing;
        this.passed = Math.max(this.passed, this.drawing);
        this.drawing = 0;
        if (map) this.mapOk = true;
        this._save();
        this.log.info('draw guard: stage ' + this.passed + ' of ' + STAGES + ' held for a minute');
        return more;
    }

    /** The cluster's display went away with our layers up. True: the theme must go off. False: take them down for AGAIN_MS. */
    lost(why) {
        if (!this.drawing) {
            const again = this.lateAt && this.now() - this.lateAt < TWICE_MS;
            this.lateAt = this.now();
            if (!again) { this.log.warn('draw guard: ' + why + ', long after the theme came up; layers down for a while'); return false; }
            why += ', twice';
        }
        this._trip(this.drawing || this.stage(), why);
        return true;
    }

    /**
     * The cluster took our picture off and shows BMW's again, its display still there; the renderer would put it back, over
     * and over (a real 330e, Dec 27 2026). True, the second time within TWICE_MS: the theme must go off. False: down for AGAIN_MS.
     */
    blinked(why) {
        const again = this.blinkAt && this.now() - this.blinkAt < TWICE_MS;
        this.blinkAt = this.now();
        if (again) { this._trip(this.drawing || this.stage(), why + ', twice'); return true; }
        this.log.warn('draw guard: ' + why + '; layers down for a while');
        this.down();
        return false;
    }

    /** Taken down on purpose (Off, the car switching off, the app closing). */
    down() { if (this.drawing) { this.drawing = 0; this.shownAt = 0; this._save(); } }

    /** The driver picked the theme again. */
    clear() { if (this.tripped) { this.tripped = null; this._save(); } }
}

module.exports = { DrawGuard, STAGES, SETTLE_MS, AGAIN_MS, TWICE_MS, REV };
