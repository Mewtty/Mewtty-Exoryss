// Dibujo del planeta con WebGL. Funciona igual en el navegador y en las pruebas.
(function (root) {
  var S = root.PLANET_SHADERS;

  function compile(gl, type, src) {
    var sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      var log = gl.getShaderInfoLog(sh);
      gl.deleteShader(sh);
      throw new Error('Shader: ' + log);
    }
    return sh;
  }

  function program(gl, fs) {
    var p = gl.createProgram();
    gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, S.QUAD_VS));
    gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, fs));
    gl.bindAttribLocation(p, 0, 'aPos');
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('Link: ' + gl.getProgramInfoLog(p));
    var u = {};
    var n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (var i = 0; i < n; i++) {
      var info = gl.getActiveUniform(p, i);
      u[info.name] = gl.getUniformLocation(p, info.name);
    }
    return { p: p, u: u };
  }

  function makeTarget(gl, w, h, repeatS) {
    var t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, repeatS ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    var fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { tex: t, fb: fb, w: w, h: h };
  }

  function create(gl, opts) {
    opts = opts || {};
    var size = opts.size || 2048; // ancho de la textura del planeta
    var seed = opts.seed || [3.7, -1.2, 8.4];

    var buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);

    var progs = {
      planet: program(gl, S.PLANET_BAKE),
      cloud: program(gl, S.CLOUD_BAKE),
      neb: program(gl, S.NEBULA_BAKE),
      moon: program(gl, S.MOON_BAKE),
      main: program(gl, S.MAIN_FS)
    };

    var half = Math.max(512, size / 2);
    var T = {
      surf: makeTarget(gl, size, size / 2, true),
      glow: makeTarget(gl, half, half / 2, true),
      cloud: makeTarget(gl, half, half / 2, true),
      neb: makeTarget(gl, 1024, 512, true),
      moon: makeTarget(gl, 512, 256, true)
    };

    // Trabajos de horneado en franjas para no congelar el teléfono.
    var jobs = [];
    function addJob(target, prog, mode, rowsPerStep) {
      for (var y = 0; y < target.h; y += rowsPerStep) {
        jobs.push({ t: target, p: prog, mode: mode, y: y, rows: Math.min(rowsPerStep, target.h - y), cost: target.w * Math.min(rowsPerStep, target.h - y) });
      }
    }
    var rowStep = Math.max(16, Math.floor(262144 / size));
    addJob(T.neb, progs.neb, 0, 128);
    addJob(T.moon, progs.moon, 0, 256);
    addJob(T.surf, progs.planet, 0, rowStep);
    addJob(T.glow, progs.planet, 1, rowStep * 2);
    addJob(T.cloud, progs.cloud, 0, rowStep * 2);
    var totalCost = 0, doneCost = 0, ji = 0;
    jobs.forEach(function (j) { totalCost += j.cost; });

    function runJob(j) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, j.t.fb);
      gl.viewport(0, 0, j.t.w, j.t.h);
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(0, j.y, j.t.w, j.rows);
      gl.useProgram(j.p.p);
      gl.uniform2f(j.p.u.uRes, j.t.w, j.t.h);
      gl.uniform3f(j.p.u.uSeed, seed[0], seed[1], seed[2]);
      if (j.p.u.uMode) gl.uniform1f(j.p.u.uMode, j.mode);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.disable(gl.SCISSOR_TEST);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }

    // Hace trabajo por hasta "budget" píxeles; devuelve el avance (0..1).
    function bake(budget) {
      var spent = 0;
      while (ji < jobs.length && (spent === 0 || spent + jobs[ji].cost <= budget)) {
        runJob(jobs[ji]);
        spent += jobs[ji].cost;
        doneCost += jobs[ji].cost;
        ji++;
      }
      return ji >= jobs.length ? 1 : doneCost / totalCost;
    }

    function draw(w, h, p) {
      var m = progs.main, u = m.u;
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, w, h);
      gl.useProgram(m.p);
      var units = [['uSurf', T.surf], ['uGlow', T.glow], ['uCloud', T.cloud], ['uNeb', T.neb], ['uMoonT', T.moon]];
      for (var i = 0; i < units.length; i++) {
        gl.activeTexture(gl.TEXTURE0 + i);
        gl.bindTexture(gl.TEXTURE_2D, units[i][1].tex);
        gl.uniform1i(u[units[i][0]], i);
      }
      gl.uniform2f(u.uRes, w, h);
      gl.uniform1f(u.uTime, p.time);
      gl.uniform1f(u.uDpr, p.dpr);
      gl.uniform3f(u.uPlanet, p.cx, p.cy, p.r);
      gl.uniform1f(u.uSpin, p.spin);
      gl.uniform1f(u.uCloudSpin, p.cloudSpin);
      gl.uniform1f(u.uTilt, 0.36);
      var sx = -0.80, sy = 0.32, sz = 0.50, sl = Math.sqrt(sx * sx + sy * sy + sz * sz);
      gl.uniform3f(u.uSun, sx / sl, sy / sl, sz / sl);
      gl.uniform3f(u.uAtmo, p.atmo[0], p.atmo[1], p.atmo[2]);
      gl.uniform1f(u.uBump, size / (4 * Math.PI) * 0.12);
      gl.uniform2f(u.uTexel, 1 / size, 2 / size);
      gl.uniform4f(u.uMoon, p.moon[0], p.moon[1], p.moon[2], p.moon[3]);
      gl.uniform1f(u.uMoonR, 0.15);
      gl.uniform1f(u.uSkyRot, p.skyRot);
      gl.uniform1f(u.uFade, p.fade);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    function dispose() {
      Object.keys(T).forEach(function (k) { gl.deleteTexture(T[k].tex); gl.deleteFramebuffer(T[k].fb); });
      Object.keys(progs).forEach(function (k) { gl.deleteProgram(progs[k].p); });
      gl.deleteBuffer(buf);
    }

    return { bake: bake, draw: draw, dispose: dispose, size: size };
  }

  root.PlanetRenderer = { create: create };
})(typeof window !== 'undefined' ? window : globalThis);

;(function (r) { (r.__EXV = r.__EXV || {})['planet.js'] = '0.7.21.1'; /*EXV*/ })(typeof window !== 'undefined' ? window : globalThis);
