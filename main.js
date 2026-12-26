(function () {
  'use strict';
  // revisión al iniciar: si el navegador mezcló archivos de dos versiones, se bajan de nuevo y se recarga (una vez)
  (window.__EXV = window.__EXV || {})['main.js'] = '0.7.29.6'; /*EXV*/
  if (window.ExorCheck && window.ExorCheck.fixVersions()) return;

  // ---------- Facciones ----------
  var FACTIONS = [
    { id: 'zyrkat', name: 'ZYRKAT', tag: 'Facción', color: '#8dff9e', rgb: [141, 255, 158],
      desc: 'Historia, unidades y ventajas por definir.', emblem: 'claw' },
    { id: 'f2', name: 'FACCIÓN II', tag: 'Nombre pendiente', color: '#ffa25a', rgb: [255, 162, 90],
      desc: 'Historia, unidades y ventajas por definir.', emblem: 'shield' },
    { id: 'f3', name: 'FACCIÓN III', tag: 'Nombre pendiente', color: '#78aaff', rgb: [120, 170, 255],
      desc: 'Historia, unidades y ventajas por definir.', emblem: 'star' }
  ];
  window.ExorFactions = FACTIONS;
  var EMBLEMS = {
    claw: '<svg viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-linejoin="round">' +
      '<polygon points="50,4 90,27 90,73 50,96 10,73 10,27" stroke-width="2.5"/>' +
      '<polygon points="50,14 81,32 81,68 50,86 19,68 19,32" stroke-width="1" opacity=".45"/>' +
      '<path d="M34 28 C40 44 40 58 32 74" stroke-width="5" stroke-linecap="round"/>' +
      '<path d="M50 24 C56 42 56 60 48 78" stroke-width="5" stroke-linecap="round"/>' +
      '<path d="M66 28 C72 44 72 58 64 74" stroke-width="5" stroke-linecap="round"/></svg>',
    shield: '<svg viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-linejoin="round">' +
      '<path d="M50 5 L88 18 L84 58 C80 76 66 88 50 95 C34 88 20 76 16 58 L12 18 Z" stroke-width="2.5"/>' +
      '<path d="M50 15 L79 25 L76 56 C73 70 63 80 50 86 C37 80 27 70 24 56 L21 25 Z" stroke-width="1" opacity=".45"/>' +
      '<path d="M30 40 L50 54 L70 40" stroke-width="5" stroke-linecap="round"/>' +
      '<path d="M34 56 L50 67 L66 56" stroke-width="5" stroke-linecap="round"/></svg>',
    star: '<svg viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-linejoin="round">' +
      '<circle cx="50" cy="50" r="44" stroke-width="2.5"/><circle cx="50" cy="50" r="34" stroke-width="1" opacity=".45"/>' +
      '<path d="M50 16 L57 43 L84 50 L57 57 L50 84 L43 57 L16 50 L43 43 Z" stroke-width="4"/>' +
      '<circle cx="50" cy="50" r="5" fill="currentColor" stroke="none"/></svg>'
  };
  window.ExorEmblems = EMBLEMS;
  var CHECK = '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';

  // ---------- Ajustes guardados ----------
  var mem = {};
  function load(k, d) { if (k in mem) return mem[k]; try { var v = localStorage.getItem('exoryss_' + k); return v === null ? d : v; } catch (e) { return d; } }
  function save(k, v) { mem[k] = v; try { localStorage.setItem('exoryss_' + k, v); } catch (e) {} }
  var settings = {
    quality: load('quality', ''),
    spin: load('spin', 'lento'),
    sound: load('sound', 'on'),
    fps: load('fps', 'on'),
    // límite de cuadros: 120 por defecto (pedido de Mewtty); 60 da un ritmo más parejo en teléfonos que no alcanzan 120
    fpsmax: load('fpsmax2', '') ? load('fpsmax', '120') : '120',
    autores: load('autores', 'on'),
    // efectos del terreno: todos encendidos por defecto
    fxClima: load('fxClima', 'on'),
    fxPasto: load('fxPasto', 'on'),
    fxAgua: load('fxAgua', 'on'),
    fxSombras: load('fxSombras', 'on'),
    fxDia: load('fxDia', 'on'),
    fxDetalle: load('fxDetalle', 'on')
  };
  function fxFlags() {
    return {
      clima: settings.fxClima !== 'off', pasto: settings.fxPasto !== 'off', agua: settings.fxAgua !== 'off',
      sombras: settings.fxSombras !== 'off', detalle: settings.fxDetalle !== 'off'
    };
  }
  var SPIN = { lento: 0.018, normal: 0.034, rapido: 0.075 };

  var $ = function (id) { return document.getElementById(id); };
  var canvas = $('c');
  var gl = null, renderer = null, maxTex = 2048;

  // ---------- WebGL ----------
  function initGL() {
    var opts = { antialias: false, alpha: false, depth: false, stencil: false, premultipliedAlpha: false, powerPreference: 'high-performance' };
    gl = canvas.getContext('webgl', opts) || canvas.getContext('experimental-webgl', opts);
    if (!gl) return false;
    maxTex = gl.getParameter(gl.MAX_TEXTURE_SIZE) || 2048;
    return true;
  }
  // ---------- Prueba gráfica rápida (la primera vez): elige ALTA, MEDIA o BAJA ----------
  // Dibuja 3 veces una imagen de 1024 x 1024 con un cálculo parecido al del suelo y mide cuánto tarda.
  var SIM_LOW = /[?&]simular=gama-?baja/i.test(location.search);
  function gpuBench() {
    try {
      var VS = 'attribute vec2 p; void main(){ gl_Position = vec4(p,0.,1.); }';
      var FS = ['precision highp float; uniform float uK;',
        'float h(vec2 p){ p = mod(p,256.); vec3 q = fract(vec3(p.xyx)*0.1031); q += dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }',
        'float vn(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1.,0.)),u.x), mix(h(i+vec2(0.,1.)),h(i+vec2(1.,1.)),u.x), u.y); }',
        'void main(){ vec2 P = gl_FragCoord.xy*0.05 + uK; float a = 0.;',
        '  for(int k=0;k<20;k++){ a += vn(P*(1.+float(k)*0.37) + a); }',
        '  for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 o=vec2(float(x),float(y)); a += h(floor(P)+o)*0.01; }',
        '  gl_FragColor = vec4(fract(a), fract(a*1.7), 0., 1.); }'].join('\n');
      function sh(t, src) { var s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); return s; }
      var pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS));
      gl.bindAttribLocation(pr, 0, 'p'); gl.linkProgram(pr);
      if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return -1;
      var N = 1024, tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      var fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      var vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      gl.useProgram(pr); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.viewport(0, 0, N, N);
      var px = new Uint8Array(4), uK = gl.getUniformLocation(pr, 'uK'), ms = 0;
      for (var i = 0; i < 4; i++) {
        var t0 = performance.now();
        gl.uniform1f(uK, i * 3.1); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        var d = performance.now() - t0;
        if (i > 0) ms += d; // la primera vuelta solo calienta
        if (d > 200) { ms = d * 3; break; } // muy lento: no hace falta seguir
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.disableVertexAttribArray(0);
      gl.deleteFramebuffer(fb); gl.deleteTexture(tex); gl.deleteBuffer(vb); gl.deleteProgram(pr);
      return ms;
    } catch (e) { return -1; }
  }
  var benchMs = -1, simProg = null;
  // Simular gama baja (?simular=gama-baja): cada cuadro gasta 4 ms de código y repite un cálculo pesado sobre la pantalla,
  // como haría un teléfono con un procesador gráfico débil. Sirve para probar la resolución automática y los tirones.
  function simLowLoad() {
    var t0 = performance.now(); while (performance.now() - t0 < 4) {}
    try {
      if (!simProg) {
        var sh = function (t, s) { var o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; };
        simProg = gl.createProgram();
        gl.attachShader(simProg, sh(gl.VERTEX_SHADER, 'attribute vec2 p; void main(){ gl_Position = vec4(p,0.,1.); }'));
        gl.attachShader(simProg, sh(gl.FRAGMENT_SHADER, 'precision mediump float; void main(){ float a=0.; vec2 p=gl_FragCoord.xy; for(int k=0;k<60;k++){ a=fract(sin(dot(p+a,vec2(12.9898,78.233)))*43758.5); } gl_FragColor=vec4(0.,0.,0.,a*0.0); }'));
        gl.bindAttribLocation(simProg, 0, 'p'); gl.linkProgram(simProg);
        simProg.vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, simProg.vb);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height);
      gl.useProgram(simProg); gl.bindBuffer(gl.ARRAY_BUFFER, simProg.vb);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.disable(gl.BLEND);
    } catch (e) {}
  }
  function defaultQuality() {
    if (SIM_LOW) { benchMs = 999; return 'baja'; }
    var saved = load('qbench1', '');
    benchMs = saved ? parseFloat(saved) : gpuBench();
    if (!saved && benchMs > 0) save('qbench1', benchMs.toFixed(1));
    var mem = navigator.deviceMemory || 8, cores = navigator.hardwareConcurrency || 8;
    // Límites aproximados (se ajustarán con más teléfonos): menos de 15 ms = ALTA, menos de 45 ms = MEDIA, más = BAJA
    // Medidos: Mali-G615 MC2 = 40,7 ms y va a 60 FPS en MEDIA. Límites: menos de 20 ms = ALTA, menos de 60 ms = MEDIA, más = BAJA
    var q = benchMs < 0 ? 'media' : benchMs < 20 ? 'alta' : benchMs < 60 ? 'media' : 'baja';
    if (mem <= 2 || maxTex < 4096) q = 'baja';
    else if ((mem < 4 || cores <= 4) && q === 'alta') q = 'media';
    return q;
  }
  function texSize() {
    var s = settings.quality === 'alta' ? 4096 : settings.quality === 'media' ? 2048 : 1024;
    return Math.min(s, maxTex);
  }
  function renderScale() {
    var dpr = window.devicePixelRatio || 1;
    var cap = settings.quality === 'alta' ? 2 : settings.quality === 'media' ? 1.5 : 1;
    return Math.min(dpr, cap) * scaleMul * (screenName === 'game' ? autoRes : 1);
  }

  var baking = true, bakeStart = 0;
  function startBake() {
    if (renderer) renderer.dispose();
    renderer = window.PlanetRenderer.create(gl, { size: texSize(), seed: [3.7, -1.2, 8.4] });
    baking = true;
    bakeStart = performance.now();
  }

  // ---------- Tamaño y posición del planeta según la pantalla ----------
  var W = 0, H = 0, scale = 1, scaleMul = 1;
  // Resolución automática: si el juego va lento (menos de ~40 FPS) baja la resolución por pasos; si sobra, la sube.
  var autoRes = 1, arAcc = 0, arN = 0, arT = 0, arGood = 0, arBad = 0, arLand = 0;
  function autoResTick(dtMs, now) {
    if (settings.autores === 'off') { if (autoRes !== 1) { autoRes = 1; resize(); } return; }
    arAcc += Math.min(dtMs, 100); arN++;
    if (now - arT < 2500) return;
    var avg = arAcc / Math.max(1, arN); arAcc = 0; arN = 0; arT = now;
    if (game && game.isPaused && game.isPaused()) { arBad = 0; return; }
    // los primeros 8 s después de aterrizar no cuentan (se está preparando el terreno)
    if (!game || !game.isLanded || !game.isLanded()) { arLand = 0; arBad = 0; return; }
    if (!arLand) arLand = now;
    if (now - arLand < 8000) return;
    // baja solo si va lento dos veces seguidas; sube si va al ritmo de la pantalla (60 Hz = 16,7 ms también cuenta)
    if (avg > 25) { arGood = 0; if (++arBad >= 2 && autoRes > 0.55) { autoRes = Math.max(0.55, Math.round((autoRes - 0.15) * 100) / 100); arBad = 0; resize(); } }
    else if (avg < Math.max(15, rawI * 1.12) && autoRes < 1) { arBad = 0; if (++arGood >= 4) { autoRes = Math.min(1, Math.round((autoRes + 0.1) * 100) / 100); arGood = 0; resize(); } }
    else { arGood = 0; arBad = 0; }
  }
  window.exorAutoRes = function () { return autoRes; };
  function setScaleMul(k) { scaleMul = k; resize(); }
  function resize() {
    W = window.innerWidth; H = window.innerHeight;
    scale = renderScale();
    canvas.width = Math.round(W * scale);
    canvas.height = Math.round(H * scale);
  }
  var screenName = 'menu';
  function target() {
    var portrait = W < H;
    var t;
    if (screenName === 'factions' || screenName === 'dest') {
      // planeta chico asomando abajo: antes era gigante y bajaba mucho los FPS en celular
      var r3 = Math.min(W, H) * (portrait ? 0.42 : 0.36); t = { x: W * 0.5, y: H + r3 * 0.45, r: r3 };
    } else if (portrait) {
      var shortP = H < 640;
      t = { x: W * 0.5, y: H * (shortP ? 0.25 : 0.29), r: Math.min(W * 0.40, H * (shortP ? 0.18 : 0.21)) };
    } else {
      var side = screenName === 'menu' ? 0.665 : 0.70;
      t = { x: W * side, y: H * 0.52, r: Math.min(H * 0.40, W * 0.29) };
    }
    return t;
  }
  var cur = null;

  // ---------- Estado de animación ----------
  var spin = 0.6, spinVel = 0, cloudSpin = 0, time = 0, fade = 0;
  var atmo = [0.32, 0.60, 1.0], atmoTarget = [0.32, 0.60, 1.0];
  var parallax = { x: 0, y: 0, tx: 0, ty: 0 };
  var dragging = false, lastX = 0, lastT = 0;

  canvas.addEventListener('pointerdown', function (e) {
    if (screenName === 'game') return;
    dragging = true; lastX = e.clientX; lastT = performance.now();
    try { canvas.setPointerCapture(e.pointerId); } catch (er) {}
    audio.start();
  });
  canvas.addEventListener('pointermove', function (e) {
    if (e.pointerType === 'mouse') {
      parallax.tx = (e.clientX / W - 0.5);
      parallax.ty = (e.clientY / H - 0.5);
    }
    if (!dragging || !cur) return;
    var now = performance.now();
    var dx = e.clientX - lastX;
    var d = dx / Math.max(cur.r, 80) * 1.1;
    spin -= d;
    var dt = Math.max(now - lastT, 1) / 1000;
    spinVel = spinVel * 0.6 + (-d / dt) * 0.4;
    lastX = e.clientX; lastT = now;
  });
  function endDrag() { dragging = false; }
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);

  // ---------- Bucle ----------
  var last = performance.now(), lastDraw = 0, lastRaw = 0, rawI = 16.7, fpsAcc = 0, fpsN = 0, fpsT = 0, fpsWorst = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    rawI += (Math.min(40, Math.max(4, now - lastRaw)) - rawI) * 0.05; lastRaw = now;
    // frecuencia real que el navegador le da al juego (para el informe de /opt)
    var hzNow = 1000 / rawI; window.exorHz = { now: hzNow, max: Math.max((window.exorHz && window.exorHz.max) || 0, hzNow), cap: settings.fpsmax };
    var dt = Math.min((now - last) / 1000, 0.1);
    if (now - last > fpsWorst) fpsWorst = now - last;
    last = now;
    if (!gl || !renderer || gl.isContextLost()) return;

    if (baking) {
      var p = renderer.bake(settings.quality === 'baja' ? 600000 : 1300000);
      $('lbar').style.width = Math.round(p * 100) + '%';
      if (p >= 1) {
        baking = false;
        if (!document.body.classList.contains('ready')) {
          setTimeout(function () {
            $('loader').classList.add('hide');
            document.body.classList.add('ready');
            focusFirst();
          }, 250);
        }
      } else if (!document.body.classList.contains('ready')) {
        return;
      }
    }

    if (screenName === 'space' || screenName === 'trans') return; // menú y juego separados: aquí no se dibuja el planeta
    if (screenName === 'game' && game) {
      // Ritmo parejo: con límite de 60, en pantallas rápidas se dibuja uno de cada 2 (o 3) refrescos,
      // así cada cuadro dura lo mismo en vez de alternar entre 8, 17 y 25 ms.
      var capMs = settings.fpsmax === '60' ? 16.7 : settings.fpsmax === '120' ? 8.33 : 0;
      if (capMs && rawI < capMs * 0.57 && now - lastDraw < capMs - rawI * 0.6) { last = lastDraw; return; }
      dt = Math.min((now - lastDraw) / 1000, 0.1); lastDraw = now;
      if (SIM_LOW) simLowLoad();
      game.frame(dt, W, H, scale);
      fpsCount(dt, now);
      autoResTick(dt * 1000, now);
      return;
    }

    time += dt;
    var base = SPIN[settings.spin] || SPIN.normal;
    if (!dragging) {
      spinVel *= Math.pow(0.08, dt);
      spin += (base + spinVel) * dt;
    }
    cloudSpin += 0.006 * dt;
    fade = Math.min(1, fade + dt * 0.6);

    var t = target();
    if (!cur) cur = { x: t.x, y: t.y, r: t.r };
    var k = 1 - Math.pow(0.0015, dt);
    cur.x += (t.x - cur.x) * k; cur.y += (t.y - cur.y) * k; cur.r += (t.r - cur.r) * k;
    parallax.x += (parallax.tx - parallax.x) * (1 - Math.pow(0.05, dt));
    parallax.y += (parallax.ty - parallax.y) * (1 - Math.pow(0.05, dt));
    for (var i = 0; i < 3; i++) atmo[i] += (atmoTarget[i] - atmo[i]) * (1 - Math.pow(0.1, dt));

    var px = (cur.x - parallax.x * Math.min(W, H) * 0.025) * scale;
    var py = (H - (cur.y - parallax.y * Math.min(W, H) * 0.02)) * scale;
    var ma = time * 0.05 + 2.2;
    var moon = [Math.cos(ma) * 1.8, Math.sin(ma) * 0.42 + 0.28, Math.sin(ma), time * 0.02];
    renderer.draw(canvas.width, canvas.height, {
      time: time, dpr: scale, cx: px, cy: py, r: cur.r * scale,
      spin: spin, cloudSpin: cloudSpin, atmo: atmo, moon: moon,
      skyRot: time * 0.004 + parallax.x * 0.03, fade: fade
    });

    fpsCount(dt, now);
  }
  function fpsCount(dt, now) {
    if (settings.fps !== 'on') return;
    fpsAcc += dt; fpsN++;
    // además del promedio, el cuadro más lento del último medio segundo (eso es lo que se siente como tirón)
    if (now - fpsT > 500) { $('fps').textContent = Math.round(fpsN / fpsAcc) + ' FPS · peor ' + Math.round(fpsWorst) + ' ms' + (screenName === 'game' && autoRes < 1 ? ' · res ' + Math.round(autoRes * 100) + '%' : '') + (screenName === 'game' && game && game.stat ? ' · ' + game.stat() : ''); fpsAcc = 0; fpsN = 0; fpsT = now; fpsWorst = 0; }
  }

  // ---------- Sonido (todo sintetizado) ----------
  // ---------- disparo de 20 mm hecho por código (referencia: el audio que mandó Mewtty) ----------
  // chasquido agudo al principio, golpe grave con un poco de distorsión, estallido medio, y una cola larga que se apaga despacio
  // con dos o tres ecos más apagados, como en campo abierto
  var GUN_NOISE = null;
  window.ExorGunSfx = function (ctx, dest, t, k) {
    if (!GUN_NOISE || GUN_NOISE.sampleRate !== ctx.sampleRate) { var n = Math.floor(ctx.sampleRate * 6), bf = ctx.createBuffer(1, n, ctx.sampleRate), d = bf.getChannelData(0), br = 0; for (var i = 0; i < n; i++) { var w = Math.random() * 2 - 1; br = 0.985 * br + 0.015 * w; d[i] = w * 0.6 + br * 5; } GUN_NOISE = bf; } /* ruido con algo de grave */
    function noise(dur, at) { var s = ctx.createBufferSource(); s.buffer = GUN_NOISE; s.start(at || t, Math.random() * 0.8, dur); return s; }
    function env(g, peak, att, dec, at) { var t0 = at || t; g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(peak, t0 + att); g.gain.exponentialRampToValueAtTime(0.0001, t0 + att + dec); }
    function filt(type, f, q) { var x = ctx.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = q || 0.7; return x; }
    var out = ctx.createGain(); out.gain.value = 1.15; out.connect(dest);
    // ecos de campo abierto: un rebote corto y después ecos largos que se van apagando y oscureciendo
    var dl = ctx.createDelay(1.5), fb = ctx.createGain(), lp = filt('lowpass', 700), wet = ctx.createGain(); dl.delayTime.value = 0.38 + Math.random() * 0.08; fb.gain.value = 0.5; wet.gain.value = 0.7;
    dl.connect(lp); lp.connect(fb); fb.connect(dl); lp.connect(wet); wet.connect(out);
    var sl = ctx.createDelay(0.3), slg = ctx.createGain(), slf = filt('lowpass', 1800); sl.delayTime.value = 0.085; slg.gain.value = 0.45; sl.connect(slf); slf.connect(slg); slg.connect(out);
    // 1) chasquido supersónico, doble capa
    var c1 = noise(0.15), f1 = filt('highpass', 2400), g1 = ctx.createGain(); env(g1, 0.85, 0.0015, 0.09); c1.connect(f1); f1.connect(g1); g1.connect(out); g1.connect(sl);
    var c1b = noise(0.2), f1b = filt('bandpass', 1500, 0.9), g1b = ctx.createGain(); env(g1b, 0.6, 0.002, 0.14); c1b.connect(f1b); f1b.connect(g1b); g1b.connect(out);
    // 2) golpe grave fuerte con distorsión, y un sub grave que tiembla más largo
    var o2 = ctx.createOscillator(), g2 = ctx.createGain(), ws = ctx.createWaveShaper(), cv = new Float32Array(256); for (var j = 0; j < 256; j++) { var xx = j / 128 - 1; cv[j] = Math.tanh(xx * 3.5); } ws.curve = cv;
    o2.type = 'sine'; o2.frequency.setValueAtTime(82, t); o2.frequency.exponentialRampToValueAtTime(30, t + 0.5); env(g2, 1, 0.003, 1.1); o2.connect(g2); g2.connect(ws); o2.start(t); o2.stop(t + 1.3);
    var n2 = noise(1.6), f2 = filt('lowpass', 300), g2b = ctx.createGain(); env(g2b, 1.1, 0.003, 1.3); n2.connect(f2); f2.connect(g2b); g2b.connect(ws); ws.connect(out); ws.connect(dl); ws.connect(sl);
    var o5 = ctx.createOscillator(), g5 = ctx.createGain(); o5.type = 'sine'; o5.frequency.setValueAtTime(46, t); o5.frequency.exponentialRampToValueAtTime(27, t + 1.4); env(g5, 0.7, 0.01, 1.6); o5.connect(g5); g5.connect(out); o5.start(t); o5.stop(t + 1.8);
    // 3) estallido medio
    var n3 = noise(0.8), f3 = filt('bandpass', 700, 0.8), g3 = ctx.createGain(); env(g3, 0.75, 0.003, 0.6); n3.connect(f3); f3.connect(g3); g3.connect(out); g3.connect(dl);
    // 4) cola larga: retumbo que se va apagando y oscureciendo (campo abierto)
    var n4 = noise(5), f4 = filt('lowpass', 1600), g4 = ctx.createGain(); f4.frequency.setValueAtTime(1600, t); f4.frequency.exponentialRampToValueAtTime(150, t + 4.5);
    g4.gain.setValueAtTime(0.0001, t); g4.gain.exponentialRampToValueAtTime(0.5, t + 0.07); g4.gain.setTargetAtTime(0.0001, t + 0.14, 1.25); n4.connect(f4); f4.connect(g4); g4.connect(out); g4.connect(dl);
    setTimeout(function () { try { out.disconnect(); fb.disconnect(); } catch (e) {} }, 8000);
  };

  var audio = (function () {
    var ctx = null, master = null, amb = null, started = false;
    function on() { return settings.sound === 'on'; }
    function start() {
      if (started) { if (ctx && ctx.state === 'suspended') ctx.resume(); return; }
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      started = true;
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination);
      amb = ctx.createGain(); amb.gain.value = 0.0; amb.connect(master);
      var lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 520; lp.Q.value = 0.6; lp.connect(amb);
      [[55, 'sine', 0.32], [82.41, 'sine', 0.2], [110.3, 'triangle', 0.08], [164.8, 'sine', 0.05]].forEach(function (v, i) {
        var o = ctx.createOscillator(); o.type = v[1]; o.frequency.value = v[0];
        var g = ctx.createGain(); g.gain.value = v[2];
        var l = ctx.createOscillator(); l.frequency.value = 0.05 + i * 0.031;
        var lg = ctx.createGain(); lg.gain.value = v[2] * 0.5;
        l.connect(lg); lg.connect(g.gain);
        o.connect(g); g.connect(lp); o.start(); l.start();
      });
      var lfo = ctx.createOscillator(); lfo.frequency.value = 0.035;
      var lfoG = ctx.createGain(); lfoG.gain.value = 240; lfo.connect(lfoG); lfoG.connect(lp.frequency); lfo.start();
      // viento suave
      var len = ctx.sampleRate * 4, nb = ctx.createBuffer(1, len, ctx.sampleRate), ch = nb.getChannelData(0), b = 0;
      for (var i = 0; i < len; i++) { b = b * 0.985 + (Math.random() * 2 - 1) * 0.015; ch[i] = b * 6; }
      var ns = ctx.createBufferSource(); ns.buffer = nb; ns.loop = true;
      var bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 380; bp.Q.value = 0.8;
      var ng = ctx.createGain(); ng.gain.value = 0.10;
      var nl = ctx.createOscillator(); nl.frequency.value = 0.07; var nlg = ctx.createGain(); nlg.gain.value = 0.06;
      nl.connect(nlg); nlg.connect(ng.gain); nl.start();
      ns.connect(bp); bp.connect(ng); ng.connect(amb); ns.start();
      amb.gain.setTargetAtTime(0.55, ctx.currentTime, 2.5);
      apply();
    }
    function apply() {
      if (!master) return;
      master.gain.setTargetAtTime(on() ? 0.9 : 0, ctx.currentTime, 0.4);
    }
    // disparo del cañón de 20 mm (ver ExorGunSfx): pasa por un compresor propio para que varios disparos seguidos no saturen
    var gunBus = null;
    function gun(k, near) { if (!ctx || !on() || !window.ExorGunSfx) return; if (!gunBus) { gunBus = ctx.createDynamicsCompressor(); gunBus.threshold.value = -14; gunBus.knee.value = 6; gunBus.ratio.value = 8; gunBus.attack.value = 0.002; gunBus.release.value = 0.25; gunBus.connect(master); }
      /* V0.7.29.6: con la cámara lejos suena como antes; al acercarla se suma una capa más fuerte y saturada (sin compresor), hasta el doble y algo más de cerca */
      var nr = Math.max(0, Math.min(1, +near || 0)), sIn = ctx.createGain(); sIn.connect(gunBus);
      if (nr > 0.04) { var ng = ctx.createGain(), ws = ctx.createWaveShaper(), dr = 1 + 5 * nr, cv = new Float32Array(1024); for (var ci = 0; ci < 1024; ci++) { var xv = ci / 511.5 - 1; cv[ci] = Math.tanh(xv * dr) / Math.tanh(dr); } ws.curve = cv; ws.oversample = '2x'; ng.gain.value = 0.25 + 1.35 * nr * nr; sIn.connect(ws); ws.connect(ng); ng.connect(master); }
      window.ExorGunSfx(ctx, sIn, ctx.currentTime, k); }
    function blip(type) {
      if (!ctx || !on()) return;
      var t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
      o.connect(g); g.connect(master);
      if (type === 'hover') {
        o.type = 'sine'; o.frequency.setValueAtTime(1800, t); o.frequency.exponentialRampToValueAtTime(1300, t + 0.04);
        g.gain.setValueAtTime(0.018, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
        o.start(t); o.stop(t + 0.07);
      } else if (type === 'back') {
        o.type = 'triangle'; o.frequency.setValueAtTime(520, t); o.frequency.exponentialRampToValueAtTime(260, t + 0.12);
        g.gain.setValueAtTime(0.06, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
        o.start(t); o.stop(t + 0.18);
      } else if (type === 'confirm') {
        o.disconnect();
        [392, 587.3, 784].forEach(function (f, i) {
          var oo = ctx.createOscillator(), gg = ctx.createGain(); oo.type = 'sine'; oo.frequency.value = f;
          oo.connect(gg); gg.connect(master);
          gg.gain.setValueAtTime(0.0001, t + i * 0.07); gg.gain.exponentialRampToValueAtTime(0.06, t + i * 0.07 + 0.02);
          gg.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.07 + 0.9);
          oo.start(t + i * 0.07); oo.stop(t + i * 0.07 + 1);
        });
      } else {
        o.type = 'triangle'; o.frequency.setValueAtTime(320, t); o.frequency.exponentialRampToValueAtTime(760, t + 0.09);
        g.gain.setValueAtTime(0.07, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
        o.start(t); o.stop(t + 0.2);
      }
    }
    // zumbido de los rotores del dron
    var mot = null;
    function motor(level, turbo) {
      if (!ctx) return;
      if (!mot) {
        if (level <= 0) return;
        mot = { g: ctx.createGain(), o1: ctx.createOscillator(), o2: ctx.createOscillator(), f: ctx.createBiquadFilter() };
        mot.g.gain.value = 0; mot.o1.type = 'sawtooth'; mot.o2.type = 'square'; mot.o1.frequency.value = 92; mot.o2.frequency.value = 138;
        mot.f.type = 'lowpass'; mot.f.frequency.value = 420; mot.f.Q.value = 2;
        var g2 = ctx.createGain(); g2.gain.value = 0.25;
        mot.o1.connect(mot.f); mot.o2.connect(g2); g2.connect(mot.f); mot.f.connect(mot.g); mot.g.connect(master);
        mot.o1.start(); mot.o2.start(); mot.lv = -1; mot.tb = null;
      }
      if (!isFinite(level)) level = 0;
      var lv = Math.round(level * 20) / 20;
      if (lv === mot.lv && turbo === mot.tb) return;
      mot.lv = lv; mot.tb = turbo;
      var t = ctx.currentTime;
      mot.g.gain.setTargetAtTime(lv * 0.035, t, 0.25);
      mot.o1.frequency.setTargetAtTime(80 + lv * 40 + (turbo ? 30 : 0), t, 0.3);
      mot.o2.frequency.setTargetAtTime(120 + lv * 60 + (turbo ? 45 : 0), t, 0.3);
      mot.f.frequency.setTargetAtTime(300 + lv * 500, t, 0.3);
    }
    return { start: start, apply: apply, blip: blip, motor: motor, gun: gun };
  })();

  // ---------- Pantallas ----------
  var history = [];
  function show(name, isBack) {
    if (name === screenName) return;
    if (!isBack) history.push(screenName);
    var prev = $(screenName); if (prev) prev.classList.remove('active');
    screenName = name;
    $(name).classList.add('active');
    document.body.classList.toggle('ingame', name === 'game');
    document.body.classList.toggle('inspace', name === 'space');
    if (autoRes !== 1) resize();
    if (name === 'factions') setAtmo(selected);
    else if (name === 'dest') { var fz = factionById(load('faction', '')); setAtmo(fz ? fz.id : null); destHead(); }
    else setAtmo(null);
    setTimeout(focusFirst, 60);
  }
  function back() {
    if (!history.length) return;
    audio.blip('back');
    show(history.pop(), true);
  }

  // ---------- Tarjetas de facción ----------
  var selected = null;
  function buildCards() {
    var box = $('cards');
    FACTIONS.forEach(function (f) {
      var b = document.createElement('button');
      b.className = 'fcard';
      b.setAttribute('data-nav', '');
      b.setAttribute('data-id', f.id);
      b.style.setProperty('--fc', f.color);
      b.style.setProperty('--fcr', f.rgb.join(','));
      b.innerHTML = '<span class="corner c1"></span><span class="corner c2"></span><span class="check">' + CHECK + '</span>' +
        '<div class="emb">' + EMBLEMS[f.emblem] + '</div>' +
        '<div class="finfo"><div class="fname">' + f.name + '</div><div class="ftag">' + f.tag + '</div>' +
        '<div class="fdesc">' + f.desc + '</div></div>' +
        '<div class="fstats"><i></i><i></i><i></i><i></i><i></i></div>';
      b.addEventListener('click', function () { select(f.id); });
      box.appendChild(b);
    });
  }
  function factionById(id) { for (var i = 0; i < FACTIONS.length; i++) if (FACTIONS[i].id === id) return FACTIONS[i]; return null; }
  function setAtmo(id) {
    var f = id && factionById(id);
    var baseC = [0.32, 0.60, 1.0];
    if (!f) { atmoTarget = baseC; return; }
    var c = f.rgb.map(function (v) { return v / 255; });
    atmoTarget = [baseC[0] * 0.35 + c[0] * 0.75, baseC[1] * 0.35 + c[1] * 0.75, baseC[2] * 0.35 + c[2] * 0.75];
  }
  function select(id) {
    selected = id;
    audio.blip('click');
    var cards = document.querySelectorAll('.fcard');
    for (var i = 0; i < cards.length; i++) cards[i].classList.toggle('sel', cards[i].getAttribute('data-id') === id);
    $('cards').classList.add('has-sel');
    var f = factionById(id);
    var go = $('bConfirm');
    go.disabled = false;
    go.style.setProperty('--fc', f.color);
    go.style.setProperty('--fcr', f.rgb.join(','));
    setAtmo(id);
  }
  function confirmFaction() {
    if (!selected) return;
    var f = factionById(selected);
    var was = load('faction', '');
    save('faction', f.id);
    audio.blip('confirm');
    updateChosen();
    if (was && was !== f.id) toast('Ahora eres de <b>' + f.name + '</b>.');
    history = ['menu']; show('dest', true);
  }
  // el planeta del menú, grande abajo, dibujado una vez para el fondo del HQ y del Community Center
  function planetShot(place) {
    if (!renderer || !gl || gl.isContextLost()) return null;
    var cc = place === 'cc', r = Math.max(W, H) * (cc ? 0.75 : 0.62), px = W * (cc ? 0.85 : 0.12), pyTop = H + r * 0.62;
    var ma = time * 0.05 + 2.2, moon = [Math.cos(ma) * 1.8, Math.sin(ma) * 0.42 + 0.28, Math.sin(ma), time * 0.02];
    renderer.draw(canvas.width, canvas.height, { time: time, dpr: scale, cx: px * scale, cy: (H - pyTop) * scale, r: r * scale, spin: spin, cloudSpin: cloudSpin, atmo: [0.32, 0.60, 1.0], moon: moon, skyRot: time * 0.004, fade: 1 });
    var c = document.createElement('canvas'); c.width = canvas.width; c.height = canvas.height; c.getContext('2d').drawImage(canvas, 0, 0);
    return c;
  }
  // ---------- Destinos: planeta, HQ o Community Center ----------
  function destHead() { var f = factionById(load('faction', '')); var k = $('destKick'); if (k && f) { k.textContent = f.name; k.style.color = f.color; } }
  var space = null;
  function trans(text, fn) {
    $('transT').textContent = text; $('trans').classList.add('on');
    var prev = screenName; var pe = $(prev); if (pe) pe.classList.remove('active'); screenName = 'trans';
    // dos cuadros sin dibujar nada: el menú se suelta antes de cargar lo otro
    requestAnimationFrame(function () { requestAnimationFrame(function () { screenName = prev; try { fn(); } finally { var ce = $(screenName); if (ce && !ce.classList.contains('active')) ce.classList.add('active'); setTimeout(function () { $('trans').classList.remove('on'); }, 350); } }); });
  }
  function go(where) {
    var f = factionById(load('faction', '')); if (!f) { show('factions'); return; }
    audio.blip('confirm');
    if (where === 'planeta') { trans('Bajando a Exoryss', function () { worldInfo(function () { enterWorld(f); }); }); return; }
    trans(where === 'hq' ? 'Subiendo a tu HQ' : 'Viajando al Community Center', function () {
      if (!space) space = window.ExorSpace.create({ canvas: $('spc'), panel: $('spanel'), faction: f, toast: toast, audio: audio, low: settings.quality === 'baja', planetShot: planetShot, onExit: function () { space.stop(); audio.blip('back'); history = ['menu']; show('dest', true); } });
      show('space'); space.start(where);
    });
  }
  Array.prototype.forEach.call(document.querySelectorAll('.dcard'), function (b) { b.addEventListener('click', function () { go(b.getAttribute('data-go')); }); });
  $('bChangeF').addEventListener('click', function () { audio.blip('click'); var cur = load('faction', ''); if (cur) select(cur); show('factions'); });

  // ---------- Mundo ----------
  var game = null;
  var isTouch = (window.matchMedia && matchMedia('(pointer: coarse)').matches) || ('ontouchstart' in window);
  // la temporada del mundo (cambia con cada WIPE): se lee antes de bajar; sin conexión se usa la última conocida
  var worldNow = (function () { try { var w = JSON.parse(localStorage.getItem('exoryss_world') || 'null'); return w && typeof w.seed === 'number' ? w : { sn: 0, seed: 0 }; } catch (e) { return { sn: 0, seed: 0 }; } })();
  function setWorld(w) { worldNow = { sn: w.sn | 0, seed: w.seed | 0 }; try { localStorage.setItem('exoryss_world', JSON.stringify(worldNow)); } catch (e) {} }
  function worldInfo(cb) {
    var N = window.ExorNet && window.ExorNet.base; if (!N || !N.world || !N.uid()) { cb(); return; }
    var done = false; setTimeout(function () { if (!done) { done = true; cb(); } }, 4000);
    N.world(function (w) { if (done) return; done = true; if (w) setWorld(w); cb(); });
  }
  // si un admin hace WIPE mientras juegas: vuelves al menú con el aviso del mundo nuevo
  var worldOff = null, worldUid = null;
  setInterval(function () {
    var N = window.ExorNet && window.ExorNet.base, uid = N && N.uid && N.uid();
    if (uid && uid !== worldUid && N.watchWorld) {
      if (worldOff) worldOff(); worldUid = uid;
      worldOff = N.watchWorld(function (w) {
        if (w.sn === worldNow.sn) { if (w.seed !== worldNow.seed) setWorld(w); return; }
        var was = worldNow.sn; setWorld(w);
        if (w.sn > was && game) {
          var inGame = screenName === 'game'; try { game.dispose(true); } catch (e) {} game = null;
          if (inGame) trans('Mundo nuevo', function () { history = ['menu']; show('dest', true); toast('<b>¡Mundo nuevo!</b> Empezó otra temporada: todos aparecen en un planeta nuevo. Tu HQ y lo que guardaste ahí siguen intactos.'); });
        }
      });
    }
  }, 3000);
  function enterWorld(f) {
    if (game && (game.faction !== f.id || game.quality !== settings.quality || game.seed !== worldNow.seed)) { game.dispose(); game = null; }
    if (!game) {
      try {
        game = window.ExorGame.create({
          gl: gl, faction: f, quality: settings.quality, world: worldNow, bench: benchMs, touch: isTouch, audio: audio, load: load, save: save, fx: fxFlags(),
          onExit: exitWorld, setScaleMul: setScaleMul, toast: toast
        });
      } catch (err) {
        console.error(err);
        toast('No se pudo crear el mundo en este dispositivo: ' + (err && err.message ? err.message.slice(0, 120) : err));
        return;
      }
    }
    show('game');
    game.start();
  }
  function exitWorld() {
    if (game) game.stop();
    trans('Volviendo', function () { history = ['menu']; show('dest', true); });
  }
  function updateChosen() {
    var f = factionById(load('faction', ''));
    $('chosen').classList.toggle('on', !!f);
    if (f) { $('chosenName').textContent = f.name; $('chosenName').style.color = f.color; }
  }
  var toastT = 0;
  window.ExorMarketToast = function (m) { toast(m); };
  function toast(html) {
    var t = $('toast'); t.innerHTML = html; t.classList.add('on');
    clearTimeout(toastT); toastT = setTimeout(function () { t.classList.remove('on'); }, 4200);
  }

  // ---------- Ajustes ----------
  function refreshSettingsUI() {
    var segs = document.querySelectorAll('.seg');
    for (var i = 0; i < segs.length; i++) {
      var key = segs[i].getAttribute('data-setting');
      var bs = segs[i].querySelectorAll('button');
      for (var j = 0; j < bs.length; j++) bs[j].classList.toggle('on', bs[j].getAttribute('data-v') === settings[key]);
    }
    $('bSound').classList.toggle('off', settings.sound !== 'on');
    $('fps').style.display = settings.fps === 'on' ? 'block' : 'none';
    var qa = $('qAuto'); if (qa) qa.textContent = load('quality', '') ? '' : '(elegida sola' + (SIM_LOW ? ', simulando gama baja' : '') + ')';
  }
  function setSetting(key, v) {
    if (settings[key] === v) return;
    settings[key] = v; save(key, v); if (key === 'fpsmax') save('fpsmax2', '1');
    if (key === 'quality') {
      resize();
      if (game) { game.dispose(); game = null; }
      if (renderer && renderer.size !== texSize()) {
        $('ltext').textContent = 'Generando planeta';
        startBake();
      }
    }
    if (key === 'sound') { audio.start(); audio.apply(); }
    if (key.indexOf('fx') === 0 && game && game.setFx) game.setFx(fxFlags());
    refreshSettingsUI();
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('.seg button');
    if (!b) return;
    setSetting(b.parentNode.getAttribute('data-setting'), b.getAttribute('data-v'));
    audio.blip('click');
  });

  // ---------- Botones ----------
  $('bPlay').addEventListener('click', function () { audio.blip('click'); show(factionById(load('faction', '')) ? 'dest' : 'factions'); });
  $('bSettings').addEventListener('click', function () { audio.blip('click'); show('settings'); });
  $('bCredits').addEventListener('click', function () { audio.blip('click'); show('credits'); });
  $('bBack').addEventListener('click', back);
  $('bConfirm').addEventListener('click', confirmFaction);
  Array.prototype.forEach.call(document.querySelectorAll('[data-back]'), function (b) { b.addEventListener('click', back); });
  // la flechita oculta o muestra la campanita, el sonido y la pantalla completa (se recuerda)
  (function () { var ic = $('tIcons'), tg = $('bTog'); if (!ic || !tg) return; var min = false; try { min = localStorage.getItem('exoryss_topmin') === '1'; } catch (e) {} ic.classList.toggle('min', min);
    tg.addEventListener('click', function () { min = !min; ic.classList.toggle('min', min); tg.setAttribute('aria-label', min ? 'Mostrar botones' : 'Ocultar botones'); try { localStorage.setItem('exoryss_topmin', min ? '1' : '0'); } catch (e) {} audio.blip('click'); }); })();
  $('bSound').addEventListener('click', function () { setSetting('sound', settings.sound === 'on' ? 'off' : 'on'); audio.blip('click'); });
  var fsOk = document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen;
  if (!fsOk) $('bFull').style.display = 'none';
  $('bFull').addEventListener('click', function () {
    var d = document, el = d.documentElement;
    if (d.fullscreenElement || d.webkitFullscreenElement) (d.exitFullscreen || d.webkitExitFullscreen).call(d);
    else (el.requestFullscreen || el.webkitRequestFullscreen).call(el);
  });
  document.addEventListener('pointerover', function (e) {
    if (e.pointerType !== 'mouse') return;
    var b = e.target.closest && e.target.closest('[data-nav]');
    if (b && b !== lastHover) { lastHover = b; audio.blip('hover'); }
    if (!b) lastHover = null;
  });
  var lastHover = null;
  document.addEventListener('pointerdown', function () { audio.start(); }, { passive: true });

  // ---------- Teclado y mando ----------
  function navItems() {
    var root = $(screenName);
    var list = Array.prototype.slice.call(root.querySelectorAll('[data-nav]')).filter(function (el) { return !el.disabled && el.offsetParent !== null; });
    return list;
  }
  function focusFirst() {
    if (!usingKeys) return;
    var it = navItems();
    var pref = screenName === 'factions' ? document.querySelector('.fcard.sel') : null;
    (pref || it[0] || document.body).focus();
  }
  function move(dir) {
    var it = navItems(); if (!it.length) return;
    var i = it.indexOf(document.activeElement);
    i = i < 0 ? 0 : (i + dir + it.length) % it.length;
    it[i].focus();
    audio.blip('hover');
  }
  var usingKeys = false;
  document.addEventListener('keydown', function (e) {
    audio.start();
    if (screenName === 'game') return;
    var k = e.key;
    if (['ArrowDown', 'ArrowRight', 's', 'd', 'S', 'D', 'ArrowUp', 'ArrowLeft', 'w', 'a', 'W', 'A', 'Tab'].indexOf(k) >= 0) {
      usingKeys = true;
      var fwd = ['ArrowDown', 'ArrowRight', 's', 'd', 'S', 'D'].indexOf(k) >= 0 || (k === 'Tab' && !e.shiftKey);
      move(fwd ? 1 : -1);
      e.preventDefault();
    } else if (k === 'Escape' || k === 'Backspace') {
      back(); e.preventDefault();
    } else if (k === 'Enter' || k === ' ') {
      if (!document.activeElement || document.activeElement === document.body) { usingKeys = true; focusFirst(); e.preventDefault(); }
    }
  });
  // Mando (Xbox u otro): cruceta/stick para moverse, A para elegir, B para volver.
  var padPrev = {}, padRepeat = 0;
  function pollPad(now) {
    requestAnimationFrame(pollPad);
    if (screenName === 'game') return;
    var pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (var i = 0; i < pads.length; i++) {
      var p = pads[i]; if (!p) continue;
      var ax = p.axes[0] || 0, ay = p.axes[1] || 0;
      var down = (p.buttons[13] && p.buttons[13].pressed) || ay > 0.6 || (p.buttons[15] && p.buttons[15].pressed) || ax > 0.6;
      var up = (p.buttons[12] && p.buttons[12].pressed) || ay < -0.6 || (p.buttons[14] && p.buttons[14].pressed) || ax < -0.6;
      var a = p.buttons[0] && p.buttons[0].pressed, b = p.buttons[1] && p.buttons[1].pressed;
      if ((down || up) && now > padRepeat) { usingKeys = true; move(down ? 1 : -1); padRepeat = now + 220; }
      if (!down && !up) padRepeat = 0;
      if (a && !padPrev.a) { usingKeys = true; audio.start(); if (document.activeElement && document.activeElement !== document.body) document.activeElement.click(); else focusFirst(); }
      if (b && !padPrev.b) back();
      padPrev = { a: a, b: b };
      break;
    }
  }

  // ---------- Frases del título (cambian cada 20 s) ----------
  var PHRASES = [
    ['Un horizonte sin límites', 'Exploración'],
    ['Donde todo comienza', 'Significado'],
    ['Lo que yace bajo la superficie', 'Extracción'],
    ['Cada facción, una voluntad', 'Facciones'],
    ['Juntos o enfrentados', 'Alianzas'],
    ['Un mundo que nunca termina', 'Generación infinita'],
    ['Catorce tierras, un solo planeta', 'Biomas'],
    ['Construye, conecta, avanza', 'Industria'],
    ['Nadie sabe quién acecha', 'Enemigos'],
    ['Huellas que perduran', 'Progreso compartido']
  ];
  var phraseI = 0;
  function phraseHTML(p) { return p[0].toUpperCase() + ' <i>- ' + p[1].toUpperCase() + '</i>'; }
  function nextPhrase() {
    var box = $('phrase'); if (!box) return;
    phraseI = (phraseI + 1) % PHRASES.length;
    var old = box.querySelector('span');
    var nw = document.createElement('span'); nw.className = 'pre'; nw.innerHTML = phraseHTML(PHRASES[phraseI]);
    box.appendChild(nw);
    void nw.offsetWidth;
    old.classList.add('out');
    setTimeout(function () { nw.className = ''; }, 350);
    setTimeout(function () { if (old.parentNode) old.parentNode.removeChild(old); }, 1500);
  }
  setInterval(function () { if (screenName === 'menu' && !document.hidden) nextPhrase(); }, 20000);

  // ---------- Cuenta con Google ----------
  function acctUI(u) {
    $('acct').classList.toggle('in', !!u);
    if (u) {
      $('acctName').textContent = u.name.toUpperCase();
      var av = $('acctAv');
      av.textContent = u.photo ? '' : u.name.charAt(0).toUpperCase();
      av.style.backgroundImage = u.photo ? 'url("' + u.photo.replace(/"/g, '') + '")' : '';
    }
  }
  if (window.ExorAuth) {
    window.ExorAuth.onChange(function (u) { acctUI(u); });
    ['acctMe', 'acctMeN'].forEach(function (id) { $(id).addEventListener('click', function () { audio.blip('click'); if (window.ExorNet) window.ExorNet.openMyProfile(); }); });
    if (window.ExorAuth.onError) window.ExorAuth.onError(function (msg) { toast(msg); });
    window.ExorAuth.init();
    $('bLogin').addEventListener('click', function () {
      audio.blip('click');
      var b = $('bLogin'); b.disabled = true;
      window.ExorAuth.signIn().then(function () {
        var u = window.ExorAuth.user;
        if (u) toast('Hola, <b>' + u.name.replace(/</g, '') + '</b>. Tu cuenta quedó conectada.');
      }).catch(function (err) {
        var m = err && err.message === 'offline'
          ? 'El inicio de sesión solo funciona en la página del juego (mewtty.github.io), con internet.'
          : (err && err.message) || 'No se pudo iniciar sesión.';
        toast(m);
      }).then(function () { b.disabled = false; });
    });
    $('bLogout').addEventListener('click', function () {
      audio.blip('back');
      window.ExorAuth.signOut().then(function () { toast('Sesión cerrada.'); });
    });
  }

  // ---------- Notificaciones (campana con círculo rojo) ----------
  // Novedades del juego (aquí mismo), avisos de los admins (exo/news) y avisos para ti (exo/notif/<uid>).
  var CHANGES = [
    { id: '0.7.29.6', t: Date.UTC(2026, 11, 26, 6, 40), m: 'V0.7.29.6: LÍQUIDOS REALISTAS: ahora avanzan de verdad por los tubos desde la bomba; lo liviano corre rápido (gasolina, agua) y lo denso va lento y con menos presión (petróleo, grasa). GRASA DE ALTA TEMPERATURA: líquido rojo y espeso de la nueva REFINERÍA DE GRASA (2 L de petróleo + 1 litio → 2 L de grasa, con 2 de energía); unida a la toma de la grúa alta de titanio, la grúa se mueve y baja la cuerda un 150% más rápido y gasta 6 de energía en vez de 4. MEJORAS DE LA GRÚA ALTA DE TITANIO: sensor de vetas (cava primero las menas más raras), cuchara grande (2 niveles), segundo cabezal (cava 8 casillas a la vez), cable rápido y carro rápido (2 niveles cada uno) y taladro abajo (no sube el taladro si sigue en la casilla de al lado). REFINERÍA DE WOLFRAMIO (2 wolframio + 1 carbón → wolframio refinado, que ahora usa la munición perforante). HORNO MEJORADO con placas de metal y vidrio: 1 hierro → 2 metal, 4 por segundo. BATERÍAS DE COBALTO: guardan la energía que sobra y la entregan cuando falta. EDITOR DE PIEZAS: mantén apretado un lugar vacío y arrastra para elegir varias piezas y moverlas, girarlas, duplicarlas o borrarlas juntas. Además: ESTACIÓN DE DRONES enganchable y con mejora (drones negros, más rápidos, 45 por viaje), MUNICIÓN A-99 PERFORANTE (más daño, menos alcance), balas de perfil en las cajas, tarjetas con botones ordenados y menos tirones en bases grandes.' },
    { id: '0.7.29.5', t: Date.UTC(2026, 11, 26, 3, 50), m: 'V0.7.29.5: MEJORAS DE LA TORRETA en la fábrica de armamento (a la torreta recién hecha, o a una puesta: engánchala con el dron y suéltala sobre la fábrica vacía): CAÑÓN DE CROMO (20 cromo, 15 metal, 10 piezas: se calienta mucho más lento; el cañón queda igual, con rayas diagonales claras de brillo). La luz de la torreta indica su estado: roja sin munición, amarilla recalentada o entre disparos, verde lista para disparar, RECARGA RÁPIDA (40 piezas, 20 metal, 15 hierro: dispara el doble de rápido) y GIRO RÁPIDO Y CÁMARA TÉRMICA (4 procesadores, 8 componentes eléctricos, 20 metal: gira más rápido y queda en ALERTA, barriendo de lado a lado para disparar sola cuando haya enemigos). Las mejoras se ven en la torreta. La bala ya no se ve volar: va demasiado rápido y solo se ve dónde pega; más allá de lo cargado cae lejos sin verse. Sonido del disparo más fuerte, con un sub grave que tiembla y ecos más largos. EDITOR DE PIEZAS: tamaño escrito a mano, de 1 a 8 casillas por lado (por ejemplo 4x3).' },
    { id: '0.7.29.4', t: Date.UTC(2026, 11, 26, 3, 10), m: 'V0.7.29.4: el DESCARGADOR también va pegado a un ALIJO y saca de él el material que elijas; el alijo ya no tiene filtro propio y, sin descargador, saca lo que tiene al azar a las cintas de al lado. El disparo de la torreta de 20 mm es más fuerte: fogonazo más grande, chorros de fuego a los lados del freno de boca y mucho humo hacia los costados y hacia adelante. Sonido nuevo del disparo, hecho por código: chasquido, golpe grave y una cola larga que se apaga despacio con ecos, como en campo abierto (antes sonaba el clic del botón). Si disparas más de 3 veces seguidas el cañón se calienta y se pone al rojo; lleno de calor se traba hasta enfriarse. Mantén apretado DISPARAR (o la barra espaciadora) para que dispare solo apenas pueda. EDITOR DE PIEZAS: cuadrícula más fina, hasta 1/64 de casilla, y dice cuán fina está.' },
    { id: '0.7.29.3', t: Date.UTC(2026, 11, 26, 2, 45), m: 'V0.7.29.3: la FÁBRICA DE ARMAMENTO es más grande (8x8) y la parte que gira se imprime desde la pieza de atrás hasta la punta, siempre dentro de su cama (antes el cabezal empezaba afuera del edificio). La REFINERÍA DE CARBÓN en su nivel máximo (planchas de metal) ahora hace 2 carbones naturales con 1 madera cada 1 segundo, con 3 de energía. Se pueden mejorar (metal → planchas de metal → titanio): la REFINERÍA DE TITANIO (nivel 2: 20 titanio + 20 metal + 30 piezas; nivel 3: 40 titanio + 60 piezas → 2 titanio cada 2 s con 4 de energía), la REFINERÍA de piezas (nivel 2: 30 metal + 30 piezas → 8 piezas cada 2,5 s; nivel 3, planchas reforzadas: 60 metal + 60 piezas → 12 piezas cada 2 s con 3 de energía) y el HORNO DE SILICIO (nivel 2: 20 silicio + 20 metal + 30 piezas; nivel 3: 40 silicio + 20 titanio + 60 piezas, crece a 3x3: 2 carbón + 4 arena → 3 silicio cada 2,5 s con 5 de energía).' },
    { id: '0.7.29.2', t: Date.UTC(2026, 11, 26, 2, 0), m: 'V0.7.29.2: la TORRETA A-99 tiene el diseño nuevo que hizo Mewtty en el editor de piezas: base de placas con pernos y anillo de giro, cabeza de hierro con caja de munición, luz roja y franja de peligro, y un cañón largo con freno de boca. Las balas y el fogonazo salen del freno de boca; con cada disparo el cañón retrocede (el cilindro grande del medio queda quieto) y el casquillo sale por la ventana del costado. Nueva FÁBRICA DE ARMAMENTO 7x7 en LOGÍSTICA (100 metal, 60 hierro, 80 cemento, 10 componentes eléctricos, 2 procesadores; energía 2): en una cama imprime la base y en la otra, al lado, la parte que gira; después su grúa puente levanta la parte que gira y la monta sobre la base. Cada torreta tarda 90 s y cuesta 45 hierro, 20 metal, 12 piezas y 20 cemento. Tu dron la engancha con ENGANCHAR en el modo VISTA y la suelta donde quieras; también levanta y mueve las torretas ya puestas.' },
    { id: '0.7.29.1', t: Date.UTC(2026, 11, 26, 1, 30), m: 'V0.7.29.1: en el editor de piezas ya no hay límite cercano para poner piezas lejos (llegan hasta 30 casillas para cualquier lado, y también pueden ser así de largas), y el diseño que tienes abierto se guarda solo en el teléfono: si cierras o recargas, al volver sigue ahí.' },
    { id: '0.7.29', t: Date.UTC(2026, 11, 26, 0, 0), m: 'V0.7.29: REFINERÍA DE CARBÓN en PRODUCCIÓN (12 cobre, 20 piedra, 8 cemento): quema madera y la vuelve CARBÓN NATURAL, un carbón nuevo con puntitos cafés y blancos que sirve igual que el carbón (el horno de silicio y la refinería de titanio lo aceptan). Usa un poco de energía. Nivel 1 de cobre: 3 madera → 1 carbón cada 4 s con 0,5 de energía. Mejora a hierro (20 hierro + 10 cemento): cada 2,5 s con 0,75. Mejora a planchas de metal (15 metal + 15 cemento): 2 madera cada 2 s con 1 de energía. Las brasas brillan mientras quema. ALIJO en TRANSPORTE (2x2; 20 hierro, 15 cemento, 10 madera): guarda hasta 200 cosas de cualquier tipo, le entran por cintas y se ven en sus 4 cajones; con SALIDA saca un material a las cintas de al lado. ALIJO CON DRON (30 hierro, 15 cobre, 6 piezas, 15 cemento): el mismo alijo con un dron de carga grande sin armas; en el modo COMANDO le eliges otro alijo y si LLEVA o TRAE (todo o un material), hasta 20 por viaje y hasta 60 casillas. REFINERÍA DE ALUMINIO en PRODUCCIÓN (25 hierro, 15 cobre, 15 cemento): saca lingotes de ALUMINIO de la bauxita con bastante energía. Nivel 1: 3 bauxita → 1 aluminio cada 5 s con 2 de energía; mejora a hierro (30 hierro + 15 cemento): cada 3,5 s con 2,5; mejora a planchas de metal (20 metal + 20 cemento): 2 bauxita cada 3 s con 3. NUEVA PESTAÑA DEFENSA con la TORRETA A-99 (2x2; 45 hierro, 20 metal, 12 piezas, 20 cemento): cañón de 20 mm corrido a un costado, gira lento y dispara lento. Recibe cajas de munición por cinta o desde un alijo pegado (hasta 10 cajas = 50 disparos). Doble toque sobre ella en VISTA o COMANDO para manejarla a mano: el control (o tocar el suelo) la gira y DISPARAR (o la barra espaciadora) dispara, con fogonazo, humo, bala trazadora, casquillo que cae e impacto. ENSAMBLADORA DE MUNICIÓN en PRODUCCIÓN (3x3; 40 hierro, 20 cobre, 10 piezas, 25 cemento): hace la Munición tipo A-99 TITÁN en cajas de 5: casquillo de hierro (2 hierro + 1 cobre + 2 pólvora) o la ligera de aluminio (2 aluminio + 1 cobre + 2 pólvora), que el dron del alijo lleva el doble por viaje. La pólvora (1 azufre + 1 carbón → 2) la hace adentro. EDITOR DE PIEZAS en el Taller de proyectos del Community Center (y en el menú de pausa): arma un diseño visto desde arriba, de 1x1 a 4x4 casillas, con piezas ya hechas (cuadrado, placa con pernos, tubo, freno de boca, esquina, cuña, círculo, anillo, perno, rejilla, franja de peligro, escotilla, luz, caja de munición y motor) en 17 materiales del juego. Cada pieza se arrastra con el dedo, se agranda con el cuadrito amarillo de la esquina, se gira de a 15° y se puede duplicar, copiar en espejo o pasar a la CAPA QUE GIRA (para cañones y aspas, con vista previa girando). COPIAR CÓDIGO da un texto corto para mandarlo por el chat y PEGAR CÓDIGO lo vuelve a abrir; 6 espacios para guardar en el teléfono.' },
    { id: '0.7.28.3', t: Date.UTC(2026, 11, 24, 23, 0), m: 'V0.7.28.3: el Área de exportación y el Área de recepción del HQ ahora son gratis y no necesitan ampliar la estación: así un jugador nuevo puede venderle al agente Mewtty desde el principio y sacar sus primeros Exos (antes costaban 420 Exos cada una y no había cómo ganarlos). La obra sigue durando 2 minutos.' },
    { id: '0.7.28.2', t: Date.UTC(2026, 11, 24, 19, 0), m: 'V0.7.28.2: nuevo botón GUARDAR al lado del mapa de la facción: guarda en el momento y te dice si quedó en línea o solo en este teléfono. El guardado en línea ahora va comprimido (las bases grandes ya no se pasan del límite y no se rechaza), al entrar se usa la copia más nueva de tu cuenta, y se guarda al salir de la app, al cambiar de pestaña y antes de viajar. Al entrar, tu base se pone al día bajo la pantalla de carga (con porcentaje), así no hay tirones al empezar. Arreglos: ENGANCHAR solo aparece con el dron encima de un núcleo (se podía enganchar desde lejos) y el piso de logística vuelve a revisar dónde se pone y cuánto cuesta.' },
    { id: '0.7.28.1', t: Date.UTC(2026, 11, 24, 18, 30), m: 'V0.7.28.1: el botón ENGANCHAR ahora es una píldora con la palabra entera, y con el celular acostado va al lado de TURBO, así ya no tapa el reloj, el clima ni las coordenadas. Sale cuando el dron está encima de cualquier núcleo (el central, un segundo central, un núcleo extra o el portátil), contando todo su cuadro y el panel, no solo el centro. El toque que abre la tarjeta del núcleo ya no aprieta el botón IR que queda debajo del dedo (antes a veces te teletransportaba).' },
    { id: '0.7.28', t: Date.UTC(2026, 11, 24, 8, 30), m: 'V0.7.28: GASOLINERA DE MUELLE en LOGÍSTICA (30 hierro, 15 metal, 20 cemento y 4 caucho): va en el borde del muelle, recibe gasolina por tubo y guarda 60 L. El barco tiene tanque de 40 L y gasta 1 L cada 25 casillas: antes de cada tramo carga lo que le falta más un 20%, y si no le alcanza espera en el muelle y te dice por qué. El submarino tiene 25 L: con menos de 6 L va solo a una gasolinera de muelle, sube a la superficie, carga y vuelve a bajar. Los muelles tienen NOMBRE (tócalos) y son las paradas de las rutas: hasta 6 por barco, en orden, y la ruta se repite. Vuelve el modo COMANDO: ahí tocas un barco, un submarino, un helicóptero o un camión y cambias su ruta (EDITAR RUTA, VOLAR A…, ESTACIONAMIENTO, ELEGIR ALMACÉN), con la ruta dibujada en el mapa; en CONSTRUIR ya no ocupa espacio. El botón NÚCLEO de la pestaña NÚCLEO ahora arma núcleos centrales, y en el modo VISTA aparece ENGANCHAR cerca de cualquiera de tus núcleos (central, núcleo extra o portátil) para llevarlo con el dron y soltarlo en otro lugar. El núcleo central tiene su ícono. Arreglos: las flores, los juncos y las piedras ya no quedan encima del muelle ni del borde, y en el límite entre dos biomas el título grande ya no aparece a cada rato (tienes que quedarte unos segundos en el bioma nuevo y no se repite antes de 2 minutos), con una animación más liviana para el teléfono.' },
    { id: '0.7.27.1', t: Date.UTC(2026, 11, 24, 7, 20), m: 'V0.7.27.1: PISO OSCURO en la pestaña LOGÍSTICA: en la tarjeta del PISO toca COLOR para elegir CLARO u OSCURO. El oscuro es el mismo cemento del muelle, para que combine con lo naval. Cuesta lo mismo, funciona pintando y en el modo rectángulo, y si pintas encima del piso que ya tienes con el otro color, le cambia el color gratis. El MUELLE ahora también se pone sobre el agua baja (a 3 casillas de tu orilla o menos), igual que el borde: puedes hacer espigones y los barcos atracan en el lado que da al agua libre.' },
    { id: '0.7.27', t: Date.UTC(2026, 11, 24, 6, 45), m: 'V0.7.27: NÚCLEOS CENTRALES NUEVOS en la pestaña NÚCLEO: el primero es de regalo (cortesía del CC) y los demás cuestan 150 metal, 150 cemento, 120 hierro, 60 piezas, 20 componentes eléctricos y 4 procesadores, hasta 4 en total. Cada núcleo central tiene su propia zona, nivel e inventario: lo que construyes en una zona se paga con lo que guarda esa zona (y si sales unas casillas, por ejemplo para un puente, sigue valiendo). Las zonas de dos núcleos centrales nunca se tocan. Los núcleos extra, almacenes, descargadores, cintas, cohetes y drones ayudantes usan el inventario de su zona. Tu dron toma el nivel del último núcleo central al que viajaste. El doble de camiones por nivel (4, 8, 12 y 16). Piso de logística en rectángulo: toca dos esquinas, mira cuánto cuesta y confirma; el dron lo arma solo. Los materiales del núcleo se ven en su propio panel (botón MATERIALES), que se puede bajar sin que salte arriba y se actualiza solo.' },
    { id: '0.7.26.3', t: Date.UTC(2026, 11, 24, 5, 55), m: 'V0.7.26.3: el núcleo central y los núcleos extra muestran sus materiales en una grilla ordenada, como el buscador del filtro: color, nombre y cantidad, de más a menos, con una rayita que muestra cuánto falta para llenarse. En el mapa de tu facción, abajo a la izquierda, hay una lista de bases (las tuyas y las de tu facción): al tocar una, el mapa te la muestra.' },
    { id: '0.7.26.2', t: Date.UTC(2026, 11, 24, 5, 45), m: 'V0.7.26.2: los drones ayudantes dejan lo que llevan en el núcleo más cercano de su base, el central o un núcleo extra (comparten el inventario). Antes iban siempre hasta el central, aunque quedara lejos.' },
    { id: '0.7.26.1', t: Date.UTC(2026, 11, 24, 5, 35), m: 'V0.7.26.1: los drones ayudantes vuelven a tener un límite: trabajan hasta 90 casillas de su estación y solo en la parte de la zona donde está la estación, así ya no se van a tu otra base. Si un dron se aleja mucho más que eso, reaparece en su plataforma. Más minerales bajo tierra: hay menas en casi la mitad de las casillas de cada capa y vetas grandes de titanio desde la piedra profunda (más seguidas mientras más abajo). Vale también para las capas que todavía no cavas en tus canteras.' },
    { id: '0.7.26', t: Date.UTC(2026, 11, 24, 5, 20), m: 'V0.7.26: NÚCLEOS EXTRA en la pestaña NÚCLEO: los 2 primeros son gratis (cortesía del CC) y los demás cuestan 40 hierro, 30 cemento y 10 piezas (hasta 8). Comparten el inventario del núcleo central, así puedes sacar y meter materiales por más lados con descargadores y cintas. Cada uno sube de nivel aparte (sin pasar al central) y crece de 3 x 3 a 6 x 6. El núcleo portátil se puede mejorar una vez: guarda 3500 y su zona crece (tu dron solo cambia con el núcleo central). Los almacenes pueden elegir qué materiales guardan (de partida, todo). El mapa de tu facción muestra las zonas con la misma forma del minimapa y cuánto terreno tiene cada uno, se prepara con una pantalla de carga y se mueve sin bajones. Drones ayudantes: trabajan en toda la zona de construcción y, si el núcleo se llena, botan al piso lo que no cabe y siguen. Minerales: el titanio sale desde la capa de roca y es más común que el wolframio; donde no puede salir nada valioso sale más hierro y cobre; en Pyraxis y Lumivar ya no hay piedras con cobre, hierro, oro ni carbón. La torre de control se puede poner sobre el piso de logística y el titanio se llama titanio refinado. Arreglos: la zona de construcción sin límites al viajar a un núcleo lejano, y el Mar de Velun que en la costa decía Lago. Al viajar a otro núcleo la base se arma bajo la pantalla de carga.' },
    { id: '0.7.25.2', t: Date.UTC(2026, 11, 24, 4, 9), m: 'V0.7.25.2: el mapa de tu facción ahora se ve con el mismo detalle que el minimapa (terreno, ríos y biomas), con lo que exploraste tú y tu facción. Lo explorado queda guardado: al volver a jugar, el mapa grande y el mapa del minimapa (tecla M o tocándolo) muestran todo lo que ya recorriste. Al abrir el mapa de la facción se esconden los botones de arriba, así la X para cerrarlo ya no queda tapada.' },
    { id: '0.7.25.1', t: Date.UTC(2026, 11, 24, 3, 57), m: 'V0.7.25.1: los drones ayudantes llevan el triple: 30 por viaje, así cortan varios árboles antes de volver al núcleo.' },
    { id: '0.7.25', t: Date.UTC(2026, 11, 24, 3, 47), m: 'V0.7.25: Mapa de tu facción: el botón con tu emblema, al lado de las 3 rayitas, muestra todo lo que exploró tu facción y las zonas de construcción de sus jugadores, con la foto de cada uno. Toca una foto para hacer un VIAJE AUTOMÁTICO: tu dron vuela solo hasta esa base (si mueves el control, para). Una flechita arriba oculta la campanita, el sonido y la pantalla completa. Los drones ayudantes ahora se imprimen por capas en su plataforma, con una raya de carga (cada uno tarda 1 minuto). Con la cámara al máximo de cerca, tu dron se ve casi transparente. Arreglo: la estación de drones ya no se queda diciendo que imprime mientras tu base se pone al día con el tiempo que estuviste fuera. Necesita las reglas de Firebase v8 para compartir lo explorado.' },
    { id: '0.7.24.1', t: Date.UTC(2026, 11, 24, 3, 23), m: 'V0.7.24.1: los filtros aceptan 2 materiales. El descargador del núcleo, el descargador de almacenes y de cajas, y los clasificadores tienen un botón 2º para sumar un segundo material; los descargadores sacan uno y otro por turnos.' },
    { id: '0.7.24', t: Date.UTC(2026, 11, 24, 2, 59), m: 'V0.7.24: Refinería de caucho (LÍQUIDOS, 3 x 3): 20 hierro, 10 cobre, 30 cemento y 10 metal. Con 2 L de petróleo hace 3 de caucho cada 3 s, sin energía; conectada a la energía va el doble de rápido. El caucho sale a cintas por el frente y los costados. La refinería de petróleo ya no se traba: sigue sacando gasolina aunque esté llena de caucho (el que sobra se pierde). Al borrar sobre el piso, primero se borra lo que está encima. La estación de drones y la refinería de caucho tienen su dibujo en el menú, y la plataforma de lanzamiento muestra la nueva.' },
    { id: '0.7.23', t: Date.UTC(2026, 11, 24, 2, 22), m: 'V0.7.23: Estación de drones (pestaña NÚCLEO, 4 x 4): 40 metal, 30 hierro, 40 cemento, 4 componentes eléctricos y 2 procesadores. Se une sola al núcleo más cercano (el central o uno portátil) y fabrica hasta 4 drones ayudantes de cobre, sin armas (15 hierro, 5 cobre y 2 componentes eléctricos, 1 minuto cada uno). Eliges su tarea: cortar árboles, recoger piedras sueltas o llevar al núcleo lo que junta tu dron. Trabajan solo en la zona de construcción de ese núcleo, llevan 10 por viaje y se recargan en sus plataformas con energía.' },
    { id: '0.7.22', t: Date.UTC(2026, 11, 24, 1, 35), m: 'V0.7.22: NÚCLEO PORTÁTIL más barato: 75 metal, 50 hierro, 100 cemento, 10 componentes eléctricos, 2 procesadores y 80 piezas mecánicas (a los que ya estaban armados se les devolvió la diferencia). VIAJAR ENTRE NÚCLEOS: toca tu núcleo central o un portátil y verás la lista de tus núcleos; con IR viajas con un toque, conectándote al dron que espera en ese núcleo. EL DRON SUBE DE NIVEL con el núcleo central: nivel 2 (hierro) carga 60, construye a 15 casillas, 15% más rápido y construye 25% más rápido; nivel 3 (placas de metal) carga 90, 17 casillas, 30% más rápido y construye 50% más rápido; nivel 4 (titanio) carga 130, 19 casillas, 45% más rápido, construye el doble de rápido y corta desde más lejos. Modelos nuevos de dron con aspecto militar (sin armas) para cada nivel.' },
    { id: '0.7.21.1', t: Date.UTC(2026, 11, 24, 1, 53), m: 'V0.7.21.1: arreglo urgente. Al levantar el núcleo central con el dron, la base dejaba de verse (no se perdía nada): un camión buscaba el núcleo para elegir almacén y, como el núcleo estaba colgando, el error frenaba el dibujo de toda la base. Ya no pasa, y si una parte del juego falla, el resto de tu base se sigue viendo y trabajando.' },
    { id: '0.7.21', t: Date.UTC(2026, 11, 24, 0, 59), m: 'V0.7.21: COHETES NUEVOS. La lanzadera pasa a ser la PLATAFORMA DE LANZAMIENTO de 5 x 5 (100 cemento, 50 hierro, 20 cobre, 10 piezas), con torre de servicio y ascensor: al pie de la torre entra una cinta con objetos (suben en cajas al cohete), sale otra cinta con lo que baja y entra un tubo de gasolina. La lanzadera vieja se quita sola y te devuelve lo que costó. Tres cohetes que se arman en la plataforma y se reusan: pequeño de hierro y cobre (lleva 60), mediano de placas de metal (150) y grande de titanio (300); para subir necesitan gasolina (20, 40 o 70 L) y la vuelta desde el HQ es gratis, cortesía del CC. En el muelle del HQ eliges qué bajar (lo que no cabe se queda en el cohete), lo cargas con otras cosas y lo mandas de vuelta: al aterrizar, las cajas bajan por el ascensor a la cinta. HQ: el almacén ahora guarda hasta 2500 de cada material (7500 de los básicos) y tiene 2 mejoras que lo multiplican por 1,5. Las mejoras del HQ se pagan con Exos y tardan de 1 a 5 minutos en construirse. HIERRO: ahora es el mineral más común (antes salía más cobre): hay más del doble de piedras con hierro, cada una da más, y abajo el hierro es la mena más común; vale también para el mapa de ahora.' },
    { id: '0.7.20.1', t: Date.UTC(2026, 11, 24, 0, 50), m: 'V0.7.20.1: arreglos de la grúa. Con cuatro taladros y balde grande la carga podía ser más grande que la tolva entera, y la grúa se quedaba esperando con la tolva vacía diciendo que estaba llena: ahora vuelca lo que cabe y espera con el resto mientras la cinta saca. Al volver al juego, la grúa ya no se ve cavando a toda velocidad mientras se pone al día: se queda quieta y después sigue normal.' },
    { id: '0.7.20', t: Date.UTC(2026, 11, 24, 0, 18), m: 'V0.7.20: cemento automático. EMPACADORA (8 madera + 6 piedra, sin energía): 3 hojas → 1 paja. MEZCLADORA DE CEMENTO 2 x 2 (16 piedra + 10 madera + 4 hierro, sin energía): 2 de piedra o arena + 1 paja + 1 agua → 2 cemento, el agua por tubo o cinta. Las fábricas muestran sus recetas así: N1 - [1 Carbón + 2 Arena] = 1 Silicio. TITANIO: lo que se mina ahora es mena de titanio y se refina en la REFINERÍA DE TITANIO (45 metal, 25 hierro, 30 cemento, 4 componentes eléctricos, usa energía): 2 mena + 1 carbón → 1 titanio. El titanio que ya tenías queda como refinado. Los circuitos se llaman componentes eléctricos. GRÚA MEDIA: cuesta 40 hierro (en vez de cobre) + 20 piezas + 6 cemento + piedra, y tiene mejoras nuevas que se pueden tener todas y se ven en la grúa (hierro en nivel 1, metal en nivel 2): cuatro taladros (40 hierro + 10 piezas), riel reforzado 1 y 2, malacate 1 y 2, taladro endurecido, balde grande 1 y 2, contrapeso. Si ya tenías el camino rápido o cuatro taladros, se pasan al árbol nuevo. Arreglos: no salen flores ni arbustos sobre el cemento; el agua chica se llama Lago o Río (solo el mar grande es el Mar de Velun); el camión ya no se queda quieto en la entrada si el almacén está lleno (busca otro o vuelve a su estacionamiento).' },
    { id: '0.7.19', t: Date.UTC(2026, 11, 23, 23, 2), m: 'V0.7.19: arreglado: al volver a entrar se perdían los cargadores del almacén (y de los puntos de helicóptero) y todo lo que iba en las cintas, dentro de las máquinas y en los brazos de los cargadores. Ahora todo eso se guarda, y mientras no estás las cintas, máquinas y cargadores siguen trabajando (hasta 3 horas; los camiones esperan a que vuelvas). Las casillas del almacén guardan materiales mezclados, como la zona de carga.' },
    { id: '0.7.18', t: Date.UTC(2026, 11, 23, 22, 45), m: 'V0.7.18: al poner un cargador en el borde de un almacén ahora se ve la marca de la casilla elegida y hasta dónde llega (antes la tapaba el almacén). El piso de cemento ahora se puede poner debajo de muros y puertas. El descargador del almacén (y el de los puntos de helicópteros) deja elegir qué material saca, con la lupa, como el bloque de descarga.' },
    { id: '0.7.17', t: Date.UTC(2026, 11, 23, 22, 5), m: 'V0.7.17: HELICÓPTEROS. Nueva pestaña AÉREO: torre de control (tócala para ver el panel aéreo con tus helicópteros y destinos), hangar grande de metal y titanio donde se arma el helicóptero liviano (sin armas) y un remolcador que lo saca, helipuerto, estacionamiento con surtidor al costado, punto de carga y punto de descarga pintados a gusto (cada cuadro de 2 x 2 es un lugar para una caja de hasta 60 cosas, tapada con lona verde; la descarga se vacía con un cargador rojo, como el almacén). El helicóptero no trae gasolina: llévasela por tubo al hangar y al estacionamiento. Elige origen y destino por su nombre y ponle nombre al helicóptero; antes de salir calcula la gasolina (ERROR DE CÁLCULO) y si el destino tiene lugar (DESTINO LLENO). Los demás jugadores ven tus helicópteros y lo que lleva tu dron colgando. Las máquinas ya no piden permiso para bajar: cavan solas sus capas y cada casilla da mucho más material. Se quitó el ascensor. Los camiones cargan de toda su zona de carga y de las cercanas. El almacén acepta cargadores: el rojo es un descargador que saca lo guardado a una cinta. La refinería da 6 piezas por cada 2 metal y ya no cuesta piezas (40 hierro, 20 cobre, 10 metal). Arreglos: íconos de otros jugadores duplicados al volver a entrar, la presa ya no se puede poner por la orilla, y el plano del generador eólico ya no sale con manchas.' },
    { id: '0.7.16', t: Date.UTC(2026, 11, 23, 20, 10), m: 'V0.7.16: las bombas ya no derraman ni hacen charcos (solo bombean lo que se usa). Arreglados los charcos con rayas o manchas negras. Los tubos se pegan a la refinería por cualquier casilla de sus lados (el frente saca gasolina) y a la grúa por cualquier lado de su toma, sin importar qué pusiste primero. El brillo del líquido corre desde la bomba hacia las máquinas. Los camiones vuelven a buscar gasolina cuando les queda poca. Las zonas de otros jugadores, con sus faros, se ven con el color de su facción aunque no estén conectados, y no se puede construir en ellas.' },
    { id: '0.7.15', t: Date.UTC(2026, 11, 23, 19, 10), m: 'V0.7.15: energía eólica: GENERADOR EÓLICO (20 cemento, 15 cobre) que se mejora a hierro y a titanio, más grande y con más energía; mira hacia donde viene el viento, y el viento ahora se ve con rayitas de aire. RECOLECTOR DE ARENA (12 hierro, 6 cobre, 10 cemento, usa energía): saca arena sin fin si está sobre arena, más rápido con agua por tubo. El ABONADOR recibe agua por tubo y se puede girar. Ahora ves las pistas, almacenes, camiones, tubos y puerto de otros jugadores, y sus grúas trabajando. Tus grúas siguen cavando mientras no estás (hasta 3 horas). Flechita para esconder la información de la tarjeta. Arreglados los charcos que se veían con rayas.' },
    { id: '0.7.14', t: Date.UTC(2026, 11, 23, 3, 45), m: 'V0.7.14: el DESCARGADOR ya no necesita piezas: ahora cuesta 6 de hierro y 3 de cobre.' },
    { id: '0.7.13', t: Date.UTC(2026, 11, 23, 2, 15), m: 'V0.7.13: arreglo urgente. Al abrir el juego con tu cuenta, mientras se cargaba tu base, el dron podía quedar en una posición rota y salían errores en rojo. Ahora eso no pasa, y si tu posición guardada quedó rota, el juego te lleva solo a tu base. Tu base y tus materiales no se tocaron. También: con la cámara alejada al máximo en una base grande, la grúa, la granja de árboles y otras cosas desaparecían porque el juego tenía un tope de dibujos por pantalla; ahora el tope es mucho más alto y se ven a cualquier distancia.' },
    { id: '0.7.12', t: Date.UTC(2026, 11, 23, 2, 0), m: 'V0.7.12: mercados y Exos, la moneda del juego (se guardan en tu HQ). MEWTTY, el agente: su nave verde llega al Community Center de día y se va de noche (cambia un poco cada día; el letrero dice cuánto falta). Vende cosas básicas (5 al azar cada 30 min, con un límite por jugador) y te compra cualquier material al precio mínimo. Para comprar necesitas el Área de recepción y para vender el Área de exportación. MERCADO ENTRE JUGADORES (nueva sala del Community Center): COMPRAR con buscador, VENDER con precio mínimo por material y MIS OFERTAS. Hasta 5 ofertas de 3 días; lo que publicas sale de tu HQ y vuelve si cancelas o vence. Lo vendido se cobra solo, menos un 5 % porque el Community Center no se mantiene solo. Las plataformas bajo exportación y recepción muestran una caja por cada oferta tuya o cada compra a Mewtty. Para el mercado entre jugadores hay reglas nuevas de Firebase (v6).' },
    { id: '0.7.11', t: Date.UTC(2026, 11, 22, 22, 45), m: 'V0.7.11: base marina. SUBMARINO DE CONSTRUCCIÓN: se arma en el astillero (CONSTRUIR SUBMARINO), eliges su color (amarillo, azul marino o metal) y lo mejoras: franjas de cobre, hierro y planchas de metal, cada nivel más rápido y con más alcance. Se sumerge y suelda solo los pilares y el piso de titanio. NÚCLEO PORTÁTIL (pestaña NÚCLEO): lo llenas de materiales, el dron lo lleva colgando y lo sueltas donde quieras; en el agua abre 4 flotadores y te da zona sobre el mar, y lejos de tu base lo que construyes ahí se paga con lo que lleva adentro. PILAR DE TITANIO (2 x 2, columna de acero con la cabeza de titanio) y PISO DE TITANIO unido a los pilares (en LOGÍSTICA): encima va lo que quieras, como en tierra. Arreglos: el tubo se mete debajo de la bomba de petróleo, el líquido se ve pasar por los tubos (más fuerte con más presión), el tubo elevado horizontal ya no queda corrido y la gasolinera avisa si le llega petróleo en vez de gasolina.' },
    { id: '0.7.10', t: Date.UTC(2026, 11, 22, 19, 50), m: 'V0.7.10: electrónica y puerto. ENSAMBLADORA (paredes de metal y techo de vidrio, se ve todo adentro): cable (1 cobre + 1 caucho → 2), circuito (1 silicio + 2 cables + 1 estaño) y procesador (2 circuitos + 1 oro); eliges qué fabricar y hace sola lo del camino. SEMBRADORA para las granjas (4 circuitos + 10 cobre): siembra y corta por filas parejas. PUERTO en LOGÍSTICA: patios de containers de envío y de recepción (40 cosas por container, se mezclan), MUELLE junto al agua, GRÚA PLUMA que carga y descarga barcos, ASTILLERO en el mar que se inunda para sacar el BARCO carguero de 4 containers; eliges dos puertos y va y viene solo (usa gasolina de una gasolinera cerca). BORDE de adorno en LOGÍSTICA: el mismo cemento del muelle, sobre el agua baja (2 cemento por casilla; los barcos no pasan por encima). El faro se puede poner hasta 20 casillas afuera del borde de tu zona (zona en cadena). Arreglo: la bomba de petróleo guarda hasta 30 L y ya no se derrama; la refinería guarda hasta 40 caucho.' },
    { id: '0.7.9', t: Date.UTC(2026, 11, 22, 0, 55), m: 'V0.7.9: petróleo. Hay pozas de petróleo en casi todos los biomas, más grandes y comunes en los desiertos. BOMBA DE PETRÓLEO sobre la poza, REFINERÍA (2 petróleo → 1 caucho + 1 gasolina) y GASOLINERA (más larga = más surtidores, cuesta más). Los camiones nuevos son de 8 x 8 con caja abierta, del color del bioma donde los armas, cuestan caucho para las ruedas y gastan poca gasolina: van solos a cargar cuando les falta. El faro llega el doble de lejos (28, 40 y 70 casillas). Botón VACIAR para el dron (tecla V). El núcleo guarda 50% más de piedra, madera, hojas y semillas. Lupa para buscar el material en los clasificadores y el descargador. El cemento se hace con cualquier piedra o arena (o tierra). El botón de borrar borra también pistas, zonas, piso, cargadores, almacenes y camiones. El almacén guarda en todas sus casillas; la zona de carga junta 4 cajas por casilla; el cargador tiene techo; el camión lleva cajas. Arreglos: curvas de las cintas, minerales cortados entre cintas, pistas en vertical, flores sobre el cemento y techo transparente con el dron encima.' },
    { id: '0.7.8', t: Date.UTC(2026, 11, 21, 21, 50), m: 'V0.7.8: nueva pestaña LOGÍSTICA. Pinta piso de cemento, pistas de tránsito, zona de carga y estacionamientos: la carga con los estacionamientos pegados forma una nave con muro, techo de cemento (de lejos) y portones. El CARGADOR de metal (2 a 6 casillas, hierro y cobre) es por donde entran (verde) y salen (rojo) las cosas. Los camiones (20 hierro + 10 cobre + 5 piezas) cargan en los estacionamientos que elijas, van por las pistas sin montarse y dejan todo en los almacenes, que armas en 3 pasos: área, entradas y obra. El contador de arriba suma núcleo y almacenes, y construyes con todo. Faro de zona nuevo visto desde arriba: cobre en nivel 1, hierro en nivel 2 y placas de metal en nivel 3, con un haz de luz que gira de noche. Cemento y metal nuevos en todo: estuco en muros y columnas, cemento escobillado en los pisos y chapa estriada en el metal. Franjas amarillas y negras nítidas.' },
    { id: '0.7.7', t: Date.UTC(2026, 11, 21, 21, 45), m: 'V0.7.7: agua para las grúas. Nueva pestaña LÍQUIDOS: bomba de agua en la orilla (8 cobre + 10 cemento + 6 hierro, saca 0,5 L/s), tubo de vidrio (1 vidrio + 1 hierro) y tubo elevado que pasa por arriba de hasta 4 casillas. El vidrio sale del horno: 2 arena → 1 vidrio. Todas las grúas tienen una toma de agua en la punta del riel, del lado de la tolva: con agua se mueven y bajan el gancho hasta un 50% más rápido (cada grúa usa 1 L/s). Si un tubo no lleva a nada, el agua se derrama y hace un charco. Las grúas ya no piden permiso: bajan solas a la siguiente capa. El dron junta arena si la tocas (o con el cuadro verde). La cinta elevada reemplaza al puente de cinta: tocas una punta y luego la otra. Las cintas que llegan por el costado se unen. Los clasificadores se giran uno por uno: lo elegido sale por la flecha. Faro de zona nuevo de cobre y cemento (15 cobre + 20 cemento), da más zona y se mejora dos veces. La zona ganada se ve en el minimapa. Lo que recoges sale en letras blancas chicas bajo los avisos.' },
    { id: '0.7.6', t: Date.UTC(2026, 11, 20, 23, 58), m: 'V0.7.6: el núcleo crece al subir de nivel: 6 x 3, luego 8 x 4 (Estación), 10 x 5 (Centro) y 12 x 6 (Ciudadela), cada uno con su propio diseño y un panel solar más grande. Subir de nivel ahora es una obra: PONER EN OBRA en la tarjeta del núcleo, el dron lleva los materiales a los andamios y se arma en 40 s. Si algo estorba en el espacio nuevo, se marca en rojo. Nivel 2: 80 cobre, 60 hierro, 60 cemento, 20 piezas, 10 silicio. Nivel 3: 150 metal, 60 silicio, 30 estaño, 15 oro, 40 piezas. Nivel 4: 120 titanio, 60 litio, 20 platino, 80 hierro, 40 níquel. El núcleo guarda hasta 500 de cada material (1000, 2500 y 5000 en los niveles 2 a 4). Arreglos: los íconos de las grúas salían en blanco. Al iniciar, el juego revisa que todo esté listo antes de mostrar el mapa, se recarga solo si el navegador mezcló archivos de dos versiones, y si algo falla jugando se repara sin cerrarse. Lo que falle queda en un botón rojo "!" que puedes copiar y mandar.' },
    { id: '0.7.5', t: Date.UTC(2026, 11, 20, 23, 25), m: 'V0.7.5: grúa alta de titanio (MINERÍA, núcleo nivel 3): marco de 2 casillas de grosor, cava 4 casillas a la vez (2 x 2) y llega hasta la capa ígnea (capa 12); tiene cajas eléctricas de estaño con contactos de oro y necesita 4 de energía. Mide de 9 x 9 hasta 21 de ancho y 40 de largo. El mineral bajo tierra ahora se ve como piedritas angulosas del color del mineral, dentro del hoyo, sin pasar sobre los bordes. Núcleo nuevo de 6 x 3: cemento, placas de metal y cobre, con su panel solar de 3 x 3 al lado (la tapa se corre al aterrizar). El dron va a la mitad de su velocidad cuando carga el núcleo.' },
    { id: '0.7.4', t: Date.UTC(2026, 11, 20, 22, 50), m: 'V0.7.4: un solo puente nuevo: losa de hormigón con columnas cuadradas de cemento al medio (una cada 6 casillas) y, en las orillas, columnas más robustas con zapata escalonada, contrafuertes y placa de acero con pernos, unidas por vigas reticuladas por los dos lados y cruzando la losa en cada par de columnas. Las vigas se eligen al construir (VIGAS DE…): cobre hasta 8 casillas, hierro hasta 12 y metal hasta 16; cada casilla cuesta 2 cemento y 1 del material. Tus puentes de madera y de cemento pasan a vigas de cobre, y los de metal a vigas de metal, sin costo. La presa hidroeléctrica es ahora una presa de gravedad: cresta de hormigón con juntas y el borde del embalse mojado, cara en escalones, vertederos con agua blanca, rejillas de toma y casas de turbinas al pie, espuma río abajo y luces de noche. En el modo vista, mantén apretada la pantalla y arrastra: el cuadro verde marca los árboles, arbustos y rocas, y con ✓ el dron va solo a sacarlos y vuelve al núcleo a descargar (mueve el dron para tomar el control). En BORRAR, el cuadro rojo ahora también pide ✓ antes de marcar.' },
    { id: '0.7.3', t: Date.UTC(2026, 11, 20, 22, 20), m: 'V0.7.3: la granja ya no hace nada por arte de magia. Parte con el fondo de cemento vacío y necesita 1 tierra por casilla (por cinta o con ECHAR TIERRA); la sierra la reparte casilla por casilla. Semillas: cada árbol da la suya (roble, pino, acacia, palmera, ceiba y árbol de pantano) y los arbustos la suya; salen al cortar con el dron o la grúa. Eliges la especie con ESPECIE y siembras con SEMBRAR o por cinta. De cada corte guarda una semilla para replantar y a veces sobra una que va a la tolva. Mejoras de la sierra (MEJORAS): carro, hoja y cosecha, 2 niveles a 10 y 20 cobre; lo mejorado se ve del mismo cobre que la grúa básica. Las granjas que ya tenías quedan con tierra y plantadas.' },
    { id: '0.7.2', t: Date.UTC(2026, 11, 20, 19, 0), m: 'V0.7.2: granjas de árboles y de arbustos (en MINERÍA): un recuadro de cemento con tierra arada, las plantas crecen cada una a su ritmo y una sierra en un puente las corta y las lleva a la tolva. Árboles: 3 a 4 minutos, 3 madera y 2 hojas; arbustos: 1 a 1,5 minutos, 2 hojas. Refinería de abono (en PRODUCCIÓN): 2 azufre + 1 agua → 1 fertilizante; con él la granja crece un 50% más rápido (por cinta o con ABONAR). En el modo VISTA: tocar un árbol o una roca lo manda a talar o picar, tocar el agua llena el dron, y la sonda tiene su botón propio (llega hasta la piedra profunda). Los árboles ya no salen encima de las rocas.' },
    { id: '0.7.1', t: Date.UTC(2026, 11, 20, 18, 50), m: 'V0.7.1: rocas de oro y azufre rehechas. El oro es una roca oscura con vetas y pepitas de oro que brillan; el azufre, tres costras de cristal amarillo pálido sobre roca gris.' },
    { id: '0.7.0', t: Date.UTC(2026, 11, 20, 18, 50), m: 'V0.7.0: 12 capas con nombre (Tierra, Piedra, Piedra profunda, Roca, Roca profunda, Pizarra oscura, Granito, Basalto, Obsidiana, Manto rocoso, Roca magmática y Capa ígnea) y muchos minerales nuevos: cobre, azufre, cobalto, plata, oro, bauxita, wolframio, estaño, níquel y, más abajo, titanio, cromo, uranio, platino, molibdeno, iridio y osmio. Cada casilla de mineral da de 15 a 35 y la grúa la saca en varios viajes. La grúa básica llega hasta la roca profunda y la media hasta el basalto; lo duro se cava más lento. Las grúas y sus mejoras ahora usan cobre, y la básica se va viendo de cobre al mejorarla. Rocas de cobre, azufre y oro (el oro, escaso salvo en la arena), y rocas de hierro nuevas. Muros: cemento, cobre, hierro y metal. Salen los taladros y la bomba (te devuelvo lo que costaron). Tu zona inicial es el doble de grande y las piezas se llaman piezas mecánicas.' },
    { id: '0.6.5', t: Date.UTC(2026, 11, 20, 4, 40), m: 'V0.6.5: la tolva ya no se queda llena: no tiene viga de su lado y cualquier boca con cinta saca lo que espera. Mejoras como árbol: la básica tiene 3 ramas con hierro (moverse, capacidad, taladro) y la media elige un camino (cuatro taladros a la vez o rápida). Aviso de capa lista en la pantalla con botón para bajar (ya no hay letrero). QUITAR LA GRÚA devuelve los materiales y deja el hoyo para taladros. Minerales más grandes en las cintas, más hierro y carbón en la capa 2, y los depósitos se ven como parte del piso. BORRAR es un botón con basurero. Cintas como en Mindustry: mantén apretado y arrastra para pintar la línea.' },
    { id: '0.6.4', t: Date.UTC(2026, 11, 20, 3, 40), m: 'V0.6.4: nada se construye al tocar: lo que pones queda como plano azul y el dron empieza solo cuando tocas ✓ (verde); ✕ (rojo) lo cancela. Puedes poner muchas cintas, clasificadores y otras piezas en un mismo plano y confirmarlas juntas; tocar una pieza del plano la quita. GIRAR cambia la dirección (la flecha del plano muestra hacia dónde va). Muros, puertas y lanzadera también piden ✓.' },
    { id: '0.6.3', t: Date.UTC(2026, 11, 20, 3, 20), m: 'V0.6.3: los clasificadores (normal e inverso) ya no piden piezas: cuestan 4 hierro.' },
    { id: '0.6.2', t: Date.UTC(2026, 11, 20, 3, 10), m: 'V0.6.2: los rieles de la grúa forman un marco cerrado alrededor de la cantera, con vigas en los dos extremos y bloques en las esquinas. La grúa básica se puede mejorar con hierro (nivel 2: 15 hierro, nivel 3: 30 hierro): cada nivel es un 25% más rápida y lleva una casilla más por viaje antes de ir a la tolva. Los muros ya no tienen la línea verde en el medio.' },
    { id: '0.6.1', t: Date.UTC(2026, 11, 20, 3, 0), m: 'V0.6.1: las cintas que doblan ahora son una curva de verdad (lo que llevan sigue la curva), y las cintas pegadas ya no tienen la barra clara entre una y otra: se ven como una sola.' },
    { id: '0.6.0', t: Date.UTC(2026, 11, 20, 3, 0), m: 'V0.6.0: canteras con GRÚA en lugar de la máquina minera. En MINERÍA marcas el área con dos esquinas y el dron arma los rieles, el puente en alto con su carro y la cabeza colgando, y la tolva. La grúa quita sola los árboles y las rocas de adentro, cava casilla por casilla, fila por fila, y se detiene al terminar cada capa hasta que le des permiso. La tolva separa lo que sale: una boca por material, donde conectas una cinta (o pegada al núcleo entra directo), y el dron puede vaciarla. Grúa básica de madera y piedra, a manivela (hasta 9 de ancho, 15 de largo y capa 2); grúa media de metal con energía (hasta 15 x 30 y capa 3, desde el núcleo nivel 2). Faro de zona (NÚCLEO, 10 metal + 20 cemento) que agranda tu zona. Ahora se empieza sin recursos, y cavar sobre arena da arena.' },
    { id: '0.5.7', t: Date.UTC(2026, 11, 20, 1, 0), m: 'V0.5.7: la máquina minera sigue un plan fijo en la capa 1 (alarga la zanja, pasadas de 2 de corrido de la del fondo a la de adelante y las orillas al final), casi sin quedarse pensando. Agrandar una cantera ya cavada crea un pedazo que se cava como cantera nueva y se une cuando llega a la misma profundidad, con una sola bajada. Antes de cada viaje revisa que le alcance la batería para volver (AUTOCARGA se apaga en su tarjeta). Doble toque sobre una máquina: el dron se la lleva colgando, muy lento; doble toque otra vez para soltarla. Al marcar una cantera se ve dónde irán la bajada y el bolsillo.' },
    { id: '0.5.6', t: Date.UTC(2026, 11, 20, 0, 10), m: 'V0.5.6: el borde del camino se ve más natural: el suelo de al lado se mete en pedazos disparejos (pasto, nieve, tierra o arena), la grava se oscurece en la orilla, quedan piedritas sueltas afuera y las esquinas son redondeadas. El camino se pone tocando en la pantalla una esquina y después la otra.' },
    { id: '0.5.5', t: Date.UTC(2026, 11, 20, 0, 30), m: 'V0.5.5: la máquina minera abre desde arriba un bolsillo al lado de la zanja y después cava el resto de la capa 1 desde adentro del hoyo, dándose vuelta abajo. El CAMINO se pone como la cantera (una esquina y la otra) y su borde se mezcla con el suelo de al lado. Lo que llevan las cintas tiene forma propia (trozos de hierro, carbón, sacos de cemento, lingotes…). Las cintas y descargas se unen entre sí y con el núcleo. El núcleo mide 3 x 3 casillas justas. El joystick queda donde tocas y solo muestra el círculo del dedo.' },
    { id: '0.5.4', t: Date.UTC(2026, 11, 19, 20, 0), m: 'V0.5.4: la máquina minera limpia la capa 1 sola y se detiene con un letrero NO MINAR: para bajar a la siguiente capa le das permiso tocando la cantera. Camino de grava de 2 de ancho (OBRAS) para llevar lo cavado al núcleo, choque real (no atraviesa paredes ni gira donde no cabe), cambio de marcha, brazo plegado, y el dron corta arbustos (dan hojas).' },
    { id: '0.5.3', t: Date.UTC(2026, 11, 19, 18, 20), m: 'V0.5.3: carbón en el mundo: piedras con vetas de carbón en la superficie (el dron las pica) y depósitos bajo tierra. La sonda ahora muestra los depósitos de cada capa (hierro y carbón) y si hay arena.' },
    { id: '0.5.2', t: Date.UTC(2026, 11, 19, 18, 0), m: 'V0.5.2: puentes nuevos de ancho 2 o 3 (madera, cemento o metal) con pilares, estribos, barandas y faroles. La central hidroeléctrica ya se puede poner en cualquier ángulo, con grosor 2 o 3, presa con compuertas, turbinas y espuma. Muros con postes parejos, 3 o más muros sueltos en línea se ven como un tramo, y puedes construir pegado al borde de tu zona.' },
    { id: '0.5.1', t: Date.UTC(2026, 11, 19, 17, 30), m: 'V0.5.1: menú de construcción por secciones (Obras, Minería, Cintas, Fábricas, Energía, Núcleo) que cabe en el teléfono. Muros nuevos que se unen de verdad (recta, esquina, T, cruce y diagonal lisa), con parapeto, franja de tu facción, luces de noche y musgo o polvo según el bioma. Toca un muro para reforzarlo (metal, luego energía) o arrastra su punta para alargarlo hacia cualquier lado.' },
    { id: '0.5.0', t: Date.UTC(2026, 11, 19, 6, 30), m: 'V0.5.0: INDUSTRIA. Cintas como en Mindustry (cinta, distribuidor, cruce, puente de cinta, clasificador e inverso), descargador del núcleo, ascensor, taladros sobre depósitos y arena, horno (hierro → metal), refinería (metal → piezas), horno de silicio, bomba de litio, central hidroeléctrica sobre un río y nodos de energía. El núcleo sube de nivel con silicio. Puentes en diagonal, muros nuevos (4 en cuadrado = torre), puertas 2x2 a 4x2. La máquina cuesta 40 de hierro, la maneja su IA, se liga a una cantera y cava de corrido. Canteras de 9x9 a 35x35.' },
    { id: '0.4.3', t: Date.UTC(2026, 11, 19, 5, 30), m: 'V0.4.3: la máquina ya no se sube ni se baja de una rampa de costado: entra y sale solo de frente. Orugas en vez de ruedas (más angosta, gira en el lugar), rampas con costados en cuña, capas con textura continua y un Community Center nuevo.' },
    { id: '0.4.2', t: Date.UTC(2026, 11, 19, 5, 0), m: 'V0.4.2: la bajada de la cantera es recta y pegada a una pared, así el resto se cava completo (la capa 3 pide 6 casillas de largo; canteras desde 6 x 6). El frente se rompe a mordidas y el talud retrocede mientras el taladro trabaja. Las bajadas se usan solo de frente. El dron pica rocas y la máquina saca las rocas de la cantera.' },
    { id: '0.4.1', t: Date.UTC(2026, 11, 19, 4, 0), m: 'V0.4.1: ves las bases de los demás (canteras, muros, máquinas moviéndose). Camino de la cantera en L desde una esquina con rampas de 2 x 2, minado en filas rectas con efectos nuevos, botón BORRAR aparte, Cemento en vez de Mortero, HQ nuevo estilo estación espacial y WIPE de temporada para los admins.' },
    { id: '0.4.0', t: Date.UTC(2026, 11, 19, 2, 0), m: 'V0.4.0: JUGAR ahora te deja ir al planeta, a tu HQ en el espacio o al Community Center. La facción se elige una sola vez (la cambias en CAMBIAR FACCIÓN). Lanzadera y cohetes para guardar materiales en tu HQ.' },
    { id: '0.3.23', t: Date.UTC(2026, 11, 19, 1, 0), m: 'V0.3.23: la máquina arma una escalera recta de bajadas, se recupera de canteras desordenadas y quita el pasto en pasadas rectas.' },
    { id: '0.3.22', t: Date.UTC(2026, 11, 18, 23, 15), m: 'V0.3.22: máquina de 2 de ancho, camino real al núcleo y AGRANDAR canteras.' }
  ];
  var nNews = {}, nMine = {}, nOff = null, nOpen = false;
  // avisos de tu propia base (por ejemplo, una cantera que terminó su capa): se guardan en este equipo
  function nLocal() { try { return JSON.parse(load('nlocal', '[]')) || []; } catch (e) { return []; } }
  window.ExorLocalNotif = function (m, kind) {
    var L = nLocal().filter(function (i) { return i.m !== m; }); L.unshift({ id: 'l' + Date.now(), k: kind || 'TU BASE', m: String(m).slice(0, 200), t: Date.now() });
    save('nlocal', JSON.stringify(L.slice(0, 20))); nRender();
  };
  function nSeen() { try { return JSON.parse(load('nseen', '[]')) || []; } catch (e) { return []; } }
  function nItems() {
    var out = CHANGES.map(function (c) { return { id: 'u' + c.id, k: 'NOVEDAD', m: c.m, t: c.t }; });
    nLocal().forEach(function (v) { if (v && typeof v.m === 'string') out.push({ id: v.id, k: v.k || 'TU BASE', m: v.m, t: +v.t || 0, loc: v.id }); });
    Object.keys(nNews).forEach(function (k) { var v = nNews[k]; if (v && typeof v.m === 'string') out.push({ id: 'n' + k, k: 'AVISO DE LOS ADMINS', m: v.m, t: +v.t || 0 }); });
    Object.keys(nMine).forEach(function (k) { var v = nMine[k]; if (v && typeof v.m === 'string') out.push({ id: 'p' + k, k: v.k === 'join' ? 'BASES' : v.k === 'amigo' ? 'AMISTAD' : v.k === 'proyecto' ? 'PROYECTO' : 'PARA TI', m: v.m, t: +v.t || 0, del: k }); });
    return out.sort(function (a, b) { return b.t - a.t; });
  }
  function nRender() {
    var items = nItems(), seen = nSeen(), unseen = items.filter(function (i) { return seen.indexOf(i.id) < 0; }).length, bd = $('nBadge');
    bd.textContent = unseen > 9 ? '9+' : unseen; bd.classList.toggle('on', unseen > 0 && !nOpen);
    if (!nOpen) return;
    var L = $('nList'); L.innerHTML = '';
    if (!items.length) L.innerHTML = '<div class="nitem">No hay notificaciones.</div>';
    items.forEach(function (i) {
      var d = document.createElement('div'); d.className = 'nitem' + (seen.indexOf(i.id) < 0 ? ' new' : '');
      var when = i.t ? new Date(i.t).toLocaleDateString('es', { day: 'numeric', month: 'short' }) : '';
      d.innerHTML = '<small>' + i.k + (when ? ' · ' + when : '') + '</small>';
      if (i.loc) { var xl = document.createElement('button'); xl.className = 'nx'; xl.textContent = 'BORRAR'; xl.addEventListener('click', function () { save('nlocal', JSON.stringify(nLocal().filter(function (v) { return v.id !== i.loc; }))); nRender(); }); d.appendChild(xl); }
      if (i.del) { var x = document.createElement('button'); x.className = 'nx'; x.textContent = 'BORRAR'; x.addEventListener('click', function () { window.ExorNet.base.delNotif(i.del); }); d.appendChild(x); }
      d.appendChild(document.createTextNode(i.m)); L.appendChild(d);
    });
    save('nseen', JSON.stringify(items.map(function (i) { return i.id; }).slice(0, 80)));
  }
  $('bBell').addEventListener('click', function () { audio.blip('click'); nOpen = !$('npanel').classList.contains('on'); $('npanel').classList.toggle('on', nOpen); nRender(); });
  $('nClose').addEventListener('click', function () { nOpen = false; $('npanel').classList.remove('on'); nRender(); });
  setInterval(function () {
    var B = window.ExorNet && window.ExorNet.base; if (!B || !B.watchNotif) return;
    var uid = B.uid();
    if (uid && !nOff) nOff = { uid: uid, off: B.watchNotif(function (news, mine) { nNews = news; nMine = mine; nRender(); }) };
    else if (nOff && nOff.uid !== uid) { nOff.off(); nOff = null; nNews = {}; nMine = {}; nRender(); }
  }, 3000);
  nRender();

  // ---------- Inicio ----------
  buildCards();
  // El menú de desarrollador ya no usa código: se abre con /Mewtty en el chat, solo con la cuenta de administrador.
  save('dev', '');

  updateChosen();
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', function () { setTimeout(resize, 200); });
  if (!initGL()) {
    $('loader').style.display = 'none';
    $('nogl').style.display = 'flex';
    return;
  }
  if (!settings.quality) { settings.quality = defaultQuality(); }
  refreshSettingsUI();
  resize();
  try {
    startBake();
  } catch (err) {
    $('ltext').textContent = 'Error al crear el planeta';
    console.error(err);
    return;
  }
  canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); }, false);
  canvas.addEventListener('webglcontextrestored', function () {
    renderer = null;
    if (game) { try { game.dispose(); } catch (e) {} game = null; }
    startBake();
    if (screenName === 'game') { var f = factionById(load('faction', '')); if (f) enterWorld(f); else exitWorld(); }
  }, false);
  requestAnimationFrame(frame);
  requestAnimationFrame(pollPad);
})();

