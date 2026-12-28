# Path interpolation performance

A D3 transition builds an interpolator once, then calls it for each frame. Setup determines how long it takes for the transition to start. Frame cost determines how much time is left for the browser to parse the path and draw it.

## Reproduce the measurements

Run these commands from the repository root after installing the development dependencies. The reference is the checked-in UMD bundle from commit `293005e`, verified to match a fresh build of that revision.

```sh
npm test
git show 293005e:docs/d3-interpolate-path.js > build/baseline.cjs
node benchmark/index.js build/baseline.cjs
node benchmark/index.js build/baseline.cjs 50000
```

Omit the baseline argument to measure just the current build. A second argument selects a setup-only test that grows a line by one command. The large cases can take a few minutes on the old build.

Each result is the median of seven samples after warmup. Each sample times at least 40 ms of work. The two builds take turns going first. Counts include the initial move. Line coordinates have integer x and decimal y values. Cubics have two additional control points. Frame tests cycle from 1/60 to 59/60 to avoid the endpoint shortcuts and read a character in the middle of each SVG string so V8 has to materialize it. The command API receives pre-parsed inputs.

## What changed

1. **Parsing.** The tokenizer and numeric conversion are unchanged. Moves, lines, smooth quadratic endpoints and cubics can be constructed with named properties directly. Other commands still follow the argument table.
2. **Matching lengths.** A path needs corresponding commands for every point in the other path. The original extension loop concatenated each split segment onto a growing array. For two nearly equal paths of length n, that copied about n²/2 references, even when only one new point was needed. Counting pieces and appending to one array makes extension linear in the output size. Equal lengths already skipped this step.
3. **Preserving geometry.** Splitting happens before command conversion. For absolute L, Q and C commands, de Casteljau subdivision emits one piece and carries the remaining control points forward. This removes the recursive arrays while retaining the same arithmetic order and relative split parameters. Other segment types still repeat a point. Exclusions redirect extra points to a neighbor and keep the original callback order.
4. **Generating frames.** Command interpolation still reuses mutable objects and reads live coordinates. Named property accesses replace the transpiled iterator in the most common cases. The string API normally writes coordinates directly into the result, avoiding a second set of commands, a second traversal and per-command arrays. An exclusion callback can retain and change objects, so those calls use the command interpolator.
5. **Exact results.** The order of `(1 - t) * a + t * b` matters. Rewriting it as `a + t * (b - a)`, simplifying equal coordinates or rounding decimals can change the serialized SVG. Arc flags still round to integers. The start is the prepared path, and a snapped end returns the original target, including its whitespace or array identity.

## Local measurements

Node 26.15.1 on an Intel Core i9-9900K. All times below are milliseconds, measured before → after. These measure library work only. Browser layout, SVG parsing and painting are outside the timed region.

| Commands | SVG setup | One SVG frame | One command frame | SVG setup + 59 frames | Total speedup |
| --- | ---: | ---: | ---: | ---: | ---: |
| Line 10 → 15 | 0.0102 → 0.0036 | 0.0064 → 0.0020 | 0.0021 → 0.00033 | 0.401 → 0.124 | 3.25× |
| Line 1,000 → 1,000 | 0.55 → 0.30 | 0.422 → 0.120 | 0.131 → 0.019 | 26.55 → 7.99 | 3.32× |
| Line 500 → 1,000 | 0.79 → 0.24 | 0.475 → 0.180 | 0.135 → 0.020 | 27.92 → 10.31 | 2.71× |
| Cubic 500 → 1,000 | 1.62 → 0.67 | 1.088 → 0.505 | 0.427 → 0.027 | 61.50 → 28.53 | 2.16× |
| Line 9,999 → 10,000 | 47.17 → 3.36 | 4.911 → 1.684 | 1.358 → 0.203 | 339.19 → 102.31 | 3.32× |
| Line 39,999 → 40,000 | 1,570 → 19.11 | 21.118 → 7.444 | 6.065 → 0.847 | 2,829 → 466 | 6.07× |

In a separate 49,999 → 50,000 line setup test, SVG setup fell from 2,252 to 23.4 ms (96×) and command setup fell from 1,962 to 18.6 ms (106×). This case stresses the old quadratic loop. Equal-length command setup at 1,000 points was essentially unchanged at 0.22 ms. Exact decimal formatting still accounts for much of the time to generate an SVG frame.

The existing speed-check fixture in `test/interpolatePath-test.js` contains two long cubic paths with 1,489 and 539 commands. Running the same timing procedure separately on that pair gave 92.0 → 39.8 ms for setup plus 59 SVG frames (2.31×).

## Compatibility checks

The test suite includes exact multi-split values, exclusions, mutable command references, mixed curves, arc rounding and endpoint behavior. During development the old and new bundles also ran side by side on 51,110 deterministic input pairs. The comparison checked exact strings and numbers, property order, shared references, mutations and callback arguments. All 27 demo examples plus five extra cases were rendered with librsvg 2.61.3 at 21 positions in both directions. All 1,344 pairs of frames matched.

### Run the comparison in a browser

From a checkout containing commit `293005e`, run `npm test` followed by `node test/browser.js`. Open `build/browser.html` in the browser you want to check. The page runs locally and reports the results in the document and in `window.result`.

The page loads the original UMD bundle alongside the new UMD, minified UMD and ES module builds. It compares the parser, command arrays, exact path strings and SVG geometry for the 27 demo examples plus five browser fixtures in both directions. For eight of these cases it also renders both outputs to a canvas and compares every RGBA byte. Each comparison uses the same browser for both builds so differences in antialiasing between engines do not affect the result.
