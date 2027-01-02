/* The register of themes. Each js/themes/<name>/theme.js calls THEMES.add({...}) once.

   Every theme has:
     name       shown in the picker, and saved as the person's choice. Never change it.
     caption    the small line under the name.
     dark,light colours, as [background, panels, text, softer text, accent, second accent].
                To set every shade by hand, give eight:
                [background, panels, wells, lines, accent, text, softer text, second accent].
   Optional:
     art        'fit' or 'fill': the theme has a painting, <folder>/<folder>.webp, with a -small.webp for the
                picker. The word is how it is shown until the person picks Plain, Fit or Fill.
                'on': the theme draws its own backdrop in CSS, and the person can pick Plain or Illustrated.
     pictures   {clouds:'Clouds', valley:'Valley'}: several paintings to pick from. The first is <folder>.webp,
                the others <folder>-<key>.webp, each with a -small.webp. The one on show is in data-picture.
     clearBar   true if the top bar and main buttons are styled by the theme, not filled with the background.
     catalogue  true to use the shared catalogue.css parts.
     groupedSettings   true to box each group in Settings.
     enter(),leave()   run when the theme is turned on and off, for the rare theme that moves a button.
   Everything else about the look, including button layout, is in the theme's own theme.css. */
const THEMES=(()=>{
  const byName=new Map(),byKey=new Map();
  /** Registers one theme. Its key comes from the folder its script is in. */
  function add(theme){
    const [folder,key]=/.*\/js\/themes\/([^/]+)\//.exec(document.currentScript.src);
    byName.set(theme.name,{...theme,key,folder});
    byKey.set(key,byName.get(theme.name));
  }
  const painting=theme=>theme?.art==='fit'||theme?.art==='fill';
  const picture=(theme,key,size='')=>{
    const other=key&&key!==Object.keys(theme.pictures)[0]?'-'+key:'';
    return `url(${theme.folder}${theme.key}${other}${size}.webp)`;
  };

  /* Keep the top of each painting visible even with wrapped or customised navigation. */
  let navObserver,current,ready=false;
  function watchNav(root,on){
    if(on===!!navObserver)return;
    if(on){
      navObserver=new ResizeObserver(([nav])=>{
        const height=nav.borderBoxSize?.[0]?.blockSize??nav.target.offsetHeight;
        root.style.setProperty('--art-inset',Math.round(height)+'px');
      });
      navObserver.observe(document.getElementById('nav'));
    }else{
      navObserver.disconnect();
      navObserver=null;
      root.style.removeProperty('--art-inset');
    }
  }
  function swap(theme){
    if(!ready||theme===current)return;
    current?.leave?.();
    current=theme;
    theme?.enter?.();
  }
  // Every button exists once the scripts have run.
  addEventListener('DOMContentLoaded',()=>{ready=true;swap(byKey.get(document.documentElement.dataset.skin))},{once:true});

  return {
    add,
    get:name=>byName.get(name),
    byKey:key=>byKey.get(key),
    names:()=>[...byName.keys()],
    /** True if the theme has a painting, rather than a backdrop drawn in CSS. */
    painting,
    /** Marks the page for a theme. `shown` is false when the person chose Plain. `chosen` is the painting, if it has several. */
    apply(root,key,shown,chosen){
      const theme=byKey.get(key),painted=shown&&painting(theme);
      root.dataset.skin=key;
      root.toggleAttribute('data-edition',!!theme?.catalogue);
      root.toggleAttribute('data-painted',!!painted);
      root.toggleAttribute('data-plain-theme',!shown);
      if(painted&&chosen)root.dataset.picture=chosen;
      else delete root.dataset.picture;
      root.style.setProperty('--edition-art',painted?picture(theme,chosen):'');
      watchNav(root,!!painted);
      swap(theme);
    },
    /** Attributes for a picker card that shows a small picture of the painting. */
    preview(name,shown,chosen){
      const theme=byName.get(name);
      return shown&&painting(theme)?`data-plate="${theme.key}" style="--plate:${picture(theme,chosen,'-small')}"`:'';
    }
  };
})();
