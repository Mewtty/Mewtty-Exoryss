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

  function shadow(c, x, y, rx, ry, a) {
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
  function rock(c, R, base, opt) {
    opt = opt || {};
    var cx = 60, cy = 60, r = 44;
    var p = rockShape(R, cx, cy, r, 9 + Math.floor(R() * 3));
    c.save(); c.translate(10, 10); poly(c, p); c.fillStyle = 'rgba(0,0,0,0.42)'; c.filter = 'blur(3px)'; c.fill(); c.restore(); c.filter = 'none';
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
    c.save(); c.translate(8, 8); poly(c, p); c.fillStyle = 'rgba(20,40,70,0.3)'; c.fill(); c.restore();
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
    var g = c.createLinearGradient(cx - 20, cy - 20, cx + 20, cy + 20); g.addColorStop(0, '#eef3f8'); g.addColorStop(1, '#7d8a9c');
    c.fillStyle = g; c.fill(); c.strokeStyle = '#1d232c'; c.lineWidth = 2; c.stroke();
    c.fillStyle = color; c.shadowColor = color; c.shadowBlur = 10;
    c.beginPath(); c.arc(cx, cy - 6, 6, 0, 7); c.fill(); c.shadowBlur = 0;
    c.fillStyle = color; c.fillRect(cx - 10, cy + 6, 20, 3);
  }
  function rotor(c) {
    var cx = 64, cy = 64;
    var g = c.createRadialGradient(cx, cy, 4, cx, cy, 60);
    g.addColorStop(0, 'rgba(220,230,240,0.10)'); g.addColorStop(0.8, 'rgba(220,230,240,0.22)'); g.addColorStop(1, 'rgba(220,230,240,0)');
    c.fillStyle = g; c.beginPath(); c.arc(cx, cy, 60, 0, 7); c.fill();
    c.strokeStyle = 'rgba(30,35,45,0.75)'; c.lineWidth = 7; c.lineCap = 'round';
    c.beginPath(); c.moveTo(cx - 56, cy - 6); c.lineTo(cx + 56, cy + 6); c.stroke();
  }

  var DEFS = {
    pinoNieve: function (c, R) { pine(c, R, true); },
    pino: function (c, R) { pine(c, R, false); },
    roble: function (c, R) { canopy(c, R, 100 + R() * 15, 42, 30, 46, 8); },
    arbolPantano: swampTree,
    acacia: acacia,
    palmera: palm,
    ceiba: ceiba,
    arbolMuerto: deadTree,
    cactus: cactus,
    arbusto: function (c, R) { bush(c, R, 105, 40, 30, false); },
    arbustoNieve: function (c, R) { bush(c, R, 150, 25, 28, true); },
    arbustoSeco: dryBush,
    helecho: fern,
    flores: function (c, R, v) { flowers(c, R, v); },
    juncos: reeds,
    nenufar: lily,
    roca: function (c, R, v) { rock(c, R, [30, 6, 44], { moss: v === 0 }); },
    rocaNieve: function (c, R) { rock(c, R, [215, 8, 50], { snow: true }); },
    rocaRoja: function (c, R) { rock(c, R, [16, 50, 40], { strata: true }); },
    rocaArena: function (c, R) { rock(c, R, [38, 40, 62], {}); },
    rocaVolcan: function (c, R, v) { rock(c, R, [15, 8, 15], { lava: v !== 1 }); },
    hielo: ice,
    cristal: function (c, R) { crystals(c, R, 6, 1); },
    cristalChico: function (c, R) { crystals(c, R, 3, 0.6); },
    fumarola: vent
  };

  function build(factionColor) {
    var names = Object.keys(DEFS);
    var cols = 16, count = names.length * 3 + 3, rows = Math.ceil(count / cols);
    var cv = document.createElement('canvas');
    cv.width = cols * CELL; cv.height = Math.pow(2, Math.ceil(Math.log2(rows * CELL)));
    var c = cv.getContext('2d');
    var map = {}, idx = 0;
    function place(key, fn) {
      var x = (idx % cols) * CELL, y = Math.floor(idx / cols) * CELL;
      c.save(); c.translate(x, y); c.beginPath(); c.rect(0, 0, CELL, CELL); c.clip();
      fn(c);
      c.restore();
      map[key] = [x / cv.width, y / cv.height, (x + CELL) / cv.width, (y + CELL) / cv.height];
      idx++;
    }
    names.forEach(function (n, k) {
      for (var v = 0; v < 3; v++) {
        place(n + v, function (cc) { DEFS[n](cc, rng(k * 977 + v * 131 + 7), v); });
      }
    });
    place('drone', function (cc) { drone(cc, factionColor || '#8dff9e'); });
    place('rotor', rotor);
    place('sombra', function (cc) { shadow(cc, 64, 64, 58, 58, 0.55); });
    return { canvas: cv, map: map };
  }

  root.ExorSprites = { build: build, CELL: CELL };
})(typeof window !== 'undefined' ? window : globalThis);
