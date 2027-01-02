/* Signature Flow: two intersecting fans of tapered translucent ribbons. */
VISUALS.add({
  id:13,
  label:'Flow',
  title:'Signature Flow',
  icon:'<path d="M2 7Q7 7 12 12T22 17M2 17C14 17 10 7 22 7M6 21L18 3"/>',
  sliders:{ speed:'Flow speed',amount:'Ribbon count' },
  fallback:'linear-gradient(#020204,color-mix(in srgb,var(--color-primary) 42%,#000))',
  detail:'lines',
  canvas:{
    lights:[[.56,.55,.37,.29,2,.23],[.63,.43,.21,.12,3,.14]],
    draw({ x,width:W,height:H,colours:pal,time,amount }){
      const TAU=Math.PI*2;
      x.clearRect(0,0,W,H);
      const n=Math.round(8+amount*.24);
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
  }
});
