/* Saved views: filter combinations shown as chips. */
(() => {
const sk='shelf.ui.smart',sl=() => { try { return JSON.parse(localStorage.getItem(sk)||'[]') } catch(_) { return [] } },ss=a => { try { localStorage.setItem(sk,JSON.stringify(a)) } catch(_) { } };
const cur=() => ({ tab,rated,onlyNew,pickNext,stale:$('#stale').checked,so,min: $('#min').value,g: $('#fg').value,nc: $('#nc').checked,q: $('#q').value.trim() });
const same=(a,b) => ['tab','rated','onlyNew','pickNext','stale','so','min','g','nc','q'].every(k => (a[k]||false)===(b[k]||false));
const svb=$('#sv');
function renderSv() {
  const c=cur(),a=sl();
  svb.innerHTML=a.map((v,i) => `<span style="display:inline-flex"><button class="c" data-ap="${i}" aria-pressed="${same(v,c)}">${esc(v.n)}</button><button class="x" data-srm="${i}" aria-label="Delete ${esc(v.n)}">×</button></span>`).join('')
}
$('#sv_b').onclick=() => {
  const n=(prompt('Name this view (for example “Backlog, 8+”)')||'').trim();
  if(!n) return;
  ss([...sl().filter(x => x.n!==n),{ n,...cur() }]);
  renderSv();
  $('#note').textContent='Saved view “'+n+'”.'
};
svb.onclick=e => {
  const b=e.target.closest('button');
  if(!b) return;
  const a=sl();
  if(b.dataset.sv) {
    const n=(prompt('Name this view (for example “Backlog, 8+”)')||'').trim();
    if(n) { ss([...a.filter(x => x.n!==n),{ n,...cur() }]); renderSv() }
  } else if(b.dataset.srm) { a.splice(+b.dataset.srm,1); ss(a); renderSv() }
  else if(b.dataset.ap) {
    const v=a[+b.dataset.ap];
    setLibraryView({ tab:v.tab||'',rated:!!v.rated,onlyNew:!!v.onlyNew,pickNext:!!v.pickNext,so:v.so||so });
    $('#stale').checked=!!v.stale;
    $('#min').value=v.min||'';$('#fg').value=v.g||'';$('#nc').checked=!!v.nc;$('#q').value=v.q||'';
    draw()
  }
};
addEventListener('shelf-draw',renderSv);
shareData('views',{ keys: [sk],read: sl,write: next => { ss(next); renderSv() } });
renderSv();
})();
