/* Combines the libraries of two devices by the agreed sync rules. Works on plain data only, so tests run it directly.

   A shared library holds: titles, in order; when, { title id: { field: [last change, last change by the person] } };
   order, the time titles were last put in another order; data, everything in SYNCED_LISTS plus name, duels and reading;
   pictures, { key: fingerprint of the picture }; and recover, what sync replaced or deleted in the last 30 days. */
const SYNC_KEEP=30*864e5;
/** Lists that are shared item by item, and what tells their items apart. */
const SYNCED_LISTS={ trackers: x => x.id,collections: x => x.n,views: x => x.n,showcase: x => x.id,saves: x => x.time+'|'+x.name,activity: x => x.id };
/** Lists that write themselves. Their items are not noted one by one, or offered for putting back. */
const SYNC_LOGS=new Set(['activity']);
// These follow from the newest review, or only say when something changed.
const SYNC_DERIVED=new Set(['characters','art','story','world','readAt','doneAt']);

/** Every picture a title uses. */
const picturesOf=m => [m.cover,...String(m.gallery||'').split(','),...(m.reviews||[]).flatMap(r => r.attachments||[]),...(m.reviewDraft?.attachments||[])].filter(Boolean);

/**
 * Args:
 *   base (Object|null): The library both devices had after this one last synced. Null on a first connection.
 *   mine (Object): This device. Its data.reading is { total, seen, own, since }: chapters per day shown here,
 *     how many of them the last sync left, and this device's share of those.
 *   theirs (Object): The shared library.
 *   options: now (ms), device (this device's ID), side ('mine' or 'theirs', whose value is right on a first connection).
 *
 * Returns:
 *   Object: doc, the combined library. deleting, how many titles this device removes from it.
 *     counts, how the titles compare: same, differ, mine (only here), theirs (only there), twins (one name, added separately).
 */
function combineSync(base,mine,theirs,{ now,device,side='theirs' }) {
  const text=v => JSON.stringify(v)??'',same=(a,b) => text(a)===text(b),first=!base;
  const blank=v => v===''||v==null||Array.isArray(v)&&!v.length;
  const titleIn=rows => new Map(rows.map(m => [m.id,m]));
  const baseTitles=base?.titles||[],B=titleIn(baseTitles),M=titleIn(mine.titles),T=titleIn(theirs.titles);

  /* ---- When each detail changed, and by whom ---- */
  const stamp=(side,id,k) => side.when[id]?.[k]||(rows => { const t=+rows.get(id)?.updated||0; return [t,t] })(side===mine? M:T);
  const newer=(id,k) => {
    if(first) return side;
    return stamp(mine,id,k)[0]>stamp(theirs,id,k)[0]? 'mine':'theirs'
  };
  /** True if the person changed this detail since the devices last agreed. Unrecorded changes count as theirs. */
  const byPerson=(side,id,k) => !side.when[id]?.[k]||side.when[id][k][1]>(base?.when[id]?.[k]?.[1]||0);

  /* ---- What can be put back ---- */
  const nameOf=entry => entry.kind==='title'? 'title|'+entry.title:text([entry.kind,entry.title,entry.field,entry.value]);
  const recover=new Map(theirs.recover.map(entry => [nameOf(entry),entry]));
  const keep=entry => { const k=nameOf(entry); if(entry.kind==='title'||!recover.has(k)) recover.set(k,{ t: now,...entry }) };

  /* ---- Titles ---- */
  const spare=new Map();
  function pick(k,b,m,t,id) {
    if(!first) {
      if(k==='read'||k==='readAt') return Math.max(+m||0,+t||0);
      if(!byPerson(mine,id,k)&&!byPerson(theirs,id,k)) return k==='latest'? Math.max(+m||0,+t||0):newer(id,k)==='mine'? m:t
    }
    const won=newer(id,k),value=won==='mine'? m:t,lost=won==='mine'? t:m;
    if(k==='cover') { if(lost) spare.set(id,lost) }
    else if(!blank(lost)&&!SYNC_DERIVED.has(k)) keep({ kind: 'field',title: id,name: (M.get(id)||T.get(id)).title,field: k,value: lost });
    return value
  }
  const edited=(m,b) => {
    const side=M.get(m.id)===m? mine:theirs;
    return [...new Set([...Object.keys(m),...Object.keys(b)])].some(k => k!=='updated'&&!same(m[k],b[k])&&byPerson(side,m.id,k))
  };
  const titles=mergeLibrary(baseTitles,mine.titles,theirs.titles,{
    keys: [{ key: m => m.id,unique: true }],pick,revive: edited,bothReviews: true,
    lead: moved => first? side:moved.mine&&(!moved.theirs||mine.order>theirs.order)? 'mine':'theirs'
  }).map(({ value }) => {
    const other=spare.get(value.id);
    if(!other||String(value.gallery||'').split(',').includes(other)) return value;
    return { ...value,gallery: [value.gallery,other].filter(Boolean).join(',') }
  });
  const kept=new Set(titles.map(m => m.id));
  for(const b of baseTitles) if(!kept.has(b.id)) {
    const there=T.get(b.id);
    if(there||!recover.has('title|'+b.id)) keep({ kind: 'title',title: b.id,name: b.title,value: there||M.get(b.id)||b })
  }

  /* ---- Lists, item by item ---- */
  const data={};
  for(const [kind,key] of Object.entries(SYNCED_LISTS)) {
    const index=rows => {
      const out=new Map();
      for(const item of rows||[]) { let k=key(item),n=1; while(out.has(k)) k=key(item)+'#'+ ++n; out.set(k,item) }
      return out
    };
    const b=index(base?.data[kind]),m=index(mine.data[kind]),t=index(theirs.data[kind]),id=k => kind+'/'+k;
    const out=new Map();
    for(const k of new Set([...t.keys(),...m.keys()])) {
      const x=b.get(k),y=m.get(k),z=t.get(k);
      if(y&&z) out.set(k,same(y,x)||same(y,z)? z:same(z,x)? y:mergeItem(x||{},y,z,SYNC_LOGS.has(kind)? y.t>z.t? 'mine':'theirs':newer(id(k),'*')));
      else if(!x||!same(y||z,x)) out.set(k,y||z);
      else if(!SYNC_LOGS.has(kind)) keep({ kind,name: kind==='showcase'? 'Showcase image':x.name||x.n,value: x })
    }
    const known=[...b.keys()],order=rows => known.filter(k => rows.has(k)).sort((p,q) => [...rows.keys()].indexOf(p)-[...rows.keys()].indexOf(q));
    const moved=order(m).join('\n')!==known.filter(k => m.has(k)).join('\n'),lead=first? (side==='mine'? m:t):moved? m:t;
    data[kind]=[...new Set([...lead.keys(),...out.keys()])].filter(k => out.has(k)).map(k => out.get(k));
    if(SYNC_LOGS.has(kind)) data[kind]=tidyLog(data[kind])
  }
  function mergeItem(b,m,t,won) {
    const out={};
    for(const k of new Set([...Object.keys(t),...Object.keys(m)])) {
      const x=b[k],y=m[k],z=t[k];
      if(k==='t'&&Array.isArray(y)&&Array.isArray(z)) {   // the titles of a collection
        const had=new Set(x||[]),gone=[...had].filter(i => !y.includes(i)||!z.includes(i));
        out[k]=[...new Set([...z,...y])].filter(i => !gone.includes(i))
      } else out[k]=same(y,x)||same(y,z)? z:same(z,x)? y:won==='mine'? y:z
    }
    return out
  }
  const names=[base?.data.name,mine.data.name,theirs.data.name];
  data.name=same(names[1],names[0])||!names[1]&&first? names[2]:same(names[2],names[0])||!names[2]&&first? names[1]:newer('name','*')==='mine'? names[1]:names[2];

  /* ---- Duels: all of them, in time order. Scores are worked out again from these on each device. ---- */
  {
    const key=d => d.id||[d.timestamp,d.aId,d.bId,d.pillar].join('|'),index=side => new Map((side?.data.duels.log||[]).map(d => [key(d),d]));
    const b=index(base),m=index(mine),t=index(theirs),out=new Map();
    const reset=Math.max(mine.data.duels.reset||0,theirs.data.duels.reset||0);
    const fresh=!first&&reset>(base.data.duels.reset||0)&&(mine.data.duels.reset||0)!==(theirs.data.duels.reset||0);
    const starter=mine.data.duels.reset===reset? m:t;   // the device that reset rankings, or loaded a saved history
    for(const [k,d] of [...t,...m]) {
      if(fresh? starter.has(k)||d.timestamp>=reset&&!(b.has(k)&&!(m.has(k)&&t.has(k))):m.has(k)&&t.has(k)||!b.has(k)) out.set(k,d)
    }
    data.duels={ log: [...out.values()].sort((x,y) => (x.timestamp||0)-(y.timestamp||0)||(key(x)<key(y)? -1:1)),reset }
  }

  /* ---- Reading log: each device's own chapters per day ---- */
  {
    const { total={},seen={},own={},since=0,devices }=mine.data.reading,all=structuredCopy(theirs.data.reading.devices);
    if(!devices) {
      const share={ ...all[device] };
      for(const day of Object.keys(total)) {
        const before=first? Object.values(all).reduce((sum,log) => sum+(log[day]||0),0):seen[day]||0;
        const n=(first? all[device]?.[day]||0:own[day]||0)+Math.max(0,total[day]-before);
        if(n) share[day]=Math.max(share[day]||0,n)
      }
      if(Object.keys(share).length) all[device]=share
    }
    const starts=[since,theirs.data.reading.since].filter(Boolean);
    data.reading={ devices: all,since: starts.length? Math.min(...starts):0 }
  }

  /* ---- Everything else ---- */
  const when=structuredCopy(theirs.when);
  const note=(id,k,[t,p]) => { const had=(when[id]??={})[k]||[0,0]; when[id][k]=[Math.max(had[0],t),Math.max(had[1],p)] };
  for(const [id,fields] of Object.entries(mine.when)) for(const [k,at] of Object.entries(fields)) note(id,k,at);
  if(first&&side==='mine') for(const m of titles) {
    const t=T.get(m.id);
    if(t) for(const k of Object.keys(m)) if(!same(m[k],t[k])) note(m.id,k,[now,now])
  }
  for(const id of Object.keys(when)) if(T.has(id)||B.has(id)||M.has(id)) if(!kept.has(id)) delete when[id];

  const entries=[...recover.values()].filter(entry => now-entry.t<SYNC_KEEP);
  const used=new Set([...titles.flatMap(picturesOf),...data.showcase.flatMap(x => [x.id,x.id+'t'])]);
  for(const { kind,field,value } of entries) {
    if(kind==='title') picturesOf(value).forEach(k => used.add(k));
    if(kind==='showcase') used.add(value.id).add(value.id+'t');
    if(kind==='field') picturesOf(field==='gallery'? { gallery: value }:field==='reviewDraft'? { reviewDraft: value }:{}).forEach(k => used.add(k))
  }
  const pictures=Object.fromEntries(Object.entries({ ...mine.pictures,...theirs.pictures }).filter(([k]) => used.has(k)).sort(([a],[b]) => a<b? -1:1));

  const nameKey=m => String(m.title).trim().toLowerCase(),both=mine.titles.filter(m => T.has(m.id)),there=new Set(theirs.titles.filter(m => !M.has(m.id)).map(nameKey));
  const equal=both.filter(m => same(m,T.get(m.id))).length;
  return {
    doc: { titles,when,order: Math.max(mine.order||0,theirs.order||0),data,pictures,recover: entries },
    deleting: baseTitles.filter(b => T.has(b.id)&&!kept.has(b.id)).length,
    counts: { same: equal,differ: both.length-equal,mine: mine.titles.length-both.length,theirs: theirs.titles.length-both.length,
      twins: mine.titles.filter(m => !T.has(m.id)&&there.has(nameKey(m))).length }
  }
}
function structuredCopy(v) { return JSON.parse(JSON.stringify(v)) }
