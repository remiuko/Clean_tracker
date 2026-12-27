/* Keep the open sky from the painted lighting study. Use the original Island
   brushwork to identify cloud density, light and shadow across every preset. */
const clamp=x=>Math.max(0,Math.min(1,x));
function smooth(a,b,x) {
  const t=clamp((x-a)/(b-a));
  return t*t*(3-2*t);
}

const luma=c=>.299*c[0]+.587*c[1]+.114*c[2];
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
// Select the same underlying skies as the original Follow Palette mode.
function paintedSky(palette) {
  const primary=palette[0].map(c=>c*.85);
  const value=(Math.max(...primary)+Math.min(...primary))/2;
  const [r,g,b]=Math.max(...primary)-Math.min(...primary)>.09?primary:palette[2];
  const hi=Math.max(r,g,b),c=hi-Math.min(r,g,b);
  const h=c?((hi===r?(g-b)/c:hi===g?2+(b-r)/c:4+(r-g)/c)*60+360)%360:0;
  if(value<.21&&(h>=225||h<30||c<.1)) return 'night';
  if(value>.54&&c<.58) return 'pastel';
  if(h>=72&&h<235) return 'emerald';
  return h>=235&&h<344?'magenta':'crimson';
}
// Compare the two swatches with the painted clouds just outside Nimbus.
// Keep the orange core separate from the yellow rim even on neutral covers.
function nimbusRamp(palette,cloud,white) {
  const [,secondary,accent]=palette.map(c=>c.map(v=>v*255));
  const behind=[0,1,2].map(j=>(cloud[135*3+j]+cloud[160*3+j])/2);
  const contrast=c=>Math.abs(luma(c)-luma(behind))+
    .25*Math.hypot(...c.map((v,j)=>v-behind[j]));
  const colour=contrast(secondary)>contrast(accent)?secondary:accent;
  const value=luma(colour);
  const target=Math.max(64,Math.min(137,luma(behind)-55));
  // Preserve saturation when darkening pale accents and keep the painted
  // swirls visible even when both swatches are close to grey.
  const factor=Math.min(1.25,target/Math.max(1,value-Math.min(...colour)),
    (255-target)/Math.max(1,Math.max(...colour)-value));
  const core=colour.map(c=>target+(c-value)*factor);
  const rim=mix(core,white,.68);
  return ramp([[0,core],[142,core],[175,mix(core,white,.27)],
    [199,mix(core,white,.41)],[230,rim],[255,white]]);
}
function grade(pixels,w,h,palette,matte,sky) {
  let reflection,cloud,glow,nimbus;
  let white=[255,251,249];
  if(palette) {
    const [primary,secondary,accent,highlight,base]=palette.map(c=>c.map(v=>v*255));
    white=mix(highlight,[255,255,255],.83);
    reflection=ramp([[0,base],[65,mix(base,secondary,.68)],[135,primary],[210,highlight],[255,white]]);
    // Swatches are not ordered by brightness. Use them for hue, then
    // follow the painted light continuously so dark primaries cannot
    // form bands around brighter accents.
    cloud=new Float32Array(256*3);
    const shade=mix(secondary,accent,.28);
    const body=mix(primary,accent,.20);
    const exposure=(luma(body)-128)*.19;
    for(let l=0;l<256;l++) {
      const tint=mix(mix(shade,body,smooth(76,190,l)),highlight,smooth(165,245,l));
      const target=72+.61*l+exposure;
      const value=luma(tint);
      // Lift shadows without washing out the palette. Reduce chroma only
      // when keeping the full colour would clip a channel.
      const scale=Math.min(1,target/Math.max(1,value-Math.min(...tint)),
        (255-target)/Math.max(1,Math.max(...tint)-value));
      cloud.set(tint.map(c=>target+(c-value)*scale),l*3);
    }
    nimbus=nimbusRamp(palette,cloud,white);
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
      const bank=smooth(-109,44,r-b);
      const trail=Math.max(sign,smooth(40,93,g-b)*smooth(175,239,r)*smooth(140,228,g));
      // Yellow and orange paint includes the darker swirls missed by the
      // general trail detector. Fade the rim back into the trail at the tail.
      const flying=u>.60&&u<.72&&v>.48&&v<.56
        ? smooth(72,124,g-b)*smooth(180,235,r)*(1-smooth(.666,.716,u)) : 0;
      // Let skylight through the translucent, darker folds.
      const coverage=bank*(.65+.35*smooth(65,132,l/3));
      for(let j=0;j<3;j++) {
        const index=l+j;
        const backdrop=sky[i+j];
        let light=backdrop+(cloud[index]-backdrop)*coverage;
        if(water) light+=(reflection[index]-light)*water;
        light+=(glow[index]-light)*trail;
        if(flying) light+=(nimbus[g*3+j]-light)*flying;
        light+=(white[j]-light)*veil*bank;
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
self.onmessage=async ({data:{id,preset,palette,frame,mask,sky}})=>{
  const study=palette?paintedSky(palette):preset;
  if(frame) {
    grade(frame.data,frame.width,frame.height,palette,mask,sky);
    self.postMessage({id,frame},[frame.data.buffer]); return;
  }
  try {
    const base=palette?'island':'kame-'+preset;
    if(typeof OffscreenCanvas==='undefined'||typeof createImageBitmap==='undefined') {
      self.postMessage({id,needsCanvas:true,study}); return;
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
    if(palette&&cached.study!==study) {
      const background=await bitmap('kame-'+study);
      ctx.drawImage(background,0,0,canvas.width,canvas.height);
      background.close();
      cached.sky=ctx.getImageData(0,0,canvas.width,canvas.height).data;
      cached.study=study;
    }
    const img=new ImageData(original.data.slice(),canvas.width,canvas.height);
    grade(img.data,img.width,img.height,palette,cached.matte,cached.sky);
    ctx.putImageData(img,0,0);
    const blob=await canvas.convertToBlob({type:'image/jpeg',quality:.97});
    self.postMessage({id,blob});
  } catch(_) { self.postMessage({id,needsCanvas:true,study}); }
};
