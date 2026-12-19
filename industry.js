// Industria de Exoryss: taladros sobre depósitos, cintas (como en Mindustry), hornos, refinería, horno de silicio,
// bomba de líquidos, energía (central hidroeléctrica sobre un río y nodos) y ascensores. Todo vive en st.ind y lo
// dibuja base.js con sus mismas capas. La simulación corre a 20 pasos por segundo y solo dibuja lo que se ve.
(function (root) {
  'use strict';
  var DIRV = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  var ITEMC = { madera: [0.55, 0.36, 0.2], hojas: [0.42, 0.66, 0.31], paja: [0.85, 0.75, 0.42], agua: [0.24, 0.56, 0.84], tierra: [0.42, 0.29, 0.18],
    piedra: [0.5, 0.5, 0.52], oscura: [0.22, 0.22, 0.25], hierro: [0.63, 0.32, 0.18], litio: [0.79, 0.84, 1], piezas: [0.62, 0.65, 0.7], mortero: [0.76, 0.7, 0.6],
    carbon: [0.12, 0.12, 0.13], arena: [0.86, 0.76, 0.5], metal: [0.78, 0.8, 0.84], silicio: [0.36, 0.38, 0.5] };
  // tipos: s tamaño, cost precio, dir con dirección, filt con filtro, pw energía que gasta, rec receta
  var T = {
    cinta: { n: 'Cinta', s: 1, cost: { hierro: 1 }, dir: true, d: 'Mueve recursos en una dirección.' },
    router: { n: 'Distribuidor', s: 1, cost: { hierro: 3 }, d: 'Reparte lo que recibe entre sus otras salidas.' },
    cruce: { n: 'Cruce', s: 1, cost: { hierro: 3 }, d: 'Dos cintas se cruzan sin mezclar lo que llevan.' },
    puenteC: { n: 'Puente de cinta', s: 1, cost: { hierro: 4, piedra: 2 }, dir: true, d: 'Pasa recursos por encima de hasta 3 casillas, hasta otro puente de cinta en su dirección.' },
    clasif: { n: 'Clasificador', s: 1, cost: { hierro: 3, piezas: 1 }, filt: true, d: 'El recurso elegido sigue derecho; los demás salen por los costados.' },
    clasifI: { n: 'Clasificador inverso', s: 1, cost: { hierro: 3, piezas: 1 }, filt: true, d: 'El recurso elegido sale por los costados; los demás siguen derecho.' },
    descarga: { n: 'Descargador', s: 1, cost: { hierro: 6, piezas: 2 }, filt: true, d: 'Pegado al núcleo: saca el recurso elegido hacia las cintas de al lado.' },
    ascensor: { n: 'Ascensor', s: 1, cost: { hierro: 4, mortero: 2 }, dir: true, d: 'Como una cinta pero hacia arriba o abajo: sube o baja recursos de una capa a otra sin ocupar más lugar.' },
    taladro: { n: 'Taladro', s: 2, cost: { hierro: 12, piezas: 4 }, d: 'Sobre un depósito al fondo de una cantera (hierro o carbón) o sobre arena. Saca más rápido cuantas más casillas de depósito tenga debajo.' },
    horno: { n: 'Horno', s: 2, cost: { piedra: 20, mortero: 10, hierro: 6 }, pw: 1, rec: { i: { hierro: 2 }, o: 'metal', t: 2.5 }, d: '2 hierro → 1 metal. Usa energía.' },
    refineria: { n: 'Refinería', s: 2, cost: { hierro: 20, piezas: 6 }, pw: 1.5, rec: { i: { metal: 2 }, o: 'piezas', t: 3 }, d: '2 metal → 1 pieza. Usa energía.' },
    hornoSi: { n: 'Horno de silicio', s: 2, cost: { hierro: 20, piezas: 8, mortero: 10 }, pw: 2, rec: { i: { carbon: 1, arena: 2 }, o: 'silicio', t: 3 }, d: '1 carbón + 2 arena → 1 silicio. Usa energía.' },
    bomba: { n: 'Bomba de líquidos', s: 2, cost: { hierro: 16, piezas: 6 }, pw: 1, d: 'Sobre un lugar donde la sonda encontró litio: lo bombea a la superficie. Usa energía.' },
    nodo: { n: 'Nodo de energía', s: 1, cost: { hierro: 3 }, d: 'Lleva la energía hasta ' + 7 + ' casillas: se conecta solo con lo que tenga cerca.' },
    hidro: { n: 'Central hidroeléctrica', line: true, costTile: { hierro: 4, mortero: 3, piedra: 4 }, d: 'De una orilla a la otra de un río. Primero pones el plano; el dron la va armando con lo que tengas. Cada casilla de agua da energía.' }
  };
  var ORDER = ['cinta', 'router', 'cruce', 'puenteC', 'clasif', 'clasifI', 'descarga', 'ascensor', 'taladro', 'horno', 'refineria', 'hornoSi', 'bomba', 'nodo', 'hidro'];
  var NODE_R = 7, HIDRO_MAX = 14, BRIDGE_R = 4, BELT_SP = 2.4, GAP = 0.34;

  function create(h) {
    var st = function () { return h.st(); }, quad = h.quad, seg = h.seg;
    var grid = new Map(), dirty = true, acc = 0, time = 0, nets = [], rot = 1, lastPlace = null, selB = null, hA = null, hP = null, filtPick = null;
    function key(x, y) { return x + ',' + y; }
    function list() { var s = st(); if (!s.ind) s.ind = []; return s.ind; }
    function tilesOf(b) { if (b.t === 'hidro') return h.lineTiles(b.x0, b.y0, b.x1, b.y1).map(function (t) { return [t[0], t[1]]; }); var n = (T[b.t] || {}).s || 1, o = []; for (var j = 0; j < n; j++) for (var i = 0; i < n; i++) o.push([b.x + i, b.y + j]); return o; }
    function rebuild() {
      grid = new Map(); list().forEach(function (b) { tilesOf(b).forEach(function (t) { grid.set(key(t[0], t[1]), b); }); });
      // energía: nodos unidos con lo que tienen a su alcance (y la central por sus orillas)
      var L = list(), pw = L.filter(function (b) { return b.t === 'nodo' || b.t === 'hidro' || (T[b.t] && T[b.t].pw); });
      pw.forEach(function (b) { b.net = null; b.links = []; });
      var nodes = pw.filter(function (b) { return b.t === 'nodo'; });
      nodes.forEach(function (n) { pw.forEach(function (o) { if (o === n || o.p < 1) return; var c = centerOf(o), dd = o.t === 'hidro' ? Math.min(Math.hypot(o.x0 + 0.5 - n.x - 0.5, o.y0 + 0.5 - n.y - 0.5), Math.hypot(o.x1 + 0.5 - n.x - 0.5, o.y1 + 0.5 - n.y - 0.5)) : Math.hypot(c.x - n.x - 0.5, c.y - n.y - 0.5); if (dd <= NODE_R) n.links.push(o); }); });
      nets = []; pw.forEach(function (b) { if (b.net) return; var net = { prod: 0, dem: 0, sat: 0, m: [] }, stack = [b]; b.net = net;
        while (stack.length) { var c = stack.pop(); net.m.push(c); var nb = c.links.slice(); nodes.forEach(function (n) { if (n.links.indexOf(c) >= 0) nb.push(n); }); nb.forEach(function (o) { if (!o.net) { o.net = net; stack.push(o); } }); }
        nets.push(net); });
      dirty = false;
    }
    function at(x, y) { if (dirty) rebuild(); return grid.get(key(x, y)) || null; }
    function centerOf(b) { if (b.t === 'hidro') return { x: (b.x0 + b.x1) / 2 + 0.5, y: (b.y0 + b.y1) / 2 + 0.5 }; var n = (T[b.t] || {}).s || 1; return { x: b.x + n / 2, y: b.y + n / 2 }; }
    function depthOf(x, y) { return h.depthAt(x, y); }

    // ---- depósitos al fondo de cada capa y arena en la superficie ----
    function oreAt(tx, ty, layer) {
      var W = root.ExorWorld, S = h.world.seed | 0; if (!W || layer < 1) return null;
      var n = W.noise(tx / 5.5, ty / 5.5, S + 400 + layer * 17); if (n < 0.27) return null;
      var k = W.noise(tx / 13, ty / 13, S + 470 + layer * 5);
      if (layer === 1) return k > 0.05 ? 'carbon' : 'hierro';
      if (layer === 2) return k > 0.2 ? 'carbon' : 'hierro';
      return 'hierro';
    }
    function sandAt(tx, ty) {
      var W = root.ExorWorld; if (!W) return false; var ti = h.world.tileInfo(tx + 0.5, ty + 0.5); if (ti.water) return false;
      if (ti.biome === W.B.askaran || ti.biome === W.B.ocreth) return true;
      for (var k = 0; k < 4; k++) if (h.world.tileInfo(tx + 0.5 + DIRV[k][0] * 1.2, ty + 0.5 + DIRV[k][1] * 1.2).water) return ti.biome !== W.B.nivaria && ti.biome !== W.B.cryhalis;
      return false;
    }
    // lo que hay bajo una casilla para un taladro: el depósito de la capa en que está (si es su fondo) o arena arriba
    function drillRes(tx, ty) { var d = depthOf(tx, ty); if (d > 0) return oreAt(tx, ty, d); return !h.qAt(tx, ty) && sandAt(tx, ty) ? 'arena' : null; }

    // ---- poner ----
    function free(tx, ty, allowWater) {
      if (at(tx, ty)) return 'Ahí ya hay algo.';
      if (!h.inZone(tx + 0.5, ty + 0.5)) return 'Fuera de tu zona.';
      if (!allowWater && h.wet(tx, ty)) return 'Hay agua.';
      if (h.slopeAt(tx, ty)) return 'Ahí hay una bajada.';
      var w = h.blockedTile(tx, ty); if (w) return w;
      return '';
    }
    function canPlace(t, tx, ty) {
      var d = T[t], n = d.s || 1, d0 = depthOf(tx, ty);
      for (var j = 0; j < n; j++) for (var i = 0; i < n; i++) { var why = free(tx + i, ty + j); if (why) return why; if (depthOf(tx + i, ty + j) !== d0) return 'Tiene que quedar todo al mismo nivel.'; }
      if (t === 'taladro') { var c = 0, r = null; for (j = 0; j < 2; j++) for (i = 0; i < 2; i++) { var rr = drillRes(tx + i, ty + j); if (rr) { c++; r = r || rr; } } if (!c) return 'Va sobre un depósito al fondo de una cantera (hierro o carbón) o sobre arena.'; }
      if (t === 'bomba') { var u = h.world.underground(tx + 1, ty + 1); if (u.litio < 0.15) return 'Aquí no hay litio bajo tierra: búscalo con la sonda.'; }
      if (t === 'descarga' && !nearCore(tx, ty)) return 'Va pegado al núcleo.';
      if (!h.payable(d.cost)) return 'Cuesta ' + h.costTxt(d.cost) + '.';
      return '';
    }
    function nearCore(tx, ty) { var c = h.st().core; if (!c) return false; for (var k = 0; k < 4; k++) if (h.coreTile(tx + DIRV[k][0], ty + DIRV[k][1])) return true; return false; }
    function place(t, tx, ty) {
      if (t === 'hidro') return placeHidro(tx, ty);
      var why = canPlace(t, tx, ty); if (why) { h.toast(why); return; }
      var d = T[t], b = { t: t, x: tx, y: ty, p: 0 };
      if (d.dir) {
        b.r = rot;
        // tocar al lado de la cinta anterior: la anterior apunta hacia la nueva y la nueva sigue igual (como arrastrar)
        if (lastPlace && time - lastPlace.t < 4 && list().indexOf(lastPlace.b) >= 0 && T[lastPlace.b.t].dir) { var pb = lastPlace.b, dx = tx - pb.x, dy = ty - pb.y; for (var k = 0; k < 4; k++) if (DIRV[k][0] === dx && DIRV[k][1] === dy) { pb.r = k; b.r = k; rot = k; } }
      }
      if (d.filt) b.f = t === 'descarga' ? 'hierro' : 'hierro';
      h.pay(d.cost); list().push(b); dirty = true; if (h.clearTile) tilesOf(b).forEach(function (t) { h.clearTile(t[0], t[1]); }); lastPlace = { b: b, t: time }; h.save();
      h.toast('Plano puesto (' + d.n.toLowerCase() + '): el dron lo arma con su proyector.' + (d.dir ? ' Toca al lado para seguir la línea.' : ''));
    }
    function hidroCheck(a, b) {
      if (a[0] !== b[0] && a[1] !== b[1] && Math.abs(a[0] - b[0]) !== Math.abs(a[1] - b[1])) return 'Va derecha o en diagonal, de una orilla a la otra.';
      var tl = h.lineTiles(a[0], a[1], b[0], b[1]); if (tl.length > HIDRO_MAX + 2) return 'Muy larga: hasta ' + HIDRO_MAX + ' casillas de agua.';
      if (h.wet(a[0], a[1]) || h.wet(b[0], b[1])) return 'Las dos puntas van en la orilla (tierra firme).';
      var water = 0; for (var i = 0; i < tl.length; i++) { if (at(tl[i][0], tl[i][1])) return 'Choca con otra construcción.'; if (i > 0 && i < tl.length - 1) { if (!h.wet(tl[i][0], tl[i][1])) return 'Entre las orillas tiene que haber solo agua.'; water++; } }
      if (!water) return 'Tiene que cruzar agua.';
      if (!h.inZone(a[0] + 0.5, a[1] + 0.5) && !h.inZone(b[0] + 0.5, b[1] + 0.5)) return 'Una de las orillas tiene que estar en tu zona.';
      return '';
    }
    function placeHidro(tx, ty) {
      if (!hA || hP) { hA = [tx, ty]; hP = null; return; }
      hP = [tx, ty]; hP.why = hidroCheck(hA, hP);
    }
    function confirmHidro() {
      if (!hA || !hP || hP.why) return; var tl = h.lineTiles(hA[0], hA[1], hP[0], hP[1]);
      list().push({ t: 'hidro', x0: hA[0], y0: hA[1], x1: hP[0], y1: hP[1], p: 0, n: 0, w: tl.length - 2 }); dirty = true; if (h.clearTile) tl.forEach(function (t) { h.clearTile(t[0], t[1]); }); hA = hP = null; h.save();
      h.toast('Plano de la central puesto. El dron la arma casilla por casilla con lo que tengas (' + h.costTxt(T.hidro.costTile) + ' por casilla).');
    }

    // ---- simulación ----
    function canPass(fromB, toB, fx, fy, tx, ty) { if (fromB && fromB.t === 'ascensor') return true; if (toB && toB.t === 'ascensor') return true; return depthOf(fx, fy) === depthOf(tx, ty); }
    // ¿recibe el edificio de (tx,ty) el recurso k que llega moviéndose en la dirección md desde src?
    function accept(tx, ty, k, md, src, depthGuard) {
      var c = h.coreTile(tx, ty); if (c) { if (src && src.t === 'descarga') return false; var s = st(); s.inv[k] = (s.inv[k] || 0) + 1; h.coreGot(k); return true; }
      var b = at(tx, ty); if (!b || b.p < 1) return false;
      var sx = tx - DIRV[md][0], sy = ty - DIRV[md][1]; if (!canPass(src, b, sx, sy, tx, ty)) return false;
      var t = b.t;
      if (t === 'cinta' || t === 'ascensor') { if ((b.r + 2) % 4 === md) return false; b.it = b.it || []; if (b.it.length >= 3 || (b.it.length && b.it[b.it.length - 1].p < GAP)) return false; b.it.push({ k: k, p: 0 }); return true; }
      if (t === 'router') { if (b.buf) return false; b.buf = { k: k, from: md, t: 0 }; return true; }
      if (t === 'cruce') { b.q = b.q || {}; var ax = md % 2; if (b.q[ax]) return false; b.q[ax] = { k: k, d: md, t: 0 }; return true; }
      if (t === 'puenteC') { b.buf = b.buf || []; if (b.buf.length >= 3) return false; b.buf.push({ k: k, t: 0 }); return true; }
      if (t === 'clasif' || t === 'clasifI') {
        if ((depthGuard || 0) > 6) return false; var match = (k === b.f) === (t === 'clasif'), outs = match ? [md] : [(md + 1) % 4, (md + 3) % 4];
        if (!match) { b.alt = !b.alt; if (b.alt) outs.reverse(); }
        for (var o = 0; o < outs.length; o++) { var nx = tx + DIRV[outs[o]][0], ny = ty + DIRV[outs[o]][1]; if (accept(nx, ny, k, outs[o], b, (depthGuard || 0) + 1)) return true; }
        return false;
      }
      var rec = T[t] && T[t].rec; if (rec && rec.i[k]) { b.inb = b.inb || {}; if ((b.inb[k] || 0) >= 10) return false; b.inb[k] = (b.inb[k] || 0) + 1; return true; }
      return false;
    }
    // un edificio de varias casillas empuja lo que fabrica a cualquier vecino que lo reciba (por turnos)
    function pushOut(b, k, noCore) {
      var n = (T[b.t] || {}).s || 1, per = [];
      for (var i = 0; i < n; i++) { per.push([b.x + i, b.y - 1, 3]); per.push([b.x + i, b.y + n, 1]); per.push([b.x - 1, b.y + i, 2]); per.push([b.x + n, b.y + i, 0]); }
      b.rr = ((b.rr || 0) + 1) % per.length;
      for (var j = 0; j < per.length; j++) { var p = per[(b.rr + j) % per.length]; if (noCore && h.coreTile(p[0], p[1])) continue; var nb = at(p[0], p[1]); if (nb === b) continue; if (accept(p[0], p[1], k, p[2], b)) { b.rr = (b.rr + j) % per.length; return true; } }
      return false;
    }
    function step(dt) {
      var L = list(), s = st();
      nets.forEach(function (net) { net.prod = 0; net.dem = 0; net.m.forEach(function (b) { if (b.p < 1) return; if (b.t === 'hidro') net.prod += 2 * (b.w || 0); else if (T[b.t].pw) net.dem += T[b.t].pw; }); net.sat = net.dem ? Math.min(1, net.prod / net.dem) : 1; });
      for (var i = 0; i < L.length; i++) {
        var b = L[i]; if (b.p < 1) continue; var t = b.t, d = T[t];
        if (t === 'cinta' || t === 'ascensor') {
          var it = b.it; if (!it || !it.length) continue; var sp = BELT_SP * dt * (t === 'ascensor' ? 0.8 : 1);
          for (var m = 0; m < it.length; m++) { var lim = m === 0 ? 1 : it[m - 1].p - GAP; it[m].p = Math.min(lim, it[m].p + sp); }
          if (it[0].p >= 1) { var nx = b.x + DIRV[b.r][0], ny = b.y + DIRV[b.r][1]; if (accept(nx, ny, it[0].k, b.r, b)) it.shift(); }
        } else if (t === 'router') {
          if (b.buf && (b.buf.t += dt) > 0.12) { b.ro = ((b.ro || 0) + 1) % 4; for (var e = 0; e < 4; e++) { var dd = (b.ro + e) % 4; if (dd === (b.buf.from + 2) % 4) continue; if (accept(b.x + DIRV[dd][0], b.y + DIRV[dd][1], b.buf.k, dd, b)) { b.buf = null; break; } } }
        } else if (t === 'cruce') {
          if (b.q) for (var ax = 0; ax < 2; ax++) { var qq = b.q[ax]; if (qq && (qq.t += dt) > 0.1 && accept(b.x + DIRV[qq.d][0], b.y + DIRV[qq.d][1], qq.k, qq.d, b)) b.q[ax] = null; }
        } else if (t === 'puenteC') {
          if (!b.buf || !b.buf.length) continue; var out = bridgeOut(b);
          if (out) { if ((b.buf[0].t += dt) > 0.35) { out.buf = out.buf || []; if (out !== b && out.buf.length < 3) { out.buf.push({ k: b.buf.shift().k, t: 0.35 }); } } }
          else if (accept(b.x + DIRV[b.r][0], b.y + DIRV[b.r][1], b.buf[0].k, b.r, b)) b.buf.shift();
        } else if (t === 'descarga') {
          if ((b.tm = (b.tm || 0) + dt) > 0.25 && (s.inv[b.f] || 0) >= 1) { b.tm = 0; for (var e2 = 0; e2 < 4; e2++) { var px = b.x + DIRV[e2][0], py = b.y + DIRV[e2][1]; if (h.coreTile(px, py)) continue; if (accept(px, py, b.f, e2, b)) { s.inv[b.f] -= 1; break; } } }
        } else if (t === 'taladro') {
          if (b.out) { if (pushOut(b, b.out)) b.out = null; continue; }
          var n = 0, r = null; for (var jj = 0; jj < 2; jj++) for (var ii = 0; ii < 2; ii++) { var rr2 = drillRes(b.x + ii, b.y + jj); if (rr2) { n++; r = r || rr2; } }
          b.res = r; b.on = !!n; if (!n) continue; b.tm = (b.tm || 0) + dt * n / 4; if (b.tm >= 2.2) { b.tm = 0; b.out = r; }
        } else if (d.rec || t === 'bomba') {
          if (b.out) { if (pushOut(b, b.out, true)) b.out = null; b.on = false; continue; }
          var sat = b.net ? b.net.sat : 0; b.on = false; if (sat <= 0) continue;
          if (t === 'bomba') { b.tm = (b.tm || 0) + dt * sat; b.on = true; if (b.tm >= 4) { b.tm = 0; b.out = 'litio'; } continue; }
          var have = true, rec = d.rec; for (var k in rec.i) if ((b.inb && b.inb[k] || 0) < rec.i[k]) have = false;
          if (!have) continue; b.on = true; b.tm = (b.tm || 0) + dt * sat;
          if (b.tm >= rec.t) { b.tm = 0; for (k in rec.i) b.inb[k] -= rec.i[k]; b.out = rec.o; }
        }
      }
    }
    function bridgeOut(b) { for (var r = 1; r <= BRIDGE_R; r++) { var o = at(b.x + DIRV[b.r][0] * r, b.y + DIRV[b.r][1] * r); if (o && o.t === 'puenteC' && o.r === b.r && o.p >= 1) return o; } return null; }

    // ---- construir con el dron ----
    function buildTick(dt, pos, AM) {
      var L = list(), FC = h.FC;
      for (var i = 0; i < L.length; i++) {
        var b = L[i]; if (b.p >= 1) continue;
        if (b.t === 'hidro') {
          var tl = h.lineTiles(b.x0, b.y0, b.x1, b.y1), nx = tl[Math.min(tl.length - 1, b.n || 0)]; if (!nx) continue;
          if (Math.hypot(nx[0] + 0.5 - pos.x, nx[1] + 0.5 - pos.y) > h.BUILD_RANGE) continue;
          b.tp = (b.tp || 0) + dt; seg(h.high, pos.x, pos.y, nx[0] + 0.5, nx[1] + 0.5, 0.12, null, FC[0], FC[1], FC[2], 0.85, 2);
          if (b.tp >= 0.9) { b.tp = 0; if (!h.payable(T.hidro.costTile)) { if (!b.warnT || time - b.warnT > 8) { b.warnT = time; h.toast('Faltan materiales para la central: ' + h.costTxt(T.hidro.costTile) + ' por casilla.'); } continue; } h.pay(T.hidro.costTile); b.n = (b.n || 0) + 1; if (b.n >= tl.length) { b.p = 1; dirty = true; h.toast('Central hidroeléctrica lista: ' + 2 * b.w + ' de energía. Conéctala con nodos.'); } h.save(); }
          continue;
        }
        var c = centerOf(b); if (Math.hypot(c.x - pos.x, c.y - pos.y) > h.BUILD_RANGE) continue;
        b.p = Math.min(1, b.p + dt / (T[b.t].s === 2 ? 4 : 1.2));
        seg(h.high, pos.x, pos.y, c.x, c.y, 0.1, null, FC[0], FC[1], FC[2], 0.8, 2);
        if (b.p >= 1) { dirty = true; h.save(); }
        break; // de a uno
      }
    }

    // ---- dibujar ----
    function inView(x, y, ctx, m) { return Math.abs(x - ctx.cam.x) < ctx.hw + (m || 2) && Math.abs(y - ctx.cam.y) < ctx.hh + (m || 2); }
    function drawList(L, AM, ctx, remote) {
      var lo = h.low, hi = h.high, fr = ((time * BELT_SP * 4) | 0) % 4;
      for (var i = 0; i < L.length; i++) {
        var b = L[i], t = b.t, d = T[t]; if (!d) continue;
        var ghost = b.p < 1, gc = ghost ? [0.35, 0.75, 1] : [1, 1, 1], ga = ghost ? 0.45 + 0.4 * b.p : 1, k = ghost ? 4 : 0;
        if (t === 'hidro') {
          var tl = h.lineTiles(b.x0, b.y0, b.x1, b.y1), ang = Math.atan2(b.y1 - b.y0, b.x1 - b.x0);
          tl.forEach(function (tt, n) { var cx = tt[0] + 0.5, cy = tt[1] + 0.5; if (!inView(cx, cy, ctx)) return; var built = n < (b.n || 0) || b.p >= 1, end = n === 0 || n === tl.length - 1;
            if (built) { quad(lo, cx + 0.2, cy + 0.3, 1.2, 1.3, ang, AM.sombra, 0, 0, 0, 0.35, 0); quad(lo, cx, cy, 1.16, 1.3, ang, AM[end ? 'iHidroE' : 'iHidro'], 1, 1, 1, 1, 0); if (!end) quad(lo, cx, cy, 0.62, 0.62, time * 4 + n, AM.iTurbina, 1, 1, 1, 1, 0); }
            else quad(lo, cx, cy, 1.16, 1.3, ang, AM.iHidro, 0.35, 0.75, 1, 0.5, 4); });
          continue;
        }
        var n2 = d.s || 1, c = centerOf(b); if (!inView(c.x, c.y, ctx)) continue;
        var dsh = ghost ? 1 : 1 - 0.1 * depthOf(b.x, b.y), sp = AM['i' + t.charAt(0).toUpperCase() + t.slice(1)] || AM.muro;
        var ang2 = d.dir ? b.r * Math.PI / 2 : 0;
        if (t === 'cinta') sp = AM['iCinta' + (b.p >= 1 && !remote ? fr : 0)];
        if (n2 === 2 && !ghost) quad(lo, c.x + 0.2, c.y + 0.28, 2.1, 2.1, 0, AM.sombra, 0, 0, 0, 0.35, 0);
        quad(lo, c.x, c.y, n2 * 1.0 + (n2 === 1 ? 0.02 : 0), n2 * 1.0 + (n2 === 1 ? 0.02 : 0), ang2, sp, gc[0] * dsh, gc[1] * dsh, gc[2] * dsh, ga, k);
        if (ghost) continue;
        // luz de trabajo, filtro y lo que llevan las cintas
        if (b.on && (d.rec || t === 'bomba' || t === 'taladro')) { var gl = 0.6 + 0.4 * Math.sin(time * 6 + i); quad(hi, c.x, c.y - 0.1, 1.2, 1.2, 0, AM.brillo, t === 'taladro' ? 0.8 : 1, t === 'taladro' ? 0.8 : 0.55, t === 'taladro' ? 0.7 : 0.2, 0.35 * gl, 1); if (t === 'taladro') quad(lo, c.x, c.y, 0.9, 0.9, time * 8, AM.taladro0, 1, 1, 1, 1, 0); }
        if (d.filt && b.f) { var fc = ITEMC[b.f] || [1, 1, 1]; quad(lo, c.x, c.y, 0.3, 0.3, 0, null, fc[0], fc[1], fc[2], 1, 7); }
        if (b.it) for (var m = 0; m < b.it.length; m++) { var ic = ITEMC[b.it[m].k] || [1, 1, 1], u = b.it[m].p - 0.5, ix = c.x + DIRV[b.r][0] * u, iy = c.y + DIRV[b.r][1] * u; quad(lo, ix, iy, 0.3, 0.3, 0, null, ic[0] * 0.5, ic[1] * 0.5, ic[2] * 0.5, 1, 7); quad(lo, ix, iy, 0.22, 0.22, 0, null, ic[0], ic[1], ic[2], 1, 7); }
        if (b.buf && b.buf.k) { var bc = ITEMC[b.buf.k] || [1, 1, 1]; quad(lo, c.x, c.y, 0.24, 0.24, 0, null, bc[0], bc[1], bc[2], 1, 7); }
        if (b.out && (d.rec || t === 'taladro' || t === 'bomba')) { var oc = ITEMC[b.out] || [1, 1, 1]; quad(lo, c.x + 0.55, c.y + 0.55, 0.34, 0.34, 0, null, oc[0], oc[1], oc[2], 1, 7); }
        if (t === 'nodo' && b.links && !remote) b.links.forEach(function (o) { var oc2 = centerOf(o); if (o.t === 'hidro') { var e0 = [o.x0 + 0.5, o.y0 + 0.5], e1 = [o.x1 + 0.5, o.y1 + 0.5]; oc2 = Math.hypot(e0[0] - c.x, e0[1] - c.y) < Math.hypot(e1[0] - c.x, e1[1] - c.y) ? { x: e0[0], y: e0[1] } : { x: e1[0], y: e1[1] }; } seg(hi, c.x, c.y, oc2.x, oc2.y, 0.07, null, 1, 0.85, 0.3, 0.55 + 0.25 * Math.sin(time * 5), 2); });
        if (selB === b) h.outline({ x0: b.x - 0.1, y0: b.y - 0.1, w: n2 + 0.2, h: n2 + 0.2 });
      }
      // vista previa de la central
      if (!remote && hA) { var p2 = hP || hA, ok = hP && !hP.why; h.lineTiles(hA[0], hA[1], p2[0], p2[1]).forEach(function (tt) { quad(hi, tt[0] + 0.5, tt[1] + 0.5, 1, 1, 0, null, ok ? 0.35 : 1, ok ? 0.75 : 0.35, ok ? 1 : 0.3, 0.5, 5); }); }
    }
    function drawOres(q, AM, ctx) {
      // vetas de los depósitos al fondo de cada capa (solo en lo que se ve)
      for (var j = 0; j < q.h; j++) for (var i = 0; i < q.w; i++) {
        var k = j * q.w + i, d = q.dd[k]; if (!d || q.rs[k]) continue; var tx = q.x0 + i, ty = q.y0 + j; if (!inView(tx + 0.5, ty + 0.5, ctx, 1)) continue;
        var r = oreAt(tx, ty, d); if (!r) continue; var c2 = ITEMC[r];
        quad(h.low, tx + 0.5, ty + 0.5, 1.0, 1.0, ((tx * 7 + ty * 3) % 4) * Math.PI / 2, AM.iVeta, c2[0] * 1.3 + 0.1, c2[1] * 1.3 + 0.1, c2[2] * 1.3 + 0.1, 1, 0);
      }
    }
    function oreCount(q) {
      var c = { 1: {}, 2: {}, 3: {} }; for (var j = 0; j < q.h; j++) for (var i = 0; i < q.w; i++) { if (q.lc && h.laneNd(q, i, j)) continue; for (var L = 1; L <= 3; L++) { var r = oreAt(q.x0 + i, q.y0 + j, L); if (r) c[L][r] = (c[L][r] || 0) + 1; } }
      return c;
    }

    // ---- tarjeta y selección ----
    function card() {
      if (hA && (h.tool() === 'hidro')) return { t: 'CENTRAL HIDROELÉCTRICA', b: hP ? [['CONFIRMAR', confirmHidro, !!hP.why, 'prim'], ['CANCELAR', function () { hA = hP = null; }]] : [['CANCELAR', function () { hA = hP = null; }]], h: hP ? (hP.why || 'Plano válido: ' + (h.lineTiles(hA[0], hA[1], hP[0], hP[1]).length - 2) + ' casillas de agua (' + 2 * (h.lineTiles(hA[0], hA[1], hP[0], hP[1]).length - 2) + ' de energía). Cada casilla cuesta ' + h.costTxt(T.hidro.costTile) + '.') : 'Ahora toca la otra orilla.' };
      var b = selB; if (!b || list().indexOf(b) < 0) { selB = null; return null; }
      var d = T[b.t], l = [d.d], btns = [];
      if (b.p < 1) l.unshift(b.t === 'hidro' ? 'Armándose: ' + (b.n || 0) + ' de ' + h.lineTiles(b.x0, b.y0, b.x1, b.y1).length + ' casillas.' : 'Armándose: ' + Math.round(b.p * 100) + '%. Acerca el dron.');
      if (b.net && (d.pw || b.t === 'hidro' || b.t === 'nodo')) l.push('Energía de su red: ' + Math.round(b.net.prod * 10) / 10 + ' / ' + Math.round(b.net.dem * 10) / 10 + ' (' + Math.round(b.net.sat * 100) + '%)');
      else if (d.pw) l.push('Sin energía: conéctala con un nodo a una central.');
      if (d.rec) { var inb = []; for (var k in d.rec.i) inb.push(h.NAMES[k] + ' ' + (b.inb && b.inb[k] || 0) + '/10'); l.push('Adentro: ' + inb.join(' · ')); }
      if (b.t === 'taladro') l.push(b.res ? 'Saca ' + h.NAMES[b.res].toLowerCase() : 'Sin depósito debajo');
      if (d.dir) btns.push(['GIRAR', function () { b.r = (b.r + 1) % 4; rot = b.r; h.save(); }]);
      if (d.filt) btns.push(['FILTRO: ' + h.NAMES[b.f].toUpperCase(), function () { var R = h.RES, ix = R.indexOf(b.f); b.f = R[(ix + 1) % R.length]; h.save(); }]);
      btns.push(['CERRAR', function () { selB = null; }]);
      return { t: d.n.toUpperCase(), l: l, b: btns };
    }
    function selectAt(x, y) { var b = at(Math.floor(x), Math.floor(y)); selB = b; return !!b; }
    function delAt(x, y) { var b = at(Math.floor(x), Math.floor(y)); return b ? { k: 'ind', r: b } : null; }
    function delDone(b) {
      var L = list(), i = L.indexOf(b); if (i < 0) return '';
      if (b.t === 'hidro') { var n = b.n || 0; for (var k in T.hidro.costTile) st().inv[k] = (st().inv[k] || 0) + T.hidro.costTile[k] * n; }
      else h.refund(T[b.t].cost);
      if (b.it) b.it.forEach(function (it) { st().inv[it.k] = (st().inv[it.k] || 0) + 1; });
      L.splice(i, 1); dirty = true; if (selB === b) selB = null; return T[b.t].n.toLowerCase();
    }
    // guardado compacto: una cadena por construcción ("tipo,x,y,giro,filtro,avance"); la central: "14,x0,y0,x1,y1,hechas,agua,avance"
    function parse(arr) {
      var out = [];
      (Array.isArray(arr) ? arr : []).slice(0, 900).forEach(function (e) {
        var b = null;
        if (typeof e === 'string') {
          var a = e.split(','), t = ORDER[a[0] | 0]; if (!t) return;
          if (t === 'hidro') b = { t: t, x0: a[1] | 0, y0: a[2] | 0, x1: a[3] | 0, y1: a[4] | 0, n: a[5] | 0, w: a[6] | 0, p: a[7] === undefined || a[7] === '' ? 1 : Math.min(1, Math.max(0, +a[7] || 0)) };
          else { b = { t: t, x: a[1] | 0, y: a[2] | 0, p: a[5] === undefined || a[5] === '' ? 1 : Math.min(1, Math.max(0, +a[5] || 0)) }; if (T[t].dir) b.r = (a[3] | 0) & 3; if (T[t].filt) b.f = h.NAMES[a[4]] ? a[4] : 'hierro'; }
        } else if (e && T[e.t]) {
          b = { t: e.t, p: Math.min(1, Math.max(0, +e.p || 0)) };
          if (e.t === 'hidro') { b.x0 = e.x0 | 0; b.y0 = e.y0 | 0; b.x1 = e.x1 | 0; b.y1 = e.y1 | 0; b.n = e.n | 0; b.w = e.w | 0; } else { b.x = e.x | 0; b.y = e.y | 0; }
          if (T[e.t].dir) b.r = (e.r | 0) & 3; if (T[e.t].filt) b.f = h.NAMES[e.f] ? e.f : 'hierro';
        }
        if (b) out.push(b);
      });
      return out;
    }
    function serialize() {
      return list().map(function (b) {
        var c = ORDER.indexOf(b.t), p = b.p >= 1 ? '' : b.p.toFixed(2);
        if (b.t === 'hidro') return [c, b.x0, b.y0, b.x1, b.y1, b.n | 0, b.w | 0, p].join(',').replace(/,+$/, '');
        return [c, b.x, b.y, b.r === undefined ? '' : b.r, b.f || '', p].join(',').replace(/,+$/, '');
      });
    }

    return {
      T: T, ORDER: ORDER, ITEMC: ITEMC,
      update: function (dt, AM, ctx, pos) { time += dt; if (dirty) rebuild(); acc += dt; var n = 0; while (acc >= 0.05 && n++ < 4) { step(0.05); acc -= 0.05; } if (acc > 0.2) acc = 0; buildTick(dt, pos, AM); drawList(list(), AM, ctx, false); },
      drawRemote: function (L, AM, ctx) { drawList(L || [], AM, ctx, true); },
      drawOres: drawOres, oreAt: oreAt, oreCount: oreCount, sandAt: sandAt,
      tap: place, canPlace: canPlace, card: card, selectAt: selectAt, clearSel: function () { selB = null; hA = hP = null; }, delAt: delAt, delDone: delDone,
      at: at, occupied: function (tx, ty) { var s = st(); return !!(s && s.ind && s.ind.length) && !!at(tx, ty); }, markDirty: function () { dirty = true; }, parse: parse, serialize: serialize,
      setRot: function (r) { rot = r & 3; }, rot: function () { return rot; }
    };
  }
  root.ExorIndustry = { create: create, T: T, ORDER: ORDER };
})(typeof window !== 'undefined' ? window : globalThis);
