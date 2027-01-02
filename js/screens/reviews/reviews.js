/* Reviews: the list, the form fields and their buttons. */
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
  if($('#page').hidden&&location.hash!=='#data/reviews')return;
  const menu=$('.review-popup:not([hidden])');
  if(menu&&Math.abs(menu.previousElementSibling.getBoundingClientRect().top-menu.anchorTop)>1)closeReviewMenu()
},true);
addEventListener('resize',closeReviewMenu);
addEventListener('hashchange',closeReviewMenu);
document.addEventListener('focusin',e=>{
  const menu=$('.review-popup:not([hidden])');
  if(menu&&!menu.contains(e.target)&&e.target!==menu.previousElementSibling)closeReviewMenu()
});
document.addEventListener('click',e=>{
  const b=e.target.closest('button');
  if(!b)return;
  if(!b.closest('#page,#reviews'))return;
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
  }
});

function reviewsUI(m){
  const n=m.reviews.length;
  const last=[...m.reviews].sort((a,b)=>b.t-a.t)[0];
  const scope=last?.coverage||(last?.ch!=null&&last.ch!==''?'Ch. '+last.ch:'');
  return `<section class="review-feed review-summary"><div class="review-list">
    <div class="feed-head"><h3>${n} review${n===1?'':'s'}</h3>
    <button data-studio="write">${m.reviewDraft?'Resume draft':'Review title'}</button>
    <button data-studio="view">View reviews →</button></div>
    <div class="review-pillars">${CATS.map(k=>`<span>${CN[k]} <b>${m[k]===''?'—':f1(m[k])}</b></span>`).join('')}</div>
    ${last?`<small class="rvch">Last reviewed ${esc([scope,when(last.t)].filter(Boolean).join(' · '))}</small>`:''}
  </div></section>`
}

function composeReview(m){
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
 ${d.attachments.length? `<div class="atts">${d.attachments.map((k,j) => `<div><img decoding="async" data-cover="${esc(k)}" alt="Attachment ${j+1}"><button type="button" data-rv="unattach:${j}" aria-label="Remove attachment">×</button></div>`).join('')}</div>`:''}
 <input type="file" id="reviewFiles" accept="image/*" multiple hidden>
 <div class="ract"><button type="button" data-rv="draft">Save draft</button><button type="button" data-rv="discard">${armD? 'Tap again':'Discard'}</button><button type="button" data-rv="attach">${clip}Attach</button>${d.id? '<button type="button" data-rv="cancel">Cancel</button>':''}<button type="button" class="post" data-rv="post">${d.id? 'Save':'Post'}</button></div></div>`;

  return composer
}

function reviewRow(m,x,index){
    const tone=recommendation(avg(x)),at=x.attachments||[];
    const chapter=x.ch!==''&&x.ch!=null?+x.ch:null;
    const progress=x.coverage|| (chapter===null?'':`Ch. ${chapter}`);
    const completed=x.mode==='Finished'||(+m.total>0&&chapter>=+m.total);
    const id=esc(x.id);
    return `<article class="review-card" data-book="${index}" data-review="${id}" data-tone="${tone}" data-completed="${completed}" tabindex="-1">
      <div class="review-by">
        <button class="review-title" data-title-index="${index}">${esc(m.title)}</button>
        <small>${esc(when(x.t))}</small>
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
      ${x.text.length>300?`<details class="full-review"><summary>${esc(x.text.slice(0,155))}…</summary><p>${esc(x.text)}</p></details>`:x.text?`<p>${esc(x.text)}</p>`:''}
      ${at.length?`<div class="review-photos">${at.map(k=>`<img data-cover="${esc(k)}" alt="Review attachment">`).join('')}</div>`:''}
      ${reviewTags(x)}
    </article>`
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
  redraw()
};

function saveReviewDraft(m) {
  m.reviewDraft=normalDraft(draft);
  m.updated=Date.now();
  save();
  warn('Review draft saved.')
}

reviewStudio.on('input',e => {
  const k=e.target.dataset.d;
  if(!k||!draft||CATS.includes(k)&&e.target.value==='decimal') return;
  draft[k]=e.target.value;
  if(CATS.includes(k)) paintOv()
});

reviewStudio.on('change',async e => {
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
    select.innerHTML=coverageOptions(draft,list[reviewStudio.index()]);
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
    reviewStudio.paint()
  }

});

reviewStudio.on('click',e => {
  const b=e.target.closest('[data-rv]');
  if(!b) return;
  const [a,x,y]=b.dataset.rv.split(':'),m=list[b.closest('[data-book]')?.dataset.book??reviewStudio.index()];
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
      reviewStudio.open(m,review)
    }else if(a==='pin'){
      const pin=!review.pinned;
      m.reviews.forEach(q=>q.pinned=q===review&&pin);
      m.updated=Date.now();
      save();
    }else if(a==='del'){
      m.reviews.splice(m.reviews.indexOf(review),1);
      if(m.reviewDraft?.id===x)m.reviewDraft=null;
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
    reviewStudio.paint()
  }
  else if(a==='unattach') {
    draft.attachments.splice(+x,1);
    reviewStudio.paint()
  }
  else if(a==='draft') {
    saveReviewDraft(m);
    reviewStudio.finish()
  }
  else if(a==='discard') {
    const has=draft.coverage||draft.text.trim()||draft.context.trim()||draft.good.length||draft.bad.length||draft.attachments.length||draft.id||m.reviewDraft||CATS.some(q => draft[q]!=='');
    if(has&&!armD) {
      armD=true;
      reviewStudio.paint();
      setTimeout(() => {
        if(armD) {
          armD=false;
          reviewStudio.paint()
        }
      },3000);
      return
    }
    armD=false;
    m.reviewDraft=null;
    reviewStudio.finish();
    save()
  }
  else if(a==='rm') {
    draft[x].splice(+y,1);
    reviewStudio.paint()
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
    reviewStudio.posted(r);
    fin(m)
  }

});

reviewStudio.on('change',async e => {


  if(e.target.id!=='reviewFiles'||!e.target.files.length) return;

  const current=draft;
  const files=[...e.target.files].slice(0,Math.max(0,12-draft.attachments.length));

  for(const file of files) {
    try {
      const data=await shrink(file),key='r'+Date.now().toString(36)+Math.random().toString(36).slice(2,7);
      await putCover(key,data);
      if(current!==draft)return;
      current.attachments.push(key)
    } catch(err) {
      warn('One attachment could not be added.')
    }
  }

  reviewStudio.paint();
  e.target.value='';

});
