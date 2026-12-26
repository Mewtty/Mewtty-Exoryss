// Exoryss · líquidos: bombas de agua en la orilla, tubos de vidrio y la toma de agua de las grúas.
// Por ahora solo agua; cada red guarda el líquido que lleva (lq) para sumar petróleo o lava después.
// Una red = tubos conectados + las bombas y tomas de grúa que tocan. La bomba básica da 0,5 L/s y cada grúa
// trabajando usa 1 L/s: con agua de sobra la grúa se mueve y baja el gancho un 50% más rápido (menos agua, menos ayuda).
// Las bombas solo sacan lo que se usa: si nada pide agua, no bombean ni se derrama (no hay charcos).
// Vive en st.fl = { p: { 'x,y': 0 plano / 1 armado }, pu: [{ x, y, r, p }] }.
(function (root) {
  'use strict';
  var DIRV = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  var C_TUBO = { vidrio: 1, hierro: 1 }, C_TUBOE = { vidrio: 2, hierro: 2 }, SPAN = 5, C_BOMBA = { cobre: 8, mortero: 10, hierro: 6 };
  var PUMP_LS = 0.5, CRANE_LS = 1, BOOST = 0.5, PE_TANK = 30; // la bomba de petróleo guarda hasta PE_TANK litros en su tanque: nunca se derrama
  // petróleo: bomba sobre la poza, refinería (petróleo → caucho + gasolina) y estación de gasolina para los camiones
  var C_BOMBAPE = { hierro: 12, cobre: 6, mortero: 10 }, C_REF = { hierro: 25, cobre: 15, mortero: 20 }, C_RCA = { hierro: 20, cobre: 10, mortero: 30, metal: 10 };
  var RF_IN = 0.5, RF_OIL = 2, RF_T = 4, RF_TANK = 20, RF_CAU = 40, CA_OIL = 2, CA_N = 3, CA_T = 3, CA_CAU = 60, CA_IN = 0.7, GAS_OUT = 0.5, ST_IN = 0.5, ST_MIN = 2, ST_MAX = 8;
  function lqHi(lq) { return lq === 'petroleo' ? [0.55, 0.42, 0.28] : lq === 'gasolina' ? [1, 0.92, 0.6] : lq === 'grasa' ? [1, 0.5, 0.42] : [0.8, 0.94, 1]; }
  var LQ = { agua: [0.2, 0.48, 0.85], petroleo: [0.09, 0.07, 0.06], gasolina: [0.96, 0.7, 0.16], grasa: [0.72, 0.07, 0.05] }, LQN = { agua: 'agua', petroleo: 'petróleo', gasolina: 'gasolina', grasa: 'grasa de alta temperatura' };
  // V0.7.29.6: los líquidos avanzan de verdad por los tubos. Cada casilla de tubo guarda TILE_L litros y se llena desde la bomba (o la salida
  // de la refinería) hacia adelante. Lo liviano y fluido corre rápido y con más presión; lo denso y espeso, lento y con menos presión.
  var TILE_L = 0.25, LQ_SPD = { gasolina: 3.2, agua: 2.6, petroleo: 1.3, grasa: 0.45 }, LQ_PF = { gasolina: 1.15, agua: 1, petroleo: 0.75, grasa: 0.5 };
  // grasa de alta temperatura: refinería que saca del petróleo lo que necesita y le agrega litio (energía 2); la grúa alta de titanio la usa
  var C_RGR = { hierro: 30, metal: 20, mortero: 25, circuito: 4 }, GR_OIL = 2, GR_LI = 1, GR_N = 2, GR_T = 5, GR_TANK = 20, GR_LIMAX = 10, GR_IN = 0.6, GR_OUT = 0.4, GREASE_LS = 0.2, GREASE_BOOST = 1.5, GR_PW = 2;
  function stCost(L) { var n = stPumps(L); return { hierro: 6 + 3 * L + 6 * n, cobre: 2 + 2 * L + 4 * n, mortero: 6 + 4 * L }; }
  function stPumps(L) { return Math.max(1, Math.floor(L / 2)); }
  function stCap(L) { return 20 + 10 * stPumps(L); }
  function K(x, y) { return x + ',' + y; }
  function P(k) { var i = k.indexOf(','); return [+k.slice(0, i), +k.slice(i + 1)]; }

  function create(h) {
    var st = function () { return h.st(); }, quad = h.quad, seg = h.seg, time = 0;
    var fillOf = {}, fillLq = {}, upOf = {}, contactOf = {}, greaseOf = {}, fillBoot = true, distOf = {}, lqOf = {}, mvOf = {}, tool = null, ePend = null, lastPaint = null, bT = 0, nT = 0, nets = [], boostOf = {}, flowOf = {}, spills = {}, drops = [], sel = null, pumpGhost = null;
    function F() { var s = st(); if (!s.fl) s.fl = { p: {}, pu: [], e: {}, rf: [], gs: [] }; var f = s.fl; if (!f.e) f.e = {}; if (!f.rf) f.rf = []; if (!f.gs) f.gs = []; return f; }
    function eAt(x, y) { return F().e[K(x, y)] || null; }
    function stepTo(x, y, d) { var e = eAt(x, y); if (e && e.d === d) return [x + DIRV[d][0] * e.n, y + DIRV[d][1] * e.n]; return [x + DIRV[d][0], y + DIRV[d][1]]; }
    function pipe(x, y) { var v = F().p[K(x, y)]; return v === undefined ? -1 : v; }
    function pumpAt(x, y) { var U = F().pu; for (var i = 0; i < U.length; i++) { var u = U[i]; if (x >= u.x && y >= u.y && x < u.x + 2 && y < u.y + 2) return u; } return null; }
    function rfAt(x, y) { var A = F().rf; for (var i = 0; i < A.length; i++) { var r = A[i]; if (x >= r.x && y >= r.y && x < r.x + 3 && y < r.y + 3) return r; } return null; }
    // estación: fila de surtidores (al frente, mirando a la pista) y fila del tanque (atrás); g.w x g.h con g.r = lado del frente
    function gsAt(x, y) { var A = F().gs; for (var i = 0; i < A.length; i++) { var g = A[i]; if (x >= g.x && y >= g.y && x < g.x + g.w && y < g.y + g.h) return g; } return null; }
    function gsLen(g) { return g.r % 2 ? g.w : g.h; }
    // la casilla de pista frente a cada surtidor (ahí se para el camión)
    function gsSpots(g) { var o = [], L = gsLen(g), n = stPumps(L); for (var i = 0; i < n; i++) { var off = Math.floor((i + 0.5) * L / n), x, y; if (g.r === 1) { x = g.x + off; y = g.y + g.h; } else if (g.r === 3) { x = g.x + off; y = g.y - 1; } else if (g.r === 0) { x = g.x + g.w; y = g.y + off; } else { x = g.x - 1; y = g.y + off; } o.push([x, y, off]); } return o; }
    // puertos de las máquinas: refinería entra por atrás y sale gasolina por delante; la estación recibe por atrás o por los lados
    function portOut(x0, y0, w, hh, d, off) { var o = off === undefined ? (d % 2 ? Math.floor(w / 2) : Math.floor(hh / 2)) : off; return d === 0 ? [x0 + w, y0 + o] : d === 2 ? [x0 - 1, y0 + o] : d === 1 ? [x0 + o, y0 + hh] : [x0 + o, y0 - 1]; }
    function rfIn(r) { return portOut(r.x, r.y, 3, 3, (r.r + 2) % 4); }
    function rfGas(r) { return portOut(r.x, r.y, 3, 3, r.r); }
    // cualquier casilla pegada a un lado de la refinería: el frente (flecha amarilla) saca gasolina; los otros 3 lados reciben petróleo
    function rfSide(r, x, y) {
      var inX = x >= r.x && x < r.x + 3, inY = y >= r.y && y < r.y + 3, d = -1;
      if (inY && x === r.x + 3) d = 0; else if (inY && x === r.x - 1) d = 2; else if (inX && y === r.y + 3) d = 1; else if (inX && y === r.y - 1) d = 3;
      return d < 0 ? null : d === r.r ? (r.k === 'ca' ? null : 'gas') : 'in'; // la de caucho no tiene salida de gasolina; la de grasa saca grasa por el frente
    }
    function clr(x0, y0, w, hh) { if (!h.clearTile) return; for (var j = 0; j < hh; j++) for (var i = 0; i < w; i++) h.clearTile(x0 + i, y0 + j); }
    function covered() { var f = F(), o = Object.keys(f.p).map(P); f.pu.forEach(function (u) { for (var k = 0; k < 4; k++) o.push([u.x + (k & 1), u.y + (k >> 1)]); }); f.rf.forEach(function (r) { for (var k = 0; k < 9; k++) o.push([r.x + k % 3, r.y + ((k / 3) | 0)]); }); f.gs.forEach(function (g) { for (var j = 0; j < g.h; j++) for (var i = 0; i < g.w; i++) o.push([g.x + i, g.y + j]); }); return o; }
    function machAt(x, y) { return rfAt(x, y) || gsAt(x, y); }
    // ¿el tubo de (x,y) entra a la máquina vecina m por un lado válido?
    function machLink(x, y, m) { if (m.w === undefined) return rfSide(m, x, y) !== null; if (m.p < 1) return false; var inside = x >= m.x && y >= m.y && x < m.x + m.w && y < m.y + m.h; if (inside) return false; return !gsSpots(m).some(function (sp) { return sp[0] === x && sp[1] === y; }) && !frontTile(m, x, y); }
    function frontTile(g, x, y) { if (g.r === 1) return y === g.y + g.h; if (g.r === 3) return y === g.y - 1; if (g.r === 0) return x === g.x + g.w; return x === g.x - 1; }
    function at(x, y) { return pipe(x, y) >= 0 || pumpAt(x, y) || rfAt(x, y) || gsAt(x, y) ? true : null; }
    function pumpTiles(u) { return [[u.x, u.y], [u.x + 1, u.y], [u.x, u.y + 1], [u.x + 1, u.y + 1]]; }
    // la bomba mira al agua (r = lado del agua); el agua lo decide al ponerla
    function waterDir(x0, y0) { var sx = 0, sy = 0, n = 0; for (var j = 0; j < 2; j++) for (var i = 0; i < 2; i++) if (h.wet(x0 + i, y0 + j)) { sx += i - 0.5; sy += j - 0.5; n++; } if (!n || n === 4) return -1; return Math.abs(sx) >= Math.abs(sy) ? (sx > 0 ? 0 : 2) : (sy > 0 ? 1 : 3); }
    function pumpPeWhy(x0, y0) {
      var nO = 0; for (var j = 0; j < 2; j++) for (var i = 0; i < 2; i++) { var x = x0 + i, y = y0 + j; if (pumpAt(x, y) || machAt(x, y)) return 'Choca con otra máquina.'; if (pipe(x, y) >= 0) return 'Hay un tubo ahí.'; if (h.oil(x, y)) { nO++; var ww = h.waterWhy(x, y); if (ww) return ww; } else if (h.wet(x, y)) return 'Hay agua.'; else { var w = h.landWhy(x, y); if (w) return w; } }
      if (nO < 2) return 'La bomba de petróleo va encima de una poza: al menos la mitad sobre el petróleo negro.'; return '';
    }
    function pumpWhy(x0, y0) {
      var nW = 0; for (var j = 0; j < 2; j++) for (var i = 0; i < 2; i++) { var x = x0 + i, y = y0 + j; if (pumpAt(x, y) || machAt(x, y)) return 'Choca con otra bomba.'; if (h.oil(x, y)) return 'Eso es petróleo: usa la bomba de petróleo.'; if (pipe(x, y) >= 0) return 'Hay un tubo ahí.'; if (h.wet(x, y)) { nW++; var ww = h.waterWhy(x, y); if (ww) return ww; } else { var w = h.landWhy(x, y); if (w) return w; } }
      if (!nW) return 'La bomba va en la orilla: una parte sobre el agua del río o del mar.'; if (nW === 4) return 'La bomba va en la orilla: una parte tiene que quedar en tierra.';
      if (waterDir(x0, y0) < 0) return 'Ponla justo en la orilla.'; return '';
    }
    // ---- herramientas ----
    function placePipe(x, y) {
      var f = F(), k = K(x, y); if (pipe(x, y) >= 0) return; if (pumpAt(x, y)) return;
      if (h.wet(x, y)) { h.toast('Los tubos van en tierra. Para sacar agua del río pon una bomba en la orilla.'); return; }
      var w = h.landWhy(x, y); if (w) { h.toast(w); return; }
      if (!h.payable(C_TUBO)) { h.toast('Cada tubo cuesta ' + h.costTxt(C_TUBO) + '. El vidrio sale del horno con 2 arena.'); return; }
      h.pay(C_TUBO); f.p[k] = 0; clr(x, y, 1, 1);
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
      if (t === 'bombaPe') {
        var bp = null, bw2 = '', bs2 = -1;
        for (var j2 = 0; j2 < 2; j2++) for (var i2 = 0; i2 < 2; i2++) { var xa = x - i2, ya = y - j2, w2 = pumpPeWhy(xa, ya); if (w2) { if (!bw2) bw2 = w2; continue; } var no = 0; for (var b2 = 0; b2 < 4; b2++) if (h.oil(xa + (b2 & 1), ya + (b2 >> 1))) no++; if (no > bs2) { bs2 = no; bp = [xa, ya]; } }
        if (!bp) { h.toast(bw2 || 'Ahí no se puede.'); return; }
        if (!h.payable(C_BOMBAPE)) { h.toast('La bomba de petróleo cuesta ' + h.costTxt(C_BOMBAPE) + '.'); return; }
        h.pay(C_BOMBAPE); var up = { x: bp[0], y: bp[1], r: 0, p: 0, f: 'petroleo' }; F().pu.push(up); clr(up.x, up.y, 2, 2); sel = up; h.save();
        h.toast('Bomba de petróleo puesta: acerca el dron para que la arme. Saca ' + fmtL(PUMP_LS) + '. Une un tubo desde cualquier lado.'); return;
      }
      if (t === 'refCa') { // refinería de caucho: solo caucho, mucho
        var cx0 = x - 1, cy0 = y - 1, whyC = machWhy(cx0, cy0, 3, 3); if (whyC) { h.toast(whyC); return; }
        if (!h.payable(C_RCA)) { h.toast('La refinería de caucho cuesta ' + h.costTxt(C_RCA) + '.'); return; }
        h.pay(C_RCA); var rc = { x: cx0, y: cy0, r: 0, p: 0, oil: 0, gas: 0, cau: 0, t: 0, k: 'ca' }; F().rf.push(rc); clr(cx0, cy0, 3, 3); sel = rc; h.save(); if (h.markPw) h.markPw();
        h.toast('Refinería de caucho puesta: el petróleo entra por un tubo pegado a cualquier lado menos el frente, y el caucho sale a cintas por el frente y los costados. GIRAR para darla vuelta.'); return;
      }
      if (t === 'refGr') { // grasa de alta temperatura: petróleo por tubo + litio por cinta, con energía; la grasa sale por el frente
        var gx0 = x - 1, gy0 = y - 1, whyG = machWhy(gx0, gy0, 3, 3); if (whyG) { h.toast(whyG); return; }
        if (!h.payable(C_RGR)) { h.toast('La refinería de grasa cuesta ' + h.costTxt(C_RGR) + '.'); return; }
        h.pay(C_RGR); var rg = { x: gx0, y: gy0, r: 0, p: 0, oil: 0, gas: 0, cau: 0, li: 0, t: 0, k: 'gr' }; F().rf.push(rg); clr(gx0, gy0, 3, 3); sel = rg; h.save(); if (h.markPw) h.markPw();
        h.toast('Refinería de grasa puesta: el petróleo entra por un tubo y el litio por una cinta, por cualquier lado menos el frente. La grasa roja sale por el frente. Necesita energía.'); return;
      }
      if (t === 'refPe') {
        var rx = x - 1, ry = y - 1, why = machWhy(rx, ry, 3, 3); if (why) { h.toast(why); return; }
        if (!h.payable(C_REF)) { h.toast('La refinería cuesta ' + h.costTxt(C_REF) + '.'); return; }
        h.pay(C_REF); var rr = { x: rx, y: ry, r: 0, p: 0, oil: 0, gas: 0, cau: 0, t: 0 }; F().rf.push(rr); clr(rx, ry, 3, 3); sel = rr; h.save();
        h.toast('Refinería puesta: el petróleo entra por un tubo pegado a cualquier lado menos el frente, y la gasolina sale por el frente (flecha amarilla); el caucho sale por los costados. GIRAR para darla vuelta.'); return;
      }
      if (t === 'estGas') { gsTap(x, y); return; }
      if (t === 'bombaAg') {
        // de las 4 posiciones que tocan esa casilla, la primera que sirva (prefiere mitad agua, mitad tierra)
        var best = null, bw = '', bs = -1;
        for (var j = 0; j < 2; j++) for (var i = 0; i < 2; i++) { var x0 = x - i, y0 = y - j, w = pumpWhy(x0, y0); if (w) { if (!bw) bw = w; continue; } var n = 0; for (var b = 0; b < 4; b++) if (h.wet(x0 + (b & 1), y0 + (b >> 1))) n++; var sc = n === 2 ? 2 : 1; if (sc > bs) { bs = sc; best = [x0, y0]; } }
        if (!best) { h.toast(bw || 'Ahí no se puede.'); return; }
        if (!h.payable(C_BOMBA)) { h.toast('La bomba de agua cuesta ' + h.costTxt(C_BOMBA) + '.'); return; }
        h.pay(C_BOMBA); var u = { x: best[0], y: best[1], r: waterDir(best[0], best[1]), p: 0 }; F().pu.push(u); clr(u.x, u.y, 2, 2); sel = u; h.save();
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
    function machWhy(x0, y0, w, hh) { for (var j = 0; j < hh; j++) for (var i = 0; i < w; i++) { var x = x0 + i, y = y0 + j; if (pumpAt(x, y) || machAt(x, y)) return 'Choca con otra máquina.'; if (pipe(x, y) >= 0) return 'Hay un tubo ahí.'; if (h.wet(x, y) || h.oil(x, y)) return 'Va en tierra firme.'; var w2 = h.landWhy(x, y); if (w2) return w2; } return ''; }
    // estación de gasolina: 1) toca dos esquinas (2 de fondo, de 2 a 8 de largo), 2) se arma; el frente mira a la pista (GIRAR lo da vuelta)
    var gPend = null;
    function gsRect(a, b) { return { x: Math.min(a[0], b[0]), y: Math.min(a[1], b[1]), w: Math.abs(a[0] - b[0]) + 1, h: Math.abs(a[1] - b[1]) + 1 }; }
    function gsWhy(g) { var L = Math.max(g.w, g.h), D = Math.min(g.w, g.h); if (D !== 2) return 'La estación tiene 2 casillas de fondo: el tanque atrás y los surtidores adelante.'; if (L < ST_MIN || L > ST_MAX) return 'De ' + ST_MIN + ' a ' + ST_MAX + ' casillas de largo.'; return machWhy(g.x, g.y, g.w, g.h); }
    function gsAutoR(g) { var opts = g.w >= g.h ? [1, 3] : [0, 2], best = opts[0], bn = -1; opts.forEach(function (r) { var t = { x: g.x, y: g.y, w: g.w, h: g.h, r: r }, n = gsSpots(t).filter(function (sp) { return h.lane && h.lane(sp[0], sp[1]); }).length; if (n > bn) { bn = n; best = r; } }); return best; }
    function gsTap(x, y) {
      if (!gPend || gPend.g) { gPend = { a: [x, y] }; return; }
      var g = gsRect(gPend.a, [x, y]); g.r = g.w === g.h ? 1 : gsAutoR(g); gPend.g = g; gPend.why = gsWhy(g);
    }
    function gsConfirm() { var q = gPend; if (!q || !q.g) return; q.why = gsWhy(q.g); if (q.why) { h.toast(q.why); return; } var L = gsLen(q.g), c = stCost(L); if (!h.payable(c)) { h.toast('La estación cuesta ' + h.costTxt(c) + '.'); return; }
      h.pay(c); var g = { x: q.g.x, y: q.g.y, w: q.g.w, h: q.g.h, r: q.g.r, p: 0, L: 0 }; F().gs.push(g); clr(g.x, g.y, g.w, g.h); sel = g; gPend = null; h.save(); h.toast('Estación de gasolina en obra: acerca el dron. Después llévale gasolina con un tubo desde la refinería.'); }
    function clear() { tool = null; lastPaint = null; sel = null; ePend = null; gPend = null; }
    function fmtL(v) { return String(Math.round(v * 10) / 10).replace('.', ',') + ' L/s'; }

    // ---- redes ----
    function conns(x, y) { var n = 0; for (var d = 0; d < 4; d++) if (linkTo(x, y, d)) n++; return n; }
    // ¿un tubo en (x,y) llega a esta toma? las de la grúa aceptan un tubo pegado por cualquier lado; las del abonador y el recolector, uno por cada lado
    function touches(I, x, y) { if (I.opt) return I.px === x && I.py === y; return Math.abs(x - I.x) + Math.abs(y - I.y) === 1; }
    function intakeAt(x, y) { var I = h.intakes(); for (var i = 0; i < I.length; i++) if (touches(I[i], x, y)) return I[i]; return null; }
    function intakeLink(x, y, nx, ny) { var I = h.intakes(); for (var i = 0; i < I.length; i++) if (I[i].x === nx && I[i].y === ny && touches(I[i], x, y)) return true; return false; }
    // ¿el tubo de (x,y) se une hacia d? con otro tubo armado, con una bomba (lado tierra) o con la toma de una grúa
    function linkTo(x, y, d) {
      var e = eAt(x, y), t = stepTo(x, y, d), nx = t[0], ny = t[1];
      if (e && e.d === d) return pipe(nx, ny) >= 1;
      var ne = eAt(nx, ny); if (ne && ne.d === (d + 2) % 4) return false; // esa casilla queda debajo del tramo elevado
      if (pipe(nx, ny) >= 1) return true;
      var u = pumpAt(nx, ny); if (u && u.p >= 1 && (u.f === 'petroleo' || !h.wet(nx, ny))) return true;
      var m = machAt(nx, ny); if (m && m.p >= 1 && machLink(x, y, m)) return true;
      if (intakeLink(x, y, nx, ny)) return true;
      if (h.gasSinkAt && pipe(x, y) >= 1 && h.gasSinkAt(nx, ny) && !h.gasSinkAt(x, y)) return true; /* hangar o estacionamiento de helicópteros */
      return false;
    }
    function rebuild() {
      var f = F(), seen = {}, out = [], I = h.intakes(); boostOf = {}; flowOf = {}; mvOf = {}; lqOf = {}; contactOf = new Map(); upOf = {}; greaseOf = {};
      function ct(key, t) { var a = contactOf.get(key); if (!a) contactOf.set(key, a = []); if (a.indexOf(t) < 0) a.push(t); } // las casillas de tubo que tocan cada máquina: le llega líquido cuando esa casilla está llena
      for (var k in f.p) {
        if (f.p[k] < 1 || seen[k]) continue;
        var net = { tiles: [], pumps: [], cranes: [], rin: [], rout: [], gs: [], sk: [], lq: null }, q = [k]; seen[k] = 1;
        while (q.length) { var c = q.pop(), p = P(c); net.tiles.push(c);
          for (var d = 0; d < 4; d++) { if (!linkTo(p[0], p[1], d)) continue; var t2 = stepTo(p[0], p[1], d), nx = t2[0], ny = t2[1], nk = K(nx, ny);
            if (f.p[nk] >= 1) { if (!seen[nk]) { seen[nk] = 1; q.push(nk); } continue; }
            var u = pumpAt(nx, ny); if (u && u.p >= 1 && net.pumps.indexOf(u) < 0) { net.pumps.push(u); continue; }
            var sk = h.gasSinkAt ? h.gasSinkAt(nx, ny) : null; if (sk) { if (net.sk.indexOf(sk) < 0) net.sk.push(sk); ct(sk, c); continue; }
            var m = machAt(nx, ny); if (m && m.p >= 1) { if (m.w === undefined) { if (rfSide(m, p[0], p[1]) === 'in') { if (net.rin.indexOf(m) < 0) net.rin.push(m); ct(m, c); } else if (net.rout.indexOf(m) < 0) net.rout.push(m); } else { if (net.gs.indexOf(m) < 0) net.gs.push(m); ct(m, c); } } }
          for (var i = 0; i < I.length; i++) if (touches(I[i], p[0], p[1])) { if (net.cranes.indexOf(I[i]) < 0) net.cranes.push(I[i]); ct('c' + I[i].id, c); } }
        out.push(net);
      }
      // las bombas sin ningún tubo forman su propia red (todo lo que bombean se derrama)
      f.pu.forEach(function (u) { if (u.p < 1) return; if (!out.some(function (n) { return n.pumps.indexOf(u) >= 0; })) out.push({ tiles: [], pumps: [u], cranes: [], rin: [], rout: [], gs: [], sk: [], lq: null }); });
      // qué lleva cada red: lo que le meten las bombas o la salida de la refinería; si son dos cosas distintas, se traba
      out.forEach(function (n) { var kinds = {}; n.pumps.forEach(function (u) { kinds[u.f || 'agua'] = 1; }); n.rout.forEach(function (r) { kinds[r.k === 'gr' ? 'grasa' : 'gasolina'] = 1; }); var ks = Object.keys(kinds); n.mix = ks.length > 1; n.lq = n.mix ? null : ks[0] || null; n.tiles.forEach(function (t) { lqOf[t] = n.lq; }); });
      // distancia de cada tubo a la bomba (o a la salida de gasolina): así el brillo del líquido corre desde la bomba hacia las máquinas
      distOf = {};
      out.forEach(function (n) { var q2 = [];
        n.tiles.forEach(function (t) { var p = P(t); for (var d = 0; d < 4; d++) { if (!linkTo(p[0], p[1], d)) continue; if (srcAt(p[0], p[1], d)) { distOf[t] = 0; upOf[t] = null; q2.push(t); break; } } });
        for (var qi = 0; qi < q2.length; qi++) { var t = q2[qi], p = P(t); for (var d = 0; d < 4; d++) { if (!linkTo(p[0], p[1], d)) continue; var s2 = stepTo(p[0], p[1], d), nk = K(s2[0], s2[1]); if (f.p[nk] >= 1 && distOf[nk] === undefined) { distOf[nk] = distOf[t] + 1; upOf[nk] = t; q2.push(nk); } } }
        n.order = q2;
        // el líquido que ya estaba en cada tubo se queda; si la red cambia de líquido, ese tubo empieza vacío. Al abrir la partida, lo que tiene bomba parte lleno
        if (n.lq) n.tiles.forEach(function (t) { if (fillLq[t] !== n.lq) { fillOf[t] = fillBoot && distOf[t] !== undefined ? 1 : 0; fillLq[t] = n.lq; } }); });
      fillBoot = false;
      nets = out; return out;
    }
    // ¿hacia d hay algo que mete líquido? (una bomba o el frente de una refinería)
    function srcAt(x, y, d) { var s2 = stepTo(x, y, d), nx = s2[0], ny = s2[1]; if (pipe(nx, ny) >= 0) return false; if (pumpAt(nx, ny)) return true; var m = rfAt(nx, ny); return !!(m && rfSide(m, x, y) === 'gas'); }
    // "altura" del vecino en el camino del líquido: menos = más cerca de la bomba
    function nDist(x, y, d) { var s2 = stepTo(x, y, d), nk = K(s2[0], s2[1]); if (pipe(s2[0], s2[1]) >= 1) return distOf[nk] === undefined ? 1e6 : distOf[nk]; return srcAt(x, y, d) ? -1 : 1e9; }
    function solve(dt) {
      dt = dt || 0;
      nets.forEach(function (n) {
        // el petróleo: cada bomba llena su propio tanque y la red saca de ahí (hasta 1,5 veces lo que bombea si hay guardado)
        var oilPumps = n.pumps.filter(function (u) { return u.f === 'petroleo'; });
        oilPumps.forEach(function (u) { if (u.p >= 1) u.o = Math.min(PE_TANK, (u.o || 0) + PUMP_LS * dt); });
        var lq = n.lq, pumpSup = n.mix ? 0 : n.pumps.reduce(function (a, u) { return a + (u.f === 'petroleo' ? ((u.o || 0) > 0.01 ? PUMP_LS * 1.5 : 0) : PUMP_LS); }, 0), gasSup = n.mix ? 0 : n.rout.reduce(function (a, r) { return a + (r.k === 'gr' ? (r.gas > 0.01 ? GR_OUT : 0) : (r.gas > 0.01 ? GAS_OUT : 0)); }, 0);
        // el líquido avanza: se llenan las casillas cuyo tubo de atrás (hacia la bomba) ya está lleno; lo que entra se reparte entre las puntas que avanzan
        var fills = 0; if (lq && dt > 0 && pumpSup + gasSup > 0 && n.order) { var fr = []; for (var oi = 0; oi < n.order.length; oi++) { var tk = n.order[oi]; if ((fillOf[tk] || 0) >= 1) continue; var up = upOf[tk]; if (up == null || (fillOf[up] || 0) >= 1) fr.push(tk); }
          if (fr.length) { var spd = Math.min(LQ_SPD[lq] || 2, (pumpSup + gasSup) * (LQ_PF[lq] || 1) / (TILE_L * fr.length)) * dt; fr.forEach(function (tk) { fillOf[tk] = Math.min(1, (fillOf[tk] || 0) + spd); }); fills = fr.length; } }
        n.filling = fills;
        function reach(key) { var a = contactOf.get(key); if (!a) return false; for (var ci = 0; ci < a.length; ci++) if ((fillOf[a[ci]] || 0) >= 0.99) return true; return false; }
        var users = lq === 'agua' ? n.cranes.filter(function (c) { return c.active && reach('c' + c.id); }) : lq === 'grasa' ? n.cranes.filter(function (c) { return c.active && c.b && c.b.k === 'a' && reach('c' + c.id); }) : [], rIn = lq === 'petroleo' ? n.rin.filter(function (r) { return r.oil < RF_TANK - 0.01 && reach(r); }) : [], gIn = lq === 'gasolina' ? n.gs.filter(function (g) { return g.L < stCap(gsLen(g)) - 0.01 && reach(g); }) : [], sIn = lq === 'gasolina' && h.gasWant ? (n.sk || []).filter(function (o) { return h.gasWant(o) > 0.01 && reach(o); }) : [];
        var dem = users.length * (lq === 'grasa' ? GREASE_LS : CRANE_LS) + rIn.reduce(function (a, r) { return a + (r.k === 'ca' ? CA_IN * caSp(r) : r.k === 'gr' ? GR_IN : RF_IN); }, 0) + gIn.length * ST_IN + sIn.length * ST_IN, sup = pumpSup + gasSup;
        n.sup = sup; n.dem = dem; n.sat = dem ? Math.min(1, sup / dem) : 0; n.ex = 0; // ya no se derrama: la bomba saca solo lo que se usa n.users = users.length + rIn.length + gIn.length;
        if (oilPumps.length && lq === 'petroleo' && dem > 0) { var take = Math.min(pumpSup, dem) * dt, tot = oilPumps.reduce(function (a, u) { return a + (u.o || 0); }, 0); if (tot > 0) oilPumps.forEach(function (u) { u.o = Math.max(0, (u.o || 0) - take * (u.o || 0) / tot); }); }
        users.forEach(function (c) { boostOf[c.id] = 1 + (lq === 'grasa' ? GREASE_BOOST : BOOST) * n.sat; if (lq === 'grasa' && n.sat > 0) greaseOf[c.id] = n.sat; }); /* grasa: la grúa alta de titanio se mueve y baja la cuerda un 150% más rápido */
        n.cranes.forEach(function (c) { if (!users.includes(c)) boostOf[c.id] = 1; });
        rIn.forEach(function (r) { r.oil = Math.min(RF_TANK, r.oil + (r.k === 'ca' ? CA_IN * caSp(r) : r.k === 'gr' ? GR_IN : RF_IN) * n.sat * dt); });
        gIn.forEach(function (g) { g.L = Math.min(stCap(gsLen(g)), g.L + ST_IN * n.sat * dt); });
        sIn.forEach(function (o) { h.gasPut(o, ST_IN * n.sat * dt); });
        if (gasSup > 0 && dem > 0) { var used = Math.min(gasSup, dem) * dt, per = used / n.rout.length; n.rout.forEach(function (r) { r.gas = Math.max(0, r.gas - per); }); }
        // presión: más bombas = más fuerte; si piden más de lo que llega, baja. Con presión alta el líquido se ve bien; con baja, más transparente
        var pres = sup > 0 ? Math.max(0.12, Math.min(1, sup / (PUMP_LS * 2)) * (dem > sup ? sup / dem : 1) * Math.min(1, LQ_PF[lq] || 1)) : 0; /* lo denso va con menos presión */ n.pres = pres;
        n.tiles.forEach(function (t) { var fv = fillOf[t] || 0; flowOf[t] = fv > 0 ? Math.max(0.12, pres || 0.25) : 0; mvOf[t] = dem > 0 && fv >= 1; }); /* sin bomba, lo que quedó en el tubo se sigue viendo, quieto */
        n.ends = []; if (n.ex <= 0) return;
        // puntas abiertas: tubos con una sola unión (o ninguna) que no llegan a una grúa ni a una máquina
        n.tiles.forEach(function (t) { var p = P(t); if (conns(p[0], p[1]) <= 1 && !intakeAt(p[0], p[1])) n.ends.push(p); });
        if (!n.tiles.length) n.pumps.forEach(function (u) { var o = outlet(u); n.ends.push([o[0], o[1], u]); });
        else if (!n.ends.length) n.ends.push(outlet(n.pumps[0]).concat([n.pumps[0]]));
      });
    }
    // la salida de la bomba: al medio del lado de tierra (contrario al agua)
    function outlet(u) { var d = (u.r + 2) % 4; return d === 0 ? [u.x + 2, u.y] : d === 2 ? [u.x - 1, u.y] : d === 1 ? [u.x, u.y + 2] : [u.x, u.y - 1]; }
    function boost(id) { return boostOf[id] || 1; }

    // con energía la de caucho va el doble de rápido: entra a la red de energía como un consumidor más (por industry.js)
    function caPw(r) { if (!r._pw) Object.defineProperty(r, '_pw', { value: { t: 'grua', pwd: 1, p: 0 }, enumerable: false, writable: true }); return r._pw; }
    function caSat(r) { var q = r._pw; return q && q.net && q.p >= 1 ? q.net.sat || 0 : 0; }
    function caSp(r) { return 1 + caSat(r); }
    function pwList() { return F().rf.filter(function (r) { return r.k === 'ca' || r.k === 'gr'; }).map(function (r) { var q = caPw(r); q.p = r.p >= 1 ? 1 : 0; q.pcx = r.x + 1.5; q.pcy = r.y + 1.5; q.pwd = r.k === 'gr' ? (r.oil >= GR_OIL && (r.li || 0) >= GR_LI && r.gas <= GR_TANK - GR_N ? GR_PW : 0.05) : (r.t > 0 || r.oil >= CA_OIL ? 1 : 0.05); return q; }); }
    // el litio entra a la refinería de grasa por cinta (o con el dron que suelta en ella)
    function itemAccept(x, y, k) { if (k !== 'litio') return false; var r = rfAt(x, y); if (!r || r.k !== 'gr' || r.p < 1 || (r.li || 0) >= GR_LIMAX) return false; r.li = (r.li || 0) + 1; return true; }
    function updRef(r, dt) {
      if (r.k === 'gr') { // grasa: 2 L de petróleo + 1 litio → 2 L de grasa cada 5 s, solo con energía; sale por el tubo del frente
        var sg = caSat(r); if (r.oil >= GR_OIL && (r.li || 0) >= GR_LI && r.gas <= GR_TANK - GR_N && sg > 0) { r.t += dt * sg; if (r.t >= GR_T) { r.t = 0; r.oil -= GR_OIL; r.li -= GR_LI; r.gas += GR_N; } } else r.t = Math.max(0, r.t - dt); return; }
      if (r.k === 'ca') { // caucho: 2 L de petróleo → 3 caucho cada 3 s; sale por el frente y los costados
        if (r.oil >= CA_OIL && r.cau <= CA_CAU - CA_N) { r.t += dt * caSp(r); if (r.t >= CA_T) { r.t = 0; r.oil -= CA_OIL; r.cau += CA_N; } } else r.t = Math.max(0, r.t - dt);
        r.pt = (r.pt || 0) + dt; if (r.pt > 0.15 && r.cau >= 1) { r.pt = 0; var dirs = [r.r, (r.r + 1) % 4, (r.r + 3) % 4], k0 = (r.rr = ((r.rr || 0) + 1) % 3); for (var q = 0; q < 3; q++) { var d = dirs[(k0 + q) % 3], o = portOut(r.x, r.y, 3, 3, d); if (h.accept && h.accept(o[0], o[1], 'caucho', d)) { r.cau--; break; } } }
        return;
      }
      // de petróleo: sigue sacando gasolina aunque esté llena de caucho (el que sobra se pierde) — V0.7.24
      if (r.oil >= RF_OIL && r.gas <= RF_TANK - 1) { r.t += dt; if (r.t >= RF_T) { r.t = 0; r.oil -= RF_OIL; if (r.cau < RF_CAU) r.cau += 1; else r.lost = (r.lost || 0) + 1; r.gas += 1; } } else r.t = Math.max(0, r.t - dt);
      r.pt = (r.pt || 0) + dt; if (r.pt > 0.3 && r.cau >= 1) { r.pt = 0; [(r.r + 1) % 4, (r.r + 3) % 4].some(function (d) { var o = portOut(r.x, r.y, 3, 3, d); if (h.accept && h.accept(o[0], o[1], 'caucho', d)) { r.cau--; return true; } return false; }); }
    }
    // para los camiones: las casillas frente a los surtidores y cargar gasolina del tanque de esa estación
    function stations() { var o = []; F().gs.forEach(function (g) { if (g.p >= 1) gsSpots(g).forEach(function (sp) { o.push({ x: sp[0], y: sp[1], g: g }); }); }); return o; }
    function refuel(g, want) { var t = Math.min(want, g.L); g.L -= t; return t; }

    // ---- cada cuadro ----
    function update(dt, AM, ctx) {
      time += dt; var f = F(), pos = h.pos(), R = h.BUILD_RANGE, n = 0, dirty = false;
      bT += dt;
      if (bT > 0.1) { bT = 0; for (var k in f.p) { if (f.p[k] >= 1) continue; var p = P(k); if (Math.hypot(p[0] + 0.5 - pos.x, p[1] + 0.5 - pos.y) > R) continue; f.p[k] = 1; dirty = true; if (h.beam) h.beam(p[0] + 0.5, p[1] + 0.5); if (++n >= 3) break; } }
      f.pu.forEach(function (u) { if (u.p >= 1) return; if (Math.hypot(u.x + 1 - pos.x, u.y + 1 - pos.y) > R + 1) return; u.p = Math.min(1, u.p + dt * (globalThis.__exBM || 1) / 4); if (Math.random() < 0.3 && h.beam) h.beam(u.x + Math.random() * 2, u.y + Math.random() * 2); if (u.p >= 1) { dirty = true; h.toast(u.f === 'petroleo' ? 'Bomba de petróleo lista: lleva el petróleo con tubos hasta cualquier lado de una refinería, menos el frente.' : 'Bomba de agua lista: une tubos de vidrio desde su lado de tierra hasta la toma de agua de una grúa.'); h.save(); } });
      f.rf.forEach(function (r) { if (r.p < 1) { if (Math.hypot(r.x + 1.5 - pos.x, r.y + 1.5 - pos.y) < R + 1.5) { r.p = Math.min(1, r.p + dt * (globalThis.__exBM || 1) / 8); if (Math.random() < 0.3 && h.beam) h.beam(r.x + Math.random() * 3, r.y + Math.random() * 3); if (r.p >= 1) { if (r.k === 'ca' && h.markPw) h.markPw(); dirty = true; h.toast('Refinería lista.'); h.save(); } } } else updRef(r, dt); });
      f.gs.forEach(function (g) { if (g.p < 1 && Math.hypot(g.x + g.w / 2 - pos.x, g.y + g.h / 2 - pos.y) < R + 2) { g.p = Math.min(1, g.p + dt * (globalThis.__exBM || 1) / (4 + g.w * g.h * 0.4)); if (Math.random() < 0.3 && h.beam) h.beam(g.x + Math.random() * g.w, g.y + Math.random() * g.h); if (g.p >= 1) { dirty = true; h.toast('Estación de gasolina lista: los camiones vienen solos a cargar.'); h.save(); } } });
      nT -= dt; if (dirty || nT <= 0) { nT = 0.5; rebuild(); }
      solve(dt);
      updSpills(dt);
      draw(AM, ctx);
    }
    function updSpills(dt) {
      var want = {};
      nets.forEach(function (n) { if (!n.ex || !n.ends.length) return; var per = n.ex / n.ends.length; n.ends.forEach(function (e) { want[K(e[0], e[1])] = { x: e[0], y: e[1], v: per, u: e[2] || null, lq: n.lq }; }); });
      for (var k in want) { var w = want[k], s = spills[k] || (spills[k] = { x: w.x, y: w.y, a: 0 }); s.v = w.v; s.u = w.u; s.on = 1; s.lq = w.lq; }
      for (k in spills) { var sp = spills[k]; if (!want[k]) sp.on = 0; var tg = sp.on ? Math.min(1.5, 0.5 + sp.v * 1.6) : 0; sp.a += (tg - sp.a) * Math.min(1, dt * (sp.on ? 0.12 : 0.25)); if (!sp.on && sp.a < 0.03) delete spills[k];
        if (sp.on && Math.random() < dt * 14 * h.Q()) drops.push({ x: sp.x + 0.5 + (Math.random() - 0.5) * 0.2, y: sp.y + 0.5 + (Math.random() - 0.5) * 0.2, vx: (Math.random() - 0.5) * 0.8, vy: (Math.random() - 0.5) * 0.8, z: 0.35, vz: 0.4, t: 0 }); }
      for (var i = drops.length - 1; i >= 0; i--) { var d = drops[i]; d.t += dt; d.vz -= 3 * dt; d.z += d.vz * dt; d.x += d.vx * dt; d.y += d.vy * dt; if (d.z <= 0 || d.t > 1.2) drops.splice(i, 1); }
      if (drops.length > 160) drops.splice(0, drops.length - 160);
    }
    function inView(x, y, ctx, m) { return Math.abs(x - ctx.cam.x) < ctx.hw + (m || 2) && Math.abs(y - ctx.cam.y) < ctx.hh + (m || 2); }
    function draw(AM, ctx) {
      var f = F(), lo = h.low, hi = h.high, night = h.sun() < 0.35;
      // charcos debajo de todo
      for (var k in spills) { var s = spills[k]; if (!inView(s.x, s.y, ctx, 3)) continue; var cx = s.x + 0.5, cy = s.y + 0.5, a = s.a, sd = Math.abs(s.x * 73 + s.y * 37) % 7;
        // charco: mancha de agua irregular (dibujo), crece con lo que sobra
        var csz = 0.7 + a * 1.7, oilS = s.lq === 'petroleo'; quad(lo, cx + 0.05, cy + 0.1, csz, csz * 0.9, sd * 0.9, AM['charco' + (sd % 2)] || null, oilS ? 0.16 : 1, oilS ? 0.13 : 1, oilS ? 0.12 : 1, 0.95, AM.charco0 ? 0 : 7); if (oilS) continue;
        var rp = (time * 0.8 + (s.x * 0.37 + s.y * 0.61)) % 1; quad(lo, cx, cy, 0.25 + rp * (0.5 + a), 0.25 + rp * (0.42 + a * 0.8), 0, null, 0.8, 0.92, 1, 0.4 * (1 - rp), 5);
        if (s.on) { var sw = 0.08 + 0.04 * Math.sin(time * 20 + s.x); quad(lo, cx, cy - 0.05, sw, 0.3, 0, null, 0.55, 0.78, 1, 0.8, 3); } }
      // tubos de vidrio con anillos de hierro; con agua se ve el agua corriendo adentro
      for (k in f.p) { var p = P(k), x = p[0] + 0.5, y = p[1] + 0.5; if (!inView(x, y, ctx, 1)) continue; var b = f.p[k] >= 1, fl = flowOf[k] || 0, any = false;
        var ee = f.e[k]; if (ee) { var tx2 = p[0] + DIRV[ee.d][0] * ee.n + 0.5, ty2 = p[1] + DIRV[ee.d][1] * ee.n + 0.5; quad(lo, x + 0.18, y + 0.26, 0.62, 0.62, 0, null, 0, 0, 0, 0.3, 7); quad(lo, x, y, 0.6, 0.6, 0, AM.tuboP, b ? 1 : 0.35, b ? 1 : 0.75, 1, b ? 1 : 0.5, b ? 0 : 4);
          if (ee.d < 2) { var ang3 = ee.d * Math.PI / 2, mx = (x + tx2) / 2, my = (y + ty2) / 2, L3 = ee.n; quad(lo, mx + 0.22, my + 0.34, ee.d ? 0.4 : L3, ee.d ? L3 : 0.4, 0, null, 0, 0, 0, 0.28, 7);
            for (var s3 = 0; s3 < L3; s3++) { var sx = x + DIRV[ee.d][0] * (s3 + 0.5), sy = y + DIRV[ee.d][1] * (s3 + 0.5); quad(hi, sx, sy, 1.03, 1.0, ang3, AM.tuboB, b ? 1 : 0.35, b ? 1 : 0.75, 1, b ? 1 : 0.5, b ? 0 : 4); if (b && fl > 0) { var LC3 = LQ[lqOf[k]] || LQ.agua, HL3 = lqHi(lqOf[k]); quad(hi, sx, sy, 1.02, 0.32, ang3, null, LC3[0], LC3[1], LC3[2], 0.15 + 0.75 * fl, 3); var ph2 = (time * lqSp(k, fl) + s3 * 0.5) % 1; quad(hi, sx + DIRV[ee.d][0] * (ph2 - 0.5), sy + DIRV[ee.d][1] * (ph2 - 0.5), 0.16, 0.07, ang3, null, HL3[0], HL3[1], HL3[2], 0.25 + 0.6 * fl, 3); } } } }
        var D = []; for (var d = 0; d < 4; d++) { if (ee && ee.d === d) continue; var nx2 = p[0] + DIRV[d][0], ny2 = p[1] + DIRV[d][1]; if (b ? linkTo(p[0], p[1], d) : (pipe(nx2, ny2) >= 0 || (pumpAt(nx2, ny2) && !h.wet(nx2, ny2)) || machAt(nx2, ny2))) D.push(d); }
        var gr = b ? 1 : 0.35, gg = b ? 1 : 0.75, ga = b ? 1 : 0.5, gk = b ? 0 : 4, straight = D.length === 2 && (D[0] + 2) % 4 === D[1];
        if (ee) D.push(ee.d); // la punta del tubo elevado sube desde su pata
        // el vidrio: un tramo entero si va derecho; si dobla o se reparte, brazos y una unión redonda con bandas de hierro
        if (straight) quad(lo, x, y, 1.03, 1.0, D[0] % 2 ? Math.PI / 2 : 0, AM.tuboB, gr, gg, 1, ga, gk);
        else { D.forEach(function (dd2) { quad(lo, x + DIRV[dd2][0] * 0.26, y + DIRV[dd2][1] * 0.26, 0.54, 1.0, dd2 * Math.PI / 2, AM.tuboB, gr, gg, 1, ga, gk); });
          quad(lo, x, y, 0.55, 0.55, 0, AM.tuboK, gr, gg, 1, ga, gk);
          if (!D.length) quad(lo, x, y, 0.8, 1.0, 0, AM.tuboB, gr, gg, 1, ga, gk); }
        // el tubo se alarga hasta debajo de la bomba o la máquina de al lado (que se dibuja encima)
        if (b) D.forEach(function (dd2) { if (ee && dd2 === ee.d) return; var nx3 = p[0] + DIRV[dd2][0], ny3 = p[1] + DIRV[dd2][1]; if (pipe(nx3, ny3) >= 0) return; if (!(pumpAt(nx3, ny3) || machAt(nx3, ny3))) return; quad(lo, x + DIRV[dd2][0] * 0.78, y + DIRV[dd2][1] * 0.78, 0.6, 1.0, dd2 * Math.PI / 2, AM.tuboB, 1, 1, 1, 1, 0); });
        // el líquido adentro, encima del vidrio: más fuerte con más presión, más transparente con poca; brillos que corren si alguien lo usa
        if (b && fl > 0) { var fv0 = fillOf[k] === undefined ? 1 : fillOf[k], wa = (lqOf[k] === 'grasa' || lqOf[k] === 'petroleo' ? 0.9 : 0.15 + 0.75 * fl) * (fv0 < 1 ? 0.55 + 0.45 * fv0 : 1), /* lo espeso se ve lleno y opaco aunque vaya con poca presión */ LC = LQ[lqOf[k]] || LQ.agua, HL = lqHi(lqOf[k]), sp2 = lqSp(k, fl);
          if (straight) { var A2 = D[0] % 2 ? Math.PI / 2 : 0, dd = D[0] % 2 ? [0, 1] : [1, 0], fs = nDist(p[0], p[1], D[0]) < nDist(p[0], p[1], (D[0] + 2) % 4) ? -1 : 1; dd = [dd[0] * fs, dd[1] * fs]; if (fv0 >= 1) quad(lo, x, y, 1.02, 0.32, A2, null, LC[0], LC[1], LC[2], wa, 3); else { var cb = (1 - fv0) * 0.51; quad(lo, x - dd[0] * cb, y - dd[1] * cb, (dd[0] ? 1.02 * fv0 : 0.32), (dd[0] ? 0.32 : 1.02 * fv0), 0, null, LC[0], LC[1], LC[2], wa, 3); quad(lo, x - dd[0] * cb + dd[0] * 0.51 * fv0, y - dd[1] * cb + dd[1] * 0.51 * fv0, dd[0] ? 0.08 : 0.3, dd[0] ? 0.3 : 0.08, 0, null, HL[0], HL[1], HL[2], 0.7, 3); } /* el frente del líquido avanzando */ for (var q2 = 0; q2 < (fv0 >= 1 ? 2 : 0); q2++) { var ph = (((time * sp2 + (p[0] + p[1]) * 0.5 + q2 * 0.5) % 1) - 0.5) * 0.82; /* sin pasarse del tubo: antes asomaba una rayita en las puntas */ quad(lo, x + dd[0] * ph, y + dd[1] * ph, 0.18, 0.07, A2, null, HL[0], HL[1], HL[2], 0.25 + 0.6 * fl, 3); } }
          else { D.forEach(function (dd2) { quad(lo, x + DIRV[dd2][0] * 0.26, y + DIRV[dd2][1] * 0.26, 0.54, 0.32, dd2 * Math.PI / 2, null, LC[0], LC[1], LC[2], wa, 3); var ph4 = (time * sp2 + (p[0] + p[1]) * 0.37) % 1, inA = nDist(p[0], p[1], dd2) < (distOf[k] === undefined ? 1e6 : distOf[k]), pp = inA ? 0.43 - 0.38 * ph4 : 0.05 + 0.38 * ph4; quad(lo, x + DIRV[dd2][0] * pp, y + DIRV[dd2][1] * pp, 0.14, 0.07, dd2 * Math.PI / 2, null, HL[0], HL[1], HL[2], (0.25 + 0.6 * fl) * (inA ? Math.min(1, ph4 * 3) : 1 - ph4), 3); }); quad(lo, x, y, 0.4, 0.4, 0, null, LC[0], LC[1], LC[2], wa, 7); }
          D.forEach(function (dd2) { if (ee && dd2 === ee.d) return; var nx3 = p[0] + DIRV[dd2][0], ny3 = p[1] + DIRV[dd2][1]; if (pipe(nx3, ny3) < 0 && (pumpAt(nx3, ny3) || machAt(nx3, ny3))) quad(lo, x + DIRV[dd2][0] * 0.75, y + DIRV[dd2][1] * 0.75, 0.5, 0.32, dd2 * Math.PI / 2, null, LC[0], LC[1], LC[2], wa, 3); });
          // reflejo del vidrio por encima del líquido
          if (straight) quad(lo, x - (D[0] % 2 ? 0.09 : 0), y - (D[0] % 2 ? 0 : 0.09), D[0] % 2 ? 0.04 : 1.0, D[0] % 2 ? 1.0 : 0.04, 0, null, 1, 1, 1, 0.35, 3); }
        if (b && !straight) D.forEach(function (dd2) { quad(lo, x + DIRV[dd2][0] * 0.3, y + DIRV[dd2][1] * 0.3, 0.3, 0.62, dd2 * Math.PI / 2, AM.tuboA, 1, 1, 1, 1, 0); });
        // punta abierta: banda de hierro al final
        if (b && D.length === 1 && !ee) { var de = (D[0] + 2) % 4; quad(lo, x + DIRV[de][0] * 0.02, y + DIRV[de][1] * 0.02, 0.3, 0.62, D[0] * Math.PI / 2, AM.tuboA, 1, 1, 1, 1, 0); }
      }
      // bombas
      f.pu.forEach(function (u) { if (!inView(u.x + 1, u.y + 1, ctx, 3)) return; var ang = u.r * Math.PI / 2, ca = Math.cos(ang), sa = Math.sin(ang), cx = u.x + 1, cy = u.y + 1, built = u.p >= 1;
        var spk = u.f === 'petroleo' ? 'bombaPe' : 'bombaAg'; for (var j = 0; j < 2; j++) for (var i = 0; i < 2; i++) { var ox = i - 0.5, oy = j - 0.5, rx = ox * ca - oy * sa, ry = ox * sa + oy * ca; if (built) quad(lo, cx + rx, cy + ry, 1.01, 1.01, ang, AM[spk + i + j], 1, 1, 1, 1, 0); else quad(lo, cx + rx, cy + ry, 1, 1, ang, AM[spk + i + j], 0.35, 0.75, 1, 0.5, 4); }
        if (u.f === 'petroleo' && built && (u.o || 0) >= PE_TANK - 0.05) { var nu = netOf(u); if (nu && nu.tiles.length && !nu.dem && nu.gs.length) warnAt(AM, cx, u.y - 0.4); }
        if (u.f === 'petroleo') { if (built) { var onP = (u.o || 0) < PE_TANK - 0.05; /* bombea mientras le quede lugar en el tanque */ quad(lo, cx + 0.53, cy, 0.42, 0.42, onP ? time * 2.4 : 0.6, AM.bombaPeK, 1, 1, 1, 1, 0); var bob = onP ? Math.sin(time * 2.4) * 0.03 : 0; quad(lo, cx - 0.62 + bob, cy, 0.18, 0.4, 0, null, 0.85, 0.66, 0.16, 1, 3); if (night) quad(hi, cx, cy, 0.9, 0.9, 0, AM.brillo, 1, 0.8, 0.45, 0.25, 1); } else { quad(h.high, cx, u.y - 0.35, 1.6, 0.14, 0, null, 0.15, 0.15, 0.17, 0.8, 3); quad(h.high, cx - 0.8 + 0.8 * u.p, u.y - 0.35, 1.6 * u.p, 0.14, 0, null, 0.4, 1, 0.5, 0.95, 3); } if (sel === u) h.outline({ x0: u.x - 0.05, y0: u.y - 0.05, w: 2.1, h: 2.1 }); return; }
        if (built) { var on = nets.some(function (n) { return n.pumps.indexOf(u) >= 0 && n.sup > 0 && n.dem > 0; }); var wx = cx + ca * 1.05, wy = cy + sa * 1.05, sw = Math.sin(time * 5 + u.x) * 0.5 + 0.5;
          quad(lo, cx, cy, 1.15, 1.15, on ? time * 3.2 : 0.3, AM.bombaRot, 1, 1, 1, 1, 0); if (on) quad(lo, cx, cy, 1.4, 1.4, 0, null, 0.45, 0.75, 1, 0.12 + 0.08 * Math.sin(time * 4), 7);
          if (on) { for (var rq = 0; rq < 3; rq++) { var ph3 = (time * 0.9 + rq / 3) % 1; quad(lo, wx + ca * ph3 * 0.3 + (rq - 1) * sa * 0.25, wy + sa * ph3 * 0.3 + (rq - 1) * ca * 0.25, 0.16, 0.06, ang + Math.PI / 2, null, 0.85, 0.95, 1, 0.5 * (1 - ph3), 3); } }
          if (night) quad(hi, cx, cy, 0.9, 0.9, 0, AM.brillo, 0.6, 0.85, 1, 0.3, 1); }
        else { quad(h.high, cx, u.y - 0.35, 1.6, 0.14, 0, null, 0.15, 0.15, 0.17, 0.8, 3); quad(h.high, cx - 0.8 + 0.8 * u.p, u.y - 0.35, 1.6 * u.p, 0.14, 0, null, 0.4, 1, 0.5, 0.95, 3); }
        if (sel === u) h.outline({ x0: u.x - 0.05, y0: u.y - 0.05, w: 2.1, h: 2.1 }); });
      drawMach(AM, ctx, night);
      if (ePend) quad(hi, ePend[0] + 0.5, ePend[1] + 0.5, 0.9, 0.9, 0, null, 0.35, 0.75, 1, 0.8, 5);
      // gotas
      drops.forEach(function (d) { quad(hi, d.x, d.y - d.z, 0.08, 0.1, 0, null, 0.55, 0.8, 1, 0.85, 7); });
    }
    // aviso rojo que parpadea: algo está mal conectado (toca para ver qué)
    function warnAt(AM, x, y) { var on = Math.sin(time * 5) > -0.3; quad(h.high, x, y, 0.62, 0.62, 0, null, 0.1, 0.1, 0.12, 0.85, 7); quad(h.high, x, y, 0.5, 0.5, 0, null, on ? 1 : 0.6, on ? 0.25 : 0.15, on ? 0.2 : 0.12, 1, 7); quad(h.high, x, y - 0.06, 0.07, 0.2, 0, null, 1, 1, 1, 1, 3); quad(h.high, x, y + 0.12, 0.07, 0.07, 0, null, 1, 1, 1, 1, 3); }
    function lqSp(k, fl) { return mvOf[k] ? 0.6 + 2.2 * fl : 0.15; }
    function bar(x, y, w, v, col) { quad(h.high, x, y, w, 0.12, 0, null, 0.15, 0.15, 0.17, 0.8, 3); quad(h.high, x - w / 2 + w * v / 2, y, w * v, 0.12, 0, null, col[0], col[1], col[2], 0.95, 3); }
    function drawMach(AM, ctx, night) {
      var f = F(), lo = h.low, hi = h.high;
      f.rf.forEach(function (r) { var cx = r.x + 1.5, cy = r.y + 1.5; if (!inView(cx, cy, ctx, 3)) return; var built = r.p >= 1, ang = r.r * Math.PI / 2, ca = Math.cos(ang), sa = Math.sin(ang);
        quad(lo, cx + 0.25, cy + 0.35, 3.1, 3.1, 0, AM.sombra, 0, 0, 0, 0.35, 0);
        for (var j = 0; j < 2; j++) for (var i = 0; i < 2; i++) { var ox = (i - 0.5) * 1.5, oy = (j - 0.5) * 1.5, rx = ox * ca - oy * sa, ry = ox * sa + oy * ca; quad(lo, cx + rx, cy + ry, 1.51, 1.51, ang, AM[(r.k === 'ca' ? 'refCa' : r.k === 'gr' ? 'refGr' : 'refPe') + i + j], built ? 1 : 0.35, built ? 1 : 0.75, 1, built ? 1 : 0.5, built ? 0 : 4); }
        // flechas de los puertos: negra entra (atrás), amarilla sale (adelante)
        var bi = rfIn(r), go = rfGas(r); quad(lo, bi[0] + 0.5, bi[1] + 0.5, 0.42, 0.42, ang, AM.flechaP, 0.12, 0.1, 0.09, 0.9, 0); if (r.k === 'ca') quad(lo, go[0] + 0.5, go[1] + 0.5, 0.42, 0.42, ang, AM.flechaP, 0.45, 0.32, 0.2, 0.9, 0); else if (r.k === 'gr') quad(lo, go[0] + 0.5, go[1] + 0.5, 0.42, 0.42, ang, AM.flechaP, 0.85, 0.12, 0.08, 0.95, 0); else quad(lo, go[0] + 0.5, go[1] + 0.5, 0.42, 0.42, ang, AM.flechaP, 1, 0.75, 0.2, 0.9, 0);
        if (built) { var on = r.t > 0; var fx = cx + 1.08 * ca - 1.08 * sa, fy = cy + 1.08 * sa + 1.08 * ca; if (on && r.k === 'gr') { var fg2 = 0.5 + 0.12 * Math.sin(time * 7 + r.x); quad(hi, cx - 0.32 * ca, cy - 0.32 * sa, 1.3, 1.3, 0, AM.brillo, 1, 0.25, 0.1, 0.35 * fg2, 1); } /* la olla de grasa al rojo */ if (on && r.k !== 'ca' && r.k !== 'gr') { var fl2 = 0.22 + 0.08 * Math.sin(time * 13 + r.x); quad(hi, fx, fy, fl2, fl2, 0, null, 1, 0.6, 0.15, 0.95, 7); quad(hi, fx, fy, 0.9, 0.9, 0, AM.brillo, 1, 0.6, 0.2, 0.4, 1); }
          if (on && Math.sin(time * 1.3 + r.y) > 0.6) quad(hi, cx - 0.3, cy - 1.6 - ((time * 0.5) % 1) * 0.6, 0.4, 0.4, 0, null, 0.5, 0.5, 0.52, 0.25, 7);
          if (r.k === 'gr') { if (sel === r || r.oil < GR_OIL || (r.li || 0) < GR_LI || caSat(r) <= 0) { bar(cx, r.y - 0.35, 2.4, r.oil / RF_TANK, [0.35, 0.3, 0.28]); bar(cx, r.y - 0.55, 2.4, (r.li || 0) / GR_LIMAX, [0.75, 0.82, 0.95]); bar(cx, r.y - 0.75, 2.4, r.gas / GR_TANK, [0.85, 0.12, 0.08]); } }
          else if (r.k === 'ca') { if (sel === r || r.oil < CA_OIL || r.cau > CA_CAU - CA_N) { bar(cx, r.y - 0.35, 2.4, r.oil / RF_TANK, [0.35, 0.3, 0.28]); bar(cx, r.y - 0.55, 2.4, r.cau / CA_CAU, [0.45, 0.32, 0.2]); } } else if (sel === r || r.oil < RF_OIL || r.cau >= RF_CAU) { bar(cx, r.y - 0.35, 2.4, r.oil / RF_TANK, [0.35, 0.3, 0.28]); bar(cx, r.y - 0.55, 2.4, r.gas / RF_TANK, [1, 0.75, 0.2]); } }
        else bar(cx, r.y - 0.35, 2.4, r.p, [0.4, 1, 0.5]);
        if (sel === r) h.outline({ x0: r.x - 0.05, y0: r.y - 0.05, w: 3.1, h: 3.1 }); });
      f.gs.forEach(function (g) { if (!inView(g.x + g.w / 2, g.y + g.h / 2, ctx, 4)) return; drawStation(AM, g, g.p >= 1 ? 0 : 4); if (g.p >= 1 && nets.some(function (n) { return n.lq === 'petroleo' && n.gs.indexOf(g) >= 0; })) warnAt(AM, g.x + g.w / 2, g.y - 0.5); if (g.p < 1) bar(g.x + g.w / 2, g.y - 0.35, g.w * 0.8, g.p, [0.4, 1, 0.5]); if (sel === g) h.outline({ x0: g.x - 0.05, y0: g.y - 0.05, w: g.w + 0.1, h: g.h + 0.1 }); });
      if (gPend && gPend.g) { var gg = gPend.g; drawStation(AM, { x: gg.x, y: gg.y, w: gg.w, h: gg.h, r: gg.r, L: 0, p: 0 }, 4); h.outline({ x0: gg.x, y0: gg.y, w: gg.w, h: gg.h }, gPend.why ? [1, 0.35, 0.3] : [0.35, 0.75, 1]); }
      else if (gPend) quad(lo, gPend.a[0] + 0.5, gPend.a[1] + 0.5, 1, 1, 0, null, 0.35, 0.75, 1, 0.5, 5);
    }
    // estación: piso, fila del tanque (atrás) y fila de surtidores (adelante); reja a los costados y atrás; bordillo con franjas al frente
    function drawStation(AM, g, k) {
      var lo = h.low, L = gsLen(g), ang = (g.r - 1) * Math.PI / 2, ca = Math.cos(ang), sa = Math.sin(ang), cx = g.x + g.w / 2, cy = g.y + g.h / 2, gh = k === 4, tc = gh ? [0.35, 0.75, 1] : [1, 1, 1], al = gh ? 0.5 : 1;
      function W(u, v) { return [cx + u * ca - v * sa, cy + u * sa + v * ca]; } // u: a lo largo (izq → der), v: fondo (-1 atrás, +1 adelante)
      function Q(u, v, w, hh, sp, a2) { var p = W(u, v); quad(lo, p[0], p[1], w, hh, ang + (a2 || 0), sp, tc[0], tc[1], tc[2], al, k); }
      for (var i = 0; i < L; i++) { var u = i - L / 2 + 0.5; Q(u, -0.5, 1.02, 1.02, AM.gsPiso); Q(u, 0.5, 1.02, 1.02, AM.gsPiso); Q(u, -0.5, 1.02, 0.9, i === 0 || i === L - 1 ? AM.gsTanqueF : AM.gsTanque, i === 0 ? Math.PI : 0); }
      var n = stPumps(L); for (var j = 0; j < n; j++) { var off = Math.floor((j + 0.5) * L / n); Q(off - L / 2 + 0.5, 0.45, 0.9, 0.9, AM.gsSurt); }
      for (i = 0; i < L; i++) Q(i - L / 2 + 0.5, -0.98, 1.02, 0.3, AM.gsReja);
      Q(-L / 2 + 0.02, 0, 2.02, 0.3, AM.gsReja, Math.PI / 2); Q(L / 2 - 0.02, 0, 2.02, 0.3, AM.gsReja, Math.PI / 2);
      [[-L / 2, -1], [L / 2, -1], [-L / 2, 1], [L / 2, 1]].forEach(function (q) { Q(q[0], q[1] * 0.98, 0.26, 0.26, AM.gsPoste); });
      if (!gh) { for (i = 0; i < L * 6; i++) { var p2 = W(-L / 2 + (i + 0.5) / 6, 1.06); quad(lo, p2[0], p2[1], 1 / 6 * 1.02, 1 / 6 * 1.02, 0, AM.czRaya, 1, 1, 1, 1, 0); }
        // cuánta gasolina queda: barra ámbar sobre el tanque
        var cap = stCap(L), v = g.L / cap, pb = W(0, -0.5); quad(lo, pb[0], pb[1], (g.r % 2 ? L * 0.7 : 0.1), (g.r % 2 ? 0.1 : L * 0.7), 0, null, 0.2, 0.2, 0.22, 0.85, 3);
        var p3 = W(-L * 0.35 + L * 0.35 * v, -0.5); quad(lo, p3[0], p3[1], (g.r % 2 ? L * 0.7 * v : 0.1), (g.r % 2 ? 0.1 : L * 0.7 * v), 0, null, 1, 0.72, 0.18, 0.95, 3); }
    }

    // la toma de agua de cada grúa (en la punta de su riel, del lado de la tolva): se dibuja encima de la grúa
    function drawTop(AM, ctx) {
      h.intakes().forEach(function (I) { if (!inView(I.x, I.y, ctx, 2)) return; var lo = h.low, x = I.x + 0.5, y = I.y + 0.5, d = I.d, ang = d * Math.PI / 2, con = pipe(I.px, I.py) >= 1; if (!con && !I.opt) for (var k5 = 0; k5 < 4; k5++) if (pipe(I.x + DIRV[k5][0], I.y + DIRV[k5][1]) >= 1) { d = k5; ang = d * Math.PI / 2; con = true; break; } var w = con && (boostOf[I.id] || 1) > 1; if (I.opt && !con) return;
        quad(lo, x + DIRV[d][0] * 0.3, y + DIRV[d][1] * 0.3, 0.5, 0.5, ang, AM.tuboB, 1, 1, 1, 1, 0);
        quad(lo, x, y, 0.86, 0.86, ang, AM.tomaAg, 1, 1, 1, 1, 0);
        if (w) { var gI = greaseOf[I.id] > 0; quad(lo, x, y, 0.2, 0.2, 0, null, gI ? 0.85 : 0.3, gI ? 0.12 : 0.6, gI ? 0.08 : 0.95, 0.6 + 0.3 * Math.sin(time * 6), 7); } }); /* luz roja con grasa, azul con agua */
    }
    // ---- tarjetas ----
    function netOf(u) { for (var i = 0; i < nets.length; i++) if (nets[i].pumps.indexOf(u) >= 0) return nets[i]; return null; }
    function card(t) {
      if (t === 'tubo') return { t: 'TUBO DE VIDRIO', l: ['Cada casilla: ' + h.costTxt(C_TUBO) + '. El vidrio sale del horno: 2 arena → 1 vidrio.', 'Toca o mantén apretado y arrastra para tender el tubo. Se une solo con los tubos de al lado, con la bomba y con la toma de agua de las grúas.', 'Si el tubo no llega a nada, el agua se derrama por la punta.'], b: [['LISTO', function () { h.setTool(null); }]] };
      if (t === 'tuboE') return { t: 'TUBO ELEVADO' + (ePend ? ' · OTRA PUNTA' : ''), l: ['Pasa por arriba de muros, cintas, tubos y otras cosas: hasta ' + (SPAN - 1) + ' casillas entre las dos puntas.', 'Cuesta ' + h.costTxt({ vidrio: C_TUBOE.vidrio * 2, hierro: C_TUBOE.hierro * 2 }) + ' (las dos puntas con sus patas).', ePend ? 'Ahora toca la otra punta, en la misma fila o columna.' : 'Toca donde va la primera punta.'], b: [['LISTO', function () { h.setTool(null); }]] };
      if (t === 'bombaPe') return { t: 'BOMBA DE PETRÓLEO', l: ['Cuesta ' + h.costTxt(C_BOMBAPE) + '. Saca ' + fmtL(PUMP_LS) + ' de petróleo.', 'Va encima de una poza de petróleo (las manchas negras brillantes): 2 x 2, con al menos la mitad sobre el petróleo. Toca la poza.', 'Lleva el petróleo con tubos de vidrio hasta la refinería. Cada red lleva un solo líquido.'], b: [['LISTO', function () { h.setTool(null); }]] };
      if (t === 'refPe') return { t: 'REFINERÍA DE PETRÓLEO', l: ['Cuesta ' + h.costTxt(C_REF) + '. Es de 3 x 3.', 'Entra petróleo por un tubo pegado a cualquier lado menos el frente: ' + RF_OIL + ' L → 1 caucho + 1 L de gasolina cada ' + RF_T + ' s.', 'La gasolina sale por delante (flecha amarilla) hacia la estación; el caucho sale por los costados a una cinta o al núcleo.'], b: [['LISTO', function () { h.setTool(null); }]] };
      if (t === 'estGas') { if (gPend && gPend.g) { var L0 = gsLen(gPend.g), c0 = stCost(L0); return { t: 'ESTACIÓN DE GASOLINA · ' + L0 + ' DE LARGO', l: [gPend.why || stPumps(L0) + ' surtidor' + (stPumps(L0) === 1 ? '' : 'es') + ' y tanque de ' + stCap(L0) + ' L. Los surtidores miran a la pista.', 'Cuesta ' + h.costTxt(c0) + '.'], b: [['GIRAR', function () { var g0 = gPend.g; g0.r = g0.w === g0.h ? (g0.r + 1) % 4 : (g0.w > g0.h ? (g0.r === 1 ? 3 : 1) : (g0.r === 0 ? 2 : 0)); gPend.why = gsWhy(g0); }], ['✓', gsConfirm, !!gPend.why || !h.payable(c0), 'prim'], ['CANCELAR', function () { gPend = null; }]] }; }
        return { t: 'ESTACIÓN DE GASOLINA', l: ['Toca dos esquinas: 2 casillas de fondo y de ' + ST_MIN + ' a ' + ST_MAX + ' de largo. Más larga = más surtidores y más tanque, pero cuesta más.', 'Ponla con los surtidores mirando a una pista. Llévale gasolina desde la refinería con un tubo por atrás o por un lado.', 'Los camiones vienen solos a cargar cuando les queda poca.'], b: [['LISTO', function () { gPend = null; h.setTool(null); }]] }; }
      if (t === 'refGr') return { t: 'REFINERÍA DE GRASA', l: ['Cuesta ' + h.costTxt(C_RGR) + '. Es de 3 x 3 y necesita ' + GR_PW + ' de energía.', 'N1 - [' + GR_OIL + ' L de Petróleo + ' + GR_LI + ' Litio] = ' + GR_N + ' L de Grasa de alta temperatura, cada ' + GR_T + ' s. Saca del petróleo lo que necesita y lo mezcla con el litio.', 'El petróleo entra por un tubo y el litio por una cinta, por cualquier lado menos el frente. La grasa roja sale por el tubo del frente: es espesa y avanza lento.', 'Con grasa, la grúa alta de titanio se mueve y baja la cuerda un 150% más rápido, pero gasta un 50% más de energía.'], b: [['LISTO', function () { h.setTool(null); }]] };
      if (sel && sel.oil !== undefined && sel.k === 'gr') { var rgS = sel, lgS = []; if (rgS.p < 1) lgS.push('Armándose: ' + Math.round(rgS.p * 100) + '%. Acerca el dron.'); else { var sgS = caSat(rgS); lgS.push('N1 - [' + GR_OIL + ' L de Petróleo + ' + GR_LI + ' Litio] = ' + GR_N + ' L de Grasa, cada ' + GR_T + ' s.'); lgS.push('Petróleo: ' + Math.round(rgS.oil * 10) / 10 + ' de ' + RF_TANK + ' L · litio: ' + (rgS.li || 0) + ' de ' + GR_LIMAX + ' · grasa: ' + Math.round(rgS.gas * 10) / 10 + ' de ' + GR_TANK + ' L.');
          lgS.push(sgS <= 0 ? 'Sin energía: está parada. Conéctala con un nodo.' : rgS.t > 0 ? 'Calentando y mezclando la grasa.' : rgS.oil < GR_OIL ? 'Esperando petróleo: pega un tubo a cualquier lado menos el frente.' : (rgS.li || 0) < GR_LI ? 'Esperando litio: llévalo con una cinta a cualquier lado menos el frente.' : rgS.gas > GR_TANK - GR_N ? 'Llena de grasa: une un tubo del frente hasta la toma de una grúa alta de titanio.' : 'Lista.'); }
        return { t: 'REFINERÍA DE GRASA', l: lgS, b: [['GIRAR', function () { rgS.r = (rgS.r + 1) % 4; nT = 0; h.save(); }], ['QUITAR', function () { var f = F(), i = f.rf.indexOf(rgS); if (i >= 0) { f.rf.splice(i, 1); h.refund(C_RGR); if (rgS.li && h.give) h.give('litio', rgS.li); } sel = null; nT = 0; h.save(); }, false, 'danger'], ['CERRAR', function () { sel = null; }]] }; }
      if (t === 'refCa') return { t: 'REFINERÍA DE CAUCHO', l: ['Cuesta ' + h.costTxt(C_RCA) + '. Es de 3 x 3.', 'N1 - [' + CA_OIL + ' L de Petróleo] = ' + CA_N + ' Caucho, cada ' + CA_T + ' s (unas 4 veces más caucho que la refinería de petróleo). No saca gasolina.', 'Funciona sin energía; conectada a la energía con un nodo va el doble de rápido.', 'El petróleo entra por un tubo pegado a cualquier lado menos el frente; el caucho sale a cintas por el frente y los costados.'], b: [['LISTO', function () { h.setTool(null); }]] };
      if (sel && sel.oil !== undefined && sel.k === 'ca') { var rc = sel, lc = []; if (rc.p < 1) lc.push('Armándose: ' + Math.round(rc.p * 100) + '%. Acerca el dron.'); else { var cs = caSat(rc); lc.push('N1 - [' + CA_OIL + ' L de Petróleo] = ' + CA_N + ' Caucho, cada ' + (Math.round(CA_T / (1 + cs) * 10) / 10) + ' s.'); lc.push(cs >= 0.99 ? 'Con energía: va el doble de rápido.' : cs > 0 ? 'Con poca energía (' + Math.round(cs * 100) + '%): va un poco más rápido.' : 'Sin energía: va a velocidad normal. Conéctala con un nodo para que vaya el doble de rápido.'); lc.push('Petróleo: ' + Math.round(rc.oil * 10) / 10 + ' de ' + RF_TANK + ' L · caucho adentro: ' + rc.cau + ' de ' + CA_CAU + '.'); lc.push(rc.t > 0 ? 'Haciendo caucho.' : rc.oil < CA_OIL ? 'Esperando petróleo: pega un tubo a cualquier lado menos el frente.' : 'Llena de caucho: pon una cinta al frente o a un costado, o sácalo.'); }
        return { t: 'REFINERÍA DE CAUCHO', l: lc, b: [['GIRAR', function () { rc.r = (rc.r + 1) % 4; nT = 0; h.save(); }], ['SACAR CAUCHO', function () { if (!rc.cau) return; h.give && h.give('caucho', rc.cau); rc.cau = 0; h.save(); }, !rc.cau], ['QUITAR', function () { var f = F(), i = f.rf.indexOf(rc); if (i >= 0) { f.rf.splice(i, 1); h.refund(C_RCA); if (rc.cau && h.give) h.give('caucho', rc.cau); } sel = null; nT = 0; h.save(); }, false, 'danger'], ['CERRAR', function () { sel = null; }]] }; }
      if (sel && sel.oil !== undefined) { var r = sel, lr = []; if (r.p < 1) lr.push('Armándose: ' + Math.round(r.p * 100) + '%. Acerca el dron.'); else { lr.push('Petróleo: ' + Math.round(r.oil * 10) / 10 + ' de ' + RF_TANK + ' L · gasolina: ' + Math.round(r.gas * 10) / 10 + ' L · caucho adentro: ' + r.cau + '.'); lr.push(r.t > 0 ? 'Refinando.' : r.oil < RF_OIL ? 'Esperando petróleo: pega un tubo a cualquier lado menos el frente.' : 'Llena de gasolina: llévala a una estación por delante (flecha amarilla).'); if (r.cau >= RF_CAU) lr.push('Llena de caucho: sigue sacando gasolina, pero el caucho que sobra se pierde. Pon una cinta a un costado o sácalo.'); }
        return { t: 'REFINERÍA DE PETRÓLEO', l: lr, b: [['GIRAR', function () { r.r = (r.r + 1) % 4; nT = 0; h.save(); }], ['SACAR CAUCHO', function () { if (!r.cau) return; h.give && h.give('caucho', r.cau); r.cau = 0; h.save(); }, !r.cau], ['QUITAR', function () { var f = F(), i = f.rf.indexOf(r); if (i >= 0) { f.rf.splice(i, 1); h.refund(C_REF); if (r.cau && h.give) h.give('caucho', r.cau); } sel = null; nT = 0; h.save(); }, false, 'danger'], ['CERRAR', function () { sel = null; }]] }; }
      if (sel && sel.L !== undefined && sel.w !== undefined) { var g = sel, Lg = gsLen(g), lg = [];
        if (g.p < 1) lg.push('En obra: ' + Math.round(g.p * 100) + '%. Acerca el dron.'); else { lg.push('Tanque: ' + Math.round(g.L * 10) / 10 + ' de ' + stCap(Lg) + ' L de gasolina. ' + stPumps(Lg) + ' surtidor' + (stPumps(Lg) === 1 ? '' : 'es') + '.'); lg.push(g.L < 1 ? 'Sin gasolina: llévale con un tubo desde la salida amarilla de la refinería.' : 'Los camiones con poca gasolina vienen solos.'); var gn = nets.filter(function (n) { return n.gs.indexOf(g) >= 0; })[0]; if (gn && gn.lq === 'petroleo') lg.unshift('¡Le llega PETRÓLEO! La gasolinera usa gasolina: lleva el petróleo primero a una refinería (entra por la flecha negra) y de su salida amarilla saca la gasolina hasta aquí.'); }
        return { t: 'ESTACIÓN DE GASOLINA', l: lg, b: [['QUITAR', function () { var f = F(), i = f.gs.indexOf(g); if (i >= 0) { f.gs.splice(i, 1); h.refund(stCost(Lg)); } sel = null; nT = 0; h.save(); }, false, 'danger'], ['CERRAR', function () { sel = null; }]] }; }
      if (t === 'bombaAg') return { t: 'BOMBA DE AGUA', l: ['Cuesta ' + h.costTxt(C_BOMBA) + '. Saca ' + fmtL(PUMP_LS) + ' de agua.', 'Va en la orilla de un río o del mar: 2 x 2, con una parte sobre el agua. Toca la orilla.', 'Cada grúa trabajando usa ' + fmtL(CRANE_LS) + ': con agua llena se mueve y baja el gancho un 50% más rápido. Con menos agua, ayuda menos.'], b: [['LISTO', function () { h.setTool(null); }]] };
      if (sel) { var u = sel, n = netOf(u), l = [];
        if (u.p < 1) l.push('Armándose: ' + Math.round(u.p * 100) + '%. Acerca el dron.');
        else if (u.f === 'petroleo') { var full = (u.o || 0) >= PE_TANK - 0.05; l.push('Tanque: ' + Math.floor(u.o || 0) + ' de ' + PE_TANK + ' L' + (full ? ' (lleno: deja de bombear hasta que algo use el petróleo).' : '.'));
          if (!n || !n.tiles.length) l.push('Sin tubos: guarda lo que saca. Une un tubo hasta cualquier lado de una refinería, menos el frente.'); else l.push(n.dem ? 'Mandando ' + fmtL(Math.min(n.sup, n.dem)) + ' a ' + n.users + ' refinería(s).' : n.gs.length ? 'Los tubos llevan el petróleo a una gasolinera, pero la gasolinera usa gasolina: pon una refinería en el camino (el petróleo entra por cualquier lado menos el frente, y la gasolina sale por la flecha amarilla).' : 'Los tubos no llegan a ninguna refinería que pida petróleo (o la refinería está llena: saca el caucho).'); }
        else if (!n || !n.tiles.length) l.push('Sin tubos: está quieta y no derrama nada. Une tubos de vidrio hasta una grúa, un abonador o un recolector de arena.');
        else { l.push('Su red: ' + n.pumps.length + ' bomba' + (n.pumps.length === 1 ? '' : 's') + ' (' + fmtL(n.sup) + ') para ' + (n.users || 0) + ' máquina(s) usando ' + (LQN[n.lq] || 'líquido') + ' (' + fmtL(n.dem) + ').'); if (n.dem && n.lq === 'agua') l.push('Agua para las grúas: ' + Math.round(n.sat * 100) + '% · ayuda +' + Math.round(n.sat * BOOST * 100) + '% de velocidad.'); if (!n.dem) l.push('Nada está pidiendo agua ahora: la bomba espera y no derrama nada.'); }
        if (n && n.filling && !n.mix) l.push('El ' + (LQN[n.lq] || 'líquido') + ' todavía avanza por los tubos: las máquinas lo reciben cuando les llega.');
        if (n && n.mix) l = ['Esta red mezcla líquidos distintos: separa los tubos de agua, petróleo, gasolina y grasa.'];
        return { t: u.f === 'petroleo' ? 'BOMBA DE PETRÓLEO' : 'BOMBA DE AGUA', l: l, b: [['QUITAR', function () { var f = F(), i = f.pu.indexOf(u); if (i >= 0) { f.pu.splice(i, 1); h.refund(u.f === 'petroleo' ? C_BOMBAPE : C_BOMBA); h.toast('Quitaste la bomba: te devolví lo que costó.'); } sel = null; nT = 0; h.save(); }, false, 'danger'], ['CERRAR', function () { sel = null; }]] }; }
      return null;
    }
    function selectAt(x, y) { var u = pumpAt(x, y) || rfAt(x, y) || gsAt(x, y); if (u) { sel = sel === u ? null : u; return true; } return false; }
    // ---- borrar (con el cuadro rojo) ----
    function delAt(x, y) { var u = pumpAt(x, y); if (u) return { k: 'fl', key: 'b' + u.x + ',' + u.y, x: u.x + 1, y: u.y + 1, r: u }; var rf = rfAt(x, y); if (rf) return { k: 'fl', key: 'r' + rf.x + ',' + rf.y, x: rf.x + 1.5, y: rf.y + 1.5, m: rf }; var gs = gsAt(x, y); if (gs) return { k: 'fl', key: 'g' + gs.x + ',' + gs.y, x: gs.x + gs.w / 2, y: gs.y + gs.h / 2, m: gs }; if (pipe(x, y) >= 0) { var e = eAt(x, y); if (e) { var ox = x + DIRV[e.d][0] * e.n, oy = y + DIRV[e.d][1] * e.n; return { k: 'fl', key: 'e' + Math.min(x, ox) + ',' + Math.min(y, oy) + ',' + e.n, x: (x + ox) / 2 + 0.5, y: (y + oy) / 2 + 0.5, t: [x, y], e2: [ox, oy] }; } return { k: 'fl', key: 't' + x + ',' + y, x: x + 0.5, y: y + 0.5, t: [x, y] }; } return null; }
    function delDone(d) { var f = F(); if (d.m) { var A = d.m.w === undefined ? f.rf : f.gs, im = A.indexOf(d.m); if (im < 0) return ''; A.splice(im, 1); h.refund(d.m.w === undefined ? (d.m.k === 'ca' ? C_RCA : d.m.k === 'gr' ? C_RGR : C_REF) : stCost(gsLen(d.m))); if (sel === d.m) sel = null; nT = 0; return d.m.w === undefined ? 'la refinería' : 'la estación de gasolina'; } if (d.r) { var i = f.pu.indexOf(d.r); if (i < 0) return ''; f.pu.splice(i, 1); h.refund(d.r.f === 'petroleo' ? C_BOMBAPE : C_BOMBA); if (sel === d.r) sel = null; nT = 0; return d.r.f === 'petroleo' ? 'la bomba de petróleo' : 'la bomba de agua'; } var k = K(d.t[0], d.t[1]); if (f.p[k] === undefined) return ''; if (d.e2) { var k2 = K(d.e2[0], d.e2[1]); delete f.p[k]; delete f.p[k2]; delete f.e[k]; delete f.e[k2]; h.refund({ vidrio: C_TUBOE.vidrio * 2, hierro: C_TUBOE.hierro * 2 }); nT = 0; return 'el tubo elevado'; } delete f.p[k]; delete f.e[k]; h.refund(C_TUBO); nT = 0; return 'el tubo'; }
    // ---- guardar ----
    function serialize() { var f = F(), t = [], pl = []; for (var k in f.p) (f.p[k] >= 1 ? t : pl).push(k); var ev = []; for (var ek in f.e) ev.push(ek + ',' + f.e[ek].d + ',' + f.e[ek].n); return { t: t.join(';'), pl: pl.join(';'), e: ev.join(';'), pu: f.pu.map(function (u) { return [u.x, u.y, u.r, Math.round(u.p * 100) / 100, u.f === 'petroleo' ? 1 : 0, u.f === 'petroleo' ? Math.round((u.o || 0) * 10) / 10 : 0]; }), rf: f.rf.map(function (r) { return [r.x, r.y, r.r, Math.round(r.p * 100) / 100, Math.round(r.oil * 10) / 10, Math.round(r.gas * 10) / 10, r.k === 'gr' ? (r.li || 0) : r.cau].concat(r.k === 'ca' ? [1] : r.k === 'gr' ? [2] : []); }), gs: f.gs.map(function (g) { return [g.x, g.y, g.w, g.h, g.r, Math.round(g.p * 100) / 100, Math.round(g.L * 10) / 10]; }) }; }
    function parse(o) {
      var f = { p: {}, pu: [], e: {}, rf: [], gs: [] }; if (!o || typeof o !== 'object') return f;
      function tiles(s, v) { if (typeof s !== 'string' || !s) return; s.split(';').slice(0, 4000).forEach(function (k) { var m = /^(-?\d+),(-?\d+)$/.exec(k); if (m) f.p[K(+m[1], +m[2])] = v; }); }
      tiles(o.t, 1); tiles(o.pl, 0);
      if (typeof o.e === 'string' && o.e) o.e.split(';').slice(0, 400).forEach(function (s2) { var m = /^(-?\d+),(-?\d+),([0-3]),([2-5])$/.exec(s2); if (m && f.p[K(+m[1], +m[2])] !== undefined) f.e[K(+m[1], +m[2])] = { d: +m[3], n: +m[4] }; });
      if (Array.isArray(o.pu)) o.pu.slice(0, 40).forEach(function (a) { if (Array.isArray(a) && a.length >= 4) f.pu.push({ x: a[0] | 0, y: a[1] | 0, r: Math.max(0, Math.min(3, a[2] | 0)), p: Math.max(0, Math.min(1, +a[3] || 0)), f: a[4] === 1 ? 'petroleo' : 'agua', o: a[4] === 1 ? Math.max(0, Math.min(PE_TANK, +a[5] || 0)) : 0 }); });
      function cl(v, a, b) { v = +v || 0; return v < a ? a : v > b ? b : v; }
      if (Array.isArray(o.rf)) o.rf.slice(0, 20).forEach(function (a) { if (Array.isArray(a) && a.length >= 4) { if (a[7] === 2) { f.rf.push({ x: a[0] | 0, y: a[1] | 0, r: cl(a[2] | 0, 0, 3), p: cl(a[3], 0, 1), oil: cl(a[4], 0, RF_TANK), gas: cl(a[5], 0, GR_TANK), cau: 0, li: cl(a[6] | 0, 0, GR_LIMAX), t: 0, k: 'gr' }); return; } f.rf.push({ x: a[0] | 0, y: a[1] | 0, r: cl(a[2] | 0, 0, 3), p: cl(a[3], 0, 1), oil: cl(a[4], 0, RF_TANK), gas: cl(a[5], 0, RF_TANK), cau: cl(a[6] | 0, 0, a[7] === 1 ? CA_CAU : RF_CAU), t: 0, k: a[7] === 1 ? 'ca' : undefined }); } });
      if (Array.isArray(o.gs)) o.gs.slice(0, 20).forEach(function (a) { if (!Array.isArray(a) || a.length < 6) return; var w = cl(a[2] | 0, 2, ST_MAX), hh = cl(a[3] | 0, 2, ST_MAX); if (Math.min(w, hh) !== 2) return; var g = { x: a[0] | 0, y: a[1] | 0, w: w, h: hh, r: cl(a[4] | 0, 0, 3), p: cl(a[5], 0, 1), L: 0 }; g.L = cl(a[6], 0, stCap(gsLen(g))); f.gs.push(g); });
      nT = 0; return f;
    }
    // tubos, bombas y máquinas de otro jugador (su estado ya está puesto como st): se arma su red solo para dibujarla
    function drawOnly(AM, ctx) {
      var sv = [nets, boostOf, flowOf, mvOf, lqOf, spills, drops, sel, pumpGhost, ePend, tool, distOf, fillOf, fillLq, upOf, contactOf, greaseOf, fillBoot];
      fillOf = {}; fillLq = {}; fillBoot = true; /* la base de otro jugador se ve con los tubos llenos */ spills = {}; drops = []; sel = null; pumpGhost = null; ePend = null; tool = null;
      try { rebuild(); solve(0); draw(AM, ctx); drawTop(AM, ctx); } finally { nets = sv[0]; boostOf = sv[1]; flowOf = sv[2]; mvOf = sv[3]; lqOf = sv[4]; spills = sv[5]; drops = sv[6]; sel = sv[7]; pumpGhost = sv[8]; ePend = sv[9]; tool = sv[10]; distOf = sv[11]; fillOf = sv[12]; fillLq = sv[13]; upOf = sv[14]; contactOf = sv[15]; greaseOf = sv[16]; fillBoot = sv[17]; }
    }
    return { pwList: pwList, itemAccept: itemAccept, greased: function (id) { return greaseOf[id] || 0; }, fill: function (x, y) { return fillOf[K(x, y)]; }, drawOnly: drawOnly, covered: covered, stations: stations, refuel: refuel, tap: tap, paint: paint, wantsPaint: wantsPaint, clear: clear, card: card, selectAt: selectAt, selected: function () { return sel; }, update: update, drawTop: drawTop, boost: boost, at: at, delAt: delAt, delDone: delDone, serialize: serialize, parse: parse, nets: function () { return nets; }, spills: function () { return spills; } };
  }
  root.ExorFluid = { create: create };
})(typeof window !== 'undefined' ? window : globalThis);

;(function (r) { (r.__EXV = r.__EXV || {})['fluids.js'] = '0.7.29.6'; /*EXV*/ })(typeof window !== 'undefined' ? window : globalThis);
