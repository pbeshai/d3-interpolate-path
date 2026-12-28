const tape = require('tape');
const {
  interpolatePath,
  interpolatePathCommands,
  pathCommandsFromString,
} = require('../');

tape(
  'parsing preserves command case, argument order and numeric conversion',
  (t) => {
    const commands = pathCommandsFromString('m.5,-2e-3l3 4c1 2 3 4 5 6T7,8Z');
    t.same(commands, [
      { type: 'm', x: 0.5, y: -0.002 },
      { type: 'l', x: 3, y: 4 },
      { type: 'c', x1: 1, y1: 2, x2: 3, y2: 4, x: 5, y: 6 },
      { type: 'T', x: 7, y: 8 },
      { type: 'Z' },
    ]);
    t.same(Object.keys(commands[2]), [
      'type',
      'x1',
      'y1',
      'x2',
      'y2',
      'x',
      'y',
    ]);
    t.end();
  }
);

tape('successive splits preserve the exact floating-point results', (t) => {
  const line = interpolatePath('M0,0L9,18', 'M0,0L1,1L2,2L3,3');
  t.equal(line(0), 'M0,0L3,6L5.999999999999999,11.999999999999998L9,18');

  const quadratic = interpolatePath(
    'M0,0Q6,12,12,0',
    'M0,0Q0,0,4,0Q4,0,8,0Q8,0,12,0'
  );
  t.equal(
    quadratic(0),
    'M0,0Q2,4,4,5.333333333333334Q6,6.666666666666666,7.999999999999999,5.333333333333333Q10,4,12,0'
  );

  const cubic = interpolatePath(
    'M0,0C0,8,8,8,8,0',
    'M0,0' + 'C0,0,0,0,0,0'.repeat(4)
  );
  t.equal(
    cubic(0),
    'M0,0C0,2,0.5,3.5,1.25,4.5C2,5.5,3,6,4,6C5,6,6,5.5,6.75,4.5C7.5,3.5,8,2,8,0'
  );
  t.end();
});

tape('area exclusions preserve the vertical edge and callback order', (t) => {
  const calls = [];
  const interpolate = interpolatePath(
    'M0,42L300,129L300,200L0,200Z',
    'M0,77L150,95L300,81L300,200L150,200L0,200Z',
    (a, b) => {
      calls.push([a.y, b.y]);
      return a.x === 300 && b.x === 300;
    }
  );
  t.equal(interpolate(0.5), 'M0,59.5L150,90.25L300,105L300,200L150,200L0,200Z');
  t.same(calls, [
    [42, 129],
    [42, 129],
    [129, 200],
    [129, 200],
    [200, 200],
  ]);
  t.end();
});

tape('callbacks can still retain the starting command', (t) => {
  let start;
  const interpolate = interpolatePath('M0,0L8,8', 'M2,2L4,4L6,6', (a) => {
    start = a;
    return false;
  });
  start.x = 10;
  start.type = 'H';
  t.equal(interpolate(0), 'H10L4,4L8,8');
  t.equal(interpolate(0.5), 'M6,1L4,4L7,7');
  t.end();
});

tape(
  'command frames are reused, separate from endpoints and live inputs',
  (t) => {
    const a = [{ type: 'M', x: 1, y: 2, label: 'first' }];
    const b = pathCommandsFromString('M5,6L7,8L9,10');
    const interpolate = interpolatePathCommands(a, b);
    const start = interpolate(0);
    const frame = interpolate(0.25);
    const point = frame[1];
    t.equal(start[0], a[0]);
    t.equal(start[1], start[2]);
    t.notEqual(frame[1], frame[2]);
    t.equal(frame[0].label, 'first');
    a[0].x = 3;
    b[0].y = 8;
    t.equal(interpolate(0.5), frame);
    t.equal(frame[1], point);
    t.same(frame[0], { type: 'M', x: 4, y: 5, label: 'first' });
    t.equal(interpolate(0), start);
    t.equal(interpolate(1), b);
    t.end();
  }
);

tape(
  'both APIs interpolate mixed curves and round arc flags identically',
  (t) => {
    const a = 'M2,4Q2,6,6,8S10,12,14,16A15,25,10,0,1,3,5Z';
    const b = 'M6,8Q6,2,10,0S2,4,6,8A11,5,30,1,0,5,7Z';
    const mid = 'M4,6Q4,4,8,4S6,8,10,12A13,15,20,1,1,4,6Z';
    t.equal(interpolatePath(a, b)(0.5), mid);
    const commands = interpolatePathCommands(
      pathCommandsFromString(a),
      pathCommandsFromString(b)
    );
    t.same(commands(0.5), pathCommandsFromString(mid));
    t.end();
  }
);

tape(
  'snapping and zero-time values stay distinct from computed frames',
  (t) => {
    const a = 'M0,0L1,1L2,2';
    const b = ' M3,3 L5,5 ';
    t.equal(interpolatePath(a, b)(1), b);
    t.equal(interpolatePath(a, b, {})(1), 'M3,3L4,4L5,5');
    t.equal(interpolatePath('M1,2', 'M1e309,2')(0), 'M1,2');
    t.end();
  }
);

tape('invalid command names throw only on computed frames', (t) => {
  for (const type of ['constructor', 'toString', '__proto__', 'X']) {
    const commands = [{ type }];
    const interpolate = interpolatePathCommands(commands, commands);
    t.same(interpolate(0), commands);
    t.equal(interpolate(1), commands);
    t.throws(() => interpolate(0.5), TypeError, type);
  }
  t.end();
});
