// Exoryss · logística: piso de cemento pintado de cualquier forma, y sobre él pistas de tránsito, zonas de carga y almacenes.
// Las cintas que salen del núcleo (bloque DESCARGA) llegan a una zona de carga; los camiones esperan en una pista pegada a ella,
// se llenan, van por las pistas hasta un almacén con espacio y descargan. Los camiones solo andan por las pistas y reservan
// cada casilla antes de entrar: nunca se montan uno sobre otro. El almacén se arma en pasos: área, entradas y obra.
// Lo que hay en los almacenes cuenta para construir. Vive en st.lg.
(function (root) {
  'use strict';
  var DIRV = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  var C_PISO = { mortero: 1 }, C_TRUCK = { hierro: 20, cobre: 10, piezas: 5 }, TRUCK_CAP = 20, BAY = 50, CARGA_CAP = 40;
  var TRUCK_MAX = [0, 2, 4, 6, 8], SPD = 2.2, ALM_MIN = 3, ALM_MAX = 12;
  function K(x, y) { return x + ',' + y; }
  function P(k) { var i = k.indexOf(','); return [+k.slice(0, i), +k.slice(i + 1)]; }
  function sum(o) { var n = 0; for (var k in o) n += o[k]; return n; }
  function almCost(a) { var per = 2 * (a.w + a.h) - 4, ins = (a.w - 2) * (a.h - 2); return { hierro: per + 2 * a.ent.length, cobre: a.ent.length, mortero: ins }; }

  function create(h) {
    var st = function () { return h.st(); }, quad = h.quad, seg = h.seg, time = 0;
    var tool = null, erase = false, sel = null, aPend = null, paintOn = false, lastPaint = null, resv = {}, bT = 0;
    function L() { var s = st(); if (!s.lg) s.lg = { f: {}, z: {}, cb: {}, al: [], tr: [] }; return s.lg; }
    // ---- consultas ----
    function floor(x, y) { var v = L().f[K(x, y)]; return v === undefined ? -1 : v; }
    function zone(x, y) { return L().z[K(x, y)] || ''; }
    function almAt(x, y) { var A = L().al; for (var i = 0; i < A.length; i++) { var a = A[i]; if (x >= a.x0 && y >= a.y0 && x < a.x0 + a.w && y < a.y0 + a.h) return a; } return null; }
    function truckAt(x, y) { var T = L().tr; for (var i = 0; i < T.length; i++) if (Math.abs(T[i].x - x - 0.5) < 0.6 && Math.abs(T[i].y - y - 0.5) < 0.6) return T[i]; return null; }
    function lane(x, y) { return zone(x, y) === 't' && floor(x, y) >= 1; }
    // para las otras construcciones: las zonas y los almacenes ocupan su casilla (el piso solo no)
    function at(x, y) { return zone(x, y) || almAt(x, y) ? true : null; }
    function inner(a, x, y) { return x > a.x0 && y > a.y0 && x < a.x0 + a.w - 1 && y < a.y0 + a.h - 1; }
    function edge(a, x, y) { return x >= a.x0 && y >= a.y0 && x < a.x0 + a.w && y < a.y0 + a.h && !inner(a, x, y); }
    function corner(a, x, y) { return (x === a.x0 || x === a.x0 + a.w - 1) && (y === a.y0 || y === a.y0 + a.h - 1); }
    // la casilla de pista afuera de una entrada
    function outside(a, e) { var x = e[0], y = e[1]; if (x === a.x0) return [x - 1, y]; if (x === a.x0 + a.w - 1) return [x + 1, y]; if (y === a.y0) return [x, y - 1]; return [x, y + 1]; }
    function bays(a) { if (a._b) return a._b; var o = []; for (var y = a.y0 + 1; y < a.y0 + a.h - 1; y++) for (var x = a.x0 + 1; x < a.x0 + a.w - 1; x++) o.push(K(x, y)); a._b = o; return o; }
    function almRoom(a, k) { if (a.ph !== 'listo') return 0; var n = 0; bays(a).forEach(function (b) { var v = a.bay[b]; if (!v) n += BAY; else if (v.k === k) n += BAY - v.n; }); return n; }
    function almPut(a, k) { var B = bays(a), i; for (i = 0; i < B.length; i++) { var v = a.bay[B[i]]; if (v && v.k === k && v.n < BAY) { v.n++; return true; } } for (i = 0; i < B.length; i++) if (!a.bay[B[i]]) { a.bay[B[i]] = { k: k, n: 1 }; return true; } return false; }
    function stock(k) { var n = 0; L().al.forEach(function (a) { for (var b in a.bay) if (a.bay[b].k === k) n += a.bay[b].n; }); return n; }
    function take(k, n) { var A = L().al; for (var i = 0; i < A.length && n > 0; i++) for (var b in A[i].bay) { var v = A[i].bay[b]; if (v.k !== k) continue; var t = Math.min(n, v.n); v.n -= t; n -= t; if (!v.n) delete A[i].bay[b]; if (n <= 0) break; } return n; }

    // ---- caminos: solo por pistas; las casillas con otro camión cuentan como bloqueadas si se pide ----
    function path(sx, sy, goal, avoid, me) {
      var start = K(sx, sy), prev = {}, q = [start], seen = {}; seen[start] = 1;
      while (q.length) {
        var c = q.shift(), p = P(c); if (goal(p[0], p[1])) { var o = []; while (c !== start) { o.unshift(P(c)); c = prev[c]; } return o; }
        for (var d = 0; d < 4; d++) { var nx = p[0] + DIRV[d][0], ny = p[1] + DIRV[d][1], nk = K(nx, ny); if (seen[nk] || !lane(nx, ny)) continue; if (avoid && resv[nk] && resv[nk] !== me) continue; seen[nk] = 1; prev[nk] = c; q.push(nk); }
        if (q.length > 6000) break;
      }
      return null;
    }
    function isDock(x, y) { if (!lane(x, y)) return false; for (var d = 0; d < 4; d++) if (zone(x + DIRV[d][0], y + DIRV[d][1]) === 'c') return true; return false; }
    function almGoal(a) { return function (x, y) { return a.ent.some(function (e) { var o = outside(a, e); return o[0] === x && o[1] === y; }); }; }

    // ---- herramientas ----
    function floorWhy(x, y) { return h.floorWhy ? h.floorWhy(x, y) : ''; }
    function paintTile(x, y) {
      var lg = L(), k = K(x, y);
      if (tool === 'piso') {
        if (erase) { if (floor(x, y) < 0) return; if (almAt(x, y)) { h.toast('Primero quita el almacén.'); return; } if (truckAt(x, y)) { h.toast('Hay un camión encima.'); return; } delete lg.f[k]; delete lg.z[k]; delete lg.cb[k]; h.refund(C_PISO); return; }
        if (floor(x, y) >= 0) return; var w = floorWhy(x, y); if (w) { h.toast(w); return; } if (!h.payable(C_PISO)) { h.toast('Cada casilla de piso cuesta ' + h.costTxt(C_PISO) + '.'); return; }
        h.pay(C_PISO); lg.f[k] = 0; return;
      }
      if (tool === 'transito' || tool === 'carga') {
        var z = tool === 'transito' ? 't' : 'c';
        if (erase) { if (lg.z[k] !== z) return; if (z === 't' && truckAt(x, y)) { h.toast('Hay un camión en esa pista.'); return; } delete lg.z[k]; if (z === 'c') { var cb = lg.cb[k]; if (cb) for (var it in cb) st().inv[it] = (st().inv[it] || 0) + cb[it]; delete lg.cb[k]; } return; }
        if (floor(x, y) < 0) { h.toast('Primero pon piso de cemento.'); return; } if (almAt(x, y)) { h.toast('Ahí hay un almacén.'); return; } if (h.indAt && h.indAt(x, y)) { h.toast('Ahí hay una cinta o una construcción.'); return; }
        lg.z[k] = z;
      }
    }
    function tap(t, x, y) {
      tool = t;
      if (t === 'piso' || t === 'transito' || t === 'carga') { paintTile(x, y); h.save(); return; }
      if (t === 'camion') { buyTruck(x, y); return; }
      if (t === 'almacen') { almTap(x, y); return; }
    }
    function paint(pt, phase, t) {
      if (t) tool = t; var x = Math.floor(pt.x), y = Math.floor(pt.y);
      if (phase === 'start') { lastPaint = [x, y]; paintTile(x, y); return; }
      if (!lastPaint) return; var a = lastPaint, n = Math.max(Math.abs(x - a[0]), Math.abs(y - a[1]));
      for (var i = 1; i <= n; i++) { var px = Math.round(a[0] + (x - a[0]) * i / n), py = Math.round(a[1] + (y - a[1]) * i / n); paintTile(px, py); }
      lastPaint = [x, y]; if (phase === 'end') { lastPaint = null; h.save(); }
    }
    function wantsPaint() { return tool === 'piso' || tool === 'transito' || tool === 'carga'; }

    // ---- almacén en pasos: 1) área, 2) entradas, 3) obra ----
    function almWhy(r) {
      if (r.w < ALM_MIN || r.h < ALM_MIN) return 'Muy chico: al menos ' + ALM_MIN + ' x ' + ALM_MIN + '.';
      if (r.w > ALM_MAX || r.h > ALM_MAX) return 'Muy grande: hasta ' + ALM_MAX + ' x ' + ALM_MAX + '.';
      for (var y = r.y0; y < r.y0 + r.h; y++) for (var x = r.x0; x < r.x0 + r.w; x++) { if (floor(x, y) < 0) return 'Todo el almacén va sobre piso de cemento.'; if (zone(x, y)) return 'Hay una pista o una zona de carga adentro.'; if (almAt(x, y)) return 'Choca con otro almacén.'; if (h.indAt && h.indAt(x, y)) return 'Hay una cinta o una construcción adentro.'; }
      return '';
    }
    function almTap(x, y) {
      if (aPend && aPend.ph === 'entradas') {
        var a = aPend; if (!edge(a, x, y)) { h.toast('Las entradas van en el borde del almacén.'); return; } if (corner(a, x, y)) { h.toast('Las esquinas no pueden ser entradas.'); return; }
        var i = a.ent.findIndex(function (e) { return e[0] === x && e[1] === y; }); if (i >= 0) { a.ent.splice(i, 1); return; }
        var o = outside(a, [x, y]); if (!lane(o[0], o[1]) && zone(o[0], o[1]) !== 't') { h.toast('Afuera de la entrada tiene que haber una pista de tránsito para los camiones.'); return; }
        a.ent.push([x, y]); return;
      }
      if (!aPend || aPend.b) { aPend = { a: [x, y] }; return; }
      var r = { x0: Math.min(aPend.a[0], x), y0: Math.min(aPend.a[1], y), w: Math.abs(aPend.a[0] - x) + 1, h: Math.abs(aPend.a[1] - y) + 1 };
      aPend.b = [x, y]; aPend.r = r; aPend.why = almWhy(r);
    }
    function almArea() { if (!aPend || !aPend.r || aPend.why) return; var r = aPend.r; aPend = { ph: 'entradas', x0: r.x0, y0: r.y0, w: r.w, h: r.h, ent: [] }; }
    function almConfirm() {
      var a = aPend; if (!a || a.ph !== 'entradas' || !a.ent.length) return; var c = almCost(a); if (!h.payable(c)) { h.toast('El almacén cuesta ' + h.costTxt(c) + '.'); return; }
      var w = almWhy(a); if (w) { h.toast(w); return; }
      h.pay(c); L().al.push({ id: 'a' + Date.now().toString(36).slice(-6), x0: a.x0, y0: a.y0, w: a.w, h: a.h, ent: a.ent, ph: 'obra', p: 0, bay: {} }); aPend = null; tool = null; h.save();
      h.toast('Almacén en obra: acerca el dron para que lo arme (muro, portones y casilleros).');
    }

    // ---- camiones ----
    function buyTruck(x, y) {
      var lg = L(), mx = TRUCK_MAX[h.lv()] || 8;
      if (lg.tr.length >= mx) { h.toast('Con el núcleo en nivel ' + h.lv() + ' puedes tener ' + mx + ' camiones.'); return; }
      if (!isDock(x, y)) { h.toast('Toca una pista de tránsito pegada a una zona de carga: ahí espera el camión.'); return; }
      if (truckAt(x, y) || resv[K(x, y)]) { h.toast('Ya hay un camión ahí.'); return; }
      if (!h.payable(C_TRUCK)) { h.toast('El camión cuesta ' + h.costTxt(C_TRUCK) + '.'); return; }
      h.pay(C_TRUCK); var t = { id: 't' + Date.now().toString(36).slice(-6), x: x + 0.5, y: y + 0.5, a: 0, home: K(x, y), ph: 'espera', load: {}, path: null, w: 0 };
      lg.tr.push(t); resv[K(x, y)] = t.id; sel = t; h.save(); h.toast('Camión listo: espera en la zona de carga a que llegue algo.');
    }
    function tTile(t) { return [Math.floor(t.x), Math.floor(t.y)]; }
    function release(t) { for (var k in resv) if (resv[k] === t.id) delete resv[k]; }
    function goTo(t, goal, why) {
      var c = tTile(t), p = path(c[0], c[1], goal, false, t.id);
      if (!p) { t.why = why; t.path = null; return false; }
      t.path = p; t.why = ''; t.w = 0; return true;
    }
    // avanza por su camino; antes de entrar a la próxima casilla la reserva (si la tiene otro camión, espera)
    function drive(t, dt) {
      if (!t.path || !t.path.length) return true;
      var n = t.path[0], nk = K(n[0], n[1]), cx = n[0] + 0.5, cy = n[1] + 0.5;
      if (resv[nk] && resv[nk] !== t.id) {
        t.w += dt; t.wait = 1;
        // esperando mucho: busca otro camino que esquive a los otros camiones; si no hay, el de menor prioridad se hace a un lado
        if (t.w > 3) { var c = tTile(t), goal = t.goal; var p2 = goal && path(c[0], c[1], goal, true, t.id); if (p2 && p2.length) { t.path = p2; t.w = 0; } else if (t.w > 6 && t.id > resv[nk]) { for (var d = 0; d < 4; d++) { var sx = c[0] + DIRV[d][0], sy = c[1] + DIRV[d][1], sk = K(sx, sy); if (lane(sx, sy) && !resv[sk]) { t.path = [[sx, sy]].concat(goal ? (path(sx, sy, goal, false, t.id) || []) : []); t.w = 0; break; } } } }
        return false;
      }
      t.wait = 0; resv[nk] = t.id;
      var dx = cx - t.x, dy = cy - t.y, d2 = Math.hypot(dx, dy), s = SPD * dt;
      if (d2 > 0.01) { var ta = Math.atan2(dy, dx), da = ((ta - t.a + Math.PI * 3) % (Math.PI * 2)) - Math.PI; t.a += da * Math.min(1, dt * 10); }
      if (d2 <= s) { var old = t.cur || K(Math.floor(t.x - (cx - t.x) * 2), Math.floor(t.y - (cy - t.y) * 2)); t.x = cx; t.y = cy; if (old !== nk && resv[old] === t.id) delete resv[old]; t.cur = nk; t.path.shift(); return !t.path.length; }
      t.x += dx / d2 * s; t.y += dy / d2 * s; return false;
    }
    function bestAlm(k) { var A = L().al, best = null, bd = 1e9; for (var i = 0; i < A.length; i++) { var a = A[i]; if (almRoom(a, k) < 1) continue; var d = Math.hypot(a.x0 - st().core.x, a.y0 - st().core.y); if (d < bd) { bd = d; best = a; } } return best; }
    function mainItem(t) { var b = null, bn = 0; for (var k in t.load) if (t.load[k] > bn) { bn = t.load[k]; b = k; } return b; }
    function updTruck(t, dt) {
      var lg = L(), c = tTile(t), ck = K(c[0], c[1]); if (!t.cur) t.cur = ck; if (!resv[ck]) resv[ck] = t.id;
      if (t.ph === 'espera' || t.ph === 'cargar') {
        if (K(c[0], c[1]) !== t.home) { t.ph = 'volver'; t.goal = function (x, y) { return K(x, y) === t.home; }; goTo(t, t.goal, 'No hay pista de vuelta a su zona de carga.'); return; }
        // carga de a uno lo que haya en la zona de carga pegada
        t.lt = (t.lt || 0) + dt; var n = sum(t.load);
        if (t.lt > 0.15 && n < TRUCK_CAP) { t.lt = 0; for (var d = 0; d < 4; d++) { var zk = K(c[0] + DIRV[d][0], c[1] + DIRV[d][1]), cb = lg.cb[zk]; if (!cb) continue; for (var k in cb) { if (cb[k] > 0) { cb[k]--; if (!cb[k]) delete cb[k]; t.load[k] = (t.load[k] || 0) + 1; t.ph = 'cargar'; t.idle = 0; return; } } } }
        t.idle = (t.idle || 0) + dt;
        // sale lleno, o con algo cuando no llega más; antes mira que el camino esté libre de otros camiones
        if (n > 0 && (n >= TRUCK_CAP || t.idle > 3)) {
          var k2 = mainItem(t), a = bestAlm(k2); if (!a) { t.why = 'No hay almacén listo con espacio para ' + h.NAMES[k2].toLowerCase() + '.'; return; }
          var g = almGoal(a), p = path(c[0], c[1], g, false, t.id); if (!p) { t.why = 'No hay pista desde la zona de carga hasta el almacén.'; return; }
          var free = p.slice(0, 3).every(function (q) { var qk = K(q[0], q[1]); return !resv[qk] || resv[qk] === t.id; }); if (!free) { t.why = 'Espera a que pase otro camión.'; return; }
          t.path = p; t.goal = g; t.al = a.id; t.ph = 'ir'; t.why = ''; t.w = 0;
        }
        return;
      }
      if (t.ph === 'ir') { if (drive(t, dt)) { t.ph = 'descargar'; t.lt = 0; } return; }
      if (t.ph === 'descargar') {
        var A = lg.al.filter(function (x) { return x.id === t.al; })[0]; t.lt = (t.lt || 0) + dt;
        if (A && t.lt > 0.12) { t.lt = 0; var k3 = mainItem(t); if (k3 && almPut(A, k3)) { t.load[k3]--; if (!t.load[k3]) delete t.load[k3]; return; } else if (k3) { var a2 = bestAlm(k3); if (a2 && a2 !== A) { t.al = a2.id; t.goal = almGoal(a2); t.ph = 'ir'; goTo(t, t.goal, 'No hay pista hasta otro almacén.'); return; } } }
        if (!sum(t.load) || !A) { t.ph = 'volver'; t.goal = function (x, y) { return K(x, y) === t.home; }; goTo(t, t.goal, 'No hay pista de vuelta a la zona de carga.'); }
        return;
      }
      if (t.ph === 'volver') { if (!t.path) { if (t.goal) goTo(t, t.goal, t.why || 'Sin camino.'); return; } if (drive(t, dt)) { t.ph = 'espera'; t.idle = 0; } }
    }

    // ---- cada cuadro ----
    function update(dt, AM, ctx) {
      time += dt; var lg = L(), pos = h.pos(), R = h.BUILD_RANGE, n = 0;
      // el dron arma el piso y los almacenes que tiene cerca
      bT += dt;
      if (bT > 0.08) { bT = 0; for (var k in lg.f) { if (lg.f[k] >= 1) continue; var p = P(k); if (Math.hypot(p[0] + 0.5 - pos.x, p[1] + 0.5 - pos.y) > R) continue; lg.f[k] = 1; if (h.beam) h.beam(p[0] + 0.5, p[1] + 0.5); if (++n >= 2) break; } }
      lg.al.forEach(function (a) { if (a.ph !== 'obra') return; var cx = a.x0 + a.w / 2, cy = a.y0 + a.h / 2; if (Math.hypot(cx - pos.x, cy - pos.y) > R + a.w / 2) return; a.p = Math.min(1, a.p + dt / (6 + a.w * a.h * 0.15)); if (Math.random() < 0.15 && h.beam) h.beam(a.x0 + Math.random() * a.w, a.y0 + Math.random() * a.h); if (a.p >= 1) { a.ph = 'listo'; h.toast('Almacén listo: ' + bays(a).length + ' casilleros de ' + BAY + '.'); h.save(); } });
      lg.tr.forEach(function (t) { updTruck(t, dt); });
      draw(AM, ctx);
    }
    function inView(x, y, ctx, m) { return Math.abs(x - ctx.cam.x) < ctx.hw + (m || 2) && Math.abs(y - ctx.cam.y) < ctx.hh + (m || 2); }
    function draw(AM, ctx) {
      var lg = L(), lo = h.low, hi = h.high, night = h.sun() < 0.35;
      for (var k in lg.f) {
        var p = P(k), x = p[0] + 0.5, y = p[1] + 0.5; if (!inView(x, y, ctx, 1)) continue; var b = lg.f[k] >= 1, z = lg.z[k];
        if (b) quad(lo, x, y, 1.02, 1.02, 0, AM.pisoC, 1, 1, 1, 1, 0); else quad(lo, x, y, 1, 1, 0, AM.pisoC, 0.35, 0.75, 1, 0.45, 4);
        if (z === 't') { quad(lo, x, y, 1.02, 1.02, 0, null, 0.16, 0.17, 0.19, b ? 0.55 : 0.3, 3);
          var hz = lane(p[0] - 1, p[1]) || lane(p[0] + 1, p[1]), vt = lane(p[0], p[1] - 1) || lane(p[0], p[1] + 1);
          if (hz || !vt) quad(lo, x, y, 0.5, 0.06, 0, null, 0.9, 0.92, 0.94, 0.7, 3); if (vt) quad(lo, x, y, 0.06, 0.5, 0, null, 0.9, 0.92, 0.94, 0.7, 3);
          if (AM.flechaP) { if (hz) { quad(lo, x - 0.28, y, 0.22, 0.22, Math.PI, AM.flechaP, 1, 1, 1, 0.55, 0); quad(lo, x + 0.28, y, 0.22, 0.22, 0, AM.flechaP, 1, 1, 1, 0.55, 0); } if (vt) { quad(lo, x, y - 0.28, 0.22, 0.22, -Math.PI / 2, AM.flechaP, 1, 1, 1, 0.55, 0); quad(lo, x, y + 0.28, 0.22, 0.22, Math.PI / 2, AM.flechaP, 1, 1, 1, 0.55, 0); } } }
        else if (z === 'c') { quad(lo, x, y, 1.02, 1.02, 0, AM.cargaZ || null, 1, 1, 1, 1, AM.cargaZ ? 0 : 3); var cb = lg.cb[k], ks = cb ? Object.keys(cb) : []; ks.slice(0, 4).forEach(function (it, i) { h.itemQ(lo, AM, it, x - 0.22 + (i % 2) * 0.44, y - 0.22 + (i >> 1) * 0.44, 0.34, 0); }); }
      }
      lg.al.forEach(function (a) { drawAlm(a, AM, ctx, false); });
      if (aPend) drawPend(AM);
      lg.tr.forEach(function (t) {
        if (!inView(t.x, t.y, ctx, 2)) return;
        quad(lo, t.x + 0.1, t.y + 0.14, 0.98, 0.62, t.a, AM.sombra, 0, 0, 0, 0.4, 0);
        quad(lo, t.x, t.y, 0.94, 0.58, t.a, AM.camion, 1, 1, 1, 1, 0);
        var ks = Object.keys(t.load), ca = Math.cos(t.a), sa = Math.sin(t.a);
        ks.slice(0, 2).forEach(function (it, i) { h.itemQ(lo, AM, it, t.x - ca * 0.15 + (i ? -ca * 0.2 : 0), t.y - sa * 0.15 + (i ? -sa * 0.2 : 0), 0.26, t.a); });
        if (night) quad(hi, t.x + ca * 0.55, t.y + sa * 0.55, 0.9, 0.9, 0, AM.brillo, 1, 0.92, 0.7, 0.25, 1);
        if (sel === t) { h.outline({ x0: t.x - 0.55, y0: t.y - 0.55, w: 1.1, h: 1.1 }); if (t.path) { var px = t.x, py = t.y; t.path.forEach(function (q) { seg(hi, px, py, q[0] + 0.5, q[1] + 0.5, 0.08, null, 0.35, 0.75, 1, 0.8, 3); px = q[0] + 0.5; py = q[1] + 0.5; }); } }
        if (t.wait && Math.sin(time * 8) > 0) quad(hi, t.x, t.y - 0.5, 0.18, 0.18, 0, null, 1, 0.75, 0.2, 0.9, 7);
      });
    }
    // almacén por piezas: piso con manchas, cajas, muro de cemento con pilares, portones con rampa;
    // de lejos se ve el techo de chapa (con juntas, rejillas, equipo de aire) y al acercarte se desvanece y se ve adentro
    var roofA = {};
    function drawAlm(a, AM, ctx, ghost) {
      var lo = h.low, built = !ghost && a.ph === 'listo', pr = ghost ? 0 : a.ph === 'obra' ? a.p : 1, x0 = a.x0, y0 = a.y0, W = a.w, H = a.h, T = 0.34;
      if (!inView(x0 + W / 2, y0 + H / 2, ctx, Math.max(W, H))) return;
      var gc = ghost ? [0.35, 0.75, 1] : null, gA = ghost ? 0.5 : 1, gK = ghost ? 4 : 0;
      function Q(x, y, w, hh, ang, sp, al) { if (ghost) quad(lo, x, y, w, hh, ang, sp, gc[0], gc[1], gc[2], 0.5 * (al === undefined ? 1 : al), 4); else quad(lo, x, y, w, hh, ang, sp, 1, 1, 1, al === undefined ? 1 : al, 0); }
      // ¿techo? de lejos sí; de cerca (o con el dron adentro) se desvanece
      var pos = h.pos(), inside = pos.x > x0 && pos.y > y0 && pos.x < x0 + W && pos.y < y0 + H, zm = ctx.zoom || 30, want = built ? Math.max(0, Math.min(1, (36 - zm) / 6)) * (inside ? 0.25 : 1) : 0;
      var ra = roofA[a.id] === undefined ? want : roofA[a.id]; ra += (want - ra) * 0.12; roofA[a.id] = ra;
      // piso y cajas (siempre debajo)
      for (var y = y0; y < y0 + H; y++) for (var x = x0; x < x0 + W; x++) { var hs = ((x * 73856093) ^ (y * 19349663)) >>> 0; Q(x + 0.5, y + 0.5, 1.02, 1.02, 0, AM['whPiso' + (hs % 11 === 0 ? 1 : hs % 7 === 0 ? 2 : 0)], built ? 1 : 0.6);
        var v = a.bay && a.bay[K(x, y)]; if (v && built && ra < 0.98) { var nst = Math.min(4, Math.ceil(v.n / 13)), c = h.ITEMC[v.k] || [0.6, 0.6, 0.6]; for (var s = 0; s < nst; s++) quad(lo, x + 0.3 + (s % 2) * 0.4, y + 0.3 + (s >> 1) * 0.4, 0.38, 0.38, 0, AM.caja, Math.min(1, c[0] * 1.1 + 0.1), Math.min(1, c[1] * 1.1 + 0.1), Math.min(1, c[2] * 1.1 + 0.1), 1, 0); } }
      // luces del interior sobre el muro de arriba
      if (built && ra < 0.9) for (var lx = x0 + 1.5; lx < x0 + W - 1; lx += 3) quad(lo, lx, y0 + T + 0.12, 0.5, 0.2, 0, AM.whLuz, 1, 1, 1, 1 - ra, 0);
      // techo de chapa con juntas y detalles según el tamaño
      if (ra > 0.02) {
        for (y = y0; y < y0 + H; y++) for (x = x0; x < x0 + W; x++) quad(lo, x + 0.5, y + 0.5, 1.02, 1.02, 0, AM.whTecho, 1, 1, 1, ra, 0);
        var nS = Math.max(0, Math.floor((H - 1) / 4)); for (var k2 = 1; k2 <= Math.max(nS, H >= 4 ? 1 : 0); k2++) { var sy = y0 + H * k2 / (Math.max(nS, 1) + 1); quad(lo, x0 + W / 2, sy, W - 2 * T, 0.3, 0, AM.whJunta, 1, 1, 1, ra, 0); }
        // solo el equipo de aire (uno; en los grandes, uno más)
        var acW = Math.min(1.7, W - 1.2), acH = acW * 0.56; quad(lo, x0 + W - 0.6 - acW / 2, y0 + 0.5 + acH / 2 + 0.1, acW, acH, 0, AM.whAC, 1, 1, 1, ra, 0);
        if (W >= 9 && H >= 7) quad(lo, x0 + 0.6 + acW / 2, y0 + H - 0.6 - acH / 2, acW, acH, 0, AM.whAC, 1, 1, 1, ra, 0);
      }
      // muro de cemento por el borde (las entradas tienen portón y rampa afuera)
      function isEnt(x, y) { return a.ent.some(function (e) { return e[0] === x && e[1] === y; }); }
      function okT(x, y) { return pr >= 1 || ((x * 7 + y * 13) % 10) / 10 < pr; }
      for (x = x0; x < x0 + W; x++) [[y0, -1], [y0 + H - 1, 1]].forEach(function (e) { var y = e[0], yy = e[1] < 0 ? y0 + T / 2 : y0 + H - T / 2; if (isEnt(x, y) && x > x0 && x < x0 + W - 1) { Q(x + 0.5, yy, 1.02, T, 0, AM.whPorton); if (!ghost) quad(lo, x + 0.5, e[1] < 0 ? y0 - 0.18 : y0 + H + 0.18, 1.0, 0.36, e[1] < 0 ? Math.PI : 0, AM.whRampa, 1, 1, 1, 1, 0); } else if (ghost || okT(x, y)) Q(x + 0.5, yy, 1.02, T, 0, AM.whMuro); });
      for (y = y0; y < y0 + H; y++) [[x0, -1], [x0 + W - 1, 1]].forEach(function (e) { var x = e[0], xx = e[1] < 0 ? x0 + T / 2 : x0 + W - T / 2; if (isEnt(x, y) && y > y0 && y < y0 + H - 1) { Q(xx, y + 0.5, 1.02, T, Math.PI / 2, AM.whPorton); if (!ghost) quad(lo, e[1] < 0 ? x0 - 0.18 : x0 + W + 0.18, y + 0.5, 1.0, 0.36, e[1] < 0 ? Math.PI / 2 : -Math.PI / 2, AM.whRampa, 1, 1, 1, 1, 0); } else if (ghost || okT(x, y)) Q(xx, y + 0.5, 1.02, T, Math.PI / 2, AM.whMuro); });
      // pilares: esquinas (más grandes) y cada 3 casillas
      [[x0, y0], [x0 + W, y0], [x0, y0 + H], [x0 + W, y0 + H]].forEach(function (p2) { Q(p2[0] + (p2[0] === x0 ? 0.2 : -0.2), p2[1] + (p2[1] === y0 ? 0.2 : -0.2), 0.6, 0.6, 0, AM.whPilar); });
      for (x = x0 + 3; x < x0 + W - 1; x += 3) { if (!isEnt(x, y0) && !isEnt(x - 1, y0)) Q(x, y0 + T / 2, 0.42, 0.46, 0, AM.whPilar); if (!isEnt(x, y0 + H - 1) && !isEnt(x - 1, y0 + H - 1)) Q(x, y0 + H - T / 2, 0.42, 0.46, 0, AM.whPilar); }
      for (y = y0 + 3; y < y0 + H - 1; y += 3) { if (!isEnt(x0, y) && !isEnt(x0, y - 1)) Q(x0 + T / 2, y, 0.46, 0.42, 0, AM.whPilar); if (!isEnt(x0 + W - 1, y) && !isEnt(x0 + W - 1, y - 1)) Q(x0 + W - T / 2, y, 0.46, 0.42, 0, AM.whPilar); }
      if (!ghost && a.ph === 'obra') { var bx = x0 + W / 2; quad(h.high, bx, y0 - 0.4, W * 0.8, 0.16, 0, null, 0.15, 0.15, 0.17, 0.8, 3); quad(h.high, bx - W * 0.4 + W * 0.4 * a.p, y0 - 0.4, W * 0.8 * a.p, 0.16, 0, null, 0.4, 1, 0.5, 0.95, 3); }
      if (sel === a) h.outline({ x0: x0 - 0.1, y0: y0 - 0.1, w: W + 0.2, h: H + 0.2 });
    }
    function drawPend(AM) {
      var lo = h.low;
      if (aPend.ph === 'entradas') { drawAlm(aPend, AM, { cam: { x: aPend.x0, y: aPend.y0 }, hw: 99, hh: 99 }, true); aPend.ent.forEach(function (e) { quad(lo, e[0] + 0.5, e[1] + 0.5, 0.9, 0.9, 0, null, 0.4, 1, 0.5, 0.9, 5); }); return; }
      if (aPend.a && !aPend.r) { quad(lo, aPend.a[0] + 0.5, aPend.a[1] + 0.5, 1, 1, 0, null, 0.35, 0.75, 1, 0.5, 5); return; }
      if (aPend.r) { var r = aPend.r, col = aPend.why ? [1, 0.35, 0.3] : [0.35, 0.75, 1]; quad(lo, r.x0 + r.w / 2, r.y0 + r.h / 2, r.w, r.h, 0, null, col[0], col[1], col[2], 0.2, 3); h.outline({ x0: r.x0, y0: r.y0, w: r.w, h: r.h }, col); }
    }

    // ---- entradas de cintas: lo que llega a una zona de carga queda ahí hasta que lo cargue un camión ----
    function accept(x, y, k) {
      var lg = L(), zk = K(x, y); if (lg.z[zk] !== 'c' || floor(x, y) < 1) return false;
      var cb = lg.cb[zk] || (lg.cb[zk] = {}); if (sum(cb) >= CARGA_CAP) return false; cb[k] = (cb[k] || 0) + 1; return true;
    }

    // ---- tarjetas ----
    function selectAt(x, y) { var t = truckAt(x, y); if (t) { sel = t; return true; } var a = almAt(x, y); if (a) { sel = a; return true; } sel = null; return false; }
    function card(t) {
      var lg = L(), B = [];
      if (sel && lg.tr.indexOf(sel) >= 0) {
        var tr = sel, ld = Object.keys(tr.load).map(function (k) { return tr.load[k] + ' ' + h.NAMES[k].toLowerCase(); }).join(', ');
        var ph = { espera: 'Esperando carga en la zona de carga.', cargar: 'Cargando.', ir: 'Llevando la carga al almacén.', descargar: 'Descargando en el almacén.', volver: 'Volviendo a la zona de carga.' }[tr.ph];
        return { t: 'CAMIÓN DE CARGA', l: [ph + (tr.wait ? ' Espera a que pase otro camión.' : ''), 'Lleva: ' + (ld || 'nada') + ' (hasta ' + TRUCK_CAP + ').', tr.why || 'Solo anda por las pistas de tránsito.'], b: [['QUITAR EL CAMIÓN', function () { var i = lg.tr.indexOf(tr); if (i < 0) return; release(tr); for (var k in tr.load) st().inv[k] = (st().inv[k] || 0) + tr.load[k]; lg.tr.splice(i, 1); h.refund(C_TRUCK); sel = null; h.save(); h.toast('Camión desarmado: volvió lo que costó y su carga.'); }], ['CERRAR', function () { sel = null; }]] };
      }
      if (sel && lg.al.indexOf(sel) >= 0) {
        var a = sel, inv = {}; for (var b in a.bay) inv[a.bay[b].k] = (inv[a.bay[b].k] || 0) + a.bay[b].n;
        var txt = Object.keys(inv).map(function (k) { return h.NAMES[k] + ' ' + inv[k]; }).join(' · ');
        return { t: 'ALMACÉN ' + a.w + ' x ' + a.h, l: [a.ph === 'obra' ? 'En obra ' + Math.round(a.p * 100) + '%: acerca el dron.' : bays(a).length + ' casilleros de ' + BAY + ' (uno por material). ' + Object.keys(a.bay).length + ' ocupados.', txt || 'Vacío.', 'Lo que hay aquí cuenta para construir, como si estuviera en el núcleo.', a.ent.length + (a.ent.length === 1 ? ' entrada' : ' entradas') + ' para los camiones.'],
          b: [['QUITAR EL ALMACÉN', function () { var i = lg.al.indexOf(a); if (i < 0) return; for (var b2 in a.bay) st().inv[a.bay[b2].k] = (st().inv[a.bay[b2].k] || 0) + a.bay[b2].n; h.refund(almCost(a)); lg.al.splice(i, 1); sel = null; h.save(); h.toast('Almacén desarmado: lo guardado volvió al núcleo.'); }], ['CERRAR', function () { sel = null; }]] };
      }
      var er = function (lbl) { return [erase ? 'PONER ' + lbl : 'BORRAR ' + lbl, function () { erase = !erase; }]; };
      if (t === 'piso') return { t: erase ? 'PISO · BORRANDO' : 'PISO DE CEMENTO', l: ['Cada casilla: ' + h.costTxt(C_PISO) + '. Toca o mantén apretado y arrastra para pintar de cualquier forma.', 'El dron lo arma cuando está cerca. Sobre el piso van las pistas, las zonas de carga y los almacenes.'], b: [er('CASILLAS'), ['LISTO', function () { setTool(null); }]] };
      if (t === 'transito') return { t: erase ? 'PISTAS · BORRANDO' : 'PISTA DE TRÁNSITO', l: ['Pinta sobre el piso por dónde andan los camiones. Solo andan por aquí, y nunca se montan: cada uno espera al otro.'], b: [er('PISTA'), ['LISTO', function () { setTool(null); }]] };
      if (t === 'carga') return { t: erase ? 'ZONA DE CARGA · BORRANDO' : 'ZONA DE CARGA', l: ['Pinta sobre el piso donde llegan las cintas (desde una DESCARGA pegada al núcleo). Guarda hasta ' + CARGA_CAP + ' por casilla.', 'Los camiones cargan desde una pista pegada a la zona de carga.'], b: [er('ZONA'), ['LISTO', function () { setTool(null); }]] };
      if (t === 'camion') { var mx = TRUCK_MAX[h.lv()] || 8; return { t: 'CAMIÓN DE CARGA · ' + lg.tr.length + '/' + mx, l: ['Cuesta ' + h.costTxt(C_TRUCK) + '. Lleva ' + TRUCK_CAP + ' por viaje.', 'Toca una pista pegada a una zona de carga: ahí espera, se llena, va al almacén por las pistas y vuelve.'], b: [['LISTO', function () { setTool(null); }]] }; }
      if (t === 'almacen') {
        if (aPend && aPend.ph === 'entradas') { var c = almCost(aPend); return { t: 'ALMACÉN · ENTRADAS', l: ['Paso 2: toca casillas del borde para poner entradas (afuera debe haber una pista). Tiene ' + aPend.ent.length + '.', 'Paso 3: confirma y el dron arma la obra. Cuesta ' + h.costTxt(c) + '.'], b: [['CONFIRMAR', almConfirm, !aPend.ent.length || !h.payable(c), 'prim'], ['CANCELAR', function () { aPend = null; }]] }; }
        if (aPend && aPend.r) return { t: 'ALMACÉN ' + aPend.r.w + ' x ' + aPend.r.h, l: [aPend.why || 'Paso 1 listo: el área completa del almacén. Sigue con las entradas.'], b: [['SEGUIR: ENTRADAS', almArea, !!aPend.why, 'prim'], ['CANCELAR', function () { aPend = null; }]] };
        return { t: 'ALMACÉN', l: ['Paso 1: toca dos esquinas para marcar el área completa (de ' + ALM_MIN + ' x ' + ALM_MIN + ' a ' + ALM_MAX + ' x ' + ALM_MAX + ', sobre piso de cemento).', 'Paso 2: las entradas. Paso 3: la obra.', 'Cada casilla de adentro guarda ' + BAY + ' de un material.'], b: aPend ? [['CANCELAR', function () { aPend = null; }]] : [], h: aPend ? 'Ahora toca la esquina opuesta.' : 'Toca una esquina del almacén.' };
      }
      return null;
    }
    var setTool = function () {};
    function clear() { aPend = null; erase = false; tool = null; paintOn = false; lastPaint = null; }

    // ---- guardar ----
    function serialize() {
      var lg = L(), f = Object.keys(lg.f).map(function (k) { return k + (lg.f[k] >= 1 ? '' : '~'); }).join(';'), z = Object.keys(lg.z).map(function (k) { return k + ':' + lg.z[k]; }).join(';');
      return { f: f, z: z, cb: lg.cb, al: lg.al.map(function (a) { return { id: a.id, x0: a.x0, y0: a.y0, w: a.w, h: a.h, ent: a.ent, ph: a.ph, p: +(+a.p).toFixed(2), bay: a.bay }; }), tr: lg.tr.map(function (t) { return { id: t.id, x: +t.x.toFixed(2), y: +t.y.toFixed(2), home: t.home, load: t.load }; }) };
    }
    function parse(o, names) {
      var lg = { f: {}, z: {}, cb: {}, al: [], tr: [] }; if (!o || typeof o !== 'object') return lg;
      String(o.f || '').split(';').slice(0, 6000).forEach(function (s) { var m = /^(-?\d+),(-?\d+)(~?)$/.exec(s); if (m) lg.f[m[1] + ',' + m[2]] = m[3] ? 0 : 1; });
      String(o.z || '').split(';').slice(0, 6000).forEach(function (s) { var m = /^(-?\d+),(-?\d+):([tc])$/.exec(s); if (m && lg.f[m[1] + ',' + m[2]] !== undefined) lg.z[m[1] + ',' + m[2]] = m[3]; });
      if (o.cb && typeof o.cb === 'object') for (var k in o.cb) if (lg.z[k] === 'c' && o.cb[k]) { var c = {}; for (var it in o.cb[k]) if (names[it]) c[it] = Math.max(0, Math.min(CARGA_CAP, o.cb[k][it] | 0)); lg.cb[k] = c; }
      (Array.isArray(o.al) ? o.al : []).slice(0, 20).forEach(function (a) { if (!a || typeof a.x0 !== 'number') return; var w = Math.max(ALM_MIN, Math.min(ALM_MAX, a.w | 0)), hh = Math.max(ALM_MIN, Math.min(ALM_MAX, a.h | 0)), bay = {}; if (a.bay) for (var b in a.bay) { var v = a.bay[b]; if (v && names[v.k]) bay[b] = { k: v.k, n: Math.max(0, Math.min(BAY, v.n | 0)) }; }
        lg.al.push({ id: String(a.id || 'a').slice(0, 10), x0: a.x0 | 0, y0: a.y0 | 0, w: w, h: hh, ent: (Array.isArray(a.ent) ? a.ent : []).slice(0, 8).map(function (e) { return [e[0] | 0, e[1] | 0]; }), ph: a.ph === 'listo' ? 'listo' : 'obra', p: Math.min(1, Math.max(0, +a.p || 0)), bay: bay }); });
      (Array.isArray(o.tr) ? o.tr : []).slice(0, 8).forEach(function (t) { if (!t || typeof t.home !== 'string') return; var ld = {}; if (t.load) for (var k2 in t.load) if (names[k2]) ld[k2] = Math.max(0, Math.min(TRUCK_CAP, t.load[k2] | 0)); var hp = P(t.home); lg.tr.push({ id: String(t.id || 't').slice(0, 10), x: Math.floor(+t.x || hp[0]) + 0.5, y: Math.floor(+t.y || hp[1]) + 0.5, a: 0, home: t.home, ph: 'volver', load: ld, path: null, w: 0, goal: function (x, y) { return K(x, y) === t.home; } }); });
      return lg;
    }
    function selected() { return !!sel; }
    return { _resv: function () { return resv; },
      tap: tap, paint: paint, wantsPaint: wantsPaint, card: card, selectAt: selectAt, selected: selected, update: update, accept: accept, at: at, floor: floor, stock: stock, take: take,
      clear: clear, serialize: serialize, parse: parse, setToolFn: function (f) { setTool = f; }, resetResv: function () { resv = {}; }
    };
  }
  root.ExorLogi = { create: create };
})(typeof window !== 'undefined' ? window : globalThis);

;(function (r) { (r.__EXV = r.__EXV || {})['logistics.js'] = '0.7.7'; /*EXV*/ })(typeof window !== 'undefined' ? window : globalThis);
