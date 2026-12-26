// Drones ayudantes de Exoryss (V0.7.23): la estación de drones (4 x 4, en industry.js como 'estDron') se une sola al
// núcleo más cercano (el central o un portátil) y fabrica hasta 4 drones chicos de cobre, sin armas. Cada estación
// tiene una tarea: cortar árboles, recoger piedras sueltas o llevar al núcleo lo que junta el dron principal.
// Trabajan en toda la zona de construcción de ese núcleo (V0.7.26; antes solo a 30 casillas), llevan 30 por viaje y se recargan en la estación
// (que gasta energía mientras carga). Lo que se guarda va en la estación (cuántos drones, tarea y fabricación);
// dónde está cada dron no se guarda: al entrar salen de sus plataformas.
(function (root) {
  'use strict';
  var TASKS = ['talar', 'piedra', 'llevar', 'nada'];
  var TASK_N = { talar: 'cortar árboles', piedra: 'recoger piedras sueltas', llevar: 'llevar al núcleo lo que junta tu dron', nada: 'descansar' };
  var TASK_B = { talar: 'CORTAR ÁRBOLES', piedra: 'RECOGER PIEDRAS', llevar: 'LLEVAR LO DEL DRON', nada: 'DESCANSAR' };
  var COST = { hierro: 15, cobre: 5, circuito: 2 }, BUILD_T = 60, MAXD = 4, CARRY = 30, SP = 6.5, SEARCH_R = 30, WIDE_R = 90; // primero buscan cerca; si no hay nada, hasta 90 casillas de la estación, solo en la zona del núcleo unido (V0.7.26.1)
  var UP2 = { metal: 40, procesador: 4 }, CAP2 = 45, SP2 = 1.6, WK2 = 0.6; // mejora de la estación (una sola): placas de metal y procesadores → drones negros, más rápidos y con más espacio
  var FLY_DRAIN = 1 / 110, WORK_DRAIN = 1 / 80, CHARGE = 1 / 18; // batería: ~2 minutos de vuelo, ~18 s para cargarse con toda la energía
  var PADS = [[1, 1], [3, 1], [1, 3], [3, 3]]; // plataformas (centro, en casillas desde la esquina de la estación)

  function create(h) {
    var CUR = null; function capOf() { return CUR && CUR.lv >= 2 ? CAP2 : CARRY; }
    var time = 0, fullT = 0, crew = new Map(), taken = new Map(), anims = [], near = [];
    function stations() { var L = (h.st().ind || []); return L.filter(function (b) { return b.t === 'estDron'; }); }
    function key(b) { return b.x + ',' + b.y; }
    function padPos(b, i) { var p = PADS[i]; return { x: b.x + p[0], y: b.y + p[1] }; }
    // ---- a qué núcleo está unida: al más cercano, el central o uno portátil ----
    function link(b) {
      if (b._lkT !== undefined && time - b._lkT < 2) return b._lk;
      b._lkT = time; var st = h.st(), c = { x: b.x + 2, y: b.y + 2 }, best = null, bd = 1e9;
      // V0.7.27: el núcleo central de la zona donde está la estación (cada central tiene su zona e inventario)
      if (st.core) { var sp = h.zonePart ? h.zonePart(c.x, c.y) : null, CL = h.centrals ? h.centrals() : [{ x: h.coreBody().x, y: h.coreBody().y, nm: st.core.nm }];
        CL.forEach(function (q) { if (sp && h.partHas && !h.partHas(sp, q.x, q.y, true)) return; if (!sp && !h.inMain(c.x, c.y)) return; var d0 = Math.hypot(q.x - c.x, q.y - c.y); if (d0 < bd) { bd = d0; best = { k: 'c', x: q.x, y: q.y, nm: q.nm ? 'a tu núcleo central «' + q.nm + '»' : 'a tu núcleo central' }; } }); }
      (h.pcs() || []).forEach(function (p) { var d = Math.hypot(p.x - c.x, p.y - c.y); if (d <= p.r + 3 && d < bd) { bd = d; best = { k: 'p', pc: p.pc, x: p.x, y: p.y, r: p.r, nm: p.pc.nm ? 'al núcleo portátil «' + p.pc.nm + '»' : 'al ' + p.nm.toLowerCase() }; } });
      // V0.7.26.1: solo la parte de la zona donde está la estación (no la de otra base tuya lejos)
      if (best && h.zonePart) best.part = h.zonePart(c.x, c.y);
      b._lk = best; return best;
    }
    // ¿esta casilla es de la zona de construcción del núcleo al que está unida la estación?
    function inArea(L, x, y) { if (!L) return false; if (L.part && h.partHas) { if (!h.partHas(L.part, x, y, L.k === 'c')) return false; if (L.k === 'c') return true; } else if (L.k === 'c') return h.inMain(x, y); return h.inZone(x, y) && Math.hypot(x - L.x, y - L.y) <= L.r + 0.5; }
    function want(task, ob) { return task === 'talar' ? !!(h.TREES[ob.type] || h.BUSH[ob.type]) : task === 'piedra' ? h.ROCK.test(ob.type) : false; }
    function okey(ob) { return Math.floor(ob.x) + ',' + Math.floor(ob.y); }
    function findTarget(b, D, L) {
      var best = null, bd = 1e9, c = { x: b.x + 2, y: b.y + 2 }, wr = L.k === 'c' ? WIDE_R : Math.min(WIDE_R, Math.hypot(L.x - c.x, L.y - c.y) + L.r + 2);
      var tries = [[D.x, D.y, 12], [c.x, c.y, SEARCH_R]];
      // toda la zona de construcción: es una búsqueda grande, así que cada estación la hace como mucho cada 3 s
      if (!(b._wsT > time)) tries.push([c.x, c.y, wr]);
      for (var t = 0; t < tries.length && !best; t++) {
        if (t === 2) b._wsT = time + 3;
        h.objectsNear(tries[t][0], tries[t][1], tries[t][2], near).forEach(function (ob) {
          if (!want(b.tk || 'talar', ob)) return; var d = Math.hypot(ob.x - D.x, ob.y - D.y); if (d >= bd) return; /* V0.7.29.6: lo caro (zona, ocupado) solo para el que ya es el más cercano: la búsqueda grande daba tirones */
          var k = okey(ob); if (taken.has(k) || h.mainBusy(k)) return;
          if (Math.hypot(ob.x - c.x, ob.y - c.y) > WIDE_R || !inArea(L, ob.x, ob.y) || h.occupied(Math.floor(ob.x), Math.floor(ob.y))) return;
          bd = d; best = ob;
        });
      }
      return best;
    }
    // núcleo lleno: lo que no cabe lo botan al piso (cae y se pierde) y siguen trabajando
    var drops = [];
    function dropRest(D) { var n = 0; for (var k in D.c) { n += D.c[k]; for (var j = 0; j < Math.min(3, D.c[k]); j++) drops.push({ k: k, x: D.x + (Math.random() - 0.5) * 0.8, y: D.y + (Math.random() - 0.5) * 0.5, z: D.z, t: 0 }); } D.c = {}; return n; }
    function drawDrops(dt, AM) {
      for (var i = drops.length - 1; i >= 0; i--) { var P = drops[i]; P.t += dt; if (P.t > 1.6) { drops.splice(i, 1); continue; }
        var zz = Math.max(0, P.z * (1 - P.t / 0.45)), a = P.t < 1 ? 1 : 1 - (P.t - 1) / 0.6; if (h.itemQ) h.itemQ(h.high, AM, P.k, P.x, P.y - zz * 0.35, 0.34, 0, a); }
    }
    // dónde dejan lo que llevan (V0.7.26.2): en el núcleo más cercano de su base: el central o un núcleo extra armado
    // (comparten el inventario). Antes iban siempre al central, aunque quedara lejos.
    function dropAt(D, L) {
      if (L.k !== 'c') return L; var best = L, bd = Math.hypot(L.x - D.x, L.y - D.y), sc = h.st().sc || [];
      for (var i = 0; i < sc.length; i++) { var q = sc[i]; if (q.p < 1) continue; var S = 2 + (q.lv || 1), cx = q.x + S / 2, cy = q.y + S / 2; if (L.part && h.partHas && !h.partHas(L.part, cx, cy, true)) continue; var d = Math.hypot(cx - D.x, cy - D.y); if (d < bd) { bd = d; best = { x: cx, y: cy }; } }
      return best;
    }
    function carryN(D) { var n = 0; for (var k in D.c) n += D.c[k]; return n; }
    function addCarry(D, y) { var room = capOf() - carryN(D); for (var k in y) { var n = Math.min(y[k] | 0, room); if (n <= 0) continue; D.c[k] = (D.c[k] || 0) + n; room -= n; } }
    function deliver(D, L) {
      var parts = [];
      for (var k in D.c) { var n = D.c[k]; if (n <= 0) continue; var m = 0;
        if (L.k === 'c') { var iv = h.invAt ? h.invAt(L.x, L.y) : h.inv(); m = Math.min(n, h.coreRoomAt ? h.coreRoomAt(L.x, L.y, k) : h.coreRoom(k)); if (m > 0) iv[k] = (iv[k] || 0) + m; while (m < n && h.toStore(k)) m++; }
        else m = h.putPC(L.pc, k, n) || 0;
        if (m > 0) { D.c[k] -= m; parts.push([k, m]); } if (D.c[k] <= 0) delete D.c[k]; }
      if (parts.length) { h.pickup(parts); h.save(); }
      return carryN(D) === 0;
    }
    function sync(b) {
      var k = key(b), L = crew.get(k); if (!L) { L = []; crew.set(k, L); }
      var n = b.p >= 1 ? Math.max(0, Math.min(MAXD, b.hd | 0)) : 0;
      while (L.length < n) { var i = L.length, p = padPos(b, i); L.push({ i: i, x: p.x, y: p.y, z: 0, ang: 0, ph: 'base', bat: 1, c: {}, t: Math.random() * 1.5, rot: Math.random() * 6 }); }
      while (L.length > n) { var D = L.pop(); if (D.tg) taken.delete(D.tg); }
      return L;
    }
    function goTo(D, x, y, dt, alt) {
      var dx = x - D.x, dy = y - D.y, d = Math.hypot(dx, dy); D.z += ((alt === undefined ? 1 : alt) - D.z) * Math.min(1, dt * 3);
      if (d < 0.08) { D.x = x; D.y = y; return true; }
      var s = Math.min(d, SP * (CUR && CUR.lv >= 2 ? SP2 : 1) * dt); D.x += dx / d * s; D.y += dy / d * s; var a = Math.atan2(dy, dx) + Math.PI / 2, da = Math.atan2(Math.sin(a - D.ang), Math.cos(a - D.ang)); D.ang += da * Math.min(1, dt * 6);
      return d < 0.3;
    }
    function tick(b, D, L, dt, sat) {
      CUR = b; D.blk = b.lv >= 2;
      var pad = padPos(b, D.i), task = b.tk || 'talar';
      // V0.7.26.1: un dron que se aleja mucho más que su límite (se fue a otra base) reaparece en su plataforma con lo que llevaba
      var far = Math.hypot(D.x - pad.x, D.y - pad.y);
      if (far > WIDE_R + 40) { if (D.tg) taken.delete(D.tg); D.tg = null; D.ob = null; D.x = pad.x; D.y = pad.y; D.z = 0; D.ph = 'base'; D.t = 1; }
      if (D.ph !== 'base') D.bat = Math.max(0, D.bat - dt * (D.ph === 'cortar' ? WORK_DRAIN : FLY_DRAIN));
      switch (D.ph) {
        case 'base': // en su plataforma: se carga y sale cuando hay algo que hacer
          D.z += (0 - D.z) * Math.min(1, dt * 3); if (D.bat < 1) { D.bat = Math.min(1, D.bat + dt * CHARGE * sat); D.chg = sat > 0; } else D.chg = false;
          if (carryN(D) && L && deliver(D, L) === false) dropRest(D);
          D.t -= dt; if (D.t > 0 || D.bat < 0.55 || !L || task === 'nada') break; D.t = 1.2 + Math.random();
          if (task === 'llevar') { var hp0 = h.pos(); if (h.holdN() > 0 && inArea(L, hp0.x, hp0.y) && Math.hypot(hp0.x - b.x - 2, hp0.y - b.y - 2) <= WIDE_R) D.ph = 'buscarDron'; break; }
          var ob = findTarget(b, D, L); if (ob) { D.tg = okey(ob); D.ob = ob; taken.set(D.tg, D); D.ph = 'ir'; }
          break;
        case 'ir': // vuela hasta el árbol o la roca
          if (!D.ob || !h.alive(D.ob)) { if (D.tg) taken.delete(D.tg); D.tg = null; D.ob = null; D.ph = carryN(D) ? 'llevar' : 'base'; break; }
          if (goTo(D, D.ob.x, D.ob.y - 0.15, dt)) { D.ph = 'cortar'; D.w = 0; D.dur = (1.3 + (D.ob.s || 1) * 0.5) * (CUR && CUR.lv >= 2 ? WK2 : 1); }
          break;
        case 'cortar': // rayo de corte; al terminar se lleva lo que sacó (hasta 10 por viaje)
          D.w += dt; if (!h.alive(D.ob)) { taken.delete(D.tg); D.tg = null; D.ob = null; D.ph = carryN(D) ? 'llevar' : 'base'; break; }
          if (D.w >= D.dur) { var o = D.ob; taken.delete(D.tg); D.tg = null; D.ob = null; addCarry(D, h.take(o)); anims.push({ o: o, D: D, t: 0 });
            if (carryN(D) >= capOf() - 3 || D.bat < 0.25) { D.ph = 'llevar'; break; }
            var ob2 = findTarget(b, D, L); if (ob2) { D.tg = okey(ob2); D.ob = ob2; taken.set(D.tg, D); D.ph = 'ir'; } else D.ph = 'llevar'; }
          break;
        case 'buscarDron': // tarea llevar: va hasta tu dron y le saca hasta 10 de la bodega
          var p = h.pos(); if (!h.holdN() || !inArea(L, p.x, p.y) || Math.hypot(p.x - b.x - 2, p.y - b.y - 2) > WIDE_R) { D.ph = carryN(D) ? 'llevar' : 'volver'; break; }
          if (goTo(D, p.x + Math.cos(D.i * 1.6) * 1.3, p.y + Math.sin(D.i * 1.6) * 1.3, dt, 1.2)) { var got = h.takeHold(capOf() - carryN(D)); for (var k in got) D.c[k] = (D.c[k] || 0) + got[k]; D.ph = 'llevar'; }
          break;
        case 'llevar': // al núcleo unido
          if (!L) { D.ph = 'volver'; break; }
          var dp = dropAt(D, L);
          if (goTo(D, dp.x + Math.cos(D.i * 1.7) * 0.8, dp.y + Math.sin(D.i * 1.7) * 0.5, dt)) {
            if (!deliver(D, L)) { dropRest(D); if (!(fullT > time)) { fullT = time + 60; h.toast('El núcleo está lleno: los drones ayudantes botan al piso lo que no cabe y siguen trabajando.'); } }
            D.ph = 'volver'; if (D.bat >= 0.4 && task !== 'llevar') { var ob3 = findTarget(b, D, L); if (ob3) { D.tg = okey(ob3); D.ob = ob3; taken.set(D.tg, D); D.ph = 'ir'; } } }
          break;
        case 'volver':
          if (goTo(D, pad.x, pad.y, dt)) { D.ph = 'base'; D.t = 0.6 + Math.random(); }
          break;
      }
      if (D.ph !== 'base' && D.ph !== 'volver' && D.ph !== 'llevar' && D.bat < 0.12) { if (D.tg) taken.delete(D.tg); D.tg = null; D.ob = null; D.ph = carryN(D) ? 'llevar' : 'volver'; }
    }
    // ---- dibujo ----
    function drawDrone(D, AM, k) {
      var q = h.quad, hi = h.high, x = D.x, y = D.y - D.z * 0.35, sz = 1.15, FC = h.FC;
      q(h.low, D.x + 0.25 + D.z * 0.6, D.y + 0.3 + D.z * 0.7, sz * 0.9, sz * 0.9, D.ang, AM.sombra, 0, 0, 0, 0.32 - D.z * 0.1, 0);
      if (carryN(D)) { var bk = null, bn = 0; for (var c in D.c) if (D.c[c] > bn) { bn = D.c[c]; bk = c; } if (bk && h.itemQ) h.itemQ(hi, AM, bk, x, y + 0.42, 0.42, 0); }
      var dsp = D.blk && AM.droneN ? AM.droneN : AM.drone1; if (dsp) q(hi, x, y, sz, sz, D.ang, dsp, 1, 1, 1, 1, 0); /* con la estación mejorada, drones negros */
      if (AM.rotor && D.z > 0.05) { D.rot += 0.9; for (var i = 0; i < 4; i++) { var a = D.ang + Math.PI / 4 + i * Math.PI / 2, rx = x + Math.cos(a - Math.PI / 2) * 0.42, ry = y + Math.sin(a - Math.PI / 2) * 0.42; q(hi, rx, ry, 0.42, 0.42, D.rot + i, AM.rotor, 1, 1, 1, 0.7, 0); } }
      var bl = Math.sin(time * 6 + D.i) > 0.6; if (bl) q(hi, x, y, 0.3, 0.3, 0, AM.brillo, D.bat < 0.25 ? 1 : FC[0], D.bat < 0.25 ? 0.3 : FC[1], D.bat < 0.25 ? 0.25 : FC[2], 0.85, 1);
      if (D.ph === 'cortar' && D.ob) { var fl = 0.7 + 0.3 * Math.sin(time * 40 + D.i); h.seg(hi, x, y, D.ob.x, D.ob.y, 0.12, null, FC[0], FC[1], FC[2], 0.85 * fl, 2); q(hi, D.ob.x, D.ob.y, 0.9, 0.9, 0, AM.brillo, FC[0], FC[1], FC[2], 0.8 * fl, 1); }
      if (D.ph === 'base' && D.chg) q(hi, D.x, D.y + 0.55, 0.5 * D.bat, 0.08, 0, null, 0.45, 1, 0.5, 0.9, 7);
    }
    function drawAnims(dt, AM) {
      for (var i = anims.length - 1; i >= 0; i--) { var A = anims[i], o = A.o, u = Math.min(1, (A.t += dt) / 0.7), uu = u * u, D = A.D; if (u >= 1) { anims.splice(i, 1); continue; }
        var bx = o.x + (D.x - o.x) * uu, by = o.y + (D.y - o.y) * uu, s = (o.s || 1) * (h.TREES[o.type] ? 1.38 : 1.25) * (1 - uu * 0.9), uv = AM[o.type + o.v] || AM[o.type + '0']; if (uv) h.quad(h.high, bx, by, s, s, A.t * 4, uv, 1, 1, 1, 1 - uu * 0.4, 0); }
    }
    // ---- fabricación: el dron se imprime por capas en su plataforma, con un cabezal que va subiendo, y una raya de carga ----
    function drawPrint(b, AM) {
      var i = Math.min(MAXD - 1, b.hd | 0), p = padPos(b, i), f = 1 - Math.max(0, Math.min(1, b.ht / BUILD_T)), sz = 1.15, q = h.quad, hi = h.high, FC = h.FC, uv = AM.drone1;
      if (!uv) return;
      var top = p.y - sz / 2, cut = top + sz * (1 - f), ph = sz * f;
      // plano del dron en líneas del color de la facción (lo que falta imprimir)
      var ga = 0.55 + 0.2 * Math.sin(time * 4), A = sz * 0.36, hx = sz * 0.15, hy = sz * 0.19;
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (d) { h.seg(hi, p.x + d[0] * 0.08, p.y + d[1] * 0.08, p.x + d[0] * A, p.y + d[1] * A, 0.035, null, FC[0], FC[1], FC[2], ga, 3); q(hi, p.x + d[0] * A, p.y + d[1] * A, 0.2, 0.2, 0, null, FC[0], FC[1], FC[2], ga * 0.5, 3); });
      [[-hx, -hy, hx, -hy], [hx, -hy, hx, hy], [hx, hy, -hx, hy], [-hx, hy, -hx, -hy]].forEach(function (e) { h.seg(hi, p.x + e[0], p.y + e[1], p.x + e[2], p.y + e[3], 0.035, null, FC[0], FC[1], FC[2], ga, 3); });
      if (ph > 0.01) q(hi, p.x, cut + ph / 2, sz, ph, 0, [uv[0], uv[3] - (uv[3] - uv[1]) * f, uv[2], uv[3]], 1, 1, 1, 1, 0); // lo ya impreso, de abajo hacia arriba
      var sweep = Math.sin(time * 7) * 0.45; q(hi, p.x, cut, sz * 1.1, 0.16, 0, AM.brillo, FC[0], FC[1], FC[2], 0.6, 1); q(hi, p.x, cut, sz * 1.05, 0.05, 0, null, 0.25, 0.27, 0.3, 0.95, 3); // brazo del cabezal y la boquilla que va y viene
      q(hi, p.x + sweep, cut, 0.12, 0.12, 0, null, 0.95, 0.75, 0.3, 1, 3); q(hi, p.x + sweep, cut, 0.5, 0.5, 0, AM.brillo, 1, 0.75, 0.3, 0.55, 1);
      q(hi, p.x - sz * 0.62, p.y, 0.06, sz * 1.1, 0, null, 0.55, 0.58, 0.62, 0.95, 3); q(hi, p.x + sz * 0.62, p.y, 0.06, sz * 1.1, 0, null, 0.55, 0.58, 0.62, 0.95, 3); // rieles a los lados
      var bw = 1.1, by2 = p.y + 0.6; q(hi, p.x, by2, bw + 0.08, 0.17, 0, null, 0.06, 0.07, 0.08, 0.95, 3); q(hi, p.x - bw / 2 + bw * f / 2, by2, bw * f, 0.11, 0, null, FC[0], FC[1], FC[2], 1, 3); // raya de carga
    }
    // ---- tarjeta de la estación (la llama industry.js) ----
    function card(b, l, btns) {
      if (b.p < 1) return;
      var L = link(b), n = b.hd | 0, Ls = crew.get(key(b)) || [], work = Ls.filter(function (D) { return D.ph !== 'base'; }).length, chg = Ls.filter(function (D) { return D.ph === 'base' && D.chg; }).length;
      l.push(L ? 'Unida ' + L.nm + '. Trabajan en su zona de construcción, hasta ' + WIDE_R + ' casillas de la estación (primero lo más cercano). Si el núcleo se llena, botan al piso lo que no cabe y siguen.' : 'Sin núcleo cerca: ponla dentro de la zona de un núcleo para que trabaje.');
      l.push('Drones: ' + n + ' de ' + MAXD + (n ? ' · trabajando ' + work + ' · cargándose ' + chg : '') + '. Llevan ' + (b.lv >= 2 ? CAP2 : CARRY) + ' por viaje' + (b.lv >= 2 ? ', más rápido (estación mejorada).' : '.'));
      l.push('Tarea: ' + TASK_N[b.tk || 'talar'] + '.');
      if (b.ht > 0) l.push('Fabricando un dron: ' + Math.round((1 - b.ht / BUILD_T) * 100) + '% · faltan ' + Math.ceil(b.ht) + ' s (cada dron tarda 1 minuto).');
      if (n && b.net && b.net.sat <= 0) l.push('Sin energía: los drones no se recargan.');
      btns.push(['TAREA: ' + TASK_B[b.tk || 'talar'], function () { var i = TASKS.indexOf(b.tk || 'talar'); b.tk = TASKS[(i + 1) % TASKS.length]; h.save(); }]);
      var can = n < MAXD && !(b.ht > 0), pay = h.payable(COST);
      if (b.lv >= 2) l.push('Mejorada con placas de metal y procesadores: drones negros, vuelan y trabajan más rápido y llevan ' + CAP2 + ' por viaje.'); else { l.push('Mejora (una sola): ' + h.costTxt(UP2) + ' → drones negros, más rápidos y con más espacio (' + CAP2 + ' por viaje en vez de ' + CARRY + ').'); btns.push(['MEJORAR', function () { if (b.lv >= 2) return; if (!h.payable(UP2)) { h.toast('La mejora cuesta ' + h.costTxt(UP2) + '.'); return; } h.pay(UP2); b.lv = 2; h.save(); h.toast('Estación de drones mejorada: drones negros, más rápidos y con más espacio.'); }, !h.payable(UP2), 'prim']); }
      if (n < MAXD) btns.push([b.ht > 0 ? 'FABRICANDO DRON…' : 'FABRICAR DRON · ' + h.costTxt(COST), function () { if (!can) return; if (!h.payable(COST)) { h.toast('Un dron ayudante cuesta ' + h.costTxt(COST) + '.'); return; } h.pay(COST); b.ht = BUILD_T; h.save(); h.toast('Fabricando un dron ayudante: listo en 1 minuto.'); }, !can || !pay, 'prim']);
    }
    function update(dt, AM, ctx) {
      time += dt; var S = stations(), seen = {};
      S.forEach(function (b) {
        var k = key(b); seen[k] = 1; if (b.p < 1 || b.hung) return;
        if (b.ht > 0) { b.ht -= dt; if (b.ht <= 0) { b.ht = 0; b.hd = Math.min(MAXD, (b.hd | 0) + 1); h.save(); h.toast('Dron ayudante listo en la estación de drones.'); } }
        if (b.ht > 0) drawPrint(b, AM);
        var L = link(b), Ls = sync(b), sat = b.net ? b.net.sat : 0, nChg = 0;
        Ls.forEach(function (D) { tick(b, D, L, dt, sat); if (D.ph === 'base' && D.bat < 1) nChg++; });
        b.pwd = 0.1 + 0.45 * nChg; b.on = nChg > 0; // gasta energía mientras carga drones
        if (Math.abs((b._pw0 || 0) - b.pwd) > 0.01) b._pw0 = b.pwd;
      });
      crew.forEach(function (L, k) { if (!seen[k]) { L.forEach(function (D) { if (D.tg) taken.delete(D.tg); }); crew.delete(k); } });
      drawAnims(dt, AM); drawDrops(dt, AM);
      crew.forEach(function (L) { L.forEach(function (D) { if (Math.abs(D.x - ctx.cam.x) < ctx.hw + 2 && Math.abs(D.y - ctx.cam.y) < ctx.hh + 2) drawDrone(D, AM); }); });
    }
    function refundOf(b) { var n = (b.hd | 0) + (b.ht > 0 ? 1 : 0), o = {}; for (var k in COST) o[k] = COST[k] * n; return n ? o : null; }
    return { update: update, card: card, refundOf: refundOf, COST: COST, count: function () { var n = 0; crew.forEach(function (L) { n += L.length; }); return n; }, _crew: crew, _dropAt: dropAt, _link: link };
  }
  // guardado de la estación en el campo de filtro: "h" + tarea + drones + segundos que faltan para el próximo
  function ser(b) { return 'h' + Math.max(0, TASKS.indexOf(b.tk || 'talar')) + Math.max(0, Math.min(MAXD, b.hd | 0)) + (b.ht > 0 ? Math.ceil(b.ht) : '') + (b.lv >= 2 ? 'n' : ''); }
  function load(b, s) { var m = /^h(\d)(\d)(\d{0,3})(n?)$/.exec(s || ''); if (!m) return; b.tk = TASKS[+m[1]] || 'talar'; b.hd = Math.min(MAXD, +m[2]); b.ht = m[3] ? Math.min(BUILD_T, +m[3]) : 0; if (m[4]) b.lv = 2; }
  root.ExorHelpers = { create: create, ser: ser, load: load, COST: COST, MAXD: MAXD };
})(typeof window !== 'undefined' ? window : globalThis);
;(function (r) { (r.__EXV = r.__EXV || {})['helpers.js'] = '0.7.29.6'; /*EXV*/ })(typeof window !== 'undefined' ? window : globalThis);
