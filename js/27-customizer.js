/* Manhwa Shelf - Workspace customiser. Isolated from reading data and feature logic. */
(() => {
  const $ = (s,r=document) => r.querySelector(s);
  const $$ = (s,r=document) => [...r.querySelectorAll(s)];
  let toastTimer=0;
  const toast = msg => {
    let t=$('.nx-toast');
    if(!t){t=document.createElement('div');t.className='nx-toast';t.setAttribute('role','status');document.body.append(t)}
    t.textContent=msg;t.classList.add('on');clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove('on'),1500);
  };
  const NX_KEY='shelf.customizer.v1';
  const NX_DEFAULT={width:1180,card:160,gap:14,rowGap:24,density:'comfortable',columns:'auto',accent:'',buttonShape:'rounded',buttonSize:'comfortable',buttonStyle:'balanced',insightColumns:'auto',insightDensity:'comfortable',radius:8,font:100,pageGap:18,coverZoom:100,coverBrightness:100,coverSaturation:100,coverContrast:100,coverPosition:50,border:35,shadow:55,navScale:100,titleScale:100,titleLines:2,titleWeight:600,titleSpacing:0,titleLineHeight:125,hoverLift:4,coverFit:'cover',coverRatio:'hybrid',showBadges:true,showChapters:true,showTitle:true,pageWidth:1180,pageAside:300,pageColumnGap:16,pageCoverWidth:112,pageSectionGap:12,pageLayout:'columns'};
  const NX_LIBRARY_KEYS=['width','card','gap','rowGap','density','columns','accent','buttonShape','buttonSize','buttonStyle','insightColumns','insightDensity','radius','font','pageGap','coverZoom','coverBrightness','coverSaturation','coverContrast','coverPosition','border','shadow','navScale','titleScale','titleLines','titleWeight','titleSpacing','titleLineHeight','hoverLift','coverFit','coverRatio','showBadges','showChapters','showTitle'];
  const NX_PAGE_KEYS=['pageWidth','pageAside','pageColumnGap','pageCoverWidth','pageSectionGap','pageLayout'];
  const nxClamp=(v,min,max,fallback)=>Math.max(min,Math.min(max,Number.isFinite(Number(v))?Number(v):fallback));
  const nxTrackerId=()=>String(window.TRK&&typeof TRK.cur==='function'?(TRK.cur()||'all'):'all');
  const nxStorageKey=id=>NX_KEY+'.'+encodeURIComponent(String(id||'all'));
  const NX_MIGRATION_KEY=NX_KEY+'.tracker-scope-v2';
  let nxActiveTracker=nxTrackerId();
  const nxRead=(trackerId=nxActiveTracker)=>{try{
    const scopedKey=nxStorageKey(trackerId);let raw=localStorage.getItem(scopedKey);
    if(raw===null&&!localStorage.getItem(NX_MIGRATION_KEY)){
      const legacy=localStorage.getItem(NX_KEY);
      if(legacy!==null){raw=legacy;localStorage.setItem(scopedKey,legacy);localStorage.setItem(NX_MIGRATION_KEY,'1')}
    }
    const v=JSON.parse(raw||'{}');return {...NX_DEFAULT,...v,
    width:nxClamp(v.width,760,1800,NX_DEFAULT.width),card:nxClamp(v.card,100,280,NX_DEFAULT.card),gap:nxClamp(v.gap,4,36,NX_DEFAULT.gap),rowGap:nxClamp(v.rowGap,8,48,NX_DEFAULT.rowGap),pageGap:nxClamp(v.pageGap,0,48,NX_DEFAULT.pageGap),radius:nxClamp(v.radius,0,24,NX_DEFAULT.radius),
    font:nxClamp(v.font,85,125,NX_DEFAULT.font),coverZoom:nxClamp(v.coverZoom,85,140,NX_DEFAULT.coverZoom),coverBrightness:nxClamp(v.coverBrightness,60,140,NX_DEFAULT.coverBrightness),coverSaturation:nxClamp(v.coverSaturation,0,160,NX_DEFAULT.coverSaturation),coverContrast:nxClamp(v.coverContrast,70,140,NX_DEFAULT.coverContrast),coverPosition:nxClamp(v.coverPosition,0,100,NX_DEFAULT.coverPosition),
    border:nxClamp(v.border,0,100,NX_DEFAULT.border),shadow:nxClamp(v.shadow,0,100,NX_DEFAULT.shadow),navScale:nxClamp(v.navScale,85,125,NX_DEFAULT.navScale),titleScale:nxClamp(v.titleScale,85,130,NX_DEFAULT.titleScale),titleLines:[1,2,3,4].includes(Number(v.titleLines))?Number(v.titleLines):2,
    titleWeight:nxClamp(v.titleWeight,400,800,NX_DEFAULT.titleWeight),titleSpacing:nxClamp(v.titleSpacing,-0.04,0.12,NX_DEFAULT.titleSpacing),titleLineHeight:nxClamp(v.titleLineHeight,100,160,NX_DEFAULT.titleLineHeight),hoverLift:nxClamp(v.hoverLift,0,12,NX_DEFAULT.hoverLift),
    coverFit:['cover','contain'].includes(v.coverFit)?v.coverFit:'cover',coverRatio:['portrait','hybrid','landscape'].includes(v.coverRatio)?v.coverRatio:'hybrid',showBadges:v.showBadges!==false,showChapters:v.showChapters!==false,showTitle:v.showTitle!==false,density:['compact','comfortable','spacious'].includes(v.density)?v.density:NX_DEFAULT.density,columns:v.columns==='auto'?'auto':[2,3,4,5,6].includes(Number(v.columns))?String(Number(v.columns)):'auto',accent:/^#[0-9a-f]{6}$/i.test(v.accent||'')?v.accent:'',buttonShape:['square','rounded','pill'].includes(v.buttonShape)?v.buttonShape:NX_DEFAULT.buttonShape,buttonSize:['compact','comfortable','large'].includes(v.buttonSize)?v.buttonSize:NX_DEFAULT.buttonSize,buttonStyle:['subtle','balanced','solid'].includes(v.buttonStyle)?v.buttonStyle:NX_DEFAULT.buttonStyle,insightColumns:v.insightColumns==='auto'?'auto':[1,2,3].includes(Number(v.insightColumns))?String(Number(v.insightColumns)):'auto',insightDensity:['compact','comfortable','spacious'].includes(v.insightDensity)?v.insightDensity:NX_DEFAULT.insightDensity,
    pageWidth:nxClamp(v.pageWidth,760,1800,NX_DEFAULT.pageWidth),pageAside:nxClamp(v.pageAside,220,440,NX_DEFAULT.pageAside),pageColumnGap:nxClamp(v.pageColumnGap,4,40,NX_DEFAULT.pageColumnGap),pageCoverWidth:nxClamp(v.pageCoverWidth,72,240,NX_DEFAULT.pageCoverWidth),pageSectionGap:nxClamp(v.pageSectionGap,4,32,NX_DEFAULT.pageSectionGap),pageLayout:['columns','stacked'].includes(v.pageLayout)?v.pageLayout:NX_DEFAULT.pageLayout
  }}catch(_){return {...NX_DEFAULT}}};
  let nxCfg=nxRead(nxActiveTracker),nxReturnFocus=null;
  const nxSave=()=>{try{localStorage.setItem(nxStorageKey(nxActiveTracker),JSON.stringify(nxCfg))}catch(_){}};
  addEventListener('shelf:trackerchange',e=>{
    const next=String(e.detail&&e.detail.trackerId||'all');
    if(next===nxActiveTracker)return;
    nxActiveTracker=next;nxCfg=nxRead(nxActiveTracker);nxApply();nxDraw();
  });
  document.addEventListener('click',e=>{
    if(!e.target.closest('[data-trk]'))return;
    setTimeout(()=>{const next=nxTrackerId();if(next!==nxActiveTracker){nxActiveTracker=next;nxCfg=nxRead(nxActiveTracker);nxApply();nxDraw()}},0);
  });
  const nxUnits={width:'px',card:'px',gap:'px',rowGap:'px',pageGap:'px',pageWidth:'px',pageAside:'px',pageColumnGap:'px',pageCoverWidth:'px',pageSectionGap:'px',radius:'px',font:'%',titleScale:'%',coverZoom:'%',coverBrightness:'%',coverSaturation:'%',coverContrast:'%',coverPosition:'%',border:'%',shadow:'%',navScale:'%',titleWeight:'',titleSpacing:'em',titleLineHeight:'%',hoverLift:'px'};
  const nxFormat=(key,value)=>{const n=Number(value);return (key==='titleSpacing'?n.toFixed(2):String(n))+(nxUnits[key]||'')};
  function nxApply(){
    const r=document.documentElement;
    const vars=[
      ['--nx-content-width',nxCfg.width+'px'],['--nx-card-min',nxCfg.card+'px'],['--nx-card-gap',nxCfg.gap+'px'],['--nx-row-gap',nxCfg.rowGap+'px'],['--nx-radius',nxCfg.radius+'px'],['--nx-font-scale',nxCfg.font/100],
      ['--nx-page-gap',nxCfg.pageGap+'px'],['--nx-cover-zoom',nxCfg.coverZoom/100],['--nx-cover-brightness',nxCfg.coverBrightness+'%'],['--nx-cover-saturation',nxCfg.coverSaturation+'%'],['--nx-cover-contrast',nxCfg.coverContrast+'%'],['--nx-cover-position',nxCfg.coverPosition+'%'],
      ['--nx-border-opacity',nxCfg.border+'%'],['--nx-shadow-strength',nxCfg.shadow+'%'],['--nx-page-width',nxCfg.pageWidth+'px'],['--nx-page-aside-width',nxCfg.pageAside+'px'],['--nx-page-column-gap',nxCfg.pageColumnGap+'px'],['--nx-page-cover-width',nxCfg.pageCoverWidth+'px'],['--nx-page-section-gap',nxCfg.pageSectionGap+'px'],['--nx-nav-font',(13*nxCfg.navScale/100)+'px'],['--nx-title-scale',nxCfg.titleScale/100],['--nx-title-lines',nxCfg.titleLines],['--nx-title-weight',nxCfg.titleWeight],['--nx-title-spacing',nxCfg.titleSpacing+'em'],['--nx-title-line-height',nxCfg.titleLineHeight/100],['--nx-hover-lift',nxCfg.hoverLift+'px']
    ];
    vars.forEach(([k,val])=>r.style.setProperty(k,val));
    const page=$('#page'),titlePage=/^#t-\d+$/.test(location.hash);
    r.style.setProperty('--nx-content-width',(titlePage?nxCfg.pageWidth:nxCfg.width)+'px');
    r.style.setProperty('--nx-grid-template','repeat(auto-fill,minmax(var(--nx-card-min),1fr))');
    r.style.setProperty('--nx-cover-ratio',({portrait:'257/362',hybrid:'5/6',landscape:'4/3'})[nxCfg.coverRatio]);
    r.dataset.nxDensity=nxCfg.density;r.dataset.nxColumns=nxCfg.columns;r.dataset.nxCoverRatio=nxCfg.coverRatio;const body=document.body;if(body){body.dataset.nxButtonShape=nxCfg.buttonShape;body.dataset.nxButtonSize=nxCfg.buttonSize;body.dataset.nxButtonStyle=nxCfg.buttonStyle;body.dataset.nxInsightDensity=nxCfg.insightDensity;body.dataset.nxInsightColumns=nxCfg.insightColumns;body.style.setProperty('--nx-insight-columns',nxCfg.insightColumns==='auto'?'repeat(auto-fit,minmax(min(100%,300px),1fr))':'repeat('+nxCfg.insightColumns+',minmax(0,1fr))')}if(/^#[0-9a-f]{6}$/i.test(nxCfg.accent)){r.style.setProperty('--acc',nxCfg.accent,'important');r.style.setProperty('--nx-accent',nxCfg.accent)}else{r.style.removeProperty('--acc');r.style.removeProperty('--nx-accent')}r.dataset.nxCoverFit=nxCfg.coverFit;if(page)page.dataset.nxPageLayout=nxCfg.pageLayout;r.dataset.nxShowBadges=String(nxCfg.showBadges);r.dataset.nxShowChapters=String(nxCfg.showChapters);r.dataset.nxShowTitle=String(nxCfg.showTitle);
  }
  const nxOnTitlePage=()=>/^#t-\d+$/.test(location.hash);
  function nxDraw(){
    const host=$('#nx_c_content');if(!host)return;
    if(nxOnTitlePage()){
      const ranges=[['pageWidth','Page content width',760,1800,20],['pageAside','Sidebar width',220,440,10],['pageColumnGap','Column spacing',4,40,1],['pageCoverWidth','Cover width',72,240,4],['pageSectionGap','Section spacing',4,32,1]];
      const slider=r=>'<label class="nx-c-control"><span>'+r[1]+'</span><output>'+nxFormat(r[0],nxCfg[r[0]])+'</output><input type="range" data-nx-value="'+r[0]+'" min="'+r[2]+'" max="'+r[3]+'" step="'+r[4]+'" value="'+nxCfg[r[0]]+'"></label>';
      const tiles=(key,items)=>'<div class="nx-c-options" role="group" aria-label="'+key+'">'+items.map(([v,l])=>'<button type="button" data-nx-choice="'+key+'" data-nx-option="'+v+'" aria-pressed="'+(nxCfg[key]===v)+'">'+l+'</button>').join('')+'</div>';
      host.innerHTML='<section class="nx-c-group"><h3>Title Page</h3><div class="nx-c-range-grid">'+ranges.map(slider).join('')+'</div><b class="nx-c-subhead">Page layout</b>'+tiles('pageLayout',[['columns','Content + sidebar'],['stacked','Stacked']])+'</section><section class="nx-c-group"><button type="button" data-nx-action="page-layout">Edit page blocks</button></section>';
      nxApply();return;
    }
    const ranges=[
      ['width','Content width',760,1800,20],['card','Minimum cover width',100,280,1],['gap','Column spacing',4,36,1],['rowGap','Row spacing',8,48,1],['pageGap','Section spacing',0,48,1],
      ['radius','Cover corner rounding',0,24,1],['font','Interface text scale',85,125,1],['titleScale','Card title size',85,130,1],['titleWeight','Title weight',400,800,100],['titleSpacing','Title letter spacing',-0.04,0.12,0.01],['titleLineHeight','Title line height',100,160,1],
      ['coverZoom','Cover zoom',85,140,1],['coverBrightness','Cover brightness',60,140,1],['coverSaturation','Cover saturation',0,160,1],['coverContrast','Cover contrast',70,140,1],['coverPosition','Cover vertical position',0,100,1],['border','Border strength',0,100,1],['shadow','Shadow depth',0,100,1],
      ['hoverLift','Hover lift',0,12,1],['navScale','Navigation scale',85,125,1]
    ];
    const slider=r=>'<label class="nx-c-control"><span>'+r[1]+'</span><output>'+nxFormat(r[0],nxCfg[r[0]])+'</output><input type="range" data-nx-value="'+r[0]+'" min="'+r[2]+'" max="'+r[3]+'" step="'+r[4]+'" value="'+nxCfg[r[0]]+'"></label>';
    const tiles=(key,items)=>'<div class="nx-c-options" role="group" aria-label="'+key+'">'+items.map(([v,l])=>'<button type="button" data-nx-choice="'+key+'" data-nx-option="'+v+'" aria-pressed="'+(nxCfg[key]===v)+'">'+l+'</button>').join('')+'</div>';
    const toggle=(key,label)=>'<label><input type="checkbox" data-nx-toggle="'+key+'" '+(nxCfg[key]?'checked':'')+'>'+label+'</label>';
    host.innerHTML='<section class="nx-c-group"><h3>Library</h3><div class="nx-c-range-grid">'+ranges.slice(0,5).map(slider).join('')+'</div></section>'+
      '<section class="nx-c-group"><h3>Cards &amp; titles</h3><div class="nx-c-range-grid">'+ranges.slice(5,11).map(slider).join('')+'</div><label class="nx-c-select">Title lines <select data-nx-select="titleLines">'+[1,2,3,4].map(n=>'<option value="'+n+'" '+(nxCfg.titleLines===n?'selected':'')+'>'+n+'</option>').join('')+'</select></label></section>'+
      '<section class="nx-c-group"><h3>Cover appearance</h3><div class="nx-c-range-grid">'+ranges.slice(11,18).map(slider).join('')+'</div><b class="nx-c-subhead">Shape</b>'+tiles('coverRatio',[['portrait','Portrait'],['hybrid','Hybrid'],['landscape','Landscape']])+'<b class="nx-c-subhead">Image fit</b>'+tiles('coverFit',[['cover','Fill'],['contain','Fit']])+'</section>'+
      '<section class="nx-c-group"><h3>Interaction &amp; details</h3><div class="nx-c-range-grid">'+slider(ranges[18])+slider(ranges[19])+'</div><div class="nx-c-switches">'+toggle('showTitle','Titles')+toggle('showBadges','Badges')+toggle('showChapters','Chapter details')+'</div></section>'+
      '<section class="nx-c-group nx-c-density"><h3>Density</h3>'+tiles('density',[['compact','Compact'],['comfortable','Comfortable'],['spacious','Spacious']])+'<b class="nx-c-subhead">Library columns</b>'+tiles('columns',[['auto','Automatic'],['2','2'],['3','3'],['4','4'],['5','5'],['6','6']])+'</section>'+
      '<section class="nx-c-group"><h3>Website appearance</h3><label class="nx-c-color"><span>Accent colour</span><input type="color" data-nx-accent value="'+(nxCfg.accent||'#7c9cff')+'"><button type="button" data-nx-accent-clear>Use theme colour</button></label><b class="nx-c-subhead">Button shape</b>'+tiles('buttonShape',[['square','Square'],['rounded','Rounded'],['pill','Pill']])+'<b class="nx-c-subhead">Button size</b>'+tiles('buttonSize',[['compact','Compact'],['comfortable','Comfortable'],['large','Large']])+'<b class="nx-c-subhead">Button style</b>'+tiles('buttonStyle',[['subtle','Subtle'],['balanced','Balanced'],['solid','Solid']])+'</section>'+
      '<section class="nx-c-group"><h3>Data Insights</h3><b class="nx-c-subhead">Card columns</b>'+tiles('insightColumns',[['auto','Automatic'],['1','1'],['2','2'],['3','3']])+'<b class="nx-c-subhead">Density</b>'+tiles('insightDensity',[['compact','Compact'],['comfortable','Comfortable'],['spacious','Spacious']])+'<p class="nx-c-note">These settings change presentation only. Your reading records and statistics stay unchanged.</p></section>';
    nxApply();
  }
  function nxOpen(){
    let p=$('#nx_customizer');
    if(!p){
      p=document.createElement('dialog');p.id='nx_customizer';
      p.setAttribute('aria-label','Customise workspace');
      p.innerHTML='<header class="nx-c-head"><div class="nx-c-heading"><h3 id="nx_c_title">Workspace<small>Customise your Library and Title Page</small></h3><button type="button" data-nx-reset>Reset</button></div><div class="nx-c-actions"><button type="button" data-nx-minimize aria-label="Minimise workspace" aria-expanded="true" title="Minimise">—</button><button type="button" data-nx-close aria-label="Close workspace" title="Close">×</button></div></header><div class="nx-c-window"><div id="nx_c_content" class="nx-c-content"></div></div>';
      document.body.append(p);
      /* js/22-window-manager.js supplies shared drag, resize, pinch, stacking and geometry persistence. */
      p.addEventListener('click',e=>{
        if(e.target.closest('[data-nx-close]')){nxClose();return}
        const min=e.target.closest('[data-nx-minimize]');
        if(min){
          const minimized=p.classList.toggle('is-minimized');
          min.setAttribute('aria-expanded',String(!minimized));
          min.setAttribute('aria-label',minimized?'Restore workspace':'Minimise workspace');
          min.title=minimized?'Restore':'Minimise';min.textContent=minimized?'□':'—';
          if(minimized){
            p.dataset.nxRestoreWidth=p.style.width||'';
            p.dataset.nxRestoreHeight=p.style.height||'';
            p.style.setProperty('width','min(360px, calc(100vw - 28px))','important');p.style.setProperty('height','auto','important');
          }else{
            if(p.dataset.nxRestoreWidth)p.style.setProperty('width',p.dataset.nxRestoreWidth,'important');else p.style.removeProperty('width');
            if(p.dataset.nxRestoreHeight)p.style.setProperty('height',p.dataset.nxRestoreHeight,'important');else p.style.removeProperty('height');
          }
          return;
        }
        const choice=e.target.closest('[data-nx-choice]');
        if(choice){nxCfg[choice.dataset.nxChoice]=choice.dataset.nxOption;nxSave();nxDraw();return}
        if(e.target.closest('[data-nx-reset]')){const keys=nxOnTitlePage()?NX_PAGE_KEYS:NX_LIBRARY_KEYS;keys.forEach(k=>nxCfg[k]=NX_DEFAULT[k]);nxSave();nxApply();nxDraw();toast(nxOnTitlePage()?'Title Page reset':'Workspace reset');return}
        if(e.target.closest('[data-nx-accent-clear]')){nxCfg.accent='';nxSave();nxApply();nxDraw();return}
        if(e.target.closest('[data-nx-action="page-layout"]')){if(window.STUDIO&&typeof window.STUDIO.openLayout==='function')window.STUDIO.openLayout();else toast('Page layout editor is unavailable');return}
      });
      p.addEventListener('input',e=>{
        const i=e.target;
        if(i.matches('[data-nx-accent]')){nxCfg.accent=i.value;nxSave();nxApply();return}
        if(i.matches('[data-nx-value]')){
          const k=i.dataset.nxValue;nxCfg[k]=Number(i.value);
          const o=i.parentElement.querySelector('output');
          if(o)o.textContent=nxFormat(k,i.value);
          nxSave();nxApply();return;
        }
        if(i.matches('[data-nx-toggle]')){nxCfg[i.dataset.nxToggle]=i.checked;nxSave();nxApply();return}
        if(i.matches('[data-nx-select]')){nxCfg[i.dataset.nxSelect]=Number(i.value);nxSave();nxApply()}
      });
      p.addEventListener('change',e=>{const i=e.target;if(i.matches('[data-nx-select]')){nxCfg[i.dataset.nxSelect]=Number(i.value);nxSave();nxApply()}});
      p.addEventListener('keydown',e=>{
        if(e.key==='Escape'){e.preventDefault();nxClose();return}
        if(e.key!=='Tab')return;
        const focusable=$$('button:not(:disabled),input:not(:disabled),select:not(:disabled)',p).filter(el=>!el.hidden&&el.getClientRects().length);
        if(!focusable.length){e.preventDefault();return}
        const first=focusable[0],last=focusable[focusable.length-1];
        if(e.shiftKey&&(document.activeElement===first||!p.contains(document.activeElement))){e.preventDefault();last.focus()}
        else if(!e.shiftKey&&(document.activeElement===last||!p.contains(document.activeElement))){e.preventDefault();first.focus()}
      });
    }
    nxReturnFocus=document.activeElement;
    if(p.classList.contains('is-minimized')){
      p.classList.remove('is-minimized');
      if(p.dataset.nxRestoreWidth)p.style.setProperty('width',p.dataset.nxRestoreWidth,'important');else p.style.removeProperty('width');
      if(p.dataset.nxRestoreHeight)p.style.setProperty('height',p.dataset.nxRestoreHeight,'important');else p.style.removeProperty('height');
      const min=$('[data-nx-minimize]',p);
      if(min){min.setAttribute('aria-expanded','true');min.setAttribute('aria-label','Minimise workspace');min.title='Minimise';min.textContent='—'}
    }
    if(!p.open)p.show();
    nxDraw();
    $('button[data-nx-close]',p).focus({preventScroll:true});
  }
  function nxClose(){const p=$('#nx_customizer');if(p&&p.open)p.close();if(nxReturnFocus&&nxReturnFocus.isConnected)nxReturnFocus.focus({preventScroll:true});else $('#nx_customize')?.focus({preventScroll:true});nxReturnFocus=null}
  const nxButton=document.createElement('button');nxButton.id='nx_customize';nxButton.type='button';nxButton.innerHTML='<span aria-hidden="true">✎</span><span>Customise</span>';nxButton.setAttribute('aria-label','Customise workspace layout and appearance');nxButton.title='Customise workspace (Ctrl/⌘ + Shift + E)';nxButton.onclick=nxOpen;document.body.append(nxButton);
  nxApply();addEventListener('hashchange',()=>{nxApply();if($('#nx_customizer')?.open)nxDraw()});
  addEventListener('keydown',e=>{if((e.ctrlKey||e.metaKey)&&e.shiftKey&&e.key.toLowerCase()==='e'&&!e.target.closest('input,textarea,select,[contenteditable]')){e.preventDefault();nxOpen()}});

})();
