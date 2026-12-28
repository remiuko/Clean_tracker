// Look for compact light sources with a luminous core and a softer surround.
// The coordinates are in the original image, including any trimmed margins.
export function panelLights(data,w,h,rect){
  const {left,top,width,height}=rect;
  const side=Math.min(width,height);
  if(side<32)return [];
  const field=new Float32Array(w*h);
  for(let y=top;y<top+height;y++)for(let x=left;x<left+width;x++){
    const i=y*w+x,p=i*4,r=data[p],g=data[p+1],b=data[p+2];
    field[i]=(.48*Math.max(r,g,b)+.52*(.213*r+.715*g+.072*b))*data[p+3]/65025;
  }
  const candidates=[];
  // Scan local maxima at two scales. Reject one-sided edges, flat whites,
  // isolated noise and text without a surrounding pool of light.
  for(const scale of [.034,.085]){
    const radius=Math.max(3,Math.round(side*scale)),margin=radius*2;
    const step=Math.max(1,Math.floor(radius/4));
    const ring=f=>Array.from({length:16},(_,k)=>{
      const angle=k*Math.PI/8;
      return Math.round(Math.sin(angle)*radius*f)*w+Math.round(Math.cos(angle)*radius*f);
    });
    const inner=ring(.35),mid=ring(.85),outer=ring(2);
    for(let y=top+margin;y<top+height-margin;y+=step){
      for(let x=left+margin;x<left+width-margin;x+=step){
        const i=y*w+x,peak=field[i];
        if(peak<.61)continue;
        let soft=0,core=0,halo=0,base=0,fall=0,red=0,green=0,blue=0,weight=0;
        for(let k=0;k<16;k++){
          const inside=field[i+inner[k]],around=field[i+mid[k]],edge=field[i+outer[k]];
          core+=inside;halo+=around;base+=edge;
          if(around>edge+.05&&around<peak-.05)soft++;
          if(peak-edge>.17&&inside>edge+.08)fall++;
          for(const offset of [inner[k],mid[k]]){
            const p=(i+offset)*4,r=data[p],g=data[p+1],b=data[p+2];
            const t=field[i+offset]*(.08+(Math.max(r,g,b)-Math.min(r,g,b))/255);
            red+=r*t;green+=g*t;blue+=b*t;weight+=t;
          }
        }
        core/=16;halo/=16;base/=16;
        // A clipped sun can sit within an already bright sky. A nearly
        // white core still needs a graded surround, not a hard boundary.
        const sun=peak>.975&&core>.94&&halo>.72;
        if(soft<5||fall<(sun?7:11)||peak-base<(sun ? .14:.25)||core<peak*.62||
           halo-base<.065||peak-halo<(sun ? .035:.07))continue;
        const score=(peak-base)*.45+(halo-base)*.3+core*.15+fall/160+(sun ? .18:0);
        if(!weight||score<.475)continue;
        const max=Math.max(red,green,blue);
        const rgb=[red,green,blue].map(v=>Math.round(255*(v/max*.86+.14)));
        candidates.push({x,y,radius,score,rgb});
      }
    }
  }
  const selected=[];
  for(const c of candidates.sort((a,b)=>b.score-a.score)){
    if(c.score<candidates[0].score*.62)break;
    if(selected.some(p=>Math.hypot(p.x-c.x,p.y-c.y)<Math.max(side*.16,2.5*Math.max(c.radius,p.radius))))continue;
    selected.push(c);
    if(selected.length===3)break;
  }
  return selected.map(({x,y,radius,score,rgb})=>({
    x:(x+.5)/w,y:(y+.5)/h,r:radius/side,power:Math.round(score*100),rgb
  }));
}
