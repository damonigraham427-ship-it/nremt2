// Private chapter documents. Public shell only: this file contains no
// document text. Content is read from the signed-in user's own Firestore
// subcollection users/{uid}/privateDocs/{doc} (owner-only rule); falls back to the old users-doc map until seeding finishes and is never cached in localStorage.
(function () {
'use strict';
var EXAMS = [5,6,7,8,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24];
var params = new URLSearchParams(location.search);
var ch = Math.min(41, Math.max(1, parseInt(params.get('ch') || '10', 10) || 10));
var tabs = [];
if (EXAMS.indexOf(ch) !== -1) tabs.push(['navigate-exam', ch === 24 ? 'Emergency Pharmacology Exam — Chapter 24 gate' : 'Navigate Exam']);
if (ch === 24) tabs.push(['navigate-quiz', 'Navigate Exam']);
tabs.push(['assessment-in-action', 'Assessment in Action — Verbatim']);
var SKILL_DRILLS = [2,8,10,14,16,17,21,23,26,27,28,29,32,33,34,35];
var SKILL_EVALUATIONS = [2,8,10,11,14,16,17,21,23,26,27,28,29,32,33,34,35];
if (SKILL_DRILLS.indexOf(ch) !== -1) tabs.push(['skill-drills', 'Skill Drills']);
if (SKILL_EVALUATIONS.indexOf(ch) !== -1) tabs.push(['skill-evaluations', 'Skill Evaluation Sheets']);
var active = params.get('doc') || tabs[0][0];
if (!tabs.some(function (t) { return t[0] === active; })) active = tabs[0][0];
document.title = 'Chapter ' + ch + ' — Private';
document.getElementById('pv-title').textContent = 'Chapter ' + ch + ' — Private';
document.getElementById('pv-back').href = 'ch-mainline.html?ch=' + ch;
var tabsEl = document.getElementById('pv-tabs'), body = document.getElementById('pv-body');
tabs.forEach(function (t) {
  var a = document.createElement('a'); a.className = 'ml-tab'; a.textContent = t[1];
  a.href = 'private.html?ch=' + ch + '&doc=' + t[0];
  a.setAttribute('aria-selected', t[0] === active ? 'true' : 'false'); tabsEl.appendChild(a);
});
function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
function inline(parent, text) {
  // **bold** and *italic* only; everything else is a text node (no HTML).
  var re = /(\*\*[^*]+\*\*|\*[^*]+\*)/g, last = 0, m;
  while ((m = re.exec(text))) {
    if (m.index > last) parent.appendChild(document.createTextNode(text.slice(last, m.index)));
    var s = m[0];
    parent.appendChild(el(s.indexOf('**') === 0 ? 'strong' : 'em', null, s.replace(/^\*\*?|\*\*?$/g, '')));
    last = m.index + s.length;
  }
  if (last < text.length) parent.appendChild(document.createTextNode(text.slice(last)));
}
function renderMarkdown(md) {
  var pane = el('div'); pane.setAttribute('data-private-pane', active); var list = null;
  md.split(/\r?\n/).forEach(function (line) {
    var h = line.match(/^(#{1,4})\s+(.*)$/), b = line.match(/^\s*[-*]\s+(.*)$/);
    if (b) { if (!list) { list = el('ul'); pane.appendChild(list); } var li = el('li'); inline(li, b[1]); list.appendChild(li); return; }
    list = null;
    if (!line.trim()) return;
    if (/^\s*(---+|\*\*\*+)\s*$/.test(line)) { pane.appendChild(el('hr')); return; }
    var node = h ? el('h' + Math.min(4, h[1].length + 1)) : el('p');
    inline(node, h ? h[2] : line); pane.appendChild(node);
  });
  return pane;
}
function renderDrills(D) {
  var pane = el('div'); pane.setAttribute('data-private-pane', active);
  pane.appendChild(el('p', 'sk-source', 'Source: ' + D.source));
  D.cover.forEach(function (x, i) { pane.appendChild(el(i ? 'p' : 'h2', null, x)); });
  D.skills.forEach(function (s) {
    var card = el('div', 'tp-sec'); card.setAttribute('data-skill', s.id);
    card.appendChild(el('h3', 'ml-stem', s.title));
    s.steps.forEach(function (st) {
      var p = el('p', 'sk-step'); p.appendChild(el('b', null, st.label + ' '));
      p.appendChild(document.createTextNode(st.text)); card.appendChild(p);
      if (st.credit) card.appendChild(el('p', 'sk-credit', st.credit));
    }); pane.appendChild(card);
  }); return pane;
}
function renderEval(p) {
  var E = p.data, pane = el('div'); pane.setAttribute('data-private-pane', active);
  pane.appendChild(el('p', 'sk-source', 'Source: ' + E.source));
  E.cover.forEach(function (x) { pane.appendChild(el(x === 'Skill Evaluation Sheets' ? 'h2' : 'p', null, x)); });
  E.sheets.forEach(function (s) {
    var card = el('div', 'tp-sec'); card.setAttribute('data-skill', s.id);
    s.pre.forEach(function (x) { card.appendChild(el('p', null, x)); });
    card.appendChild(el('h3', 'ml-stem', s.title));
    s.fields.forEach(function (x) { card.appendChild(el('p', null, x)); });
    var table = el('table', 'sk-table'), thead = el('thead'), r1 = el('tr');
    [['No.',1],['Task Steps',1],['First Test',2],['Retest',2]].forEach(function (h) {
      var th = el('th', h[1] > 1 ? 'sk-c' : null, h[0]); if (h[1] > 1) th.colSpan = 2; r1.appendChild(th); });
    var r2 = el('tr'); r2.appendChild(el('th')); r2.appendChild(el('th'));
    ['P','F','P','F'].forEach(function (x) { r2.appendChild(el('th', 'sk-c', x)); });
    thead.appendChild(r1); thead.appendChild(r2); table.appendChild(thead);
    var tbody = el('tbody');
    s.steps.forEach(function (st) {
      var tr = el('tr'); tr.appendChild(el('td', null, st.n + '.')); tr.appendChild(el('td', null, st.text));
      for (var i = 0; i < 4; i++) tr.appendChild(el('td', 'sk-c', ''));
      tbody.appendChild(tr);
    });
    table.appendChild(tbody); card.appendChild(table);
    s.footer.forEach(function (x) { card.appendChild(el('p', null, x)); });
    pane.appendChild(card);
  });
  if (p.rcSheets) {
    pane.appendChild(el('h2', null, p.rcHeading));
    pane.appendChild(el('p', 'sk-source', 'Source: ' + p.rcSource));
    p.rcSheets.forEach(function (sheet) {
      pane.appendChild(el('h2', null, sheet.title)); pane.appendChild(el('p', null, sheet.intro));
      sheet.sections.forEach(function (sec) {
        var card = el('div', 'tp-sec'); card.appendChild(el('h3', 'ml-stem', sec.name)); var ol = el('ol');
        sec.items.forEach(function (item) {
          var li = el('li', null, item.text + (item.pts ? ' — ' + item.pts : ''));
          if (item.subs && item.subs.length) { var ul = el('ul');
            item.subs.forEach(function (sub) { ul.appendChild(el('li', null, sub.text + (sub.pts ? ' — ' + sub.pts : ''))); });
            li.appendChild(ul); }
          ol.appendChild(li);
        }); card.appendChild(ol); pane.appendChild(card);
      });
      var tp = el('p'); tp.appendChild(el('b', null, 'TOTAL: ' + sheet.total)); pane.appendChild(tp);
      var crit = el('div', 'tp-sec'); crit.appendChild(el('h3', 'ml-stem', 'Critical Criteria')); var cul = el('ul');
      sheet.critical.forEach(function (c) { cul.appendChild(el('li', null, c)); }); crit.appendChild(cul);
      crit.appendChild(el('p', null, p.rcFooter.replace('{form}', sheet.form))); pane.appendChild(crit);
    });
  }
  return pane;
}
function show(text) { body.innerHTML = ''; body.appendChild(el('p', null, text)); }
show('Loading…');
var tries = 0;
(function wait() {
  if (!(window.firebase && firebase.apps && firebase.apps.length)) {
    if (tries++ < 120) return setTimeout(wait, 250);
    return show('Sign in unavailable (offline).');
  }
  firebase.auth().onAuthStateChanged(function (user) {
    if (!user) return show('Sign in above to see this chapter.');
    show('Loading…');
    var userRef = firebase.firestore().collection('users').doc(user.uid);
    var id = 'ch' + ch + '-' + active;
    function render(d) {
      if (!d) return show('Not imported yet.');
      var p = d.payload; body.innerHTML = '';
      body.appendChild(p.format === 'markdown' ? renderMarkdown(p.markdown)
        : p.format === 'skill-drills' ? renderDrills(p.data) : renderEval(p));
    }
    userRef.collection('privateDocs').doc(id).get().then(function (snap) {
        if (snap.exists) return render(snap.data());
        // Transition only: Chapter 10 may still be in the old map.
        return userRef.get().then(function (u) {
          render(u.exists ? (u.data().privateDocs || {})[id] : null);
        });
      }).catch(function (e) {
        show(e && e.code === 'permission-denied'
          ? 'Not allowed for this account.' : 'Could not load.');
      });
  });
})();
})();
