// Exoryss · grúa pórtico para canteras: rieles a los lados, un puente en alto que corre sobre ellos, un carro que
// corre por el puente y una cabeza que baja colgada. Cava la cantera casilla por casilla, fila por fila y capa por
// capa (sin buscar caminos), y lleva cada terrón a una tolva que separa lo que sale por bocas, una por material.
// Dos tipos: básica (madera y piedra, a manivela) y media (metal, con energía). Vive en st.cr; la cantera, en st.q.
(function (root) {
  'use strict';
  var DIRV = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  var KIND = {
    b: { n: 'Grúa básica', wMin: 5, wMax: 9, lMin: 5, lMax: 15, layers: 5, sU: 1.0, sV: 1.3, sZ: 0.9, drill: 4.2, grab: 4.5, pw: 0, art: 'w', HB: 1.35, cap: 40, ore: 8,
      d: 'De madera y piedra, a manivela: no necesita energía. Llega hasta la roca profunda (capa 5), cada vez más lento en lo duro. Se mejora con cobre: moverse, capacidad y taladro.' },
    m: { n: 'Grúa media', wMin: 5, wMax: 15, lMin: 5, lMax: 30, layers: 8, sU: 1.8, sV: 2.4, sZ: 1.6, drill: 2.4, grab: 2.6, pw: 1.5, art: 'g', HB: 1.7, cap: 80, ore: 12,
      d: 'De cobre y metal, más grande y más rápida. Llega hasta el basalto (capa 8), lento en lo más duro. Necesita energía: un nodo a 7 casillas de la tolva. Se mejora: cuatro taladros o rápida.' },
    a: { n: 'Grúa alta de titanio', wMin: 9, wMax: 21, lMin: 9, lMax: 40, layers: 12, sU: 2.4, sV: 3.0, sZ: 2.4, drill: 2.0, grab: 2.0, pw: 4, art: 't', HB: 2.2, cap: 160, ore: 20, th: 2,
      d: 'De titanio, con partes eléctricas de oro y estaño. Enorme: marco de 2 casillas de grosor y cava 4 casillas a la vez (2 x 2). Llega hasta la capa ígnea (capa 12). Necesita mucha energía: un nodo a 7 casillas de la tolva.' }
  };
  // árbol de mejoras. Básica: tres ramas de 2 niveles que se pueden tener todas (moverse, capacidad, taladro).
  // Media: dos caminos que se excluyen: 'a' cuatro taladros (cava 2x2 a la vez, se mueve más lento) o 'b' rápida (2 niveles).
  var UPB = { v: [{ cobre: 10 }, { cobre: 20 }], c: [{ cobre: 10 }, { cobre: 20 }], t: [{ cobre: 10 }, { cobre: 20 }] };
  var UPM = { a: [{ cobre: 40, piezas: 10 }], b: [{ cobre: 30, piezas: 6 }, { cobre: 60, piezas: 12 }] }; // árbol viejo: solo para migrar partidas
  // Media (V0.7.20): ramas que se pueden tener todas, con placas de metal. g = cuatro taladros 2x2, r = riel, z = malacate, d = taladro endurecido, c = balde grande, w = contrapeso
  var UPG = { g: [{ hierro: 40, piezas: 10 }], r: [{ metal: 15, hierro: 10 }, { metal: 30, piezas: 10 }], z: [{ metal: 15, piezas: 5 }, { metal: 30, piezas: 10 }], d: [{ metal: 20, piezas: 8 }], c: [{ metal: 20, hierro: 10 }, { metal: 40, piezas: 15 }], w: [{ metal: 30, mortero: 20 }] };
  var UPGN = { g: 'CUATRO TALADROS', r: 'RIEL REFORZADO', z: 'MALACATE', d: 'TALADRO ENDURECIDO', c: 'BALDE GRANDE', w: 'CONTRAPESO' };
  var UPGD = { g: 'cava 4 casillas a la vez (2 x 2), pero se mueve un 25% más lento', r: 'se mueve de lado a lado un 40% más rápido (nivel 2: 80%)', z: 'baja y sube el taladro un 40% más rápido (nivel 2: 80%), también el de 2 x 2', d: 'cava un 50% más rápido la roca dura y las menas', c: 'saca el doble por viaje (nivel 2: el triple)', w: 'el taladro de 2 x 2 se mueve igual de rápido que el chico' };
  // Alta de titanio (V0.7.29.6, elegidas por el jugador): s = sensor de vetas, c = cuchara grande, h = segundo cabezal, z = cable rápido,
  // r = carro rápido, b = taladro que se queda abajo. Nivel 1 de titanio, nivel 2 de titanio reforzado (más oscuro)
  var UPA = { s: [{ circuito: 6, procesador: 2, titanio: 20, oro: 4 }], c: [{ titanio: 30, metal: 20, piezas: 15 }, { titanio: 60, metal: 40, piezas: 30 }], h: [{ circuito: 5, procesador: 1, titanio: 40, metal: 25, piezas: 20, oro: 2 }],
    z: [{ titanio: 20, piezas: 15 }, { titanio: 40, piezas: 25, circuito: 2 }], r: [{ titanio: 25, piezas: 15 }, { titanio: 50, piezas: 25, circuito: 2 }], b: [{ procesador: 2, circuito: 6, titanio: 15 }] };
  var UPAN = { s: 'SENSOR DE VETAS', c: 'CUCHARA GRANDE', h: 'SEGUNDO CABEZAL', z: 'CABLE RÁPIDO', r: 'CARRO RÁPIDO', b: 'TALADRO ABAJO' };
  var UPAD = { s: 'antes de cada cavada mira qué hay abajo y cava primero las menas más raras de la capa (oro, platino, titanio...) antes que la piedra', c: 'saca el doble por viaje (nivel 2: el triple)', h: 'un segundo taladro con su cuerda al lado del primero: cava 8 casillas a la vez (2 x 4)', z: 'el cable baja y sube un 60% más rápido (nivel 2: 140%)', r: 'el carro y el puente se mueven un 60% más rápido de lado a lado y de arriba a abajo (nivel 2: 140%)', b: 'si va a seguir cavando la casilla de al lado, deja el taladro abajo en vez de subirlo cada vez' };
  var RARE = { iridio: 10, osmio: 10, platino: 9, uranio: 9, oro: 8, cromo: 7, molibdeno: 7, menaTi: 6, plata: 6, wolframio: 6, cobalto: 5, niquel: 5, estano: 5, bauxita: 4, litio: 4, azufre: 3, carbon: 2, hierro: 1, cobre: 1 };
  function upAMig(u0) { var u = { s: 0, c: 0, h: 0, z: 0, r: 0, b: 0 }; if (!u0 || typeof u0 !== 'object') return u; for (var k in u) u[k] = Math.max(0, Math.min(UPA[k].length, u0[k] | 0)); return u; }
  function upMig(u0) { var u = { g: 0, r: 0, z: 0, d: 0, c: 0, w: 0 }; if (!u0) return u; if ('g' in u0 || 'r' in u0) { u.g = Math.min(1, u0.g | 0); u.r = Math.min(2, u0.r | 0); u.z = Math.min(2, u0.z | 0); u.d = Math.min(1, u0.d | 0); u.c = Math.min(2, u0.c | 0); u.w = Math.min(1, u0.w | 0); }
    else if (u0.p === 'a' && u0.n >= 1) u.g = 1; else if (u0.p === 'b') { var n = Math.min(2, Math.max(0, u0.n | 0)); u.r = n; u.z = n; u.c = n; } return u; }
  // dureza de cada capa: cuánto más demora el taladro (la tierra 1, el basalto más de 3 veces)
  var HARD = [1, 1, 1, 1.25, 1.5, 1.85, 2.2, 2.7, 3.2, 3.8, 4.4, 5, 6];
  var UPN = { v: 'MOVERSE', c: 'CAPACIDAD', t: 'TALADRO' };
  var MAXN = 4, RAIL_T = 0.45, PARTS = [['bp', 3.5], ['hp', 1.5], ['tp', 3]];
  function cost(k, W, L) {
    var n = 2 * (L + 2);
    if (k === 'b') return { madera: Math.ceil(n / 2) + W + 2 + 8, piedra: Math.ceil(n / 2) + 10 };
    if (k === 'a') return { titanio: Math.ceil(n / 2) + W + 20, metal: W + 20, oro: 6, estano: 10, piezas: 12, mortero: 20 + Math.ceil(n / 2) };
    return { hierro: Math.ceil(n / 2) + W + 2 + 26, piezas: 20, mortero: 6, piedra: Math.ceil(n / 2) + 6 }; // el jugador pidió hierro en vez de cobre: 40 en la más chica, más si es más grande
  }
  function rowCost(k, rows) { return k === 'b' ? { madera: rows, piedra: rows } : k === 'a' ? { titanio: rows, mortero: rows } : { hierro: rows, piedra: rows }; }
  function add(a, b) { var o = {}, k; for (k in a) o[k] = a[k]; for (k in b) o[k] = (o[k] || 0) + b[k]; return o; }
  function approach(cur, vel, tgt, vmax, acc, dt) {
    var d = tgt - cur, s = d > 0 ? 1 : -1, want = s * Math.min(vmax, Math.sqrt(2 * acc * Math.abs(d)) * 0.95);
    if (Math.abs(d) < 0.004 && Math.abs(vel) < 0.05) return [tgt, 0];
    vel += Math.max(-acc * dt, Math.min(acc * dt, want - vel));
    var nx = cur + vel * dt; if ((tgt - nx) * s < 0) { nx = tgt; vel = 0; }
    return [nx, vel];
  }

  function create(h) {
    var st = function () { return h.st(); }, quad = h.quad, seg = h.seg, time = 0;
    var pa = null, pr = null, pk = 'b', sel = null, ext = null, objC = {}, fx = [];
    function list() { var s = st(); if (!s.cr) s.cr = []; return s.cr; }
    function qOf(b) { var Q = st().q; for (var i = 0; i < Q.length; i++) if (Q[i].id === b.q) return Q[i]; return null; }
    function K(b) { return KIND[b.k] || KIND.b; }

    // ---- geometría: a lo largo (a) va el riel, a lo ancho (c) cruza el puente; casillas de la cantera ----
    function G(b, q) {
      q = q || qOf(b); if (!q) return null;
      var L = b.ax ? q.w : q.h, W = b.ax ? q.h : q.w, c0 = Math.floor((W - 3) / 2);
      var T = (KIND[b.k] && KIND[b.k].th) || 1, g = { q: q, L: L, W: W, c0: c0, he: b.he, ax: b.ax, th: T, sides: T > 1 ? [-1.5, W + 0.5] : [-1, W], cL: -T, cR: W + T - 1 };
      g.aMin = b.he ? 0 : -2; g.aMax = b.he ? L + 1 : L - 1; g.nr = L + 2;
      g.hA = b.he ? L : -2; g.out = b.he ? 1 : -1;
      g.hu = g.hA + 1; g.hv = c0 + 1.5;
      g.W2 = function (a, c) { return b.ax ? { x: q.x0 + a, y: q.y0 + c } : { x: q.x0 + c, y: q.y0 + a }; };
      g.T = function (a, c) { return b.ax ? [q.x0 + a, q.y0 + c] : [q.x0 + c, q.y0 + a]; };
      g.row = function (a) { return b.he ? L + 1 - a : a + 2; };
      // dirección del mundo para una dirección local (da a lo largo, dc a lo ancho)
      g.dir = function (da, dc) { var dx = b.ax ? da : dc, dy = b.ax ? dc : da; for (var k = 0; k < 4; k++) if (DIRV[k][0] === dx && DIRV[k][1] === dy) return k; return 0; };
      g.angA = b.ax ? 0 : Math.PI / 2; // ángulo de "a lo largo" en el mundo
      return g;
    }
    function layoutFor(r, k, he) {
      var ax = r.w > r.h ? 1 : 0, L = ax ? r.w : r.h, W = ax ? r.h : r.w;
      var b = { k: k, ax: ax, he: he === undefined ? 1 : he }, q = { x0: r.x0, y0: r.y0, w: r.w, h: r.h };
      if (he === undefined) {
        var c = st().core, p = c || h.pos(), g0 = G({ ax: ax, he: 0 }, q), g1 = G({ ax: ax, he: 1 }, q), A = g0.W2(-1, W / 2), B = g1.W2(L + 1, W / 2);
        b.he = Math.hypot(B.x - p.x, B.y - p.y) < Math.hypot(A.x - p.x, A.y - p.y) ? 1 : 0;
      }
      return { b: b, q: q, L: L, W: W };
    }
    function railTiles(b, g, from) { var o = []; for (var r = from || 0; r < g.nr; r++) { var a = b.he ? g.L + 1 - r : r - 2; for (var t = 1; t <= g.th; t++) { o.push(g.T(a, -t)); o.push(g.T(a, g.W - 1 + t)); } } return o; }
    function frameTiles(g) { var o = [], a = g.he ? g.aMin - 1 : g.aMax + 1; for (var c = g.cL; c <= g.cR; c++) o.push(g.T(a, c)); return o; }
    function hopTiles(g) { var o = []; for (var a = 0; a < 2; a++) for (var c = 0; c < 3; c++) o.push(g.T(g.hA + a, g.c0 + c)); return o; }
    function ports(g) {
      var fa = g.he ? g.hA + 2 : g.hA - 1, o = [];
      [1, 0, 2].forEach(function (c) { o.push({ a: fa, c: g.c0 + c, d: g.dir(g.out, 0) }); });
      for (var a = 0; a < 2; a++) { o.push({ a: g.hA + a, c: g.c0 - 1, d: g.dir(0, -1) }); o.push({ a: g.hA + a, c: g.c0 + 3, d: g.dir(0, 1) }); }
      return o;
    }
    // toma de agua: en la punta del riel izquierdo, del lado de la tolva; el tubo se une en la casilla de afuera
    function intake(b, g) { var fa = g.he ? g.hA + 2 : g.hA - 1, t = g.T(fa - g.out, -1), o = g.T(fa, -1); var d = 0; for (var k = 0; k < 4; k++) if (DIRV[k][0] === o[0] - t[0] && DIRV[k][1] === o[1] - t[1]) d = k; return { x: t[0], y: t[1], px: o[0], py: o[1], d: d }; }
    function intakes() { var o = []; list().forEach(function (b) { var g = G(b); if (!g) return; var I = intake(b, g); I.id = b.id; I.b = b; I.active = built(b) && !!b.on && b.ph2 !== 'fin' && b.ph2 !== 'energia'; o.push(I); }); return o; }
    var fpMap = null, fpKey = '';
    function footprint() {
      var L2 = list(), key = L2.map(function (b) { var q = qOf(b); return q ? b.id + q.x0 + ',' + q.y0 + ',' + q.w + ',' + q.h + b.he : ''; }).join('|');
      if (fpMap && key === fpKey) return fpMap;
      fpMap = new Map(); fpKey = key;
      L2.forEach(function (b) { var g = G(b); if (!g) return; railTiles(b, g).concat(hopTiles(g)).forEach(function (t) { fpMap.set(t[0] + ',' + t[1], b); }); });
      return fpMap;
    }
    function at(tx, ty) { return footprint().get(tx + ',' + ty) || null; }
    function pitAt(tx, ty) { var L2 = list(); for (var i = 0; i < L2.length; i++) { var q = qOf(L2[i]); if (q && tx >= q.x0 && ty >= q.y0 && tx < q.x0 + q.w && ty < q.y0 + q.h) return L2[i]; } return null; }

    // ---- poner: dos esquinas, vista previa con rieles y tolva, CONFIRMAR ----
    function check(k, r, he) {
      var KD = KIND[k], lay = layoutFor(r, k, he), L = lay.L, W = lay.W, b = lay.b, g = G(b, lay.q);
      if (k === 'm' && h.lv() < 2) return 'La grúa media se desbloquea con el núcleo en nivel 2.';
      if (k === 'a' && h.lv() < 3) return 'La grúa alta de titanio se desbloquea con el núcleo en nivel 3.';
      if (list().length >= MAXN) return 'Ya tienes ' + MAXN + ' grúas.';
      if (W < KD.wMin || L < KD.lMin) return 'Muy chica: al menos ' + KD.wMin + ' x ' + KD.lMin + '.';
      if (W > KD.wMax) return 'Muy ancha: la ' + KD.n.toLowerCase() + ' cruza hasta ' + KD.wMax + ' casillas.';
      if (L > KD.lMax) return 'Muy larga: hasta ' + KD.lMax + ' casillas de largo.';
      for (var j = 0; j < r.h; j++) for (var i = 0; i < r.w; i++) { var w = h.pitWhy(r.x0 + i, r.y0 + j); if (w) return w; }
      var ow = h.oldPitsWhy ? h.oldPitsWhy(r) : ''; if (ow) return ow;
      var fp = railTiles(b, g).concat(hopTiles(g));
      var fr = frameTiles(g); for (var n2 = 0; n2 < fr.length; n2++) { var w3 = h.padWhy(fr[n2][0], fr[n2][1]); if (w3) return w3 + ' (donde va el marco de la grúa)'; if (at(fr[n2][0], fr[n2][1])) return 'Choca con otra grúa.'; }
      for (var n = 0; n < fp.length; n++) { var w2 = h.padWhy(fp[n][0], fp[n][1]); if (w2) return w2 + ' (donde van los rieles o la tolva)'; if (at(fp[n][0], fp[n][1])) return 'Choca con otra grúa.'; }
      if (!h.payable(cost(k, W, L))) return 'Cuesta ' + h.costTxt(cost(k, W, L)) + '.';
      return '';
    }
    function tap(k, tx, ty) {
      if (ext) { extTap(tx, ty); return; }
      var b0 = at(tx, ty) || pitAt(tx, ty); if (b0 && !pa) { sel = b0; return; }
      pk = k; sel = null;
      if (pr && tx >= pr.x0 && ty >= pr.y0 && tx < pr.x0 + pr.w && ty < pr.y0 + pr.h) {
        // tocar dentro de la vista previa: la tolva pasa al extremo más cercano a ese toque
        var lay = layoutFor(pr, k, pr.he), aT = lay.b.ax ? tx - pr.x0 : ty - pr.y0; pr.he = aT >= lay.L / 2 ? 1 : 0; pr.why = check(k, pr, pr.he); return;
      }
      if (!pa || pr) { pa = [tx, ty]; pr = null; return; }
      pr = { x0: Math.min(pa[0], tx), y0: Math.min(pa[1], ty), w: Math.abs(pa[0] - tx) + 1, h: Math.abs(pa[1] - ty) + 1 };
      pr.he = layoutFor(pr, k).b.he; pr.why = check(k, pr, pr.he);
    }
    function confirm() {
      if (!pr) return; pr.why = check(pk, pr, pr.he); if (pr.why) { h.toast(pr.why); return; }
      var lay = layoutFor(pr, pk, pr.he), c = cost(pk, lay.W, lay.L);
      var q = h.newPit(pr, pk); h.pay(c);
      var b = { id: q.id, q: q.id, k: pk, ax: lay.b.ax, he: lay.b.he, rn: 0, bp: 0, hp: 0, tp: 0, hop: {}, pm: ['', '', '', '', '', '', ''], ph: 'idle' };
      var g = G(b); b.u = g.hu; b.v = g.hv; b.z = K(b).HB - 0.45;
      list().push(b); pa = pr = null; sel = b; fpMap = null; h.markPw(); h.save();
      h.toast(KIND[pk].n + ' puesta: el dron arma los rieles, el puente y la tolva con su proyector. Acércalo.');
    }

    // ---- alargar los rieles (por el extremo sin tolva) ----
    function extTap(tx, ty) {
      var b = ext.b, g = G(b), q = g.q, a = b.ax ? tx - q.x0 : ty - q.y0, c = b.ax ? ty - q.y0 : tx - q.x0;
      if (c < g.cL || c > g.cR) { ext.why = 'Toca en línea con los rieles, más allá del extremo sin tolva.'; ext.n = 0; return; }
      var n = b.he ? -a : a - (g.L - 1); if (n < 1) { ext.why = 'Toca más allá del extremo sin tolva (el otro lado tiene la tolva).'; ext.n = 0; return; }
      ext.n = n; ext.why = extCheck(b, n);
    }
    function extCheck(b, n) {
      var g = G(b), q = g.q, KD = K(b); if (g.L + n > KD.lMax) return 'Muy larga: la ' + KD.n.toLowerCase() + ' llega hasta ' + KD.lMax + ' casillas.';
      for (var s = 1; s <= n; s++) { var a = b.he ? -s : g.L - 1 + s; for (var c = g.cL; c <= g.cR; c++) { var t = g.T(a, c); if (c >= 0 && c < g.W) { var w = h.pitWhy(t[0], t[1]); if (w) return w; } else { var w2 = h.padWhy(t[0], t[1]); if (w2) return w2 + ' (donde van los rieles)'; } } }
      if (!h.payable(rowCost(b.k, n))) return 'Cuesta ' + h.costTxt(rowCost(b.k, n)) + '.';
      return '';
    }
    function extConfirm() {
      var b = ext.b, n = ext.n; ext.why = extCheck(b, n); if (!n || ext.why) { h.toast(ext.why || 'Toca hasta dónde alargar.'); return; }
      var g = G(b), q = g.q, r = { x0: q.x0, y0: q.y0, w: q.w, h: q.h };
      if (b.ax) { r.w += n; if (b.he) r.x0 -= n; } else { r.h += n; if (b.he) r.y0 -= n; }
      h.pay(rowCost(b.k, n)); h.growPit(q, r);
      if (b.he) { b.u += n; if (b.job) { b.job.a += n; } }
      if (b.carry && b.job) b.job = null;
      fpMap = null; ext = null; h.save(); h.toast('Rieles alargados ' + n + ' casillas: el dron arma lo nuevo y la grúa sigue cavando hasta allá.');
    }

    // ---- construir con el dron: rieles desde la tolva hacia afuera, luego puente, cabeza y tolva ----
    function nextBuild(b, g) {
      if (b.rn < g.nr) { var a = b.he ? g.L + 1 - b.rn : b.rn - 2, p = g.W2(a + 0.5, g.W / 2); return { k: 'r', x: p.x, y: p.y }; }
      for (var i = 0; i < PARTS.length; i++) if ((b[PARTS[i][0]] || 0) < 1) { var pp = i === 2 ? g.W2(g.hu, g.hv) : g.W2(b.u, g.W / 2); return { k: PARTS[i][0], t: PARTS[i][1], x: pp.x, y: pp.y }; }
      return null;
    }
    function built(b) { var g = G(b); return g && b.rn >= g.nr && b.bp >= 1 && b.hp >= 1 && b.tp >= 1; }
    function buildTick(b, g, dt) {
      var nb = nextBuild(b, g); if (!nb) return false;
      var pos = h.pos(); if (Math.hypot(nb.x - pos.x, nb.y - pos.y) > h.BUILD_RANGE) return true;
      h.beam(nb.x, nb.y); dt *= globalThis.__exBM || 1;
      if (nb.k === 'r') { b.rt = (b.rt || 0) + dt; if (b.rt >= RAIL_T) { b.rt = 0; b.rn++; if (b.rn >= g.nr && b.bp >= 1) h.toast('Rieles listos.'); h.save(); } }
      else { b[nb.k] = Math.min(1, (b[nb.k] || 0) + dt / nb.t); if (b[nb.k] >= 1) { h.save(); if (built(b)) { h.markPw(); h.toast(K(b).n + ' lista. ' + (b.k !== 'b' ? 'Conéctala con un nodo de energía cerca de la tolva.' : 'Empieza a trabajar: primero quita árboles y rocas.')); } } }
      return true;
    }

    // ---- trabajo ----
    function sat(b) { return b.k === 'm' || b.k === 'a' ? h.sat(b) : 1; }
    function up(b) { if (!b.up) b.up = b.k === 'm' ? upMig(null) : b.k === 'a' ? upAMig(null) : { v: 0, c: 0, t: 0 }; else if (b.k === 'm' && !('g' in b.up)) b.up = upMig(b.up); else if (b.k === 'a' && !('s' in b.up)) b.up = upAMig(b.up); return b.up; }
    // lo que dan las mejoras: mv velocidad al moverse, dr rapidez del taladro, cap casillas por viaje, g2 cava 2x2
    function eff(b) {
      var u = up(b);
      if (b.k === 'a') return { mv: 1 + 0.6 * u.r * (u.r >= 2 ? 1.17 : 1), zf: 1 + 0.6 * u.z * (u.z >= 2 ? 1.17 : 1), dr: 1, cap: 4 * (u.h ? 2 : 1) * (1 + u.c), g2: true, h2: !!u.h, sn: !!u.s, lo: !!u.b, ac: 1 + 0.6 * u.r * (u.r >= 2 ? 1.17 : 1), az: 1 + 0.6 * u.z * (u.z >= 2 ? 1.17 : 1) }; /* el cable (zf) va aparte del carro (mv) */
      if (b.k === 'm') { var slow = u.g && !u.w ? 0.75 : 1; return { mv: (1 + 0.4 * u.r) * slow, zf: (1 + 0.4 * u.z) * slow, dr: 1, hd: u.d ? 1.5 : 1, cap: (u.g ? 4 : 1) * (1 + u.c), g2: !!u.g }; }
      return { mv: 1 + 0.15 * u.v, dr: 1 + 0.25 * u.t, cap: 1 + u.c };
    }
    function loadN(b) { return eff(b).cap; }
    function upCostAll(b) { var u = up(b), o = {}; function addc(c) { for (var k in c) o[k] = (o[k] || 0) + c[k]; } if (b.k === 'm') { for (var r9 in UPG) for (var i = 0; i < (u[r9] || 0); i++) addc(UPG[r9][i]); } else if (b.k === 'a') { for (var r8 in UPA) for (var i8 = 0; i8 < (u[r8] || 0); i8++) addc(UPA[r8][i8]); } else ['v', 'c', 't'].forEach(function (r) { for (var i = 0; i < u[r]; i++) addc(UPB[r][i]); }); return o; }
    function maxL(b, q) { return K(b).layers; }
    function reach(b, g, a) { var r = g.row(a); return r >= 0 && r < b.rn; }
    function objsOf(b, g) {
      var c = objC[b.id]; if (c && time - c.t < 3) return c.l;
      var q = g.q, l = h.objsIn(q.x0, q.y0, q.w, q.h).filter(function (o) { var a = b.ax ? Math.floor(o.x) - q.x0 : Math.floor(o.y) - q.y0; return reach(b, g, a); });
      objC[b.id] = { t: time, l: l }; return l;
    }
    // sensor de vetas: entre las casillas de la capa que toca, la de mena más rara (y más cerca). Lo que ve lo guarda en la cantera, de a poco
    function sensePick(b, g, mn) {
      var q = g.q, oc = q._oc || (q._oc = {}), fresh = 0, best = null, bs = 0;
      for (var a = 0; a < g.L; a++) { if (!reach(b, g, a)) continue; for (var c = 0; c < g.W; c++) { var t = g.T(a, c), kk = (t[1] - q.y0) * q.w + (t[0] - q.x0); if (q.dd[kk] !== mn) continue;
        var key = kk * 16 + mn + 1, o = oc[key]; if (o === undefined) { if (fresh >= 120) continue; fresh++; o = oc[key] = (h.oreAt ? h.oreAt(t[0], t[1], mn + 1) : null) || ''; }
        var rk = RARE[o] || 0; if (!rk) continue; var sc = rk * 100 - Math.abs(a - b.u) - Math.abs(c - b.v) * 0.6; if (sc > bs) { bs = sc; best = { a: a, c: c, o: o }; } } }
      b.sens = best ? best.o : ''; return best;
    }
    function pickJob(b, g) {
      var q = g.q, ob = objsOf(b, g);
      if (ob.length) {
        var best = null, bd = 1e9; ob.forEach(function (o) { var a = b.ax ? o.x - q.x0 : o.y - q.y0, c = b.ax ? o.y - q.y0 : o.x - q.x0, d = Math.abs(a - b.u) + Math.abs(c - b.v) * 0.6; if (d < bd) { bd = d; best = { t: 'obj', o: o, a: a, c: c }; } });
        return best;
      }
      // la capa más alta que falta, fila por fila desde la tolva, en zigzag
      var ml = maxL(b, q), mn = 9; for (var k = 0; k < q.dd.length; k++) if (q.dd[k] < ml && q.dd[k] < mn) { var a0 = b.ax ? k % q.w : (k / q.w) | 0; if (reach(b, g, a0)) mn = q.dd[k]; }
      if (mn === 9) return null;
      var EJ = eff(b), sens = EJ.sn ? sensePick(b, g, mn) : null;
      function jobAt(a, c2) { var t = g.T(a, c2), kk = (t[1] - q.y0) * q.w + (t[0] - q.x0); if (q.dd[kk] !== mn) return null;
          var tl = [{ i: t[0] - q.x0, j: t[1] - q.y0, a: a, c: c2 }];
          if (EJ.g2) { var bw = EJ.h2 ? 4 : 2, dc = c2 + bw - 1 < g.W ? 1 : -1, da = b.he ? -1 : 1, OF = []; for (var oa = 0; oa < 2; oa++) for (var oc = 0; oc < bw; oc++) if (oa || oc) OF.push([oa * da, oc * dc]); OF.forEach(function (o9) { var a9 = a + o9[0], c9 = c2 + o9[1]; if (a9 < 0 || a9 >= g.L || c9 < 0 || c9 >= g.W || !reach(b, g, a9)) return; var t9 = g.T(a9, c9), k9 = (t9[1] - q.y0) * q.w + (t9[0] - q.x0); if (q.dd[k9] === mn) tl.push({ i: t9[0] - q.x0, j: t9[1] - q.y0, a: a9, c: c9 }); }); }
          var sa = 0, sc = 0; tl.forEach(function (t9) { sa += t9.a; sc += t9.c; });
          return { t: 'dig', a: sa / tl.length + 0.5, c: sc / tl.length + 0.5, i: tl[0].i, j: tl[0].j, tl: tl, d: mn }; }
      if (sens) { var js = jobAt(sens.a, sens.c); if (js) return js; } /* sensor de vetas: primero la mena más rara */
      for (var r = 0; r < g.L; r++) {
        var a = b.he ? g.L - 1 - r : r; if (!reach(b, g, a)) continue;
        for (var s = 0; s < g.W; s++) { var jj = jobAt(a, r % 2 ? g.W - 1 - s : s); if (jj) return jj; }
      }
      return null;
    }
    function domOf(it) { var best = '', n = -1; for (var k in it) if (it[k] > n) { n = it[k]; best = k; } return best; }
    function hopRoomN(b, n) { var cap = K(b).cap; for (var k in b.hop) if (b.hop[k] + 3 * n > cap) return false; return true; }
    function hopRoom(b, it) { var cap = K(b).cap; for (var k in it) if ((b.hop[k] || 0) + it[k] > cap) return false; return true; }
    function portConn(b, g) { return ports(g).map(function (p) { var t = g.T(p.a, p.c); return h.canTake(t[0], t[1]); }); }
    function assignPorts(b, it, g) { var cn = portConn(b, g); for (var k in it) { if (b.pm.indexOf(k) >= 0) continue; var f = -1; for (var i = 0; i < 7; i++) if (!b.pm[i] && cn[i]) { f = i; break; } if (f < 0) f = b.pm.indexOf(''); if (f >= 0) b.pm[f] = k; } }
    function work(b, g, dt) {
      var KD = K(b), s = sat(b), q = g.q, HB = KD.HB, zT = HB - 0.45;
      b.on = s > 0; if (!b.on) { b.ph2 = 'energia'; return; }
      var E = eff(b), sDr = s * E.dr; s *= E.mv; var wb = h.waterBoost ? h.waterBoost(b) : 1; s *= wb; var zk = E.zf ? E.zf / E.mv : 1;
      var aU = 2.2 * s * (E.ac || 1), aV = 3 * s * (E.ac || 1), aZ = 2.4 * s * (E.az || 1), sp; /* titanio: el carro y el cable rápidos también arrancan y frenan más fuerte */
      function moveUV(tu, tv) { sp = approach(b.u, b.vu || 0, tu, KD.sU * s, aU, dt); b.u = sp[0]; b.vu = sp[1]; sp = approach(b.v, b.vv || 0, tv, KD.sV * s, aV, dt); b.v = sp[0]; b.vv = sp[1]; return Math.abs(b.u - tu) < 0.01 && Math.abs(b.v - tv) < 0.01 && !b.vu && !b.vv; }
      function moveZ(tz) { sp = approach(b.z, b.vz || 0, tz, KD.sZ * s * zk, aZ * zk, dt); b.z = sp[0]; b.vz = sp[1]; b.drum = (b.drum || 0) + Math.abs(b.vz) * dt * 6; return Math.abs(b.z - tz) < 0.01 && !b.vz; }
      b.ph2 = '';
      if (b.ph === 'idle') {
        if (b.carry) { b.ph = 'tolva'; return; }
        var j = pickJob(b, g);
        if (!j) {
          moveZ(zT); if (moveUV(g.hu, g.hv)) {}
          if (!h.digLeft(q)) b.ph2 = 'fin';
          else b.ph2 = 'rieles';
          return;
        }
        b.job = j; b.ph = 'ir';
      }
      var jb = b.job;
      if (b.ph === 'ir') {
        if (!jb) { b.ph = 'idle'; return; }
        if (b.low) { if (moveUV(jb.a, jb.c)) { b.low = false; b.ph = 'bajar'; } return; } /* taladro abajo: se corre a la casilla de al lado sin subir */
        if (b.z < zT - 0.05) { moveZ(zT); return; }
        moveZ(zT);
        if (moveUV(jb.a, jb.c)) { b.ph = 'bajar'; }
      } else if (b.ph === 'bajar') {
        if (jb.t === 'dig') { var bad = jb.tl.some(function (t9) { return q.dd[t9.j * q.w + t9.i] !== jb.d; }); if (bad) { b.ph = 'subir'; b.job = null; return; } }
        else if (!h.objAlive(jb.o)) { b.ph = 'subir'; b.job = null; return; }
        if (moveZ(jb.t === 'dig' ? -jb.d : 0.15)) { b.ph = jb.t === 'dig' ? 'cavar' : 'agarrar'; b.tm = 0; }
      } else if (b.ph === 'cavar') {
        var T = KD.drill * (HARD[jb.d + 1] || 6) * (jb.tl && jb.tl.length > 1 ? 1.4 : 1) / sDr / ((HARD[jb.d + 1] || 6) > 1.4 ? (E.hd || 1) : 1); b.tm += dt; b.z = -jb.d - 0.55 * Math.min(1, b.tm / T); b.spin = (b.spin || 0) + dt * (b.k !== 'b' ? 14 : 6);
        var p = g.W2(jb.a, jb.c), dk = jb.d === 0 ? 1 : 0;
        if (Math.random() < dt * 22 * h.Q()) h.dust(p.x + (Math.random() - 0.5) * 0.9, p.y + (Math.random() - 0.5) * 0.9, (Math.random() - 0.5) * 1.8, (Math.random() - 0.5) * 1.8, 0.8 + Math.random() * 0.5, 0.45 + Math.random() * 0.4, dk);
        if (Math.random() < dt * 3 * h.Q()) h.clods(p.x + (Math.random() - 0.5) * 0.6, p.y + (Math.random() - 0.5) * 0.6, jb.d === 0 ? 0 : 1, 2);
        if (b.tm >= T) {
          var it = {}, oreHit = false, take = Math.round(KD.ore * E.cap / jb.tl.length); jb.tl.forEach(function (t9) { var it9 = h.digTile(q, t9.i, t9.j, jb.d + 1, take); if (it9._keep) { oreHit = true; delete it9._keep; } for (var k9 in it9) { if (h.NAMES[k9] && !/^(tierra|arena|piedra|oscura|pizarra|granito|basalto|obsidiana)$/.test(k9)) oreHit = true; it[k9] = (it[k9] || 0) + it9[k9]; } });
          if (b.carry && b.carry.dig) { for (var ki in it) b.carry.it[ki] = (b.carry.it[ki] || 0) + it[ki]; b.carry.n += jb.tl.length; b.carry.vis = domOf(b.carry.it); b.carry.sz = Math.min(1.05, 0.7 + 0.15 * (b.carry.n - 1)); }
          else b.carry = { it: it, vis: domOf(it), sz: jb.tl.length > 1 ? 1.05 : 0.7, n: jb.tl.length, dig: true };
          if (oreHit) b.carry.ore = true;
          b.claw = time; b.ph = 'subir'; b.job = null;
          for (var n = 0; n < 8 * h.Q() + 3; n++) h.dust(p.x + (Math.random() - 0.5), p.y + (Math.random() - 0.5), (Math.random() - 0.5) * 2.4, (Math.random() - 0.5) * 2.4, 1.2, 0.8, dk);
        }
      } else if (b.ph === 'agarrar') {
        var T2 = KD.grab / sDr, o = jb.o; b.tm += dt; b.shake = Math.sin(time * 30) * 0.03 * Math.min(1, b.tm);
        if (Math.random() < dt * 10 * h.Q()) { if (o.tree) h.leaves(o.x, o.y); else h.dust(o.x + (Math.random() - 0.5) * 0.6, o.y + (Math.random() - 0.5) * 0.6, (Math.random() - 0.5), (Math.random() - 0.5), 0.8, 0.5, 1); }
        if (b.tm >= T2) { var it2 = h.takeObj(o); b.carry = { it: it2, vis: o.tree ? 'tronco' : o.bush ? 'hojas' : 'roca', sz: o.tree ? 1.0 : 0.75 }; b.claw = time; b.shake = 0; b.ph = 'subir'; b.job = null; objC[b.id] = null; }
      } else if (b.ph === 'subir') {
        if (E.lo && b.carry && b.carry.dig && !b.carry.ore && b.carry.n < loadN(b) && b.z < -0.3 && !b.lowT) { b.lowT = 1; var jl = pickJob(b, g); if (jl && jl.t === 'dig' && b.carry.n + jl.tl.length <= loadN(b) && hopRoomN(b, b.carry.n + jl.tl.length) && Math.abs(-jl.d - b.z) < 1.2 && Math.abs(jl.a - b.u) + Math.abs(jl.c - b.v) < 4.5) { b.lowT = 0; b.job = jl; b.low = true; b.ph = 'ir'; return; } }
        if (moveZ(zT)) { b.lowT = 0;
          if (b.carry && b.carry.dig && !b.carry.ore && b.carry.n < loadN(b)) { var jn = pickJob(b, g); if (jn && jn.t === 'dig' && b.carry.n + jn.tl.length <= loadN(b) && hopRoomN(b, b.carry.n + jn.tl.length)) { b.job = jn; b.ph = 'ir'; return; } }
          b.ph = b.carry ? 'tolva' : 'idle';
        }
      } else if (b.ph === 'tolva') {
        if (b.z < zT - 0.05) { moveZ(zT); return; }
        if (moveUV(g.hu, g.hv)) b.ph = 'soltar';
      } else if (b.ph === 'soltar') {
        if (!moveZ(0.55)) return;
        if (!b.carry) { b.ph = 'subir'; return; }
        if (!hopRoom(b, b.carry.it)) {
          // la carga es más grande que lo que queda en la tolva (pasa con cuatro taladros y balde grande): vuelca lo que cabe y espera con el resto
          var cap9 = KD.cap, moved = 0; assignPorts(b, b.carry.it, g);
          for (var k8 in b.carry.it) { var put8 = Math.min(b.carry.it[k8], Math.max(0, cap9 - (b.hop[k8] || 0))); if (put8 > 0) { b.hop[k8] = (b.hop[k8] || 0) + put8; b.carry.it[k8] -= put8; moved += put8; if (!b.carry.it[k8]) delete b.carry.it[k8]; } }
          if (moved) { b.claw = time; b.hj = time; b.ph2 = ''; if (!Object.keys(b.carry.it).length) { b.carry = null; b.ph = 'subir'; h.save(); } return; }
          b.ph2 = 'llena'; if (!b.fullN && b.fullT === undefined) b.fullT = time; if (!b.fullN && time - b.fullT > 20) { b.fullN = 1; h.toast('La tolva de tu ' + KD.n.toLowerCase() + ' está llena: pon una cinta en cada boca o vacíala con el dron.'); } return; }
        b.fullN = 0; b.fullT = undefined;
        var hp = g.W2(g.hu, g.hv); fx.push({ t: 0, x: hp.x, y: hp.y - 0.55 * 0.42, k: b.carry.vis, sz: b.carry.sz, b: b });
        assignPorts(b, b.carry.it, g); for (var k2 in b.carry.it) b.hop[k2] = (b.hop[k2] || 0) + b.carry.it[k2];
        b.carry = null; b.claw = time; b.hj = time; b.ph = 'subir'; h.save();
      }
    }
    // la tolva saca lo suyo por cada boca, hacia la cinta (o el núcleo) que tenga al frente
    function hopperOut(b, g, dt) {
      b.ot = (b.ot || 0) + dt; if (b.ot < 0.3) return; b.ot = 0;
      var P = ports(g), cn = portConn(b, g);
      // lo que espera sin una boca con cinta pasa a una boca con cinta que esté libre (así un material sin cinta no traba la tolva)
      for (var k0 in b.hop) { if (!(b.hop[k0] > 0)) continue; var ix = b.pm.indexOf(k0); if (ix >= 0 && cn[ix]) continue;
        for (var j0 = 0; j0 < P.length; j0++) if (cn[j0] && (!b.pm[j0] || !(b.hop[b.pm[j0]] > 0))) { if (ix >= 0) b.pm[ix] = ''; b.pm[j0] = k0; break; } }
      for (var i = 0; i < P.length; i++) {
        var k = b.pm[i]; if (!k) continue; if (!(b.hop[k] > 0)) continue;
        var t = g.T(P[i].a, P[i].c);
        if (h.accept(t[0], t[1], k, P[i].d)) { b.hop[k]--; if (!b.hop[k]) delete b.hop[k]; b.pf = b.pf || {}; b.pf[i] = time; }
      }
    }

    // ---- dibujar ----
    function inView(x, y, ctx, m) { return Math.abs(x - ctx.cam.x) < ctx.hw + (m || 2) && Math.abs(y - ctx.cam.y) < ctx.hh + (m || 2); }
    var LIFT = 0.75;
    function scr(p, z) { return { x: p.x, y: p.y - (z > 0 ? z * LIFT : 0) }; }
    function zs(z) { return z > 0 ? 1 + 0.07 * z : Math.max(0.62, 1 - 0.07 * -z); }
    function zsh(z) { return z >= 0 ? 1 : Math.max(0.55, 1 - 0.13 * -z); }
    // grúa básica mejorada con cobre: cada mejora pasa sus piezas a cobre, y con todo al máximo queda entera de cobre
    function copperPart(b, n) {
      if (b.k !== 'b' || !b.up) return false; var u = b.up, tot = (u.v || 0) + (u.c || 0) + (u.t || 0), p = n.replace(/\d+$/, '');
      if (p === 'Carro') return u.v >= 1; if (p === 'Cabezal') return u.v >= 2;
      if (p === 'Garra') return u.c >= 1; if (p === 'Tolva' || p === 'Boca') return u.c >= 2;
      if (p === 'Corte') return u.t >= 1; if (p === 'Cabeza') return u.t >= 2;
      if (p === 'Viga') return tot >= 4; if (p === 'Riel' || p === 'Tope' || p === 'Esquina') return tot >= 6;
      return false;
    }
    function sprite(AM, b, n) { return (copperPart(b, n) && AM['c' + n]) || AM[(K(b).art) + n]; }
    function drawCrane(b, AM, ctx, ghost) {
      var UA0 = b.k === 'a' && !ghost ? up(b) : null, UM = b.k === 'm' && !ghost ? up(b) : UA0 ? { g: 0, r: UA0.r, z: UA0.z, d: 0, c: UA0.c, w: 0, s: UA0.s, h: UA0.h, b: UA0.b } : { g: 0, r: 0, z: 0, d: 0, c: 0, w: 0 }, PL = function (n) { return b.k === 'a' ? AM.upPlM : n >= 2 ? AM.upPlM : AM.upPlH; };
      var PT = function (n) { return b.k === 'a' ? (n >= 2 ? [0.6, 0.7, 0.88] : [0.97, 1.02, 1.1]) : [1, 1, 1]; }; /* titanio: nivel 1 claro, nivel 2 reforzado (más oscuro) */
      var g = G(b); if (!g) return; var q = g.q, lo = h.low, hi = h.high, KD = K(b), HB = KD.HB, art = KD.art;
      var mid = g.W2(g.L / 2, g.W / 2); if (!inView(mid.x, mid.y, ctx, Math.max(g.L, g.W) / 2 + 4)) return;
      var GC = ghost ? (ghost.bad ? [1, 0.35, 0.3] : [0.35, 0.75, 1]) : null, aA = g.angA, aC = aA + Math.PI / 2, night = h.sun() < 0.35;
      function Q(lay, p, w, hh, ang, sp, r, gg, bb, a, k, built) { if (!sp) return; if (!built) quad(lay, p.x, p.y, w, hh, ang, sp, GC ? GC[0] : 0.35, GC ? GC[1] : 0.75, GC ? GC[2] : 1, GC ? 0.55 : 0.5, 4); else quad(lay, p.x, p.y, w, hh, ang, sp, r, gg, bb, a, k); }
      var rn = ghost ? 0 : b.rn;
      // rieles y topes
      for (var r = 0; r < g.nr; r++) {
        var a = b.he ? g.L + 1 - r : r - 2, ok = r < rn;
        g.sides.forEach(function (c) { for (var t9 = 0; t9 < g.th; t9++) { var p = g.W2(a + 0.5, c + 0.5 + (t9 - (g.th - 1) / 2)); Q(lo, p, 1.02, 1.0, aA + Math.PI / 2, sprite(AM, b, 'Riel'), 1, 1, 1, 1, 0, ok); } });
      }
      // marco cerrado: los rieles siguen hasta una viga en cada extremo y se unen en las esquinas
      var frOK = rn >= g.nr, aLo = g.aMin - 0.5, aHi = g.aMax + 1.5, aHop = b.he ? aHi : aLo;
      g.sides.forEach(function (c) { [[g.aMin - 0.25], [g.aMax + 1.25]].forEach(function (e) { for (var t9 = 0; t9 < g.th; t9++) { var p = g.W2(e[0], c + 0.5 + (t9 - (g.th - 1) / 2)); Q(lo, p, 1.02, 0.52, aA + Math.PI / 2, sprite(AM, b, 'Riel'), 1, 1, 1, 1, 0, frOK); } }); });
      // del lado de la tolva no hay viga (las bocas tienen que quedar libres para las cintas): ahí los rieles terminan en un tope
      g.sides.forEach(function (c) { var p = g.W2(b.he ? g.aMax + 1.38 : g.aMin - 0.38, c + 0.5); Q(lo, p, 0.8 * g.th, 0.8 * g.th, aA + (b.he ? -Math.PI / 2 : Math.PI / 2), sprite(AM, b, 'Tope'), 1, 1, 1, 1, 0, frOK); });
      [b.he ? aLo : aHi].forEach(function (aE) { var aE2 = aE + (b.he ? -(g.th - 1) / 2 : (g.th - 1) / 2); for (var t8 = 0; t8 < g.th; t8++) for (var c = g.th > 1 ? -1 : 0; c < (g.th > 1 ? g.W + 1 : g.W); c++) { var p = g.W2(aE + (b.he ? -t8 : t8), c + 0.5); Q(lo, p, 1.02, 1.0, aA + Math.PI, sprite(AM, b, 'Riel'), 1, 1, 1, 1, 0, frOK); }
        g.sides.forEach(function (c) { var p = g.W2(aE2, c + 0.5); Q(lo, p, g.th > 1 ? 2.1 : 0.9, g.th > 1 ? 2.1 : 0.9, aA, sprite(AM, b, 'Esquina'), 1, 1, 1, 1, 0, frOK); }); });
      // tolva y sus bocas (con el material que sale por cada una)
      var hp = g.W2(g.hu, g.hv), hb = !ghost && b.tp >= 1, jit = hb && time - (b.hj || -9) < 0.7 ? Math.sin(time * 60) * 0.02 : 0, hpAng = b.he ? aA - Math.PI / 2 : aA + Math.PI / 2;
      if (hb) quad(lo, hp.x + 0.2, hp.y + 0.28, 3.3, 2.3, hpAng + Math.PI / 2, AM.sombra, 0, 0, 0, 0.35, 0);
      // la tolva mira con su borde de franjas hacia la cantera
      Q(lo, { x: hp.x + jit, y: hp.y }, 3.0, 2.0, b.ax ? (b.he ? -Math.PI / 2 : Math.PI / 2) : (b.he ? 0 : Math.PI), sprite(AM, b, 'Tolva'), 1, 1, 1, 1, 0, hb);
      if (hb || ghost) ports(g).forEach(function (P, i) {
        var dv = DIRV[P.d], t = g.T(P.a, P.c), px = t[0] + 0.5 - dv[0] * 0.62, py = t[1] + 0.5 - dv[1] * 0.62, k = b.pm && b.pm[i];
        if (!ghost && !k) return;
        var ang = Math.atan2(dv[1], dv[0]); Q(lo, { x: px, y: py }, 0.55, 0.55, ang, sprite(AM, b, 'Boca'), 1, 1, 1, 1, 0, hb);
        if (k && hb) { var fl = b.pf && time - (b.pf[i] || -9) < 0.25 ? 1 : 0.55, ic = h.ITEMC[k] || [1, 1, 1]; h.itemQ(lo, AM, k, px + dv[0] * 0.05, py + dv[1] * 0.05, 0.3, 0); quad(hi, px - dv[0] * 0.18, py - dv[1] * 0.18, 0.3, 0.3, 0, AM.brillo, ic[0], ic[1], ic[2], 0.25 * fl + (night ? 0.2 : 0), 1); }
      });
      // en alto: el puente con sus patas, el carro y la cabeza colgando
      var VB = !ghost && b._vis ? b._vis : b, bridgeOK = !ghost && b.bp >= 1, u = ghost ? g.hu : VB.u, v = ghost ? g.hv : VB.v, z = ghost ? HB - 0.45 : VB.z;
      var sx = 0.28 * HB, sy = 0.38 * HB;
      if (bridgeOK) { var bs = g.W2(u, g.W / 2); quad(lo, bs.x + sx, bs.y + sy, g.W + 2 * g.th, 0.9 * g.th, aC, AM.gBlanco, 0, 0, 0, 0.2, 0); }
      // cabeza (antes que el puente: cuando está arriba queda tapada)
      var headOK = !ghost && b.hp >= 1;
      if (headOK) {
        var grp = b.job && b.job.tl && b.job.tl.length > 1 ? 1.7 : 1, v0h = v;
        (UM.h ? [-1, 1] : [0]).forEach(function (hoV) { var v = v0h + hoV; /* segundo cabezal: dos taladros lado a lado, cada uno con su cuerda */
        var hpos = g.W2(u + (b.shake || 0), v), hs = scr(hpos, z), sc = zs(z), sh = zsh(z), tp = scr(g.W2(u, v), HB);
        if (z < HB - 0.5) seg(lo, tp.x, tp.y + 0.08, hs.x, hs.y, art === 'w' ? 0.07 : 0.06, null, art === 'w' ? 0.78 * sh : 0.2, art === 'w' ? 0.68 * sh : 0.21, art === 'w' ? 0.45 * sh : 0.23, 1, 3);
        if (z > 0.05) quad(lo, hpos.x + 0.12 * z, hpos.y + 0.18 * z, 0.8 * sc, 0.8 * sc, 0, AM.sombra, 0, 0, 0, 0.3, 0);
        var drilling = b.ph === 'cavar' && !b._vis, open = (b.ph === 'bajar' || b.ph === 'agarrar') && !b.carry || (b.ph === 'soltar' && Math.abs(b.z - 0.55) < 0.05) || time - (b.claw || -9) < 0.35;
        if (b.k === 'a' && AM.tBroca && AM.tMotor) { /* V0.7.29.6: un solo taladro grande que cubre las 2 x 2 casillas */
          var bsz = 1.615 * (1 + 0.07 * (UM.c || 0)) * sc; if (UM.c && AM.upAro) { var kt = PT(UM.c); quad(lo, hs.x, hs.y, bsz * 1.1, bsz * 1.1, 0.4, AM.upAro, kt[0] * sh, kt[1] * sh, kt[2] * sh, 1, 0); } /* cuchara grande: broca más ancha con un aro colector de titanio alrededor */
          if (drilling) b.rest = b.spin || 0; quad(lo, hs.x, hs.y, bsz, bsz, drilling ? (b.spin || 0) : (b.rest || 0), AM.tBroca, sh, sh, sh, 1, 0);
          if (b.carry && !drilling) drawCarry(AM, b.carry, hs.x, hs.y + 0.04 * sc, sc * 1.1, sh);
          quad(lo, hs.x, hs.y, 1.02 * sc, 1.02 * sc, aC, AM.tMotor, sh, sh, sh, 1, 0);
          if (drilling) quad(hi, hs.x, hs.y, 1.6 * sc, 1.6 * sc, 0, AM.brillo, 1, 0.8, 0.5, 0.07, 1);
          return; }
        if (drilling) { if (grp > 1) [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]].forEach(function (o9, i9) { quad(lo, hs.x + o9[0] * sc, hs.y + o9[1] * sc, 0.8 * sc, 0.8 * sc, (b.spin || 0) * (i9 % 2 ? -1 : 1), sprite(AM, b, 'Corte'), sh * (UM.d ? 0.75 : 1), sh * (UM.d ? 0.85 : 1), sh * (UM.d ? 1.1 : 1), 1, 0); }); else quad(lo, hs.x, hs.y, 0.95 * sc, 0.95 * sc, b.spin || 0, sprite(AM, b, 'Corte'), sh * (UM.d ? 0.75 : 1), sh * (UM.d ? 0.85 : 1), sh * (UM.d ? 1.1 : 1), 1, 0); quad(lo, hs.x, hs.y, 1.25 * grp * sc, 1.25 * grp * sc, time * 3, AM.grieta, 0.15, 0.12, 0.1, 0.55 * Math.min(1, b.tm / Math.max(0.3, KD.drill / Math.max(0.1, sat(b) * eff(b).dr))), 0); }
        if (b.carry) drawCarry(AM, b.carry, hs.x, hs.y + 0.04 * sc, sc * 0.95, sh);
        var bk2 = art === 'w' ? 0.8 * (1 + 0.06 * (up(b).c || 0)) : 0.9;
        if (UM.c) bk2 *= 1 + 0.15 * UM.c;
        if (!drilling) quad(lo, hs.x, hs.y, bk2 * sc, bk2 * sc, art === 'w' ? aC : 0.4, sprite(AM, b, 'Garra' + (open ? 1 : 0)), sh, sh, sh, 1, 0);
        if (b.carry && art === 'w') drawCarry(AM, b.carry, hs.x, hs.y, sc * 0.6, sh);
        quad(lo, hs.x, hs.y, (art === 'w' ? 0.72 : 0.6) * sc * (UM.g ? 1.35 : 1), (art === 'w' ? 0.72 : 0.6) * sc * (UM.g ? 1.35 : 1), art === 'w' ? aC : 0, sprite(AM, b, 'Cabeza'), sh, sh, sh, 1, 0);
        if (UM.d && AM.upPlM) quad(lo, hs.x, hs.y, 0.34 * sc, 0.34 * sc, 0.785, AM.upPlM, sh * 0.85, sh * 0.92, sh * 1.05, 1, 0); // taladro endurecido: tapa de metal azulado
        if (UM.c && AM.upAro) { var ac = b.k === 'a' ? PT(UM.c)[1] : UM.c >= 2 ? 1 : 0.68; quad(lo, hs.x, hs.y, (1.0 + 0.12 * UM.c) * sc * (UM.g ? 1.3 : 1), (1.0 + 0.12 * UM.c) * sc * (UM.g ? 1.3 : 1), 0.4, AM.upAro, ac * sh, (ac + 0.01) * sh, (ac + 0.04) * sh, 1, 0); } // balde grande: aro de placas
        if (b.carry && art !== 'w' && b.carry.vis === 'tronco') drawCarry(AM, b.carry, hs.x, hs.y, sc, sh);
        if (drilling && (b.k !== 'b' || night)) quad(hi, hs.x, hs.y, 1.6 * sc, 1.6 * sc, 0, AM.brillo, 1, 0.8, 0.5, 0.18, 1);
        });
      } else if (ghost || b.bp >= 1) { var hh0 = scr(g.W2(u, v), z); Q(lo, hh0, 0.55, 0.55, 0, sprite(AM, b, 'Cabeza'), 1, 1, 1, 1, 0, false); }
      // patas del pórtico: de cada cabezal (en el suelo) al extremo del puente (en alto)
      var legC = art === 'w' ? [0.55, 0.38, 0.2] : [0.85, 0.62, 0.14];
      g.sides.forEach(function (c) {
        var base = g.W2(u, c + 0.5), top = scr(g.W2(u, c + 0.5), HB);
        if (bridgeOK) {
          [-0.32, 0.32].forEach(function (o) { var b0 = g.W2(u + o, c + 0.5); seg(lo, b0.x, b0.y, top.x, top.y + 0.05, 0.16, null, legC[0] * 0.6, legC[1] * 0.6, legC[2] * 0.6, 1, 3); seg(lo, b0.x, b0.y, top.x, top.y, 0.11, null, legC[0], legC[1], legC[2], 1, 3); });
          if (art === 'w') seg(lo, g.W2(u - 0.32, c + 0.5).x, g.W2(u - 0.32, c + 0.5).y - 0.12, g.W2(u + 0.32, c + 0.5).x, g.W2(u + 0.32, c + 0.5).y - 0.12, 0.05, null, 0.78, 0.68, 0.45, 1, 3);
        }
        Q(lo, base, 0.95 * g.th, 0.95 * g.th, aA + Math.PI / 2, sprite(AM, b, 'Cabezal'), 1, 1, 1, 1, 0, bridgeOK);
        if (UM.r && bridgeOK && PL(UM.r)) Q(lo, base, 0.6 * g.th, 0.5 * g.th, aA + Math.PI / 2, PL(UM.r), PT(UM.r)[0], PT(UM.r)[1], PT(UM.r)[2], 1, 0, true);
      });
      // el puente: un tramo por casilla de rueda a rueda
      var nseg = g.W + 2 * g.th, built2 = ghost ? 0 : Math.floor(nseg * Math.min(1, b.bp)), mv = !ghost && (Math.abs(b.vu || 0) > 0.05);
      for (var s = 0; s < nseg; s++) { var p2 = scr(g.W2(u, s - g.th + 0.5), HB); Q(lo, p2, 1.02 * zs(HB), g.th > 1 ? 1.5 : 1.0, aC, sprite(AM, b, 'Viga'), 1, 1, 1, 1, 0, s < built2); if (UM.r && s < built2 && PL(UM.r)) Q(lo, p2, 0.9 * zs(HB), (g.th > 1 ? 1.5 : 1.0) * 0.62, aC, PL(UM.r), PT(UM.r)[0], PT(UM.r)[1], PT(UM.r)[2], 1, 0, true); } // riel reforzado: placas sobre el puente
      // carro con su tambor que gira cuando sube o baja la cabeza
      var cp = scr(g.W2(u, v), HB), fr = ((b.drum || 0) | 0) % 3;
      Q(lo, cp, 1.05 * zs(HB) * (g.th > 1 ? 1.6 : 1), 1.05 * zs(HB) * (g.th > 1 ? 1.6 : 1), aC, sprite(AM, b, 'Carro' + fr), 1, 1, 1, 1, 0, headOK);
      if (UM.z && headOK && AM.upTam) { var zc = UM.z >= 2 ? 1 : 0.62; if (b.k === 'a') zc = PT(UM.z)[1]; var zsz = 0.92 * zs(HB) * (g.th > 1 ? 1.6 : 1); Q(lo, cp, zsz, zsz, aC, AM.upTam, zc, zc + 0.01, zc + 0.04, 1, 0, true); } // malacate: tambor con carcasa de placas
      if (UM.s && headOK) { var szc = 1.05 * zs(HB) * (g.th > 1 ? 1.6 : 1), sp0 = { x: cp.x + 0.42 * szc, y: cp.y - 0.42 * szc }, sw0 = time * 2.6; quad(lo, sp0.x, sp0.y, 0.66, 0.66, 0, null, 0.1, 0.11, 0.13, 1, 3); quad(lo, sp0.x, sp0.y, 0.54, 0.54, 0, null, 0.1, 0.26, 0.15, 1, 3); quad(lo, sp0.x, sp0.y, 0.3, 0.3, 0, null, 0.14, 0.36, 0.22, 1, 3); quad(lo, sp0.x, sp0.y - 0.36, 0.5, 0.08, 0, null, 0.55, 0.6, 0.66, 1, 3); seg(lo, sp0.x, sp0.y, sp0.x + Math.cos(sw0) * 0.25, sp0.y + Math.sin(sw0) * 0.25, 0.05, null, 0.55, 1, 0.65, 0.95, 3); if (b.sens && Math.sin(time * 8) > 0) quad(hi, sp0.x, sp0.y, 0.8, 0.8, 0, AM.brillo, 0.4, 1, 0.5, 0.55, 1); } /* sensor de vetas: pantalla verde con barrido; parpadea cuando encontró mena */
      if (UM.b && headOK) { var szb = 1.05 * zs(HB) * (g.th > 1 ? 1.6 : 1), bp0 = { x: cp.x - 0.42 * szb, y: cp.y + 0.42 * szb }; quad(lo, bp0.x, bp0.y, 0.52, 0.52, 0, null, 0.08, 0.09, 0.1, 1, 3); quad(lo, bp0.x, bp0.y, 0.38, 0.38, 0, null, 0.12, 0.3, 0.18, 1, 3); quad(lo, bp0.x, bp0.y, 0.2, 0.2, 0, null, 0.06, 0.07, 0.08, 1, 3); quad(lo, bp0.x + 0.12, bp0.y - 0.12, 0.09, 0.09, 0, null, b.low ? 0.4 : 0.15, b.low ? 0.8 : 0.35, 1, 1, 3); if (b.low) quad(hi, bp0.x, bp0.y, 0.4, 0.4, 0, AM.brillo, 0.3, 0.6, 1, 0.5, 1); } /* taladro abajo: caja con procesador y luz azul */
      if (UM.w && headOK && AM.upPeso) { var wp = scr(g.W2(u, v + (v < g.W / 2 ? 1.1 : -1.1)), HB); Q(lo, wp, 0.8 * zs(HB), 0.8 * zs(HB), aC, AM.upPeso, 1, 1, 1, 1, 0, true); } // contrapeso: bloque al lado del carro
      // balizas que giran mientras el puente se mueve; luz de trabajo de noche
      if (bridgeOK && (mv || night)) g.sides.forEach(function (c) { var bp = g.W2(u, c + 0.5), bl = 0.5 + 0.5 * Math.sin(time * 9); quad(hi, bp.x, bp.y + 0.2, 0.7, 0.7, 0, AM.brillo, 1, 0.65, 0.2, (mv ? 0.5 * bl : 0.15), 1); });
      if (headOK && night) quad(hi, cp.x, cp.y, 2.2, 2.2, 0, AM.brillo, 1, 0.92, 0.75, 0.16, 1);
      if (!ghost && b.upT && time - b.upT < 1.6) { var ua = 1 - (time - b.upT) / 1.6, up2 = scr(g.W2(u, v), HB); quad(hi, up2.x, up2.y, 2.5 * (1.4 - ua), 2.5 * (1.4 - ua), 0, null, 1, 0.85, 0.4, ua, 5); quad(hi, up2.x, up2.y, 2.2, 2.2, 0, AM.brillo, 1, 0.8, 0.4, 0.4 * ua, 1); }
      if (!ghost && b.vac && time - b.vac < 0.8) { var dp = h.pos(); seg(hi, dp.x, dp.y, hp.x, hp.y, 0.5 * (1 - (time - b.vac) / 0.8) + 0.1, null, 0.35, 0.75, 1, 0.5, 2); }
      if (!ghost && sel === b) { var t0 = g.T(g.aMin - 1, g.cL), t1 = g.T(g.aMax + 1, g.cR); h.outlineR({ x0: Math.min(t0[0], t1[0]), y0: Math.min(t0[1], t1[1]), w: Math.abs(t1[0] - t0[0]) + 1, h: Math.abs(t1[1] - t0[1]) + 1 }, null); }
    }
    function drawCarry(AM, c, x, y, s, sh) {
      if (c.vis === 'tronco') { quad(h.low, x, y, 1.1 * s, 0.45 * s, 0.7, AM.tronco, sh, sh, sh, 1, 0); return; }
      if (c.vis === 'hojas') { h.itemQ(h.low, AM, 'hojas', x, y, 0.7 * s, 0.3); return; }
      var ic = c.vis === 'roca' ? [0.62, 0.62, 0.64] : (h.ITEMC[c.vis] || [0.5, 0.4, 0.3]), m = c.vis === 'tierra' ? 1.25 : 1.35;
      quad(h.low, x, y, c.sz * s, c.sz * s, (x * 7 + y * 3) % 6.28, AM.gTerron, Math.min(1, ic[0] * m) * sh, Math.min(1, ic[1] * m) * sh, Math.min(1, ic[2] * m) * sh, 1, 0);
    }
    function drawFx(AM) {
      for (var i = fx.length - 1; i >= 0; i--) {
        var f = fx[i]; f.t += 0.016; var e = Math.min(1, f.t / 0.45);
        if (f.t > 0.45) { for (var n = 0; n < 6 * h.Q() + 2; n++) h.dust(f.x + (Math.random() - 0.5) * 1.4, f.y + 0.2 + (Math.random() - 0.5) * 0.8, (Math.random() - 0.5) * 1.6, (Math.random() - 0.5) * 1.2, 0.9, 0.7, f.k === 'piedra' || f.k === 'oscura' || f.k === 'roca' ? 0 : 1); fx.splice(i, 1); continue; }
        drawCarry(AM, { vis: f.k, sz: f.sz }, f.x, f.y + e * 0.25, 1 - e * 0.45, 1 - e * 0.5);
      }
    }
    function drawPreview(AM, ctx) {
      if (pa && !pr) { quad(h.low, pa[0] + 0.5, pa[1] + 0.5, 1, 1, 0, null, 0.35, 0.75, 1, 0.45 + 0.2 * Math.sin(time * 5), 5); return; }
      if (pr) {
        var lay = layoutFor(pr, pk, pr.he), b = { k: pk, ax: lay.b.ax, he: lay.b.he, rn: 0, pm: [] }, bad = !!pr.why, col = bad ? [1, 0.32, 0.3] : [0.35, 0.75, 1];
        quad(h.low, pr.x0 + pr.w / 2, pr.y0 + pr.h / 2, pr.w, pr.h, 0, AM.gBlanco, col[0], col[1], col[2], 0.16, 0);
        h.outlineR({ x0: pr.x0, y0: pr.y0, w: pr.w, h: pr.h }, col);
        var fakeQ = { id: '_', x0: pr.x0, y0: pr.y0, w: pr.w, h: pr.h }; b.q = '_'; previewQ = fakeQ;
        drawCrane(b, AM, ctx, { bad: bad }); previewQ = null;
      }
      if (ext) {
        var g = G(ext.b), col2 = ext.why ? [1, 0.32, 0.3] : [0.35, 0.75, 1];
        for (var s = 1; s <= (ext.n || 0); s++) { var a = ext.b.he ? -s : g.L - 1 + s; for (var c = g.cL; c <= g.cR; c++) { var t = g.T(a, c); quad(h.low, t[0] + 0.5, t[1] + 0.5, 1, 1, 0, AM.gBlanco, col2[0], col2[1], col2[2], c < 0 || c >= g.W ? 0.45 : 0.18, 0); } }
      }
    }
    var previewQ = null, qOf0 = qOf;
    qOf = function (b) { if (previewQ && b.q === '_') return previewQ; return qOf0(b); };

    // ---- tarjetas ----
    function stateTxt(b, g) {
      if (!built(b)) { var nb = nextBuild(b, g); return 'Armándose: ' + (nb.k === 'r' ? 'rieles ' + b.rn + ' de ' + g.nr : nb.k === 'bp' ? 'el puente ' + Math.round(b.bp * 100) + '%' : nb.k === 'hp' ? 'el carro y la cabeza' : 'la tolva ' + Math.round(b.tp * 100) + '%') + '. Acerca el dron.'; }
      if (b.k !== 'b' && !b.on) return 'Sin energía: pon un nodo a 7 casillas de la tolva, conectado a una central.';
      if (b.ph2 === 'llena') { var cnn = portConn(b, g), miss = []; for (var km in b.hop) { var ixm = b.pm.indexOf(km); if (ixm < 0 || !cnn[ixm]) miss.push(h.NAMES[km].toLowerCase()); } return 'La tolva está llena: ' + (miss.length ? 'falta una cinta para ' + miss.join(', ') + '.' : 'las cintas no alcanzan a sacar todo (revisa que lleven a algún lado).'); }
      if (b.ph2 === 'permiso') return 'Terminó la ' + h.capa(g.q.ok || 1) + ': espera tu permiso para bajar.';
      if (b.ph2 === 'fin') return 'Terminó: cavó hasta la ' + h.capa(K(b).layers) + ' (lo más hondo que llega su cable).';
      if (b.job && b.job.t === 'obj') return 'Quitando ' + (b.job.o.tree ? 'un árbol' : b.job.o.bush ? 'un arbusto' : 'una roca') + ' antes de cavar.';
      if (b.ph === 'cavar' || (b.job && b.job.t === 'dig')) return 'Cavando la ' + h.capa((b.job ? b.job.d : 0) + 1) + '.';
      if (b.ph === 'tolva' || b.ph === 'soltar') return 'Llevando lo cavado a la tolva.';
      return 'Trabajando.';
    }
    function hopTxt(b, g) {
      var P = ports(g), names = ['frente (centro)', 'frente (izquierda)', 'frente (derecha)', 'costado 1', 'costado 2', 'costado 3', 'costado 4'], o = [];
      b.pm.forEach(function (k, i) { if (k) o.push(h.NAMES[k] + ' ' + Math.floor(b.hop[k] || 0) + '/' + K(b).cap); });
      var loose = []; for (var k in b.hop) if (b.pm.indexOf(k) < 0) loose.push(h.NAMES[k] + ' ' + b.hop[k]);
      return (o.length ? 'Tolva: ' + o.join(' · ') : 'Tolva vacía') + (loose.length ? ' · sin boca: ' + loose.join(', ') : '');
    }
    function upTxt(b) {
      var u = up(b), E = eff(b);
      if (b.k === 'b') return 'Mejoras: moverse ' + u.v + '/2 · capacidad ' + u.c + '/2 · taladro ' + u.t + '/2 (lleva ' + E.cap + (E.cap === 1 ? ' casilla' : ' casillas') + ' por viaje).';
      if (b.k === 'm') { var on = []; for (var r9 in UPG) if (u[r9]) on.push(UPGN[r9].toLowerCase() + (UPG[r9].length > 1 ? ' ' + u[r9] + '/' + UPG[r9].length : '')); return on.length ? 'Mejoras: ' + on.join(' · ') + '.' : 'Sin mejoras.'; }
      if (b.k === 'a') { var on2 = []; for (var r7 in UPA) if (u[r7]) on2.push(UPAN[r7].toLowerCase() + (UPA[r7].length > 1 ? ' ' + u[r7] + '/' + UPA[r7].length : '')); return on2.length ? 'Mejoras: ' + on2.join(' · ') + '.' : 'Sin mejoras.'; }
      return 'Sin mejoras.';
    }
    // tarjeta de mejoras: el árbol de cada grúa
    function upCard(b) {
      var u = up(b), l = [upTxt(b)], B = [];
      function buy(cst, fn, nm) { return function () { if (!h.payable(cst)) { h.toast('La mejora cuesta ' + h.costTxt(cst) + '.'); return; } h.pay(cst); fn(); b.upT = time; h.save(); h.toast('Mejora lista: ' + nm + '. ' + upTxt(b)); }; }
      if (b.k === 'a') {
        l.push('Puedes tener todas. Se ven en la grúa: nivel 1 de titanio, nivel 2 de titanio reforzado.');
        ['s', 'c', 'h', 'z', 'r', 'b'].forEach(function (r) { var nmax = UPA[r].length, nv = u[r] || 0;
          l.push({ t: UPAN[r] + (nmax > 1 ? ' ' + nv + '/' + nmax : nv ? ' ✓' : ''), s: UPAD[r] + '.' + (nv < nmax ? ' Cuesta ' + h.costTxt(UPA[r][nv]) + '.' : '') });
          if (nv >= nmax) return; var cst = UPA[r][nv]; B.push([UPAN[r] + (nmax > 1 ? ' ' + (nv + 1) : ''), buy(cst, function () { u[r] = nv + 1; }, UPAN[r].toLowerCase() + (nmax > 1 ? ' ' + (nv + 1) : '')), !h.payable(cst)]); });
      }
      else if (b.k === 'b') {
        l.push('Puedes tener las tres ramas. Cada nivel: moverse +15%, capacidad +1 casilla por viaje, taladro rompe un 25% más rápido.');
        ['v', 'c', 't'].forEach(function (r) { if (u[r] >= 2) return; var cst = UPB[r][u[r]]; B.push([UPN[r] + ' ' + (u[r] + 1) + ' (' + h.costTxt(cst).toUpperCase() + ')', buy(cst, function () { u[r]++; }, UPN[r].toLowerCase() + ' ' + (u[r] + 1)), !h.payable(cst)]); });
      } else if (b.k === 'm') {
        l.push('Puedes tener todas. Cada una lleva placas de metal y se ve en la grúa: nivel 1 de hierro, nivel 2 de metal.');
        ['g', 'r', 'z', 'd', 'c', 'w'].forEach(function (r) { var nmax = UPG[r].length, nv = u[r] || 0; if (r === 'w' && !u.g) return;
          l.push({ t: UPGN[r] + (nmax > 1 ? ' ' + nv + '/' + nmax : nv ? ' ✓' : ''), s: UPGD[r] + '.' });
          if (nv >= nmax) return; var cst = UPG[r][nv]; B.push([UPGN[r] + (nmax > 1 ? ' ' + (nv + 1) : '') + ' (' + h.costTxt(cst).toUpperCase() + ')', buy(cst, function () { u[r] = nv + 1; }, UPGN[r].toLowerCase() + (nmax > 1 ? ' ' + (nv + 1) : '')), !h.payable(cst)]); });
        if (!u.g) l.push('CONTRAPESO aparece cuando tenga cuatro taladros.');
      }
      B.push(['VOLVER', function () { upM = null; }]);
      return { t: 'MEJORAS · ' + K(b).n.toUpperCase(), l: l, b: B };
    }
    var upM = null, rmAsk = null;
    function cardFor(b) {
      var g = G(b); if (!g) return null; var q = g.q, KD = K(b), l = [stateTxt(b, g), upTxt(b), hopTxt(b, g), 'Cada boca de la tolva con una cinta al frente (o el núcleo pegado) saca lo que hay.', 'Cantera de ' + g.W + ' x ' + g.L + ' · permiso hasta la ' + h.capa(q.ok || 1) + ' (llega hasta la ' + h.capa(KD.layers) + ')'];
      if (b.k !== 'b' && built(b) && b.net) l.push('Energía de su red: ' + Math.round(b.net.prod * 10) / 10 + ' / ' + Math.round(b.net.dem * 10) / 10);
      if (b.k === 'a' && built(b)) { var gz = h.greased ? h.greased(b.id) : 0, wz = h.waterBoost ? h.waterBoost(b) : 1; l.push(gz > 0 ? 'Con grasa de alta temperatura (' + Math.round(gz * 100) + '%): se mueve y baja la cuerda ' + Math.round(gz * 150) + '% más rápido y gasta ' + (K(b).pw * 1.5) + ' de energía en vez de ' + K(b).pw + '.' : wz > 1 ? 'Con agua: se mueve y baja la cuerda ' + Math.round((wz - 1) * 100) + '% más rápido. Con grasa de alta temperatura sería 150%.' : 'Une a su toma un tubo con grasa de alta temperatura (refinería de grasa): se mueve y baja la cuerda 150% más rápido, pero gasta un 50% más de energía.'); }
      if (upM === b) return upCard(b);
      if (rmAsk === b) return { t: '¿QUITAR LA GRÚA?', l: ['Se desarman los rieles, el puente, el carro y la tolva, y te devuelvo lo que costaron (también las mejoras y lo que haya en la tolva).', 'El hoyo queda cavado tal como está. Para seguir cavándolo, pon otra grúa que lo cubra entero.'], b: [['CONFIRMAR', function () { rmAsk = null; h.removeCrane(b); }, false, 'prim'], ['CANCELAR', function () { rmAsk = null; }]] };
      var B = [], w = h.waitsLayer(q);
      if (w) { B.push(['BAJAR A ' + h.LN((q.ok || 1) + 1).toUpperCase(), function () { h.allowNext(q); b.wl = null; }, false, 'prim']); l = h.nextLines(q).concat(l); }
      if (ext && ext.b === b) return { t: 'ALARGAR ' + KD.n.toUpperCase(), l: [ext.n ? (ext.why || 'Alargar ' + ext.n + ' casillas: ' + h.costTxt(rowCost(b.k, ext.n)) + '.') : 'Toca hasta dónde alargar, más allá del extremo sin tolva (hasta ' + KD.lMax + ' de largo).'], b: [['CONFIRMAR', extConfirm, !ext.n || !!ext.why, 'prim'], ['CANCELAR', function () { ext = null; }]], h: ext.why || '' };
      var hpP = g.W2(g.hu, g.hv), near = Math.hypot(hpP.x - h.pos().x, hpP.y - h.pos().y) <= h.BUILD_RANGE, any = Object.keys(b.hop).length > 0;
      B.push(['MEJORAS', function () { upM = b; }, !built(b), w ? '' : 'prim']);
      B.push(['VACIAR CON EL DRON', function () { if (!near) { h.toast('Acerca el dron a la tolva.'); return; } var parts = []; for (var k in b.hop) { var nk = h.coreRoom ? Math.min(b.hop[k], h.coreRoom(k)) : b.hop[k]; if (nk <= 0) continue; st().inv[k] = (st().inv[k] || 0) + nk; b.hop[k] -= nk; if (b.hop[k] <= 0) delete b.hop[k]; parts.push([k, nk]); } if (!parts.length) { h.toast('El núcleo está lleno de eso.'); return; } b.vac = time; h.save(); if (h.pickup) h.pickup(parts, 'nucleo'); }, !any]);
      B.push(['ALARGAR', function () { ext = { b: b, n: 0, why: '' }; }, g.L >= KD.lMax || !built(b)]);
      B.push(['QUITAR LA GRÚA', function () { rmAsk = b; }]);
      B.push(['CERRAR', function () { sel = null; }]);
      return { t: (w ? h.capa(q.ok || 1).toUpperCase() + ' LISTA' : KD.n.toUpperCase() + ' · ' + g.W + ' x ' + g.L), l: l, b: B, h: w ? 'La grúa terminó la ' + h.capa(q.ok || 1) + ' y espera tu permiso para cavar la siguiente.' : '' };
    }
    function card(tool) {
      var k = tool === 'gruaM' ? 'm' : tool === 'gruaA' ? 'a' : 'b', KD = KIND[k];
      if (sel && list().indexOf(sel) >= 0) return cardFor(sel);
      if (pr) {
        var lay = layoutFor(pr, k, pr.he), c = cost(k, lay.W, lay.L);
        return { t: KD.n.toUpperCase() + ' ' + lay.W + ' x ' + lay.L, l: [pr.why || 'Lugar válido. Cuesta ' + h.costTxt(c) + '.', 'La tolva va en el extremo marcado. Toca el otro extremo de la cantera para cambiarla de lado.', KD.d],
          b: [['CONFIRMAR', confirm, !!pr.why, 'prim'], ['TOLVA AL OTRO LADO', function () { pr.he = pr.he ? 0 : 1; pr.why = check(k, pr, pr.he); }], ['CANCELAR', function () { pa = pr = null; }]], h: pr.why || '' };
      }
      return { t: KD.n.toUpperCase(), l: [KD.d, 'Ancho de ' + KD.wMin + ' a ' + KD.wMax + ' casillas y hasta ' + KD.lMax + ' de largo. Quita sola los árboles y las rocas de adentro (despacio) antes de cavar.'], b: pa ? [['CANCELAR', function () { pa = pr = null; }]] : [], h: pa ? 'Ahora toca la esquina opuesta.' : 'Toca una esquina del área a cavar.' };
    }

    // ---- guardar ----
    function serialize() {
      return list().map(function (b) {
        var o = { id: b.id, q: b.q, k: b.k, ax: b.ax, he: b.he, rn: b.rn, bp: +(+b.bp).toFixed(2), hp: +(+b.hp).toFixed(2), tp: +(+b.tp).toFixed(2), u: +b.u.toFixed(2), v: +b.v.toFixed(2), z: +b.z.toFixed(2), pm: b.pm.join('|'), hop: b.hop };
        if (b.carry) { o.ca = b.carry.it; if (b.carry.dig) o.cn = b.carry.n; } if (b.wl) o.wl = b.wl; o.up = up(b); return o;
      });
    }
    function parse(arr, Q) {
      return (Array.isArray(arr) ? arr : []).slice(0, MAXN).filter(function (o) { return o && typeof o.q === 'string' && Q.some(function (q) { return q.id === o.q; }); }).map(function (o) {
        var hop = {}; if (o.hop && typeof o.hop === 'object') for (var k in o.hop) if (h.NAMES[k]) hop[k] = Math.max(0, Math.min(999, o.hop[k] | 0));
        var pm = String(o.pm || '').split('|').slice(0, 7).map(function (k) { return h.NAMES[k] ? k : ''; }); while (pm.length < 7) pm.push('');
        var b = { id: String(o.id || o.q).slice(0, 12), q: o.q, k: o.k === 'm' || o.k === 'a' ? o.k : 'b', ax: o.ax ? 1 : 0, he: o.he ? 1 : 0, rn: Math.max(0, o.rn | 0), bp: Math.min(1, Math.max(0, +o.bp || 0)), hp: Math.min(1, Math.max(0, +o.hp || 0)), tp: Math.min(1, Math.max(0, +o.tp || 0)), u: +o.u || 0, v: +o.v || 0, z: +o.z || 1, pm: pm, hop: hop, ph: 'idle', wl: o.wl || null };
        var u0 = o.up && typeof o.up === 'object' ? o.up : null, olv = Math.min(3, Math.max(1, o.lv | 0 || 1));
        // mejoras: las de antes (nivel 2 y 3) pasan al árbol nuevo sin perder lo pagado
        if (b.k === 'a') b.up = upAMig(u0);
        else if (b.k === 'm') b.up = upMig(u0);
        else b.up = u0 ? { v: Math.min(2, Math.max(0, u0.v | 0)), c: Math.min(2, Math.max(0, u0.c | 0)), t: Math.min(2, Math.max(0, u0.t | 0)) } : { v: olv - 1, c: olv - 1, t: 0 };
        if (o.ca && typeof o.ca === 'object') { var it = {}; for (var k2 in o.ca) if (h.NAMES[k2]) it[k2] = o.ca[k2] | 0; b.carry = { it: it, vis: domOf(it), sz: 0.7, n: o.cn | 0 || 1, dig: !!o.cn }; }
        return b;
      });
    }
    function remove(b) {
      var i = list().indexOf(b); if (i < 0) return; var g = G(b);
      if (g) { h.refund(cost(b.k, g.W, g.L)); h.refund(upCostAll(b)); for (var k in b.hop) st().inv[k] = (st().inv[k] || 0) + b.hop[k]; }
      list().splice(i, 1); if (sel === b) sel = null; fpMap = null; h.markPw(); h.save();
    }

    return {
      intakes: intakes,
      KIND: KIND,
      update: function (dt, AM, ctx) {
        time += dt;
        var L2 = list(), building = false;
        for (var i = 0; i < L2.length; i++) {
          var b = L2[i], g = G(b); if (!g) continue;
          if (!building && buildTick(b, g, dt)) building = true;
          if (built(b)) { work(b, g, dt); hopperOut(b, g, dt); }
          drawCrane(b, AM, ctx, null);
        }
        drawFx(AM);
      },
      // ponerse al día (lo que hicieron mientras no estabas): trabajar sin dibujar
      // mientras se pone al día (al volver al juego) la grúa se dibuja quieta donde estaba, no corriendo a toda velocidad
      freeze: function (on) { list().forEach(function (b) { b._vis = on ? { u: b.u, v: b.v, z: b.z } : null; }); },
      sim: function (dt) { time += dt; list().forEach(function (b) { var g = G(b); if (g && built(b)) { work(b, g, dt); hopperOut(b, g, dt); } }); },
      drawPreview: drawPreview,
      // grúas de otro jugador (su estado ya está puesto como st). Si está conectado, el carro se desliza suave entre un guardado y otro;
      // si no está, se ve trabajando con una animación (lo que de verdad cava se calcula cuando su dueño vuelve)
      drawOnly: function (AM, ctx, r) {
        var s0 = sel; sel = null; var dt = r ? Math.min(0.2, Math.max(0, time - (r.crT === undefined ? time : r.crT))) : 0; if (r) r.crT = time;
        list().forEach(function (b) { var g = G(b); if (!g) return;
          if (!r || !built(b)) { drawCrane(b, AM, ctx, null); return; }
          var u0 = b.u, v0 = b.v, z0 = b.z, sp0 = b.spin, KD = K(b), zT = KD.HB - 0.45;
          if (r.online) { if (b.ru === undefined) { b.ru = b.u; b.rv = b.v; b.rz = b.z; } var k = Math.min(1, dt * 1.6); b.ru += (b.u - b.ru) * k; b.rv += (b.v - b.rv) * k; b.rz += (b.z - b.rz) * k; b.u = b.ru; b.v = b.rv; b.z = b.rz; }
          else if (h.digLeft && h.digLeft(g.q)) { var hs = 0; for (var ci = 0; ci < b.id.length; ci++) hs = (hs * 31 + b.id.charCodeAt(ci)) | 0; var P2 = 10, tt = time + (Math.abs(hs) % 97) / 9.7, cyc = Math.floor(tt / P2), ph = tt - cyc * P2;
            var ta = Math.abs((cyc * 7919 + hs) % Math.max(1, g.L)), tc = Math.abs((cyc * 104729 + hs * 3) % Math.max(1, g.W)), sm = function (x) { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
            var f = ph < 3.5 ? sm(ph / 3.5) : ph < 6.5 ? 1 : 1 - sm((ph - 6.5) / 3.5); b.u = g.hu + (ta + 0.5 - g.hu) * f; b.v = g.hv + (tc + 0.5 - g.hv) * f;
            b.z = ph < 3.5 || ph > 6.5 ? zT : ph < 5 ? zT - (zT + 1) * sm((ph - 3.5) / 1.5) : -1 + (zT + 1) * sm((ph - 5) / 1.5); b.spin = (b.spin || 0) + (ph > 4.5 && ph < 5.5 ? dt * 10 : 0); }
          drawCrane(b, AM, ctx, null); b.u = u0; b.v = v0; b.z = z0; if (!r.online) b.spin = sp0 === undefined ? b.spin : b.spin; });
        sel = s0; fpMap = null; },
      tap: tap, card: card, cardFor: cardFor, at: at, list: list,
      selectAt: function (tx, ty) { var b = at(tx, ty); sel = b || null; return !!b; },
      forPit: function (q) { var L2 = list(); for (var i = 0; i < L2.length; i++) if (L2[i].q === q.id) return L2[i]; return null; },
      selectPit: function (q) { var b = this.forPit(q); sel = b; return !!b; },
      selected: function () { return sel && list().indexOf(sel) >= 0 ? sel : null; },
      busy: function () { return !!(pa || pr || ext); },
      clear: function () { pa = pr = null; ext = null; sel = null; upM = null; rmAsk = null; },
      remove: remove, serialize: serialize, parse: parse, layers: function (q) { var b = this.forPit(q); return b ? K(b).layers : 0; },
      pwList: function () { return list().filter(function (b) { return b.k !== 'b'; }).map(function (b) { b.t = 'grua'; b.pwd = K(b).pw * (b.k === 'a' && h.greased && h.greased(b.id) > 0 ? 1.5 : 1); /* con grasa gasta un 50% más de energía */ b.p = built(b) ? 1 : 0; var g = G(b); if (g) { var p = g.W2(g.hu, g.hv); b.pcx = p.x; b.pcy = p.y; } return b; }); },
      cost: cost
    };
  }
  root.ExorCrane = { create: create, KIND: KIND };
})(typeof window !== 'undefined' ? window : globalThis);

;(function (r) { (r.__EXV = r.__EXV || {})['crane.js'] = '0.7.29.6'; /*EXV*/ })(typeof window !== 'undefined' ? window : globalThis);
