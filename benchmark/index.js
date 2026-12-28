// Run after npm run build. Optionally pass the path to an older UMD build.
const { performance } = require('perf_hooks');
const { resolve } = require('path');
const current = require('../');
const baseline = process.argv[2] && require(resolve(process.argv[2]));
const setupSize = Number(process.argv[3]);

function path(length, phase, cubic) {
  let d = 'M0,100';
  for (let i = 1; i < length; ++i) {
    const y = Math.round(100000 + 80000 * Math.sin(i / 20 + phase)) / 1000;
    d += cubic
      ? `C${i - 0.75},${y - 1},${i - 0.25},${y + 1},${i},${y}`
      : `L${i},${y}`;
  }
  return d;
}

// Vary t and read the middle of the result to include flattening string ropes.
function frames(interpolate) {
  let i = 0;
  return () => {
    const result = interpolate(((i++ % 59) + 1) / 60);
    const mid = result.length >> 1;
    return typeof result === 'string' ? result.charCodeAt(mid) : result[mid].y;
  };
}

function workloads(lib, a, b) {
  const start = lib.pathCommandsFromString(a);
  const end = lib.pathCommandsFromString(b);
  const strings = () => lib.interpolatePath(a, b);
  const commands = () => lib.interpolatePathCommands(start, end);
  return {
    'parse target': () => lib.pathCommandsFromString(b),
    'string setup': strings,
    'string frame': frames(strings()),
    'command setup': commands,
    'command frame': frames(commands()),
    'setup + 59 string frames': () => {
      const frame = frames(strings());
      let sum = 0;
      for (let i = 0; i < 59; ++i) sum += frame();
      return sum;
    },
  };
}

let sink;
function sample(fn) {
  const start = performance.now();
  let count = 0;
  do {
    sink = fn();
    ++count;
  } while (performance.now() - start < 40);
  return (performance.now() - start) / count;
}

function median(samples) {
  return samples.sort((a, b) => a - b)[samples.length >> 1];
}

console.log(`Node ${process.version}, median milliseconds per operation`);
const cases = setupSize
  ? [[setupSize - 1, setupSize]]
  : [
      [10, 15],
      [1000, 1000],
      [500, 1000],
      [500, 1000, true],
      [9999, 10000],
      [39999, 40000],
    ];
for (const [from, to, cubic] of cases) {
  const a = path(from, 0, cubic);
  const b = path(to, 1, cubic);
  const now = workloads(current, a, b);
  const old = baseline && workloads(baseline, a, b);
  console.log(`\n${cubic ? 'Cubics' : 'Lines'} ${from} -> ${to}`);
  for (const name of Object.keys(now)) {
    if (setupSize && !name.endsWith('setup')) continue;
    const before = [];
    const after = [];
    // Warm up both builds, then alternate order between samples.
    sample(now[name]);
    if (old) sample(old[name]);
    for (let i = 0; i < 7; ++i) {
      if (old && i % 2) before.push(sample(old[name]));
      after.push(sample(now[name]));
      if (old && !(i % 2)) before.push(sample(old[name]));
    }
    const ms = median(after);
    const original = old && median(before);
    const comparison = old
      ? `${original.toFixed(5)} -> ${ms.toFixed(5)}  ${(original / ms).toFixed(
          2
        )}x`
      : ms.toFixed(5);
    console.log(name.padEnd(26), comparison);
  }
}
if (sink === undefined) throw new Error('Missing result');
