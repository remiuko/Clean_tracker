/* Snow uses a separate foreground. Island paintings include the whole scene. */
const SCENES=(() => {
  /* The first preset is the default. */
  const SET={
    16:{presets:{palette:['Follow palette','kame-pastel'],pastel:['Pastel','kame-pastel'],magenta:['Magenta','kame-magenta'],crimson:['Crimson','kame-crimson'],
      emerald:['Emerald aurora','kame-emerald'],night:['Night aurora','kame-night']}},
    23:{kind:'shrine',ext:'jpg',presets:{palette:['Follow palette','shrine-bay'],original:['Original','shrine-bay']}},
    24:{kind:'arch',ext:'jpg',presets:{palette:['Follow palette','sky-arch'],original:['Original','sky-arch']}},
    25:{kind:'lantern',ext:'jpg',presets:{palette:['Follow palette','lantern-ridge'],original:['Original','lantern-ridge']}},
    30:{kind:'bamboo',ext:'jpg',presets:{palette:['Follow palette','bamboo-rain'],original:['Original','bamboo-rain']}},
    31:{kind:'conservatory',ext:'jpg',presets:{palette:['Follow palette','conservatory'],original:['Original','conservatory']}},
    32:{kind:'tidepool',ext:'jpg',presets:{palette:['Follow palette','tide-pool'],original:['Original','tide-pool']}},
    33:{kind:'astral',ext:'webp',presets:{palette:['Follow palette','astral-blade'],original:['Original','astral-blade']}},
    34:{kind:'dunes',ext:'webp',presets:{palette:['Follow palette','desert-dunes'],original:['Original','desert-dunes']}},
    35:{kind:'icecave',ext:'webp',presets:{palette:['Follow palette','glacial-ice'],original:['Original','glacial-ice']}},
    36:{kind:'archive',ext:'webp',presets:{palette:['Follow palette','spirit-archive'],original:['Original','spirit-archive']}},
    37:{kind:'obsidian',ext:'webp',presets:{palette:['Follow palette','obsidian-glass'],original:['Original','obsidian-glass']}}
  };
  const fileOf=(id,key)=>SET[id].presets[key][1]+'.'+(SET[id].ext||'webp');
  const KEY='shelf.scene.v3';
  let el=null,host=null,scene=16,saved={};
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
    .lsc:not(.lsc-snow):not(.lsc-custom){--scene-height:max(90cqh,100cqw * 941 / 1672)}
    @container (1/1 <= aspect-ratio < 1672/941){
      .lsc:not(.lsc-snow):not(.lsc-custom) .lsc-stage{
        top:auto;height:var(--scene-height);
        mask-image:linear-gradient(transparent,#000 min(16px,100cqh - 100%))
      }
      .lsc:not(.lsc-snow):not(.lsc-custom) .lsc-fill{
        display:block;inset:auto 0 calc(var(--scene-height) - 22px);
        height:calc(100% - var(--scene-height) + 44px);
        background-size:auto var(--scene-height);background-position:35% top;
        transform:scaleY(-1);filter:blur(6px) var(--f)
      }
    }
    @container (aspect-ratio > 1672/941){
      .lsc:not(.lsc-snow):not(.lsc-custom) .lsc-stage{
        inset:0;margin:auto;aspect-ratio:auto;width:max(90%,100cqh * 1672 / 941);
        --fade:min(4%,50cqw - 50%);
        mask-image:linear-gradient(to right,transparent,#000 var(--fade),#000 calc(100% - var(--fade)),transparent)
      }
      .lsc:not(.lsc-snow):not(.lsc-custom) .lsc-fill{display:block;background-position:center bottom}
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
.lsc-custom .lsc-stage{inset:0;width:auto;aspect-ratio:auto}
.lsc-custom .lsc-stage img{object-fit:cover;object-position:center;mask-image:none;-webkit-mask-image:none}
.lsc-custom .lsc-fill{display:none}
.sctb:is([data-t="16"],[data-t="23"],[data-t="24"],[data-t="25"],[data-t="30"],[data-t="31"],[data-t="32"],[data-t="33"],[data-t="34"],[data-t="35"],[data-t="36"],[data-t="37"])::before,.sctb:is([data-t="16"],[data-t="23"],[data-t="24"],[data-t="25"],[data-t="30"],[data-t="31"],[data-t="32"],[data-t="33"],[data-t="34"],[data-t="35"],[data-t="36"],[data-t="37"])>.wisp{display:none!important}
.lsc-motion{position:absolute;inset:0;container-type:size;overflow:hidden;pointer-events:none}
.lsc-motion>div{position:absolute;inset:0}
@supports(width:1cqw){
  .lsc-snow .lsc-motion>div{margin:auto;width:min(100%,177.77778cqh);height:min(100%,56.25cqw)}
  .lsc:not(.lsc-snow):not(.lsc-custom) .lsc-motion>div{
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
    const snow=scene===15,custom=!!SET[scene].kind,overlay=snow&&theme()!=='palette';
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      if(!img.isConnected) return;
      img.style.opacity=fill.style.opacity=1;
      fg.style.opacity=overlay?'1':'0';
      rider.style.opacity=snow||custom?'0':'1';
      setTimeout(()=>{
        while(img.previousElementSibling) release(img.previousElementSibling);
        while(fill.previousElementSibling) fill.previousElementSibling.remove();
      },500);
    }));
  }
  // A warm job only fills the byte-bounded cache. A matching foreground
  // request can adopt it without ever showing a speculative palette.
  let pending=null,busy=false,idleTimer=0,warmTimer=0;
  function preload(palette){
    clearTimeout(warmTimer);
    if(lightDevice||!el||theme()!=='palette'||navigator.connection?.saveData||
       !window.OffscreenCanvas||!window.createImageBitmap)return;
    const version=job;
    warmTimer=setTimeout(()=>{
      if(version!==job||!el||!inView||busy||pending||renderActivity.paused||SC.drag||SC.goal!=null)return;
      const file=fileOf(scene,'palette'),src='assets/'+file;
      const encoding=highEffectQuality()?'image/png':'image/jpeg';
      const key=src+encoding+JSON.stringify(palette);
      if(active===key||recent.has(key))return;
      pending={id:0,key,src,file,encoding,palette,snow:scene===15,kind:SET[scene].kind||''};
      dispatch();
    },500);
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
      if(!worker) {
        worker=new Worker('js/island-light.js?v=166');
      }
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
      worker.onmessage=async ({data:{id,blob,needsCanvas,study,frame}})=>{
        try {
          if(needsCanvas&&id===job&&task.palette) {
            if(task.kind){
              const art=await canvasOf('assets/'+task.file);
              if(current!==worker) return;
              canvas=art;
              current.postMessage({...task,frame:art.img},[art.img.data.buffer]);
              return;
            }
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
            if(!task.snow&&!task.kind)islandLight(output.getContext('2d'));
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
    const file=fileOf(scene,t),src='assets/'+file,kind=SET[scene].kind||'';
    // High quality keeps the graded pixels lossless. Native presets
    // use the original file directly in either mode.
    const encoding=highEffectQuality()&&(palette||scene===16)?'image/png':'image/jpeg';
    const key=src+encoding+JSON.stringify(palette);
    if(key===active) return;
    active=key;
    const id=++job,snow=scene===15;
    pending=null;
    if(!snow&&!kind) {
      const rider=el.querySelector('.island-rider');
      if(!rider.src)rider.src='assets/island-rider.svg';
    }
    if(snow&&!palette) {
      const fg=el.querySelector('.foreground-layer');
      if(!fg.src) fg.src='assets/'+SET[15].fg+'.webp';
      show(id,src);return
    }
    if(kind&&!palette) { show(id,src);return }
    const task={id,src,file,key,snow,kind,encoding,preset:kind?'':SET[scene].presets[t][1].slice(5),palette};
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
    if(motion && motion.dataset.scene!==String(scene))clearMotion();
    if(!motion){
      motion=document.createElement('div');
      motion.className='lsc-motion';
      motion.dataset.scene=scene;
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
      if(scene===15){
        light(56.7,53.7,26,39,'#fff5d5',7,0,.48,0,1);
        light(56,82,27,5,'#fff9ef',7,.97,.63,6,1);
        light(39,88,14,2.6,'#ffffff',7,.92,.72,8,1);
        for(const [i,[x,y]] of [[3,10],[11,6],[19,11],[26,4],[32,9],[42,6],[8,16]].entries()){
          if(lightDevice&&i%2)continue;
          light(x,y,.55,.98,'#ffffff',3.4+i*.49,(i*.37)%1,1,0,1);
        }
      }else if(scene===23){
        // Horizon break glow, bay shimmer path, and cliffside stone lanterns.
        light(63.5,55.5,24,18,'#ffe8c8',7.5,.1,.36,0,1.05,2);
        light(15.5,74.5,4.2,7.2,'#ffcb7d',4.1,.2,.55,0,1);
        light(27.5,76.5,4.4,7.5,'#ffcb7d',4.7,.65,.58,0,1);
        for(let i=0;i<(lightDevice?6:11);i++){
          const x=59+(i*3.1)%11,y=64+(i*1.6)%15;
          light(x,y,4+i%3,.55+i%2*.22,'#fff2de',3.4+i%5*.48,(i*.31)%1,.62,18,1.25,3);
        }
        for(const [i,[x,y]] of [[36,66.5],[47,65],[79.5,65.5],[97,76]].entries()){
          light(x,y,.65,1.1,'#ffe9b8',3.8+i*.55,(i*.41)%1,.8,0,1);
        }
      }else if(scene===24){
        // Backlit arch glow, soft rays, and drifting sunlight across cloud tops.
        light(84,45,28,32,'#fff0c2',7.2,0,.38,0,1.08,2);
        light(77,48,14,22,'#fff6dc',6.8,.4,.32,0,1.04,3);
        light(68,18,22,10,'#e8f4ff',9.5,.25,.22,12,1.15,3);
        light(86,26,18,14,'#fff4d6',8.4,.7,.26,10,1.1,2);
        for(const [i,[x,y,w,h]] of [[32,62,18,5],[52,56,16,4],[18,78,22,6],[46,74,14,4]].entries()){
          if(lightDevice&&i%2)continue;
          light(x,y,w,h,'#fff2d9',8+i*1.1,(i*.33)%1,.24,10,1.12,3);
        }
      }else if(scene===25){
        // Warm paper lantern halo, drifting aurora bands, and twinkling stars.
        light(22.3,68.5,8.5,14.5,'#ffcf85',4.4,.1,.52,0,1.02);
        light(22.3,73.5,14,6,'#ffca80',5.2,.35,.22,0,1);
        for(const [i,[x,y,w,h,c]] of [[46,39,26,14,'#b8ffe9'],[62,27,28,16,'#a3fff0'],[78,22,26,18,'#9be7ff'],[88,35,20,12,'#c7fff3']].entries()){
          if(lightDevice&&i===3)continue;
          light(x,y,w,h,c,9.5+i*1.4,(i*.29)%1,.18,9,1.14,i%2?3:2);
        }
        light(63,79,22,6,'#dbe8ff',8.5,.5,.18,8,1.1,3);
        for(const [i,[x,y]] of [[5.2,11.8],[14.8,12.5],[26.5,5.5],[38.9,7.9],[47.2,12.8],[55.5,7.2],[64.8,4],[80.6,17.2],[91.5,14.8],[95,21.5]].entries()){
          if(lightDevice&&i%2)continue;
          light(x,y,.58,1.02,'#ffffff',3.1+i*.43,(i*.37)%1,.95,0,1);
        }
      }else if(scene===30){
        // Warm wooden lantern halo, wet stone bounce, and drifting twilight bamboo mist.
        light(69.2,61.5,8.2,13.5,'#ffcb7e',4.2,.1,.58,0,1.02);
        light(65,80,18,7.5,'#ffc576',5.2,.35,.28,0,1.05);
        light(49.5,24,22,16,'#ffd9a8',8.2,.2,.28,6,1.08,2);
        light(49,54,28,18,'#cce6ff',9.4,.4,.22,12,1.16,3);
        light(50,68,24,14,'#d5ecff',8.6,.7,.20,10,1.14,3);
        for(const [i,[x,y,w,h]] of [[49,78,12,2.5],[48,88,16,3],[52,72,9,1.8]].entries()){
          light(x,y,w,h,'#e6f2ff',4.5+i*.8,(i*.35)%1,.32,12,1.2,3);
        }
      }else if(scene===31){
        // Crescent moon halo, warm candlelit conservatory windows, cloud-sea glow, and stars.
        light(21.8,17.8,12,18,'#d9eeff',6.8,.15,.44,0,1.04,3);
        light(28,68,30,12,'#ffcfa8',8.5,.3,.30,8,1.12,2);
        for(const [i,[x,y]] of [[57,56],[66,56],[78,57],[89,57]].entries()){
          light(x,y,7.5,12,'#ffcc80',3.8+i*.6,(i*.29)%1,.42,0,1);
        }
        for(const [i,[x,y]] of [[9.5,5.5],[16.8,3.8],[29.8,9.2],[35.5,5.5],[43.2,12],[51.2,4.8],[58.5,7.5]].entries()){
          if(lightDevice&&i%2)continue;
          light(x,y,.58,1.02,'#ffffff',3.2+i*.46,(i*.37)%1,.95,0,1);
        }
      }else if(scene===32){
        // Glowing horizon break, sunlit cumulus rim, and shimmering glass tide pools.
        light(34.5,47.5,26,16,'#ffe8c8',7.4,.1,.38,0,1.06,2);
        light(68,31,24,18,'#fff0df',8.8,.35,.26,6,1.08,3);
        for(const [i,[x,y,w,h]] of [[44,79,14,2.8],[59,75,11,2.2],[34,65,12,2.1],[22,69,10,1.9],[11,58,11,1.8],[48,56,14,1.9]].entries()){
          if(lightDevice&&i%2)continue;
          light(x,y,w,h,'#fff3e2',3.6+i*.52,(i*.31)%1,.50,15,1.22,3);
        }
      }else if(scene===33){
        // Colossal moon halo, mirror-water path shimmer, and drifting wind-mote petals along the arc.
        light(73.5,49.5,26,34,'#e4f0ff',7.6,.1,.32,0,1.06,3);
        light(74,62,22,5.5,'#e8f3ff',5.4,.35,.32,12,1.16,3);
        light(69,77,18,4.2,'#dcedff',6.2,.5,.26,10,1.14,2);
        light(64,88,16,3.8,'#d4e6ff',6.8,.7,.22,12,1.15,3);
        for(const [i,[x,y]] of [[17,25],[29,34],[42,41],[55,56],[89,26],[95,39]].entries()){
          if(lightDevice&&i%2)continue;
          light(x,y,1.1,1.6,'#ffffff',4.2+i*.58,(i*.33)%1,.78,16,1.22,3);
        }
      }else if(scene===34){
        // Minimalist breathing sheen sweeping softly along the sculptural dune ridge.
        light(59,36,28,22,'#fff2e2',8.8,.15,.20,10,1.08,3);
        light(55,66,26,20,'#e8f0ff',9.6,.55,.16,12,1.10,2);
      }else if(scene===35){
        // Translucent glacial archway glow, glassy meltwater mirror reflection, and subtle crystal glints.
        light(48.5,36.5,28,24,'#c9f0ff',7.4,.1,.30,0,1.06,3);
        light(48.5,79,28,16,'#bfe9ff',8.2,.45,.26,8,1.10,2);
        for(const [i,[x,y,w,h]] of [[48,74,16,2.2],[38,84,12,1.9],[60,86,12,1.9]].entries()){
          if(lightDevice&&i===2)continue;
          light(x,y,w,h,'#e6faff',4.2+i*.7,(i*.33)%1,.36,14,1.2,3);
        }
      }else if(scene===36){
        // Constellation dome & portal star twinkle, drifting light shafts, polished floor glow, and warm railing lantern.
        light(78.6,82.8,7.4,11.5,'#ffcf82',4.0,.08,.60,0,1.03);
        light(80,91,14,6,'#ffca7a',5.0,.3,.24,0,1.02);
        light(50.5,56,24,28,'#d4eaff',7.6,.15,.26,0,1.06,3);
        light(36,40,14,26,'#c8e2ff',8.6,.35,.18,8,1.10,2);
        light(64,40,14,26,'#c8e2ff',9.2,.65,.18,8,1.10,3);
        light(50,86,28,8,'#d6ecff',6.8,.4,.22,10,1.12,3);
        for(const [i,[x,y]] of [[43,14],[48,22],[56,16],[60,25],[46,48],[53,53],[49,64],[55,44]].entries()){
          if(lightDevice&&i%2)continue;
          light(x,y,.65,1.05,'#ffffff',3.1+i*.44,(i*.37)%1,.92,0,1);
        }
      }else if(scene===37){
        // Refined slow grazing sheen gliding along the frosted smoked-glass ribbons.
        light(62,56,28,18,'#dce8ff',8.6,.15,.22,12,1.10,3);
        light(85,72,22,20,'#e8e6ff',9.4,.45,.20,10,1.08,2);
        light(24,24,22,18,'#d4e4ff',10.2,.7,.16,10,1.08,3);
      }else{
        // Only open stretches of sea, clear of the shoreline and rider.
        for(let i=0;i<16;i+=lightDevice?2:1){
          const x=i<4?4+(i%2)*4:69+(i*17)%26;
          const y=79+(i*7)%20;
          light(x,y,3+i%4,.45+i%3*.14,'#cbfaff',3.2+i%6*.45,(i*.39)%1,.82,24,1.25);
        }
        light(43,94,28,3.5,'#fff1cd',6,.3,.56,9,1);
      }
    }
    const hexOf=c=>'#'+c.map(v=>Math.round(Math.max(0,Math.min(1,v))*255).toString(16).padStart(2,'0')).join('');
    const live=theme()==='palette'&&colours&&SET[scene].kind;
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
  function sync(h,id,dim,palette,speed,strength) {
    if(host!==h) stop();
    scene=id; colours=palette;
    if(!el) {
      el=document.createElement('div'); el.className='lsc'; el.setAttribute('aria-hidden','true');
      el.innerHTML='<div class="lsc-stage"><img class="foreground-layer" alt=""><img class="island-rider" alt=""></div>';
      host=h; h.prepend(el);
    }
    el.classList.toggle('lsc-snow',scene===15);
    el.classList.toggle('lsc-custom',!!SET[scene].kind);
    host.setAttribute('data-live','1');
    paint();
    el.style.setProperty('--lb',1-dim/100*.75);
    motionLayer(speed,strength,dim);
  }
  return { sync,stop,panel,preload };
})();
window.SCENES=SCENES;
