import {fingerprint,width,height} from './visual-dna.js?v=230';
const ctx=new OffscreenCanvas(width,height).getContext('2d',{willReadFrequently:true});
self.onmessage=async({data})=>{
  let bitmap;
  try{
    bitmap=await createImageBitmap(await (await fetch(data)).blob());
    ctx.clearRect(0,0,width,height);
    ctx.drawImage(bitmap,0,0,width,height);
    self.postMessage(fingerprint(ctx.getImageData(0,0,width,height).data));
  }catch{self.postMessage(null)}
  finally{bitmap?.close()}
};
