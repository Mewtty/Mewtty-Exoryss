// Exoryss · el puerto: muelle en la orilla, grúa pluma que sube y baja containers, astillero (dique de cemento que se inunda)
// y barcos cargueros de 4 containers que van y vienen entre dos puertos tuyos por el agua.
// Los patios de containers (envío y recepción) son zonas de logística (logistics.js). Vive en st.po.
(function (root) {
  'use strict';
  var DIRV = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  function K(x, y) { return x + ',' + y; }
  function P(k) { var i = k.indexOf(','); return [+k.slice(0, i), +k.slice(i + 1)]; }
  var C_MUELLE = { mortero: 2, hierro: 1 }, C_BDD = { mortero: 2 }, SHALLOW = 3, C_PLUMA = { metal: 60, hierro: 40, mortero: 50, circuito: 6 }, C_ASTI = { mortero: 200, hierro: 60, metal: 40 };
  var C_BARCO = { metal: 80, hierro: 60, caucho: 10, circuito: 8, procesador: 2 };
  var GR_R = 10, SHIP_MAX = 4, PLUMA_MAX = 6, ASTI_MAX = 2, SHIP_SP = 2.4, SHIP_FUEL = 20, FUEL_TRIP = 1.5, SHIP_BUILD = 25;
  var AW = 5, AL = 10; // el astillero mide 5 x 10
  // dónde van los 4 containers en la cubierta (u: a lo largo del barco, v: a lo ancho)
  var SLOT = [[-0.85, -0.56], [-0.85, 0.56], [1.25, -0.56], [1.25, 0.56]];

  function create(h) {
    var st = function () { return h.st(); }, quad = h.quad, seg = h.seg, time = 0;
    var tool = null, erase = false, sel = null, pend = null, pickA = null, paintOn = false, lastPaint = null, bT = 0, msg = '';
    function S() { var s = st(); if (!s.po) s.po = { mu: {}, gr: [], as: [], sh: [] }; var o = s.po; o.mu = o.mu || {}; o.bd = o.bd || {}; o.gr = o.gr || []; o.as = o.as || []; o.sh = o.sh || []; return o; }
    function wet(x, y) { return h.wet(x, y); }
    function LG() { return h.lg(); }
    function nid(p) { return p + Date.now().toString(36).slice(-5) + Math.floor(Math.random() * 36).toString(36); }

    // ---- consultas ----
    function muAt(x, y) { var v = S().mu[K(x, y)]; return v === undefined ? -1 : v; }
    function grAt(x, y) { var G = S().gr; for (var i = 0; i < G.length; i++) { var g = G[i]; if (x >= g.x && y >= g.y && x < g.x + 3 && y < g.y + 3) return g; } return null; }
    function asTiles(a) { var w = a.r % 2 ? AW : AL, hh = a.r % 2 ? AL : AW; return { x0: a.x, y0: a.y, w: w, h: hh }; }
    function asAt(x, y) { var A = S().as; for (var i = 0; i < A.length; i++) { var r = asTiles(A[i]); if (x >= r.x0 && y >= r.y0 && x < r.x0 + r.w && y < r.y0 + r.h) return A[i]; } return null; }
    function bdAt(x, y) { return S().bd[K(x, y)] !== undefined ? 'd' : ''; }
    function at(x, y) { return grAt(x, y) || asAt(x, y) || (muAt(x, y) >= 0 ? { mu: 1 } : null) || (bdAt(x, y) ? { bd: 1 } : null); }
    // agua libre para los barcos: agua sin bordes encima
    function sea(x, y) { return wet(x, y) && !bdAt(x, y); }
    // agua poco profunda: hay tierra a 3 casillas o menos; y esa orilla tiene que ser de tu zona
    function shoreOf(x, y) { var best = null, bd = 99; for (var j = -SHALLOW; j <= SHALLOW; j++) for (var i = -SHALLOW; i <= SHALLOW; i++) { if (wet(x + i, y + j)) continue; var d = Math.max(Math.abs(i), Math.abs(j)); if (d < bd || (d === bd && best && !best.z && h.inZone(x + i, y + j))) { bd = d; best = { x: x + i, y: y + j, z: h.inZone(x + i, y + j) }; } } return best; }
    function zoneShore(x, y) { for (var j = -SHALLOW; j <= SHALLOW; j++) for (var i = -SHALLOW; i <= SHALLOW; i++) if (!wet(x + i, y + j) && h.inZone(x + i, y + j)) return true; return false; }
    function shipNear(x, y, r) { var L = S().sh, b = null, bd = r || 2; for (var i = 0; i < L.length; i++) { var d = Math.hypot(L[i].x - x, L[i].y - y); if (d < bd) { bd = d; b = L[i]; } } return b; }
    function nearWater(x, y) { for (var d = 0; d < 4; d++) if (wet(x + DIRV[d][0], y + DIRV[d][1])) return d; return -1; }
    function cc(g) { return { x: g.x + 1.5, y: g.y + 1.5 }; }
    // el lugar de atraque de una grúa: el agua pegada a un muelle armado dentro de su alcance; el barco queda paralelo al muelle
    function dockOf(g) {
      if (g._dk && g._dk.t > time - 3) return g._dk.d; var c = cc(g), best = null, bd = 1e9, M = S().mu;
      for (var k in M) { if (M[k] < 1) continue; var p = P(k), dd = Math.hypot(p[0] + 0.5 - c.x, p[1] + 0.5 - c.y); if (dd > GR_R - 1.5) continue;
        for (var d = 0; d < 4; d++) { var wx = p[0] + DIRV[d][0], wy = p[1] + DIRV[d][1]; if (!wet(wx, wy)) continue;
          if (bdAt(wx, wy)) continue; var sx = wx + 0.5 + DIRV[d][0] * 1.0, sy = wy + 0.5 + DIRV[d][1] * 1.0, ds = Math.hypot(sx - c.x, sy - c.y); if (ds > GR_R - 0.5) continue;
          if (dd < bd) { bd = dd; best = { x: sx, y: sy, a: (d % 2 ? 0 : Math.PI / 2), wx: wx, wy: wy, n: d }; } } }
      g._dk = { t: time, d: best }; return best;
    }
    function inReach(g, x, y) { var c = cc(g); return Math.hypot(x - c.x, y - c.y) <= GR_R; }
    function slotPos(sh, i) { var s = SLOT[i], ca = Math.cos(sh.a), sa = Math.sin(sh.a); return { x: sh.x + ca * s[0] - sa * s[1], y: sh.y + sa * s[0] + ca * s[1] }; }

    // ---- poner ----
    function muWhy(x, y) { if (muAt(x, y) >= 0) return 'Ya hay muelle.'; if (wet(x, y)) return 'El muelle va en la orilla, en tierra.'; if (nearWater(x, y) < 0) return 'Tiene que tocar el agua.'; var w = h.landWhy(x, y); if (w) return w; if (h.lgFloor && h.lgFloor(x, y) >= 0) return 'Ahí hay piso de logística.'; if (at(x, y)) return 'Ahí ya hay algo.'; return ''; }
    function bdWhy(x, y) { if (at(x, y)) return 'Ya hay algo.'; if (!wet(x, y)) return 'El borde va en el agua, cerca de la orilla.'; if (!shoreOf(x, y)) return 'Solo en agua poco profunda: a ' + SHALLOW + ' casillas de la orilla o menos.'; if (!zoneShore(x, y)) return 'Fuera de tu zona: la orilla de al lado tiene que ser tuya.'; var w = h.waterWhy(x, y); if (w) return w; if (shipNear(x + 0.5, y + 0.5, 1.6)) return 'Hay un barco encima.'; return ''; }
    function paintTile(x, y) {
      var o = S(), k = K(x, y), isMu = tool === 'muelle', M = isMu ? o.mu : o.bd, C = isMu ? C_MUELLE : C_BDD;
      if (erase) { if (M[k] === undefined) return; delete M[k]; h.refund(C); return; }
      var w = isMu ? muWhy(x, y) : bdWhy(x, y); if (w) { if (w !== 'Ya hay muelle.' && w !== 'Ya hay algo.') h.toast(w); return; } if (!h.payable(C)) { h.toast('Cada casilla cuesta ' + h.costTxt(C) + '.'); return; }
      h.pay(C); M[k] = 0; if (isMu && h.clearTile) h.clearTile(x, y);
    }
    function paint(pt, phase, t) {
      if (t) tool = t;
      var x = Math.floor(pt.x), y = Math.floor(pt.y);
      if (phase === 'start') { paintOn = true; lastPaint = null; }
      if (!paintOn) return; if (lastPaint && lastPaint[0] === x && lastPaint[1] === y) return;
      if (lastPaint) { var dx = x - lastPaint[0], dy = y - lastPaint[1], n = Math.max(Math.abs(dx), Math.abs(dy)); for (var i = 1; i <= n; i++) paintTile(Math.round(lastPaint[0] + dx * i / n), Math.round(lastPaint[1] + dy * i / n)); } else paintTile(x, y);
      lastPaint = [x, y]; if (phase === 'end') { paintOn = false; lastPaint = null; h.save(); }
    }
    function plumaWhy(x, y) {
      if (S().gr.length >= PLUMA_MAX) return 'Llegaste al máximo de grúas pluma (' + PLUMA_MAX + ').';
      for (var j = 0; j < 3; j++) for (var i = 0; i < 3; i++) { var tx = x + i, ty = y + j; if (wet(tx, ty)) return 'Va en tierra.'; var w = h.landWhy(tx, ty); if (w) return w; if (at(tx, ty)) return 'Ahí ya hay algo del puerto.'; if (h.lgBusy && h.lgBusy(tx, ty)) return 'Ahí hay un patio, una pista o un almacén.'; }
      return '';
    }
    // astillero: el lado de la compuerta (r) da al agua; adentro puede ser tierra o agua (el dique es de cemento)
    function asRect(cx, cy, r) { var w = r % 2 ? AW : AL, hh = r % 2 ? AL : AW; return { x: cx - Math.floor(w / 2), y: cy - Math.floor(hh / 2), w: w, h: hh, r: r }; }
    function gateTiles(q) { var o = []; for (var i = 0; i < (q.r % 2 ? q.w : q.h); i++) { if (q.r === 0) o.push([q.x + q.w, q.y + i]); else if (q.r === 2) o.push([q.x - 1, q.y + i]); else if (q.r === 1) o.push([q.x + i, q.y + q.h]); else o.push([q.x + i, q.y - 1]); } return o; }
    function asWhy(q) {
      if (S().as.length >= ASTI_MAX) return 'Llegaste al máximo de astilleros (' + ASTI_MAX + ').';
      var nw = 0, nl = 0; for (var j = 0; j < q.h; j++) for (var i = 0; i < q.w; i++) { var tx = q.x + i, ty = q.y + j; if (at(tx, ty)) return 'Choca con algo del puerto.'; if (wet(tx, ty)) { nw++; var w2 = h.waterWhy(tx, ty); if (w2) return w2; } else { nl++; var w = h.landWhy(tx, ty); if (w) return w; } }
      var gw = gateTiles(q).filter(function (t) { return wet(t[0], t[1]); }).length; if (gw < 3) return 'La compuerta (la punta con la flecha) tiene que dar al agua. GIRAR para cambiarla de lado.';
      if (!nl) return 'Una parte tiene que estar en la orilla.';
      return '';
    }
    function tap(t, x, y) {
      tool = t;
      if (t === 'muelle' || t === 'borde') { paintTile(x, y); h.save(); return; }
      if (t === 'pluma') { var gx = x - 1, gy = y - 1, w = plumaWhy(gx, gy); if (w) { h.toast(w); return; } if (!h.payable(C_PLUMA)) { h.toast('La grúa pluma cuesta ' + h.costTxt(C_PLUMA) + '.'); return; }
        h.pay(C_PLUMA); var g = { id: nid('g'), x: gx, y: gy, p: 0, ang: -Math.PI / 2, tr: 4, hk: 0 }; S().gr.push(g); sel = g; for (var j = 0; j < 3; j++) for (var i = 0; i < 3; i++) if (h.clearTile) h.clearTile(gx + i, gy + j); h.save();
        h.toast('Grúa pluma puesta: acerca el dron para que la arme. Alcanza ' + GR_R + ' casillas: pon a su alcance el muelle y los patios de containers.'); return; }
      if (t === 'astillero') { var r = pend && pend.t === 'as' ? pend.q.r : 0; pend = { t: 'as', q: asRect(x, y, r) }; pend.why = asWhy(pend.q); return; }
    }
    function asConfirm() { if (!pend || pend.t !== 'as') return; var q = pend.q; q.why = asWhy(q); if (q.why) { h.toast(q.why); return; } if (!h.payable(C_ASTI)) { h.toast('El astillero cuesta ' + h.costTxt(C_ASTI) + '.'); return; }
      h.pay(C_ASTI); var a = { id: nid('a'), x: q.x, y: q.y, r: q.r, p: 0, ph: 'obra', sp: 0, fl: 0, gt: 0 }; S().as.push(a); for (var j = 0; j < q.h; j++) for (var i = 0; i < q.w; i++) if (h.clearTile) h.clearTile(q.x + i, q.y + j); sel = a; pend = null; h.save();
      h.toast('Astillero en obra: acerca el dron. Cuando esté listo, toca CONSTRUIR BARCO.'); }
    function wantsPaint(t) { var u = t || tool; return u === 'muelle' || u === 'borde'; }

    // ---- barcos: camino por el agua ----
    function waterPath(x0, y0, x1, y1) {
      var sx = Math.floor(x0), sy = Math.floor(y0), gx = Math.floor(x1), gy = Math.floor(y1);
      var mnx = Math.min(sx, gx) - 70, mny = Math.min(sy, gy) - 70, W = Math.max(sx, gx) + 70 - mnx, H = Math.max(sy, gy) + 70 - mny; if (W * H > 260000) return null;
      var prev = new Int32Array(W * H).fill(-2), q = new Int32Array(W * H), qh = 0, qt = 0, si = (sy - mny) * W + (sx - mnx), gi = (gy - mny) * W + (gx - mnx), wc = new Int8Array(W * H);
      function ok(i) { if (wc[i]) return wc[i] > 0; var x = i % W + mnx, y = Math.floor(i / W) + mny, v = sea(x, y) && (sea(x + 1, y) || sea(x - 1, y)) && (sea(x, y + 1) || sea(x, y - 1)); wc[i] = v ? 1 : -1; return v; }
      prev[si] = -1; q[qt++] = si; var n = 0;
      while (qh < qt && n < 120000) { var c = q[qh++]; n++; if (c === gi) break; var cx = c % W, cy = (c / W) | 0;
        for (var d = 0; d < 4; d++) { var nx = cx + DIRV[d][0], ny = cy + DIRV[d][1]; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue; var ni = ny * W + nx; if (prev[ni] !== -2) continue; if (ni !== gi && !ok(ni)) continue; prev[ni] = c; q[qt++] = ni; } }
      if (prev[gi] === -2) return null;
      var out = [], k = gi; while (k >= 0) { out.push([k % W + mnx + 0.5, ((k / W) | 0) + mny + 0.5]); k = prev[k]; } out.reverse();
      // se salta puntos en línea recta para que el barco no zigzaguee
      var sm = [out[0]]; for (var i = 1; i < out.length - 1; i++) { var a = sm[sm.length - 1], b = out[i + 1]; if (!lineWet(a[0], a[1], b[0], b[1])) sm.push(out[i]); } sm.push(out[out.length - 1]); return sm;
    }
    function lineWet(x0, y0, x1, y1) { var L = Math.hypot(x1 - x0, y1 - y0), n = Math.ceil(L * 2); for (var i = 1; i < n; i++) { var x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n; if (!sea(Math.floor(x), Math.floor(y))) return false; } return true; }
    function grById(id) { var G = S().gr; for (var i = 0; i < G.length; i++) if (G[i].id === id) return G[i]; return null; }
    function angTo(a, b) { var d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; }
    function steer(o, ta, rate, dt) { var d = angTo(o.a, ta); o.a += Math.max(-rate * dt, Math.min(rate * dt, d)); return Math.abs(d) < 0.05; }
    function updShip(sh, dt) {
      if (sh.fu === undefined) sh.fu = SHIP_FUEL;
      if (sh.ph === 'navegar') {
        if (!sh.path || !sh.path.length) { sh.ph = 'espera'; return; }
        var p = sh.path[0], dx = p[0] - sh.x, dy = p[1] - sh.y, d = Math.hypot(dx, dy), sp = SHIP_SP * (sh.fu > 0 ? 1 : 0.35) * dt;
        steer(sh, Math.atan2(dy, dx), 1.4, dt); var al = Math.max(0.25, Math.cos(angTo(sh.a, Math.atan2(dy, dx))));
        if (d < 0.6) { sh.path.shift(); if (!sh.path.length) { sh.ph = 'atracar'; } return; }
        sh.x += Math.cos(sh.a) * sp * al; sh.y += Math.sin(sh.a) * sp * al; sh.wk = (sh.wk || 0) + dt; return;
      }
      if (sh.ph === 'atracar') { var g = grById(sh.at), dk = g && dockOf(g); if (!dk) { sh.ph = 'espera'; return; }
        var ex = dk.x - sh.x, ey = dk.y - sh.y, de = Math.hypot(ex, ey); if (de > 0.05) { var s2 = Math.min(de, 1.2 * dt); sh.x += ex / de * s2; sh.y += ey / de * s2; }
        var ta = Math.abs(angTo(sh.a, dk.a)) < Math.PI / 2 ? dk.a : dk.a + Math.PI; if (steer(sh, ta, 0.8, dt) && de < 0.1) { sh.ph = 'atracado'; sh.dock = g.id; sh.wt = 0; sh.done = false; } return; }
      if (sh.ph === 'atracado') {
        sh.wt += dt; var gg = grById(sh.dock); if (!gg) { sh.ph = 'espera'; return; }
        // carga gasolina en el puerto si hay una gasolinera cerca con lo suyo
        if (sh.fu < SHIP_FUEL && h.stations) { var gs = h.stations().filter(function (o) { return Math.hypot(o.x - (gg.x + 1), o.y - (gg.y + 1)) < 14; })[0]; if (gs) sh.fu += h.refuel(gs.g, Math.min(SHIP_FUEL - sh.fu, 2 * dt)); }
        if (sh.done && sh.wt > 3) depart(sh); return;
      }
      if (sh.ph === 'espera') { if (sh.A && sh.B && grById(sh.A) && grById(sh.B)) { sh.tw = (sh.tw || 0) + dt; if (sh.tw > 2) { sh.tw = 0; goTo(sh, sh.to === 'B' ? sh.B : sh.A); } } }
    }
    function goTo(sh, gid) { var g = grById(gid), dk = g && dockOf(g); if (!dk) { sh.why = 'El puerto no tiene un muelle armado al alcance de su grúa.'; sh.ph = 'espera'; return; }
      var pth = waterPath(sh.x, sh.y, dk.x, dk.y); if (!pth) { sh.why = 'No hay camino por el agua hasta ese puerto.'; sh.ph = 'espera'; return; }
      sh.why = ''; sh.path = pth; sh.at = gid; sh.ph = 'navegar'; sh.dock = null; sh.fu = Math.max(0, sh.fu - FUEL_TRIP); }
    function depart(sh) { if (!(sh.A && sh.B)) { sh.ph = 'espera'; return; } var next = sh.dock === sh.A ? sh.B : sh.A; sh.to = next === sh.B ? 'B' : 'A'; goTo(sh, next); }

    // ---- grúa pluma: un container por vez ----
    function updCrane(g, dt) {
      var c = cc(g), lg = LG(); if (!lg) return; var CT = lg.ct();
      // al cargar la partida, la grúa puede venir con un container colgando: lo deja en un lugar libre de sus patios
      if (g.hold && !g.job) { var hk2 = null; for (var hk in lg.zones()) { var zz = lg.zone2(hk); if ((zz !== 'k' && zz !== 'v') || CT[hk] || !lg.built(hk)) continue; var hp = P(hk); if (inReach(g, hp[0] + 0.5, hp[1] + 0.5)) { hk2 = hk; break; } } if (hk2) { g.job = { ct: g.hold, ph: 'llevar', tk: hk2 }; g.hold = null; } }
      if (!g.job) {
        var sh = S().sh.filter(function (s) { return s.ph === 'atracado' && s.dock === g.id; })[0]; if (!sh) { g.idle = (g.idle || 0) + dt; return; }
        // 1) bajar lo que trae (lo que no se cargó aquí) a un lugar libre del patio de recepción
        for (var i = 0; i < 4 && !g.job; i++) { var ctn = sh.sl[i]; if (!ctn || ctn.from === g.id) continue; var free = null, fd = 1e9; for (var k in lg.zones()) { if (lg.zone2(k) !== 'v' || CT[k] || !lg.built(k)) continue; var p = P(k); if (!inReach(g, p[0] + 0.5, p[1] + 0.5)) continue; var dd = Math.hypot(p[0] - c.x, p[1] - c.y); if (dd < fd) { fd = dd; free = k; } }
          if (free) g.job = { fs: sh.id, fi: i, tk: free, ph: 'ir' }; else { sh.why = 'No hay lugar libre en el patio de recepción al alcance de la grúa.'; } }
        // 2) subir los containers llenos del patio de envío
        if (!g.job) for (i = 0; i < 4 && !g.job; i++) { if (sh.sl[i]) continue; var full = null, fb = 1e9; for (var k2 in CT) { var q2 = CT[k2]; if (lg.zone2(k2) !== 'k' || q2.go || lg.ctN(q2) < lg.CT_CAP) continue; var p2 = P(k2); if (!inReach(g, p2[0] + 0.5, p2[1] + 0.5)) continue; var d2 = Math.hypot(p2[0] - c.x, p2[1] - c.y); if (d2 < fb) { fb = d2; full = k2; } }
          if (full) g.job = { fk: full, ts: sh.id, ti: i, ph: 'ir' }; }
        if (!g.job) sh.done = true; else sh.done = false;
        return;
      }
      var j = g.job, src = jobSrc(g, j), dst = jobDst(g, j); if (!src || !dst) { if (j.ct && j.fk) { var back = LG().ct()[j.fk]; if (back) back.go = false; } g.job = null; return; }
      var tgt = j.ph === 'ir' ? src : dst, ta = Math.atan2(tgt.y - c.y, tgt.x - c.x), tr = Math.max(2.2, Math.min(GR_R, Math.hypot(tgt.x - c.x, tgt.y - c.y)));
      var okA = Math.abs(angTo(g.ang, ta)) < 0.02; g.ang += Math.max(-0.9 * dt, Math.min(0.9 * dt, angTo(g.ang, ta)));
      var okR = Math.abs(g.tr - tr) < 0.05; g.tr += Math.max(-2.5 * dt, Math.min(2.5 * dt, tr - g.tr));
      if (okA && okR) { g.hk = Math.min(1, (g.hk || 0) + dt * 1.4); if (g.hk >= 1) { g.hk = 0;
        if (j.ph === 'ir') { // engancha
          if (j.fk) { var ck = CT[j.fk]; if (!ck) { g.job = null; return; } j.ct = ck; ck.go = true; delete CT[j.fk]; } else { var s1 = shById(j.fs); j.ct = s1.sl[j.fi]; s1.sl[j.fi] = null; }
          j.ph = 'llevar'; }
        else { // suelta
          j.ct.go = false; if (j.tk) { if (CT[j.tk]) { j.ph = 'ir'; return; } CT[j.tk] = j.ct; } else { var s2 = shById(j.ts); if (!s2 || s2.sl[j.ti]) { g.job = null; return; } j.ct.from = g.id; s2.sl[j.ti] = j.ct; }
          g.job = null; h.save(); } } }
    }
    function shById(id) { var L = S().sh; for (var i = 0; i < L.length; i++) if (L[i].id === id) return L[i]; return null; }
    function jobSrc(g, j) { if (j.ph === 'llevar') return { x: 0, y: 0 }; if (j.fk) { var p = P(j.fk); return { x: p[0] + 0.5, y: p[1] + 0.5 }; } var s = shById(j.fs); return s && s.ph === 'atracado' ? slotPos(s, j.fi) : null; }
    function jobDst(g, j) { if (j.tk) { var p = P(j.tk); return { x: p[0] + 0.5, y: p[1] + 0.5 }; } var s = shById(j.ts); return s && s.ph === 'atracado' ? slotPos(s, j.ti) : null; }

    // ---- astillero ----
    function updYard(a, dt) {
      var r = asTiles(a), pos = h.pos(), cx = r.x0 + r.w / 2, cy = r.y0 + r.h / 2, near = Math.hypot(cx - pos.x, cy - pos.y) < h.BUILD_RANGE + 5;
      if (a.ph === 'obra') { if (near) { a.p = Math.min(1, a.p + dt / 20); if (Math.random() < 0.25 && h.beam) h.beam(r.x0 + Math.random() * r.w, r.y0 + Math.random() * r.h); if (a.p >= 1) { a.ph = 'listo'; h.toast('Astillero listo: toca CONSTRUIR BARCO.'); h.save(); } } return; }
      if (a.ph === 'barco') { if (near) { a.sp = Math.min(1, a.sp + dt / SHIP_BUILD); if (Math.random() < 0.3 && h.beam) h.beam(cx + (Math.random() - 0.5) * 2, cy + (Math.random() - 0.5) * 6); if (a.sp >= 1) { a.ph = 'inundar'; h.toast('Barco armado: el dique se llena de agua.'); } } return; }
      if (a.ph === 'inundar') { a.fl = Math.min(1, a.fl + dt / 5); if (a.fl >= 1) a.ph = 'abrir'; return; }
      if (a.ph === 'abrir') { a.gt = Math.min(1, a.gt + dt / 2.5); if (a.gt >= 1) { launch(a); a.ph = 'cerrar'; } return; }
      if (a.ph === 'cerrar') { a.gt = Math.max(0, a.gt - dt / 2.5); if (a.gt <= 0) a.ph = 'vaciar'; return; }
      if (a.ph === 'vaciar') { a.fl = Math.max(0, a.fl - dt / 6); if (a.fl <= 0) { a.ph = 'listo'; a.sp = 0; h.save(); } return; }
    }
    function launch(a) { var r = asTiles(a), cx = r.x0 + r.w / 2, cy = r.y0 + r.h / 2, D = DIRV[a.r], ax = cx + D[0] * (a.r % 2 ? r.h / 2 + 4 : r.w / 2 + 4), ay = cy + D[1] * (a.r % 2 ? r.h / 2 + 4 : r.w / 2 + 4);
      var sh = { id: nid('s'), x: cx, y: cy, a: Math.atan2(D[1], D[0]), sl: [null, null, null, null], ph: 'navegar', path: [[ax, ay]], fu: SHIP_FUEL, A: null, B: null, to: 'A', from: a.id };
      S().sh.push(sh); sel = sh; h.toast('¡Barco al agua! Tócalo y elige sus dos puertos (las grúas pluma).'); h.save(); }

    // ---- cada cuadro ----
    function update(dt, AM, ctx) {
      time += dt; var o = S(), pos = h.pos(), R = h.BUILD_RANGE;
      bT += dt; if (bT > 0.1) { bT = 0; var n = 0; [o.mu, o.bd].forEach(function (M) { for (var k in M) { if (M[k] >= 1 || n >= 3) continue; var p = P(k); if (Math.hypot(p[0] + 0.5 - pos.x, p[1] + 0.5 - pos.y) > R) continue; M[k] = 1; n++; if (h.beam) h.beam(p[0] + 0.5, p[1] + 0.5); } }); }
      o.gr.forEach(function (g) { if (g.p < 1) { if (Math.hypot(g.x + 1.5 - pos.x, g.y + 1.5 - pos.y) < R + 2) { g.p = Math.min(1, g.p + dt / 14); if (Math.random() < 0.2 && h.beam) h.beam(g.x + Math.random() * 3, g.y + Math.random() * 3); if (g.p >= 1) { h.toast('Grúa pluma lista.'); h.save(); } } return; } updCrane(g, dt); });
      o.as.forEach(function (a) { updYard(a, dt); });
      o.sh.forEach(function (s) { updShip(s, dt); });
    }
    function inView(x, y, ctx, m) { return Math.abs(x - ctx.cam.x) < ctx.hw + (m || 2) && Math.abs(y - ctx.cam.y) < ctx.hh + (m || 2); }
    function draw(AM, ctx) {
      var o = S(), lo = h.low, hi = h.high, night = h.sun() < 0.35, lg = LG();
      // muelle: cemento con borde de franjas hacia el agua, bitas y defensas de goma
      for (var k in o.mu) { var p = P(k), x = p[0] + 0.5, y = p[1] + 0.5; if (!inView(x, y, ctx, 1)) continue; var b = o.mu[k] >= 1;
        quad(lo, x, y, 1.02, 1.02, 0, AM.muelleP, b ? 1 : 0.35, b ? 1 : 0.75, 1, b ? 1 : 0.5, b ? 0 : 4);
        if (!b) continue; for (var d = 0; d < 4; d++) { if (!wet(p[0] + DIRV[d][0], p[1] + DIRV[d][1])) continue; var ex = x + DIRV[d][0] * 0.42, ey = y + DIRV[d][1] * 0.42;
          quad(lo, ex, ey, d % 2 ? 1.0 : 0.16, d % 2 ? 0.16 : 1.0, 0, AM.czRaya || null, 1, 1, 1, 1, 0); quad(lo, x + DIRV[d][0] * 0.52, y + DIRV[d][1] * 0.52, d % 2 ? 0.34 : 0.1, d % 2 ? 0.1 : 0.34, 0, null, 0.08, 0.08, 0.09, 1, 3);
          quad(lo, x + DIRV[d][0] * 0.22, y + DIRV[d][1] * 0.22, 0.2, 0.2, 0, AM.bita || null, 0.25, 0.27, 0.3, 1, AM.bita ? 0 : 7); } }
      drawBorders(AM, ctx, o);
      // astilleros
      o.as.forEach(function (a) { var r = asTiles(a); if (!inView(r.x0 + r.w / 2, r.y0 + r.h / 2, ctx, 8)) return; drawYard(AM, a, r, a.p < 1 ? 4 : 0); });
      if (pend && pend.t === 'as') { var q = pend.q; drawYard(AM, { r: q.r, p: 0, fl: 0, gt: 0, ph: 'pend' }, { x0: q.x, y0: q.y, w: q.w, h: q.h }, 4); h.outline({ x0: q.x, y0: q.y, w: q.w, h: q.h }, pend.why ? [1, 0.35, 0.3] : [0.35, 0.75, 1]); }
      // barcos
      o.sh.forEach(function (s) { if (!inView(s.x, s.y, ctx, 6)) return; drawShip(AM, s, 1); if (sel === s) h.outline({ x0: s.x - 4, y0: s.y - 4, w: 8, h: 8 }); });
      // grúas: base abajo; la pluma va arriba de todo (capa alta)
      o.gr.forEach(function (g) { var c = cc(g); if (!inView(c.x, c.y, ctx, GR_R + 2)) return; drawCrane(AM, g, c); if (sel === g) { h.outline({ x0: g.x, y0: g.y, w: 3, h: 3 }); quad(lo, c.x, c.y, GR_R * 2, GR_R * 2, 0, null, 0.35, 0.75, 1, 0.5, 5); var dk = dockOf(g); if (dk) quad(lo, dk.x, dk.y, 1.2, 1.2, 0, null, 0.4, 1, 0.5, 0.8, 5); } });
      if (tool === 'pluma' && pend && pend.t === 'gr') {}
    }
    // borde decorativo: el mismo cemento del muelle, pero en el agua baja y sin bitas ni franjas (no es para atracar)
    function drawBorders(AM, ctx, o) {
      var lo = h.low, M = o.bd;
      for (var k in M) { var p = P(k), x = p[0] + 0.5, y = p[1] + 0.5; if (!inView(x, y, ctx, 1)) continue; var b = M[k] >= 1;
        if (b) quad(lo, x, y, 1.3, 1.3, 0, null, 0.9, 0.96, 1, 0.14 + 0.05 * Math.sin(time * 1.5 + p[0] * 0.7 + p[1]), 7);
        if (b) quad(lo, x + 0.08, y + 0.1, 1.02, 1.02, 0, AM.sombra, 0, 0, 0, 0.3, 0);
        quad(lo, x, y, 1.02, 1.02, 0, AM.muelleP, b ? 1 : 0.35, b ? 1 : 0.75, 1, b ? 1 : 0.5, b ? 0 : 4);
        if (!b) continue;
        // canto del cemento hacia el agua: una línea clara arriba y una sombra abajo
        for (var d = 0; d < 4; d++) { var nx = p[0] + DIRV[d][0], ny = p[1] + DIRV[d][1]; if (!wet(nx, ny) || M[K(nx, ny)] !== undefined) continue; var ex = x + DIRV[d][0] * 0.47, ey = y + DIRV[d][1] * 0.47;
          var fo = 0.28 + 0.1 * Math.sin(time * 2 + p[0] * 1.3 + p[1] * 0.9 + d); quad(lo, x + DIRV[d][0] * 0.62, y + DIRV[d][1] * 0.62, d % 2 ? 1.15 : 0.4, d % 2 ? 0.4 : 1.15, 0, null, 0.92, 0.97, 1, fo, 7);
          quad(lo, ex, ey, d % 2 ? 1.02 : 0.07, d % 2 ? 0.07 : 1.02, 0, null, d === 3 || d === 2 ? 0.86 : 0.35, d === 3 || d === 2 ? 0.85 : 0.35, d === 3 || d === 2 ? 0.8 : 0.36, 0.9, 3); } }
    }
    function drawYard(AM, a, r, k) {
      var lo = h.low, gh = k === 4, al = gh ? 0.5 : 1, tc = gh ? [0.35, 0.75, 1] : [1, 1, 1], cx = r.x0 + r.w / 2, cy = r.y0 + r.h / 2, built = !gh && a.p >= 1;
      // piso del dique (cemento escobillado) y muros gruesos; la compuerta de acero da al agua
      for (var j = 0; j < r.h; j++) for (var i = 0; i < r.w; i++) quad(lo, r.x0 + i + 0.5, r.y0 + j + 0.5, 1.02, 1.02, 0, AM.pisoC, tc[0] * 0.82, tc[1] * 0.82, tc[2] * 0.84, al, k);
      var T = 0.42, D = DIRV[a.r];
      // agua del dique: sube de a poco
      if (built && a.fl > 0.01) { var wa = 0.25 + 0.6 * a.fl; quad(lo, cx, cy, r.w - T * 2, r.h - T * 2, 0, null, 0.16, 0.36, 0.5, wa, 3); for (var wv = 0; wv < 6; wv++) { var ph = (time * 0.3 + wv / 6) % 1; quad(lo, r.x0 + T + (wv * 0.37 % 1) * (r.w - T * 2), r.y0 + T + ph * (r.h - T * 2), 0.8, 0.06, 0, null, 0.7, 0.85, 0.95, 0.25 * a.fl * (1 - Math.abs(ph - 0.5) * 2), 3); } }
      // barco armándose adentro
      if (built && (a.ph === 'barco' || a.ph === 'inundar' || a.ph === 'abrir')) drawShip(AM, { x: cx, y: cy, a: Math.atan2(D[1], D[0]), sl: [null, null, null, null], wk: 0, fu: 1, ph: 'obra' }, a.ph === 'barco' ? 0.35 + 0.65 * a.sp : 1, a.ph === 'barco' ? a.sp : 1);
      // muros
      var walls = [[cx, r.y0 + T / 2, r.w, T, 3], [cx, r.y0 + r.h - T / 2, r.w, T, 1], [r.x0 + T / 2, cy, T, r.h, 2], [r.x0 + r.w - T / 2, cy, T, r.h, 0]];
      walls.forEach(function (wl) { if (wl[4] === a.r) return; quad(lo, wl[0] + 0.06, wl[1] + 0.08, wl[2], wl[3], 0, AM.sombra, 0, 0, 0, 0.25 * al, 0); quad(lo, wl[0], wl[1], wl[2], wl[3], 0, AM.diqueMuro || AM.pisoC, tc[0], tc[1], tc[2], al, k); });
      // compuerta: dos hojas de acero que se abren hacia los costados
      var gw = walls.filter(function (wl) { return wl[4] === a.r; })[0], op = a.gt || 0, along = a.r % 2 ? 'x' : 'y', len = a.r % 2 ? r.w : r.h, half = len / 2 * (1 - op * 0.92);
      [-1, 1].forEach(function (sd) { var off = sd * (len / 2 - half / 2), gx2 = gw[0] + (along === 'x' ? off : 0), gy2 = gw[1] + (along === 'y' ? off : 0); quad(lo, gx2, gy2, along === 'x' ? half : T + 0.08, along === 'x' ? T + 0.08 : half, 0, AM.diqueComp || null, tc[0] * 0.55, tc[1] * 0.58, tc[2] * 0.62, al, AM.diqueComp ? k : 3);
        if (!gh) quad(lo, gx2, gy2, along === 'x' ? half * 0.95 : 0.08, along === 'x' ? 0.08 : half * 0.95, 0, null, 0.95, 0.75, 0.15, al, 3); });
      // flecha: hacia dónde sale el barco
      if (gh || a.ph === 'listo') quad(lo, cx + D[0] * (a.r % 2 ? 0 : r.w / 2 - 1.2), cy + D[1] * (a.r % 2 ? r.h / 2 - 1.2 : 0), 0.9, 0.9, a.r * Math.PI / 2, AM.flechaP, 1, 0.8, 0.2, 0.9 * al, 0);
      if (!built && !gh && a.p < 1) h.outline({ x0: r.x0, y0: r.y0, w: r.w, h: r.h }, [0.4, 1, 0.5]);
      if (sel === a) h.outline({ x0: r.x0 - 0.05, y0: r.y0 - 0.05, w: r.w + 0.1, h: r.h + 0.1 });
    }
    // barco de 3 x 8: proa, dos tramos de carga y popa con el puente; containers encima; estela al andar
    function drawShip(AM, s, al, prog) {
      var lo = h.low, ca = Math.cos(s.a), sa = Math.sin(s.a), pr = prog === undefined ? 1 : prog;
      function W(u, v) { return [s.x + ca * u - sa * v, s.y + sa * u + ca * v]; }
      if (s.ph === 'navegar') { for (var i = 0; i < 5; i++) { var t = (time * 1.2 + i / 5) % 1, pw = W(-4.2 - t * 3.5, 0); quad(lo, pw[0], pw[1], 1.2 + t * 2.2, 0.6 + t * 1.6, s.a, null, 0.85, 0.93, 1, 0.3 * (1 - t), 7); } }
      var sh = W(0.15, 0.25); quad(lo, sh[0], sh[1], 8.1, 3.1, s.a, AM.sombra, 0, 0, 0, 0.35 * al, 0);
      var parts = [[-3, 2, 'barcoPopa'], [-1, 2, 'barcoCarga'], [1, 2, 'barcoCarga'], [3, 2, 'barcoProa']];
      parts.forEach(function (pt, i) { if (pr < 1 && i / 4 > pr) return; var c = W(pt[0], 0); quad(lo, c[0], c[1], pt[1] + 0.02, 3, s.a, AM[pt[2]] || null, 1, 1, 1, al, AM[pt[2]] ? 0 : 3); });
      var L = LG(); if (L && s.sl) s.sl.forEach(function (ct, i) { if (!ct) return; var p = slotPos(s, i); L.drawCont(lo, AM, ct, p[0] === undefined ? p.x : p.x, p.y, 2.0, s.a); });
      if (h.sun() < 0.35) { var lt = W(-3.2, 0); quad(h.high, lt[0], lt[1], 1.2, 1.2, 0, AM.brillo, 1, 0.9, 0.7, 0.3, 1); }
    }
    function drawCrane(AM, g, c) {
      var lo = h.low, hi = h.high, built = g.p >= 1, al = built ? 1 : 0.35 + 0.65 * g.p, k = built ? 0 : 0;
      quad(lo, c.x + 0.15, c.y + 0.2, 3.1, 3.1, 0, AM.sombra, 0, 0, 0, 0.35, 0);
      quad(lo, c.x, c.y, 3.02, 3.02, 0, AM.plumaBase, 1, 1, 1, al, k);
      if (!built) { quad(lo, c.x, c.y - 1.7, 2.4 * g.p, 0.12, 0, null, 0.4, 1, 0.5, 0.9, 3); return; }
      // la pluma (brazo largo amarillo) y la contrapluma con los bloques de cemento; sombra larga sobre el suelo
      var ca = Math.cos(g.ang), sa = Math.sin(g.ang), Lj = GR_R + 0.6, Lc = 3.6;
      quad(lo, c.x + ca * (Lj / 2 - Lc / 2) + 0.9, c.y + sa * (Lj / 2 - Lc / 2) + 1.2, Lj + Lc, 0.5, g.ang, AM.sombra, 0, 0, 0, 0.22, 0);
      for (var i = 0; i < Math.ceil(Lj); i++) { var u = i + 0.5; quad(hi, c.x + ca * u, c.y + sa * u, 1.02, 0.56, g.ang, i === Math.ceil(Lj) - 1 ? AM.plumaPunta : AM.plumaBrazo, 1, 1, 1, 1, 0); }
      for (i = 0; i < 3; i++) { var u2 = -(i + 0.5); quad(hi, c.x + ca * u2, c.y + sa * u2, 1.02, 0.7, g.ang, i === 2 ? AM.plumaContra : AM.plumaBrazo, 1, 1, 1, 1, 0); }
      quad(hi, c.x, c.y, 1.1, 1.1, g.ang, AM.plumaCab, 1, 1, 1, 1, 0);
      // carro y gancho (con el container si lo lleva)
      var tx = c.x + ca * g.tr, ty = c.y + sa * g.tr; quad(hi, tx, ty, 0.55, 0.62, g.ang, null, 0.15, 0.15, 0.17, 1, 3);
      var j = g.job; if (j && j.ct && j.ph === 'llevar') { var L = LG(); if (L) { var ctAng = j.tk ? 0 : (shById(j.ts) || { a: 0 }).a; L.drawCont(hi, AM, Object.assign({}, j.ct, { go: false }), tx, ty, j.tk ? 1.05 : 2.0, ctAng); } }
      var hl = g.hk || 0; seg(hi, tx, ty, tx + 0.001, ty + 0.001 + hl * 0.01, 0.05, null, 0.1, 0.1, 0.1, 0.8, 2);
      quad(hi, tx, ty, 0.22, 0.22, 0, null, 0.95, 0.75, 0.15, 1, 3);
      if (h.sun() < 0.35) { var tp = [c.x + ca * Lj, c.y + sa * Lj]; quad(hi, tp[0], tp[1], 0.5, 0.5, 0, AM.brillo, 1, 0.2, 0.15, 0.4 + 0.4 * (Math.sin(time * 4) > 0 ? 1 : 0), 1); }
    }
    function drawTop() {}

    // ---- tarjetas ----
    function card(t) {
      var o = S();
      if (t === 'muelle') return { t: 'MUELLE' + (erase ? ' · BORRANDO' : ''), l: ['Cada casilla: ' + h.costTxt(C_MUELLE) + '. Va en la orilla, pegada al agua: ahí atracan los barcos.', 'La grúa pluma tiene que alcanzarlo. Mantén apretado y arrastra para pintar varias.'], b: [[erase ? 'PONER MUELLE' : 'BORRAR MUELLE', function () { erase = !erase; }], ['LISTO', function () { h.setTool(null); }]] };
      if (t === 'borde') return { t: 'BORDE' + (erase ? ' · BORRANDO' : ''), l: ['Cada casilla: ' + h.costTxt(C_BDD) + '. El mismo cemento del muelle, pero va sobre el agua baja (a ' + SHALLOW + ' casillas de tu orilla o menos).', 'Es de adorno: ahí no atracan barcos, y los barcos no pasan por encima. Mantén apretado y arrastra para pintar varias.'], b: [[erase ? 'PONER BORDE' : 'BORRAR BORDE', function () { erase = !erase; }], ['LISTO', function () { h.setTool(null); }]] };
      if (t === 'pluma') return { t: 'GRÚA PLUMA · ' + o.gr.length + '/' + PLUMA_MAX, l: ['Cuesta ' + h.costTxt(C_PLUMA) + '. Es de 3 x 3 y su brazo alcanza ' + GR_R + ' casillas.', 'Ponla entre el muelle y los patios de containers: sube al barco los containers llenos del patio de envío y deja en el de recepción los que llegan.'], b: [['LISTO', function () { h.setTool(null); }]] };
      if (t === 'astillero') { if (pend && pend.t === 'as') return { t: 'ASTILLERO · ' + AW + ' x ' + AL, l: [pend.why || 'Lugar válido. Cuesta ' + h.costTxt(C_ASTI) + '.', 'La punta con la flecha es la compuerta: tiene que dar al agua.'], b: [['GIRAR', function () { pend.q = asRect(pend.q.x + Math.floor(pend.q.w / 2), pend.q.y + Math.floor(pend.q.h / 2), (pend.q.r + 1) % 4); pend.why = asWhy(pend.q); }], ['CONFIRMAR', asConfirm, !!pend.why], ['CANCELAR', function () { pend = null; }]] };
        return { t: 'ASTILLERO · ' + o.as.length + '/' + ASTI_MAX, l: ['Cuesta ' + h.costTxt(C_ASTI) + '. Un dique de cemento de ' + AW + ' x ' + AL + ' en la orilla: adentro se arma el barco, después se llena de agua y se abre la compuerta.', 'Toca donde lo quieres; GIRAR cambia hacia dónde mira la compuerta.'], b: [['LISTO', function () { h.setTool(null); }]] }; }
      if (sel && o.gr.indexOf(sel) >= 0) { var g = sel, dk = dockOf(g), lg = LG(), CT = lg ? lg.ct() : {}, nf = 0, nv = 0; for (var k in CT) { var p = P(k); if (!inReach(g, p[0] + 0.5, p[1] + 0.5)) continue; if (lg.zone2(k) === 'k' && lg.ctN(CT[k]) >= lg.CT_CAP) nf++; } for (var k2 in lg.zones()) { if (lg.zone2(k2) !== 'v' || CT[k2]) continue; var p2 = P(k2); if (inReach(g, p2[0] + 0.5, p2[1] + 0.5)) nv++; }
        var l = [g.p < 1 ? 'En obra ' + Math.round(g.p * 100) + '%: acerca el dron.' : dk ? 'Muelle al alcance: sí (círculo verde = donde atraca el barco).' : 'No alcanza ningún muelle armado: pon muelle en la orilla, a menos de ' + (GR_R - 1) + ' casillas.', 'Al alcance: ' + nf + ' container(s) llenos para enviar · ' + nv + ' lugar(es) libres para recibir.', g.job ? 'Moviendo un container.' : 'Esperando un barco.'];
        if (pickA) l.unshift(pickA.n === 1 ? 'Ahora toca la otra grúa pluma (el puerto B).' : 'Toca la grúa del puerto A.');
        return { t: 'GRÚA PLUMA', l: l, b: [['QUITAR', function () { var i = o.gr.indexOf(g); if (i < 0) return; if (g.job && g.job.ct && g.job.fk) LG().ct()[g.job.fk] = g.job.ct; o.gr.splice(i, 1); h.refund(C_PLUMA); sel = null; h.save(); }, false, 'danger'], ['CERRAR', function () { sel = null; }]] }; }
      if (sel && o.as.indexOf(sel) >= 0) { var a = sel, lb = { obra: 'En obra ' + Math.round(a.p * 100) + '%: acerca el dron.', listo: 'Listo. CONSTRUIR BARCO cuesta ' + h.costTxt(C_BARCO) + '.', barco: 'Armando el barco: ' + Math.round(a.sp * 100) + '% (acerca el dron).', inundar: 'Llenando el dique de agua…', abrir: 'Abriendo la compuerta…', cerrar: 'Cerrando la compuerta…', vaciar: 'Vaciando el dique…' };
        return { t: 'ASTILLERO', l: [lb[a.ph] || '', 'Barcos: ' + o.sh.length + '/' + SHIP_MAX + '.'], b: [['CONSTRUIR BARCO', function () { if (a.ph !== 'listo') return; if (o.sh.length >= SHIP_MAX) { h.toast('Ya tienes ' + SHIP_MAX + ' barcos.'); return; } if (!h.payable(C_BARCO)) { h.toast('El barco cuesta ' + h.costTxt(C_BARCO) + '.'); return; } h.pay(C_BARCO); a.ph = 'barco'; a.sp = 0; h.save(); }, a.ph !== 'listo', 'prim'], ['QUITAR', function () { var i = o.as.indexOf(a); if (i < 0) return; if (a.ph !== 'listo' && a.ph !== 'obra') { h.toast('Espera que termine.'); return; } o.as.splice(i, 1); h.refund(C_ASTI); sel = null; h.save(); }, false, 'danger'], ['CERRAR', function () { sel = null; }]] }; }
      if (sel && o.sh.indexOf(sel) >= 0) { var s = sel, ga = grById(s.A), gb = grById(s.B), nc = s.sl.filter(Boolean).length, phn = { navegar: 'Navegando.', atracar: 'Atracando.', atracado: 'En el puerto: la grúa sube y baja containers.', espera: 'Esperando.' };
        return { t: 'BARCO CARGUERO', l: [(phn[s.ph] || '') + (s.why ? ' ' + s.why : ''), 'Lleva ' + nc + ' de 4 containers. Gasolina: ' + Math.round(100 * (s.fu || 0) / SHIP_FUEL) + '% (carga en un puerto con gasolinera cerca).', ga && gb ? 'Va y viene entre sus dos puertos.' : 'Elige sus dos puertos: toca ELEGIR PUERTOS y después las dos grúas pluma.'],
          b: [['ELEGIR PUERTOS', function () { pickA = { s: s, n: 0 }; h.toast('Toca la grúa pluma del puerto A.'); }, false, 'prim'], ['QUITAR', function () { var i = o.sh.indexOf(s); if (i < 0) return; s.sl.forEach(function (ct) { if (ct) for (var it in ct.it) st().inv[it] = (st().inv[it] || 0) + ct.it[it]; }); o.sh.splice(i, 1); h.refund(C_BARCO); sel = null; h.save(); }, false, 'danger'], ['CERRAR', function () { sel = null; }]] }; }
      return null;
    }
    function selectAt(x, y) {
      var tx = Math.floor(x), ty = Math.floor(y), g = grAt(tx, ty);
      if (pickA && g && g.p >= 1) { var s = pickA.s; if (pickA.n === 0) { s.A = g.id; pickA.n = 1; h.toast('Ahora toca la grúa del puerto B.'); sel = s; return true; } if (g.id === s.A) { h.toast('Elige otra grúa para el puerto B.'); return true; } s.B = g.id; pickA = null; sel = s; s.to = 'A'; s.ph = 'espera'; s.tw = 2; h.toast('Listo: el barco va al puerto A, carga y sigue al B.'); h.save(); return true; }
      var sh = shipNear(x, y, 2.2); if (sh) { sel = sh; return true; }
      if (g) { sel = g; return true; } var a = asAt(tx, ty); if (a) { sel = a; return true; }
      sel = null; return false;
    }
    function delAt(x, y) { var g = grAt(x, y); if (g) return { k: 'po', key: 'g' + g.id, x: g.x + 1.5, y: g.y + 1.5, r: g, t: 'gr' }; var a = asAt(x, y); if (a) { var r = asTiles(a); return { k: 'po', key: 'a' + a.id, x: r.x0 + r.w / 2, y: r.y0 + r.h / 2, r: a, t: 'as' }; } if (muAt(x, y) >= 0) return { k: 'po', key: 'm' + x + ',' + y, x: x + 0.5, y: y + 0.5, tx: x, ty: y, t: 'mu' }; if (bdAt(x, y)) return { k: 'po', key: 'b' + x + ',' + y, x: x + 0.5, y: y + 0.5, tx: x, ty: y, t: 'bd' }; return null; }
    function delDone(d) { var o = S(), i;
      if (d.t === 'gr') { i = o.gr.indexOf(d.r); if (i < 0) return ''; if (d.r.job && d.r.job.ct && d.r.job.fk) LG().ct()[d.r.job.fk] = d.r.job.ct; o.gr.splice(i, 1); h.refund(C_PLUMA); if (sel === d.r) sel = null; return 'la grúa pluma'; }
      if (d.t === 'as') { i = o.as.indexOf(d.r); if (i < 0 || (d.r.ph !== 'listo' && d.r.ph !== 'obra')) return ''; o.as.splice(i, 1); h.refund(C_ASTI); if (sel === d.r) sel = null; return 'el astillero'; }
      if (d.t === 'mu') { var k = K(d.tx, d.ty); if (o.mu[k] === undefined) return ''; delete o.mu[k]; h.refund(C_MUELLE); return 'el muelle'; }
      if (d.t === 'bd') { var k3 = K(d.tx, d.ty); if (o.bd[k3] === undefined) return ''; delete o.bd[k3]; h.refund(C_BDD); return 'el borde'; } return ''; }
    function covered() { var o = S(), out = Object.keys(o.mu).map(P); o.gr.forEach(function (g) { for (var k = 0; k < 9; k++) out.push([g.x + k % 3, g.y + ((k / 3) | 0)]); }); o.as.forEach(function (a) { var r = asTiles(a); for (var j = 0; j < r.h; j++) for (var i = 0; i < r.w; i++) out.push([r.x0 + i, r.y0 + j]); }); return out; }
    function clear() { pend = null; erase = false; tool = null; paintOn = false; lastPaint = null; }

    // ---- guardar ----
    function ctSer(ct) { return ct ? { it: ct.it, c: ct.c, from: ct.from || '' } : null; }
    function tilesSer(M) { return Object.keys(M).map(function (k) { return k + (M[k] >= 1 ? '' : '~'); }).join(';'); }
    function serialize() { var o = S(); return { mu: tilesSer(o.mu), bd: tilesSer(o.bd), gr: o.gr.map(function (g) { var hold = g.hold || (g.job && g.job.ct && g.job.ph === 'llevar' ? g.job.ct : null); return { id: g.id, x: g.x, y: g.y, p: +(+g.p).toFixed(2), ang: +(+g.ang).toFixed(2), hold: ctSer(hold) }; }),
      as: o.as.map(function (a) { return { id: a.id, x: a.x, y: a.y, r: a.r, p: +(+a.p).toFixed(2), ph: a.ph === 'barco' ? 'barco' : a.p >= 1 ? 'listo' : 'obra', sp: +(+a.sp || 0).toFixed(2) }; }),
      sh: o.sh.map(function (s) { return { id: s.id, x: +s.x.toFixed(2), y: +s.y.toFixed(2), a: +s.a.toFixed(2), sl: s.sl.map(ctSer), A: s.A || '', B: s.B || '', to: s.to, fu: +(+s.fu || 0).toFixed(1) }; }) }; }
    function parse(o, names) {
      var r = { mu: {}, bd: {}, gr: [], as: [], sh: [] }; if (!o || typeof o !== 'object') return r;
      function ctP(c) { if (!c || typeof c !== 'object') return null; var n = { it: {}, c: Math.max(0, Math.min(5, c.c | 0)), from: String(c.from || '').slice(0, 12) }, tot = 0; for (var k in (c.it || {})) if (names[k] && tot < 40) { var v = Math.max(0, Math.min(40 - tot, c.it[k] | 0)); if (v) { n.it[k] = v; tot += v; } } return tot ? n : null; }
      ['mu', 'bd'].forEach(function (f) { String(o[f] || '').split(';').slice(0, 2000).forEach(function (s) { var m = /^(-?\d+),(-?\d+)(~?)$/.exec(s); if (m) r[f][m[1] + ',' + m[2]] = m[3] ? 0 : 1; }); });
      (Array.isArray(o.gr) ? o.gr : []).slice(0, PLUMA_MAX).forEach(function (g) { if (g && typeof g.x === 'number') r.gr.push({ id: String(g.id || nid('g')).slice(0, 12), x: g.x | 0, y: g.y | 0, p: Math.min(1, Math.max(0, +g.p || 0)), ang: +g.ang || 0, tr: 4, hk: 0, hold: ctP(g.hold) }); });
      (Array.isArray(o.as) ? o.as : []).slice(0, ASTI_MAX).forEach(function (a) { if (a && typeof a.x === 'number') r.as.push({ id: String(a.id || nid('a')).slice(0, 12), x: a.x | 0, y: a.y | 0, r: (a.r | 0) & 3, p: Math.min(1, Math.max(0, +a.p || 0)), ph: a.ph === 'barco' ? 'barco' : (+a.p >= 1 ? 'listo' : 'obra'), sp: Math.min(1, Math.max(0, +a.sp || 0)), fl: 0, gt: 0 }); });
      (Array.isArray(o.sh) ? o.sh : []).slice(0, SHIP_MAX).forEach(function (s) { if (!s || typeof s.x !== 'number') return; var sl = (Array.isArray(s.sl) ? s.sl : []).slice(0, 4).map(ctP); while (sl.length < 4) sl.push(null); r.sh.push({ id: String(s.id || nid('s')).slice(0, 12), x: +s.x, y: +s.y, a: +s.a || 0, sl: sl, A: s.A || null, B: s.B || null, to: s.to === 'B' ? 'B' : 'A', fu: Math.max(0, Math.min(SHIP_FUEL, +s.fu || 0)), ph: 'espera', tw: 0 }); });
      return r;
    }
    var api = { tap: tap, paint: paint, wantsPaint: wantsPaint, card: card, selectAt: selectAt, selected: function () { return sel; }, clearSel: function () { sel = null; pickA = null; }, update: update, draw: draw, drawTop: drawTop, at: at, delAt: delAt, delDone: delDone, covered: covered, clear: clear, serialize: serialize, parse: parse, picking: function () { return !!pickA; } };
    return api;
  }
  root.ExorPort = { create: create };
})(typeof window !== 'undefined' ? window : globalThis);
;(function (r) { (r.__EXV = r.__EXV || {})['port.js'] = '0.7.10'; /*EXV*/ })(typeof window !== 'undefined' ? window : globalThis);
