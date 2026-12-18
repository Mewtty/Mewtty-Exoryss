// Exoryss · tu base: el núcleo que el dron lleva colgando, la zona de construcción, talar árboles,
// la sonda y la primera máquina (armada por el proyector del dron, conectada a su mente colmena).
// Todo se dibuja con la capa "ovl" de world.js (un solo programa, dos tandas por cuadro).
(function (root) {
  'use strict';
  // madera y hojas por cada casilla de tamaño del árbol
  var TREES = { pinoNieve: [1.6, 1.0], pino: [1.6, 1.1], roble: [2.0, 1.6], arbolPantano: [1.6, 1.5], acacia: [1.4, 1.0], palmera: [1.4, 1.4], ceiba: [2.2, 1.8], arbolMuerto: [1.4, 0] };
  var BLOCK = /pino|roble|ceiba|acacia|palmera|arbolPantano|arbolMuerto|cactus|roca|hielo|cristal|fumarola/;
  var COST = { minera: { piezas: 12, litio: 4 } };
  var KIT = { madera: 0, hojas: 0, litio: 6, piezas: 12 };
  var ZR = 16, HOLD = 40, CUT_RANGE = 9, PULL_RANGE = 11, PROBE_RANGE = 14, BUILD_RANGE = 13;
  var NAMES = { madera: 'Madera', hojas: 'Hojas', paja: 'Paja', agua: 'Agua', tierra: 'Tierra', piedra: 'Piedra', oscura: 'Piedra oscura', hierro: 'Hierro', litio: 'Litio', piezas: 'Piezas', mortero: 'Mortero' };
  var RES = ['madera', 'hojas', 'paja', 'agua', 'tierra', 'piedra', 'oscura', 'hierro', 'litio', 'piezas', 'mortero'];
  // etapa 2: costos y tiempos
  var COST2 = { rampa: { mortero: 4 }, muro: { mortero: 2 }, puenteTile: { mortero: 2 } };
  var CAP = 16, QMAX = 12, QN = 4, WALLS = 200, PUMP_R = 7.5;
  var DIG_T = [0, 2.5, 4, 5.5];
  var QB = 2048;
  var CORE_S = 2.6, LEAF_W = 1.0, LEAF_H = 1.7, HINGE = 1.12; // el núcleo mide lo mismo colgando y en el suelo
  var ARM1 = 0.95, ARM2 = 0.85;

  function rgb(hex) { var n = parseInt(hex.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function fmt(v) { return v.toFixed(1).replace('.', ','); }

  function batch() { return { data: new Float32Array(QB * 36), n: 0 }; }
  var CX = [-1, 1, -1, 1], CY = [-1, -1, 1, 1];
  // cuadrado centrado en (x, y), de w (a lo largo del ángulo) por h
  function quad(b, x, y, w, h, ang, uv, r, g, bl, a, k) {
    if (b.n >= QB) return;
    var c = Math.cos(ang), s = Math.sin(ang), d = b.data, o = b.n * 36;
    for (var i = 0; i < 4; i++, o += 9) {
      var px = CX[i] * w * 0.5, py = CY[i] * h * 0.5;
      d[o] = x + px * c - py * s; d[o + 1] = y + px * s + py * c;
      d[o + 2] = uv ? (CX[i] < 0 ? uv[0] : uv[2]) : (CX[i] < 0 ? 0 : 1); d[o + 3] = uv ? (CY[i] < 0 ? uv[1] : uv[3]) : (CY[i] < 0 ? 0 : 1);
      d[o + 4] = r; d[o + 5] = g; d[o + 6] = bl; d[o + 7] = a; d[o + 8] = k;
    }
    b.n++;
  }
  // tira de (x0, y0) a (x1, y1) con ancho w (rayos, cuerda, tronco)
  function seg(b, x0, y0, x1, y1, w, uv, r, g, bl, a, k) {
    var dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy); if (L < 1e-4) return;
    quad(b, (x0 + x1) / 2, (y0 + y1) / 2, L, w, Math.atan2(dy, dx), uv, r, g, bl, a, k);
  }

  function create(o) {
    var R = o.R, world = o.world, FC = rgb(o.color || '#8dff9e'), fi = o.fi | 0;
    var Net = o.net && o.net.base ? o.net.base : null;
    var $ = function (id) { return document.getElementById(id); };
    var low = batch(), high = batch(), ovl = { low: low, high: high };
    var st = null, loaded = false, dirty = false, saveT = 0, src = 'local';
    var mode = 'vista', tool = null, sel = null, bp = null, awaitMove = false, awaitArm = false;
    var hook = { x: 0, y: 0, vx: 0, vy: 0, init: false }, drop = null;
    var marks = new Map(), cut = null, falls = [], probes = [], dust = [], zone = null, toastT = 0;
    var unfold = 1, Q = o.q === 'baja' ? 0.3 : o.q === 'media' ? 0.6 : 1, hintMsg = null, hintKey = '', icons = null;
    var near = [], lastChunk = '', time = 0, uiT = 0, cardKey = '', toolsKey = '', invKey = '';
    var pos = { x: 0, y: 0 }, view = { zoom: 30, zMin: 10 }, sun = 1, solarTxt = '';

    // ---------- guardar y cargar ----------
    function fresh() { var inv = {}; RES.forEach(function (k) { inv[k] = KIT[k] || 0; }); return { v: 1, core: null, inv: inv, hold: { madera: 0, hojas: 0, agua: 0 }, bld: [], q: [], walls: [], br: [], j: [] }; }
    function parse(txt) {
      try {
        var s = JSON.parse(txt); if (!s || s.v !== 1) return null;
        s.inv = s.inv || {}; s.hold = s.hold || {}; s.bld = Array.isArray(s.bld) ? s.bld.slice(0, 40) : [];
        RES.forEach(function (k) { s.inv[k] = Math.max(0, +s.inv[k] || 0); });
        ['madera', 'hojas', 'agua'].forEach(function (k) { s.hold[k] = Math.max(0, +s.hold[k] || 0); });
        s.bld.forEach(function (b) { b.ld = b.ld || {}; b.ln = 0; for (var k in b.ld) b.ln += b.ld[k]; });
        s.q = (Array.isArray(s.q) ? s.q : []).slice(0, QN).filter(function (q) { return q && q.w >= 2 && q.h >= 2 && q.w <= QMAX && q.h <= QMAX; }).map(function (q) {
          var dd = new Uint8Array(q.w * q.h), d = String(q.d || ''); for (var i = 0; i < dd.length; i++) dd[i] = Math.min(3, +d.charAt(i) || 0);
          return { x0: q.x0 | 0, y0: q.y0 | 0, w: q.w | 0, h: q.h | 0, dd: dd, r: q.r && typeof q.r.x === 'number' ? { x: q.r.x | 0, y: q.r.y | 0, dx: q.r.dx | 0, dy: q.r.dy | 0, p: +q.r.p || 0 } : null };
        });
        s.walls = (Array.isArray(s.walls) ? s.walls : []).slice(0, WALLS).filter(function (w) { return w && typeof w.x === 'number'; });
        s.br = (Array.isArray(s.br) ? s.br : []).slice(0, 12).filter(function (b) { return b && typeof b.x0 === 'number'; });
        s.j = (Array.isArray(s.j) ? s.j : []).filter(function (id) { return typeof id === 'string' && /^[A-Za-z0-9]{6,64}$/.test(id); }).slice(0, 8);
        if (s.core && (typeof s.core.x !== 'number' || typeof s.core.y !== 'number')) s.core = null;
        return s;
      } catch (e) { return null; }
    }
    function load() {
      var local = null; try { local = localStorage.getItem('exoryss_base1'); } catch (e) {}
      if (!Net || !Net.uid()) { st = parse(local) || fresh(); src = 'local'; ready(); return; }
      var done = false;
      setTimeout(function () { if (!done) { done = true; st = parse(local) || fresh(); src = 'local'; ready(); } }, 6000);
      Net.load(function (txt, how) {
        if (done) return; done = true;
        if (how === 'net') { st = (txt && parse(txt)) || fresh(); src = 'net'; }
        else { st = parse(local) || fresh(); src = 'local'; }
        ready();
      });
    }
    function ready() {
      loaded = true;
      st.bld.forEach(function (b) { b.st = b.p >= 1 ? 'quieta' : 'armando'; b.inPit = depthAt(Math.floor(b.x), Math.floor(b.y)) > 0 || isRamp(Math.floor(b.x), Math.floor(b.y)); });
      st.q.forEach(function (q) { for (var i = 0; i < q.dd.length; i++) if (q.dd[i]) clearTile(q.x0 + i % q.w, q.y0 + ((i / q.w) | 0)); if (q.r) clearTile(q.r.x, q.r.y); });
      rebuildBridges();
      if (st.core) makeZone();
      hook.init = false; refreshUI(true);
    }
    function save() { dirty = true; }
    function flush() {
      if (!dirty || !st) return; dirty = false;
      var copy = { v: 1, core: st.core, inv: st.inv, hold: st.hold, bld: st.bld.map(function (b) { return { k: b.k, x: +b.x.toFixed(2), y: +b.y.toFixed(2), a: +(b.a || 0).toFixed(2), p: +b.p.toFixed(3), b: +b.b.toFixed(3), ld: b.ld || {} }; }),
        q: st.q.map(function (q) { return { x0: q.x0, y0: q.y0, w: q.w, h: q.h, d: Array.prototype.join.call(q.dd, ''), r: q.r ? { x: q.r.x, y: q.r.y, dx: q.r.dx, dy: q.r.dy, p: +q.r.p.toFixed(3) } : null }; }),
        j: st.j || [], walls: st.walls.map(function (w) { return { x: w.x, y: w.y, p: +w.p.toFixed(3) }; }), br: st.br.map(function (b) { return { x0: b.x0, y0: b.y0, x1: b.x1, y1: b.y1, p: +b.p.toFixed(3) }; }) };
      var txt = JSON.stringify(copy);
      try { localStorage.setItem('exoryss_base1', txt); } catch (e) {}
      if (Net && Net.uid()) Net.save(txt);
    }

    // ---------- avisos ----------

    // ---------- zona de construcción ----------
    // Círculo alrededor del núcleo, pero solo lo que se alcanza sin cruzar agua: un río la corta.
    // zona de un centro: círculo de radio ZR cortado por el agua (los puentes cuentan como tierra)
    function floodZone(cx, cy, mask, x0, y0, N, own) {
      var land = new Uint8Array(N * N), seen = new Uint8Array(N * N);
      for (var j = 0; j < N; j++) for (var i = 0; i < N; i++) {
        var wx = x0 + i + 0.5, wy = y0 + j + 0.5, dx = wx - cx, dy = wy - cy;
        if (dx * dx + dy * dy > ZR * ZR) continue;
        land[j * N + i] = world.tileInfo(wx, wy).water && !(own && bridgeSet.has((x0 + i) + ',' + (y0 + j))) ? 0 : 1;
      }
      var si = Math.floor(cx) - x0, sj = Math.floor(cy) - y0; if (si < 0 || sj < 0 || si >= N || sj >= N) return;
      var q = [sj * N + si]; seen[q[0]] = 1;
      while (q.length) {
        var p = q.pop(); if (!land[p]) continue;
        mask[p] = 255;
        var pi = p % N, pj = (p / N) | 0;
        if (pi > 0 && !seen[p - 1]) { seen[p - 1] = 1; q.push(p - 1); }
        if (pi < N - 1 && !seen[p + 1]) { seen[p + 1] = 1; q.push(p + 1); }
        if (pj > 0 && !seen[p - N]) { seen[p - N] = 1; q.push(p - N); }
        if (pj < N - 1 && !seen[p + N]) { seen[p + N] = 1; q.push(p + N); }
      }
    }
    // núcleos de los socios (bases juntadas con solicitud aceptada)
    function partnerCores() {
      if (!Net || !Net.uid() || !st.j || !st.j.length) return [];
      return Net.cores().filter(function (c) { return st.j.indexOf(c.id) >= 0 && st.core && Math.hypot(c.x - st.core.x, c.y - st.core.y) < ZR * 2.5; });
    }
    var partnerKey = '';
    function makeZone() {
      var cs = [st.core].concat(partnerCores());
      var minx = 1e9, miny = 1e9, maxx = -1e9, maxy = -1e9;
      cs.forEach(function (c) { minx = Math.min(minx, c.x); miny = Math.min(miny, c.y); maxx = Math.max(maxx, c.x); maxy = Math.max(maxy, c.y); });
      var x0 = Math.floor(minx) - ZR - 2, y0 = Math.floor(miny) - ZR - 2, N = Math.max(Math.floor(maxx) - x0, Math.floor(maxy) - y0) + ZR + 3;
      var mask = new Uint8Array(N * N);
      cs.forEach(function (c, k) { floodZone(c.x, c.y, mask, x0, y0, N, k === 0); });
      var n = 0; for (var k = 0; k < mask.length; k++) if (mask[k]) n++;
      zone = { x0: x0, y0: y0, N: N, mask: mask, tiles: n };
      partnerKey = cs.slice(1).map(function (c) { return c.id + c.x.toFixed(1) + c.y.toFixed(1); }).join('|');
      R.setZone(mask, x0, y0, N);
    }
    // ¿(x, y) cae en la zona de otro jugador (que no es socio)?
    var otherZones = {};
    function otherZoneAt(x, y) {
      if (!Net || !Net.uid()) return null;
      var list = Net.cores();
      for (var i = 0; i < list.length; i++) {
        var c = list[i]; if (st.j && st.j.indexOf(c.id) >= 0) continue;
        if (Math.hypot(c.x - x, c.y - y) > ZR + 1) continue;
        var key = c.x.toFixed(2) + ',' + c.y.toFixed(2), z = otherZones[c.id];
        if (!z || z.key !== key) { var N = ZR * 2 + 5, x0 = Math.floor(c.x) - ZR - 2, y0 = Math.floor(c.y) - ZR - 2, m = new Uint8Array(N * N); floodZone(c.x, c.y, m, x0, y0, N, false); z = otherZones[c.id] = { key: key, x0: x0, y0: y0, N: N, m: m }; }
        var ii = Math.floor(x) - z.x0, jj = Math.floor(y) - z.y0;
        if (ii >= 0 && jj >= 0 && ii < z.N && jj < z.N && z.m[jj * z.N + ii]) return c;
      }
      return null;
    }
    function inZone(x, y) {
      if (!zone) return false;
      var i = Math.floor(x) - zone.x0, j = Math.floor(y) - zone.y0;
      return i >= 0 && j >= 0 && i < zone.N && j < zone.N && zone.mask[j * zone.N + i] > 0;
    }
    function panelPos() { return { x: st.core.x + HINGE + LEAF_W * 1.5, y: st.core.y }; }

    // ---------- árboles talados por todos ----------
    function onCut(tx, ty) { R.removeObj(tx, ty); }
    function watchCuts() {
      var cx = Math.floor(pos.x / 32), cy = Math.floor(pos.y / 32), key = cx + ',' + cy;
      if (key === lastChunk) return; lastChunk = key;
      var keys = []; for (var j = -2; j <= 2; j++) for (var i = -2; i <= 2; i++) keys.push((cx + i) + '_' + (cy + j));
      if (Net) Net.watch(keys, onCut);
    }
    var localCuts = (function () { try { return JSON.parse(localStorage.getItem('exoryss_cut1') || '[]'); } catch (e) { return []; } })();
    localCuts.forEach(function (k) { var m = /^(-?\d+),(-?\d+)$/.exec(k); if (m) R.removeObj(+m[1], +m[2]); });
    function cutTree(tx, ty) {
      R.removeObj(tx, ty);
      if (Net && Net.uid()) Net.cut(tx, ty);
      localCuts.push(tx + ',' + ty); if (localCuts.length > 3000) localCuts.splice(0, localCuts.length - 3000);
      try { localStorage.setItem('exoryss_cut1', JSON.stringify(localCuts)); } catch (e) {}
    }

    // ---------- el núcleo ----------
    function canDrop(x, y) {
      for (var a = 0; a < 9; a++) {
        var px = x + (a % 3 - 1) * 1.6, py = y + ((a / 3 | 0) - 1) * 1.6;
        if (world.tileInfo(px, py).water) return 'Aquí no: hay agua muy cerca.';
      }
      for (var q = 0; q < 3; q++) if (world.tileInfo(x + HINGE + LEAF_W * (q + 0.5), y).water) return 'Aquí no: el panel solar quedaría en el agua.';
      // nada importante debajo: otros núcleos con su panel
      if (Net && Net.uid()) {
        var oc = Net.cores();
        for (var k = 0; k < oc.length; k++) {
          // huella de cada núcleo con su panel: de x - CORE_S/2 a x + HINGE + 3 hojas
          var c = oc[k], ax0 = x - CORE_S / 2, ax1 = x + HINGE + LEAF_W * 3, bx0 = c.x - CORE_S / 2, bx1 = c.x + HINGE + LEAF_W * 3;
          if (ax0 < bx1 + 0.6 && bx0 < ax1 + 0.6 && Math.abs(c.y - y) < CORE_S + 0.6) return 'Aquí no: está el núcleo de ' + Net.nameOf(c.id) + '.';
        }
      }
      return '';
    }
    // solicitudes para juntar bases
    var reqOut = null, reqIn = {};
    function joinTick() {
      if (reqOut && time - reqOut.t0 > 30) { if (Net) Net.cancelRequest(reqOut.to); toast(reqOut.n + ' no respondió: la solicitud venció.'); reqOut = null; refreshUI(true); }
      if (Net && Net.uid() && !joinWatch) {
        joinWatch = true;
        Net.watchJoin(function (v) {
          var nowS = Net.serverNow(); reqIn = {};
          Object.keys(v).forEach(function (id) { var r = v[id]; if (r && typeof r.t === 'number' && nowS - r.t < 30000) reqIn[id] = r; });
          refreshUI(true);
        }, function (v) {
          if (!reqOut || !v[reqOut.to]) return;
          var a = v[reqOut.to], to = reqOut.to, n = reqOut.n; Net.clearAnswer(to); reqOut = null;
          if (a.ok) { if (st.j.indexOf(to) < 0) st.j.push(to); toast(n + ' aceptó: sus bases quedan juntas (cada uno guarda sus materiales).'); dropCore(); }
          else toast(n + ' rechazó la solicitud.');
          refreshUI(true);
        });
      }
      // los socios pueden mover su núcleo: rehacer la zona si cambió algo
      if (st.core && st.j && st.j.length && Net && Net.uid()) { var pk = partnerCores().map(function (c) { return c.id + c.x.toFixed(1) + c.y.toFixed(1); }).join('|'); if (pk !== partnerKey) makeZone(); }
    }
    var joinWatch = false;
    function answerReq(id, ok) {
      var r = reqIn[id]; delete reqIn[id]; if (!Net) return;
      Net.answer(id, ok);
      if (ok) { if (st.j.indexOf(id) < 0) st.j.push(id); if (st.core) { Net.setCore(st.core, fi, st.j); } save(); toast('Aceptaste a ' + (r ? r.n : 'otro jugador') + ': sus zonas se juntan cuando ponga su núcleo.'); }
      refreshUI(true);
    }
    function dropCore() {
      if (!st || st.core || drop) return;
      var x = hook.x, y = hook.y, why = canDrop(x, y);
      if (why) { toast(why); return; }
      // ¿dentro de la zona de otro jugador?
      var oz = otherZoneAt(x, y);
      if (oz) {
        var on = root.ExorNet && root.ExorNet.online ? root.ExorNet.online() : [], live = null;
        for (var k = 0; k < on.length; k++) if (on[k].id === oz.id) live = on[k];
        var who = live ? live.n : Net.nameOf(oz.id);
        if (!live) { toast('Aquí empieza la zona de ' + who + ' y no está en línea: busca otro lugar.'); return; }
        if (reqOut) { toast('Ya enviaste una solicitud: espera la respuesta.'); return; }
        var fn = (root.ExorFactions || [])[fi]; Net.request(oz.id, x, y, fn ? fn.name : '');
        reqOut = { to: oz.id, n: who, t0: time }; toast('Le pediste a ' + who + ' juntar sus bases. Esperando respuesta (30 s)…'); refreshUI(true);
        return;
      }
      drop = { x: x, y: y, t: 0 };
      o.audio && o.audio.blip && o.audio.blip('click');
    }
    function landCore() {
      var x = drop.x, y = drop.y; drop = null;
      st.core = { x: +x.toFixed(2), y: +y.toFixed(2), hp: 100 }; // hp: para cuando se pueda destruir (PvP y PvE más adelante)
      // lo que quedó debajo del núcleo y del panel se aplasta
      var pp = panelPos();
      R.objectsNear(x, y, 1.9, near).concat(R.objectsNear(pp.x, pp.y, 1.8, [])).forEach(function (ob) { if (BLOCK.test(ob.type) || TREES[ob.type]) cutTree(Math.floor(ob.x), Math.floor(ob.y)); });
      for (var i = 0; i < 14; i++) { var a = i / 14 * 6.283; dust.push({ x: x + Math.cos(a) * 1.2, y: y + Math.sin(a) * 1.2, vx: Math.cos(a) * 3, vy: Math.sin(a) * 3, t: 0, life: 0.9 + Math.random() * 0.4, s: 1 + Math.random() }); }
      unfold = 0; makeZone();
      if (Net) Net.setCore(st.core, fi, st.j);
      toast('Núcleo en tierra. Tu zona de construcción se ve al alejar la cámara.');
      o.audio && o.audio.blip && o.audio.blip('back');
      save(); refreshUI(true);
    }
    function canLift() { return st && st.core && !st.bld.length && Math.hypot(pos.x - st.core.x, pos.y - st.core.y) < 4; }
    function liftCore() {
      if (!canLift()) return;
      hook.x = st.core.x; hook.y = st.core.y; hook.vx = hook.vy = 0;
      st.core = null; zone = null; st.j = []; R.setZone(new Uint8Array(1), 0, 0, 1);
      if (Net) Net.setCore(null, fi);
      toast('Núcleo levantado. Suéltalo donde quieras.');
      save(); refreshUI(true);
    }

    // ---------- el sol para el panel ----------
    function solar(day) {
      var el = Math.sin((day - 0.25) * Math.PI * 2) + 0.22;
      var s = clamp(el / 0.5, 0, 1), dk = R.lastDark ? R.lastDark() : 0;
      sun = s * clamp(1 - dk * 2.2, 0.15, 1);
      solarTxt = s <= 0 ? 'de noche, no carga' : dk > 0.12 ? 'nublado, carga menos' : s < 0.6 ? 'sol bajo' : 'a pleno sol';
    }

    // ---------- tocar el mundo ----------
    function tap(x, y) {
      if (!loaded) return;
      // doble toque sobre una máquina lista: manejarla
      var dbl = lastTap && time - lastTap.t < 0.45 && Math.hypot(x - lastTap.x, y - lastTap.y) < 1.2; lastTap = dbl ? null : { t: time, x: x, y: y };
      if (dbl && !drv) { var mb = null, md = 1.7; st.bld.forEach(function (b) { var d = Math.hypot(b.x - x, b.y - y); if (b.p >= 1 && d < md) { md = d; mb = b; } }); if (mb) { startDrive(mb); return; } }
      if (drv) {
        if (awaitArm) { var ab = lw(drv, 0, -0.68), ax = x - ab.x, ay = y - ab.y, aL = Math.hypot(ax, ay), mx = ARM1 + ARM2 - 0.05; if (aL > mx) { ax *= mx / aL; ay *= mx / aL; } drv.armGo = { x: ab.x + ax, y: ab.y + ay }; awaitArm = false; refreshUI(true); }
        return;
      }
      if (mode === 'vista') return;
      if (mode === 'comando') {
        if (awaitMove && sel) { sel.tx = x; sel.ty = y; sel.st = 'mover'; sel.armGo = null; awaitMove = false; toast('En camino.'); refreshUI(true); return; }
        if (awaitArm && sel && sel.k) {
          var ab = lw(sel, 0, -0.68), ax = x - ab.x, ay = y - ab.y, aL = Math.hypot(ax, ay), mx = ARM1 + ARM2 - 0.05;
          if (aL > mx) { ax *= mx / aL; ay *= mx / aL; }
          if (aL < 0.35) { ax *= 0.35 / (aL || 1); ay *= 0.35 / (aL || 1); }
          sel.st = 'quieta'; sel.armGo = { x: ab.x + ax, y: ab.y + ay }; awaitArm = false; refreshUI(true); return;
        }
        var best = null, bd = 2.2;
        st.bld.forEach(function (b) { var d = Math.hypot(b.x - x, b.y - y); if (d < bd) { bd = d; best = b; } });
        sel = best; if (!best && st.core && Math.hypot(st.core.x - x, st.core.y - y) < 2.4) sel = 'core';
        if (!sel) toast('Toca una de tus máquinas para darle órdenes.');
        refreshUI(true); return;
      }
      // construir
      if (tool === 'talar') {
        var list = R.objectsNear(x, y, 2.2, near), pick = null, pd = 9;
        for (var i = 0; i < list.length; i++) { var t = list[i]; if (!TREES[t.type]) continue; var d = Math.hypot(t.x - x, t.y - y); if (d < pd) { pd = d; pick = t; } }
        if (!pick) { toast('Ahí no hay un árbol.'); return; }
        var k = Math.floor(pick.x) + ',' + Math.floor(pick.y);
        if (marks.has(k)) { if (!cut || cut.k !== k) marks.delete(k); } else marks.set(k, pick);
        return;
      }
      if (tool === 'sonda') {
        if (Math.hypot(x - pos.x, y - pos.y) > PROBE_RANGE) { toast('Muy lejos: acerca el dron (alcance ' + PROBE_RANGE + ' casillas).'); return; }
        if (probes.length && probes[probes.length - 1].t < 1.6) return;
        probes.push({ x: x, y: y, t: 0, res: null });
        o.audio && o.audio.blip && o.audio.blip('hover');
        return;
      }
      if (tool === 'minera') { bp = { x: Math.round(x * 2) / 2, y: Math.round(y * 2) / 2, a: bp ? bp.a : 0 }; refreshUI(true); return; }
      var tx = Math.floor(x), ty = Math.floor(y);
      if (tool === 'cantera') {
        var hq = qAt(tx, ty);
        if (hq && !qa) { selQ = hq; qp = null; refreshUI(true); return; }
        selQ = null;
        if (!qa || qp) { qa = [tx, ty]; qp = null; } else { qp = rectOf(qa, [tx, ty]); qp.why = checkQuarry(qp); }
        refreshUI(true); return;
      }
      if (tool === 'rampa') { placeRamp(tx, ty); refreshUI(true); return; }
      if (tool === 'muro') { tapWall(tx, ty); refreshUI(true); return; }
      if (tool === 'puente') { if (!brA || brP) { brA = [tx, ty]; brP = null; } else brP = [tx, ty]; refreshUI(true); return; }
      if (tool === 'agua') { tapWater(x, y); refreshUI(true); return; }
      // sin herramienta: tocar el núcleo muestra su información
      if (st.core && Math.hypot(st.core.x - x, st.core.y - y) < 2.4) { sel = 'core'; refreshUI(true); }
    }

    // ---------- plano de una máquina ----------
    function bpCheck(b) {
      if (!st.core) return 'Primero suelta el núcleo.';
      for (var i = 0; i < 4; i++) { var px = b.x + CX[i] * 0.9, py = b.y + CY[i] * 0.9; if (!inZone(px, py)) return 'Fuera de tu zona de construcción.'; if (world.tileInfo(px, py).water) return 'Hay agua debajo.'; }
      if (Math.abs(b.x - st.core.x) < CORE_S / 2 + 1.2 && Math.abs(b.y - st.core.y) < CORE_S / 2 + 1.2) return 'Choca con el núcleo.';
      var pp = panelPos(); if (Math.abs(b.x - pp.x) < LEAF_W * 1.5 + 1.1 && Math.abs(b.y - pp.y) < LEAF_H / 2 + 1.2) return 'Choca con el panel solar.';
      for (var j = 0; j < st.bld.length; j++) if (Math.hypot(b.x - st.bld[j].x, b.y - st.bld[j].y) < 2.3) return 'Choca con otra máquina.';
      for (var yy = -1; yy <= 1; yy++) for (var xx = -1; xx <= 1; xx++) { var tx2 = Math.floor(b.x + xx * 0.9), ty2 = Math.floor(b.y + yy * 0.9); if (qAt(tx2, ty2)) return 'Choca con una cantera.'; if (wallSet.has(tx2 + ',' + ty2)) return 'Choca con un muro.'; }
      var obs = R.objectsNear(b.x, b.y, 1.5, near);
      for (var k = 0; k < obs.length; k++) if (BLOCK.test(obs[k].type)) return TREES[obs[k].type] ? 'Hay un árbol: tálalo primero.' : 'Hay una roca en el lugar.';
      return '';
    }
    function hasCost(c) { for (var k in c) if ((st.inv[k] || 0) < c[k]) return false; return true; }
    function confirmBp() {
      if (!bp) return; var why = bpCheck(bp); if (why) { toast(why); return; }
      if (!hasCost(COST.minera)) { toast('Faltan materiales.'); return; }
      for (var k in COST.minera) st.inv[k] -= COST.minera[k];
      st.bld.push({ k: 'minera', x: bp.x, y: bp.y, a: bp.a, p: 0, b: 0.6, st: 'armando' });
      bp = null; tool = null; save();
      toast('Plano confirmado. El dron la arma con su proyector si está cerca.');
      refreshUI(true);
    }

    // núcleo con su panel solar: las hojas se despliegan en acordeón (u de 0 a 1)
    function drawCore(AM, x, y, uv, u, fc) {
      quad(high, x + 0.45, y + 0.55, CORE_S * 1.18, CORE_S * 1.18, 0, AM.sombra, 0, 0, 0, 0.55, 0);
      var left = x + HINGE - 0.05;
      for (var i = 0; i < 3; i++) {
        var e = clamp(u * 3.2 - i * 0.9, 0, 1); e = e * e * (3 - 2 * e);
        if (e <= 0.01) break;
        var w = LEAF_W * e, cx = left + w / 2;
        quad(high, cx + 0.25, y + 0.35, w, LEAF_H, 0, AM.sombra, 0, 0, 0, 0.35 * e, 0);
        quad(high, cx, y, w, LEAF_H, 0, AM.panelHoja, 0.75 + 0.25 * e, 0.75 + 0.25 * e, 0.75 + 0.25 * e, 1, 0);
        left += w;
      }
      if (u > 0.02 && u < 1) seg(high, x + HINGE - 0.1, y, left, y, 0.12, null, 0.25, 0.28, 0.32, 1, 3);
      quad(high, x, y, CORE_S, CORE_S, 0, uv, 1, 1, 1, 1, 0);
      if (fc) quad(high, x, y, 1.1, 1.0, 0, AM.brillo, fc[0], fc[1], fc[2], 0.3 + 0.12 * Math.sin(time * 2.2), 1);
    }

    // ---------- cada cuadro ----------
    function update(dt, ctx) {
      time += dt; pos.x = ctx.pos.x; pos.y = ctx.pos.y; view.zoom = ctx.zoom; view.zMin = ctx.zMin;
      low.n = 0; high.n = 0;
      if (!st) return ovl;
      var AM = R.amap(); solar(ctx.day);
      watchCuts();
      // gancho: péndulo que sigue al dron (con el núcleo pesa más y se balancea)
      if (!hook.init) { hook.x = pos.x; hook.y = pos.y + 0.3; hook.vx = hook.vy = 0; hook.init = true; }
      var carrying = loaded && !st.core && !drop, kk = carrying ? 10 : 30, damp = carrying ? 1.4 : 5;
      hook.vx += ((pos.x - hook.x) * kk - hook.vx * damp) * dt; hook.vy += ((pos.y + 0.25 - hook.y) * kk - hook.vy * damp) * dt;
      hook.x += hook.vx * dt; hook.y += hook.vy * dt;
      var hd = Math.hypot(hook.x - pos.x, hook.y - pos.y); if (hd > 3.2) { hook.x = pos.x + (hook.x - pos.x) * 3.2 / hd; hook.y = pos.y + (hook.y - pos.y) * 3.2 / hd; }

      // zona: muy visible al alejar la cámara al máximo o en modo construcción
      if (zone) {
        var za = Math.max(mode === 'construir' ? 0.75 : 0, clamp((view.zMin * 2.4 - view.zoom) / (view.zMin * 1.3), 0, 1) * 0.95);
        if (za > 0.01) quad(low, zone.x0 + zone.N / 2, zone.y0 + zone.N / 2, zone.N, zone.N, 0, null, FC[0], FC[1], FC[2], za, 6);
      }
      // los núcleos de otros jugadores
      if (Net && Net.uid()) Net.cores().forEach(function (c) {
        if (Math.abs(c.x - ctx.cam.x) > ctx.hw + 4 || Math.abs(c.y - ctx.cam.y) > ctx.hh + 4) return;
        drawCore(AM, c.x, c.y, AM['nucleo_' + c.f] || AM.nucleo, 1, null);
      });
      // núcleo propio y panel solar
      if (st.core) {
        var c = st.core, pp = panelPos();
        if (unfold < 1) { var u0 = unfold; unfold = Math.min(1, unfold + dt / 1.8); if (u0 < 0.2 && unfold >= 0.2) o.audio && o.audio.blip && o.audio.blip('hover'); }
        drawCore(AM, c.x, c.y, AM.nucleo, unfold, FC);
        if (sun > 0.05 && unfold >= 1) quad(high, pp.x, pp.y, 3.4, 2.2, 0, AM.brillo, 0.5, 0.7, 1, 0.1 * sun, 1);
        if (sel === 'core') quad(low, c.x, c.y, CORE_S + 1.4, CORE_S + 1.4, 0, null, FC[0], FC[1], FC[2], 0.9, 5);
      }
      // núcleo cayendo
      if (drop) {
        drop.t += dt; var f = clamp(drop.t / 0.45, 0, 1), e = f * f;
        var sh = 0.4 + (1 - e) * 0.9;
        quad(high, drop.x + sh, drop.y + sh * 1.15, CORE_S * 1.15, CORE_S * 1.15, 0, AM.sombra, 0, 0, 0, 0.3 + 0.25 * e, 0);
        quad(high, drop.x, drop.y, CORE_S, CORE_S, 0, AM.nucleo, 1, 1, 1, 1, 0);
        if (f >= 1) landCore();
      }
      // canteras, rampas, muros y puentes; el proyector y la bomba de agua
      drawStage2(AM, ctx); updJobs(dt); updPump(dt); joinTick();
      // máquinas
      st.bld.forEach(function (b) { updMachine(b, dt, AM); });
      // plano
      if (bp && mode === 'construir' && tool === 'minera') {
        var why = bpCheck(bp), ok = !why && hasCost(COST.minera);
        var col = ok ? [0.35, 0.75, 1] : [1, 0.32, 0.3];
        quad(low, bp.x, bp.y, 2.6, 2.6, 0, null, col[0], col[1], col[2], 0.9, 5);
        drawMachine(bp, AM, 0.95, col);
        bp.ok = ok; bp.why = why || (ok ? '' : 'Faltan materiales.');
      }
      // árboles marcados, tala y caída
      updTrees(dt, AM);
      // sondas
      updProbes(dt, AM);
      // polvo
      for (var di = dust.length - 1; di >= 0; di--) {
        var p = dust[di]; p.t += dt; if (p.t > p.life) { dust.splice(di, 1); continue; }
        p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.92; p.vy *= 0.92;
        var lf = p.t / p.life;
        if (p.c) quad(low, p.x, p.y, p.s * (1 + lf * 2), p.s * (1 + lf * 2), 0, null, 0.42, 0.33, 0.24, 0.55 * (1 - lf), 7);
        else quad(high, p.x, p.y, p.s * (1 + lf * 1.5), p.s * (1 + lf * 1.5), 0, null, 0.62, 0.55, 0.45, 0.35 * (1 - lf), 7);
      }
      // gancho y cuerda (al final: cuelga del dron)
      var hookA = carrying ? 1 : 0.85;
      if (carrying) {
        // colgando: la sombra cae lejos porque va en el aire; el tamaño es el mismo que en el suelo
        quad(high, hook.x + 1.3, hook.y + 1.5, CORE_S * 1.1, CORE_S * 1.1, 0, AM.sombra, 0, 0, 0, 0.3, 0);
        quad(high, hook.x, hook.y, CORE_S, CORE_S, Math.sin(time * 1.3) * 0.08 + hook.vx * 0.03, AM.nucleo, 1, 1, 1, 1, 0);
      }
      if (!drv) {
        seg(high, pos.x, pos.y, hook.x, hook.y, 0.09, null, 0.16, 0.18, 0.2, hookA, 3);
        quad(high, hook.x, hook.y, carrying ? 0.7 : 0.55, carrying ? 0.7 : 0.55, 0, AM.gancho, 1, 1, 1, 1, 0);
      }

      // descargar la bodega del dron en el núcleo
      if (st.core && holdN() && !pump && inZone(pos.x, pos.y) && Math.hypot(pos.x - st.core.x, pos.y - st.core.y) < ZR) {
        var m = st.hold.madera, h = st.hold.hojas, wa = st.hold.agua || 0;
        st.inv.madera += m; st.inv.hojas += h; st.inv.agua += wa; st.hold.madera = st.hold.hojas = st.hold.agua = 0; save();
        var parts = []; if (m) parts.push('+' + m + ' madera'); if (h) parts.push('+' + h + ' hojas'); if (wa) parts.push('+' + wa + ' agua');
        toast('Al núcleo: ' + parts.join(', ') + '.');
      }
      // guardar de vez en cuando
      saveT -= dt; if (saveT <= 0) { saveT = 4; flush(); }
      uiT -= dt; if (uiT <= 0) { uiT = 0.25; refreshUI(false); }
      return ovl;
    }

    function holdN() { return st.hold.madera + st.hold.hojas + (st.hold.agua || 0); }
    function updTrees(dt, AM) {
      // marcas
      marks.forEach(function (t, k) {
        var on = cut && cut.k === k;
        quad(low, t.x, t.y, t.s * 0.9 + 0.6, t.s * 0.9 + 0.6, 0, null, FC[0], FC[1], FC[2], on ? 1 : 0.75, 5);
      });
      // elegir el siguiente
      if (!cut && marks.size && holdN() < HOLD) {
        var best = null, bd = CUT_RANGE, bk = null;
        marks.forEach(function (t, k) { var d = Math.hypot(t.x - pos.x, t.y - pos.y); if (d < bd) { bd = d; best = t; bk = k; } });
        if (best) cut = { o: best, k: bk, t: 0, dur: 0.9 + best.s * 0.35 };
      }
      if (cut) {
        var t = cut.o, d = Math.hypot(t.x - pos.x, t.y - pos.y);
        if (d > CUT_RANGE + 2) cut = null;
        else {
          cut.t += dt;
          var fl = 0.7 + 0.3 * Math.sin(time * 40);
          seg(high, pos.x, pos.y, t.x, t.y, 0.22, null, FC[0], FC[1], FC[2], 0.9 * fl, 2);
          quad(high, t.x, t.y, 1.4, 1.4, 0, AM.brillo, FC[0], FC[1], FC[2], 0.9 * fl, 1);
          if (Math.random() < dt * 30) dust.push({ x: t.x, y: t.y, vx: (Math.random() - 0.5) * 4, vy: (Math.random() - 0.5) * 4, t: 0, life: 0.4, s: 0.3 });
          if (cut.t >= cut.dur) {
            marks.delete(cut.k);
            var tx = Math.floor(t.x), ty = Math.floor(t.y);
            cutTree(tx, ty);
            var ang = Math.atan2(t.y - pos.y, t.x - pos.x) + (Math.random() - 0.5) * 0.8;
            falls.push({ o: t, ang: ang, t: 0, ph: 'cae' });
            o.audio && o.audio.blip && o.audio.blip('click');
            cut = null;
          }
        }
      }
      // caída y absorción
      for (var i = falls.length - 1; i >= 0; i--) {
        var F = falls[i], ob = F.o, H = ob.s * 0.85, size = ob.s * 1.38;
        F.t += dt;
        var k = 1, a = 1, sc = 1, bx = ob.x, by = ob.y;
        if (F.ph === 'cae') { var f = clamp(F.t / 1.1, 0, 1); k = Math.sin(f * f * Math.PI / 2); if (f >= 1) { F.ph = 'suelo'; F.t = 0; for (var q = 0; q < 8; q++) dust.push({ x: ob.x + Math.cos(F.ang) * H, y: ob.y + Math.sin(F.ang) * H, vx: (Math.random() - 0.5) * 3, vy: (Math.random() - 0.5) * 3, t: 0, life: 0.7, s: 0.9 }); } }
        else if (F.ph === 'suelo') {
          if (Math.hypot(ob.x - pos.x, ob.y - pos.y) < PULL_RANGE && holdN() < HOLD && F.t > 0.3) { F.ph = 'sube'; F.t = 0; }
        } else {
          var u = clamp(F.t / 0.9, 0, 1), uu = u * u;
          bx = ob.x + (pos.x - ob.x) * uu; by = ob.y + (pos.y - ob.y) * uu; sc = 1 - uu * 0.92; a = 1 - uu * 0.3;
          seg(high, pos.x, pos.y, bx + Math.cos(F.ang) * H * 0.5 * sc, by + Math.sin(F.ang) * H * 0.5 * sc, 1.3 * sc + 0.3, null, FC[0], FC[1], FC[2], 0.45, 2);
          if (u >= 1) {
            var y = TREES[ob.type] || [1, 0.5], wood = Math.max(1, Math.round(y[0] * ob.s)), leaf = Math.round(y[1] * ob.s);
            var room = HOLD - holdN(); wood = Math.min(wood, room); leaf = Math.min(leaf, Math.max(0, room - wood));
            st.hold.madera += wood; st.hold.hojas += leaf; save();
            if (!(st.core && inZone(pos.x, pos.y))) toast('+' + wood + ' madera' + (leaf ? ', +' + leaf + ' hojas' : '') + ' (dron ' + holdN() + '/' + HOLD + ')');
            if (holdN() >= HOLD) toast('La bodega del dron está llena: vuelve a tu zona para descargar.');
            falls.splice(i, 1); continue;
          }
        }
        var cxp = bx + Math.cos(F.ang) * H * k * sc, cyp = by + Math.sin(F.ang) * H * k * sc;
        // sombra, tronco y copa (la copa se estira hacia donde cae)
        if (k < 0.95) quad(high, cxp + 0.6 * (1 - k), cyp + 0.7 * (1 - k), size * sc, size * sc, 0, AM.sombra, 0, 0, 0, 0.3 * (1 - k), 0);
        if (k > 0.05) seg(high, bx, by, cxp, cyp, ob.s * 0.9 * sc, AM.tronco, 1, 1, 1, a, 0);
        var uv = AM[ob.type + ob.v];
        if (uv) quad(high, cxp, cyp, size * sc * (1 - 0.25 * k), size * sc, F.ang, uv, 1, 1, 1, a, 0);
      }
    }
    function updProbes(dt, AM) {
      for (var i = probes.length - 1; i >= 0; i--) {
        var p = probes[i]; p.t += dt;
        if (p.t < 1.6) {
          var fl = 0.6 + 0.4 * Math.sin(time * 30);
          seg(high, pos.x, pos.y, p.x, p.y, 0.12, null, 0.55, 0.9, 1, 0.8 * fl, 2);
          for (var r = 0; r < 3; r++) { var ph = ((p.t * 1.4 + r / 3) % 1); quad(low, p.x, p.y, 0.6 + ph * 5, 0.6 + ph * 5, 0, null, 0.55, 0.9, 1, 0.8 * (1 - ph), 5); }
        } else {
          if (!p.res) { p.res = world.underground(p.x, p.y); showProbe(p); }
          if (p.t > 40) { probes.splice(i, 1); continue; }
          quad(low, p.x, p.y, 1.1, 1.1, 0, null, 0.55, 0.9, 1, 0.7 * clamp((40 - p.t) / 3, 0, 1), 5);
        }
      }
    }
    function level(v) { return v > 0.66 ? 'alto' : v > 0.33 ? 'medio' : v > 0.05 ? 'bajo' : 'nada'; }
    var probeCard = null;
    function showProbe(p) {
      var u = p.res, a = u.tierra, b = u.tierra + u.piedra;
      probeCard = {
        t: 'SONDA · X ' + Math.floor(p.x) + ' · Y ' + Math.floor(-p.y),
        l: ['Tierra endurecida: de 0 a ' + fmt(a) + ' m', 'Piedra: de ' + fmt(a) + ' a ' + fmt(b) + ' m', 'Piedra oscura: desde ' + fmt(b) + ' m',
          'Hierro en la piedra oscura: ' + level(u.hierro) + (u.hierro > 0.05 ? ' (' + Math.round(u.hierro * 100) + '%)' : ''),
          'Litio: ' + (u.litio > 0.3 ? 'una vetita' : u.litio > 0.02 ? 'rastros' : 'no hay')],
        until: time + 25
      };
      refreshUI(true);
    }

    // ================= Etapa 2: cantera por capas, rampa, agua, mortero, muros y puentes =================
    var bridgeSet = new Set(), wallSet = new Map(), pump = null, qa = null, qp = null, brA = null, brP = null, selQ = null;
    function payable(c, n) { for (var k in c) if ((st.inv[k] || 0) < c[k] * (n || 1)) return false; return true; }
    function pay(c, n, sign) { for (var k in c) st.inv[k] += -c[k] * (n || 1) * (sign || 1); }
    function costTxt(c, n) { var a = []; for (var k in c) a.push(c[k] * (n || 1) + ' ' + NAMES[k].toLowerCase()); return a.join(' + '); }
    function qAt(tx, ty) {
      for (var i = 0; i < st.q.length; i++) { var q = st.q[i]; if (tx >= q.x0 && ty >= q.y0 && tx < q.x0 + q.w && ty < q.y0 + q.h) return q; }
      return null;
    }
    function depthAt(tx, ty) { var q = qAt(tx, ty); return q ? q.dd[(ty - q.y0) * q.w + (tx - q.x0)] : 0; }
    function isRamp(tx, ty) { for (var i = 0; i < st.q.length; i++) { var r = st.q[i].r; if (r && r.p >= 1 && r.x === tx && r.y === ty) return true; } return false; }
    function rampTile(q, tx, ty) { return q.r && q.r.x === tx && q.r.y === ty; }
    // escalones como en las canteras de Egipto: el borde queda alto y cada anillo hacia adentro baja una capa más
    function maxD(q, i, j) { return Math.min(3, 1 + Math.min(i, j, q.w - 1 - i, q.h - 1 - j)); }
    function clearTile(tx, ty) { R.objectsNear(tx + 0.5, ty + 0.5, 0.75, []).forEach(function (ob) { if (Math.floor(ob.x) === tx && Math.floor(ob.y) === ty) R.removeObj(tx, ty); }); }
    function lineTiles(x0, y0, x1, y1) {
      var out = [], L = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)), seen = new Set();
      for (var k = 0; k <= L * 2; k++) { var t = L ? k / (L * 2) : 0, x = Math.round(x0 + (x1 - x0) * t), y = Math.round(y0 + (y1 - y0) * t), key = x + ',' + y; if (!seen.has(key)) { seen.add(key); out.push([x, y]); } }
      return out;
    }
    function rebuildBridges() {
      bridgeSet = new Set(); st.br.forEach(function (b) { if (b.p >= 1) lineTiles(b.x0, b.y0, b.x1, b.y1).forEach(function (t) { bridgeSet.add(t[0] + ',' + t[1]); }); });
      wallSet = new Map(); st.walls.forEach(function (w) { wallSet.set(w.x + ',' + w.y, w); });
    }
    function wet(tx, ty) { return world.tileInfo(tx + 0.5, ty + 0.5).water && !bridgeSet.has(tx + ',' + ty); }
    function solidObj(tx, ty) { var ob = R.objectsNear(tx + 0.5, ty + 0.5, 0.8, near); for (var i = 0; i < ob.length; i++) if (BLOCK.test(ob[i].type) && Math.floor(ob[i].x) === tx && Math.floor(ob[i].y) === ty) return TREES[ob[i].type] ? 'Hay un árbol: tálalo primero.' : 'Hay una roca en el lugar.'; return ''; }
    function nearCoreOrPanel(tx, ty, m) {
      if (!st.core) return false; var c = st.core, pp = panelPos(), x = tx + 0.5, y = ty + 0.5;
      return (Math.abs(x - c.x) < CORE_S / 2 + m && Math.abs(y - c.y) < CORE_S / 2 + m) || (Math.abs(x - pp.x) < LEAF_W * 1.5 + m && Math.abs(y - pp.y) < LEAF_H / 2 + m);
    }
    function nearMachine(tx, ty, m) { for (var i = 0; i < st.bld.length; i++) if (Math.hypot(st.bld[i].x - tx - 0.5, st.bld[i].y - ty - 0.5) < m) return true; return false; }
    function checkQuarry(r) {
      if (r.w < 2 || r.h < 2) return 'Muy chica: al menos 2 x 2.';
      if (r.w > QMAX || r.h > QMAX) return 'Muy grande: hasta ' + QMAX + ' x ' + QMAX + '.';
      if (st.q.length >= QN) return 'Ya tienes ' + QN + ' canteras.';
      for (var j = 0; j < r.h; j++) for (var i = 0; i < r.w; i++) {
        var tx = r.x0 + i, ty = r.y0 + j;
        if (!inZone(tx + 0.5, ty + 0.5)) return 'Una parte queda fuera de tu zona.';
        if (wet(tx, ty)) return 'Hay agua en el lugar.';
        if (qAt(tx, ty)) return 'Choca con otra cantera.';
        if (wallSet.has(tx + ',' + ty)) return 'Choca con un muro.';
        if (nearCoreOrPanel(tx, ty, 0.6)) return 'Choca con el núcleo o el panel.';
        if (nearMachine(tx, ty, 1.4)) return 'Hay una máquina encima.';
        var so = solidObj(tx, ty); if (so) return so;
      }
      return '';
    }
    function rectOf(a, b) { var x0 = Math.min(a[0], b[0]), y0 = Math.min(a[1], b[1]); return { x0: x0, y0: y0, w: Math.abs(a[0] - b[0]) + 1, h: Math.abs(a[1] - b[1]) + 1 }; }
    function confirmQuarry() {
      if (!qp) return; var why = checkQuarry(qp); if (why) { toast(why); return; }
      st.q.push({ x0: qp.x0, y0: qp.y0, w: qp.w, h: qp.h, dd: new Uint8Array(qp.w * qp.h), r: null });
      qp = null; qa = null; save(); toast('Cantera marcada. Pon una máquina a MINAR en el modo COMANDO.'); refreshUI(true);
    }
    function quarryInfo(q) {
      var n = [0, 0, 0, 0]; for (var i = 0; i < q.dd.length; i++) n[q.dd[i]]++;
      return 'Capa 1: ' + (n[1] + n[2] + n[3]) + ' · capa 2: ' + (n[2] + n[3]) + ' · capa 3: ' + n[3] + ' de ' + q.dd.length;
    }
    function dugAny(q) { for (var i = 0; i < q.dd.length; i++) if (q.dd[i]) return true; return false; }
    // rampa: en el borde de una cantera, mirando hacia afuera
    function placeRamp(tx, ty) {
      var q = qAt(tx, ty); if (!q) { toast('La rampa va en el borde de una cantera.'); return; }
      var i = tx - q.x0, j = ty - q.y0, d = null;
      if (j === 0) d = [0, -1]; else if (j === q.h - 1) d = [0, 1]; else if (i === 0) d = [-1, 0]; else if (i === q.w - 1) d = [1, 0];
      if (!d) { toast('La rampa va en el borde de la cantera, no en el medio.'); return; }
      var ox = tx + d[0], oy = ty + d[1];
      if (wet(ox, oy) || solidObj(ox, oy) || wallSet.has(ox + ',' + oy) || !inZone(ox + 0.5, oy + 0.5)) { toast('Afuera de ese borde no hay por dónde subir.'); return; }
      if (q.r) { if (q.r.p < 1 && q.r.x === tx && q.r.y === ty) { pay(COST2.rampa, 1, -1); q.r = null; toast('Rampa cancelada.'); save(); } else toast('Esta cantera ya tiene su rampa.'); return; }
      if (q.dd[j * q.w + i]) { toast('Ese borde ya está cavado: elige otro.'); return; }
      if (!payable(COST2.rampa)) { toast('La rampa cuesta ' + costTxt(COST2.rampa) + '. Haz mortero en el núcleo.'); return; }
      pay(COST2.rampa); q.r = { x: tx, y: ty, dx: d[0], dy: d[1], p: 0 }; clearTile(tx, ty); save();
      toast('Rampa planeada: el dron la arma con su proyector.'); refreshUI(true);
    }
    function tapWall(tx, ty) {
      var k = tx + ',' + ty, w = wallSet.get(k);
      if (w) { st.walls.splice(st.walls.indexOf(w), 1); wallSet.delete(k); if (w.p < 1) pay(COST2.muro, 1, -1); else st.inv.mortero += 1; save(); toast(w.p < 1 ? 'Muro cancelado.' : 'Muro quitado (recuperas 1 de mortero).'); return; }
      if (st.walls.length >= WALLS) { toast('Llegaste al máximo de muros.'); return; }
      var why = !inZone(tx + 0.5, ty + 0.5) ? 'Fuera de tu zona.' : wet(tx, ty) ? 'Hay agua.' : qAt(tx, ty) ? 'Ahí hay una cantera.' : nearCoreOrPanel(tx, ty, 0.2) ? 'Choca con el núcleo o el panel.' : nearMachine(tx, ty, 1.3) ? 'Hay una máquina.' : solidObj(tx, ty);
      if (why) { toast(why); return; }
      if (!payable(COST2.muro)) { toast('Cada muro cuesta ' + costTxt(COST2.muro) + '. Haz mortero en el núcleo.'); return; }
      pay(COST2.muro); w = { x: tx, y: ty, p: 0 }; st.walls.push(w); wallSet.set(k, w); clearTile(tx, ty); save();
    }
    function checkBridge(a, b) {
      var tiles = lineTiles(a[0], a[1], b[0], b[1]), L = tiles.length;
      if (L < 3) return { why: 'Muy corto.' };
      if (L > 12) return { why: 'Muy largo: hasta 12 casillas.' };
      if (world.tileInfo(a[0] + 0.5, a[1] + 0.5).water || world.tileInfo(b[0] + 0.5, b[1] + 0.5).water) return { why: 'Los dos extremos deben estar en tierra firme.', n: L };
      if (!inZone(a[0] + 0.5, a[1] + 0.5)) return { why: 'Debe empezar dentro de tu zona.', n: L };
      var w = 0; tiles.forEach(function (t) { if (world.tileInfo(t[0] + 0.5, t[1] + 0.5).water) w++; });
      if (!w) return { why: 'No cruza agua.', n: L };
      if (!payable(COST2.puenteTile, L)) return { why: 'Faltan materiales: ' + costTxt(COST2.puenteTile, L) + '.', n: L };
      return { why: '', n: L };
    }
    function confirmBridge() {
      if (!brA || !brP) return; var c = checkBridge(brA, brP); if (c.why) { toast(c.why); return; }
      pay(COST2.puenteTile, c.n); st.br.push({ x0: brA[0], y0: brA[1], x1: brP[0], y1: brP[1], p: 0 }); brA = brP = null; save();
      toast('Puente planeado: el dron lo arma con su proyector. Al terminarlo, tu zona cruza el río.'); refreshUI(true);
    }
    function tapWater(x, y) {
      if (!world.tileInfo(x, y).water) { toast('Toca el agua (un río, un lago o el mar).'); return; }
      if (Math.hypot(x - pos.x, y - pos.y) > PUMP_R) { toast('Acerca el dron al agua (alcance ' + PUMP_R + ' casillas).'); return; }
      if (holdN() >= HOLD) { toast('La bodega del dron está llena: descarga en tu zona.'); return; }
      pump = { x: x, y: y, t: 0, n: 0 };
    }
    function makePaja() { if (st.inv.hojas < 3) { toast('Necesitas 3 hojas para 1 de paja.'); return; } var n = Math.floor(st.inv.hojas / 3); st.inv.hojas -= n * 3; st.inv.paja += n; save(); toast('+' + n + ' de paja (secada en el núcleo).'); }
    function makeMortero() {
      var n = Math.min(Math.floor(st.inv.tierra / 2), st.inv.paja, st.inv.agua);
      if (n < 1) { toast('Mortero: 2 tierra + 1 paja + 1 agua.'); return; }
      st.inv.tierra -= n * 2; st.inv.paja -= n; st.inv.agua -= n; st.inv.mortero += n * 2; save(); toast('+' + n * 2 + ' de mortero.');
    }
    function updPump(dt) {
      if (!pump) return;
      if (Math.hypot(pump.x - pos.x, pump.y - pos.y) > PUMP_R + 1 || holdN() >= HOLD || pump.n >= 12) { if (pump.n) toast('+' + pump.n + ' de agua en el dron. Llévala a tu zona.'); pump = null; return; }
      pump.t += dt; if (pump.t >= 0.35) { pump.t = 0; pump.n++; st.hold.agua = (st.hold.agua || 0) + 1; save(); }
      var fl = 0.7 + 0.3 * Math.sin(time * 25);
      seg(high, pos.x, pos.y, pump.x, pump.y, 0.3, null, 0.35, 0.65, 1, 0.75 * fl, 2);
      quad(low, pump.x, pump.y, 1.2 + Math.sin(time * 6) * 0.2, 1.2 + Math.sin(time * 6) * 0.2, 0, null, 0.5, 0.8, 1, 0.8, 5);
    }
    // el proyector del dron arma rampas, muros y puentes (el más cercano primero)
    function updJobs(dt) {
      var best = null, bd = BUILD_RANGE, kind = '';
      st.q.forEach(function (q) { if (q.r && q.r.p < 1) { var d = Math.hypot(q.r.x + 0.5 - pos.x, q.r.y + 0.5 - pos.y); if (d < bd) { bd = d; best = q.r; kind = 'rampa'; } } });
      st.walls.forEach(function (w) { if (w.p < 1) { var d = Math.hypot(w.x + 0.5 - pos.x, w.y + 0.5 - pos.y); if (d < bd) { bd = d; best = w; kind = 'muro'; } } });
      st.br.forEach(function (b) { if (b.p < 1) { var d = Math.hypot(b.x0 + 0.5 - pos.x, b.y0 + 0.5 - pos.y); if (d < bd) { bd = d; best = b; kind = 'puente'; } } });
      if (!best) return;
      var T = kind === 'rampa' ? 4 : kind === 'muro' ? 1.5 : Math.max(3, lineTiles(best.x0, best.y0, best.x1, best.y1).length * 0.8);
      best.p = Math.min(1, best.p + dt / T);
      var tx, ty;
      if (kind === 'puente') { var f = best.p; tx = best.x0 + 0.5 + (best.x1 - best.x0) * f; ty = best.y0 + 0.5 + (best.y1 - best.y0) * f; } else { tx = best.x + 0.5; ty = best.y + 0.5; }
      seg(high, pos.x, pos.y, tx, ty, 0.12, null, FC[0], FC[1], FC[2], 0.85, 2);
      quad(high, tx, ty, 0.7, 0.7, 0, R.amap().brillo, FC[0], FC[1], FC[2], 0.9, 1);
      if (best.p >= 1) {
        if (kind === 'puente') { rebuildBridges(); if (st.core) makeZone(); toast('Puente listo: tu zona ahora cruza el río.'); }
        else if (kind === 'rampa') toast('Rampa lista: las máquinas ya pueden bajar a la cantera.');
        save(); refreshUI(true);
      }
    }
    // dibujar canteras (escalones), rampas, muros y puentes
    function drawStage2(AM, ctx) {
      var vx0 = ctx.cam.x - ctx.hw - 2, vx1 = ctx.cam.x + ctx.hw + 2, vy0 = ctx.cam.y - ctx.hh - 2, vy1 = ctx.cam.y + ctx.hh + 2;
      // puentes (sobre el agua)
      st.br.forEach(function (b) {
        var tl = lineTiles(b.x0, b.y0, b.x1, b.y1), ang = Math.atan2(b.y1 - b.y0, b.x1 - b.x0), n = tl.length, built = Math.floor(b.p * n + 1e-6);
        tl.forEach(function (t, k) {
          var cx = t[0] + 0.5, cy = t[1] + 0.5; if (cx < vx0 || cx > vx1 || cy < vy0 || cy > vy1) return;
          if (k < built || b.p >= 1) { quad(low, cx + 0.2, cy + 0.3, 1.15, 1.25, ang, AM.sombra, 0, 0, 0, 0.35, 0); quad(low, cx, cy, 1.15, 1.25, ang, AM.puente, 1, 1, 1, 1, 0); }
          else quad(low, cx, cy, 1.15, 1.25, ang, AM.puente, 0.35, 0.75, 1, 0.55, 4);
        });
      });
      // canteras
      st.q.forEach(function (q) {
        if (q.x0 + q.w < vx0 || q.x0 > vx1 || q.y0 + q.h < vy0 || q.y0 > vy1) return;
        var showOutline = mode === 'construir';
        for (var j = 0; j < q.h; j++) for (var i = 0; i < q.w; i++) {
          var d = q.dd[j * q.w + i], tx = q.x0 + i, ty = q.y0 + j, cx = tx + 0.5, cy = ty + 0.5;
          if (rampTile(q, tx, ty) || !d) continue;
          var sh = Math.pow(0.86, d - 1);
          quad(low, cx, cy, 1.02, 1.02, 0, AM['capa' + d], sh, sh, sh, 1, 0);
          // paredes del escalón donde el vecino está más alto (luz de arriba a la izquierda)
          var nb = [[0, -1, 0], [-1, 0, 1], [0, 1, 2], [1, 0, 3]];
          for (var s = 0; s < 4; s++) {
            var ni = i + nb[s][0], nj = j + nb[s][1];
            var nd = ni < 0 || nj < 0 || ni >= q.w || nj >= q.h ? 0 : rampTile(q, tx + nb[s][0], ty + nb[s][1]) ? d : q.dd[nj * q.w + ni];
            if (nd >= d) continue;
            var th = 0.16 * (d - nd) + 0.06, lit = s >= 2 ? 0.95 : 0.5, ex = nb[s][0] * (0.5 - th / 2), ey = nb[s][1] * (0.5 - th / 2);
            if (s % 2 === 0) quad(low, cx + ex, cy + ey, 1.02, th, 0, AM.pared, lit, lit, lit, 1, 0);
            else quad(low, cx + ex, cy + ey, 1.02, th, Math.PI / 2, AM.pared, lit, lit, lit, 1, 0);
            if (s < 2) { var sx = nb[s][0] * (0.5 - th - 0.12), sy = nb[s][1] * (0.5 - th - 0.12); quad(low, cx + sx, cy + sy, s % 2 ? 0.24 : 1.0, s % 2 ? 1.0 : 0.24, 0, null, 0, 0, 0, 0.3, 7); }
          }
        }
        if (showOutline) quad(low, q.x0 + q.w / 2, q.y0 + q.h / 2, q.w + 0.3, q.h + 0.3, 0, null, FC[0], FC[1], FC[2], selQ === q ? 0.9 : 0.35, 5);
        if (q.r) {
          var r = q.r, ang = Math.atan2(r.dx, -r.dy), rx = r.x + 0.5, ry = r.y + 0.5;
          if (r.p >= 1) { quad(low, rx, ry, 1.02, 1.1, ang, AM.rampa, 1, 1, 1, 1, 0); }
          else { quad(low, rx, ry, 1.02, 1.1, ang, AM.rampa, 0.35, 0.75, 1, 0.5 + 0.4 * r.p, 4); }
        }
      });
      // muros
      st.walls.forEach(function (w) {
        var cx = w.x + 0.5, cy = w.y + 0.5; if (cx < vx0 || cx > vx1 || cy < vy0 || cy > vy1) return;
        if (w.p >= 1) { quad(high, cx + 0.22, cy + 0.3, 1.08, 1.08, 0, AM.sombra, 0, 0, 0, 0.45, 0); quad(high, cx, cy, 1.04, 1.04, 0, AM.muro, 1, 1, 1, 1, 0); }
        else quad(high, cx, cy, 1.04, 1.04, 0, AM.muro, 0.35, 0.75, 1, 0.4 + 0.5 * w.p, 4);
      });
      // vistas previas
      if (mode === 'construir' && tool === 'cantera') {
        var pr = qp || (qa ? { x0: qa[0], y0: qa[1], w: 1, h: 1 } : null);
        if (pr) { var ok = qp && !qp.why; var col = !qp ? [1, 1, 1] : ok ? [0.35, 0.75, 1] : [1, 0.32, 0.3]; quad(low, pr.x0 + pr.w / 2, pr.y0 + pr.h / 2, pr.w, pr.h, 0, null, col[0], col[1], col[2], 0.95, 5); }
      }
      if (mode === 'construir' && tool === 'puente' && brA) {
        var e = brP || brA, cb = brP ? checkBridge(brA, brP) : null, colb = !cb ? [1, 1, 1] : !cb.why ? [0.35, 0.75, 1] : [1, 0.32, 0.3];
        lineTiles(brA[0], brA[1], e[0], e[1]).forEach(function (t) { quad(low, t[0] + 0.5, t[1] + 0.5, 1, 1, 0, null, colb[0], colb[1], colb[2], 0.8, 5); });
      }
    }

    // ---------- moverse: caminos para las máquinas (la rampa es la única entrada a la cantera) ----------
    function canStand(b, tx, ty) {
      if (b.inPit) return depthAt(tx, ty) > 0 || isRamp(tx, ty);
      if (wet(tx, ty) || wallSet.has(tx + ',' + ty)) return false;
      if (depthAt(tx, ty) > 0) return false;
      return true;
    }
    function bfs(q, fx, fy, gx, gy) {
      var W = q.w, H = q.h, idx = function (x, y) { return (y - q.y0) * W + (x - q.x0); };
      var ok = function (x, y) { if (x < q.x0 || y < q.y0 || x >= q.x0 + W || y >= q.y0 + H) return false; return rampTile(q, x, y) ? q.r.p >= 1 : q.dd[idx(x, y)] > 0; };
      if (!ok(fx, fy) || !ok(gx, gy)) return null;
      var prev = new Int16Array(W * H).fill(-1), seen = new Uint8Array(W * H), Q = [idx(fx, fy)]; seen[Q[0]] = 1;
      while (Q.length) {
        var c = Q.shift(), cx = q.x0 + c % W, cy = q.y0 + ((c / W) | 0);
        if (cx === gx && cy === gy) { var path = [], k = c; while (k !== idx(fx, fy)) { path.unshift({ x: q.x0 + k % W + 0.5, y: q.y0 + ((k / W) | 0) + 0.5 }); k = prev[k]; } return path; }
        [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) { var nx = cx + d[0], ny = cy + d[1]; if (!ok(nx, ny)) return; var ni = idx(nx, ny); if (seen[ni]) return; seen[ni] = 1; prev[ni] = c; Q.push(ni); });
      }
      return null;
    }
    // ¿el tramo cruza el rectángulo (agrandado en m)?
    function segHitsRect(ax, ay, bx, by, q, m) {
      var x0 = q.x0 - m, y0 = q.y0 - m, x1 = q.x0 + q.w + m, y1 = q.y0 + q.h + m;
      for (var k = 0; k <= 24; k++) { var t = k / 24, x = ax + (bx - ax) * t, y = ay + (by - ay) * t; if (x > x0 && x < x1 && y > y0 && y < y1) return true; }
      return false;
    }
    // rodear las canteras por afuera (hasta dos esquinas)
    function around(ax, ay, bx, by, skip) {
      var obs = st.q.slice();
      if (st.core) { var c0 = st.core, pp0 = panelPos(); obs.push({ x0: c0.x - CORE_S / 2, y0: c0.y - CORE_S / 2, w: CORE_S, h: CORE_S }); obs.push({ x0: pp0.x - LEAF_W * 1.5, y0: pp0.y - LEAF_H / 2, w: LEAF_W * 3, h: LEAF_H }); }
      for (var n = 0; n < obs.length; n++) {
        var q = obs[n]; if (q === skip || !segHitsRect(ax, ay, bx, by, q, 0.75)) continue;
        var m = 1.9, cs = [[q.x0 - m, q.y0 - m], [q.x0 + q.w + m, q.y0 - m], [q.x0 + q.w + m, q.y0 + q.h + m], [q.x0 - m, q.y0 + q.h + m]], best = null, bl = 1e9;
        for (var i = 0; i < 4; i++) {
          var c = cs[i];
          if (!segHitsRect(ax, ay, c[0], c[1], q, 0.75) && !segHitsRect(c[0], c[1], bx, by, q, 0.75)) { var L = Math.hypot(c[0] - ax, c[1] - ay) + Math.hypot(bx - c[0], by - c[1]); if (L < bl) { bl = L; best = [{ x: c[0], y: c[1] }]; } }
          for (var d = -1; d <= 1; d += 2) {
            var c2 = cs[(i + d + 4) % 4];
            if (!segHitsRect(ax, ay, c[0], c[1], q, 0.75) && !segHitsRect(c2[0], c2[1], bx, by, q, 0.75)) { var L2 = Math.hypot(c[0] - ax, c[1] - ay) + Math.hypot(c2[0] - c[0], c2[1] - c[1]) + Math.hypot(bx - c2[0], by - c2[1]); if (L2 < bl) { bl = L2; best = [{ x: c[0], y: c[1] }, { x: c2[0], y: c2[1] }]; } }
          }
        }
        return best || [];
      }
      return [];
    }
    // arma la lista de puntos para ir a (gx, gy); inside: el destino está dentro de la cantera
    function plan(b, gx, gy) {
      var gtx = Math.floor(gx), gty = Math.floor(gy), inside = depthAt(gtx, gty) > 0 || isRamp(gtx, gty);
      var q = inside ? qAt(gtx, gty) : (b.inPit ? qAt(Math.floor(b.x), Math.floor(b.y)) : null);
      if (!inside && !b.inPit) { return around(b.x, b.y, gx, gy, null).concat([{ x: gx, y: gy }]); }
      if (!q || !q.r || q.r.p < 1) return null;
      var r = q.r, outer = { x: r.x + 0.5 + r.dx * 1.4, y: r.y + 0.5 + r.dy * 1.4 }, rc = { x: r.x + 0.5, y: r.y + 0.5 };
      var btx = Math.floor(b.x), bty = Math.floor(b.y), p;
      if (inside && !b.inPit) { p = bfs(q, r.x, r.y, gtx, gty); if (!p) return null; return around(b.x, b.y, outer.x, outer.y, null).concat([outer, { x: rc.x, y: rc.y, enter: true }]).concat(p).concat([{ x: gx, y: gy }]); }
      if (inside && b.inPit) { p = bfs(q, btx, bty, gtx, gty); if (!p) return null; return p.concat([{ x: gx, y: gy }]); }
      p = bfs(q, btx, bty, r.x, r.y); if (!p) return null;
      return p.concat([{ x: outer.x, y: outer.y, exit: true }]).concat(around(outer.x, outer.y, gx, gy, null)).concat([{ x: gx, y: gy }]);
    }
    // avanza hacia (tx, ty); 'arrived', 'moving' o el nombre de lo que lo bloquea
    function drive(b, tx, ty, dt, tol) {
      var dx = tx - b.x, dy = ty - b.y, L = Math.hypot(dx, dy);
      if (L < (tol || 0.3)) return 'arrived';
      if (b.b <= 0) return 'batería';
      var want = Math.atan2(dy, dx) + Math.PI / 2, da = Math.atan2(Math.sin(want - b.a), Math.cos(want - b.a));
      var turn = clamp(da, -dt * 2.5, dt * 2.5); b.a += turn; b.wd = (b.wd || 0) + Math.abs(turn) * 0.7;
      if (Math.abs(da) > 0.3) return 'moving';
      var sp = Math.min(2.6 * dt, L), nx = b.x + Math.sin(b.a) * sp, ny = b.y - Math.cos(b.a) * sp;
      if (!b.inPit) {
        var la = Math.min(1.3, L), ax = nx + dx / L * la, ay = ny + dy / L * la, atx = Math.floor(ax), aty = Math.floor(ay);
        if (wet(atx, aty)) return 'agua';
        if (wallSet.has(atx + ',' + aty)) return 'un muro';
        if (nearCoreOrPanel(atx, aty, 0.1)) return 'el núcleo';
        if (depthAt(atx, aty) > 0 && !isRamp(atx, aty)) return 'el hoyo de la cantera';
        var ob = R.objectsNear(ax, ay, 0.8, near); for (var i = 0; i < ob.length; i++) if (BLOCK.test(ob[i].type)) return TREES[ob[i].type] ? 'un árbol' : 'una roca';
      }
      b.x = nx; b.y = ny; b.b = Math.max(0, b.b - sp * 0.0025); b.wd = (b.wd || 0) + sp; b.dr = (b.dr || 0) + sp * 0.6;
      if (Math.random() < dt * 16 * Q) {
        var wi = 4 + (Math.random() * 4 | 0), wp = lw(b, WHEELS[wi][0] * 1.05, WHEELS[wi][1] - 0.3), bk = { x: -Math.sin(b.a), y: Math.cos(b.a) };
        dust.push({ x: wp.x, y: wp.y, vx: bk.x * (1 + Math.random()) + (Math.random() - 0.5) * 1.2, vy: bk.y * (1 + Math.random()) + (Math.random() - 0.5) * 1.2, t: 0, life: 0.7 + Math.random() * 0.5, s: 0.35 + Math.random() * 0.35, c: 1 });
      }
      return 'moving';
    }
    // sigue el plan hacia (gx, gy)
    function goTo(b, gx, gy, dt, tol) {
      var key = gx.toFixed(2) + ',' + gy.toFixed(2);
      if (b.goal !== key || !b.path) { b.goal = key; b.path = plan(b, gx, gy); if (!b.path) { return 'no hay camino (falta una rampa lista)'; } }
      if (!b.path.length) return 'arrived';
      var w = b.path[0], last = b.path.length === 1, r = drive(b, w.x, w.y, dt, last ? tol : 0.35);
      if (r === 'arrived') { if (w.enter) b.inPit = true; if (w.exit) b.inPit = false; if (!w.side) b.detour = 0; b.path.shift(); return b.path.length ? 'moving' : 'arrived'; }
      // algo en el camino (muro, árbol, roca): probar a rodearlo por un costado
      if (r !== 'moving' && r !== 'batería' && !b.inPit && (b.detour || 0) < 4) {
        var hx = w.x - b.x, hy = w.y - b.y, hl = Math.hypot(hx, hy) || 1; hx /= hl; hy /= hl;
        for (var sd = 0; sd < 2; sd++) {
          var sg = ((b.detour || 0) + sd) % 2 ? -1 : 1, px = b.x - hy * sg * 2.2 + hx * 0.8, py = b.y + hx * sg * 2.2 + hy * 0.8;
          if (canStandOut(Math.floor(px), Math.floor(py))) { b.path.unshift({ x: px, y: py, side: true }); b.detour = (b.detour || 0) + 1; return 'moving'; }
        }
      }
      if (r !== 'moving') b.path = null;
      return r;
    }
    function faceTo(b, x, y, dt) {
      var want = Math.atan2(y - b.y, x - b.x) + Math.PI / 2, da = Math.atan2(Math.sin(want - b.a), Math.cos(want - b.a));
      var turn = clamp(da, -dt * 2.5, dt * 2.5); b.a += turn; b.wd = (b.wd || 0) + Math.abs(turn) * 0.7;
      return Math.abs(da) < 0.08;
    }
    // ---------- minar por capas ----------
    // casillas a las que se llega desde la rampa pasando por lo ya cavado
    function reachMask(q) {
      var m = new Uint8Array(q.w * q.h); if (!q.r || q.r.p < 1) return m;
      var s0 = (q.r.y - q.y0) * q.w + (q.r.x - q.x0), Q = [s0]; m[s0] = 1;
      while (Q.length) { var c = Q.pop(), ci = c % q.w, cj = (c / q.w) | 0;
        [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) { var ni = ci + d[0], nj = cj + d[1]; if (ni < 0 || nj < 0 || ni >= q.w || nj >= q.h) return; var n = nj * q.w + ni; if (m[n] || !q.dd[n]) return; m[n] = 1; Q.push(n); }); }
      return m;
    }
    function standFor(b, q, i, j, reach) {
      var tx = q.x0 + i, ty = q.y0 + j, d = q.dd[j * q.w + i];
      // desde adentro: una casilla vecina ya cavada (o la rampa), si la rampa está lista
      if (q.r && q.r.p >= 1) {
        var best = null, bd = 1e9;
        [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (o) {
          var nx = tx + o[0], ny = ty + o[1], ni = nx - q.x0, nj = ny - q.y0;
          if (ni < 0 || nj < 0 || ni >= q.w || nj >= q.h) return;
          if (!reach || !reach[nj * q.w + ni]) return;
          var dd = Math.hypot(nx + 0.5 - b.x, ny + 0.5 - b.y); if (dd < bd) { bd = dd; best = { x: nx + 0.5, y: ny + 0.5, inside: true }; }
        });
        if (best) return best;
      }
      // desde afuera: solo el borde, y solo la primera capa
      if (d > 0) return null;
      var opts = [];
      if (j === 0) opts.push([0, -1]); if (j === q.h - 1) opts.push([0, 1]); if (i === 0) opts.push([-1, 0]); if (i === q.w - 1) opts.push([1, 0]);
      var bs = null, bsd = 1e9;
      opts.forEach(function (o) {
        var sx = tx + 0.5 + o[0] * 1.55, sy = ty + 0.5 + o[1] * 1.55, stx = Math.floor(sx), sty = Math.floor(sy);
        if (!canStandOut(stx, sty)) return;
        var dd = Math.hypot(sx - b.x, sy - b.y); if (dd < bsd) { bsd = dd; bs = { x: sx, y: sy, inside: false }; }
      });
      return bs;
    }
    function canStandOut(tx, ty) { return !wet(tx, ty) && !wallSet.has(tx + ',' + ty) && !depthAt(tx, ty) && !solidObj(tx, ty) && !qAt(tx, ty) && !nearCoreOrPanel(tx, ty, 1.0); }
    function pickTarget(b, q) {
      var best = null, bs = 1e9, reach = reachMask(q);
      for (var j = 0; j < q.h; j++) for (var i = 0; i < q.w; i++) {
        var tx = q.x0 + i, ty = q.y0 + j, d = q.dd[j * q.w + i];
        if (rampTile(q, tx, ty) || d >= maxD(q, i, j)) continue;
        var stp = standFor(b, q, i, j, reach); if (!stp) continue;
        if (!stp.inside && b.inPit) { /* desde adentro preferimos lo de adentro */ }
        var score = d * 100 + Math.hypot(stp.x - b.x, stp.y - b.y) + (stp.inside !== !!b.inPit ? 8 : 0);
        if (score < bs) { bs = score; best = { i: i, j: j, stand: stp }; }
      }
      return best;
    }
    function nearestQuarry(b) { var best = null, bd = 1e9; st.q.forEach(function (q) { var d = Math.hypot(q.x0 + q.w / 2 - b.x, q.y0 + q.h / 2 - b.y); if (d < bd) { bd = d; best = q; } }); return best; }
    function unloadPoint() { return { x: st.core.x - 0.6, y: st.core.y + CORE_S / 2 + 1.7 }; }
    function mineStep(b, dt) {
      if (st.q.indexOf(b.mq) < 0) b.mq = nearestQuarry(b);
      var q = b.mq; if (!q) { b.st = 'quieta'; toast('Primero marca una cantera (modo CONSTRUIR).'); return; }
      if (b.b < 0.06) { b.st = 'cargar'; b.tt = null; toast('A la máquina le queda poca batería: va a cargarse.'); return; }
      var full = b.ln >= CAP;
      if (!full && (!b.tt || b.tt.q !== q || q.dd[b.tt.j * q.w + b.tt.i] >= maxD(q, b.tt.i, b.tt.j))) { var t = pickTarget(b, q); b.tt = t ? { q: q, i: t.i, j: t.j, stand: t.stand } : null; b.dig = 0; }
      if (full || (!b.tt && b.ln > 0)) {
        if (!st.core) { b.st = 'quieta'; return; }
        var up = unloadPoint(), r = goTo(b, up.x, up.y, dt, 0.6);
        if (r === 'arrived') unloadMachine(b);
        else if (r !== 'moving') { b.st = 'quieta'; toast('La máquina no puede llegar al núcleo: ' + r + '.'); }
        return;
      }
      if (!b.tt) { b.st = 'quieta'; toast(q.r && q.r.p >= 1 ? 'La cantera ya está cavada hasta la capa 3.' : 'Ya cavó el borde. Para bajar más, pon una RAMPA en el borde de la cantera.'); refreshUI(true); return; }
      var s = b.tt.stand, rr = goTo(b, s.x, s.y, dt, 0.25);
      if (rr === 'moving') return;
      if (rr !== 'arrived') { b.st = 'quieta'; b.tt = null; toast('La máquina se detuvo: ' + rr + '.'); refreshUI(true); return; }
      var tx = q.x0 + b.tt.i + 0.5, ty = q.y0 + b.tt.j + 0.5;
      if (!faceTo(b, tx, ty, dt)) return;
      // cavar: el taladro gira, sale polvo y el brazo recoge con la garra
      var nd = q.dd[b.tt.j * q.w + b.tt.i] + 1;
      b.dig = (b.dig || 0) + dt; b.dr = (b.dr || 0) + dt * 3; b.digging = true;
      if (Math.random() < dt * 20 * Q) { var tip = lw(b, (Math.random() - 0.5) * 0.6, 1.6); dust.push({ x: tip.x, y: tip.y, vx: (Math.random() - 0.5) * 2, vy: (Math.random() - 0.5) * 2, t: 0, life: 0.6, s: 0.4, c: nd === 1 ? 1 : 0 }); }
      b.armGo = { x: tx + Math.sin(time * 3) * 0.3, y: ty + Math.cos(time * 2.3) * 0.3 };
      if (b.dig >= DIG_T[nd]) {
        digDone(b, q, b.tt.i, b.tt.j, nd); b.dig = 0;
        b.armGo = null; b.tt = null;
      }
    }

    // ---------- manejar una máquina (doble toque) ----------
    var drv = null, drvDrill = false, lastTap = null;
    function startDrive(b) {
      drv = b; b.st = 'manual'; b.path = null; b.armGo = null; b.tt = null; drvDrill = false; sel = b; awaitMove = awaitArm = false;
      document.body.classList.add('m-maneja'); toast('Manejas la máquina: muévete con el joystick o WASD. VOLVER AL DRON para salir.'); refreshUI(true);
    }
    function stopDrive() {
      if (!drv) return; drv.st = 'quieta'; drv.armGo = null; drv = null; drvDrill = false;
      document.body.classList.remove('m-maneja'); save(); refreshUI(true);
    }
    // el tile delante del taladro y si se puede cavar a mano
    function frontDig(b) {
      var t = lw(b, 0, 1.55), tx = Math.floor(t.x), ty = Math.floor(t.y), q = qAt(tx, ty);
      if (!q || rampTile(q, tx, ty)) return null;
      var i = tx - q.x0, j = ty - q.y0, d = q.dd[j * q.w + i];
      if (d >= maxD(q, i, j)) return { q: q, i: i, j: j, why: d >= 3 ? 'Ya está en la capa 3.' : 'Escalón: cava primero lo de alrededor.' };
      if (!b.inPit && d > 0) return { q: q, i: i, j: j, why: 'Desde afuera solo se cava la primera capa: baja por la rampa.' };
      return { q: q, i: i, j: j, why: '' };
    }
    function manualAllowed(b, tx, ty, onRamp) {
      if (isRamp(tx, ty)) return true;
      var d = depthAt(tx, ty), out = !d && !wet(tx, ty) && !wallSet.has(tx + ',' + ty) && !nearCoreOrPanel(tx, ty, 0.1) && !solidObj(tx, ty);
      if (onRamp) return d > 0 || out;
      return b.inPit ? d > 0 : out;
    }
    // entrada del jugador mientras maneja: el joystick dice hacia dónde ir
    function driveInput(mx, my, turbo, dt) {
      var b = drv; if (!b) return null;
      if (b.p < 1 || st.bld.indexOf(b) < 0) { stopDrive(); return null; }
      var L = Math.hypot(mx, my);
      b.mv = 0;
      if (L > 0.15 && b.b > 0) {
        var want = Math.atan2(my, mx) + Math.PI / 2, da = Math.atan2(Math.sin(want - b.a), Math.cos(want - b.a));
        var turn = clamp(da, -dt * 2.8, dt * 2.8); b.a += turn; b.wd = (b.wd || 0) + Math.abs(turn) * 0.7;
        if (Math.abs(da) < 0.9) {
          var sp = (turbo ? 3.6 : 2.6) * Math.min(1, L) * dt * Math.max(0.2, Math.cos(da)), nx = b.x + Math.sin(b.a) * sp, ny = b.y - Math.cos(b.a) * sp;
          var f = lw({ x: nx, y: ny, a: b.a }, 0, 1.1), r = lw({ x: nx, y: ny, a: b.a }, 0, -1.1);
          var onR = isRamp(Math.floor(b.x), Math.floor(b.y)) || isRamp(Math.floor(nx), Math.floor(ny));
          if (manualAllowed(b, Math.floor(f.x), Math.floor(f.y), onR) && manualAllowed(b, Math.floor(r.x), Math.floor(r.y), onR)) {
            b.x = nx; b.y = ny; b.mv = sp / dt; b.b = Math.max(0, b.b - sp * 0.0025); b.wd = (b.wd || 0) + sp; b.dr = (b.dr || 0) + sp * 0.6;
            var ctx = Math.floor(b.x), cty = Math.floor(b.y);
            if (!isRamp(ctx, cty)) b.inPit = depthAt(ctx, cty) > 0;
            if (Math.random() < dt * 16 * Q) {
              var wi = 4 + (Math.random() * 4 | 0), wp = lw(b, WHEELS[wi][0] * 1.05, WHEELS[wi][1] - 0.3), bk = { x: -Math.sin(b.a), y: Math.cos(b.a) };
              dust.push({ x: wp.x, y: wp.y, vx: bk.x * (1 + Math.random()), vy: bk.y * (1 + Math.random()), t: 0, life: 0.8, s: 0.45, c: 1 });
            }
          } else if (!b.bumpT || time - b.bumpT > 2.5) { b.bumpT = time; toast(b.inPit ? 'Para salir de la cantera sube por la rampa.' : 'Hay algo en el camino.'); }
        }
      }
      // taladro a mano
      if (drvDrill) {
        var fd = frontDig(b);
        b.dr = (b.dr || 0) + dt * 3; b.digging = true;
        if (fd && !fd.why && b.ln < CAP && b.b > 0) {
          var nd = fd.q.dd[fd.j * fd.q.w + fd.i] + 1, tc = { x: fd.q.x0 + fd.i + 0.5, y: fd.q.y0 + fd.j + 0.5 };
          b.mdig = (b.mdig && b.mdig.k === fd.i + ',' + fd.j + ',' + nd) ? b.mdig : { k: fd.i + ',' + fd.j + ',' + nd, t: 0 };
          b.mdig.t += dt; b.armGo = { x: tc.x + Math.sin(time * 3) * 0.3, y: tc.y + Math.cos(time * 2.3) * 0.3 };
          if (Math.random() < dt * 20 * Q) { var tip = lw(b, (Math.random() - 0.5) * 0.6, 1.6); dust.push({ x: tip.x, y: tip.y, vx: (Math.random() - 0.5) * 2, vy: (Math.random() - 0.5) * 2, t: 0, life: 0.6, s: 0.4, c: nd === 1 ? 1 : 0 }); }
          if (b.mdig.t >= DIG_T[nd]) { digDone(b, fd.q, fd.i, fd.j, nd); b.mdig = null; b.armGo = null; }
        } else { b.armGo = null; if (fd && fd.why && (!b.digWhyT || time - b.digWhyT > 3)) { b.digWhyT = time; toast(fd.why); } else if (b.ln >= CAP && (!b.digWhyT || time - b.digWhyT > 3)) { b.digWhyT = time; toast('Carga llena: llévala cerca del núcleo para descargar.'); } }
      }
      // descargar al pasar cerca del núcleo
      if (b.ln > 0 && st.core && Math.hypot(b.x - st.core.x, b.y - st.core.y) < CORE_S / 2 + 3) unloadMachine(b);
      return b;
    }
    function unloadMachine(b) {
      var parts = []; for (var k in b.ld) if (b.ld[k]) { st.inv[k] += b.ld[k]; parts.push('+' + b.ld[k] + ' ' + NAMES[k].toLowerCase()); }
      b.ld = {}; b.ln = 0; save(); toast('La máquina dejó en el núcleo: ' + parts.join(', ') + '.'); refreshUI(true);
    }
    function digDone(b, q, i, j, nd) {
      var tx = q.x0 + i + 0.5, ty = q.y0 + j + 0.5;
      q.dd[j * q.w + i] = nd; b.b = Math.max(0, b.b - 0.01); clearTile(q.x0 + i, q.y0 + j);
      var u = world.underground(tx, ty), add = {};
      if (nd === 1) add.tierra = 3; else if (nd === 2) add.piedra = 2;
      else { add.oscura = 1; if (Math.random() < u.hierro * 1.3) add.hierro = 1 + (Math.random() < u.hierro * 0.5 ? 1 : 0); if (Math.random() < u.litio * 0.7) add.litio = 1; }
      for (var k2 in add) { b.ld[k2] = (b.ld[k2] || 0) + add[k2]; b.ln += add[k2]; }
      save();
    }

    // ---------- máquina minera ----------
    // local (lx a la derecha, ly hacia adelante) a mundo
    function lw(b, lx, ly) { var s = Math.sin(b.a), c = Math.cos(b.a); return { x: b.x + c * lx + s * ly, y: b.y + s * lx - c * ly }; }
    var WHEELS = [[-0.7, 0.78], [0.7, 0.78], [-0.7, 0.27], [0.7, 0.27], [-0.7, -0.24], [0.7, -0.24], [-0.7, -0.75], [0.7, -0.75]];
    // dibuja la máquina; ghost: plano (azul o rojo) con alfa; p: cuánto está armada
    function drawMachine(b, AM, ghost, gcol) {
      var dsh = ghost ? 1 : 1 - 0.12 * depthAt(Math.floor(b.x), Math.floor(b.y));
      var k = ghost ? 4 : 0, r = ghost ? gcol[0] : dsh, g = ghost ? gcol[1] : dsh, bl = ghost ? gcol[2] : dsh, al = ghost ? ghost : 1;
      if (!ghost) quad(high, b.x + 0.35, b.y + 0.45, 1.9, 2.6, b.a, AM.sombra, 0, 0, 0, 0.45, 0);
      var wf = AM['rueda' + (((b.wd || 0) * 7 | 0) % 3 + 3) % 3];
      for (var i = 0; i < 8; i++) { var w = lw(b, WHEELS[i][0], WHEELS[i][1]); quad(high, w.x, w.y, 0.56, 0.6, b.a, wf, r, g, bl, al, k); }
      quad(high, b.x, b.y, 2.2, 2.2, b.a, AM.minera, r, g, bl, al, k);
      var d = lw(b, 0, 1.25);
      quad(high, d.x, d.y, 0.95, 0.75, b.a, AM['taladro' + (((b.dr || 0) * 9 | 0) % 3 + 3) % 3], r, g, bl, al, k);
      // brazo mecánico atrás: gira en todas direcciones (dos tramos y una garra)
      var base = lw(b, 0, -0.68), t = b.armT || lw(b, 0, -1.9);
      if (!b.arm) b.arm = { x: t.x, y: t.y };
      var dx = b.arm.x - base.x, dy = b.arm.y - base.y, L = Math.hypot(dx, dy) || 0.001, maxL = ARM1 + ARM2 - 0.02;
      if (L > maxL) { dx *= maxL / L; dy *= maxL / L; L = maxL; }
      var ca = clamp((ARM1 * ARM1 + L * L - ARM2 * ARM2) / (2 * ARM1 * L), -1, 1), ang = Math.atan2(dy, dx) + Math.acos(ca) * (b.armS || 1);
      var el = { x: base.x + Math.cos(ang) * ARM1, y: base.y + Math.sin(ang) * ARM1 }, tip = { x: base.x + dx, y: base.y + dy };
      if (!ghost) { seg(high, base.x + 0.18, base.y + 0.24, el.x + 0.18, el.y + 0.24, 0.22, AM.sombra, 0, 0, 0, 0.25, 0); seg(high, el.x + 0.18, el.y + 0.24, tip.x + 0.18, tip.y + 0.24, 0.18, AM.sombra, 0, 0, 0, 0.25, 0); }
      quad(high, base.x, base.y, 0.5, 0.5, b.a, AM.torreta, r, g, bl, al, k);
      seg(high, base.x, base.y, el.x, el.y, 0.26, AM.brazo, r, g, bl, al, k);
      var ta = Math.atan2(tip.y - el.y, tip.x - el.x);
      quad(high, tip.x + Math.cos(ta) * 0.18, tip.y + Math.sin(ta) * 0.18, 0.55, 0.55, ta, AM[b.armShut ? 'garra1' : 'garra0'], r, g, bl, al, k);
      seg(high, el.x, el.y, tip.x, tip.y, 0.2, AM.brazo, r, g, bl, al, k);
      quad(high, el.x, el.y, 0.3, 0.3, ta, AM.torreta, r, g, bl, al, k);
    }
    function updArm(b, dt) {
      var base = lw(b, 0, -0.68), tgt;
      if (b.armGo) tgt = b.armGo;
      else if (b.st === 'mover' || b.st === 'cargar' || b.st === 'minar' || (b.st === 'manual' && b.mv > 0.1)) tgt = lw(b, 0.15, -1.25); // recogido mientras anda
      else { var s = time * 0.35 + b.x * 0.3; tgt = lw(b, Math.sin(s) * 0.9, -1.55 + Math.sin(s * 1.7) * 0.25); }
      if (!b.arm) b.arm = { x: tgt.x, y: tgt.y };
      var f = 1 - Math.exp(-dt * 3.2);
      b.arm.x += (tgt.x - b.arm.x) * f; b.arm.y += (tgt.y - b.arm.y) * f;
      // el codo se dobla hacia el lado de afuera
      var side = (tgt.x - base.x) * Math.cos(b.a) + (tgt.y - base.y) * Math.sin(b.a);
      b.armS = side >= 0 ? -1 : 1;
      b.armShut = b.armGo ? Math.hypot(b.arm.x - tgt.x, b.arm.y - tgt.y) < 0.08 : false;
    }
    function updMachine(b, dt, AM) {
      if (b.p < 1) {
        var d = Math.hypot(b.x - pos.x, b.y - pos.y);
        if (d < BUILD_RANGE && st.core) {
          b.p = Math.min(1, b.p + dt / 7);
          // proyector: un haz ancho y dos finos que recorren la máquina
          seg(high, pos.x, pos.y, b.x, b.y, 1.6, null, FC[0], FC[1], FC[2], 0.22, 2);
          for (var s = 0; s < 2; s++) {
            var sw = Math.sin(time * 3 + s * 2.1), ep = lw(b, sw * 0.8, (s ? 0.9 : -0.9) * Math.cos(time * 2 + s));
            seg(high, pos.x, pos.y, ep.x, ep.y, 0.1, null, FC[0], FC[1], FC[2], 0.85, 2);
            quad(high, ep.x, ep.y, 0.6, 0.6, 0, AM.brillo, FC[0], FC[1], FC[2], 0.9, 1);
          }
          if (b.p >= 1) { b.st = 'quieta'; toast('Máquina minera lista. Pásate al modo COMANDO para darle órdenes.'); o.audio && o.audio.blip && o.audio.blip('back'); save(); refreshUI(true); }
          else if (Math.random() < dt * 2) save();
        }
        drawMachine(b, AM, 0.9 * (1 - b.p) + 0.1, [0.35, 0.75, 1]);
        if (b.p > 0) drawMachine(b, AM, b.p, [1, 1, 1]);
        return;
      }
      // moverse
      b.ld = b.ld || {}; b.ln = b.ln || 0; if (b !== drv || !drvDrill) b.digging = false;
      if (b.st === 'mover' || b.st === 'cargar') {
        var gx = b.tx, gy = b.ty;
        if (b.st === 'cargar' && st.core) { var pp = panelPos(); gx = pp.x; gy = pp.y + LEAF_H / 2 + 1.5; }
        var r = goTo(b, gx, gy, dt, 0.4);
        if (r === 'arrived') { b.st = 'quieta'; b.path = null; save(); refreshUI(true); }
        else if (r === 'batería') { b.st = 'quieta'; toast('La máquina se quedó sin batería.'); refreshUI(true); }
        else if (r !== 'moving') { b.st = 'quieta'; b.path = null; toast('La máquina se detuvo: hay ' + r + ' en el camino.'); refreshUI(true); }
      } else if (b.st === 'minar') mineStep(b, dt);
      if (b.armGo && b.st !== 'quieta' && b.st !== 'minar' && b.st !== 'manual') b.armGo = null;
      updArm(b, dt);
      // cargarse con el panel
      if (st.core) { var p2 = panelPos(); b.chg = Math.hypot(b.x - p2.x, b.y - p2.y) < 3.6 && sun > 0.02 && b.b < 1 && unfold >= 1; if (b.chg) b.b = Math.min(1, b.b + dt * sun / 90); }
      drawMachine(b, AM, 0, null);
      if (b.chg) { var bp2 = lw(b, 0, -0.2); quad(high, bp2.x, bp2.y, 0.9, 0.9, 0, AM.brillo, 0.5, 0.85, 1, 0.4 + 0.3 * Math.sin(time * 4), 1); }
      if (sel === b) {
        quad(low, b.x, b.y, 3.4, 3.4, 0, null, FC[0], FC[1], FC[2], 0.95, 5);
        if (b.st === 'mover') { seg(low, b.x, b.y, b.tx, b.ty, 0.08, null, FC[0], FC[1], FC[2], 0.6, 2); quad(low, b.tx, b.ty, 1.2, 1.2, 0, null, FC[0], FC[1], FC[2], 0.9, 5); }
        if (awaitArm) { var ab = lw(b, 0, -0.68); quad(low, ab.x, ab.y, (ARM1 + ARM2) * 2, (ARM1 + ARM2) * 2, 0, null, 1, 0.6, 0.2, 0.7, 5); }
      }
    }

    // ---------- interfaz ----------
    function btn(label, fn, cls, dis) {
      var b = document.createElement('button'); b.textContent = label; if (cls) b.className = cls; if (dis) b.disabled = true;
      b.addEventListener('click', function (e) { e.stopPropagation(); fn(); o.audio && o.audio.blip && o.audio.blip('click'); refreshUI(true); });
      ['pointerdown', 'pointerup'].forEach(function (t) { b.addEventListener(t, function (e) { e.stopPropagation(); }); });
      return b;
    }
    // consejos: arriba, donde antes iba el nombre del bioma (los mensajes duran 4 s; las instrucciones, mientras valgan)
    function toast(t) { hintMsg = { t: String(t), until: time + 4.2 }; refreshHint(); }
    function refreshHint(card) {
      var el = $('gHint'); if (!el) return;
      if (card === undefined) card = cardData();
      var txt = hintMsg && time < hintMsg.until ? hintMsg.t : (card && card.h) || '';
      if (txt === hintKey) return;
      hintKey = txt; el.classList.toggle('on', !!txt);
      if (txt) $('gHintD').textContent = txt;
    }
    function setMode(m) {
      if (m === mode) return;
      mode = m; tool = null; bp = null; awaitMove = false; awaitArm = false; if (m !== 'comando') sel = sel === 'core' && m === 'construir' ? sel : null;
      document.querySelectorAll('#gMode button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-m') === m); });
      document.body.classList.toggle('m-vista', m === 'vista'); document.body.classList.toggle('m-construir', m === 'construir'); document.body.classList.toggle('m-comando', m === 'comando');
      hintMsg = null; refreshUI(true);
    }
    function setTool(t) { tool = tool === t ? null : t; bp = null; sel = null; qa = qp = null; brA = brP = null; selQ = null; if (pump && t !== 'agua') pump = null; if (tool === 'minera') bp = { x: Math.round((pos.x + 3) * 2) / 2, y: Math.round(pos.y * 2) / 2, a: 0 }; refreshUI(true); }
    function iconEl(k) {
      if (!icons) icons = {};
      if (icons[k] === undefined) { icons[k] = null; try { icons[k] = root.ExorSprites.icon(k, o.color, 72); } catch (e) {} }
      if (!icons[k]) return null;
      var c = document.createElement('canvas'); c.width = c.height = 72; c.className = 'bico';
      try { c.getContext('2d').drawImage(icons[k], 0, 0); } catch (e) {}
      return c;
    }
    function tile(key, label, fn, on, dis, prim) {
      var b = btn('', fn, 'btile' + (on ? ' on' : '') + (prim ? ' prim' : ''), dis);
      var im = iconEl(key); if (im) b.appendChild(im);
      var s = document.createElement('span'); s.textContent = label; b.appendChild(s);
      return b;
    }
    function refreshUI(force) {
      if (!$('gBuild')) return;
      // menú de construcción (abajo a la derecha)
      var tk = [mode, tool, loaded, !!drv, st && !!st.core, drop ? 1 : 0, st && canLift(), st && hasCost(COST.minera), st && RES.map(function (k) { return Math.floor(st.inv[k]); }).join(',') + ',' + holdN()].join('|');
      if (force || tk !== toolsKey) {
        toolsKey = tk; var bar = $('gBuild'); bar.innerHTML = '';
        if (mode === 'construir' && loaded && !drv) {
          var inv = document.createElement('div'); inv.className = 'gbinv';
          inv.innerHTML = RES.filter(function (k) { return st.inv[k] >= 1 || k === 'litio' || k === 'piezas' || k === 'mortero'; }).map(function (k) { return '<span><i class="ic-' + k + '"></i>' + NAMES[k] + ' <b>' + Math.floor(st.inv[k]) + '</b></span>'; }).join('') + '<span>Dron <b>' + holdN() + '/' + HOLD + '</b></span>';
          bar.appendChild(inv);
          var head = document.createElement('div'); head.className = 'gbsel';
          var HD = { talar: 'TALAR', sonda: 'SONDA', agua: 'AGUA <span>el dron la saca de un río</span>', cantera: 'CANTERA <span>marca dos esquinas</span>', rampa: 'RAMPA <span>' + costTxt(COST2.rampa) + '</span>', muro: 'MURO <span>' + costTxt(COST2.muro) + ' c/u</span>', puente: 'PUENTE <span>' + costTxt(COST2.puenteTile) + ' por casilla</span>', minera: 'MÁQUINA MINERA <span>' + COST.minera.piezas + ' piezas · ' + COST.minera.litio + ' litio</span>' };
          head.innerHTML = HD[tool] || (!st.core ? 'NÚCLEO <span>colgando del gancho</span>' : 'CONSTRUIR');
          bar.appendChild(head);
          var grid = document.createElement('div'); grid.className = 'gbgrid';
          if (!st.core) grid.appendChild(tile('nucleo', 'SOLTAR', dropCore, false, !!drop, true));
          else if (canLift()) grid.appendChild(tile('nucleo', 'LEVANTAR', liftCore, false, false, false));
          else grid.appendChild(tile('nucleo', 'NÚCLEO', function () { tool = null; bp = null; sel = 'core'; }, sel === 'core', false, false));
          grid.appendChild(tile('talar', 'TALAR', function () { setTool('talar'); }, tool === 'talar'));
          grid.appendChild(tile('sonda', 'SONDA', function () { setTool('sonda'); }, tool === 'sonda'));
          grid.appendChild(tile('agua', 'AGUA', function () { setTool('agua'); }, tool === 'agua'));
          grid.appendChild(tile('cantera', 'CANTERA', function () { setTool('cantera'); }, tool === 'cantera', !st.core));
          grid.appendChild(tile('rampa', 'RAMPA', function () { setTool('rampa'); }, tool === 'rampa', !st.q.length));
          grid.appendChild(tile('muro', 'MURO', function () { setTool('muro'); }, tool === 'muro', !st.core));
          grid.appendChild(tile('puente', 'PUENTE', function () { setTool('puente'); }, tool === 'puente', !st.core));
          grid.appendChild(tile('minera', 'MINERA', function () { setTool('minera'); }, tool === 'minera', !st.core));
          bar.appendChild(grid);
        }
      }
      // tarjeta (solo estado y botones) y consejo arriba
      var card = cardData(), show = card && ((card.b && card.b.length) || (card.l && card.l.length));
      var ck = show ? JSON.stringify([card.t, card.l, (card.b || []).map(function (x) { return x[0] + (x[2] ? 1 : 0); })]) : '';
      if (force || ck !== cardKey) {
        cardKey = ck; var el = $('gCard');
        el.classList.toggle('on', !!show); el.innerHTML = '';
        if (show) {
          if (card.t) { var h = document.createElement('div'); h.className = 'gct'; h.textContent = card.t; el.appendChild(h); }
          (card.l || []).forEach(function (l) { var p = document.createElement('div'); p.className = 'gcl'; p.textContent = l; el.appendChild(p); });
          if (card.b && card.b.length) { var a = document.createElement('div'); a.className = 'gca'; card.b.forEach(function (x) { a.appendChild(btn(x[0], x[1], x[3] || '', x[2])); }); el.appendChild(a); }
        }
      }
      refreshHint(card);
    }
    function probeShown() { return probeCard && time < probeCard.until; }
    function cardData() {
      if (!st) return null;
      if (!loaded) return { h: 'Cargando tu base…' };
      var rid = Object.keys(reqIn)[0];
      if (rid) { var rq = reqIn[rid]; return { t: 'SOLICITUD', l: [rq.n + (rq.f ? ' (' + rq.f + ')' : '') + ' quiere poner su núcleo en tu zona y juntar sus bases.', 'Cada uno guarda sus propios materiales.'], b: [['ACEPTAR', function () { answerReq(rid, true); }, false, 'prim'], ['RECHAZAR', function () { answerReq(rid, false); }]], h: 'Si no respondes en 30 segundos, cuenta como rechazo.' }; }
      if (drv) {
        var fd = frontDig(drv);
        return { t: 'MANEJANDO LA MÁQUINA', l: ['Batería ' + Math.round(drv.b * 100) + '% · carga ' + (drv.ln || 0) + '/' + CAP + (drv.inPit ? ' · en la cantera' : '')],
          b: [[drvDrill ? 'PARAR TALADRO' : 'TALADRO', function () { drvDrill = !drvDrill; if (!drvDrill) drv.armGo = null; }, false, drvDrill ? '' : 'prim'], ['BRAZO', function () { awaitArm = true; }], ['VOLVER AL DRON', stopDrive]],
          h: awaitArm ? 'Toca dónde debe llegar el brazo.' : drvDrill ? (fd ? (fd.why || 'Cavando… (capa ' + (fd.q.dd[fd.j * fd.q.w + fd.i] + 1) + ')') : 'Pon el taladro frente a una cantera para cavar.') : '' };
      }
      var pc = probeShown() ? { t: probeCard.t, l: probeCard.l, b: [['CERRAR', function () { probeCard = null; }]] } : null;
      if (mode === 'vista') return pc;
      if (mode === 'construir') {
        if (pc && tool === 'sonda') return pc;
        if (!st.core) return { h: 'El dron lleva tu núcleo colgando. Vuela hasta donde quieras tu base y toca SOLTAR.' };
        if (tool === 'talar') return { t: 'TALAR', b: [['MARCAR CERCANOS', markNear]], h: 'Toca árboles para marcarlos. El dron corta los que estén a menos de ' + CUT_RANGE + ' casillas.' };
        if (tool === 'sonda') return { h: 'Toca el suelo para ver qué hay abajo. Las piedras con óxido avisan que hay hierro.' };
        if (tool === 'agua') return { h: pump ? 'Sacando agua… (' + (st.hold.agua || 0) + ' en el dron)' : 'Toca un río, lago o el mar cerca del dron. Luego vuelve a tu zona para dejarla en el núcleo.' };
        if (tool === 'cantera') {
          if (selQ) return { t: 'CANTERA ' + selQ.w + ' x ' + selQ.h, l: [quarryInfo(selQ), 'Rampa: ' + (!selQ.r ? 'no tiene' : selQ.r.p < 1 ? 'armándose' : 'lista')],
            b: [['QUITAR', function () { st.q.splice(st.q.indexOf(selQ), 1); if (selQ.r && selQ.r.p < 1) pay(COST2.rampa, 1, -1); selQ = null; save(); }, dugAny(selQ) || (selQ.r && selQ.r.p >= 1)], ['CERRAR', function () { selQ = null; }]], h: 'Para cavarla, pon una máquina a MINAR en el modo COMANDO.' };
          if (qp) return { t: 'CANTERA ' + qp.w + ' x ' + qp.h, b: [['CONFIRMAR', confirmQuarry, !!qp.why, 'prim'], ['CANCELAR', function () { qa = qp = null; }]], h: qp.why || 'Lugar válido. Los bordes quedan como escalones: cuanto más adentro, más hondo (hasta 3 capas).' };
          return { h: qa ? 'Ahora toca la esquina opuesta.' : 'Toca una esquina de la cantera (o una cantera tuya para verla).' };
        }
        if (tool === 'rampa') return { h: 'Toca el borde de una cantera: por ahí bajarán las máquinas a las capas de abajo.' };
        if (tool === 'muro') return { h: 'Toca casillas para poner muros (' + costTxt(COST2.muro) + ' c/u). Toca un muro para quitarlo.' };
        if (tool === 'puente') {
          if (brA && brP) { var cb = checkBridge(brA, brP); return { t: 'PUENTE · ' + (cb.n || 0) + ' casillas', l: [cb.n ? 'Cuesta ' + costTxt(COST2.puenteTile, cb.n) : ''], b: [['CONFIRMAR', confirmBridge, !!cb.why, 'prim'], ['CANCELAR', function () { brA = brP = null; }]], h: cb.why || 'Al terminarlo, tu zona de construcción cruza al otro lado.' }; }
          return { h: brA ? 'Ahora toca la otra orilla.' : 'Toca la orilla donde empieza el puente (dentro de tu zona).' };
        }
        if (tool === 'minera') {
          var ok = bp && bp.ok;
          return { b: [['CONFIRMAR', confirmBp, !ok, 'prim'], ['GIRAR', function () { if (bp) bp.a = (bp.a + Math.PI / 2) % (Math.PI * 2); }, !bp], ['CANCELAR', function () { tool = null; bp = null; }]],
            h: !bp ? 'Toca el suelo donde quieres la máquina.' : ok ? 'Lugar válido: confirma para armarla.' : (bp.why || 'Lugar no válido.') };
        }
        if (sel === 'core') return coreCard();
        return { h: hasCost(COST.minera) ? 'Elige qué hacer en el menú de construcción.' : '' };
      }
      // comando
      if (sel === 'core') return coreCard();
      if (sel && sel.k === 'minera') {
        var stt = sel.p < 1 ? 'En construcción (' + Math.round(sel.p * 100) + '%)' : sel.st === 'mover' ? 'En camino' : sel.st === 'cargar' ? 'Yendo al panel solar' : sel.chg ? 'Cargándose con el panel' : 'Quieta';
        if (awaitMove) return { t: 'MÁQUINA MINERA', b: [['CANCELAR', function () { awaitMove = false; }]], h: 'Toca el suelo a donde debe ir.' };
        if (awaitArm) return { t: 'MÁQUINA MINERA', b: [['CANCELAR', function () { awaitArm = false; }]], h: 'Toca dónde debe llegar el brazo (el círculo naranja es su alcance).' };
        if (sel.st === 'minar') stt = sel.ln >= CAP ? 'Llevando lo cavado al núcleo' : sel.digging ? 'Cavando' : 'Minando';
        return { t: 'MÁQUINA MINERA', l: ['Batería ' + Math.round(sel.b * 100) + '% · ' + stt, 'Carga ' + (sel.ln || 0) + '/' + CAP],
          b: [['MINAR', function () { sel.st = 'minar'; sel.mq = null; sel.tt = null; sel.path = null; sel.armGo = null; }, sel.p < 1 || !st.q.length, 'prim'], ['MOVER', function () { awaitMove = true; awaitArm = false; }, sel.p < 1], ['BRAZO', function () { awaitArm = true; awaitMove = false; }, sel.p < 1], ['CARGAR', function () { sel.st = 'cargar'; sel.armGo = null; sel.path = null; }, sel.p < 1 || !st.core], ['QUIETA', function () { sel.st = 'quieta'; sel.armGo = null; sel.path = null; }, sel.p < 1]] };
      }
      return { h: 'Toca una de tus máquinas para darle órdenes.' };
    }
    function coreCard() {
      var have = RES.filter(function (k) { return st.inv[k] >= 1; }).map(function (k) { return NAMES[k] + ' ' + Math.floor(st.inv[k]); }).join(' · ');
      var b = [['PAJA', makePaja, st.inv.hojas < 3], ['MORTERO', makeMortero, st.inv.tierra < 2 || st.inv.paja < 1 || st.inv.agua < 1]];
      if (canLift()) b.push(['LEVANTAR', liftCore]); b.push(['CERRAR', function () { sel = null; }]);
      return { t: 'NÚCLEO', l: ['Panel solar: ' + Math.round(sun * 100) + '% (' + solarTxt + ')', 'Zona: radio ' + ZR + (zone ? ' · ' + zone.tiles + ' casillas libres' : ''), have || 'Sin materiales'], b: b,
        h: 'Paja: 3 hojas → 1. Mortero: 2 tierra + 1 paja + 1 agua → 2. El cemento llega después.' };
    }
    function markNear() {
      var list = R.objectsNear(pos.x, pos.y, CUT_RANGE, near).filter(function (t) { return TREES[t.type]; });
      list.sort(function (a, b) { return Math.hypot(a.x - pos.x, a.y - pos.y) - Math.hypot(b.x - pos.x, b.y - pos.y); });
      var n = 0; for (var i = 0; i < list.length && n < 12; i++) { var k = Math.floor(list[i].x) + ',' + Math.floor(list[i].y); if (!marks.has(k)) { marks.set(k, list[i]); n++; } }
      toast(n ? n + ' árboles marcados.' : 'No hay árboles cerca del dron.');
    }

    mode = ''; setMode('vista');
    load();
    return {
      update: update, tap: tap, setMode: setMode, mode: function () { return mode; },
      speedMul: function () { return st && loaded && !st.core ? 0.72 : 1; },
      core: function () { return st && st.core; }, zone: function () { return zone; }, _st: function () { return st; }, _world: world,
      flush: function () { dirty = true; flush(); },
      driving: function () { return drv; }, driveInput: driveInput, stopDrive: stopDrive,
      dispose: function () { stopDrive(); dirty = true; flush(); if (Net) Net.stop(); ['m-vista', 'm-construir', 'm-comando'].forEach(function (c) { document.body.classList.remove(c); }); var hn = $('gHint'); if (hn) hn.classList.remove('on'); }
    };
  }

  root.ExorBase = { create: create, TREES: TREES, COST: COST, KIT: KIT };
})(window);
