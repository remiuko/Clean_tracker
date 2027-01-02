/* Full backup: everything this app keeps on this device, including Showcase images, trackers and settings.
   The older "Export JSON" (titles and their pictures) is unchanged. */
(() => {
  // The library and pictures live in the browser database (see `run` in index.html); settings in localStorage.
  // Cloud sign-in details are deliberately never written into a backup.
  const ours=k => /^(manhwaShelf\.|manhwa\.|shelf[._])/.test(k)&&!k.startsWith('shelf.cloud.')&&k!==KEY&&k!==KEY+'.c';
  const LIB='data/users/me/shelf',COV=LIB+'/covers/';

  function settings(){
    return Object.fromEntries(Object.keys(localStorage)
      .filter(k=>k.startsWith('ct.')).map(k=>k.slice(3)).filter(ours)
      .map(k=>[k,localStorage.getItem(k)]));
  }

  async function build() {
    // Preserve the current tab for recovery after a failed or queued save.
    const current=structuredClone(list),local=settings(),memory={...covers};
    const recovering=!ref||writing||pending||SYNC.pe;
    const range=IDBKeyRange.bound(COV,COV+'\uffff');
    let keys,values;
    const snapshot=await libraryStore.read(store=>{
      keys=store.getAllKeys(range);
      values=store.getAll(range);
    });
    const pictures=Object.fromEntries(keys.result.map((k,i)=>[k.slice(COV.length),values.result[i]?.d]));
    const newer=!recovering&&!libraryStore.isCurrent(snapshot.version)&&Array.isArray(snapshot.items);
    return {app:'clean-tracker',type:'full-backup',version:1,made:new Date().toISOString(),
      library:newer?snapshot.items:current,covers:newer?{...memory,...pictures}:{...pictures,...memory},local};
  }

  // The library and settings as they were before titles got IDs. Pictures did not change, so they are left out.
  const OLD=LIB+'/before-title-ids';
  const oldCopy=()=>run('readonly',o=>o.get(OLD));
  function keepCopy(items){
    const copy={app:'clean-tracker',type:'full-backup',version:1,made:new Date().toISOString(),library:items,covers:{},local:settings()};
    return run('readwrite',o=>{
      const q=o.get(OLD);
      q.onsuccess=()=>{if(!q.result)o.put(copy,OLD)};
      return q
    }).then(()=>{old.hidden=false})
  }

  function replaceSettings(next){
    for(const k of Object.keys(settings()))if(localStorage.getItem(k)!==next[k])localStorage.removeItem(k);
    for(const [k,v] of Object.entries(next))localStorage.setItem(k,v);
  }

  async function restore(data) {
    if(!data||data.type!=='full-backup'||data.version!==1||!Array.isArray(data.library)||!data.covers||!data.local) throw new Error('not a full backup');
    if(typeof data.local!=='object'||Array.isArray(data.local)||typeof data.covers!=='object'||Array.isArray(data.covers)||
       data.library.some(m=>!m||typeof m!=='object'||Array.isArray(m)))throw Error('Invalid backup');
    if(data.library.some(m=>typeof m.title!=='string'||!m.title.trim())||
       Object.values(data.covers).some(d=>typeof d!=='string'))throw Error('Invalid title or picture');
    const next=Object.fromEntries(Object.entries(data.local).filter(([k])=>ours(k)));
    if(Object.values(next).some(v=>typeof v!=='string'))throw Error('Invalid settings');
    const before=settings();
    dispatchEvent(new CustomEvent('shelf-restore',{detail:{ok:true}}));   // sync waits until the person chooses what to do
    try {
      replaceSettings(next);
      // one transaction, so the library and pictures are written completely or not at all
      await run('readwrite',o => {
        for(const [k,d] of Object.entries(data.covers)) if(typeof d==='string') o.put({ d },COV+k);   // pictures not in the file are kept
        return libraryStore.replace(o,data.library);
      });
    } catch(e) {
      replaceSettings(before);
      dispatchEvent(new CustomEvent('shelf-restore',{detail:{ok:false}}));
      throw e;
    }
  }

  const row=document.getElementById('io');
  if(!row) return;
  const make=(id,text) => { const b=document.createElement('button'); b.type='button'; b.id=id; b.textContent=text; row.append(b); return b };
  const file=document.createElement('input');
  file.type='file'; file.id='fbf'; file.hidden=true; file.accept='.json';
  make('fbx','Full backup').onclick=async () => {
    if(!ready) return warn('Still loading. Try again in a moment.');
    try { if(await dl('clean-tracker-full-backup.json',JSON.stringify(await build()))) dispatchEvent(new Event('shelf-full-backup')) }
    catch(e) { console.warn(e); warn('Couldn’t make the backup.') }
  };
  make('fbr','Restore full backup').onclick=() => file.click();
  row.append(file);
  const old=make('fbo','Copy from before title IDs');
  old.title='Your library and settings as they were before the update that added title IDs. Restore it with “Restore full backup”.';
  old.hidden=true;
  old.onclick=async () => {
    try { await dl('clean-tracker-before-title-ids.json',JSON.stringify(await oldCopy())) }
    catch(e) { console.warn(e); warn('Couldn’t read that copy.') }
  };
  oldCopy().then(copy=>{old.hidden=!copy}).catch(()=>{});
  file.onchange=async () => {
    const f=file.files[0]; file.value='';
    if(!f) return;
    if(!ready) return warn('Still loading. Try again in a moment.');
    let data;
    try { data=JSON.parse(await f.text()) } catch(_) { return warn('That file couldn’t be read.') }
    if(data?.type!=='full-backup') return warn('That isn’t a full backup. Use “Import JSON” for it.');
    if(!confirm('Restore this backup? Your current titles and settings will be replaced by the ones in the file.')) return;
    try { await restore(data) } catch(e) { console.warn(e); return warn('Couldn’t restore, so nothing was changed.') }
    location.reload();
  };
  onUpgrade(keepCopy);
  window.FULLBACKUP={ build,restore,keepCopy,oldCopy,settings,replaceSettings };
})();
