/* NAME. Options: js/visuals/engine/registry.js and the top of js/visuals/engine/canvas.js */
VISUALS.add({
  id:ID,
  label:'NAME',
  // The inside of a 24 x 24 SVG, for the menu button.
  icon:'<circle cx="12" cy="12" r="8"/><path d="M4 12c4-5 12 5 16 0"/>',
  sliders:{ speed:'Speed',amount:'Amount' },
  // Shown before the first frame, and if drawing fails.
  fallback:'linear-gradient(160deg,color-mix(in srgb,var(--color-primary) 40%,var(--bg-base)),var(--bg-base))',
  canvas:{
    // Soft glows behind the drawing: x, y, width, height (0 to 1), colour 0-3, strength.
    lights:[[.2,.2,.7,.8,0,.35],[.85,.8,.6,.7,2,.25]],
    // Work out positions once, not in draw(). Runs again when the size or the second slider changes.
    setup(c){
      const count=Math.round(effectDetail(60)*c.density);
      return Array.from({length:count},(_,i)=>({
        x:i*.618%1,y:i*.377%1,size:1+i*.233%1*3,drift:.2+i*.517%1,colour:i%4
      }));
    },
    draw(c){
      const {x,width,height,time,state,colours}=c;
      x.clearRect(0,0,width,height);
      for(const dot of state){
        x.globalAlpha=.35+.3*Math.sin(time*dot.drift+dot.x*9);
        x.fillStyle=colours[dot.colour];
        x.beginPath();
        x.arc(dot.x*width,((dot.y-time*.02*dot.drift)%1+1)%1*height,dot.size,0,7);
        x.fill();
      }
      x.globalAlpha=1;
    }
  }
});
