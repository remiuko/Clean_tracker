/* The library: the only file that loads, replaces and saves the list of titles. */
let list=[];

// Keep the original library document as a checkpoint. Small edits overwrite only
// the changed slots. If another tab saved since this one last read, the edits are
// merged into its library instead (library-merge.js). All reads and replacements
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

// ready: the library has loaded. ref: the database, or null when titles are kept in localStorage.
// pending: rows waiting to be written. writing: a write is running. canSave: false if neither store works.
let ready=false,ref=null,pending=false,writing=false,canSave=true;

/* ---- changing the list. Nothing outside this file assigns `list`. Call save() afterwards. ---- */
/**
 * Puts another list of titles in place. Listeners of shelf-library-replaced get the old one.
 *
 * Args:
 *   next (Array): The new list. Titles that stay should keep their objects.
 */
function replaceLibrary(next) {
  const old=list;
  list=next;
  dispatchEvent(new CustomEvent('shelf-library-replaced',{ detail: { old } }))
}
/** Adds a title, at the end unless a position is given. */
const addTitle=(m,at=list.length) => replaceLibrary([...list.slice(0,at),m,...list.slice(at)]);
/** Removes the titles at these positions. */
const removeTitles=positions => { const gone=new Set(positions); replaceLibrary(list.filter((_,i) => !gone.has(i))) };
/** Replaces the title at one position with an edited copy. */
const replaceTitle=(i,m) => replaceLibrary(list.map((old,n) => n===i? m:old));

/** Writes a changed copy of the library first, and shows it only if that worked. Throws if it didn't. */
async function storeLibrary(next) {
  const rows=next.map(m => JSON.stringify(m));
  if(ref) await ref.write(rows);
  else if(canSave) localStorage.setItem(KEY,'['+rows.join(',')+']');
  else throw Error('Storage unavailable.');
  replaceLibrary(next);
  tabs?.postMessage('saved')
}

function local() {
  try {
    const s=localStorage.getItem(KEY);
    if(s) list=JSON.parse(s).map(clean);
    assignIds(list);
    loadLocalPictures();
    ready=true;
    warn('Saved on this device only.')
  } catch(e) {
    canSave=false;
    ready=true;
    syncState({ pe: true });
    warn('Saving isn’t working here. Export a backup to keep your changes.')
  }
  syncState({ loaded: true });
  redraw()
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
    const id=db&&user? await user.id():null;
    if(!id){await ui;return local()}
    ref=libraryStore;

    syncState({ stored: true });
    openPictures(db.collection('data/users/'+id+'/shelf/covers'));
    // Read concurrently with the remaining deferred scripts. Commit once
    // the tracker, custom layout and usual cover batch are all available.
    // Queue the small title snapshot before the much larger image transaction.
    const titles=ref.load();
    let displayed=false,coverError=false;
    const artwork=readArtwork().then(()=>{if(displayed)redraw()},
      ()=>{coverError=true;warn('Couldn’t load covers. Reload to try again.')});
    await Promise.all([titles,ui]).then(async ([items])=>{
      // Large image collections must not block access to the title list.
      await Promise.race([artwork,new Promise(done=>setTimeout(done,140))]);
      if(items)list=items.map(clean);
      const upgrade=assignIds(list);
      ready=displayed=true;
      if(!coverError)warn('');
      syncState({ pe: false,loaded: true });
      redraw();
      if(upgrade)saveNewIds(items)
    }).catch(() => {
      ready=false;
      warn('Couldn’t load your saved list. Reload to try again.');
      syncState({ pe: true,loaded: false })
    })
  } catch(e) {
    await ui;
    local()
  }
}


/** Registers what keeps a copy of the library before its format changes. Without one, the change is not saved. */
const copiers=[],onUpgrade=keep => copiers.push(keep);

/**
 * Saves the IDs just given to an older library, after keeping a copy of it as it was.
 *
 * Args:
 *   items (Array): The library as it was stored.
 */
async function saveNewIds(items) {
  try {
    if(!copiers.length) throw Error('Nothing can keep a copy');
    for(const keep of copiers) await keep(items);
    dispatchEvent(new Event('shelf-ids-added'));
    await push(list.map(m => JSON.stringify(m)))
  } catch(e) { console.warn('Could not save title IDs. They will be added again next time.',e) }
}

/* ---- several open tabs: each save tells the others, and each tab catches up when it is idle ---- */
const tabs=window.BroadcastChannel? new BroadcastChannel('ct-library'):null;
let catchUp=false,recheck=false;   // recheck: another tab saved while this one was already checking

const holds=[];
/** Registers a check. While it returns true, changes from other tabs wait. */
const holdUpdates=check => holds.push(check);

/** True while redrawing could disturb something the person is doing here. A dialog with data-quiet doesn't count. */
function tabBusy() {
  const el=document.activeElement;
  return !ready||pending||holds.some(check => check())||document.querySelector('dialog[open]:not([data-quiet]),.sortable-chosen')||
    el&&el.id!=='q'&&el.matches('input:not([type=checkbox],[type=radio],[type=range],[type=button]),textarea,select,[contenteditable]:not([contenteditable=false])')
}

/**
 * Puts a merged library on screen. Titles keep their objects, so open views stay attached.
 *
 * Args:
 *   merged (Array): Result of mergeLibrary for the current list.
 */
function showMerged(merged) {
  const before=JSON.stringify(list),old=list;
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
  replaceLibrary(next);
  dispatchEvent(new CustomEvent('shelf-library-merged',{ detail: { before,after } }));
  redraw();
  loadNewCovers()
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
    if(pending) syncState({ p: 1 });
    while(pending) {
      const snapshot=pending;
      pending=false;
      try {
        await ref.write(snapshot);
        warn('');
        syncState({ pe: false });
        tabs?.postMessage('saved')
      } catch(e) {
        syncState({ pe: true });
        warn('Couldn’t save. Export a backup, then reload.')
      }
    }
    if(SYNC.p) syncState({ p: 0 });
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
 *   shelf-change: the library is about to be written. detail.rows holds each title as JSON, and detail.auto and detail.reading are the options below.
 *   shelf-library-replaced: the list is a new array, after an import, undo, deletion or merge. detail.old is the old one.
 *   shelf-redraw: the library screen should draw itself again.
 *   shelf-draw:   the screen was redrawn, after an edit or not.
 *   shelf-page:   the page that matches the address was shown.
 *   shelf-sync:   the sync button changed.
 *
 * Args:
 *   options.auto (boolean): The changes came from AniList, not from the person.
 *   options.reading (boolean): False if higher chapter counts are not chapters read just now.
 */
function save({ auto=false,reading=true }={}) {
  if(!ready) {
    warn('Still loading, so that change wasn’t saved.');
    return
  }
  assignIds(list);
  const rows=list.map(m => JSON.stringify(m));
  dispatchEvent(new CustomEvent('shelf-change',{ detail: { rows,auto,reading } }));
  if(ref) push(rows); else if(canSave) try {
    localStorage.setItem(KEY,'['+rows.join(',')+']')
  } catch(e) {
    warn('Couldn’t save. Export a backup now.')
  }
  redraw()
}

// Begin IndexedDB reads while the browser downloads the remaining UI modules.
// start() waits for DOMContentLoaded before drawing or using the local fallback.
start().finally(revealLibrary);
