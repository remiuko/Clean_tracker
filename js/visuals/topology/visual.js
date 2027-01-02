/* Topology: fine lines that build up into veins, drawn at full screen resolution. */
(()=>{
  const spawn=(p,w,h)=>{p.x=Math.random()*(w+200)-100;p.y=Math.random()*(h+100)-50;p.life=80+Math.random()*260;return p};
  function step(S,K,w,h){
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
        const pull=-.55*Math.sin((p.x-trunk)/L*Math.PI*2)+.5*(v-.55)*Math.sin(p.x/w*5+v*2)+.12*Math.sin(p.y/90+p.x/170);
        const m=2.2/Math.hypot(pull,1);
        x.moveTo(p.x,p.y);p.x+=pull*m;p.y-=m;x.lineTo(p.x,p.y);
        if((p.life-=1)<0||p.y<-50||p.x<-120||p.x>w+120)spawn(p,w,h);
      }
      x.stroke();
    }
    x.globalAlpha=1;x.setTransform(1,0,0,1,0,0);
  }

VISUALS.add({
  id:7,
  label:'Topology',
  icon:'<path d="M4 19C1 8 11 1 17 4S21 18 14 20M8 18C5 10 14 4 16 10S13 17 12 14"/>',
  sliders:{ speed:'Flow speed',amount:'Line density' },
  fallback:'var(--bg-base)',
  detail:{ standard:5600000,high:5600000,limit:2 },
  canvas:{
    ownPixels:true,
    lights:[[.55,.37,.51,.48,2,.16],[.48,.83,.32,.22,3,.10]],
    setup({ width:W,height:H,sharpness:K,density }){
      const w=W/K,h=H/K,mask=document.createElement('canvas');mask.width=W;mask.height=H;
      return {mask,g:mask.getContext('2d'),p:Array.from({length:Math.round(Math.min(4200,w*h/330)*density)},()=>spawn({},w,h)),age:0,warm:150,owe:0};
    },
    draw(c,dt){
      const S=c.state,w=c.width/c.sharpness,h=c.height/c.sharpness;
      /* grow in over about a second rather than all at once, which froze the page */
      for(let n=Math.min(c.moving?5:10,S.warm);n>0;n--,S.warm--)step(S,c.sharpness,w,h);
      if(!S.warm&&dt){
        S.owe+=dt;
        for(let i=0;i<3&&S.owe>=.5;i++,S.owe-=.5)step(S,c.sharpness,w,h);
        S.owe=Math.min(S.owe,1);
      }
      c.x.clearRect(0,0,c.width,c.height);c.x.drawImage(S.mask,0,0);
      const g=c.x.createLinearGradient(0,0,c.width,c.height);g.addColorStop(0,c.colours[3]);g.addColorStop(.5,c.colours[2]);g.addColorStop(1,c.colours[3]);
      c.x.globalCompositeOperation='source-in';c.x.fillStyle=g;c.x.fillRect(0,0,c.width,c.height);c.x.globalCompositeOperation='source-over';
    }
  }
});
})();
