// Texture coordinates follow the original painting, even when the viewport crops it.
const landscapeShader = scene => `
precision highp float;
uniform sampler2D art;
uniform vec2 uRes;
uniform float uTime,uIntensity,uDim;
uniform vec3 uZenith,uCloudLit,uMid,uSun;
const float tau=6.28318530718;
const float aspect=16.0/9.0;
float spot(vec2 p,vec2 centre,vec2 radius){
  return 1.-smoothstep(.25,1.,length((p-centre)/radius));
}
vec3 paint(vec2 p){return texture2D(art,p).rgb;}
// Overlap two staggered wind cycles. The resetting sample has zero weight.
vec3 drift(vec2 p,vec2 flow,float t){
  float a=fract(t),b=fract(t+.5);
  return mix(paint(p-flow*(a-.5)),paint(p-flow*(b-.5)),.5+.5*cos(tau*a));
}
void main(){
  vec2 p=gl_FragCoord.xy/uRes;
  p.y=1.-p.y;
  float ratio=uRes.x/uRes.y/aspect;
  p=(p-.5)*min(vec2(ratio,1./ratio),vec2(1.))+.5;
  float loopTime=fract(uTime/48.);
  float phase=tau*loopTime;
  vec3 c=paint(p);
  vec3 light=vec3(0.);
${scene===15?"#if 1":"#if 0"}
  vec2 sun=vec2(.545,.446);
  float pulse=.5+.5*sin(phase*8.);
  float r=length((p-sun)*vec2(aspect,1.));
  // Keep the ridge and the solar disc outside the moving cloud field.
  float limit=.78-.47*p.x-.085*smoothstep(.52,.64,p.x);
  float sky=(1.-smoothstep(limit-.065,limit,p.y))*smoothstep(.13,.24,r);
  float clouds=sky*smoothstep(.03,.26,p.y)*smoothstep(.15,.45,c.r);
  if(clouds>.001){
    vec2 wind=(sun-p)*vec2(.073,.052);
    wind.y+=.004*sin(p.x*26.+phase*2.);
    c=mix(c,drift(p,wind,loopTime*3.),clouds);
  }
  float sway=sin(phase*9.+p.x*22.)+.32*sin(phase*13.);
  float plants=spot(p,vec2(.91,.31),vec2(.049,.086))
              +spot(p,vec2(.78,.689),vec2(.09,.064))
              +spot(p,vec2(.115,.867),vec2(.13,.078));
  if(plants>0.)c=paint(p-vec2(.0011*plants*sway,0.));
  float glow=exp(-r*9.)*(.13+.32*pulse);
  float snow=smoothstep(.82,.91,p.y+p.x*.5)*smoothstep(.54,.94,c.r);
  float glint=pow(.5+.5*sin(p.x*117.+p.y*167.+phase*4.),6.);
  light+=vec3(1.,.68,.33)*(glow+snow*(.035+.13*glint)*pulse);
  if(p.x<.53&&p.y<.24){
    // Illuminate the existing flecks of white paint at independent intervals.
    float star=smoothstep(.52,.89,c.r)*smoothstep(.68,.95,c.b);
    float blink=pow(.5+.5*sin(phase*11.+floor(p.x*850.)*17.+floor(p.y*465.)),5.);
    light+=vec3(star*(blink*.85-.22));
  }
#else
  // The shoreline, house, lettering and horizon stay locked to the frame.
  float shore=mix(.786,.89,1.-smoothstep(.315,.415,abs(p.x-.38)));
  float water=smoothstep(shore,shore+.035,p.y);
  if(water>0.){
    float wave=sin(p.y*160.+phase*9.+3.*sin(19.*p.x+phase*3.));
    float ripple=sin(p.y*302.-phase*14.+7.*p.x);
    c=paint(p+water*vec2(.0026*wave,.00085*ripple));
    light+=vec3(.077,.085,.10)*water*pow(.5+.25*(wave+ripple),5.);
  }
  float trail=smoothstep(.72,.95,c.r)*smoothstep(.66,.9,c.g)*(1.-smoothstep(.36,.65,c.b));
  float path=p.y<.35?p.x:1.72-p.x;
  light+=vec3(1.,.82,.42)*trail*(.07+.6*pow(.5+.5*cos(phase*6.-path*5.),8.));
  float sky=1.-smoothstep(.292,.345,p.y);
  sky=max(sky,smoothstep(.69,.76,p.x)*(1.-smoothstep(.68,.76,p.y)));
  if(sky>0.){
    vec2 wind=vec2(.021,.004*sin(17.*p.x+phase*2.));
    float mask=sky*(1.-smoothstep(.01,.22,trail))*smoothstep(.15,.5,c.r);
    c=mix(c,drift(p,wind,loopTime*2.),mask*.65);
  }
#endif
  float value=dot(c,vec3(.2126,.7152,.0722));
  vec3 tint=mix(mix(uZenith,uMid,smoothstep(0.,.55,value)),
                mix(uCloudLit,uSun,smoothstep(.58,1.,value)),smoothstep(.32,.76,value));
  // Grade midtones and shadows while protecting paper whites.
  float strength=.33*uIntensity*(1.-smoothstep(.66,.99,value));
  c=mix(c,tint*(.32+value),strength);
  gl_FragColor=vec4((c+light)*(1.-uDim),1.);
}`;
