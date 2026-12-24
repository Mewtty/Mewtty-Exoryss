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
    var loadT = 0, loadN0 = 0, pendDraw = -1, sumT = 0, saveT = 0, expDirty = false, lastC = '', tT = 0;
    function k64(cx, cy) { return Math.floor(cx * CS / E) + '_' + Math.floor(cy * CS / E); }
    function track(x, y, dt) {
      var cx = Math.floor(x / CS), cy = Math.floor(y / CS), kc = cx + ',' + cy; tT -= dt;
      if (kc !== lastC || tT <= 0) { lastC = kc; tT = 1;
        for (var j = -2; j <= 2; j++) for (var i = -2; i <= 2; i++) { var k = (cx + i) + ',' + (cy + j); if (seen.has(k)) continue; seen.add(k); dirtyChunk(k); expDirty = true; saveT = 2; need = true;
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
    // ---- bloques de terreno: 16 x 16 chunks en un solo lienzo (16 px por chunk, como el minimapa) ----
    var BK = 16, blocks = new Map(), BLCAP = 400;
    function bkey(bi, bj) { return bi + ',' + bj; }
    function dirtyChunk(k) { var m = /^(-?\d+),(-?\d+)$/.exec(k); if (!m) return; var B = blocks.get(bkey(Math.floor(+m[1] / BK), Math.floor(+m[2] / BK))); if (B) B.dirty = 1; }
    function blockOf(bi, bj, canBuild) {
      var key = bkey(bi, bj), B = blocks.get(key);
      if (!canBuild) return B || null;
      if (!B) { B = { c: document.createElement('canvas'), dirty: 1, any: false }; B.c.width = B.c.height = BK * 16; blocks.set(key, B);
        if (blocks.size > BLCAP) { var it = blocks.keys(); for (var n = 0; n < 40; n++) blocks.delete(it.next().value); } }
      var x = B.c.getContext('2d'); if (!x) return null; var id = x.createImageData(BK * 16, BK * 16), d = id.data, W = BK * 16, miss = 0, any = false;
      for (var j = 0; j < BK; j++) for (var i = 0; i < BK; i++) { var cxk = bi * BK + i, cyk = bj * BK + j, k = cxk + ',' + cyk; if (!explored(k)) continue; any = true;
        var px = Rr && Rr.thumbs ? Rr.thumbs.get(k) : null;
        if (!px) { miss++; if (queue.length < 600 && queue.indexOf(k) < 0) queue.push(k); for (var yy = 0; yy < 16; yy++) for (var xx = 0; xx < 16; xx++) { var o2 = ((j * 16 + yy) * W + i * 16 + xx) * 4; d[o2] = 26; d[o2 + 1] = 34; d[o2 + 2] = 44; d[o2 + 3] = 255; } continue; }
        for (var y2 = 0; y2 < 16; y2++) { var o3 = ((j * 16 + y2) * W + i * 16) * 4; for (var b2 = 0; b2 < 64; b2++) d[o3 + b2] = px[y2 * 64 + b2]; } }
      x.putImageData(id, 0, 0); B.any = any; B.dirty = miss ? 2 : 0; return B;
    }
    // ---- territorio ----
    var pImgs = new WeakMap(), ovC = null;
    function rgb() { return [parseInt(fc.slice(1, 3), 16), parseInt(fc.slice(3, 5), 16), parseInt(fc.slice(5, 7), 16)]; }
    function partImg(P) {
      var c = pImgs.get(P); if (c) return c; c = document.createElement('canvas'); c.width = c.height = P.N; var x = c.getContext('2d'), id = x.createImageData(P.N, P.N), d = id.data, m = P.mask, N = P.N, C = rgb();
      // el borde va de 2 casillas de ancho para que se siga viendo con el mapa alejado
      var ed = new Uint8Array(N * N);
      for (var j = 0; j < N; j++) for (var i = 0; i < N; i++) { var q = j * N + i; if (!m[q]) continue; if (i === 0 || j === 0 || i === N - 1 || j === N - 1 || !m[q - 1] || !m[q + 1] || !m[q - N] || !m[q + N]) ed[q] = 1; }
      for (var j2 = 1; j2 < N - 1; j2++) for (var i2 = 1; i2 < N - 1; i2++) { var q2 = j2 * N + i2; if (m[q2] && !ed[q2] && (ed[q2 - 1] === 1 || ed[q2 + 1] === 1 || ed[q2 - N] === 1 || ed[q2 + N] === 1)) ed[q2] = 2; }
      for (var q3 = 0; q3 < N * N; q3++) { if (!m[q3]) continue; d[q3 * 4] = C[0]; d[q3 * 4 + 1] = C[1]; d[q3 * 4 + 2] = C[2]; d[q3 * 4 + 3] = ed[q3] ? 255 : 70; }
      x.putImageData(id, 0, 0); pImgs.set(P, c); return c;
    }
    function unionImg(p, w, hh, cp, dpr) {
      if (!ovC) ovC = document.createElement('canvas'); if (ovC.width !== w || ovC.height !== hh) { ovC.width = w; ovC.height = hh; }
      var x = ovC.getContext('2d'), C = rgb(); x.clearRect(0, 0, w, hh); x.globalCompositeOperation = 'source-over'; x.strokeStyle = fc; x.lineWidth = Math.max(2, 2.5 * dpr);
      var circ = p.z.map(function (z) { var c2 = W2S(z.x, z.y); return [c2.x, c2.y, Math.max(2, z.r / CS * cp)]; });
      circ.forEach(function (c) { x.beginPath(); x.arc(c[0], c[1], c[2], 0, 7); x.stroke(); });
      x.globalCompositeOperation = 'destination-out'; x.fillStyle = '#000'; circ.forEach(function (c) { x.beginPath(); x.arc(c[0], c[1], Math.max(0, c[2] - x.lineWidth / 2), 0, 7); x.fill(); });
      x.globalCompositeOperation = 'destination-over'; x.fillStyle = 'rgba(' + C[0] + ',' + C[1] + ',' + C[2] + ',0.27)'; circ.forEach(function (c) { x.beginPath(); x.arc(c[0], c[1], c[2], 0, 7); x.fill(); });
      x.globalCompositeOperation = 'source-over'; return ovC;
    }
    // cuántas casillas cubre: la tuya exacta; la de los demás, juntando sus círculos (se cuenta cada 2 casillas)
    var areaC = {};
    function areaOf(p) {
      var zn = o.base && o.base.zone ? o.base.zone() : null; if (p.me && zn) return zn.tiles || 0;
      var mz = o.base && o.base.memberZone ? o.base.memberZone(p.id, p.z) : null; if (mz) return mz.tiles;
      var key = p.z.map(function (z) { return Math.round(z.x) + ',' + Math.round(z.y) + ',' + z.r; }).join(';'); if (areaC[p.id] && areaC[p.id].k === key) return areaC[p.id].n;
      var n = 0, mnx = 1e9, mny = 1e9, mxx = -1e9, mxy = -1e9; p.z.forEach(function (z) { mnx = Math.min(mnx, z.x - z.r); mny = Math.min(mny, z.y - z.r); mxx = Math.max(mxx, z.x + z.r); mxy = Math.max(mxy, z.y + z.r); });
      if ((mxx - mnx) * (mxy - mny) < 4e6) for (var y = mny + 1; y < mxy; y += 2) for (var x = mnx + 1; x < mxx; x += 2) { for (var k = 0; k < p.z.length; k++) { var z = p.z[k]; if ((x - z.x) * (x - z.x) + (y - z.y) * (y - z.y) <= z.r * z.r) { n += 4; break; } } }
      areaC[p.id] = { k: key, n: n }; return n;
    }
    function fmtA(n) { return n.toLocaleString('es-CL') + ' casillas'; }
    function summary() {
      var mem = members(), mine = 0, all = 0; mem.forEach(function (p) { var a = areaOf(p); all += a; if (p.me) mine = a; });
      var el = $('gFacSum'); if (el) el.textContent = 'Tu territorio: ' + fmtA(mine) + ' · Tu facción: ' + fmtA(all) + ' (' + mem.length + (mem.length === 1 ? ' base)' : ' bases)');
    }
    // ---- dibujo ----
    function W2S(x, y) { var dpr = Math.min(2, root.devicePixelRatio || 1), cp = scale * dpr; return { x: cv.width / 2 + (x - cx) / CS * cp, y: cv.height / 2 + (y - cy) / CS * cp }; }
    function draw() {
      if (!ctx) return; var dpr = Math.min(2, root.devicePixelRatio || 1), w = Math.round(box.clientWidth * dpr), hh = Math.round(box.clientHeight * dpr);
      if (cv.width !== w || cv.height !== hh) { cv.width = w; cv.height = hh; }
      ctx.imageSmoothingEnabled = false; ctx.fillStyle = '#05080e'; ctx.fillRect(0, 0, w, hh);
      var cp = scale * dpr, c0 = Math.floor((cx - w / 2 / cp * CS) / CS), c1 = Math.ceil((cx + w / 2 / cp * CS) / CS), r0 = Math.floor((cy - hh / 2 / cp * CS) / CS), r1 = Math.ceil((cy + hh / 2 / cp * CS) / CS), missing = 0;
      // V0.7.26: el terreno va en bloques de 16 x 16 chunks ya pintados (pocas imágenes por cuadro en vez de miles)
      var b0 = Math.floor(c0 / BK), b1 = Math.floor(c1 / BK), q0 = Math.floor(r0 / BK), q1 = Math.floor(r1 / BK), rb = 0, more = false, bs = BK * cp;
      for (var bj = q0; bj <= q1; bj++) for (var bi = b0; bi <= b1; bi++) { var B0 = blocks.get(bkey(bi, bj)), nb = !B0 || B0.dirty === 1 || (B0.dirty === 2 && !queue.length), B = nb && rb < 3 ? blockOf(bi, bj, true) : B0; if (nb) { rb++; if (rb > 3) more = true; }
        if (!B || !B.any) continue; var sx = w / 2 + (bi * BK * CS - cx) / CS * cp, sy = hh / 2 + (bj * BK * CS - cy) / CS * cp; ctx.drawImage(B.c, Math.floor(sx), Math.floor(sy), Math.ceil(bs) + 1, Math.ceil(bs) + 1); }
      // zonas de construcción de tu facción
      // V0.7.26: la tuya con su forma real (casilla por casilla, sin el agua que no cubre) y la de los demás como un solo
      // contorno (sin las rayas de cada círculo por dentro)
      var mem = members(), zn = o.base && o.base.zone ? o.base.zone() : null;
      mem.forEach(function (p) {
        if (p.me && zn && zn.parts) { zn.parts.forEach(function (P) { var im = partImg(P), a = W2S(P.x0, P.y0); ctx.drawImage(im, a.x, a.y, P.N / CS * cp, P.N / CS * cp); }); return; }
        var mz = o.base && o.base.memberZone ? o.base.memberZone(p.id, p.z) : null;
        if (mz) { mz.parts.forEach(function (P) { var im = partImg(P), a = W2S(P.x0, P.y0); ctx.drawImage(im, a.x, a.y, P.N / CS * cp, P.N / CS * cp); }); return; }
        var ov = unionImg(p, w, hh, cp, dpr); ctx.drawImage(ov, 0, 0); });
      // tu dron
      var ps = o.pos(), d0 = W2S(ps.x, ps.y); ctx.save(); ctx.translate(d0.x, d0.y); ctx.rotate(o.ang ? o.ang() : 0); ctx.fillStyle = fc; ctx.strokeStyle = '#000'; ctx.lineWidth = 1.5 * dpr; ctx.beginPath(); ctx.moveTo(0, -8 * dpr); ctx.lineTo(6 * dpr, 6 * dpr); ctx.lineTo(0, 3 * dpr); ctx.lineTo(-6 * dpr, 6 * dpr); ctx.closePath(); ctx.stroke(); ctx.fill(); ctx.restore();
      // fotos de los jugadores sobre su base (en HTML, encima del mapa)
      var seen = {};
      mem.forEach(function (p) { seen[p.id] = 1; var e = avEls[p.id], pr = prof(p.id, p.me);
        if (!e) { e = avEls[p.id] = { el: document.createElement('button'), dirty: true }; e.el.className = 'facav'; e.el.addEventListener('click', function (ev) { ev.stopPropagation(); pick(p.id); }); avBox.appendChild(e.el); }
        if (e.dirty || e.n !== pr.n || e.p !== pr.p) { e.dirty = false; e.n = pr.n; e.p = pr.p; e.el.innerHTML = ''; var i0 = document.createElement('i'); i0.textContent = (pr.n || '?').charAt(0).toUpperCase(); e.el.appendChild(i0); if (pr.p) { var im = new Image(); im.referrerPolicy = 'no-referrer'; im.alt = ''; im.onload = function () { i0.remove(); }; im.src = pr.p; e.el.appendChild(im); } var nm = document.createElement('b'); nm.textContent = p.me ? 'Tú' : pr.n; e.el.appendChild(nm); }
        var s2 = W2S(p.x, p.y); e.el.style.transform = 'translate(' + Math.round(s2.x / dpr) + 'px,' + Math.round(s2.y / dpr) + 'px)'; e.el.style.setProperty('--fc', fc); e.el.classList.toggle('on', !!sel && sel.id === p.id); });
      for (var id in avEls) if (!seen[id]) { avEls[id].el.remove(); delete avEls[id]; }
      need = more;
    }
    // lista de bases abajo a la izquierda (V0.7.26.3): las tuyas (núcleos) y las de tu facción; al tocar una, el mapa la muestra
    var listOpen = true, listKey = '';
    function bases() {
      var out = [], mine = o.base && o.base.myCores ? o.base.myCores() : [];
      mine.forEach(function (c, i) { out.push({ id: 'yo:' + i, me: true, n: c.n, s: c.ty, x: c.x, y: c.y }); });
      if (!mine.length) { var b0 = o.base && o.base.core && o.base.core(); if (b0) out.push({ id: 'yo:0', me: true, n: 'Tu base', s: 'Núcleo central', x: b0.x, y: b0.y }); }
      members().forEach(function (p) { if (p.me) return; var pr = prof(p.id, false); out.push({ id: p.id, n: pr.n || 'Jugador', s: 'Base de tu facción', x: p.x, y: p.y }); });
      return out;
    }
    function list() {
      var el = $('gFacList'); if (!el) return; var B = bases(), key = listOpen + '|' + B.map(function (b) { return b.id + b.n + Math.round(b.x) + Math.round(b.y); }).join(';'); if (key === listKey) return; listKey = key;
      el.innerHTML = ''; var hd = document.createElement('button'); hd.className = 'flh'; hd.textContent = 'BASES (' + B.length + ') ' + (listOpen ? '▾' : '▸'); hd.addEventListener('click', function (e) { e.stopPropagation(); listOpen = !listOpen; listKey = ''; list(); }); el.appendChild(hd);
      if (!listOpen) return; var ul = document.createElement('div'); ul.className = 'fll'; el.appendChild(ul);
      B.forEach(function (b) { var it = document.createElement('button'); it.className = 'fli' + (b.me ? ' me' : ''); var t1 = document.createElement('b'); t1.textContent = b.n; var t2 = document.createElement('small'); t2.textContent = b.s; it.appendChild(t1); it.appendChild(t2);
        it.addEventListener('click', function (e) { e.stopPropagation(); cx = b.x; cy = b.y; scale = Math.max(scale, 40); need = true; if (b.me) pickMine(b); else pick(b.id); }); ul.appendChild(it); });
    }
    function pickMine(b) {
      sel = { id: b.id, me: true }; var ps = o.pos(), d = Math.round(Math.hypot(b.x - ps.x, b.y - ps.y));
      card.innerHTML = ''; var t = document.createElement('div'); t.className = 'fct'; t.textContent = (b.n || 'TU BASE').toUpperCase(); card.appendChild(t);
      var l = document.createElement('div'); l.className = 'fcl'; l.textContent = b.s + '. ' + (d < 8 ? 'Estás aquí.' : 'A ' + d + ' casillas de tu dron.'); card.appendChild(l);
      var row = document.createElement('div'); row.className = 'fca';
      function B2(lab, fn, prim) { var bt = document.createElement('button'); bt.textContent = lab; if (prim) bt.className = 'prim'; bt.addEventListener('click', function (ev) { ev.stopPropagation(); fn(); }); row.appendChild(bt); }
      if (d >= 8) B2('VIAJE AUTOMÁTICO', function () { o.autoTravel(b.x, b.y + 4, b.n.toLowerCase()); hide(); }, true);
      B2('CERRAR', function () { sel = null; card.classList.remove('on'); need = true; });
      card.appendChild(row); card.classList.add('on'); need = true;
    }
    function pick(id) {
      var p = members().filter(function (q) { return q.id === id; })[0]; if (!p) return; sel = p; var pr = prof(p.id, p.me), ps = o.pos(), d = Math.round(Math.hypot(p.x - ps.x, p.y - ps.y));
      card.innerHTML = ''; var t = document.createElement('div'); t.className = 'fct'; t.textContent = p.me ? 'TU BASE' : 'BASE DE ' + (pr.n || 'JUGADOR').toUpperCase(); card.appendChild(t);
      var l = document.createElement('div'); l.className = 'fcl'; l.textContent = 'Territorio: ' + fmtA(areaOf(p)) + (p.me || (o.base && o.base.memberZone && o.base.memberZone(p.id, p.z)) ? '' : ' (aprox.)') + '. ' + (d < 8 ? 'Estás aquí.' : 'A ' + d + ' casillas de tu dron.'); card.appendChild(l);
      var row = document.createElement('div'); row.className = 'fca';
      function B(lab, fn, prim) { var b = document.createElement('button'); b.textContent = lab; if (prim) b.className = 'prim'; b.addEventListener('click', function (ev) { ev.stopPropagation(); fn(); }); row.appendChild(b); }
      if (d >= 8) B('VIAJE AUTOMÁTICO', function () { o.autoTravel(p.x, p.y + 4, p.me ? 'tu base' : 'la base de ' + (pr.n || 'otro jugador')); hide(); }, true);
      if (!p.me && o.showProfile) B('VER PERFIL', function () { o.showProfile(p.id); });
      B('CERRAR', function () { sel = null; card.classList.remove('on'); need = true; });
      card.appendChild(row); card.classList.add('on'); need = true;
    }
    // ---- abrir y cerrar, mover y acercar ----
    function show() { if (!box) return; open = true; var p = o.pos(); cx = p.x; cy = p.y; sel = null; card.classList.remove('on'); box.classList.add('on'); document.body.classList.add('facmap'); need = true;
      // pantalla de carga: arma las zonas de tu facción con su forma real antes de mostrar el mapa (sin bajones)
      var mem = members(), pend = 0; mem.forEach(function (q) { if (!q.me && o.base && o.base.memberZone && !o.base.memberZone(q.id, q.z)) pend++; });
      draw(); // arma los bloques que se ven y pone en la cola los chunks que faltan
      loadT = pend || queue.length ? 8 : 0; loadN0 = pend + queue.length; var le = $('gFacLoad'); if (le) le.classList.toggle('on', loadT > 0); summary(); listKey = ''; list();
      if (o.net && o.net.explored && !unsub) unsub = o.net.explored(o.fi, function (keys) { shared = new Set(keys); blocks.clear(); need = true; }); }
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
      var t0 = performance.now(); while (queue.length && performance.now() - t0 < 6) { var k = queue.shift(), m = /^(-?\d+),(-?\d+)$/.exec(k); if (m && Rr && Rr.makeThumb && !(Rr.thumbs && Rr.thumbs.has(k))) { try { Rr.makeThumb(+m[1], +m[2]); } catch (e) {} } dirtyChunk(k); need = true; }
      if (loadT > 0) { loadT -= dt; var tq = performance.now(); while (queue.length && performance.now() - tq < 14) { var kq = queue.shift(), mq = /^(-?\d+),(-?\d+)$/.exec(kq); if (mq && Rr && Rr.makeThumb && !(Rr.thumbs && Rr.thumbs.has(kq))) { try { Rr.makeThumb(+mq[1], +mq[2]); } catch (e) {} } dirtyChunk(kq); }
        var left = (o.base && o.base.memberZoneStep ? o.base.memberZoneStep(10) : 0) + queue.length, le = $('gFacLoad');
        if (le) { var b = le.querySelector('i'); if (b) b.style.width = Math.round(100 * (1 - left / Math.max(1, loadN0))) + '%'; }
        if (!left || loadT <= 0) { loadT = 0; if (le) le.classList.remove('on'); need = true; summary(); } else return; }
      else if (o.base && o.base.memberZoneStep) { var lf = o.base.memberZoneStep(4); if (lf !== pendDraw) { pendDraw = lf; need = true; } }
      if (need) draw();
      if ((sumT -= dt) < 0) { sumT = 3; summary(); list(); }
      var fle = $('gFacList'); if (fle && card) { var hideL = card.classList.contains('on'); if (fle._h !== hideL) { fle._h = hideL; fle.style.display = hideL ? 'none' : ''; } }
    }
    return { show: show, hide: hide, isOpen: function () { return open; }, frame: frame, toggle: function () { if (open) hide(); else show(); }, explored: explored, _cells: function () { return seen; }, _pick: pick, _dbg: function () { var o2 = []; blocks.forEach(function (B, k) { o2.push(k + ':' + B.dirty + (B.any ? 'a' : '')); }); return 'q' + queue.length + ' ' + o2.join(' '); } };
  }
  root.ExorFacMap = { create: create, E: E };
})(typeof window !== 'undefined' ? window : globalThis);
;(function (r) { (r.__EXV = r.__EXV || {})['facmap.js'] = '0.7.28.3'; /*EXV*/ })(typeof window !== 'undefined' ? window : globalThis);
