/* Halo Ring: a glowing, wobbling ring. */
VISUALS.add({
  id:8,
  label:'Halo Ring',
  icon:'<path d="M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0M7 12a5 5 0 1 0 10 0"/>',
  sliders:{ speed:'Swirl speed',amount:'Glow strength' },
  fallback:'var(--bg-base)',
  canvas:{
    lights:[[.60,.48,.49,.55,2,.16],[.48,.30,.19,.23,3,.16]],
    draw({ x,width:W,height:H,colours:pal,time,amount,sharpness }){
      const TAU=Math.PI*2;
      x.clearRect(0,0,W,H);
      const cx=W*.6,cy=H*.48,R=Math.min(W,H)*.3;
      let g;
      if(x.createConicGradient){g=x.createConicGradient(time*.25,cx,cy);[pal[2],pal[3],'#ffffff',pal[0],pal[1],pal[2]].forEach((c,i)=>g.addColorStop(i/5,c))}
      else{g=x.createLinearGradient(cx-R,cy-R,cx+R,cy+R);g.addColorStop(0,pal[3]);g.addColorStop(1,pal[2])}
      x.globalCompositeOperation='lighter';x.strokeStyle=g;x.lineJoin='round';
      const n=30,strength=.5+amount/100;
      // Bound the chord error on large high-density rings.
      const steps=Math.min(224,Math.max(96,Math.ceil(8*Math.sqrt(R*sharpness))));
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
  }
});
