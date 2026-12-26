'use strict';
// What the cluster itself has to work out. 0.1.2 (loop load 9562) restarted a real 330e's cluster; the heaviest theme of
// bimmer-lab's set, which runs on cars, is 6780. This drawing has to stay far under both.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const shaders = require('../shared/shaders');
const budget = require('../tools/shader_budget');
const d = JSON.parse(fs.readFileSync(path.join(__dirname, '../apps/m330e_cluster/hud/layouts/m330e.json'), 'utf8'));
const src = shaders.mview.replace(/\/\/[^\n]*/g, '');
assert(!/\bfor\s*\(|\bwhile\s*\(/.test(src), 'no loop');
assert(!/\b(atan|sin|cos|acos|asin|tan|pow)\s*\(/.test(src), 'no trigonometry');
const m = d.widgets[0], out = budget.layer(shaders.mview, m.w, m.h, 'panel');
assert(out.level !== 'crash' && out.reads <= 6 && out.tokens < 1500 && out.uniforms <= 20, out.text);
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
