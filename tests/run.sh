#!/bin/sh
# every test: the ones that build the app one after the other (they share dist/), the rest alongside
cd "$(dirname "$0")/.." || exit 1
node tests/app.test.js & a=$!
node tests/hv_power.test.js & b=$!
node tests/draw_guard.test.js & c=$!
node tests/light.test.js & d=$!
node tests/glide.test.js & e=$!
node tests/layout.test.js && node tests/tokens.test.js && node tests/safety.test.js && node tests/guard_engine.test.js; r=$?
for p in $a $b $c $d $e; do wait $p || r=1; done
exit $r
