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
  var NAMES = { madera: 'Madera', hojas: 'Hojas', litio: 'Litio', piezas: 'Piezas' };
  var QB = 1024;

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
    var mode = 'vista', tool = null, sel = null, bp = null, awaitMove = false;
    var hook = { x: 0, y: 0, vx: 0, vy: 0, init: false }, drop = null;
    var marks = new Map(), cut = null, falls = [], probes = [], dust = [], zone = null, toastT = 0;
    var near = [], lastChunk = '', time = 0, uiT = 0, cardKey = '', toolsKey = '', invKey = '';
    var pos = { x: 0, y: 0 }, view = { zoom: 30, zMin: 10 }, sun = 1, solarTxt = '';

    // ---------- guardar y cargar ----------
    function fresh() { return { v: 1, core: null, inv: { madera: KIT.madera, hojas: KIT.hojas, litio: KIT.litio, piezas: KIT.piezas }, hold: { madera: 0, hojas: 0 }, bld: [] }; }
    function parse(txt) {
      try {
        var s = JSON.parse(txt); if (!s || s.v !== 1) return null;
        s.inv = s.inv || {}; s.hold = s.hold || { madera: 0, hojas: 0 }; s.bld = Array.isArray(s.bld) ? s.bld.slice(0, 40) : [];
        ['madera', 'hojas', 'litio', 'piezas'].forEach(function (k) { s.inv[k] = Math.max(0, +s.inv[k] || 0); });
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
      if (st.core) makeZone();
      hook.init = false; refreshUI(true);
    }
    function save() { dirty = true; }
    function flush() {
      if (!dirty || !st) return; dirty = false;
      var copy = { v: 1, core: st.core, inv: st.inv, hold: st.hold, bld: st.bld.map(function (b) { return { k: b.k, x: +b.x.toFixed(2), y: +b.y.toFixed(2), a: +(b.a || 0).toFixed(2), p: +b.p.toFixed(3), b: +b.b.toFixed(3) }; }) };
      var txt = JSON.stringify(copy);
      try { localStorage.setItem('exoryss_base1', txt); } catch (e) {}
      if (Net && Net.uid()) Net.save(txt);
    }

    // ---------- avisos ----------
    function toast(t) { if (o.toast) o.toast(t); }

    // ---------- zona de construcción ----------
    // Círculo alrededor del núcleo, pero solo lo que se alcanza sin cruzar agua: un río la corta.
    function makeZone() {
      var c = st.core, N = ZR * 2 + 5, x0 = Math.floor(c.x) - ZR - 2, y0 = Math.floor(c.y) - ZR - 2;
      var land = new Uint8Array(N * N), mask = new Uint8Array(N * N), seen = new Uint8Array(N * N);
      for (var j = 0; j < N; j++) for (var i = 0; i < N; i++) {
        var wx = x0 + i + 0.5, wy = y0 + j + 0.5, dx = wx - c.x, dy = wy - c.y;
        if (dx * dx + dy * dy > ZR * ZR) continue;
        land[j * N + i] = world.tileInfo(wx, wy).water ? 0 : 1;
      }
      var si = Math.floor(c.x) - x0, sj = Math.floor(c.y) - y0, q = [sj * N + si];
      seen[q[0]] = 1;
      while (q.length) {
        var p = q.pop(); if (!land[p]) continue;
        mask[p] = 255;
        var pi = p % N, pj = (p / N) | 0;
        if (pi > 0 && !seen[p - 1]) { seen[p - 1] = 1; q.push(p - 1); }
        if (pi < N - 1 && !seen[p + 1]) { seen[p + 1] = 1; q.push(p + 1); }
        if (pj > 0 && !seen[p - N]) { seen[p - N] = 1; q.push(p - N); }
        if (pj < N - 1 && !seen[p + N]) { seen[p + N] = 1; q.push(p + N); }
      }
      var n = 0; for (var k = 0; k < mask.length; k++) if (mask[k]) n++;
      zone = { x0: x0, y0: y0, N: N, mask: mask, tiles: n };
      R.setZone(mask, x0, y0, N);
    }
    function inZone(x, y) {
      if (!zone) return false;
      var i = Math.floor(x) - zone.x0, j = Math.floor(y) - zone.y0;
      return i >= 0 && j >= 0 && i < zone.N && j < zone.N && zone.mask[j * zone.N + i] > 0;
    }
    function panelPos() { return { x: st.core.x + 2.7, y: st.core.y + 0.5 }; }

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
      var pp = { x: x + 2.7, y: y + 0.5 };
      if (world.tileInfo(pp.x, pp.y).water) return 'Aquí no: el panel solar quedaría en el agua.';
      return '';
    }
    function dropCore() {
      if (!st || st.core || drop) return;
      var x = hook.x, y = hook.y, why = canDrop(x, y);
      if (why) { toast(why); return; }
      drop = { x: x, y: y, t: 0 };
      o.audio && o.audio.blip && o.audio.blip('click');
    }
    function landCore() {
      var x = drop.x, y = drop.y; drop = null;
      st.core = { x: +x.toFixed(2), y: +y.toFixed(2), hp: 100 }; // hp: para cuando se pueda destruir (PvP y PvE más adelante)
      // lo que quedó debajo del núcleo y del panel se aplasta
      var pp = panelPos();
      R.objectsNear(x, y, 2.0, near).concat(R.objectsNear(pp.x, pp.y, 1.6, [])).forEach(function (ob) { if (BLOCK.test(ob.type) || TREES[ob.type]) cutTree(Math.floor(ob.x), Math.floor(ob.y)); });
      for (var i = 0; i < 14; i++) { var a = i / 14 * 6.283; dust.push({ x: x + Math.cos(a) * 1.2, y: y + Math.sin(a) * 1.2, vx: Math.cos(a) * 3, vy: Math.sin(a) * 3, t: 0, life: 0.9 + Math.random() * 0.4, s: 1 + Math.random() }); }
      makeZone();
      if (Net) Net.setCore(st.core, fi);
      toast('Núcleo en tierra. Tu zona de construcción se ve al alejar la cámara.');
      o.audio && o.audio.blip && o.audio.blip('back');
      save(); refreshUI(true);
    }
    function canLift() { return st && st.core && !st.bld.length && Math.hypot(pos.x - st.core.x, pos.y - st.core.y) < 4; }
    function liftCore() {
      if (!canLift()) return;
      hook.x = st.core.x; hook.y = st.core.y; hook.vx = hook.vy = 0;
      st.core = null; zone = null; R.setZone(new Uint8Array(1), 0, 0, 1);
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
      if (!loaded || mode === 'vista') return;
      if (mode === 'comando') {
        if (awaitMove && sel) { sel.tx = x; sel.ty = y; sel.st = 'mover'; awaitMove = false; toast('En camino.'); refreshUI(true); return; }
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
      // sin herramienta: tocar el núcleo muestra su información
      if (st.core && Math.hypot(st.core.x - x, st.core.y - y) < 2.4) { sel = 'core'; refreshUI(true); }
    }

    // ---------- plano de una máquina ----------
    function bpCheck(b) {
      if (!st.core) return 'Primero suelta el núcleo.';
      for (var i = 0; i < 4; i++) { var px = b.x + CX[i] * 0.9, py = b.y + CY[i] * 0.9; if (!inZone(px, py)) return 'Fuera de tu zona de construcción.'; if (world.tileInfo(px, py).water) return 'Hay agua debajo.'; }
      if (Math.hypot(b.x - st.core.x, b.y - st.core.y) < 2.9) return 'Choca con el núcleo.';
      var pp = panelPos(); if (Math.hypot(b.x - pp.x, b.y - pp.y) < 2.2) return 'Choca con el panel solar.';
      for (var j = 0; j < st.bld.length; j++) if (Math.hypot(b.x - st.bld[j].x, b.y - st.bld[j].y) < 2.3) return 'Choca con otra máquina.';
      var obs = R.objectsNear(b.x, b.y, 1.5, near);
      for (var k = 0; k < obs.length; k++) if (BLOCK.test(obs[k].type)) return TREES[obs[k].type] ? 'Hay un árbol: tálalo primero.' : 'Hay una roca en el lugar.';
      return '';
    }
    function hasCost(c) { for (var k in c) if ((st.inv[k] || 0) < c[k]) return false; return true; }
    function confirmBp() {
      if (!bp) return; var why = bpCheck(bp); if (why) { toast(why); return; }
      if (!hasCost(COST.minera)) { toast('Faltan materiales.'); return; }
      for (var k in COST.minera) st.inv[k] -= COST.minera[k];
      st.bld.push({ k: 'minera', x: bp.x, y: bp.y, a: bp.a, p: 0, b: 0.3, st: 'armando' });
      bp = null; tool = null; save();
      toast('Plano confirmado. El dron la arma con su proyector si está cerca.');
      refreshUI(true);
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
        quad(high, c.x + 0.5, c.y + 0.6, 3.4, 3.4, 0, AM.sombra, 0, 0, 0, 0.5, 0);
        quad(high, c.x, c.y, 3.2, 3.2, 0, AM['nucleo_' + c.f] || AM.nucleo, 1, 1, 1, 1, 0);
      });
      // núcleo propio y panel solar
      if (st.core) {
        var c = st.core, pp = panelPos();
        quad(high, c.x + 0.5, c.y + 0.6, 3.5, 3.5, 0, AM.sombra, 0, 0, 0, 0.55, 0);
        quad(high, pp.x + 0.35, pp.y + 0.45, 2.3, 2.0, 0, AM.sombra, 0, 0, 0, 0.45, 0);
        quad(high, pp.x, pp.y, 2.2, 2.2, 0, AM.panel, 1, 1, 1, 1, 0);
        quad(high, c.x, c.y, 3.2, 3.2, 0, AM.nucleo, 1, 1, 1, 1, 0);
        var pulse = 0.35 + 0.15 * Math.sin(time * 2.2);
        quad(high, c.x, c.y, 2.4, 2.4, 0, AM.brillo, FC[0], FC[1], FC[2], pulse, 1);
        if (sun > 0.05) quad(high, pp.x, pp.y, 2.6, 2.6, 0, AM.brillo, 0.5, 0.7, 1, 0.12 * sun, 1);
        if (sel === 'core') quad(low, c.x, c.y, 4.6, 4.6, 0, null, FC[0], FC[1], FC[2], 0.9, 5);
      }
      // núcleo cayendo
      if (drop) {
        drop.t += dt; var f = clamp(drop.t / 0.45, 0, 1), e = f * f;
        var sc = 0.78 + 0.22 * e, sh = (1 - e) * 1.4;
        quad(high, drop.x + 0.5 + sh, drop.y + 0.6 + sh, 3.5 * sc, 3.5 * sc, 0, AM.sombra, 0, 0, 0, 0.35 + 0.2 * e, 0);
        quad(high, drop.x, drop.y, 3.2 * sc, 3.2 * sc, 0, AM.nucleo, 1, 1, 1, 1, 0);
        if (f >= 1) landCore();
      }
      // máquinas
      st.bld.forEach(function (b) { updMachine(b, dt, AM); });
      // plano
      if (bp && mode === 'construir' && tool === 'minera') {
        var why = bpCheck(bp), ok = !why && hasCost(COST.minera);
        var col = ok ? [0.35, 0.75, 1] : [1, 0.32, 0.3];
        quad(low, bp.x, bp.y, 2.6, 2.6, 0, null, col[0], col[1], col[2], 0.9, 5);
        quad(high, bp.x, bp.y, 2.2, 2.2, bp.a, AM.minera, col[0], col[1], col[2], 0.95, 4);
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
        var lf = p.t / p.life; quad(high, p.x, p.y, p.s * (1 + lf * 1.5), p.s * (1 + lf * 1.5), 0, null, 0.62, 0.55, 0.45, 0.35 * (1 - lf), 7);
      }
      // gancho y cuerda (al final: cuelga del dron)
      var hookA = carrying ? 1 : 0.85, hs = carrying ? 0.78 : 1;
      if (carrying) {
        quad(high, hook.x + 1.1, hook.y + 1.3, 3.2 * hs, 3.2 * hs, 0, AM.sombra, 0, 0, 0, 0.35, 0);
        quad(high, hook.x, hook.y, 3.2 * hs, 3.2 * hs, Math.sin(time * 1.3) * 0.08 + hook.vx * 0.03, AM.nucleo, 1, 1, 1, 1, 0);
      }
      seg(high, pos.x, pos.y, hook.x, hook.y, 0.09, null, 0.16, 0.18, 0.2, hookA, 3);
      quad(high, hook.x, hook.y, carrying ? 0.7 : 0.55, carrying ? 0.7 : 0.55, 0, AM.gancho, 1, 1, 1, 1, 0);

      // descargar la bodega del dron en el núcleo
      if (st.core && (st.hold.madera || st.hold.hojas) && inZone(pos.x, pos.y) && Math.hypot(pos.x - st.core.x, pos.y - st.core.y) < ZR) {
        var m = st.hold.madera, h = st.hold.hojas;
        st.inv.madera += m; st.inv.hojas += h; st.hold.madera = st.hold.hojas = 0; save();
        toast('Al núcleo: +' + m + ' madera' + (h ? ', +' + h + ' hojas' : '') + ' (madera ' + Math.floor(st.inv.madera) + ', hojas ' + Math.floor(st.inv.hojas) + ').');
      }
      // guardar de vez en cuando
      saveT -= dt; if (saveT <= 0) { saveT = 4; flush(); }
      uiT -= dt; if (uiT <= 0) { uiT = 0.25; refreshUI(false); }
      return ovl;
    }

    function holdN() { return st.hold.madera + st.hold.hojas; }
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

    // ---------- máquina minera ----------
    function updMachine(b, dt, AM) {
      if (b.p < 1) {
        var d = Math.hypot(b.x - pos.x, b.y - pos.y);
        if (d < BUILD_RANGE && st.core) {
          b.p = Math.min(1, b.p + dt / 7);
          // proyector: un haz ancho y dos finos que recorren la máquina
          seg(high, pos.x, pos.y, b.x, b.y, 1.6, null, FC[0], FC[1], FC[2], 0.22, 2);
          for (var s = 0; s < 2; s++) {
            var sw = Math.sin(time * 3 + s * 2.1), ex = b.x + Math.cos(b.a) * sw * 0.9, ey = b.y + (s ? 0.8 : -0.8) * Math.cos(time * 2 + s);
            seg(high, pos.x, pos.y, ex, ey, 0.1, null, FC[0], FC[1], FC[2], 0.85, 2);
            quad(high, ex, ey, 0.6, 0.6, 0, AM.brillo, FC[0], FC[1], FC[2], 0.9, 1);
          }
          if (b.p >= 1) { b.st = 'quieta'; toast('Máquina minera lista. Pásate al modo COMANDO para darle órdenes.'); o.audio && o.audio.blip && o.audio.blip('back'); save(); refreshUI(true); }
          else if (Math.random() < dt * 2) save();
        }
        quad(high, b.x, b.y, 2.2, 2.2, b.a, AM.minera, 0.35, 0.75, 1, 0.9 * (1 - b.p) + 0.1, 4);
        if (b.p > 0) quad(high, b.x, b.y, 2.2, 2.2, b.a, AM.minera, 1, 1, 1, b.p, 0);
        return;
      }
      // moverse
      if (b.st === 'mover' || b.st === 'cargar') {
        var tx = b.tx, ty = b.ty;
        if (b.st === 'cargar' && st.core) { var pp = panelPos(); tx = pp.x; ty = pp.y + 2.2; }
        var dx = tx - b.x, dy = ty - b.y, L = Math.hypot(dx, dy);
        if (L < 0.4) { b.st = b.st === 'cargar' ? 'quieta' : 'quieta'; save(); refreshUI(true); }
        else if (b.b <= 0) { b.st = 'quieta'; toast('La máquina se quedó sin batería.'); refreshUI(true); }
        else {
          var want = Math.atan2(dy, dx) + Math.PI / 2, da = Math.atan2(Math.sin(want - b.a), Math.cos(want - b.a));
          b.a += clamp(da, -dt * 2.5, dt * 2.5);
          if (Math.abs(da) < 0.6) {
            var sp = Math.min(2.6 * dt, L), nx = b.x + Math.sin(b.a) * sp, ny = b.y - Math.cos(b.a) * sp;
            var ahead = { x: nx + Math.sin(b.a) * 1.1, y: ny - Math.cos(b.a) * 1.1 };
            var blocked = world.tileInfo(ahead.x, ahead.y).water ? 'agua' : '';
            if (!blocked) { var ob = R.objectsNear(ahead.x, ahead.y, 0.7, near); for (var i = 0; i < ob.length; i++) if (BLOCK.test(ob[i].type)) { blocked = TREES[ob[i].type] ? 'un árbol' : 'una roca'; break; } }
            if (blocked) { b.st = 'quieta'; toast('La máquina se detuvo: hay ' + blocked + ' en el camino.'); refreshUI(true); }
            else {
              b.x = nx; b.y = ny; b.b = Math.max(0, b.b - sp * 0.01);
              if (Math.random() < dt * 8) dust.push({ x: b.x - Math.sin(b.a) * 1, y: b.y + Math.cos(b.a) * 1, vx: 0, vy: 0, t: 0, life: 0.6, s: 0.5 });
            }
          }
        }
      }
      // cargarse con el panel
      if (st.core) { var p2 = panelPos(); b.chg = Math.hypot(b.x - p2.x, b.y - p2.y) < 3.4 && sun > 0.02 && b.b < 1; if (b.chg) b.b = Math.min(1, b.b + dt * sun / 90); }
      quad(high, b.x + 0.35, b.y + 0.45, 2.3, 2.3, b.a, AM.sombra, 0, 0, 0, 0.4, 0);
      quad(high, b.x, b.y, 2.2, 2.2, b.a, AM.minera, 1, 1, 1, 1, 0);
      if (b.chg) quad(high, b.x, b.y + 0.6, 0.9, 0.9, 0, AM.brillo, 0.5, 0.85, 1, 0.4 + 0.3 * Math.sin(time * 4), 1);
      if (sel === b) {
        quad(low, b.x, b.y, 3.2, 3.2, 0, null, FC[0], FC[1], FC[2], 0.95, 5);
        if (b.st === 'mover') { seg(low, b.x, b.y, b.tx, b.ty, 0.08, null, FC[0], FC[1], FC[2], 0.6, 2); quad(low, b.tx, b.ty, 1.2, 1.2, 0, null, FC[0], FC[1], FC[2], 0.9, 5); }
      }
    }

    // ---------- interfaz ----------
    function btn(label, fn, cls, dis) {
      var b = document.createElement('button'); b.textContent = label; if (cls) b.className = cls; if (dis) b.disabled = true;
      b.addEventListener('click', function (e) { e.stopPropagation(); fn(); o.audio && o.audio.blip && o.audio.blip('click'); refreshUI(true); });
      ['pointerdown', 'pointerup'].forEach(function (t) { b.addEventListener(t, function (e) { e.stopPropagation(); }); });
      return b;
    }
    function setMode(m) {
      if (m === mode) return;
      mode = m; tool = null; bp = null; awaitMove = false; if (m !== 'comando') sel = sel === 'core' && m === 'construir' ? sel : null;
      document.querySelectorAll('#gMode button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-m') === m); });
      document.body.classList.toggle('m-vista', m === 'vista'); document.body.classList.toggle('m-construir', m === 'construir'); document.body.classList.toggle('m-comando', m === 'comando');
      if (m === 'comando') toast('Toca una máquina para darle órdenes.');
      refreshUI(true);
    }
    function setTool(t) { tool = tool === t ? null : t; bp = null; sel = null; refreshUI(true); }
    function refreshUI(force) {
      if (!$('gBuild')) return;
      // herramientas
      var tk = [mode, tool, loaded, st && !!st.core, drop ? 1 : 0, st && canLift(), st && hasCost(COST.minera)].join('|');
      if (force || tk !== toolsKey) {
        toolsKey = tk; var bar = $('gBuild'); bar.innerHTML = '';
        if (mode === 'construir' && loaded) {
          if (!st.core) bar.appendChild(btn('SOLTAR NÚCLEO', dropCore, 'prim', !!drop));
          else if (canLift()) bar.appendChild(btn('LEVANTAR NÚCLEO', liftCore));
          bar.appendChild(btn('TALAR', function () { setTool('talar'); }, tool === 'talar' ? 'on' : ''));
          bar.appendChild(btn('SONDA', function () { setTool('sonda'); }, tool === 'sonda' ? 'on' : ''));
          bar.appendChild(btn('MÁQUINA MINERA', function () { setTool('minera'); if (tool === 'minera') bp = { x: Math.round((pos.x + 3) * 2) / 2, y: Math.round(pos.y * 2) / 2, a: 0 }; }, tool === 'minera' ? 'on' : '', !st.core));
        }
      }
      // inventario
      if (st) {
        var ik = [st.inv.madera, st.inv.hojas, st.inv.litio, st.inv.piezas, holdN(), mode].join('|');
        if (force || ik !== invKey) {
          invKey = ik;
          $('gInv').innerHTML = ['madera', 'hojas', 'litio', 'piezas'].map(function (k) { return '<span><i class="ic-' + k + '"></i>' + NAMES[k] + ' <b>' + Math.floor(st.inv[k]) + '</b></span>'; }).join('') + '<span class="hold">Dron <b>' + holdN() + '/' + HOLD + '</b></span>';
        }
      }
      // tarjeta de información
      var card = cardData(), ck = card ? JSON.stringify([card.t, card.l, (card.b || []).map(function (x) { return x[0] + (x[2] ? 1 : 0); })]) : '';
      if (force || ck !== cardKey) {
        cardKey = ck; var el = $('gCard');
        el.classList.toggle('on', !!card); el.innerHTML = '';
        if (card) {
          var h = document.createElement('div'); h.className = 'gct'; h.textContent = card.t; el.appendChild(h);
          (card.l || []).forEach(function (l) { var p = document.createElement('div'); p.className = 'gcl'; p.textContent = l; el.appendChild(p); });
          if (card.b && card.b.length) { var a = document.createElement('div'); a.className = 'gca'; card.b.forEach(function (x) { a.appendChild(btn(x[0], x[1], x[3] || '', x[2])); }); el.appendChild(a); }
        }
      }
    }
    function cardData() {
      if (!st) return null;
      if (!loaded) return { t: 'Cargando tu base…' };
      if (mode === 'vista') { if (probeCard && time < probeCard.until) return { t: probeCard.t, l: probeCard.l, b: [['CERRAR', function () { probeCard = null; }]] }; return null; }
      if (probeCard && time < probeCard.until && tool === 'sonda') return { t: probeCard.t, l: probeCard.l, b: [['CERRAR', function () { probeCard = null; }]] };
      if (mode === 'construir') {
        if (!st.core) return { t: 'TU NÚCLEO', l: ['El dron lo lleva colgando del gancho.', 'Vuela hasta donde quieras tu base y suéltalo.', 'Trae ' + KIT.litio + ' de litio y ' + KIT.piezas + ' piezas: justo para una máquina minera.'] };
        if (tool === 'talar') return { t: 'TALAR', l: ['Toca árboles para marcarlos.', 'El dron los corta si está a menos de ' + CUT_RANGE + ' casillas y los absorbe (madera y hojas).'], b: [['MARCAR CERCANOS', markNear]] };
        if (tool === 'sonda') return { t: 'SONDA', l: ['Toca el suelo para ver qué hay abajo.', 'Las piedras con manchas de óxido avisan que abajo hay hierro.'] };
        if (tool === 'minera') {
          var ok = bp && bp.ok;
          return { t: 'MÁQUINA MINERA AUTÓNOMA', l: ['Cuesta ' + COST.minera.piezas + ' piezas y ' + COST.minera.litio + ' de litio (la batería).', !bp ? 'Toca el suelo donde quieres ponerla.' : ok ? 'Lugar válido. Confirma para armarla.' : (bp.why || 'Lugar no válido.')],
            b: [['CONFIRMAR', confirmBp, !ok, 'prim'], ['GIRAR', function () { if (bp) bp.a = (bp.a + Math.PI / 2) % (Math.PI * 2); }, !bp], ['CANCELAR', function () { tool = null; bp = null; }]] };
        }
        if (sel === 'core') return coreCard();
        return null;
      }
      // comando
      if (sel === 'core') return coreCard();
      if (sel && sel.k === 'minera') {
        var stt = sel.p < 1 ? 'En construcción (' + Math.round(sel.p * 100) + '%)' : sel.st === 'mover' ? 'En camino' : sel.st === 'cargar' ? 'Yendo al panel solar' : sel.chg ? 'Cargándose con el panel' : 'Quieta';
        if (awaitMove) return { t: 'MÁQUINA MINERA', l: ['Toca el suelo a donde debe ir.'], b: [['CANCELAR', function () { awaitMove = false; }]] };
        return { t: 'MÁQUINA MINERA', l: ['Batería ' + Math.round(sel.b * 100) + '%', stt, 'Minar por capas llega en la próxima etapa.'],
          b: [['MOVER', function () { awaitMove = true; }, sel.p < 1], ['IR A CARGAR', function () { sel.st = 'cargar'; }, sel.p < 1 || !st.core], ['QUIETA', function () { sel.st = 'quieta'; }, sel.p < 1]] };
      }
      return { t: 'MODO COMANDO', l: ['Toca una de tus máquinas para darle órdenes.'] };
    }
    function coreCard() {
      return { t: 'NÚCLEO', l: ['Panel solar: ' + Math.round(sun * 100) + '% (' + solarTxt + ')', 'Zona de construcción: radio ' + ZR + ' casillas' + (zone ? ', ' + zone.tiles + ' casillas libres' : ''), 'Madera ' + Math.floor(st.inv.madera) + ' · Hojas ' + Math.floor(st.inv.hojas) + ' · Litio ' + st.inv.litio + ' · Piezas ' + st.inv.piezas],
        b: canLift() ? [['LEVANTAR NÚCLEO', liftCore], ['CERRAR', function () { sel = null; }]] : [['CERRAR', function () { sel = null; }]] };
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
      core: function () { return st && st.core; }, zone: function () { return zone; },
      flush: function () { dirty = true; flush(); },
      dispose: function () { dirty = true; flush(); if (Net) Net.stop(); ['m-vista', 'm-construir', 'm-comando'].forEach(function (c) { document.body.classList.remove(c); }); }
    };
  }

  root.ExorBase = { create: create, TREES: TREES, COST: COST, KIT: KIT };
})(window);
