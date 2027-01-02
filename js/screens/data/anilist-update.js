/* Update from AniList: links titles, then fills blanks. One undo restores everything. */
(() => {
const au=$('#au_dlg'),body=$('#au_body'),foot=$('#au_foot');
const AM={ RELEASING: 'Ongoing',HIATUS: 'Hiatus',FINISHED: 'Completed',CANCELLED: 'Cancelled' },CO={ KR: 'Korea',JP: 'Japan',CN: 'China',TW: 'Taiwan' };
const AF='id status chapters format countryOfOrigin genres description(asHtml:false) startDate{year} title{romaji english native} synonyms coverImage{large medium}';
const nrm=s => String(s||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/&/g,' and ').replace(/[^\p{L}\p{N}]+/gu,'');
const unb=s => String(s||'').replace(/\s*[(\[][^)\]]*[)\]]\s*/g,' ').trim();
const nm=x => x.title.english||x.title.romaji||x.title.native||'Untitled';
const names=x => [x.title.romaji,x.title.english,x.title.native,...(x.synonyms||[])].map(nrm).filter(Boolean);
const meta=x => [CO[x.countryOfOrigin]||x.countryOfOrigin||'',x.format&&x.format!=='MANGA'? x.format.replace('_',' ').toLowerCase():'',x.startDate&&x.startDate.year||'',x.chapters? x.chapters+' ch':'',AM[x.status]||''].filter(Boolean).join(' · ');
const gk=a => [...a].map(t => String(t).trim().toLowerCase()).sort().join('|');
const blank=v => v===''||v==null;
const sleep=ms => new Promise(r => setTimeout(r,ms));
const plu=(n,w) => n+' '+w+(n===1? '':'s');
let S=null,stop=false,SCOPE=null,GONLY=false;

const prog=(t,v) => { const a=$('#au_pt'),b=$('#au_pb'); if(a) a.textContent=t; if(b&&v!=null) b.value=v };
async function gql(query,variables) {
  for(let t=0;;t++) {
    if(stop) throw new Error('cancelled');
    const r=await fetch('https://graphql.anilist.co',{ method: 'POST',headers: { 'Content-Type': 'application/json',Accept: 'application/json' },body: JSON.stringify({ query,variables }) });
    if(r.status===429&&t<4) {
      const w=Math.min(70,Math.max(5,+r.headers.get('Retry-After')||30));
      for(let n=w;n>0;n--) { if(stop) throw new Error('cancelled'); prog('AniList asked us to slow down. Continuing in '+n+'s…'); await sleep(1000) }
      continue
    }
    if(!r.ok) throw new Error('AniList replied '+r.status);
    const j=await r.json();
    if(!j.data) throw new Error((j.errors&&j.errors[0]&&j.errors[0].message)||'AniList returned no data');
    return j.data
  }
}

/** What AniList could add to one title. Only ever fills blanks, except genres when the refresh option is on. */
function diff(m,x,rf) {
  const d={},g=x.genres||[],have=GS(m);
  const type=aniMediaType(x);
  if(type&&type!==m.mediaType)d.mediaType=type;
  if(g.length) {
    if(!have.length) d.genre=g.join(', ');
    else if(rf&&gk(g)!==gk(have)) { d.genre=g.join(', '); d.gr=1 }
  }
  const ds=plain(x.description);
  if(!String(m.desc||'').trim()&&ds) d.desc=ds;
  if(!m.rel&&AM[x.status]) d.rel=AM[x.status];
  const ch=+x.chapters>0? +x.chapters:0;
  if(ch) {
    if(blank(m.latest)) d.latest=ch;
    if(blank(m.total)&&x.status==='FINISHED') d.total=ch
  }
  if(!m.cover&&x.coverImage&&x.coverImage.large) d.cover=x.coverImage.large;
  if(GONLY) return d.genre? { genre: d.genre,gr: d.gr }:{};
  return d
}
const needs=m => !m.mediaType||!GS(m).length||!m.cover||!String(m.desc||'').trim()||!m.rel||blank(m.latest)||(blank(m.total)&&m.rel!=='Ongoing');

function busy(t) {
  body.innerHTML=`<p id="au_pt">${esc(t)}</p><progress id="au_pb" max="100" value="0"></progress>`;
  foot.innerHTML='<button data-au="stop">Cancel</button>'
}
function intro(msg) {
  stop=false;
  if(GONLY) {
    const n=SCOPE.size;
    body.innerHTML=`<p>Finds ${n===1? 'the selected title':'the '+n+' selected titles'} on AniList and adds their genres. Covers, scores, progress and everything else are left exactly as they are, so your own covers are safe.</p><p>Titles that already have genres are skipped. You review every match before anything changes, and you can undo it afterwards.</p><label class="aur"><input type="checkbox" id="au_rf"><span><b>Also refresh genres on titles that already have them</b><small>Replaces the genre list with AniList’s. Off by default.</small></span></label>${msg? `<p class="aur2">${esc(msg)}</p>`:''}`;
    foot.innerHTML='<button data-au="close">Close</button><button class="main" data-au="scan">Search AniList</button>';
    return
  }
  const un=list.filter(m => !(+m.al>0)).length,ln=list.length-un;
  body.innerHTML=`<p>Links titles that aren’t on AniList yet, then fills in whatever is blank: type, genres, cover, description, release status and chapter count.</p><p>You review everything before anything changes. Scores, reviews, progress, your reading status and anything you’ve typed are never overwritten, and you can undo the whole update afterwards.</p><label class="aur"><input type="checkbox" id="au_rf"><span><b>Also refresh genres on titles that already have them</b><small>Replaces the genre list with AniList’s. Off by default.</small></span></label><small>${un} not linked · ${ln} linked</small>${msg? `<p class="aur2">${esc(msg)}</p>`:''}`;
  foot.innerHTML='<button data-au="close">Close</button><button class="main" data-au="scan">Scan library</button>'
}

async function scan() {
  const rf=!!($('#au_rf')&&$('#au_rf').checked);
  stop=false;
  S={ rf,u: [],lk: [],taken: new Map(list.filter(m => +m.al>0).map(m => [+m.al,m])) };
  busy('Searching AniList…');
  try {
    const inS=m => !SCOPE||SCOPE.has(m),un=list.filter(m => inS(m)&&!(+m.al>0)&&String(m.title||'').trim()&&(!GONLY||rf||!GS(m).length)),ln=list.filter(m => inS(m)&&+m.al>0&&(GONLY? (rf||!GS(m).length):(rf||needs(m))));
    const steps=Math.ceil(un.length/5)+Math.ceil(ln.length/50)||1;
    let done=0;
    for(let i=0;i<un.length;i+=5) {
      const ch=un.slice(i,i+5);
      prog(`Searching titles ${Math.min(i+5,un.length)} of ${un.length}…`,done/steps*100);
      const q='query('+ch.map((_,j) => `$s${j}:String`).join(',')+'){'+ch.map((_,j) => `q${j}:Page(perPage:5){media(search:$s${j},type:MANGA,sort:SEARCH_MATCH){${AF}}}`).join(' ')+'}',v={};
      ch.forEach((m,j) => v['s'+j]=unb(m.title)||String(m.title));
      const data=await gql(q,v);
      ch.forEach((m,j) => {
        let cs=(data['q'+j]&&data['q'+j].media)||[];
        const vr=[nrm(m.title),nrm(unb(m.title))].filter(Boolean),ex=cs.filter(x => names(x).some(n => vr.includes(n)));
        cs=[...ex,...cs.filter(x => !ex.includes(x))];
        S.u.push({ m,cs,ex: ex.length,pick: -1,on: true,auto: false })
      });
      done++;
      await sleep(1100)
    }
    // Only a single, exact, non-novel match that nothing else claims is linked without asking.
    S.u.forEach(it => { const x=it.cs[0]; it.auto=!!x&&it.ex===1&&x.format!=='NOVEL'&&!S.taken.has(x.id) });
    const cnt={};
    S.u.filter(it => it.auto).forEach(it => cnt[it.cs[0].id]=(cnt[it.cs[0].id]||0)+1);
    S.u.forEach(it => { if(it.auto&&cnt[it.cs[0].id]>1) it.auto=false; if(it.auto) it.pick=0 });
    const by={};
    for(let i=0;i<ln.length;i+=50) {
      prog(`Checking linked titles ${Math.min(i+50,ln.length)} of ${ln.length}…`,done/steps*100);
      const data=await gql(`query($ids:[Int]){Page(perPage:50){media(id_in:$ids,type:MANGA){${AF}}}}`,{ ids: ln.slice(i,i+50).map(m => +m.al) });
      data.Page.media.forEach(x => by[x.id]=x);
      done++;
      await sleep(1100)
    }
    S.lk=ln.map(m => ({ m,x: by[+m.al] })).filter(r => r.x)
  } catch(e) {
    if(!au.open) return;
    intro(e&&e.message==='cancelled'? 'Cancelled. Nothing was changed.':'Couldn’t reach AniList ('+((e&&e.message)||'request blocked')+'), so nothing was changed. If you’re in the preview inside Claude, open your own website address in Safari and try again there.');
    return
  }
  review()
}

const why=it => {
  const x=it.cs[0];
  if(it.ex>1) return 'Several AniList entries share this name.';
  if(it.ex===1) return S.taken.has(x.id)? 'The exact match is already linked to “'+S.taken.get(x.id).title+'”.':x.format==='NOVEL'? 'The exact match is a novel.':'Another title in your library matches the same entry.';
  return 'No exact name match, so these are the closest results.'
};
const thumb=x => x.coverImage&&x.coverImage.medium? `<img src="${esc(x.coverImage.medium)}" alt="" loading="lazy">`:'<i></i>';
const cand=(x,k,i) => { const t=S.taken.get(x.id); return `<label class="alr"><input type="radio" name="p${k}" value="${i}">${thumb(x)}<span><b>${esc(nm(x))}</b><small>${esc(meta(x))}</small>${t? `<br><em>Already linked to ${esc(t.title)}</em>`:''}</span></label>` };

function review() {
  const all=S.u.map((it,k) => [it,k]),conf=all.filter(([it]) => !it.auto&&it.cs.length),auto=all.filter(([it]) => it.auto),none=S.u.filter(it => !it.cs.length);
  let h='<div id="au_sum" class="aum"></div>';
  if(conf.length) h+=`<h4>Confirm these matches (${conf.length})</h4><p>Nothing is linked unless you pick it.</p>`+conf.map(([it,k]) => `<div class="aug"><div class="aun">${esc(it.m.title)}<small>${esc(why(it))}</small></div>${it.cs.slice(0,5).map((x,i) => cand(x,k,i)).join('')}<label class="alr aus"><input type="radio" name="p${k}" value="-1" checked><span><b>Don’t link</b></span></label></div>`).join('');
  if(auto.length) h+=`<details><summary>Linked automatically by exact name (${auto.length})</summary><div>${auto.map(([it,k]) => `<label class="alr"><input type="checkbox" data-a="${k}" checked>${thumb(it.cs[0])}<span><b>${esc(it.m.title)}</b><small>→ ${esc(nm(it.cs[0]))}${meta(it.cs[0])? ' · '+esc(meta(it.cs[0])):''}</small></span></label>`).join('')}</div></details>`;
  if(none.length) h+=`<details><summary>No match found (${none.length})</summary><div>${none.map(it => `<small>${esc(it.m.title)}</small>`).join('')}</div></details>`;
  body.innerHTML=h;
  foot.innerHTML='<button data-au="intro">Back</button><button class="main" id="au_ap" data-au="apply">Apply</button>';
  sum()
}

function plan() {
  const R=[];
  S.u.forEach(it => { if(it.pick>=0&&it.on!==false) R.push({ m: it.m,x: it.cs[it.pick],link: true }) });
  S.lk.forEach(r => R.push({ m: r.m,x: r.x,link: false }));
  return R
}
function sum() {
  const c={ link: 0,types: 0,genre: 0,gr: 0,desc: 0,rel: 0,ch: 0,cover: 0 },ti=new Set();
  plan().forEach(r => {
    const d=diff(r.m,r.x,S.rf);
    let n=r.link? 1:0;
    if(r.link) c.link++;
    if(d.mediaType) { c.types++; n=1 }
    if(d.genre) { d.gr? c.gr++:c.genre++; n=1 }
    if(d.desc) { c.desc++; n=1 }
    if(d.rel) { c.rel++; n=1 }
    if(d.latest!==undefined||d.total!==undefined) { c.ch++; n=1 }
    if(d.cover) { c.cover++; n=1 }
    if(n) ti.add(r.m)
  });
  const parts=[c.types&&plu(c.types,"title type"),c.link&&`link ${plu(c.link,'title')}`,c.genre&&`add genres to ${c.genre}`,c.gr&&`refresh genres on ${c.gr}`,c.cover&&`add ${plu(c.cover,'cover')}`,c.desc&&`add ${plu(c.desc,'description')}`,c.rel&&`set release status on ${c.rel}`,c.ch&&`add chapter counts to ${c.ch}`].filter(Boolean);
  $('#au_sum').innerHTML=ti.size? `<b>${plu(ti.size,'title')} will change</b><small>${esc(parts.join(' · '))}</small>`:'<b>Nothing to change yet</b><small>Everything that can be filled is already filled.</small>';
  const b=$('#au_ap');
  if(b) { b.disabled=!ti.size; b.textContent=ti.size? 'Apply to '+plu(ti.size,'title'):'Apply' }
  return ti.size
}

async function apply() {
  stop=false;
  const R=plan(),need=R.filter(r => diff(r.m,r.x,S.rf).cover),got=new Map();
  busy('Downloading covers…');
  let bad=0,ix=0,fin=0;
  await Promise.all([0,1,2].map(async () => {
    while(!stop&&ix<need.length) {
      const r=need[ix++];
      try {
        const res=await fetch(r.x.coverImage.large);
        if(!res.ok) throw 0;
        got.set(r.m,await shrink(await res.blob()))
      } catch(_) { bad++ }
      fin++;
      prog(`Downloading covers… ${fin} of ${need.length}`,fin/need.length*100)
    }
  }));
  if(!au.open) return;
  if(stop) { intro('Cancelled. Nothing was changed.'); return }
  // Everything below changes the library, so snapshot it first. Undo restores this exact snapshot.
  const before=JSON.stringify(list),c={ link: 0,types: 0,genre: 0,gr: 0,cover: 0,desc: 0,rel: 0,ch: 0 },ti=new Set(),keys=[];
  for(const r of R) {
    const m=r.m,d=diff(m,r.x,S.rf);
    if(r.link&&!(+m.al>0)) { m.al=r.x.id; c.link++; ti.add(m) }
    if(d.mediaType) { m.mediaType=d.mediaType; c.types++; ti.add(m) }
    if(d.genre) { m.genre=d.genre; d.gr? c.gr++:c.genre++; ti.add(m) }
    if(d.desc) { m.desc=d.desc; c.desc++; ti.add(m) }
    if(d.rel) { m.rel=d.rel; c.rel++; ti.add(m) }
    if(d.latest!==undefined||d.total!==undefined) {
      if(d.latest!==undefined) m.latest=d.latest;
      if(d.total!==undefined) m.total=d.total;
      c.ch++; ti.add(m)
    }
    if(d.cover&&got.has(m)) {
      const k='c'+Date.now().toString(36)+Math.random().toString(36).slice(2,7);
      await putCover(k,got.get(m));
      if(!m.cover) { m.cover=k; keys.push(k); c.cover++; ti.add(m) }
    }
  }
  if(!ti.size) { intro('Nothing needed changing.'); return }
  const parts=[c.types&&plu(c.types,"title type"),c.link&&`${c.link} linked`,c.genre&&`${plu(c.genre,'genre list')} filled`,c.gr&&`${plu(c.gr,'genre list')} refreshed`,c.cover&&plu(c.cover,'cover'),c.desc&&plu(c.desc,'description'),c.rel&&`${c.rel} status${c.rel===1? '':'es'}`,c.ch&&plu(c.ch,'chapter count')].filter(Boolean);
  const msg=`Updated ${plu(ti.size,'title')} from AniList: ${parts.join(', ')}.`+(bad? ` ${plu(bad,'cover')} couldn’t be downloaded.`:'');
  save({ auto: true });
  au.close();
  if(/^#me\//.test(location.hash)) location.hash='';
  // Undo also drops the covers this run added, so they don't linger unused.
  window.shelfUndo(0,msg,before,() => {
    removePictures([...new Set([...Object.keys(covers),...coverKeys])].filter(x => keys.some(k => x===k||x.startsWith(k+'_th'))))
  });
  setTimeout(() => { try { $('#ud').scrollIntoView({ behavior: 'smooth',block: 'nearest' }) } catch(_) { } },100)
}

body.addEventListener('change',e => {
  const t=e.target;
  if(!S) return;
  if(t.type==='radio'&&/^p\d+$/.test(t.name)) S.u[+t.name.slice(1)].pick=+t.value;
  else if(t.dataset.a!==undefined) S.u[+t.dataset.a].on=t.checked;
  else return;
  sum()
});
au.addEventListener('click',e => {
  if(e.target===au||e.target.closest('[data-aux]')) { au.close(); return }
  const a=e.target.closest('[data-au]')?.dataset.au;
  if(!a) return;
  if(a==='close') au.close();
  else if(a==='intro') intro();
  else if(a==='scan') scan();
  else if(a==='apply') { if(sum()) apply() }
  else if(a==='stop') { stop=true; intro('Cancelled. Nothing was changed.') }
});
au.addEventListener('close',() => { stop=true });
window.shelfAlg=ms => {
  if(!ready) { $('#note').textContent='Still loading, so try again in a moment.'; return }
  SCOPE=new Set(ms);
  GONLY=true;
  intro();
  au.showModal()
};
window.shelfAlu=() => {
  if(!ready) { $('#note').textContent='Still loading, so try again in a moment.'; return }
  SCOPE=null;
  GONLY=false;
  intro();
  au.showModal()
};
})();
