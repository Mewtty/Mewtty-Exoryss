// HQ: la estación espacial de cada jugador. Guarda materiales que no se pierden aunque pierdas la base,
// se agranda con mejoras y recibe/manda cohetes desde la lanzadera del planeta.
// Se guarda en localStorage (exoryss_hq) y, con sesión, en Firebase exo/hq/<uid> { s: texto, t }.
(function (root) {
  'use strict';
  var KEY = 'exoryss_hq', ROCKET = 40;
  var RES = ['madera', 'hojas', 'paja', 'agua', 'tierra', 'piedra', 'oscura', 'mortero', 'hierro', 'litio', 'piezas', 'carbon', 'arena', 'metal', 'silicio', 'fertilizante', 's_roble', 's_pino', 's_acacia', 's_palmera', 's_ceiba', 's_arbolPantano', 's_arbusto', 'cobre', 'azufre', 'cobalto', 'plata', 'oro', 'bauxita', 'wolframio', 'estano', 'niquel', 'menaTi', 'titanio', 'cromo', 'uranio', 'platino', 'molibdeno', 'iridio', 'osmio', 'pizarra', 'granito', 'basalto', 'obsidiana', 'vidrio', 'caucho', 'cable', 'circuito', 'procesador'];
  var NAMES = { madera: 'Madera', hojas: 'Hojas', paja: 'Paja', agua: 'Agua', tierra: 'Tierra', piedra: 'Piedra', oscura: 'Roca', mortero: 'Cemento', hierro: 'Hierro', litio: 'Litio', piezas: 'Piezas mecánicas', carbon: 'Carbón', arena: 'Arena', metal: 'Metal', silicio: 'Silicio', fertilizante: 'Fertilizante', s_roble: 'Semilla de roble', s_pino: 'Semilla de pino', s_acacia: 'Semilla de acacia', s_palmera: 'Coco de palmera', s_ceiba: 'Semilla de ceiba', s_arbolPantano: 'Semilla de árbol de pantano', s_arbusto: 'Semilla de arbusto', cobre: 'Cobre', azufre: 'Azufre', cobalto: 'Cobalto', plata: 'Plata', oro: 'Oro', bauxita: 'Bauxita', wolframio: 'Wolframio', estano: 'Estaño', niquel: 'Níquel', menaTi: 'Mena de titanio', titanio: 'Titanio', cromo: 'Cromo', uranio: 'Uranio', platino: 'Platino', molibdeno: 'Molibdeno', iridio: 'Iridio', osmio: 'Osmio', pizarra: 'Pizarra', granito: 'Granito', basalto: 'Basalto', obsidiana: 'Obsidiana', vidrio: 'Vidrio', caucho: 'Caucho', cable: 'Cable', circuito: 'Componentes eléctricos', procesador: 'Procesador' };
  // lo que más vale primero (así se ordenan las listas)
  var VALUE = ['iridio', 'osmio', 'platino', 'uranio', 'titanio', 'menaTi', 'cromo', 'molibdeno', 'oro', 'plata', 'wolframio', 'cobalto', 'niquel', 'estano', 'bauxita', 'silicio', 'litio', 'metal', 'hierro', 'piezas', 'carbon', 'arena', 'oscura', 'mortero', 'piedra', 'tierra', 'madera', 'paja', 'agua', 'hojas', 'fertilizante', 'cobre', 'azufre', 'obsidiana', 'basalto', 'granito', 'pizarra'];
  // capacidad del almacén por nivel
  var CAP = [0, 200, 400, 800, 1600, 3200];
  // mejoras: cuánto cuestan (se pagan con lo que hay en el HQ) y qué piden antes
  var UP = {
    estacion: { name: 'Ampliar estación', max: 4, desc: 'La estación crece y abre lugar para módulos nuevos.',
      cost: [null, null, { piedra: 60, mortero: 30, hierro: 10 }, { piedra: 150, mortero: 80, hierro: 30, litio: 4 }, { oscura: 200, mortero: 160, hierro: 80, litio: 10 }] },
    almacen: { name: 'Almacén', max: 5, desc: 'Guarda más materiales en el espacio.',
      cost: [null, null, { piedra: 40, mortero: 20 }, { piedra: 80, mortero: 40, hierro: 10 }, { oscura: 120, mortero: 80, hierro: 30 }, { oscura: 240, mortero: 160, hierro: 60, litio: 6 }] },
    exportacion: { name: 'Área de exportación', max: 1, need: { estacion: 2 }, desc: 'Para vender: al agente Mewtty y en el mercado entre jugadores del Community Center.',
      cost: [null, { piedra: 80, mortero: 40, hierro: 20 }] },
    recepcion: { name: 'Área de recepción', max: 1, need: { estacion: 2 }, desc: 'Donde llega lo que compres en los mercados del Community Center.',
      cost: [null, { piedra: 80, mortero: 40, hierro: 20 }] },
    cc: { name: 'Community Center', max: 1, need: { estacion: 3 }, locked: true, desc: 'Taller para diseñar máquinas nuevas y proponerlas. Todavía no se puede usar.',
      cost: [null, { oscura: 150, mortero: 100, hierro: 50, litio: 8 }] }
  };
  function fresh() { return { v: 1, estacion: 1, almacen: 1, exportacion: 0, recepcion: 0, cc: 0, inv: {}, down: [], pad: 0, t: 0, ex: 0, mw: null }; }
  var hq = fresh(), listeners = [], loadedNet = false;
  function fix(o) {
    var h = fresh(); if (!o || typeof o !== 'object') return h;
    ['estacion', 'almacen', 'exportacion', 'recepcion', 'cc', 'pad', 't', 'ex'].forEach(function (k) { if (typeof o[k] === 'number' && isFinite(o[k])) h[k] = Math.max(0, Math.floor(o[k])); });
    h.estacion = Math.max(1, Math.min(UP.estacion.max, h.estacion)); h.almacen = Math.max(1, Math.min(UP.almacen.max, h.almacen));
    h.exportacion = Math.min(1, h.exportacion); h.recepcion = Math.min(1, h.recepcion); h.cc = Math.min(1, h.cc);
    if (o.inv && typeof o.inv === 'object') RES.forEach(function (k) { var v = o.inv[k]; if (typeof v === 'number' && v > 0) h.inv[k] = Math.floor(v); });
    if (Array.isArray(o.down)) h.down = o.down.slice(0, 6).filter(function (s) { return s && typeof s === 'object'; }).map(function (s) { var m = {}; RES.forEach(function (k) { if (typeof s[k] === 'number' && s[k] > 0) m[k] = Math.floor(s[k]); }); return m; });
    // lo que le compraste a Mewtty en su turno de ahora (para el límite por jugador)
    if (o.mw && typeof o.mw === 'object' && typeof o.mw.r === 'number') { h.mw = { r: o.mw.r | 0, b: {} }; RES.forEach(function (k) { var v = o.mw.b && o.mw.b[k]; if (typeof v === 'number' && v > 0) h.mw.b[k] = Math.floor(v); }); }
    return h;
  }
  function net() { return root.ExorNet && root.ExorNet.base; }
  function loadLocal() { try { var s = localStorage.getItem(KEY); if (s) hq = fix(JSON.parse(s)); } catch (e) {} }
  loadLocal();
  function emit() { listeners.forEach(function (f) { try { f(hq); } catch (e) {} }); }
  function save() {
    hq.t = Date.now();
    var s = JSON.stringify(hq);
    try { localStorage.setItem(KEY, s); } catch (e) {}
    var n = net(); if (n && n.hqSave) n.hqSave(s);
    emit();
  }
  // con sesión: lo de Firebase manda (es lo que sigue aunque cambies de teléfono), salvo que lo local sea más nuevo
  function sync(cb) {
    var n = net(); if (!n || !n.hqLoad) { cb && cb(hq); return; }
    n.hqLoad(function (str) {
      if (typeof str === 'string' && str) { try { var o = fix(JSON.parse(str)); if (!loadedNet || o.t >= hq.t) hq = o; } catch (e) {} }
      else if (str === '' && hq.t) n.hqSave(JSON.stringify(hq));
      loadedNet = true; try { localStorage.setItem(KEY, JSON.stringify(hq)); } catch (e) {}
      emit(); cb && cb(hq);
    });
  }
  function total(inv) { var n = 0; for (var k in inv) n += inv[k] || 0; return n; }
  function cap() { return CAP[hq.almacen] || 200; }
  function free() { return Math.max(0, cap() - total(hq.inv)); }
  function has(c) { for (var k in c) if ((hq.inv[k] || 0) < c[k]) return false; return true; }
  function upInfo(k) {
    var u = UP[k], lv = hq[k] || 0, next = lv + 1;
    var r = { k: k, name: u.name, desc: u.desc, lv: lv, max: u.max, locked: !!u.locked, done: lv >= u.max };
    if (!r.done) {
      r.cost = u.cost[next]; r.why = '';
      if (u.need) for (var n in u.need) if ((hq[n] || 0) < u.need[n]) r.why = 'Necesita ' + UP[n].name.toLowerCase() + ' nivel ' + u.need[n] + '.';
      if (!r.why && !has(r.cost)) r.why = 'Faltan materiales en el HQ (llegan con los cohetes).';
    }
    return r;
  }
  function upgrade(k) {
    var r = upInfo(k); if (r.done || r.why) return r.why || 'Ya está al máximo.';
    for (var c in r.cost) hq.inv[c] -= r.cost[c];
    hq[k] = r.lv + 1; save(); return '';
  }
  // llega un cohete desde el planeta
  function receive(m) {
    var n = total(m); if (n > free()) return 'El almacén del HQ no tiene lugar (quedan ' + free() + ').';
    for (var k in m) if (m[k] > 0) hq.inv[k] = (hq.inv[k] || 0) + m[k];
    save(); return '';
  }
  // mandar un cohete al planeta: queda en camino hasta que tu base lo reciba en la lanzadera
  function sendDown(m) {
    if (!hq.pad) return 'Primero construye una lanzadera en tu base del planeta.';
    if (hq.down.length >= 3) return 'Ya hay 3 cohetes en camino.';
    var n = 0; for (var k in m) { if ((hq.inv[k] || 0) < m[k]) return 'No hay tanto ' + NAMES[k].toLowerCase() + '.'; n += m[k]; }
    if (!n) return 'El cohete está vacío.'; if (n > ROCKET) return 'Un cohete lleva hasta ' + ROCKET + '.';
    for (k in m) hq.inv[k] -= m[k];
    hq.down.push(m); save(); return '';
  }
  function takeDown() { if (!hq.down.length) return null; var m = hq.down.shift(); save(); return m; }
  function setPad(v) { if ((hq.pad ? 1 : 0) !== (v ? 1 : 0)) { hq.pad = v ? 1 : 0; save(); } }
  root.ExorHQ = {
    get: function () { return hq; }, sync: sync, save: save, on: function (f) { listeners.push(f); },
    RES: RES, NAMES: NAMES, VALUE: VALUE, ROCKET: ROCKET, UP: UP, cap: cap, free: free, total: total,
    upInfo: upInfo, upgrade: upgrade, receive: receive, sendDown: sendDown, takeDown: takeDown, setPad: setPad
  };
})(window);

;(function (r) { (r.__EXV = r.__EXV || {})['hq.js'] = '0.7.20.1'; /*EXV*/ })(typeof window !== 'undefined' ? window : globalThis);
