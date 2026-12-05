// NREMT #2 hub - per-subject cloud sync for all nine subjects.
// Mirrors nremt2-scene-size-up/sync.js (same Firebase project and sign-in,
// same merge rule, same debounced push), generalized to the nine
// per-subject keys. Differences from the single-subject reference:
// - the push only writes subjects whose local state changed in this load
//   (a push of all nine could overwrite another subject's cloud copy
//   with an empty local state before its pull has merged);
// - a cloud pull never reloads the page: the merged states are handed to
//   the hub renderer through window.__hubMissedOnSync (or queued in
//   window.__hubSyncPending) so the missed sections re-render in place.
(function(){
'use strict';
var SUBJECTS=[
 {localKey:'nremt2-state-v2-scene-size-up',cloudKey:'nremt2:scene-size-up'},
 {localKey:'nremt2-state-v2-primary-assessment',cloudKey:'nremt2:primary-assessment'},
 {localKey:'nremt2-state-v2-secondary-assessment',cloudKey:'nremt2:secondary-assessment'},
 {localKey:'nremt2-state-v2-airway',cloudKey:'nremt2:airway'},
 {localKey:'nremt2-state-v2-cardiology',cloudKey:'nremt2:cardiology'},
 {localKey:'nremt2-state-v2-medical-emergencies',cloudKey:'nremt2:medical-emergencies'},
 {localKey:'nremt2-state-v2-trauma',cloudKey:'nremt2:trauma'},
 {localKey:'nremt2-state-v2-obgyn-peds',cloudKey:'nremt2:obgyn-peds'},
 {localKey:'nremt2-state-v2-operations',cloudKey:'nremt2:operations'}
];
var LOCAL_KEY_TO_CLOUD={};
SUBJECTS.forEach(function(s){ LOCAL_KEY_TO_CLOUD[s.localKey]=s.cloudKey; });
var FIREBASE_CONFIG={apiKey:'AIzaSyCy6K3QpIwZ7rHc1Z1QwX1uP3oWm0Vjv0',authDomain:'exams-sync.firebaseapp.com',projectId:'exams-sync',storageBucket:'exams-sync.firebasestorage.app',messagingSenderId:'1087677998733',appId:'1:1087677998733:web:3c7bdad2f6cb5e33f31f9ba8a2c04dfb'};
var SDK_VERSION='10.12.2';
var PUSH_DELAY_MS=1200;
var db=null,auth=null,user=null,firebaseReady=false,pushTimer=null,pushPending=false;
var dirty={}; // cloud keys whose local state changed in this load
var nativeSetItem=Storage.prototype.setItem.bind(localStorage);
var syncStatus=document.createElement('span');
syncStatus.id='sync-status';
syncStatus.textContent='Cloud sync: loading\u2026';
var syncBtn=document.createElement('button');
syncBtn.id='sync-btn';
syncBtn.type='button';
syncBtn.textContent='Sign in';
var syncBar=document.createElement('div');
syncBar.className='sync-bar';
syncBar.appendChild(syncStatus);
syncBar.appendChild(syncBtn);
document.body.insertBefore(syncBar,document.body.firstChild);
function setStatus(t){ syncStatus.textContent=t; }
function readLocal(localKey){
 try{var v=JSON.parse(localStorage.getItem(localKey)||'null'); return v&&typeof v==='object'?v:{questions:{}};}catch(e){return {questions:{}};}
}
function betterQuestion(mine,theirs){
 if(!theirs){return mine;}
 if(!mine){return theirs;}
 if(theirs.judged&&!mine.judged){return theirs;}
 return mine;
}
function mergeStates(local,remote){
 var merged={questions:{}};
 var keys={};
 Object.keys(local.questions||{}).forEach(function(k){keys[k]=true;});
 Object.keys(remote.questions||{}).forEach(function(k){keys[k]=true;});
 Object.keys(keys).forEach(function(k){ merged.questions[k]=betterQuestion(local.questions[k],remote.questions[k]); });
 merged.scrollY=(typeof local.scrollY==='number'&&local.scrollY>0)?local.scrollY:remote.scrollY;
 return merged;
}
function sameState(a,b){ return JSON.stringify(a)===JSON.stringify(b); }
function schedulePush(){
 if(!user||!db){ pushPending=true; return; }
 if(pushTimer){ clearTimeout(pushTimer); }
 pushTimer=setTimeout(pushCloud,PUSH_DELAY_MS);
}
function pushCloud(){
 if(!user||!db){ return; }
 var keys=Object.keys(dirty);
 if(!keys.length){ return; }
 var data={updatedAt:Date.now(),state:{}};
 keys.forEach(function(cloudKey){
  var subj=null;
  SUBJECTS.forEach(function(s){ if(s.cloudKey===cloudKey){ subj=s; } });
  if(subj){ data.state[cloudKey]=readLocal(subj.localKey); }
 });
 setStatus('Cloud sync: syncing\u2026');
 db.collection('users').doc(user.uid).set(data,{merge:true}).then(function(){
  keys.forEach(function(k){ delete dirty[k]; });
  setStatus('Cloud sync: synced');
 }).catch(function(){ setStatus('Cloud sync: could not save'); });
}
function pushMerged(mergedByCloudKey){
 if(!user||!db){ return; }
 var data={updatedAt:Date.now(),state:mergedByCloudKey};
 setStatus('Cloud sync: syncing\u2026');
 db.collection('users').doc(user.uid).set(data,{merge:true}).then(function(){ setStatus('Cloud sync: synced'); }).catch(function(){ setStatus('Cloud sync: could not save'); });
}
Storage.prototype.setItem=function(key,value){
 nativeSetItem(key,value);
 var cloudKey=LOCAL_KEY_TO_CLOUD[key];
 if(cloudKey){ dirty[cloudKey]=true; schedulePush(); }
};
function pullCloud(){
 if(!user||!db){ return; }
 db.collection('users').doc(user.uid).get().then(function(snap){
  if(!snap.exists){
   setStatus('Cloud sync: synced');
   if(Object.keys(dirty).length){ schedulePush(); }
   return;
  }
  var remoteAll=(snap.data()&&snap.data().state)||{};
  var notified={};
  var toPush={};
  var changedRemote=false;
  SUBJECTS.forEach(function(subj){
   var remote=remoteAll[subj.cloudKey];
   if(!remote||typeof remote!=='object'){ return; }
   var local=readLocal(subj.localKey);
   var merged=mergeStates(local,remote);
   if(!sameState(merged,local)){ nativeSetItem(subj.localKey,JSON.stringify(merged)); }
   notified[subj.cloudKey]=merged;
   if(!sameState(merged,remote)){ toPush[subj.cloudKey]=merged; changedRemote=true; }
  });
  window.__hubSyncPending=notified;
  if(typeof window.__hubMissedOnSync==='function'){ window.__hubMissedOnSync(notified); window.__hubSyncPending=null; }
  if(changedRemote){ pushMerged(toPush); } else { setStatus('Cloud sync: synced'); }
 }).catch(function(){ setStatus('Cloud sync: could not load'); });
}
function loadScript(src){
 return new Promise(function(resolve,reject){var s=document.createElement('script');s.src=src;s.onload=resolve;s.onerror=reject;document.head.appendChild(s);});
}
function initFirebase(){
 if(firebaseReady){return;}
 firebaseReady=true;
 firebase.initializeApp(FIREBASE_CONFIG);
 auth=firebase.auth();
 db=firebase.firestore();
 syncBtn.addEventListener('click',function(){
  if(user){ auth.signOut(); }
  else {
   var provider=new firebase.auth.GoogleAuthProvider();
   auth.signInWithPopup(provider).catch(function(){ return auth.signInWithRedirect(provider); });
  }
 });
 auth.onAuthStateChanged(function(u){
  user=u;
  if(user){
   syncBtn.textContent='Sign out';
   setStatus('Cloud sync: loading\u2026');
   pullCloud();
   if(pushPending){ pushPending=false; schedulePush(); }
  } else {
   syncBtn.textContent='Sign in';
   setStatus('Cloud sync: not signed in');
  }
 });
}
window.addEventListener('pagehide',function(){
 if(user&&db&&Object.keys(dirty).length){ pushCloud(); }
});
loadScript('https://www.gstatic.com/firebasejs/'+SDK_VERSION+'/firebase-app-compat.js')
 .then(function(){return loadScript('https://www.gstatic.com/firebasejs/'+SDK_VERSION+'/firebase-auth-compat.js');})
 .then(function(){return loadScript('https://www.gstatic.com/firebasejs/'+SDK_VERSION+'/firebase-firestore-compat.js');})
 .then(initFirebase)
 .catch(function(){ setStatus('Cloud sync: could not load'); });
})();
