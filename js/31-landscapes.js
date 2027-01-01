/* Snow uses a separate foreground. Island paintings include the whole scene. */
const SCENES=(() => {
  /* The first preset is the default. */
  const SET={
    16:{presets:{palette:['Follow palette','kame-pastel'],pastel:['Pastel','kame-pastel'],magenta:['Magenta','kame-magenta'],crimson:['Crimson','kame-crimson'],
      emerald:['Emerald aurora','kame-emerald'],night:['Night aurora','kame-night']}},
    33:{kind:'astral',ext:'webp',presets:{palette:['Follow palette','astral-blade'],original:['Original','astral-blade']}},
    34:{kind:'dunes',ext:'webp',presets:{palette:['Follow palette','desert-dunes'],original:['Original','desert-dunes']}},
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
.flight-layer,.lsc-motion{position:absolute;inset:0;container-type:size;overflow:hidden;pointer-events:none}
.flight-layer>div,.lsc-motion>div{position:absolute;inset:0}
@supports(width:1cqw){
  .lsc-snow .lsc-motion>div{margin:auto;width:min(100%,177.77778cqh);height:min(100%,56.25cqw)}
  .flight-layer>div,.lsc:not(.lsc-snow):not(.lsc-custom) .lsc-motion>div{
    inset:auto auto 0 35%;transform:translateX(-35%);
    width:max(100%,177.77778cqh);height:max(100%,56.25cqw)
  }
  .lsc-custom .lsc-motion>div{
    inset:auto;left:50%;top:50%;transform:translate(-50%,-50%);
    width:max(100%,177.77778cqh);height:max(100%,56.25cqw)
  }
}
.flight-layer canvas{position:absolute;left:calc(100% * 1000 / 1672);top:calc(100% * 400 / 941);width:calc(100% * 160 / 1672);height:calc(100% * 128 / 941);filter:var(--f)}
.lsc-motion i{position:absolute;display:block}
.lsc{--f:brightness(var(--lb,1))}
.flight-layer,.lsc img,.lsc-fill{transition:filter .6s ease,opacity .46s cubic-bezier(.25,.1,.25,1)}
.lsc img{filter:var(--f)}
.lsc .foreground-layer{opacity:0}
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
    if(img.src?.startsWith('blob:')) URL.revokeObjectURL(img.src);
    img.remove();
  }
  // A small registered tile shares the sky's cover geometry and crossfade.
  // Sample light after grading so cached skies and fixed presets work alike.
  let flightArt;
  async function flightLayer(sky){
    if(!CSS.supports('width:1cqw'))return;
    const art=await (flightArt??=load('assets/island-flight.png'));
    const tile=document.createElement('canvas');
    const w=tile.width=art.naturalWidth,h=tile.height=art.naturalHeight;
    const ctx=tile.getContext('2d',{willReadFrequently:true});
    ctx.drawImage(art,0,0);
    const frame=ctx.getImageData(0,0,w,h),p=frame.data;
    const sx=sky.naturalWidth/1672,sy=sky.naturalHeight/941;
    ctx.drawImage(sky,1000*sx,400*sy,160*sx,128*sy,0,0,160,128);
    const skyData=ctx.getImageData(0,0,160,128).data;
    const sample=(x,y)=>skyData.slice(4*(y*160+x),4*(y*160+x)+3);
    const ambient=sample(37,44),rim=sample(70,63),core=sample(48,100);
    // Trace the shoulder only. The sunset behind it also contains orange.
    ctx.clearRect(0,0,w,h);
    ctx.fill(new Path2D('M191 263 Q194 246 192 226 Q204 208 223 209 L236 202 Q263 204 282 235 L280 242 Q249 233 225 244 L222 240 Q204 243 191 263Z'));
    const sleeve=ctx.getImageData(0,0,w,h).data;
    const inkBase=[17,7,8],inkLight=[.64,.87,1];
    const yellow=new Int16Array(w*h);
    for(let k=0;k<yellow.length;k++)yellow[k]=p[k*4+1]-p[k*4+2];
    const clamp=t=>Math.max(0,Math.min(1,t));
    for(let i=0;i<p.length;i+=4){
      const x=(i/4%w)*160/w,y=Math.floor(i/4/w)*128/h;
      const r=p[i],g=p[i+1],b=p[i+2];
      // The yellow paint has a pronounced green-blue separation. Its
      // original shading controls the distance between the two sky tones.
      const shirt=sleeve[i+3]/255;
      const k=i/4;
      const cloud=clamp((yellow[k]-37)/42)*clamp((y-48)/5)*(1-shirt);
      // Partly covered rim pixels contain red from the original sunset.
      // Use rim light there, without flattening similarly dark inner curls.
      const outside=cloud && Math.min(yellow[k-6],yellow[k+6],yellow[k-w*6],yellow[k+w*6])<37;
      const tone=outside?1:clamp((g-149)/88);
      const head=x>41&&x<73&&y>24&&y<66;
      const hair=head?clamp((136-r)/72):0;
      const rider=Math.max(hair,shirt)*(1-cloud);
      const opacity=Math.max(rider,cloud)*clamp((158-x)/36);
      if(!opacity){p[i+3]=0;continue}
      for(let j=0;j<3;j++){
        const local=ambient[j]*.8+rim[j]*.2;
        const ink=inkBase[j]+inkLight[j]*g;
        const cloth=j===2?b*.68:p[i+j];
        const shade=hair>.1&&!shirt?ink*.91+local*.09:cloth*.74+local*.26;
        const lit=core[j]+(rim[j]-core[j])*tone;
        p[i+j]=rider ? shade+(lit-shade)*cloud : lit;
      }
      p[i+3]=255*opacity;
    }
    ctx.putImageData(frame,0,0);
    const layer=document.createElement('div');
    layer.className='flight-layer';
    layer.style.opacity=0;
    layer.appendChild(document.createElement('div')).appendChild(tile);
    return layer;
  }
  async function show(id,src) {
    const img=new Image();
    img.className='sky-layer'; img.alt=''; img.style.opacity=0; img.src=src;
    try { await img.decode() } catch(_) { release(img); return }
    if(id!==job||!el) { release(img); return }
    const stage=el.querySelector('.lsc-stage'),fg=stage.querySelector('.foreground-layer');
    const detail=scene===16?await flightLayer(img).catch(()=>{flightArt=null}):null;
    if(id!==job||!el){release(img);return}
    stage.insertBefore(img,fg);
    if(detail)stage.insertBefore(detail,fg);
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
      if(detail)detail.style.opacity=1;
      fg.style.opacity=overlay?'1':'0';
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
        worker=new Worker('js/island-light.js?v=213');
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
      el.innerHTML='<div class="lsc-stage"><img class="foreground-layer" alt=""></div>';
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
