// Exoryss · el aeropuerto: torre de control (con el panel aéreo), hangar de placas de metal y titanio (ahí se arman los
// helicópteros; más adelante, aviones), remolcador que los saca, helipuertos, estacionamientos con surtidor de gasolina,
// puntos de carga (cajas de suministros de 2 x 2 que se llenan por cinta) y puntos de descarga. Vive en st.air.
// El primer helicóptero es uno liviano tipo explorador, sin armas, que lleva una caja colgando de un gancho.
(function (root) {
  'use strict';
  var DIRV = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  var C_TORRE = { metal: 40, titanio: 20, mortero: 40, vidrio: 10, circuito: 4 }, C_HANGAR = { metal: 150, titanio: 80, mortero: 100 }, C_HPAD = { mortero: 30, metal: 6 };
  var C_EST = { mortero: 40, metal: 20, hierro: 10 }, C_PK = { mortero: 2, metal: 1 }, C_DP = { mortero: 2, metal: 1 }; // carga y descarga: por casilla pintada
  var C_HELI = { metal: 60, titanio: 25, vidrio: 12, caucho: 8, circuito: 6, procesador: 2 };
  var TW_MAX = 1, HG_MAX = 2, HP_MAX = 6, HE_MAX = 4, AREA_MAX = 6, AREA_TILES = 300, HG_LONG = 12, HG_DEEP = 9, HELI_BUILD = 30;
  var HL = 3.0, ROT_D = 3.4, SPD = 6, CLIMB = 1 / 2.5, SPIN_UP = 1 / 3, SPIN_DOWN = 1 / 5;
  // gasolina: tanque de 30 L; gasta 0,22 L por casilla volada y 0,1 L/s colgando la caja; sale del hangar con la mitad o más
  var TANK = 30, BURN = 0.22, HOVER = 0.1, HG_TANK = 40, EST_TANK = 60, FILL = 2, BOX_CAP = 60, HOOK_T = 2.2;
  var MODEL = { ligero: 'Helicóptero liviano · tipo explorador' };

  function create(h) {
    var st = function () { return h.st(); }, quad = h.quad, time = 0;
    var tool = null, sel = null, pend = null, pick = null, list = null, NOA = null, alerted = {}, erase = false, lastP = null, curA = null;
    function S() { var s = st(); if (!s) { NOA = NOA || {}; return fix(NOA); } if (!s.air) s.air = {}; return fix(s.air); }
    function fix(o) { ['tw', 'hg', 'hp', 'he', 'es', 'pk', 'dp'].forEach(function (k) { o[k] = o[k] || []; }); return o; }
    function nid(p) { return p + Date.now().toString(36).slice(-5) + Math.floor(Math.random() * 36).toString(36); }
    function inRect(r, x, y) { return x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h; }
    function byId(L, id) { if (!id) return null; for (var i = 0; i < L.length; i++) if (L[i].id === id) return L[i]; return null; }

    // ---- consultas ----
    function r3(t) { return { x: t.x, y: t.y, w: 3, h: 3 }; }
    function r4(t) { return { x: t.x, y: t.y, w: 4, h: 4 }; }
    function esR(t) { return { x: t.x, y: t.y, w: 5, h: 4 }; } // losa de 4 x 4 + la franja de 1 x 4 del surtidor, al costado
    function hgR(g) { return { x: g.x, y: g.y, w: g.r % 2 ? HG_LONG : HG_DEEP, h: g.r % 2 ? HG_DEEP : HG_LONG }; }
    function cen(r) { return { x: r.x + r.w / 2, y: r.y + r.h / 2 }; }
    // la plataforma pintada frente al portón (5 de ancho, 4 de hondo): ahí el remolcador deja el helicóptero
    function apronR(g) { var r = hgR(g), c = cen(r); if (g.r === 1) return { x: Math.floor(c.x) - 2, y: r.y + r.h, w: 5, h: 4 }; if (g.r === 3) return { x: Math.floor(c.x) - 2, y: r.y - 4, w: 5, h: 4 }; if (g.r === 0) return { x: r.x + r.w, y: Math.floor(c.y) - 2, w: 4, h: 5 }; return { x: r.x - 4, y: Math.floor(c.y) - 2, w: 4, h: 5 }; }
    function find(L, R, x, y) { for (var i = 0; i < L.length; i++) if (inRect(R(L[i]), x, y)) return L[i]; return null; }
    function twAt(x, y) { return find(S().tw, r3, x, y); }
    function hpAt(x, y) { return find(S().hp, r3, x, y); }
    function hgAt(x, y) { return find(S().hg, hgR, x, y); }
    function apAt(x, y) { return find(S().hg, apronR, x, y); }
    function esAt(x, y) { return find(S().es, esR, x, y); }
    // puntos de carga y descarga: casillas pintadas a gusto (a.t), y cada 2 x 2 armado (alineado a la grilla par) es un lugar para una caja (a.bx)
    function TK(x, y) { return x + ',' + y; }
    function TP(k) { var i = k.indexOf(','); return [+k.slice(0, i), +k.slice(i + 1)]; }
    function areaAt(L, x, y) { var k = TK(x, y); for (var i = 0; i < L.length; i++) if (L[i].t && L[i].t[k] !== undefined) return L[i]; return null; }
    function pkAt(x, y) { return areaAt(S().pk, x, y); }
    function dpAt(x, y) { return areaAt(S().dp, x, y); }
    function built(a, x, y) { return (a.t[TK(x, y)] || 0) >= 1; }
    function slots(a) { if (a._s && a._sv === a.v) return a._s; var o = [], seen = {};
      for (var k in a.t) { if (a.t[k] < 1) continue; var p = TP(k), sx = Math.floor(p[0] / 2) * 2, sy = Math.floor(p[1] / 2) * 2, sk = TK(sx, sy); if (seen[sk]) continue; seen[sk] = 1; if (built(a, sx, sy) && built(a, sx + 1, sy) && built(a, sx, sy + 1) && built(a, sx + 1, sy + 1)) o.push(sk); }
      o.sort(); a._s = o; a._sv = a.v; return o; }
    function slotC(sk) { var p = TP(sk); return { x: p[0] + 1, y: p[1] + 1 }; }
    function areaCen(a) { var sx = 0, sy = 0, n = 0; for (var k in a.t) { var p = TP(k); sx += p[0] + 0.5; sy += p[1] + 0.5; n++; } return n ? { x: sx / n, y: sy / n } : { x: 0, y: 0 }; }
    function areaBox(a) { var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (var k in a.t) { var p = TP(k); x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); } return { x0: x0, y0: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 }; }
    function nBoxes(a) { var n = 0; for (var k in a.bx) if (a.bx[k]) n++; return n; }
    function nTiles(a) { return Object.keys(a.t).length; }
    function at(x, y) { return twAt(x, y) || hgAt(x, y) || apAt(x, y) || hpAt(x, y) || esAt(x, y) || pkAt(x, y) || dpAt(x, y); }
    function heliNear(x, y, r) { var L = S().he, b = null, bd = r || 1.8; for (var i = 0; i < L.length; i++) { var d = Math.hypot(L[i].x - x, L[i].y - y); if (d < bd) { bd = d; b = L[i]; } } return b; }
    function towerReady() { return S().tw.some(function (t) { return t.p >= 1; }); }
    function heliName(e) { return e.nm || ('Helicóptero ' + (S().he.indexOf(e) + 1)); }
    function padFree(p, me) { var c = cen(r3(p)); return !S().he.some(function (e) { return e !== me && (Math.hypot(e.x - c.x, e.y - c.y) < 1.5 || (e.tx !== undefined && Math.hypot(e.tx - c.x, e.ty - c.y) < 1.5)); }); }

    // ---- poner ----
    function areaWhy(r) {
      for (var j = 0; j < r.h; j++) for (var i = 0; i < r.w; i++) { var x = r.x + i, y = r.y + j;
        if (at(x, y)) return 'Choca con algo del aeropuerto.'; if (h.wet(x, y)) return 'Va en tierra firme, sin agua.';
        var w = h.landWhy(x, y); if (w) return w; }
      return '';
    }
    var SMALL = { torreA: { C: C_TORRE, n: 3, L: 'tw', max: TW_MAX, nm: 'La torre de control', msg: 'Torre de control en obra: acerca el dron. Con ella lista puedes poner hangares y el resto del aeropuerto.' },
      helipad: { C: C_HPAD, n: 3, L: 'hp', max: HP_MAX, nm: 'El helipuerto', msg: 'Helipuerto en obra: acerca el dron.' },
      heliEst: { C: C_EST, n: 4, w: 5, L: 'es', max: AREA_MAX, nm: 'El estacionamiento', msg: 'Estacionamiento en obra: acerca el dron. Llévale gasolina con un tubo y asígnaselo a un helicóptero.' }
 };
    function smallWhy(t, x, y) { var d = SMALL[t], L = S()[d.L]; if (d.L !== 'tw' && !towerReady()) return 'Primero arma una torre de control.'; if (L.length >= d.max) return d.max === 1 ? 'Ya tienes una torre de control.' : 'Llegaste al máximo (' + d.max + ').'; return areaWhy({ x: x, y: y, w: d.w || d.n, h: d.n }); }
    function hgRect(cx, cy, r) { var w = r % 2 ? HG_LONG : HG_DEEP, hh = r % 2 ? HG_DEEP : HG_LONG; return { x: cx - Math.floor(w / 2), y: cy - Math.floor(hh / 2), r: r }; }
    function hgWhy(q) { if (!towerReady()) return 'Primero arma una torre de control.'; if (S().hg.length >= HG_MAX) return 'Llegaste al máximo de hangares (' + HG_MAX + ').'; return areaWhy(hgR(q)) || areaWhy(apronR(q)); }
    function clearArea(r) { if (!h.clearTile) return; for (var j = 0; j < r.h; j++) for (var i = 0; i < r.w; i++) h.clearTile(r.x + i, r.y + j); }
    function nextName(L, base) { for (var n = 1; n < 99; n++) { var nm = base + ' ' + n; if (!L.some(function (o) { return o.name === nm; })) return nm; } return base; }
    function tap(t, x, y) {
      tool = t;
      if (SMALL[t]) { var d = SMALL[t], x0 = d.n === 4 ? x - 2 : x - 1, y0 = d.n === 4 ? y - 2 : y - 1;
        var w = smallWhy(t, x0, y0); if (w) { h.toast(w); return; } if (!h.payable(d.C)) { h.toast(d.nm + ' cuesta ' + h.costTxt(d.C) + '.'); return; }
        h.pay(d.C); var L = S()[d.L], o = { id: nid(d.L.charAt(0)), x: x0, y: y0, p: 0 };
        if (d.L === 'es') { o.fuel = 0; o.he = ''; }
        L.push(o); clearArea({ x: x0, y: y0, w: d.w || d.n, h: d.n }); sel = o; h.save(); h.toast(d.msg); return; }
      if (t === 'hangar') { var r = pend ? pend.q.r : 1; pend = { q: hgRect(x, y, r) }; pend.why = hgWhy(pend.q); return; }
      if (t === 'heliPk' || t === 'heliDp') { curA = null; paintTile(t, x, y); curA = null; h.save(); }
    }
    // pintar carga / descarga como la zona de carga de los camiones: tocar o arrastrar; BORRAR CASILLAS quita
    function eraseTile(kind, x, y) {
      var L = S()[kind], a = areaAt(L, x, y); if (!a) return false; var sk = TK(Math.floor(x / 2) * 2, Math.floor(y / 2) * 2);
      if (a.bx[sk]) { h.toast('Hay una caja encima: espera a que se la lleven o la vacíen.'); return false; }
      if (S().he.some(function (e) { return (e.org === a.id && e.slot === sk && e.job === 'org') || (e.dst === a.id && e.dslot === sk && (e.box || e.job === 'org')); })) { h.toast('Un helicóptero va a esa casilla.'); return false; }
      delete a.t[TK(x, y)]; a.v = (a.v || 0) + 1; h.refund(kind === 'pk' ? C_PK : C_DP);
      if (!nTiles(a)) { L.splice(L.indexOf(a), 1); S().he.forEach(function (e) { if (e.org === a.id) e.org = ''; if (e.dst === a.id) e.dst = ''; }); if (sel === a) sel = null; }
      return true;
    }
    function paintTile(t, x, y) {
      var kind = t === 'heliPk' ? 'pk' : 'dp', L = S()[kind], C = kind === 'pk' ? C_PK : C_DP;
      if (erase) { eraseTile(kind, x, y); return; }
      if (areaAt(L, x, y)) return;
      if (!towerReady()) { h.toast('Primero arma una torre de control.'); return; }
      var w = areaWhy({ x: x, y: y, w: 1, h: 1 }); if (w) { if (!lastP || !curA) h.toast(w); return; }
      var a = curA && L.indexOf(curA) >= 0 ? curA : null;
      for (var d = 0; d < 4 && !a; d++) a = areaAt(L, x + DIRV[d][0], y + DIRV[d][1]);
      if (!a) { if (L.length >= AREA_MAX) { h.toast('Llegaste al máximo de ' + (kind === 'pk' ? 'puntos de carga' : 'puntos de descarga') + ' (' + AREA_MAX + ').'); return; }
        a = { id: nid(kind.charAt(0)), name: nextName(L, kind === 'pk' ? 'Carga' : 'Descarga'), t: {}, bx: {}, v: 0 }; L.push(a); sel = a;
        h.toast(kind === 'pk' ? 'Punto de carga nuevo: pinta las casillas que quieras. Cada cuadro de 2 x 2 armado es un lugar para una caja.' : 'Punto de descarga nuevo: pinta a gusto. Se vacía con un cargador rojo en su borde, como el del almacén.'); }
      if (nTiles(a) >= AREA_TILES) { h.toast(a.name + ' llegó a ' + AREA_TILES + ' casillas.'); return; }
      if (!h.payable(C)) { if (!a._pw) h.toast('Cada casilla cuesta ' + h.costTxt(C) + '.'); a._pw = 1; return; } a._pw = 0;
      h.pay(C); a.t[TK(x, y)] = 0; a.v = (a.v || 0) + 1; curA = a; if (h.clearTile) h.clearTile(x, y);
    }
    function paint(pt, phase, t) {
      if (t) tool = t; var x = Math.floor(pt.x), y = Math.floor(pt.y);
      if (phase === 'start') { curA = null; lastP = [x, y]; paintTile(tool, x, y); return; }
      if (!lastP) return; var a0 = lastP, n = Math.max(Math.abs(x - a0[0]), Math.abs(y - a0[1]));
      for (var i = 1; i <= n; i++) paintTile(tool, Math.round(a0[0] + (x - a0[0]) * i / n), Math.round(a0[1] + (y - a0[1]) * i / n));
      lastP = [x, y]; if (phase === 'end') { lastP = null; curA = null; h.save(); }
    }
    function wantsPaint(t) { var u = t || tool; return u === 'heliPk' || u === 'heliDp'; }
    function hgConfirm() { if (!pend) return; var q = pend.q; pend.why = hgWhy(q); if (pend.why) { h.toast(pend.why); return; } if (!h.payable(C_HANGAR)) { h.toast('El hangar cuesta ' + h.costTxt(C_HANGAR) + '.'); return; }
      h.pay(C_HANGAR); var g = { id: nid('h'), x: q.x, y: q.y, r: q.r, p: 0, ph: 'obra', sp: 0, gt: 0, fuel: 0, hf: 0, he: '' }; S().hg.push(g); clearArea(hgR(g)); clearArea(apronR(g)); sel = g; pend = null; h.save();
      h.toast('Hangar en obra: acerca el dron. Llévale gasolina con un tubo: el helicóptero que se arme la recibe.'); }

    // ---- gasolina (los tubos la traen; fluids.js pregunta acá) ----
    function gasAt(x, y) { var g = hgAt(x, y); if (g && g.p >= 1) return g; var e = esAt(x, y); if (e && e.p >= 1) return e; return null; }
    function isHg(o) { return o.r !== undefined && o.ph !== undefined; }
    function gasWant(o) { return Math.max(0, (isHg(o) ? HG_TANK : EST_TANK) - (o.fuel || 0)); }
    function gasPut(o, L) { o.fuel = Math.min(isHg(o) ? HG_TANK : EST_TANK, (o.fuel || 0) + L); }

    // ---- cajas: entran por cinta al punto de carga; salen a las cintas del punto de descarga ----
    function hooked(a, sk) { return S().he.some(function (e) { return e.org === a.id && e.slot === sk && e.job === 'org'; }); }
    function boxReady(b) { return !!(b && b.n > 0 && (b.n >= BOX_CAP || (b.idle || 0) > 8)); }
    // lo que llega por cinta (o por un cargador verde) llena la caja más llena que no esté completa: una caja antes de empezar otra
    function boxPut(a, k) {
      var S2 = slots(a), best = null, bn = -1;
      for (var i = 0; i < S2.length; i++) { var sk = S2[i], b = a.bx[sk], n = b ? b.n : 0; if (n >= BOX_CAP || hooked(a, sk)) continue; if (n > bn) { bn = n; best = sk; } }
      if (!best) return false; var bb = a.bx[best] || (a.bx[best] = { it: {}, n: 0, idle: 0 }); bb.it[k] = (bb.it[k] || 0) + 1; bb.n++; bb.idle = 0; return true;
    }
    function accept(tx, ty, k) { var a = pkAt(tx, ty); if (!a || !built(a, tx, ty)) return false; return boxPut(a, k); }
    // para los cargadores de logística: qué es la casilla, sacar una unidad (rojo) o meterla (verde)
    function kindAt(x, y) { var a = pkAt(x, y); if (a && built(a, x, y)) return 'pk'; a = dpAt(x, y); if (a && built(a, x, y)) return 'dp'; return ''; }
    function sameArea(x0, y0, x1, y1) { var a = pkAt(x0, y0) || dpAt(x0, y0); return !!a && (a === pkAt(x1, y1) || a === dpAt(x1, y1)); }
    function take(x, y, f) {
      var a = dpAt(x, y) || pkAt(x, y); if (!a || !built(a, x, y)) return null; var best = null, bn = 0;
      for (var sk in a.bx) { var b = a.bx[sk]; if (!b || hooked(a, sk) || (f && !(b.it[f] > 0)) || S().he.some(function (e) { return e.dst === a.id && e.dslot === sk && e.ph === 'gancho'; })) continue; var bnn = f ? b.it[f] : b.n; if (bnn > bn) { bn = bnn; best = sk; } }
      if (!best) return null; var bx = a.bx[best], k = f && bx.it[f] > 0 ? f : null; if (!k) for (var kk in bx.it) if (bx.it[kk] > 0) { k = kk; break; }
      if (!k) { delete a.bx[best]; return null; } bx.it[k]--; if (!bx.it[k]) delete bx.it[k]; bx.n--; if (bx.n <= 0) delete a.bx[best]; return k;
    }
    function put(x, y, k) { return accept(x, y, k); }
    function pickBox(a) { var best = null, bn = 0; slots(a).forEach(function (sk) { var b = a.bx[sk]; if (boxReady(b) && !hooked(a, sk) && b.n > bn) { bn = b.n; best = sk; } }); return best; }
    function freeSlot(a, e) { var S2 = slots(a); for (var i = 0; i < S2.length; i++) { var sk = S2[i]; if (a.bx[sk]) continue; if (S().he.some(function (x) { return x !== e && x.dst === a.id && x.dslot === sk && (x.box || x.job === 'org'); })) continue; return sk; } return null; }

    // ---- avisos (la "pestaña" de error) ----
    function alertOnce(e, key, title, txt) { e.err = txt; var k = e.id + ':' + key; if (alerted[k]) return; alerted[k] = 1; if (h.alert) h.alert(title, heliName(e) + ': ' + txt, function () { sel = e; }); else h.toast(title + ': ' + txt); }
    function clearErr(e) { e.err = ''; Object.keys(alerted).forEach(function (k) { if (k.indexOf(e.id + ':') === 0) delete alerted[k]; }); }

    // ---- helicópteros ----
    function angTo(a, b) { var d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; }
    function landWhyAt(x, y, e) {
      var tx = Math.floor(x), ty = Math.floor(y), p = hpAt(tx, ty); if (p) return p.p >= 1 ? (padFree(p, e) ? '' : 'Ese helipuerto está ocupado.') : 'Ese helipuerto todavía está en obra.';
      var es = esAt(tx, ty); if (es) return es.p < 1 ? 'Ese estacionamiento está en obra.' : es.he && es.he !== e.id && byId(S().he, es.he) ? 'Ese estacionamiento es de otro helicóptero.' : '';
      if (!h.inZone(tx, ty)) return 'Solo puede aterrizar dentro de tu zona.';
      for (var j = -1; j <= 1; j++) for (var i = -1; i <= 1; i++) { var xx = tx + i, yy = ty + j; if (h.wet(xx, yy)) return 'Ahí hay agua.'; if (at(xx, yy)) return 'Ahí hay una construcción del aeropuerto.'; var w = h.landWhy(xx, yy, true); if (w) return w; }
      if (S().he.some(function (o) { return o !== e && Math.hypot(o.x - x, o.y - y) < 3; })) return 'Hay otro helicóptero muy cerca.';
      return '';
    }
    function snap(x, y) { var tx = Math.floor(x), ty = Math.floor(y), p = hpAt(tx, ty); if (p) return cen(r3(p)); var a = esAt(tx, ty); if (a) return cen(r4(a)); return { x: x, y: y }; }
    function flyTo(e, x, y, job, exact) { var c = exact ? { x: x, y: y } : snap(x, y); e.tx = c.x; e.ty = c.y; e.job = job || null; if (e.ph === 'suelo') e.ph = 'arrancar'; else if (e.ph === 'aterrizar') e.ph = 'volar'; h.save(); }
    function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
    function tripNeed(e, A, B, es) { var P = es ? cen(r4(es)) : { x: e.x, y: e.y }; return (dist(P, A) + dist(A, B) + dist(B, P)) * BURN + 2 * HOOK_T * 2 * HOVER + 1.5; }
    // ¿puede salir en su ruta? revisa la caja, la gasolina (ida y vuelta, antes de salir) y que el destino tenga lugar
    function routeCheck(e) {
      var o = S(), pk = byId(o.pk, e.org), dp = byId(o.dp, e.dst), es = byId(o.es, e.park);
      if (!pk || !dp) return { wait: 'Elige su origen y su destino.' };
      if (!es) return { wait: 'Asígnale un estacionamiento.' };
      if (!slots(pk).length) return { wait: pk.name + ' todavía no tiene un cuadro de 2 x 2 armado para las cajas.' };
      var sk = pickBox(pk);
      if (!sk) { var bigB = 0; for (var kb in pk.bx) if (pk.bx[kb] && !hooked(pk, kb)) bigB = Math.max(bigB, pk.bx[kb].n); return { wait: bigB ? 'Esperando que se llene una caja en ' + pk.name + ' (' + bigB + '/' + BOX_CAP + ').' : 'Esperando recursos en ' + pk.name + '.' }; }
      if (!slots(dp).length) return { err: 'lleno', title: 'DESTINO LLENO', txt: dp.name + ' todavía no tiene un cuadro de 2 x 2 armado donde dejar una caja.' };
      var dsk = freeSlot(dp, e);
      if (!dsk) return { err: 'lleno', title: 'DESTINO LLENO', txt: dp.name + ' no tiene lugar libre: sus ' + slots(dp).length + ' lugares tienen caja o un helicóptero en camino. Vacíalo con un cargador rojo.' };
      var need = tripNeed(e, slotC(sk), slotC(dsk), es);
      if (e.fu + 0.01 < need) { if (need <= TANK && e.fu < TANK - 0.05 && (es.fuel || 0) > 0.05) return { wait: 'Cargando gasolina para el viaje (' + e.fu.toFixed(1) + ' de ' + need.toFixed(1) + ' L).' };
        return { err: 'calc', title: 'ERROR DE CÁLCULO', txt: 'el viaje de ida y vuelta necesita ' + need.toFixed(1) + ' L de gasolina y tiene ' + e.fu.toFixed(1) + ' L' + (need > TANK ? ' (su tanque es de ' + TANK + ' L: el destino está muy lejos).' : '. Llévale gasolina a su estacionamiento.') }; }
      return { go: true, pk: pk, dp: dp, sk: sk, dsk: dsk };
    }
    function updRoute(e, dt) {
      var o = S(), es = byId(o.es, e.park), onPark = es && es.p >= 1 && dist(e, cen(r4(es))) < 0.6;
      if (onPark && e.fu < TANK && (es.fuel || 0) > 0) { var f = Math.min(FILL * dt, TANK - e.fu, es.fuel); e.fu += f; es.fuel -= f; }
      if (!e.auto) { e.wait = ''; return; }
      e.rt = (e.rt || 0) - dt; if (e.rt > 0) return; e.rt = 1.5;
      if (insideHangar(e)) { e.wait = 'Todavía está en el hangar.'; return; }
      if (!onPark) { e.wait = es ? 'Volviendo a su estacionamiento.' : 'Asígnale un estacionamiento.'; if (es && es.p >= 1 && e.fu > 0.5) { var ce = cen(r4(es)); if (!landWhyAt(ce.x, ce.y, e)) flyTo(e, ce.x, ce.y, 'volver'); } return; }
      var c = routeCheck(e);
      if (c.wait) { e.wait = c.wait; e.err = ''; return; }
      if (c.err) { e.wait = ''; alertOnce(e, c.err, c.title, c.txt); return; }
      clearErr(e); e.wait = ''; e.slot = c.sk; e.dslot = c.dsk; var pc = slotC(c.sk); flyTo(e, pc.x, pc.y, 'org', true);
    }
    function updHeli(e, dt) {
      if (e.ph === 'rodar') return; // lo mueve el remolcador
      if (e.ph === 'suelo') { e.rs = Math.max(0, (e.rs || 0) - dt * SPIN_DOWN); e.alt = 0; updRoute(e, dt); return; }
      if (e.ph === 'arrancar') { if (e.fu <= 0) { e.ph = 'suelo'; e.job = null; delete e.tx; delete e.ty; alertOnce(e, 'vacio', 'SIN GASOLINA', 'no tiene gasolina para despegar.'); return; } e.rs = Math.min(1, (e.rs || 0) + dt * SPIN_UP); if (e.rs >= 1) e.ph = 'despegar'; return; }
      e.rs = 1;
      if (e.ph === 'despegar') { e.alt = Math.min(1, (e.alt || 0) + dt * CLIMB); if (e.alt >= 1) e.ph = 'volar'; return; }
      if (e.ph === 'volar') { var dx2 = e.tx - e.x, dy2 = e.ty - e.y, d2 = Math.hypot(dx2, dy2), ta = Math.atan2(dy2, dx2), da = angTo(e.a, ta);
        if (d2 > 0.3) e.a += Math.max(-2 * dt, Math.min(2 * dt, da)); var sp = SPD * Math.max(0.15, Math.cos(Math.min(Math.abs(da), Math.PI / 2))) * Math.min(1, d2 / 3 + 0.2);
        if (d2 < 0.08) { e.x = e.tx; e.y = e.ty; if (e.job === 'org' || e.job === 'dst') { e.ph = 'gancho'; e.hph = 'bajar'; } else e.ph = 'aterrizar'; h.save(); return; }
        var s2 = Math.min(d2, sp * dt); e.x += Math.cos(e.a) * s2; e.y += Math.sin(e.a) * s2; e.fu = Math.max(0, e.fu - s2 * BURN);
        if (e.fu <= 0) { e.ph = 'aterrizar'; e.job = null; alertOnce(e, 'seco', 'SIN GASOLINA', 'se quedó sin gasolina en el aire y bajó donde estaba.'); } return; }
      if (e.ph === 'gancho') { e.fu = Math.max(0, e.fu - HOVER * dt); var o = S();
        if (e.hph === 'bajar') { e.hk = Math.min(1, (e.hk || 0) + dt / HOOK_T); if (e.hk >= 1) {
          if (e.job === 'org') { var pk = byId(o.pk, e.org), bb = pk && pk.bx[e.slot]; if (bb) { e.box = { it: bb.it, n: bb.n }; delete pk.bx[e.slot]; } e.slot = ''; e.job = e.box ? 'dst' : 'volver'; e.hph = 'subir'; h.save(); }
          else if (e.job === 'dst') { var dp = byId(o.dp, e.dst);
            if (!dp) { e.job = 'volver'; e.hph = 'subir'; }
            else if (slots(dp).indexOf(e.dslot) >= 0 && !dp.bx[e.dslot]) { dp.bx[e.dslot] = e.box; e.box = null; e.dslot = ''; e.job = 'volver'; e.hph = 'subir'; h.save(); }
            else { var f2s = freeSlot(dp, e); if (f2s) { e.dslot = f2s; e.hph = 'subir'; } else alertOnce(e, 'lleno2', 'DESTINO LLENO', dp.name + ' no tiene lugar libre: espera encima hasta que lo vacíen.'); } } } return; }
        if (e.hph === 'subir') { e.hk = Math.max(0, (e.hk || 0) - dt / HOOK_T); if (e.hk <= 0) { e.hph = null; var tgt = e.job === 'dst' ? byId(o.dp, e.dst) : byId(o.es, e.park); if (!tgt) { e.job = null; e.ph = 'aterrizar'; return; } if (e.job === 'dst' && slots(tgt).indexOf(e.dslot) < 0) e.dslot = freeSlot(tgt, e) || ''; var c = e.job === 'dst' ? (e.dslot ? slotC(e.dslot) : areaCen(tgt)) : cen(r4(tgt)); e.tx = c.x; e.ty = c.y; e.ph = 'volar'; h.save(); } return; } return; }
      if (e.ph === 'aterrizar') { e.alt = Math.max(0, (e.alt || 0) - dt * CLIMB); if (e.alt <= 0) { e.ph = 'suelo'; e.job = null; delete e.tx; delete e.ty; h.save(); } return; }
    }
    // ---- hangar y remolcador ----
    function tugHome(g) { var r = hgR(g), c = cen(r), D = DIRV[g.r], half = (g.r % 2 ? r.h : r.w) / 2, side = (g.r % 2 ? r.w : r.h) / 2 - 1.6, sx = -D[1], sy = D[0]; return { x: c.x + D[0] * (half - 1.4) + sx * side, y: c.y + D[1] * (half - 1.4) + sy * side }; }
    function heliOf(g) { return g.he ? byId(S().he, g.he) : null; }
    function apronFree(g) { var a = cen(apronR(g)); return !S().he.some(function (e) { return (e.alt || 0) < 0.3 && Math.hypot(e.x - a.x, e.y - a.y) < 2.6; }); }
    function moveTo(o, x, y, sp, dt) { var dx = x - o.x, dy = y - o.y, d = Math.hypot(dx, dy); if (d < 0.04) { o.x = x; o.y = y; return true; } var s = Math.min(d, sp * dt); o.x += dx / d * s; o.y += dy / d * s; return false; }
    function updHangar(g, dt) {
      var r = hgR(g), c = cen(r), pos = h.pos(), near = Math.hypot(c.x - pos.x, c.y - pos.y) < h.BUILD_RANGE + 6;
      if (!g.tug) { var th = tugHome(g); g.tug = { x: th.x, y: th.y, a: (g.r + 2) * Math.PI / 2, ph: 'casa' }; }
      if (g.ph === 'obra') { if (near) { g.p = Math.min(1, g.p + dt * (globalThis.__exBM || 1) / 30); if (Math.random() < 0.3 && h.beam) h.beam(r.x + Math.random() * r.w, r.y + Math.random() * r.h); if (g.p >= 1) { g.ph = 'listo'; h.toast('Hangar listo: toca CONSTRUIR HELICÓPTERO.'); h.save(); } } return; }
      // la gasolina que llega al hangar pasa al helicóptero que se está armando (o al que espera adentro)
      var e0 = heliOf(g), room = e0 ? TANK - (e0.fu || 0) : g.ph === 'heli' ? TANK - (g.hf || 0) : 0;
      if (room > 0 && (g.fuel || 0) > 0) { var f = Math.min(FILL * dt, room, g.fuel); g.fuel -= f; if (e0) e0.fu += f; else g.hf = (g.hf || 0) + f; }
      if (g.ph === 'heli') { if (near) { g.sp = Math.min(1, g.sp + dt * (globalThis.__exBM || 1) / HELI_BUILD); if (Math.random() < 0.35 && h.beam) h.beam(c.x + (Math.random() - 0.5) * 3, c.y + (Math.random() - 0.5) * 3); if (g.sp >= 1) {
          var e = { id: nid('e'), k: 'ligero', nm: '', x: c.x, y: c.y, a: g.r * Math.PI / 2, alt: 0, rs: 0, ra: 0, ph: 'suelo', fu: g.hf || 0, auto: false, wh: 1, park: '', org: '', dst: '' }; S().he.push(e); g.he = e.id; g.hf = 0; g.ph = 'combustible'; sel = e; h.save();
          h.toast('¡Helicóptero armado! Sale cuando tenga la mitad del tanque o más (la gasolina llega por el tubo del hangar).'); } } return; }
      if (g.ph === 'combustible') { var e1 = heliOf(g); if (!e1) { g.ph = 'listo'; return; } if (e1.fu >= TANK * 0.5 && apronFree(g)) { g.ph = 'abrir'; h.toast(heliName(e1) + ' tiene gasolina: se abre el portón y el remolcador lo saca.'); h.save(); } return; }
      if (g.ph === 'abrir') { g.gt = Math.min(1, g.gt + dt / 3); if (g.gt >= 1) { g.ph = 'remolque'; g.tug.ph = 'ir'; h.save(); } return; }
      if (g.ph === 'remolque') { var e2 = heliOf(g), T = g.tug; if (!e2) { g.ph = 'salir'; T.ph = 'volver'; return; }
        var ca = Math.cos(e2.a), sa = Math.sin(e2.a), nose = { x: e2.x + ca * (HL * 0.5 + 0.55), y: e2.y + sa * (HL * 0.5 + 0.55) };
        if (T.ph === 'ir') { T.a = Math.atan2(nose.y - T.y, nose.x - T.x); if (moveTo(T, nose.x, nose.y, 2.2, dt)) { T.ph = 'enganche'; T.t = 0; } return; }
        if (T.ph === 'enganche') { T.a += angTo(T.a, e2.a) * Math.min(1, dt * 4); T.t = (T.t || 0) + dt; if (T.t > 1.2) { T.ph = 'tirar'; e2.ph = 'rodar'; e2.wh = 1; h.save(); } return; }
        if (T.ph === 'tirar') { var ap = cen(apronR(g)), arrived = moveTo(e2, ap.x, ap.y, 1.3, dt), c2 = Math.cos(e2.a), s2 = Math.sin(e2.a); T.x = e2.x + c2 * (HL * 0.5 + 0.55); T.y = e2.y + s2 * (HL * 0.5 + 0.55); T.a = e2.a;
          if (arrived) { e2.ph = 'suelo'; e2.wh = 0; g.he = ''; T.ph = 'volver'; g.ph = 'salir'; h.save();
            var es = byId(S().es, e2.park); if (es && es.p >= 1) { var ce = cen(r4(es)); if (!landWhyAt(ce.x, ce.y, e2)) flyTo(e2, ce.x, ce.y, 'volver'); } else h.toast(heliName(e2) + ' está fuera del hangar: asígnale un estacionamiento.'); } return; } return; }
      if (g.ph === 'salir') { var T2 = g.tug, hm = tugHome(g); T2.a = Math.atan2(hm.y - T2.y, hm.x - T2.x); if (moveTo(T2, hm.x, hm.y, 2.2, dt)) { T2.ph = 'casa'; T2.a = (g.r + 2) * Math.PI / 2; g.ph = 'cerrar'; } return; }
      if (g.ph === 'cerrar') { g.gt = Math.max(0, g.gt - dt / 3); if (g.gt <= 0) { g.ph = 'listo'; g.sp = 0; h.save(); } return; }
    }

    // ---- cada cuadro ----
    var aT = 0;
    function update(dt) {
      time += dt; var o = S(), pos = h.pos(), R = h.BUILD_RANGE;
      Object.keys(SMALL).forEach(function (t) { var d = SMALL[t]; o[d.L].forEach(function (b) { if (b.p >= 1) return; var r = { x: b.x, y: b.y, w: d.w || d.n, h: d.n }, c = cen(r); if (Math.hypot(c.x - pos.x, c.y - pos.y) > R + 3) return; b.p = Math.min(1, b.p + dt * (globalThis.__exBM || 1) / (d.L === 'tw' ? 20 : 8)); if (Math.random() < 0.25 && h.beam) h.beam(r.x + Math.random() * r.w, r.y + Math.random() * r.h); if (b.p >= 1) { h.toast(d.nm + ' está listo.'); h.save(); } }); });
      o.hg.forEach(function (g) { updHangar(g, dt); });
      o.pk.forEach(function (p) { for (var sk in p.bx) if (p.bx[sk]) p.bx[sk].idle = (p.bx[sk].idle || 0) + dt; });
      // el dron arma las casillas pintadas que tiene cerca (como el piso de logística)
      aT += dt; if (aT > 0.08) { aT = 0; var nb = 0; [o.pk, o.dp].forEach(function (L) { L.forEach(function (a) { for (var k in a.t) { if (nb >= 2 || a.t[k] >= 1) continue; var p = TP(k); if (Math.hypot(p[0] + 0.5 - pos.x, p[1] + 0.5 - pos.y) > R) continue; a.t[k] = 1; a.v = (a.v || 0) + 1; nb++; if (h.beam) h.beam(p[0] + 0.5, p[1] + 0.5); } }); }); }
      o.he.forEach(function (e) { if (!isFinite(e.fu)) e.fu = 0; e.ra = ((e.ra || 0) + dt * (e.rs || 0) * 24) % (Math.PI * 2); updHeli(e, dt); });
    }
    // lo que se ve de otro jugador: sus helicópteros siguen hacia donde iban, con el rotor y el gancho
    function animRemote(dt) {
      var o = S(); o.he.forEach(function (e) {
        if (e.ph !== 'suelo' && e.ph !== 'rodar') e.rs = 1; e.ra = ((e.ra || 0) + dt * (e.rs || 0) * 24) % (Math.PI * 2);
        if (e.ph === 'volar' && e.tx !== undefined) { var dx = e.tx - e.x, dy = e.ty - e.y, d = Math.hypot(dx, dy); if (d > 0.05) { var ta = Math.atan2(dy, dx); e.a += Math.max(-2 * dt, Math.min(2 * dt, angTo(e.a, ta))); var s = Math.min(d, SPD * dt); e.x += dx / d * s; e.y += dy / d * s; } }
        if (e.ph === 'gancho') e.hk = Math.max(0, Math.min(1, (e.hk || 0) + (e.hph === 'subir' ? -dt : dt) / HOOK_T));
        if (e.ph === 'despegar') e.alt = Math.min(1, (e.alt || 0) + dt * CLIMB); if (e.ph === 'aterrizar') e.alt = Math.max(0, (e.alt || 0) - dt * CLIMB);
      });
      o.hg.forEach(function (g) { if (g.ph === 'abrir' || g.ph === 'remolque' || g.ph === 'salir') g.gt = Math.min(1, (g.gt || 0) + dt / 3); else g.gt = Math.max(0, (g.gt || 0) - dt / 3); });
    }

    // ---- dibujo ----
    function inView(x, y, ctx, m) { return Math.abs(x - ctx.cam.x) < ctx.hw + (m || 2) && Math.abs(y - ctx.cam.y) < ctx.hh + (m || 2); }
    // dibuja un dibujo de 2 x 2 celdas (key + i + j) girado: Sz = tamaño total en casillas
    function split(lay, AM, key, x, y, Sz, ang, r, g, b, a, k) {
      var ca = Math.cos(ang), sa = Math.sin(ang), hs = Sz / 2;
      for (var j = 0; j < 2; j++) for (var i = 0; i < 2; i++) { var uv = AM[key + i + j]; if (!uv) continue; var u = (i - 0.5) * hs, v = (j - 0.5) * hs; quad(lay, x + ca * u - sa * v, y + sa * u + ca * v, hs * 1.004, hs * 1.004, ang, uv, r, g, b, a, k || 0); }
    }
    function drawBox(lay, AM, x, y, n, sz) { // caja de suministros 2 x 2 (cajón con zunchos) y cuánto lleva
      quad(lay, x, y, sz, sz, 0, AM.cajaS || AM.caja || null, 1, 1, 1, 1, AM.cajaS || AM.caja ? 0 : 3);
      if (n !== undefined) { var f = Math.min(1, n / BOX_CAP); quad(lay, x, y + sz * 0.42, sz * 0.8, 0.12, 0, null, 0.1, 0.1, 0.1, 0.8, 3); if (f > 0) quad(lay, x - sz * 0.4 * (1 - f), y + sz * 0.42, sz * 0.8 * f, 0.1, 0, null, 0.45, 0.95, 0.5, 0.95, 3); }
    }
    function drawHeli(AM, e, inside) {
      var lo = h.low, hi = h.high, alt = e.alt || 0, sz = HL * (1 + 0.1 * alt), ca = Math.cos(e.a), sa = Math.sin(e.a), M = function (u, v) { return { x: e.x + ca * u - sa * v, y: e.y + sa * u + ca * v }; };
      var so = 0.15 + alt * 1.5; split(lo, AM, 'heliC', e.x + so, e.y + so * 0.8, HL * (1 - 0.05 * alt), e.a, 0, 0, 0, 0.35 - 0.12 * alt, 8);
      if ((e.rs || 0) > 0.05) quad(lo, e.x + so + ca * 0.16 * HL, e.y + so * 0.8 + sa * 0.16 * HL, ROT_D, ROT_D, 0, null, 0, 0, 0, 0.16 * e.rs, 7);
      var lay = inside ? lo : hi, mp = M(0.16 * sz, 0), hp0 = { x: e.x, y: e.y }; // el gancho cuelga del centro: así queda justo sobre el lugar de la caja
      // la caja colgando del gancho (justo debajo del rotor): se acerca al suelo a medida que baja el gancho
      if (e.box || (e.hk || 0) > 0.01) { var hk = e.hk || 0, bz = 2.0 * (1 + 0.08 * alt * (1 - hk));
        if (e.box) { quad(lo, hp0.x + so * (1 - hk), hp0.y + so * 0.8 * (1 - hk), bz, bz, 0, null, 0, 0, 0, 0.3, 7); drawBox(hk < 0.98 ? hi : lo, AM, hp0.x, hp0.y, e.box.n, bz); }
        quad(hi, hp0.x, hp0.y, 0.08, 0.08 + 0.6 * hk, 0, null, 0.15, 0.16, 0.18, 0.9, 3); quad(hi, hp0.x, hp0.y, 0.42, 0.42, 0, AM.gancho || null, 1, 1, 1, 1, AM.gancho ? 0 : 3); }
      split(lay, AM, 'heliC', e.x, e.y, sz, e.a, 1, 1, 1, 1, 0);
      if (e.wh) [[0.32, 0.31], [-0.02, 0.31], [0.32, -0.31], [-0.02, -0.31]].forEach(function (w) { var p = M(w[0] * sz, w[1] * sz); quad(lay, p.x, p.y, 0.28, 0.16, e.a, null, 0.08, 0.08, 0.09, 1, 3); quad(lay, p.x, p.y, 0.1, 0.1, 0, null, 0.55, 0.57, 0.6, 1, 3); });
      var tp = M(-0.44 * sz, 0.09 * sz), tl = 0.46 * sz * Math.abs(Math.cos(e.ra * 3.3));
      if (AM.heliCola) quad(lay, tp.x, tp.y, Math.max(0.06, tl), 0.09, e.a, AM.heliCola, 1, 1, 1, (e.rs || 0) > 0.6 ? 0.6 : 1, 0);
      var rd = ROT_D * (1 + 0.1 * alt), rs = e.rs || 0;
      if (rs > 0.4 && AM.heliBlur) quad(lay, mp.x, mp.y, rd, rd, 0, AM.heliBlur, 1, 1, 1, Math.min(1, (rs - 0.4) * 1.8), 0);
      split(lay, AM, 'heliR', mp.x, mp.y, rd, e.a + e.ra, 1, 1, 1, rs > 0.6 ? 1 - (rs - 0.6) * 1.6 : 1, 0);
      if (AM.heliVisor) quad(lay, mp.x, mp.y, 0.34 * (1 + 0.1 * alt), 0.34 * (1 + 0.1 * alt), e.a, AM.heliVisor, 1, 1, 1, 1, 0);
      if (h.sun() < 0.35 && Math.sin(time * 6 + e.x) > 0.4) quad(hi, M(-0.05 * sz, 0).x, M(-0.05 * sz, 0).y, 0.5, 0.5, 0, AM.brillo || null, 1, 0.25, 0.2, 0.7, AM.brillo ? 1 : 7);
      if (sel === e && !inside) quad(lo, e.x, e.y, sz * 1.12, sz * 1.12, 0, null, 0.55, 0.95, 0.6, 0.45, 5);
    }
    function drawTug(AM, g, lay) { var T = g.tug; if (!T) return; quad(h.low, T.x + 0.12, T.y + 0.12, 1.25, 0.9, T.a, null, 0, 0, 0, 0.3, 7); split(lay, AM, 'tugA', T.x, T.y, 1.4, T.a, 1, 1, 1, 1, 0); if (!AM.tugA00) quad(lay, T.x, T.y, 1.15, 0.8, T.a, null, 0.95, 0.75, 0.15, 1, 3); }
    function drawTower(AM, t) {
      var c = cen(r3(t)), lo = h.low, hi = h.high, a = t.p >= 1 ? 1 : 0.35 + 0.5 * t.p;
      quad(lo, c.x + 0.35, c.y + 0.3, 3.1, 3.1, 0, null, 0, 0, 0, 0.3 * a, 7);
      split(hi, AM, 'torreA', c.x, c.y, 3, 0, 1, 1, 1, a, 0);
      if (t.p >= 1) { if (AM.radarA) quad(hi, c.x, c.y, 0.95, 0.95, time * 1.6, AM.radarA, 1, 1, 1, 1, 0); var on = Math.sin(time * 3) > 0; if (h.sun() < 0.4 || on) quad(hi, c.x + 0.55, c.y - 0.55, 0.36, 0.36, 0, AM.brillo || null, 1, 0.2, 0.15, on ? 0.9 : 0.25, AM.brillo ? 1 : 7); }
      if (sel === t) quad(lo, c.x, c.y, 3.6, 3.6, 0, null, 0.55, 0.95, 0.6, 0.8, 5);
    }
    function drawPad(AM, p) {
      var c = cen(r3(p)), lo = h.low, a = p.p >= 1 ? 1 : 0.35 + 0.5 * p.p;
      split(lo, AM, 'helipad', c.x, c.y, 3, 0, 1, 1, 1, a, 0);
      if (p.p >= 1 && h.sun() < 0.4) [[-1.3, -1.3], [1.3, -1.3], [-1.3, 1.3], [1.3, 1.3]].forEach(function (q, i) { var on = Math.sin(time * 2.5 + i * 1.6) > -0.2; quad(lo, c.x + q[0], c.y + q[1], 0.5, 0.5, 0, AM.brillo || null, 0.3, 1, 0.5, on ? 0.7 : 0.2, AM.brillo ? 1 : 7); });
      if (sel === p) quad(lo, c.x, c.y, 3.6, 3.6, 0, null, 0.55, 0.95, 0.6, 0.8, 5);
    }
    // estacionamiento / carga / descarga: losa de 4 x 4 con su borde de color; el estacionamiento lleva el surtidor de gasolina
    function seg2(lay, x0, y0, x1, y1, a) { var dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy); quad(lay, (x0 + x1) / 2, (y0 + y1) / 2, L, 0.07, Math.atan2(dy, dx), null, 0.12, 0.12, 0.13, 0.9 * a, 3); } // la manguera del surtidor
    function drawArea(AM, o, key, col) {
      var c = cen(r4(o)), lo = h.low, hi = h.high, a = o.p >= 1 ? 1 : 0.35 + 0.5 * o.p;
      split(lo, AM, key, c.x, c.y, 4, 0, 1, 1, 1, a, 0);
      if (key === 'heliEst') { // el surtidor va al costado: franja de piso de gasolinera con la bomba, el tanque y cuánta gasolina queda
        for (var j = 0; j < 4; j++) quad(lo, o.x + 4.5, o.y + j + 0.5, 1.01, 1.01, 0, AM.gsPiso || null, 1, 1, 1, a, AM.gsPiso ? 0 : 3);
        quad(hi, o.x + 4.5, o.y + 0.8, 0.78, 0.78, 0, AM.gsSurt || null, 1, 1, 1, a, AM.gsSurt ? 0 : 3); quad(hi, o.x + 4.5, o.y + 2.3, 0.85, 1.3, 0, AM.gsTanque || null, 1, 1, 1, a, AM.gsTanque ? 0 : 3);
        seg2(hi, o.x + 4.15, o.y + 1.0, o.x + 3.6, o.y + 1.6, a);
        var f = Math.min(1, (o.fuel || 0) / EST_TANK); quad(hi, o.x + 4.5, o.y + 3.4, 0.7, 0.12, 0, null, 0.1, 0.1, 0.1, 0.8 * a, 3); if (f > 0) quad(hi, o.x + 4.15 + 0.35 * f, o.y + 3.4, 0.7 * f, 0.09, 0, null, 1, 0.75, 0.2, a, 3); }
      if (sel === o) h.outline({ x0: o.x, y0: o.y, w: key === 'heliEst' ? 5 : 4, h: 4 }, col);
    }
    // punto de carga / descarga: piso de cemento casilla por casilla con su borde de color, las esquinas de cada lugar de 2 x 2 y las cajas
    function drawZone(AM, a, col, ctx) {
      var lo = h.low;
      for (var k in a.t) { var p = TP(k), x = p[0], y = p[1]; if (!inView(x + 0.5, y + 0.5, ctx, 1)) continue; var al = a.t[k] >= 1 ? 1 : 0.4;
        quad(lo, x + 0.5, y + 0.5, 1.01, 1.01, 0, AM.airPiso || null, 1, 1, 1, al, AM.airPiso ? 0 : 3);
        for (var d = 0; d < 4; d++) { if (a.t[TK(x + DIRV[d][0], y + DIRV[d][1])] !== undefined) continue; quad(lo, x + 0.5 + DIRV[d][0] * 0.44, y + 0.5 + DIRV[d][1] * 0.44, d % 2 ? 1.0 : 0.12, d % 2 ? 0.12 : 1.0, 0, null, col[0], col[1], col[2], 0.95 * al, 3); } }
      slots(a).forEach(function (sk) { var c = slotC(sk); if (!inView(c.x, c.y, ctx, 2)) return;
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (q) { quad(lo, c.x + q[0] * 0.72, c.y + q[1] * 0.82, 0.26, 0.07, 0, null, col[0], col[1], col[2], 0.75, 3); quad(lo, c.x + q[0] * 0.82, c.y + q[1] * 0.72, 0.07, 0.26, 0, null, col[0], col[1], col[2], 0.75, 3); });
        var b = a.bx[sk]; if (b) drawBox(lo, AM, c.x, c.y, b.n, 1.86); });
      if (sel === a) { var bb = areaBox(a); h.outline(bb, col); }
    }
    // hangar: piso adentro, lo de adentro, y encima muros, portón y techo curvo (se vuelve transparente con el dron encima)
    function hangarFloor(AM, g, ctx) {
      var r = hgR(g), lo = h.low, a = g.p >= 1 ? 1 : 0.3 + 0.6 * g.p;
      for (var j = 0; j < r.h; j++) for (var i = 0; i < r.w; i++) { var x = r.x + i + 0.5, y = r.y + j + 0.5; if (!inView(x, y, ctx, 1)) continue; quad(lo, x, y, 1.01, 1.01, 0, AM.hgPiso || null, 0.95, 0.95, 0.95, a, AM.hgPiso ? 0 : 3); }
      var ap = apronR(g), ac = cen(ap); quad(lo, ac.x, ac.y, ap.w, ap.h, 0, null, 0.42, 0.43, 0.44, 0.85 * a, 9 /* plano */);
      [[ac.x, ap.y + 0.06, ap.w, 0.12], [ac.x, ap.y + ap.h - 0.06, ap.w, 0.12], [ap.x + 0.06, ac.y, 0.12, ap.h], [ap.x + ap.w - 0.06, ac.y, 0.12, ap.h]].forEach(function (q) { quad(lo, q[0], q[1], q[2], q[3], 0, null, 0.95, 0.75, 0.15, 0.9 * a, 3); });
      if (g.p < 1) return;
      var c = cen(r), D = DIRV[g.r], half = (g.r % 2 ? r.h : r.w) / 2;
      quad(lo, c.x, c.y, 4.2, 4.2, 0, null, 0.95, 0.75, 0.15, 0.75, 5);
      quad(lo, c.x + D[0] * half / 2, c.y + D[1] * half / 2, g.r % 2 ? 0.12 : half, g.r % 2 ? half : 0.12, 0, null, 0.95, 0.75, 0.15, 0.8, 3);
      if (g.ph === 'heli') { var ea = g.r * Math.PI / 2; split(lo, AM, 'heliC', c.x, c.y, HL, ea, 1, 1, 1, 0.25 + 0.75 * g.sp, 0); if (g.sp > 0.7) split(lo, AM, 'heliR', c.x + Math.cos(ea) * 0.48, c.y + Math.sin(ea) * 0.48, ROT_D, ea + 0.6, 1, 1, 1, (g.sp - 0.7) / 0.3, 0);
        [[-1.8, -1.8], [1.8, -1.8], [-1.8, 1.8], [1.8, 1.8]].forEach(function (q) { quad(lo, c.x + q[0], c.y + q[1], 0.5, 0.5, 0, AM.andamio || null, 1, 1, 1, 0.9, AM.andamio ? 0 : 3); }); }
    }
    function hangarTop(AM, g, ctx) {
      var r = hgR(g), hi = h.high, lo = h.low, c = cen(r), pos = h.pos(), over = inRect({ x: r.x - 0.5, y: r.y - 0.5, w: r.w + 1, h: r.h + 1 }, pos.x, pos.y), busy = g.ph === 'remolque' || g.ph === 'abrir' || g.ph === 'salir';
      g.ra = (g.ra === undefined ? 1 : g.ra) + ((over || sel === g || g.p < 1 || busy ? 0.12 : 1) - (g.ra === undefined ? 1 : g.ra)) * 0.08;
      var a = g.p >= 1 ? 1 : 0.35 + 0.5 * g.p, ra = g.ra * a, horiz = g.r % 2 === 1;
      quad(lo, c.x + 0.5, c.y + 0.4, r.w + 0.4, r.h + 0.4, 0, null, 0, 0, 0, 0.25 * g.ra, 7);
      for (var j = 0; j < r.h; j++) for (var i = 0; i < r.w; i++) { var x = r.x + i + 0.5, y = r.y + j + 0.5; if (!inView(x, y, ctx, 1)) continue; quad(hi, x, y, 1.01, 1.01, horiz ? Math.PI / 2 : 0, AM.hgTecho || null, 1, 1, 1, ra, AM.hgTecho ? 0 : 3); }
      var L = horiz ? r.w : r.h; for (var k = 1; k < L; k += 3) { var bx = horiz ? r.x + k + 0.5 : c.x, by = horiz ? c.y : r.y + k + 0.5;
        if (AM.hgViga) { for (var q2 = 0; q2 < (horiz ? r.h : r.w); q2++) quad(hi, horiz ? bx : r.x + q2 + 0.5, horiz ? r.y + q2 + 0.5 : by, 1.01, 1.01, horiz ? Math.PI / 2 : 0, AM.hgViga, 1, 1, 1, ra, 0); } else quad(hi, bx, by, horiz ? 0.6 : r.w, horiz ? r.h : 0.6, 0, null, 0.85, 0.88, 0.92, 0.9 * ra, 3); }
      var D = g.r;
      function wallTile(x, y, ang) { quad(hi, x, y, 1.01, 1.0, ang, AM.hgMuro || null, 1, 1, 1, a, AM.hgMuro ? 0 : 3); }
      for (var t = 0; t < (horiz ? r.w : r.h); t++) {
        if (horiz) { if (D !== 3) wallTile(r.x + t + 0.5, r.y + 0.12, 0); if (D !== 1) wallTile(r.x + t + 0.5, r.y + r.h - 0.12, 0); }
        else { if (D !== 2) wallTile(r.x + 0.12, r.y + t + 0.5, Math.PI / 2); if (D !== 0) wallTile(r.x + r.w - 0.12, r.y + t + 0.5, Math.PI / 2); } }
      for (t = 0; t < (horiz ? r.h : r.w); t++) { if (horiz) { wallTile(r.x + 0.12, r.y + t + 0.5, Math.PI / 2); wallTile(r.x + r.w - 0.12, r.y + t + 0.5, Math.PI / 2); } else { wallTile(r.x + t + 0.5, r.y + 0.12, 0); wallTile(r.x + t + 0.5, r.y + r.h - 0.12, 0); } }
      var n = horiz ? r.w : r.h, half = n / 2, open = (g.gt || 0) * (half - 1);
      for (var s = 0; s < 2; s++) for (t = 0; t < half; t++) { var off = (s ? half + t : t) + 0.5 + (s ? open : -open); if (off < 0 || off > n) continue;
        var dx = horiz ? r.x + off : (D === 0 ? r.x + r.w - 0.12 : r.x + 0.12), dy = horiz ? (D === 1 ? r.y + r.h - 0.12 : r.y + 0.12) : r.y + off; quad(hi, dx, dy, 1.01, 1.0, horiz ? 0 : Math.PI / 2, AM.hgPuerta || null, 1, 1, 1, a, AM.hgPuerta ? 0 : 3); }
      [[r.x, r.y], [r.x + r.w, r.y], [r.x, r.y + r.h], [r.x + r.w, r.y + r.h]].forEach(function (q) { quad(hi, q[0], q[1], 0.7, 0.7, 0, AM.hgPoste || null, 1, 1, 1, a, AM.hgPoste ? 0 : 3); });
      if (sel === g) h.outline({ x0: r.x, y0: r.y, w: r.w, h: r.h });
    }
    function insideHangar(e) { if ((e.alt || 0) > 0.05) return null; return hgAt(Math.floor(e.x), Math.floor(e.y)); }
    function draw(AM, ctx) {
      var o = S();
      o.hp.forEach(function (p) { var c = cen(r3(p)); if (inView(c.x, c.y, ctx, 3)) drawPad(AM, p); });
      o.es.forEach(function (p) { var c = cen(esR(p)); if (inView(c.x, c.y, ctx, 5)) drawArea(AM, p, 'heliEst', [1, 0.8, 0.25]); });
      o.pk.forEach(function (a) { drawZone(AM, a, [0.45, 0.95, 0.5], ctx); });
      o.dp.forEach(function (a) { drawZone(AM, a, [1, 0.55, 0.25], ctx); });
      o.hg.forEach(function (g) { var c = cen(hgR(g)); if (inView(c.x, c.y, ctx, 10)) hangarFloor(AM, g, ctx); });
      o.he.forEach(function (e) { if (insideHangar(e) && inView(e.x, e.y, ctx, 3)) drawHeli(AM, e, true); });
      o.hg.forEach(function (g) { var c = cen(hgR(g)); if (!inView(c.x, c.y, ctx, 10)) return; var tin = g.tug && hgAt(Math.floor(g.tug.x), Math.floor(g.tug.y)); if (tin) drawTug(AM, g, h.low); hangarTop(AM, g, ctx); if (g.tug && !tin) drawTug(AM, g, h.high); });
      o.tw.forEach(function (t) { var c = cen(r3(t)); if (inView(c.x, c.y, ctx, 3)) drawTower(AM, t); });
      o.he.forEach(function (e) { if (!insideHangar(e) && inView(e.x, e.y, ctx, 4)) drawHeli(AM, e, false); });
      if (pend) { var r0 = hgR(pend.q); h.outline({ x0: r0.x, y0: r0.y, w: r0.w, h: r0.h }, pend.why ? [1, 0.35, 0.3] : [0.55, 0.95, 0.6]); var a0 = apronR(pend.q); h.outline({ x0: a0.x, y0: a0.y, w: a0.w, h: a0.h }, pend.why ? [1, 0.35, 0.3] : [0.95, 0.8, 0.2]); }
    }

    // ---- tarjetas y selección ----
    var PHN = { rodar: 'El remolcador lo saca del hangar.', suelo: 'En tierra.', arrancar: 'Encendiendo el rotor.', despegar: 'Despegando.', volar: 'Volando.', gancho: 'Con el gancho abajo.', aterrizar: 'Aterrizando.' };
    function where(e) { var o = S(); if (e.job === 'org') { var p = byId(o.pk, e.org); return 'Va a buscar la caja de ' + (p ? p.name : '?') + '.'; } if (e.job === 'dst') { var d = byId(o.dp, e.dst); return 'Lleva la caja a ' + (d ? d.name : '?') + '.'; } if (e.job === 'volver') return 'Vuelve a su estacionamiento.'; return PHN[e.ph] || ''; }
    function routeTxt(e) { var o = S(), p = byId(o.pk, e.org), d = byId(o.dp, e.dst); return (p ? p.name : '(sin origen)') + ' → ' + (d ? d.name : '(sin destino)') + (e.auto ? ' · ruta encendida' : ' · ruta apagada'); }
    function ask(title, cur, cb) { var v = null; try { v = root.prompt ? root.prompt(title, cur || '') : null; } catch (er) { v = null; } if (v === null || v === undefined) return; v = String(v).replace(/[<>]/g, '').trim().slice(0, 20); if (v) { cb(v); h.save(); } }
    function heliCard(e) {
      var o = S(), es = byId(o.es, e.park);
      if (list && list.e === e) { var L = list.k === 'org' ? o.pk : o.dp, B = L.filter(function (a) { return slots(a).length > 0; }).slice(0, 6).map(function (a) { return [a.name.toUpperCase(), function () { if (list.k === 'org') e.org = a.id; else e.dst = a.id; clearErr(e); list = null; h.save(); }]; });
        B.push(['CANCELAR', function () { list = null; }]); return { t: (list.k === 'org' ? 'ORIGEN' : 'DESTINO') + ' DE ' + heliName(e).toUpperCase(), l: [L.length ? 'Elige ' + (list.k === 'org' ? 'el punto de carga' : 'el punto de descarga') + ' por su nombre:' : 'Todavía no tienes ' + (list.k === 'org' ? 'puntos de carga' : 'puntos de descarga') + ' con un cuadro de 2 x 2 armado.'], b: B }; }
      var l = [MODEL[e.k] || MODEL.ligero, where(e) + (e.wait ? ' ' + e.wait : ''), 'Gasolina: ' + e.fu.toFixed(1) + ' de ' + TANK + ' L · estacionamiento: ' + (es ? 'sí' : 'no tiene'), 'Ruta: ' + routeTxt(e)];
      if (e.err) l.unshift('⚠ ' + e.err);
      if (pick && pick.e === e) l.unshift(pick.k === 'park' ? 'Toca uno de tus estacionamientos de helicóptero.' : 'Toca dónde quieres que aterrice: un helipuerto, su estacionamiento o un lugar libre de tu zona.');
      var busy = e.ph === 'rodar' || !!e.job || !!insideHangar(e);
      if (!(h.mode && h.mode() === 'comando')) { l.push('Su ruta, su estacionamiento y VOLAR A… se cambian en el modo COMANDO.'); return { t: heliName(e).toUpperCase(), l: l, b: [ // V0.7.28: las órdenes de vuelo pasaron al modo COMANDO
        ['NOMBRE', function () { ask('Nombre del helicóptero', e.nm, function (v) { e.nm = v; }); }],
        ['QUITAR', function () { if (e.ph !== 'suelo' || insideHangar(e)) { h.toast('Primero tiene que estar en tierra, fuera del hangar.'); return; } var i = o.he.indexOf(e); if (i < 0) return; o.he.splice(i, 1); o.es.forEach(function (p) { if (p.he === e.id) p.he = ''; }); if (e.box) for (var k in e.box.it) h.inv()[k] = (h.inv()[k] || 0) + e.box.it[k]; h.refund(C_HELI); sel = null; pick = null; h.save(); h.toast('Helicóptero desarmado: te devolví lo que costó.'); }, false, 'danger'],
        ['CERRAR', function () { sel = null; pick = null; list = null; }]] }; }
      return { t: heliName(e).toUpperCase(), l: l, b: [
        ['RUTA: ' + (e.auto ? 'ENCENDIDA' : 'APAGADA'), function () { e.auto = !e.auto; e.rt = 0; clearErr(e); h.save(); }, false, 'prim'],
        ['ORIGEN', function () { list = { e: e, k: 'org' }; }], ['DESTINO', function () { list = { e: e, k: 'dst' }; }],
        ['ESTACIONAMIENTO', function () { pick = { e: e, k: 'park' }; h.toast('Toca uno de tus estacionamientos de helicóptero.'); }],
        ['NOMBRE', function () { ask('Nombre del helicóptero', e.nm, function (v) { e.nm = v; }); }],
        ['VOLAR A…', function () { if (busy) return; pick = { e: e, k: 'volar' }; h.toast('Toca dónde quieres que aterrice.'); }, busy],
        ['QUITAR', function () { if (e.ph !== 'suelo' || insideHangar(e)) { h.toast('Primero tiene que estar en tierra, fuera del hangar.'); return; } var i = o.he.indexOf(e); if (i < 0) return; o.he.splice(i, 1); o.es.forEach(function (p) { if (p.he === e.id) p.he = ''; }); if (e.box) for (var k in e.box.it) h.inv()[k] = (h.inv()[k] || 0) + e.box.it[k]; h.refund(C_HELI); sel = null; pick = null; h.save(); h.toast('Helicóptero desarmado: te devolví lo que costó.'); }, false, 'danger'],
        ['CERRAR', function () { sel = null; pick = null; list = null; }]] };
    }
    function boxTxt(b) { if (!b || !b.n) return 'vacía'; var N = h.names ? h.names() : {}, parts = Object.keys(b.it).sort(function (x, y) { return b.it[y] - b.it[x]; }).slice(0, 4).map(function (k) { return b.it[k] + ' ' + (N[k] || k).toLowerCase(); }); return b.n + '/' + BOX_CAP + ' (' + parts.join(', ') + ')'; }
    function towerPanel(tw) {
      var o = S(), l = [], B = [];
      if (tw.p < 1) return { t: 'TORRE DE CONTROL', l: ['En obra ' + Math.round(tw.p * 100) + '%: acerca el dron.'], b: [['CERRAR', function () { sel = null; }]] };
      l.push({ h: 'HELICÓPTEROS · ' + o.he.length + '/' + HE_MAX });
      if (!o.he.length) l.push('Todavía no tienes. Ármalos en un hangar.');
      o.he.forEach(function (e) { l.push({ t: heliName(e), s: MODEL[e.k] || MODEL.ligero, g: e.fu / TANK, lw: 1, d: 'Gasolina ' + Math.round(100 * e.fu / TANK) + '% · ' + where(e), d2: 'Ruta: ' + routeTxt(e), w: e.err ? '⚠ ' + e.err : '' }); B.push(['VER ' + heliName(e).toUpperCase().slice(0, 16), function () { sel = e; }]); });
      l.push({ h: 'ORÍGENES Y DESTINOS' });
      if (!o.pk.length && !o.dp.length) l.push('Todavía no tienes puntos de carga ni de descarga.');
      o.pk.forEach(function (p) { var going = o.he.filter(function (e) { return e.org === p.id && e.job === 'org'; }).map(heliName), ns = slots(p).length, nb = nBoxes(p), nr = 0, tot = 0; for (var sk in p.bx) if (p.bx[sk]) { tot += p.bx[sk].n; if (boxReady(p.bx[sk])) nr++; }
        l.push({ t: p.name, s: 'Punto de carga (origen) · ' + ns + (ns === 1 ? ' lugar' : ' lugares') + ' para cajas', g: ns ? tot / (ns * BOX_CAP) : 0, d: nb ? nb + (nb === 1 ? ' caja' : ' cajas') + ', ' + nr + ' lista' + (nr === 1 ? '' : 's') + ' para llevar' : 'Sin cajas: llévale recursos por cinta.', d2: going.length ? 'Va a buscar una: ' + going.join(', ') : '' }); });
      o.dp.forEach(function (d) { var going = o.he.filter(function (e) { return e.dst === d.id && e.box; }).map(heliName), ns = slots(d).length, nb = nBoxes(d); l.push({ t: d.name, s: 'Punto de descarga (destino) · ' + ns + (ns === 1 ? ' lugar' : ' lugares'), g: ns ? nb / ns : 0, d: ns ? 'Libres: ' + (ns - nb) + ' de ' + ns + (nb ? ' · vaciándose con cargadores rojos' : '') : 'Sin cuadros de 2 x 2 armados.', d2: going.length ? 'Llega con una caja: ' + going.join(', ') : '' }); });
      B.push(['QUITAR', function () { if (o.hg.length) { h.toast('Primero quita los hangares.'); return; } var i = o.tw.indexOf(tw); if (i < 0) return; o.tw.splice(i, 1); h.refund(C_TORRE); sel = null; h.save(); }, false, 'danger']);
      B.push(['CERRAR', function () { sel = null; }]);
      return { t: 'TORRE DE CONTROL · PANEL AÉREO', l: l, b: B };
    }
    function areaCard(a, kind) {
      var o = S(), L = o[kind], l = [], B = [];
      if (kind === 'es') { var e = byId(o.he, a.he); if (a.p < 1) l.push('En obra ' + Math.round(a.p * 100) + '%: acerca el dron.'); l.push('Gasolina del surtidor: ' + (a.fuel || 0).toFixed(1) + ' de ' + EST_TANK + ' L (llega por tubo, desde una refinería).'); l.push(e ? 'Es de ' + heliName(e) + '.' : 'Sin helicóptero: asígnaselo desde la tarjeta del helicóptero (ESTACIONAMIENTO).');
        B.push(['QUITAR', function () { if (o.he.some(function (e2) { return e2.job && e2.park === a.id; })) { h.toast('Hay un helicóptero usándolo ahora.'); return; } var i = L.indexOf(a); if (i < 0) return; L.splice(i, 1); o.he.forEach(function (e2) { if (e2.park === a.id) e2.park = ''; }); h.refund(C_EST); sel = null; h.save(); }, false, 'danger']);
        B.push(['CERRAR', function () { sel = null; }]); return { t: 'ESTACIONAMIENTO', l: l, b: B }; }
      var nt = nTiles(a), ub = Object.keys(a.t).filter(function (k) { return a.t[k] < 1; }).length, ns = slots(a).length, nb = nBoxes(a);
      if (ub) l.push(ub + ' casillas en obra: acerca el dron.');
      l.push(nt + ' casillas · ' + ns + (ns === 1 ? ' lugar' : ' lugares') + ' para cajas (cada cuadro de 2 x 2 armado) · ' + nb + (nb === 1 ? ' caja' : ' cajas') + '.');
      if (kind === 'pk') { var tot = 0; for (var sk in a.bx) if (a.bx[sk]) tot += a.bx[sk].n; l.push('Lo que llega por cinta (o por un cargador verde en su borde) se junta en las cajas, una por una: hasta ' + BOX_CAP + ' cada una, mezclado. Adentro: ' + tot + '.'); }
      else l.push('El helicóptero deja la caja en un lugar libre. Vacíalo con un cargador rojo en su borde (el mismo del almacén): saca lo que traen las cajas a una cinta.');
      B.push(['NOMBRE', function () { ask('Nombre del ' + (kind === 'pk' ? 'punto de carga' : 'punto de descarga'), a.name, function (v) { if (L.some(function (x) { return x !== a && x.name === v; })) { h.toast('Ya tienes uno con ese nombre.'); return; } a.name = v; }); }, false, 'prim']);
      B.push(['QUITAR TODO', function () { if (o.he.some(function (e) { return e.job && (e.org === a.id || e.dst === a.id); })) { h.toast('Hay un helicóptero usándolo ahora.'); return; } var i = L.indexOf(a); if (i < 0) return; for (var sk2 in a.bx) if (a.bx[sk2]) for (var k in a.bx[sk2].it) h.inv()[k] = (h.inv()[k] || 0) + a.bx[sk2].it[k]; for (var n2 = 0; n2 < nt; n2++) h.refund(kind === 'pk' ? C_PK : C_DP); L.splice(i, 1); o.he.forEach(function (e) { if (e.org === a.id) e.org = ''; if (e.dst === a.id) e.dst = ''; }); sel = null; h.save(); h.toast('Quitado: lo que había en las cajas volvió al núcleo.'); }, false, 'danger']);
      B.push(['CERRAR', function () { sel = null; }]);
      return { t: (kind === 'pk' ? 'PUNTO DE CARGA' : 'PUNTO DE DESCARGA') + ' · ' + a.name.toUpperCase(), l: l, b: B };
    }
    function card(t) {
      var o = S();
      if (t === 'torreA') return { t: 'TORRE DE CONTROL · ' + o.tw.length + '/' + TW_MAX, l: ['Cuesta ' + h.costTxt(C_TORRE) + '. Es de 3 x 3: placas de metal, columnas de titanio y la cabina de vidrio arriba, con el radar.', 'Se pone primero. Después tócala para ver el panel aéreo: tus helicópteros y tus destinos.'], b: [['LISTO', function () { h.setTool(null); }]] };
      if (t === 'helipad') return { t: 'HELIPUERTO · ' + o.hp.length + '/' + HP_MAX, l: ['Cuesta ' + h.costTxt(C_HPAD) + '. Es de 3 x 3: cualquier helicóptero puede aterrizar ahí.', 'Toca donde lo quieres.'], b: [['LISTO', function () { h.setTool(null); }]] };
      if (t === 'heliEst') return { t: 'ESTACIONAMIENTO · ' + o.es.length + '/' + AREA_MAX, l: ['Cuesta ' + h.costTxt(C_EST) + '. Es de 4 x 4, con el surtidor de gasolina al costado (5 x 4 en total): llévale gasolina con un tubo.', 'Asígnaselo a un helicóptero desde su tarjeta: ahí vuelve y carga gasolina antes de cada viaje.'], b: [['LISTO', function () { h.setTool(null); }]] };
      if (t === 'heliPk' || t === 'heliDp') { var pk0 = t === 'heliPk'; return { t: (pk0 ? 'PUNTO DE CARGA' : 'PUNTO DE DESCARGA') + (erase ? ' · BORRANDO' : '') + ' · ' + o[pk0 ? 'pk' : 'dp'].length + '/' + AREA_MAX, l: ['Píntalo a gusto, como la zona de carga: toca o mantén apretado y arrastra. Cada casilla cuesta ' + h.costTxt(pk0 ? C_PK : C_DP) + '.', 'Cada cuadro de 2 x 2 armado es un lugar para una caja de suministros (hasta ' + BOX_CAP + ' cosas mezcladas).', pk0 ? 'Llévale recursos por cinta o con un cargador verde en su borde. Ponle nombre para elegirlo como origen.' : 'El helicóptero deja las cajas aquí; se vacía con un cargador rojo en su borde, como el del almacén. Ponle nombre para elegirlo como destino.'], b: [[erase ? 'PONER CASILLAS' : 'BORRAR CASILLAS', function () { erase = !erase; }], ['LISTO', function () { erase = false; h.setTool(null); }]] }; }

      if (t === 'hangar') { if (pend) return { t: 'HANGAR · ' + HG_LONG + ' x ' + HG_DEEP, l: [pend.why || 'Lugar válido. Cuesta ' + h.costTxt(C_HANGAR) + '.', 'El contorno amarillo es la plataforma de afuera: ahí el remolcador deja el helicóptero, y tiene que quedar libre.'], b: [['GIRAR', function () { var q = pend.q, r0 = hgR(q), cx = r0.x + Math.floor(r0.w / 2), cy = r0.y + Math.floor(r0.h / 2); pend.q = hgRect(cx, cy, (q.r + 1) % 4); pend.why = hgWhy(pend.q); }], ['CONFIRMAR', hgConfirm, !!pend.why, 'prim'], ['CANCELAR', function () { pend = null; }]] };
        return { t: 'HANGAR · ' + o.hg.length + '/' + HG_MAX, l: ['Cuesta ' + h.costTxt(C_HANGAR) + '. Un hangar grande de ' + HG_LONG + ' x ' + HG_DEEP + ' de placas de metal y vigas de titanio: adentro se arman los helicópteros (y más adelante, aviones).', towerReady() ? 'Toca donde lo quieres; GIRAR cambia hacia dónde mira el portón.' : 'Primero arma una torre de control.'], b: [['LISTO', function () { h.setTool(null); }]] }; }
      if (sel && o.he.indexOf(sel) >= 0) return heliCard(sel);
      if (sel && o.hg.indexOf(sel) >= 0) { var g = sel, e0 = heliOf(g), lb = { obra: 'En obra ' + Math.round(g.p * 100) + '%: acerca el dron.', listo: 'Listo. CONSTRUIR HELICÓPTERO cuesta ' + h.costTxt(C_HELI) + '.', heli: 'Armando el helicóptero: ' + Math.round(g.sp * 100) + '% (acerca el dron). Gasolina cargada: ' + (g.hf || 0).toFixed(1) + ' L.', combustible: (e0 ? heliName(e0) + ' espera gasolina: ' + e0.fu.toFixed(1) + ' de ' + TANK + ' L (sale con la mitad).' : '') + (apronFree(g) ? '' : ' La plataforma de afuera está ocupada.'), abrir: 'Abriendo el portón…', remolque: 'El remolcador saca el helicóptero.', salir: 'El remolcador vuelve a su lugar.', cerrar: 'Cerrando el portón…' };
        return { t: 'HANGAR', l: [lb[g.ph] || '', 'Gasolina en el hangar: ' + (g.fuel || 0).toFixed(1) + ' de ' + HG_TANK + ' L (llega por tubo, desde una refinería). El helicóptero nuevo no trae gasolina: la recibe de aquí.', 'Helicópteros: ' + o.he.length + '/' + HE_MAX + '. Por ahora se arma el helicóptero liviano (sin armas).'],
          b: [['CONSTRUIR HELICÓPTERO', function () { if (g.ph !== 'listo') return; if (o.he.length >= HE_MAX) { h.toast('Ya tienes ' + HE_MAX + ' helicópteros.'); return; } if (!h.payable(C_HELI)) { h.toast('El helicóptero cuesta ' + h.costTxt(C_HELI) + '.'); return; } h.pay(C_HELI); g.ph = 'heli'; g.sp = 0; g.hf = 0; h.save(); }, g.ph !== 'listo', 'prim'],
            ['QUITAR', function () { if (g.ph !== 'listo' && g.ph !== 'obra') { h.toast('Espera a que termine lo que está haciendo.'); return; } var i = o.hg.indexOf(g); if (i < 0) return; o.hg.splice(i, 1); h.refund(C_HANGAR); sel = null; h.save(); }, false, 'danger'], ['CERRAR', function () { sel = null; }]] }; }
      if (sel && o.tw.indexOf(sel) >= 0) return towerPanel(sel);
      if (sel && o.es.indexOf(sel) >= 0) return areaCard(sel, 'es');
      if (sel && o.pk.indexOf(sel) >= 0) return areaCard(sel, 'pk');
      if (sel && o.dp.indexOf(sel) >= 0) return areaCard(sel, 'dp');
      if (sel && o.hp.indexOf(sel) >= 0) { var hp = sel; return { t: 'HELIPUERTO', l: [hp.p < 1 ? 'En obra ' + Math.round(hp.p * 100) + '%: acerca el dron.' : 'Listo: cualquier helicóptero puede aterrizar aquí.'], b: [['QUITAR', function () { var i = o.hp.indexOf(hp); if (i < 0) return; o.hp.splice(i, 1); h.refund(C_HPAD); sel = null; h.save(); }, false, 'danger'], ['CERRAR', function () { sel = null; }]] }; }
      return null;
    }
    // modo COMANDO: solo los helicópteros (las órdenes de vuelo); con VOLAR A… o ESTACIONAMIENTO, el toque elige el lugar
    function cmdTap(x, y) { if (pick) return selectAt(x, y); var hn = heliNear(x, y, 1.9); if (hn) { sel = hn; list = null; return true; } if (sel && S().he.indexOf(sel) >= 0) sel = null; return false; }
    function drawRoute() { var e = sel; if (!e || S().he.indexOf(e) < 0) return; var o = S(), hi = h.high, pk = byId(o.pk, e.org), dp = byId(o.dp, e.dst), es = byId(o.es, e.park), P2 = [];
      if (pk) P2.push([areaCen(pk), [0.4, 1, 0.5]]); if (dp) P2.push([areaCen(dp), [1, 0.6, 0.25]]);
      if (P2.length === 2) { var a = P2[0][0], b = P2[1][0], L = Math.hypot(b.x - a.x, b.y - a.y), n = Math.max(1, Math.floor(L / 1.6)); for (var j = 0; j < n; j += 2) { var t0 = j / n, t1 = Math.min(1, (j + 1) / n); h.seg(hi, a.x + (b.x - a.x) * t0, a.y + (b.y - a.y) * t0, a.x + (b.x - a.x) * t1, a.y + (b.y - a.y) * t1, 0.08, null, 0.45, 0.85, 1, 0.65, 2); } }
      if (e.tx !== undefined && (e.ph === 'vuelo' || e.ph === 'arrancar')) h.seg(hi, e.x, e.y, e.tx, e.ty, 0.07, null, 1, 0.85, 0.3, 0.8, 2);
      P2.forEach(function (q) { quad(hi, q[0].x, q[0].y, 1.8, 1.8, 0, null, q[1][0], q[1][1], q[1][2], 0.85, 5); quad(hi, q[0].x, q[0].y, 1.3, 1.3, 0, null, 0.08, 0.1, 0.12, 0.6, 7); });
      if (es) { var ec = es.t ? areaCen(es) : { x: es.x + 2, y: es.y + 2 }; quad(hi, ec.x, ec.y, 1.4, 1.4, 0, null, 0.7, 0.7, 0.75, 0.7, 5); } }
    function selectAt(x, y) {
      var tx = Math.floor(x), ty = Math.floor(y);
      if (pick) { var e = pick.e;
        if (pick.k === 'park') { var es = esAt(tx, ty); if (!es) { h.toast('Toca uno de tus estacionamientos de helicóptero.'); return true; } var ow = byId(S().he, es.he); if (ow && ow !== e) { h.toast('Ese estacionamiento es de ' + heliName(ow) + '.'); return true; } S().es.forEach(function (p) { if (p.he === e.id) p.he = ''; }); es.he = e.id; e.park = es.id; pick = null; sel = e; clearErr(e); h.save(); h.toast('Listo: ese es el estacionamiento de ' + heliName(e) + '.'); return true; }
        var w = landWhyAt(x, y, e); if (w) { h.toast(w); return true; }
        var c = snap(x, y), need = Math.hypot(c.x - e.x, c.y - e.y) * BURN + 0.5; if (e.fu < need) { alertOnce(e, 'man', 'ERROR DE CÁLCULO', 'para ir ahí necesita ' + need.toFixed(1) + ' L de gasolina y tiene ' + e.fu.toFixed(1) + ' L.'); pick = null; sel = e; return true; }
        e.auto = false; flyTo(e, x, y, null); pick = null; sel = e; h.toast(e.ph === 'arrancar' ? 'Encendiendo el rotor…' : 'En camino.'); return true; }
      var hn = heliNear(x, y, 1.7); if (hn) { sel = hn; list = null; return true; }
      var b = twAt(tx, ty) || hgAt(tx, ty) || esAt(tx, ty) || pkAt(tx, ty) || dpAt(tx, ty) || hpAt(tx, ty); if (b) { sel = b; list = null; return true; }
      sel = null; return false;
    }
    function delAt(x, y) {
      var tx = Math.floor(x), ty = Math.floor(y), za = pkAt(tx, ty) || dpAt(tx, ty); if (za) return { k: 'air', key: 'z' + tx + ',' + ty, x: tx + 0.5, y: ty + 0.5, r: za, t: pkAt(tx, ty) ? 'pkT' : 'dpT', tx: tx, ty: ty };
      var L = [['tw', twAt, r3], ['hg', hgAt, hgR], ['hp', hpAt, r3], ['es', esAt, esR]];
      for (var i = 0; i < L.length; i++) { var o = L[i][1](x, y); if (o) { var c = cen(L[i][2](o)); return { k: 'air', key: L[i][0] + o.id, x: c.x, y: c.y, r: o, t: L[i][0] }; } }
      return null;
    }
    function delDone(d) { if (d.t === 'pkT' || d.t === 'dpT') return eraseTile(d.t === 'pkT' ? 'pk' : 'dp', d.tx, d.ty) ? 'la casilla del ' + (d.t === 'pkT' ? 'punto de carga' : 'punto de descarga') : '';
      var o = S(), i, C = { tw: C_TORRE, hg: C_HANGAR, hp: C_HPAD, es: C_EST, pk: C_PK, dp: C_DP }[d.t], L = o[d.t]; if (!L) return '';
      if (d.t === 'tw' && o.hg.length) return ''; if (d.t === 'hg' && d.r.ph !== 'listo' && d.r.ph !== 'obra') return '';
      if ((d.t === 'pk' || d.t === 'dp' || d.t === 'es') && o.he.some(function (e) { return e.job && (e.org === d.r.id || e.dst === d.r.id); })) return '';
      i = L.indexOf(d.r); if (i < 0) return ''; if (d.r.box) for (var k in d.r.box.it) h.inv()[k] = (h.inv()[k] || 0) + d.r.box.it[k];
      L.splice(i, 1); o.he.forEach(function (e) { if (e.park === d.r.id) e.park = ''; if (e.org === d.r.id) e.org = ''; if (e.dst === d.r.id) e.dst = ''; }); h.refund(C); if (sel === d.r) sel = null;
      return { tw: 'la torre de control', hg: 'el hangar', hp: 'el helipuerto', es: 'el estacionamiento', pk: 'el punto de carga', dp: 'el punto de descarga' }[d.t]; }
    function covered() { var o = S(), out = [], R2 = function (r) { for (var j = 0; j < r.h; j++) for (var i = 0; i < r.w; i++) out.push([r.x + i, r.y + j]); };
      o.tw.forEach(function (t) { R2(r3(t)); }); o.hp.forEach(function (t) { R2(r3(t)); }); o.es.forEach(function (t) { R2(esR(t)); }); o.hg.forEach(function (g) { R2(hgR(g)); R2(apronR(g)); });
      [o.pk, o.dp].forEach(function (L) { L.forEach(function (a) { for (var k in a.t) out.push(TP(k)); }); }); return out; }
    function clear() { pend = null; tool = null; pick = null; list = null; erase = false; lastP = null; curA = null; }

    // ---- guardar (todo lo que se ve: así los demás jugadores lo ven igual) ----
    function boxSer(b) { if (!b || !b.n) return null; var it = {}; for (var k in b.it) if (b.it[k] > 0) it[k] = b.it[k] | 0; return { it: it, n: b.n | 0 }; }
    function f2(v) { return +(+v || 0).toFixed(2); }
    function zoneSer(a) { var t = {}, bx = {}; for (var k in a.t) t[k] = a.t[k] >= 1 ? 1 : 0; for (var sk in a.bx) { var b = boxSer(a.bx[sk]); if (b) bx[sk] = b; } return { id: a.id, name: a.name, t: t, bx: bx }; }
    function serialize() { var o = S(); return {
      tw: o.tw.map(function (t) { return { id: t.id, x: t.x, y: t.y, p: f2(t.p) }; }),
      hp: o.hp.map(function (p) { return { id: p.id, x: p.x, y: p.y, p: f2(p.p) }; }),
      es: o.es.map(function (p) { return { id: p.id, x: p.x, y: p.y, p: f2(p.p), fuel: f2(p.fuel), he: p.he || '' }; }),
      pk: o.pk.map(zoneSer), dp: o.dp.map(zoneSer),
      hg: o.hg.map(function (g) { var e = heliOf(g), T = g.tug; return { id: g.id, x: g.x, y: g.y, r: g.r, p: f2(g.p), ph: g.ph === 'heli' ? 'heli' : g.p >= 1 ? (e ? 'combustible' : 'listo') : 'obra', vph: g.ph, sp: f2(g.sp), fuel: f2(g.fuel), hf: f2(g.hf), he: e ? e.id : '', gt: f2(g.gt), tx: T ? f2(T.x) : undefined, ty: T ? f2(T.y) : undefined, ta: T ? f2(T.a) : undefined }; }),
      he: o.he.map(function (e) { return { id: e.id, k: e.k || 'ligero', nm: e.nm || '', x: f2(e.x), y: f2(e.y), a: f2(e.a), ph: e.ph, tx: e.tx !== undefined ? f2(e.tx) : undefined, ty: e.ty !== undefined ? f2(e.ty) : undefined, al: f2(e.alt), fu: f2(e.fu), park: e.park || '', org: e.org || '', dst: e.dst || '', sl: e.slot || '', ds: e.dslot || '', auto: e.auto ? 1 : 0, job: e.job || '', hk: f2(e.hk), hph: e.hph || '', box: boxSer(e.box), wh: e.wh ? 1 : 0 }; }) }; }
    function parse(o, names) {
      var r = { tw: [], hp: [], hg: [], he: [], es: [], pk: [], dp: [] }; if (!o || typeof o !== 'object') return r;
      function id(v, p) { return String(v || nid(p)).slice(0, 12); }
      function pr(v) { return Math.min(1, Math.max(0, +v || 0)); }
      function num(v, d) { v = +v; return isFinite(v) ? v : d; }
      function sid(v) { return typeof v === 'string' ? v.slice(0, 12) : ''; }
      function nmP(v, d) { return typeof v === 'string' && v ? v.replace(/[<>]/g, '').slice(0, 20) : d; }
      function boxP(b) { if (!b || typeof b !== 'object') return null; var it = {}, n = 0; for (var k in (b.it || {})) if ((!names || names[k]) && n < BOX_CAP) { var v = Math.max(0, Math.min(BOX_CAP - n, b.it[k] | 0)); if (v) { it[k] = v; n += v; } } return n ? { it: it, n: n } : null; }
      function base(L, max, p, f) { (Array.isArray(o[L]) ? o[L] : []).slice(0, max).forEach(function (t) { if (t && typeof t.x === 'number') { var n = { id: id(t.id, p), x: t.x | 0, y: t.y | 0, p: pr(t.p) }; if (f) f(n, t); r[L].push(n); } }); }
      base('tw', TW_MAX, 't'); base('hp', HP_MAX, 'p');
      base('es', AREA_MAX, 'e', function (n, t) { n.fuel = Math.max(0, Math.min(EST_TANK, num(t.fuel, 0))); n.he = sid(t.he); });
      var KRE = /^-?\d{1,6},-?\d{1,6}$/;
      function zone(L, p, nm0) { (Array.isArray(o[L]) ? o[L] : []).slice(0, AREA_MAX).forEach(function (z) { if (!z || typeof z.t !== 'object' || !z.t) return; var n = { id: id(z.id, p), name: nmP(z.name, nm0), t: {}, bx: {}, v: 1 }, c = 0;
        for (var k in z.t) { if (c >= AREA_TILES || !KRE.test(k)) continue; n.t[k] = z.t[k] >= 1 ? 1 : 0; c++; }
        for (var sk in (z.bx || {})) { if (!KRE.test(sk)) continue; var b = boxP(z.bx[sk]); if (b) { if (L === 'pk') b.idle = 0; n.bx[sk] = b; } }
        if (c) r[L].push(n); }); }
      zone('pk', 'k', 'Carga'); zone('dp', 'd', 'Descarga');
      base('hg', HG_MAX, 'h', function (n, t) { n.r = (t.r | 0) & 3; n.ph = t.ph === 'heli' ? 'heli' : t.ph === 'combustible' && n.p >= 1 ? 'combustible' : n.p >= 1 ? 'listo' : 'obra'; n.sp = pr(t.sp); n.gt = 0; n.fuel = Math.max(0, Math.min(HG_TANK, num(t.fuel, 0))); n.hf = Math.max(0, Math.min(TANK, num(t.hf, 0))); n.he = sid(t.he);
        if (typeof t.tx === 'number' && typeof t.ty === 'number') n.tug = { x: t.tx, y: t.ty, a: num(t.ta, 0), ph: 'casa' }; n.vph = typeof t.vph === 'string' ? t.vph.slice(0, 12) : n.ph; n.vgt = pr(t.gt); });
      var PHS = { suelo: 1, rodar: 1, arrancar: 1, despegar: 1, volar: 1, gancho: 1, aterrizar: 1 };
      (Array.isArray(o.he) ? o.he : []).slice(0, HE_MAX).forEach(function (e) { if (!e || typeof e.x !== 'number' || !isFinite(e.x) || !isFinite(e.y)) return;
        var n = { id: id(e.id, 'e'), k: 'ligero', nm: nmP(e.nm, ''), x: +e.x, y: +e.y, a: num(e.a, 0), alt: pr(e.al), rs: 0, ra: 0, ph: PHS[e.ph] ? e.ph : 'suelo', fu: Math.max(0, Math.min(TANK, num(e.fu, 0))), park: sid(e.park), org: sid(e.org), dst: sid(e.dst), slot: typeof e.sl === 'string' && /^-?\d{1,6},-?\d{1,6}$/.test(e.sl) ? e.sl : '', dslot: typeof e.ds === 'string' && /^-?\d{1,6},-?\d{1,6}$/.test(e.ds) ? e.ds : '', auto: !!e.auto, job: e.job === 'org' || e.job === 'dst' || e.job === 'volver' ? e.job : null, hk: pr(e.hk), hph: e.hph === 'bajar' || e.hph === 'subir' ? e.hph : null, box: boxP(e.box), wh: e.wh ? 1 : 0 };
        if (typeof e.tx === 'number' && typeof e.ty === 'number') { n.tx = e.tx; n.ty = e.ty; }
        if (n.ph === 'rodar') n.ph = 'suelo';
        if (n.ph !== 'suelo') { n.rs = 1; if (n.ph !== 'despegar' && n.ph !== 'aterrizar') n.alt = 1; if ((n.ph === 'volar' || n.ph === 'arrancar') && n.tx === undefined) n.ph = 'aterrizar'; }
        r.he.push(n); });
      return r;
    }
    // el aeropuerto de otro jugador (su estado ya está puesto como st): se dibuja, y sus helicópteros siguen hacia donde iban
    function drawOnly(AM, ctx, dt) { var s0 = sel, p0 = pend, k0 = pick; sel = null; pend = null; pick = null; try { var o = S(); o.hg.forEach(function (g) { if (g.vph) { g.ph = g.vph; g.vph = null; g.gt = g.vgt || 0; } }); if (dt) animRemote(dt); draw(AM, ctx); } finally { sel = s0; pend = p0; pick = k0; } }
    return { cmdTap: cmdTap, drawRoute: drawRoute, picking: function () { return !!pick; }, endPick: function () { pick = null; list = null; }, tap: tap, card: card, selectAt: selectAt, selected: function () { return sel; }, clearSel: function () { sel = null; pick = null; list = null; }, update: update, draw: draw, drawOnly: drawOnly, at: at, delAt: delAt, delDone: delDone, clear: clear, serialize: serialize, parse: parse, picking: function () { return !!pick; },
      covered: covered, accept: accept, paint: paint, wantsPaint: wantsPaint, kindAt: kindAt, sameArea: sameArea, take: take, put: put, gasAt: gasAt, gasWant: gasWant, gasPut: gasPut, COSTS: { torreA: C_TORRE, hangar: C_HANGAR, helipad: C_HPAD, heliEst: C_EST, heliPk: C_PK, heliDp: C_DP, heli: C_HELI } };
  }
  root.ExorAir = { create: create };
})(typeof window !== 'undefined' ? window : globalThis);
;(function (r) { (r.__EXV = r.__EXV || {})['air.js'] = '0.7.29.4'; /*EXV*/ })(typeof window !== 'undefined' ? window : globalThis);
