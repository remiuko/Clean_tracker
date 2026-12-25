/* Manhwa shelf - Rain effect, powered by raindrop-fx by SardineFish (MIT licence)
 * https://github.com/SardineFish/raindrop-fx
 * Keeps the window.CODROPS_RAIN name so 20-fx-controls.js needs no changes. */
const LIB='https://cdn.jsdelivr.net/npm/raindrop-fx@1.0.8/bundle/index.js';
let loading=null,fx=null,canvas=null,host=null,key='',settings={s:50,i:50,d:0},motion=true,running=false,freeze=0,timer=0;
const load=()=>loading||(loading=new Promise((ok,no)=>{const s=document.createElement('script');s.src=LIB;s.crossOrigin='anonymous';s.onload=()=>ok(window.RaindropFX);s.onerror=()=>{s.remove();loading=null;no(new Error('raindrop-fx did not download'))};document.head.appendChild(s)}));
const target=()=>document.getElementById(document.documentElement.classList.contains('pgm')?'pgbg':'sc_bg');
const css=(n,f)=>getComputedStyle(host).getPropertyValue(n).trim()||f;

/* Rain needs something to refract: your theme colours plus soft city lights */
function backdrop(w,h){
  const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d');
  const g=x.createLinearGradient(0,0,0,h);g.addColorStop(0,css('--color-primary','#34425f'));g.addColorStop(.55,css('--color-secondary','#4a3d63'));g.addColorStop(1,css('--bg-base','#12151c'));
  x.fillStyle=g;x.fillRect(0,0,w,h);
  const lights=[css('--color-highlight','#9ecbff'),css('--color-accent','#b48cff'),'#ffd9a0'];
  for(let i=0;i<45;i++){
    const px=(i*.618%1)*w,py=(.35+(i*.377%1)*.6)*h,r=8+(i*.233%1)*Math.min(w,h)*.07;
    x.globalAlpha=.18+(i*.517%1)*.3;x.fillStyle=lights[i%3];
    for(const k of [1,.66,.36]){x.beginPath();x.arc(px,py,r*k,0,Math.PI*2);x.fill()}
  }
  return c;
}
function tune(){
  if(!fx)return;
  const i=settings.i/100,s=Math.max(.2,settings.s/50),o=fx.options;
  o.spawnInterval=[.08/(.3+i*1.4)/s,.2/(.3+i*1.4)/s];
  o.spawnLimit=Math.round(200+900*i);
  o.dropletsPerSeconds=Math.round(100+600*i);
  o.gravity=2400*s;
  canvas.style.filter='brightness('+(1-settings.d/100*.6).toFixed(2)+')';
}
function play(){
  clearTimeout(freeze);
  if(!fx||document.hidden)return;
  if(!running){fx.start();running=true}
  /* with animation off, let some drops land and then hold that frame */
  if(!motion||settings.s===0)freeze=setTimeout(pause,1500);
}
function pause(){if(fx&&running){fx.stop();running=false}}
/* The library is created once and then updated: rebuilding it on every colour change left a black screen */
let size='',busy=false,again=false;
function dispose(){clearTimeout(freeze);pause();if(canvas)canvas.remove();host=null;key=''}
function scrap(){dispose();if(canvas)canvas.remove();fx=canvas=null;size=''}
async function setup(){
  if(busy){again=true;return}
  busy=true;
  try{
    const RaindropFX=await load();
    const el=target();if(!enabled||!el)return;
    const w=el.clientWidth,h=el.clientHeight;if(w<2||h<2)return;
    host=el;
    const k=Math.min(1,1200/w,900/h),cw=Math.round(w*k),ch=Math.round(h*k);
    const colours=['--bg-base','--color-primary','--color-secondary','--color-accent','--color-highlight'].map(n=>css(n,'')).join('|');
    const nextSize=cw+'x'+ch,nextKey=nextSize+'|'+colours;
    if(!fx){
      canvas=document.createElement('canvas');canvas.className='codrops-rain-canvas';canvas.width=cw;canvas.height=ch;
      canvas.style.cssText='position:absolute;inset:0;width:100%;height:100%;z-index:0;pointer-events:none;display:block';
      canvas.addEventListener('webglcontextlost',()=>{scrap();later()});
      el.appendChild(canvas);
      fx=new RaindropFX({canvas,background:backdrop(cw,ch),spawnSize:[35,85],backgroundBlurSteps:2,mist:true,mistColor:[.01,.01,.01,.5]});
      tune();await fx.start();running=true;size=nextSize;key=nextKey;
      if(!enabled){dispose();return}
    }else{
      if(canvas.parentElement!==el)el.appendChild(canvas);
      if(size!==nextSize){canvas.width=cw;canvas.height=ch;fx.resize(cw,ch);size=nextSize}
      if(key!==nextKey){
        /* dip to the (smoothly fading) theme gradient, swap the scene unseen, fade back */
        canvas.style.transition='opacity .45s';canvas.style.opacity='0';
        await new Promise(r=>setTimeout(r,470));
        await fx.setBackground(backdrop(cw,ch));key=nextKey;
        requestAnimationFrame(()=>requestAnimationFrame(()=>{if(canvas)canvas.style.opacity='1'}));
      }
      if(!enabled){dispose();return}
    }
    tune();play();
  }catch(e){console.warn('Rain could not start:',e);scrap()}
  finally{busy=false;if(again){again=false;later()}}
}
let watching=false,enabled=false;
const later=()=>{clearTimeout(timer);if(enabled)timer=setTimeout(setup,950)};
function watch(){
  if(watching)return;watching=true;
  const m=new MutationObserver(later),r=new ResizeObserver(later);
  m.observe(document.documentElement,{attributes:true,attributeFilter:['class','style']});
  for(const id of ['sc_bg','pgbg','sc_stage']){const e=document.getElementById(id);if(e){m.observe(e,{attributes:true,attributeFilter:['hidden','style','class','data-t']});r.observe(e)}}
}
function sync(v,animate=true){settings=Object.assign({},settings,v||{});motion=!!animate;enabled=true;watch();if(fx&&host&&host===target()){tune();play();later()}else setup()}
function stop(){enabled=false;clearTimeout(timer);dispose()}
document.addEventListener('visibilitychange',()=>{if(!enabled)return;document.hidden?pause():play()});
window.CODROPS_RAIN={sync,stop};
if(window.FX)window.FX.sync();
