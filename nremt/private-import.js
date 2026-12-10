// One-time private import. Public shell only: the JSON is chosen from a
// local file in the browser and merge-written into the privateDocs map on the existing users/{uid} document (owner-only rule already covers it; sync fields untouched).
// Nothing is fetched from, or stored in, this repository.
(function () {
'use strict';
var fileEl = document.getElementById('pv-file'), btn = document.getElementById('pv-import'),
    status = document.getElementById('pv-status'), user = null;
function say(t) { status.textContent = t; }
var tries = 0;
(function wait() {
  if (!(window.firebase && firebase.apps && firebase.apps.length)) {
    if (tries++ < 120) return setTimeout(wait, 250);
    return say('Sign in unavailable (offline).');
  }
  firebase.auth().onAuthStateChanged(function (u) {
    user = u; fileEl.disabled = !u; btn.disabled = !u;
    say(u ? 'Signed in as ' + (u.email || 'your account') + '. Choose the import JSON.'
          : 'Sign in above first.');
  });
})();
btn.addEventListener('click', function () {
  if (!user || !fileEl.files || !fileEl.files[0]) return say('Choose the import JSON first.');
  btn.disabled = true; say('Reading file…');
  fileEl.files[0].text().then(function (text) {
    var data = JSON.parse(text);
    if (data.format !== 'nremt-private-v1' || !Array.isArray(data.docs) || !data.docs.length)
      throw new Error('Wrong file.');
    var ids = {};
    data.docs.forEach(function (d) {
      if (!/^ch\d+-[a-z-]+$/.test(d.id) || ids[d.id] || !d.payload || !d.sha256)
        throw new Error('Bad document: ' + d.id);
      ids[d.id] = 1;
    });
    var ref = firebase.firestore().collection('users').doc(user.uid);
    var map = {}; data.docs.forEach(function (d) { map[d.id] = d; });
    // Pre-check the 1 MiB document limit: existing doc minus the private
    // entries being replaced, plus this payload (JSON bytes, close enough).
    return ref.get().then(function (snap) {
      var cur = snap.exists ? snap.data() : {};
      var kept = JSON.parse(JSON.stringify(cur)); kept.privateDocs = kept.privateDocs || {};
      Object.keys(map).forEach(function (id) { delete kept.privateDocs[id]; });
      var est = JSON.stringify(kept).length + JSON.stringify(map).length;
      if (est > 950000) throw new Error('Document would be about ' + est + ' bytes, too close to the 1 MiB limit. Nothing written.');
      say('Writing ' + data.docs.length + ' documents (about ' + est + ' bytes total)…');
      // merge:true deep-merges maps: state/outbox/updatedAt and other
      // privateDocs entries are never touched by this write.
      return ref.set({ privateDocs: map }, { merge: true });
    }).then(function () { return ref.get(); }).then(function (snap) {
      var have = (snap.exists && snap.data().privateDocs) || {};
      var missing = data.docs.filter(function (d) {
        return !have[d.id] || have[d.id].sha256 !== d.sha256; });
      if (missing.length) throw new Error('Read-back mismatch: ' + missing.map(function (d) { return d.id; }).join(', '));
      var by = {};
      data.docs.forEach(function (d) { by[d.kind] = (by[d.kind] || 0) + 1; });
      say('Imported and verified: ' + data.docs.length + ' documents (' +
        Object.keys(by).sort().map(function (k) { return k + ' ' + by[k]; }).join(', ') + ').');
      btn.disabled = false;
    });
  }).catch(function (e) {
    btn.disabled = false;
    say(e && e.code === 'permission-denied'
      ? 'Blocked: not allowed for this account. Nothing was written.'
      : 'Failed: ' + (e && e.message || e));
  });
});
})();
