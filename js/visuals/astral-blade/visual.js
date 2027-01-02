/* Astral Blade: a sword before a low moon. */
VISUALS.add({
  id:33,
  label:'Astral Blade',
  icon:'<path d="M12 3l1.2 10.5h-2.4L12 3ZM8.5 13.5h7M12 13.5v4.5M12 6c3 .5 5.5 1 7.5 0-1.5 2-4 2.5-7.5 2M4 19.5c5-.8 11-.8 16 0"/>',
  sliders:{ speed:'Wind drift',amount:'Moon & wind' },
  fallback:'url("js/visuals/astral-blade/astral-blade.webp") center/cover no-repeat',
  landscape:{
    // The first preset is the default. 'palette' recolours the painting with grade.js.
    presets:{ palette:['Follow palette','astral-blade.webp'],original:['Original','astral-blade.webp'] },
    grade:'grade.js',
    lights(light){
      // Colossal moon halo, mirror-water path shimmer, and drifting wind-mote petals along the arc.
      light(73.5,49.5,26,34,'#e4f0ff',7.6,.1,.32,0,1.06,3);
      light(74,62,22,5.5,'#e8f3ff',5.4,.35,.32,12,1.16,3);
      light(69,77,18,4.2,'#dcedff',6.2,.5,.26,10,1.14,2);
      light(64,88,16,3.8,'#d4e6ff',6.8,.7,.22,12,1.15,3);
      for(const [i,[x,y]] of [[17,25],[29,34],[42,41],[55,56],[89,26],[95,39]].entries()){
        if(lightDevice&&i%2)continue;
        light(x,y,1.1,1.6,'#ffffff',4.2+i*.58,(i*.33)%1,.78,16,1.22,3);
      }
    }
  }
});
