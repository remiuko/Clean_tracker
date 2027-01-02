/* Which buttons and features are shown. Choices persist per device. Settings lists them; the title-page editor changes a few. */
const SHOWN=(() => {
const SK='shelf.ui.vis';
/* d = hidden by default. h = CSS to hide. w = CSS to force-show (for things the app hides itself). */
const ALL=[
 ['nav','Page navigation links',0,'#nav .nl{display:none!important}','#nav .nl{display:flex!important}'],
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
 ['tp_cover','Cover button (opens images)',0,'#page .hd .cover-column{display:none!important}'],
 ['tp_share','Share icon',0,'#page [data-share]{display:none!important}'],
 ['tp_rel','Release status label',0,'#page .jctl [data-f="rel"]{display:none!important}'],
 ['tp_stat','Reading status label',0,'#page .jctl [data-f="status"]{display:none!important}'],
 ['tp_genres','Genre tags',0,'#page .hd .gn{display:none!important}'],
 ['tp_reviewed','Reviewed-at box',0,'#page .rvch{display:none!important}'],
 ['tp_type','Publication type',0,'#page .type-group{display:none!important}'],
 ['tp_desc','Description',0,'#page [data-blk="desc"]{display:none!important}'],
 ['tp_reviews','Reviews section',0,'#page [data-blk="reviews"]{display:none!important}'],
 ['tp_write','Write review button',0,'#page [data-studio="write"]{display:none!important}'],
 ['tp_pin','Pin',0,'#reviews [data-rv^="pin:"]{display:none!important}'],
 ['tp_ed','Edit',0,'#reviews [data-rv^="ed:"]{display:none!important}'],
 ['tp_del','Delete',0,'#reviews [data-rv^="del:"]{display:none!important}'],
 ['tp_edit','Title hub button',0,'#page [data-p="edit"]{display:none!important}'],
 ['tp_link','Reading link',0,'#page .reading-site{display:none!important}'],
 ['saveView','Save view',0,'#sv_b{display:none!important}'],
 ['sc_arrows','Previous and next arrows',0,'#sc .scarr{display:none!important}'],
 ['sc_count','Image counter',0,'#sc_pill{display:none!important}'],
 ['sc_palette','Palette & backgrounds',0,'#sc_studio{display:none!important}'],
 ['saved','Saved views',0,'#sv{display:none!important}'],
 ['demos','Add and remove demos',0,'#dm,#dx{display:none!important}'],
 ['backup','Full backup and restore',0,'#fbx,#fbr,#fbo{display:none!important}'],
 ['stats','Stats summary',0,'#stats{display:none!important}'],
];
const byId=Object.fromEntries(ALL.map(it=>[it[0],it]));
const load=()=>{try{return JSON.parse(localStorage.getItem(SK))||{}}catch(e){return{}}};
const store=o=>{try{localStorage.setItem(SK,JSON.stringify(o))}catch(e){saveFailed('visibility settings',e)}};
const hidden=(id,o=load())=>id in o?!!o[id]:!!byId[id]?.[2];
/** Applies the choices, then tells the screens. */
function apply(){
  const o=load();
  let st=document.getElementById('vis_rules');
  if(!st){st=document.createElement('style');st.id='vis_rules';document.head.append(st)}
  st.textContent=ALL.map(it=>hidden(it[0],o)?it[3]:(it[4]||'')).join('\n');
  dispatchEvent(new Event('shelf-shown'))
}
function toggle(id){const o=load();o[id]=!hidden(id,o);store(o);apply()}
/** Puts back the default for every id that matches. */
function reset(match){const o=load();const ids=Object.keys(o).filter(match);if(ids.length){ids.forEach(id=>delete o[id]);store(o)}apply()}
return {items:ALL,byId,hidden,toggle,reset,apply}
})();
