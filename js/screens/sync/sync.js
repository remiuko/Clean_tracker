/* Keeps one library on several devices, through the person's own Dropbox. Each device holds everything and works offline.
   The shared library is /sync/library.json. Dropbox refuses an upload if another device saved first, and then this one
   reads it again and combines again. combine.js holds the rules, changes.js when things changed, window.js the window. */
const SHELFSYNC=(() => {
if(!window.DROPBOX) return;
// Raise FORMAT when an older version could damage what a newer one saves. Older ones then stop until they are updated.
const FORMAT=2,FILE='/sync/library.json',STATE='shelf.cloud.sync',BASE='data/users/me/sync-base',LOOK='data/users/me/sync-look';
const read=() => { try { return JSON.parse(localStorage.getItem(STATE))||{} } catch(_) { return {} } };
const write=changes => localStorage.setItem(STATE,JSON.stringify({ ...read(),...changes }));
const on=() => !!read().on&&DROPBOX.connected();
const { problem,call }=DROPBOX,wait=ms => new Promise(done => setTimeout(done,ms));
const getBase=() => run('readonly',o => o.get(BASE));
const empty=() => ({ titles: [],when: {},order: 0,pictures: {},recover: [],
  data: { ...Object.fromEntries(Object.keys(SYNCED_LISTS).map(k => [k,[]])),name: '',duels: { log: [],reset: 0 },reading: { devices: {},since: 0 } } });
const days=devices => { const out={}; for(const log of Object.values(devices)) for(const [day,n] of Object.entries(log)) out[day]=(out[day]||0)+n; return out };

/* ---- Status, for the window and the sync button ---- */
let status='',ask=null;
function say(text) { status=text; dispatchEvent(new Event('shelf-sync-status')) }
const settle=(text,waiting) => { say(text); syncState({ devices: waiting||'' }) };

/* ---- This device ---- */
/** Everything shared, as it is here now. */
function localState(base,notes) {
  const known=new Map((base?.titles||[]).map(m => [m.id,m]));
  const titles=list.map(m => {
    // Details from a newer version are not in the list. Carry them along, so they are not taken for deleted.
    const extra=Object.entries(known.get(m.id)||{}).filter(([k]) => !FIELDS.includes(k));
    return { ...clean(JSON.parse(JSON.stringify(m))),...Object.fromEntries(extra) }
  });
  const data=Object.fromEntries([...sharedData].map(([kind,part]) => [kind,structuredClone(part.read())]));
  const state=read();
  data.reading={ ...data.reading,seen: state.seen||{},own: base?.data.reading.devices[state.device]||{} };
  return { titles,when: notes.when,order: notes.order,data,pictures: { ...base?.pictures },recover: [] }
}
const fingerprintOf=() => JSON.stringify([list,[...sharedData].map(([,part]) => part.read())]);
const tidy=m => ({ ...clean(m),...Object.fromEntries(Object.entries(m).filter(([k]) => !FIELDS.includes(k))) });

/* ---- The shared library ---- */
async function download(known) {
  let at;
  try { at=(await call('get_metadata',{ path: FILE })).rev } catch(e) { if(e.code==='missing') return {}; throw e }
  if(at===known) return { rev: at };
  let shared;
  try { shared=JSON.parse(await call('download',{ path: 'rev:'+at })) } catch(e) { if(e instanceof SyntaxError) throw problem('The shared library couldn’t be read, so nothing was changed.'); throw e }
  if(shared?.type!=='sync'||!Array.isArray(shared.titles)||!shared.data) throw problem('The shared library couldn’t be read, so nothing was changed.');
  if(shared.format>FORMAT) throw problem('Your other device has a newer version of the tracker. Close this one fully and open it again to update.','version');
  const { app,type,format,...doc }=shared;
  return { rev: at,doc }
}
/** Sends pictures the shared library does not have yet, before anything there names them. */
async function sendPictures(mine,theirs) {
  const used=[...new Set([...mine.titles.flatMap(picturesOf),...mine.data.showcase.flatMap(x => [x.id,x.id+'t'])])];
  const todo=used.filter(k => hasCover(k)&&!theirs.pictures[k]&&!mine.pictures[k]);
  if(!todo.length) return;
  const there=new Set((await DROPBOX.files('/pictures')).map(f => f.name));
  for(const [i,k] of todo.entries()) {
    say(`Sending picture ${i+1} of ${todo.length}…`);
    // Straight from the database, so the pictures on screen stay in memory.
    const d=(await run('readonly',o => o.get(COVER_PATH+k)))?.d||covers[k];
    if(!isPicture(d)) continue;
    const name=await DROPBOX.fingerprint(d);
    if(!there.has(name+'.txt')) { await call('upload',{ path: '/pictures/'+name+'.txt',mode: 'overwrite',mute: true },d); there.add(name+'.txt') }
    mine.pictures[k]=name
  }
}
/** Downloads pictures that titles here use but this device does not have. The titles already show without them. */
async function getPictures(doc) {
  const wanted=[...new Set([...doc.data.showcase.flatMap(x => [x.id+'t',x.id]),...list.flatMap(picturesOf)])].filter(k => doc.pictures[k]&&!hasCover(k));
  let done=0,lost=0;
  const next=async () => {
    for(let k;(k=wanted.shift());) {
      try {
        const d=await call('download',{ path: '/pictures/'+doc.pictures[k]+'.txt' });
        if(!isPicture(d)||await DROPBOX.fingerprint(d)!==doc.pictures[k]) throw problem('','missing');
        await putCover(k,d,() => {})
      } catch(e) { if(e.code!=='missing') throw e; lost++ }
      say(`Getting pictures, ${++done} so far…`);
      if(done%24===0&&!tabBusy()) queueDraw()
    }
  };
  await Promise.all([next(),next(),next(),next()]);
  if(done) queueDraw();
  return lost
}

/* ---- One sync ---- */
const LATER={ later: true };
/**
 * Combines this device with the shared library, sends the result and shows it here.
 *
 * Args (all optional):
 *   side (string): On a first connection, whose value is right: 'mine' or 'theirs'.
 *   deletions (string): The answer about many deleted titles: 'send' or 'undo'.
 *   replace (boolean): Make the shared library the same as this device, after restoring a backup.
 */
async function exchange({ side,deletions,replace }={}) {
  for(let tries=0;tries<6;tries++) {
    if(tabBusy()||writing) return LATER;
    if(await libraryStore.isBehind()) { checkTabs(); return LATER }
    syncChanges.lookAtLists();
    const before=fingerprintOf(),notes=await syncChanges.read(),state=read();
    let base=await getBase();
    side||=state.side||'theirs';
    const got=await download(base&&state.rev),theirs=got.doc||(got.rev? base:empty());
    // Saved by an older version, titles lack newer details. An empty one is not an edit.
    for(const doc of [base,theirs]) if(doc) doc.titles=doc.titles.map(tidy);
    // Storage that was cleared is not a library whose titles were all deleted.
    if(!list.length) { replace=false; if(base?.titles.length) { base=null; side='theirs' } }
    if(state.restored&&!replace) base=null;   // the restored library has no shared starting point with the online one
    const mine=localState(base,notes);
    if(replace) { theirs.data.reading={ devices: {},since: 0 }; mine.data.reading.seen=mine.data.reading.own={}; base=theirs }
    else if(deletions==='undo') {
      const here=new Set(mine.titles.map(m => m.id));
      mine.titles.push(...base.titles.filter(m => !here.has(m.id)))
    }
    await sendPictures(mine,theirs);
    const { doc,deleting }=combineSync(base,mine,theirs,{ now: Date.now(),device: state.device,side });
    if(!replace&&deletions!=='send'&&deleting&&(deleting>20||deleting>1&&deleting*4>base.titles.length)) {
      ask={ kind: 'deletions',count: deleting };
      return { asks: true }
    }
    doc.titles=doc.titles.map(tidy);
    let rev=got.rev;
    if(!rev||JSON.stringify(doc)!==JSON.stringify(theirs)||replace) {
      try {
        rev=(await call('upload',{ path: FILE,mode: rev? { '.tag': 'update',update: rev }:'add',autorename: false,strict_conflict: true,mute: true },
          JSON.stringify({ app: 'clean-tracker',type: 'sync',format: FORMAT,...doc }))).rev
      } catch(e) { if(e.code!=='conflict') throw e; await wait(200+Math.random()*600); continue }
    }
    // Something was edited meanwhile, or a window opened. What was sent stays, and the next round combines again.
    if(tabBusy()||writing) return LATER;
    if(fingerprintOf()!==before) continue;
    await show(doc);
    await run('readwrite',o => o.put(doc,BASE));
    write({ rev,last: Date.now(),waiting: false,restored: false,side: '' });
    await syncChanges.sent(notes);
    ask=null;
    return { doc }
  }
  return LATER
}
/** Shows a combined library here and saves it. */
async function show(doc) {
  const at=new Map(list.map((m,i) => [m.id,i])),shown=doc.titles.map(clean);
  if(JSON.stringify(shown)!==JSON.stringify(list)) {
    showMerged(shown.map(value => ({ value,mine: at.get(value.id)??-1 })));
    await push(list.map(m => JSON.stringify(m)));
    if(SYNC.pe) throw problem('This device couldn’t save the combined library. Nothing online was lost.')
  }
  const total=days(doc.data.reading.devices);
  for(const [kind,part] of sharedData) {
    const next=kind==='reading'? { total,since: doc.data.reading.since }:doc.data[kind];
    const now=part.read();
    if(JSON.stringify(now)!==JSON.stringify(next)&&!(kind==='name'&&!next)) await part.write(structuredClone(next));
    // Right after the log itself, or chapters from another device would count as read here.
    if(kind==='reading') write({ seen: total })
  }
  syncChanges.watch(true)
}

let working=false,again=null,timer;
const soon=(ms,options) => { clearTimeout(timer); timer=setTimeout(() => sync(options),ms) };
/** Syncs now, or as soon as it would not interrupt. Options are those of exchange. */
async function sync(options={}) {
  if(!on()||!ready) return;
  if(!ref) return settle('Sync needs the browser’s own database, which isn’t available here.');
  if(read().restored&&!options.replace&&!options.side) { ask={ kind: 'restored' }; return settle('Sync is paused, because you restored a backup.','ask') }
  if(!navigator.onLine) return settle('You’re offline. Changes stay on this device until you’re back.',read().waiting? 'waiting':'');
  if(working) { again=options; return }
  working=true;
  clearTimeout(timer);
  const alone=run => navigator.locks? navigator.locks.request('shelf-sync',{ ifAvailable: true },lock => lock? run():LATER):run();
  try {
    say('Syncing…');
    await alone(async () => {
      const result=await exchange(options);
      if(result.later) { say('Waiting until you finish editing…'); soon(4000,options); return }
      if(result.asks) return settle(`${ask.count} titles were deleted here. Choose what to do with them.`,'ask');
      const lost=await getPictures(result.doc);
      await sendLook();
      settle('Up to date.'+(lost? ` Pictures missing online: ${lost}.`:''))
    })
  } catch(e) {
    console.warn(e);
    settle(e instanceof TypeError? 'Couldn’t reach Dropbox. Changes stay on this device and are sent next time.':e.message,e.code==='version'||e.code==='signin'? 'ask':'waiting');
    if(e instanceof TypeError) soon(60000)
  } finally {
    working=false;
    if(again) { const next=again; again=null; soon(500,next) }
  }
}

/* ---- Starting and stopping ---- */
/** Keeps a copy of this device, then compares it with the shared library. Changes nothing yet. */
async function prepare() {
  say('Saving a copy of this device first…');
  if(list.length&&!await DROPBOX.backup({ any: true })) throw problem('Couldn’t save a copy of this device, so sync wasn’t started. Try again in a moment.');
  const got=await download();
  say('');
  if(!got.rev) return null;
  const mine=localState(null,{ when: {},order: 0 });
  return combineSync(null,mine,got.doc,{ now: Date.now(),device: 'new',side: 'mine' }).counts
}
async function begin(side) {
  write({ on: true,device: read().device||crypto.randomUUID().slice(0,8),rev: '',seen: {},restored: false,side });
  await syncChanges.clear();
  syncChanges.watch(true);
  await sync()
}
async function stop() {
  clearTimeout(timer);
  again=ask=null;
  syncChanges.watch(false);
  write({ on: false,rev: '',seen: {},waiting: false,restored: false });
  await syncChanges.clear();
  await run('readwrite',o => o.delete(BASE));
  settle('')
}

/* ---- The look: kept apart on each device, and copied only when asked ---- */
// Saved by this device for itself, and no part of its look.
const PRIVATE=[KEY+'.ai',KEY+'.chapter-ids',KEY+'.tags',KEY+'.releases'];
function look() {
  const shared=new Set([...sharedData.values()].flatMap(part => part.keys));
  return Object.fromEntries(Object.entries(FULLBACKUP.settings()).filter(([k]) => !shared.has(k)&&!PRIVATE.includes(k)&&!k.startsWith('shelf.bk.')).sort())
}
// Safari and the Home Screen app keep separate libraries on one iPad, so each needs its own name.
const deviceName=() => /iPad|iPhone/.test(navigator.userAgent)||/Mac/.test(navigator.userAgent)&&navigator.maxTouchPoints>1? navigator.standalone? 'iPad app':'iPad Safari':'computer';
async function sendLook() {
  const text=JSON.stringify({ name: deviceName(),look: look() }),state=read(),mark=await DROPBOX.fingerprint(text);
  if(mark===state.look) return;
  await call('upload',{ path: `/sync/look-${state.device}.json`,mode: 'overwrite',mute: true },text);
  write({ look: mark })
}
/** The other devices' looks: { name, when, file }. */
async function looks() {
  const own=`look-${read().device}.json`;
  const found=(await DROPBOX.files('/sync')).filter(f => /^look-.*\.json$/.test(f.name)&&f.name!==own);
  return Promise.all(found.map(async f => ({ file: f.name,when: f.server_modified,...JSON.parse(await call('download',{ path: '/sync/'+f.name })) })))
}
function wear(next) {
  const now=look(),rest=Object.fromEntries(Object.entries(FULLBACKUP.settings()).filter(([k]) => !(k in now)));
  FULLBACKUP.replaceSettings({ ...rest,...next })
}
async function copyLook(next) {
  await run('readwrite',o => o.put(look(),LOOK));
  wear(next);
  location.reload()
}
const oldLook=() => run('readonly',o => o.get(LOOK));
async function undoLook() {
  const was=await oldLook();
  if(!was) return;
  wear(was);
  await run('readwrite',o => o.delete(LOOK));
  location.reload()
}

/* ---- Putting back what sync replaced or deleted ---- */
const recoverable=async () => ((await getBase())?.recover||[]).filter(entry => Date.now()-entry.t<SYNC_KEEP).sort((a,b) => b.t-a.t);
async function putBack({ kind,title,field,value }) {
  const at=list.findIndex(m => m.id===title);
  if(kind==='title') {
    if(at>=0) throw problem('That title is already in your library.');
    addTitle(clean(value));
    save({ reading: false })
  } else if(kind==='field') {
    if(at<0) throw problem('That title isn’t in your library any more. Put the title back first.');
    replaceTitle(at,clean({ ...list[at],[field]: value,updated: Date.now() }));
    save({ reading: false })
  } else {
    const part=sharedData.get(kind),key=SYNCED_LISTS[kind];
    if(part.read().some(item => key(item)===key(value))) throw problem('You already have that.');
    await part.write([...part.read(),value]);
    redraw()
  }
  syncChanges.lookAtLists();
  soon(2500)
}

/* ---- When it runs: on opening, after a change, on returning and on reconnecting ---- */
addEventListener('shelf-restore',({ detail }) => { if(read().on) write({ restored: detail.ok }) });
syncChanges.onChange(() => {
  if(!on()) return;
  if(!read().waiting) write({ waiting: true });
  if(!navigator.onLine) syncState({ devices: 'waiting' });
  soon(6000)
});
document.addEventListener('visibilitychange',() => { if(!document.hidden) soon(1500) });
addEventListener('online',() => soon(1500));
addEventListener('offline',() => { if(on()&&read().waiting) syncState({ devices: 'waiting' }) });
addEventListener('shelf-draw',function first() {
  if(!ready) return;
  removeEventListener('shelf-draw',first);
  if(on()) { syncChanges.watch(true); soon(3000) }
});
return { on,sync,prepare,begin,stop,looks,copyLook,oldLook,undoLook,recoverable,putBack,status: () => status,ask: () => ask,last: () => read().last }
})();
window.SHELFSYNC=SHELFSYNC;
