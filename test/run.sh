#!/bin/sh
# Usage: ./run.sh path/to/grid-view.js
set -e
SRC=$(realpath "$1")
cd "$(dirname "$0")"
cp "$SRC" candidate.js
python3 -m http.server 8765 >/dev/null 2>&1 &
SERVER=$!
trap 'kill $SERVER' EXIT
sleep 1
python3 test_screens.py candidate.js
python3 test_save.py candidate.js 8
python3 test_drag.py candidate.js 25
python3 test_again.py candidate.js 12
python3 test_sizes.py candidate.js 6
python3 test_keys.py candidate.js 6
(cd .. && yarn -s tsc test/arrange.test.ts --outDir test/.arrange --target es2019 --module commonjs --lib es2019,dom --skipLibCheck && node test/.arrange/test/arrange.test.js; rm -rf test/.arrange)
