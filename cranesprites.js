// Exoryss · dibujos de la grúa pórtico (vista desde arriba, la luz arriba a la izquierda).
// Cada dibujo es una casilla de 128 x 128; sprites.js los mete en el atlas.
(function (root) {
  'use strict';
  function rng(seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r); c.lineTo(x + w, y + h - r); c.quadraticCurveTo(x + w, y + h, x + w - r, y + h); c.lineTo(x + r, y + h); c.quadraticCurveTo(x, y + h, x, y + h - r); c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y); c.closePath(); }
  function lg(c, x0, y0, x1, y1, stops) { var g = c.createLinearGradient(x0, y0, x1, y1); stops.forEach(function (s) { g.addColorStop(s[0], s[1]); }); return g; }
  function bolt(c, x, y, r) { c.fillStyle = 'rgba(0,0,0,0.45)'; c.beginPath(); c.arc(x + 0.8, y + 1, r, 0, 7); c.fill(); c.fillStyle = '#8d9199'; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,0.55)'; c.beginPath(); c.arc(x - r * 0.35, y - r * 0.35, r * 0.4, 0, 7); c.fill(); }
  function stripes(c, x, y, w, h, s, a, b) { c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.fillStyle = b; c.fillRect(x, y, w, h); c.fillStyle = a; for (var k = -Math.ceil(h / s) - 1; k < w / s + 2; k++) { c.beginPath(); c.moveTo(x + k * s * 2, y); c.lineTo(x + k * s * 2 + s, y); c.lineTo(x + k * s * 2 + s - h, y + h); c.lineTo(x + k * s * 2 - h, y + h); c.fill(); } c.restore(); }
  // amarillo de grúa, con su sombra y su brillo
  var Y0 = '#f2c23a', Y1 = '#d39a1c', Y2 = '#8a5f10', STEEL0 = '#9aa0a9', STEEL1 = '#5b6069', DARK = '#1c1d20';

  // riel (corre de arriba abajo y se repite sin costura): viga de hormigón, durmientes, el riel de acero con sus grapas
  function rail(c) {
    var R = rng(91);
    c.fillStyle = 'rgba(0,0,0,0.28)'; c.fillRect(30, 0, 72, 128);
    c.fillStyle = lg(c, 34, 0, 94, 0, [[0, '#a8a49b'], [0.15, '#c4c0b6'], [0.85, '#9d998f'], [1, '#77736b']]); c.fillRect(34, 0, 60, 128);
    for (var i = 0; i < 70; i++) { c.fillStyle = 'rgba(' + (R() < 0.5 ? '0,0,0' : '255,255,255') + ',' + (0.05 + R() * 0.08) + ')'; c.fillRect(34 + R() * 58, R() * 126, 1 + R() * 3, 1 + R() * 2); }
    c.fillStyle = 'rgba(0,0,0,0.25)'; c.fillRect(34, 0, 2, 128); c.fillRect(92, 0, 2, 128);
    // durmientes de acero cada media casilla
    for (var k = 0; k < 2; k++) { var y = 16 + k * 64; c.fillStyle = '#3c3f45'; c.fillRect(38, y - 6, 52, 14); c.fillStyle = '#5f636b'; c.fillRect(38, y - 6, 52, 3); bolt(c, 44, y + 1, 2.6); bolt(c, 84, y + 1, 2.6); }
    // el riel: patín ancho y cabeza pulida
    c.fillStyle = '#2b2d31'; c.fillRect(52, 0, 24, 128);
    c.fillStyle = lg(c, 56, 0, 72, 0, [[0, '#4d5158'], [0.5, '#7b8089'], [1, '#3f4248']]); c.fillRect(56, 0, 16, 128);
    c.fillStyle = lg(c, 59, 0, 69, 0, [[0, '#9da3ad'], [0.45, '#e7ebf0'], [1, '#8a9099']]); c.fillRect(59, 0, 10, 128);
    c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(61, 0, 2, 128);
    // grapas que sujetan el riel
    for (k = 0; k < 2; k++) { var y2 = 16 + k * 64; [[50, -1], [78, 1]].forEach(function (p) { c.fillStyle = '#25272b'; c.fillRect(p[0] - 4, y2 - 4, 8, 10); c.fillStyle = '#767b84'; c.fillRect(p[0] - 3, y2 - 3, 6, 3); }); }
  }
  // tope del final del riel: bloque con franjas y un amortiguador negro hacia arriba
  function railStop(c) {
    c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(36, 52, 64, 72);
    c.fillStyle = '#3a3c41'; rr(c, 32, 48, 64, 76, 6); c.fill();
    stripes(c, 36, 66, 56, 54, 8, Y0, DARK);
    c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(36, 66, 56, 3);
    c.fillStyle = '#141416'; rr(c, 44, 40, 40, 16, 6); c.fill();
    c.fillStyle = '#34353a'; rr(c, 46, 42, 36, 5, 3); c.fill();
    bolt(c, 40, 56, 3); bolt(c, 88, 56, 3);
  }
  // tramo del puente (corre de izquierda a derecha y se repite): dos vigas cajón amarillas, celosía y pasarela
  function girder(c) {
    function beam(y, h) {
      c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(0, y + h - 1, 128, 5);
      c.fillStyle = Y2; c.fillRect(0, y, 128, h);
      c.fillStyle = lg(c, 0, y, 0, y + h, [[0, '#ffe17a'], [0.18, Y0], [0.7, Y1], [1, '#a8740f']]); c.fillRect(0, y + 1, 128, h - 3);
      c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(0, y + 2, 128, 2);
      c.fillStyle = 'rgba(0,0,0,0.18)'; for (var k = 0; k < 4; k++) c.fillRect(k * 32 + 30, y + 1, 2, h - 3);
      for (k = 0; k < 8; k++) { c.fillStyle = 'rgba(80,50,5,0.6)'; c.beginPath(); c.arc(k * 16 + 8, y + h - 5, 1.6, 0, 7); c.fill(); }
    }
    // celosía entre las vigas (se ve el fondo por los huecos)
    c.strokeStyle = '#2c2e33'; c.lineWidth = 7;
    for (var k = 0; k < 2; k++) { var x = k * 64; c.beginPath(); c.moveTo(x, 44); c.lineTo(x + 32, 84); c.lineTo(x + 64, 44); c.stroke(); }
    c.strokeStyle = '#6a6f78'; c.lineWidth = 2.5;
    for (k = 0; k < 2; k++) { x = k * 64; c.beginPath(); c.moveTo(x - 1, 43); c.lineTo(x + 31, 83); c.lineTo(x + 63, 43); c.stroke(); }
    c.fillStyle = '#2c2e33'; c.fillRect(0, 62, 128, 4); c.fillStyle = '#585c64'; c.fillRect(0, 62, 128, 1.5);
    beam(14, 30); beam(84, 30);
    // pasarela con baranda sobre la viga de arriba
    c.fillStyle = 'rgba(30,30,34,0.85)'; c.fillRect(0, 4, 128, 10);
    c.fillStyle = '#4c5057'; for (k = 0; k < 16; k++) c.fillRect(k * 8 + 1, 5, 5, 8);
    c.fillStyle = Y0; c.fillRect(0, 3, 128, 2); for (k = 0; k < 4; k++) c.fillRect(k * 32 + 14, 1, 4, 6);
  }
  // cabezal: el carro que corre sobre el riel en cada punta del puente (largo de arriba abajo)
  function endTruck(c, col) {
    c.fillStyle = 'rgba(0,0,0,0.35)'; rr(c, 34, 10, 66, 114, 10); c.fill();
    // ruedas en las dos puntas, sobre el riel
    [14, 98].forEach(function (y) { c.fillStyle = '#141518'; rr(c, 46, y, 36, 16, 4); c.fill(); c.fillStyle = '#3f4248'; c.fillRect(50, y + 3, 28, 4); });
    c.fillStyle = DARK; rr(c, 30, 20, 68, 88, 10); c.fill();
    c.fillStyle = lg(c, 30, 20, 98, 108, [[0, '#ffe17a'], [0.25, Y0], [0.8, Y1], [1, '#9a6a10']]); rr(c, 32, 22, 64, 84, 9); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.3)'; c.fillRect(38, 25, 52, 3);
    // franja con el color de la facción
    c.fillStyle = col; c.fillRect(32, 58, 64, 10); c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(32, 58, 64, 2);
    // motor y caja de engranajes
    c.fillStyle = '#2a2c30'; rr(c, 40, 32, 48, 20, 6); c.fill();
    c.fillStyle = lg(c, 0, 34, 0, 50, [[0, '#8c919a'], [0.5, '#5b6069'], [1, '#33363b']]); rr(c, 42, 34, 44, 16, 5); c.fill();
    for (var k = 0; k < 6; k++) { c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(46 + k * 7, 35, 2, 14); }
    c.fillStyle = '#2a2c30'; rr(c, 44, 76, 40, 22, 5); c.fill(); c.fillStyle = '#4b4f56'; rr(c, 46, 78, 36, 18, 4); c.fill();
    bolt(c, 38, 28, 2.5); bolt(c, 90, 28, 2.5); bolt(c, 38, 100, 2.5); bolt(c, 90, 100, 2.5);
    // baliza
    c.fillStyle = '#3a2a10'; c.beginPath(); c.arc(64, 87, 7, 0, 7); c.fill(); c.fillStyle = '#ffb33a'; c.beginPath(); c.arc(64, 87, 4.5, 0, 7); c.fill(); c.fillStyle = '#fff2c4'; c.beginPath(); c.arc(62.5, 85.5, 1.6, 0, 7); c.fill();
  }
  // carro (sobre las dos vigas): bastidor, cuatro ruedas, el tambor del cable que gira (3 cuadros) y el motor
  function trolley(c, f, col) {
    c.fillStyle = 'rgba(0,0,0,0.4)'; rr(c, 18, 14, 100, 106, 10); c.fill();
    [[20, 18], [92, 18], [20, 96], [92, 96]].forEach(function (p) { c.fillStyle = '#141518'; rr(c, p[0], p[1], 16, 14, 3); c.fill(); });
    c.fillStyle = DARK; rr(c, 14, 10, 100, 108, 10); c.fill();
    c.fillStyle = lg(c, 14, 10, 114, 118, [[0, '#8f959e'], [0.4, '#6a7079'], [1, '#3b3f46']]); rr(c, 16, 12, 96, 104, 9); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.22)'; c.fillRect(22, 14, 84, 3);
    stripes(c, 16, 108, 96, 7, 6, Y0, DARK);
    // tambor
    c.fillStyle = '#1f2024'; rr(c, 24, 38, 80, 34, 6); c.fill();
    c.save(); rr(c, 26, 40, 76, 30, 5); c.clip();
    c.fillStyle = lg(c, 0, 40, 0, 70, [[0, '#454950'], [0.35, '#a9aeb6'], [0.55, '#d8dce2'], [1, '#3a3d43']]); c.fillRect(26, 40, 76, 30);
    c.strokeStyle = 'rgba(30,32,36,0.75)'; c.lineWidth = 2;
    for (var k = -2; k < 22; k++) { var x = 26 + k * 4 + f * 1.33; c.beginPath(); c.moveTo(x, 40); c.lineTo(x + 3, 70); c.stroke(); }
    c.restore();
    c.fillStyle = '#2a2c30'; c.fillRect(20, 40, 8, 30); c.fillRect(100, 40, 8, 30);
    // motor con la franja de la facción
    c.fillStyle = '#26282c'; rr(c, 22, 78, 46, 26, 6); c.fill();
    c.fillStyle = lg(c, 0, 80, 0, 102, [[0, '#8c919a'], [0.5, '#5b6069'], [1, '#33363b']]); rr(c, 24, 80, 42, 22, 5); c.fill();
    for (k = 0; k < 5; k++) { c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(28 + k * 8, 81, 2, 20); }
    c.fillStyle = col; c.fillRect(72, 80, 34, 8); c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(72, 80, 34, 2);
    // hueco por donde baja el cable
    c.fillStyle = '#0d0e10'; c.beginPath(); c.arc(86, 98, 9, 0, 7); c.fill(); c.strokeStyle = '#a3a8b0'; c.lineWidth = 2; c.beginPath(); c.arc(86, 98, 9, 0, 7); c.stroke();
    c.fillStyle = '#2a2c30'; rr(c, 20, 18, 88, 16, 5); c.fill(); c.fillStyle = '#4b4f56'; rr(c, 22, 20, 84, 12, 4); c.fill();
    bolt(c, 26, 26, 2.5); bolt(c, 102, 26, 2.5);
  }
  // cabeza del taladro: la carcasa del motor con aletas, vista desde arriba
  function head(c, col) {
    c.fillStyle = 'rgba(0,0,0,0.35)'; c.beginPath(); c.arc(68, 69, 40, 0, 7); c.fill();
    c.fillStyle = DARK; c.beginPath(); c.arc(64, 64, 40, 0, 7); c.fill();
    var g = c.createRadialGradient(50, 48, 4, 64, 64, 40); g.addColorStop(0, '#e3e6ea'); g.addColorStop(0.45, '#9ba1aa'); g.addColorStop(1, '#4a4f57'); c.fillStyle = g; c.beginPath(); c.arc(64, 64, 37, 0, 7); c.fill();
    for (var k = 0; k < 16; k++) { var a = k / 16 * Math.PI * 2; c.strokeStyle = 'rgba(25,27,31,0.55)'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(64 + Math.cos(a) * 22, 64 + Math.sin(a) * 22); c.lineTo(64 + Math.cos(a) * 36, 64 + Math.sin(a) * 36); c.stroke(); }
    c.strokeStyle = col; c.lineWidth = 4; c.beginPath(); c.arc(64, 64, 20, 0, 7); c.stroke();
    c.fillStyle = '#2a2c30'; c.beginPath(); c.arc(64, 64, 15, 0, 7); c.fill();
    c.fillStyle = lg(c, 54, 54, 74, 74, [[0, '#c9cdd3'], [1, '#575c64']]); c.beginPath(); c.arc(64, 64, 12, 0, 7); c.fill();
    // ojo del cable
    c.fillStyle = '#141518'; c.beginPath(); c.arc(64, 64, 4.5, 0, 7); c.fill(); c.strokeStyle = '#e8b84a'; c.lineWidth = 2; c.beginPath(); c.arc(64, 64, 6.5, 0, 7); c.stroke();
  }
  // disco cortador con dientes de carburo (gira debajo de la cabeza)
  function cutter(c) {
    c.fillStyle = '#16171a'; c.beginPath(); c.arc(64, 64, 58, 0, 7); c.fill();
    var g = c.createRadialGradient(56, 54, 6, 64, 64, 56); g.addColorStop(0, '#7f858e'); g.addColorStop(0.7, '#4b5058'); g.addColorStop(1, '#2d3036'); c.fillStyle = g; c.beginPath(); c.arc(64, 64, 54, 0, 7); c.fill();
    for (var k = 0; k < 14; k++) { var a = k / 14 * Math.PI * 2; c.save(); c.translate(64, 64); c.rotate(a);
      c.fillStyle = '#1b1c1f'; c.beginPath(); c.moveTo(44, -7); c.lineTo(62, -3); c.lineTo(62, 4); c.lineTo(44, 7); c.fill();
      c.fillStyle = '#d7dbe0'; c.beginPath(); c.moveTo(52, -4); c.lineTo(62, -2); c.lineTo(62, 2); c.lineTo(52, 3); c.fill(); c.restore(); }
    for (k = 0; k < 3; k++) { var a2 = k / 3 * Math.PI * 2; c.save(); c.translate(64, 64); c.rotate(a2); c.fillStyle = 'rgba(15,16,18,0.7)'; c.beginPath(); c.moveTo(14, -10); c.quadraticCurveTo(30, -20, 44, -6); c.lineTo(42, 4); c.quadraticCurveTo(28, -6, 14, 6); c.fill(); c.restore(); }
  }
  // grúa alta de titanio (V0.7.29.6): un solo taladro grande, visto desde arriba.
  // tBroca = la cara de corte que gira: brazos rectos de acero con pastillas de carburo, ranuras para el material y el eje al centro
  function bigBit(c) {
    c.fillStyle = 'rgba(0,0,0,0.4)'; c.beginPath(); c.arc(67, 68, 60, 0, 7); c.fill();
    c.fillStyle = '#121316'; c.beginPath(); c.arc(64, 64, 60, 0, 7); c.fill();
    var g = c.createRadialGradient(54, 52, 6, 64, 64, 57); g.addColorStop(0, '#8d949d'); g.addColorStop(0.6, '#5a6068'); g.addColorStop(1, '#33373d'); c.fillStyle = g; c.beginPath(); c.arc(64, 64, 57, 0, 7); c.fill();
    c.strokeStyle = '#1b1d21'; c.lineWidth = 2; c.beginPath(); c.arc(64, 64, 42, 0, 7); c.stroke(); c.beginPath(); c.arc(64, 64, 26, 0, 7); c.stroke();
    for (var k = 0; k < 6; k++) { var a = k / 6 * Math.PI * 2; c.save(); c.translate(64, 64); c.rotate(a);
      c.fillStyle = 'rgba(10,11,13,0.75)'; c.beginPath(); c.moveTo(14, 6); c.lineTo(55, 14); c.lineTo(55, 26); c.lineTo(14, 13); c.closePath(); c.fill(); /* ranura entre brazos */
      c.fillStyle = '#1b1d21'; c.fillRect(12, -7, 46, 14); c.fillStyle = lg(c, 0, -6, 0, 6, [[0, '#b9c0c8'], [0.5, '#8a919a'], [1, '#4f555d']]); c.fillRect(13, -5.5, 44, 11); /* brazo */
      for (var t = 0; t < 4; t++) { var x = 22 + t * 10; c.fillStyle = '#16171a'; c.fillRect(x, -8.5, 7, 5); c.fillStyle = '#e4e8ec'; c.fillRect(x + 1, -7.5, 5, 3); } /* pastillas de carburo */
      c.fillStyle = '#16171a'; c.fillRect(54, -6, 6, 12); c.fillStyle = '#d0d5db'; c.fillRect(55, -4.5, 4, 9); c.restore(); }
    c.fillStyle = '#16171a'; c.beginPath(); for (var h = 0; h < 6; h++) { var ah = h / 6 * Math.PI * 2 + Math.PI / 6; c.lineTo(64 + Math.cos(ah) * 15, 64 + Math.sin(ah) * 15); } c.closePath(); c.fill();
    c.fillStyle = lg(c, 52, 52, 76, 76, [[0, '#c6ccd3'], [1, '#5d636b']]); c.beginPath(); for (h = 0; h < 6; h++) { ah = h / 6 * Math.PI * 2 + Math.PI / 6; c.lineTo(64 + Math.cos(ah) * 12, 64 + Math.sin(ah) * 12); } c.closePath(); c.fill();
    c.fillStyle = '#2a2d31'; c.fillRect(60, 60, 8, 8);
  }
  // tMotor = el motor del taladro encima de la broca: caja cuadrada de planchas de titanio con remaches, aletas de enfriamiento,
  // dos cilindros hidráulicos a los costados, la entrada del cable y una franja de peligro. Sin luces ni círculos al centro
  function bigMotor(c) {
    c.fillStyle = 'rgba(0,0,0,0.4)'; c.fillRect(30, 32, 72, 72);
    c.fillStyle = '#16181c'; c.fillRect(26, 26, 76, 76);
    c.fillStyle = lg(c, 26, 26, 102, 102, [[0, '#dfe4ea'], [0.5, '#b4bcc6'], [1, '#7c8590']]); c.fillRect(29, 29, 70, 70);
    c.fillStyle = 'rgba(20,22,26,0.5)'; c.fillRect(29, 63, 70, 2); c.fillRect(63, 29, 2, 70);
    c.fillStyle = '#3a3f46'; [[33, 33], [91, 33], [33, 91], [91, 91], [61, 33], [61, 91], [33, 61], [91, 61]].forEach(function (p) { c.fillRect(p[0], p[1], 4, 4); });
    c.fillStyle = '#2b2f35'; c.fillRect(40, 40, 48, 48); c.fillStyle = '#4c535b'; for (var i = 0; i < 6; i++) c.fillRect(43, 43 + i * 7.5, 42, 4); /* aletas de enfriamiento */
    c.fillStyle = '#1d2024'; c.fillRect(56, 56, 16, 16); c.fillStyle = '#6b737c'; c.fillRect(59, 59, 10, 10); c.fillStyle = '#141518'; c.fillRect(62, 62, 4, 4); /* entrada del cable */
    [[10, 46], [104, 46]].forEach(function (p) { c.fillStyle = '#16181c'; c.fillRect(p[0], p[1], 14, 36); c.fillStyle = lg(c, p[0], 0, p[0] + 14, 0, [[0, '#9aa1aa'], [0.5, '#e4e8ec'], [1, '#6a717a']]); c.fillRect(p[0] + 2, p[1] + 2, 10, 32); c.fillStyle = '#e0b02a'; c.fillRect(p[0] + 2, p[1] + 14, 10, 4); }); /* cilindros hidráulicos */
    c.fillStyle = '#e0b02a'; c.fillRect(29, 95, 70, 4); c.fillStyle = '#16181c'; for (var k = 0; k < 7; k++) c.fillRect(31 + k * 10, 95, 5, 4);
  }
  // garra de 4 dedos: cerrada (dedos pegados) o abierta (dedos separados)
  function claw(c, open) {
    for (var k = 0; k < 4; k++) { c.save(); c.translate(64, 64); c.rotate(k * Math.PI / 2 + Math.PI / 4);
      var r0 = 26, r1 = open ? 60 : 46, w = open ? 9 : 10;
      c.fillStyle = 'rgba(0,0,0,0.35)'; c.beginPath(); c.moveTo(r0, -w + 2); c.lineTo(r1 + 2, -3); c.lineTo(r1 + 2, 6); c.lineTo(r0, w + 2); c.fill();
      c.fillStyle = '#26282c'; c.beginPath(); c.moveTo(r0, -w); c.lineTo(r1, -4); c.quadraticCurveTo(r1 + 5, 0, r1, 4); c.lineTo(r0, w); c.fill();
      c.fillStyle = lg(c, r0, -w, r1, w, [[0, '#a0a6af'], [1, '#5b6069']]); c.beginPath(); c.moveTo(r0, -w + 2); c.lineTo(r1 - 2, -2.5); c.lineTo(r1 - 2, 2.5); c.lineTo(r0, w - 2); c.fill();
      c.fillStyle = Y0; c.fillRect(r1 - 9, -3, 5, 6);
      c.restore(); }
  }
  // tolva de 3 x 2 casillas: el dibujo se hace en 192 x 128 y se aprieta a lo ancho (en el juego se estira de nuevo)
  function hopper(c, col) {
    c.save(); c.scale(128 / 192, 1);
    var R = rng(377);
    // losa de hormigón
    c.fillStyle = 'rgba(0,0,0,0.3)'; c.fillRect(6, 8, 186, 120);
    c.fillStyle = lg(c, 0, 0, 0, 128, [[0, '#bdb8ad'], [1, '#8f8a80']]); c.fillRect(2, 2, 188, 124);
    for (var i = 0; i < 90; i++) { c.fillStyle = 'rgba(' + (R() < 0.5 ? '0,0,0' : '255,255,255') + ',' + (0.05 + R() * 0.07) + ')'; c.fillRect(4 + R() * 184, 4 + R() * 120, 1 + R() * 3, 1 + R() * 2); }
    // borde con franjas del lado de la cantera (arriba)
    stripes(c, 2, 2, 188, 9, 7, Y0, DARK);
    // cuerpo de acero y embudo
    c.fillStyle = DARK; rr(c, 22, 16, 148, 100, 10); c.fill();
    c.fillStyle = lg(c, 22, 16, 170, 116, [[0, '#9ca2ab'], [0.5, '#6e747d'], [1, '#41454c']]); rr(c, 24, 18, 144, 96, 9); c.fill();
    var ox = 54, oy = 38, ow = 84, oh = 50;
    function face(pts, a, b) { c.fillStyle = lg(c, pts[0][0], pts[0][1], pts[2][0], pts[2][1], [[0, a], [1, b]]); c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); for (var k = 1; k < pts.length; k++) c.lineTo(pts[k][0], pts[k][1]); c.closePath(); c.fill(); }
    face([[30, 24], [162, 24], [ox + ow, oy], [ox, oy]], '#c7ccd2', '#7a8089');
    face([[30, 24], [ox, oy], [ox, oy + oh], [30, 108]], '#aab0b8', '#5f656e');
    face([[162, 24], [162, 108], [ox + ow, oy + oh], [ox + ow, oy]], '#4f545c', '#3a3e45');
    face([[30, 108], [ox, oy + oh], [ox + ow, oy + oh], [162, 108]], '#41454c', '#2d3036');
    c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = 2; [[30, 24, ox, oy], [162, 24, ox + ow, oy], [30, 108, ox, oy + oh], [162, 108, ox + ow, oy + oh]].forEach(function (l) { c.beginPath(); c.moveTo(l[0], l[1]); c.lineTo(l[2], l[3]); c.stroke(); });
    // boca oscura con la parrilla
    c.fillStyle = '#0c0c0e'; c.fillRect(ox, oy, ow, oh);
    c.fillStyle = 'rgba(70,60,50,0.55)'; for (i = 0; i < 18; i++) { c.beginPath(); c.arc(ox + 6 + R() * (ow - 12), oy + 6 + R() * (oh - 12), 2 + R() * 4, 0, 7); c.fill(); }
    c.fillStyle = '#5c616a'; for (i = 1; i < 7; i++) c.fillRect(ox + i * ow / 7 - 1.5, oy, 3, oh); c.fillRect(ox, oy + oh / 2 - 1.5, ow, 3);
    c.fillStyle = 'rgba(255,255,255,0.25)'; for (i = 1; i < 7; i++) c.fillRect(ox + i * ow / 7 - 1.5, oy, 1, oh);
    // postes de las esquinas y caja de control con la pantalla de la facción
    [[26, 20], [154, 20], [26, 100], [154, 100]].forEach(function (p) { c.fillStyle = '#26282c'; c.fillRect(p[0], p[1], 12, 12); c.fillStyle = '#7b818a'; c.fillRect(p[0] + 2, p[1] + 2, 8, 3); });
    c.fillStyle = '#26282c'; rr(c, 150, 96, 36, 26, 4); c.fill(); c.fillStyle = '#3d4047'; rr(c, 152, 98, 32, 22, 3); c.fill();
    c.fillStyle = col; c.fillRect(156, 102, 16, 9); c.fillStyle = 'rgba(255,255,255,0.45)'; c.fillRect(156, 102, 16, 2);
    c.fillStyle = '#e04a3a'; c.beginPath(); c.arc(178, 106, 2.6, 0, 7); c.fill(); c.fillStyle = '#5fd36b'; c.beginPath(); c.arc(178, 114, 2.6, 0, 7); c.fill();
    c.restore();
  }
  // boca de salida de la tolva (apunta hacia la derecha): canaleta corta con su luz del material
  function chute(c) {
    c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(30, 40, 92, 56);
    c.fillStyle = DARK; rr(c, 24, 34, 90, 60, 8); c.fill();
    c.fillStyle = lg(c, 0, 36, 0, 92, [[0, '#a3a9b2'], [0.5, '#6c727b'], [1, '#3d4148']]); rr(c, 26, 36, 86, 56, 7); c.fill();
    c.fillStyle = '#121315'; rr(c, 44, 48, 70, 32, 5); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.22)'; c.fillRect(30, 38, 78, 3);
    bolt(c, 34, 44, 2.4); bolt(c, 34, 84, 2.4);
  }
  function white(c) { c.fillStyle = '#fff'; c.fillRect(0, 0, 128, 128); }
  // terrón que la garra lleva: tierra, arena o roca (gris)
  function chunk(c) {
    var R = rng(55), pts = []; for (var k = 0; k < 11; k++) { var a = k / 11 * Math.PI * 2, r = 34 + R() * 16; pts.push([64 + Math.cos(a) * r, 64 + Math.sin(a) * r * 0.9]); }
    c.fillStyle = 'rgba(0,0,0,0.35)'; c.beginPath(); pts.forEach(function (p, i) { if (i) c.lineTo(p[0] + 4, p[1] + 5); else c.moveTo(p[0] + 4, p[1] + 5); }); c.fill();
    c.fillStyle = '#ffffff'; c.beginPath(); pts.forEach(function (p, i) { if (i) c.lineTo(p[0], p[1]); else c.moveTo(p[0], p[1]); }); c.fill();
    c.save(); c.clip();
    var g = c.createRadialGradient(46, 42, 6, 64, 64, 56); g.addColorStop(0, 'rgba(255,255,255,0.0)'); g.addColorStop(1, 'rgba(0,0,0,0.5)'); c.fillStyle = g; c.fillRect(0, 0, 128, 128);
    for (k = 0; k < 40; k++) { c.fillStyle = 'rgba(0,0,0,' + (0.1 + R() * 0.25) + ')'; c.beginPath(); c.arc(20 + R() * 88, 20 + R() * 88, 1 + R() * 4, 0, 7); c.fill(); }
    for (k = 0; k < 6; k++) { c.strokeStyle = 'rgba(0,0,0,0.35)'; c.lineWidth = 2; c.beginPath(); var x = 30 + R() * 68, y = 30 + R() * 68; c.moveTo(x, y); c.lineTo(x + (R() - 0.5) * 30, y + (R() - 0.5) * 30); c.stroke(); }
    c.restore();
  }

  // ---------- grúa básica: madera, piedra, cuerda y polea ----------
  var W0 = '#b98a55', W1 = '#8a5f33', W2 = '#5a3b1d', ROPE = '#c9b07a';
  function plank(c, x, y, w, h, R, horiz) {
    c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(x + 2, y + 3, w, h);
    c.fillStyle = horiz ? lg(c, 0, y, 0, y + h, [[0, '#d7a86d'], [0.3, W0], [1, W2]]) : lg(c, x, 0, x + w, 0, [[0, '#d7a86d'], [0.3, W0], [1, W2]]); c.fillRect(x, y, w, h);
    c.strokeStyle = 'rgba(60,35,15,0.45)'; c.lineWidth = 1.2;
    for (var k = 0; k < 4; k++) { c.beginPath(); if (horiz) { var yy = y + 3 + R() * (h - 6); c.moveTo(x, yy); c.bezierCurveTo(x + w * 0.3, yy + (R() - 0.5) * 4, x + w * 0.6, yy + (R() - 0.5) * 4, x + w, yy); } else { var xx = x + 3 + R() * (w - 6); c.moveTo(xx, y); c.bezierCurveTo(xx + (R() - 0.5) * 4, y + h * 0.3, xx + (R() - 0.5) * 4, y + h * 0.6, xx, y + h); } c.stroke(); }
    if (R() < 0.7) { c.fillStyle = 'rgba(60,35,15,0.6)'; c.beginPath(); c.ellipse(x + w * (0.2 + R() * 0.6), y + h * (0.2 + R() * 0.6), 2.5, 1.6, horiz ? 0 : 1.57, 0, 7); c.fill(); }
  }
  function stoneBlock(c, x, y, w, h, R) { c.fillStyle = 'rgba(0,0,0,0.35)'; rr(c, x + 2, y + 3, w, h, 5); c.fill(); var l = 52 + R() * 14; c.fillStyle = lg(c, x, y, x + w, y + h, [[0, 'hsl(35,8%,' + (l + 10) + '%)'], [1, 'hsl(30,8%,' + (l - 14) + '%)']]); rr(c, x, y, w, h, 5); c.fill(); c.fillStyle = 'rgba(255,255,255,0.18)'; c.fillRect(x + 3, y + 2, w - 6, 2); for (var k = 0; k < 6; k++) { c.fillStyle = 'rgba(0,0,0,0.15)'; c.fillRect(x + R() * w, y + R() * h, 2, 2); } }
  function lash(c, x, y, w, h) { c.strokeStyle = '#6e5a34'; c.lineWidth = 3; for (var k = 0; k < 4; k++) { c.beginPath(); c.moveTo(x, y + k * h / 3.2); c.lineTo(x + w, y + k * h / 3.2 + 3); c.stroke(); } c.strokeStyle = ROPE; c.lineWidth = 1.5; for (k = 0; k < 4; k++) { c.beginPath(); c.moveTo(x, y + k * h / 3.2 - 1); c.lineTo(x + w, y + k * h / 3.2 + 2); c.stroke(); } }
  // riel de madera sobre bloques de piedra (corre de arriba abajo y se repite)
  function railW(c) {
    var R = rng(311);
    stoneBlock(c, 36, 4, 56, 52, R); stoneBlock(c, 38, 68, 52, 54, R);
    plank(c, 50, 0, 28, 128, R, false);
    c.fillStyle = 'rgba(40,40,44,0.8)'; c.fillRect(58, 0, 12, 128); c.fillStyle = '#8a8f97'; c.fillRect(60, 0, 3, 128);
    [24, 88].forEach(function (y) { c.fillStyle = '#2a2b2e'; c.beginPath(); c.arc(54, y, 2.4, 0, 7); c.fill(); c.beginPath(); c.arc(74, y, 2.4, 0, 7); c.fill(); });
  }
  function railStopW(c) { var R = rng(17); stoneBlock(c, 34, 50, 60, 70, R); plank(c, 38, 42, 52, 16, R, true); lash(c, 38, 44, 52, 12); }
  // puente de dos troncos con tablones cruzados y cuerdas (corre de izquierda a derecha)
  function girderW(c) {
    var R = rng(523);
    for (var k = 0; k < 4; k++) { var x = k * 32 + 4; plank(c, x, 30, 22, 68, R, false); }
    function log(y) { c.fillStyle = 'rgba(0,0,0,0.35)'; c.fillRect(0, y + 4, 128, 24); c.fillStyle = lg(c, 0, y, 0, y + 24, [[0, '#d2a266'], [0.35, W0], [0.8, W1], [1, W2]]); c.fillRect(0, y, 128, 24); c.strokeStyle = 'rgba(70,40,15,0.45)'; c.lineWidth = 1.3; for (var j = 0; j < 5; j++) { var yy = y + 4 + R() * 16; c.beginPath(); c.moveTo(0, yy); c.bezierCurveTo(40, yy + (R() - 0.5) * 5, 90, yy + (R() - 0.5) * 5, 128, yy); c.stroke(); } c.fillStyle = 'rgba(255,240,210,0.25)'; c.fillRect(0, y + 3, 128, 2); }
    log(14); log(90);
    [16, 80].forEach(function (x) { lash(c, x, 14, 12, 24); lash(c, x, 90, 12, 24); });
  }
  // cabezal de madera con dos ruedas de madera sobre el riel
  function endTruckW(c, col) {
    var R = rng(77);
    [12, 96].forEach(function (y) { c.fillStyle = '#2e1f10'; rr(c, 48, y, 32, 20, 6); c.fill(); c.fillStyle = W1; c.beginPath(); c.ellipse(64, y + 10, 14, 7, 0, 0, 7); c.fill(); c.fillStyle = '#3a3c40'; c.fillRect(50, y + 8, 28, 4); });
    plank(c, 34, 22, 60, 84, R, false);
    c.fillStyle = 'rgba(60,35,15,0.5)'; c.fillRect(34, 50, 60, 2); c.fillRect(34, 78, 60, 2);
    c.fillStyle = '#3a3c40'; c.fillRect(34, 28, 60, 5); c.fillRect(34, 95, 60, 5);
    [[38, 30], [90, 30], [38, 97], [90, 97]].forEach(function (p) { bolt(c, p[0], p[1], 2); });
    c.fillStyle = col; c.beginPath(); c.moveTo(48, 58); c.lineTo(80, 58); c.lineTo(76, 72); c.lineTo(52, 72); c.fill(); c.fillStyle = 'rgba(255,255,255,0.3)'; c.fillRect(50, 58, 28, 2);
  }
  // carro de madera con el torno de cuerda (3 cuadros) y su manivela
  function trolleyW(c, f, col) {
    var R = rng(901);
    plank(c, 14, 14, 100, 22, R, true); plank(c, 14, 92, 100, 22, R, true);
    plank(c, 18, 14, 16, 100, R, false); plank(c, 94, 14, 16, 100, R, false);
    // torno
    c.fillStyle = '#2e1f10'; rr(c, 30, 42, 68, 34, 6); c.fill();
    c.save(); rr(c, 32, 44, 64, 30, 5); c.clip();
    c.fillStyle = lg(c, 0, 44, 0, 74, [[0, '#5a3b1d'], [0.4, '#c49a62'], [0.6, '#d9b47c'], [1, '#4a2f15']]); c.fillRect(32, 44, 64, 30);
    c.strokeStyle = 'rgba(110,90,52,0.95)'; c.lineWidth = 3;
    for (var k = -2; k < 20; k++) { var x = 32 + k * 4 + f * 1.33; c.beginPath(); c.moveTo(x, 44); c.lineTo(x + 3, 74); c.stroke(); }
    c.strokeStyle = ROPE; c.lineWidth = 1.2; for (k = -2; k < 20; k++) { x = 32 + k * 4 + f * 1.33; c.beginPath(); c.moveTo(x - 0.5, 44); c.lineTo(x + 2.5, 74); c.stroke(); }
    c.restore();
    // manivela con su rueda de rayos
    c.save(); c.translate(108, 59); c.rotate(f * 2.1); c.strokeStyle = W2; c.lineWidth = 4; c.beginPath(); c.arc(0, 0, 14, 0, 7); c.stroke(); for (k = 0; k < 4; k++) { c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(k * 1.57) * 14, Math.sin(k * 1.57) * 14); c.stroke(); } c.fillStyle = '#3a3c40'; c.beginPath(); c.arc(0, 0, 4, 0, 7); c.fill(); c.restore();
    c.fillStyle = col; c.fillRect(40, 98, 30, 8); c.fillStyle = 'rgba(255,255,255,0.3)'; c.fillRect(40, 98, 30, 2);
    c.fillStyle = '#120c06'; c.beginPath(); c.arc(84, 102, 7, 0, 7); c.fill(); c.strokeStyle = '#8a8f97'; c.lineWidth = 2; c.beginPath(); c.arc(84, 102, 7, 0, 7); c.stroke();
  }
  // cabeza: bloque de polea de madera con zunchos de hierro
  function headW(c, col) {
    var R = rng(41);
    c.fillStyle = 'rgba(0,0,0,0.35)'; rr(c, 34, 30, 66, 72, 12); c.fill();
    plank(c, 30, 26, 66, 72, R, false);
    c.fillStyle = '#3a3c40'; c.fillRect(30, 38, 66, 7); c.fillRect(30, 80, 66, 7); c.fillStyle = 'rgba(255,255,255,0.25)'; c.fillRect(30, 38, 66, 2); c.fillRect(30, 80, 66, 2);
    c.fillStyle = '#2e1f10'; c.beginPath(); c.ellipse(63, 62, 13, 18, 0, 0, 7); c.fill();
    c.fillStyle = lg(c, 52, 46, 74, 78, [[0, '#d2a266'], [1, W2]]); c.beginPath(); c.ellipse(63, 62, 9, 15, 0, 0, 7); c.fill();
    c.strokeStyle = ROPE; c.lineWidth = 3; c.beginPath(); c.moveTo(63, 26); c.lineTo(63, 98); c.stroke();
    c.fillStyle = col; c.beginPath(); c.arc(63, 62, 3.5, 0, 7); c.fill();
  }
  // barrena de hierro: espiral vista desde arriba (gira)
  function auger(c) {
    c.fillStyle = '#17181b'; c.beginPath(); c.arc(64, 64, 46, 0, 7); c.fill();
    for (var k = 0; k < 2; k++) { c.save(); c.translate(64, 64); c.rotate(k * Math.PI);
      c.fillStyle = lg(c, 0, -44, 0, 44, [[0, '#c7ccd2'], [1, '#4b5058']]); c.beginPath(); c.moveTo(0, 0);
      for (var a = 0; a <= 3.4; a += 0.2) { var r = 8 + a * 11; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
      for (a = 3.4; a >= 0; a -= 0.2) { r = 4 + a * 9.5; c.lineTo(Math.cos(a + 0.35) * r, Math.sin(a + 0.35) * r); }
      c.fill(); c.restore(); }
    c.fillStyle = '#5b6069'; c.beginPath(); c.arc(64, 64, 9, 0, 7); c.fill(); c.fillStyle = '#d8dce2'; c.beginPath(); c.arc(62, 62, 3, 0, 7); c.fill();
  }
  // cubo de madera con zunchos que cuelga de la cuerda: lleno (con lo que lleva se dibuja encima) o vacío
  function bucketW(c, open) {
    var R = rng(open ? 8 : 9);
    c.fillStyle = 'rgba(0,0,0,0.35)'; c.beginPath(); c.arc(69, 70, 40, 0, 7); c.fill();
    c.fillStyle = W2; c.beginPath(); c.arc(64, 64, 40, 0, 7); c.fill();
    for (var k = 0; k < 12; k++) { var a0 = k / 12 * Math.PI * 2, a1 = (k + 1) / 12 * Math.PI * 2; c.fillStyle = 'hsl(30,' + (40 + R() * 10) + '%,' + (34 + R() * 10) + '%)'; c.beginPath(); c.moveTo(64 + Math.cos(a0) * 28, 64 + Math.sin(a0) * 28); c.arc(64, 64, 38, a0, a1); c.lineTo(64 + Math.cos(a1) * 28, 64 + Math.sin(a1) * 28); c.arc(64, 64, 28, a1, a0, true); c.fill(); }
    c.strokeStyle = '#3a3c40'; c.lineWidth = 4; c.beginPath(); c.arc(64, 64, 37, 0, 7); c.stroke(); c.beginPath(); c.arc(64, 64, 30, 0, 7); c.stroke();
    c.fillStyle = open ? '#1a120a' : '#2a1c10'; c.beginPath(); c.arc(64, 64, 27, 0, 7); c.fill();
    c.strokeStyle = ROPE; c.lineWidth = 3; c.beginPath(); c.moveTo(26, 64); c.quadraticCurveTo(64, open ? 36 : 50, 102, 64); c.stroke();
  }
  // tolva de madera (3 x 2): cajón de tablas con embudo y parrilla de varas
  function hopperW(c, col) {
    c.save(); c.scale(128 / 192, 1);
    var R = rng(733);
    for (var i = 0; i < 5; i++) stoneBlock(c, 4 + i * 37, 4, 34, 120, R);
    for (i = 0; i < 6; i++) plank(c, 20 + i * 25, 14, 23, 100, R, false);
    plank(c, 16, 10, 160, 14, R, true); plank(c, 16, 104, 160, 14, R, true);
    var ox = 56, oy = 38, ow = 80, oh = 52;
    c.fillStyle = 'rgba(25,15,6,0.55)'; c.beginPath(); c.moveTo(26, 26); c.lineTo(166, 26); c.lineTo(ox + ow, oy); c.lineTo(ox, oy); c.fill();
    c.fillStyle = 'rgba(25,15,6,0.35)'; c.beginPath(); c.moveTo(26, 26); c.lineTo(ox, oy); c.lineTo(ox, oy + oh); c.lineTo(26, 102); c.fill();
    c.fillStyle = 'rgba(25,15,6,0.7)'; c.beginPath(); c.moveTo(166, 26); c.lineTo(166, 102); c.lineTo(ox + ow, oy + oh); c.lineTo(ox + ow, oy); c.fill();
    c.fillStyle = 'rgba(25,15,6,0.8)'; c.beginPath(); c.moveTo(26, 102); c.lineTo(ox, oy + oh); c.lineTo(ox + ow, oy + oh); c.lineTo(166, 102); c.fill();
    c.fillStyle = '#0d0905'; c.fillRect(ox, oy, ow, oh);
    for (i = 1; i < 7; i++) { c.fillStyle = W1; c.fillRect(ox + i * ow / 7 - 2, oy - 2, 4, oh + 4); c.fillStyle = 'rgba(255,230,190,0.25)'; c.fillRect(ox + i * ow / 7 - 2, oy - 2, 1, oh + 4); }
    [[16, 10], [168, 10], [16, 108], [168, 108]].forEach(function (p) { c.fillStyle = '#3a3c40'; c.fillRect(p[0], p[1], 10, 10); });
    lash(c, 18, 16, 8, 90); lash(c, 168, 16, 8, 90);
    c.fillStyle = col; c.beginPath(); c.moveTo(150, 108); c.lineTo(178, 108); c.lineTo(174, 120); c.lineTo(154, 120); c.fill();
    c.restore();
  }
  function chuteW(c) { var R = rng(5); plank(c, 26, 34, 90, 14, R, true); plank(c, 26, 80, 90, 14, R, true); c.fillStyle = '#140d06'; c.fillRect(30, 48, 86, 32); plank(c, 22, 34, 10, 60, R, false); lash(c, 22, 40, 10, 48); }

  // esquinas del marco: bloque de hormigón con placa de acero (media) o piedra con un poste amarrado (básica)
  function cornerM(c) {
    c.fillStyle = 'rgba(0,0,0,0.3)'; rr(c, 22, 24, 90, 90, 10); c.fill();
    c.fillStyle = lg(c, 18, 18, 110, 110, [[0, '#cbc7bd'], [1, '#8e897f']]); rr(c, 18, 18, 92, 92, 10); c.fill();
    c.fillStyle = '#2a2c30'; rr(c, 34, 34, 60, 60, 6); c.fill();
    c.fillStyle = lg(c, 36, 36, 92, 92, [[0, '#a7adb6'], [1, '#575c64']]); rr(c, 36, 36, 56, 56, 5); c.fill();
    stripes(c, 40, 40, 48, 10, 6, Y0, DARK);
    bolt(c, 44, 82, 3); bolt(c, 84, 82, 3); bolt(c, 44, 60, 3); bolt(c, 84, 60, 3);
  }
  function cornerW(c) {
    var R = rng(919); stoneBlock(c, 16, 16, 96, 96, R);
    c.fillStyle = 'rgba(0,0,0,0.35)'; c.beginPath(); c.arc(68, 68, 24, 0, 7); c.fill();
    c.fillStyle = '#5a3b1d'; c.beginPath(); c.arc(64, 64, 24, 0, 7); c.fill();
    var g = c.createRadialGradient(58, 58, 2, 64, 64, 22); g.addColorStop(0, '#d7a86d'); g.addColorStop(1, '#8a5f33'); c.fillStyle = g; c.beginPath(); c.arc(64, 64, 20, 0, 7); c.fill();
    c.strokeStyle = 'rgba(70,40,15,0.6)'; c.lineWidth = 1.5; for (var k = 1; k < 4; k++) { c.beginPath(); c.arc(64, 64, k * 5, 0, 7); c.stroke(); }
    c.strokeStyle = ROPE; c.lineWidth = 3; c.beginPath(); c.arc(64, 64, 25, 0, 7); c.stroke();
  }
  // versión de cobre de una pieza de madera (la grúa básica mejorada con cobre): lo que es madera pasa a cobre, el resto queda igual
  // gray = true: para piezas de acero (granja). Lo gris pasa a la misma rampa de cobre que la madera de la grúa básica
  function copperize(draw, gray) {
    return function (c) {
      var o = document.createElement('canvas'); o.width = o.height = 128; var oc = o.getContext('2d'); draw(oc);
      var id = oc.getImageData(0, 0, 128, 128), d = id.data;
      for (var i = 0; i < d.length; i += 4) {
        if (d[i + 3] < 8) continue; var r = d[i], g = d[i + 1], b = d[i + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b);
        var sat = (mx - mn) / (mx + 1), lum = 0.3 * r + 0.59 * g + 0.11 * b;
        if (gray) { if (lum < 58 || (g > r + 18 && g > b)) continue; lum = lum * 0.66; } // todo el acero y la pintura pasa a cobre; las luces verdes de la facción quedan
        else if (!(r >= g && g >= b - 6 && r - b > 22 && sat > 0.18)) continue; // solo lo café (madera)
        var t = Math.min(1, lum / 200), A, B, u;
        t = Math.min(1, Math.pow(t, 0.8) * 1.15); if (t < 0.4) { A = [48, 16, 8]; B = [182, 84, 40]; u = t / 0.4; } else { A = [182, 84, 40]; B = [248, 178, 120]; u = (t - 0.4) / 0.6; }
        d[i] = A[0] + (B[0] - A[0]) * u; d[i + 1] = A[1] + (B[1] - A[1]) * u; d[i + 2] = A[2] + (B[2] - A[2]) * u;
      }
      oc.putImageData(id, 0, 0);
      // un brillo de metal pulido
      var gl = oc.createLinearGradient(0, 0, 128, 128); gl.addColorStop(0.3, 'rgba(255,236,210,0)'); gl.addColorStop(0.42, 'rgba(255,236,210,0.34)'); gl.addColorStop(0.5, 'rgba(255,236,210,0.06)'); gl.addColorStop(0.58, 'rgba(255,236,210,0.26)'); gl.addColorStop(0.7, 'rgba(255,236,210,0)');
      oc.globalCompositeOperation = 'source-atop'; oc.fillStyle = gl; oc.fillRect(0, 0, 128, 128); oc.globalCompositeOperation = 'source-over';
      c.drawImage(o, 0, 0);
    };
  }
  // titanio: la pintura amarilla de la grúa media pasa a titanio (gris claro azulado) y el acero se aclara; encima, partes eléctricas de oro y estaño
  function titanize(draw, deco) {
    return function (c) {
      var o = document.createElement('canvas'); o.width = o.height = 128; var oc = o.getContext('2d'); draw(oc);
      var id = oc.getImageData(0, 0, 128, 128), d = id.data;
      for (var i = 0; i < d.length; i += 4) {
        if (d[i + 3] < 8) continue; var r = d[i], g = d[i + 1], b = d[i + 2], mx = Math.max(r, g, b), mn = Math.min(r, g, b), sat = (mx - mn) / (mx + 1), lum = 0.3 * r + 0.59 * g + 0.11 * b;
        if (g > r + 18 && g > b) continue; // luces verdes de la facción
        var paint = r >= g && g >= b - 4 && sat > 0.25, t = Math.min(1, lum / (paint ? 215 : 235)), A, B, u;
        if (!paint && sat > 0.2) continue;
        if (t < 0.45) { A = [34, 38, 46]; B = [118, 128, 142]; u = t / 0.45; } else { A = [118, 128, 142]; B = [232, 238, 246]; u = (t - 0.45) / 0.55; }
        d[i] = A[0] + (B[0] - A[0]) * u; d[i + 1] = A[1] + (B[1] - A[1]) * u; d[i + 2] = A[2] + (B[2] - A[2]) * u;
      }
      oc.putImageData(id, 0, 0);
      var gl = oc.createLinearGradient(0, 0, 128, 128); gl.addColorStop(0.35, 'rgba(230,240,255,0)'); gl.addColorStop(0.47, 'rgba(230,240,255,0.22)'); gl.addColorStop(0.6, 'rgba(230,240,255,0)');
      oc.globalCompositeOperation = 'source-atop'; oc.fillStyle = gl; oc.fillRect(0, 0, 128, 128); oc.globalCompositeOperation = 'source-over';
      c.drawImage(o, 0, 0); if (deco) deco(c);
    };
  }
  // caja eléctrica de estaño con contactos de oro
  function elecBox(c, x, y, w, hh) {
    c.fillStyle = '#1d2024'; c.fillRect(x - 2, y - 2, w + 4, hh + 4); c.fillStyle = '#aeb3b8'; c.fillRect(x, y, w, hh); c.fillStyle = 'rgba(255,255,255,0.4)'; c.fillRect(x, y, w, 2);
    var n = Math.max(2, Math.floor(w / 9)); for (var k = 0; k < n; k++) { var cx = x + (k + 0.5) * w / n; c.fillStyle = '#7a5a10'; c.fillRect(cx - 3, y + hh * 0.3, 6, hh * 0.45); c.fillStyle = '#f2c445'; c.fillRect(cx - 2, y + hh * 0.3, 4, hh * 0.4); }
  }
  root.ExorCraneArt = {
    copperize: copperize, titanize: titanize,
    // ícono del menú: dos rieles, el puente cruzando y el carro al medio
    icon: function (k, c, col) {
      var w = k === 'gruaB', R = w ? railW : rail, tt = k === 'gruaA', V = w ? girderW : girder, C = w ? function (cc) { trolleyW(cc, 0, col); } : function (cc) { trolley(cc, 0, col); };
      [[6, 0], [86, 0]].forEach(function (p) { c.save(); c.translate(p[0], 4); c.scale(0.28, 0.94); c.translate(-30, 0); R(c); c.restore(); });
      c.save(); c.translate(4, 44); c.scale(0.94, 0.32); V(c); c.restore();
      c.save(); c.translate(46, 40); c.scale(0.36, 0.36); C(c); c.restore();
      c.save(); c.translate(50, 82); c.scale(0.22, 0.22); (w ? headW : head)(c, col); c.restore();
    },
    list: function (col) {
      var L = [['gRiel', rail], ['gTope', railStop], ['gViga', girder], ['gCabezal', function (c) { endTruck(c, col); }],
        ['gCarro0', function (c) { trolley(c, 0, col); }], ['gCarro1', function (c) { trolley(c, 1, col); }], ['gCarro2', function (c) { trolley(c, 2, col); }],
        ['gCabeza', function (c) { head(c, col); }], ['gCorte', cutter], ['gGarra0', function (c) { claw(c, false); }], ['gGarra1', function (c) { claw(c, true); }],
        ['gTolva', function (c) { hopper(c, col); }], ['gBoca', chute], ['gBlanco', white], ['gTerron', chunk],
        ['wRiel', railW], ['wTope', railStopW], ['wViga', girderW], ['wCabezal', function (c) { endTruckW(c, col); }],
        ['wCarro0', function (c) { trolleyW(c, 0, col); }], ['wCarro1', function (c) { trolleyW(c, 1, col); }], ['wCarro2', function (c) { trolleyW(c, 2, col); }],
        ['wCabeza', function (c) { headW(c, col); }], ['wCorte', auger], ['wGarra0', function (c) { bucketW(c, false); }], ['wGarra1', function (c) { bucketW(c, true); }],
        ['wTolva', function (c) { hopperW(c, col); }], ['wBoca', chuteW], ['gEsquina', cornerM], ['wEsquina', cornerW]];
      // la grúa alta de titanio (t*): las piezas de la media en titanio, con cajas eléctricas de estaño y contactos de oro
      var G0 = {}; L.forEach(function (e) { G0[e[0]] = e[1]; });
      var TD = { Cabezal: function (c) { elecBox(c, 40, 50, 48, 22); }, Carro0: function (c) { elecBox(c, 14, 14, 30, 16); elecBox(c, 84, 14, 30, 16); }, Carro1: function (c) { elecBox(c, 14, 14, 30, 16); elecBox(c, 84, 14, 30, 16); }, Carro2: function (c) { elecBox(c, 14, 14, 30, 16); elecBox(c, 84, 14, 30, 16); }, Cabeza: function (c) { c.strokeStyle = '#f2c445'; c.lineWidth = 4; c.beginPath(); c.arc(64, 64, 30, 0, 7); c.stroke(); }, Tolva: function (c) { elecBox(c, 46, 6, 36, 14); } };
      var TT = ['Riel', 'Tope', 'Viga', 'Cabezal', 'Carro0', 'Carro1', 'Carro2', 'Cabeza', 'Corte', 'Garra0', 'Garra1', 'Tolva', 'Boca', 'Esquina'].filter(function (n) { return G0['g' + n]; }).map(function (n) { return ['t' + n, titanize(G0['g' + n], TD[n])]; });
      // la misma grúa básica con piezas de cobre (c*)
      var W = L.filter(function (e) { return e[0].charAt(0) === 'w'; }).map(function (e) { return ['c' + e[0].slice(1), copperize(e[1])]; });
      return L.concat(W, TT, [['tBroca', bigBit], ['tMotor', bigMotor]]);
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);

;(function (r) { (r.__EXV = r.__EXV || {})['cranesprites.js'] = '0.7.29.6'; /*EXV*/ })(typeof window !== 'undefined' ? window : globalThis);
