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
    if (opt.iron) {
      // manchas de óxido y vetas brillantes: avisan que hay hierro
      for (var m = 0; m < 9; m++) {
        var ix = cx + (R() - 0.5) * r * 1.3, iy = cy + (R() - 0.5) * r * 1.2, ir = 5 + R() * 9;
        var gi = c.createRadialGradient(ix, iy, 1, ix, iy, ir);
        gi.addColorStop(0, 'rgba(196,92,38,0.85)'); gi.addColorStop(0.6, 'rgba(150,64,30,0.5)'); gi.addColorStop(1, 'rgba(120,50,25,0)');
        c.fillStyle = gi; c.beginPath(); c.arc(ix, iy, ir, 0, 7); c.fill();
      }
      c.lineCap = 'round';
      for (var vv = 0; vv < 4; vv++) {
        var vx = cx + (R() - 0.5) * r, vy = cy + (R() - 0.5) * r, va = R() * 3.14;
        c.strokeStyle = 'rgba(70,74,82,0.9)'; c.lineWidth = 3.2;
        c.beginPath(); c.moveTo(vx, vy); c.lineTo(vx + Math.cos(va) * 16, vy + Math.sin(va) * 16); c.stroke();
        c.strokeStyle = 'rgba(215,222,232,0.85)'; c.lineWidth = 1.2;
        c.beginPath(); c.moveTo(vx, vy); c.lineTo(vx + Math.cos(va) * 13, vy + Math.sin(va) * 13); c.stroke();
      }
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
    rocaHierro: function (c, R) { rock(c, R, [24, 14, 36], { iron: true }); }
  };

  // ---------- Base del jugador: núcleo, panel solar, máquina minera ----------
  function metal(c, x0, y0, x1, y1, l) {
    var g = c.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, hsl(215, 10, l + 22)); g.addColorStop(0.5, hsl(215, 9, l + 6)); g.addColorStop(1, hsl(215, 12, l - 10));
    return g;
  }
  function core(c, color) {
    var cx = 64, cy = 64, i, a;
    // patas de anclaje
    c.lineCap = 'round';
    for (i = 0; i < 4; i++) {
      a = i / 4 * 6.283 + 0.785;
      c.strokeStyle = '#20262f'; c.lineWidth = 9; c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(a) * 54, cy + Math.sin(a) * 54); c.stroke();
      c.strokeStyle = '#5d6878'; c.lineWidth = 4; c.beginPath(); c.moveTo(cx + Math.cos(a) * 20, cy + Math.sin(a) * 20); c.lineTo(cx + Math.cos(a) * 52, cy + Math.sin(a) * 52); c.stroke();
      ball(c, cx + Math.cos(a) * 54, cy + Math.sin(a) * 54, 6, 215, 10, 26);
    }
    // casco octogonal
    c.beginPath();
    for (i = 0; i < 8; i++) { a = i / 8 * 6.283 + 0.39; c.lineTo(cx + Math.cos(a) * 40, cy + Math.sin(a) * 40); }
    c.closePath(); c.fillStyle = metal(c, cx - 40, cy - 40, cx + 40, cy + 40, 34); c.fill();
    c.strokeStyle = '#151a21'; c.lineWidth = 2.5; c.stroke();
    // placas
    for (i = 0; i < 8; i++) {
      a = i / 8 * 6.283 + 0.39;
      c.strokeStyle = 'rgba(0,0,0,0.25)'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(cx + Math.cos(a) * 25, cy + Math.sin(a) * 25); c.lineTo(cx + Math.cos(a) * 40, cy + Math.sin(a) * 40); c.stroke();
      c.fillStyle = 'rgba(255,255,255,0.35)'; c.beginPath(); c.arc(cx + Math.cos(a + 0.39) * 34, cy + Math.sin(a + 0.39) * 34, 1.6, 0, 7); c.fill();
    }
    // anillo con luces de la facción
    c.strokeStyle = mixHex('#1d232c', color, 0.35); c.lineWidth = 6; c.beginPath(); c.arc(cx, cy, 25, 0, 7); c.stroke();
    c.shadowColor = color; c.shadowBlur = 8; c.fillStyle = color;
    for (i = 0; i < 12; i++) { a = i / 12 * 6.283; c.beginPath(); c.arc(cx + Math.cos(a) * 25, cy + Math.sin(a) * 25, 1.9, 0, 7); c.fill(); }
    c.shadowBlur = 0;
    // centro: cúpula de energía
    var g = c.createRadialGradient(cx - 5, cy - 5, 2, cx, cy, 18);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.35, mixHex('#ffffff', color, 0.6)); g.addColorStop(1, mixHex('#10141a', color, 0.55));
    c.fillStyle = g; c.beginPath(); c.arc(cx, cy, 18, 0, 7); c.fill();
    c.strokeStyle = '#0f1318'; c.lineWidth = 2; c.stroke();
  }
  function solarPanel(c) {
    var x0 = 14, y0 = 30, w = 100, h = 68;
    c.fillStyle = '#2a313b'; c.fillRect(56, 60, 16, 50);
    c.fillStyle = metal(c, x0, y0, x0 + w, y0 + h, 40); c.fillRect(x0 - 4, y0 - 4, w + 8, h + 8);
    for (var j = 0; j < 4; j++) for (var i = 0; i < 6; i++) {
      var x = x0 + i * (w / 6) + 1.5, y = y0 + j * (h / 4) + 1.5, cw = w / 6 - 3, chh = h / 4 - 3;
      var g = c.createLinearGradient(x, y, x + cw, y + chh);
      g.addColorStop(0, '#3f63a8'); g.addColorStop(0.45, '#1a2d5c'); g.addColorStop(1, '#0d1838');
      c.fillStyle = g; c.fillRect(x, y, cw, chh);
      c.strokeStyle = 'rgba(160,190,255,0.25)'; c.lineWidth = 0.8; c.beginPath(); c.moveTo(x + cw / 2, y); c.lineTo(x + cw / 2, y + chh); c.stroke();
    }
    c.fillStyle = 'rgba(255,255,255,0.16)'; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x0 + w * 0.45, y0); c.lineTo(x0, y0 + h * 0.7); c.closePath(); c.fill();
  }
  function miner(c, color) {
    var cx = 64, cy = 64;
    // orugas
    [[-1], [1]].forEach(function (d) {
      var x = cx + d[0] * 30 - 9;
      c.fillStyle = '#1b1f25'; c.fillRect(x, 22, 18, 84);
      c.fillStyle = '#3a414b'; for (var k = 0; k < 14; k++) c.fillRect(x + 1, 24 + k * 6, 16, 3);
    });
    // cuerpo
    c.fillStyle = metal(c, cx - 22, 30, cx + 22, 100, 36); c.fillRect(cx - 22, 34, 44, 64);
    c.strokeStyle = '#13171d'; c.lineWidth = 2; c.strokeRect(cx - 22, 34, 44, 64);
    // franja de la facción y cabina
    c.fillStyle = color; c.fillRect(cx - 22, 74, 44, 5);
    c.fillStyle = '#1c2a3c'; c.fillRect(cx - 12, 40, 24, 16);
    c.fillStyle = 'rgba(160,210,255,0.5)'; c.fillRect(cx - 10, 42, 20, 5);
    // batería
    c.fillStyle = '#2b3240'; c.fillRect(cx - 14, 82, 28, 12);
    c.fillStyle = '#7dd8ff'; c.fillRect(cx - 12, 85, 8, 6); c.fillRect(cx - 2, 85, 8, 6);
    // brazo con garra hacia adelante
    c.strokeStyle = '#4d5664'; c.lineWidth = 7; c.lineCap = 'round';
    c.beginPath(); c.moveTo(cx, 40); c.lineTo(cx, 16); c.stroke();
    c.strokeStyle = '#8a93a0'; c.lineWidth = 3; c.beginPath(); c.moveTo(cx, 38); c.lineTo(cx, 18); c.stroke();
    c.strokeStyle = '#2a2f37'; c.lineWidth = 5;
    c.beginPath(); c.moveTo(cx - 3, 16); c.quadraticCurveTo(cx - 16, 10, cx - 10, 2); c.stroke();
    c.beginPath(); c.moveTo(cx + 3, 16); c.quadraticCurveTo(cx + 16, 10, cx + 10, 2); c.stroke();
    ball(c, cx, 16, 5, 215, 10, 40);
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

  function build(factionColor) {
    var bigNames = Object.keys(BIG), names = Object.keys(DEFS);
    var BC = 256, W = 2048, bigCols = W / BC, smallCols = W / CELL;
    var bigRows = Math.ceil(bigNames.length * 3 / bigCols), FC = (root.ExorFactions || []).map(function (f) { return f.color; }), smallCount = names.length * 3 + 3 + FC.length * 3 + 8, smallRows = Math.ceil(smallCount / smallCols);
    var cv = document.createElement('canvas');
    cv.width = W; cv.height = Math.pow(2, Math.ceil(Math.log2(bigRows * BC + smallRows * CELL)));
    var c = cv.getContext('2d');
    var map = {}, bi = 0, si = 0, y0 = bigRows * BC;
    function put(key, x, y, size, fn) {
      c.save(); c.translate(x, y); c.beginPath(); c.rect(0, 0, size, size); c.clip();
      fn(c);
      c.restore();
      var e = 0.5; // medio píxel hacia dentro para que no se mezclen celdas vecinas
      map[key] = [(x + e) / cv.width, (y + e) / cv.height, (x + size - e) / cv.width, (y + size - e) / cv.height];
    }
    function placeBig(key, fn) { put(key, (bi % bigCols) * BC, Math.floor(bi / bigCols) * BC, BC, fn); bi++; }
    function place(key, fn) { put(key, (si % smallCols) * CELL, y0 + Math.floor(si / smallCols) * CELL, CELL, fn); si++; }
    bigNames.forEach(function (n, k) {
      for (var v = 0; v < 3; v++) placeBig(n + v, function (cc) { BIG[n](cc, rng(k * 977 + v * 131 + 7), v); });
    });
    names.forEach(function (n, k) {
      for (var v = 0; v < 3; v++) place(n + v, function (cc) { DEFS[n](cc, rng(k * 911 + v * 137 + 3), v); });
    });
    place('drone', function (cc) { drone(cc, factionColor || '#8dff9e'); });
    FC.forEach(function (col, i) { place('drone_' + i, function (cc) { drone(cc, col); }); });
    place('rotor', rotor);
    place('nucleo', function (cc) { core(cc, factionColor || '#8dff9e'); });
    FC.forEach(function (col, i) { place('nucleo_' + i, function (cc) { core(cc, col); }); });
    place('minera', function (cc) { miner(cc, factionColor || '#8dff9e'); });
    place('panel', solarPanel);
    place('tronco', logSprite);
    place('gancho', hook);
    place('brillo', glow);
    place('sombra', function (cc) { softShadow(cc, 64, 64, 58, 58, 0.55); });
    return { canvas: cv, map: map };
  }

  root.ExorSprites = { build: build, CELL: CELL };
})(typeof window !== 'undefined' ? window : globalThis);
