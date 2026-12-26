'use strict';
/** Builds the app with the kit and gives its engine on the kit's stubbed head unit (no cluster-render, no car). */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const root = path.join(__dirname, '..'), sdk = path.join(root, 'oap-sdk');

module.exports = (sets) => {
    if (!fs.existsSync(path.join(sdk, 'index.js'))) {
        fs.mkdirSync(sdk, { recursive: true });
        fs.writeFileSync(path.join(sdk, 'index.js'), "'use strict';\n// BENCH_STUB: never ship this.\nthrow new Error('BENCH_STUB oap-sdk');\n");
        fs.writeFileSync(path.join(sdk, 'package.json'), '{"name":"oap-sdk","version":"0.0.0-bench-stub","main":"index.js"}\n');
    }
    execFileSync('python3', [path.join(root, 'kit/tools/build.py'), 'm330e_cluster'], { cwd: root, stdio: 'pipe' });
    const stage = path.join(root, 'dist/m330e_cluster'), js = path.join(stage, 'source/javascript');
    const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'm330e-'));
    fs.watch = () => ({ on() { return this; }, close() {} });   // the layouts folder's watcher: not under test, and the sandbox has none
    const lines = [], keep = (...a) => lines.push(a.join(' '));
    const log = { info: keep, warn: keep, error: keep, debug() {} };
    // the car's units, answering reads by "ecu:DID"
    const units = {};
    const { ReadOnlyDiag } = require(path.join(js, 'kit/readonly-diag.js'));
    ReadOnlyDiag.prototype.init = async function () { return this; };
    ReadOnlyDiag.prototype.physical = async (ecu, sid, d) => units[ecu + ':' + Buffer.from(d).toString('hex').toUpperCase()] || null;
    process.env.HUD_CLUSTER_SOCKET = path.join(dataDir, 'none.sock');
    const { headUnit } = require(path.join(root, 'kit/tools/hu-stub.js'));
    const hu = headUnit(stage, { live: true, fresh: true, dataDir, log, image: () => Promise.resolve(), sets: Object.assign({ demo: 'off' }, sets) });
    const Hud = require(path.join(js, 'hud.js'));
    return { hu, hud: new Hud(hu.ctx), units, lines, dataDir };
};
