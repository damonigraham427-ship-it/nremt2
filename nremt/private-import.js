// One-time private import. Public shell only: the JSON is chosen from a
// local file and written to users/{uid}/privateDocs/{doc}, the signed-in
// user's own owner-only subcollection. Nothing is in this repository.
// After a full 62-document import is read back and checksum-verified, and
// every entry in the old users-doc privateDocs map is confirmed present in
// the subcollection, the old map field alone is deleted. Sync fields are
// never touched. A partial import never cleans up.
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
  btn.disabled = true; say('Reading file\u2026');
  fileEl.files[0].text().then(function (text) {
    var data = JSON.parse(text);
    if (data.format !== 'nremt-private-v1' || !Array.isArray(data.docs) || !data.docs.length)
      throw new Error('Wrong file.');
    var ids = {};
    data.docs.forEach(function (d) {
      if (!/^ch\d+-[a-z-]+$/.test(d.id) || ids[d.id] || !d.payload || !d.sha256)
        throw new Error('Bad document: ' + d.id);
      ids[d.id] = d;
    });
    var db = firebase.firestore();
    var userRef = db.collection('users').doc(user.uid);
    var col = userRef.collection('privateDocs');
    say('Writing ' + data.docs.length + ' documents\u2026');
    var batch = db.batch();
    data.docs.forEach(function (d) { batch.set(col.doc(d.id), d); });
    return batch.commit().then(function () {
      return Promise.all(data.docs.map(function (d) { return col.doc(d.id).get(); }));
    }).then(function (snaps) {
      var missing = data.docs.filter(function (d, i) {
        return !snaps[i].exists || snaps[i].data().sha256 !== d.sha256; });
      if (missing.length) throw new Error('Read-back mismatch: ' +
        missing.map(function (d) { return d.id; }).join(', ') + '. Old map kept.');
      if (data.docs.length !== 62) return 'partial';
      return userRef.get().then(function (snap) {
        var oldMap = (snap.exists && snap.data().privateDocs) || {};
        var unsafe = Object.keys(oldMap).filter(function (id) {
          return !ids[id] || ids[id].sha256 !== oldMap[id].sha256; });
        if (unsafe.length) return 'kept:' + unsafe.join(', ');
        if (!Object.keys(oldMap).length) return 'none';
        return userRef.update({ privateDocs: firebase.firestore.FieldValue.delete() })
          .then(function () { return 'removed'; });
      });
    }).then(function (cleanup) {
      var by = {};
      data.docs.forEach(function (d) { by[d.kind] = (by[d.kind] || 0) + 1; });
      say('Imported and verified: ' + data.docs.length + ' documents (' +
        Object.keys(by).sort().map(function (k) { return k + ' ' + by[k]; }).join(', ') + '). ' +
        (cleanup === 'removed' ? 'Old map removed from sync record.' :
         cleanup === 'none' ? 'No old map present.' :
         cleanup === 'partial' ? 'Partial import; old map kept.' :
         'Old map kept, not fully verified: ' + cleanup.slice(5)));
      btn.disabled = false;
    });
  }).catch(function (e) {
    btn.disabled = false;
    say(e && e.code === 'permission-denied'
      ? 'Blocked: Firestore rules do not cover users/{uid}/privateDocs yet. Nothing was written.'
      : 'Failed: ' + (e && e.message || e));
  });
});
})();
