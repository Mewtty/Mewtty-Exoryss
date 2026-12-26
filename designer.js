// Exoryss · editor de diseños: el jugador dibuja en cuadritos (vista desde arriba) una construcción o una pieza,
// con los colores de los materiales del juego y una capa aparte para lo que gira (un cañón, unas aspas).
// Sirve de referencia: COPIAR CÓDIGO da un texto corto para pegarlo en el chat, y PEGAR CÓDIGO lo vuelve a abrir.
// Todo vive en una capa encima del juego; los diseños se guardan en este teléfono (6 espacios).
;(function (root) {
  'use strict';
  var PX = 16, MAXT = 4, SLOTS = 6, KEY = 'exo_designs', ALPHA = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
  // la paleta: los colores de los materiales del juego (el 0 es vacío)
  var PAL = [null,
    ['Contorno', '#1b1c1f'], ['Negro', '#2a2c30'], ['Gris oscuro', '#4a4f55'], ['Gris', '#8a9098'], ['Gris claro', '#c2c9d2'], ['Blanco', '#f4f7fa'],
    ['Cobre oscuro', '#6a2e14'], ['Cobre', '#b65428'], ['Cobre claro', '#e39a62'],
    ['Hierro oscuro', '#3e3b38'], ['Hierro', '#77726c'], ['Hierro claro', '#a8a29a'],
    ['Plancha oscura', '#4a5058'], ['Plancha', '#9aa3ae'], ['Plancha clara', '#d6dde5'],
    ['Titanio', '#76808e'], ['Cemento', '#aeaba3'], ['Cemento claro', '#d2cfc7'],
    ['Madera oscura', '#5a3818'], ['Madera', '#8a5a32'], ['Madera clara', '#c9a070'],
    ['Verde militar oscuro', '#3a4330'], ['Verde militar', '#5a6644'], ['Verde militar claro', '#7b8860'],
    ['Oro', '#e8b93a'], ['Amarillo peligro', '#e2b52e'], ['Fuego', '#ff7a22'], ['Rojo', '#d9534f'], ['Vidrio', '#7fc8ff'], ['Verde facción', '#8dff9e'],
    ['Aluminio', '#dfe5ec'], ['Bauxita', '#b0603a'], ['Azufre', '#d8c44a'], ['Carbón', '#17171a'], ['Agua', '#3d7fb8'], ['Piedra', '#9a9a9e']];
  var TOOLS = [['lapiz', 'LÁPIZ'], ['goma', 'GOMA'], ['balde', 'BALDE'], ['linea', 'LÍNEA'], ['rect', 'RECTÁNGULO'], ['gotero', 'GOTERO'], ['mover', 'MOVER']];

  var D = null, el = null, cv = null, g = null, pv = null, pg = null, wrap = null, raf = 0;
  function fresh(w, h) { return { w: w, h: h, name: '', L: [new Uint8Array(w * PX * h * PX), new Uint8Array(w * PX * h * PX)] }; }
  var S = { tool: 'lapiz', col: 8, layer: 0, mirror: false, grid: true, zoom: 0, showOther: true, undo: [], redo: [], drag: null };

  // ---- código corto: EXD1.<ancho><alto>.<nombre>.<capa base>.<capa que gira>; cada capa en tramos (color y cuántos se repiten) ----
  function rle(a) { var o = '', i = 0; while (i < a.length) { var c = a[i], n = 1; while (i + n < a.length && a[i + n] === c && n < 46655) n++; o += ALPHA[c] + (n > 1 ? '(' + (n - 1).toString(36) + ')' : ''); i += n; } return o; }
  function unrle(s, len) { var a = new Uint8Array(len), i = 0, k = 0; while (k < s.length && i < len) { var c = ALPHA.indexOf(s[k++]); if (c < 0 || c >= PAL.length) c = 0; var n = 1; if (s[k] === '(') { var e = s.indexOf(')', k); n = parseInt(s.slice(k + 1, e), 36) + 1; k = e + 1; } for (var j = 0; j < n && i < len; j++) a[i++] = c; } return a; }
  function b64n(t) { try { return btoa(unescape(encodeURIComponent(t))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); } catch (e) { return ''; } }
  function unb64n(t) { try { return decodeURIComponent(escape(atob(t.replace(/-/g, '+').replace(/_/g, '/')))); } catch (e) { return ''; } }
  function encode(d) { return 'EXD1.' + d.w + d.h + '.' + b64n((d.name || '').slice(0, 30)) + '.' + rle(d.L[0]) + '.' + (d.L[1].some(function (v) { return v; }) ? rle(d.L[1]) : ''); }
  function decode(t) {
    t = String(t || '').replace(/\s+/g, ''); var i = t.indexOf('EXD1.'); if (i < 0) return null; var p = t.slice(i).split('.');
    var w = +p[1].charAt(0), h = +p[1].charAt(1); if (!(w >= 1 && w <= MAXT && h >= 1 && h <= MAXT)) return null;
    var d = fresh(w, h), n = w * PX * h * PX; d.name = unb64n(p[2] || '').slice(0, 30); d.L[0] = unrle(p[3] || '', n); d.L[1] = unrle(p[4] || '', n); return d;
  }
  function slots() { try { var a = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
  function saveSlots(a) { try { localStorage.setItem(KEY, JSON.stringify(a.slice(0, SLOTS))); return true; } catch (e) { return false; } }

  function css() {
    if (document.getElementById('exdCss')) return; var s = document.createElement('style'); s.id = 'exdCss';
    s.textContent = '#exd{position:fixed;inset:0;z-index:80;display:flex;flex-direction:column;background:#10140e;color:#e6ead8;font:14px/1.4 system-ui,sans-serif;padding:calc(6px + env(safe-area-inset-top)) calc(6px + env(safe-area-inset-right)) calc(6px + env(safe-area-inset-bottom)) calc(6px + env(safe-area-inset-left));gap:6px}'
      + '#exd .top{display:flex;gap:6px;align-items:center;flex-wrap:wrap}#exd .top b{font-size:15px;letter-spacing:.06em;margin-right:auto}'
      + '#exd .body{flex:1;display:flex;gap:8px;min-height:0}#exd .cw{flex:1;overflow:auto;background:#0a0c08;border:1px solid #39412d;border-radius:8px;display:grid;place-items:center;touch-action:pan-x pan-y}'
      + '#exd .cw.draw{touch-action:none}#exd canvas.ed{display:block;image-rendering:pixelated;cursor:crosshair}'
      + '#exd .side{width:min(330px,42%);overflow:auto;display:flex;flex-direction:column;gap:8px}'
      + '#exd .row{display:flex;flex-wrap:wrap;gap:5px}#exd button{min-height:38px;padding:0 10px;border-radius:6px;border:1px solid #4f5a3a;background:#1d2318;color:#e6ead8;font:600 12px system-ui,sans-serif;letter-spacing:.04em}'
      + '#exd button.on{background:#e2b52e;color:#1b1c1f;border-color:#e2b52e}#exd button:disabled{opacity:.4}'
      + '#exd .pal{display:grid;grid-template-columns:repeat(9,1fr);gap:4px}#exd .pal button{min-height:30px;padding:0;border:2px solid #1b1c1f}#exd .pal button.on{outline:3px solid #e2b52e;outline-offset:1px}'
      + '#exd .lab{font-size:12px;opacity:.8}#exd input,#exd textarea{width:100%;font-size:16px;border-radius:6px;border:1px solid #4f5a3a;background:#0a0c08;color:#e6ead8;padding:8px}'
      + '#exd textarea{height:90px;font-family:monospace;font-size:12px}#exd .pv{display:flex;gap:8px;align-items:center}#exd .pv canvas{border-radius:6px;background:#9e9b93}'
      + '@media (orientation:portrait){#exd .body{flex-direction:column}#exd .side{width:100%;max-height:48%}#exd .pal{grid-template-columns:repeat(12,1fr)}}';
    document.head.appendChild(s);
  }
  function btn(t, f, cls) { var b = document.createElement('button'); b.textContent = t; if (cls) b.className = cls; b.addEventListener('click', function (e) { e.stopPropagation(); f(b); }); return b; }
  function div(cls, t) { var d = document.createElement('div'); if (cls) d.className = cls; if (t) d.textContent = t; return d; }

  function cell() { var base = Math.max(4, Math.floor(Math.min((wrap.clientWidth - 12) / (D.w * PX), (wrap.clientHeight - 12) / (D.h * PX)))); return Math.max(2, base + S.zoom * 2); }
  function resize() { var c = cell(); cv.width = D.w * PX * c; cv.height = D.h * PX * c; draw(); }
  function draw() {
    if (!cv) return; var c = cell(), W = D.w * PX, H = D.h * PX;
    g.fillStyle = '#9e9b93'; g.fillRect(0, 0, cv.width, cv.height);
    for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) if ((x + y) % 2) { g.fillStyle = 'rgba(0,0,0,0.06)'; g.fillRect(x * c, y * c, c, c); }
    [0, 1].forEach(function (li) { if (li !== S.layer && !S.showOther) return; var A = D.L[li], dim = li !== S.layer; g.globalAlpha = dim ? 0.35 : 1;
      for (var i = 0; i < A.length; i++) if (A[i]) { g.fillStyle = PAL[A[i]][1]; g.fillRect((i % W) * c, Math.floor(i / W) * c, c, c); } g.globalAlpha = 1; });
    if (S.prev) S.prev.forEach(function (q) { g.fillStyle = S.tool === 'goma' ? 'rgba(255,60,60,0.5)' : PAL[S.col][1]; g.fillRect(q[0] * c, q[1] * c, c, c); });
    if (S.grid && c >= 5) { g.strokeStyle = 'rgba(0,0,0,0.12)'; g.lineWidth = 1; g.beginPath(); for (var gx = 0; gx <= W; gx++) { g.moveTo(gx * c + 0.5, 0); g.lineTo(gx * c + 0.5, H * c); } for (var gy = 0; gy <= H; gy++) { g.moveTo(0, gy * c + 0.5); g.lineTo(W * c, gy * c + 0.5); } g.stroke(); }
    g.strokeStyle = 'rgba(0,0,0,0.55)'; g.lineWidth = 2; g.beginPath(); for (var tx = 0; tx <= D.w; tx++) { g.moveTo(tx * PX * c, 0); g.lineTo(tx * PX * c, H * c); } for (var ty = 0; ty <= D.h; ty++) { g.moveTo(0, ty * PX * c); g.lineTo(W * c, ty * PX * c); } g.stroke();
    if (S.layer === 1) { g.strokeStyle = '#e2b52e'; g.lineWidth = 2; var cx = W * c / 2, cy = H * c / 2; g.beginPath(); g.moveTo(cx - 8, cy); g.lineTo(cx + 8, cy); g.moveTo(cx, cy - 8); g.lineTo(cx, cy + 8); g.stroke(); }
    if (S.mirror) { g.strokeStyle = 'rgba(226,181,46,0.8)'; g.setLineDash([6, 5]); g.beginPath(); g.moveTo(W * c / 2, 0); g.lineTo(W * c / 2, H * c); g.stroke(); g.setLineDash([]); }
  }
  // vista previa al tamaño del juego, con la capa que gira dando vueltas despacio
  function drawPreview(t) {
    if (!pv) return; var W = D.w * PX, H = D.h * PX, sc = Math.max(1, Math.floor(Math.min(110 / W, 110 / H))), o = document.createElement('canvas');
    pv.width = W * sc + 16; pv.height = H * sc + 16; pg.imageSmoothingEnabled = false; pg.fillStyle = '#9e9b93'; pg.fillRect(0, 0, pv.width, pv.height);
    [0, 1].forEach(function (li) { o.width = W; o.height = H; var oc = o.getContext('2d'), id = oc.createImageData(W, H), A = D.L[li];
      for (var i = 0; i < A.length; i++) if (A[i]) { var hx = PAL[A[i]][1]; id.data[i * 4] = parseInt(hx.substr(1, 2), 16); id.data[i * 4 + 1] = parseInt(hx.substr(3, 2), 16); id.data[i * 4 + 2] = parseInt(hx.substr(5, 2), 16); id.data[i * 4 + 3] = 255; }
      oc.putImageData(id, 0, 0); pg.save(); pg.translate(pv.width / 2, pv.height / 2); if (li === 1) pg.rotate(t * 0.6); pg.drawImage(o, -W * sc / 2, -H * sc / 2, W * sc, H * sc); pg.restore(); });
  }
  function loop(ts) { drawPreview((ts || 0) / 1000); raf = requestAnimationFrame(loop); }

  function at(e) { var r = cv.getBoundingClientRect(), c = cell(); return [Math.floor((e.clientX - r.left) / (r.width / cv.width) / c), Math.floor((e.clientY - r.top) / (r.height / cv.height) / c)]; }
  function inside(x, y) { return x >= 0 && y >= 0 && x < D.w * PX && y < D.h * PX; }
  function put(x, y, v) { var W = D.w * PX; if (inside(x, y)) D.L[S.layer][y * W + x] = v; if (S.mirror) { var mx = W - 1 - x; if (inside(mx, y)) D.L[S.layer][y * W + mx] = v; } }
  function line(a, b) { var o = [], x0 = a[0], y0 = a[1], dx = Math.abs(b[0] - x0), dy = -Math.abs(b[1] - y0), sx = x0 < b[0] ? 1 : -1, sy = y0 < b[1] ? 1 : -1, er = dx + dy, k = 0; while (k++ < 500) { o.push([x0, y0]); if (x0 === b[0] && y0 === b[1]) break; var e2 = 2 * er; if (e2 >= dy) { er += dy; x0 += sx; } if (e2 <= dx) { er += dx; y0 += sy; } } return o; }
  function rectC(a, b) { var o = []; for (var y = Math.min(a[1], b[1]); y <= Math.max(a[1], b[1]); y++) for (var x = Math.min(a[0], b[0]); x <= Math.max(a[0], b[0]); x++) o.push([x, y]); return o; }
  function fill(x, y, v) { var W = D.w * PX, A = D.L[S.layer]; if (!inside(x, y)) return; var t = A[y * W + x]; if (t === v) return; var st = [[x, y]], n = 0; while (st.length && n++ < 70000) { var p = st.pop(); if (!inside(p[0], p[1]) || A[p[1] * W + p[0]] !== t) continue; A[p[1] * W + p[0]] = v; st.push([p[0] + 1, p[1]], [p[0] - 1, p[1]], [p[0], p[1] + 1], [p[0], p[1] - 1]); } }
  function snap() { S.undo.push([D.L[0].slice(), D.L[1].slice()]); if (S.undo.length > 40) S.undo.shift(); S.redo = []; }
  function val() { return S.tool === 'goma' ? 0 : S.col; }
  function down(e) {
    if (S.tool === 'mover') { S.drag = { x: e.clientX, y: e.clientY, sl: wrap.scrollLeft, st: wrap.scrollTop }; return; }
    e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch (er) {} var p = at(e);
    if (S.tool === 'gotero') { var W = D.w * PX, v = inside(p[0], p[1]) ? D.L[S.layer][p[1] * W + p[0]] : 0; if (v) { S.col = v; setTool('lapiz'); } return; }
    snap(); if (S.tool === 'balde') { fill(p[0], p[1], S.col); draw(); return; }
    S.drag = { a: p, last: p }; if (S.tool === 'lapiz' || S.tool === 'goma') { put(p[0], p[1], val()); draw(); }
  }
  function move(e) {
    if (!S.drag) return; if (S.tool === 'mover') { wrap.scrollLeft = S.drag.sl - (e.clientX - S.drag.x); wrap.scrollTop = S.drag.st - (e.clientY - S.drag.y); return; }
    var p = at(e); if (S.tool === 'lapiz' || S.tool === 'goma') { line(S.drag.last, p).forEach(function (q) { put(q[0], q[1], val()); }); S.drag.last = p; }
    else if (S.tool === 'linea') S.prev = line(S.drag.a, p); else if (S.tool === 'rect') S.prev = rectC(S.drag.a, p);
    draw();
  }
  function up() { if (S.prev) { S.prev.forEach(function (q) { put(q[0], q[1], S.col); }); S.prev = null; } S.drag = null; draw(); }

  var ui = {};
  function setTool(t) { S.tool = t; wrap.classList.toggle('draw', t !== 'mover'); refresh(); }
  function refresh() {
    ui.tools.querySelectorAll('button').forEach(function (b) { b.classList.toggle('on', b.dataset.k === S.tool); });
    ui.pal.querySelectorAll('button').forEach(function (b) { b.classList.toggle('on', +b.dataset.k === S.col); });
    ui.l0.classList.toggle('on', S.layer === 0); ui.l1.classList.toggle('on', S.layer === 1); ui.mir.classList.toggle('on', S.mirror); ui.grid.classList.toggle('on', S.grid);
    ui.undo.disabled = !S.undo.length; ui.redo.disabled = !S.redo.length; ui.size.textContent = 'Tamaño: ' + D.w + ' x ' + D.h + ' casillas'; ui.colName.textContent = 'Color: ' + PAL[S.col][0];
    ui.name.value = D.name || ''; draw();
  }
  function setSize(w, h) { if (D.L[0].some(Boolean) || D.L[1].some(Boolean)) { var od = D; D = fresh(w, h); D.name = od.name; var OW = od.w * PX, NW = w * PX; for (var li = 0; li < 2; li++) for (var y = 0; y < Math.min(od.h, h) * PX; y++) for (var x = 0; x < Math.min(od.w, w) * PX; x++) D.L[li][y * NW + x] = od.L[li][y * OW + x]; } else { var nm = D.name; D = fresh(w, h); D.name = nm; } S.undo = []; S.redo = []; resize(); refresh(); }
  function toast(t) { ui.msg.textContent = t; clearTimeout(ui.mt); ui.mt = setTimeout(function () { ui.msg.textContent = ''; }, 4000); }

  function build() {
    css(); el = div(''); el.id = 'exd';
    var top = div('top'); top.appendChild(document.createElement('b')).textContent = 'EDITOR DE DISEÑOS';
    ui.undo = btn('DESHACER', function () { if (!S.undo.length) return; S.redo.push([D.L[0].slice(), D.L[1].slice()]); var u = S.undo.pop(); D.L = u; refresh(); });
    ui.redo = btn('REHACER', function () { if (!S.redo.length) return; S.undo.push([D.L[0].slice(), D.L[1].slice()]); var r = S.redo.pop(); D.L = r; refresh(); });
    top.appendChild(ui.undo); top.appendChild(ui.redo); top.appendChild(btn('−', function () { S.zoom = Math.max(-2, S.zoom - 1); resize(); })); top.appendChild(btn('+', function () { S.zoom = Math.min(8, S.zoom + 1); resize(); }));
    top.appendChild(btn('CERRAR', function () { close(); })); el.appendChild(top);
    var body = div('body'); wrap = div('cw draw'); cv = document.createElement('canvas'); cv.className = 'ed'; g = cv.getContext('2d'); wrap.appendChild(cv); body.appendChild(wrap);
    cv.addEventListener('pointerdown', down); cv.addEventListener('pointermove', move); cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up); cv.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    wrap.addEventListener('pointermove', function (e) { if (S.tool === 'mover') move(e); }); wrap.addEventListener('pointerup', function () { if (S.tool === 'mover') S.drag = null; });
    var side = div('side');
    ui.tools = div('row'); TOOLS.forEach(function (t) { var b = btn(t[1], function () { setTool(t[0]); }); b.dataset.k = t[0]; ui.tools.appendChild(b); }); side.appendChild(ui.tools);
    ui.colName = div('lab'); side.appendChild(ui.colName);
    ui.pal = div('pal'); PAL.forEach(function (p, i) { if (!p) return; var b = btn('', function () { S.col = i; if (S.tool === 'goma' || S.tool === 'gotero' || S.tool === 'mover') S.tool = 'lapiz'; refresh(); }); b.dataset.k = i; b.style.background = p[1]; b.title = p[0]; b.setAttribute('aria-label', p[0]); ui.pal.appendChild(b); }); side.appendChild(ui.pal);
    var lr = div('row'); ui.l0 = btn('CAPA BASE', function () { S.layer = 0; refresh(); }); ui.l1 = btn('CAPA QUE GIRA', function () { S.layer = 1; refresh(); });
    lr.appendChild(ui.l0); lr.appendChild(ui.l1); lr.appendChild(btn('VER LA OTRA', function (b) { S.showOther = !S.showOther; b.classList.toggle('on', !S.showOther); draw(); })); side.appendChild(lr);
    side.appendChild(div('lab', 'La capa que gira da vueltas sobre el centro (la cruz amarilla): ahí va el cañón, las aspas o lo que se mueva.'));
    var mr = div('row'); ui.mir = btn('ESPEJO', function () { S.mirror = !S.mirror; refresh(); }); ui.grid = btn('GRILLA', function () { S.grid = !S.grid; refresh(); });
    mr.appendChild(ui.mir); mr.appendChild(ui.grid); mr.appendChild(btn('LIMPIAR CAPA', function () { snap(); D.L[S.layer].fill(0); refresh(); })); side.appendChild(mr);
    ui.size = div('lab'); side.appendChild(ui.size);
    var sr = div('row'); [[1, 1], [2, 2], [3, 3], [4, 4], [2, 1], [3, 2], [4, 2]].forEach(function (s) { sr.appendChild(btn(s[0] + 'x' + s[1], function () { setSize(s[0], s[1]); })); }); side.appendChild(sr);
    var pvr = div('pv'); pv = document.createElement('canvas'); pg = pv.getContext('2d'); pvr.appendChild(pv); pvr.appendChild(div('lab', 'Así se ve en el juego. La capa que gira da vueltas para que veas cómo queda.')); side.appendChild(pvr);
    ui.name = document.createElement('input'); ui.name.placeholder = 'Nombre del diseño'; ui.name.maxLength = 30; ui.name.addEventListener('input', function () { D.name = ui.name.value; }); side.appendChild(ui.name);
    var cr = div('row');
    cr.appendChild(btn('COPIAR CÓDIGO', function () { var code = encode(D); ui.ta.value = code; var ok = function () { toast('Código copiado (' + code.length + ' letras): pégalo en el chat.'); };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(code).then(ok, function () { ui.ta.select(); toast('Selecciona el código de abajo y cópialo.'); }); else { ui.ta.select(); try { document.execCommand('copy'); ok(); } catch (er) { toast('Selecciona el código de abajo y cópialo.'); } } }, 'on'));
    cr.appendChild(btn('PEGAR CÓDIGO', function () { var d = decode(ui.ta.value); if (!d) { toast('Pega un código EXD1 en el cuadro de abajo y toca PEGAR CÓDIGO.'); ui.ta.focus(); return; } snap(); D = d; S.undo = []; resize(); refresh(); toast('Diseño cargado.'); }));
    side.appendChild(cr);
    ui.ta = document.createElement('textarea'); ui.ta.placeholder = 'Aquí aparece el código, o pega uno para abrirlo.'; side.appendChild(ui.ta);
    side.appendChild(div('lab', 'GUARDADOS EN ESTE TELÉFONO')); ui.slots = div('row'); side.appendChild(ui.slots);
    ui.msg = div('lab'); side.appendChild(ui.msg);
    body.appendChild(side); el.appendChild(body); document.body.appendChild(el);
    renderSlots();
  }
  function renderSlots() {
    var a = slots(); ui.slots.innerHTML = '';
    for (var i = 0; i < SLOTS; i++) (function (i) { var it = a[i], d = it ? decode(it) : null;
      ui.slots.appendChild(btn(d ? (i + 1) + '. ' + (d.name || 'Sin nombre') : (i + 1) + '. VACÍO', function () { if (d) { snap(); D = decode(it); resize(); refresh(); toast('Abriste el diseño ' + (i + 1) + '.'); } }));
      ui.slots.appendChild(btn('GUARDAR AQUÍ', function () { var b = slots(); while (b.length < i) b.push(''); b[i] = encode(D); toast(saveSlots(b) ? 'Guardado en el espacio ' + (i + 1) + '.' : 'No se pudo guardar en este teléfono.'); renderSlots(); })); })(i);
  }
  function open() { if (el) { el.style.display = ''; resize(); return; } D = D || fresh(2, 2); build(); setTimeout(function () { resize(); refresh(); }, 0); root.addEventListener('resize', onRs); raf = requestAnimationFrame(loop); }
  function onRs() { if (el && el.style.display !== 'none') resize(); }
  function close() { if (el) el.style.display = 'none'; cancelAnimationFrame(raf); raf = 0; if (root.ExorDesignerOnClose) root.ExorDesignerOnClose(); }
  function reopenLoop() { if (!raf) raf = requestAnimationFrame(loop); }
  root.ExorDesigner = { open: function () { open(); reopenLoop(); }, close: close, encode: function () { return D ? encode(D) : ''; }, decode: decode, _load: function (code) { var d = decode(code); if (d) { D = d; if (el) { resize(); refresh(); } } return !!d; }, PAL: PAL };
})(typeof window !== 'undefined' ? window : globalThis);

;(function (r) { (r.__EXV = r.__EXV || {})['designer.js'] = '0.7.29'; /*EXV*/ })(typeof window !== 'undefined' ? window : globalThis);
