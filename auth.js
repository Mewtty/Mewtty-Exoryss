// Cuenta con Google (Firebase). Usa el mismo proyecto que el juego de los Backrooms,
// así que el dominio mewtty.github.io ya está autorizado y la misma cuenta sirve en ambos.
(function (root) {
  'use strict';
  var CFG = { apiKey: 'AIzaSyDH6ZCFAySYWGk2HkWB6g4ObaL7KH9LZ1w', authDomain: 'mewtty-backrooms.firebaseapp.com',
    databaseURL: 'https://mewtty-backrooms-default-rtdb.firebaseio.com', projectId: 'mewtty-backrooms',
    storageBucket: 'mewtty-backrooms.firebasestorage.app', messagingSenderId: '167778141886', appId: '1:167778141886:web:08dde60837c84226b1c0ef' };
  var V = 'https://www.gstatic.com/firebasejs/10.12.2/';
  var F = null, user = null, known = false, failed = false, listeners = [], loading = null;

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
      Au.getRedirectResult(F.auth).catch(function () {});
      Au.onAuthStateChanged(F.auth, function (u) { user = norm(u); known = true; emit(); });
      return true;
    }).catch(function () { failed = true; known = true; emit(); return false; });
    return loading;
  }
  function signIn() {
    return init().then(function (ok) {
      if (!ok) throw new Error('offline');
      var Au = F.Au, pr = new Au.GoogleAuthProvider();
      pr.setCustomParameters({ prompt: 'select_account' });
      return Au.signInWithPopup(F.auth, pr).catch(function (e) {
        var c = e.code || '';
        if (/popup-blocked|operation-not-supported|cancelled-popup/.test(c)) return Au.signInWithRedirect(F.auth, pr);
        if (c === 'auth/popup-closed-by-user') throw new Error('Cerraste la ventana de Google antes de terminar.');
        if (c === 'auth/unauthorized-domain') throw new Error('Este dominio no está autorizado en Firebase.');
        if (c === 'auth/network-request-failed') throw new Error('Sin conexión. Revisa tu internet.');
        throw new Error('No se pudo entrar (' + (c || e.message) + ').');
      });
    });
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
  root.ExorAuth = { init: init, isAdmin: isAdmin, db: function () { return F && F.db ? { D: F.D, db: F.db } : null; }, signIn: signIn, signOut: signOut, onChange: onChange, get user() { return user; }, get failed() { return failed; } };
})(window);
