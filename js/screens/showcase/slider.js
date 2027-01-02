/* The Showcase slider: placing, moving and loading the image on show. */
// A matched page background has its own visibility, independent of the strip.
let scInView=true;
new IntersectionObserver(entries=>{
  scInView=entries[entries.length-1].isIntersecting;
  if(!scInView){clearPanelLights();cancelPrediction();trimShowcase()}
  else if(SC.built)scSettle()
}).observe($('#sc_stage'));

// The sortable strip is separate from the looping track. Keep its container
// (and Sortable binding) but release the thumbnails when Manage closes.
function renderShowcaseOrder(){
  const order=$('#sc_order');
  order.hidden=!SC.manage||SC.n<2;
  order.replaceChildren();
  if(order.hidden)return;
  const fragment=document.createDocumentFragment();
  SC.items.forEach(({id},j)=>{
    const figure=document.createElement('figure'),image=new Image(),label=document.createElement('span');
    figure.dataset.id=id;
    image.loading='lazy';image.decoding='async';image.alt='';image.draggable=false;
    image.src=covers[id+'t'];
    label.textContent=j+1;
    figure.append(image,label);
    fragment.append(figure)
  });
  order.append(fragment)
}

function renderShowcase() {

  const el=$('#sc');
  if(!el) return;
  const it=scMan(),sig=JSON.stringify(it.map(x => [x.id,x.w,x.h]));

  if(sig!==SC.sig) {
    const keep=SC.items[SC.i];
    SC.sig=sig;
    SC.items=it;
    SC.n=it.length;

    let idx=keep? it.findIndex(x => x.id===keep.id):-1;
    if(idx<0) idx=Math.min(SC.i,Math.max(0,SC.n-1));
    SC.i=Math.max(0,idx);

    $('#sc_stage').hidden=!SC.n;
    $('#sc_studio').hidden=!SC.n;
    $('#sc_man').hidden=!SC.n;
    $('#scc').textContent=SC.n? SC.n+(SC.n>1? ' images':' image'):'';
    $('#sc_hint').hidden=!!SC.n;

    if(!SC.n) {
      SC.manage=false;
      el.classList.remove('mg');
      $('#sc_mt').hidden=true
    }

    scMidPend.clear();
    for(const x of it)if(!covers[x.id+'m'])scMidPend.add(x.id);
    nextMid();
    for(const [key,cached] of scU){
      if(covers[key]===cached.d)continue;
      scU.delete(key);
      if(cached.u.startsWith('blob:'))URL.revokeObjectURL(cached.u)
    }
    cancelPrediction();
    if(!SC.n){
      clearPanelLights();
      $('#sc_track').replaceChildren();
      SC.el=null;
      SC.uiK=null;
    }
    trimShowcase();

    clearTimeout(SC.wt);
    SC.dn=null;
    SC.drag=false;
    SC.built=false;
    SC.pos=SC.i;
    SC.vel=0;
    SC.goal=null;

    renderShowcaseOrder();

    SC.w=0;
    SC.cx=[];
    clearInterval(SC.t);
    if(SC.n>1&&!matchMedia('(prefers-reduced-motion:reduce)').matches) SC.t=setInterval(() => {
      if($('#sc_studio').open||!scInView||renderActivity.paused||Date.now()<SC.hold||SC.manage||!$('#sc_stage').offsetParent) return;
      scGo(1)
    },4500)
  }

  const st=$('#sc_stage');
  // ResizeObserver already owns size changes after the initial layout.
  if(SC.n){
    if(!SC.built||(!window.ResizeObserver&&st.clientWidth!==SC.w))scLay();
    else scRefresh()
  }
}

function scSet(el,a) {
  const n=SC.n,j=scMod(a,n),key=scKey(j),u=scUrl(key),w=SC.wd[j];
  el.dataset.a=a;
  el.dataset.i=j;
  // Moving an existing image from one end to the other only changes its
  // logical position. Do not restart a decode or a playing GIF on wrap.
  if(el._key!==key||el._u!==u){
    if(scLit?.slot===el)clearPanelLights();
    el._key=key;
    el._u=u;
    el._f=0;
    el.art.src=u
  }
  el.style.width=w+'px';
  el.style.height=SC.AH+'px';
  el.style.margin=(-SC.AH/2)+'px 0 0 '+(-w/2)+'px';
}

/* a picture finished generating (or changed): swap it in without rebuilding anything */
function scRefresh() {
  if(!SC.el||!SC.n) return;
  SC.el.forEach(el => {
    if(el._f||el.dataset.a==null) return;
    const key=scKey(scMod(+el.dataset.a,SC.n)),u=scUrl(key);
    if(u&&u!==el._u) {
      el._key=key;
      el._u=u;
      el.art.src=u
    }
  })
}

function scLay() {
  const st=$('#sc_stage'),tr=$('#sc_track');
  if(!SC.n||!st.clientWidth) return;
  st.style.removeProperty('--ah');
  st.style.removeProperty('--sh');
  const W=SC.w=st.clientWidth,cs=getComputedStyle(st),AH0=parseFloat(cs.getPropertyValue('--ah')),SH0=parseFloat(cs.getPropertyValue('--sh')),k=SC.k=SH0/AH0,G=SC.G=W<=600? 8:14;
  /* size the cards so the centre one plus about three each side fill the strip edge to edge */
  const as=SC.items.map(m => Math.min(2.6,Math.max(.6,m.w/m.h))).sort((x,y) => x-y),ab=as[as.length>>1]||.7,sides=document.documentElement.classList.contains('scmode')? (W<=600? .6:.8):(W<=600? 1.7:3.2);
  let AH=AH0;
  if(SC.n>1) AH=Math.round(Math.max(W<=600? 150:170,Math.min(AH0,((W/2-sides*G)/(.5+sides*k))/ab)));
  SC.AH=AH;
  st.style.setProperty('--ah',AH+'px');
  st.style.setProperty('--sh',(AH*k).toFixed(1)+'px');
  SC.wd=SC.items.map(m => Math.round(Math.min(Math.min(2.6,Math.max(.6,m.w/m.h))*AH,W*.9)));
  const ws=[...SC.wd].sort((x,y) => x-y),med=ws[ws.length>>1]||AH*.7;
  SC.step=med*(1+k)/2+G;
  const radius=Math.max(3,Math.min(9,Math.ceil((W/2)/(med*k+G))+2));
  const S=Math.min(SC.n,2*radius+1);

  if(!SC.built||S!==SC.S) {
    SC.lo=null;
    SC.S=S;
    SC.centres=new Float64Array(S);
    SC.spans=new Float64Array(S);
    tr.innerHTML=Array.from({ length: S },() => '<figure class="sci showcase-item"><img class="sc-art" alt="" draggable="false" decoding="async"><i class="scd"></i></figure>').join('');
    SC.el=[...tr.children];
    SC.el.forEach(e => {
      e.art=e.querySelector('.sc-art');
      e.dm=e.querySelector('.scd')
    });
    SC.built=true
  }

  SC.sa=new Array(SC.S).fill(null);
  if(SC.pos==null) SC.pos=SC.i;
  scPlace();
  scSettle()
}

function scPlace() {
  const n=SC.n,S=SC.S,els=SC.el;
  if(!n||!els||!S||!SC.wd||!SC.built) return;
  const k=SC.k,G=SC.G,W=SC.w,pos=SC.pos,f=Math.floor(pos),t=pos-f,a0=Math.round(pos);
  // Consecutive logical positions map one-to-one to slots AND to items.
  // For even sets the farthest item is equidistant at rest. Leave it on
  // its current side until motion establishes the next direction.
  let lo=Math.floor(pos-S/2)+1;
  if(S%2===0&&t===0&&SC.lo===lo-1)lo--;
  SC.lo=lo;
  for(let a=lo;a<lo+S;a++){
    const i=scMod(a,S);
    if(SC.sa[i]!==a){
      // A short ring always maps a slot to the same item, including negative laps.
      if(S===n&&SC.sa[i]!=null)els[i].dataset.a=a;
      else scSet(els[i],a);
      SC.sa[i]=a
    }
  }

  // Reuse the slot buffers across frames, even after many wraps. Each
  // mixed-width card contributes its scaled half width to both neighbours.
  const centres=SC.centres,spans=SC.spans;
  for(let i=0;i<S;i++){
    const focus=Math.max(0,1-Math.abs(lo+i-pos));
    spans[i]=SC.wd[scMod(lo+i,n)]*(k+(1-k)*focus)/2;
    if(i)centres[i]=centres[i-1]+spans[i-1]+spans[i]+G
  }
  const left=f-lo;
  const centre=S===1||!t?centres[a0-lo]:centres[left]+t*(centres[left+1]-centres[left]);
  for(let i=0;i<S;i++){
    const a=lo+i,el=els[scMod(a,S)],d=Math.abs(a-pos),p=Math.max(0,1-d),s=k+(1-k)*p;
    const x=centres[i]-centre,hide=Math.abs(x)-spans[i]>W/2+12;
    const on=a===a0;
    if(el._on!==on){
      if(!on&&scLit?.slot===el)clearPanelLights();
      el._on=on;el.classList.toggle('on',on)}
    if(el._hidden!==hide){el._hidden=hide;el.style.visibility=hide?'hidden':''}
    if(hide) continue;
    el.style.transform='translate3d('+x.toFixed(1)+'px,0,0) scale('+s.toFixed(4)+')';
    // On a short odd strip the outermost card may change sides in view.
    // Fade it through the seam without creating a second instance.
    if(S===n&&S>1&&S%2){
      const opacity=Math.min(1,(S/2-d)*4);
      if(el._opacity!==opacity){el._opacity=opacity;el.style.opacity=opacity.toFixed(3)}
    }
    const z=Math.max(0,60-Math.round(d*6));
    if(el._depth!==z){el._depth=z;el.style.zIndex=z}
    if(el._focus!==p) {
      el._focus=p;
      el.art.style.filter=p===1?'none':'blur('+((1-p)*3.2).toFixed(2)+'px)';
      el.dm.style.opacity=(1-p).toFixed(3)
    }
  }
  if(scU.size>2*S+4)trimShowcase();
  scUi(a0)
}
/** Keeps the "1 of N" pill in step with the centred image. */
function scUi(a0) {
  const pill=document.getElementById('sc_pill');
  if(!pill||!SC.n) return;
  const j=scMod(a0,SC.n);
  if(SC.uiJ===j&&SC.uiK===SC.items)return;
  if(SC.uiJ!==j) document.getElementById('sc').classList.remove('zm');
  SC.uiK=SC.items;
  SC.uiJ=SC.ci=j;
  pill.textContent=(j+1)+' of '+SC.n;
}

function scTick(now) {
  SC.raf=0;
  const dt=SC.lt? Math.max(0,Math.min(.064,(now-SC.lt)/1000)):.016;
  SC.lt=now;
  let more=false;

  // Pointer and wheel events already kick a frame when the position changes.
  if(!SC.drag&&SC.goal!=null) {
    // Exact critically damped spring. One long frame and two shorter
    // frames covering the same time should land at the same position.
    const next=shelfMotion.step(SC.pos,SC.vel,SC.goal,10,dt);
    SC.pos=next.value;
    SC.vel=next.velocity;
    if(shelfMotion.reduced.matches || (Math.abs(SC.pos-SC.goal)<.0008&&Math.abs(SC.vel)<.01)) {
      SC.pos=SC.goal;
      SC.vel=0;
      SC.goal=null
    } else more=true
  }

  scPlace();
  if(more) SC.raf=requestAnimationFrame(scTick); else if(!SC.drag) scSettleSoon()
}

function scKick() {
  if(!SC.raf) {
    SC.lt=0;
    SC.raf=requestAnimationFrame(scTick)
  }
}

function scTo(a) {
  if(!SC.S||SC.n<2||SC.dn?.mv) return;
  clearTimeout(SC.wt);
  SC.drag=false;
  SC.goal=a;
  predictLanding(a);
  SC.i=scMod(a,SC.n);
  scKick()
}

function scGo(d) {
  if(SC.n<2||!d) return;
  scTo((SC.goal!=null? SC.goal:Math.round(SC.pos))+d)
}

function scSettleSoon() {
  clearTimeout(SC.st);
  SC.st=setTimeout(scSettle,32)
}

// Keep the carousel pool, its centre image and at most one predicted full
// image. The original data stays in the library even when a URL is released.
let predicted=null,predictTimer=0,direction=1;
function trimShowcase(){
  const keep=new Set();
  for(const slot of SC.el||[]){
    keep.add(slot._key);
    if(slot._f)keep.add(slot._f)
  }
  if(predicted)keep.add(predicted.item.id);
  if($('#sc_view').open)keep.add($('#sc_vi').dataset.key);
  for(const [key,{u}] of scU){
    if(keep.has(key))continue;
    scU.delete(key);
    if(u.startsWith('blob:'))URL.revokeObjectURL(u)
  }
}
function cancelPrediction(){
  clearTimeout(predictTimer);
  predicted=null
}
function prepareFull(m){
  const data=covers[m.id];
  if(!data||data===covers[m.id+'m'])return null;
  if(predicted?.item===m&&predicted.data===data)return predicted;
  const url=scUrl(m.id);
  if(!url)return null;
  const image=new Image();
  image.decoding='async';
  image.src=url;
  const decoded=image.decode?image.decode().then(()=>true,()=>false):Promise.resolve(true);
  return predicted={item:m,data,url,image,decoded}
}
function predictLanding(goal,velocity=0){
  const item=SC.items[scMod(goal,SC.n)];
  direction=Math.sign(velocity)||Math.sign(goal-SC.pos)||direction;
  clearTimeout(predictTimer);
  // Wait out a burst of arrow presses. Decoding never commits a palette.
  predictTimer=setTimeout(()=>{
    if(SC.goal!==goal||SC.drag||!scInView||renderActivity.paused)return;
    prepareFull(item);
    trimShowcase()
  },90)
}

function scSettle(){
  if(!SC.n||!SC.el||SC.drag||SC.goal!=null)return;
  clearTimeout(predictTimer);
  SC.i=scMod(Math.round(SC.pos),SC.n);
  nextMid();
  if(scInView)scFull();
  scTheme(SC.items[SC.i]);
  trimShowcase();
  if(!scInView||SC.n<2)return;
  const current=SC.items[SC.i];
  const warm=()=>{
    if(!scInView||renderActivity.paused||SC.drag||SC.goal!=null||SC.items[SC.i]!==current)return;
    const next=SC.items[scMod(SC.i+direction,SC.n)];
    scPalette(next).then(p=>{
      if(!scInView||renderActivity.paused||SC.drag||SC.goal!=null||SC.items[SC.i]!==current)return;
      window.FX?.preload(SCP.ov[next.id]||SCP.rg[next.id]?.p||p);
    }).catch(()=>{});
    // Skip expensive speculative decodes on constrained devices and for GIFs.
    if(navigator.connection?.saveData||navigator.deviceMemory<=2||
       next.w*next.h>5000000||covers[next.id]?.startsWith('data:image/gif'))return;
    if(predicted?.item===current&&SC.el[scMod(Math.round(SC.pos),SC.S)]?._f!==current.id)return;
    prepareFull(next);
    trimShowcase()
  };
  predictTimer=setTimeout(()=>{
    if(window.requestIdleCallback)requestIdleCallback(warm,{timeout:1200});
    else warm()
  },220)
}

function scFull() {
  const n=SC.n,S=SC.S;
  if(!n||!SC.el) return;
  const a=Math.round(SC.pos),act=SC.el[scMod(a,S)];
  SC.el.forEach(el => {
    if(el._f&&el!==act) {
      el._f=0;
      el.art.src=el._u
    }
  });
  if(!act||+act.dataset.a!==a) return;
  const m=SC.items[scMod(a,n)];
  if(act._f===m.id)return;
  const full=prepareFull(m);
  if(!full)return;
  full.decoded.then(ok=>{
    if(!ok&&predicted===full)cancelPrediction();
    if(!ok||predicted!==full||!act.isConnected||+act.dataset.a!==a||Math.round(SC.pos)!==a||
       SC.drag||SC.goal!=null||SC.items[SC.i]!==m||covers[m.id]!==full.data)return;
    act.art.src=full.url;
    act._f=m.id
  })
}

(() => {
  const st=$('#sc_stage');
  const threshold=6;
  let suppressUntil=0;

  st.addEventListener('pointerdown',e => {
    if(!SC.step||SC.n<2||SC.dn||!e.isPrimary||e.button!==0||e.target.closest('[data-sc],.sccapbox'))return;
    suppressUntil=0;
    SC.dn={x:e.clientX,y:e.clientY,id:e.pointerId,mv:false,gesture:shelfMotion.gesture()}
  },{passive:true});

  function sample(d,e){
    SC.pos=d.p0-(e.clientX-d.anchor)/SC.step;
    d.gesture.add(SC.pos,e.timeStamp)
  }

  st.addEventListener('pointermove',e => {
    const d=SC.dn;
    if(!d||e.pointerId!==d.id)return;
    if(!d.mv){
      const dx=e.clientX-d.x,dy=e.clientY-d.y;
      if(Math.max(Math.abs(dx),Math.abs(dy))<threshold)return;
      if(Math.abs(dy)>=Math.abs(dx)){SC.dn=null;return}
      clearTimeout(SC.wt);
      d.mv=SC.drag=true;
      SC.goal=null;
      SC.vel=0;
      d.p0=SC.pos;
      // Include travel beyond the dead zone even on the first move.
      d.anchor=d.x+Math.sign(dx)*threshold;
      try{st.setPointerCapture(e.pointerId)}catch(_){}
    }
    SC.hold=Date.now()+8000;
    sample(d,e);
    scKick()
  },{passive:true});

  function land(v){
    SC.vel=v;
    scTo(Math.round(SC.pos+v*.18))
  }
  function up(e){
    // Touch capture moves from the cover to the stage on the first drag.
    if(e.type==='lostpointercapture'&&e.target!==st)return;
    const d=SC.dn;
    if(!d||e.pointerId!==d.id)return;
    SC.dn=null;
    if(!d.mv)return;
    suppressUntil=performance.now()+60;
    let v=0;
    // Cancellations and pauses settle locally, without a phantom fling.
    if(e.type==='pointerup'){
      v=d.gesture.speed(e.timeStamp);
      sample(d,e)
    }
    land(Math.max(-14,Math.min(14,v)))
  }
  // A mouse can leave the stage before crossing the drag threshold.
  for(const type of ['pointerup','pointercancel'])addEventListener(type,up,true);
  st.addEventListener('lostpointercapture',up);
  function interrupt(){
    if(SC.dn)up({pointerId:SC.dn.id});
    if(SC.drag)land(0)
  }
  addEventListener('blur',interrupt);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)interrupt()});

  st.addEventListener('click',e=>{
    if(e.detail&&performance.now()<suppressUntil){
      e.stopImmediatePropagation();
      e.preventDefault()
    }
  },true);

  st.addEventListener('wheel',e=>{
    if(!SC.step||SC.n<2||SC.dn||e.ctrlKey||Math.abs(e.deltaX)<=Math.abs(e.deltaY))return;
    e.preventDefault();
    SC.goal=null;
    SC.vel=0;
    SC.drag=true;
    const unit=e.deltaMode===1?16:e.deltaMode===2?SC.step:1;
    SC.pos+=e.deltaX*unit/SC.step*.9;
    SC.hold=Date.now()+8000;
    scKick();
    clearTimeout(SC.wt);
    SC.wt=setTimeout(()=>land(0),120)
  },{passive:false})
})();
