/* The effect sliders, the Animate setting, and choosing which engine draws the selected visual. */
const FX=(() => {
  const KEY='shelf.fx.v1',DEF={ s: 50,i: 50,d: 0 },
    root=document.documentElement,mq=window.matchMedia? matchMedia('(prefers-reduced-motion:reduce)'):null;
  const rd=(k,d) => { try { const v=localStorage.getItem(k); return v==null? d:v } catch(_) { return d } };
  let vals={}; try { vals=JSON.parse(rd(KEY,'{}'))||{} } catch(_) { vals={} }
  const chosen=() => VISUALS.get(SCP.tpl);
  // The Plugin Lab can show another visual for a while, without changing the choice.
  let shown=null;
  const visual=() => shown||chosen();
  const cur=() => !shown&&scAtmos.scene||Object.assign({},DEF,vals[visual().id]||{});
  // Read the preference once per change. Polling matches during a viewport resize
  // can consume a pending media-query notification before the effects update.
  let reduceMotion=!!mq?.matches;
  const reduced=() => reduceMotion,animOn=() => { const v=rd('shelf.ui.anim',null); return v==='on'||(v===null&&!reduced()) };  /* an explicit choice wins over the device's Reduce Motion; with no choice, Reduce Motion keeps it still */
  const save=() => { try { localStorage.setItem(KEY,JSON.stringify(vals)) } catch(_) { } };

  /* ---- CSS side: dim, intensity filter, drift speed, animate on/off ---- */
  function applyCss() {
    const v=cur(),k=v.i/50,m=v.s/50,set=(n,x) => root.style.setProperty(n,x);
    set('--fx-dim',(v.d/100*.75).toFixed(3));
    set('--fx-filter',Math.abs(k-1)<.01? 'none':`saturate(${(.4+.6*k).toFixed(3)}) contrast(${(.85+.15*k).toFixed(3)})`);
    set('--fx-dur',m>0? (33/m).toFixed(2)+'s':'1s');
    set('--fx-play',m>0? 'running':'paused');
    root.classList.toggle('fx-anim',animOn());
    root.classList.toggle('high-quality',highEffectQuality())
  }

  const tokens=() => {
    let t=null; try { t=typeof SCP!=='undefined'&&SCP.tok } catch(_) { }
    if(!t) { try { const q=JSON.parse(localStorage.getItem('shelf.sc.last')); if(q&&q.primary) t=scTokens(q) } catch(_) { } }
    return t||(shown? scTokens({ primary:'#346dee',secondary:'#8e43cb',accent:'#3ae2ee',highlight:'#ffeedd' }):null)
  };
  /* wind is never perfectly steady */
  const gust=n => { const q=n/1000; return 1+.2*Math.sin(q*.13)+.1*Math.sin(q*.31+1.7)+.05*Math.sin(q*.77+.4) };

  function preload(p){
    const v=visual();
    if(p&&v.landscape)window.SCENES.preload(v,SHADER.roles(scTokens(p)));
  }
  /* Draws the selected visual with its engine and stops every other one. */
  function paint() {
    const v=visual(),t=tokens(),values=cur(),moving=animOn();
    let model=null;
    for(const other of VISUALS.all()) {
      const result=other.controls?.(other===v,moving,sync);
      if(other===v)model=result;
      else other.engine?.stop()
    }
    if(!v.canvas)window.CANVASFX.stop();
    if(!v.landscape)window.SCENES.stop();
    if(!v.shader)SHADER.stop();
    const h=VISUALS.host;
    if(v.engine)v.engine.sync(values,moving,t);
    else if(v.canvas)window.CANVASFX.sync(v,values,moving,t);
    else if(v.shader)SHADER.sync(v,h,values,moving,t,model);
    else if(h)window.SCENES.sync(h,v,values.d,t&&SHADER.roles(t),moving?values.s:0,values.i);
    else window.SCENES.stop()
  }

  /* ---- panel in the studio: three sliders for whichever effect tab is active ---- */
  function label() {
    const now=chosen(),landscape=now.kind==='landscape',v=cur(),$=id => document.getElementById(id);
    if(!$('fx_panel')) return;
    const {enabled,scene}=scAtmos;
    $('sceneAuto').setAttribute('aria-checked',String(enabled));
    $('sceneInfo').textContent=!enabled?'Match the effect and lighting to each image.':
      scene?now.title+' · '+scene.reason+' · '+scene.light+'% image brightness':
      'Using your saved effect until analysis is available.';
    for(const id of ['sc_tabs','sc_backgrounds'])$(id).hidden=enabled;
    for(const id of ['fx_s','fx_i','fx_d'])$(id).disabled=enabled;
    $('fx_panel').classList.toggle('landscape',landscape&&!animOn());
    $('fx_panel').setAttribute('aria-label',now.title);
    $('fx_s_l').textContent=now.sliders.speed; $('fx_i_l').textContent=now.sliders.amount; $('fx_d_l').textContent='Backdrop dim';
    $('fx_s').value=v.s; $('fx_i').value=v.i; $('fx_d').value=v.d;
    $('fx_s_v').textContent=(v.s/50).toFixed(1)+'×'; $('fx_i_v').textContent=v.i+'%'; $('fx_d_v').textContent=v.d+'%';
    for(const id of ['fx_s','fx_i']) $(id).closest('label').style.display=landscape&&!animOn()?'none':'';
    window.SCENES.panel(landscape);
    const on=animOn();
    $('fx_n').textContent=on||landscape? '':(reduced()&&rd('shelf.ui.anim',null)===null? 'Reduce Motion is on for this device, so effects stay still. Change this in Settings.':'Animation is off in Settings.')
  }
  function build() {
    const sw=document.getElementById('sc_sw'); if(!sw||document.getElementById('fx_panel')) return;
    const d=document.createElement('div'); d.id='fx_panel'; d.className='fxp'; d.setAttribute('role','group');
    d.innerHTML='<div class="fxg">'+
      [['s','fx_s'],['i','fx_i'],['d','fx_d']].map(([k,id]) => `<label class="fxr"><span><i id="${id}_l"></i><em id="${id}_v"></em></span><input type="range" id="${id}" min="0" max="100" step="1" data-k="${k}"></label>`).join('')+
      '</div><small class="fxn" id="fx_n"></small>';
    const palettePanel=sw.closest('.scsb');
    if(palettePanel) {
      palettePanel.querySelector('#sc_backgrounds').after(d);
    } else sw.after(d);
    d.addEventListener('input',e => {
      const k=e.target.dataset&&e.target.dataset.k; if(!k) return;
      const t=chosen().id; vals[t]=Object.assign({},DEF,vals[t]||{},{ [k]: +e.target.value }); save(); sync()
    });
  }
  function sync() {
    build(); applyCss(); paint(); label();
    window.showcaseWeather?.sync({
      host:document.getElementById(root.classList.contains('pgm')?'pgbg':'sc_bg'),
      dynamic:!!SHADER.model,animate:animOn(),accent:tokens()?.['--color-accent'],gust
    });
  }
  /** Draws a visual in `el` with its saved sliders. Call with nothing to go back to the chosen one. */
  function preview(id,el) {
    shown=el? VISUALS.get(id):null;
    VISUALS.lend(shown? el:null);
    if(shown) el.dataset.t=id;
    sync()
  }
  mq?.addEventListener('change',event=>{reduceMotion=event.matches;sync()});
  return { sync,animOn,preload,gust,preview }
})();
window.FX=FX;
(() => {
  scOnChange(() => FX.sync());
  for(const v of VISUALS.all())v.ready?.();
  FX.sync();
  addEventListener('load',() => FX.sync())
})();
