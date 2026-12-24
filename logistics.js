// Exoryss · logística: piso de cemento pintado de cualquier forma, y sobre él pistas de tránsito, zonas de carga y almacenes.
// Las cintas que salen del núcleo (bloque DESCARGA) llegan a una zona de carga; los camiones esperan en una pista pegada a ella,
// se llenan, van por las pistas hasta un almacén con espacio y descargan. Los camiones solo andan por las pistas y reservan
// cada casilla antes de entrar: nunca se montan uno sobre otro. El almacén se arma en pasos: área, entradas y obra.
// Lo que hay en los almacenes cuenta para construir. Vive en st.lg.
(function (root) {
  'use strict';
  var DIRV = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  var CT_CAP = 40; // un container guarda 40 cosas (de cualquier material)
  var C_PISO = { mortero: 1 }, C_TRUCK = { hierro: 20, cobre: 10, caucho: 8 }, TRUCK_CAP = 20, BAY = 50, CARGA_CAP = 40;
  // gasolina: cada viaje al almacén gasta un poco (unos 12 viajes por tanque); sin gasolina anda lento, no se para
  var FUEL_TRIP = 0.08, FUEL_LOW = 0.35, TANK_L = 4, FILL_LS = 0.8, SLOW = 0.35;
  var TRUCK_MAX = [0, 4, 8, 12, 16], // V0.7.27: el doble de camiones por nivel
     _TM0 = 0, SPD = 2.2, ALM_MIN = 3, ALM_MAX = 12;
  // cargador de metal: brazo de 2 a 6 casillas que sale de la nave de carga; verde = entrada (carga), rojo = salida (descarga)
  var C_PORT_T = { hierro: 3 }, C_PORT_B = { cobre: 2, hierro: 2 }, PORT_MIN = 2, PORT_MAX = 6, PORT_SP = 1.8, PORT_GAP = 0.45;
  var COL_IN = [0.24, 0.86, 0.35], COL_OUT = [0.9, 0.26, 0.22];
  // color del camión según el bioma donde se armó (queda guardado): W nieve, B desierto, G bosque, K volcán, N el resto
  var TRUCK_COL = { nivaria: 'W', cryhalis: 'W', askaran: 'B', ocreth: 'B', ferrumbra: 'B', velmora: 'G', verdalis: 'G', sylvaren: 'G', mirelos: 'G', thalumbra: 'G', pyraxis: 'K' };
  function portCost(n) { return { hierro: C_PORT_B.hierro + C_PORT_T.hierro * n, cobre: C_PORT_B.cobre }; }
  function K(x, y) { return x + ',' + y; }
  function P(k) { var i = k.indexOf(','); return [+k.slice(0, i), +k.slice(i + 1)]; }
  function sum(o) { var n = 0; for (var k in o) n += o[k]; return n; }
  function almCost(a) { var per = 2 * (a.w + a.h) - 4, ins = (a.w - 2) * (a.h - 2); return { hierro: per + 2 * a.ent.length, cobre: a.ent.length, mortero: ins }; }

  function create(h) {
    var st = function () { return h.st(); }, quad = h.quad, seg = h.seg, time = 0;
    var rectOn = false, rA = null, rB = null, pisoDk = false; // V0.7.27.1 pisoDk: piso oscuro (el mismo cemento del muelle) // V0.7.27: piso en rectángulo (dos esquinas, se planea entero y el dron lo arma)
    var tool = null, erase = false, sel = null, aPend = null, pPend = null, paintOn = false, lastPaint = null, resv = {}, bT = 0, zVer = 0;
    function L() { var s = st(); if (!s.lg) s.lg = { f: {}, z: {}, cb: {}, al: [], tr: [], pt: [] }; if (!s.lg.pt) s.lg.pt = []; if (!s.lg.dk) s.lg.dk = {}; if (!s.lg.ct) s.lg.ct = {}; return s.lg; }
    // ---- consultas ----
    // ---- containers del puerto: zona 'k' (envío: los cargadores los llenan) y 'v' (recepción: los cargadores los vacían) ----
    function ctBack(k) { var lg = L(), c = lg.ct[k]; if (!c) return; for (var it in c.it) st().inv[it] = (st().inv[it] || 0) + c.it[it]; delete lg.ct[k]; }
    function ctN(c) { return c ? sum(c.it) : 0; }
    var zc = { v: -1 };
    function zoneComp(x, y) { var z = zone(x, y), lg = L(); if (zc.v !== zVer) zc = { v: zVer, m: {} }; var k0 = K(x, y); if (zc.m[k0]) return zc.m[k0]; var out = [], q = [k0], seen = {}; seen[k0] = 1;
      while (q.length) { var c = q.pop(), p = P(c); out.push(c); for (var d = 0; d < 4; d++) { var nk = K(p[0] + DIRV[d][0], p[1] + DIRV[d][1]); if (!seen[nk] && lg.z[nk] === z && floor(p[0] + DIRV[d][0], p[1] + DIRV[d][1]) >= 1) { seen[nk] = 1; q.push(nk); } } }
      out.forEach(function (c) { zc.m[c] = out; }); return out; }
    var CT_COL = [[0.72, 0.22, 0.18], [0.16, 0.38, 0.62], [0.2, 0.5, 0.3], [0.86, 0.6, 0.16], [0.5, 0.52, 0.56], [0.55, 0.3, 0.55]];
    function ctNew() { return { it: {}, c: Math.floor(Math.random() * CT_COL.length) }; }
    function floor(x, y) { var v = L().f[K(x, y)]; return v === undefined ? -1 : v; }
    function zone(x, y) { return L().z[K(x, y)] || ''; }
    function almAt(x, y) { var A = L().al; for (var i = 0; i < A.length; i++) { var a = A[i]; if (x >= a.x0 && y >= a.y0 && x < a.x0 + a.w && y < a.y0 + a.h) return a; } return null; }
    function truckAt(x, y) { var T = L().tr; for (var i = 0; i < T.length; i++) if (Math.abs(T[i].x - x - 0.5) < 0.6 && Math.abs(T[i].y - y - 0.5) < 0.6) return T[i]; return null; }
    function laneRun(x, y, dx, dy) { var n = 1, i; for (i = 1; i < 4 && lane(x + dx * i, y + dy * i); i++) n++; for (i = 1; i < 4 && lane(x - dx * i, y - dy * i); i++) n++; return n; }
    function lane(x, y) { var z = zone(x, y); return (z === 't' || z === 'e') && floor(x, y) >= 1; }
    // nave de carga: casillas de zona de carga ('c') y de estacionamiento ('e') ya armadas
    function isB(x, y) { var z = zone(x, y); return (z === 'c' || z === 'e') && floor(x, y) >= 1; }
    function portEnd(q, i) { return [q.x + DIRV[q.d][0] * i, q.y + DIRV[q.d][1] * i]; }
    function portAt(x, y) { var Pt = L().pt; for (var i = 0; i < Pt.length; i++) { var q = Pt[i], dx = (x - q.x) * DIRV[q.d][0] + (y - q.y) * DIRV[q.d][1], off = (x - q.x) * DIRV[q.d][1] - (y - q.y) * DIRV[q.d][0]; if (!off && dx >= 1 && dx <= q.n) return q; } return null; }
    // para las otras construcciones: las zonas, los almacenes y los brazos ocupan su casilla (el piso solo no)
    function at(x, y) { return zone(x, y) || almAt(x, y) || portAt(x, y) ? true : null; }
    function inner(a, x, y) { return x > a.x0 && y > a.y0 && x < a.x0 + a.w - 1 && y < a.y0 + a.h - 1; }
    function edge(a, x, y) { return x >= a.x0 && y >= a.y0 && x < a.x0 + a.w && y < a.y0 + a.h && !inner(a, x, y); }
    function corner(a, x, y) { return (x === a.x0 || x === a.x0 + a.w - 1) && (y === a.y0 || y === a.y0 + a.h - 1); }
    // la casilla de pista afuera de una entrada
    function outside(a, e) { var x = e[0], y = e[1]; if (x === a.x0) return [x - 1, y]; if (x === a.x0 + a.w - 1) return [x + 1, y]; if (y === a.y0) return [x, y - 1]; return [x, y + 1]; }
    function bays(a) { if (a._b) return a._b; var o = []; for (var y = a.y0; y < a.y0 + a.h; y++) for (var x = a.x0; x < a.x0 + a.w; x++) { if (a.ent.some(function (e) { return e[0] === x && e[1] === y; })) continue; o.push(K(x, y)); } a._b = o; return o; } // todas las casillas menos las entradas (las del borde guardan pegadas al muro)
    // cada casilla del almacén guarda hasta BAY cosas mezcladas (como la zona de carga): v = { it: { material: n }, n: total }
    function bayAdd(a, b, k, d) { var v = a.bay[b] || (a.bay[b] = { it: {}, n: 0 }); v.it[k] = (v.it[k] || 0) + d; v.n += d; if (v.it[k] <= 0) delete v.it[k]; if (v.n <= 0) delete a.bay[b]; }
    // qué guarda cada almacén (V0.7.26): a.ok es la lista de materiales permitidos; sin lista guarda de todo
    function almOk(a, k) { return !a.ok || !a.ok.length || a.ok.indexOf(k) >= 0; }
    function almRoom(a, k) { if (a.ph !== 'listo' || !almOk(a, k)) return 0; var n = 0; bays(a).forEach(function (b) { var v = a.bay[b]; n += BAY - (v ? v.n : 0); }); return n; }
    function almPut(a, k) { if (a.ph !== 'listo' || !almOk(a, k)) return false; var B = bays(a), best = null, bs = -1; for (var i = 0; i < B.length; i++) { var v = a.bay[B[i]], n = v ? v.n : 0; if (n >= BAY) continue; var sc = n + (v && v.it[k] ? 1000 : 0); if (sc > bs) { bs = sc; best = B[i]; } } if (!best) return false; bayAdd(a, best, k, 1); return true; } // llena una casilla antes de pasar a otra (primero la que ya tiene ese material)
    // al quitar un almacén se quitan sus cargadores (y vuelve lo que costaron y lo que llevaban)
    function almPorts(a) { var lg = L(); lg.pt = lg.pt.filter(function (q) { if (!(q.x >= a.x0 && q.y >= a.y0 && q.x < a.x0 + a.w && q.y < a.y0 + a.h) || zone(q.x, q.y)) return true; (q.it || []).forEach(function (it) { st().inv[it.k] = (st().inv[it.k] || 0) + 1; }); h.refund(portCost(q.n)); return false; }); zVer++; }
    // ¿este cargador puede elegir qué saca? los rojos del almacén y de los puntos de carga y descarga de helicópteros (como el bloque de descarga)
    function filtOk(q) { return q.io === 'out' && !zone(q.x, q.y) && (!!almAt(q.x, q.y) || !!(h.airKind && h.airKind(q.x, q.y))); }
    function filtBtn(q, label) { return ['🔍 SACA: ' + (q.f ? (h.NAMES[q.f] || q.f).toUpperCase() : 'DE TODO'), function () { if (h.pickRes) h.pickRes('QUÉ SACA · ' + label, q.f || 'hierro', function (k) { q.f = k; if (q.f2 === k) q.f2 = ''; filtTrim(q); h.save(); }); }]; }
    // segundo material del filtro (V0.7.24.1): saca uno y otro por turnos
    function filtBtn2(q, label) { return ['🔍 2º: ' + (q.f2 ? (h.NAMES[q.f2] || q.f2).toUpperCase() : 'NINGUNO'), function () { if (h.pickRes) h.pickRes('SEGUNDO MATERIAL · ' + label, q.f2 || q.f || 'hierro', function (k) { q.f2 = k === q.f ? '' : k; filtTrim(q); h.save(); }); }]; }
    function filtTrim(q) { (q.it || []).forEach(function (it) { if (it.k !== q.f && it.k !== q.f2) st().inv[it.k] = (st().inv[it.k] || 0) + 1; }); q.it = (q.it || []).filter(function (it) { return it.k === q.f || it.k === q.f2; }); }
    function filtNext(q) { if (!q.f2) return q.f || ''; q.ft = !q.ft; return q.ft ? q.f2 : q.f; }
    // saca una unidad del almacén (del casillero más lleno) para el cargador de salida
    function almTake(a, f) { if (a.ph !== 'listo') return null; var best = null, bk = null, bn = 0; for (var b in a.bay) { var v = a.bay[b]; for (var k in v.it) { if (f && k !== f) continue; if (v.it[k] > bn) { bn = v.it[k]; best = b; bk = k; } } } if (!best) return null; bayAdd(a, best, bk, -1); return bk; }
    // VACIAR del dron: una unidad al almacén armado más cercano al núcleo que tenga lugar
    function put(k) { var a = bestAlm(k); return !!(a && almPut(a, k)); }
    // V0.7.27: con varios núcleos centrales, cuentan solo los almacenes de la zona del núcleo activo (h.almHere)
    function here(a) { return !h.almHere || h.almHere(a.x0 + a.w / 2, a.y0 + a.h / 2); }
    function stock(k) { var n = 0; L().al.forEach(function (a) { if (!here(a)) return; for (var b in a.bay) n += a.bay[b].it[k] || 0; }); return n; }
    function take(k, n) { var A = L().al; for (var i = 0; i < A.length && n > 0; i++) for (var b in A[i].bay) { if (!here(A[i])) break; var v = A[i].bay[b], have = v.it[k] || 0; if (!have) continue; var t = Math.min(n, have); bayAdd(A[i], b, k, -t); n -= t; if (n <= 0) break; } return n; }
    function almBack(a) { for (var b in a.bay) for (var k in a.bay[b].it) st().inv[k] = (st().inv[k] || 0) + a.bay[b].it[k]; } // lo guardado vuelve al núcleo

    // ---- caminos: solo por pistas; las casillas con otro camión cuentan como bloqueadas si se pide ----
    function path(sx, sy, goal, avoid, me) {
      var start = K(sx, sy), prev = {}, q = [start], seen = {}; seen[start] = 1;
      while (q.length) {
        var c = q.shift(), p = P(c); if (goal(p[0], p[1])) { var o = []; while (c !== start) { o.unshift(P(c)); c = prev[c]; } return o; }
        for (var d = 0; d < 4; d++) { var nx = p[0] + DIRV[d][0], ny = p[1] + DIRV[d][1], nk = K(nx, ny); if (seen[nk] || !lane(nx, ny)) continue; if (zone(nx, ny) === 'e' && !goal(nx, ny)) continue; if (avoid && resv[nk] && resv[nk] !== me) continue; seen[nk] = 1; prev[nk] = c; q.push(nk); }
        if (q.length > 6000) break;
      }
      return null;
    }
    // estacionamiento: casilla 'e' pegada a la zona de carga (el jugador elige cuáles)
    function isDock(x, y) { if (zone(x, y) !== 'e' || floor(x, y) < 1) return false; for (var d = 0; d < 4; d++) if (zone(x + DIRV[d][0], y + DIRV[d][1]) === 'c') return true; return false; }
    function almGoal(a) { return function (x, y) { return a.ent.some(function (e) { var o = outside(a, e); return o[0] === x && o[1] === y; }); }; }

    // ---- herramientas ----
    function floorWhy(x, y, under) { return h.floorWhy ? h.floorWhy(x, y, under) : ''; } // under: el piso de cemento sí va debajo de muros y puertas
    // casillas del rectángulo: cuántas faltan (sin piso y sin nada que lo impida) y cuánto cuestan
    function rectBox() { if (!rA) return null; var b = rB || rA; return { x0: Math.min(rA.x, b.x), y0: Math.min(rA.y, b.y), x1: Math.max(rA.x, b.x), y1: Math.max(rA.y, b.y) }; }
    var rtC = null;
    function rectTiles() { var r = rectBox(), out = [], skip = 0; if (!r) return { t: out, skip: 0 }; var ck = r.x0 + ',' + r.y0 + ',' + r.x1 + ',' + r.y1; if (rtC && rtC.k === ck + (pisoDk ? 'd' : '') && time - rtC.t < 0.5) return rtC.v; var rc = 0, lgk = L(); for (var y = r.y0; y <= r.y1; y++) for (var x = r.x0; x <= r.x1; x++) { if (floor(x, y) >= 0) { if (!!lgk.dk[K(x, y)] !== pisoDk) rc++; continue; } if (floorWhy(x, y, true)) { skip++; continue; } out.push([x, y]); } rtC = { k: ck + (pisoDk ? 'd' : ''), t: time, v: { t: out, skip: skip, rc: rc } }; return rtC.v; }
    function rectGo() {
      var RT0 = rectTiles(), T = RT0.t, lg = L(), n = 0, bx = rectBox(); if (!T.length && !RT0.rc) { h.toast('En ese rectángulo no queda dónde poner piso.'); return; }
      if (RT0.rc) for (var yy = bx.y0; yy <= bx.y1; yy++) for (var xx = bx.x0; xx <= bx.x1; xx++) { var kr = K(xx, yy); if (lg.f[kr] === undefined) continue; if (pisoDk) lg.dk[kr] = 1; else delete lg.dk[kr]; } // cambiar el color del piso que ya está: gratis
      for (var i = 0; i < T.length; i++) { if (!h.payable(C_PISO)) break; h.pay(C_PISO); var kn = K(T[i][0], T[i][1]); lg.f[kn] = 0; if (pisoDk) lg.dk[kn] = 1; else delete lg.dk[kn]; if (h.clearTile) h.clearTile(T[i][0], T[i][1]); n++; }
      if (!T.length) { rA = rB = null; h.save(); h.toast('Listo: cambié el color de ' + RT0.rc + ' casillas.'); return; }
      rA = rB = null; h.save(); h.toast(n < T.length ? 'Planeé ' + n + ' de ' + T.length + ' casillas: no alcanzan los materiales para el resto.' : 'Piso planeado: ' + n + ' casillas. El dron las arma cuando está cerca.');
    }
    function paintTile(x, y) {
      var lg = L(), k = K(x, y);
      if (tool === 'piso') {
        if (erase) { if (floor(x, y) < 0) return; if (almAt(x, y)) { h.toast('Primero quita el almacén.'); return; } if (truckAt(x, y)) { h.toast('Hay un camión encima.'); return; } ctBack(k); delete lg.f[k]; delete lg.dk[k]; delete lg.z[k]; delete lg.cb[k]; h.refund(C_PISO); return; }
        if (floor(x, y) >= 0) { if (!!lg.dk[k] !== pisoDk) { if (pisoDk) lg.dk[k] = 1; else delete lg.dk[k]; } return; } /* pintar encima con el otro color lo cambia, gratis */ var w = floorWhy(x, y, true); if (w) { h.toast(w); return; } if (!h.payable(C_PISO)) { h.toast('Cada casilla de piso cuesta ' + h.costTxt(C_PISO) + '.'); return; }
        h.pay(C_PISO); lg.f[k] = 0; if (pisoDk) lg.dk[k] = 1; else delete lg.dk[k]; if (h.clearTile) h.clearTile(x, y); return;
      }
      if (tool === 'transito' || tool === 'carga' || tool === 'estac' || tool === 'ctEnv' || tool === 'ctRec') {
        var z = tool === 'transito' ? 't' : tool === 'carga' ? 'c' : tool === 'ctEnv' ? 'k' : tool === 'ctRec' ? 'v' : 'e';
        if (erase) { if (lg.z[k] !== z) return; if (z !== 'c' && truckAt(x, y)) { h.toast('Hay un camión ahí.'); return; } delete lg.z[k]; zVer++; if (z === 'k' || z === 'v') ctBack(k); if (z === 'c') { var cb = lg.cb[k]; if (cb) for (var it in cb) st().inv[it] = (st().inv[it] || 0) + cb[it]; delete lg.cb[k]; lg.pt = lg.pt.filter(function (q) { if (K(q.x, q.y) !== k) return true; h.refund(portCost(q.n)); return false; }); } return; }
        if (lg.z[k] === z) return;
        if (floor(x, y) < 0) { h.toast('Primero pon piso de cemento.'); return; } if (almAt(x, y)) { h.toast('Ahí hay un almacén.'); return; } if (portAt(x, y)) { h.toast('Ahí hay un cargador.'); return; } if (h.indAt && h.indAt(x, y)) { h.toast('Ahí hay una cinta o una construcción.'); return; }
        if (z === 'e') { var nc = false; for (var d5 = 0; d5 < 4; d5++) if (zone(x + DIRV[d5][0], y + DIRV[d5][1]) === 'c') nc = true; if (!nc) { h.toast('El estacionamiento va pegado a la zona de carga.'); return; } }
        if ((lg.z[k] === 'k' || lg.z[k] === 'v') && lg.z[k] !== z) ctBack(k);
        if (lg.z[k] === 'c' && lg.cb[k]) { for (var it2 in lg.cb[k]) st().inv[it2] = (st().inv[it2] || 0) + lg.cb[k][it2]; delete lg.cb[k]; }
        lg.z[k] = z; zVer++;
      }
    }
    // ---------- borrar con el botón rojo (piso, pistas y zonas, cargadores, almacenes y camiones) ----------
    function delAt(x, y) {
      var lg = L(), tr = truckAt(x, y); if (tr) return { k: 'lg', key: 'tr' + tr.id, x: tr.x, y: tr.y, r: tr, t: 'tr' };
      var a = almAt(x, y); if (a) return { k: 'lg', key: 'al' + a.x0 + ',' + a.y0, x: a.x0 + a.w / 2, y: a.y0 + a.h / 2, r: a, t: 'al' };
      var q = portAt(x, y); if (q) return { k: 'lg', key: 'pt' + q.x + ',' + q.y + ',' + q.d, x: x + 0.5, y: y + 0.5, r: q, t: 'pt' };
      if (floor(x, y) >= 0 || lg.z[K(x, y)]) return { k: 'lg', key: 'f' + x + ',' + y, x: x + 0.5, y: y + 0.5, tx: x, ty: y, t: 'f' };
      return null;
    }
    function delDone(d) {
      var lg = L(), i;
      if (d.t === 'tr') { var tr = d.r; i = lg.tr.indexOf(tr); if (i < 0) return ''; release(tr); for (var k in tr.load) st().inv[k] = (st().inv[k] || 0) + tr.load[k]; lg.tr.splice(i, 1); h.refund(C_TRUCK); if (sel === tr) sel = null; return 'el camión'; }
      if (d.t === 'al') { var a = d.r; i = lg.al.indexOf(a); if (i < 0) return ''; almBack(a); h.refund(almCost(a)); almPorts(a); lg.al.splice(i, 1); if (sel === a) sel = null; zVer++; return 'el almacén'; }
      if (d.t === 'pt') { var pq = d.r; i = lg.pt.indexOf(pq); if (i < 0) return ''; (pq.it || []).forEach(function (it) { st().inv[it.k] = (st().inv[it.k] || 0) + 1; }); h.refund(portCost(pq.n)); lg.pt.splice(i, 1); zVer++; if (sel === pq) sel = null; return 'el cargador'; }
      var x = d.tx, y = d.ty, kk = K(x, y); if (almAt(x, y) || truckAt(x, y)) return '';
      var z = lg.z[kk], fl = lg.f[kk];
      if (z === 'k' || z === 'v') ctBack(kk);
      if (z === 'c') { var cb = lg.cb[kk]; if (cb) for (var it in cb) st().inv[it] = (st().inv[it] || 0) + cb[it]; lg.pt = lg.pt.filter(function (q2) { if (K(q2.x, q2.y) !== kk) return true; h.refund(portCost(q2.n)); return false; }); }
      delete lg.z[kk]; delete lg.cb[kk]; if (fl !== undefined) { delete lg.f[kk]; delete lg.dk[kk]; h.refund(C_PISO); } zVer++;
      return fl !== undefined ? (z ? 'la pista y su piso' : 'el piso de cemento') : 'la pista';
    }
    function tap(t, x, y) {
      tool = t;
      if (t === 'piso' && rectOn) { if (!rA || rB) { rA = { x: x, y: y }; rB = null; } else if ((Math.abs(x - rA.x) + 1) * (Math.abs(y - rA.y) + 1) > 2500) h.toast('Muy grande: hasta 50 x 50 casillas por vez.'); else rB = { x: x, y: y }; return; }
      if (t === 'piso' || t === 'transito' || t === 'carga' || t === 'estac' || t === 'ctEnv' || t === 'ctRec') { paintTile(x, y); h.save(); return; }
      if (t === 'puerto') { portTap(x, y); return; }
      if (t === 'camion') { buyTruck(x, y); return; }
      if (t === 'almacen') { almTap(x, y); return; }
    }
    function paint(pt, phase, t) {
      if (t) tool = t; var x = Math.floor(pt.x), y = Math.floor(pt.y);
      if (phase === 'start') { lastPaint = [x, y]; paintTile(x, y); return; }
      if (!lastPaint) return; var a = lastPaint, n = Math.max(Math.abs(x - a[0]), Math.abs(y - a[1]));
      for (var i = 1; i <= n; i++) { var px = Math.round(a[0] + (x - a[0]) * i / n), py = Math.round(a[1] + (y - a[1]) * i / n); paintTile(px, py); }
      lastPaint = [x, y]; if (phase === 'end') { lastPaint = null; h.save(); }
    }
    function wantsPaint(t) { var u = t || tool; if (u === 'piso' && rectOn) return false; return u === 'piso' || u === 'transito' || u === 'carga' || u === 'estac' || u === 'ctEnv' || u === 'ctRec'; }

    // ---- cargador de metal: 1) toca la casilla de la zona de carga del borde, 2) toca hacia afuera (2 a 6 casillas), 3) entrada o salida ----
    function portWhy(q) {
      var z0 = zone(q.x, q.y), a0 = almAt(q.x, q.y), k0 = !z0 && !a0 && h.airKind ? h.airKind(q.x, q.y) : ''; if (z0 !== 'c' && z0 !== 'k' && z0 !== 'v' && !a0 && !k0) return 'Empieza en una casilla de la zona de carga, de containers, del borde de un almacén o de un punto de carga o descarga de helicópteros.';
      var o = portEnd(q, 1), oz = zone(o[0], o[1]); if (k0) { if (h.airSame(q.x, q.y, o[0], o[1])) return 'Tiene que salir hacia afuera del punto, no hacia adentro.'; }
      else if (a0) { if (almAt(o[0], o[1]) === a0) return 'Tiene que salir hacia afuera del almacén, no hacia adentro.'; if (a0.ent.some(function (e) { return e[0] === q.x && e[1] === q.y; })) return 'Esa casilla es una entrada de camiones: elige otra del borde.'; }
      else if (oz === 'c' || oz === 'e' || oz === z0) return 'Tiene que salir hacia afuera de la zona, no hacia adentro.';
      if (q.n < PORT_MIN) return 'Al menos ' + PORT_MIN + ' casillas hacia afuera.'; if (q.n > PORT_MAX) return 'Hasta ' + PORT_MAX + ' casillas hacia afuera.';
      if (L().pt.some(function (r) { return r.x === q.x && r.y === q.y && r.d === q.d; })) return 'Esa casilla ya tiene un cargador para ese lado.';
      for (var i = 1; i <= q.n; i++) { var e = portEnd(q, i), w = floorWhy(e[0], e[1]); if (w) return w; if (zone(e[0], e[1])) return 'Choca con una pista o una zona.'; if (almAt(e[0], e[1])) return 'Choca con un almacén.'; if (h.airKind && h.airKind(e[0], e[1])) return 'Choca con un punto de carga o descarga.'; if (portAt(e[0], e[1])) return 'Choca con otro cargador.'; if (h.indAt && h.indAt(e[0], e[1])) return 'Choca con una cinta o una construcción.'; }
      return '';
    }
    function portTap(x, y) {
      if (!pPend || pPend.n || (x === pPend.x && y === pPend.y)) { var z1 = zone(x, y), a1 = almAt(x, y), k1 = !z1 && !a1 && h.airKind ? h.airKind(x, y) : ''; if (z1 !== 'c' && z1 !== 'k' && z1 !== 'v' && !(a1 && edge(a1, x, y)) && !k1) { h.toast('Toca una casilla del borde de la zona de carga, de un patio de containers, de un almacén o de un punto de carga o descarga.'); return; } pPend = { x: x, y: y, io: k1 ? (k1 === 'dp' ? 'out' : 'in') : pPend ? pPend.io : (a1 ? 'out' : 'in') }; return; }
      var dx = x - pPend.x, dy = y - pPend.y; if (dx && dy) { h.toast('Toca en línea recta desde la casilla elegida.'); return; }
      pPend.d = dx > 0 ? 0 : dy > 0 ? 1 : dx < 0 ? 2 : 3; pPend.n = Math.abs(dx + dy); pPend.why = portWhy(pPend);
    }
    function portConfirm() {
      var q = pPend; if (!q || !q.n) return; q.why = portWhy(q); if (q.why) { h.toast(q.why); return; } var c = portCost(q.n); if (!h.payable(c)) { h.toast('El cargador cuesta ' + h.costTxt(c) + '.'); return; }
      h.pay(c); zVer++; var nq = { id: 'p' + Date.now().toString(36).slice(-6), x: q.x, y: q.y, d: q.d, n: q.n, io: q.io, p: 0, it: [] }; if (filtOk(nq)) { nq.f = q.f || ''; if (q.f2) nq.f2 = q.f2; } L().pt.push(nq); pPend = null; sel = nq; h.save();
      h.toast('Cargador en obra: acerca el dron para que lo arme.');
    }

    // ---- almacén en pasos: 1) área, 2) entradas, 3) obra ----
    function almWhy(r) {
      if (r.w < ALM_MIN || r.h < ALM_MIN) return 'Muy chico: al menos ' + ALM_MIN + ' x ' + ALM_MIN + '.';
      if (r.w > ALM_MAX || r.h > ALM_MAX) return 'Muy grande: hasta ' + ALM_MAX + ' x ' + ALM_MAX + '.';
      for (var y = r.y0; y < r.y0 + r.h; y++) for (var x = r.x0; x < r.x0 + r.w; x++) { if (floor(x, y) < 0) return 'Todo el almacén va sobre piso de cemento.'; if (zone(x, y)) return 'Hay una pista o una zona de carga adentro.'; if (almAt(x, y)) return 'Choca con otro almacén.'; if (h.indAt && h.indAt(x, y)) return 'Hay una cinta o una construcción adentro.'; }
      return '';
    }
    function almTap(x, y) {
      if (aPend && aPend.ph === 'entradas') {
        var a = aPend; if (!edge(a, x, y)) { h.toast('Las entradas van en el borde del almacén.'); return; } if (corner(a, x, y)) { h.toast('Las esquinas no pueden ser entradas.'); return; }
        var i = a.ent.findIndex(function (e) { return e[0] === x && e[1] === y; }); if (i >= 0) { a.ent.splice(i, 1); return; }
        var o = outside(a, [x, y]); if (!lane(o[0], o[1]) && zone(o[0], o[1]) !== 't') { h.toast('Afuera de la entrada tiene que haber una pista de tránsito para los camiones.'); return; }
        a.ent.push([x, y]); return;
      }
      if (!aPend || aPend.b) { aPend = { a: [x, y] }; return; }
      var r = { x0: Math.min(aPend.a[0], x), y0: Math.min(aPend.a[1], y), w: Math.abs(aPend.a[0] - x) + 1, h: Math.abs(aPend.a[1] - y) + 1 };
      aPend.b = [x, y]; aPend.r = r; aPend.why = almWhy(r);
    }
    function almArea() { if (!aPend || !aPend.r || aPend.why) return; var r = aPend.r; aPend = { ph: 'entradas', x0: r.x0, y0: r.y0, w: r.w, h: r.h, ent: [] }; }
    function almConfirm() {
      var a = aPend; if (!a || a.ph !== 'entradas' || !a.ent.length) return; var c = almCost(a); if (!h.payable(c)) { h.toast('El almacén cuesta ' + h.costTxt(c) + '.'); return; }
      var w = almWhy(a); if (w) { h.toast(w); return; }
      h.pay(c); L().al.push({ id: 'a' + Date.now().toString(36).slice(-6), x0: a.x0, y0: a.y0, w: a.w, h: a.h, ent: a.ent, ph: 'obra', p: 0, bay: {} }); aPend = null; tool = null; h.save();
      h.toast('Almacén en obra: acerca el dron para que lo arme (muro, portones y casilleros).');
    }

    // ---- camiones ----
    function buyTruck(x, y) {
      var lg = L(), mx = TRUCK_MAX[h.lv()] || 8;
      if (lg.tr.length >= mx) { h.toast('Con el núcleo en nivel ' + h.lv() + ' puedes tener ' + mx + ' camiones.'); return; }
      if (!isDock(x, y)) { h.toast('Toca un estacionamiento (pegado a la zona de carga): ahí espera el camión.'); return; }
      if (truckAt(x, y) || resv[K(x, y)]) { h.toast('Ya hay un camión ahí.'); return; }
      if (!h.payable(C_TRUCK)) { h.toast('El camión cuesta ' + h.costTxt(C_TRUCK) + '.'); return; }
      h.pay(C_TRUCK); var t = { id: 't' + Date.now().toString(36).slice(-6), x: x + 0.5, y: y + 0.5, a: 0, home: K(x, y), ph: 'espera', load: {}, path: null, w: 0, col: truckCol(x, y) };
      lg.tr.push(t); resv[K(x, y)] = t.id; sel = t; h.save(); h.toast('Camión listo: espera en la zona de carga a que llegue algo.');
    }
    function truckCol(x, y) { var b = h.biome ? h.biome(x, y) : ''; return TRUCK_COL[b] || 'N'; }
    function tTile(t) { return [Math.floor(t.x), Math.floor(t.y)]; }
    function release(t) { for (var k in resv) if (resv[k] === t.id) delete resv[k]; }
    function goTo(t, goal, why) {
      var c = tTile(t), p = path(c[0], c[1], goal, false, t.id);
      if (!p) { t.why = why; t.path = null; return false; }
      t.path = p; t.why = ''; t.w = 0; return true;
    }
    // avanza por su camino; antes de entrar a la próxima casilla la reserva (si la tiene otro camión, espera)
    function drive(t, dt) {
      if (t.hold > 0) { t.hold -= dt; if (t.hold <= 0 && t.goal) { var c0 = tTile(t), p0 = path(c0[0], c0[1], t.goal, false, t.id); if (p0) t.path = p0; } return false; }
      if (!t.path || !t.path.length) return true;
      var n = t.path[0], nk = K(n[0], n[1]), cx = n[0] + 0.5, cy = n[1] + 0.5;
      if (resv[nk] && resv[nk] !== t.id) {
        t.w += dt; t.wait = 1;
        // esperando mucho: busca otro camino que esquive a los otros camiones; si no hay, el de menor prioridad se hace a un lado
        if (t.w > 1.5) { var c = tTile(t), goal = t.goal; var p2 = goal && path(c[0], c[1], goal, true, t.id); if (p2 && p2.length) { t.path = p2; t.w = 0; } else if (t.w > 2.5 && t.id > resv[nk]) { var oth = null; L().tr.forEach(function (o) { if (o.id === resv[nk]) oth = o; }); var op = {}; if (oth) { (oth.path || []).forEach(function (q) { op[K(q[0], q[1])] = 1; }); if (oth.home) op[oth.home] = 1; }
          // se hace a un lado: mejor a una casilla que el otro no vaya a usar (un estacionamiento libre o una pista de costado), y espera ahí a que pase
          var pk = path(c[0], c[1], function (x, y) { var kk = K(x, y); return !op[kk] && !resv[kk]; }, true, t.id);
          if (pk && pk.length && pk.length <= 10) { var en = pk[pk.length - 1]; t.path = pk.concat(goal ? (path(en[0], en[1], goal, false, t.id) || []) : []); t.side = K(en[0], en[1]); t.w = 0; } } }
        return false;
      }
      t.wait = 0; resv[nk] = t.id;
      var dx = cx - t.x, dy = cy - t.y, d2 = Math.hypot(dx, dy), s = SPD * dt * ((t.fu === undefined || t.fu > 0) ? 1 : SLOW);
      if (d2 > 0.01) { var ta = Math.atan2(dy, dx), da = ((ta - t.a + Math.PI * 3) % (Math.PI * 2)) - Math.PI; t.a += da * Math.min(1, dt * 10); }
      if (d2 <= s) { var old = t.cur || K(Math.floor(t.x - (cx - t.x) * 2), Math.floor(t.y - (cy - t.y) * 2)); t.x = cx; t.y = cy; if (old !== nk && resv[old] === t.id) delete resv[old]; t.cur = nk; t.path.shift(); if (t.side === nk) { t.side = null; t.hold = 2.2; return false; } return !t.path.length; }
      t.x += dx / d2 * s; t.y += dy / d2 * s; return false;
    }
    function bestAlm(k) { var A = L().al, best = null, bd = 1e9; for (var i = 0; i < A.length; i++) { var a = A[i]; if (almRoom(a, k) < 1 || !here(a)) continue; var co = st().core || { x: a.x0, y: a.y0 }, d = Math.hypot(a.x0 - co.x, a.y0 - co.y); if (d < bd) { bd = d; best = a; } } return best; }
    function mainItem(t) { var b = null, bn = 0; for (var k in t.load) if (t.load[k] > bn) { bn = t.load[k]; b = k; } return b; }
    // V0.7.28: en COMANDO se le puede fijar un almacén al camión (si no, elige solo el más cercano con lugar)
    function almNo(a) { return L().al.indexOf(a) + 1; }
    function truckAlm(t, k) { if (t.fa) { var A = L().al.filter(function (x) { return x.id === t.fa; })[0]; if (!A) { delete t.fa; return bestAlm(k); } if (almRoom(A, k) < 1 || !here(A)) { t.why = 'Su almacén (Almacén ' + almNo(A) + ') no tiene lugar para ' + h.NAMES[k].toLowerCase() + ': espera.'; return null; } return A; } return bestAlm(k); }
    var pickT = null;
    function cmdTap(x, y) { var lg = L();
      if (pickT) { var t = pickT.t; if (lg.tr.indexOf(t) < 0) { pickT = null; return false; }
        if (pickT.k === 'home') { if (!isDock(x, y)) { h.toast('Toca una casilla de estacionamiento pegada a una zona de carga.'); return true; } var kk = K(x, y), ow = lg.tr.filter(function (o) { return o !== t && o.home === kk; })[0]; if (ow) { h.toast('Ahí se estaciona otro camión.'); return true; }
          t.home = kk; t.col = null; if (t.ph === 'espera' || t.ph === 'cargar' || t.ph === 'volver') { t.ph = 'volver'; t.goal = function (x2, y2) { return K(x2, y2) === t.home; }; goTo(t, t.goal, 'No hay pista hasta su nuevo estacionamiento.'); } pickT = null; sel = t; h.save(); h.toast('Listo: ese es su estacionamiento.'); return true; }
        var a = almAt(x, y); if (!a) { h.toast('Toca uno de tus almacenes.'); return true; } t.fa = a.id; pickT = null; sel = t; h.save(); h.toast('Listo: lleva la carga al Almacén ' + almNo(a) + '.'); return true; }
      var tr = truckAt(x, y); if (tr) { sel = tr; return true; } if (sel && lg.tr.indexOf(sel) >= 0) sel = null; return false; }
    function drawRoute() { var t = sel, lg = L(); if (!t || lg.tr.indexOf(t) < 0) return; var hi = h.high, hp = P(t.home), A = t.fa ? lg.al.filter(function (x) { return x.id === t.fa; })[0] : null;
      quad(hi, hp[0] + 0.5, hp[1] + 0.5, 1.4, 1.4, 0, null, 0.4, 1, 0.5, 0.85, 5);
      if (A) { var ax = A.x0 + A.w / 2, ay = A.y0 + A.h / 2; h.outline({ x0: A.x0, y0: A.y0, w: A.w, h: A.h }, [1, 0.6, 0.25]); var L2 = Math.hypot(ax - hp[0], ay - hp[1]), n = Math.max(1, Math.floor(L2 / 1.6)); for (var j = 0; j < n; j += 2) { var t0 = j / n, t1 = Math.min(1, (j + 1) / n); h.seg(hi, hp[0] + 0.5 + (ax - hp[0] - 0.5) * t0, hp[1] + 0.5 + (ay - hp[1] - 0.5) * t0, hp[0] + 0.5 + (ax - hp[0] - 0.5) * t1, hp[1] + 0.5 + (ay - hp[1] - 0.5) * t1, 0.08, null, 0.45, 0.85, 1, 0.6, 2); } }
      if (t.path && t.path.length) { var px = t.x, py = t.y; t.path.forEach(function (q) { h.seg(hi, px, py, q[0] + 0.5, q[1] + 0.5, 0.08, null, 1, 0.85, 0.3, 0.8, 2); px = q[0] + 0.5; py = q[1] + 0.5; }); } }
    function updTruck(t, dt) {
      var lg = L(), c = tTile(t), ck = K(c[0], c[1]); if (!t.cur) t.cur = ck; if (!resv[ck]) resv[ck] = t.id;
      // su estacionamiento ya no está: busca otro libre
      if (t.ph !== 'ir' && t.ph !== 'descargar') { var hp = P(t.home); if (!isDock(hp[0], hp[1])) { t.hT = (t.hT || 0) - dt; if (t.hT <= 0) { t.hT = 1;
        var used = {}; lg.tr.forEach(function (o) { if (o !== t) used[o.home] = 1; }); var p0 = path(c[0], c[1], function (x, y) { return isDock(x, y) && !used[K(x, y)]; }, false, t.id);
        if (p0) { var en = p0.length ? p0[p0.length - 1] : c; t.home = K(en[0], en[1]); t.ph = 'volver'; t.goal = function (x, y) { return K(x, y) === t.home; }; t.path = p0; t.why = ''; } else t.why = 'No hay estacionamiento libre: pinta uno pegado a la zona de carga.'; } return; } }
      // a cargar gasolina: vacío, con poca, y hay una estación con gasolina y un surtidor libre en una pista
      if (t.ph === 'espera' && !sum(t.load) && (t.fu === undefined ? 1 : t.fu) < FUEL_LOW && h.stations) { /* antes el reloj solo corría mientras esperaba vacío (un instante): tras una búsqueda fallida casi nunca volvía a buscar */ if (time - (t.gLast === undefined ? -9 : t.gLast) >= 2) { t.gLast = time; t.gNo = 1;
        var S = h.stations().filter(function (o) { return o.g.L > 0.3 && lane(o.x, o.y) && (!resv[K(o.x, o.y)] || resv[K(o.x, o.y)] === t.id); });
        if (S.length) { var gp = path(c[0], c[1], function (x, y) { return S.some(function (o) { return o.x === x && o.y === y; }); }, false, t.id); if (gp && gp.length) { var en = gp[gp.length - 1]; t.gs = K(en[0], en[1]); t.path = gp; t.goal = function (x, y) { return K(x, y) === t.gs; }; t.ph = 'gas'; t.why = ''; t.gNo = 0; return; } } } }
      if (t.ph === 'gas') { if (drive(t, dt)) { t.ph = 'llenar'; } return; }
      if (t.ph === 'llenar') { var here = h.stations ? h.stations().filter(function (o) { return K(o.x, o.y) === ck; })[0] : null, fu0 = t.fu === undefined ? 1 : t.fu;
        if (here && fu0 < 1) { var got = h.refuel(here.g, Math.min((1 - fu0) * TANK_L, FILL_LS * dt)); t.fu = Math.min(1, fu0 + got / TANK_L); if (got > 0.0001) return; }
        t.ph = 'volver'; t.goal = function (x, y) { return K(x, y) === t.home; }; goTo(t, t.goal, 'No hay pista de vuelta a su estacionamiento.'); return; }
      if (t.ph === 'espera' || t.ph === 'cargar') {
        if (K(c[0], c[1]) !== t.home) { t.ph = 'volver'; t.goal = function (x, y) { return K(x, y) === t.home; }; goTo(t, t.goal, 'No hay pista de vuelta a su zona de carga.'); return; }
        // carga de a uno lo que haya en toda la zona de carga de su nave y en las zonas de carga cercanas (las más cercanas primero)
        t.lt = (t.lt || 0) + dt; var n = sum(t.load);
        if (t.lt > 0.15 && n < TRUCK_CAP) { t.lt = 0; var src = loadTiles(t, c); for (var si = 0; si < src.length; si++) { var cb = lg.cb[src[si]]; if (!cb) continue; for (var k in cb) { if (cb[k] > 0) { cb[k]--; if (!cb[k]) delete cb[k]; t.load[k] = (t.load[k] || 0) + 1; t.ph = 'cargar'; t.idle = 0; return; } } } }
        t.idle = (t.idle || 0) + dt;
        // sale lleno, o con algo cuando no llega más; antes mira que el camino esté libre de otros camiones
        if (n > 0 && (n >= TRUCK_CAP || t.idle > 3)) {
          var k2 = mainItem(t), a = truckAlm(t, k2); if (!a) { if (!t.fa) t.why = 'No hay almacén listo con espacio para ' + h.NAMES[k2].toLowerCase() + '.'; return; }
          var g = almGoal(a), p = path(c[0], c[1], g, false, t.id); if (!p) { t.why = 'No hay pista desde la zona de carga hasta el almacén.'; return; }
          var free = p.slice(0, 3).every(function (q) { var qk = K(q[0], q[1]); return !resv[qk] || resv[qk] === t.id; }); if (!free) { t.why = 'Espera a que pase otro camión.'; return; }
          t.path = p; t.goal = g; t.al = a.id; t.ph = 'ir'; t.why = ''; t.fu = Math.max(0, (t.fu === undefined ? 1 : t.fu) - FUEL_TRIP); t.w = 0;
        }
        return;
      }
      if (t.ph === 'ir') { if (drive(t, dt)) { t.ph = 'descargar'; t.lt = 0; } return; }
      if (t.ph === 'descargar') {
        var A = lg.al.filter(function (x) { return x.id === t.al; })[0]; t.lt = (t.lt || 0) + dt;
        if (A && t.lt > 0.12) { t.lt = 0; var k3 = mainItem(t); if (k3 && almPut(A, k3)) { t.load[k3]--; if (!t.load[k3]) delete t.load[k3]; return; }
          // no cabe lo principal: prueba con lo demás que lleva; si nada cabe, busca otro almacén y si no hay, vuelve a su estacionamiento (antes se quedaba quieto en la entrada para siempre)
          for (var k5 in t.load) if (t.load[k5] > 0 && almPut(A, k5)) { t.load[k5]--; if (!t.load[k5]) delete t.load[k5]; return; }
          if (k3) { var a2 = t.fa ? null : bestAlm(k3); if (a2 && a2 !== A) { t.al = a2.id; t.goal = almGoal(a2); t.ph = 'ir'; goTo(t, t.goal, 'No hay pista hasta otro almacén.'); return; }
            t.why = 'El almacén está lleno: volvió con ' + sum(t.load) + ' y sale cuando haya lugar.'; t.ph = 'volver'; t.goal = function (x, y) { return K(x, y) === t.home; }; goTo(t, t.goal, 'No hay pista de vuelta a la zona de carga.'); return; } }
        if (!sum(t.load) || !A) { t.ph = 'volver'; t.goal = function (x, y) { return K(x, y) === t.home; }; goTo(t, t.goal, 'No hay pista de vuelta a la zona de carga.'); }
        return;
      }
      if (t.ph === 'volver') { if (!t.path) { if (t.goal) goTo(t, t.goal, t.why || 'Sin camino.'); return; } if (drive(t, dt)) { t.ph = 'espera'; t.idle = 0; } }
    }

    // de dónde saca carga un camión estacionado: toda la zona de carga de su nave más las casillas de carga a 8 o menos de su estacionamiento
    function loadTiles(t, c) {
      var B = bay(), key = t.home + '|' + B.v + '|' + Math.floor(B.t); if (t.ltK === key && t.ltL) return t.ltL;
      var set = {}, out = [], ci = B.tiles[t.home]; if (ci !== undefined) B.comps[ci].c.forEach(function (k) { set[k] = 1; });
      var lg = L(); for (var k in lg.z) { if (lg.z[k] !== 'c' || set[k]) continue; var p = P(k); if (Math.abs(p[0] - c[0]) + Math.abs(p[1] - c[1]) <= 8 && floor(p[0], p[1]) >= 1) set[k] = 1; }
      for (var k2 in set) out.push(k2); out.sort(function (a, b) { var pa = P(a), pb = P(b); return (Math.abs(pa[0] - c[0]) + Math.abs(pa[1] - c[1])) - (Math.abs(pb[0] - c[0]) + Math.abs(pb[1] - c[1])); });
      t.ltK = key; t.ltL = out; return out;
    }
    // ---- nave de carga: cada grupo de casillas pegadas de carga y estacionamiento es un edificio ----
    var bc = { lg: null, v: -1, t: -9 };
    function bay() {
      var lg = L(); if (bc.lg === lg && bc.v === zVer && time - bc.t < 1) return bc;
      var tiles = {}, comps = [], k, i, d;
      for (k in lg.z) { if (tiles[k] !== undefined) continue; var p0 = P(k); if (!isB(p0[0], p0[1])) continue;
        var cp = { id: 'b' + k, keys: [], c: [], e: [], x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9, ed: [], vt: {} }, q = [k]; tiles[k] = comps.length;
        while (q.length) { var c = q.pop(), p = P(c); cp.keys.push(c); (zone(p[0], p[1]) === 'c' ? cp.c : cp.e).push(c); cp.x0 = Math.min(cp.x0, p[0]); cp.y0 = Math.min(cp.y0, p[1]); cp.x1 = Math.max(cp.x1, p[0]); cp.y1 = Math.max(cp.y1, p[1]);
          for (d = 0; d < 4; d++) { var nk = K(p[0] + DIRV[d][0], p[1] + DIRV[d][1]); if (tiles[nk] === undefined && isB(p[0] + DIRV[d][0], p[1] + DIRV[d][1])) { tiles[nk] = comps.length; q.push(nk); } } }
        comps.push(cp); }
      // bordes: muro, portón (estacionamiento hacia una pista), boca (sale un cargador), murete (entre carga y estacionamiento), línea blanca (entre estacionamientos)
      comps.forEach(function (cp) {
        var tr = null, bl = null;
        cp.keys.forEach(function (key) { var p = P(key), x = p[0], y = p[1], z = zone(x, y);
          if (!tr || x - y > tr[0] - tr[1]) tr = p; if (!bl || x - y < bl[0] - bl[1]) bl = p;
          for (var d = 0; d < 4; d++) { var nx = x + DIRV[d][0], ny = y + DIRV[d][1], nz = isB(nx, ny) ? zone(nx, ny) : '', ty = null;
            if (nz) { if (z === 'c' && nz === 'e') ty = 'div'; else if (z === 'e' && nz === 'e' && d < 2) ty = 'lin'; }
            else if (z === 'e' && zone(nx, ny) === 't' && floor(nx, ny) >= 1) ty = 'gate';
            else ty = z === 'c' && lg.pt.some(function (q) { return q.x === x && q.y === y && q.d === d; }) ? 'boca' : 'wall';
            if (!ty) continue; var e = { x: x, y: y, d: d, ty: ty, h: d === 1 || d === 3, ex: x + 0.5 + DIRV[d][0] * 0.5, ey: y + 0.5 + DIRV[d][1] * 0.5 }; cp.ed.push(e);
            if (ty === 'lin') continue; var va = e.h ? [x, e.ey] : [e.ex, y], vb = e.h ? [x + 1, e.ey] : [e.ex, y + 1];
            [va, vb].forEach(function (v) { var vk = v[0] + ',' + v[1], o = cp.vt[vk] || (cp.vt[vk] = { x: v[0], y: v[1], h: 0, v: 0, g: 0, dv: 0 }); if (ty === 'div') o.dv++; else { if (e.h) o.h++; else o.v++; if (ty === 'gate') o.g++; } }); } });
        cp.tr = tr; cp.bl = bl; });
      bc = { lg: lg, v: zVer, t: time, tiles: tiles, comps: comps }; return bc;
    }
    function compCTiles(q) { var B = bay(), ci = B.tiles[K(q.x, q.y)]; return ci === undefined ? [K(q.x, q.y)] : B.comps[ci].c; }
    // el cargador mueve de a uno: entrada = de la punta a la nave; salida = de la nave a la punta y a lo que haya después
    function updPort(q, dt) {
      var it = q.it || (q.it = []), lg = L();
      for (var m = 0; m < it.length; m++) { var lim = m === 0 ? q.n : it[m - 1].p - PORT_GAP; it[m].p = Math.min(lim, it[m].p + PORT_SP * dt); }
      var zq = zone(q.x, q.y), aq = zq ? null : almAt(q.x, q.y), kq = !zq && !aq && h.airKind ? h.airKind(q.x, q.y) : '';
      if (kq) { // punto de carga o descarga de helicópteros: verde mete en las cajas, rojo (descargador) saca de las cajas a la cinta de la punta
        if (q.io === 'in') { if (it.length && it[0].p >= q.n && h.airPut(q.x, q.y, it[0].k)) it.shift(); return; }
        if (it.length && it[0].p >= q.n) { var ek = portEnd(q, q.n + 1); if (h.accept && h.accept(ek[0], ek[1], it[0].k, q.d)) it.shift(); }
        q.tm = (q.tm || 0) + dt; if (q.tm > 0.3 && it.length < q.n * 2 && (!it.length || it[it.length - 1].p > PORT_GAP)) { q.tm = 0; var kt = h.airTake(q.x, q.y, filtNext(q)) || (q.f2 ? h.airTake(q.x, q.y, q.ft ? q.f : q.f2) : null); if (kt) it.push({ k: kt, p: 0 }); }
        return; }
      if (aq) { // almacén: entrada guarda lo que llega; salida (descargador) saca lo que hay guardado y lo deja en la cinta de la punta
        if (q.io === 'in') { if (it.length && it[0].p >= q.n && almRoom(aq, it[0].k) > 0 && almPut(aq, it[0].k)) it.shift(); return; }
        if (it.length && it[0].p >= q.n) { var ea = portEnd(q, q.n + 1); if (h.accept && h.accept(ea[0], ea[1], it[0].k, q.d)) it.shift(); }
        q.tm = (q.tm || 0) + dt; if (q.tm > 0.3 && it.length < q.n * 2 && (!it.length || it[it.length - 1].p > PORT_GAP)) { q.tm = 0; var ka = almTake(aq, filtNext(q)) || (q.f2 ? almTake(aq, q.ft ? q.f : q.f2) : null); if (ka) it.push({ k: ka, p: 0 }); }
        return; }
      if (zq === 'k' || zq === 'v') { // containers: entrada llena el container más lleno que no esté completo; salida saca de cualquiera
        if (q.io === 'in') { if (it.length && it[0].p >= q.n) { var bk = null, bnk = -1; zoneComp(q.x, q.y).forEach(function (ck) { var c = lg.ct[ck], n = ctN(c); if (n >= CT_CAP || (c && c.go)) return; if (n > bnk) { bnk = n; bk = ck; } }); if (bk) { var cc = lg.ct[bk] || (lg.ct[bk] = ctNew()); cc.it[it[0].k] = (cc.it[it[0].k] || 0) + 1; it.shift(); } } }
        else { if (it.length && it[0].p >= q.n) { var e2 = portEnd(q, q.n + 1); if (h.accept && h.accept(e2[0], e2[1], it[0].k, q.d)) it.shift(); }
          q.tm = (q.tm || 0) + dt; if (q.tm > 0.3 && it.length < q.n * 2 && (!it.length || it[it.length - 1].p > PORT_GAP)) { q.tm = 0; var Z2 = zoneComp(q.x, q.y); q.rr = ((q.rr || 0) + 1) % Math.max(1, Z2.length);
            for (var j2 = 0; j2 < Z2.length; j2++) { var ck3 = Z2[(q.rr + j2) % Z2.length], c3 = lg.ct[ck3]; if (!c3 || c3.go) continue; for (var k3 in c3.it) if (c3.it[k3] > 0) { c3.it[k3]--; if (!c3.it[k3]) delete c3.it[k3]; if (!ctN(c3) && zq === 'v') delete lg.ct[ck3]; it.push({ k: k3, p: 0 }); return; } } } }
        return; }
      if (q.io === 'in') {
        if (it.length && it[0].p >= q.n) { var best = null, bn = -1e9, ik = it[0].k; compCTiles(q).forEach(function (ck) { var cbx = lg.cb[ck] || {}, n = sum(cbx); if (n >= CARGA_CAP) return; var sc = n; if (sc > bn) { bn = sc; best = ck; } }); /* llena una casilla entera (mezclando materiales) antes de pasar a la siguiente */ if (best) { var cb = lg.cb[best] || (lg.cb[best] = {}); cb[it[0].k] = (cb[it[0].k] || 0) + 1; it.shift(); } }
      } else {
        if (it.length && it[0].p >= q.n) { var e = portEnd(q, q.n + 1); if (h.accept && h.accept(e[0], e[1], it[0].k, q.d)) it.shift(); }
        q.tm = (q.tm || 0) + dt;
        if (q.tm > 0.3 && it.length < q.n * 2 && (!it.length || it[it.length - 1].p > PORT_GAP)) { q.tm = 0; var T2 = compCTiles(q); q.rr = ((q.rr || 0) + 1) % Math.max(1, T2.length);
          for (var j = 0; j < T2.length; j++) { var ck2 = T2[(q.rr + j) % T2.length], cb2 = lg.cb[ck2]; if (!cb2) continue; for (var kk in cb2) if (cb2[kk] > 0) { cb2[kk]--; if (!cb2[kk]) delete cb2[kk]; it.push({ k: kk, p: 0 }); return; } } }
      }
    }

    // ---- cada cuadro ----
    // casillas con piso o almacén: ahí no crecen arbustos, flores ni árboles (se limpian al cargar la partida)
    function covered() { var lg = L(), o = Object.keys(lg.f).map(P); lg.al.forEach(function (a) { for (var y = a.y0; y < a.y0 + a.h; y++) for (var x = a.x0; x < a.x0 + a.w; x++) o.push([x, y]); }); return o; }
    // mientras no estabas: los cargadores siguen moviendo cosas (los camiones esperan a que vuelvas)
    function sim(dt) { time += dt; L().pt.forEach(function (q) { if (q.p >= 1) updPort(q, dt); }); }
    function update(dt, AM, ctx) {
      time += dt; var lg = L(), pos = h.pos(), R = h.BUILD_RANGE, n = 0;
      // el dron arma el piso y los almacenes que tiene cerca
      bT += dt;
      if (bT > 0.08) { bT = 0; for (var k in lg.f) { if (lg.f[k] >= 1) continue; var p = P(k); if (Math.hypot(p[0] + 0.5 - pos.x, p[1] + 0.5 - pos.y) > R) continue; lg.f[k] = 1; zVer++; if (h.beam) h.beam(p[0] + 0.5, p[1] + 0.5); if (++n >= 2) break; } }
      lg.al.forEach(function (a) { if (a.ph !== 'obra') return; var cx = a.x0 + a.w / 2, cy = a.y0 + a.h / 2; if (Math.hypot(cx - pos.x, cy - pos.y) > R + a.w / 2) return; a.p = Math.min(1, a.p + dt * (globalThis.__exBM || 1) / (6 + a.w * a.h * 0.15)); if (Math.random() < 0.15 && h.beam) h.beam(a.x0 + Math.random() * a.w, a.y0 + Math.random() * a.h); if (a.p >= 1) { a.ph = 'listo'; h.toast('Almacén listo: ' + bays(a).length + ' casilleros de ' + BAY + '.'); h.save(); } });
      lg.tr.forEach(function (t) { updTruck(t, dt); });
      lg.pt.forEach(function (q) { if (q.p < 1) { if (Math.hypot(q.x + 0.5 - pos.x, q.y + 0.5 - pos.y) < R + q.n) { q.p = Math.min(1, q.p + dt * (globalThis.__exBM || 1) / (2 + q.n * 0.5)); if (Math.random() < 0.2 && h.beam) { var e = portEnd(q, 1 + Math.floor(Math.random() * q.n)); h.beam(e[0] + 0.5, e[1] + 0.5); } if (q.p >= 1) { h.toast('Cargador listo.'); h.save(); } } } else updPort(q, dt); });
      draw(AM, ctx);
    }
    // un container visto desde arriba (sprite gris teñido del color del container) con el símbolo de lo que más lleva y una barra de cuánto tiene
    function drawCont(lo, AM, c, x, y, sc, ang, al) { if (!c || c.go) return; var col = CT_COL[c.c] || CT_COL[0], n = ctN(c), a = al === undefined ? 1 : al;
      quad(lo, x + 0.05 * sc, y + 0.07 * sc, sc * 1.02, sc * 1.02, ang, AM.sombraCt || AM.sombra, 0, 0, 0, 0.3 * a, 0);
      quad(lo, x, y, sc, sc, ang, AM.contenedor, col[0], col[1], col[2], a, 0);
      if (n > 0) { var mk = Object.keys(c.it).reduce(function (m2, it) { return c.it[it] > (c.it[m2] || 0) ? it : m2; }); h.itemQ(lo, AM, mk, x, y, 0.22 * sc, ang);
        var ca = Math.cos(ang), sa = Math.sin(ang), bw = 0.7 * sc, bx = x - sa * 0.2 * sc, by = y + ca * 0.2 * sc; quad(lo, bx, by, ang ? 0.06 * sc : bw, ang ? bw : 0.06 * sc, 0, null, 0.1, 0.1, 0.1, 0.7 * a, 3);
        var fr = n / CT_CAP, fw = bw * fr; quad(lo, bx - (ang ? 0 : (bw - fw) / 2), by - (ang ? (bw - fw) / 2 : 0), ang ? 0.06 * sc : fw, ang ? fw : 0.06 * sc, 0, null, fr >= 1 ? 0.4 : 1, fr >= 1 ? 1 : 0.85, fr >= 1 ? 0.5 : 0.3, 0.95 * a, 3); } }
    var portApi = { ct: function () { return L().ct; }, zones: function () { return L().z; }, zone2: function (k) { return L().z[k] || ''; }, built: function (k) { return (L().f[k] || 0) >= 1; }, ctN: ctN, CT_CAP: CT_CAP, drawCont: function (lo, AM, c, x, y, sc, ang, al) { drawCont(lo, AM, c, x, y, sc, ang, al); } };
    function inView(x, y, ctx, m) { return Math.abs(x - ctx.cam.x) < ctx.hw + (m || 2) && Math.abs(y - ctx.cam.y) < ctx.hh + (m || 2); }
    function draw(AM, ctx) {
      var lg = L(), lo = h.low, hi = h.high, night = h.sun() < 0.35;
      if (tool === 'piso' && rectOn && rA) { var rb = rectBox(); h.outline({ x0: rb.x0, y0: rb.y0, w: rb.x1 - rb.x0 + 1, h: rb.y1 - rb.y0 + 1 }, [0.35, 0.75, 1]); if ((rb.x1 - rb.x0 + 1) * (rb.y1 - rb.y0 + 1) <= 900) rectTiles().t.forEach(function (q) { quad(hi, q[0] + 0.5, q[1] + 0.5, 0.86, 0.86, 0, null, 0.35, 0.75, 1, 0.22, 3); }); }
      for (var k in lg.f) {
        var p = P(k), x = p[0] + 0.5, y = p[1] + 0.5; if (!inView(x, y, ctx, 1)) continue; var b = lg.f[k] >= 1, z = lg.z[k];
        if (b && (z === 'c' || z === 'e')) continue; var dkT = lg.dk && lg.dk[k] && z !== 't', tx = dkT ? (AM.muelleP || AM.pisoC) : AM.pisoC, tk = dkT && !AM.muelleP ? 0.8 : 1; if (b) quad(lo, x, y, 1.02, 1.02, 0, tx, tk, tk, tk, 1, 0); else quad(lo, x, y, 1, 1, 0, tx, 0.35, 0.75, 1, 0.45, 4);
        if (z === 't') { // asfalto: el piso teñido oscuro (bordes nítidos, igual en horizontal y en vertical)
          if (b) quad(lo, x, y, 1.02, 1.02, 0, AM.pisoC, 0.38, 0.39, 0.42, 1, 0); else quad(lo, x, y, 1.02, 1.02, 0, null, 0.16, 0.17, 0.19, 0.3, 3);
          // hacia dónde va: el lado con el tramo más largo (una pista de 2 de ancho no cuenta como cruce)
          var rh = laneRun(p[0], p[1], 1, 0), rv = laneRun(p[0], p[1], 0, 1), hz = rh >= 2 && (rh >= 3 || rv < 3), vt = rv >= 2 && (rv >= 3 || rh < 3);
          if (hz || !vt) quad(lo, x, y, 0.5, 0.06, 0, null, 0.9, 0.92, 0.94, 0.7, 3); if (vt) quad(lo, x, y, 0.06, 0.5, 0, null, 0.9, 0.92, 0.94, 0.7, 3);
          if (AM.flechaP) { if (hz) { quad(lo, x - 0.28, y, 0.22, 0.22, Math.PI, AM.flechaP, 1, 1, 1, 0.55, 0); quad(lo, x + 0.28, y, 0.22, 0.22, 0, AM.flechaP, 1, 1, 1, 0.55, 0); } if (vt) { quad(lo, x, y - 0.28, 0.22, 0.22, -Math.PI / 2, AM.flechaP, 1, 1, 1, 0.55, 0); quad(lo, x, y + 0.28, 0.22, 0.22, Math.PI / 2, AM.flechaP, 1, 1, 1, 0.55, 0); } } }
        else if (z === 'c' || z === 'e') { if (!b) quad(lo, x, y, 1.02, 1.02, 0, null, z === 'c' ? 1 : 0.95, z === 'c' ? 0.7 : 0.85, 0.2, 0.3, 3); }
        else if (z === 'k' || z === 'v') { // patio de containers: casilla con su marco pintado (azul envío, verde recepción) y el container encima
          var mc = z === 'k' ? [0.35, 0.62, 1] : [0.4, 0.9, 0.5], ma = b ? 0.85 : 0.35;
          quad(lo, x, y - 0.27, 0.92, 0.04, 0, null, mc[0], mc[1], mc[2], ma, 3); quad(lo, x, y + 0.27, 0.92, 0.04, 0, null, mc[0], mc[1], mc[2], ma, 3); quad(lo, x - 0.46, y, 0.04, 0.58, 0, null, mc[0], mc[1], mc[2], ma, 3); quad(lo, x + 0.46, y, 0.04, 0.58, 0, null, mc[0], mc[1], mc[2], ma, 3);
          if (b) drawCont(lo, AM, lg.ct[k], x, y, 1, 0); }
      }
      drawBays(AM, ctx, night);
      drawPorts(AM, ctx);
      lg.al.forEach(function (a) { drawAlm(a, AM, ctx, false); });
      if (pPend) drawPortPend(AM); // después del almacén: si no, su techo y sus muros tapaban la marca
      if (aPend) drawPend(AM);
      lg.tr.forEach(function (t) {
        if (!inView(t.x, t.y, ctx, 2)) return;
        var BB = bay(), tci = BB.tiles[K(Math.floor(t.x), Math.floor(t.y))], ta = tci === undefined ? 1 : 1 - (roofA[BB.comps[tci].id] || 0); if (ta < 0.05) return;
        if (!t.col) { var hp2 = P(t.home); t.col = truckCol(hp2[0], hp2[1]); }
        quad(lo, t.x + 0.08, t.y + 0.12, 1.02, 0.66, t.a, AM.sombra, 0, 0, 0, 0.4 * ta, 0);
        quad(lo, t.x, t.y, 1.0, 1.0, t.a, AM['camion' + t.col] || AM.camion, 1, 1, 1, ta, 0);
        var ks = Object.keys(t.load), ca = Math.cos(t.a), sa = Math.sin(t.a);
        // en la caja abierta: cajas (una cada 5, hasta 4) con el símbolo del material en el centro
        var crates = []; ks.sort(function (p2, q2) { return t.load[q2] - t.load[p2]; }).forEach(function (it) { for (var c2 = 0; c2 < Math.ceil(t.load[it] / 5) && crates.length < 4; c2++) crates.push(it); });
        crates.forEach(function (it, i) { var u = i >> 1 ? -0.34 : -0.12, v = i % 2 ? 0.115 : -0.115, px = t.x + ca * u - sa * v, py = t.y + sa * u + ca * v, cc = h.ITEMC[it] || [0.6, 0.6, 0.6];
          quad(lo, px + 0.02, py + 0.03, 0.22, 0.22, t.a, AM.sombra, 0, 0, 0, 0.35 * ta, 0);
          quad(lo, px, py, 0.21, 0.21, t.a, AM.caja, Math.min(1, cc[0] * 1.1 + 0.1), Math.min(1, cc[1] * 1.1 + 0.1), Math.min(1, cc[2] * 1.1 + 0.1), ta, 0); h.itemQ(lo, AM, it, px, py, 0.12, t.a); });
        if (night) quad(hi, t.x + ca * 0.55, t.y + sa * 0.55, 0.9, 0.9, 0, AM.brillo, 1, 0.92, 0.7, 0.25, 1);
        if (sel === t) { h.outline({ x0: t.x - 0.55, y0: t.y - 0.55, w: 1.1, h: 1.1 }); if (t.path) { var px = t.x, py = t.y; t.path.forEach(function (q) { seg(hi, px, py, q[0] + 0.5, q[1] + 0.5, 0.08, null, 0.35, 0.75, 1, 0.8, 3); px = q[0] + 0.5; py = q[1] + 0.5; }); } }
        if (t.wait && Math.sin(time * 8) > 0) quad(hi, t.x, t.y - 0.5, 0.18, 0.18, 0, null, 1, 0.75, 0.2, 0.9, 7);
        if ((t.fu === undefined ? 1 : t.fu) < FUEL_LOW && Math.sin(time * 5) > 0) quad(hi, t.x + 0.32, t.y - 0.36, 0.14, 0.14, 0, null, 1, 0.55, 0.1, 0.95, 7);
      });
    }
    // nave de carga por piezas (de lejos el techo plano de cemento; de cerca el interior):
    // arriba la plataforma de carga con franjas amarillas y bolardos, un murete con canaletas, y abajo los estacionamientos con líneas blancas
    function hsh(x, y) { return ((x * 73856093) ^ (y * 19349663)) >>> 0; }
    // franja de peligro: n cuadritos sin estirar a lo largo de (ux, uy), centrada en (cx, cy)
    function stripeRun(lay, AM, cx, cy, ux, uy, n, sz) { for (var i = 0; i < n; i++) { var o = (i + 0.5 - n / 2) * sz; quad(lay, cx + ux * o, cy + uy * o, sz * 1.02, sz * 1.02, 0, AM.czRaya, 1, 1, 1, 1, 0); } }
    function drawBays(AM, ctx, night) {
      var B = bay(), lo = h.low, hi = h.high, lg = L(), pos = h.pos(), zm = ctx.zoom || 30;
      B.comps.forEach(function (cp) {
        if (!inView((cp.x0 + cp.x1 + 1) / 2, (cp.y0 + cp.y1 + 1) / 2, ctx, Math.max(cp.x1 - cp.x0, cp.y1 - cp.y0) + 2)) return;
        var inside = cp.keys.indexOf(K(Math.floor(pos.x), Math.floor(pos.y))) >= 0, want = Math.max(0, Math.min(1, (36 - zm) / 6));
        var ra = roofA[cp.id] === undefined ? want : roofA[cp.id]; ra += (want - ra) * 0.12; roofA[cp.id] = ra;
        // piso
        cp.keys.forEach(function (key) { var p = P(key), x = p[0], y = p[1], hs = hsh(x, y), c = zone(x, y) === 'c';
          quad(lo, x + 0.5, y + 0.5, 1.02, 1.02, 0, c ? AM['czPiso' + (hs % 7 === 0 ? 1 : hs % 5 === 0 ? 2 : 0)] : AM['czPisoE' + (hs % 4 === 0 ? 1 : 0)], 1, 1, 1, 1, 0);
          // franjas amarillas por dentro del borde de cada área
          for (var d = 0; d < 4; d++) { var nx = x + DIRV[d][0], ny = y + DIRV[d][1], nz = isB(nx, ny) ? zone(nx, ny) : '';
            if (c ? nz === 'c' : (nz === 'e' || (zone(nx, ny) === 't' && floor(nx, ny) >= 1))) continue;
            stripeRun(lo, AM, x + 0.5 + DIRV[d][0] * 0.33, y + 0.5 + DIRV[d][1] * 0.33, d % 2 ? 1 : 0, d % 2 ? 0 : 1, 6, 1 / 6); }
          if (c) { var cb = lg.cb[key] || {}, tot = sum(cb); if (tot > 0) { var mk = Object.keys(cb).reduce(function (m2, it) { return cb[it] > (cb[m2] || 0) ? it : m2; }); var col = h.ITEMC[mk] || [0.6, 0.6, 0.6], nst = Math.min(4, Math.ceil(tot / 10));
            // cajas de a 2 x 2 como en el almacén: cada caja es de un material (una cada 10), hasta 4 por casilla
            var crates = []; Object.keys(cb).sort(function (p2, q2) { return cb[q2] - cb[p2]; }).forEach(function (it) { for (var c2 = 0; c2 < Math.ceil(cb[it] / 10) && crates.length < 4; c2++) crates.push(it); });
            crates.forEach(function (it, s2) { var cc = h.ITEMC[it] || [0.6, 0.6, 0.6], px = x + 0.3 + (s2 % 2) * 0.4, py = y + 0.3 + (s2 >> 1) * 0.4; quad(lo, px, py, 0.38, 0.38, 0, AM.caja, Math.min(1, cc[0] * 1.1 + 0.1), Math.min(1, cc[1] * 1.1 + 0.1), Math.min(1, cc[2] * 1.1 + 0.1), 1, 0); if (ra < 0.9) h.itemQ(lo, AM, it, px, py, 0.17, 0); }); } } });
        // líneas blancas de los estacionamientos
        cp.ed.forEach(function (e) { if (e.ty === 'lin') quad(lo, e.ex, e.ey, e.h ? 0.86 : 0.05, e.h ? 0.05 : 0.86, 0, null, 0.92, 0.92, 0.9, 0.85, 3);
          if (e.ty === 'div') { var ox = e.ex + DIRV[e.d][0] * 0.3, oy = e.ey + DIRV[e.d][1] * 0.3; quad(lo, ox, oy, e.h ? 0.8 : 0.05, e.h ? 0.05 : 0.8, 0, null, 0.92, 0.92, 0.9, 0.85, 3); } });
        // murete entre la carga y los estacionamientos: canaleta en el medio, bolardos del lado de la carga, y lo que cae al camión
        cp.ed.forEach(function (e) { if (e.ty !== 'div') return; var ang = e.h ? 0 : Math.PI / 2, dx = DIRV[e.d][0], dy = DIRV[e.d][1], ax = e.h ? 1 : 0, ay = e.h ? 0 : 1;
          quad(lo, e.ex, e.ey, 1.02, 0.16, ang, AM.czMurete, 1, 1, 1, 1, 0);
          [-0.34, 0.34].forEach(function (o) { quad(lo, e.ex + ax * o - dx * 0.2, e.ey + ay * o - dy * 0.2, 0.17, 0.17, 0, AM.czBolardo, 1, 1, 1, 1, 0); });
          var tx = e.x + dx, ty = e.y + dy, ld = null; lg.tr.forEach(function (t) { if (Math.floor(t.x) === tx && Math.floor(t.y) === ty && (t.ph === 'cargar' || t.ph === 'espera')) ld = t; });
          var cb = lg.cb[K(e.x, e.y)] || {}, tot = sum(cb), act = ld && ld.ph === 'cargar';
          quad(lo, e.ex + dx * 0.06, e.ey + dy * 0.06, 0.4, 0.3, e.d * Math.PI / 2, AM.cargaC, 1, 1, 1, 1, 0);
          if (act && tot >= 0 && ra < 0.9) { var ph5 = (time * 3) % 1, mk2 = Object.keys(ld.load)[0]; if (mk2) h.itemQ(lo, AM, mk2, e.ex + dx * (ph5 * 0.45 - 0.1), e.ey + dy * (ph5 * 0.45 - 0.1), 0.2, time * 4); }
          var lc = act ? [0.35, 1, 0.45] : tot > 0 ? [1, 0.75, 0.2] : [0.45, 0.48, 0.52], lx = e.ex + ax * 0.16 - dx * 0.02, ly = e.ey + ay * 0.16 - dy * 0.02;
          quad(lo, lx, ly, 0.09, 0.09, 0, null, lc[0], lc[1], lc[2], 1, 7); if (act || night) quad(hi, lx, ly, 0.45, 0.45, 0, AM.brillo, lc[0], lc[1], lc[2], 0.3, 1); });
        // luces del interior en los muros
        if (ra < 0.9) cp.ed.forEach(function (e) { if (e.ty !== 'wall' || hsh(e.x + e.d, e.y) % 3) return; var lx = e.ex - DIRV[e.d][0] * 0.2, ly = e.ey - DIRV[e.d][1] * 0.2; quad(lo, lx, ly, 0.36, 0.16, e.h ? 0 : Math.PI / 2, AM.whLuz, 1, 1, 1, 1 - ra, 0); if (night) quad(hi, lx, ly, 1.6, 1.6, 0, AM.brillo, 1, 0.95, 0.8, 0.22 * (1 - ra), 1); });
        // techo plano de cemento: viga sobre el murete, rejilla y extractor en dos esquinas
        if (ra > 0.02) {
          cp.keys.forEach(function (key) { var p = P(key); quad(lo, p[0] + 0.5, p[1] + 0.5, 1.02, 1.02, 0, AM['czTecho' + (hsh(p[0], p[1]) % 3 === 0 ? 1 : 0)], 1, 1, 1, ra, 0); });
          cp.ed.forEach(function (e) { if (e.ty === 'div') quad(lo, e.ex, e.ey, 1.04, 0.24, e.h ? 0 : Math.PI / 2, AM.czViga, 1, 1, 1, ra, 0); });
          var t1 = cp.tr, t2 = cp.bl; quad(lo, t1[0] + 0.42, t1[1] + 0.4, 0.42, 0.34, 0, AM.whVent, 1, 1, 1, ra, 0); quad(lo, t1[0] + 0.8, t1[1] + 0.4, 0.22, 0.22, 0, AM.czHongo, 1, 1, 1, ra, 0);
          if (cp.keys.length > 1 && (t2[0] !== t1[0] || t2[1] !== t1[1])) { quad(lo, t2[0] + 0.42, t2[1] + 0.62, 0.42, 0.34, 0, AM.whVent, 1, 1, 1, ra, 0); quad(lo, t2[0] + 0.8, t2[1] + 0.62, 0.22, 0.22, 0, AM.czHongo, 1, 1, 1, ra, 0); }
        }
        // muro de cemento por fuera, portones con rampa hacia las pistas y bocas de los cargadores
        cp.ed.forEach(function (e) { var ang = e.h ? 0 : Math.PI / 2;
          if (e.ty === 'wall') { quad(lo, e.ex, e.ey, 1.02, 0.26, ang, AM.whMuro, 1, 1, 1, 1, 0); if (hsh(e.x, e.y + e.d) % 4 === 1) quad(lo, e.ex + DIRV[e.d][0] * 0.2, e.ey + DIRV[e.d][1] * 0.2, 0.3, 0.2, ang, AM.czGrapa, 1, 1, 1, 1, 0); }
          else if (e.ty === 'gate') { quad(lo, e.ex, e.ey, 0.96, 0.34, ang, AM.czRampa, 1, 1, 1, 1, 0); var gx = e.h ? 1 : 0, gy = e.h ? 0 : 1, gdx = DIRV[e.d][0], gdy = DIRV[e.d][1]; [-1, 1].forEach(function (sg) { stripeRun(lo, AM, e.ex + gx * sg * 0.4, e.ey + gy * sg * 0.4, gdx, gdy, 2, 0.16); }); }
          else if (e.ty === 'boca') quad(lo, e.ex, e.ey, 1.02, 0.3, ang, AM.czBoca, 1, 1, 1, 1, 0); });
        // pilares: esquinas grandes, a los lados de los portones y cada 3 casillas
        for (var vk in cp.vt) { var v = cp.vt[vk], sz = 0;
          if (v.h && v.v) sz = 0.48; else if (v.g && (v.h + v.v) > 0) sz = v.g >= 2 && !v.dv ? 0 : 0.4; else if (v.dv && (v.h || v.v)) sz = 0.38; else if ((v.h || v.v) && (Math.round(v.x) + Math.round(v.y)) % 3 === 0) sz = 0.34;
          if (sz) quad(lo, v.x, v.y, sz, sz, 0, AM.whPilar, 1, 1, 1, 1, 0); }
      });
    }
    function drawPorts(AM, ctx) {
      var lo = h.low, hi = h.high;
      L().pt.forEach(function (q) { var e0 = portEnd(q, 1); if (!inView(e0[0], e0[1], ctx, q.n + 2)) return; drawArm(AM, q, q.p >= 1 ? 1 : 0.35 + 0.65 * q.p, q.p < 1);
        var dx = DIRV[q.d][0], dy = DIRV[q.d][1];
        (q.it || []).forEach(function (it) { var sd = q.io === 'in' ? q.n - it.p : it.p; h.itemQ(lo, AM, it.k, q.x + 0.5 + dx * sd, q.y + 0.5 + dy * sd, 0.26, 0); });
        // techo de chapa encima del brazo (menos la punta abierta): lo que va adentro no se ve; encima, las franjas de color y la flecha
        if (AM.czTecho) { var ang = q.d * Math.PI / 2, col = q.io === 'in' ? COL_IN : COL_OUT, al = q.p >= 1 ? 1 : 0.35 + 0.65 * q.p, nR = Math.max(1, q.n - 0.45), mid = 0.5 + nR / 2;
          quad(lo, q.x + 0.5 + dx * mid + 0.06, q.y + 0.5 + dy * mid + 0.09, dx ? nR + 0.04 : 0.86, dx ? 0.86 : nR + 0.04, 0, AM.sombra, 0, 0, 0, 0.25 * al, 0);
          for (var i = 1; i <= q.n; i++) { var w0 = i === q.n ? 0.55 : 1.02, c0 = i === q.n ? i - 0.24 : i, rx = q.x + 0.5 + dx * c0, ry = q.y + 0.5 + dy * c0; quad(lo, rx, ry, w0, 0.82, ang, AM.czTecho, 1, 1, 1, al, 0);
            var px = -dy, py = dx; [-0.36, 0.36].forEach(function (o) { quad(lo, rx + px * o, ry + py * o, dx ? w0 : 0.06, dx ? 0.06 : w0, 0, null, col[0], col[1], col[2], 0.95 * al, 3); });
            if (i < q.n || q.n <= 2) quad(lo, rx, ry, 0.28, 0.28, q.io === 'in' ? ang + Math.PI : ang, AM.flechaP, col[0], col[1], col[2], 0.9 * al, 0); } }
        if (sel === q) { var ea = portEnd(q, 1), eb = portEnd(q, q.n); h.outline({ x0: Math.min(ea[0], eb[0]), y0: Math.min(ea[1], eb[1]), w: Math.abs(ea[0] - eb[0]) + 1, h: Math.abs(ea[1] - eb[1]) + 1 }); } });
    }
    function drawArm(AM, q, al, ghost) {
      var lo = h.low, dx = DIRV[q.d][0], dy = DIRV[q.d][1], ang = q.d * Math.PI / 2, col = q.io === 'in' ? COL_IN : COL_OUT, k = ghost ? 4 : 0;
      for (var i = 1; i <= q.n; i++) { var x = q.x + 0.5 + dx * i, y = q.y + 0.5 + dy * i, sp = i === q.n ? AM.czPunta : AM.czBrazo;
        if (!ghost) quad(lo, x + 0.08, y + 0.1, 1.02, 0.82, ang, AM.sombra, 0, 0, 0, 0.3, 0);
        quad(lo, x - dx * 0.02, y - dy * 0.02, 1.04, 0.78, ang, sp, ghost ? 0.35 : 1, ghost ? 0.75 : 1, 1, al, k);
        // franjas de color a los dos lados (verde entrada, rojo salida) y flecha hacia donde va
        var px = -dy, py = dx; [-0.31, 0.31].forEach(function (o) { quad(lo, x + px * o, y + py * o, dx ? 0.9 : 0.07, dx ? 0.07 : 0.9, 0, null, col[0], col[1], col[2], 0.95 * al, 3); });
        if (i < q.n || q.n <= 2) quad(lo, x, y, 0.3, 0.3, q.io === 'in' ? ang + Math.PI : ang, AM.flechaP, col[0], col[1], col[2], 0.95 * al, 0);
        if (i === q.n && !ghost) stripeRun(lo, AM, x + dx * 0.38, y + dy * 0.38, -dy, dx, 4, 0.17); }
    }
    function drawPortPend(AM) {
      var lo = h.low, q = pPend, ov = almAt(q.x, q.y) || (h.airKind && h.airKind(q.x, q.y)) ? h.high : lo; quad(ov, q.x + 0.5, q.y + 0.5, 0.9, 0.9, 0, null, 0.4, 1, 0.5, 0.9, 5);
      if (!q.n) return; drawArm(AM, q, 0.8, true); var dx = DIRV[q.d][0], dy = DIRV[q.d][1], col = q.why ? [1, 0.35, 0.3] : [0.35, 0.75, 1];
      for (var i = 1; i <= q.n; i++) quad(ov, q.x + 0.5 + dx * i, q.y + 0.5 + dy * i, 1, 1, 0, null, col[0], col[1], col[2], 0.2, 3);
    }
    // almacén por piezas: piso con manchas, cajas, muro de cemento con pilares, portones con rampa;
    // de lejos se ve el techo de chapa (con juntas, rejillas, equipo de aire) y al acercarte se desvanece y se ve adentro
    var roofA = {};
    function drawAlm(a, AM, ctx, ghost) {
      var lo = h.low, built = !ghost && a.ph === 'listo', pr = ghost ? 0 : a.ph === 'obra' ? a.p : 1, x0 = a.x0, y0 = a.y0, W = a.w, H = a.h, T = 0.34;
      if (!inView(x0 + W / 2, y0 + H / 2, ctx, Math.max(W, H))) return;
      var gc = ghost ? [0.35, 0.75, 1] : null, gA = ghost ? 0.5 : 1, gK = ghost ? 4 : 0;
      function Q(x, y, w, hh, ang, sp, al) { if (ghost) quad(lo, x, y, w, hh, ang, sp, gc[0], gc[1], gc[2], 0.5 * (al === undefined ? 1 : al), 4); else quad(lo, x, y, w, hh, ang, sp, 1, 1, 1, al === undefined ? 1 : al, 0); }
      // ¿techo? de lejos sí; de cerca (o con el dron adentro) se desvanece
      var pos = h.pos(), inside = pos.x > x0 && pos.y > y0 && pos.x < x0 + W && pos.y < y0 + H, zm = ctx.zoom || 30, want = built ? Math.max(0, Math.min(1, (36 - zm) / 6)) : 0;
      var ra = roofA[a.id] === undefined ? want : roofA[a.id]; ra += (want - ra) * 0.12; roofA[a.id] = ra;
      // piso y cajas (siempre debajo)
      for (var y = y0; y < y0 + H; y++) for (var x = x0; x < x0 + W; x++) { var hs = ((x * 73856093) ^ (y * 19349663)) >>> 0; Q(x + 0.5, y + 0.5, 1.02, 1.02, 0, AM['whPiso' + (hs % 11 === 0 ? 1 : hs % 7 === 0 ? 2 : 0)], built ? 1 : 0.6);
        var v = a.bay && a.bay[K(x, y)]; if (v && built && ra < 0.98) { var crs = []; Object.keys(v.it).sort(function (p2, q2) { return v.it[q2] - v.it[p2]; }).forEach(function (it2) { for (var c2 = 0; c2 < Math.ceil(v.it[it2] / 13) && crs.length < 4; c2++) crs.push(it2); }); var nst = crs.length, bl = Math.max(x, x0 + T + 0.03), br = Math.min(x + 1, x0 + W - T - 0.03), bt = Math.max(y, y0 + T + 0.03), bb = Math.min(y + 1, y0 + H - T - 0.03), cs = Math.min(0.38, (br - bl) / 2.1, (bb - bt) / 2.1); for (var s = 0; s < nst; s++) { var c = h.ITEMC[crs[s]] || [0.6, 0.6, 0.6], cx2 = bl + (br - bl) * (s % 2 ? 0.74 : 0.26), cy2 = bt + (bb - bt) * (s >> 1 ? 0.74 : 0.26); quad(lo, cx2, cy2, cs, cs, 0, AM.caja, Math.min(1, c[0] * 1.1 + 0.1), Math.min(1, c[1] * 1.1 + 0.1), Math.min(1, c[2] * 1.1 + 0.1), 1, 0); if (ra < 0.9 && h.itemQ) h.itemQ(lo, AM, crs[s], cx2, cy2, cs * 0.45, 0); } } }
      // luces del interior sobre el muro de arriba
      if (built && ra < 0.9) for (var lx = x0 + 1.5; lx < x0 + W - 1; lx += 3) quad(lo, lx, y0 + T + 0.12, 0.5, 0.2, 0, AM.whLuz, 1, 1, 1, 1 - ra, 0);
      // techo de chapa con juntas y detalles según el tamaño
      if (ra > 0.02) {
        for (y = y0; y < y0 + H; y++) for (x = x0; x < x0 + W; x++) quad(lo, x + 0.5, y + 0.5, 1.02, 1.02, 0, AM.whTecho, 1, 1, 1, ra, 0);
        var nS = Math.max(0, Math.floor((H - 1) / 4)); for (var k2 = 1; k2 <= Math.max(nS, H >= 4 ? 1 : 0); k2++) { var sy = y0 + H * k2 / (Math.max(nS, 1) + 1); quad(lo, x0 + W / 2, sy, W - 2 * T, 0.3, 0, AM.whJunta, 1, 1, 1, ra, 0); }
        // solo el equipo de aire (uno; en los grandes, uno más)
        var acW = Math.min(1.7, W - 1.2), acH = acW * 0.56; quad(lo, x0 + W - 0.6 - acW / 2, y0 + 0.5 + acH / 2 + 0.1, acW, acH, 0, AM.whAC, 1, 1, 1, ra, 0);
        if (W >= 9 && H >= 7) quad(lo, x0 + 0.6 + acW / 2, y0 + H - 0.6 - acH / 2, acW, acH, 0, AM.whAC, 1, 1, 1, ra, 0);
      }
      // muro de cemento por el borde (las entradas tienen portón y rampa afuera)
      function isEnt(x, y) { return a.ent.some(function (e) { return e[0] === x && e[1] === y; }); }
      function okT(x, y) { return pr >= 1 || ((x * 7 + y * 13) % 10) / 10 < pr; }
      for (x = x0; x < x0 + W; x++) [[y0, -1], [y0 + H - 1, 1]].forEach(function (e) { var y = e[0], yy = e[1] < 0 ? y0 + T / 2 : y0 + H - T / 2; if (isEnt(x, y) && x > x0 && x < x0 + W - 1) { Q(x + 0.5, yy, 1.02, T, 0, AM.whPorton); if (!ghost) { quad(lo, x + 0.5, e[1] < 0 ? y0 - 0.18 : y0 + H + 0.18, 1.0, 0.36, e[1] < 0 ? Math.PI : 0, AM.whRampa, 1, 1, 1, 1, 0); stripeRun(lo, AM, x + 0.5, e[1] < 0 ? y0 - 0.3 : y0 + H + 0.3, 1, 0, 8, 0.125); } } else if (ghost || okT(x, y)) Q(x + 0.5, yy, 1.02, T, 0, AM.whMuro); });
      for (y = y0; y < y0 + H; y++) [[x0, -1], [x0 + W - 1, 1]].forEach(function (e) { var x = e[0], xx = e[1] < 0 ? x0 + T / 2 : x0 + W - T / 2; if (isEnt(x, y) && y > y0 && y < y0 + H - 1) { Q(xx, y + 0.5, 1.02, T, Math.PI / 2, AM.whPorton); if (!ghost) { quad(lo, e[1] < 0 ? x0 - 0.18 : x0 + W + 0.18, y + 0.5, 1.0, 0.36, e[1] < 0 ? Math.PI / 2 : -Math.PI / 2, AM.whRampa, 1, 1, 1, 1, 0); stripeRun(lo, AM, e[1] < 0 ? x0 - 0.3 : x0 + W + 0.3, y + 0.5, 0, 1, 8, 0.125); } } else if (ghost || okT(x, y)) Q(xx, y + 0.5, 1.02, T, Math.PI / 2, AM.whMuro); });
      // pilares: esquinas (más grandes) y cada 3 casillas
      [[x0, y0], [x0 + W, y0], [x0, y0 + H], [x0 + W, y0 + H]].forEach(function (p2) { Q(p2[0] + (p2[0] === x0 ? 0.2 : -0.2), p2[1] + (p2[1] === y0 ? 0.2 : -0.2), 0.6, 0.6, 0, AM.whPilar); });
      for (x = x0 + 3; x < x0 + W - 1; x += 3) { if (!isEnt(x, y0) && !isEnt(x - 1, y0)) Q(x, y0 + T / 2, 0.42, 0.46, 0, AM.whPilar); if (!isEnt(x, y0 + H - 1) && !isEnt(x - 1, y0 + H - 1)) Q(x, y0 + H - T / 2, 0.42, 0.46, 0, AM.whPilar); }
      for (y = y0 + 3; y < y0 + H - 1; y += 3) { if (!isEnt(x0, y) && !isEnt(x0, y - 1)) Q(x0 + T / 2, y, 0.46, 0.42, 0, AM.whPilar); if (!isEnt(x0 + W - 1, y) && !isEnt(x0 + W - 1, y - 1)) Q(x0 + W - T / 2, y, 0.46, 0.42, 0, AM.whPilar); }
      if (!ghost && a.ph === 'obra') { var bx = x0 + W / 2; quad(h.high, bx, y0 - 0.4, W * 0.8, 0.16, 0, null, 0.15, 0.15, 0.17, 0.8, 3); quad(h.high, bx - W * 0.4 + W * 0.4 * a.p, y0 - 0.4, W * 0.8 * a.p, 0.16, 0, null, 0.4, 1, 0.5, 0.95, 3); }
      if (sel === a) h.outline({ x0: x0 - 0.1, y0: y0 - 0.1, w: W + 0.2, h: H + 0.2 });
    }
    function drawPend(AM) {
      var lo = h.low;
      if (aPend.ph === 'entradas') { drawAlm(aPend, AM, { cam: { x: aPend.x0, y: aPend.y0 }, hw: 99, hh: 99 }, true); aPend.ent.forEach(function (e) { quad(lo, e[0] + 0.5, e[1] + 0.5, 0.9, 0.9, 0, null, 0.4, 1, 0.5, 0.9, 5); }); return; }
      if (aPend.a && !aPend.r) { quad(lo, aPend.a[0] + 0.5, aPend.a[1] + 0.5, 1, 1, 0, null, 0.35, 0.75, 1, 0.5, 5); return; }
      if (aPend.r) { var r = aPend.r, col = aPend.why ? [1, 0.35, 0.3] : [0.35, 0.75, 1]; quad(lo, r.x0 + r.w / 2, r.y0 + r.h / 2, r.w, r.h, 0, null, col[0], col[1], col[2], 0.2, 3); h.outline({ x0: r.x0, y0: r.y0, w: r.w, h: r.h }, col); }
    }

    // ---- entradas de cintas: lo que llega a una zona de carga queda ahí hasta que lo cargue un camión ----
    function accept(x, y, k) {
      var q = portAt(x, y); if (!q || q.io !== 'in' || q.p < 1) return false; var e = portEnd(q, q.n); if (e[0] !== x || e[1] !== y) return false;
      var it = q.it || (q.it = []); if (it.length >= q.n * 2 || (it.length && it[it.length - 1].p < PORT_GAP)) return false; it.push({ k: k, p: 0 }); return true;
    }

    // ---- tarjetas ----
    function selectAt(x, y) { var t = truckAt(x, y); if (t) { sel = t; return true; } var q = portAt(x, y); if (q) { sel = q; return true; } var a = almAt(x, y); if (a) { sel = a; return true; } sel = null; return false; }
    function card(t) {
      var lg = L(), B = [];
      if (sel && lg.tr.indexOf(sel) >= 0) {
        var tr = sel, ld = Object.keys(tr.load).map(function (k) { return tr.load[k] + ' ' + h.NAMES[k].toLowerCase(); }).join(', ');
        var ph = { espera: 'Esperando carga en la zona de carga.', cargar: 'Cargando.', ir: 'Llevando la carga al almacén.', descargar: 'Descargando en el almacén.', volver: 'Volviendo a la zona de carga.', gas: 'Yendo a cargar gasolina.', llenar: 'Cargando gasolina.' }[tr.ph]; var fuP = Math.round((tr.fu === undefined ? 1 : tr.fu) * 100); ph += ' Gasolina: ' + fuP + '%' + (fuP <= 0 ? ' (sin gasolina anda lento).' : '.') + (fuP < FUEL_LOW * 100 ? (tr.gNo ? ' Quiere cargar, pero no encuentra un surtidor con gasolina frente a una pista libre.' : ' Irá a cargar gasolina cuando quede vacío.') : ' Va a cargar solo cuando baje de ' + Math.round(FUEL_LOW * 100) + '%.');
        var cmd = h.mode && h.mode() === 'comando', FA = tr.fa ? lg.al.filter(function (x) { return x.id === tr.fa; })[0] : null, lt = [ph + (tr.wait ? ' Espera a que pase otro camión.' : ''), 'Lleva: ' + (ld || 'nada') + ' (hasta ' + TRUCK_CAP + ').', tr.why || 'Solo anda por las pistas de tránsito.', 'Ruta: su estacionamiento → ' + (FA ? 'Almacén ' + almNo(FA) : 'el almacén más cercano con lugar') + '.'];
        if (pickT && pickT.t === tr) return { t: 'CAMIÓN DE CARGA', l: [pickT.k === 'home' ? 'Toca una casilla de estacionamiento pegada a una zona de carga.' : 'Toca el almacén al que debe llevar la carga.'], b: [['CANCELAR', function () { pickT = null; }]] };
        if (cmd) return { t: 'CAMIÓN DE CARGA', l: lt, b: [['ESTACIONAMIENTO', function () { pickT = { t: tr, k: 'home' }; }, false, 'prim'], ['ELEGIR ALMACÉN', function () { pickT = { t: tr, k: 'alm' }; }], ['ALMACÉN: ' + (FA ? 'FIJO' : 'AUTOMÁTICO'), function () { delete tr.fa; tr.why = ''; h.save(); }, !FA], ['CERRAR', function () { sel = null; pickT = null; }]] };
        lt.push('Su estacionamiento y su almacén se cambian en el modo COMANDO.');
        return { t: 'CAMIÓN DE CARGA', l: lt, b: [['QUITAR EL CAMIÓN', function () { var i = lg.tr.indexOf(tr); if (i < 0) return; release(tr); for (var k in tr.load) st().inv[k] = (st().inv[k] || 0) + tr.load[k]; lg.tr.splice(i, 1); h.refund(C_TRUCK); sel = null; h.save(); h.toast('Camión desarmado: volvió lo que costó y su carga.'); }], ['CERRAR', function () { sel = null; }]] };
      }
      if (sel && lg.al.indexOf(sel) >= 0) {
        var a = sel, inv = {}; for (var b in a.bay) for (var kb in a.bay[b].it) inv[kb] = (inv[kb] || 0) + a.bay[b].it[kb];
        var txt = Object.keys(inv).map(function (k) { return h.NAMES[k] + ' ' + inv[k]; }).join(' · ');
        return { t: 'ALMACÉN ' + a.w + ' x ' + a.h, l: [a.ph === 'obra' ? 'En obra ' + Math.round(a.p * 100) + '%: acerca el dron.' : bays(a).length + ' casilleros de ' + BAY + ' (con materiales mezclados). ' + Object.keys(a.bay).length + ' ocupados.', txt || 'Vacío.', 'Guarda: ' + (a.ok && a.ok.length ? a.ok.map(function (k) { return h.NAMES[k] || k; }).join(', ') : 'todo') + '.', 'Lo que hay aquí cuenta para construir, como si estuviera en el núcleo.', a.ent.length + (a.ent.length === 1 ? ' entrada' : ' entradas') + ' para los camiones.'],
          b: [['🔍 ' + (a.ok && a.ok.length ? 'AÑADIR O QUITAR MATERIAL' : 'ELEGIR QUÉ GUARDA'), function () { if (h.pickRes) h.pickRes('QUÉ GUARDA EL ALMACÉN (toca uno que ya esté para quitarlo)', (a.ok && a.ok[0]) || 'hierro', function (k) { a.ok = a.ok || []; var ix = a.ok.indexOf(k); if (ix >= 0) a.ok.splice(ix, 1); else if (a.ok.length < 8) a.ok.push(k); else { h.toast('Un almacén puede guardar hasta 8 materiales elegidos.'); return; } if (!a.ok.length) delete a.ok; h.save(); }); }]].concat(a.ok && a.ok.length ? [['GUARDAR DE TODO', function () { delete a.ok; h.save(); h.toast('El almacén vuelve a guardar de todo.'); }]] : []).concat([['QUITAR EL ALMACÉN', function () { var i = lg.al.indexOf(a); if (i < 0) return; almBack(a); h.refund(almCost(a)); almPorts(a); lg.al.splice(i, 1); sel = null; h.save(); h.toast('Almacén desarmado: lo guardado volvió al núcleo.'); }], ['CERRAR', function () { sel = null; }]]) };
      }
      if (sel && lg.pt.indexOf(sel) >= 0) {
        var pq = sel, isIn = pq.io === 'in', inA = !zone(pq.x, pq.y) && almAt(pq.x, pq.y), inH = !zone(pq.x, pq.y) && !inA && h.airKind ? h.airKind(pq.x, pq.y) : '';
        return { t: (inA ? (isIn ? 'CARGADOR DEL ALMACÉN' : 'DESCARGADOR DEL ALMACÉN') : inH ? (isIn ? 'CARGADOR DE CAJAS' : 'DESCARGADOR DE CAJAS') : 'CARGADOR DE METAL') + ' · ' + (isIn ? 'ENTRADA (VERDE)' : 'SALIDA (ROJO)'), l: [pq.p < 1 ? 'En obra ' + Math.round(pq.p * 100) + '%: acerca el dron.' : inH ? (isIn ? 'Una cinta que llega a la punta mete lo que trae en las cajas de suministros.' : (pq.f ? 'Saca solo ' + (h.NAMES[pq.f] || pq.f).toLowerCase() + ' de las cajas' : 'Saca de todo lo que traen las cajas') + ' y lo deja en la cinta pegada a la punta. Elige el material con SACA.') : inA ? (isIn ? 'Una cinta que llega a la punta guarda lo que trae en el almacén.' : (pq.f ? 'Saca solo ' + (h.NAMES[pq.f] || pq.f).toLowerCase() + ' del almacén' : 'Saca de todo lo guardado (lo que más haya)') + ' y lo deja en la cinta pegada a la punta. Elige el material con SACA.') : isIn ? 'Una cinta que llega a la punta mete lo que trae en la zona de carga.' : 'Saca lo que hay en la zona de carga y lo deja en la cinta pegada a la punta.', pq.n + ' casillas hacia afuera. Lleva ' + (pq.it || []).length + ' cosas encima.'],
          b: (filtOk(pq) ? [filtBtn(pq, inA ? 'DESCARGADOR DEL ALMACÉN' : 'DESCARGADOR DE CAJAS')].concat(pq.f ? [filtBtn2(pq, inA ? 'DESCARGADOR DEL ALMACÉN' : 'DESCARGADOR DE CAJAS'), ['SACAR DE TODO', function () { pq.f = ''; pq.f2 = ''; h.save(); }]] : []) : []).concat([[isIn ? 'CAMBIAR A SALIDA' : 'CAMBIAR A ENTRADA', function () { pq.io = isIn ? 'out' : 'in'; (pq.it || []).forEach(function (it) { st().inv[it.k] = (st().inv[it.k] || 0) + 1; }); pq.it = []; h.save(); }], ['QUITAR', function () { var i = lg.pt.indexOf(pq); if (i < 0) return; (pq.it || []).forEach(function (it) { st().inv[it.k] = (st().inv[it.k] || 0) + 1; }); h.refund(portCost(pq.n)); lg.pt.splice(i, 1); zVer++; sel = null; h.save(); h.toast('Cargador quitado: volvió lo que costó.'); }], ['CERRAR', function () { sel = null; }]]) };
      }
      var er = function (lbl) { return [erase ? 'PONER ' + lbl : 'BORRAR ' + lbl, function () { erase = !erase; }]; };
      if (t === 'piso' && rectOn) {
        var modeB = ['MODO: RECTÁNGULO', function () { rectOn = false; rA = rB = null; }], colB = ['COLOR: ' + (pisoDk ? 'OSCURO' : 'CLARO'), function () { pisoDk = !pisoDk; }];
        if (!rA) return { t: 'PISO · RECTÁNGULO', l: ['Toca una esquina y después la esquina contraria. Ves el rectángulo y cuánto cuesta antes de confirmar.', 'Cada casilla: ' + h.costTxt(C_PISO) + '.'], b: [modeB, colB, ['LISTO', function () { setTool(null); }]] };
        if (!rB) return { t: 'PISO · RECTÁNGULO', l: ['Ahora toca la esquina contraria.'], b: [modeB, colB, ['CANCELAR', function () { rA = rB = null; }]] };
        var RT = rectTiles(), bx = rectBox(), cst = {}; for (var ck in C_PISO) cst[ck] = C_PISO[ck] * RT.t.length;
        return { t: 'PISO · ' + (bx.x1 - bx.x0 + 1) + ' x ' + (bx.y1 - bx.y0 + 1), l: [RT.t.length + ' casillas nuevas' + (RT.t.length ? ': ' + h.costTxt(cst) + '.' : '.') + (RT.skip ? ' Salto ' + RT.skip + ' donde no se puede (agua, construcciones o fuera de tu zona).' : '') + (RT.rc ? ' Cambio gratis el color de ' + RT.rc + ' casillas que ya tienen piso.' : ' Las que ya tienen piso quedan igual.'), 'Color: ' + (pisoDk ? 'oscuro, como el muelle.' : 'claro.') + ' El dron arma las casillas cuando está cerca.'], b: [['CONFIRMAR', rectGo, !RT.t.length && !RT.rc], colB, ['CANCELAR', function () { rA = rB = null; }]] };
      }
      if (t === 'piso') return { t: erase ? 'PISO · BORRANDO' : (pisoDk ? 'PISO OSCURO' : 'PISO DE CEMENTO'), l: ['Cada casilla: ' + h.costTxt(C_PISO) + '. Toca o mantén apretado y arrastra para pintar de cualquier forma.', 'El oscuro es el mismo cemento del muelle. Pintar encima del piso que ya pusiste le cambia el color, gratis.', 'El dron lo arma cuando está cerca. Sobre el piso van las pistas, las zonas de carga y los almacenes.'], b: [['MODO: PINTAR', function () { rectOn = true; erase = false; rA = rB = null; }], ['COLOR: ' + (pisoDk ? 'OSCURO' : 'CLARO'), function () { pisoDk = !pisoDk; erase = false; }], er('CASILLAS'), ['LISTO', function () { setTool(null); }]] };
      if (t === 'transito') return { t: erase ? 'PISTAS · BORRANDO' : 'PISTA DE TRÁNSITO', l: ['Pinta sobre el piso por dónde andan los camiones. Solo andan por aquí, y nunca se montan: cada uno espera al otro.'], b: [er('PISTA'), ['LISTO', function () { setTool(null); }]] };
      if (t === 'carga') return { t: erase ? 'ZONA DE CARGA · BORRANDO' : 'ZONA DE CARGA', l: ['Pinta sobre el piso la plataforma donde se junta lo que llega (hasta ' + CARGA_CAP + ' por casilla). Con los estacionamientos pegados forma una nave con muro, techo y portones.', 'Las cosas entran y salen solo por los CARGADORES.'], b: [er('ZONA'), ['LISTO', function () { setTool(null); }]] };
      if (t === 'ctEnv' || t === 'ctRec') { var env = t === 'ctEnv'; return { t: (env ? 'CONTAINERS · ENVÍO' : 'CONTAINERS · RECEPCIÓN') + (erase ? ' · BORRANDO' : ''), l: [env ? 'Pinta sobre el piso el patio donde se llenan los containers: cada casilla es un container de ' + CT_CAP + ' cosas (pueden ir mezcladas). Un cargador verde desde aquí los llena; lleno, la grúa pluma lo sube al barco.' : 'Pinta sobre el piso el patio donde la grúa pluma deja los containers que traen los barcos. Un cargador rojo desde aquí los vacía hacia cintas o almacenes.', 'Mantén apretado y arrastra para pintar varias casillas.'], b: [er('PATIO'), ['LISTO', function () { setTool(null); }]] }; }
      if (t === 'estac') return { t: erase ? 'ESTACIONAMIENTO · BORRANDO' : 'ESTACIONAMIENTO', l: ['Pinta las casillas donde se estacionan los camiones para cargar: van pegadas a la zona de carga y por fuera tienen que dar a una pista.', 'Los camiones solo cargan en estas casillas.'], b: [er('CASILLAS'), ['LISTO', function () { setTool(null); }]] };
      if (t === 'puerto') {
        if (pPend && pPend.n) { var pc = portCost(pPend.n), pin = pPend.io === 'in'; return { t: 'CARGADOR · ' + pPend.n + ' CASILLAS · ' + (pin ? 'ENTRADA' : 'SALIDA'), l: [pPend.why || (!zone(pPend.x, pPend.y) && !almAt(pPend.x, pPend.y) && h.airKind && h.airKind(pPend.x, pPend.y) ? (pin ? 'Verde: lo que traiga una cinta a la punta entra a las cajas de suministros.' : 'Rojo (descargador): saca lo que traen las cajas de suministros hacia una cinta en la punta.') : (!zone(pPend.x, pPend.y) && almAt(pPend.x, pPend.y) ? (pin ? 'Verde: lo que traiga una cinta a la punta se guarda en el almacén.' : 'Rojo (descargador): saca lo que hay guardado en el almacén hacia una cinta en la punta.') : pin ? 'Verde: lo que traiga una cinta a la punta entra a la zona de carga.' : 'Rojo: saca lo que hay en la zona de carga hacia una cinta en la punta.')), 'Cuesta ' + h.costTxt(pc) + '.'], b: [[pin ? 'CAMBIAR A SALIDA' : 'CAMBIAR A ENTRADA', function () { pPend.io = pin ? 'out' : 'in'; }], ['✓', portConfirm, !!pPend.why || !h.payable(pc), 'prim'], ['CANCELAR', function () { pPend = null; }]] }; }
        return { t: 'CARGADOR DE METAL', l: [pPend ? 'Paso 2: toca hacia afuera de la nave, en línea recta, de ' + PORT_MIN + ' a ' + PORT_MAX + ' casillas.' : 'Paso 1: toca una casilla del borde de la zona de carga, de un patio de containers o de un almacén (en el almacén, rojo = descargador: saca lo guardado).', 'Verde = entrada, rojo = salida. Sin piezas mecánicas: ' + h.costTxt(portCost(PORT_MIN)) + ' con 2 casillas, y ' + h.costTxt(C_PORT_T) + ' por cada casilla más.'], b: [['LISTO', function () { pPend = null; setTool(null); }]] };
      }
      if (t === 'camion') { var mx = TRUCK_MAX[h.lv()] || 8; return { t: 'CAMIÓN DE CARGA · ' + lg.tr.length + '/' + mx, l: ['Cuesta ' + h.costTxt(C_TRUCK) + ' (el caucho es para las ruedas: sale de la refinería). Lleva ' + TRUCK_CAP + ' por viaje y gasta poca gasolina.', 'Toca un estacionamiento: ahí espera, se llena, va al almacén por las pistas y vuelve.'], b: [['LISTO', function () { setTool(null); }]] }; }
      if (t === 'almacen') {
        if (aPend && aPend.ph === 'entradas') { var c = almCost(aPend); return { t: 'ALMACÉN · ENTRADAS', l: ['Paso 2: toca casillas del borde para poner entradas (afuera debe haber una pista). Tiene ' + aPend.ent.length + '.', 'Paso 3: confirma y el dron arma la obra. Cuesta ' + h.costTxt(c) + '.'], b: [['CONFIRMAR', almConfirm, !aPend.ent.length || !h.payable(c), 'prim'], ['CANCELAR', function () { aPend = null; }]] }; }
        if (aPend && aPend.r) return { t: 'ALMACÉN ' + aPend.r.w + ' x ' + aPend.r.h, l: [aPend.why || 'Paso 1 listo: el área completa del almacén. Sigue con las entradas.'], b: [['SEGUIR: ENTRADAS', almArea, !!aPend.why, 'prim'], ['CANCELAR', function () { aPend = null; }]] };
        return { t: 'ALMACÉN', l: ['Paso 1: toca dos esquinas para marcar el área completa (de ' + ALM_MIN + ' x ' + ALM_MIN + ' a ' + ALM_MAX + ' x ' + ALM_MAX + ', sobre piso de cemento).', 'Paso 2: las entradas. Paso 3: la obra.', 'Cada casilla de adentro guarda ' + BAY + ' de un material.'], b: aPend ? [['CANCELAR', function () { aPend = null; }]] : [], h: aPend ? 'Ahora toca la esquina opuesta.' : 'Toca una esquina del almacén.' };
      }
      return null;
    }
    var setTool = function () {};
    function clear() { rA = rB = null; aPend = null; pPend = null; erase = false; tool = null; paintOn = false; lastPaint = null; }

    // ---- guardar ----
    function serialize() {
      var lg = L(), f = Object.keys(lg.f).map(function (k) { return k + (lg.f[k] >= 1 ? '' : '~'); }).join(';'), fd = Object.keys(lg.dk || {}).filter(function (k) { return lg.f[k] !== undefined; }).join(';'), z = Object.keys(lg.z).map(function (k) { return k + ':' + lg.z[k]; }).join(';');
      return { f: f, fd: fd || undefined, z: z, cb: lg.cb, ct: lg.ct, pt: lg.pt.map(function (q) { var o2 = { id: q.id, x: q.x, y: q.y, d: q.d, n: q.n, io: q.io, p: +(+q.p).toFixed(2) }; if (q.f) o2.f = q.f; if (q.f && q.f2) o2.f2 = q.f2; if (q.it && q.it.length) o2.it = q.it.map(function (it) { return [it.k, +(+it.p || 0).toFixed(2)]; }); return o2; }), al: lg.al.map(function (a) { var oa = { id: a.id, x0: a.x0, y0: a.y0, w: a.w, h: a.h, ent: a.ent, ph: a.ph, p: +(+a.p).toFixed(2), bay: a.bay }; if (a.ok && a.ok.length) oa.ok = a.ok; return oa; }), tr: lg.tr.map(function (t) { return { id: t.id, x: +t.x.toFixed(2), y: +t.y.toFixed(2), home: t.home, load: t.load, col: t.col, fu: t.fu === undefined ? 1 : +(+t.fu).toFixed(2), fa: t.fa || undefined }; }) };
    }
    function parse(o, names) {
      var lg = { f: {}, z: {}, cb: {}, al: [], tr: [], pt: [], dk: {} }; if (!o || typeof o !== 'object') return lg; zVer++;
      String(o.f || '').split(';').slice(0, 6000).forEach(function (s) { var m = /^(-?\d+),(-?\d+)(~?)$/.exec(s); if (m) lg.f[m[1] + ',' + m[2]] = m[3] ? 0 : 1; });
      String(o.fd || '').split(';').slice(0, 6000).forEach(function (s) { if (/^-?\d+,-?\d+$/.test(s) && lg.f[s] !== undefined) lg.dk[s] = 1; });
      String(o.z || '').split(';').slice(0, 6000).forEach(function (s) { var m = /^(-?\d+),(-?\d+):([tcekv])$/.exec(s); if (m && lg.f[m[1] + ',' + m[2]] !== undefined) lg.z[m[1] + ',' + m[2]] = m[3]; });
      lg.ct = {}; if (o.ct && typeof o.ct === 'object') for (var kc in o.ct) if ((lg.z[kc] === 'k' || lg.z[kc] === 'v') && o.ct[kc]) { var cn = { it: {}, c: Math.max(0, Math.min(5, o.ct[kc].c | 0)) }, tot = 0; for (var itc in (o.ct[kc].it || {})) if (names[itc] && tot < CT_CAP) { var vv = Math.max(0, Math.min(CT_CAP - tot, o.ct[kc].it[itc] | 0)); if (vv) { cn.it[itc] = vv; tot += vv; } } lg.ct[kc] = cn; }
      if (o.cb && typeof o.cb === 'object') for (var k in o.cb) if (lg.z[k] === 'c' && o.cb[k]) { var c = {}; for (var it in o.cb[k]) if (names[it]) c[it] = Math.max(0, Math.min(CARGA_CAP, o.cb[k][it] | 0)); lg.cb[k] = c; }
      (Array.isArray(o.al) ? o.al : []).slice(0, 20).forEach(function (a) { if (!a || typeof a.x0 !== 'number') return; var w = Math.max(ALM_MIN, Math.min(ALM_MAX, a.w | 0)), hh = Math.max(ALM_MIN, Math.min(ALM_MAX, a.h | 0)), bay = {}; if (a.bay) for (var b in a.bay) { var v = a.bay[b]; if (!v) continue; var it3 = {}, nn = 0; if (v.it && typeof v.it === 'object') { for (var k4 in v.it) if (names[k4]) { var c4 = Math.max(0, Math.min(BAY - nn, v.it[k4] | 0)); if (c4) { it3[k4] = c4; nn += c4; } } } else if (names[v.k]) { nn = Math.max(0, Math.min(BAY, v.n | 0)); if (nn) it3[v.k] = nn; } if (nn) bay[b] = { it: it3, n: nn }; }
        lg.al.push({ id: String(a.id || 'a').slice(0, 10), x0: a.x0 | 0, y0: a.y0 | 0, w: w, h: hh, ent: (Array.isArray(a.ent) ? a.ent : []).slice(0, 8).map(function (e) { return [e[0] | 0, e[1] | 0]; }), ph: a.ph === 'listo' ? 'listo' : 'obra', p: Math.min(1, Math.max(0, +a.p || 0)), bay: bay }); var okL = Array.isArray(a.ok) ? a.ok.filter(function (k) { return typeof k === 'string' && names[k]; }).slice(0, 8) : []; if (okL.length) lg.al[lg.al.length - 1].ok = okL; });
      (Array.isArray(o.pt) ? o.pt : []).slice(0, 40).forEach(function (q) { if (!q || typeof q.x !== 'number') return; var qx = q.x | 0, qy = q.y | 0, inZ = 'ckv'.indexOf(lg.z[qx + ',' + qy] || 'x') >= 0, inA = lg.al.some(function (a) { return qx >= a.x0 && qy >= a.y0 && qx < a.x0 + a.w && qy < a.y0 + a.h; }); /* también los de almacén y de puntos de helicóptero (antes se perdían al cargar) */
        var nq = { id: String(q.id || 'p').slice(0, 10), x: qx, y: qy, d: Math.max(0, Math.min(3, q.d | 0)), n: Math.max(PORT_MIN, Math.min(PORT_MAX, q.n | 0)), io: q.io === 'out' ? 'out' : 'in', p: Math.max(0, Math.min(1, +q.p || 0)), it: [] }; if (typeof q.f === 'string' && names[q.f]) { nq.f = q.f; if (typeof q.f2 === 'string' && names[q.f2] && q.f2 !== q.f) nq.f2 = q.f2; } if (Array.isArray(q.it)) nq.it = q.it.slice(0, 2 * PORT_MAX).filter(function (it) { return Array.isArray(it) && names[it[0]]; }).map(function (it) { return { k: it[0], p: Math.max(0, Math.min(nq.n, +it[1] || 0)) }; }); void inZ; void inA; lg.pt.push(nq); });
      (Array.isArray(o.tr) ? o.tr : []).slice(0, 16).forEach(function (t) { if (!t || typeof t.home !== 'string') return; var ld = {}; if (t.load) for (var k2 in t.load) if (names[k2]) ld[k2] = Math.max(0, Math.min(TRUCK_CAP, t.load[k2] | 0)); var hp = P(t.home); lg.tr.push({ id: String(t.id || 't').slice(0, 10), x: Math.floor(+t.x || hp[0]) + 0.5, y: Math.floor(+t.y || hp[1]) + 0.5, a: 0, home: t.home, ph: 'volver', load: ld, path: null, w: 0, col: /^[WBGNK]$/.test(t.col) ? t.col : null, fu: Math.max(0, Math.min(1, t.fu === undefined ? 1 : +t.fu || 0)), fa: typeof t.fa === 'string' ? t.fa.slice(0, 10) : undefined, goal: function (x, y) { return K(x, y) === t.home; } }); });
      return lg;
    }
    function selected() { return !!sel; }
    // la logística de otro jugador (su estado ya está puesto como st): solo se dibuja, con cachés propios para no mezclar con la tuya
    function drawOnly(AM, ctx) {
      var s0 = sel, a0 = aPend, p0 = pPend, bc0 = bc, zc0 = zc, zv0 = zVer, ra0 = roofA, t0 = tool, lg = L();
      sel = null; aPend = null; pPend = null; tool = null; bc = { lg: null, v: -1, t: -9 }; zc = { v: -1 }; zVer = zv0 + 1000003; roofA = lg._roofA || (lg._roofA = {});
      try { draw(AM, ctx); } finally { sel = s0; aPend = a0; pPend = p0; bc = bc0; zc = zc0; zVer = zv0; roofA = ra0; tool = t0; }
    }
    return { _resv: function () { return resv; }, sim: sim, covered: covered, lane: function (x, y) { return zone(x, y) === 't' && floor(x, y) >= 1; },
      tap: tap, paint: paint, wantsPaint: wantsPaint, card: card, selectAt: selectAt, selected: selected, update: update, accept: accept, at: at, floor: floor, stock: stock, put: put, delAt: delAt, delDone: delDone, floorAt: floor, busy: function (x, y) { return floor(x, y) >= 0 || !!almAt(x, y); }, portApi: function () { return portApi; }, covered: function () { return Object.keys(L().f).map(P); }, take: take,
      cmdTap: cmdTap, drawRoute: drawRoute, picking: function () { return !!pickT; }, endPick: function () { pickT = null; }, clearSel: function () { sel = null; pickT = null; },
      clear: clear, serialize: serialize, parse: parse, drawOnly: drawOnly, setToolFn: function (f) { setTool = f; }, resetResv: function () { resv = {}; }
    };
  }
  root.ExorLogi = { create: create };
})(typeof window !== 'undefined' ? window : globalThis);

;(function (r) { (r.__EXV = r.__EXV || {})['logistics.js'] = '0.7.28.3'; /*EXV*/ })(typeof window !== 'undefined' ? window : globalThis);
