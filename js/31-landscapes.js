/* Snow uses a separate foreground. Island paintings include the whole scene. */
const SCENES=(() => {
  /* The first preset is the default. */
  const SET={
    15:{fg:'snow-fg-v2',presets:{sunrise:['Rose sunrise','snow-sunrise'],aurora:['Aurora','snow-aurora'],palette:['Follow palette','snow-sunrise']}},
    16:{presets:{pastel:['Pastel','kame-pastel'],magenta:['Magenta','kame-magenta'],crimson:['Crimson','kame-crimson'],
      emerald:['Emerald aurora','kame-emerald'],night:['Night aurora','kame-night'],palette:['Follow palette','kame-pastel']}}
  };
  const KEY='shelf.scene.v2';
  let el=null,host=null,scene=15,saved={};
  try { saved=JSON.parse(localStorage.getItem(KEY))||{} } catch(_) { }
  const theme=() => SET[scene].presets[saved[scene]]? saved[scene]:Object.keys(SET[scene].presets)[0];

  const s=document.createElement('style');
  s.textContent=`
/* Fill the stable large viewport provided by #pgbg. Dynamic viewport
   units here would rescale both paintings as mobile toolbars collapse. */
.lsc{position:absolute;inset:0;overflow:hidden;pointer-events:none;z-index:0}
.lsc-stage{position:absolute;left:0;bottom:0;width:100%;aspect-ratio:1672/941}
.lsc img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.lsc-fill{position:absolute;inset:-40px;background:center top/cover}
.lsc-stage .sky-layer{-webkit-mask-image:linear-gradient(transparent,#000 12%);mask-image:linear-gradient(transparent,#000 12%)}
.lsc{container-type:size}
${CSS.supports('container-type:size')?'@container':'@media'} (min-aspect-ratio:1/1) {
  .lsc-stage{inset:0;width:auto;aspect-ratio:auto}
  .lsc .lsc-stage img{object-position:35% 100%;-webkit-mask-image:none;mask-image:none}
  .lsc-fill{display:none}
}
/* Back off Island by up to 10% where cover would crop the painting.
   Keep the shoreline anchored and all layers in the same frame. */
@supports (width:1cqw) {
    .lsc:not(.lsc-snow){--scene-height:max(90cqh,100cqw * 941 / 1672)}
    @container (1/1 <= aspect-ratio < 1672/941){
      .lsc:not(.lsc-snow) .lsc-stage{
        top:auto;height:var(--scene-height);
        mask-image:linear-gradient(transparent,#000 min(16px,100cqh - 100%))
      }
      .lsc:not(.lsc-snow) .lsc-fill{
        display:block;inset:auto 0 calc(var(--scene-height) - 22px);
        height:calc(100% - var(--scene-height) + 44px);
        background-size:auto var(--scene-height);background-position:35% top;
        transform:scaleY(-1);filter:blur(6px) var(--f)
      }
    }
    @container (aspect-ratio > 1672/941){
      .lsc:not(.lsc-snow) .lsc-stage{
        inset:0;margin:auto;aspect-ratio:auto;width:max(90%,100cqh * 1672 / 941);
        --fade:min(4%,50cqw - 50%);
        mask-image:linear-gradient(to right,transparent,#000 var(--fade),#000 calc(100% - var(--fade)),transparent)
      }
      .lsc:not(.lsc-snow) .lsc-fill{display:block;background-position:center bottom}
    }
}
/* Fit the whole painting inside either the page or the shorter Showcase.
   Extend only the outer brushwork into the remaining space, never the sun. */
.lsc-snow .lsc-stage{inset:0;aspect-ratio:auto;width:auto}
.lsc-snow .lsc-stage img{object-fit:contain;object-position:center;mask-image:none;-webkit-mask-image:none}
/* Register the light with the contained painting, including in portrait. */
@supports (width:1cqw){
  .lsc-snow .lsc-stage::after{
    content:"";position:absolute;inset:0;margin:auto;width:min(100%,177.77778cqh);
    height:min(100%,56.25cqw);color:var(--sun-light,transparent);mix-blend-mode:screen;opacity:var(--lb);
    background:radial-gradient(ellipse 16% 24% at 56.7% 53.7%,#fff9e6a8,currentColor 37%,transparent 100%),
      radial-gradient(ellipse 34% 5% at 56.7% 53.7%,#ffefd847,transparent);
    transition:opacity .6s ease,color .46s ease;
  }
}
.lsc-snow .lsc-fill{display:block;background-size:100% 100%}
@supports (container-type:size){
  .lsc-snow .lsc-fill{inset:0;background-size:0 0;filter:var(--f)}
  .lsc-snow .lsc-fill::before,.lsc-snow .lsc-fill::after{
    content:"";position:absolute;background-image:inherit;background-size:100% 700%;
    left:-24px;right:-24px;height:calc(50% - 28.125cqw + 48px);
    transform:scaleY(-1);filter:blur(10px)
  }
  .lsc-snow .lsc-fill::before{top:-24px;background-position:top}
  .lsc-snow .lsc-fill::after{bottom:-24px;background-position:bottom}
  @container (aspect-ratio > 16/9){
    .lsc-snow .lsc-fill::before,.lsc-snow .lsc-fill::after{
      top:-24px;bottom:-24px;height:auto;width:calc(50% - 800cqh / 9 + 48px);
      transform:scaleX(-1);background-size:700% 100%
    }
    .lsc-snow .lsc-fill::before{right:auto;background-position:left}
    .lsc-snow .lsc-fill::after{left:auto;background-position:right}
  }
  @container (aspect-ratio:16/9){.lsc-snow .lsc-fill{display:none}}
}
.sctb:is([data-t="15"],[data-t="16"])::before,.sctb:is([data-t="15"],[data-t="16"])>.wisp{display:none!important}
.lsc{--f:brightness(var(--lb,1))}
.lsc img,.lsc-fill{transition:filter .6s ease,opacity .46s cubic-bezier(.25,.1,.25,1)}
.lsc img{filter:var(--f)}
.lsc .foreground-layer,.lsc .island-rider{opacity:0}
.lsc-fill{filter:blur(24px) var(--f)}
@media (prefers-reduced-motion:reduce){.lsc img,.lsc-fill,.lsc-snow .lsc-stage::after{transition:none}}
.lsc-themes{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
.lsc-themes button{min-height:34px;padding:0 10px;border-radius:9px;border:1px solid #ffffff33;background:transparent;color:inherit}
.lsc-themes button[aria-pressed=true]{background:#ffffff26;border-color:#fff}`;
  document.head.append(s);


  let colours=null,active='',job=0,worker=null;
  const load=src => { const i=new Image(); i.src=src; return i.decode().then(() => i) };
  async function canvasOf(src,width,height) {
    const art=await load(src),c=document.createElement('canvas');
    c.width=width||art.naturalWidth; c.height=height||art.naturalHeight;
    const x=c.getContext('2d',{ willReadFrequently: true });
    x.imageSmoothingQuality='high';
    x.drawImage(art,0,0,c.width,c.height);
    return { art,c,x,img: x.getImageData(0,0,c.width,c.height) };
  }
  // Cache encoded results, never live canvases. Each displayed layer owns
  // its URL so eviction cannot invalidate an in-progress crossfade.
  const recent=new Map();
  const cacheBudget=12*1024*1024;
  function present(task,blob) {
    if(blob){
      recent.delete(task.key);
      recent.set(task.key,blob);
      let bytes=0;
      for(const value of recent.values())bytes+=value.size;
      while(recent.size>6||bytes>cacheBudget){
        const oldest=recent.keys().next().value;
        bytes-=recent.get(oldest).size;
        recent.delete(oldest)
      }
    }
    if(task.id===job)show(task.id,blob?URL.createObjectURL(blob):task.src);
  }
  // Only one repaint in flight. Coalesce rapid cover changes and keep the
  // currently displayed painting until its replacement is fully decoded.
  function release(img) {
    if(img.src.startsWith('blob:')) URL.revokeObjectURL(img.src);
    img.remove();
  }
  async function show(id,src) {
    const img=new Image();
    img.className='sky-layer'; img.alt=''; img.style.opacity=0; img.src=src;
    try { await img.decode() } catch(_) { release(img); return }
    if(id!==job||!el) { release(img); return }
    const stage=el.querySelector('.lsc-stage'),fg=stage.querySelector('.foreground-layer');
    // The rider stays above both skies throughout palette crossfades.
    const rider=stage.querySelector('.island-rider');
    stage.insertBefore(img,fg);
    const fill=document.createElement('div');
    fill.className='lsc-fill'; fill.style.opacity=0;
    fill.style.backgroundImage='url("'+src+'")';
    el.insertBefore(fill,stage);
    if(scene===15){
      const glow=theme()==='palette'&&colours?colours[2].map(v=>Math.round(v*255)).join(','):
        theme()==='aurora'?'107,255,237':'255,155,104';
      stage.style.setProperty('--sun-light','rgba('+glow+',.32)');
    }
    const snow=scene===15,overlay=snow&&theme()!=='palette';
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      if(!img.isConnected) return;
      img.style.opacity=fill.style.opacity=1;
      fg.style.opacity=overlay?'1':'0';
      rider.style.opacity=snow?'0':'1';
      setTimeout(()=>{
        while(img.previousElementSibling) release(img.previousElementSibling);
        while(fill.previousElementSibling) fill.previousElementSibling.remove();
      },500);
    }));
  }
  let pending=null,busy=false;
  function dispatch() {
    if(busy||!pending) return;
    const task=pending; pending=null;
    try {
      if(!worker) {
        worker=new Worker('js/island-light.js?v=143');
        worker.onerror=()=>{
          worker.terminate(); worker=null; busy=false;
          if(el) show(job,'assets/'+SET[scene].presets[theme()][1]+'.webp');
          pending=null;
        };
      }
      // Older Safari can still run the same colour pass in a worker if the
      // page handles decoding and encoding with an ordinary canvas.
      const current=worker;
      let canvas,painting;
      worker.onmessage=async ({data:{id,blob,needsCanvas,study,frame}})=>{
        try {
          if(needsCanvas&&id===job&&task.palette) {
            const names=task.snow?['snow-sunrise']:['island','island-matte','kame-'+study];
            const [art,mask,sky]=await Promise.all(names.map(name=>task.snow?canvasOf('assets/'+name+'.webp'):canvasOf('assets/'+name+'.webp',1672,941)));
            if(current!==worker) return;
            canvas=art;
            painting=sky?.art;
            if(task.snow)current.postMessage({...task,frame:art.img},[art.img.data.buffer]);
            else current.postMessage({...task,frame:art.img,mask:mask.img.data,sky:sky.img.data},
              [art.img.data.buffer,mask.img.data.buffer,sky.img.data.buffer]);
            return;
          }
          if(frame&&id===job) {
            canvas.x.putImageData(frame,0,0);
            let output=canvas.c;
            if(painting){
              output=document.createElement('canvas');
              output.width=painting.naturalWidth;output.height=painting.naturalHeight;
              const ctx=output.getContext('2d');
              ctx.drawImage(painting,0,0);
              ctx.imageSmoothingQuality='high';
              ctx.drawImage(canvas.c,0,0,output.width,output.height);
            }
            if(!task.snow)islandLight(output.getContext('2d'));
            blob=await new Promise(done=>output.toBlob(done,task.encoding,.99));
          }
          if(current===worker)present(task,blob);
        } catch(_) { if(id===job) show(id,task.src) }
        if(current===worker) { busy=false; dispatch() }
      };
      busy=true;
      worker.postMessage(task);
    } catch(_) { busy=false; show(task.id,task.src) }
  }
  function resetWorker() {
    worker?.terminate(); worker=null; busy=false; pending=null;
  }
  function paint() {
    const t=theme();
    document.body.dataset.theme=t;
    document.querySelectorAll('.lsc-themes button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.k===t));
    if(!el) return;
    const palette=t==='palette'?colours:null;
    const src='assets/'+SET[scene].presets[t][1]+'.webp';
    // High quality keeps the graded pixels lossless. Native Snowrise presets
    // use the original file directly in either mode.
    const encoding=highEffectQuality()&&(palette||scene===16)?'image/png':'image/jpeg';
    const key=src+encoding+JSON.stringify(palette);
    if(key===active) return;
    active=key;
    const id=++job,snow=scene===15;
    pending=null;
    if(!snow) {
      const rider=el.querySelector('.island-rider');
      if(!rider.src)rider.src='assets/island-rider.svg';
    }
    if(snow&&!palette) {
      const fg=el.querySelector('.foreground-layer');
      if(!fg.src) fg.src='assets/'+SET[15].fg+'.webp';
      show(id,src);return
    }
    const task={id,src,key,snow,encoding,preset:SET[scene].presets[t][1].slice(5),palette};
    if(recent.has(key)){present(task,recent.get(key));return}
    pending=task;
    dispatch();
  }
  /* preset buttons live in the effect panel of the palette window */
  function panel(on) {
    const p=document.getElementById('fx_panel'); if(!p) return;
    let row=p.querySelector('.lsc-themes');
    if(!row) { row=document.createElement('div'); row.className='lsc-themes'; p.append(row) }
    row.style.display=on?'':'none';
    if(!on) return;
    if(row.dataset.scene!==String(scene)) {
      row.dataset.scene=scene; row.textContent='';
      for(const [k,[name]] of Object.entries(SET[scene].presets)) {
        const b=document.createElement('button'); b.type='button'; b.dataset.k=k; b.textContent=name;
        b.onclick=() => { saved[scene]=k; try { localStorage.setItem(KEY,JSON.stringify(saved)) } catch(_) { } paint() };
        row.append(b);
      }
    }
    row.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.k===theme()));
  }
  function stop() {
    if(!el&&!worker)return;
    job++; active=''; resetWorker();
    if(el) {
      el.querySelectorAll('.sky-layer').forEach(release);
      el.remove(); el=null
    }
    if(host) { host.removeAttribute('data-live'); host=null }
  }
  function sync(h,id,dim,palette) {
    if(host!==h) stop();
    scene=id; colours=palette;
    if(!el) {
      el=document.createElement('div'); el.className='lsc'; el.setAttribute('aria-hidden','true');
      el.innerHTML='<div class="lsc-stage"><img class="foreground-layer" alt=""><img class="island-rider" alt=""></div>';
      host=h; h.prepend(el);
    }
    el.classList.toggle('lsc-snow',scene===15);
    host.setAttribute('data-live','1');
    paint();
    el.style.setProperty('--lb',1-dim/100*.75);
  }
  return { sync,stop,panel };
})();
window.SCENES=SCENES;
