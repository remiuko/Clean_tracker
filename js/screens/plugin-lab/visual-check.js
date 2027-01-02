/* The top of the Plugin Lab: shows every effect and background from js/visuals, and times them full screen.
   It borrows the real drawing code through FX.preview, so what you see here is what the tracker shows. */
const SECONDS=4;

function verdict({fps,detail,drawn}){
  if(!drawn)return ['none','Nothing moved'];
  if(fps<27)return ['slow','Too heavy'];
  if(fps<50)return ['fair',fps<33?'30 a second. Low Power Mode also does this':'Some stutter'];
  return detail<1?['fair','Smooth after lowering detail']:['good','Smooth'];
}

/** Adds the section before `place`, and removes it when the signal aborts. */
export function mountVisualCheck(place,signal){
  const box=document.createElement('section');
  box.className='vcheck';
  box.innerHTML=`<header><h2>Effects and backgrounds</h2>
      <div><button type="button" data-check="one">Speed test this one</button><button type="button" data-check="all">Test all</button></div></header>
    <p>See each one here before you use it. This doesn’t change the one you picked.</p>
    <div class="vcheck-menu" role="group" aria-label="Effects and backgrounds">${VISUALS.all().map(v=>
      `<button type="button" data-show="${v.id}" aria-pressed="false">${v.title}</button>`).join('')}</div>
    <div class="vcheck-stage"><div class="vcheck-host sctb"></div><p class="vcheck-note" role="status"></p></div>
    <ul class="vcheck-results" aria-label="Speed test results" hidden></ul>`;
  place.before(box);
  const host=box.querySelector('.vcheck-host'),stage=box.querySelector('.vcheck-stage'),note=box.querySelector(".vcheck-note");
  const results=box.querySelector('ul'),tests=box.querySelectorAll('[data-check]');
  let id=VISUALS.has(SCP.tpl)?SCP.tpl:VISUALS.first,testing=false,visible=false;

  const draw=()=>{if(!signal.aborted)FX.preview(id,host)};
  function show(next){
    id=+next;
    for(const b of box.querySelectorAll('[data-show]'))b.setAttribute('aria-pressed',String(+b.dataset.show===id));
    draw()
  }
  function report(v,result){
    const [tone,text]=verdict(result),row=document.createElement('li');
    row.dataset.tone=tone;
    row.innerHTML=`<b>${v.title}</b><span>${text}</span><small>${Math.round(result.fps)} frames a second · ${result.draw.toFixed(1)} ms of work each</small>`;
    results.querySelector(`[data-id="${v.id}"]`)?.remove();
    row.dataset.id=v.id;
    results.append(row);
    results.hidden=false
  }
  function finish(message=''){
    testing=false;
    stage.classList.remove('full');
    for(const b of tests)b.disabled=false;
    note.textContent=message
  }
  /** Times each visual over the whole screen, which is how backgrounds are used. */
  async function test(list){
    if(!FX.animOn()){note.textContent='Animation is off in Settings, so there is nothing to time.';return}
    const before=id;
    testing=true;
    for(const b of tests)b.disabled=true;
    stage.classList.add('full');
    for(const v of list){
      note.textContent='Testing '+v.title+'. Tap to stop.';
      show(v.id);
      // Loading a picture, building a shader and growing in are not part of its speed.
      await new Promise(done=>setTimeout(done,2500));
      if(!testing)break;
      const result=await effectLoop.measure(SECONDS*1000);
      if(!testing||signal.aborted)break;
      report(v,result)
    }
    if(signal.aborted)return;
    if(testing)finish();
    show(before)
  }
  box.addEventListener('click',e=>{
    const b=e.target.closest('button');
    if(b?.dataset.show)show(b.dataset.show);
    else if(b?.dataset.check)test(b.dataset.check==='all'?VISUALS.all():[VISUALS.get(id)]);
    else if(testing&&stage.contains(e.target))finish('Test stopped.')
  });
  document.addEventListener('keydown',e=>{if(testing&&e.key==='Escape')finish('Test stopped.')},{signal});
  // The real background goes back to drawing once this is out of view.
  const view=new IntersectionObserver(([entry])=>{
    if(entry.isIntersecting===visible||testing)return;
    visible=entry.isIntersecting;
    if(visible)show(id);else FX.preview()
  });
  view.observe(stage);
  signal.addEventListener('abort',()=>{testing=false;view.disconnect();FX.preview();box.remove()},{once:true})
}
