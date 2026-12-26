// Exoryss · el puerto: muelle en la orilla, grúa pluma que sube y baja containers, astillero (dique de cemento que se inunda)
// y barcos cargueros de 4 containers que van y vienen entre dos puertos tuyos por el agua.
// Los patios de containers (envío y recepción) son zonas de logística (logistics.js). Vive en st.po.
(function (root) {
  'use strict';
  var DIRV = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  function K(x, y) { return x + ',' + y; }
  function P(k) { var i = k.indexOf(','); return [+k.slice(0, i), +k.slice(i + 1)]; }
  var C_MUELLE = { mortero: 2, hierro: 1 }, C_BDD = { mortero: 2 }, SHALLOW = 3, C_PLUMA = { metal: 60, hierro: 40, mortero: 50, circuito: 6 }, C_ASTI = { mortero: 200, hierro: 60, metal: 40 };
  var C_BARCO = { metal: 80, hierro: 60, caucho: 10, circuito: 8, procesador: 2 };
  var GR_R = 10, SHIP_MAX = 4, PLUMA_MAX = 6, ASTI_MAX = 2, SHIP_SP = 2.4, SHIP_FUEL = 40, FUEL_TRIP = 1.5, SHIP_BURN = 0.04, SUB_TANK = 25, SUB_BURN = 0.04, GM_CAP = 60, GM_MAX = 8, GM_RATE = 2, RT_MAX = 6, C_GM = { hierro: 30, metal: 15, mortero: 20, caucho: 4 }, SHIP_BUILD = 25;
  var AW = 5, AL = 10; // el astillero mide 5 x 10
  // dónde van los 4 containers en la cubierta (u: a lo largo del barco, v: a lo ancho)
  var SLOT = [[-0.85, -0.56], [-0.85, 0.56], [1.25, -0.56], [1.25, 0.56]];

  function create(h) {
    var st = function () { return h.st(); }, quad = h.quad, seg = h.seg, time = 0;
    var tool = null, erase = false, sel = null, pend = null, pickA = null, pickR = null, paintOn = false, lastPaint = null, bT = 0, msg = '';
    var NOPO = null;
    function S() { var s = st(); if (!s) { NOPO = NOPO || {}; s = { po: NOPO }; NOPO.mu = {}; NOPO.bd = {}; NOPO.gr = []; NOPO.as = []; NOPO.sh = []; NOPO.sb = []; NOPO.pc = []; NOPO.pi = {}; NOPO.dk = {}; } if (!s.po) s.po = { mu: {}, gr: [], as: [], sh: [] }; var o = s.po; o.mu = o.mu || {}; o.bd = o.bd || {}; o.gr = o.gr || []; o.as = o.as || []; o.sh = o.sh || []; o.gm = o.gm || []; o.mn = o.mn || {}; return o; }
    function wet(x, y) { return h.wet(x, y); }
    function LG() { return h.lg(); }
    function nid(p) { return p + Date.now().toString(36).slice(-5) + Math.floor(Math.random() * 36).toString(36); }

    // ---- consultas ----
    function muAt(x, y) { var v = S().mu[K(x, y)]; return v === undefined ? -1 : v; }
    function grAt(x, y) { var G = S().gr; for (var i = 0; i < G.length; i++) { var g = G[i]; if (x >= g.x && y >= g.y && x < g.x + 3 && y < g.y + 3) return g; } return null; }
    function asTiles(a) { var w = a.r % 2 ? AW : AL, hh = a.r % 2 ? AL : AW; return { x0: a.x, y0: a.y, w: w, h: hh }; }
    function asAt(x, y) { var A = S().as; for (var i = 0; i < A.length; i++) { var r = asTiles(A[i]); if (x >= r.x0 && y >= r.y0 && x < r.x0 + r.w && y < r.y0 + r.h) return A[i]; } return null; }
    function bdAt(x, y) { return S().bd[K(x, y)] !== undefined ? 'd' : ''; }
    // ---- V0.7.28: gasolinera de muelle y muelles con nombre (paradas de las rutas) ----
    function gmAt(x, y) { var A = S().gm; for (var i = 0; i < A.length; i++) if (A[i].x === x && A[i].y === y) return A[i]; return null; }
    function openSide(x, y) { for (var d = 0; d < 4; d++) { var nx = x + DIRV[d][0], ny = y + DIRV[d][1]; if (wet(nx, ny) && !(muAt(nx, ny) >= 0) && !bdAt(nx, ny)) return d; } return -1; }
    var mgC = null, sdC = {}, cnT = 0, cnDone = {};
    function mGroups() { var o = S(), n = Object.keys(o.mu).length; if (mgC && mgC.n === n && mgC.t > time - 1) return mgC; var of = {}, list = [], used = {};
      for (var k in o.mu) { if (of[k] !== undefined) continue; var gi = list.length, q = [k], tiles = []; of[k] = gi; while (q.length) { var c = q.pop(); tiles.push(c); var p = P(c); for (var d = 0; d < 4; d++) { var nk = K(p[0] + DIRV[d][0], p[1] + DIRV[d][1]); if (o.mu[nk] !== undefined && of[nk] === undefined) { of[nk] = gi; q.push(nk); } } }
        tiles.sort(); var nm = '', nk2 = ''; for (var i = 0; i < tiles.length; i++) if (o.mn[tiles[i]]) { nm = o.mn[tiles[i]]; nk2 = tiles[i]; break; } list.push({ i: gi, t: tiles, nm: nm, nk: nk2 }); if (nm) used[nm] = 1; }
      // los muelles sin nombre reciben uno fijo ("Muelle 1", "Muelle 2"…) que se guarda
      list.forEach(function (g) { if (g.nm) return; var j = 1; while (used['Muelle ' + j]) j++; g.nm = 'Muelle ' + j; used[g.nm] = 1; g.nk = g.t[0]; o.mn[g.nk] = g.nm; });
      for (var mk in o.mn) if (o.mu[mk] === undefined) delete o.mn[mk];
      mgC = { t: time, n: n, of: of, list: list }; return mgC; }
    function grpOf(key) { var G = mGroups(), i = G.of[key]; return i === undefined ? null : G.list[i]; }
    function grpAt(x, y) { return grpOf(K(x, y)); }
    function stopName(key) { var g = grpOf(key); return g ? g.nm : '(muelle quitado)'; }
    // dónde atraca un barco en esa parada: junto a una grúa pluma que alcance ese muelle, o si no hay, en cualquier lado del muelle que dé al agua libre
    function stopDock(key) { var c0 = sdC[key]; if (c0 && c0.t > time - 2) return c0.d; var g = grpOf(key), best = null; if (g) { var set = {}; g.t.forEach(function (k) { set[k] = 1; }); var o = S();
        for (var i = 0; i < o.gr.length && !best; i++) { var gr = o.gr[i]; if (gr.p < 1) continue; var dk = dockOf(gr); if (dk && set[K(dk.wx - DIRV[dk.n][0], dk.wy - DIRV[dk.n][1])]) best = { x: dk.x, y: dk.y, a: dk.a, g: gr.id }; }
        if (!best) { var gms = o.gm.filter(function (q) { return set[K(q.x, q.y)]; }), cand = [];
          g.t.forEach(function (k) { if (o.mu[k] < 1) return; var p = P(k); for (var d = 0; d < 4; d++) { var wx = p[0] + DIRV[d][0], wy = p[1] + DIRV[d][1]; if (!sea(wx, wy)) continue; var sx = wx + 0.5 + DIRV[d][0], sy = wy + 0.5 + DIRV[d][1]; if (!sea(Math.floor(sx), Math.floor(sy))) continue; var dg = gms.reduce(function (m, q) { return Math.min(m, Math.hypot(q.x + 0.5 - sx, q.y + 0.5 - sy)); }, 99); cand.push({ x: sx, y: sy, a: d % 2 ? 0 : Math.PI / 2, g: null, s: dg }); } });
          cand.sort(function (a, b) { return a.s - b.s; }); best = cand[0] || null; } }
      sdC[key] = { t: time, d: best }; return best; }
    function gmNear(x, y, r) { return S().gm.filter(function (q) { return q.p >= 1 && Math.hypot(q.x + 0.5 - x, q.y + 0.5 - y) <= r; }); }
    function pathLen(pth, x, y) { var L = 0, px = x, py = y; (pth || []).forEach(function (q) { L += Math.hypot(q[0] - px, q[1] - py); px = q[0]; py = q[1]; }); return L; }
    function gmWhy(x, y) { if (S().gm.length >= GM_MAX) return 'Llegaste al máximo de gasolineras de muelle (' + GM_MAX + ').'; if (gmAt(x, y)) return 'Ya hay una.'; if (muAt(x, y) < 0) return 'Va sobre el muelle, en el borde pegado al agua.'; if (muAt(x, y) < 1) return 'Espera a que el dron arme ese muelle.'; if (openSide(x, y) < 0) return 'Ponla en el borde del muelle, pegada al agua libre.'; if (grAt(x, y)) return 'Ahí hay una grúa.'; return ''; }
    function at(x, y) { return grAt(x, y) || asAt(x, y) || gmAt(x, y) || (muAt(x, y) >= 0 ? { mu: 1 } : null) || (bdAt(x, y) ? { bd: 1 } : null) || pcAt(x, y) || (piAt(x, y) >= 0 && !deckBuilt(x, y) ? { pi: 1 } : null) || (dkAt(x, y) >= 0 && !deckBuilt(x, y) ? { dk: 1 } : null); }
    // agua libre para los barcos: agua sin bordes encima
    function sea(x, y) { return wet(x, y) && !bdAt(x, y) && !(piAt(x, y) >= 0) && !(muAt(x, y) >= 0); }
    // agua poco profunda: hay tierra a 3 casillas o menos; y esa orilla tiene que ser de tu zona
    function shoreOf(x, y) { var best = null, bd = 99; for (var j = -SHALLOW; j <= SHALLOW; j++) for (var i = -SHALLOW; i <= SHALLOW; i++) { if (wet(x + i, y + j)) continue; var d = Math.max(Math.abs(i), Math.abs(j)); if (d < bd || (d === bd && best && !best.z && h.inZone(x + i, y + j))) { bd = d; best = { x: x + i, y: y + j, z: h.inZone(x + i, y + j) }; } } return best; }
    function zoneShore(x, y) { for (var j = -SHALLOW; j <= SHALLOW; j++) for (var i = -SHALLOW; i <= SHALLOW; i++) if (!wet(x + i, y + j) && h.inZone(x + i, y + j)) return true; return false; }
    function shipNear(x, y, r) { var L = S().sh, b = null, bd = r || 2; for (var i = 0; i < L.length; i++) { var d = Math.hypot(L[i].x - x, L[i].y - y); if (d < bd) { bd = d; b = L[i]; } } return b; }
    function nearWater(x, y) { for (var d = 0; d < 4; d++) if (wet(x + DIRV[d][0], y + DIRV[d][1])) return d; return -1; }
    function cc(g) { return { x: g.x + 1.5, y: g.y + 1.5 }; }
    // el lugar de atraque de una grúa: el agua pegada a un muelle armado dentro de su alcance; el barco queda paralelo al muelle
    function dockOf(g) {
      if (g._dk && g._dk.t > time - 3) return g._dk.d; var c = cc(g), best = null, bd = 1e9, M = S().mu;
      for (var k in M) { if (M[k] < 1) continue; var p = P(k), dd = Math.hypot(p[0] + 0.5 - c.x, p[1] + 0.5 - c.y); if (dd > GR_R - 1.5) continue;
        for (var d = 0; d < 4; d++) { var wx = p[0] + DIRV[d][0], wy = p[1] + DIRV[d][1]; if (!wet(wx, wy)) continue;
          if (bdAt(wx, wy) || muAt(wx, wy) >= 0) continue; var sx = wx + 0.5 + DIRV[d][0] * 1.0, sy = wy + 0.5 + DIRV[d][1] * 1.0, ds = Math.hypot(sx - c.x, sy - c.y); if (ds > GR_R - 0.5) continue;
          if (dd < bd) { bd = dd; best = { x: sx, y: sy, a: (d % 2 ? 0 : Math.PI / 2), wx: wx, wy: wy, n: d }; } } }
      g._dk = { t: time, d: best }; return best;
    }
    function inReach(g, x, y) { var c = cc(g); return Math.hypot(x - c.x, y - c.y) <= GR_R; }
    function slotPos(sh, i) { var s = SLOT[i], ca = Math.cos(sh.a), sa = Math.sin(sh.a); return { x: sh.x + ca * s[0] - sa * s[1], y: sh.y + sa * s[0] + ca * s[1] }; }

    // ---- poner ----
    function muWhy(x, y) { if (muAt(x, y) >= 0) return 'Ya hay muelle.'; if (wet(x, y)) { var bw = bdWhy(x, y); return bw === 'Ya hay algo.' ? 'Ahí ya hay algo.' : bw; } /* V0.7.27.1: también sobre el agua baja, igual que el borde */ if (nearWater(x, y) < 0) return 'Tiene que tocar el agua.'; var w = h.landWhy(x, y); if (w) return w; if (h.lgFloor && h.lgFloor(x, y) >= 0) return 'Ahí hay piso de logística.'; if (at(x, y)) return 'Ahí ya hay algo.'; return ''; }
    function bdWhy(x, y) { if (at(x, y)) return 'Ya hay algo.'; if (!wet(x, y)) return 'El borde va en el agua, cerca de la orilla.'; if (!shoreOf(x, y)) return 'Solo en agua poco profunda: a ' + SHALLOW + ' casillas de la orilla o menos.'; if (!zoneShore(x, y)) return 'Fuera de tu zona: la orilla de al lado tiene que ser tuya.'; var w = h.waterWhy(x, y); if (w) return w; if (shipNear(x + 0.5, y + 0.5, 1.6)) return 'Hay un barco encima.'; return ''; }
    function paintT(x, y) {
      var o = S(), k = K(x, y), isMu = tool === 'muelle', M = isMu ? o.mu : o.bd, C = isMu ? C_MUELLE : C_BDD;
      if (erase) { if (M[k] === undefined) return; if (isMu && gmAt(x, y)) { h.toast('Primero quita la gasolinera de muelle.'); return; } delete M[k]; h.refund(C); return; }
      var w = isMu ? muWhy(x, y) : bdWhy(x, y); if (w) { if (w !== 'Ya hay muelle.' && w !== 'Ya hay algo.') h.toast(w); return; } if (!h.payable(C)) { h.toast('Cada casilla cuesta ' + h.costTxt(C) + '.'); return; }
      h.pay(C); M[k] = 0; if (h.clearTile) h.clearTile(x, y); if (h.clearNear) h.clearNear(x, y);
    }
    function paint(pt, phase, t) {
      if (t) { tool = t; mtool = t; } var paintTile = (tool === 'pilarT' || tool === 'pisoT') ? mPaintTile : paintT;
      var x = Math.floor(pt.x), y = Math.floor(pt.y);
      if (phase === 'start') { paintOn = true; lastPaint = null; }
      if (!paintOn) return; if (lastPaint && lastPaint[0] === x && lastPaint[1] === y) return;
      if (lastPaint) { var dx = x - lastPaint[0], dy = y - lastPaint[1], n = Math.max(Math.abs(dx), Math.abs(dy)); for (var i = 1; i <= n; i++) paintTile(Math.round(lastPaint[0] + dx * i / n), Math.round(lastPaint[1] + dy * i / n)); } else paintTile(x, y);
      lastPaint = [x, y]; if (phase === 'end') { paintOn = false; lastPaint = null; h.save(); }
    }
    function plumaWhy(x, y) {
      if (S().gr.length >= PLUMA_MAX) return 'Llegaste al máximo de grúas pluma (' + PLUMA_MAX + ').';
      for (var j = 0; j < 3; j++) for (var i = 0; i < 3; i++) { var tx = x + i, ty = y + j; if (wet(tx, ty)) return 'Va en tierra.'; var w = h.landWhy(tx, ty); if (w) return w; if (at(tx, ty)) return 'Ahí ya hay algo del puerto.'; if (h.lgBusy && h.lgBusy(tx, ty)) return 'Ahí hay un patio, una pista o un almacén.'; }
      return '';
    }
    // astillero: el lado de la compuerta (r) da al agua; adentro puede ser tierra o agua (el dique es de cemento)
    function asRect(cx, cy, r) { var w = r % 2 ? AW : AL, hh = r % 2 ? AL : AW; return { x: cx - Math.floor(w / 2), y: cy - Math.floor(hh / 2), w: w, h: hh, r: r }; }
    function gateTiles(q) { var o = []; for (var i = 0; i < (q.r % 2 ? q.w : q.h); i++) { if (q.r === 0) o.push([q.x + q.w, q.y + i]); else if (q.r === 2) o.push([q.x - 1, q.y + i]); else if (q.r === 1) o.push([q.x + i, q.y + q.h]); else o.push([q.x + i, q.y - 1]); } return o; }
    function asWhy(q) {
      if (S().as.length >= ASTI_MAX) return 'Llegaste al máximo de astilleros (' + ASTI_MAX + ').';
      var nw = 0, nl = 0; for (var j = 0; j < q.h; j++) for (var i = 0; i < q.w; i++) { var tx = q.x + i, ty = q.y + j; if (at(tx, ty)) return 'Choca con algo del puerto.'; if (wet(tx, ty)) { nw++; var w2 = h.waterWhy(tx, ty); if (w2) return w2; } else { nl++; var w = h.landWhy(tx, ty); if (w) return w; } }
      var gw = gateTiles(q).filter(function (t) { return wet(t[0], t[1]); }).length; if (gw < 3) return 'La compuerta (la punta con la flecha) tiene que dar al agua. GIRAR para cambiarla de lado.';
      if (!nl) return 'Una parte tiene que estar en la orilla.';
      return '';
    }
    function tap(t, x, y) {
      tool = t; if (mTap(t, x, y)) return;
      if (t === 'muelle' || t === 'borde') { paintT(x, y); h.save(); return; }
      if (t === 'pluma') { var gx = x - 1, gy = y - 1, w = plumaWhy(gx, gy); if (w) { h.toast(w); return; } if (!h.payable(C_PLUMA)) { h.toast('La grúa pluma cuesta ' + h.costTxt(C_PLUMA) + '.'); return; }
        h.pay(C_PLUMA); var g = { id: nid('g'), x: gx, y: gy, p: 0, ang: -Math.PI / 2, tr: 4, hk: 0 }; S().gr.push(g); sel = g; for (var j = 0; j < 3; j++) for (var i = 0; i < 3; i++) if (h.clearTile) h.clearTile(gx + i, gy + j); h.save();
        h.toast('Grúa pluma puesta: acerca el dron para que la arme. Alcanza ' + GR_R + ' casillas: pon a su alcance el muelle y los patios de containers.'); return; }
      if (t === 'gasMuelle') { var wg = gmWhy(x, y); if (wg) { h.toast(wg); return; } if (!h.payable(C_GM)) { h.toast('La gasolinera de muelle cuesta ' + h.costTxt(C_GM) + '.'); return; }
        h.pay(C_GM); var q = { id: nid('f'), x: x, y: y, p: 0, L: 0, d: openSide(x, y) }; S().gm.push(q); sel = q; sdC = {}; h.save(); h.toast('Gasolinera de muelle en obra: acerca el dron. Llévale gasolina con un tubo desde tierra.'); return; }
      if (t === 'astillero') { var r = pend && pend.t === 'as' ? pend.q.r : 0; pend = { t: 'as', q: asRect(x, y, r) }; pend.why = asWhy(pend.q); return; }
    }
    function asConfirm() { if (!pend || pend.t !== 'as') return; var q = pend.q; q.why = asWhy(q); if (q.why) { h.toast(q.why); return; } if (!h.payable(C_ASTI)) { h.toast('El astillero cuesta ' + h.costTxt(C_ASTI) + '.'); return; }
      h.pay(C_ASTI); var a = { id: nid('a'), x: q.x, y: q.y, r: q.r, p: 0, ph: 'obra', sp: 0, fl: 0, gt: 0 }; S().as.push(a); for (var j = 0; j < q.h; j++) for (var i = 0; i < q.w; i++) if (h.clearTile) h.clearTile(q.x + i, q.y + j); sel = a; pend = null; h.save();
      h.toast('Astillero en obra: acerca el dron. Cuando esté listo, toca CONSTRUIR BARCO.'); }
    function wantsPaint(t) { var u = t || tool; return u === 'muelle' || u === 'borde' || u === 'pilarT' || u === 'pisoT'; }

    // ---- barcos: camino por el agua ----
    function waterPath(x0, y0, x1, y1) {
      var sx = Math.floor(x0), sy = Math.floor(y0), gx = Math.floor(x1), gy = Math.floor(y1);
      var mnx = Math.min(sx, gx) - 70, mny = Math.min(sy, gy) - 70, W = Math.max(sx, gx) + 70 - mnx, H = Math.max(sy, gy) + 70 - mny; if (W * H > 260000) return null;
      var prev = new Int32Array(W * H).fill(-2), q = new Int32Array(W * H), qh = 0, qt = 0, si = (sy - mny) * W + (sx - mnx), gi = (gy - mny) * W + (gx - mnx), wc = new Int8Array(W * H);
      function ok(i) { if (wc[i]) return wc[i] > 0; var x = i % W + mnx, y = Math.floor(i / W) + mny, v = sea(x, y) && (sea(x + 1, y) || sea(x - 1, y)) && (sea(x, y + 1) || sea(x, y - 1)); wc[i] = v ? 1 : -1; return v; }
      prev[si] = -1; q[qt++] = si; var n = 0;
      while (qh < qt && n < 120000) { var c = q[qh++]; n++; if (c === gi) break; var cx = c % W, cy = (c / W) | 0;
        for (var d = 0; d < 4; d++) { var nx = cx + DIRV[d][0], ny = cy + DIRV[d][1]; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue; var ni = ny * W + nx; if (prev[ni] !== -2) continue; if (ni !== gi && !ok(ni)) continue; prev[ni] = c; q[qt++] = ni; } }
      if (prev[gi] === -2) return null;
      var out = [], k = gi; while (k >= 0) { out.push([k % W + mnx + 0.5, ((k / W) | 0) + mny + 0.5]); k = prev[k]; } out.reverse();
      // se salta puntos en línea recta para que el barco no zigzaguee
      var sm = [out[0]]; for (var i = 1; i < out.length - 1; i++) { var a = sm[sm.length - 1], b = out[i + 1]; if (!lineWet(a[0], a[1], b[0], b[1])) sm.push(out[i]); } sm.push(out[out.length - 1]); return sm;
    }
    function lineWet(x0, y0, x1, y1) { var L = Math.hypot(x1 - x0, y1 - y0), n = Math.ceil(L * 2); for (var i = 1; i < n; i++) { var x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n; if (!sea(Math.floor(x), Math.floor(y))) return false; } return true; }
    function grById(id) { var G = S().gr; for (var i = 0; i < G.length; i++) if (G[i].id === id) return G[i]; return null; }
    function angTo(a, b) { var d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; }
    function steer(o, ta, rate, dt) { var d = angTo(o.a, ta); o.a += Math.max(-rate * dt, Math.min(rate * dt, d)); return Math.abs(d) < 0.05; }
    function updShip(sh, dt) {
      if (sh.fu === undefined) sh.fu = SHIP_FUEL;
      // rutas viejas (dos grúas pluma, A y B) → paradas en sus muelles
      if (!sh.rt && sh.A && sh.B) { var ga = grById(sh.A), gb = grById(sh.B), da = ga && dockOf(ga), db = gb && dockOf(gb); if (da && db) { sh.rt = [K(da.wx - DIRV[da.n][0], da.wy - DIRV[da.n][1]), K(db.wx - DIRV[db.n][0], db.wy - DIRV[db.n][1])]; sh.ri = sh.to === 'B' ? 1 : 0; sh.A = sh.B = null; } }
      if (!sh.rt) sh.rt = []; sh.rt = sh.rt.filter(function (k) { return S().mu[k] !== undefined; }); if ((sh.ri | 0) >= sh.rt.length) sh.ri = 0;
      if (sh.ph === 'navegar') {
        if (!sh.path || !sh.path.length) { sh.ph = 'espera'; return; }
        var p = sh.path[0], dx = p[0] - sh.x, dy = p[1] - sh.y, d = Math.hypot(dx, dy), sp = SHIP_SP * (sh.fu > 0 ? 1 : 0.35) * dt;
        steer(sh, Math.atan2(dy, dx), 1.4, dt); var al = Math.max(0.25, Math.cos(angTo(sh.a, Math.atan2(dy, dx))));
        if (d < 0.6) { sh.path.shift(); if (!sh.path.length) { sh.ph = sh.dk ? 'atracar' : 'espera'; } return; }
        sh.x += Math.cos(sh.a) * sp * al; sh.y += Math.sin(sh.a) * sp * al; sh.fu = Math.max(0, sh.fu - sp * al * SHIP_BURN); sh.wk = (sh.wk || 0) + dt;
        if (sh.fu <= 0 && !sh.dry) { sh.dry = 1; sh.why = 'Se quedó sin gasolina: sigue muy lento hasta el muelle.'; } return;
      }
      if (sh.ph === 'atracar') { var dk = sh.dk; if (!dk) { sh.ph = 'espera'; return; }
        var ex = dk.x - sh.x, ey = dk.y - sh.y, de = Math.hypot(ex, ey); if (de > 0.05) { var s2 = Math.min(de, 1.2 * dt); sh.x += ex / de * s2; sh.y += ey / de * s2; }
        var ta = Math.abs(angTo(sh.a, dk.a)) < Math.PI / 2 ? dk.a : dk.a + Math.PI; if (steer(sh, ta, 0.8, dt) && de < 0.1) { sh.ph = 'atracado'; sh.dock = dk.g; sh.dg = sh.at; sh.wt = 0; sh.done = false; sh.dry = 0; sh.np = null; } return; }
      if (sh.ph === 'atracado') {
        sh.wt += dt; var gg = sh.dock ? grById(sh.dock) : null; if (sh.dock && !gg) sh.dock = null;
        // gasolina: de una gasolinera de muelle al lado del barco (o, como antes, de una gasolinera en tierra cerca de la grúa)
        sh.fill = null;
        if (sh.fu < SHIP_FUEL - 0.01) { var gm = gmNear(sh.x, sh.y, 4.5).filter(function (q) { return q.L > 0.01; })[0]; if (gm) { var t = Math.min(SHIP_FUEL - sh.fu, GM_RATE * dt, gm.L); gm.L -= t; sh.fu += t; sh.fill = gm; }
          else if (gg && h.stations) { var gs = h.stations().filter(function (o) { return Math.hypot(o.x - (gg.x + 1), o.y - (gg.y + 1)) < 14; })[0]; if (gs) sh.fu += h.refuel(gs.g, Math.min(SHIP_FUEL - sh.fu, 2 * dt)); } }
        if (!gg) sh.done = true;
        if (sh.done && sh.wt > 3) depart(sh, dt); return;
      }
      if (sh.ph === 'espera') { sh.tw = (sh.tw || 0) + dt; if (sh.tw > 2 && sh.rt.length) { sh.tw = 0; goTo(sh, sh.rt[sh.ri | 0]); } }
    }
    // ruta del barco: calcula el camino hasta la parada; sale solo con la gasolina del tramo más un 20% (si está en el mar, va igual)
    function plan(sh, key) { var dk = stopDock(key); if (!dk) return { why: (grpOf(key) ? stopName(key) + ' no tiene un lado libre hacia el agua para atracar.' : 'La parada ya no existe.') };
      var pth = waterPath(sh.x, sh.y, dk.x, dk.y); if (!pth) return { why: 'No hay camino por el agua hasta ' + stopName(key) + '.' };
      return { dk: dk, pth: pth, need: pathLen(pth, sh.x, sh.y) * SHIP_BURN * 1.2, key: key }; }
    function goTo(sh, key, pl) { pl = pl || plan(sh, key); if (!pl.pth) { sh.why = pl.why; sh.ph = 'espera'; return; }
      sh.why = ''; sh.path = pl.pth; sh.dk = pl.dk; sh.at = key; sh.ph = 'navegar'; sh.dock = null; sh.dg = null; sh.np = null; }
    function depart(sh, dt) { if (!sh.rt.length) { sh.why = sh.rt.length ? '' : 'Sin ruta: elige sus paradas en el modo COMANDO.'; return; }
      var ni = sh.rt.length === 1 ? 0 : ((sh.ri | 0) + 1) % sh.rt.length, key = sh.rt[ni];
      if (sh.rt.length === 1 && grpOf(key) && sh.dg && grpOf(sh.dg) === grpOf(key)) { sh.why = 'Tiene una sola parada: se queda en ' + stopName(key) + '.'; return; }
      sh.pT = (sh.pT || 0) - dt; if (sh.np && sh.np.key === key && sh.pT > 0) { /* usa el cálculo guardado */ } else { sh.pT = 4; sh.np = plan(sh, key); }
      var pl = sh.np; if (!pl.pth) { sh.why = pl.why; return; }
      if (pl.need > SHIP_FUEL) { sh.why = 'El tramo a ' + stopName(key) + ' necesita ' + pl.need.toFixed(1) + ' L y el tanque es de ' + SHIP_FUEL + ' L: pon una parada en medio.'; return; }
      if (sh.fu + 0.01 < pl.need) { sh.why = sh.fill ? 'Cargando gasolina para ir a ' + stopName(key) + ' (' + sh.fu.toFixed(1) + ' de ' + pl.need.toFixed(1) + ' L).' : 'Le falta gasolina para ir a ' + stopName(key) + ' (tiene ' + sh.fu.toFixed(1) + ' de ' + pl.need.toFixed(1) + ' L): pon una gasolinera de muelle con gasolina en este muelle.'; return; }
      sh.ri = ni; goTo(sh, key, pl); }

    // ---- grúa pluma: un container por vez ----
    function updCrane(g, dt) {
      var c = cc(g), lg = LG(); if (!lg) return; var CT = lg.ct();
      // al cargar la partida, la grúa puede venir con un container colgando: lo deja en un lugar libre de sus patios
      if (g.hold && !g.job) { var hk2 = null; for (var hk in lg.zones()) { var zz = lg.zone2(hk); if ((zz !== 'k' && zz !== 'v') || CT[hk] || !lg.built(hk)) continue; var hp = P(hk); if (inReach(g, hp[0] + 0.5, hp[1] + 0.5)) { hk2 = hk; break; } } if (hk2) { g.job = { ct: g.hold, ph: 'llevar', tk: hk2 }; g.hold = null; } }
      if (!g.job) {
        var sh = S().sh.filter(function (s) { return s.ph === 'atracado' && s.dock === g.id; })[0]; if (!sh) { g.idle = (g.idle || 0) + dt; return; }
        // 1) bajar lo que trae (lo que no se cargó aquí) a un lugar libre del patio de recepción
        for (var i = 0; i < 4 && !g.job; i++) { var ctn = sh.sl[i]; if (!ctn || ctn.from === g.id) continue; var free = null, fd = 1e9; for (var k in lg.zones()) { if (lg.zone2(k) !== 'v' || CT[k] || !lg.built(k)) continue; var p = P(k); if (!inReach(g, p[0] + 0.5, p[1] + 0.5)) continue; var dd = Math.hypot(p[0] - c.x, p[1] - c.y); if (dd < fd) { fd = dd; free = k; } }
          if (free) g.job = { fs: sh.id, fi: i, tk: free, ph: 'ir' }; else { sh.why = 'No hay lugar libre en el patio de recepción al alcance de la grúa.'; } }
        // 2) subir los containers llenos del patio de envío
        if (!g.job) for (i = 0; i < 4 && !g.job; i++) { if (sh.sl[i]) continue; var full = null, fb = 1e9; for (var k2 in CT) { var q2 = CT[k2]; if (lg.zone2(k2) !== 'k' || q2.go || lg.ctN(q2) < lg.CT_CAP) continue; var p2 = P(k2); if (!inReach(g, p2[0] + 0.5, p2[1] + 0.5)) continue; var d2 = Math.hypot(p2[0] - c.x, p2[1] - c.y); if (d2 < fb) { fb = d2; full = k2; } }
          if (full) g.job = { fk: full, ts: sh.id, ti: i, ph: 'ir' }; }
        if (!g.job) sh.done = true; else sh.done = false;
        return;
      }
      var j = g.job, src = jobSrc(g, j), dst = jobDst(g, j); if (!src || !dst) { if (j.ct && j.fk) { var back = LG().ct()[j.fk]; if (back) back.go = false; } g.job = null; return; }
      var tgt = j.ph === 'ir' ? src : dst, ta = Math.atan2(tgt.y - c.y, tgt.x - c.x), tr = Math.max(2.2, Math.min(GR_R, Math.hypot(tgt.x - c.x, tgt.y - c.y)));
      var okA = Math.abs(angTo(g.ang, ta)) < 0.02; g.ang += Math.max(-0.9 * dt, Math.min(0.9 * dt, angTo(g.ang, ta)));
      var okR = Math.abs(g.tr - tr) < 0.05; g.tr += Math.max(-2.5 * dt, Math.min(2.5 * dt, tr - g.tr));
      if (okA && okR) { g.hk = Math.min(1, (g.hk || 0) + dt * 1.4); if (g.hk >= 1) { g.hk = 0;
        if (j.ph === 'ir') { // engancha
          if (j.fk) { var ck = CT[j.fk]; if (!ck) { g.job = null; return; } j.ct = ck; ck.go = true; delete CT[j.fk]; } else { var s1 = shById(j.fs); j.ct = s1.sl[j.fi]; s1.sl[j.fi] = null; }
          j.ph = 'llevar'; }
        else { // suelta
          j.ct.go = false; if (j.tk) { if (CT[j.tk]) { j.ph = 'ir'; return; } CT[j.tk] = j.ct; } else { var s2 = shById(j.ts); if (!s2 || s2.sl[j.ti]) { g.job = null; return; } j.ct.from = g.id; s2.sl[j.ti] = j.ct; }
          g.job = null; h.save(); } } }
    }
    function shById(id) { var L = S().sh; for (var i = 0; i < L.length; i++) if (L[i].id === id) return L[i]; return null; }
    function jobSrc(g, j) { if (j.ph === 'llevar') return { x: 0, y: 0 }; if (j.fk) { var p = P(j.fk); return { x: p[0] + 0.5, y: p[1] + 0.5 }; } var s = shById(j.fs); return s && s.ph === 'atracado' ? slotPos(s, j.fi) : null; }
    function jobDst(g, j) { if (j.tk) { var p = P(j.tk); return { x: p[0] + 0.5, y: p[1] + 0.5 }; } var s = shById(j.ts); return s && s.ph === 'atracado' ? slotPos(s, j.ti) : null; }

    // ---- astillero ----
    function updYard(a, dt) {
      var r = asTiles(a), pos = h.pos(), cx = r.x0 + r.w / 2, cy = r.y0 + r.h / 2, near = Math.hypot(cx - pos.x, cy - pos.y) < h.BUILD_RANGE + 5;
      if (a.ph === 'obra') { if (near) { a.p = Math.min(1, a.p + dt * (globalThis.__exBM || 1) / 20); if (Math.random() < 0.25 && h.beam) h.beam(r.x0 + Math.random() * r.w, r.y0 + Math.random() * r.h); if (a.p >= 1) { a.ph = 'listo'; h.toast('Astillero listo: toca CONSTRUIR BARCO.'); h.save(); } } return; }
      if (a.ph === 'barco') { if (near) { a.sp = Math.min(1, a.sp + dt * (globalThis.__exBM || 1) / SHIP_BUILD); if (Math.random() < 0.3 && h.beam) h.beam(cx + (Math.random() - 0.5) * 2, cy + (Math.random() - 0.5) * 6); if (a.sp >= 1) { a.ph = 'inundar'; h.toast('Barco armado: el dique se llena de agua.'); } } return; }
      if (a.ph === 'inundar') { a.fl = Math.min(1, a.fl + dt / 5); if (a.fl >= 1) a.ph = 'abrir'; return; }
      if (a.ph === 'abrir') { a.gt = Math.min(1, a.gt + dt / 2.5); if (a.gt >= 1) { launch(a); a.ph = 'cerrar'; } return; }
      if (a.ph === 'cerrar') { a.gt = Math.max(0, a.gt - dt / 2.5); if (a.gt <= 0) a.ph = 'vaciar'; return; }
      if (a.ph === 'vaciar') { a.fl = Math.max(0, a.fl - dt / 6); if (a.fl <= 0) { a.ph = 'listo'; a.sp = 0; h.save(); } return; }
    }
    function launch(a) { var r = asTiles(a), cx = r.x0 + r.w / 2, cy = r.y0 + r.h / 2, D = DIRV[a.r], ax = cx + D[0] * (a.r % 2 ? r.h / 2 + 4 : r.w / 2 + 4), ay = cy + D[1] * (a.r % 2 ? r.h / 2 + 4 : r.w / 2 + 4);
      if (a.kind === 'sub') { var su = launchSub(cx, cy, Math.atan2(D[1], D[0])); su.ph = 'ir'; su.path = [[ax, ay]]; su.job = null; a.kind = null; return; }
      var sh = { id: nid('s'), x: cx, y: cy, a: Math.atan2(D[1], D[0]), sl: [null, null, null, null], ph: 'navegar', path: [[ax, ay]], fu: SHIP_FUEL, A: null, B: null, to: 'A', from: a.id, rt: [], ri: 0 };
      S().sh.push(sh); sel = sh; h.toast('¡Barco al agua! En el modo COMANDO tócalo y elige sus paradas (los muelles).'); h.save(); }

    // ---- cada cuadro ----
    function update(dt, AM, ctx) {
      // núcleos portátiles armados con el precio viejo: se devuelve la diferencia una sola vez
      var old = M().pc.filter(function (c) { return c.v !== 2; }); if (old.length) { old.forEach(function (c) { c.v = 2; h.refund(PC_DIFF); }); h.toast('El núcleo portátil ahora cuesta menos: te devolví la diferencia (' + h.costTxt(PC_DIFF) + (old.length > 1 ? ', por cada uno' : '') + ').'); h.save(); }
      time += dt; var o = S(), pos = h.pos(), R = h.BUILD_RANGE;
      bT += dt; if (bT > 0.1) { bT = 0; var n = 0; [o.mu, o.bd].forEach(function (M) { for (var k in M) { if (M[k] >= 1 || n >= 3) continue; var p = P(k); if (Math.hypot(p[0] + 0.5 - pos.x, p[1] + 0.5 - pos.y) > R) continue; M[k] = 1; n++; if (h.beam) h.beam(p[0] + 0.5, p[1] + 0.5); } }); }
      o.gr.forEach(function (g) { if (g.p < 1) { if (Math.hypot(g.x + 1.5 - pos.x, g.y + 1.5 - pos.y) < R + 2) { g.p = Math.min(1, g.p + dt * (globalThis.__exBM || 1) / 14); if (Math.random() < 0.2 && h.beam) h.beam(g.x + Math.random() * 3, g.y + Math.random() * 3); if (g.p >= 1) { h.toast('Grúa pluma lista.'); h.save(); } } return; } updCrane(g, dt); });
      cnT -= dt; if (cnT <= 0 && h.clearNear) { cnT = 2; var nD = 0; [o.mu, o.bd].forEach(function (Mm) { for (var ck in Mm) { if (cnDone[ck] || nD > 120) continue; var cp = P(ck); if (Math.abs(cp[0] - pos.x) > 60 || Math.abs(cp[1] - pos.y) > 60) continue; nD++; if (h.clearNear(cp[0], cp[1])) cnDone[ck] = 1; } }); }
      o.gm.forEach(function (q) { if (q.p < 1 && Math.hypot(q.x + 0.5 - pos.x, q.y + 0.5 - pos.y) < R + 2) { q.p = Math.min(1, q.p + dt * (globalThis.__exBM || 1) / 8); if (Math.random() < 0.2 && h.beam) h.beam(q.x + 0.5, q.y + 0.5); if (q.p >= 1) { h.toast('Gasolinera de muelle lista: llévale gasolina con un tubo.'); h.save(); } } });
      o.as.forEach(function (a) { updYard(a, dt); });
      o.sh.forEach(function (s) { updShip(s, dt); });
      updMarine(dt);
    }
    function inView(x, y, ctx, m) { return Math.abs(x - ctx.cam.x) < ctx.hw + (m || 2) && Math.abs(y - ctx.cam.y) < ctx.hh + (m || 2); }
    function draw(AM, ctx) {
      var o = S(), lo = h.low, hi = h.high, night = h.sun() < 0.35, lg = LG();
      // muelle: cemento con borde de franjas hacia el agua, bitas y defensas de goma
      for (var k in o.mu) { var p = P(k), x = p[0] + 0.5, y = p[1] + 0.5; if (!inView(x, y, ctx, 1)) continue; var b = o.mu[k] >= 1, onW = wet(p[0], p[1]);
        if (b && onW) { quad(lo, x, y, 1.3, 1.3, 0, null, 0.9, 0.96, 1, 0.14 + 0.05 * Math.sin(time * 1.5 + p[0] * 0.7 + p[1]), 7); quad(lo, x + 0.08, y + 0.1, 1.02, 1.02, 0, AM.sombra, 0, 0, 0, 0.3, 0); }
        quad(lo, x, y, 1.02, 1.02, 0, AM.muelleP, b ? 1 : 0.35, b ? 1 : 0.75, 1, b ? 1 : 0.5, b ? 0 : 4);
        if (!b) continue; for (var d = 0; d < 4; d++) { var mx = p[0] + DIRV[d][0], my = p[1] + DIRV[d][1]; if (!wet(mx, my) || muAt(mx, my) >= 0 || bdAt(mx, my)) continue; var ex = x + DIRV[d][0] * 0.42, ey = y + DIRV[d][1] * 0.42;
          quad(lo, ex, ey, d % 2 ? 1.0 : 0.16, d % 2 ? 0.16 : 1.0, 0, AM.czRaya || null, 1, 1, 1, 1, 0); quad(lo, x + DIRV[d][0] * 0.52, y + DIRV[d][1] * 0.52, d % 2 ? 0.34 : 0.1, d % 2 ? 0.1 : 0.34, 0, null, 0.08, 0.08, 0.09, 1, 3);
          quad(lo, x + DIRV[d][0] * 0.22, y + DIRV[d][1] * 0.22, 0.2, 0.2, 0, AM.bita || null, 0.25, 0.27, 0.3, 1, AM.bita ? 0 : 7); } }
      drawBorders(AM, ctx, o);
      o.gm.forEach(function (q) { if (inView(q.x + 0.5, q.y + 0.5, ctx, 2)) drawGm(AM, q); });
      // astilleros
      o.as.forEach(function (a) { var r = asTiles(a); if (!inView(r.x0 + r.w / 2, r.y0 + r.h / 2, ctx, 8)) return; drawYard(AM, a, r, a.p < 1 ? 4 : 0); });
      if (pend && pend.t === 'as') { var q = pend.q; drawYard(AM, { r: q.r, p: 0, fl: 0, gt: 0, ph: 'pend' }, { x0: q.x, y0: q.y, w: q.w, h: q.h }, 4); h.outline({ x0: q.x, y0: q.y, w: q.w, h: q.h }, pend.why ? [1, 0.35, 0.3] : [0.35, 0.75, 1]); }
      // barcos
      o.sh.forEach(function (s) { if (!inView(s.x, s.y, ctx, 6)) return; drawShip(AM, s, 1); if (sel === s) h.outline({ x0: s.x - 4, y0: s.y - 4, w: 8, h: 8 }); });
      // grúas: base abajo; la pluma va arriba de todo (capa alta)
      o.gr.forEach(function (g) { var c = cc(g); if (!inView(c.x, c.y, ctx, GR_R + 2)) return; drawCrane(AM, g, c); if (sel === g) { h.outline({ x0: g.x, y0: g.y, w: 3, h: 3 }); quad(lo, c.x, c.y, GR_R * 2, GR_R * 2, 0, null, 0.35, 0.75, 1, 0.5, 5); var dk = dockOf(g); if (dk) quad(lo, dk.x, dk.y, 1.2, 1.2, 0, null, 0.4, 1, 0.5, 0.8, 5); } });
      drawMarine(AM, ctx);
    }
    // borde decorativo: el mismo cemento del muelle, pero en el agua baja y sin bitas ni franjas (no es para atracar)
    function drawBorders(AM, ctx, o) {
      var lo = h.low, M = o.bd;
      for (var k in M) { var p = P(k), x = p[0] + 0.5, y = p[1] + 0.5; if (!inView(x, y, ctx, 1)) continue; var b = M[k] >= 1;
        if (b) quad(lo, x, y, 1.3, 1.3, 0, null, 0.9, 0.96, 1, 0.14 + 0.05 * Math.sin(time * 1.5 + p[0] * 0.7 + p[1]), 7);
        if (b) quad(lo, x + 0.08, y + 0.1, 1.02, 1.02, 0, AM.sombra, 0, 0, 0, 0.3, 0);
        quad(lo, x, y, 1.02, 1.02, 0, AM.muelleP, b ? 1 : 0.35, b ? 1 : 0.75, 1, b ? 1 : 0.5, b ? 0 : 4);
        if (!b) continue;
        // canto del cemento hacia el agua: una línea clara arriba y una sombra abajo
        for (var d = 0; d < 4; d++) { var nx = p[0] + DIRV[d][0], ny = p[1] + DIRV[d][1]; if (!wet(nx, ny) || M[K(nx, ny)] !== undefined || muAt(nx, ny) >= 0) continue; var ex = x + DIRV[d][0] * 0.47, ey = y + DIRV[d][1] * 0.47;
          var fo = 0.28 + 0.1 * Math.sin(time * 2 + p[0] * 1.3 + p[1] * 0.9 + d); quad(lo, x + DIRV[d][0] * 0.62, y + DIRV[d][1] * 0.62, d % 2 ? 1.15 : 0.4, d % 2 ? 0.4 : 1.15, 0, null, 0.92, 0.97, 1, fo, 7);
          quad(lo, ex, ey, d % 2 ? 1.02 : 0.07, d % 2 ? 0.07 : 1.02, 0, null, d === 3 || d === 2 ? 0.86 : 0.35, d === 3 || d === 2 ? 0.85 : 0.35, d === 3 || d === 2 ? 0.8 : 0.36, 0.9, 3); } }
    }
    // gasolinera de muelle, vista desde arriba: losa de acero con borde amarillo, el surtidor rojo, la manguera enrollada y la barra de cuánta gasolina tiene
    function drawGm(AM, q) {
      var lo = h.low, hi = h.high, x = q.x + 0.5, y = q.y + 0.5, b = q.p >= 1, al = b ? 1 : 0.35 + 0.5 * q.p, k = b ? 3 : 4, tc = b ? 1 : 0.4, D = DIRV[q.d < 0 ? 1 : q.d];
      quad(lo, x + 0.06, y + 0.08, 0.92, 0.92, 0, AM.sombra, 0, 0, 0, 0.3 * al, 0);
      quad(lo, x, y, 0.9, 0.9, 0, null, 0.95 * tc, 0.78 * tc, 0.16, al, k); quad(lo, x, y, 0.8, 0.8, 0, null, 0.3, 0.32, 0.35, al, k);
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (c) { quad(lo, x + c[0] * 0.33, y + c[1] * 0.33, 0.07, 0.07, 0, null, 0.55, 0.57, 0.6, al, 3); });
      // surtidor (atrás, lejos del agua) y su manguera hacia el agua
      var px = x - D[0] * 0.18, py = y - D[1] * 0.18; quad(lo, px, py, 0.4, 0.4, 0, null, 0.72 * tc, 0.14, 0.12, al, k); quad(lo, px, py, 0.26, 0.26, 0, null, 0.86 * tc, 0.2, 0.16, al, k); quad(lo, px + 0.06, py - 0.06, 0.1, 0.1, 0, null, 0.95, 0.95, 0.9, al, 3);
      var hx = x + D[0] * 0.22, hy = y + D[1] * 0.22; quad(lo, hx, hy, 0.3, 0.3, 0, null, 0.08, 0.08, 0.09, al, 3); quad(lo, hx, hy, 0.16, 0.16, 0, null, 0.3, 0.32, 0.35, al, 3);
      if (!b) { quad(hi, x, y - 0.7, 0.9, 0.1, 0, null, 0.15, 0.15, 0.17, 0.8, 3); quad(hi, x - 0.45 + 0.45 * q.p, y - 0.7, 0.9 * q.p, 0.1, 0, null, 0.4, 1, 0.5, 0.95, 3); return; }
      var f = Math.min(1, (q.L || 0) / GM_CAP); quad(lo, x, y + 0.52, 0.8, 0.09, 0, null, 0.1, 0.1, 0.12, 0.9, 3); if (f > 0) quad(lo, x - 0.4 + 0.4 * f, y + 0.52, 0.8 * f, 0.09, 0, null, 0.98, 0.78, 0.2, 1, 3);
      // cargando un barco: la manguera estirada hasta el casco
      S().sh.forEach(function (sh) { if (sh.fill !== q || sh.ph !== 'atracado') return; seg(hi, hx, hy, sh.x + (hx - sh.x) * 0.55, sh.y + (hy - sh.y) * 0.55, 0.08, null, 0.08, 0.08, 0.09, 0.95, 2); quad(hi, sh.x, sh.y, 0.5, 0.5, 0, AM.brillo, 1, 0.85, 0.3, 0.25 + 0.15 * Math.sin(time * 6), 1); });
      M().sb.forEach(function (u) { if (u.fillG !== q) return; seg(hi, hx, hy, u.x, u.y, 0.08, null, 0.08, 0.08, 0.09, 0.95, 2); });
      if (sel === q) h.outline({ x0: q.x, y0: q.y, w: 1, h: 1 });
    }
    function drawYard(AM, a, r, k) {
      var lo = h.low, gh = k === 4, al = gh ? 0.5 : 1, tc = gh ? [0.35, 0.75, 1] : [1, 1, 1], cx = r.x0 + r.w / 2, cy = r.y0 + r.h / 2, built = !gh && a.p >= 1;
      // piso del dique (cemento escobillado) y muros gruesos; la compuerta de acero da al agua
      for (var j = 0; j < r.h; j++) for (var i = 0; i < r.w; i++) quad(lo, r.x0 + i + 0.5, r.y0 + j + 0.5, 1.02, 1.02, 0, AM.pisoC, tc[0] * 0.82, tc[1] * 0.82, tc[2] * 0.84, al, k);
      var T = 0.42, D = DIRV[a.r];
      // agua del dique: sube de a poco
      if (built && a.fl > 0.01) { var wa = 0.25 + 0.6 * a.fl; quad(lo, cx, cy, r.w - T * 2, r.h - T * 2, 0, null, 0.16, 0.36, 0.5, wa, 3); for (var wv = 0; wv < 6; wv++) { var ph = (time * 0.3 + wv / 6) % 1; quad(lo, r.x0 + T + (wv * 0.37 % 1) * (r.w - T * 2), r.y0 + T + ph * (r.h - T * 2), 0.8, 0.06, 0, null, 0.7, 0.85, 0.95, 0.25 * a.fl * (1 - Math.abs(ph - 0.5) * 2), 3); } }
      // barco armándose adentro
      if (built && a.kind === 'sub' && (a.ph === 'barco' || a.ph === 'inundar' || a.ph === 'abrir')) drawSub(AM, { x: cx, y: cy, a: Math.atan2(D[1], D[0]), c: 0, lv: 1, d: 0, ph: 'obra0', wk: 0 }, a.ph === 'barco' ? 0.35 + 0.65 * a.sp : 1);
      else if (built && (a.ph === 'barco' || a.ph === 'inundar' || a.ph === 'abrir')) drawShip(AM, { x: cx, y: cy, a: Math.atan2(D[1], D[0]), sl: [null, null, null, null], wk: 0, fu: 1, ph: 'obra' }, a.ph === 'barco' ? 0.35 + 0.65 * a.sp : 1, a.ph === 'barco' ? a.sp : 1);
      // muros
      var walls = [[cx, r.y0 + T / 2, r.w, T, 3], [cx, r.y0 + r.h - T / 2, r.w, T, 1], [r.x0 + T / 2, cy, T, r.h, 2], [r.x0 + r.w - T / 2, cy, T, r.h, 0]];
      walls.forEach(function (wl) { if (wl[4] === a.r) return; quad(lo, wl[0] + 0.06, wl[1] + 0.08, wl[2], wl[3], 0, AM.sombra, 0, 0, 0, 0.25 * al, 0); quad(lo, wl[0], wl[1], wl[2], wl[3], 0, AM.diqueMuro || AM.pisoC, tc[0], tc[1], tc[2], al, k); });
      // compuerta: dos hojas de acero que se abren hacia los costados
      var gw = walls.filter(function (wl) { return wl[4] === a.r; })[0], op = a.gt || 0, along = a.r % 2 ? 'x' : 'y', len = a.r % 2 ? r.w : r.h, half = len / 2 * (1 - op * 0.92);
      [-1, 1].forEach(function (sd) { var off = sd * (len / 2 - half / 2), gx2 = gw[0] + (along === 'x' ? off : 0), gy2 = gw[1] + (along === 'y' ? off : 0); quad(lo, gx2, gy2, along === 'x' ? half : T + 0.08, along === 'x' ? T + 0.08 : half, 0, AM.diqueComp || null, tc[0] * 0.55, tc[1] * 0.58, tc[2] * 0.62, al, AM.diqueComp ? k : 3);
        if (!gh) quad(lo, gx2, gy2, along === 'x' ? half * 0.95 : 0.08, along === 'x' ? 0.08 : half * 0.95, 0, null, 0.95, 0.75, 0.15, al, 3); });
      // flecha: hacia dónde sale el barco
      if (gh || a.ph === 'listo') quad(lo, cx + D[0] * (a.r % 2 ? 0 : r.w / 2 - 1.2), cy + D[1] * (a.r % 2 ? r.h / 2 - 1.2 : 0), 0.9, 0.9, a.r * Math.PI / 2, AM.flechaP, 1, 0.8, 0.2, 0.9 * al, 0);
      if (!built && !gh && a.p < 1) h.outline({ x0: r.x0, y0: r.y0, w: r.w, h: r.h }, [0.4, 1, 0.5]);
      if (sel === a) h.outline({ x0: r.x0 - 0.05, y0: r.y0 - 0.05, w: r.w + 0.1, h: r.h + 0.1 });
    }
    // barco de 3 x 8: proa, dos tramos de carga y popa con el puente; containers encima; estela al andar
    function drawShip(AM, s, al, prog) {
      var lo = h.low, ca = Math.cos(s.a), sa = Math.sin(s.a), pr = prog === undefined ? 1 : prog;
      function W(u, v) { return [s.x + ca * u - sa * v, s.y + sa * u + ca * v]; }
      if (s.ph === 'navegar') { for (var i = 0; i < 5; i++) { var t = (time * 1.2 + i / 5) % 1, pw = W(-4.2 - t * 3.5, 0); quad(lo, pw[0], pw[1], 1.2 + t * 2.2, 0.6 + t * 1.6, s.a, null, 0.85, 0.93, 1, 0.3 * (1 - t), 7); } }
      var sh = W(0.15, 0.25); quad(lo, sh[0], sh[1], 8.1, 3.1, s.a, AM.sombra, 0, 0, 0, 0.35 * al, 0);
      var parts = [[-3, 2, 'barcoPopa'], [-1, 2, 'barcoCarga'], [1, 2, 'barcoCarga'], [3, 2, 'barcoProa']];
      parts.forEach(function (pt, i) { if (pr < 1 && i / 4 > pr) return; var c = W(pt[0], 0); quad(lo, c[0], c[1], pt[1] + 0.02, 3, s.a, AM[pt[2]] || null, 1, 1, 1, al, AM[pt[2]] ? 0 : 3); });
      var L = LG(); if (L && s.sl) s.sl.forEach(function (ct, i) { if (!ct) return; var p = slotPos(s, i); L.drawCont(lo, AM, ct, p[0] === undefined ? p.x : p.x, p.y, 2.0, s.a); });
      if (h.sun() < 0.35) { var lt = W(-3.2, 0); quad(h.high, lt[0], lt[1], 1.2, 1.2, 0, AM.brillo, 1, 0.9, 0.7, 0.3, 1); }
    }
    function drawCrane(AM, g, c) {
      var lo = h.low, hi = h.high, built = g.p >= 1, al = built ? 1 : 0.35 + 0.65 * g.p, k = built ? 0 : 0;
      quad(lo, c.x + 0.15, c.y + 0.2, 3.1, 3.1, 0, AM.sombra, 0, 0, 0, 0.35, 0);
      quad(lo, c.x, c.y, 3.02, 3.02, 0, AM.plumaBase, 1, 1, 1, al, k);
      if (!built) { quad(lo, c.x, c.y - 1.7, 2.4 * g.p, 0.12, 0, null, 0.4, 1, 0.5, 0.9, 3); return; }
      // la pluma (brazo largo amarillo) y la contrapluma con los bloques de cemento; sombra larga sobre el suelo
      var ca = Math.cos(g.ang), sa = Math.sin(g.ang), Lj = GR_R + 0.6, Lc = 3.6;
      quad(lo, c.x + ca * (Lj / 2 - Lc / 2) + 0.9, c.y + sa * (Lj / 2 - Lc / 2) + 1.2, Lj + Lc, 0.5, g.ang, AM.sombra, 0, 0, 0, 0.22, 0);
      for (var i = 0; i < Math.ceil(Lj); i++) { var u = i + 0.5; quad(hi, c.x + ca * u, c.y + sa * u, 1.02, 0.56, g.ang, i === Math.ceil(Lj) - 1 ? AM.plumaPunta : AM.plumaBrazo, 1, 1, 1, 1, 0); }
      for (i = 0; i < 3; i++) { var u2 = -(i + 0.5); quad(hi, c.x + ca * u2, c.y + sa * u2, 1.02, 0.7, g.ang, i === 2 ? AM.plumaContra : AM.plumaBrazo, 1, 1, 1, 1, 0); }
      quad(hi, c.x, c.y, 1.1, 1.1, g.ang, AM.plumaCab, 1, 1, 1, 1, 0);
      // carro y gancho (con el container si lo lleva)
      var tx = c.x + ca * g.tr, ty = c.y + sa * g.tr; quad(hi, tx, ty, 0.55, 0.62, g.ang, null, 0.15, 0.15, 0.17, 1, 3);
      var j = g.job; if (j && j.ct && j.ph === 'llevar') { var L = LG(); if (L) { var ctAng = j.tk ? 0 : (shById(j.ts) || { a: 0 }).a; L.drawCont(hi, AM, Object.assign({}, j.ct, { go: false }), tx, ty, j.tk ? 1.05 : 2.0, ctAng); } }
      var hl = g.hk || 0; seg(hi, tx, ty, tx + 0.001, ty + 0.001 + hl * 0.01, 0.05, null, 0.1, 0.1, 0.1, 0.8, 2);
      quad(hi, tx, ty, 0.22, 0.22, 0, null, 0.95, 0.75, 0.15, 1, 3);
      if (h.sun() < 0.35) { var tp = [c.x + ca * Lj, c.y + sa * Lj]; quad(hi, tp[0], tp[1], 0.5, 0.5, 0, AM.brillo, 1, 0.2, 0.15, 0.4 + 0.4 * (Math.sin(time * 4) > 0 ? 1 : 0), 1); }
    }
    function drawTop() {}


    // ======== base marina: submarinos, núcleo portátil, pilares y piso de titanio ========
    var C_SUB = { metal: 40, hierro: 30, vidrio: 10, caucho: 6, circuito: 4, procesador: 1, cobre: 10 }, SUB_UP = { 2: { hierro: 20, circuito: 2 }, 3: { metal: 20, titanio: 10, procesador: 1 } };
    var SUB_MAX = 4, SUB_SP = [0, 2.0, 2.8, 3.6], SUB_BLD = [0, 1, 1.4, 1.8], SUB_R = [0, 40, 60, 90], SUB_COL = [[1, 0.78, 0.16], [0.16, 0.24, 0.47], [0.7, 0.73, 0.77]], SUB_COLN = ['AMARILLO', 'AZUL MARINO', 'METAL'];
    var SUB_TRIM = [null, [0.86, 0.52, 0.32], [0.52, 0.54, 0.58], [0.8, 0.84, 0.88]], SUB_TRIMN = [null, 'cobre', 'hierro', 'planchas de metal'];
    var C_PC = { metal: 75, hierro: 50, mortero: 100, circuito: 10, procesador: 2, piezas: 80 }, PC_DIFF = { metal: 125, hierro: 100, mortero: 200, circuito: 10, procesador: 2 }, // V0.7.22: más barato; a los armados con el precio viejo se les devuelve la diferencia una vez
        PC_MAX = 2, PC_CAP = 2000, PC_R = 12, PC_RW = 14, PC_BUILD = 30;
    var C_PIL = { titanio: 24 }, C_DECK = { titanio: 4 }, PIL_T = 14, DECK_T = 2.5, DECK_REACH = 2;
    var mtool = null, lastPick = 'hierro';
    function M() { var o = S(); o.sb = o.sb || []; o.pc = o.pc || []; o.pi = o.pi || {}; o.dk = o.dk || {}; return o; }
    function raw(x, y) { return h.wetRaw(x, y); }
    // el pilar mide 2 x 2: se guarda por su esquina de arriba a la izquierda
    function piKeyAt(x, y) { var o = M().pi; for (var j = 0; j <= 1; j++) for (var i = 0; i <= 1; i++) { var k = K(x - i, y - j); if (o[k] !== undefined) return k; } return null; }
    function piAt(x, y) { var k = piKeyAt(x, y); return k === null ? -1 : M().pi[k]; }
    function dkAt(x, y) { var v = M().dk[K(x, y)]; return v === undefined ? -1 : v; }
    function deckBuilt(x, y) { return dkAt(x, y) >= 1; }
    function pcTiles(pc) { return { x0: Math.floor(pc.x) - 1, y0: Math.floor(pc.y) - 1, w: 3, h: 3 }; }
    function pcAt(x, y) { var L = M().pc; for (var i = 0; i < L.length; i++) { var c = L[i]; if (c.st === 'colgado') continue; var r = pcTiles(c); if (x >= r.x0 && y >= r.y0 && x < r.x0 + 3 && y < r.y0 + 3) return c; } return null; }
    function carried() { var L = M().pc; for (var i = 0; i < L.length; i++) if (L[i].st === 'colgado') return L[i]; return null; }
    // nivel 2 del núcleo portátil (V0.7.26): guarda más y su zona crece; el dron solo cambia con el núcleo central
    var C_PC2 = { metal: 60, hierro: 40, mortero: 80, circuito: 6, silicio: 15 }, PC_CAP2 = 3500, PC_R2 = 16, PC_RW2 = 18;
    function pcCap(c) { return (c && c.lv === 2) ? PC_CAP2 : PC_CAP; }
    function pcR(c) { var l2 = c && c.lv === 2; return c.st === 'agua' ? (l2 ? PC_RW2 : PC_RW) : (l2 ? PC_R2 : PC_R); }
    function pcTot(pc) { var n = 0; for (var k in pc.it) n += pc.it[k] || 0; return n; }
    function supported(x, y) { for (var j = -DECK_REACH; j <= DECK_REACH; j++) for (var i = -DECK_REACH; i <= DECK_REACH; i++) if (piAt(x + i, y + j) >= 1) return true; return false; }
    function nearPillar(x, y) { for (var j = -DECK_REACH; j <= DECK_REACH; j++) for (var i = -DECK_REACH; i <= DECK_REACH; i++) if (piAt(x + i, y + j) >= 0) return true; return false; }
    // las zonas que abren los núcleos portátiles (en el agua la zona cubre el mar)
    function zoneSrc() { return M().pc.filter(function (c) { return c.p >= 1 && (c.st === 'suelo' || c.st === 'agua'); }).map(function (c) { return { x: c.x, y: c.y, r: pcR(c), w: c.st === 'agua' }; }); }
    // con el dron lejos de tu base y dentro de la zona de un núcleo portátil, se construye con lo que lleva adentro
    function activePC(px, py) { if (h.inMain(px, py)) return null; var L = M().pc; for (var i = 0; i < L.length; i++) { var c = L[i]; if (c.p < 1 || (c.st !== 'suelo' && c.st !== 'agua')) continue; if (Math.hypot(px - c.x, py - c.y) <= pcR(c) + 1) return c; } return null; }

    // ---- poner: pilares, piso y núcleo portátil ----
    function pilWhy(x0, y0) { for (var j = 0; j <= 1; j++) for (var i = 0; i <= 1; i++) { var x = x0 + i, y = y0 + j; if (!raw(x, y)) return 'El pilar (2 x 2) va todo en el agua.'; if (!h.inZone(x, y)) return 'Fuera de tu zona: suelta un núcleo portátil en el agua para tener zona en el mar.'; if (piAt(x, y) >= 0) return 'Ya hay un pilar.'; if (dkAt(x, y) >= 0) return 'Ahí ya va piso: pon el pilar antes.'; if (at(x, y) || pcAt(x, y)) return 'Ya hay algo.'; var w = h.waterWhy(x, y); if (w) return w; } return ''; }
    function deckWhy(x, y) { if (!raw(x, y)) return 'El piso de titanio va sobre el agua.'; if (!h.inZone(x, y)) return 'Fuera de tu zona.'; if (dkAt(x, y) >= 0) return 'Ya hay piso.'; if ((at(x, y) && !(piAt(x, y) >= 0)) || pcAt(x, y)) return 'Ya hay algo.'; if (!nearPillar(x, y)) return 'Tiene que ir unido a un pilar: a ' + DECK_REACH + ' casillas de uno o menos.'; return h.waterWhy(x, y) || ''; }
    function mPaintTile(x, y) {
      var o = M(), k = K(x, y), isP = mtool === 'pilarT', Mp = isP ? o.pi : o.dk, C = isP ? C_PIL : C_DECK;
      if (isP) { var pk = piKeyAt(x, y); if (erase) { if (pk) { delete o.pi[pk]; h.refund(C); } return; } k = K(x, y); }
      if (erase) { if (Mp[k] === undefined) return; delete Mp[k]; h.refund(C); return; }
      var w = isP ? pilWhy(x, y) : deckWhy(x, y); if (w) { if (w !== 'Ya hay piso.' && w !== 'Ya hay un pilar.') h.toast(w); return; } if (!h.payable(C)) { h.toast('Cada casilla cuesta ' + h.costTxt(C) + '.'); return; }
      h.pay(C); Mp[k] = 0;
    }
    function pcWhy(x0, y0) { if (M().pc.length >= PC_MAX) return 'Ya tienes ' + PC_MAX + ' núcleos portátiles.'; for (var j = 0; j < 3; j++) for (var i = 0; i < 3; i++) { var tx = x0 + i, ty = y0 + j; if (raw(tx, ty)) return 'Se arma en tierra, en tu base. Después el dron lo puede llevar al agua.'; var w = h.landWhy(tx, ty); if (w) return w; if (at(tx, ty) || pcAt(tx, ty)) return 'Ahí ya hay algo.'; if (h.lgBusy && h.lgBusy(tx, ty)) return 'Ahí hay un patio, una pista o un almacén.'; } return ''; }
    // dónde se puede soltar: todo en tierra libre o todo en el agua (sin pilares ni piso)
    function dropWhy(cx, cy) { var nw = 0, nl = 0; for (var j = -1; j <= 1; j++) for (var i = -1; i <= 1; i++) { var tx = cx + i, ty = cy + j; if (h.otherZone(tx + 0.5, ty + 0.5)) return 'Ahí es la zona de otro jugador.'; if (raw(tx, ty) && !deckBuilt(tx, ty)) { nw++; if (piAt(tx, ty) >= 0 || at(tx, ty)) return 'Ahí hay algo en el agua.'; } else { nl++; var w = h.landWhy(tx, ty, true); if (w) return w; if (at(tx, ty) || pcAt(tx, ty)) return 'Ahí ya hay algo.'; } } if (nw && nl) return 'Suéltalo todo en tierra o todo en el agua (no en la orilla).'; return ''; }
    function mTap(t, x, y) {
      mtool = t;
      if (t === 'pilarT' || t === 'pisoT') { mPaintTile(x, y); h.save(); return true; }
      if (t === 'nucleoP') { var w = pcWhy(x - 1, y - 1); if (w) { h.toast(w); return true; } if (!h.payable(C_PC)) { h.toast('El núcleo portátil cuesta ' + h.costTxt(C_PC) + '.'); return true; }
        h.pay(C_PC); var c = { id: nid('c'), x: x + 0.5, y: y + 0.5, p: 0, st: 'obra', it: {}, fl: 0, v: 2 }; M().pc.push(c); for (var j = -1; j <= 1; j++) for (var i = -1; i <= 1; i++) if (h.clearTile) h.clearTile(x + i, y + j); sel = c; h.save();
        h.toast('Núcleo portátil en obra: acerca el dron para que lo arme.'); return true; }
      return false;
    }
    function lift(c) { var p = h.pos(); if (carried()) { h.toast('El dron ya lleva un núcleo portátil.'); return; } if (Math.hypot(p.x - c.x, p.y - c.y) > 7) { h.toast('Acerca el dron al núcleo portátil para engancharlo.'); return; } c.st = 'colgado'; c.fl = 0; sel = c; h.rezone(); h.save(); h.toast('Llevas el núcleo portátil colgando: el dron va más lento. Toca SOLTAR AQUÍ donde lo quieras.'); }
    function drop(c) { var hp = h.hookPos(), cx = Math.floor(hp.x), cy = Math.floor(hp.y), w = dropWhy(cx, cy); if (w) { h.toast(w); return; }
      var wet9 = raw(cx, cy) && !deckBuilt(cx, cy); c.x = cx + 0.5; c.y = cy + 0.5; c.st = wet9 ? 'agua' : 'suelo'; c.fl = 0; c.dropT = time; if (!wet9) for (var j = -1; j <= 1; j++) for (var i = -1; i <= 1; i++) if (h.clearTile) h.clearTile(cx + i, cy + j);
      h.rezone(); h.save(); h.toast(wet9 ? 'Núcleo portátil en el agua: abre sus flotadores y te da zona sobre el mar.' : 'Núcleo portátil en tierra: ya tienes zona a su alrededor.'); }
    function putIn(c, k, n) { var have = Math.floor(h.inv()[k] || 0), room = pcCap(c) - pcTot(c), m = Math.min(n, have, room); if (m <= 0) { h.toast(room <= 0 ? 'El núcleo portátil está lleno (' + pcCap(c) + ').' : 'No tienes ' + (h.names()[k] || k).toLowerCase() + ' en el núcleo.'); return; } h.inv()[k] -= m; c.it[k] = (c.it[k] || 0) + m; h.save(); h.toast('Metiste ' + m + ' de ' + (h.names()[k] || k).toLowerCase() + '.'); }
    function takeAll(c) { var n = 0; for (var k in c.it) { var v = Math.floor(c.it[k] || 0); if (v > 0) { h.inv()[k] = (h.inv()[k] || 0) + v; n += v; } } c.it = {}; h.save(); h.toast(n ? 'Sacaste ' + n + ' cosas al núcleo.' : 'Estaba vacío.'); }

    // ---- submarinos ----
    function launchSub(x, y, a) { var s = { id: nid('u'), x: x, y: y, a: a, c: 0, lv: 1, d: 0, ph: 'quieto', job: null, path: null, wk: 0, bad: {} }; M().sb.push(s); sel = s; h.toast('¡Submarino al agua! Va solo a armar los pilares y el piso de titanio que pongas.'); h.save(); return s; }
    function subOK(x, y) { return raw(x, y) && !(piAt(x, y) >= 1); }
    function subPath(x0, y0, x1, y1) {
      var sx = Math.floor(x0), sy = Math.floor(y0), gx = Math.floor(x1), gy = Math.floor(y1), PAD = 30;
      var mnx = Math.min(sx, gx) - PAD, mny = Math.min(sy, gy) - PAD, W = Math.max(sx, gx) + PAD - mnx, H = Math.max(sy, gy) + PAD - mny; if (W * H > 200000) return null;
      var prev = new Int32Array(W * H).fill(-2), q = new Int32Array(W * H), qh = 0, qt = 0, si = (sy - mny) * W + (sx - mnx), gi = (gy - mny) * W + (gx - mnx);
      prev[si] = -1; q[qt++] = si;
      while (qh < qt) { var c = q[qh++]; if (c === gi) break; var cx = c % W, cy = (c / W) | 0;
        for (var d = 0; d < 4; d++) { var nx = cx + DIRV[d][0], ny = cy + DIRV[d][1]; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue; var ni = ny * W + nx; if (prev[ni] !== -2) continue; if (ni !== gi && !subOK(nx + mnx, ny + mny)) continue; prev[ni] = c; q[qt++] = ni; } }
      if (prev[gi] === -2) return null;
      var out = [], k = gi; while (k >= 0) { out.push([k % W + mnx + 0.5, ((k / W) | 0) + mny + 0.5]); k = prev[k]; } out.reverse();
      var sm = [out[0]]; for (var i = 1; i < out.length - 1; i++) { var a = sm[sm.length - 1], b = out[i + 1]; if (!lineSub(a[0], a[1], b[0], b[1])) sm.push(out[i]); } sm.push(out[out.length - 1]); return sm;
    }
    function lineSub(x0, y0, x1, y1) { var L = Math.hypot(x1 - x0, y1 - y0), n = Math.ceil(L * 2); for (var i = 1; i < n; i++) { if (!subOK(Math.floor(x0 + (x1 - x0) * i / n), Math.floor(y0 + (y1 - y0) * i / n))) return false; } return true; }
    function crowded(x, y) { for (var j = -2; j <= 2; j++) for (var i = -2; i <= 2; i++) if (dkAt(x + i, y + j) >= 0 || piAt(x + i, y + j) >= 0 || !raw(x + i, y + j)) return true; return false; }
    function openSpot(x, y) { for (var r = 3; r <= 10; r++) for (var k = 0; k < r * 8; k++) { var a = k / (r * 8) * Math.PI * 2, tx = Math.round(x + Math.cos(a) * r), ty = Math.round(y + Math.sin(a) * r); if (!crowded(tx, ty)) return [tx, ty]; } return null; }
    function pickJob(s) {
      var o = M(), best = null, bd = 1e9, R = SUB_R[s.lv || 1], taken = {}; o.sb.forEach(function (u) { if (u !== s && u.job) taken[u.job.k] = 1; });
      function tryK(k, kind) { if (taken[k] || (s.bad[k] && time - s.bad[k] < 20)) return; var p = P(k), d = Math.hypot(p[0] + 0.5 - s.x, p[1] + 0.5 - s.y); if (d > R) return; var dd = d + (kind === 'dk' ? 1000 : 0); if (dd < bd) { bd = dd; best = { k: k, t: kind, x: p[0], y: p[1], cx: p[0] + (kind === 'pi' ? 1 : 0.5), cy: p[1] + (kind === 'pi' ? 1 : 0.5) }; } }
      for (var k in o.pi) if (o.pi[k] < 1) tryK(k, 'pi');
      for (var k2 in o.dk) if (o.dk[k2] < 1) { var p2 = P(k2); if (supported(p2[0], p2[1])) tryK(k2, 'dk'); }
      return best;
    }
    // V0.7.28: el submarino gasta gasolina al moverse; con poca, va a una gasolinera de muelle, sube a la superficie, carga y vuelve a bajar
    function subSpot(q) { var D = DIRV[q.d < 0 ? 1 : q.d], x = q.x + D[0], y = q.y + D[1]; return subOK(x, y) ? [x + 0.5 + D[0] * 0.35, y + 0.5 + D[1] * 0.35] : null; }
    function subGas(s) { var best = null, bd = 1e9; S().gm.forEach(function (q) { if (q.p < 1 || (q.L || 0) < 1 || s.bad['g' + q.id] && time - s.bad['g' + q.id] < 20) return; var sp = subSpot(q); if (!sp) return; var d = Math.hypot(sp[0] - s.x, sp[1] - s.y); if (d < bd) { bd = d; best = { q: q, sp: sp }; } }); return best; }
    function subMove(s, dt, lv, stop) { var p = s.path && s.path[0]; if (!p) return true; var dx = p[0] - s.x, dy = p[1] - s.y, d = Math.hypot(dx, dy); if (d < (s.path.length === 1 ? stop : 0.4)) { s.path.shift(); return !s.path.length; }
      steer(s, Math.atan2(dy, dx), 2.2, dt); var al = Math.max(0.2, Math.cos(angTo(s.a, Math.atan2(dy, dx)))), mv = SUB_SP[lv] * dt * al * (s.fu > 0 ? 1 : 0.3); s.x += Math.cos(s.a) * mv; s.y += Math.sin(s.a) * mv; s.fu = Math.max(0, s.fu - mv * SUB_BURN); s.wk += dt; return false; }
    function updSub(s, dt) {
      var o = M(), lv = s.lv || 1, Mp; if (s.fu === undefined) s.fu = SUB_TANK;
      if (s.ph === 'gasIr' || s.ph === 'emerger' || s.ph === 'cargar' || s.ph === 'hundir') {
        var gq = s.gq && S().gm.indexOf(s.gq) >= 0 ? s.gq : null; if (!gq && s.ph !== 'hundir') { s.ph = 'hundir'; s.fillG = null; }
        if (s.ph === 'gasIr') { s.d = Math.min(1, s.d + dt * 0.7); if (subMove(s, dt, lv, 0.5)) { s.ph = 'emerger'; } return; }
        if (s.ph === 'emerger') { var sp0 = subSpot(gq); if (sp0) { s.x += (sp0[0] - s.x) * Math.min(1, dt * 2); s.y += (sp0[1] - s.y) * Math.min(1, dt * 2); } steer(s, Math.atan2(gq.y + 0.5 - s.y, gq.x + 0.5 - s.x) + Math.PI / 2, 1.2, dt); s.d = Math.max(0, s.d - dt * 0.45); if (s.d <= 0) { s.ph = 'cargar'; s.dryT = 0; } return; }
        if (s.ph === 'cargar') { s.d = 0; var t = Math.min(SUB_TANK - s.fu, GM_RATE * dt, gq.L || 0); gq.L -= t; s.fu += t; s.fillG = t > 0 ? gq : null; if (t <= 0) s.dryT = (s.dryT || 0) + dt; else s.dryT = 0;
          if (s.fu >= SUB_TANK - 0.05 || s.dryT > 6) { s.ph = 'hundir'; s.fillG = null; s.gq = null; if (s.fu < 3) s.bad['g' + gq.id] = time; h.save(); } return; }
        if (s.ph === 'hundir') { s.d = Math.min(1, s.d + dt * 0.6); if (s.d >= 1) { s.ph = 'quieto'; s.lookT = 0; } return; }
      }
      if (!s.job && s.fu < 6 && time - (s.gasT || -9) > 4) { s.gasT = time; var g0 = subGas(s); s.nogas = !g0; if (g0) { var pg = subPath(s.x, s.y, g0.sp[0], g0.sp[1]); if (pg) { s.gq = g0.q; s.path = pg; s.ph = 'gasIr'; return; } s.bad['g' + g0.q.id] = time; } }
      if (s.job) { Mp = s.job.t === 'pi' ? o.pi : o.dk; if (Mp[s.job.k] === undefined || Mp[s.job.k] >= 1) { s.job = null; s.ph = 'quieto'; } }
      if (!s.job) { s.lookT = (s.lookT || 0) - dt; if (s.lookT <= 0) { s.lookT = 0.8; var j = pickJob(s); if (j) { var tx = j.cx, ty = j.cy, pth = subPath(s.x, s.y, tx, ty); if (pth) { s.job = j; s.path = pth; s.ph = 'ir'; } else s.bad[j.k] = time; } } }
      if (s.ph === 'quieto') { var tx0 = Math.floor(s.x), ty0 = Math.floor(s.y);
        // no sale a flote debajo del piso: primero se aleja a agua abierta
        if (time - (s.parkT || -9) > 2 && crowded(tx0, ty0)) { s.parkT = time; var sp = openSpot(tx0, ty0); if (sp) { var pp = subPath(s.x, s.y, sp[0] + 0.5, sp[1] + 0.5); if (pp) { s.path = pp; s.ph = 'salir'; return; } } }
        s.d = Math.max(0, s.d - dt * 0.6); return; }
      if (s.ph === 'salir') { s.d = Math.min(1, s.d + dt * 0.7); var q0 = s.path && s.path[0]; if (!q0) { s.ph = 'quieto'; return; } var ex = q0[0] - s.x, ey = q0[1] - s.y, ed = Math.hypot(ex, ey); if (ed < 0.4) { s.path.shift(); if (!s.path.length) s.ph = 'quieto'; return; }
        steer(s, Math.atan2(ey, ex), 2.2, dt); var al2 = Math.max(0.2, Math.cos(angTo(s.a, Math.atan2(ey, ex)))), mv2 = SUB_SP[lv] * dt * al2 * (s.fu > 0 ? 1 : 0.3); s.x += Math.cos(s.a) * mv2; s.y += Math.sin(s.a) * mv2; s.fu = Math.max(0, s.fu - mv2 * SUB_BURN); s.wk += dt; return; }
      s.d = Math.min(1, s.d + dt * 0.7);
      if (s.ph === 'ir') { var p = s.path && s.path[0]; if (!p) { s.ph = 'obra'; return; } var dx = p[0] - s.x, dy = p[1] - s.y, d = Math.hypot(dx, dy);
        var last = s.path.length === 1, stop = last ? (s.job && s.job.t === 'pi' ? 1.5 : 0.9) : 0.4; if (d < stop) { s.path.shift(); if (!s.path.length) s.ph = 'obra'; return; }
        steer(s, Math.atan2(dy, dx), 2.2, dt); var al = Math.max(0.2, Math.cos(angTo(s.a, Math.atan2(dy, dx)))), mv = SUB_SP[lv] * dt * al * (s.fu > 0 ? 1 : 0.3); s.x += Math.cos(s.a) * mv; s.y += Math.sin(s.a) * mv; s.fu = Math.max(0, s.fu - mv * SUB_BURN); s.wk += dt; return; }
      if (s.ph === 'obra') { var j2 = s.job; Mp = j2.t === 'pi' ? o.pi : o.dk; if (j2.t === 'dk' && !supported(j2.x, j2.y)) { s.job = null; s.ph = 'quieto'; return; }
        steer(s, Math.atan2(j2.cy - s.y, j2.cx - s.x), 1.5, dt);
        Mp[j2.k] = Math.min(1, (Mp[j2.k] || 0) + dt * SUB_BLD[lv] / (j2.t === 'pi' ? PIL_T : DECK_T)); s.wT = time;
        if (Mp[j2.k] >= 1) { Mp[j2.k] = 1; s.job = null; s.ph = 'quieto'; s.lookT = 0; h.save(); } }
    }
    function updMarine(dt) {
      var o = M(), pos = h.pos();
      o.sb.forEach(function (s) { updSub(s, dt); });
      o.pc.forEach(function (c) {
        if (c.st === 'obra') { if (Math.hypot(c.x - pos.x, c.y - pos.y) < h.BUILD_RANGE + 2) { c.p = Math.min(1, c.p + dt * (globalThis.__exBM || 1) / PC_BUILD); if (Math.random() < 0.2 && h.beam) h.beam(c.x + (Math.random() - 0.5) * 3, c.y + (Math.random() - 0.5) * 3); if (c.p >= 1) { c.st = 'suelo'; h.rezone(); h.toast('Núcleo portátil listo: llénalo de materiales y llévalo con el dron.'); h.save(); } } return; }
        if (c.st === 'colgado') { var hp = h.hookPos(); c.x += (hp.x - c.x) * Math.min(1, dt * 6); c.y += (hp.y + 0.3 - c.y) * Math.min(1, dt * 6); return; }
        if (c.st === 'agua') c.fl = Math.min(1, (c.fl || 0) + dt / 1.6);
      });
      // el dron deja lo que lleva en el núcleo portátil si está al lado (lejos de tu base)
    }

    // ---- dibujar ----
    function drawSub(AM, s, al, under) {
      var lo = h.low, d = under ? 1 : (s.d || 0), col = SUB_COL[s.c || 0], tr = SUB_TRIM[s.lv || 1], ca = Math.cos(s.a), sa = Math.sin(s.a), S2 = 3.3;
      var dk = 1 - 0.5 * d, bl = 1 - 0.2 * d, aa = (al === undefined ? 1 : al) * (1 - 0.35 * d);
      function Q(u, v, w, hh, ang, sp, r, g, b, a, k) { quad(lo, s.x + ca * u - sa * v, s.y + sa * u + ca * v, w, hh, ang, sp, r, g, b, a, k); }
      // estela o burbujas
      if (s.ph === 'emerger' || s.ph === 'hundir') { for (var bb = 0; bb < 10; bb++) { var tb2 = (time * 1.2 + bb / 10) % 1, ang2 = bb * 0.628 + time * 0.4, rr = 1.2 + tb2 * 1.4; quad(lo, s.x + Math.cos(ang2) * rr, s.y + Math.sin(ang2) * rr, 0.14 + 0.1 * tb2, 0.14 + 0.1 * tb2, 0, null, 0.88, 0.96, 1, 0.65 * (1 - tb2), 7); } quad(lo, s.x, s.y, 4.2, 4.2, 0, null, 0.9, 0.97, 1, 0.12 + 0.06 * Math.sin(time * 4), 7); }
      if (s.ph === 'ir' || s.ph === 'gasIr') { for (var i = 0; i < 5; i++) { var t = (time * 1.6 + i / 5) % 1; Q(-1.6 - t * 1.6, (Math.sin(i * 7 + time) * 0.25), 0.12 + t * 0.12, 0.12 + t * 0.12, 0, null, 0.85, 0.95, 1, (d > 0.5 ? 0.5 : 0.3) * (1 - t), 7); } }
      if (d < 0.5) Q(0.1, 0.18, 3.2, 1.3, s.a, AM.sombra, 0, 0, 0, 0.3 * (1 - d * 2), 0);
      for (var j = 0; j < 2; j++) for (var i2 = 0; i2 < 2; i2++) { var ou = (i2 - 0.5) * S2 / 2, ov = (j - 0.5) * S2 / 2;
        Q(ou, ov, S2 / 2 * 1.006, S2 / 2 * 1.006, s.a, AM['subH' + i2 + j], col[0] * dk, col[1] * dk, col[2] * bl * dk + 0.12 * d, aa, 0);
        if (tr) Q(ou, ov, S2 / 2 * 1.006, S2 / 2 * 1.006, s.a, AM['subT' + i2 + j], tr[0] * dk, tr[1] * dk, tr[2] * dk + 0.1 * d, aa, 0);
        Q(ou, ov, S2 / 2 * 1.006, S2 / 2 * 1.006, s.a, AM['subD' + i2 + j], dk, dk, dk + 0.1 * d, aa, 0); }
      // hélice girando en la tobera
      var spin = Math.abs(Math.sin((s.wk || 0) * 18)); Q(-1.5, 0, 0.12, 0.2 + 0.32 * spin, s.a, AM.subHelice, dk, dk, dk, aa, 0);
      // focos: conos de luz bajo el agua o de noche
      if (d > 0.4 || h.sun() < 0.35) { [[-0.36], [0.36]].forEach(function (v) { Q(1.9, v[0] * 0.6, 1.8, 0.7, s.a, AM.brillo, 1, 0.96, 0.75, 0.22 * Math.max(d, 0.6), 1); }); }
      // soldando: chispas y burbujas en el trabajo
      if (s.ph === 'obra' && s.job) { var jx = s.job.cx, jy = s.job.cy, fl = Math.sin(time * 31) > 0.2; if (fl) quad(h.high, jx + (Math.random() - 0.5) * 0.4, jy + (Math.random() - 0.5) * 0.4, 0.35, 0.35, 0, AM.brillo, 0.7, 0.9, 1, 0.7, 1); seg(lo, s.x + ca * 1.6, s.y + sa * 1.6, jx, jy, 0.05, null, 0.6, 0.9, 1, 0.6, 2);
        for (var b2 = 0; b2 < 3; b2++) { var tb = (time * 0.8 + b2 / 3) % 1; quad(lo, jx + Math.sin(b2 * 5 + time) * 0.3, jy - tb * 0.8, 0.1, 0.1, 0, null, 0.85, 0.95, 1, 0.6 * (1 - tb), 7); } }
    }
    // dibuja un sprite partido en 2 x 2 (nítido), girado sobre su centro
    function split2(AM, L, key, cx, cy, S2, ang, r, g, b, a, k) { var ca = Math.cos(ang), sa = Math.sin(ang); for (var j = 0; j < 2; j++) for (var i = 0; i < 2; i++) { var ou = (i - 0.5) * S2 / 2, ov = (j - 0.5) * S2 / 2; quad(L, cx + ca * ou - sa * ov, cy + sa * ou + ca * ov, S2 / 2 * 1.006, S2 / 2 * 1.006, ang, AM[key + i + j], r, g, b, a, k); } }
    function drawPC(AM, c, kGhost) {
      var lo = h.low, hi = h.high, car = c.st === 'colgado', L = car ? hi : lo, gh = kGhost === 4 || c.p < 1, al = gh ? 0.35 + 0.65 * c.p : 1, tc = gh ? [0.35, 0.75, 1] : [1, 1, 1];
      if (c.st === 'agua') { quad(lo, c.x, c.y, 4.4, 4.4, 0, null, 0.88, 0.95, 1, 0.16 + 0.06 * Math.sin(time * 1.5), 7);
        var f = c.fl || 0, e = f < 1 ? 1 - Math.pow(1 - f, 3) : 1; [[0, -1], [0, 1], [-1, 0], [1, 0]].forEach(function (q) { var off = 1.1 + 0.55 * e, x = c.x + q[0] * off, y = c.y + q[1] * off, ang = q[1] !== 0 ? 0 : Math.PI / 2, sc = 0.4 + 0.6 * e;
          quad(lo, x + 0.06, y + 0.1, q[1] !== 0 ? 2.5 * sc : 0.8 * sc, q[1] !== 0 ? 0.8 * sc : 2.5 * sc, 0, AM.sombra, 0, 0, 0, 0.25, 0); split2(AM, lo, 'pcFlot', x, y, 2.7 * sc, ang, 1, 1, 1, 1, 0); }); }
      if (car) { var dp = h.pos(); seg(hi, dp.x, dp.y, c.x, c.y - 0.2, 0.05, null, 0.12, 0.12, 0.14, 0.9, 2); quad(lo, c.x + 1.4, c.y + 1.7, 3.1, 3.1, 0, AM.sombra, 0, 0, 0, 0.28, 0); }
      else quad(lo, c.x + 0.15, c.y + 0.22, 3.1, 3.1, 0, AM.sombra, 0, 0, 0, 0.35, 0);
      for (var j = 0; j < 2; j++) for (var i = 0; i < 2; i++) quad(L, c.x + (i - 0.5) * 1.5, c.y + (j - 0.5) * 1.5, 1.51, 1.51, 0, AM['pcB' + i + j], tc[0], tc[1], tc[2], al, gh ? 4 : 0);
      if (c.lv === 2 && !gh) { // nivel 2: refuerzos de hierro en las esquinas y una banda de hierro en cada lado
        [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (d) { var px = c.x + d[0] * 1.22, py = c.y + d[1] * 1.22; quad(L, px, py, 0.62, 0.62, 0, null, 0.36, 0.35, 0.34, 1, 3); quad(L, px, py, 0.5, 0.5, 0, null, 0.62, 0.6, 0.58, 1, 3); quad(L, px - 0.12 * d[0], py - 0.12 * d[1], 0.1, 0.1, 0, null, 0.3, 0.29, 0.28, 1, 3); });
        [[0, -1], [0, 1]].forEach(function (d) { quad(L, c.x, c.y + d[1] * 1.45, 1.3, 0.14, 0, null, 0.55, 0.53, 0.51, 1, 3); }); [[-1, 0], [1, 0]].forEach(function (d) { quad(L, c.x + d[0] * 1.45, c.y, 0.14, 1.3, 0, null, 0.55, 0.53, 0.51, 1, 3); }); }
      if (!gh) { var fill = Math.min(1, pcTot(c) / pcCap(c)); quad(L, c.x, c.y + 1.1, 1.6, 0.12, 0, null, 0.12, 0.12, 0.14, 0.9, 3); if (fill > 0) quad(L, c.x - 0.8 + 0.8 * fill, c.y + 1.1, 1.6 * fill, 0.12, 0, null, 0.95, 0.75, 0.2, 1, 3);
        quad(hi, c.x, c.y, 1.6, 1.6, 0, AM.brillo, 0.55, 1, 0.65, 0.08 + 0.05 * Math.sin(time * 2.5), 1); }
      else { quad(hi, c.x, c.y - 1.8, 2.4, 0.14, 0, null, 0.15, 0.15, 0.17, 0.8, 3); quad(hi, c.x - 1.2 + 1.2 * c.p, c.y - 1.8, 2.4 * c.p, 0.14, 0, null, 0.4, 1, 0.5, 0.95, 3); }
      if (sel === c) h.outline({ x0: c.x - 1.55, y0: c.y - 1.55, w: 3.1, h: 3.1 });
    }
    // debajo de todo (antes de los pisos y las máquinas): submarinos sumergidos, pilares y el piso de titanio con su baranda
    function drawFloor(AM, ctx) {
      var o = M(), lo = h.low;
      o.sb.forEach(function (s) { if (s.d > 0.5 && inView(s.x, s.y, ctx, 4)) drawSub(AM, s, 1); });
      for (var k in o.pi) { var p = P(k), x = p[0] + 1, y = p[1] + 1; if (!inView(x, y, ctx, 2)) continue; var v = o.pi[k], b = v >= 1;
        if (b) quad(lo, x, y, 2.5, 2.5, 0, null, 0.9, 0.96, 1, 0.18 + 0.06 * Math.sin(time * 1.6 + p[0]), 7); }
      for (var k2 in o.dk) { var q = P(k2), x2 = q[0] + 0.5, y2 = q[1] + 0.5; if (!inView(x2, y2, ctx, 1)) continue; var v2 = o.dk[k2], b2 = v2 >= 1;
        if (!b2) { var sup = supported(q[0], q[1]); quad(lo, x2, y2, 1.0, 1.0, 0, AM.tiPiso, sup ? 0.35 : 1, sup ? 0.75 : 0.45, sup ? 1 : 0.4, 0.3 + 0.5 * v2, 4); continue; }
        quad(lo, x2 + 0.1, y2 + 0.14, 1.02, 1.02, 0, AM.sombra, 0, 0, 0, 0.25, 0); quad(lo, x2, y2, 1.02, 1.02, 0, AM.tiPiso, 1, 1, 1, 1, 0);
        for (var d = 0; d < 4; d++) { var nx = q[0] + DIRV[d][0], ny = q[1] + DIRV[d][1]; if (deckBuilt(nx, ny) || !raw(nx, ny)) continue; var ex = x2 + DIRV[d][0] * 0.44, ey = y2 + DIRV[d][1] * 0.44;
          quad(lo, ex, ey, d % 2 ? 1.0 : 0.08, d % 2 ? 0.08 : 1.0, 0, null, 0.82, 0.86, 0.9, 1, 3); quad(lo, ex + DIRV[d][0] * 0.03, ey + DIRV[d][1] * 0.03, d % 2 ? 1.0 : 0.03, d % 2 ? 0.03 : 1.0, 0, null, 0.3, 0.34, 0.4, 1, 3);
          [-0.38, 0, 0.38].forEach(function (t) { quad(lo, ex + (d % 2 ? t : 0), ey + (d % 2 ? 0 : t), 0.1, 0.1, 0, null, 0.45, 0.5, 0.56, 1, 3); }); } }
      // el pilar: columna cuadrada de acero (postes, vigas y cruces en X) que ocupa sus 2 x 2, y la cabeza redonda de titanio encima, al centro (se ve también sobre el piso)
      for (var k3 in o.pi) { var q3 = P(k3), x3 = q3[0] + 1, y3 = q3[1] + 1; if (!inView(x3, y3, ctx, 2)) continue; var v3 = o.pi[k3], b3 = v3 >= 1, r3 = b3 ? 1 : 0.35 + 0.5 * v3, a3 = b3 ? 1 : 0.35 + 0.5 * v3, kk3 = b3 ? 0 : 4;
        split2(AM, lo, 'tiCol', x3, y3, 2.0, 0, r3, b3 ? 1 : 0.75, 1, a3, kk3); quad(lo, x3, y3, 0.95, 0.95, 0, AM.tiPilar, r3, b3 ? 1 : 0.75, 1, a3, kk3); }
    }
    function drawMarine(AM, ctx) {
      var o = M();
      o.pc.forEach(function (c) { if (inView(c.x, c.y, ctx, 4)) drawPC(AM, c); });
      o.sb.forEach(function (s) { if (s.d <= 0.5 && inView(s.x, s.y, ctx, 4)) drawSub(AM, s, 1); if (sel === s) h.outline({ x0: s.x - 2, y0: s.y - 2, w: 4, h: 4 }); });
      if (mtool === 'pilarT' || mtool === 'pisoT') zoneSrc().forEach(function (z) { if (z.w) quad(h.low, z.x, z.y, z.r * 2, z.r * 2, 0, null, 0.35, 0.75, 1, 0.35, 5); });
    }
    // ---- tarjetas ----
    function mCard(t) {
      var o = M();
      if (t === 'pilarT') return { t: 'PILAR DE TITANIO' + (erase ? ' · BORRANDO' : ''), l: ['Cada pilar mide 2 x 2 y cuesta ' + h.costTxt(C_PIL) + '. Va en el agua, dentro de la zona de un núcleo portátil que soltaste en el mar.', 'Solo los submarinos los arman (bajan y sueldan). Después pon el piso de titanio unido a los pilares.'], b: [[erase ? 'PONER PILAR' : 'BORRAR PILAR', function () { erase = !erase; }], ['LISTO', function () { h.setTool(null); }]] };
      if (t === 'pisoT') return { t: 'PISO DE TITANIO' + (erase ? ' · BORRANDO' : ''), l: ['Cada casilla: ' + h.costTxt(C_DECK) + '. Va sobre el agua, a ' + DECK_REACH + ' casillas del borde de un pilar o menos; los submarinos lo arman cuando el pilar está listo.', 'Encima va lo que quieras, como en tierra: máquinas, cintas, patios. Mantén apretado y arrastra para pintar varias.'], b: [[erase ? 'PONER PISO' : 'BORRAR PISO', function () { erase = !erase; }], ['LISTO', function () { h.setTool(null); }]] };
      if (t === 'nucleoP') return { t: 'NÚCLEO PORTÁTIL · ' + o.pc.length + '/' + PC_MAX, l: ['Cuesta ' + h.costTxt(C_PC) + '. Es de 3 x 3 y se arma en tu base.', 'Llénalo de materiales, engánchalo con el dron y suéltalo donde quieras: en tierra o en el agua (abre flotadores). Te da zona alrededor, y lejos de tu base construyes con lo que lleva adentro.'], b: [['LISTO', function () { h.setTool(null); }]] };
      var cc = carried(); if (cc && !t) sel = cc;
      if (t) return null; // con una herramienta en la mano, la tarjeta es la de la herramienta
      if (sel && o.pc.indexOf(sel) >= 0) { var c = sel, tot = pcTot(c), home = h.inMain(c.x, c.y), top = Object.keys(c.it).filter(function (k) { return c.it[k] >= 1; }).sort(function (a, b) { return c.it[b] - c.it[a]; }).slice(0, 4).map(function (k) { return (h.names()[k] || k) + ' ' + Math.floor(c.it[k]); }).join(' · ');
        var l = [c.st === 'obra' ? 'En obra ' + Math.round(c.p * 100) + '%: acerca el dron.' : c.st === 'colgado' ? 'Colgando del dron: vuela hasta donde lo quieras y toca SOLTAR AQUÍ.' : c.st === 'agua' ? 'En el agua, con los flotadores abiertos: zona de ' + pcR(c) + ' casillas sobre el mar.' : 'En tierra: zona de ' + pcR(c) + ' casillas a su alrededor.', 'Nivel ' + (c.lv === 2 ? 2 : 1) + ' de 2.', 'Lleva ' + Math.floor(tot) + ' de ' + pcCap(c) + (top ? ': ' + top : '.'), home ? 'En tu base: puedes meter y sacar materiales.' : 'Lejos de tu base: lo que construyas en su zona se paga con lo que lleva adentro.'];
        var b = [];
        if (c.st === 'colgado') b.push(['SOLTAR AQUÍ', function () { drop(c); }, false, 'prim']);
        else if (c.p >= 1) { b.push(['LLEVAR CON EL DRON', function () { lift(c); }, false, 'prim']); if (home) { b.push(['METER MATERIAL', function () { h.pickRes('METER AL NÚCLEO PORTÁTIL', lastPick, function (k) { lastPick = k; putIn(c, k, 100); }); }]); b.push(['SACAR TODO', function () { takeAll(c); }, !tot]); }
          if (c.lv !== 2) { l.push('Nivel 2: ' + h.costTxt(C_PC2) + ' → guarda ' + PC_CAP2 + ' y su zona crece a ' + PC_R2 + ' casillas (' + PC_RW2 + ' en el agua). Tu dron no cambia: eso lo hace solo el núcleo central.' + (home ? '' : ' Se mejora en tu base.'));
            b.push(['MEJORAR · ' + h.costTxt(C_PC2), function () { if (!h.inMain(c.x, c.y)) { h.toast('El núcleo portátil se mejora en tu base.'); return; } if (!h.payable(C_PC2)) { h.toast('La mejora cuesta ' + h.costTxt(C_PC2) + '.'); return; } h.pay(C_PC2); c.lv = 2; h.rezone(); h.save(); h.toast('Núcleo portátil en nivel 2: guarda ' + PC_CAP2 + ' y su zona es más grande.'); }, !home || !h.payable(C_PC2)]); } }
        b.push(['QUITAR', function () { if (c.st === 'colgado') { h.toast('Suéltalo primero.'); return; } var i = o.pc.indexOf(c); if (i < 0) return; for (var k in c.it) h.inv()[k] = (h.inv()[k] || 0) + Math.floor(c.it[k] || 0); o.pc.splice(i, 1); h.refund(C_PC); if (c.lv === 2) h.refund(C_PC2); sel = null; h.rezone(); h.save(); }, false, 'danger']);
        if (c.st !== 'colgado') b.push(['CERRAR', function () { sel = null; }]);
        if (c.st !== 'colgado') { b.splice(Math.max(0, b.length - 1), 0, ['NOMBRE', function () { var v = null; try { v = root.prompt ? root.prompt('Nombre del núcleo portátil', c.nm || '') : null; } catch (er) { v = null; } if (v === null || v === undefined) return; v = String(v).replace(/[<>]/g, '').trim().slice(0, 20); c.nm = v; h.save(); }]); }
        if (c.st !== 'colgado' && h.coresBlock) { var l2 = []; h.coresBlock(l2, b); l = l2.concat(l); }
        return { t: c.nm ? c.nm.toUpperCase() : 'NÚCLEO PORTÁTIL', l: c.nm ? ['Núcleo portátil'].concat(l) : l, b: b }; }
      if (sel && o.sb.indexOf(sel) >= 0) { var s = sel, lv = s.lv || 1, up = SUB_UP[lv + 1], np = 0, nd = 0; for (var k1 in o.pi) if (o.pi[k1] < 1) np++; for (var k2 in o.dk) if (o.dk[k2] < 1) nd++;
        var ph = s.ph === 'gasIr' ? 'Va a cargar gasolina a una gasolinera de muelle.' : s.ph === 'emerger' ? 'Subiendo a la superficie para cargar gasolina.' : s.ph === 'cargar' ? 'En la superficie, cargando gasolina.' : s.ph === 'hundir' ? 'Volviendo a bajar.' : s.ph === 'ir' ? 'Va a trabajar (sumergido).' : s.ph === 'obra' ? 'Soldando bajo el agua: ' + Math.round(100 * ((s.job.t === 'pi' ? o.pi : o.dk)[s.job.k] || 0)) + '%.' : (np || nd) ? 'Esperando: lo que falta está muy lejos o sin pilar listo.' : 'En la superficie: no hay nada que armar bajo el agua.';
        return { t: 'SUBMARINO · NIVEL ' + lv, l: [ph, 'Por armar: ' + np + ' pilar(es) y ' + nd + ' casilla(s) de piso. Alcanza ' + SUB_R[lv] + ' casillas.', 'Gasolina: ' + (s.fu === undefined ? SUB_TANK : s.fu).toFixed(1) + ' de ' + SUB_TANK + ' L' + ((s.fu || 0) <= 0 ? ' · sin gasolina: anda muy lento.' : s.nogas && s.fu < 6 ? ' · no encuentra una gasolinera de muelle con gasolina.' : ' · con menos de 6 L va solo a cargar.'), 'Color: ' + SUB_COLN[s.c || 0].toLowerCase() + ' · franjas de ' + SUB_TRIMN[lv] + '.' + (up ? ' Mejorar cuesta ' + h.costTxt(up) + '.' : '')],
          b: [['COLOR: ' + SUB_COLN[s.c || 0], function () { s.c = ((s.c || 0) + 1) % 3; h.save(); }], ['MEJORAR', function () { if (!up) return; if (!h.payable(up)) { h.toast('Mejorar cuesta ' + h.costTxt(up) + '.'); return; } h.pay(up); s.lv = lv + 1; s.upT = time; h.save(); h.toast('Submarino al nivel ' + s.lv + ': franjas de ' + SUB_TRIMN[s.lv] + ', más rápido y con más alcance.'); }, !up, 'prim'], ['QUITAR', function () { var i = o.sb.indexOf(s); if (i < 0) return; o.sb.splice(i, 1); h.refund(C_SUB); sel = null; h.save(); }, false, 'danger'], ['CERRAR', function () { sel = null; }]] }; }
      return null;
    }

    function routeTxt(sh) { var r = sh.rt || []; return r.length ? r.map(function (k, i) { return (i === (sh.ri | 0) && sh.ph !== 'atracado' ? '▸' : '') + stopName(k); }).join(' → ') + (r.length > 1 ? ' → (vuelve a empezar)' : '') : '(sin paradas)'; }
    function shipCard(s, o) {
      var cmd = h.mode && h.mode() === 'comando', nc = s.sl.filter(Boolean).length, tgt = s.at ? stopName(s.at) : '', phn = { navegar: 'Navegando' + (tgt ? ' a ' + tgt : '') + '.', atracar: 'Atracando en ' + tgt + '.', atracado: 'En ' + (s.dg ? stopName(s.dg) : 'el muelle') + (s.dock ? ': la grúa sube y baja containers.' : '.'), espera: 'Esperando.' };
      var l = [(phn[s.ph] || '') + (s.why ? ' ' + s.why : ''), 'Gasolina: ' + (s.fu || 0).toFixed(1) + ' de ' + SHIP_FUEL + ' L (1 L cada 25 casillas) · lleva ' + nc + ' de 4 containers.', 'Ruta: ' + routeTxt(s)];
      if (pickR && pickR.s === s) { l.unshift('Toca los muelles en el orden de la ruta (hasta ' + RT_MAX + '). Tocar uno que ya está lo saca.'); return { t: 'RUTA DEL BARCO · ' + (s.rt || []).length + '/' + RT_MAX, l: l, b: [['LISTO', function () { pickR = null; s.ph = s.ph === 'atracado' ? s.ph : 'espera'; s.np = null; h.save(); }, false, 'prim'], ['VACIAR', function () { s.rt = []; s.ri = 0; h.save(); }]] }; }
      var b = [];
      if (cmd) { b.push(['EDITAR RUTA', function () { pickR = { s: s }; }, false, 'prim']); if ((s.rt || []).length) b.push(['QUITAR ÚLTIMA', function () { s.rt.pop(); if ((s.ri | 0) >= s.rt.length) s.ri = 0; s.np = null; h.save(); }]); }
      else l.push('Su ruta se cambia en el modo COMANDO.');
      b.push(['QUITAR', function () { var i = o.sh.indexOf(s); if (i < 0) return; s.sl.forEach(function (ct) { if (ct) for (var it in ct.it) st().inv[it] = (st().inv[it] || 0) + ct.it[it]; }); o.sh.splice(i, 1); h.refund(C_BARCO); sel = null; pickR = null; h.save(); }, false, 'danger']); b.push(['CERRAR', function () { sel = null; pickR = null; }]);
      return { t: 'BARCO CARGUERO', l: l, b: b };
    }
    // ---- tarjetas ----
    function card(t) {
      var mc = mCard(t); if (mc) return mc;
      var o = S();
      if (t === 'muelle') return { t: 'MUELLE' + (erase ? ' · BORRANDO' : ''), l: ['Cada casilla: ' + h.costTxt(C_MUELLE) + '. Va en la orilla o sobre el agua baja (a ' + SHALLOW + ' casillas de tu orilla o menos), como el borde. Los barcos atracan en el lado que da al agua libre.', 'La grúa pluma tiene que alcanzarlo. Mantén apretado y arrastra para pintar varias.'], b: [[erase ? 'PONER MUELLE' : 'BORRAR MUELLE', function () { erase = !erase; }], ['LISTO', function () { h.setTool(null); }]] };
      if (t === 'borde') return { t: 'BORDE' + (erase ? ' · BORRANDO' : ''), l: ['Cada casilla: ' + h.costTxt(C_BDD) + '. El mismo cemento del muelle, pero va sobre el agua baja (a ' + SHALLOW + ' casillas de tu orilla o menos).', 'Es de adorno: ahí no atracan barcos, y los barcos no pasan por encima. Mantén apretado y arrastra para pintar varias.'], b: [[erase ? 'PONER BORDE' : 'BORRAR BORDE', function () { erase = !erase; }], ['LISTO', function () { h.setTool(null); }]] };
      if (t === 'gasMuelle') return { t: 'GASOLINERA DE MUELLE · ' + o.gm.length + '/' + GM_MAX, l: ['Cuesta ' + h.costTxt(C_GM) + '. Va sobre el muelle, en el borde pegado al agua libre, y guarda ' + GM_CAP + ' L.', 'Llévale gasolina con un tubo desde tierra (sale de la refinería de petróleo). Carga a los barcos que atracan en ese muelle y a los submarinos, que suben a la superficie para cargar.'], b: [['LISTO', function () { h.setTool(null); }]] };
      if (t === 'pluma') return { t: 'GRÚA PLUMA · ' + o.gr.length + '/' + PLUMA_MAX, l: ['Cuesta ' + h.costTxt(C_PLUMA) + '. Es de 3 x 3 y su brazo alcanza ' + GR_R + ' casillas.', 'Ponla entre el muelle y los patios de containers: sube al barco los containers llenos del patio de envío y deja en el de recepción los que llegan.'], b: [['LISTO', function () { h.setTool(null); }]] };
      if (t === 'astillero') { if (pend && pend.t === 'as') return { t: 'ASTILLERO · ' + AW + ' x ' + AL, l: [pend.why || 'Lugar válido. Cuesta ' + h.costTxt(C_ASTI) + '.', 'La punta con la flecha es la compuerta: tiene que dar al agua.'], b: [['GIRAR', function () { pend.q = asRect(pend.q.x + Math.floor(pend.q.w / 2), pend.q.y + Math.floor(pend.q.h / 2), (pend.q.r + 1) % 4); pend.why = asWhy(pend.q); }], ['CONFIRMAR', asConfirm, !!pend.why], ['CANCELAR', function () { pend = null; }]] };
        return { t: 'ASTILLERO · ' + o.as.length + '/' + ASTI_MAX, l: ['Cuesta ' + h.costTxt(C_ASTI) + '. Un dique de cemento de ' + AW + ' x ' + AL + ' en la orilla: adentro se arma el barco, después se llena de agua y se abre la compuerta.', 'Toca donde lo quieres; GIRAR cambia hacia dónde mira la compuerta.'], b: [['LISTO', function () { h.setTool(null); }]] }; }
      if (sel && o.gr.indexOf(sel) >= 0) { var g = sel, dk = dockOf(g), lg = LG(), CT = lg ? lg.ct() : {}, nf = 0, nv = 0; for (var k in CT) { var p = P(k); if (!inReach(g, p[0] + 0.5, p[1] + 0.5)) continue; if (lg.zone2(k) === 'k' && lg.ctN(CT[k]) >= lg.CT_CAP) nf++; } for (var k2 in lg.zones()) { if (lg.zone2(k2) !== 'v' || CT[k2]) continue; var p2 = P(k2); if (inReach(g, p2[0] + 0.5, p2[1] + 0.5)) nv++; }
        var l = [g.p < 1 ? 'En obra ' + Math.round(g.p * 100) + '%: acerca el dron.' : dk ? 'Muelle al alcance: sí (círculo verde = donde atraca el barco).' : 'No alcanza ningún muelle armado: pon muelle en la orilla, a menos de ' + (GR_R - 1) + ' casillas.', 'Al alcance: ' + nf + ' container(s) llenos para enviar · ' + nv + ' lugar(es) libres para recibir.', g.job ? 'Moviendo un container.' : 'Esperando un barco.'];
        if (pickA) l.unshift(pickA.n === 1 ? 'Ahora toca la otra grúa pluma (el puerto B).' : 'Toca la grúa del puerto A.');
        return { t: 'GRÚA PLUMA', l: l, b: [['QUITAR', function () { var i = o.gr.indexOf(g); if (i < 0) return; if (g.job && g.job.ct && g.job.fk) LG().ct()[g.job.fk] = g.job.ct; o.gr.splice(i, 1); h.refund(C_PLUMA); sel = null; h.save(); }, false, 'danger'], ['CERRAR', function () { sel = null; }]] }; }
      if (sel && o.as.indexOf(sel) >= 0) { var a = sel, lb = { obra: 'En obra ' + Math.round(a.p * 100) + '%: acerca el dron.', listo: 'Listo. CONSTRUIR BARCO cuesta ' + h.costTxt(C_BARCO) + '.', barco: 'Armando el barco: ' + Math.round(a.sp * 100) + '% (acerca el dron).', inundar: 'Llenando el dique de agua…', abrir: 'Abriendo la compuerta…', cerrar: 'Cerrando la compuerta…', vaciar: 'Vaciando el dique…' };
        return { t: 'ASTILLERO', l: [lb[a.ph] || '', 'Barcos: ' + o.sh.length + '/' + SHIP_MAX + ' · submarinos: ' + M().sb.length + '/' + SUB_MAX + ' (el submarino cuesta ' + h.costTxt(C_SUB) + ').'], b: [['CONSTRUIR BARCO', function () { if (a.ph !== 'listo') return; if (o.sh.length >= SHIP_MAX) { h.toast('Ya tienes ' + SHIP_MAX + ' barcos.'); return; } if (!h.payable(C_BARCO)) { h.toast('El barco cuesta ' + h.costTxt(C_BARCO) + '.'); return; } h.pay(C_BARCO); a.ph = 'barco'; a.kind = 'barco'; a.sp = 0; h.save(); }, a.ph !== 'listo', 'prim'], ['CONSTRUIR SUBMARINO', function () { if (a.ph !== 'listo') return; if (M().sb.length >= SUB_MAX) { h.toast('Ya tienes ' + SUB_MAX + ' submarinos.'); return; } if (!h.payable(C_SUB)) { h.toast('El submarino cuesta ' + h.costTxt(C_SUB) + '.'); return; } h.pay(C_SUB); a.ph = 'barco'; a.kind = 'sub'; a.sp = 0; h.save(); }, a.ph !== 'listo'], ['QUITAR', function () { var i = o.as.indexOf(a); if (i < 0) return; if (a.ph !== 'listo' && a.ph !== 'obra') { h.toast('Espera que termine.'); return; } o.as.splice(i, 1); h.refund(C_ASTI); sel = null; h.save(); }, false, 'danger'], ['CERRAR', function () { sel = null; }]] }; }
      if (sel && o.gm.indexOf(sel) >= 0) { var q = sel, gp = grpAt(q.x, q.y), filling = o.sh.filter(function (sh) { return sh.fill === q; }).length + M().sb.filter(function (u) { return u.fillG === q; }).length;
        return { t: 'GASOLINERA DE MUELLE', l: [q.p < 1 ? 'En obra ' + Math.round(q.p * 100) + '%: acerca el dron.' : 'Tiene ' + (q.L || 0).toFixed(1) + ' de ' + GM_CAP + ' L de gasolina.' + (filling ? ' Cargando ahora.' : ''), 'Muelle: ' + (gp ? gp.nm : '?') + '. La gasolina llega con un tubo desde tierra; carga 2 L por segundo.'], b: [['QUITAR', function () { var i = o.gm.indexOf(q); if (i < 0) return; o.gm.splice(i, 1); h.refund(C_GM); sel = null; sdC = {}; h.save(); }, false, 'danger'], ['CERRAR', function () { sel = null; }]] }; }
      if (sel && sel.mg) { var mg = grpOf(sel.mg); if (!mg) { sel = null; return null; } var set = {}; mg.t.forEach(function (k) { set[k] = 1; }); var ngm = o.gm.filter(function (q) { return set[K(q.x, q.y)]; }), sk = stopDock(sel.mg), uses = o.sh.filter(function (sh) { return (sh.rt || []).some(function (k) { return grpOf(k) === mg; }); }).length;
        return { t: 'MUELLE · ' + mg.nm.toUpperCase(), l: [mg.t.length + ' casilla(s). ' + (sk ? (sk.g ? 'Con grúa pluma: el barco carga y descarga containers aquí.' : 'Sin grúa pluma: el barco solo para y carga gasolina.') : 'No tiene un lado libre hacia el agua para atracar.'), 'Gasolineras de muelle: ' + ngm.length + (ngm.length ? ' (' + ngm.reduce(function (a, q) { return a + (q.L || 0); }, 0).toFixed(0) + ' L)' : '') + ' · barcos con esta parada: ' + uses + '.'],
          b: [['NOMBRE', function () { var v = null; try { v = root.prompt ? root.prompt('Nombre del muelle', mg.nm) : null; } catch (er) { v = null; } if (v === null || v === undefined) return; v = String(v).replace(/[<>]/g, '').trim().slice(0, 20); if (!v) return; if (mg.nk) delete o.mn[mg.nk]; o.mn[mg.t[0]] = v; mgC = null; h.save(); }, false, 'prim'], ['CERRAR', function () { sel = null; }]] }; }
      if (sel && o.sh.indexOf(sel) >= 0) return shipCard(sel, o);
      if (false) { var s = sel, ga = grById(s.A), gb = grById(s.B), nc = s.sl.filter(Boolean).length, phn = { navegar: 'Navegando.', atracar: 'Atracando.', atracado: 'En el puerto: la grúa sube y baja containers.', espera: 'Esperando.' };
        return { t: 'BARCO CARGUERO', l: [(phn[s.ph] || '') + (s.why ? ' ' + s.why : ''), 'Lleva ' + nc + ' de 4 containers. Gasolina: ' + Math.round(100 * (s.fu || 0) / SHIP_FUEL) + '% (carga en un puerto con gasolinera cerca).', ga && gb ? 'Va y viene entre sus dos puertos.' : 'Elige sus dos puertos: toca ELEGIR PUERTOS y después las dos grúas pluma.'],
          b: [['ELEGIR PUERTOS', function () { pickA = { s: s, n: 0 }; h.toast('Toca la grúa pluma del puerto A.'); }, false, 'prim'], ['QUITAR', function () { var i = o.sh.indexOf(s); if (i < 0) return; s.sl.forEach(function (ct) { if (ct) for (var it in ct.it) st().inv[it] = (st().inv[it] || 0) + ct.it[it]; }); o.sh.splice(i, 1); h.refund(C_BARCO); sel = null; h.save(); }, false, 'danger'], ['CERRAR', function () { sel = null; }]] }; }
      return null;
    }
    function selectAt(x, y) {
      var tx = Math.floor(x), ty = Math.floor(y), g = grAt(tx, ty);
      if (!pickA) { var ub = null, ud = 1.9; M().sb.forEach(function (u) { var dd = Math.hypot(u.x - x, u.y - y); if (dd < ud) { ud = dd; ub = u; } }); if (ub) { sel = ub; return true; } var pc0 = pcAt(tx, ty); if (pc0) { sel = pc0; return true; } }
      if (pickA && g && g.p >= 1) { var s = pickA.s; if (pickA.n === 0) { s.A = g.id; pickA.n = 1; h.toast('Ahora toca la grúa del puerto B.'); sel = s; return true; } if (g.id === s.A) { h.toast('Elige otra grúa para el puerto B.'); return true; } s.B = g.id; pickA = null; sel = s; s.to = 'A'; s.ph = 'espera'; s.tw = 2; h.toast('Listo: el barco va al puerto A, carga y sigue al B.'); h.save(); return true; }
      var sh = shipNear(x, y, 2.2); if (sh) { sel = sh; return true; }
      if (g) { sel = g; return true; } var a = asAt(tx, ty); if (a) { sel = a; return true; }
      var gq = gmAt(tx, ty); if (gq) { sel = gq; return true; } if (muAt(tx, ty) >= 0) { sel = { mg: K(tx, ty) }; return true; }
      sel = null; return false;
    }
    // modo COMANDO: solo los vehículos del mar (barcos y submarinos); con EDITAR RUTA, tocar muelles arma la ruta
    function cmdTap(x, y) { var tx = Math.floor(x), ty = Math.floor(y);
      if (pickR) { var s = pickR.s; if (S().sh.indexOf(s) < 0) { pickR = null; return false; } if (muAt(tx, ty) < 0) { var sh0 = shipNear(x, y, 2.2); if (sh0 && sh0 !== s) { pickR = null; sel = sh0; return true; } h.toast('Toca un muelle para agregarlo a la ruta.'); return true; }
        var gp = grpAt(tx, ty), idx = (s.rt || []).findIndex(function (k) { return grpOf(k) === gp; }); if (!s.rt) s.rt = [];
        if (idx >= 0) { s.rt.splice(idx, 1); if ((s.ri | 0) >= s.rt.length) s.ri = 0; h.toast('Saqué ' + gp.nm + ' de la ruta.'); }
        else if (s.rt.length >= RT_MAX) h.toast('La ruta tiene ' + RT_MAX + ' paradas como máximo.');
        else { s.rt.push(gp.t[0]); h.toast('Parada ' + s.rt.length + ': ' + gp.nm + (stopDock(gp.t[0]) ? '.' : ' (no tiene un lado libre hacia el agua para atracar).')); }
        s.np = null; sel = s; h.save(); return true; }
      var ub = null, ud = 1.9; M().sb.forEach(function (u) { var dd = Math.hypot(u.x - x, u.y - y); if (dd < ud) { ud = dd; ub = u; } }); if (ub) { sel = ub; return true; }
      var sh = shipNear(x, y, 2.4); if (sh) { sel = sh; return true; }
      if (muAt(tx, ty) >= 0) { sel = { mg: K(tx, ty) }; return true; }
      sel = null; return false; }
    // la ruta del barco elegido, dibujada sobre el mapa (solo en COMANDO)
    function drawRoute(AM) { var s = sel; if (!s || S().sh.indexOf(s) < 0) return; var hi = h.high, r = s.rt || [], pts = r.map(function (k) { return stopDock(k); });
      if (s.ph === 'navegar' && s.path && s.path.length) { var px = s.x, py = s.y; s.path.forEach(function (q) { seg(hi, px, py, q[0], q[1], 0.09, null, 1, 0.85, 0.3, 0.8, 2); px = q[0]; py = q[1]; }); }
      for (var i = 0; i < pts.length && pts.length > 1; i++) { var a = pts[i], b = pts[(i + 1) % pts.length]; if (!a || !b) continue; var L = Math.hypot(b.x - a.x, b.y - a.y), n = Math.max(1, Math.floor(L / 1.6)); for (var j = 0; j < n; j += 2) { var t0 = j / n, t1 = Math.min(1, (j + 1) / n); seg(hi, a.x + (b.x - a.x) * t0, a.y + (b.y - a.y) * t0, a.x + (b.x - a.x) * t1, a.y + (b.y - a.y) * t1, 0.07, null, 0.45, 0.85, 1, 0.6, 2); } }
      pts.forEach(function (p, i) { if (!p) return; var cur = i === (s.ri | 0), pul = cur ? 0.15 * Math.sin(time * 5) : 0; quad(hi, p.x, p.y, 1.5 + pul, 1.5 + pul, 0, null, cur ? 1 : 0.45, cur ? 0.85 : 0.85, cur ? 0.3 : 1, 0.85, 5); quad(hi, p.x, p.y, 1.1, 1.1, 0, null, 0.08, 0.1, 0.12, 0.75, 7);
        for (var d = 0; d <= i; d++) { var aa = -Math.PI / 2 + (d - i / 2) * 0.45; quad(hi, p.x + Math.cos(aa) * 0.3 * (i > 0 ? 1 : 0), p.y + Math.sin(aa) * 0.3 * (i > 0 ? 1 : 0), 0.18, 0.18, 0, null, 1, 1, 1, 0.95, 7); } }); }
    function delAt(x, y) { var gq = gmAt(x, y); if (gq) return { k: 'po', key: 'f' + gq.id, x: x + 0.5, y: y + 0.5, r: gq, t: 'gm' }; var g = grAt(x, y); if (g) return { k: 'po', key: 'g' + g.id, x: g.x + 1.5, y: g.y + 1.5, r: g, t: 'gr' }; var a = asAt(x, y); if (a) { var r = asTiles(a); return { k: 'po', key: 'a' + a.id, x: r.x0 + r.w / 2, y: r.y0 + r.h / 2, r: a, t: 'as' }; } if (muAt(x, y) >= 0) return { k: 'po', key: 'm' + x + ',' + y, x: x + 0.5, y: y + 0.5, tx: x, ty: y, t: 'mu' }; var pc1 = pcAt(x, y); if (pc1) return { k: 'po', key: 'c' + pc1.id, x: pc1.x, y: pc1.y, r: pc1, t: 'pc' }; if (dkAt(x, y) >= 0) return { k: 'po', key: 'd' + x + ',' + y, x: x + 0.5, y: y + 0.5, tx: x, ty: y, t: 'dk' }; var pk2 = piKeyAt(x, y); if (pk2) { var pq = P(pk2); return { k: 'po', key: 'i' + pk2, x: pq[0] + 1, y: pq[1] + 1, tx: pq[0], ty: pq[1], t: 'pi' }; } if (bdAt(x, y)) return { k: 'po', key: 'b' + x + ',' + y, x: x + 0.5, y: y + 0.5, tx: x, ty: y, t: 'bd' }; return null; }
    function delDone(d) { var o = S(), i;
      if (d.t === 'gr') { i = o.gr.indexOf(d.r); if (i < 0) return ''; if (d.r.job && d.r.job.ct && d.r.job.fk) LG().ct()[d.r.job.fk] = d.r.job.ct; o.gr.splice(i, 1); h.refund(C_PLUMA); if (sel === d.r) sel = null; return 'la grúa pluma'; }
      if (d.t === 'as') { i = o.as.indexOf(d.r); if (i < 0 || (d.r.ph !== 'listo' && d.r.ph !== 'obra')) return ''; o.as.splice(i, 1); h.refund(C_ASTI); if (sel === d.r) sel = null; return 'el astillero'; }
      if (d.t === 'gm') { i = o.gm.indexOf(d.r); if (i < 0) return ''; o.gm.splice(i, 1); h.refund(C_GM); if (sel === d.r) sel = null; sdC = {}; return 'la gasolinera de muelle'; }
      if (d.t === 'mu') { var k = K(d.tx, d.ty); if (o.mu[k] === undefined) return ''; if (gmAt(d.tx, d.ty)) { h.toast('Primero quita la gasolinera de muelle.'); return ''; } delete o.mu[k]; h.refund(C_MUELLE); return 'el muelle'; }
      if (d.t === 'pc') { i = M().pc.indexOf(d.r); if (i < 0) return ''; for (var ik in d.r.it) h.inv()[ik] = (h.inv()[ik] || 0) + Math.floor(d.r.it[ik] || 0); M().pc.splice(i, 1); h.refund(C_PC); if (sel === d.r) sel = null; h.rezone(); return 'el núcleo portátil'; }
      if (d.t === 'pi' || d.t === 'dk') { var Mq = d.t === 'pi' ? M().pi : M().dk, kq = K(d.tx, d.ty); if (Mq[kq] === undefined) return ''; delete Mq[kq]; h.refund(d.t === 'pi' ? C_PIL : C_DECK); return d.t === 'pi' ? 'el pilar' : 'el piso'; }
      if (d.t === 'bd') { var k3 = K(d.tx, d.ty); if (o.bd[k3] === undefined) return ''; delete o.bd[k3]; h.refund(C_BDD); return 'el borde'; } return ''; }
    function covered() { var o = S(), out = Object.keys(o.mu).concat(Object.keys(o.bd)).map(P); o.gm.forEach(function (q) { out.push([q.x, q.y]); }); M().pc.forEach(function (c) { if (c.st === 'colgado' || c.st === 'agua') return; var r = pcTiles(c); for (var k = 0; k < 9; k++) out.push([r.x0 + k % 3, r.y0 + ((k / 3) | 0)]); }); o.gr.forEach(function (g) { for (var k = 0; k < 9; k++) out.push([g.x + k % 3, g.y + ((k / 3) | 0)]); }); o.as.forEach(function (a) { var r = asTiles(a); for (var j = 0; j < r.h; j++) for (var i = 0; i < r.w; i++) out.push([r.x0 + i, r.y0 + j]); }); return out; }
    function clear() { pend = null; erase = false; tool = null; mtool = null; paintOn = false; lastPaint = null; }

    // ---- guardar ----
    function ctSer(ct) { return ct ? { it: ct.it, c: ct.c, from: ct.from || '' } : null; }
    function tilesSer(M) { return Object.keys(M).map(function (k) { return k + (M[k] >= 1 ? '' : '~'); }).join(';'); }
    function serialize() { var o = S(), m = M(); return { mu: tilesSer(o.mu), bd: tilesSer(o.bd), pi: tilesSer(m.pi), dk: tilesSer(m.dk),
      sb: m.sb.map(function (u) { return { id: u.id, x: +u.x.toFixed(2), y: +u.y.toFixed(2), a: +u.a.toFixed(2), c: u.c | 0, lv: u.lv | 0, fu: +(+(u.fu === undefined ? SUB_TANK : u.fu)).toFixed(1) }; }),
      pc: m.pc.map(function (c) { var it = {}; for (var k in c.it) if (c.it[k] >= 1) it[k] = Math.floor(c.it[k]); return { id: c.id, x: +c.x.toFixed(2), y: +c.y.toFixed(2), p: +(+c.p).toFixed(2), st: c.st === 'colgado' ? 'suelo' : c.st, it: it, v: c.v === 2 ? 2 : 1, nm: c.nm || undefined, lv: c.lv === 2 ? 2 : undefined }; }), gr: o.gr.map(function (g) { var hold = g.hold || (g.job && g.job.ct && g.job.ph === 'llevar' ? g.job.ct : null); return { id: g.id, x: g.x, y: g.y, p: +(+g.p).toFixed(2), ang: +(+g.ang).toFixed(2), hold: ctSer(hold) }; }),
      as: o.as.map(function (a) { return { id: a.id, x: a.x, y: a.y, r: a.r, p: +(+a.p).toFixed(2), ph: a.ph === 'barco' ? 'barco' : a.p >= 1 ? 'listo' : 'obra', sp: +(+a.sp || 0).toFixed(2), kind: a.kind === 'sub' ? 'sub' : '' }; }),
      sh: o.sh.map(function (s) { return { id: s.id, x: +s.x.toFixed(2), y: +s.y.toFixed(2), a: +s.a.toFixed(2), sl: s.sl.map(ctSer), A: s.A || '', B: s.B || '', to: s.to, fu: +(+s.fu || 0).toFixed(1), rt: (s.rt || []).slice(0, RT_MAX), ri: s.ri | 0 }; }),
      gm: o.gm.map(function (q) { return { id: q.id, x: q.x, y: q.y, p: +(+q.p).toFixed(2), L: +(+q.L || 0).toFixed(1), d: q.d }; }), mn: o.mn }; }
    function parse(o, names) {
      var r = { mu: {}, bd: {}, pi: {}, dk: {}, sb: [], pc: [], gr: [], as: [], sh: [], gm: [], mn: {} }; if (!o || typeof o !== 'object') return r;
      function ctP(c) { if (!c || typeof c !== 'object') return null; var n = { it: {}, c: Math.max(0, Math.min(5, c.c | 0)), from: String(c.from || '').slice(0, 12) }, tot = 0; for (var k in (c.it || {})) if (names[k] && tot < 40) { var v = Math.max(0, Math.min(40 - tot, c.it[k] | 0)); if (v) { n.it[k] = v; tot += v; } } return tot ? n : null; }
      ['mu', 'bd', 'pi', 'dk'].forEach(function (f) { String(o[f] || '').split(';').slice(0, 2000).forEach(function (s) { var m = /^(-?\d+),(-?\d+)(~?)$/.exec(s); if (m) r[f][m[1] + ',' + m[2]] = m[3] ? 0 : 1; }); });
      (Array.isArray(o.gr) ? o.gr : []).slice(0, PLUMA_MAX).forEach(function (g) { if (g && typeof g.x === 'number') r.gr.push({ id: String(g.id || nid('g')).slice(0, 12), x: g.x | 0, y: g.y | 0, p: Math.min(1, Math.max(0, +g.p || 0)), ang: +g.ang || 0, tr: 4, hk: 0, hold: ctP(g.hold) }); });
      (Array.isArray(o.as) ? o.as : []).slice(0, ASTI_MAX).forEach(function (a) { if (a && typeof a.x === 'number') r.as.push({ id: String(a.id || nid('a')).slice(0, 12), x: a.x | 0, y: a.y | 0, r: (a.r | 0) & 3, p: Math.min(1, Math.max(0, +a.p || 0)), ph: a.ph === 'barco' ? 'barco' : (+a.p >= 1 ? 'listo' : 'obra'), sp: Math.min(1, Math.max(0, +a.sp || 0)), fl: 0, gt: 0, kind: a.kind === 'sub' ? 'sub' : null }); });
      (Array.isArray(o.sh) ? o.sh : []).slice(0, SHIP_MAX).forEach(function (s) { if (!s || typeof s.x !== 'number') return; var sl = (Array.isArray(s.sl) ? s.sl : []).slice(0, 4).map(ctP); while (sl.length < 4) sl.push(null); r.sh.push({ id: String(s.id || nid('s')).slice(0, 12), x: +s.x, y: +s.y, a: +s.a || 0, sl: sl, A: s.A || null, B: s.B || null, to: s.to === 'B' ? 'B' : 'A', fu: Math.max(0, Math.min(SHIP_FUEL, +s.fu || 0)), ph: 'espera', tw: 0, rt: Array.isArray(s.rt) ? s.rt.filter(function (k) { return typeof k === 'string' && /^-?\d+,-?\d+$/.test(k); }).slice(0, RT_MAX) : null, ri: Math.max(0, s.ri | 0) }); if (!r.sh[r.sh.length - 1].rt || (!r.sh[r.sh.length - 1].rt.length && s.A)) r.sh[r.sh.length - 1].rt = null; });
      (Array.isArray(o.gm) ? o.gm : []).slice(0, GM_MAX).forEach(function (q) { if (!q || typeof q.x !== 'number') return; r.gm.push({ id: String(q.id || nid('f')).slice(0, 12), x: q.x | 0, y: q.y | 0, p: Math.min(1, Math.max(0, +q.p || 0)), L: Math.max(0, Math.min(GM_CAP, +q.L || 0)), d: Math.max(-1, Math.min(3, q.d | 0)) }); });
      if (o.mn && typeof o.mn === 'object') for (var mk in o.mn) if (/^-?\d+,-?\d+$/.test(mk) && r.mu[mk] !== undefined && typeof o.mn[mk] === 'string') r.mn[mk] = o.mn[mk].replace(/[<>]/g, '').trim().slice(0, 20);
      (Array.isArray(o.sb) ? o.sb : []).slice(0, SUB_MAX).forEach(function (u) { if (!u || typeof u.x !== 'number') return; r.sb.push({ id: String(u.id || nid('u')).slice(0, 12), x: +u.x, y: +u.y, a: +u.a || 0, c: Math.max(0, Math.min(2, u.c | 0)), lv: Math.max(1, Math.min(3, u.lv | 0 || 1)), d: 0, ph: 'quieto', job: null, path: null, wk: 0, bad: {}, fu: u.fu === undefined ? SUB_TANK : Math.max(0, Math.min(SUB_TANK, +u.fu || 0)) }); });
      (Array.isArray(o.pc) ? o.pc : []).slice(0, PC_MAX).forEach(function (c) { if (!c || typeof c.x !== 'number') return; var it = {}, tot = 0; for (var k in (c.it || {})) if (names[k] && tot < PC_CAP2) { var v = Math.max(0, Math.min(PC_CAP2 - tot, c.it[k] | 0)); if (v) { it[k] = v; tot += v; } } var p = Math.min(1, Math.max(0, +c.p || 0)); r.pc.push({ id: String(c.id || nid('c')).slice(0, 12), x: Math.floor(+c.x) + 0.5, y: Math.floor(+c.y) + 0.5, p: p, st: p < 1 ? 'obra' : c.st === 'agua' ? 'agua' : 'suelo', it: it, fl: 1, v: c.v === 2 ? 2 : 1, nm: typeof c.nm === 'string' ? c.nm.replace(/[<>]/g, '').slice(0, 20) : '', lv: c.lv === 2 ? 2 : 1 }); });
      return r;
    }
    // el puerto y la base marina de otro jugador (su estado ya está puesto como st): solo se dibujan
    function drawOnly(AM, ctx, part) { var s0 = sel, p0 = pend, t0 = tool, m0 = mtool; sel = null; pend = null; tool = null; mtool = null; try { if (part !== 'top') drawFloor(AM, ctx); if (part !== 'floor') draw(AM, ctx); } finally { sel = s0; pend = p0; tool = t0; mtool = m0; } }
    var api = { pcs: function () { var n = 0; return M().pc.filter(function (c) { return c.p >= 1 && (c.st === 'suelo' || c.st === 'agua'); }).map(function (c) { n++; return { pc: c, x: c.x, y: c.y, r: pcR(c), nm: c.nm || 'Núcleo portátil ' + n }; }); }, cores: function () { return M().pc.filter(function (c) { return c.p >= 1 && (c.st === 'suelo' || c.st === 'agua'); }).map(function (c, i) { return { x: c.x, y: c.y, w: c.st === 'agua', n: i + 1, nm: c.nm || '' }; }); }, carrying: function () { return !!carried(); }, drawOnly: drawOnly, tap: tap, paint: paint, wantsPaint: wantsPaint, card: card, selectAt: selectAt, cmdTap: cmdTap, drawRoute: drawRoute, pcNear: function (x, y, r) { var b = null, bd = r; M().pc.forEach(function (c) { if (c.p < 1 || c.st === 'colgado') return; var d = Math.hypot(c.x - x, c.y - y); if (d < bd) { bd = d; b = c; } }); return b ? { c: b, d: bd } : null; }, liftPC: function (c) { lift(c); }, dropCarried: function () { var c = carried(); if (c) drop(c); }, picking: function () { return !!pickR; }, endPick: function () { pickR = null; }, gasAt: function (x, y) { var q = gmAt(x, y); return q && q.p >= 1 ? q : null; }, isGas: function (q) { return S().gm.indexOf(q) >= 0; }, gasWant: function (q) { return Math.max(0, GM_CAP - (q.L || 0)); }, gasPut: function (q, L) { q.L = Math.min(GM_CAP, (q.L || 0) + L); }, selected: function () { return sel; }, clearSel: function () { sel = null; pickA = null; }, update: update, draw: draw, drawTop: drawTop, at: at, delAt: delAt, delDone: delDone, covered: covered, clear: clear, serialize: serialize, parse: parse, picking: function () { return !!pickA; }, drawFloor: drawFloor, deckAt: function (x, y) { return deckBuilt(x, y); }, zoneSrc: zoneSrc, activePC: activePC, carrying: function () { return !!carried(); }, putPC: function (c, k, n) { var room = pcCap(c) - pcTot(c), m = Math.min(n, room); if (m > 0) c.it[k] = (c.it[k] || 0) + m; return Math.max(0, m); } };
    return api;
  }
  root.ExorPort = { create: create };
})(typeof window !== 'undefined' ? window : globalThis);
;(function (r) { (r.__EXV = r.__EXV || {})['port.js'] = '0.7.29.4'; /*EXV*/ })(typeof window !== 'undefined' ? window : globalThis);
