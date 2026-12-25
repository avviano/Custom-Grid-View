# Test kit for Drag Grid

Simulates how Home Assistant loads, edits and saves a grid view, in a real Chrome.

Needs Python 3, `pip install playwright`, and Chrome or Chromium (or run `playwright install chromium`).

    yarn build
    ./test/run.sh dist/grid-view.js

Expected result for a good build:

* test_screens: 9 lines "ok", "screens failed: 0"
* test_save: runs 24, all other counts 0
* test_drag: runs 25, dragged 25, all other counts 0
* test_again: runs 12, all other counts 0 (edits several times without a reload)
* test_sizes: runs 6, failed empty (every screen size keeps its own layout)
* test_keys: runs 6, all other counts 0 (a card is pasted on the same page)
* arrange: runs 3000, failed empty (random pages for the converter)

`original-0.0.4.js` is the original release by zsarnett (MIT). Run it to see how a broken build fails.
