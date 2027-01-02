/* Renaissance adds two indexes to the page: a frame above the library, and a Roman-numeral rail at the bottom left
   of wide screens. Every row presses the tracker's own button. Both are removed when another theme is chosen. */
(()=>{
  const ROMAN=['I','II','III','IV','V','VI','VII','VIII'];
  const tab=(label,selector)=>({label,selector:'#tabs '+selector});
  const page=(label,key)=>({label,selector:`#nav [data-nav="${key}"]`});
  const FRAME=[
    tab('All titles','[data-t=""]'),tab('Reading','[data-t="Reading"]'),tab('Backlog','[data-t="Backlog"]'),
    tab('Completed','[data-t="Completed"]'),tab('Dropped','[data-t="Dropped"]'),
    tab('Rated','[data-r]'),tab('New chapters','[data-n]'),tab('Pick up next','[data-p]')
  ];
  const RAIL=[
    page('Library','lib'),page('Reviews','reviews'),page('Plug-ins','plugins'),page('Profile','profile'),
    tab('Reading','[data-t="Reading"]'),tab('Completed','[data-t="Completed"]'),tab('Rated','[data-r]'),
    {label:'Settings',selector:'#um_set'}
  ];
  const PLATES={
    clouds:{button:'I · Sky',caption:'Plate I · Baroque Sky'},
    valley:{button:'II · Valley',caption:'Plate II · Tuscan Valley'},
    study:{button:'III · Study',caption:'Plate III · The Study'}
  };
  // Headings that get one word or letter in italics.
  const HEADINGS=[
    ['#lib .head h2','Your library','<em class="ren-word">Your</em> library'],
    ['#sc .sct .ml','Showcase','Sh<em class="ren-em">o</em>wcase']
  ];
  const root=document.documentElement,find=selector=>document.querySelector(selector);
  const rows=items=>items.map((item,i)=>`<button type="button" class="ren-row" data-press="${i}">
    <span class="ren-lbl">${item.label}</span><span class="ren-dots" aria-hidden="true"></span>
    <span class="ren-num" aria-hidden="true">${ROMAN[i]}</span></button>`).join('');
  const plates=(label,between)=>Object.entries(PLATES).map(([key,plate],i)=>
    `<button type="button" data-plate-key="${key}" aria-label="${plate.caption}">${label(plate,i)}</button>`)
    .join(`<span aria-hidden="true">${between}</span>`);
  const hidden=()=>PREFS.get('renaissanceFrame','on')==='off';
  let frame,rail,observer,stop;

  function press(items,e){
    const button=e.target.closest('button');
    if(!button)return;
    const {plateKey,press:index}=button.dataset;
    if(plateKey)APPEARANCE.showPicture(plateKey);
    else if('toggle' in button.dataset)PREFS.put('renaissanceFrame',hidden()?'on':'off');
    else{
      const {selector}=items[index];
      // Folder tabs only show on the library page.
      if(selector.startsWith('#tabs')&&!find('#lib').offsetWidth)find('#nav [data-nav="lib"]').click();
      find(selector)?.click();
    }
    sync();
  }
  function build(){
    frame=document.createElement('section');
    frame.className='ren-center-frame';
    frame.setAttribute('aria-label','Library index');
    frame.innerHTML=`<div class="ren-cf-grid" aria-hidden="true"></div>
      <div class="ren-cf-brand">
        <span class="ren-cf-kicker"></span>
        <p class="ren-cf-title">The<br>Ren<em>ai</em>ssance<br>Shelf</p>
        <p class="ren-cf-sub">Curated reading archive<span></span></p>
        <div class="ren-cf-plates" role="group" aria-label="Background painting">
          ${plates(plate=>plate.button,'/')}<span aria-hidden="true">·</span>
          <button type="button" data-toggle>Hide</button>
        </div>
      </div>
      <div class="ren-cf-index" role="group" aria-label="Folders">${rows(FRAME)}</div>`;
    rail=document.createElement('aside');
    rail.className='ren-bottom-index';
    rail.setAttribute('aria-label','Quick index');
    rail.innerHTML=`<div class="ren-rail-list">${rows(RAIL)}</div>
      <div class="ren-rail-foot" role="group" aria-label="Background painting">
        ${plates((plate,i)=>ROMAN[i],'·')}<span aria-hidden="true">·</span>
        <button type="button" data-toggle></button>
      </div>`;
    frame.onclick=e=>press(FRAME,e);
    rail.onclick=e=>press(RAIL,e);
    find('#lib').prepend(frame);
    document.body.append(rail);
  }
  function setHeadings(){
    for(const [selector,text,html] of HEADINGS){
      const heading=find(selector);
      if(heading?.textContent.trim()===text&&!heading.querySelector('em'))heading.innerHTML=html;
    }
  }
  function mark(button,on){
    button.classList.toggle('is-on',on);
    button.setAttribute('aria-pressed',on);
  }
  /** Brings both indexes in line with the page. */
  function sync(){
    setHeadings();
    root.toggleAttribute('data-ren-compact',hidden());
    const onLibrary=!!find('#lib').offsetWidth,plate=root.dataset.picture;
    for(const [index,items] of [[frame,FRAME],[rail,RAIL]]){
      index.querySelectorAll('[data-press]').forEach((button,i)=>{
        const {selector}=items[i],target=find(selector);
        if(selector!=='#um_set')mark(button,!!target&&(selector.startsWith('#nav')
          ?target.getAttribute('aria-current')==='page'
          :onLibrary&&target.getAttribute('aria-pressed')==='true'));
      });
      index.querySelectorAll('[data-plate-key]').forEach(button=>mark(button,button.dataset.plateKey===plate));
    }
    frame.querySelector('.ren-cf-kicker').textContent=PLATES[plate]?.caption||'Archival Edition · Plain';
    const shown=find('#shown')?.textContent.trim(),count=document.createElement('em');
    count.textContent=shown;
    frame.querySelector('.ren-cf-sub span').replaceChildren(...(shown?[' · ',count]:[]));
    rail.querySelector('[data-toggle]').textContent=hidden()?'Show frame':'Hide frame';
  }

  THEMES.add({
    name:'Renaissance',
    caption:'Dual landscape',
    dark:['#0c1012','#141a1d','#080b0c','#2d3538','#f2ece1','#f2ece1','#b4ad9f','#d8b989'],
    light:['#f5f1e8','#faf6ee','#1d1c19','#5c574d','#7c4d2d','#9a675e'],
    art:'fill',
    pictures:{clouds:'Clouds',valley:'Valley',study:'Study'},
    clearBar:true,
    catalogue:true,
    enter(){
      build();
      stop=new AbortController();
      for(const event of ['shelf-draw','shelf-page','shelf-theme'])addEventListener(event,sync,{signal:stop.signal});
      observer=new MutationObserver(setHeadings);
      for(const [selector] of HEADINGS)if(find(selector))observer.observe(find(selector),{childList:true});
      sync();
    },
    leave(){
      stop.abort();
      observer.disconnect();
      frame.remove();
      rail.remove();
      root.removeAttribute('data-ren-compact');
      for(const [selector] of HEADINGS){
        const heading=find(selector);
        if(heading?.querySelector('.ren-word,.ren-em'))heading.textContent=heading.textContent;
      }
    }
  });
})();
