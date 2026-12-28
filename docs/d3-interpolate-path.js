(function (global, factory) {
typeof exports === 'object' && typeof module !== 'undefined' ? factory(exports) :
typeof define === 'function' && define.amd ? define(['exports'], factory) :
(global = typeof globalThis !== 'undefined' ? globalThis : global || self, factory(global.d3 = global.d3 || {}));
}(this, (function (exports) { 'use strict';

function ownKeys(object, enumerableOnly) {
  var keys = Object.keys(object);

  if (Object.getOwnPropertySymbols) {
    var symbols = Object.getOwnPropertySymbols(object);

    if (enumerableOnly) {
      symbols = symbols.filter(function (sym) {
        return Object.getOwnPropertyDescriptor(object, sym).enumerable;
      });
    }

    keys.push.apply(keys, symbols);
  }

  return keys;
}

function _objectSpread2(target) {
  for (var i = 1; i < arguments.length; i++) {
    var source = arguments[i] != null ? arguments[i] : {};

    if (i % 2) {
      ownKeys(Object(source), true).forEach(function (key) {
        _defineProperty(target, key, source[key]);
      });
    } else if (Object.getOwnPropertyDescriptors) {
      Object.defineProperties(target, Object.getOwnPropertyDescriptors(source));
    } else {
      ownKeys(Object(source)).forEach(function (key) {
        Object.defineProperty(target, key, Object.getOwnPropertyDescriptor(source, key));
      });
    }
  }

  return target;
}

function _typeof(obj) {
  "@babel/helpers - typeof";

  if (typeof Symbol === "function" && typeof Symbol.iterator === "symbol") {
    _typeof = function (obj) {
      return typeof obj;
    };
  } else {
    _typeof = function (obj) {
      return obj && typeof Symbol === "function" && obj.constructor === Symbol && obj !== Symbol.prototype ? "symbol" : typeof obj;
    };
  }

  return _typeof(obj);
}

function _defineProperty(obj, key, value) {
  if (key in obj) {
    Object.defineProperty(obj, key, {
      value: value,
      enumerable: true,
      configurable: true,
      writable: true
    });
  } else {
    obj[key] = value;
  }

  return obj;
}

function _extends() {
  _extends = Object.assign || function (target) {
    for (var i = 1; i < arguments.length; i++) {
      var source = arguments[i];

      for (var key in source) {
        if (Object.prototype.hasOwnProperty.call(source, key)) {
          target[key] = source[key];
        }
      }
    }

    return target;
  };

  return _extends.apply(this, arguments);
}

function interpolate(a, b, t) {
  return {
    x: (1 - t) * a.x + t * b.x,
    y: (1 - t) * a.y + t * b.y
  };
} // Rebuild even unsplit commands to preserve their key order, omit extra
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
      type: 'C'
    };
  }

  if (first) {
    return {
      x1: first.x,
      y1: first.y,
      x: end.x,
      y: end.y,
      type: 'Q'
    };
  }

  return {
    x: end.x,
    y: end.y,
    type: 'L'
  };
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


function splitCurve(start, end, count, extended) {
  var a = {
    x: start.x,
    y: start.y
  }; // The available control points determine the degree of the curve.

  var first = end.x1 != null ? {
    x: end.x1,
    y: end.y1
  } : null;
  var second = end.x2 != null ? {
    x: end.x2,
    y: end.y2
  } : null;
  var b = first || second;
  var c = first && second;
  var d = {
    x: end.x,
    y: end.y
  };
  var step = 1 / count;

  for (var i = 0; i < count - 1; ++i) {
    // Split one step relative to the remaining curve. For three pieces
    // this takes 1/3 of the original, then about 1/2 of the remainder.
    var t = step / (1 - step * i);

    if (c) {
      var ab = interpolate(a, b, t);
      var bc = interpolate(b, c, t);
      var cd = interpolate(c, d, t);
      var abc = interpolate(ab, bc, t);
      var bcd = interpolate(bc, cd, t);
      a = interpolate(abc, bcd, t);
      extended.push(toCommand(a, ab, abc));
      b = bcd;
      c = cd;
    } else if (b) {
      var _ab = interpolate(a, b, t);

      b = interpolate(b, d, t);
      a = interpolate(_ab, b, t);
      extended.push(toCommand(a, _ab));
    } else {
      a = interpolate(a, d, t);
      extended.push(toCommand(a));
    }
  }

  extended.push(toCommand(d, b, c));
}

var commandTokenRegex = /[MLCSTQAHVZmlcstqahv]|-?[\d.e+-]+/g; // Argument order for each command in a path. Sharing the same list lets us
// recognize commands with the same fields (including relative commands).

var xy = ['x', 'y'];
var typeMap = {
  M: xy,
  L: xy,
  H: ['x'],
  V: ['y'],
  C: ['x1', 'y1', 'x2', 'y2', 'x', 'y'],
  S: ['x2', 'y2', 'x', 'y'],
  Q: ['x1', 'y1', 'x', 'y'],
  T: xy,
  A: ['rx', 'ry', 'xAxisRotation', 'largeArcFlag', 'sweepFlag', 'x', 'y'],
  Z: []
}; // Add lower case entries too matching uppercase (e.g. 'm' == 'M')

Object.keys(typeMap).forEach(function (key) {
  typeMap[key.toLowerCase()] = typeMap[key];
});
/**
 * Converts a command object to a string to be used in a `d` attribute
 * @param {Object} command A command object
 * @return {String} The string for the `d` attribute
 */

function commandToString(command) {
  return "".concat(command.type).concat(typeMap[command.type].map(function (p) {
    return command[p];
  }).join(','));
}

var conversionMap = {
  x1: 'x',
  y1: 'y',
  x2: 'x',
  y2: 'y'
};
var readFromBKeys = ['xAxisRotation', 'largeArcFlag', 'sweepFlag'];
/**
 * Converts command A to have the same type as command B.
 *
 * e.g., L0,5 -> C0,5,0,5,0,5
 *
 * Uses these rules:
 * x1 <- x
 * x2 <- x
 * y1 <- y
 * y2 <- y
 * rx <- 0
 * ry <- 0
 * xAxisRotation <- read from B
 * largeArcFlag <- read from B
 * sweepflag <- read from B
 *
 * @param {Object} aCommand Command object from path `d` attribute
 * @param {Object} bCommand Command object from path `d` attribute to match against
 * @return {Object} aCommand converted to type of bCommand
 */

function convertToSameType(aCommand, bCommand) {
  // convert (but ignore M types)
  if (aCommand.type !== bCommand.type && bCommand.type.toUpperCase() !== 'M') {
    var aConverted = {};
    Object.keys(bCommand).forEach(function (bKey) {
      var bValue = bCommand[bKey]; // first read from the A command

      var aValue = aCommand[bKey]; // if it is one of these values, read from B no matter what

      if (aValue === undefined) {
        if (readFromBKeys.includes(bKey)) {
          aValue = bValue;
        } else {
          // if it wasn't in the A command, see if an equivalent was
          if (conversionMap[bKey]) {
            aValue = aCommand[conversionMap[bKey]];
          } // if it doesn't have a converted value, use 0


          if (aValue === undefined) {
            aValue = 0;
          }
        }
      }

      aConverted[bKey] = aValue;
    }); // update the type to match B

    aConverted.type = bCommand.type;
    aCommand = aConverted;
  }

  return aCommand;
} // Repeated points share a single copy, as in the original extension algorithm.


function appendCopies(extended, command, count) {
  var copy = _extends({}, command);

  if (copy.type === 'M') {
    copy.type = 'L';
  }

  for (var i = 0; i < count; ++i) {
    extended.push(copy);
  }
}
/**
 * Extends an array of commandsToExtend to the length of the referenceCommands by
 * splitting segments until the number of commands match. Ensures all the actual
 * points of commandsToExtend are in the extended array.
 *
 * @param {Object[]} commandsToExtend The command object array to extend
 * @param {Object[]} referenceCommands The command object array to match in length
 * @param {Function} excludeSegment a function that takes a start command object and
 *   end command object and returns true if the segment should be excluded from splitting.
 * @return {Object[]} The extended commandsToExtend array
 */


function extend(commandsToExtend, referenceCommands, excludeSegment) {
  var numSegments = commandsToExtend.length - 1;
  var numReferenceSegments = referenceCommands.length - 1;
  var segmentRatio = numSegments / numReferenceSegments; // Count how many pieces each original segment should contribute. The
  // extra slot at the end represents copies of the last point.

  var counts = [];

  for (var i = 0; i < numReferenceSegments; ++i) {
    var position = segmentRatio * i;
    var index = Math.floor(position); // Always call the predicate, even on the first visit to a segment.
    // Keep at least one piece of each segment. Redirect extra pieces of an
    // excluded segment to a neighbour (only one hop, even if also excluded).

    if (excludeSegment && index < numSegments && excludeSegment(commandsToExtend[index], commandsToExtend[index + 1]) && counts[index]) {
      index += index > 0 && position % 1 < 0.5 ? -1 : 1;
    }

    counts[index] = (counts[index] || 0) + 1;
  } // Append directly. Concatenating each segment copies the entire prefix
  // on every iteration, which is quadratic for long paths.


  var extended = [commandsToExtend[0]];

  for (var _i = 0; _i < counts.length; ++_i) {
    var start = commandsToExtend[_i];
    var end = commandsToExtend[_i + 1];
    var count = counts[_i];

    if (_i === numSegments) {
      appendCopies(extended, start, count);
    } else if (end.type === 'L' || end.type === 'Q' || end.type === 'C') {
      splitCurve(start, end, count, extended);
    } else {
      appendCopies(extended, start, count - 1);
      extended.push(end);
    }
  }

  return extended;
}
/**
 * Takes a path `d` string and converts it into an array of command
 * objects, including uppercase `Z` commands.
 *
 * @param {String|null} d A path `d` string
 */


function pathCommandsFromString(d) {
  // split into valid tokens
  var tokens = (d || '').match(commandTokenRegex) || [];
  var commands = [];

  for (var i = 0; i < tokens.length; ++i) {
    var type = tokens[i];
    var args = typeMap[type];
    if (!args) continue; // Build the most common shapes directly (M/L/T and C, in either case).

    if (args === xy) {
      commands.push({
        type: type,
        x: +tokens[i + 1],
        y: +tokens[i + 2]
      });
    } else if (args === typeMap.C) {
      commands.push({
        type: type,
        x1: +tokens[i + 1],
        y1: +tokens[i + 2],
        x2: +tokens[i + 3],
        y2: +tokens[i + 4],
        x: +tokens[i + 5],
        y: +tokens[i + 6]
      });
    } else {
      var command = {
        type: type
      };

      for (var j = 0; j < args.length; ++j) {
        command[args[j]] = +tokens[i + j + 1];
      }

      commands.push(command);
    }

    i += args.length;
  }

  return commands;
} // Align the paths once, before interpolating any frames. The arrays are
// private copies. Individual commands can still be shared with the caller.

function prepareCommands(aCommands, bCommands, excludeSegment) {
  // Close the intermediate path if every nonempty input ends in Z.
  var addZ = (aCommands.length === 0 || aCommands[aCommands.length - 1].type === 'Z') && (bCommands.length === 0 || bCommands[bCommands.length - 1].type === 'Z'); // Keep the closing command out of the segment counts.

  if (aCommands.length > 0 && aCommands[aCommands.length - 1].type === 'Z') {
    aCommands.pop();
  }

  if (bCommands.length > 0 && bCommands[bCommands.length - 1].type === 'Z') {
    bCommands.pop();
  } // Grow from or retract to the first point when one input is empty.


  if (!aCommands.length) {
    aCommands.push(bCommands[0]);
  } else if (!bCommands.length) {
    bCommands.push(aCommands[0]);
  }

  if (bCommands.length > aCommands.length) {
    aCommands = extend(aCommands, bCommands, excludeSegment);
  } else if (bCommands.length < aCommands.length) {
    bCommands = extend(bCommands, aCommands, excludeSegment);
  } // Match command types after splitting so the original control points
  // determine the shape of each subdivided curve.


  aCommands = aCommands.map(function (aCommand, i) {
    return convertToSameType(aCommand, bCommands[i]);
  });
  if (addZ) aCommands.push({
    type: 'Z'
  });
  return {
    aCommands: aCommands,
    bCommands: bCommands
  };
}

function getOptions(options) {
  return _typeof(options) === 'object' ? options : {
    excludeSegment: options,
    snapEndsToInput: true
  };
}
/**
 * Interpolate from A to B by extending A and B during interpolation to have
 * the same number of points. This allows for a smooth transition when they
 * have a different number of points.
 *
 * Closes intermediate paths when every nonempty input ends in `Z`.
 *
 * This function works directly with arrays of command objects instead of with
 * path `d` strings (see interpolatePath for working with `d` strings).
 *
 * @param {Object[]} aCommandsInput Array of path commands
 * @param {Object[]} bCommandsInput Array of path commands
 * @param {(Function|Object)} interpolateOptions
 * @param {Function} interpolateOptions.excludeSegment a function that takes a start command object and
 *   end command object and returns true if the segment should be excluded from splitting.
 * @param {Boolean} interpolateOptions.snapEndsToInput a boolean indicating whether end of input should
 *   be sourced from input argument or computed.
 * @returns {Function} Interpolation function that maps t ([0, 1]) to an array of path commands.
 */


function interpolatePathCommands(aCommandsInput, bCommandsInput, interpolateOptions) {
  // make a copy so we don't mess with the input arrays
  var start = aCommandsInput == null ? [] : aCommandsInput.slice();
  var end = bCommandsInput == null ? [] : bCommandsInput.slice();

  var _getOptions = getOptions(interpolateOptions),
      excludeSegment = _getOptions.excludeSegment,
      snapEndsToInput = _getOptions.snapEndsToInput; // both input sets are empty, so we don't interpolate


  if (!start.length && !end.length) {
    return function nullInterpolator() {
      return [];
    };
  }

  var _prepareCommands = prepareCommands(start, end, excludeSegment),
      aCommands = _prepareCommands.aCommands,
      bCommands = _prepareCommands.bCommands; // Reuse the frame objects, leaving the starting commands intact for t = 0.


  var interpolatedCommands = aCommands.map(function (command) {
    return _objectSpread2({}, command);
  });
  return function pathCommandInterpolator(t) {
    // at 1 return the final value without the extensions used during interpolation
    if (t === 1 && snapEndsToInput) {
      return bCommandsInput == null ? [] : bCommandsInput;
    }

    if (t === 0) {
      return aCommands;
    }

    for (var i = 0; i < interpolatedCommands.length; ++i) {
      var a = aCommands[i];
      var b = bCommands[i];
      var out = interpolatedCommands[i];
      var args = typeMap[out.type]; // Read and write named coordinates directly for lines and curves.

      if (args === xy || args === typeMap.C || args === typeMap.Q || args === typeMap.S) {
        if (args === typeMap.C || args === typeMap.Q) {
          out.x1 = (1 - t) * a.x1 + t * b.x1;
          out.y1 = (1 - t) * a.y1 + t * b.y1;
        }

        if (args === typeMap.C || args === typeMap.S) {
          out.x2 = (1 - t) * a.x2 + t * b.x2;
          out.y2 = (1 - t) * a.y2 + t * b.y2;
        }

        out.x = (1 - t) * a.x + t * b.x;
        out.y = (1 - t) * a.y + t * b.y;
      } else {
        // Inherited names such as "constructor" are not argument lists.
        // Reject them only when computing a frame, as the old iterator did.
        if (!Array.isArray(args)) {
          throw new TypeError('Invalid path command type');
        }

        for (var j = 0; j < args.length; ++j) {
          var arg = args[j];
          out[arg] = (1 - t) * a[arg] + t * b[arg]; // Arc flags must be integers (#27).

          if (arg === 'largeArcFlag' || arg === 'sweepFlag') {
            out[arg] = Math.round(out[arg]);
          }
        }
      }
    }

    return interpolatedCommands;
  };
} // At t = 0 the starting value is used verbatim, even if b is non-finite.
// Keep the arithmetic order for all other t, including unsnapped t = 1.

function interpolateNumber(a, b, t) {
  return t === 0 ? a : (1 - t) * a + t * b;
} // Emit the path in a single pass without allocating intermediate command
// objects or building an array of strings for each command.


function interpolateString(aCommands, bCommands, t) {
  var path = '';

  for (var i = 0; i < aCommands.length; i++) {
    var a = aCommands[i];
    var b = bCommands[i];
    var args = typeMap[a.type];
    path += a.type; // Lines, moves and cubic curves dominate D3 paths. Read these
    // coordinates directly to avoid looking up each field by name.

    if (args === xy || args === typeMap.C) {
      if (args === typeMap.C) {
        path += interpolateNumber(a.x1, b.x1, t) + ',' + interpolateNumber(a.y1, b.y1, t) + ',' + interpolateNumber(a.x2, b.x2, t) + ',' + interpolateNumber(a.y2, b.y2, t) + ',';
      }

      path += interpolateNumber(a.x, b.x, t) + ',' + interpolateNumber(a.y, b.y, t);
    } else {
      for (var j = 0; j < args.length; j++) {
        var arg = args[j];
        var value = interpolateNumber(a[arg], b[arg], t);
        if (j) path += ',';
        path += t !== 0 && (arg === 'largeArcFlag' || arg === 'sweepFlag') ? Math.round(value) : value;
      }
    }
  }

  return path;
}
/** @typedef InterpolateOptions  */

/**
 * Interpolate from A to B by extending A and B during interpolation to have
 * the same number of points. This allows for a smooth transition when they
 * have a different number of points.
 *
 * Closes intermediate paths when every nonempty input ends in `Z`.
 *
 * @param {String} a The `d` attribute for a path
 * @param {String} b The `d` attribute for a path
 * @param {((command1, command2) => boolean|{
 *   excludeSegment?: (command1, command2) => boolean;
 *   snapEndsToInput?: boolean
 * })} interpolateOptions The excludeSegment function or an options object
 *    - interpolateOptions.excludeSegment a function that takes a start command object and
 *      end command object and returns true if the segment should be excluded from splitting.
 *    - interpolateOptions.snapEndsToInput a boolean indicating whether end of input should
 *      be sourced from input argument or computed.
 * @returns {Function} Interpolation function that maps t ([0, 1]) to a path `d` string.
 */


function interpolatePath(a, b, interpolateOptions) {
  var aCommands = pathCommandsFromString(a);
  var bCommands = pathCommandsFromString(b);

  var _getOptions2 = getOptions(interpolateOptions),
      excludeSegment = _getOptions2.excludeSegment,
      snapEndsToInput = _getOptions2.snapEndsToInput;

  if (!aCommands.length && !bCommands.length) {
    return function nullInterpolator() {
      return '';
    };
  } // A callback can retain and modify command objects, so keep using
  // the command interpolator in that case.


  var commandInterpolator;
  var prepared;

  if (excludeSegment) {
    commandInterpolator = interpolatePathCommands(aCommands, bCommands, {
      excludeSegment: excludeSegment,
      snapEndsToInput: snapEndsToInput
    });
  } else {
    prepared = prepareCommands(aCommands, bCommands);
  }

  return function pathStringInterpolator(t) {
    if (t === 1 && snapEndsToInput) {
      return b == null ? '' : b;
    }

    if (commandInterpolator) {
      var commands = commandInterpolator(t);
      var path = '';

      for (var i = 0; i < commands.length; i++) {
        path += commandToString(commands[i]);
      }

      return path;
    }

    return interpolateString(prepared.aCommands, prepared.bCommands, t);
  };
}

exports.interpolatePath = interpolatePath;
exports.interpolatePathCommands = interpolatePathCommands;
exports.pathCommandsFromString = pathCommandsFromString;

Object.defineProperty(exports, '__esModule', { value: true });

})));
