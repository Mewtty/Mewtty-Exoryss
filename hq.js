// HQ: la estación espacial de cada jugador. Guarda materiales que no se pierden aunque pierdas la base,
// se agranda con mejoras y recibe/manda cohetes desde la lanzadera del planeta.
// Se guarda en localStorage (exoryss_hq) y, con sesión, en Firebase exo/hq/<uid> { s: texto, t }.
(function (root) {
  'use strict';
  var KEY = 'exoryss_hq', ROCKET = 40;
  var RES = ['madera', 'hojas', 'paja', 'agua', 'tierra', 'piedra', 'oscura', 'mortero', 'hierro', 'litio', 'piezas', 'carbon', 'arena', 'metal', 'silicio', 'fertilizante', 's_roble', 's_pino', 's_acacia', 's_palmera', 's_ceiba', 's_arbolPantano', 's_arbusto', 'cobre', 'azufre', 'cobalto', 'plata', 'oro', 'bauxita', 'wolframio', 'estano', 'niquel', 'menaTi', 'titanio', 'cromo', 'uranio', 'platino', 'molibdeno', 'iridio', 'osmio', 'pizarra', 'granito', 'basalto', 'obsidiana', 'vidrio', 'caucho', 'cable', 'circuito', 'procesador', 'carbonN', 'aluminio', 'polvora', 'a99', 'a99L', 'a99P', 'wolfR'];
  var NAMES = { madera: 'Madera', hojas: 'Hojas', paja: 'Paja', agua: 'Agua', tierra: 'Tierra', piedra: 'Piedra', oscura: 'Roca', mortero: 'Cemento', hierro: 'Hierro', litio: 'Litio', piezas: 'Piezas mecánicas', carbon: 'Carbón', carbonN: 'Carbón natural', aluminio: 'Aluminio', polvora: 'Pólvora', a99: 'Munición A-99', a99L: 'Munición A-99 ligera', a99P: 'Munición A-99 perforante', arena: 'Arena', metal: 'Metal', silicio: 'Silicio', fertilizante: 'Fertilizante', s_roble: 'Semilla de roble', s_pino: 'Semilla de pino', s_acacia: 'Semilla de acacia', s_palmera: 'Coco de palmera', s_ceiba: 'Semilla de ceiba', s_arbolPantano: 'Semilla de árbol de pantano', s_arbusto: 'Semilla de arbusto', cobre: 'Cobre', azufre: 'Azufre', cobalto: 'Cobalto', plata: 'Plata', oro: 'Oro', bauxita: 'Bauxita', wolframio: 'Wolframio', estano: 'Estaño', niquel: 'Níquel', menaTi: 'Mena de titanio', titanio: 'Titanio', wolfR: 'Wolframio refinado', cromo: 'Cromo', uranio: 'Uranio', platino: 'Platino', molibdeno: 'Molibdeno', iridio: 'Iridio', osmio: 'Osmio', pizarra: 'Pizarra', granito: 'Granito', basalto: 'Basalto', obsidiana: 'Obsidiana', vidrio: 'Vidrio', caucho: 'Caucho', cable: 'Cable', circuito: 'Componentes eléctricos', procesador: 'Procesadores' };
  // lo que más vale primero (así se ordenan las listas)
  var VALUE = ['iridio', 'osmio', 'platino', 'uranio', 'titanio', 'menaTi', 'wolfR', 'cromo', 'molibdeno', 'oro', 'plata', 'wolframio', 'cobalto', 'niquel', 'estano', 'bauxita', 'aluminio', 'a99', 'a99L', 'a99P', 'polvora', 'silicio', 'litio', 'metal', 'hierro', 'piezas', 'carbon', 'carbonN', 'arena', 'oscura', 'mortero', 'piedra', 'tierra', 'madera', 'paja', 'agua', 'hojas', 'fertilizante', 'cobre', 'azufre', 'obsidiana', 'basalto', 'granito', 'pizarra'];
  // capacidad del almacén por nivel
  // límite por material (V0.7.21): 2500 de cada uno, 7500 de los básicos; cada mejora del almacén lo multiplica por 1,5
  var CAP_K = 2500, CAP_B = 7500, BASICK = { piedra: 1, madera: 1, hojas: 1, tierra: 1, arena: 1 }, CAP_M = [1, 1.5, 2.25];
  function isBasic(k) { return !!BASICK[k] || k.slice(0, 2) === 's_'; }
  // cohetes: el pequeño de hierro y cobre, el mediano de placas de metal y el grande de titanio; la vuelta desde el HQ es gratis (cortesía del CC)
  var ROCKETS = { s: { n: 'Cohete pequeño', cap: 60, fuel: 20, t: 15, cost: { hierro: 40, cobre: 30, mortero: 20 } }, m: { n: 'Cohete mediano', cap: 150, fuel: 40, t: 25, cost: { metal: 60, hierro: 30, caucho: 6, circuito: 4 } }, l: { n: 'Cohete grande', cap: 300, fuel: 70, t: 40, cost: { titanio: 60, metal: 40, caucho: 10, circuito: 8, procesador: 2 } } };
  // mejoras: cuánto cuestan (se pagan con lo que hay en el HQ) y qué piden antes
  var UP = {
    // V0.7.21: se pagan solo con Exos y la obra demora (t en minutos)
    estacion: { name: 'Ampliar estación', max: 4, desc: 'La estación crece y abre lugar para módulos nuevos.',
      cost: [null, null, { ex: 300, t: 1 }, { ex: 850, t: 3 }, { ex: 1500, t: 5 }] },
    al: { name: 'Almacén', max: 2, min: 0, desc: 'Cada nivel multiplica por 1,5 lo que cabe de cada material.',
      cost: [null, { ex: 1900, t: 4 }, { ex: 4700, t: 5 }] },
    exportacion: { name: 'Área de exportación', max: 1, desc: 'Para vender: al agente Mewtty y en el mercado entre jugadores del Community Center. Es gratis: así sacas tus primeros Exos.',
      cost: [null, { ex: 0, t: 2 }] },
    recepcion: { name: 'Área de recepción', max: 1, desc: 'Donde llega lo que compres en los mercados del Community Center. Es gratis.',
      cost: [null, { ex: 0, t: 2 }] },
    cc: { name: 'Community Center', max: 1, need: { estacion: 3 }, locked: true, desc: 'Taller para diseñar máquinas nuevas y proponerlas. Todavía no se puede usar.',
      cost: [null, { ex: 1050, t: 4 }] }
  };
  function fresh() { return { v: 1, estacion: 1, almacen: 1, al: 0, exportacion: 0, recepcion: 0, cc: 0, inv: {}, down: [], pad: 0, t: 0, ex: 0, mw: null, bld: null, dock: null }; }
  var hq = fresh(), listeners = [], loadedNet = false;
  function fix(o) {
    var h = fresh(); if (!o || typeof o !== 'object') return h;
    ['estacion', 'almacen', 'al', 'exportacion', 'recepcion', 'cc', 'pad', 't', 'ex'].forEach(function (k) { if (typeof o[k] === 'number' && isFinite(o[k])) h[k] = Math.max(0, Math.floor(o[k])); });
    h.estacion = Math.max(1, Math.min(UP.estacion.max, h.estacion)); h.almacen = Math.max(1, Math.min(5, h.almacen));
    // el almacén viejo (5 niveles por total) pasa al nuevo (2 mejoras por material) sin perder lo pagado
    if (typeof o.al !== 'number') h.al = h.almacen >= 5 ? 2 : h.almacen >= 3 ? 1 : 0; h.al = Math.max(0, Math.min(2, h.al));
    if (o.bld && typeof o.bld === 'object' && UP[o.bld.k] && typeof o.bld.end === 'number') h.bld = { k: o.bld.k, lv: Math.max(1, Math.min(UP[o.bld.k].max, o.bld.lv | 0)), end: o.bld.end };
    if (o.dock && typeof o.dock === 'object' && ROCKETS[o.dock.k]) { var dm = {}; RES.forEach(function (k) { var v = o.dock.m && o.dock.m[k]; if (typeof v === 'number' && v > 0) dm[k] = Math.floor(v); }); h.dock = { k: o.dock.k, m: dm, go: o.dock.go ? 1 : 0 }; }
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
  function capK(k, al) { return Math.round((isBasic(k) ? CAP_B : CAP_K) * CAP_M[al === undefined ? hq.al || 0 : al]); }
  function cap() { return capK('hierro'); }
  // lugar que queda para un material (sin material: lo mínimo que queda entre todos, para textos)
  function free(k) { if (k) return Math.max(0, capK(k) - (hq.inv[k] || 0)); return capK('hierro'); }
  function fits(m) { for (var k in m) if (m[k] > free(k)) return k; return ''; }
  // la obra de una mejora termina sola cuando pasa su tiempo
  function tick() { if (hq.bld && Date.now() >= hq.bld.end) { hq[hq.bld.k] = hq.bld.lv; var nm = UP[hq.bld.k].name; hq.bld = null; save(); return nm; } return ''; }
  function has(c) { for (var k in c) if ((hq.inv[k] || 0) < c[k]) return false; return true; }
  function upInfo(k) {
    tick(); var u = UP[k], lv = hq[k] || 0, next = lv + 1;
    var r = { k: k, name: u.name, desc: u.desc, lv: lv, max: u.max, locked: !!u.locked, done: lv >= u.max };
    if (hq.bld && hq.bld.k === k) { r.bld = Math.max(0, hq.bld.end - Date.now()); r.bldLv = hq.bld.lv; }
    if (!r.done) {
      r.cost = u.cost[next]; r.why = '';
      if (u.need) for (var n in u.need) if ((hq[n] || 0) < u.need[n]) r.why = 'Necesita ' + UP[n].name.toLowerCase() + ' nivel ' + u.need[n] + '.';
      if (!r.why && hq.bld) r.why = hq.bld.k === k ? 'En obra.' : 'Ya hay una obra en curso: ' + UP[hq.bld.k].name.toLowerCase() + '.';
      if (!r.why && (hq.ex || 0) < r.cost.ex) r.why = 'Te faltan ' + (r.cost.ex - (hq.ex || 0)) + ' Exos (se ganan vendiendo en el Community Center).';
    }
    return r;
  }
  function upgrade(k) {
    var r = upInfo(k); if (r.done || r.why) return r.why || 'Ya está al máximo.';
    hq.ex = (hq.ex || 0) - r.cost.ex; hq.bld = { k: k, lv: r.lv + 1, end: Date.now() + r.cost.t * 60000 }; save(); return '';
  }
  // llega un cohete desde el planeta
  function receive(m) {
    var f = fits(m); if (f) return 'El almacén del HQ no tiene lugar para tanto ' + NAMES[f].toLowerCase() + ' (quedan ' + free(f) + ').';
    for (var k in m) if (m[k] > 0) hq.inv[k] = (hq.inv[k] || 0) + m[k];
    save(); return '';
  }
  // el cohete acoplado al HQ: su carga se baja a mano (lo que no cabe se queda arriba) y se carga con lo del HQ para mandarlo de vuelta
  function dockArrive(k, m) { hq.dock = { k: k, m: m || {}, go: 0 }; save(); }
  function dockCap() { return hq.dock ? ROCKETS[hq.dock.k].cap : 0; }
  function dockUnload(k, n) { var d = hq.dock; if (!d || d.go) return 0; n = Math.min(n, d.m[k] || 0, free(k)); if (n <= 0) return 0; d.m[k] -= n; if (!d.m[k]) delete d.m[k]; hq.inv[k] = (hq.inv[k] || 0) + n; save(); return n; }
  function dockLoad(k, n) { var d = hq.dock; if (!d || d.go) return 0; n = Math.min(n, hq.inv[k] || 0, dockCap() - total(d.m)); if (n <= 0) return 0; hq.inv[k] -= n; if (hq.inv[k] <= 0) delete hq.inv[k]; d.m[k] = (d.m[k] || 0) + n; save(); return n; }
  function dockSend() { if (!hq.dock) return 'No hay cohete en el muelle.'; hq.dock.go = 1; save(); return ''; }
  function dockTake() { var d = hq.dock; if (!d || !d.go) return null; hq.dock = null; save(); return d; }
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
    RES: RES, NAMES: NAMES, VALUE: VALUE, ROCKET: ROCKET, ROCKETS: ROCKETS, UP: UP, cap: cap, capK: capK, isBasic: isBasic, free: free, fits: fits, total: total, tick: tick,
    upInfo: upInfo, upgrade: upgrade, receive: receive, sendDown: sendDown, takeDown: takeDown, setPad: setPad,
    dockArrive: dockArrive, dockCap: dockCap, dockUnload: dockUnload, dockLoad: dockLoad, dockSend: dockSend, dockTake: dockTake
  };
})(window);

;(function (r) { (r.__EXV = r.__EXV || {})['hq.js'] = '0.7.29.6'; /*EXV*/ })(typeof window !== 'undefined' ? window : globalThis);
