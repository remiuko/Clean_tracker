/* Manhwa shelf - Reviews UI, journey, archetypes, overview */
/**
 * Builds the review section of a title page.
 *
 * Args:
 *   m (Object): Title record.
 *
 * Returns:
 *   string: HTML.
 */
function reviewsUI(m) {

  const i=cur();
  if(!draft||draft.i!==i) draft={ ...reviewDraft(m),i };
  const d=draft;

  const SN={ characters: 'Chars',art: 'Art',story: 'Story',world: 'World' },clip='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21.44 11.05l-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48"/></svg>';

  const tile=k => `<label><span class="sl">${SN[k]}</span><span class="vr"><b class="${d[k]===''? 'e':''}">${d[k]===''? '–':d[k]}</b><small>/10</small></span><i><u style="${barT(d[k])}"></u></i><select data-d="${k}" aria-label="${CN[k]}"><option value="">–</option>${Array.from({ length: 10 },(_,j) => j+1).map(v => `<option value="${v}" ${String(d[k])===String(v)? 'selected':''}>${v}</option>`).join('')}</select></label>`;

  const tagSel=k => !tagBank(k).length? `<button type="button" class="tagadd" data-rv="custom:${k}">＋ ${k==='good'? 'Positive':'Negative'}</button>`:`<select class="tag-select" data-tag="${k}" aria-label="Add ${k==='good'? 'positive':'negative'} tag"><option value="">＋ ${k==='good'? 'Positive':'Negative'}</option>${tagBank(k).map(t => `<option value="${esc(t)}">${esc(t)}</option>`).join('')}<option value="__custom">＋ Custom…</option></select>`;

  const chips=k => d[k].map((t,j) => `<button type="button" class="chip ${k}" data-rv="rm:${k}:${j}">${esc(t)} ×</button>`).join('');

  const composer=`<div class="reviewbox"><h3>${d.id? 'Edit review':'Write a review'}</h3>
 <div class="rs">${CATS.map(tile).join('')}<div class="st" aria-label="Overall rating"><div class="so"><span class="sl">Overall rating</span><span class="vr"><b id="dov">${avg(d)===null? '–':f1(avg(d))}</b><small>/10</small></span></div><i><u id="dob" style="${barT(avg(d))}"></u></i><p class="ov-n">Auto-average of the scores you set. Pillars left blank are skipped.</p></div></div>
 <div class="rmeta"><select data-d="mode" aria-label="Mode"><option ${d.mode==='Reading'? 'selected':''}>Reading</option><option ${d.mode==='Finished'? 'selected':''}>Finished</option><option ${d.mode==='Re-reading'? 'selected':''}>Re-reading</option></select><input data-d="context" value="${esc(d.context)}" placeholder="Context, e.g. Tournament arc" aria-label="Context"></div>
 <textarea data-d="text" rows="3" placeholder="Your thoughts at this point in the story…">${esc(d.text)}</textarea>
 <div class="tags">${chips('good')}${chips('bad')}${tagSel('good')}${tagSel('bad')}</div>
 ${d.attachments.length? `<div class="atts">${d.attachments.map((k,j) => `<div><img loading="lazy" decoding="async" src="${src({ cover: k })}" alt="Attachment ${j+1}"><button type="button" data-rv="unattach:${j}" aria-label="Remove attachment">×</button></div>`).join('')}</div>`:''}
 <input type="file" id="reviewFiles" accept="image/*" multiple hidden>
 <div class="ract"><button type="button" data-rv="draft">Save draft</button><button type="button" data-rv="discard">${armD? 'Tap again':'Discard'}</button><button type="button" data-rv="attach">${clip}Attach</button>${d.id? '<button type="button" data-rv="cancel">Cancel</button>':''}<button type="button" class="post" data-rv="post">${d.id? 'Save':'Post'}</button></div></div>`;

  const pinI='<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 17v5"/><path d="M9 10.8a2 2 0 0 1-1.1 1.8l-1.8.9A2 2 0 0 0 5 15.2V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.8a2 2 0 0 0-1.1-1.8l-1.8-.9a2 2 0 0 1-1.1-1.8V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/></svg>';

  const all=[...m.reviews].sort((a,b) => a.t-b.t||(+a.ch||0)-(+b.ch||0)),n=all.length,dl=new Map();
  let pv=null;

  all.forEach(x => {
    const a=avg(x);
    dl.set(x.id,a!==null&&pv!==null? a-pv:null);
    if(a!==null) pv=a
  });

  const pin=all.find(x => x.pinned),rest=all.filter(x => x!==pin);

  const row=(x,k) => {

    const a=avg(x),c=a===null? '#6b7681':scol(a),dv=dl.get(x.id),at=x.attachments||[],ctx=x.context||'',chap=x.ch!==''&&x.ch!=null? 'Ch. '+x.ch:'',chip=ctx||chap,tx=[x.mode,ctx? chap:'',when(x.t)].filter(Boolean).map(esc).join(' · ');

    const dd=dv==null? '':Math.abs(dv)<.05? '<span class="dl eq">±0</span>':`<span class="dl ${dv>0? 'up':'dn'}">${dv>0? '+':'−'}${f1(Math.abs(dv))}</span>`,sg=CATS.filter(q => x[q]!=='');

    return `<div class="cm ${k}"><div class="av" style="color:${c};border-color:${c}55;background:${c}14">${a===null? '–':f1(a)}</div><div class="cb">${x.pinned? `<div class="pn">${pinI}<span>Pinned</span></div>`:''}<div class="cm-m"><strong>You</strong>${chip? `<span class="cp">${esc(chip)}</span>`:''}<span class="cm-t">${tx}</span>${dd}</div>${sg.length? `<div class="sg">${sg.map(q => `<span>${SN[q]} <b style="color:${scol(x[q])}">${f1(x[q])}</b></span>`).join('')}</div>`:''}${x.text? `<p class="cm-p">${esc(x.text)}</p>`:''}${x.good.length||x.bad.length? `<div class="tg2">${x.good.map(t => `<span class="tag good">${esc(t)}</span>`).join('')}${x.bad.map(t => `<span class="tag bad">${esc(t)}</span>`).join('')}</div>`:''}${at.length? `<div class="review-photos">${at.map(k2 => `<img src="${src({ cover: k2 })}" alt="Review attachment">`).join('')}</div>`:''}<div class="ac"><button data-rv="pin:${esc(x.id)}" aria-pressed="${!!x.pinned}">${pinI}${x.pinned? 'Unpin':'Pin'}</button><button data-rv="ed:${esc(x.id)}">Edit</button><button data-rv="del:${esc(x.id)}">${armR===x.id? 'Tap again':'Delete'}</button></div></div></div>`
  };

  const ord=rvDesc?[...rest].reverse():rest;
  const tb=rest.length>1? `<button class="feed-sort" data-ai="order">${rvDesc?'Newest first':'Oldest first'} ⇅</button>`:'';
  const full=n?(pin?row(pin,'pin'):'')+ord.map(x=>row(x,'entry')).join(''):'<p class="empty">No reviews yet. Write your first impressions at this chapter.</p>';

  const comp=cmpOpen||!!d.id,hasDraft=!!(m.reviewDraft||(!d.id&&(d.text.trim()||d.context.trim()||d.good.length||d.bad.length||CATS.some(q => d[q]!==''))));

  const side=`<button class="sx-a" data-ai="compose">${comp? (d.id? 'Cancel':'Close'):hasDraft? 'Resume draft':'Write review'}</button>`;

  return `<section class="sx review-feed" aria-label="Reviews">
    <div class="feed-head"><h3 class="sx-t static"><b>Reviews</b> <span class="ct">${n}</span></h3>${tb}${side}</div>
    <div class="sx-b">${comp?composer:''}${full}</div></section>`

}

const LV=v => v<6? 'L':v<7.5? 'M':'H',LW={ L: 'rough',M: 'decent',H: 'great' };

const doneAt=m => m.status==='Completed'? (+m.doneAt>0? +m.doneAt:+m.read>0? +m.read:+m.total>0? +m.total:0):0;

function journey(m) {

  const dn=doneAt(m),rd=m.read===''? '–':m.read;

  const b=m.status==='Completed'? 'Finished at ch. '+(dn||'–'):m.status==='Dropped'? 'Dropped at ch. '+rd:m.status==='Backlog'? 'In backlog at ch. '+rd:'';

  const hue=g => { let h=0; for(const c of g.toLowerCase()) h=(h*31+c.charCodeAt(0))%360; return h };
  const gn=GS(m).map(g => `<span style="--h:${hue(g)}">${esc(g)}</span>`).join('');

  const rs=`<select class="jsel" data-f="rel" aria-label="Release status"><option value="">–</option>${RELS.map(x => `<option ${x===m.rel? 'selected':''}>${x}</option>`).join('')}</select>`,ss=`<select class="jsel" data-f="status" aria-label="Reading status">${TABS.map(x => `<option value="${x}" ${x===m.status? 'selected':''}>${L(x)}</option>`).join('')}</select>`;

  return `<div class="jr jctl">${rs}${ss}</div>${b? `<div class="jr"><span>${esc(b)}</span></div>`:''}${gn? `<div class="gn">${gn}</div>`:''}`
}

function revBox(m) {
  const rc=[...new Set(m.reviews.filter(x => x.ch!==''&&x.ch!=null).map(x => +x.ch))].filter(x => !isNaN(x)).sort((a,b) => a-b);
  if(!rc.length) return '';
  return `<div class="rvch" aria-label="Chapters you reviewed"><b>Reviewed at</b><div class="rvl" tabindex="0">${rc.map(c => `<span>Ch. ${c}</span>`).join('')}</div></div>`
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
  if(!k||!draft) return;
  draft[k]=e.target.value;
  if(CATS.includes(k)) paintOv()
});

$('#page').addEventListener('change',async e => {

  const k=e.target.dataset.d;
  if(k&&draft) {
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
  if(!b||!draft) return;
  const [a,x,y]=b.dataset.rv.split(':'),m=list[cur()];
  if(!m) return;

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
    const has=draft.text.trim()||draft.context.trim()||draft.good.length||draft.bad.length||draft.attachments.length||draft.id||m.reviewDraft||CATS.some(q => draft[q]!=='');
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
  else if(a==='ed') {
    const r=m.reviews.find(q => q.id===x);
    if(r) {
      draft={ ...blank(cur()),...r,good: [...r.good],bad: [...r.bad],attachments: [...(r.attachments||[])] };
      page();
      $('#page [data-d=text]').scrollIntoView({ block: 'center' })
    }
  }
  else if(a==='pin') {
    const r=m.reviews.find(q => q.id===x);
    if(r&&ready) {
      const was=!!r.pinned;
      m.reviews.forEach(q => q.pinned=false);
      r.pinned=!was;
      save();
      page()
    }
  }
  else if(a==='del') {
    if(armR!==x) {
      armR=x;
      page();
      return
    }
    armR=null;
    if(!ready) return;
    m.reviews=m.reviews.filter(q => q.id!==x);
    fin(m)
  }
  else if(a==='post') {
    if(!ready) return;
    const d=draft,r={ id: d.id||'r'+Date.now().toString(36)+Math.random().toString(36).slice(2,5),t: d.id? d.t:Date.now(),ch: d.id&&d.ch!==''? Math.max(0,+d.ch||0):(+m.read||0),mode: d.mode||'Reading',context: d.context||'',...Object.fromEntries(CATS.map(k => [k,d[k]===''? '':Math.min(10,Math.max(1,+d[k]||1))])),text: d.text.trim(),good: d.good,bad: d.bad,attachments: d.attachments||[],pinned: d.id? !!((m.reviews.find(q => q.id===d.id)||{}).pinned):false };

    if(!(r.text||r.good.length||r.bad.length||r.attachments.length||CATS.some(k => r[k]!==''))) {
      warn('Add a rating, a note, a tag or an attachment first.');
      { const box=e.target.closest('.ract'); if(box&&!box.querySelector('.rv-err')) box.insertAdjacentHTML('beforeend','<p class="rv-err" role="alert">Add a rating, a note, a tag or an attachment first.</p>') }
      return
    }

    m.reviews=d.id? m.reviews.map(q => q.id===d.id? r:q):[r,...m.reviews];
    m.reviewDraft=null;
    draft={ ...blank(cur()),i: cur() };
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


draw();
start();
