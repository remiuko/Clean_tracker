// AllWeatherJS supplies the simulation. The tracker shares its WebGL context,
// stars, noise functions and particle renderer with the original Sky.
import { createWeather, nextWeather } from '../../vendor/allweatherjs/weather.js?v=180';
function localHour() {
  const now = new Date();
  return now.getHours() + now.getMinutes() / 60 + now.getSeconds() / 3600;
}
export function createSky(display) {
  let weather,
    options,
    forecastTime = 0,
    epoch = 0,
    minute = -1,
    previous;
  function configure(settings, animate) {
    const { clock, condition } = settings;
    const preset = condition === 'auto' ? 'fair' : condition;
    if (!weather)
      weather = createWeather({
        preset,
        hour: settings.minute / 60,
        day: 81,
        timeScale: 0,
        transition: 1.15,
        flashes: false,
      });
    if (options?.condition !== condition) {
      forecastTime = 0;
      weather.set(preset, { immediate: !animate });
    } else if (!animate) weather.set(weather.preset, { immediate: true });
    if (clock === 'local') weather.setHour(localHour());
    else if (clock === 'fixed' || options?.clock !== clock) weather.setHour(settings.minute / 60);
    options = { ...settings };
    minute = -1;
  }
  function tick(dt) {
    if (options.clock === 'loop') weather.setHour(weather.state.hour + dt * 0.2);
    if (options.clock === 'local' && dt > 0) weather.setHour(localHour());
    if (options.condition === 'auto' && (forecastTime += dt) >= 30) {
      forecastTime -= 30;
      weather.set(nextWeather({ ...weather.state, weather: weather.preset }, ++epoch));
    }
    const s = weather.update(dt);
    const stamp = Math.floor(s.hour * 60 + 0.00001) % 1440;
    if (stamp !== minute || previous !== weather.preset) {
      minute = stamp;
      previous = weather.preset;
      display(minute, previous);
    }
    return s;
  }
  return { configure, tick, fragment };
}

// A wide, stylised solar arc over layered ridges. Project the cloud sheet
// towards the horizon so high and low clouds move at different apparent speeds.
const fragment = `
uniform vec4 uBodies;
uniform vec4 uAir;
uniform vec4 uLight;

float ridge(float x,float seed){
 float h=0.,scale=.49;
 for(int i=0;i<7;i++){
   h+=scale*abs(noise2(vec2(x,seed)));
   x=x*2.13+7.61;scale*=.51;
 }
 return h;
}
float deck(vec2 p){
 float h=0.,scale=.55;
 for(int i=0;i<6;i++){
   h+=scale*noise2(p);
   p=M2*p+vec2(7.6,3.1);
   scale*=.51;
 }
 return h;
}
void main(){
 vec2 uv=gl_FragCoord.xy/uRes;
 float asp=uRes.x/uRes.y;
 vec2 p=uv*vec2(asp,1.);
 float alt=uv.y-.14;
 float pix=1.5/uRes.y;
 float day=uLight.x,night=uLight.y,dusk=uLight.z;
 float cover=clamp(uAir.x+.16*(uIntensity-1.),0.,1.);
 float fog=uAir.y,rain=uAir.z,snow=uAir.w;
 float grey=smoothstep(.47,1.,cover);
 vec2 sun=vec2((.5-.32*uBodies.x)*asp,.14+uBodies.y*.81);
 vec2 moon=vec2((.5-.31*uBodies.z)*asp,.14+uBodies.w*.78);
 vec2 light=mix(sun,moon,night);
 float sd=distance(p,sun),md=distance(p,moon);
 float gold=dusk*exp(-sd*1.8);
 vec3 glow=mix(vec3(1.,.83,.52),vec3(1.,.36,.15),dusk);
 vec3 zen=mix(vec3(.075,.28,.62),vec3(.19,.115,.35),dusk);
 vec3 mid=mix(vec3(.29,.67,.94),vec3(.92,.35,.39),dusk);
 vec3 low=mix(vec3(.86,.94,1.),vec3(1.,.64,.29),dusk);
 zen=mix(zen,vec3(.13,.20,.29),grey);
 mid=mix(mid,vec3(.38,.47,.58),grey);
 low=mix(low,vec3(.64,.73,.8),grey);
 zen=mix(zen,vec3(.015,.025,.10),night);
 mid=mix(mid,vec3(.08,.11,.27),night);
 low=mix(low,vec3(.19,.29,.46),night);
 vec3 sky=mix(low,mid,smoothstep(.0,.39,alt));
 sky=mix(sky,zen,smoothstep(.16,.91,alt));
 sky+=uMid*.053*(.3+day)+glow*gold*.36;
 vec3 stars=starL(p*62.,.12,.035,.2,1.,uv.y,uTime,62./uRes.y,0.)+
            starL(p*23.,.09,.046,.32,1.,uv.y,uTime,23./uRes.y,0.);
 float band=abs(p.y-.47+.33*(p.x-.5*asp));
 float mist=exp(-band*5.)*(.10+.13*noise2(p*3.3)+.05*noise2(p*11.));
 sky+=night*(stars*1.5+vec3(.49,.33,.88)*mist);
 vec3 lunar=vec3(.68,.84,1.);
 float disc=1.-smoothstep(.031-pix,.031+pix,sd);
 float orb=1.-smoothstep(.029-pix,.029+pix,md);
 sky+=glow*day*(.42*exp(-sd*4.)+.43*exp(-sd*17.));
 sky+=lunar*uLight.w*(.21*exp(-md*6.)+.28*exp(-md*24.));
 sky=mix(sky,vec3(1.39,1.33,1.22),disc*smoothstep(-.05,.01,uBodies.y));
 sky=mix(sky,lunar*(1.1+.08*noise2(p*78.)),orb*uLight.w);

 float t=uTime-7.5;
 vec2 drift=vec2(t+uWindOffset,t*.15);
 vec2 pos=vec2((p.x-.5*asp)*1.6,alt*2.45)/(.44+max(alt,0.));
 pos-=drift*.033;
 float high=deck(pos*vec2(.87,3.4)-drift*.013);
 float n=deck(pos+high*.21+vec2(.1,t*.006));
 float f=n+.15*high+.12*noise2(pos*8.1);
 float depth=f+mix(-.53,.63,cover)+.11*sin(cover*3.14159);
 float mask=smoothstep(-.10,.35,depth)*smoothstep(-.05,.18,alt);
 vec2 toward=(light-p)/max(.01,length(light-p));
 float rim=clamp((n-noise2(pos+toward*.12)*.56)*1.55+.32,0.,1.);
 float back=exp(-length(light-p)*3.);
 vec3 shade=mix(vec3(.42,.59,.78),vec3(.34,.21,.43),dusk);
 shade=mix(shade,vec3(.14,.21,.32),grey);
 shade=mix(shade,vec3(.033,.045,.12),night);
 vec3 edge=mix(vec3(1.,.98,.92),vec3(1.,.49,.32),dusk);
 edge=mix(edge,vec3(.63,.72,.79),grey);
 edge=mix(edge,vec3(.19,.26,.46),night);
 vec3 cloud=mix(shade,edge,clamp(.86+.5*rim-.92*depth,.03,1.));
 cloud+=back*(1.-mask)*mix(glow,lunar,night)*1.2;
 sky=mix(sky,cloud,mask);
 sky+=mix(glow,lunar,night)*back*(1.-grey)*.34*(1.-night*.75);
 sky=mix(sky,low,.50*(1.-smoothstep(.0,.16,alt))*(1.-.97*exp(-sd*9.)));
 sky+=day*glow*.25*exp(-sd*10.)*(1.-mask);
 sky=mix(sky,vec3(1.65,1.64,1.55),disc*(1.-mask)*smoothstep(-.02,.025,uBodies.y));
 vec3 haze=mix(vec3(.78,.82,.86),vec3(.18,.24,.35),night);
 sky=mix(sky,haze,clamp(fog*(1.-alt*.44)+snow*.25,0.,1.));

 // Distant ridgelines pick up more of the horizon colour in mist.
 vec3 rock=mix(vec3(.065,.115,.195),vec3(.012,.019,.057),night);
 rock=mix(rock,vec3(.14,.055,.15),dusk*.7)+uZenith*.033;
 if(uv.y<.38)for(int i=0;i<4;i++){
   float k=float(i);
   float x=p.x*(1.52+k*.53)+k*11.;
   float h=.14-.043*k+.146*ridge(x,4.3+k)+.031*sin(x*2.6+k*5.)+.013*sin(x*4.7+2.3*k);
   float wash=clamp(.69-.211*k+fog*.53+snow*.24+.18*gold,.0,.99);
   vec3 hill=mix(rock,mix(low,haze,fog),wash);
   hill+=vec3(.12,.115,.10)*exp(-max(0.,h-uv.y)*31.)*snow;
   sky=mix(sky,hill,smoothstep(-pix,pix,h-uv.y));
 }
 gl_FragColor=vec4(fin(sky*(1.-rain*.22),gl_FragCoord.xy),1.);
}`;
