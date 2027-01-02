/* Lava flow: a rippling wave of hexagons. */
VISUALS.add({
  id:11,
  label:'Lava',
  title:'Lava flow',
  icon:'<path d="M12 2Q14 8 10 12L7 8C-2 24 24 26 19 12Q17 6 12 2Z"/>',
  sliders:{ speed:'Wave speed',amount:'Cell density' },
  fallback:'var(--bg-base)',
  detail:'lines',
  canvas:{
    lights:[[.32,.24,.56,.55,3,.19],[.84,.77,.38,.31,2,.16]],
    wash:pal=>'linear-gradient(to bottom right,'+[pal[0],pal[2],pal[3]].join(',')+')',
    draw({ x,width:W,height:H,colours:pal,time,amount,sharpness }){
      const TAU=Math.PI*2;
      x.clearRect(0,0,W,H);
      const r=44-amount*.22,dx=r*Math.sqrt(3),dy=r*1.5;

      // Keep the antialias overlap at a fraction of one device pixel.
      const extent=r+.6/sharpness;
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
  }
});
