/* Clean Tracker - permanent title IDs, and a three-way merge that keeps the edits of every open tab */
/**
 * Gives every title without a permanent ID one. An ID never changes afterwards.
 * It is built from the creation time the way rankings always named titles, so
 * ranking history, rating saves and backups from before IDs still match. Tabs and
 * devices that upgrade the same library also arrive at the same IDs.
 *
 * Args:
 *   rows (Array): The whole library, changed in place.
 *
 * Returns:
 *   boolean: True if any ID was added or replaced.
 */
function assignIds(rows) {
  const used=new Set(),dates=new Map(),missing=[];
  for(const m of rows) {
    dates.set(m.added,(dates.get(m.added)||0)+1);
    if(m.id&&!used.has(m.id)) used.add(m.id); else missing.push(m)
  }
  for(const m of missing) {
    let id=m.added? 'a'+m.added+(dates.get(m.added)>1? ':'+m.title:''):'t'+m.title;
    while(used.has(id)) id+='~';
    used.add(id);
    m.id=id
  }
  return missing.length>0
}

/**
 * Combines two edited copies of the library that started from the same one.
 * When in doubt it keeps data: an edit beats a deletion, and reviews changed
 * on both sides are both kept. If one plain field differs, `mine` wins.
 *
 * Args:
 *   base (Array): The library both copies started from.
 *   mine (Array): This tab's copy.
 *   theirs (Array): The saved copy.
 *   rules (Object): Optional, for sync between devices (screens/sync/combine.js):
 *     keys: how titles are paired. pick(field,b,m,t,id): the value when both changed one.
 *     revive(row,b): whether an edit brings back a title deleted on the other side.
 *     lead(moved): 'mine' or 'theirs', whose order to use. bothReviews: keep two versions that differ in any way.
 *
 * The arrays passed in may have missing IDs filled.
 *
 * Returns:
 *   Array: {value, mine} per title, where `mine` is its index in this tab's copy or -1.
 */
function mergeLibrary(base,mine,theirs,rules={}) {
  const text=v => JSON.stringify(v)??'',same=(a,b) => text(a)===text(b);

  /** Pairs the rows of two lists, by the strongest key first. Each row is used once. */
  function pair(from,to,keys) {
    const found=new Map(),used=new Set();
    for(const { key,unique } of keys) {
      const index=(rows,skip) => {
        const groups=new Map();
        rows.forEach((row,i) => {
          const k=skip(i)? '':key(row);
          if(k) groups.has(k)? groups.get(k).push(i):groups.set(k,[i])
        });
        return groups
      };
      const left=index(from,i => found.has(i)),right=index(to,i => used.has(i));
      for(const [k,a] of left) {
        const b=right.get(k);
        if(!b||unique&&(a.length>1||b.length>1)) continue;
        a.slice(0,b.length).forEach((i,n) => { found.set(i,b[n]); used.add(b[n]) })
      }
    }
    return found
  }
  const exact={ key: text },identity={ key: m => m.added+'|'+m.title },
    strong=rules.keys||[{ key: m => m.id,unique: true },exact,identity,{ key: m => m.added? String(m.added):'',unique: true },{ key: m => m.title,unique: true }];

  /** Merges lists of reviews or notes. Returns the rows kept from both sides. */
  function mergeRows(b,m,t,key) {
    const map=rows => {
      const out=new Map();
      for(const row of rows||[]) {
        let k=key(row),n=0;
        while(out.has(k+'#'+n)) n++;   // rows that share a key stay separate
        out.set(k+'#'+n,row)
      }
      return out
    };
    const B=map(b),M=map(m),T=map(t),out=[];
    for(const k of new Set([...M.keys(),...T.keys()])) {
      const x=B.get(k),y=M.get(k),z=T.get(k);
      if(y&&z) {
        out.push(same(y,x)? z:y);
        if(!same(y,x)&&!same(z,x)&&!same(y,z)) {
          if(rules.bothReviews) { if(!out.some(r => r.id===z.id+'_b')&&!M.has(z.id+'_b#0')&&!T.has(z.id+'_b#0')) out.push({ ...z,id: z.id+'_b' }) }
          else if(y.text!==z.text&&z.text&&z.text!==x?.text) out.push(z)
        }
      } else if(!x||!same(y||z,x)) out.push(y||z)
    }
    return out
  }
  const images=v => String(v||'').split(',').filter(Boolean);
  const both={
    updated: (b,m,t) => Math.max(+m||0,+t||0),
    reviews: (b,m,t) => mergeRows(b,m,t,r => r.id),
    journal: (b,m,t) => mergeRows(b,m,t,n => n.t+'|'+(n.t? '':n.text)),
    gallery: (b,m,t) => mergeRows(images(b),images(m),images(t),k => k).join(',')
  };
  function mergeTitle(b,m,t,id) {
    if(same(m,b)) return t;
    if(same(t,b)||same(t,m)) return m;
    const out={};
    for(const k of new Set([...Object.keys(m),...Object.keys(t)]))
      out[k]=same(m[k],b[k])||same(m[k],t[k])? t[k]:same(t[k],b[k])? m[k]:both[k]? both[k](b[k],m[k],t[k]):rules.pick? rules.pick(k,b[k],m[k],t[k],id):m[k];
    return out
  }

  const revive=rules.revive||(() => true);
  const toMine=pair(base,mine,strong),toTheirs=pair(base,theirs,strong),entries=[];
  const seenMine=new Set(toMine.values()),seenTheirs=new Set(toTheirs.values());
  // A tab still on a version without IDs saves titles without them. Put the known ID back.
  const known=(row,id) => id&&row.id!==id? { ...row,id }:row;
  base.forEach((b,i) => {
    const m=toMine.get(i)??-1,t=toTheirs.get(i)??-1,id=b.id||mine[m]?.id||theirs[t]?.id;
    b=known(b,id);
    if(m>=0) mine[m]=known(mine[m],id);
    if(t>=0) theirs[t]=known(theirs[t],id);
    if(m>=0&&t>=0) entries.push({ mine: m,theirs: t,value: mergeTitle(b,mine[m],theirs[t],id) });
    else if(m>=0&&!same(mine[m],b)&&revive(mine[m],b)) entries.push({ mine: m,theirs: -1,value: mine[m] });
    else if(t>=0&&!same(theirs[t],b)&&revive(theirs[t],b)) entries.push({ mine: -1,theirs: t,value: theirs[t] })
  });
  // Titles new on both sides are one title only if name and date agree.
  const newMine=mine.map((_,i) => i).filter(i => !seenMine.has(i)),newTheirs=theirs.map((_,i) => i).filter(i => !seenTheirs.has(i));
  const shared=pair(newMine.map(i => mine[i]),newTheirs.map(i => theirs[i]),rules.keys||[exact,identity]),taken=new Set(shared.values());
  newMine.forEach((m,n) => {
    const t=shared.has(n)? newTheirs[shared.get(n)]:-1;
    entries.push({ mine: m,theirs: t,value: t<0? mine[m]:mergeTitle({},mine[m],theirs[t],mine[m].id) })
  });
  newTheirs.forEach((t,n) => { if(!taken.has(n)) entries.push({ mine: -1,theirs: t,value: theirs[t] }) });

  // Use the saved order unless this tab reordered titles. Put the rest after their old neighbour.
  const reordered=to => { const kept=base.map((_,i) => to.get(i)).filter(i => i>=0); return kept.some((n,i) => i&&n<kept[i-1]) };
  const moved=reordered(toMine),lead=rules.lead? rules.lead({ mine: moved,theirs: reordered(toTheirs) }):moved? 'mine':'theirs',other=moved? 'theirs':'mine';
  const at=new Map(entries.filter(e => e[other]>=0).map(e => [e[other],e]));
  const order=entries.filter(e => e[lead]>=0).sort((a,b) => a[lead]-b[lead]);
  entries.filter(e => e[lead]<0).sort((a,b) => a[other]-b[other]).forEach(e => {
    let i=e[other]-1;
    while(i>=0&&!at.has(i)) i--;
    order.splice(i<0? 0:order.indexOf(at.get(i))+1,0,e)
  });
  return order.map(({ value,mine }) => ({ value,mine }))
}
