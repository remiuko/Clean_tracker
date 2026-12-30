/* Manhwa shelf - Theme palette, One Data page, settings pop-up, home section order */
/**
 * Menus, sidebar pages, themes and collections. Wrapped so its names stay private.
 */
(() => {
const get=(k,d)=>{try{return localStorage.getItem('shelf.ui.'+k)??d}catch(e){return d}},put=(k,v)=>{try{localStorage.setItem('shelf.ui.'+k,v)}catch(e){}};
const cols=()=>{try{return JSON.parse(get('cols','[]'))}catch(e){return[]}},saveCols=c=>put('cols',JSON.stringify(c));
const THEMES={
 "Main":{"dark":["#191A1C","#202225","#151618","#34363A","#AB98EF","#F2F2F3","#B0B2B8","#AB98EF"],"light":["#F4F7FA","#FFFFFF","#14181F","#475263","#0B7285","#6366F1"]},
 "GitHub":{"light":["#FFFFFF","#F6F8FA","#1F2328","#59636E","#0969DA","#1F883D"],"dark":["#0D1117","#161B22","#E6EDF3","#8D96A0","#2F81F7","#3FB950"]},
 "Ukiyo-e":{"dark":["#111824","#172133","#0C111B","#31445E","#D9553F","#ECE3D2","#B7C0CE","#4B76A8"],"light":["#EFE7D8","#F6EFE2","#1F1B18","#5C544B","#C83E2B","#26466D"]},
 "Riso Zine":{"dark":["#171619","#222026","#111013","#45414B","#F26072","#F3EEE1","#C3BEB3","#5A8BFF"],"light":["#F4EFE2","#FBF7EC","#1B1918","#5B564E","#E84B5F","#1D4FD8"]},
 "PS1 CRT":{"dark":["#0C1018","#141B29","#080B12","#2D3E5E","#F2B63D","#D8E4F8","#96A8C4","#38C6B5"],"light":["#DCDFE5","#ECEEF2","#18202B","#525D6D","#2B50AA","#C93B4B"]},
 "Kintsugi":{"dark":["#141210","#1C1915","#0E0C0A","#3A3227","#D4AE5F","#EDE8DE","#B8B0A2","#9E7B3F"],"light":["#F1EEE8","#F9F6F0","#1F1C18","#6E6659","#9A7426","#5C4B2C"]},
 "Oscilloscope":{"dark":["#101511","#171E18","#0B0F0C","#2D3D30","#6CE08A","#DCE6DD","#95AB99","#E5A93C"],"light":["#E7E9E5","#F4F5F2","#1A1E1B","#525B54","#1E7E45","#C85A17"]},
 "Botanical Press":{"dark":["#141914","#1B221B","#0F130F","#334033","#8FB893","#EBE7DC","#B0B5A6","#C98A55"],"light":["#F3EFE4","#FAF7EF","#24231C","#5B5A4D","#4E6E52","#9C5238"]},
 "Bauhaus":{"dark":["#161616","#212121","#0E0E0E","#474747","#EC5640","#F2EFE9","#B8B4AC","#4D7FE0"],"light":["#F5F3EC","#FFFFFF","#141414","#4F4E49","#D63B27","#1F4DA8"]},
 "Stained Glass":{"dark":["#111118","#1A1926","#0B0B11","#39364E","#E09F3E","#EFEAF0","#B8B0C2","#C84B6B"],"light":["#F3F0EA","#FAF8F3","#201E28","#5E5A6A","#284B9B","#B46914"]},
 "Cassette Deck":{"dark":["#15161A","#1F2127","#0F1013","#3B3E47","#E86B2C","#EAE6DE","#A6A8B0","#D4956A"],"light":["#E8E8EC","#F5F5F7","#1C1D22","#5C6069","#C94E14","#3D434F"]}
};
Object.assign(THEMES, {"Comick": {"light": ["#F8FAFC", "#FFFFFF", "#0F172A", "#64748B", "#0284C7", "#6366F1"], "dark": ["#0F172A", "#1E293B", "#E2E8F0", "#94A3B8", "#38BDF8", "#818CF8"]}, "MangaDex": {"light": ["#FFFFFF", "#F0F1F2", "#191A1C", "#5C6066", "#FF6740", "#2C7BE5"], "dark": ["#191A1C", "#24262A", "#F0F1F2", "#A3A8B0", "#FF7A59", "#529CFF"]}, "Bato.to": {"light": ["#F3F4F6", "#FFFFFF", "#111827", "#6B7280", "#4F46E5", "#EC4899"], "dark": ["#111827", "#1F2937", "#F9FAFB", "#9CA3AF", "#818CF8", "#F472B6"]}, "Tappytoon": {"light": ["#F4F6FB", "#FFFFFF", "#141923", "#5B6577", "#14B8A6", "#6366F1"], "dark": ["#0E1117", "#191F2B", "#EDF2F7", "#94A0B5", "#2DD4BF", "#818CF8"]}, "Ink / Paper Sepia": {"light": ["#F4EFE6", "#FBF8F3", "#2B2622", "#736B62", "#B86B35", "#5C7A67"], "dark": ["#181614", "#24211E", "#EBE5DC", "#A39A90", "#DDA06B", "#84A991"]}, "Notion": {"light": ["#FFFFFF", "#F7F6F3", "#37352F", "#787774", "#2383E2", "#D9730D"], "dark": ["#191919", "#252525", "#E6E5E3", "#9B9A97", "#529CCA", "#FFA344"]}, "Letterboxd": {"light": ["#E8EDF2", "#F1F5F9", "#14181C", "#52606D", "#00B020", "#FF6700"], "dark": ["#14181C", "#1C232B", "#DDE6EE", "#8999A8", "#00E054", "#FF8000"]}, "Spotify": {"light": ["#F6F7F8", "#FFFFFF", "#121212", "#535353", "#169C46", "#1DB954"], "dark": ["#121212", "#181818", "#FFFFFF", "#B3B3B3", "#1ED760", "#535353"]}, "Twitter / X (Dim)": {"light": ["#EBF3FA", "#F7FAFC", "#0F1419", "#536471", "#1D9BF0", "#00BA7C"], "dark": ["#15202B", "#1E2E3E", "#F7F9F9", "#8B98A5", "#1D9BF0", "#00BA7C"]}});
const THEME_SKIN={
 "Main":["main","Default"],
 "GitHub":["github","Code host"],
 "Ukiyo-e":["ukiyoe","Woodblock"],
 "Riso Zine":["risozine","Print zine"],
 "PS1 CRT":["ps1","90s console"],
 "Kintsugi":["kintsugi","Gold ceramic"],
 "Oscilloscope":["oscilloscope","Analog lab"],
 "Botanical Press":["botanical","Herbarium"],
 "Bauhaus":["bauhaus","Modernist"],
 "Stained Glass":["stainedglass","Cathedral"],
 "Cassette Deck":["cassette","Hi-fi deck"]
};
const DEF='Main',mode_=()=>get('mode','dark')==='light'?'light':'dark';
const activeThemeName=()=>{const n=get('theme',DEF);return n==='Custom'||THEMES[n]?n:DEF};
const hx=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)),mix=(a,b,p)=>{const x=hx(a),y=hx(b);return'#'+x.map((v,i)=>Math.round(v+(y[i]-v)*p).toString(16).padStart(2,'0')).join('')};
/** Returns [bg, surface, well, line, accent, text, text2, accent2] for the saved theme and mode. */
const build=(p,lt)=>[p[0],p[1],lt?mix(p[0],p[2],.05):mix(p[0],'#000000',.3),mix(p[1],p[2],lt?.16:.14),p[4],p[2],p[3],p[5]];
const pal=(n,m)=>{const p=(THEMES[n]||THEMES[DEF])[m];return p.length>6?p:build(p,m==='light')};
const theme=()=>{const n=activeThemeName();if(n==='Custom'){const c=get('custom','#0F131A,#161B24,#66e3f5').split(',');return[c[0],c[1],c[0],c[1],c[2]]}return pal(n,mode_())};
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
const GEAR='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10.48 4.86 L10.75 2.48 L13.25 2.48 L13.52 4.86 A7.3 7.3 0 0 1 15.98 5.88 L17.84 4.38 L19.62 6.16 L18.12 8.02 A7.3 7.3 0 0 1 19.14 10.48 L21.52 10.75 L21.52 13.25 L19.14 13.52 A7.3 7.3 0 0 1 18.12 15.98 L19.62 17.84 L17.84 19.62 L15.98 18.12 A7.3 7.3 0 0 1 13.52 19.14 L13.25 21.52 L10.75 21.52 L10.48 19.14 A7.3 7.3 0 0 1 8.02 18.12 L6.16 19.62 L4.38 17.84 L5.88 15.98 A7.3 7.3 0 0 1 4.86 13.52 L2.48 13.25 L2.48 10.75 L4.86 10.48 A7.3 7.3 0 0 1 5.88 8.02 L4.38 6.16 L6.16 4.38 L8.02 5.88 A7.3 7.3 0 0 1 10.48 4.86 Z"/><circle cx="12" cy="12" r="3.1"/></svg>';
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
const DT=[['reviews','Reviews',MI.reviews],['genome','Taste Genome',ICN.feather],['constellation','Title Graph','<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="5" cy="16" r="3"/><circle cx="12" cy="5" r="3"/><circle cx="20" cy="15" r="2"/><path d="M7 14l4-6m3-1 5 6M8 16l10-1"/></svg>'],['dashboard','Tracker Insights',ICN.trend]];
const views={
  reviews:async()=>reviewStudio.render,
  dashboard:()=>import('./tracker-insights.js?v=164').then(m=>m.openInsights),
  genome:()=>import('./taste-genome.js?v=154').then(m=>m.renderGenome),
  constellation:()=>import('./constellation.js?v=158').then(m=>m.renderMap)
};
const panels=new Map();
for(const key of Object.keys(views)){
  const host=el('div',key);
  host.hidden=true;
  $('#dp_body').append(host);
  panels.set(key,host);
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

function refreshPanel(key){
  const host=panels.get(key);
  if(host.busy)return;
  host.busy=true;
  views[key]().then(render=>{
    if(location.hash==='#data/'+key)render(host);
  }).catch(err=>{console.error(err);host.textContent='Could not load this view. Please reload the page.'}).finally(()=>{host.busy=false});
}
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
$('#dp_nav').innerHTML=DT.map(([v,l,ic])=>`<button type="button" data-gd="${v}" class="mi ${v===k?'on':''}" ${v===k?'aria-current="page"':''}><span class="um-ri">${ic}</span><span>${l}</span></button>`).join('');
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
/** Applies the saved theme, then the home section order and visibility. */
function look_(){const n0=activeThemeName(),slug=n0==='Custom'?'custom':(THEME_SKIN[n0]?.[0]||'main'),t=theme(),n=parseInt(t[0].slice(1),16),light=((n>>16)*.3+((n>>8)&255)*.6+(n&255)*.1)>150;
document.documentElement.dataset.skin=slug;document.documentElement.dataset.mode=light?'light':'dark';
const v={'--bg':t[0],'--surf':t[1],'--well':t[2],'--line':t[3],'--ln':t[3],'--acc':t[4],'--t1':t[5]||(light?'#14181f':'#F1F5F9'),'--tx':t[5]||(light?'#14181f':'#e6e9ec'),'--t2':t[6]||(light?'#475263':'#94A3B8'),'--t3':t[6]?mix(t[6],t[0],.25):(light?'#66707f':'#6b7681'),'--acc2':t[7]||t[4]};
const hasArt=slug!=='main'&&slug!=='github'&&slug!=='custom';
let css=document.getElementById('um_theme');if(!css){css=el('style','um_theme');document.head.append(css)}
css.textContent=`:root,body,.sx,.th,.cm{${Object.entries(v).map(([k,x])=>k+':'+x+'!important').join(';')};color-scheme:${light?'light':'dark'}}body{background:${t[0]}!important;color:var(--t1)}${hasArt?`#nav{color:var(--t1)}.main{background:transparent!important;color:${light?'var(--t1)':'#fff'}!important}`:`#nav{background:${t[0]}!important;color:var(--t1)}.main{background:var(--bg)!important;color:${light?'var(--t1)':'#fff'}!important}`}`;
arrangeHome();$('#um_me').textContent=initials();setScm()}
const MOON='<svg viewBox="0 0 24 24"><path d="M20 14.5A8 8 0 019.5 4 8 8 0 1020 14.5z"/></svg>',SUN='<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
const row=(a,title,sub,val='',ic='')=>`<button type="button" class="um-row" ${a}>${ic? `<span class="um-ri">${ic}</span>`:''}<span class="um-rt"><b>${title}</b>${sub?`<small>${sub}</small>`:''}</span><em>${val} ›</em></button>`;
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
if(p==='theme'){const cur=activeThemeName(),lt=mode_()==='light',c=get('custom','#0F131A,#161B24,#66e3f5').split(',');
const card=([n,t])=>{const sub=THEME_SKIN[n]?.[1]||'';return`<button type="button" class="um-card ${n===cur?'on':''}" data-set="theme:${n}" aria-pressed="${n===cur}"><i class="sw" style="background-color:${t[0]};border-color:${t[3]}"><u style="background:${lt?'#1f2328':'#f2f2f3'}"></u><u style="background:${lt?'#5558':'#fff6'};width:65%"></u><s style="background:${t[4]}"></s></i><span class="um-cn"><span>${n}${sub?`<small>${sub}</small>`:''}</span>${n===cur?'<b class="um-ck">✓</b>':''}</span></button>`};
return seg('mode',lt?'light':'dark',[['dark',MOON+' Dark'],['light',SUN+' Light']])+'<h4>Page background</h4>'+seg('match',get('match','off'),[['off','Theme colours'],['on','Match showcase']])+'<h4>Theme</h4>'+`<div class="um-grid">${Object.keys(THEMES).map(n=>card([n,pal(n,lt?'light':'dark')])).join('')}<button type="button" class="um-card ${cur==='Custom'?'on':''}" data-set="theme:Custom" aria-pressed="${cur==='Custom'}"><i class="sw plus">+</i><span class="um-cn"><span>Custom<small>Pick colours</small></span>${cur==='Custom'?'<b class="um-ck">✓</b>':''}</span></button></div>`+(cur==='Custom'?['Background','Panels','Accent'].map((l,i)=>`<label>${l} <input type="color" data-col="${i}" value="${c[i]}"></label> `).join(''):'')}
if(p==='vis')return window.VIS?VIS.panel():'';
return'<h4>Display</h4>'+row('data-pg="theme"','Theme','',activeThemeName(),ICN.theme)+row('data-pg="vis"','Buttons &amp; features','',window.VIS&&VIS.count()?VIS.count()+' hidden':'All shown',ICN.sections)+'<h4>Showcase mode</h4>'+seg('showcase',get('showcase','off'),[['off','Off'],['on','On']])+'<h4>Effects</h4>'+seg('anim',get('anim',(window.matchMedia&&matchMedia('(prefers-reduced-motion:reduce)').matches)?'off':'on'),[['on','Animated'],['off','Still']])+'<h4>Effect quality</h4>'+seg('effectQuality',get('effectQuality','standard'),[['standard','Standard'],['high','High resolution']])+'<h4>Data</h4>'+row('data-dt','Plug-ins','','',ICN.chart)+'<h4>Tools</h4>'+row('data-dup','Find duplicates','','',ICN.check)+ratingSaves+(compact?'':row('data-alu','Update from AniList','','',ICN.refresh)+diagnostics)+'<h4>Layout</h4>'+seg('view',view,[['grid',ICN.grid+' Grid'],['rows',ICN.list+' List']])+'<h4>Covers</h4>'+seg('q',get('q','900'),[['900',ICN.sharp+' Sharp'],['600',ICN.feather+' Light']])}
const dlg=el('dialog','um_dlg');dlg.setAttribute('aria-labelledby','um_title');document.body.append(dlg);const ov=el('div','um_ov');document.body.append(ov);
let pg='main';
const note=()=>{const n=$('#um_note');if(n)n.textContent=['#warn','#note'].map(q=>document.querySelector(q)?.textContent||'').filter(Boolean).join(' ')};
['#warn','#note'].forEach(q=>{const e=document.querySelector(q);if(e)new MutationObserver(note).observe(e,{childList:true,subtree:true,characterData:true})});
/** Opens or refreshes the centred pop-up. p is main, theme, visibility or io. */
function modal(p){if(pg==='vis')VIS.unmount();const same=pg===p;pg=p;const io=p==='io',sub=p==='theme'||p==='vis',y=same?dlg.querySelector('.um-body')?.scrollTop||0:0;if(box.parentNode&&dlg.contains(box))hold.append(box);
const T={main:'Settings',theme:'Theme',vis:'Buttons & features',io:'Upload / Import'}[p];
dlg.toggleAttribute('data-fixed-size',io);
dlg.innerHTML=`<header>${sub?'<button type="button" data-pg="main" aria-label="Back to Settings">‹</button>':''}<h3 id="um_title">${T}</h3><button type="button" data-x aria-label="Close">×</button></header><div class="um-body opt">${io?'<p id="um_note" role="status"></p>':options(p,true)}</div><footer>${sub&&p!=='vis'?`<button type="button" data-reset="${p}">Reset ${p}</button>`:'<span></span>'}<button type="button" class="main" data-x>Done</button></footer>`;
if(io){$('#um_note').before(box)}
/* A dialog left open by an older non-modal call must be promoted, not mistaken for an already-open modal. */
if(dlg.open&&!dlg.matches(':modal'))dlg.close();
if(!dlg.open){try{dlg.showModal()}catch(err){dlg.show();}}
ov.classList.add('on');dlg.querySelector('.um-body').scrollTop=y;
if(p==='vis')VIS.mount(dlg.querySelector('.vis'))}
const refresh=()=>{look_();if(dlg.open)modal(pg);show()};
/** Lists titles as links to their pages. */
const links=a=>a.map(m=>`<div class="rowc"><a href="#t-${list.indexOf(m)}">${esc(m.title)}</a> <small>${m.status} · Ch. ${esc(String(m.read||'–'))}</small></div>`).join('')||'<p>Nothing here yet.</p>';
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
if(p==='collections')b.innerHTML='<h2>Collections</h2><button type="button" class="main" data-new>New collection</button>'+cols().map((c,i)=>`<div class="rowc"><b>${esc(c.n)}</b> <button type="button" data-del="${i}">Delete</button><br><select data-add="${i}" aria-label="Add title to ${esc(c.n)}"><option value="">Add a title…</option>${list.filter(m=>!c.t.includes(m.title)).map(m=>`<option>${esc(m.title)}</option>`).join('')}</select>${c.t.map(t=>{const m=list.find(x=>x.title===t);return m?`<p><a href="#t-${list.indexOf(m)}">${esc(t)}</a> <button type="button" data-rm="${i}" data-t="${esc(t)}" aria-label="Remove ${esc(t)}">×</button></p>`:''}).join('')}</div>`).join('');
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
if(d.go){closePop();if(d.go==='io'){modal('io')}else if(d.go==='plugins'){location.hash='#data/genome'}else location.hash='me/'+d.go}
if('x'in d)dlg.close();
if(d.pg)modal(d.pg);
if(d.reset==='theme'){put('custom','');put('theme',DEF);put('mode','dark');refresh()}
if('dup'in d){dlg.close();closePop();setTimeout(()=>window.shelfDup&&window.shelfDup(),50)}
if('alu'in d){dlg.close();closePop();setTimeout(()=>window.shelfAlu&&window.shelfAlu(),50)}
if('dt'in d){dlg.close();closePop();location.hash='data/genome'}
if(d.gd)location.hash='data/'+d.gd;
if(d.set){const[k,v]=d.set.split(':');if(k==='view')$(`#views [data-v="${v}"]`).click();else put(k,v);if(k==='q')draw();if(k==='showcase')setTimeout(()=>window.renderShowcase&&renderShowcase(),80);if(k==='match'&&window.PGM)PGM.sync();if((k==='match'||k==='anim'||k==='effectQuality')&&window.FX)FX.sync();refresh()}
if('new'in d){const n=prompt('Collection name');if(n&&n.trim()){saveCols([...cols(),{n:n.trim(),t:[]}]);show()}}
if(d.del||d.rm){const c=cols();if(d.rm)c[d.rm].t=c[d.rm].t.filter(x=>x!==d.t);else if(confirm('Delete this collection?'))c.splice(d.del,1);saveCols(c);show()}},true);
dlg.addEventListener('change',e=>{const i=e.target.dataset.col;if(i==null)return;const c=get('custom','#0F131A,#161B24,#66e3f5').split(',');c[i]=e.target.value;put('custom',c.join(','));refresh()});
dlg.addEventListener('click',e=>{if(e.target===dlg)dlg.close()});
dlg.addEventListener('close',()=>{ov.classList.remove('on');if(dlg.contains(box))hold.append(box);show()});
me.addEventListener('change',e=>{if(e.target.id==='um_name'){put('name',e.target.value);look_()}if(e.target.dataset.add){const c=cols();c[e.target.dataset.add].t.push(e.target.value);saveCols(c);show()}});
addEventListener('hashchange',()=>{closePop();dlg.close();insOn=/^#data\/(insights|analytics)$/.test(location.hash);dpOn=/^#data\//.test(location.hash);draw();show();if(/^#(data\/|profile|me\/|t-)/.test(location.hash))scrollTo(0,0)});
const orig=page;page=function(){orig();syncNavCurrent();const key=location.hash.slice(6);if(panels.has(key)){refreshPanel(key);$('#ins').hidden=true}if(/^#me\//.test(location.hash))['#lib','#page','#trends'].forEach(s=>$(s).hidden=true);if(/^#data\//.test(location.hash)){$('#lib').hidden=$('#page').hidden=true;$('#trends').hidden=key!=='trends'}};
look_();insOn=/^#data\/(insights|analytics)$/.test(location.hash);dpOn=/^#data\//.test(location.hash);const initialView=setTimeout(show,800);
addEventListener('hashchange',()=>clearTimeout(initialView),{once:true});
})();
