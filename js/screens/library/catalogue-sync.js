/* Sync button. AniList gives status, type, genres, descriptions and covers. MangaUpdates gives the latest
   English chapter of ongoing titles, through the Azure service because it refuses browsers.
   MangaBaka turns AniList ids into MangaUpdates ids. Both ask to be credited, see credit(). */
const CHAPTER_API='https://cleantracker-fu-ambhdvc9dpg9atef.uksouth-01.azurewebsites.net/api/chapters?ids=';
const MATCHES=KEY+'.chapter-ids',MATCH_RETRY=30*864e5;
const RELEASES=KEY+'.releases';

/** Runs job over items, a few at a time. A job that returns false stops the rest. */
async function inParallel(items,width,job) {
  let next=0,stop=false;
  await Promise.all(Array.from({ length: Math.min(width,items.length) },async () => {
    while(!stop&&next<items.length) if(await job(items[next++])===false) stop=true
  }))
}

const chunks=(items,size) => Array.from({ length: Math.ceil(items.length/size) },(_,i) => items.slice(i*size,i*size+size));
const needsDetails=m => !m.desc||!m.cover||!GS(m).length;

/** Asks AniList about linked titles, 50 at a time. Long fields are only requested for titles missing them. */
async function aniListDetails(items) {
  const found={},errors=[];
  const ask=async ({ part,full }) => {
    try {
      const r=await fetch('https://graphql.anilist.co',{
        method: 'POST',headers: { 'Content-Type': 'application/json',Accept: 'application/json' },signal: AbortSignal.timeout(20000),
        body: JSON.stringify({ query: 'query($ids:[Int]){Page(perPage:50){media(id_in:$ids,type:MANGA){id status chapters format countryOfOrigin'+(full? ' genres description(asHtml:false) coverImage{large}':'')+'}}}',variables: { ids: part } })
      });
      if(!r.ok) throw new Error('AniList replied '+r.status);
      (await r.json()).data.Page.media.forEach(x => found[x.id]=x)
    } catch(e) { errors.push(e) }
  };
  const ids=full => [...new Set(items.filter(m => needsDetails(m)===full).map(m => +m.al))];
  const full=ids(true),light=ids(false).filter(id => !full.includes(id));
  await inParallel([...chunks(light,50).map(part => ({ part,full: false })),...chunks(full,50).map(part => ({ part,full: true }))],3,ask);
  return { found,errors }
}

function savedMatches() {
  try { return JSON.parse(localStorage.getItem(MATCHES))||{} } catch(_) { return {} }
}

/** Finds MangaUpdates ids. Matches are remembered on this device; misses are tried again after 30 days. */
async function matchChapterIds(items) {
  const saved=savedMatches(),now=Date.now(),todo=[...new Set(items.map(m => +m.al))].filter(al => {
    const was=saved[al];
    return !(typeof was==='string'||was>now-MATCH_RETRY)
  });
  let failed=false;
  await inParallel(todo,3,async al => {
    const started=Date.now();
    try {
      const r=await fetch('https://api.mangabaka.org/v1/source/anilist/'+al,{ signal: AbortSignal.timeout(15000) });
      if(r.status===404) saved[al]=now;
      else if(!r.ok) throw new Error('MangaBaka replied '+r.status);
      else {
        const s=((await r.json()).data.series||[])[0],id=s&&s.source&&s.source.manga_updates&&s.source.manga_updates.id;
        saved[al]=/^[0-9a-z]{4,8}$/.test(id||'')? id:now
      }
    } catch(_) { failed=true; return false }
    // MangaBaka allows 180 requests a minute.
    await new Promise(done => setTimeout(done,Math.max(0,1050-(Date.now()-started))))
  });
  if(todo.length) try { localStorage.setItem(MATCHES,JSON.stringify(saved)) } catch(_) { }
  return { ids: saved,failed }
}

/** The days new chapters came out: AniList id to [date, first chapter, last chapter], oldest first. Kept on this device only. */
function savedReleases() {
  try { return JSON.parse(localStorage.getItem(RELEASES))||{} } catch(_) { return {} }
}

/** Remembers the release days just found, and forgets titles that left the library. */
function keepReleases(found) {
  if(!Object.keys(found).length) return;
  const linked=new Set(list.map(m => String(m.al)));
  const all=Object.entries({ ...savedReleases(),...found }).filter(([al]) => linked.has(al));
  try { localStorage.setItem(RELEASES,JSON.stringify(Object.fromEntries(all))) } catch(_) { }
}

/** Raises `latest` to the newest English chapter. Never lowers it, so a number typed by hand is kept. */
async function syncChapters(items,progress) {
  const { ids,failed }=await matchChapterIds(items),byId=new Map();
  items.forEach(m => {
    const id=ids[m.al];
    if(typeof id==='string') byId.set(id,[...(byId.get(id)||[]),m])
  });
  const out={ raised: 0,found: 0,failed },releases={};
  let done=0;
  await inParallel(chunks([...byId.keys()],5),2,async part => {
    try {
      const r=await fetch(CHAPTER_API+part.join(','),{ signal: AbortSignal.timeout(60000) });
      if(!r.ok) throw new Error('Chapter service replied '+r.status);
      const answer=await r.json();
      for(const id of part) {
        const hit=answer.chapters[id]&&answer.chapters[id].any;
        if(!hit||!(hit.chapter>0)) continue;
        out.found++;
        const days=(answer.chapters[id].recent||[]).map(x => [x.date,x.from,x.chapter]);
        byId.get(id).forEach(m => releases[m.al]=days.length? days:[[hit.date,hit.chapter,hit.chapter]]);
        byId.get(id).forEach(m => { if(hit.chapter>(+m.latest||0)) { m.latest=hit.chapter; out.raised++ } })
      }
      progress(done+=part.length,byId.size);
      if(answer.failed.length) out.failed=true;
      if(answer.retryAfter) return false
    } catch(_) { out.failed=true; return false }
  });
  keepReleases(releases);
  return out
}

/** Downloads missing covers, four at a time, saving as it goes so closing the app keeps what arrived. */
async function syncCovers(items,progress) {
  const out={ added: 0,bad: 0 };
  let unsaved=0;
  await inParallel(items,4,async ({ m,url }) => {
    try {
      const r=await fetch(url,{ signal: AbortSignal.timeout(20000) });
      if(!r.ok) throw 0;
      const data=await shrink(await r.blob());
      if(m.cover) return;
      const k='c'+Date.now().toString(36)+Math.random().toString(36).slice(2,7);
      await putCover(k,data);
      if(!m.cover) { m.cover=k; out.added++; unsaved++ }
    } catch(_) { out.bad++ }
    progress(out.added+out.bad,items.length);
    if(unsaved>=12) { unsaved=0; save({ auto: true }) }
  });
  return out
}

function credit(note) {
  note.append(' English chapters from ');
  [['MangaUpdates','https://www.mangaupdates.com'],['MangaBaka','https://mangabaka.org']].forEach(([name,href],i) => {
    const a=document.createElement('a');
    a.href=href; a.target='_blank'; a.rel='noopener'; a.textContent=name;
    if(i) note.append(', matched by ');
    note.append(a)
  });
  note.append('.')
}

async function syncRun(scope=list) {
  if(!ready) return;
  const linked=scope.filter(m => m.al),n=$('#note');
  if(!linked.length) {
    n.textContent='Use Update from AniList to match your titles before syncing.';
    return
  }
  n.textContent='Checking AniList…';
  const { found,errors }=await aniListDetails(linked);
  if(!Object.keys(found).length&&errors.length) {
    syncState({ ae: true });
    n.textContent='Couldn’t reach AniList ('+(errors[0].message||'request blocked')+'), so nothing was changed.';
    return
  }

  const M={ RELEASING: 'Ongoing',HIATUS: 'Hiatus',FINISHED: 'Completed',CANCELLED: 'Cancelled' };
  const plain=h => (new DOMParser().parseFromString(String(h||'').replace(/<br\s*\/?>/gi,'\n'),'text/html').body.textContent||'').replace(/\n{3,}/g,'\n\n').trim();
  const ongoing=[],coverless=[];
  let ch=0,ds=0,gn=0,types=0;
  for(const m of linked) {
    const x=found[m.al];
    if(!x) continue;
    const rel=M[x.status]||m.rel,latest=x.status==='FINISHED'&&x.chapters>0? x.chapters:m.latest;
    if(rel!==m.rel||latest!==m.latest) { m.rel=rel; m.latest=latest; ch++ }
    const type=aniMediaType(x);
    if(type&&m.mediaType!==type) { m.mediaType=type; types++ }
    if(!GS(m).length&&(x.genres||[]).length) { m.genre=x.genres.join(', '); gn++ }
    const d=m.desc? '':plain(x.description);
    if(d) { m.desc=d; ds++ }
    const url=!m.cover&&x.coverImage&&x.coverImage.large;
    if(url) coverless.push({ m,url });
    if(['RELEASING','HIATUS'].includes(x.status)&&x.format!=='NOVEL') ongoing.push(m)
  }
  // Keep these now: chapters and covers take longer, and the app may be closed meanwhile.
  if(ch||ds||gn||types) save({ auto: true });

  // Titles being read get their chapters first.
  ongoing.sort((a,b) => (b.status==='Reading')-(a.status==='Reading'));
  const at={};
  const progress=part => (done,total) => {
    at[part]=`${done} of ${total} ${part}`;
    n.textContent='Checking '+Object.values(at).join(', ')+'…'
  };
  if(ongoing.length) n.textContent='Checking English chapters…';
  const [chapters,covers_]=await Promise.all([
    syncChapters(ongoing,progress('chapters')),syncCovers(coverless,progress('covers'))
  ]);
  if(chapters.raised||covers_.added) save({ auto: true });

  const un=scope.length-linked.length,s=(count,word) => count? `${count} ${word}${count>1? 's':''}`:'';
  const added=[s(chapters.raised,'new chapter count'),s(ch,'release record'),s(covers_.added,'cover'),s(ds,'description'),s(gn,'genre list'),s(types,'title type')].filter(Boolean);
  n.textContent=`Checked ${s(linked.length,'linked title')}. `+(added.length? 'Updated '+added.join(', ')+'.':'Everything was already up to date.')
    +(un? ` ${un} title${un>1? 's have':' has'} no AniList link.`:'')
    +(errors.length? ' Some titles couldn’t be checked on AniList. Sync again to retry them.':'')
    +(chapters.failed? ' Some English chapters couldn’t be checked. Sync again later.':'')
    +(covers_.bad? ` ${s(covers_.bad,'cover')} couldn’t be downloaded.`:'');
  if(chapters.found) credit(n);
  if(added.length) page()
}

$('#sync_b').onclick=async () => {
  if(SYNC.al) return;
  syncState({ al: 1,ae: false });
  try { await syncRun() } finally { syncState({ al: 0 }) }
};
syncUI();
