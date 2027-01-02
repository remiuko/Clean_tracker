/* The register of effects and backgrounds. Each js/visuals/<name>/visual.js calls VISUALS.add({...}) once.

   Every visual has:
     id         number saved in the person's settings and palettes. Never change or reuse one.
     label      menu button text. `title` is the longer name, if there is one.
     icon       the inside of a 24 x 24 SVG.
     sliders    { speed, amount }: the names of the first two sliders.
     fallback   CSS background shown until the visual draws, and if it cannot. `fallbackSize` adds more CSS.
   and one way to draw:
     canvas     { draw(c,dt), setup(c), lights, wash, ownPixels }   see engine/canvas.js
     shader     { fragment(glsl), rate, interval, texture, ... }    see engine/shader.js
     landscape  { presets, grade, lights, ... }                     see engine/landscape.js
     engine     { sync(settings,animate,colours), stop() }          anything else
   Optional:
     detail     'fill' (default), 'lines', or { standard, high, limit, highLimit }: the most pixels to draw.
     artwork    true if it needs a picture from the network. Landscapes always do.
     offline    true for the one to show when an artwork visual is chosen without a connection.
     css        styles only this visual needs.
     chosen()   runs when it is selected. ready() runs once after the Showcase has loaded.
     controls(active,animate,refresh)   extra settings below the sliders. */
const VISUALS=(()=>{
  const DETAIL={
    // Full-screen gradients, and fine strokes, which need more samples.
    fill:{ standard:2050000,high:4000000,limit:1.4 },
    lines:{ standard:2450000,high:5000000,limit:1.6 }
  };
  const byId=new Map();
  let borrowed=null;
  const all=()=>[...byId.values()];
  /** Registers one visual. Its name, group and folder come from where its script lives. */
  function add(v){
    const [,folder,name]=/(js\/visuals\/([^/]+)\/)visual\.js/.exec(document.currentScript.src);
    if(byId.has(v.id)){console.error('Visual '+name+' uses id '+v.id+', which '+byId.get(v.id).name+' already has.');return}
    v.name=name;
    v.folder=folder;
    v.group=Object.keys(VISUALS_LIST).find(group=>VISUALS_LIST[group].some(x=>x.name===name));
    v.kind=['canvas','shader','landscape','engine'].find(kind=>v[kind]);
    v.title??=v.label;
    v.artwork??=v.kind==='landscape';
    v.detail??='fill';
    byId.set(v.id,v)
  }
  const button=v=>'<button type="button" data-tp="'+v.id+'"'+(v.title===v.label?'':' title="'+v.title+'"')+'>'+
    '<svg aria-hidden="true" viewBox="0 0 24 24">'+v.icon+'</svg>'+v.label+'</button>';
  return {
    add,all,
    get:id=>byId.get(+id),
    has:id=>byId.has(id),
    /** Where the chosen visual is drawn: behind the page, or in the Showcase. */
    get host(){
      return borrowed||document.getElementById(document.documentElement.classList.contains('pgm')?'pgbg':'sc_bg')
    },
    /** Lends the drawing to another element. Use FX.preview instead. */
    lend(el){borrowed=el},
    /** The one shown before anything is chosen: the first in the list. */
    get first(){return all()[0].id},
    get offline(){return (all().find(v=>v.offline)||all().find(v=>!v.artwork)||all()[0]).id},
    /** Pixel limits for a visual's id, or for a named kind of drawing. */
    detail(of){const d=byId.get(of)?.detail??of;return DETAIL[d]||(typeof d==='object'?d:DETAIL.fill)},
    menu:group=>all().filter(v=>v.group===group).map(button).join(''),
    css:()=>all().map(v=>'.sctb[data-t="'+v.id+'"]:not([data-live]){background:'+v.fallback+';'+(v.fallbackSize||'')+'}'+(v.css||'')).join('')
  }
})();
