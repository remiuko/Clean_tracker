/* Lightweight Match Showcase atmospheric effects: Aurora, Starfield and Fog. */
(() => {
  let host=null,layer=null,canvas=null,ctx=null,raf=0,last=0,stars=[],meteor=null,starCount=0,settings={s:50,i:50,d:0},moving=true,effect='';
  const root=document.documentElement,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const target=()=>root.classList.contains('pgm')?document.getElementById('pgbg'):document.getElementById('sc_bg');
  const css=(el,k,fallback)=>getComputedStyle(el).getPropertyValue(k).trim()||getComputedStyle(root).getPropertyValue(k).trim()||fallback;
  function makeLayer(type){
    const el=document.createElement('div');el.className='sc-atmosphere';el.dataset.effect=type;el.setAttribute('aria-hidden','true');
    if(type==='stars'){const c=document.createElement('canvas');c.setAttribute('aria-hidden','true');el.appendChild(c);canvas=c;ctx=c.getContext('2d',{alpha:true})}
    else for(let i=0;i<3;i++){const n=document.createElement('div');n.className='sc-atmo-layer';el.appendChild(n)}
    return el
  }
  function resizeStars(){
    if(!canvas||!host)return;const w=host.clientWidth,h=host.clientHeight;if(w<2||h<2)return;
    const scale=Math.min(1,1200/w,700/h),cw=Math.max(2,Math.round(w*scale)),ch=Math.max(2,Math.round(h*scale)),count=Math.round(48+settings.i*.72);
    if(canvas.width!==cw||canvas.height!==ch||starCount!==count){canvas.width=cw;canvas.height=ch;starCount=count;stars=[];for(let i=0;i<count;i++)stars.push({x:Math.random()*cw,y:Math.random()*ch,r:.35+Math.random()*1.05,a:.22+Math.random()*.7,v:.08+Math.random()*.28,p:Math.random()*6.28})}
  }
  function draw(now=0){
    raf=0;if(!host||effect!=='stars'||document.hidden)return;if(now-last<1000/24){raf=requestAnimationFrame(draw);return}const dt=Math.min(2,(now-last||40)/40);last=now;
    if(!ctx)return;const w=canvas.width,h=canvas.height;ctx.clearRect(0,0,w,h);const color=css(host,'--color-highlight','#dbeafe'),secondary=css(host,'--color-accent','#9bbcff');
    for(const p of stars){if(moving&&settings.s>0)p.y=(p.y+p.v*dt*(settings.s/50))%h;const tw=moving?(.72+.28*Math.sin(now*.0012+p.p)):1;ctx.globalAlpha=p.a*tw;ctx.fillStyle=p.r>1?color:secondary;ctx.beginPath();ctx.arc(p.x,p.y,p.r,0,Math.PI*2);ctx.fill()}
    if(moving&&settings.s>0){if(!meteor&&Math.random()<.004)meteor={x:Math.random()*w*.8+w*.1,y:Math.random()*h*.45,life:0,len:22+Math.random()*28};if(meteor){meteor.life+=dt;ctx.globalAlpha=Math.max(0,1-meteor.life/18)*.85;ctx.strokeStyle=color;ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(meteor.x,meteor.y);ctx.lineTo(meteor.x-meteor.len,meteor.y+meteor.len*.45);ctx.stroke();meteor.x+=3.2*dt;meteor.y+=1.5*dt;if(meteor.life>18)meteor=null}}
    ctx.globalAlpha=1;if(moving&&settings.s>0)raf=requestAnimationFrame(draw)
  }
  function stopLoop(){if(raf)cancelAnimationFrame(raf);raf=0;last=0}
  function dispose(){stopLoop();if(layer)layer.remove();layer=null;canvas=null;ctx=null;host=null;effect='';stars=[];starCount=0;meteor=null}
  function sync(type,values,animate=true){
    if(![7,8,9].includes(+type)){dispose();return}const next=+type===7?'aurora':+type===8?'stars':'fog',el=target();if(!el){dispose();return}
    settings=Object.assign({s:50,i:50,d:0},values||{});moving=!!animate;
    if(host!==el||effect!==next){dispose();host=el;effect=next;layer=makeLayer(next);el.appendChild(layer)}
    layer.style.setProperty('--sc-fx-opacity',clamp(.08+settings.i/100*.22,.08,.30).toFixed(2));
    layer.style.setProperty('--sc-fx-duration',Math.max(12,60/Math.max(.2,settings.s/50)).toFixed(1)+'s');layer.style.setProperty('--sc-fx-play',moving&&settings.s>0?'running':'paused');
    if(next==='stars'){resizeStars();stopLoop();if(moving&&settings.s>0)raf=requestAnimationFrame(draw);else draw(performance.now())}
    else{stopLoop();layer.style.animationPlayState=moving&&settings.s>0?'running':'paused'}
  }
  window.SHOWCASE_ATMOSPHERE={sync,stop:dispose};
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stopLoop();else if(effect==='stars'&&moving&&settings.s>0)raf=requestAnimationFrame(draw)});
  window.addEventListener('resize',()=>{if(effect==='stars'){resizeStars();if(moving&&settings.s>0&&!raf)raf=requestAnimationFrame(draw)}},{passive:true});
})();
