/* Addresses of title pages. */
/** Address of a title's page. It uses the permanent ID, so edits elsewhere never point it at another title. */
function titleLink(m) {
  if(!m.id) assignIds(list);
  return '#t-'+encodeURIComponent(m.id)
}
/** True when the address is a title page's. */
const onTitlePage=() => location.hash.startsWith('#t-');
/** Position in `rows` of the title in the address, or -1. Links from before IDs hold the position itself. */
function routeIndex(rows=list) {
  if(!onTitlePage()) return -1;
  const key=location.hash.slice(3);
  if(/^\d+$/.test(key)) return +key<rows.length? +key:-1;
  try { const id=decodeURIComponent(key); return rows.findIndex(m => m.id===id) } catch(_) { return -1 }
}

// Leave the page of a title that another tab or an import removed.
addEventListener('shelf-library-replaced',({ detail: { old } }) => {
  const shown=old[routeIndex(old)];
  if(shown&&!list.some(m => m===shown||m.id===shown.id)) location.hash=''
});
