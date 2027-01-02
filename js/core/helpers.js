/* Shared constants, scores, dates, search and small charts. Nothing here keeps state. */
const KEY='manhwaShelf.v1',FIELDS=['zoom','fit','pos','gallery','added','updated','readAt','cover','title','genre','mediaType','typeOverride','status','rel','read','total','latest','al','characters','art','story','world','notes','reviews','reviewDraft','doneAt','desc','unfollow','bm','kind','mal','link','links','goalChapter','goalDate','startedOn','finishedOn','journal','coverShape','id'],
  ST=['Reading','Backlog','Completed','Dropped'],CATS=['characters','art','story','world'],RELS=['Ongoing','Hiatus','Completed','Cancelled'],RC={ Ongoing: '#22C55E',Hiatus: '#64748B',Completed: '#94A3B8',Cancelled: '#EF4444' },TABS=['Reading','Backlog','Completed','Dropped'],L=s => s,GS=m => String(m.genre||'').split(',').map(t => t.trim()).filter(Boolean),$=s => document.querySelector(s);

const esc=v => String(v??'').replace(/[&<>"']/g,c => '&#'+c.charCodeAt(0)+';');

/**
 * Smoothly scrolls an element to just under the sticky top bar.
 * Waits two frames so a section that was only just drawn has its final position.
 *
 * Args:
 *   sel (string|Element): Selector or element to scroll to.
 *   gap (number): Extra space left above it, in pixels.
 */
function goTo(sel,gap=12) {
  requestAnimationFrame(() => requestAnimationFrame(() => {
    const e=typeof sel==='string'? document.querySelector(sel):sel;
    if(!e||e.hidden||!e.getClientRects().length) return;
    const nav=document.getElementById('nav'),top=nav? nav.getBoundingClientRect().height:0;
    scrollTo({ top: Math.max(0,e.getBoundingClientRect().top+scrollY-top-gap),behavior: 'smooth' })
  }))
}

/* ---- fuzzy search (Fuse.js; falls back to plain substring match if its script hasn't loaded) ---- */

let fzKey='',fz=null;

function fuzzy(q,getNames) {
  q=String(q||'').trim();
  if(!q) return null;
  const ql=q.toLowerCase(),names=getNames(),out=new Map();

  names.forEach((n,i) => {
    if(String(n).toLowerCase().includes(ql)) out.set(i,-1)
  });

  if(window.Fuse&&ql.length>=3) {
    const key=names.length+'\n'+names.join('\n');
    if(!fz||key!==fzKey) {
      fz=new Fuse(names.map((t,i) => ({ t: String(t),i })),{ keys: ['t'],threshold: .35,ignoreLocation: true,minMatchCharLength: 2,includeScore: true });
      fzKey=key
    }

    for(const r of fz.search(q)) if(!out.has(r.item.i)) out.set(r.item.i,r.score)
  }

  return out
}
/* ---- hand-written SVG sparklines ---- */

const spark=(v,o={}) => {
  v=v.filter(Number.isFinite);
  if(v.length<2) return '';
  const mn=Math.min(...v),mx=Math.max(...v);
  if(mx===mn) return '';

  const W=o.w||120,H=o.h||24,p=3,X=i => p+i*(W-2*p)/(v.length-1),Y=a => H-p-(a-mn)/(mx-mn)*(H-2*p),pts=v.map((a,i) => [X(i),Y(a)]),
    d=pts.map((q,i) => (i? 'L':'M')+q[0].toFixed(1)+' '+q[1].toFixed(1)).join(''),e=pts[pts.length-1];

  return `<svg class="spk" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(o.label||'Trend')}" style="--c:${o.c||'var(--t3)'}"><path class="a" d="${d}L${e[0].toFixed(1)} ${H}L${pts[0][0].toFixed(1)} ${H}Z"/><path class="l" d="${d}"/><circle cx="${e[0].toFixed(1)}" cy="${e[1].toFixed(1)}" r="2.2"/></svg>`
};
/* monthly buckets over the last `span` months: 'count' per month, 'cum' running total, 'avg' mean of months that have data */

const MS=(rows,mode,span=12) => {
  const k=t => {
    const d=new Date(t);
    return d.getFullYear()*12+d.getMonth()
  },now=k(Date.now()),b=[];
  for(let i=0;i<span;i++)b.push({ n: 0,s: 0 });
  let base=0;

  rows.forEach(r => {
    if(!(r.t>0)) return;
    const o=now-k(r.t);
    if(o<0) return;
    if(o>=span) {
      base++;
      return
    }
    const x=b[span-1-o];
    x.n++;
    x.s+=r.v||0
  });

  if(mode==='avg') return b.filter(x => x.n).map(x => x.s/x.n);

  if(mode==='cum') {
    let c=base;
    return b.map(x => c+=x.n)
  }

  return b.map(x => x.n)
};

const barT=v => {
  v=+v;
  return v>0? `transform:scaleX(${Math.min(10,v)/10});background:${v<6? '#EF4444':v<7.5? '#F59E0B':'#22C55E'}`:'transform:scaleX(0)'
};

const scol=v => v>=7.495? '#22C55E':v>=5.995? '#F59E0B':'#EF4444';


const publicationTypes=['Manga','Manhwa','Manhua','Webnovel','Light novel','Novel','Comic','Webcomic'];
function aniMediaType(x){
  if(x.format==='NOVEL')return 'Novel';
  if(!['MANGA','ONE_SHOT'].includes(x.format))return '';
  return ({JP:'Manga',KR:'Manhwa',CN:'Manhua',TW:'Manhua',HK:'Manhua'})[x.countryOfOrigin]||''
}

const avg=m => {
  const a=CATS.map(k => m[k]).filter(v => v!==''&&v!=null).map(Number).filter(Number.isFinite);
  return a.length? a.reduce((x,y) => x+y,0)/a.length:null
};

const ago=t => {
  if(!+t) return '';
  const h=(Date.now()-t)/36e5;
  return h<1? 'just now':h<24? Math.floor(h)+'h ago':Math.floor(h/24)+'d ago'
};

const CN={ characters: 'Characters',art: 'Art',story: 'Story',world: 'Worldbuilding' },f1=v => v===null||v===''? '–':String(+(+v).toFixed(2)).replace(/\.0$/,''),when=t => +t? new Date(+t).toLocaleDateString('en-GB'):'';

/** Asks the library screen to draw itself again. */
/** The text of an HTML description. */
const plain=h => (new DOMParser().parseFromString(String(h||'').replace(/<br\s*\/?>/gi,'\n'),'text/html').body.textContent||'').replace(/\n{3,}/g,'\n\n').trim();
const HUE={ Reading: '#22C55E',Backlog: '#64748B',Completed: '#94A3B8',Dropped: '#EF4444' };
const redraw=() => dispatchEvent(new Event('shelf-redraw'));


/**
 * Redraws the library view using the current filters and sort.
 */
const behind=m => +m.latest>(+m.read||0)&&m.status!=='Completed';
const lastTouch=m => Math.max(+m.readAt||0,+m.updated||0,+m.added||0);
const isStale=m => {
  const lastRead=+m.readAt||+m.added||+m.updated;
  return m.status==='Reading'&&lastRead>0&&Date.now()-lastRead>=30*864e5;
};

const prog=m => {
  const x=m.read===''? '–':m.read;
  return +m.total>0? `${x} / ${m.total}`:`${x}`
},chap=m => +m.total>0? `${m.read===''? '–':m.read} / ${m.total}`:`${m.read===''? '–':m.read}`;

const CS={ characters: 'Chars',art: 'Art',story: 'Story',world: 'World' };

const barCss=v => {
  v=+v;
  return v>0? `width:${Math.min(10,v)*10}%;background:${v<6? '#EF4444':v<7.5? '#F59E0B':'#22C55E'}`:'width:0'
};

const MN=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'],gsg=v => Math.abs(v)<.05? '±0':(v>=0? '+':'−')+f1(Math.abs(v)),gcl=v => Math.abs(v)<.05? 'eq':v>0? 'up':'dn',mean=a => a.length? a.reduce((s,v) => s+v,0)/a.length:null,wl=(n,w) => n+' '+w+(n===1? '':'s');
