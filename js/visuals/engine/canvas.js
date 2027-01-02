/* Draws effects made with a 2D canvas. A visual's `canvas` has:
     draw(c,dt)  draws one frame. dt is the time since the last one, in 30ths of a second, at the chosen speed.
     setup(c)    optional. Returns c.state, and runs again when the size or the second slider changes.
                 While state.warm is above 0 the effect keeps drawing, even when it should be still.
     lights      soft glows behind the drawing: [x, y, width, height, colour 0-3, strength].
     wash(colours)  optional extra CSS background behind the glows.
     ownPixels   true to work in device pixels. Otherwise sizes are in screen pixels.
   c has: x (the 2D context), width, height, sharpness (canvas pixels per screen pixel),
   colours (primary, secondary, accent, highlight), time, amount (second slider, 0-100), density, moving, state. */
(() => {
  const root=document.documentElement;
  let host=null,cv=null,x=null,type=null,time=0,W=0,H=0,K=1,S=null,vals={s:50,i:50,d:0},moving=true,pal=[];
  // Use the target colours directly. Sampling CSS during its transition adds a second delay.
  let cur=null,goal=null,seen='',blending=false;
  const paint4=()=>{pal=cur.map(c=>'rgb('+c.map(Math.round).join(',')+')')};
  function readPal(tokens){
    const raw=['primary','secondary','accent','highlight'].map((key,i)=>
      tokens?.['--color-'+key]||['#3448c5','#3b1d7a','#8b3dff','#7fd4ff'][i]);
    if(raw.join()===seen)return;
    seen=raw.join();goal=raw.map(c=>[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)));
    blending=!!cur;
    if(!cur){cur=goal.map(c=>c.slice());paint4()}
  }
  function ease(sec){
    if(!blending)return false;
    let moved=false;const k=1-Math.exp(-sec*11);
    cur.forEach((c,i)=>c.forEach((v,j)=>{const d=goal[i][j]-v;if(Math.abs(d)>.6){c[j]=v+d*k;moved=true}else c[j]=goal[i][j]}));
    blending=moved;paint4();return true;
  }
  const c={
    get x(){return x},get width(){return W},get height(){return H},get sharpness(){return K},
    get colours(){return pal},get time(){return time},get amount(){return vals.i},
    get density(){return .4+vals.i/100*1.2},get moving(){return animated()},get state(){return S}
  };
  const animated=()=>moving&&vals.s>0;
  const running=()=>host&&loop.visible&&!renderActivity.suspended;
  // CSS caches these static fields behind the transparent moving strokes.
  // No full-size offscreen texture, gradient creation or JS repaint per tick.
  let litPalette=null;
  function paint(dt){
    if(W<=1||H<=1)return;
    if(litPalette!==pal){
      const layers=type.canvas.lights.map(([u,v,rx,ry,role,strength])=>{
        const rgb=pal[role].slice(4,-1);
        return 'radial-gradient(ellipse '+rx*100+'% '+ry*100+'% at '+u*100+'% '+v*100+'%,rgba('+
          rgb+','+strength+'),rgba('+rgb+','+strength*.32+') 42%,transparent)';
      });
      if(type.canvas.wash)layers.push(type.canvas.wash(pal));
      cv.style.backgroundImage=layers.join(',');
      litPalette=pal;
    }
    if(!S&&type.canvas.setup)S=type.canvas.setup(c);
    type.canvas.draw(c,dt);
  }
  function fit(){
    if(!host)return false;
    const w=host.clientWidth,h=host.clientHeight;if(w<2||h<2)return false;
    const own=type.canvas.ownPixels,k=effectScale(type.id,w,h)*(own?1:effectLoop.scale),cw=Math.round(w*k),ch=Math.round(h*k);
    if(cw===cv.width&&ch===cv.height&&K===k&&W===(own?cw:w))return false;
    cv.width=cw;cv.height=ch;K=k;
    if(own||W!==w||H!==h)S=null;
    // Keep line widths, cell spacing and movement the same at every density.
    if(own){W=cw;H=ch}
    else{W=w;H=h;x.setTransform(cw/w,0,0,ch/h,0,0)}
    return true;
  }
  const loop=effectLoop.create({
    interval:busy=>busy?48:effectRate(32),
    moving:animated,
    resize(){if(fit()&&running())paint(0)},
    wake:play,
    draw(now,gap){
      const sec=Math.min(.1,(gap||33)/1000),sp=animated()?vals.s/50:0,fading=ease(sec);
      time+=sec*sp;
      if(sp||fading||S?.warm)paint(sec*30*sp);
      return !!(sp||fading||S?.warm)
    }
  });
  function play(){
    if(loop.running||!running())return;
    if(!animated()&&!blending){paint(0);if(!S?.warm)return}
    loop.start()
  }
  function stop(){
    loop.stop();
    if(cv){cv.remove();cv.width=cv.height=1}
    litPalette=null;host=cv=x=S=type=null;W=H=0;cur=goal=null;seen='';
  }
  function sync(visual,values,animate,tokens){
    const el=document.getElementById(root.classList.contains('pgm')?'pgbg':'sc_bg');
    if(!el)return stop();
    const density=vals.i;
    vals=Object.assign({s:50,i:50,d:0},values||{});moving=!!animate;
    if(host!==el||type!==visual){
      const keep=cur,was=goal,raw=seen;stop();cur=keep;goal=was;seen=raw;host=el;type=visual;
      cv=document.createElement('canvas');cv.className='cfx';cv.setAttribute('aria-hidden','true');x=cv.getContext('2d');el.appendChild(cv);
      loop.watch(el);
    }else if(density!==vals.i)S=null;
    cv.style.opacity=(1-vals.d/100*.75).toFixed(2);
    readPal(tokens);
    fit();play();
  }
  window.CANVASFX={sync,stop};
})();
