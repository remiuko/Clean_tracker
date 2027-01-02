/* Selecting several titles, and the bar that changes them together. */
// sel holds list positions.
let selOn=false,onlySel=false,askDel=false,selMenu='',sel=new Set();
/** Unticks every title and closes the menu. Selecting stays on. */
function clearSelection() {
  sel.clear();
  onlySel=askDel=false;
  selMenu=''
}
function stopSelecting() {
  selOn=false;
  clearSelection()
}
// Keep the same titles selected when their positions change.
addEventListener('shelf-library-replaced',({detail:{old}})=>{
  const picked=new Set([...sel].map(i=>old[i]));
  sel=new Set(list.flatMap((m,i)=>picked.has(m)?[i]:[]))
});

function selbar() {
  $('#sel_b').textContent=selOn? 'Cancel':'Select';
  const b=$('#selbar'),n=sel.size;
  b.hidden=!selOn||!$('#page').hidden||/^#(trends|profile)$/.test(location.hash);
  document.body.classList.toggle('selecting',!b.hidden);
  if(b.hidden){selMenu='';return}
  const allBm=n>0&&[...sel].every(i=>list[i]?.bm);
  const button=(id,label,attrs='')=>`<button type="button" data-sa="${id}" ${attrs}>${label}</button>`;
  const groups={
    actions:[['shape','Cover shape ›'],['status','Status ›'],['genre','Edit genres'],['alg','AniList genres'],['all','Select all matching'],['bm',allBm?'Remove bookmarks':'Bookmark'],['trash','Delete…']],
    status:TABS.map(x=>['set:'+x,L(x)]),
    shape:[['shape:portrait','Portrait'],['shape:landscape','Landscape'],['shape:','Use library default']]
  };
  if(!n){selMenu='';askDel=false;onlySel=false}
  const submenu=selMenu&&selMenu!=='actions';
  const menu=askDel?`<span>Delete ${n} ${n===1?'title':'titles'}?</span>${button('yes','Delete')}${button('no','Keep')}`:
    selMenu?(submenu?button('back','‹ Actions'):'')+groups[selMenu].map(([k,l])=>button(k,l)).join(''):'';
  b.innerHTML=button(n?'clear':'all',n?'Clear':matchedTitles.length>libraryPageSize?'Select all ('+matchedTitles.length+')':'Select all')+
    button('show',`${onlySel?'Show all':'Show selected'} (${n})`,n?'':'disabled')+
    button('actions','Actions ⌃',`aria-expanded="${!!menu}" ${n?'':'disabled'}`)+
    (menu?`<div class="bulk-menu" role="group" aria-label="Selected titles">${menu}</div>`:'')
}
function closeSelectionMenu(){
  if(!selOn||(!selMenu&&!askDel))return;
  selMenu='';askDel=false;selbar()
}
document.addEventListener('pointerdown',e=>{
  if(!e.target.closest('#selbar'))closeSelectionMenu()
});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&(selMenu||askDel)){
    closeSelectionMenu();$('#selbar [data-sa=actions]')?.focus()
  }
});

$('#sel_b').onclick=() => {
  const grid=$('#list'),top=grid.getBoundingClientRect().top;
  selOn=!selOn;
  sel.clear();
  onlySel=askDel=false;
  draw();
  // Removing or returning the shelves must not displace a reader mid-grid.
  if(top<innerHeight&&top<$('#nav').offsetHeight+20)scrollBy(0,grid.getBoundingClientRect().top-top)
};

$('#selbar').onclick=e => {
  const a=e.target.closest('[data-sa]')?.dataset.sa;
  if(!a)return;
  if(['actions','status','shape','back'].includes(a)){
    selMenu=a==='actions'&&(selMenu||askDel)?'':a==='back'?'actions':a;
    askDel=false;
    selbar();
    $('#selbar .bulk-menu button')?.focus({preventScroll:true});
    return
  }
  selMenu='';
  if(a!=='yes')askDel=false;
  if(a==='all'){
    matchedTitles.forEach(({i})=>sel.add(i))
  }else if(a==='clear'){
    sel.clear();onlySel=false
  }else if(a.startsWith('shape:')){
    if(!ready||!sel.size)return;
    const shape=a.slice(6);
    if(!['','portrait','landscape'].includes(shape))return;
    for(const i of sel){const m=list[i];if(m)m.coverShape=shape}
    $('#note').textContent='Cover shape updated for '+sel.size+' selected.';
    sel.clear();onlySel=false;save();return
  } else if(a.startsWith('set:')) {
    if(!ready||!sel.size) return;
    const t=a.slice(4),now=Date.now(),c=sel.size;
    sel.forEach(i => {
      const m=list[i];
      if(m&&m.status!==t) {
        m.status=t;
        m.updated=now;
        m.doneAt=t==='Completed'? (m.read!==''? m.read:m.total):''
      }
    });
    $('#note').textContent=`Moved ${c} title${c>1? 's':''} to ${t}.`;
    sel.clear();
    onlySel=false;
    save();
    return
  } else if(a==='genre') {
    if(!ready||!sel.size) return;
    selbar();
    const t=(prompt('Genres for '+sel.size+' title'+(sel.size>1? 's':'')+'. Comma separated; start one with - to remove it (for example: Action, Romance, -Comedy)')||'').trim();
    if(!t) return;
    const add=[],rm=[],now=Date.now();
    t.split(',').map(x => x.trim()).filter(Boolean).forEach(x => x[0]==='-'? rm.push(x.slice(1).trim().toLowerCase()):add.push(x));
    sel.forEach(i => {
      const m=list[i];
      if(!m) return;
      const g=GS(m).filter(x => !rm.includes(x.toLowerCase()));
      add.forEach(x => { if(!g.some(y => y.toLowerCase()===x.toLowerCase())) g.push(x) });
      m.genre=g.join(', ');
      m.updated=now
    });
    $('#note').textContent='Updated genres on '+sel.size+' title'+(sel.size>1? 's':'')+'.';
    sel.clear();
    onlySel=false;
    save();
    return
  } else if(a==='alg') {
    if(!ready||!sel.size) return;
    selbar();
    window.shelfAlg([...sel].map(i => list[i]).filter(Boolean));
    return
  } else if(a==='bm') {
    if(!ready||!sel.size) return;
    const on=![...sel].every(i => list[i]&&list[i].bm),c=sel.size;
    sel.forEach(i => {
      const m=list[i];
      if(m) m.bm=on? 1:''
    });
    $('#note').textContent=on? `Bookmarked ${c} title${c>1? 's':''}. Find them under Followed titles.`:`Removed ${c} bookmark${c>1? 's':''}.`;
    sel.clear();
    onlySel=false;
    save();
    return
  } else if(a==='show') onlySel=!onlySel; else if(a==='trash'&&sel.size) askDel=true; else if(a==='no') askDel=false; else if(a==='yes') {
    if(!ready) return;
    removeTitles(sel);
    sel.clear();
    selOn=onlySel=askDel=false;
    save();
    return
  }
  draw()
};
