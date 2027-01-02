/* The Plug-ins and Reviews pages: their side menu, and starting and stopping each view. */
const PAGES=(() => {
const {get,put}=PREFS;
const el=(tag,id,cls)=>{const e=document.createElement(tag);if(id)e.id=id;if(cls)e.className=cls;return e};
const dp=el('section','dp');dp.hidden=true;dp.innerHTML='<div class="crumb" id="dp_trail" aria-label="Breadcrumb"></div><div class="dp-grid"><nav id="dp_nav" class="snav" aria-label="Plug-ins and reviews"></nav><div id="dp_body"></div></div>';$('main').append(dp);
const DT=[['reviews','Reviews',MENU_ICONS.reviews],['genome','Taste Genome',ICN.feather],['constellation','Title Graph','<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="16" r="3"/><circle cx="12" cy="5" r="3"/><circle cx="20" cy="15" r="2"/><path d="M7 14l4-6m3-1 5 6M8 16l10-1"/></svg>'],['dashboard','Tracker Insights',ICN.trend],['calendar','Calendar','<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>'],['activity','Activity','<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1L3.5 8.5M3.5 4v4.5H8M12 7.5V12l3 2"/></svg>'],['lab','Plugin Lab','<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 3h6m-5 0v7L4 20q0 1 2 1h12q2 0 2-1l-6-10V3M8 14h8"/></svg>']];
const loadLab=()=>import('../plugin-lab/plugin-lab.js?v=230');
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
  dashboard:()=>import('../insights/tracker-insights.js?v=230').then(m=>m.openInsights),
  calendar:()=>import('../calendar/calendar.js?v=235').then(m=>m.renderCalendar),
  activity:()=>import('../activity/activity.js?v=237').then(m=>m.renderActivity),
  genome:()=>import('../taste-genome/taste-genome.js?v=230').then(m=>m.renderGenome),
  constellation:()=>import('../title-graph/title-graph.js?v=230').then(m=>m.renderMap)
};
const plugins=window.CleanTrackerPlugins;
const optionalViews=DT.filter(([id])=>id!=='reviews');
const enabled=id=>!plugins||plugins.isEnabled(id);
/** Opens the first view that is on. False when all are off. */
function openFirst(){
  const view=optionalViews.find(([id])=>enabled(id));
  if(view)location.hash='#data/'+view[0];
  return !!view
}
const events=new EventTarget();
addEventListener('shelf-theme',()=>events.dispatchEvent(new Event('themechange')));
function viewServices(signal){
  return Object.freeze({
    version:1,
    theme:()=>({name:APPEARANCE.name(),mode:APPEARANCE.mode()}),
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
  if(get(key,'')!==(next?'on':'off'))return saveFailed('the plug-in setting');
  plugins.setEnabled(id,next);
  if(id==='dashboard')window.dispatchEvent(new Event('tracker-chart-update'));
  if(id==='lab'&&!next)resetLabBackground();
  if(!next)panels.get(id).replaceChildren();
  if(location.hash.startsWith('#data/'))showData(location.hash.slice(6));
}

// Sample browser frame intervals on demand. Never run an idle monitor.
const samples=[];
let measuring=false;
function displayContext(){
  const effect=VISUALS.get(SCP.tpl).label;
  return [APPEARANCE.name(),APPEARANCE.mode(),effect,window.FX?.animOn()?'Animated':'Still',get('effectQuality','standard')].join(' · ');
}
/** Calls changed() when it starts and when the result is in. */
function measureFrames(changed){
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
    changed();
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
  changed();
}
function pluginSettings(){
  const controls=optionalViews.map(([id,label,icon])=>{
    const on=enabled(id);
    return settingsRow('data-plugin="'+id+'" role="switch" aria-checked="'+on+'"',label,'',on?'On':'Off',icon);
  }).join('');
  const history=samples.map(({label,message})=>'<p><small>'+esc(label)+'</small><br>'+esc(message)+'</p>').join('');
  return '<h4>Optional views</h4>'+controls+
    (enabled('lab')?settingsRow('data-open-lab','Open Plugin Lab'):'')+
    (hasLabBackground()?settingsRow('data-reset-lab','Restore background'):'')+
    (hasLabBackground('covers')?settingsRow('data-reset-covers','Restore covers'):'')+
    (hasLabBackground('showcase')?settingsRow('data-reset-showcase','Restore Showcase'):'')+
    (hasLabBackground('library')?settingsRow('data-reset-library','Restore layout'):'')+
    (hasLabBackground('chart')?settingsRow('data-reset-chart','Remove chart'):'')+
    '<h4>Display performance</h4><p>'+esc(displayContext())+'</p>'+
    '<p><small>Measures the whole page for five seconds. Compare themes and effects under similar conditions. Results last until reload.</small></p>'+
    settingsRow('data-measure'+(measuring?' disabled':''),measuring?'Measuring…':'Measure frame rate','','',ICN.trend)+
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
function giveBack(){const ins=$('#ins'),tr=$('#trends'),st=$('#stats');
if(dp.contains(st))$('#warn').before(st);
if(dp.contains(ins)){$('#lib').append(ins);ins.hidden=true;ins.removeAttribute('data-show');HOME.arrangeHome()}
if(dp.contains(tr)){$('#page').after(tr);tr.hidden=true}}
function showData(k){
const classic=['insights','analytics','trends'].includes(k);
if(!classic&&!DT.some(x=>x[0]===k))k='reviews';
['#lib','#page','#trends'].forEach(q=>$(q).hidden=true);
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
function leave(){dp.hidden=true;giveBack()}
function open(k){dp.hidden=false;showData(k)}
return {open,leave,openFirst,settings:pluginSettings,toggle:toggleView,resetLab:resetLabBackground,measure:measureFrames,refresh:refreshPanel,has:key=>panels.has(key)}
})();
