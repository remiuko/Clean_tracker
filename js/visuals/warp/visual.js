/* Warp: stars streaking outwards, batched by colour, brighter towards each tip. */
VISUALS.add({
  id:14,
  label:'Warp',
  icon:'<path d="M3 3L8 8M16 8L21 3M3 21L8 16M16 16L21 21M12 7V3M12 17V21M3 12H7M17 12H21"/>',
  sliders:{ speed:'Warp speed',amount:'Star density' },
  fallback:'color-mix(in srgb,var(--bg-base) 20%,#000)',
  detail:'lines',
  canvas:{
    lights:[[.50,.50,.40,.48,2,.18],[.50,.50,.12,.14,3,.13]],
    setup({ density }){
      return Array.from({length:Math.round(800*density)},()=>{
        const a=Math.random()*Math.PI*2;
        return {dx:Math.cos(a),dy:Math.sin(a),offset:Math.random(),speed:.14+Math.random()*.22};
      });
    },
    draw({ x,width:W,height:H,colours:pal,time,state:S }){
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
  }
});
