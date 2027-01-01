'use strict';
/**
 * glide.js - a needle's value between the car's samples. The car has a new speed and new revs about 8 to 20 times a
 * second, unevenly, and the cluster is drawn 30 times, so a needle that follows each sample moves in fits. This one shows
 * where the value was LATE_MS ago, on the straight line between the changes around that moment, its corners rounded over
 * ROUND_MS. The same value sent again is no news: taken as "stood still until now" it made the revs jump at each change
 * (filmed on the 330e: new about every 117 ms). LATE_MS is longer than that, so the next change is there in time.
 * That is "smooth", one of three ways to move (setting "needles"). "mview": as bimmer-lab's M view moves its revs, a filter
 * towards the last reading. "quick": as cauliflowermossgrape's Redline, moved on along the last change until the next one
 * comes, rounded over QUICK_MS: nearly no delay, but it runs on a little when the revs turn round.
 * Plain Node 8.
 */
const LATE_MS = 150, ROUND_MS = 25, MVIEW_MS = 120, QUICK_MS = 50;
const isNum = (v) => typeof v === 'number' && isFinite(v);

class Glide {
    /** close: nearer than this to the reading it rests on it. */
    constructor(close) { this.close = close; this.reset(); }
    reset() { this.s = []; this.v = null; this.last = 0; this.rate = 0; this.gap = 0; }

    /** The reading (null: none) that came at time `came`; what the needle shows at `now`, ms; `how` it moves. */
    at(raw, came, now, how) {
        if (!isNum(raw)) { this.reset(); return null; }
        if (!isNum(came) || came > now) came = now;
        const s = this.s;
        if (this.v === null || now < this.last || now - this.last > 1000) {     // the first, or after a pause: straight there
            this.s = [[came, raw]]; this.last = now; this.v = raw; this.rate = 0;
            return raw;
        }
        const end = s[s.length - 1];
        if (raw !== end[1]) {
            if (came <= end[0]) came = now;
            this.gap = came - end[0];
            this.rate = this.gap > 15 && this.gap < 300 ? (raw - end[1]) / this.gap : 0;        // per ms; longer: no climb, a new one
            if (this.gap > LATE_MS) s.push([came - LATE_MS, end[1]]);       // it stood still until then
            s.push([came, raw]);
        }
        const t = now - LATE_MS;
        while (s.length > 1 && s[1][0] <= t) s.shift();
        const a = s[0], b = s[1], age = now - s[s.length - 1][0];
        let to, tau = ROUND_MS, resting = s.length === 1;
        if (how === 'mview') { to = raw; tau = MVIEW_MS; resting = true; } else if (how === 'quick') {
            resting = age > Math.min(this.gap * 1.2, 150);
            to = resting ? raw : Math.max(0, raw + this.rate * age); tau = QUICK_MS;
        } else to = b && t > a[0] ? a[1] + (b[1] - a[1]) * (t - a[0]) / (b[0] - a[0]) : a[1];
        this.v += (to - this.v) * (1 - Math.exp(-(now - this.last) / tau));
        this.last = now;
        if (resting && Math.abs(raw - this.v) < this.close) this.v = raw;
        return this.v;
    }
}

module.exports = { Glide };
