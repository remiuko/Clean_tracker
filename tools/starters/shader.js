/* NAME. Options: js/visuals/engine/registry.js and the top of js/visuals/engine/shader.js */
VISUALS.add({
  id:ID,
  label:'NAME',
  // The inside of a 24 x 24 SVG, for the menu button.
  icon:'<path d="M3 15c5-9 13 3 18-6M3 20c5-9 13 3 18-6"/>',
  sliders:{ speed:'Speed',amount:'Amount' },
  // Shown before the first frame, and if drawing fails.
  fallback:'linear-gradient(160deg,color-mix(in srgb,var(--color-primary) 40%,var(--bg-base)),var(--bg-base))',
  shader:{
    interval:30,
    // p: position from the centre. t: time. k: second slider, 0 to 2. col: the colour to build up.
    // tint(0 to 1) blends the first two palette colours. Every loop and noise call costs speed.
    fragment:g=>g.studio+`
 for(int i=0;i<3;i++){
  float n=float(i);
  float wave=p.y-.16*sin(p.x*(2.2+n)+t*(1.+.3*n)+n*2.)-.12*(n-1.);
  col+=tint(n*.5)*bell(wave*(7.-2.*k))*(.35+.2*k);
  col+=uCloudLit*bell(wave*60.)*.25;
 }
`+g.end
  }
});
