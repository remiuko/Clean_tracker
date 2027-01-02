/* Dropbox backup: dated copies of the library, and each picture once, in this app's own Dropbox folder.
   Only runs while the tracker is open. APP_KEY names the person's Dropbox app. It isn't a secret. Without it the backup is hidden.
   The key's app needs "App folder" access and the files.metadata.read, files.content.read and files.content.write scopes. */
(() => {
const APP_KEY='ak5qxoj4m2tumce';
if(!APP_KEY) return;
// Names starting with shelf.cloud. are left out of every backup, so the sign-in never leaves this device.
const STATE='shelf.cloud.dropbox',COPIES=30,DAY=864e5;
const read=() => { try { return JSON.parse(localStorage.getItem(STATE))||{} } catch(_) { return {} } };
const write=changes => localStorage.setItem(STATE,JSON.stringify({ ...read(),...changes }));
const connected=() => !!read().refresh;
const wait=ms => new Promise(done => setTimeout(done,ms));

/* ---- Talking to Dropbox ---- */
const problem=(message,code) => Object.assign(Error(message),{ code });
const urlSafe=bytes => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const digest=text => crypto.subtle.digest('SHA-256',new TextEncoder().encode(text));
const fingerprint=async text => [...new Uint8Array(await digest(text))].map(b => b.toString(16).padStart(2,'0')).join('');

async function signIn(fields) {
  const answer=await fetch('https://api.dropbox.com/oauth2/token',{ method: 'POST',body: new URLSearchParams({ client_id: APP_KEY,...fields }) });
  if(answer.ok) return answer.json();
  if(answer.status===400||answer.status===401) throw problem('Dropbox didn’t accept the sign-in.','signin');
  throw problem('Dropbox answered '+answer.status+'.')
}
async function accessToken(renew) {
  const state=read();
  if(!renew&&state.access&&Date.now()<state.until) return state.access;
  if(!state.refresh) throw problem('Connect Dropbox first.','signin');
  try {
    const got=await signIn({ grant_type: 'refresh_token',refresh_token: state.refresh });
    write({ access: got.access_token,until: Date.now()+(got.expires_in-300)*1000 });
    return got.access_token
  } catch(e) {
    if(e.code==='signin') { write({ refresh: '',access: '' }); throw problem('Dropbox needs you to connect again. Your library is still on this device.','signin') }
    throw e
  }
}
/** One request. Renews the sign-in once, and waits when Dropbox is busy. */
async function call(name,arg,body) {
  const content=name==='upload'||name==='download';
  let renewed=false;
  for(let tries=0;;tries++) {
    const headers={ Authorization: 'Bearer '+await accessToken() };
    if(content) headers['Dropbox-API-Arg']=JSON.stringify(arg);
    if(name==='upload') headers['Content-Type']='application/octet-stream';
    if(!content) headers['Content-Type']='application/json';
    const answer=await fetch(`https://${content? 'content':'api'}.dropboxapi.com/2/files/${name}`,{ method: 'POST',headers,body: content? body:JSON.stringify(arg) });
    if(answer.ok) return name==='download'? answer.text():answer.json();
    if(answer.status===401&&!renewed) { renewed=true; await accessToken(true); continue }
    if((answer.status===429||answer.status>=500)&&tries<6) { await wait(Math.max(+answer.headers.get('Retry-After')*1000||0,250*2**tries)); continue }
    const reason=await answer.text();
    if(answer.status===409&&reason.includes('not_found')) throw problem('That file isn’t in Dropbox.','missing');
    throw problem(reason.includes('insufficient_space')? 'Your Dropbox is full.':'Dropbox answered '+answer.status+'.')
  }
}
async function files(folder) {
  const found=[];
  try {
    let page=await call('list_folder',{ path: folder });
    for(;;) {
      found.push(...page.entries.filter(f => f['.tag']==='file'));
      if(!page.has_more) return found;
      page=await call('list_folder/continue',{ cursor: page.cursor })
    }
  } catch(e) { if(e.code==='missing') return []; throw e }
}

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
 */
function backup({ manual=false }={}) {
  if(!connected()||!ready||working) return Promise.resolve();
  const only=run => navigator.locks? navigator.locks.request('shelf-dropbox',{ ifAvailable: true },lock => lock&&run()):run();
  working=true;
  return only(() => send(manual)).catch(e => { console.warn(e); say(e instanceof TypeError? 'Couldn’t reach Dropbox. It will try again later.':e.message) })
    .finally(() => { working=false; draw() })
}
async function send(manual) {
  if(!list.length) return say('Your library is empty, so nothing was sent.');
  say('Checking for changes…');
  const { covers: art,...copy }=await FULLBACKUP.build();
  const pictures={},contents=new Map();
  for(const [k,d] of Object.entries(art)) if(typeof d==='string') contents.set(pictures[k]=await fingerprint(d),d);
  const settings=Object.entries(copy.local).filter(([k]) => !k.startsWith('shelf.bk.')).sort();
  const state=await fingerprint(JSON.stringify([copy.library,pictures,settings]));
  if(!manual&&state===read().sent) { write({ last: Date.now() }); return say('Already backed up.') }

  const older=await copies(),before=titlesIn(older[0]||''),now=copy.library.length;
  if(now*2<before) {
    const gap=`This device has ${now} ${now===1? 'title':'titles'}, and your latest copy has ${before}.`;
    if(!manual) return say(gap+' Nothing was sent. Restore that copy, or choose Back up now to keep this smaller library.');
    if(!confirm(gap+' Back up this smaller library anyway?')) return say('Nothing was sent.')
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
  say('Backed up just now.')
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
let status='',verifier='',link='';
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
  verifier=urlSafe(crypto.getRandomValues(new Uint8Array(32)));
  link='https://www.dropbox.com/oauth2/authorize?'+new URLSearchParams({ client_id: APP_KEY,response_type: 'code',token_access_type: 'offline',
    code_challenge_method: 'S256',code_challenge: urlSafe(await digest(verifier)) });
  status='';
  draw()
}
async function finish() {
  const code=dialog.querySelector('#dbx_code').value.trim();
  if(!code) return say('Paste the code from Dropbox first.');
  say('Connecting…');
  try {
    const got=await signIn({ grant_type: 'authorization_code',code,code_verifier: verifier });
    write({ refresh: got.refresh_token,access: got.access_token,until: Date.now()+(got.expires_in-300)*1000,sent: '',last: 0 });
    link=verifier='';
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
  if(act==='out') { localStorage.removeItem(STATE); status='Disconnected. Your copies are still in Dropbox.'; draw() }
};
document.addEventListener('click',e => { if(e.target.closest('[data-dropbox]')) open() });

/* ---- Once a day ---- */
let timer;
const due=() => { if(connected()&&Date.now()-(read().last||0)>DAY) backup() };
const soon=ms => { clearTimeout(timer); timer=setTimeout(due,ms) };
addEventListener('shelf-change',() => soon(60000));
document.addEventListener('visibilitychange',() => { if(!document.hidden) soon(5000) });
soon(30000);
window.DROPBOX={ open,backup,connected };
})();
