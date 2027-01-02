/* Saving the library to a file. */
let dl_=null;
claude.use('downloads').then(d => {
  dl_=d;
  $('#xj').hidden=$('#xc').hidden=!d
});

/**
 * Downloads a backup file.
 *
 * Args:
 *   name (string): File name.
 *   text (string): File contents.
 *
 * Returns:
 *   boolean: True once the browser has accepted the download.
 */
async function dl(name,text) {
  if(!dl_) return;
  try {
    await dl_.save({ filename: name,data: text });
    return true
  } catch(e) {
    warn('The download didn’t go through.')
  }
}

$('#xj').onclick=async () => {
  let art;
  try { art=await allCovers() } catch(e) { warn('Couldn’t read your covers, so nothing was exported. Reload and try again.'); return }
  dl('manhwa-backup.json',JSON.stringify(list.map(m => ({ ...m,coverData: art[m.cover]||'',galleryData: extra(m).map(k => [k,art[k]||'']),reviewImageData: [...new Set([...(m.reviews||[]).flatMap(r => r.attachments||[]),...(m.reviewDraft?.attachments||[])])].map(k => [k,art[k]||'']) })),null,2),'application/json');
};

$('#xc').onclick=() => dl('manhwa-backup.csv','\ufeff'+[FIELDS,...list.map(m => FIELDS.map(k => ['reviews','reviewDraft','journal'].includes(k)? JSON.stringify(m[k]??(k==='reviews'? []:null)):m[k]))].map(r => r.map(v => '"'+String(v).replace(/"/g,'""')+'"').join(',')).join('\r\n'),'text/csv');
