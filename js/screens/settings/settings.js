/* The account menu, the settings pop-up, and the pages under My profile. */
(() => {
const {get,put}=PREFS;
const el=(tag,id,cls)=>{const e=document.createElement(tag);if(id)e.id=id;if(cls)e.className=cls;return e};
const mrow=(k,l)=>`<button type="button" role="menuitem" class="mi" data-go="${k}"><span class="um-ri">${MENU_ICONS[k]||''}</span><span>${l}</span></button>`;
const TABS2=[['edit','Edit profile'],['profile','My profile'],['followed','Followed titles'],['collections','Collections'],['io','Upload / Import'],['settings','Settings']];
const um=el('div','','um');um.innerHTML='<button id="um_set" type="button" aria-label="Settings" title="Settings">'+GEAR+'</button><button id="um_me" type="button" aria-label="Account menu" aria-haspopup="menu" aria-expanded="false"></button>';$('#nav').append(um);
const pop=el('div','um_pop','pop');pop.setAttribute('role','menu');pop.setAttribute('aria-label','Account menu');pop.hidden=true;document.body.append(pop);
const me=el('section','me');me.hidden=true;me.innerHTML='<div class="crumb" id="me_trail" aria-label="Breadcrumb"></div><div id="me_hd"></div><nav class="snav" aria-label="Profile sections"></nav><div id="me_body"></div>';$('main').append(me);
/* Move the real import/export buttons so their existing actions keep working. Demo buttons stay put. */
const box=el('div','iobox','opt');['#im','#gb','#ij','#ial','#iml','#jf','#xj','#xc'].forEach(s=>box.append($(s)));
const hold=el('div','um_hold');hold.hidden=true;document.body.append(hold);hold.append(box);
/** Showcase mode: one class on the page, plus the room left under the top bar for the showcase. */
let scm0=null;
function setScm(){const on=get('showcase','off')==='on',r=document.documentElement;r.classList.toggle('scmode',on);
const nh=($('#nav')||{}).offsetHeight||64,ah=Math.max(300,innerHeight-nh-44-56);r.style.setProperty('--scm-ah',ah+'px');r.style.setProperty('--scm-sh',(ah*340/430).toFixed(1)+'px');
if(scm0!==on){scm0=on;setTimeout(()=>window.renderShowcase&&renderShowcase(),60)}}
addEventListener('resize',()=>{if(scm0){setScm();clearTimeout(setScm.t);setScm.t=setTimeout(()=>window.renderShowcase&&renderShowcase(),120)}});
addEventListener('shelf-theme',()=>{HOME.arrangeHome();$('#um_me').textContent=initials();setScm()});
shareData('name',{keys:['shelf.ui.name'],read:()=>get('name',''),write:v=>{put('name',v);$('#um_me').textContent=initials()}});
const initials=()=>get('name','Me').trim().split(/\s+/).map(w=>w[0]).join('').slice(0,2).toUpperCase();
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
if(p==='plugins')return PAGES.settings();
if(p==='theme')return APPEARANCE.picker();
if(p==='vis')return window.VIS?VIS.panel():'';
// Keep the original controls and event delegation inside desktop group boxes.
const group=(name,contents)=>compact && APPEARANCE.boxed()
  ? '<fieldset class="desk-group"><legend>'+name+'</legend>'+contents+'</fieldset>'
  : '<h4>'+name+'</h4>'+contents;
return [
  group('Display',settingsRow('data-pg="theme"','Theme','',APPEARANCE.name(),ICN.theme)+settingsRow('data-pg="vis"','Buttons &amp; features','',window.VIS&&VIS.count()?VIS.count()+' hidden':'All shown',ICN.sections)),
  group('Showcase mode',settingsChoice('showcase',get('showcase','off'),[['off','Off'],['on','On']])),
  group('Effects',settingsChoice('anim',get('anim',(window.matchMedia&&matchMedia('(prefers-reduced-motion:reduce)').matches)?'off':'on'),[['on','Animated'],['off','Still']])),
  group('Visual quality',settingsChoice('effectQuality',get('effectQuality','standard'),[['standard','Standard'],['high','High performance']])+'<small>Applies to every effect, background and theme. High performance looks sharper, smoother and richer, and uses more battery.</small>'),
  group('Data',(window.DROPBOX?settingsRow('data-dropbox','Dropbox backup','',DROPBOX.connected()?'On':'Off',ICN.refresh):'')+(window.SHELFSYNC?settingsRow('data-sync','Sync devices','',SHELFSYNC.on()?'On':'Off',ICN.refresh):'')+settingsRow('data-dt','Plug-ins','','',ICN.chart)+(window.CleanTrackerPlugins?settingsRow('data-pg="plugins"','Plug-in settings','','',ICN.sections):'')),
  group('Tools',settingsRow('data-dup','Find duplicates','','',ICN.check)+ratingSaves+(compact?'':settingsRow('data-alu','Update from AniList','','',ICN.refresh)+diagnostics)),
  group('Layout',settingsChoice('view',view,[['grid',ICN.grid+' Grid'],['rows',ICN.list+' List']])),
  group('Covers',settingsChoice('q',get('q','900'),[['900',ICN.sharp+' Sharp'],['600',ICN.feather+' Light']]))
].join('')}
const dlg=el('dialog','um_dlg');dlg.setAttribute('aria-labelledby','um_title');document.body.append(dlg);const ov=el('div','um_ov');document.body.append(ov);
let pg='main';
const note=()=>{const n=$('#um_note');if(n)n.textContent=['#warn','#note'].map(q=>document.querySelector(q)?.textContent||'').filter(Boolean).join(' ')};
['#warn','#note'].forEach(q=>{const e=document.querySelector(q);if(e)new MutationObserver(note).observe(e,{childList:true,subtree:true,characterData:true})});
/** Opens or refreshes the centred pop-up. p is main, theme, visibility or io. */
function modal(p){if(pg==='vis')VIS.unmount();const same=pg===p;pg=p;const io=p==='io',sub=p==='theme'||p==='vis'||p==='plugins',y=same?dlg.querySelector('.um-body')?.scrollTop||0:0;if(box.parentNode&&dlg.contains(box))hold.append(box);
const T={plugins:'Plug-ins',main:'Settings',theme:'Theme',vis:'Buttons & features',io:'Upload / Import'}[p];
dlg.toggleAttribute('data-fixed-size',io);
dlg.innerHTML=`<header>${sub?`<button type="button" data-pg="main" aria-label="Back to Settings">${iconSvg('<path d="M15 5l-7 7 7 7"/>')}</button>`:''}<h3 id="um_title">${T}</h3><button type="button" data-x aria-label="Close">${iconSvg('<path d="M6 6l12 12M18 6 6 18"/>')}</button></header><div class="um-body opt">${io?'<p id="um_note" role="status"></p>':options(p,true)}</div><footer>${p==='theme'?`<button type="button" data-reset="${p}">Reset ${p}</button>`:'<span></span>'}<button type="button" class="main" data-x>Done</button></footer>`;
if(io){$('#um_note').before(box)}
/* A dialog left open by an older non-modal call must be promoted, not mistaken for an already-open modal. */
if(dlg.open&&!dlg.matches(':modal'))dlg.close();
if(!dlg.open){try{dlg.showModal()}catch(err){dlg.show();}}
ov.classList.add('on');dlg.querySelector('.um-body').scrollTop=y;
if(p==='vis')VIS.mount(dlg.querySelector('.vis'))}
const refresh=()=>{APPEARANCE.apply();if(dlg.open)modal(pg);show()};
/** Lists titles as links to their pages. */
const links=a=>a.map(m=>`<div class="rowc"><a href="${titleLink(m)}">${esc(m.title)}</a> <small>${m.status} · Ch. ${esc(String(m.read||'–'))}</small></div>`).join('')||'<p>Nothing here yet.</p>';
/** Draws whichever sidebar page the address asks for. */
function show(){
if(location.hash==='#trends'){location.replace('#data/trends');return}
if(location.hash==='#data/overview'){location.replace('#data/insights');return}
if(/^#me\/reviews$/.test(location.hash)){location.replace('#data/reviews');return}
syncNavCurrent();
const dh=/^#data\/(\w+)$/.exec(location.hash);
if(dh){closePop();me.hidden=true;PAGES.open(dh[1]);return}
PAGES.leave();
const h=/^#me\/(\w+)$/.exec(location.hash),p=h&&h[1];me.hidden=!p;if(!p){if(box.closest('#me'))hold.append(box);$('#profile').parentNode===me.lastChild&&$('#page').after($('#trends'),$('#profile'));return}
['#lib','#page','#trends'].forEach(s=>$(s).hidden=true);pop.hidden=true;$('#um_me').setAttribute('aria-expanded','false');
const activeTab=(TABS2.find(t=>t[0]===p)||TABS2[0])[1];
renderTrail($('#me_trail'),activeTab);
const rd_=list.reduce((t,m)=>t+(+m.read||0),0),rv_=list.reduce((t,m)=>t+revs(m).length,0);
$('#me_hd').innerHTML=`<div class="mav" aria-hidden="true">${esc(initials())}</div><h2>${esc(get('name','Me'))}</h2><div class="mst">${[[list.length,'Titles'],[rd_.toLocaleString(),'Chapters'],[rv_,'Reviews'],[COLLECTIONS.all().length,'Collections']].map(([a,b])=>`<div><b>${a}</b><small>${b}</small></div>`).join('')}</div>`;
me.querySelector('nav.snav').innerHTML=TABS2.map(([k,l])=>`<button type="button" data-go="${k}" class="mi ${k===p?'on':''}" ${k===p?'aria-current="page"':''}><span class="um-ri">${MENU_ICONS[k]||''}</span><span>${l}</span></button>`).join('');
const b=$('#me_body'),pr=$('#profile');me.append(pr);pr.hidden=p!=='profile';b.dataset.tab=p;b.innerHTML='';
if(p==='profile')renderProfile();
if(p==='edit')b.innerHTML=`<h2>Edit profile</h2><label>Name <input id="um_name" value="${esc(get('name',''))}" maxlength="30"></label>`;
if(p==='followed')b.innerHTML='<h2>Followed titles</h2>'+(list.some(m=>m.bm)?links(list.filter(m=>m.bm)):'<p>No bookmarks yet.</p>');
if(p==='io'){b.innerHTML='<h2>Upload / Import</h2>';b.append(box)}
if(p==='settings')b.innerHTML=`<h2>Settings</h2><div class="opt">${options()}</div>`;
if(p==='collections')b.innerHTML=COLLECTIONS.page();
}
const openPlugins=()=>{if(!PAGES.openFirst())modal('plugins')};
addEventListener('shelf-open-plugins',openPlugins);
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
if(d.plugin){PAGES.toggle(d.plugin);modal('plugins');dlg.querySelector('[data-plugin="'+d.plugin+'"]')?.focus()}
if('resetLab' in d){PAGES.resetLab('background');modal('plugins')}
if('resetChart' in d){PAGES.resetLab('chart');modal('plugins')}
if('resetLibrary' in d){PAGES.resetLab('library');modal('plugins')}
if('resetCovers' in d){PAGES.resetLab('covers');modal('plugins')}
if('resetShowcase' in d){PAGES.resetLab('showcase');modal('plugins')}
if('openLab' in d){dlg.close();location.hash='#data/lab'}
if('measure' in d)PAGES.measure(()=>{if(dlg.open&&pg==='plugins')modal(pg)});
if(d.reset==='theme'){APPEARANCE.reset();refresh()}
if('dup'in d){dlg.close();closePop();setTimeout(()=>window.shelfDup&&window.shelfDup(),50)}
if('alu'in d){dlg.close();closePop();setTimeout(()=>window.shelfAlu&&window.shelfAlu(),50)}
if('dt'in d){dlg.close();closePop();openPlugins()}
if(d.gd)location.hash='data/'+d.gd;
if(d.set){const[k,v]=d.set.split(':');if(k==='view')$(`#views [data-v="${v}"]`).click();else put(k,v);if(k==='q')redraw();if(k==='showcase')setTimeout(()=>window.renderShowcase&&renderShowcase(),80);if(k==='match'&&window.PGM)PGM.sync();if((k==='match'||k==='anim'||k==='effectQuality')&&window.FX)FX.sync();refresh()}
if('new'in d){const n=prompt('Collection name');if(n&&n.trim()){COLLECTIONS.create(n.trim());show()}}
if(d.rm){COLLECTIONS.removeTitle(d.rm,d.t);show()}
else if(d.del){if(confirm('Delete this collection?'))COLLECTIONS.remove(d.del);show()}},true);
dlg.addEventListener('change',e=>{const i=e.target.dataset.col;if(i==null)return;APPEARANCE.setCustomColour(i,e.target.value);refresh()});
dlg.addEventListener('click',e=>{if(e.target===dlg)dlg.close()});
dlg.addEventListener('close',()=>{ov.classList.remove('on');if(dlg.contains(box))hold.append(box);show()});
me.addEventListener('change',e=>{if(e.target.id==='um_name'){put('name',e.target.value);$('#um_me').textContent=initials()}if(e.target.dataset.add){COLLECTIONS.addTitle(e.target.dataset.add,e.target.value);show()}});
addEventListener('hashchange',()=>{closePop();dlg.close();showInsights(/^#data\/(insights|analytics)$/.test(location.hash));redraw();show();if(/^#(data\/|profile|me\/|t-)/.test(location.hash))scrollTo(0,0)});
addEventListener('shelf-page',()=>{syncNavCurrent();const key=location.hash.slice(6);if(PAGES.has(key)){PAGES.refresh(key);$('#ins').hidden=true}if(/^#me\//.test(location.hash))['#lib','#page','#trends'].forEach(s=>$(s).hidden=true);if(/^#data\//.test(location.hash)){$('#lib').hidden=$('#page').hidden=true;$('#trends').hidden=key!=='trends'}});
APPEARANCE.apply();showInsights(/^#data\/(insights|analytics)$/.test(location.hash));const initialView=setTimeout(show,800);
addEventListener('hashchange',()=>clearTimeout(initialView),{once:true});
})();
