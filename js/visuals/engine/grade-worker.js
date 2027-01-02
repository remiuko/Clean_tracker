/* Recolours a painting with the Showcase palette, away from the page.
   The visual's own grade.js sets gradeAt(u,v,l), which returns how strongly to recolour each point. */
importScripts('colour.js?v='+new URL(location.href).searchParams.get('v'));
const root=new URL('../../../',location.href);
let gradeAt,loaded='';
function grade(image,palette){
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
      const {strength,glow}=gradeAt(u,v,l);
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
  const response=await fetch(new URL(file,root));
  if(!response.ok) throw Error('Missing painting');
  return createImageBitmap(await response.blob());
}
let cached;
self.onmessage=async ({data:{id,file,grade:script,palette,frame,encoding}})=>{
  try{
    if(script!==loaded){importScripts(new URL(script,root));loaded=script}
  }catch(_){self.postMessage({id});return}
  if(frame){
    if(palette) grade(frame,palette);
    self.postMessage({id,frame},[frame.data.buffer]); return;
  }
  try{
    if(typeof OffscreenCanvas==='undefined'||typeof createImageBitmap==='undefined'){
      self.postMessage({id,needsCanvas:true,layers:[file]}); return;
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
    if(palette) grade(img,palette);
    ctx.putImageData(img,0,0);
    const blob=await canvas.convertToBlob({type:encoding,quality:.94});
    self.postMessage({id,blob});
  }catch(_){ self.postMessage({id,needsCanvas:true,layers:[file]}); }
};
