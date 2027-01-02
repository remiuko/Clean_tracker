import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const read=name=>readFileSync(new URL('../js/visuals/'+name,import.meta.url),'utf8');
const source=read('engine/colour.js')+read('island/worker.js');
const soften=runInNewContext(source+'\nsoftenNimbus',{self:{},importScripts(){},URL,location:{href:'https://example.test/worker.js?v=1'}});
for(const [w,h] of [[1672,941],[2576,1449]]){
  const data=new Uint8ClampedArray(w*h*4).fill(100);
  const at=(x,y)=>4*(Math.round(y*h/941)*w+Math.round(x*w/1672));
  const rim=at(1060,462), hair=at(1055,440), fold=at(1050,501);
  data.fill(230,rim,rim+4);
  data.fill(16,hair,hair+3);
  data.fill(80,fold,fold+3);
  soften(data,w,h);
  const fringe=data[rim-4*Math.round(2*w/1672)];
  assert.ok(fringe>100 && fringe<data[rim] && data[rim]>190);
  assert.equal(data[rim+3],230);
  assert.equal(data[hair],16);
  assert.equal(data[fold],80);
}
