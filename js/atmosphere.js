// Measure only the artwork Focal kept after trimming margins. All values
// are derived from the same small worker buffer used to choose colours.
export function atmosphere(pixels,w,rect,decision){
  const {left,top,width,height}=rect;
  let mass=0,sum=0,squares=0,colour=0,temp=0,edges=0,quiet=0,vivid=0;
  const row=new Float32Array(width);
  for(let y=top;y<top+height;y++){
    let prev=0;
    for(let x=0;x<width;x++){
      const p=4*(y*w+left+x),a=pixels[p+3]/255;
      const r=pixels[p]/255,g=pixels[p+1]/255,b=pixels[p+2]/255;
      const l=.213*r+.715*g+.072*b,c=Math.max(r,g,b)-Math.min(r,g,b);
      const delta=Math.max(x?Math.abs(l-prev):0,y>top?Math.abs(l-row[x]):0);
      row[x]=prev=l;
      mass+=a;sum+=l*a;squares+=l*l*a;
      temp+=(r-b)*a;colour+=c*a;
      if(c>.28)vivid+=a;
      edges+=a*Math.min(1,delta*5);
      if(delta<.025)quiet+=a;
    }
  }
  mass=mass||1;
  const clamp=x=>Math.min(1,Math.max(0,x));
  const light=sum/mass,contrast=clamp(Math.sqrt(Math.max(0,squares/mass-light*light))*3);
  const warmth=temp/(colour||1),energy=clamp(edges/mass*1.5+.35*(1-quiet/mass));
  const {band,glow,accent}=decision.cues;
  const focus=Math.max(glow,accent);
  const neutral=colour/mass<.035&&vivid/mass<.0008;
  // Template IDs correspond to the existing effect picker.
  let tpl,reason;
  if(neutral){tpl=19;reason='Monochrome tones'}
  else if(band>.3&&band>=focus*.85){tpl=21;reason='Horizontal light band'}
  else if(light<.44&&focus>.25){tpl=12;reason='Isolated light on dark tones'}
  else if(warmth>.42&&light<.48){tpl=11;reason='Deep warm tones'}
  else if(warmth<-.32){tpl=18;reason='Cool colour range'}
  else if(light>.68||decision.profile==='uniform'){tpl=22;reason='Soft, even light'}
  else if(energy>.55){tpl=20;reason='Fine detail and contrast'}
  else{tpl=17;reason='Layered colour fields'}
  const s=Math.round((neutral?14:23)+energy*(neutral?13:37)+focus*8);
  const i=Math.round(27+contrast*28+focus*16+energy*10);
  const d=Math.round(5+light*28+(1-contrast)*6);
  return {tpl,reason,s,i,d,light:Math.round(light*100),contrast:Math.round(contrast*100)};
}
