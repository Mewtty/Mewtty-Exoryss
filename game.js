// Exploración del mundo: un dron de tu facción recorre el planeta. El mundo se genera por chunks
// alrededor tuyo mientras avanzas.
(function (root) {
  'use strict';
  var WORLD_SEED = 1337;
  var SPEED = 9, TURBO = 22; // casillas por segundo

  function create(o) {
    var gl = o.gl, $ = function (id) { return document.getElementById(id); };
    var touch = o.touch, Net = root.ExorNet || null;
    // la semilla del planeta cambia con cada WIPE (temporada); la temporada 1 usa la de siempre
    var SEED = o.world && o.world.seed ? o.world.seed : WORLD_SEED, SEASON = o.world ? o.world.sn | 0 : 0;
    // V0.3.15: qué versión del suelo HD es más rápida en este teléfono (se mide una vez y se recuerda)
    var nzKey = (function () { var g = '?'; try { var e = gl.getExtension('WEBGL_debug_renderer_info'); if (e) g = String(gl.getParameter(e.UNMASKED_RENDERER_WEBGL)); } catch (er) {} return g + '|' + o.quality; })();
    var nzSaved = null; try { nzSaved = JSON.parse(localStorage.getItem('exoryss_nz1') || 'null'); if (!nzSaved || nzSaved.k !== nzKey) nzSaved = null; } catch (er) { nzSaved = null; }
    var R = root.ExorRender.create(gl, {
      noise: nzSaved ? nzSaved.m : undefined,
      seed: SEED, faction: o.faction.color,
      // alta: cada chunk en 4 piezas de 512 (más nítido); media: 1 pieza de 512; baja: 1 de 256
      tile: o.quality === 'baja' ? 256 : 512,
      sub: o.quality === 'alta' ? 2 : 1,
      hiCap: o.quality === 'alta' ? (touch ? 16 : 28) : o.quality === 'media' ? 28 : 40,
      tilesPerFrame: touch ? 1 : 2,
      touch: touch,
      // BAJA: menos pasto, sin sombras de árboles y rocas, el suelo HD en franjas aún más chicas
      low: o.quality === 'baja',
      // la generación del mundo corre en un hilo aparte (no traba el juego)
      workerUrl: (function () { var sc = document.querySelector('script[src*="worldgen.js"]'); var q = sc ? (sc.getAttribute('src').split('?')[1] || '') : ''; return 'genworker.js' + (q ? '?' + q : ''); })()
    });
    var fx = o.fx || {};
    var DAY_LEN = 720; // segundos por día completo
    // La hora del mapa sale del reloj del servidor: es la misma para todos los jugadores.
    function worldDay() { var t = Net && Net.serverNow ? Net.serverNow() : Date.now(); return ((t / 1000 / DAY_LEN) + 0.30) % 1; }
    var dayT = worldDay();
    // Clima y temperatura de cada bioma (lo mismo que se ve en pantalla)
    var CLIMA = { velun: ['Brisa marina', 16, 3], nivaria: ['Nevando', -11, 4], cryhalis: ['Ventisca', -27, 3], velmora: ['Despejado', 3, 5],
      verdalis: ['Despejado', 19, 6], sylvaren: ['Despejado', 16, 5], mirelos: ['Llovizna', 21, 3], ocreth: ['Soleado', 30, 8],
      askaran: ['Tormenta de arena', 41, 12], ferrumbra: ['Calor seco', 36, 10], thalumbra: ['Lluvia', 29, 3], kharnak: ['Viento frío', -4, 5],
      pyraxis: ['Lluvia de ceniza', 47, 4], lumivar: ['Destellos', 11, 4] };
    var climaTxt = '', horaTxt = '', coordTxt = '';
    function hudClima(biome) {
      var b = BIOMES[biome], c = (b && CLIMA[b.id]) || ['Despejado', 15, 5];
      var mins = Math.floor(dayT * 1440), hh = Math.floor(mins / 60), mm = mins % 60;
      var hs = (hh < 10 ? '0' : '') + hh + ':' + (mm < 10 ? '0' : '') + mm;
      // más calor a media tarde, más frío al amanecer
      var temp = Math.round(c[1] + c[2] * Math.sin((dayT - 0.375) * Math.PI * 2));
      var night = dayT < 0.23 || dayT > 0.80, wl = c[0] === 'Soleado' && night ? 'Despejado' : c[0];
      var ct = wl + ' · ' + (temp < 0 ? '−' + (-temp) : temp) + ' °C';
      if (hs !== horaTxt) { horaTxt = hs; $('gHora').textContent = hs; $('gHora').classList.toggle('noche', night); }
      if (ct !== climaTxt) { climaTxt = ct; $('gClima').textContent = ct; }
    }
    var world = R.world, BIOMES = root.ExorWorld.BIOMES, CS = root.ExorWorld.CS;
    // tu base: núcleo, zona de construcción, talar, sonda y máquinas (base.js)
    var facI = Math.max(0, (root.ExorFactions || []).findIndex(function (f) { return f.id === o.faction.id; }));
    var base = root.ExorBase ? root.ExorBase.create({ teleport: function (x, y, l) { teleport(x, y, l); }, R: R, world: world, color: o.faction.color, fi: facI, net: Net, audio: o.audio, q: o.quality, season: SEASON }) : null;

    var pos = null;
    var saved = (o.load('pos', '') || '').split(',');
    if (saved.length === 3 && +saved[2] === SEED && isFinite(+saved[0]) && isFinite(+saved[1])) pos = { x: +saved[0], y: +saved[1] };
    if (!pos) pos = world.findSpawn();
    var lostPos = saved.length === 3 && +saved[2] === SEED && !(isFinite(+saved[0]) && isFinite(+saved[1]) && saved[0] !== '' && saved[1] !== '');
    var goodPos = { x: pos.x, y: pos.y };
    var cam = { x: pos.x, y: pos.y };
    var vel = { x: 0, y: 0 }, ang = 0, rot = 0, time = 0;
    var zoom = 0, zoomT = 0; // píxeles CSS por casilla
    var running = false, paused = false, landed = false, landT = 0, landWait = 0;
    var keys = {}, padTurbo = false, padMove = { x: 0, y: 0 }, touchTurbo = false;
    var joy = { id: null, ox: 0, oy: 0, x: 0, y: 0 };
    var pointers = new Map(), pinch = null;

    function zoomLimits(Wc, Hc) {
      return [Math.max(10, Wc / 110, Hc / 90), 64];
    }
    // con la cámara casi al máximo de cerca, tu dron se ve casi transparente (así se ve lo que hay debajo)
    function droneAlpha(Wc, Hc) { var l = zoomLimits(Wc, Hc), t = Math.max(0, Math.min(1, (zoom - l[1] * 0.72) / (l[1] * 0.26))); return 1 - 0.82 * t * t * (3 - 2 * t); }
    function clampZoom(z, Wc, Hc) { var l = zoomLimits(Wc, Hc); return Math.min(l[1], Math.max(l[0], z)); }

    // ---------- Entrada ----------
    function onKey(e, down) {
      if (!running) return;
      if (Net && Net.typing()) return;
      var k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if (!down && k === ' ' && base && base.turHold) base.turHold(false);
      if (down && !paused && landed && k === ' ' && base && base.turFire && base.turFire()) { if (base.turHold) base.turHold(true); e.preventDefault(); return; } // espacio: dispara la torreta que manejas
      if (down && !paused && landed && (k === 'Enter' || k === 't' || k === '/')) { if (Net) { keys = {}; Net.openChat(k === '/' ? '/' : ''); e.preventDefault(); } return; }
      if (down) {
        if (k === 'Escape' || (k === 'p' && !paused)) { togglePause(); e.preventDefault(); return; }
        if (paused) {
          if (k === 'Enter' || k === ' ') { var a = document.activeElement; if (a && a.closest && a.closest('#gPause, #gDev')) a.click(); else togglePause(); e.preventDefault(); }
          if (k === 'ArrowUp' || k === 'ArrowDown' || k === 'w' || k === 's' || k === 'Tab') { cyclePause(); e.preventDefault(); }
          return;
        }
        if (k === 'm') { toggleBig(); return; }
        if (k === 'v' && base && base.dump) { base.dump(); return; }
        if (base && (k === '1' || k === '2' || k === '3')) { base.setMode(k === '1' ? 'vista' : k === '2' ? 'construir' : 'comando'); return; }
        if (k === 'q' || k === '-' || k === '_') zoomBy(1 / 1.25);
        if (k === 'e' || k === '+' || k === '=') zoomBy(1.25);
      }
      keys[k] = down;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ', 'Tab'].indexOf(k) >= 0) e.preventDefault();
    }
    function kd(e) { onKey(e, true); }
    function ku(e) { onKey(e, false); }
    function zoomBy(f) { zoomT = clampZoom(zoomT * f, innerWidth, innerHeight); }

    var tl = $('gtouch');
    // un toque corto (sin arrastrar) en modo CONSTRUIR o COMANDO actúa sobre el mundo
    var taps = new Map();
    function worldAt(cx, cy) { return { x: cam.x + (cx - innerWidth / 2) / zoom, y: cam.y + (cy - innerHeight / 2) / zoom }; }
    function tdown(e) {
      o.audio.start();
      taps.set(e.pointerId, { x: e.clientX, y: e.clientY, t: performance.now(), ok: pointers.size === 0 });
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      try { tl.setPointerCapture(e.pointerId); } catch (er) {}
      if (pointers.size === 2) {
        var p = Array.from(pointers.values());
        pinch = { d: Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y), z: zoomT };
        joy.id = null; showJoy(false);
        return;
      }
      // alargar un muro: se toma el punto del extremo y se arrastra (el muro fantasma lo sigue)
      if (base && base.wantsDrag && pointers.size === 1 && !drag) { var wa = worldAt(e.clientX, e.clientY); if (base.wantsDrag(wa)) { drag = { id: e.pointerId }; taps.delete(e.pointerId); base.drag(wa, false); return; } }
      if (e.pointerType !== 'mouse' && joy.id === null) {
        joy.id = e.pointerId; joy.ox = e.clientX; joy.oy = e.clientY; joy.x = 0; joy.y = 0; showJoy(true);
      }
      // BORRAR: mantener apretado sin moverse = empezar a marcar un cuadrado
      clearTimeout(holdT); rect = null; paintP = null;
      // CINTA: mantener apretado sin moverse = empezar a pintar una línea de cintas (como en Mindustry)
      if (base && base.wantsPaint && base.wantsPaint() && pointers.size === 1) {
        var ppid = e.pointerId, psx = e.clientX, psy = e.clientY;
        holdT = setTimeout(function () {
          var p = pointers.get(ppid); if (!p || Math.hypot(p.x - psx, p.y - psy) > 14 || pointers.size !== 1) return;
          paintP = { id: ppid }; taps.delete(ppid);
          if (joy.id === ppid) { joy.id = null; joy.x = joy.y = 0; showJoy(false); }
          base.paint(worldAt(psx, psy), 'start'); if (navigator.vibrate) try { navigator.vibrate(15); } catch (er) {}
        }, 300);
      } else if (base && base.wantsRect && base.wantsRect() && pointers.size === 1) {
        var pid = e.pointerId, sx = e.clientX, sy = e.clientY;
        holdT = setTimeout(function () {
          var p = pointers.get(pid); if (!p || Math.hypot(p.x - sx, p.y - sy) > 14 || pointers.size !== 1) return;
          rect = { id: pid, a: worldAt(sx, sy) }; taps.delete(pid);
          if (joy.id === pid) { joy.id = null; joy.x = joy.y = 0; showJoy(false); }
          base.rect(rect.a, rect.a, false); if (navigator.vibrate) try { navigator.vibrate(15); } catch (er) {}
        }, 380);
      }
    }
    var holdT = 0, rect = null, drag = null, paintP = null;
    function tmove(e) {
      if (!pointers.has(e.pointerId)) return;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pinch && pointers.size >= 2) {
        var p = Array.from(pointers.values());
        var d = Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y);
        zoomT = clampZoom(pinch.z * d / Math.max(pinch.d, 1), innerWidth, innerHeight);
        return;
      }
      if (rect && e.pointerId === rect.id) { base.rect(rect.a, worldAt(e.clientX, e.clientY), false); return; }
      if (paintP && e.pointerId === paintP.id) { base.paint(worldAt(e.clientX, e.clientY), 'move'); return; }
      if (drag && e.pointerId === drag.id) { base.drag(worldAt(e.clientX, e.clientY), false); return; }
      if (e.pointerId === joy.id) {
        var dx = e.clientX - joy.ox, dy = e.clientY - joy.oy, L = Math.hypot(dx, dy), max = 56;
        if (L > max) { dx *= max / L; dy *= max / L; L = max; } // el centro queda donde tocaste (no se arrastra con el dedo)
        joy.x = dx / max; joy.y = dy / max;
        placeJoy();
      }
    }
    function tup(e) {
      clearTimeout(holdT);
      if (drag && e.pointerId === drag.id) { base.drag(worldAt(e.clientX, e.clientY), e.type === 'pointerup' ? 'up' : 'cancel'); drag = null; pointers.delete(e.pointerId); if (pointers.size < 2) pinch = null; return; }
      if (paintP && e.pointerId === paintP.id) { base.paint(worldAt(e.clientX, e.clientY), 'end'); paintP = null; pointers.delete(e.pointerId); if (pointers.size < 2) pinch = null; return; }
      if (rect && e.pointerId === rect.id) { base.rect(rect.a, worldAt(e.clientX, e.clientY), e.type === 'pointerup'); if (e.type !== 'pointerup') base.rect(null, null, false); rect = null; pointers.delete(e.pointerId); if (pointers.size < 2) pinch = null; return; }
      var tp = taps.get(e.pointerId); taps.delete(e.pointerId);
      if (tp && tp.ok && e.type === 'pointerup' && base && landed && !paused && !bigOn && performance.now() - tp.t < 350 && Math.hypot(e.clientX - tp.x, e.clientY - tp.y) < 14 && pointers.size <= 1) {
        var w = worldAt(e.clientX, e.clientY); base.tap(w.x, w.y);
      }
      pointers.delete(e.pointerId);
      if (pointers.size < 2) pinch = null;
      if (e.pointerId === joy.id) { joy.id = null; joy.x = joy.y = 0; showJoy(false); }
    }
    function wheel(e) { e.preventDefault(); zoomBy(e.deltaY > 0 ? 1 / 1.12 : 1.12); }
    var joyEl = $('gJoy');
    function showJoy(on) { joyEl.classList.toggle('on', on); if (on) placeJoy(); }
    function placeJoy() {
      joyEl.style.transform = 'translate(' + (joy.ox - 60) + 'px,' + (joy.oy - 60) + 'px)';
      joyEl.firstChild.style.transform = 'translate(' + (joy.x * 40) + 'px,' + (joy.y * 40) + 'px)';
    }
    var tb = $('gTurbo');
    function turboOn(e) { e.preventDefault(); touchTurbo = true; tb.classList.add('on'); }
    function turboOff() { touchTurbo = false; tb.classList.remove('on'); }

    var listeners = [];
    function on(el, ev, fn, opt) { el.addEventListener(ev, fn, opt); listeners.push([el, ev, fn, opt]); }
    on(window, 'keydown', kd); on(window, 'keyup', ku);
    on(window, 'blur', function () { keys = {}; turboOff(); });
    on(tl, 'pointerdown', tdown); on(tl, 'pointermove', tmove); on(tl, 'pointerup', tup); on(tl, 'pointercancel', tup);
    on(tl, 'wheel', wheel, { passive: false });
    if ($('gVaciar')) on($('gVaciar'), 'click', function (e) { e.preventDefault(); if (base && base.dump) base.dump(); });
    if ($('gHook')) on($('gHook'), 'click', function (e) { e.preventDefault(); if (base && base.hook) base.hook(); });
    // V0.7.28.2: guardar a mano (botón al lado del mapa de la facción)
    if ($('gSave')) on($('gSave'), 'click', function (e) { e.preventDefault(); var b = $('gSave'); if (!base || !base.saveNow || b.classList.contains('busy')) return; b.classList.remove('ok', 'warn'); b.classList.add('busy'); o.audio && o.audio.blip && o.audio.blip('click');
      base.saveNow(function (ls) { b.classList.remove('busy'); var t, good = false;
        if (!ls) t = 'Todavía no hay nada que guardar.'; else if (ls.net === true) { t = 'Guardado en línea y en este teléfono.'; good = true; } else if (ls.why === 'grande') t = 'Guardado en este teléfono. Tu base es tan grande que no cabe en el guardado en línea.'; else if (ls.net === false) t = 'Guardado en este teléfono. En línea no se pudo: se reintenta solo.'; else if (ls.local && ls.net === null && ls.len === undefined) { t = 'Guardado en este teléfono.'; good = true; } else t = 'Guardado en este teléfono. En línea se termina de subir cuando haya conexión.';
        b.classList.add(good ? 'ok' : 'warn'); if (base.toast) base.toast(t); setTimeout(function () { b.classList.remove('ok', 'warn'); }, 2500); }); });
    on(tb, 'pointerdown', turboOn); on(tb, 'pointerup', turboOff); on(tb, 'pointercancel', turboOff); on(tb, 'pointerleave', turboOff);
    on($('gZin'), 'click', function () { zoomBy(1.3); o.audio.blip('hover'); });
    on($('gZout'), 'click', function () { zoomBy(1 / 1.3); o.audio.blip('hover'); });
    on($('gMenu'), 'click', function () { togglePause(); });
    // mapa de la facción (botón del emblema) y viaje automático hasta una base de tu facción (V0.7.25)
    var autoT = null;
    function autoTravel(x, y, name) { autoT = { x: x, y: y, n: name }; o.audio && o.audio.blip && o.audio.blip('click'); }
    function autoStop(msg) { autoT = null; var el = $('gAuto'); if (el) el.classList.remove('on'); }
    var FMAP = root.ExorFacMap && $('gFacMap') ? root.ExorFacMap.create({ world: world, BIOMES: BIOMES, R: R, CS: CS, color: o.faction.color, fi: facI, season: SEASON, net: Net && Net.base ? Net.base : null, showProfile: function (id) { if (Net && Net.showProfile) Net.showProfile(id); },
      base: base, pos: function () { return pos; }, ang: function () { return ang; }, zoneSrcs: function () { return base && base.zoneCircles ? base.zoneCircles() : []; }, myPhoto: function () { return Net && Net.base && Net.base.myPhoto ? Net.base.myPhoto() : ''; }, autoTravel: autoTravel, audio: o.audio }) : null;
    if ($('gFac')) { on($('gFac'), 'click', function () { if (FMAP) { FMAP.toggle(); o.audio && o.audio.blip && o.audio.blip('click'); } }); var emb = $('gFacEmb'), EM = root.ExorEmblems || {}; if (emb) { emb.innerHTML = EM[o.faction.emblem] || ''; emb.style.color = o.faction.color; } }
    if ($('gAuto')) on($('gAuto'), 'click', function () { autoStop(); });
    root.__exFacMap = FMAP; root.__exAuto = autoTravel; // para las pruebas
    on($('gResume'), 'click', function () { togglePause(); });
    on($('gExit'), 'click', function () { exit(); });
    on($('gDesign'), 'click', function () { if (root.ExorDesigner) root.ExorDesigner.open(); });
    on($('gMapBox'), 'click', function () { toggleBig(); });
    on($('gBig'), 'click', function () { toggleBig(); });
    Array.prototype.forEach.call(document.querySelectorAll('#gMode button'), function (b) {
      on(b, 'click', function (e) { e.stopPropagation(); if (base) base.setMode(b.getAttribute('data-m')); o.audio.blip('click'); });
      on(b, 'pointerdown', function (e) { e.stopPropagation(); });
    });
    ['gBuild', 'gCard', 'gInv', 'gMode', 'gDel'].forEach(function (id) { on($(id), 'pointerdown', function (e) { e.stopPropagation(); }); });

    // Menú de desarrollador (solo aparece si se desbloqueó con el código)
    var devUI = (function () {
      var panel = $('gDev'), run = $('gDevRun'), out = $('gDevOut'), lastText = '';
      function show(on) {
        panel.classList.toggle('on', on);
        if (on) { $('gDevTitle').textContent = document.body.classList.contains('dev') ? 'DESARROLLADOR' : 'RENDIMIENTO'; lists(); setTimeout(function () { $('gDevGo').focus(); }, 30); }
      }
      function gpuName() {
        try { var e = gl.getExtension('WEBGL_debug_renderer_info'); return e ? String(gl.getParameter(e.UNMASKED_RENDERER_WEBGL)).slice(0, 60) : '?'; } catch (er) { return '?'; }
      }
      function fmt(v) { return v.toFixed(1); }
      function render(r) {
        if (!r) { out.innerHTML = '<p class="dnote">Prueba cancelada.</p>'; return; }
        var ver = (document.querySelector('.ver') || {}).textContent || '';
        var html = '', txt = 'Exoryss · Prueba de rendimiento · ' + ver.replace(/^\s*EXORYSS\s*·\s*/, '') + '\nGráficos: ' + gpuName() + ' · pantalla ' + screen.width + 'x' + screen.height + ' x' + (window.devicePixelRatio || 1) + '\n';
        if (r.noStutter) html += '<p class="dres">Casi no hubo tirones en esta prueba (' + fmt(r.baseTir) + ' cada 10 s).</p>';
        else html += '<p class="dres">Lo que más tirones causa: <b>' + r.culprit.name + '</b>' + (r.second && r.second.gain > 0.15 ? ', y después <b>' + r.second.name + '</b>' : '') + '.</p>';
        html += '<p class="dnote">Tirón = un cuadro de más de ' + Math.round(r.thr) + ' ms. Cuadro normal: ' + fmt(r.med) + ' ms. Mundo en hilo aparte: ' + (r.worker ? 'sí' : 'no') + '.</p>';
        html += '<table class="dtab"><tr><th>Apagado</th><th>FPS</th><th>p95 ms</th><th>peor ms</th><th>tirones /10 s</th></tr>';
        txt += 'cuadro normal ' + fmt(r.med) + ' ms, tirón > ' + Math.round(r.thr) + ' ms, hilo ' + (r.worker ? 'sí' : 'no') + '\n';
        var ql = 'Calidad ' + (o.quality || '?').toUpperCase() + (o.bench > 0 ? ', prueba gráfica ' + fmt(o.bench) + ' ms' : '') + (root.exorAutoRes && root.exorAutoRes() < 1 ? ', resolución automática ' + Math.round(root.exorAutoRes() * 100) + '%' : '') + '.';
        html += '<p class="dnote">' + ql + '</p>'; txt += ql + '\n';
        var ni = R.noiseInfo(), nt = ni.tex >= 0 ? ni : nzSaved ? { mode: ni.mode, tex: nzSaved.t, calc: nzSaved.c } : null;
        var nzl = 'Suelo HD: ' + (ni.mode === 'tex' ? 'ruido pregenerado' : 'ruido calculado') + (nt ? ' (pregenerado ' + fmt(nt.tex) + ' ms, calculado ' + fmt(nt.calc) + ' ms por pieza)' : '') + '.';
        html += '<p class="dnote">' + nzl + '</p>'; txt += nzl + '\n';
        var hz = root.exorHz;
        if (hz) {
          var hzl = 'Pantalla: el navegador da ' + Math.round(hz.now) + ' Hz ahora (máximo visto ' + Math.round(hz.max) + ' Hz); límite del juego: ' + (hz.cap === 'max' ? 'sin límite' : hz.cap) + '.';
          if (hz.now < 70 && hz.cap !== '60') hzl += ' Con 60 Hz el juego no puede pasar de 60 FPS: lo limita el teléfono o el navegador, no el juego.';
          html += '<p class="dnote">' + hzl + '</p>'; txt += hzl + '\n';
        }
        r.rows.forEach(function (w) {
          var best = !r.noStutter && w === r.culprit;
          html += '<tr' + (best ? ' class="best"' : '') + '><td>' + w.name + '</td><td>' + Math.round(w.fps) + '</td><td>' + fmt(w.p95) + '</td><td>' + Math.round(w.max) + '</td><td>' + fmt(w.tir) + '</td></tr>';
          txt += w.name + ': ' + Math.round(w.fps) + ' fps, p95 ' + fmt(w.p95) + ', peor ' + Math.round(w.max) + ', tirones ' + fmt(w.tir) + ', js ' + fmt(w.work) + ' ms\n';
        });
        html += '</table>';
        var ck = Object.keys(r.causes || {}).sort(function (a, b) { return r.causes[b] - r.causes[a]; });
        if (ck.length) {
          var cl = ck.map(function (k) { return k + ' ' + r.causes[k]; }).join(', ');
          html += '<p class="dnote">En los cuadros con tirón el juego estaba haciendo: ' + cl + '.</p>';
          txt += 'Tirones por lo que se hacía: ' + cl + '\n';
        }
        if (r.redo) { html += '<p class="dnote">Se repitieron ' + r.redo + ' fases porque la app quedó en pausa.</p>'; txt += 'Fases repetidas por pausa: ' + r.redo + '\n'; }
        out.innerHTML = html; lastText = txt;
        $('gDevCopy').style.display = '';
      }
      function progress(name, i, n) { run.classList.add('on'); $('gDevRunT').textContent = 'Prueba de rendimiento · ' + name + ' (' + i + '/' + n + ')'; }
      function done(r) { run.classList.remove('on'); render(r); if (!paused) togglePause(); show(true); }
      function cancelled() { run.classList.remove('on'); }
      on($('gDevOpen'), 'click', function () { show(true); o.audio.blip('click'); });
      on($('gPerfOpen'), 'click', function () { show(true); o.audio.blip('click'); });
      on($('gDevClose'), 'click', function () { show(false); o.audio.blip('back'); setTimeout(function () { $('gResume').focus(); }, 30); });
      function start() { show(false); out.innerHTML = ''; $('gDevCopy').style.display = 'none'; devStart(progress, done); }
      on($('gDevGo'), 'click', start);
      // WIPE con doble confirmación: el botón pide dos toques más antes de borrar el mundo
      var wipeStep = 0, wipeT = 0, wb = $('gDevWipe');
      function wipeLabel() { wb.textContent = ['WIPE: MUNDO NUEVO', '¿SEGURO? SE BORRAN TODAS LAS BASES', 'ÚLTIMA CONFIRMACIÓN: HACER EL WIPE'][wipeStep]; wb.classList.toggle('arm', wipeStep > 0); }
      if (wb) on(wb, 'click', function () {
        clearTimeout(wipeT);
        if (wipeStep < 2) { wipeStep++; wipeLabel(); o.audio.blip('click'); wipeT = setTimeout(function () { wipeStep = 0; wipeLabel(); }, 6000); return; }
        wipeStep = 0; wb.textContent = 'HACIENDO EL WIPE...'; wb.disabled = true;
        var NB = Net && Net.base; if (!NB || !NB.wipe) { wb.disabled = false; wipeLabel(); o.toast('No hay conexión para hacer el WIPE.'); return; }
        NB.wipe(function (err) { wb.disabled = false; wipeLabel(); if (err) o.toast(err); else o.toast('WIPE hecho: empezó una temporada nueva.'); });
      });
      // ir a un bioma / a un jugador
      function chip(label, color, fn) { var b = document.createElement('button'); b.className = 'dchip'; b.textContent = label; if (color) b.style.setProperty('--cc', color); b.addEventListener('click', fn); return b; }
      // dar materiales (solo admins): tipo, cantidad y a quién (a ti al tiro; a otro jugador por exo/gift, aunque esté desconectado)
      function giveLists() {
        var rs = $('gGiveRes'), to = $('gGiveTo'); if (!rs || !base || !base.resList) return;
        if (!rs.options.length) base.resList().forEach(function (r) { var op = document.createElement('option'); op.value = r[0]; op.textContent = r[1]; rs.appendChild(op); });
        var keep = to.value; to.innerHTML = ''; var me = document.createElement('option'); me.value = ''; me.textContent = 'A mí'; to.appendChild(me);
        (Net && Net.people ? Net.people() : []).forEach(function (p) { var op = document.createElement('option'); op.value = p.id; op.textContent = p.n + (p.on ? ' (en línea)' : ''); to.appendChild(op); });
        to.value = keep;
      }
      var gg = $('gGiveGo');
      if (gg) on(gg, 'click', function () {
        var res = $('gGiveRes').value, n = Math.max(1, Math.min(100000, parseInt($('gGiveN').value, 10) || 0)), to = $('gGiveTo').value, label = $('gGiveRes').selectedOptions[0] ? $('gGiveRes').selectedOptions[0].textContent.toLowerCase() : res;
        if (!Net || !Net.isAdmin()) { o.toast('Solo para admins.'); return; }
        o.audio.blip('click');
        if (!to) { if (base && base.give(res, n)) o.toast('Te diste ' + n + ' de ' + label + '.'); return; }
        var who = $('gGiveTo').selectedOptions[0].textContent;
        Net.base.gift(to, res, n, function (err) { o.toast(err || ('Enviaste ' + n + ' de ' + label + ' a ' + who.replace(' (en línea)', '') + '.')); });
      });
      function lists() {
        giveLists();
        var bl = $('gDevBiomes'), pl = $('gDevPlayers');
        if (!bl.childNodes.length) BIOMES.forEach(function (B, i) { bl.appendChild(chip(B.name, B.map, function () { toBiome(i); })); });
        pl.innerHTML = '';
        var on = Net ? Net.online() : [], mine = root.ExorAuth && root.ExorAuth.user ? root.ExorAuth.user.id : '';
        on = on.filter(function (p) { return p.id !== mine; });
        if (!on.length) { var e = document.createElement('div'); e.className = 'dnote'; e.textContent = 'No hay otros jugadores en línea.'; pl.appendChild(e); }
        on.forEach(function (p) { pl.appendChild(chip(p.n + ' · ' + Net.biomeName(p.b), p.c, function () { toPlayer(p); })); });
      }
      on($('gDevStop'), 'click', function () { if (test) { devCancel(); cancelled(); done(null); } });
      on($('gDevCopy'), 'click', function () {
        // si el teléfono no deja copiar, se muestra el texto seleccionado para copiarlo a mano
        function manual() {
          var ta = $('gDevTxt'); if (!ta) { ta = document.createElement('textarea'); ta.id = 'gDevTxt'; ta.readOnly = true; ta.rows = 6; ta.style.cssText = 'width:100%;font-size:11px;margin-top:8px;background:rgba(0,0,0,.35);color:#dfe;border:1px solid rgba(255,255,255,.2);border-radius:6px'; out.appendChild(ta); }
          ta.value = lastText; ta.focus(); ta.select();
          try { document.execCommand('copy'); o.toast && o.toast('Resultados copiados'); } catch (e2) {}
        }
        try { navigator.clipboard.writeText(lastText).then(function () { o.toast && o.toast('Resultados copiados'); }, manual); } catch (e) { manual(); }
      });
      return { cancelled: cancelled, show: show, lists: lists, start: function () { if (!landed) return; start(); } };
    })();

    function togglePause() {
      if (!landed) return;
      if (test) { var cb = test.onDone; devCancel(); devUI.cancelled(); if (cb) cb(null); return; }
      paused = !paused;
      $('gPause').classList.toggle('on', paused);
      o.audio.blip(paused ? 'click' : 'back');
      keys = {};
      if (paused) setTimeout(function () { $('gResume').focus(); }, 30);
    }
    function cyclePause() {
      var a = document.activeElement;
      var bs = Array.prototype.filter.call(document.querySelectorAll(($('gDev').classList.contains('on') ? '#gDev' : '#gPause') + ' .sbtn'), function (b) { return b.offsetParent !== null; });
      var ix = bs.indexOf(a); (bs[(ix + 1) % bs.length] || $('gResume')).focus();
      o.audio.blip('hover');
    }
    var bigOn = false;
    function toggleBig() {
      bigOn = !bigOn;
      $('gBig').classList.toggle('on', bigOn);
      if (bigOn) drawBig();
      o.audio.blip(bigOn ? 'click' : 'back');
    }
    function exit() {
      savePos();
      paused = false; $('gPause').classList.remove('on');
      if (bigOn) toggleBig();
      o.onExit();
    }

    // Mando
    var padPrev = {};
    function pollPad() {
      var pads = navigator.getGamepads ? navigator.getGamepads() : [];
      padMove.x = padMove.y = 0; padTurbo = false;
      for (var i = 0; i < pads.length; i++) {
        var p = pads[i]; if (!p) continue;
        var ax = p.axes[0] || 0, ay = p.axes[1] || 0;
        if (Math.hypot(ax, ay) > 0.18) { padMove.x = ax; padMove.y = ay; }
        var b = function (n) { return !!(p.buttons[n] && (p.buttons[n].pressed || p.buttons[n].value > 0.4)); };
        if (b(12)) padMove.y = -1; if (b(13)) padMove.y = 1; if (b(14)) padMove.x = -1; if (b(15)) padMove.x = 1;
        padTurbo = b(7) || b(0);
        var now = { start: b(9), bb: b(1), lb: b(4), rb: b(5), y: b(3), sel: b(8), a: b(0) };
        if ((now.start && !padPrev.start) || (now.bb && !padPrev.bb && (paused || bigOn))) { if (bigOn) toggleBig(); else togglePause(); }
        if (paused && now.a && !padPrev.a) { var a = document.activeElement; if (a && a.closest && a.closest('#gPause, #gDev')) a.click(); }
        if (paused && (b(12) || b(13)) && !padPrev.dpad) cyclePause();
        if (!paused) {
          if (now.lb && !padPrev.lb) zoomBy(1 / 1.25);
          if (now.rb && !padPrev.rb) zoomBy(1.25);
          if ((now.y && !padPrev.y) || (now.sel && !padPrev.sel)) toggleBig();
        }
        now.dpad = b(12) || b(13);
        padPrev = now;
        break;
      }
    }

    // ---------- HUD ----------
    var hudT = 0, mapT = 0, saveT = 0, curBiome = -1, pendBiome = -1, pendT = 0, bannerT = 0, bnLast = {}, gT = 0; // V0.7.28 bnLast: cuándo se mostró el título de cada bioma (no se repite al ir y venir por el borde)
    // Minimapa: las miniaturas se pintan UNA vez en un lienzo grande; cada vez solo se copia la parte visible.
    var MAPN = 80, mapA = null, mapFill = new Uint8Array(MAPN * MAPN);
    var mapCan = document.createElement('canvas'), mapTmp = document.createElement('canvas');
    mapCan.width = mapCan.height = mapTmp.width = mapTmp.height = MAPN * 16;
    var mapCtx = mapCan.getContext('2d'), tmpCtx = mapTmp.getContext('2d');
    mapCtx.fillStyle = '#05080e'; mapCtx.fillRect(0, 0, MAPN * 16, MAPN * 16);
    function mapSync(rad) {
      var bx = Math.floor(pos.x / CS), by = Math.floor(pos.y / CS), H = MAPN >> 1;
      if (!mapA) mapA = { x: bx, y: by };
      var sx = bx - mapA.x, sy = by - mapA.y;
      if (Math.abs(sx) > 6 || Math.abs(sy) > 6) {
        // mover el lienzo con el dron (una sola copia)
        tmpCtx.fillStyle = '#05080e'; tmpCtx.fillRect(0, 0, MAPN * 16, MAPN * 16);
        tmpCtx.drawImage(mapCan, -sx * 16, -sy * 16);
        var t = mapCan; mapCan = mapTmp; mapTmp = t; t = mapCtx; mapCtx = tmpCtx; tmpCtx = t;
        var nf = new Uint8Array(MAPN * MAPN);
        for (var j = 0; j < MAPN; j++) for (var i = 0; i < MAPN; i++) {
          var oi = i + sx, oj = j + sy;
          if (oi >= 0 && oj >= 0 && oi < MAPN && oj < MAPN) nf[j * MAPN + i] = mapFill[oj * MAPN + oi];
        }
        mapFill = nf; mapA.x = bx; mapA.y = by;
      }
      var put = 0, msT0 = performance.now();
      for (var r = 0; r <= rad && put < 160; r++) for (var yy = -r; yy <= r; yy++) for (var xx = -r; xx <= r; xx++) {
        if (Math.max(Math.abs(xx), Math.abs(yy)) !== r) continue;
        var ci = bx + xx - mapA.x + H, cj = by + yy - mapA.y + H;
        if (ci < 0 || cj < 0 || ci >= MAPN || cj >= MAPN || mapFill[cj * MAPN + ci]) continue;
        var tkk = (bx + xx) + ',' + (by + yy), px = R.thumbs.get(tkk);
        // lo que ya exploraste (tú o tu facción) se vuelve a dibujar aunque esté lejos: se genera igual que el minimapa
        if (!px && FMAP && FMAP.explored(tkk) && R.makeThumb && performance.now() - msT0 < 5) { try { px = R.makeThumb(bx + xx, by + yy); } catch (e) { px = null; } }
        if (!px) continue;
        mapCtx.putImageData(new ImageData(px, 16, 16), ci * 16, cj * 16);
        mapFill[cj * MAPN + ci] = 1; put++;
      }
    }
    var mini = $('gMini'), mctx = mini.getContext('2d');
    var zoneCan = document.createElement('canvas');
    function zoneImg(zn) {
      var N = zn.N, m = zn.mask, c = zoneCan; c.width = c.height = N; c.z = zn; var x = c.getContext('2d'), id = x.createImageData(N, N), fc = o.faction.color, r = parseInt(fc.slice(1, 3), 16), g = parseInt(fc.slice(3, 5), 16), b = parseInt(fc.slice(5, 7), 16);
      for (var j = 0; j < N; j++) for (var i = 0; i < N; i++) { var k = j * N + i; if (!m[k]) continue; var edge = i === 0 || j === 0 || i === N - 1 || j === N - 1 || !m[k - 1] || !m[k + 1] || !m[k - N] || !m[k + N]; id.data[k * 4] = r; id.data[k * 4 + 1] = g; id.data[k * 4 + 2] = b; id.data[k * 4 + 3] = edge ? 255 : 70; }
      x.putImageData(id, 0, 0);
    }
    function drawMap(ctx, cw, ch) {
      ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = '#05080e'; ctx.fillRect(0, 0, cw, ch);
      if (mapA) {
        var ox = (pos.x / CS - (mapA.x - (MAPN >> 1))) * 16 - cw / 2, oy = (pos.y / CS - (mapA.y - (MAPN >> 1))) * 16 - ch / 2;
        ctx.drawImage(mapCan, Math.round(-ox), Math.round(-oy));
      }
      // tu núcleo y su zona
      var bc = base && base.core();
      if (bc) {
        var mx = cw / 2 + (bc.x - pos.x) / CS * 16, my = cw / 2 + (bc.y - pos.y) / CS * 16;
        // la zona real (núcleo + faros + socios): se pinta su forma, no un círculo fijo
        var zn = base.zone && base.zone();
        if (zn && zn.mask) { if (zoneCan.z !== zn) zoneImg(zn); var zs = 16 / CS; ctx.imageSmoothingEnabled = true; ctx.drawImage(zoneCan, cw / 2 + (zn.x0 - pos.x) * zs, ch / 2 + (zn.y0 - pos.y) * zs, zn.N * zs, zn.N * zs); ctx.imageSmoothingEnabled = false; }
        else { ctx.strokeStyle = o.faction.color; ctx.globalAlpha = 0.85; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(mx, my, 16 / CS * 16, 0, 7); ctx.stroke(); ctx.globalAlpha = 1; }
        ctx.fillStyle = o.faction.color; ctx.fillRect(mx - 3, my - 3, 6, 6); ctx.strokeStyle = '#000'; ctx.lineWidth = 1; ctx.strokeRect(mx - 3, my - 3, 6, 6);
      }
      // aliados y jugador
      mapAllies(ctx, cw, ch);
      ctx.save(); ctx.translate(cw / 2, ch / 2); ctx.rotate(ang);
      ctx.fillStyle = o.faction.color; ctx.strokeStyle = '#000'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(5, 5); ctx.lineTo(0, 2.5); ctx.lineTo(-5, 5); ctx.closePath(); ctx.stroke(); ctx.fill();
      ctx.restore();
    }
    // ---------- Otros jugadores: nombre y foto sobre su dron, flechas hacia aliados fuera de la pantalla ----------
    var peerEls = {}, peerBox = $('gPeers'); if (peerBox) peerBox.innerHTML = ''; /* lo que dejó una partida anterior */
    function clearPeers() { for (var id in peerEls) { peerEls[id].root.remove(); peerEls[id].arrow.remove(); } peerEls = {}; if (peerBox) peerBox.innerHTML = ''; }
    function peerEl(r) {
      var e = peerEls[r.id];
      if (!e) {
        e = peerEls[r.id] = { root: document.createElement('div'), arrow: document.createElement('div'), n: '', p: null, c: '' };
        e.root.className = 'peer'; e.arrow.className = 'parrow';
        e.root.innerHTML = '<span class="pav"></span><b></b>';
        e.arrow.innerHTML = '<i></i><span class="pav"></span><em></em>';
        e.root.addEventListener('click', function () { if (Net) Net.showProfile(r.id); });
        e.arrow.addEventListener('click', function () { if (Net) Net.showProfile(r.id); });
        peerBox.appendChild(e.root); peerBox.appendChild(e.arrow);
      }
      if (e.n !== r.n) { e.n = r.n; e.root.querySelector('b').textContent = r.n; }
      if (e.c !== r.fc) {
        e.c = r.fc; e.root.style.setProperty('--fc', r.fc); e.arrow.style.setProperty('--fc', r.fc);
      }
      if (e.p !== r.p) {
        e.p = r.p;
        [e.root, e.arrow].forEach(function (el) {
          var av = el.querySelector('.pav'); av.textContent = r.p ? '' : (r.n || '?').charAt(0).toUpperCase();
          av.style.backgroundImage = r.p ? 'url("' + String(r.p).replace(/["\\]/g, '') + '")' : '';
        });
      }
      return e;
    }
    function peersHud(list, cw, chh) {
      var alive = {}, my = Net ? Net.myFaction() : 0;
      if (list && devHud) for (var i = 0; i < list.length; i++) {
        var r = list[i], e = peerEl(r); alive[r.id] = 1;
        var sx = cw / 2 + (r.x - cam.x) * zoom, sy = chh / 2 + (r.y - cam.y) * zoom;
        var onScr = sx > -40 && sx < cw + 40 && sy > -60 && sy < chh + 40;
        e.root.style.display = onScr ? '' : 'none';
        if (onScr) e.root.style.transform = 'translate(' + Math.round(sx) + 'px,' + Math.round(sy - zoom * 1.3) + 'px)';
        var ally = r.fi === my;
        var showA = ally && !onScr;
        e.arrow.style.display = showA ? '' : 'none';
        if (showA) {
          var dx = sx - cw / 2, dy = sy - chh / 2, k = Math.min((cw / 2 - 34) / Math.abs(dx || 1e-6), (chh / 2 - 56) / Math.abs(dy || 1e-6));
          var ax = cw / 2 + dx * k, ay = chh / 2 + dy * k, d = Math.round(Math.hypot(r.x - pos.x, r.y - pos.y));
          e.arrow.style.transform = 'translate(' + Math.round(ax) + 'px,' + Math.round(ay) + 'px)';
          e.arrow.firstChild.style.transform = 'rotate(' + Math.atan2(dy, dx).toFixed(2) + 'rad)';
          var t = d >= 1000 ? (d / 1000).toFixed(1) + ' km' : d + ' m';
          if (e.dist !== t) { e.dist = t; e.arrow.lastChild.textContent = t; }
        }
      }
      for (var id in peerEls) if (!alive[id]) { peerEls[id].root.remove(); peerEls[id].arrow.remove(); delete peerEls[id]; }
    }
    function mapAllies(ctx, cw, ch) {
      var list = Net ? Net.others(0) : null; if (!list) return;
      var my = Net.myFaction(), R2 = Math.min(cw, ch) / 2 - 6;
      for (var i = 0; i < list.length; i++) {
        var r = list[i]; if (r.fi !== my) continue;
        var dx = (r.x - pos.x) * 0.5, dy = (r.y - pos.y) * 0.5, L = Math.hypot(dx, dy);
        if (L > R2) { dx *= R2 / L; dy *= R2 / L; }
        ctx.fillStyle = r.fc; ctx.strokeStyle = '#000'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(cw / 2 + dx, ch / 2 + dy, 4, 0, 7); ctx.fill(); ctx.stroke();
      }
    }
    function drawBig() {
      var c = $('gBigC'), s = Math.min(innerWidth, innerHeight) * 0.86;
      var n = Math.min(1024, Math.round(s / 16) * 16);
      if (c.width !== n) { c.width = n; c.height = n; }
      c.style.width = s + 'px'; c.style.height = s + 'px';
      mapSync(Math.ceil(n / 32) + 1);
      drawMap(c.getContext('2d'), n, n);
    }
    // el agua se nombra por su tamaño: solo un mar grande es el océano (Mar de Velun); un charco bajo el nivel del mar es un lago, y sobre tierra el agua es lago o río
    var WATER_LBL = { lago: { name: 'Lago', desc: 'Agua tranquila tierra adentro.', map: '#2f7fb8' }, rio: { name: 'Río', desc: 'Agua que corre hacia el mar.', map: '#3a8fc8' } }, wkC = { k: '', v: '' };
    // ¿esta agua llega al mar abierto? (V0.7.26) Recorre el agua unida en una grilla gruesa (cada 10 casillas): si se
    // alarga mucho o se aleja harto, es mar; si se cierra antes, es un lago. Antes miraba dos anillos alrededor y en la
    // costa del Mar de Velun, con tierra a un lado, decía Lago. Lo que ya se supo que es mar queda guardado.
    var seaC = new Map(), SEA_G = 10;
    function openSea(x, y) {
      var gx = Math.floor(x / SEA_G), gy = Math.floor(y / SEA_G), k0 = gx + ',' + gy; if (seaC.has(k0)) return seaC.get(k0);
      var seen = new Set([k0]), Q = [[gx, gy]], sea = false, qi = 0;
      function wetG(cx, cy) { var t = world.tileInfo(cx * SEA_G + 5, cy * SEA_G + 5); return t.water || (t.f && t.f.h < 0); }
      while (qi < Q.length) { var c = Q[qi++]; if (seaC.get(c[0] + ',' + c[1]) === true) { sea = true; break; }
        if (Q.length > 1400 || Math.abs(c[0] - gx) > 32 || Math.abs(c[1] - gy) > 32) { sea = true; break; }
        for (var d = 0; d < 4; d++) { var nx = c[0] + (d === 0 ? 1 : d === 1 ? -1 : 0), ny = c[1] + (d === 2 ? 1 : d === 3 ? -1 : 0), nk = nx + ',' + ny; if (seen.has(nk)) continue; seen.add(nk); if (wetG(nx, ny)) Q.push([nx, ny]); } }
      if (seaC.size > 40000) seaC.clear();
      if (sea) seen.forEach(function (k) { seaC.set(k, true); }); else seaC.set(k0, false);
      return sea;
    }
    function waterKind(x, y, ti) {
      var b = BIOMES[ti.biome], f = ti.f || {};
      if (b && b.id === 'velun') { var ck = Math.round(x / 12) + ',' + Math.round(y / 12); if (wkC.k === ck) return wkC.v;
        wkC.k = ck; wkC.v = openSea(x, y) ? '' : 'lago'; return wkC.v; }
      if (ti.water) return f.river > 0.5 ? 'rio' : f.lake > 0.5 ? 'lago' : '';
      return '';
    }
    var curWK = '';
    function setBiome(b) {
      var B = WATER_LBL[curWK] || BIOMES[b];
      $('gBiomeName').textContent = B.name.toUpperCase();
      $('gBio').style.setProperty('--bc', B.map); $('gBio').title = B.desc;
    }
    function banner(b) {
      var B = WATER_LBL[curWK] || BIOMES[b];
      $('gBannerT').textContent = B.name.toUpperCase();
      $('gBannerD').textContent = B.desc;
      var el = $('gBanner'); el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
      bannerT = 4.2;
      o.audio.blip('hover');
    }
    function savePos() { if (!isFinite(pos.x) || !isFinite(pos.y)) return; o.save('pos', pos.x.toFixed(1) + ',' + pos.y.toFixed(1) + ',' + SEED); }

    // ---------- Menú de desarrollador: "Buscar optimización" ----------
    // Vuela solo en círculo y apaga una cosa a la vez. Mide el tiempo entre cuadros (no el FPS promedio)
    // y cuenta los tirones, para encontrar qué los causa.
    var devMap = true, devHud = true, fxOv = {}, test = null, lastNow = 0;
    var PHASES = [
      { id: 'base', name: 'Todo activado' },
      { id: 'pasto', name: 'Pasto', fx: 'pasto' },
      { id: 'obj', name: 'Árboles, rocas y sombras', on: function () { R.dbg.sprites = false; }, off: function () { R.dbg.sprites = true; } },
      { id: 'clima', name: 'Clima (lluvia, nieve, arena)', fx: 'clima' },
      { id: 'agua', name: 'Agua animada', fx: 'agua' },
      { id: 'sombras', name: 'Sombras de nubes', fx: 'sombras' },
      { id: 'dia', name: 'Día y noche', fx: 'dia' },
      { id: 'detalle', name: 'Detalle fino del suelo', fx: 'detalle' },
      { id: 'gen', name: 'Generar terreno nuevo', on: function () { R.dbg.gen = false; }, off: function () { R.dbg.gen = true; } },
      { id: 'bake', name: 'Pintar suelo en HD', on: function () { R.dbg.bake = false; }, off: function () { R.dbg.bake = true; } },
      { id: 'mapa', name: 'Minimapa', on: function () { devMap = false; R.dbg.thumbs = false; }, off: function () { devMap = true; R.dbg.thumbs = true; } },
      { id: 'hud', name: 'Textos en pantalla', on: function () { devHud = false; $('ghud').style.visibility = 'hidden'; }, off: function () { devHud = true; $('ghud').style.visibility = ''; } },
      { id: 'res', name: 'Resolución al 60%', on: function () { o.setScaleMul && o.setScaleMul(0.6); }, off: function () { o.setScaleMul && o.setScaleMul(1); } },
      { id: 'base2', name: 'Todo activado (otra vez)' }
    ];
    var PH_LEN = root.EXOR_DEV_PH || 5.0, PH_WARM = Math.min(1.2, PH_LEN * 0.3);
    function phaseOn(p) { if (p.fx) fxOv[p.fx] = false; if (p.on) p.on(); }
    function phaseOff(p) { if (p.fx) delete fxOv[p.fx]; if (p.off) p.off(); }
    function devStart(onProgress, onDone) {
      if (test) return;
      if (paused) togglePause();
      if (bigOn) toggleBig();
      test = { i: 0, t: 0, iv: [], work: [], res: [], causes: {}, center: { x: pos.x - 150, y: pos.y }, onProgress: onProgress, onDone: onDone };
      phaseOn(PHASES[0]); onProgress && onProgress(PHASES[0].name, 1, PHASES.length);
    }
    function devCancel() {
      if (!test) return;
      phaseOff(PHASES[test.i]); test = null; fxOv = {};
    }
    function pct(a, p) { if (!a.length) return 0; var b = a.slice().sort(function (x, y) { return x - y; }); return b[Math.min(b.length - 1, Math.floor(b.length * p))]; }
    function devTick(rawMs, workMs, dt) {
      if (!test) return;
      // un cuadro de más de 1,5 s = la app quedó en pausa (otra app, pantalla apagada): se repite la fase
      if (rawMs > 1500) { test.t = 0; test.iv = []; test.work = []; test.redo = (test.redo || 0) + 1; return; }
      test.t += dt;
      if (test.t > PH_WARM) { test.iv.push(rawMs); test.work.push(workMs); }
      if (test.t < PH_LEN) return;
      var p = PHASES[test.i];
      test.res.push({ id: p.id, name: p.name, iv: test.iv, work: test.work, time: test.t - PH_WARM });
      phaseOff(p);
      test.i++; test.t = 0; test.iv = []; test.work = [];
      if (test.i >= PHASES.length) { var r = devReport(test.res), done = test.onDone; r.causes = test.causes; r.redo = test.redo || 0; test = null; fxOv = {}; done && done(r); return; }
      phaseOn(PHASES[test.i]); test.onProgress && test.onProgress(PHASES[test.i].name, test.i + 1, PHASES.length);
    }
    function devReport(res) {
      var base = res[0].iv.concat(res[res.length - 1].iv);
      var med = pct(base, 0.5) || 16.7, thr = Math.max(25, med * 2.2);
      var rows = res.map(function (r) {
        var n = r.iv.length, sum = 0, mx = 0, tir = 0, ws = 0;
        for (var i = 0; i < n; i++) { sum += r.iv[i]; if (r.iv[i] > mx) mx = r.iv[i]; if (r.iv[i] > thr) tir++; ws += r.work[i]; }
        return { id: r.id, name: r.name, avg: n ? sum / n : 0, p95: pct(r.iv, 0.95), max: mx, tir: tir / Math.max(r.time, 0.1) * 10, work: n ? ws / n : 0, fps: n ? 1000 / (sum / n) : 0 };
      });
      var b0 = rows[0], b1 = rows[rows.length - 1];
      var bTir = (b0.tir + b1.tir) / 2, bP95 = (b0.p95 + b1.p95) / 2, bAvg = (b0.avg + b1.avg) / 2;
      rows.forEach(function (r) {
        r.gain = bTir > 0.4 ? (bTir - r.tir) / bTir : (bP95 - r.p95) / Math.max(bP95, 1);
        r.gainAvg = (bAvg - r.avg) / Math.max(bAvg, 1);
      });
      var cands = rows.slice(1, -1).sort(function (a, b) { return b.gain - a.gain; });
      return { rows: rows, med: med, thr: thr, baseTir: bTir, culprit: cands[0], second: cands[1], noStutter: bTir <= 0.4, worker: R.usesWorker() };
    }

    // ---------- Viajar (solo administrador) ----------
    var travelName = '';
    function teleport(x, y, label) {
      if (test) { devCancel(); devUI.cancelled(); }
      if (paused) { paused = false; $('gPause').classList.remove('on'); }
      devUI.show(false);
      if (bigOn) toggleBig();
      pos.x = x; pos.y = y; cam.x = x; cam.y = y; vel.x = vel.y = 0;
      landed = false; landT = 0; landWait = 0; curBiome = -1;
      travelName = label || '';
      $('gLoadT').textContent = label ? 'Viajando a ' + label : 'Viajando';
      $('gLoad').classList.remove('hide'); $('gLbar').style.width = '0%';
      savePos();
    }
    function toBiome(b) {
      var B = BIOMES[b]; if (!B) return;
      if (Net) Net.sys('Buscando ' + B.name + '…');
      R.findBiome(b, pos.x, pos.y, function (r) {
        if (!r) { if (Net) Net.sys('No encontré ' + B.name + ' cerca.'); return; }
        teleport(r.x, r.y, B.name);
      });
    }
    function toPlayer(p) { teleport(p.x + 3, p.y + 3, p.n || 'un jugador'); }
    var netApi = {
      faction: o.faction.color, factionName: o.faction.name || '',
      pos: function () { return pos; },
      biome: function () { return curBiome < 0 ? 0 : curBiome; },
      tow: function () { return base && base.tow ? base.tow() | 0 : 0; }, // lo que el dron lleva colgando (los demás lo ven)
      openDev: function () { if (!landed) return; if (!paused) togglePause(); devUI.show(true); },
      devTest: function () { devUI.start(); },
      toBiome: toBiome, toPlayer: toPlayer,
      onPlayers: function () { if ($('gDev').classList.contains('on')) devUI.lists(); }
    };

    // ---------- Cuadro ----------
    // ---------- Qué hizo el juego en los cuadros que dieron tirón ----------
    var wk1 = null, wk2 = null, hitchLog = [];
    function hitchCauses() {
      var c = [], a = wk1 || {}, b = wk2 || {};
      if (a.hi || b.hi) c.push('suelo HD');
      if (a.lod || b.lod) c.push('suelo lejano');
      if (a.apply || b.apply) c.push('terreno nuevo');
      if (a.build || b.build) c.push('árboles');
      if (a.alloc || b.alloc) c.push('memoria gráfica');
      if (a.thumb || b.thumb) c.push('minimapa');
      if ((a.js || 0) > 12) c.push('código');
      if (!c.length) c.push('nada del juego');
      return c;
    }
    function noteHitch(rawMs, t) {
      if (rawMs < 32 || rawMs > 1000 || paused) return;
      var c = hitchCauses();
      hitchLog.push({ t: t, c: c }); if (hitchLog.length > 200) hitchLog.shift();
      if (test && test.t > PH_WARM) c.forEach(function (k) { test.causes[k] = (test.causes[k] || 0) + 1; });
    }
    function frame(dt, Wc, Hc, scale) {
      if (!running) return;
      var tStart = performance.now(), rawMs = lastNow ? tStart - lastNow : 16.7; lastNow = tStart;
      if (landed) noteHitch(rawMs, tStart);
      time += dt;
      pollPad();
      if (!zoom) { zoomT = clampZoom(Math.min(Wc, Hc) / (touch ? 13 : 17), Wc, Hc); zoom = zoomT; }
      zoomT = clampZoom(zoomT, Wc, Hc);
      zoom += (zoomT - zoom) * (1 - Math.pow(0.0005, dt));

      // movimiento
      var mx = 0, my = 0;
      if (!paused && landed && !bigOn && !(FMAP && FMAP.isOpen())) {
        if (keys.w || keys.ArrowUp) my -= 1; if (keys.s || keys.ArrowDown) my += 1;
        if (keys.a || keys.ArrowLeft) mx -= 1; if (keys.d || keys.ArrowRight) mx += 1;
        mx += joy.x + padMove.x; my += joy.y + padMove.y;
      }
      if (test && landed) {
        // piloto automático: un círculo grande para que siempre aparezca terreno nuevo
        var rx = pos.x - test.center.x, ry = pos.y - test.center.y, rl = Math.hypot(rx, ry) || 1;
        mx = -ry / rl + (rx / rl) * (150 - rl) / 60; my = rx / rl + (ry / rl) * (150 - rl) / 60;
      }
      // piloto automático del modo vista (cuadro verde): si no tocas el control, el dron va solo a lo marcado
      if (base && landed && !paused && base.autoSteer) { if (Math.hypot(mx, my) > 0.3) base.autoStop(); else { var au = base.autoSteer(); if (au) { mx = au.x; my = au.y; } } }
      var autoOn = false;
      if (autoT && landed && !paused) { // viaje automático: si tocas el control, se cancela
        if (Math.hypot(mx, my) > 0.3) autoStop(); else { var adx = autoT.x - pos.x, ady = autoT.y - pos.y, ad = Math.hypot(adx, ady);
          if (ad < 3) { var anm = autoT.n; autoStop(); if (base && base.toast) base.toast('Llegaste a ' + anm + '.'); } else { var sl = Math.min(1, ad / 6); mx = adx / ad * sl; my = ady / ad * sl; autoOn = true; var ael = $('gAuto'); if (ael) { ael.classList.add('on'); var tx2 = 'VIAJE AUTOMÁTICO A ' + autoT.n.toUpperCase() + ' · ' + Math.round(ad) + ' CASILLAS · TOCA AQUÍ O MUEVE EL CONTROL PARA PARAR'; if (ael.textContent !== tx2) ael.textContent = tx2; } } } }
      if (FMAP) FMAP.frame(dt);
      var L = Math.hypot(mx, my); if (L > 1) { mx /= L; my /= L; L = 1; }
      var turbo = keys.Shift || padTurbo || touchTurbo || !!test || autoOn;
      var smul = base ? base.speedMul() : 1; if (!(smul > 0) || !isFinite(smul)) smul = 1;
      var sp = (turbo ? TURBO : SPEED) * smul;
      var k = 1 - Math.pow(0.004, dt);
      var drv = base && landed && !paused ? base.driving() : null;
      if (drv) {
        // manejando una máquina: el joystick la mueve a ella y el dron la acompaña encima (la cámara la sigue)
        var px = drv.x, py = drv.y; base.driveInput(mx, my, turbo, dt);
        vel.x = (drv.x - px) / Math.max(dt, 1e-3); vel.y = (drv.y - py) / Math.max(dt, 1e-3);
        pos.x = drv.x; pos.y = drv.y;
      } else {
        vel.x += (mx * sp - vel.x) * k; vel.y += (my * sp - vel.y) * k;
        pos.x += vel.x * dt; pos.y += vel.y * dt;
      }
      // si algo dejó la posición en NaN, vuelve al último lugar bueno (nunca se guarda ni se manda un NaN)
      if (!isFinite(pos.x) || !isFinite(pos.y) || !isFinite(vel.x) || !isFinite(vel.y)) { pos.x = goodPos.x; pos.y = goodPos.y; vel.x = vel.y = 0; cam.x = pos.x; cam.y = pos.y; if (!isFinite(ang)) ang = 0; } else { goodPos.x = pos.x; goodPos.y = pos.y; }
      var spd = Math.hypot(vel.x, vel.y);
      if (spd > 0.6) {
        var ta = Math.atan2(vel.y, vel.x) + Math.PI / 2, da = ta - ang;
        da = Math.atan2(Math.sin(da), Math.cos(da));
        ang += da * (1 - Math.pow(0.002, dt));
      }
      rot += dt * (28 + spd * 2.2);
      var lead = 0.35;
      cam.x += (pos.x + vel.x * lead - cam.x) * (1 - Math.pow(0.02, dt));
      cam.y += (pos.y + vel.y * lead - cam.y) * (1 - Math.pow(0.02, dt));
      var shk = base && landed ? base.shake() : 0; if (shk) { cam.x += (Math.random() - 0.5) * shk; cam.y += (Math.random() - 0.5) * shk; }
      o.audio.motor && o.audio.motor(landed && !paused ? 0.25 + Math.min(spd / TURBO, 1) * 0.75 : 0, turbo);

      // mundo
      var W = Math.round(Wc * scale), H = Math.round(Hc * scale), zd = zoom * scale;
      var zMin = zoomLimits(Wc, Hc)[0];
      var prog = R.update(cam, W / zd / 2, H / zd / 2, pos, bigOn ? 32 : 7, Wc / zMin / 2 + 2, Hc / zMin / 2 + 2);
      wk2 = wk1; wk1 = R.work(); wk1.js = 0;
      if (!landed) {
        $('gLbar').style.width = Math.round(prog * 100) + '%';
        R.setLoading(true);
        var warm = R.prewarm(6), st = R.stats();
        if (warm >= 1 && !R.noiseInfo().picked) {
          var nz = R.pickNoise();
          if (nz) try { localStorage.setItem('exoryss_nz1', JSON.stringify({ k: nzKey, m: nz.mode, t: +nz.tex.toFixed(1), c: +nz.calc.toFixed(1) })); } catch (er) {}
        }
        landWait += dt;
        // espera también el suelo HD de lo que se ve (máximo 4 s), así no se pinta todo de golpe al empezar
        var bootOk = !base || !base.bootStep || base.bootStep(dt);
        if (prog >= 1 && warm >= 1 && !bootOk) $('gLoadT').textContent = 'Revisando que todo esté listo';
        if (prog >= 1 && warm >= 1 && bootOk && (st.visHi >= st.vis || landWait > 4)) {
          landT += dt;
          // tu base se pone al día (lo que trabajó mientras no estabas) bajo esta pantalla, hasta 40 s, así no hay tirones al empezar
          var cu = base && base.catching ? base.catching() : -1; if (cu >= 0 && landT > 1.1 && landWait < 40) $('gLoadT').textContent = 'Tu base se pone al día · ' + Math.round(cu * 100) + '%';
          if (landT > 1.1 && !(cu >= 0 && landWait < 40)) {  // unos cuadros con todo encendido bajo la pantalla de carga (calienta los shaders y arma la base: V0.7.26)
            landed = true; R.setLoading(false); $('gLoad').classList.add('hide'); $('gLoadT').textContent = 'Aterrizando';
            var info = world.tileInfo(pos.x, pos.y);
            curBiome = info.biome; curWK = waterKind(pos.x, pos.y, info); setBiome(curBiome); bnLast[curBiome * 10 + (curWK === 'lago' ? 1 : curWK === 'rio' ? 2 : 0) + ''] = gT; banner(curBiome);
            setTimeout(function () { $('gHelp').classList.add('gone'); }, 9000);
          }
        }
      }
      var bob = 1 + Math.sin(time * 2.1) * 0.04;
      dayT = worldDay();
      var oth = Net && landed ? Net.others(dt) : null;
      var ovl = base && (landed || landT > 0) ? base.update(dt, { loading: !landed, pos: pos, zoom: zoom, zMin: zMin, day: dayT, cam: cam, hw: Wc / zoom / 2, hh: Hc / zoom / 2 }) : null;
      R.draw(cam, zd, W, H, time, base && base.driving() ? null : { x: pos.x, y: pos.y, ang: ang, rot: rot, alt: bob, size: 2.0 + 0.18 * ((base && base.droneLv ? base.droneLv() : 1) - 1), alpha: droneAlpha(Wc, Hc), key: 'drone' + (base && base.droneLv ? base.droneLv() : 1) },
        { fx: test ? fxMerged() : fx, day: dayT, biome: landed ? curBiome : -1, dt: dt, others: oth, ovl: ovl });
      peersHud(oth, Wc, Hc);

      // HUD
      hudT -= dt; mapT -= dt; saveT -= dt; gT += dt;
      if (bannerT > 0) { bannerT -= dt; if (bannerT <= 0) $('gBanner').classList.remove('on'); }
      if (landed && hudT <= 0 && devHud) {
        hudT = 0.2;
        var ti = world.tileInfo(pos.x, pos.y);
        var cTxt = 'X ' + Math.floor(pos.x) + '  ·  Y ' + Math.floor(-pos.y);
        if (cTxt !== coordTxt) { coordTxt = cTxt; $('gCoord').textContent = cTxt; }
        hudClima(curBiome);
        var wk = waterKind(pos.x, pos.y, ti), bk = ti.biome * 10 + (wk === 'lago' ? 1 : wk === 'rio' ? 2 : 0);
        if (bk !== curBiome * 10 + (curWK === 'lago' ? 1 : curWK === 'rio' ? 2 : 0)) {
          if (bk !== pendBiome) { pendBiome = bk; pendT = 0; }
          pendT += 0.2;
          // hay que quedarse unos segundos en el bioma nuevo para que cambie (en el borde iba y venía y bajaban los FPS); el título grande no se repite antes de 2 minutos
          if (pendT >= (ti.biome !== curBiome ? 2.4 : 0.8)) { var nb = ti.biome !== curBiome; curBiome = ti.biome; curWK = wk; setBiome(curBiome); var bkk = bk + ''; if ((nb || wk) && !(gT - (bnLast[bkk] === undefined ? -1e9 : bnLast[bkk]) < 120)) { bnLast[bkk] = gT; banner(curBiome); } }
        } else pendBiome = -1;
      }
      if (landed && mapT <= 0 && devMap) { mapT = 0.25; mapSync(7); drawMap(mctx, mini.width, mini.height); if (bigOn) drawBig(); }
      if (lostPos && base && base.core()) { lostPos = false; var lc = base.core(); teleport(lc.x, lc.y + 3, 'tu base'); }
      if (landed && saveT <= 0) { saveT = 3; savePos(); }
      wk1.js = performance.now() - tStart;
      devTick(rawMs, wk1.js, dt);
    }
    function fxMerged() { var m = {}; for (var k in fx) m[k] = fx[k]; for (k in fxOv) m[k] = fxOv[k]; return m; }

    function start() {
      running = true; paused = false; keys = {};
      $('gPause').classList.remove('on');
      if (!landed) { $('gLoad').classList.remove('hide'); $('gLbar').style.width = '0%'; }
      $('gBtns').style.display = touch ? '' : 'none'; $('gZoom').style.display = touch ? '' : 'none';
      $('gHelp').style.display = touch ? 'none' : '';
      if (Net) Net.attach(netApi);
    }
    function stop() { if (base) base.flush(); if (Net) Net.detach(); clearPeers(); devCancel(); devUI.cancelled(); devUI.show(false); running = false; keys = {}; turboOff(); o.audio.motor && o.audio.motor(0, false); }
    function dispose(noSave) {
      if (noSave && base && base.noSave) base.noSave();
      stop();
      listeners.forEach(function (l) { l[0].removeEventListener(l[1], l[2], l[3]); });
      if (base) base.dispose(noSave);
      R.dispose();
    }
    function stat() {
      var st = R.stats(), nowT = performance.now();
      while (hitchLog.length && nowT - hitchLog[0].t > 20000) hitchLog.shift();
      var hs = '';
      if (hitchLog.length) {
        var c = {}; hitchLog.forEach(function (h) { h.c.forEach(function (k) { c[k] = (c[k] || 0) + 1; }); });
        hs = ' · tirones 20 s: ' + hitchLog.length + ' (' + Object.keys(c).sort(function (a, b) { return c[b] - c[a]; }).map(function (k) { return k + ' ' + c[k]; }).join(', ') + ')';
      }
      return (test ? 'PRUEBA · ' : '') + 'suelo ' + (st.visHi + st.visLod) + '/' + st.want + ' · HD ' + st.visHi + (st.err ? ' · errores ' + st.err : '') + hs;
    }
    function setFx(f) { fx = f || {}; }
    return { start: start, stop: stop, frame: frame, dispose: dispose, faction: o.faction.id, quality: o.quality, seed: (o.world && o.world.seed) | 0, isPaused: function () { return paused; }, stat: stat, setFx: setFx,
      devStart: devStart, devCancel: devCancel, devRunning: function () { return !!test; }, isLanded: function () { return landed; } };
  }

  root.ExorGame = { create: create, SEED: WORLD_SEED };
})(window);

;(function (r) { (r.__EXV = r.__EXV || {})['game.js'] = '0.7.29.6'; /*EXV*/ })(typeof window !== 'undefined' ? window : globalThis);
