/* Manhwa shelf - canvas effects: Topology, Halo, Warp, Serpentine, Lava (no libraries, works offline) */
(() => {
  const TYPES=[7,8,9,10,11],TAU=Math.PI*2,root=document.documentElement;
  let host=null,cv=null,x=null,type=0,raf=0,last=0,time=0,W=0,H=0,S=null,vals={s:50,i:50,d:0},moving=true,visible=true,ro=null,io=null,pal=[];
  const col=(k,f)=>getComputedStyle(host).getPropertyValue(k).trim()||f;
  const readPal=()=>{const next=[col('--color-primary','#3448c5'),col('--color-secondary','#3b1d7a'),col('--color-accent','#8b3dff'),col('--color-highlight','#7fd4ff')];if(type===7&&next.join()!==pal.join())S=null;pal=next};
  const rnd=Math.random,dens=()=>.4+vals.i/100*1.2;

  /* ---- 7: Topology - fine lines that build up into veins (drawn at full screen resolution) ---- */
  let K=1;                                     /* canvas pixels per screen pixel */
  const spawn=(p,w,h)=>{p.x=rnd()*(w+200)-100;p.y=rnd()*(h+100)-50;p.life=80+rnd()*260;return p};
  function topology(dt){
    const w=W/K,h=H/K;
    if(!S){
      x.clearRect(0,0,W,H);
      S={p:Array.from({length:Math.round(Math.min(4200,w*h/330)*dens())},()=>spawn({},w,h)),age:0};
      for(let i=0;i<150;i++)stepTopo(w,h);      /* start part-grown, then keep filling in */
      return;
    }
    S.owe=(S.owe||0)+dt;
    for(let i=0;i<3&&S.owe>=.5;i++,S.owe-=.5)stepTopo(w,h);
    S.owe=Math.min(S.owe,1);
  }
  function stepTopo(w,h){
    x.setTransform(K,0,0,K,0,0);
    if(++S.age%24===0){x.globalCompositeOperation='destination-out';x.globalAlpha=.06;x.fillRect(0,0,w,h)}
    x.globalCompositeOperation='source-over';
    const L=Math.max(300,w*.42),n=S.p.length;
    for(const [c,width,a,from,to] of [[pal[2],.6,.2,0,.45],[pal[3],.55,.17,.45,.96],['#ffffff',.6,.1,.96,1]]){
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
    x.globalCompositeOperation='lighter';x.strokeStyle=g;
    const n=30,strength=.5+vals.i/100;
    for(let k=0;k<n;k++){
      const f=k/(n-1),mid=1-Math.abs(f-.5)*2;
      x.beginPath();
      for(let j=0;j<=90;j++){
        const a=j/90*TAU,r=R*(.68+f*.7)*(1+.09*Math.sin(a*2+time*.8+f*2)+.06*Math.sin(a*3-time*.55+f*3));
        const px=cx+Math.cos(a)*r*1.12,py=cy+Math.sin(a)*r;
        j?x.lineTo(px,py):x.moveTo(px,py);
      }
      x.closePath();x.lineWidth=R*.075;x.globalAlpha=(.035+.16*mid*mid*mid)*strength;x.stroke();
    }
    x.globalAlpha=1;x.globalCompositeOperation='source-over';
  }

  /* ---- 9: Warp - star trails flying outwards ---- */
  const star=(p,z)=>{p.x=rnd()*2-1;p.y=rnd()*2-1;p.z=z||1;return p};
  function warp(dt){
    if(!S)S={p:Array.from({length:Math.round(320*dens())},()=>star({},.05+rnd()*.95))};
    x.clearRect(0,0,W,H);x.lineCap='round';
    const cx=W/2,cy=H/2,k=Math.max(W,H)*.28;
    for(const p of S.p){
      p.z-=.006*dt;
      if(p.z<.04)star(p);
      const tail=p.z+.07,x1=cx+p.x/p.z*k,y1=cy+p.y/p.z*k;
      x.strokeStyle=p.x>0?'#ffffff':pal[3];x.globalAlpha=Math.min(1,(1-p.z)*1.4);x.lineWidth=.5+(1-p.z)*1.8;
      x.beginPath();x.moveTo(cx+p.x/tail*k,cy+p.y/tail*k);x.lineTo(x1,y1);x.stroke();
    }
    x.globalAlpha=1;
  }

  /* ---- 10: Serpentine flow - glowing liquid lines ---- */
  function serpentine(){
    x.clearRect(0,0,W,H);
    const n=Math.round(8+vals.i*.16),gap=H/(n-2);
    x.globalCompositeOperation='lighter';
    for(let i=0;i<n;i++){
      const f=i/(n-1),g=x.createLinearGradient(0,0,W,0);
      const a=f<.5?pal[3]:pal[0],b=f<.5?pal[0]:pal[2];
      g.addColorStop(0,a);g.addColorStop(.55,b);g.addColorStop(1,a);
      x.strokeStyle=g;
      const path=new Path2D();
      for(let px=-10;px<=W+10;px+=12){
        const py=(i-.5)*gap+Math.sin(px*.005+time*.7+i*.42)*H*.07+Math.sin(px*.002-time*.35+i*.9)*H*.045;
        px<0?path.moveTo(px,py):path.lineTo(px,py);
      }
      for(let j=7;j>=0;j--){
        x.save();x.translate(0,j*3.2);x.lineWidth=j?4:1.6;x.globalAlpha=j?.2*(1-j/8):.85;x.stroke(path);x.restore();
      }
    }
    x.globalAlpha=1;x.globalCompositeOperation='source-over';
  }

  /* ---- 11: Lava flow - rippling hexagon wave ---- */
  function lava(){
    x.clearRect(0,0,W,H);
    const r=44-vals.i*.22,dx=r*Math.sqrt(3),dy=r*1.5;
    const g=x.createLinearGradient(0,0,W,H);g.addColorStop(0,pal[0]);g.addColorStop(.5,pal[2]);g.addColorStop(1,pal[3]);
    x.fillStyle=g;x.fillRect(0,0,W,H);
    for(let row=0,y=0;y<H+r;row++,y+=dy){
      for(let px=row%2?dx/2:0;px<W+dx;px+=dx){
        const w=Math.sin((px+y)*.011-time*1.6),q=Math.sin(px*.006-y*.009+time*.7);
        x.beginPath();
        for(let j=0;j<6;j++){const a=TAU*j/6+TAU/12,hx=px+Math.cos(a)*(r+.6),hy=y+Math.sin(a)*(r+.6)+w*3;j?x.lineTo(hx,hy):x.moveTo(hx,hy)}
        x.closePath();
        x.fillStyle=w>0?'#fff':'#000';x.globalAlpha=Math.abs(w)*.2+(q<0?-q*.18:0);x.fill();
        if(w>.35){x.strokeStyle=pal[3];x.globalAlpha=(w-.35)*.8;x.lineWidth=1.2;x.beginPath();x.moveTo(px-dx/2,y+r/2+w*3);x.lineTo(px,y+r+w*3);x.stroke()}
      }
    }
    x.globalAlpha=1;
  }

  const DRAW={7:topology,8:halo,9:warp,10:serpentine,11:lava};
  const running=()=>host&&moving&&vals.s>0&&visible&&!document.hidden;
  const paint=dt=>{if(W>1&&H>1)DRAW[type](dt)};
  function fit(){
    if(!host)return false;
    const w=host.clientWidth,h=host.clientHeight;if(w<2||h<2)return false;
    const k=type===7?Math.min(window.devicePixelRatio||1,2,2800/w,2000/h):Math.min(1,1100/w,900/h),cw=Math.round(w*k),ch=Math.round(h*k);K=k;
    if(cw===W&&ch===H)return false;
    cv.width=W=cw;cv.height=H=ch;S=null;return true;
  }
  function frame(now){
    raf=0;if(!running())return;
    raf=requestAnimationFrame(frame);
    if(now-last<1000/30)return;
    const sec=Math.min(.1,(now-(last||now-33))/1000),sp=vals.s/50;last=now;
    time+=sec*sp;paint(sec*30*sp);
  }
  function play(){if(!raf&&running()){last=0;raf=requestAnimationFrame(frame)}}
  function stop(){
    if(raf)cancelAnimationFrame(raf);raf=0;
    if(ro)ro.disconnect();if(io)io.disconnect();
    if(cv)cv.remove();host=cv=x=S=null;type=W=H=0;
  }
  function sync(t,values,animate){
    if(!TYPES.includes(+t))return stop();
    const el=document.getElementById(root.classList.contains('pgm')?'pgbg':'sc_bg');
    if(!el)return stop();
    const density=vals.i;
    vals=Object.assign({s:50,i:50,d:0},values||{});moving=!!animate;
    if(host!==el||type!==+t){
      stop();host=el;type=+t;visible=true;
      cv=document.createElement('canvas');cv.className='cfx';cv.setAttribute('aria-hidden','true');x=cv.getContext('2d');el.appendChild(cv);
      ro=new ResizeObserver(()=>{if(fit())paint(1)});ro.observe(el);
      io=new IntersectionObserver(e=>{visible=e[e.length-1].isIntersecting;play()});io.observe(el);
    }else if(density!==vals.i)S=null;
    readPal();cv.style.opacity=(1-vals.d/100*.75).toFixed(2);
    fit();paint(1);play();
    /* palette colours fade in over ~.8s, so read them again once settled */
    setTimeout(()=>{if(host){readPal();if(!running())paint(1)}},900);
  }
  document.addEventListener('visibilitychange',play);
  window.CANVASFX={sync,stop};
})();
