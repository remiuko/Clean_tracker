/* Still two-layer scenes: only .sky-layer is colour-filtered, the foreground keeps its own colours. */
const SCENES=(() => {
  /* each preset is a painted sky; the foreground never changes. The first is the default. */
  const SET={
    15:{fg:'snow-fg-v2',presets:{sunrise:['Rose sunrise','snow-sunrise'],aurora:['Aurora','snow-aurora'],palette:['Follow palette','snow-sunrise']}},
    16:{fg:'kame-foreground',presets:{pastel:['Pastel','kame-pastel'],magenta:['Magenta','kame-magenta'],crimson:['Crimson','kame-crimson'],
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
#pgbg .lsc-stage{bottom:8vh}
.lsc img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.lsc .sky-layer,.lsc-fill{transition:filter .6s ease;will-change:filter}
.lsc-fill{position:absolute;inset:-40px;background:center top/cover}
.lsc-stage .sky-layer{-webkit-mask-image:linear-gradient(transparent,#000 12%);mask-image:linear-gradient(transparent,#000 12%)}
.sctb:is([data-t="15"],[data-t="16"])::before,.sctb:is([data-t="15"],[data-t="16"])>.wisp{display:none!important}
.lsc{--f:sepia(0) hue-rotate(0deg) saturate(1) brightness(var(--lb,1))}
.lsc .sky-layer,.lsc-fill{transition:filter .6s ease,opacity .6s ease}
.lsc .sky-layer{filter:var(--f)}
.lsc-fill{filter:blur(24px) var(--f)}
.lsc-themes{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
.lsc-themes button{min-height:34px;padding:0 10px;border-radius:9px;border:1px solid #ffffff33;background:transparent;color:inherit}
.lsc-themes button[aria-pressed=true]{background:#ffffff26;border-color:#fff}`;
  document.head.append(s);

  /* Follow palette: one palette hue for the sky, so each cloud keeps its own light and shade
     (dark blue beside light blue). The small cloud, trail and house sign get a contrasting colour. */
  let colours=null,made={ key:'',sky:'',fg:'' },job=0;
  const load=src => { const i=new Image(); i.src=src; return i.decode().then(() => i) };
  const lum=(r,g,b) => .2126*r+.7152*g+.0722*b;
  function hsl(r,g,b) {
    const hi=Math.max(r,g,b),lo=Math.min(r,g,b),d=hi-lo,l=(hi+lo)/2;
    if(!d) return [0,0,l];
    const h=hi===r? (g-b)/d+6:hi===g? (b-r)/d+2:(r-g)/d+4;
    return [(h*60)%360,d/(1-Math.abs(2*l-1)),l];
  }
  function rgb(h,s,l) {
    const f=n => { const k=(n+h/30)%12; return 255*(l-s*Math.min(l,1-l)*Math.max(-1,Math.min(k-3,9-k,1))) };
    return [f(0),f(8),f(4)];
  }
  /* colour a pixel with tint while keeping its original brightness */
  function shade(d,p,tint,a) {
    const l=lum(d[p],d[p+1],d[p+2]),t=lum(...tint);
    for(let j=0;j<3;j++) {
      const v=l<t? tint[j]*l/t : tint[j]+(255-tint[j])*(l-t)/(255-t||1);
      d[p+j]+=(v-d[p+j])*a;
    }
  }
  function pick() {
    const all=colours.map(c => hsl(...c));
    const base=all[0][1]>.2? all[0]:all[2];
    const far=h => { const d=Math.abs(h-base[0]); return Math.min(d,360-d) };
    /* accent, highlight or secondary: whichever hue sits furthest from the sky's */
    const other=[all[2],all[3],all[5]].filter(c => c&&c[1]>.25).sort((a,b) => far(b[0])-far(a[0]))[0];
    return {
      sky: rgb(base[0],base[1]<.12? base[1]:Math.min(.8,Math.max(.5,base[1])),.5),
      pop: rgb(other&&far(other[0])>40? other[0]:(base[0]+150)%360,.95,.6)
    };
  }
  async function canvasOf(src) {
    const art=await load(src),c=document.createElement('canvas');
    c.width=1672; c.height=941;
    const x=c.getContext('2d',{ willReadFrequently: true }); x.drawImage(art,0,0,c.width,c.height);
    return { c,x,img: x.getImageData(0,0,c.width,c.height) };
  }
  const url=(c,type) => new Promise(done => c.toBlob(b => done(URL.createObjectURL(b)),type,.9));
  async function repaint(src) {
    const key=src+JSON.stringify(colours);
    if(made.key===key) return made;
    const { sky,pop }=pick(),kame=scene===16;
    const a=await canvasOf(src),d=a.img.data;
    const mask=kame? (await canvasOf('assets/kame-glow-mask.png')).img.data:null;
    for(let p=0;p<d.length;p+=4) {
      const m=mask? mask[p]/255:0;
      if(m>0) {
        /* lift the trail so it reads as a glow */
        const l=lum(d[p],d[p+1],d[p+2]),lift=Math.min(1,165/(l||1));
        const o=[d[p],d[p+1],d[p+2]];
        shade(d,p,sky,.95);
        for(let j=0;j<3;j++) { const v=Math.min(255,pop[j]*(l*lift/lum(...pop)*.35+.75)); d[p+j]+=(v-d[p+j])*m }
      } else shade(d,p,sky,.92);
    }
    a.x.putImageData(a.img,0,0);
    const next={ key,sky: await url(a.c,'image/jpeg'),fg: '' };
    if(kame) {
      /* only the blue lettering inside the sign's box changes */
      const f=await canvasOf(`assets/${SET[scene].fg}.webp`),q=f.img.data;
      for(let y=530;y<608;y++) for(let x=648;x<748;x++) {
        const p=(y*1672+x)*4,blue=Math.min(q[p+2],q[p+1]+40)-q[p];
        if(q[p+3]&&blue>25) shade(q,p,pop,Math.min(1,(blue-25)/50));
      }
      f.x.putImageData(f.img,0,0);
      next.fg=await url(f.c,'image/png');
    }
    const old=made; made=next;
    setTimeout(() => { for(const u of [old.sky,old.fg]) if(u) URL.revokeObjectURL(u) },2000);
    return made;
  }
  /* cross-fade to the preset's sky once it is ready */
  async function paint() {
    const t=theme(),mine=++job;
    let src=`assets/${SET[scene].presets[t][1]}.webp`;
    document.body.dataset.theme=t;
    document.querySelectorAll('.lsc-themes button').forEach(b => b.setAttribute('aria-pressed',b.dataset.k===t));
    if(!el) return;
    let front=`assets/${SET[scene].fg}.webp`;
    if(t==='palette'&&colours) {
      const r=await repaint(src).catch(() => null);
      if(r) { src=r.sky; front=r.fg||front }
    }
    if(mine!==job||!el) return;
    const sign=el.querySelector('.foreground-layer');
    if(sign.getAttribute('src')!==front) sign.src=front;
    const stage=el.querySelector('.lsc-stage'),fg=stage.querySelector('.foreground-layer');
    const skies=stage.querySelectorAll('.sky-layer'),top=skies[skies.length-1];
    if(top&&top.getAttribute('src')===src) return;
    const img=new Image(); img.className='sky-layer'; img.alt=''; img.style.opacity=0; img.src=src;
    stage.insertBefore(img,fg);
    img.decode().catch(() => {}).then(() => {
      if(!el||!img.isConnected) return;
      img.style.opacity=1; el.firstChild.style.backgroundImage=`url("${src}")`;
      setTimeout(() => { while(img.previousElementSibling) img.previousElementSibling.remove() },650);
    });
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
    paint();
  }
  function stop() {
    if(el) { el.remove(); el=null }
    if(host) { host.removeAttribute('data-live'); host=null }
  }
  function sync(h,id,dim,palette) {
    if(host!==h) stop();
    scene=id; colours=palette;
    if(!el) {
      el=document.createElement('div'); el.className='lsc'; el.setAttribute('aria-hidden','true');
      el.innerHTML='<div class="lsc-fill"></div><div class="lsc-stage"><img class="foreground-layer" alt=""></div>';
      host=h; h.prepend(el);
    }
    host.setAttribute('data-live','1');
    paint();
    el.style.setProperty('--lb',1-dim/100*.75);
  }
  return { sync,stop,panel };
})();
window.SCENES=SCENES;
