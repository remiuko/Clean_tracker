/* The Showcase palette panel, its buttons, and adding images. */
(() => {
  // Only accept colour values. Previewing never writes to the Showcase.
  const panel=$('#focalPanel'),preview=$('#focalPreview'),status=$('#focalStatus');
  const apply=$('#focalApply'),file=$('#focalFile');
  let pending=null;
  function previewTheme(data){
    const roles=['primary','secondary','accent','highlight','base'];
    pending=null;
    apply.disabled=preview.hidden=true;
    if(!data||!roles.every(k=>typeof data[k]==='string'&&/^#[0-9a-f]{6}$/i.test(data[k]))){
      status.textContent='Send a palette from Focal or import its exported JSON file.';
      return;
    }
    pending=Object.fromEntries(roles.map(k=>[k,data[k]]));
    const p=pending,tokens=scTokens(p);
    preview.style.background='radial-gradient(ellipse at 90% 20%,'+p.primary+',transparent 65%),linear-gradient(130deg,'+p.base+','+p.secondary+')';
    Object.assign(preview.firstElementChild.style,{background:p.base,color:p.highlight});
    Object.assign(preview.querySelector('span').style,{background:p.accent,color:tokens['--text-on-accent']});
    status.textContent='Preview only. Applying replaces colour edits for the current image.';
    apply.disabled=preview.hidden=false;
  }
  function readTheme(){
    try{previewTheme(JSON.parse(localStorage.getItem('focal-theme-v1')))}
    catch{previewTheme(null)}
  }
  panel.addEventListener('toggle',()=>{if(panel.open)readTheme()});
  window.addEventListener('storage',e=>{
    if(panel.open&&e.key==='focal-theme-v1')readTheme();
  });
  $('#focalLoad').onclick=()=>file.click();
  file.onchange=async()=>{
    const selected=file.files[0];
    file.value='';
    if(!selected)return;
    previewTheme(null);
    try{
      if(selected.size<1000000)previewTheme(JSON.parse(await selected.text()).theme?.roles);
    }catch{}
    if(!pending)status.textContent='Choose a Focal JSON export with all five colour roles.';
  };
  apply.onclick=()=>{
    if(!pending||!scCurrent()||SC.drag||SC.goal!=null){
      status.textContent='Wait for a Showcase image to settle and try again.';
      return;
    }
    SCP.ov[scCurrent().id]={...pending};
    scLs('sc.ov',JSON.stringify(SCP.ov));
    scApply(SCP.ov[scCurrent().id]);
    status.textContent='Applied. Choose Use automatic to restore Focal analysis.';
  };
  $('#focalRetry').onclick=async()=>{
    const m=scCurrent();
    if(!m||SC.drag||SC.goal!=null)return;
    const id=m.id;
    const replace=!!scCustom(id);
    if(replace&&!confirm('Replace this image’s saved palette or region with automatic colours?'))return;
    await scBatch([m],true,replace);
  };
  $('#focalAll').onclick=()=>scBatch(scAll(),true);
  $('#focalOpen').onclick=()=>{
    const current=scCurrent(),src=current&&scSource(current.id);
    if(!src||SC.drag||SC.goal!=null)return;
    const channelId=Array.from(crypto.getRandomValues(new Uint32Array(4)),n=>n.toString(16).padStart(8,'0')).join('');
    const channel=new BroadcastChannel('focal-'+channelId);
    const timeout=setTimeout(()=>channel.close(),60000);
    channel.onmessage=({data})=>{
      if(data!=='ready')return;
      channel.postMessage(src);
      channel.close();clearTimeout(timeout);
    };
    window.open('../Colour-extraction-test/?v=12#showcase='+channelId,'_blank','noopener');
  };
  function refreshPreferences(){
    const next=scReadPreferences();
    if(next.key===scPrefs.key)return;
    scPrefs=next;
    $('#focalProgress').textContent='';
    scTheme(scCurrent());
  }
  window.addEventListener('storage',e=>{if(!e.key||e.key.startsWith('focal-'))refreshPreferences()});
  window.addEventListener('focus',refreshPreferences);
  $('#sc_studio').addEventListener('toggle',()=>{
    if($('#sc_studio').open){SC.hold=Date.now()+8000;scUpdatePanel()}
  });
})();

(() => {

  $('#panelAuto').onclick=()=>{
    scLiving=!scLiving;
    scLs('sc.living',scLiving?'on':'off');
    updatePanelLights();
    if(scLiving)scTheme(scCurrent());
  };
  $('#sceneAuto').onclick=()=>{
    scAtmos.enabled=!scAtmos.enabled;
    scLs('sc.atmos',scAtmos.enabled?'on':'off');
    scAtmos.scene=null;
    if(!scAtmos.enabled)scSetTpl(scAtmos.manual,false);
    else {scNotify();scTheme(scCurrent())}
  };
  function updateConnection(){
    for(const b of document.querySelectorAll('[data-tp]')){
      if(!VISUALS.get(b.dataset.tp).artwork)continue;
      b.disabled=!navigator.onLine;
      b.title=b.disabled?'Available online':'';
    }
    const choice=VISUALS.has(scAtmos.scene?.tpl)?scAtmos.scene.tpl:scAtmos.manual;
    if(VISUALS.get(choice).artwork)scSetTpl(choice,false);
  }
  addEventListener('online',updateConnection);
  addEventListener('offline',updateConnection);
  scSetTpl(SCP.tpl,false);
  if(!navigator.onLine)updateConnection();
  const last=scJ('sc.last',null);
  if(last&&last.primary) scApply(last);

  $('#sc_backgrounds').onclick=$('#sc_tabs').onclick=e => {
    const b=e.target.closest('[data-tp]');
    if(b&&!b.disabled&&(+b.dataset.tp!==SCP.tpl||(!scAtmos.enabled&&scAtmos.manual!==SCP.tpl))) scSetTpl(+b.dataset.tp,true)
  };

  $('#sc_sw').onclick=e => {
    const b=e.target.closest('[data-hex]');
    if(!b) return;
    const v=b.querySelector('b'),o=v.textContent;
    scCopy(b.dataset.hex,() => {
      v.textContent='Copied';
      setTimeout(() => v.textContent=o,1100)
    })
  };

  $('#sc_css').onclick=e => {
    const b=e.currentTarget,css=scExport();
    if(!css) return;
    scCopy(css,() => {
      b.textContent='Copied';
      setTimeout(() => b.textContent='Copy production CSS',1400)
    })
  };

  const sec=$('#sc'),hasF=e => [...(e.dataTransfer?.types||[])].includes('Files');

  ['dragenter','dragover'].forEach(t => sec.addEventListener(t,e => {
    if(hasF(e)) {
      e.preventDefault();
      sec.classList.add('dz')
    }
  }));

  sec.addEventListener('dragleave',e => {
    if(!sec.contains(e.relatedTarget)) sec.classList.remove('dz')
  });

  sec.addEventListener('drop',e => {
    if(!hasF(e)) return;
    e.preventDefault();
    sec.classList.remove('dz');
    window.scAdd&&window.scAdd([...e.dataTransfer.files].filter(f => f.type.startsWith('image/')))
  })
})();

(() => {
  const st=$('#sc_stage'),fi=$('#sc_f');
  addEventListener('resize',() => {
    if(SC.n&&st.clientWidth&&st.clientWidth!==SC.w) scLay()
  });
  if(window.ResizeObserver){
    let scRaf=0;
    new ResizeObserver(() => {
      if(!scRaf) scRaf=requestAnimationFrame(()=>{scRaf=0;if(SC.n&&st.clientWidth&&st.clientWidth!==SC.w) scLay(false)});
    }).observe(st);
  }

  ['pointerdown','touchstart','wheel'].forEach(t => st.addEventListener(t,() => {
    SC.hold=Date.now()+8000;
    SC.tgt=null
  },{ passive: true }));


  st.addEventListener('mouseenter',() => SC.hold=Date.now()+8000);
  st.addEventListener('focusin',() => SC.hold=Date.now()+8000);

  st.addEventListener('keydown',e => {
    if(e.target.closest('.sccapbox')||e.altKey||e.ctrlKey||e.metaKey)return;
    if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
      e.preventDefault();
      SC.hold=Date.now()+8000;
      scGo(e.key==='ArrowRight'?1:-1)
    }else if(e.key==='Enter'&&!e.target.closest('button'))scOpen()
  });

  st.addEventListener('click',e => {
    const n=e.target.closest('[data-sc]');
    if(n) {
      scGo(+n.dataset.sc);
      return
    }
    const f=e.target.closest('.sci');
    if(!f) return;
    if(f.classList.contains('on')) {
      if(!SC.manage) scOpen(); else $('#sc').classList.toggle('zm')
    } else scTo(+f.dataset.a)
  });

  $('#sc_add').onclick=() => fi.click();

  $('#sc_man').onclick=() => {
    SC.manage=!SC.manage;
    if(scLiving)updatePanelLights();
    $('#sc').classList.toggle('mg',SC.manage);
    $('#sc_mt').hidden=!SC.manage;
    $('#sc_man').innerHTML=SC.manage? ICN.check+' Done':ICN.sliders+' Manage';
    renderShowcaseOrder();
    if(!SC.manage) $('#sc').classList.remove('zm');
    SC.uiK=null;
    scUi(Math.round(SC.pos))
  };

  const setupShowcaseSort=()=>Sortable.create($('#sc_order'),{
draggable: 'figure',animation: 150,delay: 150,delayOnTouchOnly: true,forceFallback: true,fallbackOnBody: true,
    onEnd: async e => {
      if(e.oldIndex===e.newIndex) return;
      const ids=[...e.to.querySelectorAll('figure')].map(f => f.dataset.id),man=scMan(),by=new Map(man.map(x => [x.id,x])),nx=ids.map(id => by.get(id)).filter(Boolean);
      if(nx.length===man.length) await scSave(nx)
    }  
});

  if(window.Sortable)setupShowcaseSort();
  else document.getElementById('dragLibrary').addEventListener('load',()=>{
    setupShowcaseSort();
    if(ready&&sortOn())redraw()
  },{once:true});

  const scAdd=async fs => {
    if(!fs.length||!ready) return;
    const man=scMan(),initialCount=man.length,b=$('#sc_add');
    b.disabled=true;
    let k=0;

    for(const f of fs) {
      b.textContent='…';b.title=`Adding ${++k} of ${fs.length}`;
      try {
        const im=await createImageBitmap(f),mx=Math.max(im.width,im.height),mn=Math.min(im.width,im.height),id='s'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),
          full=f.type==='image/gif'
            // GIFs are stored untouched: compressing would keep only the first frame.
            ? await new Promise((ok,no) => {
              if(f.size>15e6) return no(new Error('GIF over 15 MB'));
              const r=new FileReader();
              r.onload=() => ok(r.result);
              r.onerror=no;
              r.readAsDataURL(f)
            })
            : await shrink(f,{ lim: 800000,maxd: Math.min(mx,Math.max(2200,1100*mx/mn)) });
        await putCover(id+'t',thumbOf(im));
        await putCover(id+'m',midOf(im));
        await putCover(id,full);
        man.push({ id,w: im.width,h: im.height })
      } catch(x) {
        warn('One image couldn’t be added. GIFs must be under 15 MB.')
      }
    }

    await scSave(man);
    if(man.length>initialCount)scBatch(man.slice(initialCount));
    b.disabled=false;
    b.textContent='+'
  };
  window.scAdd=scAdd;
  fi.onchange=e => {
    const fs=[...e.target.files];
    e.target.value='';
    scAdd(fs)
  };

  $('#sc_mt').onclick=async e => {
    const a=e.target.closest('[data-sm]')?.dataset.sm;
    if(!a||!SC.n) return;
    const man=scMan(),j=SC.i%SC.n;
    let gone=[];

    if(a==='del') {
      if(!confirm('Remove this image from the showcase?')) return;
      const [r]=man.splice(j,1);
      gone=[r.id,r.id+'t',r.id+'s',r.id+'m'];
    }

    await scSave(man);

    await removePictures(gone)
  };

  const v=$('#sc_view');

  window.scOpen=() => {
    if(!SC.n) return;
    scShow();
    if(!v.open) v.showModal()
  };

  // Share the track's full-size URL while open, then release the viewer's
  // reference so a hidden dialog never pins a previously visited image.
  v.addEventListener('close',()=>{
    if(v.open)return;
    const im=$('#sc_vi');
    im.removeAttribute('src');
    delete im.dataset.key;
    trimShowcase()
  });
  window.scShow=() => {
    const m=SC.items[SC.i%SC.n],im=$('#sc_vi');
    const key=covers[m.id]?m.id:m.id+'t';
    im.dataset.key=key;
    im.src=scUrl(key);
    im.alt='';
    $('#sc_vc').textContent=(SC.i%SC.n+1)+' / '+SC.n;
    $('#sc_vb').classList.toggle('tall',m.w/m.h<.6)
  };

  v.addEventListener('click',e => {
    const a=e.target.closest('[data-v]')?.dataset.v;
    if(a==='x'||e.target===v||e.target.id==='sc_vb') v.close(); else if(a==='p'||a==='n') {
      scGo(a==='n'? 1:-1);
      scShow()
    }
  });

  v.addEventListener('keydown',e => {
    if(e.key==='ArrowRight') {
      scGo(1);
      scShow()
    } else if(e.key==='ArrowLeft') {
      scGo(-1);
      scShow()
    }
  });

  renderShowcase()
})();
