/* Island: a painted house by the sea. The sky, clouds and water are recoloured separately by worker.js,
   and rider.js draws the flying figure on top. */
VISUALS.add({
  id:16,
  label:'Island',
  icon:'<path d="M2 20Q12 17 22 20M9 18Q14 12 12 7M4 10Q6 4 12 7Q17 3 21 9M7 3L12 7L17 12"/>',
  sliders:{ speed:'Ripple speed',amount:'Shimmer' },
  fallback:'url("js/visuals/island/kame-pastel.webp") center/cover no-repeat',
  css:`
.flight-layer{position:absolute;inset:0;container-type:size;overflow:hidden;pointer-events:none;transition:filter .6s ease,opacity .46s cubic-bezier(.25,.1,.25,1)}
.flight-layer>div{position:absolute;inset:0}
@supports(width:1cqw){
  .flight-layer>div{
    inset:auto auto 0 35%;transform:translateX(-35%);
    width:max(100%,177.77778cqh);height:max(100%,56.25cqw)
  }
}
.flight-layer canvas{position:absolute;left:calc(100% * 1000 / 1672);top:calc(100% * 400 / 941);width:calc(100% * 160 / 1672);height:calc(100% * 128 / 941);filter:var(--f)}`,
  landscape:{
    // The first preset is the default. 'palette' recolours the painting.
    presets:{
      palette:['Follow palette','kame-pastel.webp'],pastel:['Pastel','kame-pastel.webp'],
      magenta:['Magenta','kame-magenta.webp'],crimson:['Crimson','kame-crimson.webp'],
      emerald:['Emerald aurora','kame-emerald.webp'],night:['Night aurora','kame-night.webp']
    },
    worker:'worker.js',
    // Keep the shoreline in view on wide screens, instead of filling the window.
    framed:true,
    // Size that worker.js expects when the page has to decode the pictures for it.
    layerSize:[1672,941],
    finish:ctx=>islandLight(ctx),
    detail:sky=>islandRider(sky),
    lights(light){
      // Only open stretches of sea, clear of the shoreline and rider.
      for(let i=0;i<16;i+=lightDevice?2:1){
        const x=i<4?4+(i%2)*4:69+(i*17)%26;
        const y=79+(i*7)%20;
        light(x,y,3+i%4,.45+i%3*.14,'#cbfaff',3.2+i%6*.45,(i*.39)%1,.82,24,1.25);
      }
      light(43,94,28,3.5,'#fff1cd',6,.3,.56,9,1);
    }
  }
});
