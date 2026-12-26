// Chat, perfiles y jugadores en línea de Exoryss (Firebase Realtime Database, nodo "exo").
// Los mensajes que empiezan con "/" son comandos: nunca se envían ni los ven los demás.
(function (root) {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var COLORS = ['#8dff9e', '#5fe3c0', '#6fd2ff', '#7f9dff', '#b58cff', '#ff8ce6', '#ff7f8f', '#ff9f5a', '#ffd25a', '#e8f07a', '#e9edf5', '#a7b3c4'];
  var A = null, me = null, admin = false, api = null, unsub = [], presT = 0, offset = 0;
  var players = {}, profiles = {}, myColor = null, msgs = [], open = false, unread = 0, fadeT = 0;
  var inited = false;

  function db() { return root.ExorAuth && root.ExorAuth.db(); }
  function now() { return Date.now() + offset; }
  function el(tag, cls, txt) { var e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e; }
  function norm(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim(); }
  function validColor(c) { return typeof c === 'string' && /^#[0-9a-fA-F]{6}$/.test(c); }

  function avatar(photo, name, color, size) {
    var a = el('span', 'chav');
    a.style.width = a.style.height = size + 'px';
    a.style.borderColor = color || '#8dff9e';
    var ini = el('i', '', (name || '?').charAt(0).toUpperCase());
    a.appendChild(ini);
    if (photo) {
      var im = new Image(); im.referrerPolicy = 'no-referrer'; im.alt = '';
      im.onload = function () { ini.remove(); a.appendChild(im); };
      im.src = photo;
    }
    return a;
  }

  // ---------- Interfaz del chat ----------
  // Toques fiables en el celular: responde al levantar el dedo (sin esperar el "click", que algunos teclados
  // y cambios de tamaño de pantalla se comen) y no deja que el toque llegue al juego de abajo.
  // Tras un toque que abre algo encima (el perfil), el "click" fantasma que manda el celular no debe cerrarlo.
  var ghostUntil = 0, ghostNode = null;
  document.addEventListener('click', function (e) {
    if (Date.now() < ghostUntil && ghostNode && !ghostNode.contains(e.target)) { e.preventDefault(); e.stopPropagation(); }
  }, true);
  function tap(node, fn, keepFocus) {
    var sx = 0, sy = 0, down = false, last = 0;
    function run(e, fromTouch) { if (Date.now() - last < 450) return; last = Date.now(); if (fromTouch) { ghostUntil = last + 500; ghostNode = node; } try { fn(e); } catch (er) { sys('Error del chat: ' + (er && er.message || er)); } }
    node.addEventListener('pointerdown', function (e) {
      e.stopPropagation(); down = true; sx = e.clientX; sy = e.clientY;
      if (keepFocus) e.preventDefault(); // el teclado no se cierra al tocar Enviar
    });
    node.addEventListener('pointerup', function (e) {
      e.stopPropagation();
      if (down && Math.abs(e.clientX - sx) < 14 && Math.abs(e.clientY - sy) < 14) run(e, true);
      down = false;
    });
    node.addEventListener('pointercancel', function () { down = false; });
    node.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); run(e); });
  }
  function ui() {
    if (inited) return; inited = true;
    if (root.ExorAuth) root.ExorAuth.onChange(onUser);
    tap($('chOpen'), function () { setOpen(true, true); });
    tap($('chLog'), function (e) {
      var w = e.target && e.target.closest && e.target.closest('[data-uid]');
      if (w) { showProfile(w.getAttribute('data-uid')); return; }
      if (!open) setOpen(true, false);
    });
    tap($('chClose'), function () { setOpen(false); });
    tap($('chMe'), function () { if (me) showProfile(me.id); else sys('Inicia sesión con Google en el menú principal para ver tu perfil.'); });
    tap($('chSend'), function () { send(); }, true);
    $('chForm').addEventListener('submit', function (e) { e.preventDefault(); send(); });
    $('chIn').addEventListener('keydown', function (e) {
      e.stopPropagation();
      if (e.key === 'Enter') { e.preventDefault(); send(); }
      else if (e.key === 'Escape') { e.preventDefault(); $('chIn').blur(); setOpen(false); }
    });
    $('chIn').addEventListener('keyup', function (e) { e.stopPropagation(); });
    ['pointerdown', 'pointerup', 'touchstart'].forEach(function (t) {
      $('chat').addEventListener(t, function (e) { if ($('chat').classList.contains('open')) e.stopPropagation(); }, { passive: true });
      $('prof').addEventListener(t, function (e) { e.stopPropagation(); }, { passive: true });
    });
    tap($('pfClose'), function () { $('prof').classList.remove('on'); });
    $('prof').addEventListener('click', function (e) { if (e.target === $('prof')) $('prof').classList.remove('on'); });
  }
  function setOpen(v, focus) {
    open = v;
    $('chat').classList.toggle('open', v);
    if (v) { unread = 0; badge(); renderLog(); if (focus !== false && me) setTimeout(function () { $('chIn').focus(); }, 20); }
    else { $('chIn').blur(); renderLog(); }
  }
  function badge() { var b = $('chN'); b.textContent = unread > 9 ? '9+' : unread; b.style.display = unread ? '' : 'none'; }

  function line(m) {
    var d = el('div', 'chl' + (m.sys ? ' sys' : ''));
    if (m.sys) { d.textContent = m.m; return d; }
    var prof = profiles[m.u] || {}, col = validColor(prof.c) ? prof.c : (validColor(m.c) ? m.c : '#8dff9e');
    var who = el('span', 'chw'); who.setAttribute('data-uid', m.u);
    who.appendChild(avatar(m.p || prof.p, m.n, col, 20));
    var nm = el('b', '', m.n || 'Jugador'); nm.style.color = col; who.appendChild(nm);
    d.appendChild(who);
    d.appendChild(el('span', 'chm', m.m));
    return d;
  }
  function renderLog() {
    var log = $('chLog'); log.innerHTML = '';
    var list = open ? msgs.slice(-60) : msgs.slice(-3);
    var t = Date.now();
    list.forEach(function (m) {
      if (!open && t - m.at > 14000) return;
      log.appendChild(line(m));
    });
    if (open) log.scrollTop = log.scrollHeight;
    clearTimeout(fadeT);
    if (!open && list.length) fadeT = setTimeout(renderLog, 4000);
  }
  function push(m) {
    m.at = Date.now();
    msgs.push(m); if (msgs.length > 120) msgs.splice(0, msgs.length - 120);
    if (!open && !m.sys && (!me || m.u !== me.id)) { unread++; badge(); }
    renderLog();
  }
  function sys(text) { push({ sys: true, m: text }); }

  // ---------- Conexión ----------
  function connect() {
    var d = db(); if (!d || !me) return;
    var D = d.D, R = function (p) { return D.ref(d.db, p); };
    unsub.forEach(function (f) { try { f(); } catch (e) {} }); unsub = [];
    unsub.push(D.onValue(R('.info/serverTimeOffset'), function (s) { offset = s.val() || 0; }));
    // mensajes
    var q = D.query(R('exo/chat'), D.limitToLast(50));
    msgs = msgs.filter(function (m) { return m.sys; });
    unsub.push(D.onChildAdded(q, function (s) { var v = s.val(); if (!v || typeof v.m !== 'string') return; v.id = s.key; push(v); }));
    unsub.push(D.onChildRemoved(q, function (s) { msgs = msgs.filter(function (m) { return m.id !== s.key; }); renderLog(); }));
    // jugadores en línea
    unsub.push(D.onValue(R('exo/pres'), function (s) { players = s.val() || {}; syncRemote(); if (api && api.onPlayers) api.onPlayers(); }));
    // mi perfil (color del chat)
    D.get(R('exo/prof/' + me.id)).then(function (s) {
      var p = s.val() || {};
      myColor = validColor(p.c) ? p.c : (api && api.faction ? api.faction : COLORS[0]);
      profiles[me.id] = { n: me.name, p: me.photo, c: myColor, f: api ? api.factionName : '' };
      saveProfile();
    }).catch(function () {});
    // limpiar mensajes de más de 2 días (cualquiera puede borrar los viejos)
    D.get(D.query(R('exo/chat'), D.orderByChild('t'), D.endAt(now() - 172800000), D.limitToFirst(20))).then(function (s) {
      s.forEach(function (c) { D.remove(c.ref).catch(function () {}); });
    }).catch(function () {});
    D.onDisconnect(R('exo/pres/' + me.id)).remove();
  }
  function saveProfile() {
    var d = db(); if (!d || !me) return;
    d.D.set(d.D.ref(d.db, 'exo/prof/' + me.id), { n: me.name.slice(0, 24), p: (me.photo || '').slice(0, 500), c: myColor || COLORS[0], f: ((api && api.factionName) || (profiles[me.id] || {}).f || '').slice(0, 24) }).catch(function () {});
  }
  // Posición en línea: cada ~1 s mientras te mueves, cada 5 s quieto.
  var lastPres = null;
  var syncT = 0;
  function presTick() {
    if (++syncT % 10 === 0) syncRemote();
    if (!api || !me) return;
    var p = api.pos(), t = Date.now(); if (!p || !isFinite(p.x) || !isFinite(p.y)) return;
    var tw0 = api.tow ? api.tow() | 0 : 0;
    if (!lastPres || t - lastPres.t >= 5000 || (t - lastPres.t >= 1000 && Math.hypot(p.x - lastPres.x, p.y - lastPres.y) > 0.4) || (tw0 !== lastPres.w && t - lastPres.t >= 300)) {
      lastPres = { x: p.x, y: p.y, t: t, w: tw0 }; presence();
    }
  }
  // ---------- Otros jugadores en el mundo ----------
  // Cada jugador se mueve suave hacia su última posición conocida; el ángulo sale de hacia dónde va.
  var remote = {}, remoteList = [];
  function facIndex(name) {
    var F = root.ExorFactions || [], a = norm(name);
    for (var i = 0; i < F.length; i++) if (norm(F[i].name) === a) return i;
    return 0;
  }
  function syncRemote() {
    var t = now(), seen = {};
    Object.keys(players).forEach(function (k) {
      var p = players[k];
      if (me && k === me.id) return;
      if (!isOn(p) || typeof p.x !== 'number' || typeof p.y !== 'number') return;
      seen[k] = 1;
      var r = remote[k];
      if (!r) r = remote[k] = { id: k, x: p.x, y: p.y, ang: 0, rot: Math.random() * 6, alt: 1, size: 2.0 };
      if (Math.hypot(p.x - r.x, p.y - r.y) > 300) { r.x = p.x; r.y = p.y; }
      r.tx = p.x; r.ty = p.y; r.n = p.n || 'Jugador'; r.p = p.p || ''; r.c = validColor(p.c) ? p.c : COLORS[0];
      r.f = p.f || ''; r.fi = facIndex(p.f); r.b = (p.b | 0) % 100; r.tow = Math.floor((p.b | 0) / 100);
      var F = (root.ExorFactions || [])[r.fi]; r.fc = F ? F.color : r.c;
    });
    Object.keys(remote).forEach(function (k) { if (!seen[k]) delete remote[k]; });
    remoteList = Object.keys(remote).map(function (k) { return remote[k]; });
  }
  function others(dt) {
    var k = 1 - Math.pow(0.08, dt);
    for (var i = 0; i < remoteList.length; i++) {
      var r = remoteList[i], dx = r.tx - r.x, dy = r.ty - r.y;
      r.x += dx * k; r.y += dy * k;
      var sp = Math.hypot(dx, dy);
      if (sp > 0.15) { var da = Math.atan2(dy, dx) + Math.PI / 2 - r.ang; da = Math.atan2(Math.sin(da), Math.cos(da)); r.ang += da * (1 - Math.pow(0.01, dt)); }
      r.rot += dt * (28 + Math.min(sp, 20) * 2);
      r.alt = 1 + Math.sin(r.rot * 0.07) * 0.04;
    }
    return remoteList;
  }
  function presence() {
    var d = db(); if (!d || !me || !api) return;
    var p = api.pos(); if (!p || !isFinite(p.x) || !isFinite(p.y)) return;
    d.D.set(d.D.ref(d.db, 'exo/pres/' + me.id), {
      x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10, b: (api.biome() | 0) % 100 + 100 * (api.tow ? Math.min(9, api.tow() | 0) : 0), t: d.D.serverTimestamp(), // b = bioma + 100 x lo que lleva colgando
      n: me.name.slice(0, 24), p: (me.photo || '').slice(0, 500), c: myColor || COLORS[0], f: (api.factionName || '').slice(0, 24)
    }).catch(function () {});
  }
  function online() {
    var t = now(), out = [];
    Object.keys(players).forEach(function (k) { var p = players[k]; if (p && typeof p.t === 'number' && t - p.t < 45000) out.push({ id: k, x: p.x, y: p.y, b: (p.b | 0) % 100, n: p.n, p: p.p, c: p.c, f: p.f }); });
    return out;
  }

  // ---------- Enviar y comandos ----------
  function send() {
    var inp = $('chIn'), text = inp.value.replace(/\s+/g, ' ').trim();
    if (!text) return;
    inp.value = '';
    if (text.charAt(0) === '/') { command(text); return; }
    if (!me) { sys('Inicia sesión con Google en el menú principal para chatear.'); return; }
    var d = db(); if (!d) { sys('Sin conexión con el servidor.'); return; }
    var D = d.D, key = D.push(D.ref(d.db, 'exo/chat')).key, up = {};
    up['chat/' + key] = { u: me.id, n: me.name.slice(0, 24), m: text.slice(0, 200), t: D.serverTimestamp(), c: myColor || COLORS[0], p: (me.photo || '').slice(0, 500) };
    up['last/' + me.id] = D.serverTimestamp();
    D.update(D.ref(d.db, 'exo'), up).catch(function () { sys('Espera un momento antes de enviar otro mensaje.'); inp.value = text; });
  }
  function command(text) {
    var parts = text.slice(1).split(' '), cmd = norm(parts.shift()), arg = parts.join(' ');
    // la prueba de rendimiento es para todos; lo demás solo para la cuenta admin
    if (cmd === 'opt' || cmd === 'optimizar' || cmd === 'rendimiento') { setOpen(false); api && api.devTest(); return; }
    if (!admin) { sys('Comandos: /rendimiento (prueba de rendimiento).'); return; }
    if (cmd === 'mewtty') { setOpen(false); api && api.openDev(); return; }
    if (cmd === 'tp' || cmd === 'ir' || cmd === 'bioma') { goTo(arg); return; }
    if (cmd === 'jugadores' || cmd === 'online') {
      var on = online().filter(function (p) { return !me || p.id !== me.id; });
      sys(on.length ? 'En línea: ' + on.map(function (p) { return p.n + ' (' + biomeName(p.b) + ')'; }).join(', ') : 'No hay nadie en línea.');
      return;
    }
    if (cmd === 'aviso') { if (!arg.trim()) { sys('Escribe el aviso: /aviso texto (les llega a todos en la campana).'); return; } Base.postNews(arg.trim()); sys('Aviso enviado a la campana de todos.'); return; }
    if (cmd === 'biomas') { sys('Biomas: ' + root.ExorWorld.BIOMES.map(function (b) { return b.name; }).join(', ')); return; }
    if (cmd === 'opt' || cmd === 'optimizar') { setOpen(false); api && api.devTest(); return; }
    sys('Comandos: /Mewtty (menú), /tp bioma o jugador, /jugadores, /biomas, /aviso texto, /opt (buscar optimización).');
  }
  function biomeName(b) { var B = root.ExorWorld.BIOMES[(b | 0) % 100]; return B ? B.name : '?'; }
  function goTo(arg) {
    var a = norm(arg); if (!a) { sys('Escribe un bioma o un jugador: /tp Nivaria'); return; }
    var bs = root.ExorWorld.BIOMES, bi = -1;
    for (var i = 0; i < bs.length; i++) if (norm(bs[i].name).indexOf(a) >= 0 || norm(bs[i].id) === a) { bi = i; break; }
    if (bi >= 0) { api && api.toBiome(bi); return; }
    var pl = online().filter(function (p) { return (!me || p.id !== me.id) && norm(p.n).indexOf(a) >= 0; })[0];
    if (pl) { api && api.toPlayer(pl); return; }
    sys('No encontré ningún bioma ni jugador en línea llamado "' + arg + '".');
  }

  // ---------- Perfil ----------
  // Se abre en el juego (foto en el chat) y en el menú principal (tu nombre). Tu perfil muestra el color de tu
  // chat y la lista de jugadores; al tocar a uno ves su perfil y puedes volver al tuyo.
  function isOn(pl) { return !!(pl && typeof pl.t === 'number' && now() - pl.t < 45000); }
  function loadMine() {
    var d = db(); if (!d || !me) return Promise.resolve();
    return d.D.get(d.D.ref(d.db, 'exo/prof/' + me.id)).then(function (s) {
      var p = s.val() || {};
      if (validColor(p.c)) myColor = p.c;
      profiles[me.id] = { n: me.name, p: me.photo, c: myColor || (api && api.faction) || COLORS[0], f: (api && api.factionName) || p.f || '' };
    }).catch(function () {});
  }
  function loadPeople() {
    var d = db(); if (!d || !me) return Promise.resolve();
    var D = d.D, R = function (p) { return D.ref(d.db, p); };
    return Promise.all([
      D.get(R('exo/pres')).then(function (s) { var v = s.val() || {}; Object.keys(v).forEach(function (k) { players[k] = v[k]; }); }).catch(function () {}),
      D.get(D.query(R('exo/prof'), D.limitToLast(60))).then(function (s) { var v = s.val() || {}; Object.keys(v).forEach(function (k) { profiles[k] = v[k]; }); }).catch(function () {})
    ]);
  }
  function people() {
    var ids = {}, out = [];
    Object.keys(profiles).forEach(function (k) { ids[k] = 1; });
    Object.keys(players).forEach(function (k) { if (isOn(players[k])) ids[k] = 1; });
    Object.keys(ids).forEach(function (k) {
      if (me && k === me.id) return;
      var p = profiles[k] || {}, pl = players[k] || {};
      out.push({ id: k, n: p.n || pl.n || 'Jugador', p: p.p || pl.p, c: validColor(p.c) ? p.c : (validColor(pl.c) ? pl.c : COLORS[0]), on: isOn(players[k]) });
    });
    return out.sort(function (a, b) { return (b.on - a.on) || a.n.localeCompare(b.n); });
  }
  function showProfile(uid, back) {
    var pr = $('prof'), box = $('pfBody');
    var isMe = me && uid === me.id;
    function fill() {
      box.innerHTML = '';
      var pl = players[uid], p = isMe ? { n: me.name, p: me.photo, c: myColor, f: (api && api.factionName) || (profiles[uid] || {}).f } : (profiles[uid] || (pl ? { n: pl.n, p: pl.p, c: pl.c, f: pl.f } : { n: '…' }));
      var col = validColor(p.c) ? p.c : COLORS[0], on = isOn(pl);
      var top = el('div', 'pftop');
      top.appendChild(avatar(p.p, p.n, col, 64));
      var nb = el('div');
      var nm = el('div', 'pfname', p.n || 'Jugador'); nm.style.color = col; nb.appendChild(nm);
      if (p.f) nb.appendChild(el('div', 'pfsub', 'Facción: ' + p.f));
      nb.appendChild(el('div', 'pfsub', on ? 'En línea · ' + biomeName(pl.b) : (isMe ? 'Tú' : 'Desconectado')));
      top.appendChild(nb); box.appendChild(top);
      if (back) {
        var bk = el('button', 'sbtn', '‹ VOLVER A MI PERFIL');
        tap(bk, function () { showProfile(back); });
        box.appendChild(bk);
      }
      if (isMe) {
        box.appendChild(el('h4', 'sub', 'COLOR DE TU CHAT'));
        var sw = el('div', 'pfsw');
        COLORS.forEach(function (c) {
          var b = el('button', c === col ? 'on' : ''); b.style.background = c; b.setAttribute('aria-label', 'Color ' + c);
          tap(b, function () {
            myColor = c; profiles[me.id] = profiles[me.id] || {}; profiles[me.id].c = c;
            saveProfile(); presence(); fill(); renderLog();
          });
          sw.appendChild(b);
        });
        box.appendChild(sw);
        box.appendChild(el('h4', 'sub', 'JUGADORES'));
        var list = el('div', 'dchips'), ppl = people();
        if (!ppl.length) list.appendChild(el('div', 'pfsub', db() ? 'Todavía no hay otros jugadores.' : 'Inicia sesión para ver a los demás jugadores.'));
        ppl.forEach(function (q) {
          var c = el('button', 'dchip'); c.style.setProperty('--cc', q.c);
          if (q.on) c.appendChild(el('i', 'on'));
          c.appendChild(avatar(q.p, q.n, q.c, 20));
          c.appendChild(el('span', '', q.n));
          tap(c, function () { showProfile(q.id, me.id); });
          list.appendChild(c);
        });
        box.appendChild(list);
      } else if (admin && on && api) {
        var go = el('button', 'sbtn', 'IR A SU POSICIÓN');
        tap(go, function () { pr.classList.remove('on'); api && api.toPlayer({ id: uid, x: pl.x, y: pl.y, n: pl.n }); });
        box.appendChild(go);
      }
      box.scrollTop = 0;
    }
    fill();
    pr.classList.add('on');
    var d = db();
    if (!d) return;
    if (isMe) {
      (myColor ? Promise.resolve() : loadMine()).then(function () { return loadPeople(); }).then(function () { if (pr.classList.contains('on')) fill(); });
    } else {
      d.D.get(d.D.ref(d.db, 'exo/prof/' + uid)).then(function (s) { var v = s.val(); if (v) { profiles[uid] = v; if (pr.classList.contains('on')) fill(); renderLog(); } }).catch(function () {});
    }
  }
  function openMyProfile() { if (me) showProfile(me.id); }
  // Escape (teclado o mando) cierra el perfil antes que cualquier otra cosa.
  window.addEventListener('keydown', function (e) {
    if ((e.key === 'Escape' || e.key === 'Backspace') && $('prof') && $('prof').classList.contains('on') && document.activeElement !== $('chIn')) {
      $('prof').classList.remove('on'); e.preventDefault(); e.stopPropagation();
    }
  }, true);

  // ---------- Entrar y salir del juego ----------
  function attach(gameApi) {
    api = gameApi; ui();
    $('chat').classList.add('on');
    renderLog();
    if (me) connect();
    clearInterval(presT); lastPres = null; presT = setInterval(presTick, 500);
  }
  function onUser(u) {
    var was = me && me.id;
    me = u; admin = false;
    $('chMe').innerHTML = ''; if (me) $('chMe').appendChild(avatar(me.photo, me.name, myColor || COLORS[0], 26));
    $('chIn').placeholder = me ? 'Escribe un mensaje…' : 'Inicia sesión para chatear';
    if (!me) { unsub.forEach(function (f) { try { f(); } catch (e) {} }); unsub = []; return; }
    root.ExorAuth.isAdmin().then(function (v) { admin = v; document.body.classList.toggle('dev', v); });
    if (api && (me.id !== was || !unsub.length)) connect();
  }
  function detach() {
    clearInterval(presT);
    var d = db(); if (d && me) d.D.remove(d.D.ref(d.db, 'exo/pres/' + me.id)).catch(function () {});
    unsub.forEach(function (f) { try { f(); } catch (e) {} }); unsub = [];
    api = null; setOpen(false); remote = {}; remoteList = [];
    $('chat').classList.remove('on'); $('prof').classList.remove('on');
  }
  function typing() { var a = document.activeElement; return !!(a && a.id === 'chIn'); }
  function openChat(pre) { setOpen(true, true); if (pre) $('chIn').value = pre; }

  // ---------- Base del jugador y árboles talados ----------
  // exo/base/<uid>: el estado de tu base (texto JSON; lo escribes tú y lo ven los que están cerca). exo/core/<uid>: dónde está tu núcleo (lo ven todos).
  // exo/cut/<chunk>/<casilla>: árboles talados (los ven todos: el mundo es uno solo).
  var myZ = '', coresOut = null, coresMe = null, coresVal = {}, coreUnsub = null, baseWatch = new Set(), cutWatch = new Map(), cutCb = null, reqUnsub = null, ansUnsub = null;
  function bref(p) { var d = db(); return d ? d.D.ref(d.db, p) : null; }
  var Base = {
    uid: function () { return me && db() ? me.id : null; },
    load: function (cb) {
      var d = db(); if (!d || !me) { cb(null, 'local'); return; }
      d.D.get(bref('exo/base/' + me.id)).then(function (s) { var v = s.val(); cb(v && typeof v.s === 'string' ? v.s : '', 'net'); }, function () { cb(null, 'error'); });
    },
    save: function (str, cb) { var d = db(); if (!d || !me) { if (cb) cb(false); return; } d.D.set(bref('exo/base/' + me.id), { s: str, t: d.D.serverTimestamp() }).then(function () { if (cb) cb(true); }, function () { if (cb) cb(false); }); },
    // la base de otro jugador, en vivo (solo para mirarla); devuelve cómo dejar de escucharla
    watchBase: function (uid, cb) {
      var d = db(); if (!d || !me || !/^[A-Za-z0-9]{6,64}$/.test(uid)) return null;
      var off = d.D.onValue(bref('exo/base/' + uid), function (s) { var v = s.val(); cb(v && typeof v.s === 'string' ? v.s : ''); }, function () { cb(''); });
      baseWatch.add(off); return function () { baseWatch.delete(off); try { off(); } catch (e) {} };
    },
    // la temporada del mundo: exo/world { sn: número de temporada, seed: semilla del planeta }
    world: function (cb) {
      var d = db(); if (!d) { cb(null); return; }
      d.D.get(bref('exo/world')).then(function (s) { var v = s.val(); cb(v && typeof v.seed === 'number' ? { sn: v.sn | 0, seed: v.seed | 0 } : { sn: 0, seed: 0 }); }, function () { cb(null); });
    },
    watchWorld: function (cb) {
      var d = db(); if (!d) return null;
      return d.D.onValue(bref('exo/world'), function (s) { var v = s.val(); if (v && typeof v.seed === 'number') cb({ sn: v.sn | 0, seed: v.seed | 0 }); }, function () {});
    },
    // WIPE (solo admin): planeta nuevo para todos; se borran bases, núcleos, árboles talados y solicitudes. El HQ no se toca.
    wipe: function (cb) {
      var d = db(); if (!d || !me || !admin) { cb && cb('Solo la cuenta de administrador puede hacer un WIPE.'); return; }
      d.D.get(bref('exo/world')).then(function (s) {
        var v = s.val() || {}, sn = (v.sn | 0) + 1, seed = 1 + Math.floor(Math.random() * 2000000000);
        var up = {}; up['exo/world'] = { sn: sn, seed: seed, t: d.D.serverTimestamp() };
        ['base', 'core', 'cut', 'req', 'ans', 'exp'].forEach(function (k) { up['exo/' + k] = null; });
        return d.D.update(d.D.ref(d.db), up).then(function () {
          d.D.push(bref('exo/news'), { m: '¡Mundo nuevo! Empezó la temporada ' + (sn + 1) + ': todos aparecen en un planeta nuevo. Tu HQ y lo que guardaste ahí siguen intactos.', t: d.D.serverTimestamp() }).catch(function () {});
          cb && cb(null, sn);
        });
      }).catch(function (e) { cb && cb('No se pudo hacer el WIPE: ' + (e && e.message ? e.message.slice(0, 120) : e) + '. Revisa que las reglas nuevas estén pegadas.'); });
    },
    setCore: function (c, fi, j) {
      var d = db(); if (!d || !me) return;
      if (c) { var v = { x: +c.x.toFixed(2), y: +c.y.toFixed(2), f: fi | 0 }; if (j && j.length) v.j = j.join(',').slice(0, 400); d.D.set(bref('exo/core/' + me.id), v).then(function () { if (myZ) d.D.set(bref('exo/core/' + me.id + '/z'), myZ).catch(function () {}); }).catch(function () {}); }
      else d.D.remove(bref('exo/core/' + me.id)).catch(function () {});
    },
    // faros y núcleos portátiles de tu zona ("x,y,r[,1]" separados por ;): así todos ven tu zona entera aunque no estés conectado
    // (va aparte del núcleo: si las reglas todavía no lo permiten, solo falla esto y el núcleo se guarda igual)
    setZoneSrc: function (z) {
      z = String(z || ''); if (z.length > 200) { z = z.slice(0, 201); z = z.slice(0, Math.max(0, z.lastIndexOf(';'))); } if (z === myZ) return; myZ = z; // V0.7.27: se corta entre fuentes, nunca a la mitad de una
      var d = db(); if (!d || !me) return;
      if (z) d.D.set(bref('exo/core/' + me.id + '/z'), z).catch(function () {}); else d.D.remove(bref('exo/core/' + me.id + '/z')).catch(function () {});
    },
    cores: function () {
      var d = db(); if (!d || !me) return [];
      if (!coreUnsub) coreUnsub = d.D.onValue(bref('exo/core'), function (s) { coresVal = s.val() || {}; coresOut = null; }, function () {});
      if (coresOut && coresMe === me.id) return coresOut; var out = [];
      Object.keys(coresVal).forEach(function (k) { var c = coresVal[k]; if (!(k !== me.id && c && typeof c.x === 'number' && typeof c.y === 'number')) return; var zs = []; if (typeof c.z === 'string') c.z.split(';').slice(0, 8).forEach(function (e) { var a = e.split(',').map(Number); if (a.length >= 3 && isFinite(a[0]) && isFinite(a[1]) && a[2] > 0) zs.push({ x: a[0], y: a[1], r: Math.min(80, a[2]), w: a[3] === 1 }); });
        out.push({ id: k, x: c.x, y: c.y, f: c.f | 0, j: typeof c.j === 'string' ? c.j.split(',') : [], z: zs, zk: typeof c.z === 'string' ? c.z : '' }); });
      coresOut = out; coresMe = me.id; return out;
    },
    // exploración de la facción (V0.7.25): exo/exp/<facción>/<i_j> = true por cada casilla de 64 x 64 que alguien de la facción vio
    explore: function (fi, k) { var d = db(); if (!d || !me || !/^-?\d{1,5}_-?\d{1,5}$/.test(k)) return; d.D.set(bref('exo/exp/' + (fi | 0) + '/' + k), true).catch(function () {}); },
    explored: function (fi, cb) { var d = db(); if (!d || !me) return null; return d.D.onValue(bref('exo/exp/' + (fi | 0)), function (s) { cb(Object.keys(s.val() || {})); }, function () {}); },
    profileOf: function (id, cb) { if (profiles[id]) { cb(profiles[id]); return; } var d = db(); if (!d || !me) { cb(null); return; } d.D.get(d.D.ref(d.db, 'exo/prof/' + id)).then(function (s) { var v = s.val(); if (v) profiles[id] = v; cb(v || null); }).catch(function () { cb(null); }); },
    myPhoto: function () { return me ? me.photo || '' : ''; },
    cut: function (tx, ty) {
      var d = db(); if (!d || !me) return;
      var ck = Math.floor(tx / 32) + '_' + Math.floor(ty / 32);
      d.D.set(bref('exo/cut/' + ck + '/' + tx + '_' + ty), true).catch(function () {});
    },
    // escuchar los árboles talados de los chunks cercanos (se llama al cambiar de chunk)
    watch: function (keys, cb) {
      cutCb = cb;
      var d = db(); if (!d || !me) return;
      var want = {}; keys.forEach(function (k) { want[k] = 1; });
      cutWatch.forEach(function (off, k) { if (!want[k]) { try { off(); } catch (e) {} cutWatch.delete(k); } });
      keys.forEach(function (k) {
        if (cutWatch.has(k)) return;
        cutWatch.set(k, d.D.onChildAdded(bref('exo/cut/' + k), function (s) { var m = /^(-?\d+)_(-?\d+)$/.exec(s.key); if (m && cutCb) cutCb(+m[1], +m[2]); }, function () {}));
      });
    },
    // juntar bases: solicitudes (exo/req/<para>/<de>) y respuestas (exo/ans/<para>/<de>)
    me: function () { return me ? { id: me.id, name: me.name } : null; },
    nameOf: function (id) { var p = players[id] || profiles[id]; return p && p.n ? p.n : 'otro jugador'; },
    request: function (to, x, y, fname) {
      var d = db(); if (!d || !me) return;
      d.D.set(bref('exo/req/' + to + '/' + me.id), { n: me.name.slice(0, 24), f: (fname || '').slice(0, 24), x: +x.toFixed(2), y: +y.toFixed(2), t: d.D.serverTimestamp() }).catch(function () {});
    },
    cancelRequest: function (to) { var d = db(); if (d && me) d.D.remove(bref('exo/req/' + to + '/' + me.id)).catch(function () {}); },
    answer: function (from, ok) {
      var d = db(); if (!d || !me) return;
      d.D.set(bref('exo/ans/' + from + '/' + me.id), { ok: !!ok, t: d.D.serverTimestamp() }).catch(function () {});
      d.D.remove(bref('exo/req/' + me.id + '/' + from)).catch(function () {});
      Base.notify(from, 'join', me.name.slice(0, 24) + (ok ? ' aceptó juntar sus bases.' : ' no aceptó juntar sus bases.'));
    },
    clearAnswer: function (from) { var d = db(); if (d && me) d.D.remove(bref('exo/ans/' + me.id + '/' + from)).catch(function () {}); },
    watchJoin: function (onReq, onAns) {
      var d = db(); if (!d || !me) return;
      if (reqUnsub) return;
      reqUnsub = d.D.onValue(bref('exo/req/' + me.id), function (s) { onReq(s.val() || {}); }, function () {});
      ansUnsub = d.D.onValue(bref('exo/ans/' + me.id), function (s) { onAns(s.val() || {}); }, function () {});
    },
    serverNow: function () { return now(); },
    online: function (id) { return isOn(players[id]); },
    // HQ espacial: exo/hq/<uid> { s: texto JSON, t } (solo tú lo lees y escribes)
    hqLoad: function (cb) {
      var d = db(); if (!d || !me) { cb(null); return; }
      d.D.get(bref('exo/hq/' + me.id)).then(function (s) { var v = s.val(); cb(v && typeof v.s === 'string' ? v.s : ''); }, function () { cb(null); });
    },
    hqSave: function (str) { var d = db(); if (!d || !me) return; d.D.set(bref('exo/hq/' + me.id), { s: str.slice(0, 8000), t: d.D.serverTimestamp() }).catch(function () {}); },
    // mercado entre jugadores: exo/mkt/<id> { u, n, k, q, p, t, b?, bt? } (lo ven todos; solo el dueño publica o cancela, se compra una sola vez)
    // y el buzón exo/mail/<uid>/<id de la oferta> { e, f, o, t } con lo que te pagaron (se escribe junto con la compra, en un solo paso)
    mktWatch: function (cb) { var d = db(); if (!d || !me) return function () {}; var off = d.D.onValue(d.D.query(bref('exo/mkt'), d.D.orderByChild('t'), d.D.limitToLast(200)), function (s) { cb(s.val() || {}); }, function () { cb({}); }); return function () { try { off(); } catch (e) {} }; },
    mktPut: function (o) { var d = db(); if (!d || !me) return Promise.reject(); return d.D.push(bref('exo/mkt'), { u: me.id, n: (me.name || 'Jugador').slice(0, 24), k: String(o.k).slice(0, 12), q: o.q | 0, p: o.p | 0, t: d.D.serverTimestamp() }); },
    mktDel: function (id) { var d = db(); if (!d || !me) return Promise.reject(); return d.D.remove(bref('exo/mkt/' + id)); },
    mktBuy: function (o, pay) { var d = db(); if (!d || !me) return Promise.reject(); var up = {}; up['exo/mkt/' + o.id + '/b'] = me.id; up['exo/mkt/' + o.id + '/bt'] = d.D.serverTimestamp(); up['exo/mail/' + o.u + '/' + o.id] = { e: pay | 0, f: me.id, o: o.id, t: d.D.serverTimestamp() }; return d.D.update(d.D.ref(d.db), up); },
    mailWatch: function (cb) { var d = db(); if (!d || !me) return function () {}; var off = d.D.onValue(bref('exo/mail/' + me.id), function (s) { cb(s.val() || {}); }, function () {}); return function () { try { off(); } catch (e) {} }; },
    mailTake: function (id) { var d = db(); if (!d || !me) return Promise.reject(); return d.D.remove(bref('exo/mail/' + me.id + '/' + id)); },
    // notificaciones: exo/news (las escriben los admins, las leen todos) y exo/notif/<uid> (avisos para ti)
    watchNotif: function (cb) {
      var d = db(); if (!d || !me) return function () {};
      var news = {}, mine = {}, fire = function () { cb(news, mine); };
      var a = d.D.onValue(d.D.query(bref('exo/news'), d.D.limitToLast(20)), function (s) { news = s.val() || {}; fire(); }, function () {});
      var b = d.D.onValue(d.D.query(bref('exo/notif/' + me.id), d.D.limitToLast(30)), function (s) { mine = s.val() || {}; fire(); }, function () {});
      return function () { try { a(); b(); } catch (e) {} };
    },
    notify: function (to, kind, msg) { var d = db(); if (!d || !me) return; d.D.push(bref('exo/notif/' + to), { k: kind, m: String(msg).slice(0, 200), f: me.id, t: d.D.serverTimestamp() }).catch(function () {}); },
    delNotif: function (id) { var d = db(); if (d && me) d.D.remove(bref('exo/notif/' + me.id + '/' + id)).catch(function () {}); },
    // regalos de materiales: solo los admins escriben exo/gift/<uid>; el dueño los lee, los suma y los borra (llegan aunque esté desconectado)
    gift: function (to, res, n, cb) {
      var d = db(); if (!d || !me) { cb && cb('Sin conexión.'); return; } if (!admin) { cb && cb('Solo para admins.'); return; }
      d.D.push(bref('exo/gift/' + to), { r: String(res).slice(0, 12), n: Math.max(1, Math.min(100000, n | 0)), f: me.id, t: d.D.serverTimestamp() }).then(function () { cb && cb(''); }, function (e) { cb && cb('No se pudo enviar (¿pegaste las reglas nuevas?).'); });
    },
    watchGift: function (cb) {
      var d = db(); if (!d || !me) return function () {};
      var off = d.D.onValue(bref('exo/gift/' + me.id), function (s) { var v = s.val() || {}; Object.keys(v).forEach(function (k) { cb(v[k], k); }); }, function () {});
      return function () { try { off(); } catch (e) {} };
    },
    delGift: function (k) { var d = db(); if (d && me) d.D.remove(bref('exo/gift/' + me.id + '/' + k)).catch(function () {}); },
    postNews: function (msg) { var d = db(); if (!d || !me || !admin) return; d.D.push(bref('exo/news'), { m: String(msg).slice(0, 300), t: d.D.serverTimestamp() }).catch(function () {}); },
    stop: function () { baseWatch.forEach(function (off) { try { off(); } catch (e) {} }); baseWatch.clear(); if (reqUnsub) { try { reqUnsub(); ansUnsub(); } catch (e) {} reqUnsub = ansUnsub = null; } cutWatch.forEach(function (off) { try { off(); } catch (e) {} }); cutWatch.clear(); if (coreUnsub) { try { coreUnsub(); } catch (e) {} coreUnsub = null; } coresVal = {}; }
  };

  root.ExorNet = { base: Base, _init: ui, attach: attach, detach: detach, typing: typing, openChat: openChat, openMyProfile: openMyProfile, others: others, myFaction: function () { return api ? facIndex(api.factionName) : 0; }, showProfile: function (id) { showProfile(id); }, serverNow: function () { return now(); }, online: online, people: function () { return people(); }, isAdmin: function () { return admin; }, sys: sys, biomeName: biomeName };
})(window);
(function () { function go() { try { window.ExorNet && window.ExorNet._init && window.ExorNet._init(); } catch (e) {} } if (document.readyState !== 'loading') go(); else document.addEventListener('DOMContentLoaded', go); })();

;(function (r) { (r.__EXV = r.__EXV || {})['net.js'] = '0.7.29.3'; /*EXV*/ })(typeof window !== 'undefined' ? window : globalThis);
