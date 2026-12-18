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
    var list = open ? msgs.slice(-60) : msgs.slice(-4);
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
    unsub.push(D.onValue(R('exo/pres'), function (s) { players = s.val() || {}; if (api && api.onPlayers) api.onPlayers(); }));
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
    d.D.set(d.D.ref(d.db, 'exo/prof/' + me.id), { n: me.name.slice(0, 24), p: (me.photo || '').slice(0, 500), c: myColor || COLORS[0], f: (api && api.factionName || '').slice(0, 24) }).catch(function () {});
  }
  function presence() {
    var d = db(); if (!d || !me || !api) return;
    var p = api.pos();
    d.D.set(d.D.ref(d.db, 'exo/pres/' + me.id), {
      x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10, b: api.biome() | 0, t: d.D.serverTimestamp(),
      n: me.name.slice(0, 24), p: (me.photo || '').slice(0, 500), c: myColor || COLORS[0], f: (api.factionName || '').slice(0, 24)
    }).catch(function () {});
  }
  function online() {
    var t = now(), out = [];
    Object.keys(players).forEach(function (k) { var p = players[k]; if (p && typeof p.t === 'number' && t - p.t < 45000) out.push({ id: k, x: p.x, y: p.y, b: p.b, n: p.n, p: p.p, c: p.c, f: p.f }); });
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
    if (!admin) { sys('Ese comando no existe.'); return; }
    if (cmd === 'mewtty') { setOpen(false); api && api.openDev(); return; }
    if (cmd === 'tp' || cmd === 'ir' || cmd === 'bioma') { goTo(arg); return; }
    if (cmd === 'jugadores' || cmd === 'online') {
      var on = online().filter(function (p) { return !me || p.id !== me.id; });
      sys(on.length ? 'En línea: ' + on.map(function (p) { return p.n + ' (' + biomeName(p.b) + ')'; }).join(', ') : 'No hay nadie en línea.');
      return;
    }
    if (cmd === 'biomas') { sys('Biomas: ' + root.ExorWorld.BIOMES.map(function (b) { return b.name; }).join(', ')); return; }
    if (cmd === 'opt' || cmd === 'optimizar') { setOpen(false); api && api.devTest(); return; }
    sys('Comandos: /Mewtty (menú), /tp bioma o jugador, /jugadores, /biomas, /opt (buscar optimización).');
  }
  function biomeName(b) { var B = root.ExorWorld.BIOMES[b | 0]; return B ? B.name : '?'; }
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
  function showProfile(uid) {
    var pr = $('prof'), box = $('pfBody'); box.innerHTML = '';
    var pl = players[uid], isMe = me && uid === me.id;
    function fill(p) {
      box.innerHTML = '';
      var col = validColor(p.c) ? p.c : COLORS[0];
      var top = el('div', 'pftop');
      top.appendChild(avatar(p.p, p.n, col, 64));
      var nb = el('div');
      var nm = el('div', 'pfname', p.n || 'Jugador'); nm.style.color = col; nb.appendChild(nm);
      if (p.f) nb.appendChild(el('div', 'pfsub', 'Facción: ' + p.f));
      var on = pl && typeof pl.t === 'number' && now() - pl.t < 45000;
      nb.appendChild(el('div', 'pfsub', on ? 'En línea · ' + biomeName(pl.b) : (isMe ? 'Tú' : 'Desconectado')));
      top.appendChild(nb); box.appendChild(top);
      if (isMe) {
        box.appendChild(el('h4', 'sub', 'COLOR DE TU CHAT'));
        var sw = el('div', 'pfsw');
        COLORS.forEach(function (c) {
          var b = el('button', c === col ? 'on' : ''); b.style.background = c; b.setAttribute('aria-label', 'Color ' + c);
          tap(b, function () {
            myColor = c; profiles[me.id] = profiles[me.id] || {}; profiles[me.id].c = c;
            saveProfile(); presence(); fill({ n: p.n, p: p.p, f: p.f, c: c }); renderLog();
          });
          sw.appendChild(b);
        });
        box.appendChild(sw);
      } else if (admin && on) {
        var go = el('button', 'sbtn', 'IR A SU POSICIÓN');
        tap(go, function () { pr.classList.remove('on'); api && api.toPlayer({ id: uid, x: pl.x, y: pl.y, n: pl.n }); });
        box.appendChild(go);
      }
    }
    var base = profiles[uid] || (pl ? { n: pl.n, p: pl.p, c: pl.c, f: pl.f } : null);
    if (isMe) base = { n: me.name, p: me.photo, c: myColor, f: api ? api.factionName : '' };
    fill(base || { n: '…' });
    pr.classList.add('on');
    var d = db();
    if (d && !isMe) d.D.get(d.D.ref(d.db, 'exo/prof/' + uid)).then(function (s) { var v = s.val(); if (v) { profiles[uid] = v; fill(v); renderLog(); } }).catch(function () {});
  }

  // ---------- Entrar y salir del juego ----------
  function attach(gameApi) {
    api = gameApi; ui();
    $('chat').classList.add('on');
    renderLog();
    if (me) connect();
    clearInterval(presT); presT = setInterval(presence, 2500);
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
    api = null; setOpen(false);
    $('chat').classList.remove('on'); $('prof').classList.remove('on');
  }
  function typing() { var a = document.activeElement; return !!(a && a.id === 'chIn'); }
  function openChat(pre) { setOpen(true, true); if (pre) $('chIn').value = pre; }

  root.ExorNet = { _init: ui, attach: attach, detach: detach, typing: typing, openChat: openChat, online: online, isAdmin: function () { return admin; }, sys: sys, biomeName: biomeName };
})(window);
(function () { function go() { try { window.ExorNet && window.ExorNet._init && window.ExorNet._init(); } catch (e) {} } if (document.readyState !== 'loading') go(); else document.addEventListener('DOMContentLoaded', go); })();
