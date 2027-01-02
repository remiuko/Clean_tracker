/* Find on AniList: adds a title, or picks one to copy its genres from. */
(() => {
const dlg=$('#al_dlg'),res=$('#al_res'),M={ RELEASING: 'Ongoing',HIATUS: 'Hiatus',FINISHED: 'Completed',CANCELLED: 'Cancelled' };
let found=[],gm=null;
/** Open the AniList search to pick a match for one title; only its genres are handed back, nothing is added to the library. */
window.alGenres=(title,cb) => {
  gm=cb;
  dlg.querySelector('h3').textContent='Get genres from AniList';
  res.innerHTML='<p>Pick the matching title. Only its genres are used. Your cover and everything else stay as they are.</p>';
  $('#al_q').value=title||'';
  dlg.showModal();
  if(String(title||'').trim()) $('#al_f').requestSubmit(); else if(!matchMedia('(pointer:coarse)').matches) $('#al_q').focus()
};
$('#f').addEventListener('click',e => {
  if(!e.target.closest('#f_ag')) return;
  const f=$('#f');
  window.alGenres(f.elements.title.value,x => {
    const gi=f.elements.genre,n=$('#f_agn'),cur=String(gi.value).split(',').map(t => t.trim()).filter(Boolean),all=x.genres||[],add=all.filter(g => !cur.some(c => c.toLowerCase()===g.toLowerCase()));
    gi.value=[...cur,...add].join(', ');
    if(f.elements.al&&!(+f.elements.al.value>0)&&!list.some((t,i) => +t.al===x.id&&i!==editing)) f.elements.al.value=x.id;
    n.textContent=!all.length? 'AniList has no genres listed for that title.':add.length? 'Added '+add.join(', ')+'. Press Save title to keep it.':'This title already has all of AniList’s genres.'
  })
});
$('#al_manual').onclick=()=>{
  if(gm||!ready)return;
  const title=$('#al_q').value.trim();
  dlg.close();
  window.openManualAdd(title);
};
dlg.addEventListener('close',()=>{gm=null});
$('#al_b').onclick=() => { gm=null; dlg.querySelector('h3').textContent='Find on AniList'; res.innerHTML='<p>Pick a result to add it with its cover, genres and chapter count.</p>'; dlg.showModal(); if(!matchMedia('(pointer:coarse)').matches) $('#al_q').focus() };
dlg.addEventListener('click',e => { if(e.target===dlg||e.target.closest('[data-alx]')) dlg.close() });
$('#al_f').onsubmit=async e => {
  e.preventDefault();
  const q=$('#al_q').value.trim();
  if(!q) return;
  res.innerHTML='<p>Searching…</p>';
  try {
    const r=await fetch('https://graphql.anilist.co',{ method: 'POST',headers: { 'Content-Type': 'application/json',Accept: 'application/json' },body: JSON.stringify({ query: 'query($s:String){Page(perPage:8){media(search:$s,type:MANGA,sort:SEARCH_MATCH){id status chapters format countryOfOrigin genres description(asHtml:false) title{romaji english} coverImage{large medium}}}}',variables: { s: q } }) });
    if(!r.ok) throw new Error('AniList replied '+r.status);
    found=(await r.json()).data.Page.media
  } catch(x) {
    res.innerHTML='<p>Couldn’t reach AniList ('+esc((x&&x.message)||'request blocked')+'). If you’re in the preview inside Claude, open your own website address in Safari and try again there.</p>';
    return
  }
  res.innerHTML=found.length? found.map((x,i) => { const t=x.title.english||x.title.romaji,have=list.some(m => +m.al===x.id);
    return `<button class="alr" data-i="${i}">${x.coverImage.medium? `<img src="${esc(x.coverImage.medium)}" alt="" loading="lazy">`:'<i></i>'}<span><b>${esc(t)}</b><small>${esc([M[x.status]||'',x.chapters? x.chapters+' ch':'',(x.genres||[]).slice(0,3).join(', ')].filter(Boolean).join(' · '))}</small>${have&&!gm? '<br><em>Already in your library</em>':''}</span></button>` }).join(''):'<p>No matches. Try another spelling.</p>'
};
res.onclick=async e => {
  const b=e.target.closest('[data-i]');
  if(!b||!ready) return;
  const x=found[+b.dataset.i],t=x.title.english||x.title.romaji;
  if(gm) { const f=gm; gm=null; dlg.close(); f(x); return }
  if(list.some(m => +m.al===x.id)) { $('#note').textContent=t+' is already in your library.'; dlg.close(); return }
  b.disabled=true;
  const now=Date.now(),fin=x.status==='FINISHED'&&x.chapters>0,m=clean({ title: t,al: x.id,mediaType:aniMediaType(x),genre: (x.genres||[]).join(', '),status: 'Backlog',rel: M[x.status]||'',latest: fin? x.chapters:'',total: fin? x.chapters:'',read: 0,desc: plain(x.description),added: now,updated: now });
  let cv=false;
  try {
    const bl=await (await fetch(x.coverImage.large)).blob(),d=await new Promise((ok,no) => { const f=new FileReader(); f.onload=() => ok(f.result); f.onerror=no; f.readAsDataURL(bl) }),k='c'+now.toString(36)+Math.random().toString(36).slice(2,6);
    await putCover(k,d); m.cover=k; cv=true
  } catch(_) { }
  addTitle(m);
  save();
  $('#note').textContent='Added '+t+(cv? '.':' without a cover (it couldn’t be downloaded).');
  dlg.close()
};
})();
