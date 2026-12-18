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

    // ---- HQ ----
    function drawHQ(g) {
      var h = H.get(), w = cv.width, hh = cv.height, portrait = W < Hh;
      var cxs = portrait ? w * 0.5 : w * 0.38, cys = portrait ? hh * 0.36 : hh * 0.48;
      var S = Math.min(w, hh) * (portrait ? 0.14 : 0.17) * (0.82 + h.estacion * 0.06), rot = Math.sin(t * 0.05) * 0.04;
      hot = [];
      g.save(); g.translate(cxs, cys + Math.sin(t * 0.4) * 3 * dpr); g.rotate(rot);
      // brazos
      g.strokeStyle = '#6c7581'; g.lineWidth = S * 0.08; g.lineCap = 'round';
      var arms = [[1, 0], [-1, 0], [0, 1], [0, -1]]; if (h.estacion >= 2) arms.push([0.75, 0.75], [-0.75, 0.75]); if (h.estacion >= 3) arms.push([0.75, -0.75], [-0.75, -0.75]);
      arms.forEach(function (a) { g.beginPath(); g.moveTo(0, 0); g.lineTo(a[0] * S * 1.55, a[1] * S * 1.55); g.stroke(); });
      // paneles solares: más mientras más grande la estación
      for (var i = 0; i < h.estacion + 1; i++) { var pa = -Math.PI / 2 + (i - h.estacion / 2) * 0.5; panelArr(g, Math.cos(pa) * S * 2.15, Math.sin(pa) * S * 2.15, S * 1.2, S * 0.4, pa + Math.PI / 2); }
      // núcleo de mando
      g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.arc(4 * dpr, 6 * dpr, S * 0.62, 0, 7); g.fill();
      var hg = g.createRadialGradient(-S * 0.2, -S * 0.25, S * 0.05, 0, 0, S * 0.62); hg.addColorStop(0, '#dfe5ec'); hg.addColorStop(0.7, '#8f98a5'); hg.addColorStop(1, '#4d5560'); g.fillStyle = hg;
      g.beginPath(); for (i = 0; i < 8; i++) { var aa = i / 8 * 6.283 + Math.PI / 8; g.lineTo(Math.cos(aa) * S * 0.62, Math.sin(aa) * S * 0.62); } g.closePath(); g.fill(); g.strokeStyle = 'rgba(20,24,30,0.7)'; g.lineWidth = 1.5 * dpr; g.stroke();
      g.fillStyle = '#0e1622'; g.beginPath(); g.arc(0, 0, S * 0.3, 0, 7); g.fill(); g.strokeStyle = fca(0.9); g.lineWidth = 2 * dpr; g.beginPath(); g.arc(0, 0, S * 0.3, t * 0.6, t * 0.6 + 4.5); g.stroke();
      for (i = 0; i < 8; i++) { var la = i / 8 * 6.283; light(g, Math.cos(la) * S * 0.5, Math.sin(la) * S * 0.5, 1.6 * dpr, i % 2 === ((t * 1.5) | 0) % 2); }
      g.restore();
      hot.push({ k: 'mando', x: cxs, y: cys, r: S * 0.62 });
      // módulos en los brazos (sin girar, para leerlos fácil)
      var spots = { almacen: [0, -1], muelle: [1, 0], exportacion: [0.75, 0.75], recepcion: [-0.75, 0.75], cc: [-1, 0] };
      var mw = S * 0.95, mh = S * 0.62;
      Object.keys(spots).forEach(function (k) {
        var p = spots[k], x = cxs + p[0] * S * 1.6, y = cys + p[1] * S * 1.6;
        if (k === 'almacen') {
          var L = h.almacen, ww = mw * (0.8 + L * 0.12); hull(g, x, y, ww, mh, 0, fca(0.85), 8 * dpr);
          for (var c = 0; c < L + 1; c++) { g.fillStyle = ['#b5562f', '#3d6fb0', '#c9a23a', '#5b8a3c', '#8a4fb0', '#b03d5a'][c % 6]; g.fillRect(x - ww * 0.42 + c * ww * 0.84 / (L + 1) + 2 * dpr, y - mh * 0.42, ww * 0.84 / (L + 1) - 4 * dpr, mh * 0.28); }
          var fr = H.total(h.inv) / H.cap(); g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(x - ww * 0.42, y + mh * 0.22, ww * 0.84, 4 * dpr); g.fillStyle = fcs; g.fillRect(x - ww * 0.42, y + mh * 0.22, ww * 0.84 * Math.min(1, fr), 4 * dpr);
          label(g, x, y - mh * 0.62, 'ALMACÉN ' + L); hot.push({ k: k, x: x, y: y, r: Math.max(ww, mh) * 0.6 });
        } else if (k === 'muelle') {
          hull(g, x, y, mw * 0.9, mh * 0.9, 0, null, 4 * dpr);
          g.strokeStyle = fca(0.8); g.lineWidth = 2 * dpr; g.beginPath(); g.arc(x, y, mh * 0.3, 0, 7); g.stroke();
          if (h.down.length || arrive > 0) drawRocket(g, x, y - (arrive > 0 ? (arrive) * Hh * dpr * 0.5 : 0), mh * 0.5, arrive > 0);
          label(g, x, y - mh * 0.62, 'MUELLE DE COHETES'); hot.push({ k: k, x: x, y: y, r: mw * 0.55 });
        } else {
          var need = { exportacion: 2, recepcion: 2, cc: 3 }[k], nm = { exportacion: 'EXPORTACIÓN', recepcion: 'RECEPCIÓN', cc: 'COMMUNITY CENTER' }[k];
          if (h.estacion < need) return;
          if (h[k]) {
            if (k === 'cc') { var dg = g.createRadialGradient(x - mh * 0.2, y - mh * 0.25, 2, x, y, mh * 0.6); dg.addColorStop(0, '#e8eef6'); dg.addColorStop(1, '#6e7885'); g.fillStyle = dg; g.beginPath(); g.arc(x, y, mh * 0.6, 0, 7); g.fill(); g.strokeStyle = fca(0.9); g.lineWidth = 2 * dpr; g.stroke(); }
            else hull(g, x, y, mw * 0.85, mh * 0.75, 0, fca(0.8), 6 * dpr);
            label(g, x, y - mh * 0.62, nm);
          } else slot(g, x, y, mw * 0.85, mh * 0.75, nm);
          hot.push({ k: k, x: x, y: y, r: mw * 0.5 });
        }
      });
      if (sel) { var hs = hot.filter(function (q) { return q.k === sel; })[0]; if (hs) { g.strokeStyle = fca(0.9); g.lineWidth = 2 * dpr; g.setLineDash([4 * dpr, 4 * dpr]); g.beginPath(); g.arc(hs.x, hs.y, hs.r + 6 * dpr, 0, 7); g.stroke(); g.setLineDash([]); } }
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
    function drawCC(g) {
      var w = cv.width, hh = cv.height, portrait = W < Hh, cxs = portrait ? w * 0.5 : w * 0.38, cys = portrait ? hh * 0.36 : hh * 0.47;
      var S = Math.min(w, hh) * (portrait ? 0.3 : 0.34); hot = [];
      g.save(); g.translate(cxs, cys); g.rotate(t * 0.03);
      g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = S * 0.2; g.beginPath(); g.arc(5 * dpr, 7 * dpr, S, 0, 7); g.stroke();
      var rg = g.createRadialGradient(0, 0, S * 0.88, 0, 0, S * 1.12); rg.addColorStop(0, '#4d5560'); rg.addColorStop(0.5, '#c4ccd6'); rg.addColorStop(1, '#4d5560'); g.strokeStyle = rg; g.lineWidth = S * 0.2; g.beginPath(); g.arc(0, 0, S, 0, 7); g.stroke();
      for (var i = 0; i < 24; i++) { var a = i / 24 * 6.283; g.strokeStyle = 'rgba(20,24,30,0.6)'; g.lineWidth = 1.2 * dpr; g.beginPath(); g.moveTo(Math.cos(a) * S * 0.9, Math.sin(a) * S * 0.9); g.lineTo(Math.cos(a) * S * 1.1, Math.sin(a) * S * 1.1); g.stroke(); light(g, Math.cos(a + 0.13) * S, Math.sin(a + 0.13) * S, 1.5 * dpr, (i + ((t * 2) | 0)) % 3 === 0); }
      g.strokeStyle = '#6c7581'; g.lineWidth = S * 0.05; for (i = 0; i < 4; i++) { var b = i / 4 * 6.283 + 0.4; g.beginPath(); g.moveTo(Math.cos(b) * S * 0.22, Math.sin(b) * S * 0.22); g.lineTo(Math.cos(b) * S * 0.9, Math.sin(b) * S * 0.9); g.stroke(); }
      g.restore();
      var hg = g.createRadialGradient(cxs - S * 0.08, cys - S * 0.1, 2, cxs, cys, S * 0.26); hg.addColorStop(0, '#eef3f8'); hg.addColorStop(1, '#6e7885'); g.fillStyle = hg; g.beginPath(); g.arc(cxs, cys, S * 0.26, 0, 7); g.fill(); g.strokeStyle = fca(0.9); g.lineWidth = 2 * dpr; g.stroke();
      label(g, cxs, cys + 4 * dpr, 'COMMUNITY CENTER');
      // salas (fijas, para tocarlas)
      var rooms = [['taller', 'TALLER DE PROYECTOS', -0.5], ['tablon', 'TABLÓN', 0.9], ['galeria', 'MÁQUINAS APROBADAS', 2.4]];
      rooms.forEach(function (rm) { var x = cxs + Math.cos(rm[2]) * S, y = cys + Math.sin(rm[2]) * S; hull(g, x, y, S * 0.42, S * 0.26, 0, rm[0] === 'taller' ? 'rgba(255,190,80,0.8)' : fca(0.8), 6 * dpr); label(g, x, y - S * 0.2, rm[1]); hot.push({ k: rm[0], x: x, y: y, r: S * 0.24 }); });
      if (sel) { var hs = hot.filter(function (q) { return q.k === sel; })[0]; if (hs) { g.strokeStyle = fca(0.9); g.lineWidth = 2 * dpr; g.setLineDash([4 * dpr, 4 * dpr]); g.beginPath(); g.arc(hs.x, hs.y, hs.r + 6 * dpr, 0, 7); g.stroke(); g.setLineDash([]); } }
    }

    function frame(now) {
      if (!running) return; raf = requestAnimationFrame(frame);
      var dt = Math.min(0.05, (now - (last || now)) / 1000); last = now; t += dt;
      if (arrive > 0) { arrive -= dt * 0.5; if (arrive <= 0) arrive = 0; }
      if (!bg) bg = makeBg();
      cx.drawImage(bg, 0, 0);
      if (place === 'hq') drawHQ(cx); else drawCC(cx);
    }

    // ---- panel de la derecha (o abajo en celular parado) ----
    function costHtml(c) { var a = []; for (var k in c) { var have = (H.get().inv[k] || 0); a.push('<span class="' + (have >= c[k] ? 'ok' : 'no') + '">' + c[k] + ' ' + H.NAMES[k].toLowerCase() + '</span>'); } return a.join(' · '); }
    function invHtml(inv) {
      var ks = H.VALUE.filter(function (k) { return inv[k] > 0; });
      if (!ks.length) return '<div class="sdim">Vacío. Manda materiales con un cohete desde la lanzadera de tu base.</div>';
      return '<div class="sinv">' + ks.map(function (k) { return '<span><i class="ic-' + k + '"></i>' + H.NAMES[k] + ' <b>' + inv[k] + '</b></span>'; }).join('') + '</div>';
    }
    function btn(txt, fn, dis, cls) { var b = el('button', 'sb' + (cls ? ' ' + cls : ''), txt); b.disabled = !!dis; b.addEventListener('click', function (e) { e.stopPropagation(); o.audio && o.audio.blip && o.audio.blip('click'); fn(); }); return b; }
    function upBlock(k) {
      var r = H.upInfo(k), d = el('div', 'sup');
      d.appendChild(el('div', 'supt', esc(r.name) + (r.max > 1 ? ' <span>nivel ' + r.lv + ' de ' + r.max + '</span>' : r.lv ? ' <span>listo</span>' : '')));
      d.appendChild(el('div', 'sdim', esc(r.desc)));
      if (r.done) return d;
      d.appendChild(el('div', 'scost', costHtml(r.cost)));
      if (r.locked) { d.appendChild(btn('PRÓXIMAMENTE', function () {}, true)); d.appendChild(el('div', 'sdim', 'Esta mejora ya está en tu HQ, pero todavía no se puede usar.')); return d; }
      d.appendChild(btn(r.lv ? 'MEJORAR' : 'CONSTRUIR', function () { var w = H.upgrade(k); if (w) o.toast(w); else o.toast(r.name + ' listo.'); render(); }, !!r.why, 'prim'));
      if (r.why) d.appendChild(el('div', 'sdim', esc(r.why)));
      return d;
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
          body.appendChild(el('div', 'sdim', 'Lo que guardes aquí no se pierde aunque pierdas tu base. Toca un módulo de la estación para verlo.'));
          body.appendChild(el('div', 'slab', 'ALMACÉN · ' + H.total(h.inv) + ' / ' + H.cap())); body.appendChild(el('div', '', invHtml(h.inv)));
          body.appendChild(upBlock('estacion'));
        } else if (sel === 'almacen') {
          body.appendChild(el('div', 'slab', 'ALMACÉN · ' + H.total(h.inv) + ' / ' + H.cap())); body.appendChild(el('div', '', invHtml(h.inv))); body.appendChild(upBlock('almacen'));
        } else if (sel === 'muelle') {
          body.appendChild(el('div', 'slab', 'MUELLE DE COHETES'));
          body.appendChild(el('div', 'sdim', h.pad ? 'Toca un material para cargarlo de a 10 y manda el cohete a tu lanzadera del planeta (hasta ' + H.ROCKET + ').' : 'Para mandar cohetes al planeta, primero construye una LANZADERA en tu base (modo CONSTRUIR).'));
          var n = 0; for (var k in man) n += man[k];
          var list = el('div', 'sman');
          H.VALUE.forEach(function (k) { var have = (h.inv[k] || 0) - (man[k] || 0); if (!(h.inv[k] > 0)) return; list.appendChild(btn(H.NAMES[k] + ' <b>' + (man[k] || 0) + '</b><span>/' + h.inv[k] + '</span>', function () { var add = Math.min(10, have, H.ROCKET - n); if (add > 0) man[k] = (man[k] || 0) + add; render(); }, !h.pad || have <= 0 || n >= H.ROCKET)); });
          body.appendChild(list);
          var row = el('div', 'srow');
          row.appendChild(btn('ENVIAR AL PLANETA · ' + n + '/' + H.ROCKET, function () { var w = H.sendDown(man); if (w) { o.toast(w); return; } man = {}; arrive = 1; o.toast('Cohete en camino: aterriza en tu lanzadera cuando entres al planeta.'); render(); }, !h.pad || !n, 'prim'));
          row.appendChild(btn('VACIAR', function () { man = {}; render(); }, !n)); body.appendChild(row);
          if (h.down.length) body.appendChild(el('div', 'sdim', h.down.length + (h.down.length > 1 ? ' cohetes en camino' : ' cohete en camino') + ' al planeta.'));
        } else body.appendChild(upBlock(sel));
      } else {
        if (!sel) body.appendChild(el('div', 'sdim', 'Aquí se juntan todos los jugadores. Toca una sala para verla.'));
        if (!sel || sel === 'taller') { var b2 = el('div', 'sup'); b2.appendChild(el('div', 'supt', 'Taller de proyectos <span>próximamente</span>')); b2.appendChild(el('div', 'sdim', 'Aquí vas a poder diseñar máquinas, torretas, autos y muros con un editor y mandarlos a los admins, que los aprueban o rechazan con un mensaje. Todavía no se puede usar.')); b2.appendChild(btn('ABRIR EDITOR', function () {}, true)); body.appendChild(b2); }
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
    H.on(function () { if (running) render(); });
    root.addEventListener('resize', function () { if (running) resize(); });
    return {
      start: function (p) { place = p; sel = null; man = {}; running = true; resize(); render(); last = 0; cancelAnimationFrame(raf); raf = requestAnimationFrame(frame); H.sync(); },
      stop: function () { running = false; cancelAnimationFrame(raf); bg = null; },
      place: function () { return place; }
    };
  }
  root.ExorSpace = { create: create };
})(window);
