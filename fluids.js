// Exoryss · líquidos: bombas de agua en la orilla, tubos de vidrio y la toma de agua de las grúas.
// Por ahora solo agua; cada red guarda el líquido que lleva (lq) para sumar petróleo o lava después.
// Una red = tubos conectados + las bombas y tomas de grúa que tocan. La bomba básica da 0,5 L/s y cada grúa
// trabajando usa 1 L/s: con agua de sobra la grúa se mueve y baja el gancho un 50% más rápido (menos agua, menos ayuda).
// Si una red tiene más agua de la que se usa, sale por las puntas abiertas de los tubos y se hace un charco.
// Vive en st.fl = { p: { 'x,y': 0 plano / 1 armado }, pu: [{ x, y, r, p }] }.
(function (root) {
  'use strict';
  var DIRV = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  var C_TUBO = { vidrio: 1, hierro: 1 }, C_TUBOE = { vidrio: 2, hierro: 2 }, SPAN = 5, C_BOMBA = { cobre: 8, mortero: 10, hierro: 6 };
  var PUMP_LS = 0.5, CRANE_LS = 1, BOOST = 0.5;
  function K(x, y) { return x + ',' + y; }
  function P(k) { var i = k.indexOf(','); return [+k.slice(0, i), +k.slice(i + 1)]; }

  function create(h) {
    var st = function () { return h.st(); }, quad = h.quad, seg = h.seg, time = 0;
    var tool = null, ePend = null, lastPaint = null, bT = 0, nT = 0, nets = [], boostOf = {}, flowOf = {}, spills = {}, drops = [], sel = null, pumpGhost = null;
    function F() { var s = st(); if (!s.fl) s.fl = { p: {}, pu: [], e: {} }; if (!s.fl.e) s.fl.e = {}; return s.fl; }
    function eAt(x, y) { return F().e[K(x, y)] || null; }
    function stepTo(x, y, d) { var e = eAt(x, y); if (e && e.d === d) return [x + DIRV[d][0] * e.n, y + DIRV[d][1] * e.n]; return [x + DIRV[d][0], y + DIRV[d][1]]; }
    function pipe(x, y) { var v = F().p[K(x, y)]; return v === undefined ? -1 : v; }
    function pumpAt(x, y) { var U = F().pu; for (var i = 0; i < U.length; i++) { var u = U[i]; if (x >= u.x && y >= u.y && x < u.x + 2 && y < u.y + 2) return u; } return null; }
    function at(x, y) { return pipe(x, y) >= 0 || pumpAt(x, y) ? true : null; }
    function pumpTiles(u) { return [[u.x, u.y], [u.x + 1, u.y], [u.x, u.y + 1], [u.x + 1, u.y + 1]]; }
    // la bomba mira al agua (r = lado del agua); el agua lo decide al ponerla
    function waterDir(x0, y0) { var sx = 0, sy = 0, n = 0; for (var j = 0; j < 2; j++) for (var i = 0; i < 2; i++) if (h.wet(x0 + i, y0 + j)) { sx += i - 0.5; sy += j - 0.5; n++; } if (!n || n === 4) return -1; return Math.abs(sx) >= Math.abs(sy) ? (sx > 0 ? 0 : 2) : (sy > 0 ? 1 : 3); }
    function pumpWhy(x0, y0) {
      var nW = 0; for (var j = 0; j < 2; j++) for (var i = 0; i < 2; i++) { var x = x0 + i, y = y0 + j; if (pumpAt(x, y)) return 'Choca con otra bomba.'; if (pipe(x, y) >= 0) return 'Hay un tubo ahí.'; if (h.wet(x, y)) { nW++; var ww = h.waterWhy(x, y); if (ww) return ww; } else { var w = h.landWhy(x, y); if (w) return w; } }
      if (!nW) return 'La bomba va en la orilla: una parte sobre el agua del río o del mar.'; if (nW === 4) return 'La bomba va en la orilla: una parte tiene que quedar en tierra.';
      if (waterDir(x0, y0) < 0) return 'Ponla justo en la orilla.'; return '';
    }
    // ---- herramientas ----
    function placePipe(x, y) {
      var f = F(), k = K(x, y); if (pipe(x, y) >= 0) return; if (pumpAt(x, y)) return;
      if (h.wet(x, y)) { h.toast('Los tubos van en tierra. Para sacar agua del río pon una bomba en la orilla.'); return; }
      var w = h.landWhy(x, y); if (w) { h.toast(w); return; }
      if (!h.payable(C_TUBO)) { h.toast('Cada tubo cuesta ' + h.costTxt(C_TUBO) + '. El vidrio sale del horno con 2 arena.'); return; }
      h.pay(C_TUBO); f.p[k] = 0;
    }
    function tap(t, x, y) {
      tool = t;
      if (t === 'tubo') { placePipe(x, y); h.save(); return; }
      if (t === 'tuboE') {
        var w0 = pipe(x, y) >= 0 || pumpAt(x, y) ? 'Ahí ya hay un tubo o una bomba.' : h.wet(x, y) ? 'Las patas del tubo elevado van en tierra.' : h.landWhy(x, y);
        if (!ePend) { if (w0) { h.toast(w0); return; } ePend = [x, y]; return; }
        if (ePend[0] === x && ePend[1] === y) { ePend = null; return; }
        var dx = x - ePend[0], dy = y - ePend[1], n = Math.abs(dx) + Math.abs(dy);
        if (dx && dy) { h.toast('La otra punta va en la misma fila o columna.'); return; }
        if (n < 2 || n > SPAN) { h.toast('Entre las dos puntas caben de 1 a ' + (SPAN - 1) + ' casillas.'); return; }
        if (w0) { h.toast(w0); return; }
        var c2 = { vidrio: C_TUBOE.vidrio * 2, hierro: C_TUBOE.hierro * 2 }; if (!h.payable(c2)) { h.toast('El tubo elevado cuesta ' + h.costTxt(c2) + ' (las dos puntas).'); return; }
        h.pay(c2); var d = dx > 0 ? 0 : dx < 0 ? 2 : dy > 0 ? 1 : 3, f = F();
        f.p[K(ePend[0], ePend[1])] = 0; f.p[K(x, y)] = 0; f.e[K(ePend[0], ePend[1])] = { d: d, n: n }; f.e[K(x, y)] = { d: (d + 2) % 4, n: n }; ePend = null; nT = 0; h.save();
        h.toast('Tubo elevado listo para armar: pasa por arriba de ' + (n - 1) + ' casilla' + (n - 1 === 1 ? '' : 's') + '.'); return; }
      if (t === 'bombaAg') {
        // de las 4 posiciones que tocan esa casilla, la primera que sirva (prefiere mitad agua, mitad tierra)
        var best = null, bw = '', bs = -1;
        for (var j = 0; j < 2; j++) for (var i = 0; i < 2; i++) { var x0 = x - i, y0 = y - j, w = pumpWhy(x0, y0); if (w) { if (!bw) bw = w; continue; } var n = 0; for (var b = 0; b < 4; b++) if (h.wet(x0 + (b & 1), y0 + (b >> 1))) n++; var sc = n === 2 ? 2 : 1; if (sc > bs) { bs = sc; best = [x0, y0]; } }
        if (!best) { h.toast(bw || 'Ahí no se puede.'); return; }
        if (!h.payable(C_BOMBA)) { h.toast('La bomba de agua cuesta ' + h.costTxt(C_BOMBA) + '.'); return; }
        h.pay(C_BOMBA); var u = { x: best[0], y: best[1], r: waterDir(best[0], best[1]), p: 0 }; F().pu.push(u); sel = u; h.save();
        h.toast('Bomba puesta: acerca el dron para que la arme. Saca ' + fmtL(PUMP_LS) + ' de agua.');
      }
    }
    function paint(pt, phase) {
      var x = Math.floor(pt.x), y = Math.floor(pt.y);
      if (phase === 'start') { lastPaint = [x, y]; placePipe(x, y); return; }
      if (!lastPaint) return; var a = lastPaint;
      // en L: primero a lo largo y después a lo ancho, así el tubo no queda en diagonal
      while (a[0] !== x || a[1] !== y) { if (a[0] !== x) a = [a[0] + (x > a[0] ? 1 : -1), a[1]]; else a = [a[0], a[1] + (y > a[1] ? 1 : -1)]; placePipe(a[0], a[1]); }
      lastPaint = [x, y]; if (phase === 'end') { lastPaint = null; h.save(); }
    }
    function wantsPaint() { return tool === 'tubo'; }
    function clear() { tool = null; lastPaint = null; sel = null; ePend = null; }
    function fmtL(v) { return String(Math.round(v * 10) / 10).replace('.', ',') + ' L/s'; }

    // ---- redes ----
    function conns(x, y) { var n = 0; for (var d = 0; d < 4; d++) if (linkTo(x, y, d)) n++; return n; }
    function intakeAt(x, y) { var I = h.intakes(); for (var i = 0; i < I.length; i++) if (I[i].px === x && I[i].py === y) return I[i]; return null; }
    // ¿el tubo de (x,y) se une hacia d? con otro tubo armado, con una bomba (lado tierra) o con la toma de una grúa
    function linkTo(x, y, d) {
      var e = eAt(x, y), t = stepTo(x, y, d), nx = t[0], ny = t[1];
      if (e && e.d === d) return pipe(nx, ny) >= 1;
      var ne = eAt(nx, ny); if (ne && ne.d === (d + 2) % 4) return false; // esa casilla queda debajo del tramo elevado
      if (pipe(nx, ny) >= 1) return true;
      var u = pumpAt(nx, ny); if (u && u.p >= 1 && !h.wet(nx, ny)) return true;
      var I = intakeAt(x, y); if (I && I.x === nx && I.y === ny) return true;
      return false;
    }
    function rebuild() {
      var f = F(), seen = {}, out = [], I = h.intakes(); boostOf = {}; flowOf = {};
      for (var k in f.p) {
        if (f.p[k] < 1 || seen[k]) continue;
        var net = { tiles: [], pumps: [], cranes: [], lq: 'agua' }, q = [k]; seen[k] = 1;
        while (q.length) { var c = q.pop(), p = P(c); net.tiles.push(c);
          for (var d = 0; d < 4; d++) { if (!linkTo(p[0], p[1], d)) continue; var t2 = stepTo(p[0], p[1], d), nx = t2[0], ny = t2[1], nk = K(nx, ny);
            if (f.p[nk] >= 1) { if (!seen[nk]) { seen[nk] = 1; q.push(nk); } continue; }
            var u = pumpAt(nx, ny); if (u && u.p >= 1 && !h.wet(nx, ny) && net.pumps.indexOf(u) < 0) net.pumps.push(u); }
          for (var i = 0; i < I.length; i++) if (I[i].px === p[0] && I[i].py === p[1] && net.cranes.indexOf(I[i]) < 0) net.cranes.push(I[i]); }
        out.push(net);
      }
      // las bombas sin ningún tubo forman su propia red (todo lo que bombean se derrama)
      f.pu.forEach(function (u) { if (u.p < 1) return; if (!out.some(function (n) { return n.pumps.indexOf(u) >= 0; })) out.push({ tiles: [], pumps: [u], cranes: [], lq: 'agua' }); });
      nets = out; return out;
    }
    function solve() {
      nets.forEach(function (n) {
        var sup = n.pumps.length * PUMP_LS, users = n.cranes.filter(function (c) { return c.active; }), dem = users.length * CRANE_LS;
        n.sup = sup; n.dem = dem; n.sat = dem ? Math.min(1, sup / dem) : 0; n.ex = Math.max(0, sup - dem);
        users.forEach(function (c) { boostOf[c.id] = 1 + BOOST * n.sat; });
        n.cranes.forEach(function (c) { if (!users.includes(c)) boostOf[c.id] = 1; });
        n.tiles.forEach(function (t) { flowOf[t] = sup > 0 ? Math.min(1, 0.35 + 0.65 * Math.min(1, sup / Math.max(dem, PUMP_LS))) : 0; });
        n.ends = []; if (n.ex <= 0) return;
        // puntas abiertas: tubos con una sola unión (o ninguna) que no llegan a una grúa
        n.tiles.forEach(function (t) { var p = P(t); if (conns(p[0], p[1]) <= 1 && !intakeAt(p[0], p[1])) n.ends.push(p); });
        if (!n.tiles.length) n.pumps.forEach(function (u) { var o = outlet(u); n.ends.push([o[0], o[1], u]); });
        else if (!n.ends.length) n.ends.push(outlet(n.pumps[0]).concat([n.pumps[0]]));
      });
    }
    // la salida de la bomba: al medio del lado de tierra (contrario al agua)
    function outlet(u) { var d = (u.r + 2) % 4; return d === 0 ? [u.x + 2, u.y] : d === 2 ? [u.x - 1, u.y] : d === 1 ? [u.x, u.y + 2] : [u.x, u.y - 1]; }
    function boost(id) { return boostOf[id] || 1; }

    // ---- cada cuadro ----
    function update(dt, AM, ctx) {
      time += dt; var f = F(), pos = h.pos(), R = h.BUILD_RANGE, n = 0, dirty = false;
      bT += dt;
      if (bT > 0.1) { bT = 0; for (var k in f.p) { if (f.p[k] >= 1) continue; var p = P(k); if (Math.hypot(p[0] + 0.5 - pos.x, p[1] + 0.5 - pos.y) > R) continue; f.p[k] = 1; dirty = true; if (h.beam) h.beam(p[0] + 0.5, p[1] + 0.5); if (++n >= 3) break; } }
      f.pu.forEach(function (u) { if (u.p >= 1) return; if (Math.hypot(u.x + 1 - pos.x, u.y + 1 - pos.y) > R + 1) return; u.p = Math.min(1, u.p + dt / 4); if (Math.random() < 0.3 && h.beam) h.beam(u.x + Math.random() * 2, u.y + Math.random() * 2); if (u.p >= 1) { dirty = true; h.toast('Bomba de agua lista: une tubos de vidrio desde su lado de tierra hasta la toma de agua de una grúa.'); h.save(); } });
      nT -= dt; if (dirty || nT <= 0) { nT = 0.5; rebuild(); }
      solve();
      updSpills(dt);
      draw(AM, ctx);
    }
    function updSpills(dt) {
      var want = {};
      nets.forEach(function (n) { if (!n.ex || !n.ends.length) return; var per = n.ex / n.ends.length; n.ends.forEach(function (e) { want[K(e[0], e[1])] = { x: e[0], y: e[1], v: per, u: e[2] || null }; }); });
      for (var k in want) { var w = want[k], s = spills[k] || (spills[k] = { x: w.x, y: w.y, a: 0 }); s.v = w.v; s.u = w.u; s.on = 1; }
      for (k in spills) { var sp = spills[k]; if (!want[k]) sp.on = 0; var tg = sp.on ? Math.min(1.5, 0.5 + sp.v * 1.6) : 0; sp.a += (tg - sp.a) * Math.min(1, dt * (sp.on ? 0.12 : 0.25)); if (!sp.on && sp.a < 0.03) delete spills[k];
        if (sp.on && Math.random() < dt * 14 * h.Q()) drops.push({ x: sp.x + 0.5 + (Math.random() - 0.5) * 0.2, y: sp.y + 0.5 + (Math.random() - 0.5) * 0.2, vx: (Math.random() - 0.5) * 0.8, vy: (Math.random() - 0.5) * 0.8, z: 0.35, vz: 0.4, t: 0 }); }
      for (var i = drops.length - 1; i >= 0; i--) { var d = drops[i]; d.t += dt; d.vz -= 3 * dt; d.z += d.vz * dt; d.x += d.vx * dt; d.y += d.vy * dt; if (d.z <= 0 || d.t > 1.2) drops.splice(i, 1); }
      if (drops.length > 160) drops.splice(0, drops.length - 160);
    }
    function inView(x, y, ctx, m) { return Math.abs(x - ctx.cam.x) < ctx.hw + (m || 2) && Math.abs(y - ctx.cam.y) < ctx.hh + (m || 2); }
    function draw(AM, ctx) {
      var f = F(), lo = h.low, hi = h.high, night = h.sun() < 0.35;
      // charcos debajo de todo
      for (var k in spills) { var s = spills[k]; if (!inView(s.x, s.y, ctx, 3)) continue; var cx = s.x + 0.5, cy = s.y + 0.5, a = s.a, sd = (s.x * 73 + s.y * 37) % 7;
        // charco: mancha de agua irregular (dibujo), crece con lo que sobra
        var csz = 0.7 + a * 1.7; quad(lo, cx + 0.05, cy + 0.1, csz, csz * 0.9, sd * 0.9, AM['charco' + (sd % 2)] || null, 1, 1, 1, 0.95, AM.charco0 ? 0 : 7);
        quad(lo, cx - 0.2 * a, cy - 0.15 * a, 0.3 + a * 0.5, 0.16 + a * 0.25, 0, null, 0.75, 0.9, 1, 0.45, 7);
        var rp = (time * 0.8 + (s.x * 0.37 + s.y * 0.61)) % 1; quad(lo, cx, cy, 0.25 + rp * (0.5 + a), 0.25 + rp * (0.42 + a * 0.8), 0, null, 0.8, 0.92, 1, 0.4 * (1 - rp), 5);
        if (s.on) { var sw = 0.08 + 0.04 * Math.sin(time * 20 + s.x); quad(lo, cx, cy - 0.05, sw, 0.3, 0, null, 0.55, 0.78, 1, 0.8, 3); } }
      // tubos de vidrio con anillos de hierro; con agua se ve el agua corriendo adentro
      for (k in f.p) { var p = P(k), x = p[0] + 0.5, y = p[1] + 0.5; if (!inView(x, y, ctx, 1)) continue; var b = f.p[k] >= 1, fl = flowOf[k] || 0, any = false;
        var ee = f.e[k]; if (ee) { var tx2 = p[0] + DIRV[ee.d][0] * ee.n + 0.5, ty2 = p[1] + DIRV[ee.d][1] * ee.n + 0.5; quad(lo, x + 0.18, y + 0.26, 0.62, 0.62, 0, null, 0, 0, 0, 0.3, 7); quad(lo, x, y, 0.6, 0.6, 0, AM.tuboP, b ? 1 : 0.35, b ? 1 : 0.75, 1, b ? 1 : 0.5, b ? 0 : 4);
          if (ee.d < 2) { var ang3 = ee.d * Math.PI / 2, mx = (x + tx2) / 2, my = (y + ty2) / 2, L3 = ee.n; quad(lo, mx + 0.22, my + 0.34, ee.d ? 0.4 : L3, ee.d ? L3 : 0.4, 0, null, 0, 0, 0, 0.28, 7);
            for (var s3 = 0; s3 < L3; s3++) { var sx = x + DIRV[ee.d][0] * (s3 + 0.5), sy = y + DIRV[ee.d][1] * (s3 + 0.5) - 0.2; quad(hi, sx, sy, 1.03, 1.0, ang3, AM.tuboB, b ? 1 : 0.35, b ? 1 : 0.75, 1, b ? 1 : 0.5, b ? 0 : 4); if (b && fl > 0) { quad(hi, sx, sy, 1.02, 0.3, ang3, null, 0.2, 0.48, 0.85, 0.8, 3); var ph2 = (time * 2.2 + s3 * 0.5) % 1; quad(hi, sx + DIRV[ee.d][0] * (ph2 - 0.5), sy + DIRV[ee.d][1] * (ph2 - 0.5), 0.12, 0.07, ang3, null, 0.75, 0.92, 1, 0.8 * fl, 3); } } } }
        var D = []; for (var d = 0; d < 4; d++) { if (ee && ee.d === d) continue; var nx2 = p[0] + DIRV[d][0], ny2 = p[1] + DIRV[d][1]; if (b ? linkTo(p[0], p[1], d) : (pipe(nx2, ny2) >= 0 || (pumpAt(nx2, ny2) && !h.wet(nx2, ny2)))) D.push(d); }
        var gr = b ? 1 : 0.35, gg = b ? 1 : 0.75, ga = b ? 1 : 0.5, gk = b ? 0 : 4, straight = D.length === 2 && (D[0] + 2) % 4 === D[1];
        if (ee) D.push(ee.d); // la punta del tubo elevado sube desde su pata
        // agua adentro (debajo del vidrio): franja azul con brillos que corren
        if (b && fl > 0) { var wa = 0.55 + 0.35 * fl;
          if (straight) { var A2 = D[0] % 2 ? Math.PI / 2 : 0; quad(lo, x, y, 1.02, 0.3, A2, null, 0.2, 0.48, 0.85, wa, 3); for (var q2 = 0; q2 < 2; q2++) { var ph = ((time * 1.6 + (p[0] + p[1]) * 0.5 + q2 * 0.5) % 1) - 0.5, dd = D[0] % 2 ? [0, 1] : [1, 0]; quad(lo, x + dd[0] * ph, y + dd[1] * ph, 0.14, 0.06, A2, null, 0.8, 0.94, 1, 0.8 * fl, 3); } }
          else D.forEach(function (dd2) { quad(lo, x + DIRV[dd2][0] * 0.26, y + DIRV[dd2][1] * 0.26, 0.54, 0.3, dd2 * Math.PI / 2, null, 0.2, 0.48, 0.85, wa, 3); });
          if (!straight) quad(lo, x, y, 0.4, 0.4, 0, null, 0.2, 0.48, 0.85, wa, 7); }
        // el vidrio: un tramo entero si va derecho; si dobla o se reparte, brazos y una unión redonda con bandas de hierro
        if (straight) quad(lo, x, y, 1.03, 1.0, D[0] % 2 ? Math.PI / 2 : 0, AM.tuboB, gr, gg, 1, ga, gk);
        else { D.forEach(function (dd2) { quad(lo, x + DIRV[dd2][0] * 0.26, y + DIRV[dd2][1] * 0.26, 0.54, 1.0, dd2 * Math.PI / 2, AM.tuboB, gr, gg, 1, ga, gk); });
          quad(lo, x, y, 0.55, 0.55, 0, AM.tuboK, gr, gg, 1, ga, gk);
          if (b) D.forEach(function (dd2) { quad(lo, x + DIRV[dd2][0] * 0.3, y + DIRV[dd2][1] * 0.3, 0.3, 0.62, dd2 * Math.PI / 2, AM.tuboA, 1, 1, 1, 1, 0); });
          if (!D.length) quad(lo, x, y, 0.8, 1.0, 0, AM.tuboB, gr, gg, 1, ga, gk); }
        // punta abierta: banda de hierro al final
        if (b && D.length === 1 && !ee) { var de = (D[0] + 2) % 4; quad(lo, x + DIRV[de][0] * 0.02, y + DIRV[de][1] * 0.02, 0.3, 0.62, D[0] * Math.PI / 2, AM.tuboA, 1, 1, 1, 1, 0); }
      }
      // bombas
      f.pu.forEach(function (u) { if (!inView(u.x + 1, u.y + 1, ctx, 3)) return; var ang = u.r * Math.PI / 2, ca = Math.cos(ang), sa = Math.sin(ang), cx = u.x + 1, cy = u.y + 1, built = u.p >= 1;
        for (var j = 0; j < 2; j++) for (var i = 0; i < 2; i++) { var ox = i - 0.5, oy = j - 0.5, rx = ox * ca - oy * sa, ry = ox * sa + oy * ca; if (built) quad(lo, cx + rx, cy + ry, 1.01, 1.01, ang, AM['bombaAg' + i + j], 1, 1, 1, 1, 0); else quad(lo, cx + rx, cy + ry, 1, 1, ang, AM['bombaAg' + i + j], 0.35, 0.75, 1, 0.5, 4); }
        if (built) { var on = nets.some(function (n) { return n.pumps.indexOf(u) >= 0 && n.sup > 0; }); var wx = cx + ca * 1.05, wy = cy + sa * 1.05, sw = Math.sin(time * 5 + u.x) * 0.5 + 0.5;
          quad(lo, cx, cy, 1.15, 1.15, on ? time * 3.2 : 0.3, AM.bombaRot, 1, 1, 1, 1, 0); if (on) quad(lo, cx, cy, 1.4, 1.4, 0, null, 0.45, 0.75, 1, 0.12 + 0.08 * Math.sin(time * 4), 7);
          if (on) { for (var rq = 0; rq < 3; rq++) { var ph3 = (time * 0.9 + rq / 3) % 1; quad(lo, wx + ca * ph3 * 0.3 + (rq - 1) * sa * 0.25, wy + sa * ph3 * 0.3 + (rq - 1) * ca * 0.25, 0.16, 0.06, ang + Math.PI / 2, null, 0.85, 0.95, 1, 0.5 * (1 - ph3), 3); } }
          if (night) quad(hi, cx, cy, 0.9, 0.9, 0, AM.brillo, 0.6, 0.85, 1, 0.3, 1); }
        else { quad(h.high, cx, u.y - 0.35, 1.6, 0.14, 0, null, 0.15, 0.15, 0.17, 0.8, 3); quad(h.high, cx - 0.8 + 0.8 * u.p, u.y - 0.35, 1.6 * u.p, 0.14, 0, null, 0.4, 1, 0.5, 0.95, 3); }
        if (sel === u) h.outline({ x0: u.x - 0.05, y0: u.y - 0.05, w: 2.1, h: 2.1 }); });
      if (ePend) quad(hi, ePend[0] + 0.5, ePend[1] + 0.5, 0.9, 0.9, 0, null, 0.35, 0.75, 1, 0.8, 5);
      // gotas
      drops.forEach(function (d) { quad(hi, d.x, d.y - d.z, 0.08, 0.1, 0, null, 0.55, 0.8, 1, 0.85, 7); });
    }
    // la toma de agua de cada grúa (en la punta de su riel, del lado de la tolva): se dibuja encima de la grúa
    function drawTop(AM, ctx) {
      h.intakes().forEach(function (I) { if (!inView(I.x, I.y, ctx, 2)) return; var lo = h.low, x = I.x + 0.5, y = I.y + 0.5, d = I.d, ang = d * Math.PI / 2, con = pipe(I.px, I.py) >= 1, w = con && (boostOf[I.id] || 1) > 1;
        quad(lo, x + DIRV[d][0] * 0.3, y + DIRV[d][1] * 0.3, 0.5, 0.5, ang, AM.tuboB, 1, 1, 1, 1, 0);
        quad(lo, x, y, 0.86, 0.86, ang, AM.tomaAg, 1, 1, 1, 1, 0);
        if (w) quad(lo, x, y, 0.2, 0.2, 0, null, 0.3, 0.6, 0.95, 0.6 + 0.3 * Math.sin(time * 6), 7); });
    }
    // ---- tarjetas ----
    function netOf(u) { for (var i = 0; i < nets.length; i++) if (nets[i].pumps.indexOf(u) >= 0) return nets[i]; return null; }
    function card(t) {
      if (t === 'tubo') return { t: 'TUBO DE VIDRIO', l: ['Cada casilla: ' + h.costTxt(C_TUBO) + '. El vidrio sale del horno: 2 arena → 1 vidrio.', 'Toca o mantén apretado y arrastra para tender el tubo. Se une solo con los tubos de al lado, con la bomba y con la toma de agua de las grúas.', 'Si el tubo no llega a nada, el agua se derrama por la punta.'], b: [['LISTO', function () { h.setTool(null); }]] };
      if (t === 'tuboE') return { t: 'TUBO ELEVADO' + (ePend ? ' · OTRA PUNTA' : ''), l: ['Pasa por arriba de muros, cintas, tubos y otras cosas: hasta ' + (SPAN - 1) + ' casillas entre las dos puntas.', 'Cuesta ' + h.costTxt({ vidrio: C_TUBOE.vidrio * 2, hierro: C_TUBOE.hierro * 2 }) + ' (las dos puntas con sus patas).', ePend ? 'Ahora toca la otra punta, en la misma fila o columna.' : 'Toca donde va la primera punta.'], b: [['LISTO', function () { h.setTool(null); }]] };
      if (t === 'bombaAg') return { t: 'BOMBA DE AGUA', l: ['Cuesta ' + h.costTxt(C_BOMBA) + '. Saca ' + fmtL(PUMP_LS) + ' de agua.', 'Va en la orilla de un río o del mar: 2 x 2, con una parte sobre el agua. Toca la orilla.', 'Cada grúa trabajando usa ' + fmtL(CRANE_LS) + ': con agua llena se mueve y baja el gancho un 50% más rápido. Con menos agua, ayuda menos.'], b: [['LISTO', function () { h.setTool(null); }]] };
      if (sel) { var u = sel, n = netOf(u), l = [];
        if (u.p < 1) l.push('Armándose: ' + Math.round(u.p * 100) + '%. Acerca el dron.');
        else if (!n || !n.tiles.length) l.push('No tiene tubos: el agua se derrama al lado de la bomba.');
        else { l.push('Su red: ' + n.pumps.length + ' bomba' + (n.pumps.length === 1 ? '' : 's') + ' (' + fmtL(n.sup) + ') para ' + n.cranes.filter(function (c) { return c.active; }).length + ' grúa(s) trabajando (' + fmtL(n.dem) + ').'); if (n.dem) l.push('Agua para las grúas: ' + Math.round(n.sat * 100) + '% · ayuda +' + Math.round(n.sat * BOOST * 100) + '% de velocidad.'); if (n.ex > 0) l.push('Sobra ' + fmtL(n.ex) + ': se derrama por ' + (n.ends.length === 1 ? 'la punta del tubo' : n.ends.length + ' puntas') + '.'); }
        return { t: 'BOMBA DE AGUA', l: l, b: [['QUITAR', function () { var f = F(), i = f.pu.indexOf(u); if (i >= 0) { f.pu.splice(i, 1); h.refund(C_BOMBA); h.toast('Quitaste la bomba: te devolví lo que costó.'); } sel = null; nT = 0; h.save(); }, false, 'danger'], ['CERRAR', function () { sel = null; }]] }; }
      return null;
    }
    function selectAt(x, y) { var u = pumpAt(x, y); if (u) { sel = sel === u ? null : u; return true; } return false; }
    // ---- borrar (con el cuadro rojo) ----
    function delAt(x, y) { var u = pumpAt(x, y); if (u) return { k: 'fl', key: 'b' + u.x + ',' + u.y, x: u.x + 1, y: u.y + 1, r: u }; if (pipe(x, y) >= 0) { var e = eAt(x, y); if (e) { var ox = x + DIRV[e.d][0] * e.n, oy = y + DIRV[e.d][1] * e.n; return { k: 'fl', key: 'e' + Math.min(x, ox) + ',' + Math.min(y, oy) + ',' + e.n, x: (x + ox) / 2 + 0.5, y: (y + oy) / 2 + 0.5, t: [x, y], e2: [ox, oy] }; } return { k: 'fl', key: 't' + x + ',' + y, x: x + 0.5, y: y + 0.5, t: [x, y] }; } return null; }
    function delDone(d) { var f = F(); if (d.r) { var i = f.pu.indexOf(d.r); if (i < 0) return ''; f.pu.splice(i, 1); h.refund(C_BOMBA); if (sel === d.r) sel = null; nT = 0; return 'la bomba de agua'; } var k = K(d.t[0], d.t[1]); if (f.p[k] === undefined) return ''; if (d.e2) { var k2 = K(d.e2[0], d.e2[1]); delete f.p[k]; delete f.p[k2]; delete f.e[k]; delete f.e[k2]; h.refund({ vidrio: C_TUBOE.vidrio * 2, hierro: C_TUBOE.hierro * 2 }); nT = 0; return 'el tubo elevado'; } delete f.p[k]; delete f.e[k]; h.refund(C_TUBO); nT = 0; return 'el tubo'; }
    // ---- guardar ----
    function serialize() { var f = F(), t = [], pl = []; for (var k in f.p) (f.p[k] >= 1 ? t : pl).push(k); var ev = []; for (var ek in f.e) ev.push(ek + ',' + f.e[ek].d + ',' + f.e[ek].n); return { t: t.join(';'), pl: pl.join(';'), e: ev.join(';'), pu: f.pu.map(function (u) { return [u.x, u.y, u.r, Math.round(u.p * 100) / 100]; }) }; }
    function parse(o) {
      var f = { p: {}, pu: [], e: {} }; if (!o || typeof o !== 'object') return f;
      function tiles(s, v) { if (typeof s !== 'string' || !s) return; s.split(';').slice(0, 4000).forEach(function (k) { var m = /^(-?\d+),(-?\d+)$/.exec(k); if (m) f.p[K(+m[1], +m[2])] = v; }); }
      tiles(o.t, 1); tiles(o.pl, 0);
      if (typeof o.e === 'string' && o.e) o.e.split(';').slice(0, 400).forEach(function (s2) { var m = /^(-?\d+),(-?\d+),([0-3]),([2-5])$/.exec(s2); if (m && f.p[K(+m[1], +m[2])] !== undefined) f.e[K(+m[1], +m[2])] = { d: +m[3], n: +m[4] }; });
      if (Array.isArray(o.pu)) o.pu.slice(0, 40).forEach(function (a) { if (Array.isArray(a) && a.length >= 4) f.pu.push({ x: a[0] | 0, y: a[1] | 0, r: Math.max(0, Math.min(3, a[2] | 0)), p: Math.max(0, Math.min(1, +a[3] || 0)) }); });
      nT = 0; return f;
    }
    return { tap: tap, paint: paint, wantsPaint: wantsPaint, clear: clear, card: card, selectAt: selectAt, selected: function () { return sel; }, update: update, drawTop: drawTop, boost: boost, at: at, delAt: delAt, delDone: delDone, serialize: serialize, parse: parse, nets: function () { return nets; }, spills: function () { return spills; } };
  }
  root.ExorFluid = { create: create };
})(typeof window !== 'undefined' ? window : globalThis);

;(function (r) { (r.__EXV = r.__EXV || {})['fluids.js'] = '0.7.8'; /*EXV*/ })(typeof window !== 'undefined' ? window : globalThis);
