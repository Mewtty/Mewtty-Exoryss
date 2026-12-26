// Cuenta con Google (Firebase). Usa el mismo proyecto que el juego de los Backrooms,
// así que el dominio mewtty.github.io ya está autorizado y la misma cuenta sirve en ambos.
(function (root) {
  'use strict';
  var CFG = { apiKey: 'AIzaSyDH6ZCFAySYWGk2HkWB6g4ObaL7KH9LZ1w', authDomain: 'mewtty-backrooms.firebaseapp.com',
    databaseURL: 'https://mewtty-backrooms-default-rtdb.firebaseio.com', projectId: 'mewtty-backrooms',
    storageBucket: 'mewtty-backrooms.firebasestorage.app', messagingSenderId: '167778141886', appId: '1:167778141886:web:08dde60837c84226b1c0ef' };
  var V = 'https://www.gstatic.com/firebasejs/10.12.2/';
  var F = null, user = null, known = false, failed = false, listeners = [], loading = null, errFns = [], lastErr = '';
  function err(m) { lastErr = m; errFns.forEach(function (fn) { try { fn(m); } catch (e) {} }); }
  function onError(fn) { errFns.push(fn); if (lastErr) fn(lastErr); }

  function emit() { listeners.forEach(function (fn) { try { fn(user, { known: known, failed: failed }); } catch (e) {} }); }
  function norm(u) {
    if (!u) return null;
    return { id: u.uid, name: (u.displayName || (u.email || 'Jugador').split('@')[0]).slice(0, 24), photo: u.photoURL || '' };
  }
  function init() {
    if (loading) return loading;
    if (location.protocol === 'file:') { failed = true; known = true; emit(); return (loading = Promise.resolve(false)); }
    var tm = new Promise(function (_, rej) { setTimeout(function () { rej(new Error('timeout')); }, 10000); });
    loading = Promise.race([Promise.all([import(V + 'firebase-app.js'), import(V + 'firebase-auth.js'), import(V + 'firebase-database.js').catch(function () { return null; })]), tm]).then(function (m) {
      var A = m[0], Au = m[1], D = m[2];
      var app = A.initializeApp(CFG);
      F = { auth: Au.getAuth(app), Au: Au, D: D, db: D ? D.getDatabase(app) : null };
      var red = 0; try { red = +sessionStorage.getItem('exoryss_redir') || 0; sessionStorage.removeItem('exoryss_redir'); } catch (e) {}
      Au.getRedirectResult(F.auth).then(function (r) {
        if (red && !(r && r.user) && !F.auth.currentUser) err('Volviste de Google, pero la cuenta no llegó al juego. Puede ser que el navegador bloquee las cookies de otros sitios.');
      }).catch(function (e) { if (red) err(msg(e)); });
      Au.onAuthStateChanged(F.auth, function (u) { user = norm(u); known = true; emit(); });
      return true;
    }).catch(function () { failed = true; known = true; emit(); return false; });
    return loading;
  }
  // Igual que en los Backrooms: la ventana de Google se abre directo desde el toque, sin esperas en medio
  // (si se abre tarde, el celular la trata como ventana no pedida). Si en el celular la ventana falla una vez,
  // el siguiente intento usa el otro método de Google (redirección: la página va a Google y vuelve).
  var popFails = 0;
  function msg(e) {
    var c = (e && e.code) || '';
    if (c === 'auth/popup-closed-by-user') return 'La ventana de Google se cerró antes de terminar (' + c + '). ' + (touch() ? 'Toca INICIAR SESIÓN otra vez: probaré con el otro método de Google.' : 'Prueba otra vez.');
    if (c === 'auth/unauthorized-domain') return 'Este dominio no está autorizado en Firebase (' + c + ').';
    if (c === 'auth/network-request-failed') return 'Sin conexión. Revisa tu internet (' + c + ').';
    return 'No se pudo entrar (' + (c || (e && e.message) || 'error desconocido') + ').';
  }
  function redirect(pr) {
    try { sessionStorage.setItem('exoryss_redir', String(Date.now())); } catch (e) {}
    return F.Au.signInWithRedirect(F.auth, pr);
  }
  function popup() {
    var Au = F.Au, pr = new Au.GoogleAuthProvider();
    if (popFails > 0 && touch()) return redirect(pr);
    return Au.signInWithPopup(F.auth, pr).catch(function (e) {
      var c = e.code || '';
      if (/popup-blocked|operation-not-supported|cancelled-popup/.test(c)) return redirect(pr);
      if (c === 'auth/popup-closed-by-user') popFails++;
      throw new Error(msg(e));
    });
  }
  function touch() { return ('ontouchstart' in window) || (navigator.maxTouchPoints || 0) > 0; }
  function signIn() {
    if (F) return popup();
    return init().then(function (ok) { if (!ok) throw new Error('offline'); return popup(); });
  }
  function signOut() { if (F) return F.Au.signOut(F.auth); return Promise.resolve(); }
  function onChange(fn) { listeners.push(fn); if (known) fn(user, { known: known, failed: failed }); }

  // Cuenta de administrador (la misma que usan los comandos /Mewtty de los Backrooms)
  var ADMIN = 'rBuEcXmFBGTw1KwwQsf1zY59fJ83';
  function isAdmin() {
    if (!user) return Promise.resolve(false);
    if (user.id === ADMIN) return Promise.resolve(true);
    if (!F || !F.db) return Promise.resolve(false);
    return F.D.get(F.D.ref(F.db, 'admins/' + user.id)).then(function (s) { return s.val() === true; }).catch(function () { return false; });
  }
  root.ExorAuth = { init: init, isAdmin: isAdmin, db: function () { return F && F.db ? { D: F.D, db: F.db } : null; }, signIn: signIn, signOut: signOut, onChange: onChange, onError: onError, get user() { return user; }, get failed() { return failed; } };
})(window);

;(function (r) { (r.__EXV = r.__EXV || {})['auth.js'] = '0.7.29.6'; /*EXV*/ })(typeof window !== 'undefined' ? window : globalThis);
