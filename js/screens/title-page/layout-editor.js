/* Manhwa shelf - Customise studio: title-page layout editor and separate trackers */
/* Customise studio: title-page layout editor + separate trackers (webnovels, anime, ...) */
(() => {
const $1=s => document.querySelector(s),$$=(s,r=document) => [...r.querySelectorAll(s)];
const LK='shelf.ui.layout';
const jget=(k,d) => { try { const v=JSON.parse(localStorage.getItem(k)||''); return v&&typeof v==='object'? v:d } catch(_) { return d } };
const jset=(k,v) => { try { localStorage.setItem(k,JSON.stringify(v)) } catch(e) { saveFailed('your tracker or layout changes',e) } };
const EYE='<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1.5 12S5.5 5 12 5s10.5 7 10.5 7-4 7-10.5 7S1.5 12 1.5 12z"/><circle cx="12" cy="12" r="3"/></svg>';
const EYEOFF='<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3l18 18M10.6 5.1A10 10 0 0112 5c6.5 0 10.5 7 10.5 7a17 17 0 01-3.2 3.9M6.6 6.6A17 17 0 001.5 12S5.5 19 12 19a10 10 0 004.2-.9"/></svg>';
const COG='<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0"/><circle cx="16" cy="6" r="2"/><circle cx="10" cy="12" r="2"/><circle cx="18" cy="18" r="2"/></svg>';
const PEN='<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z"/></svg>';
const LBL={ hd: 'Header card',desc: 'Description',reviews: 'Reviews' };
const SW=['#1f2937','#14332a','#1d2a4a','#3b1f3f','#46301a','#4a1f26','#2b2f36','#0f4c5c'];

/* ---------- title-page layout ---------- */
let LAY=jget(LK,{ blocks: {},order: {} }); LAY.blocks=LAY.blocks||{}; LAY.order=LAY.order||{};
let editOn=false;
const saveLay=() => jset(LK,LAY);
const isHidden=id => SHOWN.hidden('tp_'+id);
const pg=() => $1('#page');
const mk=(t,c,h) => { const e=document.createElement(t); e.className=c; e.innerHTML=h; return e };
const obs=new MutationObserver(() => run());
const watch=() => { const p=pg(); if(p) obs.observe(p,{ childList: true }) };

function arrangeBlocks(p) {
  $$('[data-lay]',p).forEach(c => {
    const saved=LAY.order[c.dataset.lay]||[],kids=[...c.children].filter(k => k.dataset.blk);
    const at=id => { const i=saved.indexOf(id); return i<0? 1e3+kids.findIndex(k => k.dataset.blk===id):i };
    kids.slice().sort((a,b) => at(a.dataset.blk)-at(b.dataset.blk)).forEach(k => c.appendChild(k))
  });
}

// Settings and the on-page editor share the same saved block order.
function setOrder(group,keys) {
  LAY.order[group]=keys;
  saveLay();
  arrangeBlocks(pg());
  decorate()
}
function tag(p) {
  p.querySelector('.hd').dataset.blk='hd';
  const mc=p.querySelector('.mc');
  if(mc) {
    mc.dataset.lay='mc';
    mc.querySelector('.review-feed').dataset.blk='reviews';
  }
  arrangeBlocks(p);
  $$('[data-blk]',p).forEach(applyBlock);
  p.querySelectorAll(':scope>.lay-open').forEach(x => x.remove())
}

function applyBlock(el) {
  const b=LAY.blocks[el.dataset.blk]||{};
  el.classList.toggle('lay-plain',b.style==='plain');
  el.classList.toggle('lay-col',b.style==='colour');
  if(b.style==='colour'&&b.color) el.style.setProperty('--lc',b.color); else el.style.removeProperty('--lc');
  // Saved block sizes must never introduce a nested scroller on the title page.
  if(el.dataset.blk==='hd') el.style.minHeight=b.h? b.h+'px':'';
  if(el.dataset.blk==='desc') {
    if(b.h) el.style.setProperty('--synopsis-lines',Math.max(1,Math.floor(b.h/24)));
    else el.style.removeProperty('--synopsis-lines')
  }
  el.style.width=b.w&&b.w<100? b.w+'%':'';
  const stat=el.dataset.blk!=='reviews'&&b.open==='always';
  el.classList.toggle('lay-static',stat);
  if(stat) {
    if(el.matches('details')) el.open=true;
    else if(el.matches('section.sx.min')) { const t=el.querySelector('.sx-t[data-ai]:not(.static)'); if(t) setTimeout(() => t.click(),0) }
  }
}

function decorate() {
  const p=pg(); if(!p||!p.querySelector('.hd')) return;
  obs.disconnect();
  try {
    $$('.lay-strip,.lay-top',p).forEach(x => x.remove());
    p.classList.toggle('lay-edit',editOn);
    const op=p.querySelector(':scope>.lay-open'); if(op) op.classList.toggle('on',editOn);
    if(!editOn) return;
    const bk=p.querySelector(':scope>.back');
    (bk||p.firstElementChild).after(mk('div','lay-top','<b>Editing this page</b><span>Move, hide or restyle any block</span><button data-stu="reset">Reset</button><button data-stu="toggle" class="main">Done</button>'));
    $$('[data-blk]',p).forEach(el => {
      const id=el.dataset.blk,hid=isHidden(id),par=el.parentElement,row=par.dataset.lay==='props',mv=par.dataset.lay&&par.dataset.lay!=='';
      const kids=[...par.children].filter(k => k.dataset.blk),ix=kids.indexOf(el);
      const st=mk('div','lay-strip'+(row? ' sm':'')+(hid? ' off':''),`<span>${esc(LBL[id]||id)}</span>`+(mv&&ix>0? `<button data-stu="up" data-id="${id}" aria-label="Move up">↑</button>`:'')+(mv&&ix<kids.length-1? `<button data-stu="down" data-id="${id}" aria-label="Move down">↓</button>`:'')+`<button data-stu="hide" data-id="${id}" aria-label="${hid? 'Show':'Hide'}">${hid? EYE:EYEOFF}</button>`+(row? '':`<button data-stu="cfg" data-id="${id}" aria-label="Box settings">${COG}</button>`));
      el.before(st)
    })
  } finally { watch() }
}

function run() {
  const p=pg(); if(!p) return;
  const hd=p.querySelector('.hd'); if(!hd||hd.dataset.blk) return;
  obs.disconnect();
  try { tag(p) } catch(e) { console.error(e) }
  watch(); decorate()
}

function move(id,dir) {
  const p=pg(),el=p.querySelector(`[data-blk="${id}"]`); if(!el) return;
  let s=dir<0? el.previousElementSibling:el.nextElementSibling;
  while(s&&!s.dataset.blk) s=dir<0? s.previousElementSibling:s.nextElementSibling;
  if(!s) return;
  obs.disconnect(); dir<0? s.before(el):s.after(el);
  // Keep slots for conditional blocks that this particular title doesn't have.
  const par=el.parentElement,group=par.dataset.lay;
  const visible=[...par.children].map(c=>c.dataset.blk).filter(Boolean);
  const saved=LAY.order[group]||[];
  let i=0;
  const merged=saved.map(key=>visible.includes(key)?visible[i++]:key);
  LAY.order[group]=merged.concat(visible.slice(i));
  saveLay(); decorate()
}

function toggleHide(id) {
  SHOWN.toggle('tp_'+id);
  decorate()
}

function resetLay() {
  LAY={ blocks: {},order: {} }; saveLay();
  SHOWN.reset(id => id.startsWith('tp_'));
  redraw()
}

/* ---------- dialogs ---------- */
document.body.insertAdjacentHTML('beforeend','<dialog id="lay_dlg" class="stu"></dialog>');

function cfgHtml(id) {
  const b=LAY.blocks[id]||{},st=b.style||'default',op=b.open||'drop',h=b.h||0,w=b.w||100;
  const seg=(k,v,l,on) => `<button data-lc="${k}:${v}" aria-pressed="${on}">${l}</button>`;
  return `<h3>${esc(LBL[id]||id)}</h3><p class="mut">Changes apply instantly.</p>
<div class="g">Box style</div><div class="seg2">${seg('style','default','Default',st==='default')}${seg('style','plain','No box',st==='plain')}${seg('style','colour','Coloured',st==='colour')}</div>
${st==='colour'? `<div class="sw">${SW.map(c => `<button data-lc="color:${c}" style="background:${c}" aria-pressed="${b.color===c}" aria-label="${c}"></button>`).join('')}<input type="color" data-lcc value="${b.color||'#1f2937'}" aria-label="Custom colour"></div>`:''}
${id!=='desc'?'':`<div class="g">Opens as</div><div class="seg2">${seg('open','drop','Dropdown',op==='drop')}${seg('open','always','Always open',op==='always')}</div>`}
${id==='reviews'?'':`<div class="g">${id==='hd'?'Minimum height':'Preview height'}</div><div class="seg2">${[[0,'Auto'],[120,'Short'],[220,'Medium'],[360,'Tall']].map(([v,l]) => seg('h',v,l,h===v)).join('')}</div>
<input type="range" min="60" max="600" step="10" value="${h||220}" data-lcr="h" aria-label="Custom height">`}
<div class="g">Width</div><div class="seg2">${[[100,'Full'],[75,'¾'],[50,'½']].map(([v,l]) => seg('w',v,l,w===v)).join('')}</div>
<div class="row2"><button data-lc="reset:1">Reset this block</button><button data-lc="close:1" class="main">Done</button></div>`
}
let cfgId='';
function openCfg(id) { cfgId=id; const d=$1('#lay_dlg'); d.innerHTML=cfgHtml(id); if(!d.open) d.showModal() }
function setB(k,v) {
  const b=LAY.blocks[cfgId]=LAY.blocks[cfgId]||{};
  if(k==='h'||k==='w') v=+v;
  if(k==='color') b.style='colour';
  if(k==='h'&&!v) delete b.h; else if(k==='w'&&v>=100) delete b.w; else b[k]=v;
  saveLay();
  const el=pg().querySelector(`[data-blk="${cfgId}"]`); if(el) applyBlock(el)
}

function openLayout() {
  document.querySelectorAll('dialog[open]').forEach(d => d.close());
  if(!onTitlePage()) {
    if(!list.length) { warn('Add a title first, then you can edit its page layout.'); return }
    location.hash=titleLink(list[0])
  }
  editOn=true; setTimeout(() => { run(); decorate() },50)
}

/* ---------- events ---------- */
document.addEventListener('click',e => {
  const t=e.target;
  const sum=t.closest&&t.closest('.lay-static>summary,.lay-static .sx-t[data-ai]');
  if(sum) { e.preventDefault(); e.stopPropagation(); return }
  const lc=t.closest&&t.closest('[data-lc]');
  if(lc) {
    const [k,v]=lc.dataset.lc.split(':');
    if(k==='close') { $1('#lay_dlg').close(); return }
    if(k==='reset') { delete LAY.blocks[cfgId]; saveLay(); const el=pg().querySelector(`[data-blk="${cfgId}"]`); if(el) { el.removeAttribute('style'); el.classList.remove('lay-plain','lay-col','lay-static'); applyBlock(el) } }
    else setB(k,v);
    $1('#lay_dlg').innerHTML=cfgHtml(cfgId); return
  }
  const a=t.closest&&t.closest('[data-stu]'); if(!a) return;
  const act=a.dataset.stu,id=a.dataset.id;
  if(act==='layout') openLayout();
  else if(act==='toggle') { editOn=!editOn; decorate() }
  else if(act==='reset') { if(confirm('Reset this page layout to the default?')) resetLay() }
  else if(act==='resetlay') { if(confirm('Reset the title-page layout to the default?')) resetLay() }
  else if(act==='up') move(id,-1);
  else if(act==='down') move(id,1);
  else if(act==='hide') toggleHide(id);
  else if(act==='cfg') openCfg(id)
});
document.addEventListener('input',e => {
  const r=e.target.closest&&e.target.closest('[data-lcr]');
  if(r) { setB('h',r.value); return }
  if(e.target.matches&&e.target.matches('[data-lcc]')) { setB('color',e.target.value) }
});
/* a block that is always open: dropdown arrows stay out of the way */
addEventListener('hashchange',() => { if(!onTitlePage()) { editOn=false } });

watch(); run();
window.STUDIO={openLayout,setOrder,order:group=>LAY.order[group]||[]};

})();
