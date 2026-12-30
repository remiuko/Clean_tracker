/* Keeps Clean Tracker's data apart from Manhwa Shelf, which lives on the same site and uses the same names.
   MUST run first, before anything touches storage. The original data is only ever read, never changed. */
(() => {
  const P='ct.',DONE='ct.migrated',OLD_DB='manhwa-shelf',NEW_DB='clean-tracker';
  const ours=k => /^(manhwaShelf\.|manhwa\.|shelf[._])/.test(k);
  const S=Storage.prototype,get=S.getItem,set=S.setItem,del=S.removeItem;
  const first=get.call(localStorage,DONE)!=='1';
  let copyError=null;

  if(first) try {
    for(const k of Object.keys(localStorage)) {
      // not copied: cloud sign-in (both apps would sync into one online library) and the unused pre-database library
      if(!ours(k)||k.startsWith('shelf.cloud.')||k==='manhwaShelf.v1'||k==='manhwaShelf.v1.c') continue;
      if(get.call(localStorage,P+k)===null) set.call(localStorage,P+k,get.call(localStorage,k));
    }
  } catch(e) { copyError=e }

  // from here on, this app reads and writes only its own names
  const name=(store,k) => store===localStorage&&ours(String(k))? P+k:k;
  S.getItem=function(k) { return get.call(this,name(this,k)) };
  S.setItem=function(k,v) { return set.call(this,name(this,k),v) };
  S.removeItem=function(k) { return del.call(this,name(this,k)) };

  const open=n => new Promise((ok,no) => {
    const r=indexedDB.open(n,1);
    r.onupgradeneeded=() => r.result.createObjectStore('d');
    r.onsuccess=() => ok(r.result);
    r.onerror=() => no(r.error);
  });
  const done=t => new Promise((ok,no) => { t.oncomplete=ok; t.onerror=t.onabort=() => no(t.error) });

  window.CT_DB=(async () => {
    if(copyError) throw copyError;
    const db=await open(NEW_DB);
    if(!first) return db;
    const old=await open(OLD_DB);
    const read=old.transaction('d','readonly'),st=read.objectStore('d'),keys=st.getAllKeys(),vals=st.getAll();
    await done(read);
    old.close();
    const write=db.transaction('d','readwrite'),to=write.objectStore('d');
    // The localStorage marker can disappear while IndexedDB survives.
    // Inspect the destination inside the same transaction as the copy, so
    // two tabs cannot both import a stale snapshot over an active library.
    const existing=to.getAllKeys();
    existing.onsuccess=() => {
      const present=new Set(existing.result);
      if(present.has('data/users/me/shelf')) return;
      for(const [i,k] of keys.result.entries()) {
        if(!present.has(k)) to.put(vals.result[i],k);
      }
    };
    await done(write); // only mark a fully committed migration
    set.call(localStorage,DONE,'1');
    return db;
  })();
  // fail closed: if the copy fails, nothing can be saved, and nothing shared is touched
  window.CT_DB.catch(e => {
    console.error('Could not set up separate storage',e);
    addEventListener('DOMContentLoaded',() => {
      const d=document.createElement('div');
      d.setAttribute('role','alert');
      d.style.cssText='position:fixed;left:12px;right:12px;bottom:12px;z-index:100000;padding:14px;border-radius:12px;background:#7f1d1d;color:#fff;font:14px system-ui';
      d.textContent='Couldn’t copy your library into Clean Tracker. Your original data is unchanged. Free some space, close other tabs and reload.';
      document.body.append(d);
    });
  });
})();
