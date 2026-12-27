/* The fixed paintings retain their own colours. Follow Palette uses the original
   brushwork for light and depth, with no preset hue left in the sky. */
const clamp=x=>Math.max(0,Math.min(1,x));
function smooth(a,b,x) {
  const t=clamp((x-a)/(b-a));
  return t*t*(3-2*t);
}

const mix=(a,b,t)=>a.map((v,j)=>v+(b[j]-v)*t);
function ramp(stops) {
  const table=new Float32Array(256*3);
  let k=1;
  for(let l=0;l<256;l++) {
    while(l>stops[k][0]) k++;
    const [a,lo]=stops[k-1],[b,hi]=stops[k];
    table.set(mix(lo,hi,(l-a)/(b-a)),l*3);
  }
  return table;
}
function grade(pixels,w,h,palette,matte) {
  let sky,cloud,glow;
  let white=[255,251,249];
  if(palette) {
    const [primary,secondary,accent,highlight,base]=palette.map(c=>c.map(v=>v*255));
    white=mix(highlight,[255,255,255],.83);
    sky=ramp([[0,base],[65,mix(base,secondary,.68)],[135,primary],[210,highlight],[255,white]]);
    cloud=ramp([[0,base],[94,secondary],[134,mix(mix(secondary,primary,.42),accent,.29)],
      [180,primary],[224,highlight],[255,white]]);
    glow=ramp([[0,base],[140,accent],[224,mix(accent,highlight,.76)],[240,white],[255,white]]);
  }
  for(let y=0;y<h;y++) {
    const v=y/h;
    for(let x=0;x<w;x++) {
      const u=x/w,i=(y*w+x)*4;
      const r=pixels[i],g=pixels[i+1],b=pixels[i+2];
      const d=((u-.644)/.112)**2+((v-.285)/.213)**2;
      const veil=(1-smooth(.06,1,d))*(palette ? .68*smooth(90,210,(r+g+b)/3):.71*smooth(39,154,(r+g+b)/3));
      if(!palette) {
        if(veil) for(let j=0;j<3;j++) pixels[i+j]+=(white[j]-pixels[i+j])*veil;
        continue;
      }
      // The cutout is registered to island.webp. Use only its alpha so the
      // original foliage, house and shoreline never shift between palettes.
      const alpha=matte[i+3]/255;
      const sign=u>.39&&u<.45&&v>.565&&v<.645?smooth(20,95,Math.min(b,g+40)-r):0;
      const water=smooth(.768,.79,v)*smooth(0,85,b-r);
      const amount=1-alpha*(1-Math.max(sign,.38*water));
      if(amount===0) continue;
      const l=Math.round(.299*r+.587*g+.114*b)*3;
      // Continuous weights preserve the painter's feathered cloud silhouettes.
      const bank=smooth(-95,75,r-b);
      const trail=Math.max(sign,smooth(40,93,g-b)*smooth(175,239,r)*smooth(140,228,g));
      for(let j=0;j<3;j++) {
        const index=l+j;
        let light=sky[index]+(cloud[index]-sky[index])*bank;
        light+=(glow[index]-light)*trail;
        light+=(white[j]-light)*veil;
        pixels[i+j]+=(light-pixels[i+j])*amount;
      }
    }
  }
}
async function bitmap(file) {
  const response=await fetch('../assets/'+file+'.webp');
  if(!response.ok) throw Error('Missing painting');
  return createImageBitmap(await response.blob());
}
let cached;
self.onmessage=async ({data:{id,preset,palette,frame,mask}})=>{
  if(frame) {
    grade(frame.data,frame.width,frame.height,palette,mask);
    self.postMessage({id,frame},[frame.data.buffer]); return;
  }
  try {
    const base=palette?'island':'kame-'+preset;
    if(typeof OffscreenCanvas==='undefined'||typeof createImageBitmap==='undefined') {
      self.postMessage({id,needsCanvas:true}); return;
    }
    if(cached?.base!==base) {
      const art=await bitmap(base);
      const canvas=new OffscreenCanvas(art.width,art.height);
      const ctx=canvas.getContext('2d',{willReadFrequently:true});
      ctx.drawImage(art,0,0);
      art.close();
      const original=ctx.getImageData(0,0,canvas.width,canvas.height);
      let matte;
      if(palette) {
        const mask=await bitmap('island-matte');
        ctx.clearRect(0,0,canvas.width,canvas.height);
        ctx.drawImage(mask,0,0,canvas.width,canvas.height);
        mask.close();
        matte=ctx.getImageData(0,0,canvas.width,canvas.height).data;
      }
      cached={base,canvas,ctx,original,matte};
    }
    const {canvas,ctx,original}=cached;
    const img=new ImageData(original.data.slice(),canvas.width,canvas.height);
    grade(img.data,img.width,img.height,palette,cached.matte);
    ctx.putImageData(img,0,0);
    const blob=await canvas.convertToBlob({type:'image/jpeg',quality:.97});
    self.postMessage({id,blob});
  } catch(_) { self.postMessage({id,needsCanvas:true}); }
};
