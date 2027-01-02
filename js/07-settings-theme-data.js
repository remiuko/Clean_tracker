/* Manhwa shelf - Theme palette, One Data page, settings pop-up, home section order */
/**
 * Menus, sidebar pages, themes and collections. Wrapped so its names stay private.
 */
(() => {
const get=(k,d)=>{try{return localStorage.getItem('shelf.ui.'+k)??d}catch(e){return d}},put=(k,v)=>{try{localStorage.setItem('shelf.ui.'+k,v)}catch(e){}};
const cols=()=>{try{return JSON.parse(get('cols','[]'))}catch(e){return[]}},saveCols=c=>put('cols',JSON.stringify(c));
/** A collection holds title IDs. Entries saved before IDs, or not in the library, are names. */
const colTitle=t=>list.find(m=>m.id===t)||list.find(m=>m.title===t);
addEventListener('shelf-ids-added',()=>saveCols(cols().map(c=>({...c,t:c.t.map(t=>colTitle(t)?.id||t)}))));
const THEMES={
 "Main":{"dark":["#191A1C","#202225","#151618","#34363A","#AB98EF","#F2F2F3","#B0B2B8","#AB98EF"],"light":["#F4F7FA","#FFFFFF","#14181F","#475263","#0B7285","#6366F1"]},
 "GitHub":{"light":["#FFFFFF","#F6F8FA","#1F2328","#59636E","#0969DA","#1F883D"],"dark":["#0D1117","#161B22","#E6EDF3","#8D96A0","#2F81F7","#3FB950"]},
 "Ukiyo-e":{"dark":["#111824","#172133","#0C111B","#31445E","#D9553F","#ECE3D2","#B7C0CE","#4B76A8"],"light":["#EFE7D8","#F6EFE2","#1F1B18","#5C544B","#C83E2B","#26466D"]},
 "PS1 CRT":{"dark":["#292c31","#383b40","#202225","#65696e","#99c9fb","#fafafa","#d0d5dc","#8bdad2"],"light":["#c8c8c8","#d4d4d4","#eeeeee","#838383","#113679","#121212","#333333","#07585b"]},
};
Object.assign(THEMES, {"Comick": {"light": ["#F8FAFC", "#FFFFFF", "#0F172A", "#64748B", "#0284C7", "#6366F1"], "dark": ["#0F172A", "#1E293B", "#E2E8F0", "#94A3B8", "#38BDF8", "#818CF8"]}}, window.ShelfEditions?.palettes);
const THEME_SKIN={
 "Main":["main","Default"],
 "GitHub":["github","Code host"],
 "Ukiyo-e":["ukiyoe","Woodblock"],
 "PS1 CRT":["ps1","90s desktop"],
 "Comick":["comick","Manga reader"],
 ...window.ShelfEditions?.skins
};
const DEF='Main',mode_=()=>get('mode','dark')==='light'?'light':'dark';
const activeThemeName=()=>{const n=get('theme',DEF);return n==='Custom'||THEMES[n]?n:DEF};
const hx=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)),mix=(a,b,p)=>{const x=hx(a),y=hx(b);return'#'+x.map((v,i)=>Math.round(v+(y[i]-v)*p).toString(16).padStart(2,'0')).join('')};
/** Returns [bg, surface, well, line, accent, text, text2, accent2] for the saved theme and mode. */
const build=(p,lt)=>[p[0],p[1],lt?mix(p[0],p[2],.05):mix(p[0],'#000000',.3),mix(p[1],p[2],lt?.16:.14),p[4],p[2],p[3],p[5]];
const pal=(n,m)=>{const p=(THEMES[n]||THEMES[DEF])[m];return p.length>6?p:build(p,m==='light')};
const customPalette=()=>{
  const values=get('custom','').split(',');
  return ['#0F131A','#161B24','#66e3f5'].map((d,i)=>/^#[0-9a-f]{6}$/i.test(values[i])?values[i]:d);
};
const theme=()=>{const n=activeThemeName();if(n==='Custom'){const c=customPalette();return[c[0],c[1],c[0],c[1],c[2]]}return pal(n,mode_())};
let themeBg=document.getElementById('theme_bg');if(!themeBg){themeBg=document.createElement('div');themeBg.id='theme_bg';themeBg.setAttribute('aria-hidden','true');document.body.prepend(themeBg)}
// Keep each logical section together, including nodes added after startup.
const SECS={
 sc:['Showcase','#sc'],
 ranking:['Rankings','#shelf-ranking'],resume:['Continue reading','#shelf-resume'],nextUp:['Up next','#shelf-nextUp'],
 head:['Library heading','.head'],folders:['Folders','#tabrow'],filters:['Advanced filters','.find'],
 sort:['Sort & view','.bar'],list:['Title list','#note,#ar_top,#list,#library-pages'],demo:['Demo & backup','#io']
};
const order=()=>{
 const keys=[...new Set(get('order','').split(','))].filter(k=>Object.hasOwn(SECS,k));
 if(!keys.length)return Object.keys(SECS);
 const missing=['ranking','resume','nextUp'].filter(k=>!keys.includes(k));
 const before=keys.filter(k=>k==='head'||k==='folders')[0];
 keys.splice(before?keys.indexOf(before):keys.length,0,...missing);
 return [...new Set([...keys,...Object.keys(SECS)])]
};
const hidden=()=>get('hide','').split(',').filter(k=>Object.hasOwn(SECS,k));
function arrangeHome(){
 const lib=$('#lib'),h=hidden();
 // The tracker script wraps the tabs and Add button after the initial render.
 if($('#tabrow')) $('#tabs').classList.remove('um-hide');
 for(const key of order()){
   const selector=key==='folders'&&!$('#tabrow')?'#tabs':SECS[key][1];
   const nodes=[...lib.children].filter(node=>node.matches(selector));
   for(const node of nodes){
     lib.append(node);
     node.classList.toggle('um-hide',h.includes(key));
   }
 }
}
window.HOME={
 sections:SECS,order,hidden,arrangeHome,
 setOrder(keys){put('order',keys.join(','));arrangeHome();draw()},
 setHidden(keys){put('hide',keys.join(','));arrangeHome();draw()},
 reset(){put('order','');put('hide','');arrangeHome()}
};
const GEAR='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.7 3.2q.2-1 1.2-1h2.2q1 0 1.2 1l.4 1.8 2.1 1.2 1.8-.5q1-.3 1.5.6l1.1 1.9q.5.9-.2 1.6l-1.3 1.3v1.8l1.3 1.3q.7.7.2 1.6l-1.1 1.9q-.5.9-1.5.6l-1.8-.5-2.1 1.2-.4 1.8q-.2 1-1.2 1h-2.2q-1 0-1.2-1L9.3 19l-2.1-1.2-1.8.5q-1 .3-1.5-.6l-1.1-1.9q-.5-.9.2-1.6l1.3-1.3v-1.8L3 9.8q-.7-.7-.2-1.6l1.1-1.9q.5-.9 1.5-.6l1.8.5L9.3 5Z"/><circle cx="12" cy="12" r="3.3"/></svg>';
const svgi=b=>'<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">'+b+'</svg>';
const MI={edit:svgi('<path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4"/>'),profile:svgi('<circle cx="12" cy="8" r="4"/><path d="M4 20c0-4 3.6-6 8-6s8 2 8 6"/>'),followed:svgi('<path d="M6 3h12v18l-6-4-6 4z"/>'),collections:svgi('<path d="M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2z"/>'),plugins:svgi('<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>'),io:svgi('<path d="M12 16V4M7 9l5-5 5 5M4 20h16"/>'),reviews:svgi('<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>'),settings:GEAR.replace('<svg ','<svg class="ic" ')};
const mrow=(k,l)=>`<button type="button" role="menuitem" class="mi" data-go="${k}"><span class="um-ri">${MI[k]||''}</span><span>${l}</span></button>`;
const TABS2=[['edit','Edit profile'],['profile','My profile'],['followed','Followed titles'],['collections','Collections'],['io','Upload / Import'],['settings','Settings']];
const el=(tag,id,cls)=>{const e=document.createElement(tag);if(id)e.id=id;if(cls)e.className=cls;return e};
const um=el('div','','um');um.innerHTML='<button id="um_set" type="button" aria-label="Settings" title="Settings">'+GEAR+'</button><button id="um_me" type="button" aria-label="Account menu" aria-haspopup="menu" aria-expanded="false"></button>';$('#nav').append(um);
const pop=el('div','um_pop','pop');pop.setAttribute('role','menu');pop.setAttribute('aria-label','Account menu');pop.hidden=true;document.body.append(pop);
const me=el('section','me');me.hidden=true;me.innerHTML='<div class="crumb" id="me_trail" aria-label="Breadcrumb"></div><div id="me_hd"></div><nav class="snav" aria-label="Profile sections"></nav><div id="me_body"></div>';$('main').append(me);
/* Plug-ins and unified Reviews pages. */
const dp=el('section','dp');dp.hidden=true;dp.innerHTML='<div class="crumb" id="dp_trail" aria-label="Breadcrumb"></div><div class="dp-grid"><nav id="dp_nav" class="snav" aria-label="Plug-ins and reviews"></nav><div id="dp_body"></div></div>';$('main').append(dp);
const DT=[['reviews','Reviews',MI.reviews],['genome','Taste Genome',ICN.feather],['constellation','Title Graph','<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="16" r="3"/><circle cx="12" cy="5" r="3"/><circle cx="20" cy="15" r="2"/><path d="M7 14l4-6m3-1 5 6M8 16l10-1"/></svg>'],['dashboard','Tracker Insights',ICN.trend],['lab','Plugin Lab','<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 3h6m-5 0v7L4 20q0 1 2 1h12q2 0 2-1l-6-10V3M8 14h8"/></svg>']];
const loadLab=()=>import('./plugin-lab.js?v=220');
const hasLabBackground=(target='background')=>{try{return !!localStorage.getItem('ct.lab.'+target)}catch{return false}};
function resetLabBackground(target){
  for(const key of target?[target]:['background','showcase','covers','library','chart']){
    try{localStorage.removeItem('ct.lab.'+key)}catch{}
    window.dispatchEvent(new Event('lab-'+key+'-clear'));
  }
}
const views={
  lab:()=>loadLab().then(m=>m.renderLab),
  reviews:async()=>reviewStudio.render,
  dashboard:()=>import('./tracker-insights.js?v=194').then(m=>m.openInsights),
  genome:()=>import('./taste-genome.js?v=216').then(m=>m.renderGenome),
  constellation:()=>import('./constellation.js?v=216').then(m=>m.renderMap)
};
const plugins=window.CleanTrackerPlugins;
const optionalViews=DT.filter(([id])=>id!=='reviews');
const enabled=id=>!plugins||plugins.isEnabled(id);
function openPlugins(){
  const view=optionalViews.find(([id])=>enabled(id));
  if(view)location.hash='#data/'+view[0];
  else modal('plugins');
}
window.openTrackerPlugins=openPlugins;
const events=new EventTarget();
function viewServices(signal){
  return Object.freeze({
    version:1,
    theme:()=>({name:activeThemeName(),mode:mode_()}),
    titles:()=>{
      signal.throwIfAborted();
      return list.map(({title,status,read})=>({title,status,read}));
    },
    on:(name,handler)=>events.addEventListener(name,handler,{signal}),
    frame(callback){
      if(signal.aborted)return;
      const cancel=()=>cancelAnimationFrame(id);
      const id=requestAnimationFrame(time=>{
        signal.removeEventListener('abort',cancel);
        if(!signal.aborted)callback(time);
      });
      signal.addEventListener('abort',cancel,{once:true});
    },
    openDialog(label,content){
      signal.throwIfAborted();
      const dialog=el('dialog'), close=el('button');
      dialog.setAttribute('aria-label',label);
      close.type='button';
      close.textContent='Close';
      close.onclick=()=>dialog.close();
      dialog.append(content,close);
      document.body.append(dialog);
      const dispose=()=>dialog.remove();
      signal.addEventListener('abort',dispose,{once:true});
      dialog.onclose=()=>{
        signal.removeEventListener('abort',dispose);
        dispose();
      };
      dialog.showModal();
      return dialog;
    }
  });
}
function toggleView(id){
  if(!optionalViews.some(([key])=>key===id))return;
  const next=!enabled(id);
  const key='plugin.'+id;
  put(key,next?'on':'off');
  if(get(key,'')!==(next?'on':'off'))return toast('Could not save plug-in setting');
  plugins.setEnabled(id,next);
  if(id==='dashboard')window.dispatchEvent(new Event('tracker-chart-update'));
  if(id==='lab'&&!next)resetLabBackground();
  if(!next)panels.get(id).replaceChildren();
  if(location.hash.startsWith('#data/'))showData(location.hash.slice(6));
  modal('plugins');
  dlg.querySelector('[data-plugin="'+id+'"]')?.focus();
}

// Sample browser frame intervals on demand. Never run an idle monitor.
const samples=[];
let measuring=false;
function displayContext(){
  const effect=document.querySelector('[data-tp="'+SCP.tpl+'"]')?.textContent.trim()||'Effect '+SCP.tpl;
  return [activeThemeName(),mode_(),effect,window.FX?.animOn()?'Animated':'Still',get('effectQuality','standard')].join(' · ');
}
function measureFrames(){
  if(measuring)return;
  const label=displayContext(), gaps=[];
  let first,last,request;
  measuring=true;
  function stop(message){
    cancelAnimationFrame(request);
    measuring=false;
    document.removeEventListener('visibilitychange',hidden);
    samples.unshift({label,message});
    samples.length=Math.min(samples.length,6);
    if(dlg.open&&pg==='plugins')modal(pg);
  }
  function hidden(){if(document.hidden)stop('Cancelled while hidden')}
  function frame(t){
    if(!measuring)return;
    first??=t;
    if(last!=null)gaps.push(t-last);
    last=t;
    if(t-first<5000){request=requestAnimationFrame(frame);return}
    if(label!==displayContext())return stop('Display changed during measurement');
    const fps=Math.round(gaps.length*1000/(t-first));
    const slow=gaps.filter(ms=>ms>33.34).length;
    stop(fps+' fps · '+slow+' frames over 33 ms');
  }
  document.addEventListener('visibilitychange',hidden);
  request=requestAnimationFrame(frame);
  modal('plugins');
}
function pluginSettings(){
  const controls=optionalViews.map(([id,label,icon])=>{
    const on=enabled(id);
    return row('data-plugin="'+id+'" role="switch" aria-checked="'+on+'"',label,'',on?'On':'Off',icon);
  }).join('');
  const history=samples.map(({label,message})=>'<p><small>'+esc(label)+'</small><br>'+esc(message)+'</p>').join('');
  return '<h4>Optional views</h4>'+controls+
    (enabled('lab')?row('data-open-lab','Open Plugin Lab'):'')+
    (hasLabBackground()?row('data-reset-lab','Restore background'):'')+
    (hasLabBackground('covers')?row('data-reset-covers','Restore covers'):'')+
    (hasLabBackground('showcase')?row('data-reset-showcase','Restore Showcase'):'')+
    (hasLabBackground('library')?row('data-reset-library','Restore layout'):'')+
    (hasLabBackground('chart')?row('data-reset-chart','Remove chart'):'')+
    '<h4>Display performance</h4><p>'+esc(displayContext())+'</p>'+
    '<p><small>Measures the whole page for five seconds. Compare themes and effects under similar conditions. Results last until reload.</small></p>'+
    row('data-measure'+(measuring?' disabled':''),measuring?'Measuring…':'Measure frame rate','','',ICN.trend)+
    '<div aria-live="polite">'+history+'</div>';
}
const panels=new Map();
for(const key of Object.keys(views)){
  plugins?.register(key,views[key],viewServices);
  if(key!=='reviews'&&get('plugin.'+key,'on')==='off')plugins?.setEnabled(key,false);
  const host=el('div',key);
  host.hidden=true;
  $('#dp_body').append(host);
  panels.set(key,host);
}

if(enabled('lab')&&(hasLabBackground()||hasLabBackground('covers')||hasLabBackground('showcase')||hasLabBackground('library')||hasLabBackground('chart'))){
  loadLab().then(m=>enabled('lab')&&m.restoreBackground()).catch(()=>resetLabBackground());
}

function renderTrail(node,label){
  if(!node)return;
  node.innerHTML=`<a href="#lib" data-trail="lib">Library</a><span aria-hidden="true">/</span><span aria-current="page">${esc(label)}</span>`;
}
$('.skip-link')?.addEventListener('click',e=>{
  e.preventDefault();
  $('#main-content').focus();
});
function syncNavCurrent(){
  const h=location.hash||'';
  const cur=/^#data\/reviews/.test(h)?'reviews':/^#data\//.test(h)?'plugins':/^#(me\/|profile)/.test(h)?'profile':'lib';
  document.querySelectorAll('#nav .nl [data-nav]').forEach(b=>{
    const on=b.dataset.nav===cur;
    b.classList.toggle('on',on);
    if(on)b.setAttribute('aria-current','page');
    else b.removeAttribute('aria-current');
  });
}

async function refreshPanel(key){
  const host=panels.get(key);
  if(host.busy || location.hash!=='#data/'+key)return;
  if(!enabled(key)){
    host.innerHTML='<p>This plug-in is turned off.</p><button type="button" data-pg="plugins">Manage plug-ins</button>';
    return;
  }
  const request=host.busy=Symbol();
  try {
    if(plugins)await plugins.render(key,host);
    else {
      const render=await views[key]();
      if(location.hash==='#data/'+key)await render(host);
    }
  }catch(err){
    console.error(err);
    host.textContent='Could not load this view. Please reload the page.';
  }finally{if(host.busy===request)host.busy=false}
}
addEventListener('hashchange',()=>{
  for(const [key,host] of panels){
    if(location.hash!=='#data/'+key){
      plugins?.deactivate(key);
      host.busy=false;
    }
  }
});
let dpOn=false;
function giveBack(){const ins=$('#ins'),tr=$('#trends'),st=$('#stats');
if(dp.contains(st))$('#warn').before(st);
if(dp.contains(ins)){$('#lib').append(ins);ins.hidden=true;ins.removeAttribute('data-show');arrangeHome()}
if(dp.contains(tr)){$('#page').after(tr);tr.hidden=true}}
function showData(k){
const classic=['insights','analytics','trends'].includes(k);
if(!classic&&!DT.some(x=>x[0]===k))k='reviews';
['#lib','#page','#trends'].forEach(q=>$(q).hidden=true);pop.hidden=true;$('#um_me').setAttribute('aria-expanded','false');me.hidden=true;
const activeLabel=classic?k[0].toUpperCase()+k.slice(1):(DT.find(x=>x[0]===k)||DT[0])[1];
renderTrail($('#dp_trail'),activeLabel);
$('#dp_nav').innerHTML=DT.filter(([id])=>enabled(id)).map(([v,l,ic])=>`<button type="button" data-gd="${v}" class="mi ${v===k?'on':''}" ${v===k?'aria-current="page"':''}><span class="um-ri">${ic}</span><span>${l}</span></button>`).join('');
const nav=$('#dp_nav'),selected=nav.querySelector('[aria-current="page"]');
if(selected&&nav.scrollWidth>nav.clientWidth){
  nav.scrollLeft+=selected.getBoundingClientRect().left-nav.getBoundingClientRect().left-(nav.clientWidth-selected.offsetWidth)/2;
}
const ins=$('#ins'),tr=$('#trends');
ins.hidden=tr.hidden=true;
for(const [key,host] of panels)host.hidden=k!==key;
if(!classic)refreshPanel(k);
else if(k==='trends'){
  $('#dp_body').append(tr);
  tr.hidden=false;
  window.renderTrends?.();
}else{
  $('#dp_body').append(ins);
  ins.classList.remove('um-hide');
  ins.setAttribute('data-show',k==='insights'?'i':'a');
  ins.hidden=false;
}
syncNavCurrent();
}
/* Move the real import/export buttons so their existing actions keep working. Demo buttons stay put. */
const box=el('div','iobox','opt');['#im','#gb','#ij','#jf','#xj','#xc'].forEach(s=>box.append($(s)));
const hold=el('div','um_hold');hold.hidden=true;document.body.append(hold);hold.append(box);
/** Showcase mode: one class on the page, plus the room left under the top bar for the showcase. */
let scm0=null;
function setScm(){const on=get('showcase','off')==='on',r=document.documentElement;r.classList.toggle('scmode',on);
const nh=($('#nav')||{}).offsetHeight||64,ah=Math.max(300,innerHeight-nh-44-56);r.style.setProperty('--scm-ah',ah+'px');r.style.setProperty('--scm-sh',(ah*340/430).toFixed(1)+'px');
if(scm0!==on){scm0=on;setTimeout(()=>window.renderShowcase&&renderShowcase(),60)}}
addEventListener('resize',()=>{if(scm0){setScm();clearTimeout(setScm.t);setScm.t=setTimeout(()=>window.renderShowcase&&renderShowcase(),120)}});
const initials=()=>get('name','Me').trim().split(/\s+/).map(w=>w[0]).join('').slice(0,2).toUpperCase();
function artwork(slug){
  const def=window.ShelfEditions?.backdrop(slug);
  if(!def)return null;
  const key='art.'+slug;
  const saved=get(key,def);
  const photo=slug!=='ps1';
  const choice=photo&&saved==='on'?(slug==='ukiyoe'?'fit':'fill'):saved;
  return {key,choice,photo,visible:choice!=='off'};
}
/** Applies the saved theme, then the home section order and visibility. */
function look_(){const n0=activeThemeName(),slug=n0==='Custom'?'custom':(THEME_SKIN[n0]?.[0]||'main'),t=theme(),n=parseInt(t[0].slice(1),16),light=((n>>16)*.3+((n>>8)&255)*.6+(n&255)*.1)>150;
document.documentElement.dataset.skin=slug;document.documentElement.dataset.mode=light?'light':'dark';
const art=artwork(slug),illustrated=!!art?.visible;
document.documentElement.toggleAttribute('data-fit-art',art?.choice==='fit');
document.documentElement.toggleAttribute('data-plain-theme',!!window.ShelfEditions&&!illustrated);
window.ShelfEditions?.apply(document.documentElement,slug,illustrated);
const v={'--bg':t[0],'--surf':t[1],'--well':t[2],'--line':t[3],'--ln':t[3],'--acc':t[4],'--t1':t[5]||(light?'#14181f':'#F1F5F9'),'--tx':t[5]||(light?'#14181f':'#e6e9ec'),'--t2':t[6]||(light?'#475263':'#94A3B8'),'--t3':t[6]?mix(t[6],t[0],.25):(light?'#66707f':'#6b7681'),'--acc2':t[7]||t[4]};
const hasArt=slug!=='main'&&slug!=='github'&&slug!=='comick'&&slug!=='custom';
let css=document.getElementById('um_theme');if(!css){css=el('style','um_theme');document.head.append(css)}
css.textContent=`:root,body,.sx,.th,.cm{${Object.entries(v).map(([k,x])=>k+':'+x+'!important').join(';')};color-scheme:${light?'light':'dark'}}body{background:${t[0]}!important;color:var(--t1)}${hasArt?`#nav{color:var(--t1)}.main{background:transparent!important;color:${light?'var(--t1)':'#fff'}!important}`:`#nav{background:${t[0]}!important;color:var(--t1)}.main{background:var(--bg)!important;color:${light?'var(--t1)':'#fff'}!important}`}`;
arrangeHome();$('#um_me').textContent=initials();setScm();events.dispatchEvent(new Event('themechange'))}
const MOON='<svg viewBox="0 0 24 24"><path d="M20 14.5A8 8 0 019.5 4 8 8 0 1020 14.5z"/></svg>',SUN='<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
const row=(a,title,sub,val='',ic='')=>`<button type="button" class="um-row" ${a}>${ic? `<span class="um-ri">${ic}</span>`:''}<span class="um-rt"><b>${title}</b>${sub?`<small>${sub}</small>`:''}</span><em>${val}${document.documentElement.dataset.skin==='ps1'&&a.startsWith('data-pg=')||a.startsWith('data-plugin=')||a.startsWith('data-measure')?'':' ›'}</em></button>`;
const seg=(k,cur,list)=>`<div class="um-seg">${list.map(([v,l])=>`<button type="button" data-set="${k}:${v}" aria-pressed="${v===cur}" class="${v===cur?'on':''}">${l}</button>`).join('')}</div>`;
const ratingSaves=`<button type="button" data-rating-saves class="um-row"><span class="um-ri">${ICN.chart}</span><span class="um-rt"><b>Rating saves</b></span></button>`;
const diagnostics=`<details class="um-diagnostics">
  <summary class="um-row"><span class="um-ri">${ICN.trend}</span>
    <span class="um-rt"><b>Face-Off diagnostics</b></span>
    <span class="um-chevron" aria-hidden="true"></span>
  </summary>
  <div></div>
</details>`;
document.addEventListener('toggle',e=>{
  const panel=e.target;
  if(panel.open && panel.matches('.um-diagnostics'))panel.lastElementChild.innerHTML=ARENA.diagnostics();
},true);
/** Returns the body of one settings screen: main, theme or visibility. */
function options(p='main',compact=false){
if(p==='plugins')return pluginSettings();
if(p==='theme'){
  const cur=activeThemeName(),mode=mode_(),match=get('match','off');
  const art=artwork(THEME_SKIN[cur]?.[0]);
  const colours=customPalette();
  const themeForCustom=[colours[0],colours[1],null,null,colours[2]];
  const card=n=>{
    const [key,caption]=THEME_SKIN[n]||['custom','Pick colours'];
    const selected=n===cur;
    const [bg,surface,,,accent]=n==='Custom'?themeForCustom:pal(n,mode);
    const preview=window.ShelfEditions?.preview(n,artwork(key)?.visible)||'';
    return `<button type="button" class="um-card ${selected?'on':''}" title="${n} · ${caption}" data-set="theme:${n}" ${preview} aria-pressed="${selected}">
      <i aria-hidden="true" class="sw" style="--base:${bg};--panel:${surface};--highlight:${accent}"></i>
      <span class="um-cn">${n}<small>${caption}</small></span></button>`;
  };
  const controls=cur==='Custom'
    ? '<div class="theme-colours">'+['Background','Panels','Accent'].map((label,i)=>
        `<label><input type="color" data-col="${i}" value="${colours[i]}">${label}</label>`
      ).join('')+'</div>'
    : art&&match!=='on'?seg(art.key,art.choice,art.photo?[['off','Plain'],['fit','Fit'],['fill','Fill']]:[['off','Plain'],['on','Illustrated']]):'';
  return `<div class="theme-picker">
    ${seg('mode',mode,[['dark',MOON+' Dark'],['light',SUN+' Light']])}
    ${seg('match',match,[['off','Theme colours'],['on','Match showcase']])}
    <div class="um-grid">${[...Object.keys(THEMES),'Custom'].map(card).join('')}</div>
    ${controls}
  </div>`;
}
if(p==='vis')return window.VIS?VIS.panel():'';
// Keep the original controls and event delegation inside desktop group boxes.
const group=(name,contents)=>compact && document.documentElement.dataset.skin==='ps1'
  ? '<fieldset class="desk-group"><legend>'+name+'</legend>'+contents+'</fieldset>'
  : '<h4>'+name+'</h4>'+contents;
return [
  group('Display',row('data-pg="theme"','Theme','',activeThemeName(),ICN.theme)+row('data-pg="vis"','Buttons &amp; features','',window.VIS&&VIS.count()?VIS.count()+' hidden':'All shown',ICN.sections)),
  group('Showcase mode',seg('showcase',get('showcase','off'),[['off','Off'],['on','On']])),
  group('Effects',seg('anim',get('anim',(window.matchMedia&&matchMedia('(prefers-reduced-motion:reduce)').matches)?'off':'on'),[['on','Animated'],['off','Still']])),
  group('Visual quality',seg('effectQuality',get('effectQuality','standard'),[['standard','Standard'],['high','High performance']])+'<small>Applies to every effect, background and theme. High performance looks sharper, smoother and richer, and uses more battery.</small>'),
  group('Data',row('data-dt','Plug-ins','','',ICN.chart)+(plugins?row('data-pg="plugins"','Plug-in settings','','',ICN.sections):'')),
  group('Tools',row('data-dup','Find duplicates','','',ICN.check)+ratingSaves+(compact?'':row('data-alu','Update from AniList','','',ICN.refresh)+diagnostics)),
  group('Layout',seg('view',view,[['grid',ICN.grid+' Grid'],['rows',ICN.list+' List']])),
  group('Covers',seg('q',get('q','900'),[['900',ICN.sharp+' Sharp'],['600',ICN.feather+' Light']]))
].join('')}
const dlg=el('dialog','um_dlg');dlg.setAttribute('aria-labelledby','um_title');document.body.append(dlg);const ov=el('div','um_ov');document.body.append(ov);
let pg='main';
const note=()=>{const n=$('#um_note');if(n)n.textContent=['#warn','#note'].map(q=>document.querySelector(q)?.textContent||'').filter(Boolean).join(' ')};
['#warn','#note'].forEach(q=>{const e=document.querySelector(q);if(e)new MutationObserver(note).observe(e,{childList:true,subtree:true,characterData:true})});
/** Opens or refreshes the centred pop-up. p is main, theme, visibility or io. */
function modal(p){if(pg==='vis')VIS.unmount();const same=pg===p;pg=p;const io=p==='io',sub=p==='theme'||p==='vis'||p==='plugins',y=same?dlg.querySelector('.um-body')?.scrollTop||0:0;if(box.parentNode&&dlg.contains(box))hold.append(box);
const T={plugins:'Plug-ins',main:'Settings',theme:'Theme',vis:'Buttons & features',io:'Upload / Import'}[p];
dlg.toggleAttribute('data-fixed-size',io);
dlg.innerHTML=`<header>${sub?`<button type="button" data-pg="main" aria-label="Back to Settings">${svgi('<path d="M15 5l-7 7 7 7"/>')}</button>`:''}<h3 id="um_title">${T}</h3><button type="button" data-x aria-label="Close">${svgi('<path d="M6 6l12 12M18 6 6 18"/>')}</button></header><div class="um-body opt">${io?'<p id="um_note" role="status"></p>':options(p,true)}</div><footer>${p==='theme'?`<button type="button" data-reset="${p}">Reset ${p}</button>`:'<span></span>'}<button type="button" class="main" data-x>Done</button></footer>`;
if(io){$('#um_note').before(box)}
/* A dialog left open by an older non-modal call must be promoted, not mistaken for an already-open modal. */
if(dlg.open&&!dlg.matches(':modal'))dlg.close();
if(!dlg.open){try{dlg.showModal()}catch(err){dlg.show();}}
ov.classList.add('on');dlg.querySelector('.um-body').scrollTop=y;
if(p==='vis')VIS.mount(dlg.querySelector('.vis'))}
const refresh=()=>{look_();if(dlg.open)modal(pg);show()};
/** Lists titles as links to their pages. */
const links=a=>a.map(m=>`<div class="rowc"><a href="${titleLink(m)}">${esc(m.title)}</a> <small>${m.status} · Ch. ${esc(String(m.read||'–'))}</small></div>`).join('')||'<p>Nothing here yet.</p>';
/** Draws whichever sidebar page the address asks for. */
function show(){
if(location.hash==='#trends'){location.replace('#data/trends');return}
if(location.hash==='#data/overview'){location.replace('#data/insights');return}
if(/^#me\/reviews$/.test(location.hash)){location.replace('#data/reviews');return}
syncNavCurrent();
const dh=/^#data\/(\w+)$/.exec(location.hash);dp.hidden=!dh;
if(dh){showData(dh[1]);return}
giveBack();
const h=/^#me\/(\w+)$/.exec(location.hash),p=h&&h[1];me.hidden=!p;if(!p){if(box.closest('#me'))hold.append(box);$('#profile').parentNode===me.lastChild&&$('#page').after($('#trends'),$('#profile'));return}
['#lib','#page','#trends'].forEach(s=>$(s).hidden=true);pop.hidden=true;$('#um_me').setAttribute('aria-expanded','false');
const activeTab=(TABS2.find(t=>t[0]===p)||TABS2[0])[1];
renderTrail($('#me_trail'),activeTab);
const rd_=list.reduce((t,m)=>t+(+m.read||0),0),rv_=list.reduce((t,m)=>t+revs(m).length,0);
$('#me_hd').innerHTML=`<div class="mav" aria-hidden="true">${esc(initials())}</div><h2>${esc(get('name','Me'))}</h2><div class="mst">${[[list.length,'Titles'],[rd_.toLocaleString(),'Chapters'],[rv_,'Reviews'],[cols().length,'Collections']].map(([a,b])=>`<div><b>${a}</b><small>${b}</small></div>`).join('')}</div>`;
me.querySelector('nav.snav').innerHTML=TABS2.map(([k,l])=>`<button type="button" data-go="${k}" class="mi ${k===p?'on':''}" ${k===p?'aria-current="page"':''}><span class="um-ri">${MI[k]||''}</span><span>${l}</span></button>`).join('');
const b=$('#me_body'),pr=$('#profile');me.append(pr);pr.hidden=p!=='profile';b.dataset.tab=p;b.innerHTML='';
if(p==='profile')renderProfile();
if(p==='edit')b.innerHTML=`<h2>Edit profile</h2><label>Name <input id="um_name" value="${esc(get('name',''))}" maxlength="30"></label>`;
if(p==='followed')b.innerHTML='<h2>Followed titles</h2>'+(list.some(m=>m.bm)?links(list.filter(m=>m.bm)):'<p>No bookmarks yet.</p>');
if(p==='io'){b.innerHTML='<h2>Upload / Import</h2>';b.append(box)}
if(p==='settings')b.innerHTML=`<h2>Settings</h2><div class="opt">${options()}</div>`;
if(p==='settings')window.cloudPanel?.(b);
if(p==='collections')b.innerHTML='<h2>Collections</h2><button type="button" class="main" data-new>New collection</button>'+cols().map((c,i)=>`<div class="rowc"><b>${esc(c.n)}</b> <button type="button" data-del="${i}">Delete</button><br><select data-add="${i}" aria-label="Add title to ${esc(c.n)}"><option value="">Add a title…</option>${list.filter(m=>!c.t.includes(m.id)).map(m=>`<option value="${esc(m.id)}">${esc(m.title)}</option>`).join('')}</select>${c.t.map(t=>{const m=colTitle(t);return m?`<p><a href="${titleLink(m)}">${esc(m.title)}</a> <button type="button" data-rm="${i}" data-t="${esc(t)}" aria-label="Remove ${esc(m.title)}">×</button></p>`:''}).join('')}</div>`).join('');
}
const closePop=()=>{pop.hidden=true;$('#um_me').setAttribute('aria-expanded','false')};
const menu=k=>{if(!pop.hidden&&pop.dataset.k===k){closePop();return}pop.dataset.k=k;pop.hidden=false;$('#um_me').setAttribute('aria-expanded','true');
if(k==='me')pop.innerHTML=`<div class="who">${esc(get('name','Me'))}</div>`+[['profile','My profile'],['followed','Followed titles'],['collections','Collections'],['plugins','Plug-ins'],['io','Upload / Import']].map(([v,l])=>mrow(v,l)).join('');
};
$('#nav .wm').addEventListener('click',e=>{if(location.hash){e.preventDefault();closePop();dlg.open&&dlg.close();location.hash='#lib'}},true);
$('#um_me').onclick=()=>menu('me');$('#um_set').onclick=()=>{closePop();modal('main')};
addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!pop.hidden){closePop();$('#um_me').focus();return}
  if(e.altKey&&e.key==='ArrowLeft'){e.preventDefault();history.back()}
  if(e.altKey&&e.key==='ArrowRight'){e.preventDefault();history.forward()}
});
document.addEventListener('click',e=>{const t=e.target.closest('button');
if(!e.target.closest('.pop,.um'))closePop();if(!t)return;const d=t.dataset;
if(d.trail==='lib'){location.hash='#lib';return}
if(d.go){closePop();if(d.go==='io'){modal('io')}else if(d.go==='plugins'){openPlugins()}else location.hash='me/'+d.go}
if('x'in d)dlg.close();
if(d.pg)modal(d.pg);
if(d.plugin)toggleView(d.plugin);
if('resetLab' in d){resetLabBackground('background');modal('plugins')}
if('resetChart' in d){resetLabBackground('chart');modal('plugins')}
if('resetLibrary' in d){resetLabBackground('library');modal('plugins')}
if('resetCovers' in d){resetLabBackground('covers');modal('plugins')}
if('resetShowcase' in d){resetLabBackground('showcase');modal('plugins')}
if('openLab' in d){dlg.close();location.hash='#data/lab'}
if('measure' in d)measureFrames();
if(d.reset==='theme'){put('custom','');put('theme',DEF);put('mode','dark');refresh()}
if('dup'in d){dlg.close();closePop();setTimeout(()=>window.shelfDup&&window.shelfDup(),50)}
if('alu'in d){dlg.close();closePop();setTimeout(()=>window.shelfAlu&&window.shelfAlu(),50)}
if('dt'in d){dlg.close();closePop();openPlugins()}
if(d.gd)location.hash='data/'+d.gd;
if(d.set){const[k,v]=d.set.split(':');if(k==='view')$(`#views [data-v="${v}"]`).click();else put(k,v);if(k==='q')draw();if(k==='showcase')setTimeout(()=>window.renderShowcase&&renderShowcase(),80);if(k==='match'&&window.PGM)PGM.sync();if((k==='match'||k==='anim'||k==='effectQuality')&&window.FX)FX.sync();refresh()}
if('new'in d){const n=prompt('Collection name');if(n&&n.trim()){saveCols([...cols(),{n:n.trim(),t:[]}]);show()}}
if(d.del||d.rm){const c=cols();if(d.rm)c[d.rm].t=c[d.rm].t.filter(x=>x!==d.t);else if(confirm('Delete this collection?'))c.splice(d.del,1);saveCols(c);show()}},true);
dlg.addEventListener('change',e=>{const i=e.target.dataset.col;if(i==null)return;const c=customPalette();c[i]=e.target.value;put('custom',c.join(','));refresh()});
dlg.addEventListener('click',e=>{if(e.target===dlg)dlg.close()});
dlg.addEventListener('close',()=>{ov.classList.remove('on');if(dlg.contains(box))hold.append(box);show()});
me.addEventListener('change',e=>{if(e.target.id==='um_name'){put('name',e.target.value);look_()}if(e.target.dataset.add){const c=cols();c[e.target.dataset.add].t.push(e.target.value);saveCols(c);show()}});
addEventListener('hashchange',()=>{closePop();dlg.close();insOn=/^#data\/(insights|analytics)$/.test(location.hash);dpOn=/^#data\//.test(location.hash);draw();show();if(/^#(data\/|profile|me\/|t-)/.test(location.hash))scrollTo(0,0)});
const orig=page;page=function(){orig();syncNavCurrent();const key=location.hash.slice(6);if(panels.has(key)){refreshPanel(key);$('#ins').hidden=true}if(/^#me\//.test(location.hash))['#lib','#page','#trends'].forEach(s=>$(s).hidden=true);if(/^#data\//.test(location.hash)){$('#lib').hidden=$('#page').hidden=true;$('#trends').hidden=key!=='trends'}};
look_();insOn=/^#data\/(insights|analytics)$/.test(location.hash);dpOn=/^#data\//.test(location.hash);const initialView=setTimeout(show,800);
addEventListener('hashchange',()=>clearTimeout(initialView),{once:true});
})();
