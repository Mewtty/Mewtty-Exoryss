// Escenas del espacio: tu HQ (estación propia que se mejora) y el Community Center (lugar único para todos).
// Se dibujan con Canvas 2D (liviano): fondo de estrellas y el planeta guardados en una imagen, y la estación encima.
(function (root) {
  'use strict';
  function rng(s) { return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html !== undefined) e.innerHTML = html; return e; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  function create(o) {
    var cv = o.canvas, cx = cv.getContext('2d'), panel = o.panel, H = root.ExorHQ;
    var W = 1, Hh = 1, dpr = 1, bg = null, place = 'hq', running = false, raf = 0, t = 0, last = 0, sel = null, man = {}, hot = [];
    var FC = o.faction ? o.faction.rgb : [141, 255, 158], fcs = 'rgb(' + FC.join(',') + ')';
    function fca(a) { return 'rgba(' + FC.join(',') + ',' + a + ')'; }

    function resize() {
      dpr = Math.min(2, (root.devicePixelRatio || 1)) * (o.low ? 0.75 : 1);
      W = cv.clientWidth || root.innerWidth; Hh = cv.clientHeight || root.innerHeight;
      cv.width = Math.round(W * dpr); cv.height = Math.round(Hh * dpr); bg = null;
    }
    // ---- fondo: estrellas, nebulosa y el planeta abajo (se dibuja una vez) ----
    function makeBg() {
      // el mismo planeta del menú: se dibuja una sola vez con su programa y queda como imagen de fondo
      if (o.planetShot) { try { var shot = o.planetShot(place); if (shot) { var c0 = document.createElement('canvas'); c0.width = cv.width; c0.height = cv.height; c0.getContext('2d').drawImage(shot, 0, 0, cv.width, cv.height); return c0; } } catch (e) {} }
      var c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height; var g = c.getContext('2d'), w = c.width, h = c.height, R = rng(77);
      var gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#02030a'); gr.addColorStop(1, '#060a18'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      for (var i = 0; i < 5; i++) { var nx = R() * w, ny = R() * h * 0.7, nr = (0.25 + R() * 0.35) * Math.max(w, h), ng = g.createRadialGradient(nx, ny, 0, nx, ny, nr);
        var tint = i % 2 ? 'rgba(80,60,160,' : 'rgba(' + FC.join(',') + ','; ng.addColorStop(0, tint + '0.07)'); ng.addColorStop(1, tint + '0)'); g.fillStyle = ng; g.fillRect(0, 0, w, h); }
      var n = Math.round(w * h / 1800);
      for (i = 0; i < n; i++) { var s = R(), a = 0.25 + R() * 0.75; g.fillStyle = s < 0.1 ? 'rgba(170,200,255,' + a + ')' : s < 0.18 ? 'rgba(255,220,180,' + a + ')' : 'rgba(255,255,255,' + a + ')'; var r = (R() < 0.04 ? 1.6 : 0.7) * dpr; g.fillRect(R() * w, R() * h, r, r); }
      // planeta: el borde de Exoryss abajo a la izquierda
      var pr = Math.max(w, h) * (place === 'cc' ? 0.75 : 0.62), px = w * (place === 'cc' ? 0.85 : 0.12), py = h + pr * 0.62;
      g.save(); g.beginPath(); g.arc(px, py, pr, 0, 7); g.clip();
      var pg = g.createRadialGradient(px - pr * 0.3, py - pr * 0.5, pr * 0.1, px, py, pr); pg.addColorStop(0, '#2d6fa8'); pg.addColorStop(0.7, '#123e6b'); pg.addColorStop(1, '#061b33'); g.fillStyle = pg; g.fillRect(px - pr, py - pr, pr * 2, pr * 2);
      var RR = rng(9);
      for (i = 0; i < 26; i++) { var a2 = -Math.PI / 2 + (RR() - 0.5) * 1.6, d = pr * (0.55 + RR() * 0.45), lx = px + Math.cos(a2) * d, ly = py + Math.sin(a2) * d, lr = pr * (0.04 + RR() * 0.1);
        var lt = RR(); g.fillStyle = lt < 0.55 ? 'rgba(58,104,52,0.9)' : lt < 0.85 ? 'rgba(132,112,70,0.85)' : 'rgba(225,235,250,0.45)'; lr *= lt < 0.85 ? 1 : 0.6;
        g.beginPath(); for (var k = 0; k < 9; k++) { var aa = k / 9 * 6.283, rr = lr * (0.6 + RR() * 0.6); g.lineTo(lx + Math.cos(aa) * rr * 1.6, ly + Math.sin(aa) * rr); } g.fill(); }
      for (i = 0; i < 14; i++) { g.strokeStyle = 'rgba(255,255,255,' + (0.05 + RR() * 0.12) + ')'; g.lineWidth = (3 + RR() * 10) * dpr; g.beginPath(); var cy0 = py - pr * (0.4 + RR() * 0.6); g.ellipse(px, py, pr * (0.95 - RR() * 0.2), py - cy0, 0, Math.PI * 1.15, Math.PI * 1.85); g.stroke(); }
      var sh = g.createLinearGradient(px + pr * 0.3, py - pr, px - pr * 0.4, py); sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,10,0.7)'); g.fillStyle = sh; g.fillRect(px - pr, py - pr, pr * 2, pr * 2);
      g.restore();
      var at = g.createRadialGradient(px, py, pr * 0.97, px, py, pr * 1.08); at.addColorStop(0, 'rgba(120,190,255,0.55)'); at.addColorStop(1, 'rgba(120,190,255,0)'); g.fillStyle = at; g.beginPath(); g.arc(px, py, pr * 1.08, 0, 7); g.fill();
      return c;
    }

    // ---- dibujo de piezas de la estación ----
    function panelArr(g, x, y, w, h, ang) { // panel solar
      g.save(); g.translate(x, y); g.rotate(ang);
      g.fillStyle = '#1b2a4a'; g.fillRect(-w / 2, -h / 2, w, h); g.strokeStyle = 'rgba(160,200,255,0.35)'; g.lineWidth = 1 * dpr;
      for (var i = 1; i < 6; i++) { g.beginPath(); g.moveTo(-w / 2 + w * i / 6, -h / 2); g.lineTo(-w / 2 + w * i / 6, h / 2); g.stroke(); }
      g.beginPath(); g.moveTo(-w / 2, 0); g.lineTo(w / 2, 0); g.stroke();
      var sh = g.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2); sh.addColorStop(0, 'rgba(255,255,255,0.18)'); sh.addColorStop(0.5, 'rgba(255,255,255,0)'); g.fillStyle = sh; g.fillRect(-w / 2, -h / 2, w, h);
      g.restore();
    }
    function hull(g, x, y, w, h, ang, col, r) { // módulo con casco metálico
      g.save(); g.translate(x, y); g.rotate(ang);
      g.fillStyle = 'rgba(0,0,0,0.35)'; rr(g, -w / 2 + 4 * dpr, -h / 2 + 5 * dpr, w, h, r); g.fill();
      var gr = g.createLinearGradient(0, -h / 2, 0, h / 2); gr.addColorStop(0, '#c7ced8'); gr.addColorStop(0.5, '#8d96a3'); gr.addColorStop(1, '#5b636f'); g.fillStyle = gr; rr(g, -w / 2, -h / 2, w, h, r); g.fill();
      g.strokeStyle = 'rgba(20,24,30,0.7)'; g.lineWidth = 1.2 * dpr; g.stroke();
      if (col) { g.fillStyle = col; g.fillRect(-w / 2 + w * 0.08, -h * 0.06, w * 0.84, h * 0.12); }
      g.restore();
    }
    function rr(g, x, y, w, h, r) { r = Math.min(r || 0, w / 2, h / 2); g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
    function light(g, x, y, r, on) { var a = on ? 0.6 + 0.4 * Math.sin(t * 3 + x) : 0.15; var lg = g.createRadialGradient(x, y, 0, x, y, r * 3); lg.addColorStop(0, fca(a)); lg.addColorStop(1, fca(0)); g.fillStyle = lg; g.beginPath(); g.arc(x, y, r * 3, 0, 7); g.fill(); g.fillStyle = fca(Math.min(1, a + 0.3)); g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
    function slot(g, x, y, w, h, label) { // lugar vacío para un módulo
      g.save(); g.setLineDash([6 * dpr, 5 * dpr]); g.strokeStyle = fca(0.55); g.lineWidth = 1.5 * dpr; rr(g, x - w / 2, y - h / 2, w, h, 6 * dpr); g.stroke(); g.restore();
      g.fillStyle = fca(0.7); g.font = '600 ' + Math.round(9 * dpr) + 'px system-ui, sans-serif'; g.textAlign = 'center'; g.fillText(label, x, y + 3 * dpr);
    }
    function label(g, x, y, s) { g.fillStyle = 'rgba(233,243,255,0.85)'; g.font = '600 ' + Math.round(10 * dpr) + 'px system-ui, sans-serif'; g.textAlign = 'center'; g.fillText(s, x, y); }

    // ---- HQ: estilo Estación Espacial Internacional ----
    // Una viga en rejilla larga cruza la estación; de ella salen las alas solares (doradas y azules) y los radiadores blancos.
    // Los módulos son cilindros con anillos, pasamanos, ventanas con luz y su nombre pintado; los nodos son igual de anchos.
    // Lo que no se mueve se dibuja una vez en una imagen; las alas, el brazo y las luces se dibujan en cada cuadro.
    var hqCache = null, hqKey = '';
    function cyl(g, x, y, len, wid, vert, name, col, lit) {
      g.save(); g.translate(x, y); if (vert) g.rotate(Math.PI / 2);
      var hl = len / 2, hw = wid / 2;
      g.fillStyle = 'rgba(0,0,0,0.35)'; rr(g, -hl + 5 * dpr, -hw + 7 * dpr, len, wid, hw * 0.5); g.fill();
      var gr = g.createLinearGradient(0, -hw, 0, hw); gr.addColorStop(0, '#9aa2ad'); gr.addColorStop(0.28, '#eef2f6'); gr.addColorStop(0.55, '#c3cad3'); gr.addColorStop(1, '#5d6570');
      g.fillStyle = gr; rr(g, -hl, -hw, len, wid, hw * 0.45); g.fill(); g.strokeStyle = 'rgba(20,24,30,0.65)'; g.lineWidth = 1.2 * dpr; g.stroke();
      // anillos
      g.strokeStyle = 'rgba(40,46,56,0.55)'; g.lineWidth = 1.4 * dpr; var nR = Math.max(2, Math.round(len / (wid * 0.55)));
      for (var i = 1; i < nR; i++) { var rx = -hl + len * i / nR; g.beginPath(); g.moveTo(rx, -hw + 1); g.lineTo(rx, hw - 1); g.stroke(); }
      // pasamanos amarillos
      g.strokeStyle = 'rgba(230,190,70,0.75)'; g.lineWidth = 1 * dpr; g.beginPath(); g.moveTo(-hl + wid * 0.3, -hw * 0.62); g.lineTo(hl - wid * 0.3, -hw * 0.62); g.stroke();
      // ventanas con luz cálida
      for (i = 0; i < nR; i++) { if ((i + (name || '').length) % 2) continue; var wx = -hl + len * (i + 0.5) / nR; var wg = g.createRadialGradient(wx, hw * 0.3, 0, wx, hw * 0.3, wid * 0.22); wg.addColorStop(0, 'rgba(255,214,140,' + (lit ? 0.95 : 0.4) + ')'); wg.addColorStop(1, 'rgba(255,214,140,0)'); g.fillStyle = wg; g.beginPath(); g.arc(wx, hw * 0.3, wid * 0.22, 0, 7); g.fill(); g.fillStyle = 'rgba(40,30,20,0.9)'; g.fillRect(wx - wid * 0.05, hw * 0.3 - wid * 0.04, wid * 0.1, wid * 0.08); }
      // franja de color de la facción y nombre pintado
      if (col) { g.fillStyle = col; g.fillRect(-hl + wid * 0.25, -hw * 0.15, len - wid * 0.5, hw * 0.22); }
      if (name) { g.fillStyle = 'rgba(25,30,38,0.85)'; g.font = '700 ' + Math.max(7, Math.round(wid * 0.2)) + 'px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(name, 0, -hw * 0.38); }
      // tapas
      g.fillStyle = '#7b838e'; rr(g, -hl - 2 * dpr, -hw * 0.7, 5 * dpr, hw * 1.4, 2 * dpr); g.fill(); rr(g, hl - 3 * dpr, -hw * 0.7, 5 * dpr, hw * 1.4, 2 * dpr); g.fill();
      g.restore();
    }
    function nodeBox(g, x, y, sz) { // nodo con compuertas de acople en los 4 lados
      g.fillStyle = 'rgba(0,0,0,0.35)'; rr(g, x - sz / 2 + 5 * dpr, y - sz / 2 + 7 * dpr, sz, sz, sz * 0.25); g.fill();
      var gr = g.createRadialGradient(x - sz * 0.2, y - sz * 0.25, sz * 0.05, x, y, sz * 0.7); gr.addColorStop(0, '#f1f4f7'); gr.addColorStop(1, '#6b737e'); g.fillStyle = gr; rr(g, x - sz / 2, y - sz / 2, sz, sz, sz * 0.25); g.fill();
      g.strokeStyle = 'rgba(20,24,30,0.65)'; g.lineWidth = 1.2 * dpr; g.stroke();
      g.strokeStyle = 'rgba(60,66,76,0.8)'; g.lineWidth = 2 * dpr; for (var k = 0; k < 4; k++) { var a = k * Math.PI / 2; g.beginPath(); g.arc(x + Math.cos(a) * sz * 0.36, y + Math.sin(a) * sz * 0.36, sz * 0.11, 0, 7); g.stroke(); }
    }
    function truss(g, x0, x1, y, h) { // viga en rejilla
      g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(x0 + 4 * dpr, y - h / 2 + 6 * dpr, x1 - x0, h);
      g.strokeStyle = '#b8bec7'; g.lineWidth = 2 * dpr; g.beginPath(); g.moveTo(x0, y - h / 2); g.lineTo(x1, y - h / 2); g.moveTo(x0, y + h / 2); g.lineTo(x1, y + h / 2); g.stroke();
      g.strokeStyle = '#8d949e'; g.lineWidth = 1.2 * dpr; g.beginPath(); var st2 = h * 0.9, up = true;
      for (var x = x0; x < x1; x += st2) { g.moveTo(x, up ? y - h / 2 : y + h / 2); g.lineTo(Math.min(x1, x + st2), up ? y + h / 2 : y - h / 2); g.moveTo(x, y - h / 2); g.lineTo(x, y + h / 2); up = !up; }
      g.stroke();
    }
    function wing(g, x, y, len, wid, tilt, up) { // ala solar: dos paneles largos con cuadrícula (giran hacia el sol: se angostan)
      var w2 = wid * (0.55 + 0.45 * Math.abs(Math.cos(tilt))), sh = 0.75 + 0.25 * Math.cos(tilt);
      var y0 = up ? y - len - wid * 0.2 : y + wid * 0.2;
      g.fillStyle = '#6d6150'; g.fillRect(x - 1.5 * dpr, Math.min(y, y0), 3 * dpr, Math.abs(y0 - y) + (up ? 0 : len));
      for (var s2 = -1; s2 <= 1; s2 += 2) {
        var px = x + s2 * (w2 * 0.5 + 2 * dpr) - w2 / 2;
        var gg = g.createLinearGradient(px, 0, px + w2, 0); gg.addColorStop(0, 'rgb(' + Math.round(150 * sh) + ',' + Math.round(110 * sh) + ',' + Math.round(40 * sh) + ')'); gg.addColorStop(0.5, 'rgb(' + Math.round(205 * sh) + ',' + Math.round(160 * sh) + ',' + Math.round(70 * sh) + ')'); gg.addColorStop(1, 'rgb(' + Math.round(120 * sh) + ',' + Math.round(85 * sh) + ',' + Math.round(35 * sh) + ')');
        g.fillStyle = gg; g.fillRect(px, y0, w2, len);
        g.strokeStyle = 'rgba(40,30,15,0.55)'; g.lineWidth = 1 * dpr; g.beginPath();
        for (var k = 1; k < 14; k++) { var yy = y0 + len * k / 14; g.moveTo(px, yy); g.lineTo(px + w2, yy); } g.moveTo(px + w2 / 2, y0); g.lineTo(px + w2 / 2, y0 + len); g.stroke();
        g.fillStyle = 'rgba(255,255,255,' + (0.08 + 0.12 * Math.max(0, Math.cos(tilt))) + ')'; g.fillRect(px, y0, w2 * 0.4, len);
      }
    }
    function radiator(g, x, y, len, wid) { g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x - wid / 2 + 4 * dpr, y + 6 * dpr, wid, len); g.fillStyle = '#e9edf1'; g.fillRect(x - wid / 2, y, wid, len); g.strokeStyle = 'rgba(120,130,140,0.6)'; g.lineWidth = 1 * dpr; g.beginPath(); for (var k = 1; k < 6; k++) { var yy = y + len * k / 6; g.moveTo(x - wid / 2, yy); g.lineTo(x + wid / 2, yy); } g.stroke(); }
    function hqLayout() {
      var h = H.get(), w = cv.width, hh = cv.height, portrait = W < Hh;
      var availW = portrait ? w * 0.94 : w * 0.58, availH = portrait ? hh * 0.52 : hh * 0.86;
      var Lk = 2.3 + 0.35 * h.estacion, S = Math.min(availW / (2 * Lk + 0.6), availH / 7.4);
      var top0 = portrait ? hh * 0.04 : hh * 0.07, cxs = portrait ? w * 0.5 : w * 0.05 + availW / 2, cys = top0 + 2.35 * S + Math.max(0, availH - 7.3 * S) / 2, L = Lk;
      var yA = cys + 0.42 * S, lenA = (1.13 + 0.3 * (h.al || 0)) * S, yN2 = yA + lenA + 0.36 * S, yDock = yN2 + 0.34 * S + 0.45 * S;
      return { h: h, S: S, L: L * S, cx: cxs, cy: cys, yA: yA, lenA: lenA, yN2: yN2, yDock: yDock, yTop: cys - 1.9 * S };
    }
    function drawHQStatic(Ly) {
      var c = document.createElement('canvas'); c.width = cv.width; c.height = cv.height; var g = c.getContext('2d'), h = Ly.h, S = Ly.S, x = Ly.cx, y = Ly.cy;
      // radiadores blancos (cerca del centro, colgando de la viga)
      [-0.95, 0.95].forEach(function (k) { radiator(g, x + k * S - 0.2 * S, y + 0.15 * S, 1.1 * S, 0.26 * S); radiator(g, x + k * S + 0.2 * S, y + 0.15 * S, 1.1 * S, 0.26 * S); });
      truss(g, x - Ly.L, x + Ly.L, y, 0.2 * S);
      // módulos en cadena (de arriba a abajo): mando, nodo central, almacén, nodo, muelle
      cyl(g, x, y - 1.15 * S, 1.2 * S, 0.62 * S, true, 'MANDO', fca(0.85), true);
      nodeBox(g, x, y - 1.95 * S, 0.5 * S);
      nodeBox(g, x, y, 0.72 * S);
      cyl(g, x, Ly.yA + Ly.lenA / 2, Ly.lenA, 0.7 * S, true, 'ALMACÉN' + (h.al ? ' ×' + [1, 1.5, 2.25][h.al] : ''), fca(0.85), true);
      nodeBox(g, x, Ly.yN2, 0.62 * S);
      cyl(g, x, Ly.yDock, 0.9 * S, 0.58 * S, true, 'MUELLE', null, true);
      // puerto de acople al final del muelle
      g.fillStyle = '#5c6470'; rr(g, x - 0.2 * S, Ly.yDock + 0.42 * S, 0.4 * S, 0.14 * S, 3 * dpr); g.fill(); g.strokeStyle = fca(0.9); g.lineWidth = 2 * dpr; g.stroke();
      // módulos a los lados (si están construidos; si no, el lugar marcado)
      var side = [['exportacion', 1, Ly.yN2, 'EXPORTACIÓN', 1], ['recepcion', -1, Ly.yN2, 'RECEPCIÓN', 1], ['cc', 1, y - 1.95 * S, 'COMMUNITY CENTER', 3]];
      side.forEach(function (m) {
        if (h.estacion < m[4]) return; var mx = x + m[1] * (0.31 + 0.75) * S;
        if (h[m[0]]) cyl(g, mx, m[2], 1.5 * S, 0.56 * S, false, m[3], m[0] === 'cc' ? 'rgba(255,190,80,0.85)' : fca(0.8), true);
        else { g.save(); g.setLineDash([6 * dpr, 5 * dpr]); g.strokeStyle = fca(0.6); g.lineWidth = 1.5 * dpr; rr(g, mx - 0.75 * S, m[2] - 0.28 * S, 1.5 * S, 0.56 * S, 0.2 * S); g.stroke(); g.restore(); g.fillStyle = fca(0.75); g.font = '600 ' + Math.round(Math.max(7, 0.13 * S)) + 'px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(m[3], mx, m[2]); }
      });
      return c;
    }
    function drawHQ(g) {
      var Ly = hqLayout(), h = Ly.h, S = Ly.S, x = Ly.cx, y = Ly.cy;
      var key = [cv.width, cv.height, h.estacion, h.al, h.exportacion, h.recepcion, h.cc].join(',');
      if (key !== hqKey || !hqCache) { hqKey = key; hqCache = drawHQStatic(Ly); }
      // alas solares: más pares mientras más grande la estación, giran despacio hacia el sol
      var tilt = t * 0.06;
      var nW = h.estacion >= 3 ? 2 : 1;
      for (var k = 0; k < nW; k++) { var off = Ly.L - (0.45 + k * 0.95) * S; [-1, 1].forEach(function (sg) { wing(g, x + sg * off, y, 2.0 * S, 0.3 * S, tilt + k * 0.4, true); wing(g, x + sg * off, y, 2.0 * S, 0.3 * S, tilt + k * 0.4, false); }); }
      g.drawImage(hqCache, 0, 0);
      // brazo robótico sobre la viga: se mueve despacio
      var bx = x + 0.55 * S + Math.sin(t * 0.08) * 0.6 * S, a1 = -1.2 + Math.sin(t * 0.3) * 0.5, a2 = a1 + 1.4 + Math.sin(t * 0.21) * 0.6, l1 = 0.7 * S, l2 = 0.6 * S;
      var ex = bx + Math.cos(a1) * l1, ey = y + Math.sin(a1) * l1, tx2 = ex + Math.cos(a2) * l2, ty2 = ey + Math.sin(a2) * l2;
      g.strokeStyle = '#f1f3f5'; g.lineCap = 'round'; g.lineWidth = 0.09 * S; g.beginPath(); g.moveTo(bx, y); g.lineTo(ex, ey); g.lineTo(tx2, ty2); g.stroke();
      g.fillStyle = '#5c6470'; g.beginPath(); g.arc(bx, y, 0.07 * S, 0, 7); g.arc(ex, ey, 0.06 * S, 0, 7); g.fill(); g.fillStyle = fca(0.9); g.beginPath(); g.arc(tx2, ty2, 0.05 * S, 0, 7); g.fill();
      // plataformas de carga bajo exportación y recepción: una caja por cada oferta tuya a la venta / por cada material que le compraste a Mewtty en este turno
      [['exportacion', 1], ['recepcion', -1]].forEach(function (m) {
        if (!h[m[0]]) return; var px = x + m[1] * 1.06 * S, py = Ly.yN2 + 0.34 * S, pw = 1.1 * S, ph = 0.36 * S;
        g.fillStyle = '#5c6470'; g.fillRect(px - 0.04 * S, Ly.yN2 + 0.26 * S, 0.08 * S, 0.1 * S);
        g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(px - pw / 2 + 3 * dpr, py + 4 * dpr, pw, ph);
        g.fillStyle = '#3d434c'; g.fillRect(px - pw / 2, py, pw, ph); g.fillStyle = '#6b7380'; g.fillRect(px - pw / 2 + 0.03 * S, py + 0.03 * S, pw - 0.06 * S, ph - 0.06 * S);
        g.fillStyle = 'rgba(0,0,0,0.25)'; for (var q = 1; q < 6; q++) g.fillRect(px - pw / 2 + q * pw / 6, py + 0.03 * S, 1 * dpr, ph - 0.06 * S);
        var keys = m[0] === 'exportacion' ? MK.mine().filter(function (of) { return !of.b; }).map(function (of) { return of.k; }) : (h.mw && h.mw.r === MK.rotation() ? Object.keys(h.mw.b || {}) : []);
        var CC2 = ['#c8873a', '#3d8bd9', '#e8b93a', '#5cb85c', '#d9534f', '#8a6cc4'], cs = 0.16 * S;
        keys.slice(0, 6).forEach(function (k, i) { var cx2 = px + ((i % 3) - 1) * 0.32 * S - cs / 2, cy2 = py + 0.02 * S + Math.floor(i / 3) * 0.17 * S;
          var hsh = 0; for (var j = 0; j < k.length; j++) hsh = (hsh * 31 + k.charCodeAt(j)) | 0; var col = CC2[Math.abs(hsh) % CC2.length];
          g.fillStyle = '#16141c'; g.fillRect(cx2 - 1 * dpr, cy2 - 1 * dpr, cs + 2 * dpr, cs + 2 * dpr); g.fillStyle = col; g.fillRect(cx2, cy2, cs, cs);
          g.fillStyle = 'rgba(0,0,0,0.28)'; g.fillRect(cx2, cy2 + cs * 0.45, cs, cs * 0.1); g.fillRect(cx2 + cs * 0.45, cy2, cs * 0.1, cs);
          g.fillStyle = 'rgba(255,255,255,0.85)'; g.font = '700 ' + Math.round(cs * 0.55) + 'px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText((H.NAMES[k] || k).charAt(0).toUpperCase(), cx2 + cs / 2, cy2 + cs / 2 + 0.5); });
        if (!keys.length) { g.fillStyle = 'rgba(255,255,255,0.35)'; g.font = '600 ' + Math.round(Math.max(7, 0.085 * S)) + 'px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('VACÍA', px, py + ph / 2); }
      });
      // cohetes acoplados o llegando
      if (h.dock || h.down.length || arrive > 0) drawRocket(g, x, Ly.yDock + 0.85 * S + (arrive > 0 ? arrive * Hh * dpr * 0.5 : 0), 0.55 * S, arrive > 0);
      // luces de navegación: roja a la izquierda, verde a la derecha, blanca arriba parpadeando
      var blink = (t % 1.6) < 0.18;
      [[x - Ly.L, y, '255,60,50'], [x + Ly.L, y, '60,255,110'], [x, Ly.yTop - 0.3 * S, '255,255,255']].forEach(function (l, i) { var on = i === 2 ? blink : (t * 0.9 + i * 0.5) % 2 < 1.4; var lg = g.createRadialGradient(l[0], l[1], 0, l[0], l[1], 0.22 * S); lg.addColorStop(0, 'rgba(' + l[2] + ',' + (on ? 0.95 : 0.15) + ')'); lg.addColorStop(1, 'rgba(' + l[2] + ',0)'); g.fillStyle = lg; g.beginPath(); g.arc(l[0], l[1], 0.22 * S, 0, 7); g.fill(); });
      hot = [{ k: 'mando', x: x, y: y - 1.15 * S, r: 0.7 * S }, { k: 'almacen', x: x, y: Ly.yA + Ly.lenA / 2, r: Math.max(0.5 * S, Ly.lenA / 2) }, { k: 'muelle', x: x, y: Ly.yDock + 0.2 * S, r: 0.6 * S }];
      { hot.push({ k: 'exportacion', x: x + 1.06 * S, y: Ly.yN2, r: 0.75 * S }); hot.push({ k: 'recepcion', x: x - 1.06 * S, y: Ly.yN2, r: 0.75 * S }); }
      if (h.estacion >= 3) hot.push({ k: 'cc', x: x + 1.06 * S, y: y - 1.95 * S, r: 0.75 * S });
      if (sel) { var hs = hot.filter(function (q) { return q.k === sel; })[0]; if (hs) { g.strokeStyle = fca(0.95); g.lineWidth = 2 * dpr; g.setLineDash([5 * dpr, 4 * dpr]); g.beginPath(); g.arc(hs.x, hs.y, hs.r + 6 * dpr, 0, 7); g.stroke(); g.setLineDash([]); } }
    }
    var arrive = 0;
    function drawRocket(g, x, y, s, fire) {
      g.save(); g.translate(x, y);
      if (fire) { var fl = s * (0.5 + Math.random() * 0.3); var fg = g.createLinearGradient(0, s * 0.5, 0, s * 0.5 + fl); fg.addColorStop(0, 'rgba(255,230,160,0.95)'); fg.addColorStop(1, 'rgba(255,90,30,0)'); g.fillStyle = fg; g.beginPath(); g.moveTo(-s * 0.12, s * 0.5); g.lineTo(s * 0.12, s * 0.5); g.lineTo(0, s * 0.5 + fl); g.fill(); }
      g.fillStyle = '#e9edf2'; g.beginPath(); g.moveTo(0, -s * 0.6); g.quadraticCurveTo(s * 0.2, -s * 0.3, s * 0.16, s * 0.45); g.lineTo(-s * 0.16, s * 0.45); g.quadraticCurveTo(-s * 0.2, -s * 0.3, 0, -s * 0.6); g.fill();
      g.fillStyle = fcs; g.fillRect(-s * 0.16, s * 0.05, s * 0.32, s * 0.08);
      g.fillStyle = '#5c6470'; g.beginPath(); g.moveTo(-s * 0.16, s * 0.2); g.lineTo(-s * 0.3, s * 0.5); g.lineTo(-s * 0.16, s * 0.45); g.fill(); g.beginPath(); g.moveTo(s * 0.16, s * 0.2); g.lineTo(s * 0.3, s * 0.5); g.lineTo(s * 0.16, s * 0.45); g.fill();
      g.fillStyle = '#1b2a4a'; g.beginPath(); g.arc(0, -s * 0.2, s * 0.06, 0, 7); g.fill();
      g.restore();
    }

    // ---- Community Center: un anillo grande que comparten todos ----
    // Un anillo habitado grande que gira despacio alrededor de un núcleo fijo, con rayos anchos, casco de placas con remaches,
    // filas de ventanas con luz, un mástil con alas solares y radiadores, puertos con naves que llegan y se van, y tres salas
    // con su propia luz. El anillo y los rayos se dibujan una vez en una imagen y solo se giran en cada cuadro.
    var ccRing = null, ccKey = '';
    function ccLayout() {
      var w = cv.width, hh = cv.height, portrait = W < Hh;
      var availW = portrait ? w * 0.94 : w * 0.58, availH = portrait ? hh * 0.56 : hh * 0.88;
      var S = Math.min(availW / 3.7, availH / 2.75);
      return { S: S, x: portrait ? w * 0.5 : w * 0.05 + availW / 2, y: portrait ? hh * 0.05 + availH * 0.5 : hh * 0.06 + availH * 0.5 };
    }
    function makeRing(S) {
      var R0 = S, BW = 0.24 * S, size = Math.ceil(2 * (R0 + BW) + 8 * dpr), c = document.createElement('canvas'); c.width = c.height = size; var g = c.getContext('2d'), o = size / 2;
      g.translate(o, o);
      // rayos anchos (con pasamanos y luces) que van del anillo al núcleo
      for (var i = 0; i < 4; i++) {
        g.save(); g.rotate(i * Math.PI / 2 + Math.PI / 4);
        var sg = g.createLinearGradient(0, -0.06 * S, 0, 0.06 * S); sg.addColorStop(0, '#7f8893'); sg.addColorStop(0.4, '#dfe5ec'); sg.addColorStop(1, '#58616c');
        g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(0.3 * S + 4 * dpr, -0.06 * S + 6 * dpr, R0 - 0.38 * S, 0.12 * S);
        g.fillStyle = sg; g.fillRect(0.3 * S, -0.06 * S, R0 - 0.38 * S, 0.12 * S);
        g.strokeStyle = 'rgba(30,34,40,0.6)'; g.lineWidth = 1 * dpr; for (var k = 1; k < 6; k++) { var xx = 0.3 * S + (R0 - 0.38 * S) * k / 6; g.beginPath(); g.moveTo(xx, -0.06 * S); g.lineTo(xx, 0.06 * S); g.stroke(); }
        g.strokeStyle = 'rgba(230,190,70,0.7)'; g.beginPath(); g.moveTo(0.32 * S, -0.035 * S); g.lineTo(R0 - 0.1 * S, -0.035 * S); g.stroke();
        g.restore();
      }
      // sombra del anillo y el casco: gradiente que da volumen (luz arriba a la izquierda)
      g.lineWidth = BW; g.strokeStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.arc(5 * dpr, 7 * dpr, R0, 0, 7); g.stroke();
      var rg = g.createRadialGradient(0, 0, R0 - BW / 2, 0, 0, R0 + BW / 2); rg.addColorStop(0, '#5a636e'); rg.addColorStop(0.35, '#d8dee6'); rg.addColorStop(0.6, '#b9c1cb'); rg.addColorStop(1, '#4a525c');
      g.strokeStyle = rg; g.beginPath(); g.arc(0, 0, R0, 0, 7); g.stroke();
      // placas con remaches y ventanas con luz cálida (dos filas)
      var N = 48;
      for (i = 0; i < N; i++) {
        var a = i / N * 6.2832, ca = Math.cos(a), sa = Math.sin(a);
        g.strokeStyle = 'rgba(25,30,36,0.55)'; g.lineWidth = 1.1 * dpr; g.beginPath(); g.moveTo(ca * (R0 - BW / 2), sa * (R0 - BW / 2)); g.lineTo(ca * (R0 + BW / 2), sa * (R0 + BW / 2)); g.stroke();
        g.fillStyle = 'rgba(40,46,54,0.6)'; [0.42, -0.42].forEach(function (f) { var rr2 = R0 + f * BW, a2 = a + 0.018; g.beginPath(); g.arc(Math.cos(a2) * rr2, Math.sin(a2) * rr2, 0.9 * dpr, 0, 7); g.fill(); });
        if (i % 2 === 0) [0.18, -0.18].forEach(function (f, n) {
          if ((i + n * 3) % 7 === 0) return; var am = a + Math.PI / N, rr3 = R0 + f * BW, wx = Math.cos(am) * rr3, wy = Math.sin(am) * rr3;
          var wg = g.createRadialGradient(wx, wy, 0, wx, wy, BW * 0.22); wg.addColorStop(0, 'rgba(255,214,140,0.95)'); wg.addColorStop(1, 'rgba(255,214,140,0)'); g.fillStyle = wg; g.beginPath(); g.arc(wx, wy, BW * 0.22, 0, 7); g.fill();
          g.fillStyle = 'rgba(60,40,20,0.9)'; g.save(); g.translate(wx, wy); g.rotate(am); g.fillRect(-BW * 0.04, -BW * 0.06, BW * 0.08, BW * 0.12); g.restore();
        });
      }
      // bordes del casco
      g.strokeStyle = 'rgba(20,24,30,0.7)'; g.lineWidth = 1.3 * dpr; g.beginPath(); g.arc(0, 0, R0 + BW / 2, 0, 7); g.stroke(); g.beginPath(); g.arc(0, 0, R0 - BW / 2, 0, 7); g.stroke();
      return c;
    }
    function hsh2(a, b, c) { var v = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return v - Math.floor(v); }
    function angDiff(a, b) { return Math.atan2(Math.sin(a - b), Math.cos(a - b)); }
    function ship(g, x, y, s, ang, fire) { g.save(); g.translate(x, y); g.rotate(ang); drawRocket(g, 0, 0, s, fire); g.restore(); }
    function drawCC(g) {
      var Ly = ccLayout(), S = Ly.S, cxs = Ly.x, cys = Ly.y; hot = [];
      var key = [cv.width, cv.height].join(','); if (key !== ccKey || !ccRing) { ccKey = key; ccRing = makeRing(S); }
      var rot = t * 0.025;
      // mástil fijo con alas solares y radiadores (detrás del anillo)
      var mL = 1.62 * S;
      g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(cxs - mL + 4 * dpr, cys - 0.045 * S + 6 * dpr, 2 * mL, 0.09 * S);
      var mg = g.createLinearGradient(0, cys - 0.05 * S, 0, cys + 0.05 * S); mg.addColorStop(0, '#9aa2ad'); mg.addColorStop(0.5, '#e6ebf0'); mg.addColorStop(1, '#5d6570'); g.fillStyle = mg; g.fillRect(cxs - mL, cys - 0.045 * S, 2 * mL, 0.09 * S);
      [-1, 1].forEach(function (sd) { wing(g, cxs + sd * (mL - 0.12 * S), cys, 0.95 * S, 0.17 * S, t * 0.05, true); wing(g, cxs + sd * (mL - 0.12 * S), cys, 0.95 * S, 0.17 * S, t * 0.05, false); radiator(g, cxs + sd * (mL - 0.5 * S), cys + 0.06 * S, 0.5 * S, 0.12 * S); });
      // el anillo con sus rayos, girando
      g.save(); g.translate(cxs, cys); g.rotate(rot); g.drawImage(ccRing, -ccRing.width / 2, -ccRing.height / 2); g.restore();
      // las tres salas, pegadas al anillo (giran con él); cada una con su luz
      var rooms = [['taller', 'TALLER DE PROYECTOS', -0.6, 'rgba(255,170,60,', true], ['mercado', 'MERCADO', 0.97, 'rgba(120,255,160,', false], ['tablon', 'TABLÓN', 2.54, 'rgba(110,190,255,', false], ['galeria', 'MÁQUINAS APROBADAS', 4.11, 'rgba(255,220,150,', false]];
      rooms.forEach(function (rm) {
        var a = rm[2] + rot, x = cxs + Math.cos(a) * S, y = cys + Math.sin(a) * S;
        var lg = g.createRadialGradient(x, y, 0, x, y, 0.42 * S); lg.addColorStop(0, rm[3] + (rm[4] ? 0.22 + 0.08 * Math.sin(t * 2) : 0.32) + ')'); lg.addColorStop(1, rm[3] + '0)'); g.fillStyle = lg; g.beginPath(); g.arc(x, y, 0.42 * S, 0, 7); g.fill();
        g.save(); g.translate(x, y); g.rotate(a + Math.PI / 2); cyl(g, 0, 0, 0.62 * S, 0.3 * S, false, '', rm[3] + '0.9)', !rm[4]); g.restore();
        if (rm[4]) { g.fillStyle = 'rgba(20,20,24,0.85)'; rr(g, x - 0.05 * S, y - 0.03 * S, 0.1 * S, 0.08 * S, 2 * dpr); g.fill(); g.strokeStyle = 'rgba(255,190,90,0.95)'; g.lineWidth = 1.6 * dpr; g.beginPath(); g.arc(x, y - 0.03 * S, 0.032 * S, Math.PI, 0); g.stroke(); }
        if (rm[0] === 'mercado') { g.save(); g.translate(x, y); g.rotate(a + Math.PI / 2); var cs = 0.07 * S; [[-1.6, 0, '#d9534f'], [0, 0, '#e8b93a'], [1.6, 0, '#3d8bd9']].forEach(function (c2) { g.fillStyle = 'rgba(15,15,18,0.9)'; g.fillRect(c2[0] * cs - cs * 0.62, -cs * 0.62, cs * 1.24, cs * 1.24); g.fillStyle = c2[2]; g.fillRect(c2[0] * cs - cs / 2, -cs / 2, cs, cs); }); g.restore(); }
        label(g, x, y - 0.22 * S, rm[1]); hot.push({ k: rm[0], x: x, y: y, r: 0.3 * S });
      });
      // núcleo fijo (sobre un rodamiento) con puertos de acople arriba y abajo
      var hg = g.createRadialGradient(cxs - S * 0.08, cys - S * 0.1, 2, cxs, cys, S * 0.3); hg.addColorStop(0, '#f1f4f7'); hg.addColorStop(1, '#5f6874');
      g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.arc(cxs + 5 * dpr, cys + 7 * dpr, S * 0.3, 0, 7); g.fill();
      g.fillStyle = hg; g.beginPath(); g.arc(cxs, cys, S * 0.3, 0, 7); g.fill(); g.strokeStyle = 'rgba(20,24,30,0.7)'; g.lineWidth = 1.4 * dpr; g.stroke();
      g.strokeStyle = fca(0.85); g.lineWidth = 2.2 * dpr; g.beginPath(); g.arc(cxs, cys, S * 0.22, 0, 7); g.stroke();
      for (var k = 0; k < 8; k++) { var ka = k / 8 * 6.283 - rot * 3; g.fillStyle = 'rgba(40,46,56,0.7)'; g.beginPath(); g.arc(cxs + Math.cos(ka) * S * 0.26, cys + Math.sin(ka) * S * 0.26, 1.4 * dpr, 0, 7); g.fill(); }
      [-1, 1].forEach(function (sd) { nodeBox(g, cxs, cys + sd * 0.42 * S, 0.17 * S); });
      label(g, cxs, cys + 4 * dpr, 'COMMUNITY CENTER');
      // naves: llegan desde fuera de la pantalla por distintos lados, frenan y se acoplan; después aceleran y se van
      // hasta perderse (se achican con la distancia) y pasa un rato antes de que llegue la siguiente
      var diag = Math.hypot(cv.width, cv.height) * 0.75;
      [-1].forEach(function (sd, id) {
        var P = 24, tt = t + id * 12.5, n = Math.floor(tt / P), ph = (tt % P) / P;
        if (ph > 0.82) return; // pausa: no hay nave a la vista
        var px = cxs, py = cys + sd * 0.56 * S, dockA = sd < 0 ? 0 : Math.PI;
        var h1 = hsh2(n, id, 1), h2 = hsh2(n, id, 2), th1 = (sd < 0 ? -Math.PI / 2 : Math.PI / 2) + (h1 - 0.5) * 2.2, th2 = th1 + (h2 < 0.5 ? -1 : 1) * (0.7 + h2 * 0.9);
        var x, y, a, sc = 1, fire = false;
        if (ph < 0.32) { var e = ph / 0.32, ee = 1 - Math.pow(1 - e, 3), dist = diag * (1 - ee); x = px + Math.cos(th1) * dist; y = py + Math.sin(th1) * dist; var ma = th1 - Math.PI / 2; a = e > 0.75 ? ma + angDiff(dockA, ma) * ((e - 0.75) / 0.25) : ma; sc = 0.55 + 0.45 * ee; fire = e < 0.9; }
        else if (ph < 0.56) { x = px; y = py; a = dockA; }
        else { var e2 = (ph - 0.56) / 0.26, e3 = e2 * e2 * e2, d2 = diag * 1.15 * e3, ma2 = th2 + Math.PI / 2; x = px + Math.cos(th2) * d2; y = py + Math.sin(th2) * d2; a = e2 < 0.25 ? dockA + angDiff(ma2, dockA) * (e2 / 0.25) : ma2; sc = 1 - 0.6 * e3; fire = e2 > 0.08; }
        ship(g, x, y, 0.16 * S * sc, a, fire);
      });
      // la nave de Mewtty: llega al empezar su turno (cada 30 min), queda acoplada abajo y se va al terminar
      if (MK.isOpen()) { var left = Math.min(MK.rotLeft(), MK.untilClose()), into = 30 * 60 * 1000 - MK.rotLeft(), mx = cxs, my = cys + 0.64 * S, ma = -Math.PI / 2, msc = 1, mf = false, mvis = true, AR = 9000;
        if (into < AR) { var e4 = into / AR, ee4 = 1 - Math.pow(1 - e4, 3); my += diag * (1 - ee4); msc = 0.6 + 0.4 * ee4; mf = true; }
        else if (left < AR) { var e5 = 1 - left / AR; my += diag * e5 * e5 * e5; msc = 1 - 0.5 * e5; mf = true; ma = -Math.PI / 2 + Math.PI * Math.min(1, e5 * 4); }
        if (mvis) { mewttyShip(g, mx, my, 0.44 * S * msc, ma, mf); if (into >= AR && left >= AR) { label(g, mx - 0.36 * S, my + 0.12 * S, 'MEWTTY'); hot.push({ k: 'agente', x: mx, y: my, r: 0.26 * S }); var pl = 0.5 + 0.5 * Math.sin(t * 3); g.fillStyle = 'rgba(232,185,58,' + (0.35 + 0.4 * pl) + ')'; g.beginPath(); g.arc(mx + 0.16 * S, my - 0.2 * S, 0.022 * S, 0, 7); g.fill(); } } }
      if (!MK.isOpen()) { var my2 = cys + 0.64 * S; g.save(); g.setLineDash([5 * dpr, 4 * dpr]); g.strokeStyle = 'rgba(141,255,158,0.55)'; g.lineWidth = 1.5 * dpr; g.strokeRect(cxs - 0.16 * S, my2 - 0.25 * S, 0.32 * S, 0.5 * S); g.restore(); label(g, cxs, my2 + 0.06 * S, 'MEWTTY'); label(g, cxs, my2 + 0.2 * S, 'VUELVE EN ' + MK.approx(MK.untilOpen()).toUpperCase()); hot.push({ k: 'agente', x: cxs, y: my2, r: 0.26 * S }); }
      // luces de navegación: roja y verde en las alas, blanca en los puertos
      var bl = (t % 1.5) < 0.16;
      [[cxs - mL, cys, '255,60,50', (t * 0.9) % 2 < 1.4], [cxs + mL, cys, '60,255,110', (t * 0.9 + 0.5) % 2 < 1.4], [cxs, cys - 0.55 * S, '255,255,255', bl], [cxs, cys + 0.55 * S, '255,255,255', !bl && (t % 1.5) < 0.32]].forEach(function (l) { var lg2 = g.createRadialGradient(l[0], l[1], 0, l[0], l[1], 0.12 * S); lg2.addColorStop(0, 'rgba(' + l[2] + ',' + (l[3] ? 0.95 : 0.15) + ')'); lg2.addColorStop(1, 'rgba(' + l[2] + ',0)'); g.fillStyle = lg2; g.beginPath(); g.arc(l[0], l[1], 0.12 * S, 0, 7); g.fill(); });
      if (sel) { var hs = hot.filter(function (q) { return q.k === sel; })[0]; if (hs) { g.strokeStyle = fca(0.9); g.lineWidth = 2 * dpr; g.setLineDash([4 * dpr, 4 * dpr]); g.beginPath(); g.arc(hs.x, hs.y, hs.r + 6 * dpr, 0, 7); g.stroke(); g.setLineDash([]); } }
    }

    function frame(now) {
      if (!running) return; raf = requestAnimationFrame(frame);
      var dt = Math.min(0.05, (now - (last || now)) / 1000); last = now; t += dt;
      if (arrive > 0) { arrive -= dt * 0.5; if (arrive <= 0) arrive = 0; }
      if (!bg) bg = makeBg();
      cx.drawImage(bg, 0, 0);
      if (place === 'hq') drawHQ(cx); else drawCC(cx);
      if (place === 'hq' && H.get().bld) { var fin = H.tick(); if (fin) { o.toast(fin + ': obra terminada.'); render(); } else { var bt = panel.querySelector('.bldT'); if (bt) bt.textContent = mmss(Math.max(0, H.get().bld.end - Date.now())); } }
      if (sel === 'agente') { var op = MK.isOpen(); if (op !== lastOpen) { lastOpen = op; render(); } var tl = panel.querySelector('.mwT'); if (tl) { var tx = op ? mmss(MK.rotLeft()) : MK.approx(MK.untilOpen()); if (tl.textContent !== tx) tl.textContent = tx; if (tx === '0:01') setTimeout(render, 1500); } }
    }

    // ---- panel de la derecha (o abajo en celular parado) ----
    function costHtml(c) { if (c && c.ex === 0) return '<span class="ok">Gratis</span> · obra de ' + c.t + ' min'; if (c && c.ex !== undefined) { var hx = H.get().ex || 0; return '<span class="' + (hx >= c.ex ? 'ok' : 'no') + '">' + c.ex + ' Exos</span> · obra de ' + c.t + ' min'; } var a = []; for (var k in c) { var have = (H.get().inv[k] || 0); a.push('<span class="' + (have >= c[k] ? 'ok' : 'no') + '">' + c[k] + ' ' + H.NAMES[k].toLowerCase() + '</span>'); } return a.join(' · '); }
    function invHtml(inv, lim) {
      var ks = H.VALUE.filter(function (k) { return inv[k] > 0; });
      if (!ks.length) return '<div class="sdim">Vacío. Manda materiales con un cohete desde la lanzadera de tu base.</div>';
      return '<div class="sinv">' + ks.map(function (k) { return '<span><i class="ic-' + k + '"></i>' + H.NAMES[k] + ' <b>' + inv[k] + '</b>' + (lim ? '/' + H.capK(k) : '') + '</span>'; }).join('') + '</div>';
    }
    function btn(txt, fn, dis, cls) { var b = el('button', 'sb' + (cls ? ' ' + cls : ''), txt); b.disabled = !!dis; b.addEventListener('click', function (e) { e.stopPropagation(); o.audio && o.audio.blip && o.audio.blip('click'); fn(); }); return b; }
    function upBlock(k) {
      var r = H.upInfo(k), d = el('div', 'sup');
      d.appendChild(el('div', 'supt', esc(r.name) + (r.max > 1 ? ' <span>nivel ' + r.lv + ' de ' + r.max + '</span>' : r.lv ? ' <span>listo</span>' : '')));
      d.appendChild(el('div', 'sdim', esc(r.desc)));
      if (r.bld !== undefined) { d.appendChild(el('div', 'supt', 'En obra: nivel ' + r.bldLv + ' · <span class="bldT">' + mmss(r.bld) + '</span>')); return d; }
      if (r.done) return d;
      d.appendChild(el('div', 'scost', costHtml(r.cost)));
      if (r.locked) { d.appendChild(btn('PRÓXIMAMENTE', function () {}, true)); d.appendChild(el('div', 'sdim', 'Esta mejora ya está en tu HQ, pero todavía no se puede usar.')); return d; }
      d.appendChild(btn(r.lv ? 'MEJORAR' : 'CONSTRUIR', function () { var w = H.upgrade(k); if (w) o.toast(w); else o.toast(r.name + ': obra empezada (' + r.cost.t + ' min).'); render(); }, !!r.why, 'prim'));
      if (r.why) d.appendChild(el('div', 'sdim', esc(r.why)));
      return d;
    }
    // ---- mercados (Community Center) ----
    var MK = root.ExorMarket, mtab = 'comprar', atab = 'comprar', mq = '', sellK = null, sellQ = 10, sellP = 0, busy = false;
    function fold(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
    function nm(k) { return H.NAMES[k] || k; }
    function mmss(ms) { var s = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); }
    function tabs(cur, list, fn) { var r = el('div', 'srow'); list.forEach(function (t2) { r.appendChild(btn(t2[1], function () { fn(t2[0]); render(); }, false, cur === t2[0] ? 'prim' : '')); }); return r; }
    function exoLine() { return el('div', 'sexo', '<i></i>' + MK.exos() + ' <span>Exos</span>'); }
    var lastOpen = null;
    function hm(ms) { var m = Math.max(1, Math.ceil(ms / 60000)); return (m >= 60 ? Math.floor(m / 60) + ' h ' : '') + (m % 60 ? (m % 60) + ' min' : '').trim(); }
    function agentPanel(body) {
      var h = H.get();
      if (!MK.isOpen()) { body.appendChild(el('div', 'sdim', 'Mewtty no está ahora. Viene de día y se va de noche, y su horario cambia un poco cada día.')); body.appendChild(el('div', 'supt', 'Vuelve en <b class="mwT">' + MK.approx(MK.untilOpen()) + '</b>')); body.appendChild(el('div', 'sdim', 'Mientras tanto, en el MERCADO puedes comprar y vender con otros jugadores.')); body.appendChild(btn('IR AL MERCADO', function () { sel = 'mercado'; render(); }, false, 'prim')); return; }
      body.appendChild(el('div', 'sdim', '«¡Hola! Soy Mewtty. Traigo cosas básicas y te compro lo que quieras, pero barato.» Surtido nuevo en <b class="mwT">' + mmss(MK.rotLeft()) + '</b>. Se va en ' + MK.approx(MK.untilClose()) + '.'));
      body.appendChild(exoLine());
      body.appendChild(tabs(atab, [['comprar', 'COMPRAR'], ['vender', 'VENDER']], function (k) { atab = k; }));
      if (atab === 'comprar') {
        if (!h.recepcion) body.appendChild(el('div', 'sdim', 'Para comprar necesitas el Área de recepción en tu HQ: lo que compras llega ahí.'));
        MK.stock().forEach(function (s) { var left = s.n - MK.bought(s.k), d = el('div', 'sup'); d.appendChild(el('div', 'supt', esc(nm(s.k)) + ' <span>' + s.p + ' Exos c/u</span>')); d.appendChild(el('div', 'sdim', left > 0 ? 'Te quedan ' + left + ' en este turno.' : 'Ya le compraste todo lo de este turno.'));
          var r = el('div', 'srow'); [1, 10].forEach(function (n) { r.appendChild(btn('COMPRAR ' + n, function () { var w = MK.agentBuy(s.k, n); o.toast(typeof w === 'string' ? w : 'Compraste ' + w.n + ' de ' + nm(s.k).toLowerCase() + ' por ' + w.cost + ' Exos.'); render(); }, !h.recepcion || left <= 0 || MK.exos() < s.p, n === 10 ? 'prim' : '')); }); d.appendChild(r); body.appendChild(d); });
      } else {
        if (!h.exportacion) body.appendChild(el('div', 'sdim', 'Para vender necesitas el Área de exportación en tu HQ: lo que vendes sale por ahí.'));
        var ks = H.VALUE.filter(function (k) { return h.inv[k] > 0; }); if (!ks.length) body.appendChild(el('div', 'sdim', 'Tu HQ está vacío: manda materiales con un cohete desde la lanzadera de tu base.'));
        ks.forEach(function (k) { var d = el('div', 'sup'); d.appendChild(el('div', 'supt', esc(nm(k)) + ' <b>' + h.inv[k] + '</b> <span>Mewtty paga ' + MK.minPrice(k) + ' c/u</span>'));
          var r = el('div', 'srow'); r.appendChild(btn('VENDER 10', function () { var w = MK.agentSell(k, 10); o.toast(typeof w === 'string' ? w : 'Vendiste ' + w.n + ' por ' + w.got + ' Exos.'); render(); }, !h.exportacion)); r.appendChild(btn('VENDER TODO', function () { var w = MK.agentSell(k, h.inv[k] || 0); o.toast(typeof w === 'string' ? w : 'Vendiste ' + w.n + ' por ' + w.got + ' Exos.'); render(); }, !h.exportacion)); d.appendChild(r); body.appendChild(d); });
        body.appendChild(el('div', 'sdim', 'En el MERCADO entre jugadores puedes pedir más por lo mismo.'));
      }
    }
    function marketPanel(body) {
      var h = H.get(); body.appendChild(exoLine());
      if (!MK.online()) { body.appendChild(el('div', 'sdim', 'Para el mercado entre jugadores tienes que entrar con tu cuenta.')); return; }
      body.appendChild(tabs(mtab, [['comprar', 'COMPRAR'], ['vender', 'VENDER'], ['mias', 'MIS OFERTAS']], function (k) { mtab = k; }));
      if (mtab === 'comprar') {
        if (!h.recepcion) body.appendChild(el('div', 'sdim', 'Para comprar necesitas el Área de recepción en tu HQ.'));
        var inp = el('input', 'sq'); inp.placeholder = '🔍 Buscar material'; inp.value = mq; inp.addEventListener('input', function () { mq = inp.value; fill(); }); inp.addEventListener('click', function (e) { e.stopPropagation(); }); body.appendChild(inp);
        var box = el('div', 'slist'); body.appendChild(box);
        var fill = function () { box.innerHTML = ''; var f = fold(mq.trim()), L = MK.list().filter(function (of) { return !f || fold(nm(of.k)).indexOf(f) >= 0; }).slice(0, 40);
          if (!L.length) box.appendChild(el('div', 'sdim', f ? 'Nadie vende eso ahora.' : 'Todavía no hay ofertas. ¡Publica la primera!'));
          L.forEach(function (of) { var d = el('div', 'sup'), tot = of.q * of.p; d.appendChild(el('div', 'supt', esc(nm(of.k)) + ' ×' + of.q + ' <span>' + of.p + ' Exos c/u · total ' + tot + '</span>')); d.appendChild(el('div', 'sdim', 'Vende ' + esc(of.n || 'un jugador') + ' · quedan ' + Math.max(1, Math.ceil((MK.OFFER_LIFE - (MK.now() - of.t)) / 3600000)) + ' h.'));
            d.appendChild(btn('COMPRAR · ' + tot, function () { if (busy) return; busy = true; MK.buy(of, function (w) { busy = false; o.toast(w || 'Compraste ' + of.q + ' de ' + nm(of.k).toLowerCase() + ': llega a tu HQ.'); render(); }); }, !h.recepcion || MK.exos() < tot, 'prim')); box.appendChild(d); }); };
        fill();
      } else if (mtab === 'vender') {
        if (!h.exportacion) { body.appendChild(el('div', 'sdim', 'Para vender necesitas el Área de exportación en tu HQ.')); return; }
        var ks = H.VALUE.filter(function (k) { return h.inv[k] > 0; }); if (!ks.length) { body.appendChild(el('div', 'sdim', 'Tu HQ está vacío: manda materiales con un cohete desde tu base.')); return; }
        if (!sellK || !(h.inv[sellK] > 0)) { sellK = ks[0]; sellP = 0; }
        if (sellP < MK.minPrice(sellK)) sellP = Math.max(MK.minPrice(sellK), MK.val(sellK));
        sellQ = Math.max(1, Math.min(sellQ, h.inv[sellK]));
        body.appendChild(el('div', 'slab', 'QUÉ VENDES'));
        var pick = el('div', 'sman'); ks.forEach(function (k) { pick.appendChild(btn(esc(nm(k)) + ' <span>' + h.inv[k] + '</span>', function () { sellK = k; sellP = 0; render(); }, false, sellK === k ? 'prim' : '')); }); body.appendChild(pick);
        function stepper(lab, v, steps, fn, extra) { var d = el('div', 'sup'); d.appendChild(el('div', 'supt', lab + ' <b>' + v + '</b>')); var r = el('div', 'srow'); steps.forEach(function (s2) { r.appendChild(btn((s2 > 0 ? '+' : '') + s2, function () { fn(s2); render(); })); }); if (extra) r.appendChild(extra); d.appendChild(r); return d; }
        body.appendChild(stepper('CANTIDAD', sellQ, [-10, -1, 1, 10], function (s2) { sellQ = Math.max(1, Math.min(h.inv[sellK], sellQ + s2)); }, btn('TODO', function () { sellQ = Math.min(1000, h.inv[sellK]); render(); })));
        body.appendChild(stepper('PRECIO POR UNIDAD', sellP + ' Exos', [-10, -1, 1, 10], function (s2) { sellP = Math.max(MK.minPrice(sellK), sellP + s2); }));
        var tot2 = sellQ * sellP, net2 = Math.floor(tot2 * (1 - MK.FEE));
        body.appendChild(el('div', 'sdim', 'Mínimo: ' + MK.minPrice(sellK) + ' Exos (lo que paga Mewtty). Si se vende recibes <b>' + net2 + '</b> de ' + tot2 + ' Exos: el 5 % se queda para mantener el Community Center, que no se mantiene solo.'));
        body.appendChild(btn('PUBLICAR · ' + sellQ + ' ' + esc(nm(sellK).toLowerCase()), function () { if (busy) return; busy = true; MK.publish(sellK, sellQ, sellP, function (w) { busy = false; o.toast(w || 'Oferta publicada: dura 3 días.'); if (!w) mtab = 'mias'; render(); }); }, MK.mine().filter(function (of) { return !of.b; }).length >= MK.MAX_OFFERS, 'prim'));
      } else {
        var my = MK.mine(); body.appendChild(el('div', 'sdim', 'Hasta ' + MK.MAX_OFFERS + ' ofertas a la vez, de 3 días cada una. Los Exos de lo vendido se cobran solos.'));
        if (!my.length) body.appendChild(el('div', 'sdim', 'No tienes ofertas.'));
        my.forEach(function (of) { var d = el('div', 'sup'), old = MK.now() - of.t > MK.OFFER_LIFE; d.appendChild(el('div', 'supt', esc(nm(of.k)) + ' ×' + of.q + ' <span>' + of.p + ' Exos c/u</span>')); d.appendChild(el('div', 'sdim', of.b ? '¡Vendida! Los Exos llegan solos.' : old ? 'Venció: cancélala para que vuelva a tu HQ.' : 'A la venta.'));
          if (!of.b) d.appendChild(btn('CANCELAR', function () { if (busy) return; busy = true; MK.cancel(of, function (w) { busy = false; o.toast(w || 'Oferta cancelada: volvió a tu HQ.'); render(); }); })); body.appendChild(d); });
      }
    }
    // nave de Mewtty (vista desde arriba): casco morado de bloques, cabina de vidrio, 6 containers y dos motores; franja dorada con la M
    function mewttyShip(g, x, y, s, ang, fire) {
      g.save(); g.translate(x, y); g.rotate(ang); var u = s / 10;
      if (fire) [-1.6, 1.6].forEach(function (k) { var fg = g.createRadialGradient(-5.6 * u, k * u, 0, -5.6 * u, k * u, 3 * u); fg.addColorStop(0, 'rgba(180,230,255,0.95)'); fg.addColorStop(1, 'rgba(80,140,255,0)'); g.fillStyle = fg; g.beginPath(); g.arc(-6.4 * u, k * u, 3 * u, 0, 7); g.fill(); });
      g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(-5 * u + 3 * dpr, -3.2 * u + 4 * dpr, 10.6 * u, 6.4 * u);
      g.fillStyle = '#16141c'; g.fillRect(-5.2 * u, -3.4 * u, 10.6 * u, 6.8 * u);
      var hg = g.createLinearGradient(0, -3.2 * u, 0, 3.2 * u); hg.addColorStop(0, '#b8ffc2'); hg.addColorStop(1, '#4fa862'); g.fillStyle = hg; g.fillRect(-5 * u, -3.2 * u, 10.2 * u, 6.4 * u);
      g.fillStyle = '#e8b93a'; g.fillRect(-5 * u, -0.35 * u, 10.2 * u, 0.7 * u);
      // cabina
      g.fillStyle = '#16141c'; g.fillRect(3.2 * u, -2.2 * u, 2.6 * u, 4.4 * u); var cg = g.createLinearGradient(3.4 * u, 0, 5.6 * u, 0); cg.addColorStop(0, '#2a8fb8'); cg.addColorStop(1, '#bff0ff'); g.fillStyle = cg; g.fillRect(3.5 * u, -1.9 * u, 2 * u, 3.8 * u); g.fillStyle = 'rgba(255,255,255,0.6)'; g.fillRect(4.6 * u, -1.6 * u, 0.4 * u, 1.6 * u);
      // containers (2 filas de 3)
      var cols = ['#d9534f', '#3d8bd9', '#e8b93a', '#8a6cc4', '#d97a2b', '#8a8f98'];
      for (var i = 0; i < 3; i++) for (var j = 0; j < 2; j++) { var bx = -4.3 * u + i * 2.4 * u, by = (j ? 0.6 : -2.8) * u; g.fillStyle = '#16141c'; g.fillRect(bx - 0.1 * u, by - 0.1 * u, 2.2 * u, 2.4 * u); g.fillStyle = cols[i * 2 + j]; g.fillRect(bx, by, 2 * u, 2.2 * u); g.fillStyle = 'rgba(0,0,0,0.25)'; for (var q = 1; q < 4; q++) g.fillRect(bx + q * 0.5 * u, by, 0.12 * u, 2.2 * u); }
      // motores
      [-1.6, 1.6].forEach(function (k) { g.fillStyle = '#16141c'; g.fillRect(-6.2 * u, k * u - 1 * u, 1.4 * u, 2 * u); g.fillStyle = '#6b7380'; g.fillRect(-6 * u, k * u - 0.8 * u, 1.1 * u, 1.6 * u); });
      // la M dorada
      g.save(); g.translate(2.25 * u, 0); g.rotate(-ang); g.fillStyle = '#16141c'; g.fillRect(-1.2 * u, -1.2 * u, 2.4 * u, 2.4 * u); g.strokeStyle = '#e8b93a'; g.lineWidth = 0.35 * u; g.lineJoin = 'miter'; g.beginPath(); g.moveTo(-0.75 * u, 0.75 * u); g.lineTo(-0.75 * u, -0.75 * u); g.lineTo(0, 0.2 * u); g.lineTo(0.75 * u, -0.75 * u); g.lineTo(0.75 * u, 0.75 * u); g.stroke(); g.restore();
      g.restore();
    }
    function render() {
      panel.innerHTML = '';
      var h = H.get(), top = el('div', 'shead');
      top.appendChild(el('div', 'sk', place === 'hq' ? 'ESTACIÓN ESPACIAL' : 'LUGAR DE TODOS'));
      top.appendChild(el('h3', '', place === 'hq' ? 'TU HQ' : 'COMMUNITY CENTER'));
      panel.appendChild(top);
      var body = el('div', 'sbody'); panel.appendChild(body);
      if (place === 'hq') {
        if (!sel || sel === 'mando') {
          body.appendChild(el('div', 'sdim', 'Lo que guardes aquí no se pierde aunque pierdas tu base. Toca un módulo de la estación para verlo.')); body.appendChild(exoLine());
          body.appendChild(el('div', 'slab', 'ALMACÉN · hasta ' + H.capK('hierro') + ' de cada material (' + H.capK('piedra') + ' de los básicos)')); body.appendChild(el('div', '', invHtml(h.inv)));
          body.appendChild(upBlock('estacion'));
        } else if (sel === 'almacen') {
          body.appendChild(el('div', 'slab', 'ALMACÉN · hasta ' + H.capK('hierro') + ' de cada material (' + H.capK('piedra') + ' de los básicos: piedra, madera, hojas, tierra, arena y semillas)')); body.appendChild(el('div', '', invHtml(h.inv, true))); body.appendChild(upBlock('al'));
        } else if (sel === 'muelle') {
          body.appendChild(el('div', 'slab', 'MUELLE DE COHETES'));
          var dk = h.dock, RK = dk ? H.ROCKETS[dk.k] : null;
          if (!dk) body.appendChild(el('div', 'sdim', h.pad ? 'No hay cohete en el muelle. Mándalo desde la plataforma de lanzamiento de tu base: llega aquí con su carga.' : 'Para traer cohetes, primero arma una PLATAFORMA DE LANZAMIENTO en tu base (modo CONSTRUIR, pestaña NÚCLEO).'));
          else if (dk.go) body.appendChild(el('div', 'sdim', RK.n + ' bajando al planeta.'));
          else {
            var dn = H.total(dk.m); body.appendChild(el('div', 'sdim', RK.n + ' en el muelle · lleva ' + dn + ' / ' + RK.cap + '. Toca lo que quieras bajar al HQ: lo que no cabe se queda en el cohete. La vuelta al planeta es gratis, cortesía del CC.'));
            body.appendChild(el('div', 'slab', 'EN EL COHETE'));
            var l1 = el('div', 'sman'), k1 = H.VALUE.filter(function (k) { return dk.m[k] > 0; });
            if (!k1.length) l1.appendChild(el('div', 'sdim', 'Vacío.'));
            k1.forEach(function (k) { l1.appendChild(btn(H.NAMES[k] + ' <b>' + dk.m[k] + '</b><span>BAJAR</span>', function () { var g2 = H.dockUnload(k, 10); if (!g2) o.toast(H.free(k) ? 'Nada que bajar.' : 'El HQ no tiene lugar para más ' + H.NAMES[k].toLowerCase() + '.'); render(); }, !H.free(k))); });
            body.appendChild(l1);
            var r1 = el('div', 'srow'); r1.appendChild(btn('BAJAR TODO', function () { var any = 0; k1.forEach(function (k) { any += H.dockUnload(k, 1e9); }); o.toast(any ? 'Bajaste ' + any + ' al HQ.' + (H.total(H.get().dock.m) ? ' Lo que no cupo sigue en el cohete.' : '') : 'No cabe nada más en el HQ.'); render(); }, !k1.length, 'prim')); body.appendChild(r1);
            body.appendChild(el('div', 'slab', 'CARGAR DESDE EL HQ'));
            var l2 = el('div', 'sman');
            H.VALUE.forEach(function (k) { if (!(h.inv[k] > 0)) return; l2.appendChild(btn(H.NAMES[k] + ' <b>' + h.inv[k] + '</b><span>+10</span>', function () { H.dockLoad(k, 10); render(); }, dn >= RK.cap)); });
            body.appendChild(l2);
            var r2 = el('div', 'srow'); r2.appendChild(btn('ENVIAR AL PLANETA · ' + dn + '/' + RK.cap, function () { var w = H.dockSend(); if (w) { o.toast(w); return; } arrive = 1; o.toast('Cohete en camino: aterriza en tu plataforma cuando entres al planeta.'); render(); }, false, 'prim')); body.appendChild(r2);
          }
          if (h.down.length) body.appendChild(el('div', 'sdim', h.down.length + (h.down.length > 1 ? ' cohetes viejos en camino' : ' cohete viejo en camino') + ' al planeta.'));
        } else body.appendChild(upBlock(sel));
      } else {
        if (!sel) { body.appendChild(el('div', 'sdim', 'Aquí se juntan todos los jugadores. Toca una sala para verla, o la nave de Mewtty para comerciar.')); body.appendChild(exoLine()); }
        if (sel === 'mercado') { body.appendChild(el('div', 'slab', 'MERCADO ENTRE JUGADORES')); marketPanel(body); }
        if (sel === 'agente') { body.appendChild(el('div', 'slab', 'MEWTTY · AGENTE')); agentPanel(body); }
        if (!sel) { var bm = el('div', 'srow'); bm.appendChild(btn('MERCADO', function () { sel = 'mercado'; render(); }, false, 'prim')); bm.appendChild(btn(MK.isOpen() ? 'MEWTTY' : 'MEWTTY · VUELVE EN ' + MK.approx(MK.untilOpen()), function () { sel = 'agente'; render(); })); body.appendChild(bm); }
        if (!sel || sel === 'taller') { var b2 = el('div', 'sup'); b2.appendChild(el('div', 'supt', 'Taller de proyectos')); b2.appendChild(el('div', 'sdim', 'Arma máquinas, torretas, autos o muros con piezas ya hechas (tubos, freno de boca, cuadrados, esquinas…) y manda el código del diseño por el chat para que lo hagan funcionar.')); var rb = el('div', 'srow'); rb.appendChild(btn('ABRIR EL EDITOR DE PIEZAS', function () { if (root.ExorDesigner) root.ExorDesigner.open(); }, false, 'prim')); b2.appendChild(rb); body.appendChild(b2); }
        if (sel === 'tablon') { body.appendChild(el('div', 'slab', 'TABLÓN')); body.appendChild(el('div', 'sdim', 'Las novedades del juego y los avisos de los admins están en la campana de arriba.')); }
        if (sel === 'galeria') { body.appendChild(el('div', 'slab', 'MÁQUINAS APROBADAS')); body.appendChild(el('div', 'sdim', 'Aún no hay. Cuando los admins aprueben un proyecto, va a aparecer aquí.')); }
      }
      var foot = el('div', 'srow sfoot');
      if (sel) foot.appendChild(btn('VER TODO', function () { sel = null; render(); }));
      foot.appendChild(btn('VOLVER', function () { o.onExit && o.onExit(); }));
      panel.appendChild(foot);
    }
    function tapAt(px, py) {
      var x = px * dpr, y = py * dpr, best = null, bd = 1e9;
      hot.forEach(function (q) { var d = Math.hypot(q.x - x, q.y - y); if (d < q.r * 1.15 && d < bd) { bd = d; best = q; } });
      sel = best ? best.k : null; if (sel === 'mando') sel = null; man = {}; render();
    }
    cv.addEventListener('pointerdown', function (e) { if (!running) return; var r = cv.getBoundingClientRect(); tapAt(e.clientX - r.left, e.clientY - r.top); });
    H.on(function () { if (running) render(); }); MK.on(function () { var ae = document.activeElement; if (running && sel === 'mercado' && !(ae && ae.classList && ae.classList.contains('sq'))) render(); });
    root.addEventListener('resize', function () { if (running) resize(); });
    return {
      start: function (p) { place = p; sel = null; man = {}; running = true; if (p === 'cc') MK.watch(); else MK.unwatch(); resize(); render(); last = 0; cancelAnimationFrame(raf); raf = requestAnimationFrame(frame); H.sync(); },
      stop: function () { MK.unwatch(); running = false; cancelAnimationFrame(raf); bg = null; },
      place: function () { return place; }
    };
  }
  root.ExorSpace = { create: create };
})(window);

;(function (r) { (r.__EXV = r.__EXV || {})['space.js'] = '0.7.29.1'; /*EXV*/ })(typeof window !== 'undefined' ? window : globalThis);
