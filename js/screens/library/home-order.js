/* The order of the library's sections, and which are hidden. */
(() => {
const {get,put}=PREFS;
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
 setOrder(keys){put('order',keys.join(','));arrangeHome();redraw()},
 setHidden(keys){put('hide',keys.join(','));arrangeHome();redraw()},
 reset(){put('order','');put('hide','');arrangeHome()}
};
})();
