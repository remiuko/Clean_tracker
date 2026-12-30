/* Manhwa shelf - Effect sliders, Animate setting, live WebGL sky */
/* FX: per-effect sliders (speed, intensity, backdrop dim), the Animate setting, and a live WebGL sky */
const FX=(() => {
  const KEY='shelf.fx.v1',DEF={ s: 50,i: 50,d: 0 },NAMES={ 20:'Fluid',26:'Starwater',27:'Embers',28:'Caustics',29:'Eclipse',13: 'Signature Flow',5: 'Sky',6: 'Rain',7: 'Topology',8: 'Halo Ring',14: 'Warp',11: 'Lava flow',16:'Island',23:'Shrine Bay',24:'Sky Arch',25:'Lantern Ridge',30:'Bamboo Rain',31:'Conservatory',32:'Tide Pool',33:'Astral Blade',34:'Sculpture Dunes',35:'Ice Vault',36:'Spirit Archive',37:'Obsidian Glass' },
    INT={ 20:'Relief',26:'Ripple shimmer',27:'Ember density',28:'Web contrast',29:'Corona glow',13: 'Ribbon count',5: 'Cloud cover & shear',6: 'Rain density',7: 'Line density',8: 'Glow strength',14: 'Star density',11: 'Cell density',16:'Shimmer',23:'Water shimmer',24:'Arch glow',25:'Aurora & glow',30:'Lantern & mist',31:'Candle & stars',32:'Pool shimmer',33:'Moon & wind',34:'Crest glow',35:'Ice glow',36:'Stars & lantern',37:'Rim glow' },
    SPD={ 20:'Flow speed',26:'Ripple speed',27:'Drift speed',28:'Flow speed',29:'Corona speed',13: 'Flow speed',5: 'Wind speed',6: 'Rain speed',7: 'Flow speed',8: 'Swirl speed',14: 'Warp speed',11: 'Wave speed',16:'Ripple speed',23:'Ripple speed',24:'Drift speed',25:'Twinkle speed',30:'Mist drift',31:'Twinkle speed',32:'Ripple speed',33:'Wind drift',34:'Light drift',35:'Shimmer speed',36:'Twinkle speed',37:'Rim drift' },
    root=document.documentElement,mq=window.matchMedia? matchMedia('(prefers-reduced-motion:reduce)'):null;
  const rd=(k,d) => { try { const v=localStorage.getItem(k); return v==null? d:v } catch(_) { return d } };
  let vals={}; try { vals=JSON.parse(rd(KEY,'{}'))||{} } catch(_) { vals={} }
  const tpl=() => (typeof SCP!=='undefined'&&SCP.tpl)||13;
  const cur=() => scAtmos.scene||Object.assign({},DEF,vals[tpl()]||{});
  // Read the preference once per change. Polling matches during a viewport resize
  // can consume a pending media-query notification before the effects update.
  let reduceMotion=!!mq?.matches;
  const reduced=() => reduceMotion,animOn=() => { const v=rd('shelf.ui.anim',null); return v==='on'||(v===null&&!reduced()) };  /* an explicit choice wins over the device's Reduce Motion; with no choice, Reduce Motion keeps it still */
  const save=() => { try { localStorage.setItem(KEY,JSON.stringify(vals)) } catch(_) { } };

  /* ---- CSS side: dim, intensity filter, drift speed, animate on/off ---- */
  function applyCss() {
    const v=cur(),k=v.i/50,m=v.s/50,set=(n,x) => root.style.setProperty(n,x);
    set('--fx-dim',(v.d/100*.75).toFixed(3));
    set('--fx-filter',Math.abs(k-1)<.01? 'none':`saturate(${(.4+.6*k).toFixed(3)}) contrast(${(.85+.15*k).toFixed(3)})`);
    set('--fx-dur',m>0? (33/m).toFixed(2)+'s':'1s');
    set('--fx-play',m>0? 'running':'paused');
    root.classList.toggle('fx-anim',animOn())
  }

  /* ---- live sky (WebGL), adapted from the reference: real time input, low-res render, gentle drift ---- */
  const VS='attribute vec2 aPos;void main(){gl_Position=vec4(aPos,0.0,1.0);}';
  // Stable interleaved dithering below one 8-bit step. Apply after
  // dimming so dark gradients retain their tonal transitions.
  const finish=`
vec3 fin(vec3 c,vec2 fc){
 float d=fract(52.9829189*fract(dot(fc,vec2(.06711056,.00583715))))-.5;
 // Roll off intense highlights together to retain hue across bright folds.
 c=max(c,vec3(0.0));
 float peak=max(c.r,max(c.g,c.b));
 float excess=max(peak-.8,0.0);
 float shoulder=excess/(1.0+5.0*excess);
 c*=1.0-(excess-shoulder)/max(peak,.001);
 return clamp(c*(1.0-uDim)+d/255.0,0.0,1.0);
}`;
  const skyBase=`precision highp float;
uniform vec2 uRes;uniform float uTime;uniform float uWindOffset;uniform float uIntensity;uniform float uDim;
uniform vec3 uZenith;uniform vec3 uMid;uniform vec3 uCloudLit;uniform vec3 uSun;uniform vec3 uHorizon;
${finish}
const mat2 M2=mat2(1.6,1.2,-1.2,1.6);
vec2 hash2(vec2 p){p=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3)));return -1.0+2.0*fract(sin(p)*43758.5453123);}
float noise2(in vec2 p){const float K1=0.366025404;const float K2=0.211324865;
 vec2 i=floor(p+(p.x+p.y)*K1);vec2 a=p-i+(i.x+i.y)*K2;vec2 o=(a.x>a.y)?vec2(1.0,0.0):vec2(0.0,1.0);
 vec2 b=a-o+K2;vec2 c=a-1.0+2.0*K2;vec3 h=max(0.5-vec3(dot(a,a),dot(b,b),dot(c,c)),0.0);
 vec3 n=h*h*h*h*vec3(dot(a,hash2(i+0.0)),dot(b,hash2(i+o)),dot(c,hash2(i+1.0)));return dot(n,vec3(70.0));}
float fbm2(vec2 n){float total=0.0,amplitude=0.1;for(int i=0;i<7;i++){total+=noise2(n)*amplitude;n=M2*n;amplitude*=0.4;}return total;}
float hashS(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
vec2 wd(float a){return vec2(cos(a),sin(a));}
vec2 strch(vec2 p,vec2 d,float k){vec2 n=vec2(-d.y,d.x);return d*(dot(p,d)*k)+n*dot(p,n);}
/* round, soft stars: many faint and few bright, blue-white to orange, with scintillation that grows toward the horizon */
vec3 starL(vec2 g,float dens,float sz,float b0,float b1,float alt,float tm,float pxc,float spk){
 vec2 id=floor(g),f=fract(g)-0.5;
 float h=hashS(id);if(h>dens)return vec3(0.0);
 float h2=hashS(id+17.3),h3=hashS(id+41.7),h4=hashS(id+7.1),t=hashS(id+93.9);
 vec2 d=f-(vec2(h2,h3)-0.5)*0.55;
 float mag=h4*h4*h4;float b=mix(b0,b1,mag);
 float sg=max(sz*(0.8+0.6*mag),0.85*pxc);float r2=dot(d,d);
 float core=exp(-r2/(2.0*sg*sg));
 vec3 tc=t<0.28? mix(vec3(0.72,0.82,1.0),vec3(1.0),t/0.28):(t<0.8? mix(vec3(1.0),vec3(1.0,0.93,0.8),(t-0.28)/0.52):mix(vec3(1.0,0.93,0.8),vec3(1.0,0.74,0.52),(t-0.8)/0.2));
 float warm=smoothstep(0.5,1.0,t),low=1.0-smoothstep(0.0,0.65,alt),ph=h*311.0;
 float amp=(0.18+0.5*low)*(0.4+0.6*mag);
 float tw=1.0+amp*(0.6*sin(tm*3.1+ph)+0.4*sin(tm*7.3+ph*1.7)*sin(tm*1.3+ph*0.6));
 float ca=(0.08+0.35*low)*(1.0-0.75*warm)*(0.4+0.6*mag);                 /* warm stars lack the cool colour flashes */
 vec3 fl=1.0+ca*vec3(sin(tm*5.1+ph*2.3),sin(tm*5.1+ph*2.3+2.1),sin(tm*5.1+ph*2.3+4.2));
 return tc*fl*b*core*max(tw,0.2);
}
`;
  const FS=skyBase+`void main(){
 vec2 p=gl_FragCoord.xy/uRes.xy;float asp=uRes.x/uRes.y;vec2 uv0=p*vec2(asp,1.0);
 /* uTime already runs at the Speed slider's pace. Real clouds are carried by the wind at their own height:
    low = slow, main deck = medium, high = fastest; the wind also veers with height (shear), and Intensity strengthens that shear */
 float tt=uTime-7.5;float I=clamp(uIntensity,0.0,2.0);float ob=clamp(uDim/0.75,0.0,1.0);
 float shear=0.12+0.30*I;
 vec2 wLow=wd(0.10)*0.55,wMid=wd(0.10+shear),dH=wd(0.10+2.0*shear),wHi=dH*1.8;
 vec2 drift=vec2(tt+uWindOffset,tt)*0.0147;
 float k0=0.0147;vec2 aM=wMid*drift;
 float e0=0.6;float evo=e0+tt*0.0045*(0.6+0.4*I);  /* slow growth and decay, far slower than the wind */
 vec2 rise=vec2(0.0,0.5)*tt*k0*(0.6+0.4*I);        /* billows climb faster than they spread */
 float cs=1.1;
 float q=fbm2(uv0*cs*0.5-aM*0.5);
 // Ridge and billow layers use identical coordinates. Sample each octave once.
 vec2 st0=uv0*cs-q+e0-aM,uv=st0;
 // Fade subpixel cloud detail as the buffer shrinks to avoid sparkling edges.
 float detail=smoothstep(360.0,1260.0,uRes.y);
 float r=0.0,f=0.0,f4=0.0,rw=0.8,w=0.7;
 for(int i=0;i<8;i++){
   float n=noise2(uv)*(i>=6?detail:1.0);r+=rw*abs(n);f+=w*n;
   if(i==3)f4=f;
   uv=M2*uv+evo;rw*=0.7;w*=0.6;
 }
 vec2 sp=vec2(0.28*min(asp,1.4)/asp,0.2);float sd=length((p-sp)*vec2(asp,1.0));
 vec2 ld=sp*vec2(asp,1.0)-uv0;ld=ld/max(length(ld),0.001);          /* direction toward the sun */

 float f4s=0.0;uv=st0+ld*0.07*cs;w=0.7;                             /* same cloud body, sampled a step toward the sun */
 for(int i=0;i<4;i++){f4s+=w*noise2(uv);uv=M2*uv+evo;w*=0.6;}
 f*=r+f;
 float c=0.0;float t2=evo*2.0;uv=(uv0-mix(wLow,wMid,0.6)*drift-rise)*cs*2.0-q+e0*2.0;w=0.4;
 for(int i=0;i<7;i++){c+=w*noise2(uv)*(i>=5?detail:1.0);uv=M2*uv+t2;w*=0.6;}
 float c1=0.0;float t3=evo*3.0;float kst=clamp(1.0-0.38*I,0.3,1.0);
 uv=strch(uv0-wHi*drift,dH,kst)*cs*3.0-q+e0*3.0;w=0.4;   /* high wisps: fastest, stretched along the wind by shear */
 for(int i=0;i<7;i++){c1+=abs(w*noise2(uv))*(i>=5?detail:1.0);uv=M2*uv+t3;w*=0.6;}
 c+=c1;
 float cover=-0.12+(uIntensity-1.0)*0.2+0.04*sin(tt*0.011+1.0);  /* cover breathes as cloud forms and dissipates */
 f=cover+8.0*f*r;
 float a=clamp(f+c,0.0,1.0);
 vec3 sky=mix(uHorizon,uMid,smoothstep(0.0,0.55,p.y));sky=mix(sky,uZenith,smoothstep(0.5,1.0,p.y));
 sky=mix(sky,sky*sky,0.35);                                          /* a deeper sky so the clouds read against it */
 float sunV=(1.0-0.8*a)*(1.0-0.5*ob);                                /* clouds pass in front of the sun; thicker cover (dim) mutes it */
 sky+=mix(uSun,uHorizon,0.2)*(0.55*exp(-sd*3.0)+0.25*exp(-sd*9.0))*sunV;
 float lit=clamp(0.55+1.5*(f4-f4s),0.0,1.0);                          /* sun-facing side of each billow is bright, the far side shaded */
 vec3 litC=mix(vec3(0.97,0.955,0.93),mix(uCloudLit,uSun,0.4),0.16);   /* mostly white, only a hint of palette */
 litC=mix(litC,uSun*1.1+0.2,0.32*exp(-sd*2.2));                      /* warm tint only close to the sun */
 vec3 mz=mix(uZenith,uMid,0.6);float g=dot(mz,vec3(0.3,0.59,0.11));
 vec3 shC=mix(vec3(g)*vec3(0.88,0.93,1.03)+0.17,mz,0.42);            /* cool grey-blue shadows with a touch of palette */
 float lt=smoothstep(0.02,1.0,clamp(0.22+0.38*lit+0.68*c,0.0,1.0))*(1.0-0.3*ob);
 lt*=1.0-0.2*a*(1.0-lit);                                           /* thick cores keep darker undersides */
 vec3 cloudcol=mix(shC,litC,lt);
 float hz=1.0-smoothstep(0.0,0.45,p.y);                              /* distance: low clouds melt into the horizon haze */
 cloudcol=mix(cloudcol,mix(uHorizon,vec3(1.0),0.35),hz*0.4);
 vec3 res=mix(sky,clamp(0.18*sky+cloudcol,0.0,1.0),a*(1.0-0.2*hz));
 res+=mix(uSun,vec3(1.0),0.4)*exp(-sd*5.0)*a*(1.0-a)*1.7*(1.0-0.5*ob);  /* silver lining where thin cloud crosses the sun */
 res=mix(res,vec3(1.0,0.97,0.88),(1.0-smoothstep(0.02,0.03,sd))*(1.0-0.9*a)*(1.0-0.4*ob));
 float lumS=dot(sky,vec3(0.3,0.59,0.11));                              /* stars wash out against a bright sky, behind cloud, and in the sun's glare */
 float vis=mix(0.4,1.0,1.0-smoothstep(0.28,0.7,lumS))*(1.0-a)*smoothstep(0.05,0.5,sd)*(0.4+0.6*smoothstep(0.0,0.6,p.y));
 vec2 sgp=p*vec2(asp,1.0);
 vec3 st=starL(sgp*46.0,0.07,0.045,0.2,0.8,p.y,uTime,46.0/uRes.y,0.0)+starL(sgp*17.0,0.10,0.032,0.7,1.4,p.y,uTime,17.0/uRes.y,0.0);
 res+=st*vis*0.9;
 // A broad aureole behind the cloud bank and a narrow sun-facing rim.
 res+=uSun*(.18*exp(-sd*8.0)*sunV+.24*lit*a*(1.0-a));
 gl_FragColor=vec4(fin(res,gl_FragCoord.xy),1.0);}`;
  const COMMON=`precision highp float;
uniform vec2 uRes;uniform float uTime;uniform float uIntensity;uniform float uDim;
uniform vec3 uZenith;uniform vec3 uMid;uniform vec3 uCloudLit;uniform vec3 uSun;uniform vec3 uHorizon;
const mat2 RM=mat2(1.6,1.2,-1.2,1.6);
float h21(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
vec2 h22(vec2 p){return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(h21(i),h21(i+vec2(1.0,0.0)),f.x),mix(h21(i+vec2(0.0,1.0)),h21(i+vec2(1.0,1.0)),f.x),f.y);}
float fbm(vec2 p){float a=0.5,s=0.0;for(int i=0;i<5;i++){s+=a*vn(p);p=RM*p;a*=0.5;}return s;}
${finish}
`;


  // Wallpaper collection. Work in height units to keep geometry undistorted.
  // One fullscreen pass per scene, sharing the existing clock and colour fade.
  const studio=COMMON+`
float bell(float x){return exp(-x*x);}
mat2 turn(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
vec3 tint(float f){return mix(uZenith,uMid,clamp(f,0.,1.));}
vec3 ground(){return .45*uHorizon+.08*uZenith;}
void main(){
 vec2 uv=gl_FragCoord.xy/uRes;
 vec2 p=(uv-.5)*vec2(uRes.x/uRes.y,1.);
 float t=uTime*.21;
 float k=uIntensity;
 float px=1.4/uRes.y;
 vec3 col=ground();
`;
  const end=`
 gl_FragColor=vec4(fin(col,gl_FragCoord.xy),1.);
}`;

  const fluid=studio+`
 vec2 q=turn(.43)*p*4.;
 float a=q.x+1.45*sin(q.y+t*.63),b=q.y*1.6+sin(a+t*.55);
 float c=a+1.25*sin(b-t*.7);
 vec2 da=vec2(1.,1.45*cos(q.y+t*.63));
 vec2 db=vec2(0.,1.6)+cos(a+t*.55)*da;
 vec2 dc=da+1.25*cos(b-t*.7)*db;
 vec3 n=normalize(vec3((cos(c)*dc+.52*cos(b)*db)*(.3+.54*k),1.));
 vec3 v=reflect(vec3(0.,0.,-1.),n);
 float line=v.y+.36*sin(v.x*3.+t*.3);
 col+=mix(tint(.5+.5*sin(c)),uCloudLit,.5+.5*n.x)*(.54+.37*n.y);
 col+=uSun*(.48*bell((line-.51)*6.)+.56*bell((line-.65)*23.)+.14*bell((line+.68)*8.));
 col+=uCloudLit*.52*pow(1.-n.z,2.);
`+end;

  const starwater=COMMON+`
uniform sampler2D uTex;
uniform float uTexReady;
vec2 droplet(vec2 suv,vec2 c,float t,float period,float delay,float maxR,out float glint){
 vec2 d=(suv-c)*vec2(1.,1.62);
 float r=length(d);
 float age=fract((t+delay)/period)*period;
 float speed=maxR/period;
 float front=age*speed;
 float dist=r-front;
 // Smooth onset, natural radial damping, quiet fade back into mirror stillness
 float life=smoothstep(0.,.14,age)*exp(-age*.36)*(1.-smoothstep(period*.76,period,age));
 // Asymmetric tight capillary wavelet packet: crisp front, delicate trailing rings
 float back=dist<0.?dist*22.:dist*38.;
 float env=exp(-back*back)*life;
 float phase=dist*(168.-age*6.);
 float wave=sin(phase)*env;
 float slope=cos(phase)*env;
 // Thin luminous edge only on the tight tilted crest facing the viewer
 glint=max(0.,slope)*smoothstep(.002,.04,abs(env));
 return (d/max(r,.001))*wave;
}
void main(){
 vec2 uv=gl_FragCoord.xy/uRes.xy;
 float imgAsp=1376./768.;
 float scrAsp=uRes.x/max(1.,uRes.y);
 // Cover-fit cleanly across portrait, tablet, desktop, and ultrawide
 vec2 suv=uv;
 if(scrAsp>imgAsp){
  float s=imgAsp/scrAsp;
  suv.y=(uv.y-.5)*s+.5;
 }else{
  float s=scrAsp/imgAsp;
  suv.x=(uv.x-.5)*s+.5;
 }
 if(uTexReady<.5){
  vec3 fallback=mix(uHorizon*.20,uZenith*.14,uv.y);
  gl_FragColor=vec4(fin(fallback,gl_FragCoord.xy),1.);
  return;
 }
 float t=uTime*.92;
 float k=clamp(uIntensity,0.,2.);
 // Four staggered real-water droplet ripples across the mirror pool (no static baked rings!)
 float g1=0.,g2=0.,g3=0.,g4=0.;
 vec2 disp=vec2(0.);
 disp+=droplet(suv,vec2(.32,.36),t,6.8,0.6,.46,g1);
 disp+=droplet(suv,vec2(.68,.56),t,7.8,3.2,.50,g2);
 disp+=droplet(suv,vec2(.48,.72),t,8.4,5.4,.44,g3);
 disp+=droplet(suv,vec2(.58,.24),t,9.2,1.9,.42,g4);
 float crest=clamp(g1+g2+g3+g4,0.,1.4);
 // Subtle calm surface micro-drift keeps even resting water softly liquid
 vec2 drift=vec2(sin(suv.y*11.+t*.55),cos(suv.x*9.-t*.48))*.00065;
 // True optical refraction bending real stars and Milky Way dust along every passing ring
 vec2 warp=(disp*.0072+drift)*k;
 vec2 sampleUv=clamp(suv+warp,vec2(.001),vec2(.999));
 vec3 raw=texture2D(uTex,sampleUv).rgb;
 // Tiny chromatic sparkle on crisp steep crests for glassy realism
 float edgeDisp=length(disp);
 float rCh=texture2D(uTex,clamp(sampleUv+disp*.0014*k,vec2(.001),vec2(.999))).r;
 float bCh=texture2D(uTex,clamp(sampleUv-disp*.0014*k,vec2(.001),vec2(.999))).b;
 vec3 refracted=mix(raw,vec3(rCh,raw.g,bCh),smoothstep(.04,.35,edgeDisp)*.75);
 float lum=dot(refracted,vec3(.299,.587,.114));
 // Natural gentle twinkling across real pinpoint stars
 vec2 cell=floor(suv*vec2(160.,90.));
 float hs=h21(cell);
 float twWave=.5+.5*sin(t*(2.4+2.2*hs)+hs*62.83);
 float twinkle=smoothstep(.36,.82,lum)*twWave*twWave*(.35+.28*k);
 // Luminance-preserving 5-role Showcase palette grading keeping deep night water black-glass crisp
 vec3 deepWater=mix(uHorizon*.15,uZenith*.13,.5);
 vec3 skyMid=mix(uZenith*.60,uMid*.92,.58);
 vec3 nebulaHi=mix(uMid,uCloudLit,.62);
 vec3 starHi=mix(uCloudLit,uSun,.68);
 vec3 graded=mix(deepWater,skyMid,smoothstep(.04,.24,lum));
 graded=mix(graded,nebulaHi,smoothstep(.20,.50,lum));
 graded=mix(graded,starHi,smoothstep(.46,.80,lum));
 graded=mix(graded,mix(uSun,vec3(1.),.68),smoothstep(.76,1.,lum));
 vec3 col=mix(graded,refracted,.08);
 // Hairline reflected starlight riding the ripple crests—stronger over the Milky Way, quiet over black water
 vec3 rimHue=mix(uCloudLit,uSun,.58);
 col+=rimHue*crest*(.12+.18*k)*(.32+1.35*smoothstep(.04,.46,lum));
 col+=mix(uCloudLit,vec3(1.),.72)*twinkle*.42;
 // Preserve crisp obsidian water contrast
 col*=mix(.74,1.06,smoothstep(.04,.52,lum));
 gl_FragColor=vec4(fin(col,gl_FragCoord.xy),1.);
}`;
  const embers=COMMON+`
vec3 sparkLayer(vec2 p,float t,float scale,float speed,float density,float sz,float blur){
 vec2 q=p*scale;
 q.y-=t*speed;
 q.x+=sin(q.y*.42+t*.35)*.45;
 vec2 id=floor(q),f=fract(q)-.5;
 float h=h21(id);
 if(h<1.-density)return vec3(0.);
 float h2=h21(id+19.3),h3=h21(id+43.7);
 float sway=.22*sin(t*(1.4+h2*1.8)+h*31.);
 vec2 o=vec2((h2-.5)*.55+sway,(h3-.5)*.55);
 vec2 d=f-o;
 // Slight vertical stretch hints at upward rising speed
 d.y*=.68;
 float r=length(d);
 float heat=clamp(1.-h*.65,0.,1.);
 float pulse=.55+.45*sin(t*(2.8+h3*3.4)+h*91.);
 float core=exp(-r*r/(sz*sz));
 float halo=exp(-r*r/(sz*sz*blur*blur))*.42;
 vec3 c=mix(uMid,uCloudLit,heat);
 c=mix(c,uSun,smoothstep(.35,.95,core)*heat);
 c=mix(c,vec3(1.),smoothstep(.78,.99,core)*.55);
 return c*(core*1.15+halo)*pulse;
}
void main(){
 vec2 uv=gl_FragCoord.xy/uRes.xy;
 vec2 p=(uv-.5)*vec2(uRes.x/max(1.,uRes.y),1.);
 float t=uTime*.78;
 float k=clamp(uIntensity,0.,2.);
 // Smoldering dusk base with gentle rising heat haze
 float haze=fbm(vec2(p.x*1.8+sin(p.y*2.-t*.35)*.25,p.y*2.2-t*.42));
 vec3 col=mix(uHorizon*.22,uZenith*.16,uv.y);
 float warmBed=exp(-uv.y*2.6);
 col+=mix(uZenith,uMid,.55)*warmBed*(.28+.32*haze);
 col+=uCloudLit*smoothstep(.35,.92,haze)*warmBed*.22*(.5+.5*k);
 // Three depth layers of drifting embers
 float dens=clamp(.22+.24*k,.10,.62);
 float fadeY=smoothstep(.0,.12,uv.y)*(1.-smoothstep(.72,1.08,uv.y));
 vec3 sp=vec3(0.);
 sp+=sparkLayer(p+vec2(2.1,0.),t,6.5,1.15,dens*.75,.075,4.2)*.55;
 sp+=sparkLayer(p+vec2(9.4,3.7),t,11.5,1.75,dens,.052,3.4)*.88;
 sp+=sparkLayer(p+vec2(5.2,7.1),t,19.0,2.55,dens*.85,.042,2.8)*1.05;
 col+=sp*mix(.38,1.,fadeY)*(.65+.55*k);
 col*=1.-.28*dot(p,p);
 gl_FragColor=vec4(fin(col,gl_FragCoord.xy),1.);
}`;
  const caustics=COMMON+`
float causticWeb(vec2 uv,float t){
 vec2 p=mod(uv*6.2831853,6.2831853)-250.;
 vec2 i=p;
 float c=1.0;
 float inten=.0048;
 for(int n=0;n<4;n++){
  float tt=t*(1.-(3.2/float(n+1)));
  i=p+vec2(cos(tt-i.x)+sin(tt+i.y),sin(tt-i.y)+cos(tt+i.x));
  float dx=max(abs(sin(i.x+tt)),.0001);
  float dy=max(abs(cos(i.y+tt)),.0001);
  c+=1./max(.0001,length(vec2(p.x*inten/dx,p.y*inten/dy)));
 }
 c/=4.;
 c=1.17-pow(max(0.,c),1.4);
 return clamp(pow(max(0.,abs(c)),8.),0.,1.);
}
void main(){
 vec2 uv=gl_FragCoord.xy/uRes.xy;
 float asp=uRes.x/max(1.,uRes.y);
 vec2 q=vec2(uv.x*asp,uv.y)*.92;
 float t=uTime*.32;
 float k=clamp(uIntensity,0.,2.);
 // Dual-layer optical caustic web with slight chromatic edge split
 float w=causticWeb(q+vec2(.02*t,-.012*t),t);
 float wR=causticWeb(q+vec2(.02*t+.006,-.012*t),t);
 float wB=causticWeb(q+vec2(.02*t-.006,-.012*t),t);
 float w2=causticWeb(q*1.55+vec2(-.018*t,.015*t)+vec2(3.1,1.7),t*.82);
 vec3 waterBase=mix(uHorizon*.28,uZenith*.55,smoothstep(0.,1.,uv.y));
 waterBase=mix(waterBase,uMid*.72,fbm(q*1.4+t*.12)*.42);
 vec3 webHue=mix(uCloudLit,uSun,.52);
 vec3 col=waterBase;
 vec3 dispWeb=vec3(wR,w,wB);
 col+=mix(uMid,uCloudLit,.65)*w2*(.26+.28*k);
 col+=mix(webHue,vec3(1.),.35)*dispWeb*(.45+.58*k);
 // Subtle surface depth falloff keeping edges calm and legible
 col*=mix(.72,1.08,smoothstep(.0,.85,uv.y));
 col*=1.-.22*dot(uv-.5,uv-.5)*2.;
 gl_FragColor=vec4(fin(col,gl_FragCoord.xy),1.);
}`;
  const eclipse=COMMON+`
void main(){
 vec2 uv=gl_FragCoord.xy/uRes.xy;
 float asp=uRes.x/max(1.,uRes.y);
 vec2 p=(uv-.5)*vec2(asp,1.);
 float t=uTime*.35;
 float k=clamp(uIntensity,0.,2.);
 float r=length(p);
 float ang=atan(p.y,p.x+.00001);
 float R=.225;
 // Faint deep-space starfield outside the eclipse corona
 vec2 cell=floor(p*78.);
 float h=h21(cell);
 float st=step(.982,h)*exp(-dot(fract(p*78.)-.5,fract(p*78.)-.5)*18.)*(.5+.5*sin(t*3.+h*88.))*smoothstep(R+.04,R+.26,r);
 // Radial solar wind streamers rotating softly around the eclipsed disc
 vec2 polar=vec2(cos(ang*2.+t*.08),sin(ang*2.+t*.08))*1.45;
 float stream1=fbm(polar+vec2(r*2.8-t*.22,t*.10));
 float stream2=fbm(vec2(cos(ang*4.-t*.11),sin(ang*4.-t*.11))*1.8+r*2.2-t*.16);
 float rays=.55+.45*stream1*1.35+.32*stream2;
 float dr=max(0.,r-R);
 float corona=exp(-dr*(4.2-1.1*min(k,1.4)))*rays;
 float innerRim=exp(-dr*38.);
 // Diamond-ring highlight sweeping gracefully near upper-right rim
 float beadAng=.72+.18*sin(t*.42);
 float da=ang-beadAng;
 float sa=sin(da*.5);
 float arc=exp(-sa*sa*18.);
 float flare=exp(-dr*14.)*arc*(.55+.55*k);
 vec2 bp=p-vec2(cos(beadAng),sin(beadAng))*R;
 float bead=exp(-dot(bp,bp)*950.);
 // Palette-driven corona fading cleanly into obsidian space
 vec3 col=mix(uHorizon*.12,uZenith*.16,.55)+mix(uCloudLit,vec3(1.),.6)*st*.75;
 vec3 corHue=mix(uZenith,uMid,smoothstep(0.,.35,dr));
 corHue=mix(corHue,uCloudLit,clamp(rays*.62,0.,1.));
 col+=corHue*corona*(.68+.52*k);
 col+=mix(uCloudLit,uSun,.68)*(innerRim*(.75+.45*k)+flare*.85);
 col+=mix(uSun,vec3(1.),.72)*bead*1.65;
 // Clean obsidian moon shadow disc with soft anti-aliased silhouette
 float px=1.6/max(1.,uRes.y);
 float disc=1.-smoothstep(R-px,R+px,r);
 vec3 moonBody=uHorizon*.035;
 col=mix(col,moonBody,disc);
 gl_FragColor=vec4(fin(col,gl_FragCoord.xy),1.);
}`;
  const SH={ 20:fluid,26:starwater,27:embers,28:caustics,29:eclipse,5: FS };
  const RATE={ 5: 1.47 };
  const UN=['uAir','uBodies','uLight','uWindOffset','uRes','uTime','uIntensity','uDim','uZenith','uMid','uCloudLit','uSun','uHorizon','uTex','uTexReady'];
  let cv,gl,U,vsh,ok=null,curT=0,progs={},bad={},gone=false,ro,io,host=null,raf=0,last=0,T=0,vis=true,cs=null,tgt=null,origSync=null;
  let starTex=null,starTexReady=false,starTexLoading=false;
  const cc=document.createElement('canvas').getContext('2d');
  const rgb=c => { cc.fillStyle='#000'; cc.fillStyle=c; const h=cc.fillStyle; return [1,3,5].map(i => parseInt(h.substr(i,2),16)/255) };
  const tokens=() => {
    let t=null; try { t=typeof SCP!=='undefined'&&SCP.tok } catch(_) { }
    if(!t) { try { const q=JSON.parse(localStorage.getItem('shelf.sc.last')); if(q&&q.primary) t=scTokens(q) } catch(_) { } }
    return t||null
  };
  const palette=t => { const pr=t['--color-primary'],se=t['--color-secondary'],ac=t['--color-accent'],hi=t['--color-highlight'];
    if(tpl()>=17)return [pr,se,ac,scMix(hi,'#ffffff',.45),t['--bg-base']].map(rgb);
    return [scMix(pr,'#000000',.15),scMix(pr,ac,.4),ac,scMix(hi,'#ffffff',.55),scMix(scMix(pr,ac,.5),se,.2)].map(rgb) };
  function init() {
    if(ok!==null) return ok;
    try {
      cv=document.createElement('canvas'); cv.className='fxcv'; cv.setAttribute('aria-hidden','true');
      gl=cv.getContext('webgl',{ antialias: false,alpha: false,preserveDrawingBuffer: false,powerPreference: 'low-power' });
      if(!gl) throw 0;
      vsh=gl.createShader(gl.VERTEX_SHADER); gl.shaderSource(vsh,VS); gl.compileShader(vsh); if(!gl.getShaderParameter(vsh,gl.COMPILE_STATUS)) throw 0;
      const b=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,b);
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
      cv.addEventListener('webglcontextlost',e => { e.preventDefault(); gone=true; if(cycle){cycle=null;window.skyCycle.unavailable();window.showcaseWeather?.precipitation(0,0)} starTex=null; starTexReady=false; starTexLoading=false; detach(); if(origSync&&window.GLSKY) { GLSKY.sync=origSync; origSync() } });
      ro=new ResizeObserver(() => { fit(); schedule() });
      io=new IntersectionObserver(es => { vis=es[es.length-1].isIntersecting; if(vis) {last=performance.now();schedule()} });
      addEventListener('shelf-motion-activity',()=>{if(!renderActivity.suspended){last=performance.now();schedule()}});
      if(window.GLSKY&&GLSKY.sync) { origSync=GLSKY.sync; GLSKY.sync=function() { } }
      ok=true
    } catch(e) { ok=false }
    return ok
  }
  function ensureStarTex() {
    if(!gl||starTex||starTexLoading) return;
    starTexLoading=true;
    const t=gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D,t);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([4,6,14,255]));
    starTex=t;
    const img=new Image();
    img.onload=() => {
      if(!gl||gone||starTex!==t) return;
      gl.bindTexture(gl.TEXTURE_2D,starTex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
      starTexReady=true;
      starTexLoading=false;
      schedule();
    };
    img.onerror=() => {
      if(starTex===t)starTexLoading=false;
    };
    img.src='assets/starwater.jpg?v=2';
  }
  const pacer=createEffectPacer();
  function fit() {
    if(!host||!cv) return;
    const w=host.clientWidth,h=host.clientHeight; if(!w||!h) return;
    const scale=effectScale(curT,w,h)*pacer.scale;
    const cw=Math.max(2,Math.round(w*scale)),ch=Math.max(2,Math.round(h*scale));
    if(cv.width!==cw||cv.height!==ch) { cv.width=cw; cv.height=ch; gl.viewport(0,0,cw,ch) }
  }
  let windOffset=0,cycle=null;
  function draw(v) {
    if(U.uWindOffset) gl.uniform1f(U.uWindOffset,windOffset);
    gl.uniform2f(U.uRes,cv.width,cv.height); gl.uniform1f(U.uTime,T+7.5);
    gl.uniform1f(U.uIntensity,v.i/50); gl.uniform1f(U.uDim,v.d/100*.75);
    gl.uniform3fv(U.uZenith,cs[0]); gl.uniform3fv(U.uMid,cs[1]); gl.uniform3fv(U.uCloudLit,cs[2]); gl.uniform3fv(U.uSun,cs[3]); gl.uniform3fv(U.uHorizon,cs[4]);
    if(U.uTex) {
      ensureStarTex();
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D,starTex);
      gl.uniform1i(U.uTex,0);
      gl.uniform1f(U.uTexReady,starTexReady?1:0);
    }
    gl.drawArrays(gl.TRIANGLE_STRIP,0,4)
  }
  const gust=n => { const q=n/1000; return 1+.2*Math.sin(q*.13)+.1*Math.sin(q*.31+1.7)+.05*Math.sin(q*.77+.4) };  /* wind is never perfectly steady */
  let settings=DEF,animate=false;
  function frame(now) {
    raf=0;
    if(!host||!vis||renderActivity.suspended||!cs) return;
    const v=settings,m=v.s/50,moving=animate&&(m>0||!!cycle);
    // Leave more frame time for card transforms during gestures and spring motion.
    const busy=renderActivity.scrolling||SC.drag||SC.goal!=null;
    if(moving&&pacer.sample(now,busy))fit();
    else if(moving&&now-last<pacer.interval(busy?32:cycle?30:curT>=15&&curT<26?30:15)){schedule();return}
    const elapsed=Math.max(0,(now-last)/1000);
    const dt=Math.max(.001,Math.min(.1,elapsed)); last=now;
    const air=cycle?.tick(animate?Math.min(1,elapsed):0);
    if(air){
      gl.uniform4f(U.uBodies,air.sun.x,air.sun.y,air.moon.x,air.moon.y);
      gl.uniform4f(U.uLight,air.daylight,air.night,air.sunset,air.moonlight);
      gl.uniform4f(U.uAir,air.clouds,air.fog,air.rain,air.snow);
      window.showcaseWeather?.precipitation(air.rain,air.snow);
    }
    if(moving) {
      const advance=dt*m*(RATE[curT]||1)*(curT===5? gust(now):1)*(air?air.speed/4.6:1);
      // Integrate the horizontal component so reversing the wind never jumps the sky.
      if(curT===5) windOffset+=advance*((window.showcaseWeather?.drift??1)-1);
      T+=advance;
    }
    let fading=false; const k=1-Math.exp(-dt*11);
    for(let i=0;i<5;i++) for(let j=0;j<3;j++) { const d=tgt[i][j]-cs[i][j]; if(Math.abs(d)>.002) { cs[i][j]+=d*k; fading=true } else cs[i][j]=tgt[i][j] }
    draw(v);
    if(moving||fading) raf=requestAnimationFrame(frame)
  }
  const schedule=() => { if(!raf&&host) raf=requestAnimationFrame(frame) };
  /* one compiled program per effect, built the first time its tab is used; a failure falls back to the CSS background */
  function prog(t) {
    if(progs[t]) return progs[t];
    if(bad[t]||!SH[t]) return null;
    try {
      const f=gl.createShader(gl.FRAGMENT_SHADER); gl.shaderSource(f,SH[t]); gl.compileShader(f);
      if(!gl.getShaderParameter(f,gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(f));
      const pr=gl.createProgram(); gl.bindAttribLocation(pr,0,'aPos'); gl.attachShader(pr,vsh); gl.attachShader(pr,f); gl.linkProgram(pr);
      if(!gl.getProgramParameter(pr,gl.LINK_STATUS)) throw new Error('link');
      const u={}; UN.forEach(n => u[n]=gl.getUniformLocation(pr,n));
      return progs[t]={ pr,u }
    } catch(e) { bad[t]=String(e&&e.message||e); return null }
  }
  function detach() {
    pacer.reset();
    if(raf) { cancelAnimationFrame(raf); raf=0 }
    if(host) { host.removeAttribute('data-cycle'); host.removeAttribute('data-live'); try { ro.unobserve(host); io.unobserve(host) } catch(_) { } if(cv){cv.remove();cv.width=cv.height=1} host=null }
  }

  const isLandscape=t=>t===16||t===23||t===24||t===25||t===30||t===31||t===32||t===33||t===34||t===35||t===36||t===37;
  const roles=t=>['--color-primary','--color-secondary','--color-accent','--color-highlight','--bg-base'].map(key=>rgb(t[key]));
  function preload(p){
    if(p&&isLandscape(tpl()))window.SCENES.preload(roles(scTokens(p)));
  }
  function useSky() {
    const tp=tpl();
    cycle=window.skyCycle?.sync(tp===5,animOn(),sync);
    // Release the full-size texture on switching effects or losing connectivity.
    if(tp!==26&&starTex){
      gl.deleteTexture(starTex);
      starTex=null;starTexReady=false;starTexLoading=false;
    }
    if((tp<7||tp>=15)&&window.CANVASFX) window.CANVASFX.stop();
    if(tp===6) {
      window.SCENES.stop();
      detach();
      if(window.CODROPS_RAIN) window.CODROPS_RAIN.sync(cur(),animOn(),tokens());
      return
    }
    if(window.CODROPS_RAIN) window.CODROPS_RAIN.stop();
    const t=tokens();
    if(isLandscape(tp)) {
      detach();
      const h=root.classList.contains('pgm')? document.getElementById('pgbg'):document.getElementById('sc_bg');
      // Both paintings use the displayed roles, including manually swapped colours.
      const colours=t&&roles(t),v=cur();
      if(h) window.SCENES.sync(h,tp,v.d,colours,animOn()?v.s:0,v.i); else window.SCENES.stop();
      return
    }
    window.SCENES.stop();
    let program=tp;
    if(cycle) {
      SH.cycle??=skyBase+cycle.fragment;
      if(t&&!gone&&init()&&prog('cycle'))program='cycle';
      else {
        if(t)window.skyCycle.unavailable();
        cycle=null;
      }
    }
    if(!SH[tp]||!t||gone||!init()||!prog(program)) {
      detach();
      if(tp>=7&&tp<15&&window.CANVASFX) window.CANVASFX.sync(tp===12?8:tp,cur(),animOn(),t);
      return
    }
    if(window.CANVASFX) window.CANVASFX.stop();
    const h=root.classList.contains('pgm')? document.getElementById('pgbg'):document.getElementById('sc_bg');
    if(!h) return detach();
    if(host!==h) { detach(); host=h; h.prepend(cv); h.setAttribute('data-live','1'); ro.observe(h); io.observe(h); vis=true }
    h.toggleAttribute('data-cycle',!!cycle);
    if(U!==progs[program].u) { pacer.reset(); gl.useProgram(progs[program].pr); U=progs[program].u; curT=tp }
    tgt=palette(t); if(!cs) cs=tgt.map(a => a.slice());
    settings=cur();animate=animOn();
    if(!animate||!settings.s)pacer.reset();
    if(!raf) last=performance.now();
    fit(); schedule()
  }

  /* ---- panel in the studio: three sliders for whichever effect tab is active ---- */
  function label() {
    const t=tpl(),v=cur(),$=id => document.getElementById(id);
    if(!$('fx_panel')) return;
    const {enabled,scene}=scAtmos;
    $('sceneAuto').setAttribute('aria-checked',String(enabled));
    $('sceneInfo').textContent=!enabled?'Match the effect and lighting to each image.':
      scene?NAMES[t]+' · '+scene.reason+' · '+scene.light+'% image brightness':
      'Using your saved effect until analysis is available.';
    for(const id of ['sc_tabs','sc_backgrounds'])$(id).hidden=enabled;
    for(const id of ['fx_s','fx_i','fx_d'])$(id).disabled=enabled;
    $('fx_panel').classList.toggle('landscape',isLandscape(t)&&!animOn());
    $('fx_panel').setAttribute('aria-label',NAMES[t]);
    $('fx_s_l').textContent=SPD[t]; $('fx_i_l').textContent=INT[t]||'Intensity'; $('fx_d_l').textContent='Backdrop dim';
    $('fx_s').value=v.s; $('fx_i').value=v.i; $('fx_d').value=v.d;
    $('fx_s_v').textContent=(v.s/50).toFixed(1)+'×'; $('fx_i_v').textContent=v.i+'%'; $('fx_d_v').textContent=v.d+'%';
    for(const id of ['fx_s','fx_i']) $(id).closest('label').style.display=isLandscape(t)&&!animOn()?'none':'';
    window.SCENES.panel(isLandscape(t));
    const on=animOn();
    $('fx_n').textContent=on||isLandscape(t)? '':(reduced()&&rd('shelf.ui.anim',null)===null? 'Reduce Motion is on for this device, so effects stay still. Change this in Settings.':'Animation is off in Settings.')
  }
  function build() {
    const sw=document.getElementById('sc_sw'); if(!sw||document.getElementById('fx_panel')) return;
    const d=document.createElement('div'); d.id='fx_panel'; d.className='fxp'; d.setAttribute('role','group');
    d.innerHTML='<div class="fxg">'+
      [['s','fx_s'],['i','fx_i'],['d','fx_d']].map(([k,id]) => `<label class="fxr"><span><i id="${id}_l"></i><em id="${id}_v"></em></span><input type="range" id="${id}" min="0" max="100" step="1" data-k="${k}"></label>`).join('')+
      '</div><small class="fxn" id="fx_n"></small>';
    const palettePanel=sw.closest('.scsb');
    if(palettePanel) {
      palettePanel.querySelector('#sc_backgrounds').after(d);
    } else sw.after(d);
    d.addEventListener('input',e => {
      const k=e.target.dataset&&e.target.dataset.k; if(!k) return;
      const t=tpl(); vals[t]=Object.assign({},DEF,vals[t]||{},{ [k]: +e.target.value }); save(); sync()
    });
  }
  function sync() {
    build(); applyCss(); useSky(); label();
    window.showcaseWeather?.sync({
      host:document.getElementById(root.classList.contains('pgm')?'pgbg':'sc_bg'),
      dynamic:!!cycle,animate:animOn(),accent:tokens()?.['--color-accent'],gust,
      scale:(w,h)=>effectScale(13,w,h),
      suspended:()=>renderActivity.suspended,
      busy:()=>renderActivity.scrolling||SC.drag||SC.goal!=null
    });
  }
  mq?.addEventListener('change',event=>{reduceMotion=event.matches;sync()});
  return { sync,animOn,preload }
})();
window.FX=FX;
(() => {
  scOnChange(() => FX.sync());
  FX.sync();
  addEventListener('load',() => FX.sync())
})();
