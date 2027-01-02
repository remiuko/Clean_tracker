/* Keep visible effects moving while scrolling. Thumbnail work and
   carousel autoplay can wait until the gesture has ended. */
const renderActivity=(()=>{
  const root=document.documentElement;
  const blocked=()=>document.hidden||root.classList.contains('wmx-busy');
  let suspended=blocked(),scrolling=false;
  function refresh(){
    const next=blocked(),scroll=root.classList.contains('is-scrolling');
    if(next===suspended&&scroll===scrolling)return;
    const changed=next!==suspended;
    suspended=next;
    scrolling=scroll;
    if(changed)dispatchEvent(new Event('shelf-motion-activity'));
    dispatchEvent(new Event('shelf-render-activity'))
  }
  new MutationObserver(refresh).observe(root,{attributes:true,attributeFilter:['class']});
  document.addEventListener('visibilitychange',refresh);
  return {
    get paused(){return suspended||scrolling},
    get suspended(){return suspended},
    get scrolling(){return scrolling}
  }
})();

// A touchmove on a slider or the Showcase isn't necessarily a scroll.
(() => {
  const root=document.documentElement;
  // One timer per scroll burst. Input events only advance the deadline.
  let deadline=0;
  function finish(){
    const remaining=deadline-performance.now();
    if(remaining>0){setTimeout(finish,Math.ceil(remaining));return}
    deadline=0;
    root.classList.remove('is-scrolling')
  }
  addEventListener('scroll',()=>{
    if(!deadline){
      root.classList.add('is-scrolling');
      setTimeout(finish,140)
    }
    deadline=performance.now()+140
  },{passive:true,capture:true})
})();

// Spend pixels on thin edges, and cap the total area on Retina and 4K screens.
// Never resize the buffer just because scrolling started or stopped.
function highEffectQuality(){
  try{return localStorage.getItem('shelf.ui.effectQuality')==='high'}catch(_){return false}
}
// The quality setting reaches effects through these three: sharpness (effectScale),
// frame rate (effectRate) and amount of detail (effectDetail). High means better looking.
const effectRate=(ms,high=15)=>highEffectQuality()?Math.min(ms,high):ms;
const effectDetail=n=>highEffectQuality()?n*1.4:n;
// Use hardware hints only for the initial budget. Missing hints (e.g. Safari)
// leave the standard profile intact. The pacer then measures missed frames.
const lightDevice=(navigator.deviceMemory||8)<=2||(navigator.hardwareConcurrency||8)<=2;
document.documentElement.classList.toggle('light-device',lightDevice);
function effectScale(type,w,h){
  const high=highEffectQuality();
  const dpr=window.devicePixelRatio||1;
  const detail=VISUALS.detail(type),budget=high?detail.high:detail.standard;
  const limit=high?detail.highLimit||2:detail.limit;
  return Math.min(dpr,limit,2880/w,2880/h,Math.sqrt(budget*(lightDevice&&!high ? .72 : 1)/(w*h)));
}

// Sample every animation callback, including intentionally skipped paints.
// Keep changes out of gestures and require sustained headroom to restore detail.
function createEffectPacer(){
  let level=0,last=0,elapsed=0,frames=0,slow=0,steady30=0,healthy=0;
  function reset(){level=last=elapsed=frames=slow=steady30=healthy=0}
  function sample(now,busy){
    const gap=now-last;
    last=now;
    if(busy||gap>250||gap<=0){
      elapsed=frames=slow=steady30=healthy=0;
      return false
    }
    elapsed+=gap;
    frames++;
    if(gap>25)slow++;
    steady30=Math.abs(gap-1000/30)<2?steady30+1:0;
    if(elapsed<1200)return false;
    const prior=level;
    // A stable 30 Hz callback cadence is common in low power mode.
    const limited=steady30>=24;
    healthy=slow*12<frames||limited?healthy+1:0;
    if(!limited&&slow*3>frames)level=Math.min(2,level+1);
    else if(healthy>=4&&level){level--;healthy=0}
    elapsed=frames=slow=steady30=0;
    return level!==prior
  }
  return {sample,reset,get scale(){return [1,.85,.7][level]},
    interval(ms){return Math.max(ms,lightDevice?32:0,level===2?48:level===1?32:0)}}
}

/* ---- one loop for every moving effect ----
   Each effect supplies only its drawing. The loop runs all of them from one animation
   frame, pauses while the page is hidden or the effect is off screen, slows down during
   gestures, and lowers detail for all of them together when frames are missed.

   const fx=effectLoop.create({
     draw(now,gap,busy){ ...; return true },   // true while it should keep moving. gap: ms since its last frame, 0 on the first
     resize(){ ... },                          // the host changed size, or effectLoop.scale did
     interval:busy=>effectRate(32),            // shortest time between frames, in ms
     moving:()=>true,                          // false for a still picture, which says nothing about speed
     wake(){ fx.start() },                     // optional: what to do on becoming visible again
     error(e){ ... }                           // optional: the effect has been stopped
   });
   fx.watch(host); fx.start(); ... fx.stop();
*/
const effectLoop=(()=>{
  const all=new Set(),running=new Set(),pacer=createEffectPacer();
  let raf=0,timing=null;
  const gestures=[];
  const gesture=()=>renderActivity.scrolling||gestures.some(busy=>busy());
  const request=()=>{if(!raf&&running.size&&!renderActivity.suspended)raf=requestAnimationFrame(tick)};
  function fail(fx,error){
    fx.stop();
    if(fx.error)fx.error(error);else console.warn('Effect stopped:',error)
  }
  function tick(now){
    raf=0;
    if(renderActivity.suspended)return;
    const busy=!!gesture(),now_=[...running];
    timing?.frames.push(now);
    const changed=now_.some(fx=>fx.moving())&&pacer.sample(now,busy);
    for(const fx of now_){
      if(!running.has(fx))continue;
      try{
        if(changed)fx.resize();
        if(!changed&&!fx.due&&fx.last&&now-fx.last<pacer.interval(fx.interval(busy)))continue;
        const gap=fx.last?now-fx.last:0;
        fx.last=now;
        fx.due=false;
        const start=timing&&performance.now(),more=fx.draw(now,gap,busy);
        if(timing)timing.draws.push(performance.now()-start);
        if(!more&&!fx.due){running.delete(fx);fx.last=0}
      }catch(error){fail(fx,error)}
    }
    if(!running.size)pacer.reset();
    request()
  }
  function create({draw,resize=()=>{},interval=()=>effectRate(32),moving=()=>true,wake,error}){
    let sizes,view,host=null;
    const fx={draw,resize,interval,moving,error,visible:true,last:0,due:false,
      get running(){return running.has(fx)},
      /** Draws until draw() returns false. Does nothing while off screen or hidden. */
      start(){
        if(!fx.visible||renderActivity.suspended)return;
        if(!running.has(fx)){fx.last=0;running.add(fx)}
        request()
      },
      /** Draws on the next frame, whatever the interval. */
      redraw(){fx.due=true;fx.start()},
      /** Stops drawing for now, and keeps watching. */
      pause(){
        running.delete(fx);
        fx.last=0;
        if(!running.size){cancelAnimationFrame(raf);raf=0}
      },
      wake(){if(wake)wake();else fx.start()},
      /** Follows the size and visibility of the element that holds the effect. */
      watch(el){
        if(host===el)return;
        unwatch();
        host=el;
        fx.visible=true;
        sizes=new ResizeObserver(()=>{try{fx.resize()}catch(error){fail(fx,error)}});
        view=new IntersectionObserver(entries=>{
          fx.visible=entries[entries.length-1].isIntersecting;
          if(fx.visible)fx.wake();else fx.pause()
        });
        sizes.observe(el);
        view.observe(el);
        all.add(fx)
      },
      /** Ends the effect and lets go of its host. */
      stop(){
        fx.pause();
        unwatch();
        if(!running.size)pacer.reset()
      }};
    function unwatch(){
      sizes?.disconnect();
      view?.disconnect();
      sizes=view=host=null;
      fx.visible=true;
      all.delete(fx)
    }
    return fx
  }
  addEventListener('shelf-motion-activity',()=>{
    for(const fx of [...running])fx.last=0;
    if(renderActivity.suspended){cancelAnimationFrame(raf);raf=0;return}
    request();
    for(const fx of [...all])if(fx.visible)fx.wake()
  });
  /** Times every running effect for a while. Resolves to the frame rate, the average time
      spent drawing in ms, and how far detail was lowered (1 is full). */
  async function measure(ms=3000){
    const mine=timing={frames:[],draws:[]};
    await new Promise(done=>setTimeout(done,ms));
    if(timing===mine)timing=null;
    const {frames,draws}=mine,span=frames.at(-1)-frames[0];
    return {
      fps:frames.length>1?(frames.length-1)*1000/span:0,
      draw:draws.length?draws.reduce((a,b)=>a+b)/draws.length:0,
      drawn:draws.length,detail:pacer.scale
    }
  }
  /** While any of these returns true, effects draw less often, as during a scroll. */
  const busyWhile=check=>{gestures.push(check)};
  return {measure,create,busyWhile,get scale(){return pacer.scale},get active(){return running.size}}
})();
