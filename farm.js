// Exoryss · granja de árboles o de arbustos: un recuadro de cemento con tierra arada adentro. Las plantas crecen solas,
// cada una a su ritmo (al azar), y una sierra colgada de un puente que corre sobre dos rieles corta lo que ya creció y lo
// lleva a una tolva en un extremo. La tolva saca lo suyo a una cinta (o al núcleo) que tenga al frente, o el dron la vacía.
// Con fertilizante (de la refinería de abono) todo crece un 50% más rápido. No se agranda. Vive en st.fm.
(function (root) {
  'use strict';
  var DIRV = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  var KIND = {
    a: { n: 'Granja de árboles', plant: 'roble', grow: [150, 260], yield: { madera: 3, hojas: 2 }, sz: 1.35, d: 'Los árboles tardan en crecer, pero dan madera y hojas.' },
    b: { n: 'Granja de arbustos', plant: 'arbusto', grow: [55, 95], yield: { hojas: 2 }, sz: 0.95, d: 'Los arbustos crecen rápido, pero solo dan hojas.' }
  };
  var MIN = 5, MAX = 9, CAP = 40, FERT_T = 20;
  // especies: cada una crece con su propia semilla y da lo suyo (mul: cuánto más tarda)
  var SPEC = { roble: { n: 'roble', y: { madera: 3, hojas: 2 }, mul: 1 }, pino: { n: 'pino', y: { madera: 3, hojas: 1 }, mul: 0.95 }, acacia: { n: 'acacia', y: { madera: 2, hojas: 1 }, mul: 0.8 },
    palmera: { n: 'palmera', y: { madera: 2, hojas: 2 }, mul: 0.9 }, ceiba: { n: 'ceiba', y: { madera: 4, hojas: 2 }, mul: 1.3 }, arbolPantano: { n: 'árbol de pantano', y: { madera: 2, hojas: 2 }, mul: 0.9 }, arbusto: { n: 'arbusto', y: { hojas: 2 }, mul: 1 } };
  // mejoras de la sierra (con cobre): carro más rápido, hoja que corta más rápido, cosecha con más hojas y semillas
  var UPF = { c: [{ cobre: 10 }, { cobre: 20 }], h: [{ cobre: 10 }, { cobre: 20 }], k: [{ cobre: 10 }, { cobre: 20 }] };
  var UPFN = { c: 'CARRO', h: 'HOJA', k: 'COSECHA' };
  function fup(f) { if (!f.up) f.up = { c: 0, h: 0, k: 0, s: 0 }; return f.up; }
  // sembradora (con circuitos): siembra y corta por filas en orden; cada fila crece pareja y la sierra junta la fila entera antes de ir a la tolva
  var C_SEMB = { circuito: 4, cobre: 10 };
  var SP_A = ['roble', 'pino', 'acacia', 'palmera', 'ceiba', 'arbolPantano'], SP_ALL = SP_A.concat(['arbusto']);
  function cost(w, h) { return { cobre: 8 + Math.ceil((w + h) / 2), mortero: 2 * (w + h) }; }

  function create(h) {
    var st = function () { return h.st(); }, quad = h.quad, seg = h.seg, time = 0;
    var pa = null, pr = null, pk = 'a', sel = null, fx = [], upSel = null;
    function list() { var s = st(); if (!s.fm) s.fm = []; return s.fm; }
    function K(f) { return KIND[f.k] || KIND.a; }
    function at(tx, ty) { var L = list(); for (var i = 0; i < L.length; i++) { var f = L[i]; if (tx >= f.x0 && ty >= f.y0 && tx < f.x0 + f.w && ty < f.y0 + f.h) return f; } return null; }
    function hopper(f) { return { x: f.x0 + Math.floor(f.w / 2), y: f.y0 + f.h - 1 }; }
    function inner(f, x, y) { return x > f.x0 && y > f.y0 && x < f.x0 + f.w - 1 && y < f.y0 + f.h - 1; }
    // lugares de plantas: arbustos en cada casilla de adentro; árboles en una casilla sí y una no (tienen copa grande)
    function slots(f) {
      if (f._sl) return f._sl; var o = [];
      for (var y = f.y0 + 1; y < f.y0 + f.h - 1; y++) for (var x = f.x0 + 1; x < f.x0 + f.w - 1; x++) if (f.k === 'b' || (x - f.x0 + y - f.y0) % 2 === 0) o.push([x, y]);
      f._sl = o; return o;
    }
    // casillas de adentro en orden (la sierra las rellena con tierra una por una); cada lugar de planta sabe cuál es su casilla
    function innerN(f) { return (f.w - 2) * (f.h - 2); }
    function innerIdx(f, x, y) { return (y - f.y0 - 1) * (f.w - 2) + (x - f.x0 - 1); }
    function innerXY(f, i) { return [f.x0 + 1 + i % (f.w - 2), f.y0 + 1 + Math.floor(i / (f.w - 2))]; }
    function hasSoil(f, x, y) { return innerIdx(f, x, y) < (f.soil || 0); }
    function rnd(f, i) { var s = Math.sin((f.x0 * 31 + f.y0 * 17 + i * 13.7 + (f.cy || 0) * 7.1)) * 43758.5; return s - Math.floor(s); }
    function plantsOk(f) { var n = slots(f).length; if (!f.sp) f.sp = f.k === 'b' ? 'arbusto' : 'roble'; if (!f.seed) f.seed = {}; if (!f.pl || f.pl.length !== n) { f.pl = []; f.ps = []; for (var j = 0; j < n; j++) { f.pl.push(0); f.ps.push(''); } } if (!f.g || f.g.length !== n) { f.g = []; for (var i = 0; i < n; i++) f.g.push(rnd(f, i) * 0.6); } if (!f.rt || f.rt.length !== n) { f.rt = []; for (i = 0; i < n; i++) f.rt.push(newRate(f, i)); } }
    function newRate(f, i) { var G = K(f).grow, m = (SPEC[f.ps && f.ps[i]] || SPEC[f.sp] || {}).mul || 1, r = rnd(f, i + 50); if (fup(f).s) { var sl = slots(f)[i]; r = sl ? rnd(f, (sl[1] - f.y0) * 7 + 300) * 0.25 + 0.3 : 0.4; } return 1 / ((G[0] + (G[1] - G[0]) * r) * m); }
    // orden de la sembradora: fila por fila, en zigzag
    function rowOrd(f, i) { var sl = slots(f)[i], row = sl[1] - f.y0, col = sl[0] - f.x0; return row * 100 + (row % 2 ? 99 - col : col); }

    // ---- poner ----
    function rectOf(a, b) { return { x0: Math.min(a[0], b[0]), y0: Math.min(a[1], b[1]), w: Math.abs(a[0] - b[0]) + 1, h: Math.abs(a[1] - b[1]) + 1 }; }
    function why(r) {
      if (r.w < MIN || r.h < MIN) return 'Muy chica: al menos ' + MIN + ' x ' + MIN + '.';
      if (r.w > MAX || r.h > MAX) return 'Muy grande: hasta ' + MAX + ' x ' + MAX + '.';
      if (list().length >= 6) return 'Llegaste al máximo de granjas (6).';
      for (var y = r.y0; y < r.y0 + r.h; y++) for (var x = r.x0; x < r.x0 + r.w; x++) { if (at(x, y)) return 'Choca con otra granja.'; var w = h.tileWhy(x, y); if (w) return w; }
      if (!h.payable(cost(r.w, r.h))) return 'Cuesta ' + h.costTxt(cost(r.w, r.h)) + '.';
      return '';
    }
    function tap(k, tx, ty) {
      if (k !== pk) { pk = k; pa = pr = null; }
      if (!pa || pr) { pa = [tx, ty]; pr = null; h.toast('Ahora toca la esquina opuesta.'); return; }
      var r = rectOf(pa, [tx, ty]); r.why = why(r); pr = r;
    }
    function confirm() {
      var r = pr; if (!r) return; r.why = why(r); if (r.why) { h.toast(r.why); return; }
      h.pay(cost(r.w, r.h)); var f = { id: Math.random().toString(36).slice(2, 10), k: pk, x0: r.x0, y0: r.y0, w: r.w, h: r.h, p: 0, hop: {}, fert: 0, ft: 0, sy: r.y0 + r.h - 2, sx: r.x0 + r.w / 2, sz: 0.6, ph: 'idle', soil: 0, dirt: 0 };
      for (var y = r.y0; y < r.y0 + r.h; y++) for (var x = r.x0; x < r.x0 + r.w; x++) h.clearTile(x, y);
      list().push(f); plantsOk(f); for (var i = 0; i < f.g.length; i++) f.g[i] = 0; pa = pr = null; sel = f; h.save();
      h.toast(K(f).n + ' puesta: el dron la arma. Después necesita ' + innerN(f) + ' de tierra (por cinta o con ECHAR TIERRA) para plantar.');
    }

    // ---- simulación ----
    function update(dt, AM, ctx) {
      time += dt; var s = st(); if (!s.fm) return;
      s.fm.forEach(function (f) { step(f, dt); draw(f, AM, ctx); });
      drawPreview(AM);
    }
    function step(f, dt) {
      plantsOk(f);
      if (f.p < 1) { var hp = hopper(f), dpos = h.pos(); if (Math.hypot(hp.x - dpos.x, hp.y - dpos.y) <= h.BUILD_RANGE) { f.p = Math.min(1, f.p + dt * (globalThis.__exBM || 1) / 6); if (f.p >= 1) h.save(); } return; }
      // crecer (con fertilizante, 50% más rápido; cada unidad dura FERT_T segundos)
      var boost = f.fert > 0 ? 1.5 : 1; if (f.fert > 0) { f.ft += dt; if (f.ft >= FERT_T) { f.ft = 0; f.fert--; } }
      var SL = slots(f); for (var i = 0; i < f.g.length; i++) if (f.g[i] < 1 && f.pl[i] && hasSoil(f, SL[i][0], SL[i][1])) f.g[i] = Math.min(1, f.g[i] + f.rt[i] * dt * boost);
      // la sierra: busca lo que creció, lo corta y lo lleva a la tolva
      var U = fup(f), sp = 1.3 * (1 + 0.2 * U.c) * dt, hp2 = hopper(f);
      function go(tx, ty) { var dx = tx - f.sx, dy = ty - f.sy; f.sx += Math.max(-sp, Math.min(sp, dx)); f.sy += Math.max(-sp, Math.min(sp, dy)); return Math.abs(dx) < 0.02 && Math.abs(dy) < 0.02; }
      if (f.ph === 'idle') {
        if (full(f)) { f.wait = 'llena'; go(hp2.x + 0.5, f.y0 + f.h - 1.5); return; } f.wait = '';
        if (f.dirt > 0 && f.soil < innerN(f)) { f.ph = 'tierra'; return; }
        if ((f.seed[f.sp] || 0) > 0) { var SL2 = slots(f), pk2 = -1, pd2 = 1e9; for (var e = 0; e < SL2.length; e++) if (!f.pl[e] && hasSoil(f, SL2[e][0], SL2[e][1])) { var dd2 = U.s ? rowOrd(f, e) : Math.abs(SL2[e][0] + 0.5 - f.sx) + Math.abs(SL2[e][1] + 0.5 - f.sy); if (dd2 < pd2) { pd2 = dd2; pk2 = e; } } if (pk2 >= 0) { f.job = pk2; f.ph = 'sembrar'; f.tm = 0; return; } }
        var best = -1, bd = 1e9, sl = slots(f); for (i = 0; i < sl.length; i++) if (f.pl[i] && f.g[i] >= 1) { var d = U.s ? rowOrd(f, i) : Math.abs(sl[i][0] + 0.5 - f.sx) + Math.abs(sl[i][1] + 0.5 - f.sy); if (d < bd) { bd = d; best = i; } }
        if (best >= 0) { f.job = best; f.ph = 'ir'; } else go(f.sx, f.sy);
      } else if (f.ph === 'tierra') {
        // la sierra va a buscar tierra a la tolva y la echa en la siguiente casilla; ahí mismo deja un brote
        if (!f.dc) { if (go(hp2.x + 0.5, f.y0 + f.h - 1.5)) { if (f.dirt > 0) { f.dirt--; f.dc = 1; } else f.ph = 'idle'; } }
        else { var tt = innerXY(f, f.soil); if (go(tt[0] + 0.5, tt[1] + 0.5)) { f.tm = (f.tm || 0) + dt; if (f.tm > 0.5) { f.tm = 0; f.dc = 0; f.soil++; f.fillT = time; h.save(); if (!(f.dirt > 0) || f.soil >= innerN(f)) f.ph = 'idle'; } } }
      } else if (f.ph === 'sembrar') {
        var st2 = slots(f)[f.job]; if (!st2 || f.pl[f.job] || !(f.seed[f.sp] > 0)) { f.ph = 'idle'; return; }
        if (go(st2[0] + 0.5, st2[1] + 0.5)) { f.tm += dt; if (f.tm > 0.4) { f.seed[f.sp]--; f.pl[f.job] = 1; f.ps[f.job] = f.sp; f.g[f.job] = 0; f.rt[f.job] = newRate(f, f.job); f.plT = { i: f.job, t: time }; f.ph = 'idle'; } }
      } else if (f.ph === 'ir') {
        var t = slots(f)[f.job]; if (!t || !f.pl[f.job] || f.g[f.job] < 1) { f.ph = 'idle'; return; }
        if (go(t[0] + 0.5, t[1] + 0.5)) { f.ph = 'cortar'; f.tm = 0; }
      } else if (f.ph === 'cortar') {
        f.tm += dt; if (Math.random() < dt * 16 * h.Q()) { var t2 = slots(f)[f.job]; if (t2) h.leaves(t2[0] + 0.5, t2[1] + 0.5); }
        if (f.tm >= (f.k === 'a' ? 2.2 : 1.2) / (1 + 0.25 * U.h)) { var psp = f.ps[f.job] || f.sp, Y = (SPEC[psp] || SPEC.roble).y, cy2 = {}; for (var yk in Y) cy2[yk] = Y[yk]; if (U.k && cy2.hojas) cy2.hojas += U.k; if (Math.random() < 0.25 + 0.2 * U.k) cy2['s_' + psp] = 1; f.seed[psp] = (f.seed[psp] || 0) + 1; if (f.carry) for (var ck in f.carry) cy2[ck] = (cy2[ck] || 0) + f.carry[ck]; f.carry = cy2; f.cut = { i: f.job, t: time, sp: psp }; f.g[f.job] = 0; f.pl[f.job] = 0; f.ph = 'llevar';
          // con sembradora: si en la misma fila hay otra lista, la corta antes de ir a la tolva
          if (U.s) { var row0 = slots(f)[f.job][1], nx2 = -1, nb = 1e9, cn = 0; for (var ci in f.carry) cn += f.carry[ci]; if (room(f, f.carry) && cn < 20) slots(f).forEach(function (q, qi) { if (q[1] === row0 && f.pl[qi] && f.g[qi] >= 1) { var od = rowOrd(f, qi); if (od < nb) { nb = od; nx2 = qi; } } }); if (nx2 >= 0) { f.job = nx2; f.ph = 'ir'; } } }
      } else if (f.ph === 'llevar') {
        if (go(hp2.x + 0.5, f.y0 + f.h - 1.5)) { if (room(f, f.carry)) { for (var k in f.carry) f.hop[k] = (f.hop[k] || 0) + f.carry[k]; f.carry = null; f.ph = 'idle'; h.save(); } else f.wait = 'llena'; }
      }
      out(f, dt);
    }
    function full(f) { var n = 0; for (var k in f.hop) n += f.hop[k]; return n >= CAP - 4; }
    function room(f, it) { var n = 0, k; for (k in f.hop) n += f.hop[k]; for (k in it) n += it[k]; return n <= CAP; }
    // la tolva saca lo que tiene hacia lo que haya debajo de ella (cinta o núcleo)
    function out(f, dt) {
      f.ot = (f.ot || 0) + dt; if (f.ot < 0.35) return; f.ot = 0; var hp = hopper(f), tx = hp.x, ty = hp.y + 1;
      for (var k in f.hop) { if (!(f.hop[k] > 0)) continue; if (h.accept(tx, ty, k, 1)) { f.hop[k]--; if (!f.hop[k]) delete f.hop[k]; f.pf = time; } return; }
    }
    // una cinta que llega a la granja trae fertilizante
    function accept(tx, ty, k) { var f = at(tx, ty); if (!f || f.p < 1) return false; if (k === 'tierra') { if ((f.soil || 0) + (f.dirt || 0) >= innerN(f)) return false; f.dirt = (f.dirt || 0) + 1; return true; } if (k.slice(0, 2) === 's_' && SPEC[k.slice(2)] && (f.k === 'b') === (k === 's_arbusto')) { var sk = k.slice(2); if ((f.seed[sk] || 0) >= 40) return false; f.seed[sk] = (f.seed[sk] || 0) + 1; return true; } if (k !== 'fertilizante' || f.fert >= 30) return false; f.fert++; return true; }

    // ---- dibujar ----
    function inView(x, y, ctx, m) { return Math.abs(x - ctx.cam.x) < ctx.hw + (m || 3) && Math.abs(y - ctx.cam.y) < ctx.hh + (m || 3); }
    function draw(f, AM, ctx, ghost) {
      var cx = f.x0 + f.w / 2, cy = f.y0 + f.h / 2; if (!inView(cx, cy, ctx, Math.max(f.w, f.h))) return;
      var lo = h.low, hi = h.high, built = ghost ? 0 : f.p, gc = ghost || null;
      function Q(lay, x, y, w, hh, a, sp, r, g, b, al, k) { if (gc) quad(lay, x, y, w, hh, a, sp, gc[0], gc[1], gc[2], 0.55, 4); else quad(lay, x, y, w, hh, a, sp, r, g, b, al, k); }
      // tierra arada adentro, borde de cemento alrededor
      for (var y = f.y0; y < f.y0 + f.h; y++) for (var x = f.x0; x < f.x0 + f.w; x++) {
        var inr = inner(f, x, y);
        if (inr && (ghost || hasSoil(f, x, y))) Q(lo, x + 0.5, y + 0.5, 1.01, 1.01, 0, AM.surco, 1, 1, 1, built >= 1 || ghost ? 1 : 0.4 + 0.6 * built, 0);
        else if (inr) Q(lo, x + 0.5, y + 0.5, 1.01, 1.01, 0, AM.granjaBorde, 0.62, 0.6, 0.57, built >= 1 ? 1 : 0.4 + 0.6 * built, 0);
        else Q(lo, x + 0.5, y + 0.5, 1.01, 1.01, 0, AM.granjaBorde, 0.95, 0.95, 0.95, built >= 1 || ghost ? 1 : 0.4 + 0.6 * built, 0);
      }
      if (ghost) return;
      // plantas: crecen desde un brote; si están listas para cortar, se mecen un poco
      var sl = slots(f), PL = K(f).plant, SZ = K(f).sz;
      if (built >= 1) for (var i = 0; i < sl.length; i++) {
        if (!hasSoil(f, sl[i][0], sl[i][1]) || !f.pl[i]) continue; var PLs = f.ps[i] || PL;
        var g = f.g[i] || 0, px = sl[i][0] + 0.5, py = sl[i][1] + 0.5; if (g < 0.04) { quad(lo, px, py, 0.18, 0.18, 0, null, 0.3, 0.5, 0.2, 0.9, 7); continue; }
        var s = SZ * (0.25 + 0.75 * g), sw = g >= 1 ? Math.sin(time * 1.6 + i) * 0.03 : 0, v = i % 3, sp2 = AM[PLs + v] || AM[PLs + '0'] || AM[PL + '0'];
        quad(hi, px + 0.08, py + 0.12, s * 1.05, s * 1.05, 0, AM.sombra, 0, 0, 0, 0.3, 0);
        quad(hi, px, py, s, s, sw, sp2, 1, 1, 1, 1, 0);
      }
      // lo recién cortado cae
      if (f.cut && time - f.cut.t < 0.8) { var ct = sl[f.cut.i]; if (ct) { var e = (time - f.cut.t) / 0.8, s3 = SZ * (1 - e * 0.5); quad(hi, ct[0] + 0.5 + e * 0.4, ct[1] + 0.5, s3, s3, e * 1.4, AM[(f.cut.sp || PL) + '0'] || AM[PL + '0'], 1, 1, 1, 1 - e, 0); } }
      // rieles en los bordes de los lados, el puente que corre sobre ellos, la sierra y la tolva
      var rx0 = f.x0 + 0.5, rx1 = f.x0 + f.w - 0.5, bR = Math.min(1, built * 1.5);
      for (y = f.y0; y < f.y0 + f.h; y++) { quad(hi, rx0, y + 0.5, 0.9, 1.0, 0, AM.gRiel, 1, 1, 1, bR, 0); quad(hi, rx1, y + 0.5, 0.9, 1.0, 0, AM.gRiel, 1, 1, 1, bR, 0); }
      if (built < 1) return;
      var by = f.sy, UU = fup(f), SP = function (on, g, u) { return on && AM[u] ? AM[u] : AM[g]; }, sVi = SP(UU.k >= 2, 'gViga', 'uViga'), sCab = SP(UU.c >= 2, 'gCabezal', 'uCabezal'), sCar = SP(UU.c >= 1, 'gCarro0', 'uCarro0'), sBl = SP(UU.h >= 1, 'sierraF', 'uSierraF'), sSh = SP(UU.h >= 2, 'sierra', 'uSierra'), sHo = SP(UU.k >= 1, 'gTolva', 'uTolva');
      quad(hi, (rx0 + rx1) / 2 + 0.12, by + 0.2, f.w, 0.5, 0, AM.sombra, 0, 0, 0, 0.3, 0);
      for (x = f.x0; x < f.x0 + f.w; x++) quad(hi, x + 0.5, by, 1.02, 0.62, 0, sVi, 1, 1, 1, 1, 0);
      quad(hi, rx0, by, 0.9, 0.9, 0, sCab, 1, 1, 1, 1, 0); quad(hi, rx1, by, 0.9, 0.9, Math.PI, sCab, 1, 1, 1, 1, 0);
      // sembradora: caja de control verde en el cabezal de la izquierda, con su lucecita que parpadea
      if (UU.s) { quad(hi, rx0 + 0.02, by - 0.02, 0.5, 0.42, 0, null, 0.07, 0.08, 0.09, 1, 3); quad(hi, rx0, by - 0.04, 0.42, 0.34, 0, null, 0.13, 0.42, 0.24, 1, 3); quad(hi, rx0 - 0.08, by - 0.08, 0.14, 0.1, 0, null, 0.07, 0.08, 0.09, 1, 3); quad(hi, rx0 + 0.12, by + 0.05, 0.07, 0.07, 0, null, Math.sin(time * 6) > 0 ? 0.4 : 0.1, 1, 0.5, 1, 3); }
      var cutting = f.ph === 'cortar';
      // la hoja va parada: desde arriba es un filo fino bajo la carcasa; al cortar tiembla y suelta aserrín
      var jit = cutting ? (Math.sin(time * 90) * 0.012) : 0;
      quad(hi, f.sx + jit, by + 0.2, 0.9, 0.34, 0, sBl, 1, 1, 1, cutting ? 0.7 + 0.3 * Math.sin(time * 70) : 1, 0);
      if (cutting) quad(hi, f.sx, by + 0.18, 0.86, 0.22, 0, null, 0.9, 0.92, 0.95, 0.25 + 0.15 * Math.sin(time * 55), 7);
      quad(hi, f.sx, by - 0.02, 0.92, 0.6, 0, sCar, 1, 1, 1, 1, 0); quad(hi, f.sx, by - 0.02, 0.8, 0.52, 0, sSh, 1, 1, 1, 1, 0);
      if (cutting && Math.random() < 0.6 * h.Q()) h.dust(f.sx + (Math.random() - 0.5) * 0.6, by + 0.25, (Math.random() - 0.5) * 1.6, 0.6 + Math.random(), 0.5 + Math.random() * 0.4, 0.3, 2);
      if (f.dc) quad(hi, f.sx + 0.18, by + 0.3, 0.42, 0.42, 0.3, AM.it_tierra, 1, 1, 1, 1, 0);
      if (f.fillT && time - f.fillT < 0.5) { var ft2 = innerXY(f, f.soil - 1); quad(hi, ft2[0] + 0.5, ft2[1] + 0.5, 1.2, 1.2, 0, AM.mancha, 0.45, 0.32, 0.2, 0.8 * (1 - (time - f.fillT) / 0.5), 0); }
      if (f.carry) quad(hi, f.sx + 0.18, by + 0.3, 0.42, 0.42, 0.3, AM[f.k === 'a' ? 'tronco' : 'it_hojas'] || AM.it_hojas, 1, 1, 1, 1, 0);
      var hp = hopper(f); quad(hi, hp.x + 0.5, hp.y + 0.5, 1.4, 1.4, 0, sHo, 1, 1, 1, 1, 0);
      if (f.pf && time - f.pf < 0.3) quad(hi, hp.x + 0.5, hp.y + 1.0, 0.4, 0.4, 0, AM.brillo, 1, 0.95, 0.7, 0.5, 1);
      if (f.fert > 0) for (var fi = 0; fi < 3; fi++) quad(hi, f.x0 + 1 + ((time * 0.3 + fi * 0.37) % 1) * (f.w - 2), f.y0 + 1 + ((fi * 0.61 + time * 0.13) % 1) * (f.h - 2), 0.5, 0.5, 0, AM.brillo, 0.6, 1, 0.5, 0.18, 1);
      if (sel === f) h.outline({ x0: f.x0 - 0.1, y0: f.y0 - 0.1, w: f.w + 0.2, h: f.h + 0.2 });
    }
    function drawPreview(AM) {
      if (!pa || !h.tool || (h.tool() !== 'granjaA' && h.tool() !== 'granjaB')) return;
      var b = pr ? [pr.x0 + pr.w - 1, pr.y0 + pr.h - 1] : [Math.floor(h.pos().x), Math.floor(h.pos().y)], r = pr || rectOf(pa, b), w = pr ? pr.why : why(r);
      draw({ x0: r.x0, y0: r.y0, w: r.w, h: r.h, k: pk }, AM, { cam: { x: r.x0, y: r.y0 }, hw: 99, hh: 99 }, w ? [1, 0.35, 0.3] : [0.35, 0.75, 1]);
    }
    // ---- tarjetas ----
    function hopTxt(f) { var a = []; for (var k in f.hop) a.push(h.NAMES[k] + ' ' + f.hop[k]); return a.length ? 'Tolva: ' + a.join(', ') + ' (de ' + CAP + ')' : 'Tolva vacía'; }
    function card(tool) {
      if (tool === 'granjaA' || tool === 'granjaB') {
        var k = tool === 'granjaA' ? 'a' : 'b', KD = KIND[k];
        if (pr) { pr.why = why(pr); return { t: KD.n.toUpperCase() + ' ' + pr.w + ' x ' + pr.h, l: [KD.d, pr.why || 'Lugar válido. Cuesta ' + h.costTxt(cost(pr.w, pr.h)) + '.', 'La tolva queda al medio del lado de abajo: pon una cinta debajo de ella (o vacíala con el dron).'], b: [['CONFIRMAR', confirm, !!pr.why, 'prim'], ['CANCELAR', function () { pa = pr = null; }]], h: pr.why || '' }; }
        return { t: KD.n.toUpperCase(), l: [KD.d, 'De ' + MIN + ' x ' + MIN + ' a ' + MAX + ' x ' + MAX + ' (con su borde). Cuesta cobre y cemento según el tamaño. No se agranda después.', 'Con fertilizante crece un 50% más rápido.'], b: [], h: pa ? 'Ahora toca la esquina opuesta.' : 'Toca una esquina de la granja.' };
      }
      var f = sel; if (!f || list().indexOf(f) < 0) { sel = null; return null; }
      if (upSel === f) {
        var U = fup(f), B = [];
        ['c', 'h', 'k'].forEach(function (r) { var lv = U[r], c = UPF[r][lv]; B.push([UPFN[r] + (c ? ' ' + (lv + 1) + ' · ' + h.costTxt(c) : ' (al máximo)'), function () { if (!c) return; if (!h.payable(c)) { h.toast('Cuesta ' + h.costTxt(c) + '.'); return; } h.pay(c); U[r]++; h.save(); h.toast('Mejora lista: ' + UPFN[r].toLowerCase() + ' ' + U[r] + '. La pieza ahora es de cobre.'); }, !c || !h.payable(c)]); });
        B.push([U.s ? 'SEMBRADORA (lista)' : 'SEMBRADORA · ' + h.costTxt(C_SEMB), function () { if (U.s) return; if (!h.payable(C_SEMB)) { h.toast('Cuesta ' + h.costTxt(C_SEMB) + '. Los componentes eléctricos salen de la ensambladora.'); return; } h.pay(C_SEMB); U.s = 1; f.rt = f.rt.map(function (r, qi) { return f.pl[qi] ? newRate(f, qi) : r; }); h.save(); h.toast('Sembradora lista: ahora siembra y corta por filas, y junta la fila entera antes de ir a la tolva.'); }, !!U.s]);
        B.push(['VOLVER', function () { upSel = null; }]);
        return { t: 'MEJORAS · ' + K(f).n.toUpperCase(), l: ['Carro ' + U.c + '/2 · Hoja ' + U.h + '/2 · Cosecha ' + U.k + '/2', 'Cada nivel: el carro se mueve un 20% más rápido, la hoja corta un 25% más rápido, y la cosecha da 1 hoja más y más probabilidad de semilla.', 'Lo que mejoras se ve de cobre.', 'Sembradora (' + (U.s ? 'lista' : 'con componentes eléctricos') + '): siembra y corta por filas en orden, cada fila crece pareja y la sierra junta la fila entera antes de ir a la tolva.'], b: B };
      }
      plantsOk(f); var ready = 0, n = f.g.length; f.g.forEach(function (g) { if (g >= 1) ready++; });
      var hp = hopper(f), near = Math.hypot(hp.x - h.pos().x, hp.y - h.pos().y) <= h.BUILD_RANGE, inv = st().inv;
      var need = innerN(f) - (f.soil || 0) - (f.dirt || 0), sk = 's_' + f.sp, empty = 0, SLc = slots(f); for (var e = 0; e < SLc.length; e++) if (!f.pl[e] && hasSoil(f, SLc[e][0], SLc[e][1])) empty++;
      var seedTxt = 'Semillas de ' + SPEC[f.sp].n + ' en la granja: ' + (f.seed[f.sp] || 0) + (empty ? ' · ' + empty + ' casillas con tierra esperan semilla (SEMBRAR usa las del núcleo, o llegan por cinta).' : '.');
      var l = [f.p < 1 ? 'Armándose: ' + Math.round(f.p * 100) + '%. Acerca el dron.' : (f.soil || 0) < innerN(f) ? 'Tierra: ' + (f.soil || 0) + ' de ' + innerN(f) + ' casillas' + (f.dirt ? ' (' + f.dirt + ' esperando en la tolva)' : '') + '. Mándale tierra por una cinta o con ECHAR TIERRA: en cada casilla con tierra crece una planta.' : f.wait === 'llena' ? 'La tolva está llena: pon una cinta debajo de ella o vacíala con el dron.' : ready ? 'Cortando lo que creció (' + ready + ' de ' + n + ' listas).' : 'Creciendo: nada listo todavía.',
        seedTxt, hopTxt(f), f.fert > 0 ? 'Fertilizante: ' + f.fert + ' (crece un 50% más rápido mientras dure).' : 'Sin fertilizante. Con fertilizante crece un 50% más rápido.', K(f).d];
      return { t: K(f).n.toUpperCase() + ' · ' + f.w + ' x ' + f.h, l: l, b: [
        f.k === 'a' ? ['ESPECIE: ' + SPEC[f.sp].n.toUpperCase(), function () { var i = SP_A.indexOf(f.sp); f.sp = SP_A[(i + 1) % SP_A.length]; h.save(); }] : null,
        ['SEMBRAR', function () { var m = Math.min(inv[sk] || 0, Math.max(0, empty - (f.seed[f.sp] || 0))); if (m <= 0) { h.toast(empty <= (f.seed[f.sp] || 0) ? 'Ya tiene semillas para todo lo que tiene tierra.' : 'No tienes ' + h.NAMES[sk].toLowerCase() + ': corta ' + (f.k === 'a' ? 'un ' + SPEC[f.sp].n : 'arbustos') + ' con el dron.'); return; } inv[sk] -= m; f.seed[f.sp] = (f.seed[f.sp] || 0) + m; h.save(); h.toast('Le pusiste ' + m + ' ' + h.NAMES[sk].toLowerCase() + ': la sierra las planta.'); }, f.p < 1 || !(inv[sk] > 0)],
        ['ECHAR TIERRA', function () { if (!near) { h.toast('Acerca el dron a la granja.'); return; } var m = Math.min(inv.tierra || 0, need); if (m <= 0) { h.toast(need <= 0 ? 'Ya tiene toda la tierra que necesita.' : 'No tienes tierra: la saca la grúa de la capa de tierra.'); return; } inv.tierra -= m; f.dirt = (f.dirt || 0) + m; h.save(); h.toast('El dron dejó ' + m + ' de tierra en la tolva: la sierra la reparte.'); }, f.p < 1 || need <= 0],
        ['ABONAR', function () { var m = Math.min(10, inv.fertilizante || 0, 30 - f.fert); if (m <= 0) { h.toast(f.fert >= 30 ? 'Ya tiene todo el fertilizante que cabe.' : 'No tienes fertilizante: hazlo en la abonador con azufre y agua.'); return; } inv.fertilizante -= m; f.fert += m; h.save(); h.toast('Le pusiste ' + m + ' de fertilizante.'); }, !(inv.fertilizante > 0)],
        ['VACIAR CON EL DRON', function () { if (!near) { h.toast('Acerca el dron a la tolva.'); return; } var parts = []; for (var k in f.hop) { var nk = h.coreRoom ? Math.min(f.hop[k], h.coreRoom(k)) : f.hop[k]; if (nk <= 0) continue; inv[k] = (inv[k] || 0) + nk; f.hop[k] -= nk; if (f.hop[k] <= 0) delete f.hop[k]; parts.push([k, nk]); } if (!parts.length) { h.toast('El núcleo está lleno de eso.'); return; } h.save(); if (h.pickup) h.pickup(parts, 'nucleo'); }, !Object.keys(f.hop).length],
        ['MEJORAS', function () { upSel = f; }, f.p < 1],
        ['QUITAR LA GRANJA', function () { remove(f); h.toast('Granja quitada: te devolví lo que costó.'); }],
        ['CERRAR', function () { sel = null; }]].filter(Boolean) };
    }
    function remove(f) { var L = list(), i = L.indexOf(f); if (i < 0) return; L.splice(i, 1); h.refund(cost(f.w, f.h)); var U0 = fup(f); ['c', 'h', 'k'].forEach(function (r) { for (var q = 0; q < U0[r]; q++) h.refund(UPF[r][q]); }); var inv = st().inv; for (var k in f.hop) inv[k] = (inv[k] || 0) + f.hop[k]; inv.fertilizante = (inv.fertilizante || 0) + (f.fert || 0); inv.tierra = (inv.tierra || 0) + (f.soil || 0) + (f.dirt || 0); for (var sk in (f.seed || {})) inv['s_' + sk] = (inv['s_' + sk] || 0) + f.seed[sk]; if (sel === f) sel = null; h.save(); }
    function selectAt(tx, ty) { var f = at(tx, ty); if (!f) return false; sel = sel === f ? null : f; return true; }

    // ---- guardar ----
    function serialize() { return list().map(function (f) { return { id: f.id, k: f.k, x0: f.x0, y0: f.y0, w: f.w, h: f.h, p: +(+f.p).toFixed(2), hop: f.hop, fert: f.fert || 0, soil: f.soil || 0, dirt: f.dirt || 0, up: fup(f), sp: f.sp, seed: f.seed || {}, ps: (f.ps || []).map(function (p2, i) { return f.pl && f.pl[i] ? String(SP_ALL.indexOf(p2)) : '-'; }).join(''), g: (f.g || []).map(function (g) { return Math.round(g * 99); }).join('.') }; }); }
    function parse(arr) {
      return (Array.isArray(arr) ? arr : []).slice(0, 6).filter(function (f) { return f && KIND[f.k] && f.w >= MIN && f.h >= MIN && f.w <= MAX && f.h <= MAX; }).map(function (o) {
        var f = { id: String(o.id || '').slice(0, 12) || Math.random().toString(36).slice(2, 10), k: o.k, x0: o.x0 | 0, y0: o.y0 | 0, w: o.w | 0, h: o.h | 0, p: Math.min(1, Math.max(0, +o.p || 0)), hop: {}, fert: Math.min(30, Math.max(0, o.fert | 0)), ft: 0, ph: 'idle' };
        f.soil = o.soil === undefined ? innerN(f) : Math.max(0, Math.min(innerN(f), o.soil | 0)); f.dirt = Math.max(0, Math.min(innerN(f), o.dirt | 0));
        for (var k in (o.hop || {})) if (h.NAMES[k]) f.hop[k] = Math.max(0, Math.min(CAP, o.hop[k] | 0));
        f.sy = f.y0 + f.h - 2; f.sx = f.x0 + f.w / 2;
        var ou = o.up || {}; f.up = { c: Math.min(2, Math.max(0, ou.c | 0)), h: Math.min(2, Math.max(0, ou.h | 0)), k: Math.min(2, Math.max(0, ou.k | 0)), s: ou.s ? 1 : 0 };
        if (SPEC[o.sp] && ((o.k === 'b') === (o.sp === 'arbusto'))) f.sp = o.sp; f.seed = {}; for (var sk in (o.seed || {})) if (SPEC[sk]) f.seed[sk] = Math.max(0, Math.min(99, o.seed[sk] | 0));
        var gs = String(o.g || '').split('.'); plantsOk(f); var pss = typeof o.ps === 'string' ? o.ps : null; for (var pi = 0; pi < f.pl.length; pi++) { var ch = pss ? pss.charAt(pi) : String(SP_ALL.indexOf(f.sp)); var sp3 = SP_ALL[+ch]; if (ch !== '-' && sp3) { f.pl[pi] = 1; f.ps[pi] = sp3; } } if (gs.length === f.g.length) for (var i = 0; i < gs.length; i++) f.g[i] = Math.min(1, Math.max(0, (+gs[i] || 0) / 99));
        return f;
      });
    }
    return {
      KIND: KIND, list: list, at: at, tap: tap, card: card, update: update, selectAt: selectAt, selected: function () { return sel; }, accept: accept, remove: remove,
      clear: function () { pa = pr = null; upSel = null; }, serialize: serialize, parse: parse,
      drawOnly: function (AM, ctx) { var s = st(); if (s.fm) s.fm.forEach(function (f) { plantsOk(f); draw(f, AM, ctx); }); }
    };
  }
  root.ExorFarm = { create: create, KIND: KIND };
})(typeof window !== 'undefined' ? window : globalThis);

;(function (r) { (r.__EXV = r.__EXV || {})['farm.js'] = '0.7.26.3'; /*EXV*/ })(typeof window !== 'undefined' ? window : globalThis);
