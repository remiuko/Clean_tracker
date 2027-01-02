/* Collections of titles. Each holds title IDs. Entries saved before IDs, or not in the library, are names. */
const COLLECTIONS=(() => {
const all=()=>{try{return JSON.parse(PREFS.get('cols','[]'))}catch(e){return[]}},save=c=>PREFS.put('cols',JSON.stringify(c));
const title=t=>list.find(m=>m.id===t)||list.find(m=>m.title===t);
addEventListener('shelf-ids-added',()=>save(all().map(c=>({...c,t:c.t.map(t=>title(t)?.id||t)}))));
/** The body of the Collections page. */
const page=()=>'<h2>Collections</h2><button type="button" class="main" data-new>New collection</button>'+all().map((c,i)=>`<div class="rowc"><b>${esc(c.n)}</b> <button type="button" data-del="${i}">Delete</button><br><select data-add="${i}" aria-label="Add title to ${esc(c.n)}"><option value="">Add a title…</option>${list.filter(m=>!c.t.includes(m.id)).map(m=>`<option value="${esc(m.id)}">${esc(m.title)}</option>`).join('')}</select>${c.t.map(t=>{const m=title(t);return m?`<p><a href="${titleLink(m)}">${esc(m.title)}</a> <button type="button" data-rm="${i}" data-t="${esc(t)}" aria-label="Remove ${esc(m.title)}">×</button></p>`:''}).join('')}</div>`).join('');
function create(name){save([...all(),{n:name,t:[]}])}
function remove(i){const c=all();c.splice(i,1);save(c)}
function addTitle(i,id){const c=all();c[i].t.push(id);save(c)}
function removeTitle(i,id){const c=all();c[i].t=c[i].t.filter(x=>x!==id);save(c)}
shareData('collections',{keys:['shelf.ui.cols'],read:all,write:save});
return {all,page,create,remove,addTitle,removeTitle}
})();
