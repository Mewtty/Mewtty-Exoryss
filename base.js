// Exoryss · tu base: el núcleo que el dron lleva colgando, la zona de construcción, talar árboles,
// la sonda y la primera máquina (armada por el proyector del dron, conectada a su mente colmena).
// Todo se dibuja con la capa "ovl" de world.js (un solo programa, dos tandas por cuadro).
(function (root) {
  'use strict';
  // madera y hojas por cada casilla de tamaño del árbol
  var TREES = { pinoNieve: [1.6, 1.0], pino: [1.6, 1.1], roble: [2.0, 1.6], arbolPantano: [1.6, 1.5], acacia: [1.4, 1.0], palmera: [1.4, 1.4], ceiba: [2.2, 1.8], arbolMuerto: [1.4, 0] };
  // rocas sueltas: el dron las pica y la máquina las saca al preparar una cantera (piedra; la de hierro da hierro)
  var ROCK = /^roca/, QMIN = 6;
  function rockYield(ob) { var s = ob.s || 1, iron = ob.type === 'rocaHierro'; return iron ? { hierro: Math.max(1, Math.round(1.6 * s)), piedra: 1 } : { piedra: Math.max(2, Math.round(3 * s)) }; }
  var BLOCK = /pino|roble|ceiba|acacia|palmera|arbolPantano|arbolMuerto|cactus|roca|hielo|cristal|fumarola/;
  var COST = { minera: { piezas: 12, litio: 4 } };
  var KIT = { madera: 0, hojas: 0, litio: 6, piezas: 12 };
  var ZR = 16, HOLD = 40, CUT_RANGE = 9, PULL_RANGE = 11, PROBE_RANGE = 14, BUILD_RANGE = 13;
  var NAMES = { madera: 'Madera', hojas: 'Hojas', paja: 'Paja', agua: 'Agua', tierra: 'Tierra', piedra: 'Piedra', oscura: 'Piedra oscura', hierro: 'Hierro', litio: 'Litio', piezas: 'Piezas', mortero: 'Cemento' };
  var RES = ['madera', 'hojas', 'paja', 'agua', 'tierra', 'piedra', 'oscura', 'hierro', 'litio', 'piezas', 'mortero'];
  // etapa 2: costos y tiempos
  var COST2 = { rampa: { mortero: 4 }, muro: { mortero: 2 }, puenteTile: { mortero: 2 }, lanzadera: { piedra: 30, mortero: 10, piezas: 4 } };
  var QMAX = 12, QN = 4, WALLS = 200, PUMP_R = 7.5;
  // Tipos de máquina minera. Cada máquina nueva es una entrada más: la IA, los caminos y los efectos son los mismos.
  //  cap: carga máxima · speed: casillas por segundo · turn: giro (rad/s) · stripSpeed: velocidad al quitar pasto
  //  drainMove: batería por casilla andada · drainDig: batería por casilla cavada · charge: carga por segundo a pleno sol
  //  digTime: segundos por casilla en cada capa · creep: cuánto avanza mientras cava una casilla · lane: casillas a lo ancho
  var WALLC = [null, [1, 0.8, 0.6], [0.82, 0.82, 0.86], [0.5, 0.5, 0.56]];
    var MACHINES = {
    minera: { name: 'Máquina minera', cap: 48, speed: 2.6, turn: 2.5, stripSpeed: 0.55, drainMove: 0.0012, drainDig: 0.004, charge: 1 / 90, digTime: [0, 2.5, 4, 5.5], creep: 1.0, back: 0.75, lane: 2 }
  };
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
    var R = o.R, world = o.world, FC = rgb(o.color || '#8dff9e'), fi = o.fi | 0, season = o.season | 0;
    var Net = o.net && o.net.base ? o.net.base : null;
    var $ = function (id) { return document.getElementById(id); };
    var low = batch(), high = batch(), ovl = { low: low, high: high };
    var st = null, loaded = false, dirty = false, saveT = 0, src = 'local', saveOff = false;
    var mode = 'vista', tool = null, sel = null, bp = null, awaitMove = false, awaitArm = false;
    var hook = { x: 0, y: 0, vx: 0, vy: 0, init: false }, drop = null;
    var marks = new Map(), cut = null, falls = [], probes = [], dust = [], zone = null, toastT = 0;
    var shakeAmt = 0, unfold = 1, Q = o.q === 'baja' ? 0.3 : o.q === 'media' ? 0.6 : 1, hintMsg = null, hintKey = '', icons = null;
    var near = [], lastChunk = '', time = 0, uiT = 0, cardKey = '', toolsKey = '', invKey = '';
    var pos = { x: 0, y: 0 }, view = { zoom: 30, zMin: 10 }, sun = 1, solarTxt = '';

    // ---------- guardar y cargar ----------
    function fresh() { var inv = {}; RES.forEach(function (k) { inv[k] = KIT[k] || 0; }); return { v: 1, sn: season, core: null, inv: inv, hold: { madera: 0, hojas: 0, agua: 0, piedra: 0, hierro: 0 }, bld: [], q: [], walls: [], br: [], j: [], pad: null }; }
    function parse(txt) {
      try {
        var s = JSON.parse(txt); if (!s || s.v !== 1 || (s.sn | 0) !== season) return null;
        s.inv = s.inv || {}; s.hold = s.hold || {}; s.bld = Array.isArray(s.bld) ? s.bld.slice(0, 40) : [];
        RES.forEach(function (k) { s.inv[k] = Math.max(0, +s.inv[k] || 0); });
        ['madera', 'hojas', 'agua', 'piedra', 'hierro'].forEach(function (k) { s.hold[k] = Math.max(0, +s.hold[k] || 0); });
        s.bld.forEach(function (b) { b.ld = b.ld || {}; b.ln = 0; for (var k in b.ld) b.ln += b.ld[k]; });
        s.q = (Array.isArray(s.q) ? s.q : []).slice(0, QN).filter(function (q) { return q && q.w >= 2 && q.h >= 2 && q.w <= QMAX && q.h <= QMAX; }).map(function (q) {
          var dd = new Uint8Array(q.w * q.h), d = String(q.d || ''); for (var i = 0; i < dd.length; i++) dd[i] = Math.min(3, +d.charAt(i) || 0);
          var n2 = q.w * q.h, sp = new Uint8Array(n2), rs = new Uint8Array(n2), sps = String(q.sp || ''), rss = String(q.rs || '');
          for (var k = 0; k < n2; k++) { sp[k] = sps.charAt(k) === '1' ? 1 : 0; rs[k] = Math.min(3, +rss.charAt(k) || 0); }
          return { x0: q.x0 | 0, y0: q.y0 | 0, w: q.w | 0, h: q.h | 0, dd: dd, sp: sp, rs: rs, heap: +q.heap || 0, lc: Array.isArray(q.lc) && q.lc.length === 2 ? [q.lc[0] & 3, q.lc[1] & 1] : null, mr: (Array.isArray(q.mr) ? q.mr : []).filter(function (m) { return m && typeof m.i === 'number'; }).slice(0, 20) };
        });
        s.pad = s.pad && typeof s.pad.x === 'number' && typeof s.pad.y === 'number' ? { x: s.pad.x | 0, y: s.pad.y | 0, p: Math.min(1, Math.max(0, +s.pad.p || 0)) } : null;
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
      st.bld.forEach(function (b) { b.st = b.p >= 1 ? 'quieta' : 'armando'; });
      st.q.forEach(function (q) { for (var i = 0; i < q.dd.length; i++) if (q.dd[i] || q.sp[i]) clearTile(q.x0 + i % q.w, q.y0 + ((i / q.w) | 0)); });
      rebuildBridges();
      if (st.core) makeZone();
      if (st.pad) for (var pj = 0; pj < 2; pj++) for (var pi = 0; pi < 2; pi++) clearTile(st.pad.x + pi, st.pad.y + pj);
      if (root.ExorHQ) { root.ExorHQ.setPad(!!(st.pad && st.pad.p >= 1)); root.ExorHQ.sync(); }
      hook.init = false; refreshUI(true);
    }
    function save() { dirty = true; }
    function flush() {
      if (!dirty || !st || saveOff) return; dirty = false;
      var copy = { v: 1, sn: season, core: st.core, inv: st.inv, hold: st.hold, pad: st.pad ? { x: st.pad.x, y: st.pad.y, p: +st.pad.p.toFixed(3) } : null, bld: st.bld.map(function (b) { return { k: b.k, x: +b.x.toFixed(2), y: +b.y.toFixed(2), a: +(b.a || 0).toFixed(2), p: +b.p.toFixed(3), b: +b.b.toFixed(3), ld: b.ld || {} }; }),
        q: st.q.map(function (q) { return { x0: q.x0, y0: q.y0, w: q.w, h: q.h, d: Array.prototype.join.call(q.dd, ''), sp: Array.prototype.join.call(q.sp, ''), rs: Array.prototype.join.call(q.rs, ''), heap: q.heap || 0, lc: q.lc || null, mr: q.mr.map(function (m) { return { i: m.i, j: m.j, p: +m.p.toFixed(3) }; }) }; }),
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
    var cutKey = season ? 'exoryss_cut1_s' + season : 'exoryss_cut1';
    var localCuts = (function () { try { return JSON.parse(localStorage.getItem(cutKey) || '[]'); } catch (e) { return []; } })();
    localCuts.forEach(function (k) { var m = /^(-?\d+),(-?\d+)$/.exec(k); if (m) R.removeObj(+m[1], +m[2]); });
    function cutTree(tx, ty) {
      R.removeObj(tx, ty);
      if (Net && Net.uid()) Net.cut(tx, ty);
      localCuts.push(tx + ',' + ty); if (localCuts.length > 3000) localCuts.splice(0, localCuts.length - 3000);
      try { localStorage.setItem(cutKey, JSON.stringify(localCuts)); } catch (e) {}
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
        if (awaitMove && sel) { sel.tx = x; sel.ty = y; sel.st = 'mover'; sel.armGo = null; sel.job = null; sel.path = null; awaitMove = false; toast('En camino.'); refreshUI(true); return; }
        if (awaitArm && sel && sel.k) {
          var ab = lw(sel, 0, -0.68), ax = x - ab.x, ay = y - ab.y, aL = Math.hypot(ax, ay), mx = ARM1 + ARM2 - 0.05;
          if (aL > mx) { ax *= mx / aL; ay *= mx / aL; }
          if (aL < 0.35) { ax *= 0.35 / (aL || 1); ay *= 0.35 / (aL || 1); }
          sel.st = 'quieta'; sel.armGo = { x: ab.x + ax, y: ab.y + ay }; awaitArm = false; refreshUI(true); return;
        }
        var best = null, bd = 2.2;
        st.bld.forEach(function (b) { var d = Math.hypot(b.x - x, b.y - y); if (d < bd) { bd = d; best = b; } });
        sel = best; if (!best && st.core && Math.hypot(st.core.x - x, st.core.y - y) < 2.4) sel = 'core'; if (!sel && onPad(x, y)) sel = 'pad';
        if (!sel) toast('Toca una de tus máquinas para darle órdenes.');
        refreshUI(true); return;
      }
      // construir
      if (tool === 'talar') {
        var list = R.objectsNear(x, y, 2.2, near), pick = null, pd = 9;
        for (var i = 0; i < list.length; i++) { var t = list[i]; if (!TREES[t.type] && !ROCK.test(t.type)) continue; var d = Math.hypot(t.x - x, t.y - y); if (d < pd) { pd = d; pick = t; } }
        if (!pick) { toast('Ahí no hay un árbol ni una roca.'); return; }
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
        if (growQ) { var g0 = growQ; qp = rectOf([Math.min(g0.x0, tx), Math.min(g0.y0, ty)], [Math.max(g0.x0 + g0.w - 1, tx), Math.max(g0.y0 + g0.h - 1, ty)]); qp.why = checkQuarry(qp, g0); refreshUI(true); return; }
        if (hq && !qa) { selQ = hq; qp = null; refreshUI(true); return; }
        selQ = null;
        if (!qa || qp) { qa = [tx, ty]; qp = null; } else { qp = rectOf(qa, [tx, ty]); qp.why = checkQuarry(qp); }
        refreshUI(true); return;
      }
      if (tool === 'rampa') { placeRamp(tx, ty); refreshUI(true); return; }
      if (tool === 'muro') { tapWall(tx, ty); refreshUI(true); return; }
      if (tool === 'lanzadera') { placePad(tx, ty); refreshUI(true); return; }
      if (tool === 'borrar') { markAt(x, y); refreshUI(true); return; }
      if (tool === 'puente') { if (!brA || brP) { brA = [tx, ty]; brP = null; } else brP = [tx, ty]; refreshUI(true); return; }
      if (tool === 'agua') { tapWater(x, y); refreshUI(true); return; }
      // sin herramienta: tocar el núcleo o la lanzadera muestra su información
      if (st.core && Math.hypot(st.core.x - x, st.core.y - y) < 2.4) { sel = 'core'; refreshUI(true); return; }
      if (onPad(x, y)) { sel = 'pad'; refreshUI(true); }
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
        if (sel === 'core') outlineRect({ x0: c.x - CORE_S / 2 - 0.15, y0: c.y - CORE_S / 2 - 0.15, w: CORE_S + 0.3, h: CORE_S + 0.3 }, FC, 1, 0.12);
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
      drawRemote(AM, ctx, dt); drawStage2(AM, ctx); drawPad(AM); updRocket(dt, AM); updDel(dt); updJobs(dt);
      if (delRect) { var ra = delRect.a, rb = delRect.b, rx0 = Math.floor(Math.min(ra.x, rb.x)), ry0 = Math.floor(Math.min(ra.y, rb.y)), rw = Math.floor(Math.max(ra.x, rb.x)) - rx0 + 1, rh = Math.floor(Math.max(ra.y, rb.y)) - ry0 + 1; quad(high, rx0 + rw / 2, ry0 + rh / 2, rw, rh, 0, null, 1, 0.25, 0.2, 0.18, 7); outlineRect({ x0: rx0, y0: ry0, w: rw, h: rh }, [1, 0.3, 0.25], 1, 0.12); } updPump(dt); joinTick();
      // máquinas
      st.bld.forEach(function (b) { updMachine(b, dt, AM); });
      drawDigFaces(AM);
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
      if (dust.length > 500) dust.splice(0, dust.length - 500);
      for (var di = dust.length - 1; di >= 0; di--) {
        var p = dust[di]; p.t += dt; if (p.t > p.life) { dust.splice(di, 1); continue; }
        p.x += p.vx * dt; p.y += p.vy * dt;
        var lf = p.t / p.life;
        if (p.k === 'terron' || p.k === 'piedra') {
          // terrones y piedritas: saltan, caen y rebotan una vez
          p.vz -= 9 * dt; p.z += p.vz * dt; if (p.z < 0) { p.z = 0; p.vz = -p.vz * 0.3; p.vx *= 0.5; p.vy *= 0.5; }
          var gcol = p.k === 'piedra' ? 0.55 : 0.34;
          quad(high, p.x + p.z * 0.2, p.y + p.z * 0.25, p.s, p.s, 0, null, 0, 0, 0, 0.3 * (1 - lf), 7);
          quad(high, p.x, p.y - p.z, p.s, p.s, 0, null, gcol * (p.k === 'piedra' ? 1 : 1.25), gcol, gcol * (p.k === 'piedra' ? 1.05 : 0.7), 1 - lf * lf, 7);
          continue;
        }
        if (p.k === 'chispa') { quad(high, p.x, p.y, p.s * (1 - lf), p.s * (1 - lf), 0, AM.brillo, 1, 0.75, 0.3, 1, 1); continue; }
        if (p.k === 'brillo') { var gl2 = Math.sin(lf * Math.PI); quad(high, p.x, p.y, p.s * gl2, p.s * gl2, time * 3, AM.brillo, 1, 0.82, 0.45, 0.9, 1); continue; }
        if (p.k === 'arco') { // terrón en arco del frente a la tolva
          p.x = p.x0 + (p.x1 - p.x0) * lf; p.y = p.y0 + (p.y1 - p.y0) * lf; var zz = Math.sin(lf * Math.PI) * 0.55, gc = p.m === 'oscura' ? 0.26 : p.m === 'piedra' ? 0.55 : 0.34;
          quad(high, p.x + zz * 0.2, p.y + zz * 0.25, p.s, p.s, 0, null, 0, 0, 0, 0.25, 7); quad(high, p.x, p.y - zz, p.s, p.s, 0, null, gc * (p.m === 'terron' ? 1.25 : 1), gc, gc * (p.m === 'terron' ? 0.7 : 1.05), 1, 7); continue;
        }
        if (p.k === 'barro') { p.vz -= 9 * dt; p.z += p.vz * dt; if (p.z < 0) { p.z = 0; p.vx = p.vy = 0; } quad(high, p.x, p.y - p.z, p.s * (p.z > 0 ? 1 : 1.8), p.s * (p.z > 0 ? 1 : 1.2), 0, null, 0.22, 0.15, 0.08, 0.85 * (1 - lf * lf), 7); continue; }
        if (p.k === 'nube') { p.vx += (WIND.x - p.vx) * dt * 0.5; p.vy += (WIND.y - p.vy) * dt * 0.5; quad(low, p.x, p.y, p.s * (1 + lf * 1.6), p.s * (1 + lf * 1.6), 0, null, p.c ? 0.45 : 0.6, p.c ? 0.36 : 0.56, p.c ? 0.27 : 0.5, 0.32 * Math.sin(Math.min(1, lf * 3) * Math.PI / 2) * (1 - lf), 7); continue; }
        p.vx *= 0.92; p.vy *= 0.92;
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
        var parts = [];
        ['madera', 'hojas', 'agua', 'piedra', 'hierro'].forEach(function (k) { var n = st.hold[k] || 0; if (!n) return; st.inv[k] = (st.inv[k] || 0) + n; st.hold[k] = 0; parts.push('+' + n + ' ' + NAMES[k].toLowerCase()); }); save();
        toast('Al núcleo: ' + parts.join(', ') + '.');
      }
      // guardar de vez en cuando
      saveT -= dt; if (saveT <= 0) { saveT = 4; flush(); }
      uiT -= dt; if (uiT <= 0) { uiT = 0.25; refreshUI(false); }
      return ovl;
    }

    // ---------- bases de otros jugadores: se ven, pero no se tocan ----------
    // Solo se cargan las bases cercanas (hasta 4) y se escuchan en vivo; las máquinas se deslizan entre una actualización y otra.
    var remote = {}, remoteT = 0, RFAR = 70, RDROP = 95, RMAX = 4;
    function remoteData(id, txt) {
      var r = remote[id]; if (!r) return;
      var ns = txt ? parse(txt) : null; if (!ns) { r.st = null; return; }
      ns.bld.forEach(function (b, i) { var ob = r.st && r.st.bld[i]; b.rx = ob && ob.k === b.k ? ob.rx : b.x; b.ry = ob && ob.k === b.k ? ob.ry : b.y; b.ra = ob && ob.k === b.k ? ob.ra : b.a; b.st = 'quieta'; });
      var bs = new Set(), ws = new Map();
      ns.br.forEach(function (b) { if (b.p >= 1) lineTiles(b.x0, b.y0, b.x1, b.y1).forEach(function (t) { bs.add(t[0] + ',' + t[1]); }); });
      ns.walls.forEach(function (w) { ws.set(w.x + ',' + w.y, w); });
      // lo que cavaron o construyeron ya no tiene árboles ni rocas
      ns.q.forEach(function (q) { for (var i = 0; i < q.dd.length; i++) if ((q.dd[i] || q.sp[i]) && !(r.cl && r.cl.has(q.x0 + i % q.w + ',' + (q.y0 + ((i / q.w) | 0))))) { var tx = q.x0 + i % q.w, ty = q.y0 + ((i / q.w) | 0); clearTile(tx, ty); (r.cl = r.cl || new Set()).add(tx + ',' + ty); } });
      ns.walls.forEach(function (w) { clearTile(w.x, w.y); });
      if (ns.pad) for (var pj = 0; pj < 2; pj++) for (var pi = 0; pi < 2; pi++) clearTile(ns.pad.x + pi, ns.pad.y + pj);
      r.st = ns; r.ws = ws; r.bs = bs;
    }
    function remoteTick(ctx) {
      if (!Net || !Net.uid() || !Net.watchBase) return;
      var cs = Net.cores(), want = cs.map(function (c) { return { id: c.id, d: Math.hypot(c.x - ctx.cam.x, c.y - ctx.cam.y) }; }).filter(function (c) { return c.d < RFAR; }).sort(function (a, b) { return a.d - b.d; }).slice(0, RMAX);
      var keep = {}; want.forEach(function (c) { keep[c.id] = 1; if (!remote[c.id]) { remote[c.id] = { st: null }; remote[c.id].off = Net.watchBase(c.id, function (txt) { remoteData(c.id, txt); }); } });
      Object.keys(remote).forEach(function (id) {
        if (keep[id]) return; var c = cs.filter(function (x) { return x.id === id; })[0];
        if (c && Math.hypot(c.x - ctx.cam.x, c.y - ctx.cam.y) < RDROP && Object.keys(remote).length <= RMAX) return;
        if (remote[id].off) remote[id].off(); delete remote[id];
      });
    }
    function drawRemote(AM, ctx, dt) {
      remoteT -= dt; if (remoteT <= 0) { remoteT = 2; remoteTick(ctx); }
      var ids = Object.keys(remote); if (!ids.length) return;
      var S0 = st, W0 = wallSet, B0 = bridgeSet, M0 = mode, s0 = sel, sq = selQ, gq = growQ, a0 = qa, p0 = qp, ba = brA, bb = brP;
      mode = 'vista'; sel = null; selQ = null; growQ = null; qa = qp = brA = brP = null;
      try {
        ids.forEach(function (id) {
          var r = remote[id]; if (!r.st) return; st = r.st; wallSet = r.ws; bridgeSet = r.bs;
          drawStage2(AM, ctx); drawPad(AM);
          var k = Math.min(1, dt * 0.9);
          st.bld.forEach(function (b) {
            if (Math.abs(b.x - ctx.cam.x) > ctx.hw + 4 || Math.abs(b.y - ctx.cam.y) > ctx.hh + 4) { b.rx = b.x; b.ry = b.y; b.ra = b.a; return; }
            var mv = Math.hypot(b.x - b.rx, b.y - b.ry); if (mv > 12) { b.rx = b.x; b.ry = b.y; }
            b.rx += (b.x - b.rx) * k; b.ry += (b.y - b.ry) * k; var da = Math.atan2(Math.sin(b.a - b.ra), Math.cos(b.a - b.ra)); b.ra += da * Math.min(1, dt * 2);
            var v = { k: b.k, x: b.rx, y: b.ry, a: b.ra, p: b.p, b: b.b, ld: b.ld, ln: b.ln, st: 'quieta', wd: (b.wd = (b.wd || 0) + mv * dt * 0.6), mvT: mv > 0.05 ? time : -9 };
            if (b.p < 1) { drawMachine(v, AM, 0.9 * (1 - b.p) + 0.1, [0.35, 0.75, 1]); if (b.p > 0) drawMachine(v, AM, b.p, [1, 1, 1]); }
            else drawMachine(v, AM);
          });
        });
      } finally { st = S0; wallSet = W0; bridgeSet = B0; mode = M0; sel = s0; selQ = sq; growQ = gq; qa = a0; qp = p0; brA = ba; brP = bb; }
    }
    function remoteOff() { Object.keys(remote).forEach(function (id) { if (remote[id].off) remote[id].off(); }); remote = {}; }

    function holdN() { return st.hold.madera + st.hold.hojas + (st.hold.agua || 0) + (st.hold.piedra || 0) + (st.hold.hierro || 0); }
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
        var t = cut.o, d = Math.hypot(t.x - pos.x, t.y - pos.y), isRock = ROCK.test(t.type);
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
            if (isRock) { clods(t.x, t.y, 2, 8); falls.push({ o: t, ang: 0, t: 0, ph: 'suelo', rock: true }); }
            else falls.push({ o: t, ang: ang, t: 0, ph: 'cae' });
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
          if (u >= 1 && F.rock) {
            var yr = rockYield(ob), rm = HOLD - holdN(), got = [];
            for (var rk in yr) { var nn = Math.min(yr[rk], rm); if (nn <= 0) continue; st.hold[rk] = (st.hold[rk] || 0) + nn; rm -= nn; got.push('+' + nn + ' ' + NAMES[rk].toLowerCase()); }
            save(); if (!(st.core && inZone(pos.x, pos.y)) && got.length) toast(got.join(', ') + ' (dron ' + holdN() + '/' + HOLD + ')');
            if (holdN() >= HOLD) toast('La bodega del dron está llena: vuelve a tu zona para descargar.');
            falls.splice(i, 1); continue;
          }
          if (u >= 1) {
            var y = TREES[ob.type] || [1, 0.5], wood = Math.max(1, Math.round(y[0] * ob.s)), leaf = Math.round(y[1] * ob.s);
            var room = HOLD - holdN(); wood = Math.min(wood, room); leaf = Math.min(leaf, Math.max(0, room - wood));
            st.hold.madera += wood; st.hold.hojas += leaf; save();
            if (!(st.core && inZone(pos.x, pos.y))) toast('+' + wood + ' madera' + (leaf ? ', +' + leaf + ' hojas' : '') + ' (dron ' + holdN() + '/' + HOLD + ')');
            if (holdN() >= HOLD) toast('La bodega del dron está llena: vuelve a tu zona para descargar.');
            falls.splice(i, 1); continue;
          }
        }
        if (F.rock) { var ruv = AM[ob.type + ob.v] || AM[ob.type + '0'] || AM.roca0; if (ruv) quad(high, bx, by, ob.s * 1.25 * sc, ob.s * 1.25 * sc, F.t * (F.ph === 'sube' ? 6 : 0), ruv, 0.85, 0.85, 0.85, a, 0); continue; }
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
          // la marca solo queda mientras su tarjeta está abierta; después se apaga en medio segundo
          var live = probeShown() && probeCard.p === p && tool === 'sonda' && mode === 'construir';
          p.fade = live ? 0 : (p.fade || 0) + dt;
          if (p.fade > 0.5) { probes.splice(i, 1); continue; }
          quad(low, p.x, p.y, 1.1, 1.1, 0, null, 0.55, 0.9, 1, 0.7 * (1 - p.fade * 2), 5);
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
        until: time + 25, p: p
      };
      refreshUI(true);
    }

    // ================= Etapa 2: cantera por capas, rampa, agua, mortero, muros y puentes =================
    var bridgeSet = new Set(), wallSet = new Map(), pump = null, qa = null, qp = null, brA = null, brP = null, selQ = null, growQ = null;
    function payable(c, n) { for (var k in c) if ((st.inv[k] || 0) < c[k] * (n || 1)) return false; return true; }
    function pay(c, n, sign) { for (var k in c) st.inv[k] += -c[k] * (n || 1) * (sign || 1); }
    function costTxt(c, n) { var a = []; for (var k in c) a.push(c[k] * (n || 1) + ' ' + NAMES[k].toLowerCase()); return a.join(' + '); }
    function qAt(tx, ty) {
      for (var i = 0; i < st.q.length; i++) { var q = st.q[i]; if (tx >= q.x0 && ty >= q.y0 && tx < q.x0 + q.w && ty < q.y0 + q.h) return q; }
      return null;
    }
    function depthAt(tx, ty) { var q = qAt(tx, ty); return q ? q.dd[(ty - q.y0) * q.w + (tx - q.x0)] : 0; }
    // escalones como en las canteras de Egipto: el borde queda alto y cada anillo hacia adentro baja una capa más
    // cada escalón tiene 2 casillas de ancho: lo que ocupa la máquina minera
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
    function solidObj(tx, ty, rocksOk) { var ob = R.objectsNear(tx + 0.5, ty + 0.5, 0.8, near); for (var i = 0; i < ob.length; i++) if (BLOCK.test(ob[i].type) && !(rocksOk && ROCK.test(ob[i].type)) && Math.floor(ob[i].x) === tx && Math.floor(ob[i].y) === ty) return TREES[ob[i].type] ? 'Hay un árbol: tálalo primero.' : 'Hay una roca en el lugar.'; return ''; }
    function nearCoreOrPanel(tx, ty, m) {
      if (!st.core) return false; var c = st.core, pp = panelPos(), x = tx + 0.5, y = ty + 0.5;
      return (Math.abs(x - c.x) < CORE_S / 2 + m && Math.abs(y - c.y) < CORE_S / 2 + m) || (Math.abs(x - pp.x) < LEAF_W * 1.5 + m && Math.abs(y - pp.y) < LEAF_H / 2 + m);
    }
    function nearMachine(tx, ty, m) { for (var i = 0; i < st.bld.length; i++) if (Math.hypot(st.bld[i].x - tx - 0.5, st.bld[i].y - ty - 0.5) < m) return true; return false; }
    function checkQuarry(r, self) {
      if (r.w < QMIN || r.h < QMIN) return 'Muy chica: al menos ' + QMIN + ' x ' + QMIN + ' (la bajada de 2 de ancho y lugar para cavar).';
      if (r.w > QMAX || r.h > QMAX) return 'Muy grande: hasta ' + QMAX + ' x ' + QMAX + '.';
      if (!self && st.q.length >= QN) return 'Ya tienes ' + QN + ' canteras.';
      if (self && r.w === self.w && r.h === self.h) return 'Toca afuera de la cantera, hasta dónde quieres agrandarla.';
      for (var j = 0; j < r.h; j++) for (var i = 0; i < r.w; i++) {
        var tx = r.x0 + i, ty = r.y0 + j, hq = qAt(tx, ty);
        if (self && hq === self) continue; // lo que ya es cantera no se revisa
        if (!inZone(tx + 0.5, ty + 0.5)) return 'Una parte queda fuera de tu zona.';
        if (wet(tx, ty)) return 'Hay agua en el lugar.';
        if (hq) return 'Choca con otra cantera.';
        if (wallSet.has(tx + ',' + ty)) return 'Choca con un muro.';
        if (nearCoreOrPanel(tx, ty, 0.6)) return 'Choca con el núcleo o el panel.';
        if (nearMachine(tx, ty, 1.4)) return 'Hay una máquina encima.';
        var so = solidObj(tx, ty, true); if (so) return so;
      }
      return '';
    }
    function rectOf(a, b) { var x0 = Math.min(a[0], b[0]), y0 = Math.min(a[1], b[1]); return { x0: x0, y0: y0, w: Math.abs(a[0] - b[0]) + 1, h: Math.abs(a[1] - b[1]) + 1 }; }
    function confirmQuarry() {
      if (!qp) return; var why = checkQuarry(qp); if (why) { toast(why); return; }
      var nn = qp.w * qp.h; st.q.push({ x0: qp.x0, y0: qp.y0, w: qp.w, h: qp.h, dd: new Uint8Array(nn), sp: new Uint8Array(nn), rs: new Uint8Array(nn), heap: 0, mr: [], lc: chooseLane(qp) });
      qp = null; qa = null; save(); toast('Cantera marcada. Pon una máquina a MINAR en el modo COMANDO.'); refreshUI(true);
    }
    // agrandar una cantera ya hecha: lo cavado queda igual en su lugar; los escalones se reacomodan al nuevo tamaño
    function growQuarry() {
      var q = growQ; if (!q || !qp) return; var why = checkQuarry(qp, q); if (why) { toast(why); return; }
      var W = qp.w, H = qp.h, nn = W * H, dd = new Uint8Array(nn), sp = new Uint8Array(nn), rs = new Uint8Array(nn), ox = q.x0 - qp.x0, oy = q.y0 - qp.y0;
      for (var j = 0; j < q.h; j++) for (var i = 0; i < q.w; i++) { var a = j * q.w + i, b2 = (j + oy) * W + (i + ox); dd[b2] = q.dd[a]; sp[b2] = q.sp[a]; rs[b2] = q.rs[a]; }
      q.mr.forEach(function (m) { m.i += ox; m.j += oy; });
      var nl = growLane(q, qp), moved = laneTiles(q, 1).map(function (t) { return (q.x0 + t.i) + ',' + (q.y0 + t.j); }).join() !== laneTiles(qp, 1, nl).map(function (t) { return (qp.x0 + t.i) + ',' + (qp.y0 + t.j); }).join();
      q.x0 = qp.x0; q.y0 = qp.y0; q.w = W; q.h = H; q.dd = dd; q.sp = sp; q.rs = rs; q.lc = nl;
      if (moved) toast('El camino de bajada se mueve a una esquina nueva: la máquina lo arma ahí y desarma el viejo al final (te devuelve el cemento).');
      for (j = 0; j < H; j++) for (i = 0; i < W; i++) if (!dd[j * W + i] && !sp[j * W + i]) clearTile(q.x0 + i, q.y0 + j);
      st.bld.forEach(function (b) { if (b.mq === q) { b.job = null; b.path = null; } });
      growQ = null; qp = null; qa = null; selQ = q; save(); toast('Cantera agrandada a ' + W + ' x ' + H + '. Las máquinas siguen cavando con el nuevo tamaño.'); refreshUI(true);
    }
    function quarryInfo(q) {
      var n = [0, 0, 0, 0], mx = quarryMaxLayer(q); for (var i = 0; i < q.dd.length; i++) n[q.dd[i]]++;
      return 'Capa 1: ' + (n[1] + n[2] + n[3]) + ' · capa 2: ' + (n[2] + n[3]) + ' · capa 3: ' + n[3] + ' de ' + q.dd.length + ' · escombrera ' + (q.heap || 0) + ' · Capas posibles: ' + mx + (mx < 3 ? ' (la capa 3 pide 6 casillas de largo)' : '');
    }
    function dugAny(q) { for (var i = 0; i < q.dd.length; i++) if (q.dd[i]) return true; return false; }
    // rampa de mortero: en cualquier casilla cavada que tenga una vecina una capa más arriba (o sobre una bajada de tierra)
    function placeRamp(tx, ty) {
      var q = qAt(tx, ty); if (!q) { toast('La rampa va dentro de una cantera, al pie de un talud.'); return; }
      var i = tx - q.x0, j = ty - q.y0, k = j * q.w + i, d = q.dd[k];
      for (var m = 0; m < q.mr.length; m++) if (q.mr[m].i === i && q.mr[m].j === j) { if (q.mr[m].p < 1) { q.mr.splice(m, 1); pay(COST2.rampa, 1, -1); toast('Rampa cancelada.'); save(); } return; }
      if (!d) { toast('Primero hay que cavar ahí: la rampa baja de una berma a la de abajo.'); return; }
      if (q.rs[k] === 3) { toast('Ahí ya hay una rampa de cemento.'); return; }
      var up = false; for (var e = 0; e < 4; e++) if (depthAt(tx + DIRS[e][0], ty + DIRS[e][1]) === d - 1) up = true;
      if (!up) { toast('Ponla al pie de un talud (una casilla más arriba al lado).'); return; }
      if (!payable(COST2.rampa)) { toast('La rampa cuesta ' + costTxt(COST2.rampa) + '. Haz cemento en el núcleo.'); return; }
      pay(COST2.rampa); q.mr.push({ i: i, j: j, p: 0 }); save();
      toast('Rampa planeada: el dron la arma con su proyector.'); refreshUI(true);
    }
    function tapWall(tx, ty) {
      var k = tx + ',' + ty, w = wallSet.get(k);
      if (w) { st.walls.splice(st.walls.indexOf(w), 1); wallSet.delete(k); if (w.p < 1) pay(COST2.muro, 1, -1); else st.inv.mortero += 1; save(); toast(w.p < 1 ? 'Muro cancelado.' : 'Muro quitado (recuperas 1 de cemento).'); return; }
      if (st.walls.length >= WALLS) { toast('Llegaste al máximo de muros.'); return; }
      var why = !inZone(tx + 0.5, ty + 0.5) ? 'Fuera de tu zona.' : wet(tx, ty) ? 'Hay agua.' : qAt(tx, ty) ? 'Ahí hay una cantera.' : nearCoreOrPanel(tx, ty, 0.2) ? 'Choca con el núcleo o el panel.' : nearMachine(tx, ty, 1.3) ? 'Hay una máquina.' : solidObj(tx, ty);
      if (why) { toast(why); return; }
      if (!payable(COST2.muro)) { toast('Cada muro cuesta ' + costTxt(COST2.muro) + '. Haz cemento en el núcleo.'); return; }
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
      if (n < 1) { toast('Cemento: 2 tierra + 1 paja + 1 agua.'); return; }
      st.inv.tierra -= n * 2; st.inv.paja -= n; st.inv.agua -= n; st.inv.mortero += n * 2; save(); toast('+' + n * 2 + ' de cemento.');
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
      st.q.forEach(function (q) { q.mr.forEach(function (m) { if (m.p < 1) { var d = Math.hypot(q.x0 + m.i + 0.5 - pos.x, q.y0 + m.j + 0.5 - pos.y); if (d < bd) { bd = d; best = m; best.q = q; kind = 'rampa'; } } }); });
      st.walls.forEach(function (w) { if (w.p < 1) { var d = Math.hypot(w.x + 0.5 - pos.x, w.y + 0.5 - pos.y); if (d < bd) { bd = d; best = w; kind = 'muro'; } } });
      st.br.forEach(function (b) { if (b.p < 1) { var d = Math.hypot(b.x0 + 0.5 - pos.x, b.y0 + 0.5 - pos.y); if (d < bd) { bd = d; best = b; kind = 'puente'; } } });
      if (st.pad && st.pad.p < 1) { var dp = Math.hypot(st.pad.x + 1 - pos.x, st.pad.y + 1 - pos.y); if (dp < bd) { bd = dp; best = st.pad; kind = 'lanzadera'; } }
      if (!best) return;
      var T = kind === 'lanzadera' ? 6 : kind === 'rampa' ? 4 : kind === 'muro' ? 1.5 : Math.max(3, lineTiles(best.x0, best.y0, best.x1, best.y1).length * 0.8);
      best.p = Math.min(1, best.p + dt / T);
      var tx, ty;
      if (kind === 'puente') { var f = best.p; tx = best.x0 + 0.5 + (best.x1 - best.x0) * f; ty = best.y0 + 0.5 + (best.y1 - best.y0) * f; } else if (kind === 'rampa') { tx = best.q.x0 + best.i + 0.5; ty = best.q.y0 + best.j + 0.5; } else if (kind === 'lanzadera') { tx = best.x + 1; ty = best.y + 1; } else { tx = best.x + 0.5; ty = best.y + 0.5; }
      seg(high, pos.x, pos.y, tx, ty, 0.12, null, FC[0], FC[1], FC[2], 0.85, 2);
      quad(high, tx, ty, 0.7, 0.7, 0, R.amap().brillo, FC[0], FC[1], FC[2], 0.9, 1);
      if (best.p >= 1) {
        if (kind === 'puente') { rebuildBridges(); if (st.core) makeZone(); toast('Puente listo: tu zona ahora cruza el río.'); }
        else if (kind === 'lanzadera') { HQ() && HQ().setPad(true); toast('Lanzadera lista: tócala para mandar materiales a tu HQ en el espacio.'); }
        else if (kind === 'rampa') { var rq = best.q; rq.rs[best.j * rq.w + best.i] = 3; rq.mr.splice(rq.mr.indexOf(best), 1); delete best.q; toast('Rampa de cemento lista: las máquinas suben y bajan más rápido.'); }
        save(); refreshUI(true);
      }
    }
    function hsh(x, y, k) { var v = Math.sin(x * 12.9898 + y * 78.233 + k * 37.719) * 43758.5453; return v - Math.floor(v); }
    // lugares para los montones de tierra: alrededor de la cantera, por fuera, donde haya tierra firme
    var heapCache = new Map();
    function heapSpots(q) {
      var key = q.x0 + ',' + q.y0 + ',' + q.w + ',' + q.h, c = heapCache.get(key); if (c) return c;
      var out = [], per = 2 * (q.w + q.h), n = Math.max(4, Math.round(per / 1.35));
      for (var t = 0; t < n; t++) {
        var u = (t + 0.5) / n * per, x, y, nx, ny;
        if (u < q.w) { x = q.x0 + u; y = q.y0; nx = 0; ny = -1; } else if (u < q.w + q.h) { x = q.x0 + q.w; y = q.y0 + (u - q.w); nx = 1; ny = 0; }
        else if (u < 2 * q.w + q.h) { x = q.x0 + q.w - (u - q.w - q.h); y = q.y0 + q.h; nx = 0; ny = 1; } else { x = q.x0; y = q.y0 + q.h - (u - 2 * q.w - q.h); nx = -1; ny = 0; }
        var dd = 0.9 + hsh(x, y, 60) * 0.7; x += nx * dd; y += ny * dd;
        var tx = Math.floor(x), ty = Math.floor(y);
        if (world.tileInfo(x, y).water || nearCoreOrPanel(tx, ty, 0.6) || wallSet.has(tx + ',' + ty) || qAt(tx, ty)) continue;
        out.push({ x: x, y: y, s: 0.9 + hsh(x, y, 61) * 0.7, a: hsh(x, y, 62) * 6.28, stone: hsh(x, y, 63) < 0.4, o: hsh(x, y, 64) });
      }
      out.sort(function (a, b) { return a.o - b.o; });
      heapCache.set(key, out); return out;
    }
    // dibujar canteras (escalones), rampas, muros y puentes
    // borde de la cantera en modo CONSTRUIR: una línea del color de la facción, más oscura
    var FCD = [FC[0] * 0.42, FC[1] * 0.55, FC[2] * 0.42];
    function outlineRect(r, c, a, w) {
      var m = 0.06, x0 = r.x0 - m, y0 = r.y0 - m, x1 = r.x0 + r.w + m, y1 = r.y0 + r.h + m, e = w / 2;
      seg(high, x0 - e, y0, x1 + e, y0, w, null, c[0], c[1], c[2], a, 3); seg(high, x0 - e, y1, x1 + e, y1, w, null, c[0], c[1], c[2], a, 3);
      seg(high, x0, y0 + e, x0, y1 - e, w, null, c[0], c[1], c[2], a, 3); seg(high, x1, y0 + e, x1, y1 - e, w, null, c[0], c[1], c[2], a, 3);
    }
    // ================= BORRAR: el dron desarma con un rayo rojo y devuelve todo lo que costó =================
    var dels = [], delRect = null;
    function delKey(d) { return d.k + ':' + (d.k === 'muro' ? d.r.x + ',' + d.r.y : d.k === 'rampa' ? d.q.x0 + d.i + ',' + (d.q.y0 + d.j) : d.k === 'mr' ? 'm' + (d.q.x0 + d.r.i) + ',' + (d.q.y0 + d.r.j) : st.bld.indexOf(d.r) + '|' + st.br.indexOf(d.r) + '|' + st.q.indexOf(d.r)); }
    function delAt(x, y) {
      var tx = Math.floor(x), ty = Math.floor(y), m = null, md = 1.4;
      st.bld.forEach(function (b) { var dd = Math.hypot(b.x - x, b.y - y); if (dd < md) { md = dd; m = b; } }); if (m) return { k: 'maquina', r: m };
      if (st.pad && onPad(x, y)) return { k: 'pad', r: st.pad };
      var w = wallSet.get(tx + ',' + ty); if (w) return { k: 'muro', r: w };
      for (var i = 0; i < st.br.length; i++) { var bb = st.br[i]; if (lineTiles(bb.x0, bb.y0, bb.x1, bb.y1).some(function (t) { return t[0] === tx && t[1] === ty; })) return { k: 'puente', r: bb }; }
      var q = qAt(tx, ty);
      if (q) {
        var qi = tx - q.x0, qj = ty - q.y0;
        for (var n = 0; n < q.mr.length; n++) if (q.mr[n].i === qi && q.mr[n].j === qj) return { k: 'mr', q: q, r: q.mr[n] };
        if (q.rs[qj * q.w + qi] === 3) return { k: 'rampa', q: q, i: qi, j: qj };
        return { k: 'cantera', r: q };
      }
      return null;
    }
    function markOne(d, quiet) {
      if (!d) return false; var key = delKey(d);
      for (var i = 0; i < dels.length; i++) if (delKey(dels[i]) === key) { if (!quiet) dels.splice(i, 1); return false; }
      if (d.k === 'cantera' && dugAny(d.r)) { if (!quiet) toast('Una cantera ya cavada no se puede borrar (solo sus rampas de cemento).'); return false; }
      d.p = 0; dels.push(d); return true;
    }
    function markAt(x, y) { var d = delAt(x, y); if (!d) { toast('Ahí no hay nada tuyo para borrar.'); return; } markOne(d); }
    // cuadrado: todo lo que quede adentro, pieza por pieza
    function markRect(a, b) {
      var x0 = Math.floor(Math.min(a.x, b.x)), y0 = Math.floor(Math.min(a.y, b.y)), x1 = Math.floor(Math.max(a.x, b.x)), y1 = Math.floor(Math.max(a.y, b.y)), n = 0;
      if ((x1 - x0 + 1) * (y1 - y0 + 1) > 2500) { toast('El cuadrado es muy grande.'); return; }
      for (var y = y0; y <= y1; y++) for (var x = x0; x <= x1; x++) { var d = delAt(x + 0.5, y + 0.5); if (d && d.k === 'cantera') { var q = d.r; if (q.x0 < x0 || q.y0 < y0 || q.x0 + q.w - 1 > x1 || q.y0 + q.h - 1 > y1) continue; } if (markOne(d, true)) n++; }
      toast(n ? 'Marcaste ' + n + ' para borrar.' : 'No hay nada tuyo para borrar adentro.');
    }
    function delPos(d) {
      if (d.k === 'maquina') return { x: d.r.x, y: d.r.y }; if (d.k === 'pad') return { x: d.r.x + 1, y: d.r.y + 1 }; if (d.k === 'muro') return { x: d.r.x + 0.5, y: d.r.y + 0.5 };
      if (d.k === 'puente') return { x: (d.r.x0 + d.r.x1) / 2 + 0.5, y: (d.r.y0 + d.r.y1) / 2 + 0.5 }; if (d.k === 'mr') return { x: d.q.x0 + d.r.i + 0.5, y: d.q.y0 + d.r.j + 0.5 };
      if (d.k === 'rampa') return { x: d.q.x0 + d.i + 0.5, y: d.q.y0 + d.j + 0.5 }; return { x: d.r.x0 + d.r.w / 2, y: d.r.y0 + d.r.h / 2 };
    }
    function delTime(d) { return d.k === 'maquina' ? 3 : d.k === 'pad' ? 3 : d.k === 'puente' ? Math.max(1.5, lineTiles(d.r.x0, d.r.y0, d.r.x1, d.r.y1).length * 0.5) : d.k === 'cantera' ? 1 : d.k === 'muro' ? 0.7 : 1.2; }
    function refund(c, n) { for (var k in c) st.inv[k] = (st.inv[k] || 0) + c[k] * (n || 1); }
    function delDone(d) {
      var what = '';
      if (d.k === 'maquina') { var b = d.r, ix = st.bld.indexOf(b); if (ix < 0) return; if (drv === b) stopDrive(); if (sel === b) sel = null; for (var k in b.ld) st.inv[k] = (st.inv[k] || 0) + b.ld[k]; refund(COST.minera); st.bld.splice(ix, 1); what = 'la máquina (con su carga)'; }
      else if (d.k === 'pad') { if (rocket) { toast('Espera que el cohete termine.'); d.p = 0.5; return; } refund(COST2.lanzadera); st.pad = null; HQ() && HQ().setPad(false); if (sel === 'pad') sel = null; what = 'la lanzadera'; }
      else if (d.k === 'muro') { var w = d.r, wi = st.walls.indexOf(w); if (wi < 0) return; st.walls.splice(wi, 1); wallSet.delete(w.x + ',' + w.y); refund(COST2.muro); what = 'el muro'; }
      else if (d.k === 'puente') { var bi = st.br.indexOf(d.r); if (bi < 0) return; refund(COST2.puenteTile, lineTiles(d.r.x0, d.r.y0, d.r.x1, d.r.y1).length); st.br.splice(bi, 1); rebuildBridges(); if (st.core) makeZone(); what = 'el puente'; }
      else if (d.k === 'mr') { var mi = d.q.mr.indexOf(d.r); if (mi < 0) return; d.q.mr.splice(mi, 1); refund(COST2.rampa); what = 'la rampa'; }
      else if (d.k === 'rampa') { var kk = d.j * d.q.w + d.i; if (d.q.rs[kk] !== 3) return; var lane = onLane(d.q, d.i, d.j); d.q.rs[kk] = lane ? (d.q.dd[kk] === 1 ? 1 : 2) : 0; st.inv.mortero += lane ? 2 : 4; what = lane ? 'el cemento de la bajada (queda de tierra)' : 'la rampa'; }
      else if (d.k === 'cantera') { var qi = st.q.indexOf(d.r); if (qi < 0 || dugAny(d.r)) return; d.r.mr.forEach(function () { refund(COST2.rampa); }); st.q.splice(qi, 1); if (selQ === d.r) selQ = null; what = 'la cantera'; }
      dust.push({ x: delPos(d).x, y: delPos(d).y, vx: 0, vy: 0, t: 0, life: 0.8, s: 1.4 });
      toast('Borraste ' + what + ': te devolví lo que costó.'); save(); refreshUI(true);
    }
    function updDel(dt) {
      if (!dels.length) return;
      var best = null, bd = BUILD_RANGE;
      dels.forEach(function (d) { var p = delPos(d), dd = Math.hypot(p.x - pos.x, p.y - pos.y); d.far = dd > BUILD_RANGE; if (dd < bd) { bd = dd; best = d; } });
      dels.forEach(function (d) { var p = delPos(d); quad(high, p.x, p.y, d.k === 'cantera' ? d.r.w : d.k === 'pad' ? 2.2 : d.k === 'maquina' ? 2.4 : 1.1, d.k === 'cantera' ? d.r.h : d.k === 'pad' ? 2.2 : d.k === 'maquina' ? 2.4 : 1.1, 0, null, 1, 0.2, 0.15, 0.28 + 0.12 * Math.sin(time * 6), 7); });
      if (!best) return;
      best.p += dt / delTime(best);
      var tp = delPos(best);
      seg(high, pos.x, pos.y, tp.x, tp.y, 0.14, null, 1, 0.22, 0.16, 0.95, 2);
      quad(high, tp.x, tp.y, 0.9, 0.9, 0, R.amap().brillo, 1, 0.25, 0.15, 0.95, 1);
      if (Math.random() < dt * 20 * Q) dust.push({ x: tp.x + (Math.random() - 0.5), y: tp.y + (Math.random() - 0.5), vx: (Math.random() - 0.5) * 1.5, vy: (Math.random() - 0.5) * 1.5, t: 0, life: 0.6, s: 0.4, k: 'chispa' });
      if (best.p >= 1) { dels.splice(dels.indexOf(best), 1); delDone(best); }
    }
    // ================= Lanzadera y cohetes (base <-> HQ en el espacio) =================
    function HQ() { return root.ExorHQ; }
    var rocket = null, man = {}, rocketReady = 0;
    function onPad(x, y) { return st.pad && x >= st.pad.x - 0.2 && y >= st.pad.y - 0.2 && x <= st.pad.x + 2.2 && y <= st.pad.y + 2.2; }
    function padTile(tx, ty) { return st.pad && tx >= st.pad.x && ty >= st.pad.y && tx <= st.pad.x + 1 && ty <= st.pad.y + 1; }
    function placePad(tx, ty) {
      if (st.pad) { sel = 'pad'; tool = null; return; }
      var x0 = tx, y0 = ty, why = '';
      for (var j = 0; j < 2 && !why; j++) for (var i = 0; i < 2 && !why; i++) {
        var x = x0 + i, y = y0 + j;
        why = !inZone(x + 0.5, y + 0.5) ? 'Fuera de tu zona.' : wet(x, y) ? 'Hay agua.' : qAt(x, y) ? 'Ahí hay una cantera.' : wallSet.has(x + ',' + y) ? 'Hay un muro.' : nearCoreOrPanel(x, y, 0.3) ? 'Choca con el núcleo o el panel.' : nearMachine(x, y, 1.4) ? 'Hay una máquina.' : solidObj(x, y);
      }
      if (why) { toast(why); return; }
      if (!payable(COST2.lanzadera)) { toast('La lanzadera cuesta ' + costTxt(COST2.lanzadera) + '.'); return; }
      pay(COST2.lanzadera); st.pad = { x: x0, y: y0, p: 0 }; for (j = 0; j < 2; j++) for (i = 0; i < 2; i++) clearTile(x0 + i, y0 + j);
      tool = null; sel = 'pad'; save(); toast('Lanzadera planeada: el dron la arma con su proyector.');
    }
    function manN() { var n = 0; for (var k in man) n += man[k]; return n; }
    function padCard() {
      if (!st.pad) { sel = null; return null; }
      if (st.pad.p < 1) return { t: 'LANZADERA', l: ['Armándose: ' + Math.round(st.pad.p * 100) + '%. Acerca el dron para que la arme.'], b: [['CERRAR', function () { sel = null; }]] };
      var H = HQ(), n = manN(), cap = H ? H.ROCKET : 40, free = H ? H.free() : 0, hq = H ? H.get() : null;
      var l = ['Cohete al HQ: ' + n + ' / ' + cap + ' · lugar en el HQ: ' + free];
      if (hq && hq.down.length) l.push(hq.down.length + (hq.down.length > 1 ? ' cohetes bajan' : ' cohete baja') + ' desde el HQ.');
      var b = [];
      if (!rocket && time >= rocketReady) {
        (H ? H.VALUE : RES).forEach(function (k) {
          var have = (st.inv[k] || 0) - (man[k] || 0); if (b.length >= 6 || !(st.inv[k] > 0)) return;
          b.push([NAMES[k].toUpperCase() + ' ' + (man[k] || 0) + '/' + st.inv[k], function () { var add = Math.min(10, have, cap - manN()); if (add > 0) man[k] = (man[k] || 0) + add; }, have <= 0 || n >= cap]);
        });
        b.push(['LANZAR', launch, !n || n > free, 'prim']); b.push(['VACIAR', function () { man = {}; }, !n]);
      } else l.push(rocket ? (rocket.up ? 'Cohete subiendo…' : 'Cohete aterrizando…') : 'Armando el próximo cohete… (' + Math.ceil(rocketReady - time) + ' s)');
      b.push(['CERRAR', function () { sel = null; }]);
      return { t: 'LANZADERA', l: l, b: b, h: 'Toca un material para cargarlo de a 10. Lo que mandas al HQ queda guardado aunque pierdas tu base.' };
    }
    function launch() {
      var H = HQ(), n = manN(); if (!H || !n || rocket) return;
      if (n > H.free()) { toast('No cabe en el almacén del HQ: mejora el almacén allá arriba.'); return; }
      for (var k in man) { if ((st.inv[k] || 0) < man[k]) { toast('Te falta ' + NAMES[k].toLowerCase() + '.'); return; } }
      for (k in man) st.inv[k] -= man[k];
      rocket = { up: true, t: 0, m: man }; man = {}; save();
      o.audio && o.audio.blip && o.audio.blip('confirm');
    }
    // cohete: sube (se agranda y su sombra se aleja) o baja al revés; humo y brillo en la losa
    function updRocket(dt, AM) {
      if (!st.pad || st.pad.p < 1) return;
      var H = HQ(), cx = st.pad.x + 1, cy = st.pad.y + 1;
      if (!rocket && H && time >= rocketReady) { var hq = H.get(); if (hq.down.length) { var m = H.takeDown(); if (m) rocket = { up: false, t: 0, m: m }; } }
      var T = 4.5, f = 0, show = !rocket ? time >= rocketReady : true;
      if (rocket) {
        rocket.t += dt; f = Math.min(1, rocket.t / T); var h = rocket.up ? f * f : (1 - f) * (1 - f);
        var burn = rocket.up ? f < 0.9 : f > 0.1;
        if (burn && Math.random() < dt * 40 * Q) { var a = Math.random() * 6.28, v = 1.5 + Math.random() * 2.5; dust.push({ x: cx, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, life: 1.4 + Math.random(), s: 0.9 + Math.random() * 0.8 }); }
        if (burn) quad(high, cx, cy, 2.6 * (1 - h * 0.6), 2.6 * (1 - h * 0.6), 0, AM.brillo, 1, 0.7, 0.3, 0.9 * (1 - h), 1);
        var sz = 1.4 * (1 + h * 2.2);
        quad(low, cx + 0.3 + h * 6, cy + 0.4 + h * 7, 1.3 * (1 - h * 0.5), 1.3 * (1 - h * 0.5), 0, AM.sombra, 0, 0, 0, 0.45 * (1 - h), 0);
        quad(high, cx, cy - h * 3, sz, sz, 0, AM.cohete, 1, 1, 1, 1 - Math.max(0, h - 0.7) / 0.3, 0);
        if (Q >= 0.6 && Math.hypot(cx - pos.x, cy - pos.y) < 16 && burn) shakeAmt = Math.max(shakeAmt, 0.04 * (1 - h));
        if (f >= 1) {
          if (rocket.up) { var w = H ? H.receive(rocket.m) : 'Sin HQ.'; if (w) { for (var k in rocket.m) st.inv[k] += rocket.m[k]; toast(w + ' La carga volvió al núcleo.'); } else toast('El cohete llegó a tu HQ: ' + Object.keys(rocket.m).map(function (k) { return rocket.m[k] + ' ' + NAMES[k].toLowerCase(); }).join(', ') + '.'); rocketReady = time + 20; }
          else { for (var k2 in rocket.m) st.inv[k2] = (st.inv[k2] || 0) + rocket.m[k2]; toast('Aterrizó un cohete de tu HQ: ' + Object.keys(rocket.m).map(function (k) { return rocket.m[k] + ' ' + NAMES[k].toLowerCase(); }).join(', ') + '.'); rocketReady = time + 8; }
          rocket = null; save(); refreshUI(true);
        }
      } else if (show) { quad(low, cx + 0.3, cy + 0.4, 1.3, 1.3, 0, AM.sombra, 0, 0, 0, 0.45, 0); quad(high, cx, cy, 1.4, 1.4, 0, AM.cohete, 1, 1, 1, 1, 0); }
    }
    function drawPad(AM) {
      if (!st.pad) return; var cx = st.pad.x + 1, cy = st.pad.y + 1;
      if (st.pad.p >= 1) { quad(low, cx + 0.15, cy + 0.2, 2.2, 2.2, 0, AM.sombra, 0, 0, 0, 0.3, 0); quad(low, cx, cy, 2.1, 2.1, 0, AM.lanzadera, 1, 1, 1, 1, 0); }
      else quad(low, cx, cy, 2.1, 2.1, 0, AM.lanzadera, 0.35, 0.75, 1, 0.4 + 0.5 * st.pad.p, 4);
      if (sel === 'pad' && mode !== 'vista') outlineRect({ x0: st.pad.x, y0: st.pad.y, w: 2, h: 2 }, FCD, 1, 0.14);
    }
    // hacia dónde baja una bajada: la de la escalera mira siempre hacia adentro; las viejas, hacia su escalón de abajo
    function slopeDir(q, i, j) {
      var k = j * q.w + i, d = q.dd[k], nd0 = onLane(q, i, j);
      if (nd0) { var bl = rampBlock(q, nd0); if (bl) return DIRS[bl.dir]; }
      for (var s2 = 0; s2 < 4; s2++) { var ni = i + DIRS[s2][0], nj = j + DIRS[s2][1], nd2 = ni < 0 || nj < 0 || ni >= q.w || nj >= q.h ? 0 : q.dd[nj * q.w + ni]; if (nd2 === d - 1) return [-DIRS[s2][0], -DIRS[s2][1]]; }
      return null;
    }
    // vista previa de la escalera (dónde quedan las bajadas) al marcar, agrandar o ver una cantera
    function drawLane(r, lc, a) {
      if (!lc) return;
      for (var nd = 1; nd <= 3; nd++) { var bl = rampBlock(r, nd, lc); if (!bl) continue; var D = DIRS[bl.dir], ang = Math.atan2(-D[0], D[1]), cx = 0, cy = 0; bl.all.forEach(function (t) { cx += t.i + 0.5; cy += t.j + 0.5; }); quad(high, r.x0 + cx / 4, r.y0 + cy / 4, 1.96, 1.96, ang, AM_.rampa, 0.35, 0.75, 1, a * (nd === 1 ? 1 : 0.6), 4); }
    }
    var AM_ = null;
    function drawStage2(AM, ctx) {
      AM_ = AM;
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
      // canteras: suelo pelado o cavado, paredes con sombra, borde desmoronado, montones y charcos
      var wetA = R.lastWet ? R.lastWet() : 0;
      // casillas que se están cavando ahora: su talud lo dibuja drawDigFaces, que lo va haciendo retroceder
      var digM = new Map(); st.bld.forEach(function (b) { var J = b.job; if (!J || J.ph !== 'cavar' || !J.q) return; [[J.i, J.j], J.i2 !== undefined ? [J.i2, J.j2] : null].forEach(function (t) { if (t) digM.set((J.q.x0 + t[0]) + ',' + (J.q.y0 + t[1]), { f: J.f || 0, D: J.dir, nd: J.nd }); }); });
      st.q.forEach(function (q) {
        if (q.x0 + q.w + 3 < vx0 || q.x0 - 3 > vx1 || q.y0 + q.h + 3 < vy0 || q.y0 - 3 > vy1) return;
        var i, j, k, s, tx, ty, cx, cy, d, maxDug = 0;
        var foot = function (ii, jj) { if (ii < 0 || jj < 0 || ii >= q.w || jj >= q.h) return false; var kk = jj * q.w + ii; return q.sp[kk] || q.dd[kk] > 0; };
        var dep = function (ii, jj) { return ii < 0 || jj < 0 || ii >= q.w || jj >= q.h ? 0 : q.dd[jj * q.w + ii]; };
        for (k = 0; k < q.dd.length; k++) if (q.dd[k] > maxDug) maxDug = q.dd[k];
        // 1) el suelo
        for (j = 0; j < q.h; j++) for (i = 0; i < q.w; i++) {
          k = j * q.w + i; d = q.dd[k]; if (!d && !q.sp[k]) continue;
          tx = q.x0 + i; ty = q.y0 + j; cx = tx + 0.5; cy = ty + 0.5;
          var hh = hsh(tx, ty, 1), sh = Math.pow(0.76, Math.max(0, d - 1)) * (0.93 + hh * 0.12), rot = ((hsh(tx, ty, 2) * 4) | 0) * Math.PI / 2;
          var onl = q.rs[k] ? onLane(q, i, j) : 0;
          if (onl && laneDone(q, onl)) continue; // las bajadas de 2 x 2 se dibujan enteras más abajo
          if (q.rs[k]) {
            var ux = 0, uy = 0, sd0 = slopeDir(q, i, j); if (sd0) { ux = sd0[0]; uy = sd0[1]; }
            var ang = Math.atan2(-ux, uy);
            if (q.rs[k] === 3) quad(low, cx, cy, 1.04, 1.04, ang, AM.rampa, 1, 1, 1, 1, 0);
            else { var gr = q.rs[k] === 2 ? 0.72 : 1; quad(low, cx, cy, 1.04, 1.04, ang, AM.cuesta, gr, gr * (q.rs[k] === 2 ? 1.02 : 1), gr * (q.rs[k] === 2 ? 1.08 : 1), 1, 0); }
          } else if (d) { var ssh = Math.pow(0.76, d - 1) * softShade(tx, ty); quad(low, cx, cy, 1.012, 1.012, 0, tileUV(d, tx, ty, -0.006, -0.006, 1.006, 1.006), ssh, ssh, ssh, 1, 0); }
          else quad(low, cx, cy, 1.03, 1.03, rot, AM.capa0, sh, sh, sh, 1, 0);
        }
        // 1b) las bajadas del camino: una sola rampa de 2 x 2. A los costados, taludes en cuña que siguen la pendiente
        // (del alto de arriba al de abajo), esquinas gastadas, más oscura abajo y huellas de orugas a lo largo.
        for (var lnd = 1; lnd <= 3; lnd++) {
          if (!laneDone(q, lnd)) continue; var rb = rampBlock(q, lnd); if (!rb) continue;
          var RD = DIRS[rb.dir], RP = [-RD[1], RD[0]], rang = Math.atan2(-RD[0], RD[1]), rcx = 0, rcy = 0, rk = rb.A[0].j * q.w + rb.A[0].i;
          rb.all.forEach(function (t) { rcx += t.i + 0.5; rcy += t.j + 0.5; }); rcx = q.x0 + rcx / 4; rcy = q.y0 + rcy / 4;
          var rmat = lnd >= 2 ? 0.86 : 1;
          if (q.rs[rk] === 3) quad(low, rcx, rcy, 2.02, 2.02, rang, AM.rampa, 1, 1, 1, 1, 0);
          else { var rg = q.rs[rk] === 2 ? 0.72 : 1; quad(low, rcx, rcy, 2.02, 2.02, rang, AM.cuesta, rg * rmat, rg * (q.rs[rk] === 2 ? 1.02 : 1) * rmat, rg * (q.rs[rk] === 2 ? 1.08 : 1) * rmat, 1, 0); }
          // sombra según la pendiente: clara arriba, oscura abajo
          quad(low, rcx, rcy, 2.0, 2.0, rang, null, 0, 0, 0, 0.3, 9);
          quad(low, rcx - RD[0] * 0.5, rcy - RD[1] * 0.5, 2.0, 1.0, rang + Math.PI, null, 1, 0.95, 0.85, 0.1, 9);
          // huellas de las orugas, solo en la rampa (por ahí pasa siempre la máquina)
          for (var hs = -1; hs <= 1; hs += 2) seg(low, rcx + RP[0] * hs * 0.66 - RD[0] * 0.98, rcy + RP[1] * hs * 0.66 - RD[1] * 0.98, rcx + RP[0] * hs * 0.66 + RD[0] * 0.98, rcy + RP[1] * hs * 0.66 + RD[1] * 0.98, 0.3, null, 0.08, 0.05, 0.03, 0.22, 3);
          // costados: cuña de talud contra lo que haya al lado (pared de la cantera arriba o el hoyo más hondo)
          for (var sg3 = -1; sg3 <= 1; sg3 += 2) {
            for (var u4 = 0; u4 < 4; u4++) {
              var uc = -0.75 + u4 * 0.5, along = uc + 1, hRamp = (lnd - 1) + along / 2;
              var ex0 = rcx + RD[0] * uc + RP[0] * sg3 * 1.0, ey0 = rcy + RD[1] * uc + RP[1] * sg3 * 1.0;
              var nbx = Math.floor(ex0 + RP[0] * sg3 * 0.5), nby = Math.floor(ey0 + RP[1] * sg3 * 0.5), ni3 = nbx - q.x0, nj3 = nby - q.y0;
              var dn = ni3 < 0 || nj3 < 0 || ni3 >= q.w || nj3 >= q.h ? 0 : q.dd[nj3 * q.w + ni3];
              if (ni3 >= 0 && nj3 >= 0 && ni3 < q.w && nj3 < q.h && q.rs[nj3 * q.w + ni3] && onLane(q, ni3, nj3)) continue;
              var df = hRamp - dn; if (Math.abs(df) < 0.04) continue;
              var thw = 0.22 * Math.abs(df) + 0.05, out = df > 0 ? -1 : 1; // df > 0: la rampa está más honda, el talud sube hacia el vecino
              var nbs = df > 0 ? [RP[0] * sg3, RP[1] * sg3] : [-RP[0] * sg3, -RP[1] * sg3], lit3 = (nbs[1] > 0 || nbs[0] > 0) ? 1 : 0.55;
              var wcol = WALLC[Math.max(1, Math.min(3, Math.ceil(df > 0 ? hRamp : dn)))] || WALLC[1];
              var wx = ex0 + RP[0] * sg3 * out * thw / 2, wy = ey0 + RP[1] * sg3 * out * thw / 2;
              quad(low, wx, wy, 0.52, thw, Math.atan2(nbs[0], -nbs[1]), AM.pared, wcol[0] * lit3, wcol[1] * lit3, wcol[2] * lit3, 1, 0);
            }
            // esquinas gastadas donde la rampa toca el talud
            for (var ce = -1; ce <= 1; ce += 2) quad(low, rcx + RP[0] * sg3 * 0.95 + RD[0] * ce * 0.95, rcy + RP[1] * sg3 * 0.95 + RD[1] * ce * 0.95, 0.5, 0.42, hsh(rcx, rcy, 33 + sg3 + ce) * 6, AM.mancha, 0.85, 0.8, 0.75, 0.75, 0);
          }
        }
        // 2) paredes de cada escalón (sombra arriba y a la izquierda, luz abajo y a la derecha)
        var nb = [[0, -1], [-1, 0], [0, 1], [1, 0]];
        for (j = 0; j < q.h; j++) for (i = 0; i < q.w; i++) {
          k = j * q.w + i; d = q.dd[k]; if (!d || q.rs[k]) continue;
          tx = q.x0 + i; ty = q.y0 + j; cx = tx + 0.5; cy = ty + 0.5;
          for (s = 0; s < 4; s++) {
            var nd = dep(i + nb[s][0], j + nb[s][1]); if (nd >= d) continue;
            // la pared muestra el material de esa capa (tierra, piedra gris, piedra oscura); arriba el borde, abajo el piso
            var th = 0.22 * (d - nd) + 0.1, lit = s >= 2 ? 1 : 0.55, wc = WALLC[d] || WALLC[1];
            var ex = nb[s][0] * (0.5 - th / 2), ey = nb[s][1] * (0.5 - th / 2), wl = 1.012, wsx = 0, wsy = 0;
            var ni4 = i + nb[s][0], nj4 = j + nb[s][1]; if (ni4 >= 0 && nj4 >= 0 && ni4 < q.w && nj4 < q.h && q.rs[nj4 * q.w + ni4]) { var ol4 = onLane(q, ni4, nj4); if (ol4 && laneDone(q, ol4)) continue; }
            var dg = digM.size ? digM.get((tx + nb[s][0]) + ',' + (ty + nb[s][1])) : null;
            if (dg) {
              if (dg.D[0] === nb[s][0] && dg.D[1] === nb[s][1]) continue; // el frente: lo dibuja el talud que retrocede
              if (dg.D[0] === -nb[s][0] && dg.D[1] === -nb[s][1]) dg = null; // el de atrás queda entero
            }
            if (dg) {
              // al costado: solo queda talud en lo que falta cavar (y uno más bajo en lo ya cavado)
              var rem = Math.max(0, 1 - dg.f); wl = 1.012 * rem; wsx = dg.D[0] * (0.5 - rem / 2); wsy = dg.D[1] * (0.5 - rem / 2);
              if (d > dg.nd && rem < 0.98) { var th2 = 0.22 * (d - dg.nd) + 0.1, e2 = 1 - rem; quad(low, cx + nb[s][0] * (0.5 - th2 / 2) - dg.D[0] * (0.5 - e2 / 2), cy + nb[s][1] * (0.5 - th2 / 2) - dg.D[1] * (0.5 - e2 / 2), 1.06 * e2, th2, Math.atan2(nb[s][0], -nb[s][1]), AM.pared, wc[0] * lit, wc[1] * lit, wc[2] * lit, 1, 0); }
              if (rem < 0.02) continue;
            }
            quad(low, cx + ex + wsx, cy + ey + wsy, wl, th, Math.atan2(nb[s][0], -nb[s][1]), AM.pared, wc[0] * lit, wc[1] * lit, wc[2] * lit, 1, 0);
            if (s < 2) { var sx2 = nb[s][0] * (0.5 - th - 0.14), sy2 = nb[s][1] * (0.5 - th - 0.14); quad(low, cx + sx2, cy + sy2, s % 2 ? 0.3 : 1.05, s % 2 ? 1.05 : 0.3, 0, null, 0, 0, 0, 0.32, 7); }
          }
        }
        // 3) borde desmoronado: tierra que cae sobre el pasto o sobre el escalón de arriba (rompe el cuadrado)
        for (j = -1; j <= q.h; j++) for (i = -1; i <= q.w; i++) {
          var inF = foot(i, j), dHere = dep(i, j);
          for (s = 0; s < 4; s++) {
            var ni = i + nb[s][0], nj = j + nb[s][1];
            // este lado es "arriba" si el vecino está más hondo o si yo soy pasto y el vecino ya está pelado
            var lower = (inF && foot(ni, nj) && dep(ni, nj) > dHere) || (!inF && foot(ni, nj));
            if (lower && ni >= 0 && nj >= 0 && ni < q.w && nj < q.h && q.rs[nj * q.w + ni]) continue; // no tapar la entrada de una bajada
            if (!lower) continue;
            tx = q.x0 + i; ty = q.y0 + j; cx = tx + 0.5; cy = ty + 0.5;
            if (digM.size && digM.has(tx + ',' + ty)) continue;
            var h1 = hsh(tx, ty, 20 + s), h2 = hsh(tx, ty, 30 + s), outer = !inF;
            // afuera (sobre el pasto) el labio es más ancho y desparejo: así el hoyo no queda cuadrado
            var L = outer ? 1.1 + h1 * 0.6 : 1.15 + h1 * 0.35, H = outer ? 0.45 + h2 * 0.55 : 0.42 + h2 * 0.22;
            var off = 0.5 - H / 2 + 0.04 + (h1 - 0.5) * 0.08, sl = (hsh(tx, ty, 60 + s) - 0.5) * (outer ? 0.35 : 0.12);
            // el labio mira hacia afuera del hoyo: su borde irregular apunta lejos del vecino más hondo
            var la = Math.atan2(-nb[s][0], nb[s][1]), px2 = cx + nb[s][0] * off - nb[s][1] * sl, py2 = cy + nb[s][1] * off + nb[s][0] * sl;
            quad(low, px2, py2, L, H, la + (h2 - 0.5) * (outer ? 0.25 : 0.08), AM.labio, 1, 1, 1, 0.95, 0);
            // a veces la tierra se come un poco más de pasto (mancha que sale del borde)
            if (outer && hsh(tx, ty, 70 + s) < 0.45) { var bs = 0.45 + hsh(tx, ty, 80 + s) * 0.5, bo = 0.5 - bs * 0.32; quad(low, cx + nb[s][0] * bo - nb[s][1] * sl * 1.6, cy + nb[s][1] * bo + nb[s][0] * sl * 1.6, bs, bs * 0.8, hsh(tx, ty, 90 + s) * 6, AM.mancha, 0.92, 0.92, 0.92, 0.9, 0); }
          }
          // esquinas: una mancha de tierra para que no quede en ángulo recto
          if (!inF) { var dg = 0; for (s = 0; s < 4; s++) { var di = s & 1 ? 1 : -1, dj = s & 2 ? 1 : -1; if (foot(i + di, j + dj) && !foot(i + di, j) && !foot(i, j + dj)) quad(low, q.x0 + i + 0.5 + di * 0.5, q.y0 + j + 0.5 + dj * 0.5, 0.75, 0.75, hsh(i, j, 40 + s) * 6, AM.mancha, 1, 1, 1, 0.9, 0); } }
        }
        // 4) charcos cuando llueve, en lo más hondo
        if (wetA > 0.05 && maxDug) for (k = 0; k < q.dd.length; k++) {
          if (q.dd[k] !== maxDug || q.rs[k]) continue; tx = q.x0 + k % q.w; ty = q.y0 + ((k / q.w) | 0);
          if (hsh(tx, ty, 50) > 0.3) continue;
          quad(low, tx + 0.5 + (hsh(tx, ty, 51) - 0.5) * 0.3, ty + 0.5 + (hsh(tx, ty, 52) - 0.5) * 0.3, 0.75 + hsh(tx, ty, 53) * 0.4, 0.6, hsh(tx, ty, 54) * 3, AM.charco, 1, 1, 1, Math.min(1, wetA * 1.4), 0);
        }
        // 5) montones de tierra alrededor (crecen mientras se cava)
        var hp = heapSpots(q), nH = Math.min(hp.length, Math.floor((q.heap || 0) * 0.55));
        for (k = 0; k < nH; k++) {
          var hs = hp[k], grow = Math.min(1, ((q.heap || 0) * 0.55 - k) / 6), sz = hs.s * (0.55 + 0.45 * grow), stone = hs.stone && maxDug >= 2;
          quad(high, hs.x + 0.22, hs.y + 0.3, sz * 1.1, sz, 0, AM.sombra, 0, 0, 0, 0.4, 0);
          quad(high, hs.x, hs.y, sz, sz * 0.9, hs.a, AM[stone ? 'montonP' : 'monton'], 1, 1, 1, 1, 0);
        }
        if (mode === 'construir') { outlineRect(q, FCD, selQ === q || growQ === q ? 1 : 0.8, selQ === q || growQ === q ? 0.2 : 0.13); if (selQ === q && !growQ) { ensureLane(q); drawLane(q, q.lc, 0.55); } }
        q.mr.forEach(function (m) { quad(low, q.x0 + m.i + 0.5, q.y0 + m.j + 0.5, 1.02, 1.02, 0, AM.rampa, 0.35, 0.75, 1, 0.5 + 0.4 * m.p, 4); });
      });
      // muros
      st.walls.forEach(function (w) {
        var cx = w.x + 0.5, cy = w.y + 0.5; if (cx < vx0 || cx > vx1 || cy < vy0 || cy > vy1) return;
        if (w.p >= 1) {
          quad(high, cx + 0.22, cy + 0.3, 1.08, 1.08, 0, AM.sombra, 0, 0, 0, 0.45, 0); quad(high, cx, cy, 1.04, 1.04, 0, AM.muro, 1, 1, 1, 1, 0);
        }
        else quad(high, cx, cy, 1.04, 1.04, 0, AM.muro, 0.35, 0.75, 1, 0.4 + 0.5 * w.p, 4);
      });
      // después, las uniones entre muros vecinos (encima de todos los bloques, para que no queden bordes en medio)
      st.walls.forEach(function (w) {
        if (w.p < 1) return; var cx = w.x + 0.5, cy = w.y + 0.5; if (cx < vx0 || cx > vx1 || cy < vy0 || cy > vy1) return;
        var wr = wallSet.get((w.x + 1) + ',' + w.y), wd = wallSet.get(w.x + ',' + (w.y + 1));
        if (wr && wr.p >= 1) quad(high, cx + 0.5, cy, 0.62, 1.0, 0, AM.muroJ, 1, 1, 1, 1, 0);
        if (wd && wd.p >= 1) quad(high, cx, cy + 0.5, 0.62, 1.0, Math.PI / 2, AM.muroJ, 1, 1, 1, 1, 0);
      });
      // vistas previas
      if (mode === 'construir' && tool === 'cantera') {
        var pr = qp || (qa ? { x0: qa[0], y0: qa[1], w: 1, h: 1 } : null);
        if (pr) { var ok = qp && !qp.why; var col = !qp ? [1, 1, 1] : ok ? [0.35, 0.75, 1] : [1, 0.32, 0.3]; quad(low, pr.x0 + pr.w / 2, pr.y0 + pr.h / 2, pr.w, pr.h, 0, null, col[0], col[1], col[2], 0.16, 7); outlineRect(pr, col, 1, 0.16); if (qp && !qp.why) drawLane(qp, growQ ? growLane(growQ, qp) : chooseLane(qp), 0.8); }
      }
      if (mode === 'construir' && tool === 'puente' && brA) {
        var e = brP || brA, cb = brP ? checkBridge(brA, brP) : null, colb = !cb ? [1, 1, 1] : !cb.why ? [0.35, 0.75, 1] : [1, 0.32, 0.3];
        lineTiles(brA[0], brA[1], e[0], e[1]).forEach(function (t) { quad(low, t[0] + 0.5, t[1] + 0.5, 1, 1, 0, null, colb[0], colb[1], colb[2], 0.8, 5); });
      }
    }

    // ================= Máquinas mineras: terreno de la cantera, caminos, IA y efectos =================
    // Todo lo que cambia entre un tipo de máquina y otro está en MACHINES (arriba): carga, velocidad,
    // consumo, tiempo de cavado y ancho del carril. Las próximas máquinas solo agregan una entrada ahí.
    function spec(b) { return MACHINES[b.k] || MACHINES.minera; }
    // ---- terreno ----
    // dd: profundidad (0-3), sp: pasto quitado (1), rs: bajada (0 no, 1 tierra, 2 piedra, 3 mortero)
    function qIdx(q, tx, ty) { return (ty - q.y0) * q.w + (tx - q.x0); }
    function slopeAt(tx, ty) { var q = qAt(tx, ty); return q ? q.rs[qIdx(q, tx, ty)] : 0; }
    function strippedAt(tx, ty) { var q = qAt(tx, ty); return q ? q.sp[qIdx(q, tx, ty)] || q.dd[qIdx(q, tx, ty)] > 0 : false; }
    // la caja de la cantera agrandada en 1 (el anillo de afuera también sirve para caminar)
    function inBox(q, tx, ty) { return tx >= q.x0 - 1 && ty >= q.y0 - 1 && tx <= q.x0 + q.w && ty <= q.y0 + q.h; }
    function boxOf(tx, ty) { for (var i = 0; i < st.q.length; i++) if (inBox(st.q[i], tx, ty)) return st.q[i]; return null; }
    // ¿se puede pasar de la casilla a a la b? (vecinas) — mismo nivel, o un escalón de 1 por una bajada
    function blockedOut(tx, ty) { return wet(tx, ty) || wallSet.has(tx + ',' + ty) || nearCoreOrPanel(tx, ty, 0.1) || !!solidObj(tx, ty, !!qAt(tx, ty)); }
    function stepOK(ax, ay, bx, by, M) {
      if (ax === bx && ay === by) return true;
      var qb = qAt(bx, by);
      if (!qb && (M ? M(bx, by) : blockedOut(bx, by))) return false;
      var da = depthAt(ax, ay), db = depthAt(bx, by), sx = bx - ax, sy = by - ay;
      // una bajada se usa solo de frente: a lo largo de su dirección se entra y se sale (arriba o abajo), nunca de costado.
      // Dentro de la misma rampa de 2 de ancho sí se puede correr al lado.
      var sa = slopeAt(ax, ay) > 0, sb = slopeAt(bx, by) > 0;
      if (sa || sb) {
        var ua = sa ? sdAt(ax, ay) : null, ub = sb ? sdAt(bx, by) : null;
        var sameRamp = sa && sb && da === db && ua && ub && ua[0] === ub[0] && ua[1] === ub[1];
        if (!sameRamp) {
          if (ua && !(Math.abs(sx) === Math.abs(ua[0]) && Math.abs(sy) === Math.abs(ua[1]))) return false;
          if (ub && !(Math.abs(sx) === Math.abs(ub[0]) && Math.abs(sy) === Math.abs(ub[1]))) return false;
        }
      }
      if (da === db) return true;
      if (Math.abs(da - db) !== 1) return false;
      if (da > db) { if (!(slopeAt(ax, ay) > 0)) return false; var u = sdAt(ax, ay); return !u || (u[0] === -sx && u[1] === -sy); }
      if (!(slopeAt(bx, by) > 0)) return false; var v = sdAt(bx, by); return !v || (v[0] === sx && v[1] === sy);
    }
    function sdAt(tx, ty) { var q = qAt(tx, ty); return q ? slopeDir(q, tx - q.x0, ty - q.y0) : null; }
    function slopeSpeed(tx, ty) { var r = slopeAt(tx, ty); return r === 3 ? 0.9 : r ? 0.55 : 1; }
    // ---- caminos (BFS sobre la caja de la cantera) ----
    function boxBFS(q, sx, sy) {
      var W = q.w + 2, H = q.h + 2, ox = q.x0 - 1, oy = q.y0 - 1, N = W * H, prev = new Int32Array(N).fill(-2), Qa = [];
      var s = (sy - oy) * W + (sx - ox); if (sx < ox || sy < oy || sx >= ox + W || sy >= oy + H) return null;
      prev[s] = -1; Qa.push(s);
      for (var h = 0; h < Qa.length; h++) {
        var c = Qa[h], cx = ox + c % W, cy = oy + ((c / W) | 0);
        for (var d = 0; d < 4; d++) {
          var nx = cx + (d === 0 ? 1 : d === 1 ? -1 : 0), ny = cy + (d === 2 ? 1 : d === 3 ? -1 : 0);
          if (nx < ox || ny < oy || nx >= ox + W || ny >= oy + H) continue;
          var n = (ny - oy) * W + (nx - ox); if (prev[n] !== -2) continue;
          if (!stepOK(cx, cy, nx, ny)) continue;
          prev[n] = c; Qa.push(n);
        }
      }
      return { prev: prev, W: W, ox: ox, oy: oy, s: s };
    }
    function bfsPath(g, tx, ty) {
      var n = (ty - g.oy) * g.W + (tx - g.ox); if (n < 0 || n >= g.prev.length || g.prev[n] === -2) return null;
      var out = []; while (n !== g.s && n >= 0) { out.unshift({ x: g.ox + n % g.W + 0.5, y: g.oy + ((n / g.W) | 0) + 0.5 }); n = g.prev[n]; }
      return out;
    }
    function reach(g, tx, ty) { var n = (ty - g.oy) * g.W + (tx - g.ox); return n >= 0 && n < g.prev.length && tx >= g.ox && ty >= g.oy && tx < g.ox + g.W && g.prev[n] !== -2; }
    // el punto del anillo de afuera más cercano a (x, y) que se alcanza
    function ringNear(q, g, x, y) {
      var best = null, bd = 1e9;
      for (var j = -1; j <= q.h; j++) for (var i = -1; i <= q.w; i++) {
        if (i >= 0 && j >= 0 && i < q.w && j < q.h) continue;
        var tx = q.x0 + i, ty = q.y0 + j; if (g && !reach(g, tx, ty)) continue; if (!g && !canStandOut(tx, ty)) continue;
        var d = Math.hypot(tx + 0.5 - x, ty + 0.5 - y); if (d < bd) { bd = d; best = { x: tx, y: ty }; }
      }
      return best;
    }
    // ---- camino real (A*): respeta escalones, bajadas, agua, muros, árboles, rocas y el núcleo ----
    // Prefiere lugares despejados (la máquina mide 2 de ancho) y luego endereza los tramos libres de afuera.
    function heapPush(H, n, f) { H.push([f, n]); var i = H.length - 1; while (i) { var p = (i - 1) >> 1; if (H[p][0] <= H[i][0]) break; var t = H[p]; H[p] = H[i]; H[i] = t; i = p; } }
    function heapPop(H) { var top = H[0], last = H.pop(); if (H.length) { H[0] = last; var i = 0; for (;;) { var l = i * 2 + 1, r = l + 1, m = i; if (l < H.length && H[l][0] < H[m][0]) m = l; if (r < H.length && H[r][0] < H[m][0]) m = r; if (m === i) break; var t = H[m]; H[m] = H[i]; H[i] = t; i = m; } } return top; }
    function memoBlocked() { var c = new Map(); return function (tx, ty) { var k = tx + ',' + ty, v = c.get(k); if (v === undefined) { v = blockedOut(tx, ty); c.set(k, v); } return v; }; }
    // la bajada de 2: si esta casilla es bajada y tiene su compañera al lado, el centro entre ambas
    function slopeMid(tx, ty) {
      var q = qAt(tx, ty); if (!q) return null; var i = tx - q.x0, j = ty - q.y0, k = j * q.w + i; if (!q.rs[k]) return null;
      var d = q.dd[k], sdd = slopeDir(q, i, j); if (!sdd) return null; var ux = -sdd[0], uy = -sdd[1];
      for (var sg = -1; sg <= 1; sg += 2) { var px = tx + uy * sg, py = ty - ux * sg; if (slopeAt(px, py) && depthAt(px, py) === d) return { ox: uy * sg * 0.5, oy: -ux * sg * 0.5, ux: ux, uy: uy }; }
      return null;
    }
    function plan(b, gx, gy, goalFn) {
      var sx = Math.floor(b.x), sy = Math.floor(b.y), gtx = Math.floor(gx), gty = Math.floor(gy), M = memoBlocked();
      var pad = 14, x0 = Math.min(sx, gtx) - pad, y0 = Math.min(sy, gty) - pad, W = Math.min(110, Math.max(sx, gtx) + pad - x0 + 1), H = Math.min(110, Math.max(sy, gty) + pad - y0 + 1);
      if (sx - x0 >= W || sy - y0 >= H || gtx - x0 >= W || gty - y0 >= H) return null;
      var N = W * H, G = new Float32Array(N).fill(1e9), prev = new Int32Array(N).fill(-1), done = new Uint8Array(N), Hp = [];
      var s0 = (sy - y0) * W + (sx - x0); G[s0] = 0; heapPush(Hp, s0, 0);
      var isGoal = goalFn || function (tx, ty) { return tx === gtx && ty === gty; };
      var hfn = function (tx, ty) { var dx = Math.abs(tx - gtx), dy = Math.abs(ty - gty); return Math.max(0, Math.max(dx, dy) + 0.414 * Math.min(dx, dy) - (goalFn ? 3 : 0)); };
      var crowd = function (tx, ty) { if (qAt(tx, ty)) return 0; var n = 0; for (var e = 0; e < 4; e++) if (M(tx + DIRS[e][0], ty + DIRS[e][1])) n++; return n * 0.45; };
      var found = -1, it = 0;
      while (Hp.length && it++ < 9000) {
        var c = heapPop(Hp)[1]; if (done[c]) continue; done[c] = 1;
        var cx = x0 + c % W, cy = y0 + ((c / W) | 0);
        if (isGoal(cx, cy) && (c === s0 || !M(cx, cy) || qAt(cx, cy))) { found = c; break; }
        var outC = !boxOf(cx, cy);
        for (var d = 0; d < 8; d++) {
          var ddx = d < 4 ? DIRS[d][0] : (d & 1 ? 1 : -1), ddy = d < 4 ? DIRS[d][1] : (d & 2 ? 1 : -1), nx = cx + ddx, ny = cy + ddy;
          if (nx < x0 || ny < y0 || nx >= x0 + W || ny >= y0 + H) continue;
          var n = (ny - y0) * W + (nx - x0); if (done[n]) continue;
          var cost;
          if (d < 4) { if (!stepOK(cx, cy, nx, ny, M)) continue; cost = 1; }
          else { // diagonal solo afuera, en terreno plano y con las dos casillas del costado libres
            if (!outC || boxOf(nx, ny) || boxOf(cx + ddx, cy) || boxOf(cx, cy + ddy)) continue;
            if (M(nx, ny) || M(cx + ddx, cy) || M(cx, cy + ddy)) continue; cost = 1.414;
          }
          cost += (slopeAt(nx, ny) ? 0.6 : 0) + crowd(nx, ny);
          var ng = G[c] + cost; if (ng >= G[n]) continue;
          G[n] = ng; prev[n] = c; heapPush(Hp, n, ng + hfn(nx, ny));
        }
      }
      if (found < 0) return null;
      var P = [], n2 = found; while (n2 !== s0 && n2 >= 0) { P.unshift({ x: x0 + n2 % W + 0.5, y: y0 + ((n2 / W) | 0) + 0.5 }); n2 = prev[n2]; }
      // por las bajadas de 2 va justo al medio de ambas (antes, encima y después)
      for (var t = 0; t < P.length; t++) {
        var sm = slopeMid(Math.floor(P[t].x), Math.floor(P[t].y)); if (!sm) continue;
        P[t].x += sm.ox; P[t].y += sm.oy;
        for (var u2 = -1; u2 <= 1; u2 += 2) { var Q2 = P[t + u2]; if (!Q2 || Q2.mid) continue; var ax2 = Math.floor(Q2.x) - Math.floor(P[t].x - sm.ox), ay2 = Math.floor(Q2.y) - Math.floor(P[t].y - sm.oy); if (Math.abs(ax2) === Math.abs(sm.ux) && Math.abs(ay2) === Math.abs(sm.uy)) { Q2.x += sm.ox; Q2.y += sm.oy; Q2.mid = true; } }
        P[t].mid = true;
      }
      // enderezar: afuera, si se ve directo (con el ancho de la máquina), salta los puntos del medio
      var clear = function (ax, ay, bx2, by2) {
        var L = Math.hypot(bx2 - ax, by2 - ay), nn = Math.ceil(L / 0.25), px = -(by2 - ay) / (L || 1), py = (bx2 - ax) / (L || 1);
        for (var k = 0; k <= nn; k++) { var f = k / nn, x = ax + (bx2 - ax) * f, y = ay + (by2 - ay) * f;
          for (var o = -1; o <= 1; o++) { var tx = Math.floor(x + px * o * 0.75), ty = Math.floor(y + py * o * 0.75); if (boxOf(tx, ty) || M(tx, ty)) return false; } }
        return true;
      };
      var out = [], ax3 = b.x, ay3 = b.y, i3 = 0;
      while (i3 < P.length) {
        var j3 = i3; if (!P[i3].mid) for (var k3 = P.length - 1; k3 > i3; k3--) { if (P[k3].mid) continue; if (clear(ax3, ay3, P[k3].x, P[k3].y)) { j3 = k3; break; } }
        out.push(P[j3]); ax3 = P[j3].x; ay3 = P[j3].y; i3 = j3 + 1;
      }
      if (!goalFn) out.push({ x: gx, y: gy });
      return out;
    }
    // avanzar hacia (tx, ty). 'arrived', 'moving' o lo que lo bloquea
    function drive(b, tx, ty, dt, tol, spMul) {
      var S = spec(b), dx = tx - b.x, dy = ty - b.y, L = Math.hypot(dx, dy);
      if (L < (tol || 0.3)) return 'arrived';
      if (b.b <= 0) return 'batería';
      var want = Math.atan2(dy, dx) + Math.PI / 2, da = Math.atan2(Math.sin(want - b.a), Math.cos(want - b.a));
      var turn = clamp(da, -dt * S.turn, dt * S.turn); b.a += turn; b.wd = (b.wd || 0) + Math.abs(turn) * 0.7;
      if (Math.abs(da) > 0.22) return 'moving'; // gira en el lugar (orugas) y recién después avanza
      var ctx = Math.floor(b.x), cty = Math.floor(b.y);
      var sp = Math.min(S.speed * (spMul || 1) * slopeSpeed(ctx, cty) * dt, L), nx = b.x + Math.sin(b.a) * sp, ny = b.y - Math.cos(b.a) * sp;
      if (!boxOf(ctx, cty) && !boxOf(Math.floor(nx), Math.floor(ny))) {
        var la = Math.min(1.3, L), ax = nx + dx / L * la, ay = ny + dy / L * la, atx = Math.floor(ax), aty = Math.floor(ay);
        if (wet(atx, aty)) return 'agua';
        if (wallSet.has(atx + ',' + aty)) return 'un muro';
        if (nearCoreOrPanel(atx, aty, 0.1)) return 'el núcleo';
        if (depthAt(atx, aty) > 0 && !slopeAt(atx, aty)) return 'el hoyo de la cantera';
        var ob = R.objectsNear(ax, ay, 0.8, near); for (var i = 0; i < ob.length; i++) if (BLOCK.test(ob[i].type)) return TREES[ob[i].type] ? 'un árbol' : 'una roca';
      }
      moveTo(b, nx, ny, sp, dt);
      return 'moving';
    }
    // mover y lo que eso trae: batería, ruedas, tierra que levantan, pasto que se quita
    function moveTo(b, nx, ny, sp, dt) {
      var S = spec(b);
      b.x = nx; b.y = ny; b.b = Math.max(0, b.b - sp * S.drainMove); b.wd = (b.wd || 0) + sp; b.mvT = time;
      if (Math.random() < dt * 16 * Q) {
        var wi = 4 + (Math.random() * 4 | 0), wp = lw(b, WHEELS[wi][0] * 1.05, WHEELS[wi][1] - 0.3), bk = { x: -Math.sin(b.a), y: Math.cos(b.a) };
        dust.push({ x: wp.x, y: wp.y, vx: bk.x * (1 + Math.random()) + (Math.random() - 0.5) * 1.2, vy: bk.y * (1 + Math.random()) + (Math.random() - 0.5) * 1.2, t: 0, life: 0.7 + Math.random() * 0.5, s: 0.35 + Math.random() * 0.35, c: 1 });
      }
      stripUnder(b);
    }
    // las ruedas pelan el pasto de la cantera por donde pasan
    // la máquina saca las rocas sueltas de la cantera y las lleva en la tolva (se quitan para todos)
    function takeRocks(b, tx, ty) {
      var ob = R.objectsNear(tx + 0.5, ty + 0.5, 0.8, near).filter(function (o2) { return ROCK.test(o2.type) && Math.floor(o2.x) === tx && Math.floor(o2.y) === ty; });
      ob.forEach(function (o2) { var y = rockYield(o2); cutTree(tx, ty); clods(o2.x, o2.y, 2, 6); for (var k in y) { b.ld[k] = (b.ld[k] || 0) + y[k]; b.ln += y[k]; } });
    }
    function stripUnder(b) {
      for (var oy = -1; oy <= 1; oy++) for (var ox = -1; ox <= 1; ox++) {
        var tx = Math.floor(b.x) + ox, ty = Math.floor(b.y) + oy, q = qAt(tx, ty); if (!q) continue;
        // solo lo que queda justo debajo: 2 casillas de ancho (el ancho de la máquina)
        var rx = tx + 0.5 - b.x, ry = ty + 0.5 - b.y, lat = rx * Math.cos(b.a) + ry * Math.sin(b.a), fwd = rx * Math.sin(b.a) - ry * Math.cos(b.a);
        if (Math.abs(lat) > 0.95 || Math.abs(fwd) > 0.75) continue;
        var k = qIdx(q, tx, ty); if (q.sp[k] || q.dd[k]) continue;
        q.sp[k] = 1; takeRocks(b, tx, ty); clearTile(tx, ty); save();
        for (var n = 0; n < 3 * Q + 1; n++) dust.push({ x: tx + Math.random(), y: ty + Math.random(), vx: (Math.random() - 0.5) * 1.5, vy: (Math.random() - 0.5) * 1.5, t: 0, life: 0.8, s: 0.5, c: 1 });
        if (Math.random() < Q) clods(tx + 0.5, ty + 0.5, 0, 3);
      }
    }
    // sigue el plan hacia (gx, gy)
    function goTo(b, gx, gy, dt, tol, spMul, goalFn) {
      var key = gx.toFixed(2) + ',' + gy.toFixed(2) + (goalFn ? 'g' : '');
      if (b.goal !== key || !b.path) { b.goal = key; b.path = plan(b, gx, gy, goalFn); b.detour = 0; if (!b.path) return 'no hay camino'; }
      if (!b.path.length) return 'arrived';
      var w = b.path[0], last = b.path.length === 1, r = drive(b, w.x, w.y, dt, last ? tol : 0.35, spMul);
      if (r === 'arrived') { if (!w.side) b.detour = 0; b.path.shift(); return b.path.length ? 'moving' : 'arrived'; }
      if (r !== 'moving' && r !== 'batería' && (b.detour || 0) < 4) {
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
      var turn = clamp(da, -dt * spec(b).turn, dt * spec(b).turn); b.a += turn; b.wd = (b.wd || 0) + Math.abs(turn) * 0.7;
      return Math.abs(da) < 0.08;
    }
    function canStandOut(tx, ty) { return !wet(tx, ty) && !wallSet.has(tx + ',' + ty) && !depthAt(tx, ty) && !solidObj(tx, ty) && !qAt(tx, ty) && !nearCoreOrPanel(tx, ty, 1.0); }

    // ---- IA de la máquina minera ----
    // 1) primero pasa por encima de toda la cantera y le quita el pasto;
    // 2) después cava capa por capa, hacia adelante, de a 2 casillas (el ancho de la máquina);
    // 3) la primera casilla de cada capa queda como bajada (de mortero si hay, si no de tierra o piedra);
    // 4) cuando se llena (o queda poca batería) sale por sus bajadas, deja la carga en el núcleo y vuelve.
    var DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    function hasSlopeTo(q, nd) { for (var k = 0; k < q.dd.length; k++) if (q.dd[k] === nd && q.rs[k]) return true; return false; }
    // ---- el camino de la cantera (como en las minas a cielo abierto) ----
    // Una bajada recta de 2 de ancho pegada a una pared: entra por una esquina y sigue en la misma fila, una rampa de 2 x 2
    // por capa (la de la capa 2 justo después de la de la capa 1, y así). El resto de la cantera se cava completo.
    // lc = [esquina, giro]: esquina 0 noroeste, 1 noreste, 2 suroeste, 3 sureste; giro 0 la bajada corre a lo largo de x, 1 de y.
    function lcSign(r, c) { var sx = c & 1 ? -1 : 1, sy = c & 2 ? -1 : 1; return { sx: sx, sy: sy, i0: sx > 0 ? 0 : r.w - 1, j0: sy > 0 ? 0 : r.h - 1 }; }
    function laneLen(r, lc) { return lc[1] ? r.h : r.w; }
    // capa más honda posible: cada capa pide 2 casillas más de bajada (la capa 3, 6 de largo)
    function quarryMaxLayer(q) { if (Math.min(q.w, q.h) < 2) return 1; return Math.max(1, Math.min(3, ((q.lc ? laneLen(q, q.lc) : Math.max(q.w, q.h)) / 2) | 0)); }
    // ¿qué rampa es esta casilla? (0 si no es del camino)
    function laneNd(q, i, j, lc) {
      lc = lc || q.lc; if (!lc) return 0; var S = lcSign(q, lc[0]), a = S.sx > 0 ? i : q.w - 1 - i, c = S.sy > 0 ? j : q.h - 1 - j, t = lc[1] ? c : a, x = lc[1] ? a : c;
      if (x > 1) return 0; var nd = (t >> 1) + 1; return nd <= quarryMaxLayer(q) ? nd : 0;
    }
    function maxD(q, i, j) { var ml = quarryMaxLayer(q), nd = q.lc ? laneNd(q, i, j) : 0; return nd || ml; }
    function rampBlock(r, nd, lc) {
      lc = lc || r.lc; if (!lc) return null;
      var S = lcSign(r, lc[0]), o = 2 * (nd - 1), alongX = !lc[1], L = laneLen(r, lc), T = [];
      if (o + 1 >= L || (alongX ? r.h : r.w) < 2) return null;
      if (nd > Math.max(1, Math.min(3, (L / 2) | 0))) return null;
      for (var b = 0; b < 2; b++) for (var a = 0; a < 2; a++) {
        var i = alongX ? S.i0 + S.sx * (o + a) : S.i0 + S.sx * b, j = alongX ? S.j0 + S.sy * b : S.j0 + S.sy * (o + a);
        T.push({ i: i, j: j, a: a, b: b });
      }
      var A = T.filter(function (t) { return t.a === 0; }), B = T.filter(function (t) { return t.a === 1; });
      var dir = alongX ? (S.sx > 0 ? 0 : 1) : (S.sy > 0 ? 2 : 3);
      return { A: A, B: B, all: A.concat(B), dir: dir };
    }
    function laneTiles(r, nd, lc) { var bl = rampBlock(r, nd, lc); return bl ? bl.all : []; }
    function laneDone(q, nd) { var t = laneTiles(q, nd); if (!t.length) return false; for (var k = 0; k < t.length; k++) if (!q.rs[t[k].j * q.w + t[k].i] || q.dd[t[k].j * q.w + t[k].i] !== nd) return false; return true; }
    function onLane(q, i, j, only) { if (!q.lc) return 0; var nd = laneNd(q, i, j); return only ? (nd === only ? nd : 0) : nd; }
    // la entrada (afuera, antes de la primera bajada) debe estar libre de árboles, rocas, agua y muros
    function laneOpen(r, lc) {
      var bl = rampBlock(r, 1, lc); if (!bl) return false; var D = DIRS[bl.dir];
      for (var k = 0; k < bl.A.length; k++) { var x = r.x0 + bl.A[k].i - D[0], y = r.y0 + bl.A[k].j - D[1]; if (blockedOut(x, y) || !inZone(x + 0.5, y + 0.5)) return false; }
      return true;
    }
    // la mejor esquina: entrada libre y cerca del núcleo (el viaje a descargar es corto); si se puede, la misma de antes
    function chooseLane(r, keep) {
      var c = st.core || { x: r.x0 + r.w / 2, y: r.y0 + r.h + 10 }, best = [0, 0], bs = 1e9;
      for (var k = 0; k < 8; k++) {
        var lc = [k >> 1, k & 1], bl = rampBlock(r, 1, lc); if (!bl) continue; var D = DIRS[bl.dir];
        var ex = r.x0 + (bl.A[0].i + bl.A[1].i) / 2 + 0.5 - D[0], ey = r.y0 + (bl.A[0].j + bl.A[1].j) / 2 + 0.5 - D[1];
        var sc = Math.hypot(ex - c.x, ey - c.y) + (laneOpen(r, lc) ? 0 : 1000) + (3 - Math.max(1, Math.min(3, (laneLen(r, lc) / 2) | 0))) * 40 + (keep && keep[0] === lc[0] && keep[1] === lc[1] ? -6 : 0);
        if (sc < bs) { bs = sc; best = lc; }
      }
      return best;
    }
    // canteras de antes (sin camino): se elige la esquina; sus bajadas viejas se desarman al final
    function ensureLane(q) { if (!q.lc) { q.lc = chooseLane(q); save(); } }
    // al agrandar: la misma esquina si sigue en el mismo lugar y libre; si no, la mejor nueva
    function growLane(q, r) {
      ensureLane(q); var S0 = lcSign(q, q.lc[0]), S1 = lcSign(r, q.lc[0]);
      if (q.x0 + S0.i0 === r.x0 + S1.i0 && q.y0 + S0.j0 === r.y0 + S1.j0 && laneOpen(r, q.lc)) return q.lc;
      return chooseLane(r, q.lc);
    }
    // una bajada vieja (fuera de la escalera) se desarma: queda como piso y devuelve su mortero
    function dismantle(q, k, why) {
      if (q.rs[k] === 3) { st.inv.mortero += 2; toast('La máquina desarmó una bajada vieja ' + why + ' y te devolvió 2 de cemento.'); }
      q.rs[k] = 0;
    }
    function anyGrass(q) { for (var k = 0; k < q.dd.length; k++) if (!q.sp[k] && !q.dd[k]) return true; return false; }
    function flatQ(q) { for (var k = 0; k < q.dd.length; k++) if (q.dd[k]) return false; return true; }
    // pasadas de 2 casillas a lo largo del lado más largo, empezando por el lado más cercano a la máquina
    function stripPlan(b, q) {
      var alongX = q.w >= q.h, n = Math.ceil((alongX ? q.h : q.w) / 2), out = [], ks = [];
      for (var k = 0; k < n; k++) ks.push(k);
      var c0 = alongX ? q.y0 + 1 : q.x0 + 1, c1 = alongX ? q.y0 + q.h - 1 : q.x0 + q.w - 1, bc = alongX ? b.y : b.x;
      if (Math.abs(bc - c1) < Math.abs(bc - c0)) ks.reverse();
      var a0 = (alongX ? q.x0 : q.y0) + 0.7, a1 = (alongX ? q.x0 + q.w : q.y0 + q.h) - 0.7, ba = alongX ? b.x : b.y, fwd = Math.abs(ba - a0) < Math.abs(ba - a1);
      ks.forEach(function (k) {
        var c = (alongX ? q.y0 : q.x0) + Math.min(2 * k + 1, (alongX ? q.h : q.w) - 1), s0 = fwd ? a0 : a1, s1 = fwd ? a1 : a0;
        out.push(alongX ? { x: s0, y: c } : { x: c, y: s0 }); out.push(alongX ? { x: s1, y: c } : { x: c, y: s1 }); fwd = !fwd;
      });
      return out;
    }
    function pickStrip(b, q, g) {
      var best = null, bs = 1e9, fx = Math.sin(b.a), fy = -Math.cos(b.a);
      for (var j = 0; j < q.h; j++) for (var i = 0; i < q.w; i++) {
        var k = j * q.w + i; if (q.sp[k] || q.dd[k]) continue;
        var tx = q.x0 + i, ty = q.y0 + j; if (!reach(g, tx, ty)) continue;
        var dx = tx + 0.5 - b.x, dy = ty + 0.5 - b.y, d = Math.hypot(dx, dy), ahead = d > 0.01 ? (dx * fx + dy * fy) / d : 0;
        var sc = d - ahead * 1.6 + j * 0.01;
        if (sc < bs) { bs = sc; best = { x: tx + 0.5, y: ty + 0.5 }; }
      }
      return best;
    }
    // la próxima tanda a cavar: la capa más alta primero, de a 2 casillas (la máquina va al medio de ambas),
    // desde casillas vecinas a las que se llega. Las bajadas solo se abren en la escalera (ver arriba).
    // dónde se para la máquina: un poco atrás del borde, salvo que atrás haya un árbol, roca, agua o muro (entonces justo en el borde)
    function standXY(mx, my, dir, S) { var bx = mx - dir[0] * S.back, by = my - dir[1] * S.back, tx = Math.floor(bx), ty = Math.floor(by); return !qAt(tx, ty) && blockedOut(tx, ty) ? [mx, my] : [bx, by]; }
    // trabajos a los que no pudo llegar: se saltan un rato para que elija otro
    function badJob(b, i, j, dir) { var t = b.bad && b.bad[i + ',' + j + ',' + dir[0] + ',' + dir[1]]; return t !== undefined && time - t < 25; }
    function laneJob(b, q, g, again) {
      for (var nd = 1; nd <= 3; nd++) {
        if (laneDone(q, nd)) continue;
        var bl = rampBlock(q, nd); if (!bl) return null;
        var dir = DIRS[bl.dir], kA = function (t) { return t.j * q.w + t.i; };
        // las casillas ya cavadas a esa capa (canteras de antes) se vuelven bajada sin cavar
        bl.all.forEach(function (t) { var kk = kA(t); if (q.dd[kk] === nd && !q.rs[kk]) q.rs[kk] = nd === 1 ? 1 : 2; });
        var row = bl.A.every(function (t) { return q.rs[kA(t)] && q.dd[kA(t)] === nd; }) ? 'B' : 'A', T = bl[row], st0 = [];
        for (var k = 0; k < T.length; k++) {
          var kk = kA(T[k]); if (q.dd[kk] !== nd - 1) return null;
          var sx = q.x0 + T[k].i - dir[0], sy = q.y0 + T[k].j - dir[1];
          if (row === 'A' && nd === 1 && !qAt(sx, sy) && (blockedOut(sx, sy) || !reach(g, sx, sy) || badJob(b, T[k].i, T[k].j, dir))) {
            // la entrada quedó tapada: si todavía no hay camino, se busca otra esquina libre
            if (!again && !laneTiles(q, 1).some(function (t) { return q.rs[kA(t)]; })) { var nl = chooseLane(q, q.lc); if (nl[0] !== q.lc[0] || nl[1] !== q.lc[1]) { q.lc = nl; save(); return laneJob(b, q, g, true); } }
            if (!b.blockT || time - b.blockT > 30) { b.blockT = time; toast('La entrada de la cantera está tapada (árbol, roca o muro): despéjala para que la máquina haga su bajada.'); }
            return null;
          }
          if (!reach(g, sx, sy) || depthAt(sx, sy) !== (row === 'A' ? nd - 1 : nd)) return null;
          st0.push(T[k]);
        }
        var a0 = st0[0], a1 = st0[1], mx = q.x0 + (a0.i + a1.i) / 2 + 0.5 - dir[0], my = q.y0 + (a0.j + a1.j) / 2 + 0.5 - dir[1];
        var match = row === 'B' ? q.rs[kA(bl.A[0])] : 0;
        if (badJob(b, a0.i, a0.j, dir)) return null;
        var sp0 = standXY(mx, my, dir, spec(b));
        return { i: a0.i, j: a0.j, i2: a1.i, j2: a1.j, nd: nd, dir: dir, fromTop: row === 'A', ramp: row, match: match, stx: sp0[0], sty: sp0[1], sc: nd * 1000 - 60 };
      }
      return null;
    }
    function pickDig(b, q, g, relax) {
      ensureLane(q);
      var S = spec(b), best = null, bs = 1e9, fx = Math.sin(b.a), fy = -Math.cos(b.a);
      var lj = laneJob(b, q, g); if (lj) { best = lj; bs = lj.sc; }
      for (var j = 0; j < q.h; j++) for (var i = 0; i < q.w; i++) {
        var k = j * q.w + i, d = q.dd[k]; if (d >= maxD(q, i, j)) continue;
        var tx = q.x0 + i, ty = q.y0 + j, nd = d + 1;
        if (onLane(q, i, j, nd) && !relax) continue; // la bajada de esta capa la abre laneJob
        var oldSlope = q.rs[k] > 0; if (oldSlope && !laneDone(q, d) && !relax) continue; // la bajada vieja se deja para el final
        for (var e = 0; e < 4; e++) {
          var dir = DIRS[e], sx = tx - dir[0], sy = ty - dir[1];
          if (!reach(g, sx, sy)) continue;
          var sd = depthAt(sx, sy); if (sd !== nd && !(relax && sd === d)) continue;
          // parada sobre una bajada: solo puede cavar hacia adelante, siguiendo la bajada (nunca de costado)
          if (slopeAt(sx, sy)) { var su = sdAt(sx, sy); if (su && (su[0] !== dir[0] || su[1] !== dir[1])) continue; }
          var fromTop = sd === d, px = dir[1], py = -dir[0];
          for (var sg = -1; sg <= 1; sg++) {
            var pair = sg !== 0, i2 = i + px * sg, j2 = j + py * sg;
            if (pair) {
              if (S.lane < 2 || i2 < 0 || j2 < 0 || i2 >= q.w || j2 >= q.h) continue;
              var k2 = j2 * q.w + i2; if (q.dd[k2] !== d || maxD(q, i2, j2) < nd || (onLane(q, i2, j2, nd) && !relax) || (q.rs[k2] && !oldSlope)) continue;
              if (!reach(g, sx + px * sg, sy + py * sg) || depthAt(sx + px * sg, sy + py * sg) !== sd) continue;
              if (slopeAt(sx + px * sg, sy + py * sg)) { var su2 = sdAt(sx + px * sg, sy + py * sg); if (su2 && (su2[0] !== dir[0] || su2[1] !== dir[1])) continue; }
            }
            var mx = sx + 0.5 + (pair ? px * sg * 0.5 : 0), my = sy + 0.5 + (pair ? py * sg * 0.5 : 0);
            if (badJob(b, i, j, dir)) continue;
            var spp = standXY(mx, my, dir, S), stx = spp[0], sty = spp[1], dist = Math.hypot(stx - b.x, sty - b.y), ahead = dir[0] * fx + dir[1] * fy;
            // carriles alineados (de a 2 desde el borde o desde la escalera): así no quedan columnas sueltas de 1
            var latA = px !== 0 ? Math.min(i, i2 === undefined || !pair ? i : i2) : Math.min(j, j2 === undefined || !pair ? j : j2), latX = px !== 0;
            var LS = q.lc ? lcSign(q, q.lc[0]) : { sx: 1, sy: 1 }, org = latX ? (LS.sx > 0 ? 0 : q.w % 2) : (LS.sy > 0 ? 0 : q.h % 2), aligned = pair && ((latA - org) % 2 + 2) % 2 === 0;
            // como un tractor arando: sigue derecho, filas a lo largo del lado largo, y se da vuelta solo al final de la fila
            var alongLong = (dir[0] !== 0) === (q.w >= q.h), turn = ahead > 0.9 ? -12 : ahead < -0.9 ? 3 : 1.5;
            var sc = nd * 1000 + dist + turn - (alongLong ? 4 : 0) + (qAt(sx, sy) ? 0 : 4) - (pair ? 30 : 0) - (aligned ? 8 : 0) + (oldSlope ? 500 : 0) + (fromTop ? 300 : 0);
            if (sc < bs) { bs = sc; best = { i: i, j: j, i2: pair ? i2 : undefined, j2: pair ? j2 : undefined, nd: nd, dir: dir, fromTop: fromTop, stx: stx, sty: sty }; }
          }
        }
      }
      return best;
    }
    // al final: las bajadas viejas que quedaron fuera de la escalera se desarman (si la escalera ya llega a esa capa)
    function cleanupOld(q) {
      var n = 0;
      for (var k = 0; k < q.dd.length; k++) { if (!q.rs[k]) continue; var i = k % q.w, j = (k / q.w) | 0; if (onLane(q, i, j) || !laneDone(q, q.dd[k])) continue; dismantle(q, k, 'que quedó fuera de la escalera'); n++; }
      if (n) save(); return n;
    }
    // ¿queda algo por cavar?
    function digLeft(q) { for (var j = 0; j < q.h; j++) for (var i = 0; i < q.w; i++) if (q.dd[j * q.w + i] < maxD(q, i, j)) return true; return false; }
    function nearestQuarry(b) { var best = null, bd = 1e9; st.q.forEach(function (q) { var d = Math.hypot(q.x0 + q.w / 2 - b.x, q.y0 + q.h / 2 - b.y); if (d < bd) { bd = d; best = q; } }); return best; }
    // dónde se puede descargar: en el suelo (capa 0), al lado del núcleo, en una casilla libre
    function coreGoal(tx, ty) { var c = st.core; return c && !depthAt(tx, ty) && Math.abs(tx + 0.5 - c.x) < CORE_S / 2 + 2.2 && Math.abs(ty + 0.5 - c.y) < CORE_S / 2 + 2.2 && !nearCoreOrPanel(tx, ty, 0.3); }
    function unloadPoint() { return { x: st.core.x - 0.6, y: st.core.y + CORE_S / 2 + 1.7 }; }
    function nearCore(b) { return st.core && !depthAt(Math.floor(b.x), Math.floor(b.y)) && Math.abs(b.x - st.core.x) < CORE_S / 2 + 2.6 && Math.abs(b.y - st.core.y) < CORE_S / 2 + 2.6; }
    function mineStep(b, dt) {
      var S = spec(b);
      if (st.q.indexOf(b.mq) < 0) b.mq = nearestQuarry(b);
      var q = b.mq; if (!q) { b.st = 'quieta'; toast('Primero marca una cantera (modo CONSTRUIR).'); return; }
      if (b.b < 0.06 && !b.job) { b.st = 'cargar'; b.resume = 'minar'; b.path = null; toast('A la máquina le queda poca batería: va a cargarse y después sigue.'); return; }
      // llena: a dejarlo al núcleo (descarga apenas llega cerca, por cualquier lado)
      if (b.ln >= S.cap || b.goHome) {
        if (!st.core) { b.st = 'quieta'; return; }
        if (nearCore(b)) { unloadMachine(b); b.goHome = false; b.path = null; b.homeFail = 0; return; }
        var up = unloadPoint(), r = goTo(b, st.core.x, st.core.y, dt, 0.8, 1, coreGoal);
        if (r === 'arrived') { unloadMachine(b); b.goHome = false; b.path = null; }
        else if (r !== 'moving') { b.path = null; b.homeFail = (b.homeFail || 0) + 1; if (b.homeFail > 3) { b.st = 'quieta'; b.homeFail = 0; toast('La máquina no puede llegar al núcleo: ' + r + '.'); } }
        return;
      }
      var btx = Math.floor(b.x), bty = Math.floor(b.y);
      // un trabajo en curso: cavar avanzando despacio
      if (b.job) {
        var J = b.job, dk = J.j * q.w + J.i;
        if (q.dd[dk] >= J.nd) { b.job = null; return; }
        if (J.ph === 'ir') {
          var rr = goTo(b, J.stx, J.sty, dt, 0.18);
          if (rr === 'moving') return;
          if (rr !== 'arrived') { (b.bad = b.bad || {})[J.i + ',' + J.j + ',' + J.dir[0] + ',' + J.dir[1]] = time; b.job = null; b.path = null; b.fail = (b.fail || 0) + 1; if (b.fail > 6) { b.fail = 0; b.st = 'quieta'; toast('La máquina se atascó: ' + rr + '. Muévela un poco y vuelve a darle MINAR.'); refreshUI(true); } return; }
          J.ph = 'girar'; b.path = null;
        }
        var tcx = q.x0 + J.i + 0.5 + (J.i2 !== undefined ? (J.i2 - J.i) * 0.5 : 0), tcy = q.y0 + J.j + 0.5 + (J.j2 !== undefined ? (J.j2 - J.j) * 0.5 : 0);
        if (J.ph === 'girar') { if (!faceTo(b, b.x + J.dir[0], b.y + J.dir[1], dt)) return; J.ph = 'cavar'; J.t = 0; J.x0 = b.x; J.y0 = b.y; }
        // cavar: la máquina va entrando de a poco mientras el taladro come la casilla
        var T = S.digTime[J.nd] * (J.i2 !== undefined ? 1.5 : 1);
        J.t += dt; var f = Math.min(1, J.t / T), adv = S.creep * f;
        var nx = J.x0 + J.dir[0] * adv, ny = J.y0 + J.dir[1] * adv;
        b.x = nx; b.y = ny; b.wd = (b.wd || 0) + S.creep / T * dt; b.dr = (b.dr || 0) + dt * 3; b.digging = true; b.mvT = time;
        b.armGo = null; J.f = f; J.q = q;
        digFX(b, tcx, tcy, J.nd, dt, J);
        if (f >= 1) {
          b.fail = 0;
          var two = J.i2 !== undefined && q.dd[J.j2 * q.w + J.i2] === J.nd - 1, sk = J.ramp ? rampKind(J.nd, J.ramp, J.match, two ? 2 : 1) : J.fromTop ? slopeKind(J.nd, two ? 2 : 1) : 0;
          digDone(b, q, J.i, J.j, J.nd, sk);
          if (two) digDone(b, q, J.i2, J.j2, J.nd, sk);
          b.armGo = null; b.job = null; b.hopT = time;
        }
        return;
      }
      // elegir el siguiente trabajo
      var g = boxOf(btx, bty) === q ? boxBFS(q, btx, bty) : null;
      if (!g) { // está afuera: ir a la casilla del anillo más cercana y seguir desde ahí
        var rn = ringNear(q, null, b.x, b.y); if (!rn) { b.st = 'quieta'; toast('La máquina no encuentra por dónde entrar a la cantera.'); return; }
        var r0 = goTo(b, rn.x + 0.5, rn.y + 0.5, dt, 0.4); if (r0 !== 'moving' && r0 !== 'arrived') { b.st = 'quieta'; toast('La máquina se detuvo: ' + r0 + '.'); }
        return;
      }
      // quitar el pasto: en pasadas rectas de lado a lado (como cortando el pasto), no casilla por casilla
      if (anyGrass(q)) {
        if (!b.sp || b.sp.q !== q) b.sp = { q: q, pts: flatQ(q) ? stripPlan(b, q) : [] };
        var P = b.sp.pts;
        if (P.length) { var w0 = P[0], r2 = drive(b, w0.x, w0.y, dt, 0.35, S.stripSpeed); if (r2 !== 'moving') P.shift(); return; }
      } else b.sp = null;
      var strip = pickStrip(b, q, g);
      if (strip) { var r1 = goTo(b, strip.x, strip.y, dt, 0.45, S.stripSpeed); if (r1 !== 'moving' && r1 !== 'arrived') b.path = null; return; }
      var t = pickDig(b, q, g);
      if (!t && digLeft(q)) t = pickDig(b, q, g, true); // recuperar canteras raras: se permite abrir camino por donde se pueda
      if (!t) {
        if (cleanupOld(q)) return;
        if (b.ln > 0) { b.goHome = true; return; }
        b.st = 'quieta'; toast(digLeft(q) ? 'La máquina no llega a lo que falta cavar desde aquí. Muévela cerca de la entrada y dale MINAR otra vez.' : (quarryMaxLayer(q) < 3 ? 'La cantera ya llegó a su capa más honda (capa ' + quarryMaxLayer(q) + '). Para llegar a la capa 3, AGRÁNDALA a 6 casillas de largo o más en el modo CONSTRUIR.' : 'La cantera ya está cavada hasta la capa 3. Puedes AGRANDARLA en el modo CONSTRUIR.')); refreshUI(true); return;
      }
      b.job = { i: t.i, j: t.j, i2: t.i2, j2: t.j2, nd: t.nd, dir: t.dir, fromTop: t.fromTop, ramp: t.ramp, match: t.match, ph: 'ir', stx: t.stx, sty: t.sty };
      b.path = null;
      // ya está parado ahí y mirando hacia el bloque: sigue cavando sin frenar (avanza parejo por la fila)
      var fa = Math.atan2(t.dir[0], -t.dir[1]), da0 = Math.abs(Math.atan2(Math.sin(fa - b.a), Math.cos(fa - b.a)));
      if (Math.hypot(b.x - t.stx, b.y - t.sty) < 0.12 && da0 < 0.08) { b.x = t.stx; b.y = t.sty; b.a = fa; b.job.ph = 'cavar'; b.job.t = 0; b.job.x0 = b.x; b.job.y0 = b.y; }
    }
    // efectos al cavar (pocas partículas y reutilizadas): el frente se agrieta y se desmorona hacia el taladro,
    // terrones en arco hasta la tolva, polvo bajo que se va con el viento, chispas o brillo en la piedra y el hierro,
    // barro si llueve, y un temblor leve cerca de la cámara
    var WIND = { x: 0.35, y: 0.12 };
    function digFX(b, tx, ty, nd, dt, J) {
      var tip = lw(b, (Math.random() - 0.5) * 1.2, 1.6), hop = lw(b, (Math.random() - 0.5) * 0.4, 0.05), wet2 = R.lastWet ? R.lastWet() : 0;
      WIND.x = 0.35 + Math.sin(time * 0.05) * 0.25; WIND.y = 0.12 + Math.cos(time * 0.07) * 0.2;
      // terrones que saltan del frente y caen en la tolva
      if (Math.random() < dt * 7 * Q) dust.push({ x: tip.x, y: tip.y, x0: tip.x, y0: tip.y, x1: hop.x, y1: hop.y, t: 0, life: 0.55 + Math.random() * 0.2, s: 0.13 + Math.random() * 0.09, k: 'arco', m: nd >= 2 ? (nd >= 3 ? 'oscura' : 'piedra') : 'terron' });
      // pedacitos que se desmoronan hacia el taladro
      if (Math.random() < dt * 6 * Q) clods(tip.x + J.dir[0] * 0.25, tip.y + J.dir[1] * 0.25, nd, 1);
      // polvo bajo que se queda y se va con el viento
      if (Math.random() < dt * 5 * Q) dust.push({ x: tip.x, y: tip.y, vx: WIND.x + (Math.random() - 0.5) * 0.4, vy: WIND.y + (Math.random() - 0.5) * 0.4, t: 0, life: 2.6 + Math.random() * 1.6, s: 0.9 + Math.random() * 0.7, k: 'nube', c: nd === 1 ? 1 : 0 });
      // piedra: chispas; hierro: brillo
      if (nd >= 2 && Math.random() < dt * 10 * Q) for (var k = 0; k < 2; k++) { var a = Math.random() * 6.28, v = 3 + Math.random() * 4; dust.push({ x: tip.x, y: tip.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, life: 0.18 + Math.random() * 0.15, s: 0.13, k: 'chispa' }); }
      if (nd >= 3 && (J.fe === undefined ? (J.fe = world.underground(tx, ty).hierro) : J.fe) > 0.15 && Math.random() < dt * 3 * Q) dust.push({ x: tip.x + (Math.random() - 0.5) * 0.6, y: tip.y + (Math.random() - 0.5) * 0.6, vx: 0, vy: 0, t: 0, life: 0.5, s: 0.35, k: 'brillo' });
      // barro si llueve (en la tierra)
      if (nd === 1 && wet2 > 0.05 && Math.random() < dt * 8 * Q) { var a2 = Math.random() * 6.28; dust.push({ x: tip.x, y: tip.y, vx: Math.cos(a2) * 1.6, vy: Math.sin(a2) * 1.6, z: 0, vz: 1.5 + Math.random() * 1.5, t: 0, life: 0.7, s: 0.1, k: 'barro' }); }
      if (Q >= 0.6 && Math.hypot(b.x - pos.x, b.y - pos.y) < 14) shakeAmt = Math.max(shakeAmt, nd >= 2 ? 0.04 : 0.025);
    }
    // el frente que se está cavando: lo que queda del bloque retrocede de a poco, con la pared rota encima del taladro
    // el frente de excavación: el bloque se desmorona en 4 pedazos desparejos que retroceden con el taladro.
    // Lo que queda del bloque, su talud y su borde se dibujan encima de la máquina: la punta del taladro queda metida en la tierra.
    // capas continuas: la textura grande cubre 4 x 4 casillas y se toma según la posición en el mundo (sin cortes entre casillas)
    function m4(v) { return ((v % 4) + 4) % 4; }
    function tileUV(d, tx, ty, x0, y0, x1, y1) {
      var AM = AM_ || R.amap(); if (x0 === undefined) { x0 = 0; y0 = 0; x1 = 1; y1 = 1; }
      if (!d) return subUV(AM.capa0, x0, y0, x1, y1);
      var big = AM['capaW' + d]; if (!big) return subUV(AM['capa' + d], x0, y0, x1, y1);
      return subUV(big, (m4(tx) + x0) / 4, (m4(ty) + y0) / 4, (m4(tx) + x1) / 4, (m4(ty) + y1) / 4);
    }
    // variación suave de color (manchas grandes, no casilla por casilla)
    function vnoise(x, y) { var xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy); var a = hsh(xi, yi, 91), b = hsh(xi + 1, yi, 91), c = hsh(xi, yi + 1, 91), e = hsh(xi + 1, yi + 1, 91); return a + (b - a) * u + (c - a) * v + (a - b - c + e) * u * v; }
    function softShade(tx, ty) { return 0.94 + vnoise(tx / 5.3, ty / 5.3) * 0.08 + vnoise(tx / 2.1 + 7, ty / 2.1) * 0.03; }
    function subUV(uv, x0, y0, x1, y1) { return uv ? [uv[0] + (uv[2] - uv[0]) * x0, uv[1] + (uv[3] - uv[1]) * y0, uv[0] + (uv[2] - uv[0]) * x1, uv[1] + (uv[3] - uv[1]) * y1] : null; }
    function drawDigFaces(AM) {
      st.bld.forEach(function (b) {
        var J = b.job; if (!J || J.ph !== 'cavar' || !J.q) return; var q = J.q, f = J.f || 0, D = J.dir, P = [-D[1], D[0]];
        var wob = Math.sin(Math.PI * Math.min(1, f)) * 0.5;
        [[J.i, J.j], J.i2 !== undefined ? [J.i2, J.j2] : null].forEach(function (t) {
          if (!t) return; var tx = q.x0 + t[0], ty = q.y0 + t[1], cx = tx + 0.5, cy = ty + 0.5, k = t[1] * q.w + t[0], d = q.dd[k], nd = J.nd;
          // piso nuevo debajo (se ve donde ya se cavó)
          var ns = Math.pow(0.76, nd - 1) * softShade(tx, ty); quad(low, cx, cy, 1.012, 1.012, 0, tileUV(nd, tx, ty), ns, ns, ns, 1, 0);
          var wc = WALLC[nd] || WALLC[1], th = 0.24 + 0.2 * (nd - d - 1), sh = (d ? Math.pow(0.76, d - 1) * softShade(tx, ty) : 1);
          var ang = Math.atan2(-D[0], D[1]) + Math.PI, la = Math.atan2(D[0], -D[1]);
          // la tierra se desmorona en pedazos chicos; la piedra se rompe en trozos más grandes y a saltos
          var NP = nd === 1 ? 6 : 4, PW = 1 / NP, stone = nd >= 2;
          for (var p = 0; p < NP; p++) {
            // cada pedazo va a su ritmo y a mordidas: el frente queda desparejo y cambia mientras el taladro trabaja
            var bite = Math.floor(f * (stone ? 4 : 7) + hsh(tx + p, ty, 3) * 2), jg = (hsh(tx * 8 + p, ty + bite * 13, 7 + nd) - 0.5) * wob;
            var rp = Math.max(0, Math.min(1, 1 - f + jg)); if (rp < 0.02) continue;
            var v0 = -0.5 + p * PW, vc = v0 + PW / 2, uc = 0.5 - rp / 2;
            var px = cx + D[0] * uc + P[0] * vc, py = cy + D[1] * uc + P[1] * vc;
            // rectángulo del pedazo dentro de la casilla (0..1) para recortar la textura
            var lx0 = D[0] ? (D[0] > 0 ? 1 - rp : 0) : (P[0] > 0 ? p * PW : 1 - (p + 1) * PW), ly0 = D[1] ? (D[1] > 0 ? 1 - rp : 0) : (P[1] > 0 ? p * PW : 1 - (p + 1) * PW);
            var lw2 = D[0] ? rp : PW, lh2 = D[1] ? rp : PW, ww = D[0] ? rp : PW + 0.02, hh2 = D[0] ? PW + 0.02 : rp;
            var cr = sh * (1 - f * 0.22);
            quad(high, px, py, ww, hh2, 0, tileUV(d, tx, ty, lx0, ly0, lx0 + lw2, ly0 + lh2), cr, cr, cr, 1, 0);
            quad(high, px, py, ww, hh2, 0, subUV(AM.grieta, lx0, ly0, lx0 + lw2, ly0 + lh2), 1, 1, 1, Math.min(1, f * 1.8), 0);
            // el talud del frente (pared rota) y su sombra sobre lo ya cavado
            var fu = 0.5 - rp, fx = cx + D[0] * fu + P[0] * vc, fy = cy + D[1] * fu + P[1] * vc;
            var tl = 0.86 + hsh(tx + p, ty + bite, 11) * 0.3, tth = th * (0.8 + hsh(tx + p, ty + bite, 12) * 0.5), tw = (stone ? 0.82 : 0.9) + hsh(tx * 3 + p, ty + bite, 14) * 0.25;
            quad(high, fx - D[0] * tth / 2, fy - D[1] * tth / 2, PW + 0.04, tth, ang + (hsh(tx + p, ty + bite, 13) - 0.5) * (stone ? 0.5 : 0.25), subUV(AM.pared, p * PW, 0, (p + 1) * PW, 1), wc[0] * tw * tl, wc[1] * tw * tl, wc[2] * tw * tl, 1, 0);
            quad(high, fx - D[0] * (tth + 0.07), fy - D[1] * (tth + 0.07), D[0] ? 0.14 : PW + 0.04, D[0] ? PW + 0.04 : 0.14, 0, null, 0, 0, 0, 0.32, 7);
            quad(high, fx + D[0] * 0.06, fy + D[1] * 0.06, PW + 0.1, 0.36, la + (hsh(tx + p, ty + bite, 15) - 0.5) * 0.4, AM.labio, 1, 1, 1, 0.92, 0);
            // trozos sueltos al pie del frente: terrones en la tierra, lajas angulosas en la piedra
            for (var c = 0; c < (stone ? 2 : 3); c++) {
              var hc = hsh(tx * 5 + p * 3 + c, ty + bite * 7, 21), hd = hsh(tx * 5 + p * 3 + c, ty + bite * 7, 22); if (hc < 0.35) continue;
              var cs = stone ? 0.09 + hd * 0.11 : 0.06 + hd * 0.07, cu = fu - 0.08 - hd * 0.3, cv = v0 + hc * PW;
              var gcc = stone ? (nd >= 3 ? 0.3 : 0.58) : 0.36;
              quad(high, cx + D[0] * cu + P[0] * cv, cy + D[1] * cu + P[1] * cv, cs, cs * (stone ? 0.7 : 0.85), hc * 6.28, null, gcc * (stone ? 1 : 1.25), gcc, gcc * (stone ? 1.06 : 0.72), 1, 7);
            }
          }
          // al final la punta del taladro pasa el borde de la casilla: la tierra de al lado la tapa (queda metida, no encima)
          if (f > 0.45) {
            var bi = t[0] + D[0], bj = t[1] + D[1], inQ = bi >= 0 && bj >= 0 && bi < q.w && bj < q.h, bd = inQ ? q.dd[bj * q.w + bi] : -1;
            var ex2 = cx + D[0] * 0.71, ey2 = cy + D[1] * 0.71;
            if (inQ && bd === d && !q.rs[bj * q.w + bi]) { var bx0 = D[0] ? (D[0] > 0 ? 0 : 0.58) : 0, by0 = D[1] ? (D[1] > 0 ? 0 : 0.58) : 0; quad(high, ex2, ey2, D[0] ? 0.42 : 1.012, D[0] ? 1.012 : 0.42, 0, tileUV(d, tx + D[0], ty + D[1], bx0, by0, bx0 + (D[0] ? 0.42 : 1), by0 + (D[1] ? 0.42 : 1)), sh, sh, sh, 1, 0); }
            else if (bd < d) quad(high, ex2, ey2, 1.12, 0.46, la, AM.labio, 1, 1, 1, 1, 0);
          }
          // bordes de los costados (si al lado está más hondo): solo a lo largo de lo que falta cavar
          var rem = Math.max(0, 1 - f);
          if (rem > 0.04) for (var sg = -1; sg <= 1; sg += 2) {
            var ni = t[0] + P[0] * sg, nj = t[1] + P[1] * sg, nd2 = ni < 0 || nj < 0 || ni >= q.w || nj >= q.h ? -1 : q.dd[nj * q.w + ni];
            var isPair = J.i2 !== undefined && ((ni === J.i && nj === J.j) || (ni === J.i2 && nj === J.j2)); if (isPair || nd2 <= d) continue;
            var ox = cx + P[0] * sg * 0.31 + D[0] * (0.5 - rem / 2), oy = cy + P[1] * sg * 0.31 + D[1] * (0.5 - rem / 2);
            quad(high, ox, oy, rem * 1.05, 0.38, Math.atan2(-P[0] * sg, P[1] * sg), AM.labio, 1, 1, 1, 0.85, 0);
          }
        });
      });
    }
    function clods(x, y, nd, n) {
      for (var k = 0; k < n; k++) { var a = Math.random() * 6.28, v = 0.8 + Math.random() * 1.8; dust.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, z: 0, vz: 2 + Math.random() * 2.5, t: 0, life: 1.2, s: 0.12 + Math.random() * 0.1, k: nd >= 2 ? 'piedra' : 'terron' }); }
    }
    // la bajada que deja la máquina: de mortero si alcanza (2 por casilla), si no de tierra o piedra
    function slopeKind(nd, n) {
      if (st.inv.mortero >= 2 * n) { st.inv.mortero -= 2 * n; toast('La máquina hizo su bajada' + (n > 1 ? ' de 2' : '') + ' a la capa ' + nd + ' con cemento.'); return 3; }
      toast('La máquina dejó una bajada' + (n > 1 ? ' de 2' : '') + ' de ' + (nd === 1 ? 'tierra' : 'piedra') + ' a la capa ' + nd + ' (con ' + 2 * n + ' de cemento sería más rápida).');
      return nd === 1 ? 1 : 2;
    }
    // la bajada de 2 x 2 del camino: de cemento si alcanza (2 por casilla, 8 en total), si no de tierra o piedra
    function rampKind(nd, row, match, n) {
      var nat = nd === 1 ? 1 : 2;
      if (row === 'B') { if (match === 3 && st.inv.mortero >= 2 * n) { st.inv.mortero -= 2 * n; return 3; } return match === 3 ? nat : (match || nat); }
      if (st.inv.mortero >= 8) { st.inv.mortero -= 2 * n; toast('La máquina empezó la bajada a la capa ' + nd + ' con cemento.'); return 3; }
      toast('La máquina hace la bajada a la capa ' + nd + ' de ' + (nd === 1 ? 'tierra' : 'piedra') + ' (con 8 de cemento sería más rápida).');
      return nat;
    }
    function digDone(b, q, i, j, nd, sk) {
      var tx = q.x0 + i + 0.5, ty = q.y0 + j + 0.5, k = j * q.w + i, S = spec(b);
      if (q.rs[k] && !sk) dismantle(q, k, 'al cavar más hondo');
      q.dd[k] = nd; q.sp[k] = 1; b.b = Math.max(0, b.b - S.drainDig); takeRocks(b, q.x0 + i, q.y0 + j); clearTile(q.x0 + i, q.y0 + j);
      // primera casilla de la capa: queda como bajada
      if (sk) q.rs[k] = sk;
      q.heap = (q.heap || 0) + 1;
      var u = world.underground(tx, ty), add = {};
      if (nd === 1) add.tierra = 3; else if (nd === 2) add.piedra = 2;
      else { add.oscura = 1; if (Math.random() < u.hierro * 1.3) add.hierro = 1 + (Math.random() < u.hierro * 0.5 ? 1 : 0); if (Math.random() < u.litio * 0.7) add.litio = 1; }
      for (var k2 in add) { b.ld[k2] = (b.ld[k2] || 0) + add[k2]; b.ln += add[k2]; }
      for (var n = 0; n < 6 * Q + 2; n++) dust.push({ x: tx + (Math.random() - 0.5), y: ty + (Math.random() - 0.5), vx: (Math.random() - 0.5) * 1.6, vy: (Math.random() - 0.5) * 1.6, t: 0, life: 1.3, s: 0.8 + Math.random() * 0.5, c: nd === 1 ? 1 : 0 });
      save();
    }
    function unloadMachine(b) {
      var parts = []; for (var k in b.ld) if (b.ld[k]) { st.inv[k] += b.ld[k]; parts.push('+' + b.ld[k] + ' ' + NAMES[k].toLowerCase()); }
      b.ld = {}; b.ln = 0; save(); if (parts.length) toast('La máquina dejó en el núcleo: ' + parts.join(', ') + '.'); refreshUI(true);
    }

    // ---------- manejar una máquina (doble toque) ----------
    var drv = null, drvDrill = false, lastTap = null;
    function startDrive(b) {
      drv = b; b.st = 'manual'; b.path = null; b.armGo = null; b.job = null; drvDrill = false; sel = b; awaitMove = awaitArm = false;
      document.body.classList.add('m-maneja'); toast('Manejas la máquina: muévete con el joystick o WASD. VOLVER AL DRON para salir.'); refreshUI(true);
    }
    function stopDrive() {
      if (!drv) return; drv.st = 'quieta'; drv.armGo = null; drv = null; drvDrill = false;
      document.body.classList.remove('m-maneja'); save(); refreshUI(true);
    }
    // la casilla frente al taladro y si se puede cavar a mano
    function frontDig(b) {
      var t = lw(b, 0, 1.55), tx = Math.floor(t.x), ty = Math.floor(t.y), q = qAt(tx, ty);
      if (!q) return null;
      var i = tx - q.x0, j = ty - q.y0, d = q.dd[j * q.w + i], cd = depthAt(Math.floor(b.x), Math.floor(b.y));
      if (d >= maxD(q, i, j)) return { q: q, i: i, j: j, why: d >= 3 ? 'Ya está en la capa 3.' : 'Esa casilla es parte de la bajada: no se cava más hondo.' };
      if (cd !== d && cd !== d + 1) return { q: q, i: i, j: j, why: 'Desde aquí no se alcanza: baja por una bajada.' };
      var r = { q: q, i: i, j: j, why: '', fromTop: cd === d };
      // el taladro es ancho: si al lado hay otra casilla igual, cava las 2 juntas
      for (var sg = -1; sg <= 1; sg += 2) {
        var t2 = lw(b, sg * 0.5, 1.55), tx2 = Math.floor(t2.x), ty2 = Math.floor(t2.y);
        if ((tx2 === tx && ty2 === ty) || qAt(tx2, ty2) !== q) continue;
        var i2 = tx2 - q.x0, j2 = ty2 - q.y0; if (q.dd[j2 * q.w + i2] !== d || maxD(q, i2, j2) <= d) continue;
        r.i2 = i2; r.j2 = j2; break;
      }
      return r;
    }
    // entrada del jugador mientras maneja: el joystick dice hacia dónde ir
    function driveInput(mx, my, turbo, dt) {
      var b = drv; if (!b) return null; var S = spec(b);
      if (b.p < 1 || st.bld.indexOf(b) < 0) { stopDrive(); return null; }
      var L = Math.hypot(mx, my);
      b.mv = 0;
      if (L > 0.15 && b.b > 0) {
        var want = Math.atan2(my, mx) + Math.PI / 2, da = Math.atan2(Math.sin(want - b.a), Math.cos(want - b.a));
        var turn = clamp(da, -dt * S.turn * 1.1, dt * S.turn * 1.1); b.a += turn; b.wd = (b.wd || 0) + Math.abs(turn) * 0.7;
        if (Math.abs(da) < 0.9) {
          var ctx = Math.floor(b.x), cty = Math.floor(b.y);
          var sp = (turbo ? S.speed * 1.4 : S.speed) * slopeSpeed(ctx, cty) * Math.min(1, L) * dt * Math.max(0.2, Math.cos(da)), nx = b.x + Math.sin(b.a) * sp, ny = b.y - Math.cos(b.a) * sp;
          var f = lw({ x: nx, y: ny, a: b.a }, 0, 1.1), ntx = Math.floor(nx), nty = Math.floor(ny);
          if (stepOK(ctx, cty, ntx, nty) && stepOK(ntx, nty, Math.floor(f.x), Math.floor(f.y))) { moveTo(b, nx, ny, sp, dt); b.mv = sp / dt; }
          else if (!b.bumpT || time - b.bumpT > 2.5) { b.bumpT = time; toast(depthAt(ctx, cty) ? 'Es un talud alto: sube o baja por la bajada.' : 'Hay algo en el camino.'); }
        }
      }
      if (drvDrill) {
        var fd = frontDig(b);
        b.dr = (b.dr || 0) + dt * 3; b.digging = true;
        if (fd && !fd.why && b.ln < S.cap && b.b > 0) {
          var nd = fd.q.dd[fd.j * fd.q.w + fd.i] + 1, tc = { x: fd.q.x0 + fd.i + 0.5, y: fd.q.y0 + fd.j + 0.5 };
          b.mdig = (b.mdig && b.mdig.k === fd.i + ',' + fd.j + ',' + nd) ? b.mdig : { k: fd.i + ',' + fd.j + ',' + nd, t: 0 };
          b.mdig.t += dt; b.armGo = { x: tc.x + Math.sin(time * 3) * 0.3, y: tc.y + Math.cos(time * 2.3) * 0.3 };
          digFX(b, tc.x, tc.y, nd, dt);
          if (b.mdig.t >= S.digTime[nd] * (fd.i2 !== undefined ? 1.5 : 1)) {
            var two = fd.i2 !== undefined, sk = fd.fromTop && !hasSlopeTo(fd.q, nd) ? slopeKind(nd, two ? 2 : 1) : 0;
            digDone(b, fd.q, fd.i, fd.j, nd, sk); if (two) digDone(b, fd.q, fd.i2, fd.j2, nd, sk);
            b.mdig = null; b.armGo = null;
          }
        } else { b.armGo = null; if (fd && fd.why && (!b.digWhyT || time - b.digWhyT > 3)) { b.digWhyT = time; toast(fd.why); } else if (b.ln >= S.cap && (!b.digWhyT || time - b.digWhyT > 3)) { b.digWhyT = time; toast('Carga llena: llévala cerca del núcleo para descargar.'); } }
      }
      if (b.ln > 0 && nearCore(b)) unloadMachine(b);
      return b;
    }

    // ---------- máquina minera ----------
    // local (lx a la derecha, ly hacia adelante) a mundo
    function lw(b, lx, ly) { var s = Math.sin(b.a), c = Math.cos(b.a); return { x: b.x + c * lx + s * ly, y: b.y + s * lx - c * ly }; }
    // orugas: una a cada lado, metidas bajo la carrocería; ancho total 1.7 (cabe en su carril de 2 con margen)
    var TRX = 0.66, TRW = 0.36, TRL = 1.8;
    var WHEELS = [[-TRX, 0.6], [TRX, 0.6], [-TRX, 0.2], [TRX, 0.2], [-TRX, -0.2], [TRX, -0.2], [-TRX, -0.6], [TRX, -0.6]];
    // dibuja la máquina; ghost: plano (azul o rojo) con alfa; p: cuánto está armada
    function drawMachine(b, AM, ghost, gcol) {
      var dsh = ghost ? 1 : 1 - 0.12 * depthAt(Math.floor(b.x), Math.floor(b.y));
      // el motor siempre vibra un poco y suelta humo (más cuando trabaja)
      if (!ghost && b.p >= 1) {
        var busy = b.digging || time - (b.mvT || 0) < 0.3, vib = (busy ? 0.022 : 0.012) * Math.sin(time * 47 + b.x);
        b = { x: b.x + Math.cos(b.a) * vib, y: b.y + Math.sin(b.a) * vib, a: b.a, wd: b.wd, dr: b.dr, arm: b.arm, armS: b.armS, armShut: b.armShut, armT: b.armT, _src: b };
        if (Math.random() < (busy ? 5 : 1.6) * Q * 0.016) { var ex = lw(b, 0.24, 0.55); dust.push({ x: ex.x, y: ex.y, vx: (Math.random() - 0.5) * 0.4, vy: -0.6 - Math.random() * 0.4, t: 0, life: 1.2, s: 0.25, c: 0 }); }
      }
      var k = ghost ? 4 : 0, r = ghost ? gcol[0] : dsh, g = ghost ? gcol[1] : dsh, bl = ghost ? gcol[2] : dsh, al = ghost ? ghost : 1;
      if (!ghost) quad(high, b.x + 0.35, b.y + 0.45, 1.9, 2.6, b.a, AM.sombra, 0, 0, 0, 0.45, 0);
      // seleccionada: un borde del color de la facción que sigue la forma de la máquina (silueta un poco más grande, detrás)
      if (!ghost && sel === (b._src || b)) {
        var OS = 1.13, oc = FC;
        for (var oi = -1; oi <= 1; oi += 2) { var ow = lw(b, oi * TRX, 0); quad(high, ow.x, ow.y, TRW + 0.12, TRL + 0.12, b.a, AM.oruga0, oc[0], oc[1], oc[2], 1, 8); }
        quad(high, b.x, b.y, 2.2 * OS, 2.2 * OS, b.a, AM.minera, oc[0], oc[1], oc[2], 1, 8);
        var od = lw(b, 0, 1.27); quad(high, od.x, od.y, 0.95 * 1.25, 0.75 * 1.3, b.a, AM.taladro0, oc[0], oc[1], oc[2], 1, 8);
      }
      // orugas: avanzan juntas al andar y en sentido contrario al girar en el lugar
      var src0 = b._src || b; if (!ghost) { if (src0._pa === undefined) src0._pa = src0.a; var dA = Math.atan2(Math.sin(src0.a - src0._pa), Math.cos(src0.a - src0._pa)); src0._pa = src0.a; src0.tw = (src0.tw || 0) + dA * 0.6; }
      for (var i = -1; i <= 1; i += 2) { var ph = (src0.wd || 0) - (src0.tw || 0) * i * 1.6, tf = ((ph * 14 | 0) % 4 + 4) % 4, w = lw(b, i * TRX, 0); quad(high, w.x, w.y, TRW, TRL, b.a, AM['oruga' + tf], r, g, bl, al, k); }
      quad(high, b.x, b.y, 2.2, 2.2, b.a, AM.minera, r, g, bl, al, k);
      var d = lw(b, 0, 1.25);
      quad(high, d.x, d.y, 0.95, 0.75, b.a, AM['taladro' + (((b.dr || 0) * 9 | 0) % 3 + 3) % 3], r, g, bl, al, k);
      // el taladro gira tan rápido que se ve borroso
      if (!ghost && (b._src || b).digging) quad(high, d.x, d.y, 1.0, 0.8, b.a + time * 9, null, 0.85, 0.85, 0.9, 0.18, 7);
      // la tolva se ve llenar con lo que va cavando
      var src = b._src || b, fill = !ghost && src.ln ? Math.min(1, src.ln / spec(src).cap) : 0;
      if (fill > 0) { var mat = (src.ld.oscura || 0) > (src.ld.piedra || 0) && (src.ld.oscura || 0) > (src.ld.tierra || 0) ? 'montonP' : (src.ld.piedra || 0) > (src.ld.tierra || 0) ? 'montonP' : 'monton', hp = lw(b, 0, 0.02), hs = 0.35 + fill * 0.6, dk = (src.ld.oscura || 0) > (src.ld.piedra || 0) ? 0.55 : 1; quad(high, hp.x, hp.y, hs, hs * 0.9, b.a, AM[mat], dsh * dk, dsh * dk, dsh * dk, 1, 0); }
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
        if (r === 'arrived' || (b.st === 'cargar' && st.core && Math.hypot(b.x - gx, b.y - gy) < 1.6)) { b.st = 'quieta'; b.path = null; save(); refreshUI(true); }
        else if (r === 'batería') { b.st = 'quieta'; toast('La máquina se quedó sin batería.'); refreshUI(true); }
        else if (r !== 'moving') { b.st = 'quieta'; b.path = null; toast('La máquina se detuvo: hay ' + r + ' en el camino.'); refreshUI(true); }
      } else if (b.st === 'minar') mineStep(b, dt);
      // terminó de cargarse: si estaba minando, vuelve sola a la cantera
      if (b.st === 'quieta' && b.resume && b.b >= 0.97) { b.st = b.resume; b.resume = null; b.path = null; refreshUI(true); }
      if (b.armGo && b.st !== 'quieta' && b.st !== 'minar' && b.st !== 'manual') b.armGo = null;
      updArm(b, dt);
      // cargarse con el panel
      if (st.core) { var p2 = panelPos(); b.chg = Math.hypot(b.x - p2.x, b.y - p2.y) < 3.6 && sun > 0.02 && b.b < 1 && unfold >= 1; if (b.chg) b.b = Math.min(1, b.b + dt * sun * spec(b).charge); }
      drawMachine(b, AM, 0, null);
      if (b.chg) { var bp2 = lw(b, 0, -0.2); quad(high, bp2.x, bp2.y, 0.9, 0.9, 0, AM.brillo, 0.5, 0.85, 1, 0.4 + 0.3 * Math.sin(time * 4), 1); }
      if (sel === b) {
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
      mode = m; tool = null; bp = null; awaitMove = false; awaitArm = false; if (m !== 'comando') sel = (sel === 'core' || sel === 'pad') && m === 'construir' ? sel : null;
      document.querySelectorAll('#gMode button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-m') === m); });
      document.body.classList.toggle('m-vista', m === 'vista'); document.body.classList.toggle('m-construir', m === 'construir'); document.body.classList.toggle('m-comando', m === 'comando');
      hintMsg = null; refreshUI(true);
    }
    function setTool(t) { tool = tool === t ? null : t; bp = null; sel = null; qa = qp = null; brA = brP = null; selQ = null; growQ = null; if (pump && t !== 'agua') pump = null; if (tool === 'minera') bp = { x: Math.round((pos.x + 3) * 2) / 2, y: Math.round(pos.y * 2) / 2, a: 0 }; refreshUI(true); }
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
    // BORRAR: botón aparte (no va en el menú de construcción)
    if ($('gDel')) $('gDel').onclick = function (e) { e.stopPropagation(); if (!st.core) { toast('Primero baja tu núcleo.'); return; } setTool('borrar'); o.audio && o.audio.blip && o.audio.blip('click'); };
    function refreshUI(force) {
      if ($('gDel')) $('gDel').classList.toggle('on', tool === 'borrar');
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
          var HD = { talar: 'TALAR Y PICAR <span>árboles y rocas</span>', sonda: 'SONDA', agua: 'AGUA <span>el dron la saca de un río</span>', cantera: 'CANTERA <span>marca dos esquinas</span>', rampa: 'RAMPA <span>' + costTxt(COST2.rampa) + '</span>', muro: 'MURO <span>' + costTxt(COST2.muro) + ' c/u</span>', puente: 'PUENTE <span>' + costTxt(COST2.puenteTile) + ' por casilla</span>', minera: 'MÁQUINA MINERA <span>' + COST.minera.piezas + ' piezas · ' + COST.minera.litio + ' litio</span>', lanzadera: 'LANZADERA <span>' + costTxt(COST2.lanzadera) + '</span>', borrar: 'BORRAR <span>te devuelve todo</span>' };
          head.innerHTML = HD[tool] || (!st.core ? 'NÚCLEO <span>colgando del gancho</span>' : 'CONSTRUIR');
          bar.appendChild(head);
          var grid = document.createElement('div'); grid.className = 'gbgrid';
          if (!st.core) grid.appendChild(tile('nucleo', 'SOLTAR', dropCore, false, !!drop, true));
          else if (canLift()) grid.appendChild(tile('nucleo', 'LEVANTAR', liftCore, false, false, false));
          else grid.appendChild(tile('nucleo', 'NÚCLEO', function () { tool = null; bp = null; sel = 'core'; }, sel === 'core', false, false));
          grid.appendChild(tile('talar', 'TALAR Y PICAR', function () { setTool('talar'); }, tool === 'talar'));
          grid.appendChild(tile('sonda', 'SONDA', function () { setTool('sonda'); }, tool === 'sonda'));
          grid.appendChild(tile('agua', 'AGUA', function () { setTool('agua'); }, tool === 'agua'));
          grid.appendChild(tile('cantera', 'CANTERA', function () { setTool('cantera'); }, tool === 'cantera', !st.core));
          grid.appendChild(tile('rampa', 'RAMPA', function () { setTool('rampa'); }, tool === 'rampa', !st.q.length));
          grid.appendChild(tile('muro', 'MURO', function () { setTool('muro'); }, tool === 'muro', !st.core));
          grid.appendChild(tile('puente', 'PUENTE', function () { setTool('puente'); }, tool === 'puente', !st.core));
          grid.appendChild(tile('minera', 'MINERA', function () { setTool('minera'); }, tool === 'minera', !st.core));
          grid.appendChild(tile('lanzadera', st.pad ? 'COHETES' : 'LANZADERA', function () { if (st.pad) { tool = null; bp = null; sel = 'pad'; refreshUI(true); } else setTool('lanzadera'); }, tool === 'lanzadera' || sel === 'pad', !st.core));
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
        return { t: 'MANEJANDO LA MÁQUINA', l: ['Batería ' + Math.round(drv.b * 100) + '% · carga ' + (drv.ln || 0) + '/' + spec(drv).cap + (depthAt(Math.floor(drv.x), Math.floor(drv.y)) ? ' · en la cantera (capa ' + depthAt(Math.floor(drv.x), Math.floor(drv.y)) + ')' : '')],
          b: [[drvDrill ? 'PARAR TALADRO' : 'TALADRO', function () { drvDrill = !drvDrill; if (!drvDrill) drv.armGo = null; }, false, drvDrill ? '' : 'prim'], ['BRAZO', function () { awaitArm = true; }], ['VOLVER AL DRON', stopDrive]],
          h: awaitArm ? 'Toca dónde debe llegar el brazo.' : drvDrill ? (fd ? (fd.why || 'Cavando… (capa ' + (fd.q.dd[fd.j * fd.q.w + fd.i] + 1) + ')') : 'Pon el taladro frente a una cantera para cavar.') : '' };
      }
      var pc = probeShown() ? { t: probeCard.t, l: probeCard.l, b: [['CERRAR', function () { probeCard = null; }]] } : null;
      if (mode === 'vista') return pc;
      if (mode === 'construir') {
        if (pc && tool === 'sonda') return pc;
        if (!st.core) return { h: 'El dron lleva tu núcleo colgando. Vuela hasta donde quieras tu base y toca SOLTAR.' };
        if (tool === 'talar') return { t: 'TALAR Y PICAR', b: [['MARCAR CERCANOS', markNear]], h: 'Toca árboles o rocas para marcarlos. El dron corta los árboles y pica las rocas (dan piedra; las de hierro, hierro) a menos de ' + CUT_RANGE + ' casillas.' };
        if (tool === 'sonda') return { h: 'Toca el suelo para ver qué hay abajo. Las piedras con óxido avisan que hay hierro.' };
        if (tool === 'agua') return { h: pump ? 'Sacando agua… (' + (st.hold.agua || 0) + ' en el dron)' : 'Toca un río, lago o el mar cerca del dron. Luego vuelve a tu zona para dejarla en el núcleo.' };
        if (tool === 'cantera') {
          if (growQ) {
            if (qp) return { t: 'AGRANDAR A ' + qp.w + ' x ' + qp.h, b: [['CONFIRMAR', growQuarry, !!qp.why, 'prim'], ['CANCELAR', function () { growQ = null; qp = null; }]], h: qp.why || 'Lugar válido: lo ya cavado queda igual y la bajada recta se alarga o se acomoda al nuevo tamaño.' };
            return { t: 'AGRANDAR ' + growQ.w + ' x ' + growQ.h, b: [['CANCELAR', function () { growQ = null; selQ = null; }]], h: 'Toca afuera de la cantera, hasta dónde quieres agrandarla (hasta ' + QMAX + ' x ' + QMAX + ').' };
          }
          if (selQ) return { t: 'CANTERA ' + selQ.w + ' x ' + selQ.h, l: [quarryInfo(selQ)],
            b: [['AGRANDAR', function () { growQ = selQ; qp = null; }, selQ.w >= QMAX && selQ.h >= QMAX, 'prim'], ['QUITAR', function () { st.q.splice(st.q.indexOf(selQ), 1); selQ.mr.forEach(function () { pay(COST2.rampa, 1, -1); }); selQ = null; save(); }, dugAny(selQ)], ['CERRAR', function () { selQ = null; }]], h: 'Para cavarla, pon una máquina a MINAR en el modo COMANDO.' };
          if (qp) return { t: 'CANTERA ' + qp.w + ' x ' + qp.h, b: [['CONFIRMAR', confirmQuarry, !!qp.why, 'prim'], ['CANCELAR', function () { qa = qp = null; }]], h: qp.why || ('Lugar válido. La máquina saca las rocas, hace una bajada recta de 2 de ancho pegada a una pared y cava todo lo demás hasta la capa ' + quarryMaxLayer({ w: qp.w, h: qp.h, lc: null }) + '. La capa 3 pide 6 casillas de largo.') };
          return { h: qa ? 'Ahora toca la esquina opuesta.' : 'Toca una esquina de la cantera (o una cantera tuya para verla).' };
        }
        if (tool === 'rampa') return { h: 'Toca una casilla cavada al pie de un talud: queda una rampa de cemento (las máquinas suben y bajan más rápido). La máquina igual hace sus bajadas sola.' };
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
        if (tool === 'borrar') return { t: 'BORRAR · ' + dels.length + ' marcado' + (dels.length === 1 ? '' : 's'), b: [['DESMARCAR TODO', function () { dels = []; }, !dels.length], ['LISTO', function () { tool = null; }]], h: 'Toca lo que quieres borrar, o mantén apretado y arrastra para marcar un cuadrado. El dron lo desarma de a uno con su rayo rojo y te devuelve todo lo que costó.' };
        if (tool === 'lanzadera') return { h: 'Toca un lugar libre de 2 x 2 dentro de tu zona (' + costTxt(COST2.lanzadera) + '). Desde ahí salen y llegan los cohetes de tu HQ.' };
        if (sel === 'pad') return padCard();
        if (sel === 'pad') return padCard();
      if (sel === 'core') return coreCard();
        return { h: hasCost(COST.minera) ? 'Elige qué hacer en el menú de construcción.' : '' };
      }
      // comando
      if (sel === 'core') return coreCard();
      if (sel && sel.k === 'minera') {
        var stt = sel.p < 1 ? 'En construcción (' + Math.round(sel.p * 100) + '%)' : sel.st === 'mover' ? 'En camino' : sel.st === 'cargar' ? 'Yendo al panel solar' : sel.chg ? 'Cargándose con el panel' : 'Quieta';
        if (awaitMove) return { t: 'MÁQUINA MINERA', b: [['CANCELAR', function () { awaitMove = false; }]], h: 'Toca el suelo a donde debe ir.' };
        if (awaitArm) return { t: 'MÁQUINA MINERA', b: [['CANCELAR', function () { awaitArm = false; }]], h: 'Toca dónde debe llegar el brazo (el círculo naranja es su alcance).' };
        if (sel.st === 'minar') stt = sel.ln >= spec(sel).cap || sel.goHome ? 'Llevando lo cavado al núcleo' : sel.digging ? 'Cavando' : 'Minando';
        return { t: 'MÁQUINA MINERA', l: ['Batería ' + Math.round(sel.b * 100) + '% · ' + stt, 'Carga ' + (sel.ln || 0) + '/' + spec(sel).cap],
          b: [['MINAR', function () { sel.st = 'minar'; sel.mq = null; sel.job = null; sel.path = null; sel.armGo = null; sel.goHome = false; sel.resume = null; sel.fail = 0; sel.sp = null; }, sel.p < 1 || !st.q.length, 'prim'], ['MOVER', function () { awaitMove = true; awaitArm = false; }, sel.p < 1], ['BRAZO', function () { awaitArm = true; awaitMove = false; }, sel.p < 1], ['CARGAR', function () { sel.st = 'cargar'; sel.armGo = null; sel.path = null; sel.job = null; }, sel.p < 1 || !st.core], ['QUIETA', function () { sel.st = 'quieta'; sel.armGo = null; sel.path = null; sel.job = null; sel.resume = null; }, sel.p < 1]] };
      }
      return { h: 'Toca una de tus máquinas para darle órdenes.' };
    }
    function coreCard() {
      var have = RES.filter(function (k) { return st.inv[k] >= 1; }).map(function (k) { return NAMES[k] + ' ' + Math.floor(st.inv[k]); }).join(' · ');
      var b = [['PAJA', makePaja, st.inv.hojas < 3], ['CEMENTO', makeMortero, st.inv.tierra < 2 || st.inv.paja < 1 || st.inv.agua < 1]];
      if (canLift()) b.push(['LEVANTAR', liftCore]); b.push(['CERRAR', function () { sel = null; }]);
      return { t: 'NÚCLEO', l: ['Panel solar: ' + Math.round(sun * 100) + '% (' + solarTxt + ')', 'Zona: radio ' + ZR + (zone ? ' · ' + zone.tiles + ' casillas libres' : ''), have || 'Sin materiales'], b: b,
        h: 'Paja: 3 hojas → 1. Cemento: 2 tierra + 1 paja + 1 agua → 2.' };
    }
    function markNear() {
      var list = R.objectsNear(pos.x, pos.y, CUT_RANGE, near).filter(function (t) { return TREES[t.type] || ROCK.test(t.type); });
      list.sort(function (a, b) { return Math.hypot(a.x - pos.x, a.y - pos.y) - Math.hypot(b.x - pos.x, b.y - pos.y); });
      var n = 0; for (var i = 0; i < list.length && n < 12; i++) { var k = Math.floor(list[i].x) + ',' + Math.floor(list[i].y); if (!marks.has(k)) { marks.set(k, list[i]); n++; } }
      toast(n ? n + ' marcados (árboles y rocas).' : 'No hay árboles ni rocas cerca del dron.');
    }

    mode = ''; setMode('vista');
    load();
    return {
      update: update, tap: tap, wantsRect: function () { return mode === 'construir' && tool === 'borrar'; }, rect: function (a, bb, done) { delRect = done ? null : { a: a, b: bb }; if (done) { markRect(a, bb); refreshUI(true); } }, setMode: setMode, mode: function () { return mode; },
      speedMul: function () { return st && loaded && !st.core ? 0.72 : 1; },
      core: function () { return st && st.core; }, zone: function () { return zone; }, _st: function () { return st; }, _world: world,
      flush: function () { dirty = true; flush(); },
      shake: function () { var v = shakeAmt; shakeAmt *= 0.5; return v < 0.004 ? 0 : v; },
      driving: function () { return drv; }, driveInput: driveInput, stopDrive: stopDrive,
      noSave: function () { dirty = false; saveOff = true; },
      dispose: function (noSave) { stopDrive(); remoteOff(); if (!noSave && !saveOff) { dirty = true; flush(); } if (Net) Net.stop(); ['m-vista', 'm-construir', 'm-comando'].forEach(function (c) { document.body.classList.remove(c); }); var hn = $('gHint'); if (hn) hn.classList.remove('on'); }
    };
  }

  root.ExorBase = { create: create, TREES: TREES, COST: COST, KIT: KIT };
})(window);
