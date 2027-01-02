import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {snapshot} from '../js/screens/title-graph/title-graph.js';
globalThis.autoType=()=> 'Manhwa';
globalThis.revs=m=>m.reviews;
globalThis.GS=()=>['Drama'];
globalThis.avg=()=>7;
const [row]=snapshot([{title:'A',al:'12',status:'Backlog',reviews:[{good:['Art'],text:'private'}],cover:'private'}]);
assert.deepEqual(row,{title:'A',al:12,type:'Manhwa',backlog:true,genres:['Drama'],score:7,good:['Art'],bad:[]});
const data=JSON.parse(readFileSync(new URL('../assets/title-links.json',import.meta.url)));
const byId=new Map(data.map(r=>[r[0],r]));
for(const [id,,,,links] of data)for(const [other,why] of links){
  assert(why&&byId.get(other)[4].some(r=>r[0]===id));
}
assert(byId.get(172750)[4].some(([id,r])=>id===174691&&r.includes('Shared universe')));
