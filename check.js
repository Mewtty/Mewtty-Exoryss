// Exoryss · revisión al iniciar y registro de errores.
// Junta los errores del juego en una lista (botón rojo "!" arriba a la izquierda), revisa que todos los archivos
// sean de la misma versión y, si el navegador mezcló archivos viejos con nuevos, los vuelve a bajar y recarga una vez.
(function (root) {
  'use strict';
  var FILES = ['shaders.js', 'planet.js', 'worldgen.js', 'cranesprites.js', 'sprites.js', 'mesh.js', 'world.js', 'hq.js', 'market.js', 'industry.js', 'crane.js', 'farm.js', 'logistics.js', 'fluids.js', 'port.js', 'air.js', 'base.js', 'space.js', 'designer.js', 'game.js', 'auth.js', 'net.js', 'main.js'];
  var log = [], seen = {}, btn = null, panel = null, uiT = 0;
  function add(kind, msg) {
    msg = String(msg || '?').slice(0, 300); var key = kind + '|' + msg;
    if (seen[key]) { seen[key].n++; ui(); return; }
    var e = { t: new Date().toTimeString().slice(0, 8), k: kind, m: msg, n: 1 }; seen[key] = e; log.push(e);
    if (log.length > 80) { var old = log.shift(); delete seen[old.k + '|' + old.m]; }
    try { console.warn('[Exoryss]', kind, msg); } catch (er) {}
    ui();
  }
  function where(err) { var s = err && err.stack ? String(err.stack).split('\n') : []; for (var i = 0; i < s.length; i++) { var m = s[i].match(/([a-z]+\.js)[^:]*:(\d+)/i); if (m) return ' @' + m[1] + ':' + m[2]; } return ''; }
  function errText(err) { return (err && err.message ? err.message : String(err)) + where(err); }
  if (typeof window !== 'undefined' && window.addEventListener) {
    window.addEventListener('error', function (e) { if (!e) return; add('error', (e.message || 'error') + (e.filename ? ' @' + String(e.filename).split('/').pop().split('?')[0] + ':' + e.lineno : '')); });
    window.addEventListener('unhandledrejection', function (e) { add('promesa', errText(e && e.reason)); });
  }
  // botón y panel (se crean solos la primera vez que hay algo que mostrar)
  function ui() {
    if (typeof document === 'undefined' || !document.body) return;
    if (uiT) return; uiT = setTimeout(function () { uiT = 0; draw(); }, 50);
  }
  function draw() {
    var errs = log.filter(function (e) { return e.k !== 'ok'; });
    if (!btn) {
      if (!errs.length) return;
      btn = document.createElement('button'); btn.id = 'gErrBtn';
      btn.style.cssText = 'position:fixed;left:12px;top:50%;z-index:60;min-width:40px;height:40px;border-radius:20px;border:2px solid #ff8a80;background:rgba(80,10,10,0.85);color:#fff;font:700 15px sans-serif;padding:0 10px;';
      btn.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
      btn.addEventListener('click', function (e) { e.stopPropagation(); toggle(); });
      document.body.appendChild(btn);
    }
    btn.textContent = '! ' + errs.length;
    btn.style.display = errs.length ? '' : 'none';
    if (panel && panel.style.display !== 'none') fill();
  }
  function toggle() {
    if (!panel) {
      panel = document.createElement('div'); panel.id = 'gErrPanel';
      panel.style.cssText = 'position:fixed;left:8px;right:8px;top:8%;bottom:8%;z-index:61;background:rgba(12,16,22,0.96);border:1px solid #5a6472;border-radius:12px;color:#e8eef8;font:13px monospace;display:flex;flex-direction:column;';
      ['pointerdown', 'pointerup', 'click', 'wheel'].forEach(function (t) { panel.addEventListener(t, function (e) { e.stopPropagation(); }); });
      document.body.appendChild(panel);
    } else if (panel.style.display !== 'none') { panel.style.display = 'none'; return; }
    panel.style.display = 'flex'; fill();
  }
  function text() { return 'Exoryss ' + (root.__EXPECT || '?') + ' · ' + navigator.userAgent.slice(0, 120) + '\n' + log.map(function (e) { return e.t + ' [' + e.k + '] ' + e.m + (e.n > 1 ? ' (x' + e.n + ')' : ''); }).join('\n'); }
  function fill() {
    panel.innerHTML = '';
    var hd = document.createElement('div'); hd.style.cssText = 'padding:12px 14px;font:700 15px sans-serif;border-bottom:1px solid #333c48;'; hd.textContent = 'REGISTRO DEL JUEGO · lo que falló al iniciar o al jugar'; panel.appendChild(hd);
    var ls = document.createElement('div'); ls.style.cssText = 'flex:1;overflow:auto;padding:10px 14px;white-space:pre-wrap;word-break:break-word;';
    ls.textContent = log.length ? log.map(function (e) { return e.t + '  ' + e.k.toUpperCase() + '  ' + e.m + (e.n > 1 ? '  (x' + e.n + ')' : ''); }).join('\n') : 'Sin problemas.'; panel.appendChild(ls);
    var row = document.createElement('div'); row.style.cssText = 'display:flex;gap:10px;padding:10px 14px;border-top:1px solid #333c48;';
    function b(t, fn) { var x = document.createElement('button'); x.textContent = t; x.style.cssText = 'flex:1;height:42px;border-radius:8px;border:1px solid #5a6472;background:#1c2430;color:#e8eef8;font:700 14px sans-serif;'; x.addEventListener('click', function (e) { e.stopPropagation(); fn(x); }); row.appendChild(x); }
    b('COPIAR', function (x) { var t = text(); function ok() { x.textContent = 'COPIADO'; } try { navigator.clipboard.writeText(t).then(ok, function () { manual(t); ok(); }); } catch (er) { manual(t); ok(); } });
    b('BORRAR', function () { log.length = 0; seen = {}; if (btn) btn.style.display = 'none'; fill(); });
    b('CERRAR', function () { panel.style.display = 'none'; });
    panel.appendChild(row);
  }
  function manual(t) { var ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); } catch (er) {} document.body.removeChild(ta); }
  // versiones: cada archivo anota la suya al final (window.__EXV)
  function versions() {
    var want = root.__EXPECT, got = root.__EXV || {}, bad = [];
    if (!want) return bad;
    FILES.forEach(function (f) { if (got[f] !== want) bad.push(f + ' (' + (got[f] || 'no cargó') + ')'); });
    return bad;
  }
  // si el navegador mezcló versiones: se bajan de nuevo sin caché y se recarga una sola vez
  function fixVersions() {
    var bad = versions(); if (!bad.length) return false;
    add('versión', 'Archivos de otra versión: ' + bad.join(', '));
    var tried = null; try { tried = sessionStorage.getItem('exo_fix'); } catch (er) {}
    if (tried === root.__EXPECT || typeof fetch === 'undefined') return false;
    try { sessionStorage.setItem('exo_fix', root.__EXPECT); } catch (er) {}
    var all = ['index.html', './'].concat(FILES.map(function (f) { return f + '?v=' + root.__EXPECT; }));
    Promise.all(all.map(function (u) { return fetch(u, { cache: 'reload' }).catch(function () {}); })).then(function () { location.reload(); });
    return true;
  }
  // ejecuta un paso sin que un error lo corte todo
  function guard(name, fn) { try { return fn(); } catch (e) { add(name, errText(e)); return undefined; } }
  root.ExorCheck = { add: add, err: function (name, e) { add(name, errText(e)); }, guard: guard, versions: versions, fixVersions: fixVersions, log: function () { return log; }, text: text, FILES: FILES };
})(typeof window !== 'undefined' ? window : globalThis);
