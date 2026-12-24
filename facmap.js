// Mapa de la facción (V0.7.25): se abre con el botón del emblema, al lado de las 3 rayitas. Muestra todo lo que tu
// facción exploró (casillas de 64 x 64 que cada jugador va descubriendo, guardadas en exo/exp/<facción>), las zonas de
// construcción de los jugadores de tu facción con su foto encima, y desde la foto un VIAJE AUTOMÁTICO hasta esa base.
// Solo se ve lo de tu propia facción.
(function (root) {
  'use strict';
  var E = 64, SUB = 4; // tamaño de cada casilla de exploración (en casillas del mundo) y muestras por lado al pintarla
  function create(o) {
    var $ = function (id) { return document.getElementById(id); };
    var box = $('gFacMap'), cv = $('gFacC'), ctx = cv ? cv.getContext('2d') : null, card = $('gFacCard'), avBox = $('gFacAv');
    var open = false, scale = 10, cx = 0, cy = 0, need = true, mine = new Set(), shared = new Set(), colors = new Map(), queue = [], unsub = null, sel = null, avEls = {}, profs = {};
    var BIOMES = o.BIOMES, world = o.world, fc = o.color || '#8dff9e';
    // ---- exploración: la tuya se guarda en el teléfono y se suma a la de la facción ----
    var LS = 'exoryss_exp_s' + (o.season | 0);
    try { JSON.parse(localStorage.getItem(LS) || '[]').forEach(function (k) { mine.add(k); }); } catch (e) {}
    var saveT = 0, expDirty = false, lastK = '';
    function track(x, y, dt) {
      var i = Math.floor(x / E), j = Math.floor(y / E), k = i + '_' + j;
      if (k !== lastK) { lastK = k; [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) { var kk = (i + d[0]) + '_' + (j + d[1]); if ((d[0] || d[1]) && !near(x, y, i + d[0], j + d[1])) return;
        if (!mine.has(kk)) { mine.add(kk); if (o.net && o.net.explore) o.net.explore(o.fi, kk); need = true; expDirty = true; saveT = 2; } }); }
      if (expDirty && (saveT -= dt) <= 0) { expDirty = false; try { localStorage.setItem(LS, JSON.stringify(Array.from(mine).slice(-6000))); } catch (e) {} }
    }
    function near(x, y, i, j) { var ccx = (i + 0.5) * E, ccy = (j + 0.5) * E; return Math.abs(x - ccx) < E * 0.5 + 18 && Math.abs(y - ccy) < E * 0.5 + 18; } // lo que alcanzas a ver desde el borde
    // ---- colores del terreno de cada casilla explorada (se calculan de a poco) ----
    function cellColors(k) {
      var m = /^(-?\d+)_(-?\d+)$/.exec(k), i = +m[1], j = +m[2], out = [];
      for (var b = 0; b < SUB; b++) for (var a = 0; a < SUB; a++) {
        var ti = world.tileInfo(i * E + (a + 0.5) * E / SUB, j * E + (b + 0.5) * E / SUB), col;
        if (ti.water) { var h = ti.f && typeof ti.f.h === 'number' ? ti.f.h : -0.2; col = h < -0.25 ? '#173f69' : h < -0.08 ? '#1f5a8e' : '#3483bd'; }
        else col = (BIOMES[ti.biome] && BIOMES[ti.biome].map) || '#556';
        out.push(col);
      }
      return out;
    }
    function cells() { var s = new Set(mine); shared.forEach(function (k) { s.add(k); }); return s; }
    // ---- zonas y jugadores de tu facción ----
    function members() {
      var out = [], b = o.base && o.base.core && o.base.core(), me = o.net && o.net.me ? o.net.me() : null;
      if (b) out.push({ id: me ? me.id : 'yo', me: true, x: b.x, y: b.y, z: o.zoneSrcs ? o.zoneSrcs() : [{ x: b.x, y: b.y, r: 23 }] });
      (o.net && o.net.cores ? o.net.cores() : []).forEach(function (c) { if ((c.f | 0) !== o.fi) return; var z = c.z && c.z.length ? c.z : [{ x: c.x, y: c.y, r: 23 }]; out.push({ id: c.id, x: c.x, y: c.y, z: z }); });
      return out;
    }
    function prof(id, me) {
      if (me) { var m = o.net && o.net.me ? o.net.me() : null; return { n: (m && m.name) || 'Tú', p: o.myPhoto ? o.myPhoto() : '' }; }
      if (profs[id]) return profs[id];
      profs[id] = { n: (o.net && o.net.nameOf ? o.net.nameOf(id) : 'Jugador'), p: '' };
      if (o.net && o.net.profileOf) o.net.profileOf(id, function (v) { if (v) { profs[id] = { n: v.n || profs[id].n, p: v.p || '' }; if (avEls[id]) avEls[id].dirty = true; need = true; } });
      return profs[id];
    }
    // ---- dibujo ----
    function W2S(x, y) { return { x: cv.width / 2 + (x - cx) / E * scale * SUB, y: cv.height / 2 + (y - cy) / E * scale * SUB }; }
    function draw() {
      if (!ctx) return; var dpr = Math.min(2, root.devicePixelRatio || 1), w = Math.round(box.clientWidth * dpr), hh = Math.round(box.clientHeight * dpr);
      if (cv.width !== w || cv.height !== hh) { cv.width = w; cv.height = hh; }
      ctx.fillStyle = '#05080e'; ctx.fillRect(0, 0, w, hh);
      var px = scale * dpr, cell = px * SUB, all = cells(), vx0 = cx - w / 2 / cell * E, vy0 = cy - hh / 2 / cell * E;
      // cuadrícula tenue de lo que falta explorar
      ctx.strokeStyle = 'rgba(159,232,255,0.05)'; ctx.lineWidth = 1; var g0 = Math.floor(vx0 / E), g1 = Math.ceil((vx0 + w / cell * E) / E), h0 = Math.floor(vy0 / E), h1 = Math.ceil((vy0 + hh / cell * E) / E);
      if (g1 - g0 < 400) { ctx.beginPath(); for (var gx = g0; gx <= g1; gx++) { var sx = (gx * E - vx0) / E * cell; ctx.moveTo(sx, 0); ctx.lineTo(sx, hh); } for (var gy = h0; gy <= h1; gy++) { var sy = (gy * E - vy0) / E * cell; ctx.moveTo(0, sy); ctx.lineTo(w, sy); } ctx.stroke(); }
      all.forEach(function (k) { var m = /^(-?\d+)_(-?\d+)$/.exec(k); if (!m) return; var i = +m[1], j = +m[2]; if (i < g0 - 1 || i > g1 || j < h0 - 1 || j > h1) return;
        var C = colors.get(k); if (!C) { if (queue.indexOf(k) < 0) queue.push(k); ctx.fillStyle = '#1a222c'; ctx.fillRect((i * E - vx0) / E * cell, (j * E - vy0) / E * cell, cell + 0.5, cell + 0.5); return; }
        for (var b = 0; b < SUB; b++) for (var a = 0; a < SUB; a++) { ctx.fillStyle = C[b * SUB + a]; ctx.fillRect((i * E - vx0) / E * cell + a * px, (j * E - vy0) / E * cell + b * px, px + 0.5, px + 0.5); } });
      // zonas de construcción de tu facción
      var mem = members(), r = parseInt(fc.slice(1, 3), 16), gg = parseInt(fc.slice(3, 5), 16), bb = parseInt(fc.slice(5, 7), 16);
      mem.forEach(function (p) { ctx.fillStyle = 'rgba(' + r + ',' + gg + ',' + bb + ',0.28)'; ctx.strokeStyle = fc; ctx.lineWidth = Math.max(1, dpr);
        p.z.forEach(function (z) { var c2 = W2S(z.x, z.y), rr = Math.max(2, z.r / E * cell); ctx.beginPath(); ctx.arc(c2.x * 1, c2.y * 1, rr, 0, 7); ctx.fill(); ctx.stroke(); }); });
      // tu dron
      var ps = o.pos(), d0 = W2S(ps.x, ps.y); ctx.save(); ctx.translate(d0.x, d0.y); ctx.rotate(o.ang ? o.ang() : 0); ctx.fillStyle = fc; ctx.strokeStyle = '#000'; ctx.lineWidth = 1.5 * dpr; ctx.beginPath(); ctx.moveTo(0, -8 * dpr); ctx.lineTo(6 * dpr, 6 * dpr); ctx.lineTo(0, 3 * dpr); ctx.lineTo(-6 * dpr, 6 * dpr); ctx.closePath(); ctx.stroke(); ctx.fill(); ctx.restore();
      // fotos de los jugadores sobre su base (en HTML, encima del mapa)
      var seen = {};
      mem.forEach(function (p) { seen[p.id] = 1; var e = avEls[p.id], pr = prof(p.id, p.me);
        if (!e) { e = avEls[p.id] = { el: document.createElement('button'), dirty: true }; e.el.className = 'facav'; e.el.addEventListener('click', function (ev) { ev.stopPropagation(); pick(p.id); }); avBox.appendChild(e.el); }
        if (e.dirty || e.n !== pr.n || e.p !== pr.p) { e.dirty = false; e.n = pr.n; e.p = pr.p; e.el.innerHTML = ''; var i0 = document.createElement('i'); i0.textContent = (pr.n || '?').charAt(0).toUpperCase(); e.el.appendChild(i0); if (pr.p) { var im = new Image(); im.referrerPolicy = 'no-referrer'; im.alt = ''; im.onload = function () { i0.remove(); }; im.src = pr.p; e.el.appendChild(im); } var nm = document.createElement('b'); nm.textContent = p.me ? 'Tú' : pr.n; e.el.appendChild(nm); }
        var s2 = W2S(p.x, p.y); e.el.style.transform = 'translate(' + Math.round(s2.x / dpr) + 'px,' + Math.round(s2.y / dpr) + 'px)'; e.el.style.setProperty('--fc', fc); e.el.classList.toggle('on', !!sel && sel.id === p.id); });
      for (var id in avEls) if (!seen[id]) { avEls[id].el.remove(); delete avEls[id]; }
      need = false;
    }
    function pick(id) {
      var p = members().filter(function (q) { return q.id === id; })[0]; if (!p) return; sel = p; var pr = prof(p.id, p.me), ps = o.pos(), d = Math.round(Math.hypot(p.x - ps.x, p.y - ps.y));
      card.innerHTML = ''; var t = document.createElement('div'); t.className = 'fct'; t.textContent = p.me ? 'TU BASE' : 'BASE DE ' + (pr.n || 'JUGADOR').toUpperCase(); card.appendChild(t);
      var l = document.createElement('div'); l.className = 'fcl'; l.textContent = d < 8 ? 'Estás aquí.' : 'A ' + d + ' casillas de tu dron.'; card.appendChild(l);
      var row = document.createElement('div'); row.className = 'fca';
      function B(lab, fn, prim) { var b = document.createElement('button'); b.textContent = lab; if (prim) b.className = 'prim'; b.addEventListener('click', function (ev) { ev.stopPropagation(); fn(); }); row.appendChild(b); }
      if (d >= 8) B('VIAJE AUTOMÁTICO', function () { o.autoTravel(p.x, p.y + 4, p.me ? 'tu base' : 'la base de ' + (pr.n || 'otro jugador')); hide(); }, true);
      if (!p.me && o.showProfile) B('VER PERFIL', function () { o.showProfile(p.id); });
      B('CERRAR', function () { sel = null; card.classList.remove('on'); need = true; });
      card.appendChild(row); card.classList.add('on'); need = true;
    }
    // ---- abrir y cerrar, mover y acercar ----
    function show() { if (!box) return; open = true; var p = o.pos(); cx = p.x; cy = p.y; sel = null; card.classList.remove('on'); box.classList.add('on'); need = true;
      if (o.net && o.net.explored && !unsub) unsub = o.net.explored(o.fi, function (keys) { shared = new Set(keys); need = true; }); }
    function hide() { open = false; if (box) box.classList.remove('on'); if (unsub) { try { unsub(); } catch (e) {} unsub = null; } }
    function zoomBy(f) { scale = Math.max(1.5, Math.min(48, scale * f)); need = true; }
    if (box) {
      var drag = null, pts = new Map(), pinch0 = 0;
      cv.addEventListener('pointerdown', function (e) { pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (pts.size === 1) drag = { x: e.clientX, y: e.clientY, cx: cx, cy: cy, moved: false }; else { var a = Array.from(pts.values()); pinch0 = Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y); drag = null; } try { cv.setPointerCapture(e.pointerId); } catch (er) {} });
      cv.addEventListener('pointermove', function (e) { if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (pts.size >= 2) { var a = Array.from(pts.values()), dd = Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y); if (pinch0 > 0) { zoomBy(dd / pinch0); pinch0 = dd; } return; }
        if (!drag) return; var cellPx = scale * SUB; cx = drag.cx - (e.clientX - drag.x) / cellPx * E; cy = drag.cy - (e.clientY - drag.y) / cellPx * E; if (Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y) > 6) drag.moved = true; need = true; });
      var up = function (e) { pts.delete(e.pointerId); if (pts.size < 2) pinch0 = 0; if (pts.size === 0) drag = null; };
      cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
      cv.addEventListener('wheel', function (e) { e.preventDefault(); zoomBy(e.deltaY < 0 ? 1.2 : 1 / 1.2); }, { passive: false });
      $('gFacX').addEventListener('click', function () { hide(); o.audio && o.audio.blip && o.audio.blip('back'); });
      $('gFacIn').addEventListener('click', function () { zoomBy(1.4); }); $('gFacOut').addEventListener('click', function () { zoomBy(1 / 1.4); });
      $('gFacMe').addEventListener('click', function () { var p = o.pos(); cx = p.x; cy = p.y; need = true; });
    }
    function frame(dt) {
      var p = o.pos(); if (p) track(p.x, p.y, dt);
      if (!open) return;
      var t0 = performance.now(); while (queue.length && performance.now() - t0 < 6) { var k = queue.shift(); if (!colors.has(k)) colors.set(k, cellColors(k)); need = true; }
      if (need) draw();
    }
    return { show: show, hide: hide, isOpen: function () { return open; }, frame: frame, toggle: function () { if (open) hide(); else show(); }, _cells: cells, _pick: pick };
  }
  root.ExorFacMap = { create: create, E: E };
})(typeof window !== 'undefined' ? window : globalThis);
;(function (r) { (r.__EXV = r.__EXV || {})['facmap.js'] = '0.7.25.1'; /*EXV*/ })(typeof window !== 'undefined' ? window : globalThis);
