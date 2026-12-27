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
.lsc{position:absolute;inset:0;overflow:hidden;pointer-events:none;z-index:0}
.lsc-stage{position:absolute;left:0;bottom:0;width:100%;aspect-ratio:1672/941}
.lsc img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.lsc-fill{position:absolute;inset:-40px;background:center top/cover}
.lsc-stage .sky-layer{-webkit-mask-image:linear-gradient(transparent,#000 12%);mask-image:linear-gradient(transparent,#000 12%)}
 @media (min-aspect-ratio:1/1) {
  .lsc-stage{inset:0;width:auto;aspect-ratio:auto}
  .lsc .lsc-stage img{object-position:35% 100%;-webkit-mask-image:none;mask-image:none}
  .lsc-fill{display:none}
}
.sctb:is([data-t="15"],[data-t="16"])::before,.sctb:is([data-t="15"],[data-t="16"])>.wisp{display:none!important}
.lsc{--f:sepia(0) hue-rotate(0deg) saturate(1) brightness(var(--lb,1))}
.lsc .sky-layer,.lsc-fill{transition:filter .6s ease,opacity .6s ease}
.lsc .sky-layer{filter:var(--f)}
.lsc-fill{filter:blur(24px) var(--f)}
@media (prefers-reduced-motion:reduce){.lsc .sky-layer,.lsc-fill{transition:none}}
.lsc-themes{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
.lsc-themes button{min-height:34px;padding:0 10px;border-radius:9px;border:1px solid #ffffff33;background:transparent;color:inherit}
.lsc-themes button[aria-pressed=true]{background:#ffffff26;border-color:#fff}`;
  document.head.append(s);


  let colours=null,active='',job=0,worker=null;
  const load=src => { const i=new Image(); i.src=src; return i.decode().then(() => i) };
  const lum=(r,g,b) => .2126*r+.7152*g+.0722*b;
  async function canvasOf(src) {
    const art=await load(src),c=document.createElement('canvas');
    c.width=1672; c.height=941;
    const x=c.getContext('2d',{ willReadFrequently: true }); x.drawImage(art,0,0,c.width,c.height);
    return { c,x,img: x.getImageData(0,0,c.width,c.height) };
  }
  const url=(c,type) => new Promise(done => c.toBlob(b => done(URL.createObjectURL(b)),type,.9));
  async function snow(src,colours) {
    const a=await canvasOf(src),d=a.img.data;
    /* dark to light: zenith, mid, lit cloud, sun */
    const stops=[0,1,2,3].map(i => colours[i].map(v => v*255)),at=[0,.34,.62,1],lut=[];
    for(let l=0;l<256;l++) {
      const v=l/255; let i=0; while(i<2&&v>at[i+1]) i++;
      const k=Math.min(1,Math.max(0,(v-at[i])/(at[i+1]-at[i])));
      const col=stops[i].map((c,j) => c+(stops[i+1][j]-c)*k),shift=(l-lum(...col))*.8;
      lut.push(col.map(c => c+shift));
    }
    for(let p=0;p<d.length;p+=4) {
      const m=lut[Math.round(lum(d[p],d[p+1],d[p+2]))];
      for(let j=0;j<3;j++) d[p+j]=m[j]*.92+d[p+j]*.08;
    }
    a.x.putImageData(a.img,0,0);
    return url(a.c,'image/jpeg');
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
    stage.insertBefore(img,fg);
    const fill=document.createElement('div');
    fill.className='lsc-fill'; fill.style.opacity=0;
    fill.style.backgroundImage='url("'+src+'")';
    el.insertBefore(fill,stage);
    fg.hidden=scene!==15;
    requestAnimationFrame(()=>requestAnimationFrame(()=>{
      if(!img.isConnected) return;
      img.style.opacity=fill.style.opacity=1;
      setTimeout(()=>{
        while(img.previousElementSibling) release(img.previousElementSibling);
        while(fill.previousElementSibling) fill.previousElementSibling.remove();
      },650);
    }));
  }
  let pending=null,busy=false;
  function dispatch() {
    if(busy||!pending) return;
    const task=pending; pending=null;
    try {
      if(!worker) {
        worker=new Worker('js/island-light.js?v=122');
        worker.onerror=()=>{
          worker.terminate(); worker=null; busy=false;
          if(scene===16&&el) show(job,'assets/'+SET[16].presets[theme()][1]+'.webp');
          pending=null;
        };
      }
      // Older Safari can still run the same colour pass in a worker if the
      // page handles decoding and encoding with an ordinary canvas.
      const current=worker;
      let canvas;
      worker.onmessage=async ({data:{id,blob,needsCanvas,study,frame}})=>{
        try {
          if(needsCanvas&&id===job&&task.palette) {
            const [art,mask,sky]=await Promise.all(['island','island-matte','kame-'+study].map(name=>canvasOf('assets/'+name+'.webp')));
            if(current!==worker) return;
            canvas=art;
            current.postMessage({...task,frame:art.img,mask:mask.img.data,sky:sky.img.data},
              [art.img.data.buffer,mask.img.data.buffer,sky.img.data.buffer]);
            return;
          }
          if(frame&&id===job) {
            canvas.x.putImageData(frame,0,0);
            await show(id,await url(canvas.c,'image/jpeg'));
          } else if(id===job) show(id,blob?URL.createObjectURL(blob):task.src);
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
  async function paint() {
    const t=theme();
    document.body.dataset.theme=t;
    document.querySelectorAll('.lsc-themes button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.k===t));
    if(!el) return;
    const palette=t==='palette'?colours:null;
    const src='assets/'+SET[scene].presets[t][1]+'.webp';
    const key=src+JSON.stringify(palette);
    if(key===active) return;
    active=key;
    const id=++job;
    if(scene===16) {
      pending={id,src,preset:SET[16].presets[t][1].slice(5),palette};
      dispatch();
    } else {
      resetWorker();
      const fg=el.querySelector('.foreground-layer');
      if(!fg.src) fg.src='assets/'+SET[15].fg+'.webp';
      show(id,palette?await snow(src,palette).catch(()=>src):src);
    }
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
      el.innerHTML='<div class="lsc-stage"><img class="foreground-layer" hidden alt=""></div>';
      host=h; h.prepend(el);
    }
    host.setAttribute('data-live','1');
    paint();
    el.style.setProperty('--lb',1-dim/100*.75);
  }
  return { sync,stop,panel };
})();
window.SCENES=SCENES;
