/* What one title holds: reads any saved or imported record into the current shape. */
function readingNotes(value){
  if(typeof value==='string')try{value=JSON.parse(value)}catch(_){return []}
  if(!Array.isArray(value))return [];
  return value.filter(n=>n&&typeof n.text==='string'&&n.text.trim()).map(n=>({
    ch:n.ch!==''&&Number.isFinite(+n.ch)&&+n.ch>=0?+n.ch:'',
    text:n.text,t:Number(n.t)||0
  }))
}
/** More reading links, one per line: web addresses only, each once. `https://` may be left out. */
function linkLines(value){
  const links=String(value).split(/\s+/).filter(Boolean).map(s=>/^[a-z]+:/i.test(s)?s:'https://'+s).filter(s=>{
    try{const url=new URL(s);return /^https?:$/.test(url.protocol)&&url.hostname.includes('.')}catch(_){return false}
  });
  return [...new Set(links)].slice(0,12).join('\n')
}
/**
 * Normalises one title record.
 *
 * Args:
 *   o (Object): Raw record.
 *
 * Returns:
 *   Object: Record with every known field.
 */
function clean(o) {
  const r={};
  FIELDS.forEach(k => r[k]=o[k]??'');
  r.title=String(r.title).trim();
  if(typeof r.id!=='string'||!/^[at]/.test(r.id)) r.id='';
  if(!['portrait','landscape'].includes(r.coverShape))r.coverShape='';
  r.journal=readingNotes(r.journal);
  r.links=linkLines(r.links);
  for(const k of ['goalDate','startedOn','finishedOn']) {
    if(!/^\d{4}-\d{2}-\d{2}$/.test(r[k])||!Number.isFinite(Date.parse(r[k]))) r[k]=''
  }
  if(['Marinating','On Hold','Plan to Read'].includes(r.status)) r.status='Backlog';
  if(!ST.includes(r.status)) r.status='Reading';

  if(!RELS.includes(r.rel)) r.rel='';
  ['read','total','latest','doneAt','goalChapter',...CATS].forEach(k => {
    let n=r[k]===''? NaN:Number(r[k]);
    r[k]=Number.isFinite(n)&&n>=0? (CATS.includes(k)? Math.min(n,10):n):''
  });
  r.reviews=revs(r);
  r.reviewDraft=normalDraft(r.reviewDraft);
  if(!r.reviews.length&&(CATS.some(k => r[k]!=='')||String(r.notes).trim())) {
    const q=split(r.notes);
    r.reviews=[{ id: 'old',t: +r.updated||+r.added||0,ch: r.read,...Object.fromEntries(CATS.map(k => [k,r[k]])),text: q.other.join('\n'),good: q.good,bad: q.bad,attachments: [] }]
  }
  {
    const L=[...r.reviews].sort((a,b) => b.t-a.t).find(x => avg(x)!==null);
    if(L) CATS.forEach(k => r[k]=L[k])
  }
  r.notes='';
  return r
}

function normalDraft(x) {

  if(!x||typeof x!=='object') return null;

  const n=v => v===''||v==null? '':Math.min(10,Math.max(1,+v||1));

  return { id: String(x.id||''),t: +x.t||0,ch: x.ch??'',coverage:String(x.coverage||'').slice(0,70),mode: String(x.mode||'Reading'),context: String(x.context||''),characters: n(x.characters),art: n(x.art),story: n(x.story),world: n(x.world),text: String(x.text||'').slice(0,5000),good: Array.isArray(x.good)? x.good.slice(0,30):[],bad: Array.isArray(x.bad)? x.bad.slice(0,30):[],attachments: Array.isArray(x.attachments)? x.attachments.filter(k => /^[\w-]+$/.test(k)).slice(0,12):[] };

}

const MODES=['Reading','Finished','Re-reading'];

function revs(r) {
  let a=r.reviews;
  if(typeof a==='string') try {
    a=JSON.parse(a)
  } catch(e) {
    a=[]
  }
  if(!Array.isArray(a)) return [];
  const n=v => {
    v=v===''||v==null? NaN:+v;
    return Number.isFinite(v)&&v>=0? v:''
  },tg=x => (Array.isArray(x)? x:[]).map(t => String(t).trim().slice(0,60)).filter(Boolean).slice(0,20);

  // Merged libraries can have multiple "old" reviews or matching legacy IDs.
  const reserved=new Set(a.map(x=>x?.id)),used=new Set();
  function uniqueId(id,i){
    if(typeof id!=='string'||!/^[\w-]+$/.test(id)||used.has(id)){
      id='r'+i;
      while(reserved.has(id)||used.has(id))id+='_'
    }
    used.add(id);
    return id
  }
  return a.filter(x => x&&typeof x==='object').slice(0,300).map((x,i) => ({ id: uniqueId(x.id,i),t: n(x.t)||0,ch: n(x.ch),coverage:String(x.coverage||'').slice(0,70),mode: MODES.includes(x.mode)? x.mode:MODES.includes(x.context)? x.context:'Reading',context: MODES.includes(x.context)? '':String(x.context||''),...Object.fromEntries(CATS.map(k => [k,n(x[k])===''? '':Math.min(10,n(x[k]))])),text: String(x.text||'').slice(0,5000),good: tg(x.good),bad: tg(x.bad),pinned: x.pinned===true||x.pinned==='true',attachments: (Array.isArray(x.attachments)? x.attachments:[]).filter(k => /^[\w-]+$/.test(k)).slice(0,12) })).filter(x => x.context||x.pinned||x.text.trim()||x.good.length||x.bad.length||x.attachments.length||CATS.some(k => x[k]!==''))
}

function split(n) {
  const r={ good: [],bad: [],other: [] };
  String(n).split('\n').forEach(line => {
    let k='other';
    line.split('•').forEach(p => {
      let t=p.trim();
      const c=t.charAt(0);
      if(c&&'✔✓+'.includes(c)) {
        k='good';
        t=t.slice(1)
      } else if(c&&'✘✗-'.includes(c)) {
        k='bad';
        t=t.slice(1)
      }
      t=t.replace(/^\uFE0F/,'').trim();
      if(t) r[k].push(t)
    })
  });
  return r
}
