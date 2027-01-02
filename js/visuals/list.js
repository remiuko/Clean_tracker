/* Every effect and background, in menu order. Each name is a folder next to this file.
   Add one: make its folder, then add a line. Remove one: delete its folder and its line.
   Raise VISUALS_VERSION whenever a file inside these folders changes.
     with:  more scripts to load straight after visual.js
     later: scripts the visual loads itself when it is first used. Listed so they work offline. */
const VISUALS_VERSION=223;
const VISUALS_LIST={
  effects:[
    { name:'flow' },
    { name:'sky',with:['still.js','cycle.js'] },
    { name:'rain',later:['engine.js'] },
    { name:'topology' },
    { name:'halo-ring' },
    { name:'warp' },
    { name:'lava' },
    { name:'fluid' },
    { name:'starwater' },
    { name:'eclipse' }
  ],
  backgrounds:[
    { name:'island',with:['light.js','rider.js'],later:['worker.js'] },
    { name:'astral-blade',later:['grade.js'] },
    { name:'sand-dunes',later:['grade.js'] }
  ]
};

/* The page and the service worker both read this file, so nothing else lists the visuals. */
const visualScripts=later=>Object.values(VISUALS_LIST).flat().flatMap(v=>
  ['visual.js',...(v.with||[]),...(later&&v.later||[])].map(file=>'js/visuals/'+v.name+'/'+file+'?v='+VISUALS_VERSION));
if(self.document)for(const src of visualScripts())document.write('<script defer src="'+src+'"><\/script>');
