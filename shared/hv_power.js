'use strict';
/**
 * hv_power.js - a plug-in hybrid's battery power in kW: + the battery drives the car, - it is being charged.
 * Pack voltage x current, read (never written) from the battery unit (SME, 0x07). The identifiers and the sign are
 * Redline's (cauliflowermossgrape/idrive7-apps, apps/redline/electrical.js, MIT). Plain Node 8.
 */
const SME = 0x07;
const HV_V = [
    { ecu: SME, did: 'DDB4', bytes: 2, factor: 0.01, min: 150, max: 500, timeoutMs: 600 },
    { ecu: SME, did: 'DD68', bytes: 2, factor: 0.01, min: 150, max: 500, timeoutMs: 800 },
    { ecu: SME, did: 'DD66', bytes: 2, factor: 0.01, min: 150, max: 500, timeoutMs: 800 },
    { ecu: SME, did: 'DDEF', bytes: 2, factor: 1, min: 150, max: 500, timeoutMs: 800 },
];
const HV_A = [{ ecu: SME, did: 'DD69', bytes: 4, factor: 0.01, signed: true, min: -800, max: 800, timeoutMs: 600 }];
const SIGN = -1;
const STALE_MS = 3000, MISSES = 3, RETRY_MS = 60000;
const VOLT_MS = 5000;             // the pack voltage moves slowly: asked this often, the current every time
const isNum = (v) => typeof v === 'number' && isFinite(v);

class HvPower {
    /** reader: the kit's DidReader. */
    constructor(reader, now) { this.reader = reader; this.now = now || Date.now; this.v = null; this.at = 0; this.miss = 0; this.tried = 0; this.volts = null; this.voltsAt = 0; }

    async poll() {
        if (this.miss >= MISSES && this.now() - this.tried < RETRY_MS) return;
        this.tried = this.now();
        if (!isNum(this.volts) || this.now() - this.voltsAt >= VOLT_MS) { this.volts = await this.reader.value('hvV', HV_V); this.voltsAt = this.now(); }
        const volts = this.volts;
        const amps = isNum(volts) ? await this.reader.value('hvA', HV_A) : null;
        if (!isNum(volts) || !isNum(amps)) { this.miss++; return; }
        this.v = volts * amps / 1000 * SIGN; this.at = this.now(); this.miss = 0;
    }

    kw() { return this.v !== null && this.now() - this.at < STALE_MS ? this.v : null; }
}

module.exports = { HvPower };
