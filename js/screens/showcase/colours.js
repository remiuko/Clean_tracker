/* Showcase colours: palettes, panel lights and the chosen effect. */
const SCP={ tpl: VISUALS.has(+scLs('sc.tpl'))? +scLs('sc.tpl'):VISUALS.first,pal: scJ('sc.pal2',{}),tok: null };
SCP.rg=scJ('sc.rg',{});
SCP.ov=scJ('sc.ov',{});

const scImg=src => new Promise((ok,no) => {
  const im=new Image();
  if(!/^(data|blob):/.test(src)) im.crossOrigin='anonymous';
  im.onload=() => ok(im);
  im.onerror=no;
  im.src=src
});

async function scPaletteFromUrl(src) {
  const im=await scImg(src),k=Math.min(1,64/Math.max(im.width,im.height)),w=Math.max(1,Math.round(im.width*k)),h=Math.max(1,Math.round(im.height*k)),c=document.createElement('canvas');
  c.width=w;
  c.height=h;
  const x=c.getContext('2d',{ willReadFrequently: true });
  x.drawImage(im,0,0,w,h);
  const p=scFromPixels(x.getImageData(0,0,w,h).data);
  c.width=c.height=0;
  if(!p) throw new Error('blank read');
  return p
}

window.scPaletteFromUrl=scPaletteFromUrl;

// One lighting layer follows the resting slot. Never clone the artwork.
let scLiving=scLs('sc.living')==='on',scLit;
function clearPanelLights(){
  scLit?.layer.remove();
  scLit?.spill.remove();
  scLit=null;
}
function updatePanelLights(){
  const info=$('#panelInfo'),m=scCurrent();
  $('#panelAuto').setAttribute('aria-checked',String(scLiving));
  if(!scLiving||!scInView||!m||SC.manage||SC.drag||SC.goal!=null){
    clearPanelLights();
    info.textContent=!scLiving?'Light up bright details in Showcase artwork.':
      SC.manage?'Paused while managing images.':'Waiting for the centred image.';
    return;
  }
  const slot=SC.el?.[scMod(Math.round(SC.pos),SC.S)];
  const lights=SCP.pal[m.id]?.focal?.lights;
  if(!slot||!slot._on||+slot.dataset.i!==SC.i||!lights){
    clearPanelLights();
    info.textContent=scPendingPalettes.has(m.id+':'+scPrefs.key)?'Looking for light sources…':'Waiting for image analysis.';
    return;
  }
  if(scLit?.slot===slot&&scLit.lights===lights&&scLit.width===SC.wd[SC.i]&&scLit.height===SC.AH)return;
  clearPanelLights();
  // Mirror object-fit: cover, including the centre crop on narrow screens.
  const width=SC.wd[SC.i],height=SC.AH,scale=Math.max(width/m.w,height/m.h);
  const layer=document.createElement('div');
  const spill=document.createElement('div');
  spill.className='panel-spill';
  spill.setAttribute('aria-hidden','true');
  layer.className='panel-lights';
  layer.setAttribute('aria-hidden','true');
  let count=0;
  for(const light of lights){
    const x=width/2+(light.x-.5)*m.w*scale,y=height/2+(light.y-.5)*m.h*scale;
    if(x<0||x>width||y<0||y>height)continue;
    const node=document.createElement('span');
    const size=Math.min(height*.74,Math.min(m.w,m.h)*scale*light.r*7);
    Object.assign(node.style,{left:x+'px',top:y+'px',width:size+'px',height:size+'px'});
    node.style.setProperty('--lamp',light.rgb.join(','));
    node.style.setProperty('--strength',Math.min(.74,light.power/115));
    node.style.setProperty('--cycle',(3.6+count*.87+light.x)+'s');
    // Cast the strongest visible source behind the picture, towards
    // the closest rim. Only opacity animates on this prepainted layer.
    if(!count){
      spill.style.setProperty('--lamp',light.rgb.join(','));
      spill.style.setProperty('--cycle',node.style.getPropertyValue('--cycle'));
      spill.style.setProperty('--dx',((x/width-.5)*24)+'px');
      spill.style.setProperty('--dy',((y/height-.5)*24)+'px');
    }
    layer.append(node);
    count++;
  }
  info.textContent=count?count+(count===1?' light source':' light sources')+' in view':
    lights.length?'Light sources outside the crop.':'No distinct light sources detected.';
  if(count){
    slot.prepend(spill);
    slot.append(layer);
    scLit={slot,layer,spill,lights,width,height};
  }
}

const scAtmos={enabled:scLs('sc.atmos')==='on',manual:SCP.tpl,scene:null};
/** The palette on show, or the last one saved. Null if there has never been one. */
function showcaseColours() {
  if(typeof SCP!=='undefined'&&SCP.tok) return SCP.tok;
  const last=scJ('sc.last',null);
  return last&&last.primary? scTokens(last):null
}
const scCurrent=()=>SC.items[SC.i];
const scCustom=id=>SCP.ov[id]||SCP.rg[id]?.p;
const scSource=id=>covers[id]||covers[id+'m']||covers[id+'t'];
const scPendingPalettes=new Map();
let scWorker,scIdle,scQueue=Promise.resolve(),scPendingCount=0;
function scReadPreferences(){
  function get(key){
    try{return localStorage.getItem('focal-'+key)}catch{return null}
  }
  function json(key){
    try{return JSON.parse(get(key))}catch{return null}
  }
  const history=json('lessons-v1');
  const updates=get('personal')!=='off'&&Array.isArray(history)?history.map(x=>x?.update)
    .filter(a=>Array.isArray(a)&&a.length===6&&a.every(Number.isFinite)):[];
  const settings={weights:json('weights'),adaptive:get('adaptive')!=='off',updates};
  const value=JSON.stringify(settings);
  let key=0;
  for(let i=0;i<value.length;i++)key=Math.imul(key,31)+value.charCodeAt(i)|0;
  return {settings,key:'12-at2-'+key};
}
let scPrefs=scReadPreferences();
function scRunWorker(src,settings){
  clearTimeout(scIdle);
  const worker=scWorker??=new Worker('./js/screens/showcase/focal-worker.js?v=230',{type:'module'});
  return new Promise((resolve,reject)=>{
    const timer=setTimeout(fail,30000);
    function fail(){
      clearTimeout(timer);
      worker.terminate();scWorker=null;
      reject(new Error('Focal unavailable'));
    }
    worker.onerror=fail;
    worker.onmessage=async({data})=>{
      if(data.error)return fail();
      if(data.sample){
        // Older browsers can still perform all scoring off the main thread.
        try{
          const im=await scImg(src),scale=Math.min(1,420/Math.max(im.width,im.height));
          if(scWorker!==worker)return;
          const c=document.createElement('canvas');
          c.width=Math.max(1,Math.round(im.width*scale));c.height=Math.max(1,Math.round(im.height*scale));
          const ctx=c.getContext('2d');
          ctx.drawImage(im,0,0,c.width,c.height);
          const pixels=ctx.getImageData(0,0,c.width,c.height).data;
          worker.postMessage({pixels,w:c.width,h:c.height,settings},[pixels.buffer]);
        }catch{if(scWorker===worker)fail()}
        return;
      }
      clearTimeout(timer);
      worker.onmessage=worker.onerror=null;
      scIdle=setTimeout(()=>{worker.terminate();scWorker=null},20000);
      resolve(data);
    };
    worker.postMessage({src,settings});
  });
}
function scSaveCache(){
  const ids=new Set(scAll().map(x=>x.id));
  for(const key of Object.keys(SCP.pal))if(!ids.has(key))delete SCP.pal[key];
  scLs('sc.pal2',JSON.stringify(SCP.pal));
}
function scPalette(m,force=false,replace=false){
  const id=m.id,prefs=scPrefs,old=SCP.pal[id];
  const prior=scCustom(id);
  if(prior&&!replace&&!scAtmos.enabled&&!scLiving)return Promise.resolve(prior);
  if(!force&&old?.focal?.key===prefs.key&&(!scLiving||old.focal.lights))return Promise.resolve(old);
  const token=id+':'+prefs.key;
  if(scPendingPalettes.has(token))return scPendingPalettes.get(token);
  // One decode at a time. Queued work retains only IDs, never decoded bitmaps.
  const job=scQueue.then(async()=>{
    const src=scSource(id);
    if(!src||scCustom(id)!==prior||scPrefs.key!==prefs.key)return;
    let next;
    try{
      const {roles,...info}=await scRunWorker(src,prefs.settings);
      next={...roles,focal:{...info,key:prefs.key}};
    }catch{
      if(force)throw new Error('Focal unavailable');
      if(old)return old;
      next=await scPaletteFromUrl(covers[id+'t']||src);
    }
    if(scPrefs.key!==prefs.key||scSource(id)!==src||scCustom(id)!==prior||!scAll().some(x=>x.id===id))return;
    if(replace){
      delete SCP.ov[id];delete SCP.rg[id];
      scLs('sc.ov',JSON.stringify(SCP.ov));
      scLs('sc.rg',JSON.stringify(SCP.rg));
    }
    SCP.pal[id]=next;
    scSaveCache();
    return next;
  }).finally(()=>{
    scPendingPalettes.delete(token);
    scUpdatePanel();
  });
  scQueue=job.catch(()=>{});
  scPendingPalettes.set(token,job);
  scUpdatePanel();
  return job;
}

async function scBatch(items,force=false,replace=false){
  let skipped=0,failed=0;
  scPendingCount+=items.length;
  for(const m of items){
    scUpdatePanel();
    try{
      if(!replace&&scCustom(m.id)){skipped++;continue}
      const p=await scPalette(m,force,replace);
      if(!p?.focal||p.focal.key!==scPrefs.key)failed++;
      if(scCurrent()?.id===m.id&&!SC.drag&&SC.goal==null&&p&&p!==SCP.cur)scApply(scCustom(m.id)||p);
    }catch{failed++}
    finally{scPendingCount--;scUpdatePanel()}
  }
  $('#focalProgress').textContent=(items.length-skipped-failed)+' analysed · '+skipped+' custom kept'+(failed?' · '+failed+' unavailable':'');
}
/* Effects and backgrounds come from js/visuals: their menu buttons, and the CSS each one falls back to. */
(() => {
  const style=document.createElement('style');
  style.textContent=VISUALS.css();
  document.head.appendChild(style);
  $('#sc_tabs').innerHTML=VISUALS.menu('effects');
  $('#sc_backgrounds').innerHTML=VISUALS.menu('backgrounds')
})();
const scCr=(a,b)=>{const x=scRel(a),y=scRel(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)};
/* apply */

/* Other modules react to showcase changes by subscribing here, instead of overwriting scApply/scSetTpl.
   Listeners run in subscription (file load) order; one failing does not stop the rest. */
const scListeners=[];
function scOnChange(fn) { scListeners.push(fn) }
function scNotify() { for(const fn of scListeners) { try { fn() } catch(e) { console.error('Showcase listener failed',e) } } }

function scApply(p) {
  if(p) scApplyPalette(p);
  if(scAtmos.enabled){
    scAtmos.scene=SCP.pal[scCurrent()?.id]?.focal?.scene||null;
    const raw=scAtmos.scene?.tpl;
    const effect=VISUALS.has(raw)?raw:scAtmos.manual;
    if(effect!==SCP.tpl)return scSetTpl(effect,false);
  }
  scNotify()
}

function scApplyPalette(p) {
  SCP.cur=p;
  const T=SCP.tok=scTokens(p),r=$('#sc');
  for(const k in T) r.style.setProperty(k,T[k]);

  const lab={ primary: 'Primary',secondary: 'Secondary',accent: 'Accent',highlight: 'Highlight' };

  $('#sc_sw').innerHTML=[...Object.keys(lab).map(k => [lab[k],p[k]]),['Base',T['--bg-base']]].map(([n,h]) => `<button type="button" data-hex="${h}" style="background:${h};color:${p.base?scInk(h):scText(h)}" aria-label="Copy ${n} ${h}"><span>${n}</span><b>${h.toUpperCase()}</b></button>`).join('');

  scLs('sc.last',JSON.stringify(p));
  scUpdatePanel()
}

// Only commit the resting card. A new gesture may start while its thumbnail decodes.
const scProfiles={accent:'Compact accent',glow:'Concentrated light',band:'Horizontal light band',
  muted:'Muted tones',fields:'Broad colour fields',uniform:'Single shade',balanced:'Mixed composition'};
function scUpdatePanel(){
  if(scLiving)updatePanelLights();
  const id=scCurrent()?.id;
  if(!id)return;
  const custom=scCustom(id),p=custom||SCP.pal[id],meta=p?.focal;
  const busy=scPendingPalettes.has(id+':'+scPrefs.key);
  $('#focalMode').textContent=custom?'Custom':busy?'Analysing…':meta?.personal?'Personal':meta?.adaptive?'Adaptive':meta?'Fixed':'Standard';
  $('#focalDetail').textContent=custom?'Your saved colours are protected.':
    busy?'Keeping the current colours while Focal works.':
    meta?.key===scPrefs.key?(scProfiles[meta.profile]||'Mixed composition')+' · '+(5-meta.generated.length)+' sampled · '+meta.generated.length+' generated':
    'Focal unavailable or out of date. Retry when online.';
  $('#focalRetry').textContent=custom?'Use automatic':'Reanalyse';
  $('#focalOpen').disabled=!window.BroadcastChannel;
  $('#focalRetry').disabled=busy||!!scPendingCount;
  $('#focalAll').disabled=!!scPendingCount;
  if(scPendingCount)$('#focalProgress').textContent=scPendingCount+' remaining';
}
function scTheme(m){
  if(!m)return;
  const id=m.id;
  function apply(p){
    if(!p||SC.drag||SC.goal!=null||scCurrent()?.id!==id)return;
    if(p!==SCP.cur||(scAtmos.enabled&&scAtmos.scene!==(SCP.pal[id]?.focal?.scene||null)))scApply(p);
    scUpdatePanel();
  }
  apply(scCustom(id)||SCP.pal[id]);
  scPalette(m).then(()=>apply(scCustom(id)||SCP.pal[id])).catch(scUpdatePanel);
}
function scSetTpl(n,fade) {
  // Offline, show one that needs no artwork for now and keep the saved choice.
  const fallback=!navigator.onLine&&VISUALS.get(n).artwork;
  if(fallback)n=VISUALS.offline;
  SCP.tpl=n;
  const visual=VISUALS.get(n);
  visual.chosen?.();
  if(!scAtmos.enabled&&!fallback){scAtmos.manual=n;scLs('sc.tpl',String(n))}
  for(const e of [$('#sc_bg'),$('#sc_mock')]) {
    e.dataset.t=n;
    e.dataset.kind=visual.kind;
    if(fade&&e.animate) e.animate([{ opacity: .15 },{ opacity: 1 }],{ duration: 800,easing: 'ease' })
  }

  document.querySelectorAll('#sc_tabs button,#sc_backgrounds button').forEach(b => b.setAttribute('aria-pressed',+b.dataset.tp===n));
  scNotify()
}

function scExport() {
  const T=SCP.tok;
  if(!T) return '';
  const t=VISUALS.get(SCP.tpl),q=s => s.replace(/\n$/,'');

  return q(`:root {\n${Object.entries(T).map(([k,v]) => `  ${k}: ${v};`).join('\n')}\n}\n\n/* Put your content inside .hero-bg. */\n.hero-bg {\n  position: relative;\n  isolation: isolate;\n  overflow: hidden;\n  color: var(--text-primary);\n  background-color: var(--bg-base);\n  background: ${t.fallback};\n${t.fallbackSize? '  '+t.fallbackSize.split(';').filter(Boolean).join(';\n  ')+';\n':''}}\n.hero-bg > * { position: relative; z-index: 1; }\n`)
}

async function scCopy(txt,done) {
  try {
    await navigator.clipboard.writeText(txt)
  } catch(e) {
    const a=document.createElement('textarea');
    a.value=txt;
    a.style.cssText='position:fixed;opacity:0';
    document.body.appendChild(a);
    a.select();
    try {
      document.execCommand('copy')
    } catch(_) { }
    a.remove()
  }
  done&&done()
}
