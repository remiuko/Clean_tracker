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

function aiBlock(m) {

  const p=aiPayload(m);
  if(!p) return '';

  const saved=aiLoad()[m.title],d=saved?.sig===aiHash(JSON.stringify(p))&&saved.data;
  const narrative=d?`<strong>${esc(d.headline)}</strong><p>${esc(d.journey_analysis)}</p><p>${esc(d.looking_ahead)}</p>`:
    overview(m);
  return `<div class="ins-analysis">${narrative}</div>`

}

function journey(m) {
  const hues={Reading:155,Backlog:40,Completed:265,Dropped:355,Ongoing:150,Hiatus:25,Cancelled:335};
  const badge=(key,text,label)=>`<span data-f="${key}" title="${label}" style="--h:${(key==='rel'&&text==='Completed'?174:hues[text])??218}">${esc(text||'Unknown')}</span>`;
  const tags=GS(m).map(g=>`<span>${esc(g)}</span>`).join('');
  return {
    badges:`<div class="jr jctl">${badge('rel',m.rel,'Release status')}${badge('status',m.status,'Reading status')}</div>`,
    genres:tags?`<div class="gn"><h4>Genres</h4>${tags}</div>`:''
  }

}

function archetype(o,chs) {
  const n=o.length,F=o[0],La=o[n-1],mx=Math.max(...o),mn=Math.min(...o),pk=o.indexOf(mx),tr=o.indexOf(mn),rg=mx-mn,av=o.reduce((a,b) => a+b,0)/n;

  let fl=0,p=0;
  o.slice(1).forEach((v,j) => {
    const s=v-o[j];
    if(Math.abs(s)>=.5) {
      const q=Math.sign(s);
      if(p&&q!==p) fl++;
      p=q
    }
  });

  const known=chs.every(x => x!==''&&x!=null),cL=+chs[n-1];

  if(n<=2) return 'Initial Anchor';
  if(rg<1) return av>=7? 'Steady Resonance':'Initial Anchor';
  if(fl>=2&&rg>=1.5) return 'Volatile Rollercoaster';

  if(tr>0&&tr<n-1&&La-mn>=1&&F-mn>=.75) return 'Rebound Arc';
  if(pk===0&&mx-La>=1) return 'Front-Loaded Hook';

  if(pk>0&&pk<n-1&&mx-La>=1&&mx-F>=.5) return known&&+chs[pk]/cL>=.4&&Math.max(...o.slice(0,pk+1))-Math.min(...o.slice(0,pk+1))<=1.25? 'Season 2 Slump':'Mid-Run Fade';

  if(La-F>=1) return 'Slow-Burn Climb';
  if(La-F<=-1) return 'Gradual Cooldown';
  return 'Quiet Drift'
}

function baseline(m) {
  const own=GS(m).map(g => g.toLowerCase()),rated=list.filter(x => x!==m&&avg(x)!==null),mean=a => a.reduce((s,x) => s+avg(x),0)/a.length;
  let best=null;

  own.forEach(g => {
    const p=rated.filter(x => GS(x).some(y => y.toLowerCase()===g));
    if(p.length>=3&&(!best||p.length>best.p.length)) best={ g,p }
  });

  if(best) return { v: mean(best.p),label: best.g+' average' };
  if(rated.length>=3) return { v: mean(rated),label: 'library average' };
  return null
}


// Use only categories scored in both reviews when comparing changes.
function overview(m){
  const logs=m.reviews.filter(r=>avg(r)!==null).sort((a,b)=>a.t-b.t||(+a.ch||0)-(+b.ch||0));
  if(logs.length<2)return '<p>Rate another chapter to see how your opinion changes.</p>';
  const first=logs[0],last=logs[logs.length-1],base=baseline(m);
  const changes=CATS.filter(k=>[first,last].every(r=>r[k]!==''&&r[k]!=null))
    .map(k=>({k,delta:last[k]-first[k]})).sort((a,b)=>Math.abs(b.delta)-Math.abs(a.delta));
  const lines=[];
  const top=changes[0];
  if(top&&top.delta){
    const k=top.k;
    lines.push(`${CS[k]} ${top.delta>0?'rose':'fell'} from ${f1(first[k])} to ${f1(last[k])} across ${logs.length} reviews.`)
  }else if(top)lines.push('The categories you rated at both points have the same scores.');
  else lines.push('You rated different categories in your first and latest reviews.');
  if(base)lines.push(`Your latest score is ${f1(avg(last))}, compared with your ${base.label} of ${f1(base.v)}.`);
  return `<p>${esc(lines.join(' '))}</p>`
}
