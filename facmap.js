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
    var open = false, scale = 26, cx = 0, cy = 0, need = true, shared = new Set(), queue = [], unsub = null, sel = null, avEls = {}, profs = {};
    var world = o.world, fc = o.color || '#8dff9e', CS = o.CS || 32, Rr = o.R;
    // ---- lo explorado: en el teléfono se guarda por chunk (32 x 32, como el minimapa) y a la facción se manda por casillas de 64 x 64 ----
    var LS = 'exoryss_expc_s' + (o.season | 0), seen = new Set(), sent = new Set(), mine64 = new Set();
    try { JSON.parse(localStorage.getItem(LS) || '[]').forEach(function (k) { seen.add(k); }); } catch (e) {}
    try { JSON.parse(localStorage.getItem('exoryss_exp_s' + (o.season | 0)) || '[]').forEach(function (k) { mine64.add(k); }); } catch (e) {} // lo de la V0.7.25 (casillas de 64)
    var saveT = 0, expDirty = false, lastC = '', tT = 0;
    function k64(cx, cy) { return Math.floor(cx * CS / E) + '_' + Math.floor(cy * CS / E); }
    function track(x, y, dt) {
      var cx = Math.floor(x / CS), cy = Math.floor(y / CS), kc = cx + ',' + cy; tT -= dt;
      if (kc !== lastC || tT <= 0) { lastC = kc; tT = 1;
        for (var j = -2; j <= 2; j++) for (var i = -2; i <= 2; i++) { var k = (cx + i) + ',' + (cy + j); if (seen.has(k)) continue; seen.add(k); expDirty = true; saveT = 2; need = true;
          var e = k64(cx + i, cy + j); if (!mine64.has(e) && !sent.has(e)) { sent.add(e); mine64.add(e); if (o.net && o.net.explore) o.net.explore(o.fi, e); } } }
      if (expDirty && (saveT -= dt) <= 0) { expDirty = false; try { localStorage.setItem(LS, JSON.stringify(Array.from(seen).slice(-20000))); } catch (e) {} }
    }
    // ¿este chunk lo exploró alguien de tu facción (o tú)?
    function explored(k) { if (seen.has(k)) return true; var m = /^(-?\d+),(-?\d+)$/.exec(k); if (!m) return false; var e = k64(+m[1], +m[2]); return mine64.has(e) || shared.has(e); }
    // ---- imágenes de cada chunk: las mismas del minimapa (se generan de a poco si no están) ----
    var imgs = new Map(), IMGCAP = 6000;
    function imgOf(k) {
      var c = imgs.get(k); if (c) return c; var px = Rr && Rr.thumbs ? Rr.thumbs.get(k) : null; if (!px) return null;
      c = document.createElement('canvas'); c.width = c.height = 16; var x = c.getContext('2d'); if (!x) return null; var id = x.createImageData(16, 16); id.data.set(px); x.putImageData(id, 0, 0);
      imgs.set(k, c); if (imgs.size > IMGCAP) { var it = imgs.keys(); for (var n = 0; n < 500; n++) imgs.delete(it.next().value); } return c;
    }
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
    function W2S(x, y) { var dpr = Math.min(2, root.devicePixelRatio || 1), cp = scale * dpr; return { x: cv.width / 2 + (x - cx) / CS * cp, y: cv.height / 2 + (y - cy) / CS * cp }; }
    function draw() {
      if (!ctx) return; var dpr = Math.min(2, root.devicePixelRatio || 1), w = Math.round(box.clientWidth * dpr), hh = Math.round(box.clientHeight * dpr);
      if (cv.width !== w || cv.height !== hh) { cv.width = w; cv.height = hh; }
      ctx.imageSmoothingEnabled = false; ctx.fillStyle = '#05080e'; ctx.fillRect(0, 0, w, hh);
      var cp = scale * dpr, c0 = Math.floor((cx - w / 2 / cp * CS) / CS), c1 = Math.ceil((cx + w / 2 / cp * CS) / CS), r0 = Math.floor((cy - hh / 2 / cp * CS) / CS), r1 = Math.ceil((cy + hh / 2 / cp * CS) / CS), missing = 0;
      if ((c1 - c0) * (r1 - r0) < 40000) for (var j = r0; j <= r1; j++) for (var i = c0; i <= c1; i++) { var k = i + ',' + j; if (!explored(k)) continue;
        var sx = w / 2 + (i * CS - cx) / CS * cp, sy = hh / 2 + (j * CS - cy) / CS * cp, im = imgOf(k);
        if (im) ctx.drawImage(im, Math.floor(sx), Math.floor(sy), Math.ceil(cp) + 1, Math.ceil(cp) + 1);
        else { ctx.fillStyle = '#1a222c'; ctx.fillRect(Math.floor(sx), Math.floor(sy), Math.ceil(cp) + 1, Math.ceil(cp) + 1); if (queue.length < 400 && queue.indexOf(k) < 0) queue.push(k); missing++; } }
      // zonas de construcción de tu facción
      var mem = members(), r = parseInt(fc.slice(1, 3), 16), gg = parseInt(fc.slice(3, 5), 16), bb = parseInt(fc.slice(5, 7), 16);
      mem.forEach(function (p) { ctx.fillStyle = 'rgba(' + r + ',' + gg + ',' + bb + ',0.22)'; ctx.strokeStyle = fc; ctx.lineWidth = Math.max(1.5, 2 * dpr);
        p.z.forEach(function (z) { var c2 = W2S(z.x, z.y), rr = Math.max(2, z.r / CS * cp); ctx.beginPath(); ctx.arc(c2.x * 1, c2.y * 1, rr, 0, 7); ctx.fill(); ctx.stroke(); }); });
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
    function show() { if (!box) return; open = true; var p = o.pos(); cx = p.x; cy = p.y; sel = null; card.classList.remove('on'); box.classList.add('on'); document.body.classList.add('facmap'); need = true;
      if (o.net && o.net.explored && !unsub) unsub = o.net.explored(o.fi, function (keys) { shared = new Set(keys); need = true; }); }
    function hide() { open = false; if (box) box.classList.remove('on'); document.body.classList.remove('facmap'); if (unsub) { try { unsub(); } catch (e) {} unsub = null; } }
    function zoomBy(f) { scale = Math.max(3, Math.min(160, scale * f)); need = true; }
    if (box) {
      var drag = null, pts = new Map(), pinch0 = 0;
      cv.addEventListener('pointerdown', function (e) { pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (pts.size === 1) drag = { x: e.clientX, y: e.clientY, cx: cx, cy: cy, moved: false }; else { var a = Array.from(pts.values()); pinch0 = Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y); drag = null; } try { cv.setPointerCapture(e.pointerId); } catch (er) {} });
      cv.addEventListener('pointermove', function (e) { if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (pts.size >= 2) { var a = Array.from(pts.values()), dd = Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y); if (pinch0 > 0) { zoomBy(dd / pinch0); pinch0 = dd; } return; }
        if (!drag) return; cx = drag.cx - (e.clientX - drag.x) / scale * CS; cy = drag.cy - (e.clientY - drag.y) / scale * CS; if (Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y) > 6) drag.moved = true; need = true; });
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
      var t0 = performance.now(); while (queue.length && performance.now() - t0 < 6) { var k = queue.shift(), m = /^(-?\d+),(-?\d+)$/.exec(k); if (m && Rr && Rr.makeThumb && !(Rr.thumbs && Rr.thumbs.has(k))) { try { Rr.makeThumb(+m[1], +m[2]); } catch (e) {} } need = true; }
      if (need) draw();
    }
    return { show: show, hide: hide, isOpen: function () { return open; }, frame: frame, toggle: function () { if (open) hide(); else show(); }, explored: explored, _cells: function () { return seen; }, _pick: pick };
  }
  root.ExorFacMap = { create: create, E: E };
})(typeof window !== 'undefined' ? window : globalThis);
;(function (r) { (r.__EXV = r.__EXV || {})['facmap.js'] = '0.7.25.2'; /*EXV*/ })(typeof window !== 'undefined' ? window : globalThis);
