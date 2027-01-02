/* The form that adds or edits a title, including its cover frame. */
let drag=null;

const reframe=() => {
  const f=$('#f').elements;
  $('#prev').style.cssText=look({ fit: f.fit.value,pos: f.pos.value,zoom: f.zoom.value })
};

$('#f').oninput=e => {
  if(['zoom','fit'].includes(e.target.name)) reframe()
};

$('#f').onpointerdown=e => {
  if(e.target.id!=='prev') return;
  e.preventDefault();
  e.target.setPointerCapture(e.pointerId);
  drag={ x: e.clientX,y: e.clientY,p: xy($('#f').elements.pos.value) }
};

$('#f').onpointermove=e => {
  if(!drag) return;
  const b=$('#frame').getBoundingClientRect(),c=v => Math.round(Math.max(0,Math.min(100,v)));
  $('#f').elements.pos.value=c(drag.p[0]-(e.clientX-drag.x)/b.width*100)+' '+c(drag.p[1]-(e.clientY-drag.y)/b.height*100);
  reframe()
};

$('#f').onpointerup=$('#f').onpointercancel=() => {
  drag=null
};

$('#f').addEventListener('click',e => {
  if(e.target.id!=='rs') return;
  const f=$('#f').elements;
  f.zoom.value=1;
  f.pos.value='50 50';
  f.fit.value='cover';
  reframe()
});

// True until the form's close event has run, which is after the dialog itself is gone.
// `editing` is a list position, so the list must not change before then.
let formOpen=false,editing=null,pic=null;
holdUpdates(() => formOpen);

function open_(i,section='',manual=false) {
  if(!ready) return;
  editing=i;
  const dlgEl=$('#dlg');
  dlgEl.classList.toggle('manual-add',!!manual);
  const m=i===null? clean({}):list[i];

  const inp=(k,l,x='type="number" min="0" step="any"') => `<label>${l}<input name="${k}" value="${esc(m[k])}" ${x}></label>`;

  pic=[];

  $('#f').innerHTML=`<label>Title<div class="tsw"><input name="title" value="${esc(m.title)}" required autocomplete="off" placeholder="${manual?'Enter title':'Type to search '+(window.TRK&&(editing===null? TRK.nov():TRK.nov(m))? 'novels':'AniList')}"><span class="tsi" aria-hidden="true">⌕</span><div id="ts_res" hidden></div></div></label><input type="hidden" name="genre" value="${esc(m.genre)}"><input type="hidden" name="al" value="${esc(m.al||'')}"><input type="hidden" name="mal" value="${esc(m.mal||'')}"><input type="hidden" name="latest" value="${esc(m.latest)}"><div id="frame"><img id="prev" alt="Cover preview, drag to reposition" draggable="false" style="${look(m)}" ${hasCover(m.cover)? `data-cover="${esc(m.cover)}" data-eager`:'hidden'}></div><input type="hidden" name="pos" value="${xy(m.pos).join(' ')}"><input type="hidden" name="fit" value="${m.fit==='contain'? 'contain':'cover'}"><div class="cvp"><div class="cvr"><small>Drag the preview to reposition</small><button type="button" id="rs" class="ghost">Reset</button></div><div class="cvr"><span>Cover size</span><div class="seg" role="group" aria-label="Cover size"><button type="button" data-fit="cover" aria-pressed="${m.fit==='contain'? 'false':'true'}">Fill</button><button type="button" data-fit="contain" aria-pressed="${m.fit==='contain'? 'true':'false'}">Fit</button></div></div><div class="zrow"><div class="cvr"><span>Zoom</span><b id="zv"></b></div><input type="range" class="zr" name="zoom" min="1" max="3" step="0.05" value="${zoomOf(m)}" aria-label="Zoom"></div><div class="cvr"><span>Cover quality</span><div class="seg" role="group" aria-label="Cover quality"><button type="button" data-cq="standard" title="Up to about 400 KB" aria-pressed="${cq()==='high'? 'false':'true'}">Standard</button><button type="button" data-cq="high" title="Up to about 800 KB" aria-pressed="${cq()==='high'? 'true':'false'}">High</button></div></div></div><label class="addpic"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M13 4H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-8M3 17l5-5 5 5 4-4 4 4M19 2v6m-3-3h6"/><circle cx="9" cy="8" r="1"/></svg><span>${hasCover(m.cover)? 'Add images':'Add cover'}</span><input type="file" id="pic" accept="image/*" multiple></label><small id="picn"></small><div class="two"><label>Status<select name="status">${TABS.map(s => `<option value="${s}" ${s===m.status? 'selected':''}>${L(s)}</option>`).join('')}</select></label><label>Release<select name="rel"><option value="">Unknown</option>${RELS.map(r => `<option value="${r}" ${r===m.rel? 'selected':''}>${r}</option>`).join('')}</select></label></div><div class="two">${inp('read','Chapters read')}${inp('total','Total chapters')}</div><label>Link (where you read it)<input name="link" type="url" inputmode="url" autocomplete="off" placeholder="Paste a page link" value="${esc(m.link||'')}"></label><label>More reading links<textarea name="links" rows="2" inputmode="url" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="One link per line">${esc(m.links)}</textarea></label><small id="f_rn"></small>
<div class="bar"><button class="main" value="save">Save title</button><button value="x" formnovalidate>Cancel</button>${i===null? '':'<button type="button" id="del">Delete</button>'}</div>`;

  dlgEl.returnValue='';
  window.setupTitleEditor(m,section);
  dlgEl.showModal();
  formOpen=true;
  window.sizeEditorTitle()
}
window.openManualAdd=(prefill='') => {
  open_(null,'',true);
  const t=$('#f [name=title]');
  if(t&&prefill) { t.value=prefill; window.sizeEditorTitle(); }
  if(t&&!matchMedia('(pointer:coarse)').matches) t.focus();
};

$('#dlg').onclose=() => {
  formOpen=false;
  $('#dlg').classList.remove('manual-add');
  if($('#dlg').returnValue!=='save') return;
  const fd=Object.fromEntries(new FormData($('#f')));
  const prior=list[editing]||{},m=clean({ ...prior,...fd });
  if(!m.title) return;
  const keys=[prior.cover,...extra(prior)].filter(Boolean);
  m.cover=prior.cover||'';
  m.gallery=prior.gallery||'';

  if(pic&&pic.length&&ready) {
    pic.forEach((d,n) => {
      const k='c'+Date.now().toString(36)+n+Math.random().toString(36).slice(2,6);
      keys.push(k);
      putCover(k,d)
    });
    m.cover=keys[0];
    m.gallery=keys.slice(1).join(',')
  }

  const o=list[editing]||{},t=Date.now();
  if(m.status!==prior.status) m.doneAt=m.status==='Completed'?(m.read!==''?m.read:m.total):'';
  m.added=editing===null? t:o.added;
  m.updated=t;
  m.readAt=m.read!==(editing===null? '':o.read)? t:o.readAt;

  if(editing===null&&window.TRK&&TRK.cur()) m.kind=TRK.cur();
  editing===null? addTitle(m):replaceTitle(editing,m);
  save()
};

$('#f').addEventListener('input',e => {
  if(e.target.name!=='links') return;
  const wrong=e.target.value.split(/\s+/).find(s => s&&!linkLines(s));
  e.target.setCustomValidity(wrong? `“${wrong.slice(0,60)}” isn’t a web link.`:'')
});

$('#f').addEventListener('change',e => {
  if(!e.target||e.target.name!=='link') return;
  const t=$('#f [name=title]'),v=e.target.value.trim();
  if(!t||t.value.trim()||!/^https?:\/\//i.test(v)) return;
  try {
    const seg=new URL(v).pathname.split('/').filter(Boolean).filter(x => !/^(novel|novels|book|series|read|chapter|ch)$/i.test(x)&&!/^\d+$/.test(x)).pop()||'';
    t.value=decodeURIComponent(seg).replace(/\.[a-z]{2,4}$/i,'').replace(/[-_]+/g,' ').replace(/\b\w/g,c => c.toUpperCase()).trim()
  } catch(_) { }
});

async function prepareCoverFiles(files) {
  const imgs=[...files].filter(f=>!f.type||f.type.startsWith('image/'));
  if(!imgs.length) return;
  const target=pic,save_=$('#f button.main')||$('#f button[value=save]');
  if(save_) save_.disabled=true;
  $('#picn').textContent='Preparing images…';

  for(const f of imgs) {
    try {
      target.push(await shrink(f))
    } catch(x) {
      warn('One image couldn’t be read.')
    }
  }

  if(target!==pic)return;
  if(save_) save_.disabled=false;
  $('#picn').textContent=target.length? target.length+(target.length===1?' image':' images')+' ready':'Couldn’t prepare this image. Try a JPEG or PNG.';
  if(target[0]) { const sp=$('#f .addpic span'); if(sp) sp.textContent='Add images' }
  if(target[0]&&$('#prev').hidden) {
    $('#prev').src=target[0];
    $('#prev').hidden=false
  }
}

$('#f').onchange=async e => {
  if(e.target.id!=='pic'||!e.target.files.length) return;
  await prepareCoverFiles(e.target.files)
};

/* Drag-and-drop cover upload onto #frame */
(()=>{
  const f=$('#f');
  if(!f)return;
  const hit=e=>e.target.closest?.('#frame');
  f.addEventListener('dragover',e=>{
    const fr=hit(e);if(!fr)return;
    e.preventDefault();fr.classList.add('drag-over')
  });
  f.addEventListener('dragleave',e=>{
    const fr=hit(e);if(!fr)return;
    if(!fr.contains(e.relatedTarget))fr.classList.remove('drag-over')
  });
  f.addEventListener('drop',e=>{
    const fr=hit(e);if(!fr)return;
    e.preventDefault();fr.classList.remove('drag-over');
    if(e.dataTransfer?.files?.length)prepareCoverFiles(e.dataTransfer.files)
  });
})();

$('#f').onclick=e => {
  if(e.target.id==='del') {
    if(!e.target.dataset.sure) {
      e.target.dataset.sure=1;
      e.target.textContent='Tap again to delete';
      return
    }
    const idx=editing,removed=list[idx];
    removeTitles([idx]);
    $('#dlg').close();
    save();
    if(removed&&window.nxToast){
      window.nxToast('Deleted “'+removed.title+'”',()=>{
        addTitle(removed,idx);
        save()
      })
    }
  }
};


$('#add').onclick=() => open_(null);
