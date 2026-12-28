function interpolate(a, b, t) {
  return {
    x: (1 - t) * a.x + t * b.x,
    y: (1 - t) * a.y + t * b.y,
  };
}

// Rebuild even unsplit commands to preserve their key order, omit extra
// properties and keep the result independent of the original endpoint.
function toCommand(end, first, second) {
  if (second) {
    return {
      x2: second.x,
      y2: second.y,
      x1: first.x,
      y1: first.y,
      x: end.x,
      y: end.y,
      type: 'C',
    };
  }
  if (first) {
    return {
      x1: first.x,
      y1: first.y,
      x: end.x,
      y: end.y,
      type: 'Q',
    };
  }
  return { x: end.x, y: end.y, type: 'L' };
}

/**
 * Append equal parameter intervals of a line, quadratic or cubic Bézier.
 * https://pomax.github.io/bezierinfo/
 * Use de Casteljau's algorithm, emitting the left curve at each split and
 * carrying only the right curve forward to the next iteration.
 *
 * For a cubic A-B-C-D, AB is the point at t between A and B, ABC is the
 * point at t between AB and BC, and so on. The two pieces share ABCD.
 *   left  = A, AB, ABC, ABCD
 *   right = ABCD, BCD, CD, D
 */
export default function splitCurve(start, end, count, extended) {
  let a = { x: start.x, y: start.y };
  // The available control points determine the degree of the curve.
  const first = end.x1 != null ? { x: end.x1, y: end.y1 } : null;
  const second = end.x2 != null ? { x: end.x2, y: end.y2 } : null;
  let b = first || second;
  let c = first && second;
  const d = { x: end.x, y: end.y };
  const step = 1 / count;

  for (let i = 0; i < count - 1; ++i) {
    // Split one step relative to the remaining curve. For three pieces
    // this takes 1/3 of the original, then about 1/2 of the remainder.
    const t = step / (1 - step * i);
    if (c) {
      const ab = interpolate(a, b, t);
      const bc = interpolate(b, c, t);
      const cd = interpolate(c, d, t);
      const abc = interpolate(ab, bc, t);
      const bcd = interpolate(bc, cd, t);
      a = interpolate(abc, bcd, t);
      extended.push(toCommand(a, ab, abc));
      b = bcd;
      c = cd;
    } else if (b) {
      const ab = interpolate(a, b, t);
      b = interpolate(b, d, t);
      a = interpolate(ab, b, t);
      extended.push(toCommand(a, ab));
    } else {
      a = interpolate(a, d, t);
      extended.push(toCommand(a));
    }
  }
  extended.push(toCommand(d, b, c));
}
