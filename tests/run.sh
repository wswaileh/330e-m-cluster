#!/bin/sh
# every test: the ones that build the app one after the other (they share dist/), the rest alongside
cd "$(dirname "$0")/.." || exit 1
node tests/app.test.js & a=$!
node tests/hv_power.test.js & b=$!
node tests/phev_range.test.js & c=$!
node tests/layout.test.js && node tests/tokens.test.js && node tests/safety.test.js; r=$?
for p in $a $b $c; do wait $p || r=1; done
exit $r
