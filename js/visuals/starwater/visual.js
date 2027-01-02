/* Starwater: the Milky Way reflected in water, with real droplet ripples. */
VISUALS.add({
  id:26,
  label:'Starwater',
  icon:'<ellipse cx="12" cy="14" rx="9" ry="4.5"/><ellipse cx="12" cy="14" rx="4.5" ry="2.2"/><path d="M12 3v3M10.5 4.5h3M6 6.5l.8.8M18 5.8l-.8.8"/>',
  sliders:{ speed:'Ripple speed',amount:'Ripple shimmer' },
  fallback:'url("js/visuals/starwater/starwater.jpg") center/cover no-repeat',
  detail:'lines',
  artwork:true,
  shader:{
    interval:15,
    texture:'starwater.jpg',
    fragment:g=>`${g.common}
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
}`
  }
});
