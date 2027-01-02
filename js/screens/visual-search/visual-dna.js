// Compare the whole cover at a fixed scale, independent of card cropping.
export const width=36,height=48;
const count=width*height;
export function fingerprint(pixels){
  const cells=new Float32Array(48),edges=new Float32Array(48);
  const hues=new Float32Array(15),tones=new Float32Array(8);
  const row=new Float32Array(width),buckets=new Map();
  let mean=0,squares=0;
  for(let n=0;n<count;n++){
    const x=n%width,y=Math.floor(n/width),cell=Math.floor(y/6)*6+Math.floor(x/6);
    const p=n*4,a=pixels[p+3]/255;
    const r=pixels[p]*a/255,g=pixels[p+1]*a/255,b=pixels[p+2]*a/255;
    const l=.213*r+.715*g+.072*b;
    const edge=Math.max(x?Math.abs(l-row[x-1]):0,y?Math.abs(l-row[x]):0);
    row[x]=l;mean+=l/count;squares+=l*l/count;
    cells[cell]+=l/36;edges[cell]+=Math.min(1,edge*4)/36;
    tones[Math.min(7,Math.floor(l*8))]+=1/count;
    // Split hue between neighbours so reds straddling zero remain close.
    const hi=Math.max(r,g,b),c=hi-Math.min(r,g,b);
    const weight=Math.min(1,c*3);
    if(c){
      const angle=((hi===r?(g-b)/c:hi===g?2+(b-r)/c:4+(r-g)/c)+6)*2%12;
      const k=Math.floor(angle);
      hues[k]+=weight*(1-angle+k)/count;
      hues[(k+1)%12]+=weight*(angle-k)/count;
    }
    hues[l<.25?12:l<.75?13:14]+=(1-weight)/count;
    const key=(r*7|0)*64+(g*7|0)*8+(b*7|0);
    const bin=buckets.get(key)||[0,0,0,0];
    bin[0]+=r;bin[1]+=g;bin[2]+=b;bin[3]++;buckets.set(key,bin);
  }
  const colours=[...buckets.values()].sort((a,b)=>b[3]-a[3]).slice(0,5)
    .map(bin=>'#'+bin.slice(0,3).map(v=>Math.round(255*v/bin[3]).toString(16).padStart(2,'0')).join(''));
  const deviation=Math.max(.12,Math.sqrt(Math.max(0,squares-mean*mean)));
  return {colours,hues,tones,edges,layout:cells.map(v=>(v-mean)/deviation)};
}

function overlap(a,b){
  return a.reduce((s,v,i)=>s+Math.sqrt(v*b[i]),0);
}
function proximity(a,b,scale){
  const diff=a.reduce((s,v,i)=>s+Math.abs(v-b[i]),0)/a.length;
  return Math.exp(-diff*scale);
}
export function compare(a,b){
  const colour=.8*overlap(a.hues,b.hues)+.2*overlap(a.tones,b.tones);
  const composition=.7*proximity(a.layout,b.layout,1.25)+.3*proximity(a.edges,b.edges,5);
  return {colour,composition,overall:.55*colour+.45*composition};
}
