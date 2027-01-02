/* Activity history: notes which titles were read, moved, added and reviewed, and when. activity.js shows it.
   An entry holds id, t (time), m (title id), n (title name) and k, its kind:
     read: chapters a to b. Reading more of the title that day extends the entry. status: moved from a to b. added. review: b, its rating. */
(() => {
const KEY_='shelf.activity',BULK=20;   // changing more titles than this at once is tidying up or an import
const day=t => new Date(t).toDateString();
const read=() => { try { const log=JSON.parse(localStorage.getItem(KEY_)); return Array.isArray(log)? log:[] } catch(_) { return [] } };
const write=log => localStorage.setItem(KEY_,JSON.stringify(tidyLog(log)));
shareData('activity',{ keys: [KEY_],read,write });

let count=0;      // keeps entries from the same moment in order
let rows=null;   // each title as it was last seen, as text
const look=now => { rows=new Map(list.map((m,i) => [m.id,now[i]])) };
const lookAgain=() => look(list.map(m => JSON.stringify(m)));
addEventListener('shelf-draw',function begin() {
  if(!ready) return;
  removeEventListener('shelf-draw',begin);
  lookAgain()
});
// What arrives from another tab or device was noted there.
addEventListener('shelf-library-merged',() => { if(rows) lookAgain() });

/** Adds one title's change to the log. */
function note(log,before,m,now) {
  const add=(k,more) => log.push({ id: now.toString(36)+(1000+count++%1000)+Math.random().toString(36).slice(2,7),t: now,m: m.id,n: m.title,k,...more });
  if(!before) {
    // Titles that come back, by undo or from sync, were added earlier.
    if(now-m.added<60000) add('added');
    return
  }
  const a=+before.read||0,b=+m.read||0;
  if(a!==b) {
    const at=log.findLastIndex(e => e.m===m.id&&e.k==='read'&&day(e.t)===day(now));
    if(at>=0) {
      const [entry]=log.splice(at,1);
      if(b>entry.a) log.push({ ...entry,t: now,n: m.title,b })
    } else if(b>a&&b-a<=200) add('read',{ a,b })
  }
  if(before.status!==m.status) add('status',{ a: before.status,b: m.status });
  const known=new Set((before.reviews||[]).map(r => r.id)),review=m.reviews.find(r => !known.has(r.id));
  if(review&&m.reviews.length>known.size) add('review',{ b: avg(review) })
}
addEventListener('shelf-change',({ detail: { rows: next,auto,reading } }) => {
  if(!rows) return;
  const had=rows,changed=list.filter((m,i) => had.get(m.id)!==next[i]);
  look(next);
  if(auto||!reading||!changed.length||changed.length>BULK) return;
  const before=read(),log=[...before],now=Date.now();
  for(const m of changed) note(log,had.has(m.id)&&JSON.parse(had.get(m.id)),m,now);
  if(JSON.stringify(log)!==JSON.stringify(before)) try { write(log) } catch(e) { console.warn('Could not note this activity',e) }
});
})();
