/* Sky: live clouds, sun and stars. still.js draws a single picture of it when WebGL can't run live.
   cycle.js adds the optional time of day and weather, using weather.js. */
(()=>{
const svgUri=s=>'data:image/svg+xml,'+encodeURIComponent(s);
/* Sky: swirling cloud look. Three self-contained SVG layers (palette-neutral white rims, black shading, stars) blended over palette-coloured gradients. */
const skyArm=(cx,cy,R,ph,turns) => {
  let d='';
  for(let i=0;i<=64;i++) {
    const t=i/64,a=ph+t*turns*6.2832,r=R*Math.pow(1-t,.85)+5;
    d+=(i? 'L':'M')+(cx+r*Math.cos(a)).toFixed(1)+' '+(cy+r*.8*Math.sin(a)).toFixed(1)
  }
  return d
};

const skyArms=(cx,cy,R,n,off,sw,op,col) => Array.from({ length: n },(_,k) => `<path d='${skyArm(cx,cy,R,off+k*6.2832/n,1.15)}' stroke='${col}' stroke-width='${sw}' stroke-opacity='${op}'/>`).join('');

const SKY_HEAD="<svg xmlns='http://www.w3.org/2000/svg' width='1400' height='700' viewBox='0 0 1400 700'>";

const SKY_RIM=svgUri(SKY_HEAD+`<defs><filter id='w' x='0' y='0' width='100%' height='100%' color-interpolation-filters='sRGB'><feTurbulence type='fractalNoise' baseFrequency='.0024 .0075' numOctaves='3' seed='4' stitchTiles='stitch' result='wp'/><feTurbulence type='fractalNoise' baseFrequency='.0032 .011' numOctaves='3' seed='11' stitchTiles='stitch' result='nz'/><feDisplacementMap in='nz' in2='wp' scale='300' xChannelSelector='R' yChannelSelector='G' result='d'/><feColorMatrix in='d' values='0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 2.6 0 0 0 -1.15'/><feGaussianBlur stdDeviation='9'/></filter><filter id='e' x='0' y='0' width='100%' height='100%' color-interpolation-filters='sRGB'><feTurbulence type='fractalNoise' baseFrequency='.0024 .0075' numOctaves='3' seed='4' stitchTiles='stitch' result='wp'/><feTurbulence type='fractalNoise' baseFrequency='.0032 .011' numOctaves='3' seed='11' stitchTiles='stitch' result='nz'/><feDisplacementMap in='nz' in2='wp' scale='300' xChannelSelector='R' yChannelSelector='G' result='d'/><feColorMatrix in='d' values='0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 1 0 0 0 0' result='a'/><feComponentTransfer in='a' result='b'><feFuncA type='table' tableValues='0 0 0 0 .3 1 .3 0 0 0 0'/></feComponentTransfer><feTurbulence type='fractalNoise' baseFrequency='.0035 .005' numOctaves='1' seed='2' stitchTiles='stitch' result='pt'/><feColorMatrix in='pt' values='0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 5 0 0 0 -3.1' result='pm'/><feComposite in='b' in2='pm' operator='in'/><feGaussianBlur stdDeviation='1.6'/></filter></defs><rect width='100%' height='100%' filter='url(#w)' opacity='.14'/><rect width='100%' height='100%' filter='url(#e)' opacity='.9'/></svg>`);

const SKY_SHADE=svgUri(SKY_HEAD+`<defs><filter id='s' x='0' y='0' width='100%' height='100%' color-interpolation-filters='sRGB'><feTurbulence type='fractalNoise' baseFrequency='.0016 .0048' numOctaves='3' seed='21' stitchTiles='stitch' result='w'/><feTurbulence type='fractalNoise' baseFrequency='.0026 .0072' numOctaves='2' seed='14' stitchTiles='stitch' result='n'/><feDisplacementMap in='n' in2='w' scale='320' xChannelSelector='R' yChannelSelector='G' result='d'/><feColorMatrix in='d' values='0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 2 0 0 0 -.85'/><feGaussianBlur stdDeviation='14'/></filter><filter id='u' x='-30%' y='-30%' width='160%' height='160%'><feGaussianBlur stdDeviation='26' result='b'/><feTurbulence type='fractalNoise' baseFrequency='.008' numOctaves='2' seed='6' result='t'/><feDisplacementMap in='b' in2='t' scale='70' xChannelSelector='R' yChannelSelector='G'/></filter></defs><rect width='100%' height='100%' filter='url(#s)' opacity='.12'/><g fill='none' stroke-linecap='round' filter='url(#u)'>${skyArms(1010,300,300,4,.6,70,.06,'#000')}</g></svg>`);

const SKY_STARS=svgUri(SKY_HEAD+"<defs><filter id='t' x='0' y='0' width='100%' height='100%'><feTurbulence type='fractalNoise' baseFrequency='.55' numOctaves='1' seed='8' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 90 0 0 0 -72'/></filter><linearGradient id='g' x1='0' y1='0' x2='0' y2='1'><stop offset='.3' stop-color='#fff'/><stop offset='.75' stop-color='#000'/></linearGradient><mask id='m'><rect width='100%' height='100%' fill='url(#g)'/></mask></defs><rect width='100%' height='100%' filter='url(#t)' mask='url(#m)'/></svg>");

/* Bake the sky layers to small bitmaps once (iPad Safari then scrolls cheap bitmaps instead of re-running SVG filters). Falls back to the inline SVGs if anything fails. */
  const bake=(uri,w,h) => new Promise(res => {
    const im=new Image();
    im.onload=() => {
      try {
        const c=document.createElement('canvas'),x=c.getContext('2d');
        c.width=w;c.height=h;
        x.drawImage(im,0,0,w,h);
        const d=x.getImageData(0,0,w,h).data;
        let a=0;
        for(let i=3;i<d.length;i+=64) a+=d[i];
        if(!a) return res(null);
        c.toBlob(b => res(b? URL.createObjectURL(b):null),'image/png')
      } catch(e) { res(null) }
    };
    im.onerror=() => res(null);
    im.src=uri
  });
  const go=async () => {
    for(const [k,u] of [['--sk-rim',SKY_RIM],['--sk-shade',SKY_SHADE],['--sk-stars',SKY_STARS]]) {
      const b=await bake(u,1600,800);
      if(b) document.documentElement.style.setProperty(k,'url("'+b+'")')
    }
  };
  /* Only bake when Sky is in use (it cost ~0.6s of main-thread time on every launch). */
  let baked=false;
  const chosen=() => {
    if(baked)return;
    (window.requestIdleCallback||(f => setTimeout(f,400)))(()=>{
      if(baked||SCP.tpl!==5||document.querySelector('#sc_bg[data-live],#pgbg[data-live]'))return;
      baked=true;
      go()
    })
  };

  const base=g=>`precision highp float;
uniform vec2 uRes;uniform float uTime;uniform float uWindOffset;uniform float uIntensity;uniform float uDim;
uniform vec3 uZenith;uniform vec3 uMid;uniform vec3 uCloudLit;uniform vec3 uSun;uniform vec3 uHorizon;
${g.finish}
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
  const clouds=`void main(){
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

let windOffset=0;
VISUALS.add({
  id:5,
  label:'Sky',
  icon:'<path d="M6 18A4 4 0 0 1 6 10A6 6 0 0 1 18 10A4 4 0 0 1 18 18Z"/>',
  sliders:{ speed:'Wind speed',amount:'Cloud cover & shear' },
  fallback:'var(--sk-stars,url("'+SKY_STARS+'")),var(--sk-rim,url("'+SKY_RIM+'")),radial-gradient(circle min(60vmax,430px) at 27% 70%,#fff 0,color-mix(in srgb,var(--color-highlight) 90%,#fff) 2.5%,color-mix(in srgb,var(--color-highlight) 70%,transparent) 7%,color-mix(in srgb,var(--color-highlight) 35%,transparent) 22%,transparent 46%),var(--sk-shade,url("'+SKY_SHADE+'")),radial-gradient(ellipse 60% 60% at 82% 22%,color-mix(in srgb,var(--color-primary) 90%,#000) 0,transparent 70%),linear-gradient(180deg,color-mix(in srgb,var(--color-primary) 85%,#000) 0%,var(--color-primary) 30%,color-mix(in srgb,var(--color-primary) 60%,var(--color-accent)) 55%,var(--color-accent) 80%,color-mix(in srgb,var(--color-accent) 80%,#000) 100%)',
  fallbackSize:'background-size:cover,cover,auto,cover,auto,auto;background-repeat:no-repeat;background-position:34% 45%,38% 45%,0 0,66% 45%,0 0,0 0;background-blend-mode:screen,screen,normal,multiply,normal,normal;animation:scsky 90s ease-in-out infinite alternate;',
  detail:{ standard:1300000,high:2800000,limit:1.125 },
  css:`@keyframes scsky{from{background-position:34% 45%,38% 45%,0 0,66% 45%,0 0,0 0}to{background-position:66% 45%,62% 45%,0 0,34% 45%,0 0,0 0}}
@keyframes glpan{from{background-position:28% 50%}to{background-position:72% 50%}}
html:not(.pgm) #sc[data-gl] .sctb[data-t="5"],#pgbg[data-gl][data-t="5"]{background-image:var(--sk-gl)!important;background-size:cover!important;background-repeat:no-repeat!important;background-blend-mode:normal!important;animation:glpan 140s ease-in-out infinite alternate!important}
@media (prefers-reduced-motion:reduce){#sc[data-gl] .sctb[data-t="5"],#pgbg[data-gl][data-t="5"]{animation:none!important}}
/* The page's baked Sky image should not pan as the viewport scrolls. */
html.pgm #pgbg[data-gl][data-t="5"] {
  animation:none!important;
  background-position:50% 50%!important;
}
@media (prefers-reduced-motion:reduce){.sctb[data-t="5"]{animation:none!important}}`,
  offline:true,
  chosen,
  ready(){ GLSKY.start(); if(SCP.tpl===5)chosen() },
  controls:(active,animate,refresh)=>window.skyCycle.sync(active,animate,refresh),
  shader:{
    interval:15,
    rate:1.47,
    // The same palette roles as the baked picture.
    palette(t,rgb){
      const pr=t['--color-primary'],se=t['--color-secondary'],ac=t['--color-accent'],hi=t['--color-highlight'];
      return [scMix(pr,'#000000',.15),scMix(pr,ac,.4),ac,scMix(hi,'#ffffff',.55),scMix(scMix(pr,ac,.5),se,.2)].map(rgb)
    },
    fragment:g=>base(g)+clouds,
    // Time of day and weather, drawn by weather.js.
    variant:{
      interval:30,
      fragment:(g,model)=>base(g)+model.fragment,
      failed(){ window.skyCycle.unavailable(); window.showcaseWeather?.precipitation(0,0) }
    },
    uniforms:['uWindOffset','uBodies','uLight','uAir'],
    frame({now,seconds,model,set}){
      const air=model?.tick(seconds);
      if(!air)return FX.gust(now);
      set('uBodies',air.sun.x,air.sun.y,air.moon.x,air.moon.y);
      set('uLight',air.daylight,air.night,air.sunset,air.moonlight);
      set('uAir',air.clouds,air.fog,air.rain,air.snow);
      window.showcaseWeather?.precipitation(air.rain,air.snow);
      return FX.gust(now)*(air.speed/4.6)
    },
    // Move the wind sideways separately, so that reversing it never makes the sky jump.
    moved(advance,set){
      windOffset+=advance*((window.showcaseWeather?.drift??1)-1);
      set('uWindOffset',windOffset)
    },
    live:on=>GLSKY.rest(on)
  }
});
})();
