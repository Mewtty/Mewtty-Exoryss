// Exoryss · los mercados: la moneda (Exos, guardados en tu HQ), el agente Mewtty (llega en su nave al Community Center
// y vende cosas básicas, surtido nuevo cada 30 minutos; te compra cualquier material al precio mínimo) y el mercado
// entre jugadores (ofertas en exo/mkt, pagos en el buzón exo/mail/<uid>; 5 % de comisión para mantener el CC).
(function (root) {
  'use strict';
  // cuánto vale cada material (en Exos); lo que no está vale 1
  var VAL = { piedra: 1, madera: 1, hojas: 1, paja: 1, agua: 1, tierra: 1, arena: 1, oscura: 2, carbon: 2, carbonN: 2, aluminio: 12, polvora: 6, a99: 40, a99L: 45, a99P: 70, mortero: 2, pizarra: 2, granito: 2, basalto: 2, obsidiana: 5, vidrio: 3, hierro: 2, cobre: 2, piezas: 5, metal: 6, silicio: 8, estano: 8, caucho: 10, litio: 12, cable: 8, circuito: 20, procesador: 60, fertilizante: 3, azufre: 4, cobalto: 15, plata: 18, oro: 30, bauxita: 6, wolframio: 20, niquel: 10, menaTi: 12, titanio: 25, wolfR: 30, cromo: 22, uranio: 40, platino: 60, molibdeno: 30, iridio: 80, osmio: 90 };
  var BASIC = ['piedra', 'madera', 'arena', 'mortero', 'hierro', 'cobre', 'vidrio', 'carbon'];
  var ROT = 30 * 60 * 1000, FEE = 0.05, MAX_OFFERS = 5, OFFER_LIFE = 3 * 24 * 3600 * 1000, MAX_Q = 1000, MAX_P = 100000;
  function H() { return root.ExorHQ; }
  function N() { return root.ExorNet && root.ExorNet.base; }
  function now() { var n = N(); return n && n.serverNow ? n.serverNow() : Date.now(); }
  function val(k) { return VAL[k] || 1; }
  // lo que paga Mewtty por cada cosa (el precio mínimo); también es el mínimo para vender en el mercado de jugadores
  function minPrice(k) { return Math.max(1, Math.round(val(k) * 0.5)); }
  function hash(a, b) { var v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); }
  function rotation() { return Math.floor(now() / ROT); }
  function rotLeft() { return ROT - (now() % ROT); }
  // el surtido de Mewtty en este turno: 5 de las cosas básicas, con su precio y cuántas te vende a ti
  function stock(r) { r = r === undefined ? rotation() : r; var ks = BASIC.slice().sort(function (a, b) { return hash(r, BASIC.indexOf(a)) - hash(r, BASIC.indexOf(b)); }).slice(0, 5);
    return ks.map(function (k, i) { var mul = 1.4 + 0.4 * hash(r, 50 + i); return { k: k, p: Math.max(minPrice(k) + 1, Math.ceil(val(k) * mul)), n: 20 + 10 * Math.floor(hash(r, 90 + i) * 5) }; }); }
  function bought(k) { var h = H().get(); if (!h.mw || h.mw.r !== rotation()) return 0; return h.mw.b[k] || 0; }
  function exos() { return H().get().ex || 0; }
  // ---- Mewtty ----
  // horario de Mewtty: cada día llega entre 6:00 y 7:30 y se va entre 21:00 y 22:30, hora de Chile (en pasos de 30 min, sorteado con la fecha: igual para todos)
  var chFmt = null;
  function chParts(t) { try { if (!chFmt) chFmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Santiago', hour12: false, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }); var p = {}; chFmt.formatToParts(new Date(t)).forEach(function (x) { p[x.type] = +x.value; }); return { s: (p.hour % 24) * 3600 + p.minute * 60 + p.second, key: p.year * 10000 + p.month * 100 + p.day }; } catch (e) { var d = new Date(t - 3 * 3600000); return { s: d.getUTCHours() * 3600 + d.getUTCMinutes() * 60 + d.getUTCSeconds(), key: d.getUTCFullYear() * 10000 + (d.getUTCMonth() + 1) * 100 + d.getUTCDate() }; } }
  function hours(key) { var x = (key * 2654435761) >>> 0; x ^= x >>> 15; x = Math.imul(x, 2246822519) >>> 0; x = (x ^ (x >>> 13)) >>> 0; return { o: 6 * 3600 + (x % 4) * 1800, c: 21 * 3600 + ((x >>> 4) % 4) * 1800 }; }
  function isOpen(t) { var p = chParts(t == null ? now() : t), hh = hours(p.key); return p.s >= hh.o && p.s < hh.c; }
  function nextOpenAt() { var t = now(), p = chParts(t), hh = hours(p.key); if (p.s < hh.o) return { ms: (hh.o - p.s) * 1000, s: hh.o }; var t2 = t + (86400 - p.s + 3600) * 1000, p2 = chParts(t2), h2 = hours(p2.key); return { ms: (86400 - p.s + h2.o) * 1000, s: h2.o }; }
  function untilOpen() { return Math.max(0, nextOpenAt().ms - (now() % 1000)); }
  function untilClose() { var p = chParts(now()); return Math.max(0, (hours(p.key).c - p.s) * 1000 - (now() % 1000)); }
  function clock(sec) { return Math.floor(sec / 3600) + ':' + ('0' + Math.floor(sec % 3600 / 60)).slice(-2); }
  function approx(ms) { var m = ms / 60000; if (m >= 90) return '~' + Math.round(m / 60) + ' h'; if (m >= 55) return '~1 h'; return '~' + Math.max(1, m >= 10 ? Math.round(m / 5) * 5 : Math.ceil(m)) + ' min'; }
  function nextOpen() { return clock(nextOpenAt().s); }
  function closeAt() { return clock(hours(chParts(now()).key).c); }
  function CLOSEDm() { return 'Mewtty no está: vuelve en ' + approx(untilOpen()) + '.'; }
  function agentBuy(k, n) {
    if (!isOpen()) return CLOSEDm();
    var h = H().get(); if (!h.recepcion) return 'Para comprar necesitas el Área de recepción en tu HQ.';
    var it = stock().filter(function (s) { return s.k === k; })[0]; if (!it) return 'Mewtty ya no vende eso en este turno.';
    var left = it.n - bought(k); n = Math.min(n, left); if (n <= 0) return 'Ya le compraste todo lo de este turno.';
    if (n > H().free(k)) n = H().free(k); if (n <= 0) return 'El almacén del HQ no tiene lugar para más ' + (H().NAMES[k] || k).toLowerCase() + '.';
    var cost = n * it.p; if (exos() < cost) { n = Math.floor(exos() / it.p); if (n <= 0) return 'No te alcanzan los Exos (' + it.p + ' cada uno).'; cost = n * it.p; }
    h.ex = exos() - cost; h.inv[k] = (h.inv[k] || 0) + n; if (!h.mw || h.mw.r !== rotation()) h.mw = { r: rotation(), b: {} }; h.mw.b[k] = (h.mw.b[k] || 0) + n; H().save();
    return { n: n, cost: cost };
  }
  function agentSell(k, n) {
    if (!isOpen()) return CLOSEDm();
    var h = H().get(); if (!h.exportacion) return 'Para vender necesitas el Área de exportación en tu HQ.';
    n = Math.min(n, h.inv[k] || 0); if (n <= 0) return 'No tienes eso en el HQ.';
    var got = n * minPrice(k); h.inv[k] -= n; if (h.inv[k] <= 0) delete h.inv[k]; h.ex = exos() + got; H().save(); return { n: n, got: got };
  }
  // ---- mercado entre jugadores ----
  var offers = {}, mail = {}, offOff = null, offMail = null, watching = false, listeners = [];
  function emit() { listeners.forEach(function (f) { try { f(); } catch (e) {} }); }
  function me() { var n = N(); return n && n.uid ? n.uid() : null; }
  function live(o) { return o && !o.b && now() - (o.t || 0) < OFFER_LIFE; }
  // las ofertas se miran solo con el Community Center abierto; el buzón siempre que tengas sesión (así se cobra solo al entrar)
  function watch() { var n = N(); if (watching || !n || !n.mktWatch || !me()) return; watching = true; offOff = n.mktWatch(function (v) { offers = v || {}; tidy(); emit(); }); }
  function unwatch() { try { offOff && offOff(); } catch (e) {} offOff = null; watching = false; }
  var mailUid = null;
  setInterval(function () { var n = N(), u = me(); if (u === mailUid) return; try { offMail && offMail(); } catch (e) {} offMail = null; mailUid = u; mail = {}; if (u && n && n.mailWatch) offMail = n.mailWatch(function (v) { mail = v || {}; collect(); emit(); }); }, 3000);
  // ordenar lo mío: una oferta vencida y sin vender vuelve sola a tu HQ; una vendida ya cobrada se borra (las reglas no dejan borrarla mientras el pago siga en el buzón)
  var tidying = {};
  function tidy() { var n = N(); if (!n) return; mine().forEach(function (o) { if (tidying[o.id] || taking[o.id]) return;
    if (o.b && !mail[o.id]) { tidying[o.id] = 1; n.mktDel(o.id).then(function () {}, function () { setTimeout(function () { delete tidying[o.id]; }, 10000); }); }
    else if (!o.b && now() - (o.t || 0) > OFFER_LIFE + 60000) { tidying[o.id] = 1; cancel(o, function (w) { if (w) { setTimeout(function () { delete tidying[o.id]; }, 10000); return; } if (root.ExorMarketToast) root.ExorMarketToast('Tu oferta de ' + (H().NAMES[o.k] || o.k).toLowerCase() + ' venció: volvió a tu HQ.'); }); } }); }
  // cobrar el buzón: lo que te pagaron por tus ventas; después se borra el pago y la oferta vendida
  var taking = {};
  function collect() { var n = N(); Object.keys(mail).forEach(function (id) { var m = mail[id]; if (!m || taking[id]) return; taking[id] = 1;
    n.mailTake(id).then(function () { var h = H().get(); h.ex = exos() + Math.max(0, Math.floor(m.e || 0)); H().save(); n.mktDel(id).catch(function () {}); if (root.ExorMarketToast) root.ExorMarketToast('Vendiste en el mercado: +' + Math.floor(m.e || 0) + ' Exos.'); }, function () { delete taking[id]; }); }); }
  function list() { var u = me(); return Object.keys(offers).map(function (id) { var o = offers[id]; o.id = id; return o; }).filter(function (o) { return live(o) && o.u !== u; }).sort(function (a, b) { return a.p - b.p || a.t - b.t; }); }
  function mine() { var u = me(); return Object.keys(offers).map(function (id) { var o = offers[id]; o.id = id; return o; }).filter(function (o) { return o.u === u; }).sort(function (a, b) { return b.t - a.t; }); }
  function publish(k, q, p, cb) {
    var h = H().get(), n = N(); if (!me() || !n || !n.mktPut) return cb('Para el mercado entre jugadores tienes que entrar con tu cuenta.');
    if (!h.exportacion) return cb('Para vender necesitas el Área de exportación en tu HQ.');
    q = Math.floor(q); p = Math.floor(p); if (q < 1 || q > MAX_Q) return cb('La cantidad va de 1 a ' + MAX_Q + '.'); if (p < minPrice(k)) return cb('El precio mínimo de ' + (H().NAMES[k] || k).toLowerCase() + ' es ' + minPrice(k) + ' Exos.'); if (p > MAX_P) return cb('Muy caro.');
    if ((h.inv[k] || 0) < q) return cb('No tienes tanto en el HQ.'); if (mine().filter(function (o) { return !o.b; }).length >= MAX_OFFERS) return cb('Ya tienes ' + MAX_OFFERS + ' ofertas a la venta.');
    h.inv[k] -= q; if (h.inv[k] <= 0) delete h.inv[k]; H().save();
    n.mktPut({ k: k, q: q, p: p }).then(function () { cb(''); }, function () { h.inv[k] = (h.inv[k] || 0) + q; H().save(); cb('No se pudo publicar (revisa la conexión o las reglas de Firebase).'); });
  }
  function cancel(o, cb) { var n = N(); if (!n || o.b) return cb('Ya se vendió.');
    n.mktDel(o.id).then(function () { var h = H().get(); h.inv[o.k] = (h.inv[o.k] || 0) + o.q; H().save(); cb(''); }, function () { cb('No se pudo cancelar: puede que alguien la haya comprado recién.'); }); }
  function buy(o, cb) {
    var h = H().get(), n = N(); if (!me() || !n) return cb('Entra con tu cuenta para comprar.');
    if (!h.recepcion) return cb('Para comprar necesitas el Área de recepción en tu HQ.');
    var tot = o.q * o.p; if (exos() < tot) return cb('No te alcanzan los Exos: cuesta ' + tot + '.'); if (o.q > H().free(o.k)) return cb('El almacén del HQ no tiene lugar para ' + o.q + ' de eso.');
    var pay = Math.floor(tot * (1 - FEE));
    h.ex = exos() - tot; H().save();
    n.mktBuy(o, pay).then(function () { h.inv[o.k] = (h.inv[o.k] || 0) + o.q; H().save(); cb(''); }, function () { h.ex = exos() + tot; H().save(); cb('Alguien la compró antes que tú.'); });
  }
  root.ExorMarket = { approx: approx, nextOpen: nextOpen, closeAt: closeAt, isOpen: isOpen, untilOpen: untilOpen, untilClose: untilClose, VAL: VAL, BASIC: BASIC, FEE: FEE, MAX_OFFERS: MAX_OFFERS, OFFER_LIFE: OFFER_LIFE, val: val, minPrice: minPrice, stock: stock, bought: bought, rotation: rotation, rotLeft: rotLeft, exos: exos,
    agentBuy: agentBuy, agentSell: agentSell, watch: watch, unwatch: unwatch, list: list, mine: mine, publish: publish, cancel: cancel, buy: buy, online: function () { return !!me(); }, on: function (f) { listeners.push(f); }, now: now };
})(window);

;(function (r) { (r.__EXV = r.__EXV || {})['market.js'] = '0.7.29.6'; /*EXV*/ })(typeof window !== 'undefined' ? window : globalThis);
