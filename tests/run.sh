#!/bin/sh
# every test, one after the other; stops at the first failure
cd "$(dirname "$0")/.." && for t in tests/*.test.js; do node "$t" || exit 1; done
