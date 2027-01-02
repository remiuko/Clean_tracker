/* The flying rider and cloud, drawn over Island and lit by the sky around them. */
const islandRider=(()=>{
  const load=src=>{const i=new Image();i.src=src;return i.decode().then(()=>i)};
  // A small registered tile shares the sky's cover geometry and crossfade.
  // Sample light after grading so cached skies and fixed presets work alike.
  let flightArt;
  async function flightLayer(sky){
    if(!CSS.supports('width:1cqw'))return;
    const art=await (flightArt??=load('js/visuals/island/island-flight.png').catch(e=>{flightArt=null;throw e}));
    const tile=document.createElement('canvas');
    const w=tile.width=art.naturalWidth,h=tile.height=art.naturalHeight;
    const ctx=tile.getContext('2d',{willReadFrequently:true});
    ctx.drawImage(art,0,0);
    const frame=ctx.getImageData(0,0,w,h),p=frame.data;
    const sx=sky.naturalWidth/1672,sy=sky.naturalHeight/941;
    ctx.drawImage(sky,1000*sx,400*sy,160*sx,128*sy,0,0,160,128);
    const skyData=ctx.getImageData(0,0,160,128).data;
    const sample=(x,y)=>skyData.slice(4*(y*160+x),4*(y*160+x)+3);
    const ambient=sample(37,44),rim=sample(70,63),core=sample(48,100);
    // Trace the shoulder only. The sunset behind it also contains orange.
    ctx.clearRect(0,0,w,h);
    ctx.fill(new Path2D('M191 263 Q194 246 192 226 Q204 208 223 209 L236 202 Q263 204 282 235 L280 242 Q249 233 225 244 L222 240 Q204 243 191 263Z'));
    const sleeve=ctx.getImageData(0,0,w,h).data;
    const inkBase=[17,7,8],inkLight=[.64,.87,1];
    const yellow=new Int16Array(w*h);
    for(let k=0;k<yellow.length;k++)yellow[k]=p[k*4+1]-p[k*4+2];
    const clamp=t=>Math.max(0,Math.min(1,t));
    for(let i=0;i<p.length;i+=4){
      const x=(i/4%w)*160/w,y=Math.floor(i/4/w)*128/h;
      const r=p[i],g=p[i+1],b=p[i+2];
      // The yellow paint has a pronounced green-blue separation. Its
      // original shading controls the distance between the two sky tones.
      const shirt=sleeve[i+3]/255;
      const k=i/4;
      const cloud=clamp((yellow[k]-37)/42)*clamp((y-48)/5)*(1-shirt);
      // Partly covered rim pixels contain red from the original sunset.
      // Use rim light there, without flattening similarly dark inner curls.
      const outside=cloud && Math.min(yellow[k-6],yellow[k+6],yellow[k-w*6],yellow[k+w*6])<37;
      const tone=outside?1:clamp((g-149)/88);
      const head=x>41&&x<73&&y>24&&y<66;
      const hair=head?clamp((136-r)/72):0;
      const rider=Math.max(hair,shirt)*(1-cloud);
      const opacity=Math.max(rider,cloud)*clamp((158-x)/36);
      if(!opacity){p[i+3]=0;continue}
      for(let j=0;j<3;j++){
        const local=ambient[j]*.8+rim[j]*.2;
        const ink=inkBase[j]+inkLight[j]*g;
        const cloth=j===2?b*.68:p[i+j];
        const shade=hair>.1&&!shirt?ink*.91+local*.09:cloth*.74+local*.26;
        const lit=core[j]+(rim[j]-core[j])*tone;
        p[i+j]=rider ? shade+(lit-shade)*cloud : lit;
      }
      p[i+3]=255*opacity;
    }
    ctx.putImageData(frame,0,0);
    const layer=document.createElement('div');
    layer.className='flight-layer';
    layer.style.opacity=0;
    layer.appendChild(document.createElement('div')).appendChild(tile);
    return layer;
  }
  return flightLayer
})();
