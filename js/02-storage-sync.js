/* Manhwa shelf - Local/cloud storage, sync status, draw queue, thumbnails */
/**
 * Normalises one title record.
 *
 * Args:
 *   o (Object): Raw record.
 *
 * Returns:
 *   Object: Record with every known field.
 */
function clean(o) {
  const r={};
  FIELDS.forEach(k => r[k]=o[k]??'');
  r.title=String(r.title).trim();
  if(typeof r.id!=='string'||!/^[at]/.test(r.id)) r.id='';
  if(!['portrait','landscape'].includes(r.coverShape))r.coverShape='';
  r.journal=readingNotes(r.journal);
  for(const k of ['goalDate','startedOn','finishedOn']) {
    if(!/^\d{4}-\d{2}-\d{2}$/.test(r[k])||!Number.isFinite(Date.parse(r[k]))) r[k]=''
  }
  if(['Marinating','On Hold','Plan to Read'].includes(r.status)) r.status='Backlog';
  if(!ST.includes(r.status)) r.status='Reading';

  if(!RELS.includes(r.rel)) r.rel='';
  ['read','total','latest','doneAt','goalChapter',...CATS].forEach(k => {
    let n=r[k]===''? NaN:Number(r[k]);
    r[k]=Number.isFinite(n)&&n>=0? (CATS.includes(k)? Math.min(n,10):n):''
  });
  r.reviews=revs(r);
  r.reviewDraft=normalDraft(r.reviewDraft);
  if(!r.reviews.length&&(CATS.some(k => r[k]!=='')||String(r.notes).trim())) {
    const q=split(r.notes);
    r.reviews=[{ id: 'old',t: +r.updated||+r.added||0,ch: r.read,...Object.fromEntries(CATS.map(k => [k,r[k]])),text: q.other.join('\n'),good: q.good,bad: q.bad,attachments: [] }]
  }
  {
    const L=[...r.reviews].sort((a,b) => b.t-a.t).find(x => avg(x)!==null);
    if(L) CATS.forEach(k => r[k]=L[k])
  }
  r.notes='';
  return r
}

// Keep the original library document as a checkpoint. Small edits overwrite only
// the changed slots. If another tab saved since this one last read, the edits are
// merged into its library instead (js/library-merge.js). All reads and replacements
// use one transaction.
const libraryStore=(()=>{
  const base='data/users/me/shelf',meta=base+'/revision',prefix=base+'/edits/';
  const range=()=>IDBKeyRange.bound(prefix,prefix+'\uffff');
  // previous: what this tab's list last matched. legacy: the saved document predates slots.
  // behind: the saved library holds changes this tab's list doesn't show yet.
  let previous=[],legacy=true,revision=0,edits=0,behind=false;
  const parse=rows=>rows.map(row=>clean(JSON.parse(row)));
  function assemble(data,changes){
    for(const {index,item} of changes){
      if(!data.items?.[index])throw Error('Invalid title edit');
      data.items[index]=item
    }
    return data.items
  }
  async function read(include){
    let changes,version;
    const data=await run('readonly',store=>{
      include?.(store);
      changes=store.getAll(range());
      version=store.get(meta);
      return store.get(base)
    });
    // Older clients replace the entire document. Never replay leftover edits
    // against a legacy document whose title ordering may be different.
    if(!data?.incremental)return {items:data?.items,version:version.result||0};
    return {items:assemble(data,changes.result),version:version.result||0,incremental:true,edits:changes.result.length}
  }
  const newVersion=()=>crypto.getRandomValues(new Uint32Array(4)).join('-');
  function replace(store,items,version=newVersion()){
    store.delete(range());
    store.put(version,meta);
    return store.put({items,incremental:true},base)
  }
  function matched(data){
    revision=data.version;
    previous=(data.items||[]).map(item=>JSON.stringify(item));
    legacy=!data.incremental;
    edits=data.edits||0;
    behind=false
  }
  async function load(){
    const data=await read();
    matched(data);
    return data.items
  }
  const isBehind=async()=>behind||((await run('readonly',store=>store.get(meta)))||0)!==revision;
  /** Merges the saved library into the live list. Returns null if `idle` says it can't change now. */
  async function merged(idle){
    const data=await read();
    if(!data.items||!idle())return null;
    const result=mergeLibrary(parse(previous),JSON.parse(JSON.stringify(list)),data.items.map(clean));
    matched(data);
    return result
  }
  async function write(rows){
    const changed=[];
    let full=legacy||rows.length!==previous.length,lags=false;
    if(!full){
      rows.forEach((s,i)=>{if(s!==previous[i])changed.push(i)});
      if(!changed.length)return;
      full=edits+changed.length>64||changed.length>=rows.length/2
    }
    const next=newVersion();
    await run('readwrite',store=>{
      const check=store.get(meta);
      check.onsuccess=()=>{
        if(behind||(check.result||0)!==revision){
          const changes=store.getAll(range()),saved=store.get(base);
          saved.onsuccess=()=>{
            const data=saved.result,mine=rows.map(s=>JSON.parse(s));
            // No saved library at all means storage was cleared, not that every title was deleted.
            if(!data?.items)return replace(store,mine,next);
            const theirs=(data.incremental?assemble(data,changes.result):data.items).map(clean);
            const items=mergeLibrary(parse(previous),mine,theirs).map(entry=>clean(entry.value));
            assignIds(items);
            lags=items.length!==rows.length||items.some((m,i)=>JSON.stringify(m)!==rows[i]);
            full=true;
            replace(store,items,next)
          };
          return
        }
        if(full)replace(store,rows.map(s=>JSON.parse(s)),next);
        else{
          for(const index of changed)store.put({index,item:JSON.parse(rows[index])},prefix+index);
          store.put(next,meta)
        }
      };
      return check
    });
    previous=rows;
    legacy=false;
    behind=lags;
    revision=next;
    edits=full?0:edits+changed.length
  }
  return {read,replace,load,write,merged,isBehind,isCurrent:version=>!behind&&revision===version}
})();

let ready=false,ref=null,dl_=null,pending=false,writing=false;
/* sync status: p = saving to the cloud, pe = a save/load failed, al = checking AniList, ae = AniList failed */
const SYNC={ p: 0,pe: false,al: 0,ae: false };
function syncUI() {
  const b=document.getElementById('sync_b');
  if(!b) return;
  const on=navigator.onLine!==false,st=(SYNC.pe||SYNC.ae)? 'error':(SYNC.p||SYNC.al||!ready)? 'syncing':(!on||!ref)? 'offline':'synced',
    msg={ synced: 'Synced. Tap to check AniList for new chapters',syncing: 'Syncing…',offline: on? 'Saved on this device only. Tap to check AniList':'Offline. Changes are saved on this device',error: SYNC.pe? 'Couldn’t save. Tap to check again':'Couldn’t reach AniList. Tap to retry' }[st],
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

function local() {
  try {
    const s=localStorage.getItem(KEY);
    if(s) list=JSON.parse(s).map(clean);
    assignIds(list);
    try { covers=JSON.parse(localStorage.getItem(KEY+'.c')||'{}') } catch(_) { covers={} }
    if(!covers||typeof covers!=='object'||Array.isArray(covers)) covers={};
    ready=true;
    warn('Saved on this device only.')
  } catch(e) {
    canSave=false;
    ready=true;
    SYNC.pe=true;
    warn('Saving isn’t working here. Export a backup to keep your changes.')
  }
  syncUI();
  draw()
}


/**
 * Loads the saved library and covers when the app opens.
 */
async function start() {
  warn('Loading your list…');
  const ui=document.readyState==='complete'?Promise.resolve():
    new Promise(done=>document.addEventListener('DOMContentLoaded',done,{once:true}));

  try {
    const [db,user]=await Promise.all([claude.use('db'),claude.use('user')]);
    claude.use('downloads').then(d => {
      dl_=d;
      $('#xj').hidden=$('#xc').hidden=!d
    });

    const id=db&&user? await user.id():null;
    if(!id){await ui;return local()}
    ref=libraryStore;

    covRef=db.collection('data/users/'+id+'/shelf/covers');
    // Read concurrently with the remaining deferred scripts. Commit once
    // the tracker, custom layout and usual cover batch are all available.
    // Queue the small title snapshot before the much larger image transaction.
    const titles=ref.load();
    let displayed=false,coverError=false;
    const artwork=readArtwork().then(()=>{if(displayed)draw()},
      ()=>{coverError=true;warn('Couldn’t load covers. Reload to try again.')});
    await Promise.all([titles,ui]).then(async ([items])=>{
      // Large image collections must not block access to the title list.
      await Promise.race([artwork,new Promise(done=>setTimeout(done,140))]);
      if(items)list=items.map(clean);
      const upgrade=assignIds(list);
      ready=displayed=true;
      SYNC.pe=false;
      if(!coverError)warn('');
      syncUI();
      draw();
      if(upgrade)saveNewIds(items)
    }).catch(() => {
      ready=false;
      SYNC.pe=true;
      warn('Couldn’t load your saved list. Reload to try again.');
      syncUI()
    })
  } catch(e) {
    await ui;
    local()
  }
}


/**
 * Saves the IDs just given to an older library, after keeping a copy of it as it was.
 *
 * Args:
 *   items (Array): The library as it was stored.
 */
async function saveNewIds(items) {
  try {
    await window.FULLBACKUP.keepCopy(items);
    dispatchEvent(new Event('shelf-ids-added'));
    await push(list.map(m => JSON.stringify(m)))
  } catch(e) { console.warn('Could not save title IDs. They will be added again next time.',e) }
}

/* ---- several open tabs: each save tells the others, and each tab catches up when it is idle ---- */
const tabs=window.BroadcastChannel? new BroadcastChannel('ct-library'):null;
let catchUp=false,recheck=false;   // recheck: another tab saved while this one was already checking

/** True while redrawing could disturb something the person is doing here. */
function tabBusy() {
  const el=document.activeElement;
  return !ready||pending||imp||formOpen||document.querySelector('dialog[open],.sortable-chosen')||
    el&&el.id!=='q'&&el.matches('input:not([type=checkbox],[type=radio],[type=range],[type=button]),textarea,select,[contenteditable]:not([contenteditable=false])')
}

/**
 * Puts a merged library on screen. Titles keep their objects, so open views stay attached.
 *
 * Args:
 *   merged (Array): Result of mergeLibrary for the current list.
 */
function showMerged(merged) {
  const before=JSON.stringify(list),old=list,picked=new Set([...sel].map(i => old[i])),shown=old[routeIndex()];
  const next=merged.map(({ value,mine }) => {
    value=clean(value);
    const m=old[mine];
    if(!m) return value;
    for(const k of Object.keys(value)) if(JSON.stringify(m[k])!==JSON.stringify(value[k])) m[k]=value[k];
    return m
  });
  assignIds(next);
  const after=JSON.stringify(next);
  if(after===before) return;
  list=next;
  sel=new Set(list.flatMap((m,i) => picked.has(m)? [i]:[]));
  if(shown&&!list.includes(shown)) location.hash='';
  statsCache=null;
  dispatchEvent(new CustomEvent('shelf-library-merged',{ detail: { before,after } }));
  draw();
  loadNewCovers()
}

/** Finds pictures another tab added since this one opened. */
async function loadNewCovers() {
  if(!covRef) return;
  const known=coverKeys.size;
  try { noteCovers(await run('readonly',o => o.getAllKeys(coverRange()))) } catch(_) { return }
  if(coverKeys.size!==known) queueDraw()
}

/**
 * Writes the list to the database, repeating if it changed mid-write, then
 * shows changes from other tabs unless the person is busy here.
 */
async function push(rows) {
  if(rows) pending=rows;
  if(writing) return;
  writing=true;
  do {
    if(pending) { SYNC.p=1; syncUI() }
    while(pending) {
      const snapshot=pending;
      pending=false;
      try {
        await ref.write(snapshot);
        warn('');
        SYNC.pe=false;
        tabs?.postMessage('saved')
      } catch(e) {
        SYNC.pe=true;
        warn('Couldn’t save. Export a backup, then reload.')
      }
    }
    if(SYNC.p) { SYNC.p=0; syncUI() }
    recheck=false;
    try {
      if(catchUp=await ref.isBehind()) {
        const merged=tabBusy()? null:await ref.merged(() => !tabBusy());
        if(merged) { catchUp=false; showMerged(merged) }
      }
    } catch(e) { catchUp=true; console.warn('Could not load changes from another tab',e) }
  } while(pending||recheck);
  writing=false
}
const checkTabs=() => { if(ready&&ref) { recheck=true; push() } };
if(tabs) tabs.onmessage=checkTabs;
addEventListener('pageshow',checkTabs);
document.addEventListener('visibilitychange',() => { if(!document.hidden) checkTabs() });
// An editor or text box held changes back. Let its own save run first.
for(const event of ['close','focusout']) document.addEventListener(event,() => { if(catchUp) setTimeout(checkTabs) },true);


/**
 * Saves the library once it has loaded, then redraws. Call it after every edit.
 *
 * Features that react to edits listen for these events. None of them replaces save, draw or page.
 *   shelf-change: the library is about to be written. detail.rows holds each title as JSON.
 *   shelf-draw:   the screen was redrawn, after an edit or not.
 *   shelf-page:   the page that matches the address was shown.
 *   shelf-sync:   the sync button changed.
 */
function save() {
  if(!ready) {
    warn('Still loading, so that change wasn’t saved.');
    return
  }
  statsCache=null;
  assignIds(list);
  const rows=list.map(m => JSON.stringify(m));
  dispatchEvent(new CustomEvent('shelf-change',{ detail: { rows } }));
  if(ref) push(rows); else if(canSave) try {
    localStorage.setItem(KEY,'['+rows.join(',')+']')
  } catch(e) {
    warn('Couldn’t save. Export a backup now.')
  }
  draw()
}


/* ---- pictures. Title covers and review photos stay in the database until something shows them.
   coverKeys names every saved picture. `covers` holds the ones in memory: Showcase images, pictures
   that could not be saved, and the most recently used of the rest. ---- */
const COVER_PATH='data/users/me/shelf/covers/',COVER_MEMORY=24e6;
const coverRange=() => IDBKeyRange.bound(COVER_PATH,COVER_PATH+'\uffff');
const coverKeys=new Set(),coverReads=new Map(),coverStamps=new Map(),recentCovers=new Map();
let recentSize=0;
const isPicture=d => typeof d==='string'&&/^data:image\//.test(d);
const noteCovers=paths => paths.forEach(p => coverKeys.add(p.slice(COVER_PATH.length)));

/** True if this picture exists, in memory or saved. */
const hasCover=k => !!k&&(coverKeys.has(k)||isPicture(covers[k]));
/** Identifies a picture's current contents without reading it. Empty if there is none. */
const artOf=k => hasCover(k)? k+':'+(coverStamps.get(k)||0):'';

/** Lists the saved pictures and loads the Showcase ones, which are needed at once. */
function readArtwork() {
  return run('readonly',o => {
    const keys=o.getAllKeys(coverRange()),index=o.get(COVER_PATH+'showcase');
    keys.onsuccess=() => noteCovers(keys.result);
    index.onsuccess=() => {
      const saved=index.result?.d;
      if(typeof saved!=='string') return;
      covers.showcase=saved;
      let images=[];
      try { images=JSON.parse(saved) } catch(_) { }
      if(Array.isArray(images)) for(const image of images) for(const end of ['','t','m','s']) {
        const k=String(image?.id)+end,picture=o.get(COVER_PATH+k);
        picture.onsuccess=() => { if(picture.result) covers[k]=picture.result.d }
      }
    };
    return keys
  })
}

/** Marks a saved picture as just used, and lets go of the oldest ones beyond the memory limit. */
function keepRecent(k) {
  recentSize-=recentCovers.get(k)||0;
  recentCovers.delete(k);
  recentCovers.set(k,covers[k].length);
  recentSize+=covers[k].length;
  for(const [old,size] of recentCovers) {
    if(recentSize<=COVER_MEMORY||old===k) break;
    recentCovers.delete(old);
    recentSize-=size;
    delete covers[old]
  }
}

/**
 * Reads one picture, from memory if it is there.
 *
 * Args:
 *   k (string): Image key.
 *
 * Returns:
 *   Promise<string>: Data URL, or an empty string if there is no such picture.
 */
async function loadCover(k) {
  if(isPicture(covers[k])) {
    if(recentCovers.has(k)) keepRecent(k);
    return covers[k]
  }
  if(!covRef||!coverKeys.has(k)) return '';
  if(!coverReads.has(k)) {
    coverReads.set(k,run('readonly',o => o.get(COVER_PATH+k)).then(saved => {
      // It may have been replaced or removed during the read.
      if(!isPicture(covers[k])) {
        if(!coverKeys.has(k)||!isPicture(saved?.d)) return '';
        covers[k]=saved.d;
        keepRecent(k)
      }
      return covers[k]
    },() => '').finally(() => coverReads.delete(k)))
  }
  return coverReads.get(k)
}

/** Every picture in this library, for exports. */
async function allCovers() {
  if(!covRef) return { ...covers };
  let keys;
  const saved=await run('readonly',o => { keys=o.getAllKeys(coverRange()); return o.getAll(coverRange()) });
  return { ...Object.fromEntries(keys.result.map((p,i) => [p.slice(COVER_PATH.length),saved[i]?.d])),...covers }
}

/** Forgets a picture here. The saved copy is removed by the caller. */
function forgetCover(k) {
  recentSize-=recentCovers.get(k)||0;
  recentCovers.delete(k);
  coverKeys.delete(k);
  delete covers[k]
}

/**
 * Redraws at most once per frame, however many images were just saved.
 */
let drawQueued=false;
function queueDraw() {
  if(drawQueued) return;
  drawQueued=true;
  requestAnimationFrame(() => { drawQueued=false; draw() })
}

// A successful decode alone does not guarantee that a canvas draw produced pixels.
// Probe a small copy before trusting a JPEG, including older cached white thumbnails.
const coverProbe=document.createElement('canvas');
coverProbe.width=coverProbe.height=32;
function hasCoverArt(image) {
  const ctx=coverProbe.getContext('2d',{willReadFrequently:true});
  ctx.fillStyle='#fff';
  ctx.fillRect(0,0,32,32);
  ctx.drawImage(image,0,0,32,32);
  const pixels=ctx.getImageData(0,0,32,32).data;
  for(let i=0;i<pixels.length;i+=4) {
    if(pixels[i]<253||pixels[i+1]<253||pixels[i+2]<253) return true
  }
  return false
}

async function decodeCover(url) {
  const image=new Image();
  image.src=url;
  await image.decode();
  if(!image.naturalWidth||!image.naturalHeight) throw new Error('Empty cover');
  return image
}

async function checkCoverJPEG(data) {
  if(!data.startsWith('data:image/jpeg')||!hasCoverArt(await decodeCover(data))) {
    throw new Error('Blank cover conversion')
  }
  return data
}

// Check only visible thumbnails, once per session. Keep the full image untouched.
const checkedThumbs=new Set();
function checkLibraryThumb(event) {
  const img=event.target,k=img.dataset?.th;
  if(!k) return;
  const key=k+'_th'+thSize();
  if(img._thumb!==key||checkedThumbs.has(key)) return;
  if(event.type==='load') {
    try {
      if(hasCoverArt(img)) { checkedThumbs.add(key); return }
    } catch(_) { /* Use the original if the thumbnail can't be read. */ }
  }
  forgetCover(key);
  loadThumb(k).then(original=>{
    if(original)document.querySelectorAll(`#lib img[src][data-th="${CSS.escape(k)}"]`).forEach(copy=>{copy._thumb='';copy.src=original})
  });
  if(covRef) covRef.doc(key).delete().catch(()=>{});
}
for(const event of ['load','error']) $('#lib').addEventListener(event,checkLibraryThumb,true);

/**
 * Reads a small copy of a cover for the library, making one in the background if needed.
 *
 * Args:
 *   k (string): Cover key.
 *
 * Returns:
 *   Promise<string>: The thumbnail if ready, otherwise the original image.
 */
const thQueue=new Set(),attemptedThumbs=new Set();
const thSize=() => { try { return localStorage.getItem('shelf.ui.q')==='600'? 600:900 } catch(e) { return 900 } };
let thBusy=false;
async function loadThumb(k) {
  const key=k+'_th'+thSize(),small=hasCover(key)&&await loadCover(key);
  if(small) return small;
  const d=await loadCover(k);
  // Small images are already light, and GIFs must stay animated.
  if(d.length>120000&&!d.startsWith('data:image/gif')&&!attemptedThumbs.has(key)) {
    thQueue.add(k);
    nextThumb()
  }
  return d
}

/**
 * Puts a cover into an image: the full picture for data-cover, a small copy for data-th.
 * A picture already in memory appears at once, so redrawing a page does not blink.
 */
async function showCover(img) {
  const full=img.dataset.cover,k=full||img.dataset.th,key=full||k+'_th'+thSize();
  img._wanted=true;
  const d=isPicture(covers[key])? covers[key]:await (full? loadCover(k):loadThumb(k));
  if(!d||!img._wanted||img.hasAttribute('src')||(img.dataset.cover||img.dataset.th)!==k) return;
  img._thumb=!full&&d===covers[key]? key:'';
  img.src=d
}

/**
 * Fills an element with a soft, still blur of a cover. Shrinking to a few
 * pixels does the blurring, so the page needs no live filter.
 *
 * Args:
 *   key (string): Cover key.
 *   img (HTMLImageElement): The copy already on the page, so nothing decodes twice.
 *   host (HTMLElement): Receives the picture in --glow.
 */
const coverGlows=new Map();
function coverGlow(key,img,host) {
  const art=artOf(key),saved=coverGlows.get(key);
  const show=url => host.style.setProperty('--glow',`url("${url}")`);
  if(saved?.art===art){show(saved.url);return}
  const make=() => {
    if(!img.naturalWidth||artOf(key)!==art) return;
    const small=document.createElement('canvas'),soft=document.createElement('canvas');
    try {
      small.width=8;small.height=12;soft.width=48;soft.height=72;
      const a=small.getContext('2d'),b=soft.getContext('2d');
      a.imageSmoothingQuality=b.imageSmoothingQuality='high';
      a.drawImage(img,0,0,8,12);
      b.drawImage(small,0,0,48,72);
      const url=soft.toDataURL('image/jpeg',.85);
      coverGlows.delete(key);
      coverGlows.set(key,{art,url});
      if(coverGlows.size>24) coverGlows.delete(coverGlows.keys().next().value);
      show(url)
    } catch(_) { /* The plain surface still reads well. */ }
    finally { small.width=soft.width=0 }
  };
  if(img.complete&&img.naturalWidth) make();
  else img.addEventListener('load',make,{once:true})
}

/**
 * Builds one queued thumbnail at a time so scrolling stays responsive.
 */
function nextThumb() {
  if(thBusy||!thQueue.size||renderActivity.paused) return;
  thBusy=true;
  const k=thQueue.values().next().value,size=thSize();
  const process=async () => {
    // A scroll may have started during the delay. Keep the queued key.
    if(renderActivity.paused){thBusy=false;return}
    try {
      attemptedThumbs.add(k+'_th'+size);
      const stamp=artOf(k),im=await decodeCover(await loadCover(k));
      if(im.naturalWidth<=size) return; // Already small enough. Avoid a second JPEG encode.
      const c=document.createElement('canvas');
      try {
        c.width=size;
        c.height=Math.max(1,Math.round(im.naturalHeight*size/im.naturalWidth));
        const x=c.getContext('2d');
        x.fillStyle='#fff';
        x.fillRect(0,0,c.width,c.height);
        x.imageSmoothingQuality='high';
        x.drawImage(im,0,0,c.width,c.height);
        // Encode away from the paint callback, retaining the existing data URL format.
        const encoded=await new Promise((resolve,reject)=>c.toBlob(blob=>{
          if(!blob)return reject(Error('Empty thumbnail'));
          const reader=new FileReader();
          reader.onload=()=>resolve(reader.result);
          reader.onerror=()=>reject(reader.error);
          reader.readAsDataURL(blob)
        },'image/jpeg',.9));
        const out=await checkCoverJPEG(encoded);
        if(artOf(k)!==stamp) return;
        const key=k+'_th'+size;
        checkedThumbs.add(key);
        covers[key]=out;
        if(size===thSize()) document.querySelectorAll(`img[src][data-th="${CSS.escape(k)}"]`).forEach(e => { e._thumb=key; e.src=out });
        if(covRef) {
          await covRef.doc(key).set({ d: out });
          coverKeys.add(key);
          keepRecent(key)
        }
      } finally { c.width=c.height=0 }
    } catch(e) { /* Leave the original displayed if conversion fails. */ }
    finally {
      thQueue.delete(k);
      thBusy=false;
      nextThumb()
    }
  };
  if(window.requestIdleCallback)requestIdleCallback(process,{timeout:600});
  else setTimeout(process,60)
}

addEventListener('shelf-render-activity',nextThumb);

/**
 * Stores one image.
 *
 * Args:
 *   k (string): Image key. Showcase keys start with s and stay in memory.
 *   d (string): Data URL.
 */
async function putCover(k,d,refresh=queueDraw) {
  covers[k]=d;
  coverStamps.set(k,(coverStamps.get(k)||0)+1);
  try {
    if(covRef) {
      await covRef.doc(k).set({ d });
      coverKeys.add(k);
      if(covers[k]===d&&!k.startsWith('s')) keepRecent(k)
    } else localStorage.setItem(KEY+'.c',JSON.stringify(covers))
  } catch(e) {
    warn('That cover couldn’t be saved.')
  }
  refresh()
}

const extra=m => String(m.gallery||'').split(',').filter(k => /^[\w-]+$/.test(k));

const imgs=m => [m.cover,...extra(m)].filter(hasCover);

let lbm=null,lbn=0,arm=false;

function lightbox(i) {
  lbm=list[i];
  lbn=0;
  draw_lb();
  $('#lb').showModal();
  go(0)
}

function draw_lb() {
  const k=imgs(lbm);
  arm=false;
  $('#lb').innerHTML=`<div class="ctl"><span id="cnt"></span><button data-a="close">Close</button></div><div class="track">${k.map((x,n) => `<img data-cover="${esc(x)}" data-eager alt="Image ${n+1}">`).join('')}</div><div class="ctl"><button data-a="prev">‹ Prev</button><button data-a="next">Next ›</button><button data-a="cover">Make cover</button><button data-a="del">Remove</button><button data-a="add">Add images</button></div>`;

  const t=$('#lb .track');
  t.onscroll=() => {
    const n=Math.round(t.scrollLeft/(t.clientWidth||1));
    if(n!==lbn) {
      lbn=n;
      arm=false;
      count()
    }
  }
}

const count=() => {
  $('#cnt').textContent=(lbn+1)+' / '+imgs(lbm).length
};

function go(n) {
  const len=imgs(lbm).length,t=$('#lb .track');
  lbn=Math.max(0,Math.min(len-1,n));
  t.scrollLeft=lbn*t.clientWidth;
  count()
}

function setImgs(k) {
  if(!ready) return;
  lbm.cover=k[0]||'';
  lbm.gallery=k.slice(1).join(',');
  lbm.updated=Date.now();
  save()
}

$('#lb').onclick=e => {
  const a=e.target.dataset.a;
  if(!a) return;
  const k=imgs(lbm);

  if(a==='close') $('#lb').close(); else if(a==='prev') go(lbn-1); else if(a==='next') go(lbn+1);
  else if(a==='add') {
    $('#lb').close();
    open_(list.indexOf(lbm));
    $('#pic').click()
  }
  else if(a==='cover') {
    setImgs([k[lbn],...k.filter((x,n) => n!==lbn)]);
    draw_lb();
    go(0)
  }
  else if(!arm) {
    arm=true;
    e.target.textContent='Tap again to remove'
  }
  else {
    const n=lbn;
    setImgs(k.filter((x,j) => j!==n));
    if(k.length===1) $('#lb').close(); else {
      draw_lb();
      go(n)
    }
  }
};

$('#lb').onkeydown=e => {
  if(e.key==='ArrowLeft') go(lbn-1);
  if(e.key==='ArrowRight') go(lbn+1)
};

const cq=() => {
  try {
    return localStorage.getItem('manhwaShelf.cq')==='high'? 'high':'standard'
  } catch(e) {
    return 'standard'
  }
};

// Begin IndexedDB reads while the browser downloads the remaining UI modules.
// start() waits for DOMContentLoaded before drawing or using the local fallback.
start().finally(revealLibrary);
