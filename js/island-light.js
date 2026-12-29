importScripts('wallpaper-light.js?v=143');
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
// Use a vivid swatch for the flying cloud. Contrast comes from the painted
// light levels, so a dark neutral secondary cannot win on brightness alone.
function nimbusRamp(palette,cloud) {
  const [primary,secondary,accent,highlight]=palette.map(c=>c.map(v=>v*255));
  const chroma=c=>Math.max(...c)-Math.min(...c);
  const colour=[accent,secondary,primary,highlight].reduce((best,c)=>
    chroma(c)>chroma(best)*1.25+20?c:best);
  const value=luma(colour);
  const brightnessAt=i=>luma(cloud.subarray(i*3,i*3+3));
  const behind=(brightnessAt(135)+brightnessAt(160))/2;
  function tone(target) {
    const factor=Math.min(1.45,target/Math.max(1,value-Math.min(...colour)),
      (255-target)/Math.max(1,Math.max(...colour)-value));
    return colour.map(c=>target+(c-value)*factor);
  }
  const core=Math.max(72,Math.min(145,behind-46));
  return ramp([[0,tone(core)],[142,tone(core)],[175,tone(core+38)],
    [199,tone(core+65)],[230,tone(216)],[255,tone(239)]]);
}
// Feather only the sky side of the silhouette. Two sliding box passes
// spread a little reflected light without blurring the painted texture.
function blurDensity(w,h,radius,density) {
  const rows=new Float32Array(w*h),fringe=new Uint8ClampedArray(w*h);
  for(let y=0;y<h;y++) {
    let sum=0;
    for(let x=0;x<w+radius;x++) {
      const i=y*w+x,old=i-2*radius-1;
      if(x<w) sum+=density(i);
      if(x>2*radius) sum-=density(old);
      if(x>=radius) rows[i-radius]=sum/(2*radius+1);
    }
  }
  for(let x=0;x<w;x++) {
    let sum=0;
    for(let y=0;y<h+radius;y++) {
      const i=y*w+x;
      if(y<h) sum+=rows[i];
      if(y>2*radius) sum-=rows[i-(2*radius+1)*w];
      if(y>=radius) fringe[i-radius*w]=255*sum/(2*radius+1);
    }
  }
  return fringe;
}
// Both masks depend only on the original brushwork. Reuse them across swipes.
function islandMasks(pixels,w,h) {
  // Exclude the narrow yellow trail so it casts no shadow in open sky.
  const density=i=>smooth(-90,60,pixels[4*i]-pixels[4*i+2])*
    (1-smooth(60,128,pixels[4*i+1]-pixels[4*i+2]));
  const fringe=blurDensity(w,h,17,density);
  // Two small passes spread light from the curved stroke and the cloud rim.
  const stroke=blurDensity(w,h,11,i=>{
    if(i>w*h*.56)return 0;
    const k=i*4;
    return trailWeight(pixels[k],pixels[k+1],pixels[k+2]);
  });
  const bloom=blurDensity(w,h,15,i=>stroke[i]/255);
  return {fringe,bloom};
}
function trailWeight(r,g,b) {
  return smooth(40,93,g-b)*smooth(175,239,r)*smooth(140,228,g);
}
// Keep just the cutout alpha between palette changes.
function alphaChannel(rgba){
  const alpha=new Uint8Array(rgba.length/4);
  for(let i=0;i<alpha.length;i++)alpha[i]=rgba[i*4+3];
  return alpha;
}
function grade(pixels,w,h,palette,matte,sky,masks) {
  let reflection,cloud,glow,nimbus,fringe,bloom;
  let white=[255,251,249];
  if(palette) {
    ({fringe,bloom}=masks??islandMasks(pixels,w,h));
    const [primary,secondary,accent,highlight,base]=palette.map(c=>c.map(v=>v*255));
    white=mix(highlight,[255,255,255],.83);
    reflection=ramp([[0,base],[65,mix(base,secondary,.68)],[135,primary],[210,highlight],[255,white]]);
    // Swatches are not ordered by brightness. Use them for hue, then
    // follow the painted light continuously so dark primaries cannot
    // form bands around brighter accents.
    cloud=new Float32Array(256*3);
    const shade=mix(secondary,primary,.12);
    const body=mix(primary,secondary,.08);
    const sunlit=mix(primary,accent,.62);
    const exposure=(luma(body)-128)*.19;
    for(let l=0;l<256;l++) {
      const mid=mix(shade,body,smooth(98,168,l));
      const tint=mix(mix(mid,sunlit,smooth(155,209,l)),highlight,smooth(195,243,l));
      // Open up midtone contrast while holding a soft floor under low tones.
      const target=73+.51*l+31*smooth(115,211,l)+exposure;
      const value=luma(tint);
      // Lift shadows without washing out the palette. Reduce chroma only
      // when keeping the full colour would clip a channel.
      const scale=Math.min(1,target/Math.max(1,value-Math.min(...tint)),
        (255-target)/Math.max(1,Math.max(...tint)-value));
      cloud.set(tint.map(c=>target+(c-value)*scale),l*3);
    }
    nimbus=nimbusRamp(palette,cloud);
    glow=ramp([[0,base],[140,accent],[224,mix(accent,highlight,.76)],[240,white],[255,white]]);
  }
  for(let y=0;y<h;y++) {
    const v=y/h;
    const haze=smooth(.52,.745,v);
    const horizon=smooth(.71,.766,v)*(1-smooth(.768,.787,v));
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
      // original foliage, house and shoreline stay registered to the sky.
      const alpha=matte[i>>2]/255;
      const sign=u>.39&&u<.45&&v>.565&&v<.645?smooth(20,95,Math.min(b,g+40)-r):0;
      const water=smooth(.766,.782,v)*smooth(0,85,b-r);
      // Borrow a few pixels of reflected colour on sky-facing edges.
      // Sample only opaque cutout pixels and leave the interior untouched.
      const p=i>>2;
      let spill=0;
      if(alpha && v>.34 && v<.76 && x>=3 && x<w-3) {
        const near=Math.min(matte[p-3],matte[p+3],matte[p-3*w],matte[p+3*w]);
        spill=.14*fringe[p]/255*Math.max(0,alpha-near/255);
      }
      const amount=1-alpha*(1-Math.max(sign,.38*water));
      if(amount===0&&!spill) continue;
      const l=Math.round(.299*r+.587*g+.114*b)*3;
      // Continuous weights preserve the painter's feathered cloud silhouettes.
      const bank=smooth(-168,36,r-b);
      const trail=Math.max(sign,trailWeight(r,g,b));
      // Yellow and orange paint includes the darker swirls missed by the
      // general trail detector. Fade the rim back into the trail at the tail.
      const flying=u>.60&&u<.72&&v>.48&&v<.56
        ? smooth(72,124,g-b)*smooth(180,235,r)*(1-smooth(.666,.716,u)) : 0;
      // The source contains blue shadow paint along the underside of the
      // clouds. Lift those folds while leaving clear blue sky untouched.
      const under=smooth(.44,.56,v)*(1-smooth(.65,.75,v))*smooth(7,46,r);
      const coverage=bank+(1-bank)*Math.max(.74*under,.78*fringe[p]/255);
      // Let the painted blue reflected light show through the lower banks.
      // Restore the original distant silhouettes right at the waterline.
      const reflected=haze*(.18+.39*(1-smooth(40,162,r)));
      const halo=.46*smooth(0,.64,bloom[p]/255)*(1-Math.max(trail,flying));
      // Keep the full-size painting visible in clear sky. Feather only the
      // transition into the graded layer, preserving the trail and its bloom.
      const paint=Math.max(coverage,alpha,horizon,water,trail,flying,halo*3);
      pixels[i+3]=255*smooth(0,.32,paint);
      if(!pixels[i+3])continue;
      for(let j=0;j<3;j++) {
        const index=l+j;
        const backdrop=sky[i+j];
        // Blend light rather than encoded channel values to avoid dark seams.
        let light=Math.sqrt(backdrop*backdrop*(1-coverage)+cloud[index]*cloud[index]*coverage);
        light+=(backdrop-light)*reflected;
        light+=(pixels[i+j]-light)*horizon;
        if(water) light+=(reflection[index]-light)*water;
        if(halo) light+=(255-light)*halo*nimbus[202*3+j]/255;
        if(trail) {
          const stroke=sign?glow[index]:nimbus[3*Math.max(207,Math.min(235,g))+j];
          light+=(stroke-light)*trail;
        }
        if(flying) light+=(nimbus[g*3+j]-light)*flying;
        light+=(white[j]-light)*veil*bank*(1-Math.max(trail,flying));
        const bounce=spill*Math.max(0,cloud[185*3+j]-pixels[i+j]);
        pixels[i+j]+=(light-pixels[i+j])*amount+bounce;
      }
    }
  }
  cloudDetail(pixels,w,h);
}
// Restore fine relief in the flying cloud before encoding. Restrict the
// contrast pass to its painted curls and taper it out along the trail.
function cloudDetail(data,w,h){
  const sx=w/1672,sy=h/941;
  const left=Math.floor(1008*sx),top=Math.floor(450*sy);
  const width=Math.ceil(145*sx),height=Math.ceil(78*sy);
  const light=new Uint8ClampedArray(width*height);
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const i=((top+y)*w+left+x)*4;
    light[y*width+x]=.299*data[i]+.587*data[i+1]+.114*data[i+2];
  }
  const r=Math.round(2*sx),row=r*width;
  for(let y=r;y<height-r;y++)for(let x=r;x<width-r;x++){
    const u=x/sx,v=y/sy+.38*u;
    const mask=smooth(10,28,v)*(1-smooth(74,85,v))*(1-smooth(98,140,u));
    if(!mask)continue;
    const k=y*width+x,i=((top+y)*w+left+x)*4;
    const surrounding=(light[k-r]+light[k+r]+light[k-row]+light[k+row])*.25;
    const detail=mask*Math.max(-12,Math.min(14,(light[k]-surrounding)*.55));
    for(let j=0;j<3;j++)data[i+j]+=detail;
  }
}
async function bitmap(file) {
  const response=await fetch('../assets/'+file+'.webp');
  if(!response.ok) throw Error('Missing painting');
  return createImageBitmap(await response.blob());
}
// Keep luminance detail through the pastel highlights and dark sky.
// Build the colour table once per settled cover, outside the UI thread.
// The Rose sunrise painting already includes the exact ridge, trees and snow.
// Read its warm brushwork once, before applying any Showcase colours. A loose
// horizon bound excludes reflected pink in the snow. The actual silhouette
// comes from the blue-to-rose transition in the source pixels.
function snowWeights({data,width:w,height:h}) {
  const rows=Math.ceil(.67*h);
  const cloud=new Uint8Array(rows*w),glow=new Uint8Array(rows*w);
  for(let y=0;y<rows;y++) {
    const v=y/h,dy=(v-.537)*h/w;
    for(let x=0;x<w;x++) {
      const u=x/w,dx=u-.567,p=y*w+x,i=p*4;
      const r=data[i],g=data[i+1],b=data[i+2];
      const radius=dx*dx+dy*dy;
      const halo=1-smooth(.003,.0095,radius);
      // The distant blue sky and lavender shadows show through the clouds.
      // Fade out on the blue side of the ridge even under the solar flare.
      const warmth=smooth(-44,8,r-b);
      const edge=smooth(-13,10,r-b);
      const mask=warmth+(edge-warmth)*smooth(.46,.515,v);
      const pigment=smooth(-2,20,r-g);
      const opacity=mask*Math.max(pigment,halo);
      // Feather the glow into the cool ridge below the sun. Keep the
      // rising snowbank at the far right outside the colour pass.
      const snowLine=.67-.11*smooth(.60,1,u);
      const fade=1-smooth(snowLine-.014,snowLine,v);
      cloud[p]=255*opacity*fade*(1-.63*halo*smooth(.56,.645,v));
      glow[p]=255*halo;
    }
  }
  // Smooth small mask fluctuations from compressed watercolour pigments.
  // Do this once, without softening the underlying brushwork or leaking
  // colour across a ridge or into pixels outside the painted clouds.
  const raw=cloud.slice();
  for(let p=w;p<raw.length-w;p++){
    const v=raw[p];
    if(!v||v===255||p%w===0||p%w===w-1)continue;
    const delta=raw[p-1]+raw[p+1]+raw[p-w]+raw[p+w]-4*v;
    if(Math.abs(delta)<96)cloud[p]=Math.round(v+delta*.125);
  }
  return {cloud,glow};
}

// Give each swatch a lighting role. Match luminance to the watercolour
// independently of hue so dark accents cannot draw outlines or invert light.
function snowSky(image,palette,weights=snowWeights(image)) {
  const {data}=image,{cloud,glow}=weights;
  const [primary,secondary,accent,highlight]=palette.map(c=>c.map(v=>255*v));
  const white=[255,255,255];
  const shade=mix(secondary,primary,.18);
  const light=mix(primary,highlight,.45);
  const clouds=ramp([[0,secondary],[105,shade],[166,primary],[202,light],
    [232,mix(highlight,white,.45)],[255,white]]);
  const sunlight=ramp([[0,primary],[156,accent],[211,mix(accent,highlight,.38)],
    [240,highlight],[255,white]]);
  for(const table of [clouds,sunlight]) {
    for(let l=0;l<256;l++) {
      const k=l*3,tint=table.subarray(k,k+3),value=luma(tint);
      const target=l+(1-smooth(65,200,l))*19;
      const saturation=Math.min(1,target/Math.max(1,value-Math.min(...tint)),
        (255-target)/Math.max(1,Math.max(...tint)-value));
      for(let j=0;j<3;j++) tint[j]=target+(tint[j]-value)*saturation;
    }
  }
  for(let p=0;p<cloud.length;p++) {
    if(!cloud[p])continue;
    const i=p*4,k=3*Math.round(.299*data[i]+.587*data[i+1]+.114*data[i+2]);
    const amount=cloud[p]/255,solar=glow[p]/255;
    for(let j=0;j<3;j++){
      const colour=clouds[k+j]+solar*(sunlight[k+j]-clouds[k+j]);
      data[i+j]+=amount*(colour-data[i+j]);
    }
  }
}
// Smooth low-amplitude compression speckles once, before colour mapping
// can amplify them. Preserve painted edges, stars and bright snow.
function cleanSky(image){
  const {data,width,height}=image,stride=width*4;
  let above=new Uint8ClampedArray(stride),row=data.slice(0,stride);
  for(let y=1;y<height-1;y++){
    const start=y*stride;
    [above,row]=[row,above];
    row.set(data.subarray(start,start+stride));
    for(let x=4;x<stride-4;x+=4){
      const i=start+x;
      const diff=row[x+1]*4-row[x-3]-row[x+5]-above[x+1]-data[i+stride+1];
      if(diff>32||diff< -32)continue;
      for(let j=x;j<x+3;j++){
        const delta=row[j-4]+row[j+4]+above[j]+data[start+j+stride]-4*row[j];
        if(delta<32&&delta> -32)data[start+j]=row[j]+delta*.125;
      }
    }
  }
}
function gradeCustom(image,palette,kind){
  const {data,width:w,height:h}=image;
  const [primary,secondary,accent,highlight,base]=palette.map(c=>c.map(v=>255*v));
  const white=mix(highlight,[255,255,255],.78);
  const darkBase=mix(base,secondary,.32);
  const skyRamp=ramp([
    [0,darkBase],
    [52,secondary],
    [118,primary],
    [176,mix(primary,accent,.48)],
    [224,highlight],
    [255,white]
  ]);
  const glowRamp=ramp([
    [0,primary],
    [120,accent],
    [205,mix(accent,highlight,.55)],
    [255,white]
  ]);
  for(let y=0;y<h;y++){
    const v=y/h;
    for(let x=0;x<w;x++){
      const u=x/w,i=(y*w+x)*4;
      const r=data[i],g=data[i+1],b=data[i+2];
      const l=.299*r+.587*g+.114*b;
      const k=Math.min(255,Math.round(l))*3;
      // Preserve crisp dark silhouettes (rocks, pines, torii, stone arch) while
      // grading clouds, sky, mist, horizon light and water reflections richly.
      let strength=smooth(18,92,l)*.82;
      let glow=0;
      if(kind==='shrine'){
        const water=smooth(.57,.66,v);
        strength=Math.max(strength*(1-.14*water),smooth(28,110,l)*.72*water);
        // Softly steer the glowing horizon break and bay shimmer toward accent
        const dH=((u-.60)/.24)**2+((v-.56)/.15)**2;
        glow=(1-smooth(.08,1,dH))*smooth(140,235,l)*.65;
        // Keep the small cliffside lanterns softly radiant
        const dL1=((u-.155)/.04)**2+((v-.755)/.06)**2;
        const dL2=((u-.275)/.04)**2+((v-.785)/.06)**2;
        if((dL1<1||dL2<1)&&l>115) strength*=.25;
      }else if(kind==='arch'){
        const dA=((u-.80)/.24)**2+((v-.44)/.22)**2;
        glow=(1-smooth(.06,1,dA))*smooth(150,240,l)*.72;
        // Keep mossy cliff edge darker and crisper
        if(u>.56&&v>.58) strength*=smooth(25,130,l)*.55;
      }else if(kind==='lantern'){
        // Accent-rich aurora ribbons across the upper sky
        const aurora=(1-smooth(.42,.66,v))*smooth(68,185,l);
        glow=aurora*.85;
        strength=smooth(14,82,l)*.78;
        // Keep the glowing paper lantern warm and crisp
        const dL=((u-.222)/.048)**2+((v-.68)/.085)**2;
        if(dL<1&&l>120) strength*=.18;
      }else if(kind==='bamboo'){
        // Grade twilight mist, canopy light, and wet stone reflections while keeping the lantern warm
        const mist=smooth(.20,.65,l);
        glow=mist*(1-smooth(.55,.85,Math.abs(u-.5)*2))*.52;
        strength=smooth(12,86,l)*.78;
        const dL=((u-.692)/.055)**2+((v-.615)/.11)**2;
        if(dL<1&&l>115) strength*=.15;
      }else if(kind==='conservatory'){
        // Grade starry indigo sky, cloud sea, and crepuscular rays while keeping amber windows glowing
        const cloudSea=smooth(.55,.78,v);
        glow=(1-smooth(.25,.55,v))*smooth(80,220,l)*.55+cloudSea*smooth(90,220,l)*.48;
        strength=smooth(14,92,l)*.78;
        if(u>.52&&u<.94&&v>.42&&v<.68&&l>125) strength*=.16;
      }else if(kind==='tidepool'){
        // Grade sky, cumulus clouds, horizon break, and tide-pool reflections while keeping basalt crisp
        const dH=((u-.345)/.26)**2+((v-.475)/.18)**2;
        const pool=smooth(.56,.68,v)*smooth(38,140,l);
        glow=(1-smooth(.06,1,dH))*smooth(135,240,l)*.68+pool*.42;
        strength=smooth(16,90,l)*.82;
      }else if(kind==='astral'){
        // Grade luminous moon, mirror water path, and sweeping wind trail while keeping blade silhouette crisp
        const moon=((u-.735)/.16)**2+((v-.495)/.22)**2;
        const path=smooth(.54,.68,v)*smooth(65,195,l);
        glow=(1-smooth(.08,1,moon))*smooth(88,225,l)*.82+path*.52;
        strength=smooth(14,76,l)*.86;
      }else if(kind==='dunes'){
        // Full silky tonal curve across minimalist dunes while keeping micro-ripple texture razor crisp
        glow=smooth(78,195,l)*.78;
        strength=smooth(10,72,l)*.88;
      }else if(kind==='icecave'){
        // Grade crystalline ice arches and mirror floor reflection while keeping outer cavern deep obsidian
        const arch=((u-.485)/.24)**2+((v-.36)/.26)**2;
        const pool=smooth(.64,.78,v)*smooth(24,140,l);
        glow=(1-smooth(.08,1,arch))*smooth(62,210,l)*.76+pool*.58;
        strength=smooth(10,76,l)*.86;
      }else if(kind==='archive'){
        // Grade celestial oculus, arched star portal, shafts, and mirror floor while keeping the warm railing lantern
        const oculus=((u-.505)/.17)**2+((v-.21)/.17)**2;
        const portal=((u-.505)/.14)**2+((v-.56)/.22)**2;
        const floor=smooth(.74,.86,v)*smooth(40,165,l);
        glow=(1-smooth(.08,1,oculus))*smooth(62,210,l)*.76+(1-smooth(.08,1,portal))*smooth(68,215,l)*.78+floor*.46;
        strength=smooth(12,80,l)*.82;
        const dLan=((u-.786)/.042)**2+((v-.828)/.075)**2;
        if(dLan<1&&l>115) strength*=.12;
      }else if(kind==='obsidian'){
        // Preserve deep velvet void while tinting frosted smoked-glass ribbons and pearlescent rim light
        glow=smooth(55,195,l)*.82;
        strength=smooth(16,74,l)*.86;
      }
      if(strength<=.002&&glow<=.002) continue;
      for(let j=0;j<3;j++){
        const target=skyRamp[k+j]+glow*(glowRamp[k+j]-skyRamp[k+j]);
        // Preserve original local luminance contrast so brushwork stays crisp
        const value=luma(skyRamp.subarray(k,k+3));
        const blended=target+(l-value)*.32;
        data[i+j]+=strength*(blended-data[i+j]);
      }
    }
  }
}
async function bitmapFile(file) {
  const response=await fetch('../assets/'+file);
  if(!response.ok) throw Error('Missing painting');
  return createImageBitmap(await response.blob());
}
let cached;
self.onmessage=async ({data:{id,snow,kind,file,preset,palette,frame,mask,sky,encoding}})=>{
  if(kind){
    if(frame){
      if(palette) gradeCustom(frame,palette,kind);
      self.postMessage({id,frame},[frame.data.buffer]); return;
    }
    try{
      if(typeof OffscreenCanvas==='undefined'||typeof createImageBitmap==='undefined'){
        self.postMessage({id,needsCanvas:true,study:file}); return;
      }
      if(cached?.base!==file){
        cached?.painting?.close();
        cached=null;
        const art=await bitmapFile(file);
        const canvas=new OffscreenCanvas(art.width,art.height);
        const ctx=canvas.getContext('2d',{willReadFrequently:true});
        ctx.drawImage(art,0,0);
        art.close();
        const original=ctx.getImageData(0,0,canvas.width,canvas.height);
        cached={base:file,canvas,ctx,original};
      }
      const {canvas,ctx,original}=cached;
      const img=cached.frame??=new ImageData(canvas.width,canvas.height);
      img.data.set(original.data);
      if(palette) gradeCustom(img,palette,kind);
      ctx.putImageData(img,0,0);
      const blob=await canvas.convertToBlob({type:encoding,quality:.94});
      self.postMessage({id,blob});
    }catch(_){ self.postMessage({id,needsCanvas:true,study:file}); }
    return;
  }
  const study=snow?'snow-sunrise':palette?paintedSky(palette):preset;
  if(frame) {
    cleanSky(frame);
    if(snow)snowSky(frame,palette);
    else grade(frame.data,frame.width,frame.height,palette,alphaChannel(mask),sky);
    self.postMessage({id,frame},[frame.data.buffer]); return;
  }
  try {
    const base=snow?study:palette?'island':'kame-'+preset;
    if(typeof OffscreenCanvas==='undefined'||typeof createImageBitmap==='undefined') {
      self.postMessage({id,needsCanvas:true,study}); return;
    }
    if(cached?.base!==base) {
      cached?.painting?.close();
      cached=null;
      const art=await bitmap(base);
      const canvas=new OffscreenCanvas(art.width,art.height);
      const ctx=canvas.getContext('2d',{willReadFrequently:true});
      ctx.drawImage(art,0,0);
      art.close();
      ctx.imageSmoothingQuality='high';
      const original=ctx.getImageData(0,0,canvas.width,canvas.height);
      cleanSky(original);
      let matte;
      if(!snow&&palette) {
        const mask=await bitmap('island-matte');
        ctx.clearRect(0,0,canvas.width,canvas.height);
        ctx.drawImage(mask,0,0,canvas.width,canvas.height);
        mask.close();
        matte=alphaChannel(ctx.getImageData(0,0,canvas.width,canvas.height).data);
      }
      cached={base,canvas,ctx,original,matte};
    }
    const {canvas,ctx,original}=cached;
    if(!snow&&palette&&cached.study!==study) {
      const background=await bitmap('kame-'+study);
      ctx.drawImage(background,0,0,canvas.width,canvas.height);
      cached.painting?.close();
      cached.painting=background;
      cached.output??=new OffscreenCanvas(background.width,background.height);
      cached.sky=ctx.getImageData(0,0,canvas.width,canvas.height).data;
      cached.study=study;
    }
    // Refill a single working buffer rather than allocating a new frame
    // for every settled Showcase selection.
    const img=cached.frame??=new ImageData(canvas.width,canvas.height);
    img.data.set(original.data);
    if(snow)snowSky(img,palette,cached.weights??=snowWeights(original));
    else {
      if(palette) cached.masks??=islandMasks(original.data,img.width,img.height);
      grade(img.data,img.width,img.height,palette,cached.matte,cached.sky,cached.masks);
    }
    ctx.putImageData(img,0,0);
    // Only grade the original foreground at its own resolution. Composite
    // it over the native sky so swipes avoid a 2.4x larger pixel loop.
    const output=cached.output||canvas;
    if(cached.painting){
      const out=output.getContext('2d',{willReadFrequently:true});
      out.drawImage(cached.painting,0,0);
      out.imageSmoothingQuality='high';
      out.drawImage(canvas,0,0,output.width,output.height);
    }
    if(!snow)islandLight(output.getContext('2d'));
    const blob=await output.convertToBlob({type:encoding,quality:.99});
    self.postMessage({id,blob});
  } catch(_) { self.postMessage({id,needsCanvas:true,study}); }
};
