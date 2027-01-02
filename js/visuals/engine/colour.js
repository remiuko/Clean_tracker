/* Colour helpers for the landscape workers. */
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
