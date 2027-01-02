import assert from 'node:assert/strict';
import {atmosphere} from '../js/screens/showcase/atmosphere.js';

function scene(rgb,cues={}){
  const data=new Uint8ClampedArray(10*10*4);
  for(let i=0;i<100;i++)data.set([...rgb,255],4*i);
  // The border must have no influence on the result.
  for(let i=0;i<10;i++)data.set([255,0,0,255],4*i);
  return atmosphere(data,10,{left:0,top:1,width:10,height:9},
    {cues:{glow:0,accent:0,band:0,...cues}});
}
const grey=scene([128,128,128]);
assert.equal(grey.tpl,7);
assert.equal(grey.light,50);
assert.equal(scene([28,35,60],{glow:.8}).tpl,8);
assert.equal(scene([128,38,22]).tpl,11);
assert.equal(scene([28,80,165]).tpl,26);
assert.equal(scene([218,123,182],{band:.9}).tpl,5);
assert.ok(scene([255,255,255]).d>scene([0,0,0]).d);
