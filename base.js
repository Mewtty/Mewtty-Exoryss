// Exoryss · tu base: el núcleo que el dron lleva colgando, la zona de construcción, talar árboles,
// la sonda y la primera máquina (armada por el proyector del dron, conectada a su mente colmena).
// Todo se dibuja con la capa "ovl" de world.js (un solo programa, dos tandas por cuadro).
(function (root) {
  'use strict';
  // madera y hojas por cada casilla de tamaño del árbol
  var TREES = { pinoNieve: [1.6, 1.0], pino: [1.6, 1.1], roble: [2.0, 1.6], arbolPantano: [1.6, 1.5], acacia: [1.4, 1.0], palmera: [1.4, 1.4], ceiba: [2.2, 1.8], arbolMuerto: [1.4, 0] };
  // rocas sueltas: el dron las pica y la máquina las saca al preparar una cantera (piedra; la de hierro da hierro)
  var ROCK = /^roca|^guijarros/, QMIN = 9;
  // arbustos: el dron los corta y dan hojas (para hacer paja), como la copa de los árboles; hojas por cada casilla de tamaño
  var BUSH = { arbusto: 1.6, arbustoNieve: 1.1, arbustoSeco: 0.7 };
  // semilla que da cada planta al cortarla (el pino nevado da de pino; los arbustos, de arbusto; el árbol muerto, nada)
  function seedOf(type) { if (BUSH[type]) return 's_arbusto'; if (type === 'pinoNieve') return 's_pino'; if (type === 'arbolMuerto' || !TREES[type]) return null; return 's_' + type; }
  function rockYield(ob) { var s = ob.s || 1, iron = ob.type === 'rocaHierro'; if (ob.type === 'rocaCobre') return { cobre: Math.max(2, Math.round(2.2 * s)), piedra: 1 }; if (ob.type === 'rocaOro') return { oro: Math.max(1, Math.round(1.2 * s)), piedra: 1 }; if (ob.type === 'rocaAzufre') return { azufre: Math.max(2, Math.round(1.8 * s)), piedra: 1 }; if (ob.type === 'rocaCarbon') return { carbon: Math.max(1, Math.round(1.6 * s)), piedra: 1 }; return iron ? { hierro: Math.max(3, Math.round(3 * s)), piedra: 1 } : { piedra: Math.max(2, Math.round(3 * s)) }; }
  var BLOCK = /pino|roble|ceiba|acacia|palmera|arbolPantano|arbolMuerto|cactus|roca|hielo|cristal|fumarola/;
  var COST = { minera: { hierro: 40, litio: 4 } };
  var KIT = {}; // se empieza sin recursos: solo el núcleo y el dron
  var ZB = 23, ZR = ZB, HOLD = 40, CUT_RANGE = 9, PULL_RANGE = 11, PROBE_RANGE = 14, BUILD_RANGE = 13;
  // el dron sube de nivel con el núcleo central (V0.7.22): carga, alcance para construir, velocidad, rapidez al construir y alcance para cortar
  var DRONE_LV = [null, { hold: 40, br: 13, sp: 1, bm: 1, cut: 0, m: 'cobre' }, { hold: 60, br: 15, sp: 1.15, bm: 1.25, cut: 0, m: 'hierro' }, { hold: 90, br: 17, sp: 1.3, bm: 1.5, cut: 0, m: 'placas de metal' }, { hold: 130, br: 19, sp: 1.45, bm: 2, cut: 3, m: 'titanio' }];
  var NAMES = { madera: 'Madera', hojas: 'Hojas', paja: 'Paja', agua: 'Agua', tierra: 'Tierra', piedra: 'Piedra', oscura: 'Roca', hierro: 'Hierro', litio: 'Litio', piezas: 'Piezas mecánicas', mortero: 'Cemento', carbon: 'Carbón', carbonN: 'Carbón natural', aluminio: 'Aluminio', polvora: 'Pólvora', a99: 'Munición A-99', a99L: 'Munición A-99 ligera', a99P: 'Munición A-99 perforante', arena: 'Arena', metal: 'Metal', silicio: 'Silicio', fertilizante: 'Fertilizante', s_roble: 'Semilla de roble', s_pino: 'Semilla de pino', s_acacia: 'Semilla de acacia', s_palmera: 'Coco de palmera', s_ceiba: 'Semilla de ceiba', s_arbolPantano: 'Semilla de árbol de pantano', s_arbusto: 'Semilla de arbusto', cobre: 'Cobre', azufre: 'Azufre', cobalto: 'Cobalto', plata: 'Plata', oro: 'Oro', bauxita: 'Bauxita', wolframio: 'Wolframio', estano: 'Estaño', niquel: 'Níquel', menaTi: 'Mena de titanio', titanio: 'Titanio refinado', wolfR: 'Wolframio refinado', cromo: 'Cromo', uranio: 'Uranio', platino: 'Platino', molibdeno: 'Molibdeno', iridio: 'Iridio', osmio: 'Osmio', pizarra: 'Pizarra', granito: 'Granito', basalto: 'Basalto', obsidiana: 'Obsidiana', vidrio: 'Vidrio', caucho: 'Caucho', cable: 'Cable', circuito: 'Componentes eléctricos', procesador: 'Procesadores' };
  var RES = ['madera', 'hojas', 'paja', 'agua', 'tierra', 'piedra', 'oscura', 'hierro', 'litio', 'piezas', 'mortero', 'carbon', 'arena', 'metal', 'silicio', 'fertilizante', 's_roble', 's_pino', 's_acacia', 's_palmera', 's_ceiba', 's_arbolPantano', 's_arbusto', 'cobre', 'azufre', 'cobalto', 'plata', 'oro', 'bauxita', 'wolframio', 'estano', 'niquel', 'menaTi', 'titanio', 'cromo', 'uranio', 'platino', 'molibdeno', 'iridio', 'osmio', 'pizarra', 'granito', 'basalto', 'obsidiana', 'vidrio', 'caucho', 'cable', 'circuito', 'procesador', 'carbonN', 'aluminio', 'polvora', 'a99', 'a99L', 'a99P', 'wolfR'];
  // etapa 2: costos y tiempos
  var COST2 = { rampa: { mortero: 4 }, muro: { mortero: 2 }, puenteTile: { mortero: 2 }, lanzadera: { mortero: 100, hierro: 50, cobre: 20, piezas: 10 }, lanzaderaVieja: { piedra: 30, mortero: 10, piezas: 4 }, puertaTile: { mortero: 3 }, puertaMec: { piezas: 2 }, muroLv2: { cobre: 3 }, muroLv3: { hierro: 3 }, muroLv4: { metal: 3 } };
  // puentes: material y lo que cuesta cada casilla del tablero (largo x ancho)
  var BR_MAT = { cobre: { n: 'COBRE', c: { mortero: 2, cobre: 1 }, max: 8 }, hierro: { n: 'HIERRO', c: { mortero: 2, hierro: 1 }, max: 12 }, metal: { n: 'METAL', c: { mortero: 2, metal: 1 }, max: 16 } }, BR_ORD = ['cobre', 'hierro', 'metal']; // losa y columnas siempre de cemento; las vigas reticuladas se eligen: más largo con mejor material
  var B32 = '0123456789abcdefghijklmnopqrstuv';
  // muros: 1 cemento, 2 cobre, 3 hierro, 4 metal. Las partidas de antes (2 metal, 3 energía) pasan a metal.
  var WALL_OLD = false;
  function wlvIn(v) { v = v | 0 || 1; if (WALL_OLD && v >= 2) return 4; return Math.min(4, Math.max(1, v)); }
  function qid() { return Math.random().toString(36).slice(2, 10); }
  var QMAX = 35, QN = 4, WALLS = 200, PUMP_R = 7.5;
  // Tipos de máquina minera. Cada máquina nueva es una entrada más: la IA, los caminos y los efectos son los mismos.
  //  cap: carga máxima · speed: casillas por segundo · turn: giro (rad/s) · stripSpeed: velocidad al quitar pasto
  //  drainMove: batería por casilla andada · drainDig: batería por casilla cavada · charge: carga por segundo a pleno sol
  //  digTime: segundos por casilla en cada capa · creep: cuánto avanza mientras cava una casilla · lane: casillas a lo ancho
  var WALLC = [null, [1, 0.8, 0.6], [0.82, 0.82, 0.86], [0.68, 0.68, 0.72], [0.5, 0.5, 0.56], [0.4, 0.4, 0.45], [0.36, 0.39, 0.46], [0.8, 0.72, 0.7], [0.3, 0.3, 0.33], [0.2, 0.17, 0.25], [0.46, 0.33, 0.27], [0.52, 0.27, 0.2], [0.62, 0.3, 0.14]];
  // cada capa: qué textura usa (1 tierra, 2 piedra, 3 roca, 4 pizarra, 5 granito, 6 obsidiana) y su tinte
  var LTEX = [0, 1, 2, 2, 3, 3, 4, 5, 5, 6, 3, 6, 6];
  var LTINT = [null, [1, 1, 1], [1, 1, 1], [0.8, 0.8, 0.84], [1, 1, 1], [0.78, 0.78, 0.82], [1, 1, 1], [1, 1, 1], [0.36, 0.36, 0.4], [1, 1, 1], [0.78, 0.56, 0.46], [1, 0.56, 0.42], [1, 0.48, 0.22]];
  // el piso se oscurece de a poco con la profundidad (con 12 capas no puede bajar tan rápido)
  function fsh(d) { return Math.pow(0.95, Math.max(0, d - 1)); }
  function ltint(d, k) { var t = LTINT[d] || LTINT[1]; return t[k]; }
    var MACHINES = {
    minera: { name: 'Máquina minera', cap: 48, speed: 2.6, turn: 2.5, stripSpeed: 0.55, drainMove: 0.0012, drainDig: 0.004, charge: 1 / 90, digTime: [0, 2.5, 4, 5.5], creep: 1.0, back: 0.65, lane: 2 }
  };
  var QB = 16000; // cupo de cuadrados por capa: con la cámara lejos una base grande pasa de 2048 y lo último dibujado (grúas, granjas) desaparecía
  var CORE_S = 3, PAN_DX = 3; // el núcleo mide 6 x 3: el cuerpo (3 x 3, centrado en core.x) y a su derecha el panel solar (3 x 3, en core.x + 3); lo mismo colgando y en el suelo
  var ARM1 = 0.95, ARM2 = 0.85;

  function rgb(hex) { var n = parseInt(hex.slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function fmt(v) { return v.toFixed(1).replace('.', ','); }

  function batch() { return { data: new Float32Array(QB * 36), n: 0 }; }
  var CX = [-1, 1, -1, 1], CY = [-1, -1, 1, 1];
  // cuadrado centrado en (x, y), de w (a lo largo del ángulo) por h
  function quad(b, x, y, w, h, ang, uv, r, g, bl, a, k) {
    if (b.n >= QB) return;
    if (!uv && !k) return; // un dibujo que no existe (sin uv y tipo textura) pintaba el atlas entero aplastado: rayas y manchas
    var c = Math.cos(ang), s = Math.sin(ang), d = b.data, o = b.n * 36;
    for (var i = 0; i < 4; i++, o += 9) {
      var px = CX[i] * w * 0.5, py = CY[i] * h * 0.5;
      d[o] = x + px * c - py * s; d[o + 1] = y + px * s + py * c;
      d[o + 2] = uv ? (CX[i] < 0 ? uv[0] : uv[2]) : (CX[i] < 0 ? 0 : 1); d[o + 3] = uv ? (CY[i] < 0 ? uv[1] : uv[3]) : (CY[i] < 0 ? 0 : 1);
      d[o + 4] = r; d[o + 5] = g; d[o + 6] = bl; d[o + 7] = a; d[o + 8] = k;
    }
    b.n++;
  }
  // tira de (x0, y0) a (x1, y1) con ancho w (rayos, cuerda, tronco)
  function seg(b, x0, y0, x1, y1, w, uv, r, g, bl, a, k) {
    var dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy); if (L < 1e-4) return;
    quad(b, (x0 + x1) / 2, (y0 + y1) / 2, L, w, Math.atan2(dy, dx), uv, r, g, bl, a, k);
  }

  function create(o) {
    var R = o.R, world = o.world, FC = rgb(o.color || '#8dff9e'), fi = o.fi | 0, season = o.season | 0;
    // el piso de titanio sobre el mar cuenta como tierra para construir encima (y los barcos no pasan); la zona y los submarinos ven el agua de verdad
    var tiRaw = world._tiRaw || (world._tiRaw = world.tileInfo.bind(world));
    world.tileInfo = function (x, y) { var r = tiRaw(x, y); if (r.water && PO && PO.deckAt && PO.deckAt(Math.floor(x), Math.floor(y))) { var c = {}; for (var k in r) c[k] = r[k]; c.water = false; c.deck = true; return c; } return r; };
    var Net = o.net && o.net.base ? o.net.base : null;
    var $ = function (id) { return document.getElementById(id); };
    var low = batch(), high = batch(), ovl = { low: low, high: high };
    var st = null, loaded = false, dirty = false, saveT = 0, src = 'local', saveOff = false, lastSave = null, netWarned = false;
    var mode = 'vista', tool = null, sel = null, bp = null, awaitMove = false, awaitArm = false, awaitQ = false;
    var hook = { x: 0, y: 0, vx: 0, vy: 0, init: false }, drop = null;
    var marks = new Map(), cut = null, falls = [], probes = [], dust = [], zone = null, toastT = 0;
    var shakeAmt = 0, unfold = 1, Q = o.q === 'baja' ? 0.3 : o.q === 'media' ? 0.6 : 1, hintMsg = null, hintKey = '', icons = null, iconFail = {}; var CK = root.ExorCheck || { add: function () {}, err: function () {}, guard: function (n, f) { return f(); } };
    var near = [], lastChunk = '', time = 0, uiT = 0, cardKey = '', toolsKey = '', invKey = '';
    var pos = { x: 0, y: 0 }, view = { zoom: 30, zMin: 10 }, sun = 1, solarTxt = '';

    // ---------- guardar y cargar ----------
    function fresh() { var inv = {}; RES.forEach(function (k) { inv[k] = KIT[k] || 0; }); return { v: 1, sn: season, core: null, inv: inv, hold: { madera: 0, hojas: 0, agua: 0, piedra: 0, hierro: 0 }, bld: [], q: [], cr: [], walls: [], wr: [], br: [], j: [], pad: null, doors: [], cam: [] }; }
    // aviso en la pantalla cuando una grúa terminó su capa y espera permiso para bajar
    var layerT = 0, layerKey = '', layerHide = {};
    // la "pestaña" de error de los helicópteros (ERROR DE CÁLCULO, DESTINO LLENO…): usa el mismo cartel de arriba
    function airAlert(title, txt, onSee) {
      var el = $('gLayer'); if (!el) { toast(title + ': ' + txt); return; }
      el.innerHTML = '<div><div class="glt">⚠ ' + String(title).replace(/[<>]/g, '') + '</div><div class="gld">' + String(txt).replace(/[<>]/g, '') + '</div></div>';
      var b2 = document.createElement('button'); b2.textContent = 'VER'; b2.onclick = function (e) { e.stopPropagation(); el.classList.remove('on'); if (mode !== 'construir') setMode('construir'); setTool(null); if (onSee) onSee(); sel = 'air'; refreshUI(true); };
      var b3 = document.createElement('button'); b3.className = 'x'; b3.textContent = '✕'; b3.onclick = function (e) { e.stopPropagation(); el.classList.remove('on'); el.innerHTML = ''; };
      [b2, b3].forEach(function (bb) { ['pointerdown', 'pointerup'].forEach(function (t) { bb.addEventListener(t, function (e) { e.stopPropagation(); }); }); el.appendChild(bb); });
      el.classList.add('on');
    }
    function layerNotice() {
      var el = $('gLayer'); if (!el) return;
      var q = st && st.q ? st.q.filter(function (q2) { return q2.cr && waitsLayer(q2) && !layerHide[q2.id + ':' + (q2.ok || 1)]; })[0] : null;
      var key = q ? q.id + ':' + (q.ok || 1) : '';
      if (key === layerKey) return; layerKey = key;
      if (!q) { el.classList.remove('on'); el.innerHTML = ''; return; }
      var ok = q.ok || 1, nm = CR && CR.KIND[q.cr] ? CR.KIND[q.cr].n : 'Grúa';
      el.innerHTML = '<div><div class="glt">' + capa(ok).toUpperCase() + ' LISTA</div><div class="gld">Tu ' + nm.toLowerCase() + ' de ' + q.w + ' x ' + q.h + ' terminó la ' + capa(ok) + ' y espera tu permiso para bajar a la ' + capa(ok + 1) + '.</div></div>';
      var b1 = document.createElement('button'); b1.textContent = 'BAJAR A ' + LN(ok + 1).toUpperCase(); b1.onclick = function (e) { e.stopPropagation(); allowNext(q, true); layerKey = '_'; layerNotice(); };
      var b2 = document.createElement('button'); b2.textContent = 'VER'; b2.onclick = function (e) { e.stopPropagation(); if (CR && CR.selectPit(q)) { if (mode !== 'construir') setMode('construir'); sel = 'crane'; refreshUI(true); } };
      var b3 = document.createElement('button'); b3.className = 'x'; b3.textContent = '✕'; b3.onclick = function (e) { e.stopPropagation(); layerHide[key] = 1; layerKey = '_'; layerNotice(); };
      [b1, b2, b3].forEach(function (bb) { ['pointerdown', 'pointerup'].forEach(function (t) { bb.addEventListener(t, function (e) { e.stopPropagation(); }); }); el.appendChild(bb); });
      el.classList.add('on');
    }
    var remoteParse = false;
  // ---- compresión LZ (mismo método que lz-string, salida UTF-16 segura) para que la base quepa en el límite de 60.000 letras de Firebase ----
    var LZ = (function () {
      var f = String.fromCharCode, hp = Object.prototype.hasOwnProperty;
      function comp(s, bpc, gc) {
        if (s == null) return '';
        var dict = {}, toC = {}, w = '', enl = 2, dsz = 3, nb = 2, data = [], val = 0, pos = 0;
        function put(v, n) { for (var i = 0; i < n; i++) { val = (val << 1) | (v & 1); if (pos === bpc - 1) { pos = 0; data.push(gc(val)); val = 0; } else pos++; v >>= 1; } }
        function emit() {
          if (hp.call(toC, w)) { var cc = w.charCodeAt(0); if (cc < 256) { put(0, nb); put(cc, 8); } else { put(1, nb); put(cc, 16); } if (--enl === 0) { enl = Math.pow(2, nb); nb++; } delete toC[w]; }
          else put(dict[w], nb);
          if (--enl === 0) { enl = Math.pow(2, nb); nb++; }
        }
        for (var ii = 0; ii < s.length; ii++) { var c = s.charAt(ii); if (!hp.call(dict, c)) { dict[c] = dsz++; toC[c] = true; } var wc = w + c; if (hp.call(dict, wc)) w = wc; else { emit(); dict[wc] = dsz++; w = String(c); } }
        if (w !== '') emit();
        put(2, nb);
        while (true) { val = val << 1; if (pos === bpc - 1) { data.push(gc(val)); break; } else pos++; }
        return data.join('');
      }
      function decomp(length, reset, next) {
        var dic = [0, 1, 2], enl = 4, dsz = 4, nb = 3, entry = '', res = [], w, c, dv = next(0), dp = reset, di = 1;
        function rd(n) { var bits = 0, mx = Math.pow(2, n), p = 1; while (p !== mx) { var rb = dv & dp; dp >>= 1; if (dp === 0) { dp = reset; dv = next(di++); } bits |= (rb > 0 ? 1 : 0) * p; p <<= 1; } return bits; }
        var nx = rd(2); if (nx === 0) c = f(rd(8)); else if (nx === 1) c = f(rd(16)); else return '';
        dic[3] = c; w = c; res.push(c);
        while (true) {
          if (di > length) return '';
          var cc = rd(nb);
          if (cc === 0) { dic[dsz++] = f(rd(8)); cc = dsz - 1; enl--; } else if (cc === 1) { dic[dsz++] = f(rd(16)); cc = dsz - 1; enl--; } else if (cc === 2) return res.join('');
          if (enl === 0) { enl = Math.pow(2, nb); nb++; }
          if (dic[cc]) entry = dic[cc]; else if (cc === dsz) entry = w + w.charAt(0); else return null;
          res.push(entry); dic[dsz++] = w + entry.charAt(0); enl--; w = entry;
          if (enl === 0) { enl = Math.pow(2, nb); nb++; }
        }
      }
      return { c: function (s) { return comp(s, 15, function (a) { return f(a + 32); }) + ' '; }, d: function (s) { if (!s) return null; return decomp(s.length, 16384, function (i) { return s.charCodeAt(i) - 32; }); } };
    })();
    function packNet(txt) { return '~Z' + LZ.c(txt); }
    function unpackNet(txt) { if (typeof txt === 'string' && txt.charCodeAt(0) === 126 && txt.charAt(1) === 'Z') { var r = LZ.d(txt.slice(2)); return typeof r === 'string' ? r : ''; } return txt; }
    function parse(txt) {
      try {
        var s = JSON.parse(txt); if (!s || s.v !== 1 || (s.sn | 0) !== season) return null;
        s.inv = s.inv || {}; s.hold = s.hold || {}; if (s.cw && typeof s.cw === 'object' && (s.cw.to | 0) >= 2 && (s.cw.to | 0) <= 4) { var cg = {}; for (var ck in (s.cw.got || {})) if (RES.indexOf(ck) >= 0) cg[ck] = Math.max(0, s.cw.got[ck] | 0); s.cw = { to: s.cw.to | 0, got: cg, p: Math.min(1, Math.max(0, +s.cw.p || 0)) }; } else s.cw = null; s.bld = Array.isArray(s.bld) ? s.bld.slice(0, 40) : [];
        RES.forEach(function (k) { s.inv[k] = Math.max(0, +s.inv[k] || 0); });
        ['madera', 'hojas', 'agua', 'piedra', 'hierro', 'carbon'].forEach(function (k) { s.hold[k] = Math.max(0, +s.hold[k] || 0); }); Object.keys(s.hold).forEach(function (k) { if (RES.indexOf(k) < 0) delete s.hold[k]; else s.hold[k] = Math.max(0, Math.floor(+s.hold[k] || 0)); });
        s.bld.forEach(function (b) { b.ld = b.ld || {}; b.ln = 0; for (var k in b.ld) b.ln += b.ld[k]; if (typeof b.lq !== 'string') delete b.lq; if (b.na) b.noAuto = true; });
        // la máquina de minería salió del juego por ahora (la reemplaza la grúa): se devuelve lo que costó y lo que llevaba
        if (s.bld.length) { var nM = s.bld.length; s.bld.forEach(function (b) { for (var k in b.ld) if (s.inv[k] !== undefined) s.inv[k] += Math.max(0, +b.ld[k] || 0); s.inv.hierro += 40; s.inv.litio += 4; }); s.bld = []; if (!remoteParse) setTimeout(function () { toast('La máquina de minería salió del juego por ahora (la reemplaza la grúa). Te devolví ' + (nM > 1 ? 'lo que costaron tus ' + nM + ' máquinas' : 'lo que costó tu máquina') + ' y lo que llevaba' + (nM > 1 ? 'n' : '') + '.'); }, 2500); }
        s.q = (Array.isArray(s.q) ? s.q : []).slice(0, QN * 2).filter(function (q) { return q && q.w >= 2 && q.h >= 2 && q.w <= QMAX && q.h <= QMAX; }).map(function (q) {
          var n2 = q.w * q.h, dd = new Uint8Array(n2), sp = new Uint8Array(n2), rs = new Uint8Array(n2);
          if (typeof q.c === 'string') { for (var k = 0; k < n2; k++) { var cv = Math.max(0, B32.indexOf(q.c.charAt(k))); dd[k] = cv & 3; rs[k] = (cv >> 2) & 3; sp[k] = (cv >> 4) & 1; } }
          else { var d = String(q.d || ''), sps = String(q.sp || ''), rss = String(q.rs || ''); for (k = 0; k < n2; k++) { dd[k] = Math.min(3, +d.charAt(k) || 0); sp[k] = sps.charAt(k) === '1' ? 1 : 0; rs[k] = Math.min(3, +rss.charAt(k) || 0); } }
          if (typeof q.dz === 'string') for (k = 0; k < n2; k++) dd[k] = Math.min(12, Math.max(0, B32.indexOf(q.dz.charAt(k))));
          var om = {}; if (q.om && typeof q.om === 'object') for (var ok2 in q.om) { var ov = +q.om[ok2]; if (/^\d+:\d+$/.test(ok2) && ov > 0 && ov <= 80) om[ok2] = ov | 0; }
          var mxd = 0; for (k = 0; k < n2; k++) mxd = Math.max(mxd, dd[k]);
          return { cr: q.cr === 'b' || q.cr === 'm' ? q.cr : undefined, par: typeof q.par === 'string' ? q.par.slice(0, 12) : undefined, id: typeof q.id === 'string' ? q.id.slice(0, 12) : qid(), ok: Math.min(12, Math.max(1, q.ok | 0 || mxd)), om: om, x0: q.x0 | 0, y0: q.y0 | 0, w: q.w | 0, h: q.h | 0, dd: dd, sp: sp, rs: rs, heap: +q.heap || 0, lc: Array.isArray(q.lc) && q.lc.length === 2 ? [q.lc[0] & 3, q.lc[1] & 1] : null, mr: (Array.isArray(q.mr) ? q.mr : []).filter(function (m) { return m && typeof m.i === 'number'; }).slice(0, 20) };
        });
        s.q = s.q.filter(function (q) { if (q.cr) return true; for (var k = 0; k < q.dd.length; k++) if (q.dd[k]) return true; return false; });
        s.cr = CR ? CR.parse(s.cr, s.q) : []; s.fm = FM ? FM.parse(s.fm) : []; s.lg = LG ? LG.parse(s.lg, NAMES) : null; s.fl = FL ? FL.parse(s.fl) : null; s.po = PO ? PO.parse(s.po, NAMES) : null; s.air = AI ? AI.parse(s.air) : null; if (LG) LG.resetResv();
        s.q.forEach(function (q) { if (q.cr && !s.cr.some(function (b) { return b.q === q.id; })) delete q.cr; });
        // la lanzadera vieja de 2 x 2 se reemplaza por la plataforma de 5 x 5: se devuelve lo que costó
        if (s.pad && typeof s.pad.x === 'number' && s.pad.v !== 2) { var oc = COST2.lanzaderaVieja; for (var ok in oc) s.inv[ok] = (s.inv[ok] || 0) + oc[ok]; s.pad = null; s._padOld = 1; }
        if (s.pad && typeof s.pad.x === 'number' && typeof s.pad.y === 'number') {
          var p0 = s.pad, rk0 = p0.rk && typeof p0.rk === 'object' && { s: 1, m: 1, l: 1 }[p0.rk.k] ? p0.rk : null, mm = {};
          if (rk0 && rk0.m && typeof rk0.m === 'object') RES.forEach(function (k) { var v = rk0.m[k]; if (typeof v === 'number' && v > 0) mm[k] = Math.floor(v); });
          s.pad = { v: 2, x: p0.x | 0, y: p0.y | 0, r: (p0.r | 0) & 3, p: Math.min(1, Math.max(0, +p0.p || 0)), fu: Math.max(0, +p0.fu || 0), out: rk0 && p0.out ? 1 : 0,
            rk: rk0 ? { k: rk0.k, p: Math.min(1, Math.max(0, +rk0.p || 0)), m: mm, ph: { base: 1, up: 1, hq: 1, down: 1 }[rk0.ph] ? rk0.ph : 'base', t: rk0.ph === 'up' || rk0.ph === 'down' ? 99 : 0 } : null };
        } else s.pad = null;
        WALL_OLD = s.wv !== 2;
        s.walls = (Array.isArray(s.walls) ? s.walls : []).slice(0, WALLS).filter(function (w) { return w && typeof w.x === 'number'; }).map(function (w) { return { x: w.x | 0, y: w.y | 0, p: Math.min(1, Math.max(0, +w.p || 0)), lv: wlvIn(w.lv), dmg: +w.dmg || 0 }; });
        s.wr = (Array.isArray(s.wr) ? s.wr : []).slice(0, 60).filter(function (w) { return w && typeof w.x0 === 'number'; }).map(function (w) { return { x0: w.x0 | 0, y0: w.y0 | 0, x1: w.x1 | 0, y1: w.y1 | 0, p: Math.min(1, Math.max(0, +w.p || 0)), lv: wlvIn(w.lv), dmg: +w.dmg || 0 }; });
        // núcleos centrales extra (V0.7.27): cada uno con su lugar, nivel, obra, inventario y avance de armado
        s.cc = (Array.isArray(s.cc) ? s.cc : []).slice(0, CC_MAX - 1).filter(function (r) { return r && typeof r.x === 'number' && typeof r.y === 'number'; }).map(function (r) {
          var iv = {}; RES.forEach(function (k) { iv[k] = Math.max(0, +(r.inv && r.inv[k]) || 0); }); var cw = null;
          if (r.cw && typeof r.cw === 'object' && (r.cw.to | 0) >= 2 && (r.cw.to | 0) <= 4) { var g2 = {}; for (var k2 in (r.cw.got || {})) if (RES.indexOf(k2) >= 0) g2[k2] = Math.max(0, r.cw.got[k2] | 0); cw = { to: r.cw.to | 0, got: g2, p: Math.min(1, Math.max(0, +r.cw.p || 0)) }; }
          return { x: Math.floor(r.x) + 0.5, y: Math.floor(r.y) + 0.5, nm: typeof r.nm === 'string' ? r.nm.replace(/[<>]/g, '').slice(0, 20) : '', lv: Math.min(4, Math.max(1, r.lv | 0)), cw: cw, inv: iv, p: Math.min(1, Math.max(0, +r.p || 0)), pd: r.pd ? 1 : 0 }; });
        s.dlv = Math.min(4, Math.max(1, s.dlv | 0 || s.lv || 1));
        s.sc = (Array.isArray(s.sc) ? s.sc : []).slice(0, 8).filter(function (b) { return b && typeof b.x === 'number' && typeof b.y === 'number'; }).map(function (b) { return { x: b.x | 0, y: b.y | 0, lv: Math.min(4, Math.max(1, b.lv | 0)), p: Math.min(1, Math.max(0, +b.p || 0)), pd: b.pd ? 1 : 0 }; });
        s.doors = (Array.isArray(s.doors) ? s.doors : []).slice(0, 30).filter(function (d) { return d && typeof d.x === 'number' && d.w >= 2 && d.h >= 2 && d.w <= 4 && d.h <= 4; }).map(function (d) { return { x: d.x | 0, y: d.y | 0, w: d.w | 0, h: d.h | 0, p: Math.min(1, Math.max(0, +d.p || 0)) }; });
        s.cam = (Array.isArray(s.cam) ? s.cam : []).slice(0, CAM_MAX).filter(function (t) { return Array.isArray(t) && t.length === 2; }).map(function (t) { return [t[0] | 0, t[1] | 0]; });
        s.br = (Array.isArray(s.br) ? s.br : []).slice(0, 12).filter(function (b) { return b && typeof b.x0 === 'number'; }).map(function (b) { return { x0: b.x0 | 0, y0: b.y0 | 0, x1: b.x1 | 0, y1: b.y1 | 0, p: Math.min(1, Math.max(0, +b.p || 0)), w: b.w === 3 ? 3 : 2, m: BR_MAT[b.m] ? b.m : 'cobre' }; });
        s.ind = IND ? IND.parse(s.ind) : []; if (IND && IND.itemsLoad) IND.itemsLoad(s.ind, s.ii, NAMES); delete s.ii; if (s.ind.gone && !remoteParse) { var gn = s.ind.gone, gnTxt = []; for (var gk in gn) { var gc = IND.T[gk].cost; for (var gr in gc) s.inv[gr] = (s.inv[gr] || 0) + gc[gr] * gn[gk]; gnTxt.push(gn[gk] + ' ' + ({ taladro: 'taladro', bomba: 'bomba', ascensor: 'ascensor' }[gk] || gk) + (gn[gk] > 1 ? (gk === 'ascensor' ? 'es' : 's') : '')); } setTimeout(function () { toast('Algunas construcciones salieron del juego por ahora. Te devolví lo que costaron: ' + gnTxt.join(', ') + '.'); }, 3200); } delete s.ind.gone; s.lv = Math.min(4, Math.max(1, s.lv | 0 || 1));
        s.j = (Array.isArray(s.j) ? s.j : []).filter(function (id) { return typeof id === 'string' && /^[A-Za-z0-9]{6,64}$/.test(id); }).slice(0, 8);
        if (s.core && (typeof s.core.x !== 'number' || typeof s.core.y !== 'number')) s.core = null;
        if (s.core && s.core.nm !== undefined) { s.core.nm = typeof s.core.nm === 'string' ? s.core.nm.replace(/[<>]/g, '').slice(0, 20) : ''; if (!s.core.nm) delete s.core.nm; }
        return s;
      } catch (e) { CK.err('partida guardada', e); return null; }
    }
    function load() {
      var local = null; try { local = localStorage.getItem('exoryss_base1'); } catch (e) {}
      if (!Net || !Net.uid()) { st = parse(local) || fresh(); src = 'local'; ready(); return; }
      var done = false;
      setTimeout(function () { if (!done) { done = true; st = parse(local) || fresh(); src = 'local'; ready(); } }, 6000);
      Net.load(function (txt, how) {
        if (done) return; done = true;
        if (how === 'net') { txt = unpackNet(txt); var sn0 = txt ? parse(txt) : null, sl0 = local ? parse(local) : null, me0 = Net.uid();
          // V0.7.28.2: si la copia de este teléfono es de esta cuenta y más nueva que la de internet (por ejemplo, internet rechazó el último guardado), se usa la del teléfono
          if (sl0 && sl0.u === me0 && (+sl0.ts || 0) > (sn0 ? (+sn0.ts || 0) : 0) + 2000) { st = sl0; src = 'local'; dirty = true; } else { st = sn0 || fresh(); src = 'net'; } }
        else { st = parse(local) || fresh(); src = 'local'; }
        ready();
      });
    }
    var tsT = 60, catchUp = null, CATCH_MAX = 3 * 3600, CATCH_DT = 0.5, loadingNow = false;
    // V0.7.28.2: ponerse al día se hace casi todo bajo la pantalla de carga (80 ms por cuadro); ya en el juego, si falta algo, solo 6 ms por cuadro (antes eran 30 ms en pleno juego: daban los tirones al entrar)
    function catchTick() {
      var c = catchUp, t0 = Date.now(), Q0 = Q; Q = 0; if (!c.fz) { c.fz = 1; if (CR && CR.freeze) CR.freeze(true); }
      var bud = loadingNow ? 80 : 6; try { while (c.left > 0 && Date.now() - t0 < bud) { var d = Math.min(CATCH_DT, c.left); c.left -= d; if (CR && CR.sim) CR.sim(d); if (IND && IND.sim) IND.sim(d); if (LG && LG.sim) LG.sim(d); } }
      finally { Q = Q0; }
      if (c.left > 0 && Date.now() - c.t0 < 90000) return;
      catchUp = null; dust.length = 0; if (CR && CR.freeze) CR.freeze(false); var got = [];
      for (var k in st.inv) { var dv = Math.floor((st.inv[k] || 0) - (c.inv0[k] || 0)); if (dv > 0) got.push(dv + ' ' + (NAMES[k] || k).toLowerCase()); }
      var hh = Math.floor(c.gone / 3600), mm = Math.floor((c.gone % 3600) / 60), tt = (hh ? hh + ' h ' : '') + mm + ' min';
      toast(got.length ? 'Mientras no estabas (' + tt + (c.gone > CATCH_MAX ? ', se cuentan 3 h' : '') + ') llegó al núcleo: ' + got.slice(0, 6).join(', ') + (got.length > 6 ? '…' : '') + '.' : 'Mientras no estabas (' + tt + ') tu base trabajó, pero no llegó nada nuevo al núcleo.');
      save(); refreshUI(true);
    }
    // V0.7.28.2: al salir de la app, cambiar de pestaña o cerrar, se guarda en el momento (antes podía quedar sin guardar lo de los últimos segundos)
    var disposed = false;
    function flushNow() { try { if (!disposed && st && loaded && !saveOff) { dirty = true; flush(); } } catch (e) {} }
    function onVis() { if (document.visibilityState === 'hidden') flushNow(); }
    if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('visibilitychange', onVis);
    if (typeof root.addEventListener === 'function') { root.addEventListener('pagehide', flushNow); root.addEventListener('beforeunload', flushNow); }
    var giftOff = null, giftSeen = {};
    function ready() {
      loaded = true; ccInit(); ZR = ZB + 4 * ((st.lv || 1) - 1); if (IND) CK.guard('arranque: fábricas', function () { IND.markDirty(); });
      CK.guard('arranque: máquinas', function () { st.bld.forEach(function (b) { b.st = b.p >= 1 ? 'quieta' : 'armando'; }); });
      CK.guard('arranque: canteras', function () { st.q.forEach(function (q) { for (var i = 0; i < q.dd.length; i++) if (q.dd[i] || q.sp[i]) clearTile(q.x0 + i % q.w, q.y0 + ((i / q.w) | 0)); }); });
      CK.guard('arranque: pisos', function () { [LG, FL, PO, IND, AI].forEach(function (M) { if (M && M.covered) M.covered().forEach(function (t) { clearTile(t[0], t[1]); }); }); });
      // el mundo se genera de nuevo con cada versión: si aparece una piedra nueva (V0.7.21: más hierro) donde ya construiste, se quita
      CK.guard('arranque: piedras sobre lo construido', function () {
        wallSet.forEach(function (w, k) { var m = k.split(','); clearTile(+m[0], +m[1]); });
        (st.cam || []).forEach(function (t) { clearTile(t[0], t[1]); });
        if (st.lg && st.lg.z) for (var zk in st.lg.z) { var zm = zk.split(','); clearTile(+zm[0], +zm[1]); }
        if (st.core) { var r0 = (ZR || 23) + 2, cx0 = Math.floor(st.core.x), cy0 = Math.floor(st.core.y);
          for (var yy = cy0 - r0; yy <= cy0 + r0; yy++) for (var xx = cx0 - r0; xx <= cx0 + r0; xx++) if (coreTile(xx, yy) || (CR && CR.at(xx, yy)) || (FM && FM.at(xx, yy)) || bigAt(xx, yy)) clearTile(xx, yy); }
      });
      CK.guard('arranque: puentes', rebuildBridges); CK.guard('arranque: caminos', rebuildCam);
      // el núcleo ahora mide 3 x 3 casillas justas: los de antes se acomodan a la grilla
      if (st.core && (Math.abs(st.core.x - Math.floor(st.core.x) - 0.5) > 1e-6 || Math.abs(st.core.y - Math.floor(st.core.y) - 0.5) > 1e-6)) { st.core.x = Math.floor(st.core.x) + 0.5; st.core.y = Math.floor(st.core.y) + 0.5; save(); if (Net && Net.setCore) try { Net.setCore(st.core, fi, st.j); } catch (e) {} }
      if (st.core) CK.guard('arranque: zona', makeZone);
      // mientras no estabas: las grúas (y las cintas y fábricas que llevan lo que sacan) siguen trabajando; se calcula ahora, hasta 3 horas
      CK.guard('arranque: ponerse al día', function () { var now0 = Net && Net.uid() && Net.serverNow ? Net.serverNow() : Date.now(), ts = +st.ts || 0, gone = ts ? (now0 - ts) / 1000 : 0;
        if (st.core && gone > 90 && ((st.cr || []).length || (st.ind || []).length || (st.lg && st.lg.pt && st.lg.pt.length))) { catchUp = { left: Math.min(CATCH_MAX, gone), tot: Math.min(CATCH_MAX, gone), gone: gone, inv0: JSON.parse(JSON.stringify(st.inv)), t0: Date.now() }; toast('Tu base siguió trabajando mientras no estabas: poniéndose al día…'); } });
      // materiales que te regaló un admin (llegan aunque estuvieras desconectado)
      if (Net && Net.watchGift && !giftOff) giftOff = Net.watchGift(function (g, key) {
        if (giftSeen[key]) return; giftSeen[key] = 1; Net.delGift(key);
        if (!g || RES.indexOf(g.r) < 0) return; var n = Math.max(1, Math.min(100000, g.n | 0));
        st.inv[g.r] = (st.inv[g.r] || 0) + n; save(); toast('Un admin te dio ' + n + ' de ' + NAMES[g.r].toLowerCase() + '.'); refreshUI(true);
      });
      if (st.pad) for (var pj = 0; pj < PS; pj++) for (var pi = 0; pi < PS; pi++) clearTile(st.pad.x + pi, st.pad.y + pj);
      if (st._padOld) { delete st._padOld; setTimeout(function () { toast('La lanzadera vieja se cambió por la plataforma de lanzamiento de 5 x 5: te devolví lo que costó. Ármala en NÚCLEO.'); }, 4000); }
      if (root.ExorHQ) CK.guard('arranque: lanzadera', function () { root.ExorHQ.setPad(!!(st.pad && st.pad.p >= 1)); root.ExorHQ.sync(); });
      hook.init = false; CK.guard('arranque: menú', function () { refreshUI(true); });
    }
    function save() { dirty = true; }
    function flush() {
      if (!dirty || !st || saveOff) return; dirty = false;
      ccSync(); var P0 = CC && CC.length ? CC[0] : { core: st.core, inv: st.inv, lv: st.lv, cw: st.cw };
      var copy = { v: 1, ts: Net && Net.uid() && Net.serverNow ? Net.serverNow() : Date.now(), sn: season, core: P0.core, inv: P0.inv, hold: st.hold, pad: st.pad ? { v: 2, x: st.pad.x, y: st.pad.y, r: st.pad.r || 0, p: +st.pad.p.toFixed(3), fu: +(st.pad.fu || 0).toFixed(1), out: st.pad.out ? 1 : 0, rk: st.pad.rk ? { k: st.pad.rk.k, p: +st.pad.rk.p.toFixed(3), m: st.pad.rk.m, ph: st.pad.rk.ph } : null } : null, bld: st.bld.map(function (b) { var o2 = { k: b.k, x: +b.x.toFixed(2), y: +b.y.toFixed(2), a: +(b.a || 0).toFixed(2), p: +b.p.toFixed(3), b: +b.b.toFixed(3), ld: b.ld || {} }; if (b.lq) o2.lq = b.lq; if (b.noAuto) o2.na = 1; return o2; }),
        cr: CR ? CR.serialize() : [], fm: FM ? FM.serialize() : [], lg: LG ? LG.serialize() : null, fl: FL ? FL.serialize() : null, po: PO ? PO.serialize() : null, air: AI ? AI.serialize() : null,
        q: st.q.map(function (q) { var cc = ''; var dz = '', deep = false; for (var k = 0; k < q.dd.length; k++) { cc += B32.charAt((q.dd[k] & 3) | (q.rs[k] << 2) | (q.sp[k] << 4)); dz += B32.charAt(q.dd[k]); if (q.dd[k] > 3) deep = true; } var omk = q.om && Object.keys(q.om).length ? q.om : undefined; return { cr: q.cr || undefined, id: q.id, ok: q.ok || 1, dz: deep ? dz : undefined, om: omk, x0: q.x0, y0: q.y0, w: q.w, h: q.h, c: cc, heap: q.heap || 0, lc: q.lc || null, par: q.par || undefined, mr: q.mr.map(function (m) { return { i: m.i, j: m.j, p: +m.p.toFixed(3) }; }) }; }),
        sc: (st.sc || []).map(function (b) { return { x: b.x, y: b.y, lv: b.lv || 1, p: +b.p.toFixed(3), pd: b.pd ? 1 : 0 }; }), doors: (st.doors || []).map(function (d) { return { x: d.x, y: d.y, w: d.w, h: d.h, p: +d.p.toFixed(3) }; }), lv: P0.lv || 1, cw: P0.cw || null, dlv: st.dlv || 1, cc: CC ? CC.slice(1).map(function (r) { return { x: r.core.x, y: r.core.y, nm: r.core.nm || undefined, lv: r.lv || 1, cw: r.cw || null, inv: r.inv, p: +(+r.p).toFixed(3), pd: r.pd ? 1 : 0 }; }) : [], wv: 2, ind: IND ? IND.serialize() : [], ii: IND && IND.itemsSer ? IND.itemsSer() : null, j: st.j || [], walls: st.walls.map(function (w) { var o3 = { x: w.x, y: w.y, p: +w.p.toFixed(3) }; if (w.lv > 1) o3.lv = w.lv; if (w.dmg) o3.dmg = w.dmg; return o3; }), wr: (st.wr || []).map(function (w) { var o3 = { x0: w.x0, y0: w.y0, x1: w.x1, y1: w.y1, p: +w.p.toFixed(3) }; if (w.lv > 1) o3.lv = w.lv; if (w.dmg) o3.dmg = w.dmg; return o3; }), cam: st.cam || [], br: st.br.map(function (b) { return { x0: b.x0, y0: b.y0, x1: b.x1, y1: b.y1, p: +b.p.toFixed(3), w: b.w || 2, m: b.m || 'cemento' }; }) };
      if (Net && Net.uid()) copy.u = Net.uid();
      var txt = JSON.stringify(copy);
      try { localStorage.setItem('exoryss_base1', txt); } catch (e) {}
      lastSave = { t: Date.now(), local: true, net: null };
      if (Net && Net.uid()) { var pk = packNet(txt), ls = lastSave; ls.len = pk.length;
        if (pk.length > 59000) { ls.net = false; ls.why = 'grande'; if (!netWarned) { netWarned = true; toast('Tu base es tan grande que no cabe en el guardado en línea: queda guardada solo en este teléfono.'); } }
        else Net.save(pk, function (ok) { ls.net = !!ok; if (!ok && !netWarned) { netWarned = true; toast('No se pudo guardar en línea (sin conexión o rechazado): queda guardado en este teléfono y se reintenta solo.'); dirty = true; } if (ok) netWarned = false; if (ls.cb) { var f2 = ls.cb; ls.cb = null; f2(ls); } }); }
      return lastSave;
    }

    // ---------- avisos ----------

    // ---------- zona de construcción ----------
    // Círculo alrededor del núcleo, pero solo lo que se alcanza sin cruzar agua: un río la corta.
    // zona de un centro: círculo de radio ZR cortado por el agua (los puentes cuentan como tierra)
    // el agua no cambia: se guarda por casilla para que los faros grandes no recalculen el suelo cada vez
    var wCache = new Map();
    function waterAt(x, y) { var k = x + ',' + y, v = wCache.get(k); if (v === undefined) { if (wCache.size > 250000) wCache.clear(); v = tiRaw(x + 0.5, y + 0.5).water ? 1 : 0; wCache.set(k, v); } return v; }
    function floodZone(cx, cy, mask, x0, y0, N, own, rad, wOK) {
      var RR = rad || ZR;
      var land = new Uint8Array(N * N), seen = new Uint8Array(N * N);
      var i0 = Math.max(0, Math.floor(cx - RR) - x0 - 1), i1 = Math.min(N - 1, Math.ceil(cx + RR) - x0 + 1), j0 = Math.max(0, Math.floor(cy - RR) - y0 - 1), j1 = Math.min(N - 1, Math.ceil(cy + RR) - y0 + 1);
      for (var j = j0; j <= j1; j++) for (var i = i0; i <= i1; i++) {
        var wx = x0 + i + 0.5, wy = y0 + j + 0.5, dx = wx - cx, dy = wy - cy;
        if (dx * dx + dy * dy > RR * RR) continue;
        land[j * N + i] = (!wOK && waterAt(x0 + i, y0 + j) && !(own && bridgeSet.has((x0 + i) + ',' + (y0 + j)))) || (own && otherZoneAt(x0 + i + 0.5, y0 + j + 0.5)) ? 0 : 1; // la zona de un faro no entra en la de otro jugador
      }
      var si = Math.floor(cx) - x0, sj = Math.floor(cy) - y0; if (si < 0 || sj < 0 || si >= N || sj >= N) return;
      var q = [sj * N + si]; seen[q[0]] = 1;
      while (q.length) {
        var p = q.pop(); if (!land[p]) continue;
        mask[p] = 255;
        var pi = p % N, pj = (p / N) | 0;
        if (pi > 0 && !seen[p - 1]) { seen[p - 1] = 1; q.push(p - 1); }
        if (pi < N - 1 && !seen[p + 1]) { seen[p + 1] = 1; q.push(p + 1); }
        if (pj > 0 && !seen[p - N]) { seen[p - N] = 1; q.push(p - N); }
        if (pj < N - 1 && !seen[p + N]) { seen[p + N] = 1; q.push(p + N); }
      }
    }
    // núcleos de los socios (bases juntadas con solicitud aceptada)
    function partnerCores() {
      if (!Net || !Net.uid() || !st.j || !st.j.length) return [];
      return Net.cores().filter(function (c) { return st.j.indexOf(c.id) >= 0 && st.core && Math.hypot(c.x - st.core.x, c.y - st.core.y) < ZR * 2.5; });
    }
    var partnerKey = '';
    // faros de zona: cada uno suma un círculo de FARO_R casillas a la zona (van dentro de la zona, cerca del borde)
    var FARO_RS = [0, 28, 40, 70], FARO_R = FARO_RS[1], FARO_N = 4;
    function faroCenters() { return (st.ind || []).filter(function (b) { return b.t === 'faro' && b.p >= 1; }).map(function (b) { return { x: b.x + 1, y: b.y + 1, r: FARO_RS[Math.max(1, Math.min(3, b.lv | 0 || 1))] }; }); }
    var FARO_GAP = 20;
    // distancia desde (cx, cy) hasta la casilla más cercana de tu zona (0 si ya está adentro); más de max = muy lejos
    function zoneDist(cx, cy, max) { if (inZone(cx, cy)) return 0; var best = 1e9, x0 = Math.floor(cx), y0 = Math.floor(cy);
      for (var j = -max - 1; j <= max + 1; j++) for (var i = -max - 1; i <= max + 1; i++) { var d = Math.hypot(x0 + i + 0.5 - cx, y0 + j + 0.5 - cy); if (d < best && d <= max + 0.75 && inZone(x0 + i + 0.5, y0 + j + 0.5)) best = d; } return best; }
    function faroWhy(cx, cy) {
      if (!st.core) return 'Primero baja tu núcleo.';
      if ((st.ind || []).filter(function (b) { return b.t === 'faro'; }).length >= FARO_N) return 'Ya tienes ' + FARO_N + ' faros de zona.';
      // hasta 20 casillas afuera del borde de tu zona (la del núcleo o la de otro faro): así la zona se agranda en cadena
      for (var j = 0; j < 2; j++) for (var i = 0; i < 2; i++) if (otherZoneAt(cx - 1 + i + 0.5, cy - 1 + j + 0.5)) return 'Ahí es la zona de otro jugador.';
      if (zoneDist(cx, cy, FARO_GAP) > FARO_GAP) return 'Muy lejos: ponlo a ' + FARO_GAP + ' casillas o menos del borde de tu zona.';
      var fz = faroGapWhy(cx, cy); if (fz) return fz;
      return '';
    }
    // ---------- varios núcleos centrales (V0.7.27) ----------
    // Cada núcleo central tiene su zona, su nivel y su inventario. st.core, st.inv, st.lv y st.cw son los del núcleo
    // "activo": el de la zona donde está tu dron (con unas casillas de margen) o, al tocar para construir, el de la zona
    // donde tocas. CC guarda todos (CC[0] es el primero). Lo que entra o sale por un núcleo (cintas, descargadores,
    // drones ayudantes) usa el inventario del núcleo de la zona donde pasa (invAt).
    var CC = null, act = 0, CC_MAX = 4, CC_GAP = 6, CC_MARGIN = 8;
    var C_CC = { metal: 150, hierro: 120, mortero: 150, piezas: 60, circuito: 20, procesador: 4 };
    function zrOf(lv) { return ZB + 4 * ((lv || 1) - 1); }
    function ccInit() { act = 0; CC = [{ core: st.core, lv: st.lv || 1, cw: st.cw || null, inv: st.inv, p: 1 }].concat((st.cc || []).map(function (r) { return { core: { x: r.x, y: r.y, nm: r.nm || undefined, hp: 100 }, lv: r.lv || 1, cw: r.cw, inv: r.inv, p: r.p, pd: r.pd }; })); }
    function ccSync() { if (!CC || !CC[act]) return; var R0 = CC[act]; R0.core = st.core; R0.lv = st.lv || 1; R0.cw = st.cw || null; R0.inv = st.inv; }
    function ccAct(k) {
      if (!CC || k === act || !CC[k] || !(CC[k].p >= 1) || !st.core) return false; ccSync(); act = k; var r = CC[k];
      st.core = r.core; st.lv = r.lv; st.cw = r.cw; st.inv = r.inv; ZR = zrOf(st.lv); return true;
    }
    // las zonas de dos núcleos centrales nunca se tocan: entre sus círculos queda al menos CC_GAP casillas
    function ccGapWhy(c, lv, self) { if (!CC) return ''; for (var k = 0; k < CC.length; k++) { var r = CC[k]; if (k === self || !r.core) continue; var d = Math.hypot(r.core.x - c.x, r.core.y - c.y), need = zrOf(lv) + zrOf(k === act ? st.lv : r.lv) + CC_GAP; if (d < need) return 'Su zona quedaría pegada a la de ' + (r.core.nm ? '«' + r.core.nm + '»' : 'otro núcleo central tuyo') + ': las zonas no se pueden tocar (faltan ' + Math.ceil(need - d) + ' casillas).'; } return ''; }
    function faroGapWhy(cx, cy) {
      if (!CC || CC.length < 2) return ''; var near0 = ccIdxAt(cx, cy, FARO_GAP + 2), R0 = FARO_RS ? FARO_RS[1] : 28;
      for (var k = 0; k < CC.length; k++) { if (k === near0) continue; var r = CC[k]; if (!r.core) continue; var P = r.p >= 1 ? partOfCore(r.core) : null;
        var lim = R0 + CC_GAP; if (P) { if (distToPart(P, cx, cy, Math.min(40, lim)) <= lim) return 'Este faro juntaría tu zona con la de otro núcleo central: las zonas no se pueden tocar.'; }
        else if (Math.hypot(r.core.x - cx, r.core.y - cy) < zrOf(1) + lim) return 'Muy cerca de un núcleo central en obra: las zonas no se pueden tocar.'; }
      return '';
    }
    function ccNextCost() { return CC && CC.length < 2 ? null : C_CC; }
    function placeCentral(tx, ty) {
      if (!st.core || !CC) { toast('Primero baja tu núcleo.'); return; }
      if (CC.length >= CC_MAX) { toast('Ya tienes ' + CC_MAX + ' núcleos centrales.'); return; }
      var x = tx + 0.5, y = ty + 0.5, why = canDrop(x, y); if (why) { toast(why); return; }
      if (otherZoneAt(x, y)) { toast('Ahí es la zona de otro jugador.'); return; }
      var gz = ccGapWhy({ x: x, y: y }, 1, -1); if (gz) { toast(gz); return; }
      var R1 = zrOf(1) + CC_GAP; for (var yy = -R1; yy <= R1; yy += 2) for (var xx = -R1; xx <= R1; xx += 2) { if (xx * xx + yy * yy > R1 * R1) continue; if (inZone(x + xx, y + yy)) { toast('Muy cerca de tu zona: la del núcleo nuevo no la puede tocar (deja ' + CC_GAP + ' casillas entre las dos).'); return; } }
      var c = ccNextCost(); if (c && !payable(c)) { toast('Un núcleo central más cuesta ' + costTxt(c) + '.'); return; }
      if (c) pay(c); var iv = {}; RES.forEach(function (k) { iv[k] = 0; });
      CC.push({ core: { x: x, y: y, hp: 100 }, lv: 1, cw: null, inv: iv, p: 0, pd: c ? 1 : 0 }); tool = null; save();
      toast(c ? 'Núcleo central planeado: acerca el dron para que lo arme.' : 'Núcleo central de regalo (cortesía del CC) planeado: acerca el dron para que lo arme.'); refreshUI(true);
    }
    function ccBuilt() { return CC ? CC.filter(function (r) { return r.p >= 1 && r.core; }) : []; }
    // ¿a qué núcleo central pertenece (x, y)? el de la parte de la zona donde cae; si cae afuera pero a pocas casillas
    // (m) de una zona, el de esa zona. -1 si no hay ninguno cerca.
    function ccIdxAt(x, y, m) {
      if (!CC || !st || !st.core) return -1; var best = -1, bd = 1e9;
      for (var k = 0; k < CC.length; k++) { var r = CC[k]; if (!(r.p >= 1) || !r.core) continue; var P = partOfCore(r.core); if (!P) continue;
        var q = partAt(P, x, y); if (q >= 0 && P.mask[q]) return k;
        if (m) { var d = distToPart(P, x, y, m); if (d <= m && d < bd) { bd = d; best = k; } } }
      return best;
    }
    function partOfCore(c) { for (var k = 0; k < zoneParts.length; k++) { var q = partAt(zoneParts[k], c.x, c.y); if (q >= 0 && zoneParts[k].mask[q]) return zoneParts[k]; } return null; }
    // distancia aproximada (en casillas, hasta m) de (x, y) a la parte de zona P: se revisan anillos de puntos
    function distToPart(P, x, y, m) { for (var r = 2; r <= m; r += 2) for (var a = 0; a < 12; a++) { var ang = a / 12 * 6.283, q = partAt(P, x + Math.cos(ang) * r, y + Math.sin(ang) * r); if (q >= 0 && P.mask[q]) return r; } return 1e9; }
    function invAt(x, y) { var k = ccIdxAt(x, y, CC_MARGIN); if (k < 0 || !CC) return st.inv; if (k === act) return st.inv; return CC[k].inv; }
    function lvAt(x, y) { var k = ccIdxAt(x, y, CC_MARGIN); if (k < 0 || !CC || k === act) return st.lv || 1; return CC[k].lv || 1; }
    function coreRoomAt(x, y, k) { var iv = invAt(x, y), c = CORE_CAP[lvAt(x, y)] || 6000; if (common(k)) c = Math.round(c * 1.5); return Math.max(0, c - (iv[k] || 0)); }
    // el núcleo activo sigue a tu dron (con margen, para construir puentes y cosas al borde)
    function ccFollow() { if (!CC || CC.length < 2 || !st.core || payAt) return; var k = ccIdxAt(pos.x, pos.y, CC_MARGIN); if (k >= 0 && k !== act && ccAct(k)) refreshUI(true); }
    // V0.7.26: la zona se arma por grupos (lo que se toca entre sí: el núcleo central con sus faros, cada núcleo portátil
    // lejano con sus faros...). Antes era un solo cuadrado que abarcaba todo: con un núcleo portátil lejos el cuadrado
    // salía enorme, la textura de la zona no cabía en el teléfono y la zona se veía sin bordes por todas partes.
    // Para dibujar se usa el grupo donde está tu dron (o el más cercano).
    function makeZone() {
      ccSync(); var mine = CC ? CC.filter(function (r) { return r.p >= 1 && r.core; }) : [{ core: st.core, lv: st.lv }];
      var cs = [st.core].concat(partnerCores()), fs = faroCenters(), ps = PO && PO.zoneSrc ? PO.zoneSrc() : [];
      var src = mine.map(function (r) { return { x: r.core.x, y: r.core.y, r: zrOf(r.lv), own: true, m: 1 }; }).concat(partnerCores().map(function (c) { return { x: c.x, y: c.y, r: ZR, own: false, m: 1 }; }))
        .concat(fs.map(function (c) { return { x: c.x, y: c.y, r: c.r, own: true, m: 1 }; }), ps.map(function (c) { return { x: c.x, y: c.y, r: c.r, own: true, w: c.w, m: 0 }; }));
      var par = src.map(function (_, i) { return i; }); function fd(i) { while (par[i] !== i) i = par[i] = par[par[i]]; return i; }
      for (var a = 0; a < src.length; a++) for (var b = a + 1; b < src.length; b++) if (Math.hypot(src[a].x - src[b].x, src[a].y - src[b].y) <= src[a].r + src[b].r + 4) par[fd(a)] = fd(b);
      var groups = {}; src.forEach(function (q, i) { var r0 = fd(i); (groups[r0] = groups[r0] || []).push(q); });
      var parts = [], n = 0;
      Object.keys(groups).forEach(function (gk) {
        var L = groups[gk], minx = 1e9, miny = 1e9, maxx = -1e9, maxy = -1e9, RM = 0;
        L.forEach(function (c) { minx = Math.min(minx, c.x); miny = Math.min(miny, c.y); maxx = Math.max(maxx, c.x); maxy = Math.max(maxy, c.y); RM = Math.max(RM, c.r); });
        var x0 = Math.floor(minx) - RM - 2, y0 = Math.floor(miny) - RM - 2, N = Math.min(4000, Math.max(Math.floor(maxx) - x0, Math.floor(maxy) - y0) + RM + 3);
        var mask = new Uint8Array(N * N), hasP = L.some(function (c) { return !c.m; });
        L.forEach(function (c) { if (c.m) floodZone(c.x, c.y, mask, x0, y0, N, c.own, c.r); });
        // núcleos portátiles: su zona se suma (en el agua cubre el mar); la de tu base queda aparte para saber de dónde se paga
        var main = hasP ? mask.slice() : mask; L.forEach(function (c) { if (!c.m) floodZone(c.x, c.y, mask, x0, y0, N, true, c.r, c.w); });
        var t = 0; for (var k = 0; k < mask.length; k++) if (mask[k]) t++; n += t;
        parts.push({ x0: x0, y0: y0, N: N, mask: mask, main: main, tiles: t, cx: (minx + maxx) / 2, cy: (miny + maxy) / 2 });
      });
      zoneParts = parts; zone = null; zoneTiles = n; zonePick(true);
      partnerKey = cs.slice(1).map(function (c) { return c.id + c.x.toFixed(1) + c.y.toFixed(1); }).join('|');
      // los demás ven tu zona entera (faros y núcleos portátiles) aunque no estés conectado
      var P0z = CC && CC[0] && CC[0].core ? CC[0] : { core: st.core, lv: st.lv };
      if (Net && Net.setZoneSrc && st.core) Net.setZoneSrc([P0z.core.x.toFixed(1) + ',' + P0z.core.y.toFixed(1) + ',' + zrOf(P0z.lv)].concat(mine.slice(1).map(function (r) { return Math.round(r.core.x) + ',' + Math.round(r.core.y) + ',' + zrOf(r.lv); }), fs.map(function (f) { return Math.round(f.x) + ',' + Math.round(f.y) + ',' + f.r; }).concat(ps.map(function (p) { return Math.round(p.x) + ',' + Math.round(p.y) + ',' + p.r + (p.w ? ',1' : ''); }))).join(';'));
    }
    var zoneParts = [], zoneTiles = 0, zpT = 0;
    function partAt(P, x, y) { var i = Math.floor(x) - P.x0, j = Math.floor(y) - P.y0; return i >= 0 && j >= 0 && i < P.N && j < P.N ? j * P.N + i : -1; }
    // el grupo que se dibuja: donde está el dron, o el más cercano
    function zonePick(force) {
      if (!zoneParts.length) return; var best = null, bd = 1e18, px = pos ? pos.x : st.core.x, py = pos ? pos.y : st.core.y;
      zoneParts.forEach(function (P) { var d = px >= P.x0 && py >= P.y0 && px < P.x0 + P.N && py < P.y0 + P.N ? -1 : Math.hypot(P.cx - px, P.cy - py); if (d < bd) { bd = d; best = P; } });
      // V0.7.27: las partes cercanas (por ejemplo dos núcleos centrales a pocas casillas) se juntan en una sola imagen
      // para que se vean todas; solo si el cuadro que las abarca no es muy grande para el teléfono
      var grp = [best], gx0 = best.x0, gy0 = best.y0, gx1 = best.x0 + best.N, gy1 = best.y0 + best.N;
      zoneParts.forEach(function (P) { if (P === best || Math.hypot(P.cx - px, P.cy - py) > 260) return; var nx0 = Math.min(gx0, P.x0), ny0 = Math.min(gy0, P.y0), nx1 = Math.max(gx1, P.x0 + P.N), ny1 = Math.max(gy1, P.y0 + P.N); if (Math.max(nx1 - nx0, ny1 - ny0) > 1400) return; grp.push(P); gx0 = nx0; gy0 = ny0; gx1 = nx1; gy1 = ny1; });
      var gk = grp.map(function (P) { return zoneParts.indexOf(P); }).sort().join(',');
      if (!force && zone && zone.part === best && zone.gk === gk) return;
      var mk = best.mask, mn = best.main, X0 = best.x0, Y0 = best.y0, NN = best.N;
      if (grp.length > 1) { NN = Math.max(gx1 - gx0, gy1 - gy0); X0 = gx0; Y0 = gy0; mk = new Uint8Array(NN * NN); mn = new Uint8Array(NN * NN);
        grp.forEach(function (P) { for (var j = 0; j < P.N; j++) { var row = (P.y0 - Y0 + j) * NN + (P.x0 - X0); for (var i = 0; i < P.N; i++) { var q = j * P.N + i; if (P.mask[q]) mk[row + i] = P.mask[q]; if (P.main[q]) mn[row + i] = P.main[q]; } } }); }
      zone = { x0: X0, y0: Y0, N: NN, mask: mk, main: mn, tiles: zoneTiles, part: best, parts: zoneParts, gk: gk };
      R.setZone(mk, X0, Y0, NN);
    }
    // zonas de los de tu facción para el mapa grande (V0.7.26): con la misma forma que el minimapa (casilla por casilla,
    // sin el agua), por grupos, y se arman de a poco (una fuente por paso) mientras el mapa muestra su pantalla de carga
    var mzC = {}, mzQ = [];
    function memberZone(id, srcs) {
      var key = srcs.map(function (q) { return Math.round(q.x) + ',' + Math.round(q.y) + ',' + q.r + (q.w ? 'w' : ''); }).join(';'), c = mzC[id];
      if (c && c.key === key) return c.done ? c : null;
      var par = srcs.map(function (_, i) { return i; }); function fd(i) { while (par[i] !== i) i = par[i] = par[par[i]]; return i; }
      for (var a = 0; a < srcs.length; a++) for (var b = a + 1; b < srcs.length; b++) if (Math.hypot(srcs[a].x - srcs[b].x, srcs[a].y - srcs[b].y) <= srcs[a].r + srcs[b].r + 4) par[fd(a)] = fd(b);
      var G = {}; srcs.forEach(function (q, i) { var r0 = fd(i); (G[r0] = G[r0] || []).push(q); });
      c = mzC[id] = { key: key, parts: [], jobs: [], done: false, tiles: 0 };
      Object.keys(G).forEach(function (gk) { var L = G[gk], minx = 1e9, miny = 1e9, maxx = -1e9, maxy = -1e9, RM = 0;
        L.forEach(function (q) { minx = Math.min(minx, q.x); miny = Math.min(miny, q.y); maxx = Math.max(maxx, q.x); maxy = Math.max(maxy, q.y); RM = Math.max(RM, q.r); });
        var x0 = Math.floor(minx) - RM - 2, y0 = Math.floor(miny) - RM - 2, N = Math.min(1500, Math.max(Math.floor(maxx) - x0, Math.floor(maxy) - y0) + RM + 3), P = { x0: x0, y0: y0, N: N, mask: new Uint8Array(N * N) };
        c.parts.push(P); L.forEach(function (q) { c.jobs.push({ P: P, q: q }); }); });
      if (mzQ.indexOf(id) < 0) mzQ.push(id); return null;
    }
    function memberZoneStep(ms) {
      var t0 = performance.now();
      while (mzQ.length && performance.now() - t0 < ms) { var c = mzC[mzQ[0]];
        if (!c || !c.jobs.length) { if (c && !c.done) { c.done = true; c.parts.forEach(function (P) { for (var k = 0; k < P.mask.length; k++) if (P.mask[k]) c.tiles++; }); } mzQ.shift(); continue; }
        var j = c.jobs.shift(); floodZone(j.q.x, j.q.y, j.P.mask, j.P.x0, j.P.y0, j.P.N, false, j.q.r, j.q.w); }
      return mzQ.length;
    }
    // ¿(x, y) cae en la zona de otro jugador (que no es socio)?
    var otherZones = {};
    // la zona de otro jugador: su núcleo y también sus faros y núcleos portátiles (vienen guardados con su núcleo, así se ven aunque no esté conectado)
    function zoneSrcsOf(c) { var z = c.z || []; if (z.length && Math.abs(z[0].x - c.x) < 0.6 && Math.abs(z[0].y - c.y) < 0.6) return z; return [{ x: c.x, y: c.y, r: ZB }].concat(z); } // el primero es su núcleo con el radio de su nivel
    function otherZoneMask(c, srcs) {
      var key = c.x.toFixed(2) + ',' + c.y.toFixed(2) + '|' + (c.zk || ''), z = otherZones[c.id];
      if (z && z.key === key) return z;
      var minx = 1e9, miny = 1e9, maxx = -1e9, maxy = -1e9, RM = 0;
      srcs.forEach(function (q) { minx = Math.min(minx, q.x); miny = Math.min(miny, q.y); maxx = Math.max(maxx, q.x); maxy = Math.max(maxy, q.y); RM = Math.max(RM, q.r); });
      var x0 = Math.floor(minx) - RM - 2, y0 = Math.floor(miny) - RM - 2, N = Math.min(420, Math.max(Math.floor(maxx) - x0, Math.floor(maxy) - y0) + RM + 3), m = new Uint8Array(N * N);
      srcs.forEach(function (q) { floodZone(q.x, q.y, m, x0, y0, N, false, q.r, q.w); });
      z = otherZones[c.id] = { key: key, x0: x0, y0: y0, N: N, m: m, runs: null, edges: null }; return z;
    }
    function otherZoneAt(x, y) {
      if (!Net || !Net.uid()) return null;
      var list = Net.cores();
      for (var i = 0; i < list.length; i++) {
        var c = list[i]; if (st.j && st.j.indexOf(c.id) >= 0) continue;
        var srcs = zoneSrcsOf(c), near = false;
        for (var k = 0; k < srcs.length && !near; k++) if (Math.hypot(srcs[k].x - x, srcs[k].y - y) <= srcs[k].r + 1) near = true;
        if (!near) continue;
        var z = otherZoneMask(c, srcs), ii = Math.floor(x) - z.x0, jj = Math.floor(y) - z.y0;
        if (ii >= 0 && jj >= 0 && ii < z.N && jj < z.N && z.m[jj * z.N + ii]) return c;
      }
      return null;
    }
    // dibujar las zonas de los demás: relleno suave por filas y el borde, del color de su facción
    function zoneShape(z) {
      if (z.runs) return; var N = z.N, m = z.m, runs = [], ed = [];
      for (var j = 0; j < N; j++) { var a = -1; for (var i = 0; i <= N; i++) { var on = i < N && m[j * N + i]; if (on && a < 0) a = i; else if (!on && a >= 0) { runs.push(z.x0 + a, z.y0 + j, i - a); a = -1; } }
        for (i = 0; i < N; i++) { if (!m[j * N + i]) continue; var x = z.x0 + i, y = z.y0 + j;
          if (i === 0 || !m[j * N + i - 1]) ed.push(x, y + 0.5, 1); if (i === N - 1 || !m[j * N + i + 1]) ed.push(x + 1, y + 0.5, 1);
          if (j === 0 || !m[(j - 1) * N + i]) ed.push(x + 0.5, y, 0); if (j === N - 1 || !m[(j + 1) * N + i]) ed.push(x + 0.5, y + 1, 0); } }
      z.runs = runs; z.edges = ed;
    }
    var FLATUV = [0, 1, 1, 1]; // con el tipo 9 (degradé) y v = 1 en todo el cuadro: color plano
    function drawOtherZones(ctx) {
      if (!Net || !Net.uid()) return;
      var FA = root.ExorFactions || [], fillA = mode === 'construir' ? 0.13 : clamp((view.zMin * 2.4 - view.zoom) / (view.zMin * 1.3), 0, 1) * 0.12, lw = Math.max(0.07, 1.6 / view.zoom);
      Net.cores().forEach(function (c) {
        if (st.j && st.j.indexOf(c.id) >= 0) return;
        var srcs = zoneSrcsOf(c), vis = srcs.some(function (q) { return Math.abs(q.x - ctx.cam.x) < ctx.hw + q.r + 2 && Math.abs(q.y - ctx.cam.y) < ctx.hh + q.r + 2; }); if (!vis) return;
        var z = otherZoneMask(c, srcs); zoneShape(z);
        var fc = FA[c.f] && FA[c.f].rgb ? FA[c.f].rgb : [255, 160, 90], r = fc[0] / 255, g = fc[1] / 255, b = fc[2] / 255, R2 = z.runs, E = z.edges, i;
        if (fillA > 0.005) for (i = 0; i < R2.length; i += 3) { var ry = R2[i + 1] + 0.5; if (Math.abs(ry - ctx.cam.y) > ctx.hh + 1) continue; var rx = R2[i] + R2[i + 2] / 2; if (Math.abs(rx - ctx.cam.x) > ctx.hw + R2[i + 2] / 2 + 1) continue; quad(low, rx, ry, R2[i + 2], 1, 0, FLATUV, r, g, b, fillA, 9); }
        for (i = 0; i < E.length; i += 3) { if (Math.abs(E[i] - ctx.cam.x) > ctx.hw + 1 || Math.abs(E[i + 1] - ctx.cam.y) > ctx.hh + 1) continue; if (E[i + 2]) quad(low, E[i], E[i + 1], lw, 1 + lw, 0, FLATUV, r, g, b, 0.8, 9); else quad(low, E[i], E[i + 1], 1 + lw, lw, 0, FLATUV, r, g, b, 0.8, 9); }
      });
    }
    // para construir: un poco de tolerancia en el borde (vale si la casilla está dentro o a menos de 1 casilla del borde)
    function inZoneB(x, y) { return inZone(x, y) || inZone(x + 0.9, y) || inZone(x - 0.9, y) || inZone(x, y + 0.9) || inZone(x, y - 0.9); }
    function inMain(x, y) { for (var k = 0; k < zoneParts.length; k++) { var P = zoneParts[k], q = partAt(P, x, y); if (q >= 0 && P.main[q] > 0) return true; } return false; }
    function inZone(x, y) { for (var k = 0; k < zoneParts.length; k++) { var P = zoneParts[k], q = partAt(P, x, y); if (q >= 0 && P.mask[q] > 0) return true; } return false; }
    // el núcleo crece con el nivel: cuerpo y panel de S x S (S = 2 + nivel), anclados en la esquina de arriba a la izquierda del de nivel 1
    function cgeo(lv, c) { c = c || st.core; var S = 2 + (lv || 1), x0 = c.x - 1.5, y0 = c.y - 1.5; return { S: S, x0: x0, y0: y0, bx: x0 + S / 2, by: y0 + S / 2, px: x0 + S * 1.5, py: y0 + S / 2, w: 2 * S, h: S }; }
    function G0() { return cgeo(st.lv || 1); }
    function panelPos() { var g = G0(); return { x: g.px, y: g.py }; }

    // ---------- árboles talados por todos ----------
    function onCut(tx, ty) { R.removeObj(tx, ty); }
    function watchCuts() {
      var cx = Math.floor(pos.x / 32), cy = Math.floor(pos.y / 32), key = cx + ',' + cy;
      if (key === lastChunk) return; lastChunk = key;
      var keys = []; for (var j = -2; j <= 2; j++) for (var i = -2; i <= 2; i++) keys.push((cx + i) + '_' + (cy + j));
      if (Net) Net.watch(keys, onCut);
    }
    var cutKey = season ? 'exoryss_cut1_s' + season : 'exoryss_cut1';
    var localCuts = (function () { try { return JSON.parse(localStorage.getItem(cutKey) || '[]'); } catch (e) { return []; } })();
    localCuts.forEach(function (k) { var m = /^(-?\d+),(-?\d+)$/.exec(k); if (m) R.removeObj(+m[1], +m[2]); });
    function cutTree(tx, ty) {
      R.removeObj(tx, ty);
      if (Net && Net.uid()) Net.cut(tx, ty);
      localCuts.push(tx + ',' + ty); if (localCuts.length > 3000) localCuts.splice(0, localCuts.length - 3000);
      try { localStorage.setItem(cutKey, JSON.stringify(localCuts)); } catch (e) {}
    }

    // ---------- el núcleo ----------
    function canDrop(x, y) {
      for (var a = 0; a < 9; a++) {
        var px = x + (a % 3 - 1) * 1.6, py = y + ((a / 3 | 0) - 1) * 1.6;
        if (world.tileInfo(px, py).water) return 'Aquí no: hay agua muy cerca.';
      }
      for (var q = 0; q < 9; q++) if (world.tileInfo(x + PAN_DX + (q % 3 - 1) * 1.1, y + ((q / 3 | 0) - 1) * 1.1).water) return 'Aquí no: el panel solar quedaría en el agua.';
      // nada importante debajo: otros núcleos con su panel
      if (Net && Net.uid()) {
        var oc = Net.cores();
        for (var k = 0; k < oc.length; k++) {
          // huella de cada núcleo con su panel: de x - CORE_S/2 a x + PAN_DX + CORE_S/2
          var c = oc[k], ax0 = x - CORE_S / 2, ax1 = x + PAN_DX + CORE_S / 2, bx0 = c.x - CORE_S / 2, bx1 = c.x + PAN_DX + CORE_S / 2;
          if (ax0 < bx1 + 0.6 && bx0 < ax1 + 0.6 && Math.abs(c.y - y) < CORE_S + 0.6) return 'Aquí no: está el núcleo de ' + Net.nameOf(c.id) + '.';
        }
      }
      return '';
    }
    // solicitudes para juntar bases
    var reqOut = null, reqIn = {};
    function joinTick() {
      if (reqOut && time - reqOut.t0 > 30) { if (Net) Net.cancelRequest(reqOut.to); toast(reqOut.n + ' no respondió: la solicitud venció.'); reqOut = null; refreshUI(true); }
      if (Net && Net.uid() && !joinWatch) {
        joinWatch = true;
        Net.watchJoin(function (v) {
          var nowS = Net.serverNow(); reqIn = {};
          Object.keys(v).forEach(function (id) { var r = v[id]; if (r && typeof r.t === 'number' && nowS - r.t < 30000) reqIn[id] = r; });
          refreshUI(true);
        }, function (v) {
          if (!reqOut || !v[reqOut.to]) return;
          var a = v[reqOut.to], to = reqOut.to, n = reqOut.n; Net.clearAnswer(to); reqOut = null;
          if (a.ok) { if (st.j.indexOf(to) < 0) st.j.push(to); toast(n + ' aceptó: sus bases quedan juntas (cada uno guarda sus materiales).'); dropCore(); }
          else toast(n + ' rechazó la solicitud.');
          refreshUI(true);
        });
      }
      // los socios pueden mover su núcleo: rehacer la zona si cambió algo
      if (st.core && st.j && st.j.length && Net && Net.uid()) { var pk = partnerCores().map(function (c) { return c.id + c.x.toFixed(1) + c.y.toFixed(1); }).join('|'); if (pk !== partnerKey) makeZone(); }
    }
    var joinWatch = false;
    function answerReq(id, ok) {
      var r = reqIn[id]; delete reqIn[id]; if (!Net) return;
      Net.answer(id, ok);
      if (ok) { if (st.j.indexOf(id) < 0) st.j.push(id); if (st.core) { Net.setCore(st.core, fi, st.j); } save(); toast('Aceptaste a ' + (r ? r.n : 'otro jugador') + ': sus zonas se juntan cuando ponga su núcleo.'); }
      refreshUI(true);
    }
    function dropCore() {
      if (!st || st.core || drop) return;
      var gh = cgeo(st.lv || 1, { x: 0, y: 0 }), x = hook.x - (gh.x0 + gh.w / 2), y = hook.y - gh.by, why = canDrop(x, y); // el gancho va al medio del núcleo
      if (why) { toast(why); return; }
      // ¿dentro de la zona de otro jugador?
      var oz = otherZoneAt(x, y);
      if (oz) {
        var on = root.ExorNet && root.ExorNet.online ? root.ExorNet.online() : [], live = null;
        for (var k = 0; k < on.length; k++) if (on[k].id === oz.id) live = on[k];
        var who = live ? live.n : Net.nameOf(oz.id);
        if (!live) { toast('Aquí empieza la zona de ' + who + ' y no está en línea: busca otro lugar.'); return; }
        if (reqOut) { toast('Ya enviaste una solicitud: espera la respuesta.'); return; }
        var fn = (root.ExorFactions || [])[fi]; Net.request(oz.id, x, y, fn ? fn.name : '');
        reqOut = { to: oz.id, n: who, t0: time }; toast('Le pediste a ' + who + ' juntar sus bases. Esperando respuesta (30 s)…'); refreshUI(true);
        return;
      }
      drop = { x: Math.floor(x) + 0.5, y: Math.floor(y) + 0.5, t: 0 }; // el núcleo mide 3 casillas justas: queda en la grilla
      o.audio && o.audio.blip && o.audio.blip('click');
    }
    function landCore() {
      var x = drop.x, y = drop.y; drop = null;
      st.core = { x: +x.toFixed(2), y: +y.toFixed(2), hp: 100 }; // hp: para cuando se pueda destruir (PvP y PvE más adelante)
      // lo que quedó debajo del núcleo y del panel se aplasta
      var pp = panelPos();
      R.objectsNear(x, y, 1.9, near).concat(R.objectsNear(pp.x, pp.y, 1.8, [])).forEach(function (ob) { if (BLOCK.test(ob.type) || TREES[ob.type]) cutTree(Math.floor(ob.x), Math.floor(ob.y)); });
      for (var i = 0; i < 14; i++) { var a = i / 14 * 6.283; dust.push({ x: x + Math.cos(a) * 1.2, y: y + Math.sin(a) * 1.2, vx: Math.cos(a) * 3, vy: Math.sin(a) * 3, t: 0, life: 0.9 + Math.random() * 0.4, s: 1 + Math.random() }); }
      unfold = 0; makeZone();
      if (Net) Net.setCore(st.core, fi, st.j);
      toast('Núcleo en tierra. Tu zona de construcción se ve al alejar la cámara.');
      o.audio && o.audio.blip && o.audio.blip('back');
      save(); refreshUI(true);
    }
    function canLift() { return st && st.core && !st.bld.length && !(CC && CC.length > 1) && Math.hypot(pos.x - st.core.x, pos.y - st.core.y) < 4; }
    function liftCore(force) {
      if (!force && !canLift()) return;
      var gl = G0(); hook.x = gl.x0 + gl.w / 2; hook.y = gl.by; hook.vx = hook.vy = 0;
      st.core = null; zone = null; zoneParts = []; st.j = []; R.setZone(new Uint8Array(1), 0, 0, 1);
      if (Net) Net.setCore(null, fi);
      toast('Núcleo levantado. Suéltalo donde quieras.');
      save(); refreshUI(true);
    }

    // ---------- V0.7.28: ENGANCHAR (modo VISTA): el dron levanta y lleva cualquiera de tus núcleos ----------
    // con un solo núcleo central es como antes (se levanta y la zona se va con él); con varios, o con un núcleo extra, el núcleo cuelga del dron y su zona se mueve al soltarlo
    var carry = null;
    function ccOff(lv) { var gh = cgeo(lv || 1, { x: 0, y: 0 }); return { x: gh.x0 + gh.w / 2, y: gh.by }; }
    function carryPos() { if (!carry) return null; if (carry.k === 'cc') { var r = CC[carry.i], of = ccOff(carry.i === act ? st.lv : r.lv); return { x: hook.x - of.x, y: hook.y - of.y }; } if (carry.k === 'tor') return { x: hook.x, y: hook.y + (carry.it && !carry.it.fab && carry.it.b.t === 'estDron' ? 1.6 : 0.75) }; var S = satS(carry.s); return { x: hook.x - S / 2, y: hook.y + 0.2 }; }
    // se engancha el núcleo que el dron tiene encima (su núcleo con el panel, o su cuadro), con 2 casillas de margen; si hay varios, el más cercano
    function rDist(x, y, x0, y0, w, hh) { var dx = Math.max(x0 - x, 0, x - (x0 + w)), dy = Math.max(y0 - y, 0, y - (y0 + hh)); return Math.hypot(dx, dy); }
    function hookTarget() {
      if (!st || !st.core || carry || drop || (PO && PO.carrying && PO.carrying())) return null; var best = null, bd = 2.01, M2 = 2;
      function consider(t, d, cd) { if (!(d <= M2)) return; if (d < bd || (d === bd && best && cd < best.cd)) { bd = d; t.cd = cd; best = t; } } // V0.7.28.2: antes la distancia se recortaba a 2 y se podía enganchar desde lejos
      if (CC && CC.length > 1) CC.forEach(function (r, k) { if (!r.core || !(r.p >= 1)) return; var g = cgeo(k === act ? st.lv : r.lv, r.core); consider({ k: 'cc', i: k }, (rDist(pos.x, pos.y, g.x0, g.y0, g.w, g.h)), Math.hypot(r.core.x - pos.x, r.core.y - pos.y)); });
      else { var g0 = cgeo(st.lv || 1, st.core); consider({ k: 'one' }, (rDist(pos.x, pos.y, g0.x0, g0.y0, g0.w, g0.h)), Math.hypot(st.core.x - pos.x, st.core.y - pos.y)); }
      (st.sc || []).forEach(function (b) { if (b.p < 1) return; var S = satS(b); consider({ k: 'sat', s: b }, (rDist(pos.x, pos.y, b.x, b.y, S, S)), Math.hypot(b.x + S / 2 - pos.x, b.y + S / 2 - pos.y)); });
      var pc = PO && PO.pcNear ? PO.pcNear(pos.x, pos.y, 3.6) : null; if (pc) consider({ k: 'pc', c: pc.c }, Math.max(0, pc.d - 1.5), pc.d);
      var tn = IND && IND.hookNear ? IND.hookNear(pos.x, pos.y) : null; if (tn) consider({ k: 'tor', it: tn }, Math.max(0, tn.d - 0.01), tn.cd); /* torretas: puestas o listas en la fábrica de armamento */
      return bd <= M2 ? best : null;
    }
    function hookLabel() { if (!st) return ''; if (!st.core || carry || (PO && PO.carrying && PO.carrying())) return 'SOLTAR'; return hookTarget() ? 'ENGANCHAR' : ''; }
    function hookDo() {
      if (!st) return;
      if (!st.core) { dropCore(); return; }
      if (carry) { hookDrop(); return; }
      if (PO && PO.carrying && PO.carrying()) { PO.dropCarried(); refreshUI(true); return; }
      var t = hookTarget(); if (!t) { toast('Acerca el dron a uno de tus núcleos para engancharlo.'); return; }
      if (t.k === 'one') { if (st.bld.length) { toast('Primero guarda las máquinas mineras: el núcleo no se levanta con ellas afuera.'); return; } liftCore(true); return; }
      if (t.k === 'pc') { PO.liftPC(t.c); refreshUI(true); return; }
      if (t.k === 'tor') { var tw = IND.hookLift(t.it); if (tw) { toast(tw); return; } carry = { k: 'tor', it: t.it }; sel = null; toast(t.it.b.t === 'estDron' ? 'Llevas la estación de drones colgando: toca SOLTAR donde la quieras, dentro de tu zona.' : 'Llevas la torreta colgando: toca SOLTAR donde la quieras, dentro de tu zona.'); refreshUI(true); return; }
      if (t.k === 'cc') { var r = CC[t.i]; if ((t.i === act ? st.cw : r.cw)) { toast('Espera a que termine de subir de nivel.'); return; } carry = { k: 'cc', i: t.i }; toast('Llevas el núcleo central colgando: su zona se mueve cuando lo sueltes. Toca SOLTAR donde lo quieras.'); }
      else { carry = { k: 'sat', s: t.s }; toast('Llevas el núcleo extra colgando: suéltalo dentro de tu zona con SOLTAR.'); }
      refreshUI(true);
    }
    function hookDrop() {
      var cp = carryPos();
      if (carry.k === 'tor') { var hs0 = carry.it && !carry.it.fab && IND.T[carry.it.b.t] ? IND.T[carry.it.b.t].s / 2 : 1, tx0 = Math.round(cp.x - hs0), ty0 = Math.round(cp.y - hs0), tw2 = IND.hookPut(carry.it, tx0, ty0); if (tw2) { toast(tw2); return; } var inF = carry.it && !carry.it.fab && IND.list && IND.list().indexOf(carry.it.b) < 0; carry = null; save(); refreshUI(true); var wasE = false; toast(inF ? 'Torreta en la fábrica de armamento: tócala para elegir mejoras. Su munición volvió a tu núcleo.' : 'Listo, quedó en su nuevo lugar.'); return; }
      if (carry.k === 'sat') { var b = carry.s, S = satS(b), x0 = Math.round(cp.x), y0 = Math.round(cp.y), w = satWhy(x0, y0, S, b); if (w) { toast(w); return; }
        b.x = x0; b.y = y0; for (var j = 0; j < S; j++) for (var i = 0; i < S; i++) clearTile(x0 + i, y0 + j); carry = null; makeZone(); save(); refreshUI(true); toast('Núcleo extra en su nuevo lugar.'); return; }
      var k = carry.i, r = CC[k], lv = k === act ? st.lv : r.lv, nx = Math.floor(cp.x) + 0.5, ny = Math.floor(cp.y) + 0.5, why = canDrop(nx, ny);
      if (!why && otherZoneAt(nx, ny)) why = 'Ahí es la zona de otro jugador.';
      if (!why) why = ccGapWhy({ x: nx, y: ny }, lv, k);
      if (why) { toast(why); return; }
      r.core.x = nx; r.core.y = ny; if (k === act) { st.core.x = nx; st.core.y = ny; } carry = null;
      var g = cgeo(lv, r.core); for (var yy = g.y0; yy < g.y0 + g.h; yy++) for (var xx = g.x0; xx < g.x0 + g.w; xx++) clearTile(xx, yy);
      makeZone(); if (k === 0 && Net) Net.setCore(CC[0].core, fi, st.j); save(); refreshUI(true); toast('Núcleo central en su nuevo lugar: su zona se movió con él.');
    }
    // ---------- el sol para el panel ----------
    function solar(day) {
      var el = Math.sin((day - 0.25) * Math.PI * 2) + 0.22;
      var s = clamp(el / 0.5, 0, 1), dk = R.lastDark ? R.lastDark() : 0;
      sun = s * clamp(1 - dk * 2.2, 0.15, 1);
      solarTxt = s <= 0 ? 'de noche, no carga' : dk > 0.12 ? 'nublado, carga menos' : s < 0.6 ? 'sol bajo' : 'a pleno sol';
    }

    // ---------- tocar el mundo ----------
    // se paga según dónde se construye: si tocas lejos de tu base, dentro de la zona de un núcleo portátil, se paga con lo que lleva adentro
    var payAt = null;
    function tap(x, y) { var a0 = act, k = ccIdxAt(x, y, CC_MARGIN); if (k >= 0 && k !== act) ccAct(k); payAt = { x: x, y: y }; try { return tap0(x, y); } finally { payAt = null; if (act !== a0 && CC && CC[a0]) { var kp = ccIdxAt(pos.x, pos.y, CC_MARGIN); ccAct(kp >= 0 ? kp : a0); } } }
    function tap0(x, y) {
      if (!loaded) return;
      // doble toque sobre una máquina lista: manejarla
      var dbl = lastTap && time - lastTap.t < 0.45 && Math.hypot(x - lastTap.x, y - lastTap.y) < 1.2; lastTap = dbl ? null : { t: time, x: x, y: y };
      // torreta a mano: doble toque sobre ella en VISTA o COMANDO; mientras la manejas, tocar el suelo la apunta hacia ahí
      if (IND && IND.turOn && IND.turOn()) { var tI = IND.turInfo(); if (tI && Math.hypot(x - tI.x, y - tI.y) > 1.2) IND.turAim(x - tI.x, y - tI.y); refreshUI(true); return; }
      if (dbl && !drv && (mode === 'vista' || mode === 'comando') && IND && IND.turretAt) { var tb = IND.turretAt(x, y); if (tb) { IND.turStart(tb); sel = null; toast('Manejas la torreta: mueve el control para girarla y toca DISPARAR.'); refreshUI(true); return; } }
      if (dbl && !drv && hookMachine(x, y)) return;
      if (false && dbl && !drv) { /* manejar a mano ya no existe: la máquina la maneja su IA */ var mb = null, md = 1.7; st.bld.forEach(function (b) { var d = Math.hypot(b.x - x, b.y - y); if (b.p >= 1 && d < md) { md = d; mb = b; } }); if (mb) { startDrive(mb); return; } }
      if (drv) {
        if (awaitArm) { var ab = lw(drv, 0, -0.6), ax = x - ab.x, ay = y - ab.y, aL = Math.hypot(ax, ay), mx = ARM1 + ARM2 - 0.05; if (aL > mx) { ax *= mx / aL; ay *= mx / aL; } drv.armGo = { x: ab.x + ax, y: ab.y + ay }; awaitArm = false; refreshUI(true); }
        return;
      }
      if (mode === 'vista') {
        // modo vista: con la sonda prendida, sondea; si no, tocar un árbol, arbusto o roca lo marca para el dron, y tocar el agua la saca
        if (probeOn) { probeAt(x, y); return; }
        if (markObj(x, y, 1.1, true)) return;
        if (world.tileInfo(x, y).water) { tapWater(x, y); refreshUI(true); }
        else if (sandTile(Math.floor(x), Math.floor(y))) { tapSand(x, y); refreshUI(true); }
        return;
      }
      if (mode === 'comando') {
        // V0.7.28: COMANDO es para dar órdenes a los vehículos (barcos, submarinos, helicópteros y camiones) y a las máquinas mineras
        if (PO && PO.picking && PO.picking()) { if (PO.cmdTap(x, y)) sel = 'port'; refreshUI(true); return; }
        if (AI && AI.picking && AI.picking() && sel === 'air') { if (AI.cmdTap(x, y)) sel = 'air'; refreshUI(true); return; }
        if (LG && LG.picking && LG.picking()) { if (LG.cmdTap(x, y)) sel = 'logi'; refreshUI(true); return; }
        if (IND && IND.picking && IND.picking()) { IND.cmdTap(x, y); sel = 'ind'; refreshUI(true); return; } /* alijo con dron: elegir el otro alijo */
        if (awaitQ && sel && sel.k) { var tq = qAt(Math.floor(x), Math.floor(y)); if (!tq) { toast('Toca adentro de una cantera.'); return; } awaitQ = false; startMine(sel, tq); refreshUI(true); return; }
        if (awaitMove && sel) { sel.tx = x; sel.ty = y; sel.st = 'mover'; sel.armGo = null; sel.job = null; sel.path = null; awaitMove = false; toast('En camino.'); refreshUI(true); return; }
        if (awaitArm && sel && sel.k) {
          var ab = lw(sel, 0, -0.6), ax = x - ab.x, ay = y - ab.y, aL = Math.hypot(ax, ay), mx = ARM1 + ARM2 - 0.05;
          if (aL > mx) { ax *= mx / aL; ay *= mx / aL; }
          if (aL < 0.35) { ax *= 0.35 / (aL || 1); ay *= 0.35 / (aL || 1); }
          sel.st = 'quieta'; sel.armGo = { x: ab.x + ax, y: ab.y + ay }; awaitArm = false; refreshUI(true); return;
        }
        var best = null, bd = 2.2;
        st.bld.forEach(function (b) { var d = Math.hypot(b.x - x, b.y - y); if (d < bd) { bd = d; best = b; } });
        if (!best && IND && IND.turretAt && IND.turretAt(x, y)) { toast('Doble toque para manejar la torreta.'); return; }
        if (!best) { if (IND && IND.cmdTap && IND.cmdTap(x, y)) { sel = 'ind'; selQ = null; refreshUI(true); return; } if (PO && PO.cmdTap && PO.cmdTap(x, y)) { sel = 'port'; selQ = null; refreshUI(true); return; } if (AI && AI.cmdTap && AI.cmdTap(x, y)) { sel = 'air'; selQ = null; refreshUI(true); return; } if (LG && LG.cmdTap && LG.cmdTap(x, y)) { sel = 'logi'; selQ = null; refreshUI(true); return; } }
        sel = best; if (!best && st.core && Math.hypot(st.core.x - x, st.core.y - y) < 2.4) sel = 'core'; if (!sel && onPad(x, y)) sel = 'pad';
        selQ = null; if (!sel) { selQ = qAt(Math.floor(x), Math.floor(y)); if (!selQ) toast('Toca un vehículo o una máquina minera para darle órdenes.'); }
        refreshUI(true); return;
      }
      // construir
      if (tool === 'talar') { if (!markObj(x, y, 2.2, false)) toast('Ahí no hay un árbol, un arbusto ni una roca.'); return; }
      if (tool === 'sonda') { probeAt(x, y); return; }
      if (tool === 'minera') { bp = { x: Math.round(x * 2) / 2, y: Math.round(y * 2) / 2, a: bp ? bp.a : 0 }; refreshUI(true); return; }
      var tx = Math.floor(x), ty = Math.floor(y);
      if (LOGI[tool]) { if (LG) LG.tap(tool, tx, ty); refreshUI(true); return; }
      if (FLT[tool]) { if (FL) FL.tap(tool, tx, ty); refreshUI(true); return; }
      if (POT[tool]) { if (PO) PO.tap(tool, tx, ty); refreshUI(true); return; }
      if (AIT[tool]) { if (AI) AI.tap(tool, tx, ty); refreshUI(true); return; }
      if (tool === 'granjaA' || tool === 'granjaB') { if (FM) FM.tap(tool === 'granjaA' ? 'a' : 'b', tx, ty); refreshUI(true); return; }
      if (tool === 'gruaB' || tool === 'gruaM' || tool === 'gruaA') { if (CR) CR.tap(tool === 'gruaM' ? 'm' : tool === 'gruaA' ? 'a' : 'b', tx, ty); refreshUI(true); return; }
      if (tool === 'cantera') {
        var hq = qAt(tx, ty);
        if (growQ) { var g0 = growQ; qp = rectOf([Math.min(g0.x0, tx), Math.min(g0.y0, ty)], [Math.max(g0.x0 + g0.w - 1, tx), Math.max(g0.y0 + g0.h - 1, ty)]); qp.why = checkQuarry(qp, g0); refreshUI(true); return; }
        if (hq && !qa) { selQ = hq; qp = null; refreshUI(true); return; }
        selQ = null;
        if (!qa || qp) { qa = [tx, ty]; qp = null; } else { qp = rectOf(qa, [tx, ty]); qp.why = checkQuarry(qp); }
        refreshUI(true); return;
      }
      if (tool === 'rampa') { placeRamp(tx, ty); refreshUI(true); return; }
      if (tool === 'muro') { tapWall(tx, ty); refreshUI(true); return; }
      if (tool === 'puerta') { placeDoor(tx, ty); refreshUI(true); return; }
      if (tool === 'lanzadera') { placePad(tx, ty); refreshUI(true); return; }
      if (tool === 'nucleoS') { placeSat(tx, ty); return; }
      if (tool === 'nucleoC') { placeCentral(tx, ty); return; }
      if (tool === 'borrar') { markAt(x, y); refreshUI(true); return; }
      if (tool === 'puente') { if (!brA || brP) { brA = [tx, ty]; brP = null; } else brP = [tx, ty]; refreshUI(true); return; }
      if (tool === 'camino') { if (!camA || camP) { camA = [tx, ty]; camP = null; } else camP = [tx, ty]; refreshUI(true); return; }
      if (tool === 'agua') { tapWater(x, y); refreshUI(true); return; }
      if (tool && tool.slice(0, 2) === 'i:') { if (IND) IND.tap(tool.slice(2), tx, ty); refreshUI(true); return; }
      // sin herramienta: tocar una construcción de industria, el núcleo o la lanzadera muestra su información
      var ww = wallSet.get(tx + ',' + ty); if (ww && (st.walls.indexOf(ww) >= 0 || st.wr.indexOf(ww) >= 0)) { selW = selW === ww ? null : ww; refreshUI(true); return; }
      selW = null;
      if (AI && AI.picking() && AI.selectAt(x, y)) { sel = 'air'; refreshUI(true); return; }
      if (CR && CR.selectAt(tx, ty)) { sel = 'crane'; refreshUI(true); return; }
      if (LG && LG.selectAt(tx, ty)) { sel = 'logi'; refreshUI(true); return; }
      if (PO && PO.selectAt(x, y)) { sel = 'port'; refreshUI(true); return; }
      if (AI && AI.selectAt(x, y)) { sel = 'air'; refreshUI(true); return; }
      if (FL && FL.selectAt(tx, ty)) { sel = 'fluid'; refreshUI(true); return; }
      if (FM && FM.selectAt(tx, ty)) { sel = 'farm'; refreshUI(true); return; }
      if (IND && IND.selectAt(x, y)) { sel = 'ind'; refreshUI(true); return; }
      if (st.core && Math.hypot(st.core.x - x, st.core.y - y) < 2.4) { sel = 'core'; refreshUI(true); return; }
      if (onPad(x, y)) { sel = 'pad'; refreshUI(true); return; }
      var sb2 = satAt(tx, ty); if (sb2) { sel = sb2; refreshUI(true); return; }
      if (CC) for (var pk = 1; pk < CC.length; pk++) { var pr = CC[pk]; if (pr.p >= 1 || !pr.core) continue; var gp = cgeo(1, pr.core); if (x >= gp.x0 && x <= gp.x0 + gp.w && y >= gp.y0 && y <= gp.y0 + gp.h) { sel = pr; refreshUI(true); return; } }
      var hq2 = qAt(tx, ty); if (hq2 && hq2.cr && CR && CR.selectPit(hq2)) { sel = 'crane'; refreshUI(true); return; } if (hq2) { selQ = selQ === hq2 ? null : hq2; refreshUI(true); }
    }

    // ---------- plano de una máquina ----------
    function bpCheck(b) {
      if (!st.core) return 'Primero suelta el núcleo.';
      for (var i = 0; i < 4; i++) { var px = b.x + CX[i] * 0.9, py = b.y + CY[i] * 0.9; if (!inZoneB(px, py)) return 'Fuera de tu zona de construcción.'; if (world.tileInfo(px, py).water) return 'Hay agua debajo.'; }
      var g9 = G0(); if (Math.abs(b.x - g9.bx) < g9.S / 2 + 1.2 && Math.abs(b.y - g9.by) < g9.S / 2 + 1.2) return 'Choca con el núcleo.';
      if (Math.abs(b.x - g9.px) < g9.S / 2 + 1.1 && Math.abs(b.y - g9.py) < g9.S / 2 + 1.2) return 'Choca con el panel solar.';
      for (var j = 0; j < st.bld.length; j++) if (Math.hypot(b.x - st.bld[j].x, b.y - st.bld[j].y) < 2.3) return 'Choca con otra máquina.';
      for (var yy = -1; yy <= 1; yy++) for (var xx = -1; xx <= 1; xx++) { var tx2 = Math.floor(b.x + xx * 0.9), ty2 = Math.floor(b.y + yy * 0.9); if (qAt(tx2, ty2)) return 'Choca con una cantera.'; if (wallSet.has(tx2 + ',' + ty2)) return 'Choca con un muro.'; }
      var obs = R.objectsNear(b.x, b.y, 1.5, near);
      for (var k = 0; k < obs.length; k++) if (BLOCK.test(obs[k].type)) return TREES[obs[k].type] ? 'Hay un árbol: tálalo primero.' : 'Hay una roca en el lugar.';
      return '';
    }
    function hasCost(c) { for (var k in c) if (have(k) < c[k]) return false; return true; }
    function confirmBp() {
      if (!bp) return; var why = bpCheck(bp); if (why) { toast(why); return; }
      if (!hasCost(COST.minera)) { toast('Faltan materiales.'); return; }
      for (var k in COST.minera) st.inv[k] -= COST.minera[k];
      st.bld.push({ k: 'minera', x: bp.x, y: bp.y, a: bp.a, p: 0, b: 0.6, st: 'armando' });
      bp = null; tool = null; save();
      toast('Plano confirmado. El dron la arma con su proyector si está cerca.');
      refreshUI(true);
    }

    // núcleo con su panel solar: las hojas se despliegan en acordeón (u de 0 a 1)
    function drawCore(AM, x, y, uv, u, fc, lv, cw) {
      // el núcleo: el cuerpo a la izquierda y el panel solar a la derecha, cada uno de S x S; en cada nivel crece y cambia
      lv = lv || 1; var g = cgeo(lv, { x: x, y: y }), S = g.S;
      quad(high, g.x0 + g.w / 2 + 0.45, g.by + 0.55, g.w + 0.5, S * 1.18, 0, AM.sombra, 0, 0, 0, 0.55, 0);
      function four(key, cx, cy) { for (var j = 0; j < 2; j++) for (var i = 0; i < 2; i++) quad(high, cx - S / 4 + i * S / 2, cy - S / 4 + j * S / 2, S / 2 + 0.01, S / 2 + 0.01, 0, AM[key + i + j], 1, 1, 1, 1, 0); }
      if (lv >= 2 && AM['pan' + lv + '_00']) four('pan' + lv + '_', g.px, g.py); else quad(high, g.px, g.py, S, S, 0, AM.panelN || AM.panelHoja, 1, 1, 1, 1, 0);
      var e = clamp(u, 0, 1); e = e * e * (3 - 2 * e);
      if (e < 0.999 && AM.panelTapa) { var cw2 = S * (1 - e); quad(high, g.px - S / 2 + cw2 / 2, g.py, cw2, S, 0, AM.panelTapa, 1, 1, 1, 1, 0); }
      if (lv >= 2 && AM['nuc' + lv + '_00']) four('nuc' + lv + '_', g.bx, g.by); else quad(high, g.bx, g.by, S, S, 0, uv, 1, 1, 1, 1, 0);
      if (cw && AM.andamio) { // obra: el contorno del tamaño nuevo, andamios sobre todo y, al armarse, chispas y la barra de avance
        var ng = cgeo(cw.to, { x: x, y: y });
        outlineRect({ x0: ng.x0, y0: ng.y0, w: ng.w, h: ng.h }, [0.35, 0.75, 1], 0.6 + 0.3 * Math.sin(time * 4), 0.1);
        for (var sy = 0; sy < ng.h; sy += 3) for (var sx = 0; sx < ng.w; sx += 3) { var aw = Math.min(3, ng.w - sx), ah = Math.min(3, ng.h - sy); quad(high, ng.x0 + sx + aw / 2, ng.y0 + sy + ah / 2, aw + 0.15, ah + 0.15, 0, AM.andamio, 1, 1, 1, 0.9, 0); }
        if (cw.p > 0) { if (Math.random() < 0.6) dust.push({ x: ng.x0 + Math.random() * ng.w, y: ng.y0 + Math.random() * ng.h, vx: (Math.random() - 0.5) * 2, vy: (Math.random() - 0.5) * 2, t: 0, life: 0.35, s: 0.25 });
          var bw = ng.w - 0.4; quad(high, ng.x0 + ng.w / 2, ng.y0 + ng.h + 0.45, bw, 0.2, 0, null, 0.15, 0.15, 0.17, 0.8, 3); quad(high, ng.x0 + 0.2 + bw * cw.p / 2, ng.y0 + ng.h + 0.45, bw * cw.p, 0.2, 0, null, 0.4, 1, 0.5, 0.95, 3); }
      }
      if (fc) quad(high, g.bx, g.by, 1.1 + 0.3 * (lv - 1), 1.0 + 0.3 * (lv - 1), 0, AM.brillo, fc[0], fc[1], fc[2], 0.3 + 0.12 * Math.sin(time * 2.2), 1);
    }

    // los demás núcleos centrales (los que no son el activo) y los que están en obra
    function drawOtherCentrals(AM) {
      if (!CC) return;
      CC.forEach(function (r, k) { if (k === act || !r.core) return;
        if (carry && carry.k === 'cc' && carry.i === k) { var cpO = carryPos(); seg(high, pos.x, pos.y, hook.x, hook.y, 0.06, null, 0.12, 0.12, 0.14, 0.9, 2); drawCore(AM, cpO.x, cpO.y, AM.nucleo, 1, FC, r.lv || 1, r.cw); outlineRect(cgeo(r.lv || 1, r.core), [1, 0.85, 0.3], 0.5 + 0.3 * Math.sin(time * 4), 0.08); return; }
        if (r.p >= 1) { drawCore(AM, r.core.x, r.core.y, AM.nucleo, 1, FC, r.lv || 1, r.cw); return; }
        var g = cgeo(1, r.core), a = 0.4 + 0.45 * r.p; quad(high, g.bx, g.by, g.S, g.S, 0, AM.nucleo, 0.35, 0.75, 1, a, 4); quad(high, g.px, g.py, g.S, g.S, 0, AM.panelN || AM.panelHoja, 0.35, 0.75, 1, a, 4);
        outlineRect({ x0: g.x0, y0: g.y0, w: g.w, h: g.h }, [0.35, 0.75, 1], 0.6 + 0.3 * Math.sin(time * 4), 0.1);
        var bw = g.w - 0.4; quad(high, g.x0 + g.w / 2, g.y0 + g.h + 0.45, bw, 0.2, 0, null, 0.15, 0.15, 0.17, 0.8, 3); quad(high, g.x0 + 0.2 + bw * r.p / 2, g.y0 + g.h + 0.45, bw * r.p, 0.2, 0, null, 0.4, 1, 0.5, 0.95, 3); });
    }
    // ---------- cada cuadro ----------
    // mantener apretado DISPARAR (o la barra espaciadora): dispara solo cada vez que la torreta puede
    var turHold = false, turHoldT = 0;
    if (typeof document !== 'undefined') { document.addEventListener('pointerdown', function (e) { var bt = e.target && e.target.closest && e.target.closest('#gCard button'); if (bt && bt.textContent === 'DISPARAR') turHold = true; }, true); ['pointerup', 'pointercancel'].forEach(function (ev) { document.addEventListener(ev, function () { turHold = false; }, true); }); }
    function turHoldTick() { if (!turHold) return; var on = IND && IND.turOn && IND.turOn(); if (!on) { turHold = false; return; } var tI = IND.turInfo(); if (!tI || tI.cd > 0 || tI.oh || !tI.shots) { if (tI && (tI.oh || !tI.shots) && time - turHoldT > 1.5) { turHoldT = time; refreshUI(true); } return; } IND.turFire(); refreshUI(true); }
    function update(dt, ctx) {
      turHoldTick();
      loadingNow = !!ctx.loading; time += dt; pos.x = ctx.pos.x; pos.y = ctx.pos.y; view.zoom = ctx.zoom; view.zMin = ctx.zMin;
      if (loaded && st && st.q && st.q.length > 1) checkMerges();
      low.n = 0; high.n = 0;
      if (!st) return ovl;
      var AM = R.amap(); solar(ctx.day);
      watchCuts();
      // gancho: péndulo que sigue al dron (con el núcleo pesa más y se balancea)
      if (!hook.init) { hook.x = pos.x; hook.y = pos.y + 0.3; hook.vx = hook.vy = 0; hook.init = true; }
      var carrying = loaded && !st.core && !drop, slowC = carrying || carryB || (carry && carry.k === 'tor') || (PO && PO.carrying && PO.carrying()), kk = slowC ? 10 : 30, damp = slowC ? 1.4 : 5;
      hook.vx += ((pos.x - hook.x) * kk - hook.vx * damp) * dt; hook.vy += ((pos.y + 0.25 - hook.y) * kk - hook.vy * damp) * dt;
      hook.x += hook.vx * dt; hook.y += hook.vy * dt;
      var hd = Math.hypot(hook.x - pos.x, hook.y - pos.y); if (hd > 3.2) { hook.x = pos.x + (hook.x - pos.x) * 3.2 / hd; hook.y = pos.y + (hook.y - pos.y) * 3.2 / hd; }

      // zona: muy visible al alejar la cámara al máximo o en modo construcción
      if (zone) {
        var za = Math.max(mode === 'construir' ? 0.75 : 0, clamp((view.zMin * 2.4 - view.zoom) / (view.zMin * 1.3), 0, 1) * 0.95);
        if (za > 0.01) quad(low, zone.x0 + zone.N / 2, zone.y0 + zone.N / 2, zone.N, zone.N, 0, null, FC[0], FC[1], FC[2], za, 6);
      }
      // las zonas y los núcleos de otros jugadores (se ven aunque no estén conectados)
      drawOtherZones(ctx);
      // lo que llevan colgando los drones de los demás (el núcleo, un núcleo portátil o una máquina)
      if (Net && Net.uid() && root.ExorNet && root.ExorNet.others) root.ExorNet.others(0).forEach(function (r) {
        if (!r.tow || Math.abs(r.x - ctx.cam.x) > ctx.hw + 4 || Math.abs(r.y - ctx.cam.y) > ctx.hh + 4) return;
        var hx = r.x + Math.sin(time * 1.3 + r.rot * 0.01) * 0.08, hy = r.y + 1.35, kind = r.tow;
        seg(high, r.x, r.y, hx, hy - (kind === 1 ? 0.9 : 0.5), 0.09, null, 0.16, 0.18, 0.2, 0.9, 3);
        if (kind === 1) { quad(low, hx + 0.6, hy + 0.5, 2.4, 2.2, 0, null, 0, 0, 0, 0.25, 7); quad(high, hx, hy, 2.3, 2.3, 0, AM['nucleo_' + (r.fi | 0)] || AM.nucleo, 1, 1, 1, 1, 0); }
        else if (kind === 2 && AM.pcB00) { for (var j2 = 0; j2 < 2; j2++) for (var i2 = 0; i2 < 2; i2++) quad(high, hx - 0.6 + i2 * 1.2, hy - 0.6 + j2 * 1.2, 1.21, 1.21, 0, AM['pcB' + i2 + j2], 1, 1, 1, 1, 0); }
        else quad(high, hx, hy, 1.3, 1.3, 0, AM.caja || null, 1, 1, 1, 1, AM.caja ? 0 : 3);
        quad(high, hx, hy - (kind === 1 ? 0.9 : 0.5), 0.55, 0.55, 0, AM.gancho || null, 1, 1, 1, 1, AM.gancho ? 0 : 3);
      });
      if (Net && Net.uid()) Net.cores().forEach(function (c) {
        if (Math.abs(c.x - ctx.cam.x) > ctx.hw + 4 || Math.abs(c.y - ctx.cam.y) > ctx.hh + 4) return;
        drawCore(AM, c.x, c.y, AM['nucleo_' + c.f] || AM.nucleo, 1, null);
      });
      // núcleo propio y panel solar
      if (st.core) {
        var c = st.core, pp = panelPos();
        if (unfold < 1) { var u0 = unfold; unfold = Math.min(1, unfold + dt / 1.8); if (u0 < 0.2 && unfold >= 0.2) o.audio && o.audio.blip && o.audio.blip('hover'); }
        if (carry && carry.k === 'cc' && carry.i === act) { var cpA = carryPos(); seg(high, pos.x, pos.y, hook.x, hook.y, 0.06, null, 0.12, 0.12, 0.14, 0.9, 2); drawCore(AM, cpA.x, cpA.y, AM.nucleo, 1, FC, st.lv || 1, st.cw); outlineRect(cgeo(st.lv || 1, c), [1, 0.85, 0.3], 0.5 + 0.3 * Math.sin(time * 4), 0.08); }
        else drawCore(AM, c.x, c.y, AM.nucleo, unfold, FC, st.lv || 1, st.cw);
        drawOtherCentrals(AM);
        if (cwBlock && time - cwBlock.t < 5) { var ngb = cwBlock.ng; outlineRect({ x0: ngb.x0, y0: ngb.y0, w: ngb.w, h: ngb.h }, [1, 0.35, 0.3], 0.9, 0.1); quad(high, cwBlock.x + 0.5, cwBlock.y + 0.5, 1, 1, 0, null, 1, 0.3, 0.25, 0.55 + 0.3 * Math.sin(time * 8), 3); }
        if (st.cw && time - cwBeam < 0.2) seg(high, pos.x, pos.y, G0().x0 + G0().w / 2, G0().by, 0.3, null, FC[0], FC[1], FC[2], 0.6, 2);
        if (sun > 0.05 && unfold >= 1) quad(high, pp.x, pp.y, 3.4, 2.2, 0, AM.brillo, 0.5, 0.7, 1, 0.1 * sun, 1);
        if (sel === 'core') { var gs = G0(); outlineRect({ x0: gs.x0 - 0.15, y0: gs.y0 - 0.15, w: gs.w + 0.3, h: gs.h + 0.3 }, FC, 1, 0.12); }
      }
      // núcleo cayendo
      if (drop) {
        drop.t += dt; var f = clamp(drop.t / 0.45, 0, 1), e = f * f;
        var sh = 0.4 + (1 - e) * 0.9;
        quad(high, drop.x + PAN_DX / 2 + sh, drop.y + sh * 1.15, CORE_S * 2.2, CORE_S * 1.15, 0, AM.sombra, 0, 0, 0, 0.3 + 0.25 * e, 0); // (sombra aproximada)
        drawCore(AM, drop.x, drop.y, AM.nucleo, 0, null, st.lv || 1);
        if (f >= 1) landCore();
      }
      // canteras, rampas, muros y puentes; el proyector y la bomba de agua
      applyDroneLv();
      drawRemote(AM, ctx, dt); drawStage2(AM, ctx); drawPad(AM); drawSats(AM); if (st.core && (zpT -= dt) < 0) { zpT = 0.5; zonePick(false); ccFollow(); if (invP) invPaint(false); } updRocket(dt, AM); updDel(dt); updJobs(dt); coreWork(dt);
      if (PO && PO.drawFloor) PO.drawFloor(AM, ctx);
      if (LG) CK.guard('logística', function () { LG.update(dt, AM, ctx); }); // un error en una parte ya no deja de dibujar el resto de la base
      if (IND) CK.guard('fábricas', function () { st.q.forEach(function (q) { IND.drawOres(q, AM, ctx); }); IND.update(dt, AM, ctx, pos); });
      var dR = delRect || pendR; if (dR) { var rb0 = rectBox(dR.a, dR.b), rx0 = rb0.x0, ry0 = rb0.y0, rw = rb0.x1 - rx0 + 1, rh = rb0.y1 - ry0 + 1, gr = dR.k === 'mina', rcl = gr ? [0.35, 1, 0.45] : [1, 0.3, 0.25], pa = pendR && !delRect ? 0.75 + 0.25 * Math.sin(time * 5) : 1; quad(high, rx0 + rw / 2, ry0 + rh / 2, rw, rh, 0, null, rcl[0], rcl[1], rcl[2], 0.16 * pa, 3); outlineRect({ x0: rx0, y0: ry0, w: rw, h: rh }, rcl, pa, 0.12); } updPump(dt); joinTick();
      // máquinas
      st.bld.forEach(function (b) { updMachine(b, dt, AM); });
      drawDigFaces(AM);
      edgesOverMachines(AM);
      if (FL) CK.guard('líquidos', function () { FL.update(dt, AM, ctx); });
      if (PO) CK.guard('puerto', function () { PO.update(dt, AM, ctx); PO.draw(AM, ctx); });
      if (AI) CK.guard('aéreo', function () { AI.update(dt); AI.draw(AM, ctx); });
      if (mode === 'comando') CK.guard('rutas', function () { if (sel === 'port' && PO && PO.drawRoute) PO.drawRoute(AM); if (sel === 'air' && AI && AI.drawRoute) AI.drawRoute(AM); if (sel === 'logi' && LG && LG.drawRoute) LG.drawRoute(AM); });
      if (HP) CK.guard('drones ayudantes', function () { HP.update(dt, AM, ctx); });
      if (catchUp) CK.guard('ponerse al día', catchTick);
      if (CR) CK.guard('grúas', function () { CR.update(dt, AM, ctx); if (mode === 'construir') CR.drawPreview(AM, ctx); });
      if (FL) FL.drawTop(AM, ctx);
      if (FM) CK.guard('granjas', function () { FM.update(dt, AM, ctx); });
      layerT -= dt; if (layerT <= 0) { layerT = 0.4; layerNotice(); }
      // planos sin confirmar: muros, puerta y lanzadera en azul
      if (mode === 'construir') {
        wPlan.forEach(function (k) { var m = /^(-?\d+),(-?\d+)$/.exec(k); if (m) quad(high, +m[1] + 0.5, +m[2] + 0.5, 1, 1, 0, AM.muro, 0.35, 0.75, 1, 0.75, 4); });
        if (doorPend) quad(high, doorPend.x + doorPend.w / 2, doorPend.y + doorPend.h / 2, doorPend.w, doorPend.h, 0, AM.gBlanco, 0.35, 0.75, 1, 0.35, 0);
        if (padPend) quad(high, padPend.x + 2.5, padPend.y + 2.5, 5, 5, padPend.r * Math.PI / 2, AM.lzLosa, 0.35, 0.75, 1, 0.75, 4);
      }
      // plano
      if (bp && mode === 'construir' && tool === 'minera') {
        var why = bpCheck(bp), ok = !why && hasCost(COST.minera);
        var col = ok ? [0.35, 0.75, 1] : [1, 0.32, 0.3];
        quad(low, bp.x, bp.y, 2.6, 2.6, 0, null, col[0], col[1], col[2], 0.9, 5);
        drawMachine(bp, AM, 0.95, col);
        bp.ok = ok; bp.why = why || (ok ? '' : 'Faltan materiales.');
      }
      // árboles marcados, tala y caída
      updTrees(dt, AM);
      // sondas
      updProbes(dt, AM);
      // polvo
      if (dust.length > 500) dust.splice(0, dust.length - 500);
      for (var di = dust.length - 1; di >= 0; di--) {
        var p = dust[di]; p.t += dt; if (p.t > p.life) { dust.splice(di, 1); continue; }
        p.x += p.vx * dt; p.y += p.vy * dt;
        var lf = p.t / p.life;
        if (p.k === 'terron' || p.k === 'piedra') {
          // terrones y piedritas: saltan, caen y rebotan una vez
          p.vz -= 9 * dt; p.z += p.vz * dt; if (p.z < 0) { p.z = 0; p.vz = -p.vz * 0.3; p.vx *= 0.5; p.vy *= 0.5; }
          var gcol = p.k === 'piedra' ? 0.55 : 0.34;
          quad(high, p.x + p.z * 0.2, p.y + p.z * 0.25, p.s, p.s, 0, null, 0, 0, 0, 0.3 * (1 - lf), 7);
          quad(high, p.x, p.y - p.z, p.s, p.s, 0, null, gcol * (p.k === 'piedra' ? 1 : 1.25), gcol, gcol * (p.k === 'piedra' ? 1.05 : 0.7), 1 - lf * lf, 7);
          continue;
        }
        if (p.k === 'humo') { p.vx *= 0.96; p.vy *= 0.96; var hs2 = p.s * (1 + lf * 1.8), hg2 = 0.82 - 0.2 * lf; quad(high, p.x, p.y, hs2, hs2, p.s * 7, null, hg2, hg2, hg2 * 1.02, 0.75 * (1 - lf), 7); continue; } // humo del cohete: blanco que se abre y se apaga
        if (p.k === 'arena') { p.vx *= 0.97; p.vy *= 0.97; quad(high, p.x, p.y, p.s * 2.2, p.s * 2.2, 0, null, 0.5, 0.38, 0.24, 0.85 * (1 - lf), 7); continue; }
        if (p.k === 'hoja') { p.vz -= 2.2 * dt; p.z += p.vz * dt; if (p.z < 0) { p.z = 0; p.vx *= 0.9; p.vy *= 0.9; p.vz = 0; } p.vx += Math.sin(time * 5 + p.s * 40) * dt * 1.5; quad(high, p.x, p.y - p.z, p.s, p.s * 0.6, time * 3 + p.s * 20, null, p.c[0], p.c[1], p.c[2], 1 - lf * lf, 7); continue; }
        if (p.k === 'aserrin') { p.vx *= 0.94; p.vy *= 0.94; quad(high, p.x, p.y, p.s, p.s, 0, null, 0.86, 0.72, 0.48, 0.9 * (1 - lf), 7); continue; }
        if (p.k === 'chispa') { quad(high, p.x, p.y, p.s * (1 - lf), p.s * (1 - lf), 0, AM.brillo, 1, 0.75, 0.3, 1, 1); continue; }
        if (p.k === 'brillo') { var gl2 = Math.sin(lf * Math.PI); quad(high, p.x, p.y, p.s * gl2, p.s * gl2, time * 3, AM.brillo, 1, 0.82, 0.45, 0.9, 1); continue; }
        if (p.k === 'arco') { // terrón en arco del frente a la tolva
          p.x = p.x0 + (p.x1 - p.x0) * lf; p.y = p.y0 + (p.y1 - p.y0) * lf; var zz = Math.sin(lf * Math.PI) * 0.55, gc = p.m === 'oscura' ? 0.26 : p.m === 'piedra' ? 0.55 : 0.34;
          quad(high, p.x + zz * 0.2, p.y + zz * 0.25, p.s, p.s, 0, null, 0, 0, 0, 0.25, 7); quad(high, p.x, p.y - zz, p.s, p.s, 0, null, gc * (p.m === 'terron' ? 1.25 : 1), gc, gc * (p.m === 'terron' ? 0.7 : 1.05), 1, 7); continue;
        }
        if (p.k === 'barro') { p.vz -= 9 * dt; p.z += p.vz * dt; if (p.z < 0) { p.z = 0; p.vx = p.vy = 0; } quad(high, p.x, p.y - p.z, p.s * (p.z > 0 ? 1 : 1.8), p.s * (p.z > 0 ? 1 : 1.2), 0, null, 0.22, 0.15, 0.08, 0.85 * (1 - lf * lf), 7); continue; }
        if (p.k === 'nube') { p.vx += (WIND.x - p.vx) * dt * 0.5; p.vy += (WIND.y - p.vy) * dt * 0.5; quad(low, p.x, p.y, p.s * (1 + lf * 1.6), p.s * (1 + lf * 1.6), 0, null, p.c ? 0.45 : 0.6, p.c ? 0.36 : 0.56, p.c ? 0.27 : 0.5, 0.32 * Math.sin(Math.min(1, lf * 3) * Math.PI / 2) * (1 - lf), 7); continue; }
        p.vx *= 0.92; p.vy *= 0.92;
        if (p.c) quad(low, p.x, p.y, p.s * (1 + lf * 2), p.s * (1 + lf * 2), 0, null, 0.42, 0.33, 0.24, 0.55 * (1 - lf), 7);
        else quad(high, p.x, p.y, p.s * (1 + lf * 1.5), p.s * (1 + lf * 1.5), 0, null, 0.62, 0.55, 0.45, 0.35 * (1 - lf), 7);
      }
      // gancho y cuerda (al final: cuelga del dron)
      if (carry && carry.k === 'tor' && IND && IND.drawHung) { var cpT = carryPos(); IND.drawHung(AM, cpT.x, cpT.y, carry.it); }
      var hookA = carrying ? 1 : 0.85;
      if (carrying) {
        // colgando: la sombra cae lejos porque va en el aire; el tamaño es el mismo que en el suelo
        var gh2 = cgeo(st.lv || 1, { x: 0, y: 0 }); quad(high, hook.x + 1.3, hook.y + 1.5, gh2.w * 1.05, gh2.h * 1.1, 0, AM.sombra, 0, 0, 0, 0.3, 0);
        drawCore(AM, hook.x - (gh2.x0 + gh2.w / 2), hook.y - gh2.by, AM.nucleo, 0, null, st.lv || 1);
      }
      if (!drv) {
        seg(high, pos.x, pos.y, hook.x, hook.y, 0.09, null, 0.16, 0.18, 0.2, hookA, 3);
        quad(high, hook.x, hook.y, carrying ? 0.7 : 0.55, carrying ? 0.7 : 0.55, 0, AM.gancho, 1, 1, 1, 1, 0);
      }

      // descargar la bodega del dron en el núcleo
      if (st.core && holdN() && !pump && inZone(pos.x, pos.y) && Math.hypot(pos.x - st.core.x, pos.y - st.core.y) < ZR) {
        var parts = [];
        var fullK = [], fullK0 = null; Object.keys(st.hold).forEach(function (k) { var n = Math.min(st.hold[k] || 0, coreRoom(k)); if ((st.hold[k] || 0) > n) { fullK.push((NAMES[k] || k).toLowerCase()); if (!fullK0) fullK0 = k; } if (!n) return; st.inv[k] = (st.inv[k] || 0) + n; st.hold[k] -= n; parts.push([k, n]); }); save(); // todo lo que lleve, hasta lo que cabe en el núcleo
        if (fullK.length && !parts.length) { if (time - (st._fullT || -99) > 6) { st._fullT = time; toast('El núcleo está lleno de ' + fullK.join(', ') + ' (guarda ' + coreCap(fullK0) + ' de cada uno): queda en el dron. VACIAR lo deja en los almacenes o lo tira.'); } }
        if (parts.length) pickup(parts, 'nucleo');
      }
      else if (st.core && holdN() && !pump) { var pcN = apc(); if (pcN && Math.hypot(pos.x - pcN.x, pos.y - pcN.y) < 4) { var pp = []; Object.keys(st.hold).forEach(function (k) { var n = Math.floor(st.hold[k] || 0); if (n <= 0) return; var m = PO.putPC(pcN, k, n); if (m > 0) { st.hold[k] -= m; pp.push([k, m]); } }); if (pp.length) { save(); pickup(pp, 'nucleo'); } } }
      // guardar de vez en cuando
      tsT -= dt; if (tsT <= 0) { tsT = 60; dirty = true; } // así la hora del guardado sigue al día aunque no cambie nada (ponerse al día cuenta desde ahí)
      saveT -= dt; if (saveT <= 0) { saveT = 4; flush(); }
      uiT -= dt; if (uiT <= 0) { uiT = 0.25; refreshUI(false); }
      return ovl;
    }

    // ---------- bases de otros jugadores: se ven, pero no se tocan ----------
    // Solo se cargan las bases cercanas (hasta 4) y se escuchan en vivo; las máquinas se deslizan entre una actualización y otra.
    var remote = {}, remoteT = 0, RFAR = 70, RDROP = 95, RMAX = 4;
    // V0.7.29.6: lo que llega en vivo de otra base se guarda y se lee después, como mucho una base por cuadro y cada una cada 3 s
    // (antes se leía entera cada vez que el otro jugador guardaba, y en bases grandes daba tirones)
    function remoteData(id, txt) { var r = remote[id]; if (!r || txt === r.lastTxt) return; r.lastTxt = txt; r.pend = txt == null ? '' : txt; }
    function remoteParseNow(id) {
      var r = remote[id]; if (!r || r.pend == null) return; var txt = r.pend; r.pend = null; r.pT = time;
      txt = unpackNet(txt); remoteParse = true; var ns = txt ? parse(txt) : null; remoteParse = false; if (!ns) { r.st = null; return; }
      ns.bld.forEach(function (b, i) { var ob = r.st && r.st.bld[i]; b.rx = ob && ob.k === b.k ? ob.rx : b.x; b.ry = ob && ob.k === b.k ? ob.ry : b.y; b.ra = ob && ob.k === b.k ? ob.ra : b.a; b.st = 'quieta'; });
      var bs = new Set(), ws = new Map();
      ns.br.forEach(function (b) { if (b.p >= 1) brTiles(b).forEach(function (t) { bs.add(t[0] + ',' + t[1]); }); });
      ns.walls.forEach(function (w) { ws.set(w.x + ',' + w.y, w); }); (ns.wr || []).forEach(function (w) { bridgeTiles(w.x0, w.y0, w.x1, w.y1).forEach(function (t) { var k = t[0] + ',' + t[1]; if (!ws.has(k)) ws.set(k, w); }); });
      // lo que cavaron o construyeron ya no tiene árboles ni rocas
      if (ns.lg && ns.lg.f) { r.clFs = r.clFs || new Set(); for (var fk in ns.lg.f) { if (r.clFs.has(fk)) continue; r.clFs.add(fk); var fp = fk.split(','); clearTile(+fp[0], +fp[1]); } } /* su piso de cemento tampoco tiene arbustos ni flores */
      ns.q.forEach(function (q) { for (var i = 0; i < q.dd.length; i++) if ((q.dd[i] || q.sp[i]) && !(r.cl && r.cl.has(q.x0 + i % q.w + ',' + (q.y0 + ((i / q.w) | 0))))) { var tx = q.x0 + i % q.w, ty = q.y0 + ((i / q.w) | 0); clearTile(tx, ty); (r.cl = r.cl || new Set()).add(tx + ',' + ty); } });
      ns.walls.forEach(function (w) { clearTile(w.x, w.y); });
      if (ns.pad) for (var pj = 0; pj < 2; pj++) for (var pi = 0; pi < 2; pi++) clearTile(ns.pad.x + pi, ns.pad.y + pj);
      var cs = new Set(); (ns.cam || []).forEach(function (t) { cs.add(t[0] + ',' + t[1]); clearTile(t[0], t[1]); });
      if (r.st && r.st.cr && ns.cr) ns.cr.forEach(function (b) { var ob = r.st.cr.filter(function (o) { return o.id === b.id; })[0]; if (ob && ob.ru !== undefined) { b.ru = ob.ru; b.rv = ob.rv; b.rz = ob.rz; } });
      r.st = ns; r.ws = ws; r.bs = bs; r.cs = cs;
    }
    function remoteTick(ctx) {
      if (!Net || !Net.uid() || !Net.watchBase) return;
      var cs = Net.cores(), rf = Math.max(RFAR, Math.hypot(ctx.hw, ctx.hh) + 30), want = cs.map(function (c) { return { id: c.id, d: Math.hypot(c.x - ctx.cam.x, c.y - ctx.cam.y) }; }).filter(function (c) { return c.d < rf; }).sort(function (a, b) { return a.d - b.d; }).slice(0, RMAX);
      var keep = {}; want.forEach(function (c) { keep[c.id] = 1; if (!remote[c.id]) { remote[c.id] = { st: null }; remote[c.id].off = Net.watchBase(c.id, function (txt) { remoteData(c.id, txt); }); } });
      Object.keys(remote).forEach(function (id) {
        if (keep[id] || remote[id].keep) return; var c = cs.filter(function (x) { return x.id === id; })[0];
        if (c && Math.hypot(c.x - ctx.cam.x, c.y - ctx.cam.y) < rf + 25 && Object.keys(remote).length <= RMAX) return;
        if (remote[id].off) remote[id].off(); delete remote[id];
      });
    }
    function drawRemote(AM, ctx, dt) {
      remoteT -= dt; if (remoteT <= 0) { remoteT = 2; remoteTick(ctx); }
      var ids = Object.keys(remote); if (!ids.length) return;
      for (var pq = 0; pq < ids.length; pq++) { var rq = remote[ids[pq]]; if (rq.pend != null && (!rq.st || time - (rq.pT || -99) > 3)) { remoteParseNow(ids[pq]); break; } }
      var S0 = st, W0 = wallSet, B0 = bridgeSet, C0 = camSet, M0 = mode, s0 = sel, sq = selQ, gq = growQ, a0 = qa, p0 = qp, ba = brA, bb = brP, sw = selW, wd0 = wDrag;
      mode = 'vista'; sel = null; selQ = null; growQ = null; qa = qp = brA = brP = null; selW = null; wDrag = null;
      try {
        ids.forEach(function (id) {
          var r = remote[id]; if (!r.st) return; r.online = !!(Net && Net.online && Net.online(id)); st = r.st; wallSet = r.ws; bridgeSet = r.bs; camSet = r.cs || new Set();
          drawStage2(AM, ctx); (st.cc || []).forEach(function (rc) { if (rc.p >= 1) drawCore(AM, rc.x, rc.y, AM.nucleo, 1, null, rc.lv || 1); }); drawPad(AM); if (PO && PO.drawOnly && st.po) PO.drawOnly(AM, ctx, 'floor'); if (AI && st.air) AI.drawOnly(AM, ctx, dt); if (LG && LG.drawOnly && st.lg) LG.drawOnly(AM, ctx); if (IND && st.ind && st.ind.length) IND.drawRemote(st.ind, AM, ctx); if (FM && st.fm && st.fm.length) FM.drawOnly(AM, ctx); if (CR && st.cr && st.cr.length) CR.drawOnly(AM, ctx, r); if (FL && FL.drawOnly && st.fl) FL.drawOnly(AM, ctx); if (PO && PO.drawOnly && st.po) PO.drawOnly(AM, ctx, 'top');
          var k = Math.min(1, dt * 0.9);
          st.bld.forEach(function (b) {
            if (Math.abs(b.x - ctx.cam.x) > ctx.hw + 4 || Math.abs(b.y - ctx.cam.y) > ctx.hh + 4) { b.rx = b.x; b.ry = b.y; b.ra = b.a; return; }
            var mv = Math.hypot(b.x - b.rx, b.y - b.ry); if (mv > 12) { b.rx = b.x; b.ry = b.y; }
            b.rx += (b.x - b.rx) * k; b.ry += (b.y - b.ry) * k; var da = Math.atan2(Math.sin(b.a - b.ra), Math.cos(b.a - b.ra)); b.ra += da * Math.min(1, dt * 2);
            var v = { k: b.k, x: b.rx, y: b.ry, a: b.ra, p: b.p, b: b.b, ld: b.ld, ln: b.ln, st: 'quieta', wd: (b.wd = (b.wd || 0) + mv * dt * 0.6), mvT: mv > 0.05 ? time : -9 };
            if (b.p < 1) { drawMachine(v, AM, 0.9 * (1 - b.p) + 0.1, [0.35, 0.75, 1]); if (b.p > 0) drawMachine(v, AM, b.p, [1, 1, 1]); }
            else drawMachine(v, AM);
          });
        });
      } finally { st = S0; wallSet = W0; bridgeSet = B0; camSet = C0; mode = M0; sel = s0; selQ = sq; growQ = gq; qa = a0; qp = p0; brA = ba; brP = bb; selW = sw; wDrag = wd0; }
    }
    function remoteOff() { Object.keys(remote).forEach(function (id) { if (remote[id].off) remote[id].off(); }); remote = {}; }

    function holdN() { var n = 0; for (var k in st.hold) n += +st.hold[k] || 0; return n; }
    function updTrees(dt, AM) {
      // marcas
      marks.forEach(function (t, k) {
        var on = cut && cut.k === k;
        quad(low, t.x, t.y, t.s * 0.9 + 0.6, t.s * 0.9 + 0.6, 0, null, FC[0], FC[1], FC[2], on ? 1 : 0.75, 5);
      });
      // elegir el siguiente
      if (!cut && marks.size && holdN() < HOLD) {
        var best = null, bd = CUT_RANGE, bk = null;
        marks.forEach(function (t, k) { var d = Math.hypot(t.x - pos.x, t.y - pos.y); if (d < bd) { bd = d; best = t; bk = k; } });
        if (best) cut = { o: best, k: bk, t: 0, dur: 0.9 + best.s * 0.35 };
      }
      if (cut) {
        var t = cut.o, d = Math.hypot(t.x - pos.x, t.y - pos.y), isRock = ROCK.test(t.type), isBush = !!BUSH[t.type];
        if (d > CUT_RANGE + 2) cut = null;
        else {
          cut.t += dt;
          var fl = 0.7 + 0.3 * Math.sin(time * 40);
          seg(high, pos.x, pos.y, t.x, t.y, 0.22, null, FC[0], FC[1], FC[2], 0.9 * fl, 2);
          quad(high, t.x, t.y, 1.4, 1.4, 0, AM.brillo, FC[0], FC[1], FC[2], 0.9 * fl, 1);
          if (Math.random() < dt * 30) dust.push({ x: t.x, y: t.y, vx: (Math.random() - 0.5) * 4, vy: (Math.random() - 0.5) * 4, t: 0, life: 0.4, s: 0.3 });
          if (isBush && Math.random() < dt * 14 * Q) leafFx(t.x, t.y, t.type, 1);
          if (cut.t >= cut.dur) {
            marks.delete(cut.k);
            var tx = Math.floor(t.x), ty = Math.floor(t.y);
            cutTree(tx, ty);
            var ang = Math.atan2(t.y - pos.y, t.x - pos.x) + (Math.random() - 0.5) * 0.8;
            if (isRock) { clods(t.x, t.y, 2, 8); falls.push({ o: t, ang: 0, t: 0, ph: 'suelo', rock: true }); }
            else if (isBush) { leafFx(t.x, t.y, t.type, 10); falls.push({ o: t, ang: 0, t: 0, ph: 'suelo', rock: true, bush: true }); }
            else falls.push({ o: t, ang: ang, t: 0, ph: 'cae' });
            if (!isRock) { var sk = seedOf(t.type); if (sk) { st.inv[sk] = (st.inv[sk] || 0) + 1; pickup([[sk, 1]], 'nucleo'); } }
            o.audio && o.audio.blip && o.audio.blip('click');
            cut = null;
          }
        }
      }
      // caída y absorción
      for (var i = falls.length - 1; i >= 0; i--) {
        var F = falls[i], ob = F.o, H = ob.s * 0.85, size = ob.s * 1.38;
        F.t += dt;
        var k = 1, a = 1, sc = 1, bx = ob.x, by = ob.y;
        if (F.ph === 'cae') { var f = clamp(F.t / 1.1, 0, 1); k = Math.sin(f * f * Math.PI / 2); if (f >= 1) { F.ph = 'suelo'; F.t = 0; for (var q = 0; q < 8; q++) dust.push({ x: ob.x + Math.cos(F.ang) * H, y: ob.y + Math.sin(F.ang) * H, vx: (Math.random() - 0.5) * 3, vy: (Math.random() - 0.5) * 3, t: 0, life: 0.7, s: 0.9 }); } }
        else if (F.ph === 'suelo') {
          if (Math.hypot(ob.x - pos.x, ob.y - pos.y) < PULL_RANGE && holdN() < HOLD && F.t > 0.3) { F.ph = 'sube'; F.t = 0; }
        } else {
          var u = clamp(F.t / 0.9, 0, 1), uu = u * u;
          bx = ob.x + (pos.x - ob.x) * uu; by = ob.y + (pos.y - ob.y) * uu; sc = 1 - uu * 0.92; a = 1 - uu * 0.3;
          seg(high, pos.x, pos.y, bx + Math.cos(F.ang) * H * 0.5 * sc, by + Math.sin(F.ang) * H * 0.5 * sc, 1.3 * sc + 0.3, null, FC[0], FC[1], FC[2], 0.45, 2);
          if (u >= 1 && F.rock) {
            var yr = F.bush ? { hojas: Math.max(1, Math.round(BUSH[ob.type] * (ob.s || 1))) } : rockYield(ob), rm = HOLD - holdN(), got = [];
            for (var rk in yr) { var nn = Math.min(yr[rk], rm); if (nn <= 0) continue; st.hold[rk] = (st.hold[rk] || 0) + nn; rm -= nn; got.push([rk, nn]); }
            save(); pickup(got, 'dron');
            if (holdN() >= HOLD) toast('La bodega del dron está llena: vuelve a tu zona para descargar.');
            falls.splice(i, 1); continue;
          }
          if (u >= 1) {
            var y = TREES[ob.type] || [1, 0.5], wood = Math.max(1, Math.round(y[0] * ob.s)), leaf = Math.round(y[1] * ob.s);
            var room = HOLD - holdN(); wood = Math.min(wood, room); leaf = Math.min(leaf, Math.max(0, room - wood));
            st.hold.madera += wood; st.hold.hojas += leaf; save();
            pickup([['madera', wood], ['hojas', leaf]], 'dron');
            if (holdN() >= HOLD) toast('La bodega del dron está llena: vuelve a tu zona para descargar.');
            falls.splice(i, 1); continue;
          }
        }
        if (F.bush) { var buv = AM[ob.type + ob.v] || AM[ob.type + '0']; if (buv) quad(high, bx, by, ob.s * 1.3 * sc, ob.s * 1.3 * sc, 0, buv, 0.9, 0.9, 0.9, a, 0); if (F.ph === 'sube' && Math.random() < dt * 10 * Q) leafFx(bx, by, ob.type, 1); continue; }
        if (F.rock) { var ruv = AM[ob.type + ob.v] || AM[ob.type + '0'] || AM.roca0; if (ruv) quad(high, bx, by, ob.s * 1.25 * sc, ob.s * 1.25 * sc, F.t * (F.ph === 'sube' ? 6 : 0), ruv, 0.85, 0.85, 0.85, a, 0); continue; }
        var cxp = bx + Math.cos(F.ang) * H * k * sc, cyp = by + Math.sin(F.ang) * H * k * sc;
        // sombra, tronco y copa (la copa se estira hacia donde cae)
        if (k < 0.95) quad(high, cxp + 0.6 * (1 - k), cyp + 0.7 * (1 - k), size * sc, size * sc, 0, AM.sombra, 0, 0, 0, 0.3 * (1 - k), 0);
        if (k > 0.05) seg(high, bx, by, cxp, cyp, ob.s * 0.9 * sc, AM.tronco, 1, 1, 1, a, 0);
        var uv = AM[ob.type + ob.v];
        if (uv) quad(high, cxp, cyp, size * sc * (1 - 0.25 * k), size * sc, F.ang, uv, 1, 1, 1, a, 0);
      }
    }
    function updProbes(dt, AM) {
      for (var i = probes.length - 1; i >= 0; i--) {
        var p = probes[i]; p.t += dt;
        if (p.t < 1.6) {
          var fl = 0.6 + 0.4 * Math.sin(time * 30);
          seg(high, pos.x, pos.y, p.x, p.y, 0.12, null, 0.55, 0.9, 1, 0.8 * fl, 2);
          for (var r = 0; r < 3; r++) { var ph = ((p.t * 1.4 + r / 3) % 1); quad(low, p.x, p.y, 0.6 + ph * 5, 0.6 + ph * 5, 0, null, 0.55, 0.9, 1, 0.8 * (1 - ph), 5); }
        } else {
          if (!p.res) { p.res = world.underground(p.x, p.y); showProbe(p); }
          // la marca solo queda mientras su tarjeta está abierta; después se apaga en medio segundo
          var live = probeShown() && probeCard.p === p && ((tool === 'sonda' && mode === 'construir') || (mode === 'vista' && probeOn));
          p.fade = live ? 0 : (p.fade || 0) + dt;
          if (p.fade > 0.5) { probes.splice(i, 1); continue; }
          quad(low, p.x, p.y, 1.1, 1.1, 0, null, 0.55, 0.9, 1, 0.7 * (1 - p.fade * 2), 5);
        }
      }
    }
    function level(v) { return v > 0.66 ? 'alto' : v > 0.33 ? 'medio' : v > 0.05 ? 'bajo' : 'nada'; }
    // nombres de las capas: 1 Tierra, 2 Piedra, 3 Roca
    var LAYN = ['Superficie', 'Tierra', 'Piedra', 'Piedra profunda', 'Roca', 'Roca profunda', 'Pizarra oscura', 'Granito', 'Basalto', 'Obsidiana', 'Manto rocoso', 'Roca magmática', 'Capa ígnea'];
    function LN(n) { return LAYN[n] || ('Capa ' + n); }
    function capa(n) { return 'capa de ' + LN(n); }
    function cap1(t) { return t.charAt(0).toUpperCase() + t.slice(1); }
    var probeCard = null;
    // depósitos para taladros alrededor del punto (radio 4): por capa, hierro y carbón; arena en la superficie
    function probeDeposits(p) {
      if (!IND) return []; var out = [], cx = Math.floor(p.x), cy = Math.floor(p.y), c = {}, sand = 0;
      for (var L0 = 1; L0 <= 3; L0++) c[L0] = {};
      for (var y = cy - 4; y <= cy + 4; y++) for (var x = cx - 4; x <= cx + 4; x++) { if ((x - cx) * (x - cx) + (y - cy) * (y - cy) > 17) continue; for (var L = 1; L <= 3; L++) { var r = IND.oreAt(x, y, L); if (r) c[L][r] = (c[L][r] || 0) + 1; } if (IND.sandAt(x, y)) sand++; }
      for (var L2 = 1; L2 <= 3; L2++) { var a = []; for (var k in c[L2]) a.push(NAMES[k].toLowerCase() + ' ' + c[L2][k]); if (a.length) out.push(LN(L2) + ': ' + a.join(', ')); }
      if (!out.length) out.push('Sin menas cerca hasta la piedra profunda.'); out.push('La sonda del dron llega hasta la piedra profunda: más abajo no ve.');
      out.push(sand ? 'Arena en la superficie: ' + sand + ' casillas' : 'Sin arena en la superficie');
      return out;
    }
    function showProbe(p) {
      var u = p.res, a = u.tierra, b = u.tierra + u.piedra;
      probeCard = {
        t: 'SONDA · X ' + Math.floor(p.x) + ' · Y ' + Math.floor(-p.y),
        l: ['Menas por capa en un radio de 4 casillas (cada casilla da de 40 a 80):'].concat(probeDeposits(p)),
        until: time + 25, p: p
      };
      refreshUI(true);
    }

    // ================= Etapa 2: cantera por capas, rampa, agua, mortero, muros y puentes =================
    // industria (industry.js): cintas, taladros, hornos, energía; vive en st.ind
    // ---------- lupa: elegir un material escribiendo su nombre (clasificadores, descargador) ----------
    function fold(t) { return String(t).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
    var pickCb = null;
    function pickRes(title, cur, cb) {
      var P = $('gPick'); if (!P) { var R2 = RES, ix = R2.indexOf(cur); cb(R2[(ix + 1) % R2.length]); return; }
      pickCb = cb; $('gPickT').textContent = title || 'ELEGIR MATERIAL'; var q = $('gPickQ'); q.value = '';
      function list() {
        var f = fold(q.value.trim()), L2 = $('gPickL'); L2.innerHTML = '';
        var ks = RES.filter(function (k) { return !f || fold(NAMES[k] || k).indexOf(f) >= 0 || fold(k).indexOf(f) >= 0; });
        // primero lo que tienes, después el resto; el elegido arriba de todo
        ks.sort(function (a, b) { return (b === cur) - (a === cur) || (have(b) >= 1) - (have(a) >= 1) || fold(NAMES[a] || a).localeCompare(fold(NAMES[b] || b)); });
        if (!ks.length) { var n = document.createElement('div'); n.className = 'pn'; n.textContent = 'Ningún material se llama así.'; L2.appendChild(n); return; }
        ks.forEach(function (k) { var b = document.createElement('button'); if (k === cur) b.className = 'on'; b.innerHTML = '<i class="ic-' + k + '"></i>'; b.appendChild(document.createTextNode(NAMES[k] || k));
          b.addEventListener('click', function (e) { e.preventDefault(); closePick(k); }); L2.appendChild(b); });
      }
      if (!P._wired) { P._wired = true; q.addEventListener('input', function () { if (P._list) P._list(); });
        q.addEventListener('keydown', function (e) { e.stopPropagation(); if (e.key === 'Escape') closePick(null); if (e.key === 'Enter') { var fb = $('gPickL').querySelector('button'); if (fb) fb.click(); } });
        q.addEventListener('keyup', function (e) { e.stopPropagation(); });
        $('gPickX').addEventListener('click', function (e) { e.preventDefault(); closePick(null); });
        P.addEventListener('pointerdown', function (e) { if (e.target === P) closePick(null); }); }
      P._list = list; list(); P.classList.add('on');
      // en el teléfono no abre el teclado solo (tapa la lista); en computador sí, para escribir directo
      if (!(window.matchMedia && matchMedia('(pointer: coarse)').matches)) setTimeout(function () { q.focus(); }, 30);
    }
    function closePick(k) { var P = $('gPick'); if (P) P.classList.remove('on'); var q = $('gPickQ'); if (q) q.blur(); var cb = pickCb; pickCb = null; if (cb && k) { cb(k); refreshUI(true); } }
    var IND = root.ExorIndustry ? root.ExorIndustry.create({
      st: function () { return st; }, mode: function () { return mode; }, sfx: function (k) { if (o.audio && o.audio.gun) o.audio.gun(k, view.zMin > 0 ? Math.log(Math.max(1, view.zoom / view.zMin)) / Math.log(Math.max(1.5, 64 / view.zMin)) : 0); }, /* cuán cerca está la cámara: 0 alejada al máximo, 1 lo más cerca */ quad: quad, seg: seg, low: low, high: high, world: world, FC: FC, get BUILD_RANGE() { return BUILD_RANGE; }, NAMES: NAMES, RES: RES, pick: pickRes,
      sun: function () { return sun; }, farmAccept: function (x, y, k) { return FM ? FM.accept(x, y, k) : false; }, flAccept: function (x, y, k) { return FL && FL.itemAccept ? FL.itemAccept(x, y, k) : false; }, logiAccept: function (x, y, k) { return LG ? LG.accept(x, y, k) : false; }, padAccept: function (x, y, k) { return padAccept(x, y, k); }, airAccept: function (x, y, k) { return AI ? AI.accept(x, y, k) : false; }, lineTiles: lineTiles, quarryMaxLayer: function (q) { return quarryMaxLayer(q); }, depthAt: depthAt, qAt: qAt, inZone: inZoneB, bandTiles: bandTiles, bandCenter: bandCenter, lineN: bridgeN, pos: function () { return pos; }, sun: function () { return sun; }, wet: wet, slopeAt: slopeAt, laneNd: laneNd,
      blockedTile: indBlocked, payable: payable, pay: function (c) { pay(c); }, costTxt: costTxt, refund: refund,
      coreTile: coreTile, invAt: invAt, coreRoomAt: coreRoomAt, coreGot: function () {}, clearTile: function (x, y) { clearTile(x, y); }, toast: toast, save: save, outline: function (r) { outlineRect(r, FCD, 1, 0.12); },
      tool: function () { return tool && tool.slice(0, 2) === 'i:' ? tool.slice(2) : tool; },
      waterBoostId: function (id) { return FL ? FL.boost(id) : 1; },
      extraPw: function () { return (CR ? CR.pwList() : []).concat(FL && FL.pwList ? FL.pwList() : []); }, helperCard: function (b, l, btns) { if (HP) HP.card(b, l, btns); }, helperRefund: function (b) { return HP ? HP.refundOf(b) : null; }, faroWhy: function (x, y) { return faroWhy(x, y); }, zoneChanged: function () { if (st.core) makeZone(); }, FARO_R: 28, FARO_RS: FARO_RS
    }) : null, cat = 'mineria';
    // grúas de cantera (crane.js): todo lo que necesitan de la base
    var CR = root.ExorCrane ? root.ExorCrane.create({ capa: function (n) { return capa(n); }, LN: function (n) { return LN(n); },
      st: function () { return st; }, quad: quad, seg: seg, low: low, high: high, NAMES: NAMES, ITEMC: IND ? IND.ITEMC : {}, get BUILD_RANGE() { return BUILD_RANGE; }, waterBoost: function (b) { return FL ? FL.boost(b.id) : 1; }, greased: function (id) { return FL && FL.greased ? FL.greased(id) : 0; }, oreAt: function (x, y, l) { return IND && IND.oreAt ? IND.oreAt(x, y, l) : null; }, waterBoostId: function (id) { return FL ? FL.boost(id) : 1; }, pickup: function (l, d) { pickup(l, d); },
      pos: function () { return pos; }, sun: function () { return sun; }, lv: function () { return st.lv || 1; }, coreRoom: function (k) { return coreRoom(k); }, Q: function () { return Q; },
      payable: payable, pay: function (c) { pay(c); }, refund: function (c) { refund(c); }, costTxt: costTxt, toast: toast, save: save, markPw: function () { if (IND) IND.markDirty(); },
      pitWhy: function (tx, ty) { return craneTileWhy(tx, ty, true); }, padWhy: function (tx, ty) { return craneTileWhy(tx, ty, false); },
      objsIn: function (x0, y0, w, h2) { return R.objectsNear(x0 + w / 2, y0 + h2 / 2, Math.hypot(w, h2) / 2 + 1, []).filter(function (o2) { var fx = Math.floor(o2.x), fy = Math.floor(o2.y); return fx >= x0 && fy >= y0 && fx < x0 + w && fy < y0 + h2 && (TREES[o2.type] || ROCK.test(o2.type) || BUSH[o2.type]); }).map(function (o2) { return { x: o2.x, y: o2.y, type: o2.type, s: o2.s || 1, tree: !!TREES[o2.type], bush: !!BUSH[o2.type] }; }); },
      objAlive: function (ob) { return R.objectsNear(ob.x, ob.y, 0.2, []).some(function (o2) { return o2.type === ob.type; }); },
      takeObj: function (ob) { cutTree(Math.floor(ob.x), Math.floor(ob.y)); if (ob.tree) { var y = TREES[ob.type] || [1, 0.5], o3 = { madera: Math.max(1, Math.round(y[0] * ob.s)) }, lf = Math.round(y[1] * ob.s); if (lf > 0) o3.hojas = lf; var sk3 = seedOf(ob.type); if (sk3) o3[sk3] = 1; return o3; } if (ob.bush) return { hojas: Math.max(1, Math.round(BUSH[ob.type] * ob.s)), s_arbusto: 1 }; return rockYield(ob); },
      digTile: craneDig, menaLeft: menaLeft, digLeft: function (q) { return digLeft(q); }, waitsLayer: function (q) { return waitsLayer(q); }, allowNext: function (q) { allowNext(q, true); },
      nextLines: function (q) { return nextLayerLines(q).map(function (l) { return l.replace(/la máquina/g, 'la grúa'); }); },
      layerDone: function (q, nm) { var ok = q.ok || 1, key = q.id + ':' + ok; toast(cap1(capa(ok)) + ' lista: la grúa baja sola a la ' + capa(ok + 1) + '.'); if (!notedL[key]) { notedL[key] = 1; try { if (window.ExorLocalNotif) window.ExorLocalNotif('Tu ' + nm.toLowerCase() + ' terminó la ' + capa(ok) + ' y bajó a la ' + capa(ok + 1) + '.', 'GRÚA'); } catch (e) {} } },
      oldPitsWhy: function (r) { for (var i = 0; i < st.q.length; i++) { var o2 = st.q[i]; if (o2.cr) continue; var ov = o2.x0 < r.x0 + r.w && o2.x0 + o2.w > r.x0 && o2.y0 < r.y0 + r.h && o2.y0 + o2.h > r.y0; if (ov && (o2.x0 < r.x0 || o2.y0 < r.y0 || o2.x0 + o2.w > r.x0 + r.w || o2.y0 + o2.h > r.y0 + r.h)) return 'Una cantera vieja queda a medias: la grúa tiene que cubrirla entera.'; } return ''; },
      newPit: function (r, k) { var n = r.w * r.h, q = { id: qid(), cr: k, ok: 1, x0: r.x0, y0: r.y0, w: r.w, h: r.h, dd: new Uint8Array(n), sp: new Uint8Array(n), rs: new Uint8Array(n), heap: 0, mr: [], lc: null };
        // una cantera vieja (de la máquina) que queda adentro pasa a ser parte de la nueva, con lo que ya tenía cavado
        for (var m = st.q.length - 1; m >= 0; m--) { var o2 = st.q[m]; if (o2.cr || o2.x0 < r.x0 || o2.y0 < r.y0 || o2.x0 + o2.w > r.x0 + r.w || o2.y0 + o2.h > r.y0 + r.h) continue;
          for (var j = 0; j < o2.h; j++) for (var i = 0; i < o2.w; i++) { var a = j * o2.w + i, b2 = (o2.y0 + j - r.y0) * r.w + (o2.x0 + i - r.x0); q.dd[b2] = o2.dd[a]; q.sp[b2] = o2.sp[a]; }
          q.ok = Math.max(q.ok, Math.min(o2.ok || 1, 3)); q.heap += o2.heap || 0; st.q.splice(m, 1); if (selQ === o2) selQ = null; }
        st.q.push(q); return q; },
      growPit: function (q, r) { var n = r.w * r.h, dd = new Uint8Array(n), sp = new Uint8Array(n), rs = new Uint8Array(n), ox = q.x0 - r.x0, oy = q.y0 - r.y0; for (var j = 0; j < q.h; j++) for (var i = 0; i < q.w; i++) { var a = j * q.w + i, b2 = (j + oy) * r.w + (i + ox); dd[b2] = q.dd[a]; sp[b2] = q.sp[a]; rs[b2] = q.rs[a]; } q.x0 = r.x0; q.y0 = r.y0; q.w = r.w; q.h = r.h; q.dd = dd; q.sp = sp; q.rs = rs; },
      dust: function (x, y, vx, vy, life, s2, c) { dust.push({ x: x, y: y, vx: vx, vy: vy, t: 0, life: life, s: s2, c: c }); }, clods: function (x, y, nd, n) { clods(x, y, nd, n); }, leaves: function (x, y) { leafFx(x, y, 'roble', 2); },
      beam: function (x, y) { seg(high, pos.x, pos.y, x, y, 0.1, null, FC[0], FC[1], FC[2], 0.8, 2); },
      coreRoom: function (k) { return coreRoom(k); }, canTake: function (tx, ty) { if (coreTile(tx, ty)) return true; var o3 = IND && IND.at(tx, ty); return !!(o3 && o3.p >= 1); },
      removeCrane: function (b) { var qg = st.q.filter(function (q2) { return q2.id === b.q; })[0]; CR.remove(b); if (qg) { if (dugAny(qg)) delete qg.cr; else st.q.splice(st.q.indexOf(qg), 1); } if (sel === 'crane') sel = null; save(); toast('Quitaste la grúa: te devolví lo que costó. El hoyo queda cavado para poner taladros.'); refreshUI(true); },
      sat: function (b) { return b.net ? b.net.sat : 0; }, accept: function (tx, ty, k, d) { return IND ? IND.accept(tx, ty, k, d, null) : false; },
      itemQ: function (lay, AM, k, x, y, sz, rot) { if (IND) IND.itemQ(lay, AM, k, x, y, sz, rot); },
      outlineR: function (r, col) { outlineRect(r, col || FCD, 1, 0.12); }
    }) : null;
    var FM = root.ExorFarm ? root.ExorFarm.create({
      pickup: function (l, d) { pickup(l, d); },
      st: function () { return st; }, quad: quad, seg: seg, low: low, high: high, NAMES: NAMES, get BUILD_RANGE() { return BUILD_RANGE; }, pos: function () { return pos; }, Q: function () { return Q; }, coreRoom: function (k) { return coreRoom(k); },
      payable: payable, pay: function (c) { pay(c); }, refund: function (c) { refund(c); }, costTxt: costTxt, toast: toast, save: save, tool: function () { return tool; },
      tileWhy: function (tx, ty) { if (CR && CR.at(tx, ty)) return 'Choca con una grúa.'; if (qAt(tx, ty)) return 'Choca con una cantera.'; return craneTileWhy(tx, ty, false); },
      clearTile: function (x, y) { clearTile(x, y); }, accept: function (tx, ty, k, d) { return IND ? IND.accept(tx, ty, k, d, null) : false; },
      leaves: function (x, y) { leafFx(x, y, 'roble', 1); }, outline: function (r) { outlineRect(r, FCD, 1, 0.12); },
      dust: function (x, y, vx, vy, life, s2) { dust.push({ x: x, y: y, vx: vx, vy: vy, t: 0, life: life, s: s2 * 0.4, k: 'aserrin' }); }
    }) : null;
    var LOGI = { piso: 1, transito: 1, carga: 1, estac: 1, puerto: 1, almacen: 1, camion: 1, ctEnv: 1, ctRec: 1 };
    var LG = root.ExorLogi ? root.ExorLogi.create({
      mode: function () { return mode; }, seg: seg,
      almHere: function (x, y) { if (!CC || CC.length < 2) return true; var k = ccIdxAt(x, y, CC_MARGIN); return k < 0 ? act === 0 : k === act; },
      airKind: function (x, y) { return AI ? AI.kindAt(x, y) : ''; }, airSame: function (a, b, c, d) { return AI ? AI.sameArea(a, b, c, d) : false; }, airTake: function (x, y, f) { return AI ? AI.take(x, y, f) : null; }, pickRes: function (t, c, cb) { pickRes(t, c, cb); }, airPut: function (x, y, k) { return AI ? AI.put(x, y, k) : false; },
      clearTile: function (x, y) { clearTile(x, y); },
      st: function () { return st; }, quad: quad, seg: seg, low: low, high: high, NAMES: NAMES, ITEMC: IND ? IND.ITEMC : {}, get BUILD_RANGE() { return BUILD_RANGE; }, pos: function () { return pos; }, sun: function () { return sun; }, lv: function () { return st.lv || 1; },
      payable: payable, pay: function (c) { pay(c); }, refund: function (c) { refund(c); }, costTxt: costTxt, toast: toast, save: save,
      itemQ: function (lay, AM, k, x, y, sz, rot) { if (IND) IND.itemQ(lay, AM, k, x, y, sz, rot); }, outline: function (r, c) { outlineRect(r, c || FCD, 1, 0.12); },
      beam: function (x, y) { seg(high, pos.x, pos.y, x, y, 0.1, null, FC[0], FC[1], FC[2], 0.8, 2); },
      indAt: function (x, y) { return !!(IND && IND.occupied(x, y)); }, accept: function (tx, ty, k, d) { return IND ? IND.accept(tx, ty, k, d, null) : false; }, stations: function () { return FL && FL.stations ? FL.stations() : []; }, refuel: function (g, n) { return FL && FL.refuel ? FL.refuel(g, n) : 0; }, biome: function (x, y) { var W0 = root.ExorWorld, bi = world.tileInfo(x + 0.5, y + 0.5).biome; return W0 && W0.BIOMES[bi] ? W0.BIOMES[bi].id : ''; },
      floorWhy: function (tx, ty, under) { return !inZoneB(tx + 0.5, ty + 0.5) ? 'Fuera de tu zona.' : wet(tx, ty) ? 'Hay agua.' : (PO && PO.at(tx, ty)) ? 'Ahí hay algo del puerto.' : (CR && CR.at(tx, ty)) || (FM && FM.at(tx, ty)) ? 'Ahí hay una grúa o una granja.' : qAt(tx, ty) ? 'Ahí hay una cantera.' : nearCoreOrPanel(tx, ty, 0.05) ? 'Ahí está el núcleo.' : nearMachine(tx, ty, 1.3) ? 'Hay una máquina.' : !under && wallSet.has(tx + ',' + ty) ? 'Hay un muro.' : !under && doorAt(tx, ty) ? 'Hay una puerta.' : solidObj(tx, ty); }
    }) : null;
    if (LG) LG.setToolFn(function (t) { setTool(t); });
    var FL = root.ExorFluid ? root.ExorFluid.create({
      markPw: function () { if (IND) IND.markDirty(); },
      st: function () { return st; }, quad: quad, seg: seg, low: low, high: high, get BUILD_RANGE() { return BUILD_RANGE; }, pos: function () { return pos; }, sun: function () { return sun; }, Q: function () { return Q; },
      payable: payable, pay: function (c) { pay(c); }, refund: function (c) { refund(c); }, costTxt: costTxt, toast: toast, save: save, setTool: function (t) { setTool(t); },
      outline: function (r, c) { outlineRect(r, c || FCD, 1, 0.12); }, beam: function (x, y) { seg(high, pos.x, pos.y, x, y, 0.1, null, FC[0], FC[1], FC[2], 0.8, 2); },
      wet: function (x, y) { return waterT(x, y); }, oil: function (x, y) { return oilT(x, y); }, lane: function (x, y) { return !!(LG && LG.lane && LG.lane(x, y)); }, give: function (k, n) { st.inv[k] = (st.inv[k] || 0) + n; pickup && pickup(['+' + n + ' ' + (NAMES[k] || k).toLowerCase()]); refreshUI(true); }, gasSinkAt: function (x, y) { return padGasAt(x, y) || (PO && PO.gasAt ? PO.gasAt(x, y) : null) || (AI ? AI.gasAt(x, y) : null); }, gasWant: function (o) { return o === st.pad ? padGasWant() : PO && PO.isGas && PO.isGas(o) ? PO.gasWant(o) : AI ? AI.gasWant(o) : 0; }, gasPut: function (o, L) { if (PO && PO.isGas && PO.isGas(o)) { PO.gasPut(o, L); return; } if (o === st.pad) { var RK = RKS(); if (RK && o.rk) o.fu = Math.min(RK[o.rk.k].fuel, (o.fu || 0) + L); return; } if (AI) AI.gasPut(o, L); }, intakes: function () { var o = CR && CR.intakes ? CR.intakes() : []; return IND && IND.intakes ? o.concat(IND.intakes()) : o; }, accept: function (tx, ty, k, d) { return IND ? IND.accept(tx, ty, k, d, null) : false; },
      waterWhy: function (x, y) { return !inZoneB(x + 0.5, y + 0.5) ? 'Fuera de tu zona.' : (IND && IND.occupied(x, y)) ? 'Ahí hay una central o una construcción.' : ''; },
      landWhy: function (x, y) { return !inZoneB(x + 0.5, y + 0.5) ? 'Fuera de tu zona.' : (CR && CR.at(x, y)) || (FM && FM.at(x, y)) ? 'Ahí hay una grúa o una granja.' : qAt(x, y) ? 'Ahí hay una cantera.' : nearCoreOrPanel(x, y, 0.05) ? 'Ahí está el núcleo.' : nearMachine(x, y, 1.3) ? 'Hay una máquina.' : wallSet.has(x + ',' + y) ? 'Hay un muro.' : doorAt(x, y) ? 'Hay una puerta.' : (IND && IND.occupied(x, y)) ? 'Ahí hay una cinta o una construcción.' : (LG && LG.at(x, y)) ? 'Ahí hay una pista o un almacén.' : (st.pad && x >= st.pad.x && x < st.pad.x + 2 && y >= st.pad.y && y < st.pad.y + 2) ? 'Ahí está la lanzadera.' : solidObj(x, y); }
    }) : null;
    var PO = root.ExorPort ? root.ExorPort.create({
      mode: function () { return mode; }, clearNear: function (x, y) { if (R.hasData && !R.hasData(x, y)) return false; var obs = R.objectsNear(x + 0.5, y + 0.5, 1.5, []); obs.forEach(function (ob) { if (TREES[ob.type]) return; if (Math.abs(ob.x - x - 0.5) < 1.15 && Math.abs(ob.y - y - 0.5) < 1.15) R.removeObj(Math.floor(ob.x), Math.floor(ob.y)); }); return true; }, /* V0.7.28: flores, juncos y piedras no quedan encima del muelle ni del borde */ coresBlock: function (l, b) { coresBlock(l, b); }, st: function () { return st; }, quad: quad, seg: seg, low: low, high: high, get BUILD_RANGE() { return BUILD_RANGE; }, pos: function () { return pos; }, sun: function () { return sun; },
      payable: payable, pay: function (c) { pay(c); }, refund: function (c) { refund(c); }, costTxt: costTxt, toast: toast, save: save, setTool: function (t) { setTool(t); },
      outline: function (r, c) { outlineRect(r, c || FCD, 1, 0.12); }, beam: function (x, y) { seg(high, pos.x, pos.y, x, y, 0.1, null, FC[0], FC[1], FC[2], 0.8, 2); }, clearTile: function (x, y) { clearTile(x, y); },
      wet: function (x, y) { return waterT(x, y); }, lg: function () { return LG && LG.portApi ? LG.portApi() : null; }, lgFloor: function (x, y) { return LG && LG.floorAt ? LG.floorAt(x, y) : -1; }, lgBusy: function (x, y) { return !!(LG && LG.busy && LG.busy(x, y)); },
      stations: function () { return FL && FL.stations ? FL.stations() : []; }, refuel: function (g, n) { return FL && FL.refuel ? FL.refuel(g, n) : 0; },
      inZone: function (x, y) { return inZoneB(x + 0.5, y + 0.5); }, inMain: function (x, y) { return inMain(x, y); }, rezone: function () { if (st.core) makeZone(); }, hookPos: function () { return { x: hook.x, y: hook.y }; }, wetRaw: function (x, y) { return tiRaw(x + 0.5, y + 0.5).water; },
      otherZone: function (x, y) { return otherZoneAt(x, y); }, pickRes: function (t, c, cb) { pickRes(t, c, cb); }, inv: function () { return st.inv; }, names: function () { return NAMES; },
      waterWhy: function (x, y) { return (IND && IND.occupied(x, y)) ? 'Ahí hay una central o una construcción.' : ''; },
      landWhy: function (x, y, nz) { return !nz && !inZoneB(x + 0.5, y + 0.5) ? 'Fuera de tu zona.' : (CR && CR.at(x, y)) || (FM && FM.at(x, y)) ? 'Ahí hay una grúa o una granja.' : qAt(x, y) ? 'Ahí hay una cantera.' : nearCoreOrPanel(x, y, 0.05) ? 'Ahí está el núcleo.' : nearMachine(x, y, 1.3) ? 'Hay una máquina.' : wallSet.has(x + ',' + y) ? 'Hay un muro.' : doorAt(x, y) ? 'Hay una puerta.' : (IND && IND.occupied(x, y)) ? 'Ahí hay una cinta o una construcción.' : (FL && FL.at(x, y)) ? 'Ahí hay un tubo o una bomba.' : (st.pad && x >= st.pad.x && x < st.pad.x + 2 && y >= st.pad.y && y < st.pad.y + 2) ? 'Ahí está la lanzadera.' : solidObj(x, y); }
    }) : null;
    var AI = root.ExorAir ? root.ExorAir.create({
      mode: function () { return mode; }, seg: seg, st: function () { return st; }, quad: quad, low: low, high: high, get BUILD_RANGE() { return BUILD_RANGE; }, pos: function () { return pos; }, sun: function () { return sun; },
      payable: payable, pay: function (c) { pay(c); }, refund: function (c) { refund(c); }, costTxt: costTxt, toast: toast, save: save, setTool: function (t) { setTool(t); },
      outline: function (r, c) { outlineRect(r, c || FCD, 1, 0.12); }, beam: function (x, y) { seg(high, pos.x, pos.y, x, y, 0.1, null, FC[0], FC[1], FC[2], 0.8, 2); }, clearTile: function (x, y) { clearTile(x, y); },
      wet: function (x, y) { return waterT(x, y); }, inZone: function (x, y) { return inZoneB(x + 0.5, y + 0.5); }, inv: function () { return st.inv; }, names: function () { return NAMES; },
      accept: function (tx, ty, k, d) { return IND ? IND.accept(tx, ty, k, d, null) : false; }, alert: function (t, x, onSee) { airAlert(t, x, onSee); },
      landWhy: function (x, y, nz) { return (PO && PO.at(x, y)) ? 'Ahí hay algo del puerto.' : (LG && LG.at && LG.at(x, y)) ? 'Ahí hay logística.' : !nz && !inZoneB(x + 0.5, y + 0.5) ? 'Fuera de tu zona.' : (CR && CR.at(x, y)) || (FM && FM.at(x, y)) ? 'Ahí hay una grúa o una granja.' : qAt(x, y) ? 'Ahí hay una cantera.' : nearCoreOrPanel(x, y, 0.05) ? 'Ahí está el núcleo.' : nearMachine(x, y, 1.3) ? 'Hay una máquina.' : wallSet.has(x + ',' + y) ? 'Hay un muro.' : doorAt(x, y) ? 'Hay una puerta.' : (IND && IND.occupied(x, y)) ? 'Ahí hay una cinta o una construcción.' : (FL && FL.at(x, y)) ? 'Ahí hay un tubo o una bomba.' : (st.pad && x >= st.pad.x && x < st.pad.x + 2 && y >= st.pad.y && y < st.pad.y + 2) ? 'Ahí está la lanzadera.' : solidObj(x, y); }
    }) : null;
    // drones ayudantes (helpers.js): la estación de drones es de industry.js; aquí sus drones y lo que necesitan de la base
    var HP = root.ExorHelpers ? root.ExorHelpers.create({
      st: function () { return st; }, quad: quad, seg: seg, low: low, high: high, FC: FC, TREES: TREES, BUSH: BUSH, ROCK: ROCK,
      objectsNear: function (x, y, r, out) { return R.objectsNear(x, y, r, out); }, mainBusy: function (k) { return !!(cut && cut.k === k); },
      occupied: function (tx, ty) { return !!(bigAt(tx, ty) || (IND && IND.at(tx, ty)) || qAt(tx, ty)); },
      alive: function (ob) { return R.objectsNear(ob.x, ob.y, 0.2, []).some(function (o2) { return o2.type === ob.type; }); },
      take: function (ob) { var tx = Math.floor(ob.x), ty = Math.floor(ob.y); cutTree(tx, ty); marks.delete(tx + ',' + ty);
        if (ROCK.test(ob.type)) { clods(ob.x, ob.y, 2, 6); return rockYield(ob); }
        if (BUSH[ob.type]) { leafFx(ob.x, ob.y, ob.type, 8); return { hojas: Math.max(1, Math.round(BUSH[ob.type] * (ob.s || 1))) }; }
        var y = TREES[ob.type] || [1, 0.5], o3 = { madera: Math.max(1, Math.round(y[0] * (ob.s || 1))) }, lf = Math.round(y[1] * (ob.s || 1)); if (lf > 0) o3.hojas = lf; var sk = seedOf(ob.type); if (sk) o3[sk] = 1; return o3; },
      inMain: function (x, y) { return inMain(x, y); }, inZone: function (x, y) { return inZone(x, y); }, coreBody: function () { var g = G0(); return { x: g.bx, y: g.by }; }, zonePart: function (x, y) { for (var k = 0; k < zoneParts.length; k++) { var q = partAt(zoneParts[k], x, y); if (q >= 0 && zoneParts[k].mask[q]) return zoneParts[k]; } return null; }, partHas: function (P, x, y, main) { var q = P ? partAt(P, x, y) : -1; return q >= 0 && (main ? P.main : P.mask)[q] > 0; },
      pcs: function () { return PO && PO.pcs ? PO.pcs() : []; }, putPC: function (c, k, n) { return PO ? PO.putPC(c, k, n) : 0; },
      coreRoom: function (k) { return coreRoom(k); }, invAt: invAt, coreRoomAt: coreRoomAt, centrals: function () { ccSync(); return (CC || []).filter(function (r) { return r.core && r.p >= 1; }).map(function (r) { var g = cgeo(r.lv, r.core); return { x: g.bx, y: g.by, nm: r.core.nm }; }); }, inv: function () { return st.inv; }, toStore: function (k) { return !!(LG && LG.put && LG.put(k)); },
      pickup: function (parts) { pickup(parts, 'nucleo'); }, save: save, toast: toast, payable: payable, pay: function (c) { pay(c); }, costTxt: costTxt,
      holdN: function () { return holdN(); }, pos: function () { return pos; }, itemQ: IND ? IND.itemQ : null,
      takeHold: function (n) { var o = {}; Object.keys(st.hold).sort(function (a, b) { return (st.hold[b] || 0) - (st.hold[a] || 0); }).forEach(function (k) { var m = Math.min(Math.floor(st.hold[k] || 0), n); if (m <= 0) return; st.hold[k] -= m; o[k] = m; n -= m; }); save(); return o; }
    }) : null;
    var AIT = { torreA: 1, hangar: 1, helipad: 1, heliEst: 1, heliPk: 1, heliDp: 1 };
    var POT = { gasMuelle: 1, muelle: 1, borde: 1, pluma: 1, astillero: 1, nucleoP: 1, pilarT: 1, pisoT: 1 };
    var FLT = { tubo: 1, tuboE: 1, bombaAg: 1, bombaPe: 1, refPe: 1, refCa: 1, refGr: 1, estGas: 1 };
    function bigAt(x, y) { return satAt(x, y) || (CR && CR.at(x, y)) || (FM && FM.at(x, y)) || (LG && LG.at(x, y)) || (FL && FL.at(x, y)) || (PO && PO.at(x, y)) || (AI && AI.at(x, y)) || null; }
    // ¿se puede poner aquí una casilla de la grúa? (pit: adentro de la cantera, donde se aceptan árboles y rocas; si no, rieles o tolva)
    function craneTileWhy(tx, ty, pit) {
      if (FM && FM.at(tx, ty)) return 'Choca con una granja.';
      if (!inZoneB(tx + 0.5, ty + 0.5)) return 'Una parte queda fuera de tu zona.';
      if (wet(tx, ty)) return 'Hay agua en el lugar.';
      var oq = qAt(tx, ty); if (oq && (!pit || oq.cr)) return 'Choca con una cantera.';
      if (wallSet.has(tx + ',' + ty)) return 'Choca con un muro.';
      if (nearCoreOrPanel(tx, ty, pit ? 0.6 : 0.3)) return 'Choca con el núcleo o el panel.';
      if (IND && IND.occupied(tx, ty)) return 'Hay una construcción encima.';
      if (bridgeSet.has(tx + ',' + ty)) return 'Hay un puente.';
      if (doorAt(tx, ty)) return 'Hay una puerta.';
      if (camSet.has(tx + ',' + ty)) return 'Hay un camino: bórralo primero.';
      var ob = R.objectsNear(tx + 0.5, ty + 0.5, 0.8, near);
      for (var i = 0; i < ob.length; i++) { var o2 = ob[i]; if (Math.floor(o2.x) !== tx || Math.floor(o2.y) !== ty) continue; var ok = TREES[o2.type] || ROCK.test(o2.type) || BUSH[o2.type];
        if (!ok && BLOCK.test(o2.type)) return 'Hay algo que la grúa no puede sacar (cactus, hielo o cristal).';
        if (!pit && ok) return 'Hay ' + (TREES[o2.type] ? 'un árbol' : BUSH[o2.type] ? 'un arbusto' : 'una roca') + ': quítalo con el dron'; }
      return '';
    }
    function coreTile(tx, ty) { if (!st.core) return false; var g = G0(); if (Math.abs(tx + 0.5 - g.bx) < g.S / 2 && Math.abs(ty + 0.5 - g.by) < g.S / 2) return true; if (CC) for (var ck = 0; ck < CC.length; ck++) { var rk = CC[ck]; if (ck === act || !rk.core || !(rk.p >= 1)) continue; var gk = cgeo(rk.lv, rk.core); if (Math.abs(tx + 0.5 - gk.bx) < gk.S / 2 && Math.abs(ty + 0.5 - gk.by) < gk.S / 2) return true; } var sb = satAt(tx, ty); return !!(sb && sb.p >= 1); } // los núcleos extra cuentan como núcleo (comparten inventario)
    function indBlocked(tx, ty) {
      if (satAt(tx, ty)) return 'Ahí hay un núcleo extra.';
      if (CR && CR.at(tx, ty)) return 'Ahí está una grúa.';
      if (FM && FM.at(tx, ty)) return 'Ahí hay una granja.';
      if (FL && FL.at(tx, ty)) return 'Ahí hay un tubo o una bomba de agua.';
      var qcr = qAt(tx, ty); if (qcr && qcr.cr) return 'Ahí cava una grúa: quítala primero para poner cosas en el hoyo.';
      if (wallSet.has(tx + ',' + ty)) return 'Ahí hay un muro.';
      if (nearCoreOrPanel(tx, ty, 0.05)) return 'Choca con el núcleo o su panel.';
      if (bridgeSet.has(tx + ',' + ty)) return 'Ahí hay un puente.';
      if (doorAt(tx, ty)) return 'Ahí hay una puerta.';
      if (padTile(tx, ty)) return 'Ahí está la plataforma de lanzamiento.';
      var q = qAt(tx, ty); if (q) { var i = tx - q.x0, j = ty - q.y0; if (q.lc && laneNd(q, i, j)) return 'Ahí va el camino de la máquina.'; if (q.dd[j * q.w + i] < maxD(q, i, j)) return 'Esa parte de la cantera todavía se está cavando.'; }
      for (var n = 0; n < st.bld.length; n++) if (Math.hypot(st.bld[n].x - tx - 0.5, st.bld[n].y - ty - 0.5) < 1.5) return 'Choca con una máquina.';
      return solidObj(tx, ty) || '';
    }
    var bridgeSet = new Set(), wallSet = new Map(), pump = null, qa = null, qp = null, brA = null, brP = null, selQ = null, growQ = null;
    // lo que hay en los almacenes también cuenta para construir: se gasta primero lo del núcleo
    function apc() { var w = payAt || pos; return PO && PO.activePC && st && st.core ? PO.activePC(w.x, w.y) : null; }
    function have(k) { var c = apc(); if (c) return c.it[k] || 0; return (st.inv[k] || 0) + (LG ? LG.stock(k) : 0); }
    function payable(c, n) { for (var k in c) if (have(k) < c[k] * (n || 1)) return false; return true; }
    function pay(c, n, sign) { var pc = apc(); if (pc) { for (var k0 in c) pc.it[k0] = Math.max(0, (pc.it[k0] || 0) - c[k0] * (n || 1) * (sign || 1)); return; } for (var k in c) { var d = -c[k] * (n || 1) * (sign || 1); st.inv[k] = (st.inv[k] || 0) + d; if (st.inv[k] < 0 && LG) { var rest = LG.take(k, -st.inv[k]); st.inv[k] = -rest; } } }
    function costTxt(c, n) { var a = []; for (var k in c) a.push(c[k] * (n || 1) + ' ' + NAMES[k].toLowerCase()); return a.join(' + '); }
    function qAt(tx, ty) {
      for (var i = 0; i < st.q.length; i++) { var q = st.q[i]; if (tx >= q.x0 && ty >= q.y0 && tx < q.x0 + q.w && ty < q.y0 + q.h) return q; }
      return null;
    }
    function depthAt(tx, ty) { var q = qAt(tx, ty); return q ? q.dd[(ty - q.y0) * q.w + (tx - q.x0)] : 0; }
    // escalones como en las canteras de Egipto: el borde queda alto y cada anillo hacia adentro baja una capa más
    // cada escalón tiene 2 casillas de ancho: lo que ocupa la máquina minera
    function clearTile(tx, ty) { R.removeObj(tx, ty); } // siempre, aunque esa parte del mundo no esté cargada todavía (si no, al volver a entrar reaparecían arbustos y flores sobre el cemento)
    function lineTiles(x0, y0, x1, y1) {
      var out = [], L = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)), seen = new Set();
      for (var k = 0; k <= L * 2; k++) { var t = L ? k / (L * 2) : 0, x = Math.round(x0 + (x1 - x0) * t), y = Math.round(y0 + (y1 - y0) * t), key = x + ',' + y; if (!seen.has(key)) { seen.add(key); out.push([x, y]); } }
      return out;
    }
    // puente en cualquier dirección: el tablero va de centro a centro; pisa todas las casillas que toca (sin saltos en diagonal)
    function bridgeN(x0, y0, x1, y1) { return Math.ceil(Math.hypot(x1 - x0, y1 - y0) - 1e-6) + 1; }
    // franja de ancho wd entre dos casillas, en cualquier ángulo (sin huecos): ancho 2 va de la línea de centros hacia un lado, ancho 3 a los dos
    function bandOff(wd) { return wd === 3 ? [-1, 0, 1] : wd === 2 ? [0, 1] : [0]; }
    function bandTiles(x0, y0, x1, y1, wd) {
      var dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy), nx = L ? -dy / L : 0, ny = L ? dx / L : 1, out = [], seen = new Set();
      if (!L) { nx = 0; ny = 1; }
      bandOff(wd || 1).forEach(function (o) {
        var ax = x0 + 0.5 + nx * o, ay = y0 + 0.5 + ny * o, n = Math.max(1, Math.ceil(L * 8)), px = Math.floor(ax), py = Math.floor(ay);
        function add(x, y) { var k = x + ',' + y; if (!seen.has(k)) { seen.add(k); out.push([x, y]); } }
        add(px, py);
        for (var k = 1; k <= n; k++) { var t = k / n, x = Math.floor(ax + dx * t + (dx > 0 ? -1e-6 : 1e-6)), y = Math.floor(ay + dy * t + (dy > 0 ? -1e-6 : 1e-6)); if (x !== px && y !== py) { add(x, py); add(px, y); } add(x, y); px = x; py = y; }
      });
      return out;
    }
    function bandCenter(b, wd) { var dx = b.x1 - b.x0, dy = b.y1 - b.y0, L = Math.hypot(dx, dy) || 1, o = wd === 2 ? 0.5 : 0; return { x0: b.x0 + 0.5 - dy / L * o, y0: b.y0 + 0.5 + dx / L * o, x1: b.x1 + 0.5 - dy / L * o, y1: b.y1 + 0.5 + dx / L * o }; }
    var brW = 2, brM = 'cobre';
    function brTiles(b) { return bandTiles(b.x0, b.y0, b.x1, b.y1, b.w || 2); }
    function brCost(n, wd, m) { var c = BR_MAT[m || 'cemento'].c, o2 = {}; for (var k in c) o2[k] = c[k] * n * (wd || 2); return o2; }
    function bridgeTiles(x0, y0, x1, y1) {
      var out = [], seen = new Set(), ax = x0 + 0.5, ay = y0 + 0.5, dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy), n = Math.max(1, Math.ceil(L * 8)), px = x0, py = y0;
      function add(x, y) { var k = x + ',' + y; if (!seen.has(k)) { seen.add(k); out.push([x, y]); } }
      add(x0, y0);
      for (var k = 1; k <= n; k++) {
        var t = k / n, x = Math.floor(ax + dx * t + (dx > 0 ? -1e-6 : 1e-6)), y = Math.floor(ay + dy * t + (dy > 0 ? -1e-6 : 1e-6));
        if (x !== px && y !== py) { // pasó por una esquina: las dos casillas del lado, así el puente no tiene huecos
          var mx = ax + dx * (t - 0.5 / n), my = ay + dy * (t - 0.5 / n), cx = px + 0.5, cy = py + 0.5; add(x, py); add(px, y);
        }
        add(x, y); px = x; py = y;
      }
      return out;
    }
    function rebuildBridges() {
      bridgeSet = new Set(); st.br.forEach(function (b) { if (b.p >= 1) brTiles(b).forEach(function (t) { bridgeSet.add(t[0] + ',' + t[1]); }); });
      rebuildWalls();
    }
    // ---- camino de 2 de ancho (grava): la máquina lleva lo cavado al núcleo solo por un camino que una la cantera con el núcleo ----
    var camA = null, camP = null, camSet = new Set(), camOKc = {}, CAM_MAX = 600, CAM_RECT = 120, COST_CAM = { piedra: 1 };
    // el camino se pone como la cantera: una esquina y después la otra
    function camRect(a, b) { var out = []; for (var y = Math.min(a[1], b[1]); y <= Math.max(a[1], b[1]); y++) for (var x = Math.min(a[0], b[0]); x <= Math.max(a[0], b[0]); x++) out.push([x, y]); return out; }
    function rebuildCam() { camSet = new Set(); (st.cam || []).forEach(function (t) { camSet.add(t[0] + ',' + t[1]); }); camOKc = {}; }
    function coreArea(tx, ty) { if (!st.core) return false; var g = G0(); return Math.abs(tx + 0.5 - g.bx) < g.S / 2 + 2.6 && Math.abs(ty + 0.5 - g.by) < g.S / 2 + 2.6; }
    // por dónde puede andar minando: el camino, junto al núcleo y el patio de 3 casillas alrededor de la cantera (donde maniobra)
    function camAllowed(tx, ty) { if (camSet.has(tx + ',' + ty) || coreArea(tx, ty)) return true; for (var i = 0; i < st.q.length; i++) { var q = st.q[i]; if (tx >= q.x0 - 4 && ty >= q.y0 - 4 && tx <= q.x0 + q.w + 3 && ty <= q.y0 + q.h + 3) return true; } return false; }
    function camWhy(tx, ty) {
      if (!inZoneB(tx + 0.5, ty + 0.5)) return 'Una parte queda fuera de tu zona.';
      if (wet(tx, ty)) return 'Hay agua: haz un puente primero.';
      if (wallSet.has(tx + ',' + ty)) return 'Hay un muro.';
      if (IND && IND.occupied(tx, ty)) return 'Hay una construcción encima.';
      if (nearCoreOrPanel(tx, ty, 0.1)) return '';
      if (solidObj(tx, ty, false)) return 'Hay un árbol o una roca: córtalo con TALAR primero.';
      return '';
    }
    function checkCam(a, b) {
      var rw = Math.abs(b[0] - a[0]) + 1, rh = Math.abs(b[1] - a[1]) + 1;
      if (Math.min(rw, rh) < 2) return { why: 'El camino necesita al menos 2 de ancho (la máquina mide 2).', n: 0, T: [] };
      if (rw * rh > CAM_RECT) return { why: 'Muy grande: hasta ' + CAM_RECT + ' casillas por vez (después pon otro tramo pegado).', n: 0, T: [] };
      var T = camRect(a, b).filter(function (t) { return !camSet.has(t[0] + ',' + t[1]) && !nearCoreOrPanel(t[0], t[1], 0.1) && !qAt(t[0], t[1]); });
      if (!T.length) return { why: 'Ya hay camino ahí.', n: 0, T: T };
      for (var i = 0; i < T.length; i++) { var w = camWhy(T[i][0], T[i][1]); if (w) return { why: w, n: T.length, T: T }; }
      if ((st.cam || []).length + T.length > CAM_MAX) return { why: 'Llegaste al máximo de camino (' + CAM_MAX + ' casillas).', n: T.length, T: T };
      if (!payable(COST_CAM, T.length)) return { why: 'Faltan materiales: ' + costTxt(COST_CAM, T.length) + '.', n: T.length, T: T };
      return { why: '', n: T.length, T: T };
    }
    function confirmCam() {
      if (!camA || !camP) return; var c = checkCam(camA, camP); if (c.why) { toast(c.why); return; }
      pay(COST_CAM, c.n); st.cam = st.cam || []; c.T.forEach(function (t) { st.cam.push([t[0], t[1]]); clearTile(t[0], t[1]); camFx.push({ x: t[0] + 0.5, y: t[1] + 0.5, t: 0 }); });
      rebuildCam(); save(); toast('Camino listo (' + costTxt(COST_CAM, c.n) + '). Para seguirlo, pon otro tramo pegado.'); camA = camP = null; refreshUI(true);
    }
    var camFx = [], gTint = new Map();
    // color del suelo de una casilla (para que el borde del camino se mezcle con lo de al lado)
    function groundTint(tx, ty) {
      var k = tx + ',' + ty, v = gTint.get(k); if (v) return v;
      var W0 = root.ExorWorld, bi = world.tileInfo(tx + 0.5, ty + 0.5).biome, id = W0 && W0.BIOMES[bi] ? W0.BIOMES[bi].id : '';
      // nieve blanca; pasto más oscuro (como se ve el suelo con su sombra); arena, tierra y roca casi como en el mapa
      var hx = W0 && W0.BIOMES[bi] ? W0.BIOMES[bi].map : '#6da246', c0 = rgb(hx), GR = { velmora: 0.62, verdalis: 0.58, sylvaren: 0.62, mirelos: 0.62, thalumbra: 0.62, ocreth: 0.8, lumivar: 0.8 }, f = GR[id] || 0.9;
      if (id === 'nivaria' || id === 'cryhalis') v = [0.9, 0.93, 0.98]; else v = [c0[0] * f, c0[1] * f, c0[2] * f];
      if (gTint.size > 4000) gTint.clear(); gTint.set(k, v); return v;
    }
    // ¿hay un camino válido de la cantera al núcleo? (o la cantera está pegada al núcleo)
    function camOK(q) {
      if (!st.core) return { ok: false, why: 'Primero suelta el núcleo.' };
      var key = q.x0 + ',' + q.y0 + ',' + q.w + ',' + q.h; if (camOKc[key]) return camOKc[key];
      // una ampliación usa el camino de su cantera (la máquina pasa por la orilla de afuera de las dos)
      if (q.par) { var pq = st.q.filter(function (q2) { return q2.id === q.par; })[0]; if (pq && pq !== q) return (camOKc[key] = camOK(pq)); }
      var seen = new Set(), Qa = [], ok = false;
      for (var j = -2; j <= q.h + 1 && !ok; j++) for (var i = -2; i <= q.w + 1; i++) {
        if (i >= 0 && j >= 0 && i < q.w && j < q.h) continue; var tx = q.x0 + i, ty = q.y0 + j;
        if (j >= -1 && j <= q.h && i >= -1 && i <= q.w && coreArea(tx, ty)) { ok = true; break; }
        var k = tx + ',' + ty; if (camSet.has(k) && !seen.has(k)) { seen.add(k); Qa.push([tx, ty]); }
      }
      for (var h = 0; h < Qa.length && !ok; h++) { var c = Qa[h]; if (coreArea(c[0], c[1])) { ok = true; break; }
        for (var e = 0; e < 4; e++) { var nx = c[0] + DIRS[e][0], ny = c[1] + DIRS[e][1], nk = nx + ',' + ny; if (seen.has(nk)) continue; if (camSet.has(nk) || coreArea(nx, ny)) { seen.add(nk); Qa.push([nx, ny]); } } }
      return (camOKc[key] = ok ? { ok: true, why: '' } : { ok: false, why: 'Falta un camino de 2 de ancho desde el borde de la cantera hasta el núcleo (OBRAS → CAMINO): sin él la máquina no puede llevar lo cavado.' });
    }
    function drawCam(AM, vx0, vx1, vy0, vy1) {
      (st.cam || []).forEach(function (t) {
        var tx = t[0], ty = t[1]; if (tx < vx0 - 1 || tx > vx1 + 1 || ty < vy0 - 1 || ty > vy1 + 1) return;
        var sh = 0.95 + hsh(tx, ty, 77) * 0.08; quad(low, tx + 0.5, ty + 0.5, 1.01, 1.01, 0, AM.camino, sh, sh, sh * 0.98, 1, 0);
      });
      // los bordes van después de toda la grava, así ninguna casilla tapa el borde de su vecina
      (st.cam || []).forEach(function (t) {
        var tx = t[0], ty = t[1]; if (tx < vx0 - 1 || tx > vx1 + 1 || ty < vy0 - 1 || ty > vy1 + 1) return;
        for (var e = 0; e < 4; e++) { var nx = tx + DIRS[e][0], ny = ty + DIRS[e][1]; if (camSet.has(nx + ',' + ny)) continue;
          var D = DIRS[e], pxe = -D[1], pye = D[0], ang = Math.atan2(D[1], D[0]) - Math.PI / 2, gc = groundTint(nx, ny);
          // la grava se oscurece en la orilla, como hundida en el suelo
          quad(low, tx + 0.5 + D[0] * 0.33, ty + 0.5 + D[1] * 0.33, 1.0, 0.34, ang, AM.caminoS, 1, 1, 1, 0.9, 0);
          // el suelo de al lado se mete en pedazos disparejos, distintos en cada casilla
          for (var k = 0; k < 4; k++) { var u = (hsh(tx, ty, e * 7 + k) - 0.5) * 0.95, out = 0.44 + hsh(tx, ty, e * 7 + k + 31) * 0.14, sz = 0.3 + hsh(tx, ty, e * 7 + k + 57) * 0.26;
            quad(low, tx + 0.5 + D[0] * out + pxe * u, ty + 0.5 + D[1] * out + pye * u, sz, sz * 0.85, hsh(tx, ty, e * 7 + k + 83) * 6.28, AM.caminoL, gc[0], gc[1], gc[2], 1, 0); }
          // piedritas que se escaparon al suelo
          if (hsh(tx, ty, e * 3 + 91) < 0.45) quad(low, tx + 0.5 + D[0] * 0.74 + pxe * (hsh(tx, ty, e + 97) - 0.5) * 0.6, ty + 0.5 + D[1] * 0.74 + pye * (hsh(tx, ty, e + 97) - 0.5) * 0.6, 0.42, 0.42, hsh(tx, ty, e + 101) * 6.28, AM.caminoP, 1, 1, 1, 1, 0);
        }
        // esquinas de afuera redondeadas: el suelo tapa la punta
        for (var cq = 0; cq < 4; cq++) { var sx2 = cq & 1 ? 1 : -1, sy2 = cq & 2 ? 1 : -1;
          if (camSet.has((tx + sx2) + ',' + ty) || camSet.has(tx + ',' + (ty + sy2))) continue;
          var gk = groundTint(tx + sx2, ty + sy2); quad(low, tx + 0.5 + sx2 * 0.26, ty + 0.5 + sy2 * 0.26, 0.5, 0.5, Math.atan2(sy2, sx2) - Math.PI / 4 + Math.PI, AM.caminoC, gk[0], gk[1], gk[2], 1, 0); }
      });
      for (var i = camFx.length - 1; i >= 0; i--) { var f = camFx[i]; f.t += 0.016; if (f.t > 0.8) { camFx.splice(i, 1); continue; } quad(high, f.x, f.y, 1.1, 1.1, 0, null, FC[0], FC[1], FC[2], 0.5 * (1 - f.t / 0.8), 5); }
      if (mode === 'construir' && tool === 'camino' && camA) {
        // entre toques: solo la primera esquina marcada; con las dos, el rectángulo (verde si se puede, rojo si no)
        if (!camP) { quad(low, camA[0] + 0.5, camA[1] + 0.5, 1, 1, 0, null, 0.35, 0.75, 1, 0.45 + 0.2 * Math.sin(time * 5), 5); }
        var e2 = camP || camA, cc = camP ? checkCam(camA, e2) : { why: '' }, col = cc.why ? [1, 0.32, 0.3] : [0.35, 0.75, 1];
        if (camP) camRect(camA, e2).forEach(function (t) { quad(low, t[0] + 0.5, t[1] + 0.5, 1, 1, 0, null, col[0], col[1], col[2], 0.35, 5); });
      }
    }
    function wet(tx, ty) { var ti = world.tileInfo(tx + 0.5, ty + 0.5); return (ti.water || ti.oil) && !bridgeSet.has(tx + ',' + ty); }
    function waterT(tx, ty) { return world.tileInfo(tx + 0.5, ty + 0.5).water && !bridgeSet.has(tx + ',' + ty); }
    function oilT(tx, ty) { return !!world.tileInfo(tx + 0.5, ty + 0.5).oil; }
    function solidObj(tx, ty, rocksOk) { var ob = R.objectsNear(tx + 0.5, ty + 0.5, 0.8, near); for (var i = 0; i < ob.length; i++) if (BLOCK.test(ob[i].type) && !(rocksOk && ROCK.test(ob[i].type)) && Math.floor(ob[i].x) === tx && Math.floor(ob[i].y) === ty) return TREES[ob[i].type] ? 'Hay un árbol: tálalo primero.' : 'Hay una roca en el lugar.'; return ''; }
    function nearCoreOrPanel(tx, ty, m) {
      if (!st.core) return false; var x = tx + 0.5, y = ty + 0.5, L = CC ? CC : [{ core: st.core, lv: st.lv }];
      for (var k = 0; k < L.length; k++) { var r = L[k]; if (!r.core) continue; var g = k === act ? G0() : cgeo(r.p >= 1 ? r.lv : 1, r.core); if ((Math.abs(x - g.bx) < g.S / 2 + m && Math.abs(y - g.by) < g.S / 2 + m) || (Math.abs(x - g.px) < g.S / 2 + m && Math.abs(y - g.py) < g.S / 2 + m)) return true; }
      return false;
    }
    function nearMachine(tx, ty, m) { for (var i = 0; i < st.bld.length; i++) if (Math.hypot(st.bld[i].x - tx - 0.5, st.bld[i].y - ty - 0.5) < m) return true; return false; }
    function checkQuarry(r, self, ext) {
      if (!ext && (r.w < QMIN || r.h < QMIN)) return 'Muy chica: al menos ' + QMIN + ' x ' + QMIN + ' (la bajada de 2 de ancho y lugar para cavar).';
      if (r.w > QMAX || r.h > QMAX) return 'Muy grande: hasta ' + QMAX + ' x ' + QMAX + '.';
      if (!self && !ext && st.q.filter(function (q2) { return !q2.par; }).length >= QN) return 'Ya tienes ' + QN + ' canteras.';
      if (self && r.w === self.w && r.h === self.h) return 'Toca afuera de la cantera, hasta dónde quieres agrandarla.';
      for (var j = 0; j < r.h; j++) for (var i = 0; i < r.w; i++) {
        var tx = r.x0 + i, ty = r.y0 + j, hq = qAt(tx, ty);
        if (self && hq === self) continue; // lo que ya es cantera no se revisa
        if (!inZoneB(tx + 0.5, ty + 0.5)) return 'Una parte queda fuera de tu zona.';
        if (wet(tx, ty)) return 'Hay agua en el lugar.';
        if (hq) return 'Choca con otra cantera.';
        if (bigAt(tx, ty)) return 'Choca con una grúa o una granja.';
        if (wallSet.has(tx + ',' + ty)) return 'Choca con un muro.';
        if (nearCoreOrPanel(tx, ty, 0.6)) return 'Choca con el núcleo o el panel.';
        if (!self && nearCoreOrPanel(tx, ty, 3.6)) return 'Deja 3 casillas libres entre la cantera y el núcleo o el panel: la máquina necesita pasar y girar ahí.';
        if (nearMachine(tx, ty, 1.4)) return 'Hay una máquina encima.';
        var so = solidObj(tx, ty, true); if (so) return so;
      }
      return '';
    }
    function rectOf(a, b) { var x0 = Math.min(a[0], b[0]), y0 = Math.min(a[1], b[1]); return { x0: x0, y0: y0, w: Math.abs(a[0] - b[0]) + 1, h: Math.abs(a[1] - b[1]) + 1 }; }
    function confirmQuarry() {
      if (!qp) return; var why = checkQuarry(qp); if (why) { toast(why); return; }
      var nn = qp.w * qp.h; st.q.push({ id: qid(), ok: 1, x0: qp.x0, y0: qp.y0, w: qp.w, h: qp.h, dd: new Uint8Array(nn), sp: new Uint8Array(nn), rs: new Uint8Array(nn), heap: 0, mr: [], lc: chooseLane(qp) });
      qp = null; qa = null; save(); toast('Cantera marcada. Pon una máquina a MINAR en el modo COMANDO.'); refreshUI(true);
    }
    // agrandar una cantera ya hecha: lo cavado queda igual en su lugar; los escalones se reacomodan al nuevo tamaño
    // ampliar una cantera ya cavada: el pedazo nuevo es una cantera propia (con su bajada en el lado de afuera);
    // cuando llega a la misma profundidad, las dos se unen y la bajada que sobra se desarma
    function extRect(q, r) {
      var L = r.x0 < q.x0, R = r.x0 + r.w > q.x0 + q.w, T = r.y0 < q.y0, B = r.y0 + r.h > q.y0 + q.h, n = (L ? 1 : 0) + (R ? 1 : 0) + (T ? 1 : 0) + (B ? 1 : 0);
      if (n !== 1) return { why: 'Agranda hacia un solo lado a la vez (toca justo al lado de un borde de la cantera).' };
      var c = L ? { x0: r.x0, y0: q.y0, w: q.x0 - r.x0, h: q.h, side: 'L' } : R ? { x0: q.x0 + q.w, y0: q.y0, w: r.x0 + r.w - q.x0 - q.w, h: q.h, side: 'R' } : T ? { x0: q.x0, y0: r.y0, w: q.w, h: q.y0 - r.y0, side: 'T' } : { x0: q.x0, y0: q.y0 + q.h, w: q.w, h: r.y0 + r.h - q.y0 - q.h, side: 'B' };
      var d = c.side === 'L' || c.side === 'R' ? c.w : c.h; if (d < 4) return { why: 'Agranda al menos 4 casillas: el pedazo nuevo necesita su propia bajada y lugar para que la máquina gire.' };
      return c;
    }
    // profundidad pareja de una cantera (sin contar su escalera de bajadas)
    function fullDepth(q) { var m = 9; for (var k = 0; k < q.dd.length; k++) { if (onLane(q, k % q.w, (k / q.w) | 0)) continue; if (q.dd[k] < m) m = q.dd[k]; } return m === 9 ? 0 : m; }
    // la ampliación llegó a la profundidad de la cantera: se unen en una sola, con una sola bajada
    function mergeExt(p, c) {
      var x0 = Math.min(p.x0, c.x0), y0 = Math.min(p.y0, c.y0), W = Math.max(p.x0 + p.w, c.x0 + c.w) - x0, H = Math.max(p.y0 + p.h, c.y0 + c.h) - y0, n = W * H;
      var U = { id: p.id, ok: Math.max(p.ok || 1, c.ok || 1), x0: x0, y0: y0, w: W, h: H, dd: new Uint8Array(n), sp: new Uint8Array(n), rs: new Uint8Array(n), heap: (p.heap || 0) + (c.heap || 0), mr: [] };
      [p, c].forEach(function (q) { for (var j = 0; j < q.h; j++) for (var i = 0; i < q.w; i++) { var a = j * q.w + i, b2 = (q.y0 + j - y0) * W + (q.x0 + i - x0); U.dd[b2] = q.dd[a]; U.sp[b2] = q.sp[a]; U.rs[b2] = q.rs[a]; } q.mr.forEach(function (m) { U.mr.push({ i: m.i + q.x0 - x0, j: m.j + q.y0 - y0, p: m.p }); }); });
      // la bajada que se queda: la que en la cantera unida sigue en una esquina (primero la de la cantera vieja, que llega más hondo)
      function laneOf(q) { if (!q.lc) return null; var bl = rampBlock(q, 1); if (!bl) return null; var key = bl.all.map(function (t) { return (q.x0 + t.i) + ',' + (q.y0 + t.j); }).sort().join('|');
        for (var k = 0; k < 8; k++) { var lc = [k >> 1, k & 1], b3 = rampBlock(U, 1, lc); if (b3 && b3.dir === bl.dir && b3.all.map(function (t) { return (U.x0 + t.i) + ',' + (U.y0 + t.j); }).sort().join('|') === key) return lc; } return null; }
      U.lc = laneOf(p) || laneOf(c) || chooseLane(U);
      var i0 = st.q.indexOf(p), i1 = st.q.indexOf(c); st.q[i0] = U; st.q.splice(i1, 1);
      st.bld.forEach(function (b) { if (b.lq === c.id || b.lq === p.id) { b.lq = U.id; b.mq = U; b.job = null; b.path = null; b.bad = null; } });
      if (selQ === p || selQ === c) selQ = U;
      cleanupOld(U); save(); refreshUI(true);
      toast('La ampliación llegó a la misma profundidad: las canteras se unieron en una de ' + W + ' x ' + H + ' y la bajada que sobra se desarma (te devuelve el cemento).');
    }
    var mergeT = 0;
    function checkMerges() {
      if (time - mergeT < 1) return; mergeT = time;
      for (var i = 0; i < st.q.length; i++) { var c = st.q[i]; if (!c.par) continue; var p = st.q.filter(function (q2) { return q2.id === c.par; })[0]; if (!p) { delete c.par; continue; }
        var fp = fullDepth(p), fc = fullDepth(c); if (fc >= 1 && fc >= fp) { mergeExt(p, c); return; } }
    }
    function dugAny(q) { for (var k = 0; k < q.dd.length; k++) if (q.dd[k]) return true; return false; }
    function extLane(c) {
      // la bajada va a lo largo del borde compartido, en el lado de afuera (así queda en una esquina de la cantera unida)
      var f = function (lc) { var S = lcSign(c, lc[0]); if (c.side === 'L' || c.side === 'R') return lc[1] === 1 && (c.side === 'R' ? S.sx < 0 : S.sx > 0); return lc[1] === 0 && (c.side === 'B' ? S.sy < 0 : S.sy > 0); };
      var lc = chooseLane(c, null, f); return f(lc) && rampBlock(c, 1, lc) ? lc : chooseLane(c);
    }
    function growQuarry() {
      var q = growQ; if (!q || !qp) return; var why = checkQuarry(qp, q); if (why) { toast(why); return; }
      if (dugAny(q)) {
        var c = extRect(q, qp); if (c.why) { toast(c.why); return; }
        var w2 = checkQuarry({ x0: c.x0, y0: c.y0, w: c.w, h: c.h }, null, true); if (w2) { toast(w2); return; }
        var nn2 = c.w * c.h, ch = { id: qid(), par: q.id, ok: q.ok || 1, x0: c.x0, y0: c.y0, w: c.w, h: c.h, dd: new Uint8Array(nn2), sp: new Uint8Array(nn2), rs: new Uint8Array(nn2), heap: 0, mr: [] };
        ch.side = c.side; ch.lc = extLane(ch); delete ch.side; st.q.push(ch);
        st.bld.forEach(function (b) { if (b.lq === q.id) { b.lq = ch.id; b.mq = ch; b.job = null; b.path = null; } });
        growQ = null; qp = null; qa = null; selQ = ch; save(); refreshUI(true);
        toast('Ampliación de ' + c.w + ' x ' + c.h + ': se cava como una cantera nueva con su propia bajada. Cuando llegue a la misma profundidad se une con la otra y la bajada que sobra se desarma.');
        return;
      }
      var W = qp.w, H = qp.h, nn = W * H, dd = new Uint8Array(nn), sp = new Uint8Array(nn), rs = new Uint8Array(nn), ox = q.x0 - qp.x0, oy = q.y0 - qp.y0;
      for (var j = 0; j < q.h; j++) for (var i = 0; i < q.w; i++) { var a = j * q.w + i, b2 = (j + oy) * W + (i + ox); dd[b2] = q.dd[a]; sp[b2] = q.sp[a]; rs[b2] = q.rs[a]; }
      q.mr.forEach(function (m) { m.i += ox; m.j += oy; });
      var nl = growLane(q, qp), moved = laneTiles(q, 1).map(function (t) { return (q.x0 + t.i) + ',' + (q.y0 + t.j); }).join() !== laneTiles(qp, 1, nl).map(function (t) { return (qp.x0 + t.i) + ',' + (qp.y0 + t.j); }).join();
      q.x0 = qp.x0; q.y0 = qp.y0; q.w = W; q.h = H; q.dd = dd; q.sp = sp; q.rs = rs; q.lc = nl;
      if (moved) toast('El camino de bajada se mueve a una esquina nueva: la máquina lo arma ahí y desarma el viejo al final (te devuelve el cemento).');
      for (j = 0; j < H; j++) for (i = 0; i < W; i++) if (!dd[j * W + i] && !sp[j * W + i]) clearTile(q.x0 + i, q.y0 + j);
      st.bld.forEach(function (b) { if (b.mq === q) { b.job = null; b.path = null; } });
      growQ = null; qp = null; qa = null; selQ = q; save(); toast('Cantera agrandada a ' + W + ' x ' + H + '. Las máquinas siguen cavando con el nuevo tamaño.'); refreshUI(true);
    }
    function quarryInfo(q) {
      var mx = quarryMaxLayer(q), deep = 0, all = q.dd.length, n = 0; for (var i = 0; i < all; i++) if (q.dd[i] > deep) deep = q.dd[i];
      for (i = 0; i < all; i++) if (q.dd[i] >= deep) n++;
      return deep ? 'Cavada hasta la ' + capa(deep) + ' (' + n + ' de ' + all + ' casillas) · llega hasta la ' + capa(mx) : 'Sin cavar todavía · llega hasta la ' + capa(mx);
    }
    function dugDeeper(q, lim) { for (var i = 0; i < q.dd.length; i++) if (q.dd[i] > lim) return true; return false; }
    function dugAny(q) { for (var i = 0; i < q.dd.length; i++) if (q.dd[i]) return true; return false; }
    // rampa de mortero: en cualquier casilla cavada que tenga una vecina una capa más arriba (o sobre una bajada de tierra)
    function placeRamp(tx, ty) {
      var q = qAt(tx, ty); if (!q) { toast('La rampa va dentro de una cantera, al pie de un talud.'); return; }
      var i = tx - q.x0, j = ty - q.y0, k = j * q.w + i, d = q.dd[k];
      for (var m = 0; m < q.mr.length; m++) if (q.mr[m].i === i && q.mr[m].j === j) { if (q.mr[m].p < 1) { q.mr.splice(m, 1); pay(COST2.rampa, 1, -1); toast('Rampa cancelada.'); save(); } return; }
      if (!d) { toast('Primero hay que cavar ahí: la rampa baja de una berma a la de abajo.'); return; }
      if (q.rs[k] === 3) { toast('Ahí ya hay una rampa de cemento.'); return; }
      var up = false; for (var e = 0; e < 4; e++) if (depthAt(tx + DIRS[e][0], ty + DIRS[e][1]) === d - 1) up = true;
      if (!up) { toast('Ponla al pie de un talud (una casilla más arriba al lado).'); return; }
      if (!payable(COST2.rampa)) { toast('La rampa cuesta ' + costTxt(COST2.rampa) + '. Haz cemento en el núcleo.'); return; }
      pay(COST2.rampa); q.mr.push({ i: i, j: j, p: 0 }); save();
      toast('Rampa planeada: el dron la arma con su proyector.'); refreshUI(true);
    }
    function rebuildWalls() {
      wallSet = new Map(); st.walls.forEach(function (w) { wallSet.set(w.x + ',' + w.y, w); });
      (st.wr || []).forEach(function (w) { bridgeTiles(w.x0, w.y0, w.x1, w.y1).forEach(function (t) { var k = t[0] + ',' + t[1]; if (!wallSet.has(k)) wallSet.set(k, w); }); });
    }
    // ---- muros: casillas sueltas (st.walls) y tramos de cualquier ángulo (st.wr), que se dibujan como una sola pieza ----
    var selW = null, wDrag = null, WALL_RUN = 16, WLV = ['', 'CEMENTO', 'DE COBRE', 'DE HIERRO', 'DE METAL'];
    function isRun(w) { return w && w.x0 !== undefined; }
    function wallUnits(w) { return isRun(w) ? bridgeN(w.x0, w.y0, w.x1, w.y1) : 1; }
    function wallEnds(w) { return isRun(w) ? [[w.x0, w.y0], [w.x1, w.y1]] : [[w.x, w.y]]; }
    function upCost(w) { var c = w.lv === 1 ? COST2.muroLv2 : w.lv === 2 ? COST2.muroLv3 : w.lv === 3 ? COST2.muroLv4 : null; if (!c) return null; var n = wallUnits(w), o2 = {}; for (var k in c) o2[k] = c[k] * n; return o2; }
    function upgradeWall(w) {
      var c = upCost(w); if (!c) return; if (w.p < 1) { toast('Primero deja que el dron lo termine.'); return; }
      if (!payable(c)) { toast('Reforzarlo cuesta ' + costTxt(c) + '.'); return; }
      pay(c); w.lv++; save(); toast(w.lv === 2 ? 'Muro reforzado con cobre.' : w.lv === 3 ? 'Muro reforzado con hierro.' : 'Muro reforzado con placas de metal: está al máximo.'); refreshUI(true);
    }
    function removeWall(w) {
      if (isRun(w)) { var i = st.wr.indexOf(w); if (i < 0) return; st.wr.splice(i, 1); } else { var j = st.walls.indexOf(w); if (j < 0) return; st.walls.splice(j, 1); }
      var n = wallUnits(w); refund(COST2.muro, w.p < 1 ? n : n); if (w.lv >= 2) refund(COST2.muroLv2, n); if (w.lv >= 3) refund(COST2.muroLv3, n); if (w.lv >= 4) refund(COST2.muroLv4, n);
      rebuildWalls(); if (selW === w) selW = null; save();
    }
    function checkRun(a, b) {
      var L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.5) return { why: 'Arrastra más lejos.', n: 0 };
      if (L > WALL_RUN) return { why: 'Muy largo: hasta ' + WALL_RUN + ' casillas por tramo.', n: 0 };
      var tl = bridgeTiles(a[0], a[1], b[0], b[1]), n = bridgeN(a[0], a[1], b[0], b[1]) - 1;
      for (var i = 0; i < tl.length; i++) {
        var x = tl[i][0], y = tl[i][1]; if (x === a[0] && y === a[1]) continue; var ex = wallSet.get(x + ',' + y);
        if (ex) { if (x === b[0] && y === b[1]) continue; return { why: 'Choca con otro muro.', n: n }; }
        var why = !inZoneB(x + 0.5, y + 0.5) ? 'Se sale de tu zona.' : wet(x, y) ? 'Pasa por el agua (usa un puente).' : bigAt(x, y) ? 'Choca con una grúa o una granja.' : qAt(x, y) ? 'Pasa por una cantera.' : nearCoreOrPanel(x, y, 0.2) ? 'Choca con el núcleo o el panel.' : doorAt(x, y) ? 'Choca con una puerta.' : (IND && IND.occupied(x, y)) ? 'Choca con una construcción.' : nearMachine(x, y, 1.2) ? 'Hay una máquina.' : solidObj(x, y);
        if (why) return { why: why, n: n };
      }
      if (st.wr.length >= 60) return { why: 'Llegaste al máximo de tramos de muro.', n: n };
      if (!payable(COST2.muro, n)) return { why: 'Faltan materiales: ' + costTxt(COST2.muro, n) + '.', n: n };
      return { why: '', n: n };
    }
    // el punto que se arrastra: un extremo del muro elegido
    function wantsDrag(pt) {
      if (mode !== 'construir' || !selW || (tool && tool !== 'muro')) return false;
      var e = wallEnds(selW), best = null, bd = 0.9;
      e.forEach(function (t) { var d = Math.hypot(t[0] + 0.5 - pt.x, t[1] + 0.5 - pt.y); if (d < bd) { bd = d; best = t; } });
      if (!best) return false; wDrag = { a: best, b: best.slice(), c: null }; return true;
    }
    function dragWall(pt, done) {
      if (!wDrag) return;
      var b = [Math.floor(pt.x), Math.floor(pt.y)], a = wDrag.a, dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy);
      if (L > WALL_RUN) { b = [a[0] + Math.round(dx * WALL_RUN / L), a[1] + Math.round(dy * WALL_RUN / L)]; }
      wDrag.b = b; wDrag.c = checkRun(a, b);
      // si se sale de la zona, el tramo se corta en el borde (queda verde hasta ahí)
      if (wDrag.c.why === 'Se sale de tu zona.') { var dx2 = b[0] - a[0], dy2 = b[1] - a[1], L2 = Math.hypot(dx2, dy2); for (var st2 = Math.floor(L2) - 1; st2 >= 1; st2--) { var bb2 = [a[0] + Math.round(dx2 * st2 / L2), a[1] + Math.round(dy2 * st2 / L2)], c2 = checkRun(a, bb2); if (!c2.why || c2.why !== 'Se sale de tu zona.') { wDrag.b = bb2; wDrag.c = c2; break; } } }
      b = wDrag.b;
      if (done === 'up') {
        var c = wDrag.c; if (c && !c.why && c.n > 0) { pay(COST2.muro, c.n); var nw = { x0: a[0], y0: a[1], x1: b[0], y1: b[1], p: 0, lv: 1, dmg: 0 }; st.wr.push(nw); bridgeTiles(a[0], a[1], b[0], b[1]).forEach(function (t) { clearTile(t[0], t[1]); }); rebuildWalls(); selW = nw; save(); toast('Tramo de muro planeado (' + costTxt(COST2.muro, c.n) + '): el dron lo arma.'); }
        else if (c && c.why && c.n > 0) toast(c.why);
        wDrag = null;
      } else if (done) wDrag = null;
      refreshUI(true);
    }
    function tapWall(tx, ty) {
      var k = tx + ',' + ty, w = wallSet.get(k);
      if (w) { selW = selW === w ? null : w; return; }
      // queda en el plano (fantasma) hasta tocar ✓; tocar uno del plano lo quita
      var pi = wPlan.indexOf(k); if (pi >= 0) { wPlan.splice(pi, 1); return; }
      if (st.walls.length + wPlan.length >= WALLS) { toast('Llegaste al máximo de muros.'); return; }
      var why = wallWhy(tx, ty);
      if (why) { toast(why); return; }
      selW = null; wPlan.push(k);
    }
    var wPlan = [];
    function wallWhy(tx, ty) { return !inZoneB(tx + 0.5, ty + 0.5) ? 'Fuera de tu zona.' : wet(tx, ty) ? 'Hay agua.' : bigAt(tx, ty) ? 'Ahí hay una grúa o una granja.' : qAt(tx, ty) ? 'Ahí hay una cantera.' : nearCoreOrPanel(tx, ty, 0.2) ? 'Choca con el núcleo o el panel.' : nearMachine(tx, ty, 1.3) ? 'Hay una máquina.' : (IND && IND.occupied(tx, ty)) ? 'Hay una construcción.' : solidObj(tx, ty); }
    function confirmWalls() {
      var c = {}; for (var kk in COST2.muro) c[kk] = COST2.muro[kk] * wPlan.length;
      if (!payable(c)) { toast('Los muros del plano cuestan ' + costTxt(c) + '. Haz cemento en el núcleo.'); return; }
      var n = 0; wPlan.forEach(function (k) { var m = /^(-?\d+),(-?\d+)$/.exec(k); if (!m) return; var tx = +m[1], ty = +m[2]; if (wallSet.has(k) || wallWhy(tx, ty) || !payable(COST2.muro)) return; pay(COST2.muro); var w = { x: tx, y: ty, p: 0, lv: 1, dmg: 0 }; st.walls.push(w); wallSet.set(k, w); clearTile(tx, ty); n++; });
      wPlan = []; save(); toast(n ? 'Plano confirmado: el dron arma ' + (n === 1 ? 'el muro' : 'los ' + n + ' muros') + '.' : 'No se pudo poner ningún muro.'); refreshUI(true);
    }
    // puertas de cemento: 2x2, 3x2 o 4x2 (para que entren y salgan máquinas grandes); se abren solas cuando una máquina tuya se acerca
    var doorN = 2, doorV = false;
    function doorAt(tx, ty) { var D = st.doors || []; for (var i = 0; i < D.length; i++) { var d = D[i]; if (tx >= d.x && ty >= d.y && tx < d.x + d.w && ty < d.y + d.h) return d; } return null; }
    function doorCost(n) { var c = { mortero: COST2.puertaTile.mortero * n * 2, piezas: COST2.puertaMec.piezas }; return c; }
    function placeDoor(tx, ty) {
      if (!st.doors) st.doors = [];
      if (st.doors.length >= 30) { toast('Llegaste al máximo de puertas.'); return; }
      var w = doorV ? 2 : doorN, h = doorV ? doorN : 2, c = doorCost(doorN);
      for (var j = 0; j < h; j++) for (var i = 0; i < w; i++) {
        var x = tx + i, y = ty + j, why = !inZoneB(x + 0.5, y + 0.5) ? 'Fuera de tu zona.' : wet(x, y) ? 'Hay agua.' : bigAt(x, y) ? 'Ahí hay una grúa o una granja.' : qAt(x, y) ? 'Ahí hay una cantera.' : nearCoreOrPanel(x, y, 0.2) ? 'Choca con el núcleo o el panel.' : wallSet.has(x + ',' + y) ? 'Ahí hay un muro.' : doorAt(x, y) ? 'Ahí ya hay una puerta.' : (IND && IND.occupied(x, y)) ? 'Ahí hay una construcción.' : nearMachine(x, y, 1.3) ? 'Hay una máquina.' : solidObj(x, y);
        if (why) { toast(why); return; }
      }
      if (!payable(c)) { toast('Esta puerta cuesta ' + costTxt(c) + '.'); return; }
      doorPend = { x: tx, y: ty, w: w, h: h, c: c };
    }
    var doorPend = null;
    function confirmDoor() {
      var d = doorPend; if (!d) return; doorPend = null; if (!payable(d.c)) { toast('Esta puerta cuesta ' + costTxt(d.c) + '.'); return; }
      for (var j = 0; j < d.h; j++) for (var i = 0; i < d.w; i++) { var x = d.x + i, y = d.y + j; if (wallSet.has(x + ',' + y) || doorAt(x, y) || (IND && IND.occupied(x, y)) || bigAt(x, y)) { toast('Ahí ya hay algo.'); return; } }
      pay(d.c); st.doors.push({ x: d.x, y: d.y, w: d.w, h: d.h, p: 0 }); for (j = 0; j < d.h; j++) for (i = 0; i < d.w; i++) clearTile(d.x + i, d.y + j); save();
      toast('Puerta de ' + d.w + ' x ' + d.h + ' planeada: el dron la arma con su proyector. Ponle muros a los lados.'); refreshUI(true);
    }
    function checkBridge(a, b) {
      var L = bridgeN(a[0], a[1], b[0], b[1]), wd = brW;
      if (L < 3) return { why: 'Muy corto.', n: L };
      var mx = BR_MAT[brM].max; if (L > mx + 1) return { why: 'Muy largo para vigas de ' + BR_MAT[brM].n.toLowerCase() + ': hasta ' + mx + ' casillas' + (brM !== 'metal' ? ' (con mejor material llega más lejos).' : '.'), n: L };
      var off = bandOff(wd), dx = b[0] - a[0], dy = b[1] - a[1], LL = Math.hypot(dx, dy) || 1, nx = -dy / LL, ny = dx / LL, w = 0;
      for (var i = 0; i < off.length; i++) { var o = off[i]; if (world.tileInfo(a[0] + 0.5 + nx * o, a[1] + 0.5 + ny * o).water || world.tileInfo(b[0] + 0.5 + nx * o, b[1] + 0.5 + ny * o).water) return { why: 'Las dos puntas deben quedar en tierra firme (todo su ancho).', n: L }; }
      if (!inZoneB(a[0] + 0.5, a[1] + 0.5)) return { why: 'Debe empezar dentro de tu zona.', n: L };
      bandTiles(a[0], a[1], b[0], b[1], wd).forEach(function (t) { if (world.tileInfo(t[0] + 0.5, t[1] + 0.5).water) w++; });
      if (!w) return { why: 'No cruza agua.', n: L };
      var c = brCost(L, wd, brM); if (!payable(c)) return { why: 'Faltan materiales: ' + costTxt(c) + '.', n: L };
      return { why: '', n: L };
    }
    function confirmBridge() {
      if (!brA || !brP) return; var c = checkBridge(brA, brP); if (c.why) { toast(c.why); return; }
      pay(brCost(c.n, brW, brM)); st.br.push({ x0: brA[0], y0: brA[1], x1: brP[0], y1: brP[1], p: 0, w: brW, m: brM }); brTiles(st.br[st.br.length - 1]).forEach(function (t) { clearTile(t[0], t[1]); }); brA = brP = null; save();
      toast('Puente planeado: el dron lo arma con su proyector. Al terminarlo, tu zona cruza el río.'); refreshUI(true);
    }
    // marcar (o desmarcar) lo más cercano que el dron puede talar o picar
    function markObj(x, y, r, quiet) {
      var list = R.objectsNear(x, y, r, near), pick = null, pd = 9;
      for (var i = 0; i < list.length; i++) { var t = list[i]; if (!TREES[t.type] && !ROCK.test(t.type) && !BUSH[t.type]) continue; var d = Math.hypot(t.x - x, t.y - y); if (d < pd && d < r) { pd = d; pick = t; } }
      if (!pick) return false;
      var k = Math.floor(pick.x) + ',' + Math.floor(pick.y);
      if (marks.has(k)) { if (!cut || cut.k !== k) marks.delete(k); } else { marks.set(k, pick); if (quiet && Math.hypot(pick.x - pos.x, pick.y - pos.y) > CUT_RANGE) toast('Marcado. Acerca el dron (a ' + CUT_RANGE + ' casillas) para que lo saque.'); }
      return true;
    }
    function probeAt(x, y) {
      if (Math.hypot(x - pos.x, y - pos.y) > PROBE_RANGE) { toast('Muy lejos: acerca el dron (alcance ' + PROBE_RANGE + ' casillas).'); return; }
      if (probes.length && probes[probes.length - 1].t < 1.6) return;
      probes.push({ x: x, y: y, t: 0, res: null });
      o.audio && o.audio.blip && o.audio.blip('hover');
    }
    var probeOn = false;
    // arena del suelo: el dron la junta tocándola (o con el cuadro verde)
    var sandQ = [];
    function sandTile(tx, ty) { return !!(IND && IND.sandAt && IND.sandAt(tx, ty)) && !wet(tx, ty) && !qAt(tx, ty) && !bigAt(tx, ty) && !(IND && IND.occupied(tx, ty)) && !wallSet.has(tx + ',' + ty) && !nearCoreOrPanel(tx, ty, 0.1); }
    function tapSand(x, y, max) {
      if (Math.hypot(x - pos.x, y - pos.y) > PUMP_R) { toast('Acerca el dron a la arena (alcance ' + PUMP_R + ' casillas).'); return false; }
      if (holdN() >= HOLD) { toast('La bodega del dron está llena: descarga en tu zona.'); return false; }
      pump = { x: Math.floor(x) + 0.5, y: Math.floor(y) + 0.5, t: 0, n: 0, k: 'arena', max: max || 0 }; return true;
    }
    function sandCount(a, b) { var rb = rectBox(a, b), n = 0; for (var y = rb.y0; y <= rb.y1; y++) for (var x = rb.x0; x <= rb.x1; x++) if (sandTile(x, y)) n++; return Math.min(40, n); }
    function tapWater(x, y) {
      if (!world.tileInfo(x, y).water) { toast('Toca el agua (un río, un lago o el mar).'); return; }
      if (Math.hypot(x - pos.x, y - pos.y) > PUMP_R) { toast('Acerca el dron al agua (alcance ' + PUMP_R + ' casillas).'); return; }
      if (holdN() >= HOLD) { toast('La bodega del dron está llena: descarga en tu zona.'); return; }
      pump = { x: x, y: y, t: 0, n: 0 };
    }
    function makePaja() { if (st.inv.hojas < 3) { toast('Necesitas 3 hojas para 1 de paja.'); return; } var n = Math.floor(st.inv.hojas / 3); st.inv.hojas -= n * 3; st.inv.paja += n; save(); pickup([['paja', n]], 'nucleo'); }
    // cemento: 2 de base + 1 paja + 1 agua → 2. La base sale de cualquier piedra o de la arena (primero lo que más tengas); la tierra queda al final
    var MORT_BASE = ['piedra', 'oscura', 'pizarra', 'granito', 'basalto', 'arena', 'tierra'];
    function mortBase() { var n = 0; MORT_BASE.forEach(function (k) { n += Math.floor(st.inv[k] || 0); }); return n; }
    function makeMortero() {
      var n = Math.min(Math.floor(mortBase() / 2), Math.floor(st.inv.paja || 0), Math.floor(st.inv.agua || 0));
      if (n < 1) { toast('Cemento: 2 de piedra (cualquiera), arena o tierra + 1 paja + 1 agua → 2.'); return; }
      for (var i = 0; i < n * 2; i++) { var best = null; MORT_BASE.forEach(function (k) { if ((st.inv[k] || 0) >= 1 && (!best || (k !== 'tierra' && (best === 'tierra' || st.inv[k] > st.inv[best])))) best = k; }); st.inv[best] -= 1; }
      st.inv.paja -= n; st.inv.agua -= n; st.inv.mortero += n * 2; save(); pickup([['mortero', n * 2]], 'nucleo');
    }
    function updPump(dt) {
      if (!pump) return;
      var pk = pump.k || 'agua', sd = pk === 'arena', nm = sd ? 'arena' : 'agua';
      if (Math.hypot(pump.x - pos.x, pump.y - pos.y) > PUMP_R + 1 || holdN() >= HOLD || (pump.max && pump.n >= pump.max)) { if (pump.n && !pump.max && holdN() >= HOLD) toast('La bodega del dron está llena: vuelve a tu zona para descargar.'); if (pump.max && pump.n >= pump.max) sandQ = sandQ.filter(function (t) { return !(t.x === Math.floor(pump.x) && t.y === Math.floor(pump.y)); }); pump = null; return; }
      pump.t += dt; if (pump.t >= (sd ? 0.5 : 0.35)) { pump.t = 0; pump.n++; st.hold[pk] = (st.hold[pk] || 0) + 1; pickup([[pk, 1]], 'dron'); save(); }
      var fl = 0.7 + 0.3 * Math.sin(time * 25);
      if (sd) { seg(high, pos.x, pos.y, pump.x, pump.y, 0.3, null, 0.95, 0.8, 0.5, 0.7 * fl, 2); quad(low, pump.x, pump.y, 1.1 + Math.sin(time * 6) * 0.15, 1.1 + Math.sin(time * 6) * 0.15, 0, null, 0.95, 0.82, 0.55, 0.7, 5);
        if (Math.random() < dt * 30 * Q) { var t0 = Math.random(); dust.push({ x: pump.x + (pos.x - pump.x) * t0 + (Math.random() - 0.5) * 0.3, y: pump.y + (pos.y - pump.y) * t0 + (Math.random() - 0.5) * 0.3, vx: (pos.x - pump.x) * 0.8, vy: (pos.y - pump.y) * 0.8, t: 0, life: 0.5, s: 0.12, k: 'arena' }); } return; }
      seg(high, pos.x, pos.y, pump.x, pump.y, 0.3, null, 0.35, 0.65, 1, 0.75 * fl, 2);
      quad(low, pump.x, pump.y, 1.2 + Math.sin(time * 6) * 0.2, 1.2 + Math.sin(time * 6) * 0.2, 0, null, 0.5, 0.8, 1, 0.8, 5);
    }
    // el proyector del dron arma rampas, muros y puentes (el más cercano primero)
    function updJobs(dt) {
      var best = null, bd = BUILD_RANGE, kind = '';
      st.q.forEach(function (q) { q.mr.forEach(function (m) { if (m.p < 1) { var d = Math.hypot(q.x0 + m.i + 0.5 - pos.x, q.y0 + m.j + 0.5 - pos.y); if (d < bd) { bd = d; best = m; best.q = q; kind = 'rampa'; } } }); });
      st.walls.forEach(function (w) { if (w.p < 1) { var d = Math.hypot(w.x + 0.5 - pos.x, w.y + 0.5 - pos.y); if (d < bd) { bd = d; best = w; kind = 'muro'; } } });
      (st.wr || []).forEach(function (w) { if (w.p < 1) { var d = Math.min(Math.hypot(w.x0 + 0.5 - pos.x, w.y0 + 0.5 - pos.y), Math.hypot(w.x1 + 0.5 - pos.x, w.y1 + 0.5 - pos.y)); if (d < bd) { bd = d; best = w; kind = 'tramo'; } } });
      st.br.forEach(function (b) { if (b.p < 1) { var d = Math.hypot(b.x0 + 0.5 - pos.x, b.y0 + 0.5 - pos.y); if (d < bd) { bd = d; best = b; kind = 'puente'; } } });
      (st.doors || []).forEach(function (d) { if (d.p < 1) { var dd = Math.hypot(d.x + d.w / 2 - pos.x, d.y + d.h / 2 - pos.y); if (dd < bd) { bd = dd; best = d; kind = 'puerta'; } } });
      if (st.pad && st.pad.p < 1) { var dp = Math.hypot(st.pad.x + 2.5 - pos.x, st.pad.y + 2.5 - pos.y); if (dp < bd) { bd = dp; best = st.pad; kind = 'lanzadera'; } }
      (st.sc || []).forEach(function (b) { if (b.p < 1) { var ds = Math.hypot(b.x + 1.5 - pos.x, b.y + 1.5 - pos.y); if (ds < bd) { bd = ds; best = b; kind = 'satelite'; } } });
      (CC || []).forEach(function (r) { if (r.p < 1 && r.core) { var dcc = Math.hypot(r.core.x + 1.5 - pos.x, r.core.y - pos.y); if (dcc < bd) { bd = dcc; best = r; kind = 'central'; } } });
      if (!best) return;
      var T = kind === 'central' ? 20 : kind === 'satelite' ? 8 : kind === 'lanzadera' ? 14 : kind === 'rampa' ? 4 : kind === 'muro' ? 1.5 : kind === 'tramo' ? 1 + wallUnits(best) * 0.6 : kind === 'puerta' ? 2 + best.w * best.h * 0.4 : Math.max(3, bridgeN(best.x0, best.y0, best.x1, best.y1) * 0.8);
      best.p = Math.min(1, best.p + dt * (globalThis.__exBM || 1) / T);
      var tx, ty;
      if (kind === 'puente') { var f = best.p; tx = best.x0 + 0.5 + (best.x1 - best.x0) * f; ty = best.y0 + 0.5 + (best.y1 - best.y0) * f; } else if (kind === 'rampa') { tx = best.q.x0 + best.i + 0.5; ty = best.q.y0 + best.j + 0.5; } else if (kind === 'tramo') { tx = best.x0 + 0.5 + (best.x1 - best.x0) * best.p; ty = best.y0 + 0.5 + (best.y1 - best.y0) * best.p; } else if (kind === 'puerta') { tx = best.x + best.w / 2; ty = best.y + best.h / 2; } else if (kind === 'lanzadera') { tx = best.x + 1; ty = best.y + 1; } else if (kind === 'satelite') { tx = best.x + 1.5; ty = best.y + 1.5; } else if (kind === 'central') { tx = best.core.x + 1.5; ty = best.core.y; } else { tx = best.x + 0.5; ty = best.y + 0.5; }
      seg(high, pos.x, pos.y, tx, ty, 0.12, null, FC[0], FC[1], FC[2], 0.85, 2);
      quad(high, tx, ty, 0.7, 0.7, 0, R.amap().brillo, FC[0], FC[1], FC[2], 0.9, 1);
      if (best.p >= 1) {
        if (kind === 'puente') { rebuildBridges(); if (st.core) makeZone(); toast('Puente listo: tu zona ahora cruza el río.'); }
        else if (kind === 'satelite') { if (IND) IND.markDirty(); toast('Núcleo extra listo: pon descargadores o cintas pegados a él.'); }
        else if (kind === 'central') { var gq = cgeo(1, best.core); R.objectsNear(gq.x0 + gq.w / 2, gq.by, gq.w / 2 + 1.5, near).forEach(function (ob) { if (BLOCK.test(ob.type) || TREES[ob.type] || BUSH[ob.type]) cutTree(Math.floor(ob.x), Math.floor(ob.y)); }); makeZone(); if (IND) IND.markDirty(); toast('Núcleo central listo: tiene su propia zona e inventario. Lo que construyas en su zona se paga con lo que guarda.'); }
        else if (kind === 'lanzadera') { HQ() && HQ().setPad(true); toast('Plataforma de lanzamiento lista: tócala para armar un cohete.'); }
        else if (kind === 'rampa') { var rq = best.q; rq.rs[best.j * rq.w + best.i] = 3; rq.mr.splice(rq.mr.indexOf(best), 1); delete best.q; toast('Rampa de cemento lista: las máquinas suben y bajan más rápido.'); }
        save(); refreshUI(true);
      }
    }
    function hsh(x, y, k) { var v = Math.sin(x * 12.9898 + y * 78.233 + k * 37.719) * 43758.5453; return v - Math.floor(v); }
    // lugares para los montones de tierra: alrededor de la cantera, por fuera, donde haya tierra firme
    var heapCache = new Map();
    function heapSpots(q) {
      var key = q.x0 + ',' + q.y0 + ',' + q.w + ',' + q.h, c = heapCache.get(key); if (c) return c;
      var out = [], per = 2 * (q.w + q.h), n = Math.max(4, Math.round(per / 1.35));
      for (var t = 0; t < n; t++) {
        var u = (t + 0.5) / n * per, x, y, nx, ny;
        if (u < q.w) { x = q.x0 + u; y = q.y0; nx = 0; ny = -1; } else if (u < q.w + q.h) { x = q.x0 + q.w; y = q.y0 + (u - q.w); nx = 1; ny = 0; }
        else if (u < 2 * q.w + q.h) { x = q.x0 + q.w - (u - q.w - q.h); y = q.y0 + q.h; nx = 0; ny = 1; } else { x = q.x0; y = q.y0 + q.h - (u - 2 * q.w - q.h); nx = -1; ny = 0; }
        var dd = 0.9 + hsh(x, y, 60) * 0.7; x += nx * dd; y += ny * dd;
        var tx = Math.floor(x), ty = Math.floor(y);
        if (world.tileInfo(x, y).water || nearCoreOrPanel(tx, ty, 0.6) || wallSet.has(tx + ',' + ty) || qAt(tx, ty)) continue;
        out.push({ x: x, y: y, s: 0.9 + hsh(x, y, 61) * 0.7, a: hsh(x, y, 62) * 6.28, stone: hsh(x, y, 63) < 0.4, o: hsh(x, y, 64) });
      }
      out.sort(function (a, b) { return a.o - b.o; });
      heapCache.set(key, out); return out;
    }
    // dibujar canteras (escalones), rampas, muros y puentes
    // borde de la cantera en modo CONSTRUIR: una línea del color de la facción, más oscura
    var FCD = [FC[0] * 0.42, FC[1] * 0.55, FC[2] * 0.42];
    function outlineRect(r, c, a, w) {
      var m = 0.06, x0 = r.x0 - m, y0 = r.y0 - m, x1 = r.x0 + r.w + m, y1 = r.y0 + r.h + m, e = w / 2;
      seg(high, x0 - e, y0, x1 + e, y0, w, null, c[0], c[1], c[2], a, 3); seg(high, x0 - e, y1, x1 + e, y1, w, null, c[0], c[1], c[2], a, 3);
      seg(high, x0, y0 + e, x0, y1 - e, w, null, c[0], c[1], c[2], a, 3); seg(high, x1, y0 + e, x1, y1 - e, w, null, c[0], c[1], c[2], a, 3);
    }
    // ================= BORRAR: el dron desarma con un rayo rojo y devuelve todo lo que costó =================
    var dels = [], delRect = null, pendR = null, auto = false; // pendR: cuadro soltado que espera ✓ (k 'borrar' o 'mina'); auto: el dron va solo a lo marcado
    function delKey(d) { if (d.k === 'sat') return 'sat:' + d.r.x + ',' + d.r.y; if (d.k === 'fl') return 'fl:' + d.key; if (d.k === 'lg') return 'lg:' + d.key; if (d.k === 'po') return 'po:' + d.key; if (d.k === 'camino') return 'camino:' + d.x + ',' + d.y; if (d.k === 'tramo') return 'tramo:' + [d.r.x0, d.r.y0, d.r.x1, d.r.y1].join(','); if (d.k === 'puerta') return 'puerta:' + d.r.x + ',' + d.r.y; if (d.k === 'ind') return 'ind:' + (d.r.x !== undefined ? d.r.x + ',' + d.r.y : d.r.x0 + ',' + d.r.y0) + d.r.t; return d.k + ':' + (d.k === 'muro' ? d.r.x + ',' + d.r.y : d.k === 'rampa' ? d.q.x0 + d.i + ',' + (d.q.y0 + d.j) : d.k === 'mr' ? 'm' + (d.q.x0 + d.r.i) + ',' + (d.q.y0 + d.r.j) : st.bld.indexOf(d.r) + '|' + st.br.indexOf(d.r) + '|' + st.q.indexOf(d.r)); }
    function delAt(x, y) {
      var tx = Math.floor(x), ty = Math.floor(y), m = null, md = 1.4;
      st.bld.forEach(function (b) { var dd = Math.hypot(b.x - x, b.y - y); if (dd < md) { md = dd; m = b; } }); if (m) return { k: 'maquina', r: m };
      if (st.pad && onPad(x, y)) return { k: 'pad', r: st.pad };
      var sdl = satAt(tx, ty); if (sdl) return { k: 'sat', r: sdl };
      var w = wallSet.get(tx + ',' + ty); if (w) return isRun(w) ? { k: 'tramo', r: w } : { k: 'muro', r: w };
      var dr = doorAt(tx, ty); if (dr) return { k: 'puerta', r: dr };
      if (camSet.has(tx + ',' + ty)) return { k: 'camino', x: tx, y: ty };
      for (var i = 0; i < st.br.length; i++) { var bb = st.br[i]; if (brTiles(bb).some(function (t) { return t[0] === tx && t[1] === ty; })) return { k: 'puente', r: bb }; }
      // la escombrera (tierra amontonada alrededor de una cantera) también se puede limpiar
      for (var e = 0; e < st.q.length; e++) { var qe = st.q[e]; if (!qe.heap || qAt(tx, ty)) continue; var hp = heapSpots(qe), nH = Math.min(hp.length, Math.floor(qe.heap * 0.55));
        for (var hk = 0; hk < nH; hk++) if (Math.hypot(hp[hk].x - x, hp[hk].y - y) < 1.1) return { k: 'escombrera', r: qe, x: hp[hk].x, y: hp[hk].y }; }
      var fld = FL && FL.delAt(tx, ty); if (fld) return fld;
      var pod = PO && PO.delAt(tx, ty); if (pod) return pod;
      var aid = AI && AI.delAt(tx, ty); if (aid) return aid;
      // el piso (y lo pintado de logística) se borra al final: primero lo que está encima (V0.7.24)
      var lgd = LG && LG.delAt && LG.delAt(tx, ty), lgFloor = lgd && lgd.t === 'f' ? lgd : null; if (lgd && !lgFloor) return lgd;
      var cb = CR && CR.at(tx, ty); if (cb) return { k: 'grua', r: cb };
      var fb = FM && FM.at(tx, ty); if (fb) return { k: 'granja', r: fb };
      var di = IND && IND.delAt(x, y); if (di) return di;
      if (lgFloor) return lgFloor;
      var q = qAt(tx, ty);
      if (q && q.cr && CR && CR.forPit(q)) return { k: 'grua', r: CR.forPit(q) };
      if (q) {
        var qi = tx - q.x0, qj = ty - q.y0;
        for (var n = 0; n < q.mr.length; n++) if (q.mr[n].i === qi && q.mr[n].j === qj) return { k: 'mr', q: q, r: q.mr[n] };
        if (q.rs[qj * q.w + qi] === 3) return { k: 'rampa', q: q, i: qi, j: qj };
        return { k: 'cantera', r: q };
      }
      return null;
    }
    function markOne(d, quiet) {
      if (!d) return false; var key = delKey(d);
      for (var i = 0; i < dels.length; i++) if (delKey(dels[i]) === key) { if (!quiet) dels.splice(i, 1); return false; }
      if (d.k === 'cantera' && dugAny(d.r)) { if (!quiet) toast('Una cantera ya cavada no se puede borrar (solo sus rampas de cemento).'); return false; }
      d.p = 0; dels.push(d); return true;
    }
    function markAt(x, y) { var d = delAt(x, y); if (!d) { toast('Ahí no hay nada tuyo para borrar.'); return; } markOne(d); }
    // cuadrado: todo lo que quede adentro, pieza por pieza
    function markRect(a, b) {
      var x0 = Math.floor(Math.min(a.x, b.x)), y0 = Math.floor(Math.min(a.y, b.y)), x1 = Math.floor(Math.max(a.x, b.x)), y1 = Math.floor(Math.max(a.y, b.y)), n = 0;
      if ((x1 - x0 + 1) * (y1 - y0 + 1) > 2500) { toast('El cuadrado es muy grande.'); return; }
      for (var y = y0; y <= y1; y++) for (var x = x0; x <= x1; x++) { var d = delAt(x + 0.5, y + 0.5); if (d && d.k === 'cantera') { var q = d.r; if (q.x0 < x0 || q.y0 < y0 || q.x0 + q.w - 1 > x1 || q.y0 + q.h - 1 > y1) continue; } if (markOne(d, true)) n++; }
      toast(n ? 'Marcaste ' + n + ' para borrar.' : 'No hay nada tuyo para borrar adentro.');
    }
    function rectBox(a, b) { return { x0: Math.floor(Math.min(a.x, b.x)), y0: Math.floor(Math.min(a.y, b.y)), x1: Math.floor(Math.max(a.x, b.x)), y1: Math.floor(Math.max(a.y, b.y)) }; }
    // modo vista: lo que el dron puede sacar dentro del cuadro (árboles, arbustos y rocas)
    function objsInRect(a, b) {
      var r = rectBox(a, b), cx = (r.x0 + r.x1 + 1) / 2, cy = (r.y0 + r.y1 + 1) / 2, rad = Math.hypot(r.x1 - r.x0 + 1, r.y1 - r.y0 + 1) / 2 + 1;
      return R.objectsNear(cx, cy, rad, near).filter(function (t) { return (TREES[t.type] || ROCK.test(t.type) || BUSH[t.type]) && t.x >= r.x0 && t.x < r.x1 + 1 && t.y >= r.y0 && t.y < r.y1 + 1; });
    }
    function countDelRect(a, b) {
      var r = rectBox(a, b), seen = {}, n = 0;
      for (var y = r.y0; y <= r.y1; y++) for (var x = r.x0; x <= r.x1; x++) { var d = delAt(x + 0.5, y + 0.5); if (!d) continue; if (d.k === 'cantera') { var q = d.r; if (q.x0 < r.x0 || q.y0 < r.y0 || q.x0 + q.w - 1 > r.x1 || q.y0 + q.h - 1 > r.y1) continue; } var kk = delKey(d); if (seen[kk]) continue; seen[kk] = 1; n++; }
      return n;
    }
    function confirmRect() {
      if (!pendR) return; var P2 = pendR; pendR = null;
      if (P2.k === 'borrar') { markRect(P2.a, P2.b); return; }
      var L = objsInRect(P2.a, P2.b), n = 0; L.sort(function (u, v) { return Math.hypot(u.x - pos.x, u.y - pos.y) - Math.hypot(v.x - pos.x, v.y - pos.y); });
      for (var i = 0; i < L.length && n < 80; i++) { var k = Math.floor(L[i].x) + ',' + Math.floor(L[i].y); if (!marks.has(k)) { marks.set(k, L[i]); n++; } }
      var rb = rectBox(P2.a, P2.b), ns = 0; sandQ = [];
      for (var sy = rb.y0; sy <= rb.y1 && ns < 40; sy++) for (var sx = rb.x0; sx <= rb.x1 && ns < 40; sx++) if (sandTile(sx, sy)) { sandQ.push({ x: sx, y: sy }); ns++; }
      if (n || ns) { auto = true; toast((n ? n + ' marcados' : '') + (n && ns ? ' y ' : '') + (ns ? ns + ' casillas de arena' : '') + ': el dron va solo a sacarlos. Mueve el dron para tomar el control.'); } else toast('No hay árboles, arbustos, rocas ni arena adentro.');
    }
    // piloto automático del dron: va a lo marcado más cercano; si la bodega se llena, vuelve al núcleo a descargar
    function autoSteer() {
      if (!auto || mode !== 'vista' || drv) return null;
      var tx, ty, stop, home = !marks.size && !sandQ.length;
      if (home && (cut || falls.some(function (f) { return f.rock || f.ph !== 'cae'; }))) return null; // espera que suba lo último
      if (home && (!holdN() || !st.core)) { auto = false; toast('Listo: el dron sacó todo lo marcado.'); return null; }
      if (home || holdN() >= HOLD) { if (!st.core) { auto = false; return null; } tx = st.core.x; ty = st.core.y; stop = 2; }
      else if (!marks.size) { if (pump) return null; var sb = 1e9, sT = null; sandQ.forEach(function (t) { var d = Math.hypot(t.x + 0.5 - pos.x, t.y + 0.5 - pos.y); if (d < sb) { sb = d; sT = t; } }); tx = sT.x + 0.5; ty = sT.y + 0.5; stop = PUMP_R - 2;
        if (sb <= PUMP_R - 1) { if (!sandTile(sT.x, sT.y)) { sandQ.splice(sandQ.indexOf(sT), 1); return null; } tapSand(tx, ty, 3); return null; } }
      else { if (cut) return null; var bd = 1e9; marks.forEach(function (t) { var d = Math.hypot(t.x - pos.x, t.y - pos.y); if (d < bd) { bd = d; tx = t.x; ty = t.y; } }); stop = CUT_RANGE - 2.5; }
      var dx = tx - pos.x, dy = ty - pos.y, d2 = Math.hypot(dx, dy); if (d2 <= stop) { if (home) { auto = false; if (holdN()) toast('El núcleo está lleno: lo que sobra queda en el dron.'); } return null; }
      var sp = Math.min(1, Math.max(0.25, (d2 - stop) / 3)); return { x: dx / d2 * sp, y: dy / d2 * sp };
    }
    function delPos(d) {
      if (d.k === 'sat') return { x: d.r.x + satS(d.r) / 2, y: d.r.y + satS(d.r) / 2 };
      if (d.k === 'fl' || d.k === 'lg' || d.k === 'po') return { x: d.x, y: d.y };
      if (d.k === 'maquina') return { x: d.r.x, y: d.r.y }; if (d.k === 'pad') return { x: d.r.x + 1, y: d.r.y + 1 }; if (d.k === 'muro') return { x: d.r.x + 0.5, y: d.r.y + 0.5 }; if (d.k === 'puerta') return { x: d.r.x + d.r.w / 2, y: d.r.y + d.r.h / 2 }; if (d.k === 'tramo') return { x: (d.r.x0 + d.r.x1) / 2 + 0.5, y: (d.r.y0 + d.r.y1) / 2 + 0.5 };
      if (d.k === 'puente') return { x: (d.r.x0 + d.r.x1) / 2 + 0.5, y: (d.r.y0 + d.r.y1) / 2 + 0.5 }; if (d.k === 'mr') return { x: d.q.x0 + d.r.i + 0.5, y: d.q.y0 + d.r.j + 0.5 };
      if (d.k === 'rampa') return { x: d.q.x0 + d.i + 0.5, y: d.q.y0 + d.j + 0.5 }; if (d.k === 'escombrera') return { x: d.x, y: d.y }; if (d.k === 'camino') return { x: d.x + 0.5, y: d.y + 0.5 };
      if (d.k === 'grua') { var qg = st.q.filter(function (q2) { return q2.id === d.r.q; })[0]; return qg ? { x: qg.x0 + qg.w / 2, y: qg.y0 + qg.h / 2 } : { x: 0, y: 0 }; }
      if (d.k === 'ind') { var r0 = d.r; if (r0.t === 'hidro') return { x: (r0.x0 + r0.x1) / 2 + 0.5, y: (r0.y0 + r0.y1) / 2 + 0.5 }; var n0 = r0.t === 'hornoSi' && (r0.lv || 1) >= 3 ? 3 : IND.T[r0.t].s || 1; return { x: r0.x + n0 / 2, y: r0.y + n0 / 2 }; } return { x: d.r.x0 + d.r.w / 2, y: d.r.y0 + d.r.h / 2 };
    }
    function delTime(d) { return d.k === 'po' ? (d.t === 'mu' ? 0.3 : 3) : d.k === 'lg' ? (d.t === 'f' ? 0.3 : d.t === 'pt' ? 1 : 2.5) : d.k === 'fl' ? (d.r ? 2 : 0.4) : d.k === 'grua' ? 4 : d.k === 'maquina' ? 3 : d.k === 'pad' ? 3 : d.k === 'puente' ? Math.max(1.5, bridgeN(d.r.x0, d.r.y0, d.r.x1, d.r.y1) * 0.5) : d.k === 'cantera' ? 1 : d.k === 'muro' || d.k === 'camino' ? 0.5 : 1.2; }
    function refund(c, n) { var pc = apc(); if (pc) { for (var k0 in c) pc.it[k0] = (pc.it[k0] || 0) + c[k0] * (n || 1); return; } for (var k in c) st.inv[k] = (st.inv[k] || 0) + c[k] * (n || 1); }
    function delDone(d) {
      var what = '';
      if (d.k === 'maquina') { var b = d.r, ix = st.bld.indexOf(b); if (ix < 0) return; if (drv === b) stopDrive(); if (sel === b) sel = null; for (var k in b.ld) st.inv[k] = (st.inv[k] || 0) + b.ld[k]; refund(COST.minera); st.bld.splice(ix, 1); what = 'la máquina (con su carga)'; }
      else if (d.k === 'sat') { var si = (st.sc || []).indexOf(d.r); if (si < 0) return; if (d.r.pd) refund(SAT_COST); for (var ul = 2; ul <= (d.r.lv || 1); ul++) refund(SAT_UP[ul]); st.sc.splice(si, 1); if (sel === d.r) sel = null; if (IND) IND.markDirty(); what = 'el núcleo extra'; }
      else if (d.k === 'pad') { if (st.pad.rk && (st.pad.rk.ph !== 'base' || Object.keys(st.pad.rk.m).length)) { toast('Primero baja la carga y trae el cohete de vuelta.'); d.p = 0.5; return; } if (st.pad.rk) refund(HQ().ROCKETS[st.pad.rk.k].cost); refund(COST2.lanzadera); st.pad = null; HQ() && HQ().setPad(false); if (sel === 'pad') sel = null; what = 'la plataforma de lanzamiento'; }
      else if (d.k === 'muro' || d.k === 'tramo') { if ((d.k === 'muro' ? st.walls : st.wr).indexOf(d.r) < 0) return; removeWall(d.r); what = d.k === 'muro' ? 'el muro' : 'el tramo de muro'; }
      else if (d.k === 'puente') { var bi = st.br.indexOf(d.r); if (bi < 0) return; refund(brCost(bridgeN(d.r.x0, d.r.y0, d.r.x1, d.r.y1), d.r.w || 2, d.r.m)); st.br.splice(bi, 1); rebuildBridges(); if (st.core) makeZone(); what = 'el puente'; }
      else if (d.k === 'mr') { var mi = d.q.mr.indexOf(d.r); if (mi < 0) return; d.q.mr.splice(mi, 1); refund(COST2.rampa); what = 'la rampa'; }
      else if (d.k === 'rampa') { var kk = d.j * d.q.w + d.i; if (d.q.rs[kk] !== 3) return; var lane = onLane(d.q, d.i, d.j); d.q.rs[kk] = lane ? (d.q.dd[kk] === 1 ? 1 : 2) : 0; st.inv.mortero += lane ? 2 : 4; what = lane ? 'el cemento de la bajada (queda de tierra)' : 'la rampa'; }
      else if (d.k === 'puerta') { var pi2 = st.doors.indexOf(d.r); if (pi2 < 0) return; st.doors.splice(pi2, 1); refund(doorCost(Math.max(d.r.w, d.r.h))); what = 'la puerta'; }
      else if (d.k === 'granja') { if (!FM || FM.list().indexOf(d.r) < 0) return; FM.remove(d.r); if (sel === 'farm') sel = null; what = 'la granja'; }
      else if (d.k === 'grua') { if (!CR || CR.list().indexOf(d.r) < 0) return; var qg2 = st.q.filter(function (q2) { return q2.id === d.r.q; })[0]; CR.remove(d.r); if (qg2) { if (dugAny(qg2)) delete qg2.cr; else st.q.splice(st.q.indexOf(qg2), 1); } if (sel === 'crane') sel = null; what = 'la grúa'; }
      else if (d.k === 'fl') { what = FL ? FL.delDone(d) : ''; if (!what) return; if (sel === 'fluid') sel = null; }
      else if (d.k === 'po') { what = PO ? PO.delDone(d) : ''; if (!what) return; if (sel === 'port') sel = null; }
      else if (d.k === 'air') { what = AI ? AI.delDone(d) : ''; if (!what) return; if (sel === 'air') sel = null; }
      else if (d.k === 'lg') { what = LG ? LG.delDone(d) : ''; if (!what) return; }
      else if (d.k === 'ind') { what = IND ? IND.delDone(d.r) : ''; if (!what) return; if (sel === 'ind') sel = null; }
      else if (d.k === 'camino') { var ci = (st.cam || []).findIndex(function (t) { return t[0] === d.x && t[1] === d.y; }); if (ci < 0) return; st.cam.splice(ci, 1); rebuildCam(); refund(COST_CAM); what = 'el camino'; }
      else if (d.k === 'escombrera') { var tg = Math.floor((d.r.heap || 0) / 2); d.r.heap = 0; st.inv.tierra = (st.inv.tierra || 0) + tg; dust.push({ x: d.x, y: d.y, vx: 0, vy: 0, t: 0, life: 0.8, s: 1.4 }); toast('Limpiaste la escombrera de la cantera (+' + tg + ' tierra).'); save(); refreshUI(true); return; }
      else if (d.k === 'cantera') { var qi = st.q.indexOf(d.r); if (qi < 0 || dugAny(d.r)) return; d.r.mr.forEach(function () { refund(COST2.rampa); }); st.q.splice(qi, 1); if (selQ === d.r) selQ = null; what = 'la cantera'; }
      dust.push({ x: delPos(d).x, y: delPos(d).y, vx: 0, vy: 0, t: 0, life: 0.8, s: 1.4 });
      toast('Borraste ' + what + ': te devolví lo que costó.'); save(); refreshUI(true);
    }
    function updDel(dt) {
      if (!dels.length) return;
      var best = null, bd = BUILD_RANGE;
      dels.forEach(function (d) { var p = delPos(d), dd = Math.hypot(p.x - pos.x, p.y - pos.y); d.far = dd > BUILD_RANGE; if (dd < bd) { bd = dd; best = d; } });
      dels.forEach(function (d) { var p = delPos(d); quad(high, p.x, p.y, d.k === 'cantera' ? d.r.w : d.k === 'pad' ? 2.2 : d.k === 'maquina' ? 2.4 : 1.1, d.k === 'cantera' ? d.r.h : d.k === 'pad' ? 2.2 : d.k === 'maquina' ? 2.4 : 1.1, 0, null, 1, 0.2, 0.15, 0.28 + 0.12 * Math.sin(time * 6), 7); });
      if (!best) return;
      best.p += dt / delTime(best);
      var tp = delPos(best);
      seg(high, pos.x, pos.y, tp.x, tp.y, 0.14, null, 1, 0.22, 0.16, 0.95, 2);
      quad(high, tp.x, tp.y, 0.9, 0.9, 0, R.amap().brillo, 1, 0.25, 0.15, 0.95, 1);
      if (Math.random() < dt * 20 * Q) dust.push({ x: tp.x + (Math.random() - 0.5), y: tp.y + (Math.random() - 0.5), vx: (Math.random() - 0.5) * 1.5, vy: (Math.random() - 0.5) * 1.5, t: 0, life: 0.6, s: 0.4, k: 'chispa' });
      if (best.p >= 1) { dels.splice(dels.indexOf(best), 1); delDone(best); }
    }
    // ================= Plataforma de lanzamiento y cohetes (base <-> HQ en el espacio) =================
    // V0.7.21: plataforma de 5 x 5 con torre de servicio. Al pie de la torre: entrada de objetos por cinta (sube en cajas por el ascensor),
    // salida de cajas a una cinta (al aterrizar) y entrada de gasolina por tubo. Tres cohetes: pequeño, mediano y grande; la vuelta desde el HQ es gratis.
    function HQ() { return root.ExorHQ; }
    var PS = 5, padPend = null, padR = 0, padMsg = '';
    var DV4 = [[1, 0], [0, 1], [-1, 0], [0, -1]], RK_T = 7;
    function RKS() { return HQ() ? HQ().ROCKETS : null; }
    // casilla local (lx, ly) de la plataforma a casilla del mundo; con r = 0 la torre queda al este
    function pL2W(p, lx, ly) { var r = p.r || 0; return r === 0 ? [p.x + lx, p.y + ly] : r === 1 ? [p.x + 4 - ly, p.y + lx] : r === 2 ? [p.x + 4 - lx, p.y + 4 - ly] : [p.x + ly, p.y + 4 - lx]; }
    function pW(p, lx, ly) { var r = p.r || 0; return r === 0 ? { x: p.x + lx, y: p.y + ly } : r === 1 ? { x: p.x + 5 - ly, y: p.y + lx } : r === 2 ? { x: p.x + 5 - lx, y: p.y + 5 - ly } : { x: p.x + ly, y: p.y + 5 - lx }; }
    function padIn(p) { return pL2W(p, 4, 1); }
    function padGas(p) { return pL2W(p, 4, 3); }
    function padOutT(p) { var t = pL2W(p, 4, 2), d = DV4[p.r || 0]; return [t[0] + d[0], t[1] + d[1]]; }
    function padSpot(p) { return pW(p, 2, 2.5); }
    // ---------- núcleos extra (V0.7.26): como el central pero sin panel solar; comparten su inventario ----------
    // No suman espacio ni zona: sirven para sacar y meter materiales del núcleo central por más lados (descargadores y cintas).
    // Los 2 primeros son gratis (cortesía del CC); cada uno sube de nivel aparte, sin pasar el nivel del central.
    var SAT_COST = { hierro: 40, mortero: 30, piezas: 10 }, SAT_FREE = 2, SAT_MAX = 8;
    var SAT_UP = [null, null, { cobre: 30, hierro: 20, mortero: 20 }, { metal: 40, silicio: 15, estano: 10 }, { titanio: 40, niquel: 20, hierro: 30 }];
    function satS(b) { return 2 + (b.lv || 1); }
    function satAt(tx, ty) { var L = st && st.sc || []; for (var i = 0; i < L.length; i++) { var b = L[i], S = satS(b); if (tx >= b.x && ty >= b.y && tx < b.x + S && ty < b.y + S) return b; } return null; }
    function satWhy(x0, y0, S, self) {
      for (var j = 0; j < S; j++) for (var i = 0; i < S; i++) { var x = x0 + i, y = y0 + j, o = satAt(x, y);
        if (o === self && self) continue;
        var w = !inZoneB(x + 0.5, y + 0.5) ? 'Fuera de tu zona.' : wet(x, y) ? 'Hay agua.' : coreTile(x, y) || nearCoreOrPanel(x, y, 0) ? 'Choca con tu núcleo central.' : o ? 'Ahí hay otro núcleo extra.' : bigAt(x, y) ? 'Ahí hay otra construcción.' : (IND && IND.at(x, y)) ? 'Ahí hay una cinta o una máquina.' : qAt(x, y) ? 'Ahí hay una cantera.' : wallSet.has(x + ',' + y) ? 'Hay un muro.' : padTile(x, y) ? 'Ahí está la plataforma.' : '';
        if (w) return w; }
      return '';
    }
    function satNextCost() { return (st.sc || []).length < SAT_FREE ? null : SAT_COST; }
    function placeSat(tx, ty) {
      if (!st.core) { toast('Primero baja tu núcleo central.'); return; }
      if ((st.sc || []).length >= SAT_MAX) { toast('Ya tienes ' + SAT_MAX + ' núcleos extra.'); return; }
      var x0 = tx - 1, y0 = ty - 1, why = satWhy(x0, y0, 3, null); if (why) { toast(why); return; }
      var c = satNextCost(); if (c && !payable(c)) { toast('El núcleo extra cuesta ' + costTxt(c) + '.'); return; }
      if (c) pay(c); st.sc = st.sc || []; var b = { x: x0, y: y0, lv: 1, p: 0, pd: c ? 1 : 0 }; st.sc.push(b); for (var j = 0; j < 3; j++) for (var i = 0; i < 3; i++) clearTile(x0 + i, y0 + j);
      sel = b; tool = null; save(); toast(c ? 'Núcleo extra planeado: el dron lo arma.' : 'Núcleo extra gratis (cortesía del CC) planeado: el dron lo arma.'); refreshUI(true);
    }
    function satUpWhy(b) { var lv = b.lv || 1, up = SAT_UP[lv + 1]; if (!up) return 'Ya está en el nivel máximo.'; if (lv + 1 > (st.lv || 1)) return 'Primero sube tu núcleo central al nivel ' + (lv + 1) + '.'; var w = satWhy(b.x, b.y, satS(b) + 1, b); if (w) return 'No cabe más grande (' + (lv + 3) + ' x ' + (lv + 3) + '): ' + w.toLowerCase(); return ''; }
    function satCard(b) {
      var cl = ['CERRAR', function () { sel = null; }], lv = b.lv || 1, S = satS(b), l = [];
      if (b.p < 1) return { t: 'NÚCLEO EXTRA', l: ['Armándose: ' + Math.round(b.p * 100) + '%. Acerca el dron para que lo arme.'], b: [cl] };
      l.push('Comparte el inventario de tu núcleo central: pon descargadores o cintas pegados a él para sacar y meter materiales por más lados. No suma espacio ni zona.');
      l.push('Nivel ' + lv + ' de 4 · ' + S + ' x ' + S + ' casillas.');
      var btn = [], up = SAT_UP[lv + 1];
      if (up) { var why = satUpWhy(b); l.push('Nivel ' + (lv + 1) + ': ' + costTxt(up) + ' → crece a ' + (S + 1) + ' x ' + (S + 1) + ' (hacia la derecha y hacia abajo).' + (why ? ' ' + why : ''));
        btn.push(['MEJORAR · ' + costTxt(up), function () { var w = satUpWhy(b); if (w) { toast(w); return; } if (!payable(up)) { toast('La mejora cuesta ' + costTxt(up) + '.'); return; } pay(up); b.lv = lv + 1; var S2 = satS(b); for (var j = 0; j < S2; j++) for (var i = 0; i < S2; i++) clearTile(b.x + i, b.y + j); if (IND) IND.markDirty(); save(); toast('Núcleo extra en nivel ' + b.lv + '.'); refreshUI(true); }, !!why || !payable(up), 'prim']); }
      l.push('Sus materiales son los del núcleo central de su zona: toca MATERIALES para verlos.');
      btn.push(['MATERIALES', function () { invOpen(b.x + 1, b.y + 1, 'NÚCLEO EXTRA · MATERIALES'); }]); btn.push(cl); return { t: 'NÚCLEO EXTRA · NIVEL ' + lv, l: l, b: btn };
    }
    function drawSats(AM) {
      (st.sc || []).forEach(function (b) { var S = satS(b), cx = b.x + S / 2, cy = b.y + S / 2, lv = b.lv || 1, gh = b.p < 1; if (carry && carry.s === b) { var cpS = carryPos(); outlineRect({ x0: b.x, y0: b.y, w: S, h: S }, [1, 0.85, 0.3], 0.5 + 0.3 * Math.sin(time * 4), 0.08); seg(high, pos.x, pos.y, hook.x, hook.y, 0.06, null, 0.12, 0.12, 0.14, 0.9, 2); cx = cpS.x + S / 2; cy = cpS.y + S / 2; }
        quad(high, cx + 0.35, cy + 0.45, S + 0.3, S * 1.1, 0, AM.sombra, 0, 0, 0, gh ? 0.2 : 0.5, 0);
        var tr = gh ? 0.35 : 1, tg = gh ? 0.75 : 1, ta = gh ? 0.45 + 0.4 * b.p : 1, k = gh ? 4 : 0;
        if (lv >= 2 && AM['nuc' + lv + '_00']) { for (var j = 0; j < 2; j++) for (var i = 0; i < 2; i++) quad(high, cx - S / 4 + i * S / 2, cy - S / 4 + j * S / 2, S / 2 + 0.01, S / 2 + 0.01, 0, AM['nuc' + lv + '_' + i + j], tr, tg, 1, ta, k); }
        else quad(high, cx, cy, S, S, 0, AM.nucleo, tr, tg, 1, ta, k);
        if (gh) { var bw = S - 0.4; quad(high, cx, b.y + S + 0.35, bw, 0.2, 0, null, 0.15, 0.15, 0.17, 0.8, 3); quad(high, b.x + 0.2 + bw * b.p / 2, b.y + S + 0.35, bw * b.p, 0.2, 0, null, 0.4, 1, 0.5, 0.95, 3); }
        else quad(high, cx, cy, 0.8 + 0.25 * (lv - 1), 0.7 + 0.25 * (lv - 1), 0, AM.brillo, FC[0], FC[1], FC[2], 0.22 + 0.1 * Math.sin(time * 2.2 + b.x), 1);
        if (sel === b && mode !== 'vista') outlineRect({ x0: b.x, y0: b.y, w: S, h: S }, FCD, 1, 0.14); });
    }
    function onPad(x, y) { return st.pad && x >= st.pad.x - 0.2 && y >= st.pad.y - 0.2 && x <= st.pad.x + PS + 0.2 && y <= st.pad.y + PS + 0.2; }
    function padTile(tx, ty) { return st.pad && tx >= st.pad.x && ty >= st.pad.y && tx < st.pad.x + PS && ty < st.pad.y + PS; }
    function placePad(tx, ty) {
      if (st.pad) { sel = 'pad'; tool = null; return; }
      var x0 = tx - 2, y0 = ty - 2, why = '';
      for (var j = 0; j < PS && !why; j++) for (var i = 0; i < PS && !why; i++) {
        var x = x0 + i, y = y0 + j;
        why = !inZoneB(x + 0.5, y + 0.5) ? 'Fuera de tu zona.' : wet(x, y) ? 'Hay agua.' : bigAt(x, y) ? 'Ahí hay una grúa o una granja.' : qAt(x, y) ? 'Ahí hay una cantera.' : wallSet.has(x + ',' + y) ? 'Hay un muro.' : nearCoreOrPanel(x, y, 0.3) ? 'Choca con el núcleo o el panel.' : (IND && IND.occupied && IND.occupied(x, y)) ? 'Hay una máquina.' : (LG && LG.busy && LG.busy(x, y)) ? 'Hay logística.' : solidObj(x, y);
      }
      if (why) { toast(why); return; }
      if (!payable(COST2.lanzadera)) { toast('La plataforma cuesta ' + costTxt(COST2.lanzadera) + '.'); return; }
      padPend = { x: x0, y: y0, r: padR };
    }
    function confirmPad() {
      var p = padPend; padPend = null; if (!p || st.pad) return; if (!payable(COST2.lanzadera)) { toast('La plataforma cuesta ' + costTxt(COST2.lanzadera) + '.'); return; }
      pay(COST2.lanzadera); st.pad = { v: 2, x: p.x, y: p.y, r: p.r, p: 0, fu: 0, rk: null }; for (var j = 0; j < PS; j++) for (var i = 0; i < PS; i++) clearTile(p.x + i, p.y + j);
      tool = null; sel = 'pad'; save(); toast('Plataforma de lanzamiento planeada: el dron la arma con su proyector.'); refreshUI(true);
    }
    function rkLoad(rk) { var n = 0; for (var k in rk.m) n += rk.m[k]; return n; }
    function padCard() {
      var P = st.pad; if (!P) { sel = null; return null; }
      var RK = RKS(), cl = ['CERRAR', function () { sel = null; }];
      if (P.p < 1) return { t: 'PLATAFORMA DE LANZAMIENTO', l: ['Armándose: ' + Math.round(P.p * 100) + '%. Acerca el dron para que la arme.'], b: [cl] };
      var rk = P.rk, l = [], b = [];
      if (!RK) return { t: 'PLATAFORMA DE LANZAMIENTO', l: ['Sin conexión con el HQ.'], b: [cl] };
      if (!rk) {
        l.push('Arma un cohete aquí. Los tres caben en la plataforma y se pueden reusar:');
        ['s', 'm', 'l'].forEach(function (k) { var R = RK[k]; l.push({ t: R.n.toUpperCase(), s: 'Lleva ' + R.cap + ' objetos, usa ' + R.fuel + ' L de gasolina para subir. Cuesta ' + costTxt(R.cost) + '.' }); b.push(['ARMAR ' + R.n.toUpperCase().replace('COHETE ', ''), function () { if (!payable(R.cost)) { toast('Cuesta ' + costTxt(R.cost) + '.'); return; } pay(R.cost); P.rk = { k: k, p: 0, m: {}, ph: 'base', t: 0 }; save(); toast(R.n + ': armándose en la plataforma.'); }, !payable(R.cost)]); });
        b.push(cl); return { t: 'PLATAFORMA DE LANZAMIENTO', l: l, b: b };
      }
      var R2 = RK[rk.k], n = rkLoad(rk);
      if (rk.p < 1) return { t: R2.n.toUpperCase(), l: ['Armándose: ' + Math.round(rk.p * 100) + '%.'], b: [cl] };
      if (rk.ph === 'up') return { t: R2.n.toUpperCase(), l: ['Subiendo al HQ con ' + n + ' objetos.'], b: [cl] };
      if (rk.ph === 'down') return { t: R2.n.toUpperCase(), l: ['Bajando desde el HQ.'], b: [cl] };
      if (rk.ph === 'hq') return { t: R2.n.toUpperCase(), l: ['Está en el muelle de tu HQ. Allá eliges qué bajar, lo cargas con otras cosas y lo mandas de vuelta (la vuelta es gratis, cortesía del CC).'], b: [cl] };
      l.push('Carga: ' + n + ' / ' + R2.cap + (P.out ? ' · bajando cajas por el ascensor' : ''));
      l.push('Gasolina: ' + Math.floor(P.fu || 0) + ' / ' + R2.fuel + ' L' + ((P.fu || 0) >= R2.fuel ? ' · listo para despegar' : ''));
      l.push({ h: 'AL PIE DE LA TORRE' });
      l.push({ t: 'ENTRADA DE OBJETOS', s: 'Una cinta que llegue a la casilla de la flecha verde: las cosas suben en cajas por el ascensor.' });
      l.push({ t: 'SALIDA DE CAJAS', s: 'Al aterrizar, las cajas bajan por el ascensor y salen a la cinta de la flecha naranja.' });
      l.push({ t: 'GASOLINA', s: 'Un tubo pegado a la casilla de la marca amarilla.' });
      if (padMsg) l.push(padMsg);
      if (!P.out) { var c = 0; (HQ() ? HQ().VALUE : RES).forEach(function (k) { var have = Math.floor(padInv()[k] || 0); if (c >= 4 || have < 1) return; c++; b.push([NAMES[k].toUpperCase() + ' +10', function () { var add = Math.min(10, Math.floor(st.inv[k] || 0), R2.cap - rkLoad(rk)); if (add > 0) { st.inv[k] -= add; rk.m[k] = (rk.m[k] || 0) + add; elCrate(P, true); save(); } }, n >= R2.cap]); }); }
      b.push(['LANZAR', function () { padLaunch(); }, (P.fu || 0) < R2.fuel || !!P.out, 'prim']);
      if (n) b.push(['AL NÚCLEO', function () { var pv = padInv(); for (var k in rk.m) pv[k] = (pv[k] || 0) + rk.m[k]; rk.m = {}; P.out = 0; save(); toast('Bajaste la carga al núcleo.'); }]);
      else b.push(['DESARMAR', function () { refund(R2.cost); P.rk = null; P.fu = 0; save(); toast('Cohete desarmado: te devolví lo que costó.'); }]);
      b.push(cl);
      return { t: R2.n.toUpperCase(), l: l, b: b, h: 'Lo que mandas al HQ queda guardado aunque pierdas tu base.' };
    }
    function padLaunch() {
      var P = st.pad, rk = P && P.rk, RK = RKS(); if (!rk || rk.ph !== 'base' || rk.p < 1 || !RK) return;
      var R = RK[rk.k]; if ((P.fu || 0) < R.fuel) { toast('Le falta gasolina: ' + Math.floor(P.fu || 0) + ' / ' + R.fuel + ' L.'); return; }
      if (HQ().get().dock) { toast('El muelle del HQ ya tiene un cohete.'); return; }
      P.fu -= R.fuel; rk.ph = 'up'; rk.t = 0; save(); o.audio && o.audio.blip && o.audio.blip('confirm');
    }
    // entra un objeto por la cinta al pie de la torre: sube al cohete
    function padAccept(tx, ty, k) {
      var P = st.pad; if (!P || P.p < 1 || !P.rk || P.rk.ph !== 'base' || P.rk.p < 1 || P.out) return false;
      var t = padIn(P); if (tx !== t[0] || ty !== t[1]) return false;
      var RK = RKS(); if (!RK || rkLoad(P.rk) >= RK[P.rk.k].cap) return false;
      P.rk.m[k] = (P.rk.m[k] || 0) + 1; P.elN = (P.elN || 0) + 1; if (P.elN >= 5) { P.elN = 0; elCrate(P, true); }
      P.dirty = 1; return true;
    }
    function padGasAt(x, y) { var P = st.pad; if (!P || P.p < 1 || !P.rk || P.rk.ph !== 'base') return null; var g = padGas(P); return x === g[0] && y === g[1] ? P : null; }
    function padGasWant() { var P = st.pad, RK = RKS(); return P && P.rk && RK ? Math.max(0, RK[P.rk.k].fuel - (P.fu || 0)) : 0; }
    function elCrate(P, up) { P.el = P.el || []; if (P.el.length < 6) P.el.push({ t0: time + P.el.length * 0.35, up: up }); }
    // cohete: se arma, sube (se agranda y su sombra se aleja), queda en el HQ y baja al revés; humo, llama y cajas por el ascensor
    function updRocket(dt, AM) {
      var H = HQ();
      if (H && H.get().down.length) { var od = H.takeDown(); if (od) { for (var k0 in od) st.inv[k0] = (st.inv[k0] || 0) + od[k0]; toast('Llegó un cohete que venía del HQ: la carga quedó en el núcleo.'); save(); } }
      var P = st.pad; if (!P || P.p < 1 || !P.rk || !H) return;
      var rk = P.rk, RK = H.ROCKETS[rk.k], sp = padSpot(P), cx = sp.x, cy = sp.y;
      if (P.dirty && Math.random() < dt) { P.dirty = 0; save(); }
      if (rk.p < 1) { rk.p = Math.min(1, rk.p + dt / RK.t); if (Math.random() < dt * 12 * Q) dust.push({ x: cx + (Math.random() - 0.5) * 2, y: cy + (Math.random() - 0.5) * 2, vx: 0, vy: -1, t: 0, life: 0.5, s: 0.25 }); if (rk.p >= 1) { save(); toast(RK.n + ' listo en la plataforma.'); } return; }
      if (rk.ph === 'hq') { var dk = H.get().dock; if (dk && dk.go) { var d = H.dockTake(); rk.m = d.m || {}; rk.ph = 'down'; rk.t = 0; save(); } else if (!dk) { H.dockArrive(rk.k, rk.m || {}); rk.m = {}; } return; }
      if (rk.ph === 'up' || rk.ph === 'down') {
        rk.t += dt; var f = Math.min(1, rk.t / RK_T), h = rk.ph === 'up' ? f * f : (1 - f) * (1 - f), burn = rk.ph === 'up' ? f < 0.92 : f > 0.08;
        if (burn && Math.random() < dt * 60 * Q) { var a = Math.random() * 6.28, v = 1.5 + Math.random() * 3.5; dust.push({ k: 'humo', x: cx, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, life: 1.6 + Math.random() * 1.2, s: 0.8 + Math.random() * 0.9 }); }
        if (Q >= 0.6 && Math.hypot(cx - pos.x, cy - pos.y) < 20 && burn) shakeAmt = Math.max(shakeAmt, 0.05 * (1 - h));
        if (f >= 1) {
          if (rk.ph === 'up') { H.dockArrive(rk.k, rk.m); var n = rkLoad(rk); rk.m = {}; rk.ph = 'hq'; toast(RK.n + ' llegó al muelle de tu HQ' + (n ? ' con ' + n + ' objetos' : '') + '. Allá eliges qué bajar.'); }
          else { rk.ph = 'base'; P.out = rkLoad(rk) ? 1 : 0; toast(RK.n + ' aterrizó' + (P.out ? ': las cajas bajan por el ascensor.' : '.')); }
          save(); refreshUI(true);
        }
        return;
      }
      // al aterrizar: las cajas salen de a una a la cinta del pie de la torre
      if (P.out) {
        P.ot = (P.ot || 0) + dt; if (P.ot < 0.2) return; P.ot = 0;
        var ks = Object.keys(rk.m).filter(function (k) { return rk.m[k] > 0; }); if (!ks.length) { P.out = 0; save(); return; }
        var kk = ks[0], ot = padOutT(P);
        if (IND && IND.accept(ot[0], ot[1], kk, P.r || 0, null)) { rk.m[kk]--; if (!rk.m[kk]) delete rk.m[kk]; P.elO = (P.elO || 0) + 1; if (P.elO >= 5) { P.elO = 0; elCrate(P, false); } P.dirty = 1; }
      }
    }
    var RK_SZ = { s: 3.6, m: 4.2, l: 4.9 };
    function drawPad(AM) {
      var P = st.pad; if (!P) return; var c = pW(P, 2.5, 2.5), ang = (P.r || 0) * Math.PI / 2;
      if (P.p >= 1) { quad(low, c.x + 0.2, c.y + 0.25, 5.2, 5.2, ang, AM.sombra, 0, 0, 0, 0.28, 0); quad(low, c.x, c.y, 5.05, 5.05, ang, AM.lzLosa, 1, 1, 1, 1, 0); }
      else { quad(low, c.x, c.y, 5.05, 5.05, ang, AM.lzLosa, 0.35, 0.75, 1, 0.35 + 0.5 * P.p, 4); }
      if (sel === 'pad' && mode !== 'vista') outlineRect({ x0: P.x, y0: P.y, w: PS, h: PS }, FCD, 1, 0.14);
      if (P.p < 1) return;
      var rk = P.rk, H = HQ(), sp = padSpot(P);
      // cajas por el ascensor: suben desde la entrada (o bajan hacia la salida) y cruzan por el brazo hasta la bodega del cohete
      if (P.el && P.el.length) { var top = pW(P, 4.5, 2.5), inP = pW(P, 4.5, 1.5), outP = pW(P, 5.5, 2.5);
        P.el = P.el.filter(function (e) { e.t = (time - e.t0) / 2.2; if (e.t >= 1) return false; if (e.t < 0) return true; var f = e.up ? e.t : 1 - e.t, a = f < 0.45 ? f / 0.45 : 1, b2 = f < 0.45 ? 0 : (f - 0.45) / 0.55, s0 = e.up ? inP : outP;
          var x = f < 0.45 ? s0.x + (top.x - s0.x) * a : top.x + (sp.x - top.x) * b2, y = f < 0.45 ? s0.y + (top.y - s0.y) * a : top.y + (sp.y - top.y) * b2, sz = 0.5 + 0.18 * Math.min(1, a);
          quad(high, x, y, sz, sz, ang, AM.cajaS, 1, 1, 1, 1, 0); return true; }); }
      if (!rk || !H) return; var RK = H.ROCKETS[rk.k], spr = AM['coh' + rk.k.toUpperCase()] || AM.cohete, S = RK_SZ[rk.k] || 2.5;
      if (rk.ph === 'hq') return;
      if (rk.ph === 'base') {
        var al = rk.p < 1 ? 0.35 + 0.65 * rk.p : 1;
        quad(low, sp.x + 0.5, sp.y + 0.6, S * 1.05, S * 1.05, 0, AM.sombra, 0, 0, 0, 0.42 * al, 0);
        if (AM.lzBrazo && rk.p >= 1) { var tp = pW(P, 4.2, 2.5); quad(high, (tp.x + sp.x) / 2, (tp.y + sp.y) / 2, Math.hypot(tp.x - sp.x, tp.y - sp.y), 0.42, ang, AM.lzBrazo, 1, 1, 1, 1, 0); }
        quad(high, sp.x, sp.y, S, S, ang, spr, rk.p < 1 ? 0.6 : 1, rk.p < 1 ? 0.85 : 1, 1, al, rk.p < 1 ? 4 : 0);
        return;
      }
      var f = Math.min(1, rk.t / RK_T), h = rk.ph === 'up' ? f * f : (1 - f) * (1 - f), burn = rk.ph === 'up' ? f < 0.92 : f > 0.08;
      if (burn) { quad(high, sp.x, sp.y, S * 1.9 * (1 - h * 0.6), S * 1.9 * (1 - h * 0.6), 0, AM.brillo, 1, 0.72, 0.3, 0.95 * (1 - h), 1); quad(high, sp.x, sp.y, S * 0.8, S * 0.8, 0, AM.brillo, 1, 0.95, 0.8, 0.8 * (1 - h), 1); }
      quad(low, sp.x + 0.5 + h * 7, sp.y + 0.6 + h * 8, S * (1 - h * 0.5), S * (1 - h * 0.5), 0, AM.sombra, 0, 0, 0, 0.42 * (1 - h), 0);
      var sz = S * (1 + h * 2.4); quad(high, sp.x, sp.y - h * 3.5, sz, sz, ang, spr, 1, 1, 1, 1 - Math.max(0, h - 0.7) / 0.3, 0);
    }
    // hacia dónde baja una bajada: la de la escalera mira siempre hacia adentro; las viejas, hacia su escalón de abajo
    function slopeDir(q, i, j) {
      var k = j * q.w + i, d = q.dd[k], nd0 = onLane(q, i, j);
      if (nd0) { var bl = rampBlock(q, nd0); if (bl) return DIRS[bl.dir]; }
      for (var s2 = 0; s2 < 4; s2++) { var ni = i + DIRS[s2][0], nj = j + DIRS[s2][1], nd2 = ni < 0 || nj < 0 || ni >= q.w || nj >= q.h ? 0 : q.dd[nj * q.w + ni]; if (nd2 === d - 1) return [-DIRS[s2][0], -DIRS[s2][1]]; }
      return null;
    }
    // vista previa de la escalera (dónde quedan las bajadas) al marcar, agrandar o ver una cantera
    // vista previa del plan: los 3 de adelante (desde abajo) y el bolsillo (desde arriba) donde la máquina gira
    function drawPlanPrev(r, lc) {
      if (!lc) return; var q = { x0: r.x0, y0: r.y0, w: r.w, h: r.h, lc: lc }, L = laneLen(q, lc), WD = lc[1] ? r.w : r.h, tEnd = Math.min(4, L - 1), pEnd = Math.min(tEnd + 2, L - 1);
      for (var t = 2; t <= pEnd; t++) for (var x = 0; x < Math.min(4, WD); x++) { if (x < 2 && t > tEnd) continue; var p = lij(q, t, x); quad(low, r.x0 + p[0] + 0.5, r.y0 + p[1] + 0.5, 0.92, 0.92, 0, null, x < 2 ? 0.55 : 1, x < 2 ? 0.8 : 0.82, x < 2 ? 1 : 0.4, 0.28, 7); }
    }
    function drawLane(r, lc, a) {
      if (!lc) return;
      for (var nd = 1; nd <= 3; nd++) { var bl = rampBlock(r, nd, lc); if (!bl) continue; var D = DIRS[bl.dir], ang = Math.atan2(-D[0], D[1]), cx = 0, cy = 0; bl.all.forEach(function (t) { cx += t.i + 0.5; cy += t.j + 0.5; }); quad(high, r.x0 + cx / 4, r.y0 + cy / 4, 1.96, 1.96, ang, AM_.rampa, 0.35, 0.75, 1, a * (nd === 1 ? 1 : 0.6), 4); }
    }
    var AM_ = null;
    // taludes y bordes de una cantera (en la capa de abajo, o arriba de las máquinas para que el borde alto las tape)
    var digNow = new Map();
    function quarryEdges(q, BB, AM, filt) {
      var i, j, k, s, tx, ty, cx, cy, d, digM = digNow;
      var foot = function (ii, jj) { if (ii < 0 || jj < 0 || ii >= q.w || jj >= q.h) return false; var kk = jj * q.w + ii; return q.sp[kk] || q.dd[kk] > 0; };
      var dep = function (ii, jj) { return ii < 0 || jj < 0 || ii >= q.w || jj >= q.h ? 0 : q.dd[jj * q.w + ii]; };
        // 2) paredes de cada escalón (sombra arriba y a la izquierda, luz abajo y a la derecha)
        var nb = [[0, -1], [-1, 0], [0, 1], [1, 0]];
        for (j = 0; j < q.h; j++) for (i = 0; i < q.w; i++) {
          k = j * q.w + i; d = q.dd[k]; if (!d || q.rs[k]) continue; if (filt && !filt(q.x0 + i, q.y0 + j, d, 0)) continue;
          tx = q.x0 + i; ty = q.y0 + j; cx = tx + 0.5; cy = ty + 0.5;
          for (s = 0; s < 4; s++) {
            var nd = dep(i + nb[s][0], j + nb[s][1]); if (nd >= d) continue;
            // la pared muestra el material de esa capa (tierra, piedra gris, piedra oscura); arriba el borde, abajo el piso
            var th = Math.min(0.46, 0.22 * Math.min(2, d - nd) + 0.04 * Math.max(0, d - nd - 2) + 0.1), lit = s >= 2 ? 1 : 0.55, wc = WALLC[d] || WALLC[1];
            var ex = nb[s][0] * (0.5 - th / 2), ey = nb[s][1] * (0.5 - th / 2), wl = 1.012, wsx = 0, wsy = 0;
            var ni4 = i + nb[s][0], nj4 = j + nb[s][1]; if (ni4 >= 0 && nj4 >= 0 && ni4 < q.w && nj4 < q.h && q.rs[nj4 * q.w + ni4]) { var ol4 = onLane(q, ni4, nj4); if (ol4 && laneDone(q, ol4)) continue; }
            var dg = digM.size ? digM.get((tx + nb[s][0]) + ',' + (ty + nb[s][1])) : null;
            if (dg) {
              if (dg.D[0] === nb[s][0] && dg.D[1] === nb[s][1]) continue; // el frente: lo dibuja el talud que retrocede
              if (dg.D[0] === -nb[s][0] && dg.D[1] === -nb[s][1]) dg = null; // el de atrás queda entero
            }
            if (dg) {
              // al costado: solo queda talud en lo que falta cavar (y uno más bajo en lo ya cavado)
              var rem = Math.max(0, 1 - dg.f); wl = 1.012 * rem; wsx = dg.D[0] * (0.5 - rem / 2); wsy = dg.D[1] * (0.5 - rem / 2);
              if (d > dg.nd && rem < 0.98) { var th2 = Math.min(0.46, 0.22 * (d - dg.nd) + 0.1), e2 = 1 - rem; quad(BB, cx + nb[s][0] * (0.5 - th2 / 2) - dg.D[0] * (0.5 - e2 / 2), cy + nb[s][1] * (0.5 - th2 / 2) - dg.D[1] * (0.5 - e2 / 2), 1.06 * e2, th2, Math.atan2(nb[s][0], -nb[s][1]), AM.pared, wc[0] * lit, wc[1] * lit, wc[2] * lit, 1, 0); }
              if (rem < 0.02) continue;
            }
            quad(BB, cx + ex + wsx, cy + ey + wsy, wl, th, Math.atan2(nb[s][0], -nb[s][1]), AM.pared, wc[0] * lit, wc[1] * lit, wc[2] * lit, 1, 0);
            if (s < 2) { var sx2 = nb[s][0] * (0.5 - th - 0.14), sy2 = nb[s][1] * (0.5 - th - 0.14); quad(BB, cx + sx2, cy + sy2, s % 2 ? 0.3 : 1.05, s % 2 ? 1.05 : 0.3, 0, null, 0, 0, 0, 0.32, 7); }
          }
        }
        // 3) borde desmoronado: tierra que cae sobre el pasto o sobre el escalón de arriba (rompe el cuadrado)
        for (j = -1; j <= q.h; j++) for (i = -1; i <= q.w; i++) {
          var inF = foot(i, j), dHere = dep(i, j);
          if (filt && !filt(q.x0 + i, q.y0 + j, dHere, 1)) continue;
          for (s = 0; s < 4; s++) {
            var ni = i + nb[s][0], nj = j + nb[s][1];
            // este lado es "arriba" si el vecino está más hondo o si yo soy pasto y el vecino ya está pelado
            var lower = (inF && foot(ni, nj) && dep(ni, nj) > dHere) || (!inF && foot(ni, nj));
            if (lower && ni >= 0 && nj >= 0 && ni < q.w && nj < q.h && q.rs[nj * q.w + ni]) continue; // no tapar la entrada de una bajada
            if (!lower) continue;
            tx = q.x0 + i; ty = q.y0 + j; cx = tx + 0.5; cy = ty + 0.5;
            if (digM.size && digM.has(tx + ',' + ty)) continue;
            var h1 = hsh(tx, ty, 20 + s), h2 = hsh(tx, ty, 30 + s), outer = !inF;
            // afuera (sobre el pasto) el labio es más ancho y desparejo: así el hoyo no queda cuadrado
            var L = outer ? 1.1 + h1 * 0.6 : 1.15 + h1 * 0.35, H = outer ? 0.45 + h2 * 0.55 : 0.42 + h2 * 0.22;
            var off = 0.5 - H / 2 + 0.04 + (h1 - 0.5) * 0.08, sl = (hsh(tx, ty, 60 + s) - 0.5) * (outer ? 0.35 : 0.12);
            // el labio mira hacia afuera del hoyo: su borde irregular apunta lejos del vecino más hondo
            var la = Math.atan2(-nb[s][0], nb[s][1]), px2 = cx + nb[s][0] * off - nb[s][1] * sl, py2 = cy + nb[s][1] * off + nb[s][0] * sl;
            quad(BB, px2, py2, L, H, la + (h2 - 0.5) * (outer ? 0.25 : 0.08), AM.labio, 1, 1, 1, 0.95, 0);
            // a veces la tierra se come un poco más de pasto (mancha que sale del borde)
            if (outer && hsh(tx, ty, 70 + s) < 0.45) { var bs = 0.45 + hsh(tx, ty, 80 + s) * 0.5, bo = 0.5 - bs * 0.32; quad(BB, cx + nb[s][0] * bo - nb[s][1] * sl * 1.6, cy + nb[s][1] * bo + nb[s][0] * sl * 1.6, bs, bs * 0.8, hsh(tx, ty, 90 + s) * 6, AM.mancha, 0.92, 0.92, 0.92, 0.9, 0); }
          }
          // esquinas: una mancha de tierra para que no quede en ángulo recto
          if (!inF) { var dg = 0; for (s = 0; s < 4; s++) { var di = s & 1 ? 1 : -1, dj = s & 2 ? 1 : -1; if (foot(i + di, j + dj) && !foot(i + di, j) && !foot(i, j + dj)) quad(BB, q.x0 + i + 0.5 + di * 0.5, q.y0 + j + 0.5 + dj * 0.5, 0.75, 0.75, hsh(i, j, 40 + s) * 6, AM.mancha, 1, 1, 1, 0.9, 0); } }
        }
    }
    // la máquina está dentro del hoyo: los taludes a su altura y los bordes más altos que la rodean se dibujan encima de ella
    function edgesOverMachines(AM) {
      var ms = st.bld.filter(function (b) { return b.p >= 1; }).map(function (b) { return { x: b.x, y: b.y, d: depthAt(Math.floor(b.x), Math.floor(b.y)) }; });
      if (!ms.length) return;
      st.q.forEach(function (q) {
        var near0 = ms.filter(function (m) { return m.x > q.x0 - 3 && m.y > q.y0 - 3 && m.x < q.x0 + q.w + 3 && m.y < q.y0 + q.h + 3; }); if (!near0.length) return;
        quarryEdges(q, high, AM, function (tx, ty, d, kind) {
          for (var n = 0; n < near0.length; n++) { var m = near0[n]; if (Math.abs(tx + 0.5 - m.x) > 1.9 || Math.abs(ty + 0.5 - m.y) > 1.9) continue; if (kind ? d < m.d : d <= m.d && m.d > 0) return true; }
          return false;
        });
      });
    }
    // muros como una sola pieza: tiras de centro a centro entre vecinos (recta, esquina, T, cruce y diagonal lisa),
    // postes en cada unión, parapeto, franja de la facción, musgo o polvo según el bioma, luces de noche y niveles
    function wallTint(lv) { return lv === 2 ? [1, 0.84, 0.72] : lv === 3 ? [0.8, 0.8, 0.83] : lv === 4 ? [0.86, 0.9, 0.96] : [1, 1, 1]; }
    // placas de cada refuerzo: cobre, hierro oscuro, metal claro
    function plateTint(lv) { return lv === 2 ? [1.05, 0.62, 0.38] : lv === 3 ? [0.6, 0.58, 0.58] : [1, 1, 1]; }
    function biomeDirt(x, y) {
      var W = root.ExorWorld; if (!W) return null; var b = world.tileInfo(x, y).biome, B = W.B;
      if (b === B.verdalis || b === B.sylvaren || b === B.mirelos || b === B.velmora || b === B.lumivar) return [0.42, 0.62, 0.3];
      if (b === B.askaran || b === B.ocreth || b === B.kharnak) return [0.85, 0.72, 0.5];
      if (b === B.nivaria || b === B.cryhalis) return [0.92, 0.96, 1];
      return null;
    }
    function drawWalls(AM, vx0, vx1, vy0, vy1) {
      var segs = [], nodes = [], towerOf = new Map(), towers = [], night = sun < 0.35;
      function inV(x, y) { return x > vx0 - 2 && x < vx1 + 2 && y > vy0 - 2 && y < vy1 + 2; }
      // torres: 4 muros sueltos en cuadrado
      st.walls.forEach(function (w) {
        if (w.p < 1 || towerOf.has(w)) return;
        var a1 = wallSet.get((w.x + 1) + ',' + w.y), a2 = wallSet.get(w.x + ',' + (w.y + 1)), a3 = wallSet.get((w.x + 1) + ',' + (w.y + 1));
        if ([a1, a2, a3].every(function (m) { return m && !isRun(m) && m.p >= 1 && !towerOf.has(m); })) { var T = { x: w.x, y: w.y, lv: Math.min(w.lv, a1.lv, a2.lv, a3.lv) }; [w, a1, a2, a3].forEach(function (m) { towerOf.set(m, T); }); towers.push(T); }
      });
      function single(x, y) { var m = wallSet.get(x + ',' + y); return m && !isRun(m) ? m : null; }
      function proj(px, py, r) { var ax = r.x0 + 0.5, ay = r.y0 + 0.5, bx = r.x1 + 0.5, by = r.y1 + 0.5, dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L2)); return [ax + dx * t, ay + dy * t]; }
      st.walls.forEach(function (w) {
        var cx = w.x + 0.5, cy = w.y + 0.5; if (!inV(cx, cy)) return;
        var tw = towerOf.get(w);
        [[1, 0], [0, 1]].forEach(function (d) { var n = single(w.x + d[0], w.y + d[1]); if (n && !(tw && towerOf.get(n) === tw)) segs.push({ x0: cx, y0: cy, x1: cx + d[0], y1: cy + d[1], a: w, b: n }); });
        [[1, 1], [-1, 1]].forEach(function (d) { var n = single(w.x + d[0], w.y + d[1]); if (n && !wallSet.has((w.x + d[0]) + ',' + w.y) && !wallSet.has(w.x + ',' + (w.y + d[1]))) segs.push({ x0: cx, y0: cy, x1: cx + d[0], y1: cy + d[1], a: w, b: n }); });
        // pegado a un tramo: se une al punto más cercano del tramo (unión en T)
        [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) { var r = wallSet.get((w.x + d[0]) + ',' + (w.y + d[1])); if (r && isRun(r)) { var p2 = proj(cx, cy, r); if (Math.hypot(p2[0] - cx, p2[1] - cy) < 1.5) segs.push({ x0: cx, y0: cy, x1: p2[0], y1: p2[1], a: w, b: r }); } });
        if (!tw) nodes.push({ x: cx, y: cy, w: w });
      });
      (st.wr || []).forEach(function (r) {
        var ax = r.x0 + 0.5, ay = r.y0 + 0.5, bx = r.x1 + 0.5, by = r.y1 + 0.5; if (!inV(Math.min(ax, bx), Math.min(ay, by)) && !inV(Math.max(ax, bx), Math.max(ay, by)) && !inV((ax + bx) / 2, (ay + by) / 2)) return;
        var L = Math.hypot(bx - ax, by - ay), n = Math.max(1, Math.round(L));
        for (var k = 0; k < n; k++) segs.push({ x0: ax + (bx - ax) * k / n, y0: ay + (by - ay) * k / n, x1: ax + (bx - ax) * (k + 1) / n, y1: ay + (by - ay) * (k + 1) / n, a: r, b: r });
        [[r.x0, r.y0], [r.x1, r.y1]].forEach(function (e, ei) {
          if (!single(e[0], e[1])) nodes.push({ x: e[0] + 0.5, y: e[1] + 0.5, w: r });
          // la punta toca otro tramo: se une a él
          for (var oy = -1; oy <= 1; oy++) for (var ox = -1; ox <= 1; ox++) { var o2 = wallSet.get((e[0] + ox) + ',' + (e[1] + oy)); if (o2 && isRun(o2) && o2 !== r) { var p3 = proj(e[0] + 0.5, e[1] + 0.5, o2); if (Math.hypot(p3[0] - e[0] - 0.5, p3[1] - e[1] - 0.5) < 1.5 && Math.hypot(p3[0] - e[0] - 0.5, p3[1] - e[1] - 0.5) > 0.05) segs.push({ x0: e[0] + 0.5, y0: e[1] + 0.5, x1: p3[0], y1: p3[1], a: r, b: o2 }); } }
        });
        // postes intermedios repartidos parejos (simétricos respecto del centro del tramo)
        var nm = Math.max(0, Math.round(L / 3) - 1); for (var m = 1; m <= nm; m++) nodes.push({ x: ax + (bx - ax) * m / (nm + 1), y: ay + (by - ay) * m / (nm + 1), w: r, mid: true });
      });
      // 3 o más muros sueltos en línea (recta o diagonal) se ven como un tramo alargado: sin poste en cada casilla, postes parejos
      var noPost = new Set();
      [[1, 0], [0, 1], [1, 1], [1, -1]].forEach(function (d) {
        var diag = d[0] && d[1];
        function nb(x, y) { var m2 = single(x, y); if (!m2 || towerOf.has(m2)) return null; return m2; }
        function link(x, y) { return nb(x + d[0], y + d[1]) && (!diag || (!wallSet.has((x + d[0]) + ',' + y) && !wallSet.has(x + ',' + (y + d[1])))); }
        st.walls.forEach(function (w) {
          if (towerOf.has(w) || w.p < 1) return; var px0 = w.x - d[0], py0 = w.y - d[1]; if (nb(px0, py0) && link(px0, py0)) return; // no es el inicio de la línea
          var line = [w], x = w.x, y = w.y; while (link(x, y)) { x += d[0]; y += d[1]; line.push(single(x, y)); }
          if (line.length < 3 || line.some(function (m2) { return m2.p < 1; })) return;
          for (var i = 1; i < line.length - 1; i++) {
            var m3 = line[i], cn = 0; [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (e) { if (wallSet.has((m3.x + e[0]) + ',' + (m3.y + e[1]))) cn++; });
            if (cn <= (diag ? 0 : 2)) noPost.add(m3);
          }
          var ax = w.x + 0.5, ay = w.y + 0.5, bx = x + 0.5, by = y + 0.5, L = Math.hypot(bx - ax, by - ay), nm = Math.max(0, Math.round(L / 3) - 1);
          for (var k = 1; k <= nm; k++) nodes.push({ x: ax + (bx - ax) * k / (nm + 1), y: ay + (by - ay) * k / (nm + 1), w: w, mid: true });
        });
      });
      nodes = nodes.filter(function (nd) { return nd.mid || !noPost.has(nd.w); });
      function built(sg) { return sg.a.p >= 1 && sg.b.p >= 1; }
      // sombra, cuerpo, refuerzo, musgo, franja de facción, energía
      segs.forEach(function (sg) { if (built(sg)) seg(high, sg.x0 + 0.2, sg.y0 + 0.28, sg.x1 + 0.2, sg.y1 + 0.28, 0.92, AM.sombra, 0, 0, 0, 0.45, 0); });
      segs.forEach(function (sg) {
        var lv = Math.min(sg.a.lv || 1, sg.b.lv || 1), tc = wallTint(lv), L = Math.hypot(sg.x1 - sg.x0, sg.y1 - sg.y0), ex = (sg.x1 - sg.x0) / (L || 1) * 0.06, ey = (sg.y1 - sg.y0) / (L || 1) * 0.06;
        if (!built(sg)) { seg(high, sg.x0, sg.y0, sg.x1, sg.y1, 0.82, AM.muroS, 0.35, 0.75, 1, 0.5, 4); return; }
        seg(high, sg.x0 - ex, sg.y0 - ey, sg.x1 + ex, sg.y1 + ey, 0.84, AM.muroS, tc[0], tc[1], tc[2], 1, 0);
        if (lv >= 2) { var pt = plateTint(lv); seg(high, sg.x0, sg.y0, sg.x1, sg.y1, 0.84, AM.muroM, pt[0], pt[1], pt[2], 0.95, 0); }
        var dc = lv === 1 ? biomeDirt((sg.x0 + sg.x1) / 2, (sg.y0 + sg.y1) / 2) : null;
        if (dc && hsh(Math.floor(sg.x0 * 2), Math.floor(sg.y0 * 2), 3) < 0.6) seg(high, sg.x0, sg.y0, sg.x1, sg.y1, 0.8, AM.musgo, dc[0], dc[1], dc[2], 0.45, 0);
      });
      // postes en cada unión
      nodes.forEach(function (nd) {
        var w = nd.w, lv = w.lv || 1, tc = wallTint(lv), sz = nd.mid ? 0.7 : 0.94;
        if (w.p < 1) { quad(high, nd.x, nd.y, sz, sz, 0, AM.muroP, 0.35, 0.75, 1, 0.4 + 0.5 * w.p, 4); return; }
        quad(high, nd.x + 0.16, nd.y + 0.22, sz + 0.06, sz + 0.06, 0, AM.sombra, 0, 0, 0, 0.4, 0);
        quad(high, nd.x, nd.y, sz, sz, 0, AM.muroP, tc[0], tc[1], tc[2], 1, 0);
        if (w.dmg > 0) quad(high, nd.x, nd.y, sz, sz, 0, AM.grieta, 1, 1, 1, Math.min(0.9, w.dmg), 0);
        if (night && !nd.mid && hsh(Math.floor(nd.x), Math.floor(nd.y), 7) < 0.45) quad(high, nd.x, nd.y, 0.9, 0.9, 0, AM.brillo, 1, 0.85, 0.55, 0.4 * (1 - sun / 0.35), 1);
        if (selW === w && mode === 'construir') quad(high, nd.x, nd.y, sz + 0.25, sz + 0.25, 0, null, FC[0], FC[1], FC[2], 0.5, 5);
      });
      towers.forEach(function (T) {
        var cx = T.x + 1, cy = T.y + 1; if (!inV(cx, cy)) return; var tc = wallTint(T.lv);
        quad(high, cx + 0.45, cy + 0.6, 2.4, 2.4, 0, AM.sombra, 0, 0, 0, 0.55, 0);
        quad(high, cx, cy, 2.12, 2.12, 0, AM.torre, tc[0], tc[1], tc[2], 1, 0);
        quad(high, cx, cy, 0.5, 0.5, 0, AM.brillo, FC[0], FC[1], FC[2], 0.55 + 0.25 * Math.sin(time * 2 + T.x), 1);
        if (night) { var ba = time * 0.7 + T.x * 1.7, bl = 4.5; quad(high, cx + Math.cos(ba) * bl / 2, cy + Math.sin(ba) * bl / 2, bl, 1.3, ba, AM.brillo, 1, 0.95, 0.8, 0.22 * (1 - sun / 0.35), 1); }
      });
      // muro elegido: puntos brillantes en sus extremos (se arrastran) y el tramo fantasma en tiempo real
      if (selW && mode === 'construir' && (st.walls.indexOf(selW) >= 0 || st.wr.indexOf(selW) >= 0)) wallEnds(selW).forEach(function (e) { var pu = 0.55 + 0.15 * Math.sin(time * 5); quad(high, e[0] + 0.5, e[1] + 0.5, pu, pu, 0, AM.brillo, FC[0], FC[1], FC[2], 0.95, 1); quad(high, e[0] + 0.5, e[1] + 0.5, 0.22, 0.22, 0, null, 1, 1, 1, 1, 7); });
      if (wDrag && wDrag.c) { var ok = !wDrag.c.why, gc = ok ? [0.35, 0.75, 1] : [1, 0.32, 0.3], a = wDrag.a, b = wDrag.b; seg(high, a[0] + 0.5, a[1] + 0.5, b[0] + 0.5, b[1] + 0.5, 0.84, AM.muroS, gc[0], gc[1], gc[2], 0.6, 4); quad(high, b[0] + 0.5, b[1] + 0.5, 0.94, 0.94, 0, AM.muroP, gc[0], gc[1], gc[2], 0.6, 4); }
    }
    // puente de verdad: estribos en las orillas, pilares en el agua repartidos parejos (con ondas), tablero según el material,
    // barandas a los dos lados y faroles simétricos que se prenden de noche; se arma tramo por tramo
    function drawBridge(AM, b, ghost) {
      // un solo puente: losa de hormigón, columnas cuadradas de cemento en las 4 esquinas y al medio de cada lado (una cada ~6 casillas),
      // y vigas reticuladas de acero (como la pluma de una grúa torre) por los dos lados largos y cruzando las dos puntas
      var wd = b.w || 2, c = bandCenter(b, wd), dx = c.x1 - c.x0, dy = c.y1 - c.y0, L = Math.hypot(dx, dy), ang = Math.atan2(dy, dx), ca = L ? dx / L : 1, sa = L ? dy / L : 0, nx = -sa, ny = ca;
      var Lt = L + 1, n = Math.max(1, Math.round(Lt)), sl = Lt / n, built = ghost ? 0 : b.p >= 1 ? n : Math.floor(b.p * n + 1e-6), night = sun < 0.35;
      var deck = AM.pteC3 || AM.pteC, col = AM.pilarQ || AM.pilar, bm = (b.m === 'hierro' ? AM.celosiaFe : b.m === 'metal' ? AM.celosia : AM.celosiaCu) || AM.celosia, gc = ghost || [0.35, 0.75, 1], ga = ghost ? 0.5 : 0.45;
      function P(u, v) { return { x: c.x0 + ca * u + nx * v, y: c.y0 + sa * u + ny * v }; }
      var vb = wd / 2 + 0.25, u0 = -0.5 + 0.22, u1 = Lt - 0.5 - 0.22, uB = -0.5 + built * sl, done = b.p >= 1 && !ghost;
      // columnas: las 4 esquinas y las del medio
      var nm = L >= 4.5 ? Math.max(1, Math.round(L / 6)) : 0, cu = [u0]; for (var i = 1; i <= nm; i++) cu.push(u0 + (u1 - u0) * i / (nm + 1)); cu.push(u1);
      // sombra sobre el agua (losa y vigas)
      if (!ghost && built > 0) { var s0 = P(-0.5 + built * sl / 2, 0); quad(low, s0.x + 0.35, s0.y + 0.5, built * sl, wd + 0.8, ang, AM.sombra, 0, 0, 0, 0.42, 0); }
      for (var k = 0; k < n; k++) { var uc = -0.5 + (k + 0.5) * sl, q2 = P(uc, 0); if (k < built) quad(low, q2.x, q2.y, sl + 0.02, wd, ang, deck, 1, 1, 1, 1, 0); else quad(low, q2.x, q2.y, sl + 0.02, wd, ang, deck, gc[0], gc[1], gc[2], ga, 4); }
      // vigas por los lados largos (de a un tramo) y cruzando la losa en cada par de columnas (puntas y medio)
      if (bm) {
        for (k = 0; k < n; k++) { var uk = -0.5 + (k + 0.5) * sl, on = k < built; [-1, 1].forEach(function (sd) { var qb = P(uk, sd * vb); quad(low, qb.x, qb.y, sl + 0.02, 0.5, ang, bm, on ? 1 : gc[0], on ? 1 : gc[1], on ? 1 : gc[2], on ? 1 : ga, on ? 0 : 4); }); }
        cu.forEach(function (u) { var on = !ghost && (u <= uB + 0.3 || done), cw = 2 * vb, ns = Math.max(1, Math.round(cw)), cs = cw / ns; for (var m2 = 0; m2 < ns; m2++) { var qe = P(u, -vb + (m2 + 0.5) * cs); quad(low, qe.x, qe.y, cs + 0.02, 0.5, ang + Math.PI / 2, bm, on ? 1 : gc[0], on ? 1 : gc[1], on ? 1 : gc[2], on ? 1 : ga, on ? 0 : 4); } });
      }
      cu.forEach(function (u, ci) {
        var on = !ghost && (u <= uB + 0.3 || done); [-1, 1].forEach(function (sd) {
          var q = P(u, sd * vb);
          if (on && world.tileInfo(q.x, q.y).water) { var r0 = (time * 0.5 + ci * 0.37 + (sd > 0 ? 0.5 : 0)) % 1; quad(low, q.x, q.y, 0.8 + r0 * 0.8, 0.8 + r0 * 0.8, 0, null, 0.8, 0.92, 1, 0.18 * (1 - r0), 5); }
          var bank = (ci === 0 || ci === cu.length - 1) && !!AM.pilarB, cz = bank ? 1.12 : 0.72, cs2 = bank ? AM.pilarB : col; // las de la orilla: más robustas, con zapata y contrafuertes
          if (on) { quad(low, q.x + 0.12, q.y + 0.18, cz + 0.06, cz + 0.06, ang, AM.sombra, 0, 0, 0, 0.45, 0); quad(low, q.x, q.y, cz, cz, ang, cs2, 1, 1, 1, 1, 0);
            if (bank && AM.placaAc) { var pt = b.m === 'hierro' ? [0.62, 0.6, 0.58] : b.m === 'metal' ? [1, 1, 1] : [1, 0.62, 0.42]; quad(low, q.x, q.y, 0.42, 0.42, ang, AM.placaAc, pt[0], pt[1], pt[2], 1, 0); } }
          else quad(low, q.x, q.y, cz, cz, ang, cs2, gc[0], gc[1], gc[2], ga, 4);
          // una luz arriba de las columnas de las esquinas
          if (on && done && (ci === 0 || ci === cu.length - 1)) { if (night) quad(high, q.x, q.y, 1.2, 1.2, 0, AM.brillo, 1, 0.85, 0.55, 0.45 * (1 - sun / 0.35), 1); quad(low, q.x, q.y, 0.14, 0.14, ang, null, 1, 0.92, 0.7, 1, 3); }
        });
      });
    }
    function drawStage2(AM, ctx) {
      AM_ = AM;
      var vx0 = ctx.cam.x - ctx.hw - 2, vx1 = ctx.cam.x + ctx.hw + 2, vy0 = ctx.cam.y - ctx.hh - 2, vy1 = ctx.cam.y + ctx.hh + 2;
      // puentes (sobre el agua)
      st.br.forEach(function (b) { var bc = bandCenter(b, b.w || 2); if (Math.max(bc.x0, bc.x1) < vx0 - 2 || Math.min(bc.x0, bc.x1) > vx1 + 2 || Math.max(bc.y0, bc.y1) < vy0 - 2 || Math.min(bc.y0, bc.y1) > vy1 + 2) return; drawBridge(AM, b, null); });
      drawCam(AM, vx0, vx1, vy0, vy1);
      // canteras: suelo pelado o cavado, paredes con sombra, borde desmoronado, montones y charcos
      var wetA = R.lastWet ? R.lastWet() : 0;
      // casillas que se están cavando ahora: su talud lo dibuja drawDigFaces, que lo va haciendo retroceder
      var digM = digNow = new Map(); st.bld.forEach(function (b) { var J = b.job; if (!J || J.ph !== 'cavar' || !J.q) return; [[J.i, J.j], J.i2 !== undefined ? [J.i2, J.j2] : null].forEach(function (t) { if (t) digM.set((J.q.x0 + t[0]) + ',' + (J.q.y0 + t[1]), { f: J.f || 0, D: J.dir, nd: J.nd }); }); });
      st.q.forEach(function (q) {
        if (q.x0 + q.w + 3 < vx0 || q.x0 - 3 > vx1 || q.y0 + q.h + 3 < vy0 || q.y0 - 3 > vy1) return;
        var i, j, k, s, tx, ty, cx, cy, d, maxDug = 0;
        var foot = function (ii, jj) { if (ii < 0 || jj < 0 || ii >= q.w || jj >= q.h) return false; var kk = jj * q.w + ii; return q.sp[kk] || q.dd[kk] > 0; };
        var dep = function (ii, jj) { return ii < 0 || jj < 0 || ii >= q.w || jj >= q.h ? 0 : q.dd[jj * q.w + ii]; };
        for (k = 0; k < q.dd.length; k++) if (q.dd[k] > maxDug) maxDug = q.dd[k];
        // 1) el suelo
        for (j = 0; j < q.h; j++) for (i = 0; i < q.w; i++) {
          k = j * q.w + i; d = q.dd[k]; if (!d && !q.sp[k]) continue;
          tx = q.x0 + i; ty = q.y0 + j; cx = tx + 0.5; cy = ty + 0.5;
          var hh = hsh(tx, ty, 1), sh = fsh(d) * (0.93 + hh * 0.12), rot = ((hsh(tx, ty, 2) * 4) | 0) * Math.PI / 2;
          var onl = q.rs[k] ? onLane(q, i, j) : 0;
          if (onl && laneDone(q, onl)) continue; // las bajadas de 2 x 2 se dibujan enteras más abajo
          if (q.rs[k]) {
            var ux = 0, uy = 0, sd0 = slopeDir(q, i, j); if (sd0) { ux = sd0[0]; uy = sd0[1]; }
            var ang = Math.atan2(-ux, uy);
            if (q.rs[k] === 3) quad(low, cx, cy, 1.04, 1.04, ang, AM.rampa, 1, 1, 1, 1, 0);
            else { var gr = q.rs[k] === 2 ? 0.72 : 1; quad(low, cx, cy, 1.04, 1.04, ang, AM.cuesta, gr, gr * (q.rs[k] === 2 ? 1.02 : 1), gr * (q.rs[k] === 2 ? 1.08 : 1), 1, 0); }
          } else if (d) { var ssh = fsh(d) * softShade(tx, ty); quad(low, cx, cy, 1.012, 1.012, 0, tileUV(d, tx, ty, -0.006, -0.006, 1.006, 1.006), ssh * ltint(d, 0), ssh * ltint(d, 1), ssh * ltint(d, 2), 1, 0); }
          else quad(low, cx, cy, 1.03, 1.03, rot, AM.capa0, sh, sh, sh, 1, 0);
        }
        // 1b) las bajadas del camino: una sola rampa de 2 x 2. A los costados, taludes en cuña que siguen la pendiente
        // (del alto de arriba al de abajo), esquinas gastadas, más oscura abajo y huellas de orugas a lo largo.
        for (var lnd = 1; lnd <= 3; lnd++) {
          if (!laneDone(q, lnd)) continue; var rb = rampBlock(q, lnd); if (!rb) continue;
          var RD = DIRS[rb.dir], RP = [-RD[1], RD[0]], rang = Math.atan2(-RD[0], RD[1]), rcx = 0, rcy = 0, rk = rb.A[0].j * q.w + rb.A[0].i;
          rb.all.forEach(function (t) { rcx += t.i + 0.5; rcy += t.j + 0.5; }); rcx = q.x0 + rcx / 4; rcy = q.y0 + rcy / 4;
          var rmat = lnd >= 2 ? 0.86 : 1;
          if (q.rs[rk] === 3) quad(low, rcx, rcy, 2.02, 2.02, rang, AM.rampa, 1, 1, 1, 1, 0);
          else { var rg = q.rs[rk] === 2 ? 0.72 : 1; quad(low, rcx, rcy, 2.02, 2.02, rang, AM.cuesta, rg * rmat, rg * (q.rs[rk] === 2 ? 1.02 : 1) * rmat, rg * (q.rs[rk] === 2 ? 1.08 : 1) * rmat, 1, 0); }
          // sombra según la pendiente: clara arriba, oscura abajo
          quad(low, rcx, rcy, 2.0, 2.0, rang, null, 0, 0, 0, 0.3, 9);
          quad(low, rcx - RD[0] * 0.5, rcy - RD[1] * 0.5, 2.0, 1.0, rang + Math.PI, null, 1, 0.95, 0.85, 0.1, 9);
          // huellas de las orugas, solo en la rampa (por ahí pasa siempre la máquina)
          for (var hs = -1; hs <= 1; hs += 2) seg(low, rcx + RP[0] * hs * 0.66 - RD[0] * 0.98, rcy + RP[1] * hs * 0.66 - RD[1] * 0.98, rcx + RP[0] * hs * 0.66 + RD[0] * 0.98, rcy + RP[1] * hs * 0.66 + RD[1] * 0.98, 0.3, null, 0.08, 0.05, 0.03, 0.22, 3);
          // costados: cuña de talud contra lo que haya al lado (pared de la cantera arriba o el hoyo más hondo)
          for (var sg3 = -1; sg3 <= 1; sg3 += 2) {
            for (var u4 = 0; u4 < 4; u4++) {
              var uc = -0.75 + u4 * 0.5, along = uc + 1, hRamp = (lnd - 1) + along / 2;
              var ex0 = rcx + RD[0] * uc + RP[0] * sg3 * 1.0, ey0 = rcy + RD[1] * uc + RP[1] * sg3 * 1.0;
              var nbx = Math.floor(ex0 + RP[0] * sg3 * 0.5), nby = Math.floor(ey0 + RP[1] * sg3 * 0.5), ni3 = nbx - q.x0, nj3 = nby - q.y0;
              var dn = ni3 < 0 || nj3 < 0 || ni3 >= q.w || nj3 >= q.h ? 0 : q.dd[nj3 * q.w + ni3];
              if (ni3 >= 0 && nj3 >= 0 && ni3 < q.w && nj3 < q.h && q.rs[nj3 * q.w + ni3] && onLane(q, ni3, nj3)) continue;
              var df = hRamp - dn; if (Math.abs(df) < 0.04) continue;
              var thw = 0.22 * Math.abs(df) + 0.05, out = df > 0 ? -1 : 1; // df > 0: la rampa está más honda, el talud sube hacia el vecino
              var nbs = df > 0 ? [RP[0] * sg3, RP[1] * sg3] : [-RP[0] * sg3, -RP[1] * sg3], lit3 = (nbs[1] > 0 || nbs[0] > 0) ? 1 : 0.55;
              var wcol = WALLC[Math.max(1, Math.min(12, Math.ceil(df > 0 ? hRamp : dn)))] || WALLC[1];
              var wx = ex0 + RP[0] * sg3 * out * thw / 2, wy = ey0 + RP[1] * sg3 * out * thw / 2;
              quad(low, wx, wy, 0.52, thw, Math.atan2(nbs[0], -nbs[1]), AM.pared, wcol[0] * lit3, wcol[1] * lit3, wcol[2] * lit3, 1, 0);
            }
            // esquinas gastadas donde la rampa toca el talud
            for (var ce = -1; ce <= 1; ce += 2) quad(low, rcx + RP[0] * sg3 * 0.95 + RD[0] * ce * 0.95, rcy + RP[1] * sg3 * 0.95 + RD[1] * ce * 0.95, 0.5, 0.42, hsh(rcx, rcy, 33 + sg3 + ce) * 6, AM.mancha, 0.85, 0.8, 0.75, 0.75, 0);
          }
        }
        quarryEdges(q, low, AM, null);
        // 4) charcos cuando llueve, en lo más hondo
        if (wetA > 0.05 && maxDug) for (k = 0; k < q.dd.length; k++) {
          if (q.dd[k] !== maxDug || q.rs[k]) continue; tx = q.x0 + k % q.w; ty = q.y0 + ((k / q.w) | 0);
          if (hsh(tx, ty, 50) > 0.3) continue;
          quad(low, tx + 0.5 + (hsh(tx, ty, 51) - 0.5) * 0.3, ty + 0.5 + (hsh(tx, ty, 52) - 0.5) * 0.3, 0.75 + hsh(tx, ty, 53) * 0.4, 0.6, hsh(tx, ty, 54) * 3, AM.charco, 1, 1, 1, Math.min(1, wetA * 1.4), 0);
        }
        // 5) montones de tierra alrededor (crecen mientras se cava)
        var hp = heapSpots(q), nH = Math.min(hp.length, Math.floor((q.heap || 0) * 0.55));
        for (k = 0; k < nH; k++) {
          var hs = hp[k], grow = Math.min(1, ((q.heap || 0) * 0.55 - k) / 6), sz = hs.s * (0.55 + 0.45 * grow), stone = hs.stone && maxDug >= 2;
          quad(high, hs.x + 0.22, hs.y + 0.3, sz * 1.1, sz, 0, AM.sombra, 0, 0, 0, 0.4, 0);
          quad(high, hs.x, hs.y, sz, sz * 0.9, hs.a, AM[stone ? 'montonP' : 'monton'], 1, 1, 1, 1, 0);
        }
        if (mode === 'construir' && !q.cr) { outlineRect(q, FCD, selQ === q || growQ === q ? 1 : 0.8, selQ === q || growQ === q ? 0.2 : 0.13); if (selQ === q && !growQ && !q.cr) { ensureLane(q); drawLane(q, q.lc, 0.55); } }
        q.mr.forEach(function (m) { quad(low, q.x0 + m.i + 0.5, q.y0 + m.j + 0.5, 1.02, 1.02, 0, AM.rampa, 0.35, 0.75, 1, 0.5 + 0.4 * m.p, 4); });
      });
      drawWalls(AM, vx0, vx1, vy0, vy1);
      // puertas: dos hojas que se corren hacia los lados cuando una máquina tuya se acerca
      (st.doors || []).forEach(function (d) {
        var cx = d.x + d.w / 2, cy = d.y + d.h / 2; if (cx < vx0 - 2 || cx > vx1 + 2 || cy < vy0 - 2 || cy > vy1 + 2) return;
        var horiz = d.w >= d.h, L = horiz ? d.w : d.h, ang = horiz ? 0 : Math.PI / 2, ux = horiz ? 1 : 0, uy = horiz ? 0 : 1;
        if (d.p < 1) { quad(high, cx, cy, horiz ? d.w : d.h, 2, ang, AM.puertaH, 0.35, 0.75, 1, 0.4 + 0.5 * d.p, 4); return; }
        var near2 = st.bld.some(function (b) { return Math.hypot(b.x - cx, b.y - cy) < L / 2 + 2.4; }); d.o = (d.o || 0) + ((near2 ? 1 : 0) - (d.o || 0)) * 0.06;
        quad(low, cx, cy, L + 0.2, 1.2, ang, null, 0.12, 0.12, 0.13, 0.9, 8);
        var half = L / 2, sh = d.o * half * 0.92;
        [-1, 1].forEach(function (sg) { var px = cx + ux * sg * (half / 2 + sh), py = cy + uy * sg * (half / 2 + sh); quad(high, px + 0.15, py + 0.2, half, 1.5, ang, AM.sombra, 0, 0, 0, 0.35, 0); quad(high, px, py, half, 1.4, ang + (sg > 0 ? Math.PI : 0), AM.puertaH, 1, 1, 1, 1, 0); });
        [-1, 1].forEach(function (sg) { quad(high, cx + ux * sg * (half + 0.25), cy + uy * sg * (half + 0.25), 0.55, 2.0, ang, AM.muro, 0.8, 0.8, 0.8, 1, 0); });
      });
      // vistas previas
      if (mode === 'construir' && tool === 'cantera') {
        var pr = qp || (qa ? { x0: qa[0], y0: qa[1], w: 1, h: 1 } : null);
        if (pr) { var ok = qp && !qp.why; var col = !qp ? [1, 1, 1] : ok ? [0.35, 0.75, 1] : [1, 0.32, 0.3]; quad(low, pr.x0 + pr.w / 2, pr.y0 + pr.h / 2, pr.w, pr.h, 0, null, col[0], col[1], col[2], 0.16, 7); outlineRect(pr, col, 1, 0.16); if (qp && !qp.why) { if (growQ && dugAny(growQ)) { var ce = extRect(growQ, qp); if (!ce.why) { var cr = { x0: ce.x0, y0: ce.y0, w: ce.w, h: ce.h, side: ce.side }; cr.lc = extLane(cr); outlineRect(cr, [1, 0.85, 0.35], 1, 0.16); drawLane(cr, cr.lc, 0.8); drawPlanPrev(cr, cr.lc); } } else { var lc0 = growQ ? growLane(growQ, qp) : chooseLane(qp); drawLane(qp, lc0, 0.8); if (!growQ) drawPlanPrev(qp, lc0); } } }
      }
      if (mode === 'construir' && tool === 'puente' && brA) {
        // en tiempo real: hasta la segunda orilla, o hasta donde está el dron mientras no la tocas
        var e = brP || [Math.floor(pos.x), Math.floor(pos.y)], cb = checkBridge(brA, e), colb = !cb.why ? [0.35, 0.75, 1] : [1, 0.32, 0.3];
        bandTiles(brA[0], brA[1], e[0], e[1], brW).forEach(function (t) { quad(low, t[0] + 0.5, t[1] + 0.5, 1, 1, 0, null, colb[0], colb[1], colb[2], 0.3, 5); });
        if (Math.hypot(e[0] - brA[0], e[1] - brA[1]) > 0.5) drawBridge(AM, { x0: brA[0], y0: brA[1], x1: e[0], y1: e[1], p: 0, w: brW, m: brM }, colb);
      }
    }

    // ================= Máquinas mineras: terreno de la cantera, caminos, IA y efectos =================
    // Todo lo que cambia entre un tipo de máquina y otro está en MACHINES (arriba): carga, velocidad,
    // consumo, tiempo de cavado y ancho del carril. Las próximas máquinas solo agregan una entrada ahí.
    function spec(b) { return MACHINES[b.k] || MACHINES.minera; }
    // ---- terreno ----
    // dd: profundidad (0-3), sp: pasto quitado (1), rs: bajada (0 no, 1 tierra, 2 piedra, 3 mortero)
    function qIdx(q, tx, ty) { return (ty - q.y0) * q.w + (tx - q.x0); }
    function slopeAt(tx, ty) { var q = qAt(tx, ty); return q ? q.rs[qIdx(q, tx, ty)] : 0; }
    function strippedAt(tx, ty) { var q = qAt(tx, ty); return q ? q.sp[qIdx(q, tx, ty)] || q.dd[qIdx(q, tx, ty)] > 0 : false; }
    // la caja de la cantera agrandada en 1 (el anillo de afuera también sirve para caminar)
    function inBox(q, tx, ty) { return tx >= q.x0 - 1 && ty >= q.y0 - 1 && tx <= q.x0 + q.w && ty <= q.y0 + q.h; }
    function boxOf(tx, ty) { for (var i = 0; i < st.q.length; i++) if (inBox(st.q[i], tx, ty)) return st.q[i]; return null; }
    // ¿se puede pasar de la casilla a a la b? (vecinas) — mismo nivel, o un escalón de 1 por una bajada
    function blockedOut(tx, ty) { return (IND && IND.occupied(tx, ty)) || !!bigAt(tx, ty) || wet(tx, ty) || wallSet.has(tx + ',' + ty) || nearCoreOrPanel(tx, ty, 0.1) || !!solidObj(tx, ty, !!qAt(tx, ty)); }
    function stepOK(ax, ay, bx, by, M) {
      if (ax === bx && ay === by) return true;
      var qb = qAt(bx, by);
      if (qb && IND && IND.occupied(bx, by)) return false;
      if (!qb && (M ? M(bx, by) : blockedOut(bx, by))) return false;
      var da = depthAt(ax, ay), db = depthAt(bx, by), sx = bx - ax, sy = by - ay;
      // una bajada se usa solo de frente: a lo largo de su dirección se entra y se sale (arriba o abajo), nunca de costado.
      // Dentro de la misma rampa de 2 de ancho sí se puede correr al lado.
      var sa = slopeAt(ax, ay) > 0, sb = slopeAt(bx, by) > 0;
      if (sa || sb) {
        var ua = sa ? sdAt(ax, ay) : null, ub = sb ? sdAt(bx, by) : null;
        var sameRamp = sa && sb && da === db && ua && ub && ua[0] === ub[0] && ua[1] === ub[1];
        if (!sameRamp) {
          if (ua && !(Math.abs(sx) === Math.abs(ua[0]) && Math.abs(sy) === Math.abs(ua[1]))) return false;
          if (ub && !(Math.abs(sx) === Math.abs(ub[0]) && Math.abs(sy) === Math.abs(ub[1]))) return false;
        }
      }
      if (da === db) return true;
      if (Math.abs(da - db) !== 1) return false;
      if (da > db) { if (!(slopeAt(ax, ay) > 0)) return false; var u = sdAt(ax, ay); return !u || (u[0] === -sx && u[1] === -sy); }
      if (!(slopeAt(bx, by) > 0)) return false; var v = sdAt(bx, by); return !v || (v[0] === sx && v[1] === sy);
    }
    // paso que cruza en diagonal (el centro de la máquina va justo sobre la línea entre 2 casillas): vale si se puede por uno de los 2 lados
    function stepOK2(ax, ay, bx, by) {
      if (ax === bx || ay === by) return stepOK(ax, ay, bx, by);
      return (stepOK(ax, ay, bx, ay) && stepOK(bx, ay, bx, by)) || (stepOK(ax, ay, ax, by) && stepOK(ax, by, bx, by));
    }
    function sdAt(tx, ty) { var q = qAt(tx, ty); return q ? slopeDir(q, tx - q.x0, ty - q.y0) : null; }
    function slopeSpeed(tx, ty) { var r = slopeAt(tx, ty); return r === 3 ? 0.9 : r ? 0.55 : 1; }
    // ---- caminos (BFS sobre la caja de la cantera) ----
    function boxBFS(q, sx, sy) {
      var W = q.w + 2, H = q.h + 2, ox = q.x0 - 1, oy = q.y0 - 1, N = W * H, prev = new Int32Array(N).fill(-2), Qa = [];
      var s = (sy - oy) * W + (sx - ox); if (sx < ox || sy < oy || sx >= ox + W || sy >= oy + H) return null;
      prev[s] = -1; Qa.push(s);
      for (var h = 0; h < Qa.length; h++) {
        var c = Qa[h], cx = ox + c % W, cy = oy + ((c / W) | 0);
        for (var d = 0; d < 4; d++) {
          var nx = cx + (d === 0 ? 1 : d === 1 ? -1 : 0), ny = cy + (d === 2 ? 1 : d === 3 ? -1 : 0);
          if (nx < ox || ny < oy || nx >= ox + W || ny >= oy + H) continue;
          var n = (ny - oy) * W + (nx - ox); if (prev[n] !== -2) continue;
          if (!stepOK(cx, cy, nx, ny)) continue;
          prev[n] = c; Qa.push(n);
        }
      }
      return { prev: prev, W: W, ox: ox, oy: oy, s: s };
    }
    function bfsPath(g, tx, ty) {
      var n = (ty - g.oy) * g.W + (tx - g.ox); if (n < 0 || n >= g.prev.length || g.prev[n] === -2) return null;
      var out = []; while (n !== g.s && n >= 0) { out.unshift({ x: g.ox + n % g.W + 0.5, y: g.oy + ((n / g.W) | 0) + 0.5 }); n = g.prev[n]; }
      return out;
    }
    function reach(g, tx, ty) { var n = (ty - g.oy) * g.W + (tx - g.ox); return n >= 0 && n < g.prev.length && tx >= g.ox && ty >= g.oy && tx < g.ox + g.W && g.prev[n] !== -2; }
    // el punto del anillo de afuera más cercano a (x, y) que se alcanza
    function ringNear(q, g, x, y) {
      var best = null, bd = 1e9;
      for (var j = -1; j <= q.h; j++) for (var i = -1; i <= q.w; i++) {
        if (i >= 0 && j >= 0 && i < q.w && j < q.h) continue;
        var tx = q.x0 + i, ty = q.y0 + j; if (g && !reach(g, tx, ty)) continue; if (!g && !canStandOut(tx, ty)) continue;
        var d = Math.hypot(tx + 0.5 - x, ty + 0.5 - y); if (d < bd) { bd = d; best = { x: tx, y: ty }; }
      }
      return best;
    }
    // ---- camino real (A*): respeta escalones, bajadas, agua, muros, árboles, rocas y el núcleo ----
    // Prefiere lugares despejados (la máquina mide 2 de ancho) y luego endereza los tramos libres de afuera.
    function heapPush(H, n, f) { H.push([f, n]); var i = H.length - 1; while (i) { var p = (i - 1) >> 1; if (H[p][0] <= H[i][0]) break; var t = H[p]; H[p] = H[i]; H[i] = t; i = p; } }
    function heapPop(H) { var top = H[0], last = H.pop(); if (H.length) { H[0] = last; var i = 0; for (;;) { var l = i * 2 + 1, r = l + 1, m = i; if (l < H.length && H[l][0] < H[m][0]) m = l; if (r < H.length && H[r][0] < H[m][0]) m = r; if (m === i) break; var t = H[m]; H[m] = H[i]; H[i] = t; i = m; } } return top; }
    function memoBlocked() { var c = new Map(); return function (tx, ty) { var k = tx + ',' + ty, v = c.get(k); if (v === undefined) { v = blockedOut(tx, ty); c.set(k, v); } return v; }; }
    // la bajada de 2: si esta casilla es bajada y tiene su compañera al lado, el centro entre ambas
    function slopeMid(tx, ty) {
      var q = qAt(tx, ty); if (!q) return null; var i = tx - q.x0, j = ty - q.y0, k = j * q.w + i; if (!q.rs[k]) return null;
      var d = q.dd[k], sdd = slopeDir(q, i, j); if (!sdd) return null; var ux = -sdd[0], uy = -sdd[1];
      for (var sg = -1; sg <= 1; sg += 2) { var px = tx + uy * sg, py = ty - ux * sg; if (slopeAt(px, py) && depthAt(px, py) === d) return { ox: uy * sg * 0.5, oy: -ux * sg * 0.5, ux: ux, uy: uy }; }
      return null;
    }
    // ---- choque real: la silueta entera de la máquina (orugas y chasis) tiene que quedar sobre lugar permitido ----
    // Puntos de la silueta (a lo ancho, a lo largo): esquinas, medio de cada lado y el centro.
    var FP = [[-0.8, 0.85], [0.8, 0.85], [-0.8, -0.85], [0.8, -0.85], [0, 0.85], [0, -0.85], [-0.8, 0], [0.8, 0]];
    // ¿se puede apoyar la máquina en la casilla (tx, ty) estando su centro en (cx, cy) y mirando hacia a?
    function fpTileOK(tx, ty, ctx, cty, a, M) {
      var inB = boxOf(tx, ty), qt = qAt(tx, ty);
      if (!inB) return !(M ? M(tx, ty) : blockedOut(tx, ty));
      if (qt) { if (IND && IND.occupied(tx, ty)) return false; } else if (M ? M(tx, ty) : blockedOut(tx, ty)) return false;
      var d = depthAt(tx, ty), dc = depthAt(ctx, cty); if (d === dc && !slopeAt(tx, ty) === !slopeAt(ctx, cty)) return true;
      if (Math.abs(d - dc) > 1) return false;
      // por una bajada se pasa solo a lo largo (la máquina mira en la misma dirección que la bajada)
      var fx = Math.abs(Math.sin(a)), fy = Math.abs(Math.cos(a)), u = sdS(tx, ty) || sdS(ctx, cty);
      if (!u) return false;
      return Math.abs(u[0]) * fx + Math.abs(u[1]) * fy > 0.85;
    }
    function sdS(tx, ty) { return slopeAt(tx, ty) ? sdAt(tx, ty) : null; }
    function fpBad(x, y, a, M, shr) {
      var s = Math.sin(a), c = Math.cos(a), ctx = Math.floor(x), cty = Math.floor(y), out = 0, sh = shr || 1;
      for (var i = 0; i < FP.length; i++) {
        var lx = FP[i][0] * sh, ly = FP[i][1] * sh, px = x + c * lx + s * ly, py = y + s * lx - c * ly, tx = Math.floor(px), ty = Math.floor(py);
        // afuera de la cantera los obstáculos (árboles, rocas, el núcleo) se miden con un margen: las esquinas pueden rozar
        if (!boxOf(tx, ty)) { px = x + (c * lx + s * ly) * 0.65; py = y + (s * lx - c * ly) * 0.65; tx = Math.floor(px); ty = Math.floor(py); if (boxOf(tx, ty)) continue; }
        if (!fpTileOK(tx, ty, ctx, cty, a, M)) out |= 1 << i;
      }
      return out;
    }
    // un movimiento vale si no toca nada nuevo (si ya estaba metida en un talud al cavar, puede salir de ahí)
    function fpMoveOK(b, nx, ny, na) { var nb = fpBad(nx, ny, na); if (!nb) return true; var ob = fpBad(b.x, b.y, b.a); return (nb & ~ob) === 0; }
    // cambio de marcha: al pasar de avanzar a retroceder (o al revés) espera un instante
    function gearOK(b, sg) {
      if (!b.gear) b.gear = sg;
      if (b.gear === sg) { b.gearT = 0; return true; }
      if (!b.gearT) b.gearT = time + 0.4;
      if (time < b.gearT) return false;
      b.gear = sg; b.gearT = 0; return true;
    }
    // ---- rutas por carriles de 2 x 2: el centro de la máquina va por las esquinas entre 4 casillas,
    // y solo pasa por donde caben sus 2 casillas de ancho (con las bajadas a lo largo) ----
    function nodeOK(X, Y, M, R2) {
      var T = [[X - 1, Y - 1], [X, Y - 1], [X - 1, Y], [X, Y]], dmin = 9, dmax = -1, off = 0;
      for (var i = 0; i < 4; i++) {
        var tx = T[i][0], ty = T[i][1], inB = boxOf(tx, ty), qt = qAt(tx, ty);
        if (!inB) { if (M(tx, ty)) return false; if (R2 && !R2(tx, ty)) off++; }
        else if (qt) { if (IND && IND.occupied(tx, ty)) return false; }
        else if (M(tx, ty)) return false;
        var d = depthAt(tx, ty); if (d < dmin) dmin = d; if (d > dmax) dmax = d;
      }
      if (off > 1) return false;
      if (dmax - dmin > 1) return false;
      // bajadas: todas las casillas inclinadas miran igual, y lo que no es bajada queda solo arriba o abajo de ellas (nunca al costado)
      var u = null, ns = 0;
      for (i = 0; i < 4; i++) { var sl = slopeAt(T[i][0], T[i][1]); if (!sl) continue; ns++; var v = sdAt(T[i][0], T[i][1]); if (!v) return false; if (u && (u[0] !== v[0] || u[1] !== v[1])) return false; u = v; }
      if (!ns) return dmax === dmin;
      if (ns === 4) return true;
      if (ns !== 2) return false;
      for (i = 0; i < 4; i++) { if (slopeAt(T[i][0], T[i][1])) continue; var ox = T[i][0] + u[0], oy = T[i][1] + u[1], bx = T[i][0] - u[0], by = T[i][1] - u[1];
        var inA = T.some(function (t) { return t[0] === ox && t[1] === oy && slopeAt(t[0], t[1]); }), inBk = T.some(function (t) { return t[0] === bx && t[1] === by && slopeAt(t[0], t[1]); });
        if (!inA && !inBk) return false;
        var d0 = depthAt(T[i][0], T[i][1]);
        if (inA && d0 !== depthAt(ox, oy) - 1) return false; // arriba de la bajada
        if (inBk && d0 !== depthAt(bx, by)) return false; // abajo de la bajada
      }
      return true;
    }
    function plan(b, gx, gy, goalFn, R2, wantDir) {
      // minando: afuera de la cantera solo anda por el camino de grava (si lo tiene y está sobre él)
      if (R2 === undefined && b.mq && b.st === 'minar') { var t0x = Math.floor(b.x), t0y = Math.floor(b.y); if (camOK(b.mq).ok && (boxOf(t0x, t0y) || camAllowed(t0x, t0y))) R2 = camAllowed; }
      if (!wantDir && b.job && b.job.ph === 'ir' && !goalFn && Math.abs(gx - b.job.stx) < 0.01 && Math.abs(gy - b.job.sty) < 0.01) wantDir = b.job.dir;
      var sx = Math.round(b.x), sy = Math.round(b.y), gX = Math.round(gx), gY = Math.round(gy), M = memoBlocked();
      var pad = 14, x0 = Math.min(sx, gX) - pad, y0 = Math.min(sy, gY) - pad, W = Math.min(110, Math.max(sx, gX) + pad - x0 + 1), H = Math.min(110, Math.max(sy, gY) + pad - y0 + 1);
      if (sx - x0 >= W || sy - y0 >= H || gX - x0 >= W || gY - y0 >= H) return null;
      // estados: esquina x rumbo (8 rumbos), así la ruta sabe hacia dónde mira la máquina en cada punto
      var N = W * H, G = new Float32Array(N * 8).fill(1e9), prev = new Int32Array(N * 8).fill(-1), done = new Uint8Array(N * 8), ok = new Int8Array(N), pv = new Int8Array(N), lcd = new Int8Array(N * 8), Hp = [];
      function nok(X, Y) { var n = (Y - y0) * W + (X - x0); if (!ok[n]) ok[n] = nodeOK(X, Y, M, R2) ? 1 : -1; return ok[n] > 0; }
      // ¿cabe para girar aquí? (los giros de la ruta solo se hacen donde cabe la máquina entera girando)
      function piv(X, Y) { var n = (Y - y0) * W + (X - x0); if (n < 0 || n >= N) return false; if (!pv[n]) pv[n] = canPivot({ x: X, y: Y }) ? 1 : -1; return pv[n] > 0; }
      // dirección de cada paso, en octavos de vuelta (0 = hacia arriba, en el sentido del reloj)
      var OCT = [[0, -1], [1, -1], [1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1]];
      function octOf(dx, dy) { for (var i = 0; i < 8; i++) if (OCT[i][0] === dx && OCT[i][1] === dy) return i; return 0; }
      var h0 = ((Math.round(b.a / (Math.PI / 4)) % 8) + 8) % 8, wO = wantDir ? octOf(wantDir[0], wantDir[1]) : -1;
      var s0n = (sy - y0) * W + (sx - x0), s0 = s0n * 8 + h0; G[s0] = 0; heapPush(Hp, s0, 0);
      // girar de un rumbo a otro en un punto: revisa la silueta en los ángulos del medio (no hace falta poder dar la vuelta entera)
      var TM = new Map();
      function swept(x, y, a0, a1) { var da = Math.atan2(Math.sin(a1 - a0), Math.cos(a1 - a0)), n = Math.max(1, Math.ceil(Math.abs(da) / (Math.PI / 12))); for (var i = 1; i <= n; i++) if (fpBad(x, y, a0 + da * i / n, M)) return false; return true; }
      function turnOK(cn, X, Y, c0, c1) { var key = cn * 64 + c0 * 8 + c1, v = TM.get(key); if (v === undefined) { v = swept(X, Y, c0 * Math.PI / 4, c1 * Math.PI / 4); TM.set(key, v); } return v; }
      var SM = {}; function startTurn(c1) { if (SM[c1] === undefined) SM[c1] = swept(b.x, b.y, b.a, c1 * Math.PI / 4); return SM[c1]; }
      var startPiv = canPivot(b);
      var isGoal = goalFn ? function (X, Y) { return goalFn(X - 1, Y - 1) || goalFn(X, Y - 1) || goalFn(X - 1, Y) || goalFn(X, Y); } : function (X, Y) { return X === gX && Y === gY; };
      var hfn = function (X, Y) { var dx = Math.abs(X - gX), dy = Math.abs(Y - gY); return Math.max(0, Math.max(dx, dy) + 0.414 * Math.min(dx, dy) - (goalFn ? 3 : 0)); };
      var found = -1, it = 0;
      while (Hp.length && it++ < 30000) {
        var c = heapPop(Hp)[1]; if (done[c]) continue; done[c] = 1;
        var cn = c >> 3, cd = c & 7, cx = x0 + cn % W, cy = y0 + ((cn / W) | 0), atS = cn === s0n;
        // a donde va a cavar tiene que llegar mirando hacia allá (o poder girar ahí)
        if (isGoal(cx, cy) && (atS || nok(cx, cy)) && (wO < 0 || cd === wO || (atS ? startTurn(wO) : turnOK(cn, cx, cy, cd, wO) && swept(gx, gy, cd * Math.PI / 4, wO * Math.PI / 4)))) { found = c; break; }
        for (var d = 0; d < 8; d++) {
          var ddx = d < 4 ? DIRS[d][0] : (d & 1 ? 1 : -1), ddy = d < 4 ? DIRS[d][1] : (d & 2 ? 1 : -1), nx = cx + ddx, ny = cy + ddy;
          if (nx < x0 || ny < y0 || nx >= x0 + W || ny >= y0 + H) continue;
          var nn = (ny - y0) * W + (nx - x0); if (!nok(nx, ny)) continue;
          // girar: solo donde cabe; en reversa (media vuelta del rumbo) no hace falta girar
          var od = octOf(ddx, ddy), tq = Math.abs(od - cd); if (tq > 4) tq = 8 - tq;
          var cost = 1;
          if (tq >= 1 && tq <= 3) { if (atS ? !startTurn(od) : !turnOK(cn, cx, cy, cd, od)) continue; cost += 0.4 * tq; } else if (tq === 4) cost += 0.8;
          var ndir = tq === 4 ? cd : od, n = nn * 8 + ndir; if (done[n]) continue;
          if (d < 4) {
            // si pasa por una bajada, solo a lo largo de ella
            var bad = false;
            for (var oy = -1; oy <= 0 && !bad; oy++) for (var ox = -1; ox <= 0; ox++) { var t1 = sdS(nx + ox, ny + oy), t2 = sdS(cx + ox, cy + oy); [t1, t2].forEach(function (u) { if (u && !(Math.abs(u[0]) === Math.abs(ddx) && Math.abs(u[1]) === Math.abs(ddy))) bad = true; }); }
            if (bad) continue;
            if (slopeAt(nx - 1, ny - 1) || slopeAt(nx, ny)) cost += 0.6;
          } else {
            // en diagonal: las 9 casillas al mismo nivel y sin bajadas
            var dc = depthAt(cx, cy), fine = nok(cx + ddx, cy) && nok(cx, cy + ddy);
            for (oy = -1; oy <= 1 && fine; oy++) for (ox = -1; ox <= 1; ox++) { var ax = Math.min(cx, nx) + ox, ay = Math.min(cy, ny) + oy; if (depthAt(ax, ay) !== dc || slopeAt(ax, ay)) { fine = false; break; } }
            if (!fine) continue; cost += 0.414;
          }
          var ng = G[c] + cost; if (ng >= G[n]) continue;
          G[n] = ng; prev[n] = c; lcd[n] = 0; heapPush(Hp, n, ng + hfn(nx, ny));
        }
        // cambio de carril: avanza 4 y se corre 1 al costado en una curva suave (como un conductor que se abre para poder girar)
        // (también en reversa: retrocede 4 y se corre 1, así sale del carril pegado a la pared hacia donde cabe para girar)
        if (!(cd & 1)) for (var lv = 0; lv < 4; lv++) {
          var ls = lv & 1 ? 1 : -1, rv = lv >> 1, F0 = OCT[cd], F = rv ? [-F0[0], -F0[1]] : F0, Lx = -F[1] * ls, Ly = F[0] * ls, tx2 = cx + F[0] * 4 + Lx, ty2 = cy + F[1] * 4 + Ly;
          if (tx2 < x0 || ty2 < y0 || tx2 >= x0 + W || ty2 >= y0 + H || !nok(tx2, ty2)) continue;
          var n3 = ((ty2 - y0) * W + (tx2 - x0)) * 8 + cd; if (done[n3]) continue;
          var okc = !(slopeAt(cx - 1, cy - 1) || slopeAt(cx, cy - 1) || slopeAt(cx - 1, cy) || slopeAt(cx, cy)), base0 = cd * Math.PI / 4, d0c = depthAt(cx, cy);
          for (var si = 1; si <= 16 && okc; si++) { var tt = si / 16, sm = tt * tt * (3 - 2 * tt), dsm = 6 * tt * (1 - tt), px = cx + F[0] * 4 * tt + Lx * sm, py = cy + F[1] * 4 * tt + Ly * sm;
            if (depthAt(Math.floor(px), Math.floor(py)) !== d0c || slopeAt(Math.floor(px), Math.floor(py)) || slopeAt(Math.floor(px - 0.6), Math.floor(py - 0.6)) || slopeAt(Math.floor(px + 0.6), Math.floor(py - 0.6)) || slopeAt(Math.floor(px - 0.6), Math.floor(py + 0.6)) || slopeAt(Math.floor(px + 0.6), Math.floor(py + 0.6))) okc = false; // las curvas nunca pisan una bajada
            else { var Tx = F[0] * 4 + Lx * dsm, Ty = F[1] * 4 + Ly * dsm, ha = rv ? Math.atan2(-Tx, Ty) : Math.atan2(Tx, -Ty); if (fpBad(px, py, ha, M)) okc = false; } }
          if (!okc) continue;
          var ng3 = G[c] + (rv ? 5.6 : 4.6); if (ng3 >= G[n3]) continue;
          G[n3] = ng3; prev[n3] = c; lcd[n3] = ls; heapPush(Hp, n3, ng3 + hfn(tx2, ty2));
        }
      }
      if (found < 0) return null;
      var P = [], n2 = found; while (n2 !== s0 && n2 >= 0) {
        var nq = n2 >> 3, X2 = x0 + nq % W, Y2 = y0 + ((nq / W) | 0); P.unshift({ x: X2, y: Y2, h: n2 & 7 });
        if (lcd[n2]) { var pq = prev[n2] >> 3, X1 = x0 + pq % W, Y1 = y0 + ((pq / W) | 0); for (var sk = 7; sk >= 1; sk--) { var t3 = sk / 8, sm3 = t3 * t3 * (3 - 2 * t3); P.unshift({ x: X1 + (Math.abs(X2 - X1) === 4 ? (X2 - X1) * t3 : (X2 - X1) * sm3), y: Y1 + (Math.abs(Y2 - Y1) === 4 ? (Y2 - Y1) * t3 : (Y2 - Y1) * sm3), mid: true, h: n2 & 7 }); } }
        n2 = prev[n2];
      }
      // enderezar: si toda la silueta cabe en línea recta (mismo nivel, sin bajadas), salta los puntos del medio
      var clear = function (ax, ay, bx2, by2) {
        var L = Math.hypot(bx2 - ax, by2 - ay); if (L < 0.01) return true; var a = Math.atan2(by2 - ay, bx2 - ax) + Math.PI / 2, d0 = depthAt(Math.floor(ax), Math.floor(ay)), nn = Math.ceil(L / 0.25);
        for (var k = 0; k <= nn; k++) { var f = k / nn, x = ax + (bx2 - ax) * f, y = ay + (by2 - ay) * f, tx = Math.floor(x), ty = Math.floor(y);
          if (depthAt(tx, ty) !== d0 || slopeAt(tx, ty)) return false; if (R2 && !boxOf(tx, ty) && !R2(tx, ty)) return false; if (fpBad(x, y, a, M)) return false; }
        return true;
      };
      // desde donde está: solo derecho (adelante o en reversa) si ahí no cabe para girar
      var startOK = function (x, y) { if (canPivot(b)) return true; var a2 = Math.atan2(y - b.y, x - b.x) + Math.PI / 2, d2 = Math.abs(Math.atan2(Math.sin(a2 - b.a), Math.cos(a2 - b.a))); return d2 < 0.3 || d2 > Math.PI - 0.3; };
      var out = [], ax3 = b.x, ay3 = b.y, i3 = 0;
      while (i3 < P.length) {
        var lim3 = Math.min(P.length - 1, i3 + 30); for (var m3 = i3; m3 <= lim3; m3++) if (P[m3].mid) { lim3 = m3; break; }
        var j3 = i3; if (!P[i3].mid) for (var k3 = lim3; k3 > i3; k3--) { if ((k3 === P.length - 1 || piv(P[k3].x, P[k3].y)) && (i3 === 0 ? startOK(P[k3].x, P[k3].y) : piv(ax3, ay3)) && clear(ax3, ay3, P[k3].x, P[k3].y)) { j3 = k3; break; } }
        out.push(P[j3]); ax3 = P[j3].x; ay3 = P[j3].y; i3 = j3 + 1;
      }
      if (!goalFn) out.push({ x: gx, y: gy });
      return out;
    }
    // avanzar hacia (tx, ty). 'arrived', 'moving' o lo que lo bloquea
    // ¿cabe entera para girar sobre sus orugas aquí? (todo alrededor al mismo nivel, sin bajadas, muros ni árboles)
    function canPivot(b) {
      var cx = Math.floor(b.x), cy = Math.floor(b.y); if (slopeAt(cx, cy)) return false;
      for (var k = 0; k < 24; k++) if (fpBad(b.x, b.y, k * Math.PI / 12 + 0.05)) return false;
      return true;
    }
    // un paso derecho hacia adelante (sg 1) o en reversa (sg -1), si toda la silueta cabe
    function stepStraight(b, sg, sp, dt) {
      var nx = b.x + Math.sin(b.a) * sp * sg, ny = b.y - Math.cos(b.a) * sp * sg, ctx = Math.floor(b.x), cty = Math.floor(b.y), ntx = Math.floor(nx), nty = Math.floor(ny);
      if (!stepOK2(ctx, cty, ntx, nty) || !fpMoveOK(b, nx, ny, b.a)) return false;
      if (!gearOK(b, sg)) return true;
      moveTo(b, nx, ny, sp, dt); return true;
    }
    // girar sobre sus orugas, solo si al girar ninguna esquina toca una pared o un talud
    // (si ya roza algo, solo puede girar para enderezarse hacia un rumbo recto, nunca para torcerse más)
    function axOff(a) { var r = ((a % (Math.PI / 2)) + Math.PI / 2) % (Math.PI / 2); return Math.min(r, Math.PI / 2 - r); }
    function turnBy(b, da) {
      // al girar se mide con un poco de margen a favor (lo que se revisó antes de girar es más estricto, así no queda trabada a medio giro)
      var na = b.a + da, nb = fpBad(b.x, b.y, na, null, 0.9);
      if (nb) { var ob = fpBad(b.x, b.y, b.a, null, 0.9); if ((nb & ~ob) !== 0 || axOff(na) >= axOff(b.a)) return false; }
      b.a = na; b.wd = (b.wd || 0) + Math.abs(da) * 0.7; return true;
    }
    // se acomoda sola a su carril: si quedó un poco corrida o chueca, se desliza suave hacia la línea de las casillas
    function bitsN(v) { var n = 0; while (v) { n += v & 1; v >>= 1; } return n; }
    function settle(b, dt) {
      if (axOff(b.a) > 0.62) return false;
      var tgtA = Math.round(b.a / (Math.PI / 2)) * (Math.PI / 2), dA = tgtA - b.a;
      var lx = Math.round(Math.cos(tgtA)), ly = Math.round(Math.sin(tgtA)), cur = b.x * lx + b.y * ly, d = Math.round(cur) - cur; // de costado, según el eje más cercano
      if (Math.abs(d) < 0.02 && Math.abs(dA) < 0.01) return false;
      if (axOff(b.a) > 0.2) d = 0; // muy chueca: primero se endereza en el lugar
      var st2 = clamp(d, -dt * 0.9, dt * 0.9), nx = b.x + lx * st2, ny = b.y + ly * st2, na = b.a + clamp(dA, -dt * 0.8, dt * 0.8);
      var ob = fpBad(b.x, b.y, b.a), nb = fpBad(nx, ny, na);
      if ((nb & ~ob) !== 0 || bitsN(nb) > bitsN(ob)) return false;
      b.x = nx; b.y = ny; b.a = na; b.mvT = time; return true;
    }
    function unCrook(b, dt) {
      var tgA = Math.round(b.a / (Math.PI / 2)) * (Math.PI / 2), fx = Math.sin(b.a), fy = -Math.cos(b.a);
      if (turnBy(b, clamp(tgA - b.a, -dt * 1.2, dt * 1.2))) return true;
      if (b.uncS === undefined || time - (b.uncT || 0) > 4) {
        b.uncS = 0; b.uncT = time;
        for (var k = 1; k <= 8 && !b.uncS; k++) for (var sg = -1; sg <= 1 && !b.uncS; sg += 2) { var s0 = sg * k * 0.12, px = b.x + fx * s0, py = b.y + fy * s0; if (fpMoveOK(b, px, py, b.a) && !fpBad(px, py, tgA)) b.uncS = s0; }
        b.uncX = b.x + fx * b.uncS; b.uncY = b.y + fy * b.uncS;
      }
      if (!b.uncS) return false;
      var rem = (b.uncX - b.x) * fx + (b.uncY - b.y) * fy; if (Math.abs(rem) < 0.03) { b.uncS = undefined; return false; }
      return stepStraight(b, rem > 0 ? 1 : -1, Math.min(Math.abs(rem), dt * 0.8), dt);
    }
    function drive(b, tx, ty, dt, tol, spMul) {
      var S = spec(b), dx = tx - b.x, dy = ty - b.y, L = Math.hypot(dx, dy);
      if (L < (tol || 0.3)) return 'arrived';
      if (b.b <= 0) return 'batería';
      var want = Math.atan2(dy, dx) + Math.PI / 2, da = Math.atan2(Math.sin(want - b.a), Math.cos(want - b.a));
      // poco desvío: corrige el rumbo mientras avanza (curva suave); mucho: se detiene y gira donde cabe
      if (Math.abs(da) > (b.path && b.path[0] && b.path[0].mid ? 0.6 : 0.22)) {
        // detrás y cerca, o sin lugar para girar: va en reversa por su carril, como una excavadora
        var behind = Math.abs(da) > Math.PI - 0.4, room = canPivot(b);
        if (behind) {
          var eb = Math.atan2(Math.sin(da - Math.PI), Math.cos(da - Math.PI)); turnBy(b, clamp(eb, -dt * S.turn * 0.4, dt * S.turn * 0.4));
          if (stepStraight(b, -1, Math.min(S.speed * 0.6 * (spMul || 1) * dt, L), dt)) { b.nrT = 0; return 'moving'; }
          if (settle(b, dt)) return 'moving';
        }
        if (room && turnBy(b, clamp(da, -dt * S.turn, dt * S.turn))) { if (Math.abs(da) < 0.25) b.nrT = 0; return 'moving'; }
        // chueca: primero intenta enderezarse hacia el eje más cercano (en cualquier lugar donde quepa)
        if (axOff(want) < 0.15 && axOff(b.a) > 0.03 && axOff(b.a) < 0.8 && unCrook(b, dt)) return 'moving';
        if (axOff(want) < 0.15 && settle(b, dt)) return 'moving'; // corrida de su carril: se acomoda al costado
        // no cabe para girar: retrocede hasta un lugar abierto (o avanza un poco si atrás no se puede) y gira ahí
        if (fpBad(b.x, b.y, b.a) && settle(b, dt)) return 'moving';
        b.nrT = (b.nrT || 0) + dt;
        if (b.nrT < 2.2 ? stepStraight(b, -1, S.speed * 0.5 * dt, dt) || stepStraight(b, 1, S.speed * 0.4 * dt, dt) : stepStraight(b, 1, S.speed * 0.4 * dt, dt) || stepStraight(b, -1, S.speed * 0.5 * dt, dt)) { if (b.nrT > 4.4) b.nrT = 0; return 'moving'; }
        return b.nrT > 3 ? 'sin lugar para girar' : 'moving';
      }
      turnBy(b, clamp(da, -dt * S.turn, dt * S.turn)); // corrige el rumbo mientras avanza
      var ctx = Math.floor(b.x), cty = Math.floor(b.y);
      var sp = Math.min(S.speed * (spMul || 1) * slopeSpeed(ctx, cty) * dt, L), nx = b.x + Math.sin(b.a) * sp, ny = b.y - Math.cos(b.a) * sp;
      if (!boxOf(ctx, cty) && !boxOf(Math.floor(nx), Math.floor(ny))) {
        var la = Math.min(1.3, L), ax = nx + dx / L * la, ay = ny + dy / L * la, atx = Math.floor(ax), aty = Math.floor(ay);
        if (wet(atx, aty)) return 'agua';
        if (wallSet.has(atx + ',' + aty)) return 'un muro';
        if (nearCoreOrPanel(atx, aty, 0.1)) return 'el núcleo';
        if (depthAt(atx, aty) > 0 && !slopeAt(atx, aty)) return 'el hoyo de la cantera';
        var ob = R.objectsNear(ax, ay, 0.8, near); for (var i = 0; i < ob.length; i++) if (BLOCK.test(ob[i].type)) return TREES[ob[i].type] ? 'un árbol' : 'una roca';
      }
      if (!stepOK2(ctx, cty, Math.floor(nx), Math.floor(ny)) || !fpMoveOK(b, nx, ny, b.a)) { if (settle(b, dt)) return 'moving'; b.nrT = (b.nrT || 0) + dt; return b.nrT > 3 ? 'algo en el camino' : 'moving'; }
      if (!gearOK(b, 1)) return 'moving';
      b.nrT = 0; moveTo(b, nx, ny, sp, dt);
      return 'moving';
    }
    // mover y lo que eso trae: batería, ruedas, tierra que levantan, pasto que se quita
    function moveTo(b, nx, ny, sp, dt) {
      var S = spec(b);
      b.x = nx; b.y = ny; b.b = Math.max(0, b.b - sp * S.drainMove); b.wd = (b.wd || 0) + sp; b.mvT = time;
      if (Math.random() < dt * 16 * Q) {
        var wi = 4 + (Math.random() * 4 | 0), wp = lw(b, WHEELS[wi][0] * 1.05, WHEELS[wi][1] - 0.3), bk = { x: -Math.sin(b.a), y: Math.cos(b.a) };
        dust.push({ x: wp.x, y: wp.y, vx: bk.x * (1 + Math.random()) + (Math.random() - 0.5) * 1.2, vy: bk.y * (1 + Math.random()) + (Math.random() - 0.5) * 1.2, t: 0, life: 0.7 + Math.random() * 0.5, s: 0.35 + Math.random() * 0.35, c: depthAt(Math.floor(b.x), Math.floor(b.y)) >= 2 ? 0 : 1 });
      }
      stripUnder(b);
    }
    // las ruedas pelan el pasto de la cantera por donde pasan
    // la máquina saca las rocas sueltas de la cantera y las lleva en la tolva (se quitan para todos)
    function takeRocks(b, tx, ty) {
      var ob = R.objectsNear(tx + 0.5, ty + 0.5, 0.8, near).filter(function (o2) { return ROCK.test(o2.type) && Math.floor(o2.x) === tx && Math.floor(o2.y) === ty; });
      ob.forEach(function (o2) { var y = rockYield(o2); cutTree(tx, ty); clods(o2.x, o2.y, 2, 6); b.armUse = { x: o2.x, y: o2.y, until: time + 1.1 }; for (var k in y) { b.ld[k] = (b.ld[k] || 0) + y[k]; b.ln += y[k]; } });
    }
    function stripUnder(b) {
      for (var oy = -1; oy <= 1; oy++) for (var ox = -1; ox <= 1; ox++) {
        var tx = Math.floor(b.x) + ox, ty = Math.floor(b.y) + oy, q = qAt(tx, ty); if (!q) continue;
        // solo lo que queda justo debajo: 2 casillas de ancho (el ancho de la máquina)
        var rx = tx + 0.5 - b.x, ry = ty + 0.5 - b.y, lat = rx * Math.cos(b.a) + ry * Math.sin(b.a), fwd = rx * Math.sin(b.a) - ry * Math.cos(b.a);
        if (Math.abs(lat) > 0.95 || Math.abs(fwd) > 0.75) continue;
        var k = qIdx(q, tx, ty); if (q.sp[k] || q.dd[k]) continue;
        q.sp[k] = 1; takeRocks(b, tx, ty); clearTile(tx, ty); save();
        for (var n = 0; n < 3 * Q + 1; n++) dust.push({ x: tx + Math.random(), y: ty + Math.random(), vx: (Math.random() - 0.5) * 1.5, vy: (Math.random() - 0.5) * 1.5, t: 0, life: 0.8, s: 0.5, c: 1 });
        if (Math.random() < Q) clods(tx + 0.5, ty + 0.5, 0, 3);
      }
    }
    // sigue el plan hacia (gx, gy)
    function goTo(b, gx, gy, dt, tol, spMul, goalFn, R2) {
      var key = gx.toFixed(2) + ',' + gy.toFixed(2) + (goalFn ? 'g' : '') + (R2 ? 'c' : '');
      if (b.goal !== key || !b.path) { b.goal = key; b.path = plan(b, gx, gy, goalFn, R2); b.detour = 0; if (!b.path) return 'no hay camino'; }
      if (!b.path.length) return 'arrived';
      var w = b.path[0], last = b.path.length === 1;
      // la ruta sabe hacia dónde debe mirar en cada tramo: si hay que dar vuelta aquí (donde cabe), gira primero y después avanza o retrocede derecho
      if (w.h !== undefined && !w.mid) {
        var Hh = w.h * Math.PI / 4, sgx = w.x - b.x, sgy = w.y - b.y, sgl = Math.hypot(sgx, sgy);
        if (sgl > 0.35 && Math.abs(Math.cos(Math.atan2(sgy, sgx) + Math.PI / 2 - Hh)) > 0.95) {
          var dh = Math.atan2(Math.sin(Hh - b.a), Math.cos(Hh - b.a));
          if (Math.abs(dh) > 0.3) {
            // antes de girar se para justo en el punto donde la ruta dijo que cabe (no un poco antes)
            var LN = b.lastNode; if (LN && Math.hypot(LN.x - b.x, LN.y - b.y) < 0.5 && axOff(b.a) < 0.05) { var fx0 = Math.sin(b.a), fy0 = -Math.cos(b.a), pr = (LN.x - b.x) * fx0 + (LN.y - b.y) * fy0;
              if (Math.abs(pr) > 0.03 && stepStraight(b, pr > 0 ? 1 : -1, Math.min(Math.abs(pr), dt * spec(b).speed * 0.6), dt)) { b.nrT = 0; return 'moving'; }
              if (settle(b, dt)) return 'moving'; }
            if (turnBy(b, clamp(dh, -dt * spec(b).turn, dt * spec(b).turn))) { b.nrT = 0; b.mvT = time; return 'moving'; }
          }
        }
      }
      // cambio de carril: sigue la curva tal cual (adelante o en reversa), mirando a lo largo de ella
      if (w.mid && w.h !== undefined) {
        var mxv = w.x - b.x, myv = w.y - b.y, mL = Math.hypot(mxv, myv);
        if (mL < 0.2) { b.path.shift(); return 'moving'; }
        var H0 = w.h * Math.PI / 4, am = Math.atan2(myv, mxv) + Math.PI / 2, rev = Math.cos(am - H0) < 0, want = rev ? am + Math.PI : am, Sx = spec(b);
        if (gearOK(b, rev ? -1 : 1)) {
          var msp = Math.min(Sx.speed * 0.6 * (spMul || 1) * dt, mL), nax = b.x + mxv / mL * msp, nay = b.y + myv / mL * msp, dna = Math.atan2(Math.sin(want - b.a), Math.cos(want - b.a)), na = b.a + clamp(dna, -dt * Sx.turn, dt * Sx.turn);
          if (fpMoveOK(b, nax, nay, na)) { b.a = na; b.nrT = 0; moveTo(b, nax, nay, msp, dt); return 'moving'; }
          var wa = b.a + clamp(dna, -dt * Sx.turn * 2.5, dt * Sx.turn * 2.5);
          if (fpMoveOK(b, nax, nay, wa)) { b.a = wa; b.nrT = 0; moveTo(b, nax, nay, msp, dt); return 'moving'; }
          if (Math.abs(dna) > 0.05 && turnBy(b, clamp(dna, -dt * Sx.turn, dt * Sx.turn))) { b.nrT = 0; b.mvT = time; return 'moving'; }
        } else return 'moving';
      }
      var r = drive(b, w.x, w.y, dt, last ? tol : 0.2, spMul);
      if (r === 'arrived') { if (!w.side) b.detour = 0; if (!w.mid) b.lastNode = { x: w.x, y: w.y }; b.path.shift(); return b.path.length ? 'moving' : 'arrived'; }
      if (false) {
        var hx = w.x - b.x, hy = w.y - b.y, hl = Math.hypot(hx, hy) || 1; hx /= hl; hy /= hl;
        for (var sd = 0; sd < 2; sd++) {
          var sg = ((b.detour || 0) + sd) % 2 ? -1 : 1, px = b.x - hy * sg * 2.2 + hx * 0.8, py = b.y + hx * sg * 2.2 + hy * 0.8;
          if (canStandOut(Math.floor(px), Math.floor(py))) { b.path.unshift({ x: px, y: py, side: true }); b.detour = (b.detour || 0) + 1; return 'moving'; }
        }
      }
      if (r !== 'moving') b.path = null;
      return r;
    }
    function faceTo(b, x, y, dt) {
      var want = Math.atan2(y - b.y, x - b.x) + Math.PI / 2, da = Math.atan2(Math.sin(want - b.a), Math.cos(want - b.a));
      var turn = clamp(da, -dt * spec(b).turn, dt * spec(b).turn); if (Math.abs(da) >= 0.08) turnBy(b, turn);
      return Math.abs(da) < 0.08;
    }
    function canStandOut(tx, ty) { return !wet(tx, ty) && !wallSet.has(tx + ',' + ty) && !depthAt(tx, ty) && !solidObj(tx, ty) && !qAt(tx, ty) && !nearCoreOrPanel(tx, ty, 1.0); }

    // ---- IA de la máquina minera ----
    // 1) primero pasa por encima de toda la cantera y le quita el pasto;
    // 2) después cava capa por capa, hacia adelante, de a 2 casillas (el ancho de la máquina);
    // 3) la primera casilla de cada capa queda como bajada (de mortero si hay, si no de tierra o piedra);
    // 4) cuando se llena (o queda poca batería) sale por sus bajadas, deja la carga en el núcleo y vuelve.
    var DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    function hasSlopeTo(q, nd) { for (var k = 0; k < q.dd.length; k++) if (q.dd[k] === nd && q.rs[k]) return true; return false; }
    // ---- el camino de la cantera (como en las minas a cielo abierto) ----
    // Una bajada recta de 2 de ancho pegada a una pared: entra por una esquina y sigue en la misma fila, una rampa de 2 x 2
    // por capa (la de la capa 2 justo después de la de la capa 1, y así). El resto de la cantera se cava completo.
    // lc = [esquina, giro]: esquina 0 noroeste, 1 noreste, 2 suroeste, 3 sureste; giro 0 la bajada corre a lo largo de x, 1 de y.
    function lcSign(r, c) { var sx = c & 1 ? -1 : 1, sy = c & 2 ? -1 : 1; return { sx: sx, sy: sy, i0: sx > 0 ? 0 : r.w - 1, j0: sy > 0 ? 0 : r.h - 1 }; }
    function laneLen(r, lc) { return lc[1] ? r.h : r.w; }
    // capa más honda posible: cada capa pide 2 casillas más de bajada (la capa 3, 6 de largo)
    function quarryMaxLayer(q) { if (q.cr) return CR ? CR.KIND[q.cr].layers : 2; if (Math.min(q.w, q.h) < 2) return 1; return Math.max(1, Math.min(3, ((q.lc ? laneLen(q, q.lc) : Math.max(q.w, q.h)) / 2) | 0)); }
    // ¿qué rampa es esta casilla? (0 si no es del camino)
    function laneNd(q, i, j, lc) {
      lc = lc || q.lc; if (!lc) return 0; var S = lcSign(q, lc[0]), a = S.sx > 0 ? i : q.w - 1 - i, c = S.sy > 0 ? j : q.h - 1 - j, t = lc[1] ? c : a, x = lc[1] ? a : c;
      if (x > 1) return 0; var nd = (t >> 1) + 1; return nd <= quarryMaxLayer(q) ? nd : 0;
    }
    // zona de giro: un cuadrado de 3 x 3 al pie de la rampa de cada capa, que se cava primero (ahí la máquina gira entera)
    function padHas(q, i, j, nd) {
      var lc = q.lc; if (!lc) return false; var S = lcSign(q, lc[0]), a = S.sx > 0 ? i : q.w - 1 - i, c = S.sy > 0 ? j : q.h - 1 - j, t = lc[1] ? c : a, x = lc[1] ? a : c;
      var L = laneLen(q, lc), t0 = Math.max(0, Math.min(2 * nd + 2, L - 3)); return x <= 2 && t >= t0 && t <= t0 + 2;
    }
    function maxD(q, i, j) { var ml = quarryMaxLayer(q), nd = q.lc ? laneNd(q, i, j) : 0; return Math.min(nd || ml, ml); }
    function rampBlock(r, nd, lc) {
      lc = lc || r.lc; if (!lc) return null;
      var S = lcSign(r, lc[0]), o = 2 * (nd - 1), alongX = !lc[1], L = laneLen(r, lc), T = [];
      if (o + 1 >= L || (alongX ? r.h : r.w) < 2) return null;
      if (nd > Math.max(1, Math.min(3, (L / 2) | 0))) return null;
      for (var b = 0; b < 2; b++) for (var a = 0; a < 2; a++) {
        var i = alongX ? S.i0 + S.sx * (o + a) : S.i0 + S.sx * b, j = alongX ? S.j0 + S.sy * b : S.j0 + S.sy * (o + a);
        T.push({ i: i, j: j, a: a, b: b });
      }
      var A = T.filter(function (t) { return t.a === 0; }), B = T.filter(function (t) { return t.a === 1; });
      var dir = alongX ? (S.sx > 0 ? 0 : 1) : (S.sy > 0 ? 2 : 3);
      return { A: A, B: B, all: A.concat(B), dir: dir };
    }
    function laneTiles(r, nd, lc) { var bl = rampBlock(r, nd, lc); return bl ? bl.all : []; }
    function laneDone(q, nd) { var t = laneTiles(q, nd); if (!t.length) return false; for (var k = 0; k < t.length; k++) if (!q.rs[t[k].j * q.w + t[k].i] || q.dd[t[k].j * q.w + t[k].i] !== nd) return false; return true; }
    function onLane(q, i, j, only) { if (!q.lc) return 0; var nd = laneNd(q, i, j); return only ? (nd === only ? nd : 0) : nd; }
    // la entrada (afuera, antes de la primera bajada) debe estar libre de árboles, rocas, agua y muros
    function laneOpen(r, lc) {
      var bl = rampBlock(r, 1, lc); if (!bl) return false; var D = DIRS[bl.dir];
      // afuera, frente a la bajada: lugar libre para que la máquina salga en reversa y gire (3 de largo, con una casilla más a cada lado)
      var P = [-D[1], D[0]];
      for (var k = -1; k <= 2; k++) for (var dd2 = 1; dd2 <= 3; dd2++) { var A0 = bl.A[0], A1 = bl.A[1], ox = A1.i - A0.i, oy = A1.j - A0.j, bx = r.x0 + A0.i + ox * k - D[0] * dd2, by = r.y0 + A0.j + oy * k - D[1] * dd2;
        if (blockedOut(bx, by) || (k >= 0 && k <= 1 && !inZone(bx + 0.5, by + 0.5))) return false; }
      return true;
    }
    // la mejor esquina: entrada libre y cerca del núcleo (el viaje a descargar es corto); si se puede, la misma de antes
    function chooseLane(r, keep, filt) {
      var c = st.core || { x: r.x0 + r.w / 2, y: r.y0 + r.h + 10 }, best = [0, 0], bs = 1e9;
      for (var k = 0; k < 8; k++) {
        var lc = [k >> 1, k & 1], bl = rampBlock(r, 1, lc); if (!bl || (filt && !filt(lc))) continue; var D = DIRS[bl.dir];
        var ex = r.x0 + (bl.A[0].i + bl.A[1].i) / 2 + 0.5 - D[0], ey = r.y0 + (bl.A[0].j + bl.A[1].j) / 2 + 0.5 - D[1];
        var sc = Math.hypot(ex - c.x, ey - c.y) + (laneOpen(r, lc) ? 0 : 1000) + (3 - Math.max(1, Math.min(3, (laneLen(r, lc) / 2) | 0))) * 40 + (keep && keep[0] === lc[0] && keep[1] === lc[1] ? -6 : 0);
        if (sc < bs) { bs = sc; best = lc; }
      }
      return best;
    }
    // canteras de antes (sin camino): se elige la esquina; sus bajadas viejas se desarman al final
    function ensureLane(q) { if (!q.lc) { q.lc = chooseLane(q); save(); } }
    // al agrandar: la misma esquina si sigue en el mismo lugar y libre; si no, la mejor nueva
    function growLane(q, r) {
      ensureLane(q); var S0 = lcSign(q, q.lc[0]), S1 = lcSign(r, q.lc[0]);
      if (q.x0 + S0.i0 === r.x0 + S1.i0 && q.y0 + S0.j0 === r.y0 + S1.j0 && laneOpen(r, q.lc)) return q.lc;
      return chooseLane(r, q.lc);
    }
    // una bajada vieja (fuera de la escalera) se desarma: queda como piso y devuelve su mortero
    function dismantle(q, k, why) {
      if (q.rs[k] === 3) { st.inv.mortero += 2; toast('La máquina desarmó una bajada vieja ' + why + ' y te devolvió 2 de cemento.'); }
      q.rs[k] = 0;
    }
    function anyGrass(q) { for (var k = 0; k < q.dd.length; k++) if (!q.sp[k] && !q.dd[k]) return true; return false; }
    function flatQ(q) { for (var k = 0; k < q.dd.length; k++) if (q.dd[k]) return false; return true; }
    // pasadas de 2 casillas a lo largo del lado más largo, empezando por el lado más cercano a la máquina
    function stripPlan(b, q) {
      var alongX = q.w >= q.h, n = Math.ceil((alongX ? q.h : q.w) / 2), out = [], ks = [];
      for (var k = 0; k < n; k++) ks.push(k);
      var c0 = alongX ? q.y0 + 1 : q.x0 + 1, c1 = alongX ? q.y0 + q.h - 1 : q.x0 + q.w - 1, bc = alongX ? b.y : b.x;
      if (Math.abs(bc - c1) < Math.abs(bc - c0)) ks.reverse();
      var a0 = (alongX ? q.x0 : q.y0) + 0.7, a1 = (alongX ? q.x0 + q.w : q.y0 + q.h) - 0.7, ba = alongX ? b.x : b.y, fwd = Math.abs(ba - a0) < Math.abs(ba - a1);
      ks.forEach(function (k) {
        var c = (alongX ? q.y0 : q.x0) + Math.min(2 * k + 1, (alongX ? q.h : q.w) - 1), s0 = fwd ? a0 : a1, s1 = fwd ? a1 : a0;
        out.push(alongX ? { x: s0, y: c } : { x: c, y: s0 }); out.push(alongX ? { x: s1, y: c } : { x: c, y: s1 }); fwd = !fwd;
      });
      return out;
    }
    function pickStrip(b, q, g) {
      var best = null, bs = 1e9, fx = Math.sin(b.a), fy = -Math.cos(b.a);
      for (var j = 0; j < q.h; j++) for (var i = 0; i < q.w; i++) {
        var k = j * q.w + i; if (q.sp[k] || q.dd[k]) continue;
        var tx = q.x0 + i, ty = q.y0 + j; if (!reach(g, tx, ty)) continue;
        var dx = tx + 0.5 - b.x, dy = ty + 0.5 - b.y, d = Math.hypot(dx, dy), ahead = d > 0.01 ? (dx * fx + dy * fy) / d : 0;
        var sc = d - ahead * 1.6 + j * 0.01;
        if (sc < bs) { bs = sc; best = { x: tx + 0.5, y: ty + 0.5 }; }
      }
      return best;
    }
    // la próxima tanda a cavar: la capa más alta primero, de a 2 casillas (la máquina va al medio de ambas),
    // desde casillas vecinas a las que se llega. Las bajadas solo se abren en la escalera (ver arriba).
    // dónde se para la máquina: un poco atrás del borde, salvo que atrás haya un árbol, roca, agua o muro (entonces justo en el borde)
    function standXY(mx, my, dir, S) { var bx = mx - dir[0] * S.back, by = my - dir[1] * S.back, tx = Math.floor(bx), ty = Math.floor(by); return !qAt(tx, ty) && blockedOut(tx, ty) ? [mx, my] : [bx, by]; }
    // trabajos a los que no pudo llegar: se saltan un rato para que elija otro
    function badJob(b, i, j, dir) { var t = b.bad && b.bad[i + ',' + j + ',' + dir[0] + ',' + dir[1]]; return t !== undefined && time - t < 25; }
    function laneJob(b, q, g, again, only) {
      for (var nd = only || 1; nd <= (only || 3); nd++) {
        if (laneDone(q, nd)) continue;
        var bl = rampBlock(q, nd); if (!bl) return null;
        var dir = DIRS[bl.dir], kA = function (t) { return t.j * q.w + t.i; };
        // las casillas ya cavadas a esa capa (canteras de antes) se vuelven bajada sin cavar
        bl.all.forEach(function (t) { var kk = kA(t); if (q.dd[kk] === nd && !q.rs[kk]) q.rs[kk] = nd === 1 ? 1 : 2; });
        var row = bl.A.every(function (t) { return q.rs[kA(t)] && q.dd[kA(t)] === nd; }) ? 'B' : 'A', T = bl[row], st0 = [];
        for (var k = 0; k < T.length; k++) {
          var kk = kA(T[k]); if (q.dd[kk] !== nd - 1) return null;
          var sx = q.x0 + T[k].i - dir[0], sy = q.y0 + T[k].j - dir[1];
          if (row === 'A' && nd === 1 && !qAt(sx, sy) && (blockedOut(sx, sy) || !reach(g, sx, sy) || badJob(b, T[k].i, T[k].j, dir))) {
            // la entrada quedó tapada: si todavía no hay camino, se busca otra esquina libre
            if (!again && !laneTiles(q, 1).some(function (t) { return q.rs[kA(t)]; })) { var nl = chooseLane(q, q.lc); if (nl[0] !== q.lc[0] || nl[1] !== q.lc[1]) { q.lc = nl; save(); return laneJob(b, q, g, true, only); } }
            if (!b.blockT || time - b.blockT > 30) { b.blockT = time; toast('La entrada de la cantera está tapada (árbol, roca o muro): despéjala para que la máquina haga su bajada.'); }
            return null;
          }
          if (!reach(g, sx, sy) || depthAt(sx, sy) !== (row === 'A' ? nd - 1 : nd)) return null;
          st0.push(T[k]);
        }
        var a0 = st0[0], a1 = st0[1], mx = q.x0 + (a0.i + a1.i) / 2 + 0.5 - dir[0], my = q.y0 + (a0.j + a1.j) / 2 + 0.5 - dir[1];
        var match = row === 'B' ? q.rs[kA(bl.A[0])] : 0;
        if (badJob(b, a0.i, a0.j, dir)) return null;
        var sp0 = standXY(mx, my, dir, spec(b));
        return { i: a0.i, j: a0.j, i2: a1.i, j2: a1.j, nd: nd, dir: dir, fromTop: row === 'A', ramp: row, match: match, stx: sp0[0], sty: sp0[1], sc: nd * 1000 - 60 };
      }
      return null;
    }
    function reachLower(g, q, nd) { for (var k = 0; k < q.dd.length; k++) if (q.dd[k] >= nd && reach(g, q.x0 + k % q.w, q.y0 + ((k / q.w) | 0))) return true; return false; }
    function pickDig(b, q, g, relax, onlyNd, noLane) {
      ensureLane(q);
      var S = spec(b), best = null, bs = 1e9, fx = Math.sin(b.a), fy = -Math.cos(b.a), PC = new Map();
      // ¿puede quedar mirando hacia dir en (x,y)? gira ahí mismo, o llega derecho desde atrás (como un conductor: nunca gira en un pasillo de 2)
      function canFace(x, y, dir, C) {
        var kk = (x * 4 | 0) + ',' + (y * 4 | 0) + ',' + dir[0] + dir[1]; if (C.has(kk)) return C.get(kk);
        var ok = Math.abs(dir[0] * fx + dir[1] * fy) > 0.9 && Math.hypot(x - b.x, y - b.y) < 0.6, d0 = depthAt(Math.floor(x), Math.floor(y));
        for (var s2 = 0; s2 <= 3 && !ok; s2++) {
          var ax = x - dir[0] * s2, ay = y - dir[1] * s2, atx = Math.floor(ax), aty = Math.floor(ay);
          if (s2 && (depthAt(atx, aty) !== d0 || slopeAt(atx, aty) || (!qAt(atx, aty) && blockedOut(atx, aty)))) break;
          if (canPivot({ x: ax, y: ay })) ok = true;
        }
        C.set(kk, ok); return ok;
      }
      var lj = noLane ? null : laneJob(b, q, g); if (lj) { best = lj; bs = lj.sc; }
      for (var j = 0; j < q.h; j++) for (var i = 0; i < q.w; i++) {
        var k = j * q.w + i, d = q.dd[k]; if (d >= maxD(q, i, j) || (onlyNd && d + 1 !== onlyNd)) continue;
        var tx = q.x0 + i, ty = q.y0 + j, nd = d + 1;
        if (onLane(q, i, j, nd) && !relax) continue; // la bajada de esta capa la abre laneJob
        var oldSlope = q.rs[k] > 0; if (oldSlope && !laneDone(q, d) && !relax) continue; // la bajada vieja se deja para el final
        for (var e = 0; e < 4; e++) {
          var dir = DIRS[e], sx = tx - dir[0], sy = ty - dir[1];
          if (!reach(g, sx, sy)) continue;
          var sd = depthAt(sx, sy); if (sd !== nd && !(relax && sd === d)) continue;
          // parada sobre una bajada: solo puede cavar hacia adelante, siguiendo la bajada (nunca de costado)
          if (slopeAt(sx, sy)) { var su = sdAt(sx, sy); if (su && (su[0] !== dir[0] || su[1] !== dir[1])) continue; }
          var fromTop = sd === d, px = dir[1], py = -dir[0];
          for (var sg = -1; sg <= 1; sg++) {
            var pair = sg !== 0, i2 = i + px * sg, j2 = j + py * sg;
            if (pair) {
              if (S.lane < 2 || i2 < 0 || j2 < 0 || i2 >= q.w || j2 >= q.h) continue;
              var k2 = j2 * q.w + i2; if (q.dd[k2] !== d || maxD(q, i2, j2) < nd || (onLane(q, i2, j2, nd) && !relax) || (q.rs[k2] && !oldSlope)) continue;
              if (!reach(g, sx + px * sg, sy + py * sg) || depthAt(sx + px * sg, sy + py * sg) !== sd) continue;
              if (slopeAt(sx + px * sg, sy + py * sg)) { var su2 = sdAt(sx + px * sg, sy + py * sg); if (su2 && (su2[0] !== dir[0] || su2[1] !== dir[1])) continue; }
            }
            var mx = sx + 0.5 + (pair ? px * sg * 0.5 : 0), my = sy + 0.5 + (pair ? py * sg * 0.5 : 0);
            if (badJob(b, i, j, dir)) continue;
            var spp = standXY(mx, my, dir, S), stx = spp[0], sty = spp[1];
            if ((!relax && fpBad(stx, sty, Math.atan2(dir[0], -dir[1]))) || (!noLane && !canFace(stx, sty, dir, PC))) continue;
            var dist = Math.hypot(stx - b.x, sty - b.y), ahead = dir[0] * fx + dir[1] * fy;
            // carriles alineados (de a 2 desde el borde o desde la escalera): así no quedan columnas sueltas de 1
            var latA = px !== 0 ? Math.min(i, i2 === undefined || !pair ? i : i2) : Math.min(j, j2 === undefined || !pair ? j : j2), latX = px !== 0;
            var LS = q.lc ? lcSign(q, q.lc[0]) : { sx: 1, sy: 1 }, org = latX ? (LS.sx > 0 ? 0 : q.w % 2) : (LS.sy > 0 ? 0 : q.h % 2), aligned = pair && ((latA - org) % 2 + 2) % 2 === 0;
            // como un tractor arando: sigue derecho, filas a lo largo del lado largo, y se da vuelta solo al final de la fila
            var alongLong = (dir[0] !== 0) === (q.w >= q.h), turn = ahead > 0.9 ? -12 : ahead < -0.9 ? 3 : 1.5;
            // de corrido: sigue la zanja que ya empezó (la casilla de más allá ya está cavada o es la pared), así no deja hoyos sueltos
            var fi = i + dir[0], fj = j + dir[1], ahead2 = fi < 0 || fj < 0 || fi >= q.w || fj >= q.h || q.dd[fj * q.w + fi] >= nd;
            var side2 = 0; for (var e2 = 0; e2 < 4; e2++) { var gi = i + DIRS[e2][0], gj = j + DIRS[e2][1]; if (gi >= 0 && gj >= 0 && gi < q.w && gj < q.h && q.dd[gj * q.w + gi] >= nd) side2++; }
            var sc = nd * 1000 + dist + turn - (ahead2 ? 40 : 0) - side2 * 6 - (alongLong ? 4 : 0) - (padHas(q, i, j, nd) ? 400 : 0) + (qAt(sx, sy) ? 0 : 4) - (pair ? 30 : 0) - (aligned ? 8 : 0) + (oldSlope ? 500 : 0) - (fromTop ? 6 : 0);
            if (sc < bs) { bs = sc; best = { i: i, j: j, i2: pair ? i2 : undefined, j2: pair ? j2 : undefined, nd: nd, dir: dir, fromTop: fromTop, relax: relax && fromTop && !reachLower(g, q, nd), stx: stx, sty: sty }; }
          }
        }
      }
      return best;
    }

    // ================= plan de cada capa (V0.5.4) =================
    // Coordenadas de la cantera según su bajada: t a lo largo (0 en la entrada), x a lo ancho (x 0 y 1 son la bajada).
    function ltx(q, i, j) { var S = lcSign(q, q.lc[0]), a = S.sx > 0 ? i : q.w - 1 - i, c = S.sy > 0 ? j : q.h - 1 - j; return q.lc[1] ? [c, a] : [a, c]; }
    function lij(q, t, x) { var S = lcSign(q, q.lc[0]), a = q.lc[1] ? x : t, c = q.lc[1] ? t : x; return [S.sx > 0 ? a : q.w - 1 - a, S.sy > 0 ? c : q.h - 1 - c]; }
    function lDirT(q) { var S = lcSign(q, q.lc[0]); return q.lc[1] ? DIRS[S.sy > 0 ? 2 : 3] : DIRS[S.sx > 0 ? 0 : 1]; }
    // la capa en que va: la más alta que todavía tiene algo por cavar (dentro de lo permitido)
    function curLayer(q) { var m = 9; for (var k = 0; k < q.dd.length; k++) { var d = q.dd[k]; if (d + 1 < m && d < maxD(q, k % q.w, (k / q.w) | 0)) m = d + 1; } return m < 9 ? m : 0; }
    // cantera de antes: tiene bajadas fuera del camino (esas usan el modo de rescate)
    function legacyQ(q) { for (var k = 0; k < q.dd.length; k++) if (q.rs[k] && !onLane(q, k % q.w, (k / q.w) | 0)) return true; return false; }
    // El plan, siempre en el mismo orden (así no deja hoyos sueltos ni anda de un lado a otro):
    //  capa 1: hace la bajada, baja y cava 3 hacia adelante, sale en reversa y cava el resto desde arriba;
    //  capa 2 y 3: cava todo desde arriba (parada en el piso de la capa de arriba) y la bajada nueva queda para el final;
    //  desde arriba va por pasadas de 2 a lo largo de la bajada, de la más lejana a la más cercana, y en cada pasada
    //  empieza por la punta y retrocede mientras cava, hacia la salida; lo que no se puede desde arriba se cava desde abajo.
    function pickDig2(b, q, g) {
      ensureLane(q);
      var nd = curLayer(q); if (!nd) return null;
      var W = q.w, H = q.h, N = W * H, L = laneLen(q, q.lc), WD = q.lc[1] ? W : H, DT = lDirT(q), S = spec(b);
      // 0) capa 1: primero la bajada
      if (nd === 1 && !laneDone(q, 1)) { var lj0 = laneJob(b, q, g, false, 1); if (lj0) return lj0; }
      var rampK = {}; if (nd >= 2) laneTiles(q, nd).forEach(function (t) { rampK[t.j * W + t.i] = 1; });
      function todo(k) { return q.dd[k] === nd - 1 && !rampK[k] && !q.rs[k] && maxD(q, k % W, (k / W) | 0) >= nd; }
      // 1) capa 1: baja y cava 3 hacia adelante desde abajo
      if (nd === 1 && laneDone(q, 1)) {
        for (var t = 2; t <= Math.min(4, L - 1); t++) {
          var A = lij(q, t, 0), C = lij(q, t, 1), ka = A[1] * W + A[0], kc = C[1] * W + C[0];
          if (q.dd[ka] >= 1 && q.dd[kc] >= 1) continue;
          if (!todo(ka) || !todo(kc)) break;
          var sa = lij(q, t - 1, 0), sc0 = lij(q, t - 1, 1);
          if (q.dd[sa[1] * W + sa[0]] !== 1 || q.dd[sc0[1] * W + sc0[0]] !== 1 || !reach(g, q.x0 + sa[0], q.y0 + sa[1]) || badJob(b, A[0], A[1], DT)) break;
          var sp0 = standXY(q.x0 + (sa[0] + sc0[0]) / 2 + 0.5, q.y0 + (sa[1] + sc0[1]) / 2 + 0.5, DT, S);
          return { i: A[0], j: A[1], i2: C[0], j2: C[1], nd: 1, dir: DT, fromTop: false, fw: true, stx: sp0[0], sty: sp0[1] };
        }
      }
      // 1b) capa 1: el bolsillo al lado de la zanja (x 2 y 3, igual de largo), desde afuera, de la punta hacia la entrada;
      //     así abajo queda un hoyo de 4 de ancho donde la máquina se da vuelta, y el resto lo cava desde adentro del hoyo
      var tEnd = Math.min(4, L - 1), fwDone = nd === 1 && laneDone(q, 1);
      for (var tf = 2; tf <= tEnd && fwDone; tf++) { var F0 = lij(q, tf, 0), F1 = lij(q, tf, 1); if (q.dd[F0[1] * W + F0[0]] < 1 || q.dd[F1[1] * W + F1[0]] < 1) fwDone = false; }
      if (fwDone && WD >= 4 && !b.noPocket) {
        // el bolsillo es 2 más largo que la zanja: así abajo queda lugar para que la máquina retroceda en curva y gire entera
        for (var tp = Math.min(tEnd + 2, L - 1); tp >= 2; tp--) {
          var PA = lij(q, tp, 2), PC2 = lij(q, tp, 3), kpa = PA[1] * W + PA[0], kpc = PC2[1] * W + PC2[0];
          if (q.dd[kpa] >= 1 && q.dd[kpc] >= 1) continue;
          if (!todo(kpa) || !todo(kpc)) break;
          var SA = lij(q, tp - 1, 2), SC = lij(q, tp - 1, 3), ksa = SA[1] * W + SA[0], ksc = SC[1] * W + SC[0];
          if (q.dd[ksa] || q.dd[ksc] || q.rs[ksa] || q.rs[ksc]) break;
          if (badJob(b, PA[0], PA[1], DT)) return { busy: true };
          var spk = standXY(q.x0 + (SA[0] + SC[0]) / 2 + 0.5, q.y0 + (SA[1] + SC[1]) / 2 + 0.5, DT, S), PCk = new Map();
          if (fpBad(spk[0], spk[1], Math.atan2(DT[0], -DT[1])) || !canFace2(b, spk[0], spk[1], DT, PCk)) break;
          var ppk = Math.hypot(spk[0] - b.x, spk[1] - b.y) < 0.6 ? [] : plan(b, spk[0], spk[1], null, undefined, DT);
          if (!ppk) { (b.bad = b.bad || {})[PA[0] + ',' + PA[1] + ',' + DT[0] + ',' + DT[1]] = time; if (!b.pkF) b.pkF = 0; if (++b.pkF > 6) b.noPocket = true; return { busy: true }; }
          return { i: PA[0], j: PA[1], i2: PC2[0], j2: PC2[1], nd: 1, dir: DT, fromTop: true, pocket: true, plan: true, stx: spk[0], sty: spk[1], pth: ppk.length ? ppk : null };
        }
        // 1c) el resto de la capa 1, desde adentro del hoyo, con un plan fijo (siempre el mismo orden, todo alcanzable)
        var scp = pickScript(b, q, g, todo, S);
        if (scp && !scp.busy) { b.scF = 0; return scp; }
        if (scp && scp.busy && (b.scF = (b.scF || 0) + 1) < 240) return scp;
        // (rescate: si el plan fijo no avanza, elige lo que pueda desde adentro)
        var inb = pickIn(b, q, g, nd, todo, S);
        if (inb && !inb.busy) { b.inF = 0; return inb; }
        if (inb && inb.busy && (b.inF = (b.inF || 0) + 1) < 300) return inb;
      }
      // 2) desde arriba
      var BW = W + 2, BN = BW * (H + 2), pass = new Uint8Array(BN);
      function bi(i, j) { return (j + 1) * BW + i + 1; }
      for (var j = -1; j <= H; j++) for (var i = -1; i <= W; i++) {
        var n = bi(i, j);
        if (i < 0 || j < 0 || i >= W || j >= H) pass[n] = nd === 1 && reach(g, q.x0 + i, q.y0 + j) ? 1 : 0;
        else { var k = j * W + i; pass[n] = q.dd[k] === nd - 1 && !q.rs[k] ? 1 : 0; }
      }
      function isSeed(i, j, entryOnly) {
        if (nd >= 2) return i >= 0 && j >= 0 && i < W && j < H && rampK[j * W + i] && reach(g, q.x0 + i, q.y0 + j);
        if (i >= 0 && j >= 0 && i < W && j < H) return false;
        return !entryOnly || ltx(q, i, j)[0] === -1; // el borde de la entrada
      }
      function bfs(P, entryOnly, extra) {
        var D = new Int32Array(BN).fill(-1), Qa = [];
        for (var j = -1; j <= H; j++) for (var i = -1; i <= W; i++) { var n = bi(i, j); if (P[n] && isSeed(i, j, entryOnly)) { D[n] = 0; Qa.push(n); } }
        for (var h = 0; h < Qa.length; h++) { var c = Qa[h]; for (var e = 0; e < 4; e++) { var m = c + (e === 0 ? 1 : e === 1 ? -1 : e === 2 ? BW : -BW); if (m < 0 || m >= BN || D[m] >= 0 || !P[m] || (extra && extra[m])) continue; D[m] = D[c] + 1; Qa.push(m); } }
        return D;
      }
      // distancias reales para la máquina: por carriles de 2 x 2 desde donde está (sin contar los giros)
      var NX0 = q.x0 - 4, NY0 = q.y0 - 4, NW = W + 9, NH = H + 9, ND = new Int32Array(NW * NH).fill(-1), Mb = memoBlocked(), NQ = [];
      // desde la entrada (fija), así cada pasada retrocede siempre hacia la salida y el orden no cambia
      var ebq = rampBlock(q, 1), eDq = ebq ? DIRS[ebq.dir] : [0, 0];
      var bx0 = ebq ? Math.round(q.x0 + (ebq.A[0].i + ebq.A[1].i) / 2 + 0.5 - eDq[0] * 1.5) : Math.round(b.x), by0 = ebq ? Math.round(q.y0 + (ebq.A[0].j + ebq.A[1].j) / 2 + 0.5 - eDq[1] * 1.5) : Math.round(b.y);
      if (bx0 >= NX0 && by0 >= NY0 && bx0 < NX0 + NW && by0 < NY0 + NH) { ND[(by0 - NY0) * NW + bx0 - NX0] = 0; NQ.push(bx0, by0); }
      for (var hq = 0; hq < NQ.length; hq += 2) {
        var X = NQ[hq], Y = NQ[hq + 1], dn = ND[(Y - NY0) * NW + X - NX0];
        for (var e0 = 0; e0 < 4; e0++) {
          var X2 = X + DIRS[e0][0], Y2 = Y + DIRS[e0][1]; if (X2 < NX0 || Y2 < NY0 || X2 >= NX0 + NW || Y2 >= NY0 + NH) continue;
          var n2 = (Y2 - NY0) * NW + X2 - NX0; if (ND[n2] >= 0 || !nodeOK(X2, Y2, Mb)) continue;
          var badS = false; for (var oy = -1; oy <= 0; oy++) for (var ox = -1; ox <= 0; ox++) [sdS(X2 + ox, Y2 + oy), sdS(X + ox, Y + oy)].forEach(function (u) { if (u && !(Math.abs(u[0]) === Math.abs(DIRS[e0][0]) && Math.abs(u[1]) === Math.abs(DIRS[e0][1]))) badS = true; });
          if (badS) continue; ND[n2] = dn + 1; NQ.push(X2, Y2);
        }
      }
      function nodeD(X, Y) { return X < NX0 || Y < NY0 || X >= NX0 + NW || Y >= NY0 + NH ? -1 : ND[(Y - NY0) * NW + X - NX0]; }
      // una esquina "de arriba": sus 4 casillas en el piso de esta capa (o afuera, en la capa 1)
      function surf(X, Y) { for (var oy = -1; oy <= 0; oy++) for (var ox = -1; ox <= 0; ox++) { var tx = X + ox, ty = Y + oy; if (slopeAt(tx, ty)) return false; if (qAt(tx, ty) ? depthAt(tx, ty) !== nd - 1 : nd !== 1) return false; } return true; }
      function tileD(i, j) { var tx = q.x0 + i, ty = q.y0 + j, bd = -1; for (var oy = 0; oy <= 1; oy++) for (var ox = 0; ox <= 1; ox++) { var d0 = nodeD(tx + ox, ty + oy); if (d0 >= 0 && surf(tx + ox, ty + oy) && (bd < 0 || d0 < bd)) bd = d0; } return bd; }
      var P2 = Math.floor((WD - 2) / 2), cand = [], fx = Math.sin(b.a), fy = -Math.cos(b.a), lastD = b.lastDir;
      for (j = 0; j < H; j++) for (i = 0; i < W; i++) {
        k = j * W + i; if (!todo(k) || !pass[bi(i, j)]) continue;
        var tx0 = ltx(q, i, j); if (WD % 2 === 1 && tx0[1] === WD - 1) continue; // la columna que sobra (ancho impar) va al final, desde abajo
        var dk = tileD(i, j); if (dk < 0) continue;
        var strip = tx0[1] >> 1, rank = P2 - strip;
        for (var e = 0; e < 4; e++) {
          var dir = DIRS[e], alongT = dir[0] === DT[0] && dir[1] === DT[1] || dir[0] === -DT[0] && dir[1] === -DT[1];
          var si = i - dir[0], sj = j - dir[1]; if (!pass[bi(si, sj)]) continue;
          var ds = tileD(si, sj); if (ds < 0) ds = nodeD(Math.round(q.x0 + si + 0.5 - dir[0] * 0.65), Math.round(q.y0 + sj + 0.5 - dir[1] * 0.65)); if (ds < 0) continue;
          var px = dir[1], py = -dir[0];
          for (var sg = -1; sg <= 1; sg++) {
            var pair = sg !== 0, i2 = i + px * sg, j2 = j + py * sg, single = !pair;
            if (pair) {
              if (i2 < 0 || j2 < 0 || i2 >= W || j2 >= H) continue; var k2 = j2 * W + i2;
              if (!todo(k2) || !pass[bi(i2, j2)] || !pass[bi(si + px * sg, sj + py * sg)]) continue;
              if (alongT && (ltx(q, i2, j2)[1] >> 1) !== strip) continue; // de a 2 dentro de su pasada
            }
            if (single) continue; // siempre de a 2 (la columna que sobra en una cantera de ancho impar se cava al final, desde abajo)
            var sc = rank * 1e5 + (alongT ? 0 : 4000) - dk * 50 + (ds >= dk ? 2500 : 0) + (lastD && (lastD[0] !== dir[0] || lastD[1] !== dir[1]) ? 3 : 0);
            cand.push({ sc: sc, i: i, j: j, i2: pair ? i2 : undefined, j2: pair ? j2 : undefined, dir: dir, si: si, sj: sj, sg: sg, strip: strip, dk: dk });
          }
        }
      }
      cand.sort(function (a, c) { return a.sc - c.sc; });
      var PC = new Map(), sMax = {}, tries = 0, plans = 0, eb = rampBlock(q, 1), eD = eb ? DIRS[eb.dir] : [0, 0];
      // la entrada: afuera, frente a la bajada (desde ahí sale al núcleo)
      var EX = eb ? q.x0 + (eb.A[0].i + eb.A[1].i) / 2 + 0.5 - eD[0] * 1.5 : 0, EY = eb ? q.y0 + (eb.A[0].j + eb.A[1].j) / 2 + 0.5 - eD[1] * 1.5 : 0;
      for (var ci = 0; ci < cand.length && tries < 60 && plans < 8; ci++) {
        var c = cand[ci];
        // dentro de una pasada no se salta: siempre lo más lejano primero (si eso no se puede ahora, prueba otra pasada)
        if (sMax[c.strip] === undefined) sMax[c.strip] = c.dk; if (c.dk < sMax[c.strip]) continue;
        if (badJob(b, c.i, c.j, c.dir)) continue; tries++;
        var px2 = c.dir[1], py2 = -c.dir[0];
        var mx = q.x0 + c.si + 0.5 + (c.i2 !== undefined ? px2 * c.sg * 0.5 : 0), my = q.y0 + c.sj + 0.5 + (c.i2 !== undefined ? py2 * c.sg * 0.5 : 0);
        var spp = standXY(mx, my, c.dir, S);
        if (fpBad(spp[0], spp[1], Math.atan2(c.dir[0], -c.dir[1])) || !canFace2(b, spp[0], spp[1], c.dir, PC)) continue;
        // que después de cavar todavía pueda salir de ahí (no quedar en una isla)
        var X = new Uint8Array(BN); X[bi(c.i, c.j)] = 1; if (c.i2 !== undefined) X[bi(c.i2, c.j2)] = 1;
        var D2 = bfs(pass, false, X); if (D2[bi(c.si, c.sj)] < 0) continue;
        if (c.i2 !== undefined && D2[bi(c.si + px2 * c.sg, c.sj + py2 * c.sg)] < 0) continue;
        // y que de verdad pueda llegar (ruta por carriles de 2 x 2)...
        var pth = Math.hypot(spp[0] - b.x, spp[1] - b.y) < 0.6 ? [] : (plans++, plan(b, spp[0], spp[1], null, undefined, c.dir));
        if (!pth) { (b.bad = b.bad || {})[c.i + ',' + c.j + ',' + c.dir[0] + ',' + c.dir[1]] = time; continue; }
        // ...y que después de cavar todavía pueda volver a la entrada (no quedar encerrada en un rincón)
        if (eb) {
          var k1 = c.j * W + c.i, k2 = c.i2 !== undefined ? c.j2 * W + c.i2 : -1, o1 = q.dd[k1], o2 = k2 >= 0 ? q.dd[k2] : 0;
          q.dd[k1] = nd; if (k2 >= 0) q.dd[k2] = nd; plans++;
          var back = plan({ x: spp[0], y: spp[1], a: Math.atan2(c.dir[0], -c.dir[1]) }, EX, EY);
          q.dd[k1] = o1; if (k2 >= 0) q.dd[k2] = o2;
          if (!back) { (b.bad = b.bad || {})[c.i + ',' + c.j + ',' + c.dir[0] + ',' + c.dir[1]] = time; continue; }
        }
        return { i: c.i, j: c.j, i2: c.i2, j2: c.j2, nd: nd, dir: c.dir, fromTop: true, plan: true, stx: spp[0], sty: spp[1], pth: pth.length ? pth : null };
      }
      if (ci < cand.length) return { busy: true }; // quedan opciones por revisar: sigue buscando en el próximo cuadro
      // 3) capa 2 y 3: la bajada nueva al final de lo que se cava desde arriba
      if (nd >= 2 && !laneDone(q, nd)) { var lj = laneJob(b, q, g, false, nd); if (lj) return lj; }
      // 4) lo que queda, desde abajo (ya hay piso amplio para girar)
      return pickReach(b, function () { return pickDig(b, q, g, false, nd, true); });
    }
    // El plan fijo de la capa 1 (después de la bajada, los 3 de adelante y el bolsillo), en coordenadas de la bajada
    // (t a lo largo desde la entrada, x a lo ancho; x 0-1 es la bajada). Cada paso: casillas a cavar y hacia dónde mira.
    //  1) alarga la zanja (x 0-1) hasta la pared del fondo;  2) igual con x 2-3 (ya hay un hoyo de 4 donde girar);
    //  3) pasadas de 2 a lo ancho (hacia x más grande), de la del fondo a la de adelante, cada una de corrido;
    //  4) la fila del fondo, de a 2;  5) las filas de adelante (junto a la entrada), hacia la entrada, de a 2.
    function scriptSteps(q) {
      var L = laneLen(q, q.lc), WD = q.lc[1] ? q.w : q.h, out = [], tEnd = Math.min(4, L - 1), pEnd = Math.min(tEnd + 2, L - 1);
      function add(t, x, t2, x2, dt, dx) { out.push({ t: t, x: x, t2: t2, x2: x2, dt: dt, dx: dx }); }
      for (var t = tEnd + 1; t < L; t++) add(t, 0, t, 1, 1, 0);
      for (t = pEnd + 1; t < L; t++) add(t, 2, t, 3, 1, 0);
      var cMin = 99;
      for (var c = L - 2; c >= 4; c -= 2) { cMin = c; for (var x = 4; x < WD; x++) add(c - 1, x, c, x, 0, 1); }
      // la fila del fondo: de a 2 (la que sobra en un ancho impar, sola junto a la pared)
      for (x = 4; x < WD; x += 2) add(L - 1, x, x + 1 < WD ? L - 1 : undefined, x + 1 < WD ? x + 1 : undefined, 1, 0);
      // las filas de adelante: cada par de columnas desde la pasada más cercana hacia la entrada
      var near = cMin < 99 ? cMin - 2 : L - 2;
      for (x = 2; x < WD; x += 2) { var top = x < 4 ? 1 : near; for (t = top; t >= 0; t--) add(t, x, x + 1 < WD ? t : undefined, x + 1 < WD ? x + 1 : undefined, -1, 0); }
      return out;
    }
    function pickScript(b, q, g, todo, S) {
      var W = q.w, steps = scriptSteps(q), L = laneLen(q, q.lc), WD = q.lc[1] ? q.w : q.h;
      var eb = rampBlock(q, 1), eD = eb ? DIRS[eb.dir] : [0, 0];
      var EX = eb ? q.x0 + (eb.A[0].i + eb.A[1].i) / 2 + 0.5 - eD[0] * 1.5 : 0, EY = eb ? q.y0 + (eb.A[0].j + eb.A[1].j) / 2 + 0.5 - eD[1] * 1.5 : 0;
      function kOf(t, x) { if (t === undefined || t < 0 || x < 0 || t >= L || x >= WD) return -1; var p = lij(q, t, x); return p[1] * W + p[0]; }
      for (var n = 0; n < steps.length; n++) {
        var c = steps[n], k1 = kOf(c.t, c.x), k2 = kOf(c.t2, c.x2), d1 = k1 >= 0 && todo(k1), d2 = k2 >= 0 && todo(k2);
        if (!d1 && !d2) continue;
        if (!d1) { k1 = k2; c = { t: c.t2, x: c.x2, dt: c.dt, dx: c.dx }; k2 = -1; } else if (!d2) k2 = -1;
        // el paso que sigue: desde dónde se cava (las casillas de atrás deben estar cavadas; si no, todavía no toca)
        var st1 = kOf(c.t - c.dt, c.x - c.dx); if (st1 < 0 || q.dd[st1] !== 1) return { busy: true, why: 'orden' };
        var A = [k1 % W, (k1 / W) | 0], Sa = [st1 % W, (st1 / W) | 0], dir = [A[0] - Sa[0], A[1] - Sa[1]];
        var mx = q.x0 + Sa[0] + 0.5, my = q.y0 + Sa[1] + 0.5, A2 = null;
        if (k2 >= 0) { var st2 = kOf(c.t2 - c.dt, c.x2 - c.dx); if (st2 >= 0) { mx = (mx + q.x0 + st2 % W + 0.5) / 2; my = (my + q.y0 + ((st2 / W) | 0) + 0.5) / 2; A2 = [k2 % W, (k2 / W) | 0]; } }
        var spp = standXY(mx, my, dir, S), ang = Math.atan2(dir[0], -dir[1]);
        // casilla sola: la máquina se para medio corrida hacia un lado (en su carril de siempre; el taladro igual la alcanza)
        if (!A2) { var pxs = dir[1], pys = -dir[0], c0 = spp; spp = null; for (var so = -1; so <= 1 && !spp; so += 2) { var sx2 = c0[0] + pxs * so * 0.5, sy2 = c0[1] + pys * so * 0.5; if (!fpBad(sx2, sy2, ang)) spp = [sx2, sy2]; } if (!spp) spp = c0; }
        if (badJob(b, A[0], A[1], dir)) return { busy: true };
        var near = Math.hypot(spp[0] - b.x, spp[1] - b.y) < 0.6 && Math.abs(Math.atan2(Math.sin(b.a - ang), Math.cos(b.a - ang))) < 0.3;
        var pth = near ? [] : plan(b, spp[0], spp[1], null, undefined, dir);
        if (!pth) { (b.bad = b.bad || {})[A[0] + ',' + A[1] + ',' + dir[0] + ',' + dir[1]] = time - 21; return { busy: true }; } // vuelve a intentar en 4 s
        return { i: A[0], j: A[1], i2: A2 ? A2[0] : undefined, j2: A2 ? A2[1] : undefined, nd: 1, dir: dir, fromTop: false, inside: true, plan: true, stx: spp[0], sty: spp[1], pth: pth.length ? pth : null };
      }
      return null;
    }
    // desde adentro del hoyo: la máquina en el piso de la capa nd cava las casillas de al lado (de a 2), en un orden fijo
    function pickIn(b, q, g, nd, todo, S) {
      var W = q.w, H = q.h, L = laneLen(q, q.lc), WD = q.lc[1] ? W : H, DT = lDirT(q), cand = [];
      function fl(t, x) { if (t < 0 || x < 0 || t >= L || x >= WD) return false; var p = lij(q, t, x), k = p[1] * W + p[0]; return q.dd[k] === nd && !q.rs[k] && !slopeAt(q.x0 + p[0], q.y0 + p[1]); }
      function td(t, x) { if (t < 0 || x < 0 || t >= L || x >= WD) return false; var p = lij(q, t, x); return todo(p[1] * W + p[0]); }
      // en coordenadas de la bajada: (dt, dx) por cada dirección
      var LD = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      for (var t = 0; t < L; t++) for (var x = 0; x < WD; x++) {
        if (!td(t, x)) continue;
        for (var e = 0; e < 4; e++) {
          var dt = LD[e][0], dx = LD[e][1], st = t - dt, sx = x - dx; if (!fl(st, sx)) continue;
          var pt = dx, px = dt; // a lo ancho del frente
          for (var sg = -1; sg <= 1; sg += 2) {
            var t2 = t + pt * sg, x2 = x + px * sg; if (!td(t2, x2) || !fl(st + pt * sg, sx + px * sg)) continue;
            if (dt && (x >> 1) !== (x2 >> 1)) continue; // a lo largo: dentro de su pasada de 2
            var sc;
            if (dt === 1 && x < 4) sc = t; // alarga la zanja de 4 hacia el fondo
            else if (dt === -1 && x < 4) sc = 1000 - t; // y hacia la entrada, al lado de la bajada
            else if (dx === 1) sc = 2000 + x * 100 + (L - Math.max(t, t2)); // ensancha hacia el costado, columna por columna
            else sc = 9000 + t + x; // lo que quede
            cand.push({ sc: sc, t: t, x: x, t2: t2, x2: x2, st: st, sx: sx, sg: sg, e: e });
          }
        }
      }
      // las casillas sueltas (sin pareja posible) al final
      if (!cand.length) for (t = 0; t < L; t++) for (x = 0; x < WD; x++) { if (!td(t, x)) continue; for (e = 0; e < 4; e++) { var st1 = t - LD[e][0], sx1 = x - LD[e][1]; if (fl(st1, sx1)) cand.push({ sc: 20000 + t + x, t: t, x: x, st: st1, sx: sx1, e: e }); } }
      if (!cand.length) return null;
      cand.sort(function (a, c) { return a.sc - c.sc; });
      var eb = rampBlock(q, 1), eD = eb ? DIRS[eb.dir] : [0, 0], tries = 0, plans = 0, ci;
      var EX = eb ? q.x0 + (eb.A[0].i + eb.A[1].i) / 2 + 0.5 - eD[0] * 1.5 : 0, EY = eb ? q.y0 + (eb.A[0].j + eb.A[1].j) / 2 + 0.5 - eD[1] * 1.5 : 0;
      for (ci = 0; ci < cand.length && tries < 50 && plans < 8; ci++) {
        var c = cand[ci], A = lij(q, c.t, c.x), A2 = c.t2 !== undefined ? lij(q, c.t2, c.x2) : null, Sa = lij(q, c.st, c.sx);
        var dir = [A[0] - Sa[0], A[1] - Sa[1]]; if (badJob(b, A[0], A[1], dir)) continue; tries++;
        var mx = q.x0 + Sa[0] + 0.5, my = q.y0 + Sa[1] + 0.5;
        if (A2) { var Sb = lij(q, c.st + (c.t2 - c.t), c.sx + (c.x2 - c.x)); mx = (mx + q.x0 + Sb[0] + 0.5) / 2; my = (my + q.y0 + Sb[1] + 0.5) / 2; }
        var spp = standXY(mx, my, dir, S), ang = Math.atan2(dir[0], -dir[1]);
        // casilla suelta en un rincón: la máquina se para medio corrida hacia adentro (el taladro igual la alcanza)
        if (!A2 && fpBad(spp[0], spp[1], ang)) { var pxs = dir[1], pys = -dir[0]; for (var so = -1; so <= 1; so += 2) { var sx2 = spp[0] + pxs * so * 0.5, sy2 = spp[1] + pys * so * 0.5; if (!fpBad(sx2, sy2, ang)) { spp = [sx2, sy2]; break; } } }
        if (fpBad(spp[0], spp[1], ang)) continue;
        var near = Math.hypot(spp[0] - b.x, spp[1] - b.y) < 0.6 && Math.abs(Math.atan2(Math.sin(b.a - ang), Math.cos(b.a - ang))) < 0.3;
        var pth = near ? [] : (plans++, plan(b, spp[0], spp[1], null, undefined, dir));
        if (!pth) { (b.bad = b.bad || {})[A[0] + ',' + A[1] + ',' + dir[0] + ',' + dir[1]] = time; continue; }
        if (eb) { // después de cavar, que todavía pueda volver a la entrada
          var k1 = A[1] * W + A[0], k2 = A2 ? A2[1] * W + A2[0] : -1, o1 = q.dd[k1], o2 = k2 >= 0 ? q.dd[k2] : 0;
          q.dd[k1] = nd; if (k2 >= 0) q.dd[k2] = nd; plans++;
          var back = plan({ x: spp[0], y: spp[1], a: ang }, EX, EY);
          q.dd[k1] = o1; if (k2 >= 0) q.dd[k2] = o2;
          if (!back) { (b.bad = b.bad || {})[A[0] + ',' + A[1] + ',' + dir[0] + ',' + dir[1]] = time; continue; }
        }
        return { i: A[0], j: A[1], i2: A2 ? A2[0] : undefined, j2: A2 ? A2[1] : undefined, nd: nd, dir: dir, fromTop: false, inside: true, plan: true, stx: spp[0], sty: spp[1], pth: pth.length ? pth : null };
      }
      return ci < cand.length ? { busy: true } : null;
    }
    // elige y revisa que de verdad pueda llegar (si no, la salta un rato y prueba la siguiente)
    function pickReach(b, fn) {
      for (var n = 0; n < 4; n++) {
        var t = fn(); if (!t || t.ramp || t.fw) return t;
        if (Math.hypot(t.stx - b.x, t.sty - b.y) < 0.6) return t;
        var p = plan(b, t.stx, t.sty, null, undefined, t.dir); if (p) { t.pth = p; return t; }
        (b.bad = b.bad || {})[t.i + ',' + t.j + ',' + t.dir[0] + ',' + t.dir[1]] = time;
      }
      return { busy: true };
    }
    // ¿puede quedar mirando hacia dir en (x, y)? gira ahí mismo, o llega derecho desde atrás (desde donde pueda girar o desde afuera)
    function canFace2(b, x, y, dir, C) {
      var kk = (x * 4 | 0) + ',' + (y * 4 | 0) + ',' + dir[0] + dir[1]; if (C.has(kk)) return C.get(kk);
      var fx = Math.sin(b.a), fy = -Math.cos(b.a), ok = Math.abs(dir[0] * fx + dir[1] * fy) > 0.9 && Math.hypot(x - b.x, y - b.y) < 0.6, d0 = depthAt(Math.floor(x), Math.floor(y));
      for (var s2 = 0; s2 <= 40 && !ok; s2++) {
        var ax = x - dir[0] * s2, ay = y - dir[1] * s2, atx = Math.floor(ax), aty = Math.floor(ay);
        if (s2 && !boxOf(atx, aty)) { ok = !blockedOut(atx, aty); break; }
        if (s2 && slopeAt(atx, aty)) { var su3 = sdAt(atx, aty); if (su3 && Math.abs(su3[0]) === Math.abs(dir[0]) && Math.abs(su3[1]) === Math.abs(dir[1])) { d0 = depthAt(atx, aty); continue; } break; } // por la bajada, derecho
        if (s2 && (depthAt(atx, aty) !== d0 || (!qAt(atx, aty) && blockedOut(atx, aty)))) { if (Math.abs(depthAt(atx, aty) - d0) === 1 && slopeAt(Math.floor(ax + dir[0]), Math.floor(ay + dir[1]))) { d0 = depthAt(atx, aty); } else break; }
        if (canPivot({ x: ax, y: ay })) ok = true;
      }
      C.set(kk, ok); return ok;
    }
    // al final: las bajadas viejas que quedaron fuera de la escalera se desarman (si la escalera ya llega a esa capa)
    function cleanupOld(q) {
      var n = 0;
      for (var k = 0; k < q.dd.length; k++) { if (!q.rs[k]) continue; var i = k % q.w, j = (k / q.w) | 0; if (onLane(q, i, j) || !laneDone(q, q.dd[k])) continue; dismantle(q, k, 'que quedó fuera de la escalera'); n++; }
      if (n) save(); return n;
    }
    // ¿queda algo por cavar?
    function digLeft(q) { for (var j = 0; j < q.h; j++) for (var i = 0; i < q.w; i++) if (q.dd[j * q.w + i] < maxD(q, i, j)) return true; return false; }
    // batería para volver al panel desde aquí, más lo que gasta en cavar el próximo par y un margen
    function batNeed(b) { var S = spec(b), d = st.core ? Math.hypot(b.x - panelPos().x, b.y - panelPos().y) : 10; return 0.04 + d * S.drainMove * 1.8 + S.drainDig * 4; }
    function startMine(b, q) { if (carryB === b) return; b.noPocket = false; b.pkF = 0; b.inF = 0; b.spOn = false; b.waitCam = false; b.revOut = false; b.lastFw = false; b.lq = q.id; b.mq = q; b.st = 'minar'; b.job = null; b.path = null; b.armGo = null; b.goHome = false; b.resume = null; b.fail = 0; b.sp = null; b.bad = null; save(); toast('Máquina ligada a la cantera ' + q.w + ' x ' + q.h + '.'); }
    function nearestQuarry(b) { var best = null, bd = 1e9; st.q.forEach(function (q) { if (q.cr) return; var d = Math.hypot(q.x0 + q.w / 2 - b.x, q.y0 + q.h / 2 - b.y); if (d < bd) { bd = d; best = q; } }); return best; }
    // dónde se puede descargar: en el suelo (capa 0), al lado del núcleo, en una casilla libre
    function coreGoal(tx, ty) { var c = st.core; return c && !depthAt(tx, ty) && Math.abs(tx + 0.5 - G0().bx) < G0().S / 2 + 2.2 && Math.abs(ty + 0.5 - G0().by) < G0().S / 2 + 2.2 && !nearCoreOrPanel(tx, ty, 0.3); }
    function unloadPoint() { var g = G0(); return { x: g.bx - 0.6, y: g.by + g.S / 2 + 1.7 }; }
    function nearCore(b) { return st.core && !depthAt(Math.floor(b.x), Math.floor(b.y)) && Math.abs(b.x - G0().bx) < G0().S / 2 + 2.6 && Math.abs(b.y - G0().by) < G0().S / 2 + 2.6; }
    function mineStep(b, dt) {
      var S = spec(b);
      // si se queda quieta sin cavar un rato, se rehace el plan (y se salta lo que no podía alcanzar)
      if (!b.wdg || Math.hypot(b.x - b.wdg.x, b.y - b.wdg.y) > 0.35 || b.digging || Math.abs(b.a - b.wdg.a) > 0.3) b.wdg = { x: b.x, y: b.y, a: b.a, t: time };
      else if (time - b.wdg.t > 7) { if (b.job) (b.bad = b.bad || {})[b.job.i + ',' + b.job.j + ',' + b.job.dir[0] + ',' + b.job.dir[1]] = time; b.job = null; b.path = null; b.nrT = 0; b.sp = null; b.wdg.t = time; }
      // cada máquina queda ligada a su cantera (no se confunde de dónde minar)
      if (b.lq) { if (!b.mq || b.mq.id !== b.lq) b.mq = st.q.filter(function (q2) { return q2.id === b.lq; })[0] || null; if (!b.mq) b.lq = null; }
      if (!b.lq) { b.mq = nearestQuarry(b); if (b.mq) b.lq = b.mq.id; }
      var q = b.mq; if (!q) { b.st = 'quieta'; toast('Primero marca una cantera (modo CONSTRUIR).'); return; }
      if (b.b <= 0.004) { b.st = 'quieta'; b.resume = 'minar'; b.job = null; b.path = null; toast('La máquina se quedó sin batería. Llévala con el dron (toca dos veces sobre ella) junto al panel para cargarla.'); refreshUI(true); return; }
      // antes de cada viaje: ¿le alcanza para volver al panel? (se puede apagar en su tarjeta: AUTOCARGA)
      if (!b.job && !b.noAuto && b.b < batNeed(b)) { b.st = 'cargar'; b.resume = 'minar'; b.path = null; toast('A la máquina no le alcanzaría la batería para volver: va a cargarse y después sigue.'); return; }
      // llena: a dejarlo al núcleo (descarga apenas llega cerca, por cualquier lado)
      if (b.ln >= S.cap || b.goHome) {
        if (!st.core) { b.st = 'quieta'; return; }
        if (nearCore(b)) { unloadMachine(b); b.goHome = false; b.path = null; b.homeFail = 0; return; }
        // solo por un camino de grava que una la cantera con el núcleo
        var co = camOK(q), htx = Math.floor(b.x), hty = Math.floor(b.y);
        if (!co.ok) { b.st = 'quieta'; b.path = null; if (!b.waitCam) { b.waitCam = true; toast('La máquina está llena y no tiene camino al núcleo: haz un CAMINO de 2 de ancho (modo CONSTRUIR → OBRAS) desde el borde de la cantera hasta el núcleo.'); try { if (window.ExorLocalNotif) window.ExorLocalNotif('Tu máquina minera espera un camino de 2 de ancho desde la cantera hasta el núcleo para llevar lo cavado.', 'CANTERA'); } catch (e) {} } refreshUI(true); return; }
        var onRoute = !!boxOf(htx, hty) || camAllowed(htx, hty);
        var up = unloadPoint(), r = goTo(b, st.core.x, st.core.y, dt, 0.8, 1, coreGoal, onRoute ? camAllowed : null);
        if (r === 'arrived') { unloadMachine(b); b.goHome = false; b.path = null; }
        else if (r !== 'moving') { b.path = null; b.homeFail = (b.homeFail || 0) + 1; if (b.homeFail > 3) { b.st = 'quieta'; b.homeFail = 0; toast(r === 'no hay camino' && onRoute ? 'La máquina no cabe por el camino hasta el núcleo: revisa que sea de 2 de ancho todo el largo, sin árboles ni rocas al lado.' : 'La máquina no puede llegar al núcleo: ' + r + '.'); } }
        return;
      }
      var btx = Math.floor(b.x), bty = Math.floor(b.y);
      // un trabajo en curso: cavar avanzando despacio
      if (b.job) {
        var J = b.job, dk = J.j * q.w + J.i;
        if (q.dd[dk] >= J.nd) { b.job = null; return; }
        if (J.ph === 'ir') {
          // si lleva mucho rato sin llegar (va y viene), se salta ese trabajo y busca otro
          if (time - (J.t0 || time) > 22 + (J.dist0 || 0) * 1.2) { (b.bad = b.bad || {})[J.i + ',' + J.j + ',' + J.dir[0] + ',' + J.dir[1]] = time; b.job = null; b.path = null; b.nrT = 0; return; }
          // como un conductor: cerca del lugar, si va a tener que quedar mirando al revés, gira antes (donde cabe) y entra en reversa
          var Ld = Math.hypot(J.stx - b.x, J.sty - b.y), fa0 = Math.atan2(J.dir[0], -J.dir[1]), df0 = Math.atan2(Math.sin(fa0 - b.a), Math.cos(fa0 - b.a));
          if (!J.align && Ld < 4.5 && Ld > 0.3 && Math.abs(df0) > 1.4 && canPivot(b)) J.align = 1;
          if (J.align === 1) { if (!faceTo(b, b.x + J.dir[0], b.y + J.dir[1], dt)) return; J.align = 2; }
          if (b.revOut && !depthAt(btx, bty)) b.revOut = false;
          if (b.revOut) J.align = 0;
          b.revPref = J.align === 2 || !!b.revOut;
          // casi en su lugar y casi derecha: se acomoda sola, suave, sin maniobrar
          var fa2 = Math.atan2(J.dir[0], -J.dir[1]), df2 = Math.atan2(Math.sin(fa2 - b.a), Math.cos(fa2 - b.a));
          var kf = Math.min(1, dt * 5);
          if (Ld < 0.55 && Math.abs(df2) < 0.45 && !b.revOut && fpMoveOK(b, b.x + (J.stx - b.x) * kf, b.y + (J.sty - b.y) * kf, b.a + df2 * kf)) {
            b.x += (J.stx - b.x) * kf; b.y += (J.sty - b.y) * kf; b.a += df2 * kf; b.mvT = time;
            if (Ld < 0.03 && Math.abs(df2) < 0.02) { b.x = J.stx; b.y = J.sty; b.a = fa2; b.path = null; b.revPref = false; J.ph = 'cavar'; J.t = 0; J.x0 = b.x; J.y0 = b.y; }
            return;
          }
          var rr = goTo(b, J.stx, J.sty, dt, 0.18); if (rr !== 'moving') b.revPref = false;
          if (rr === 'moving') return;
          if (rr !== 'arrived') { (b.bad = b.bad || {})[J.i + ',' + J.j + ',' + J.dir[0] + ',' + J.dir[1]] = time; b.job = null; b.path = null; b.fail = (b.fail || 0) + 1; if (b.fail > 6) { b.fail = 0; b.st = 'quieta'; toast('La máquina se atascó: ' + rr + '. Muévela un poco y vuelve a darle MINAR.'); refreshUI(true); } return; }
          J.ph = 'girar'; b.path = null;
        }
        var tcx = q.x0 + J.i + 0.5 + (J.i2 !== undefined ? (J.i2 - J.i) * 0.5 : 0), tcy = q.y0 + J.j + 0.5 + (J.j2 !== undefined ? (J.j2 - J.j) * 0.5 : 0);
        if (J.ph === 'girar') {
          var fa1 = Math.atan2(J.dir[0], -J.dir[1]), dd1 = Math.abs(Math.atan2(Math.sin(fa1 - b.a), Math.cos(fa1 - b.a)));
          if (dd1 > 0.3 && !canPivot(b)) { (b.bad = b.bad || {})[J.i + ',' + J.j + ',' + J.dir[0] + ',' + J.dir[1]] = time; b.job = null; b.path = null; return; }
          if (!faceTo(b, b.x + J.dir[0], b.y + J.dir[1], dt)) return;
          if (Math.hypot(J.stx - b.x, J.sty - b.y) > 0.03) { J.ph = 'ir'; return; } // se acomoda al centro antes de cavar
          if (!gearOK(b, 1)) return; // cambio de marcha antes de entrar a cavar
          J.ph = 'cavar'; J.t = 0; J.x0 = b.x; J.y0 = b.y;
        }
        // cavar: la máquina va entrando de a poco mientras el taladro come la casilla
        var T = S.digTime[J.nd] * (J.i2 !== undefined ? 1.5 : 1);
        J.t += dt; var f = Math.min(1, J.t / T), adv = S.creep * f;
        var nx = J.x0 + J.dir[0] * adv, ny = J.y0 + J.dir[1] * adv;
        b.x = nx; b.y = ny; b.wd = (b.wd || 0) + S.creep / T * dt; b.dr = (b.dr || 0) + dt * 3; b.digging = true; b.mvT = time;
        b.armGo = null; J.f = f; J.q = q;
        digFX(b, tcx, tcy, J.nd, dt, J);
        if (f >= 1) {
          b.fail = 0;
          var two = J.i2 !== undefined && q.dd[J.j2 * q.w + J.i2] === J.nd - 1, sk = J.ramp ? rampKind(J.nd, J.ramp, J.match, two ? 2 : 1) : J.fromTop && J.relax ? slopeKind(J.nd, two ? 2 : 1) : 0;
          digDone(b, q, J.i, J.j, J.nd, sk);
          if (two) digDone(b, q, J.i2, J.j2, J.nd, sk);
          b.armGo = null; b.job = null; b.hopT = time;
        }
        return;
      }
      // elegir el siguiente trabajo
      var g = boxOf(btx, bty) === q ? boxBFS(q, btx, bty) : null;
      if (!g) { // está afuera: planea desde el borde más cercano, pero va derecho al trabajo (por carriles de 2 x 2)
        var rn = ringNear(q, null, b.x, b.y); if (!rn) { b.st = 'quieta'; toast('La máquina no encuentra por dónde entrar a la cantera.'); return; }
        g = boxBFS(q, rn.x, rn.y); if (!g) { b.st = 'quieta'; toast('La máquina no encuentra por dónde entrar a la cantera.'); return; }
      }
      // quitar el pasto: en pasadas rectas de lado a lado (como cortando el pasto), no casilla por casilla
      if (anyGrass(q)) {
        if (!b.sp || b.sp.q !== q) b.sp = { q: q, pts: flatQ(q) ? stripPlan(b, q) : [] };
        var P = b.sp.pts;
        if (P.length) {
          // lejos del primer punto: llega por una ruta de verdad; después pasa derecho de lado a lado
          var w0 = P[0], far0 = Math.hypot(w0.x - b.x, w0.y - b.y) > 1.5 && !b.spOn, r2 = far0 ? goTo(b, w0.x, w0.y, dt, 0.4) : drive(b, w0.x, w0.y, dt, 0.35, S.stripSpeed);
          if (r2 === 'arrived') { b.spOn = true; b.path = null; P.shift(); } else if (r2 !== 'moving') { b.path = null; P.shift(); }
          return;
        }
      } else { b.sp = null; b.spOn = false; }
      var strip = pickStrip(b, q, g);
      if (strip) { var r1 = goTo(b, strip.x, strip.y, dt, 0.45, S.stripSpeed); if (r1 !== 'moving' && r1 !== 'arrived') b.path = null; return; }
      // si quedó chueca o corrida (sin ir a ningún lado), primero se acomoda a su carril
      var latOf = (function () { var tA = Math.round(b.a / (Math.PI / 2)) * (Math.PI / 2), lx = Math.round(Math.cos(tA)), ly = Math.round(Math.sin(tA)), cur = b.x * lx + b.y * ly; return Math.abs(Math.round(cur) - cur); })();
      if (!b.path && (axOff(b.a) > 0.03 || latOf > 0.04) && axOff(b.a) < 0.6 && settle(b, dt)) return;
      // chueca y sin poder enderezarse aquí: se mueve un poco adelante o atrás hasta donde sí pueda
      if (!b.path && axOff(b.a) > 0.06 && axOff(b.a) < 0.8 && unCrook(b, dt)) return;
      var t = legacyQ(q) ? pickReach(b, function () { return pickDig(b, q, g); }) : pickDig2(b, q, g);
      if (!t && digLeft(q)) t = pickReach(b, function () { return pickDig(b, q, g, true); }); // rescate (canteras raras o viejas): se permite abrir camino por donde se pueda
      if (t && t.busy) { b.busyN = (b.busyN || 0) + 1; if (b.busyN < 600) return; t = null; } else b.busyN = 0;
      if (!t) {
        if (cleanupOld(q)) return;
        if (b.ln > 0) { b.goHome = true; return; }
        b.st = 'quieta'; refreshUI(true);
        if (digLeft(q)) { toast('La máquina no tiene espacio para llegar a lo que falta cavar: deja libre una franja de 2 casillas alrededor de la cantera (sin árboles, rocas, construcciones ni el núcleo pegado) y dale MINAR otra vez.'); return; }
        var ml = quarryMaxLayer(q);
        toast(ml < 3 ? 'La cantera ya llegó a su capa más honda (capa ' + ml + '). Para llegar a la capa 3, AGRÁNDALA a 6 casillas de largo o más en el modo CONSTRUIR.' : 'La cantera ya está cavada hasta la capa 3. Puedes AGRANDARLA en el modo CONSTRUIR.');
        return;
      }
      if (b.lastFw && !t.fw) b.revOut = true; // terminó de cavar hacia adelante: sale en reversa por la bajada
      b.lastFw = !!t.fw; b.lastDir = t.dir;
      b.revPref = false;
      b.job = { i: t.i, j: t.j, i2: t.i2, j2: t.j2, nd: t.nd, dir: t.dir, fromTop: t.fromTop, relax: t.relax, ramp: t.ramp, match: t.match, ph: 'ir', stx: t.stx, sty: t.sty, t0: time, dist0: Math.hypot(t.stx - b.x, t.sty - b.y) };
      b.path = null; if (t.pth) { b.path = t.pth; b.goal = t.stx.toFixed(2) + ',' + t.sty.toFixed(2); b.detour = 0; }
      // ya está parado ahí y mirando hacia el bloque: sigue cavando sin frenar (avanza parejo por la fila)
      var fa = Math.atan2(t.dir[0], -t.dir[1]), da0 = Math.abs(Math.atan2(Math.sin(fa - b.a), Math.cos(fa - b.a)));
      if (Math.hypot(b.x - t.stx, b.y - t.sty) < 0.06 && da0 < 0.05 && (b.gear || 1) === 1) { b.x = t.stx; b.y = t.sty; b.a = fa; b.job.ph = 'cavar'; b.job.t = 0; b.job.x0 = b.x; b.job.y0 = b.y; }
    }
    // efectos al cavar (pocas partículas y reutilizadas): el frente se agrieta y se desmorona hacia el taladro,
    // terrones en arco hasta la tolva, polvo bajo que se va con el viento, chispas o brillo en la piedra y el hierro,
    // barro si llueve, y un temblor leve cerca de la cámara
    var WIND = { x: 0.35, y: 0.12 };
    function digFX(b, tx, ty, nd, dt, J) {
      var tip = lw(b, (Math.random() - 0.5) * 1.1, 1.5), hop = lw(b, (Math.random() - 0.5) * 0.4, 0.05), wet2 = R.lastWet ? R.lastWet() : 0;
      WIND.x = 0.35 + Math.sin(time * 0.05) * 0.25; WIND.y = 0.12 + Math.cos(time * 0.07) * 0.2;
      // terrones que saltan del frente y caen en la tolva
      if (Math.random() < dt * 7 * Q) dust.push({ x: tip.x, y: tip.y, x0: tip.x, y0: tip.y, x1: hop.x, y1: hop.y, t: 0, life: 0.55 + Math.random() * 0.2, s: 0.13 + Math.random() * 0.09, k: 'arco', m: nd >= 2 ? (nd >= 3 ? 'oscura' : 'piedra') : 'terron' });
      // tierra suelta que se escurre por el frente, como arena
      if (nd === 1 && Math.random() < dt * 9 * Q) { var sp0 = lw(b, (Math.random() - 0.5) * 1.1, 1.2 + Math.random() * 0.2); dust.push({ x: sp0.x, y: sp0.y, vx: -J.dir[0] * (0.35 + Math.random() * 0.3) + (Math.random() - 0.5) * 0.15, vy: -J.dir[1] * (0.35 + Math.random() * 0.3) + (Math.random() - 0.5) * 0.15, t: 0, life: 0.9 + Math.random() * 0.6, s: 0.05 + Math.random() * 0.05, k: 'arena' }); }
      // pedacitos que se desmoronan hacia el taladro
      if (Math.random() < dt * 6 * Q) clods(tip.x + J.dir[0] * 0.25, tip.y + J.dir[1] * 0.25, nd, 1);
      // polvo bajo que se queda y se va con el viento
      if (Math.random() < dt * 5 * Q) dust.push({ x: tip.x, y: tip.y, vx: WIND.x + (Math.random() - 0.5) * 0.4, vy: WIND.y + (Math.random() - 0.5) * 0.4, t: 0, life: 2.6 + Math.random() * 1.6, s: 0.9 + Math.random() * 0.7, k: 'nube', c: nd === 1 ? 1 : 0 });
      // piedra: chispas; hierro: brillo
      if (nd >= 2 && Math.random() < dt * 10 * Q) for (var k = 0; k < 2; k++) { var a = Math.random() * 6.28, v = 3 + Math.random() * 4; dust.push({ x: tip.x, y: tip.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, life: 0.18 + Math.random() * 0.15, s: 0.13, k: 'chispa' }); }
      if (nd >= 3 && (J.fe === undefined ? (J.fe = world.underground(tx, ty).hierro) : J.fe) > 0.15 && Math.random() < dt * 3 * Q) dust.push({ x: tip.x + (Math.random() - 0.5) * 0.6, y: tip.y + (Math.random() - 0.5) * 0.6, vx: 0, vy: 0, t: 0, life: 0.5, s: 0.35, k: 'brillo' });
      // barro si llueve (en la tierra)
      if (nd === 1 && wet2 > 0.05 && Math.random() < dt * 8 * Q) { var a2 = Math.random() * 6.28; dust.push({ x: tip.x, y: tip.y, vx: Math.cos(a2) * 1.6, vy: Math.sin(a2) * 1.6, z: 0, vz: 1.5 + Math.random() * 1.5, t: 0, life: 0.7, s: 0.1, k: 'barro' }); }
      if (Q >= 0.6 && Math.hypot(b.x - pos.x, b.y - pos.y) < 14) shakeAmt = Math.max(shakeAmt, nd >= 2 ? 0.04 : 0.025);
    }
    // el frente que se está cavando: lo que queda del bloque retrocede de a poco, con la pared rota encima del taladro
    // el frente de excavación: el bloque se desmorona en 4 pedazos desparejos que retroceden con el taladro.
    // Lo que queda del bloque, su talud y su borde se dibujan encima de la máquina: la punta del taladro queda metida en la tierra.
    // capas continuas: la textura grande cubre 4 x 4 casillas y se toma según la posición en el mundo (sin cortes entre casillas)
    function m4(v) { return ((v % 4) + 4) % 4; }
    function tileUV(d, tx, ty, x0, y0, x1, y1) {
      var AM = AM_ || R.amap(); if (x0 === undefined) { x0 = 0; y0 = 0; x1 = 1; y1 = 1; }
      if (!d) return subUV(AM.capa0, x0, y0, x1, y1);
      var big = AM['capaW' + (LTEX[d] || 3)]; if (!big) return subUV(AM['capa' + Math.min(3, d)], x0, y0, x1, y1);
      return subUV(big, (m4(tx) + x0) / 4, (m4(ty) + y0) / 4, (m4(tx) + x1) / 4, (m4(ty) + y1) / 4);
    }
    // variación suave de color (manchas grandes, no casilla por casilla)
    function vnoise(x, y) { var xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy); var a = hsh(xi, yi, 91), b = hsh(xi + 1, yi, 91), c = hsh(xi, yi + 1, 91), e = hsh(xi + 1, yi + 1, 91); return a + (b - a) * u + (c - a) * v + (a - b - c + e) * u * v; }
    function softShade(tx, ty) { return 0.94 + vnoise(tx / 5.3, ty / 5.3) * 0.08 + vnoise(tx / 2.1 + 7, ty / 2.1) * 0.03; }
    function subUV(uv, x0, y0, x1, y1) { return uv ? [uv[0] + (uv[2] - uv[0]) * x0, uv[1] + (uv[3] - uv[1]) * y0, uv[0] + (uv[2] - uv[0]) * x1, uv[1] + (uv[3] - uv[1]) * y1] : null; }
    function drawDigFaces(AM) {
      st.bld.forEach(function (b) {
        var J = b.job; if (!J || J.ph !== 'cavar' || !J.q) return; var q = J.q, f = J.f || 0, D = J.dir, P = [-D[1], D[0]];
        var wob = Math.sin(Math.PI * Math.min(1, f)) * 0.5;
        [[J.i, J.j], J.i2 !== undefined ? [J.i2, J.j2] : null].forEach(function (t) {
          if (!t) return; var tx = q.x0 + t[0], ty = q.y0 + t[1], cx = tx + 0.5, cy = ty + 0.5, k = t[1] * q.w + t[0], d = q.dd[k], nd = J.nd;
          // piso nuevo debajo (se ve donde ya se cavó)
          var ns = Math.pow(0.76, nd - 1) * softShade(tx, ty); quad(low, cx, cy, 1.012, 1.012, 0, tileUV(nd, tx, ty), ns, ns, ns, 1, 0);
          var wc = WALLC[nd] || WALLC[1], th = 0.24 + 0.2 * (nd - d - 1), sh = (d ? Math.pow(0.76, d - 1) * softShade(tx, ty) : 1);
          var ang = Math.atan2(-D[0], D[1]) + Math.PI, la = Math.atan2(D[0], -D[1]);
          // el taladro muerde con la forma de su punta: el frente es una curva (más hondo al centro del taladro) con un borde
          // irregular que cambia mientras cava. La tierra queda redondeada; la piedra se parte en lajas con ángulos al azar.
          var NP = 10, PW = 1 / NP, stone = nd >= 2, env = Math.sqrt(Math.max(0, Math.sin(Math.PI * Math.min(1, f))));
          var jcx = J.i2 !== undefined ? (J.i + J.i2) / 2 : J.i, jcy = J.i2 !== undefined ? (J.j + J.j2) / 2 : J.j, toff = (t[0] - jcx) * P[0] + (t[1] - jcy) * P[1];
          var RPa = [], step = Math.floor(f * 5);
          for (var p = 0; p < NP; p++) {
            var vcp = -0.5 + (p + 0.5) * PW, vw = vcp + toff, shp = Math.max(0, 1 - (vw / 0.62) * (vw / 0.62));
            var nz = stone ? (hsh(tx * 3 + ((p / 3) | 0), ty + step * 17, 41 + nd) - 0.5) * 0.24 : 0.05 * Math.sin(vw * 9 + f * 13 + tx) + 0.03 * Math.sin(vw * 23 - f * 7 + ty);
            RPa.push(Math.max(0, Math.min(1, 1 - f + (0.24 * (1 - shp) + nz) * env)));
          }
          for (p = 0; p < NP; p++) {
            var rp = RPa[p]; if (rp < 0.02) continue;
            var v0 = -0.5 + p * PW, vc = v0 + PW / 2, uc = 0.5 - rp / 2;
            var px = cx + D[0] * uc + P[0] * vc, py = cy + D[1] * uc + P[1] * vc;
            var lx0 = D[0] ? (D[0] > 0 ? 1 - rp : 0) : (P[0] > 0 ? p * PW : 1 - (p + 1) * PW), ly0 = D[1] ? (D[1] > 0 ? 1 - rp : 0) : (P[1] > 0 ? p * PW : 1 - (p + 1) * PW);
            var lw2 = D[0] ? rp : PW, lh2 = D[1] ? rp : PW, ww = D[0] ? rp : PW + 0.012, hh2 = D[0] ? PW + 0.012 : rp;
            var cr = sh * (1 - f * 0.18);
            quad(high, px, py, ww, hh2, 0, tileUV(d, tx, ty, lx0, ly0, lx0 + lw2, ly0 + lh2), cr, cr, cr, 1, 0);
            quad(high, px, py, ww, hh2, 0, subUV(AM.grieta, lx0, ly0, lx0 + lw2, ly0 + lh2), 1, 1, 1, Math.min(1, f * 1.5), 0);
            // el talud del frente sigue la curva (cada tramo inclinado como la curva), con su sombra y su borde
            var fu = 0.5 - rp, fx = cx + D[0] * fu + P[0] * vc, fy = cy + D[1] * fu + P[1] * vc;
            var rl = RPa[Math.max(0, p - 1)], rr2 = RPa[Math.min(NP - 1, p + 1)], slope = Math.atan2(rl - rr2, 2 * PW) * (P[0] + P[1] >= 0 ? 1 : -1);
            var tw = stone ? 0.84 + hsh(tx + p, ty + step, 14) * 0.22 : 0.92 + 0.06 * Math.sin(p * 1.7 + tx);
            var tth = th * (stone ? 0.85 + hsh(tx + p, ty + step, 12) * 0.4 : 1), sa = stone ? (hsh(tx + p, ty + step, 13) - 0.5) * 0.6 : 0;
            quad(high, fx - D[0] * tth / 2, fy - D[1] * tth / 2, PW * 1.5, tth, ang + slope + sa, subUV(AM.pared, p * PW, 0, (p + 1) * PW, 1), wc[0] * tw, wc[1] * tw, wc[2] * tw, 1, 0);
            quad(high, fx - D[0] * (tth + 0.06), fy - D[1] * (tth + 0.06), D[0] ? 0.13 : PW * 1.4, D[0] ? PW * 1.4 : 0.13, 0, null, 0, 0, 0, 0.3, 7);
            if (p % 2 === 0) quad(high, fx + D[0] * 0.06, fy + D[1] * 0.06, PW * 2.4, 0.34, la + slope, AM.labio, 1, 1, 1, 0.9, 0);
            // al pie del frente: terrones redondos de varios tamaños (tierra) o lajas partidas con ángulo al azar (piedra)
            var hc = hsh(tx * 7 + p, ty + step * 5, 21), hd = hsh(tx * 7 + p, ty + step * 5, 22);
            if (hc > 0.45) {
              var cs = stone ? 0.08 + hd * 0.12 : 0.05 + hd * 0.09, cu = fu - 0.06 - hd * 0.28, gcc = stone ? (nd >= 3 ? 0.3 : 0.58) : 0.36;
              quad(high, cx + D[0] * cu + P[0] * vc, cy + D[1] * cu + P[1] * vc, cs * (stone ? 1.3 : 1), cs * (stone ? 0.6 : 0.8 + hc * 0.3), hc * 6.28, null, gcc * (stone ? 1 : 1.25), gcc, gcc * (stone ? 1.06 : 0.72), 1, 7);
            }
          }
          // al final la punta del taladro pasa el borde de la casilla: la tierra de al lado la tapa (queda metida, no encima)
          if (f > 0.45) {
            var bi = t[0] + D[0], bj = t[1] + D[1], inQ = bi >= 0 && bj >= 0 && bi < q.w && bj < q.h, bd = inQ ? q.dd[bj * q.w + bi] : -1;
            var ex2 = cx + D[0] * 0.71, ey2 = cy + D[1] * 0.71;
            if (inQ && bd === d && !q.rs[bj * q.w + bi]) { var bx0 = D[0] ? (D[0] > 0 ? 0 : 0.58) : 0, by0 = D[1] ? (D[1] > 0 ? 0 : 0.58) : 0; quad(high, ex2, ey2, D[0] ? 0.42 : 1.012, D[0] ? 1.012 : 0.42, 0, tileUV(d, tx + D[0], ty + D[1], bx0, by0, bx0 + (D[0] ? 0.42 : 1), by0 + (D[1] ? 0.42 : 1)), sh, sh, sh, 1, 0); }
            else if (bd < d) quad(high, ex2, ey2, 1.12, 0.46, la, AM.labio, 1, 1, 1, 1, 0);
          }
          // bordes de los costados (si al lado está más hondo): solo a lo largo de lo que falta cavar
          var rem = Math.max(0, 1 - f);
          if (rem > 0.04) for (var sg = -1; sg <= 1; sg += 2) {
            var ni = t[0] + P[0] * sg, nj = t[1] + P[1] * sg, nd2 = ni < 0 || nj < 0 || ni >= q.w || nj >= q.h ? -1 : q.dd[nj * q.w + ni];
            var isPair = J.i2 !== undefined && ((ni === J.i && nj === J.j) || (ni === J.i2 && nj === J.j2)); if (isPair || nd2 <= d) continue;
            var ox = cx + P[0] * sg * 0.31 + D[0] * (0.5 - rem / 2), oy = cy + P[1] * sg * 0.31 + D[1] * (0.5 - rem / 2);
            quad(high, ox, oy, rem * 1.05, 0.38, Math.atan2(-P[0] * sg, P[1] * sg), AM.labio, 1, 1, 1, 0.85, 0);
          }
        });
      });
    }
    // hojas que caen del arbusto al cortarlo (verdes, con escarcha o secas según el tipo)
    function leafFx(x, y, type, n) {
      var c = type === 'arbustoSeco' ? [0.62, 0.52, 0.28] : type === 'arbustoNieve' ? [0.55, 0.7, 0.62] : [0.3, 0.62, 0.25];
      for (var k = 0; k < n; k++) { var a = Math.random() * 6.28, v = 0.5 + Math.random() * 1.4, sh = 0.85 + Math.random() * 0.3; dust.push({ x: x + (Math.random() - 0.5) * 0.6, y: y + (Math.random() - 0.5) * 0.6, vx: Math.cos(a) * v, vy: Math.sin(a) * v, z: 0.4 + Math.random() * 0.6, vz: 0.6 + Math.random(), t: 0, life: 1.4 + Math.random() * 0.8, s: 0.1 + Math.random() * 0.08, k: 'hoja', c: [c[0] * sh, c[1] * sh, c[2] * sh] }); }
    }
    function clods(x, y, nd, n) {
      for (var k = 0; k < n; k++) { var a = Math.random() * 6.28, v = 0.8 + Math.random() * 1.8; dust.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, z: 0, vz: 2 + Math.random() * 2.5, t: 0, life: 1.2, s: 0.12 + Math.random() * 0.1, k: nd >= 2 ? 'piedra' : 'terron' }); }
    }
    // la bajada que deja la máquina: de mortero si alcanza (2 por casilla), si no de tierra o piedra
    function slopeKind(nd, n) {
      if (st.inv.mortero >= 2 * n) { st.inv.mortero -= 2 * n; toast('La máquina hizo su bajada' + (n > 1 ? ' de 2' : '') + ' a la capa ' + nd + ' con cemento.'); return 3; }
      toast('La máquina dejó una bajada' + (n > 1 ? ' de 2' : '') + ' de ' + (nd === 1 ? 'tierra' : 'piedra') + ' a la capa ' + nd + ' (con ' + 2 * n + ' de cemento sería más rápida).');
      return nd === 1 ? 1 : 2;
    }
    // la bajada de 2 x 2 del camino: de cemento si alcanza (2 por casilla, 8 en total), si no de tierra o piedra
    function rampKind(nd, row, match, n) {
      var nat = nd === 1 ? 1 : 2;
      if (row === 'B') { if (match === 3 && st.inv.mortero >= 2 * n) { st.inv.mortero -= 2 * n; return 3; } return match === 3 ? nat : (match || nat); }
      if (st.inv.mortero >= 8) { st.inv.mortero -= 2 * n; toast('La máquina empezó la bajada a la capa ' + nd + ' con cemento.'); return 3; }
      toast('La máquina hace la bajada a la capa ' + nd + ' de ' + (nd === 1 ? 'tierra' : 'piedra') + ' (con 8 de cemento sería más rápida).');
      return nat;
    }
    function digDone(b, q, i, j, nd, sk) {
      var tx = q.x0 + i + 0.5, ty = q.y0 + j + 0.5, k = j * q.w + i, S = spec(b);
      if (q.rs[k] && !sk) dismantle(q, k, 'al cavar más hondo');
      q.dd[k] = nd; q.sp[k] = 1; b.b = Math.max(0, b.b - S.drainDig); takeRocks(b, q.x0 + i, q.y0 + j); clearTile(q.x0 + i, q.y0 + j);
      // primera casilla de la capa: queda como bajada
      if (sk) q.rs[k] = sk;
      q.heap = (q.heap || 0) + 1;
      var add = digYield(q, i, j, nd);
      for (var k2 in add) { b.ld[k2] = (b.ld[k2] || 0) + add[k2]; b.ln += add[k2]; }
      for (var n = 0; n < 6 * Q + 2; n++) dust.push({ x: tx + (Math.random() - 0.5), y: ty + (Math.random() - 0.5), vx: (Math.random() - 0.5) * 1.6, vy: (Math.random() - 0.5) * 1.6, t: 0, life: 1.3, s: 0.8 + Math.random() * 0.5, c: nd === 1 ? 1 : 0 });
      save();
    }
    // lo que sale de una casilla al cavarla: arriba el material del suelo (arena en la arena, tierra en lo demás),
    // en la capa 2 piedra, en la 3 piedra oscura con algo de hierro o litio; y si cruza el depósito de la capa de arriba, un poco de él
    function surfMat(tx, ty) { return IND && IND.sandAt(tx, ty) ? 'arena' : 'tierra'; }
    // lo que sale de la roca de cada capa (sin contar las menas)
    var LROCK = [null, null, ['piedra', 2], ['piedra', 3], ['oscura', 2], ['oscura', 3], ['pizarra', 2], ['granito', 2], ['basalto', 2], ['obsidiana', 2], ['basalto', 2], ['obsidiana', 2], ['obsidiana', 2]];
    function digYield(q, i, j, nd) {
      var tx = q.x0 + i, ty = q.y0 + j, add = {};
      if (nd === 1) add[surfMat(tx, ty)] = 9; else { var lr = LROCK[nd] || LROCK[12]; add[lr[0]] = lr[1] * 3; } // cada casilla da mucho más (antes 3 y 2-3)
      return add;
    }
    // la grúa cava la casilla hasta la capa nd. Si en esa capa hay una mena, primero se lleva el mineral en varios viajes
    // (hasta "take" por viaje); la casilla baja recién cuando la mena queda vacía.
    function craneDig(q, i, j, nd, take) {
      var k = j * q.w + i, tx = q.x0 + i, ty = q.y0 + j, ore = IND ? IND.oreAt(tx, ty, nd) : null, add = {};
      if (ore) {
        if (!q.om) q.om = {}; var key = k + ':' + nd, rem = q.om[key] !== undefined ? q.om[key] : IND.oreAmt(tx, ty, nd), got = Math.min(rem, Math.max(1, take || 8));
        rem -= got; add[ore] = got;
        if (rem > 0) { q.om[key] = rem; q.sp[k] = 1; save(); add._keep = 1; return add; }
        delete q.om[key];
      }
      q.dd[k] = nd; q.sp[k] = 1; clearTile(tx, ty); save();
      var y = digYield(q, i, j, nd); for (var kk in y) add[kk] = (add[kk] || 0) + y[kk];
      return add;
    }
    function menaLeft(q, i, j, nd) { var tx = q.x0 + i, ty = q.y0 + j, ore = IND ? IND.oreAt(tx, ty, nd) : null; if (!ore) return null; var key = (j * q.w + i) + ':' + nd; return { k: ore, n: q.om && q.om[key] !== undefined ? q.om[key] : IND.oreAmt(tx, ty, nd) }; }
    function unloadMachine(b) {
      if (st.core) b.armUse = { x: st.core.x, y: st.core.y, until: time + 1.4 };
      var parts = []; for (var k in b.ld) if (b.ld[k]) { st.inv[k] += b.ld[k]; parts.push('+' + b.ld[k] + ' ' + NAMES[k].toLowerCase()); }
      b.ld = {}; b.ln = 0; save(); if (parts.length) toast('La máquina dejó en el núcleo: ' + parts.join(', ') + '.'); refreshUI(true);
    }

    // ---------- manejar una máquina (doble toque) ----------
    var drv = null, drvDrill = false, lastTap = null;
    function startDrive(b) {
      drv = b; b.st = 'manual'; b.path = null; b.armGo = null; b.job = null; drvDrill = false; sel = b; awaitMove = awaitArm = false;
      document.body.classList.add('m-maneja'); toast('Manejas la máquina: muévete con el joystick o WASD. VOLVER AL DRON para salir.'); refreshUI(true);
    }
    function stopDrive() {
      if (!drv) return; drv.st = 'quieta'; drv.armGo = null; drv = null; drvDrill = false;
      document.body.classList.remove('m-maneja'); save(); refreshUI(true);
    }
    // la casilla frente al taladro y si se puede cavar a mano
    function frontDig(b) {
      var t = lw(b, 0, 1.45), tx = Math.floor(t.x), ty = Math.floor(t.y), q = qAt(tx, ty);
      if (!q) return null;
      var i = tx - q.x0, j = ty - q.y0, d = q.dd[j * q.w + i], cd = depthAt(Math.floor(b.x), Math.floor(b.y));
      if (d >= maxD(q, i, j)) return { q: q, i: i, j: j, why: d >= 3 ? 'Ya está en la capa 3.' : 'Esa casilla es parte de la bajada: no se cava más hondo.' };
      if (cd !== d && cd !== d + 1) return { q: q, i: i, j: j, why: 'Desde aquí no se alcanza: baja por una bajada.' };
      var r = { q: q, i: i, j: j, why: '', fromTop: cd === d };
      // el taladro es ancho: si al lado hay otra casilla igual, cava las 2 juntas
      for (var sg = -1; sg <= 1; sg += 2) {
        var t2 = lw(b, sg * 0.5, 1.55), tx2 = Math.floor(t2.x), ty2 = Math.floor(t2.y);
        if ((tx2 === tx && ty2 === ty) || qAt(tx2, ty2) !== q) continue;
        var i2 = tx2 - q.x0, j2 = ty2 - q.y0; if (q.dd[j2 * q.w + i2] !== d || maxD(q, i2, j2) <= d) continue;
        r.i2 = i2; r.j2 = j2; break;
      }
      return r;
    }
    // entrada del jugador mientras maneja: el joystick dice hacia dónde ir
    function driveInput(mx, my, turbo, dt) {
      if (IND && IND.turOn && IND.turOn()) { IND.turAim(mx, my); return; }
      var b = drv; if (!b) return null; var S = spec(b);
      if (b.p < 1 || st.bld.indexOf(b) < 0) { stopDrive(); return null; }
      var L = Math.hypot(mx, my);
      b.mv = 0;
      if (L > 0.15 && b.b > 0) {
        var want = Math.atan2(my, mx) + Math.PI / 2, da = Math.atan2(Math.sin(want - b.a), Math.cos(want - b.a));
        var turn = clamp(da, -dt * S.turn * 1.1, dt * S.turn * 1.1); b.a += turn; b.wd = (b.wd || 0) + Math.abs(turn) * 0.7;
        if (Math.abs(da) < 0.9) {
          var ctx = Math.floor(b.x), cty = Math.floor(b.y);
          var sp = (turbo ? S.speed * 1.4 : S.speed) * slopeSpeed(ctx, cty) * Math.min(1, L) * dt * Math.max(0.2, Math.cos(da)), nx = b.x + Math.sin(b.a) * sp, ny = b.y - Math.cos(b.a) * sp;
          var f = lw({ x: nx, y: ny, a: b.a }, 0, 1.1), ntx = Math.floor(nx), nty = Math.floor(ny);
          if (stepOK(ctx, cty, ntx, nty) && stepOK(ntx, nty, Math.floor(f.x), Math.floor(f.y))) { moveTo(b, nx, ny, sp, dt); b.mv = sp / dt; }
          else if (!b.bumpT || time - b.bumpT > 2.5) { b.bumpT = time; toast(depthAt(ctx, cty) ? 'Es un talud alto: sube o baja por la bajada.' : 'Hay algo en el camino.'); }
        }
      }
      if (drvDrill) {
        var fd = frontDig(b);
        b.dr = (b.dr || 0) + dt * 3; b.digging = true;
        if (fd && !fd.why && b.ln < S.cap && b.b > 0) {
          var nd = fd.q.dd[fd.j * fd.q.w + fd.i] + 1, tc = { x: fd.q.x0 + fd.i + 0.5, y: fd.q.y0 + fd.j + 0.5 };
          b.mdig = (b.mdig && b.mdig.k === fd.i + ',' + fd.j + ',' + nd) ? b.mdig : { k: fd.i + ',' + fd.j + ',' + nd, t: 0 };
          b.mdig.t += dt; b.armGo = { x: tc.x + Math.sin(time * 3) * 0.3, y: tc.y + Math.cos(time * 2.3) * 0.3 };
          digFX(b, tc.x, tc.y, nd, dt);
          if (b.mdig.t >= S.digTime[nd] * (fd.i2 !== undefined ? 1.5 : 1)) {
            var two = fd.i2 !== undefined, sk = fd.fromTop && !hasSlopeTo(fd.q, nd) ? slopeKind(nd, two ? 2 : 1) : 0;
            digDone(b, fd.q, fd.i, fd.j, nd, sk); if (two) digDone(b, fd.q, fd.i2, fd.j2, nd, sk);
            b.mdig = null; b.armGo = null;
          }
        } else { b.armGo = null; if (fd && fd.why && (!b.digWhyT || time - b.digWhyT > 3)) { b.digWhyT = time; toast(fd.why); } else if (b.ln >= S.cap && (!b.digWhyT || time - b.digWhyT > 3)) { b.digWhyT = time; toast('Carga llena: llévala cerca del núcleo para descargar.'); } }
      }
      if (b.ln > 0 && nearCore(b)) unloadMachine(b);
      return b;
    }

    // ---------- máquina minera ----------
    // local (lx a la derecha, ly hacia adelante) a mundo
    function lw(b, lx, ly) { var s = Math.sin(b.a), c = Math.cos(b.a); return { x: b.x + c * lx + s * ly, y: b.y + s * lx - c * ly }; }
    // orugas: una a cada lado, metidas bajo la carrocería; ancho total 1.7 (cabe en su carril de 2 con margen)
    var TRX = 0.66, TRW = 0.36, TRL = 1.6, MBODY = 2.0, MDRILL = 1.15;
    var WHEELS = [[-TRX, 0.6], [TRX, 0.6], [-TRX, 0.2], [TRX, 0.2], [-TRX, -0.2], [TRX, -0.2], [-TRX, -0.6], [TRX, -0.6]];
    // dibuja la máquina; ghost: plano (azul o rojo) con alfa; p: cuánto está armada
    // el dron se lleva una máquina colgando del gancho (doble toque), muy despacio; doble toque otra vez para soltarla
    var carryB = null;
    function canDropMachine(b, x, y) {
      var tx = Math.floor(x), ty = Math.floor(y);
      if (world.tileInfo(x, y).water && !bridgeSet.has(tx + ',' + ty)) return 'Ahí hay agua: se arruinaría.';
      if (st.core && Math.abs(x - G0().bx) < G0().S / 2 + 1.1 && Math.abs(y - G0().by) < G0().S / 2 + 1.1) return 'Ahí está el núcleo.';
      var a = Math.round(b.a / (Math.PI / 2)) * (Math.PI / 2);
      if (fpBad(x, y, a)) return 'No cabe ahí (muros, árboles, rocas o un desnivel debajo).';
      for (var i = 0; i < st.bld.length; i++) { var o = st.bld[i]; if (o !== b && Math.hypot(o.x - x, o.y - y) < 1.9) return 'Ahí hay otra máquina.'; }
      return '';
    }
    function hookMachine(x, y) {
      if (carryB) {
        var b = carryB, a = Math.round(b.a / (Math.PI / 2)) * (Math.PI / 2), why = canDropMachine(b, b.x, b.y);
        if (why) { toast('No puedes soltarla aquí: ' + why); return true; }
        b.a = a; b.st = 'quieta'; b.hung = false; carryB = null; b.path = null; b.job = null; b.bad = null; save();
        toast(b.resume ? 'Máquina en el suelo. Si queda junto al panel se carga y después sigue minando sola.' : 'Máquina en el suelo.'); refreshUI(true); return true;
      }
      var best = null, bd = 1.8;
      st.bld.forEach(function (b) { var d = Math.hypot(b.x - x, b.y - y); if (b.p >= 1 && d < bd) { bd = d; best = b; } });
      if (!best) return false;
      if (Math.hypot(best.x - pos.x, best.y - pos.y) > 6) { toast('Acerca el dron a la máquina para engancharla.'); return true; }
      if (best.st === 'minar' || best.resume) best.resume = 'minar';
      best.st = 'colgando'; best.hung = true; best.job = null; best.path = null; best.goHome = false; best.armGo = null; carryB = best; sel = null;
      toast('Llevas la máquina colgando del gancho: el dron va muy lento. Toca dos veces para soltarla.'); refreshUI(true); return true;
    }
    function drawMachine(b, AM, ghost, gcol) {
      var dsh = ghost ? 1 : 1 - 0.12 * depthAt(Math.floor(b.x), Math.floor(b.y));
      // el motor siempre vibra un poco y suelta humo (más cuando trabaja)
      if (!ghost && b.p >= 1) {
        var busy = b.digging || time - (b.mvT || 0) < 0.3, vib = (busy ? 0.022 : 0.012) * Math.sin(time * 47 + b.x);
        b = { x: b.x + Math.cos(b.a) * vib, y: b.y + Math.sin(b.a) * vib, a: b.a, wd: b.wd, dr: b.dr, arm: b.arm, armS: b.armS, armShut: b.armShut, armT: b.armT, armU: b.armU, drU: b.drU, _src: b };
        if (Math.random() < (busy ? 5 : 1.6) * Q * 0.016) { var ex = lw(b, 0.24, 0.55); dust.push({ x: ex.x, y: ex.y, vx: (Math.random() - 0.5) * 0.4, vy: -0.6 - Math.random() * 0.4, t: 0, life: 1.2, s: 0.25, c: 0 }); }
      }
      var k = ghost ? 4 : 0, r = ghost ? gcol[0] : dsh, g = ghost ? gcol[1] : dsh, bl = ghost ? gcol[2] : dsh, al = ghost ? ghost : 1;
      if (!ghost) quad(high, b.x + 0.35, b.y + 0.45, 1.9, 2.3, b.a, AM.sombra, 0, 0, 0, 0.45, 0);
      // seleccionada: un borde del color de la facción que sigue la forma de la máquina (silueta un poco más grande, detrás)
      if (!ghost && sel === (b._src || b)) {
        var OS = 1.13, oc = FC;
        for (var oi = -1; oi <= 1; oi += 2) { var ow = lw(b, oi * TRX, 0); quad(high, ow.x, ow.y, TRW + 0.12, TRL + 0.12, b.a, AM.oruga0, oc[0], oc[1], oc[2], 1, 8); }
        quad(high, b.x, b.y, MBODY * OS, MBODY * OS, b.a, AM.minera, oc[0], oc[1], oc[2], 1, 8);
        var od = lw(b, 0, MDRILL + 0.02); quad(high, od.x, od.y, 0.86 * 1.25, 0.68 * 1.3, b.a, AM.taladro0, oc[0], oc[1], oc[2], 1, 8);
      }
      // orugas: avanzan juntas al andar y en sentido contrario al girar en el lugar
      var src0 = b._src || b; if (!ghost) { if (src0._pa === undefined) src0._pa = src0.a; var dA = Math.atan2(Math.sin(src0.a - src0._pa), Math.cos(src0.a - src0._pa)); src0._pa = src0.a; src0.tw = (src0.tw || 0) + dA * 0.6; }
      for (var i = -1; i <= 1; i += 2) { var ph = (src0.wd || 0) - (src0.tw || 0) * i * 1.6, tf = ((ph * 14 | 0) % 4 + 4) % 4, w = lw(b, i * TRX, 0); quad(high, w.x, w.y, TRW, TRL, b.a, AM['oruga' + tf], r, g, bl, al, k); }
      quad(high, b.x, b.y, MBODY, MBODY, b.a, AM.minera, r, g, bl, al, k);
      var du = ghost || b.drU === undefined ? 1 : b.drU, d = lw(b, 0, MDRILL - 0.2 * (1 - du));
      quad(high, d.x, d.y, 0.86, 0.68 * (0.9 + du * 0.1), b.a, AM['taladro' + (((b.dr || 0) * 9 | 0) % 3 + 3) % 3], r, g, bl, al, k);
      // el taladro gira tan rápido que se ve borroso
      if (!ghost && (b._src || b).digging) quad(high, d.x, d.y, 1.0, 0.8, b.a + time * 9, null, 0.85, 0.85, 0.9, 0.18, 7);
      // la tolva se ve llenar con lo que va cavando
      var src = b._src || b, fill = !ghost && src.ln ? Math.min(1, src.ln / spec(src).cap) : 0;
      if (fill > 0) { var mat = (src.ld.oscura || 0) > (src.ld.piedra || 0) && (src.ld.oscura || 0) > (src.ld.tierra || 0) ? 'montonP' : (src.ld.piedra || 0) > (src.ld.tierra || 0) ? 'montonP' : 'monton', hp = lw(b, 0, 0.02), hs = 0.35 + fill * 0.6, dk = (src.ld.oscura || 0) > (src.ld.piedra || 0) ? 0.55 : 1; quad(high, hp.x, hp.y, hs, hs * 0.9, b.a, AM[mat], dsh * dk, dsh * dk, dsh * dk, 1, 0); }
      // brazo mecánico atrás: gira en todas direcciones (dos tramos y una garra)
      var base = lw(b, 0, -0.6), t = b.armT || lw(b, 0, -1.9);
      if (!b.arm) b.arm = { x: t.x, y: t.y };
      var dx = b.arm.x - base.x, dy = b.arm.y - base.y, L = Math.hypot(dx, dy) || 0.001, maxL = ARM1 + ARM2 - 0.02;
      if (L > maxL) { dx *= maxL / L; dy *= maxL / L; L = maxL; }
      var ca = clamp((ARM1 * ARM1 + L * L - ARM2 * ARM2) / (2 * ARM1 * L), -1, 1), ang = Math.atan2(dy, dx) + Math.acos(ca) * (b.armS || 1);
      var el = { x: base.x + Math.cos(ang) * ARM1, y: base.y + Math.sin(ang) * ARM1 }, tip = { x: base.x + dx, y: base.y + dy };
      // plegado: los dos tramos quedan doblados sobre la parte de atrás (solo se despliega cuando lo usa)
      var u = ghost ? 0 : (b.armU || 0), uu = u * u * (3 - 2 * u);
      if (uu < 0.999) { var eF = lw(b, 0.3, -1.38), tF = lw(b, 0.42, -0.72); el = { x: eF.x + (el.x - eF.x) * uu, y: eF.y + (el.y - eF.y) * uu }; tip = { x: tF.x + (tip.x - tF.x) * uu, y: tF.y + (tip.y - tF.y) * uu }; }
      if (!ghost) { seg(high, base.x + 0.18, base.y + 0.24, el.x + 0.18, el.y + 0.24, 0.22, AM.sombra, 0, 0, 0, 0.25, 0); seg(high, el.x + 0.18, el.y + 0.24, tip.x + 0.18, tip.y + 0.24, 0.18, AM.sombra, 0, 0, 0, 0.25, 0); }
      quad(high, base.x, base.y, 0.5, 0.5, b.a, AM.torreta, r, g, bl, al, k);
      seg(high, base.x, base.y, el.x, el.y, 0.26, AM.brazo, r, g, bl, al, k);
      var ta = Math.atan2(tip.y - el.y, tip.x - el.x);
      quad(high, tip.x + Math.cos(ta) * 0.18 * (0.5 + uu * 0.5), tip.y + Math.sin(ta) * 0.18 * (0.5 + uu * 0.5), 0.55 * (0.75 + uu * 0.25), 0.55 * (0.75 + uu * 0.25), ta, AM[b.armShut || uu < 0.5 ? 'garra1' : 'garra0'], r, g, bl, al, k);
      seg(high, el.x, el.y, tip.x, tip.y, 0.2, AM.brazo, r, g, bl, al, k);
      quad(high, el.x, el.y, 0.3, 0.3, ta, AM.torreta, r, g, bl, al, k);
    }
    function updArm(b, dt) {
      var base = lw(b, 0, -0.6), tgt, use = b.armUse && time < b.armUse.until ? b.armUse : null;
      if (b.armUse && !use) b.armUse = null;
      // el brazo va plegado; se despliega solo para usarlo (sacar una roca, vaciar la tolva) y se vuelve a plegar
      if (b.armGo) tgt = b.armGo; else if (use) tgt = use; else tgt = lw(b, 0.42, -0.72);
      var want = b.armGo || use ? 1 : 0; b.armU = (b.armU || 0) + (want - (b.armU || 0)) * Math.min(1, dt * (want ? 4 : 3));
      // el taladro: adelante y bajo solo cuando va a cavar
      var J = b.job, dw = b.digging || (J && (J.ph === 'cavar' || J.ph === 'girar' || (J.ph === 'ir' && Math.hypot(J.stx - b.x, J.sty - b.y) < 1.2))) ? 1 : 0;
      b.drU = (b.drU === undefined ? dw : b.drU) + (dw - (b.drU === undefined ? dw : b.drU)) * Math.min(1, dt * 3);
      if ((b.armU || 0) < 0.05) { var tf = lw(b, 0.42, -0.72); b.arm = { x: tf.x, y: tf.y }; }
      if (!b.arm) b.arm = { x: tgt.x, y: tgt.y };
      var f = 1 - Math.exp(-dt * 3.2);
      b.arm.x += (tgt.x - b.arm.x) * f; b.arm.y += (tgt.y - b.arm.y) * f;
      // el codo se dobla hacia el lado de afuera
      var side = (tgt.x - base.x) * Math.cos(b.a) + (tgt.y - base.y) * Math.sin(b.a);
      b.armS = side >= 0 ? -1 : 1;
      b.armShut = b.armGo ? Math.hypot(b.arm.x - tgt.x, b.arm.y - tgt.y) < 0.08 : false;
    }
    function updMachine(b, dt, AM) {
      if (b.p < 1) {
        var d = Math.hypot(b.x - pos.x, b.y - pos.y);
        if (d < BUILD_RANGE && st.core) {
          b.p = Math.min(1, b.p + dt * (globalThis.__exBM || 1) / 7);
          // proyector: un haz ancho y dos finos que recorren la máquina
          seg(high, pos.x, pos.y, b.x, b.y, 1.6, null, FC[0], FC[1], FC[2], 0.22, 2);
          for (var s = 0; s < 2; s++) {
            var sw = Math.sin(time * 3 + s * 2.1), ep = lw(b, sw * 0.8, (s ? 0.9 : -0.9) * Math.cos(time * 2 + s));
            seg(high, pos.x, pos.y, ep.x, ep.y, 0.1, null, FC[0], FC[1], FC[2], 0.85, 2);
            quad(high, ep.x, ep.y, 0.6, 0.6, 0, AM.brillo, FC[0], FC[1], FC[2], 0.9, 1);
          }
          if (b.p >= 1) { b.st = 'quieta'; toast('Máquina minera lista. Pásate al modo COMANDO para darle órdenes.'); o.audio && o.audio.blip && o.audio.blip('back'); save(); refreshUI(true); }
          else if (Math.random() < dt * 2) save();
        }
        drawMachine(b, AM, 0.9 * (1 - b.p) + 0.1, [0.35, 0.75, 1]);
        if (b.p > 0) drawMachine(b, AM, b.p, [1, 1, 1]);
        return;
      }
      // moverse
      b.ld = b.ld || {}; b.ln = b.ln || 0; if (b !== drv || !drvDrill) b.digging = false;
      if (b.st === 'mover' || b.st === 'cargar') {
        var gx = b.tx, gy = b.ty;
        if (b.st === 'cargar' && st.core) { var pp = panelPos(); gx = pp.x; gy = pp.y + G0().S / 2 + 1.3; }
        var r = goTo(b, gx, gy, dt, 0.4);
        if (r === 'arrived' || (b.st === 'cargar' && st.core && Math.hypot(b.x - gx, b.y - gy) < 1.6)) { b.st = 'quieta'; b.path = null; save(); refreshUI(true); }
        else if (r === 'batería') { b.st = 'quieta'; toast('La máquina se quedó sin batería.'); refreshUI(true); }
        else if (r !== 'moving') { b.st = 'quieta'; b.path = null; toast('La máquina se detuvo: hay ' + r + ' en el camino.'); refreshUI(true); }
      } else if (b.st === 'minar') mineStep(b, dt);
      // colgando del dron: sigue al gancho (balanceándose un poco)
      if (b.st === 'colgando') { if (carryB !== b) carryB = b; b.x += (hook.x - b.x) * Math.min(1, dt * 6); b.y += (hook.y + 0.4 - b.y) * Math.min(1, dt * 6); b.mvT = time; }
      // le hicieron el camino que esperaba: sigue sola
      if (b.waitCam && b.st === 'quieta' && b.mq && camOK(b.mq).ok) { b.waitCam = false; b.st = 'minar'; b.path = null; toast('La máquina encontró el camino al núcleo y sigue trabajando.'); refreshUI(true); }
      else if (b.waitCam && b.st !== 'quieta') b.waitCam = false;
      // terminó de cargarse: si estaba minando, vuelve sola a la cantera
      if (b.st === 'quieta' && b.resume && b.b >= 0.97) { b.st = b.resume; b.resume = null; b.path = null; refreshUI(true); }
      if (b.armGo && b.st !== 'quieta' && b.st !== 'minar' && b.st !== 'manual') b.armGo = null;
      updArm(b, dt);
      // cargarse con el panel
      if (st.core) { var p2 = panelPos(); b.chg = Math.hypot(b.x - p2.x, b.y - p2.y) < 3.6 && sun > 0.02 && b.b < 1 && unfold >= 1; if (b.chg) b.b = Math.min(1, b.b + dt * sun * spec(b).charge); }
      if (b.st === 'colgando') quad(high, b.x + 1.2, b.y + 1.4, 2.2, 2.4, b.a, AM.sombra, 0, 0, 0, 0.3, 0);
      drawMachine(b, AM, 0, null);
      if (b.chg) { var bp2 = lw(b, 0, -0.2); quad(high, bp2.x, bp2.y, 0.9, 0.9, 0, AM.brillo, 0.5, 0.85, 1, 0.4 + 0.3 * Math.sin(time * 4), 1); }
      if (sel === b) {
        if (b.st === 'mover') { seg(low, b.x, b.y, b.tx, b.ty, 0.08, null, FC[0], FC[1], FC[2], 0.6, 2); quad(low, b.tx, b.ty, 1.2, 1.2, 0, null, FC[0], FC[1], FC[2], 0.9, 5); }
        if (awaitArm) { var ab = lw(b, 0, -0.6); quad(low, ab.x, ab.y, (ARM1 + ARM2) * 2, (ARM1 + ARM2) * 2, 0, null, 1, 0.6, 0.2, 0.7, 5); }
      }
    }

    // ---------- interfaz ----------
    var cardNewT = 0, cardLastT = null;
    function btn(label, fn, cls, dis) {
      var b = document.createElement('button'); b.textContent = label; if (cls) b.className = cls; if (dis) b.disabled = true;
      b.addEventListener('click', function (e) { e.stopPropagation(); if (b.closest && b.closest('#gCard') && Date.now() - cardNewT < 450) return; /* V0.7.28.1: el mismo toque que abrió la tarjeta no aprieta un botón que quedó debajo del dedo (por ejemplo IR) */ fn(); if (b.textContent !== 'DISPARAR') { o.audio && o.audio.blip && o.audio.blip('click'); } refreshUI(true); });
      ['pointerdown', 'pointerup'].forEach(function (t) { b.addEventListener(t, function (e) { e.stopPropagation(); }); });
      return b;
    }
    // consejos: arriba, donde antes iba el nombre del bioma (los mensajes duran 4 s; las instrucciones, mientras valgan)
    function toast(t) { hintMsg = { t: String(t), until: time + 4.2 }; refreshHint(); }
    // lo que se recoge (al dron o al núcleo): letras blancas chicas bajo los avisos, en lista; cada línea se va a los 2 s
    var pickEl = null, pickLines = {};
    function pickup(list, dest) {
      if (typeof document === 'undefined' || !list || !list.length) return;
      if (!pickEl) { pickEl = document.createElement('div'); pickEl.id = 'gPick'; pickEl.style.cssText = 'position:fixed;z-index:40;pointer-events:none;display:flex;flex-direction:column;gap:1px;font:600 12px/1.25 system-ui,sans-serif;color:#fff;text-shadow:0 1px 2px rgba(0,0,0,.9),0 0 4px rgba(0,0,0,.6);'; document.body.appendChild(pickEl); }
      var hint = $('gHint'); if (hint) { var r = hint.getBoundingClientRect(), on = hint.classList.contains('on'), cen = getComputedStyle(hint).textAlign === 'center';
        pickEl.style.top = Math.round(on ? r.bottom + 4 : r.top) + 'px'; pickEl.style.left = Math.round(cen ? r.left + r.width / 2 : r.left + 4) + 'px'; pickEl.style.transform = cen ? 'translateX(-50%)' : 'none'; pickEl.style.alignItems = cen ? 'center' : 'flex-start'; }
      list.forEach(function (it) { var k = it[0], n = it[1]; if (!n) return; var key = k + '|' + dest, L = pickLines[key];
        if (L && L.el.parentNode) { L.n += n; clearTimeout(L.t1); clearTimeout(L.t2); L.el.style.transition = 'none'; L.el.style.opacity = '1'; }
        else { L = pickLines[key] = { n: n, el: document.createElement('div') }; L.el.style.cssText = 'opacity:1;white-space:nowrap;'; pickEl.appendChild(L.el); while (pickEl.childNodes.length > 8) pickEl.removeChild(pickEl.firstChild); }
        L.el.textContent = '+' + L.n + ' ' + (NAMES[k] || k).toLowerCase() + (dest === 'dron' ? ' al dron' : ' al núcleo');
        L.t1 = setTimeout(function () { L.el.style.transition = 'opacity .45s'; L.el.style.opacity = '0'; }, 2000);
        L.t2 = setTimeout(function () { if (L.el.parentNode) L.el.parentNode.removeChild(L.el); if (pickLines[key] === L) delete pickLines[key]; }, 2500); });
    }
    function refreshHint(card) {
      var el = $('gHint'); if (!el) return;
      if (card === undefined) card = cardData();
      var txt = hintMsg && time < hintMsg.until ? hintMsg.t : (card && card.h) || '';
      if (txt === hintKey) return;
      hintKey = txt; el.classList.toggle('on', !!txt);
      if (txt) $('gHintD').textContent = txt;
    }
    function setMode(m) {
      if (IND && IND.turStop && m === 'construir') IND.turStop();
      if (m === mode) return;
      if (PO && PO.endPick) PO.endPick(); if (AI && AI.endPick) AI.endPick(); if (LG && LG.endPick) LG.endPick(); if (sel === 'port' && PO) PO.clearSel(); if (sel === 'air' && AI) AI.clearSel(); if (sel === 'logi' && LG && LG.clearSel) LG.clearSel();
      mode = m; tool = null; bp = null; pendR = null; delRect = null; awaitMove = false; awaitArm = false; awaitQ = false; if (m !== 'comando') sel = (sel === 'core' || sel === 'pad') && m === 'construir' ? sel : null;
      document.querySelectorAll('#gMode button').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-m') === m); });
      document.body.classList.toggle('m-vista', m === 'vista'); document.body.classList.toggle('m-construir', m === 'construir'); document.body.classList.toggle('m-comando', m === 'comando');
      hintMsg = null; refreshUI(true);
    }
    function setTool(t) { if (IND) IND.clearSel(); if (CR) CR.clear(); if (FM) FM.clear(); if (LG) LG.clear(); if (FL) FL.clear(); if (PO) PO.clear(); if (AI) AI.clear(); wPlan = []; doorPend = null; padPend = null; if (t !== 'muro') selW = null; tool = tool === t ? null : t; bp = null; sel = null; qa = qp = null; brA = brP = null; camA = camP = null; selQ = null; growQ = null; if (pump && t !== 'agua') pump = null; if (tool === 'minera') bp = { x: Math.round((pos.x + 3) * 2) / 2, y: Math.round(pos.y * 2) / 2, a: 0 }; refreshUI(true); }
    function iconEl(k) {
      if (!icons) icons = {};
      if (!icons[k] && (iconFail[k] | 0) < 3) { try { icons[k] = root.ExorSprites.icon(k, o.color, 72); } catch (e) { icons[k] = null; iconFail[k] = (iconFail[k] | 0) + 1; CK.err('ícono ' + k, e); } }
      if (!icons[k]) return null;
      var c = document.createElement('canvas'); c.width = c.height = 72; c.className = 'bico';
      try { c.getContext('2d').drawImage(icons[k], 0, 0); } catch (e) {}
      return c;
    }
    function tile(key, label, fn, on, dis, prim) {
      var b = btn('', fn, 'btile' + (on ? ' on' : '') + (prim ? ' prim' : ''), dis);
      var im = iconEl(key); if (im) b.appendChild(im);
      var s = document.createElement('span'); s.textContent = label; b.appendChild(s);
      return b;
    }
    // BORRAR: botón aparte (no va en el menú de construcción)
    if ($('gProbe')) $('gProbe').onclick = function (e) { e.stopPropagation(); probeOn = !probeOn; $('gProbe').classList.toggle('on', probeOn); toast(probeOn ? 'Sonda prendida: toca el suelo cerca del dron para ver qué menas hay debajo (hasta la piedra profunda).' : 'Sonda apagada: tocar árboles, rocas o el agua vuelve a mandar al dron.'); o.audio && o.audio.blip && o.audio.blip('click'); };
    if ($('gDel')) $('gDel').onclick = function (e) { e.stopPropagation(); if (!st.core) { toast('Primero baja tu núcleo.'); return; } setTool('borrar'); o.audio && o.audio.blip && o.audio.blip('click'); };
    // menú de construcción por secciones
    var LOGI_TAB = ['logistica', 'LOGÍSTICA', 'LOGÍSTICA <span>piso, pistas, carga, almacenes y camiones</span>'], LOGI_ON = true; // camiones, almacenes y nave de carga
    var TABS = [['estructuras', 'OBRAS', 'ESTRUCTURAS <span>muros, puertas, puentes y caminos</span>'], ['mineria', 'MINERÍA', 'MINERÍA <span>sacar materiales</span>'], ['transporte', 'CINTAS', 'TRANSPORTE <span>mover materiales</span>'], ['liquidos', 'LÍQUIDOS', 'LÍQUIDOS <span>bombas de agua y tubos</span>'], 
      ['produccion', 'FÁBRICAS', 'PRODUCCIÓN <span>hornos y refinería</span>'], ['energia', 'ENERGÍA', 'ENERGÍA <span>central y nodos</span>'], ['nucleo', 'NÚCLEO', 'NÚCLEO <span>tu base y los cohetes</span>'], ['aereo', 'AÉREO', 'AÉREO <span>aeropuerto y helicópteros</span>'], ['defensa', 'DEFENSA', 'DEFENSA <span>torretas</span>']]; if (LOGI_ON) TABS.splice(3, 0, LOGI_TAB);
    var TAB_OF = { nucleoC: 'nucleo', nucleoS: 'nucleo', tuboE: 'liquidos', tubo: 'liquidos', bombaAg: 'liquidos', bombaPe: 'liquidos', refPe: 'liquidos', refCa: 'liquidos', refGr: 'liquidos', estGas: 'liquidos', piso: 'logistica', transito: 'logistica', carga: 'logistica', estac: 'logistica', ctEnv: 'logistica', ctRec: 'logistica', muelle: 'logistica', borde: 'logistica', pilarT: 'logistica', pisoT: 'logistica', nucleoP: 'nucleo', pluma: 'logistica', astillero: 'logistica', puerto: 'logistica', almacen: 'logistica', camion: 'logistica', camino: 'estructuras', muro: 'estructuras', puerta: 'estructuras', puente: 'estructuras', talar: 'mineria', sonda: 'mineria', agua: 'mineria', cantera: 'mineria', rampa: 'mineria', minera: 'mineria', gruaB: 'mineria', gruaA: 'mineria', gruaM: 'mineria', granjaA: 'mineria', granjaB: 'mineria', 'i:abono': 'produccion', 'i:faro': 'nucleo', 'i:taladro': 'mineria', 'i:bomba': 'mineria',
      'i:cinta': 'transporte', 'i:router': 'transporte', 'i:cruce': 'transporte', 'i:puenteC': 'transporte', 'i:clasif': 'transporte', 'i:clasifI': 'transporte', 'i:descarga': 'transporte', 'i:ascensor': 'transporte',
      'i:horno': 'produccion', 'i:refineria': 'produccion', 'i:hornoSi': 'produccion', 'i:ensambla': 'produccion', 'i:empacadora': 'produccion', 'i:refTi': 'produccion', 'i:refW': 'produccion', 'i:refC': 'produccion', 'i:refAl': 'produccion', 'i:ensMun': 'produccion', 'i:torreta': 'defensa', 'i:fabArm': 'logistica', 'i:alijo': 'transporte', 'i:alijoD': 'transporte', 'i:estDron': 'nucleo', 'i:mezcladora': 'produccion', 'i:hidro': 'energia', 'i:nodo': 'energia', 'i:eolica': 'energia', 'i:bateria': 'energia', 'i:arenero': 'mineria', lanzadera: 'nucleo', torreA: 'aereo', hangar: 'aereo', helipad: 'aereo', heliEst: 'aereo', heliPk: 'aereo', heliDp: 'aereo' };
    var SHORT = { fabArm: 'FÁBRICA DE ARMAMENTO', ensMun: 'MUNICIÓN', torreta: 'TORRETA A-99', refC: 'REFINERÍA DE CARBÓN', refAl: 'REFINERÍA DE ALUMINIO', alijo: 'ALIJO', alijoD: 'ALIJO CON DRON', estDron: 'ESTACIÓN DE DRONES', arenero: 'RECOLECTOR DE ARENA', eolica: 'GENERADOR EÓLICO', cinta: 'CINTA', router: 'DISTRIB.', cruce: 'CRUCE', puenteC: 'CINTA ELEVADA', clasif: 'CLASIF.', clasifI: 'CLASIF. INV.', descarga: 'DESCARGA', ascensor: 'ASCENSOR', taladro: 'TALADRO', horno: 'HORNO', refineria: 'REFINERÍA', ensambla: 'ENSAMBLADORA', hornoSi: 'SILICIO', abono: 'ABONADOR', bomba: 'BOMBA', nodo: 'NODO', hidro: 'CENTRAL', faro: 'FARO DE ZONA' };
    function tabOf(t) { return t ? TAB_OF[t] || null : null; }
    function tabRes(t) { return { defensa: ['metal', 'hierro', 'mortero', 'circuito', 'procesador', 'piezas'], liquidos: ['vidrio', 'hierro', 'cobre', 'mortero', 'arena', 'caucho'], estructuras: ['mortero', 'piezas'], mineria: ['madera', 'piedra', 'hierro', 'piezas', 'mortero', 'tierra', 'carbon', 'carbonN', 'arena', 'cobre'], transporte: ['hierro', 'piezas', 'piedra', 'mortero', 'madera', 'cobre'], produccion: ['hierro', 'metal', 'piezas', 'carbon', 'carbonN', 'madera', 'bauxita', 'aluminio', 'azufre', 'polvora', 'a99', 'a99L', 'a99P', 'wolframio', 'wolfR', 'arena', 'vidrio', 'silicio', 'piedra', 'mortero', 'cobre', 'caucho', 'estano', 'oro', 'cable', 'circuito', 'procesador'], energia: ['hierro', 'mortero', 'piedra', 'cobre', 'titanio'], aereo: ['metal', 'titanio', 'mortero', 'vidrio', 'caucho', 'circuito', 'procesador'], nucleo: ['silicio', 'metal', 'piedra', 'mortero', 'piezas', 'hojas', 'tierra', 'paja', 'agua'] }[t] || RES; }
    try { globalThis.__exHideLinks = localStorage.getItem('exoryss_lineas') === '0'; } catch (e) {}
    function tabItems(t) {
      var o = [], nc = !st.core;
      function T2(k, lab, dis) { o.push([k, lab, function () { setTool(k); }, tool === k, nc || !!dis]); }
      function I2(k) { if (IND) o.push([k, SHORT[k] || IND.T[k].n.toUpperCase(), function () { setTool('i:' + k); }, tool === 'i:' + k, nc]); }
      if (t === 'estructuras') { T2('muro', 'MURO'); T2('puerta', 'PUERTA'); T2('puente', 'PUENTE'); T2('camino', 'CAMINO'); }
      else if (t === 'mineria') { T2('sonda', 'SONDA'); T2('gruaB', 'GRÚA BÁSICA'); T2('gruaM', (st.lv || 1) >= 2 ? 'GRÚA MEDIA' : 'GRÚA MEDIA · NIVEL 2', (st.lv || 1) < 2); T2('gruaA', (st.lv || 1) >= 3 ? 'GRÚA ALTA DE TITANIO' : 'GRÚA ALTA · NIVEL 3', (st.lv || 1) < 3); T2('granjaA', 'GRANJA DE ÁRBOLES'); T2('granjaB', 'GRANJA DE ARBUSTOS'); I2('arenero'); }
      else if (t === 'liquidos') { T2('bombaAg', 'BOMBA DE AGUA'); T2('tubo', 'TUBO DE VIDRIO'); T2('tuboE', 'TUBO ELEVADO'); T2('bombaPe', 'BOMBA DE PETRÓLEO'); T2('refPe', 'REFINERÍA'); T2('refCa', 'REFINERÍA DE CAUCHO'); T2('refGr', 'REFINERÍA DE GRASA'); T2('estGas', 'GASOLINERA'); }
      else if (t === 'logistica') { T2('piso', 'PISO'); T2('transito', 'PISTA'); T2('carga', 'CARGA'); T2('estac', 'ESTACIONAR'); T2('puerto', 'CARGADOR'); T2('almacen', 'ALMACÉN'); T2('camion', 'CAMIÓN'); T2('ctEnv', 'CONTAINERS ENVÍO'); T2('ctRec', 'CONTAINERS RECEPCIÓN'); T2('muelle', 'MUELLE'); T2('borde', 'BORDE'); T2('gasMuelle', 'GASOLINERA DE MUELLE'); T2('pilarT', 'PILAR DE TITANIO'); T2('pisoT', 'PISO DE TITANIO'); T2('pluma', 'GRÚA PLUMA'); T2('astillero', 'ASTILLERO'); I2('fabArm'); }
      else if (t === 'transporte') ['cinta', 'router', 'cruce', 'puenteC', 'clasif', 'clasifI', 'descarga', 'alijo', 'alijoD'].forEach(I2); // el ascensor salió del juego (V0.7.17)
      else if (t === 'produccion') ['horno', 'refineria', 'refC', 'refAl', 'ensMun', 'hornoSi', 'abono', 'ensambla', 'empacadora', 'mezcladora', 'refTi', 'refW'].forEach(I2);
      else if (t === 'defensa') ['fabArm'].forEach(I2); /* las torretas salen de la fábrica de armamento y las lleva el dron */
      else if (t === 'energia') { ['hidro', 'eolica', 'nodo', 'bateria'].forEach(I2); o.push(['lineas', globalThis.__exHideLinks ? 'MOSTRAR LÍNEAS' : 'OCULTAR LÍNEAS', function () { globalThis.__exHideLinks = !globalThis.__exHideLinks; try { localStorage.setItem('exoryss_lineas', globalThis.__exHideLinks ? '0' : '1'); } catch (e) {} toast(globalThis.__exHideLinks ? 'Líneas de energía ocultas.' : 'Líneas de energía a la vista.'); refreshUI(true); }, !!globalThis.__exHideLinks, false]); }
      else if (t === 'aereo') { T2('torreA', 'TORRE DE CONTROL'); T2('hangar', 'HANGAR'); T2('helipad', 'HELIPUERTO'); T2('heliEst', 'ESTACIONAMIENTO'); T2('heliPk', 'PUNTO DE CARGA'); T2('heliDp', 'PUNTO DE DESCARGA'); }
      else {
        if (!st.core) o.push(['nucleo', 'SOLTAR', dropCore, false, !!drop, true]);
        else T2('nucleoC', 'NÚCLEO'); // V0.7.28: este botón arma núcleos centrales; enganchar va en el modo VISTA (botón ENGANCHAR)
        I2('faro'); T2('nucleoS', 'NÚCLEO EXTRA'); T2('nucleoP', 'NÚCLEO PORTÁTIL'); I2('estDron');
        o.push(['lanzadera', st.pad ? 'COHETES' : 'PLATAFORMA DE LANZAMIENTO', function () { if (st.pad) { setTool(null); sel = 'pad'; refreshUI(true); } else setTool('lanzadera'); }, tool === 'lanzadera' || sel === 'pad', nc]);
      }
      return o;
    }
    function refreshUI(force) {
      if ($('gVaciar')) { var hv = st && holdN() >= 1; $('gVaciar').style.display = hv ? '' : 'none'; }
      if ($('gHook')) { var hl = mode === 'vista' && !drv ? hookLabel() : ''; $('gHook').style.display = hl ? '' : 'none'; if (hl && $('gHook').textContent !== hl) $('gHook').textContent = hl; }
      if ($('gDel')) $('gDel').classList.toggle('on', tool === 'borrar');
      if (!$('gBuild')) return;
      // menú de construcción (abajo a la derecha)
      var tk = [mode, tool, cat, loaded, !!drv, st && !!st.core, drop ? 1 : 0, st && canLift(), st && hasCost(COST.minera), st && RES.map(function (k) { return Math.floor(have(k)); }).join(',') + ',' + holdN()].join('|');
      if (force || tk !== toolsKey) {
        toolsKey = tk; var bar = $('gBuild'); bar.innerHTML = '';
        if (mode === 'construir' && loaded && !drv) {
          // pestañas por sección (solo lo de la sección elegida, así el panel cabe en el teléfono)
          var curTab = tabOf(tool) || (sel === 'core' || sel === 'pad' ? 'nucleo' : null) || cat; if (!st.core) curTab = 'nucleo'; cat = curTab;
          var tabs = document.createElement('div'); tabs.className = 'gbtabs';
          TABS.forEach(function (t) { var b2 = btn(t[1], function () { cat = t[0]; if (sel === 'core' || sel === 'pad' || sel === 'ind') sel = null; if (tool && tabOf(tool) !== t[0]) setTool(tool); else refreshUI(true); }, 'gbtab' + (curTab === t[0] ? ' on' : ''), !st.core && t[0] !== 'nucleo'); tabs.appendChild(b2); });
          bar.appendChild(tabs);
          var inv = document.createElement('div'); inv.className = 'gbinv';
          var useK = tabRes(curTab);
          inv.innerHTML = (CC && CC.length > 1 && st.core ? '<span><b>' + String(st.core.nm || (act ? 'Núcleo central ' + (act + 1) : 'Núcleo central')).replace(/[<>&]/g, '') + '</b></span>' : '') + RES.filter(function (k) { return useK.indexOf(k) >= 0 && (have(k) >= 1 || k === 'hierro' || k === 'mortero'); }).map(function (k) { return '<span><i class="ic-' + k + '"></i>' + NAMES[k] + ' <b>' + Math.floor(have(k)) + '</b></span>'; }).join('') + '<span>Dron <b>' + holdN() + '/' + HOLD + '</b></span>';
          bar.appendChild(inv);
          var head = document.createElement('div'); head.className = 'gbsel';
          var HD = { nucleoC: 'NÚCLEO CENTRAL <span>' + (ccNextCost() ? costTxt(C_CC) : 'el primero es de regalo, cortesía del CC') + ' · ' + (CC ? CC.length : 1) + ' de ' + CC_MAX + '</span>', nucleoS: 'NÚCLEO EXTRA <span>' + (satNextCost() ? costTxt(SAT_COST) : 'gratis, cortesía del CC') + ' · ' + (st.sc || []).length + ' de ' + SAT_MAX + '</span>', torreA: 'TORRE DE CONTROL <span>40 metal + 20 titanio refinado + 40 cemento + 10 vidrio + 4 componentes eléctricos</span>', hangar: 'HANGAR <span>150 metal + 80 titanio refinado + 100 cemento · 12 x 9</span>', helipad: 'HELIPUERTO <span>30 cemento + 6 metal · 3 x 3</span>', heliEst: 'ESTACIONAMIENTO <span>40 cemento + 20 metal + 10 hierro · 4 x 4 · surtidor</span>', heliPk: 'PUNTO DE CARGA <span>2 cemento + 1 metal por casilla · a gusto</span>', heliDp: 'PUNTO DE DESCARGA <span>2 cemento + 1 metal por casilla · a gusto</span>', tuboE: 'TUBO ELEVADO <span>4 vidrio + 4 hierro · pasa sobre 4 casillas</span>', tubo: 'TUBO DE VIDRIO <span>1 vidrio + 1 hierro por casilla</span>', bombaAg: 'BOMBA DE AGUA <span>8 cobre + 10 cemento + 6 hierro</span>', bombaPe: 'BOMBA DE PETRÓLEO <span>12 hierro + 6 cobre + 10 cemento · encima de una poza</span>', refPe: 'REFINERÍA <span>25 hierro + 15 cobre + 20 cemento · caucho y gasolina</span>', refCa: 'REFINERÍA DE CAUCHO <span>20 hierro + 10 cobre + 30 cemento + 10 metal · solo caucho</span>', refGr: 'REFINERÍA DE GRASA <span>30 hierro + 20 metal + 25 cemento + 4 componentes eléctricos · petróleo + litio → grasa roja para la grúa de titanio</span>', estGas: 'GASOLINERA <span>2 de fondo, de 2 a 8 de largo · más larga, más surtidores</span>', camino: 'CAMINO <span>marca dos esquinas · ' + costTxt(COST_CAM) + ' por casilla</span>', puerta: 'PUERTA <span>' + costTxt(doorCost(doorN)) + '</span>', talar: 'TALAR Y PICAR <span>árboles, arbustos y rocas</span>', sonda: 'SONDA', agua: 'AGUA <span>el dron la saca de un río</span>', cantera: 'CANTERA <span>marca dos esquinas</span>', gruaB: 'GRÚA BÁSICA <span>madera y piedra · marca dos esquinas</span>', gruaM: 'GRÚA MEDIA <span>metal y energía · marca dos esquinas</span>', gruaA: 'GRÚA ALTA DE TITANIO <span>4 casillas a la vez · hasta la capa 12</span>', rampa: 'RAMPA <span>' + costTxt(COST2.rampa) + '</span>', muro: 'MURO <span>' + costTxt(COST2.muro) + ' c/u</span>', puente: 'PUENTE <span>' + BR_MAT[brM].n.toLowerCase() + ' · ancho ' + brW + '</span>', minera: 'MÁQUINA MINERA <span>' + costTxt(COST.minera) + '</span>', lanzadera: 'LANZADERA <span>' + costTxt(COST2.lanzadera) + '</span>', borrar: 'BORRAR <span>te devuelve todo</span>' };
          if (tool && tool.slice(0, 2) === 'i:' && IND) { var tdd = IND.T[tool.slice(2)]; HD[tool] = tdd.n.toUpperCase() + ' <span>' + (tdd.cost ? costTxt(tdd.cost) : costTxt(tdd.costTile) + ' por casilla') + '</span>'; }
          head.innerHTML = HD[tool || ''] || (!st.core ? 'NÚCLEO <span>colgando del gancho</span>' : (TABS.filter(function (t) { return t[0] === curTab; })[0] || TABS[1])[2]);
          bar.appendChild(head);
          var grid = document.createElement('div'); grid.className = 'gbgrid';
          tabItems(curTab).forEach(function (it) { grid.appendChild(tile(it[0], it[1], it[2], it[3], it[4], it[5])); });
          bar.appendChild(grid);
        }
      }
      // tarjeta (solo estado y botones) y consejo arriba
      var card = cardData(), show = card && ((card.b && card.b.length) || (card.l && card.l.length));
      var ck = show ? JSON.stringify([card.t, card.l, (card.b || []).map(function (x) { return x[0] + (x[2] ? 1 : 0); })]) : '';
      if (force || ck !== cardKey) {
        if (show && card.t !== cardLastT) cardNewT = Date.now(); cardLastT = show ? card.t : null;
        cardKey = ck; var el = $('gCard');
        el.classList.toggle('on', !!show); el.innerHTML = '';
        if (show) {
          if (card.t) { var h = document.createElement('div'); h.className = 'gct'; h.textContent = card.t; el.appendChild(h);
            // flechita para esconder el texto de la tarjeta (los botones siguen a mano); se recuerda
            if (card.l && card.l.length) { var mn = document.createElement('button'); mn.className = 'gmin'; mn.textContent = cardMin ? '▸' : '▾'; mn.title = cardMin ? 'Mostrar la información' : 'Esconder la información'; mn.addEventListener('click', function (e) { e.stopPropagation(); cardMin = !cardMin; try { localStorage.setItem('exoryss_cardmin', cardMin ? '1' : ''); } catch (er) {} refreshUI(true); }); h.appendChild(mn); } }
          if (!cardMin) (card.l || []).forEach(function (l) { var p = document.createElement('div');
            if (l && typeof l === 'object') { // título de sección {h} o ficha {t, s, d, w, g} (nombre, modelo chico, detalle, aviso, barra de gasolina)
              if (l.h) { p.className = 'gch'; p.textContent = l.h; }
              else if (l.inv) { // materiales en grilla, como el buscador del filtro (V0.7.26.3): color, nombre, cantidad y cuánto del máximo
                p.className = 'gcinv'; if (!l.inv.length) { var em = document.createElement('div'); em.className = 'gcinv0'; em.textContent = 'Sin materiales.'; p.appendChild(em); }
                l.inv.forEach(function (it) { var c2 = document.createElement('div'), ic = document.createElement('i'), nm = document.createElement('span'), am = document.createElement('b'), br = document.createElement('u');
                  c2.className = 'gcit'; ic.className = 'ic-' + it[0]; nm.textContent = NAMES[it[0]] || it[0]; am.textContent = it[1] >= 10000 ? (it[1] / 1000).toFixed(it[1] >= 100000 ? 0 : 1) + 'k' : String(it[1]);
                  var cp2 = it[2] || 0; if (cp2) { var fb = document.createElement('i'); fb.style.width = Math.round(Math.min(1, it[1] / cp2) * 100) + '%'; if (it[1] >= cp2) fb.className = 'full'; br.appendChild(fb); }
                  c2.appendChild(ic); c2.appendChild(nm); c2.appendChild(am); if (cp2) c2.appendChild(br); p.appendChild(c2); }); }
              else { p.className = 'gci'; var add = function (tag, cls, tx) { if (!tx) return; var e2 = document.createElement(tag); if (cls) e2.className = cls; e2.textContent = tx; p.appendChild(e2); }; add('b', '', l.t); add('small', '', l.s);
                if (l.g !== undefined) { var bar = document.createElement('div'); bar.className = 'gcbar'; var fi = document.createElement('i'); fi.style.width = Math.round(Math.max(0, Math.min(1, l.g)) * 100) + '%'; if (l.lw && l.g < 0.25) fi.style.background = '#ff6b5a'; bar.appendChild(fi); p.appendChild(bar); }
                add('div', 'gcd', l.d); add('div', 'gcd', l.d2); add('div', 'gcw', l.w); }
            } else { p.className = 'gcl'; p.textContent = l; } el.appendChild(p); });
          if (card.b && card.b.length) { var a = document.createElement('div'); a.className = 'gca'; card.b.forEach(function (x) { var lb = x[0], cl = x[3] || ''; if (lb === 'CONFIRMAR') { lb = '✓'; cl = 'ok'; } else if (lb === 'CANCELAR') { lb = '✕'; cl = 'no'; } var be = btn(lb, x[1], cl, x[2]); if (cl === 'ok' || cl === 'no') be.title = x[0]; var pm = /^(.+?) · (\d.*)$/.exec(lb) || /^(.+?) \((\d[^)]*)\)$/.exec(lb); if (pm) { be.textContent = pm[1]; var sp0 = document.createElement('span'); sp0.className = 'gpr'; sp0.textContent = pm[2].toLowerCase(); be.appendChild(sp0); } /* V0.7.29.6: el precio va en una línea chica bajo el nombre, no se desborda */ a.appendChild(be); }); el.appendChild(a); }
        }
      }
      refreshHint(card);
    }
    var cardMin = false; try { cardMin = localStorage.getItem('exoryss_cardmin') === '1'; } catch (e) {}
    function probeShown() { return probeCard && time < probeCard.until; }
    function cardData() {
      if (!st) return null;
      if (!loaded) return { h: 'Cargando tu base…' };
      var rid = Object.keys(reqIn)[0];
      if (rid) { var rq = reqIn[rid]; return { t: 'SOLICITUD', l: [rq.n + (rq.f ? ' (' + rq.f + ')' : '') + ' quiere poner su núcleo en tu zona y juntar sus bases.', 'Cada uno guarda sus propios materiales.'], b: [['ACEPTAR', function () { answerReq(rid, true); }, false, 'prim'], ['RECHAZAR', function () { answerReq(rid, false); }]], h: 'Si no respondes en 30 segundos, cuenta como rechazo.' }; }
      if (IND && IND.turOn && IND.turOn()) { var tf = IND.turInfo();
        return { t: 'TORRETA A-99 · A MANO', l: ['Mueve el control (o toca el suelo) para girarla: gira lento.', 'Munición: ' + tf.shots + ' disparos' + (tf.shots ? (tf.light ? ' (caja ligera).' : '.') : ': llévale cajas de Munición A-99.'), 'Calor del cañón: ' + Math.round(tf.heat * 100) + '%' + (tf.oh ? ' · RECALENTADO: espera a que se enfríe.' : tf.heat > 0 ? '.' : ' (más de 3 disparos seguidos lo calientan).')],
          b: [['DISPARAR', function () { var w = IND.turFire(); if (w) toast(w); }, !tf.shots, 'prim'], ['SALIR', function () { turHold = false; IND.turStop(); }]], h: 'Mantén apretado DISPARAR (o la barra espaciadora) para que dispare solo apenas pueda.' }; }
      if (drv) {
        var fd = frontDig(drv);
        return { t: 'MANEJANDO LA MÁQUINA', l: ['Batería ' + Math.round(drv.b * 100) + '% · carga ' + (drv.ln || 0) + '/' + spec(drv).cap + (depthAt(Math.floor(drv.x), Math.floor(drv.y)) ? ' · en la cantera (capa ' + depthAt(Math.floor(drv.x), Math.floor(drv.y)) + ')' : '')],
          b: [[drvDrill ? 'PARAR TALADRO' : 'TALADRO', function () { drvDrill = !drvDrill; if (!drvDrill) drv.armGo = null; }, false, drvDrill ? '' : 'prim'], ['BRAZO', function () { awaitArm = true; }], ['VOLVER AL DRON', stopDrive]],
          h: awaitArm ? 'Toca dónde debe llegar el brazo.' : drvDrill ? (fd ? (fd.why || 'Cavando… (capa ' + (fd.q.dd[fd.j * fd.q.w + fd.i] + 1) + ')') : 'Pon el taladro frente a una cantera para cavar.') : '' };
      }
      var pc = probeShown() ? { t: probeCard.t, l: probeCard.l, b: [['CERRAR', function () { probeCard = null; }]] } : null;
      if (pendR && pendR.k === 'borrar' && tool !== 'borrar') pendR = null;
      if (pendR) { var mn = pendR.k === 'mina'; return { t: (mn ? 'MINAR Y TALAR · ' : 'BORRAR · ') + pendR.n, l: [pendR.n ? (mn ? 'El dron va solo a sacar los ' + pendR.n + ' árboles, arbustos, rocas y casillas de arena que hay adentro, y vuelve al núcleo a descargar cuando se llena.' : 'Se marcan las ' + pendR.n + ' cosas tuyas que hay adentro. El dron las desarma y te devuelve lo que costaron.') : (mn ? 'No hay árboles, arbustos ni rocas adentro.' : 'No hay nada tuyo para borrar adentro.')], b: [['CONFIRMAR', confirmRect, !pendR.n, 'prim'], ['CANCELAR', function () { pendR = null; }]] }; }
      if (mode === 'vista') return pc;
      if (mode === 'construir') {
        if (pc && tool === 'sonda') return pc;
        if (!st.core) return { h: 'El dron lleva tu núcleo colgando. Vuela hasta donde quieras tu base y toca SOLTAR.' };
        if (FM && (tool === 'granjaA' || tool === 'granjaB' || (!tool && sel === 'farm' && FM.selected()))) { var fmc = FM.card(tool); if (fmc) return fmc; }
        if (LG && (LOGI[tool] || (!tool && sel === 'logi' && LG.selected()))) { var lgc = LG.card(tool); if (lgc) return lgc; }
        if (FL && (FLT[tool] || (!tool && sel === 'fluid' && FL.selected()))) { var flc = FL.card(tool); if (flc) return flc; }
        if (PO && (POT[tool] || (!tool && ((sel === 'port' && PO.selected()) || (PO.carrying && PO.carrying()))))) { var poc = PO.card(tool); if (poc) return poc; }
        if (AI && (AIT[tool] || (!tool && sel === 'air' && AI.selected()))) { var aic = AI.card(tool); if (aic) return aic; }
        if (CR && (tool === 'gruaB' || tool === 'gruaM' || tool === 'gruaA' || (!tool && sel === 'crane' && CR.selected()))) { var crc = CR.card(tool); if (crc) return crc; }
        if (tool === 'talar') return { t: 'TALAR Y PICAR', b: [['MARCAR CERCANOS', markNear]], h: 'Toca árboles, arbustos o rocas para marcarlos. El dron corta los árboles, los arbustos (dan hojas para la paja) y pica las rocas (dan piedra; las de hierro, hierro) a menos de ' + CUT_RANGE + ' casillas.' };
        if (tool === 'sonda') return { h: 'Toca el suelo para ver qué hay abajo. Las piedras con óxido avisan que hay hierro.' };
        if (tool === 'agua') return { h: pump ? 'Sacando agua… (' + (st.hold.agua || 0) + ' en el dron)' : 'Toca un río, lago o el mar cerca del dron. Luego vuelve a tu zona para dejarla en el núcleo.' };
        if (tool === 'cantera') {
          if (growQ) {
            if (qp) return { t: 'AGRANDAR A ' + qp.w + ' x ' + qp.h, b: [['CONFIRMAR', growQuarry, !!qp.why, 'prim'], ['CANCELAR', function () { growQ = null; qp = null; }]], h: qp.why || 'Lugar válido: lo ya cavado queda igual y la bajada recta se alarga o se acomoda al nuevo tamaño.' };
            return { t: 'AGRANDAR ' + growQ.w + ' x ' + growQ.h, b: [['CANCELAR', function () { growQ = null; selQ = null; }]], h: 'Toca afuera de la cantera, hasta dónde quieres agrandarla (hasta ' + QMAX + ' x ' + QMAX + ').' };
          }
          if (selQ) return quarryCard(selQ, true);
          if (qp) return { t: 'CANTERA ' + qp.w + ' x ' + qp.h, b: [['CONFIRMAR', confirmQuarry, !!qp.why, 'prim'], ['CANCELAR', function () { qa = qp = null; }]], h: qp.why || ('Lugar válido. La máquina saca las rocas, hace una bajada recta de 2 de ancho pegada a una pared y cava todo lo demás hasta la capa ' + quarryMaxLayer({ w: qp.w, h: qp.h, lc: null }) + '.') };
          return { h: qa ? 'Ahora toca la esquina opuesta.' : 'Toca una esquina de la cantera (o una cantera tuya para verla).' };
        }
        if (IND && (sel === 'ind' || (tool && tool.slice(0, 2) === 'i:'))) {
          var ic = IND.card(); if (ic) return ic;
          if (tool && tool.slice(0, 2) === 'i:') { var it = tool.slice(2), td = IND.T[it];
            return { t: td.n.toUpperCase(), l: (IND.recLines ? IND.recLines(td) : []).concat([td.d, it === 'hidro' ? 'Cada casilla: ' + costTxt(td.costTile) : 'Cuesta ' + costTxt(td.cost)]), b: td.dir || td.rot ? [['GIRAR', function () { IND.setRot(IND.rot() + 1); }]] : [],
              h: it === 'hidro' ? 'Toca una orilla del río.' : td.dir ? 'Toca donde ponerlo; mira hacia ' + ['la derecha', 'abajo', 'la izquierda', 'arriba'][IND.rot()] + (it === 'cinta' ? '. Mantén apretado y arrastra para pintar una línea de cintas.' : '. Toca al lado del último para seguir la línea.') : 'Toca donde ponerlo.' }; }
        }
        if (tool === 'rampa') return { h: 'Toca una casilla cavada al pie de un talud: queda una rampa de cemento (las máquinas suben y bajan más rápido). La máquina igual hace sus bajadas sola.' };
        if (selW && (tool === 'muro' || !tool)) {
          var wc = upCost(selW), wu = wallUnits(selW), wd2 = wDrag && wDrag.c;
          return { t: 'MURO ' + WLV[selW.lv] + (isRun(selW) ? ' · TRAMO DE ' + wu : ''), l: [selW.p < 1 ? 'Armándose: ' + Math.round(selW.p * 100) + '%.' : selW.lv < 4 ? 'Reforzar: ' + costTxt(wc) + (selW.lv === 1 ? ' (placas de cobre).' : selW.lv === 2 ? ' (placas de hierro).' : ' (placas de metal).') : 'Ya está al máximo.'],
            b: [['REFORZAR', function () { upgradeWall(selW); }, !wc || selW.p < 1 || !payable(wc), 'prim'], ['QUITAR', function () { removeWall(selW); refreshUI(true); }], ['CERRAR', function () { selW = null; }]],
            h: wd2 ? (wd2.why || 'Suelta para construir: ' + costTxt(COST2.muro, wd2.n) + '.') : 'Arrastra el punto brillante de un extremo para alargarlo hacia cualquier lado, también en diagonal.' };
        }
        if (tool === 'muro' && wPlan.length) { var wc2 = {}; for (var kw in COST2.muro) wc2[kw] = COST2.muro[kw] * wPlan.length; return { t: 'PLANO · ' + wPlan.length + (wPlan.length === 1 ? ' MURO' : ' MUROS'), l: ['Cuesta ' + costTxt(wc2) + (payable(wc2) ? '.' : ' (te falta).'), 'Toca más casillas para sumar muros, o uno del plano para quitarlo. El dron empieza al tocar ✓.'], b: [['CONFIRMAR', confirmWalls, !payable(wc2), 'prim'], ['CANCELAR', function () { wPlan = []; }]] }; }
        if (tool === 'muro') return { h: 'Toca casillas para poner muros (' + costTxt(COST2.muro) + ' c/u). 4 muros juntos en cuadrado (2x2) se vuelven una torre de vigilancia. Toca un muro para quitarlo.' };
        if (tool === 'puerta' && doorPend) return { t: 'PUERTA ' + doorPend.w + ' x ' + doorPend.h, l: ['Cuesta ' + costTxt(doorPend.c) + '. Se abre sola cuando pasa una máquina tuya.'], b: [['CONFIRMAR', confirmDoor, !payable(doorPend.c), 'prim'], ['CANCELAR', function () { doorPend = null; }]], h: 'El dron empieza al tocar ✓.' };
        if (tool === 'puerta') return { t: 'PUERTA ' + (doorV ? '2 x ' + doorN : doorN + ' x 2'), l: ['Cuesta ' + costTxt(doorCost(doorN)) + '. Se abre sola cuando pasa una máquina tuya.'], b: [['A ' + (doorN >= 4 ? 2 : doorN + 1) + ' x 2', function () { doorN = doorN >= 4 ? 2 : doorN + 1; }], ['GIRAR', function () { doorV = !doorV; }]], h: 'Toca la esquina de arriba a la izquierda de la puerta.' };
        if (tool === 'camino') {
          if (camA && camP) { var ck = checkCam(camA, camP); return { t: 'CAMINO · ' + ck.n + ' casillas', l: [ck.why ? ck.why : 'Cuesta ' + costTxt(COST_CAM, ck.n) + '.'], b: [['CONFIRMAR', confirmCam, !!ck.why, 'prim'], ['CANCELAR', function () { camA = camP = null; }]] }; }
          if (camA) return { t: 'CAMINO', l: ['Cada casilla: ' + costTxt(COST_CAM) + '. Al menos 2 de ancho.'], b: [['CANCELAR', function () { camA = camP = null; }]], h: 'Toca en la pantalla la otra esquina del camino.' };
          var qs = st.q.filter(function (q) { return !camOK(q).ok; }).length;
          return { t: 'CAMINO DE 2 DE ANCHO', l: ['Cada casilla: ' + costTxt(COST_CAM) + '. La máquina lleva lo cavado al núcleo solo por un camino que vaya desde el borde de la cantera hasta el núcleo.', qs ? qs + (qs === 1 ? ' cantera todavía no tiene' : ' canteras todavía no tienen') + ' camino al núcleo.' : 'Todas tus canteras tienen camino al núcleo.'], h: 'Toca en la pantalla una esquina del camino y después la otra, como la cantera.' };
        }
        if (tool === 'puente') {
          var brNx = BR_ORD[(BR_ORD.indexOf(brM) + 1) % BR_ORD.length], brOpt = [['ANCHO ' + (brW === 2 ? 3 : 2), function () { brW = brW === 2 ? 3 : 2; }], ['VIGAS DE ' + BR_MAT[brNx].n, function () { brM = brNx; }]];
          if (brA && brP) { var cb = checkBridge(brA, brP); return { t: 'PUENTE · VIGAS DE ' + BR_MAT[brM].n + ' · ' + (cb.n || 0) + ' x ' + brW, l: [cb.why ? cb.why : 'Cuesta ' + costTxt(brCost(cb.n, brW, brM)) + '.'], b: [['CONFIRMAR', confirmBridge, !!cb.why, 'prim']].concat(brOpt, [['CANCELAR', function () { brA = brP = null; }]]), h: cb.why || 'Al terminarlo, tu zona de construcción cruza al otro lado.' }; }
          if (brA) return { t: 'PUENTE · VIGAS DE ' + BR_MAT[brM].n, l: ['Ancho ' + brW + ', hasta ' + BR_MAT[brM].max + ' casillas de largo.', 'Cada casilla: ' + costTxt(brCost(1, 1, brM)) + '.'], b: [['HASTA EL DRON', function () { brP = [Math.floor(pos.x), Math.floor(pos.y)]; }, false, 'prim']].concat(brOpt, [['CANCELAR', function () { brA = brP = null; }]]), h: 'Toca la otra orilla, o vuela el dron hasta allá: el puente se dibuja en tiempo real (derecho o en diagonal).' };
          return { t: 'PUENTE · VIGAS DE ' + BR_MAT[brM].n, l: ['Ancho ' + brW + ', hasta ' + BR_MAT[brM].max + ' casillas de largo.', 'Cada casilla: ' + costTxt(brCost(1, 1, brM)) + '.'], b: brOpt, h: 'Toca la orilla donde empieza el puente (dentro de tu zona).' };
        }
        if (tool === 'minera') {
          var ok = bp && bp.ok;
          return { b: [['CONFIRMAR', confirmBp, !ok, 'prim'], ['GIRAR', function () { if (bp) bp.a = (bp.a + Math.PI / 2) % (Math.PI * 2); }, !bp], ['CANCELAR', function () { tool = null; bp = null; }]],
            h: !bp ? 'Toca el suelo donde quieres la máquina.' : ok ? 'Lugar válido: confirma para armarla.' : (bp.why || 'Lugar no válido.') };
        }
        if (tool === 'borrar') return { t: 'BORRAR · ' + dels.length + ' marcado' + (dels.length === 1 ? '' : 's'), b: [['DESMARCAR TODO', function () { dels = []; }, !dels.length], ['LISTO', function () { tool = null; }]], h: 'Toca lo que quieres borrar, o mantén apretado y arrastra para marcar un cuadrado. El dron lo desarma de a uno con su rayo rojo y te devuelve todo lo que costó.' };
        if (tool === 'lanzadera' && padPend) return { t: 'PLATAFORMA DE LANZAMIENTO', l: ['Cuesta ' + costTxt(COST2.lanzadera) + '. Es de 5 x 5, con la torre de servicio a un costado: ahí van la cinta de entrada, la de salida y el tubo de gasolina. Gírala para elegir el lado de la torre.'], b: [['CONFIRMAR', confirmPad, !payable(COST2.lanzadera), 'prim'], ['GIRAR', function () { padPend.r = (padPend.r + 1) % 4; padR = padPend.r; }], ['CANCELAR', function () { padPend = null; }]], h: 'El dron empieza al tocar ✓.' };
        if (tool === 'lanzadera') return { h: 'Toca el centro de un lugar libre de 5 x 5 dentro de tu zona (' + costTxt(COST2.lanzadera) + '). Desde ahí salen y llegan los cohetes de tu HQ.' };
        if (sel === 'pad') return padCard();
        if (sel && st.sc && st.sc.indexOf(sel) >= 0) return satCard(sel);
        if (sel && CC && CC.indexOf(sel) > 0 && sel.p < 1) { var pq = sel; return { t: 'NÚCLEO CENTRAL · EN OBRA', l: ['Armándose: ' + Math.round(pq.p * 100) + '%. Acerca el dron para que lo arme.', 'Tendrá su propia zona e inventario.'], b: [['QUITAR', function () { var ix = CC.indexOf(pq); if (ix <= 0) return; if (pq.pd) refund(C_CC); CC.splice(ix, 1); sel = null; save(); toast(pq.pd ? 'Núcleo central quitado: te devolví lo que costó.' : 'Núcleo central quitado.'); }, false, 'danger'], ['CERRAR', function () { sel = null; }]] }; }
        if (tool === 'nucleoC') { var ncc = ccNextCost(); return { h: 'Toca donde quieres otro núcleo central, fuera de tus zonas: tiene su propia zona e inventario, y sus zonas no se pueden tocar con las otras. ' + (ncc ? 'Cuesta ' + costTxt(ncc) + '.' : 'Este es de regalo (cortesía del CC).') + ' El dron lo arma cuando está cerca.' }; }
        if (tool === 'nucleoS') { var nc = satNextCost(); return { h: 'Toca el centro de un lugar libre de 3 x 3 dentro de tu zona. ' + (nc ? 'Cuesta ' + costTxt(nc) + '.' : 'Este es gratis (cortesía del CC): los 2 primeros no cuestan nada.') + ' Comparte el inventario del núcleo central.' }; }
      if (sel === 'core') return coreCard();
        if (selQ && !tool) return quarryCard(selQ, true);
        return { h: hasCost(COST.minera) ? 'Elige qué hacer en el menú de construcción.' : '' };
      }
      // comando
      if (sel === 'port' && PO && PO.selected()) { var pcc = PO.card(null); if (pcc) return pcc; }
      if (sel === 'air' && AI && AI.selected()) { var acc = AI.card(null); if (acc) return acc; }
      if (sel === 'logi' && LG && LG.selected()) { var lcc = LG.card(null); if (lcc) return lcc; }
      if (sel === 'ind' && IND && IND.selected && IND.selected()) { var icc = IND.card(); if (icc) return icc; }
      if (sel === 'core') return coreCard();
      if (!sel && selQ) return quarryCard(selQ, false);
      if (sel && sel.k === 'minera') {
        var stt = sel.p < 1 ? 'En construcción (' + Math.round(sel.p * 100) + '%)' : sel.st === 'mover' ? 'En camino' : sel.st === 'cargar' ? 'Yendo al panel solar' : sel.st === 'colgando' ? 'Colgando del dron' : sel.chg ? 'Cargándose con el panel' : sel.b <= 0.01 ? 'Sin batería: llévala con el dron al panel' : 'Quieta';
        if (awaitMove) return { t: 'MÁQUINA MINERA', b: [['CANCELAR', function () { awaitMove = false; }]], h: 'Toca el suelo a donde debe ir.' };
        if (awaitQ) return { t: 'MÁQUINA MINERA', b: [['CANCELAR', function () { awaitQ = false; }]], h: 'Toca la cantera que debe minar: queda ligada a ella.' };
        if (awaitArm) return { t: 'MÁQUINA MINERA', b: [['CANCELAR', function () { awaitArm = false; }]], h: 'Toca dónde debe llegar el brazo (el círculo naranja es su alcance).' };
        if (sel.st === 'minar') stt = sel.ln >= spec(sel).cap || sel.goHome ? 'Llevando lo cavado al núcleo' : sel.digging ? 'Cavando' : 'Minando';
        var mq0 = sel.mq || st.q.filter(function (q2) { return q2.id === sel.lq; })[0], wl = mq0 && sel.st === 'quieta' && waitsLayer(mq0);
        if (wl) stt = 'Esperando tu permiso: capa ' + (mq0.ok || 1) + ' lista'; else if (sel.waitCam) stt = 'Esperando un camino al núcleo';
        return { t: 'MÁQUINA MINERA', l: (wl ? nextLayerLines(mq0) : []).concat(['Batería ' + Math.round(sel.b * 100) + '% · ' + stt, 'Carga ' + (sel.ln || 0) + '/' + spec(sel).cap, sel.noAuto ? 'Autocarga apagada: usa toda la batería y después la llevas con el dron (doble toque).' : 'Autocarga: vuelve a cargarse antes de quedarse sin batería.']),
          b: (wl ? [['BAJAR A CAPA ' + ((mq0.ok || 1) + 1), function () { allowNext(mq0); }, false, 'prim']] : []).concat([['MINAR', function () { if (st.q.length > 1) { awaitQ = true; awaitMove = false; return; } startMine(sel, st.q[0]); }, sel.p < 1 || !st.q.length, wl ? '' : 'prim'], ['MOVER', function () { awaitMove = true; awaitArm = false; }, sel.p < 1], ['CARGAR', function () { sel.st = 'cargar'; sel.armGo = null; sel.path = null; sel.job = null; }, sel.p < 1 || !st.core], [sel.noAuto ? 'AUTOCARGA: NO' : 'AUTOCARGA: SÍ', function () { sel.noAuto = !sel.noAuto; save(); }, sel.p < 1], ['QUIETA', function () { sel.st = 'quieta'; sel.armGo = null; sel.path = null; sel.job = null; sel.resume = null; sel.waitCam = false; }, sel.p < 1]]) };
      }
      return { h: 'Toca un vehículo (barco, submarino, helicóptero o camión) para ver y cambiar su ruta, o una máquina minera para darle órdenes.' };
    }
    var CORE_UP = [0, 20, 60, 150];
    // depósitos de cada capa (para decidir hasta dónde cavar y dónde poner taladros)
    // ---- capa por capa: la máquina limpia la capa permitida y espera tu permiso para la siguiente ----
    var notedL = {};
    // ya no se pide permiso para bajar: cada máquina cava sola todas sus capas (el usuario lo pidió así)
    function waitsLayer(q) { return false; }
    function layerDoneMsg(q) {
      var ok = q.ok || 1, key = q.id + ':' + ok;
      toast('Capa ' + ok + ' lista. La máquina no baja a la capa ' + (ok + 1) + ' sin tu permiso: toca la cantera para decidir.');
      if (!notedL[key]) { notedL[key] = 1; try { if (window.ExorLocalNotif) window.ExorLocalNotif('Tu cantera de ' + q.w + ' x ' + q.h + ' terminó la capa ' + ok + '. La máquina espera tu permiso para bajar a la capa ' + (ok + 1) + ' (toca la cantera).', 'CANTERA'); } catch (e) {} }
    }
    function oreList(c) { var a = []; for (var k in c) a.push(c[k] + ' ' + NAMES[k].toLowerCase()); return a.join(', '); }
    function nextLayerLines(q) {
      var ok = q.ok || 1, n = ok + 1, c = IND ? IND.oreCount(q) : { 1: {}, 2: {}, 3: {} }, now = oreList(c[ok] || {}), nx = oreList(c[n] || {}), lost = 0;
      for (var k in c[ok] || {}) lost += c[ok][k];
      return ['¿Bajar a la ' + capa(n) + '?', 'Menas en la ' + capa(n) + ': ' + (nx || 'ninguna en esta cantera') + '. La grúa las saca enteras (de 40 a 80 cada una) antes de seguir cavando.'];
    }
    function allowNext(q, crane) {
      if (!waitsLayer(q)) return; q.ok = (q.ok || 1) + 1; save();
      if (crane) { refreshUI(true); return; }
      st.bld.forEach(function (b) { if (b.lq === q.id && b.p >= 1 && (b.st === 'quieta' || b.st === 'minar')) { b.st = 'minar'; b.job = null; b.path = null; b.goHome = false; } });
      toast('Listo: la máquina baja a la capa ' + q.ok + '. Cuando la termine, vuelve a esperar tu permiso.');
    }
    function quarryCard(q, build) {
      if (!q.cr) return { t: 'CANTERA CAVADA ' + q.w + ' x ' + q.h, l: [quarryInfo(q), depInfo(q), 'Las menas de cada capa se sacan cavando con una grúa: cada casilla de mineral da de 40 a 80.'], b: [['CERRAR', function () { selQ = null; }]], h: 'Para seguir cavándola, pon una grúa que la cubra entera: lo cavado queda igual.' };
      var lines = [quarryInfo(q), depInfo(q)], nm = st.bld.filter(function (b) { return b.lq === q.id; }).length, cam = camOK(q);
      lines.push('Cava sola hasta la capa ' + quarryMaxLayer(q) + ' · máquinas ligadas: ' + nm);
      if (q.par) lines.push('Ampliación: se cava como cantera propia y se une con la otra cuando llegue a su profundidad.');
      if (!cam.ok) lines.push(cam.why);
      var w = waitsLayer(q); if (w) lines = nextLayerLines(q).concat(lines);
      var B = [];
      if (w) B.push(['BAJAR A CAPA ' + ((q.ok || 1) + 1), function () { allowNext(q); }, false, 'prim']);
      if (build) {
        B.push(['AGRANDAR', function () { growQ = q; qp = null; }, (q.w >= QMAX && q.h >= QMAX) || !!q.par || st.q.some(function (q2) { return q2.par === q.id; }), w ? '' : 'prim']);
        B.push(['QUITAR', function () { st.q.splice(st.q.indexOf(q), 1); q.mr.forEach(function () { pay(COST2.rampa, 1, -1); }); selQ = null; save(); }, dugAny(q)]);
      }
      B.push(['CERRAR', function () { selQ = null; }]);
      return { t: (w ? 'NO MINAR · CAPA ' + (q.ok || 1) + ' LISTA' : 'CANTERA ' + q.w + ' x ' + q.h), l: lines, b: B, h: w ? 'La máquina terminó la capa ' + (q.ok || 1) + ' y está esperando. Si bajas, cava la capa siguiente y se lleva parte de los depósitos de esta.' : 'Para cavarla, pon una máquina a MINAR en el modo COMANDO.' };
    }
    function depInfo(q) {
      if (!IND) return ''; var c = IND.oreCount(q), parts = [];
      for (var L = 1; L <= Math.min(3, quarryMaxLayer(q)); L++) { var a = []; for (var k in c[L]) a.push(c[L][k] + ' ' + NAMES[k].toLowerCase()); if (a.length) parts.push(LN(L).toLowerCase() + ': ' + a.join(', ')); }
      return parts.length ? 'Depósitos (casillas) · ' + parts.join(' · ') : 'Sin depósitos para taladros en esta cantera.';
    }
    // ---------- subir de nivel el núcleo: una obra con andamios; el dron lleva los materiales de a poco desde el núcleo y después se arma ----------
    var CORE_LVC = [null, null, { cobre: 80, hierro: 60, mortero: 60, piezas: 20, silicio: 10 }, { metal: 150, silicio: 60, estano: 30, oro: 15, piezas: 40 }, { titanio: 120, litio: 60, platino: 20, hierro: 80, niquel: 40 }];
    var CORE_CAP = [0, 500, 1000, 2500, 5000], CW_BUILD = 40;
    // lo más común (piedra, madera, hojas y semillas) cabe un 50% más en el núcleo, en todos los niveles
    function common(k) { return k === 'piedra' || k === 'madera' || k === 'hojas' || (k && k.slice(0, 2) === 's_'); }
    function coreCap(k) { var c = CORE_CAP[st.lv || 1] || 6000; return common(k) ? Math.round(c * 1.5) : c; }
    function coreRoom(k) { return Math.max(0, coreCap(k) - (st.inv[k] || 0)); }
    // VACIAR (botón del dron): en tu zona deja lo que lleva en el núcleo y los almacenes; lo que no cabe, o todo si estás fuera de la zona, se tira con un segundo toque
    var dumpT = -99;
    function dumpDrone() {
      if (!holdN()) { toast('El dron no lleva nada.'); return; }
      var home = st.core && inZone(pos.x, pos.y), parts = [], left = 0;
      if (home) Object.keys(st.hold).forEach(function (k) { var n = Math.min(st.hold[k] || 0, coreRoom(k)), m = 0; if (n > 0) { st.inv[k] = (st.inv[k] || 0) + n; st.hold[k] -= n; }
        while ((st.hold[k] || 0) >= 1 && LG && LG.put && LG.put(k)) { st.hold[k]--; m++; } if (n + m > 0) parts.push([k, n + m]); });
      Object.keys(st.hold).forEach(function (k) { left += st.hold[k] || 0; });
      if (parts.length) { pickup(parts, 'nucleo'); save(); }
      if (left < 1) { dumpT = -99; refreshUI(true); return; }
      if (time - dumpT < 4) { Object.keys(st.hold).forEach(function (k) { st.hold[k] = 0; }); dumpT = -99; save(); toast('Tiraste ' + Math.floor(left) + ' cosas que llevaba el dron.'); refreshUI(true); return; }
      dumpT = time; toast((home ? 'No cabe todo en el núcleo ni en los almacenes: quedan ' : 'Estás fuera de tu zona: el dron lleva ') + Math.floor(left) + '. Toca VACIAR otra vez para tirarlo.');
    }
    function cwNeed() { var c = st.cw, o = {}; if (!c) return o; var need = CORE_LVC[c.to] || {}; for (var k in need) { var m = need[k] - (c.got[k] || 0); if (m > 0) o[k] = m; } return o; }
    // ¿cabe el núcleo más grande? revisa las casillas nuevas (las del tamaño actual ya son suyas)
    var cwBlock = null;
    function growWhy(to) {
      var g = G0(), ng = cgeo(to);
      for (var ty = Math.floor(ng.y0); ty < ng.y0 + ng.h; ty++) for (var tx = Math.floor(ng.x0); tx < ng.x0 + ng.w; tx++) {
        if (tx + 0.5 > g.x0 && tx + 0.5 < g.x0 + g.w && ty + 0.5 > g.y0 && ty + 0.5 < g.y0 + g.h) continue;
        var w = !inZoneB(tx + 0.5, ty + 0.5) ? 'se sale de tu zona' : wet(tx, ty) ? 'hay agua' : (CR && CR.at(tx, ty)) ? 'hay una grúa' : (FM && FM.at(tx, ty)) ? 'hay una granja' : (LG && LG.at(tx, ty)) ? 'hay una pista, una zona de carga o un almacén' : qAt(tx, ty) ? 'hay una cantera' : nearMachine(tx, ty, 1.3) ? 'hay una máquina' : (IND && IND.occupied(tx, ty)) ? 'hay una cinta o una construcción' : wallSet.has(tx + ',' + ty) ? 'hay un muro' : doorAt(tx, ty) ? 'hay una puerta' : (LG && LG.floor(tx, ty) >= 0) ? 'hay piso de cemento' : '';
        if (w) return { why: w, x: tx, y: ty, ng: ng };
      }
      return null;
    }
    function crushCore() { var g = G0(); R.objectsNear(g.x0 + g.w / 2, g.by, g.w / 2 + 1.5, near).forEach(function (ob) { if (ob.x > g.x0 - 0.3 && ob.x < g.x0 + g.w + 0.3 && ob.y > g.y0 - 0.3 && ob.y < g.y0 + g.h + 0.3 && (BLOCK.test(ob.type) || TREES[ob.type] || BUSH[ob.type])) cutTree(Math.floor(ob.x), Math.floor(ob.y)); }); }
    function startCoreWork() { var lv = st.lv || 1; if (!CORE_LVC[lv + 1] || st.cw) return;
      var gz = ccGapWhy(st.core, lv + 1, act); if (gz) { toast(gz); return; }
      var gw = growWhy(lv + 1); if (gw) { cwBlock = { ng: gw.ng, x: gw.x, y: gw.y, t: time }; toast('El núcleo de nivel ' + (lv + 1) + ' mide ' + gw.ng.w + ' x ' + gw.ng.h + ' y no cabe: ' + gw.why + ' (marcado en rojo). Despeja esa parte y vuelve a intentar.'); return; } st.cw = { to: lv + 1, got: {}, p: 0 }; save(); toast('Núcleo en obra: acerca el dron para que lleve los materiales a los andamios. El núcleo sigue funcionando.'); refreshUI(true); }
    function cancelCoreWork() { var c = st.cw; if (!c) return; for (var k in c.got) st.inv[k] = (st.inv[k] || 0) + c.got[k]; st.cw = null; save(); toast('Obra cancelada: los materiales volvieron al núcleo.'); refreshUI(true); }
    var cwT = 0, cwBeam = 0;
    function coreWork(dt) {
      var c = st.cw; if (!c || !st.core) return;
      var need = cwNeed(), keys = Object.keys(need), near2 = Math.hypot(pos.x - G0().x0 - G0().w / 2, pos.y - G0().by) <= BUILD_RANGE + G0().S / 2;
      if (keys.length) {
        if (!near2) return; cwT += dt; if (cwT < 0.12) return; cwT = 0;
        for (var i = 0; i < keys.length; i++) { var k = keys[i]; if (have(k) >= 1) { if ((st.inv[k] || 0) >= 1) st.inv[k]--; else if (LG) LG.take(k, 1); c.got[k] = (c.got[k] || 0) + 1; cwBeam = time; if (!Object.keys(cwNeed()).length) { toast('Llegó todo a la obra: el núcleo se está armando.'); save(); refreshUI(true); } return; } }
        return;
      }
      c.p = Math.min(1, c.p + dt * (globalThis.__exBM || 1) / CW_BUILD);
      if (c.p >= 1) { st.lv = c.to; st.dlv = st.lv; st.cw = null; crushCore(); ZR = ZB + 4 * (st.lv - 1); makeZone(); save(); toast('El núcleo subió a nivel ' + st.lv + ': guarda hasta ' + coreCap() + ' de cada material (' + coreCap('piedra') + ' de lo más común) y tu zona tiene radio ' + ZR + '.'); refreshUI(true); }
    }
    function coreUp() {
      var lv = st.lv || 1, up = CORE_UP[lv]; if (!up) return; if ((st.inv.silicio || 0) < up) { toast('Necesitas ' + up + ' de silicio.'); return; }
      st.inv.silicio -= up; st.lv = lv + 1; st.dlv = st.lv; ZR = ZB + 4 * (st.lv - 1); makeZone(); save(); toast('El núcleo subió a nivel ' + st.lv + ': tu zona ahora tiene radio ' + ZR + '.'); refreshUI(true);
    }
    // tus núcleos (el central y los portátiles): con un toque viajas a uno, conectándote al dron que espera ahí
    function myCores() { var L = []; ccSync(); if (st.core) (CC || [{ core: st.core, lv: st.lv, p: 1 }]).forEach(function (r, k) { if (!r.core || !(r.p >= 1)) return; L.push({ n: r.core.nm || (k ? 'Núcleo central ' + (k + 1) : 'Núcleo central'), ty: 'Núcleo central · nivel ' + (r.lv || 1), x: r.core.x, y: r.core.y, c: 1, lv: r.lv || 1 }); }); if (PO && PO.cores && st.po) PO.cores().forEach(function (c) { L.push({ n: c.nm || 'Núcleo portátil ' + c.n, ty: 'Núcleo portátil' + (c.w ? ' · en el mar' : ' · en tierra'), x: c.x, y: c.y }); }); return L; }
    function travelTo(c) { if (!o.teleport) return; if (carry && carry.k === 'tor') { toast('Suelta la torreta antes de viajar.'); return; } if (PO && PO.carrying && PO.carrying()) { toast('Suelta el núcleo portátil antes de viajar.'); return; } sel = null; flushNow(); if (c.c && c.lv) { st.dlv = c.lv; save(); } o.teleport(c.x, c.y + 3, c.n.toLowerCase()); toast('Te conectaste al dron que espera en el ' + c.n.toLowerCase() + '.'); }
    function coresBlock(l, b) { var L = myCores(), ins = 0; if (L.length < 2) return; l.push({ h: 'TUS NÚCLEOS' }); L.forEach(function (c) { var d = Math.round(Math.hypot(c.x - pos.x, c.y - pos.y)), here = d < 14; l.push({ t: c.n, s: c.ty + ' · ' + (here ? 'estás aquí' : 'a ' + d + ' casillas') }); if (!here) b.splice(ins++, 0, ['IR: ' + c.n.toUpperCase().replace('NÚCLEO ', ''), function () { travelTo(c); }]); }); }
    function applyDroneLv() { var D = DRONE_LV[st.dlv || st.lv || 1] || DRONE_LV[1]; HOLD = D.hold; BUILD_RANGE = D.br; CUT_RANGE = 9 + D.cut; PULL_RANGE = 11 + D.cut; globalThis.__exBM = D.bm; }
    // lo que hay guardado (núcleo + almacenes), de más a menos, con el máximo del núcleo para la rayita
    // panel de materiales (V0.7.27): aparte de la tarjeta, así se puede bajar sin que salte arriba; se actualiza solo
    var invP = null;
    function invOpen(x, y, title) { var P = $('gInvP'); if (!P) return; invP = { x: x, y: y, key: '' }; $('gInvPT').textContent = title || 'MATERIALES'; P.classList.add('on'); invPaint(true);
      if (!P._wired) { P._wired = true; $('gInvPX').addEventListener('click', function (e) { e.preventDefault(); invClose(); }); P.addEventListener('pointerdown', function (e) { if (e.target === P) invClose(); }); ['pointerdown', 'pointerup', 'wheel', 'touchstart', 'touchmove'].forEach(function (t) { $('gInvPL').addEventListener(t, function (e) { e.stopPropagation(); }, { passive: true }); }); } }
    function invClose() { var P = $('gInvP'); if (P) P.classList.remove('on'); invP = null; }
    function invPaint(force) {
      if (!invP) return; var G = invGridAt(invP.x, invP.y), key = G.map(function (g) { return g[0] + g[1]; }).join(','); if (!force && key === invP.key) return; invP.key = key;
      var L2 = $('gInvPL'), sc = L2.scrollTop; L2.innerHTML = '';
      if (!G.length) { var e0 = document.createElement('div'); e0.className = 'gcinv0'; e0.textContent = 'Sin materiales.'; L2.appendChild(e0); }
      G.forEach(function (it) { var c2 = document.createElement('div'), ic = document.createElement('i'), nm = document.createElement('span'), am = document.createElement('b'), br = document.createElement('u');
        c2.className = 'gcit'; ic.className = 'ic-' + it[0]; nm.textContent = NAMES[it[0]] || it[0]; am.textContent = String(it[1]);
        if (it[2]) { var fb = document.createElement('i'); fb.style.width = Math.round(Math.min(1, it[1] / it[2]) * 100) + '%'; if (it[1] >= it[2]) fb.className = 'full'; br.appendChild(fb); c2.appendChild(ic); c2.appendChild(nm); c2.appendChild(am); c2.appendChild(br); } else { c2.appendChild(ic); c2.appendChild(nm); c2.appendChild(am); }
        L2.appendChild(c2); });
      L2.scrollTop = sc; var sm = $('gInvPS'); if (sm) sm.textContent = G.length + (G.length === 1 ? ' material' : ' materiales') + ' · núcleo central' + (LG && LG.stock ? ' y almacenes de su zona' : '') + '. La rayita es cuánto llena el núcleo.';
    }
    function padInv() { return st.pad ? invAt(st.pad.x + 2.5, st.pad.y + 2.5) : st.inv; } // la plataforma usa el núcleo central de su zona
    function invGridAt(x, y) { var k = ccIdxAt(x, y, CC_MARGIN); if (k < 0 || k === act || !CC) return invGrid(); var r = CC[k], cp = CORE_CAP[r.lv || 1] || 6000; return RES.filter(function (q) { return (r.inv[q] || 0) >= 1; }).map(function (q) { return [q, Math.floor(r.inv[q]), common(q) ? Math.round(cp * 1.5) : cp]; }).sort(function (a, b) { return b[1] - a[1]; }); }
    function invGrid() { return RES.filter(function (k) { return have(k) >= 1; }).map(function (k) { return [k, Math.floor(have(k)), coreCap(k)]; }).sort(function (a, b) { return b[1] - a[1]; }); }
    function coreCard() {
      // los materiales van en su propio panel (MATERIALES)
      var b = [['PAJA', makePaja, st.inv.hojas < 3], ['CEMENTO', makeMortero, mortBase() < 2 || st.inv.paja < 1 || st.inv.agua < 1]];
      var lv = st.lv || 1, nx = CORE_LVC[lv + 1], cw = st.cw, extra = [];
      if (cw) { var nd = cwNeed(), nk = Object.keys(nd); extra.push('EN OBRA → nivel ' + cw.to + ': ' + (nk.length ? 'faltan ' + nk.map(function (k) { return nd[k] + ' ' + NAMES[k].toLowerCase() + ((st.inv[k] || 0) < nd[k] ? ' (no alcanza)' : ''); }).join(', ') + '. El dron los lleva cuando está cerca.' : 'armándose ' + Math.round(cw.p * 100) + '%.')); b.push(['CANCELAR OBRA', cancelCoreWork]); }
      else if (nx) { extra.push('Nivel ' + (lv + 1) + ': crece a ' + cgeo(lv + 1).w + ' x ' + cgeo(lv + 1).h + ' (hacia la derecha y hacia abajo). Cuesta ' + costTxt(nx) + '. ' + (lv + 1 === 2 ? 'Desbloquea la grúa media.' : lv + 1 === 3 ? 'Desbloquea la grúa alta de titanio.' : 'Lo más alto por ahora.')); b.push(['PONER EN OBRA · NIVEL ' + (lv + 1), startCoreWork, false, 'prim']); }
      b.push(['NOMBRE', function () { var v = null; try { v = root.prompt ? root.prompt('Nombre del núcleo central', st.core.nm || '') : null; } catch (er) { v = null; } if (v === null || v === undefined) return; v = String(v).replace(/[<>]/g, '').trim().slice(0, 20); if (v) st.core.nm = v; else delete st.core.nm; save(); }]); b.push(['CERRAR', function () { sel = null; }]);
      var D = DRONE_LV[lv] || DRONE_LV[1], DN = DRONE_LV[lv + 1]; extra.push('Dron nivel ' + lv + ' (' + D.m + '): carga ' + D.hold + ', construye a ' + D.br + ' casillas' + (D.sp > 1 ? ', ' + Math.round((D.sp - 1) * 100) + '% más rápido' : '') + (D.bm > 1 ? ', construye ' + (D.bm === 2 ? 'el doble de rápido' : Math.round((D.bm - 1) * 100) + '% más rápido') : '') + '.' + (DN ? ' Con el núcleo en nivel ' + (lv + 1) + ' sube a ' + DN.m + ' y carga ' + DN.hold + '.' : ''));
      var cl = []; coresBlock(cl, b);
      return { t: (st.core.nm ? st.core.nm.toUpperCase() + ' · ' : 'NÚCLEO · ') + 'NIVEL ' + lv, l: cl.concat(['Panel solar: ' + Math.round(sun * 100) + '% (' + solarTxt + ')', 'Zona: radio ' + ZR + (zone ? ' · ' + zone.tiles + ' casillas libres' : ''), 'Guarda hasta ' + coreCap() + ' de cada material (' + coreCap('piedra') + ' de piedra, madera, hojas y semillas).']).concat(extra), b: [['MATERIALES', function () { invOpen(st.core.x, st.core.y, ((st.core.nm || 'NÚCLEO') + ' · MATERIALES').toUpperCase()); }, false, 'prim']].concat(b),
        h: 'Paja: 3 hojas → 1. Cemento: 2 de piedra (cualquiera), arena o tierra + 1 paja + 1 agua → 2.' };
    }
    function markNear() {
      var list = R.objectsNear(pos.x, pos.y, CUT_RANGE, near).filter(function (t) { return TREES[t.type] || ROCK.test(t.type) || BUSH[t.type]; });
      list.sort(function (a, b) { return Math.hypot(a.x - pos.x, a.y - pos.y) - Math.hypot(b.x - pos.x, b.y - pos.y); });
      var n = 0; for (var i = 0; i < list.length && n < 12; i++) { var k = Math.floor(list[i].x) + ',' + Math.floor(list[i].y); if (!marks.has(k)) { marks.set(k, list[i]); n++; } }
      toast(n ? n + ' marcados (árboles y rocas).' : 'No hay árboles ni rocas cerca del dron.');
    }

    // ---- revisión al iniciar: todo lo que el juego necesita, revisado (y arreglado si se puede) antes de mostrar el mapa ----
    var boot = { ok: false, n: 0, t: 0, atlas: false };
    var NEED_SPR = ['nucleo', 'panelN', 'panelTapa', 'andamio', 'gRiel', 'gViga', 'wRiel', 'gCarro0', 'pteC3', 'pilarQ', 'pilarB', 'celosia', 'presaC2', 'presaE', 'casaMaq', 'pisoC', 'flechaP', 'cargaZ', 'almPiso', 'caja', 'almMuro', 'almEsq', 'almPuerta', 'camion', 'vetaP0', 'nuc2_00', 'pan4_11'];
    function bootCheck(AM) {
      var bad = [];
      ['ExorIndustry', 'ExorCrane', 'ExorFarm', 'ExorLogi', 'ExorSprites', 'ExorCraneArt'].forEach(function (m) { if (!root[m]) bad.push('no cargó ' + m); });
      if (!IND) bad.push('fábricas sin crear'); if (!CR) bad.push('grúas sin crear'); if (!FM) bad.push('granjas sin crear'); if (!LG) bad.push('logística sin crear');
      if (!loaded || !st) return ['la base todavía no carga'];
      RES.forEach(function (k) { if (!isFinite(st.inv[k]) || st.inv[k] < 0) { st.inv[k] = 0; bad.push('material ' + k + ' reparado'); } });
      ['q', 'cr', 'fm', 'walls', 'wr', 'doors', 'br', 'ind', 'bld', 'cam'].forEach(function (k) { if (!Array.isArray(st[k])) { st[k] = []; bad.push('lista ' + k + ' reparada'); } });
      if (AM && !boot.atlas) { var miss = NEED_SPR.filter(function (k) { return !AM[k]; }); if (miss.length) bad.push('faltan dibujos: ' + miss.join(', ')); else boot.atlas = true; }
      // íconos de todos los menús: se dibujan de nuevo los que fallaron
      if (root.ExorSprites && root.ExorSprites.has) TABS.forEach(function (tb) { CK.guard('menú ' + tb[0], function () { tabItems(tb[0]).forEach(function (it) { var k = it[0]; if (!root.ExorSprites.has(k)) return; if (!icons) icons = {}; if (!icons[k] || iconBlank(icons[k])) { icons[k] = null; iconFail[k] = 0; if (!iconEl(k)) bad.push('ícono ' + k); else if (iconBlank(icons[k])) { icons[k] = null; bad.push('ícono vacío ' + k); } } }); }); });
      // los manejadores de tocar y construir responden sin romperse
      CK.guard('prueba de toques', function () { var sx = Math.floor(pos.x), sy = Math.floor(pos.y); if (IND && IND.canPlace) IND.canPlace('cinta', sx, sy, 0); qAt(sx, sy); bigAt(sx, sy); wallWhy(sx, sy); if (LG) LG.at(sx, sy); });
      return bad;
    }
    function iconBlank(cv) { try { var d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data, n = 0; for (var i = 3; i < d.length; i += 16) if (d[i] > 8 && ++n > 6) return false; return true; } catch (e) { return false; } }
    function bootStep(dt, AM) {
      if (boot.ok) return true; boot.t += dt; if (!loaded && boot.t < 20) return false; if (boot.t < 0.25 * boot.n) return false;
      var bad = bootCheck(AM); boot.n++;
      if (!bad.length) { boot.ok = true; if (boot.n > 1) CK.add('ok', 'Arranque listo tras ' + boot.n + ' revisiones.'); return true; }
      if (boot.n >= 12) { boot.ok = true; CK.add('arranque', 'Se empezó igual con problemas: ' + bad.join(' · ')); refreshUI(true); return true; }
      return false;
    }
    // si algo se rompe en pleno juego: se deja todo en un estado limpio sin cerrar el juego
    var errN = 0, errT = 0;
    function recover(why) {
      CK.guard('reparar', function () { tool = null; sel = null; selQ = null; qa = qp = null; brA = brP = null; camA = camP = null; wPlan = []; doorPend = null; padPend = null; if (IND) { IND.clearSel(); IND.markDirty(); } if (CR) CR.clear(); if (FM) FM.clear(); if (LG) { LG.clear(); LG.resetResv(); } rebuildBridges(); rebuildCam(); if (st && st.core) makeZone(); refreshUI(true); });
      toast('Algo falló (' + why + ') y se reparó. El detalle queda en el botón rojo.');
    }
    function safe(name, fn, heal) { return function () { try { return fn.apply(null, arguments); } catch (e) { CK.err(name, e); errN++; if (heal && time - errT > 3) { errT = time; recover(name); } return undefined; } }; }

    mode = ''; setMode('vista');
    CK.guard('arranque: cargar base', load);
    var API = {
      give: function (res, n) { if (!st || RES.indexOf(res) < 0) return false; st.inv[res] = (st.inv[res] || 0) + Math.max(1, Math.min(100000, n | 0)); save(); refreshUI(true); return true; }, resList: function () { return RES.map(function (k) { return [k, NAMES[k]]; }); },
      dump: function () { dumpDrone(); }, hold: function () { return st ? holdN() : 0; },
      _objNear: function (x, y, r) { return R.objectsNear(x, y, r, []).slice(); }, hook: function () { hookDo(); }, update: update, tap: tap, wantsDrag: wantsDrag, drag: dragWall, wantsRect: function () { return (mode === 'construir' && tool === 'borrar') || (mode === 'vista' && !probeOn && !drv); }, wantsPaint: function () { return mode === 'construir' && !!tool && ((FLT[tool] && tool === 'tubo' && !!FL) || (POT[tool] && !!PO && PO.wantsPaint(tool)) || (LOGI[tool] && !!LG && LG.wantsPaint(tool)) || (AIT[tool] && !!AI && AI.wantsPaint(tool)) || (tool.slice(0, 2) === 'i:' && !!IND && !!IND.paintOk && IND.paintOk(tool.slice(2)))); }, paint: function (pt, phase) { var a0 = act, k = ccIdxAt(pt.x, pt.y, CC_MARGIN); if (k >= 0 && k !== act) ccAct(k); payAt = pt; try { API.__p(pt, phase); } finally { payAt = null; if (act !== a0 && CC && CC[a0]) { var kp = ccIdxAt(pos.x, pos.y, CC_MARGIN); ccAct(kp >= 0 ? kp : a0); } } }, __p: function (pt, phase) { if (tool === 'tubo' && FL) { FL.paint(pt, phase); refreshUI(true); return; } if ((tool === 'muelle' || tool === 'borde' || tool === 'pilarT' || tool === 'pisoT') && PO) { PO.paint(pt, phase, tool); refreshUI(true); return; } if (LOGI[tool] && LG) { LG.paint(pt, phase, tool); refreshUI(true); return; } if (AIT[tool] && AI && AI.wantsPaint(tool)) { AI.paint(pt, phase, tool); refreshUI(true); return; } if (!IND || !tool || tool.slice(0, 2) !== 'i:') return; IND.paint(tool.slice(2), Math.floor(pt.x), Math.floor(pt.y), phase); refreshUI(true); }, rect: function (a, bb, done) { var kd = mode === 'vista' ? 'mina' : 'borrar'; if (!a) { delRect = null; return; } delRect = done ? null : { a: a, b: bb, k: kd }; if (done) { pendR = { a: a, b: bb, k: kd, n: kd === 'mina' ? objsInRect(a, bb).length + sandCount(a, bb) : countDelRect(a, bb) }; refreshUI(true); } }, autoSteer: autoSteer, autoStop: function () { if (auto) { auto = false; toast('Tomaste el control: lo marcado sigue marcado.'); } }, setMode: setMode, mode: function () { return mode; },
      // lo que el dron lleva colgando, para que los demás lo vean: 1 núcleo, 2 núcleo portátil, 3 máquina minera
      tow: function () { return st && loaded && !st.core ? 1 : st && PO && PO.carrying && PO.carrying() ? 2 : carryB ? 3 : 0; },
      droneLv: function () { return Math.max(1, Math.min(4, (st && st.lv) || 1)); },
      speedMul: function () { var dl = st && (st.dlv || st.lv || 1); return (st && DRONE_LV[dl] ? DRONE_LV[dl].sp : 1) * (carryB ? 0.3 : carry && carry.k === 'tor' ? 0.6 : st && PO && PO.carrying && PO.carrying() ? 0.45 : st && loaded && !st.core ? 0.5 : 1); }, // con el núcleo colgando (cemento, metal y cobre) el dron va más lento
      core: function () { return st && st.core; }, zone: function () { return zone; }, memberZone: memberZone, memberZoneStep: memberZoneStep, toast: function (t) { toast(t); }, zoneCircles: function () { if (!st || !st.core) return []; return [{ x: st.core.x, y: st.core.y, r: ZR }].concat(faroCenters(), PO && PO.zoneSrc ? PO.zoneSrc() : []); }, _st: function () { return st; }, _fl: function () { return FL; }, _cr: function () { return CR; }, _ind: function () { return IND; }, _hp: function () { return HP; }, _R: R, _lg: function () { return LG; }, _dbg: { del: function (x, y) { return delAt(x, y); }, zone: function () { if (st.core) makeZone(); return zone; }, sand: function (x, y) { return sandTile(x, y); }, pick: function (l, d) { pickup(l, d); }, toast: function (t) { toast(t); }, sandQ: function () { return sandQ; } }, _bt: function (a, b, c, d) { return bridgeTiles(a, b, c, d); }, _world: world,
      flush: function () { dirty = true; flush(); },
      toast: function (t) { toast(t); },
      saveNow: function (cb) { if (!st || saveOff) { if (cb) cb(null); return; } dirty = true; ccSync(); var ls = flush(); if (!ls) { if (cb) cb(null); return; } if (ls.net !== null || !(Net && Net.uid())) { if (cb) cb(ls); } else { ls.cb = cb; setTimeout(function () { if (ls.cb) { ls.cb = null; if (cb) cb(ls); } }, 8000); } },
      shake: function () { var v = shakeAmt; shakeAmt *= 0.5; return v < 0.004 ? 0 : v; },
      turHold: function (v) { turHold = !!v && !!(IND && IND.turOn && IND.turOn()); }, turFire: function () { if (!(IND && IND.turOn && IND.turOn())) return false; var w = IND.turFire(); if (w) toast(w); return true; },
      driving: function () { return drv || (IND && IND.turOn && IND.turOn() ? IND.turInfo() : null); }, driveInput: driveInput, stopDrive: stopDrive,
      noSave: function () { dirty = false; saveOff = true; },
      dispose: function (noSave) { disposed = true; try { document.removeEventListener('visibilitychange', onVis); root.removeEventListener('pagehide', flushNow); root.removeEventListener('beforeunload', flushNow); } catch (e) {} stopDrive(); remoteOff(); if (!noSave && !saveOff) { dirty = true; flush(); } if (Net) Net.stop(); ['m-vista', 'm-construir', 'm-comando'].forEach(function (c) { document.body.classList.remove(c); }); var hn = $('gHint'); if (hn) hn.classList.remove('on'); }
    };
    Object.keys(API).forEach(function (k) { if (typeof API[k] === 'function' && k !== 'update') API[k] = safe(k, API[k], /^(tap|paint|drag|rect|hold)/.test(k)); });
    var upd0 = API.update; API.update = function (dt, ctx) { try { return upd0(dt, ctx); } catch (e) { CK.err('juego', e); errN++; if (time - errT > 3) { errT = time; recover('juego'); } return null; } };
    API._remoteTest = function (id, txt) { if (!remote[id]) remote[id] = { st: null, keep: true }; remoteData(id, txt); remoteParseNow(id); var r = remote[id]; return r.st ? { ind: r.st.ind.length, fl: r.st.fl ? Object.keys(r.st.fl.p).length : -1, lg: r.st.lg ? Object.keys(r.st.lg.f).length : -1 } : null; };
    API._catchUp = function (sec) { catchUp = { left: sec, tot: sec, gone: sec, inv0: JSON.parse(JSON.stringify(st.inv)), t0: Date.now() }; };
    API.myCores = function () { return st && st.core ? myCores() : []; };
    API._cc = function () { ccSync(); return CC; }; API._act = function () { return act; }; API._otherZone = function (x, y) { var c = otherZoneAt(x, y); return c ? c.id : null; }; API._inZone = function (x, y) { return inZone(x, y); }; API._remake = function () { otherZones = {}; makeZone(); };
    API.catching = function () { return catchUp ? Math.max(0, Math.min(1, 1 - catchUp.left / (catchUp.tot || 1))) : -1; };
    API.bootStep = function (dt) { var AM = null; try { AM = R.amap(); } catch (e) {} return bootStep(dt, AM); };
    return API;
  }

  root.ExorBase = { create: create, TREES: TREES, COST: COST, KIT: KIT };
})(window);

;(function (r) { (r.__EXV = r.__EXV || {})['base.js'] = '0.7.29.6'; /*EXV*/ })(typeof window !== 'undefined' ? window : globalThis);
