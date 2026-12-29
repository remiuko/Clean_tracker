/* Manhwa shelf - Rain effect, powered by raindrop-fx by SardineFish (MIT licence)
 * https://github.com/SardineFish/raindrop-fx
 * Keeps the window.CODROPS_RAIN name so 20-fx-controls.js needs no changes. */
const LIB=new URL('./vendor/raindrop-fx@1.0.8/bundle/index.js',import.meta.url).href;
let loading=null,fx=null,canvas=null,host=null,key='',settings={s:50,i:50,d:0},motion=true,frameId=0,freeze=0,timer=0;
const load=()=>loading||(loading=new Promise((ok,no)=>{const s=document.createElement('script');s.src=LIB;s.crossOrigin='anonymous';s.onload=()=>ok(window.RaindropFX);s.onerror=()=>{s.remove();loading=null;no(new Error('raindrop-fx did not download'))};document.head.appendChild(s)}));
const target=()=>document.getElementById(document.documentElement.classList.contains('pgm')?'pgbg':'sc_bg');
let palette=null;
const css=(n,f)=>palette?.[n]||getComputedStyle(host).getPropertyValue(n).trim()||f;

/* Rain needs something to refract: your theme colours plus soft city lights */
const scene=document.createElement('canvas'),previous=document.createElement('canvas'),next=document.createElement('canvas');
function backdrop(w,h,c=scene){
  // The refracted artwork is blurred, so a half-size texture is sufficient.
  w=Math.ceil(w/2);h=Math.ceil(h/2);
  if(c.width!==w||c.height!==h){c.width=w;c.height=h}
  const x=c.getContext('2d');
  x.globalAlpha=1;
  const g=x.createLinearGradient(0,0,0,h);g.addColorStop(0,css('--color-primary','#34425f'));g.addColorStop(.55,css('--color-secondary','#4a3d63'));g.addColorStop(1,css('--bg-base','#12151c'));
  x.fillStyle=g;x.fillRect(0,0,w,h);
  const lights=[css('--color-highlight','#9ecbff'),css('--color-accent','#b48cff'),'#ffd9a0'];
  // Bake the haze and reflected lights only on a palette or size change.
  const colours=lights.map(light=>{
    x.fillStyle=light;
    const hex=x.fillStyle;
    return /^#[0-9a-f]{6}$/i.test(hex)?[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)):[255,255,255];
  });
  wallpaperLight(x,w*.69,h*.55,w*.58,h*.44,colours[0],.21);
  for(let i=0;i<45;i++){
    const px=(i*.618%1)*w,py=(.35+(i*.377%1)*.6)*h,r=4+(i*.233%1)*Math.min(w,h)*.07;
    if(i%4===0)wallpaperLight(x,px,py+r*1.8,r*.8,r*3.5,colours[i%3],.22);
    const glow=x.createRadialGradient(px,py,0,px,py,r),light=lights[i%3];
    glow.addColorStop(0,light);glow.addColorStop(.32,light);glow.addColorStop(1,/^#[0-9a-f]{6}$/i.test(light)?light+'00':'transparent');
    x.globalAlpha=.4+(i*.517%1)*.42;x.fillStyle=glow;
    x.fillRect(px-r,py-r,r*2,r*2);
  }
  return c;
}
// Blend only the small refracted texture. Keep the same drops, canvas and simulation.
let blendFrame=0,blendVersion=0;
function cancelBlend(){
  blendVersion++;
  cancelAnimationFrame(blendFrame);
  blendFrame=0
}
function transition(w,h){
  const version=blendVersion;
  if(previous.width!==scene.width||previous.height!==scene.height){
    previous.width=scene.width;previous.height=scene.height;
  }
  previous.getContext('2d').drawImage(scene,0,0);
  backdrop(w,h,next);
  const x=scene.getContext('2d'),start=performance.now();
  let last=0;
  async function step(now){
    if(!fx||!enabled||version!==blendVersion)return;
    if(!canPaint()){key='';blendFrame=0;return}
    const t=Math.max(0,Math.min(1,(now-start)/340));
    if(t===1||now-last>=30){
      last=now;
      x.globalAlpha=1;x.drawImage(previous,0,0);
      x.globalAlpha=t*t*(3-2*t);x.drawImage(next,0,0);
      x.globalAlpha=1;
      try{await fx.setBackground(scene)}catch(e){console.warn('Rain colour update failed:',e);return}
    }
    // An upload can finish after a newer palette has taken over.
    if(version===blendVersion)blendFrame=t<1?requestAnimationFrame(step):0;
  }
  blendFrame=requestAnimationFrame(step);
}
function tune(){
  if(!fx)return;
  const i=settings.i/100,s=Math.max(.2,settings.s/50),o=fx.options;
  o.spawnInterval=[.08/(.3+i*1.4)/s,.2/(.3+i*1.4)/s];
  o.spawnLimit=Math.round(200+900*i);
  // Keep the glass texture at a consistent apparent size on dense displays.
  o.spawnSize=[35*scale,85*scale];
  o.dropletSize=[14*scale,32*scale];
  o.dropletsPerSeconds=Math.round(80+460*i);
  o.gravity=2400*s*scale;
  canvas.style.filter='brightness('+(1-settings.d/100*.6).toFixed(2)+')';
}
// raindrop-fx 1.0.8 loads assets every time start() runs. Initialise
// once, then drive its update() from elapsed time.
let visible=false,last=0,frozen=false,scale=1;
const canPaint=()=>enabled&&visible&&!renderActivity.suspended;
const pacer=createEffectPacer();
function frame(now){
  frameId=0;
  if(!fx||!canPaint())return;
  const busy=renderActivity.scrolling||SC.drag||SC.goal!=null;
  pacer.sample(now,busy);
  if(now-last>=pacer.interval(busy?32:16)){
    // Keep drop speed consistent when scrolling halves the frame rate.
    const dt=last?Math.min(.075,(now-last)*.0018):.03;
    last=now;
    fx.update({dt,total:now/1000})
  }
  frameId=requestAnimationFrame(frame)
}
function play(){
  if(!fx||!canPaint()||frameId||frozen)return;
  frameId=requestAnimationFrame(frame);
  if(!motion||settings.s===0)freeze=setTimeout(()=>{frozen=true;pause()},1500)
}
function pause(){
  last=0;
  clearTimeout(freeze);
  cancelAnimationFrame(frameId);
  frameId=0
}
const io=new IntersectionObserver(entries=>{
  for(const entry of entries)if(entry.target===host)visible=entry.isIntersecting;
  if(visible)later();else pause()
});
/* The library is created once and then updated: rebuilding it on every colour change left a black screen */
let size='',busy=false,again=false;
function dispose(){
  pacer.reset();
  cancelBlend();pause();io.disconnect();visible=false;
  canvas?.remove();host=null;key='';frozen=false
}
function scrap(){dispose();if(canvas)canvas.remove();fx=canvas=null;size=''}
async function setup(){
  if(busy){again=true;return}
  busy=true;
  try{
    const el=target();if(!enabled||!el)return;
    if(host!==el){
      pause();io.disconnect();host=el;visible=false;io.observe(el);return
    }
    if(!canPaint())return;
    const RaindropFX=await load();
    if(!canPaint()||el!==host)return;
    const w=el.clientWidth,h=el.clientHeight;if(w<2||h<2)return;
    const k=effectScale(6,w,h),cw=Math.round(w*k),ch=Math.round(h*k);
    scale=k;
    const colours=['--bg-base','--color-primary','--color-secondary','--color-accent','--color-highlight'].map(n=>css(n,'')).join('|');
    const nextSize=cw+'x'+ch,nextKey=nextSize+'|'+colours;
    if(!fx){
      canvas=document.createElement('canvas');canvas.className='codrops-rain-canvas';canvas.width=cw;canvas.height=ch;
      canvas.style.cssText='position:absolute;inset:0;width:100%;height:100%;z-index:0;pointer-events:none;display:block';
      canvas.addEventListener('webglcontextlost',()=>{scrap();later()});
      el.appendChild(canvas);
      fx=new RaindropFX({canvas,background:backdrop(cw,ch),spawnSize:[35,85],backgroundBlurSteps:2,
        mist:true,mistColor:[.01,.01,.01,.42],smoothRaindrop:[.91,.99],
        raindropShadowOffset:.62,raindropSpecularLight:[.24,.24,.24],raindropSpecularShininess:96});
      tune();
      const engine=fx;
      await engine.start();
      engine.stop();
      if(engine!==fx)return;
      size=nextSize;key=nextKey;
      if(!enabled){dispose();return}
    }else{
      if(canvas.parentElement!==el)el.appendChild(canvas);
      if(size!==nextSize){canvas.width=cw;canvas.height=ch;fx.resize(cw,ch);size=nextSize}
      if(key!==nextKey){
        frozen=false;
        cancelBlend();
        if(scene.width===Math.ceil(cw/2)&&scene.height===Math.ceil(ch/2))transition(cw,ch);
        else await fx.setBackground(backdrop(cw,ch));
        key=nextKey;
      }
      if(!enabled){dispose();return}
    }
    tune();play();
  }catch(e){console.warn('Rain could not start:',e);scrap()}
  finally{busy=false;if(again){again=false;later()}}
}
let watching=false,enabled=false;
const later=()=>{if(enabled&&!timer)timer=requestAnimationFrame(()=>{timer=0;setup()})};
function watch(){
  if(watching)return;watching=true;
  const r=new ResizeObserver(later);
  for(const id of ['sc_bg','pgbg']){const e=document.getElementById(id);if(e)r.observe(e)}
}
function sync(v,animate=true,tokens){
  clearTimeout(releaseTimer);
  if(motion!==!!animate||settings.s!==v?.s||settings.i!==v?.i){frozen=false;pause()}
  settings=Object.assign({},settings,v||{});
  palette=tokens;motion=!!animate;enabled=true;watch();later()
}
// Retain Rain across quick previews, then release its texture canvases.
let releaseTimer=0;
function stop(){
  if(!enabled)return;
  enabled=false;cancelAnimationFrame(timer);timer=0;dispose();
  releaseTimer=setTimeout(()=>{
    if(enabled)return;
    scrap();
    for(const layer of [scene,previous,next])layer.width=layer.height=1;
  },lightDevice?3000:15000)
}
addEventListener('shelf-motion-activity',()=>{if(renderActivity.suspended)pause();else later()});
window.CODROPS_RAIN={sync,stop};
if(window.FX)window.FX.sync();
