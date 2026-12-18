// Exploración del mundo: un dron de tu facción recorre el planeta. El mundo se genera por chunks
// alrededor tuyo mientras avanzas.
(function (root) {
  'use strict';
  var WORLD_SEED = 1337;
  var SPEED = 9, TURBO = 22; // casillas por segundo

  function create(o) {
    var gl = o.gl, $ = function (id) { return document.getElementById(id); };
    var touch = o.touch;
    var R = root.ExorRender.create(gl, {
      seed: WORLD_SEED, faction: o.faction.color,
      // alta: cada chunk en 4 piezas de 512 (más nítido); media: 1 pieza de 512; baja: 1 de 256
      tile: o.quality === 'baja' ? 256 : 512,
      sub: o.quality === 'alta' ? 2 : 1,
      hiCap: o.quality === 'alta' ? (touch ? 16 : 28) : o.quality === 'media' ? 28 : 40,
      tilesPerFrame: touch ? 1 : 2
    });
    var fx = o.fx || {};
    var dayT = +(o.load('day', '0.30')); if (!isFinite(dayT)) dayT = 0.30;
    var DAY_LEN = 720; // segundos por día completo
    var world = R.world, BIOMES = root.ExorWorld.BIOMES, CS = root.ExorWorld.CS;

    var pos = null;
    var saved = (o.load('pos', '') || '').split(',');
    if (saved.length === 3 && +saved[2] === WORLD_SEED && isFinite(+saved[0]) && isFinite(+saved[1])) pos = { x: +saved[0], y: +saved[1] };
    if (!pos) pos = world.findSpawn();
    var cam = { x: pos.x, y: pos.y };
    var vel = { x: 0, y: 0 }, ang = 0, rot = 0, time = 0;
    var zoom = 0, zoomT = 0; // píxeles CSS por casilla
    var running = false, paused = false, landed = false, landT = 0;
    var keys = {}, padTurbo = false, padMove = { x: 0, y: 0 }, touchTurbo = false;
    var joy = { id: null, ox: 0, oy: 0, x: 0, y: 0 };
    var pointers = new Map(), pinch = null;

    function zoomLimits(Wc, Hc) {
      return [Math.max(10, Wc / 110, Hc / 90), 64];
    }
    function clampZoom(z, Wc, Hc) { var l = zoomLimits(Wc, Hc); return Math.min(l[1], Math.max(l[0], z)); }

    // ---------- Entrada ----------
    function onKey(e, down) {
      if (!running) return;
      var k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if (down) {
        if (k === 'Escape' || (k === 'p' && !paused)) { togglePause(); e.preventDefault(); return; }
        if (paused) {
          if (k === 'Enter' || k === ' ') { var a = document.activeElement; if (a && a.closest && a.closest('#gPause')) a.click(); else togglePause(); e.preventDefault(); }
          if (k === 'ArrowUp' || k === 'ArrowDown' || k === 'w' || k === 's' || k === 'Tab') { cyclePause(); e.preventDefault(); }
          return;
        }
        if (k === 'm') { toggleBig(); return; }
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
    function tdown(e) {
      o.audio.start();
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      try { tl.setPointerCapture(e.pointerId); } catch (er) {}
      if (pointers.size === 2) {
        var p = Array.from(pointers.values());
        pinch = { d: Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y), z: zoomT };
        joy.id = null; showJoy(false);
        return;
      }
      if (e.pointerType !== 'mouse' && joy.id === null) {
        joy.id = e.pointerId; joy.ox = e.clientX; joy.oy = e.clientY; joy.x = 0; joy.y = 0; showJoy(true);
      }
    }
    function tmove(e) {
      if (!pointers.has(e.pointerId)) return;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pinch && pointers.size >= 2) {
        var p = Array.from(pointers.values());
        var d = Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y);
        zoomT = clampZoom(pinch.z * d / Math.max(pinch.d, 1), innerWidth, innerHeight);
        return;
      }
      if (e.pointerId === joy.id) {
        var dx = e.clientX - joy.ox, dy = e.clientY - joy.oy, L = Math.hypot(dx, dy), max = 56;
        if (L > max) { joy.ox += dx * (1 - max / L); joy.oy += dy * (1 - max / L); dx = e.clientX - joy.ox; dy = e.clientY - joy.oy; L = max; }
        joy.x = dx / max; joy.y = dy / max;
        placeJoy();
      }
    }
    function tup(e) {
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
    on(tb, 'pointerdown', turboOn); on(tb, 'pointerup', turboOff); on(tb, 'pointercancel', turboOff); on(tb, 'pointerleave', turboOff);
    on($('gZin'), 'click', function () { zoomBy(1.3); o.audio.blip('hover'); });
    on($('gZout'), 'click', function () { zoomBy(1 / 1.3); o.audio.blip('hover'); });
    on($('gMenu'), 'click', function () { togglePause(); });
    on($('gResume'), 'click', function () { togglePause(); });
    on($('gExit'), 'click', function () { exit(); });
    on($('gMapBox'), 'click', function () { toggleBig(); });
    on($('gBig'), 'click', function () { toggleBig(); });

    function togglePause() {
      if (!landed) return;
      paused = !paused;
      $('gPause').classList.toggle('on', paused);
      o.audio.blip(paused ? 'click' : 'back');
      keys = {};
      if (paused) setTimeout(function () { $('gResume').focus(); }, 30);
    }
    function cyclePause() {
      var a = document.activeElement;
      (a === $('gResume') ? $('gExit') : $('gResume')).focus();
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
        if (paused && now.a && !padPrev.a) { var a = document.activeElement; if (a && a.closest && a.closest('#gPause')) a.click(); }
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
    var hudT = 0, mapT = 0, saveT = 0, curBiome = -1, pendBiome = -1, pendT = 0, bannerT = 0;
    var thumbsID = new Map();
    function thumbData(key) {
      var id = thumbsID.get(key);
      if (id) return id;
      var px = R.thumbs.get(key); if (!px) return null;
      if (thumbsID.size > 9000) thumbsID.clear();
      id = new ImageData(px, 16, 16); thumbsID.set(key, id);
      return id;
    }
    var mini = $('gMini'), mctx = mini.getContext('2d');
    function drawMap(ctx, cw, ch, scaleChunk, showGrid) {
      ctx.fillStyle = '#05080e'; ctx.fillRect(0, 0, cw, ch);
      var px = pos.x / CS, py = pos.y / CS;
      var nx = Math.ceil(cw / 16 / 2) + 1, ny = Math.ceil(ch / 16 / 2) + 1;
      var bx = Math.floor(px), by = Math.floor(py);
      for (var j = -ny; j <= ny; j++) for (var i = -nx; i <= nx; i++) {
        var cx = bx + i, cy = by + j, id = thumbData(cx + ',' + cy);
        if (!id) continue;
        var x = Math.round(cw / 2 + (cx - px) * 16), y = Math.round(ch / 2 + (cy - py) * 16);
        ctx.putImageData(id, x, y);
      }
      // jugador
      ctx.save(); ctx.translate(cw / 2, ch / 2); ctx.rotate(ang);
      ctx.fillStyle = o.faction.color; ctx.strokeStyle = '#000'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(5, 5); ctx.lineTo(0, 2.5); ctx.lineTo(-5, 5); ctx.closePath(); ctx.stroke(); ctx.fill();
      ctx.restore();
    }
    function drawBig() {
      var c = $('gBigC'), s = Math.min(innerWidth, innerHeight) * 0.86;
      var n = Math.min(1024, Math.round(s / 16) * 16);
      c.width = n; c.height = n; c.style.width = s + 'px'; c.style.height = s + 'px';
      var ctx = c.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      drawMap(ctx, n, n, 16);
    }
    function setBiome(b) {
      var B = BIOMES[b];
      $('gBiomeName').textContent = B.name.toUpperCase();
      $('gBiomeDesc').textContent = B.desc;
      $('gBiome').style.setProperty('--bc', B.map);
    }
    function banner(b) {
      var B = BIOMES[b];
      $('gBannerT').textContent = B.name.toUpperCase();
      $('gBannerD').textContent = B.desc;
      var el = $('gBanner'); el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
      bannerT = 4.2;
      o.audio.blip('hover');
    }
    function savePos() { o.save('pos', pos.x.toFixed(1) + ',' + pos.y.toFixed(1) + ',' + WORLD_SEED); o.save('day', dayT.toFixed(4)); }

    // ---------- Cuadro ----------
    function frame(dt, Wc, Hc, scale) {
      if (!running) return;
      time += dt;
      pollPad();
      if (!zoom) { zoomT = clampZoom(Math.min(Wc, Hc) / (touch ? 13 : 17), Wc, Hc); zoom = zoomT; }
      zoomT = clampZoom(zoomT, Wc, Hc);
      zoom += (zoomT - zoom) * (1 - Math.pow(0.0005, dt));

      // movimiento
      var mx = 0, my = 0;
      if (!paused && landed && !bigOn) {
        if (keys.w || keys.ArrowUp) my -= 1; if (keys.s || keys.ArrowDown) my += 1;
        if (keys.a || keys.ArrowLeft) mx -= 1; if (keys.d || keys.ArrowRight) mx += 1;
        mx += joy.x + padMove.x; my += joy.y + padMove.y;
      }
      var L = Math.hypot(mx, my); if (L > 1) { mx /= L; my /= L; L = 1; }
      var turbo = keys.Shift || padTurbo || touchTurbo;
      var sp = turbo ? TURBO : SPEED;
      var k = 1 - Math.pow(0.004, dt);
      vel.x += (mx * sp - vel.x) * k; vel.y += (my * sp - vel.y) * k;
      pos.x += vel.x * dt; pos.y += vel.y * dt;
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
      o.audio.motor && o.audio.motor(landed && !paused ? 0.25 + Math.min(spd / TURBO, 1) * 0.75 : 0, turbo);

      // mundo
      var W = Math.round(Wc * scale), H = Math.round(Hc * scale), zd = zoom * scale;
      var prog = R.update(cam, W / zd / 2, H / zd / 2, pos, bigOn ? 32 : 7);
      if (!landed) {
        $('gLbar').style.width = Math.round(prog * 100) + '%';
        if (prog >= 1) {
          landT += dt;
          if (landT > 0.25) {
            landed = true; $('gLoad').classList.add('hide');
            var info = world.tileInfo(pos.x, pos.y);
            curBiome = info.biome; setBiome(curBiome); banner(curBiome);
            setTimeout(function () { $('gHelp').classList.add('gone'); }, 9000);
          }
        }
      }
      var bob = 1 + Math.sin(time * 2.1) * 0.04;
      if (landed && !paused) dayT = (dayT + dt / DAY_LEN) % 1;
      R.draw(cam, zd, W, H, time, { x: pos.x, y: pos.y, ang: ang, rot: rot, alt: bob, size: 2.0 },
        { fx: fx, day: dayT, biome: landed ? curBiome : -1, dt: dt });

      // HUD
      hudT -= dt; mapT -= dt; saveT -= dt;
      if (bannerT > 0) { bannerT -= dt; if (bannerT <= 0) $('gBanner').classList.remove('on'); }
      if (landed && hudT <= 0) {
        hudT = 0.2;
        var ti = world.tileInfo(pos.x, pos.y);
        $('gCoord').textContent = 'X ' + Math.floor(pos.x) + '  ·  Y ' + Math.floor(-pos.y);
        if (ti.biome !== curBiome) {
          if (ti.biome !== pendBiome) { pendBiome = ti.biome; pendT = 0; }
          pendT += 0.2;
          if (pendT >= 0.8) { curBiome = ti.biome; setBiome(curBiome); banner(curBiome); }
        } else pendBiome = -1;
      }
      if (landed && mapT <= 0) { mapT = 0.25; drawMap(mctx, mini.width, mini.height); if (bigOn) drawBig(); }
      if (landed && saveT <= 0) { saveT = 3; savePos(); }
    }

    function start() {
      running = true; paused = false; keys = {};
      $('gPause').classList.remove('on');
      if (!landed) { $('gLoad').classList.remove('hide'); $('gLbar').style.width = '0%'; }
      $('gBtns').style.display = touch ? '' : 'none';
      $('gHelp').style.display = touch ? 'none' : '';
    }
    function stop() { running = false; keys = {}; turboOff(); o.audio.motor && o.audio.motor(0, false); }
    function dispose() {
      stop();
      listeners.forEach(function (l) { l[0].removeEventListener(l[1], l[2], l[3]); });
      R.dispose();
    }
    function stat() {
      var st = R.stats();
      return 'suelo ' + (st.visHi + st.visLod) + '/' + st.want + ' · HD ' + st.visHi + (st.err ? ' · errores ' + st.err : '');
    }
    function setFx(f) { fx = f || {}; }
    return { start: start, stop: stop, frame: frame, dispose: dispose, faction: o.faction.id, quality: o.quality, isPaused: function () { return paused; }, stat: stat, setFx: setFx };
  }

  root.ExorGame = { create: create, SEED: WORLD_SEED };
})(window);
