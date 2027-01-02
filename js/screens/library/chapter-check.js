/* New-chapter check: runs the AniList refresh on open, at most every 12 hours. */
(() => {
const key='shelf.bk.chk',last=() => { try { return +localStorage.getItem(key)||0 } catch(_) { return 0 } };
setTimeout(async () => {
  if(!ready||!list.some(m => m.al)||navigator.onLine===false||Date.now()-last()<432e5) return;
  $('#sync_b').click();
  const t0=Date.now();
  while(SYNC.al&&Date.now()-t0<12e4) await new Promise(r => setTimeout(r,500));
  if(!SYNC.ae) { try { localStorage.setItem(key,Date.now()) } catch(_) { } }
},3000)
})();
