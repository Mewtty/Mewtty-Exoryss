// Árboles, arbustos, rocas y cristales dibujados con código (vista desde arriba).
// La luz viene de arriba a la izquierda; cada dibujo trae su propia sombra.
(function (root) {
  'use strict';
  var CELL = 128;

  function rng(seed) {
    var a = seed >>> 0;
    return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function hsl(h, s, l, a) { return 'hsla(' + h + ',' + s + '%,' + l + '%,' + (a === undefined ? 1 : a) + ')'; }

  function shadow() { /* las sombras ahora se dibujan en tiempo real */ }
  function softShadow(c, x, y, rx, ry, a) {
    c.save();
    c.translate(x, y);
    var g = c.createRadialGradient(0, 0, 0, 0, 0, rx);
    g.addColorStop(0, 'rgba(0,0,0,' + a + ')'); g.addColorStop(0.7, 'rgba(0,0,0,' + a * 0.7 + ')'); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.scale(1, ry / rx);
    c.fillStyle = g; c.beginPath(); c.arc(0, 0, rx, 0, 7); c.fill();
    c.restore();
  }
  function ball(c, x, y, r, h, s, l) {
    var g = c.createRadialGradient(x - r * 0.4, y - r * 0.45, r * 0.1, x, y, r);
    g.addColorStop(0, hsl(h, s, l + 14)); g.addColorStop(0.55, hsl(h, s, l)); g.addColorStop(1, hsl(h, s + 5, l - 12));
    c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
  }
  function speckle(c, R, cx, cy, rad, n, size, color) {
    c.fillStyle = color;
    for (var i = 0; i < n; i++) {
      var a = R() * 6.283, d = Math.sqrt(R()) * rad;
      c.beginPath(); c.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, size * (0.5 + R()), 0, 7); c.fill();
    }
  }
  function clipCircle(c, x, y, r) { c.beginPath(); c.arc(x, y, r, 0, 7); c.clip(); }

  // ---------- Árboles ----------
  function canopy(c, R, h, s, l, rad, lumps) {
    var cx = 62, cy = 60;
    shadow(c, cx + 12, cy + 12, rad * 1.05, rad * 0.95, 0.42);
    var pts = [];
    for (var i = 0; i < lumps; i++) {
      var a = i / lumps * 6.283 + R() * 0.5, d = rad * (0.45 + R() * 0.25);
      pts.push([cx + Math.cos(a) * d, cy + Math.sin(a) * d, rad * (0.42 + R() * 0.2)]);
    }
    pts.push([cx, cy, rad * 0.55]);
    // capa oscura de fondo
    pts.forEach(function (p) { c.fillStyle = hsl(h, s, l - 14); c.beginPath(); c.arc(p[0] + 2, p[1] + 3, p[2] * 1.04, 0, 7); c.fill(); });
    pts.sort(function (a, b) { return (b[0] + b[1]) - (a[0] + a[1]); });
    pts.forEach(function (p) { ball(c, p[0], p[1], p[2], h + (R() - 0.5) * 8, s, l + (R() - 0.5) * 6); });
    c.save(); clipCircle(c, cx, cy, rad);
    speckle(c, R, cx - rad * 0.2, cy - rad * 0.2, rad * 0.8, 90, 1.6, hsl(h, s, l + 20, 0.55));
    speckle(c, R, cx + rad * 0.2, cy + rad * 0.2, rad * 0.8, 70, 1.8, hsl(h, s, l - 18, 0.45));
    c.restore();
  }
  function pine(c, R, snow) {
    var cx = 62, cy = 60, rad = 46;
    shadow(c, cx + 13, cy + 13, rad, rad * 0.95, 0.45);
    var layers = 5;
    for (var L = 0; L < layers; L++) {
      var r = rad * (1 - L * 0.19), pts = 11 + (L % 2), rot = R() * 6.283;
      var light = 18 + L * 6;
      c.beginPath();
      for (var i = 0; i <= pts * 2; i++) {
        var a = rot + i / (pts * 2) * 6.283, rr = (i % 2 === 0 ? r : r * 0.62) * (0.9 + R() * 0.15);
        var x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr;
        i === 0 ? c.moveTo(x, y) : c.lineTo(x, y);
      }
      c.closePath();
      var g = c.createRadialGradient(cx - r * 0.35, cy - r * 0.35, 2, cx, cy, r);
      g.addColorStop(0, hsl(145, 38, light + 10)); g.addColorStop(1, hsl(150, 45, light - 6));
      c.fillStyle = g; c.fill();
      c.strokeStyle = hsl(150, 50, 10, 0.35); c.lineWidth = 1; c.stroke();
      if (snow) {
        c.save(); c.clip();
        c.fillStyle = 'rgba(240,246,255,0.92)';
        for (var k = 0; k < 9; k++) {
          var a2 = rot + 3.6 + (R() - 0.5) * 2.2, d2 = r * (0.3 + R() * 0.6);
          c.beginPath(); c.arc(cx + Math.cos(a2) * d2, cy + Math.sin(a2) * d2, r * (0.12 + R() * 0.16), 0, 7); c.fill();
        }
        c.restore();
      }
    }
    c.fillStyle = snow ? '#f2f6fb' : hsl(140, 30, 40); c.beginPath(); c.arc(cx, cy, 3, 0, 7); c.fill();
  }
  function palm(c, R) {
    var cx = 62, cy = 60, n = 8 + Math.floor(R() * 3);
    shadow(c, cx + 14, cy + 14, 46, 42, 0.38);
    for (var i = 0; i < n; i++) {
      var a = i / n * 6.283 + R() * 0.4, len = 40 + R() * 10, bend = (R() - 0.5) * 0.6;
      var ex = cx + Math.cos(a) * len, ey = cy + Math.sin(a) * len;
      var mx = cx + Math.cos(a + bend) * len * 0.55, my = cy + Math.sin(a + bend) * len * 0.55;
      var lit = 30 + 12 * Math.max(0, -Math.cos(a - 0.8));
      // hojitas
      for (var t = 0.15; t < 1; t += 0.07) {
        var px = (1 - t) * (1 - t) * cx + 2 * (1 - t) * t * mx + t * t * ex, py = (1 - t) * (1 - t) * cy + 2 * (1 - t) * t * my + t * t * ey;
        var w = 11 * Math.sin(t * 3.1) + 2;
        c.strokeStyle = hsl(110, 50, lit - 4 + t * 6); c.lineWidth = 2.2;
        c.beginPath(); c.moveTo(px, py); c.lineTo(px + Math.cos(a + 1.9) * w, py + Math.sin(a + 1.9) * w); c.stroke();
        c.beginPath(); c.moveTo(px, py); c.lineTo(px + Math.cos(a - 1.9) * w, py + Math.sin(a - 1.9) * w); c.stroke();
      }
      c.strokeStyle = hsl(80, 40, lit - 10); c.lineWidth = 2;
      c.beginPath(); c.moveTo(cx, cy); c.quadraticCurveTo(mx, my, ex, ey); c.stroke();
    }
    ball(c, cx, cy, 6, 30, 45, 28);
    speckle(c, R, cx, cy, 5, 4, 2, '#4a3418');
  }
  function acacia(c, R) {
    var cx = 62, cy = 60;
    shadow(c, cx + 14, cy + 12, 52, 40, 0.34);
    c.strokeStyle = '#5a3f26'; c.lineWidth = 3;
    for (var i = 0; i < 5; i++) { var a = R() * 6.283; c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(a) * 34, cy + Math.sin(a) * 28); c.stroke(); }
    for (var k = 0; k < 16; k++) {
      var a2 = R() * 6.283, d = Math.sqrt(R()) * 40;
      var x = cx + Math.cos(a2) * d * 1.15, y = cy + Math.sin(a2) * d * 0.85, r = 9 + R() * 8;
      c.fillStyle = hsl(75, 35, 22); c.beginPath(); c.ellipse(x + 2, y + 2, r * 1.2, r * 0.8, 0, 0, 7); c.fill();
      var g = c.createRadialGradient(x - r * 0.4, y - r * 0.4, 1, x, y, r * 1.2);
      g.addColorStop(0, hsl(70, 40, 48)); g.addColorStop(1, hsl(78, 42, 28));
      c.fillStyle = g; c.beginPath(); c.ellipse(x, y, r * 1.2, r * 0.8, 0, 0, 7); c.fill();
    }
    speckle(c, R, cx, cy, 44, 60, 1.3, 'rgba(210,220,140,0.5)');
  }
  function swampTree(c, R) {
    canopy(c, R, 82, 28, 26, 40, 7);
    c.strokeStyle = 'rgba(150,165,120,0.55)'; c.lineWidth = 1.2;
    for (var i = 0; i < 30; i++) {
      var x = 30 + R() * 64, y = 30 + R() * 60;
      c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 3, y + 6, x + 1, y + 12 + R() * 8); c.stroke();
    }
  }
  function deadTree(c, R) {
    var cx = 62, cy = 60;
    shadow(c, cx + 10, cy + 10, 30, 26, 0.3);
    function branch(x, y, a, len, w, d) {
      if (d > 4 || len < 4) return;
      var x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len;
      c.strokeStyle = d === 0 ? '#3a302a' : hsl(25, 12, 22 + d * 6); c.lineWidth = w; c.lineCap = 'round';
      c.beginPath(); c.moveTo(x, y); c.lineTo(x2, y2); c.stroke();
      branch(x2, y2, a + 0.5 + R() * 0.3, len * 0.68, w * 0.65, d + 1);
      branch(x2, y2, a - 0.5 - R() * 0.3, len * 0.68, w * 0.65, d + 1);
    }
    for (var i = 0; i < 4; i++) branch(cx, cy, i * 1.57 + R(), 16 + R() * 6, 5, 0);
    ball(c, cx, cy, 6, 25, 15, 26);
  }
  function cactus(c, R) {
    var cx = 62, cy = 62;
    shadow(c, cx + 9, cy + 9, 34, 30, 0.38);
    var arms = 2 + Math.floor(R() * 2);
    for (var i = 0; i < arms; i++) {
      var a = R() * 6.283, d = 22 + R() * 8;
      cactusBody(c, R, cx + Math.cos(a) * d, cy + Math.sin(a) * d, 10 + R() * 4);
    }
    cactusBody(c, R, cx, cy, 20);
  }
  function cactusBody(c, R, x, y, r) {
    ball(c, x, y, r, 110, 38, 34);
    c.strokeStyle = 'rgba(20,50,20,0.55)'; c.lineWidth = 1.4;
    for (var i = 0; i < 10; i++) { var a = i / 10 * 6.283; c.beginPath(); c.moveTo(x + Math.cos(a) * r * 0.2, y + Math.sin(a) * r * 0.2); c.lineTo(x + Math.cos(a) * r * 0.96, y + Math.sin(a) * r * 0.96); c.stroke(); }
    speckle(c, R, x, y, r * 0.9, 20, 0.7, 'rgba(250,240,200,0.9)');
    if (R() > 0.5) { c.fillStyle = '#e86aa0'; c.beginPath(); c.arc(x - r * 0.2, y - r * 0.2, 3, 0, 7); c.fill(); }
  }
  function ceiba(c, R) {
    canopy(c, R, 118, 48, 24, 50, 10);
    c.save(); clipCircle(c, 62, 60, 50);
    for (var i = 0; i < 6; i++) ball(c, 30 + R() * 60, 28 + R() * 60, 7 + R() * 6, 95 + R() * 20, 50, 34);
    c.restore();
  }

  // ---------- Arbustos y plantas ----------
  function bush(c, R, h, s, l, snow) {
    var cx = 64, cy = 62, rad = 34;
    shadow(c, cx + 8, cy + 8, rad, rad * 0.9, 0.36);
    for (var i = 0; i < 7; i++) {
      var a = R() * 6.283, d = R() * rad * 0.45;
      ball(c, cx + Math.cos(a) * d, cy + Math.sin(a) * d, rad * (0.35 + R() * 0.2), h + (R() - 0.5) * 10, s, l);
    }
    ball(c, cx - 3, cy - 3, rad * 0.45, h, s, l + 4);
    speckle(c, R, cx, cy, rad * 0.75, 50, 1.4, hsl(h, s, l + 18, 0.5));
    if (snow) {
      c.fillStyle = 'rgba(242,247,255,0.95)';
      for (var k = 0; k < 6; k++) { c.beginPath(); c.arc(cx - 10 + (R() - 0.5) * 30, cy - 10 + (R() - 0.5) * 26, 6 + R() * 6, 0, 7); c.fill(); }
    }
  }
  function dryBush(c, R) {
    var cx = 64, cy = 62;
    shadow(c, cx + 6, cy + 6, 28, 24, 0.28);
    c.lineCap = 'round';
    for (var i = 0; i < 26; i++) {
      var a = R() * 6.283, len = 14 + R() * 18;
      c.strokeStyle = hsl(30 + R() * 15, 30, 30 + R() * 20); c.lineWidth = 1.5;
      c.beginPath(); c.moveTo(cx, cy); c.quadraticCurveTo(cx + Math.cos(a + 0.4) * len * 0.6, cy + Math.sin(a + 0.4) * len * 0.6, cx + Math.cos(a) * len, cy + Math.sin(a) * len); c.stroke();
    }
  }
  function fern(c, R) {
    var cx = 64, cy = 62, n = 7;
    shadow(c, cx + 7, cy + 7, 30, 28, 0.3);
    for (var i = 0; i < n; i++) {
      var a = i / n * 6.283 + R(), len = 26 + R() * 8;
      for (var t = 0.1; t < 1; t += 0.1) {
        var px = cx + Math.cos(a) * len * t, py = cy + Math.sin(a) * len * t, w = 7 * (1 - t) + 1.5;
        c.strokeStyle = hsl(120, 45, 26 + t * 14); c.lineWidth = 1.6;
        c.beginPath(); c.moveTo(px, py); c.lineTo(px + Math.cos(a + 1.3) * w, py + Math.sin(a + 1.3) * w); c.stroke();
        c.beginPath(); c.moveTo(px, py); c.lineTo(px + Math.cos(a - 1.3) * w, py + Math.sin(a - 1.3) * w); c.stroke();
      }
    }
  }
  function flowers(c, R, v) {
    var cx = 64, cy = 64;
    var cols = [['#ffe36b', '#fff4b0'], ['#ff8fc2', '#ffd1e6'], ['#b89bff', '#e3d8ff']][v];
    speckle(c, R, cx, cy, 30, 40, 2, 'rgba(60,110,40,0.7)');
    for (var i = 0; i < 12; i++) {
      var a = R() * 6.283, d = Math.sqrt(R()) * 28, x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d;
      c.fillStyle = 'rgba(0,0,0,0.25)'; c.beginPath(); c.arc(x + 2, y + 2, 4, 0, 7); c.fill();
      for (var p = 0; p < 5; p++) { var pa = p / 5 * 6.283; c.fillStyle = p % 2 ? cols[0] : cols[1]; c.beginPath(); c.arc(x + Math.cos(pa) * 3, y + Math.sin(pa) * 3, 2.4, 0, 7); c.fill(); }
      c.fillStyle = '#c47a1a'; c.beginPath(); c.arc(x, y, 1.6, 0, 7); c.fill();
    }
  }
  function reeds(c, R) {
    var cx = 64, cy = 64;
    shadow(c, cx + 6, cy + 6, 26, 22, 0.25);
    c.lineCap = 'round';
    for (var i = 0; i < 22; i++) {
      var a = -1.9 + (R() - 0.5) * 2.4, len = 20 + R() * 20, x0 = cx + (R() - 0.5) * 18, y0 = cy + (R() - 0.5) * 14;
      var x1 = x0 + Math.cos(a) * len, y1 = y0 + Math.sin(a) * len;
      c.strokeStyle = hsl(80, 35, 30 + R() * 15); c.lineWidth = 1.6;
      c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
      if (R() > 0.6) { c.strokeStyle = '#5c3a1e'; c.lineWidth = 3.5; c.beginPath(); c.moveTo(x1 - Math.cos(a) * 6, y1 - Math.sin(a) * 6); c.lineTo(x1, y1); c.stroke(); }
    }
  }
  function lily(c, R) {
    var cx = 64, cy = 64;
    for (var i = 0; i < 3; i++) {
      var x = cx + (R() - 0.5) * 34, y = cy + (R() - 0.5) * 30, r = 10 + R() * 7, a = R() * 6.283;
      c.fillStyle = 'rgba(0,20,30,0.25)'; c.beginPath(); c.arc(x + 2, y + 2, r, 0, 7); c.fill();
      var g = c.createRadialGradient(x - 3, y - 3, 1, x, y, r); g.addColorStop(0, '#7fbf55'); g.addColorStop(1, '#3e7a2e');
      c.fillStyle = g; c.beginPath(); c.moveTo(x, y); c.arc(x, y, r, a + 0.35, a + 6.0); c.closePath(); c.fill();
    }
    if (R() > 0.4) { c.fillStyle = '#ffc6dd'; for (var p = 0; p < 6; p++) { var pa = p / 6 * 6.283; c.beginPath(); c.ellipse(cx + Math.cos(pa) * 4, cy + Math.sin(pa) * 4, 4, 2, pa, 0, 7); c.fill(); } c.fillStyle = '#ffe27a'; c.beginPath(); c.arc(cx, cy, 2, 0, 7); c.fill(); }
  }

  // ---------- Rocas, hielo y cristales ----------
  function rockShape(R, cx, cy, r, n) {
    var p = [];
    for (var i = 0; i < n; i++) { var a = i / n * 6.283 + (R() - 0.5) * 0.4; var d = r * (0.72 + R() * 0.3); p.push([cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.88]); }
    return p;
  }
  function poly(c, p) { c.beginPath(); p.forEach(function (q, i) { i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]); }); c.closePath(); }
  // roca con mineral, natural: vetas finas que cruzan la piedra siguiendo las caras, una mancha de color tenue alrededor
  // de la veta (puntitos, sin círculos) y granos pequeños del mineral con algún brillo
  function oreRock(c, R, cx, cy, r, k) {
    var ST = {
      hierro: { stain: [168, 74, 34], sa: 0.2, vo: 'rgba(24,20,20,0.7)', vi: 'rgba(52,44,44,0.95)', w: 1.9, grain: ['#2c2626', '#8a3e22'], glint: 'rgba(225,228,235,0.95)' },
      cobre: { stain: [52, 150, 120], sa: 0.16, vo: 'rgba(22,70,58,0.75)', vi: 'rgba(66,176,146,0.95)', w: 2.1, grain: ['#c0703c', '#d9884a'], glint: 'rgba(255,200,150,1)' },
      oro: { stain: [200, 170, 90], sa: 0.1, vo: 'rgba(120,112,98,0.6)', vi: 'rgba(236,230,214,0.95)', w: 4.2, grain: ['#e8b830', '#f6d76a'], glint: 'rgba(255,248,200,1)' }
    }[k];
    var veins = [], nv = k === 'oro' ? 2 : 3;
    for (var v = 0; v < nv; v++) { var a = R() * 3.14, ox = (R() - 0.5) * r * 0.9, oy = (R() - 0.5) * r * 0.8, pts = [], x = cx + ox - Math.cos(a) * r, y = cy + oy - Math.sin(a) * r; for (var t = 0; t <= 9; t++) { pts.push([x, y]); a += (R() - 0.5) * 0.5; x += Math.cos(a) * r * 0.24; y += Math.sin(a) * r * 0.24; } veins.push(pts); }
    // mancha tenue cerca de las vetas
    veins.forEach(function (pts) { for (var n = 0; n < 230; n++) { var q = pts[Math.floor(R() * pts.length)], d = Math.pow(R(), 1.4) * r * 0.42, an = R() * 6.28; c.fillStyle = 'rgba(' + ST.stain[0] + ',' + ST.stain[1] + ',' + ST.stain[2] + ',' + (ST.sa + R() * 0.16) + ')'; c.fillRect(q[0] + Math.cos(an) * d, q[1] + Math.sin(an) * d, 1.5 + R() * 2.5, 1.5 + R() * 2); } });
    function line(pts, col, w) { c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); pts.forEach(function (q, i) { i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]); }); c.stroke(); }
    veins.forEach(function (pts) { var sub = pts.slice(1 + Math.floor(R() * 2), pts.length - Math.floor(R() * 2)); line(sub, ST.vo, ST.w + 1.4); line(sub, ST.vi, ST.w); if (R() < 0.7) { var br = sub.slice(Math.floor(sub.length / 2)), ba = R() * 6.28, bp = [br[0]]; for (var bt = 1; bt < 4; bt++) bp.push([bp[bt - 1][0] + Math.cos(ba) * r * 0.16, bp[bt - 1][1] + Math.sin(ba) * r * 0.16]), ba += (R() - 0.5) * 0.8; line(bp, ST.vo, ST.w * 0.7 + 1); line(bp, ST.vi, ST.w * 0.7); } });
    // granos y brillos sobre las vetas
    veins.forEach(function (pts) { for (var g2 = 0; g2 < (k === 'oro' ? 7 : 6); g2++) { var q = pts[2 + Math.floor(R() * (pts.length - 4))], gx = q[0] + (R() - 0.5) * 5, gy = q[1] + (R() - 0.5) * 5, gs = (k === 'oro' ? 1.4 : 1.8) + R() * 2.2; c.fillStyle = ST.grain[R() < 0.6 ? 0 : 1]; c.beginPath(); for (var e = 0; e < 5; e++) { var ea = e / 5 * 6.28 + R() * 0.6, er = gs * (0.7 + R() * 0.5); e ? c.lineTo(gx + Math.cos(ea) * er, gy + Math.sin(ea) * er) : c.moveTo(gx + Math.cos(ea) * er, gy + Math.sin(ea) * er); } c.fill(); if (R() < 0.5) { c.fillStyle = ST.glint; c.fillRect(gx - gs * 0.4, gy - gs * 0.4, 1.4, 1.4); } } });
  }
  // oro: vetas finas de oro dentro de una roca oscura, con pepitas redondeadas que brillan
  function goldRock(c, R, cx, cy, r) {
    function nugget(x, y, s) {
      var pts = []; for (var e = 0; e < 7; e++) { var a = e / 7 * 6.28 + R() * 0.5, d = s * (0.7 + R() * 0.45); pts.push([x + Math.cos(a) * d, y + Math.sin(a) * d * 0.85]); }
      c.fillStyle = 'rgba(30,18,4,0.6)'; c.beginPath(); pts.forEach(function (p, i) { i ? c.lineTo(p[0] + 1.2, p[1] + 1.6) : c.moveTo(p[0] + 1.2, p[1] + 1.6); }); c.fill();
      var g = c.createRadialGradient(x - s * 0.35, y - s * 0.4, 0.5, x, y, s * 1.2); g.addColorStop(0, '#fff2b0'); g.addColorStop(0.3, '#f2c232'); g.addColorStop(0.75, '#b8820e'); g.addColorStop(1, '#6e4a06');
      c.fillStyle = g; c.beginPath(); pts.forEach(function (p, i) { i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]); }); c.fill();
      c.fillStyle = 'rgba(255,252,225,0.95)'; c.fillRect(x - s * 0.45, y - s * 0.5, Math.max(1.2, s * 0.35), Math.max(1, s * 0.22));
    }
    var nv = 2; for (var v = 0; v < nv; v++) {
      var a = R() * 3.14, x = cx + (v ? 0.25 : -0.25) * r - Math.cos(a) * r * 0.9, y = cy + (R() - 0.5) * r * 0.5 - Math.sin(a) * r * 0.9, pts = [];
      for (var t = 0; t < 9; t++) { pts.push([x, y]); a += (R() - 0.5) * 0.6; x += Math.cos(a) * r * 0.22; y += Math.sin(a) * r * 0.22; }
      c.lineCap = 'round'; c.lineJoin = 'round';
      c.strokeStyle = 'rgba(20,14,8,0.75)'; c.lineWidth = 3.2; c.beginPath(); pts.forEach(function (p, i) { i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]); }); c.stroke();
      c.strokeStyle = '#c8961c'; c.lineWidth = 1.6; c.beginPath(); pts.forEach(function (p, i) { i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]); }); c.stroke();
      c.strokeStyle = 'rgba(255,236,150,0.8)'; c.lineWidth = 0.7; c.beginPath(); pts.slice(1, 6).forEach(function (p, i) { i ? c.lineTo(p[0] - 0.6, p[1] - 0.6) : c.moveTo(p[0] - 0.6, p[1] - 0.6); }); c.stroke();
      for (var n = 0; n < 3; n++) { var q = pts[2 + Math.floor(R() * 5)]; nugget(q[0] + (R() - 0.5) * 4, q[1] + (R() - 0.5) * 4, 3.6 + R() * 3.4); }
    }
    for (var f = 0; f < 10; f++) { c.fillStyle = R() < 0.5 ? '#e2b02a' : '#ffe27a'; c.fillRect(cx + (R() - 0.5) * r * 1.2, cy + (R() - 0.5) * r * 1.1, 1.3, 1.3); }
  }
  // azufre: costra opaca amarillo pálido, como polvo, con cristalitos sin brillo
  function sulfurCrust(c, R, cx, cy, r) {
    // azufre: costras lisas de cristal amarillo pálido pegadas a la roca, con un brillo muy suave
    for (var pch = 0; pch < 3; pch++) {
      var pa0 = pch * 2.094 + R() * 0.5, px = cx + Math.cos(pa0) * r * 0.48, py = cy + Math.sin(pa0) * r * 0.42, pr = r * (0.15 + R() * 0.06), n = 12 + Math.floor(R() * 4), pts = [];
      for (var e = 0; e < n; e++) { var a = e / n * 6.28 + (R() - 0.5) * 0.3, d = pr * (0.55 + R() * 0.6); pts.push([px + Math.cos(a) * d * 1.15, py + Math.sin(a) * d]); }
      function path(dx, dy, sc) { c.beginPath(); pts.forEach(function (p, i) { var x = px + (p[0] - px) * sc + dx, y = py + (p[1] - py) * sc + dy; i ? c.lineTo(x, y) : c.moveTo(x, y); }); c.closePath(); }
      c.fillStyle = 'rgba(70,64,20,0.45)'; path(1.4, 2, 1); c.fill();
      var g = c.createLinearGradient(px - pr, py - pr, px + pr, py + pr); g.addColorStop(0, '#e6e4a4'); g.addColorStop(0.55, '#cfcc84'); g.addColorStop(1, '#a8a660');
      c.fillStyle = g; path(0, 0, 1); c.fill();
      // caras de los cristales: líneas suaves desde el centro, un poco más claras de un lado
      for (var f = 0; f < 0; f += 2) { c.fillStyle = 'rgba(255,252,200,0.16)'; c.beginPath(); c.moveTo(px, py); c.lineTo(pts[f][0], pts[f][1]); c.lineTo(pts[(f + 1) % pts.length][0], pts[(f + 1) % pts.length][1]); c.closePath(); c.fill(); }
      c.strokeStyle = 'rgba(120,110,30,0.5)'; c.lineWidth = 1; path(0, 0, 1); c.stroke();
      // brillo muy leve en el borde de arriba a la izquierda
      c.strokeStyle = 'rgba(255,255,225,0.35)'; c.lineWidth = 1; c.beginPath(); var a0 = Math.floor(n * 0.45), a1 = Math.floor(n * 0.75); for (var k = a0; k <= a1; k++) { var p = pts[k % n]; k === a0 ? c.moveTo(p[0], p[1]) : c.lineTo(p[0], p[1]); } c.stroke();
    }
  }
  function rock(c, R, base, opt) {
    opt = opt || {};
    var cx = 60, cy = 60, r = 44;
    var p = rockShape(R, cx, cy, r, 9 + Math.floor(R() * 3));
    poly(c, p);
    var g = c.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
    g.addColorStop(0, hsl(base[0], base[1], base[2] + 16)); g.addColorStop(0.5, hsl(base[0], base[1], base[2])); g.addColorStop(1, hsl(base[0], base[1], base[2] - 16));
    c.fillStyle = g; c.fill();
    // caras
    var top = [cx - r * 0.15 + (R() - 0.5) * 8, cy - r * 0.15 + (R() - 0.5) * 8];
    for (var i = 0; i < p.length; i++) {
      var a = p[i], b = p[(i + 1) % p.length];
      var nx = (a[1] + b[1]) / 2 - cy, ny = -((a[0] + b[0]) / 2 - cx);
      var lit = (-(a[0] + b[0]) / 2 + cx - (a[1] + b[1]) / 2 + cy) / (r * 2);
      c.beginPath(); c.moveTo(top[0], top[1]); c.lineTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.closePath();
      c.fillStyle = lit > 0 ? 'rgba(255,255,255,' + (lit * 0.28) + ')' : 'rgba(0,0,0,' + (-lit * 0.35) + ')';
      c.fill();
      c.strokeStyle = 'rgba(0,0,0,0.07)'; c.lineWidth = 1; c.stroke();
      void nx; void ny;
    }
    c.save(); poly(c, p); c.clip();
    speckle(c, R, cx, cy, r, 80, 1, 'rgba(255,255,255,0.12)');
    speckle(c, R, cx, cy, r, 80, 1, 'rgba(0,0,0,0.15)');
    if (opt.strata) {
      for (var s = -r; s < r; s += 6 + R() * 5) { c.strokeStyle = 'rgba(' + (R() > 0.5 ? '255,200,150,0.25' : '60,20,10,0.25') + ')'; c.lineWidth = 2 + R() * 2; c.beginPath(); c.moveTo(cx - r, cy + s); c.quadraticCurveTo(cx, cy + s + (R() - 0.5) * 10, cx + r, cy + s + (R() - 0.5) * 6); c.stroke(); }
    }
    if (opt.coal) {
      // vetas negras brillantes de carbón
      for (var cm = 0; cm < 10; cm++) { var ca = R() * 6.28, cd = R() * r * 0.7, ccx = cx + Math.cos(ca) * cd, ccy = cy + Math.sin(ca) * cd, cr = 3 + R() * 7; c.fillStyle = 'rgba(14,14,16,0.92)'; c.beginPath(); c.ellipse(ccx, ccy, cr * 1.3, cr * 0.7, R() * 3, 0, 7); c.fill(); c.fillStyle = 'rgba(190,200,220,0.35)'; c.fillRect(ccx - cr * 0.4, ccy - cr * 0.3, 2, 1.5); }
    }
    if (opt.copper) oreRock(c, R, cx, cy, r, 'cobre');
    if (opt.gold) goldRock(c, R, cx, cy, r);
    if (opt.sulfur) sulfurCrust(c, R, cx, cy, r);
    if (opt.iron) oreRock(c, R, cx, cy, r, 'hierro');
    if (opt.moss) speckle(c, R, cx - 10, cy - 10, r * 0.6, 40, 2.4, 'rgba(90,130,60,0.55)');
    if (opt.snow) {
      c.fillStyle = 'rgba(244,248,255,0.96)';
      for (var k = 0; k < 7; k++) { c.beginPath(); c.arc(cx - r * 0.35 + (R() - 0.5) * r * 0.7, cy - r * 0.35 + (R() - 0.5) * r * 0.6, r * (0.18 + R() * 0.15), 0, 7); c.fill(); }
    }
    if (opt.lava) {
      c.shadowColor = '#ff7a1a'; c.shadowBlur = 8; c.strokeStyle = '#ffb347'; c.lineWidth = 2.2;
      c.beginPath(); var x = cx - r * 0.5, y = cy + (R() - 0.5) * 20; c.moveTo(x, y);
      for (var t = 0; t < 6; t++) { x += r * 0.18; y += (R() - 0.5) * 16; c.lineTo(x, y); } c.stroke(); c.shadowBlur = 0;
    }
    c.restore();
    poly(c, p); c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = 1.5; c.stroke();
  }
  function ice(c, R) {
    var cx = 60, cy = 60, r = 42, p = rockShape(R, cx, cy, r, 7);
    poly(c, p);
    var g = c.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
    g.addColorStop(0, 'rgba(235,250,255,0.98)'); g.addColorStop(0.5, 'rgba(170,215,240,0.95)'); g.addColorStop(1, 'rgba(110,160,205,0.95)');
    c.fillStyle = g; c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.8)'; c.lineWidth = 1.2;
    for (var i = 0; i < p.length; i += 2) { c.beginPath(); c.moveTo(cx - 6, cy - 6); c.lineTo(p[i][0], p[i][1]); c.stroke(); }
    poly(c, p); c.strokeStyle = 'rgba(60,110,160,0.6)'; c.stroke();
  }
  function crystals(c, R, n, scale) {
    var cx = 64, cy = 64;
    shadow(c, cx + 8, cy + 8, 30 * scale + 10, 26 * scale + 8, 0.35);
    var hue = R() > 0.5 ? 185 : 265;
    var list = [];
    for (var i = 0; i < n; i++) list.push([R() * 6.283, (22 + R() * 22) * scale, (5 + R() * 4) * scale]);
    list.sort(function (a, b) { return Math.sin(a[0]) - Math.sin(b[0]); });
    c.shadowColor = hsl(hue, 90, 65); c.shadowBlur = 14;
    list.forEach(function (s) {
      var a = s[0], len = s[1], w = s[2];
      var ex = cx + Math.cos(a) * len, ey = cy + Math.sin(a) * len;
      var px = Math.cos(a + 1.57) * w, py = Math.sin(a + 1.57) * w;
      c.beginPath(); c.moveTo(cx + px, cy + py); c.lineTo(ex + px * 0.7, ey + py * 0.7); c.lineTo(ex + Math.cos(a) * w * 1.4, ey + Math.sin(a) * w * 1.4); c.lineTo(ex, ey); c.lineTo(cx, cy); c.closePath();
      c.fillStyle = hsl(hue, 70, 72); c.fill();
      c.beginPath(); c.moveTo(cx - px, cy - py); c.lineTo(ex - px * 0.7, ey - py * 0.7); c.lineTo(ex + Math.cos(a) * w * 1.4, ey + Math.sin(a) * w * 1.4); c.lineTo(ex, ey); c.lineTo(cx, cy); c.closePath();
      c.fillStyle = hsl(hue, 65, 45); c.fill();
    });
    c.shadowBlur = 0;
    ball(c, cx, cy, 6 * scale + 2, hue, 60, 60);
  }
  function vent(c, R) {
    var cx = 62, cy = 62;
    rock(c, R, [15, 8, 16]);
    var g = c.createRadialGradient(cx, cy, 2, cx, cy, 20);
    g.addColorStop(0, '#fff2a8'); g.addColorStop(0.35, '#ff8a1e'); g.addColorStop(1, 'rgba(120,20,0,0)');
    c.fillStyle = g; c.beginPath(); c.arc(cx, cy, 20, 0, 7); c.fill();
    for (var i = 0; i < 6; i++) { c.fillStyle = 'rgba(120,115,110,' + (0.25 - i * 0.03) + ')'; c.beginPath(); c.arc(cx - 6 - i * 5, cy - 8 - i * 5, 7 + i * 2, 0, 7); c.fill(); }
  }

  // ---------- Dron explorador ----------
  function mixHex(a, b, t) {
    var pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16), out = '#';
    for (var k = 16; k >= 0; k -= 8) { var v = Math.round(((pa >> k) & 255) * (1 - t) + ((pb >> k) & 255) * t); out += (v < 16 ? '0' : '') + v.toString(16); }
    return out;
  }
  function drone(c, color) {
    var cx = 64, cy = 64;
    c.lineCap = 'round';
    c.strokeStyle = '#2b3340'; c.lineWidth = 7;
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (d) { c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + d[0] * 34, cy + d[1] * 34); c.stroke(); });
    c.strokeStyle = '#59657a'; c.lineWidth = 3;
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (d) { c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + d[0] * 34, cy + d[1] * 34); c.stroke(); });
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (d) { ball(c, cx + d[0] * 34, cy + d[1] * 34, 6, 215, 15, 30); });
    c.beginPath();
    for (var i = 0; i < 6; i++) { var a = i / 6 * 6.283 + 0.52; c.lineTo(cx + Math.cos(a) * 20, cy + Math.sin(a) * 20); }
    c.closePath();
    // casco pintado con el color de la facción, con brillo metálico
    var g = c.createLinearGradient(cx - 20, cy - 20, cx + 20, cy + 20); g.addColorStop(0, mixHex('#ffffff', color, 0.45)); g.addColorStop(0.55, mixHex('#a9b4c4', color, 0.6)); g.addColorStop(1, mixHex('#3a4352', color, 0.45));
    c.fillStyle = g; c.fill(); c.strokeStyle = '#1d232c'; c.lineWidth = 2; c.stroke();
    c.fillStyle = color; c.shadowColor = color; c.shadowBlur = 10;
    c.beginPath(); c.arc(cx, cy - 6, 6, 0, 7); c.fill(); c.shadowBlur = 0;
    c.fillStyle = color; c.fillRect(cx - 10, cy + 6, 20, 3);
  }
  // dron militar por nivel (V0.7.22): casco angular blindado, brazos con cubierta, cámara de sensores (sin armas), patines y franja de la facción.
  // El material cambia con el nivel: 1 cobre, 2 hierro, 3 placas de metal, 4 titanio. Los rotores van aparte, en las puntas de los brazos (±34).
  var DRONE_MAT = { 1: ['#e39a62', '#b65428', '#6a2e14'], 2: ['#a8a29a', '#77726c', '#3e3b38'], 3: ['#d6dce3', '#9aa3ae', '#4c545e'], 4: ['#eef4fc', '#b9c6d8', '#5e6c82'] };
  function droneMil(c, color, lv, pal) {
    var M = pal || DRONE_MAT[lv] || DRONE_MAT[1], cx = 64, cy = 64; color = color || '#8dff9e';
    // cada nivel es más largo y un poco más ancho
    var ry = 20 + 5 * (lv - 1), rx = 17 + 1.8 * (lv - 1);
    // brazos con cubierta de placas y motor en la punta
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (d) { c.save(); c.translate(cx, cy); c.rotate(Math.atan2(d[1], d[0])); c.fillStyle = '#16181c'; c.fillRect(8, -6, 34, 12); c.fillStyle = M[2]; c.fillRect(10, -4, 30, 8); c.fillStyle = M[1]; c.fillRect(10, -4, 30, 3); if (lv >= 3) { c.fillStyle = color; c.fillRect(30, -4, 3, 8); }
      c.fillStyle = '#16181c'; c.fillRect(39, -8, 10, 16); c.fillStyle = '#3a3f45'; c.fillRect(41, -6, 6, 12); c.restore(); });
    // patines de aterrizaje, tan largos como el casco
    var sk = ry - 2, sx = rx + 4; c.fillStyle = '#16181c'; c.fillRect(cx - sx - 4, cy - sk, 5, sk * 2); c.fillRect(cx + sx - 1, cy - sk, 5, sk * 2); c.fillStyle = '#4a4f56'; c.fillRect(cx - sx - 3, cy - sk + 1, 3, sk * 2 - 2); c.fillRect(cx + sx, cy - sk + 1, 3, sk * 2 - 2);
    // casco angular alargado con placas
    function hull(a, b) { c.beginPath(); var pts = [[-0.45, -1], [0.45, -1], [1, -0.45], [1, 0.6], [0.6, 1], [-0.6, 1], [-1, 0.6], [-1, -0.45]]; pts.forEach(function (p, i) { var x = cx + p[0] * a, y = cy + p[1] * b; i ? c.lineTo(x, y) : c.moveTo(x, y); }); c.closePath(); }
    hull(rx + 2.5, ry + 2.5); c.fillStyle = '#16181c'; c.fill(); hull(rx, ry); var g = c.createLinearGradient(cx - rx, cy - ry, cx + rx, cy + ry); g.addColorStop(0, M[0]); g.addColorStop(0.55, M[1]); g.addColorStop(1, M[2]); c.fillStyle = g; c.fill();
    // juntas de las placas (más placas cuanto más largo)
    c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = 1.5; c.beginPath(); var rows = 1 + lv; for (var r = 1; r <= rows; r++) { var yy = cy - ry * 0.45 + (ry * 1.35) * r / (rows + 1); c.moveTo(cx - rx * 0.85, yy); c.lineTo(cx + rx * 0.85, yy); } c.moveTo(cx, cy - ry * 0.3); c.lineTo(cx, cy + ry * 0.9); c.stroke();
    c.fillStyle = 'rgba(0,0,0,0.45)'; for (var r2 = 0; r2 < rows + 1; r2++) { var y2 = cy - ry * 0.35 + (ry * 1.2) * r2 / rows; c.beginPath(); c.arc(cx - rx * 0.7, y2, 1.5, 0, 7); c.fill(); c.beginPath(); c.arc(cx + rx * 0.7, y2, 1.5, 0, 7); c.fill(); }
    if (lv >= 3) { c.fillStyle = 'rgba(255,255,255,0.22)'; c.fillRect(cx - rx * 0.8, cy + ry * 0.05, rx * 0.7, ry * 0.25); c.fillRect(cx + rx * 0.1, cy + ry * 0.05, rx * 0.7, ry * 0.25); }
    // detalles con el color de la facción: franja de cola, rayas a los costados (desde el nivel 2) y luz del sensor
    c.fillStyle = color; c.fillRect(cx - rx * 0.8, cy + ry * 0.72, rx * 1.6, 3);
    if (lv >= 2) { c.fillRect(cx - rx + 1, cy - ry * 0.2, 2.5, ry * 0.7); c.fillRect(cx + rx - 3.5, cy - ry * 0.2, 2.5, ry * 0.7); }
    // nivel en barras amarillas
    for (var i = 0; i < lv; i++) { c.fillStyle = '#16181c'; c.fillRect(cx - lv * 2.5 + i * 5, cy + ry * 0.35, 4, 7); c.fillStyle = '#e2b52e'; c.fillRect(cx - lv * 2.5 + i * 5 + 0.5, cy + ry * 0.35 + 0.5, 3, 6); }
    // cámara de sensores al frente (no es un arma): domo oscuro con lente
    var sy = cy - ry * 0.62; c.fillStyle = '#16181c'; c.beginPath(); c.arc(cx, sy, 7, 0, 7); c.fill(); c.fillStyle = '#2a3a4e'; c.beginPath(); c.arc(cx, sy, 5.5, 0, 7); c.fill(); c.fillStyle = color; c.shadowColor = color; c.shadowBlur = 8; c.beginPath(); c.arc(cx, sy - 1, 2.2, 0, 7); c.fill(); c.shadowBlur = 0;
    // antena atrás y luces de posición
    c.strokeStyle = '#16181c'; c.lineWidth = 2; c.beginPath(); c.moveTo(cx + rx * 0.45, cy + ry * 0.85); c.lineTo(cx + rx * 0.8, cy + ry + 6); c.stroke(); c.fillStyle = '#ff5a4a'; c.beginPath(); c.arc(cx - rx - 1, cy - ry * 0.3, 2, 0, 7); c.fill(); c.fillStyle = '#5aff7a'; c.beginPath(); c.arc(cx + rx + 1, cy - ry * 0.3, 2, 0, 7); c.fill();
  }
  function rotor(c) {
    var cx = 64, cy = 64;
    var g = c.createRadialGradient(cx, cy, 4, cx, cy, 60);
    g.addColorStop(0, 'rgba(220,230,240,0.10)'); g.addColorStop(0.8, 'rgba(220,230,240,0.22)'); g.addColorStop(1, 'rgba(220,230,240,0)');
    c.fillStyle = g; c.beginPath(); c.arc(cx, cy, 60, 0, 7); c.fill();
    c.strokeStyle = 'rgba(30,35,45,0.75)'; c.lineWidth = 7; c.lineCap = 'round';
    c.beginPath(); c.moveTo(cx - 56, cy - 6); c.lineTo(cx + 56, cy + 6); c.stroke();
  }

  // ---------- Árboles nuevos (celda grande de 256) ----------
  var SUN = (function () { var x = -0.55, y = -0.65, z = 0.75, l = Math.hypot(x, y, z); return [x / l, y / l, z / l]; })();
  function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  // Copa hecha de muchas hojas pequeñas, iluminadas como una cúpula.
  function leafCanopy(c, R, o) {
    var cx = o.cx, cy = o.cy, rad = o.rad, n = o.clumps, ls = o.leaf;
    var cl = [];
    for (var i = 0; i < n; i++) {
      var a = i / n * 6.283 + R() * 0.6, d = rad * (0.32 + R() * 0.3);
      cl.push({ x: cx + Math.cos(a) * d, y: cy + Math.sin(a) * d, r: rad * (0.36 + R() * 0.16), z: R() * 0.3 });
    }
    for (i = 0; i < (o.inner || 3); i++) {
      var a2 = R() * 6.283, d2 = rad * R() * 0.25;
      cl.push({ x: cx + Math.cos(a2) * d2, y: cy + Math.sin(a2) * d2, r: rad * (0.38 + R() * 0.12), z: 0.45 + R() * 0.3 });
    }
    // fondo oscuro para tapar huecos (da profundidad)
    cl.forEach(function (q) { c.fillStyle = hsl(o.h, o.s, o.l * 0.42); c.beginPath(); c.arc(q.x, q.y, q.r * 0.98, 0, 7); c.fill(); });
    var leaves = [];
    cl.forEach(function (q) {
      var m = Math.round(q.r * q.r / (ls * ls) * (o.dens || 1.6));
      for (var k = 0; k < m; k++) {
        var aa = R() * 6.283, dd = Math.sqrt(R()) * q.r * 0.97, px = q.x + Math.cos(aa) * dd, py = q.y + Math.sin(aa) * dd;
        var lx = (px - q.x) / q.r, ly = (py - q.y) / q.r, lz = Math.sqrt(Math.max(0, 1 - lx * lx - ly * ly));
        var gx = (px - cx) / rad, gy = (py - cy) / rad, gz = Math.sqrt(Math.max(0, 1 - Math.min(1, gx * gx + gy * gy)));
        var nx = lx * 0.65 + gx * 0.5, ny = ly * 0.65 + gy * 0.5, nz = lz * 0.65 + gz * 0.6, nl = Math.hypot(nx, ny, nz) || 1;
        var lit = (nx * SUN[0] + ny * SUN[1] + nz * SUN[2]) / nl;
        leaves.push({ x: px, y: py, z: q.z + lz * 0.35 + gz * 0.3, lit: lit, rot: R() * 3.14, sz: ls * (0.7 + R() * 0.6), hv: (R() - 0.5) * (o.hv || 10), lv: (R() - 0.5) * 8 });
      }
    });
    leaves.sort(function (a, b) { return a.z - b.z; });
    leaves.forEach(function (f) {
      var L = o.l * (0.45 + 0.85 * clamp01(f.lit * 0.85 + 0.25) * (0.7 + f.z * 0.45)) + f.lv;
      c.fillStyle = hsl(o.h + f.hv + (1 - f.lit) * 6, o.s, Math.min(L, 82));
      c.beginPath(); c.ellipse(f.x, f.y, f.sz, f.sz * 0.62, f.rot, 0, 7); c.fill();
    });
    // brillos sueltos del lado del sol
    for (i = 0; i < rad * 0.9; i++) {
      var a3 = R() * 6.283, d3 = Math.sqrt(R()) * rad * 0.8, x3 = cx - rad * 0.18 + Math.cos(a3) * d3, y3 = cy - rad * 0.2 + Math.sin(a3) * d3;
      c.fillStyle = hsl(o.h - 8, o.s - 5, Math.min(o.l * 1.75, 80), 0.55);
      c.beginPath(); c.ellipse(x3, y3, ls * 0.55, ls * 0.35, R() * 3, 0, 7); c.fill();
    }
    return cl;
  }
  function broadleaf(c, R, v, o) {
    var S = 256;
    leafCanopy(c, R, { cx: S / 2, cy: S / 2, rad: o.rad, clumps: o.clumps, leaf: o.leaf, h: o.h + (v - 1) * 6, s: o.s, l: o.l, hv: o.hv, inner: o.inner });
    if (o.flowers) {
      for (var i = 0; i < 40; i++) {
        var a = R() * 6.283, d = Math.sqrt(R()) * o.rad * 0.85;
        c.fillStyle = o.flowers[i % o.flowers.length];
        c.beginPath(); c.arc(S / 2 + Math.cos(a) * d - 6, S / 2 + Math.sin(a) * d - 6, 2.2 + R() * 1.6, 0, 7); c.fill();
      }
    }
  }
  function conifer(c, R, v, snow) {
    var cx = 128, cy = 128, rad = 98 + v * 4;
    c.lineCap = 'round';
    var tiers = 6;
    for (var L = 0; L < tiers; L++) {
      var r = rad * (1 - L * 0.15), nb = 24 - L * 2, rot = R() * 6.283, tl = L / (tiers - 1), curl = (R() - 0.5) * 0.5;
      // sombra interior del piso (suave)
      var g = c.createRadialGradient(cx, cy, r * 0.2, cx, cy, r * 0.9);
      g.addColorStop(0, hsl(150, 30, 8 + tl * 8, 0.9)); g.addColorStop(1, hsl(150, 30, 8 + tl * 8, 0));
      c.fillStyle = g; c.beginPath(); c.arc(cx, cy, r * 0.9, 0, 7); c.fill();
      for (var b = 0; b < nb; b++) {
        var a = rot + b / nb * 6.283 + (R() - 0.5) * 0.3, len = r * (0.8 + R() * 0.2);
        var dx = Math.cos(a), dy = Math.sin(a), lit = -(dx * SUN[0] + dy * SUN[1]);
        var base = 20 + tl * 18 + lit * 8;
        var steps = Math.max(8, Math.round(len / 4.5));
        for (var k = 0; k < steps; k++) {
          var t = (k + 0.5) / steps, ca = a + curl * t * t, px = cx + Math.cos(ca) * len * (0.1 + t * 0.9), py = cy + Math.sin(ca) * len * (0.1 + t * 0.9);
          var nl = (1 - t * 0.6) * (12 + tl * 2) * (0.7 + R() * 0.6);
          if (R() < 0.25) continue;
          for (var sd = -1; sd <= 1; sd += 2) for (var w = 0; w < 2; w++) {
            var na = ca + sd * (0.55 + w * 0.5 + R() * 0.35), ex = px + Math.cos(na) * nl * (1 - w * 0.25), ey = py + Math.sin(na) * nl * (1 - w * 0.25);
            var lit2 = -(Math.cos(na) * SUN[0] + Math.sin(na) * SUN[1]);
            c.strokeStyle = hsl(148 + (R() - 0.5) * 14 - tl * 12, 32 + tl * 12, Math.max(9, base + lit2 * 7 + (R() - 0.5) * 7));
            c.lineWidth = 1.1 + (1 - t) * 0.8;
            c.beginPath(); c.moveTo(px, py); c.lineTo(ex, ey); c.stroke();
          }
        }
        if (snow) {
          for (var q = 0; q < 5; q++) {
            if (R() > 0.4 + lit * 0.4) continue;
            var tt = 0.25 + R() * 0.7, sx = cx + dx * len * tt + (R() - 0.5) * 5, sy = cy + dy * len * tt + (R() - 0.5) * 5;
            c.fillStyle = 'hsla(212,30%,' + (84 + lit * 9) + '%,' + (0.75 + R() * 0.25) + ')';
            c.beginPath(); c.ellipse(sx, sy, 2.5 + R() * 3, 1.6 + R() * 1.8, a, 0, 7); c.fill();
          }
        }
      }
    }
    for (var i = 0; i < 30; i++) {
      var aa = R() * 6.283, ll = 3 + R() * 9;
      c.strokeStyle = hsl(135, 42, 34 + R() * 14); c.lineWidth = 1.8;
      c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(aa) * ll, cy + Math.sin(aa) * ll); c.stroke();
    }
    if (snow) { c.fillStyle = 'rgba(245,249,255,0.9)'; c.beginPath(); c.arc(cx - 2, cy - 2, 4, 0, 7); c.fill(); }
  }
  function palm2(c, R, v) {
    var cx = 128, cy = 128, n = 9 + v, fr = [];
    for (var i = 0; i < n; i++) fr.push({ a: i / n * 6.283 + R() * 0.4, len: 92 + R() * 18, z: R(), bend: (R() - 0.5) * 0.5 });
    fr.sort(function (a, b) { return a.z - b.z; });
    c.lineCap = 'round';
    fr.forEach(function (f) {
      var lit = -(Math.cos(f.a) * SUN[0] + Math.sin(f.a) * SUN[1]), base = 26 + f.z * 12 + lit * 6;
      var pts = [];
      for (var k = 0; k <= 16; k++) {
        var t = k / 16, ang = f.a + f.bend * t * t;
        pts.push([cx + Math.cos(ang) * f.len * t, cy + Math.sin(ang) * f.len * t, ang]);
      }
      for (k = 2; k <= 16; k++) {
        var p = pts[k], t2 = k / 16, ll = 30 * Math.sin(Math.PI * Math.min(1, t2 * 1.05)) * (0.8 + R() * 0.3);
        for (var sd = -1; sd <= 1; sd += 2) {
          var na = p[2] + sd * 1.05 + 0.25, ex = p[0] + Math.cos(na) * ll, ey = p[1] + Math.sin(na) * ll;
          c.strokeStyle = hsl(85 + (R() - 0.5) * 10, 45, base + sd * 3 + (R() - 0.5) * 4);
          c.lineWidth = 3.2 - t2 * 1.4;
          c.beginPath(); c.moveTo(p[0], p[1]); c.quadraticCurveTo(p[0] + Math.cos(na - 0.3) * ll * 0.6, p[1] + Math.sin(na - 0.3) * ll * 0.6, ex, ey); c.stroke();
        }
      }
      c.strokeStyle = hsl(60, 35, base + 12); c.lineWidth = 2.6;
      c.beginPath(); pts.forEach(function (p, i2) { i2 ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]); }); c.stroke();
    });
    for (i = 0; i < 6; i++) { var a = R() * 6.283; ball(c, cx + Math.cos(a) * 7, cy + Math.sin(a) * 7, 5, 30, 45, 26); }
  }
  function acacia2(c, R, v) {
    var cx = 128, cy = 128;
    c.lineCap = 'round';
    function br(x, y, a, len, w, d) {
      var ex = x + Math.cos(a) * len, ey = y + Math.sin(a) * len;
      c.strokeStyle = hsl(28, 30, 18 + d * 4); c.lineWidth = w;
      c.beginPath(); c.moveTo(x, y); c.lineTo(ex, ey); c.stroke();
      if (d < 3) { br(ex, ey, a - 0.5 - R() * 0.3, len * 0.7, w * 0.65, d + 1); br(ex, ey, a + 0.5 + R() * 0.3, len * 0.7, w * 0.65, d + 1); }
    }
    for (var i = 0; i < 5; i++) br(cx, cy, i / 5 * 6.283 + R(), 28, 6, 0);
    var lobes = 7 + v;
    for (i = 0; i < lobes; i++) {
      var a = i / lobes * 6.283 + R() * 0.5, d = 38 + R() * 30, lx = cx + Math.cos(a) * d, ly = cy + Math.sin(a) * d, lr = 30 + R() * 14;
      var m = Math.round(lr * lr * 0.5);
      for (var k = 0; k < m; k++) {
        var aa = R() * 6.283, dd = Math.sqrt(R()) * lr, px = lx + Math.cos(aa) * dd * 1.15, py = ly + Math.sin(aa) * dd * 0.9;
        var edge = dd / lr, lit = -((px - cx) * SUN[0] + (py - cy) * SUN[1]) / 110;
        if (R() < 0.08 * edge) continue;
        c.fillStyle = hsl(78 + (R() - 0.5) * 12, 34, 22 + (1 - edge) * 12 + lit * 10 + (R() - 0.5) * 6);
        c.beginPath(); c.arc(px, py, 1.6 + R() * 1.4, 0, 7); c.fill();
      }
    }
  }
  function willow(c, R, v) {
    var cx = 128, cy = 128, rad = 92;
    c.lineCap = 'round';
    // lianas colgando hacia afuera
    for (var i = 0; i < 160; i++) {
      var a = R() * 6.283, r0 = rad * (0.45 + R() * 0.4), r1 = r0 + 14 + R() * 22;
      c.strokeStyle = hsl(85 + R() * 20, 25, 18 + R() * 12, 0.8); c.lineWidth = 1.6;
      c.beginPath(); c.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
      c.quadraticCurveTo(cx + Math.cos(a + 0.15) * (r0 + r1) / 2, cy + Math.sin(a + 0.15) * (r0 + r1) / 2, cx + Math.cos(a + 0.05) * r1, cy + Math.sin(a + 0.05) * r1); c.stroke();
    }
    leafCanopy(c, R, { cx: cx, cy: cy, rad: rad * 0.8, clumps: 8, leaf: 4.5, h: 82 + v * 4, s: 26, l: 30, hv: 14 });
  }
  function deadTree2(c, R, v) {
    var cx = 128, cy = 128;
    c.lineCap = 'round';
    function br(x, y, a, len, w, d) {
      var ex = x + Math.cos(a) * len, ey = y + Math.sin(a) * len;
      var lit = -(Math.cos(a) * SUN[0] + Math.sin(a) * SUN[1]);
      c.strokeStyle = hsl(25, 12, 16 + d * 5 + lit * 6); c.lineWidth = w;
      c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + Math.cos(a + 0.2) * len * 0.5, y + Math.sin(a + 0.2) * len * 0.5, ex, ey); c.stroke();
      if (d < 4 && w > 0.8) {
        var k = 2 + (R() > 0.6 ? 1 : 0);
        for (var i = 0; i < k; i++) br(ex, ey, a + (R() - 0.5) * 1.3, len * (0.6 + R() * 0.15), w * 0.62, d + 1);
      }
    }
    var n = 4 + v;
    for (var i = 0; i < n; i++) br(cx, cy, i / n * 6.283 + R() * 0.5, 30 + R() * 10, 8, 0);
    ball(c, cx, cy, 11, 25, 15, 22);
  }
  function bush2(c, R, v, o) {
    var cx = 64, cy = 64;
    leafCanopy(c, R, { cx: cx, cy: cy, rad: o.rad || 40, clumps: 6, leaf: 3.4, h: o.h, s: o.s, l: o.l, hv: 12, inner: 4, dens: 1.8 });
    if (o.berries && v === 2) {
      for (var i = 0; i < 16; i++) { var a = R() * 6.283, d = Math.sqrt(R()) * 26; c.fillStyle = o.berries; c.beginPath(); c.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 2.2, 0, 7); c.fill(); }
    }
    if (o.snow) {
      for (var k = 0; k < 10; k++) {
        c.fillStyle = 'rgba(242,247,255,' + (0.8 + R() * 0.2) + ')';
        c.beginPath(); c.ellipse(cx - 8 + (R() - 0.5) * 40, cy - 8 + (R() - 0.5) * 36, 5 + R() * 6, 3 + R() * 4, R() * 3, 0, 7); c.fill();
      }
    }
  }
  function fern2(c, R, v) {
    var cx = 64, cy = 64, n = 7 + v;
    c.lineCap = 'round';
    for (var i = 0; i < n; i++) {
      var a = i / n * 6.283 + R() * 0.5, len = 34 + R() * 12, bend = (R() - 0.5) * 0.6;
      var lit = -(Math.cos(a) * SUN[0] + Math.sin(a) * SUN[1]);
      for (var k = 1; k <= 14; k++) {
        var t = k / 14, ang = a + bend * t, px = cx + Math.cos(ang) * len * t, py = cy + Math.sin(ang) * len * t, w = 10 * Math.sin(Math.PI * Math.min(1, t * 1.1)) + 1;
        for (var sd = -1; sd <= 1; sd += 2) {
          c.strokeStyle = hsl(112, 48, 24 + t * 14 + lit * 6 + sd * 2); c.lineWidth = 2.2 - t;
          c.beginPath(); c.moveTo(px, py); c.lineTo(px + Math.cos(ang + sd * 1.2 + 0.3) * w, py + Math.sin(ang + sd * 1.2 + 0.3) * w); c.stroke();
        }
      }
      c.strokeStyle = hsl(90, 40, 30); c.lineWidth = 1.4;
      c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(a + bend) * len, cy + Math.sin(a + bend) * len); c.stroke();
    }
  }
  // Mata de pasto en gris (el color lo pone el juego según el bioma).
  function grassTuft(c, R, v) {
    var cx = 64, cy = 64, n = [26, 18, 22][v];
    c.lineCap = 'round';
    var bl = [];
    for (var i = 0; i < n; i++) bl.push({ a: R() * 6.283, len: (v === 1 ? 34 : 24) + R() * 18, w: 2.4 + R() * 1.6, z: R() });
    bl.sort(function (a, b) { return a.z - b.z; });
    bl.forEach(function (b) {
      var lit = -(Math.cos(b.a) * SUN[0] + Math.sin(b.a) * SUN[1]);
      var ex = cx + Math.cos(b.a) * b.len, ey = cy + Math.sin(b.a) * b.len, mx = cx + Math.cos(b.a + 0.25) * b.len * 0.55, my = cy + Math.sin(b.a + 0.25) * b.len * 0.55;
      var g = c.createLinearGradient(cx, cy, ex, ey);
      var l0 = 42 + b.z * 10, l1 = 62 + lit * 14 + b.z * 12;
      g.addColorStop(0, 'hsl(0,0%,' + l0 + '%)'); g.addColorStop(1, 'hsl(0,0%,' + Math.min(96, l1) + '%)');
      c.strokeStyle = g; c.lineWidth = b.w;
      c.beginPath(); c.moveTo(cx, cy); c.quadraticCurveTo(mx, my, ex, ey); c.stroke();
    });
    if (v === 2) for (i = 0; i < 6; i++) { var a = R() * 6.283, d = 26 + R() * 12; c.fillStyle = 'hsl(45,30%,82%)'; c.beginPath(); c.ellipse(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 3.5, 2, a, 0, 7); c.fill(); }
  }
  function pebbles(c, R, v) {
    var n = 6 + v * 2;
    for (var i = 0; i < n; i++) {
      var x = 64 + (R() - 0.5) * 70, y = 64 + (R() - 0.5) * 60, r = 4 + R() * 7, hue = 25 + R() * 20, l = 40 + R() * 22;
      var g = c.createRadialGradient(x - r * 0.4, y - r * 0.4, r * 0.1, x, y, r);
      g.addColorStop(0, hsl(hue, 10, l + 18)); g.addColorStop(0.7, hsl(hue, 10, l)); g.addColorStop(1, hsl(hue, 12, l - 14));
      c.fillStyle = g; c.beginPath(); c.ellipse(x, y, r, r * (0.65 + R() * 0.3), R() * 3, 0, 7); c.fill();
    }
  }

  // Los árboles grandes usan celdas de 256 para verse nítidos de cerca.
  var BIG = {
    pinoNieve: function (c, R, v) { conifer(c, R, v, true); },
    pino: function (c, R, v) { conifer(c, R, v, false); },
    roble: function (c, R, v) { broadleaf(c, R, v, { rad: 100, clumps: 9, leaf: 5.2, h: 96, s: 33, l: 32, hv: 12 }); },
    ceiba: function (c, R, v) { broadleaf(c, R, v, { rad: 110, clumps: 12, leaf: 5.6, h: 108, s: 35, l: 29, hv: 16, inner: 5, flowers: v === 2 ? ['#ffd25e', '#ffb04a'] : null }); },
    arbolPantano: willow,
    acacia: acacia2,
    palmera: palm2,
    arbolMuerto: deadTree2
  };
  var DEFS = {
    cactus: cactus,
    arbusto: function (c, R, v) { bush2(c, R, v, { h: 96, s: 31, l: 30, berries: '#c8304a' }); },
    arbustoNieve: function (c, R, v) { bush2(c, R, v, { h: 150, s: 22, l: 30, snow: true }); },
    arbustoSeco: dryBush,
    helecho: fern2,
    flores: function (c, R, v) { flowers(c, R, v); },
    juncos: reeds,
    nenufar: lily,
    guijarros: pebbles,
    pasto: grassTuft,
    roca: function (c, R, v) { rock(c, R, [30, 6, 44], { moss: v === 0 }); },
    rocaNieve: function (c, R) { rock(c, R, [215, 8, 50], { snow: true }); },
    rocaRoja: function (c, R) { rock(c, R, [16, 50, 40], { strata: true }); },
    rocaArena: function (c, R) { rock(c, R, [38, 40, 62], {}); },
    rocaVolcan: function (c, R, v) { rock(c, R, [15, 8, 15], { lava: v !== 1 }); },
    hielo: ice,
    cristal: function (c, R) { crystals(c, R, 6, 1); },
    cristalChico: function (c, R) { crystals(c, R, 3, 0.6); },
    fumarola: vent,
    rocaHierro: function (c, R) { rock(c, R, [20, 6, 40], { iron: true }); },
    rocaCarbon: function (c, R) { rock(c, R, [30, 6, 30], { coal: true }); },
    rocaCobre: function (c, R) { rock(c, R, [200, 4, 42], { copper: true }); },
    rocaOro: function (c, R) { rock(c, R, [28, 12, 26], { gold: true }); },
    rocaAzufre: function (c, R) { rock(c, R, [50, 8, 46], { sulfur: true }); }
  };

  // ---------- Base del jugador: núcleo, panel solar, máquina minera ----------
  function metal(c, x0, y0, x1, y1, l) {
    var g = c.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, hsl(215, 10, l + 22)); g.addColorStop(0.5, hsl(215, 9, l + 6)); g.addColorStop(1, hsl(215, 12, l - 10));
    return g;
  }
  function rrect(c, x, y, w, h, r) {
    c.beginPath(); c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r); c.lineTo(x + w, y + h - r);
    c.quadraticCurveTo(x + w, y + h, x + w - r, y + h); c.lineTo(x + r, y + h); c.quadraticCurveTo(x, y + h, x, y + h - r); c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y); c.closePath();
  }
  function chamfer(c, x, y, w, h, k) {
    c.beginPath(); c.moveTo(x + k, y); c.lineTo(x + w - k, y); c.lineTo(x + w, y + k); c.lineTo(x + w, y + h - k); c.lineTo(x + w - k, y + h);
    c.lineTo(x + k, y + h); c.lineTo(x, y + h - k); c.lineTo(x, y + k); c.closePath();
  }
  function bolts(c, pts) { c.fillStyle = 'rgba(230,236,245,0.55)'; pts.forEach(function (p) { c.fillRect(p[0] - 1, p[1] - 1, 2, 2); }); }
  function hazard(c, x, y, w, h) {
    c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
    c.fillStyle = '#1a1c20'; c.fillRect(x, y, w, h); c.fillStyle = '#e6b422';
    for (var i = -h; i < w + h; i += 10) { c.beginPath(); c.moveTo(x + i, y + h); c.lineTo(x + i + h, y); c.lineTo(x + i + h + 5, y); c.lineTo(x + i + 5, y + h); c.closePath(); c.fill(); }
    c.restore();
  }
  // Núcleo: módulo humano de acero, cuadrado con esquinas cortadas, escotilla, rejillas y luces de la facción.
  // núcleo (V0.7.5): losa de cemento, carcasa de placas de metal con pernos y piezas de cobre (anillo de la escotilla, tubos y el conector del panel)
  var CU_D = '#6e2a12', CU_M = '#b65428', CU_L = '#f0a070';
  function cuStroke(c, w) { c.lineCap = 'butt'; c.strokeStyle = CU_D; c.lineWidth = w + 3; c.stroke(); c.strokeStyle = CU_M; c.lineWidth = w; c.stroke(); c.strokeStyle = 'rgba(255,214,170,0.55)'; c.lineWidth = Math.max(1, w * 0.3); c.stroke(); }
  function core(c, color) {
    var R = rng(4401);
    // losa de cemento con juntas
    c.fillStyle = '#26241f'; c.fillRect(0, 0, 128, 128); var g0 = c.createLinearGradient(0, 0, 128, 128); g0.addColorStop(0, '#d2cfc7'); g0.addColorStop(1, '#aeaba3'); c.fillStyle = g0; c.fillRect(3, 3, 122, 122);
    for (var n = 0; n < 260; n++) { c.fillStyle = R() < 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'; c.fillRect(3 + R() * 122, 3 + R() * 122, 2, 2); }
    c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(3, 63, 122, 2); c.fillRect(63, 3, 2, 122);
    // carcasa de placas de metal (2 x 2), con sombra sobre el cemento
    c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(17, 19, 98, 98);
    c.fillStyle = '#1a1e24'; c.fillRect(13, 13, 100, 100);
    [[16, 16], [65, 16], [16, 65], [65, 65]].forEach(function (p, k) { var g = c.createLinearGradient(p[0], p[1], p[0] + 47, p[1] + 47); g.addColorStop(0, k % 3 ? '#a3acb7' : '#b4bcc6'); g.addColorStop(1, '#79828e'); c.fillStyle = g; c.fillRect(p[0], p[1], 47, 47); c.fillStyle = 'rgba(255,255,255,0.3)'; c.fillRect(p[0], p[1], 47, 2);
      c.fillStyle = '#3a4048'; [[5, 5], [42, 5], [5, 42], [42, 42]].forEach(function (b) { c.beginPath(); c.arc(p[0] + b[0], p[1] + b[1], 2.6, 0, 7); c.fill(); }); c.fillStyle = 'rgba(255,255,255,0.6)'; [[5, 5], [42, 5], [5, 42], [42, 42]].forEach(function (b) { c.fillRect(p[0] + b[0] - 2, p[1] + b[1] - 2, 2, 1); }); });
    // tubos de cobre por dos bordes
    c.beginPath(); c.moveTo(20, 110); c.lineTo(20, 86); c.moveTo(20, 40); c.lineTo(20, 22); c.lineTo(44, 22); c.moveTo(84, 22); c.lineTo(106, 22); cuStroke(c, 4);
    // conector de cobre hacia el panel (lado derecho)
    c.fillStyle = '#20252d'; c.fillRect(110, 48, 18, 32); c.beginPath(); c.moveTo(108, 56); c.lineTo(128, 56); c.moveTo(108, 72); c.lineTo(128, 72); cuStroke(c, 5);
    // escotilla central con anillo de cobre y la ventana del reactor
    c.beginPath(); c.arc(64, 64, 25, 0, 7); c.fillStyle = '#12161c'; c.fill(); c.beginPath(); c.arc(64, 64, 22, 0, 7); cuStroke(c, 5);
    c.beginPath(); c.arc(64, 64, 17, 0, 7); var g2 = c.createLinearGradient(0, 47, 0, 81); g2.addColorStop(0, '#9aa3ae'); g2.addColorStop(1, '#5d6672'); c.fillStyle = g2; c.fill();
    c.shadowColor = color; c.shadowBlur = 10; var g = c.createLinearGradient(0, 56, 0, 72); g.addColorStop(0, mixHex('#ffffff', color, 0.45)); g.addColorStop(1, mixHex('#0c1015', color, 0.7)); c.fillStyle = g; c.fillRect(54, 56, 20, 16); c.shadowBlur = 0;
    c.fillStyle = 'rgba(10,14,20,0.55)'; for (var k = 0; k < 3; k++) c.fillRect(54, 59 + k * 5, 20, 1.5);
    // luces de la facción en las esquinas de la carcasa
    c.shadowColor = color; c.shadowBlur = 7; c.fillStyle = color; [[18, 18], [104, 18], [18, 104], [104, 104]].forEach(function (p) { c.fillRect(p[0] - 2, p[1] - 2, 6, 6); }); c.shadowBlur = 0;
    // rejillas de ventilación en las placas de abajo a la izquierda y arriba a la derecha
    c.fillStyle = '#1e232b'; c.fillRect(28, 78, 26, 22); c.fillStyle = '#6d7684'; for (k = 0; k < 5; k++) c.fillRect(29, 80 + k * 4, 24, 1.6);
    c.fillStyle = '#1e232b'; c.fillRect(74, 28, 26, 22); c.fillStyle = '#6d7684'; for (k = 0; k < 6; k++) c.fillRect(76 + k * 4, 29, 1.6, 20);
    // antena
    c.fillStyle = '#2a3039'; c.fillRect(96, 92, 12, 12); c.fillStyle = '#aab3bf'; c.fillRect(100, 82, 3, 14); c.fillStyle = '#ff5a4a'; c.fillRect(99, 81, 5, 3);
  }
  // panel solar del núcleo (3 x 3, al lado derecho): marco de cemento, bastidor de metal, celdas y barra de cobre que llega al conector del núcleo
  function corePanel(c) {
    c.fillStyle = '#26241f'; c.fillRect(0, 0, 128, 128); var g0 = c.createLinearGradient(0, 0, 128, 128); g0.addColorStop(0, '#d2cfc7'); g0.addColorStop(1, '#aeaba3'); c.fillStyle = g0; c.fillRect(3, 3, 122, 122);
    c.fillStyle = '#2a2f36'; c.fillRect(10, 10, 108, 108); c.fillStyle = '#6f7884'; c.fillRect(12, 12, 104, 104);
    for (var j = 0; j < 3; j++) for (var i = 0; i < 3; i++) { var x = 16 + i * 33.4, y = 16 + j * 33.4, g = c.createLinearGradient(x, y, x + 30, y + 30); g.addColorStop(0, '#36659a'); g.addColorStop(1, '#16304f'); c.fillStyle = g; c.fillRect(x, y, 30, 30);
      c.strokeStyle = 'rgba(160,200,240,0.35)'; c.lineWidth = 1; c.beginPath(); for (var t = 1; t < 3; t++) { c.moveTo(x + t * 10, y); c.lineTo(x + t * 10, y + 30); c.moveTo(x, y + t * 10); c.lineTo(x + 30, y + t * 10); } c.stroke(); c.fillStyle = 'rgba(255,255,255,0.16)'; c.fillRect(x + 2, y + 2, 12, 3); }
    c.beginPath(); c.moveTo(0, 56); c.lineTo(10, 56); c.moveTo(0, 72); c.lineTo(10, 72); cuStroke(c, 5);
    c.beginPath(); c.moveTo(8, 14); c.lineTo(8, 114); cuStroke(c, 3);
  }
  // niveles del núcleo: capas que se dibujan encima del cuerpo
  // nivel 2: placas de cobre más gruesas en los cuatro bordes de la carcasa
  function coreL2(c) {
    [[13, 13, 100, 9], [13, 104, 100, 9], [13, 13, 9, 100], [104, 13, 9, 100]].forEach(function (r) { c.fillStyle = CU_D; c.fillRect(r[0], r[1], r[2], r[3]); var g = c.createLinearGradient(r[0], r[1], r[0] + r[2], r[1] + r[3]); g.addColorStop(0, CU_L); g.addColorStop(0.5, CU_M); g.addColorStop(1, '#8a3a18'); c.fillStyle = g; c.fillRect(r[0] + 1, r[1] + 1, r[2] - 2, r[3] - 2); });
    c.fillStyle = 'rgba(40,14,4,0.8)'; for (var k = 0; k < 8; k++) { var t = 20 + k * 12; [[t, 17], [t, 108], [17, t], [108, t]].forEach(function (p) { c.beginPath(); c.arc(p[0], p[1], 1.8, 0, 7); c.fill(); }); }
  }
  // nivel 3: antena de comunicaciones (mástil con plato) sobre la placa de arriba a la izquierda
  function coreL3(c) {
    c.fillStyle = 'rgba(0,0,0,0.35)'; c.beginPath(); c.arc(42, 44, 17, 0, 7); c.fill();
    c.fillStyle = '#2a2f36'; c.beginPath(); c.arc(38, 38, 16, 0, 7); c.fill(); var g = c.createRadialGradient(34, 34, 2, 38, 38, 15); g.addColorStop(0, '#e6ebf2'); g.addColorStop(1, '#8e98a6'); c.fillStyle = g; c.beginPath(); c.arc(38, 38, 14, 0, 7); c.fill();
    c.strokeStyle = 'rgba(40,46,54,0.6)'; c.lineWidth = 1.2; c.beginPath(); c.arc(38, 38, 9, 0, 7); c.stroke(); c.beginPath(); c.moveTo(38, 38); c.lineTo(50, 26); c.stroke();
    c.fillStyle = '#f2c445'; c.beginPath(); c.arc(38, 38, 3, 0, 7); c.fill(); c.fillStyle = '#ff5a4a'; c.fillRect(48, 24, 4, 4);
  }
  // nivel 4: blindaje de titanio (placas claras en las esquinas, sobre el cobre)
  function coreL4(c) {
    [[10, 10], [84, 10], [10, 84], [84, 84]].forEach(function (p) { c.fillStyle = '#22262e'; c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(p[0] + 34, p[1]); c.lineTo(p[0] + 34, p[1] + 12); c.lineTo(p[0] + 12, p[1] + 34); c.lineTo(p[0], p[1] + 34); c.closePath(); c.fill();
      var g = c.createLinearGradient(p[0], p[1], p[0] + 34, p[1] + 34); g.addColorStop(0, '#e8eef6'); g.addColorStop(1, '#76808e'); c.fillStyle = g; c.beginPath(); c.moveTo(p[0] + 2, p[1] + 2); c.lineTo(p[0] + 32, p[1] + 2); c.lineTo(p[0] + 32, p[1] + 11); c.lineTo(p[0] + 11, p[1] + 32); c.lineTo(p[0] + 2, p[1] + 32); c.closePath(); c.fill(); });
  }
  // panel de nivel 3: segunda fila de paneles, más angostos y en alto sobre el primero
  function corePanel2(c) {
    corePanel(c);
    c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(20, 22, 92, 84);
    c.fillStyle = '#2a2f36'; c.fillRect(16, 18, 92, 84); c.fillStyle = '#8e98a6'; c.fillRect(18, 20, 88, 80);
    for (var j = 0; j < 2; j++) for (var i = 0; i < 4; i++) { var x = 21 + i * 21.2, y = 23 + j * 38.5, g = c.createLinearGradient(x, y, x + 18, y + 36); g.addColorStop(0, '#4a7ab0'); g.addColorStop(1, '#1a3658'); c.fillStyle = g; c.fillRect(x, y, 19, 35); c.fillStyle = 'rgba(255,255,255,0.2)'; c.fillRect(x + 2, y + 2, 6, 3); }
  }
  // andamios de la obra: tubos de acero en cuadrícula con tablones
  function scaffold(c) {
    c.fillStyle = 'rgba(150,110,60,0.85)'; [[6, 20, 116, 10], [6, 98, 116, 10]].forEach(function (r) { c.fillRect(r[0], r[1], r[2], r[3]); c.fillStyle = 'rgba(0,0,0,0.25)'; for (var x = r[0]; x < r[0] + r[2]; x += 14) c.fillRect(x, r[1], 1.5, r[3]); c.fillStyle = 'rgba(150,110,60,0.85)'; });
    c.strokeStyle = '#2a2f35'; c.lineWidth = 6; c.beginPath(); [6, 64, 122].forEach(function (x) { c.moveTo(x, 4); c.lineTo(x, 124); }); [6, 64, 122].forEach(function (y) { c.moveTo(4, y); c.lineTo(124, y); }); c.moveTo(6, 6); c.lineTo(64, 64); c.moveTo(122, 64); c.lineTo(64, 122); c.stroke();
    c.strokeStyle = '#c9ced6'; c.lineWidth = 3; c.stroke();
    c.fillStyle = '#f2c445'; [6, 64, 122].forEach(function (x) { [6, 64, 122].forEach(function (y) { c.fillRect(x - 3, y - 3, 6, 6); }); });
  }
  // ===== núcleo que crece: niveles 2, 3 y 4 (dibujados a 128 px por cada 2 casillas, y partidos en 4 celdas) =====
  // Reglas de la guía de arte: vista cenital, bloques, losa de cemento, placas de metal, cobre (#6e2a12/#b65428/#f0a070), estaño con contactos de oro, titanio en el nivel 4.

  // ---- logística: piso de cemento, pistas, zona de carga, almacén y camión (cenital, de bloques) ----
  function lgRand(seed) { var a = seed >>> 0; return function () { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; }
  function floorTile(c) { var R = lgRand(91); c.fillStyle = '#8f8c85'; c.fillRect(0, 0, 128, 128); var g = c.createLinearGradient(0, 0, 128, 128); g.addColorStop(0, '#c9c6be'); g.addColorStop(1, '#b3b0a8'); c.fillStyle = g; c.fillRect(2, 2, 124, 124);
    for (var n = 0; n < 260; n++) { c.fillStyle = R() < 0.5 ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.07)'; c.fillRect(2 + R() * 122, 2 + R() * 122, 2, 2); }
    c.fillStyle = 'rgba(0,0,0,0.16)'; c.fillRect(63, 4, 2, 120); c.fillRect(4, 63, 120, 2); c.fillStyle = 'rgba(0,0,0,0.28)'; c.fillRect(0, 0, 128, 2); c.fillRect(0, 0, 2, 128); c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(0, 126, 128, 2); c.fillRect(126, 0, 2, 128); }
  function laneArrow(c) { c.fillStyle = 'rgba(0,0,0,0.35)'; [[30, 50], [50, 50], [70, 50], [50, 34], [50, 66], [70, 34], [70, 66], [90, 50]].forEach(function (q) { c.fillRect(q[0] - 9 + 3, q[1] - 9 + 3, 18, 18); }); c.fillStyle = '#eceff1'; c.fillRect(14, 54, 58, 20); c.fillRect(64, 30, 20, 68); c.fillRect(80, 42, 20, 44); c.fillRect(96, 54, 18, 20); }
  function loadPad(c) { c.fillStyle = '#23272c'; c.fillRect(0, 0, 128, 128); c.fillStyle = '#5f6872'; c.fillRect(4, 4, 120, 120); for (var j = 0; j < 8; j++) for (var i = 0; i < 8; i++) { c.fillStyle = (i + j) % 2 ? '#6d7781' : '#56606a'; c.fillRect(8 + i * 14, 8 + j * 14, 12, 4); c.fillRect(8 + i * 14 + ((i + j) % 2 ? 4 : 0), 14 + j * 14, 4, 6); }
    c.fillStyle = '#3a4048'; c.fillRect(4, 4, 120, 6); c.fillRect(4, 118, 120, 6); c.fillRect(4, 4, 6, 120); c.fillRect(118, 4, 6, 120); c.fillStyle = '#c9ced4'; [[10, 10], [110, 10], [10, 110], [110, 110], [60, 10], [60, 110]].forEach(function (q) { c.fillRect(q[0], q[1], 8, 8); }); c.fillStyle = 'rgba(255,255,255,0.2)'; c.fillRect(4, 4, 120, 2); }
  function storeFloor(c) { var R = lgRand(17); c.fillStyle = '#6f6c66'; c.fillRect(0, 0, 128, 128); c.fillStyle = '#9c9890'; c.fillRect(2, 2, 124, 124); for (var n = 0; n < 200; n++) { c.fillStyle = R() < 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.08)'; c.fillRect(2 + R() * 122, 2 + R() * 122, 2, 2); } c.fillStyle = 'rgba(40,40,40,0.35)'; c.fillRect(0, 0, 128, 3); c.fillRect(0, 0, 3, 128); c.fillStyle = 'rgba(255,255,255,0.12)'; c.fillRect(6, 6, 6, 6); c.fillRect(116, 116, 6, 6); }
  function crate(c) { c.fillStyle = '#1b1c1e'; c.fillRect(4, 4, 120, 120); c.fillStyle = '#d8d8d8'; c.fillRect(10, 10, 108, 108); c.fillStyle = '#b8b8b8'; c.fillRect(10, 60, 108, 8); c.fillRect(60, 10, 8, 108); c.fillStyle = '#f0f0f0'; c.fillRect(10, 10, 108, 6); c.fillStyle = '#9a9a9a'; c.fillRect(10, 110, 108, 8); c.fillStyle = '#8c8c8c'; [[14, 14], [106, 14], [14, 106], [106, 106]].forEach(function (q) { c.fillRect(q[0], q[1], 8, 8); }); }
  function storeWall(c) { storeFloor(c); c.fillStyle = '#26241f'; c.fillRect(0, 34, 128, 60); var g = c.createLinearGradient(0, 36, 0, 92); g.addColorStop(0, '#dcd9d1'); g.addColorStop(1, '#a9a69e'); c.fillStyle = g; c.fillRect(0, 38, 128, 52); c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(62, 38, 3, 52); c.fillStyle = 'rgba(255,255,255,0.3)'; c.fillRect(0, 38, 128, 3);
    [[4], [108]].forEach(function (q) { c.fillStyle = '#1a1e24'; c.fillRect(q[0] - 2, 30, 20, 68); c.fillStyle = '#8b939d'; c.fillRect(q[0], 32, 16, 64); c.fillStyle = '#c3cad2'; c.fillRect(q[0], 32, 16, 4); }); }
  function storeCorner(c) { storeFloor(c); c.fillStyle = '#26241f'; c.fillRect(20, 20, 88, 88); slab(c, 24, 24, 80, 80, lgRand(5)); c.fillStyle = '#1a1e24'; c.fillRect(40, 40, 48, 48); c.fillStyle = '#9aa2ac'; c.fillRect(44, 44, 40, 40); c.fillStyle = '#c3cad2'; c.fillRect(44, 44, 40, 4); c.fillStyle = '#5c646e'; [[48, 48], [72, 48], [48, 72], [72, 72]].forEach(function (q) { c.fillRect(q[0], q[1], 8, 8); }); }
  function storeGate(c, col) { storeFloor(c); c.fillStyle = '#3d4249'; c.fillRect(0, 58, 128, 12); c.fillStyle = '#8b939d'; c.fillRect(0, 61, 128, 6); for (var x = 6; x < 128; x += 14) { c.fillStyle = '#2b3036'; c.fillRect(x, 58, 3, 12); }
    [0, 108].forEach(function (x) { c.fillStyle = '#26241f'; c.fillRect(x, 30, 20, 68); c.fillStyle = '#cfccc4'; c.fillRect(x + 2, 32, 16, 64); c.fillStyle = col; c.fillRect(x + 4, 36, 12, 8); c.fillRect(x + 4, 84, 12, 8); }); }
  function truck(c, col) { // camión visto desde arriba, frente hacia la derecha (+x); se dibuja algo más ancho porque se estira a 0.94 x 0.58
    c.fillStyle = 'rgba(0,0,0,0)'; c.clearRect(0, 0, 128, 128);
    c.fillStyle = '#16181b'; [[14, 4], [14, 112], [44, 4], [44, 112], [96, 4], [96, 112]].forEach(function (q) { c.fillRect(q[0], q[1], 18, 12); });
    c.fillStyle = '#1d2126'; c.fillRect(6, 14, 82, 100); var g = c.createLinearGradient(0, 16, 0, 112); g.addColorStop(0, '#9aa3ad'); g.addColorStop(1, '#6c757f'); c.fillStyle = g; c.fillRect(9, 17, 76, 94);
    c.fillStyle = '#4d555e'; c.fillRect(15, 23, 64, 82); c.fillStyle = '#5b636c'; for (var y = 27; y < 103; y += 12) c.fillRect(15, y, 64, 4);
    c.fillStyle = '#c3cad2'; c.fillRect(9, 17, 76, 4); c.fillRect(9, 17, 4, 94);
    c.fillStyle = '#26282b'; c.fillRect(86, 50, 6, 28);
    c.fillStyle = '#1d2126'; c.fillRect(90, 14, 34, 100); c.fillStyle = col; c.fillRect(93, 17, 28, 94); c.fillStyle = 'rgba(255,255,255,0.28)'; c.fillRect(93, 17, 28, 5); c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(93, 104, 28, 7);
    c.fillStyle = '#2b3a44'; c.fillRect(112, 24, 9, 80); c.fillStyle = 'rgba(190,230,255,0.35)'; c.fillRect(114, 28, 3, 30);
    c.fillStyle = '#e8e4d0'; c.fillRect(122, 20, 6, 14); c.fillRect(122, 94, 6, 14); c.fillStyle = '#9a2a20'; c.fillRect(0, 20, 6, 10); c.fillRect(0, 98, 6, 10); }

  // ---- petróleo: bomba de balancín sobre la poza (2 x 2, partida en 256), refinería (3 x 3) y estación de gasolina por piezas ----
  function oilPump(c) { var R = lgRand(2101);
    c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(26, 30, 224, 222);
    // plataforma de chapa estriada sobre patas (deja ver el petróleo por los bordes)
    [[18, 18], [214, 18], [18, 214], [214, 214]].forEach(function (q) { c.fillStyle = '#1d2024'; c.fillRect(q[0], q[1], 24, 24); c.fillStyle = '#8a8780'; c.fillRect(q[0] + 3, q[1] + 3, 18, 18); });
    c.fillStyle = '#1a1e24'; c.fillRect(30, 30, 196, 196); treadPlate(c, R, { x: 33, y: 33, w: 190, h: 190, paint: '#5d6560', cell: 16, rust: 6 });
    // vigas de acero del bastidor
    [[40, 60, 176, 14], [40, 182, 176, 14]].forEach(function (r) { plate(c, r[0], r[1], r[2], r[3], '#b4bcc6', '#6f7782'); });
    // cabezal del pozo (círculo con brida) y caja de motor
    c.fillStyle = '#1d1f22'; c.beginPath(); c.arc(70, 128, 26, 0, 7); c.fill(); c.fillStyle = '#4a4f56'; c.beginPath(); c.arc(70, 128, 21, 0, 7); c.fill(); c.fillStyle = '#121314'; c.beginPath(); c.arc(70, 128, 10, 0, 7); c.fill();
    c.fillStyle = '#6a7078'; for (var i = 0; i < 8; i++) { var a = i / 8 * 6.283; c.beginPath(); c.arc(70 + Math.cos(a) * 17, 128 + Math.sin(a) * 17, 2.4, 0, 7); c.fill(); }
    c.fillStyle = '#1d2024'; c.fillRect(176, 100, 40, 56); cuPlate(c, 179, 103, 34, 50, 1); c.fillStyle = '#2a2c2f'; for (var y = 110; y < 150; y += 6) c.fillRect(184, y, 24, 2);
    // balancín (viga larga) y cabeza de caballo hacia el pozo
    c.fillStyle = '#1d2024'; c.fillRect(64, 118, 128, 20); var g = c.createLinearGradient(0, 118, 0, 138); g.addColorStop(0, '#e0b02a'); g.addColorStop(1, '#a37a12'); c.fillStyle = g; c.fillRect(66, 120, 124, 16);
    c.fillStyle = 'rgba(0,0,0,0.25)'; for (var x = 76; x < 186; x += 14) c.fillRect(x, 120, 2, 16);
    c.fillStyle = '#1d2024'; c.beginPath(); c.moveTo(50, 110); c.lineTo(80, 106); c.lineTo(80, 150); c.lineTo(50, 146); c.closePath(); c.fill(); c.fillStyle = '#d9a828'; c.beginPath(); c.moveTo(54, 113); c.lineTo(77, 110); c.lineTo(77, 146); c.lineTo(54, 143); c.closePath(); c.fill();
    // pivote (poste en A visto desde arriba)
    c.fillStyle = '#25282c'; c.fillRect(120, 104, 20, 48); c.fillStyle = '#7d848d'; c.fillRect(123, 107, 14, 42); c.fillStyle = '#1d2024'; c.beginPath(); c.arc(130, 128, 6, 0, 7); c.fill();
  }
  function oilCrank(c) { // manivela con contrapesos que gira (va sobre la caja del motor)
    c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(56, 20, 24, 96); c.fillStyle = '#1d2024'; c.fillRect(52, 14, 24, 100); c.fillStyle = '#5b636c'; c.fillRect(55, 17, 18, 94);
    [[40, 4, 48, 26], [40, 98, 48, 26]].forEach(function (r) { c.fillStyle = '#1d2024'; c.fillRect(r[0], r[1], r[2], r[3]); c.fillStyle = '#9aa0a8'; c.fillRect(r[0] + 3, r[1] + 3, r[2] - 6, r[3] - 6); c.fillStyle = 'rgba(255,255,255,0.25)'; c.fillRect(r[0] + 3, r[1] + 3, r[2] - 6, 3); });
    c.fillStyle = '#1d2024'; c.beginPath(); c.arc(64, 64, 10, 0, 7); c.fill(); c.fillStyle = '#c3cad2'; c.beginPath(); c.arc(64, 64, 6, 0, 7); c.fill(); }
  // refinería de caucho (3 x 3, frente = derecha): reactor redondo de cobre donde entra el petróleo, tres rodillos que
  // aplastan el caucho en láminas negras y fardos de caucho listos al frente. Vista desde arriba, en bloques.
  function rubberRefinery(c) { var R = lgRand(4127);
    c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(12, 16, 244, 240); c.fillStyle = '#26241f'; c.fillRect(6, 6, 244, 244); c.fillStyle = '#9a968e'; c.fillRect(9, 9, 238, 238);
    c.strokeStyle = 'rgba(30,28,25,0.45)'; c.lineWidth = 3; c.strokeRect(20, 20, 216, 216);
    // reactor: anillo de cobre, tapa de acero con escotilla y agitador
    var X = 74, Y = 128, Rr = 50; c.fillStyle = 'rgba(0,0,0,0.35)'; c.beginPath(); c.arc(X + 6, Y + 7, Rr + 5, 0, 7); c.fill(); c.fillStyle = '#1a1e24'; c.beginPath(); c.arc(X, Y, Rr + 5, 0, 7); c.fill();
    c.fillStyle = CU_M; c.beginPath(); c.arc(X, Y, Rr + 2, 0, 7); c.fill(); var g = c.createRadialGradient(X - 16, Y - 16, 3, X, Y, Rr); g.addColorStop(0, '#dfe4ea'); g.addColorStop(1, '#858d97'); c.fillStyle = g; c.beginPath(); c.arc(X, Y, Rr - 4, 0, 7); c.fill();
    c.strokeStyle = '#4a5058'; c.lineWidth = 2; c.beginPath(); c.arc(X, Y, Rr * 0.66, 0, 7); c.stroke();
    c.fillStyle = '#2a2d31'; c.fillRect(X - 6, Y - Rr + 8, 12, Rr * 2 - 16); c.fillRect(X - Rr + 8, Y - 6, Rr * 2 - 16, 12); c.fillStyle = '#1b1b1b'; c.beginPath(); c.arc(X, Y, 12, 0, 7); c.fill(); c.fillStyle = CU_M; c.beginPath(); c.arc(X, Y, 6, 0, 7); c.fill();
    c.fillStyle = '#1d2024'; c.fillRect(X + 18, Y - 38, 16, 16); c.fillStyle = '#e0b02a'; c.fillRect(X + 21, Y - 35, 10, 10);
    // caños de cobre del reactor a los rodillos
    cuBar(c, 122, 92, 30, 8); cuBar(c, 122, 128, 30, 8); cuBar(c, 122, 164, 30, 8);
    // tres rodillos (calandras) con la lámina de caucho negro pasando entre ellos
    [64, 128, 192].forEach(function (y) {
      c.fillStyle = '#1d2024'; c.fillRect(146, y - 22, 64, 44);
      var g2 = c.createLinearGradient(0, y - 19, 0, y - 3); g2.addColorStop(0, '#5b616a'); g2.addColorStop(0.5, '#c4cad2'); g2.addColorStop(1, '#4a4f56'); c.fillStyle = g2; c.fillRect(149, y - 19, 58, 15);
      var g3 = c.createLinearGradient(0, y + 4, 0, y + 19); g3.addColorStop(0, '#5b616a'); g3.addColorStop(0.5, '#c4cad2'); g3.addColorStop(1, '#4a4f56'); c.fillStyle = g3; c.fillRect(149, y + 4, 58, 15);
      c.fillStyle = '#141414'; c.fillRect(140, y - 4, 82, 8); c.fillStyle = 'rgba(255,255,255,0.08)'; c.fillRect(140, y - 3, 82, 2);
      c.fillStyle = '#e0b02a'; c.fillRect(146, y - 22, 6, 44); c.fillRect(204, y - 22, 6, 44); c.fillStyle = '#1d2024'; for (var k = 0; k < 4; k++) c.fillRect(146, y - 20 + k * 11, 6, 5), c.fillRect(204, y - 20 + k * 11, 6, 5); });
    // fardos de caucho listos (bloques negros apilados) junto al frente
    [[222, 92], [222, 112], [222, 144], [222, 164]].forEach(function (b) { c.fillStyle = '#0f0f0f'; c.fillRect(b[0] - 9, b[1] - 8, 18, 16); c.fillStyle = '#2a2a2a'; c.fillRect(b[0] - 7, b[1] - 6, 14, 4); c.fillStyle = '#5a4a3a'; c.fillRect(b[0] - 9, b[1] - 1, 18, 2); });
    // puertos: atrás (izquierda) entra el petróleo (negro); adelante y a los costados sale el caucho (gris oscuro con franja café)
    c.fillStyle = '#1d2024'; c.fillRect(0, 108, 18, 40); c.fillStyle = '#121212'; c.fillRect(2, 112, 14, 32);
    [[238, 108, 18, 40], [108, 0, 40, 16], [108, 240, 40, 16]].forEach(function (r) { c.fillStyle = '#1d2024'; c.fillRect(r[0], r[1], r[2], r[3]); c.fillStyle = '#3a3330'; c.fillRect(r[0] + 3, r[1] + 3, r[2] - 6, r[3] - 6); c.fillStyle = '#7a5a3a'; if (r[2] > r[3]) c.fillRect(r[0] + 3, r[1] + r[3] / 2 - 1, r[2] - 6, 2); else c.fillRect(r[0] + r[2] / 2 - 1, r[1] + 3, 2, r[3] - 6); });
    for (var n = 0; n < 160; n++) { c.fillStyle = R() < 0.5 ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.05)'; c.fillRect(12 + R() * 232, 12 + R() * 232, 2, 2); }
  }
  // refinería de grasa de alta temperatura (3 x 3): columna que saca del petróleo lo que sirve, tolva de litio, olla de mezcla al rojo
  // con serpentín, y la grasa roja saliendo por el frente (derecha). Atrás entra el petróleo (negro); a los costados entra el litio (gris claro)
  function greaseRefinery(c) { var R = lgRand(5521);
    c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(12, 16, 244, 240); c.fillStyle = '#26241f'; c.fillRect(6, 6, 244, 244); c.fillStyle = '#8f8b84'; c.fillRect(9, 9, 238, 238);
    c.strokeStyle = 'rgba(30,28,25,0.45)'; c.lineWidth = 3; c.strokeRect(20, 20, 216, 216);
    // columna de destilación chica (atrás)
    var X = 62, Y = 70, Rr = 30; c.fillStyle = 'rgba(0,0,0,0.35)'; c.beginPath(); c.arc(X + 6, Y + 7, Rr + 4, 0, 7); c.fill(); c.fillStyle = '#1a1e24'; c.beginPath(); c.arc(X, Y, Rr + 4, 0, 7); c.fill();
    var g = c.createRadialGradient(X - 10, Y - 10, 2, X, Y, Rr); g.addColorStop(0, '#e1e6ec'); g.addColorStop(1, '#8b939d'); c.fillStyle = g; c.beginPath(); c.arc(X, Y, Rr, 0, 7); c.fill();
    c.strokeStyle = '#4a5058'; c.lineWidth = 2; c.beginPath(); c.arc(X, Y, Rr * 0.7, 0, 7); c.stroke(); c.fillStyle = '#2a2d31'; c.beginPath(); c.arc(X, Y, 8, 0, 7); c.fill();
    // tolva de litio (abajo atrás): caja de acero con trozos gris azulado
    c.fillStyle = '#1d2024'; c.fillRect(30, 150, 66, 66); c.fillStyle = '#5c636c'; c.fillRect(33, 153, 60, 60); c.fillStyle = '#3a3f46'; c.fillRect(41, 161, 44, 44);
    for (var i = 0; i < 14; i++) { var lx = 45 + R() * 34, ly = 165 + R() * 34; c.fillStyle = '#c9d3e6'; c.fillRect(lx, ly, 6, 5); c.fillStyle = '#8f9ab0'; c.fillRect(lx, ly + 4, 6, 1.5); }
    c.fillStyle = '#e0b02a'; c.fillRect(33, 153, 60, 4);
    // olla de mezcla al rojo (centro adelante): anillo grueso, serpentín de cobre y la grasa roja adentro
    var OX = 150, OY = 128, OR = 54; c.fillStyle = 'rgba(0,0,0,0.38)'; c.beginPath(); c.arc(OX + 7, OY + 8, OR + 6, 0, 7); c.fill(); c.fillStyle = '#16181c'; c.beginPath(); c.arc(OX, OY, OR + 6, 0, 7); c.fill();
    var g2 = c.createRadialGradient(OX - 18, OY - 18, 4, OX, OY, OR); g2.addColorStop(0, '#d6dbe1'); g2.addColorStop(1, '#6e7680'); c.fillStyle = g2; c.beginPath(); c.arc(OX, OY, OR, 0, 7); c.fill();
    c.strokeStyle = CU_M; c.lineWidth = 6; c.beginPath(); c.arc(OX, OY, OR - 10, 0, 7); c.stroke(); c.strokeStyle = '#7a3a1c'; c.lineWidth = 2; c.beginPath(); c.arc(OX, OY, OR - 13, 0, 7); c.stroke();
    var g3 = c.createRadialGradient(OX - 8, OY - 8, 2, OX, OY, OR - 16); g3.addColorStop(0, '#ff6a3a'); g3.addColorStop(0.5, '#c4180f'); g3.addColorStop(1, '#5a0a06'); c.fillStyle = g3; c.beginPath(); c.arc(OX, OY, OR - 16, 0, 7); c.fill();
    c.fillStyle = '#2a2d31'; c.fillRect(OX - 5, OY - OR + 14, 10, OR * 2 - 28); c.fillRect(OX - OR + 14, OY - 5, OR * 2 - 28, 10); c.fillStyle = '#121418'; c.beginPath(); c.arc(OX, OY, 11, 0, 7); c.fill(); c.fillStyle = CU_M; c.beginPath(); c.arc(OX, OY, 5, 0, 7); c.fill();
    c.fillStyle = 'rgba(255,200,170,0.35)'; c.fillRect(OX - 30, OY - 26, 14, 4);
    // caños: de la columna y la tolva a la olla; de la olla al frente (grasa)
    cuBar(c, 90, 66, 44, 8); cuBar(c, 128, 66, 8, 22); cuBar(c, 96, 180, 30, 8); cuBar(c, 120, 166, 8, 22);
    c.fillStyle = '#1d2024'; c.fillRect(202, 120, 38, 16); c.fillStyle = '#9a1a12'; c.fillRect(204, 123, 34, 10);
    // panel de temperatura con luz roja
    c.fillStyle = '#1d2024'; c.fillRect(196, 30, 40, 40); c.fillStyle = '#2f343a'; c.fillRect(199, 33, 34, 34); c.fillStyle = '#ff3b24'; c.fillRect(205, 39, 10, 10); c.fillStyle = '#e0b02a'; c.fillRect(219, 39, 8, 22);
    // puertos: atrás (izquierda) petróleo negro; adelante (derecha) grasa roja; costados litio (gris claro)
    c.fillStyle = '#1d2024'; c.fillRect(0, 108, 18, 40); c.fillStyle = '#121212'; c.fillRect(2, 112, 14, 32); c.fillStyle = '#1d2024'; c.fillRect(238, 108, 18, 40); c.fillStyle = '#c4180f'; c.fillRect(240, 112, 14, 32);
    [[108, 0, 40, 16], [108, 240, 40, 16]].forEach(function (r) { c.fillStyle = '#1d2024'; c.fillRect(r[0], r[1], r[2], r[3]); c.fillStyle = '#aab4c6'; c.fillRect(r[0] + 3, r[1] + 3, r[2] - 6, r[3] - 6); });
    for (var n = 0; n < 160; n++) { c.fillStyle = R() < 0.5 ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.05)'; c.fillRect(12 + R() * 232, 12 + R() * 232, 2, 2); }
  }
  function oilRefinery(c) { var R = lgRand(3103); // 256 = 3 x 3 casillas
    c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(12, 16, 244, 240); c.fillStyle = '#26241f'; c.fillRect(6, 6, 244, 244); c.fillStyle = '#9a968e'; c.fillRect(9, 9, 238, 238);
    // canaleta perimetral y franjas en los puertos
    c.strokeStyle = 'rgba(30,28,25,0.45)'; c.lineWidth = 3; c.strokeRect(20, 20, 216, 216);
    // torres de destilación (vistas desde arriba: anillos con plataforma y barandas)
    [[78, 82, 40], [78, 178, 32]].forEach(function (t) { c.fillStyle = 'rgba(0,0,0,0.35)'; c.beginPath(); c.arc(t[0] + 6, t[1] + 7, t[2] + 4, 0, 7); c.fill(); c.fillStyle = '#1a1e24'; c.beginPath(); c.arc(t[0], t[1], t[2] + 4, 0, 7); c.fill();
      var g = c.createRadialGradient(t[0] - t[2] * 0.3, t[1] - t[2] * 0.3, 2, t[0], t[1], t[2]); g.addColorStop(0, '#e1e6ec'); g.addColorStop(1, '#8b939d'); c.fillStyle = g; c.beginPath(); c.arc(t[0], t[1], t[2], 0, 7); c.fill();
      c.strokeStyle = '#4a5058'; c.lineWidth = 2; c.beginPath(); c.arc(t[0], t[1], t[2] * 0.72, 0, 7); c.stroke(); c.strokeStyle = '#e0b02a'; c.lineWidth = 2; c.beginPath(); c.arc(t[0], t[1], t[2] + 1.5, 0, 7); c.stroke();
      c.fillStyle = '#2a2d31'; c.beginPath(); c.arc(t[0], t[1], t[2] * 0.28, 0, 7); c.fill(); c.fillStyle = CU_M; c.beginPath(); c.arc(t[0], t[1], t[2] * 0.16, 0, 7); c.fill(); });
    // tanque horizontal de caucho/aceite (largo) y caño de cobre
    c.fillStyle = '#1d2024'; c.fillRect(140, 46, 90, 54); var g2 = c.createLinearGradient(0, 48, 0, 98); g2.addColorStop(0, '#555a61'); g2.addColorStop(0.5, '#8a9099'); g2.addColorStop(1, '#3f444a'); c.fillStyle = g2; c.fillRect(143, 49, 84, 48); c.fillStyle = '#2a2d31'; [158, 186, 214].forEach(function (x) { c.fillRect(x, 49, 3, 48); });
    cuBar(c, 118, 70, 24, 8); cuBar(c, 110, 120, 120, 8); cuBar(c, 110, 140, 8, 50); cuBar(c, 214, 120, 8, 60);
    // caja de caucho (prensas) y antorcha
    c.fillStyle = '#1d2024'; c.fillRect(150, 150, 60, 64); c.fillStyle = '#3a3d41'; c.fillRect(153, 153, 54, 58); c.fillStyle = '#171717'; for (var y = 158; y < 206; y += 12) c.fillRect(158, y, 44, 8);
    c.fillStyle = '#1d2024'; c.beginPath(); c.arc(222, 222, 12, 0, 7); c.fill(); c.fillStyle = '#5b636c'; c.beginPath(); c.arc(222, 222, 8, 0, 7); c.fill(); c.fillStyle = '#2a2d31'; c.beginPath(); c.arc(222, 222, 4, 0, 7); c.fill();
    // puertos: atrás (izquierda, entra petróleo, negro) y adelante (derecha, sale gasolina, amarillo); costados: salida de caucho
    c.fillStyle = '#1d2024'; c.fillRect(0, 108, 18, 40); c.fillStyle = '#121212'; c.fillRect(2, 112, 14, 32); c.fillStyle = '#1d2024'; c.fillRect(238, 108, 18, 40); c.fillStyle = '#e0a020'; c.fillRect(240, 112, 14, 32);
    [[108, 0, 40, 16], [108, 240, 40, 16]].forEach(function (r) { c.fillStyle = '#1d2024'; c.fillRect(r[0], r[1], r[2], r[3]); c.fillStyle = '#2b2b2b'; c.fillRect(r[0] + 3, r[1] + 3, r[2] - 6, r[3] - 6); });
    for (var n = 0; n < 160; n++) { c.fillStyle = R() < 0.5 ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.05)'; c.fillRect(12 + R() * 232, 12 + R() * 232, 2, 2); }
  }
  // estación de gasolina por piezas (frente = abajo, +y): piso de cemento, tanque blanco acostado, surtidores, reja amarilla
  function gsFloor(c) { c.fillStyle = '#26241f'; c.fillRect(0, 0, 128, 128); c.fillStyle = '#aaa69d'; c.fillRect(1, 1, 126, 126); c.fillStyle = 'rgba(0,0,0,0.18)'; c.fillRect(0, 0, 128, 2); c.fillRect(0, 0, 2, 128); }
  function gsTank(c, end) { // tramo del tanque cilíndrico acostado a lo largo de x (visto desde arriba: banda con sombreado)
    c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(0, 40, 128, 72); c.fillStyle = '#7d8187'; c.fillRect(0, 26, 128, 76);
    var g = c.createLinearGradient(0, 28, 0, 100); g.addColorStop(0, '#c9ccd0'); g.addColorStop(0.35, '#ffffff'); g.addColorStop(0.75, '#e2e4e6'); g.addColorStop(1, '#a6aaaf'); c.fillStyle = g; c.fillRect(0, 28, 128, 72);
    c.fillStyle = 'rgba(0,0,0,0.12)'; c.fillRect(62, 28, 3, 72);
    if (end) { c.clearRect(96, 0, 32, 128); c.fillStyle = 'rgba(0,0,0,0.3)'; c.beginPath(); c.ellipse(96, 70, 26, 36, 0, -1.6, 1.6); c.fill(); c.fillStyle = '#7d8187'; c.beginPath(); c.ellipse(96, 64, 22, 38, 0, -1.6, 1.6); c.fill(); var g2 = c.createLinearGradient(0, 28, 0, 100); g2.addColorStop(0, '#c9ccd0'); g2.addColorStop(0.35, '#ffffff'); g2.addColorStop(1, '#a6aaaf'); c.fillStyle = g2; c.beginPath(); c.ellipse(96, 64, 20, 36, 0, -1.6, 1.6); c.fill(); }
    // patas
    c.fillStyle = '#3a3d41'; c.fillRect(20, 102, 10, 10); c.fillRect(90, 102, 10, 10); }
  function gsPump(c) { // surtidor de acero con pantalla, manguera negra enrollada y caja
    c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(40, 30, 60, 58); c.fillStyle = '#1d2024'; c.fillRect(34, 22, 60, 58); var g = c.createLinearGradient(34, 0, 94, 0); g.addColorStop(0, '#c3c8cf'); g.addColorStop(0.5, '#eef0f2'); g.addColorStop(1, '#9aa0a8'); c.fillStyle = g; c.fillRect(36, 24, 56, 54);
    c.fillStyle = '#2a3a3e'; c.fillRect(44, 30, 40, 16); c.fillStyle = '#9fe0c8'; c.fillRect(47, 33, 34, 3); c.fillRect(47, 39, 22, 3);
    c.fillStyle = '#7d848d'; c.fillRect(40, 54, 48, 20); c.fillStyle = '#c3cad2'; c.fillRect(42, 56, 44, 4);
    c.strokeStyle = '#111'; c.lineWidth = 5; c.beginPath(); c.moveTo(90, 60); c.bezierCurveTo(120, 70, 118, 108, 88, 108); c.bezierCurveTo(60, 108, 56, 92, 70, 88); c.stroke();
    c.fillStyle = '#c3cad2'; c.fillRect(84, 52, 10, 10); c.fillStyle = '#b02a20'; c.beginPath(); c.arc(22, 100, 8, 0, 7); c.fill(); c.fillStyle = '#5a1410'; c.beginPath(); c.arc(22, 100, 3, 0, 7); c.fill(); }
  function gsFence(c) { // reja amarilla de malla (franja a lo largo de x)
    c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(0, 56, 128, 18); c.fillStyle = '#b88a10'; c.fillRect(0, 50, 128, 16); c.fillStyle = '#f0c030'; c.fillRect(0, 52, 128, 4); c.fillRect(0, 60, 128, 4); c.fillStyle = '#d9a820'; for (var x = 0; x < 128; x += 8) c.fillRect(x, 50, 2, 16); c.fillStyle = '#8a6a0a'; c.fillRect(0, 63, 128, 3); }
  function gsPost(c) { c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(46, 50, 44, 44); c.fillStyle = '#7a5c08'; c.fillRect(40, 40, 44, 44); c.fillStyle = '#f0c030'; c.fillRect(44, 44, 36, 36); c.fillStyle = '#ffe070'; c.fillRect(44, 44, 36, 6); }

  // camión 8x8 de caja abierta (idea de la foto del usuario), visto justo desde arriba; frente hacia +x.
  // Va en una franja de 128 x 74 al centro de la celda (se dibuja en un cuadrado de 1 x 1 para no estirarlo). Color de la pintura según el bioma.
  var TRUCK_PAINT = { W: ['#e6e8e5', '#babdb9', '#8f928e'], B: ['#d3bb8f', '#aa9165', '#7f6a45'], G: ['#66744a', '#4a5534', '#343c24'], N: ['#80858a', '#5c6065', '#404347'], K: ['#45474a', '#2e3032', '#1c1d1f'] };
  function truck8(c, P) {
    var R = lgRand(808), A = P[0], M = P[1], D = P[2], y0 = 27, y1 = 101, cy = 64;
    // ruedas (4 ejes; asoman a los costados) con dibujo
    [16, 31, 87, 103].forEach(function (wx) { [[y0 - 1, 9], [y1 - 8, 9]].forEach(function (q) { c.fillStyle = '#111214'; c.fillRect(wx - 7, q[0], 15, q[1]); c.fillStyle = '#2a2c2f'; for (var t = wx - 6; t < wx + 7; t += 3) c.fillRect(t, q[0] + 1, 1.5, q[1] - 2); }); });
    // chasis
    c.fillStyle = '#1b1c1e'; c.fillRect(4, y0 + 6, 120, y1 - y0 - 12);
    // caja de carga con barandas de tablas
    c.fillStyle = D; c.fillRect(5, y0 + 2, 80, y1 - y0 - 4); c.fillStyle = M; c.fillRect(8, y0 + 5, 74, y1 - y0 - 10);
    c.fillStyle = D; for (var px = 8; px < 82; px += 9) c.fillRect(px, y0 + 9, 1, y1 - y0 - 18); c.fillStyle = 'rgba(255,255,255,0.06)'; for (px = 9; px < 82; px += 9) c.fillRect(px, y0 + 9, 1, y1 - y0 - 18);
    // barandas laterales (de arriba se ven como listones con postes)
    c.fillStyle = A; c.fillRect(5, y0 + 2, 80, 5); c.fillRect(5, y1 - 7, 80, 5); c.fillRect(5, y0 + 2, 4, y1 - y0 - 4);
    c.fillStyle = D; for (px = 7; px < 85; px += 13) { c.fillRect(px, y0 + 1, 4, 7); c.fillRect(px, y1 - 8, 4, 7); }
    c.fillStyle = 'rgba(255,255,255,0.25)'; c.fillRect(5, y0 + 2, 80, 1); c.fillRect(5, y1 - 7, 80, 1);
    c.fillStyle = '#1b1c1e'; c.fillRect(2, y0 + 10, 4, 10); c.fillRect(2, y1 - 20, 4, 10); c.fillStyle = '#b02a20'; c.fillRect(2, y0 + 11, 3, 4); c.fillRect(2, y1 - 15, 3, 4);
    // rueda de repuesto parada detrás de la cabina y escape
    c.fillStyle = '#111214'; c.fillRect(86, cy - 17, 6, 34); c.fillStyle = '#2a2c2f'; for (var ty = cy - 16; ty < cy + 16; ty += 3) c.fillRect(87, ty, 4, 1.5); c.fillStyle = '#5b5f64'; c.fillRect(87.5, cy - 4, 3, 8);
    c.fillStyle = '#1b1c1e'; c.beginPath(); c.arc(89, y0 + 6, 3.2, 0, 7); c.fill(); c.fillStyle = '#3a3d41'; c.beginPath(); c.arc(89, y0 + 6, 1.8, 0, 7); c.fill();
    // cabina de techo plano con escotilla redonda
    c.fillStyle = D; c.fillRect(93, y0 + 1, 31, y1 - y0 - 2); var g = c.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, A); g.addColorStop(1, M); c.fillStyle = g; c.fillRect(95, y0 + 3, 23, y1 - y0 - 6);
    c.fillStyle = 'rgba(0,0,0,0.18)'; c.fillRect(95, y0 + 3, 2, y1 - y0 - 6); c.strokeStyle = D; c.lineWidth = 1; c.strokeRect(99, y0 + 9, 15, y1 - y0 - 18);
    c.fillStyle = D; c.beginPath(); c.arc(106, cy - 8, 6.5, 0, 7); c.fill(); c.fillStyle = M; c.beginPath(); c.arc(106, cy - 8, 5, 0, 7); c.fill(); c.fillStyle = A; c.beginPath(); c.arc(105, cy - 9, 2, 0, 7); c.fill();
    c.fillStyle = D; c.fillRect(102, cy + 6, 9, 6); c.fillStyle = 'rgba(0,0,0,0.35)'; for (var vy = cy + 7; vy < cy + 12; vy += 2) c.fillRect(103, vy, 7, 1);
    // parabrisas al frente, espejos que asoman y focos
    c.fillStyle = '#1e2a33'; c.fillRect(118, y0 + 6, 5, y1 - y0 - 12); c.fillStyle = 'rgba(190,225,255,0.35)'; c.fillRect(119, y0 + 9, 2, 14);
    c.fillStyle = '#1b1c1e'; c.fillRect(112, y0 - 5, 3, 7); c.fillRect(112, y1 - 2, 3, 7); c.fillStyle = '#3a3d41'; c.fillRect(110, y0 - 6, 6, 3); c.fillRect(110, y1 + 3, 6, 3);
    c.fillStyle = '#1b1c1e'; c.fillRect(123, y0 + 3, 4, y1 - y0 - 6); c.fillStyle = '#f2ecd2'; c.fillRect(124, y0 + 5, 3, 6); c.fillRect(124, y1 - 11, 3, 6); c.fillStyle = '#e09a2a'; c.fillRect(124, y0 + 12, 3, 3); c.fillRect(124, y1 - 15, 3, 3);
    // desgaste leve
    for (var n = 0; n < 60; n++) { c.fillStyle = R() < 0.5 ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.06)'; c.fillRect(6 + R() * 116, y0 + 3 + R() * (y1 - y0 - 6), 2, 1); }
  }

  // ---- líquidos: tubo de vidrio con anillos de hierro, bomba de agua de orilla y toma de agua de las grúas ----
  // tubo de vidrio continuo (a lo largo de x): bordes de vidrio, centro casi transparente (el agua se ve adentro), brillo arriba
  function glassArm(c) { c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(0, 42, 128, 52); c.fillStyle = 'rgba(60,86,100,0.95)'; c.fillRect(0, 36, 128, 6); c.fillRect(0, 86, 128, 6); c.fillStyle = 'rgba(190,228,240,0.38)'; c.fillRect(0, 42, 128, 44);
    c.fillStyle = 'rgba(255,255,255,0.8)'; c.fillRect(0, 46, 128, 4); c.fillStyle = 'rgba(255,255,255,0.3)'; c.fillRect(0, 78, 128, 3); }
  function glassKnuckle(c) { c.fillStyle = 'rgba(60,86,100,0.95)'; c.beginPath(); c.arc(64, 64, 32, 0, 7); c.fill(); c.fillStyle = 'rgba(190,228,240,0.45)'; c.beginPath(); c.arc(64, 64, 26, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,0.75)'; c.beginPath(); c.arc(56, 56, 7, 0, 7); c.fill(); }
  function ironBand(c) { c.fillStyle = '#25282c'; c.fillRect(52, 28, 24, 72); c.fillStyle = '#6c7178'; c.fillRect(55, 31, 18, 66); c.fillStyle = '#a3a9b2'; c.fillRect(55, 31, 18, 5); c.fillStyle = '#45494f'; c.fillRect(60, 40, 8, 6); c.fillRect(60, 82, 8, 6); }
  function glassJoint(c) { c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(20, 22, 94, 94); c.fillStyle = '#2a2d31'; c.fillRect(14, 14, 100, 100); c.fillStyle = '#767b84'; c.fillRect(18, 18, 92, 92); c.fillStyle = '#a3a9b2'; c.fillRect(18, 18, 92, 8); c.fillStyle = 'rgba(70,96,110,0.95)'; c.fillRect(34, 34, 60, 60); c.fillStyle = 'rgba(205,238,246,0.7)'; c.fillRect(38, 38, 52, 52); c.fillStyle = 'rgba(255,255,255,0.7)'; c.fillRect(42, 42, 8, 26);
    c.fillStyle = '#45494f'; [[24, 24], [96, 24], [24, 96], [96, 96]].forEach(function (q) { c.fillRect(q[0], q[1], 8, 8); }); }
  function octo(c, cx, cy, r) { var k = r * 0.4142; c.beginPath(); c.moveTo(cx - k, cy - r); c.lineTo(cx + k, cy - r); c.lineTo(cx + r, cy - k); c.lineTo(cx + r, cy + k); c.lineTo(cx + k, cy + r); c.lineTo(cx - k, cy + r); c.lineTo(cx - r, cy + k); c.lineTo(cx - r, cy - k); c.closePath(); }
  // bomba de agua (2 x 2): bloque cuadrado de acero y cemento con esquinas biseladas y bloques de cobre;
  // al centro, la carcasa octogonal con el anillo de agua azul (la parte que trabaja); bocas de hierro al medio de cada lado
  function shorePump(c) { // el agua a la derecha (+x)
    var R = lgRand(311);
    c.fillStyle = '#1d1f22'; c.beginPath(); c.moveTo(18, 2); c.lineTo(238, 2); c.lineTo(254, 18); c.lineTo(254, 238); c.lineTo(238, 254); c.lineTo(18, 254); c.lineTo(2, 238); c.lineTo(2, 18); c.closePath(); c.fill();
    c.save(); c.clip(); slab(c, 6, 6, 244, 244, R); joints(c, 6, 6, 244, 244, 61); c.restore();
    c.fillStyle = '#5b636c'; c.fillRect(10, 10, 236, 8); c.fillRect(10, 238, 236, 8); c.fillRect(10, 10, 8, 236); c.fillRect(238, 10, 8, 236); c.fillStyle = '#8b939d'; c.fillRect(10, 10, 236, 3); c.fillRect(10, 10, 3, 236);
    [[20, 20], [200, 20], [20, 200], [200, 200]].forEach(function (q) { cuBar(c, q[0], q[1], 36, 36); c.fillStyle = '#3a1a0c'; c.fillRect(q[0] + 13, q[1] + 13, 10, 10); });
    // bocas al medio de cada lado: hierro; la de tierra con vidrio, la del agua con rejilla oscura
    [[0, 104, 30, 48, 'v'], [226, 104, 30, 48, 'w'], [104, 0, 48, 30, ''], [104, 226, 48, 30, '']].forEach(function (b) { c.fillStyle = '#25282c'; c.fillRect(b[0], b[1], b[2], b[3]); c.fillStyle = '#6c7178'; c.fillRect(b[0] + 3, b[1] + 3, b[2] - 6, b[3] - 6);
      if (b[4] === 'v') { c.fillStyle = 'rgba(190,228,240,0.7)'; c.fillRect(b[0] + 6, b[1] + 10, b[2] - 12, b[3] - 20); } else if (b[4] === 'w') { c.fillStyle = '#0e1114'; c.fillRect(b[0] + 7, b[1] + 8, b[2] - 14, b[3] - 16); c.fillStyle = '#45494f'; for (var y = b[1] + 12; y < b[1] + b[3] - 10; y += 8) c.fillRect(b[0] + 7, y, b[2] - 14, 3); } else { c.fillStyle = '#45494f'; c.fillRect(b[0] + 10, b[1] + 10, b[2] - 20, b[3] - 20); } });
    // carcasa octogonal: borde de acero, anillo de agua azul, cubo de acero al centro
    c.fillStyle = 'rgba(0,0,0,0.35)'; octo(c, 132, 134, 98); c.fill();
    c.fillStyle = '#25282c'; octo(c, 128, 128, 98); c.fill(); var g = c.createLinearGradient(40, 40, 216, 216); g.addColorStop(0, '#c3cad2'); g.addColorStop(1, '#6c7480'); c.fillStyle = g; octo(c, 128, 128, 92); c.fill();
    c.fillStyle = '#25282c'; octo(c, 128, 128, 74); c.fill();
    var gw = c.createLinearGradient(60, 60, 196, 196); gw.addColorStop(0, '#5aa8ff'); gw.addColorStop(0.5, '#2f74d0'); gw.addColorStop(1, '#1d4f9c'); c.fillStyle = gw; octo(c, 128, 128, 68); c.fill();
    c.fillStyle = 'rgba(200,235,255,0.45)'; c.beginPath(); c.moveTo(90, 66); c.lineTo(150, 66); c.lineTo(150, 74); c.lineTo(90, 74); c.closePath(); c.fill();
    c.fillStyle = '#25282c'; octo(c, 128, 128, 44); c.fill(); var gh = c.createLinearGradient(90, 90, 166, 166); gh.addColorStop(0, '#b4bcc6'); gh.addColorStop(1, '#5f6772'); c.fillStyle = gh; octo(c, 128, 128, 40); c.fill();
    c.fillStyle = '#45494f'; for (var a = 0; a < 8; a++) { var an = (a + 0.5) / 8 * 6.283; c.fillRect(128 + Math.cos(an) * 83 - 4, 128 + Math.sin(an) * 83 - 4, 8, 8); } }
  // aspas del rotor (giran sobre el anillo azul cuando bombea) y la tapa de cobre del centro
  function pumpRotor(c) { c.save(); c.translate(64, 64); for (var k = 0; k < 4; k++) { c.rotate(Math.PI / 2); c.fillStyle = 'rgba(10,30,60,0.55)'; c.fillRect(18, -7, 40, 14); c.fillStyle = 'rgba(160,215,255,0.55)'; c.fillRect(20, -5, 36, 4); } c.restore();
    c.fillStyle = '#25282c'; octo(c, 64, 64, 20); c.fill(); cuBar(c, 50, 50, 28, 28); c.fillStyle = '#3a1a0c'; c.fillRect(60, 60, 8, 8); }
  function craneIntake(c) { c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(22, 24, 92, 92); plate(c, 16, 16, 92, 92, '#b4bcc6', '#79828e'); c.fillStyle = '#2a3a48'; c.fillRect(30, 30, 64, 64); c.fillStyle = 'rgba(80,150,220,0.9)'; c.fillRect(34, 34, 56, 56);
    c.fillStyle = 'rgba(200,235,255,0.6)'; c.fillRect(38, 38, 10, 30); cuRing(c, 62, 62, 20, 7); c.fillStyle = CU_M; c.fillRect(58, 40, 8, 44); c.fillRect(40, 58, 44, 8); c.fillStyle = '#45494f'; [[20, 20], [96, 20], [20, 96], [96, 96]].forEach(function (q) { c.fillRect(q[0], q[1], 8, 8); }); }

  function pipeLeg(c) { c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(20, 24, 96, 96); slab(c, 12, 12, 104, 104, lgRand(77)); c.fillStyle = '#2a2d31'; [[24, 24], [86, 24], [24, 86], [86, 86]].forEach(function (q) { c.fillRect(q[0], q[1], 18, 18); }); c.fillStyle = '#6c7178'; [[26, 26], [88, 26], [26, 88], [88, 88]].forEach(function (q) { c.fillRect(q[0], q[1], 14, 14); });
    c.fillStyle = '#4c5158'; c.fillRect(34, 30, 60, 6); c.fillRect(34, 92, 60, 6); c.fillRect(30, 34, 6, 60); c.fillRect(92, 34, 6, 60); }
  function glassJoint2(c) { c.fillStyle = '#2a2d31'; c.fillRect(38, 38, 52, 52); c.fillStyle = '#767b84'; c.fillRect(41, 41, 46, 46); c.fillStyle = 'rgba(205,238,246,0.8)'; c.fillRect(48, 48, 32, 32); c.fillStyle = 'rgba(255,255,255,0.8)'; c.fillRect(51, 51, 5, 16); }
  function beltLeg(c) { c.fillStyle = '#2a2d31'; c.fillRect(24, 24, 80, 80); c.fillStyle = '#6c7178'; c.fillRect(28, 28, 72, 72); c.fillStyle = '#9aa0a8'; c.fillRect(28, 28, 72, 6); c.fillStyle = '#45494f'; [[34, 40], [86, 40], [34, 86], [86, 86]].forEach(function (q) { c.fillRect(q[0] - 4, q[1] - 4, 8, 8); }); }

  // faro de zona (rehecho): losa de cemento escalonada, torre cuadrada forrada en cobre; nivel 2 suma vigas de hierro, nivel 3 placas de metal
  // faro de zona visto justo desde arriba (256 = 2 x 2 casillas): bloque de cemento escobillado, placas de cobre en las esquinas,
  // franjas de peligro, rejillas, focos al frente y en el centro el zócalo octogonal; la lámpara va aparte (faroLamp). Crece por nivel.
  function octo(c, cx, cy, r) { c.beginPath(); for (var i = 0; i < 8; i++) { var a = (i + 0.5) / 8 * 6.2832; if (i) c.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); else c.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); } c.closePath(); }
  function stripesRect(c, x, y, w, h, sz) { c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.fillStyle = '#232326'; c.fillRect(x, y, w, h); c.fillStyle = '#e0b02a'; for (var k = -Math.ceil(h / sz) - 2; k < Math.ceil(w / sz) + 2; k++) { var x0 = x + k * sz * 2; c.beginPath(); c.moveTo(x0, y + h); c.lineTo(x0 + sz, y + h); c.lineTo(x0 + sz + h, y); c.lineTo(x0 + h, y); c.closePath(); c.fill(); } c.restore(); }
  // material de las piezas del faro por nivel: 1 cobre, 2 hierro (gris con óxido), 3 placas de metal (acero claro)
  var FARO_MAT = { 1: { e: '#2a1a12', a: '#e0905c', m: '#b65a2c', b: '#7d3818', r: '#4a2a18', d: '#3a2012' }, 2: { e: '#1c1d1f', a: '#8d9096', m: '#686b70', b: '#47494d', r: '#2a2c2f', d: '#26282b', rust: 1 }, 3: { e: '#1a1e24', a: '#e3e8ee', m: '#b9c1ca', b: '#8b939d', r: '#4a5058', d: '#5b636c' } };
  function cuPlate(c, x, y, w, h, lv) { var M = FARO_MAT[lv || 1]; c.fillStyle = M.e; c.fillRect(x - 2, y - 2, w + 4, h + 4); var g = c.createLinearGradient(x, y, x + w, y + h); g.addColorStop(0, M.a); g.addColorStop(0.5, M.m); g.addColorStop(1, M.b); c.fillStyle = g; c.fillRect(x, y, w, h);
    if (M.rust) { var Rr = lgRand(x * 13 + y * 3); for (var q = 0; q < 4; q++) { var sx = x + Rr() * w, sy = y + Rr() * h, rr = 4 + Rr() * 9, gg = c.createRadialGradient(sx, sy, 1, sx, sy, rr); gg.addColorStop(0, 'rgba(140,72,32,0.55)'); gg.addColorStop(1, 'rgba(140,72,32,0)'); c.fillStyle = gg; c.fillRect(sx - rr, sy - rr, rr * 2, rr * 2); } c.strokeStyle = 'rgba(130,66,30,0.5)'; c.lineWidth = 1; for (q = 0; q < 3; q++) { c.beginPath(); var vx = x + Rr() * w, vy = y + Rr() * h; c.moveTo(vx, vy); c.lineTo(vx + (Rr() - 0.5) * 14, vy + Rr() * 12); c.stroke(); } }
    if (lv === 3) { c.strokeStyle = 'rgba(40,46,54,0.45)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(x + w / 2, y + 3); c.lineTo(x + w / 2, y + h - 3); c.stroke(); }
    var R = lgRand(x * 7 + y); for (var n = 0; n < w * h / 30; n++) { c.fillStyle = R() < 0.5 ? 'rgba(255,220,190,0.12)' : 'rgba(60,20,5,0.15)'; c.fillRect(x + R() * (w - 2), y + R() * (h - 2), 2, 1); }
    c.fillStyle = 'rgba(255,240,225,0.4)'; c.fillRect(x, y, w, 2); c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(x, y + h - 3, w, 3); c.fillStyle = M.r; [[5, 5], [w - 8, 5], [5, h - 8], [w - 8, h - 8]].forEach(function (q) { c.beginPath(); c.arc(x + q[0] + 1.5, y + q[1] + 1.5, 2.4, 0, 7); c.fill(); }); }
  function grille(c, x, y, w, h) { c.fillStyle = '#1d2024'; c.fillRect(x, y, w, h); c.fillStyle = '#6c737c'; c.fillRect(x + 2, y + 2, w - 4, h - 4); c.fillStyle = '#25282c'; for (var yy = y + 5; yy < y + h - 4; yy += 5) c.fillRect(x + 4, yy, w - 8, 2); }
  function lampBox(c, x, y) { c.fillStyle = '#1d2024'; c.fillRect(x, y, 22, 14); c.fillStyle = '#6c737c'; c.fillRect(x + 2, y + 2, 18, 10); c.fillStyle = '#fff6d8'; c.fillRect(x + 5, y + 4, 12, 6); }
  function faroBase(c, lv, col) {
    var R = lgRand(4401 + lv), Z = 256;
    c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(14, 18, 240, 236);
    // bloque de cemento con escalones en las esquinas
    c.fillStyle = '#26241f'; c.fillRect(8, 8, 240, 240); brushConcrete(c, '#9a968e', R, { x: 11, y: 11, w: 234, h: 234, spots: 4, joint: false });
    c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(11, 236, 234, 9); c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(11, 11, 234, 4);
    c.strokeStyle = 'rgba(30,28,25,0.45)'; c.lineWidth = 2; c.strokeRect(30, 30, 196, 196); c.beginPath(); c.moveTo(128, 30); c.lineTo(128, 52); c.moveTo(128, 204); c.lineTo(128, 226); c.moveTo(30, 128); c.lineTo(52, 128); c.moveTo(204, 128); c.lineTo(226, 128); c.stroke();
    // franjas de peligro a los lados y arriba/abajo
    stripesRect(c, 38, 70, 10, 116, 6); stripesRect(c, 208, 70, 10, 116, 6); stripesRect(c, 70, 38, 116, 8, 6); stripesRect(c, 70, 210, 116, 8, 6);
    // rejillas y focos
    grille(c, 84, 52, 34, 14); grille(c, 138, 52, 34, 14); grille(c, 84, 190, 34, 14); grille(c, 138, 190, 34, 14); lampBox(c, 44, 222); lampBox(c, 190, 222);
    // placas de cobre en las esquinas (más grandes en cada nivel)
    var cp = lv === 1 ? 44 : lv === 2 ? 50 : 54; [[12, 12], [244 - cp, 12], [12, 244 - cp], [244 - cp, 244 - cp]].forEach(function (q) { cuPlate(c, q[0], q[1], cp, cp, lv); });
    if (lv >= 2) { // nivel 2: refuerzo de acero en los costados con pernos y focos de costado
      [[0, 96, 12, 64], [244, 96, 12, 64], [96, 0, 64, 12], [96, 244, 64, 12]].forEach(function (r) { treadPlate(c, lgRand(r[0] + r[1]), { x: r[0], y: r[1], w: r[2], h: r[3], paint: '#7a827c', cell: 8, rust: 1 }); c.strokeStyle = '#1d2024'; c.lineWidth = 2; c.strokeRect(r[0] + 1, r[1] + 1, r[2] - 2, r[3] - 2); });
      lampBox(c, 44, 20); lampBox(c, 190, 20); }
    if (lv === 2) { // nivel 2: anillo de chapa estriada alrededor del zócalo, con pernos
      c.fillStyle = '#1a1e24'; octo(c, 128, 128, 90); c.fill(); c.save(); octo(c, 128, 128, 87); c.clip(); treadPlate(c, lgRand(222), { x: 40, y: 40, w: 176, h: 176, paint: '#6f7872', cell: 12, rust: 3 }); c.restore();
      c.fillStyle = '#2a2d31'; for (var i2 = 0; i2 < 8; i2++) { var a4 = i2 / 8 * 6.2832; c.beginPath(); c.arc(128 + Math.cos(a4) * 82, 128 + Math.sin(a4) * 82, 3, 0, 7); c.fill(); } }
    if (lv >= 3) { // nivel 3: placas de metal en anillo y contrafuertes diagonales
      c.fillStyle = '#1a1e24'; octo(c, 128, 128, 96); c.fill(); var g = c.createLinearGradient(40, 40, 216, 216); g.addColorStop(0, '#cdd4dc'); g.addColorStop(1, '#8b939d'); c.fillStyle = g; octo(c, 128, 128, 92); c.fill();
      c.strokeStyle = 'rgba(30,34,40,0.5)'; c.lineWidth = 2; for (var i = 0; i < 8; i++) { var a = i / 8 * 6.2832; c.beginPath(); c.moveTo(128 + Math.cos(a) * 66, 128 + Math.sin(a) * 66); c.lineTo(128 + Math.cos(a) * 92, 128 + Math.sin(a) * 92); c.stroke(); }
      c.fillStyle = '#3a4048'; for (i = 0; i < 16; i++) { var a2 = (i + 0.5) / 16 * 6.2832; c.beginPath(); c.arc(128 + Math.cos(a2) * 84, 128 + Math.sin(a2) * 84, 2.6, 0, 7); c.fill(); } }
    // zócalo octogonal de cemento con anillo oscuro (la lámpara de cobre va encima)
    var r0 = lv === 1 ? 70 : lv === 2 ? 74 : 70; c.fillStyle = '#1d1f22'; octo(c, 128, 128, r0 + 4); c.fill(); c.save(); octo(c, 128, 128, r0); c.clip(); brushConcrete(c, '#8c8880', R, { x: 128 - r0, y: 128 - r0, w: r0 * 2, h: r0 * 2, spots: 1, joint: false }); c.restore();
    c.fillStyle = '#2a2d31'; octo(c, 128, 128, 54); c.fill(); c.fillStyle = '#3c4148'; octo(c, 128, 128, 50); c.fill();
    if (lv >= 2) { c.strokeStyle = '#1d1f22'; c.lineWidth = 3; octo(c, 128, 128, r0 - 6); c.stroke(); c.fillStyle = '#5b6168'; for (var j = 0; j < 8; j++) { var a3 = j / 8 * 6.2832; c.fillRect(128 + Math.cos(a3) * (r0 - 12) - 3, 128 + Math.sin(a3) * (r0 - 12) - 3, 6, 6); } }
  }
  // cabeza del faro: caja de cobre con ventanas de vidrio por los 4 lados; la luz del color de la facción gira adentro
  function faroLamp(c, col, lv) { var M = FARO_MAT[lv || 1]; // anillo octogonal de cobre por segmentos con la luz ámbar al centro; la antena desde arriba es solo una tapa redonda
    c.fillStyle = 'rgba(0,0,0,0.35)'; octo(c, 68, 70, 56); c.fill(); c.fillStyle = M.e; octo(c, 64, 64, 58); c.fill();
    for (var i = 0; i < 8; i++) { var a0 = (i + 0.5) / 8 * 6.2832, a1 = (i + 1.5) / 8 * 6.2832, g = c.createLinearGradient(64 + Math.cos(a0) * 56, 64 + Math.sin(a0) * 56, 64, 64); g.addColorStop(0, M.a); g.addColorStop(1, M.b);
      c.fillStyle = g; c.beginPath(); c.moveTo(64 + Math.cos(a0) * 55, 64 + Math.sin(a0) * 55); c.lineTo(64 + Math.cos(a1) * 55, 64 + Math.sin(a1) * 55); c.lineTo(64 + Math.cos(a1) * 36, 64 + Math.sin(a1) * 36); c.lineTo(64 + Math.cos(a0) * 36, 64 + Math.sin(a0) * 36); c.closePath(); c.fill();
      c.strokeStyle = M.d; c.lineWidth = 2; c.stroke(); c.fillStyle = M.r; var am = (i + 1) / 8 * 6.2832; c.beginPath(); c.arc(64 + Math.cos(am - 0.39) * 46, 64 + Math.sin(am - 0.39) * 46, 2, 0, 7); c.fill(); }
    c.fillStyle = '#1d1f22'; octo(c, 64, 64, 36); c.fill(); var gl = c.createRadialGradient(60, 58, 2, 64, 64, 32); gl.addColorStop(0, '#fffbe6'); gl.addColorStop(0.35, '#ffd257'); gl.addColorStop(0.8, '#e08a1c'); gl.addColorStop(1, '#7a3c0c'); c.fillStyle = gl; octo(c, 64, 64, 32); c.fill();
    c.strokeStyle = 'rgba(60,40,20,0.6)'; c.lineWidth = 2; c.beginPath(); c.moveTo(34, 64); c.lineTo(94, 64); c.moveTo(64, 34); c.lineTo(64, 94); c.stroke();
    c.fillStyle = '#25282c'; c.beginPath(); c.arc(64, 64, 9, 0, 7); c.fill(); c.fillStyle = '#7d848d'; c.beginPath(); c.arc(64, 64, 7, 0, 7); c.fill(); c.fillStyle = M.a; c.beginPath(); c.arc(63, 63, 3.5, 0, 7); c.fill();
    if (M.rust) { var Rl = lgRand(91); for (var q = 0; q < 5; q++) { var ra = Rl() * 6.283, rd = 40 + Rl() * 12, sx = 64 + Math.cos(ra) * rd, sy = 64 + Math.sin(ra) * rd, gg = c.createRadialGradient(sx, sy, 1, sx, sy, 7); gg.addColorStop(0, 'rgba(140,72,32,0.6)'); gg.addColorStop(1, 'rgba(140,72,32,0)'); c.fillStyle = gg; c.fillRect(sx - 7, sy - 7, 14, 14); } } }
  // haz de luz que gira (cuña suave)
  function faroBeam(c) { var g = c.createRadialGradient(64, 64, 4, 64, 64, 64); g.addColorStop(0, 'rgba(255,220,140,0.9)'); g.addColorStop(1, 'rgba(255,200,100,0)'); c.fillStyle = g; c.beginPath(); c.moveTo(64, 64); c.arc(64, 64, 64, -0.32, 0.32); c.closePath(); c.fill(); }


  // charco de un tubo abierto (dos formas): mancha de agua irregular con borde mojado y brillos
  function spillPuddle(c, seed) { var R = lgRand(seed), pts = []; for (var i = 0; i < 14; i++) { var a = i / 14 * 6.283, r = 40 + R() * 18; pts.push([64 + Math.cos(a) * r, 64 + Math.sin(a) * r * 0.86]); }
    function poly(dx, dy, k) { c.beginPath(); pts.forEach(function (p, i) { var x = 64 + (p[0] - 64) * k + dx, y = 64 + (p[1] - 64) * k + dy; if (i) c.lineTo(x, y); else c.moveTo(x, y); }); c.closePath(); }
    c.fillStyle = 'rgba(30,26,22,0.45)'; poly(0, 0, 1.08); c.fill(); c.fillStyle = 'rgba(52,104,160,0.92)'; poly(0, 0, 1); c.fill(); c.fillStyle = 'rgba(80,140,200,0.9)'; poly(-2, -2, 0.82); c.fill();
    c.fillStyle = 'rgba(210,235,255,0.55)'; c.fillRect(40, 44, 26, 5); c.fillRect(46, 54, 12, 4); c.fillStyle = 'rgba(255,255,255,0.25)'; c.fillRect(70, 76, 18, 3); }

  // ---- almacén por piezas (techo de chapa de lejos, interior de cerca) ----
  function whRoof(c) { var R = lgRand(733); c.fillStyle = '#58606c'; c.fillRect(0, 0, 128, 128); for (var x = 0; x < 128; x += 8) { c.fillStyle = '#6c7582'; c.fillRect(x, 0, 4, 128); c.fillStyle = '#4a515c'; c.fillRect(x + 4, 0, 2, 128); c.fillStyle = 'rgba(255,255,255,0.12)'; c.fillRect(x, 0, 1, 128); }
    for (var n = 0; n < 9; n++) { var rx = Math.floor(R() * 16) * 8, ry = R() * 100, rl = 10 + R() * 30; c.fillStyle = 'rgba(140,80,40,' + (0.08 + R() * 0.12) + ')'; c.fillRect(rx + 1, ry, 4, rl); } }
  function whSeam(c) { c.fillStyle = '#2a2d31'; c.fillRect(0, 34, 128, 60); c.fillStyle = '#9aa0a8'; c.fillRect(0, 38, 128, 52); c.fillStyle = '#c3c8cf'; c.fillRect(0, 38, 128, 6); c.fillStyle = '#6c7178'; for (var x = 4; x < 128; x += 16) c.fillRect(x, 44, 10, 40); }
  function whVent(c) { c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(10, 18, 116, 100); c.fillStyle = '#25282c'; c.fillRect(4, 10, 116, 100); c.fillStyle = '#9aa0a8'; c.fillRect(8, 14, 108, 92); c.fillStyle = '#1d2024'; c.fillRect(18, 24, 88, 72); c.fillStyle = '#7d838c'; for (var y = 28; y < 92; y += 11) c.fillRect(20, y, 84, 6); }
  function whAC(c) { c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(8, 16, 120, 104); c.fillStyle = '#25282c'; c.fillRect(2, 8, 120, 104); var g = c.createLinearGradient(0, 10, 0, 110); g.addColorStop(0, '#c7ccd2'); g.addColorStop(1, '#8e959e'); c.fillStyle = g; c.fillRect(5, 11, 114, 98);
    c.fillStyle = '#1d2024'; c.beginPath(); c.arc(86, 60, 28, 0, 7); c.fill(); c.fillStyle = '#4b525b'; c.beginPath(); c.arc(86, 60, 24, 0, 7); c.fill(); c.strokeStyle = '#1d2024'; c.lineWidth = 4; for (var k = 0; k < 6; k++) { var a = k / 6 * 6.283; c.beginPath(); c.moveTo(86, 60); c.lineTo(86 + Math.cos(a) * 22, 60 + Math.sin(a) * 22); c.stroke(); }
    c.fillStyle = '#6c7178'; for (var y = 26; y < 96; y += 10) c.fillRect(16, y, 36, 4); }
  function whHatch(c) { c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(26, 30, 84, 84); c.fillStyle = '#25282c'; c.fillRect(20, 22, 84, 84); c.fillStyle = '#8e959e'; c.fillRect(24, 26, 76, 76); c.fillStyle = '#b4bac2'; c.fillRect(32, 34, 60, 50); c.fillStyle = '#6c7178'; c.fillRect(32, 84, 60, 10); }
  function whWall(c) { var R = lgRand(91); c.fillStyle = '#2a2826'; c.fillRect(0, 0, 128, 128); c.fillStyle = '#c4c0b7'; c.fillRect(0, 6, 128, 116); var g = c.createLinearGradient(0, 6, 0, 122); g.addColorStop(0, 'rgba(255,255,255,0.18)'); g.addColorStop(1, 'rgba(0,0,0,0.16)'); c.fillStyle = g; c.fillRect(0, 6, 128, 116);
    c.fillStyle = 'rgba(255,255,255,0.3)'; c.fillRect(0, 6, 128, 8); c.fillStyle = 'rgba(0,0,0,0.22)'; c.fillRect(0, 110, 128, 12); c.fillStyle = 'rgba(30,28,25,0.35)'; c.fillRect(63, 6, 2, 116); }
  function whPost(c) { var R = lgRand(17); c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(14, 18, 110, 110); c.fillStyle = '#2a2826'; c.fillRect(6, 6, 116, 116); c.fillStyle = '#c9c5bc'; c.fillRect(10, 10, 108, 108); c.fillStyle = 'rgba(255,255,255,0.25)'; c.fillRect(10, 10, 108, 10); c.fillStyle = 'rgba(0,0,0,0.18)'; c.fillRect(10, 106, 108, 12); c.fillStyle = 'rgba(30,28,25,0.3)'; c.strokeStyle = 'rgba(30,28,25,0.35)'; c.lineWidth = 2; c.strokeRect(30, 30, 68, 68); c.fillStyle = 'rgba(255,255,255,0.12)'; c.fillRect(31, 31, 66, 6); }
  function whDoor(c) { c.fillStyle = '#1d2024'; c.fillRect(0, 0, 128, 128); c.fillStyle = '#5b636c'; c.fillRect(0, 6, 128, 116); c.fillStyle = '#3c434c'; for (var y = 10; y < 120; y += 9) c.fillRect(0, y, 128, 4); c.fillStyle = 'rgba(255,255,255,0.15)'; c.fillRect(0, 6, 128, 4); }
  function whApron(c) { c.fillStyle = '#1d2024'; c.fillRect(0, 0, 128, 128); treadPlate(c, lgRand(55), { x: 0, y: 0, w: 128, h: 128, paint: '#59625d', cell: 14 });
    [[6, 10], [100, 10]].forEach(function (q) { c.fillStyle = '#25282c'; c.fillRect(q[0], q[1], 22, 22); c.fillStyle = '#f5eec8'; c.fillRect(q[0] + 4, q[1] + 4, 14, 14); c.fillStyle = 'rgba(255,255,255,0.8)'; c.fillRect(q[0] + 6, q[1] + 6, 6, 4); }); c.fillStyle = 'rgba(0,0,0,0.18)'; c.fillRect(0, 0, 128, 6); }
  function whFloor(c, k) { var R = lgRand(201 + k * 37); brushConcrete(c, '#7b776f', R, { spots: 2 + k * 2 });
    if (k === 1) { var sx = 40 + R() * 40, sy = 40 + R() * 40; c.fillStyle = 'rgba(30,28,25,0.16)'; for (var b = 0; b < 5; b++) c.fillRect(sx + (R() - 0.5) * 30, sy + (R() - 0.5) * 24, 14 + R() * 14, 10 + R() * 12); } if (k === 2) { c.fillStyle = 'rgba(120,70,30,0.22)'; c.fillRect(30 + R() * 60, 30 + R() * 60, 8, 6); c.fillRect(40 + R() * 40, 60 + R() * 40, 5, 5); } }
  function whLamp(c) { c.fillStyle = '#25282c'; c.fillRect(24, 48, 80, 32); c.fillStyle = '#9aa0a8'; c.fillRect(27, 51, 74, 26); c.fillStyle = '#f5eec8'; c.fillRect(34, 57, 60, 14); }

  // ---- nave de carga (zona de carga): piso de hormigón con grietas, franjas amarillas, bolardos, murete, techo plano ----
  function crackLines(c, R, n, col) { c.strokeStyle = col; c.lineWidth = 1.2; c.lineJoin = 'round';
    function walk(x, y, ang, len, depth) { c.beginPath(); c.moveTo(x, y); for (var s2 = 0; s2 < len; s2++) { ang += (R() - 0.5) * 1.1; x += Math.cos(ang) * (6 + R() * 6); y += Math.sin(ang) * (6 + R() * 6); c.lineTo(x, y); if (depth < 2 && R() < 0.22) { c.stroke(); walk(x, y, ang + (R() < 0.5 ? 1.2 : -1.2), 2 + Math.floor(R() * 3), depth + 1); c.beginPath(); c.moveTo(x, y); } } c.stroke(); }
    for (var i = 0; i < n; i++) walk(14 + R() * 100, 14 + R() * 100, R() * 6.283, 5 + Math.floor(R() * 4), 0); }
  function concrete(c, base, R, spots) { c.fillStyle = base; c.fillRect(0, 0, 128, 128); for (var n = 0; n < 220; n++) { c.fillStyle = R() < 0.5 ? 'rgba(0,0,0,0.07)' : 'rgba(255,255,255,0.06)'; c.fillRect(R() * 127, R() * 127, 2, 2); }
    for (var m = 0; m < spots; m++) { var sx = R() * 128, sy = R() * 128, r = 10 + R() * 20, g = c.createRadialGradient(sx, sy, 1, sx, sy, r); g.addColorStop(0, 'rgba(30,30,28,0.16)'); g.addColorStop(1, 'rgba(30,30,28,0)'); c.fillStyle = g; c.fillRect(sx - r, sy - r, r * 2, r * 2); } }
  // cemento escobillado (idea de la textura de referencia): losa por casilla con junta, rayas finas de escoba y manchas, pintado del color que se pida
  function brushConcrete(c, base, R, o) { o = o || {}; var w = o.w || 128, hh = o.h || 128, x0 = o.x || 0, y0 = o.y || 0;
    c.fillStyle = base; c.fillRect(x0, y0, w, hh);
    for (var m = 0; m < (o.spots || 3); m++) { var sx = x0 + R() * w, sy = y0 + R() * hh, r = 14 + R() * 26, g = c.createRadialGradient(sx, sy, 1, sx, sy, r); g.addColorStop(0, R() < 0.6 ? 'rgba(40,36,30,0.12)' : 'rgba(255,250,240,0.07)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(sx - r, sy - r, r * 2, r * 2); }
    var vert = !!o.vert; for (var t = 2; t < (vert ? w : hh); t += 3) { var a = 0.03 + R() * 0.05; c.fillStyle = R() < 0.5 ? 'rgba(0,0,0,' + a + ')' : 'rgba(255,255,255,' + a * 0.9 + ')'; var st = R() * 30, ln = (vert ? hh : w) - st - R() * 30; if (vert) c.fillRect(x0 + t, y0 + st, 1, ln); else c.fillRect(x0 + st, y0 + t, ln, 1); }
    for (var n = 0; n < w * hh / 90; n++) { c.fillStyle = R() < 0.5 ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.06)'; c.fillRect(x0 + R() * (w - 2), y0 + R() * (hh - 2), 1 + (R() < 0.3 ? 1 : 0), 1); }
    if (o.joint !== false) { c.fillStyle = 'rgba(25,23,20,0.35)'; c.fillRect(x0, y0, w, 2); c.fillRect(x0, y0, 2, hh); c.fillStyle = 'rgba(255,255,255,0.10)'; c.fillRect(x0, y0 + 2, w, 1); c.fillRect(x0 + 2, y0, 1, hh); } }
  // chapa de acero estriada (idea de la textura de referencia): rombos alargados en pares cruzados, pintura gastada con óxido
  function treadPlate(c, R, o) { o = o || {}; var w = o.w || 128, hh = o.h || 128, x0 = o.x || 0, y0 = o.y || 0, paint = o.paint || '#5f6b63', cell = o.cell || 16;
    c.save(); c.beginPath(); c.rect(x0, y0, w, hh); c.clip(); c.fillStyle = paint; c.fillRect(x0, y0, w, hh);
    for (var m = 0; m < (o.rust === undefined ? 5 : o.rust); m++) { var sx = x0 + R() * w, sy = y0 + R() * hh, r = 8 + R() * 22, g = c.createRadialGradient(sx, sy, 1, sx, sy, r); g.addColorStop(0, 'rgba(110,62,30,0.45)'); g.addColorStop(1, 'rgba(110,62,30,0)'); c.fillStyle = g; c.fillRect(sx - r, sy - r, r * 2, r * 2); }
    for (var n = 0; n < w * hh / 40; n++) { c.fillStyle = R() < 0.5 ? 'rgba(80,45,22,0.25)' : 'rgba(0,0,0,0.12)'; c.fillRect(x0 + R() * w, y0 + R() * hh, 1.5, 1.5); }
    for (var j = -1; j <= hh / cell; j++) for (var i = -1; i <= w / cell; i++) { var cx = x0 + i * cell + cell / 2, cy = y0 + j * cell + cell / 2, ang = (i + j) % 2 ? Math.PI / 4 : -Math.PI / 4;
      c.save(); c.translate(cx, cy); c.rotate(ang); c.fillStyle = 'rgba(0,0,0,0.45)'; c.beginPath(); c.ellipse(1, 1, cell * 0.42, cell * 0.11, 0, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,0.28)'; c.beginPath(); c.ellipse(-0.6, -0.6, cell * 0.4, cell * 0.09, 0, 0, 7); c.fill(); c.fillStyle = paint; c.beginPath(); c.ellipse(0, 0, cell * 0.36, cell * 0.07, 0, 0, 7); c.fill(); c.restore(); }
    c.restore(); }
  function czFloor(c, k, dark) { var R = lgRand(401 + k * 53 + (dark ? 7 : 0)); brushConcrete(c, dark ? '#6d6a65' : '#8f8b84', R, { spots: k === 1 ? 5 : 3 }); if (k) crackLines(c, R, k === 1 ? 2 : 1, 'rgba(40,38,34,0.35)'); }
  // franja de peligro amarilla y negra (gastada); se estira a 1 x 0.14, por eso las franjas van casi verticales
  function czStripe(c) { // un período de franja a 45° que se repite sin cortes: se dibuja en cuadritos sin estirar (nítido)
    c.fillStyle = '#232326'; c.fillRect(0, 0, 128, 128); c.fillStyle = '#e3b22a';
    c.beginPath(); c.moveTo(0, 0); c.lineTo(64, 0); c.lineTo(0, 64); c.closePath(); c.fill(); c.beginPath(); c.moveTo(128, 0); c.lineTo(128, 64); c.lineTo(64, 128); c.lineTo(0, 128); c.closePath(); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.12)'; c.beginPath(); c.moveTo(0, 0); c.lineTo(10, 0); c.lineTo(0, 10); c.closePath(); c.fill(); c.beginPath(); c.moveTo(128, 0); c.lineTo(128, 10); c.lineTo(10, 128); c.lineTo(0, 128); c.closePath(); c.fill(); }
  function czBollard(c) { c.fillStyle = 'rgba(0,0,0,0.35)'; c.beginPath(); c.arc(72, 74, 40, 0, 7); c.fill(); c.fillStyle = '#2a2622'; c.beginPath(); c.arc(64, 64, 40, 0, 7); c.fill(); var g = c.createRadialGradient(54, 52, 4, 64, 64, 36); g.addColorStop(0, '#ffe27a'); g.addColorStop(0.6, '#e2b22c'); g.addColorStop(1, '#a87a14'); c.fillStyle = g; c.beginPath(); c.arc(64, 64, 35, 0, 7); c.fill(); c.fillStyle = '#2a2622'; c.beginPath(); c.arc(64, 64, 22, 0, 7); c.fill(); c.fillStyle = '#d9a828'; c.beginPath(); c.arc(64, 64, 18, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,0.5)'; c.fillRect(48, 46, 10, 6); }
  function czLowWall(c) { c.fillStyle = '#2a2826'; c.fillRect(0, 0, 128, 128); c.fillStyle = '#8a8780'; c.fillRect(0, 10, 128, 108); c.fillStyle = 'rgba(255,255,255,0.22)'; c.fillRect(0, 10, 128, 16); c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(0, 98, 128, 20); c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(63, 10, 2, 108); }
  function czRamp(c) { c.fillStyle = '#1d2024'; c.fillRect(0, 0, 128, 128); treadPlate(c, lgRand(808), { x: 0, y: 6, w: 128, h: 116, paint: '#4d5753', cell: 14 }); c.fillStyle = 'rgba(255,255,255,0.14)'; c.fillRect(0, 6, 128, 3); c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(0, 116, 128, 6);
  }
  function czRoof(c, k) { var R = lgRand(611 + k * 41); brushConcrete(c, '#827f79', R, { spots: 4 + k * 2, vert: true }); if (k) crackLines(c, R, 1, 'rgba(45,42,38,0.35)'); }
  function czBeam(c) { c.fillStyle = '#2a2826'; c.fillRect(0, 0, 128, 128); var g = c.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, '#d2cfc7'); g.addColorStop(1, '#9f9b93'); c.fillStyle = g; c.fillRect(0, 12, 128, 104); c.fillStyle = 'rgba(255,255,255,0.3)'; c.fillRect(0, 12, 128, 14); c.fillStyle = 'rgba(0,0,0,0.2)'; c.fillRect(0, 96, 128, 20); }
  function czCap(c) { c.fillStyle = 'rgba(0,0,0,0.35)'; c.beginPath(); c.arc(74, 76, 44, 0, 7); c.fill(); c.fillStyle = '#25282c'; c.beginPath(); c.arc(64, 64, 44, 0, 7); c.fill(); c.fillStyle = '#5b626b'; c.beginPath(); c.arc(64, 64, 40, 0, 7); c.fill(); c.fillStyle = '#25282c'; c.beginPath(); c.arc(64, 64, 26, 0, 7); c.fill(); var g = c.createRadialGradient(56, 54, 2, 64, 64, 24); g.addColorStop(0, '#b9c0c8'); g.addColorStop(1, '#6c737c'); c.fillStyle = g; c.beginPath(); c.arc(64, 64, 22, 0, 7); c.fill(); c.fillStyle = '#3a4048'; c.beginPath(); c.arc(64, 64, 6, 0, 7); c.fill(); }
  function czClamp(c) { c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(30, 26, 80, 96); c.fillStyle = '#25282c'; c.fillRect(22, 18, 84, 92); c.fillStyle = '#6c737c'; c.fillRect(26, 22, 76, 84); c.fillStyle = '#25282c'; c.fillRect(38, 30, 52, 68); c.fillStyle = '#8e959e'; for (var y = 36; y < 96; y += 14) c.fillRect(38, y, 52, 6); }
  // cargador de metal: tramo de brazo con rieles laterales y rodillos (a lo largo de +x) y la punta con franjas
  function czArm(c) { c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(0, 22, 128, 92); c.fillStyle = '#1d2024'; c.fillRect(0, 14, 128, 100); c.fillStyle = '#3c434c'; c.fillRect(0, 34, 128, 60); c.fillStyle = '#7d848d'; for (var x = 4; x < 128; x += 16) { c.fillRect(x, 36, 10, 56); c.fillStyle = '#a5acb5'; c.fillRect(x, 36, 3, 56); c.fillStyle = '#7d848d'; }
    c.fillStyle = '#1a1e24'; c.fillRect(0, 14, 128, 20); c.fillRect(0, 94, 128, 20); treadPlate(c, lgRand(57), { x: 0, y: 16, w: 128, h: 16, paint: '#7a827c', cell: 8, rust: 2 }); treadPlate(c, lgRand(58), { x: 0, y: 96, w: 128, h: 16, paint: '#7a827c', cell: 8, rust: 2 }); c.fillStyle = 'rgba(255,255,255,0.3)'; c.fillRect(0, 16, 128, 1); c.fillRect(0, 96, 128, 1); }
  // techo del cargador (chapa ondulada de metal, cenital): tapa lo que pasa por adentro
  function czRoof(c) { var R = lgRand(61); c.fillStyle = '#1a1e24'; c.fillRect(0, 12, 128, 104); c.fillStyle = '#5c646d'; c.fillRect(0, 18, 128, 92);
    for (var y = 20; y < 108; y += 8) { c.fillStyle = '#7b848e'; c.fillRect(0, y, 128, 3); c.fillStyle = '#4a5159'; c.fillRect(0, y + 5, 128, 2); }
    c.fillStyle = 'rgba(255,255,255,0.10)'; c.fillRect(0, 18, 128, 40);
    c.fillStyle = '#2b3036'; for (var x = 0; x < 128; x += 32) c.fillRect(x, 18, 2, 92);
    for (var k = 0; k < 6; k++) { c.fillStyle = 'rgba(120,70,35,' + (0.10 + R() * 0.12) + ')'; c.fillRect(R() * 120, 20 + R() * 84, 4 + R() * 8, 2 + R() * 3); }
    c.fillStyle = '#9aa2ab'; [[6, 22], [6, 102], [70, 22], [70, 102], [38, 22], [38, 102], [102, 22], [102, 102]].forEach(function (b) { c.fillRect(b[0], b[1], 3, 3); });
    c.fillStyle = 'rgba(255,255,255,0.28)'; c.fillRect(0, 18, 128, 1); }
  // container visto desde arriba: banda larga (todo el ancho, media altura) en gris claro para teñir, techo ondulado, puertas con trabas en un extremo
  function containerTop(c) { c.fillStyle = 'rgba(0,0,0,0)'; c.fillStyle = '#2a2c30'; c.fillRect(2, 34, 124, 60); c.fillStyle = '#e6e8ea'; c.fillRect(5, 37, 118, 54);
    for (var x = 9; x < 112; x += 6) { c.fillStyle = 'rgba(0,0,0,0.16)'; c.fillRect(x, 38, 2, 52); c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(x + 2, 38, 1, 52); }
    c.fillStyle = '#b9bcc0'; c.fillRect(112, 37, 11, 54); c.fillStyle = '#6f7378'; c.fillRect(115, 40, 2, 48); c.fillRect(119, 40, 2, 48); c.fillStyle = '#4b4e52'; c.fillRect(113, 50, 9, 2); c.fillRect(113, 76, 9, 2);
    c.fillStyle = '#8a8e93'; [[6, 38], [6, 86], [119, 38], [119, 86]].forEach(function (p) { c.fillRect(p[0], p[1], 4, 4); }); c.fillStyle = 'rgba(255,255,255,0.4)'; c.fillRect(5, 37, 118, 2); }

  // ===== puerto =====
  // muelle: losas de cemento escobillado con juntas
  function pierTile(c) { var R = lgRand(811); brushConcrete(c, '#8c8880', R, { spots: 3 }); c.fillStyle = 'rgba(0,0,0,0.22)'; c.fillRect(0, 62, 128, 3); c.fillRect(62, 0, 3, 128); c.fillStyle = 'rgba(255,255,255,0.12)'; c.fillRect(0, 65, 128, 1); c.fillRect(65, 0, 1, 128); }
  // bita de amarre: hongo de fierro negro
  function bollard(c) { c.fillStyle = 'rgba(0,0,0,0.35)'; c.beginPath(); c.arc(70, 72, 40, 0, 7); c.fill(); c.fillStyle = '#1e2024'; c.beginPath(); c.arc(64, 64, 40, 0, 7); c.fill(); c.fillStyle = '#3c4048'; c.beginPath(); c.arc(64, 64, 30, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,0.25)'; c.beginPath(); c.arc(56, 56, 12, 0, 7); c.fill(); }
  // base de la grúa pluma (3 x 3): losa de cemento, cuatro patas y la torre de reticulado amarilla al centro
  function plumaBase(c) { var R = lgRand(821); brushConcrete(c, '#83807a', R, { spots: 2 }); c.fillStyle = '#2a2b2e'; c.fillRect(2, 2, 124, 3); c.fillRect(2, 123, 124, 3); c.fillRect(2, 2, 3, 124); c.fillRect(123, 2, 3, 124);
    [[22, 22], [106, 22], [22, 106], [106, 106]].forEach(function (p) { c.fillStyle = '#1e1f22'; c.fillRect(p[0] - 9, p[1] - 9, 18, 18); c.fillStyle = '#6c7178'; c.fillRect(p[0] - 6, p[1] - 6, 12, 12); c.strokeStyle = '#d8a42a'; c.lineWidth = 5; c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(64 + (p[0] - 64) * 0.3, 64 + (p[1] - 64) * 0.3); c.stroke(); });
    c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(46, 48, 40, 40); c.fillStyle = '#e4ae2c'; c.fillRect(44, 44, 40, 40); c.fillStyle = '#7a5a14'; c.fillRect(50, 50, 28, 28); c.strokeStyle = '#e4ae2c'; c.lineWidth = 3; c.beginPath(); c.moveTo(50, 50); c.lineTo(78, 78); c.moveTo(78, 50); c.lineTo(50, 78); c.stroke(); stripesRect(c, 6, 108, 30, 14, 7); }
  // tramo de la pluma (1 casilla de largo): dos cordones, diagonales en zigzag y una pasarela al medio
  function plumaArm(c) { c.fillStyle = 'rgba(0,0,0,0)'; c.fillStyle = '#c8941e'; c.fillRect(0, 14, 128, 12); c.fillRect(0, 102, 128, 12); c.fillStyle = '#f2c03a'; c.fillRect(0, 14, 128, 4); c.fillRect(0, 102, 128, 4);
    c.strokeStyle = '#e2ae2e'; c.lineWidth = 7; c.beginPath(); for (var x = 0; x <= 128; x += 32) { c.moveTo(x, 22); c.lineTo(x + 16, 106); c.moveTo(x + 16, 106); c.lineTo(x + 32, 22); } c.stroke();
    c.fillStyle = '#4a4d52'; c.fillRect(0, 54, 128, 20); c.fillStyle = '#6a6e74'; for (x = 2; x < 128; x += 8) c.fillRect(x, 56, 4, 16); }
  function plumaTip(c) { plumaArm(c); c.fillStyle = '#c8941e'; c.fillRect(110, 14, 16, 100); c.fillStyle = '#a02020'; c.fillRect(114, 56, 10, 16); }
  // contrapluma: bloques de cemento sobre el marco
  function plumaCounter(c) { plumaArm(c); c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(14, 24, 104, 86); [[10, 18], [40, 18], [70, 18], [10, 66], [40, 66], [70, 66]].forEach(function (p) { c.fillStyle = '#9a968e'; c.fillRect(p[0], p[1], 28, 44); c.fillStyle = 'rgba(255,255,255,0.25)'; c.fillRect(p[0], p[1], 28, 4); c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(p[0], p[1] + 40, 28, 4); }); }
  // cabina del operador sobre la torre
  function plumaCab(c) { c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(30, 34, 76, 72); c.fillStyle = '#e4ae2c'; c.fillRect(24, 24, 80, 80); c.fillStyle = '#7a5a14'; c.fillRect(32, 32, 64, 64); c.fillStyle = '#e9ecef'; c.fillRect(56, 30, 44, 40); c.fillStyle = '#2c4a64'; c.fillRect(86, 34, 10, 32); c.fillStyle = 'rgba(255,255,255,0.4)'; c.fillRect(56, 30, 44, 3); }
  // barco carguero: cada parte es de 2 de largo por 3 de ancho (el dibujo va estirado a lo ancho); la proa a la derecha
  function hullBand(c, x0, x1) { c.fillStyle = '#1a1b1e'; c.fillRect(x0, 4, x1 - x0, 120); c.fillStyle = '#7e2c24'; c.fillRect(x0, 8, x1 - x0, 112); c.fillStyle = '#3e4a46'; c.fillRect(x0, 20, x1 - x0, 88); c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(x0, 8, x1 - x0, 3); }
  function shipCargo(c) { hullBand(c, 0, 128); c.fillStyle = '#2c3532'; c.fillRect(8, 26, 112, 76); c.fillStyle = '#56625d'; for (var x = 12; x < 120; x += 18) c.fillRect(x, 28, 3, 72); c.fillStyle = '#c8941e'; c.fillRect(0, 22, 128, 3); c.fillRect(0, 103, 128, 3); }
  function shipBow(c) { c.save(); c.beginPath(); c.moveTo(0, 4); c.lineTo(70, 4); c.quadraticCurveTo(126, 30, 128, 64); c.quadraticCurveTo(126, 98, 70, 124); c.lineTo(0, 124); c.closePath(); c.clip(); hullBand(c, 0, 128); c.restore();
    c.fillStyle = '#56625d'; c.beginPath(); c.arc(80, 64, 10, 0, 7); c.fill(); c.fillStyle = '#1e2024'; c.beginPath(); c.arc(80, 64, 6, 0, 7); c.fill(); c.fillStyle = '#c8941e'; c.fillRect(0, 22, 60, 3); c.fillRect(0, 103, 60, 3); c.fillStyle = '#e8e8e8'; c.fillRect(30, 40, 8, 48); }
  function shipStern(c) { c.save(); c.beginPath(); c.moveTo(10, 4); c.lineTo(128, 4); c.lineTo(128, 124); c.lineTo(10, 124); c.quadraticCurveTo(0, 64, 10, 4); c.closePath(); c.clip(); hullBand(c, 0, 128); c.restore();
    c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(40, 22, 70, 88); c.fillStyle = '#eef0f2'; c.fillRect(34, 18, 70, 92); c.fillStyle = '#cfd3d8'; c.fillRect(34, 18, 70, 8); c.fillStyle = '#2c4a64'; c.fillRect(96, 24, 6, 80); c.fillStyle = '#3c4148'; c.fillRect(52, 50, 20, 28); c.fillStyle = '#a02020'; c.fillRect(54, 52, 16, 6); c.fillStyle = '#e8e8e8'; c.fillRect(12, 56, 16, 16); }
  // dique del astillero: muro grueso de cemento y compuerta de acero
  function dockWall(c) { var R = lgRand(831); brushConcrete(c, '#a29e96', R, { spots: 2 }); c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(0, 0, 128, 4); c.fillRect(0, 124, 128, 4); c.fillRect(0, 0, 4, 128); c.fillRect(124, 0, 4, 128); c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(4, 4, 120, 3); }
  function dockGate(c) { c.fillStyle = '#3c4148'; c.fillRect(0, 0, 128, 128); c.fillStyle = '#5a6068'; for (var y = 6; y < 128; y += 20) c.fillRect(0, y, 128, 10); c.fillStyle = '#8a9098'; for (var x = 8; x < 128; x += 24) for (y = 10; y < 128; y += 20) c.fillRect(x, y, 3, 3); }
  function czArmEnd(c) { czArm(c); c.fillStyle = '#1d2024'; c.fillRect(96, 8, 32, 112); treadPlate(c, lgRand(59), { x: 99, y: 11, w: 26, h: 106, paint: '#4d5753', cell: 10, rust: 2 }); }
  function czMouth(c) { c.fillStyle = '#1d2024'; c.fillRect(0, 0, 128, 128); treadPlate(c, lgRand(31), { x: 0, y: 6, w: 128, h: 116, paint: '#5b6560', cell: 12, rust: 3 }); c.fillStyle = '#16181b'; c.fillRect(22, 14, 84, 100); c.fillStyle = '#3c434c'; for (var y = 22; y < 108; y += 16) c.fillRect(26, y, 76, 6); cuBar(c, 14, 6, 8, 116); cuBar(c, 106, 6, 8, 116); }
  function loadChute(c) { c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(6, 46, 120, 44); c.fillStyle = '#25282c'; c.fillRect(0, 40, 124, 44); c.fillStyle = '#7d838c'; c.fillRect(0, 44, 120, 36); c.fillStyle = '#3c434c'; c.fillRect(0, 54, 120, 16); c.fillStyle = '#a3a9b2'; c.fillRect(0, 44, 120, 4); cuBar(c, 0, 38, 10, 48); }
  function slab(c, x, y, w, h, R) { c.fillStyle = '#26241f'; c.fillRect(x, y, w, h); var g = c.createLinearGradient(x, y, x + w, y + h); g.addColorStop(0, '#d4d1c9'); g.addColorStop(1, '#aca9a1'); c.fillStyle = g; c.fillRect(x + 3, y + 3, w - 6, h - 6); for (var n = 0; n < w * h / 60; n++) { c.fillStyle = R() < 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)'; c.fillRect(x + 3 + R() * (w - 6), y + 3 + R() * (h - 6), 2, 2); } }
  function joints(c, x, y, w, h, step) { c.fillStyle = 'rgba(0,0,0,0.28)'; for (var t = step; t < w; t += step) c.fillRect(x + t, y + 3, 2, h - 6); for (t = step; t < h; t += step) c.fillRect(x + 3, y + t, w - 6, 2); }
  function plate(c, x, y, w, h, a, b) { c.fillStyle = '#1a1e24'; c.fillRect(x - 2, y - 2, w + 4, h + 4); var g = c.createLinearGradient(x, y, x + w, y + h); g.addColorStop(0, a || '#b4bcc6'); g.addColorStop(1, b || '#79828e'); c.fillStyle = g; c.fillRect(x, y, w, h); c.fillStyle = 'rgba(255,255,255,0.3)'; c.fillRect(x, y, w, 2); c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(x, y + h - 3, w, 3);
    c.fillStyle = '#3a4048'; [[6, 6], [w - 6, 6], [6, h - 6], [w - 6, h - 6]].forEach(function (p) { c.beginPath(); c.arc(x + p[0], y + p[1], 2.6, 0, 7); c.fill(); }); }
  function cuBar(c, x, y, w, h) { c.fillStyle = CU_D; c.fillRect(x, y, w, h); var g = c.createLinearGradient(x, y, x + (w > h ? 0 : w), y + (w > h ? h : 0)); g.addColorStop(0, CU_L); g.addColorStop(0.5, CU_M); g.addColorStop(1, '#8a3a18'); c.fillStyle = g; c.fillRect(x + 1, y + 1, w - 2, h - 2); }
  function cuRing(c, cx, cy, r, w) { c.beginPath(); c.arc(cx, cy, r, 0, 7); cuStroke(c, w); }
  function tinBox(c, x, y, w, h) { c.fillStyle = '#1d2024'; c.fillRect(x - 2, y - 2, w + 4, h + 4); c.fillStyle = '#aeb3b8'; c.fillRect(x, y, w, h); c.fillStyle = 'rgba(255,255,255,0.4)'; c.fillRect(x, y, w, 2); var n = Math.max(2, Math.floor(w / 10)); for (var k = 0; k < n; k++) { var cx = x + (k + 0.5) * w / n; c.fillStyle = '#7a5a10'; c.fillRect(cx - 3, y + h * 0.3, 6, h * 0.45); c.fillStyle = '#f2c445'; c.fillRect(cx - 2, y + h * 0.3, 4, h * 0.4); } }
  function vent(c, x, y, w, h, vert) { c.fillStyle = '#1e232b'; c.fillRect(x, y, w, h); c.fillStyle = '#6d7684'; if (vert) for (var k = 3; k < w - 2; k += 4) c.fillRect(x + k, y + 2, 1.6, h - 4); else for (k = 3; k < h - 2; k += 4) c.fillRect(x + 2, y + k, w - 4, 1.6); }
  function fan(c, cx, cy, r) { c.fillStyle = '#1a1e24'; c.beginPath(); c.arc(cx, cy, r + 4, 0, 7); c.fill(); c.fillStyle = '#3a4048'; c.beginPath(); c.arc(cx, cy, r, 0, 7); c.fill(); c.fillStyle = '#8e98a6'; for (var k = 0; k < 6; k++) { var a = k / 6 * 6.283; c.beginPath(); c.moveTo(cx, cy); c.arc(cx, cy, r - 3, a, a + 0.55); c.closePath(); c.fill(); } c.fillStyle = '#c3cad3'; c.beginPath(); c.arc(cx, cy, r * 0.22, 0, 7); c.fill(); c.strokeStyle = '#5d6672'; c.lineWidth = 2; c.beginPath(); c.moveTo(cx - r, cy); c.lineTo(cx + r, cy); c.moveTo(cx, cy - r); c.lineTo(cx, cy + r); c.stroke(); }
  function reactor(c, cx, cy, r, color, ti) {
    c.fillStyle = '#12161c'; c.beginPath(); c.arc(cx, cy, r + 6, 0, 7); c.fill(); if (ti) { c.strokeStyle = '#e8eef6'; c.lineWidth = 6; c.beginPath(); c.arc(cx, cy, r + 2, 0, 7); c.stroke(); } else cuRing(c, cx, cy, r + 2, 6);
    c.shadowColor = color; c.shadowBlur = 14; var g = c.createRadialGradient(cx - r * 0.3, cy - r * 0.3, 2, cx, cy, r); g.addColorStop(0, mixHex('#ffffff', color, 0.35)); g.addColorStop(0.7, color); g.addColorStop(1, mixHex('#0c1015', color, 0.6)); c.fillStyle = g; c.beginPath(); c.arc(cx, cy, r - 3, 0, 7); c.fill(); c.shadowBlur = 0;
    c.fillStyle = 'rgba(10,14,20,0.45)'; for (var k = -1; k <= 1; k++) c.fillRect(cx - r * 0.6, cy + k * r * 0.35 - 1, r * 1.2, 2.2);
  }
  function lights(c, pts, color) { c.shadowColor = color; c.shadowBlur = 8; c.fillStyle = color; pts.forEach(function (p) { c.fillRect(p[0] - 3, p[1] - 3, 7, 7); }); c.shadowBlur = 0; }
  function tiPlate(c, x, y, w, h) { c.fillStyle = '#22262e'; c.fillRect(x - 2, y - 2, w + 4, h + 4); var g = c.createLinearGradient(x, y, x + w, y + h); g.addColorStop(0, '#e8eef6'); g.addColorStop(0.55, '#a6b0be'); g.addColorStop(1, '#76808e'); c.fillStyle = g; c.fillRect(x, y, w, h); c.fillStyle = 'rgba(255,255,255,0.45)'; c.fillRect(x, y, w, 2); c.strokeStyle = 'rgba(30,36,46,0.35)'; c.lineWidth = 1.5; c.strokeRect(x + 4, y + 4, w - 8, h - 8); }
  // cuerpo del núcleo por nivel (lado = 128 * S / 2 px)
  function coreBody(c, lv, color) {
    var R = rng(4400 + lv), Z = 64 * (2 + lv);
    if (lv === 2) { // ESTACIÓN 4x4: losa más grande, 6 placas, marco de cobre grueso, dos compuertas de carga y doble anillo
      slab(c, 0, 0, Z, Z, R); joints(c, 0, 0, Z, Z, 64);
      c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(30, 32, Z - 52, Z - 52); cuBar(c, 22, 22, Z - 44, 12); cuBar(c, 22, Z - 34, Z - 44, 12); cuBar(c, 22, 22, 12, Z - 44); cuBar(c, Z - 34, 22, 12, Z - 44);
      for (var j = 0; j < 2; j++) for (var i = 0; i < 3; i++) plate(c, 38 + i * 61, 38 + j * 92, 57, 88);
      // compuertas de carga a los lados (franjas de peligro)
      [[2, 100], [Z - 22, 100]].forEach(function (p) { c.fillStyle = '#20252d'; c.fillRect(p[0], p[1], 20, 56); hazard(c, p[0] + 3, p[1] + 3, 14, 50); });
      vent(c, 56, 150, 48, 40); vent(c, 152, 64, 40, 44, true);
      reactor(c, Z / 2, Z / 2, 30, color); cuRing(c, Z / 2, Z / 2, 44, 4);
      tinBox(c, 150, 172, 46, 20);
      c.beginPath(); c.moveTo(Z - 2, Z / 2 - 14); c.lineTo(Z - 28, Z / 2 - 14); c.moveTo(Z - 2, Z / 2 + 14); c.lineTo(Z - 28, Z / 2 + 14); cuStroke(c, 6);
      lights(c, [[30, 30], [Z - 30, 30], [30, Z - 30], [Z - 30, Z - 30]], color);
      c.fillStyle = '#2a3039'; c.fillRect(46, 46, 16, 16); c.fillStyle = '#aab3bf'; c.fillRect(52, 32, 4, 20); c.fillStyle = '#ff5a4a'; c.fillRect(51, 30, 6, 4);
    } else if (lv === 3) { // CENTRO 5x5: torre escalonada al medio, ventiladores, red de cobre y tableros de estaño con oro, plato de antena
      slab(c, 0, 0, Z, Z, R); joints(c, 0, 0, Z, Z, 64);
      // anillo de placas
      for (var k = 0; k < 4; k++) { plate(c, 26 + k * 70, 24, 64, 50); plate(c, 26 + k * 70, Z - 74, 64, 50); }
      plate(c, 24, 84, 50, Z - 168); plate(c, Z - 74, 84, 50, Z - 168);
      // red de tubos de cobre
      c.beginPath(); c.moveTo(80, 80); c.lineTo(Z - 80, 80); c.lineTo(Z - 80, Z - 80); c.lineTo(80, Z - 80); c.closePath(); cuStroke(c, 7);
      c.beginPath(); c.moveTo(Z / 2, 80); c.lineTo(Z / 2, 40); c.moveTo(Z / 2, Z - 80); c.lineTo(Z / 2, Z - 40); c.moveTo(80, Z / 2); c.lineTo(40, Z / 2); c.moveTo(Z - 80, Z / 2); c.lineTo(Z - 2, Z / 2); cuStroke(c, 5);
      // torre escalonada
      c.fillStyle = 'rgba(0,0,0,0.4)'; c.fillRect(Z / 2 - 62, Z / 2 - 56, 130, 130);
      plate(c, Z / 2 - 66, Z / 2 - 66, 132, 132, '#9aa3ae', '#68717d'); plate(c, Z / 2 - 48, Z / 2 - 48, 96, 96, '#b8c0ca', '#828b97');
      reactor(c, Z / 2, Z / 2, 30, color);
      fan(c, 62, 62, 24); fan(c, Z - 62, Z - 62, 24);
      tinBox(c, Z - 118, 36, 60, 22); tinBox(c, 54, Z - 58, 60, 22);
      // plato de antena
      c.fillStyle = 'rgba(0,0,0,0.35)'; c.beginPath(); c.arc(Z - 56, 72, 26, 0, 7); c.fill(); var gd = c.createRadialGradient(Z - 66, 58, 3, Z - 60, 64, 26); gd.addColorStop(0, '#eef2f7'); gd.addColorStop(1, '#8e98a6'); c.fillStyle = '#2a2f36'; c.beginPath(); c.arc(Z - 60, 64, 26, 0, 7); c.fill(); c.fillStyle = gd; c.beginPath(); c.arc(Z - 60, 64, 23, 0, 7); c.fill(); c.fillStyle = '#f2c445'; c.beginPath(); c.arc(Z - 60, 64, 4, 0, 7); c.fill();
      lights(c, [[20, 20], [Z - 20, 20], [20, Z - 20], [Z - 20, Z - 20], [Z / 2, 18], [Z / 2, Z - 18]], color);
    } else { // CIUDADELA 6x6: blindaje de titanio escalonado, cuatro pilones en las esquinas, núcleo de energía grande
      slab(c, 0, 0, Z, Z, R); joints(c, 0, 0, Z, Z, 64);
      // pilones de las esquinas
      [[40, 40], [Z - 40, 40], [40, Z - 40], [Z - 40, Z - 40]].forEach(function (p) { c.fillStyle = 'rgba(0,0,0,0.4)'; c.fillRect(p[0] - 30, p[1] - 26, 66, 66); tiPlate(c, p[0] - 34, p[1] - 34, 68, 68); c.fillStyle = '#2a2f36'; c.fillRect(p[0] - 14, p[1] - 14, 28, 28); c.shadowColor = color; c.shadowBlur = 10; c.fillStyle = color; c.fillRect(p[0] - 8, p[1] - 8, 16, 16); c.shadowBlur = 0; });
      // muros de titanio entre pilones
      tiPlate(c, 82, 18, Z - 164, 40); tiPlate(c, 82, Z - 58, Z - 164, 40); tiPlate(c, 18, 82, 40, Z - 164); tiPlate(c, Z - 58, 82, 40, Z - 164);
      // gradas hacia el centro
      c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(78, 82, Z - 150, Z - 150);
      plate(c, 72, 72, Z - 144, Z - 144, '#a3acb7', '#6c7580'); tiPlate(c, 104, 104, Z - 208, Z - 208);
      c.beginPath(); c.moveTo(72, Z / 2); c.lineTo(104, Z / 2); c.moveTo(Z - 72, Z / 2); c.lineTo(Z - 104, Z / 2); c.moveTo(Z / 2, 72); c.lineTo(Z / 2, 104); c.moveTo(Z / 2, Z - 72); c.lineTo(Z / 2, Z - 104); cuStroke(c, 8);
      reactor(c, Z / 2, Z / 2, 46, color, true);
      tinBox(c, 112, 80, 70, 18); tinBox(c, Z - 182, Z - 98, 70, 18);
      fan(c, 128, Z - 128, 18); fan(c, Z - 128, 128, 18);
      c.beginPath(); c.moveTo(Z - 2, Z / 2 - 18); c.lineTo(Z - 58, Z / 2 - 18); c.moveTo(Z - 2, Z / 2 + 18); c.lineTo(Z - 58, Z / 2 + 18); cuStroke(c, 7);
    }
  }
  // panel solar por nivel (mismo lado que el cuerpo)
  function corePanelLv(c, lv) {
    var R = rng(4500 + lv), Z = 64 * (2 + lv); slab(c, 0, 0, Z, Z, R);
    function cells(x, y, w, h, nx, ny, a, b) { var cw = (w - (nx + 1) * 4) / nx, ch = (h - (ny + 1) * 4) / ny; for (var j = 0; j < ny; j++) for (var i = 0; i < nx; i++) { var cx = x + 4 + i * (cw + 4), cy = y + 4 + j * (ch + 4), g = c.createLinearGradient(cx, cy, cx + cw, cy + ch); g.addColorStop(0, a); g.addColorStop(1, b); c.fillStyle = g; c.fillRect(cx, cy, cw, ch); c.strokeStyle = 'rgba(160,200,240,0.3)'; c.lineWidth = 1; c.beginPath(); for (var t = 1; t < 3; t++) { c.moveTo(cx + t * cw / 3, cy); c.lineTo(cx + t * cw / 3, cy + ch); c.moveTo(cx, cy + t * ch / 3); c.lineTo(cx + cw, cy + t * ch / 3); } c.stroke(); c.fillStyle = 'rgba(255,255,255,0.15)'; c.fillRect(cx + 3, cy + 3, cw * 0.4, 3); } }
    if (lv === 2) { c.fillStyle = '#2a2f36'; c.fillRect(14, 14, Z - 28, Z - 28); c.fillStyle = '#6f7884'; c.fillRect(17, 17, Z - 34, Z - 34); cells(20, 20, Z - 40, Z - 40, 4, 4, '#36659a', '#16304f'); cuBar(c, 4, 18, 10, Z - 36); cuBar(c, 0, Z / 2 - 20, 18, 10); cuBar(c, 0, Z / 2 + 10, 18, 10); }
    else if (lv === 3) { // dos filas de paneles inclinados que siguen al sol (cada uno con su sombra y su eje)
      for (var r2 = 0; r2 < 2; r2++) { var y0 = 22 + r2 * (Z - 44) / 2; c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(30, y0 + 16, Z - 52, (Z - 44) / 2 - 22); c.fillStyle = '#2a2f36'; c.fillRect(22, y0, Z - 44, (Z - 44) / 2 - 18); c.fillStyle = '#8e98a6'; c.fillRect(24, y0 + 2, Z - 48, (Z - 44) / 2 - 22); cells(26, y0 + 4, Z - 52, (Z - 44) / 2 - 26, 5, 2, '#4a7ab0', '#1a3658'); cuBar(c, 22, y0 + (Z - 44) / 2 - 18, Z - 44, 8); }
      tinBox(c, 6, Z / 2 - 30, 12, 60); cuBar(c, 0, Z / 2 - 22, 8, 10); cuBar(c, 0, Z / 2 + 12, 8, 10); }
    else { // gran arreglo con marco de titanio, barras de cobre y una caseta de control
      tiPlate(c, 10, 10, Z - 20, Z - 20); c.fillStyle = '#2a2f36'; c.fillRect(24, 24, Z - 48, Z - 48);
      cells(26, 26, Z - 52, Z - 52, 6, 6, '#3d6fa8', '#132a46');
      cuBar(c, 24, Z / 2 - 5, Z - 48, 10); cuBar(c, Z / 2 - 5, 24, 10, Z - 48);
      c.fillStyle = 'rgba(0,0,0,0.4)'; c.fillRect(Z / 2 - 28, Z / 2 - 24, 60, 56); tiPlate(c, Z / 2 - 30, Z / 2 - 30, 60, 60); tinBox(c, Z / 2 - 20, Z / 2 - 8, 40, 16);
      cuBar(c, 0, Z / 2 - 30, 12, 12); cuBar(c, 0, Z / 2 + 18, 12, 12); }
  }
  // tapa del panel (se corre al aterrizar)
  function coreCover(c) {
    c.fillStyle = '#1a1e24'; c.fillRect(8, 8, 112, 112); var g = c.createLinearGradient(0, 10, 0, 118); g.addColorStop(0, '#a8b0bb'); g.addColorStop(1, '#727b87'); c.fillStyle = g; c.fillRect(11, 11, 106, 106);
    c.strokeStyle = 'rgba(0,0,0,0.3)'; c.lineWidth = 2; for (var x = 36; x < 117; x += 26) { c.beginPath(); c.moveTo(x, 11); c.lineTo(x, 117); c.stroke(); }
    hazard(c, 11, 11, 8, 106);
  }
  // una hoja del panel solar (se despliegan en acordeón al costado del núcleo)
  function panelLeaf(c) {
    var x = 5, y = 5, w = 118, h = 118;
    c.fillStyle = '#20252d'; c.fillRect(x - 4, y - 4, w + 8, h + 8);
    c.fillStyle = metal(c, x, y, x + w, y + h, 40); c.fillRect(x, y, w, h);
    for (var j = 0; j < 5; j++) for (var i = 0; i < 2; i++) {
      var cx = x + 4 + i * 56, cy = y + 4 + j * 22.4, cw = 54, chh = 20.4;
      var g = c.createLinearGradient(cx, cy, cx + cw, cy + chh);
      g.addColorStop(0, '#4a6fb8'); g.addColorStop(0.45, '#1b2f60'); g.addColorStop(1, '#0d1838');
      c.fillStyle = g; c.fillRect(cx, cy, cw, chh);
      c.strokeStyle = 'rgba(160,190,255,0.25)'; c.lineWidth = 0.8; c.beginPath(); c.moveTo(cx + cw / 2, cy); c.lineTo(cx + cw / 2, cy + chh); c.stroke();
    }
    c.fillStyle = 'rgba(255,255,255,0.13)'; c.beginPath(); c.moveTo(x, y); c.lineTo(x + w * 0.6, y); c.lineTo(x, y + h * 0.45); c.closePath(); c.fill();
  }
  // Máquina minera: cuerpo redondeado naranja de 8 ruedas (vista desde arriba, el frente hacia arriba).
  // Las ruedas, el taladro y el brazo se dibujan aparte para poder animarlos.
  function miner(c, color) {
    // chasis oscuro entre las ruedas
    // chasis: cubre el borde de adentro de las orugas (quedan metidas bajo la carrocería)
    c.fillStyle = '#1a1d22'; rrect(c, 35, 20, 58, 96, 8); c.fill();
    c.fillStyle = '#262a30'; for (var k = 0; k < 4; k++) c.fillRect(36, 30 + k * 22, 56, 4);
    // carrocería
    var g = c.createLinearGradient(42, 0, 86, 0);
    g.addColorStop(0, '#9a4a10'); g.addColorStop(0.3, '#f39a32'); g.addColorStop(0.62, '#e2801f'); g.addColorStop(1, '#8c400c');
    c.fillStyle = '#3a1e08'; rrect(c, 39, 16, 50, 98, 22); c.fill();
    c.fillStyle = g; rrect(c, 41, 18, 46, 94, 20); c.fill();
    // costillas del techo
    c.strokeStyle = 'rgba(60,25,5,0.55)'; c.lineWidth = 2;
    for (k = 0; k < 5; k++) { c.beginPath(); c.moveTo(43, 50 + k * 10); c.lineTo(85, 50 + k * 10); c.stroke(); }
    // lomo con la franja de la facción
    c.fillStyle = '#2a2f36'; c.fillRect(60, 46, 8, 50); c.fillStyle = color; c.fillRect(61, 48, 6, 46);
    // cabina (frente izquierdo)
    c.fillStyle = '#14181e'; rrect(c, 45, 22, 22, 20, 6); c.fill();
    var gl = c.createLinearGradient(46, 23, 66, 41); gl.addColorStop(0, 'rgba(170,220,255,0.85)'); gl.addColorStop(1, 'rgba(40,70,110,0.9)');
    c.fillStyle = gl; rrect(c, 47, 24, 18, 15, 5); c.fill();
    // escape y luces
    c.fillStyle = '#2b3036'; c.fillRect(74, 26, 8, 12); c.fillStyle = '#111'; c.fillRect(76, 28, 4, 4);
    c.fillStyle = '#fff6d0'; c.fillRect(42, 18, 7, 4); c.fillRect(79, 18, 7, 4);
    // trasera: peligro y base del brazo
    hazard(c, 46, 104, 36, 5);
    c.fillStyle = '#23272e'; rrect(c, 52, 90, 24, 16, 4); c.fill();
    // collar del taladro
    c.fillStyle = '#23272e'; c.fillRect(46, 12, 36, 8); c.fillStyle = '#5c6470'; c.fillRect(48, 13, 32, 3);
    bolts(c, [[45, 48], [83, 48], [45, 96], [83, 96]]);
  }
  // oruga vista desde arriba (a lo largo de y): zapatas de acero con garras que avanzan (f), guías al centro
  // y las ruedas dentadas en las puntas. La celda se estira a 0.36 x 1.8 casillas al dibujarla.
  function track(c, f) {
    c.save();
    c.beginPath(); c.moveTo(6, 14); c.lineTo(6, 114); c.ellipse(64, 114, 58, 12, 0, Math.PI, 0, true); c.lineTo(122, 14); c.ellipse(64, 14, 58, 12, 0, 0, Math.PI, true); c.closePath();
    c.fillStyle = '#0c0d0f'; c.fill(); c.clip();
    var g = c.createLinearGradient(0, 0, 128, 0); g.addColorStop(0, '#1b1d21'); g.addColorStop(0.18, '#3b3f45'); g.addColorStop(0.5, '#4a4f56'); g.addColorStop(0.82, '#3b3f45'); g.addColorStop(1, '#1b1d21');
    var P = 7, off = (f % 4) * P / 4;
    for (var y = -P * 2 + off; y < 136; y += P) {
      c.fillStyle = g; c.fillRect(8, y + 0.8, 112, P - 1.8);            // zapata
      c.fillStyle = 'rgba(255,255,255,0.16)'; c.fillRect(10, y + 1, 108, 1.1); // garra con luz
      c.fillStyle = 'rgba(0,0,0,0.55)'; c.fillRect(8, y + P - 1.2, 112, 1.2);  // junta entre zapatas
      c.fillStyle = '#2a2d32'; c.fillRect(56, y + 1.5, 16, P - 3);       // guía del centro
    }
    // ruedas dentadas en las puntas (asoman como medialunas con dientes)
    [14, 114].forEach(function (cy, e) {
      c.fillStyle = '#2b2f35'; c.beginPath(); c.ellipse(64, cy, 44, 9, 0, 0, 7); c.fill();
      c.fillStyle = '#6b737d'; c.beginPath(); c.ellipse(64, cy, 30, 6, 0, 0, 7); c.fill();
      c.fillStyle = '#1a1c20'; for (var t = 0; t < 7; t++) { var a = (t / 7) * Math.PI * 2 + f * 0.4; c.fillRect(64 + Math.cos(a) * 36 - 3, cy + Math.sin(a) * 7 - 1, 6, 2); }
      c.fillStyle = '#c9681a'; c.beginPath(); c.ellipse(64, cy, 9, 2.4, 0, 0, 7); c.fill();
    });
    // sombra a los costados (redondea el volumen)
    var sg = c.createLinearGradient(0, 0, 128, 0); sg.addColorStop(0, 'rgba(0,0,0,0.5)'); sg.addColorStop(0.12, 'rgba(0,0,0,0)'); sg.addColorStop(0.88, 'rgba(0,0,0,0)'); sg.addColorStop(1, 'rgba(0,0,0,0.5)');
    c.fillStyle = sg; c.fillRect(0, 0, 128, 128);
    c.restore();
  }
  // rueda vista desde arriba; f mueve el dibujo de la banda para que parezca que gira
  function wheel(c, f) {
    var x = 14, y = 18, w = 100, h = 92;
    c.fillStyle = '#0e1013'; rrect(c, x, y, w, h, 18); c.fill();
    c.save(); rrect(c, x + 2, y + 2, w - 4, h - 4, 12); c.clip();
    var g = c.createLinearGradient(x, 0, x + w, 0); g.addColorStop(0, '#15181c'); g.addColorStop(0.5, '#3b4048'); g.addColorStop(1, '#15181c');
    c.fillStyle = g; c.fillRect(x, y, w, h);
    c.fillStyle = '#0b0d10';
    for (var k = -1; k < 9; k++) { var yy = y + k * 11 + f * 11 / 3; c.beginPath(); c.moveTo(x, yy); c.lineTo(x + w / 2, yy + 4); c.lineTo(x + w, yy); c.lineTo(x + w, yy + 4); c.lineTo(x + w / 2, yy + 8); c.lineTo(x, yy + 4); c.closePath(); c.fill(); }
    c.restore();
    c.fillStyle = '#e2801f'; c.fillRect(x + w / 2 - 9, y + 22, 18, h - 44);
    c.fillStyle = '#3a1e08'; c.fillRect(x + w / 2 - 3, y + 28, 6, h - 56);
  }
  // taladro cónico; f gira la espiral
  function drill(c, f) {
    c.save();
    c.beginPath(); c.moveTo(64, 6); c.bezierCurveTo(84, 30, 110, 80, 112, 118); c.lineTo(16, 118); c.bezierCurveTo(18, 80, 44, 30, 64, 6); c.closePath();
    c.fillStyle = '#20242a'; c.fill(); c.clip();
    var g = c.createLinearGradient(16, 0, 112, 0); g.addColorStop(0, '#5b626c'); g.addColorStop(0.35, '#e8ecf0'); g.addColorStop(0.6, '#a7aeb7'); g.addColorStop(1, '#3d434b');
    c.fillStyle = g; c.fillRect(0, 0, 128, 128);
    c.strokeStyle = 'rgba(20,24,30,0.75)'; c.lineWidth = 6;
    for (var k = -2; k < 10; k++) { var yy = k * 16 + f * 16 / 3; c.beginPath(); c.moveTo(0, yy + 30); c.quadraticCurveTo(64, yy - 6, 128, yy + 30); c.stroke(); }
    c.strokeStyle = 'rgba(255,255,255,0.35)'; c.lineWidth = 2;
    for (k = -2; k < 10; k++) { yy = k * 16 + f * 16 / 3 + 5; c.beginPath(); c.moveTo(0, yy + 30); c.quadraticCurveTo(64, yy - 6, 128, yy + 30); c.stroke(); }
    c.restore();
  }
  // tramo del brazo mecánico (a lo largo de x)
  function armSeg(c) {
    c.fillStyle = '#1b1f25'; rrect(c, 2, 46, 124, 36, 14); c.fill();
    var g = c.createLinearGradient(0, 48, 0, 80); g.addColorStop(0, '#f39a32'); g.addColorStop(0.55, '#c9681a'); g.addColorStop(1, '#7a3a0c');
    c.fillStyle = g; rrect(c, 6, 50, 116, 28, 11); c.fill();
    c.fillStyle = '#2a2f36'; c.fillRect(22, 59, 84, 9); c.fillStyle = '#b8c0ca'; c.fillRect(26, 61, 60, 4);
  }
  // garra (apunta a +x); cerrada si shut
  function claw(c, shut) {
    var o = shut ? 6 : 18;
    c.lineCap = 'round';
    c.fillStyle = '#2a2f36'; rrect(c, 18, 48, 34, 32, 8); c.fill();
    c.fillStyle = '#e2801f'; c.fillRect(22, 54, 22, 20);
    [-1, 1].forEach(function (s) {
      c.strokeStyle = '#15181c'; c.lineWidth = 11; c.beginPath(); c.moveTo(48, 64 + s * 8); c.quadraticCurveTo(90, 64 + s * (o + 22), 112, 64 + s * o); c.stroke();
      c.strokeStyle = '#9aa3ae'; c.lineWidth = 5; c.beginPath(); c.moveTo(50, 64 + s * 8); c.quadraticCurveTo(90, 64 + s * (o + 22), 110, 64 + s * o); c.stroke();
    });
  }
  function turret(c) {
    c.fillStyle = '#15181c'; rrect(c, 24, 24, 80, 80, 16); c.fill();
    c.fillStyle = metal(c, 26, 26, 102, 102, 34); rrect(c, 28, 28, 72, 72, 14); c.fill();
    c.fillStyle = '#e2801f'; c.fillRect(56, 34, 16, 60);
    c.fillStyle = '#1b1f25'; rrect(c, 50, 50, 28, 28, 6); c.fill();
  }
  // íconos del menú de construcción
  function probeIcon(c) {
    c.fillStyle = '#20252d'; c.fillRect(54, 18, 20, 70);
    c.fillStyle = metal(c, 56, 18, 72, 88, 40); c.fillRect(56, 20, 16, 66);
    c.fillStyle = '#7dd8ff'; c.fillRect(58, 30, 12, 6);
    c.beginPath(); c.moveTo(50, 88); c.lineTo(78, 88); c.lineTo(64, 116); c.closePath(); c.fillStyle = '#c9d1db'; c.fill();
    c.strokeStyle = 'rgba(125,216,255,0.8)'; c.lineWidth = 3;
    for (var r = 0; r < 3; r++) { c.beginPath(); c.ellipse(64, 112, 18 + r * 14, 6 + r * 4, 0, 0, 7); c.stroke(); }
  }
  function axeIcon(c) {
    c.fillStyle = '#6e4526'; c.save(); c.translate(64, 64); c.rotate(-0.7);
    c.fillRect(-6, -48, 12, 100);
    c.fillStyle = '#9aa3ae'; c.beginPath(); c.moveTo(6, -46); c.quadraticCurveTo(46, -40, 40, -6); c.lineTo(6, -14); c.closePath(); c.fill();
    c.restore();
    c.fillStyle = '#3f8a3a'; c.beginPath(); c.moveTo(30, 100); c.lineTo(46, 70); c.lineTo(62, 100); c.closePath(); c.fill();
  }
  function minerIcon(c, color) {
    c.save(); c.translate(64, 64); c.scale(0.95, 0.95); c.translate(-64, -64);
    [[-1, 30], [1, 30], [-1, 54], [1, 54], [-1, 78], [1, 78], [-1, 100], [1, 100]].forEach(function (p) {
      c.save(); c.translate(64 + p[0] * 36, p[1]); c.scale(0.24, 0.24); c.translate(-64, -64); wheel(c, 0); c.restore();
    });
    miner(c, color);
    c.save(); c.translate(64, 12); c.scale(0.38, 0.22); c.translate(-64, -64); drill(c, 0); c.restore();
    c.restore();
  }
  function logSprite(c) {
    var y = 64, h = 26;
    var g = c.createLinearGradient(0, y - h / 2, 0, y + h / 2);
    g.addColorStop(0, '#9a6a3e'); g.addColorStop(0.45, '#6e4526'); g.addColorStop(1, '#3a2312');
    c.fillStyle = g; c.fillRect(2, y - h / 2, 124, h);
    c.strokeStyle = 'rgba(30,15,5,0.5)'; c.lineWidth = 1.2;
    for (var k = 0; k < 7; k++) { c.beginPath(); c.moveTo(4 + k * 18, y - h / 2 + 2); c.lineTo(14 + k * 18, y + h / 2 - 3); c.stroke(); }
    c.fillStyle = '#c9a36b'; c.beginPath(); c.ellipse(124, y, 5, h / 2, 0, 0, 7); c.fill();
    c.strokeStyle = '#8a6136'; c.beginPath(); c.ellipse(124, y, 2.5, h / 4, 0, 0, 7); c.stroke();
  }
  function hook(c) {
    var cx = 64, cy = 64;
    c.strokeStyle = '#2b3038'; c.lineWidth = 10; c.lineCap = 'round';
    c.beginPath(); c.arc(cx, cy, 26, 0.5, 5.8); c.stroke();
    c.strokeStyle = '#9aa3ae'; c.lineWidth = 4; c.beginPath(); c.arc(cx, cy, 26, 0.5, 5.8); c.stroke();
    ball(c, cx, cy, 12, 215, 10, 42);
  }
  function glow(c) {
    var g = c.createRadialGradient(64, 64, 0, 64, 64, 62);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,0.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.beginPath(); c.arc(64, 64, 63, 0, 7); c.fill();
  }

  // ---------- Etapa 2: capas de la cantera, rampa, muro, puente ----------
  function noiseFill(c, R, base, n, sz, cols) {
    c.fillStyle = base; c.fillRect(0, 0, 128, 128);
    for (var i = 0; i < n; i++) { c.fillStyle = cols[(R() * cols.length) | 0]; var s = sz * (0.4 + R()); c.fillRect((R() * 128) | 0, (R() * 128) | 0, s, s); }
  }
  // tierra endurecida: café compacto con grietas
  function layer1(c) {
    var R = rng(501); noiseFill(c, R, '#6b4a2e', 900, 4, ['#5c3f26', '#7a5636', '#634329', '#80603f']);
    c.strokeStyle = 'rgba(40,24,12,0.55)'; c.lineWidth = 1.4;
    for (var i = 0; i < 9; i++) { var x = R() * 128, y = R() * 128; c.beginPath(); c.moveTo(x, y); for (var k = 0; k < 4; k++) { x += (R() - 0.5) * 34; y += (R() - 0.5) * 34; c.lineTo(x, y); } c.stroke(); }
  }
  // piedra: bloques grises con marcas del taladro
  function layer2(c) {
    var R = rng(502); noiseFill(c, R, '#7d7f83', 700, 5, ['#6e7074', '#8a8c90', '#75777b', '#95979b']);
    c.strokeStyle = 'rgba(30,32,36,0.5)'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(0, 44); c.lineTo(128, 40); c.moveTo(0, 90); c.lineTo(128, 94); c.moveTo(52, 0); c.lineTo(48, 42); c.moveTo(96, 42); c.lineTo(100, 92); c.moveTo(30, 92); c.lineTo(26, 128); c.stroke();
    c.strokeStyle = 'rgba(255,255,255,0.12)'; c.lineWidth = 1;
    for (var i = 0; i < 14; i++) { var y = R() * 128; c.beginPath(); c.moveTo(R() * 128, y); c.lineTo(R() * 128, y + (R() - 0.5) * 6); c.stroke(); }
  }
  // piedra oscura con puntos de mineral
  function layer3(c) {
    var R = rng(503); noiseFill(c, R, '#34363c', 800, 5, ['#2a2c31', '#3e4047', '#30323a', '#45474f']);
    c.strokeStyle = 'rgba(10,10,14,0.6)'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(0, 60); c.lineTo(128, 56); c.moveTo(70, 0); c.lineTo(66, 58); c.moveTo(30, 58); c.lineTo(34, 128); c.stroke();
    for (var i = 0; i < 26; i++) { var x = R() * 128, y = R() * 128; c.fillStyle = R() < 0.7 ? '#a0522d' : '#c9d7ff'; c.fillRect(x, y, 2 + R() * 3, 2 + R() * 3); }
  }
  // ---- capas continuas: una textura de 256 que cubre 4 x 4 casillas y se repite sin costuras ----
  // Todo lo que se dibuja se repite en las 8 copias vecinas, así las vetas y grietas cruzan los bordes sin cortes.
  function wrapDraw(c, fn) { for (var oy = -256; oy <= 256; oy += 256) for (var ox = -256; ox <= 256; ox += 256) { c.save(); c.translate(ox, oy); fn(c); c.restore(); } }
  function seamNoise(c, R, base, n, sz, cols) {
    c.fillStyle = base; c.fillRect(0, 0, 256, 256);
    var dots = []; for (var i = 0; i < n; i++) dots.push([R() * 256, R() * 256, sz * (0.4 + R()), cols[(R() * cols.length) | 0]]);
    wrapDraw(c, function (cc) { dots.forEach(function (d) { cc.fillStyle = d[3]; cc.fillRect(d[0], d[1], d[2], d[2]); }); });
  }
  function seamLines(c, R, n, steps, len, style, width) {
    var paths = []; for (var i = 0; i < n; i++) { var x = R() * 256, y = R() * 256, pts = [[x, y]]; for (var k = 0; k < steps; k++) { x += (R() - 0.5) * len; y += (R() - 0.5) * len; pts.push([x, y]); } paths.push(pts); }
    c.strokeStyle = style; c.lineWidth = width; c.lineJoin = 'round';
    wrapDraw(c, function (cc) { paths.forEach(function (pts) { cc.beginPath(); cc.moveTo(pts[0][0], pts[0][1]); for (var k = 1; k < pts.length; k++) cc.lineTo(pts[k][0], pts[k][1]); cc.stroke(); }); });
  }
  function seamBlobs(c, R, n, r0, r1, style) {
    var bl = []; for (var i = 0; i < n; i++) bl.push([R() * 256, R() * 256, r0 + R() * (r1 - r0), R() * 3]);
    c.fillStyle = style; wrapDraw(c, function (cc) { bl.forEach(function (b) { cc.beginPath(); cc.ellipse(b[0], b[1], b[2], b[2] * 0.7, b[3], 0, 7); cc.fill(); }); });
  }
  // tierra compacta: manchas suaves de humedad, grumos y grietas finas que cruzan las casillas
  function layerW1(c) {
    var R = rng(601); seamNoise(c, R, '#6b4a2e', 3600, 4, ['#5c3f26', '#7a5636', '#634329', '#80603f', '#6f4c2f']);
    seamBlobs(c, R, 22, 14, 34, 'rgba(40,24,10,0.12)'); seamBlobs(c, R, 16, 10, 26, 'rgba(160,120,80,0.08)');
    seamLines(c, R, 16, 5, 34, 'rgba(40,24,12,0.5)', 1.4);
    var pe = []; for (var i = 0; i < 90; i++) pe.push([R() * 256, R() * 256, 1 + R() * 2.2]);
    wrapDraw(c, function (cc) { pe.forEach(function (p) { cc.fillStyle = 'rgba(30,18,8,0.45)'; cc.beginPath(); cc.arc(p[0] + 0.8, p[1] + 0.8, p[2], 0, 7); cc.fill(); cc.fillStyle = '#9c7a55'; cc.beginPath(); cc.arc(p[0], p[1], p[2], 0, 7); cc.fill(); }); });
  }
  // piedra gris: roca maciza con fracturas irregulares (no bloques), vetas claras y marcas de taladro
  function layerW2(c) {
    var R = rng(602); seamNoise(c, R, '#7d7f83', 3000, 5, ['#6e7074', '#8a8c90', '#75777b', '#95979b', '#7a7c80']);
    seamBlobs(c, R, 18, 16, 40, 'rgba(40,42,48,0.12)'); seamBlobs(c, R, 14, 12, 30, 'rgba(200,202,206,0.07)');
    seamLines(c, R, 10, 6, 46, 'rgba(28,30,34,0.55)', 2.2);
    seamLines(c, R, 10, 6, 46, 'rgba(255,255,255,0.10)', 1);
    seamLines(c, R, 8, 3, 70, 'rgba(210,212,218,0.18)', 3);
    seamLines(c, R, 22, 2, 18, 'rgba(30,32,36,0.35)', 1);
  }
  // piedra oscura: casi negra, fracturas profundas y puntos de mineral (óxido y cristal)
  // pizarra oscura: láminas finas y paralelas, gris azulado
  function layerW4(c) {
    var R = rng(604); seamNoise(c, R, '#3e434e', 2600, 4, ['#353a44', '#474c58', '#3a3f4a', '#4e5462']);
    var ys = []; for (var y = 0; y < 256; y += 5 + R() * 9) ys.push([y, R()]);
    wrapDraw(c, function (cc) { ys.forEach(function (L) { cc.strokeStyle = L[1] < 0.5 ? 'rgba(15,17,24,0.5)' : 'rgba(170,180,200,0.12)'; cc.lineWidth = L[1] < 0.5 ? 1.6 : 1; cc.beginPath(); cc.moveTo(0, L[0]); for (var x = 0; x <= 256; x += 32) cc.lineTo(x, L[0] + Math.sin(x / 40 + L[1] * 6) * 2); cc.stroke(); }); });
    seamLines(c, R, 6, 4, 50, 'rgba(10,12,18,0.45)', 1.6);
  }
  // granito: grano claro moteado de rosa, gris y negro
  function layerW5(c) {
    var R = rng(605); seamNoise(c, R, '#a8989a', 3800, 4, ['#b8a6a2', '#9c8c8e', '#c4b2ac', '#8e8288']);
    var g = []; for (var i = 0; i < 700; i++) g.push([R() * 256, R() * 256, 1 + R() * 2.6, R()]);
    wrapDraw(c, function (cc) { g.forEach(function (p) { cc.fillStyle = p[3] < 0.35 ? 'rgba(30,28,32,0.75)' : p[3] < 0.6 ? 'rgba(220,170,160,0.6)' : p[3] < 0.8 ? 'rgba(245,240,235,0.55)' : 'rgba(110,100,105,0.6)'; cc.fillRect(p[0], p[1], p[2], p[2]); }); });
    seamLines(c, R, 6, 5, 50, 'rgba(40,34,36,0.4)', 1.8);
  }
  // obsidiana: negra y vítrea, con fracturas curvas brillantes
  function layerW6(c) {
    var R = rng(606); seamNoise(c, R, '#1c1824', 2200, 6, ['#16131d', '#231e2d', '#1a1622', '#2a2436']);
    seamBlobs(c, R, 14, 18, 44, 'rgba(120,100,160,0.07)');
    var arcs = []; for (var i = 0; i < 26; i++) arcs.push([R() * 256, R() * 256, 8 + R() * 26, R() * 6.28, 0.8 + R() * 1.6]);
    wrapDraw(c, function (cc) { arcs.forEach(function (a) { cc.strokeStyle = 'rgba(200,190,240,0.22)'; cc.lineWidth = 1.2; cc.beginPath(); cc.arc(a[0], a[1], a[2], a[3], a[3] + a[4]); cc.stroke(); cc.strokeStyle = 'rgba(0,0,0,0.5)'; cc.beginPath(); cc.arc(a[0] + 1.5, a[1] + 1.5, a[2], a[3], a[3] + a[4]); cc.stroke(); }); });
  }
  function layerW3(c) {
    var R = rng(603); seamNoise(c, R, '#34363c', 3200, 5, ['#2a2c31', '#3e4047', '#30323a', '#45474f']);
    seamBlobs(c, R, 16, 16, 40, 'rgba(0,0,0,0.16)');
    seamLines(c, R, 10, 6, 48, 'rgba(8,8,12,0.65)', 2.4);
    seamLines(c, R, 8, 6, 48, 'rgba(255,255,255,0.07)', 1);
    var m = []; for (var i = 0; i < 80; i++) m.push([R() * 256, R() * 256, 2 + R() * 3, R() < 0.7 ? '#a0522d' : '#c9d7ff']);
    wrapDraw(c, function (cc) { m.forEach(function (d) { cc.fillStyle = d[3]; cc.fillRect(d[0], d[1], d[2], d[2]); }); });
  }
  // pared de un escalón (franja con estratos), a lo largo de x
  function wallStrip(c) {
    // pared inclinada con capas de roca: arriba el borde con luz, franjas de colores (estratos) y abajo el pie oscuro
    var g = c.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, '#ddd0bc'); g.addColorStop(0.2, '#b9a993'); g.addColorStop(0.8, '#7a6c5c'); g.addColorStop(1, '#41382f');
    c.fillStyle = g; c.fillRect(0, 0, 128, 128);
    var R = rng(504), bands = [[18, 'rgba(120,80,45,0.35)'], [40, 'rgba(200,170,120,0.25)'], [58, 'rgba(90,85,80,0.35)'], [80, 'rgba(150,120,90,0.3)'], [100, 'rgba(60,50,45,0.35)']];
    // estratos con ondas que se repiten cada 128: la franja empalma con la de la casilla vecina sin corte
    bands.forEach(function (bd, n) { var p1 = R() * 6.28, p2 = R() * 6.28; c.fillStyle = bd[1]; c.beginPath(); c.moveTo(0, bd[0] + Math.sin(p1) * 3); for (var x = 8; x <= 128; x += 8) c.lineTo(x, bd[0] + Math.sin(p1 + x / 128 * 6.283 * (1 + n % 2)) * 3); for (x = 128; x >= 0; x -= 8) c.lineTo(x, bd[0] + 10 + Math.sin(p2 + x / 128 * 6.283 * 2) * 3); c.fill(); });
    for (var i = 0; i < 40; i++) { var x2 = 4 + R() * 120, y = 14 + R() * 108; c.fillStyle = R() < 0.5 ? 'rgba(255,245,230,0.22)' : 'rgba(30,22,16,0.32)'; c.beginPath(); c.arc(x2, y, 1.4 + R() * 2.6, 0, 7); c.fill(); }
    c.fillStyle = 'rgba(255,250,240,0.4)'; c.fillRect(0, 0, 128, 5);
  }
  // grietas que aparecen en el bloque mientras se rompe (transparente)
  function cracks(c) {
    var R = rng(517); c.strokeStyle = 'rgba(15,10,6,0.75)'; c.lineCap = 'round';
    for (var i = 0; i < 7; i++) { var x = R() * 128, y = R() * 128; c.lineWidth = 1.5 + R() * 2.5; c.beginPath(); c.moveTo(x, y); for (var k = 0; k < 5; k++) { x += (R() - 0.5) * 40; y += (R() - 0.5) * 40; c.lineTo(x, y); } c.stroke(); }
    c.fillStyle = 'rgba(0,0,0,0.18)'; c.fillRect(0, 0, 128, 128);
  }
  // rampa: losa de mortero con ranuras (baja hacia +y)
  function ramp(c) {
    var g = c.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, '#b9ab93'); g.addColorStop(1, '#6f6656');
    c.fillStyle = '#2b2824'; c.fillRect(6, 0, 116, 128);
    c.fillStyle = g; c.fillRect(12, 0, 104, 128);
    c.fillStyle = 'rgba(40,34,26,0.55)'; for (var k = 0; k < 9; k++) c.fillRect(14, 6 + k * 14, 100, 4);
    c.fillStyle = '#4a443b'; c.fillRect(6, 0, 7, 128); c.fillRect(115, 0, 7, 128);
  }
  // muro de cemento visto desde arriba: losa gruesa con biselado, juntas de encofrado y una franja de refuerzo
  function wallBlock(c) {
    c.fillStyle = '#1f1d1b'; rrect(c, 2, 2, 124, 124, 12); c.fill();
    var g = c.createLinearGradient(0, 6, 0, 122); g.addColorStop(0, '#d6d0c4'); g.addColorStop(1, '#948c7e');
    c.fillStyle = g; rrect(c, 7, 7, 114, 114, 9); c.fill();
    // bisel: luz arriba a la izquierda, sombra abajo a la derecha
    c.fillStyle = 'rgba(255,255,255,0.28)'; c.fillRect(12, 9, 104, 6); c.fillRect(9, 12, 6, 104);
    c.fillStyle = 'rgba(0,0,0,0.22)'; c.fillRect(12, 113, 104, 6); c.fillRect(113, 12, 6, 104);
    // cara superior un poco más clara con juntas de encofrado
    var t = c.createLinearGradient(0, 22, 0, 106); t.addColorStop(0, '#e4ded2'); t.addColorStop(1, '#aaa294'); c.fillStyle = t; c.fillRect(22, 22, 84, 84);
    c.fillStyle = 'rgba(60,54,46,0.35)'; c.fillRect(22, 63, 84, 2); c.fillRect(63, 22, 2, 84);
    var R = rng(505); for (var i = 0; i < 40; i++) { c.fillStyle = R() < 0.5 ? 'rgba(0,0,0,0.10)' : 'rgba(255,255,255,0.10)'; c.fillRect(22 + R() * 82, 22 + R() * 82, 2 + R() * 3, 2); }
    c.fillStyle = '#5b5650'; [[30, 30], [98, 30], [30, 98], [98, 98]].forEach(function (p) { c.beginPath(); c.arc(p[0], p[1], 3.5, 0, 7); c.fill(); });
  }
  // unión entre dos muros vecinos: la misma losa, sin bordes en medio
  function wallJoin(c) {
    var g = c.createLinearGradient(0, 6, 0, 122); g.addColorStop(0, '#d6d0c4'); g.addColorStop(1, '#948c7e');
    c.fillStyle = '#1f1d1b'; c.fillRect(0, 2, 128, 124);
    c.fillStyle = g; c.fillRect(0, 7, 128, 114);
    c.fillStyle = 'rgba(255,255,255,0.28)'; c.fillRect(0, 9, 128, 6); c.fillStyle = 'rgba(0,0,0,0.22)'; c.fillRect(0, 113, 128, 6);
    var t = c.createLinearGradient(0, 22, 0, 106); t.addColorStop(0, '#e4ded2'); t.addColorStop(1, '#aaa294'); c.fillStyle = t; c.fillRect(0, 22, 128, 84);
    c.fillStyle = 'rgba(60,54,46,0.35)'; c.fillRect(0, 63, 128, 2);
  }

  // muro continuo: una tira a lo largo de x que empalma sin costura (se estira de centro a centro entre muros vecinos)
  function wallStripC(c) {
    c.fillStyle = '#1c1a18'; c.fillRect(0, 8, 128, 112);
    var g = c.createLinearGradient(0, 12, 0, 116); g.addColorStop(0, '#d9d3c7'); g.addColorStop(0.5, '#b9b2a5'); g.addColorStop(1, '#8b8376');
    c.fillStyle = g; c.fillRect(0, 12, 128, 104);
    // parapeto: almenas en los dos bordes (período 32, empalma)
    for (var k = 0; k < 4; k++) { var x = k * 32 + 4; c.fillStyle = '#ebe6dc'; c.fillRect(x, 13, 22, 15); c.fillRect(x, 100, 22, 15); c.fillStyle = 'rgba(0,0,0,0.28)'; c.fillRect(x, 26, 22, 3); c.fillRect(x, 113, 22, 2); c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(x, 13, 22, 2); c.fillRect(x, 100, 22, 2); }
    // pasarela al medio, más honda, con juntas de losa
    var w = c.createLinearGradient(0, 32, 0, 96); w.addColorStop(0, '#6f6a63'); w.addColorStop(1, '#8a847a'); c.fillStyle = w; c.fillRect(0, 32, 128, 64);
    c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(0, 32, 128, 3); c.fillStyle = 'rgba(255,255,255,0.15)'; c.fillRect(0, 93, 128, 3);
    c.fillStyle = 'rgba(40,36,30,0.45)'; for (k = 0; k < 4; k++) c.fillRect(k * 32 + 15, 35, 2, 58);
    var R = rng(919); for (var i = 0; i < 70; i++) { c.fillStyle = R() < 0.5 ? 'rgba(0,0,0,0.10)' : 'rgba(255,255,255,0.08)'; c.fillRect(R() * 126, 34 + R() * 58, 2 + R() * 3, 1.5); }
  }
  // poste en cada casilla del muro: tapa de hormigón biselada con 4 pernos
  function wallPost(c) {
    c.fillStyle = '#1c1a18'; rrect(c, 6, 6, 116, 116, 16); c.fill();
    var g = c.createLinearGradient(0, 10, 0, 118); g.addColorStop(0, '#e4ded2'); g.addColorStop(1, '#958d80'); c.fillStyle = g; rrect(c, 10, 10, 108, 108, 13); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.3)'; c.fillRect(20, 13, 88, 4); c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(20, 111, 88, 4);
    var t = c.createLinearGradient(0, 30, 0, 98); t.addColorStop(0, '#cfc8bb'); t.addColorStop(1, '#a39b8e'); c.fillStyle = t; rrect(c, 30, 30, 68, 68, 8); c.fill();
    c.strokeStyle = 'rgba(60,54,46,0.45)'; c.lineWidth = 2; rrect(c, 30, 30, 68, 68, 8); c.stroke();
    [[22, 22], [106, 22], [22, 106], [106, 106]].forEach(function (p) { c.fillStyle = '#4c4842'; c.beginPath(); c.arc(p[0], p[1], 5, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,0.35)'; c.beginPath(); c.arc(p[0] - 1.5, p[1] - 1.5, 1.6, 0, 7); c.fill(); });
  }
  // refuerzo: placas de acero remachadas sobre el muro (misma forma que la tira)
  function wallMetal(c) {
    c.fillStyle = 'rgba(0,0,0,0)'; c.clearRect(0, 0, 128, 128);
    for (var k = 0; k < 2; k++) {
      var x = k * 64; var g = c.createLinearGradient(0, 14, 0, 114); g.addColorStop(0, '#aeb6c1'); g.addColorStop(1, '#5f6772');
      c.fillStyle = g; c.fillRect(x + 1, 14, 62, 16); c.fillRect(x + 1, 98, 62, 16);
      c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(x + 1, 14, 62, 2); c.fillRect(x + 1, 98, 62, 2);
      c.fillStyle = '#3d434b'; for (var r = 0; r < 4; r++) { c.beginPath(); c.arc(x + 8 + r * 16, 22, 2.2, 0, 7); c.fill(); c.beginPath(); c.arc(x + 8 + r * 16, 106, 2.2, 0, 7); c.fill(); }
      c.fillStyle = 'rgba(30,34,40,0.6)'; c.fillRect(x + 62, 14, 2, 16); c.fillRect(x + 62, 98, 2, 16);
    }
    c.fillStyle = 'rgba(120,130,145,0.55)'; c.fillRect(0, 58, 128, 12); c.fillStyle = 'rgba(255,255,255,0.25)'; c.fillRect(0, 58, 128, 2);
  }
  // musgo o polvo (se tiñe según el bioma)
  function mossPatch(c) { var R = rng(1203); for (var i = 0; i < 26; i++) { var x = 8 + R() * 112, y = 14 + R() * 100, r = 3 + R() * 9; c.fillStyle = 'rgba(255,255,255,' + (0.35 + R() * 0.5) + ')'; c.beginPath(); c.ellipse(x, y, r, r * (0.5 + R() * 0.5), R() * 3, 0, 7); c.fill(); } }

  // ---------- puentes (x = a lo largo del puente) ----------
  function deckWood(c) { var R = rng(1301); for (var k = 0; k < 8; k++) { var x = k * 16; c.fillStyle = 'hsl(' + (26 + R() * 8) + ',' + (40 + R() * 12) + '%,' + (30 + R() * 10) + '%)'; c.fillRect(x + 1, 0, 14, 128); c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(x, 0, 1.5, 128); c.fillStyle = 'rgba(255,230,190,0.12)'; c.fillRect(x + 2, 0, 2, 128); c.fillStyle = '#3a3026'; c.fillRect(x + 6, 10, 3, 3); c.fillRect(x + 6, 115, 3, 3); }
    c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(0, 0, 128, 6); c.fillRect(0, 122, 128, 6); }
  function deckCement(c) { var g = c.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, '#cfc9bd'); g.addColorStop(0.5, '#bdb6a9'); g.addColorStop(1, '#a39b8e'); c.fillStyle = g; c.fillRect(0, 0, 128, 128);
    c.fillStyle = 'rgba(60,54,46,0.4)'; c.fillRect(0, 0, 2, 128); c.fillRect(64, 0, 2, 128); c.fillStyle = 'rgba(255,255,255,0.15)'; c.fillRect(2, 0, 2, 128); c.fillRect(66, 0, 2, 128);
    c.fillStyle = 'rgba(80,74,66,0.35)'; c.fillRect(0, 62, 128, 4); var R = rng(1302); for (var i = 0; i < 60; i++) { c.fillStyle = R() < 0.5 ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.08)'; c.fillRect(R() * 126, R() * 126, 2 + R() * 3, 1.5); } }
  function deckMetal(c) { treadPlate(c, lgRand(1412), { x: 0, y: 0, w: 128, h: 128, paint: '#59615c', cell: 16, rust: 4 });
    c.fillStyle = 'rgba(255,255,255,0.12)'; c.fillRect(0, 0, 128, 3); c.fillStyle = '#2b3036'; c.fillRect(0, 0, 4, 128); c.fillRect(62, 0, 4, 128); c.fillStyle = '#6d7580'; c.fillRect(1, 0, 2, 128); c.fillRect(63, 0, 2, 128); }
  // barandas (tira delgada a lo largo de x)
  function railWood(c) { c.fillStyle = '#5a4130'; c.fillRect(0, 40, 128, 20); c.fillStyle = 'rgba(255,230,190,0.2)'; c.fillRect(0, 40, 128, 4); c.fillStyle = '#3b2b20'; for (var k = 0; k < 4; k++) c.fillRect(k * 32 + 12, 30, 10, 40);
    c.strokeStyle = '#c9b27a'; c.lineWidth = 4; c.beginPath(); for (k = 0; k <= 4; k++) { var x = k * 32 + 17; if (k === 0) c.moveTo(x - 32, 90); c.quadraticCurveTo(x - 16, 104, x, 90); } c.stroke(); }
  function railCement(c) { c.fillStyle = '#1e1c1a'; c.fillRect(0, 20, 128, 88); var g = c.createLinearGradient(0, 24, 0, 104); g.addColorStop(0, '#e2dccf'); g.addColorStop(1, '#9d9588'); c.fillStyle = g; c.fillRect(0, 24, 128, 80);
    c.fillStyle = 'rgba(40,36,30,0.55)'; for (var k = 0; k < 4; k++) { c.beginPath(); c.moveTo(k * 32 + 6, 104); c.lineTo(k * 32 + 6, 74); c.arc(k * 32 + 16, 74, 10, Math.PI, 0); c.lineTo(k * 32 + 26, 104); c.fill(); } c.fillStyle = 'rgba(255,255,255,0.3)'; c.fillRect(0, 24, 128, 6); }
  function railMetal(c) { c.fillStyle = '#2b3036'; c.fillRect(0, 22, 128, 10); c.fillRect(0, 96, 128, 10); c.strokeStyle = '#7d8793'; c.lineWidth = 6; for (var k = 0; k < 4; k++) { c.beginPath(); c.moveTo(k * 32, 28); c.lineTo(k * 32 + 32, 100); c.moveTo(k * 32 + 32, 28); c.lineTo(k * 32, 100); c.stroke(); }
    c.fillStyle = '#9aa4b0'; c.fillRect(0, 24, 128, 5); c.fillRect(0, 98, 128, 5); }
  // camino de grava (se repite sin cortes: piedritas sueltas sobre tierra apisonada)
  function gravelPath(c) {
    c.fillStyle = '#8a7b66'; c.fillRect(0, 0, 128, 128); var R = rng(1777);
    for (var i = 0; i < 900; i++) { var x = R() * 128, y = R() * 128, r = 1 + R() * 3.2, t = R(); c.fillStyle = t < 0.3 ? '#6d6253' : t < 0.6 ? '#a3967f' : t < 0.8 ? '#7a7066' : '#b9ad97';
      c.beginPath(); c.ellipse(x, y, r, r * (0.6 + R() * 0.4), R() * 3, 0, 6.29); c.fill(); }
    for (i = 0; i < 260; i++) { c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(R() * 128, R() * 128, 1.5, 1.5); }
    // huellas de orugas, muy suaves
    c.fillStyle = 'rgba(60,50,40,0.10)'; c.fillRect(18, 0, 26, 128); c.fillRect(84, 0, 26, 128);
  }
  // borde del camino: piedras más grandes y pasto que asoma (tira a lo largo de x, el camino queda hacia abajo)
  function pathEdge(c) {
    var R = rng(1778); var g = c.createLinearGradient(0, 30, 0, 90); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(40,32,24,0.35)'); c.fillStyle = g; c.fillRect(0, 30, 128, 64);
    for (var i = 0; i < 26; i++) { var x = i * 5 + R() * 4, y = 70 + R() * 14, r = 4 + R() * 5; c.fillStyle = '#5d564c'; c.beginPath(); c.ellipse(x, y + 2, r, r * 0.7, 0, 0, 6.29); c.fill(); c.fillStyle = R() < 0.5 ? '#9b9282' : '#857c6d'; c.beginPath(); c.ellipse(x, y, r, r * 0.7, 0, 0, 6.29); c.fill(); }
  }
  // borde del camino: una mata dispareja del suelo de al lado (blanca, se tiñe: pasto, nieve, tierra, arena)
  function pathLip(c) {
    var R = rng(4417);
    for (var i = 0; i < 16; i++) { var a = R() * 6.283, d = R() * 34, x = 64 + Math.cos(a) * d, y = 64 + Math.sin(a) * d * 0.8, r = 9 + R() * 14;
      c.fillStyle = 'rgba(255,255,255,' + (0.5 + R() * 0.45).toFixed(2) + ')'; c.beginPath();
      for (var k = 0; k < 9; k++) { var aa = k / 9 * 6.283, rr = r * (0.65 + R() * 0.5); k ? c.lineTo(x + Math.cos(aa) * rr, y + Math.sin(aa) * rr) : c.moveTo(x + Math.cos(aa) * rr, y + Math.sin(aa) * rr); } c.fill(); }
    // matas y briznas que asoman
    c.strokeStyle = 'rgba(255,255,255,0.85)'; c.lineCap = 'round';
    for (i = 0; i < 22; i++) { var bx = 20 + R() * 88, by = 30 + R() * 70, ba = R() * 6.283, bl = 6 + R() * 10; c.lineWidth = 1.5 + R() * 2; c.beginPath(); c.moveTo(bx, by); c.lineTo(bx + Math.cos(ba) * bl, by + Math.sin(ba) * bl); c.stroke(); }
    for (i = 0; i < 30; i++) { c.fillStyle = 'rgba(0,0,0,' + (0.08 + R() * 0.14).toFixed(2) + ')'; c.beginPath(); c.arc(24 + R() * 80, 28 + R() * 72, 2 + R() * 4, 0, 6.29); c.fill(); }
  }
  // esquina de afuera redondeada: el suelo tapa la punta del camino (borde disparejo)
  function pathLipC(c) {
    // todo menos un cuarto de círculo disparejo con centro en la esquina de abajo a la derecha (hacia adentro del camino)
    var R = rng(4418);
    c.save(); c.fillStyle = 'rgba(255,255,255,0.95)'; c.fillRect(0, 0, 128, 128); c.globalCompositeOperation = 'destination-out'; c.fillStyle = '#000'; c.beginPath(); c.moveTo(128, 128);
    for (var k = 0; k <= 16; k++) { var a3 = k / 16 * Math.PI / 2, r3 = 74 + R() * 18; c.lineTo(128 - r3 * Math.cos(a3), 128 - r3 * Math.sin(a3)); } c.closePath(); c.fill(); c.restore();
    for (k = 0; k < 10; k++) { c.fillStyle = 'rgba(0,0,0,' + (0.08 + R() * 0.12).toFixed(2) + ')'; c.beginPath(); c.arc(R() * 50, R() * 50, 2 + R() * 4, 0, 6.29); c.fill(); }
  }
  // la grava se oscurece justo en la orilla (como hundida en el suelo); abajo = la orilla
  function pathShade(c) { var g = c.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.65, 'rgba(0,0,0,0.18)'); g.addColorStop(1, 'rgba(0,0,0,0.5)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); }
  // piedritas de grava que se escaparon del camino
  function pathPebbles(c) { var R = rng(4419); for (var i = 0; i < 9; i++) { var x = 14 + R() * 100, y = 14 + R() * 100, r = 3 + R() * 5; c.fillStyle = 'rgba(0,0,0,0.35)'; c.beginPath(); c.ellipse(x + 1.5, y + 2, r, r * 0.75, 0, 0, 6.29); c.fill(); c.fillStyle = R() < 0.5 ? '#9b9282' : '#7d7466'; c.beginPath(); c.ellipse(x, y, r, r * 0.75, R() * 3, 0, 6.29); c.fill(); c.fillStyle = 'rgba(255,255,255,0.25)'; c.beginPath(); c.arc(x - r * 0.3, y - r * 0.3, r * 0.35, 0, 6.29); c.fill(); } }
  // unión entre piezas de transporte: placa de acero atornillada que tapa la junta (horizontal, a lo largo de x)
  function beltJoin(c) { c.fillStyle = '#2b2d31'; rrect(c, 4, 40, 120, 48, 8); c.fill(); var g = c.createLinearGradient(0, 44, 0, 84); g.addColorStop(0, '#8c929c'); g.addColorStop(1, '#4f545c'); c.fillStyle = g; rrect(c, 8, 44, 112, 40, 6); c.fill(); c.fillStyle = 'rgba(255,255,255,0.25)'; c.fillRect(12, 46, 104, 3); c.fillStyle = '#30333a'; [24, 104].forEach(function (x) { c.beginPath(); c.arc(x, 64, 6, 0, 7); c.fill(); }); c.fillStyle = '#a7adb6'; [24, 104].forEach(function (x) { c.beginPath(); c.arc(x - 1, 63, 3, 0, 7); c.fill(); }); }
  // boca hacia el núcleo: canaleta con bordes de aviso (arriba = el lado de la pieza, abajo = el núcleo)
  function corePort(c) { c.fillStyle = '#1e2024'; rrect(c, 6, 20, 116, 88, 10); c.fill(); var g = c.createLinearGradient(0, 24, 0, 104); g.addColorStop(0, '#9aa0aa'); g.addColorStop(1, '#5a5f68'); c.fillStyle = g; rrect(c, 10, 24, 108, 80, 8); c.fill();
    c.fillStyle = '#121316'; rrect(c, 30, 36, 68, 60, 6); c.fill(); var g2 = c.createLinearGradient(0, 36, 0, 96); g2.addColorStop(0, 'rgba(255,255,255,0.12)'); g2.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g2; c.fillRect(30, 36, 68, 30);
    c.fillStyle = '#e0b62b'; c.fillRect(10, 24, 14, 80); c.fillRect(104, 24, 14, 80); c.fillStyle = '#1d1d1f'; for (var k = 0; k < 6; k++) { c.fillRect(10, 26 + k * 14, 14, 6); c.fillRect(104, 26 + k * 14, 14, 6); } }
  // lo que llevan las cintas: cada cosa con su forma y su textura (dibujado una vez, chico)
  function itemDraw(c, k) {
    var R = rng(5000 + k.length * 31 + k.charCodeAt(0));
    function chunk(col, dark, vein) { var pts = []; for (var i = 0; i < 7; i++) { var a = i / 7 * 6.283 + R() * 0.5, r = 30 + R() * 14; pts.push([64 + Math.cos(a) * r, 66 + Math.sin(a) * r * 0.85]); }
      c.fillStyle = 'rgba(0,0,0,0.35)'; c.beginPath(); pts.forEach(function (p, i) { i ? c.lineTo(p[0] + 4, p[1] + 6) : c.moveTo(p[0] + 4, p[1] + 6); }); c.fill();
      c.fillStyle = dark; c.beginPath(); pts.forEach(function (p, i) { i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]); }); c.fill();
      c.fillStyle = col; c.beginPath(); pts.forEach(function (p, i) { var x = 64 + (p[0] - 64) * 0.86 - 4, y = 66 + (p[1] - 66) * 0.86 - 5; i ? c.lineTo(x, y) : c.moveTo(x, y); }); c.fill();
      c.fillStyle = 'rgba(255,255,255,0.22)'; c.beginPath(); c.moveTo(pts[4][0] * 0.6 + 26, pts[4][1] * 0.6 + 22); c.lineTo(64, 50); c.lineTo(pts[6][0] * 0.6 + 24, pts[6][1] * 0.6 + 24); c.fill();
      if (vein) { c.strokeStyle = vein; c.lineWidth = 5; for (var v = 0; v < 3; v++) { c.beginPath(); var x0 = 42 + R() * 40, y0 = 46 + R() * 36; c.moveTo(x0, y0); c.lineTo(x0 + 10 + R() * 8, y0 + 4 - R() * 10); c.lineTo(x0 + 18, y0 + R() * 10); c.stroke(); } } }
    if (k === 'piedra') chunk('#9a9a9e', '#5e5e63');
    else if (k === 'oscura') chunk('#4a4a52', '#26262b');
    else if (k === 'hierro') chunk('#8c6a58', '#4e3a30', '#d06a2a');
    else if (k === 'carbon') { [[50, 70, 24], [78, 62, 22], [62, 46, 18]].forEach(function (b) { c.fillStyle = 'rgba(0,0,0,0.35)'; c.beginPath(); c.arc(b[0] + 4, b[1] + 5, b[2], 0, 7); c.fill(); c.fillStyle = '#17171a'; c.beginPath(); c.moveTo(b[0] - b[2], b[1]); c.lineTo(b[0] - b[2] * 0.3, b[1] - b[2]); c.lineTo(b[0] + b[2], b[1] - b[2] * 0.4); c.lineTo(b[0] + b[2] * 0.7, b[1] + b[2] * 0.8); c.lineTo(b[0] - b[2] * 0.5, b[1] + b[2]); c.fill(); c.fillStyle = 'rgba(190,200,220,0.55)'; c.beginPath(); c.moveTo(b[0] - b[2] * 0.3, b[1] - b[2] * 0.8); c.lineTo(b[0] + b[2] * 0.6, b[1] - b[2] * 0.4); c.lineTo(b[0], b[1] - b[2] * 0.2); c.fill(); }); }
    else if (k === 'polvora') { c.fillStyle = 'rgba(0,0,0,0.3)'; c.beginPath(); c.ellipse(68, 80, 40, 24, 0, 0, 7); c.fill(); c.fillStyle = '#2c2c30'; c.beginPath(); c.ellipse(64, 74, 40, 26, 0, 0, 7); c.fill(); c.fillStyle = '#3e3e44'; c.beginPath(); c.ellipse(60, 68, 28, 16, 0, 0, 7); c.fill();
      for (var pv = 0; pv < 30; pv++) { c.fillStyle = R() < 0.7 ? '#18181b' : (R() < 0.5 ? '#6a6a70' : '#c9b04a'); c.fillRect(30 + R() * 64, 56 + R() * 34, 2, 2); } }
    else if (k === 'a99' || k === 'a99L' || k === 'a99P') { var LT = k === 'a99L', AP = k === 'a99P', box = LT ? '#8f9aa6' : AP ? '#2f3236' : '#4f5a3a', dk = LT ? '#5c6670' : AP ? '#1c1e21' : '#2e3522', band = LT ? '#4a8fd6' : AP ? '#d63a3a' : '#e2b52e';
      c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(18, 30, 100, 76); c.fillStyle = '#1b1c1f'; c.fillRect(12, 24, 100, 76); c.fillStyle = box; c.fillRect(15, 27, 94, 70); c.fillStyle = dk; c.fillRect(21, 33, 82, 50); c.fillStyle = band; c.fillRect(15, 86, 94, 8);
      // V0.7.29.6: las balas acostadas en la caja, de perfil (casquillo, cuello y punta), una sobre otra
      for (var cr = 0; cr < 5; cr++) { var yy = 37 + cr * 9.4, csA = LT ? '#e4e9ef' : '#9aa1aa', csB = LT ? '#aeb6c0' : '#5f666f', tpA = AP ? '#4a4e56' : '#d98a4c', tpB = AP ? '#1f2125' : '#8c4a22';
        c.fillStyle = '#121316'; c.fillRect(24, yy - 0.5, 78, 8.6);
        var gc = c.createLinearGradient(0, yy, 0, yy + 7.6); gc.addColorStop(0, csB); gc.addColorStop(0.35, csA); gc.addColorStop(1, csB); c.fillStyle = gc; c.fillRect(26, yy + 0.4, 46, 6.8); /* casquillo */
        c.fillStyle = csB; c.fillRect(26, yy, 3, 7.6); c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(30, yy + 0.4, 1.4, 6.8); /* culote y su ranura */
        c.fillStyle = gc; c.beginPath(); c.moveTo(72, yy + 0.4); c.lineTo(78, yy + 1.8); c.lineTo(78, yy + 5.8); c.lineTo(72, yy + 7.2); c.closePath(); c.fill(); /* cuello */
        var gt = c.createLinearGradient(0, yy, 0, yy + 7.6); gt.addColorStop(0, tpB); gt.addColorStop(0.4, tpA); gt.addColorStop(1, tpB); c.fillStyle = gt; c.beginPath(); c.moveTo(78, yy + 1.6); c.lineTo(88, yy + 1.6); c.quadraticCurveTo(99, yy + 3.8, 101, yy + 3.8); c.quadraticCurveTo(99, yy + 3.8, 88, yy + 6); c.lineTo(78, yy + 6); c.closePath(); c.fill(); /* punta */
        if (AP) { c.fillStyle = '#d63a3a'; c.fillRect(80, yy + 1.6, 2.5, 4.4); } else { c.fillStyle = '#5a2e14'; c.fillRect(80, yy + 1.6, 1.5, 4.4); } /* banda */
        c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(34, yy + 1.6, 34, 1); }
      c.fillStyle = '#1b1c1f'; c.fillRect(54, 20, 16, 7); c.fillStyle = dk; c.fillRect(56, 18, 12, 6); }
    else if (k === 'aluminio') { [[22, 60], [40, 40], [58, 66]].forEach(function (p, i) { c.fillStyle = 'rgba(0,0,0,0.35)'; c.beginPath(); c.moveTo(p[0] + 6, p[1] + 30); c.lineTo(p[0] + 66, p[1] + 30); c.lineTo(p[0] + 58, p[1] + 10); c.lineTo(p[0] + 14, p[1] + 10); c.fill();
        var g = c.createLinearGradient(p[0], p[1], p[0] + 60, p[1] + 26); g.addColorStop(0, '#f4f7fa'); g.addColorStop(0.5, '#c2c9d2'); g.addColorStop(1, '#8e97a3'); c.fillStyle = '#5c6470'; c.beginPath(); c.moveTo(p[0], p[1] + 26); c.lineTo(p[0] + 62, p[1] + 26); c.lineTo(p[0] + 54, p[1] + 4); c.lineTo(p[0] + 8, p[1] + 4); c.fill();
        c.fillStyle = g; c.beginPath(); c.moveTo(p[0] + 3, p[1] + 23); c.lineTo(p[0] + 59, p[1] + 23); c.lineTo(p[0] + 52, p[1] + 7); c.lineTo(p[0] + 10, p[1] + 7); c.fill(); c.fillStyle = 'rgba(255,255,255,0.7)'; c.fillRect(p[0] + 12, p[1] + 9, 38, 3); c.fillStyle = 'rgba(80,90,105,0.5)'; c.fillRect(p[0] + 20, p[1] + 14, 22, 2); }); }
    else if (k === 'carbonN') { [[50, 70, 24], [78, 62, 22], [62, 46, 18]].forEach(function (b) { c.fillStyle = 'rgba(0,0,0,0.35)'; c.beginPath(); c.arc(b[0] + 4, b[1] + 5, b[2], 0, 7); c.fill(); c.fillStyle = '#231b16'; c.beginPath(); c.moveTo(b[0] - b[2], b[1]); c.lineTo(b[0] - b[2] * 0.3, b[1] - b[2]); c.lineTo(b[0] + b[2], b[1] - b[2] * 0.4); c.lineTo(b[0] + b[2] * 0.7, b[1] + b[2] * 0.8); c.lineTo(b[0] - b[2] * 0.5, b[1] + b[2]); c.fill(); c.fillStyle = 'rgba(200,180,160,0.45)'; c.beginPath(); c.moveTo(b[0] - b[2] * 0.3, b[1] - b[2] * 0.8); c.lineTo(b[0] + b[2] * 0.6, b[1] - b[2] * 0.4); c.lineTo(b[0], b[1] - b[2] * 0.2); c.fill(); });
      for (var cn = 0; cn < 26; cn++) { var cb = [[50, 70, 24], [78, 62, 22], [62, 46, 18]][cn % 3], ca = R() * 6.283, cr = R() * cb[2] * 0.62; c.fillStyle = R() < 0.55 ? (R() < 0.5 ? '#8a5a32' : '#6b4426') : (R() < 0.5 ? '#e8e2d6' : '#c9c1b3'); c.fillRect(cb[0] + Math.cos(ca) * cr - 1.5, cb[1] + Math.sin(ca) * cr - 1.5, 3 + (cn % 2), 3); } }
    else if (k === 'litio') { [[54, 74, -0.3, 30], [72, 70, 0.25, 36], [62, 80, 0, 22]].forEach(function (b) { c.save(); c.translate(b[0], b[1]); c.rotate(b[2]); c.fillStyle = '#7f93c4'; c.beginPath(); c.moveTo(0, -b[3]); c.lineTo(9, -b[3] + 10); c.lineTo(8, 10); c.lineTo(-8, 10); c.lineTo(-9, -b[3] + 10); c.fill(); c.fillStyle = '#d6e2ff'; c.beginPath(); c.moveTo(0, -b[3]); c.lineTo(9, -b[3] + 10); c.lineTo(2, 8); c.lineTo(0, 8); c.fill(); c.restore(); }); }
    else if (k === 'tierra') { c.fillStyle = 'rgba(0,0,0,0.3)'; c.beginPath(); c.ellipse(68, 74, 40, 28, 0, 0, 7); c.fill(); c.fillStyle = '#5a3d24'; c.beginPath(); c.ellipse(64, 68, 38, 28, 0.2, 0, 7); c.fill(); for (var i = 0; i < 22; i++) { c.fillStyle = R() < 0.5 ? '#7a5534' : '#3e2a18'; c.beginPath(); c.arc(36 + R() * 56, 48 + R() * 40, 3 + R() * 5, 0, 7); c.fill(); } }
    else if (k === 'arena') { c.fillStyle = 'rgba(0,0,0,0.25)'; c.beginPath(); c.ellipse(68, 82, 44, 22, 0, 0, 7); c.fill(); var g = c.createRadialGradient(56, 56, 4, 64, 70, 44); g.addColorStop(0, '#f3dfa6'); g.addColorStop(1, '#b99a58'); c.fillStyle = g; c.beginPath(); c.ellipse(64, 72, 42, 30, 0, 0, 7); c.fill(); for (i = 0; i < 40; i++) { c.fillStyle = R() < 0.5 ? 'rgba(255,245,210,0.7)' : 'rgba(140,110,60,0.6)'; c.fillRect(28 + R() * 72, 46 + R() * 50, 2, 2); } }
    else if (k === 'madera') { c.fillStyle = 'rgba(0,0,0,0.35)'; rrect(c, 16, 50, 100, 36, 14); c.fill(); c.fillStyle = '#7a4f2a'; rrect(c, 12, 44, 100, 36, 14); c.fill(); c.strokeStyle = '#5a3818'; c.lineWidth = 3; for (i = 0; i < 4; i++) { c.beginPath(); c.moveTo(26, 52 + i * 7); c.lineTo(92, 52 + i * 7 + R() * 3); c.stroke(); } c.fillStyle = '#c89a62'; c.beginPath(); c.ellipse(100, 62, 12, 17, 0, 0, 7); c.fill(); c.strokeStyle = '#8a5f34'; c.lineWidth = 2; c.beginPath(); c.ellipse(100, 62, 7, 10, 0, 0, 7); c.stroke(); }
    else if (k === 'hojas') { [[-0.6, '#4f8a3a'], [0.1, '#66a64a'], [0.8, '#3f7a30']].forEach(function (L) { c.save(); c.translate(64, 76); c.rotate(L[0]); c.fillStyle = L[1]; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(22, -24, 0, -50); c.quadraticCurveTo(-22, -24, 0, 0); c.fill(); c.strokeStyle = 'rgba(20,50,15,0.6)'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -46); c.stroke(); c.restore(); }); }
    else if (k === 'paja') { c.fillStyle = 'rgba(0,0,0,0.3)'; rrect(c, 22, 40, 90, 54, 10); c.fill(); for (i = 0; i < 26; i++) { c.strokeStyle = R() < 0.5 ? '#e2c86e' : '#b8993f'; c.lineWidth = 3; var yy = 38 + i * 2; c.beginPath(); c.moveTo(18 + R() * 6, yy); c.lineTo(108 - R() * 6, yy + R() * 3 - 1.5); c.stroke(); } c.fillStyle = '#7a5a2a'; c.fillRect(44, 34, 7, 60); c.fillRect(78, 34, 7, 60); }
    else if (k === 'agua') { c.fillStyle = 'rgba(0,0,0,0.3)'; rrect(c, 38, 30, 56, 72, 10); c.fill(); var g3 = c.createLinearGradient(34, 0, 90, 0); g3.addColorStop(0, '#2f5f96'); g3.addColorStop(0.5, '#5d9ad6'); g3.addColorStop(1, '#244a78'); c.fillStyle = g3; rrect(c, 34, 26, 56, 72, 10); c.fill(); c.fillStyle = '#9aa0aa'; c.fillRect(34, 40, 56, 5); c.fillRect(34, 78, 56, 5); c.fillStyle = '#c9d8ea'; c.fillRect(54, 18, 16, 10); }
    else if (k === 'piezas') { c.save(); c.translate(64, 64); c.fillStyle = 'rgba(0,0,0,0.3)'; c.beginPath(); c.arc(4, 5, 36, 0, 7); c.fill(); c.fillStyle = '#8a9099'; for (i = 0; i < 8; i++) { c.save(); c.rotate(i * Math.PI / 4); c.fillRect(-7, -40, 14, 14); c.restore(); } c.beginPath(); c.arc(0, 0, 30, 0, 7); c.fill(); c.fillStyle = '#b8bec7'; c.beginPath(); c.arc(-3, -3, 24, 0, 7); c.fill(); c.fillStyle = '#2a2c30'; c.beginPath(); c.arc(0, 0, 10, 0, 7); c.fill(); c.restore(); }
    else if (k === 'mortero') { c.fillStyle = 'rgba(0,0,0,0.3)'; rrect(c, 28, 32, 80, 70, 14); c.fill(); c.fillStyle = '#cfc4ad'; rrect(c, 24, 26, 80, 70, 14); c.fill(); c.fillStyle = '#b3a78e'; c.fillRect(24, 26, 80, 10); c.fillRect(24, 86, 80, 10); c.fillStyle = '#7d6f57'; rrect(c, 44, 48, 40, 22, 4); c.fill(); c.fillStyle = 'rgba(255,255,255,0.3)'; c.fillRect(30, 40, 4, 40); }
    else if (k === 'metal') { c.fillStyle = 'rgba(0,0,0,0.35)'; c.beginPath(); c.moveTo(24, 86); c.lineTo(112, 86); c.lineTo(100, 60); c.lineTo(36, 60); c.fill(); c.fillStyle = '#7d838c'; c.beginPath(); c.moveTo(18, 80); c.lineTo(106, 80); c.lineTo(94, 52); c.lineTo(30, 52); c.fill(); c.fillStyle = '#d4d9e0'; c.beginPath(); c.moveTo(30, 52); c.lineTo(94, 52); c.lineTo(88, 62); c.lineTo(36, 62); c.fill(); c.fillStyle = 'rgba(255,255,255,0.5)'; c.fillRect(40, 54, 30, 3); }
    else if (k === 'silicio') { c.fillStyle = 'rgba(0,0,0,0.35)'; c.beginPath(); c.arc(68, 70, 38, 0, 7); c.fill(); var g4 = c.createLinearGradient(30, 30, 100, 100); g4.addColorStop(0, '#6a7090'); g4.addColorStop(0.5, '#a7aed0'); g4.addColorStop(1, '#3c4160'); c.fillStyle = g4; c.beginPath(); c.arc(64, 64, 36, 0, 7); c.fill(); c.strokeStyle = 'rgba(255,255,255,0.25)'; c.lineWidth = 2; for (i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(40, 64 + i * 10); c.lineTo(88, 64 + i * 10); c.stroke(); c.beginPath(); c.moveTo(64 + i * 10, 40); c.lineTo(64 + i * 10, 88); c.stroke(); } }
    else if (k === 'fertilizante') fertBag(c);
    else if (k === 'vidrio') { // lámina de vidrio: cuadrado celeste translúcido con borde claro y dos brillos
      c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(30, 32, 76, 70); c.fillStyle = '#5f8c96'; c.fillRect(24, 24, 76, 70); c.fillStyle = 'rgba(190,235,245,0.85)'; c.fillRect(28, 28, 68, 62); c.fillStyle = 'rgba(120,190,205,0.6)'; c.fillRect(28, 70, 68, 20);
      c.fillStyle = 'rgba(255,255,255,0.85)'; c.fillRect(36, 34, 6, 30); c.fillRect(46, 34, 4, 18); c.fillStyle = 'rgba(255,255,255,0.5)'; c.fillRect(28, 28, 68, 3); }
    else if (k === 'cable') { // rollo de cable: anillo de cobre con forro negro y la punta suelta
      c.fillStyle = 'rgba(0,0,0,0.35)'; c.beginPath(); c.arc(68, 70, 38, 0, 7); c.fill(); c.fillStyle = '#1c1c1e'; c.beginPath(); c.arc(64, 64, 38, 0, 7); c.fill();
      for (i = 0; i < 4; i++) { c.strokeStyle = i % 2 ? '#a85a2a' : '#d98a4a'; c.lineWidth = 5; c.beginPath(); c.arc(64, 64, 32 - i * 5, 0, 7); c.stroke(); }
      c.fillStyle = '#3a3a3e'; c.beginPath(); c.arc(64, 64, 11, 0, 7); c.fill(); c.fillStyle = '#121214'; c.beginPath(); c.arc(64, 64, 6, 0, 7); c.fill();
      c.strokeStyle = '#1c1c1e'; c.lineWidth = 6; c.beginPath(); c.moveTo(94, 76); c.lineTo(112, 92); c.stroke(); c.fillStyle = '#e8a060'; c.fillRect(108, 88, 8, 8); }
    else if (k === 'circuito') { // placa verde con pistas de cobre, un chip negro al centro y contactos dorados en el borde
      c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(26, 30, 80, 76); c.fillStyle = '#123d24'; c.fillRect(20, 24, 84, 78); c.fillStyle = '#1f6b3c'; c.fillRect(23, 27, 78, 72);
      c.strokeStyle = '#c98a3e'; c.lineWidth = 3; [[30, 40, 52, 40, 52, 56], [30, 88, 48, 88, 48, 72], [94, 36, 76, 36, 76, 52], [94, 84, 80, 84, 80, 72]].forEach(function (q) { c.beginPath(); c.moveTo(q[0], q[1]); c.lineTo(q[2], q[3]); c.lineTo(q[4], q[5]); c.stroke(); });
      c.fillStyle = '#111316'; c.fillRect(46, 50, 36, 28); c.fillStyle = '#3a3f46'; c.fillRect(46, 50, 36, 4); c.fillStyle = '#9aa2ab'; for (i = 0; i < 4; i++) { c.fillRect(49 + i * 8, 46, 3, 4); c.fillRect(49 + i * 8, 78, 3, 4); }
      c.fillStyle = '#f0c040'; for (i = 0; i < 6; i++) c.fillRect(28 + i * 12, 94, 7, 5); c.fillStyle = '#d8d0b0'; c.fillRect(30, 30, 5, 5); c.fillRect(90, 90, 5, 5); }
    else if (k === 'procesador') { // chip cuadrado gris oscuro con tapa plateada y patas doradas en los cuatro lados
      c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(30, 32, 74, 74); c.fillStyle = '#f0c040'; for (i = 0; i < 7; i++) { var pp = 30 + i * 10; c.fillRect(pp, 16, 5, 12); c.fillRect(pp, 98, 5, 12); c.fillRect(16, pp, 12, 5); c.fillRect(98, pp, 12, 5); }
      c.fillStyle = '#16181c'; c.fillRect(26, 26, 76, 76); c.fillStyle = '#2b2f36'; c.fillRect(29, 29, 70, 70);
      var gp = c.createLinearGradient(38, 38, 90, 90); gp.addColorStop(0, '#d8dde3'); gp.addColorStop(1, '#8e959e'); c.fillStyle = gp; c.fillRect(40, 40, 48, 48); c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(46, 60, 36, 3); c.fillRect(46, 68, 24, 3); c.fillStyle = '#f0c040'; c.beginPath(); c.arc(34, 34, 3, 0, 7); c.fill(); }
    else if (k === 'wolfR') { // wolframio refinado: barras gris oscuro, gruesas y pesadas, con brillo frío
      [[20, 74, 88], [26, 52, 76], [36, 30, 56]].forEach(function (b2, i2) { c.fillStyle = 'rgba(0,0,0,0.4)'; c.fillRect(b2[0] + 4, b2[1] + 5, b2[2], 22); var g6 = c.createLinearGradient(0, b2[1], 0, b2[1] + 22); g6.addColorStop(0, '#9aa0a8'); g6.addColorStop(0.45, '#5d636b'); g6.addColorStop(1, '#2c3035'); c.fillStyle = g6; c.fillRect(b2[0], b2[1], b2[2], 22);
        c.fillStyle = '#1c1f23'; c.fillRect(b2[0], b2[1] + 19, b2[2], 3); c.fillStyle = 'rgba(210,220,235,0.55)'; c.fillRect(b2[0] + 6 + i2 * 8, b2[1] + 6, 14, 2); c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(b2[0] + b2[2] - 10, b2[1] + 2, 3, 17); }); }
    else if (k === 'titanio') { // titanio refinado: tres barras gris claro con brillo azulado, apiladas
      [[24, 70, 80], [30, 50, 70], [40, 30, 52]].forEach(function (b2, i2) { c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(b2[0] + 4, b2[1] + 5, b2[2], 20); var g5 = c.createLinearGradient(0, b2[1], 0, b2[1] + 20); g5.addColorStop(0, '#eef4fc'); g5.addColorStop(0.45, '#b9c6d8'); g5.addColorStop(1, '#6e7c92'); c.fillStyle = g5; c.fillRect(b2[0], b2[1], b2[2], 20);
        c.fillStyle = 'rgba(150,200,255,0.45)'; c.fillRect(b2[0] + 4, b2[1] + 3, b2[2] - 8, 3); c.fillStyle = '#4a566a'; c.fillRect(b2[0], b2[1] + 18, b2[2], 2); c.fillStyle = 'rgba(255,255,255,0.7)'; c.fillRect(b2[0] + 6 + i2 * 9, b2[1] + 7, 10, 2); }); }
    else if (k === 'caucho') { // bloque de caucho negro con borde redondeado, textura de poros y brillo suave
      c.fillStyle = 'rgba(0,0,0,0.35)'; rrect(c, 28, 36, 80, 62, 16); c.fill(); c.fillStyle = '#121212'; rrect(c, 22, 28, 80, 62, 16); c.fill(); var gc = c.createLinearGradient(22, 28, 102, 90); gc.addColorStop(0, '#3a3836'); gc.addColorStop(1, '#1c1b1a'); c.fillStyle = gc; rrect(c, 25, 31, 74, 56, 13); c.fill();
      c.fillStyle = 'rgba(0,0,0,0.5)'; for (i = 0; i < 26; i++) c.fillRect(30 + R() * 64, 36 + R() * 46, 2, 2); c.strokeStyle = 'rgba(255,255,255,0.18)'; c.lineWidth = 3; c.beginPath(); c.moveTo(34, 40); c.quadraticCurveTo(56, 34, 80, 38); c.stroke(); c.fillStyle = '#0c0c0c'; c.fillRect(25, 56, 74, 3); }
    else if (k.slice(0, 2) === 's_') seedDraw(c, k);
    else if (OREHEX[k]) chunk(OREHEX[k][0], OREHEX[k][1], OREHEX[k][2]);
    else chunk('#9a9a9e', '#5e5e63');
  }
  var OREHEX = { cobre: ['#c87a45', '#7a4024', 'rgba(255,255,255,0.4)'], azufre: ['#e6cf4a', '#9a8420', 'rgba(255,240,170,0.55)'], cobalto: ['#4a64b8', '#25306a', 'rgba(255,255,255,0.4)'], plata: ['#d4d8de', '#8a8e96', 'rgba(255,255,255,0.4)'], oro: ['#f0c040', '#9a7420', 'rgba(255,240,170,0.55)'], bauxita: ['#b4644a', '#6a3424', 'rgba(255,255,255,0.4)'], wolframio: ['#6c7078', '#3a3c42', 'rgba(255,255,255,0.4)'], estano: ['#b0b4b8', '#6a6e72', 'rgba(255,255,255,0.4)'], niquel: ['#a0a490', '#5a5e4e', 'rgba(255,255,255,0.4)'], titanio: ['#a4acbc', '#5c6474', 'rgba(255,255,255,0.4)'], menaTi: ['#8a92a2', '#4c5462', 'rgba(200,220,255,0.35)'], cromo: ['#c4cad2', '#747a84', 'rgba(255,255,255,0.4)'], uranio: ['#7cd04c', '#3a7420', 'rgba(255,240,170,0.55)'], platino: ['#dcdcd2', '#8c8c84', 'rgba(255,255,255,0.4)'], molibdeno: ['#848a9c', '#464a58', 'rgba(255,255,255,0.4)'], iridio: ['#b4b8cc', '#646878', 'rgba(255,255,255,0.4)'], osmio: ['#7088b4', '#38465e', 'rgba(255,255,255,0.4)'], pizarra: ['#40444f', '#23262d', null], granito: ['#b4a29c', '#6c5c58', null], basalto: ['#36363a', '#1c1c1f', null], obsidiana: ['#24202e', '#0c0a12', null] };
  var ITEM_KEYS = ['cable', 'circuito', 'procesador', 'piedra', 'oscura', 'hierro', 'carbon', 'litio', 'tierra', 'arena', 'madera', 'hojas', 'paja', 'agua', 'piezas', 'mortero', 'metal', 'silicio', 'fertilizante', 's_roble', 's_pino', 's_acacia', 's_palmera', 's_ceiba', 's_arbolPantano', 's_arbusto', 'cobre', 'azufre', 'cobalto', 'plata', 'oro', 'bauxita', 'wolframio', 'estano', 'niquel', 'menaTi', 'titanio', 'cromo', 'uranio', 'platino', 'molibdeno', 'iridio', 'osmio', 'pizarra', 'granito', 'basalto', 'obsidiana', 'vidrio', 'caucho', 'carbonN', 'aluminio', 'polvora', 'a99', 'a99L', 'a99P', 'wolfR'];
  // letrero NO MINAR: tabla amarilla con borde negro, en dos postes
  function signBoard(c, n) {
    c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(30, 70, 8, 52); c.fillRect(90, 70, 8, 52);
    c.fillStyle = '#5a4130'; c.fillRect(27, 64, 8, 58); c.fillRect(93, 64, 8, 58);
    c.fillStyle = '#1d1d1f'; rrect(c, 4, 14, 120, 66, 8); c.fill();
    c.fillStyle = '#f2c230'; rrect(c, 8, 18, 112, 58, 6); c.fill();
    c.fillStyle = '#1d1d1f'; for (var k = 0; k < 8; k++) { c.beginPath(); c.moveTo(8 + k * 16, 18); c.lineTo(16 + k * 16, 18); c.lineTo(8 + k * 16, 26); c.fill(); }
    c.fillStyle = '#c0302a'; c.font = 'bold 25px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('NO MINAR', 64, 44);
    c.fillStyle = '#1d1d1f'; c.font = 'bold 15px sans-serif'; c.fillText(n ? 'CAPA ' + n + ' LISTA' : 'LISTA', 64, 65);
  }
  function pathIcon(c) { gravelPath(c); c.save(); c.translate(0, -30); pathEdge(c); c.restore(); c.save(); c.translate(128, 158); c.rotate(Math.PI); pathEdge(c); c.restore(); }
  // estribo: bloque de hormigón en la orilla (x = hacia el agua)
  function abutment(c) { c.fillStyle = '#1d1b19'; rrect(c, 4, 2, 120, 124, 10); c.fill(); var g = c.createLinearGradient(0, 4, 128, 124); g.addColorStop(0, '#d6d0c4'); g.addColorStop(1, '#8a8274'); c.fillStyle = g; rrect(c, 8, 6, 112, 116, 8); c.fill();
    c.fillStyle = 'rgba(0,0,0,0.25)'; for (var k = 1; k < 4; k++) c.fillRect(8, 6 + k * 29, 112, 2); c.fillStyle = '#e0b62b'; c.fillRect(100, 10, 10, 108); c.fillStyle = '#1d1d1f'; for (k = 0; k < 9; k++) c.fillRect(100, 14 + k * 12, 10, 6); }
  function pillar(c) { var g = c.createRadialGradient(54, 54, 6, 64, 64, 56); g.addColorStop(0, '#e2dccf'); g.addColorStop(0.7, '#a39b8e'); g.addColorStop(1, '#5d574f'); c.fillStyle = g; c.beginPath(); c.arc(64, 64, 56, 0, 7); c.fill(); c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = 4; c.beginPath(); c.arc(64, 64, 40, 0, 7); c.stroke(); }
  // central: pieza de la presa (x = a lo largo; arriba aguas arriba, abajo aguas abajo) con compuerta al medio
  function damPiece(c) { c.fillStyle = '#1b1a18'; c.fillRect(0, 4, 128, 120); var g = c.createLinearGradient(0, 8, 0, 120); g.addColorStop(0, '#d2ccc0'); g.addColorStop(0.5, '#b4ad9f'); g.addColorStop(1, '#8a8376'); c.fillStyle = g; c.fillRect(0, 8, 128, 112);
    c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(0, 8, 2, 112); c.fillRect(126, 8, 2, 112);
    c.fillStyle = '#e0b62b'; c.fillRect(0, 10, 128, 6); c.fillStyle = '#1d1d1f'; for (var k = 0; k < 8; k++) c.fillRect(k * 16 + 4, 10, 8, 6);
    c.fillStyle = '#2b3138'; rrect(c, 34, 30, 60, 74, 6); c.fill(); var w = c.createLinearGradient(0, 34, 0, 100); w.addColorStop(0, '#5f6d7a'); w.addColorStop(1, '#3c4651'); c.fillStyle = w; c.fillRect(40, 36, 48, 62);
    c.fillStyle = 'rgba(255,255,255,0.18)'; for (k = 0; k < 5; k++) c.fillRect(40, 40 + k * 12, 48, 2); c.fillStyle = '#9aa4b0'; c.fillRect(30, 30, 6, 74); c.fillRect(92, 30, 6, 74); c.fillStyle = 'rgba(255,255,255,0.25)'; c.fillRect(0, 108, 128, 3); }
  // ---------- puente y presa nuevos ----------
  // tablero del puente: la misma forma para los dos materiales (solo cambia el color): losa con junta al borde de cada tramo y bordes un poco más altos
  function slabDeck(c, M) {
    var R = rng(M.seed), g = c.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, M.a); g.addColorStop(1, M.b); c.fillStyle = g; c.fillRect(0, 0, 128, 128);
    for (var i = 0; i < 300; i++) { c.fillStyle = R() < 0.5 ? 'rgba(255,255,255,' + M.n + ')' : 'rgba(0,0,0,' + M.n * 1.4 + ')'; c.fillRect(R() * 128, R() * 128, 2, 2); }
    // bordes más altos (arriba y abajo): cara clara, sombra hacia adentro
    [[0, 1], [112, -1]].forEach(function (e) { var y = e[0]; c.fillStyle = M.e; c.fillRect(0, y, 128, 16); c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(0, e[1] > 0 ? y + 2 : y + 2, 128, 3); c.fillStyle = 'rgba(0,0,0,0.28)'; c.fillRect(0, e[1] > 0 ? 16 : 108, 128, 4); });
    // junta entre tramos
    c.fillStyle = 'rgba(0,0,0,0.45)'; c.fillRect(0, 0, 3, 128); c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(3, 0, 2, 128);
    if (M.rivet) { c.fillStyle = 'rgba(20,26,34,0.7)'; for (var y = 10; y < 128; y += 13) { c.beginPath(); c.arc(10, y, 2.6, 0, 7); c.fill(); c.beginPath(); c.arc(118, y, 2.6, 0, 7); c.fill(); } c.fillStyle = 'rgba(255,255,255,0.35)'; for (y = 10; y < 128; y += 13) { c.fillRect(9, y - 2, 2, 1); c.fillRect(117, y - 2, 2, 1); } }
  }
  var DECK_C = { seed: 2101, a: '#cfcdc7', b: '#b6b3ac', e: '#dddbd5', n: 0.07 }, DECK_H = { seed: 2102, a: '#8b98a8', b: '#6f7b8b', e: '#9eabbb', n: 0.05, rivet: true };
  // viga reticulada de acero (como la pluma de una grúa torre), vista desde arriba: dos cordones con diagonales en zigzag; se repite a lo largo
  function latticeBeam(c, P) {
    P = P || ['#9aa3ad', '#a9b2bc'];
    var y0 = 26, y1 = 102;
    c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = 16; c.beginPath(); c.moveTo(0, y0 + 4); c.lineTo(128, y0 + 4); c.moveTo(0, y1 + 4); c.lineTo(128, y1 + 4); c.stroke();
    c.strokeStyle = '#2a2f35'; c.lineWidth = 9; c.beginPath(); c.moveTo(0, y1); c.lineTo(32, y0); c.lineTo(64, y1); c.lineTo(96, y0); c.lineTo(128, y1); c.moveTo(32, y0); c.lineTo(32, y1); c.moveTo(96, y0); c.lineTo(96, y1); c.stroke();
    c.strokeStyle = P[0]; c.lineWidth = 5; c.beginPath(); c.moveTo(0, y1); c.lineTo(32, y0); c.lineTo(64, y1); c.lineTo(96, y0); c.lineTo(128, y1); c.moveTo(32, y0); c.lineTo(32, y1); c.moveTo(96, y0); c.lineTo(96, y1); c.stroke();
    [y0, y1].forEach(function (y) { c.fillStyle = '#2a2f35'; c.fillRect(0, y - 9, 128, 18); c.fillStyle = P[1]; c.fillRect(0, y - 6, 128, 12); c.fillStyle = 'rgba(255,255,255,0.45)'; c.fillRect(0, y - 6, 128, 3); c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(0, y + 3, 128, 3); });
    c.fillStyle = '#3a4148'; [0, 64, 128].forEach(function (x) { [y0, y1].forEach(function (y) { c.fillRect(x - 6, y - 6, 12, 12); }); });
  }
  // columna de la orilla: más robusta, con zapata escalonada, contrafuertes en los cuatro lados y un dado al centro
  function bankColumn(c) {
    c.fillStyle = '#26241f'; c.fillRect(2, 2, 124, 124); c.fillStyle = '#9d9a92'; c.fillRect(5, 5, 118, 118); // zapata ancha
    c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(5, 115, 118, 8); c.fillStyle = 'rgba(255,255,255,0.22)'; c.fillRect(5, 5, 118, 4);
    c.fillStyle = '#2e2c27'; c.fillRect(17, 17, 94, 94); c.fillStyle = '#b8b5ad'; c.fillRect(20, 20, 88, 88); // segundo escalón
    c.fillStyle = 'rgba(255,255,255,0.25)'; c.fillRect(20, 20, 88, 4); c.fillStyle = 'rgba(0,0,0,0.2)'; c.fillRect(20, 102, 88, 6);
    // contrafuertes: cuñas de hormigón en los cuatro lados
    c.fillStyle = '#a7a49c'; [[64, 20, 0], [108, 64, 1], [64, 108, 2], [20, 64, 3]].forEach(function (b) { c.save(); c.translate(b[0], b[1]); c.rotate(b[2] * Math.PI / 2); c.beginPath(); c.moveTo(-16, 0); c.lineTo(16, 0); c.lineTo(9, 16); c.lineTo(-9, 16); c.closePath(); c.fill(); c.strokeStyle = 'rgba(0,0,0,0.3)'; c.lineWidth = 2; c.stroke(); c.restore(); });
    c.fillStyle = '#2a2824'; c.fillRect(34, 34, 60, 60); var g = c.createLinearGradient(0, 36, 0, 92); g.addColorStop(0, '#e2dfd8'); g.addColorStop(1, '#b5b2aa'); c.fillStyle = g; c.fillRect(37, 37, 54, 54); // el dado de la columna
    c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(37, 37, 54, 4);
  }
  // placa de acero con pernos (donde llega la viga); se tiñe del material de la viga
  function steelPlate(c) {
    c.fillStyle = '#23272c'; c.fillRect(16, 16, 96, 96); c.fillStyle = '#b9c0c8'; c.fillRect(20, 20, 88, 88); c.fillStyle = 'rgba(255,255,255,0.4)'; c.fillRect(20, 20, 88, 6); c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(20, 100, 88, 8);
    c.fillStyle = '#3a4047'; [[34, 34], [94, 34], [34, 94], [94, 94], [64, 34], [64, 94], [34, 64], [94, 64]].forEach(function (p) { c.beginPath(); c.arc(p[0], p[1], 6, 0, 7); c.fill(); }); c.fillStyle = 'rgba(255,255,255,0.5)'; [[34, 34], [94, 34], [34, 94], [94, 94], [64, 34], [64, 94], [34, 64], [94, 64]].forEach(function (p) { c.fillRect(p[0] - 3, p[1] - 4, 3, 2); });
  }
  // pilar cuadrado de hormigón, visto desde arriba (asoma a los lados del tablero)
  function pierSq(c) {
    c.fillStyle = '#26241f'; c.fillRect(8, 8, 112, 112); var g = c.createLinearGradient(0, 12, 0, 116); g.addColorStop(0, '#d9d6cf'); g.addColorStop(1, '#a8a59d'); c.fillStyle = g; c.fillRect(12, 12, 104, 104);
    c.fillStyle = 'rgba(255,255,255,0.3)'; c.fillRect(12, 12, 104, 5); c.fillStyle = 'rgba(0,0,0,0.18)'; c.fillRect(12, 108, 104, 8); c.fillStyle = 'rgba(40,60,70,0.35)'; c.fillRect(12, 100, 104, 8);
  }
  // estribo: bloque de hormigón con aletas escalonadas hacia la orilla
  function abut2(c) {
    c.fillStyle = '#24221e'; c.fillRect(6, 4, 116, 120); var g = c.createLinearGradient(0, 0, 128, 0); g.addColorStop(0, '#b9b3a6'); g.addColorStop(1, '#dcd6c9'); c.fillStyle = g; c.fillRect(10, 8, 108, 112);
    c.fillStyle = 'rgba(0,0,0,0.15)'; c.fillRect(10, 8, 30, 112); c.fillStyle = 'rgba(0,0,0,0.1)'; c.fillRect(10, 8, 14, 112);
    c.strokeStyle = 'rgba(50,46,40,0.4)'; c.lineWidth = 2; for (var y = 28; y < 120; y += 22) { c.beginPath(); c.moveTo(10, y); c.lineTo(118, y); c.stroke(); }
  }
  // presa de gravedad vista desde arriba: la cresta es solo hormigón, con una junta por casilla; el borde del embalse va mojado y oscuro
  function damCrest2(c) {
    var R = rng(2111), g = c.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, '#bdbab2'); g.addColorStop(1, '#d4d1c9'); c.fillStyle = g; c.fillRect(0, 0, 128, 128);
    for (var i = 0; i < 320; i++) { c.fillStyle = R() < 0.5 ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.09)'; c.fillRect(R() * 128, R() * 128, 2, 2); }
    var w = c.createLinearGradient(0, 0, 0, 34); w.addColorStop(0, 'rgba(30,40,46,0.75)'); w.addColorStop(1, 'rgba(30,40,46,0)'); c.fillStyle = w; c.fillRect(0, 0, 128, 34); // borde mojado (lado del embalse)
    c.fillStyle = 'rgba(0,0,0,0.4)'; c.fillRect(0, 0, 3, 128); c.fillStyle = 'rgba(255,255,255,0.16)'; c.fillRect(3, 0, 2, 128);
    c.fillStyle = 'rgba(255,255,255,0.25)'; c.fillRect(0, 122, 128, 3); c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(0, 125, 128, 3);
  }
  // cara de aguas abajo en escalones (para el vertedero): huella clara, contrahuella oscura
  function damSteps(c) {
    c.fillStyle = '#8d8a83'; c.fillRect(0, 0, 128, 128); var n = 6, h = 128 / n;
    for (var k = 0; k < n; k++) { var y = k * h, sh = 0.82 + 0.03 * k; c.fillStyle = 'rgb(' + Math.round(196 * sh) + ',' + Math.round(193 * sh) + ',' + Math.round(185 * sh) + ')'; c.fillRect(0, y, 128, h * 0.62); c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(0, y + h * 0.62, 128, h * 0.38); c.fillStyle = 'rgba(255,255,255,0.28)'; c.fillRect(0, y, 128, 2); }
    c.fillStyle = 'rgba(0,0,0,0.4)'; c.fillRect(0, 0, 3, 128);
  }
  // rejilla de toma en el lado del embalse
  function damGrate(c) {
    c.fillStyle = '#1b1f23'; rrect(c, 14, 30, 100, 68, 6); c.fill(); c.fillStyle = '#3a4148'; rrect(c, 18, 34, 92, 60, 4); c.fill();
    c.strokeStyle = '#7d8790'; c.lineWidth = 4; for (var x = 26; x < 108; x += 10) { c.beginPath(); c.moveTo(x, 36); c.lineTo(x, 92); c.stroke(); } c.strokeStyle = 'rgba(255,255,255,0.2)'; c.lineWidth = 1; for (x = 25; x < 108; x += 10) { c.beginPath(); c.moveTo(x, 36); c.lineTo(x, 92); c.stroke(); }
  }
  // casa de máquinas al pie de la presa: techo oscuro con rejillas y una luz
  function powerHouse(c) {
    c.fillStyle = '#26241f'; c.fillRect(4, 10, 120, 108); var g = c.createLinearGradient(0, 14, 0, 114); g.addColorStop(0, '#c9c6be'); g.addColorStop(1, '#a9a69e'); c.fillStyle = g; c.fillRect(8, 14, 112, 100);
    c.fillStyle = 'rgba(255,255,255,0.3)'; c.fillRect(8, 14, 112, 4); c.fillStyle = 'rgba(0,0,0,0.22)'; c.fillRect(8, 108, 112, 6);
    c.fillStyle = '#3a3f45'; for (var k = 0; k < 3; k++) { c.fillRect(20 + k * 32, 36, 24, 22); } c.strokeStyle = 'rgba(255,255,255,0.22)'; c.lineWidth = 2; for (k = 0; k < 3; k++) for (var y = 40; y < 56; y += 5) { c.beginPath(); c.moveTo(22 + k * 32, y); c.lineTo(42 + k * 32, y); c.stroke(); }
    c.fillStyle = '#7a7f86'; c.fillRect(22, 76, 84, 10); c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(22, 86, 84, 3);
  }
  // espuma suave para el pie de la presa y las estelas
  function foamPuff(c) { var R = rng(2121); for (var i = 0; i < 26; i++) { var x = 64 + (R() - 0.5) * 70, y = 64 + (R() - 0.5) * 70, r = 8 + R() * 18, g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(255,255,255,0.75)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); } }
  function foam(c) { var R = rng(1401); for (var i = 0; i < 40; i++) { var x = R() * 128, y = 20 + R() * 88, r = 3 + R() * 8; c.fillStyle = 'rgba(255,255,255,' + (0.3 + R() * 0.6) + ')'; c.beginPath(); c.ellipse(x, y, r, r * 0.7, R() * 3, 0, 7); c.fill(); } }
  // torre de vigilancia (2x2): plataforma con parapeto almenado, escotilla y reflector
  function tower(c) {
    c.fillStyle = '#1c1a18'; rrect(c, 1, 1, 126, 126, 14); c.fill();
    var g = c.createLinearGradient(0, 4, 0, 124); g.addColorStop(0, '#d8d2c6'); g.addColorStop(1, '#8a8274'); c.fillStyle = g; rrect(c, 5, 5, 118, 118, 11); c.fill();
    // almenas
    c.fillStyle = '#ebe6dc'; for (var k = 0; k < 5; k++) { c.fillRect(10 + k * 23, 8, 14, 10); c.fillRect(10 + k * 23, 110, 14, 10); c.fillRect(8, 10 + k * 23, 10, 14); c.fillRect(110, 10 + k * 23, 10, 14); }
    // piso de la plataforma
    var f = c.createLinearGradient(0, 22, 0, 106); f.addColorStop(0, '#77716a'); f.addColorStop(1, '#58534d'); c.fillStyle = f; c.fillRect(22, 22, 84, 84);
    c.strokeStyle = 'rgba(0,0,0,0.3)'; c.lineWidth = 1.5; for (k = 1; k < 4; k++) { c.beginPath(); c.moveTo(22 + k * 21, 22); c.lineTo(22 + k * 21, 106); c.stroke(); c.beginPath(); c.moveTo(22, 22 + k * 21); c.lineTo(106, 22 + k * 21); c.stroke(); }
    // escotilla con escalera
    c.fillStyle = '#2b2927'; c.fillRect(30, 76, 22, 22); c.fillStyle = '#8f8a82'; for (k = 0; k < 4; k++) c.fillRect(33, 79 + k * 5, 16, 2);
    // techito y reflector
    c.fillStyle = 'rgba(0,0,0,0.3)'; c.beginPath(); c.arc(72, 60, 20, 0, 7); c.fill();
    var r = c.createRadialGradient(66, 54, 2, 68, 56, 18); r.addColorStop(0, '#f4f1ea'); r.addColorStop(1, '#8e8a82'); c.fillStyle = r; c.beginPath(); c.arc(68, 56, 17, 0, 7); c.fill();
    c.fillStyle = '#3a3836'; c.beginPath(); c.arc(68, 56, 7, 0, 7); c.fill(); c.fillStyle = '#fff3c2'; c.beginPath(); c.arc(68, 56, 4, 0, 7); c.fill();
  }
  // hoja de puerta de cemento con marco de acero y franja de peligro en el borde que se junta
  function doorLeaf(c) {
    c.fillStyle = '#1e1f21'; c.fillRect(0, 18, 128, 92);
    var g = c.createLinearGradient(0, 20, 0, 108); g.addColorStop(0, '#cfc9bd'); g.addColorStop(1, '#8e877a'); c.fillStyle = g; c.fillRect(4, 22, 112, 84);
    c.fillStyle = '#6d727b'; c.fillRect(4, 22, 112, 6); c.fillRect(4, 100, 112, 6); c.fillRect(4, 22, 6, 84);
    c.save(); c.beginPath(); c.rect(112, 22, 16, 84); c.clip(); for (var k = -2; k < 12; k++) { c.fillStyle = k % 2 ? '#e0b62b' : '#1d1d1f'; c.beginPath(); c.moveTo(112, 22 + k * 12); c.lineTo(128, 22 + k * 12 - 10); c.lineTo(128, 22 + k * 12 + 2); c.lineTo(112, 22 + k * 12 + 12); c.fill(); } c.restore();
    c.fillStyle = 'rgba(60,54,46,0.35)'; c.fillRect(40, 30, 2, 68); c.fillRect(76, 30, 2, 68);
    c.fillStyle = 'rgba(255,255,255,0.22)'; c.fillRect(10, 28, 100, 3);
  }
  // tablero del puente (a lo largo de x) con barandas
  function bridgeDeck(c) {
    c.fillStyle = '#2b2824'; c.fillRect(0, 14, 128, 100);
    var g = c.createLinearGradient(0, 18, 0, 110); g.addColorStop(0, '#c2b49a'); g.addColorStop(1, '#8f846f');
    c.fillStyle = g; c.fillRect(0, 22, 128, 84);
    c.fillStyle = 'rgba(40,34,26,0.4)'; for (var k = 0; k < 8; k++) c.fillRect(k * 16, 22, 2, 84);
    c.fillStyle = '#5a5248'; c.fillRect(0, 14, 128, 10); c.fillRect(0, 104, 128, 10);
    c.fillStyle = '#3a352f'; for (k = 0; k < 4; k++) { c.fillRect(k * 32 + 12, 10, 8, 18); c.fillRect(k * 32 + 12, 100, 8, 18); }
  }
  function waterIcon(c) {
    c.fillStyle = '#3d8fd6'; c.beginPath(); c.moveTo(64, 14); c.bezierCurveTo(90, 50, 104, 70, 100, 88); c.bezierCurveTo(96, 110, 32, 110, 28, 88); c.bezierCurveTo(24, 70, 38, 50, 64, 14); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.5)'; c.beginPath(); c.ellipse(50, 80, 7, 12, -0.4, 0, 7); c.fill();
  }
  function quarryIcon(c) {
    var cols = ['#6b4a2e', '#7d7f83', '#34363c'];
    for (var i = 0; i < 3; i++) { c.fillStyle = '#1a1712'; c.fillRect(14 + i * 14, 14 + i * 14, 100 - i * 28, 100 - i * 28); c.fillStyle = cols[i]; c.fillRect(17 + i * 14, 17 + i * 14, 94 - i * 28, 94 - i * 28); }
  }

  // ---------- Cantera natural: suelo pelado, bordes irregulares, montones, charcos y bajadas ----------
  function layer0(c) {
    var R = rng(511); noiseFill(c, R, '#7b5a3a', 700, 4, ['#6c4e31', '#86633f', '#735435', '#8d6a45']);
    for (var k = 0; k < 14; k++) { c.fillStyle = 'rgba(' + (R() < 0.5 ? '55,36,20' : '150,118,82') + ',0.25)'; c.beginPath(); c.arc(R() * 128, R() * 128, 3 + R() * 6, 0, 7); c.fill(); }
    c.fillStyle = 'rgba(40,26,14,0.35)';
    for (var i = 0; i < 40; i++) c.fillRect(R() * 128, R() * 128, 3, 2);
  }
  // labio del borde: tierra desmoronada, con el borde de arriba irregular (se dibuja sobre el pasto)
  function lip(c) {
    var R = rng(512);
    c.beginPath(); c.moveTo(0, 128);
    for (var x = 0; x <= 128; x += 8) c.lineTo(x, 70 + R() * 26 - (x % 16 ? 8 : 0));
    c.lineTo(128, 128); c.closePath();
    var g = c.createLinearGradient(0, 64, 0, 128); g.addColorStop(0, '#8a6844'); g.addColorStop(0.5, '#6b4b2d'); g.addColorStop(1, '#5a3e24');
    c.fillStyle = g; c.fill();
    for (var i = 0; i < 70; i++) { var px = R() * 128, py = 66 + R() * 60; c.fillStyle = R() < 0.5 ? '#4a321c' : '#9a7a52'; c.beginPath(); c.arc(px, py, 1.5 + R() * 3, 0, 7); c.fill(); }
    for (i = 0; i < 18; i++) { var qx = R() * 128, qy = 58 + R() * 18; c.fillStyle = '#7a5a38'; c.beginPath(); c.arc(qx, qy, 2 + R() * 3, 0, 7); c.fill(); }
  }
  // mancha de tierra redonda (suaviza las esquinas)
  function dirtBlob(c) {
    var R = rng(513); c.save(); c.beginPath();
    for (var a = 0; a <= 6.3; a += 0.3) { var r = 50 + R() * 10; c.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); }
    c.closePath(); c.clip(); layer0(c); c.restore();
  }
  // montón de tierra (o piedra) sacada de la cantera
  function heap(c, stone) {
    var R = rng(stone ? 515 : 514);
    var g = c.createRadialGradient(54, 50, 6, 64, 66, 58);
    if (stone) { g.addColorStop(0, '#a7a9ad'); g.addColorStop(0.6, '#7b7d82'); g.addColorStop(1, '#4e5055'); }
    else { g.addColorStop(0, '#a07c52'); g.addColorStop(0.6, '#755433'); g.addColorStop(1, '#4b331d'); }
    c.fillStyle = g; c.beginPath();
    for (var a = 0; a <= 6.3; a += 0.25) { var r = 46 + R() * 12; c.lineTo(64 + Math.cos(a) * r, 66 + Math.sin(a) * r * 0.85); }
    c.closePath(); c.fill();
    for (var i = 0; i < 60; i++) {
      var px = 64 + (R() - 0.5) * 84, py = 66 + (R() - 0.5) * 70; if (Math.hypot(px - 64, (py - 66) / 0.85) > 50) continue;
      var lit = py < 60 && px < 64;
      c.fillStyle = stone ? (lit ? '#c4c6ca' : '#5d5f63') : (lit ? '#b08a5e' : '#5c4027');
      c.beginPath(); c.arc(px, py, 2 + R() * (stone ? 5 : 3.5), 0, 7); c.fill();
    }
  }
  function puddle(c) {
    var R = rng(516); c.beginPath();
    for (var a = 0; a <= 6.3; a += 0.35) { var r = 40 + R() * 16; c.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r * 0.7); }
    c.closePath();
    var g = c.createLinearGradient(20, 30, 100, 100); g.addColorStop(0, 'rgba(150,180,205,0.85)'); g.addColorStop(1, 'rgba(60,80,100,0.85)');
    c.fillStyle = g; c.fill();
    c.strokeStyle = 'rgba(40,28,16,0.6)'; c.lineWidth = 3; c.stroke();
    c.fillStyle = 'rgba(255,255,255,0.35)'; c.beginPath(); c.ellipse(52, 50, 14, 4, -0.3, 0, 7); c.fill();
  }
  // bajada natural: pendiente de tierra con huellas (baja hacia +y)
  function slopeNat(c) {
    var g = c.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, '#9a7650'); g.addColorStop(1, '#4e3620');
    c.fillStyle = g; c.fillRect(0, 0, 128, 128);
    var R = rng(517); c.fillStyle = 'rgba(30,18,8,0.35)';
    for (var k = 0; k < 2; k++) for (var y = 0; y < 128; y += 10) c.fillRect(22 + k * 64, y + (k ? 5 : 0), 22, 5);
    for (var i = 0; i < 60; i++) { c.fillStyle = R() < 0.5 ? 'rgba(255,230,190,0.15)' : 'rgba(0,0,0,0.18)'; var xx = R() * 128, yy = R() * 128; c.fillRect(xx, yy, 4, 2); if (xx > 124) c.fillRect(xx - 128, yy, 4, 2); }
  }

  // ---- texturas de cemento y metal para todo (idea de las texturas de Poly Haven del usuario, hechas en código) ----
  // muros y bloques: estuco de concreto (manchas suaves, poros); pisos: cemento escobillado (rayas de escoba, junta). Solo toca los píxeles con color de cemento.
  var TEXF = {};
  function texField(kind, seed) {
    var key = kind + seed; if (TEXF[key]) return TEXF[key]; var R = lgRand(9001 + seed * 77 + (kind === 'f' ? 5 : 0)), N = 128, m = new Float32Array(N * N), t = new Float32Array(N * N), i, x, y;
    for (i = 0; i < N * N; i++) m[i] = 1;
    for (var b = 0; b < 16; b++) { var bx = R() * N, by = R() * N, br = 14 + R() * 34, amp = (R() - 0.55) * (kind === 's' ? 0.2 : 0.13), tint = kind === 's' && R() < 0.5 ? 1 : 0;
      for (y = Math.max(0, Math.floor(by - br)); y < Math.min(N, by + br); y++) for (x = Math.max(0, Math.floor(bx - br)); x < Math.min(N, bx + br); x++) { var d = Math.hypot(x - bx, y - by) / br; if (d < 1) { var f = (1 - d * d); m[y * N + x] += amp * f; if (tint) t[y * N + x] += 4 * f; } } }
    if (kind === 'f') { for (y = 1; y < N - 1; y += 4) { var a2 = (R() - 0.5) * 0.16, s0 = Math.floor(R() * 30), s1 = N - Math.floor(R() * 30); for (x = s0; x < s1; x++) { m[y * N + x] += a2; m[(y + 1) * N + x] += a2 * 0.6; } } for (x = 0; x < N; x++) { m[x] -= 0.12; m[x * N] -= 0.12; m[N + x] += 0.05; m[x * N + 1] += 0.05; } }
    for (i = 0; i < N * N; i++) m[i] += (R() - 0.5) * 0.07;
    var pits = kind === 's' ? 60 : 20; for (var p = 0; p < pits; p++) { x = Math.floor(R() * (N - 3)); y = Math.floor(R() * (N - 3)); var dk = 0.55 + R() * 0.2; m[y * N + x] *= dk; m[y * N + x + 1] *= dk + 0.08; if (R() < 0.6) { m[(y + 1) * N + x] *= dk + 0.1; m[(y + 1) * N + x + 1] *= dk + 0.15; } m[(y + 2) * N + x] += 0.07; m[(y + 2) * N + x + 1] += 0.05; }
    TEXF[key] = { m: m, t: t }; return TEXF[key];
  }
  function cementPx(r, g, b) { var mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (r + g + b) / 3; return mx - mn <= 26 && r >= b - 4 && l > 92 && l < 242; }
  function texCell(c, x0, y0, size, kind, seed) {
    var img = c.getImageData(x0, y0, size, size), D = img.data, F = texField(kind, seed), sc = 128 / size;
    for (var y = 0; y < size; y++) for (var x = 0; x < size; x++) { var o = (y * size + x) * 4; if (D[o + 3] < 250 || !cementPx(D[o], D[o + 1], D[o + 2])) continue; var fi = (Math.floor(y * sc) % 128) * 128 + (Math.floor(x * sc) % 128), mm = F.m[fi], tt = F.t[fi];
      D[o] = Math.max(0, Math.min(255, D[o] * mm - tt * 0.5)); D[o + 1] = Math.max(0, Math.min(255, D[o + 1] * mm)); D[o + 2] = Math.max(0, Math.min(255, D[o + 2] * mm + tt)); }
    c.putImageData(img, x0, y0);
  }
  // qué sprite lleva qué textura: 's' estuco (muros, columnas, bases, presa, núcleo), 'f' piso escobillado
  var TEX_S = /^(muro|muroJ|torre|muroS|muroP|almMuro|almEsq|estribo|estribo2|pilar|pilarQ|pilarB|presa|presaR|presaC2|presaE|casaMaq|barC|nucleo|nucleo_\d+|nuc\d_\d\d|iHidro|iHidroE|iTurbina|granjaBorde|tuboP|iPuenteP|whMuro|whPilar|czMurete|czViga|bombaAg\d\d|lanzadera|iHorno|iHornoSi|iRefineria|iAbono|rampa)$/;
  var TEX_F = /^(pisoC|almPiso|pteC|pteC3|cargaZ)$/;
  function build(factionColor) {
    var bigNames = Object.keys(BIG), names = Object.keys(DEFS);
    var BC = 256, W = 2048, bigCols = W / BC, smallCols = W / CELL;
    var bigRows = Math.ceil((bigNames.length * 3 + 18) / bigCols), FC = (root.ExorFactions || []).map(function (f) { return f.color; }), smallCount = names.length * 3 + 3 + FC.length * 3 + 700, smallRows = Math.ceil(smallCount / smallCols);
    var cv = document.createElement('canvas');
    cv.width = W; cv.height = Math.pow(2, Math.ceil(Math.log2(bigRows * BC + smallRows * CELL)));
    var c = cv.getContext('2d');
    var map = {}, bi = 0, si = 0, y0 = bigRows * BC;
    function put(key, x, y, size, fn) {
      c.save(); c.translate(x, y); c.beginPath(); c.rect(0, 0, size, size); c.clip();
      fn(c);
      c.restore();
      var kind = TEX_S.test(key) ? 's' : TEX_F.test(key) ? 'f' : ''; if (kind && c.getImageData) { try { texCell(c, x, y, size, kind, key.length * 7 + key.charCodeAt(0)); } catch (e) {} }
      var e = 0.5; // medio píxel hacia dentro para que no se mezclen celdas vecinas
      map[key] = [(x + e) / cv.width, (y + e) / cv.height, (x + size - e) / cv.width, (y + size - e) / cv.height];
    }
    function placeBig(key, fn) { put(key, (bi % bigCols) * BC, Math.floor(bi / bigCols) * BC, BC, fn); bi++; }
    function place(key, fn) { put(key, (si % smallCols) * CELL, y0 + Math.floor(si / smallCols) * CELL, CELL, fn); si++; }
    bigNames.forEach(function (n, k) {
      for (var v = 0; v < 3; v++) placeBig(n + v, function (cc) { BIG[n](cc, rng(k * 977 + v * 131 + 7), v); });
    });
    placeBig('capaW1', layerW1); placeBig('capaW2', layerW2); placeBig('capaW3', layerW3); placeBig('capaW4', layerW4); placeBig('capaW5', layerW5); placeBig('capaW6', layerW6);
    names.forEach(function (n, k) {
      for (var v = 0; v < 3; v++) place(n + v, function (cc) { DEFS[n](cc, rng(k * 911 + v * 137 + 3), v); });
    });
    place('drone', function (cc) { drone(cc, factionColor || '#8dff9e'); });
    FC.forEach(function (col, i) { place('drone_' + i, function (cc) { droneMil(cc, col, 1); }); });
    [1, 2, 3, 4].forEach(function (lv) { place('drone' + lv, function (cc) { droneMil(cc, factionColor || '#8dff9e', lv); }); }); place('droneN', function (cc) { droneMil(cc, factionColor || '#8dff9e', 1, ['#4a4e55', '#25282d', '#0e1013']); }); /* drones ayudantes negros (estación mejorada) */
    place('rotor', rotor);
    place('nucleo', function (cc) { core(cc, factionColor || '#8dff9e'); });
    FC.forEach(function (col, i) { place('nucleo_' + i, function (cc) { core(cc, col); }); });
    place('minera', function (cc) { miner(cc, factionColor || '#8dff9e'); });
    place('panelHoja', panelLeaf); place('panelN', corePanel); place('panelTapa', coreCover);
    // núcleo de nivel 2 a 4: se dibuja grande y se parte en 2 x 2 celdas para que se vea nítido
    function placeSplit(key, Z, fn) { var o = document.createElement('canvas'); o.width = o.height = 256; var oc = o.getContext('2d'); oc.save(); oc.scale(256 / Z, 256 / Z); fn(oc); oc.restore(); for (var j = 0; j < 2; j++) for (var i = 0; i < 2; i++) (function (i, j) { place(key + i + j, function (cc) { cc.drawImage(o, i * 128, j * 128, 128, 128, 0, 0, 128, 128); }); })(i, j); }
    [2, 3, 4].forEach(function (lv) { var Z = 64 * (2 + lv); placeSplit('nuc' + lv + '_', Z, function (cc) { coreBody(cc, lv, factionColor || '#8dff9e'); }); placeSplit('pan' + lv + '_', Z, function (cc) { corePanelLv(cc, lv); }); }); place('andamio', scaffold); place('pisoC', floorTile); place('flechaP', laneArrow); place('cargaZ', loadPad); place('almPiso', storeFloor); place('caja', crate); place('almMuro', storeWall); place('almEsq', storeCorner); place('almPuerta', function (c) { storeGate(c, factionColor || '#8dff9e'); }); place('camion', function (c) { truck(c, factionColor || '#8dff9e'); }); placeSplit('bombaPe', 256, oilPump); place('bombaPeK', oilCrank); placeSplit('refPe', 256, oilRefinery); placeSplit('refCa', 256, rubberRefinery); placeSplit('refGr', 256, greaseRefinery); place('gsPiso', gsFloor); place('gsTanque', function (c) { gsTank(c, false); }); place('gsTanqueF', function (c) { gsTank(c, true); }); place('gsSurt', gsPump); place('gsReja', gsFence); place('gsPoste', gsPost); ['W', 'B', 'G', 'N', 'K'].forEach(function (k) { place('camion' + k, function (c) { truck8(c, TRUCK_PAINT[k]); }); }); place('charco0', function (c) { puddle(c, 11); }); place('charco1', function (c) { puddle(c, 29); }); place('bombaRot', pumpRotor); place('czPiso0', function (c) { czFloor(c, 0, false); }); place('czPiso1', function (c) { czFloor(c, 1, false); }); place('czPiso2', function (c) { czFloor(c, 2, false); }); place('czPisoE0', function (c) { czFloor(c, 0, true); }); place('czPisoE1', function (c) { czFloor(c, 1, true); }); place('czRaya', czStripe); place('czBolardo', czBollard); place('czMurete', czLowWall); place('czRampa', czRamp); place('czTecho0', function (c) { czRoof(c, 0); }); place('czTecho1', function (c) { czRoof(c, 1); }); place('czViga', czBeam); place('czHongo', czCap); place('czGrapa', czClamp); place('czBrazo', czArm); place('czPunta', czArmEnd); place('czTecho', czRoof); place('contenedor', containerTop); place('muelleP', pierTile); place('bita', bollard); place('plumaBase', plumaBase); place('plumaBrazo', plumaArm); place('plumaPunta', plumaTip); place('plumaContra', plumaCounter); place('plumaCab', plumaCab); place('barcoCarga', shipCargo); place('barcoProa', shipBow); place('barcoPopa', shipStern); place('diqueMuro', dockWall); place('diqueComp', dockGate); place('czBoca', czMouth); place('cargaC', loadChute); place('whTecho', whRoof); place('whJunta', whSeam); place('whVent', whVent); place('whAC', whAC); place('whTapa', whHatch); place('whMuro', whWall); place('whPilar', whPost); place('whPorton', whDoor); place('whRampa', whApron); place('whPiso0', function (c) { whFloor(c, 0); }); place('whPiso1', function (c) { whFloor(c, 1); }); place('whPiso2', function (c) { whFloor(c, 2); }); place('whLuz', whLamp); place('tuboP', pipeLeg); place('iPuenteP', beltLeg); place('tuboB', glassArm); place('tuboK', glassKnuckle); place('tuboA', ironBand); place('tuboN', glassJoint); place('tomaAg', craneIntake); placeSplit('bombaAg', 256, shorePump); place('ventilador', function (c) { fan(c, 64, 64, 50); });
    for (var f4 = 0; f4 < 4; f4++) (function (f) { place('oruga' + f, function (cc) { track(cc, f); }); })(f4);
    for (var f = 0; f < 3; f++) (function (f) { place('rueda' + f, function (cc) { wheel(cc, f); }); place('taladro' + f, function (cc) { drill(cc, f); }); })(f);
    place('brazo', armSeg);
    place('garra0', function (cc) { claw(cc, false); });
    place('garra1', function (cc) { claw(cc, true); });
    place('torreta', turret);
    place('capa1', layer1); place('capa2', layer2); place('capa3', layer3); place('pared', wallStrip); place('grieta', cracks);
    place('rampa', ramp); place('muro', wallBlock); place('muroJ', wallJoin); place('torre', tower); place('muroS', wallStripC); place('muroP', wallPost); place('muroM', wallMetal); place('musgo', mossPatch); place('pteM', deckWood); place('pteC', deckCement); place('pteH', deckMetal); place('barM', railWood); place('barC', railCement); place('barH', railMetal); place('estribo', abutment); place('pilar', pillar); place('presa', damPiece); place('pteC3', function (c) { slabDeck(c, DECK_C); }); place('pteH3', function (c) { slabDeck(c, DECK_H); }); place('presaR', damGrate); place('pilarQ', pierSq); place('pilarB', bankColumn); place('placaAc', steelPlate); place('celosia', function (c) { latticeBeam(c); }); place('celosiaFe', function (c) { latticeBeam(c, ['#6c6864', '#7a7570']); }); if (root.ExorCraneArt && root.ExorCraneArt.copperize) place('celosiaCu', root.ExorCraneArt.copperize(function (c) { latticeBeam(c); }, true)); place('estribo2', abut2); place('presaC2', damCrest2); place('presaE', damSteps); place('casaMaq', powerHouse); place('espumaB', foamPuff); place('espuma', foam); place('puertaH', doorLeaf); place('puente', bridgeDeck); place('camino', gravelPath); place('caminoB', pathEdge); place('iJoin', beltJoin); place('iPort', corePort); ITEM_KEYS.forEach(function (k2) { place('it_' + k2, function (cc) { itemDraw(cc, k2); }); }); place('caminoL', pathLip); place('caminoC', pathLipC); place('caminoS', pathShade); place('caminoP', pathPebbles); place('cartel1', function (cc) { signBoard(cc, 1); }); place('cartel2', function (cc) { signBoard(cc, 2); });
    place('capa0', layer0); place('labio', lip); place('mancha', dirtBlob); place('monton', function (cc) { heap(cc, false); }); place('montonP', function (cc) { heap(cc, true); });
    place('charco', puddle); place('charco0', function (cc) { spillPuddle(cc, 911); }); place('charco1', function (cc) { spillPuddle(cc, 377); }); place('cuesta', slopeNat);
    place('tronco', logSprite);
    place('lanzadera', function (cc) { launchPad(cc, factionColor || '#8dff9e'); }); place('cohete', function (cc) { rocketTop(cc, factionColor || '#8dff9e'); }); placeBig('lzLosa', padSlab); placeBig('iEstDron', function (cc) { droneStation(cc, factionColor || '#8dff9e'); }); placeBig('iEstDron2', function (cc) { droneStation(cc, factionColor || '#8dff9e'); stationPlates(cc); }); (function () { var o = document.createElement('canvas'); o.width = o.height = 512; var oc = o.getContext('2d'); armsFactory(oc, factionColor || '#8dff9e'); for (var j = 0; j < 2; j++) for (var i = 0; i < 2; i++) (function (i, j) { placeBig('iFabArm' + i + j, function (cc) { cc.drawImage(o, i * 256, j * 256, 256, 256, 0, 0, 256, 256); }); })(i, j); })(); /* la fábrica de armamento (8 x 8) en 4 celdas grandes */ placeBig('cohS', function (cc) { rocketS(cc, factionColor || '#8dff9e'); }); placeBig('cohM', function (cc) { rocketM(cc, factionColor || '#8dff9e'); }); placeBig('cohL', function (cc) { rocketL(cc, factionColor || '#8dff9e'); }); place('lzBrazo', padArm);
    place('gancho', hook);
    place('brillo', glow);
    place('sombra', function (cc) { softShadow(cc, 64, 64, 58, 58, 0.55); });
    for (var fb = 0; fb < 4; fb++) (function (f) { place('iCinta' + f, function (cc) { belt(cc, f); }); place('iCintaK' + f, function (cc) { beltCorner(cc, f, false); }); place('iCintaJ' + f, function (cc) { beltCorner(cc, f, true); }); })(fb);
    place('iRouter', router); place('iCruce', junction); place('iPuenteC', beltBridge); place('iClasif', function (cc) { sorter(cc, false); }); place('iClasifI', function (cc) { sorter(cc, true); });
    place('iDescarga', unloader); place('iAscensor', lift); place('iTaladro', drillBase); place('iHorno', furnace); place('iBateria', cobaltBattery); place('iHorno2', function (cc) { furnace(cc); furnacePlates(cc); }); place('iRefW', wRefinery); place('iRefineria', refinery); place('iHornoSi', siSmelter);
    place('iBomba', pump); place('iNodo', powerNode); place('iHidro', function (cc) { dam(cc, false); }); place('iHidroE', function (cc) { dam(cc, true); }); place('iTurbina', turbine); place('iVeta', vein); place('surco', furrow); place('granjaBorde', farmCurb); place('sierra', sawBlade); place('sierraF', sawEdge); place('iAbono', fertPlant); place('iEnsambla', assembler); placeSplit('ensP', 256, ensFloor); placeSplit('ensT', 256, ensRoof); place('ensBrazo', ensArm); place('ensBob', ensSpool); place('ensCab', ensHead); placeSplit('subH', 256, subHull); placeSplit('subD', 256, subDetail); placeSplit('subT', 256, subTrim); place('subHelice', subProp); placeSplit('pcB', 256, function (cc) { pcBody(cc, factionColor); }); placeSplit('pcFlot', 256, pcFloat); place('tiPilar', tiPillar); placeSplit('tiCol', 256, tiColumn); placeSplit('heliC', 256, heliBody); placeSplit('heliR', 256, heliRotor); place('heliBlur', heliBlur); place('heliCola', heliTail); place('heliVisor', heliSight); placeSplit('torreA', 256, airTower); place('radarA', airRadar); placeSplit('helipad', 256, helipad); place('hgTecho', hgRoof); place('hgViga', hgRib); place('hgMuro', hgWall); place('hgPuerta', hgDoor); place('hgPiso', hgFloor); place('hgPoste', hgPost); place('cajaS', supplyBox); place('iEmpacadora', baler); place('empPrensa', balerPress); place('iMezcladora', mixer); place('mezTambor', mixerDrum); place('upPlH', upPlateIron); place('upPlM', upPlateMetal); place('upTam', upDrum); place('upAro', upRing); place('upPeso', upWeight); place('iRefTi', tiRefinery); place('iHornoSi2', function (cc) { siSmelter(cc); lvFrame(cc, 2); }); placeBig('iHornoSi3', siSmelter3); [2, 3].forEach(function (lv) { place('iRefTi' + lv, function (cc) { tiRefinery(cc); lvFrame(cc, lv); }); place('iRefineria' + lv, function (cc) { refinery(cc); lvFrame(cc, lv, true); }); }); [1, 2, 3].forEach(function (lv) { place(lv === 1 ? 'iRefAl' : 'iRefAl' + lv, function (cc) { cc.save(); cc.scale(0.5, 0.5); aluSmelter(cc, lv); cc.restore(); }); }); var TD = root.ExorDesigner && root.ExorDesigner.decode(TUR_DESIGN);
    if (TD && TD.P[0]) { TD.P[0].y -= 9; TD.P[0].h += 9; } /* el tubo chico de atrás sigue por debajo del tubo grande, así no se despega al retroceder */
    if (TD) { // base en una celda (2 x 2 casillas) y la cabeza en 4 celdas de 2 x 2 apiladas a lo largo del cañón (de la punta hacia atrás)
      place('iTorreta', function (cc) { slabCem(cc, 0, 0, 128, 128, 6403); root.ExorDesigner.drawLayer(cc, TD, 4, 0); });
      var TDs = { w: TD.w, h: TD.h, u: TD.u, P: TD.P.filter(function (p, i) { return !TUR_RECOIL[i] && i !== 12; }) }, /* la luz (pieza 12) la dibuja el juego: cambia de color según el estado */ TDr = { w: TD.w, h: TD.h, u: TD.u, P: TD.P.filter(function (p, i) { return TUR_RECOIL[i]; }) };
      for (var tk = 0; tk < 4; tk++) (function (k) { [['torC', TDs], ['torR', TDr]].forEach(function (e) { place(e[0] + k, function (cc) { cc.save(); cc.translate(64 - 16 * 4, 64 - (16 - 48 + 32 * k) * 4); root.ExorDesigner.drawLayer(cc, e[1], 4, 1); cc.restore(); }); }); })(tk);
    } else place('iTorreta', function (cc) { cc.save(); cc.scale(0.5, 0.5); turBase(cc); cc.restore(); });
    place('torCab', turHead); place('torLuz', function (cc) { cc.fillStyle = '#141518'; cc.beginPath(); cc.arc(64, 64, 60, 0, 7); cc.fill(); var gl = cc.createRadialGradient(50, 48, 4, 64, 64, 48); gl.addColorStop(0, '#ffffff'); gl.addColorStop(0.5, '#e6e6e6'); gl.addColorStop(1, '#9a9a9a'); cc.fillStyle = gl; cc.beginPath(); cc.arc(64, 64, 47, 0, 7); cc.fill(); }); placeBig('iEnsMun', ammoPlant); place('iAlijo', function (cc) { cc.save(); cc.scale(0.5, 0.5); stash(cc); cc.restore(); }); [1, 2, 3].forEach(function (lv) { place(lv === 1 ? 'iRefC' : 'iRefC' + lv, function (cc) { cc.save(); cc.scale(0.5, 0.5); coalKiln(cc, lv); cc.restore(); }); }); place('airPiso', airFloor); placeSplit('tugA', 256, tugTop); placeSplit('heliEst', 256, function (cc) { airSlab(cc, '#e2b52e', 'es'); }); placeSplit('heliPk', 256, function (cc) { airSlab(cc, '#4fd36a', 'pk'); }); placeSplit('heliDp', 256, function (cc) { airSlab(cc, '#f08a2e', 'dp'); }); placeSplit('arenS', 256, sandCollector); place('arenCriba', sandSieve); place('arenPila', sandPile); [1, 2, 3].forEach(function (lv) { placeSplit('eolB' + lv + '_', 256, function (cc) { windBase(cc, lv); }); place('eolN' + lv, function (cc) { windNacelle(cc, lv); }); place('eolAs' + lv, function (cc) { windBlade1(cc, lv); }); }); place('tiPiso', tiDeck); for (var vf = 0; vf < 4; vf++) (function (f) { place('vetaP' + f, function (cc) { oreChips(cc, 1777 + f * 6151); }); place('vetaF' + f, function (cc) { oreVein(cc, 977 + f * 7919); }); })(vf);
    place('iFaro', function (cc) { cc.save(); cc.scale(0.5, 0.5); faroBase(cc, 1, factionColor || '#8dff9e'); cc.restore(); }); place('iFaro2', function (cc) { cc.save(); cc.scale(0.5, 0.5); faroBase(cc, 2, factionColor || '#8dff9e'); cc.restore(); }); place('iFaro3', function (cc) { cc.save(); cc.scale(0.5, 0.5); faroBase(cc, 3, factionColor || '#8dff9e'); cc.restore(); }); [1, 2, 3].forEach(function (lv) { placeSplit('faroS' + lv + '_', 256, function (cc) { faroBase(cc, lv, factionColor || '#8dff9e'); }); }); place('faroHaz', faroBeam); place('iFaroA', function (cc) { faroLamp(cc, factionColor || '#8dff9e', 1); }); place('iFaroA2', function (cc) { faroLamp(cc, factionColor || '#8dff9e', 2); }); place('iFaroA3', function (cc) { faroLamp(cc, factionColor || '#8dff9e', 3); });
    if (root.ExorCraneArt) root.ExorCraneArt.list(factionColor || '#8dff9e').forEach(function (e) { place(e[0], e[1]); });
    // las piezas de la sierra de la granja con el mismo cobre de la grúa básica (u*)
    if (root.ExorCraneArt && root.ExorCraneArt.copperize) { var CA = root.ExorCraneArt, GL = {}; CA.list(factionColor || '#8dff9e').forEach(function (e) { GL[e[0]] = e[1]; });
      [['uViga', GL.gViga], ['uCabezal', GL.gCabezal], ['uCarro0', GL.gCarro0], ['uTolva', GL.gTolva], ['uSierra', sawBlade], ['uSierraF', sawEdge]].forEach(function (e) { if (e[1]) place(e[0], CA.copperize(e[1], true)); }); }
    if (root.__atlasLog) root.__atlasLog(si, smallCount);
    return { canvas: cv, map: map };
  }


  // veta de mineral dentro del piso del hoyo (blanca, se tiñe al dibujar): manchas suaves sin borde y grietas finas que cruzan la casilla
  // mineral bajo tierra: un grupo de piedritas angulosas planas, incrustadas en el piso (claras: se tiñen del color del mineral)
  function oreChips(c, sd) {
    var R = rng(sd), n = 5 + Math.floor(R() * 3);
    for (var i = 0; i < n; i++) {
      var cx = 28 + R() * 72, cy = 28 + R() * 72, r = 10 + R() * 10, k = 4 + Math.floor(R() * 3), a0 = R() * 6.28, P = [];
      for (var j = 0; j < k; j++) { var a = a0 + j / k * 6.283 + (R() - 0.5) * 0.5, rr = r * (0.7 + R() * 0.5); P.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]); }
      c.fillStyle = 'rgba(0,0,0,0.45)'; c.beginPath(); P.forEach(function (p, m) { if (m) c.lineTo(p[0] + 2, p[1] + 3); else c.moveTo(p[0] + 2, p[1] + 3); }); c.closePath(); c.fill();
      c.fillStyle = '#c8c8c8'; c.beginPath(); P.forEach(function (p, m) { if (m) c.lineTo(p[0], p[1]); else c.moveTo(p[0], p[1]); }); c.closePath(); c.fill();
      c.strokeStyle = 'rgba(30,30,30,0.7)'; c.lineWidth = 2; c.stroke();
      c.fillStyle = 'rgba(255,255,255,0.55)'; c.beginPath(); c.moveTo(P[0][0], P[0][1]); c.lineTo(P[1][0], P[1][1]); c.lineTo(cx, cy); c.closePath(); c.fill();
      c.fillStyle = 'rgba(0,0,0,0.2)'; c.beginPath(); c.moveTo(P[k - 1][0], P[k - 1][1]); c.lineTo(P[k - 2][0], P[k - 2][1]); c.lineTo(cx, cy); c.closePath(); c.fill();
    }
  }
  function oreVein(c, sd) {
    var R = function () { sd = (sd * 16807) % 2147483647; return (sd % 10000) / 10000; };
    for (var i = 0; i < 7; i++) { var x = 14 + R() * 100, y = 14 + R() * 100, r = 18 + R() * 26, g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(255,255,255,0.22)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); }
    function crack(x, y, a, len, w, al) {
      c.strokeStyle = 'rgba(255,255,255,' + al + ')'; c.lineWidth = w; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); c.moveTo(x, y);
      var n = 6 + Math.floor(R() * 4), st = len / n;
      for (var k = 0; k < n; k++) { a += (R() - 0.5) * 0.9; x += Math.cos(a) * st; y += Math.sin(a) * st; c.lineTo(x, y); if (w > 1.6 && R() < 0.25) { var sx = x, sy = y; c.stroke(); crack(sx, sy, a + (R() < 0.5 ? 1 : -1) * (0.6 + R() * 0.6), len * 0.35, w * 0.55, al * 0.8); c.strokeStyle = 'rgba(255,255,255,' + al + ')'; c.lineWidth = w; c.beginPath(); c.moveTo(sx, sy); } }
      c.stroke();
    }
    var m = 2 + Math.floor(R() * 2);
    for (var j = 0; j < m; j++) { var side = Math.floor(R() * 4), t = 20 + R() * 88, sx = side === 0 ? 0 : side === 1 ? 128 : t, sy = side === 2 ? 0 : side === 3 ? 128 : t, ang = Math.atan2(64 + (R() - 0.5) * 50 - sy, 64 + (R() - 0.5) * 50 - sx); crack(sx, sy, ang, 120 + R() * 40, 3 + R() * 1.6, 0.75); }
    for (i = 0; i < 9; i++) { c.fillStyle = 'rgba(255,255,255,' + (0.45 + R() * 0.4) + ')'; c.beginPath(); c.arc(10 + R() * 108, 10 + R() * 108, 1 + R() * 1.6, 0, 7); c.fill(); }
  }
  // ---------- granja ----------
  // tierra arada: surcos oscuros y lomos más claros, con algún terrón
  function furrow(c) {
    var R = rng(771); c.fillStyle = '#5a3d24'; c.fillRect(0, 0, 128, 128);
    for (var y = 0; y < 128; y += 21) { var g = c.createLinearGradient(0, y, 0, y + 21); g.addColorStop(0, '#3f2a17'); g.addColorStop(0.35, '#6e4b2c'); g.addColorStop(0.7, '#7c5634'); g.addColorStop(1, '#4a311c'); c.fillStyle = g; c.fillRect(0, y, 128, 21); }
    for (var i = 0; i < 140; i++) { c.fillStyle = R() < 0.5 ? 'rgba(30,18,8,0.35)' : 'rgba(170,130,90,0.25)'; c.fillRect(R() * 128, R() * 128, 2 + R() * 3, 2 + R() * 2); }
  }
  // borde de cemento de la granja
  function farmCurb(c) {
    var R = rng(772); c.fillStyle = '#a8a39a'; c.fillRect(0, 0, 128, 128);
    for (var i = 0; i < 260; i++) { c.fillStyle = R() < 0.5 ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.08)'; c.fillRect(R() * 128, R() * 128, 2, 2); }
    c.strokeStyle = 'rgba(60,56,50,0.45)'; c.lineWidth = 3; c.strokeRect(3, 3, 122, 122); c.fillStyle = 'rgba(255,255,255,0.12)'; c.fillRect(6, 6, 116, 6);
  }
  // sierra vista desde arriba: la hoja va parada, así que se ve como una línea fina; encima, su carcasa con el motor
  function sawBlade(c) {
    c.fillStyle = 'rgba(0,0,0,0.35)'; rrect(c, 20, 40, 96, 56, 10); c.fill();
    var g = c.createLinearGradient(0, 30, 0, 94); g.addColorStop(0, '#9aa2ac'); g.addColorStop(1, '#4e555e');
    c.fillStyle = '#23272c'; rrect(c, 14, 32, 100, 58, 10); c.fill(); c.fillStyle = g; rrect(c, 17, 34, 94, 52, 9); c.fill();
    c.fillStyle = '#e8b830'; for (var k = 0; k < 5; k++) { c.beginPath(); c.moveTo(22 + k * 14, 86); c.lineTo(30 + k * 14, 86); c.lineTo(38 + k * 14, 78); c.lineTo(30 + k * 14, 78); c.fill(); }
    c.fillStyle = '#3a3f47'; c.beginPath(); c.arc(92, 60, 14, 0, 7); c.fill(); c.fillStyle = '#6c7380'; c.beginPath(); c.arc(90, 58, 9, 0, 7); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.25)'; c.fillRect(20, 36, 88, 4);
  }
  // el filo de la hoja que asoma bajo la carcasa (se dibuja aparte, para que tiemble cuando corta)
  function sawEdge(c) {
    c.fillStyle = '#8e959f'; c.fillRect(6, 58, 116, 12); c.fillStyle = '#e6eaf0'; c.fillRect(6, 60, 116, 4);
    c.fillStyle = '#4a4f57'; for (var k = 0; k < 20; k++) { c.beginPath(); c.moveTo(8 + k * 5.8, 70); c.lineTo(11 + k * 5.8, 76); c.lineTo(14 + k * 5.8, 70); c.fill(); }
  }
  // refinería de abono: tanque verde, tolva de azufre amarilla y tubos
  function fertPlant(c) {
    // refinería de abono: caja de acero gris, un tanque de acero con aros de cobre, tolva del azufre y un saco del producto
    metalBox(c, 6, 6, 116, 116, '#9aa3ad', '#555d66');
    var g = c.createRadialGradient(38, 38, 4, 46, 46, 34); g.addColorStop(0, '#e2e6ec'); g.addColorStop(0.6, '#9ea6b0'); g.addColorStop(1, '#5c646e');
    c.fillStyle = '#2b3036'; c.beginPath(); c.arc(48, 50, 34, 0, 7); c.fill(); c.fillStyle = g; c.beginPath(); c.arc(46, 47, 30, 0, 7); c.fill();
    c.strokeStyle = '#b8703c'; c.lineWidth = 3.5; c.beginPath(); c.arc(46, 47, 22, 0, 7); c.stroke(); c.strokeStyle = 'rgba(255,220,180,0.5)'; c.lineWidth = 1; c.beginPath(); c.arc(46, 47, 22, 3.6, 5); c.stroke();
    c.fillStyle = '#3a3f47'; c.beginPath(); c.arc(46, 47, 7, 0, 7); c.fill();
    c.fillStyle = '#2b3138'; rrect(c, 80, 14, 32, 30, 6); c.fill(); c.fillStyle = '#d6d478'; rrect(c, 84, 18, 24, 14, 4); c.fill();
    c.strokeStyle = '#b9c3cf'; c.lineWidth = 6; c.beginPath(); c.moveTo(76, 47); c.lineTo(96, 47); c.lineTo(96, 44); c.stroke();
    c.save(); c.translate(80, 70); c.scale(0.36, 0.36); fertBag(c); c.restore();
    bolts(c, 6, 6, 116, 116);
  }
  // semillas: un puñado del color de su árbol; el coco de la palmera es una bola peluda
  function seedDraw(c, k) {
    var R = rng(6100 + k.length * 7 + k.charCodeAt(2)), col = { s_roble: ['#9a6a34', '#5a3a18'], s_pino: ['#7a5632', '#3e2a16'], s_acacia: ['#b48448', '#6a4a22'], s_ceiba: ['#c8a46e', '#7a5a30'], s_arbolPantano: ['#6a7a44', '#3a4622'], s_arbusto: ['#7a9a44', '#42561e'] }[k];
    if (k === 's_palmera') { c.fillStyle = 'rgba(0,0,0,0.3)'; c.beginPath(); c.arc(68, 72, 34, 0, 7); c.fill(); var g = c.createRadialGradient(54, 54, 4, 64, 66, 34); g.addColorStop(0, '#a07040'); g.addColorStop(1, '#4e3018'); c.fillStyle = g; c.beginPath(); c.arc(64, 66, 32, 0, 7); c.fill(); c.strokeStyle = 'rgba(40,24,10,0.6)'; c.lineWidth = 1.5; for (var i = 0; i < 40; i++) { var a = R() * 6.28, d = R() * 28; c.beginPath(); c.moveTo(64 + Math.cos(a) * d, 66 + Math.sin(a) * d); c.lineTo(64 + Math.cos(a) * d + 4, 66 + Math.sin(a) * d + 2); c.stroke(); } c.fillStyle = '#2a180a'; [[56, 54], [70, 54], [63, 66]].forEach(function (p) { c.beginPath(); c.arc(p[0], p[1], 3.5, 0, 7); c.fill(); }); return; }
    for (var n = 0; n < 7; n++) { var x = 40 + R() * 48, y = 44 + R() * 44, a2 = R() * 3; c.save(); c.translate(x, y); c.rotate(a2); c.fillStyle = 'rgba(0,0,0,0.3)'; c.beginPath(); c.ellipse(2, 3, 11, 7, 0, 0, 7); c.fill(); c.fillStyle = col[1]; c.beginPath(); c.ellipse(0, 0, 11, 7, 0, 0, 7); c.fill(); c.fillStyle = col[0]; c.beginPath(); c.ellipse(-1, -1, 8, 5, 0, 0, 7); c.fill(); if (k === 's_roble') { c.fillStyle = '#4a2e12'; c.beginPath(); c.ellipse(-8, 0, 4, 6, 0, 0, 7); c.fill(); } c.restore(); }
  }
  function fertBag(c) {
    c.fillStyle = 'rgba(0,0,0,0.3)'; rrect(c, 34, 34, 66, 78, 16); c.fill();
    c.fillStyle = '#c8b88a'; rrect(c, 30, 28, 66, 78, 16); c.fill(); c.fillStyle = '#a6956a'; c.fillRect(30, 40, 66, 6);
    c.fillStyle = '#6a9a34'; c.beginPath(); c.ellipse(63, 72, 16, 10, -0.5, 0, 7); c.fill(); c.strokeStyle = '#3e6a1c'; c.lineWidth = 3; c.beginPath(); c.moveTo(52, 80); c.lineTo(74, 64); c.stroke();
  }
  function farmIcon(c, k) {
    farmCurb(c); c.save(); c.translate(18, 18); c.scale(0.72, 0.72); furrow(c); c.restore();
    c.fillStyle = k === 'a' ? '#3f7a30' : '#66a64a'; [[40, 42], [86, 42], [40, 86], [86, 86]].forEach(function (p) { c.beginPath(); c.arc(p[0], p[1], k === 'a' ? 16 : 11, 0, 7); c.fill(); });
    c.save(); c.translate(64, 64); c.scale(0.45, 0.45); c.translate(-64, -64); sawEdge(c); sawBlade(c); c.restore();
  }
  // ---------- industria (vista desde arriba, la luz arriba a la izquierda) ----------
  function metalBox(c, x, y, w, h, a, b) { var g = c.createLinearGradient(x, y, x + w * 0.3, y + h); g.addColorStop(0, a); g.addColorStop(1, b); c.fillStyle = '#1b1c1f'; rrect(c, x - 3, y - 3, w + 6, h + 6, 10); c.fill(); c.fillStyle = g; rrect(c, x, y, w, h, 8); c.fill(); c.fillStyle = 'rgba(255,255,255,0.16)'; c.fillRect(x + 6, y + 3, w - 12, 4); }
  function bolts(c, x, y, w, h) { c.fillStyle = '#2a2c30'; [[x + 9, y + 9], [x + w - 9, y + 9], [x + 9, y + h - 9], [x + w - 9, y + h - 9]].forEach(function (p) { c.beginPath(); c.arc(p[0], p[1], 4, 0, 7); c.fill(); }); c.fillStyle = 'rgba(255,255,255,0.25)'; [[x + 8, y + 8], [x + w - 10, y + 8]].forEach(function (p) { c.fillRect(p[0], p[1], 2, 2); }); }
  function arrow(c, x, y, s, col) { c.fillStyle = col; c.beginPath(); c.moveTo(x + s, y); c.lineTo(x - s * 0.6, y - s * 0.8); c.lineTo(x - s * 0.2, y); c.lineTo(x - s * 0.6, y + s * 0.8); c.fill(); }
  // cinta: marco oscuro, rodillos y la banda con cuñas que avanzan (4 cuadros)
  function belt(c, f) {
    c.fillStyle = '#26282c'; c.fillRect(0, 10, 128, 108);
    c.fillStyle = '#3d4046'; c.fillRect(0, 10, 128, 10); c.fillRect(0, 108, 128, 10);
    var g = c.createLinearGradient(0, 22, 0, 106); g.addColorStop(0, '#4b4e55'); g.addColorStop(0.5, '#383b41'); g.addColorStop(1, '#2c2e33'); c.fillStyle = g; c.fillRect(0, 22, 128, 84);
    for (var k = -1; k < 5; k++) { var x = k * 32 + f * 8; c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(x, 22, 3, 84); c.fillStyle = 'rgba(150,155,165,0.35)'; c.beginPath(); c.moveTo(x + 8, 34); c.lineTo(x + 22, 64); c.lineTo(x + 8, 94); c.lineTo(x + 2, 94); c.lineTo(x + 16, 64); c.lineTo(x + 2, 34); c.fill(); }
    c.fillStyle = '#5a5e66'; for (k = 0; k < 4; k++) { c.fillRect(k * 32 + 12, 12, 8, 6); c.fillRect(k * 32 + 12, 110, 8, 6); }
  }
  // cinta de esquina: entra por abajo y sale por la derecha (curva de verdad); mir = entra por arriba
  function beltCorner(c, f, mir) {
    c.save(); if (mir) { c.translate(0, 128); c.scale(1, -1); }
    function ring(r0, r1, col) { c.fillStyle = col; c.beginPath(); c.arc(128, 128, r1, Math.PI, Math.PI * 1.5); c.arc(128, 128, r0, Math.PI * 1.5, Math.PI, true); c.closePath(); c.fill(); }
    ring(10, 118, '#26282c'); ring(10, 22, '#3d4046'); ring(106, 118, '#3d4046');
    var g = c.createRadialGradient(128, 128, 22, 128, 128, 106); g.addColorStop(0, '#2c2e33'); g.addColorStop(0.5, '#383b41'); g.addColorStop(1, '#4b4e55'); c.fillStyle = g; c.beginPath(); c.arc(128, 128, 106, Math.PI, Math.PI * 1.5); c.arc(128, 128, 22, Math.PI * 1.5, Math.PI, true); c.closePath(); c.fill();
    // flechas a lo largo de la curva (avanzan con el cuadro f)
    for (var k = -1; k < 4; k++) { var th = Math.PI + (k * 32 + f * 8) / 64; if (th < Math.PI - 0.05 || th > Math.PI * 1.5 + 0.05) continue;
      c.save(); c.translate(128, 128); c.rotate(th);
      c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(22, -10, 84, 3);
      c.fillStyle = 'rgba(150,155,165,0.35)'; c.beginPath(); c.moveTo(34, -7); c.lineTo(64, 7); c.lineTo(94, -7); c.lineTo(94, -13); c.lineTo(64, 1); c.lineTo(34, -13); c.fill(); c.restore(); }
    c.fillStyle = '#5a5e66'; for (k = 0; k < 3; k++) { var a = Math.PI + (k + 0.5) * Math.PI / 6; c.fillRect(128 + Math.cos(a) * 112 - 4, 128 + Math.sin(a) * 112 - 3, 8, 6); }
    c.restore();
  }
  function router(c) { metalBox(c, 10, 10, 108, 108, '#8b8f98', '#4d5058'); bolts(c, 10, 10, 108, 108); c.fillStyle = '#25272b'; c.beginPath(); c.arc(64, 64, 26, 0, 7); c.fill(); for (var i = 0; i < 4; i++) { c.save(); c.translate(64, 64); c.rotate(i * Math.PI / 2); arrow(c, 40, 0, 9, '#d9b13a'); c.restore(); } c.fillStyle = '#6b6f78'; c.beginPath(); c.arc(64, 64, 12, 0, 7); c.fill(); }
  function junction(c) { metalBox(c, 10, 10, 108, 108, '#7d828b', '#474a52'); c.fillStyle = '#2c2e33'; c.fillRect(46, 12, 36, 104); c.fillRect(12, 46, 104, 36); c.fillStyle = '#3c3f45'; c.fillRect(50, 16, 28, 96); c.fillStyle = '#34373c'; c.fillRect(16, 50, 96, 28); arrow(c, 100, 64, 8, '#d9b13a'); c.save(); c.translate(64, 64); c.rotate(Math.PI / 2); arrow(c, 36, 0, 8, '#d9b13a'); c.restore(); bolts(c, 10, 10, 108, 108); }
  function beltBridge(c) { belt(c, 0); metalBox(c, 26, 22, 76, 84, '#9aa0aa', '#5a5e66'); c.fillStyle = '#2a2c30'; c.fillRect(40, 36, 48, 56); arrow(c, 74, 64, 14, '#d9b13a'); c.fillStyle = 'rgba(255,255,255,0.2)'; c.fillRect(40, 36, 48, 4); }
  function sorter(c, inv) { metalBox(c, 10, 10, 108, 108, inv ? '#9a7f7a' : '#8b8f98', inv ? '#57403c' : '#4d5058'); bolts(c, 10, 10, 108, 108); c.fillStyle = '#25272b'; rrect(c, 40, 40, 48, 48, 8); c.fill(); arrow(c, 104, 64, 8, '#d9b13a'); c.save(); c.translate(64, 64); c.rotate(Math.PI / 2); arrow(c, 40, 0, 7, inv ? '#d9b13a' : '#8f949c'); c.rotate(Math.PI); arrow(c, 40, 0, 7, inv ? '#d9b13a' : '#8f949c'); c.restore(); }
  function unloader(c) { metalBox(c, 10, 10, 108, 108, '#c48a3e', '#6e4a1e'); bolts(c, 10, 10, 108, 108); c.fillStyle = '#2a2c30'; rrect(c, 34, 34, 60, 60, 10); c.fill(); for (var i = 0; i < 4; i++) { c.save(); c.translate(64, 64); c.rotate(i * Math.PI / 2); arrow(c, 22, 0, 7, '#ffd27a'); c.restore(); } }
  function lift(c) { metalBox(c, 8, 8, 112, 112, '#9097a2', '#4b5059'); c.fillStyle = '#23252a'; c.fillRect(24, 16, 80, 96); c.fillStyle = '#5c616b'; c.fillRect(24, 16, 8, 96); c.fillRect(96, 16, 8, 96); for (var k = 0; k < 4; k++) { c.fillStyle = k % 2 ? '#3a3d44' : '#30333a'; c.fillRect(32, 18 + k * 24, 64, 22); } arrow(c, 88, 64, 14, '#d9b13a'); arrow(c, 66, 64, 10, 'rgba(217,177,58,0.6)'); bolts(c, 8, 8, 112, 112); }
  function drillBase(c) { metalBox(c, 6, 6, 116, 116, '#a3a8b1', '#555a63'); c.fillStyle = '#e0b62b'; for (var k = 0; k < 4; k++) { c.save(); c.translate(64, 64); c.rotate(k * Math.PI / 2); c.fillRect(-52, -52, 22, 8); c.fillRect(-52, -52, 8, 22); c.restore(); } c.fillStyle = '#1e1f22'; c.beginPath(); c.arc(64, 64, 36, 0, 7); c.fill(); c.strokeStyle = '#6d727b'; c.lineWidth = 5; c.beginPath(); c.arc(64, 64, 40, 0, 7); c.stroke(); bolts(c, 6, 6, 116, 116); }
  // ensambladora (2 x 2, vista desde arriba). Piso de adentro con todo el sistema que se ve por el techo de vidrio:
  // tolvas de material arriba, línea 1 de cobre que llega a la bobinadora, cinta que baja, línea 2 con la prensa de circuitos,
  // línea 3 con el pórtico que pone el chip y la salida abajo a la derecha. Los brazos, la bobina, la prensa y lo que corre por las cintas se mueven aparte.
  function ensBelt(c, x, y, w, h) { var hz = w >= h; c.fillStyle = '#15181b'; c.fillRect(x - 2, y - 2, w + 4, h + 4); c.fillStyle = '#2a2e33'; c.fillRect(x, y, w, h); c.fillStyle = 'rgba(255,255,255,0.07)';
    if (hz) for (var i = x + 3; i < x + w; i += 8) c.fillRect(i, y + 1, 2, h - 2); else for (var j = y + 3; j < y + h; j += 8) c.fillRect(x + 1, j, w - 2, 2);
    c.fillStyle = '#7b848e'; if (hz) { c.fillRect(x, y - 2, w, 2); c.fillRect(x, y + h, w, 2); } else { c.fillRect(x - 2, y, 2, h); c.fillRect(x + w, y, 2, h); } }
  function ensFloor(c) {
    var R = rng(9071);
    c.fillStyle = '#1b1d20'; c.fillRect(0, 0, 256, 256);
    var g = c.createLinearGradient(0, 0, 256, 256); g.addColorStop(0, '#454c53'); g.addColorStop(1, '#30363c'); c.fillStyle = g; c.fillRect(10, 10, 236, 236);
    for (var k = 0; k < 500; k++) { c.fillStyle = 'rgba(' + (R() < 0.5 ? '0,0,0' : '255,255,255') + ',' + (0.03 + R() * 0.05) + ')'; c.fillRect(10 + R() * 236, 10 + R() * 236, 2 + R() * 10, 1); }
    c.fillStyle = 'rgba(0,0,0,0.28)'; for (k = 32; k < 256; k += 32) { c.fillRect(k, 10, 1, 236); c.fillRect(10, k, 236, 1); }
    // franjas de seguridad alrededor de las máquinas
    function stripe(x, y, w, h) { c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); for (var q = -40; q < w + h + 40; q += 10) { c.fillStyle = (q / 10) % 2 ? '#e0b62b' : '#1d1d1f'; c.beginPath(); c.moveTo(x + q, y); c.lineTo(x + q + 5, y); c.lineTo(x + q + 5 - h, y + h); c.lineTo(x + q - h, y + h); c.fill(); } c.restore(); }
    // tolvas de material (cobre, caucho, silicio, estaño, oro)
    [['#c97a43', '#7a3f1c'], ['#2a2a2c', '#111112'], ['#7f8fa6', '#3c475a'], ['#c8ccd2', '#7b8088'], ['#f0c445', '#9a7316']].forEach(function (m, i) { var x = 26 + i * 34;
      c.fillStyle = '#121416'; c.fillRect(x - 2, 22, 32, 34); c.fillStyle = '#6a737d'; c.fillRect(x, 24, 28, 30); c.fillStyle = '#20242a'; c.fillRect(x + 3, 27, 22, 24);
      for (var q = 0; q < 9; q++) { c.fillStyle = q % 2 ? m[0] : m[1]; c.fillRect(x + 5 + R() * 15, 29 + R() * 17, 3 + R() * 4, 3 + R() * 3); }
      c.fillStyle = 'rgba(255,255,255,0.25)'; c.fillRect(x, 24, 28, 2); c.fillStyle = m[0]; c.fillRect(x + 4, 56, 20, 3); });
    // líneas y cintas internas
    ensBelt(c, 30, 72, 190, 14); ensBelt(c, 207, 86, 14, 56); ensBelt(c, 64, 128, 157, 14); ensBelt(c, 64, 142, 14, 58); ensBelt(c, 64, 186, 176, 14);
    // bobinadora (cable): zócalo de la bobina y el rodillo que le pone el caucho
    c.fillStyle = '#121416'; c.fillRect(194, 58, 40, 42); c.fillStyle = '#5b636c'; c.fillRect(196, 60, 36, 38); stripe(196, 60, 36, 4);
    c.fillStyle = '#1f2226'; c.fillRect(176, 66, 14, 26); c.fillStyle = '#2b2b2d'; c.beginPath(); c.arc(183, 79, 6, 0, 7); c.fill();
    // prensa de circuitos sobre la línea 2, con su carrete de estaño al lado
    c.fillStyle = '#121416'; c.fillRect(112, 116, 40, 38); stripe(112, 116, 40, 5); stripe(112, 149, 40, 5); c.fillStyle = '#5b636c'; c.fillRect(112, 121, 6, 28); c.fillRect(146, 121, 6, 28);
    c.fillStyle = '#20242a'; c.fillRect(118, 121, 28, 28); c.fillStyle = '#1f6b3c'; c.fillRect(121, 129, 22, 12); c.strokeStyle = '#d0a040'; c.lineWidth = 1; c.beginPath(); c.moveTo(123, 133); c.lineTo(133, 133); c.lineTo(133, 138); c.lineTo(141, 138); c.stroke();
    c.fillStyle = '#121416'; c.beginPath(); c.arc(166, 110, 11, 0, 7); c.fill(); c.fillStyle = '#c8ccd2'; c.beginPath(); c.arc(166, 110, 8, 0, 7); c.fill(); c.fillStyle = '#7b8088'; c.beginPath(); c.arc(166, 110, 3, 0, 7); c.fill();
    // pórtico del chip sobre la línea 3, con la tolva de oro
    c.fillStyle = '#121416'; c.fillRect(136, 172, 54, 6); c.fillRect(136, 208, 54, 6); c.fillStyle = '#9aa2ab'; c.fillRect(136, 173, 54, 3); c.fillRect(136, 209, 54, 3);
    c.fillStyle = '#121416'; c.fillRect(196, 210, 22, 22); c.fillStyle = '#6a737d'; c.fillRect(198, 212, 18, 18); c.fillStyle = '#f0c445'; c.fillRect(202, 216, 10, 10); c.fillStyle = '#9a7316'; c.fillRect(205, 219, 4, 4);
    // salida
    c.fillStyle = '#121416'; c.fillRect(226, 180, 16, 26); c.fillStyle = '#3ddc5a'; c.beginPath(); c.moveTo(229, 186); c.lineTo(239, 193); c.lineTo(229, 200); c.fill();
    // bases de los brazos
    [[150, 107], [112, 167]].forEach(function (p) { c.fillStyle = 'rgba(0,0,0,0.35)'; c.beginPath(); c.arc(p[0] + 2, p[1] + 3, 15, 0, 7); c.fill(); c.fillStyle = '#121416'; c.beginPath(); c.arc(p[0], p[1], 14, 0, 7); c.fill(); stripe(p[0] - 12, p[1] - 12, 24, 24); c.fillStyle = '#121416'; c.beginPath(); c.arc(p[0], p[1], 9, 0, 7); c.fill(); });
    // tablero de control con pantalla
    c.fillStyle = '#121416'; c.fillRect(18, 206, 40, 30); c.fillStyle = '#4a525c'; c.fillRect(20, 208, 36, 26); c.fillStyle = '#0c1a14'; c.fillRect(23, 211, 22, 14); c.fillStyle = '#5adc8c'; c.fillRect(25, 214, 14, 2); c.fillRect(25, 219, 9, 2);
    c.fillStyle = '#e0433a'; c.beginPath(); c.arc(50, 216, 3, 0, 7); c.fill(); c.fillStyle = '#3ddc5a'; c.beginPath(); c.arc(50, 227, 3, 0, 7); c.fill();
    // cables de corriente por el piso
    c.strokeStyle = '#141618'; c.lineWidth = 3; c.beginPath(); c.moveTo(56, 220); c.lineTo(96, 220); c.lineTo(96, 167); c.lineTo(100, 167); c.moveTo(38, 206); c.lineTo(38, 107); c.lineTo(136, 107); c.stroke();
  }
  // techo: paredes de metal alrededor y vidrio por encima (deja ver lo de adentro)
  function ensRoof(c) {
    var W = 20;
    c.save(); c.beginPath(); c.rect(0, 0, 256, 256); c.rect(W, W, 256 - 2 * W, 256 - 2 * W); c.clip('evenodd');
    c.fillStyle = '#1b1c1f'; c.fillRect(0, 0, 256, 256);
    var g = c.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#9aa6b4'); g.addColorStop(1, '#5a6574'); c.fillStyle = g; c.fillRect(3, 3, 250, 250); var Rw = rng(9133); for (var q = 0; q < 400; q++) { c.fillStyle = 'rgba(' + (Rw() < 0.5 ? '20,30,45' : '235,242,250') + ',' + (0.05 + Rw() * 0.07) + ')'; c.fillRect(3 + Rw() * 250, 3 + Rw() * 250, 4 + Rw() * 14, 1); }
    c.fillStyle = 'rgba(255,255,255,0.22)'; c.fillRect(3, 3, 250, 3); c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(3, 250, 250, 3);
    c.fillStyle = 'rgba(0,0,0,0.35)'; for (var k = 64; k < 256; k += 64) { c.fillRect(k, 3, 2, W - 3); c.fillRect(k, 256 - W, 2, W - 3); c.fillRect(3, k, W - 3, 2); c.fillRect(256 - W, k, W - 3, 2); }
    c.fillStyle = '#3a4048'; for (k = 12; k < 256; k += 26) { [[k, 10], [k, 246], [10, k], [246, k]].forEach(function (p) { c.beginPath(); c.arc(p[0], p[1], 2.2, 0, 7); c.fill(); }); }
    c.restore();
    // borde de adentro de la pared (sombra hacia el interior)
    c.fillStyle = 'rgba(0,0,0,0.45)'; c.fillRect(W, W, 256 - 2 * W, 5); c.fillRect(W, W, 5, 256 - 2 * W);
    // vidrio: 4 paños con marcos de metal y reflejos
    c.fillStyle = 'rgba(180,222,242,0.16)'; c.fillRect(W, W, 256 - 2 * W, 256 - 2 * W);
    [[W, W], [128 + 3, W], [W, 128 + 3], [128 + 3, 128 + 3]].forEach(function (p) { var w = 128 - W - 3; c.save(); c.beginPath(); c.rect(p[0], p[1], w, w); c.clip();
      c.fillStyle = 'rgba(255,255,255,0.13)'; c.beginPath(); c.moveTo(p[0] + 10, p[1] + w); c.lineTo(p[0] + 34, p[1] + w); c.lineTo(p[0] + w, p[1] + 34); c.lineTo(p[0] + w, p[1] + 10); c.fill();
      c.fillStyle = 'rgba(255,255,255,0.08)'; c.beginPath(); c.moveTo(p[0], p[1] + 46); c.lineTo(p[0], p[1] + 58); c.lineTo(p[0] + 58, p[1]); c.lineTo(p[0] + 46, p[1]); c.fill();
      c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(p[0] + 4, p[1] + 4, 14, 2); c.fillRect(p[0] + 4, p[1] + 4, 2, 10); c.restore(); });
    function bar(x, y, w, h) { c.fillStyle = '#25292e'; c.fillRect(x - 1, y - 1, w + 2, h + 2); c.fillStyle = '#7b848e'; c.fillRect(x, y, w, h); c.fillStyle = 'rgba(255,255,255,0.3)'; c.fillRect(x, y, w, 1.5); }
    bar(126, W, 4, 256 - 2 * W); bar(W, 126, 256 - 2 * W, 4);
    // esquinas de la pared
    [[0, 0], [228, 0], [0, 228], [228, 228]].forEach(function (p) { c.fillStyle = '#1b1c1f'; c.fillRect(p[0], p[1], 28, 28); c.fillStyle = '#4c5664'; c.fillRect(p[0] + 3, p[1] + 3, 22, 22); c.fillStyle = 'rgba(255,255,255,0.2)'; c.fillRect(p[0] + 3, p[1] + 3, 22, 2); c.fillStyle = '#2b3036'; c.beginPath(); c.arc(p[0] + 14, p[1] + 14, 4, 0, 7); c.fill(); });
  }
  // brazo robot (gira desde el centro de la celda; apunta hacia la derecha)
  function ensArm(c) { c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(66, 60, 52, 12);
    c.fillStyle = '#1b1c1f'; c.fillRect(60, 55, 56, 18); c.fillStyle = '#e0b62b'; c.fillRect(62, 57, 52, 14); c.fillStyle = 'rgba(255,255,255,0.3)'; c.fillRect(62, 57, 52, 3);
    c.fillStyle = '#1b1c1f'; c.beginPath(); c.arc(64, 64, 15, 0, 7); c.fill(); c.fillStyle = '#9aa2ab'; c.beginPath(); c.arc(64, 64, 11, 0, 7); c.fill(); c.fillStyle = '#4a525c'; c.beginPath(); c.arc(64, 64, 4, 0, 7); c.fill();
    c.fillStyle = '#1b1c1f'; c.beginPath(); c.arc(112, 64, 9, 0, 7); c.fill(); c.fillStyle = '#9aa2ab'; c.beginPath(); c.arc(112, 64, 6, 0, 7); c.fill();
    c.fillStyle = '#1b1c1f'; c.fillRect(116, 52, 10, 6); c.fillRect(116, 70, 10, 6); c.fillStyle = '#6a737d'; c.fillRect(117, 53, 8, 4); c.fillRect(117, 71, 8, 4); }
  // bobina de cable de cobre (gira)
  function ensSpool(c) { c.fillStyle = '#1b1c1f'; c.beginPath(); c.arc(64, 64, 56, 0, 7); c.fill(); c.fillStyle = '#5b636c'; c.beginPath(); c.arc(64, 64, 52, 0, 7); c.fill();
    for (var k = 0; k < 6; k++) { c.fillStyle = k % 2 ? '#c97a43' : '#a85f2e'; c.beginPath(); c.arc(64, 64, 44 - k * 4, 0, 7); c.fill(); }
    c.fillStyle = '#2a2a2c'; c.beginPath(); c.arc(64, 64, 20, 0, 7); c.fill(); c.fillStyle = '#9aa2ab'; for (k = 0; k < 3; k++) { c.save(); c.translate(64, 64); c.rotate(k * 2.094); c.fillRect(-3, -50, 6, 32); c.restore(); }
    c.fillStyle = '#9aa2ab'; c.beginPath(); c.arc(64, 64, 9, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,0.4)'; c.fillRect(40, 30, 14, 3); }
  // cabezal del pórtico que pone el chip
  function ensHead(c) { c.fillStyle = '#1b1c1f'; c.fillRect(44, 0, 40, 128); c.fillStyle = '#5b636c'; c.fillRect(48, 0, 32, 128); c.fillStyle = 'rgba(255,255,255,0.25)'; c.fillRect(48, 0, 3, 128);
    c.fillStyle = '#1b1c1f'; c.fillRect(36, 44, 56, 40); c.fillStyle = '#e0b62b'; c.fillRect(40, 48, 48, 32); c.fillStyle = '#1b1c1f'; c.beginPath(); c.arc(64, 64, 9, 0, 7); c.fill(); c.fillStyle = '#5adcff'; c.beginPath(); c.arc(64, 64, 4, 0, 7); c.fill(); }
  // ícono / fantasma: todo junto en una celda
  function assembler(c) { c.save(); c.scale(0.5, 0.5); ensFloor(c);
    c.save(); c.translate(214 - 24, 79 - 24); c.scale(0.375, 0.375); ensSpool(c); c.restore();
    [[150, 107, -0.9], [112, 167, 0.6]].forEach(function (p) { c.save(); c.translate(p[0], p[1]); c.rotate(p[2]); c.scale(0.45, 0.45); c.translate(-64, -64); ensArm(c); c.restore(); });
    c.save(); c.translate(160 - 16, 193 - 22); c.scale(0.25, 0.34); ensHead(c); c.restore();
    ensRoof(c); c.restore(); }
  function furnace(c) { c.fillStyle = '#2a201b'; rrect(c, 4, 4, 120, 120, 10); c.fill(); var R = rng(811); for (var j = 0; j < 7; j++) for (var i = 0; i < 5; i++) { c.fillStyle = 'hsl(' + (12 + R() * 10) + ',' + (30 + R() * 15) + '%,' + (30 + R() * 12) + '%)'; c.fillRect(8 + i * 23 + (j % 2 ? 11 : 0), 8 + j * 16, 21, 14); } c.fillStyle = '#1a1310'; rrect(c, 34, 34, 60, 60, 12); c.fill(); var g = c.createRadialGradient(64, 64, 4, 64, 64, 28); g.addColorStop(0, '#ffd27a'); g.addColorStop(0.5, '#e0662a'); g.addColorStop(1, 'rgba(120,30,10,0)'); c.fillStyle = g; c.beginPath(); c.arc(64, 64, 28, 0, 7); c.fill(); c.fillStyle = '#4a4c51'; c.fillRect(96, 12, 18, 18); c.fillStyle = '#1b1c1f'; c.beginPath(); c.arc(105, 21, 6, 0, 7); c.fill(); }
  function refinery(c) { metalBox(c, 6, 6, 116, 116, '#8f9cab', '#4a5562'); c.fillStyle = '#2b3138'; rrect(c, 18, 18, 52, 92, 8); c.fill(); for (var k = 0; k < 3; k++) { c.fillStyle = '#6c7a89'; c.beginPath(); c.arc(44, 36 + k * 28, 11, 0, 7); c.fill(); c.fillStyle = '#d9b13a'; c.beginPath(); c.arc(44, 36 + k * 28, 4, 0, 7); c.fill(); } c.strokeStyle = '#b9c3cf'; c.lineWidth = 6; c.beginPath(); c.moveTo(78, 24); c.lineTo(104, 24); c.lineTo(104, 104); c.lineTo(78, 104); c.stroke(); c.fillStyle = '#3a414a'; c.fillRect(80, 52, 26, 24); bolts(c, 6, 6, 116, 116); }
  function siSmelter(c) { metalBox(c, 6, 6, 116, 116, '#59607a', '#2a2e3d'); c.fillStyle = '#14161c'; c.beginPath(); c.arc(64, 64, 38, 0, 7); c.fill(); var g = c.createRadialGradient(64, 64, 2, 64, 64, 30); g.addColorStop(0, '#d6e4ff'); g.addColorStop(0.4, '#7c8cff'); g.addColorStop(1, 'rgba(40,40,90,0)'); c.fillStyle = g; c.beginPath(); c.arc(64, 64, 30, 0, 7); c.fill(); c.strokeStyle = '#8a92ad'; c.lineWidth = 4; c.beginPath(); c.arc(64, 64, 44, 0, 7); c.stroke(); bolts(c, 6, 6, 116, 116); }
  function pump(c) { metalBox(c, 6, 6, 116, 116, '#7f8b95', '#3f4850'); var g = c.createRadialGradient(56, 56, 4, 64, 64, 36); g.addColorStop(0, '#e9efff'); g.addColorStop(0.5, '#a9b7e8'); g.addColorStop(1, '#4a5579'); c.fillStyle = '#1e2126'; c.beginPath(); c.arc(64, 64, 38, 0, 7); c.fill(); c.fillStyle = g; c.beginPath(); c.arc(64, 64, 32, 0, 7); c.fill(); c.strokeStyle = '#2b2f35'; c.lineWidth = 4; for (var k = 0; k < 3; k++) { c.beginPath(); c.arc(64, 64, 14 + k * 8, 0, 7); c.stroke(); } c.fillStyle = '#c7ccd6'; c.fillRect(100, 52, 20, 24); bolts(c, 6, 6, 116, 116); }
  function powerNode(c) { c.fillStyle = 'rgba(0,0,0,0.25)'; c.beginPath(); c.arc(70, 70, 34, 0, 7); c.fill(); c.fillStyle = '#3b3e44'; c.fillRect(24, 58, 80, 12); c.fillRect(58, 24, 12, 80); c.fillStyle = '#e0b62b'; [[30, 64], [98, 64], [64, 30], [64, 98]].forEach(function (p) { c.beginPath(); c.arc(p[0], p[1], 8, 0, 7); c.fill(); }); var g = c.createRadialGradient(60, 60, 2, 64, 64, 18); g.addColorStop(0, '#b0b6c0'); g.addColorStop(1, '#4a4e56'); c.fillStyle = g; c.beginPath(); c.arc(64, 64, 17, 0, 7); c.fill(); }
  function dam(c, end) { c.fillStyle = '#2b2a28'; c.fillRect(0, 6, 128, 116); var g = c.createLinearGradient(0, 10, 0, 118); g.addColorStop(0, '#c9c2b4'); g.addColorStop(1, '#8a8377'); c.fillStyle = g; c.fillRect(0, 10, 128, 108); c.fillStyle = 'rgba(0,0,0,0.25)'; for (var k = 0; k < 4; k++) c.fillRect(k * 32, 10, 2, 108); if (end) { c.fillStyle = '#6d675e'; c.fillRect(0, 10, 128, 20); c.fillRect(0, 98, 128, 20); c.fillStyle = '#e0b62b'; c.fillRect(48, 52, 32, 24); } else { c.fillStyle = '#1d2a33'; c.fillRect(24, 34, 80, 60); c.fillStyle = 'rgba(90,150,200,0.5)'; for (k = 0; k < 4; k++) c.fillRect(28, 40 + k * 14, 72, 5); } c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(0, 10, 128, 4); }
  function turbine(c) { c.fillStyle = '#d9dde3'; for (var i = 0; i < 5; i++) { c.save(); c.translate(64, 64); c.rotate(i * Math.PI * 2 / 5); c.beginPath(); c.moveTo(0, -6); c.quadraticCurveTo(36, -24, 50, 0); c.quadraticCurveTo(30, 4, 0, 6); c.fill(); c.restore(); } c.fillStyle = '#5a5e66'; c.beginPath(); c.arc(64, 64, 12, 0, 7); c.fill(); }
  function vein(c) { var R = rng(733); for (var i = 0; i < 16; i++) { var x = 14 + R() * 100, y = 14 + R() * 100, r = 4 + R() * 9; c.fillStyle = 'rgba(0,0,0,0.35)'; c.beginPath(); c.ellipse(x + 2, y + 2, r, r * 0.7, R() * 3, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,' + (0.55 + R() * 0.4) + ')'; c.beginPath(); c.ellipse(x, y, r, r * 0.7, R() * 3, 0, 7); c.fill(); } }

  // faro de zona (2 x 2): losa octogonal, cuatro patas y una columna con luces del color de la facción
  function beaconBase(c, col) {
    var R = rng(4401), o = [];
    for (var k = 0; k < 8; k++) { var a = (k + 0.5) / 8 * Math.PI * 2; o.push([64 + Math.cos(a) * 60, 64 + Math.sin(a) * 60]); }
    c.fillStyle = 'rgba(0,0,0,0.35)'; c.beginPath(); o.forEach(function (p, i) { if (i) c.lineTo(p[0] + 3, p[1] + 4); else c.moveTo(p[0] + 3, p[1] + 4); }); c.fill();
    var g = c.createLinearGradient(0, 4, 0, 124); g.addColorStop(0, '#c2bdb2'); g.addColorStop(1, '#8b867c'); c.fillStyle = g; c.beginPath(); o.forEach(function (p, i) { if (i) c.lineTo(p[0], p[1]); else c.moveTo(p[0], p[1]); }); c.fill();
    for (k = 0; k < 60; k++) { c.fillStyle = 'rgba(' + (R() < 0.5 ? '0,0,0' : '255,255,255') + ',' + (0.05 + R() * 0.08) + ')'; c.fillRect(10 + R() * 108, 10 + R() * 108, 1 + R() * 3, 1 + R() * 2); }
    c.strokeStyle = 'rgba(0,0,0,0.25)'; c.lineWidth = 2; c.beginPath(); c.arc(64, 64, 44, 0, 7); c.stroke();
    // patas en diagonal con franjas de aviso en la punta
    for (k = 0; k < 4; k++) { c.save(); c.translate(64, 64); c.rotate(k * Math.PI / 2 + Math.PI / 4);
      c.fillStyle = '#2a2c30'; c.fillRect(14, -8, 40, 16); var gg = c.createLinearGradient(0, -8, 0, 8); gg.addColorStop(0, '#9aa0aa'); gg.addColorStop(1, '#4e535b'); c.fillStyle = gg; c.fillRect(16, -6, 36, 12);
      c.fillStyle = '#e0b62b'; c.fillRect(42, -6, 4, 12); c.fillStyle = '#1d1d1f'; c.fillRect(46, -6, 4, 12);
      c.fillStyle = '#1b1c1f'; c.beginPath(); c.arc(54, 0, 7, 0, 7); c.fill(); c.fillStyle = col; c.beginPath(); c.arc(54, 0, 4, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,0.7)'; c.beginPath(); c.arc(53, -1, 1.4, 0, 7); c.fill();
      c.restore(); }
    // columna
    c.fillStyle = '#1b1c1f'; c.beginPath(); c.arc(64, 64, 24, 0, 7); c.fill();
    var gc = c.createRadialGradient(56, 56, 3, 64, 64, 22); gc.addColorStop(0, '#dfe3e8'); gc.addColorStop(0.6, '#8b919a'); gc.addColorStop(1, '#4a4f57'); c.fillStyle = gc; c.beginPath(); c.arc(64, 64, 21, 0, 7); c.fill();
    c.strokeStyle = col; c.lineWidth = 3; c.beginPath(); c.arc(64, 64, 16, 0, 7); c.stroke();
  }
  // cabeza giratoria del faro: tres brazos con emisores y una lente al centro
  function beaconHead(c, col) {
    for (var k = 0; k < 3; k++) { c.save(); c.translate(64, 64); c.rotate(k * Math.PI * 2 / 3);
      c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(6, -4, 46, 10);
      c.fillStyle = '#2a2c30'; c.fillRect(4, -6, 44, 12); c.fillStyle = '#7d838c'; c.fillRect(6, -4, 40, 4);
      c.fillStyle = '#1b1c1f'; c.beginPath(); c.ellipse(52, 0, 9, 13, 0, 0, 7); c.fill();
      var g = c.createRadialGradient(50, -3, 1, 52, 0, 10); g.addColorStop(0, '#ffffff'); g.addColorStop(0.45, col); g.addColorStop(1, 'rgba(0,0,0,0.6)'); c.fillStyle = g; c.beginPath(); c.ellipse(52, 0, 6, 10, 0, 0, 7); c.fill();
      c.restore(); }
    c.fillStyle = '#1b1c1f'; c.beginPath(); c.arc(64, 64, 14, 0, 7); c.fill();
    var g2 = c.createRadialGradient(60, 60, 1, 64, 64, 12); g2.addColorStop(0, '#ffffff'); g2.addColorStop(0.4, col); g2.addColorStop(1, '#203020'); c.fillStyle = g2; c.beginPath(); c.arc(64, 64, 11, 0, 7); c.fill();
  }
  // lanzadera: losa de concreto con franjas de peligro y un aro donde se para el cohete (vista desde arriba)
  function launchPad(c, color) {
    c.fillStyle = '#2a2b2e'; c.fillRect(4, 4, 120, 120);
    var g = c.createLinearGradient(0, 8, 0, 120); g.addColorStop(0, '#9a9ca0'); g.addColorStop(1, '#6d6f74'); c.fillStyle = g; c.fillRect(8, 8, 112, 112);
    c.save(); c.beginPath(); c.rect(8, 8, 112, 112); c.rect(22, 22, 84, 84); c.clip('evenodd');
    for (var k = -8; k < 16; k++) { c.fillStyle = k % 2 ? '#e0b62b' : '#1d1d1f'; c.beginPath(); c.moveTo(k * 12, 0); c.lineTo(k * 12 + 12, 0); c.lineTo(k * 12 - 116, 128); c.lineTo(k * 12 - 128, 128); c.fill(); }
    c.restore();
    c.strokeStyle = '#3a3b3f'; c.lineWidth = 6; c.beginPath(); c.arc(64, 64, 30, 0, 7); c.stroke();
    c.strokeStyle = color || '#8dff9e'; c.lineWidth = 2; c.beginPath(); c.arc(64, 64, 36, 0, 7); c.stroke();
    c.fillStyle = 'rgba(0,0,0,0.25)'; c.beginPath(); c.arc(64, 64, 26, 0, 7); c.fill();
    for (var i = 0; i < 4; i++) { var a = i * Math.PI / 2 + Math.PI / 4; c.fillStyle = '#4a4c51'; c.fillRect(64 + Math.cos(a) * 44 - 5, 64 + Math.sin(a) * 44 - 5, 10, 10); }
  }
  // cohete visto desde arriba: punta, cuerpo blanco y 4 aletas
  function rocketTop(c, color) {
    c.fillStyle = '#5c6470';
    for (var i = 0; i < 4; i++) { c.save(); c.translate(64, 64); c.rotate(i * Math.PI / 2 + Math.PI / 4); c.beginPath(); c.moveTo(-7, 20); c.lineTo(7, 20); c.lineTo(4, 52); c.lineTo(-4, 52); c.fill(); c.restore(); }
    var g = c.createRadialGradient(54, 54, 4, 64, 64, 30); g.addColorStop(0, '#ffffff'); g.addColorStop(0.6, '#d9dee5'); g.addColorStop(1, '#8a929c');
    c.fillStyle = g; c.beginPath(); c.arc(64, 64, 28, 0, 7); c.fill();
    c.strokeStyle = color || '#8dff9e'; c.lineWidth = 5; c.beginPath(); c.arc(64, 64, 20, 0, 7); c.stroke();
    var n = c.createRadialGradient(60, 60, 1, 64, 64, 12); n.addColorStop(0, '#f4f6f8'); n.addColorStop(1, '#9aa2ad'); c.fillStyle = n; c.beginPath(); c.arc(64, 64, 11, 0, 7); c.fill();
  }
  // ---- base marina: submarino de construcción, núcleo portátil, pilar y piso de titanio (vista desde arriba) ----
  // el casco del submarino se dibuja en grises claros y se tiñe al dibujarlo (amarillo, azul marino o metal); la proa mira a la derecha
  function subShape(c) { c.beginPath(); c.moveTo(34, 128); c.bezierCurveTo(34, 104, 60, 92, 92, 90); c.lineTo(196, 90); c.bezierCurveTo(226, 90, 238, 110, 238, 128); c.bezierCurveTo(238, 146, 226, 166, 196, 166); c.lineTo(92, 166); c.bezierCurveTo(60, 164, 34, 152, 34, 128); c.closePath(); }
  function subHull(c) {
    c.fillStyle = '#18191b'; c.save(); c.translate(0, 0); c.lineWidth = 8; subShape(c); c.strokeStyle = '#18191b'; c.stroke(); c.restore();
    var g = c.createLinearGradient(0, 90, 0, 166); g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, '#e8e8e8'); g.addColorStop(1, '#8e8e8e'); c.fillStyle = g; subShape(c); c.fill();
    c.save(); subShape(c); c.clip(); c.strokeStyle = 'rgba(0,0,0,0.16)'; c.lineWidth = 2; [92, 128, 160].forEach(function (x) { c.beginPath(); c.moveTo(x, 88); c.lineTo(x, 168); c.stroke(); }); c.beginPath(); c.moveTo(40, 128); c.lineTo(232, 128); c.stroke();
    c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(70, 96, 130, 5); c.restore();
    // torreta (vela) al centro
    c.fillStyle = '#18191b'; rrect(c, 104, 106, 58, 44, 20); c.fill(); var g2 = c.createLinearGradient(0, 108, 0, 148); g2.addColorStop(0, '#ffffff'); g2.addColorStop(1, '#a9a9a9'); c.fillStyle = g2; rrect(c, 108, 110, 50, 36, 17); c.fill();
  }
  // lo que no se tiñe: ventana de vidrio en la proa, escotilla, periscopio, focos, brazo robot y propulsores
  function subDetail(c) {
    c.fillStyle = '#18191b'; c.beginPath(); c.ellipse(214, 128, 20, 26, 0, 0, 7); c.fill();
    var g = c.createRadialGradient(208, 118, 2, 214, 128, 22); g.addColorStop(0, '#e8fbff'); g.addColorStop(0.45, '#5cc8e8'); g.addColorStop(1, '#0d3c55'); c.fillStyle = g; c.beginPath(); c.ellipse(214, 128, 15, 21, 0, 0, 7); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.75)'; c.beginPath(); c.ellipse(209, 118, 4, 7, -0.4, 0, 7); c.fill();
    [[202, 98], [202, 158]].forEach(function (p) { c.fillStyle = '#18191b'; c.beginPath(); c.arc(p[0], p[1], 7, 0, 7); c.fill(); c.fillStyle = '#fff6c8'; c.beginPath(); c.arc(p[0], p[1], 4.5, 0, 7); c.fill(); });
    c.fillStyle = '#2b2e33'; c.beginPath(); c.arc(124, 128, 9, 0, 7); c.fill(); c.fillStyle = '#5b6068'; c.beginPath(); c.arc(124, 128, 6, 0, 7); c.fill(); c.strokeStyle = '#18191b'; c.lineWidth = 2; c.beginPath(); c.moveTo(118, 128); c.lineTo(130, 128); c.stroke();
    c.fillStyle = '#18191b'; c.fillRect(142, 124, 14, 8); c.fillStyle = '#4fd0ff'; c.fillRect(152, 125, 3, 6);
    // brazo robot plegado al costado de la proa
    c.strokeStyle = '#18191b'; c.lineWidth = 9; c.lineCap = 'round'; c.beginPath(); c.moveTo(176, 166); c.lineTo(206, 178); c.lineTo(234, 170); c.stroke();
    c.strokeStyle = '#6a7078'; c.lineWidth = 5; c.beginPath(); c.moveTo(176, 166); c.lineTo(206, 178); c.lineTo(234, 170); c.stroke(); c.lineCap = 'butt';
    [[176, 166], [206, 178]].forEach(function (p) { c.fillStyle = '#18191b'; c.beginPath(); c.arc(p[0], p[1], 6, 0, 7); c.fill(); c.fillStyle = '#e0b62b'; c.beginPath(); c.arc(p[0], p[1], 3.5, 0, 7); c.fill(); });
    c.fillStyle = '#18191b'; c.fillRect(232, 162, 8, 4); c.fillRect(232, 174, 8, 4);
    // propulsores laterales y rejillas
    [[78, 92], [78, 164]].forEach(function (p) { c.fillStyle = '#18191b'; c.beginPath(); c.arc(p[0], p[1], 7, 0, 7); c.fill(); c.fillStyle = '#3a3e44'; c.beginPath(); c.arc(p[0], p[1], 4.5, 0, 7); c.fill(); });
    c.fillStyle = 'rgba(0,0,0,0.45)'; for (var i = 0; i < 4; i++) { c.fillRect(170 + i * 6, 100, 3, 10); c.fillRect(170 + i * 6, 146, 3, 10); }
  }
  // franjas, aletas y la tobera de la hélice (se tiñen con el material del nivel: cobre, hierro, planchas de metal)
  function subTrim(c) {
    c.save(); subShape(c); c.clip(); [[184, 10], [96, 8], [58, 6]].forEach(function (b) { c.fillStyle = '#d9d9d9'; c.fillRect(b[0], 86, b[1], 84); c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(b[0] + b[1] - 2, 86, 2, 84); c.fillStyle = 'rgba(255,255,255,0.5)'; c.fillRect(b[0], 86, 2, 84); c.fillStyle = 'rgba(0,0,0,0.45)'; for (var y = 96; y < 166; y += 12) c.fillRect(b[0] + b[1] / 2 - 1, y, 2, 2); }); c.restore();
    // aletas de cola (horizontales) y su borde
    [[1], [-1]].forEach(function (s) { var sg = s[0]; c.fillStyle = '#18191b'; c.beginPath(); c.moveTo(62, 128 + sg * 30); c.lineTo(30, 128 + sg * 62); c.lineTo(16, 128 + sg * 62); c.lineTo(30, 128 + sg * 24); c.closePath(); c.fill(); c.fillStyle = '#cfcfcf'; c.beginPath(); c.moveTo(58, 128 + sg * 30); c.lineTo(30, 128 + sg * 57); c.lineTo(21, 128 + sg * 57); c.lineTo(33, 128 + sg * 26); c.closePath(); c.fill(); });
    // tobera (anillo de la hélice) vista desde arriba
    c.fillStyle = '#18191b'; c.fillRect(4, 104, 34, 48); c.fillStyle = '#c7c7c7'; c.fillRect(7, 107, 28, 42); c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(7, 140, 28, 9); c.fillStyle = 'rgba(255,255,255,0.45)'; c.fillRect(7, 107, 28, 4); c.fillStyle = '#18191b'; c.fillRect(13, 113, 16, 30);
  }
  // hélice (barras que giran: se dibuja estirada según el giro)
  function subProp(c) { c.fillStyle = '#c9ced6'; c.fillRect(58, 8, 12, 112); c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(64, 8, 6, 112); c.fillStyle = '#18191b'; c.beginPath(); c.arc(64, 64, 12, 0, 7); c.fill(); c.fillStyle = '#7a8088'; c.beginPath(); c.arc(64, 64, 7, 0, 7); c.fill(); }
  // núcleo portátil (3 x 3): caja de metal con 4 argollas para el gancho, escotilla de carga y luces del color de la facción
  function pcBody(c, col) {
    col = col || '#8dff9e'; var R = rng(5150);
    c.fillStyle = '#16171a'; rrect(c, 6, 6, 244, 244, 26); c.fill();
    var g = c.createLinearGradient(0, 10, 0, 246); g.addColorStop(0, '#9aa3ad'); g.addColorStop(1, '#5a636d'); c.fillStyle = g; rrect(c, 12, 12, 232, 232, 22); c.fill();
    for (var k = 0; k < 500; k++) { c.fillStyle = 'rgba(' + (R() < 0.5 ? '15,20,30' : '240,245,250') + ',' + (0.04 + R() * 0.06) + ')'; c.fillRect(14 + R() * 228, 14 + R() * 228, 4 + R() * 14, 1); }
    c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(12, 84, 232, 2); c.fillRect(12, 170, 232, 2); c.fillRect(84, 12, 2, 232); c.fillRect(170, 12, 2, 232);
    // escotilla central con rejilla
    c.fillStyle = '#16171a'; rrect(c, 70, 70, 116, 116, 14); c.fill(); c.fillStyle = '#3c434b'; rrect(c, 76, 76, 104, 104, 10); c.fill();
    c.fillStyle = '#22262b'; for (var i = 0; i < 7; i++) c.fillRect(86, 86 + i * 13, 84, 6);
    c.fillStyle = col; c.globalAlpha = 0.9; c.fillRect(76, 76, 104, 4); c.fillRect(76, 176, 104, 4); c.globalAlpha = 1;
    // argollas en las esquinas
    [[34, 34], [222, 34], [34, 222], [222, 222]].forEach(function (p) { c.fillStyle = '#16171a'; c.beginPath(); c.arc(p[0], p[1], 15, 0, 7); c.fill(); c.strokeStyle = '#c9ced6'; c.lineWidth = 5; c.beginPath(); c.arc(p[0], p[1], 9, 0, 7); c.stroke(); c.fillStyle = '#e0b62b'; c.fillRect(p[0] - 3, p[1] - 3, 6, 6); });
    // franjas de aviso en los bordes y luces
    [[100, 16], [100, 230]].forEach(function (p) { for (var q = 0; q < 6; q++) { c.fillStyle = q % 2 ? '#e0b62b' : '#1d1d1f'; c.fillRect(p[0] + q * 9, p[1], 9, 10); } });
    [[16, 120], [230, 120]].forEach(function (p) { for (var q = 0; q < 2; q++) { c.fillStyle = col; c.fillRect(p[0], p[1] + q * 10, 10, 6); } });
    c.fillStyle = 'rgba(255,255,255,0.22)'; c.fillRect(24, 16, 208, 4);
  }
  // flotador naranja (cilindro inflable visto desde arriba, apunta a lo largo)
  // flotador naranja: cilindro inflable visto desde arriba, a lo largo (en 256 para que se vea nítido)
  function pcFloat(c) { c.fillStyle = 'rgba(0,0,0,0.28)'; rrect(c, 16, 96, 236, 80, 40); c.fill(); c.fillStyle = '#16171a'; rrect(c, 6, 84, 244, 88, 44); c.fill();
    var g = c.createLinearGradient(0, 88, 0, 168); g.addColorStop(0, '#ffc27a'); g.addColorStop(0.35, '#f58a24'); g.addColorStop(1, '#a3440a'); c.fillStyle = g; rrect(c, 11, 89, 234, 78, 39); c.fill();
    c.fillStyle = '#f2f2ee'; [70, 176].forEach(function (x) { c.fillRect(x, 89, 12, 78); c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(x + 10, 89, 2, 78); c.fillStyle = '#f2f2ee'; });
    c.fillStyle = 'rgba(255,255,255,0.5)'; rrect(c, 34, 97, 188, 9, 4); c.fill(); c.fillStyle = 'rgba(0,0,0,0.18)'; rrect(c, 34, 150, 188, 8, 4); c.fill();
    c.fillStyle = '#16171a'; c.beginPath(); c.arc(128, 128, 8, 0, 7); c.fill(); c.fillStyle = '#c9ced6'; c.beginPath(); c.arc(128, 128, 5, 0, 7); c.fill(); }
  // pilar de titanio visto desde arriba: tapa redonda con pernos
  function tiPillar(c) { c.fillStyle = 'rgba(0,0,0,0.35)'; c.beginPath(); c.arc(70, 72, 50, 0, 7); c.fill(); c.fillStyle = '#16171a'; c.beginPath(); c.arc(64, 64, 52, 0, 7); c.fill();
    var g = c.createRadialGradient(50, 48, 4, 64, 64, 50); g.addColorStop(0, '#f2f6fa'); g.addColorStop(0.5, '#b9c5d0'); g.addColorStop(1, '#6f7d8a'); c.fillStyle = g; c.beginPath(); c.arc(64, 64, 47, 0, 7); c.fill();
    c.strokeStyle = 'rgba(30,40,55,0.45)'; c.lineWidth = 3; c.beginPath(); c.arc(64, 64, 32, 0, 7); c.stroke();
    for (var k = 0; k < 8; k++) { var a = k / 8 * Math.PI * 2; c.fillStyle = '#3b4652'; c.beginPath(); c.arc(64 + Math.cos(a) * 39, 64 + Math.sin(a) * 39, 3.5, 0, 7); c.fill(); }
    c.fillStyle = '#56636f'; c.beginPath(); c.arc(64, 64, 14, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,0.55)'; c.fillRect(42, 36, 18, 4); }
  // estructura del pilar (2 x 2, en 256): cuatro postes de acero en las esquinas, vigas en los 4 lados y cruces en X; el centro queda abierto
  function tiColumn(c) {
    function beam(x0, y0, x1, y1, w) { c.save(); c.translate(x0, y0); c.rotate(Math.atan2(y1 - y0, x1 - x0)); var L = Math.hypot(x1 - x0, y1 - y0);
      c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(4, -w / 2 + 6, L, w); c.fillStyle = '#16171a'; c.fillRect(0, -w / 2 - 2, L, w + 4);
      var g = c.createLinearGradient(0, -w / 2, 0, w / 2); g.addColorStop(0, '#c9d2dc'); g.addColorStop(0.5, '#8794a2'); g.addColorStop(1, '#55606c'); c.fillStyle = g; c.fillRect(0, -w / 2, L, w);
      c.fillStyle = 'rgba(20,28,38,0.55)'; c.fillRect(0, -1.5, L, 3); c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(0, -w / 2, L, 2);
      c.fillStyle = '#2b3239'; for (var t = 22; t < L - 14; t += 26) { c.beginPath(); c.arc(t, -w / 4, 2.2, 0, 7); c.fill(); c.beginPath(); c.arc(t, w / 4, 2.2, 0, 7); c.fill(); } c.restore(); }
    var A = 28, B = 228;
    beam(A, A, B, B, 16); beam(B, A, A, B, 16);
    beam(A, A, B, A, 22); beam(A, B, B, B, 22); beam(A, A, A, B, 22); beam(B, A, B, B, 22);
    [[A, A], [B, A], [A, B], [B, B]].forEach(function (p) { c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(p[0] - 20, p[1] - 14, 40, 40); c.fillStyle = '#16171a'; c.fillRect(p[0] - 24, p[1] - 24, 48, 48);
      var g = c.createLinearGradient(p[0] - 20, p[1] - 20, p[0] + 20, p[1] + 20); g.addColorStop(0, '#dfe6ee'); g.addColorStop(0.5, '#9aa6b3'); g.addColorStop(1, '#5c6874'); c.fillStyle = g; c.fillRect(p[0] - 20, p[1] - 20, 40, 40);
      c.strokeStyle = 'rgba(25,32,42,0.6)'; c.lineWidth = 3; c.strokeRect(p[0] - 12, p[1] - 12, 24, 24); c.fillStyle = '#2b3239'; [[-14, -14], [14, -14], [-14, 14], [14, 14]].forEach(function (q) { c.beginPath(); c.arc(p[0] + q[0], p[1] + q[1], 2.6, 0, 7); c.fill(); }); });
  }
  // piso de titanio: chapa estriada gris azulada con juntas
  function tiDeck(c) { var R = rng(6211); c.fillStyle = '#6b7783'; c.fillRect(0, 0, 128, 128); var g = c.createLinearGradient(0, 0, 128, 128); g.addColorStop(0, '#b4c0cb'); g.addColorStop(1, '#8794a1'); c.fillStyle = g; c.fillRect(2, 2, 124, 124);
    for (var j = 0; j < 8; j++) for (var i = 0; i < 8; i++) { var x = 8 + i * 15 + (j % 2) * 7, y = 8 + j * 15; c.save(); c.translate(x, y); c.rotate((i + j) % 2 ? 0.7 : -0.7); c.fillStyle = 'rgba(40,52,66,0.35)'; c.fillRect(-5, -1.5, 10, 3); c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(-5, -1.5, 10, 1); c.restore(); }
    for (var k = 0; k < 200; k++) { c.fillStyle = 'rgba(' + (R() < 0.5 ? '20,30,40' : '255,255,255') + ',' + (0.04 + R() * 0.05) + ')'; c.fillRect(R() * 128, R() * 128, 2 + R() * 6, 1); }
    c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(0, 0, 128, 2); c.fillRect(0, 0, 2, 128); c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(0, 126, 128, 2); c.fillRect(126, 0, 2, 128);
    [[10, 10], [118, 10], [10, 118], [118, 118]].forEach(function (p) { c.fillStyle = '#3b4652'; c.beginPath(); c.arc(p[0], p[1], 3, 0, 7); c.fill(); }); }
  // ---- V0.7.15: recolector de arena y generador eólico (vista desde arriba, de bloques) ----
  var MAT_COL = { plancha: ['#4a5058', '#9aa3ae', '#d6dde5'], cobre: ['#6a2e14', '#b65428', '#e39a62'], hierro: ['#3e3b38', '#77726c', '#a8a29a'], titanio: ['#22262e', '#76808e', '#e8eef6'] };
  function matGrad(c, x0, y0, x1, y1, m) { var g = c.createLinearGradient(x0, y0, x1, y1), k = MAT_COL[m]; g.addColorStop(0, k[2]); g.addColorStop(0.5, k[1]); g.addColorStop(1, k[0]); return g; }
  function slabCem(c, x, y, w, h, seed) { var R = rng(seed || 7001); c.fillStyle = '#5d5a55'; c.fillRect(x, y, w, h); var g = c.createLinearGradient(x, y, x + w, y + h); g.addColorStop(0, '#d2cfc7'); g.addColorStop(1, '#aeaba3'); c.fillStyle = g; c.fillRect(x + 3, y + 3, w - 6, h - 6);
    for (var k = 0; k < (w * h) / 60; k++) { c.fillStyle = 'rgba(' + (R() < 0.5 ? '0,0,0' : '255,255,255') + ',' + (0.04 + R() * 0.06) + ')'; c.fillRect(x + 4 + R() * (w - 8), y + 4 + R() * (h - 8), 1 + R() * 3, 1 + R() * 2); }
    c.fillStyle = 'rgba(0,0,0,0.18)'; c.fillRect(x + w / 2 - 1, y + 3, 2, h - 6); c.fillRect(x + 3, y + h / 2 - 1, w - 6, 2); }
  // recolector de arena (256 = 2 x 2): losa de cemento, marco de hierro con esquinas de cobre, criba redonda a la izquierda (se dibuja aparte, gira), tolva con arena a la derecha
  function sandCollector(c) {
    slabCem(c, 0, 0, 256, 256, 7011);
    // marco de hierro
    c.fillStyle = '#1b1c1f'; c.fillRect(10, 10, 236, 236); c.fillStyle = matGrad(c, 10, 10, 246, 246, 'hierro'); c.fillRect(14, 14, 228, 228);
    c.fillStyle = '#4b4843'; c.fillRect(26, 26, 204, 204);
    // canaleta de chapa entre la criba y la tolva
    c.fillStyle = '#2a2c30'; c.fillRect(112, 92, 56, 72); var gc = c.createLinearGradient(112, 0, 168, 0); gc.addColorStop(0, '#8c939c'); gc.addColorStop(1, '#5a616a'); c.fillStyle = gc; c.fillRect(116, 98, 48, 60);
    c.fillStyle = 'rgba(0,0,0,0.25)'; for (var s = 0; s < 5; s++) c.fillRect(118, 102 + s * 11, 44, 2);
    // cama de la criba: anillo oscuro donde gira
    c.fillStyle = '#16171a'; c.beginPath(); c.arc(78, 128, 56, 0, 7); c.fill(); c.fillStyle = '#3a3d42'; c.beginPath(); c.arc(78, 128, 50, 0, 7); c.fill();
    // tolva: caja abierta con borde de hierro y fondo oscuro (la arena se dibuja aparte)
    c.fillStyle = '#16171a'; c.fillRect(158, 52, 76, 152); c.fillStyle = matGrad(c, 158, 52, 234, 204, 'hierro'); c.fillRect(162, 56, 68, 144); c.fillStyle = '#2b2722'; c.fillRect(170, 64, 52, 128);
    // esquinas de cobre con pernos
    [[14, 14], [218, 14], [14, 218], [218, 218]].forEach(function (p) { c.fillStyle = '#1b1c1f'; c.fillRect(p[0] - 2, p[1] - 2, 28, 28); c.fillStyle = matGrad(c, p[0], p[1], p[0] + 24, p[1] + 24, 'cobre'); c.fillRect(p[0], p[1], 24, 24); c.fillStyle = '#2a1a10'; c.beginPath(); c.arc(p[0] + 12, p[1] + 12, 3.5, 0, 7); c.fill(); });
    // caja del motor (estaño con contactos dorados) abajo a la izquierda
    c.fillStyle = '#16171a'; c.fillRect(30, 196, 60, 34); c.fillStyle = '#b8bcc2'; c.fillRect(33, 199, 54, 28); c.fillStyle = '#c8961c'; for (var k = 0; k < 4; k++) c.fillRect(38 + k * 12, 206, 6, 6); c.fillStyle = '#2a2c30'; c.fillRect(36, 216, 48, 4);
    // franjas de aviso en el borde de la tolva
    c.save(); c.beginPath(); c.rect(162, 196, 68, 4); c.clip(); for (var x = 150; x < 240; x += 12) { c.fillStyle = '#e0b62b'; c.beginPath(); c.moveTo(x, 196); c.lineTo(x + 6, 196); c.lineTo(x + 10, 200); c.lineTo(x + 4, 200); c.fill(); } c.restore();
  }
  // la criba: disco de malla con rayos de hierro y aro de cobre (128)
  function sandSieve(c) {
    c.fillStyle = '#1b1c1f'; c.beginPath(); c.arc(64, 64, 60, 0, 7); c.fill(); c.fillStyle = matGrad(c, 4, 4, 124, 124, 'cobre'); c.beginPath(); c.arc(64, 64, 57, 0, 7); c.fill();
    c.fillStyle = '#3b3a37'; c.beginPath(); c.arc(64, 64, 48, 0, 7); c.fill();
    c.strokeStyle = 'rgba(190,195,200,0.55)'; c.lineWidth = 1.2; for (var i = -48; i <= 48; i += 6) { c.beginPath(); c.moveTo(64 + i, 16); c.lineTo(64 + i, 112); c.stroke(); c.beginPath(); c.moveTo(16, 64 + i); c.lineTo(112, 64 + i); c.stroke(); }
    c.save(); c.beginPath(); c.arc(64, 64, 48, 0, 7); c.clip(); c.fillStyle = 'rgba(217,196,138,0.55)'; [[40, 50, 14], [80, 78, 18], [70, 40, 9], [44, 86, 11]].forEach(function (p) { c.beginPath(); c.arc(p[0], p[1], p[2], 0, 7); c.fill(); }); c.restore();
    c.fillStyle = '#1b1c1f'; for (var k = 0; k < 4; k++) { c.save(); c.translate(64, 64); c.rotate(k * Math.PI / 2); c.fillRect(-5, -50, 10, 100); c.restore(); }
    c.fillStyle = matGrad(c, 0, 0, 128, 128, 'hierro'); for (k = 0; k < 4; k++) { c.save(); c.translate(64, 64); c.rotate(k * Math.PI / 2); c.fillRect(-3, -48, 6, 96); c.restore(); }
    c.fillStyle = '#1b1c1f'; c.beginPath(); c.arc(64, 64, 13, 0, 7); c.fill(); c.fillStyle = matGrad(c, 52, 52, 76, 76, 'cobre'); c.beginPath(); c.arc(64, 64, 10, 0, 7); c.fill();
  }
  // montón de arena (128)
  function sandPile(c) { var R = rng(7031); var g = c.createRadialGradient(54, 50, 6, 64, 64, 62); g.addColorStop(0, '#f1dfa6'); g.addColorStop(0.6, '#d9c48a'); g.addColorStop(1, 'rgba(176,150,96,0)'); c.fillStyle = g; c.beginPath(); c.arc(64, 64, 62, 0, 7); c.fill();
    for (var k = 0; k < 260; k++) { var a = R() * 6.283, r = R() * 52; c.fillStyle = R() < 0.5 ? 'rgba(150,122,70,0.35)' : 'rgba(255,245,210,0.4)'; c.fillRect(64 + Math.cos(a) * r, 64 + Math.sin(a) * r, 1.5, 1.5); } }
  // generador eólico: losa (256 = 2 x 2) de cemento con anillo del material del nivel; la torre al centro
  function windBase(c, lv) {
    var m = lv === 3 ? 'titanio' : lv === 2 ? 'hierro' : 'cobre';
    slabCem(c, 8, 8, 240, 240, 7041 + lv);
    // escalón de cemento
    c.fillStyle = 'rgba(0,0,0,0.2)'; c.fillRect(30, 30, 196, 196); c.fillStyle = '#c4c1b9'; c.fillRect(34, 34, 188, 188); c.fillStyle = 'rgba(0,0,0,0.15)'; c.fillRect(34, 126, 188, 2); c.fillRect(126, 34, 2, 188);
    // nivel 2 y 3: placas o vigas en las 4 esquinas
    if (lv >= 2) [[34, 34], [182, 34], [34, 182], [182, 182]].forEach(function (p) { c.fillStyle = '#1b1c1f'; c.fillRect(p[0] - 2, p[1] - 2, 44, 44); c.fillStyle = matGrad(c, p[0], p[1], p[0] + 40, p[1] + 40, m); c.fillRect(p[0], p[1], 40, 40); c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = 2; c.strokeRect(p[0] + 8, p[1] + 8, 24, 24); if (lv === 2) { c.beginPath(); c.moveTo(p[0] + 4, p[1] + 4); c.lineTo(p[0] + 36, p[1] + 36); c.moveTo(p[0] + 36, p[1] + 4); c.lineTo(p[0] + 4, p[1] + 36); c.stroke(); } });
    // anillo de anclaje con pernos
    c.fillStyle = '#1b1c1f'; c.beginPath(); c.arc(128, 128, 64, 0, 7); c.fill(); c.fillStyle = matGrad(c, 64, 64, 192, 192, lv === 1 ? 'cobre' : m); c.beginPath(); c.arc(128, 128, 60, 0, 7); c.fill();
    c.fillStyle = '#2a2420'; for (var k = 0; k < 12; k++) { var a = k / 12 * Math.PI * 2; c.beginPath(); c.arc(128 + Math.cos(a) * 51, 128 + Math.sin(a) * 51, 3.5, 0, 7); c.fill(); }
    // la torre (vista desde arriba: círculo con brillo)
    c.fillStyle = '#16171a'; c.beginPath(); c.arc(128, 128, 42, 0, 7); c.fill();
    var gt = c.createRadialGradient(114, 114, 4, 128, 128, 40); var tk = lv === 1 ? ['#eceae4', '#bdbab2', '#8a877f'] : lv === 2 ? ['#c7c2ba', '#86817a', '#4a4743'] : ['#eef3f9', '#9aa4b2', '#4c5562']; gt.addColorStop(0, tk[0]); gt.addColorStop(0.6, tk[1]); gt.addColorStop(1, tk[2]); c.fillStyle = gt; c.beginPath(); c.arc(128, 128, 39, 0, 7); c.fill();
    c.strokeStyle = 'rgba(0,0,0,0.25)'; c.lineWidth = 2; c.beginPath(); c.arc(128, 128, 28, 0, 7); c.stroke();
    // escotilla con franja de aviso
    c.fillStyle = '#1b1c1f'; c.fillRect(196, 112, 26, 32); c.fillStyle = '#e0b62b'; c.fillRect(199, 115, 20, 6); c.fillStyle = '#5b6068'; c.fillRect(199, 123, 20, 18);
  }
  // góndola (128, mira a la derecha): caja del material del nivel con rejillas y el buje al frente
  function windNacelle(c, lv) {
    var m = lv === 3 ? 'titanio' : lv === 2 ? 'hierro' : 'cobre';
    c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(20, 44, 84, 46);
    c.fillStyle = '#16171a'; c.fillRect(16, 38, 84, 52); c.fillStyle = matGrad(c, 16, 38, 100, 90, m); c.fillRect(19, 41, 78, 46);
    c.fillStyle = 'rgba(0,0,0,0.3)'; for (var i = 0; i < 5; i++) c.fillRect(28 + i * 10, 48, 5, 32);
    c.fillStyle = 'rgba(255,255,255,0.3)'; c.fillRect(19, 41, 78, 3);
    if (lv >= 2) { c.fillStyle = '#c8961c'; c.fillRect(80, 46, 8, 6); c.fillRect(80, 76, 8, 6); }
    c.fillStyle = '#16171a'; c.beginPath(); c.arc(106, 64, 17, 0, 7); c.fill(); var gh = c.createRadialGradient(102, 60, 2, 106, 64, 15); gh.addColorStop(0, '#ffffff'); gh.addColorStop(1, lv === 3 ? '#8994a4' : '#a9a69f'); c.fillStyle = gh; c.beginPath(); c.arc(106, 64, 14, 0, 7); c.fill();
  }
  // aspas (256): tres aspas largas que salen del centro, blancas (nivel 3: titanio claro); la punta con una franja roja
  function windBlades(c, lv) {
    for (var k = 0; k < 3; k++) { c.save(); c.translate(128, 128); c.rotate(k * Math.PI * 2 / 3 - Math.PI / 2);
      c.fillStyle = '#1b1c1f'; c.beginPath(); c.moveTo(10, -9); c.lineTo(118, -5); c.lineTo(124, 0); c.lineTo(118, 4); c.lineTo(10, 11); c.closePath(); c.fill();
      var g = c.createLinearGradient(0, -8, 0, 9); var bc = lv === 3 ? ['#f2f6fb', '#aab4c2'] : lv === 2 ? ['#f4f4f2', '#b9b8b2'] : ['#f1efe9', '#c3bfb5']; g.addColorStop(0, bc[0]); g.addColorStop(1, bc[1]); c.fillStyle = g;
      c.beginPath(); c.moveTo(12, -7); c.lineTo(117, -3.5); c.lineTo(121, 0); c.lineTo(117, 2.5); c.lineTo(12, 9); c.closePath(); c.fill();
      c.fillStyle = 'rgba(0,0,0,0.12)'; c.fillRect(14, 1, 100, 2);
      c.fillStyle = '#c0392b'; c.beginPath(); c.moveTo(104, -4); c.lineTo(117, -3.5); c.lineTo(121, 0); c.lineTo(117, 2.5); c.lineTo(104, 3.2); c.closePath(); c.fill();
      c.restore(); }
    c.fillStyle = '#16171a'; c.beginPath(); c.arc(128, 128, 14, 0, 7); c.fill(); c.fillStyle = '#e9e7e1'; c.beginPath(); c.arc(128, 128, 11, 0, 7); c.fill();
  }
  // un aspa sola (128): de la izquierda (buje) a la derecha (punta), vista desde arriba; se estira según cuánto se ve
  function windBlade1(c, lv) { var bc = lv === 3 ? ['#f2f6fb', '#aab4c2'] : lv === 2 ? ['#f4f4f2', '#b9b8b2'] : ['#f1efe9', '#c3bfb5'];
    c.fillStyle = '#1b1c1f'; c.beginPath(); c.moveTo(0, 50); c.lineTo(124, 58); c.lineTo(128, 64); c.lineTo(124, 70); c.lineTo(0, 78); c.closePath(); c.fill();
    var g = c.createLinearGradient(0, 52, 0, 76); g.addColorStop(0, bc[0]); g.addColorStop(1, bc[1]); c.fillStyle = g; c.beginPath(); c.moveTo(0, 53); c.lineTo(123, 60); c.lineTo(126, 64); c.lineTo(123, 68); c.lineTo(0, 75); c.closePath(); c.fill();
    c.fillStyle = 'rgba(0,0,0,0.12)'; c.fillRect(0, 65, 118, 3); c.fillStyle = '#c0392b'; c.beginPath(); c.moveTo(108, 59); c.lineTo(123, 60); c.lineTo(126, 64); c.lineTo(123, 68); c.lineTo(108, 69); c.closePath(); c.fill(); }
  // ---------- Aire: helicóptero ligero (tipo explorador, de 2 palas, con la bola del visor sobre el rotor), torre, hangar y helipuerto ----------
  // todo visto desde arriba; el helicóptero mira hacia +x (la nariz a la derecha) en un cuadro de 256 (2 x 2)
  var HELI_COL = { base: '#5d6542', luz: '#7a8458', som: '#3f452c', osc: '#2c3020' };
  function heliBody(c) {
    var C = HELI_COL, R = rng(9101);
    // patines: dos tubos largos a los costados y dos travesaños
    c.fillStyle = '#1d1f22'; c.fillRect(118, 78, 118, 9); c.fillRect(118, 169, 118, 9); c.fillStyle = '#4a4f55'; c.fillRect(120, 80, 114, 4); c.fillRect(120, 171, 114, 4);
    c.fillStyle = '#26292d'; c.fillRect(140, 80, 7, 96); c.fillRect(200, 80, 7, 96); c.fillStyle = '#555b62'; c.fillRect(141, 82, 3, 92); c.fillRect(201, 82, 3, 92);
    c.fillStyle = '#1d1f22'; c.fillRect(230, 76, 10, 13); c.fillRect(230, 167, 10, 13); // puntas curvas
    // cola: viga fina, estabilizador horizontal y la deriva al final con el rotor de cola a un costado
    c.fillStyle = C.osc; c.fillRect(18, 119, 112, 18); c.fillStyle = C.base; c.fillRect(18, 121, 112, 13); c.fillStyle = C.luz; c.fillRect(18, 121, 112, 3);
    c.fillStyle = C.osc; c.fillRect(56, 96, 16, 64); c.fillStyle = C.base; c.fillRect(58, 98, 12, 60); c.fillStyle = C.luz; c.fillRect(58, 98, 3, 60);
    c.fillStyle = C.osc; c.fillRect(6, 112, 22, 32); c.fillStyle = C.base; c.fillRect(8, 114, 18, 28); c.fillStyle = C.luz; c.fillRect(8, 114, 18, 3);
    c.fillStyle = '#2a2d30'; c.fillRect(12, 142, 6, 10); // eje del rotor de cola (el rotor se dibuja aparte, girando)
    // capó del motor (más angosto) con rejillas y el escape
    c.fillStyle = C.osc; c.fillRect(104, 100, 62, 56); c.fillStyle = C.base; c.fillRect(106, 102, 58, 52); c.fillStyle = C.luz; c.fillRect(106, 102, 58, 4);
    c.fillStyle = '#1b1d1f'; for (var k = 0; k < 4; k++) c.fillRect(112 + k * 7, 106, 4, 14); for (k = 0; k < 4; k++) c.fillRect(112 + k * 7, 136, 4, 14);
    c.fillStyle = '#16181a'; c.fillRect(96, 116, 12, 24); c.fillStyle = 'rgba(70,64,58,0.9)'; c.fillRect(98, 119, 8, 18); // escape
    // cabina: bloque con la nariz achaflanada
    c.fillStyle = C.osc; poly(c, [[150, 88], [218, 86], [248, 104], [254, 128], [248, 152], [218, 170], [150, 168]]); c.fill();
    c.fillStyle = C.base; poly(c, [[153, 91], [216, 89], [244, 106], [250, 128], [244, 150], [216, 167], [153, 165]]); c.fill();
    c.fillStyle = C.luz; poly(c, [[153, 91], [216, 89], [244, 106], [240, 108], [214, 95], [153, 97]]); c.fill();
    c.fillStyle = C.som; poly(c, [[153, 159], [214, 161], [240, 148], [244, 150], [216, 167], [153, 165]]); c.fill();
    // parabrisas y techo de vidrio (verde azulado), con el marco al medio
    var g = c.createLinearGradient(200, 96, 252, 160); g.addColorStop(0, '#a9d0dc'); g.addColorStop(0.5, '#6f9fb0'); g.addColorStop(1, '#3f6676'); c.fillStyle = g;
    poly(c, [[200, 98], [216, 96], [242, 110], [247, 128], [242, 146], [216, 160], [200, 158]]); c.fill();
    c.strokeStyle = C.osc; c.lineWidth = 3; c.beginPath(); c.moveTo(200, 128); c.lineTo(247, 128); c.stroke(); c.beginPath(); c.moveTo(214, 97); c.lineTo(214, 159); c.stroke();
    c.fillStyle = 'rgba(255,255,255,0.35)'; poly(c, [[204, 102], [214, 100], [232, 110], [224, 114]]); c.fill();
    // puertas, remaches y manchas de uso
    c.strokeStyle = 'rgba(20,22,16,0.7)'; c.lineWidth = 1.5; c.strokeRect(170, 92, 28, 72); c.beginPath(); c.moveTo(184, 92); c.lineTo(184, 164); c.stroke();
    for (k = 0; k < 40; k++) { c.fillStyle = R() < 0.5 ? 'rgba(160,140,90,0.18)' : 'rgba(0,0,0,0.12)'; c.fillRect(110 + R() * 130, 94 + R() * 68, 3, 2); }
    c.fillStyle = '#c23a2a'; c.fillRect(150, 126, 5, 5); // luz anticolisión
  }
  // rotor principal: 2 palas largas y la cabeza (256 x 256, gira entero)
  function heliRotor(c) {
    c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(6, 124, 244, 10);
    c.fillStyle = '#25282b'; c.fillRect(4, 122, 248, 10); c.fillStyle = '#3d4246'; c.fillRect(4, 123, 248, 3);
    c.fillStyle = '#d8b13a'; c.fillRect(4, 122, 10, 10); c.fillRect(242, 122, 10, 10); // puntas pintadas
    c.fillStyle = '#16181a'; c.beginPath(); c.arc(128, 127, 15, 0, 7); c.fill(); c.fillStyle = '#5a6068'; c.beginPath(); c.arc(128, 127, 11, 0, 7); c.fill();
    c.fillStyle = '#2a2d30'; c.fillRect(110, 118, 36, 18);
  }
  // el disco borroso del rotor cuando gira rápido (128)
  function heliBlur(c) { var g = c.createRadialGradient(64, 64, 8, 64, 64, 63); g.addColorStop(0, 'rgba(40,44,48,0.35)'); g.addColorStop(0.85, 'rgba(40,44,48,0.18)'); g.addColorStop(0.97, 'rgba(216,177,58,0.35)'); g.addColorStop(1, 'rgba(40,44,48,0)'); c.fillStyle = g; c.beginPath(); c.arc(64, 64, 63, 0, 7); c.fill(); }
  // rotor de cola: 2 palitas (128, gira)
  function heliTail(c) { c.fillStyle = '#25282b'; c.fillRect(56, 6, 16, 116); c.fillStyle = '#d8b13a'; c.fillRect(56, 6, 16, 12); c.fillRect(56, 110, 16, 12); c.fillStyle = '#5a6068'; c.beginPath(); c.arc(64, 64, 14, 0, 7); c.fill(); }
  // la bola del visor encima del rotor (128)
  function heliSight(c) { c.fillStyle = '#121416'; c.beginPath(); c.arc(64, 64, 46, 0, 7); c.fill(); var g = c.createRadialGradient(50, 48, 4, 64, 64, 44); g.addColorStop(0, '#5a6168'); g.addColorStop(1, '#202326'); c.fillStyle = g; c.beginPath(); c.arc(64, 64, 42, 0, 7); c.fill();
    c.fillStyle = '#0a0c0e'; c.fillRect(86, 46, 14, 36); c.fillStyle = '#3a6f86'; c.beginPath(); c.arc(93, 56, 6, 0, 7); c.fill(); c.fillStyle = '#86b8cc'; c.beginPath(); c.arc(93, 73, 5, 0, 7); c.fill(); }
  // torre de control (256 = 3 x 3 casillas): base de placas de metal con columnas de titanio, la cabina de vidrio octogonal arriba
  function airTower(c) {
    var R = rng(9203);
    c.fillStyle = '#16191d'; c.fillRect(4, 4, 248, 248);
    for (var j = 0; j < 4; j++) for (var i = 0; i < 4; i++) plate(c, 10 + i * 59, 10 + j * 59, 55, 55, '#9aa3ad', '#6a737e');
    [[8, 8], [204, 8], [8, 204], [204, 204]].forEach(function (p) { tiPlate(c, p[0], p[1], 44, 44); c.fillStyle = '#2a2f37'; c.fillRect(p[0] + 18, p[1] + 18, 8, 8); });
    c.fillStyle = '#1b1e22'; octo(c, 128, 128, 92); c.fill(); var g = c.createLinearGradient(40, 40, 216, 216); g.addColorStop(0, '#b9e0ec'); g.addColorStop(0.5, '#6fa6bb'); g.addColorStop(1, '#3c6577'); c.fillStyle = g; octo(c, 128, 128, 86); c.fill();
    c.strokeStyle = '#2a2f37'; c.lineWidth = 4; for (var k = 0; k < 8; k++) { var a = k * Math.PI / 4 + Math.PI / 8; c.beginPath(); c.moveTo(128 + Math.cos(a) * 60, 128 + Math.sin(a) * 60); c.lineTo(128 + Math.cos(a) * 88, 128 + Math.sin(a) * 88); c.stroke(); }
    c.fillStyle = '#1b1e22'; octo(c, 128, 128, 62); c.fill(); var g2 = c.createLinearGradient(70, 70, 186, 186); g2.addColorStop(0, '#e8eef6'); g2.addColorStop(0.55, '#a6b0be'); g2.addColorStop(1, '#76808e'); c.fillStyle = g2; octo(c, 128, 128, 58); c.fill();
    c.fillStyle = 'rgba(0,0,0,0.25)'; for (k = 0; k < 6; k++) c.fillRect(80 + k * 16, 72, 3, 112);
    c.fillStyle = '#2a2f37'; c.fillRect(120, 120, 16, 16); c.fillStyle = '#d8b13a'; c.fillRect(70, 150, 18, 18); c.fillStyle = '#1b1e22'; c.fillRect(74, 154, 10, 10);
    for (k = 0; k < 30; k++) { c.fillStyle = 'rgba(110,62,30,0.25)'; c.fillRect(10 + R() * 236, 10 + R() * 236, 2, 2); }
  }
  // radar de la torre (128, gira)
  function airRadar(c) { c.fillStyle = '#1b1e22'; c.fillRect(8, 52, 112, 24); c.fillStyle = '#c9ced6'; c.fillRect(10, 55, 108, 18); c.fillStyle = 'rgba(0,0,0,0.25)'; for (var i = 0; i < 9; i++) c.fillRect(14 + i * 12, 55, 2, 18); c.fillStyle = '#2a2f37'; c.beginPath(); c.arc(64, 64, 14, 0, 7); c.fill(); c.fillStyle = '#76808e'; c.beginPath(); c.arc(64, 64, 9, 0, 7); c.fill(); }
  // helipuerto (256 = 3 x 3): cemento, círculo amarillo, H blanca y luces en las esquinas
  function helipad(c) {
    var R = rng(9307); slabCem(c, 6, 6, 244, 244, 9307);
    c.strokeStyle = '#e2b52e'; c.lineWidth = 12; c.beginPath(); c.arc(128, 128, 92, 0, 7); c.stroke();
    c.fillStyle = '#f2f2ee'; c.fillRect(84, 74, 22, 108); c.fillRect(150, 74, 22, 108); c.fillRect(106, 117, 44, 22);
    c.fillStyle = 'rgba(0,0,0,0.25)'; for (var k = 0; k < 60; k++) c.fillRect(20 + R() * 216, 20 + R() * 216, 3, 3);
    [[18, 18], [228, 18], [18, 228], [228, 228]].forEach(function (p) { c.fillStyle = '#1b1e22'; c.fillRect(p[0] - 9, p[1] - 9, 18, 18); c.fillStyle = '#2f8f52'; c.fillRect(p[0] - 5, p[1] - 5, 10, 10); });
  }
  // hangar: techo curvo de chapa (128 por casilla: franjas a lo largo), viga de titanio, muro, portón y piso de chapa estriada
  function hgRoof(c) { var R = rng(9401); c.fillStyle = '#7f8892'; c.fillRect(0, 0, 128, 128); for (var i = 0; i < 16; i++) { var x = i * 8; c.fillStyle = i % 2 ? '#a3acb6' : '#6b747e'; c.fillRect(x, 0, 4, 128); }
    c.fillStyle = 'rgba(255,255,255,0.08)'; c.fillRect(0, 0, 128, 40); c.fillStyle = 'rgba(0,0,0,0.10)'; c.fillRect(0, 88, 128, 40);
    for (var k = 0; k < 18; k++) { var sx = R() * 128, sy = R() * 128, r = 4 + R() * 10, g = c.createRadialGradient(sx, sy, 1, sx, sy, r); g.addColorStop(0, 'rgba(110,62,30,0.25)'); g.addColorStop(1, 'rgba(110,62,30,0)'); c.fillStyle = g; c.fillRect(sx - r, sy - r, r * 2, r * 2); } }
  function hgRib(c) { tiPlate(c, 0, 50, 128, 28); c.fillStyle = '#2a2f37'; for (var i = 0; i < 6; i++) c.fillRect(8 + i * 22, 60, 6, 6); }
  function hgWall(c) { c.fillStyle = '#1b1e22'; c.fillRect(0, 36, 128, 56); plate(c, 2, 40, 124, 48, '#b4bcc6', '#79828e'); c.fillStyle = '#2a2f37'; for (var i = 0; i < 4; i++) c.fillRect(14 + i * 32, 58, 6, 12); }
  function hgDoor(c) { c.fillStyle = '#1b1e22'; c.fillRect(0, 30, 128, 68); plate(c, 2, 34, 124, 60, '#c9ced6', '#8a939e'); c.fillStyle = 'rgba(0,0,0,0.3)'; for (var i = 0; i < 8; i++) c.fillRect(i * 16, 34, 2, 60); c.save(); c.translate(0, 86); c.scale(1, 0.08); stripesRect(c, 0, 0, 128, 128, 40); c.restore(); }
  function hgFloor(c) { treadPlate(c, rng(9501), { paint: '#6b737c', rust: 2 }); }
  function hgPost(c) { tiPlate(c, 28, 28, 72, 72); c.fillStyle = '#2a2f37'; c.fillRect(56, 56, 16, 16); }
  // caja de suministros 2 x 2 (vista de arriba): tablas de madera con zunchos de metal, esquineros y 4 argollas para el gancho
  function supplyBox(c) { // carga tapada con una lona verde oscuro (igual para cualquier material), amarrada con cinchas y argollas
    var R = rng(9611); c.fillStyle = 'rgba(0,0,0,0)'; c.clearRect(0, 0, 128, 128);
    c.fillStyle = '#5c6168'; c.fillRect(6, 6, 116, 116); c.fillStyle = '#3e4248'; for (var p = 0; p < 4; p++) c.fillRect(6, 10 + p * 34, 116, 6); // pallet que asoma
    var g = c.createLinearGradient(10, 10, 118, 118); g.addColorStop(0, '#3f5a35'); g.addColorStop(0.5, '#2f4628'); g.addColorStop(1, '#25381f'); c.fillStyle = g; c.fillRect(11, 11, 106, 106);
    c.strokeStyle = 'rgba(0,0,0,0.25)'; c.lineWidth = 2; for (var k = 0; k < 9; k++) { var x0 = 14 + R() * 96, y0 = 14 + R() * 96; c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo(x0 + 8 + R() * 14, y0 + 4 + R() * 8, x0 + 16 + R() * 18, y0 + R() * 18); c.stroke(); } // pliegues
    c.strokeStyle = 'rgba(160,190,140,0.18)'; for (k = 0; k < 7; k++) { var x1 = 16 + R() * 90, y1 = 16 + R() * 90; c.beginPath(); c.moveTo(x1, y1); c.quadraticCurveTo(x1 + 10, y1 - 4, x1 + 20 + R() * 10, y1 + 2); c.stroke(); }
    c.fillStyle = 'rgba(255,255,255,0.06)'; c.fillRect(11, 11, 106, 30); c.fillStyle = 'rgba(0,0,0,0.12)'; c.fillRect(11, 87, 106, 30);
    c.fillStyle = '#1c2419'; c.fillRect(11, 11, 106, 3); c.fillRect(11, 114, 106, 3); c.fillRect(11, 11, 3, 106); c.fillRect(114, 11, 3, 106);
    c.fillStyle = '#d9a41f'; c.fillRect(40, 8, 7, 112); c.fillRect(81, 8, 7, 112); c.fillRect(8, 40, 112, 7); c.fillRect(8, 81, 112, 7); // cinchas
    c.fillStyle = '#9c7414'; [[40, 40], [81, 40], [40, 81], [81, 81]].forEach(function (q) { c.fillRect(q[0], q[1], 7, 7); });
    [[12, 12], [110, 12], [12, 110], [110, 110]].forEach(function (q) { c.fillStyle = '#4b525b'; c.fillRect(q[0] - 6, q[1] - 6, 12, 12); c.fillStyle = '#c9ced6'; c.fillRect(q[0] - 2, q[1] - 2, 4, 4); });
  }
  // piso de los puntos de carga y descarga: cemento liso con juntas
  function airFloor(c) { slabCem(c, 0, 0, 128, 128, 9733); var R = rng(9734); c.fillStyle = 'rgba(0,0,0,0.18)'; for (var k = 0; k < 26; k++) c.fillRect(8 + R() * 112, 8 + R() * 112, 2, 2); }
  // remolcador del hangar (vista de arriba, el frente hacia +x): tractor bajo amarillo con cabina abierta, barra de enganche y balizas
  function tugTop(c) {
    c.fillStyle = 'rgba(0,0,0,0.0)'; c.clearRect(0, 0, 256, 256);
    [[58, 58], [58, 198], [186, 58], [186, 198]].forEach(function (w) { c.fillStyle = '#111316'; c.fillRect(w[0] - 26, w[1] - 16, 52, 32); c.fillStyle = '#2a2d31'; for (var i = 0; i < 6; i++) c.fillRect(w[0] - 24 + i * 9, w[1] - 16, 3, 32); });
    c.fillStyle = '#1b1e22'; c.fillRect(24, 64, 196, 128); plate(c, 28, 68, 188, 120, '#f0c02a', '#b8891a');
    c.fillStyle = '#2b2f35'; c.fillRect(44, 86, 74, 84); c.fillStyle = '#3d434b'; c.fillRect(52, 100, 34, 56); c.fillStyle = '#1b1e22'; c.fillRect(92, 108, 20, 40); c.fillStyle = '#5a616b'; c.fillRect(96, 120, 12, 16);
    c.fillStyle = '#d9a41f'; for (var k = 0; k < 4; k++) c.fillRect(136 + k * 18, 78, 10, 100);
    c.fillStyle = '#1b1e22'; c.fillRect(214, 116, 30, 24); c.fillStyle = '#8a939e'; c.fillRect(218, 120, 26, 16); c.fillStyle = '#2a2f37'; c.fillRect(236, 122, 8, 12);
    c.save(); c.translate(28, 176); c.scale(188 / 128, 12 / 128); stripesRect(c, 0, 0, 128, 128, 40); c.restore(); c.save(); c.translate(28, 68); c.scale(188 / 128, 12 / 128); stripesRect(c, 0, 0, 128, 128, 40); c.restore();
    c.fillStyle = '#ff9a1f'; c.fillRect(40, 72, 12, 12); c.fillRect(40, 172, 12, 12); c.fillStyle = '#fff3c8'; c.fillRect(204, 74, 10, 14); c.fillRect(204, 168, 10, 14);
  }
  // losas de 4 x 4 del aeropuerto: cemento con borde pintado (estacionamiento amarillo con la H y la bomba; carga verde; descarga naranja)
  function airSlab(c, col, kind) {
    var R = rng(kind === 'es' ? 9701 : kind === 'pk' ? 9703 : 9705); slabCem(c, 4, 4, 248, 248, 9700 + kind.length);
    c.fillStyle = col; c.fillRect(8, 8, 240, 10); c.fillRect(8, 238, 240, 10); c.fillRect(8, 8, 10, 240); c.fillRect(238, 8, 10, 240);
    c.fillStyle = 'rgba(0,0,0,0.22)'; for (var k = 0; k < 70; k++) c.fillRect(24 + R() * 208, 24 + R() * 208, 3, 3);
    if (kind === 'es') { c.fillStyle = col; c.fillRect(92, 66, 18, 124); c.fillRect(146, 66, 18, 124); c.fillRect(110, 120, 36, 16); }
    else { c.strokeStyle = col; c.lineWidth = 6; c.setLineDash([16, 10]); c.strokeRect(64, 64, 128, 128); c.setLineDash([]);
      c.fillStyle = col; var ar = kind === 'pk' ? -1 : 1; for (var a = 0; a < 3; a++) { var yy = kind === 'pk' ? 52 - a * 12 : 204 + a * 12; c.beginPath(); c.moveTo(108, yy); c.lineTo(148, yy); c.lineTo(128, yy + 10 * ar); c.closePath(); c.fill(); } }
    [[22, 22], [234, 22], [22, 234], [234, 234]].forEach(function (p) { c.fillStyle = '#1b1e22'; c.fillRect(p[0] - 8, p[1] - 8, 16, 16); c.fillStyle = col; c.fillRect(p[0] - 4, p[1] - 4, 8, 8); });
  }
  // empacadora (1 casilla): marco de madera con una prensa de chapa, tolva de hojas verdes arriba y el fardo de paja que sale abajo
  function baler(c) {
    var R = rng(9811); c.fillStyle = '#1b1c1f'; c.fillRect(8, 8, 112, 112);
    for (var i = 0; i < 6; i++) { c.fillStyle = ['#8a5d31', '#9a6a3a', '#7d542b'][i % 3]; c.fillRect(12, 12 + i * 17.3, 104, 16); c.fillStyle = 'rgba(0,0,0,0.2)'; c.fillRect(12, 26 + i * 17.3, 104, 2); }
    c.fillStyle = '#5c3b1e'; c.fillRect(12, 12, 10, 104); c.fillRect(106, 12, 10, 104); // postes
    c.fillStyle = '#2c3138'; rrect(c, 30, 16, 68, 40, 6); c.fill(); c.fillStyle = '#3f6b2a'; rrect(c, 34, 20, 60, 32, 4); c.fill(); // tolva con hojas
    for (var k = 0; k < 18; k++) { c.fillStyle = ['#5f9a3c', '#4c8231', '#77ad4a'][k % 3]; c.beginPath(); c.ellipse(38 + R() * 52, 24 + R() * 24, 5, 3, R() * 3, 0, 7); c.fill(); }
    c.fillStyle = '#1b1c1f'; c.fillRect(30, 60, 68, 30); c.fillStyle = '#6f7782'; c.fillRect(34, 62, 60, 26); c.fillStyle = '#9aa3ae'; c.fillRect(34, 62, 60, 4); // cámara de la prensa
    c.fillStyle = '#d6b65a'; c.fillRect(40, 94, 48, 20); c.strokeStyle = '#a8883a'; c.lineWidth = 1.5; for (var j = 0; j < 6; j++) { c.beginPath(); c.moveTo(42, 97 + j * 3); c.lineTo(86, 96 + j * 3 + R() * 2); c.stroke(); } // fardo
    c.fillStyle = '#5c4320'; c.fillRect(52, 94, 3, 20); c.fillRect(73, 94, 3, 20); // amarras
  }
  function balerPress(c) { c.fillStyle = '#1b1c1f'; c.fillRect(4, 40, 120, 48); c.fillStyle = '#b4bcc6'; c.fillRect(8, 44, 112, 40); c.fillStyle = '#e2b52e'; c.fillRect(8, 44, 112, 6); c.fillStyle = '#5c646e'; c.fillRect(56, 0, 16, 44); }
  // mezcladora de cemento (2 x 2): base de chapa, tolva de piedra, saco de paja, toma de agua y el tambor (va aparte y gira)
  function mixer(c) { c.save(); c.scale(0.5, 0.5);
    metalBox(c, 10, 10, 236, 236, '#a3abb5', '#5e6670'); c.fillStyle = '#2a2f37'; c.fillRect(30, 30, 196, 196);
    c.fillStyle = '#3d434b'; c.fillRect(40, 40, 176, 176); c.save(); c.translate(0, 0); c.restore();
    c.fillStyle = '#1b1c1f'; rrect(c, 22, 22, 64, 64, 8); c.fill(); c.fillStyle = '#8f8a82'; rrect(c, 28, 28, 52, 52, 6); c.fill(); var R = rng(9822); for (var k = 0; k < 22; k++) { c.fillStyle = ['#a9a59d', '#77736c', '#c9c4ba'][k % 3]; c.fillRect(32 + R() * 42, 32 + R() * 42, 5, 4); } // tolva de piedra
    c.fillStyle = '#1b1c1f'; rrect(c, 170, 22, 64, 64, 8); c.fill(); c.fillStyle = '#d6b65a'; rrect(c, 176, 28, 52, 52, 6); c.fill(); c.strokeStyle = '#a8883a'; c.lineWidth = 2; for (var j = 0; j < 7; j++) { c.beginPath(); c.moveTo(180, 34 + j * 6); c.lineTo(224, 33 + j * 6); c.stroke(); } // paja
    c.fillStyle = '#1b1c1f'; rrect(c, 170, 170, 64, 64, 8); c.fill(); c.fillStyle = '#2f6fa8'; c.beginPath(); c.arc(202, 202, 24, 0, 7); c.fill(); c.fillStyle = '#9fd0f5'; c.beginPath(); c.arc(196, 196, 7, 0, 7); c.fill(); // agua
    c.fillStyle = '#1b1c1f'; rrect(c, 22, 170, 64, 64, 8); c.fill(); c.fillStyle = '#c9c4ba'; rrect(c, 28, 176, 52, 52, 6); c.fill(); c.fillStyle = '#9b968c'; c.fillRect(34, 196, 40, 4); c.fillRect(34, 206, 40, 4); // cemento listo
    c.save(); c.translate(0, 113); c.scale(1, 0.08); stripesRect(c, 86, 0, 84, 128, 30); c.restore();
    bolts(c, 10, 10, 236, 236); c.restore(); }
  // tambor de la mezcladora visto desde arriba: cilindro naranja con aletas, gira mientras mezcla
  function mixerDrum(c) { c.fillStyle = '#1b1c1f'; c.beginPath(); c.arc(64, 64, 54, 0, 7); c.fill(); var g = c.createRadialGradient(50, 48, 6, 64, 64, 52); g.addColorStop(0, '#ffb35a'); g.addColorStop(0.7, '#e07a1f'); g.addColorStop(1, '#9c4f12'); c.fillStyle = g; c.beginPath(); c.arc(64, 64, 50, 0, 7); c.fill();
    c.strokeStyle = '#7a3c0c'; c.lineWidth = 6; for (var i = 0; i < 4; i++) { c.beginPath(); c.arc(64, 64, 34, i * Math.PI / 2, i * Math.PI / 2 + 1.0); c.stroke(); }
    c.fillStyle = '#2a2f37'; c.beginPath(); c.arc(64, 64, 16, 0, 7); c.fill(); c.fillStyle = '#8f8a82'; c.beginPath(); c.arc(64, 64, 11, 0, 7); c.fill(); }
  // mejoras de la grúa media: placas de hierro (nivel 1) y placas de metal con relieve (nivel 2)
  function upPlateIron(c) { var R = rng(9831); c.fillStyle = '#1b1c1f'; c.fillRect(4, 14, 120, 100); c.fillStyle = '#6d7279'; c.fillRect(8, 18, 112, 92);
    for (var n = 0; n < 160; n++) { c.fillStyle = R() < 0.5 ? 'rgba(110,62,30,0.25)' : 'rgba(0,0,0,0.15)'; c.fillRect(8 + R() * 110, 18 + R() * 90, 2, 2); }
    c.fillStyle = 'rgba(255,255,255,0.25)'; c.fillRect(8, 18, 112, 5); c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(8, 104, 112, 6); c.fillRect(62, 18, 4, 92);
    c.fillStyle = '#3a3f45'; [[16, 26], [54, 26], [74, 26], [112, 26], [16, 100], [54, 100], [74, 100], [112, 100]].forEach(function (p) { c.beginPath(); c.arc(p[0], p[1], 4.5, 0, 7); c.fill(); }); }
  function upPlateMetal(c) { var R = rng(9832); c.fillStyle = '#1b1c1f'; c.fillRect(4, 14, 120, 100); treadPlate(c, R, { x: 8, y: 18, w: 112, h: 92, paint: '#b9c1ca', rust: 0, cell: 14 });
    c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(8, 18, 112, 4); c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(8, 106, 112, 4); }
  // tambor del malacate: carcasa de placas y el cable enrollado
  function upDrum(c) { c.fillStyle = '#1b1c1f'; c.fillRect(14, 30, 100, 68); c.fillStyle = '#d0d4d9'; c.fillRect(18, 34, 92, 60);
    c.fillStyle = '#2b2e33'; c.fillRect(30, 40, 68, 48); for (var i = 0; i < 11; i++) { c.fillStyle = i % 2 ? '#8a8f96' : '#5e636a'; c.fillRect(32 + i * 6, 42, 5, 44); }
    c.fillStyle = '#e2b52e'; c.fillRect(18, 34, 10, 60); c.fillRect(100, 34, 10, 60); c.fillStyle = '#1b1c1f'; c.fillRect(18, 54, 10, 4); c.fillRect(100, 70, 10, 4); }
  // aro de placas alrededor de la cabeza (balde grande)
  function upRing(c) { c.fillStyle = '#1b1c1f'; c.beginPath(); c.arc(64, 64, 60, 0, 7); c.arc(64, 64, 38, 0, 7, true); c.fill(); c.fillStyle = '#d0d4d9'; c.beginPath(); c.arc(64, 64, 56, 0, 7); c.arc(64, 64, 42, 0, 7, true); c.fill();
    c.fillStyle = '#3a3f45'; for (var i = 0; i < 8; i++) { var a = i * Math.PI / 4; c.beginPath(); c.arc(64 + Math.cos(a) * 49, 64 + Math.sin(a) * 49, 3.5, 0, 7); c.fill(); } }
  // contrapeso: bloque de cemento con franjas y marco de metal
  function upWeight(c) { c.fillStyle = '#1b1c1f'; c.fillRect(10, 22, 108, 84); c.fillStyle = '#9aa0a8'; c.fillRect(14, 26, 100, 76); c.fillStyle = '#c9c4ba'; c.fillRect(22, 34, 84, 60);
    c.save(); c.beginPath(); c.rect(22, 34, 84, 12); c.clip(); for (var i = -2; i < 12; i++) { c.fillStyle = i % 2 ? '#e2b52e' : '#1b1c1f'; c.beginPath(); c.moveTo(22 + i * 10, 46); c.lineTo(32 + i * 10, 34); c.lineTo(42 + i * 10, 34); c.lineTo(32 + i * 10, 46); c.fill(); } c.restore();
    c.fillStyle = '#3a3f45'; [[20, 32], [108, 32], [20, 96], [108, 96]].forEach(function (p) { c.beginPath(); c.arc(p[0], p[1], 4, 0, 7); c.fill(); }); }
  // refinería de titanio (2 x 2): horno de placas con la retorta al rojo azulado, tolva de mena gris, tolva de carbón y la bandeja de barras
  // marco del material del nivel para las refinerías que se mejoran (2 planchas de metal con pernos, 3 titanio con franjas azules)
  function lvFrame(c, lv, reinf) { if (lv < 2) return; var m = lv === 3 && !reinf ? 'titanio' : 'plancha', k = MAT_COL[m];
    c.fillStyle = '#121418'; c.fillRect(0, 0, 128, 9); c.fillRect(0, 119, 128, 9); c.fillRect(0, 0, 9, 128); c.fillRect(119, 0, 9, 128);
    c.fillStyle = matGrad(c, 0, 0, 128, 128, m); c.fillRect(1, 1, 126, 7); c.fillRect(1, 120, 126, 7); c.fillRect(1, 1, 7, 126); c.fillRect(120, 1, 7, 126);
    c.fillStyle = k[2]; c.fillRect(1, 1, 126, 2); c.fillRect(1, 1, 2, 126);
    c.fillStyle = k[0]; for (var q = 14; q < 118; q += 13) { c.fillRect(q, 3, 3, 3); c.fillRect(q, 122, 3, 3); c.fillRect(3, q, 3, 3); c.fillRect(122, q, 3, 3); }
    if (lv === 3 && reinf) { /* planchas reforzadas: esquineras gruesas con franja de peligro */ [[0, 0], [104, 0], [0, 104], [104, 104]].forEach(function (p) { c.fillStyle = '#121418'; c.fillRect(p[0], p[1], 24, 24); c.save(); c.beginPath(); c.rect(p[0] + 2, p[1] + 2, 20, 20); c.clip(); c.fillStyle = '#e2b52e'; c.fillRect(p[0], p[1], 24, 24); c.fillStyle = '#1b1e22'; for (var s = -24; s < 24; s += 8) { c.beginPath(); c.moveTo(p[0] + s, p[1]); c.lineTo(p[0] + s + 4, p[1]); c.lineTo(p[0] + s + 28, p[1] + 24); c.lineTo(p[0] + s + 24, p[1] + 24); c.fill(); } c.restore(); }); }
    else if (lv === 3) { c.fillStyle = '#4fa6ff'; [[1, 1], [107, 1], [1, 120], [107, 120]].forEach(function (p) { c.fillRect(p[0], p[1] + 2, 20, 3); }); [[1, 1], [120, 1], [1, 107], [120, 107]].forEach(function (p) { c.fillRect(p[0] + 2, p[1], 3, 20); }); } }
  // horno de silicio de titanio (3 x 3, a 256 px): crisol grande al medio con su resplandor, dos crisoles chicos, tolva de arena y tolva de carbón
  function siSmelter3(c) { var R = rng(7313), k = MAT_COL.titanio;
    c.fillStyle = '#121418'; c.fillRect(0, 0, 256, 256); c.fillStyle = matGrad(c, 0, 0, 256, 256, 'titanio'); c.fillRect(4, 4, 248, 248); c.fillStyle = k[2]; c.fillRect(4, 4, 248, 3); c.fillRect(4, 4, 3, 248);
    c.fillStyle = '#2a2e3d'; c.fillRect(16, 16, 224, 224); c.fillStyle = '#3a4055'; for (var y = 22; y < 236; y += 12) for (var x = 22 + ((y / 12 | 0) % 2) * 6; x < 236; x += 12) c.fillRect(x, y, 4, 2);
    function cru(x, y, r, a) { c.fillStyle = '#14161c'; c.beginPath(); c.arc(x, y, r + 8, 0, 7); c.fill(); c.strokeStyle = '#8a92ad'; c.lineWidth = 4; c.beginPath(); c.arc(x, y, r + 10, 0, 7); c.stroke(); var g = c.createRadialGradient(x, y, 2, x, y, r); g.addColorStop(0, '#eef3ff'); g.addColorStop(0.35, '#9aa6ff'); g.addColorStop(0.8, '#4a4ca8'); g.addColorStop(1, 'rgba(40,40,90,0.2)'); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); for (var i = 0; i < 6; i++) { var aa = a + i * Math.PI / 3; c.fillStyle = '#3a3f45'; c.beginPath(); c.arc(x + Math.cos(aa) * (r + 10), y + Math.sin(aa) * (r + 10), 3.5, 0, 7); c.fill(); } }
    cru(128, 136, 44, 0.3); cru(58, 200, 20, 0); cru(198, 200, 20, 0.5);
    // tolvas: arena (izquierda) y carbón (derecha), arriba
    [[24, 'arena'], [168, 'carbon']].forEach(function (q) { var x = q[0]; c.fillStyle = '#121418'; c.fillRect(x, 22, 64, 50); c.fillStyle = '#5c6474'; c.fillRect(x + 4, 26, 56, 42); for (var i = 0; i < 26; i++) { c.fillStyle = q[1] === 'arena' ? ['#e6cf94', '#cdb176', '#f2e1b2'][i % 3] : (i % 2 ? '#141416' : '#3a3a40'); c.beginPath(); c.arc(x + 9 + R() * 46, 31 + R() * 32, q[1] === 'arena' ? 2.5 : 4, 0, 7); c.fill(); } });
    // canaletas de las tolvas al crisol grande y barras de silicio saliendo abajo
    c.strokeStyle = '#8a92ad'; c.lineWidth = 6; c.beginPath(); c.moveTo(56, 72); c.lineTo(96, 104); c.moveTo(200, 72); c.lineTo(160, 104); c.stroke();
    c.fillStyle = '#121418'; c.fillRect(96, 214, 64, 30); [0, 1, 2].forEach(function (i) { c.fillStyle = '#5d6a86'; c.fillRect(100 + i * 20, 218, 16, 22); c.fillStyle = '#a9b6d6'; c.fillRect(102 + i * 20, 220, 4, 18); });
    c.fillStyle = '#4fa6ff'; [[4, 4], [228, 4], [4, 228], [228, 228]].forEach(function (p) { c.fillRect(p[0], p[1] + 10, 24, 4); }); }
  // horno mejorado: marco de placas de metal remachadas y una ventana de vidrio grueso sobre la boca (se ve el fuego)
  function furnacePlates(c) { c.fillStyle = '#16181c'; c.fillRect(0, 0, 128, 8); c.fillRect(0, 120, 128, 8); c.fillRect(0, 0, 8, 128); c.fillRect(120, 0, 8, 128);
    c.fillStyle = matGrad(c, 0, 0, 128, 128, 'plancha'); c.fillRect(1, 1, 126, 6); c.fillRect(1, 121, 126, 6); c.fillRect(1, 1, 6, 126); c.fillRect(121, 1, 6, 126);
    c.fillStyle = '#2b2f35'; for (var q = 12; q < 120; q += 14) { c.fillRect(q, 3, 2, 2); c.fillRect(q, 123, 2, 2); c.fillRect(3, q, 2, 2); c.fillRect(123, q, 2, 2); }
    c.fillStyle = '#16181c'; c.fillRect(38, 92, 52, 26); var gv = c.createLinearGradient(40, 94, 88, 116); gv.addColorStop(0, 'rgba(190,230,255,0.75)'); gv.addColorStop(0.5, 'rgba(255,170,80,0.55)'); gv.addColorStop(1, 'rgba(140,200,240,0.7)'); c.fillStyle = gv; c.fillRect(41, 95, 46, 20);
    c.fillStyle = 'rgba(255,255,255,0.7)'; c.fillRect(44, 97, 16, 2); c.fillStyle = '#5b636c'; c.fillRect(63, 95, 2, 20); }
  // refinería de wolframio (2 x 2): crisol al rojo blanco en caja de acero oscuro, barras de wolframio enfriándose y tolva de carbón
  function wRefinery(c) { var R = rng(7713);
    c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(8, 10, 120, 118); c.fillStyle = '#16181c'; c.fillRect(3, 3, 122, 122); c.fillStyle = '#4a4f56'; c.fillRect(6, 6, 116, 116); c.fillStyle = '#3a3f45'; c.fillRect(12, 12, 104, 104);
    var X = 48, Y = 58; c.fillStyle = '#121418'; c.beginPath(); c.arc(X, Y, 30, 0, 7); c.fill(); c.fillStyle = '#6e7680'; c.beginPath(); c.arc(X, Y, 26, 0, 7); c.fill();
    var gc = c.createRadialGradient(X - 4, Y - 4, 2, X, Y, 20); gc.addColorStop(0, '#fffbe8'); gc.addColorStop(0.4, '#ffd27a'); gc.addColorStop(1, '#c4541a'); c.fillStyle = gc; c.beginPath(); c.arc(X, Y, 19, 0, 7); c.fill();
    c.strokeStyle = '#2a2d31'; c.lineWidth = 3; c.beginPath(); c.arc(X, Y, 23, 0, 7); c.stroke();
    [[82, 24], [82, 40], [82, 56]].forEach(function (b2) { var g = c.createLinearGradient(0, b2[1], 0, b2[1] + 11); g.addColorStop(0, '#9aa0a8'); g.addColorStop(1, '#2c3035'); c.fillStyle = '#121418'; c.fillRect(b2[0] - 1, b2[1] - 1, 34, 13); c.fillStyle = g; c.fillRect(b2[0], b2[1], 32, 11); });
    c.fillStyle = '#121418'; c.fillRect(74, 80, 40, 34); c.fillStyle = '#26282c'; c.fillRect(77, 83, 34, 28); for (var i = 0; i < 12; i++) { c.fillStyle = '#0c0c0d'; c.fillRect(80 + R() * 26, 86 + R() * 20, 5, 4); }
    c.fillStyle = '#e0b02a'; c.fillRect(12, 104, 50, 5); c.fillStyle = '#16181c'; for (var k = 0; k < 5; k++) c.fillRect(14 + k * 10, 104, 5, 5);
    for (var n = 0; n < 60; n++) { c.fillStyle = R() < 0.5 ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.05)'; c.fillRect(8 + R() * 112, 8 + R() * 112, 2, 2); }
  }
  // batería de cobalto (2 x 2): caja de acero con 6 celdas azul cobalto, bornes de cobre y cables
  function cobaltBattery(c) { var R = rng(6151);
    c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(8, 10, 120, 118); c.fillStyle = '#16181c'; c.fillRect(3, 3, 122, 122); c.fillStyle = '#5a6068'; c.fillRect(6, 6, 116, 116); c.fillStyle = '#e0b02a'; c.fillRect(6, 6, 116, 5); c.fillStyle = '#16181c'; for (var k = 0; k < 8; k++) c.fillRect(8 + k * 15, 6, 7, 5);
    for (var j = 0; j < 2; j++) for (var i = 0; i < 3; i++) { var x = 14 + i * 35, y = 20 + j * 46; c.fillStyle = '#0e1014'; c.fillRect(x, y, 31, 40); var g = c.createLinearGradient(x, 0, x + 31, 0); g.addColorStop(0, '#173a8a'); g.addColorStop(0.45, '#3f72d6'); g.addColorStop(1, '#122c6a'); c.fillStyle = g; c.fillRect(x + 2, y + 2, 27, 36);
      c.fillStyle = 'rgba(255,255,255,0.25)'; c.fillRect(x + 6, y + 5, 3, 30); c.fillStyle = '#c8733a'; c.fillRect(x + 5, y - 3, 7, 6); c.fillStyle = '#8a8f96'; c.fillRect(x + 19, y - 3, 7, 6); c.fillStyle = '#d63a3a'; c.fillRect(x + 7, y - 1, 3, 2); }
    c.strokeStyle = '#c8733a'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(22, 17); c.lineTo(57, 17); c.moveTo(57, 63); c.lineTo(92, 63); c.stroke(); c.strokeStyle = '#2b2f35'; c.beginPath(); c.moveTo(37, 63); c.lineTo(72, 63); c.moveTo(72, 17); c.lineTo(107, 17); c.stroke();
    for (var n = 0; n < 50; n++) { c.fillStyle = R() < 0.5 ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.05)'; c.fillRect(8 + R() * 112, 8 + R() * 112, 2, 2); }
  }
  function tiRefinery(c) { c.save(); c.scale(0.5, 0.5); var R = rng(9841);
    metalBox(c, 10, 10, 236, 236, '#8f98a4', '#4c545e'); c.fillStyle = '#23272d'; c.fillRect(28, 28, 200, 200);
    c.fillStyle = '#1b1c1f'; c.beginPath(); c.arc(128, 128, 62, 0, 7); c.fill(); var g = c.createRadialGradient(118, 118, 6, 128, 128, 58); g.addColorStop(0, '#f4fbff'); g.addColorStop(0.35, '#9fd4ff'); g.addColorStop(0.75, '#3b6ea8'); g.addColorStop(1, '#22344e'); c.fillStyle = g; c.beginPath(); c.arc(128, 128, 56, 0, 7); c.fill();
    c.strokeStyle = '#5e6670'; c.lineWidth = 8; c.beginPath(); c.arc(128, 128, 66, 0, 7); c.stroke(); c.fillStyle = '#3a3f45'; for (var i = 0; i < 8; i++) { var a = i * Math.PI / 4; c.beginPath(); c.arc(128 + Math.cos(a) * 66, 128 + Math.sin(a) * 66, 5, 0, 7); c.fill(); }
    c.fillStyle = '#1b1c1f'; rrect(c, 22, 22, 60, 60, 8); c.fill(); c.fillStyle = '#5c6474'; rrect(c, 28, 28, 48, 48, 6); c.fill(); for (var k = 0; k < 16; k++) { c.fillStyle = ['#8a92a2', '#4c5462', '#a4acbc'][k % 3]; c.fillRect(32 + R() * 38, 32 + R() * 38, 6, 5); } // mena
    c.fillStyle = '#1b1c1f'; rrect(c, 174, 22, 60, 60, 8); c.fill(); c.fillStyle = '#2a2a2e'; rrect(c, 180, 28, 48, 48, 6); c.fill(); for (var k2 = 0; k2 < 10; k2++) { c.fillStyle = k2 % 2 ? '#141416' : '#3a3a40'; c.beginPath(); c.arc(186 + R() * 36, 34 + R() * 36, 5, 0, 7); c.fill(); } // carbón
    c.fillStyle = '#1b1c1f'; c.fillRect(70, 196, 116, 40); c.fillStyle = '#4a525c'; c.fillRect(74, 200, 108, 32);
    [[80, 204], [80, 216], [130, 204], [130, 216]].forEach(function (p2) { var g2 = c.createLinearGradient(0, p2[1], 0, p2[1] + 10); g2.addColorStop(0, '#eef4fc'); g2.addColorStop(1, '#7d8ba0'); c.fillStyle = g2; c.fillRect(p2[0], p2[1], 46, 10); c.fillStyle = 'rgba(150,200,255,0.5)'; c.fillRect(p2[0] + 3, p2[1] + 2, 40, 2); }); // barras
    bolts(c, 10, 10, 236, 236); c.restore(); }
  // refinería de carbón (2 x 2, a 256 px, vista desde arriba): losa de cemento con marco del material del nivel
  // (1 cobre, 2 hierro, 3 planchas de metal), horno de ladrillo al medio con su parrilla, tolva de troncos, chimenea y bandeja de carbón natural
  function coalKiln(c, lv) { var R = rng(6107 + lv), m = lv === 3 ? 'plancha' : lv === 2 ? 'hierro' : 'cobre';
    c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(14, 18, 240, 236); slabCem(c, 8, 8, 240, 240, 6101);
    // marco del material
    c.fillStyle = '#1b1c1f'; c.fillRect(14, 14, 228, 228); c.fillStyle = matGrad(c, 14, 14, 242, 242, m); c.fillRect(18, 18, 220, 220); c.fillStyle = '#2b2a28'; c.fillRect(36, 36, 184, 184); c.fillStyle = '#4a4744'; c.fillRect(40, 40, 176, 176);
    if (lv === 3) { c.strokeStyle = 'rgba(20,24,28,0.6)'; c.lineWidth = 2; [72, 128, 184].forEach(function (q) { c.beginPath(); c.moveTo(q, 18); c.lineTo(q, 36); c.moveTo(q, 220); c.lineTo(q, 238); c.moveTo(18, q); c.lineTo(36, q); c.moveTo(220, q); c.lineTo(238, q); c.stroke(); }); c.fillStyle = '#2a2e34'; for (var rv = 0; rv < 16; rv++) { var t2 = 26 + rv * 13.5; c.fillRect(t2, 25, 3, 3); c.fillRect(t2, 228, 3, 3); c.fillRect(25, t2, 3, 3); c.fillRect(228, t2, 3, 3); } }
    else if (lv === 2) { c.fillStyle = 'rgba(0,0,0,0.3)'; [[18, 18], [214, 18], [18, 214], [214, 214]].forEach(function (p) { c.fillRect(p[0], p[1], 24, 24); }); c.fillStyle = matGrad(c, 0, 0, 30, 30, 'hierro'); [[20, 20], [216, 20], [20, 216], [216, 216]].forEach(function (p) { c.fillRect(p[0], p[1], 20, 20); }); }
    else { c.fillStyle = 'rgba(255,220,180,0.25)'; c.fillRect(18, 18, 220, 3); c.fillRect(18, 18, 3, 220); }
    // horno de ladrillo al medio
    c.fillStyle = '#1b1c1f'; c.fillRect(70, 70, 116, 116); for (var by = 0; by < 7; by++) for (var bx = 0; bx < 5; bx++) { var ox = (by % 2) * 11; c.fillStyle = ['#7a3d28', '#8c4a30', '#6a3322'][(bx + by * 2) % 3]; c.fillRect(73 + bx * 22 + ox - (by % 2 ? 11 : 0), 73 + by * 16, 21, 15); }
    c.save(); c.beginPath(); c.rect(73, 73, 110, 110); c.clip(); c.restore(); c.fillStyle = '#1b1c1f'; c.fillRect(70, 70, 116, 4); c.fillRect(70, 182, 116, 4); c.fillRect(70, 70, 4, 116); c.fillRect(182, 70, 4, 116);
    // boca con la parrilla y las brasas
    c.fillStyle = '#121214'; c.fillRect(96, 96, 64, 64); c.fillStyle = '#3b1a10'; c.fillRect(100, 100, 56, 56);
    for (var e = 0; e < 26; e++) { c.fillStyle = ['#ff7a22', '#ffb040', '#c8401a', '#2a1a14'][e % 4]; c.fillRect(102 + R() * 48, 102 + R() * 48, 5, 4); }
    c.fillStyle = '#2a2c30'; for (var gb = 0; gb < 5; gb++) c.fillRect(100 + gb * 13, 98, 4, 60);
    // bandas del nivel 2 y 3 alrededor del horno
    if (lv >= 2) { c.fillStyle = '#1b1c1f'; c.fillRect(66, 92, 124, 10); c.fillRect(66, 154, 124, 10); c.fillStyle = matGrad(c, 66, 92, 190, 102, m); c.fillRect(68, 94, 120, 6); c.fillRect(68, 156, 120, 6); }
    // tolva de troncos (arriba a la izquierda)
    c.fillStyle = '#1b1c1f'; c.fillRect(22, 22, 62, 62); c.fillStyle = matGrad(c, 24, 24, 82, 82, m); c.fillRect(24, 24, 58, 58); c.fillStyle = '#3a2a1c'; c.fillRect(30, 30, 46, 46);
    [[31, 32, 40], [37, 43, 38], [31, 54, 44], [35, 65, 36]].forEach(function (L, li) { c.fillStyle = '#4a2e14'; c.fillRect(L[0], L[1], L[2], 10); c.fillStyle = li % 2 ? '#7a4f2a' : '#8a5a32'; c.fillRect(L[0] + 1, L[1] + 1, L[2] - 2, 7); c.fillStyle = 'rgba(40,24,10,0.5)'; c.fillRect(L[0] + 6, L[1] + 3, L[2] - 14, 1); c.fillRect(L[0] + 10, L[1] + 6, L[2] - 20, 1); c.fillStyle = '#d2aa78'; c.fillRect(L[0] + L[2] - 7, L[1] + 1, 6, 8); c.fillStyle = '#9a6a3a'; c.fillRect(L[0] + L[2] - 5, L[1] + 4, 2, 2); });
    // chimenea (arriba a la derecha) y su tubo al horno
    var cs = lv === 3 ? 50 : 44, cx0 = 230 - cs - 4; c.fillStyle = '#1b1c1f'; c.fillRect(150, 50, 50, 14); c.fillStyle = matGrad(c, 150, 50, 200, 64, m); c.fillRect(150, 52, 50, 10);
    c.fillStyle = '#1b1c1f'; c.fillRect(cx0 - 2, 24, cs + 4, cs + 4); c.fillStyle = matGrad(c, cx0, 26, cx0 + cs, 26 + cs, m); c.fillRect(cx0, 26, cs, cs); c.fillStyle = '#0c0c0e'; c.fillRect(cx0 + 9, 35, cs - 18, cs - 18); c.fillStyle = 'rgba(60,56,52,0.6)'; c.fillRect(cx0 + 12, 38, cs - 24, cs - 24);
    // bandeja de carbón natural (abajo a la derecha)
    c.fillStyle = '#1b1c1f'; c.fillRect(170, 170, 64, 64); c.fillStyle = matGrad(c, 172, 172, 232, 232, m); c.fillRect(172, 172, 60, 60); c.fillStyle = '#26211d'; c.fillRect(178, 178, 48, 48);
    for (var k = 0; k < 14; k++) { var px = 182 + R() * 38, py = 182 + R() * 38; c.fillStyle = '#1a1512'; c.fillRect(px, py, 8, 7); c.fillStyle = R() < 0.5 ? '#8a5a32' : '#e0d8cc'; c.fillRect(px + 2, py + 2, 2, 2); }
    // canaleta del horno a la bandeja
    c.fillStyle = '#1b1c1f'; c.fillRect(150, 186, 22, 12); c.fillStyle = matGrad(c, 150, 186, 172, 198, m); c.fillRect(150, 188, 22, 8);
    // panel de energía (abajo a la izquierda)
    c.fillStyle = '#1b1c1f'; c.fillRect(26, 190, 44, 34); c.fillStyle = '#3a3f45'; c.fillRect(28, 192, 40, 30); c.fillStyle = '#e2b52e'; c.fillRect(32, 196, 14, 10); c.fillStyle = '#1b1c1f'; c.beginPath(); c.moveTo(41, 197); c.lineTo(36, 202); c.lineTo(40, 202); c.lineTo(37, 206); c.lineTo(43, 200); c.lineTo(39, 200); c.fill(); c.fillStyle = '#4fd36a'; c.fillRect(52, 198, 10, 6);
  }
  // alijo (2 x 2, a 256 px, desde arriba): caja de acero con 4 cajones abiertos (ahí se ven los materiales que guarda),
  // vigas en cruz y una placa de aterrizaje al medio para el dron grande del alijo con dron
  function stash(c) { var R = rng(6301);
    c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(14, 18, 240, 236);
    c.fillStyle = '#1b1c1f'; c.fillRect(8, 8, 240, 240); c.fillStyle = matGrad(c, 8, 8, 248, 248, 'hierro'); c.fillRect(12, 12, 232, 232);
    c.fillStyle = '#5b6150'; c.fillRect(18, 18, 220, 220); for (var k = 0; k < 60; k++) { c.fillStyle = 'rgba(' + (R() < 0.5 ? '0,0,0' : '255,255,255') + ',0.06)'; c.fillRect(20 + R() * 214, 20 + R() * 214, 2 + R() * 4, 2); }
    // los 4 cajones
    [[20, 20], [140, 20], [20, 140], [140, 140]].forEach(function (p) { c.fillStyle = '#1b1c1f'; c.fillRect(p[0], p[1], 96, 96); c.fillStyle = '#2e3229'; c.fillRect(p[0] + 4, p[1] + 4, 88, 88); c.fillStyle = '#23261f'; c.fillRect(p[0] + 8, p[1] + 8, 80, 80);
      c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(p[0] + 8, p[1] + 8, 80, 8); c.fillStyle = 'rgba(255,255,255,0.08)'; c.fillRect(p[0] + 4, p[1] + 88, 88, 4); });
    // vigas en cruz con pernos
    c.fillStyle = '#1b1c1f'; c.fillRect(116, 12, 24, 232); c.fillRect(12, 116, 232, 24); c.fillStyle = matGrad(c, 116, 12, 140, 244, 'hierro'); c.fillRect(119, 14, 18, 228); c.fillRect(14, 119, 228, 18);
    c.fillStyle = '#2a2c30'; for (var b = 0; b < 8; b++) { c.fillRect(124, 22 + b * 30, 4, 4); c.fillRect(22 + b * 30, 124, 4, 4); }
    // esquinas con franjas de peligro
    [[12, 12], [222, 12], [12, 222], [222, 222]].forEach(function (p) { c.save(); c.beginPath(); c.rect(p[0], p[1], 22, 22); c.clip(); for (var i = -2; i < 6; i++) { c.fillStyle = i % 2 ? '#e2b52e' : '#1b1c1f'; c.beginPath(); c.moveTo(p[0] + i * 8, p[1] + 22); c.lineTo(p[0] + i * 8 + 8, p[1]); c.lineTo(p[0] + i * 8 + 16, p[1]); c.lineTo(p[0] + i * 8 + 8, p[1] + 22); c.fill(); } c.restore(); });
    // placa de aterrizaje
    c.fillStyle = '#1b1c1f'; c.fillRect(100, 100, 56, 56); c.fillStyle = '#4a4f45'; c.fillRect(104, 104, 48, 48); c.strokeStyle = '#e2b52e'; c.lineWidth = 4; c.strokeRect(110, 110, 36, 36); c.fillStyle = '#e2b52e'; c.fillRect(120, 118, 4, 20); c.fillRect(132, 118, 4, 20); c.fillRect(120, 126, 16, 4);
  }
  // refinería de aluminio (2 x 2, a 256 px, desde arriba): marco del material del nivel, dos filas de cubas de electrólisis
  // con el aluminio fundido (blanco azulado), barras de cobre que llevan la corriente, tolva de bauxita y bandeja de lingotes
  function aluSmelter(c, lv) { var R = rng(6201 + lv), m = lv === 3 ? 'plancha' : lv === 2 ? 'hierro' : 'cobre';
    c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(14, 18, 240, 236); slabCem(c, 8, 8, 240, 240, 6203);
    c.fillStyle = '#1b1c1f'; c.fillRect(14, 14, 228, 228); c.fillStyle = matGrad(c, 14, 14, 242, 242, m); c.fillRect(18, 18, 220, 220); c.fillStyle = '#2b2a28'; c.fillRect(36, 36, 184, 184); c.fillStyle = '#44484c'; c.fillRect(40, 40, 176, 176);
    if (lv === 3) { c.strokeStyle = 'rgba(20,24,28,0.6)'; c.lineWidth = 2; [72, 128, 184].forEach(function (q) { c.beginPath(); c.moveTo(q, 18); c.lineTo(q, 36); c.moveTo(q, 220); c.lineTo(q, 238); c.moveTo(18, q); c.lineTo(36, q); c.moveTo(220, q); c.lineTo(238, q); c.stroke(); }); c.fillStyle = '#2a2e34'; for (var rv = 0; rv < 16; rv++) { var t2 = 26 + rv * 13.5; c.fillRect(t2, 25, 3, 3); c.fillRect(t2, 228, 3, 3); c.fillRect(25, t2, 3, 3); c.fillRect(228, t2, 3, 3); } }
    else if (lv === 2) { c.fillStyle = 'rgba(0,0,0,0.3)'; [[18, 18], [214, 18], [18, 214], [214, 214]].forEach(function (p) { c.fillRect(p[0], p[1], 24, 24); }); c.fillStyle = matGrad(c, 0, 0, 30, 30, 'hierro'); [[20, 20], [216, 20], [20, 216], [216, 216]].forEach(function (p) { c.fillRect(p[0], p[1], 20, 20); }); }
    else { c.fillStyle = 'rgba(255,220,180,0.25)'; c.fillRect(18, 18, 220, 3); c.fillRect(18, 18, 3, 220); }
    // barras de cobre de la corriente (a lo largo, por arriba y por abajo de las cubas)
    c.fillStyle = '#1b1c1f'; c.fillRect(88, 76, 124, 12); c.fillRect(88, 168, 124, 12); c.fillStyle = matGrad(c, 88, 76, 212, 88, 'cobre'); c.fillRect(90, 78, 120, 8); c.fillRect(90, 170, 120, 8);
    // 2 filas de 3 cubas: borde de acero, costra gris y el aluminio fundido al medio
    for (var rw = 0; rw < 2; rw++) for (var cl = 0; cl < 3; cl++) { var x = 92 + cl * 40, y = 94 + rw * 38;
      c.fillStyle = '#1b1c1f'; c.fillRect(x, y, 36, 32); c.fillStyle = '#5c6470'; c.fillRect(x + 2, y + 2, 32, 28); c.fillStyle = '#3a3c40'; c.fillRect(x + 5, y + 5, 26, 22);
      var g = c.createRadialGradient(x + 16, y + 14, 2, x + 18, y + 16, 13); g.addColorStop(0, '#ffffff'); g.addColorStop(0.5, '#cfe4ff'); g.addColorStop(1, '#6f8aa8'); c.fillStyle = g; c.fillRect(x + 8, y + 8, 20, 16);
      c.fillStyle = '#2a2c30'; c.fillRect(x + 16, y - 4, 4, 8); c.fillRect(x + 16, y + 28, 4, 8); }
    // tolva de bauxita (arriba a la izquierda)
    c.fillStyle = '#1b1c1f'; c.fillRect(22, 22, 62, 62); c.fillStyle = matGrad(c, 24, 24, 82, 82, m); c.fillRect(24, 24, 58, 58); c.fillStyle = '#4a2a1c'; c.fillRect(30, 30, 46, 46);
    for (var k = 0; k < 22; k++) { c.fillStyle = ['#b0603a', '#8a4428', '#c98a5c', '#6a3420'][k % 4]; c.fillRect(32 + R() * 38, 32 + R() * 38, 7, 6); }
    // tubo de la tolva a las cubas
    c.fillStyle = '#1b1c1f'; c.fillRect(58, 84, 12, 34); c.fillRect(58, 112, 36, 12); c.fillStyle = matGrad(c, 58, 84, 70, 118, m); c.fillRect(60, 84, 8, 32); c.fillRect(60, 114, 32, 8);
    // bandeja de lingotes (abajo a la derecha)
    c.fillStyle = '#1b1c1f'; c.fillRect(170, 196, 64, 40); c.fillStyle = matGrad(c, 172, 198, 232, 234, m); c.fillRect(172, 198, 60, 36); c.fillStyle = '#2e3236'; c.fillRect(176, 202, 52, 28);
    [[180, 206], [180, 218], [204, 206], [204, 218]].forEach(function (p) { var g2 = c.createLinearGradient(0, p[1], 0, p[1] + 9); g2.addColorStop(0, '#f6f9fc'); g2.addColorStop(1, '#9aa4b0'); c.fillStyle = g2; c.fillRect(p[0], p[1], 20, 9); c.fillStyle = 'rgba(255,255,255,0.6)'; c.fillRect(p[0] + 2, p[1] + 1, 16, 2); });
    // transformador de energía (abajo a la izquierda) con aletas
    c.fillStyle = '#1b1c1f'; c.fillRect(24, 168, 54, 56); c.fillStyle = '#3a3f45'; c.fillRect(27, 171, 48, 50); c.fillStyle = '#596069'; for (var f = 0; f < 6; f++) c.fillRect(30 + f * 7.5, 174, 4, 30); c.fillStyle = '#e2b52e'; c.fillRect(32, 208, 14, 10); c.fillStyle = '#1b1c1f'; c.beginPath(); c.moveTo(41, 209); c.lineTo(36, 214); c.lineTo(40, 214); c.lineTo(37, 218); c.lineTo(43, 212); c.lineTo(39, 212); c.fill(); c.fillStyle = '#4fd36a'; c.fillRect(56, 210, 12, 6);
    // ventilación (arriba a la derecha)
    c.fillStyle = '#1b1c1f'; c.fillRect(176, 24, 56, 44); c.fillStyle = matGrad(c, 178, 26, 230, 66, m); c.fillRect(178, 26, 52, 40); c.fillStyle = '#16171a'; for (var v = 0; v < 5; v++) c.fillRect(184, 31 + v * 7, 40, 3);
  }
  // la torreta A-99 con el diseño que hizo Mewtty en el editor de piezas (capa base quieta; la capa que gira es la cabeza con el cañón largo)
  var TUR_DESIGN = 'EXP1.22..t16i9ilhui20c11hwi6i4i80t11i9gqhuiu0b01hthtimim0r01hvhviiii0o01i2i2i4i40c11i8hyi6i60l11iaici4i20f11i8gkhwi2cw11hxhvi2i2ct11i8iqhwi20k11i0ici0hziv1bihhyhwhy0h11hwiliaht0t11i8hkhwiu0t11iai2huhy0c11i7j1hyhw0';
  // piezas del diseño que retroceden con cada disparo: cañón delantero y freno de boca; tubo trasero, tubo grande de atrás y el cuadrado del fondo (el cilindro grande del medio queda quieto)
  var TUR_RECOIL = { 0: 1, 2: 1, 8: 1, 10: 1, 16: 1 };
  // torreta A-99 (base 2 x 2 a 256 px): losa con anillo de giro de acero, pernos y la caja de munición en una esquina; verde militar
  function turBase(c) { var R = rng(6401);
    c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(14, 18, 240, 236); slabCem(c, 8, 8, 240, 240, 6403);
    c.fillStyle = '#1b1c1f'; c.fillRect(20, 20, 216, 216); var g = c.createLinearGradient(20, 20, 236, 236); g.addColorStop(0, '#6a7650'); g.addColorStop(1, '#3e4730'); c.fillStyle = g; c.fillRect(24, 24, 208, 208);
    c.strokeStyle = 'rgba(20,24,16,0.5)'; c.lineWidth = 2; c.strokeRect(40, 40, 176, 176); [[24, 24], [196, 24], [24, 196], [196, 196]].forEach(function (p) { c.fillStyle = '#2a2c30'; c.fillRect(p[0] + 8, p[1] + 8, 6, 6); c.fillRect(p[0] + 22, p[1] + 8, 6, 6); c.fillRect(p[0] + 8, p[1] + 22, 6, 6); });
    c.fillStyle = '#1b1c1f'; c.beginPath(); c.arc(128, 128, 88, 0, 7); c.fill(); c.fillStyle = matGrad(c, 40, 40, 216, 216, 'hierro'); c.beginPath(); c.arc(128, 128, 84, 0, 7); c.fill(); c.fillStyle = '#26282c'; c.beginPath(); c.arc(128, 128, 70, 0, 7); c.fill();
    c.fillStyle = '#3a3d42'; for (var k = 0; k < 16; k++) { var a = k / 16 * Math.PI * 2; c.beginPath(); c.arc(128 + Math.cos(a) * 77, 128 + Math.sin(a) * 77, 3.5, 0, 7); c.fill(); }
    // caja de munición con la cinta de alimentación
    c.fillStyle = '#1b1c1f'; c.fillRect(178, 178, 52, 48); c.fillStyle = '#4f5a3a'; c.fillRect(181, 181, 46, 42); c.fillStyle = '#e2b52e'; c.fillRect(181, 214, 46, 5); c.fillStyle = '#2e3522'; c.fillRect(187, 187, 34, 22);
    c.fillStyle = '#1b1c1f'; c.fillRect(30, 200, 40, 22); c.fillStyle = '#e2b52e'; for (var s = 0; s < 4; s++) c.fillRect(33 + s * 9, 203, 5, 16); }
  // cabeza de la torreta (gira): blindaje verde militar con escotilla y mira, y el cañón largo de 20 mm corrido hacia la derecha
  function turHead(c) { var bx = 64 + 19;
    c.fillStyle = '#1b1c1f'; rrect(c, 28, 44, 72, 66, 12); c.fill(); var g = c.createLinearGradient(30, 46, 98, 108); g.addColorStop(0, '#7b8860'); g.addColorStop(0.5, '#5a6644'); g.addColorStop(1, '#3a4330'); c.fillStyle = g; rrect(c, 31, 47, 66, 60, 10); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.12)'; c.fillRect(34, 50, 60, 4); c.strokeStyle = 'rgba(20,24,16,0.55)'; c.lineWidth = 2; c.beginPath(); c.moveTo(34, 78); c.lineTo(94, 78); c.stroke();
    // escotilla y mira a la izquierda
    c.fillStyle = '#1b1c1f'; c.beginPath(); c.arc(50, 90, 11, 0, 7); c.fill(); c.fillStyle = '#4a5538'; c.beginPath(); c.arc(50, 90, 8, 0, 7); c.fill(); c.fillStyle = '#2a2c30'; c.fillRect(46, 89, 8, 2);
    c.fillStyle = '#1b1c1f'; c.fillRect(38, 54, 16, 14); c.fillStyle = '#26282c'; c.fillRect(40, 56, 12, 10); c.fillStyle = '#7fc8ff'; c.fillRect(42, 57, 8, 3);
    // cañón: montaje, tubo y freno de boca
    c.fillStyle = '#1b1c1f'; c.fillRect(bx - 11, 34, 22, 22); c.fillStyle = '#4a4f55'; c.fillRect(bx - 9, 36, 18, 18);
    c.fillStyle = '#1b1c1f'; c.fillRect(bx - 5, 2, 10, 40); var g2 = c.createLinearGradient(bx - 4, 0, bx + 4, 0); g2.addColorStop(0, '#3a3e44'); g2.addColorStop(0.5, '#9aa2ac'); g2.addColorStop(1, '#3a3e44'); c.fillStyle = g2; c.fillRect(bx - 3, 4, 6, 38);
    c.fillStyle = '#1b1c1f'; c.fillRect(bx - 7, 0, 14, 10); c.fillStyle = '#5c6268'; c.fillRect(bx - 5, 1, 10, 8); c.fillStyle = '#1b1c1f'; c.fillRect(bx - 6, 4, 12, 2); }
  // ensambladora de munición (3 x 3, a 256 px): mezcladora de pólvora, prensa de casquillos, línea de armado y cajas listas
  function ammoPlant(c) { var R = rng(6501);
    c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(10, 14, 244, 240); slabCem(c, 4, 4, 248, 248, 6503);
    c.fillStyle = '#1b1c1f'; c.fillRect(10, 10, 236, 236); c.fillStyle = matGrad(c, 10, 10, 246, 246, 'hierro'); c.fillRect(13, 13, 230, 230); c.fillStyle = '#3c4034'; c.fillRect(22, 22, 212, 212);
    // mezcladora de pólvora (arriba a la izquierda): tambor con azufre y carbón
    c.fillStyle = '#1b1c1f'; c.beginPath(); c.arc(68, 68, 40, 0, 7); c.fill(); c.fillStyle = '#6a6f74'; c.beginPath(); c.arc(68, 68, 36, 0, 7); c.fill(); c.fillStyle = '#2a2a2e'; c.beginPath(); c.arc(68, 68, 26, 0, 7); c.fill();
    for (var pv = 0; pv < 26; pv++) { var a = R() * 6.283, r = R() * 22; c.fillStyle = R() < 0.35 ? '#d8c44a' : '#141416'; c.fillRect(68 + Math.cos(a) * r - 1.5, 68 + Math.sin(a) * r - 1.5, 3, 3); }
    c.fillStyle = '#1b1c1f'; c.fillRect(64, 30, 8, 76); c.fillRect(30, 64, 76, 8); c.fillStyle = '#9aa2ac'; c.fillRect(66, 32, 4, 72); c.fillRect(32, 66, 72, 4);
    // prensa de casquillos (arriba a la derecha)
    c.fillStyle = '#1b1c1f'; c.fillRect(140, 28, 92, 72); c.fillStyle = '#4a5060'; c.fillRect(143, 31, 86, 66); c.fillStyle = '#26282c'; c.fillRect(160, 44, 52, 40); c.fillStyle = '#9aa2ac'; c.fillRect(170, 52, 32, 24); stripesRectA(c, 143, 31, 86, 8);
    for (var cs = 0; cs < 4; cs++) { c.fillStyle = '#1b1c1f'; c.beginPath(); c.arc(150 + cs * 6, 90, 3, 0, 7); c.fill(); }
    // línea de armado (al medio, de izquierda a derecha) con proyectiles
    c.fillStyle = '#1b1c1f'; c.fillRect(24, 118, 208, 30); c.fillStyle = '#2a2c30'; c.fillRect(26, 121, 204, 24); c.fillStyle = '#3a3d42'; for (var sl = 0; sl < 17; sl++) c.fillRect(30 + sl * 12, 122, 3, 22);
    for (var pr = 0; pr < 7; pr++) { var px = 40 + pr * 26; c.fillStyle = '#1b1c1f'; c.fillRect(px - 2, 126, 20, 14); c.fillStyle = '#8a9098'; c.fillRect(px, 128, 12, 10); c.fillStyle = '#c8733a'; c.fillRect(px + 12, 129, 5, 8); }
    // brazos de armado
    [[90, 106], [160, 106]].forEach(function (p) { c.fillStyle = '#1b1c1f'; c.fillRect(p[0] - 9, p[1] - 9, 18, 18); c.fillStyle = '#e2b52e'; c.fillRect(p[0] - 6, p[1] - 6, 12, 12); c.fillStyle = '#1b1c1f'; c.fillRect(p[0] - 2, p[1], 4, 22); });
    // cajas listas (abajo) en pilas
    for (var bx2 = 0; bx2 < 3; bx2++) for (var by2 = 0; by2 < 2; by2++) { var x0 = 120 + bx2 * 36, y0 = 166 + by2 * 32; c.fillStyle = '#1b1c1f'; c.fillRect(x0, y0, 32, 28); c.fillStyle = '#4f5a3a'; c.fillRect(x0 + 2, y0 + 2, 28, 24); c.fillStyle = '#e2b52e'; c.fillRect(x0 + 2, y0 + 20, 28, 4); c.fillStyle = '#2e3522'; c.fillRect(x0 + 6, y0 + 6, 20, 10); }
    // panel de energía y tolvas de entrada (abajo a la izquierda)
    c.fillStyle = '#1b1c1f'; c.fillRect(28, 166, 46, 34); c.fillStyle = '#3a3f45'; c.fillRect(30, 168, 42, 30); c.fillStyle = '#e2b52e'; c.fillRect(34, 172, 14, 10); c.fillStyle = '#4fd36a'; c.fillRect(54, 174, 12, 6);
    [[28, 206, '#c8733a'], [56, 206, '#8a9098'], [84, 206, '#d8c44a']].forEach(function (p) { c.fillStyle = '#1b1c1f'; c.fillRect(p[0], p[1], 24, 26); c.fillStyle = '#5c6268'; c.fillRect(p[0] + 2, p[1] + 2, 20, 22); c.fillStyle = p[2]; c.fillRect(p[0] + 6, p[1] + 6, 12, 12); });
  }
  function stripesRectA(c, x, y, w, h) { c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); for (var i = -2; i < w / 8 + 2; i++) { c.fillStyle = i % 2 ? '#e2b52e' : '#1b1c1f'; c.beginPath(); c.moveTo(x + i * 8, y + h); c.lineTo(x + i * 8 + 8, y); c.lineTo(x + i * 8 + 16, y); c.lineTo(x + i * 8 + 8, y + h); c.fill(); } c.restore(); }
  // ---- V0.7.21: plataforma de lanzamiento 5 x 5 y cohetes (vista desde arriba, a 256 px) ----
  // con la torre al este: entrada de objetos (flecha verde), salida de cajas (flecha naranja) y gasolina (marca amarilla), al pie de la torre
  // estación de drones ayudantes (4 x 4, celda grande): losa de cemento con marco de metal, 4 plataformas de carga,
  // pasarelas en cruz con cables y una caseta de control al medio. Vista desde arriba, todo en bloques.
  // fábrica de armamento 8 x 8 (64 por casilla): dos camas de impresión, una al lado de la otra (izquierda la base, derecha la parte que gira), y los rieles de la grúa puente arriba y abajo
  function armsFactory(c, col) {
    col = col || '#8dff9e'; var S = 512;
    c.fillStyle = '#1b1e22'; c.fillRect(0, 0, S, S);
    c.fillStyle = '#7b8189'; c.fillRect(4, 4, S - 8, S - 8);
    for (var yy = 8; yy < S - 6; yy += 8) for (var xx = 8 + ((yy / 8 | 0) % 2) * 4; xx < S - 8; xx += 8) { c.fillStyle = 'rgba(255,255,255,0.15)'; c.fillRect(xx, yy, 3, 2); }
    function bed(x0, y0, w, h) { c.fillStyle = '#121417'; c.fillRect(x0, y0, w, h); c.fillStyle = '#2a2f35'; c.fillRect(x0 + 4, y0 + 4, w - 8, h - 8); c.strokeStyle = 'rgba(255,255,255,0.06)'; c.lineWidth = 1; for (var g = x0 + 4; g <= x0 + w - 4; g += 16) { c.beginPath(); c.moveTo(g + 0.5, y0 + 4); c.lineTo(g + 0.5, y0 + h - 4); c.stroke(); } for (g = y0 + 4; g <= y0 + h - 4; g += 16) { c.beginPath(); c.moveTo(x0 + 4, g + 0.5); c.lineTo(x0 + w - 4, g + 0.5); c.stroke(); }
      c.fillStyle = col; [[x0 + 4, y0 + 4, 1, 1], [x0 + w - 4, y0 + 4, -1, 1], [x0 + 4, y0 + h - 4, 1, -1], [x0 + w - 4, y0 + h - 4, -1, -1]].forEach(function (k) { c.fillRect(k[0] - (k[2] < 0 ? 24 : 0), k[1] - (k[3] < 0 ? 4 : 0), 24, 4); c.fillRect(k[0] - (k[2] < 0 ? 4 : 0), k[1] - (k[3] < 0 ? 24 : 0), 4, 24); }); }
    bed(22, 28, 228, 456); bed(262, 28, 228, 456);
    // pared baja entre las dos camas, con franja de peligro
    c.fillStyle = '#1b1e22'; c.fillRect(250, 28, 12, 456); c.save(); c.beginPath(); c.rect(252, 28, 8, 456); c.clip(); c.fillStyle = '#e2b52e'; c.fillRect(252, 28, 8, 456); c.fillStyle = '#1b1e22'; for (var s0 = 0; s0 < 460; s0 += 14) { c.beginPath(); c.moveTo(252, 28 + s0); c.lineTo(260, 35 + s0); c.lineTo(260, 42 + s0); c.lineTo(252, 35 + s0); c.fill(); } c.restore();
    // rieles de la grúa puente (arriba y abajo, de lado a lado)
    [6, 488].forEach(function (y) { c.fillStyle = '#1b1e22'; c.fillRect(4, y, S - 8, 18); c.fillStyle = '#9aa1aa'; c.fillRect(6, y + 3, S - 12, 12); c.fillStyle = '#c3c9d0'; c.fillRect(6, y + 3, S - 12, 3); c.fillStyle = '#3d4248'; for (var x = 16; x < S - 10; x += 24) c.fillRect(x, y + 7, 4, 4); });
    // guías: en la cama de la base, el círculo y el cuadro; en la otra, el contorno de la parte que gira
    c.save(); c.setLineDash([8, 8]); c.strokeStyle = 'rgba(226,181,46,0.45)'; c.lineWidth = 3; c.beginPath(); c.arc(144, 320, 60, 0, Math.PI * 2); c.stroke(); c.strokeRect(80, 256, 128, 128);
    c.beginPath(); c.moveTo(376, 64); c.lineTo(376, 456); c.stroke(); c.strokeRect(314, 280, 108, 100); c.restore();
    // caseta de control (arriba a la izquierda) y tolva de materiales (abajo a la izquierda)
    c.fillStyle = '#1b1e22'; c.fillRect(32, 38, 64, 46); c.fillStyle = '#9aa1aa'; c.fillRect(35, 41, 58, 40); c.fillStyle = '#b7bec6'; c.fillRect(35, 41, 58, 5);
    c.fillStyle = '#26303a'; c.fillRect(40, 52, 30, 18); c.fillStyle = col; c.fillRect(42, 54, 26, 3); c.fillStyle = '#e2b52e'; c.fillRect(76, 52, 8, 8); c.fillStyle = '#d24b3a'; c.fillRect(76, 63, 8, 8);
    c.fillStyle = '#1b1e22'; c.fillRect(32, 424, 52, 52); c.fillStyle = '#5d636b'; c.fillRect(35, 427, 46, 46); c.fillStyle = '#2b2f34'; c.beginPath(); c.moveTo(41, 435); c.lineTo(75, 435); c.lineTo(65, 465); c.lineTo(51, 465); c.closePath(); c.fill();
    c.save(); c.beginPath(); c.rect(35, 427, 46, 6); c.clip(); c.fillStyle = '#e2b52e'; c.fillRect(35, 427, 46, 6); c.fillStyle = '#1b1e22'; for (var s = -10; s < 52; s += 9) { c.beginPath(); c.moveTo(35 + s, 427); c.lineTo(40 + s, 427); c.lineTo(46 + s, 433); c.lineTo(41 + s, 433); c.fill(); } c.restore();
    c.fillStyle = '#2a2e33'; for (var b = 40; b < S - 30; b += 64) { c.fillRect(b, 2, 4, 3); c.fillRect(b, S - 5, 4, 3); }
  }
  // estación de drones mejorada: marco de planchas de metal oscuras con remaches y procesadores junto a la caseta
  function stationPlates(c) { var k = MAT_COL.plancha; c.fillStyle = '#121418'; c.fillRect(0, 0, 256, 12); c.fillRect(0, 244, 256, 12); c.fillRect(0, 0, 12, 256); c.fillRect(244, 0, 12, 256);
    c.fillStyle = matGrad(c, 0, 0, 256, 256, 'plancha'); c.fillRect(2, 2, 252, 9); c.fillRect(2, 245, 252, 9); c.fillRect(2, 2, 9, 252); c.fillRect(245, 2, 9, 252); c.fillStyle = k[2]; c.fillRect(2, 2, 252, 2); c.fillRect(2, 2, 2, 252);
    c.fillStyle = k[0]; for (var q = 20; q < 240; q += 18) { c.fillRect(q, 5, 3, 3); c.fillRect(q, 248, 3, 3); c.fillRect(5, q, 3, 3); c.fillRect(248, q, 3, 3); }
    [[92, 98], [92, 146], [154, 98], [154, 146]].forEach(function (p) { c.fillStyle = '#121418'; c.fillRect(p[0] - 8, p[1] - 8, 16, 16); c.fillStyle = '#1f6b3a'; c.fillRect(p[0] - 6, p[1] - 6, 12, 12); c.fillStyle = '#c9a43a'; for (var i = -5; i <= 5; i += 3) { c.fillRect(p[0] + i, p[1] - 9, 1.5, 2); c.fillRect(p[0] + i, p[1] + 7, 1.5, 2); } c.fillStyle = '#0d2e1a'; c.fillRect(p[0] - 3, p[1] - 3, 6, 6); }); }
  function droneStation(c, col) {
    var R = rng(4417), Q = 64; col = col || '#8dff9e';
    c.fillStyle = '#1b1e22'; c.fillRect(0, 0, 256, 256);
    c.fillStyle = '#b9b4aa'; c.fillRect(6, 6, 244, 244); // losa de cemento
    for (var i = 0; i < 260; i++) { c.fillStyle = 'rgba(0,0,0,' + (0.03 + R() * 0.05) + ')'; c.fillRect(6 + R() * 240, 6 + R() * 240, 2 + R() * 3, 2 + R() * 3); }
    c.strokeStyle = 'rgba(0,0,0,0.18)'; c.lineWidth = 2; c.beginPath(); c.moveTo(128, 6); c.lineTo(128, 250); c.moveTo(6, 128); c.lineTo(250, 128); c.stroke();
    // marco de metal con franjas de peligro en las esquinas
    c.fillStyle = '#5d636b'; c.fillRect(6, 6, 244, 8); c.fillRect(6, 242, 244, 8); c.fillRect(6, 6, 8, 244); c.fillRect(242, 6, 8, 244);
    [[6, 6], [218, 6], [6, 218], [218, 218]].forEach(function (p) { c.save(); c.beginPath(); c.rect(p[0], p[1], 32, 32); c.clip(); c.fillStyle = '#e2b52e'; c.fillRect(p[0], p[1], 32, 32); c.fillStyle = '#1b1e22'; for (var k = -40; k < 40; k += 10) { c.beginPath(); c.moveTo(p[0] + k, p[1]); c.lineTo(p[0] + k + 5, p[1]); c.lineTo(p[0] + k + 37, p[1] + 32); c.lineTo(p[0] + k + 32, p[1] + 32); c.fill(); } c.restore(); c.fillStyle = '#b9b4aa'; c.fillRect(p[0] + 8, p[1] + 8, 24, 24); });
    // pasarelas de metal en cruz
    function tread(x, y, w, h) { c.fillStyle = '#6f757d'; c.fillRect(x, y, w, h); c.fillStyle = '#8a9099'; for (var yy = y + 3; yy < y + h - 2; yy += 7) for (var xx = x + 3 + ((yy / 7 | 0) % 2) * 3; xx < x + w - 3; xx += 7) c.fillRect(xx, yy, 3, 2); c.strokeStyle = '#3d4248'; c.lineWidth = 2; c.strokeRect(x + 1, y + 1, w - 2, h - 2); }
    tread(116, 14, 24, 228); tread(14, 116, 228, 24);
    // plataformas de carga: placa oscura, borde con el color de la facción, placa amarilla de carga al medio
    [[Q, Q], [Q * 3, Q], [Q, Q * 3], [Q * 3, Q * 3]].forEach(function (p, n) {
      var x = p[0], y = p[1];
      c.fillStyle = '#1b1e22'; c.fillRect(x - 44, y - 44, 88, 88); c.fillStyle = '#3a3f46'; c.fillRect(x - 40, y - 40, 80, 80);
      c.fillStyle = '#454b53'; for (var a = 0; a < 4; a++) for (var b = 0; b < 4; b++) if ((a + b) % 2) c.fillRect(x - 40 + a * 20, y - 40 + b * 20, 20, 20);
      c.fillStyle = col; [[-40, -40, 1, 1], [40, -40, -1, 1], [-40, 40, 1, -1], [40, 40, -1, -1]].forEach(function (k) { c.fillRect(x + k[0] - (k[2] < 0 ? 18 : 0), y + k[1] - (k[3] < 0 ? 4 : 0), 18, 4); c.fillRect(x + k[0] - (k[2] < 0 ? 4 : 0), y + k[1] - (k[3] < 0 ? 18 : 0), 4, 18); });
      c.fillStyle = '#1b1e22'; c.fillRect(x - 17, y - 17, 34, 34); c.fillStyle = '#e2b52e'; c.fillRect(x - 14, y - 14, 28, 28); c.fillStyle = '#1b1e22'; c.fillRect(x - 10, y - 2, 20, 4); c.fillRect(x - 2, y - 10, 4, 20);
      // número de la plataforma con rayitas
      c.fillStyle = 'rgba(255,255,255,0.75)'; for (var m = 0; m <= n; m++) c.fillRect(x - 34 + m * 6, y + 30, 3, 6);
    });
    // cables de la caseta a cada plataforma
    c.strokeStyle = '#111316'; c.lineWidth = 3; c.beginPath(); [[Q, Q], [Q * 3, Q], [Q, Q * 3], [Q * 3, Q * 3]].forEach(function (p) { c.moveTo(128 + Math.sign(p[0] - 128) * 18, 128 + Math.sign(p[1] - 128) * 18); c.lineTo(p[0] - Math.sign(p[0] - 128) * 20, p[1] - Math.sign(p[1] - 128) * 20); }); c.stroke();
    // caseta de control: techo de placas con rejillas, antena y luz con el color de la facción
    c.fillStyle = '#1b1e22'; c.fillRect(104, 104, 48, 48); c.fillStyle = '#9aa1aa'; c.fillRect(107, 107, 42, 42); c.fillStyle = '#b7bec6'; c.fillRect(107, 107, 42, 6);
    c.fillStyle = '#2b3036'; for (var v = 0; v < 4; v++) c.fillRect(112, 118 + v * 6, 20, 3);
    c.fillStyle = '#1b1e22'; c.fillRect(136, 118, 10, 22); c.fillStyle = col; c.fillRect(138, 120, 6, 6); c.fillStyle = '#e2b52e'; c.fillRect(138, 130, 6, 6);
    c.fillStyle = '#1b1e22'; c.beginPath(); c.arc(141, 112, 4, 0, 7); c.fill();
    // luces en el marco
    [[24, 128], [232, 128], [128, 24], [128, 232]].forEach(function (p) { c.fillStyle = '#1b1e22'; c.fillRect(p[0] - 5, p[1] - 5, 10, 10); c.fillStyle = col; c.fillRect(p[0] - 3, p[1] - 3, 6, 6); });
  }
  function padSlab(c) { var R = rng(7311), T = 51.2;
    c.fillStyle = '#1b1c1f'; c.fillRect(0, 0, 256, 256); var g = c.createLinearGradient(0, 0, 256, 256); g.addColorStop(0, '#c9c6bf'); g.addColorStop(1, '#a9a59d'); c.fillStyle = g; c.fillRect(3, 3, 250, 250);
    for (var n = 0; n < 900; n++) { c.fillStyle = R() < 0.5 ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.07)'; c.fillRect(3 + R() * 248, 3 + R() * 248, 2, 1); }
    c.strokeStyle = 'rgba(0,0,0,0.18)'; c.lineWidth = 1.5; for (var i = 1; i < 5; i++) { c.beginPath(); c.moveTo(i * T, 3); c.lineTo(i * T, 253); c.stroke(); c.beginPath(); c.moveTo(3, i * T); c.lineTo(253, i * T); c.stroke(); }
    // franjas de peligro en el borde
    c.save(); c.beginPath(); c.rect(3, 3, 250, 250); c.rect(11, 11, 234, 234); c.clip('evenodd'); for (var k = -30; k < 60; k++) { c.fillStyle = k % 2 ? '#e2b52e' : '#1b1c1f'; c.beginPath(); c.moveTo(k * 9, 0); c.lineTo(k * 9 + 9, 0); c.lineTo(k * 9 - 247, 256); c.lineTo(k * 9 - 256, 256); c.fill(); } c.restore();
    // foso de llamas con aro de acero y 4 sujetadores
    var cx = 102.4, cy = 128; var bg = c.createRadialGradient(cx, cy, 10, cx, cy, 92); bg.addColorStop(0, '#2a2622'); bg.addColorStop(0.55, '#4a443c'); bg.addColorStop(1, 'rgba(90,84,76,0)'); c.fillStyle = bg; c.beginPath(); c.arc(cx, cy, 92, 0, 7); c.fill();
    c.fillStyle = '#1b1c1f'; c.beginPath(); c.arc(cx, cy, 62, 0, 7); c.fill(); c.fillStyle = '#8f98a4'; c.beginPath(); c.arc(cx, cy, 58, 0, 7); c.fill(); c.fillStyle = '#23272d'; c.beginPath(); c.arc(cx, cy, 46, 0, 7); c.fill();
    c.fillStyle = '#111214'; for (var j = 0; j < 6; j++) c.fillRect(cx - 40 + j * 14, cy - 34, 8, 68);
    c.fillStyle = '#3a3f45'; for (var q = 0; q < 12; q++) { var a = q * Math.PI / 6; c.beginPath(); c.arc(cx + Math.cos(a) * 52, cy + Math.sin(a) * 52, 2.6, 0, 7); c.fill(); }
    for (var m = 0; m < 4; m++) { c.save(); c.translate(cx, cy); c.rotate(m * Math.PI / 2 + Math.PI / 4); c.fillStyle = '#1b1c1f'; c.fillRect(54, -9, 22, 18); c.fillStyle = '#e2b52e'; c.fillRect(57, -6, 16, 12); c.fillStyle = '#1b1c1f'; c.fillRect(63, -6, 4, 12); c.restore(); }
    // torre de servicio: estructura de placas de metal con el ascensor al medio
    c.fillStyle = '#1b1c1f'; c.fillRect(203, 8, 47, 240); c.fillStyle = '#6d7680'; c.fillRect(206, 11, 41, 234);
    c.strokeStyle = '#3d444c'; c.lineWidth = 3; for (var y = 11; y < 240; y += 26) { c.beginPath(); c.moveTo(206, y); c.lineTo(247, y + 26); c.moveTo(247, y); c.lineTo(206, y + 26); c.stroke(); }
    c.fillStyle = '#9aa3ae'; c.fillRect(206, 11, 4, 234); c.fillRect(243, 11, 4, 234);
    c.fillStyle = '#1b1c1f'; c.fillRect(209, 104, 35, 48); c.fillStyle = '#4a525c'; c.fillRect(212, 107, 29, 42); c.fillStyle = '#c9d0d8'; c.fillRect(214, 107, 3, 42); c.fillRect(236, 107, 3, 42); // hueco del ascensor
    // marcas de entrada y salida (al borde de afuera)
    function arrow(y, col, dir) { c.save(); c.translate(236, y); c.fillStyle = '#1b1c1f'; c.beginPath(); c.moveTo(dir * -14, -12); c.lineTo(dir * 8, 0); c.lineTo(dir * -14, 12); c.fill(); c.fillStyle = col; c.beginPath(); c.moveTo(dir * -10, -8); c.lineTo(dir * 4, 0); c.lineTo(dir * -10, 8); c.fill(); c.restore(); }
    arrow(76.8, '#5ed36a', -1); arrow(128, '#ff9a3c', 1);
    c.fillStyle = '#1b1c1f'; c.beginPath(); c.arc(234, 179, 13, 0, 7); c.fill(); c.fillStyle = '#e2b52e'; c.beginPath(); c.arc(234, 179, 10, 0, 7); c.fill(); c.fillStyle = '#1b1c1f'; c.fillRect(229, 173, 10, 12); c.fillStyle = '#e2b52e'; c.fillRect(232, 176, 4, 6); // boca de gasolina
  }
  function rocketS(c, col) { // pequeño: de hierro con bandas de cobre, 3 aletas
    c.save(); c.translate(128, 128); for (var i = 0; i < 3; i++) { c.save(); c.rotate(i * Math.PI * 2 / 3); c.fillStyle = '#1b1c1f'; c.fillRect(-9, 40, 18, 56); c.fillStyle = '#6d7279'; c.fillRect(-6, 42, 12, 52); c.fillStyle = '#c87a45'; c.fillRect(-6, 86, 12, 8); c.restore(); }
    c.fillStyle = '#1b1c1f'; c.beginPath(); c.arc(0, 0, 54, 0, 7); c.fill(); var g = c.createRadialGradient(-16, -16, 6, 0, 0, 52); g.addColorStop(0, '#f4f6f8'); g.addColorStop(0.65, '#b9bec5'); g.addColorStop(1, '#6d7279'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 50, 0, 7); c.fill();
    c.strokeStyle = '#c87a45'; c.lineWidth = 7; c.beginPath(); c.arc(0, 0, 40, 0, 7); c.stroke(); c.strokeStyle = col || '#8dff9e'; c.lineWidth = 4; c.beginPath(); c.arc(0, 0, 30, 0, 7); c.stroke();
    var n = c.createRadialGradient(-5, -5, 1, 0, 0, 18); n.addColorStop(0, '#ffd9b0'); n.addColorStop(1, '#a0562a'); c.fillStyle = n; c.beginPath(); c.arc(0, 0, 17, 0, 7); c.fill(); c.restore(); }
  function rocketM(c, col) { // mediano: placas de metal, dos etapas, 4 aletas
    c.save(); c.translate(128, 128); for (var i = 0; i < 4; i++) { c.save(); c.rotate(i * Math.PI / 2 + Math.PI / 4); c.fillStyle = '#1b1c1f'; c.fillRect(-10, 50, 20, 66); c.fillStyle = '#9aa3ae'; c.fillRect(-7, 52, 14, 62); c.fillStyle = '#5c646e'; c.fillRect(-7, 52, 3, 62); c.restore(); }
    c.fillStyle = '#1b1c1f'; c.beginPath(); c.arc(0, 0, 70, 0, 7); c.fill(); var g = c.createRadialGradient(-20, -20, 8, 0, 0, 68); g.addColorStop(0, '#eef2f6'); g.addColorStop(0.6, '#b4bcc6'); g.addColorStop(1, '#5e6670'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 66, 0, 7); c.fill();
    c.strokeStyle = 'rgba(40,46,54,0.6)'; c.lineWidth = 2; for (var j = 0; j < 8; j++) { var a = j * Math.PI / 4; c.beginPath(); c.moveTo(Math.cos(a) * 24, Math.sin(a) * 24); c.lineTo(Math.cos(a) * 66, Math.sin(a) * 66); c.stroke(); }
    c.strokeStyle = '#2a2f37'; c.lineWidth = 6; c.beginPath(); c.arc(0, 0, 48, 0, 7); c.stroke(); c.strokeStyle = col || '#8dff9e'; c.lineWidth = 5; c.beginPath(); c.arc(0, 0, 57, 0, 7); c.stroke();
    c.fillStyle = '#3a3f45'; for (var q = 0; q < 16; q++) { var b = q * Math.PI / 8; c.beginPath(); c.arc(Math.cos(b) * 40, Math.sin(b) * 40, 2.4, 0, 7); c.fill(); }
    var n = c.createRadialGradient(-6, -6, 1, 0, 0, 24); n.addColorStop(0, '#ffffff'); n.addColorStop(1, '#8a929c'); c.fillStyle = n; c.beginPath(); c.arc(0, 0, 22, 0, 7); c.fill(); c.restore(); }
  function rocketL(c, col) { // grande: titanio, etapa central con 2 propulsores a los lados y 4 aletas
    c.save(); c.translate(128, 128); for (var i = 0; i < 4; i++) { c.save(); c.rotate(i * Math.PI / 2); c.fillStyle = '#1b1c1f'; c.fillRect(-9, 56, 18, 60); c.fillStyle = '#b9c6d8'; c.fillRect(-6, 58, 12, 56); c.restore(); }
    [-1, 1].forEach(function (sd) { c.fillStyle = '#1b1c1f'; c.beginPath(); c.arc(sd * 78, 0, 32, 0, 7); c.fill(); var gb = c.createRadialGradient(sd * 78 - 10, -10, 3, sd * 78, 0, 30); gb.addColorStop(0, '#f4f8fc'); gb.addColorStop(1, '#7d8ba0'); c.fillStyle = gb; c.beginPath(); c.arc(sd * 78, 0, 28, 0, 7); c.fill(); c.fillStyle = '#4a566a'; c.beginPath(); c.arc(sd * 78, 0, 12, 0, 7); c.fill(); c.fillStyle = '#e8eef6'; c.beginPath(); c.arc(sd * 78 - 3, -3, 8, 0, 7); c.fill(); });
    c.fillStyle = '#1b1c1f'; c.beginPath(); c.arc(0, 0, 62, 0, 7); c.fill(); var g = c.createRadialGradient(-18, -18, 6, 0, 0, 60); g.addColorStop(0, '#f6faff'); g.addColorStop(0.55, '#c3cfdf'); g.addColorStop(1, '#6e7c92'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 58, 0, 7); c.fill();
    c.strokeStyle = 'rgba(120,170,230,0.45)'; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, 50, -2.4, -0.6); c.stroke();
    c.strokeStyle = '#2a2f37'; c.lineWidth = 5; c.beginPath(); c.arc(0, 0, 42, 0, 7); c.stroke(); c.strokeStyle = col || '#8dff9e'; c.lineWidth = 5; c.beginPath(); c.arc(0, 0, 32, 0, 7); c.stroke();
    var n = c.createRadialGradient(-5, -5, 1, 0, 0, 20); n.addColorStop(0, '#ffffff'); n.addColorStop(1, '#9fb0c8'); c.fillStyle = n; c.beginPath(); c.arc(0, 0, 19, 0, 7); c.fill(); c.restore(); }
  // brazo de servicio de la torre al cohete: viga de placas con pasarela
  function padArm(c) { c.fillStyle = '#1b1c1f'; c.fillRect(0, 38, 128, 52); c.fillStyle = '#7d858f'; c.fillRect(0, 42, 128, 44); c.fillStyle = '#4a525c'; c.fillRect(0, 60, 128, 8); c.strokeStyle = '#3d444c'; c.lineWidth = 2; for (var x = 0; x < 128; x += 16) { c.beginPath(); c.moveTo(x, 42); c.lineTo(x + 16, 86); c.stroke(); } c.fillStyle = '#e2b52e'; c.fillRect(0, 42, 128, 3); c.fillRect(0, 83, 128, 3); }
  // un ícono suelto (para el menú de construcción)
  var ICONS = { ctEnv: function (c) { czFloor(c, 1, false); c.save(); c.translate(0, 0); containerTop(c); c.restore(); c.fillStyle = '#5a9eff'; c.fillRect(4, 20, 120, 5); c.fillRect(4, 103, 120, 5); }, ctRec: function (c) { czFloor(c, 1, false); containerTop(c); c.fillStyle = '#66e080'; c.fillRect(4, 20, 120, 5); c.fillRect(4, 103, 120, 5); },
    nucleoC: function (c, col) { c.save(); c.scale(128 / 256, 128 / 256); coreBody(c, 2, col); c.restore(); c.fillStyle = 'rgba(10,12,14,0.85)'; c.fillRect(84, 4, 40, 40); c.fillStyle = '#ffd54a'; c.beginPath(); for (var i = 0; i < 10; i++) { var r = i % 2 ? 7 : 16, a = -Math.PI / 2 + i * Math.PI / 5; c.lineTo(104 + Math.cos(a) * r, 24 + Math.sin(a) * r); } c.closePath(); c.fill(); }, // V0.7.28: ícono del núcleo central (con estrella)
    nucleoS: function (c, col) { c.save(); c.scale(128 / 192, 128 / 192); coreBody(c, 1, col); c.restore(); },
    nucleoP: function (c, col) { c.save(); c.scale(0.5, 0.5); pcBody(c, col); c.restore(); }, pilarT: function (c) { c.fillStyle = '#2a5a7a'; c.fillRect(0, 0, 128, 128); c.save(); c.scale(0.5, 0.5); tiColumn(c); c.restore(); c.save(); c.translate(32, 32); c.scale(0.5, 0.5); tiPillar(c); c.restore(); }, pisoT: function (c) { c.fillStyle = '#2a5a7a'; c.fillRect(0, 0, 128, 128); c.save(); c.translate(12, 12); c.scale(0.81, 0.81); tiDeck(c); c.restore(); c.save(); c.translate(44, 44); c.scale(0.31, 0.31); tiPillar(c); c.restore(); },
    borde: function (c) { c.fillStyle = '#2a5a7a'; c.fillRect(0, 0, 128, 128); c.fillStyle = 'rgba(220,240,255,0.35)'; c.fillRect(14, 30, 100, 68); c.save(); c.translate(20, 36); c.scale(0.25, 0.44); pierTile(c); c.restore(); c.save(); c.translate(52, 36); c.scale(0.25, 0.44); pierTile(c); c.restore(); c.save(); c.translate(84, 36); c.scale(0.25, 0.44); pierTile(c); c.restore(); },
    gasMuelle: function (c) { pierTile(c); c.fillStyle = '#2a5a7a'; c.fillRect(0, 96, 128, 32); c.fillStyle = '#f2c230'; c.fillRect(20, 14, 88, 78); c.fillStyle = '#4c5156'; c.fillRect(27, 21, 74, 64); c.fillStyle = '#b8241e'; c.fillRect(40, 26, 48, 36); c.fillStyle = '#dc3a2e'; c.fillRect(46, 32, 36, 24); c.fillStyle = '#f4f4ea'; c.fillRect(70, 34, 8, 8); c.fillStyle = '#141416'; c.beginPath(); c.arc(64, 74, 12, 0, Math.PI * 2); c.fill(); c.fillStyle = '#4c5156'; c.beginPath(); c.arc(64, 74, 6, 0, Math.PI * 2); c.fill(); c.strokeStyle = '#141416'; c.lineWidth = 5; c.beginPath(); c.moveTo(64, 86); c.quadraticCurveTo(64, 104, 84, 112); c.stroke(); },
    muelle: function (c) { pierTile(c); c.fillStyle = '#2a5a7a'; c.fillRect(0, 96, 128, 32); c.save(); c.translate(0, 84); c.scale(1, 0.1); stripesRect(c, 0, 0, 128, 128, 40); c.restore(); c.save(); c.translate(48, 40); c.scale(0.25, 0.25); bollard(c); c.restore(); },
    pluma: function (c) { c.save(); c.scale(0.6, 0.6); plumaBase(c); c.restore(); c.save(); c.translate(40, 30); c.scale(0.7, 0.35); plumaArm(c); c.restore(); c.save(); c.translate(30, 18); c.scale(0.3, 0.3); plumaCab(c); c.restore(); },
    astillero: function (c) { dockWall(c); c.fillStyle = '#2a5a7a'; c.fillRect(18, 14, 92, 100); c.save(); c.translate(36, 22); c.scale(0.45, 0.66); shipCargo(c); c.restore(); c.fillStyle = '#3c4148'; c.fillRect(18, 110, 92, 14); },
    tuboE: function (c) { c.save(); c.translate(-36, 0); pipeLeg(c); c.restore(); c.save(); c.translate(36, 0); pipeLeg(c); c.restore(); c.save(); c.translate(0, -12); c.fillStyle = 'rgba(50,120,215,0.9)'; c.fillRect(0, 50, 128, 28); glassArm(c); c.restore(); }, tubo: function (c) { c.fillStyle = 'rgba(50,120,215,0.9)'; c.fillRect(0, 50, 128, 28); glassArm(c); }, bombaAg: function (c) { c.save(); c.scale(0.5, 0.5); shorePump(c); c.restore(); }, bombaPe: function (c) { c.save(); c.scale(0.5, 0.5); oilPump(c); c.restore(); }, refPe: function (c) { c.save(); c.scale(0.5, 0.5); oilRefinery(c); c.restore(); }, estGas: function (c) { gsFloor(c); c.save(); c.translate(0, -18); gsTank(c, false); c.restore(); c.save(); c.translate(10, 40); c.scale(0.7, 0.7); gsPump(c); c.restore(); }, piso: floorTile, transito: function (c) { floorTile(c); c.fillStyle = 'rgba(40,42,46,0.6)'; c.fillRect(0, 0, 128, 128); laneArrow(c); }, carga: function (c) { czFloor(c, 1, false); for (var q = 0; q < 8; q++) { c.save(); c.translate(q * 16, 6); c.scale(0.125, 0.125); czStripe(c); c.restore(); c.save(); c.translate(q * 16, 106); c.scale(0.125, 0.125); czStripe(c); c.restore(); } c.save(); c.translate(20, 40); c.scale(0.38, 0.38); crate(c); c.restore(); c.save(); c.translate(64, 40); c.scale(0.38, 0.38); crate(c); c.restore(); }, estac: function (c) { czFloor(c, 0, true); for (var q = 0; q < 8; q++) { c.save(); c.translate(q * 16, 4); c.scale(0.125, 0.125); czStripe(c); c.restore(); } c.fillStyle = '#e8e8e4'; c.fillRect(6, 24, 6, 100); c.fillRect(116, 24, 6, 100); c.save(); c.translate(64, 76); c.rotate(-Math.PI / 2); c.scale(0.62, 0.62); c.translate(-64, -64); truck(c, '#8dff9e'); c.restore(); }, puerto: function (c) { c.save(); c.translate(0, 0); czArmEnd(c); c.restore(); c.fillStyle = '#3ddc5a'; c.fillRect(0, 2, 60, 10); c.fillStyle = '#e0433a'; c.fillRect(68, 116, 60, 10); }, almacen: function (c, col) { storeFloor(c); c.save(); c.translate(0, -34); storeWall(c); c.restore(); c.save(); c.translate(24, 56); c.scale(0.55, 0.55); crate(c); c.restore(); }, camion: function (c) { truck8(c, TRUCK_PAINT.G); }, lanzadera: function (c, col) { c.save(); c.scale(0.5, 0.5); padSlab(c); c.restore(); c.save(); c.translate(24, 16); c.scale(0.37, 0.37); rocketS(c, col); c.restore(); }, nucleo: core, minera: minerIcon, talar: axeIcon, sonda: probeIcon, agua: waterIcon, cantera: quarryIcon, rampa: ramp, camino: pathIcon, muro: wallBlock, puerta: function (c) { c.save(); c.translate(0, 0); doorLeaf(c); c.restore(); }, puente: function (c) { deckCement(c); c.save(); c.translate(0, 0); c.scale(1, 0.2); railCement(c); c.restore(); c.save(); c.translate(0, 102); c.scale(1, 0.2); railCement(c); c.restore(); }, industria: function (c) { router(c); }, cinta: function (c) { belt(c, 0); }, router: router, cruce: junction, puenteC: beltBridge, clasif: function (c) { sorter(c, false); }, clasifI: function (c) { sorter(c, true); }, descarga: unloader, ascensor: lift, taladro: drillBase, horno: furnace, refineria: refinery, hornoSi: siSmelter, bomba: pump, nodo: powerNode, hidro: function (c) { dam(c, false); turbine(c); }, faro: function (c, col) { c.save(); c.scale(0.5, 0.5); faroBase(c, 1, col); c.restore(); c.save(); c.translate(32, 32); c.scale(0.5, 0.5); faroLamp(c, col); c.restore(); },
    arenero: function (c) { c.save(); c.scale(0.5, 0.5); sandCollector(c); c.restore(); c.save(); c.translate(10, 34); c.scale(0.46, 0.46); sandSieve(c); c.restore(); c.save(); c.translate(84, 34); c.scale(0.28, 0.5); sandPile(c); c.restore(); },
    eolica: function (c) { c.save(); c.scale(0.5, 0.5); windBase(c, 1); c.restore(); c.save(); c.translate(-14, -14); c.scale(0.61, 0.61); windBlades(c, 1); c.restore(); c.save(); c.translate(44, 44); c.scale(0.35, 0.35); windNacelle(c, 1); c.restore(); },
    torreA: function (c) { c.save(); c.scale(0.5, 0.5); airTower(c); c.restore(); },
    helipad: function (c) { c.save(); c.scale(0.5, 0.5); helipad(c); c.restore(); },
    heliEst: function (c) { c.save(); c.scale(0.5, 0.5); airSlab(c, '#e2b52e', 'es'); c.restore(); c.save(); c.translate(98, 8); c.scale(0.22, 0.22); gsPump(c); c.restore(); }, heliPk: function (c) { c.save(); c.scale(0.5, 0.5); airSlab(c, '#4fd36a', 'pk'); c.restore(); c.save(); c.translate(32, 32); c.scale(0.5, 0.5); supplyBox(c); c.restore(); }, heliDp: function (c) { c.save(); c.scale(0.5, 0.5); airSlab(c, '#f08a2e', 'dp'); c.restore(); },
    hangar: function (c) { hgFloor(c); c.save(); c.beginPath(); c.rect(0, 0, 128, 64); c.clip(); hgRoof(c); c.restore(); c.save(); c.translate(0, -14); c.scale(1, 0.5); hgRib(c); c.restore(); c.save(); c.translate(0, 70); c.scale(1, 0.6); hgDoor(c); c.restore(); },
    heli: function (c) { c.save(); c.scale(0.5, 0.5); heliBody(c); heliRotor(c); c.restore(); c.save(); c.translate(54, 54); c.scale(0.16, 0.16); heliSight(c); c.restore(); },
    lineas: function (c) { c.fillStyle = '#1b1c1f'; c.fillRect(14, 50, 28, 28); c.fillRect(86, 50, 28, 28); c.fillStyle = '#e2b52e'; c.fillRect(18, 54, 20, 20); c.fillRect(90, 54, 20, 20); c.strokeStyle = '#ffe27a'; c.lineWidth = 6; c.setLineDash([10, 8]); c.beginPath(); c.moveTo(42, 64); c.lineTo(86, 64); c.stroke(); c.setLineDash([]); c.strokeStyle = '#ff5a4a'; c.lineWidth = 8; c.beginPath(); c.moveTo(34, 98); c.lineTo(94, 30); c.stroke(); },
    fabArm: function (c, col) { c.save(); c.scale(128 / 512, 128 / 512); armsFactory(c, col); c.restore(); var TD = root.ExorDesigner && root.ExorDesigner.decode(TUR_DESIGN), u = 128 / 8 / 16; if (TD) { c.save(); c.translate(128 * 2.25 / 8 - 16 * u, 128 * 5 / 8 - 16 * u); root.ExorDesigner.drawLayer(c, TD, u, 0); c.restore(); c.save(); c.translate(128 * 5.75 / 8 - 16 * u, 128 * 5 / 8 - 16 * u); root.ExorDesigner.drawLayer(c, TD, u, 1); c.restore(); } },
    estDron: function (c, col) { c.save(); c.scale(0.5, 0.5); droneStation(c, col); c.restore(); c.save(); c.translate(2, 2); c.scale(0.42, 0.42); droneMil(c, col, 1); c.restore(); c.save(); c.translate(68, 66); c.scale(0.42, 0.42); droneMil(c, col, 1); c.restore(); },
    refCa: function (c) { c.save(); c.scale(0.5, 0.5); rubberRefinery(c); c.restore(); }, refGr: function (c) { c.save(); c.scale(0.5, 0.5); greaseRefinery(c); c.restore(); },
    abono: fertPlant, ensambla: assembler, empacadora: baler, refTi: tiRefinery, refW: wRefinery, bateria: cobaltBattery, alijo: function (c) { c.save(); c.scale(0.5, 0.5); stash(c); c.restore(); }, torreta: function (c) { var TD = root.ExorDesigner && root.ExorDesigner.decode(TUR_DESIGN); if (TD) { c.save(); c.translate(64, 64); c.scale(0.55, 0.55); c.translate(-64, -64); slabCem(c, 0, 0, 128, 128, 6403); root.ExorDesigner.drawLayer(c, TD, 4, 0); root.ExorDesigner.drawLayer(c, TD, 4, 1); c.restore(); return; } c.save(); c.scale(0.5, 0.5); turBase(c); c.restore(); c.save(); c.translate(12, 4); c.scale(0.82, 0.82); turHead(c); c.restore(); }, ensMun: function (c) { c.save(); c.scale(0.5, 0.5); ammoPlant(c); c.restore(); }, refAl: function (c) { c.save(); c.scale(0.5, 0.5); aluSmelter(c, 1); c.restore(); }, alijoD: function (c, col) { c.save(); c.scale(0.5, 0.5); stash(c); c.restore(); c.save(); c.translate(20, 20); c.scale(0.7, 0.7); droneMil(c, col, 4); c.restore(); }, refC: function (c) { c.save(); c.scale(0.5, 0.5); coalKiln(c, 1); c.restore(); }, mezcladora: function (c) { mixer(c); c.save(); c.translate(32, 32); c.scale(0.5, 0.5); mixerDrum(c); c.restore(); }, granjaA: function (c) { farmIcon(c, 'a'); }, granjaB: function (c) { farmIcon(c, 'b'); },
    gruaB: function (c, col) { if (root.ExorCraneArt) root.ExorCraneArt.icon('gruaB', c, col); }, gruaM: function (c, col) { if (root.ExorCraneArt) root.ExorCraneArt.icon('gruaM', c, col); }, gruaA: function (c, col) { if (root.ExorCraneArt) root.ExorCraneArt.titanize(function (cc) { root.ExorCraneArt.icon('gruaM', cc, col); })(c); } };
  function icon(key, color, size) {
    var cv = document.createElement('canvas'); cv.width = cv.height = size || 96;
    var c = cv.getContext('2d'); c.scale(cv.width / CELL, cv.height / CELL);
    if (ICONS[key]) ICONS[key](c, color || '#8dff9e');
    return cv;
  }
  root.ExorSprites = { build: build, CELL: CELL, icon: icon, has: function (k) { return !!ICONS[k]; } };
})(typeof window !== 'undefined' ? window : globalThis);

;(function (r) { (r.__EXV = r.__EXV || {})['sprites.js'] = '0.7.29.6'; /*EXV*/ })(typeof window !== 'undefined' ? window : globalThis);
