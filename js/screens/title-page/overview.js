/* The written overview on a title page. */
/* ---- saved AI overviews. Nothing requests new ones. A saved one shows while its reviews are unchanged. ---- */

const AI_KEY=KEY+'.ai';

const aiLoad=() => {
  try {
    return JSON.parse(localStorage.getItem(AI_KEY)||'{}')||{}
  } catch(e) {
    return {}
  }
};

const aiHash=s => {
  let h=5381;
  for(let i=0;i<s.length;i++)h=(h*33^s.charCodeAt(i))>>>0;
  return h.toString(36)
};

function aiPayload(m) {

  const P=m.reviews.filter(x => avg(x)!==null).sort((a,b) => a.t-b.t||(+a.ch||0)-(+b.ch||0));

  if(!P.length) return null;

  const B=baseline(m),r1=v => Math.round(v*10)/10,sc=v => v===''||v==null? null:+v;

  return {    
title: m.title,genres: GS(m),user_genre_avg: B? r1(B.v):null,user_genre_avg_basis: B? B.label:null,
    logs: P.map((x,i) => {

      const o={        
context: x.context||(x.ch!==''&&x.ch!=null? 'Ch. '+x.ch:''),status: i===P.length-1? m.status:x.mode,overall_score: r1(avg(x)),
        sub_scores: { chars: sc(x.characters),art: sc(x.art),story: sc(x.story),world: sc(x.world) },positive_tags: x.good,negative_tags: x.bad      
};

      if(x.ch!==''&&x.ch!=null) o.chapter=+x.ch;

      if(x.text&&x.text.trim()) o.note=x.text.trim().slice(0,600);

      return o
    })  
}
}

let cmpOpen=false,rvDesc=true;
try {
  rvDesc=localStorage.getItem(KEY+'.rvOrder')!=='asc'
} catch(e) { }

addEventListener('hashchange',() => {
  cmpOpen=false
});

function aiBlock(m) {

  const p=aiPayload(m);
  if(!p) return '';

  const saved=aiLoad()[m.title],d=saved?.sig===aiHash(JSON.stringify(p))&&saved.data;
  const narrative=d?`<strong>${esc(d.headline)}</strong><p>${esc(d.journey_analysis)}</p><p>${esc(d.looking_ahead)}</p>`:
    overview(m);
  return `<div class="ins-analysis">${narrative}</div>`

}

document.addEventListener('click',e => {

  const b=e.target.closest('[data-ai]');
  if(!b) return;
  const act=b.dataset.ai;

  if(act==='order') {
    rvDesc=!rvDesc;
    try {
      localStorage.setItem(KEY+'.rvOrder',rvDesc? 'desc':'asc')
    } catch(x) { }
    page();
    return
  }

  if(act==='compose') {
    if(cmpOpen||(draft&&draft.id)) {
      cmpOpen=false;
      if(draft&&draft.id) draft={ ...blank(cur()),i: cur() }
    } else cmpOpen=true;
    page()
  }
});
