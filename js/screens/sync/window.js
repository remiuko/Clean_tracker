/* The Sync devices window: turning sync on, its questions, copying a look, and putting things back. */
(() => {
if(!window.SHELFSYNC) return;
const dialog=document.createElement('dialog');
dialog.id='sync_dlg';
dialog.dataset.quiet='';   // sync may redraw the library behind this window
dialog.setAttribute('aria-labelledby','sync_title');
document.body.append(dialog);

const DETAILS={ status: 'Status',read: 'Chapters read',latest: 'Latest chapter',total: 'Total chapters',desc: 'Description',genre: 'Genres',rel: 'Release status',mediaType: 'Type',kind: 'Tracker',
  reviewDraft: 'Unfinished review',title: 'Name',bm: 'Followed',goalChapter: 'Goal chapter',goalDate: 'Goal date',startedOn: 'Started',finishedOn: 'Finished',link: 'Reading link',links: 'More reading links',pos: 'Cover position',fit: 'Cover fit',zoom: 'Cover zoom',coverShape: 'Cover shape' };
const KINDS={ title: 'Deleted title',trackers: 'Deleted tracker',collections: 'Deleted collection',views: 'Deleted view',showcase: 'Showcase image',saves: 'Deleted rating save' };
const many=(n,word) => `${n} ${word}${n===1? '':'s'}`;
let preview=null,entries=[],others=[],busy=false,message='';

const button=(act,text,main) => `<button type="button"${main? ' class="main"':''} data-sync-do="${act}"${busy? ' disabled':''}>${text}</button>`;
function setup() {
  if(!DROPBOX.connected()) return `<p>Use one library on your iPad and computer. It is kept in your own Dropbox, so connect Dropbox on each device first.</p><div class="sync-row">${button('dropbox','Connect Dropbox',true)}</div>`;
  if(!preview) return `<p>Use one library on your iPad and computer. Each device keeps its own copy and works offline. Edits are combined, and each device keeps its own look.</p><p>A full copy of this device is saved first. Nothing is deleted when you start.</p><div class="sync-row">${button('prepare','Turn on sync',true)}</div>`;
  const { same,differ,mine,theirs,twins }=preview;
  return `<h4>What will be combined</h4><ul><li>${many(same,'title')} match on both</li><li>${many(mine,'title')} only on this device</li><li>${many(theirs,'title')} only in the shared library</li><li>${many(differ,'title')} differ</li></ul>
${twins? `<p>${many(twins,'title')} with the same name ${twins===1? 'was':'were'} added separately, so you’ll see both. “Find duplicates” in Settings can merge them afterwards.</p>`:''}
${differ? `<p>Which device is right where titles differ? The other values can be put back for 30 days.</p><div class="sync-row">${button('mine','This device',true)}${button('theirs','The shared library')}${button('cancel','Cancel')}</div>`:
`<div class="sync-row">${button('theirs','Combine',true)}${button('cancel','Cancel')}</div>`}`
}
function question() {
  const ask=SHELFSYNC.ask();
  if(ask?.kind==='deletions') return `<div class="sync-ask"><p>${many(ask.count,'title')} ${ask.count===1? 'was':'were'} deleted on this device. Delete ${ask.count===1? 'it':'them'} on your other device too?</p><div class="sync-row">${button('undo','Bring them back',true)}${button('send','Delete on both')}</div></div>`;
  if(ask?.kind==='restored') return `<div class="sync-ask"><p>You restored a backup here. What should your other device get?</p><div class="sync-row">${button('combine','Combine it with the shared library',true)}${button('replace','Use this backup on both')}</div><p><small>“Use this backup on both” removes titles that aren’t in the backup. You can put those back for 30 days.</small></p></div>`;
  return ''
}
const shown=v => typeof v==='object'? v?.text||'':String(v);
function entry(e,i) {
  const what=e.kind==='field'? `${DETAILS[e.field]||e.field}: ${shown(e.value).slice(0,80)}`:KINDS[e.kind]||e.kind;
  return `<div class="sync-entry"><span><b>${esc(e.name||'')}</b><small>${esc(what)} · ${esc(new Date(e.t).toLocaleDateString())}</small></span><button type="button" data-put-back="${i}">Put back</button></div>`
}
function draw() {
  if(!dialog.open) return;
  const on=SHELFSYNC.on(),last=SHELFSYNC.last(),y=dialog.querySelector('.sync-body')?.scrollTop||0;
  dialog.innerHTML=`<header><h3 id="sync_title">Sync devices</h3><button type="button" data-sync-do="close" aria-label="Close">${iconSvg('<path d="M6 6l12 12M18 6L6 18"/>')}</button></header><div class="sync-body">
${on? question()+`<p>Sync runs when you open the tracker, after you change something and when you come back to it.</p><p>${last? 'Last synced '+esc(new Date(last).toLocaleString())+'.':'Not synced yet.'}</p>
<div class="sync-row">${button('now','Sync now',!SHELFSYNC.ask())}${button('stop','Turn off')}</div>`:setup()}
<p role="status">${esc(message||SHELFSYNC.status())}</p>
${on? `<h4>Look</h4><p>Themes, backgrounds and layout stay separate on each device.</p><div class="sync-row">${others.map((o,i) => `<button type="button" data-look="${i}">Copy look from your ${esc(o.name)}</button>`).join('')||'<span>Your other device’s look appears here after it syncs.</span>'}${dialog.dataset.undo? button('unlook','Undo copied look'):''}</div>
<h4>Replaced or deleted in the last 30 days</h4><div class="sync-entries">${entries.map(entry).join('')||'<p>Nothing.</p>'}</div>`:''}</div>`;
  dialog.querySelector('.sync-body').scrollTop=y
}
async function load() {
  if(!SHELFSYNC.on()) return;
  [entries,dialog.dataset.undo]=[await SHELFSYNC.recoverable(),await SHELFSYNC.oldLook()? '1':''];
  draw();
  try { others=await SHELFSYNC.looks() } catch(_) { others=[] }
  draw()
}
function open() {
  preview=null;
  message='';
  if(!dialog.open) dialog.showModal();
  draw();
  load()
}
const act={
  close: () => dialog.close(),
  dropbox() { dialog.close(); DROPBOX.open() },
  async prepare() { preview=await SHELFSYNC.prepare(); if(!preview) await SHELFSYNC.begin('mine') },
  mine: () => SHELFSYNC.begin('mine'),
  theirs: () => SHELFSYNC.begin('theirs'),
  cancel() { preview=null },
  now: () => SHELFSYNC.sync(),
  async stop() { if(confirm('Turn off sync on this device? Your library stays here and in Dropbox.')) { preview=null; await SHELFSYNC.stop() } },
  send: () => SHELFSYNC.sync({ deletions: 'send' }),
  undo: () => SHELFSYNC.sync({ deletions: 'undo' }),
  combine: () => SHELFSYNC.sync({ side: 'theirs' }),
  replace: () => SHELFSYNC.sync({ replace: true }),
  unlook: () => SHELFSYNC.undoLook()
};
dialog.onclick=async e => {
  if(e.target===dialog) return dialog.close();
  const b=e.target.closest('button');
  if(!b||b.disabled) return;
  const { syncDo,putBack,look }=b.dataset;
  if(syncDo==='close'||syncDo==='dropbox') return act[syncDo]();
  busy=true;
  message='';
  draw();
  try {
    if(syncDo) await act[syncDo]();
    if(putBack) { await SHELFSYNC.putBack(entries[putBack]); message='Put back.' }
    if(look&&confirm(`Use the look from your ${others[look].name} here? You can undo it afterwards.`)) await SHELFSYNC.copyLook(others[look].look)
  } catch(error) {
    console.warn(error);
    message=error instanceof TypeError? 'Couldn’t reach Dropbox. Try again in a moment.':error.message
  }
  busy=false;
  draw();
  load()
};
addEventListener('shelf-sync-status',() => {
  const line=dialog.querySelector('[role=status]');
  message='';
  if(line) line.textContent=SHELFSYNC.status();
  if(!busy&&/^Up to date|Choose|paused/.test(SHELFSYNC.status())) load()
});
document.addEventListener('click',e => {
  const row=e.target.closest('[data-sync]');
  if(row) { row.closest('dialog')?.close(); open() }
  if(e.target.closest('#sync_b')&&SHELFSYNC.on()) SYNC.devices==='ask'? open():SHELFSYNC.sync()
});
})();
