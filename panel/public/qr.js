/* Small QR Code encoder (Model 2, byte mode, ECC level M, versions 1-15).
 * Exposes window.makeQrSvg(text) that returns a standalone SVG string. */
(function () {
  "use strict";

  // [ec codewords per block, [[block count, data codewords per block], ...]] for ECC level M.
  var SPECS = [
    null,
    [10, [[1, 16]]],
    [16, [[1, 28]]],
    [26, [[1, 44]]],
    [18, [[2, 32]]],
    [24, [[2, 43]]],
    [16, [[4, 27]]],
    [18, [[4, 31]]],
    [22, [[2, 38], [2, 39]]],
    [22, [[3, 36], [2, 37]]],
    [26, [[4, 43], [1, 44]]],
    [30, [[1, 50], [4, 51]]],
    [22, [[6, 36], [2, 37]]],
    [22, [[8, 37], [1, 38]]],
    [24, [[4, 40], [5, 41]]],
    [24, [[5, 41], [5, 42]]],
  ];

  var ALIGN = [
    null,
    [],
    [6, 18],
    [6, 22],
    [6, 26],
    [6, 30],
    [6, 34],
    [6, 22, 38],
    [6, 24, 42],
    [6, 26, 46],
    [6, 28, 50],
    [6, 30, 54],
    [6, 32, 58],
    [6, 34, 62],
    [6, 26, 46, 66],
    [6, 26, 48, 70],
  ];

  var ECC_FORMAT_BITS_M = 0;

  function gfMul(x, y) {
    var z = 0;
    for (var i = 7; i >= 0; i--) {
      z = (z << 1) ^ (z >>> 7 ? 0x11d : 0);
      z ^= (y >>> i) & 1 ? x : 0;
    }
    return z & 0xff;
  }

  function rsDivisor(degree) {
    var result = new Uint8Array(degree);
    result[degree - 1] = 1;
    var root = 1;
    for (var i = 0; i < degree; i++) {
      for (var j = 0; j < degree; j++) {
        result[j] = gfMul(result[j], root);
        if (j + 1 < degree) result[j] ^= result[j + 1];
      }
      root = gfMul(root, 2);
    }
    return result;
  }

  function rsRemainder(data, divisor) {
    var result = new Uint8Array(divisor.length);
    for (var i = 0; i < data.length; i++) {
      var factor = data[i] ^ result[0];
      result.copyWithin(0, 1);
      result[result.length - 1] = 0;
      for (var j = 0; j < divisor.length; j++) result[j] ^= gfMul(divisor[j], factor);
    }
    return result;
  }

  function dataCodewordCount(version) {
    var spec = SPECS[version];
    var total = 0;
    for (var i = 0; i < spec[1].length; i++) total += spec[1][i][0] * spec[1][i][1];
    return total;
  }

  function charCountBits(version) {
    return version <= 9 ? 8 : 16;
  }

  function textBytes(text) {
    if (typeof TextEncoder !== "undefined") return Array.from(new TextEncoder().encode(String(text)));
    var out = [];
    var s = unescape(encodeURIComponent(String(text)));
    for (var i = 0; i < s.length; i++) out.push(s.charCodeAt(i));
    return out;
  }

  function encodeData(text, version) {
    var bytes = textBytes(text);
    var capacityBits = dataCodewordCount(version) * 8;
    var bits = [];
    function append(value, length) {
      for (var i = length - 1; i >= 0; i--) bits.push((value >>> i) & 1);
    }
    append(4, 4); // byte mode
    append(bytes.length, charCountBits(version));
    for (var i = 0; i < bytes.length; i++) append(bytes[i], 8);
    var remaining = capacityBits - bits.length;
    append(0, Math.min(4, remaining));
    while (bits.length % 8 !== 0) bits.push(0);
    var data = [];
    for (var p = 0; p < bits.length; p += 8) {
      var value = 0;
      for (var k = 0; k < 8; k++) value = (value << 1) | bits[p + k];
      data.push(value);
    }
    for (var pad = 0xec; data.length < capacityBits / 8; pad ^= 0xec ^ 0x11) data.push(pad);
    return data;
  }

  function addEcc(data, version) {
    var spec = SPECS[version];
    var ecLen = spec[0];
    var groups = spec[1];
    var blocks = [];
    var offset = 0;
    for (var g = 0; g < groups.length; g++) {
      for (var n = 0; n < groups[g][0]; n++) {
        var len = groups[g][1];
        var blockData = data.slice(offset, offset + len);
        offset += len;
        blocks.push({ data: blockData, ecc: rsRemainder(blockData, rsDivisor(ecLen)) });
      }
    }
    var result = [];
    var maxLen = 0;
    for (var b = 0; b < blocks.length; b++) maxLen = Math.max(maxLen, blocks[b].data.length);
    for (var i = 0; i < maxLen; i++) {
      for (var j = 0; j < blocks.length; j++) {
        if (i < blocks[j].data.length) result.push(blocks[j].data[i]);
      }
    }
    for (var e = 0; e < ecLen; e++) {
      for (var m = 0; m < blocks.length; m++) result.push(blocks[m].ecc[e]);
    }
    return result;
  }

  function buildMatrix(text) {
    var bytes = textBytes(text);
    var version = 1;
    for (; version <= 15; version++) {
      var needed = 4 + charCountBits(version) + bytes.length * 8;
      if (needed <= dataCodewordCount(version) * 8) break;
    }
    if (version > 15) throw new Error("QR text is too long");

    var codewords = addEcc(encodeData(text, version), version);
    var size = version * 4 + 17;
    var modules = [];
    var isFunction = [];
    for (var y = 0; y < size; y++) {
      modules.push(new Array(size).fill(false));
      isFunction.push(new Array(size).fill(false));
    }

    function setFunction(x, y, dark) {
      if (x < 0 || y < 0 || x >= size || y >= size) return;
      modules[y][x] = dark;
      isFunction[y][x] = true;
    }

    // Timing patterns.
    for (var i = 0; i < size; i++) {
      var dark = i % 2 === 0;
      setFunction(6, i, dark);
      setFunction(i, 6, dark);
    }

    // Finder patterns with separators.
    var centers = [
      [3, 3],
      [size - 4, 3],
      [3, size - 4],
    ];
    for (var c = 0; c < centers.length; c++) {
      var cx = centers[c][0];
      var cy = centers[c][1];
      for (var dy = -4; dy <= 4; dy++) {
        for (var dx = -4; dx <= 4; dx++) {
          var dist = Math.max(Math.abs(dx), Math.abs(dy));
          setFunction(cx + dx, cy + dy, dist !== 2 && dist !== 4);
        }
      }
    }

    // Alignment patterns.
    var pos = ALIGN[version];
    for (var a = 0; a < pos.length; a++) {
      for (var b = 0; b < pos.length; b++) {
        if (
          (a === 0 && b === 0) ||
          (a === 0 && b === pos.length - 1) ||
          (a === pos.length - 1 && b === 0)
        ) {
          continue;
        }
        for (var ady = -2; ady <= 2; ady++) {
          for (var adx = -2; adx <= 2; adx++) {
            setFunction(pos[a] + adx, pos[b] + ady, Math.max(Math.abs(adx), Math.abs(ady)) !== 1);
          }
        }
      }
    }

    function formatBits(mask) {
      var data = (ECC_FORMAT_BITS_M << 3) | mask;
      var rem = data;
      for (var k = 0; k < 10; k++) rem = (rem << 1) ^ (rem >>> 9 ? 0x537 : 0);
      return ((data << 10) | rem) ^ 0x5412;
    }

    function bitOf(value, index) {
      return ((value >>> index) & 1) !== 0;
    }

    function drawFormat(mask) {
      var bits = formatBits(mask);
      for (var i = 0; i <= 5; i++) setFunction(8, i, bitOf(bits, i));
      setFunction(8, 7, bitOf(bits, 6));
      setFunction(8, 8, bitOf(bits, 7));
      setFunction(7, 8, bitOf(bits, 8));
      for (var j = 9; j < 15; j++) setFunction(14 - j, 8, bitOf(bits, j));
      for (var k = 0; k < 8; k++) setFunction(size - 1 - k, 8, bitOf(bits, k));
      for (var m = 8; m < 15; m++) setFunction(8, size - 15 + m, bitOf(bits, m));
      setFunction(8, size - 8, true);
    }

    drawFormat(0);

    // Version information.
    if (version >= 7) {
      var rem = version;
      for (var v = 0; v < 12; v++) rem = (rem << 1) ^ (rem >>> 11 ? 0x1f25 : 0);
      var vbits = (version << 12) | rem;
      for (var vi = 0; vi < 18; vi++) {
        var vb = bitOf(vbits, vi);
        var va = size - 11 + (vi % 3);
        var vc = Math.floor(vi / 3);
        setFunction(va, vc, vb);
        setFunction(vc, va, vb);
      }
    }

    // Data bits in zigzag order.
    var dataBits = [];
    for (var ci = 0; ci < codewords.length; ci++) {
      for (var bit = 7; bit >= 0; bit--) dataBits.push((codewords[ci] >>> bit) & 1);
    }
    var bitIndex = 0;
    for (var right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (var vert = 0; vert < size; vert++) {
        for (var j2 = 0; j2 < 2; j2++) {
          var x = right - j2;
          var upward = ((right + 1) & 2) === 0;
          var y2 = upward ? size - 1 - vert : vert;
          if (!isFunction[y2][x]) {
            modules[y2][x] = bitIndex < dataBits.length && dataBits[bitIndex] === 1;
            bitIndex++;
          }
        }
      }
    }

    function maskBit(mask, x, y) {
      switch (mask) {
        case 0: return (x + y) % 2 === 0;
        case 1: return y % 2 === 0;
        case 2: return x % 3 === 0;
        case 3: return (x + y) % 3 === 0;
        case 4: return (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0;
        case 5: return ((x * y) % 2) + ((x * y) % 3) === 0;
        case 6: return (((x * y) % 2) + ((x * y) % 3)) % 2 === 0;
        case 7: return (((x + y) % 2) + ((x * y) % 3)) % 2 === 0;
      }
      return false;
    }

    function cloneMatrix(source) {
      return source.map(function (row) { return row.slice(); });
    }

    function applyMask(matrix, mask) {
      for (var yy = 0; yy < size; yy++) {
        for (var xx = 0; xx < size; xx++) {
          if (!isFunction[yy][xx] && maskBit(mask, xx, yy)) matrix[yy][xx] = !matrix[yy][xx];
        }
      }
    }

    function penalty(matrix) {
      var score = 0;
      var xx, yy, run, color;
      // Runs in rows and columns.
      for (yy = 0; yy < size; yy++) {
        run = 1;
        color = matrix[yy][0];
        for (xx = 1; xx < size; xx++) {
          if (matrix[yy][xx] === color) {
            run++;
          } else {
            if (run >= 5) score += 3 + (run - 5);
            color = matrix[yy][xx];
            run = 1;
          }
        }
        if (run >= 5) score += 3 + (run - 5);
      }
      for (xx = 0; xx < size; xx++) {
        run = 1;
        color = matrix[0][xx];
        for (yy = 1; yy < size; yy++) {
          if (matrix[yy][xx] === color) {
            run++;
          } else {
            if (run >= 5) score += 3 + (run - 5);
            color = matrix[yy][xx];
            run = 1;
          }
        }
        if (run >= 5) score += 3 + (run - 5);
      }
      // 2x2 same-color blocks.
      for (yy = 0; yy < size - 1; yy++) {
        for (xx = 0; xx < size - 1; xx++) {
          var value = matrix[yy][xx];
          if (value === matrix[yy][xx + 1] && value === matrix[yy + 1][xx] && value === matrix[yy + 1][xx + 1]) score += 3;
        }
      }
      // Finder-like 1:1:3:1:1 patterns with four light modules on a side.
      var p1 = [true, false, true, true, true, false, true, false, false, false, false];
      var p2 = [false, false, false, false, true, false, true, true, true, false, true];
      function matches(get, start) {
        var ok1 = true;
        var ok2 = true;
        for (var i = 0; i < 11; i++) {
          var v = get(start + i);
          if (v !== p1[i]) ok1 = false;
          if (v !== p2[i]) ok2 = false;
        }
        return ok1 || ok2;
      }
      for (yy = 0; yy < size; yy++) {
        for (xx = 0; xx <= size - 11; xx++) {
          if (matches(function (i) { return matrix[yy][i]; }, xx)) score += 40;
        }
      }
      for (xx = 0; xx < size; xx++) {
        for (yy = 0; yy <= size - 11; yy++) {
          if (matches(function (i) { return matrix[i][xx]; }, yy)) score += 40;
        }
      }
      // Dark/light balance.
      var darkCount = 0;
      for (yy = 0; yy < size; yy++) for (xx = 0; xx < size; xx++) if (matrix[yy][xx]) darkCount++;
      var percent = (darkCount * 100) / (size * size);
      score += Math.floor(Math.abs(percent - 50) / 5) * 10;
      return score;
    }

    var best = null;
    var bestScore = Infinity;
    for (var mask = 0; mask < 8; mask++) {
      var candidate = cloneMatrix(modules);
      applyMask(candidate, mask);
      drawFormatForCandidate(candidate, mask);
      var score = penalty(candidate);
      if (score < bestScore) {
        bestScore = score;
        best = candidate;
      }
    }
    // drawFormat wrote into the shared modules; rebuild the format bits of the winner.
    applyMask(modules, 0); // no-op for selection safety
    return { size: size, modules: best, version: version };
  }

  function drawFormatForCandidate(matrix, mask) {
    var size = matrix.length;
    var data = (ECC_FORMAT_BITS_M << 3) | mask;
    var rem = data;
    for (var k = 0; k < 10; k++) rem = (rem << 1) ^ (rem >>> 9 ? 0x537 : 0);
    var bits = ((data << 10) | rem) ^ 0x5412;
    function put(x, y, bit) {
      matrix[y][x] = ((bits >>> bit) & 1) !== 0;
    }
    for (var i = 0; i <= 5; i++) put(8, i, i);
    put(8, 7, 6);
    put(8, 8, 7);
    put(7, 8, 8);
    for (var j = 9; j < 15; j++) put(14 - j, 8, j);
    for (var a = 0; a < 8; a++) put(size - 1 - a, 8, a);
    for (var b = 8; b < 15; b++) put(8, size - 15 + b, b);
    matrix[size - 8][8] = true;
  }

  function makeQrSvg(text, pixelSize) {
    var qr = buildMatrix(text);
    var quiet = 4;
    var full = qr.size + quiet * 2;
    var path = [];
    for (var y = 0; y < qr.size; y++) {
      for (var x = 0; x < qr.size; x++) {
        if (qr.modules[y][x]) path.push("M" + (x + quiet) + " " + (y + quiet) + "h1v1h-1z");
      }
    }
    var sizeAttr = pixelSize ? ' width="' + pixelSize + '" height="' + pixelSize + '"' : "";
    return (
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + full + " " + full + '"' + sizeAttr + ' shape-rendering="crispEdges" role="img">' +
      '<rect width="' + full + '" height="' + full + '" fill="#ffffff"/>' +
      '<path d="' + path.join("") + '" fill="#000000"/>' +
      "</svg>"
    );
  }

  window.makeQrSvg = makeQrSvg;
  if (typeof module !== "undefined" && module.exports) module.exports = { makeQrSvg: makeQrSvg, buildMatrix: buildMatrix };
})();
