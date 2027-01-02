/* Fluid: folded liquid sheets. */
VISUALS.add({
  id:20,
  label:'Fluid',
  icon:'<path d="M12 2C9 7 5 10 5 14A7 7 0 1 0 19 14C19 10 15 7 12 2ZM9 14Q9 17 12 17"/>',
  sliders:{ speed:'Flow speed',amount:'Relief' },
  fallback:'radial-gradient(ellipse at 30% 70%,var(--color-highlight),var(--color-secondary) 22%,var(--color-accent) 48%,var(--bg-base))',
  shader:{
    interval:30,
    fragment:g=>`${g.studio}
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
${g.end}`
  }
});
