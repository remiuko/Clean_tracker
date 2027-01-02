/* Trackers: separate shelves for manhwa, novels, anime and others, and their dialog. */
/** The type shown for a title: its own, or the one its tracker suggests. */
function autoType(m){
  // The default Manhwa tracker also holds imported manga. It isn't proof of origin.
  const shelf=TRK.label(m).toLowerCase().replace(/\s/g,'');
  if(!m.mediaType||m.mediaType==='Novel'){
    if(shelf==='webnovel')return 'Webnovel';
    if(shelf==='lightnovel')return 'Light novel'
  }
  return m.mediaType||(m.mal?'Novel':'Unknown')
}

(() => {
const $1=s => document.querySelector(s);
const TKK=KEY+'.trackers',TKC=KEY+'.trackerCur';
const jset=(k,v) => { try { localStorage.setItem(k,JSON.stringify(v)) } catch(e) { saveFailed('your tracker changes',e) } };
const PRESETS=[['Webnovel','Chapter','📚'],['Anime','Episode','📺'],['Novel','Chapter','📖'],['Comic','Issue','🦸'],['Light novel','Volume','📕'],['Manga','Chapter','🈶']];
const saved=() => { try { return JSON.parse(localStorage.getItem(TKK)||'') } catch(_) { return null } };
let TR=saved();
if(!Array.isArray(TR)||!TR.length) TR=[{ id: 'manhwa',name: 'Manhwa',unit: 'Chapter',icon: '📖' }];
let curT=localStorage.getItem(TKC)||'';
if(curT&&!TR.some(t => t.id===curT)) curT='';
const trOf=m => TR.find(t => t.id===(m&&m.kind))||TR[0];
const saveTR=() => { jset(TKK,TR); try { localStorage.setItem(TKC,curT) } catch(e) { saveFailed('the selected tracker',e) } };
const srcOf=t => (t&&t.src)||(/novel/i.test((t&&t.name)||'')? 'mal':'anilist');
const kOf=x => TR.some(t => t.id===(x&&x.k))? x.k:TR[0].id;
window.TRK={
  label: m => trOf(m).name,
  options: m => TR.map(t=>`<option value="${esc(t.id)}" ${t.id===trOf(m).id?"selected":""}>${esc(t.icon)} ${esc(t.name)}</option>`).join(""),
  ok: m => !curT||trOf(m).id===curT,
  cur: () => curT,
  showOk: x => !curT||kOf(x)===curT,
  def: () => curT||TR[0].id,
  name: () => curT? (TR.find(t => t.id===curT)||{}).name||'':'',
  nov: m => srcOf(m? trOf(m):(curT? TR.find(t => t.id===curT):null))==='mal'
};

function trkBar() {
  const tabs=$1('#tabs'); if(!tabs) return;
  let el=$1('#trk');
  if(!el) { el=document.createElement('div'); el.id='trk'; const wm=$1('#nav .wm'); if(wm) wm.after(el); else tabs.before(el) }
  el.innerHTML=`<button data-trk="" aria-pressed="${!curT}">All</button>`+TR.map(t => `<button data-trk="${esc(t.id)}" aria-pressed="${curT===t.id}">${esc(t.icon||'')} ${esc(t.name)}</button>`).join('')+`<button data-stu="trackers" class="trk-add" aria-label="Add or edit trackers">＋</button>`
}


document.body.insertAdjacentHTML('beforeend','<dialog id="trk_dlg" class="stu"></dialog>');
function trkHtml() {
  const rows=TR.map((t,i) => `<div class="trow"><input data-tr="icon" data-i="${i}" value="${esc(t.icon||'')}" maxlength="2" aria-label="Icon"><input data-tr="name" data-i="${i}" value="${esc(t.name)}" aria-label="Name"><select data-tr="unit" data-i="${i}" aria-label="Unit">${['Chapter','Episode','Volume','Issue','Page'].map(u => `<option ${u===t.unit? 'selected':''}>${u}</option>`).join('')}</select><select data-tr="src" data-i="${i}" aria-label="Search and sync source"><option value="anilist" ${srcOf(t)==='anilist'? 'selected':''}>AniList</option><option value="mal" ${srcOf(t)==='mal'? 'selected':''}>Novels (MyAnimeList)</option></select>${TR.length>1? `<button data-stu="trdel" data-i="${i}" aria-label="Delete tracker">×</button>`:''}</div>`).join('');
  return `<h3>Trackers</h3><p class="mut">Separate shelves inside this site. Each title belongs to one tracker; the unit changes the wording on its page.</p>${rows}<div class="g">Add a tracker</div><div class="chips">${PRESETS.map((p,i) => `<button data-stu="tradd" data-i="${i}">${p[2]} ${p[0]}</button>`).join('')}<button data-stu="tradd" data-i="-1">＋ Custom</button></div><div class="row2"><button data-stu="trclose" class="main">Done</button></div>`
}
function openTrk() { const d=$1('#trk_dlg'); d.innerHTML=trkHtml(); if(!d.open) d.showModal() }

document.addEventListener('click',e => {
  const t=e.target;
  const tb=t.closest&&t.closest('[data-trk]');
  if(tb) {
    if(selOn&&curT!==tb.dataset.trk) clearSelection();
    curT=tb.dataset.trk; saveTR(); trkBar(); redraw(); return
  }
  const a=t.closest&&t.closest('[data-stu]'); if(!a) return;
  const act=a.dataset.stu,i=+a.dataset.i;
  if(act==='trackers') openTrk();
  else if(act==='trclose') { $1('#trk_dlg').close() }
  else if(act==='tradd') {
    const p=i>=0? PRESETS[i]:['New tracker','Chapter','🗂️'];
    TR.push({ id: 't'+Date.now().toString(36),name: p[0],unit: p[1],icon: p[2] }); saveTR(); trkBar(); redraw(); openTrk()
  } else if(act==='trdel') {
    const x=TR[i]; if(!x||TR.length<2) return;
    if(!confirm('Delete the "'+x.name+'" tracker? Its titles move to "'+(i? TR[0].name:TR[1].name)+'".')) return;
    const fall=i? TR[0].id:TR[1].id; list.forEach(m => { if(trOf(m).id===x.id) m.kind=fall });
    TR.splice(i,1); if(curT===x.id) curT=''; saveTR(); trkBar(); save(); openTrk()
  }
});
document.addEventListener('change',e => {
  const x=e.target.closest&&e.target.closest('[data-tr]'); if(!x) return;
  const t=TR[+x.dataset.i]; if(!t) return;
  t[x.dataset.tr]=x.value.trim()||t[x.dataset.tr]; saveTR(); trkBar(); redraw()
});
/* ---------- layout: pages in the top bar, Select/Sync beside settings, Add beside the folder tabs ---------- */
{
  const um=$1('#nav .um'),gear=$1('#um_set');
  if(um&&gear) ['sel_b','sv_b','sync_b'].forEach(id => { const b=document.getElementById(id); if(b) um.insertBefore(b,gear) });
  const tabs=$1('#tabs'),add=$1('#add');
  if(tabs&&add&&!$1('#tabrow')) { const row=document.createElement('div'); row.id='tabrow'; tabs.before(row); row.append(tabs,add) }
}
trkBar();
HOME.arrangeHome();
/* ---------- other tabs and devices ---------- */
function reload() {
  const next=saved();
  if(!Array.isArray(next)||!next.length||JSON.stringify(next)===JSON.stringify(TR)) return;
  TR=next;
  if(curT&&!TR.some(t => t.id===curT)) curT='';
  trkBar(); redraw()
}
addEventListener('storage',e => { if(e.key?.endsWith(TKK)) reload() });
shareData('trackers',{ keys: [TKK,TKC],read: () => saved()||TR,write: next => { jset(TKK,next); reload() } });
})();
