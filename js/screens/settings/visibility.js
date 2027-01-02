/* Manhwa shelf - Show/hide buttons and features */
/* Visibility settings: show or hide buttons and features. Choices persist per device. */
window.VIS=(function(){
const {items:ALL,byId}=SHOWN;
const EYE='<svg viewBox="0 0 24 24"><path d="M1.5 12S5.5 5 12 5s10.5 7 10.5 7-4 7-10.5 7S1.5 12 1.5 12z"/><circle cx="12" cy="12" r="3"/></svg>',EYEOFF='<svg viewBox="0 0 24 24"><path d="M3 3l18 18M10.6 5.1A10 10 0 0112 5c6.5 0 10.5 7 10.5 7a17 17 0 01-3.2 3.9M6.6 6.6A17 17 0 001.5 12S5.5 19 12 19a10 10 0 004.2-.9"/></svg>';
// Fold the old duplicate Showcase switch into the library section setting.
if(SHOWN.hidden('sc')&&!HOME.hidden().includes('sc')) HOME.setHidden([...HOME.hidden(),'sc']);
SHOWN.reset(id=>id==='sc');
const children={
 sc:['sc_arrows','sc_count','sc_palette'],head:['al','face'],folders:['add','rated','newch'],
 filters:['filt','saved'],demo:['demos','backup'],
 tp_hd:['tp_cover','tp_share','tp_rel','tp_stat','tp_genres','tp_type','tp_desc','tp_reviewed','tp_edit','tp_link'],
 tp_reviews:['tp_write','tp_pin','tp_ed','tp_del']
};
const defaults={
 mc:['reviews']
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
  else if(group==='sorts'){try{localStorage.setItem(sortOrderKey,keys.join(','));redraw()}catch(e){saveFailed('sort order',e)}}
  else STUDIO.setOrder(group,keys)
}
const count=()=>HOME.hidden().length+ALL.filter(it=>SHOWN.hidden(it[0])).length;
const arrow=dir=>`<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${dir<0?'M6 15l6-6 6 6':'M6 9l6 6 6-6'}"/></svg>`;
let page='library',dragList;
const expanded=new Set();
function content(){
  const hidden=HOME.hidden();
  function row(key,group='',index=0,total=0){
    const home=group==='home',id=home||!group||group==='sorts'?key:'tp_'+key;
    const item=byId[id],label=home?HOME.sections[key][0]:item[1];
    const off=home?hidden.includes(key):SHOWN.hidden(id);
    const kids=id==='sort'?fixed(['views'])+'<div class="vl-caption">Sort options</div>'+list('sorts'):
      fixed(children[id]||[]);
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
  if(page==='library') body='<p class="vl-tip">Shelves above Folders include the whole tracker. Below Folders they follow the active filters.</p>'+list('home');
  if(page==='title') body=fixed(['tp_back','tp_hd'])+'<div class="vl-caption">Main column</div>'+list('mc')+
    tools('layout','Title page editor','Open')+tools('resetlay','Reset layout and styling','Reset');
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
  SHOWN.reset(id=>(id.startsWith('tp_')?'title':general.includes(id)?'general':'library')===page);
  if(page==='library'){HOME.reset();try{localStorage.removeItem(sortOrderKey)}catch(e){saveFailed('sort order',e)}redraw()}
  if(page==='title')STUDIO.setOrder('mc',defaults.mc.slice());
  refresh('[data-defaults]')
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
      SHOWN.toggle(id)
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
// The title-page editor changes some of the same switches.
addEventListener('shelf-shown',()=>refresh());
return {panel,mount,unmount,refresh,count}
})();
