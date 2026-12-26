// Generación del mundo de Exoryss: todo sale de una semilla, así todos ven el mismo mundo.
// Unidades: 1 = una casilla. Los chunks son de 32 x 32 casillas.
(function (root) {
  'use strict';
  var CS = 32;

  // ---------- Biomas (nombres inventados) ----------
  var BIOMES = [
    { id: 'velun', name: 'Mar de Velun', desc: 'Océano profundo que separa los continentes.', map: '#1b4a78' },
    { id: 'nivaria', name: 'Nivaria', desc: 'Bosques nevados, lagos congelados y temperaturas bajas.', map: '#dfe9f2' },
    { id: 'cryhalis', name: 'Cryhalis', desc: 'Llanuras de hielo eterno, viento cortante y casi sin vida.', map: '#bcd6ea' },
    { id: 'velmora', name: 'Velmora', desc: 'Bosques de coníferas oscuras, suelo de musgo y aire frío.', map: '#2f5a3c' },
    { id: 'verdalis', name: 'Verdalis', desc: 'Praderas verdes con flores, arroyos y colinas suaves.', map: '#6da246' },
    { id: 'sylvaren', name: 'Sylvaren', desc: 'Bosques templados y frondosos, con árboles altos y arbustos.', map: '#3f7a32' },
    { id: 'mirelos', name: 'Mirelos', desc: 'Pantanos de agua turbia, juncos y árboles retorcidos.', map: '#4d5a32' },
    { id: 'ocreth', name: 'Ocreth', desc: 'Llanuras secas de pasto dorado y árboles dispersos.', map: '#b39a4e' },
    { id: 'askaran', name: 'Askaran', desc: 'Mar de dunas doradas bajo un sol abrasador.', map: '#dcbd7c' },
    { id: 'ferrumbra', name: 'Ferrumbra', desc: 'Cañones de roca rojiza, mesetas y calor seco. Rica en metales.', map: '#a8502c' },
    { id: 'thalumbra', name: 'Thalumbra', desc: 'Selva húmeda y densa, con ríos anchos y lluvia constante.', map: '#1f6a2c' },
    { id: 'kharnak', name: 'Kharnak', desc: 'Montañas de roca gris y cumbres nevadas, con poca vegetación.', map: '#7d7a76' },
    { id: 'pyraxis', name: 'Pyraxis', desc: 'Tierra volcánica de roca negra, grietas de lava y ceniza.', map: '#3a2622' },
    { id: 'lumivar', name: 'Lumivar', desc: 'Campos de cristal que brillan en la oscuridad.', map: '#9a8fc6' }
  ];
  var B = {};
  BIOMES.forEach(function (b, i) { b.index = i; B[b.id] = i; });

  // ---------- Ruido propio (gradiente 2D con hash entero) ----------
  function hash(ix, iy, s) {
    var h = Math.imul(ix | 0, 0x27d4eb2d) ^ Math.imul(iy | 0, 0x165667b1) ^ Math.imul(s | 0, 0x9e3779b1);
    h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
    return (h ^ (h >>> 16)) >>> 0;
  }
  var GX = [1, -1, 1, -1, 1.4142, -1.4142, 0, 0], GY = [1, 1, -1, -1, 0, 0, 1.4142, -1.4142];
  function grad(ix, iy, s, x, y) { var h = hash(ix, iy, s) & 7; return GX[h] * x + GY[h] * y; }
  function noise(x, y, s) {
    var ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
    var ux = fx * fx * fx * (fx * (fx * 6 - 15) + 10), uy = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
    var a = grad(ix, iy, s, fx, fy), b = grad(ix + 1, iy, s, fx - 1, fy);
    var c = grad(ix, iy + 1, s, fx, fy - 1), d = grad(ix + 1, iy + 1, s, fx - 1, fy - 1);
    return (a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy) * 0.75;
  }
  function fbm(x, y, oct, s) {
    var sum = 0, amp = 0.5, f = 1;
    for (var i = 0; i < oct; i++) { sum += amp * noise(x * f + i * 17.13, y * f - i * 9.71, s + i * 1013); f *= 2.03; amp *= 0.5; }
    return sum;
  }
  function ridged(x, y, oct, s) {
    var sum = 0, amp = 0.5, f = 1, w = 1;
    for (var i = 0; i < oct; i++) {
      var n = 1 - Math.abs(noise(x * f, y * f, s + i * 7919) * 1.3); n *= n; n *= w; w = Math.min(1, Math.max(0, n * 1.7));
      sum += amp * n; f *= 2.07; amp *= 0.5;
    }
    return sum;
  }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function smooth(a, b, v) { var t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }

  // ---------- Campos del mundo en una casilla ----------
  // Escala del clima: más grande = biomas más enormes.
  var BIG = 2.5;
  // Los biomas se reparten en regiones enormes (celdas de unas 1800 casillas, con bordes ondulados):
  // cada región tiene un solo bioma, así no aparecen manchas ni franjas pequeñas.
  var CELL = 1800, BAND = 4;
  // Rango de temperatura y humedad "seguro" de cada bioma (lejos de los límites que usa la tarjeta gráfica).
  var TR = {}, MR = {};
  function rng(b, t0, t1, m0, m1) { TR[b] = [t0, t1]; MR[b] = [m0, m1]; }
  rng(B.cryhalis, 0.02, 0.14, 0.03, 0.36); rng(B.nivaria, 0.02, 0.14, 0.54, 0.97);
  rng(B.velmora, 0.29, 0.31, 0.05, 0.95);
  rng(B.verdalis, 0.46, 0.54, 0.05, 0.27); rng(B.sylvaren, 0.46, 0.54, 0.46, 0.60); rng(B.mirelos, 0.46, 0.54, 0.80, 0.97);
  rng(B.askaran, 0.71, 0.97, 0.03, 0.24); rng(B.ferrumbra, 0.71, 0.97, 0.03, 0.24);
  rng(B.ocreth, 0.71, 0.97, 0.41, 0.47); rng(B.thalumbra, 0.71, 0.97, 0.66, 0.97);
  rng(B.kharnak, 0.02, 0.97, 0.03, 0.97); rng(B.pyraxis, 0.55, 0.97, 0.03, 0.97); rng(B.lumivar, 0.30, 0.97, 0.03, 0.97);
  function World(seed) {
    this.seed = seed | 0;
    this.cells = new Map(); this.oilC = new Map();
  }
  // Bioma de una región: se decide con el clima en su centro.
  World.prototype.cell = function (gx, gy) {
    var key = gx * 100003 + gy, c = this.cells.get(key);
    if (c) return c;
    var S = this.seed, K = BIG;
    var x = (gx + 0.25 + 0.5 * (hash(gx, gy, S + 71) / 4294967296)) * CELL;
    var y = (gy + 0.25 + 0.5 * (hash(gx, gy, S + 72) / 4294967296)) * CELL;
    var r1 = hash(gx, gy, S + 73) / 4294967296, r2 = hash(gx, gy, S + 74) / 4294967296, r3 = hash(gx, gy, S + 75) / 4294967296;
    var hc = fbm(x / (2600 * K), y / (2600 * K), 3, S + 3) * 1.55 + 0.16;
    var range = smooth(0.02, 0.15, fbm(x / (1500 * K), y / (1500 * K), 2, S + 5));
    var t = clamp(0.5 + fbm(x / (2600 * K) + 11.1, y / (2600 * K), 3, S + 6) * 2.5, 0, 1);
    var m = clamp(0.5 + fbm(x / (2100 * K) + 90.7, y / (2100 * K), 3, S + 7) * 2.5, 0, 1);
    var b;
    if ((range > 0.6 && r1 < 0.32) || r1 < 0.03) b = B.kharnak;
    else if (t > 0.58 && r2 < 0.13) b = B.pyraxis;
    else if (t > 0.3 && r2 > 0.95) b = B.lumivar;
    else if (t < 0.22) b = m < 0.45 ? B.cryhalis : B.nivaria;
    else if (t < 0.38) b = B.velmora;
    else if (t < 0.62) b = m < 0.36 ? B.verdalis : m < 0.70 ? B.sylvaren : B.mirelos;
    else if (m < 0.32) b = r3 < 0.4 ? B.ferrumbra : B.askaran;
    else b = m < 0.56 ? B.ocreth : B.thalumbra;
    c = { x: x, y: y, b: b, k: b === B.kharnak ? 1 : 0, v: b === B.pyraxis ? 1 : 0, c: b === B.lumivar ? 1 : 0, fer: b === B.ferrumbra ? 1 : b === B.askaran ? -1 : 0 };
    if (this.cells.size > 4000) this.cells.clear();
    this.cells.set(key, c);
    return c;
  };
  // Las dos regiones más cercanas a un punto (con bordes ondulados).
  var PICK = { a: null, b: null, s: 0 };
  World.prototype.pick = function (x, y) {
    var S = this.seed;
    var px = x + fbm(x / 2200, y / 2200, 2, S + 87) * 900 + fbm(x / 600, y / 600, 2, S + 81) * 260 + fbm(x / 140, y / 140, 2, S + 83) * 60 + noise(x / 26, y / 26, S + 85) * 7;
    var py = y + fbm(x / 2200 - 13.3, y / 2200 + 7.1, 2, S + 88) * 900 + fbm(x / 600 + 31.7, y / 600 - 9.2, 2, S + 82) * 260 + fbm(x / 140 - 5.1, y / 140 + 3.3, 2, S + 84) * 60 + noise(x / 26 + 4.4, y / 26, S + 86) * 7;
    var gx = Math.floor(px / CELL), gy = Math.floor(py / CELL), d1 = 1e18, d2 = 1e18, a = null, b = null;
    for (var j = -1; j <= 1; j++) for (var i = -1; i <= 1; i++) {
      var c = this.cell(gx + i, gy + j), dx = px - c.x, dy = py - c.y, d = Math.sqrt(dx * dx + dy * dy);
      if (d < d1) { d2 = d1; b = a; d1 = d; a = c; } else if (d < d2) { d2 = d; b = c; }
    }
    PICK.a = a; PICK.b = b; PICK.s = (d2 - d1) * 0.5;
    return PICK;
  };
  function inR(v, r) { return v < r[0] ? r[0] : v > r[1] ? r[1] : v; }
  World.prototype.fields = function (x, y, out) {
    var S = this.seed, K = BIG;
    var pk = this.pick(x, y), ca = pk.a, cb = pk.b, sd = pk.s;
    var wA = smooth(0, BAND, sd) * 0.5 + 0.5;            // borde de bioma: unas pocas casillas
    var wH = smooth(0, 260, sd) * 0.5 + 0.5;             // relieve: cambia suave en cientos de casillas
    var kh = ca.k * wH + cb.k * (1 - wH);
    var wx = fbm(x / (900 * K), y / (900 * K), 3, S + 1) * 260 * K + fbm(x / 160, y / 160, 2, S + 21) * 40, wy = fbm(x / (900 * K) + 50.3, y / (900 * K) - 21.7, 3, S + 2) * 260 * K + fbm(x / 160 + 7.7, y / 160, 2, S + 22) * 40;
    var X = x + wx, Y = y + wy;
    var cont = fbm(X / (2600 * K), Y / (2600 * K), 5, S + 3);
    var h = cont * 1.55 + 0.16;
    var range = smooth(0.02, 0.15, fbm(X / (1500 * K), Y / (1500 * K), 2, S + 5));
    var mnt = ridged(X / (480 * 1.8), Y / (480 * 1.8), 5, S + 4);
    var land = smooth(0.04, 0.3, h);
    h += mnt * mnt * (0.55 * range * (1 - kh) + 1.25 * kh) * land;
    h += kh * 0.2 * smooth(0.0, 0.12, h);
    if (kh < 1) h = Math.min(h, 0.56 + kh * 0.5 + Math.max(h - 0.56, 0) * 0.15);
    h += fbm(X / 90, Y / 90, 2, S + 13) * 0.06;
    var t = clamp(0.5 + fbm(X / (2600 * K) + 11.1, Y / (2600 * K), 3, S + 6) * 2.5 - Math.max(h - 0.5, 0) * 0.45, 0, 1);
    var m = clamp(0.5 + fbm(X / (2100 * K) + 90.7, Y / (2100 * K), 3, S + 7) * 2.5, 0, 1);
    var rv = fbm(X / 1100, Y / 1100, 5, S + 8);
    var rw = 0.0045 + m * 0.0065;
    var river = (1 - smooth(rw * 0.55, rw * 1.6, Math.abs(rv))) * smooth(0.0, 0.03, h) * (1 - smooth(0.42, 0.56, h));
    var lk = fbm(X / 340, Y / 340, 3, S + 9);
    var lake = smooth(0.165, 0.19, lk - (1 - m) * 0.08) * smooth(0.03, 0.08, h) * (1 - smooth(0.36, 0.46, h));
    var rock = clamp(0.5 + fbm(X / 900, Y / 900, 3, S + 12) * 2.6, 0, 1);
    // temperatura y humedad dentro del rango de cada región (así el bioma es uno solo)
    var tA = inR(t, TR[ca.b]), mA = inR(m, MR[ca.b]), tB = inR(t, TR[cb.b]), mB = inR(m, MR[cb.b]);
    var rA = ca.fer > 0 ? Math.max(rock, 0.66) : ca.fer < 0 ? Math.min(rock, 0.46) : rock;
    var rB = cb.fer > 0 ? Math.max(rock, 0.66) : cb.fer < 0 ? Math.min(rock, 0.46) : rock;
    out = out || {};
    out.h = clamp(h, -1, 1);
    // V0.3.16: cada punto usa el clima de SU región (antes se mezclaba y en el borde salía un tercer bioma
    // como una línea). La transición suave la hace la tarjeta gráfica mezclando biomas, no climas.
    out.t = wA >= 0.5 ? tA : tB; out.m = wA >= 0.5 ? mA : mB;
    out.river = river; out.lake = lake;
    // sin multiplicar por la cercanía al mar: así la costa de Pyraxis/Lumivar no queda como una línea de otro bioma
    out.volc = ca.v * wA + cb.v * (1 - wA); out.crys = ca.c * wA + cb.c * (1 - wA);
    out.lake = lake * (1 - smooth(0.2, 0.6, ca.v * wH + cb.v * (1 - wH)));  // sin lagos sobre la lava
    out.kh = (ca.k * wA + cb.k * (1 - wA));
    out.rock = wA >= 0.5 ? rA : rB; out.rv = rv / rw;
    return out;
  };

  // Mismas reglas que usa la tarjeta gráfica para pintar el suelo.
  function isWater(f) { return f.h < 0 || f.river > 0.5 || f.lake > 0.5; }
  function biomeOf(f) {
    if (f.h < 0) return B.velun;
    if (f.volc > 0.5) return B.pyraxis;
    if (f.crys > 0.5) return B.lumivar;
    if (f.kh > 0.5) return B.kharnak;
    var t = f.t, m = f.m;
    if (t < 0.22) return m < 0.45 ? B.cryhalis : B.nivaria;
    if (t < 0.38) return B.velmora;
    if (t < 0.62) return m < 0.36 ? B.verdalis : m < 0.70 ? B.sylvaren : B.mirelos;
    if (m < 0.32) return f.rock > 0.56 ? B.ferrumbra : B.askaran;
    return m < 0.56 ? B.ocreth : B.thalumbra;
  }

  // ---------- Pozas de petróleo ----------
  // Una por celda de 40 x 40 (a veces ninguna): chicas en casi todos los biomas, más seguidas y más grandes en los áridos.
  // Cada celda se decide una sola vez mirando el suelo en su centro, así la poza es igual de los dos lados de un borde.
  var OC = 40, OIL_T = 0.12, ARID = {}; ARID[B.askaran] = ARID[B.ocreth] = ARID[B.ferrumbra] = 1;
  World.prototype.oilCell = function (gx, gy) {
    var key = gx + ',' + gy, c = this.oilC.get(key); if (c !== undefined) return c;
    var S = this.seed, u1 = hash(gx, gy, S + 611) / 4294967296, u2 = hash(gx, gy, S + 612) / 4294967296, u3 = hash(gx, gy, S + 613) / 4294967296, u4 = hash(gx, gy, S + 614) / 4294967296;
    var cx = gx * OC + 8 + u2 * (OC - 16), cy = gy * OC + 8 + u3 * (OC - 16), f = this.fields(cx, cy, {}), b = biomeOf(f), arid = !!ARID[b];
    c = null;
    if (!isWater(f) && f.h > 0.005 && f.h < (arid ? 0.75 : 0.5) && f.volc < 0.5 && u1 < (arid ? 0.9 : 0.55)) c = { x: cx, y: cy, r: arid ? 3.2 + u4 * 4.3 : 1.7 + u4 * 1.9 };
    if (this.oilC.size > 6000) this.oilC.clear(); this.oilC.set(key, c); return c;
  };
  // 0 = nada, 1 = centro de la poza
  World.prototype.oilAt = function (x, y, f) {
    if (f && (isWater(f) || f.river > 0.25 || f.lake > 0.25)) return 0;
    var gx = Math.floor(x / OC), gy = Math.floor(y / OC), best = 0, S = this.seed;
    for (var j = -1; j <= 1; j++) for (var i = -1; i <= 1; i++) { var c = this.oilCell(gx + i, gy + j); if (!c) continue; var dx = x - c.x, dy = y - c.y; if (Math.abs(dx) > c.r * 1.6 || Math.abs(dy) > c.r * 1.6) continue;
      var wob = 1 + 0.55 * noise(x / 4.2, y / 4.2, S + 615) + 0.25 * noise(x / 1.9, y / 1.9, S + 616), v = 1 - Math.sqrt(dx * dx + dy * dy) / (c.r * wob); if (v > best) best = v; }
    return clamp(best, 0, 1);
  };

  // ---------- Datos de un chunk ----------
  // data1: altura, temperatura, humedad, río.  data2: volcán, cristal, lago, roca.  data3: altura precisa (16 bits).  (36 x 36, con 2 casillas de borde)
  var BORDER = 4, DN = CS + BORDER * 2;
  World.prototype.chunk = function (cx, cy) {
    var N = DN, d1 = new Uint8Array(N * N * 4), d2 = new Uint8Array(N * N * 4), d3 = new Uint8Array(N * N * 4), aux = new Uint8Array(N * N * 4);
    var biome = new Uint8Array(CS * CS), water = new Uint8Array(CS * CS), height = new Float32Array(CS * CS);
    var W36 = new Uint8Array(N * N), RV = new Float32Array(N * N), HH = new Float32Array(N * N), RIV = new Float32Array(N * N), IW = new Float32Array(N * N);
    var f = {}, x0 = cx * CS - BORDER, y0 = cy * CS - BORDER;
    for (var j = 0; j < N; j++) {
      for (var i = 0; i < N; i++) {
        this.fields(x0 + i, y0 + j, f);
        var k = (j * N + i) * 4, g = j * N + i;
        d1[k] = Math.round((f.h * 0.5 + 0.5) * 255); d1[k + 1] = Math.round(f.t * 255); d1[k + 2] = Math.round(f.m * 255); d1[k + 3] = Math.round(f.river * 255);
        var h16 = Math.round(Math.min(Math.max(f.h * 0.5 + 0.5, 0), 1) * 65535);
        var oil = this.oilAt(x0 + i + 0.5, y0 + j + 0.5, f); d3[k] = h16 >> 8; d3[k + 1] = h16 & 255; d3[k + 2] = Math.round(f.kh * 255); d3[k + 3] = Math.round(oil * 255);
        d2[k] = Math.round(f.volc * 255); d2[k + 1] = Math.round(f.crys * 255); d2[k + 2] = Math.round(f.lake * 255); d2[k + 3] = Math.round(f.rock * 255);
        W36[g] = isWater(f) ? 1 : 0; RV[g] = f.rv; HH[g] = f.h; RIV[g] = f.river; IW[g] = Math.max(f.river, f.lake);
        if (i >= BORDER && j >= BORDER && i < CS + BORDER && j < CS + BORDER) {
          var q = (j - BORDER) * CS + (i - BORDER);
          biome[q] = biomeOf(f); water[q] = isWater(f) ? (f.t < 0.22 && f.h > -0.0176 ? 2 : 1) : oil > OIL_T ? 3 : 0; height[q] = f.h;
        }
      }
    }
    // aux: dirección de la corriente del río (r, g), profundidad del agua (b), cercanía al agua (a)
    for (j = 0; j < N; j++) for (i = 0; i < N; i++) {
      g = j * N + i; k = g * 4;
      var il = i > 0 ? g - 1 : g, ir = i < N - 1 ? g + 1 : g, iu = j > 0 ? g - N : g, id = j < N - 1 ? g + N : g;
      var gx = RV[ir] - RV[il], gy = RV[id] - RV[iu];
      var ax = -gy, ay = gx, L = Math.hypot(ax, ay) || 1; ax /= L; ay /= L;
      // Sentido fijo respecto al campo del río: el mismo en todo el ancho, así el agua corre en un solo sentido.
      var st = clamp(RIV[g] * 1.4, 0, 1);
      aux[k] = Math.round(128 + ax * st * 120); aux[k + 1] = Math.round(128 + ay * st * 120);
      var dep = HH[g] < 0 ? clamp(-HH[g] / 0.32, 0, 1) * 0.85 + 0.15 : W36[g] ? 0.15 + smooth(0.5, 1, IW[g]) * 0.45 : 0;
      aux[k + 2] = Math.round(dep * 255);
      // cercanía al agua: 1 en la orilla, baja a 0 a 3 casillas
      var near = 0;
      if (!W36[g]) {
        for (var dj = -3; dj <= 3 && near < 1; dj++) for (var di = -3; di <= 3; di++) {
          var ii = i + di, jj = j + dj; if (ii < 0 || jj < 0 || ii >= N || jj >= N) continue;
          if (W36[jj * N + ii]) { var dd = Math.sqrt(di * di + dj * dj); near = Math.max(near, clamp(1.25 - dd * 0.33, 0, 1)); }
        }
      } else near = 1;
      aux[k + 3] = Math.round(near * 255);
    }
    return { cx: cx, cy: cy, d1: d1, d2: d2, d3: d3, aux: aux, biome: biome, water: water, height: height, objects: this.objects(cx, cy, biome, water, height, aux) };
  };

  // Miniatura barata para el mapa (16 x 16, una muestra cada 2 casillas): solo bioma, agua y altura.
  World.prototype.thumbFields = function (cx, cy) {
    var out = { biome: new Uint8Array(256), water: new Uint8Array(256), height: new Float32Array(256) }, f = {};
    for (var j = 0; j < 16; j++) for (var i = 0; i < 16; i++) {
      this.fields(cx * CS + i * 2, cy * CS + j * 2, f);
      var q = j * 16 + i;
      out.biome[q] = biomeOf(f); out.water[q] = isWater(f) ? (f.t < 0.22 && f.h > -0.0176 ? 2 : 1) : this.oilAt(cx * CS + i * 2 + 0.5, cy * CS + j * 2 + 0.5, f) > OIL_T ? 3 : 0; out.height[q] = f.h;
    }
    return out;
  };

  // ---------- Vegetación y rocas ----------
  // Cada entrada: [tipo de objeto, probabilidad por casilla]
  var FLORA = {};
  FLORA[B.nivaria] = [['pinoNieve', 0.16], ['arbustoNieve', 0.05], ['rocaNieve', 0.012]];
  FLORA[B.cryhalis] = [['hielo', 0.018], ['rocaNieve', 0.010], ['arbustoNieve', 0.006]];
  FLORA[B.velmora] = [['pino', 0.20], ['arbusto', 0.04], ['roca', 0.010], ['helecho', 0.04]];
  FLORA[B.verdalis] = [['flores', 0.07], ['arbusto', 0.035], ['roble', 0.012], ['roca', 0.004]];
  FLORA[B.sylvaren] = [['roble', 0.15], ['arbusto', 0.07], ['flores', 0.02], ['roca', 0.006]];
  FLORA[B.mirelos] = [['arbolPantano', 0.07], ['juncos', 0.10], ['arbusto', 0.03]];
  FLORA[B.ocreth] = [['acacia', 0.018], ['arbustoSeco', 0.05], ['roca', 0.006]];
  FLORA[B.askaran] = [['cactus', 0.012], ['arbustoSeco', 0.012], ['rocaArena', 0.006]];
  FLORA[B.ferrumbra] = [['rocaRoja', 0.035], ['arbustoSeco', 0.015], ['cactus', 0.004]];
  FLORA[B.thalumbra] = [['palmera', 0.06], ['ceiba', 0.032], ['helecho', 0.06], ['arbusto', 0.035]];
  FLORA[B.kharnak] = [['roca', 0.05], ['pino', 0.015], ['rocaNieve', 0.02]];
  FLORA[B.pyraxis] = [['rocaVolcan', 0.04], ['arbolMuerto', 0.012], ['fumarola', 0.006]];
  FLORA[B.lumivar] = [['cristal', 0.07], ['cristalChico', 0.08], ['roca', 0.006]];
  FLORA[B.velun] = [];
  // Tamaño en casillas.
  var SIZE = {
    pinoNieve: [1.9, 2.6], pino: [1.9, 2.7], roble: [2.4, 3.4], arbolPantano: [2.2, 3.0], acacia: [2.8, 3.8],
    palmera: [2.4, 3.2], ceiba: [3.0, 4.2], arbolMuerto: [1.6, 2.3], cactus: [0.9, 1.4],
    arbusto: [0.9, 1.4], arbustoNieve: [0.9, 1.3], arbustoSeco: [0.8, 1.2], helecho: [0.9, 1.3], flores: [0.8, 1.2], juncos: [0.8, 1.2],
    roca: [1.4, 2.6], rocaNieve: [1.4, 2.6], rocaRoja: [1.5, 3.0], rocaArena: [1.2, 2.2], rocaVolcan: [1.3, 2.5],
    hielo: [1.3, 2.4], cristal: [1.4, 2.4], cristalChico: [0.8, 1.2], fumarola: [1.2, 1.7], rocaHierro: [1.1, 1.7], rocaCarbon: [1.0, 1.6], rocaCobre: [1.1, 1.7], rocaOro: [0.9, 1.4], rocaAzufre: [0.9, 1.4], nenufar: [0.6, 0.9], guijarros: [0.7, 1.2]
  };

  var SHORE = {};
  SHORE[B.nivaria] = [['guijarros', 0.10], ['rocaNieve', 0.025]];
  SHORE[B.cryhalis] = [['guijarros', 0.08], ['rocaNieve', 0.02]];
  SHORE[B.velmora] = [['guijarros', 0.10], ['juncos', 0.10], ['roca', 0.025]];
  SHORE[B.verdalis] = [['juncos', 0.12], ['guijarros', 0.08], ['roca', 0.015]];
  SHORE[B.sylvaren] = [['juncos', 0.12], ['helecho', 0.06], ['guijarros', 0.06]];
  SHORE[B.mirelos] = [['juncos', 0.25]];
  SHORE[B.ocreth] = [['guijarros', 0.10], ['juncos', 0.06], ['rocaArena', 0.02]];
  SHORE[B.askaran] = [['guijarros', 0.06], ['palmera', 0.03]];
  SHORE[B.ferrumbra] = [['guijarros', 0.10], ['rocaRoja', 0.03]];
  SHORE[B.thalumbra] = [['juncos', 0.14], ['helecho', 0.10], ['guijarros', 0.04]];
  SHORE[B.kharnak] = [['guijarros', 0.14], ['roca', 0.04]];
  SHORE[B.pyraxis] = [['guijarros', 0.06]];
  SHORE[B.lumivar] = [['guijarros', 0.08], ['cristalChico', 0.06]];
  SHORE[B.velun] = [];
  World.prototype.objects = function (cx, cy, biome, water, height, aux) {
    var list = [], S = this.seed;
    for (var j = 0; j < CS; j++) {
      for (var i = 0; i < CS; i++) {
        var q = j * CS + i, wx = cx * CS + i, wy = cy * CS + j;
        var h1 = hash(wx, wy, S + 501) / 4294967296;
        if (water[q] === 1) {
          if (biome[q] !== B.velun && biome[q] !== B.askaran && h1 < 0.03 && height[q] >= 0) list.push(obj('nenufar', wx, wy, S));
          continue;
        }
        if (water[q] === 2) { if (h1 < 0.01) list.push(obj('hielo', wx, wy, S)); continue; }
        if (water[q] === 3) continue; // poza de petróleo: nada encima
        var nO = false; for (var oj = -1; oj <= 1 && !nO; oj++) for (var oi = -1; oi <= 1; oi++) { var ii = i + oi, jj = j + oj; if (ii >= 0 && jj >= 0 && ii < CS && jj < CS && water[jj * CS + ii] === 3) { nO = true; break; } }
        if (nO) continue; // ni pegado al borde (las piedras grandes se meterían en el petróleo)
        var near = aux ? aux[(((j + BORDER) * DN) + i + BORDER) * 4 + 3] / 255 : 0;
        if (near > 0.5) {
          var h2 = hash(wx, wy, S + 511) / 4294967296, sh = SHORE[biome[q]], a2 = 0;
          var hit = false;
          for (var z = 0; z < sh.length; z++) { a2 += sh[z][1] * (near - 0.3); if (h2 < a2) { list.push(obj(sh[z][0], wx, wy, S)); hit = true; break; } }
          if (hit) continue;
        }
        // piedras con hierro en la superficie: avisan que abajo hay una veta
        // en los biomas muy distintos (Pyraxis con su lava, Lumivar con sus cristales) solo salen sus propias rocas:
        // nada de piedras con hierro, cobre, oro ni carbón (V0.7.26). En Pyraxis sí queda el azufre, que es volcánico.
        var odd = biome[q] === B.pyraxis || biome[q] === B.lumivar;
        if (odd && biome[q] === B.pyraxis) { var su0 = noise(wx / 60, wy / 60, S + 350) + 0.25; if (su0 > 0.3 && hash(wx, wy, S + 527) / 4294967296 < 0.022) { list.push(obj('rocaAzufre', wx, wy, S)); continue; } }
        if (biome[q] !== B.velun && !odd) {
          var ir = ironAt(wx + 0.5, wy + 0.5, S);
          if (ir > 0.2 && hash(wx, wy, S + 521) / 4294967296 < 0.06 * Math.min(1, ir + 0.3)) { list.push(obj('rocaHierro', wx, wy, S)); continue; }
          // piedras con cobre (menos que el hierro desde la V0.7.21) y con azufre (más escaso, más en lo volcánico y seco)
          var cu = noise(wx / 70, wy / 70, S + 340) + 0.35 * noise(wx / 20, wy / 20, S + 341);
          if (cu > 0.1 && hash(wx, wy, S + 523) / 4294967296 < 0.032 * Math.min(1, (cu - 0.1) / 0.25)) { list.push(obj('rocaCobre', wx, wy, S)); continue; }
          // piedras con oro: escasas en casi todo el mundo, mucho más comunes en los biomas de arena
          var sandy = biome[q] === B.askaran || biome[q] === B.ocreth;
          if (hash(wx, wy, S + 531) / 4294967296 < (sandy ? 0.012 : 0.0012) && noise(wx / 30, wy / 30, S + 360) > (sandy ? -0.2 : 0.15)) { list.push(obj('rocaOro', wx, wy, S)); continue; }
          var su = noise(wx / 60, wy / 60, S + 350) + ((biome[q] === B.pyraxis || biome[q] === B.askaran || biome[q] === B.ocreth) ? 0.25 : 0);
          if (su > 0.3 && hash(wx, wy, S + 527) / 4294967296 < 0.022) { list.push(obj('rocaAzufre', wx, wy, S)); continue; }
          // piedras con carbón: donde hay un depósito de carbón en la primera capa
          if (noise(wx / 5.5, wy / 5.5, S + 417) > 0.3 && noise(wx / 13, wy / 13, S + 475) > 0.05 && hash(wx, wy, S + 529) / 4294967296 < 0.05) { list.push(obj('rocaCarbon', wx, wy, S)); continue; }
        }
        var fl = FLORA[biome[q]];
        // grupos: el bosque se agrupa en manchas
        var patch = 0.55 + 0.9 * (noise(wx / 18, wy / 18, S + 77) + 0.5);
        var acc = 0;
        for (var k = 0; k < fl.length; k++) {
          var p = fl[k][1];
          if (k === 0 || /pino|roble|palmera|ceiba|arbolPantano/.test(fl[k][0])) p *= patch;
          acc += p;
          if (h1 < acc) { list.push(obj(fl[k][0], wx, wy, S)); break; }
        }
      }
    }
    // los árboles no se montan sobre las rocas: se quita el árbol que quede encima de una roca (o de una piedra con mineral)
    var rocks = list.filter(function (o) { return /^roca/.test(o.type); });
    if (rocks.length) list = list.filter(function (o) {
      if (!/pino|roble|ceiba|acacia|palmera|arbolPantano|arbolMuerto/.test(o.type)) return true;
      for (var r = 0; r < rocks.length; r++) { var k = rocks[r], d = Math.hypot(k.x - o.x, k.y - o.y); if (d < k.s * 0.45 + o.s * 0.5) return false; }
      return true;
    });
    list.sort(function (a, b) { return a.y - b.y; });
    return list;
  };
  function obj(type, wx, wy, S) {
    var r1 = hash(wx, wy, S + 902) / 4294967296, r2 = hash(wx, wy, S + 903) / 4294967296, r3 = hash(wx, wy, S + 904) / 4294967296;
    var sz = SIZE[type];
    return { type: type, x: wx + 0.15 + r1 * 0.7, y: wy + 0.15 + r2 * 0.7, s: sz[0] + (sz[1] - sz[0]) * r3, v: hash(wx, wy, S + 905) % 3, flip: r1 > 0.5 };
  }

  // ---------- Bajo tierra ----------
  // Vetas de hierro: manchas grandes y suaves. El litio sale de a poquito, solo cerca del hierro.
  function ironAt(x, y, S) {
    var n = noise(x / 90, y / 90, S + 300) + 0.35 * noise(x / 26, y / 26, S + 301);
    return Math.max(0, Math.min(1, (n - 0.12) / 0.3));
  }
  function lithAt(x, y, S, ir) {
    if (ir < 0.3) return 0;
    var n = noise(x / 11, y / 11, S + 310);
    return Math.max(0, Math.min(1, (n - 0.30) / 0.15)) * Math.min(1, (ir - 0.3) / 0.3);
  }
  // Qué hay bajo un punto: grosor de cada capa (en metros) y cuánto hierro y litio tiene la capa oscura.
  World.prototype.underground = function (x, y) {
    var S = this.seed, ir = ironAt(x, y, S);
    var tierra = 1.5 + 1.5 * (noise(x / 40, y / 40, S + 320) + 0.5);
    var piedra = 3 + 3 * (noise(x / 55, y / 55, S + 321) + 0.5);
    return { tierra: tierra, piedra: piedra, hierro: ir, litio: lithAt(x, y, S, ir) };
  };

  World.prototype.tileInfo = function (x, y) {
    var f = this.fields(x, y), w = isWater(f);
    return { biome: biomeOf(f), water: w, oil: !w && this.oilAt(Math.floor(x) + 0.5, Math.floor(y) + 0.5, f) > OIL_T, f: f };
  };
  World.prototype.findSpawn = function () {
    // busca tierra firme en espiral desde el centro
    for (var r = 0; r < 12000; r += 24) {
      for (var a = 0; a < 16; a++) {
        var ang = a / 16 * Math.PI * 2, x = Math.round(Math.cos(ang) * r), y = Math.round(Math.sin(ang) * r);
        var f = this.fields(x, y);
        var b = biomeOf(f);
        if (!isWater(f) && f.h > 0.08 && f.h < 0.5 && (b === B.verdalis || b === B.sylvaren)) return { x: x + 0.5, y: y + 0.5 };
      }
    }
    return { x: 0.5, y: 0.5 };
  };

  // Busca el lugar más cercano de un bioma, en anillos cada vez más grandes alrededor de (x, y).
  World.prototype.findBiome = function (b, x, y, maxR) {
    var f = {}, step = 96, R = Math.ceil((maxR || 30000) / step);
    function ok(px, py, self) { self.fields(px, py, f); return biomeOf(f) === b && (b === B.velun ? f.h < -0.08 : !isWater(f)); }
    for (var r = 1; r <= R; r++) {
      for (var k = -r; k < r; k++) {
        var pts = [[k, -r], [r, k], [-k, r], [-r, -k]];
        for (var q = 0; q < 4; q++) {
          var px = x + pts[q][0] * step, py = y + pts[q][1] * step;
          if (!ok(px, py, this)) continue;
          // entrar un poco más al bioma para no caer justo en el borde
          var best = [px, py];
          for (var t = 1; t <= 4; t++) { var nx = px + pts[q][0] / r * step * t * 0.5, ny = py + pts[q][1] / r * step * t * 0.5; if (ok(nx, ny, this)) best = [nx, ny]; else break; }
          return { x: Math.round(best[0]) + 0.5, y: Math.round(best[1]) + 0.5 };
        }
      }
    }
    return null;
  };

  root.ExorWorld = { World: World, BIOMES: BIOMES, B: B, CS: CS, DN: DN, BORDER: BORDER, biomeOf: biomeOf, isWater: isWater, hash: hash, noise: noise };
})(typeof window !== 'undefined' ? window : globalThis);

;(function (r) { (r.__EXV = r.__EXV || {})['worldgen.js'] = '0.7.29.6'; /*EXV*/ })(typeof window !== 'undefined' ? window : globalThis);
