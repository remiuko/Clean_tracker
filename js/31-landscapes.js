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
body[data-theme=palette] .lsc{--f:sepia(.55) hue-rotate(var(--ph,0deg)) saturate(1.7) brightness(var(--lb,1))}
.lsc .sky-layer,.lsc-fill{transition:filter .6s ease,opacity .6s ease}
.lsc .sky-layer{filter:var(--f)}
.lsc-fill{filter:blur(24px) var(--f)}
.lsc-themes{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}
.lsc-themes button{min-height:34px;padding:0 10px;border-radius:9px;border:1px solid #ffffff33;background:transparent;color:inherit}
.lsc-themes button[aria-pressed=true]{background:#ffffff26;border-color:#fff}`;
  document.head.append(s);

  /* cross-fade to the preset's sky once it has loaded */
  function paint() {
    const t=theme(),src=`assets/${SET[scene].presets[t][1]}.webp`;
    document.body.dataset.theme=t;
    document.querySelectorAll('.lsc-themes button').forEach(b => b.setAttribute('aria-pressed',b.dataset.k===t));
    if(!el) return;
    const stage=el.querySelector('.lsc-stage'),fg=stage.querySelector('.foreground-layer');
    fg.src=`assets/${SET[scene].fg}.webp`;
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
  function hueOf(hex) {
    const c=document.createElement('canvas').getContext('2d'); c.fillStyle=hex;
    const [r,g,b]=[1,3,5].map(i => parseInt(c.fillStyle.substr(i,2),16));
    return Math.atan2(Math.sqrt(3)*(g-b),2*r-g-b)*180/Math.PI;
  }
  function stop() {
    if(el) { el.remove(); el=null }
    if(host) { host.removeAttribute('data-live'); host=null }
  }
  function sync(h,id,dim,primary) {
    if(host!==h) stop();
    scene=id;
    if(!el) {
      el=document.createElement('div'); el.className='lsc'; el.setAttribute('aria-hidden','true');
      el.innerHTML='<div class="lsc-fill"></div><div class="lsc-stage"><img class="foreground-layer" alt=""></div>';
      host=h; h.prepend(el);
    }
    host.setAttribute('data-live','1');
    paint();
    el.style.setProperty('--lb',1-dim/100*.75);
    /* 35deg is the hue sepia() produces, so rotate from there to the palette's primary */
    if(primary) el.style.setProperty('--ph',Math.round(hueOf(primary)-35)+'deg');
  }
  return { sync,stop,panel };
})();
window.SCENES=SCENES;
