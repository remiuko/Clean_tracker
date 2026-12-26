/* Manhwa shelf - Show/hide buttons and features */
/* Visibility settings: show or hide buttons and features. Choices persist per device. */
window.VIS=(function(){
const SK='shelf.ui.vis';
/* d = hidden by default. h = CSS to hide. w = CSS to force-show (for things the app hides itself). */
const ALL=[
 ['nav','Page navigation links',1,'#nav .nl{display:none!important}','#nav .nl{display:flex!important}'],
 ['sync','Sync status button',0,'#sync_b{display:none!important}'],
 ['add','Add title (+)',0,'#add{display:none!important}'],
 ['al','Find on AniList',0,'#al_b{display:none!important}'],
 ['face','Face-Off',0,'#ar_b{display:none!important}'],
 ['sel','Select',0,'#sel_b{display:none!important}'],
 ['filt','Filter button',0,'#fb{display:none!important}'],
 ['views','Grid / list view switch',0,'#views{display:none!important}'],
 ['rated','★ Rated',0,'#tabs [data-r]{display:none!important}'],
 ['newch','● New chapters',0,'#tabs [data-n]{display:none!important}'],
 ['s_elo','Rankings',0,'#sorts [data-s="elo"]{display:none!important}'],
 ['s_read','Most read',0,'#sorts [data-s="read"]{display:none!important}'],
 ['s_left','Nearly caught up',0,'#sorts [data-s="left"]{display:none!important}'],
 ['s_title','A to Z',0,'#sorts [data-s="title"]{display:none!important}'],
 ['s_man','My order',1,'#sorts [data-s="manual"]{display:none!important}'],
 ['tp_back','Back to library button',0,'#page>.back{display:none!important}'],
 ['tp_hd','Cover, title & status',0,'#page [data-blk="hd"]{display:none!important}'],
 ['tp_cover','Cover button (opens images)',0,'#page .hd .cv{display:none!important}'],
 ['tp_share','Share icon',0,'#page [data-share]{display:none!important}'],
 ['tp_stepbtn','Chapter − / + buttons',1,'#page .step button[data-p]{display:none!important}','#page .step button[data-p]{display:inline-flex!important}'],
 ['tp_rel','Release status dropdown',0,'#page .jctl [data-f="rel"]{display:none!important}'],
 ['tp_stat','Reading status dropdown',0,'#page .jctl [data-f="status"]{display:none!important}'],
 ['tp_genres','Genre tags',0,'#page .hd .gn{display:none!important}'],
 ['tp_reviewed','Reviewed-at box',0,'#page .rvch{display:none!important}'],
 ['tp_journal','Reading journal',0,'#page [data-blk="journal"]{display:none!important}'],
 ['tp_desc','Description',0,'#page [data-blk="desc"]{display:none!important}'],
 ['tp_journey','Rating journey',0,'#page [data-blk="journey"]{display:none!important}'],
 ['tp_ai','AI overview',0,'#page [data-blk="ai"]{display:none!important}'],
 ['tp_aigo','AI Generate / Regenerate button',0,'#page [data-ai="go"]{display:none!important}'],
 ['tp_reviews','Reviews section',0,'#page [data-blk="reviews"]{display:none!important}'],
 ['tp_write','Write review button',0,'#page [data-ai="compose"]{display:none!important}'],
 ['tp_pin','Pin',0,'#page [data-rv^="pin:"]{display:none!important}'],
 ['tp_ed','Edit',0,'#page [data-rv^="ed:"]{display:none!important}'],
 ['tp_del','Delete',0,'#page [data-rv^="del:"]{display:none!important}'],
 ['tp_props','Details panel',0,'#page [data-blk="props"]{display:none!important}'],
 ['tp_p-read','Current chapter',0,'#page [data-blk="p-read"]{display:none!important}'],
 ['tp_p-latest','Latest chapter',0,'#page [data-blk="p-latest"]{display:none!important}'],
 ['tp_p-total','Total chapters',0,'#page [data-blk="p-total"]{display:none!important}'],
 ['tp_p-genre','Genres',0,'#page [data-blk="p-genre"]{display:none!important}'],
 ['tp_p-kind','Tracker',0,'#page [data-blk="p-kind"]{display:none!important}'],
 ['tp_p-added','Added',0,'#page [data-blk="p-added"]{display:none!important}'],
 ['tp_p-upd','Last updated',0,'#page [data-blk="p-upd"]{display:none!important}'],
 ['tp_edit','Edit title button',0,'#page [data-blk="edit"]{display:none!important}'],
 ['saveView','Save view',0,'#sv_b{display:none!important}'],
 ['sc_arrows','Previous and next arrows',0,'#sc .scarr{display:none!important}'],
 ['sc_count','Image counter',0,'#sc_pill{display:none!important}'],
 ['sc_palette','Palette & backgrounds',0,'#sc_studio{display:none!important}'],
 ['saved','Saved views',0,'#sv{display:none!important}'],
 ['demos','Add and remove demos',0,'#dm,#dx{display:none!important}'],
 ['backup','Full backup and restore',0,'#fbx,#fbr{display:none!important}'],
 ['stats','Stats summary',0,'#stats{display:none!important}'],
];
const byId=Object.fromEntries(ALL.map(it=>[it[0],it]));
const EYE='<svg viewBox="0 0 24 24"><path d="M1.5 12S5.5 5 12 5s10.5 7 10.5 7-4 7-10.5 7S1.5 12 1.5 12z"/><circle cx="12" cy="12" r="3"/></svg>',EYEOFF='<svg viewBox="0 0 24 24"><path d="M3 3l18 18M10.6 5.1A10 10 0 0112 5c6.5 0 10.5 7 10.5 7a17 17 0 01-3.2 3.9M6.6 6.6A17 17 0 001.5 12S5.5 19 12 19a10 10 0 004.2-.9"/></svg>';
const load=()=>{try{return JSON.parse(localStorage.getItem(SK))||{}}catch(e){return{}}};
const save_=o=>{try{localStorage.setItem(SK,JSON.stringify(o))}catch(e){saveFailed('visibility settings',e)}};
const hiddenNow=(it,o)=>it[0] in o?!!o[it[0]]:!!it[2];
function apply(){const o=load();let st=document.getElementById('vis_rules');if(!st){st=document.createElement('style');st.id='vis_rules';document.head.append(st)}
 st.textContent=ALL.map(it=>hiddenNow(it,o)?it[3]:(it[4]||'')).join('\n');
 /* if the active sort was just hidden, fall back so the list doesn't look stuck */
 if(ALL.some(it=>sortOptions[it[0]]===so&&hiddenNow(it,o))){
   so='score';
   draw()
 }
}
// Fold the old duplicate Showcase switch into the library section setting.
const legacy=load();
if('sc' in legacy){
  if(legacy.sc&&!HOME.hidden().includes('sc')) HOME.setHidden([...HOME.hidden(),'sc']);
  delete legacy.sc;
  save_(legacy)
}
const children={
 sc:['sc_arrows','sc_count','sc_palette'],head:['al','face'],folders:['add','rated','newch'],
 filters:['filt','saved'],demo:['demos','backup'],
 tp_hd:['tp_cover','tp_share','tp_stepbtn','tp_rel','tp_stat','tp_genres','tp_reviewed'],
 tp_ai:['tp_aigo'],tp_reviews:['tp_write','tp_pin','tp_ed','tp_del']
};
const defaults={
 mc:['journal','desc','journey','ai','reviews'],aside:['props','edit'],
 props:['p-read','p-latest','p-total','p-genre','p-kind','p-added','p-upd']
};
const general=['nav','sel','saveView','sync','stats'];
const pages={library:'Library',title:'Title page',general:'General'};
function order(group){
  if(group==='home')return HOME.order();
  if(group==='sorts')return orderedSortOptions();
  const saved=STUDIO.order(group);
  const keys=defaults[group];
  return [...new Set([...saved,...keys])].filter(k=>keys.includes(k))
}
function setOrder(group,keys){
  if(group==='home')HOME.setOrder(keys);
  else if(group==='sorts'){try{localStorage.setItem(sortOrderKey,keys.join(','));draw()}catch(e){saveFailed('sort order',e)}}
  else STUDIO.setOrder(group,keys)
}
const count=()=>{const o=load();return HOME.hidden().length+ALL.filter(it=>hiddenNow(it,o)).length};
const arrow=dir=>`<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${dir<0?'M6 15l6-6 6 6':'M6 9l6 6 6-6'}"/></svg>`;
let page='library',dragList;
const expanded=new Set();
function content(){
  const prefs=load(),hidden=HOME.hidden();
  function row(key,group='',index=0,total=0){
    const home=group==='home',id=home||!group||group==='sorts'?key:'tp_'+key;
    const item=byId[id],label=home?HOME.sections[key][0]:item[1];
    const off=home?hidden.includes(key):hiddenNow(item,prefs);
    const kids=id==='sort'?fixed(['views'])+'<div class="vl-caption">Sort options</div>'+list('sorts'):
      id==='tp_props'?list('props'):fixed(children[id]||[]);
    const open=expanded.has(id);
    const move=dir=>`<button type="button" data-step="${dir}" aria-label="Move ${label} ${dir<0?'up':'down'}" ${index+dir<0||index+dir>=total?'disabled':''}>${arrow(dir)}</button>`;
    return `<div class="vl-item" data-key="${key}">
      <div class="vl-row${off?' off':''}">
        ${home&&window.Sortable?'<span class="um-grip" aria-hidden="true">⠿</span>':''}
        ${kids?`<button class="vl-name" data-expand="${id}" aria-expanded="${open}" aria-controls="vl-${id}">${arrow(1)}<span>${label}</span></button>`:`<span class="vl-name">${label}</span>`}
        ${group?move(-1)+move(1):''}
        <button class="vl-eye" data-switch="${id}" aria-pressed="${!off}" aria-label="${off?'Show':'Hide'} ${label}">${off?EYEOFF:EYE}</button>
      </div>
      ${kids?`<div id="vl-${id}" class="vl-children" ${open?'':'hidden'}>${kids}</div>`:''}
    </div>`
  }
  function fixed(ids){return ids.map(id=>row(id)).join('')}
  function list(group){
    const keys=order(group);
    return `<div data-order="${group}">${keys.map((k,i)=>row(k,group,i,keys.length)).join('')}</div>`
  }
  const tools=(act,label,button)=>`<div class="vl-tool"><span>${label}</span><button data-stu="${act}">${button}</button></div>`;
  let body;
  if(page==='library') body=list('home');
  if(page==='title') body=fixed(['tp_back','tp_hd'])+'<div class="vl-caption">Main column</div>'+list('mc')+
    '<div class="vl-caption">Side panel</div>'+list('aside')+tools('layout','Title page editor','Open')+tools('resetlay','Reset layout and styling','Reset');
  if(page==='general') body='<div class="vl-caption">Top bar</div>'+fixed(general.slice(0,-1))+
    '<div class="vl-caption">Data pages</div>'+fixed(['stats'])+tools('trackers','Trackers','Manage');
  return `<div class="vl-tabs" role="group" aria-label="Choose a page">${Object.entries(pages).map(([key,name])=>
    `<button data-scope="${key}" aria-pressed="${key===page}">${name}</button>`).join('')}</div>
    <p class="vl-tip">${page==='general'?'Use the eye to show or hide a control.':'Expand a row for its controls. Use arrows to move items and the eye to hide or show them.'}</p>
    ${body}<button class="vl-reset" data-defaults>Reset ${pages[page].toLowerCase()} controls</button>`
}
function panel(){page='library';expanded.clear();return '<div class="vis" id="vis">'+content()+'</div>'}
function unmount(){
  dragList?.destroy();
  dragList=null
}
function mount(root){
  unmount();
  const home=root.querySelector('[data-order="home"]');
  if(home&&window.Sortable)dragList=Sortable.create(home,{handle:'.um-grip',animation:140,onEnd(){
    HOME.setOrder([...home.children].map(el=>el.dataset.key));
    refresh()
  }})
}
function refresh(focus){
  const root=document.getElementById('vis');
  if(!root)return;
  const pane=root.closest('.um-body'),y=pane.scrollTop;
  unmount();
  root.innerHTML=content();
  mount(root);
  pane.scrollTop=y;
  const target=focus&&root.querySelector(focus);
  if(target){
    const el=target.disabled?target.parentElement.querySelector('.vl-eye'):target;
    el.focus({preventScroll:true});
    el.scrollIntoView({block:'nearest'})
  }
}
function reset(){
  const prefs=load();
  for(const [id] of ALL){
    const scope=id.startsWith('tp_')?'title':general.includes(id)?'general':'library';
    if(scope===page)delete prefs[id]
  }
  save_(prefs);
  if(page==='library'){HOME.reset();try{localStorage.removeItem(sortOrderKey)}catch(e){saveFailed('sort order',e)}draw()}
  if(page==='title')for(const group of ['mc','aside','props'])STUDIO.setOrder(group,defaults[group].slice());
  apply();refresh('[data-defaults]')
}
document.addEventListener('click',e=>{
  const b=e.target.closest('#vis button');
  if(!b)return;
  const d=b.dataset;
  if(d.scope){
    page=d.scope;
    b.closest('.um-body').scrollTop=0;
    refresh(`[data-scope="${page}"]`)
  }else if(d.expand){
    const open=!expanded.has(d.expand);
    if(open)expanded.add(d.expand);else expanded.delete(d.expand);
    b.setAttribute('aria-expanded',open);
    document.getElementById('vl-'+d.expand).hidden=!open
  }else if(d.switch){
    const id=d.switch;
    if(Object.hasOwn(HOME.sections,id)){
      const h=HOME.hidden();
      HOME.setHidden(h.includes(id)?h.filter(k=>k!==id):[...h,id])
    }else{
      const o=load();o[id]=!hiddenNow(byId[id],o);save_(o);apply()
    }
    refresh(`[data-switch="${id}"]`)
  }else if(d.step){
    const item=b.closest('[data-key]'),group=item.parentElement.dataset.order;
    const keys=order(group),i=keys.indexOf(item.dataset.key),j=i+Number(d.step);
    if(i<0||j<0||j>=keys.length)return;
    [keys[i],keys[j]]=[keys[j],keys[i]];
    setOrder(group,keys);
    refresh(`[data-order="${group}"]>[data-key="${item.dataset.key}"]>.vl-row>[data-step="${d.step}"]`)
  }else if('defaults' in d)reset()
});
apply();
return {panel,mount,unmount,refresh,apply,count}
})();
