// Review coverage is independent of the library's reading position.
function parseCoverage(raw) {
  const s=raw.trim().replace(/^ch(?:apters?)?\.?\s*(?=\d)/i,'');
  if(!s || s.length>60)return null;
  const match=/^(\d+(?:\.\d+)?)\s*(?:[-–—]\s*(\d+(?:\.\d+)?))?$/.exec(s);
  if(!match)return /^[\d.\s+–—-]+$/.test(s)?null:s;
  const a=+match[1],b=match[2]===undefined?a:+match[2];
  if(a>b||b>Number.MAX_SAFE_INTEGER)return null;
  return a===b?'Ch. '+a:'Ch. '+a+'–'+b;
}
function coverageOptions(d,m) {
  const recent=list.flatMap(t=>t.reviews||[]).filter(r=>r.coverage).sort((a,b)=>b.t-a.t);
  const names=new Set(['First half','Second half','Whole title',...recent.map(r=>r.coverage)]);
  const options=[...names].slice(0,15);
  if(d.coverage&&!options.includes(d.coverage))options.push(d.coverage);
  const current=m.read===''?'Current chapter':'Current chapter · '+m.read;
  return '<option value="">'+esc(current)+'</option>'+
    (d.id&&d.ch!==''&&!d.coverage?'<option selected value="original">Recorded chapter · '+esc(String(d.ch))+'</option>':'')+
    options.map(name=>'<option value="scope:'+esc(name)+'" '+(d.coverage===name?'selected':'')+'>'+esc(name)+'</option>').join('')+
    '<option value="custom">＋ Chapter, range or custom…</option>';
}
function reviewPosition(d,m){
  if(d.coverage){
    const one=/^Ch\. (\d+(?:\.\d+)?)$/.exec(d.coverage);
    return {coverage:d.coverage,ch:one?+one[1]:''}
  }
  return {ch:d.id&&d.ch!==''?Math.max(0,+d.ch||0):(+m.read||0)}
}
/* Manhwa shelf - Reviews UI, journey, archetypes, overview */
const verdictNames={yes:'Recommended',mixed:'Mixed',no:'Not recommended'};
function recommendation(score){
  return score===null?'':score>=7.5?'yes':score>=6?'mixed':'no'
}
function reviewStats(reviews){
  const scored=reviews.filter(r=>avg(r)!==null),total=scored.length;
  const counts={yes:0,mixed:0,no:0},bins=Array(10).fill(0);
  let sum=0;
  for(const r of scored){
    const v=avg(r);
    counts[recommendation(v)]++;
    bins[Math.max(0,Math.min(9,Math.round(v)-1))]++;
    sum+=v
  }
  const tone=counts.yes>total/2?'yes':counts.no>total/2?'no':'mixed';
  return {scored,total,counts,bins,mean:total?sum/total:null,tone,
    percent:total?Math.round(counts.yes*100/total):0,
    label:{yes:'Positive',mixed:'Mixed',no:'Negative'}[tone]}
}
function thumbIcon(tone){
  if(tone==='mixed')return '<span class="mixed-symbol" aria-hidden="true">≈</span>';
  return `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-width="1.8" aria-hidden="true"><path transform="rotate(${tone==='no'?180:0} 12 12)" d="M3 10h4v11H3zm4 0 5-8q4 0 2 7h5q3 0 2 4l-2 8H7"/></svg>`
}
function reviewTags(x){
  return `<div class="review-tags">${['good','bad'].map(k=>x[k].map(t=>`<span class="${k==='good'?'yes':'no'}">${esc(t)}</span>`).join('')).join('')}</div>`
}
function ratingMark(value,suffix='/10'){
  const empty=value==null||value==='';
  return `<span class="rating-mark"><span aria-hidden="true">★</span> <b>${empty?'—':f1(value)}</b><span>${suffix}</span></span>`
}
function ratingDetails(r,label){
  const score=avg(r);
  const suffix=label==='Latest rating'?' latest':'/10';
  return `<button class="rating-toggle" aria-expanded="false" aria-label="${label}, ${score===null?'unrated':f1(score)+' out of 10'}. Show category scores">
    ${score===null?'Unrated':ratingMark(score,suffix)}
  </button>
  <div class="nx-menu review-popup score-panel" role="group" aria-label="Category ratings" popover="manual" hidden>
    ${CATS.map(k=>`<div class="score-row">${ratingMark(r[k])} ${CN[k]}</div>`).join('')}
  </div>`
}
function verdictUI(m,s){
  const tags=k=>{
    const counts=new Map();
    for(const r of m.reviews)for(const t of new Set(r[k]))counts.set(t,(counts.get(t)||0)+1);
    if(!counts.size)return '';
    return `<h4>${k==='good'?'Readers praise':'Common complaints'}</h4><div class="review-tags">${[...counts].sort((a,b)=>b[1]-a[1]).slice(0,6).map(([t,n])=>`<span class="${k==='good'?'yes':'no'}">${esc(t)} <small>${n}</small></span>`).join('')}</div>`
  };
  const top=s.scored.filter(x=>recommendation(avg(x))==='yes'&&x.text.trim())
    .sort((a,b)=>avg(b)-avg(a)||b.t-a.t)[0];
  const peak=Math.max(1,...s.bins);
  return `<aside class="reader-verdict" tabindex="-1"><h3>Reader verdict</h3>
    ${s.total?`<div class="decision ${s.tone}"><b>${s.percent}%</b> recommend <strong>${s.label}</strong></div>
      <div class="ratio">${Object.keys(verdictNames).map(k=>`<i class="${k}" style="flex:${s.counts[k]}"></i>`).join('')}</div>
      <div class="legend">${Object.entries(verdictNames).map(([k,v])=>`<span class="${k}">${v} ${s.counts[k]}</span>`).join('')}</div>`:'<p>Rate a review to see your verdict.</p>'}
    ${tags('good')}${tags('bad')}
    ${s.total?`<h4>Reviewer scores</h4><div class="histogram">${s.bins.map((n,i)=>`<span title="${i+1}/10 · ${n} reviews" aria-label="${i+1} out of 10, ${n} reviews"><i style="height:${n*58/peak}px"></i>${i+1}</span>`).join('')}</div>`:''}
    ${top?`<div class="top-quote"><strong class="yes">${thumbIcon('yes')} Top positive review</strong><p>“${esc(top.text.slice(0,145))}${top.text.length>145?'…':''}”</p><button data-jump="review-${esc(top.id)}">Read review ↗</button></div>`:''}
    ${m.reviews.length?`<button class="all-reviews" data-jump="all">Read all ${m.reviews.length} review${m.reviews.length===1?'':'s'}</button>`:''}
  </aside>`
}

function filterReviews(feed){
  const kind=feed.querySelector('[data-filter-review][aria-pressed=true]')?.dataset.filterReview||'all';
  const done=feed.querySelector('[data-complete-only]')?.getAttribute('aria-pressed')==='true';
  const rows=[...feed.querySelectorAll('.review-card')];
  for(const r of rows)r.hidden=(kind!=='all'&&r.dataset.tone!==kind)||(done&&r.dataset.completed!=='true');
  feed.querySelector('.no-results').hidden=!rows.length||rows.some(r=>!r.hidden);
}
function closeReviewMenu(){
  const menu=$('.review-popup:not([hidden])');
  if(!menu)return;
  menu.hidePopover?.();
  menu.hidden=true;
  menu.previousElementSibling.setAttribute('aria-expanded','false');
  const del=menu.querySelector('.dng');
  if(del){delete del.dataset.confirm;del.innerHTML='<i>×</i>Delete'}
}
document.addEventListener('pointerdown',e=>{
  if(!e.target.closest('.review-more,.rating-toggle,.review-popup'))closeReviewMenu()
});
addEventListener('keydown',e=>{
  const menu=$('.review-popup:not([hidden])');
  if(menu&&e.key==='Escape'){
    e.preventDefault();
    closeReviewMenu();
    menu.previousElementSibling.focus({preventScroll:true})
  }
},true);
addEventListener('scroll',()=>{
  if($('#page').hidden)return;
  const menu=$('.review-popup:not([hidden])');
  if(menu&&Math.abs(menu.previousElementSibling.getBoundingClientRect().top-menu.anchorTop)>1)closeReviewMenu()
},true);
addEventListener('resize',closeReviewMenu);
addEventListener('hashchange',closeReviewMenu);
document.addEventListener('focusin',e=>{
  const menu=$('.review-popup:not([hidden])');
  if(menu&&!menu.contains(e.target)&&e.target!==menu.previousElementSibling)closeReviewMenu()
});
$('#page').addEventListener('click',e=>{
  const b=e.target.closest('button');
  if(!b)return;
  const feed=$('#page .review-feed');
  if(!feed)return;
  if(b.matches('.rating-toggle,.review-more')){
    const menu=b.nextElementSibling,open=menu.hidden;
    closeReviewMenu();
    if(!open)return;
    b.setAttribute('aria-expanded','true');
    menu.hidden=false;
    menu.showPopover?.();
    const r=b.getBoundingClientRect();
    menu.anchorTop=r.top;
    menu.style.left=Math.max(8,Math.min(innerWidth-menu.offsetWidth-8,r.left))+'px';
    const below=r.bottom+4,above=r.top-menu.offsetHeight-4;
    const top=below+menu.offsetHeight>innerHeight-8&&above>=8?above:below;
    menu.style.top=Math.max(8,Math.min(top,innerHeight-menu.offsetHeight-8))+'px';
    revealMenu(menu,r.left+r.width/2,top===above?r.top:r.bottom);
    [...menu.querySelectorAll('button')].find(x=>x.offsetWidth)?.focus({preventScroll:true})
  }else if(b.matches('[data-filter-review],[data-complete-only],[data-jump]')){
    if(b.hasAttribute('data-complete-only'))b.setAttribute('aria-pressed',String(b.getAttribute('aria-pressed')!=='true'));
    else if(b.dataset.jump!=='verdict'){
      for(const f of feed.querySelectorAll('[data-filter-review]'))f.setAttribute('aria-pressed',String(f.dataset.filterReview===(b.dataset.filterReview||'all')));
      if(b.dataset.jump)feed.querySelector('[data-complete-only]')?.setAttribute('aria-pressed','false')
    }
    filterReviews(feed);
    if(b.dataset.jump){
      const target=b.dataset.jump==='verdict'?feed.querySelector('.reader-verdict'):b.dataset.jump==='all'?feed.querySelector('.review-filters'):feed.querySelector('[data-review="'+b.dataset.jump.slice(7)+'"]');
      target?.scrollIntoView({block:'start'});
      target?.focus({preventScroll:true})
    }
  }
});

/**
 * Builds the review section of a title page.
 *
 * Args:
 *   m (Object): Title record.
 *
 * Returns:
 *   string: HTML.
 */
function reviewsUI(m,stats) {

  const i=cur();
  if(!draft||draft.i!==i) draft={ ...reviewDraft(m),i };
  const d=draft;

  const SN={ characters: 'Chars',art: 'Art',story: 'Story',world: 'World' },clip='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"/></svg>';

  const tile=k => `<label><span class="sl">${SN[k]}</span><span class="vr"><b class="${d[k]===''? 'e':''}">${d[k]===''? '–':d[k]}</b><small>/10</small></span><i><u style="${barT(d[k])}"></u></i><select data-d="${k}" aria-label="${CN[k]}"><option value="">–</option>${Array.from({ length: 10 },(_,j) => j+1).map(v => `<option value="${v}" ${String(d[k])===String(v)? 'selected':''}>${v}</option>`).join('')}${d[k]!==''&&!Number.isInteger(+d[k])?`<option selected value="${+d[k]}">${+d[k]}</option>`:''}<option value="decimal">＋ Decimal…</option></select></label>`;

  const tagSel=k => !tagBank(k).length? `<button type="button" class="tagadd" data-rv="custom:${k}">＋ ${k==='good'? 'Positive':'Negative'}</button>`:`<select class="tag-select" data-tag="${k}" aria-label="Add ${k==='good'? 'positive':'negative'} tag"><option value="">＋ ${k==='good'? 'Positive':'Negative'}</option>${tagBank(k).map(t => `<option value="${esc(t)}">${esc(t)}</option>`).join('')}<option value="__custom">＋ Custom…</option></select>`;

  const chips=k => d[k].map((t,j) => `<button type="button" class="chip ${k}" data-rv="rm:${k}:${j}">${esc(t)} ×</button>`).join('');

  const composer=`<div class="reviewbox"><h3>${d.id? 'Edit review':'Write a review'}</h3>
 <div class="rs">${CATS.map(tile).join('')}<div class="st" aria-label="Overall rating"><div class="so"><span class="sl">Overall rating</span><span class="vr"><b id="dov">${avg(d)===null? '–':f1(avg(d))}</b><small>/10</small></span></div><i><u id="dob" style="${barT(avg(d))}"></u></i><p class="ov-n">Auto-average of the scores you set. Pillars left blank are skipped.</p></div></div>
 <label style="display:flex;align-items:center;gap:12px;margin:12px 0">Covers<select class="tag-select" style="flex:1;min-width:0;max-width:320px" aria-label="Review coverage" data-coverage>${coverageOptions(d,m)}</select></label>
 <div class="rmeta"><select data-d="mode" aria-label="Mode"><option ${d.mode==='Reading'? 'selected':''}>Reading</option><option ${d.mode==='Finished'? 'selected':''}>Finished</option><option ${d.mode==='Re-reading'? 'selected':''}>Re-reading</option></select><input data-d="context" value="${esc(d.context)}" placeholder="Context, e.g. Tournament arc" aria-label="Context"></div>
 <textarea data-d="text" rows="3" placeholder="Your thoughts at this point in the story…">${esc(d.text)}</textarea>
 <div class="tags">${chips('good')}${chips('bad')}${tagSel('good')}${tagSel('bad')}</div>
 ${d.attachments.length? `<div class="atts">${d.attachments.map((k,j) => `<div><img loading="lazy" decoding="async" src="${src({ cover: k })}" alt="Attachment ${j+1}"><button type="button" data-rv="unattach:${j}" aria-label="Remove attachment">×</button></div>`).join('')}</div>`:''}
 <input type="file" id="reviewFiles" accept="image/*" multiple hidden>
 <div class="ract"><button type="button" data-rv="draft">Save draft</button><button type="button" data-rv="discard">${armD? 'Tap again':'Discard'}</button><button type="button" data-rv="attach">${clip}Attach</button>${d.id? '<button type="button" data-rv="cancel">Cancel</button>':''}<button type="button" class="post" data-rv="post">${d.id? 'Save':'Post'}</button></div></div>`;

  const all=[...m.reviews].sort((a,b)=>a.t-b.t||(+a.ch||0)-(+b.ch||0)),n=all.length;
  const pin=all.find(x=>x.pinned),rest=all.filter(x=>x!==pin);
  let name='You';
  try{name=localStorage.getItem('shelf.ui.name')||name}catch{}
  const initials=$('#um_me')?.textContent||name[0];
  const row=x=>{
    const tone=recommendation(avg(x)),at=x.attachments||[];
    const chapter=x.ch!==''&&x.ch!=null?+x.ch:null;
    const progress=x.coverage|| (chapter===null?'':`Ch. ${chapter}`);
    const completed=x.mode==='Finished'||(+m.total>0&&chapter>=+m.total);
    const id=esc(x.id);
    return `<article class="review-card" data-review="${id}" data-tone="${tone}" data-completed="${completed}" tabindex="-1">
      <div class="review-by"><span class="monogram">${esc(initials)}</span>
        <div><strong>${esc(name)}</strong><small title="${esc(when(x.t))}">${esc(ago(x.t)||when(x.t))}</small></div>
        ${x.pinned?'<span class="pinned">Pinned</span>':''}
        <button class="review-more" aria-label="Review actions" aria-expanded="false">⋯</button>
        <div class="nx-menu review-popup review-menu" popover="manual" hidden>
          <button data-rv="pin:${id}"><i>⚐</i>${x.pinned?'Unpin':'Pin'}</button>
          <button data-rv="ed:${id}"><i>✎</i>Edit</button>
          <hr><button class="dng" data-rv="del:${id}"><i>×</i>Delete</button>
        </div>
      </div>
      <div class="review-meta">
        ${tone?`<span class="rec ${tone}">${thumbIcon(tone)} ${verdictNames[tone]}</span>`:''}
        ${ratingDetails(x,'Overall rating')}
        ${progress?`<span>${esc(progress)}</span>`:''}
        <span class="review-mode">${esc(x.mode||'Reading')}</span>
        ${x.context?`<span>${esc(x.context)}</span>`:''}
      </div>
      ${x.text?`<p>${esc(x.text)}</p>`:''}
      ${at.length?`<div class="review-photos">${at.map(k=>`<img src="${src({cover:k})}" alt="Review attachment">`).join('')}</div>`:''}
      ${reviewTags(x)}
    </article>`
  };
  const ord=rvDesc?[...rest].reverse():rest;
  const tb=rest.length>1?`<button class="feed-sort" data-ai="order">${rvDesc?'Newest first':'Oldest first'} ⇅</button>`:'';
  const full=n?(pin?row(pin):'')+ord.map(row).join(''):'<p class="empty">No reviews yet. Write your first impressions at this chapter.</p>';
  const filters=n?`<div class="review-filters" role="group" aria-label="Filter reviews">
    ${Object.entries({all:'All',...verdictNames}).map(([k,v])=>`<button data-filter-review="${k}" aria-pressed="${k==='all'}">${v} <span>${k==='all'?n:stats.counts[k]}</span></button>`).join('')}
    <button data-complete-only aria-pressed="false">Completed only</button>
  </div>`:'';

  const comp=cmpOpen||!!d.id,hasDraft=!!(m.reviewDraft||(!d.id&&(d.coverage||d.text.trim()||d.context.trim()||d.good.length||d.bad.length||CATS.some(q => d[q]!==''))));

  const side=`<button class="sx-a" data-ai="compose">${comp? (d.id? 'Cancel':'Close'):hasDraft? 'Resume draft':'Write review'}</button>`;

  return `<section class="review-feed" aria-label="Reviews"><div class="review-list">
    <div class="feed-head"><h3>${n} ${n===1?'review':'reviews'}</h3>${tb}${side}</div>
    ${revBox(m)}
        ${comp?composer:''}${filters}${full}<p class="no-results" hidden>No reviews match these filters.</p>
    </div>${verdictUI(m,stats)}</section>`

}

const LV=v => v<6? 'L':v<7.5? 'M':'H',LW={ L: 'rough',M: 'decent',H: 'great' };

const doneAt=m => m.status==='Completed'? (+m.doneAt>0? +m.doneAt:+m.read>0? +m.read:+m.total>0? +m.total:0):0;

function journey(m) {
  const hues={Reading:155,Backlog:40,Completed:265,Dropped:355,Ongoing:150,Hiatus:25,Cancelled:335};
  const badge=(key,text,label)=>`<span data-f="${key}" title="${label}" style="--h:${(key==='rel'&&text==='Completed'?174:hues[text])??218}">${esc(text||'Unknown')}</span>`;
  const tags=GS(m).map(g=>`<span>${esc(g)}</span>`).join('');
  return {
    badges:`<div class="jr jctl">${badge('rel',m.rel,'Release status')}${badge('status',m.status,'Reading status')}</div>`,
    genres:tags?`<div class="gn"><h4>Genres</h4>${tags}</div>`:''
  }

}

function revBox(m) {
  const rc=[...new Set(m.reviews.filter(x => x.ch!==''&&x.ch!=null).map(x => +x.ch))].filter(x => !isNaN(x)).sort((a,b) => a-b);
  if(!rc.length) return '';
  return `<div class="rvch" aria-label="Chapters you reviewed"><b>Reviewed at</b><div class="rvl">${rc.map(c => `<span>Ch. ${c}</span>`).join('')}</div></div>`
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

const flush=k => {
  const key=k[0]+'i',t=String(draft[key]||'').trim().slice(0,60);
  if(t&&draft[k].length<20&&!draft[k].some(x => x.toLowerCase()===t.toLowerCase())) draft[k].push(t);
  draft[key]=''
},fin=m => {
  const L=[...m.reviews].sort((a,b) => b.t-a.t).find(x => avg(x)!==null);
  CATS.forEach(k => m[k]=L? L[k]:'');
  m.updated=Date.now();
  save();
  draw()
};

function saveReviewDraft(m) {
  m.reviewDraft=normalDraft(draft);
  m.updated=Date.now();
  save();
  warn('Review draft saved.')
}

$('#page').addEventListener('input',e => {
  const k=e.target.dataset.d;
  if(!k||!draft||CATS.includes(k)&&e.target.value==='decimal') return;
  draft[k]=e.target.value;
  if(CATS.includes(k)) paintOv()
});

$('#page').addEventListener('change',async e => {
  if(e.target.matches('[data-coverage]')&&draft){
    const select=e.target,value=select.value;
    let coverage=value.slice(6);
    if(value==='custom'){
      const input=prompt('Review a chapter, range or section. For example 42, 0–200 or First half.',draft.coverage||'');
      coverage=input===null?null:parseCoverage(input);
      if(input!==null&&!coverage)alert('Use a non-negative chapter, an ascending range or a label up to 60 characters.');
    }
    if(coverage!==null&&value!=='original'){
      draft.coverage=coverage;
      draft.ch='';
    }
    select.innerHTML=coverageOptions(draft,list[cur()]);
    return
  }


  const k=e.target.dataset.d;
  if(k&&draft) {
    if(CATS.includes(k)&&e.target.value==='decimal'){
      const raw=prompt('Enter a rating from 1 to 10, e.g. 8.75',String(draft[k]));
      const value=raw?.trim().replace(',','.');
      if(!/^\d+(?:\.\d{1,2})?$/.test(value)||+value<1||+value>10){
        e.target.value=draft[k];if(raw!=null)alert('Use 1 to 10 with up to two decimal places.');return
      }
      if(!Array.from(e.target.options).some(o=>o.value===String(+value)))e.target.add(new Option(+value,+value),e.target.options.length-1)
      e.target.value=+value
    }
    draft[k]=e.target.value;
    if(CATS.includes(k)) {
      paintOv();
      const b=e.target.parentElement.querySelector('b'),u=e.target.parentElement.querySelector('u');
      if(b) {
        b.textContent=e.target.value||'–';
        b.classList.toggle('e',!e.target.value)
      }
      if(u) u.style.cssText=barT(e.target.value)
    }
  }

  const tg=e.target.dataset.tag;
  if(tg&&e.target.value) {
    let t=e.target.value;
    if(t==='__custom') {
      t=prompt('Create a reusable '+(tg==='good'? 'positive':'negative')+' tag:','');
      if(t&&t.trim()) {
        t=t.trim().slice(0,60);
        saveTag(tg,t)
      }
    }
    if(t&&t!=='__custom'&&!draft[tg].some(x => x.toLowerCase()===t.toLowerCase())) draft[tg].push(t);
    page()
  }

});

$('#page').addEventListener('click',e => {
  const b=e.target.closest('[data-rv]');
  if(!b) return;
  const [a,x,y]=b.dataset.rv.split(':'),m=list[cur()];
  if(!m) return;

  // Posted reviews act independently of the new-review composer.
  if(b.closest('.review-menu')){
    const review=m.reviews.find(q=>q.id===x);
    if(!review||!ready)return;
    if(a==='del'&&!b.dataset.confirm){
      b.dataset.confirm='true';
      b.textContent='Confirm delete';
      return
    }
    closeReviewMenu();
    if(a==='ed'){
      draft={...blank(cur()),...review,good:[...review.good],bad:[...review.bad],attachments:[...(review.attachments||[])]};
      armD=false;
      page();
      const input=$('#page [data-d=text]');
      input?.focus({preventScroll:true});
      input?.scrollIntoView({block:'center'})
    }else if(a==='pin'){
      const pin=!review.pinned;
      m.reviews.forEach(q=>q.pinned=q===review&&pin);
      m.updated=Date.now();
      save();
      const card=$('#page [data-review="'+x+'"]');
      card?.scrollIntoView({block:'nearest'});
      card?.focus({preventScroll:true})
    }else if(a==='del'){
      m.reviews.splice(m.reviews.indexOf(review),1);
      if(m.reviewDraft?.id===x)m.reviewDraft=null;
      if(draft?.id===x){
        draft={...reviewDraft(m),i:cur()};
        cmpOpen=armD=false
      }
      fin(m)
    }
    return
  }
  if(!draft)return;
  if(a==='attach') {
    $('#reviewFiles').click()
  }
  else if(a==='custom') {
    let t=prompt('Create a '+(x==='good'? 'positive':'negative')+' tag:','');
    if(t&&t.trim()) {
      t=t.trim().slice(0,60);
      saveTag(x,t);
      if(!draft[x].some(q => q.toLowerCase()===t.toLowerCase())) draft[x].push(t)
    }
    page()
  }
  else if(a==='unattach') {
    draft.attachments.splice(+x,1);
    page()
  }
  else if(a==='draft') {
    saveReviewDraft(m);
    page()
  }
  else if(a==='discard') {
    const has=draft.coverage||draft.text.trim()||draft.context.trim()||draft.good.length||draft.bad.length||draft.attachments.length||draft.id||m.reviewDraft||CATS.some(q => draft[q]!=='');
    if(has&&!armD) {
      armD=true;
      page();
      setTimeout(() => {
        if(armD) {
          armD=false;
          page()
        }
      },3000);
      return
    }
    armD=false;
    m.reviewDraft=null;
    draft=blank(cur());
    cmpOpen=false;
    save();
    page()
  }
  else if(a==='rm') {
    draft[x].splice(+y,1);
    page()
  }
  else if(a==='cancel') {
    draft={ ...blank(cur()),i: cur() };
    cmpOpen=false;
    page()
  }
  else if(a==='post') {
    if(!ready) return;
    const d=draft,r={ id: d.id||'r'+Date.now().toString(36)+Math.random().toString(36).slice(2,5),t: d.id? d.t:Date.now(),...reviewPosition(d,m),mode: d.mode||'Reading',context: d.context||'',...Object.fromEntries(CATS.map(k => [k,d[k]===''? '':Math.min(10,Math.max(1,+d[k]||1))])),text: d.text.trim(),good: d.good,bad: d.bad,attachments: d.attachments||[],pinned: d.id? !!((m.reviews.find(q => q.id===d.id)||{}).pinned):false };

    if(!(r.text||r.good.length||r.bad.length||r.attachments.length||CATS.some(k => r[k]!==''))) {
      warn('Add a rating, a note, a tag or an attachment first.');
      { const box=e.target.closest('.ract'); if(box&&!box.querySelector('.rv-err')) box.insertAdjacentHTML('beforeend','<p class="rv-err" role="alert">Add a rating, a note, a tag or an attachment first.</p>') }
      return
    }

    m.reviews=d.id? m.reviews.map(q => q.id===d.id? r:q):[r,...m.reviews];
    if(!d.id||m.reviewDraft?.id===d.id)m.reviewDraft=null;
    draft={ ...reviewDraft(m),i: cur() };
    cmpOpen=false;
    fin(m)
  }

});

$('#page').addEventListener('change',async e => {


  if(e.target.id!=='reviewFiles'||!e.target.files.length) return;

  const files=[...e.target.files].slice(0,Math.max(0,12-draft.attachments.length));

  for(const file of files) {
    try {
      const data=await shrink(file),key='r'+Date.now().toString(36)+Math.random().toString(36).slice(2,7);
      await putCover(key,data);
      draft.attachments.push(key)
    } catch(err) {
      warn('One attachment could not be added.')
    }
  }

  page();
  e.target.value='';

});

['#warn','#note'].forEach(s => {
  const el=$(s);
  let a,b;
  new MutationObserver(() => {
    clearTimeout(a);
    clearTimeout(b);
    el.style.opacity='';
    const t=el.textContent;
    if(!t||/…$/.test(t)) return;
    a=setTimeout(() => {
      el.style.transition='opacity .4s';
      el.style.opacity=0;
      b=setTimeout(() => {
        el.textContent='';
        el.style.opacity=''
      },400)
    },Math.min(8000,Math.max(5000,3000+t.length*45)))
  }).observe(el,{ childList: true,characterData: true,subtree: true })
});


// Measure only after placement so menus near an edge grow from their trigger.
function revealMenu(menu,x,y){
  if(!menu.animate||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const left=parseFloat(menu.style.left),top=parseFloat(menu.style.top);
  const dx=Math.max(0,Math.min(x-left,menu.offsetWidth));
  const dy=Math.max(0,Math.min(y-top,menu.offsetHeight));
  menu.style.transformOrigin=dx+'px '+dy+'px';
  menu.animate([{opacity:0,scale:'.9'},{opacity:1,scale:'1'}],
    shelfMotion.timing(165))
}
