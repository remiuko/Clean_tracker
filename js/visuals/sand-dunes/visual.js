/* Sand Dunes: a smooth ridge with soft light along it. */
VISUALS.add({
  id:34,
  label:'Sand Dunes',
  icon:'<path d="M2 18c4-1 7-6 10-12 2 5 6 8 10 9M2 20h20M12 6c-2 5 1 8-4 14"/>',
  sliders:{ speed:'Light drift',amount:'Crest glow' },
  fallback:'url("js/visuals/sand-dunes/desert-dunes.webp") center/cover no-repeat',
  landscape:{
    // The first preset is the default. 'palette' recolours the painting with grade.js.
    presets:{ palette:['Follow palette','desert-dunes.webp'],original:['Original','desert-dunes.webp'] },
    grade:'grade.js',
    lights(light){
      // Minimalist breathing sheen sweeping softly along the sculptural dune ridge.
      light(59,36,28,22,'#fff2e2',8.8,.15,.20,10,1.08,3);
      light(55,66,26,20,'#e8f0ff',9.6,.55,.16,12,1.10,2);
    }
  }
});
