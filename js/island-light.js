/* Render once per settled palette, off the main thread. Start from an entire
   painted lighting study so translucent brush strokes keep their original edges. */
const clamp=x=>Math.max(0,Math.min(1,x));
function smooth(a,b,x) {
  const t=clamp((x-a)/(b-a));
  return t*t*(3-2*t);
}
function tone([r,g,b]) {
  const max=Math.max(r,g,b),min=Math.min(r,g,b),c=max-min;
  const h=!c?0:max===r?(g-b)/c:max===g?2+(b-r)/c:4+(r-g)/c;
  return { hue:(h*60+360)%360, chroma:c, value:(max+min)*.5 };
}
const distance=(a,b)=>(a-b+540)%360-180;
function lighting(palette) {
  if(!palette) return null;
  const [primary,,accent,,,secondary]=palette.map(tone);
  const main=primary.chroma>.09?primary:accent;
  const h=main.hue;
  const night=primary.value<.21 && (h>=225||h<30||main.chroma<.1);
  const pastel=primary.value>.54 && main.chroma<.58;
  // Reference hue of the sunlit cloud bank in each painting.
  const [base,reference]=night?['night',305]:pastel?['pastel',12]:
    h>=72&&h<235?['emerald',143]:h>=235&&h<344?['magenta',329]:['crimson',13];
  const angle=distance(h,reference)*(night ? .53 : 1)*Math.PI/180;
  const sat=.24+.76*smooth(.015,.35,main.chroma);
  const side=secondary.chroma>.12?5:2;
  return {base,cos:Math.cos(angle)*sat,sin:Math.sin(angle)*sat/Math.sqrt(3),
    bounce:palette[side].map(c=>c*44),
    white:palette[3].map((c,i)=>213+c*20+palette[0][i]*22),
    exposure:(primary.value-.4)*.16};
}
function grade(pixels,w,h,light) {
  const white=light?.white||[255,251,249];
  for(let y=0;y<h;y++) {
    const v=y/h;
    const sea=smooth(.765,.795,v);
    for(let x=0;x<w;x++) {
      const u=x/w,i=(y*w+x)*4;
      let r=pixels[i],g=pixels[i+1],b=pixels[i+2];
      const mean=(r+g+b)/3;
      // A broad pool of diffuse light on the same high billow in every sky.
      // Follow the paint's highlights, with no contour stroke at the sky edge.
      const d=((u-.644)/.112)**2+((v-.285)/.213)**2;
      const mist=(1-smooth(.06,1,d))*smooth(39,154,mean);
      if(light) {
        // Feather the lighting away from the cottage and foliage. The sign
        // picks up the trail colour, while water receives a softer reflection.
        const land=smooth(.13,.17,u)*(1-smooth(.54,.61,u))*smooth(.29,.36,v)*(1-smooth(.85,.92,v));
        const sign=u>.39&&u<.45&&v>.565&&v<.645?smooth(60,120,Math.max(r,g,b)-Math.min(r,g,b)):0;
        const weight=(1-land*(1-sign))*(1-.76*sea);
        // Keep blue skylight in the gaps and in the shadows. Apply the
        // strongest colour shift to the lit paint, including the trail.
        const sky=smooth(0,75,b-r)*smooth(-25,45,b-g);
        const rotation=weight*(1-.9*sky*(1-sign));
        const a=rotation*(light.cos-1),s=rotation*light.sin;
        const fill=weight*(.25+.75*smooth(.2,.78,v))*(1-mist);
        const lift=light.exposure*mean*(1-mean/255)*weight;
        const dr=(r-mean)*a+(b-g)*s, dg=(g-mean)*a+(r-b)*s, db=(b-mean)*a+(g-r)*s;
        r+=dr+lift+fill*(light.bounce[0]-12);
        g+=dg+lift+fill*(light.bounce[1]-12);
        b+=db+lift+fill*(light.bounce[2]-12);
      }
      const veil=mist*.71;
      pixels[i]=r+(white[0]-r)*veil;
      pixels[i+1]=g+(white[1]-g)*veil;
      pixels[i+2]=b+(white[2]-b)*veil;
    }
  }
}
let cached;
self.onmessage=async ({data:{id,preset,palette}})=>{
  try {
    const light=lighting(palette),base=light?.base||preset;
    if(typeof OffscreenCanvas==='undefined') {
      self.postMessage({id,base}); return;
    }
    if(cached?.base!==base) {
      const response=await fetch('../assets/kame-'+base+'.webp');
      if(!response.ok) throw Error('Missing painting');
      const art=await createImageBitmap(await response.blob());
      const canvas=new OffscreenCanvas(art.width,art.height);
      const ctx=canvas.getContext('2d',{willReadFrequently:true});
      ctx.drawImage(art,0,0);
      art.close();
      cached={base,canvas,ctx,original:ctx.getImageData(0,0,canvas.width,canvas.height)};
    }
    const {canvas,ctx,original}=cached;
    const img=new ImageData(original.data.slice(),canvas.width,canvas.height);
    grade(img.data,img.width,img.height,light);
    ctx.putImageData(img,0,0);
    const blob=await canvas.convertToBlob({type:'image/jpeg',quality:.97});
    self.postMessage({id,blob});
  } catch(_) { self.postMessage({id}); }
};
