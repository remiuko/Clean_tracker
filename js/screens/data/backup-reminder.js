/* Backup reminder: after 7 days or 25 changes since the last full backup. */
(() => {
const K='shelf.bk.',g=(k,d) => { try { return localStorage.getItem(K+k)??d } catch(_) { return d } },p=(k,v) => { try { localStorage.setItem(K+k,v) } catch(_) { } };
if(!g('last','')) p('last',Date.now());
const bk=$('#bk');
const show=() => {
  const days=(Date.now()-(+g('last',Date.now())))/864e5,ch=+g('chg',0),snooze=+g('snz',0);
  bk.hidden=!(list.length&&Date.now()>snooze&&(days>=7||ch>=25));
  if(bk.hidden) return;
  bk.innerHTML=`<span>${days>=7? 'Your last full backup was '+Math.floor(days)+' days ago.':ch+' changes since your last full backup.'} Your library lives only on this device.</span><button class="main" data-bk="now">Back up now</button><button data-bk="later">Later</button>`;
};
addEventListener('shelf-change',() => { p('chg',+g('chg',0)+1); show() });
bk.onclick=e => {
  const a=e.target.closest('[data-bk]')?.dataset.bk;
  if(a==='now') $('#fbx').click();
  if(a==='later') { p('snz',Date.now()+864e5); bk.hidden=true }
};
addEventListener('shelf-full-backup',() => { p('last',Date.now()); p('chg',0); p('snz',0); bk.hidden=true });
setTimeout(show,1500);
})();
