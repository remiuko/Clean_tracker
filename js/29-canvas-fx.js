/* Manhwa shelf - canvas effects: Topology, Halo Ring, Signature Flow, Warp, Lava (no libraries, works offline) */
(() => {
  const TYPES=[7,8,11,13,14],TAU=Math.PI*2,root=document.documentElement;
  let host=null,cv=null,x=null,type=0,raf=0,last=0,time=0,W=0,H=0,S=null,vals={s:50,i:50,d:0},moving=true,visible=true,ro=null,io=null,pal=[];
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
  const rnd=Math.random,dens=()=>.4+vals.i/100*1.2;

  /* ---- 7: Topology - fine lines that build up into veins (drawn at full screen resolution) ---- */
  let K=1;                                     /* canvas pixels per screen pixel */
  const spawn=(p,w,h)=>{p.x=rnd()*(w+200)-100;p.y=rnd()*(h+100)-50;p.life=80+rnd()*260;return p};
  function topology(dt){
    const w=W/K,h=H/K;
    if(!S){
      const mask=document.createElement('canvas');mask.width=W;mask.height=H;
      S={mask,g:mask.getContext('2d'),p:Array.from({length:Math.round(Math.min(4200,w*h/330)*dens())},()=>spawn({},w,h)),age:0,warm:150,owe:0};
    }
    /* grow in over about a second rather than all at once, which froze the page */
    for(let n=Math.min(animated()?5:10,S.warm);n>0;n--,S.warm--)stepTopo(w,h);
    if(!S.warm&&dt){
      S.owe+=dt;
      for(let i=0;i<3&&S.owe>=.5;i++,S.owe-=.5)stepTopo(w,h);
      S.owe=Math.min(S.owe,1);
    }
    x.clearRect(0,0,W,H);x.drawImage(S.mask,0,0);
    const g=x.createLinearGradient(0,0,W,H);g.addColorStop(0,pal[3]);g.addColorStop(.5,pal[2]);g.addColorStop(1,pal[3]);
    x.globalCompositeOperation='source-in';x.fillStyle=g;x.fillRect(0,0,W,H);x.globalCompositeOperation='source-over';
  }
  function stepTopo(w,h){
    const x=S.g;                                /* lines go on a colourless mask */
    x.setTransform(K,0,0,K,0,0);
    x.lineCap='round';
    if(++S.age%24===0){x.globalCompositeOperation='destination-out';x.globalAlpha=.06;x.fillRect(0,0,w,h)}
    x.globalCompositeOperation='source-over';
    const L=Math.max(300,w*.42),n=S.p.length;
    for(const [c,width,a,from,to] of [['#fff',.6,.15,0,.45],['#fff',.55,.22,.45,.96],['#fff',.6,.34,.96,1]]){
      x.strokeStyle=c;x.lineWidth=width;x.globalAlpha=a;x.beginPath();
      for(let i=Math.floor(n*from);i<Math.floor(n*to);i++){
        const p=S.p[i],v=p.y/h;
        /* veins: every line is drawn towards a bending trunk, and the trunks splay towards the edges */
        const trunk=w*.55+w*.1*Math.sin(v*4.2+.6)+(p.x-w*.55)*.22*Math.sin(v*2.6+1);
        const pull=-.55*Math.sin((p.x-trunk)/L*TAU)+.5*(v-.55)*Math.sin(p.x/w*5+v*2)+.12*Math.sin(p.y/90+p.x/170);
        const m=2.2/Math.hypot(pull,1);
        x.moveTo(p.x,p.y);p.x+=pull*m;p.y-=m;x.lineTo(p.x,p.y);
        if((p.life-=1)<0||p.y<-50||p.x<-120||p.x>w+120)spawn(p,w,h);
      }
      x.stroke();
    }
    x.globalAlpha=1;x.setTransform(1,0,0,1,0,0);
  }

  /* ---- 8: Halo - glowing, wobbling ring ---- */
  function halo(){
    x.clearRect(0,0,W,H);
    const cx=W*.6,cy=H*.48,R=Math.min(W,H)*.3;
    let g;
    if(x.createConicGradient){g=x.createConicGradient(time*.25,cx,cy);[pal[2],pal[3],'#ffffff',pal[0],pal[1],pal[2]].forEach((c,i)=>g.addColorStop(i/5,c))}
    else{g=x.createLinearGradient(cx-R,cy-R,cx+R,cy+R);g.addColorStop(0,pal[3]);g.addColorStop(1,pal[2])}
    x.globalCompositeOperation='lighter';x.strokeStyle=g;x.lineJoin='round';
    const n=30,strength=.5+vals.i/100;
    // Bound the chord error on large high-density rings.
    const steps=Math.min(224,Math.max(96,Math.ceil(8*Math.sqrt(R*K))));
    for(let k=0;k<n;k++){
      const f=k/(n-1),mid=1-Math.abs(f-.5)*2;
      x.beginPath();
      for(let j=0;j<=steps;j++){
        const a=j/steps*TAU,r=R*(.68+f*.7)*(1+.09*Math.sin(a*2+time*.8+f*2)+.06*Math.sin(a*3-time*.55+f*3));
        const px=cx+Math.cos(a)*r*1.12,py=cy+Math.sin(a)*r;
        j?x.lineTo(px,py):x.moveTo(px,py);
      }
      x.closePath();x.lineWidth=R*.075;x.globalAlpha=(.035+.16*mid*mid*mid)*strength;x.stroke();
    }
    x.globalAlpha=1;x.globalCompositeOperation='source-over';
  }

  // Signature Flow. Two intersecting fans of tapered translucent ribbons.
  function flow(){
    x.clearRect(0,0,W,H);
    const n=Math.round(8+vals.i*.24);
    x.save();
    x.globalCompositeOperation='lighter';
    const g=x.createLinearGradient(0,0,W,0);
    g.addColorStop(0,pal[1]);g.addColorStop(.5,pal[2]);g.addColorStop(1,pal[0]);
    for(let i=0;i<n;i++){
      const f=i/n,phase=f*TAU,t=time*.32+phase;
      const rise=i%2===0;
      const a=H*(rise?1.25+.35*Math.sin(t):.46+.18*Math.cos(t));
      const b=H*(rise?-.25+.3*Math.cos(t):.44+.25*Math.sin(t));
      const c=H*(.76+.32*Math.sin(t*.8+phase));
      const d=H*(.19+.3*Math.cos(t+phase));
      const width=H*(.16+.08*Math.sin(phase+time*.2));
      const edge=new Path2D();
      edge.moveTo(-W*.1,a);
      edge.bezierCurveTo(W*.43,c,W*.57,d,W*1.1,b);
      const sheet=new Path2D(edge);
      sheet.bezierCurveTo(W*.57,d+width,W*.43,c-width*1.6,-W*.1,a+width);
      x.fillStyle=g;x.globalAlpha=.22;x.fill(sheet);
      x.strokeStyle=i%3?g:pal[3];
      for(const w of [12,5,1.3]){
        x.lineWidth=w;x.globalAlpha=(i%3 ? .42 : .72)/w;x.stroke(edge);
      }
    }
    x.restore();
  }

  // Warp. Batch stars by colour and draw progressively brighter segments towards each tip.
  function warp(){
    if(!S){
      const count=Math.round(800*dens());
      S=Array.from({length:count},()=>{
        const a=rnd()*TAU;
        return {dx:Math.cos(a),dy:Math.sin(a),offset:rnd(),speed:.14+rnd()*.22};
      });
    }
    x.clearRect(0,0,W,H);
    const radius=Math.hypot(W,H)*.52,start=[.48,.7,.86,.96,1];
    // Project once per star, then reuse the visible trails across all four passes.
    for(const star of S){
      const z=(time*star.speed+star.offset)%1,r=radius*z*z;
      star.u=star.dx*r;star.v=star.dy*r;
      star.visible=r>=radius*.075&&Math.abs(star.u)*start[0]<=W/2+2&&Math.abs(star.v)*start[0]<=H/2+2;
    }
    x.save();x.translate(W/2,H/2);x.lineCap='round';
    for(let group=0;group<4;group++){
      x.strokeStyle=group===3?'#fff':pal[group+1];
      const width=group===3?1.65:1.25;
      for(let j=0;j<4;j++){
        x.lineWidth=width*(.46+.18*j);
        x.globalAlpha=[.05,.14,.38,.95][j];x.beginPath();
        for(let i=group;i<S.length;i+=4){
          const {visible,u,v}=S[i];
          if(!visible)continue;
          x.moveTo(u*start[j],v*start[j]);x.lineTo(u*start[j+1],v*start[j+1]);
        }
        x.stroke();
      }
    }
    x.restore();
  }

  /* ---- 11: Lava flow - rippling hexagon wave ---- */
  function lava(){
    x.clearRect(0,0,W,H);
    const r=44-vals.i*.22,dx=r*Math.sqrt(3),dy=r*1.5;

    // Keep the antialias overlap at a fraction of one device pixel.
    const extent=r+.6/K;
    const corners=Array.from({length:6},(_,j)=>{
      const a=TAU*j/6+TAU/12;
      return {x:Math.cos(a)*extent,y:Math.sin(a)*extent}
    });
    for(let row=0,y=0;y<H+r;row++,y+=dy){
      for(let px=row%2?dx/2:0;px<W+dx;px+=dx){
        const w=Math.sin((px+y)*.011-time*1.6),q=Math.sin(px*.006-y*.009+time*.7);
        x.beginPath();
        for(let j=0;j<6;j++){const hx=px+corners[j].x,hy=y+corners[j].y+w*3;j?x.lineTo(hx,hy):x.moveTo(hx,hy)}
        x.closePath();
        x.fillStyle=w>0?'#fff':'#000';x.globalAlpha=Math.abs(w)*.2+(q<0?-q*.18:0);x.fill();
        if(w>.35){x.strokeStyle=pal[3];x.globalAlpha=(w-.35)*.8;x.lineWidth=1.2;x.beginPath();x.moveTo(px-dx/2,y+r/2+w*3);x.lineTo(px,y+r+w*3);x.stroke()}
      }
    }
    x.globalAlpha=1;
  }

  const DRAW={7:topology,8:halo,13:flow,14:warp,11:lava};
  const animated=()=>moving&&vals.s>0;
  const running=()=>host&&visible&&!renderActivity.suspended;
  // Locations follow each effect's geometry. Keep the existing frame clock
  // and colour interpolation, including while a transition is interrupted.
  const lights={
    7:[[.55,.37,.51,.48,2,.16],[.48,.83,.32,.22,3,.10]],
    8:[[.60,.48,.49,.55,2,.16],[.48,.30,.19,.23,3,.16]],
    11:[[.32,.24,.56,.55,3,.19],[.84,.77,.38,.31,2,.16]],
    13:[[.56,.55,.37,.29,2,.23],[.63,.43,.21,.12,3,.14]],
    14:[[.50,.50,.40,.48,2,.18],[.50,.50,.12,.14,3,.13]]
  };
  // CSS caches these static fields behind the transparent moving strokes.
  // No full-size offscreen texture, gradient creation or JS repaint per tick.
  let litPalette=null;
  function paint(dt){
    if(W<=1||H<=1)return;
    if(litPalette!==pal){
      const layers=lights[type].map(([u,v,rx,ry,role,strength])=>{
        const rgb=pal[role].slice(4,-1);
        return 'radial-gradient(ellipse '+rx*100+'% '+ry*100+'% at '+u*100+'% '+v*100+'%,rgba('+
          rgb+','+strength+'),rgba('+rgb+','+strength*.32+') 42%,transparent)';
      });
      if(type===11)layers.push('linear-gradient(to bottom right,'+[pal[0],pal[2],pal[3]].join(',')+')');
      cv.style.backgroundImage=layers.join(',');
      litPalette=pal;
    }
    DRAW[type](dt);
  }
  const pacer=createEffectPacer();
  function fit(){
    if(!host)return false;
    const w=host.clientWidth,h=host.clientHeight;if(w<2||h<2)return false;
    const k=effectScale(type,w,h)*(type===7?1:pacer.scale),cw=Math.round(w*k),ch=Math.round(h*k);
    if(cw===cv.width&&ch===cv.height&&K===k&&W===(type===7?cw:w))return false;
    cv.width=cw;cv.height=ch;K=k;
    if(type===7||W!==w||H!==h)S=null;
    // Topology has its own device-resolution mask. Other effects retain
    // CSS-space line widths, cell spacing and movement at every density.
    if(type===7){W=cw;H=ch}
    else{W=w;H=h;x.setTransform(cw/w,0,0,ch/h,0,0)}
    return true;
  }
  function frame(now){
    raf=0;if(!running())return;
    const busy=renderActivity.scrolling||SC.drag||SC.goal!=null;
    if(animated()&&pacer.sample(now,busy)&&type!==7)fit();
    else if(now-last<pacer.interval(busy?48:32)){raf=requestAnimationFrame(frame);return}
    const sec=Math.min(.1,(now-(last||now-33))/1000),sp=animated()?vals.s/50:0;last=now;
    const fading=ease(sec);
    time+=sec*sp;
    if(sp||fading||(S&&S.warm))paint(sec*30*sp);
    if(sp||fading||S?.warm)raf=requestAnimationFrame(frame);
  }
  function play(){
    if(raf||!running())return;
    last=0;
    if(!animated()&&!blending){paint(0);if(!S?.warm)return}
    raf=requestAnimationFrame(frame)
  }
  function stop(){
    pacer.reset();
    if(raf)cancelAnimationFrame(raf);raf=0;
    if(ro)ro.disconnect();if(io)io.disconnect();
    if(cv){cv.remove();cv.width=cv.height=1}
    litPalette=null;host=cv=x=S=null;type=W=H=0;cur=goal=null;seen='';
  }
  function sync(t,values,animate,tokens){
    if(!TYPES.includes(+t))return stop();
    const el=document.getElementById(root.classList.contains('pgm')?'pgbg':'sc_bg');
    if(!el)return stop();
    const density=vals.i;
    vals=Object.assign({s:50,i:50,d:0},values||{});moving=!!animate;
    if(!animated())pacer.reset();
    if(host!==el||type!==+t){
      const keep=cur,was=goal,raw=seen;stop();cur=keep;goal=was;seen=raw;host=el;type=+t;visible=true;
      cv=document.createElement('canvas');cv.className='cfx';cv.setAttribute('aria-hidden','true');x=cv.getContext('2d');el.appendChild(cv);
      ro=new ResizeObserver(()=>{if(fit()&&running()){if(raf)paint(0);else play()}});ro.observe(el);
      io=new IntersectionObserver(e=>{visible=e[e.length-1].isIntersecting;play()});io.observe(el);
    }else if(density!==vals.i)S=null;
    cv.style.opacity=(1-vals.d/100*.75).toFixed(2);
    readPal(tokens);
    fit();play();
  }
  addEventListener('shelf-motion-activity',play);
  window.CANVASFX={sync,stop};
})();
