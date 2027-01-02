/* Rain: drops running down glass, refracting the palette. engine.js and its library load on first use. */
VISUALS.add({
  id:6,
  label:'Rain',
  icon:'<path d="M8 4L3 13M14 4L6 20M20 4L12 20M21 13L18 20"/>',
  sliders:{ speed:'Rain speed',amount:'Rain density' },
  fallback:'linear-gradient(180deg,color-mix(in srgb,var(--color-primary) 48%,#07111d) 0%,color-mix(in srgb,var(--color-secondary) 55%,#101b29) 52%,color-mix(in srgb,var(--bg-base) 82%,#03080f) 100%)',
  fallbackSize:'background-size:100% 100%;background-repeat:no-repeat;background-position:center;',
  detail:{ standard:1650000,high:2800000,limit:1.4 },
  engine:(()=>{
    let engine=null,loading=null,wanted=null;
    return {
      sync(...settings){
        wanted=settings;
        if(engine)return engine.sync(...settings);
        loading??=import('./engine.js?v='+VISUALS_VERSION)
          .then(m=>{engine=m.rain;if(wanted)engine.sync(...wanted)})
          .catch(e=>{loading=null;console.warn('Rain did not load:',e)})
      },
      stop(){wanted=null;engine?.stop()}
    }
  })()
});
