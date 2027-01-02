/* What a review covers, and how its scores and verdicts look. */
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

const LV=v => v<6? 'L':v<7.5? 'M':'H',LW={ L: 'rough',M: 'decent',H: 'great' };

const doneAt=m => m.status==='Completed'? (+m.doneAt>0? +m.doneAt:+m.read>0? +m.read:+m.total>0? +m.total:0):0;

function revBox(m) {
  const rc=[...new Set(m.reviews.filter(x => x.ch!==''&&x.ch!=null).map(x => +x.ch))].filter(x => !isNaN(x)).sort((a,b) => a-b);
  if(!rc.length) return '';
  return `<div class="rvch" aria-label="Chapters you reviewed"><b>Reviewed at</b><div class="rvl">${rc.map(c => `<span>Ch. ${c}</span>`).join('')}</div></div>`
}
