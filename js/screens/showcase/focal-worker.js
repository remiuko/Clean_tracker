import {panelLights} from './panel-lights.js?v=230';
import {atmosphere} from './atmosphere.js?v=230';
// Shared with the dashboard on the same GitHub Pages origin.
import {analyse,preferences} from '../../../../Colour-extraction-test/focal_palette.js?v=10';
import {makeTheme} from '../../../../Colour-extraction-test/theme.js?v=12';

self.onmessage=async({data:{src,pixels,w,h,settings}})=>{
  try{
    if(src){
      if(!self.OffscreenCanvas||!self.createImageBitmap) return self.postMessage({sample:true});
      let bitmap;
      try{
        bitmap=await createImageBitmap(await (await fetch(src)).blob());
        const ratio=Math.min(1,420/Math.max(bitmap.width,bitmap.height));
        w=Math.max(1,Math.round(bitmap.width*ratio));
        h=Math.max(1,Math.round(bitmap.height*ratio));
        const ctx=new OffscreenCanvas(w,h).getContext('2d');
        ctx.drawImage(bitmap,0,0,w,h);
        pixels=ctx.getImageData(0,0,w,h).data;
      }catch{return self.postMessage({sample:true})}
      finally{bitmap?.close()}
    }
    const {adaptive,weights,updates}=settings;
    const preference=updates.length?preferences(updates.map(update=>({update}))):null;
    const {palette,decision,rect}=analyse(pixels,w,h,{adaptive,weights,preference});
    const {roles,generated}=makeTheme(palette.slice(0,8));
    self.postMessage({roles,generated,lights:panelLights(pixels,w,h,rect),scene:atmosphere(pixels,w,rect,decision),profile:decision.profile,personal:!!preference,adaptive});
  }catch{self.postMessage({error:true})}
};
