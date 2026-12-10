// Private tab links on chapter pages. Labels and chapter numbers only;
// no document text, counts, state, or sync keys are touched. A distinct
// class keeps the question/skill tab machinery from binding these links.
(function () {
'use strict';
if (/ch-(missed|correct)/.test(location.pathname)) return;
var ch = parseInt(new URLSearchParams(location.search).get('ch') || '1', 10);
var tabsEl = document.getElementById('ml-tabs'); if (!tabsEl || !(ch >= 1 && ch <= 41)) return;
var EXAMS = [5,6,7,8,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24];
var tabs = [];
if (EXAMS.indexOf(ch) !== -1) tabs.push(['navigate-exam', (ch === 24 ? 'Emergency Pharmacology Exam — Chapter 24 gate' : 'Navigate Exam') + ' (private)']);
if (ch === 24) tabs.push(['navigate-quiz', 'Navigate Exam (private)']);
tabs.push(['assessment-in-action', 'Assessment in Action — Verbatim (private)']);
if (ch === 10) { tabs.push(['skill-drills', 'Skill Drills (private)']); tabs.push(['skill-evaluations', 'Skill Evaluation Sheets (private)']); }
var style = document.createElement('style');
style.textContent = '.pv-tab{padding:.55rem 1rem;border-radius:999px;border:2px dashed #64748b;background:#fff;color:#0f172a;font-weight:600;text-decoration:none}';
document.head.appendChild(style);
function ensure() {
  tabs.forEach(function (t) {
    if (tabsEl.querySelector('[data-private-tab="' + t[0] + '"]')) return;
    var a = document.createElement('a'); a.className = 'pv-tab'; a.textContent = t[1];
    a.setAttribute('data-private-tab', t[0]);
    a.href = 'private.html?ch=' + ch + '&doc=' + t[0]; tabsEl.appendChild(a);
  });
  if (tabsEl.hidden) tabsEl.hidden = false;
}
new MutationObserver(ensure).observe(tabsEl, { childList: true });
ensure();
})();
