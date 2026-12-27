'use strict';
// What the cluster itself has to work out. On one real 330e: 0.1.2 (loop load 9562) restarted it, 0.2.0 (light, but looking a
// 1580x1620 picture up) was taken off it again and again, and bimmer-lab's M view stayed up (load 6780, 66 uniform vectors,
// no picture read, 10 layers with 4465268 bytes of pictures). So: of M view's kind, and under it in all of those.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const shaders = require('../shared/shaders');
const budget = require('../tools/shader_budget');
const d = JSON.parse(fs.readFileSync(path.join(__dirname, '../apps/m330e_cluster/hud/layouts/m330e.json'), 'utf8'));
const src = shaders.mview.replace(/\/\/[^\n]*/g, '');
assert.strictEqual(src.split(/\bfor\s*\(/).length, 2, 'one loop'); assert(!/\bwhile\s*\(/.test(src));
const loop = src.slice(src.indexOf('for ('), src.indexOf('if (q.x < 794.0'));
assert(loop.length > 200 && !/\b(atan|sin|cos|acos|asin|tan|pow|exp)\s*\(/.test(loop), 'no trigonometry in it');
const m = d.widgets[0], out = budget.layer(shaders.mview, m.w, m.h, 'panel');
assert(out.level !== 'crash' && out.reads === 0 && out.uniforms < 66 && out.tokens < 4000, out.text);
assert(out.load === undefined ? /loop load/.test(out.text) : true);
const load = Number(/loop load (\d+)/.exec(out.text)[1]); assert(load < 5500, out.text);
assert(!/\.asset\(/.test(fs.readFileSync(path.join(__dirname, '../shared/hud.js'), 'utf8').split("w.type === 'mview'")[1].split("w.type === 'vdash'")[0]), 'no picture');
assert(!/\b(long|short|half|fixed|double|input|output|sampler3D|namespace|using)\b/.test(src), 'a word GLSL keeps for itself');
const effects = d.widgets.filter((w) => ['text', 'stripe', 'fill'].indexOf(w.type) < 0);
assert.deepStrictEqual(effects.map((w) => w.type), ['mview'], 'one drawing, the rest pictures');

// every constant the engine names is there: a missing one only throws when its line runs, and the engine swallows that
['hud', 'draw_guard', 'shaders', 'layouts', 'page'].forEach((f) => {
    const code = fs.readFileSync(path.join(__dirname, '../shared', f + '.js'), 'utf8')
        .replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*|`(?:\\[\s\S]|[^`\\])*`|'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"/g, "''")      // comments and strings
        .replace(/([(,=:[!&|?{};\s])\/(?:\\.|\[[^\]\n]*\]|[^\/\\\n])+\/[gimuy]*/g, '$1null');                             // and patterns
    const named = new Set(code.match(/(?<![.\w$'"])[A-Z][A-Z0-9_]+[A-Z0-9]\b(?!\s*:)/g) || []);
    named.forEach((n) => assert(new RegExp('(?:const|let|var)\\s[^;]*\\b' + n + '\\b').test(code) || n in global, f + '.js: ' + n + ' is not defined'));
});
console.log('light: ok');
