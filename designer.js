// Exoryss · editor de piezas (Taller de proyectos del Community Center): el jugador arma una construcción, vista desde arriba,
// con piezas ya hechas (tubos, freno de boca, cuadrados, esquinas, círculos, pernos, rejillas…). Cada pieza se pone con un toque
// y se mueve, se agranda, se gira y se cambia de material con el dedo. Hay una capa aparte para lo que gira (un cañón, unas aspas).
// Sirve de referencia: COPIAR CÓDIGO da un texto corto para pegarlo en el chat, y PEGAR CÓDIGO lo vuelve a abrir.
;(function (root) {
  'use strict';
  var Q = 16, MAXT = 8, SLOTS = 6, KEY = 'exo_designs2', MAXP = 120, B36 = '0123456789abcdefghijklmnopqrstuvwxyz';
  // materiales: [nombre, oscuro, medio, claro]
  var MAT = [['Cobre', '#6a2e14', '#b65428', '#e39a62'], ['Hierro', '#3e3b38', '#77726c', '#a8a29a'], ['Planchas de metal', '#4a5058', '#9aa3ae', '#d6dde5'], ['Titanio', '#22262e', '#76808e', '#e8eef6'],
    ['Acero oscuro', '#16181c', '#3a3d42', '#5c6268'], ['Verde militar', '#2e3522', '#5a6644', '#7b8860'], ['Cemento', '#5d5a55', '#aeaba3', '#d2cfc7'], ['Madera', '#4a2e14', '#8a5a32', '#c9a070'],
    ['Oro', '#8a6a18', '#e8b93a', '#fbe7a0'], ['Aluminio', '#8e97a3', '#c2c9d2', '#f4f7fa'], ['Amarillo', '#8a6a10', '#e2b52e', '#ffe27a'], ['Rojo', '#6a1e1a', '#d9534f', '#ff9a90'],
    ['Vidrio', '#2a5a80', '#7fc8ff', '#d8f0ff'], ['Fuego', '#8a2a0a', '#ff7a22', '#ffd0a0'], ['Negro', '#0c0c0e', '#1b1c1f', '#2e3034'], ['Blanco', '#9aa0a8', '#e6eaf0', '#ffffff'], ['Verde facción', '#2a7a3a', '#8dff9e', '#d8ffe0']];
  // piezas: clave de una letra, nombre y tamaño inicial en dieciseisavos de casilla
  var PCS = [['c', 'Cuadrado', 12, 12], ['b', 'Placa con pernos', 14, 14], ['t', 'Tubo', 4, 18], ['f', 'Freno de boca', 7, 5], ['l', 'Esquina', 10, 10], ['w', 'Cuña', 10, 10],
    ['o', 'Círculo', 12, 12], ['r', 'Anillo', 16, 16], ['p', 'Perno', 3, 3], ['g', 'Rejilla', 12, 8], ['h', 'Franja de peligro', 16, 4], ['e', 'Escotilla', 9, 9], ['v', 'Luz', 4, 4], ['k', 'Caja de munición', 8, 7], ['m', 'Motor', 10, 10]];
  var PI = {}; PCS.forEach(function (p) { PI[p[0]] = p; });

  var D = null, el = null, cv = null, g = null, pv = null, pg = null, raf = 0, ui = {};
  var S = { multi: [], sel: -1, layer: 0, mat: 1, snap: 2, undo: [], redo: [], drag: null, showOther: true, tab: 'piezas', z: 8, ox: 0, oy: 0, side: true, ptrs: {} };
  var FAR = 30 * Q, CUR = 'exo_design_cur'; // hasta dónde se puede poner una pieza (dieciseisavos) y dónde se guarda solo el diseño abierto
  var MERGE = { c: 1, w: 1, l: 1, b: 1 }; // piezas que se funden en una sola forma con UNIR BORDES
  function fresh(w, h) { return { w: w, h: h, name: '', P: [], u: false }; }
  function cl(v, a, b) { return Math.max(a, Math.min(b, v)); }

  // ---- código: EXP1.<ancho><alto>.<nombre>.<pieza>… ; pieza = tipo, capa, material, x, y, ancho, alto (2 letras cada uno) y giro ----
  function e2(n) { n = cl(Math.round(n) + 640, 0, 1295); return B36[Math.floor(n / 36)] + B36[n % 36]; }
  function d2(s) { return B36.indexOf(s[0]) * 36 + B36.indexOf(s[1]) - 640; }
  function b64n(t) { try { return btoa(unescape(encodeURIComponent(t))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); } catch (e) { return ''; } }
  function unb64n(t) { try { return decodeURIComponent(escape(atob(t.replace(/-/g, '+').replace(/_/g, '/')))); } catch (e) { return ''; } }
  // EXP2: igual, pero x, y, ancho y alto con 3 letras en 1/64 de casilla (para la cuadrícula fina); si todo cae en 1/16 se sigue guardando como EXP1
  function e3(n) { n = cl(Math.round(n * 4) + 23000, 0, 46655); return B36[Math.floor(n / 1296)] + B36[Math.floor(n / 36) % 36] + B36[n % 36]; }
  function d3(s) { return (B36.indexOf(s[0]) * 1296 + B36.indexOf(s[1]) * 36 + B36.indexOf(s[2]) - 23000) / 4; }
  function whole(d) { return d.P.every(function (p) { return [p.x, p.y, p.w, p.h].every(function (v) { return Math.abs(v - Math.round(v)) < 1e-6; }); }); }
  function encode(d) { if (!whole(d)) return 'EXP2.' + d.w + d.h + (d.u ? 'u' : '') + '.' + b64n((d.name || '').slice(0, 30)) + '.' + d.P.map(function (p) { return p.t + p.l + B36[p.m] + e3(p.x) + e3(p.y) + e3(p.w) + e3(p.h) + B36[((p.r % 24) + 24) % 24]; }).join(''); return 'EXP1.' + d.w + d.h + (d.u ? 'u' : '') + '.' + b64n((d.name || '').slice(0, 30)) + '.' + d.P.map(function (p) { return p.t + p.l + B36[p.m] + e2(p.x) + e2(p.y) + e2(p.w) + e2(p.h) + B36[((p.r % 24) + 24) % 24]; }).join(''); }
  function decode(t) {
    t = String(t || '').replace(/\s+/g, ''); var v2 = t.indexOf('EXP2.') >= 0, i = t.indexOf(v2 ? 'EXP2.' : 'EXP1.'); if (i < 0) return null; var p = t.slice(i).split('.'), PL = v2 ? 16 : 12;
    var w = +p[1].charAt(0), h = +p[1].charAt(1); if (!(w >= 1 && w <= MAXT && h >= 1 && h <= MAXT)) return null;
    var d = fresh(w, h); d.u = p[1].charAt(2) === 'u'; d.name = unb64n(p[2] || '').slice(0, 30); var s = p[3] || '';
    for (var k = 0; k + PL <= s.length && d.P.length < MAXP; k += PL) { var c = s.slice(k, k + PL); if (!PI[c[0]]) continue;
      if (v2) { d.P.push({ t: c[0], l: c[1] === '1' ? 1 : 0, m: cl(B36.indexOf(c[2]), 0, MAT.length - 1), x: d3(c.slice(3, 6)), y: d3(c.slice(6, 9)), w: Math.max(0.25, d3(c.slice(9, 12))), h: Math.max(0.25, d3(c.slice(12, 15))), r: cl(B36.indexOf(c[15]), 0, 23) }); continue; }
      d.P.push({ t: c[0], l: c[1] === '1' ? 1 : 0, m: cl(B36.indexOf(c[2]), 0, MAT.length - 1), x: d2(c.slice(3, 5)), y: d2(c.slice(5, 7)), w: Math.max(1, d2(c.slice(7, 9))), h: Math.max(1, d2(c.slice(9, 11))), r: cl(B36.indexOf(c[11]), 0, 23) }); }
    return d;
  }
  function slots() { try { var a = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  function saveSlots(a) { try { localStorage.setItem(KEY, JSON.stringify(a.slice(0, SLOTS))); return true; } catch (e) { return false; } }

  // ---- dibujar una pieza: centrada en (0,0), de ancho w y alto h, con su material; siempre con contorno oscuro y un brillo ----
  function grad(c, w, h, M, across) { var gr = across ? c.createLinearGradient(-w / 2, 0, w / 2, 0) : c.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2); if (across) { gr.addColorStop(0, M[1]); gr.addColorStop(0.45, M[3]); gr.addColorStop(1, M[1]); } else { gr.addColorStop(0, M[3]); gr.addColorStop(0.5, M[2]); gr.addColorStop(1, M[1]); } return gr; }
  function piece(c, p, u, mode) {
    var M = MAT[p.m] || MAT[1], w = p.w * u, h = p.h * u, o = Math.max(1, u * 0.7), ink = '#141518', noInk = mode === 'fill', onlyInk = mode === 'ink';
    function box(x, y, bw, bh, fill) { if (!noInk) { c.fillStyle = ink; c.fillRect(x - o, y - o, bw + 2 * o, bh + 2 * o); } if (onlyInk) return; c.fillStyle = fill; c.fillRect(x, y, bw, bh); }
    function circ(x, y, r, fill) { c.fillStyle = ink; c.beginPath(); c.arc(x, y, r + o, 0, 7); c.fill(); c.fillStyle = fill; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
    switch (p.t) {
      case 'c': box(-w / 2, -h / 2, w, h, grad(c, w, h, M)); if (onlyInk) break; c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(-w / 2, -h / 2, w, Math.max(1, h * 0.08)); break;
      case 'b': box(-w / 2, -h / 2, w, h, grad(c, w, h, M)); if (onlyInk) break; c.strokeStyle = 'rgba(0,0,0,0.3)'; c.lineWidth = Math.max(1, u * 0.4); c.strokeRect(-w / 2 + u * 1.5, -h / 2 + u * 1.5, w - u * 3, h - u * 3);
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (q) { c.fillStyle = ink; c.beginPath(); c.arc(q[0] * (w / 2 - u * 1.6), q[1] * (h / 2 - u * 1.6), u * 0.75, 0, 7); c.fill(); c.fillStyle = M[3]; c.beginPath(); c.arc(q[0] * (w / 2 - u * 1.6) - u * 0.2, q[1] * (h / 2 - u * 1.6) - u * 0.2, u * 0.3, 0, 7); c.fill(); }); break;
      case 't': box(-w / 2, -h / 2, w, h, grad(c, w, h, M, true)); c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(-w / 2, -h / 2, w, Math.max(1, u * 0.6)); break;
      case 'f': box(-w / 2, -h / 2, w, h, grad(c, w, h, M)); c.fillStyle = ink; c.fillRect(-w / 2, -h * 0.18, w * 0.28, h * 0.14); c.fillRect(w / 2 - w * 0.28, -h * 0.18, w * 0.28, h * 0.14); c.fillRect(-w / 2, h * 0.16, w * 0.28, h * 0.14); c.fillRect(w / 2 - w * 0.28, h * 0.16, w * 0.28, h * 0.14); c.fillStyle = '#0a0a0c'; c.fillRect(-w * 0.12, -h / 2, w * 0.24, h * 0.3); break;
      case 'l': var tk = Math.min(w, h) * 0.38; if (!noInk) { c.fillStyle = ink; c.fillRect(-w / 2 - o, -h / 2 - o, w + 2 * o, tk + 2 * o); c.fillRect(-w / 2 - o, -h / 2 - o, tk + 2 * o, h + 2 * o); } if (onlyInk) break; c.fillStyle = grad(c, w, h, M); c.fillRect(-w / 2, -h / 2, w, tk); c.fillRect(-w / 2, -h / 2, tk, h); break;
      case 'w': if (!noInk) { c.fillStyle = ink; c.beginPath(); c.moveTo(-w / 2 - o, -h / 2 - o); c.lineTo(w / 2 + o * 2, -h / 2 - o); c.lineTo(-w / 2 - o, h / 2 + o * 2); c.closePath(); c.fill(); } if (onlyInk) break; c.fillStyle = grad(c, w, h, M); c.beginPath(); c.moveTo(-w / 2, -h / 2); c.lineTo(w / 2, -h / 2); c.lineTo(-w / 2, h / 2); c.closePath(); c.fill(); break;
      case 'o': c.save(); c.scale(1, h / w); var rg = c.createRadialGradient(-w * 0.15, -w * 0.15, 1, 0, 0, w / 2); rg.addColorStop(0, M[3]); rg.addColorStop(0.6, M[2]); rg.addColorStop(1, M[1]); circ(0, 0, w / 2, rg); c.restore(); break;
      case 'r': c.save(); c.scale(1, h / w); c.fillStyle = ink; c.beginPath(); c.arc(0, 0, w / 2 + o, 0, Math.PI * 2); c.moveTo(Math.max(0.5, w * 0.3 - o), 0); c.arc(0, 0, Math.max(0.5, w * 0.3 - o), 0, Math.PI * 2, true); c.fill(); c.fillStyle = grad(c, w, w, M); c.beginPath(); c.arc(0, 0, w / 2, 0, Math.PI * 2); c.moveTo(w * 0.3, 0); c.arc(0, 0, w * 0.3, 0, Math.PI * 2, true); c.fill();
        c.fillStyle = ink; for (var k = 0; k < 12; k++) { var a = k / 12 * Math.PI * 2; c.beginPath(); c.arc(Math.cos(a) * w * 0.4, Math.sin(a) * w * 0.4, Math.max(0.8, u * 0.45), 0, 7); c.fill(); } c.restore(); break;
      case 'p': circ(0, 0, Math.min(w, h) / 2, M[2]); c.fillStyle = M[3]; c.beginPath(); c.arc(-w * 0.12, -h * 0.12, Math.min(w, h) * 0.18, 0, 7); c.fill(); break;
      case 'g': box(-w / 2, -h / 2, w, h, M[1]); c.fillStyle = '#0a0a0c'; var n = Math.max(2, Math.round(h / (u * 2))); for (var i = 0; i < n; i++) c.fillRect(-w / 2 + u, -h / 2 + (i + 0.25) * h / n, w - 2 * u, h / n * 0.5); break;
      case 'h': c.fillStyle = ink; c.fillRect(-w / 2 - o, -h / 2 - o, w + 2 * o, h + 2 * o); c.save(); c.beginPath(); c.rect(-w / 2, -h / 2, w, h); c.clip(); var st = Math.max(2, h), q2 = 0; for (var s2 = -w / 2 - h; s2 < w / 2 + h; s2 += st, q2++) { c.fillStyle = q2 % 2 ? '#e2b52e' : '#1b1c1f'; c.beginPath(); c.moveTo(s2, h / 2); c.lineTo(s2 + h, -h / 2); c.lineTo(s2 + h + st, -h / 2); c.lineTo(s2 + st, h / 2); c.fill(); } c.restore(); break;
      case 'e': c.save(); c.scale(1, h / w); circ(0, 0, w / 2, M[2]); c.fillStyle = M[1]; c.beginPath(); c.arc(0, 0, w * 0.36, 0, 7); c.fill(); c.fillStyle = ink; c.fillRect(-w * 0.3, -u * 0.5, w * 0.6, u); c.restore(); break;
      case 'v': var gl = c.createRadialGradient(0, 0, 0, 0, 0, Math.max(w, h) * 0.9); gl.addColorStop(0, M[3]); gl.addColorStop(0.4, M[2]); gl.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = gl; c.beginPath(); c.arc(0, 0, Math.max(w, h) * 0.9, 0, 7); c.fill(); circ(0, 0, Math.min(w, h) / 2, M[3]); break;
      case 'k': box(-w / 2, -h / 2, w, h, M[2]); c.fillStyle = M[1]; c.fillRect(-w / 2 + u, -h / 2 + u, w - 2 * u, h * 0.55); c.fillStyle = '#e2b52e'; c.fillRect(-w / 2, h / 2 - h * 0.18, w, h * 0.12); break;
      case 'm': box(-w / 2, -h / 2, w, h, grad(c, w, h, M)); c.fillStyle = '#0a0a0c'; for (var f = 0; f < 4; f++) c.fillRect(-w / 2 + u * 1.2, -h / 2 + (f + 0.6) * h / 5, w - u * 2.4, Math.max(1, h / 14)); c.fillStyle = ink; c.beginPath(); c.arc(w * 0.3, -h * 0.3, Math.min(w, h) * 0.1, 0, 7); c.fill(); break;
    }
  }
  function drawAll(c, u, t, dimOther, onlyL) {
    var W = D.w * Q * u, H = D.h * Q * u;
    [0, 1].forEach(function (L) { if (onlyL !== undefined && L !== onlyL) return; var al = dimOther && L !== S.layer ? (S.showOther ? 0.4 : 0) : 1; if (!al) return; c.save(); c.globalAlpha = al;
      if (L === 1 && t !== undefined) { c.translate(W / 2, H / 2); c.rotate(t); c.translate(-W / 2, -H / 2); }
      function one(p, md) { c.save(); c.translate((p.x + p.w / 2) * u, (p.y + p.h / 2) * u); c.rotate(p.r * Math.PI / 12); piece(c, p, u, md); c.restore(); }
      if (D.u) D.P.forEach(function (p) { if (p.l === L && MERGE[p.t]) one(p, 'ink'); }); /* unir: primero todos los contornos, después los rellenos encima */
      D.P.forEach(function (p) { if (p.l !== L) return; one(p, D.u && MERGE[p.t] ? 'fill' : undefined); });
      c.restore(); });
  }
  var dpr = 1;
  function fit() { var r = ui.wrap.getBoundingClientRect(), W = r.width || 300, H = r.height || 300; S.z = Math.max(2, Math.min((W - 40) / (D.w * Q * 1.35), (H - 40) / (D.h * Q * 1.35))); S.ox = W / 2 - D.w * Q * S.z / 2; S.oy = H / 2 - D.h * Q * S.z / 2; draw(); }
  function zoomBy(k, cx, cy) { var r = ui.wrap.getBoundingClientRect(); if (cx === undefined) { cx = r.width / 2; cy = r.height / 2; } var nz = Math.max(1.5, Math.min(60, S.z * k)); S.ox = cx - (cx - S.ox) * nz / S.z; S.oy = cy - (cy - S.oy) * nz / S.z; S.z = nz; draw(); }
  function resize() { var r = ui.wrap.getBoundingClientRect(); dpr = Math.min(2, root.devicePixelRatio || 1); cv.width = Math.max(10, Math.round((r.width || 300) * dpr)); cv.height = Math.max(10, Math.round((r.height || 300) * dpr)); cv.style.width = (r.width || 300) + 'px'; cv.style.height = (r.height || 300) + 'px'; if (!S.fitted) { S.fitted = true; fit(); } else draw(); }
  function draw() {
    if (!cv) return; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#2a2e26'; g.fillRect(0, 0, cv.width, cv.height); g.setTransform(dpr, 0, 0, dpr, dpr * S.ox, dpr * S.oy);
    var u = S.z, W = D.w * Q * u, H = D.h * Q * u; g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(6, 8, W, H); g.fillStyle = '#9e9b93'; g.fillRect(0, 0, W, H);
    if (S.snap < 4 && S.snap * u >= 5) { g.strokeStyle = 'rgba(0,0,0,0.05)'; g.lineWidth = 1; g.beginPath(); for (var fx = 0; fx <= D.w * Q + 1e-6; fx += S.snap) { g.moveTo(fx * u + 0.5, 0); g.lineTo(fx * u + 0.5, H); } for (var fy = 0; fy <= D.h * Q + 1e-6; fy += S.snap) { g.moveTo(0, fy * u + 0.5); g.lineTo(W, fy * u + 0.5); } g.stroke(); } /* la cuadrícula del ajuste elegido */
    g.strokeStyle = 'rgba(0,0,0,0.08)'; g.lineWidth = 1; g.beginPath(); for (var x = 0; x <= D.w * 4; x++) { g.moveTo(x * u * 4 + 0.5, 0); g.lineTo(x * u * 4 + 0.5, H); } for (var y = 0; y <= D.h * 4; y++) { g.moveTo(0, y * u * 4 + 0.5); g.lineTo(W, y * u * 4 + 0.5); } g.stroke();
    g.strokeStyle = 'rgba(0,0,0,0.45)'; g.lineWidth = 2; g.beginPath(); for (var tx = 0; tx <= D.w; tx++) { g.moveTo(tx * Q * u, 0); g.lineTo(tx * Q * u, H); } for (var ty = 0; ty <= D.h; ty++) { g.moveTo(0, ty * Q * u); g.lineTo(W, ty * Q * u); } g.stroke();
    drawAll(g, u, undefined, true);
    if (S.layer === 1) { g.strokeStyle = '#e2b52e'; g.lineWidth = 2; g.beginPath(); g.moveTo(W / 2 - 10, H / 2); g.lineTo(W / 2 + 10, H / 2); g.moveTo(W / 2, H / 2 - 10); g.lineTo(W / 2, H / 2 + 10); g.stroke(); }
    var p = D.P[S.sel]; if (p) { g.save(); g.translate((p.x + p.w / 2) * u, (p.y + p.h / 2) * u); g.rotate(p.r * Math.PI / 12); g.strokeStyle = '#ffe27a'; g.lineWidth = 2; g.setLineDash([6, 4]); g.strokeRect(-p.w * u / 2 - 3, -p.h * u / 2 - 3, p.w * u + 6, p.h * u + 6); g.setLineDash([]);
      var hs = 26, hx = p.w * u / 2 + 3, hy = p.h * u / 2 + 3; g.fillStyle = '#e2b52e'; g.strokeStyle = '#1b1c1f'; g.lineWidth = 2; g.fillRect(hx - hs / 2, hy - hs / 2, hs, hs); g.strokeRect(hx - hs / 2, hy - hs / 2, hs, hs);
      g.fillStyle = '#1b1c1f'; g.beginPath(); g.moveTo(hx + hs * 0.3, hy + hs * 0.3); g.lineTo(hx - hs * 0.15, hy + hs * 0.3); g.lineTo(hx + hs * 0.3, hy - hs * 0.15); g.fill(); g.restore(); }
    S.multi.forEach(function (mi) { var mp = D.P[mi]; if (!mp) return; g.save(); g.translate((mp.x + mp.w / 2) * u, (mp.y + mp.h / 2) * u); g.rotate(mp.r * Math.PI / 12); g.strokeStyle = '#7fd6f0'; g.lineWidth = 2; g.setLineDash([5, 3]); g.strokeRect(-mp.w * u / 2 - 2, -mp.h * u / 2 - 2, mp.w * u + 4, mp.h * u + 4); g.restore(); });
    if (S.drag && S.drag.k === 'box') { var bx0 = Math.min(S.drag.a.x, S.drag.b.x) * u, by0 = Math.min(S.drag.a.y, S.drag.b.y) * u, bw0 = Math.abs(S.drag.a.x - S.drag.b.x) * u, bh0 = Math.abs(S.drag.a.y - S.drag.b.y) * u; g.fillStyle = 'rgba(127,214,240,0.15)'; g.fillRect(bx0, by0, bw0, bh0); g.strokeStyle = '#7fd6f0'; g.lineWidth = 2; g.setLineDash([6, 4]); g.strokeRect(bx0, by0, bw0, bh0); g.setLineDash([]); }
    g.setTransform(1, 0, 0, 1, 0, 0); if (ui.qb) ui.qb.style.display = D.P[S.sel] || S.multi.length > 1 ? '' : 'none';
  }
  function drawPreview(t) { if (!pv) return; var u = Math.max(1, Math.floor(Math.min(118 / (D.w * Q), 118 / (D.h * Q)))); if (pv.width !== D.w * Q * u || pv.height !== D.h * Q * u) { pv.width = D.w * Q * u; pv.height = D.h * Q * u; } pg.fillStyle = '#9e9b93'; pg.fillRect(0, 0, pv.width, pv.height); drawAll(pg, u, t * 0.6, false); }
  function loop(ts) { if (el && el.style.display !== 'none') drawPreview((ts || 0) / 1000); raf = requestAnimationFrame(loop); }

  // ---- tocar y arrastrar ----
  function U() { return S.z; }
  function scr(e) { var r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
  function pt(e) { var s2 = scr(e); return { x: (s2.x - S.ox) / S.z, y: (s2.y - S.oy) / S.z }; }
  function local(p, q) { var cx = p.x + p.w / 2, cy = p.y + p.h / 2, a = -p.r * Math.PI / 12, dx = q.x - cx, dy = q.y - cy; return { x: dx * Math.cos(a) - dy * Math.sin(a), y: dx * Math.sin(a) + dy * Math.cos(a) }; }
  function hit(q) { var u = U(); for (var i = D.P.length - 1; i >= 0; i--) { var p = D.P[i]; if (p.l !== S.layer) continue; var l = local(p, q), pad = 8 / u; if (Math.abs(l.x) <= p.w / 2 + pad && Math.abs(l.y) <= p.h / 2 + pad) return i; } return -1; }
  function onHandle(q) { var p = D.P[S.sel]; if (!p) return false; var u = U(), l = local(p, q), hs = (13 + 12) / u; return Math.abs(l.x - (p.w / 2 + 3 / u)) < hs && Math.abs(l.y - (p.h / 2 + 3 / u)) < hs; }
  function snapV(v) { return Math.round(v / S.snap) * S.snap; }
  function snap() { S.undo.push(JSON.stringify(D.P)); if (S.undo.length > 60) S.undo.shift(); S.redo = []; }
  function down(e) { e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch (er) {} S.ptrs[e.pointerId] = scr(e); var ids = Object.keys(S.ptrs);
    if (ids.length === 2) { if (S.drag && S.drag.k !== 'pan' && S.drag.k !== 'pinch') { var dd = S.drag; S.drag = null; if (dd.k === 'move') { dd.p.x = dd.x0; dd.p.y = dd.y0; } else if (dd.k === 'size') { dd.p.w = dd.w0; dd.p.h = dd.h0; } S.undo.pop(); }
      var a = S.ptrs[ids[0]], b = S.ptrs[ids[1]]; S.drag = { k: 'pinch', d0: Math.hypot(a.x - b.x, a.y - b.y) || 1, z0: S.z, cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2, ox0: S.ox, oy0: S.oy }; draw(); return; }
    var q = pt(e);
    if (onHandle(q)) { snap(); var p0 = D.P[S.sel]; S.drag = { k: 'size', p: p0, w0: p0.w, h0: p0.h, q0: q }; return; }
    var i = hit(q), was = S.sel;
    if (i >= 0 && S.multi.length > 1 && S.multi.indexOf(i) >= 0) { snap(); S.drag = { k: 'mmove', q0: q, P0: S.multi.map(function (mi) { return [mi, D.P[mi].x, D.P[mi].y]; }) }; S.tab = 'editar'; draw(); return; } /* arrastrar el grupo elegido */
    if (S.multi.length) { S.multi = []; was = -2; }
    S.sel = i; if (i >= 0) { snap(); var p = D.P[i]; S.drag = { k: 'move', p: p, x0: p.x, y0: p.y, q0: q }; S.tab = 'editar'; } else { var s0 = scr(e); S.drag = { k: 'pan', sx: s0.x, sy: s0.y, ox0: S.ox, oy0: S.oy, q0: q };
      /* mantener apretado sin moverse: cuadro de selección para elegir varias piezas */ var dref = S.drag; clearTimeout(S.lpT); S.lpT = setTimeout(function () { if (S.drag === dref && dref.k === 'pan' && Math.abs(S.ox - dref.ox0) < 1 && Math.abs(S.oy - dref.oy0) < 1) { S.drag = { k: 'box', a: dref.q0, b: dref.q0 }; if (navigator.vibrate) try { navigator.vibrate(20); } catch (er2) {} toast('Arrastra para marcar las piezas que quieres mover juntas.'); draw(); } }, 420); }
    if (was !== i) refresh(); else draw(); }
  function move(e) { if (S.ptrs[e.pointerId]) S.ptrs[e.pointerId] = scr(e); if (!S.drag) return; e.preventDefault(); var d = S.drag;
    if (d.k === 'pan') { var s1 = scr(e); if (!d.moved && Math.hypot(s1.x - d.sx, s1.y - d.sy) < 8) return; d.moved = true; S.ox = d.ox0 + s1.x - d.sx; S.oy = d.oy0 + s1.y - d.sy; draw(); return; }
    if (d.k === 'box') { d.b = pt(e); draw(); return; }
    if (d.k === 'mmove') { var qm = pt(e), dx0 = snapV(qm.x - d.q0.x), dy0 = snapV(qm.y - d.q0.y); d.P0.forEach(function (o) { var mp = D.P[o[0]]; if (mp) { mp.x = cl(o[1] + dx0, -FAR, FAR); mp.y = cl(o[2] + dy0, -FAR, FAR); } }); draw(); return; }
    if (d.k === 'pinch') { var ids = Object.keys(S.ptrs); if (ids.length < 2) return; var a = S.ptrs[ids[0]], b = S.ptrs[ids[1]], k = (Math.hypot(a.x - b.x, a.y - b.y) || 1) / d.d0, nz = Math.max(1.5, Math.min(60, d.z0 * k)), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      S.z = nz; S.ox = mx - (d.cx - d.ox0) * nz / d.z0; S.oy = my - (d.cy - d.oy0) * nz / d.z0; draw(); return; }
    var q = pt(e), p = d.p;
    if (d.k === 'move') { p.x = cl(snapV(d.x0 + q.x - d.q0.x), -FAR, FAR); p.y = cl(snapV(d.y0 + q.y - d.q0.y), -FAR, FAR); /* sin límite práctico: hasta 30 casillas para cualquier lado */ }
    else { var a = -p.r * Math.PI / 12, dx = q.x - d.q0.x, dy = q.y - d.q0.y, lx = dx * Math.cos(a) - dy * Math.sin(a), ly = dx * Math.sin(a) + dy * Math.cos(a), cx = p.x + p.w / 2, cy = p.y + p.h / 2;
      p.w = cl(snapV(d.w0 + lx * 2) || S.snap, S.snap, FAR); p.h = cl(snapV(d.h0 + ly * 2) || S.snap, S.snap, FAR); p.x = cx - p.w / 2; p.y = cy - p.h / 2; }
    draw(); }
  function up(e) { if (e) delete S.ptrs[e.pointerId]; clearTimeout(S.lpT); if (S.drag) { var d = S.drag; if (d.k === 'pinch') { if (Object.keys(S.ptrs).length === 0) S.drag = null; return; } S.drag = null; if (d.k === 'pan') { if (!d.moved) refresh(); return; }
      if (d.k === 'box') { var x0 = Math.min(d.a.x, d.b.x), x1 = Math.max(d.a.x, d.b.x), y0 = Math.min(d.a.y, d.b.y), y1 = Math.max(d.a.y, d.b.y); S.multi = []; D.P.forEach(function (mp, mi) { if (mp.l !== S.layer) return; var cx = mp.x + mp.w / 2, cy = mp.y + mp.h / 2; if (cx >= x0 && cx <= x1 && cy >= y0 && cy <= y1) S.multi.push(mi); });
        if (S.multi.length === 1) { S.sel = S.multi[0]; S.multi = []; } else S.sel = -1; S.tab = 'editar'; toast(S.multi.length > 1 ? S.multi.length + ' piezas elegidas: arrastra una para mover todas juntas.' : S.sel >= 0 ? 'Una pieza elegida.' : 'No quedó ninguna pieza dentro del cuadro.'); refresh(); return; }
      if (d.k === 'mmove') { if (!d.P0.some(function (o) { var mp = D.P[o[0]]; return mp && (mp.x !== o[1] || mp.y !== o[2]); })) S.undo.pop(); refresh(); return; } if (d.k === 'move' && d.p.x === d.x0 && d.p.y === d.y0) S.undo.pop(); refresh(); } }

  // ---- panel ----
  function css() {
    if (document.getElementById('exdCss2')) return; var s = document.createElement('style'); s.id = 'exdCss2';
    s.textContent = '#exd{position:fixed;inset:0;z-index:80;display:flex;flex-direction:column;background:#10140e;color:#e6ead8;font:14px/1.4 system-ui,sans-serif;padding:calc(6px + env(safe-area-inset-top)) calc(6px + env(safe-area-inset-right)) calc(6px + env(safe-area-inset-bottom)) calc(6px + env(safe-area-inset-left));gap:6px}'
      + '#exd .top{display:flex;gap:6px;align-items:center;flex-wrap:wrap}#exd .top b{font-size:15px;letter-spacing:.05em;margin-right:auto}'
      + '#exd .body{flex:1;display:flex;gap:8px;min-height:0}#exd .cw{flex:1;min-height:0;min-width:0;background:#2a2e26;border:1px solid #39412d;border-radius:8px;overflow:hidden}'
      + '#exd canvas.ed{display:block;touch-action:none;position:absolute;inset:0}#exd .side{width:min(360px,46%);display:flex;flex-direction:column;gap:6px;min-height:0}'
      + '#exd .tabs{display:flex;gap:4px}#exd .tabs button{flex:1}#exd .pane{flex:1;overflow:auto;display:flex;flex-direction:column;gap:8px;padding-right:2px;min-height:0}'
      + '#exd .row{display:flex;flex-wrap:wrap;gap:5px}#exd button{min-height:42px;padding:0 10px;border-radius:6px;border:1px solid #4f5a3a;background:#1d2318;color:#e6ead8;font:600 12px system-ui,sans-serif;letter-spacing:.03em}'
      + '#exd button.on{background:#e2b52e;color:#1b1c1f;border-color:#e2b52e}#exd button:disabled{opacity:.4}'
      + '#exd .lib{display:grid;grid-template-columns:repeat(auto-fill,minmax(78px,1fr));gap:6px}#exd .lib button{height:auto;padding:4px 2px 6px;display:flex;flex-direction:column;align-items:center;gap:3px;font-size:11px;line-height:1.15}#exd .lib canvas{width:52px;height:52px;border-radius:4px}'
      + '#exd .mats{display:grid;grid-template-columns:repeat(auto-fill,minmax(42px,1fr));gap:5px}#exd .mats button{min-height:38px;padding:0;border:2px solid #1b1c1f}#exd .mats button.on{outline:3px solid #e2b52e;outline-offset:1px}'
      + '#exd .lab{font-size:12px;opacity:.85}#exd input,#exd textarea{width:100%;font-size:16px;border-radius:6px;border:1px solid #4f5a3a;background:#0a0c08;color:#e6ead8;padding:8px}#exd textarea{height:80px;font-family:monospace;font-size:12px}'
      + '#exd .cw{position:relative}#exd .ov{position:absolute;display:flex;gap:6px;flex-wrap:wrap}#exd .ov button{min-height:46px;min-width:46px;font-size:15px;background:rgba(16,20,14,0.88)}#exd .zb{right:8px;bottom:8px}#exd .qb{left:8px;top:8px;right:8px}'
      + '#exd .pv{display:flex;gap:8px;align-items:center}#exd .pv canvas{border-radius:6px;flex:none}'
      + '@media (orientation:portrait){#exd .body{flex-direction:column}#exd .side{width:100%;flex:0 0 48%}#exd .pv canvas{max-width:72px;max-height:72px}}';
    document.head.appendChild(s);
  }
  function btn(t, f, cls) { var b = document.createElement('button'); b.textContent = t; if (cls) b.className = cls; b.addEventListener('click', function (e) { e.stopPropagation(); f(b); }); return b; }
  function div(cls, t) { var d = document.createElement('div'); if (cls) d.className = cls; if (t) d.textContent = t; return d; }
  function toast(t) { ui.msg.textContent = t; clearTimeout(ui.mt); ui.mt = setTimeout(function () { ui.msg.textContent = ''; }, 4500); }
  function add(t) { if (D.P.length >= MAXP) { toast('Llegaste al máximo de ' + MAXP + ' piezas.'); return; } snap(); var k = PI[t], p = { t: t, l: S.layer, m: S.mat, w: k[2], h: k[3], r: 0 }; p.x = Math.round((D.w * Q - p.w) / 2); p.y = Math.round((D.h * Q - p.h) / 2); D.P.push(p); S.sel = D.P.length - 1; S.tab = 'editar'; refresh(); toast(k[1] + ' puesta al medio: arrástrala a su lugar.'); }
  function edit(f) { var p = D.P[S.sel]; if (!p) return; snap(); f(p); refresh(); }
  // el grupo elegido con el cuadro: girar alrededor de su centro, mover, duplicar, borrar, material
  function grp() { return S.multi.map(function (mi) { return D.P[mi]; }).filter(Boolean); }
  function gRot(k) { var G = grp(); if (!G.length) return; snap(); var cx = 0, cy = 0; G.forEach(function (p) { cx += p.x + p.w / 2; cy += p.y + p.h / 2; }); cx /= G.length; cy /= G.length; var a = k * Math.PI / 12, ca = Math.cos(a), sa = Math.sin(a);
    G.forEach(function (p) { var px = p.x + p.w / 2 - cx, py = p.y + p.h / 2 - cy, nx = px * ca - py * sa, ny = px * sa + py * ca; p.x = cl(cx + nx - p.w / 2, -FAR, FAR); p.y = cl(cy + ny - p.h / 2, -FAR, FAR); p.r = ((p.r + k) % 24 + 24) % 24; }); refresh(); }
  function gMove(dx, dy) { var G = grp(); if (!G.length) return; snap(); G.forEach(function (p) { p.x = cl(p.x + dx, -FAR, FAR); p.y = cl(p.y + dy, -FAR, FAR); }); refresh(); }
  function gDup() { var G = grp(); if (!G.length) return; if (D.P.length + G.length > MAXP) { toast('No caben: el máximo es ' + MAXP + ' piezas.'); return; } snap(); var n0 = D.P.length; G.forEach(function (p) { var c2 = JSON.parse(JSON.stringify(p)); c2.x += 2; c2.y += 2; D.P.push(c2); }); S.multi = G.map(function (p, j) { return n0 + j; }); refresh(); }
  function gDel() { if (!S.multi.length) return; snap(); var del = S.multi.slice().sort(function (a, b) { return b - a; }); del.forEach(function (mi) { D.P.splice(mi, 1); }); S.multi = []; S.sel = -1; refresh(); }
  function mats(f, cur) { var m = div('mats'); MAT.forEach(function (M, i) { var b = btn('', function () { f(i); }, i === cur ? 'on' : ''); b.style.background = 'linear-gradient(135deg,' + M[3] + ',' + M[2] + ' 55%,' + M[1] + ')'; b.title = M[0]; b.setAttribute('aria-label', M[0]); m.appendChild(b); }); return m; }
  function render() {
    var P = ui.pane; P.innerHTML = '';
    ui.tabs.querySelectorAll('button').forEach(function (b) { b.classList.toggle('on', b.dataset.k === S.tab); });
    var lr = div('row'); lr.appendChild(btn('CAPA BASE', function () { S.layer = 0; S.sel = -1; S.multi = []; refresh(); }, S.layer === 0 ? 'on' : '')); lr.appendChild(btn('CAPA QUE GIRA', function () { S.layer = 1; S.sel = -1; S.multi = []; refresh(); }, S.layer === 1 ? 'on' : ''));
    lr.appendChild(btn(S.showOther ? 'OCULTAR LA OTRA' : 'VER LA OTRA', function () { S.showOther = !S.showOther; refresh(); })); P.appendChild(lr);
    if (S.tab === 'piezas') {
      P.appendChild(div('lab', 'Toca una pieza para ponerla al medio' + (S.layer ? ' de la capa que gira (da vueltas sobre la cruz amarilla).' : '.') + ' Después arrástrala, y agrándala con el cuadrito amarillo de la esquina.'));
      var lib = div('lib'); PCS.forEach(function (k) { var b = btn('', function () { add(k[0]); }); var ic = document.createElement('canvas'); ic.width = ic.height = 104; var c = ic.getContext('2d'); c.fillStyle = '#2a3020'; c.fillRect(0, 0, 104, 104); var sc = 72 / Math.max(k[2], k[3]); c.save(); c.translate(52, 52); piece(c, { t: k[0], m: S.mat, w: k[2], h: k[3], r: 0 }, sc); c.restore(); b.appendChild(ic); b.appendChild(div('', k[1])); lib.appendChild(b); }); P.appendChild(lib);
      P.appendChild(div('lab', 'Material de las piezas nuevas: ' + MAT[S.mat][0])); P.appendChild(mats(function (i) { S.mat = i; refresh(); }, S.mat));
    } else if (S.tab === 'editar') {
      var p = D.P[S.sel];
      if (S.multi.length > 1) { P.appendChild(div('lab', S.multi.length + ' piezas elegidas. Arrastra cualquiera de ellas para mover todas juntas, o usa estos botones.'));
        var g1 = div('row'); g1.appendChild(btn('⟲ 15°', function () { gRot(-1); })); g1.appendChild(btn('⟳ 15°', function () { gRot(1); })); g1.appendChild(btn('GIRAR 90°', function () { gRot(6); })); P.appendChild(g1);
        var g2 = div('row'); [['↑', 0, -1], ['↓', 0, 1], ['←', -1, 0], ['→', 1, 0]].forEach(function (z) { g2.appendChild(btn(z[0], function () { gMove(z[1], z[2]); })); }); P.appendChild(g2);
        var g3 = div('row'); g3.appendChild(btn('DUPLICAR', gDup)); g3.appendChild(btn('BORRAR', gDel)); g3.appendChild(btn('SOLTAR LA SELECCIÓN', function () { S.multi = []; refresh(); })); P.appendChild(g3);
        P.appendChild(div('lab', 'Material para todas')); P.appendChild(mats(function (i) { snap(); grp().forEach(function (q) { q.m = i; }); S.mat = i; refresh(); }, -1)); }
      else if (!p) { P.appendChild(div('lab', 'Toca una pieza del dibujo para elegirla, o ve a PIEZAS para poner una. Mantén apretado un lugar vacío y arrastra para elegir varias piezas a la vez.')); }
      else {
        P.appendChild(div('lab', PI[p.t][1] + ' · ' + MAT[p.m][0] + ' · ' + (p.w / Q).toFixed(2).replace('.', ',') + ' x ' + (p.h / Q).toFixed(2).replace('.', ',') + ' casillas · giro ' + (p.r * 15) + '°'));
        var r1 = div('row'); r1.appendChild(btn('⟲ 15°', function () { edit(function (q) { q.r = (q.r + 23) % 24; }); })); r1.appendChild(btn('⟳ 15°', function () { edit(function (q) { q.r = (q.r + 1) % 24; }); })); r1.appendChild(btn('GIRAR 90°', function () { edit(function (q) { q.r = (q.r + 6) % 24; }); })); P.appendChild(r1);
        var r2 = div('row'); [['ANCHO −', -1, 0], ['ANCHO +', 1, 0], ['ALTO −', 0, -1], ['ALTO +', 0, 1]].forEach(function (z) { r2.appendChild(btn(z[0], function () { edit(function (q) { var cx = q.x + q.w / 2, cy = q.y + q.h / 2; q.w = Math.max(S.snap, q.w + z[1] * S.snap); q.h = Math.max(S.snap, q.h + z[2] * S.snap); q.x = cx - q.w / 2; q.y = cy - q.h / 2; }); })); }); P.appendChild(r2);
        var r3 = div('row'); [['↑', 0, -1], ['↓', 0, 1], ['←', -1, 0], ['→', 1, 0]].forEach(function (z) { r3.appendChild(btn(z[0], function () { edit(function (q) { q.x = cl(q.x + z[1], -FAR, FAR); q.y = cl(q.y + z[2], -FAR, FAR); }); })); }); P.appendChild(r3);
        var r4 = div('row'); r4.appendChild(btn('DUPLICAR', function () { if (D.P.length >= MAXP) return; snap(); var c = JSON.parse(JSON.stringify(p)); c.x += 2; c.y += 2; D.P.push(c); S.sel = D.P.length - 1; refresh(); }));
        r4.appendChild(btn('COPIA EN ESPEJO', function () { if (D.P.length >= MAXP) return; snap(); var c = JSON.parse(JSON.stringify(p)); c.x = D.w * Q - p.x - p.w; c.r = (24 - p.r) % 24; D.P.push(c); S.sel = D.P.length - 1; refresh(); }));
        r4.appendChild(btn('ADELANTE', function () { snap(); D.P.splice(S.sel, 1); D.P.push(p); S.sel = D.P.length - 1; refresh(); })); r4.appendChild(btn('ATRÁS', function () { snap(); D.P.splice(S.sel, 1); D.P.unshift(p); S.sel = 0; refresh(); }));
        r4.appendChild(btn(p.l ? 'PASAR A LA BASE' : 'PASAR A LA QUE GIRA', function () { edit(function (q) { q.l = q.l ? 0 : 1; }); S.layer = p.l; refresh(); })); r4.appendChild(btn('BORRAR', function () { snap(); D.P.splice(S.sel, 1); S.sel = -1; S.multi = []; refresh(); })); P.appendChild(r4);
        P.appendChild(div('lab', 'Material')); P.appendChild(mats(function (i) { edit(function (q) { q.m = i; }); S.mat = i; }, p.m));
      }
    } else {
      P.appendChild(div('lab', 'Tamaño: ' + D.w + ' x ' + D.h + ' casillas'));
      var sr = div('row'); [[1, 1], [2, 2], [3, 3], [4, 4], [2, 1], [3, 2], [4, 2]].forEach(function (s) { sr.appendChild(btn(s[0] + 'x' + s[1], function () { D.w = s[0]; D.h = s[1]; fit(); refresh(); }, D.w === s[0] && D.h === s[1] ? 'on' : '')); }); P.appendChild(sr);
      var szr = div('row'), szi = document.createElement('input'); szi.placeholder = 'Ancho x alto, por ejemplo 4x3'; szi.value = D.w + 'x' + D.h; szi.style.flex = '1 1 140px'; szi.inputMode = 'text'; /* tamaño escrito a mano: de 1 a 8 casillas por lado */
      var apS = function () { var m = /^\s*(\d+)\s*[x×*,\s]\s*(\d+)\s*$/i.exec(szi.value || ''); if (!m) { toast('Escribe el tamaño como ancho x alto, por ejemplo 4x3.'); return; } var nw = +m[1], nh = +m[2]; if (nw < 1 || nh < 1 || nw > MAXT || nh > MAXT) { toast('Cada lado va de 1 a ' + MAXT + ' casillas.'); return; } D.w = nw; D.h = nh; fit(); refresh(); toast('Tamaño: ' + nw + ' x ' + nh + ' casillas.'); };
      szi.addEventListener('keydown', function (e) { if (e.key === 'Enter') apS(); }); szr.appendChild(szi); szr.appendChild(btn('USAR ESTE TAMAÑO', apS)); P.appendChild(szr); P.appendChild(div('lab', 'Escribe el tamaño que quieras: de 1 a ' + MAXT + ' casillas por lado (por ejemplo 4x3 o 6x2).'));
      var SN = [4, 2, 1, 0.5, 0.25], si = Math.max(0, SN.indexOf(S.snap)), per = Q / S.snap; P.appendChild(div('lab', 'Cuadrícula: 1/' + per + ' de casilla (' + per + ' pasos por casilla). Las piezas se mueven y cambian de tamaño de a un paso.'));
      var sn = div('row'); sn.appendChild(btn('CUADRÍCULA MÁS GRUESA', function () { S.snap = SN[Math.max(0, si - 1)]; refresh(); })); sn.appendChild(btn('1/' + per, function () {}, 'on')); sn.appendChild(btn('CUADRÍCULA MÁS FINA', function () { S.snap = SN[Math.min(SN.length - 1, si + 1)]; refresh(); })); P.appendChild(sn);
      var ur = div('row'); ur.appendChild(btn(D.u ? 'UNIR BORDES: SÍ' : 'UNIR BORDES: NO', function () { snap(); D.u = !D.u; refresh(); }, D.u ? 'on' : '')); P.appendChild(ur); P.appendChild(div('lab', 'Une los cuadrados, placas, cuñas y esquinas que se tocan: quedan como una sola forma con un solo contorno.'));
      var nm = document.createElement('input'); nm.placeholder = 'Nombre del diseño'; nm.maxLength = 30; nm.value = D.name || ''; nm.addEventListener('input', function () { D.name = nm.value; autosave(); }); P.appendChild(nm);
      var ta = document.createElement('textarea'); ta.placeholder = 'Aquí aparece el código, o pega uno para abrirlo.';
      var cr = div('row'); cr.appendChild(btn('COPIAR CÓDIGO', function () { var code = encode(D); ta.value = code; var ok = function () { toast('Código copiado (' + code.length + ' letras): pégalo en el chat.'); };
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(code).then(ok, function () { ta.select(); toast('Selecciona el código de abajo y cópialo.'); }); else { ta.select(); try { document.execCommand('copy'); ok(); } catch (er) { toast('Selecciona el código de abajo y cópialo.'); } } }, 'on'));
      cr.appendChild(btn('PEGAR CÓDIGO', function () { var d = decode(ta.value); if (!d) { toast('Pega un código EXP1 en el cuadro y toca PEGAR CÓDIGO.'); ta.focus(); return; } snap(); D = d; S.sel = -1; S.multi = []; fit(); refresh(); toast('Diseño cargado.'); }));
      cr.appendChild(btn('EMPEZAR DE NUEVO', function () { snap(); D.P = []; S.sel = -1; S.multi = []; refresh(); })); P.appendChild(cr); P.appendChild(ta);
      P.appendChild(div('lab', 'GUARDADOS EN ESTE TELÉFONO')); var sl = div('row'), a = slots();
      for (var i = 0; i < SLOTS; i++) (function (i) { var d = a[i] ? decode(a[i]) : null;
        var ob = btn(d ? (i + 1) + '. ' + (d.name || 'Sin nombre') : (i + 1) + '. VACÍO', function () { if (d) { snap(); D = decode(a[i]); S.sel = -1; S.multi = []; fit(); refresh(); toast('Abriste el diseño ' + (i + 1) + '.'); } }); ob.disabled = !d; sl.appendChild(ob);
        sl.appendChild(btn('GUARDAR AQUÍ', function () { var b = slots(); while (b.length < i) b.push(''); b[i] = encode(D); toast(saveSlots(b) ? 'Guardado en el espacio ' + (i + 1) + '.' : 'No se pudo guardar en este teléfono.'); render(); })); })(i);
      P.appendChild(sl);
    }
  }
  function autosave() { try { localStorage.setItem(CUR, encode(D)); } catch (e) {} }
  function refresh() { ui.undo.disabled = !S.undo.length; ui.redo.disabled = !S.redo.length; render(); draw(); autosave(); }
  function build() {
    css(); el = div(''); el.id = 'exd';
    var top = div('top'); top.appendChild(document.createElement('b')).textContent = 'TALLER · EDITOR DE PIEZAS';
    ui.undo = btn('DESHACER', function () { if (!S.undo.length) return; S.redo.push(JSON.stringify(D.P)); D.P = JSON.parse(S.undo.pop()); S.sel = -1; S.multi = []; refresh(); });
    ui.redo = btn('REHACER', function () { if (!S.redo.length) return; S.undo.push(JSON.stringify(D.P)); D.P = JSON.parse(S.redo.pop()); S.sel = -1; S.multi = []; refresh(); });
    top.appendChild(ui.undo); top.appendChild(ui.redo); top.appendChild(btn('PANEL', function (b) { S.side = !S.side; ui.side.style.display = S.side ? '' : 'none'; b.classList.toggle('on', !S.side); setTimeout(resize, 0); })); top.appendChild(btn('CERRAR', function () { close(); })); el.appendChild(top);
    var body = div('body'); ui.wrap = div('cw'); cv = document.createElement('canvas'); cv.className = 'ed'; g = cv.getContext('2d'); ui.wrap.appendChild(cv); body.appendChild(ui.wrap);
    cv.addEventListener('pointerdown', down); cv.addEventListener('pointermove', move); cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('contextmenu', function (e) { e.preventDefault(); }); cv.addEventListener('wheel', function (e) { e.preventDefault(); var s0 = scr(e); zoomBy(e.deltaY < 0 ? 1.15 : 1 / 1.15, s0.x, s0.y); }, { passive: false });
    // botones encima del dibujo: cámara (siempre) y la pieza elegida (cuando hay una)
    var zb = div('ov zb'); zb.appendChild(btn('−', function () { zoomBy(1 / 1.3); })); zb.appendChild(btn('+', function () { zoomBy(1.3); })); zb.appendChild(btn('ENCUADRAR', function () { fit(); })); ui.wrap.appendChild(zb);
    ui.qb = div('ov qb'); ui.qb.appendChild(btn('⟲', function () { if (S.multi.length > 1) return gRot(-1); edit(function (q) { q.r = (q.r + 23) % 24; }); })); ui.qb.appendChild(btn('⟳', function () { if (S.multi.length > 1) return gRot(1); edit(function (q) { q.r = (q.r + 1) % 24; }); })); ui.qb.appendChild(btn('90°', function () { if (S.multi.length > 1) return gRot(6); edit(function (q) { q.r = (q.r + 6) % 24; }); }));
    ui.qb.appendChild(btn('DUPLICAR', function () { if (S.multi.length > 1) return gDup(); var p = D.P[S.sel]; if (!p || D.P.length >= MAXP) return; snap(); var c2 = JSON.parse(JSON.stringify(p)); c2.x += 2; c2.y += 2; D.P.push(c2); S.sel = D.P.length - 1; refresh(); })); ui.qb.appendChild(btn('BORRAR', function () { if (S.multi.length > 1) return gDel(); if (S.sel < 0) return; snap(); D.P.splice(S.sel, 1); S.sel = -1; S.multi = []; refresh(); })); ui.wrap.appendChild(ui.qb);
    var side = div('side'); ui.side = side; ui.tabs = div('tabs'); [['piezas', 'PIEZAS'], ['editar', 'EDITAR'], ['diseno', 'DISEÑO']].forEach(function (t) { var b = btn(t[1], function () { S.tab = t[0]; render(); }); b.dataset.k = t[0]; ui.tabs.appendChild(b); }); side.appendChild(ui.tabs);
    var pvr = div('pv'); pv = document.createElement('canvas'); pg = pv.getContext('2d'); pvr.appendChild(pv); pvr.appendChild(div('lab', 'Así se ve en el juego. La capa que gira da vueltas para que veas cómo queda.')); side.appendChild(pvr);
    ui.pane = div('pane'); side.appendChild(ui.pane); ui.msg = div('lab'); side.appendChild(ui.msg);
    body.appendChild(side); el.appendChild(body); document.body.appendChild(el);
  }
  function onRs() { if (el && el.style.display !== 'none') resize(); }
  function open() { if (!el) { if (!D) { var keep = null; try { keep = decode(localStorage.getItem(CUR) || ''); } catch (e) {} D = keep || fresh(2, 2); } build(); root.addEventListener('resize', onRs); } el.style.display = ''; setTimeout(function () { resize(); refresh(); }, 0); if (!raf) raf = requestAnimationFrame(loop); }
  function close() { if (el) el.style.display = 'none'; cancelAnimationFrame(raf); raf = 0; if (root.ExorDesignerOnClose) root.ExorDesignerOnClose(); }
  root.ExorDesigner = { _s: function () { return S; }, _d: function () { return D; }, open: open, close: close, encode: function (d) { d = d || D; return d ? encode(d) : ''; }, decode: decode, piece: piece, MAT: MAT, PCS: PCS, Q: Q,
    _load: function (code) { var d = decode(code); if (d) { D = d; if (el) { fit(); refresh(); } } return !!d; },
    // dibujar un diseño fuera del editor (vista previa o pruebas): c = contexto 2d, u = píxeles por dieciseisavo de casilla, t = giro de la capa que gira
    drawDesign: function (c, d, u, t) { var keep = D; D = d; drawAll(c, u, t, false); D = keep; },
    drawLayer: function (c, d, u, L) { var keep = D; D = d; drawAll(c, u, undefined, false, L); D = keep; } };
})(typeof window !== 'undefined' ? window : globalThis);

;(function (r) { (r.__EXV = r.__EXV || {})['designer.js'] = '0.7.29.6'; /*EXV*/ })(typeof window !== 'undefined' ? window : globalThis);
