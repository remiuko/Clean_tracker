/* Painted backgrounds: presets, recolouring in a worker, crossfades and small moving lights.
   A visual's `landscape` has:
     presets  { key:[label, file] }. The first is the default. 'palette' follows the Showcase colours.
     grade    script that tells engine/grade-worker.js how strongly to recolour each point, or
     worker   its own worker, for paintings made of several pictures.
     lights(light)   adds moving highlights, placed in percent of the painting.
     framed, layerSize, finish(ctx), detail(sky)   see js/visuals/island/visual.js */
const SCENES=(() => {
  let scene=null;
  const spec=()=>scene.landscape;
  const fileOf=key=>scene.folder+spec().presets[key][1];
  const workerOf=v=>(v.landscape.worker?v.folder+v.landscape.worker:'js/visuals/engine/grade-worker.js')+'?v='+VISUALS_VERSION;
  const KEY='shelf.scene.v3';
  let el=null,host=null,saved={};
  try { saved=JSON.parse(localStorage.getItem(KEY))||{} } catch(_) { }
  const theme=() => spec().presets[saved[scene.id]]? saved[scene.id]:Object.keys(spec().presets)[0];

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
    .lsc:not(.lsc-custom){--scene-height:max(90cqh,100cqw * 941 / 1672)}
    @container (1/1 <= aspect-ratio < 1672/941){
      .lsc:not(.lsc-custom) .lsc-stage{
        top:auto;height:var(--scene-height);
        mask-image:linear-gradient(transparent,#000 min(16px,100cqh - 100%))
      }
      .lsc:not(.lsc-custom) .lsc-fill{
        display:block;inset:auto 0 calc(var(--scene-height) - 22px);
        height:calc(100% - var(--scene-height) + 44px);
        background-size:auto var(--scene-height);background-position:35% top;
        transform:scaleY(-1);filter:blur(6px) var(--f)
      }
    }
    @container (aspect-ratio > 1672/941){
      .lsc:not(.lsc-custom) .lsc-stage{
        inset:0;margin:auto;aspect-ratio:auto;width:max(90%,100cqh * 1672 / 941);
        --fade:min(4%,50cqw - 50%);
        mask-image:linear-gradient(to right,transparent,#000 var(--fade),#000 calc(100% - var(--fade)),transparent)
      }
      .lsc:not(.lsc-custom) .lsc-fill{display:block;background-position:center bottom}
    }
}
.lsc-custom .lsc-stage{inset:0;width:auto;aspect-ratio:auto}
.lsc-custom .lsc-stage img{object-fit:cover;object-position:center;mask-image:none;-webkit-mask-image:none}
.lsc-custom .lsc-fill{display:none}
.sctb[data-kind=landscape]::before{display:none!important}
.lsc-motion{position:absolute;inset:0;container-type:size;overflow:hidden;pointer-events:none}
.lsc-motion>div{position:absolute;inset:0}
@supports(width:1cqw){
  .lsc:not(.lsc-custom) .lsc-motion>div{
    inset:auto auto 0 35%;transform:translateX(-35%);
    width:max(100%,177.77778cqh);height:max(100%,56.25cqw)
  }
  .lsc-custom .lsc-motion>div{
    inset:auto;left:50%;top:50%;transform:translate(-50%,-50%);
    width:max(100%,177.77778cqh);height:max(100%,56.25cqw)
  }
}
.lsc-motion i{position:absolute;display:block}
.lsc{--f:brightness(var(--lb,1))}
.lsc img,.lsc-fill{transition:filter .6s ease,opacity .46s cubic-bezier(.25,.1,.25,1)}
.lsc img{filter:var(--f)}
.lsc-fill{filter:blur(24px) var(--f)}
@media (prefers-reduced-motion:reduce){.lsc img,.lsc-fill{transition:none}}
.lsc-themes{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
.lsc-themes button{min-height:34px;padding:0 10px;border-radius:9px;border:1px solid #ffffff33;background:transparent;color:inherit}
.lsc-themes button[aria-pressed=true]{background:#ffffff26;border-color:#fff}`;
  document.head.append(s);


  let colours=null,active='',job=0,worker=null,workerFile='';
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
  const cacheBudget=(lightDevice?5:12)*1024*1024;
  function present(task,blob) {
    if(blob&&!document.hidden){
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
    if(img.src?.startsWith('blob:')) URL.revokeObjectURL(img.src);
    img.remove();
  }
  async function show(id,src) {
    const img=new Image();
    img.className='sky-layer'; img.alt=''; img.style.opacity=0; img.src=src;
    try { await img.decode() } catch(_) { release(img); return }
    if(id!==job||!el) { release(img); return }
    const stage=el.querySelector('.lsc-stage');
    const detail=await spec().detail?.(img).catch(()=>null);
    if(id!==job||!el){release(img);return}
    // Stay under the moving light. Everything before this painting is removed once it has faded in.
    const above=stage.querySelector('.lsc-motion');
    stage.insertBefore(img,above);
    if(detail)stage.insertBefore(detail,above);
    const fill=document.createElement('div');
    fill.className='lsc-fill'; fill.style.opacity=0;
    fill.style.backgroundImage='url("'+src+'")';
    el.insertBefore(fill,stage);
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      if(!img.isConnected) return;
      img.style.opacity=fill.style.opacity=1;
      if(detail)detail.style.opacity=1;
      setTimeout(()=>{
        while(img.previousElementSibling) release(img.previousElementSibling);
        while(fill.previousElementSibling) fill.previousElementSibling.remove();
      },500);
    }));
  }
  // A warm job only fills the byte-bounded cache. A matching foreground
  // request can adopt it without ever showing a speculative palette.
  let pending=null,busy=false,idleTimer=0,warmTimer=0;
  function preload(visual,palette){
    clearTimeout(warmTimer);
    if(scene!==visual||lightDevice||!el||theme()!=='palette'||navigator.connection?.saveData||
       !window.OffscreenCanvas||!window.createImageBitmap)return;
    const version=job;
    warmTimer=setTimeout(()=>{
      if(version!==job||!el||!inView||busy||pending||renderActivity.paused||SC.drag||SC.goal!=null)return;
      const src=fileOf('palette');
      const encoding=highEffectQuality()?'image/png':'image/jpeg';
      const key=src+encoding+JSON.stringify(palette);
      if(active===key||recent.has(key))return;
      pending=taskFor(0,key,src,encoding,palette);
      dispatch();
    },500);
  }
  function taskFor(id,key,src,encoding,palette){
    const {grade,presets}=spec();
    return {id,key,src,encoding,palette,visual:scene.id,worker:workerOf(scene),file:src,
      grade:grade&&scene.folder+grade+'?v='+VISUALS_VERSION,
      preset:presets[theme()][1].replace(/^kame-|\.webp$/g,'')}
  }
  function finishTask(){
    busy=false;
    if(worker)worker.onmessage=worker.onerror=null;
    if(pending)dispatch();
    else if(document.hidden)resetWorker();
    else idleTimer=setTimeout(resetWorker,lightDevice?4000:20000);
  }
  function dispatch() {
    if(busy||!pending) return;
    clearTimeout(idleTimer);
    const task=pending; pending=null;
    try {
      if(workerFile!==task.worker){worker?.terminate();worker=null}
      if(!worker)worker=new Worker(workerFile=task.worker);
      // Older Safari can still run the same colour pass in a worker if the
      // page handles decoding and encoding with an ordinary canvas.
      const current=worker;
      worker.onerror=()=>{
        if(current!==worker)return;
        worker.terminate(); worker=null; busy=false;
        if(pending)dispatch();
        else if(el&&task.id===job)show(job,task.src);
      };

      let canvas,painting;
      worker.onmessage=async ({data:{id,blob,needsCanvas,layers,frame}})=>{
        try {
          const {layerSize=[],finish}=VISUALS.get(task.visual).landscape;
          if(needsCanvas&&id===job&&task.palette) {
            const [art,...rest]=await Promise.all(layers.map(src=>canvasOf(src,...layerSize)));
            if(current!==worker) return;
            canvas=art;
            painting=rest[rest.length-1]?.art;
            const extra=rest.map(layer=>layer.img.data);
            current.postMessage({...task,frame:art.img,extra},[art.img.data.buffer,...extra.map(x=>x.buffer)]);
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
            finish?.(output.getContext('2d'));
            blob=await new Promise(done=>output.toBlob(done,task.encoding,.99));
          }
          if(current===worker){
            if(blob&&pending?.key===task.key){present(pending,blob);pending=null}
            else if(blob||task.id===job)present(task,blob);
          }
        } catch(_) { if(id===job) show(id,task.src) }
        if(current===worker)finishTask()
      };
      busy=true;
      worker.postMessage(task);
    } catch(_) { finishTask(); if(task.id===job)show(task.id,task.src) }
  }
  function resetWorker() {
    clearTimeout(idleTimer);
    worker?.terminate(); worker=null; busy=false; pending=null;
  }
  function paint() {
    const t=theme();
    document.body.dataset.theme=t;
    document.querySelectorAll('.lsc-themes button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.k===t));
    if(!el) return;
    const palette=t==='palette'?colours:null;
    const src=fileOf(t);
    // High quality keeps the graded pixels lossless. Native presets
    // use the original file directly in either mode.
    const encoding=highEffectQuality()&&(palette||spec().worker)?'image/png':'image/jpeg';
    const key=src+encoding+JSON.stringify(palette);
    if(key===active) return;
    active=key;
    const id=++job;
    pending=null;
    if(!spec().worker&&!palette) { show(id,src);return }
    const task=taskFor(id,key,src,encoding,palette);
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
    if(!on||!scene) return;
    if(row.dataset.scene!==String(scene.id)) {
      row.dataset.scene=scene.id; row.textContent='';
      for(const [k,[name]] of Object.entries(spec().presets)) {
        const b=document.createElement('button'); b.type='button'; b.dataset.k=k; b.textContent=name;
        b.onclick=() => { saved[scene.id]=k; try { localStorage.setItem(KEY,JSON.stringify(saved)) } catch(_) { } paint() };
        row.append(b);
      }
    }
    row.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.k===theme()));
  }
  // Animate small highlights in painting coordinates. The original artwork
  // stays still, with no extra image decodes or per-frame canvas draws.
  let motion=null,observer=null,inView=true,rate=0,tracks=[];
  function playback(){
    const play=rate>0 && inView && !renderActivity.suspended;
    for(const a of tracks){
      if(!play){if(a.playState!=='paused')a.pause();continue}
      if(a.playbackRate!==rate)a.updatePlaybackRate(rate);
      if(a.playState!=='running')a.play();
    }
  }
  addEventListener('shelf-motion-activity',playback);
  document.addEventListener('visibilitychange',()=>{
    if(!document.hidden)return;
    clearTimeout(warmTimer);
    recent.clear();
    if(!busy)resetWorker();
  });
  function clearMotion(){
    observer?.disconnect();observer=null;
    for(const a of tracks)a.cancel();
    tracks=[];motion?.remove();motion=null;
  }
  function motionLayer(speed,strength,dim){
    if(!speed||!strength||!Element.prototype.animate){clearMotion();return}
    rate=speed/50;
    if(motion && motion.dataset.scene!==String(scene.id))clearMotion();
    if(!motion){
      motion=document.createElement('div');
      motion.className='lsc-motion';
      motion.dataset.scene=scene.id;
      const art=document.createElement('div');
      motion.append(art);
      el.querySelector('.lsc-stage').append(motion);
      inView=true;
      if(window.IntersectionObserver){
        observer=new IntersectionObserver(([entry])=>{
          if(entry.target!==motion)return;
          inView=entry.isIntersecting;playback();
        });
        observer.observe(motion);
      }
      function light(x,y,w,h,colour,seconds,phase,alpha,travel,stretch,role){
        const spot=document.createElement('i');
        spot.style.cssText='left:'+x+'%;top:'+y+'%;width:'+w+'%;height:'+h+
          '%';
        spot.style.background='radial-gradient(ellipse closest-side,var(--light),transparent)';
        spot.dataset.colour=colour;
        if(role!=null)spot.dataset.role=String(role);
        art.append(spot);
        const pose=(opacity,dx,scale)=>({opacity,transform:'translate('+(-50+dx)+'%,-50%) scaleX('+scale+')'});
        tracks.push(spot.animate([pose(0,-travel,.55),pose(alpha,0,stretch),pose(0,travel,.65)],
          {duration:seconds*1000,delay:-phase*seconds*1000,iterations:Infinity,easing:'ease-in-out'}));
      }
      spec().lights?.(light);
    }
    const hexOf=c=>'#'+c.map(v=>Math.round(Math.max(0,Math.min(1,v))*255).toString(16).padStart(2,'0')).join('');
    const live=theme()==='palette'&&colours&&!spec().framed;
    const brightness=String(strength/100*(1-dim/100*.75))+(live?'|'+hexOf(colours[2])+hexOf(colours[3]):'');
    if(motion.dataset.brightness!==brightness){
      motion.dataset.brightness=brightness;
      const alphaHex=Math.round(255*(strength/100*(1-dim/100*.75))).toString(16).padStart(2,'0');
      for(const a of tracks){
        const spot=a.effect.target;
        const base=live&&spot.dataset.role!=null?hexOf(colours[+spot.dataset.role]):spot.dataset.colour;
        spot.style.setProperty('--light',base+alphaHex);
      }
    }
    playback();
  }
  function stop() {
    clearTimeout(warmTimer);
    clearMotion();
    if(!el&&!worker)return;
    job++; active=''; resetWorker();
    if(el) {
      el.querySelectorAll('.sky-layer').forEach(release);
      el.remove(); el=null
    }
    if(host) { host.removeAttribute('data-live'); host=null }
  }
  function sync(h,visual,dim,palette,speed,strength) {
    if(host!==h) stop();
    scene=visual; colours=palette;
    if(!el) {
      el=document.createElement('div'); el.className='lsc'; el.setAttribute('aria-hidden','true');
      el.innerHTML='<div class="lsc-stage"></div>';
      host=h; h.prepend(el);
    }
    el.classList.toggle('lsc-custom',!spec().framed);
    host.setAttribute('data-live','1');
    paint();
    el.style.setProperty('--lb',1-dim/100*.75);
    motionLayer(speed,strength,dim);
  }
  return { sync,stop,panel,preload };
})();
window.SCENES=SCENES;
