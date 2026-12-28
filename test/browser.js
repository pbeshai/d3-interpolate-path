// Generate a self-contained comparison page. Run after npm test and open
// build/browser.html in any modern browser. No test server is needed.
const fs = require('fs');
const { execFileSync } = require('child_process');
const { minify } = require('uglify-js');

const baseline = execFileSync(
  'git',
  ['show', '293005e:docs/d3-interpolate-path.js'],
  { encoding: 'utf8' }
);
const umd = fs.readFileSync('build/d3-interpolate-path.js', 'utf8');
const minified = minify(umd);
if (minified.error) throw minified.error;
const esm = fs.readFileSync('build/d3-interpolate-path.mjs').toString('base64');

// Reuse the demo inputs, including their exclusion callbacks, without loading D3.
const demo = fs.readFileSync('docs/examples.js', 'utf8');
const fixtures = demo.match(/var examples = \[[\s\S]*?\n\];/);
if (!fixtures) throw new Error('Missing demo examples');

async function compare(reference, builds, cases) {
  const svg = document.querySelector('svg');
  const path = svg.querySelector('path');
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 220;
  const context = canvas.getContext('2d', { willReadFrequently: true });

  function geometry(d) {
    path.setAttribute('d', d);
    const box = path.getBBox();
    return [path.getTotalLength(), box.x, box.y, box.width, box.height];
  }

  async function pixels(d) {
    path.setAttribute('d', d);
    const image = new Image();
    image.src =
      'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg.outerHTML);
    await image.decode();
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0);
    const data = context.getImageData(0, 0, canvas.width, canvas.height).data;
    if (!data.some(Boolean)) throw new Error('Blank raster for ' + d);
    return data;
  }

  function equal(a, b) {
    if (Object.is(a, b)) return true;
    if (!a || !b || typeof a !== 'object' || typeof b !== 'object')
      return false;
    const keys = Object.keys(a);
    const other = Object.keys(b);
    return (
      keys.length === other.length &&
      keys.every((key, i) => key === other[i] && equal(a[key], b[key]))
    );
  }

  function prepare(lib, a, b, options) {
    const from = lib.pathCommandsFromString(a);
    const to = lib.pathCommandsFromString(b);
    return {
      from,
      to,
      string: lib.interpolatePath(a, b, options),
      commands: lib.interpolatePathCommands(from, to, options),
    };
  }

  cases.push(
    {
      name: 'arc flags',
      a: 'M35,115A130,85,0,0,1,265,115',
      b: 'M50,100A110,80,20,1,0,250,100',
    },
    {
      name: 'relative',
      a: 'M20,40l35,75q25,-55,60,0t65,0h35v30',
      b: 'M30,90l25,-45q35,100,80,15t70,10h50v90',
    },
    {
      name: 'subpaths',
      a: 'M20,150L120,10L240,150ZM100,130L90,90L120,60Z',
      b: 'M60,110L160,50L270,185ZM140,115L155,80L195,110Z',
    },
    {
      name: 'unsnapped',
      a: 'M10,170Q40,115,75,100Q130,80,150,135Q260,150,295,80',
      b: 'M10,20Q180,250,295,20',
      excludeSegment: { snapEndsToInput: false },
    },
    {
      name: 'many splits',
      a: 'M1,2C5,190,150,15,300,100',
      b: 'M0,0' + 'C10,20,80,90,270,90'.repeat(100),
    }
  );

  const rasterCases = new Set([
    'cubic simple',
    'quadratic simple',
    'bigger d3-area example',
    'shape example',
    'arc flags',
    'relative',
    'subpaths',
    'unsnapped',
  ]);
  const results = {};
  for (const [format, lib] of Object.entries(builds)) {
    let frames = 0;
    let rasters = 0;
    for (const example of cases) {
      const { a, b, name, excludeSegment } = example;
      for (const [start, end] of [
        [a, b],
        [b, a],
      ]) {
        const before = prepare(reference, start, end, excludeSegment);
        const after = prepare(lib, start, end, excludeSegment);
        if (!equal(before.from, after.from) || !equal(before.to, after.to)) {
          throw new Error(format + ' parse mismatch for ' + name);
        }
        for (let i = 0; i <= 20; i++) {
          const t = i / 20;
          const direction = start === a ? 'forward' : 'reverse';
          const label = `${format} ${name} ${direction} at t=${t}`;
          const expected = before.string(t);
          const actual = after.string(t);
          if (expected !== actual) throw new Error('String mismatch ' + label);
          if (!equal(before.commands(t), after.commands(t)))
            throw new Error('Command mismatch ' + label);
          if (expected && !equal(geometry(expected), geometry(actual)))
            throw new Error('SVG geometry mismatch ' + label);
          frames++;

          // Compare native SVG rasterization on nonempty paths with a known viewBox.
          if (i % 5 === 0 && rasterCases.has(name)) {
            path.setAttribute(
              'fill',
              example.className === 'filled' ? 'teal' : 'none'
            );
            const left = await pixels(expected);
            const right = await pixels(actual);
            if (!left.every((value, index) => value === right[index]))
              throw new Error('Pixel mismatch ' + label);
            rasters++;
          }
        }
      }
    }
    if (rasters !== rasterCases.size * 2 * 5) {
      throw new Error('Missing raster comparisons in ' + format);
    }
    results[format] = { frames, rasters };
  }
  return results;
}

fs.writeFileSync(
  'build/browser.html',
  `<!doctype html><meta charset="utf-8">
<title>d3-interpolate-path browser comparison</title>
<pre>Running…</pre>
<svg xmlns="http://www.w3.org/2000/svg" width="320" height="220" viewBox="-10 -10 320 220">
  <path stroke="black" stroke-width="2" fill="none"></path>
</svg>
<script>${fixtures[0]}</script>
<script>${baseline}</script>
<script>const original = window.d3; window.d3 = {};</script>
<script>${umd}</script>
<script>const current = window.d3; window.d3 = {};</script>
<script>${minified.code}</script>
<script>
function finish(result) {
  window.result = result;
  document.querySelector('pre').textContent = JSON.stringify(result, null, 2);
}
import('data:text/javascript;base64,${esm}')
  .then(esm => (${compare})(original, {umd:current, minified:window.d3, esm}, examples))
  .then(builds => finish({pass:true, builds}))
  .catch(error => finish({pass:false, error:String(error), stack:error.stack}));
</script>`
);
