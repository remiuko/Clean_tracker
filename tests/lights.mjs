import assert from 'node:assert/strict';
import {panelLights} from '../js/screens/showcase/panel-lights.js';

const width=300,height=200;
function analyse(fn,rect={left:0,top:0,width,height}){
  const pixels=new Uint8ClampedArray(width*height*4);
  for(let y=0;y<height;y++)for(let x=0;x<width;x++)
    pixels.set([...fn(x,y),255],4*(y*width+x));
  return panelLights(pixels,width,height,rect);
}
const white=[255,255,255],black=[0,0,0];
assert.deepEqual(analyse(()=>white),[]);
assert.deepEqual(analyse((x,y)=>x<150?white:black),[]);
assert.deepEqual(analyse((x,y)=>Math.abs(x-150)<25&&Math.abs(y-100)<25?white:black),[]);
const scene=(x,y)=>{
  const a=Math.exp(-((x-75)**2+(y-100)**2)/200);
  const b=Math.exp(-((x-225)**2+(y-80)**2)/180);
  return [255*a+50*b,158*a+190*b,42*a+255*b];
};
const lights=analyse(scene).sort((a,b)=>a.x-b.x);
assert.equal(lights.length,2);
assert.ok(Math.abs(lights[0].x-.25)<.025&&Math.abs(lights[1].x-.75)<.025);
assert.equal(lights[0].rgb[0],255);
assert.equal(lights[1].rgb[2],255);
const cropped=analyse(scene,{left:155,top:20,width:140,height:160});
assert.equal(cropped.length,1);
assert.ok(Math.abs(cropped[0].x-.75)<.025);
