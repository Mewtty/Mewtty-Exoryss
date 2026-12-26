// Exoryss · mallas de árboles, rocas y pasto de un chunk.
// Se usa en el hilo aparte (genworker.js) para que el juego no se trabe armándolas,
// y en el hilo principal solo si el hilo aparte no está disponible.
// Escribe directo en arreglos de números (sin crear miles de objetos que después hay que limpiar).
(function (root) {
  'use strict';
  var W = root.ExorWorld;
  var SWAY = { pinoNieve: 0.5, pino: 0.5, roble: 0.45, arbolPantano: 0.6, acacia: 0.35, palmera: 0.8, ceiba: 0.35, arbolMuerto: 0.15, arbusto: 0.45, arbustoNieve: 0.35, helecho: 0.8, juncos: 1.1, flores: 0.6, arbustoSeco: 0.5 };
  var HGT = { pinoNieve: 1.0, pino: 1.0, roble: 0.85, arbolPantano: 0.8, acacia: 0.75, palmera: 0.9, ceiba: 0.95, arbolMuerto: 0.7, cactus: 0.5, arbusto: 0.32, arbustoNieve: 0.3, arbustoSeco: 0.25, helecho: 0.22, flores: 0.06, juncos: 0.35, roca: 0.3, rocaNieve: 0.3, rocaRoja: 0.34, rocaArena: 0.25, rocaVolcan: 0.3, hielo: 0.08, cristal: 0.45, cristalChico: 0.3, fumarola: 0.25, rocaHierro: 0.25, rocaCarbon: 0.25, rocaCobre: 0.25, rocaOro: 0.24, rocaAzufre: 0.22, nenufar: 0, guijarros: 0.04 };
  // Pasto por bioma: densidad (matas por casilla) y color.
  var GRASS = {};
  (function () {
    var B = W.B;
    GRASS[B.verdalis] = [1.35, [0.43, 0.57, 0.27]];
    GRASS[B.sylvaren] = [0.9, [0.32, 0.45, 0.20]];
    GRASS[B.velmora] = [0.45, [0.30, 0.38, 0.21]];
    GRASS[B.mirelos] = [0.9, [0.42, 0.44, 0.26]];
    GRASS[B.ocreth] = [1.0, [0.78, 0.68, 0.46]];
    GRASS[B.thalumbra] = [1.0, [0.24, 0.42, 0.17]];
    GRASS[B.askaran] = [0.05, [0.78, 0.66, 0.40]];
    GRASS[B.ferrumbra] = [0.05, [0.62, 0.44, 0.27]];
    GRASS[B.nivaria] = [0.10, [0.72, 0.80, 0.84]];
    GRASS[B.kharnak] = [0.18, [0.46, 0.53, 0.31]];
    GRASS[B.lumivar] = [0.06, [0.56, 0.50, 0.78]];
  })();
  var QUADK = 1.38, MAXQ = 4096, CS = W.CS;

  function q4(v, b, x0, y0, x1, y1, u0, v0, u1, v1, a, a2, c, n) {
    // un cuadrado = 4 vértices de n números: posición, uv, y los "extras" a (arriba) / a2 (abajo) y c
    v[b] = x0; v[b + 1] = y0; v[b + 2] = u0; v[b + 3] = v0; v[b + 4] = a;
    v[b + n] = x1; v[b + n + 1] = y0; v[b + n + 2] = u1; v[b + n + 3] = v0; v[b + n + 4] = a;
    v[b + 2 * n] = x0; v[b + 2 * n + 1] = y1; v[b + 2 * n + 2] = u0; v[b + 2 * n + 3] = v1; v[b + 2 * n + 4] = a2;
    v[b + 3 * n] = x1; v[b + 3 * n + 1] = y1; v[b + 3 * n + 2] = u1; v[b + 3 * n + 3] = v1; v[b + 3 * n + 4] = a2;
    for (var k = 0; k < 4; k++) for (var e = 0; e < c.length; e++) v[b + k * n + 5 + e] = c[e];
  }
  var tmpC1 = [0], tmpC3 = [0, 0, 0];

  // árboles, rocas, etc. 6 números por vértice. Devuelve un Float32Array (o null).
  function sprites(objs, cx, cy, amap) {
    var n = Math.min(objs.length, MAXQ);
    if (!n) return null;
    var v = SP, ox = cx * CS, oy = cy * CS, m = 0;
    for (var i = 0; i < n; i++) {
      var o = objs[i], uv = amap[o.type + o.v]; if (!uv) continue;
      var s = o.s * QUADK, hx = s * 0.5, x = o.x - ox, y = o.y - oy;
      var sw = (SWAY[o.type] || 0) * 0.05 * o.s, hg = (HGT[o.type] || 0.2) * o.s;
      var u0 = o.flip ? uv[2] : uv[0], u1 = o.flip ? uv[0] : uv[2];
      tmpC1[0] = hg;
      q4(v, m * 24, x - hx, y - hx, x + hx, y + hx, u0, uv[1], u1, uv[3], sw, sw * 0.6, tmpC1, 6);
      m++;
    }
    return m ? v.slice(0, m * 24) : null;
  }

  // pasto: 8 números por vértice, ordenado de arriba a abajo (para que se tape bien).
  var B7 = new Float32Array(MAXQ * 8), rowIdx = new Int32Array(MAXQ), OUT = new Float32Array(MAXQ * 32), SP = new Float32Array(MAXQ * 24);
  function grass(biome, water, cx, cy, low, amap) {
    var S = 7331, ox = cx * CS, oy = cy * CS, cnt = 0;
    var out = OUT, on = 0;
    for (var j = 0; j < CS; j++) {
      var row0 = cnt;
      for (var i = 0; i < CS; i++) {
        var q = j * CS + i; if (water[q]) continue;
        var G = GRASS[biome[q]]; if (!G) continue;
        var wx = ox + i, wy = oy + j;
        var patch = 0.45 + 1.1 * (W.noise(wx / 7, wy / 7, S) + 0.5);
        var nn = G[0] * patch * (low ? 0.45 : 1), c = Math.floor(nn), fr = nn - c;
        if (W.hash(wx, wy, S + 1) / 4294967296 < fr) c++;
        for (var k = 0; k < c && cnt < MAXQ; k++) {
          var r1 = W.hash(wx, wy, S + 10 + k) / 4294967296, r2 = W.hash(wx, wy, S + 20 + k) / 4294967296, r3 = W.hash(wx, wy, S + 30 + k) / 4294967296;
          var vari = 0.78 + 0.4 * r3, dry = (W.hash(wx, wy, S + 40 + k) / 4294967296) < 0.16 ? 0.4 : 0, g = G[1], b = cnt * 8;
          B7[b] = i + r1; B7[b + 1] = j + r2; B7[b + 2] = 0.55 + r3 * 0.45; B7[b + 3] = (r1 * 7 + r2 * 3) % 3 | 0;
          B7[b + 4] = (g[0] + (0.74 - g[0]) * dry) * vari; B7[b + 5] = (g[1] + (0.65 - g[1]) * dry) * vari; B7[b + 6] = (g[2] + (0.45 - g[2]) * dry) * vari;
          cnt++;
        }
      }
      // cada fila queda entre j y j+1: basta ordenar dentro de la fila (inserción, estable)
      var rn = cnt - row0;
      for (var a = 0; a < rn; a++) {
        var id = row0 + a, y = B7[id * 8 + 1], p = a;
        while (p > 0 && B7[rowIdx[p - 1] * 8 + 1] > y) { rowIdx[p] = rowIdx[p - 1]; p--; }
        rowIdx[p] = id;
      }
      for (a = 0; a < rn; a++) {
        var e = rowIdx[a] * 8, uv = amap['pasto' + B7[e + 3]], s = B7[e + 2], hx = s * 0.5, gx = B7[e], gy = B7[e + 1], sw = 0.09 * s;
        tmpC3[0] = B7[e + 4]; tmpC3[1] = B7[e + 5]; tmpC3[2] = B7[e + 6];
        q4(out, on * 32, gx - hx, gy - hx, gx + hx, gy + hx, uv[0], uv[1], uv[2], uv[3], sw, sw * 0.15, tmpC3, 8);
        on++;
      }
    }
    return on ? out.slice(0, on * 32) : null;
  }

  root.ExorMesh = { sprites: sprites, grass: grass, SWAY: SWAY, HGT: HGT, GRASS: GRASS, QUADK: QUADK };
})(typeof window !== 'undefined' ? window : globalThis);

;(function (r) { (r.__EXV = r.__EXV || {})['mesh.js'] = '0.7.29.2'; /*EXV*/ })(typeof window !== 'undefined' ? window : globalThis);
