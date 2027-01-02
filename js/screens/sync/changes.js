/* Notes when each detail was changed on this device, and whether the person or AniList did it.
   Sync needs that to keep the newest edit. Nothing is noted while sync is off. */
const syncChanges=(() => {
const PATH='data/users/me/sync-changes';
let on=false,rows=new Map(),ids='',lists=new Map(),queue=Promise.resolve();
const listeners=[];

/** Adds to the saved notes in one transaction, so open tabs do not overwrite each other's. */
function update(change) {
  queue=queue.then(() => run('readwrite',o => {
    const q=o.get(PATH);
    q.onsuccess=() => o.put(change(q.result||{ when: {},order: 0 }),PATH);
    return q
  })).catch(e => console.warn('Could not note when this changed',e));
  return queue
}
function note(changed,auto,order) {
  const now=Date.now();
  if(changed.length||order) update(saved => {
    for(const [id,field] of changed) {
      const fields=saved.when[id]??={};
      fields[field]=[now,auto? fields[field]?.[1]||0:now]
    }
    if(order) saved.order=now;
    return saved
  });
  listeners.forEach(run => run())
}

function lookAtTitles(next) {
  rows=new Map(list.map((m,i) => [m.id,next[i]]));
  ids=list.map(m => m.id)
}
/** The shared lists as text, per item, so an edit to one is told apart from the others. */
const listItems=() => new Map([...sharedData].filter(([kind]) => !SYNC_LOGS.has(kind)).flatMap(([kind,part]) => {
  const value=part.read(),key=SYNCED_LISTS[kind];
  return key? value.map(item => [kind+'/'+key(item),JSON.stringify(item)]):[[kind,JSON.stringify(value)]]
}));

addEventListener('shelf-change',({ detail: { rows: next,auto } }) => {
  if(!on) return;
  const changed=[];
  let same=true;
  list.forEach((m,i) => {
    const before=rows.get(m.id);
    if(before===next[i]) return;
    same=false;
    if(!before) return;
    const a=JSON.parse(before),b=JSON.parse(next[i]);
    for(const k of Object.keys(b)) if(k!=='updated'&&JSON.stringify(a[k])!==JSON.stringify(b[k])) changed.push([m.id,k])
  });
  const before=ids,had=rows;
  lookAtTitles(next);
  const now=new Set(ids),kept=before.filter(id => now.has(id)),order=ids.filter(id => had.has(id)).join()!==kept.join();
  if(!same||order||before.length!==ids.length) note(changed,auto,order)
});
// Changes from another tab were noted there.
addEventListener('shelf-library-merged',() => { if(on) lookAtTitles(list.map(m => JSON.stringify(m))) });

/** Trackers, collections, views, duels and the rest save themselves, so they are compared after each tap or edit. */
function lookAtLists() {
  if(!on) return;
  const next=listItems(),changed=[...new Set([...next.keys(),...lists.keys()])].filter(k => next.get(k)!==lists.get(k));
  lists=next;
  if(changed.length) note(changed.map(k => [k,'*']),false,false)
}
let timer;
for(const event of ['click','change']) document.addEventListener(event,() => { if(on) { clearTimeout(timer); timer=setTimeout(lookAtLists,800) } },true);

return {
  /** Starts or stops noting, from how things are now. */
  watch(yes) {
    on=yes;
    if(on) { lookAtTitles(list.map(m => JSON.stringify(m))); lists=listItems() }
  },
  onChange: run => listeners.push(run),
  lookAtLists,
  /** What was noted so far. */
  async read() { await queue; return await run('readonly',o => o.get(PATH))||{ when: {},order: 0 } },
  /** Forgets notes that have been sent. Anything changed since then stays. */
  sent: notes => update(saved => {
    for(const [id,fields] of Object.entries(notes.when)) {
      for(const [k,at] of Object.entries(fields)) if(saved.when[id]?.[k]?.[0]===at[0]) delete saved.when[id][k];
      if(saved.when[id]&&!Object.keys(saved.when[id]).length) delete saved.when[id]
    }
    if(saved.order===notes.order) saved.order=0;
    return saved
  }),
  clear: () => update(() => ({ when: {},order: 0 }))
}
})();
