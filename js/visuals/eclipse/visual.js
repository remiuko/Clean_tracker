/* Eclipse: a dark disc inside a moving corona. */
VISUALS.add({
  id:29,
  label:'Eclipse',
  icon:'<circle cx="12" cy="12" r="6"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M19.1 4.9l-1.8 1.8M6.7 17.3l-1.8 1.8"/>',
  sliders:{ speed:'Corona speed',amount:'Corona glow' },
  fallback:'radial-gradient(circle at 50% 50%,#030306 16%,color-mix(in srgb,var(--color-highlight) 58%,transparent) 18%,color-mix(in srgb,var(--color-accent) 42%,transparent) 26%,color-mix(in srgb,var(--color-primary) 24%,transparent) 42%,var(--bg-base) 68%)',
  shader:{
    interval:15,
    fragment:g=>`${g.common}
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
}`
  }
});
