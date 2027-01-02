/* Dropbox backup: dated copies of the library, and each picture once, in this app's own Dropbox folder.
   Only runs while the tracker is open. dropbox.js holds the connection. */
(() => {
if(!window.DROPBOX) return;
const { connected,read,write,problem,call,files,fingerprint }=DROPBOX,COPIES=30,DAY=864e5;

/* ---- Copies. A name holds its time and number of titles: 2027-01-02t09-30-00-000z_120.json ---- */
const titlesIn=name => +(/_(\d+)\.json$/.exec(name)||[])[1]||0;
const madeAt=name => new Date(name.replace(/^(\d{4}-\d\d-\d\d)t(\d\d)-(\d\d)-(\d\d).*$/,'$1T$2:$3:$4Z'));
const copies=async () => (await files('/backups')).map(f => f.name).sort().reverse();

let working=false;
/**
 * Saves a copy. By itself it skips an unchanged library, and never sends an empty or much smaller one.
 *
 * Args:
 *   options.manual (boolean): The person asked for it, so they can agree to a smaller copy.
 *   options.any (boolean): Copy this library whatever its size, such as before sync first changes it.
 *
 * Returns:
 *   Promise<boolean>: True if this library is in Dropbox now.
 */
function backup({ manual=false,any=false }={}) {
  if(!connected()||!ready||working) return Promise.resolve(false);
  const only=run => navigator.locks? navigator.locks.request('shelf-dropbox',{ ifAvailable: true },lock => lock? run():false):run();
  working=true;
  return only(() => send(manual,any)).catch(e => { console.warn(e); say(e instanceof TypeError? 'Couldn’t reach Dropbox. It will try again later.':e.message); return false })
    .finally(() => { working=false; draw() })
}
async function send(manual,any) {
  const stop=text => { say(text); return false };
  if(!list.length) return stop('Your library is empty, so nothing was sent.');
  say('Checking for changes…');
  const { covers: art,...copy }=await FULLBACKUP.build();
  const pictures={},contents=new Map();
  for(const [k,d] of Object.entries(art)) if(typeof d==='string') contents.set(pictures[k]=await fingerprint(d),d);
  const settings=Object.entries(copy.local).filter(([k]) => !k.startsWith('shelf.bk.')).sort();
  const state=await fingerprint(JSON.stringify([copy.library,pictures,settings]));
  if((any||!manual)&&state===read().sent) { write({ last: Date.now() }); say('Already backed up.'); return true }

  const older=await copies(),before=titlesIn(older[0]||''),now=copy.library.length;
  if(now*2<before&&!any) {
    const gap=`This device has ${now} ${now===1? 'title':'titles'}, and your latest copy has ${before}.`;
    if(!manual) return stop(gap+' Nothing was sent. Restore that copy, or choose Back up now to keep this smaller library.');
    if(!confirm(gap+' Back up this smaller library anyway?')) return stop('Nothing was sent.')
  }
  const there=new Set((await files('/pictures')).map(f => f.name)),missing=[...contents].filter(([name]) => !there.has(name+'.txt'));
  // One at a time: Dropbox refuses uploads that arrive together in one folder.
  for(const [i,[name,d]] of missing.entries()) {
    say(`Sending picture ${i+1} of ${missing.length}…`);
    await call('upload',{ path: '/pictures/'+name+'.txt',mode: 'overwrite',mute: true },d)
  }
  // The library goes last, so a copy never points at a picture that wasn't sent.
  const name=`${new Date().toISOString().replace(/[:.]/g,'-').toLowerCase()}_${now}.json`;
  await call('upload',{ path: '/backups/'+name,mode: 'add',mute: true },JSON.stringify({ ...copy,covers: {},pictures }));
  write({ last: Date.now(),sent: state });
  dispatchEvent(new Event('shelf-full-backup'));
  for(const old of older.slice(COPIES-1)) await call('delete_v2',{ path: '/backups/'+old });
  say('Backed up just now.');
  return true
}

async function restore(name) {
  if(working) return;
  working=true;
  try {
    say('Reading that copy…');
    const copy=JSON.parse(await call('download',{ path: '/backups/'+name }));
    if(copy?.type!=='full-backup'||!Array.isArray(copy.library)||!copy.pictures) throw problem('That copy couldn’t be read, so nothing was changed.');
    const wanted=[...new Set(Object.values(copy.pictures))],got=new Map();
    let done=0;
    const next=async () => {
      for(let id;(id=wanted.pop());) {
        try {
          const d=await call('download',{ path: '/pictures/'+id+'.txt' });
          if(await fingerprint(d)===id) got.set(id,d)
        } catch(e) { if(e.code!=='missing') throw e }
        say(`Reading picture ${++done}…`)
      }
    };
    await Promise.all([next(),next(),next(),next()]);
    const { pictures,...data }=copy;
    data.covers=Object.fromEntries(Object.entries(pictures).filter(([,id]) => got.has(id)).map(([k,id]) => [k,got.get(id)]));
    const lost=Object.keys(pictures).length-Object.keys(data.covers).length;
    if(!confirm(`Restore ${copy.library.length} titles from ${madeAt(name).toLocaleString()}? Your current titles and settings will be replaced.${lost? ` Pictures missing from Dropbox: ${lost}.`:''}`)) return say('Nothing was changed.');
    await FULLBACKUP.restore(data);
    location.reload()
  } catch(e) {
    console.warn(e);
    say(e instanceof TypeError? 'Couldn’t reach Dropbox, so nothing was changed.':e.message)
  } finally { working=false }
}

/* ---- The window ---- */
const dialog=document.createElement('dialog');
dialog.id='dbx_dlg';
dialog.setAttribute('aria-labelledby','dbx_title');
document.body.append(dialog);
let status='',link='';
function say(text) {
  status=text;
  const line=dialog.querySelector('[role=status]');
  if(line) line.textContent=text
}
function draw() {
  if(!dialog.open) return;
  const last=read().last;
  dialog.innerHTML=`<header><h3 id="dbx_title">Dropbox backup</h3><button type="button" data-dbx="close" aria-label="Close">${iconSvg('<path d="M6 6l12 12M18 6L6 18"/>')}</button></header>
<div class="dbx">${connected()?
  `<p>A copy is made once a day while the tracker is open. The newest ${COPIES} are kept.</p>
  <p>${last? 'Last checked '+new Date(last).toLocaleString()+'.':'No copy yet.'}</p>
  <div class="dbx-row"><button type="button" class="main" data-dbx="now">Back up now</button><button type="button" data-dbx="out">Disconnect</button></div>
  <h4>Copies in Dropbox</h4><div id="dbx_copies"><p>Loading…</p></div>`:
  link? `<p>1. <a href="${esc(link)}" target="_blank" rel="noopener noreferrer">Open Dropbox</a> and allow access. This only reaches the tracker’s own folder.</p>
  <label for="dbx_code">2. Paste the code it shows you</label>
  <div class="dbx-row"><input id="dbx_code" autocomplete="off" autocapitalize="off" spellcheck="false"><button type="button" class="main" data-dbx="finish">Connect</button></div>`:
  '<p>Keep dated copies of your library, covers, reviews and settings in your own Dropbox, so they survive a lost or cleared device.</p><div class="dbx-row"><button type="button" class="main" data-dbx="start">Connect Dropbox</button></div>'}
<p role="status">${esc(status)}</p></div>`;
  if(connected()) showCopies()
}
async function showCopies() {
  let html;
  try {
    const names=await copies();
    html=names.map(n => `<button type="button" data-restore="${esc(n)}"><b>${esc(madeAt(n).toLocaleString())}</b><small>${titlesIn(n)||'?'} ${titlesIn(n)===1? 'title':'titles'}</small></button>`).join('')||'<p>None yet.</p>'
  } catch(e) { html=`<p>${e instanceof TypeError? 'Couldn’t reach Dropbox.':esc(e.message)}</p>` }
  const box=dialog.querySelector('#dbx_copies');
  if(box) box.innerHTML=html
}
function open() {
  if(!dialog.open) dialog.showModal();
  draw()
}
async function start() {
  link=await DROPBOX.begin();
  status='';
  draw()
}
async function finish() {
  const code=dialog.querySelector('#dbx_code').value.trim();
  if(!code) return say('Paste the code from Dropbox first.');
  say('Connecting…');
  try {
    await DROPBOX.finish(code);
    link='';
    draw();
    await backup()
  } catch(e) { say(e.code==='signin'? 'Dropbox didn’t accept that code. Open Dropbox again for a new one.':'Couldn’t reach Dropbox. Try again in a moment.') }
}
dialog.onclick=e => {
  if(e.target===dialog) return dialog.close();
  const button=e.target.closest('button'),act=button?.dataset.dbx;
  if(button?.dataset.restore) restore(button.dataset.restore);
  if(act==='close') dialog.close();
  if(act==='start') start();
  if(act==='finish') finish();
  if(act==='now') backup({ manual: true });
  if(act==='out') { DROPBOX.disconnect(); status='Disconnected. Your copies are still in Dropbox.'; draw() }
};
document.addEventListener('click',e => { if(e.target.closest('[data-dropbox]')) open() });

/* ---- Once a day ---- */
let timer;
const due=() => { if(connected()&&Date.now()-(read().last||0)>DAY) backup() };
const soon=ms => { clearTimeout(timer); timer=setTimeout(due,ms) };
addEventListener('shelf-change',() => soon(60000));
document.addEventListener('visibilitychange',() => { if(!document.hidden) soon(5000) });
soon(30000);
Object.assign(DROPBOX,{ open,backup });
})();
