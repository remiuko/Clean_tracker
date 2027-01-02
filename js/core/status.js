/* Messages about saving, and the state of the sync button. */
/* p = saving, pe = a save or load failed, al = checking AniList, ae = AniList failed,
   loaded = the library is ready, stored = it is in the browser's database,
   devices = sync with other devices: 'waiting' (changes not sent yet), 'ask' (the person has to choose) or ''.
   Change these with syncState(). */
const SYNC={ p: 0,pe: false,al: 0,ae: false,loaded: false,stored: false,devices: '' };
function syncUI() {
  const b=document.getElementById('sync_b');
  if(!b) return;
  const on=navigator.onLine!==false,st=(SYNC.pe||SYNC.ae||SYNC.devices==='ask')? 'error':(SYNC.p||SYNC.al||!SYNC.loaded)? 'syncing':(!on||!SYNC.stored||SYNC.devices==='waiting')? 'offline':'synced',
    msg={ synced: 'Synced. Tap to check AniList for new chapters',syncing: 'Syncing…',offline: SYNC.devices==='waiting'? 'Changes are waiting to reach your other device':on? 'Saved on this device only. Tap to check AniList':'Offline. Changes are saved on this device',error: SYNC.pe? 'Couldn’t save. Tap to check again':SYNC.devices==='ask'? 'Sync needs you. Tap to open it':'Couldn’t reach AniList. Tap to retry' }[st],
    was=b.dataset.state;
  b.title=msg;
  b.setAttribute('aria-label',msg);
  b.dataset.state=st;
  if(was==='syncing'&&st!=='syncing'&&st!=='error') {
    b.classList.add('is-done');
    clearTimeout(b._dt);
    b._dt=setTimeout(() => b.classList.remove('is-done'),1800)
  } else if(st==='syncing'||st==='error') { clearTimeout(b._dt); b.classList.remove('is-done') }
  dispatchEvent(new Event('shelf-sync'))
}
function syncState(change) { Object.assign(SYNC,change); syncUI() }
addEventListener('online',() => { SYNC.ae=false; syncUI() });
addEventListener('offline',syncUI);

const warn=t => $('#warn').textContent=t;
/* A failed write must never pass silently: what is on screen would vanish on reload. */
const saveFailed=(what,e) => { console.warn('Save failed: '+what,e); warn('Couldn’t save '+what+' on this device. Export a backup now.') };

['#warn','#note'].forEach(s => {
  const el=$(s);
  let a,b;
  new MutationObserver(() => {
    clearTimeout(a);
    clearTimeout(b);
    el.style.opacity='';
    const t=el.textContent;
    if(!t||/…$/.test(t)) return;
    a=setTimeout(() => {
      el.style.transition='opacity .4s';
      el.style.opacity=0;
      b=setTimeout(() => {
        el.textContent='';
        el.style.opacity=''
      },400)
    },Math.min(8000,Math.max(5000,3000+t.length*45)))
  }).observe(el,{ childList: true,characterData: true,subtree: true })
});
