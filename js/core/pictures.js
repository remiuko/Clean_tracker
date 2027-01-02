/* Covers, review photos and Showcase images: saving, loading on demand, and small copies. */
let covers={},covRef=null;
/** Uses the database for pictures. */
const openPictures=store => { covRef=store };
/** Uses the pictures kept in localStorage, where there is no database. */
function loadLocalPictures() {
  try { covers=JSON.parse(localStorage.getItem(KEY+'.c')||'{}') } catch(_) { covers={} }
  if(!covers||typeof covers!=='object'||Array.isArray(covers)) covers={}
}

/** Finds pictures another tab added since this one opened. */
async function loadNewCovers() {
  if(!covRef) return;
  const known=coverKeys.size;
  try { noteCovers(await run('readonly',o => o.getAllKeys(coverRange()))) } catch(_) { return }
  if(coverKeys.size!==known) queueDraw()
}


/* ---- pictures. Title covers and review photos stay in the database until something shows them.
   coverKeys names every saved picture. `covers` holds the ones in memory: Showcase images, pictures
   that could not be saved, and the most recently used of the rest. ---- */
const COVER_PATH='data/users/me/shelf/covers/',COVER_MEMORY=24e6;
const coverRange=() => IDBKeyRange.bound(COVER_PATH,COVER_PATH+'\uffff');
const coverKeys=new Set(),coverReads=new Map(),coverStamps=new Map(),recentCovers=new Map();
let recentSize=0;
const isPicture=d => typeof d==='string'&&/^data:image\//.test(d);
const noteCovers=paths => paths.forEach(p => coverKeys.add(p.slice(COVER_PATH.length)));

/** True if this picture exists, in memory or saved. */
const hasCover=k => !!k&&(coverKeys.has(k)||isPicture(covers[k]));
/** Identifies a picture's current contents without reading it. Empty if there is none. */
const artOf=k => hasCover(k)? k+':'+(coverStamps.get(k)||0):'';

/** Lists the saved pictures and loads the Showcase ones, which are needed at once. */
function readArtwork() {
  return run('readonly',o => {
    const keys=o.getAllKeys(coverRange()),index=o.get(COVER_PATH+'showcase');
    keys.onsuccess=() => noteCovers(keys.result);
    index.onsuccess=() => {
      const saved=index.result?.d;
      if(typeof saved!=='string') return;
      covers.showcase=saved;
      let images=[];
      try { images=JSON.parse(saved) } catch(_) { }
      if(Array.isArray(images)) for(const image of images) for(const end of ['','t','m','s']) {
        const k=String(image?.id)+end,picture=o.get(COVER_PATH+k);
        picture.onsuccess=() => { if(picture.result) covers[k]=picture.result.d }
      }
    };
    return keys
  })
}

/** Marks a saved picture as just used, and lets go of the oldest ones beyond the memory limit. */
function keepRecent(k) {
  recentSize-=recentCovers.get(k)||0;
  recentCovers.delete(k);
  recentCovers.set(k,covers[k].length);
  recentSize+=covers[k].length;
  for(const [old,size] of recentCovers) {
    if(recentSize<=COVER_MEMORY||old===k) break;
    recentCovers.delete(old);
    recentSize-=size;
    delete covers[old]
  }
}

/**
 * Reads one picture, from memory if it is there.
 *
 * Args:
 *   k (string): Image key.
 *
 * Returns:
 *   Promise<string>: Data URL, or an empty string if there is no such picture.
 */
async function loadCover(k) {
  if(isPicture(covers[k])) {
    if(recentCovers.has(k)) keepRecent(k);
    return covers[k]
  }
  if(!covRef||!coverKeys.has(k)) return '';
  if(!coverReads.has(k)) {
    coverReads.set(k,run('readonly',o => o.get(COVER_PATH+k)).then(saved => {
      // It may have been replaced or removed during the read.
      if(!isPicture(covers[k])) {
        if(!coverKeys.has(k)||!isPicture(saved?.d)) return '';
        covers[k]=saved.d;
        keepRecent(k)
      }
      return covers[k]
    },() => '').finally(() => coverReads.delete(k)))
  }
  return coverReads.get(k)
}

/** Every picture in this library, for exports. */
async function allCovers() {
  if(!covRef) return { ...covers };
  let keys;
  const saved=await run('readonly',o => { keys=o.getAllKeys(coverRange()); return o.getAll(coverRange()) });
  return { ...Object.fromEntries(keys.result.map((p,i) => [p.slice(COVER_PATH.length),saved[i]?.d])),...covers }
}

/** Deletes pictures, here and where they are saved. */
async function removePictures(keys) {
  keys.forEach(forgetCover);
  if(covRef) await Promise.all(keys.map(k => covRef.doc(k).delete().catch(() => {})));
  else try { localStorage.setItem(KEY+'.c',JSON.stringify(covers)) } catch(_) { }
}

/** Forgets a picture here. The saved copy stays. */
function forgetCover(k) {
  recentSize-=recentCovers.get(k)||0;
  recentCovers.delete(k);
  coverKeys.delete(k);
  delete covers[k]
}

/**
 * Redraws at most once per frame, however many images were just saved.
 */
let drawQueued=false;
function queueDraw() {
  if(drawQueued) return;
  drawQueued=true;
  requestAnimationFrame(() => { drawQueued=false; redraw() })
}

// A successful decode alone does not guarantee that a canvas draw produced pixels.
// Probe a small copy before trusting a JPEG, including older cached white thumbnails.
const coverProbe=document.createElement('canvas');
coverProbe.width=coverProbe.height=32;
function hasCoverArt(image) {
  const ctx=coverProbe.getContext('2d',{willReadFrequently:true});
  ctx.fillStyle='#fff';
  ctx.fillRect(0,0,32,32);
  ctx.drawImage(image,0,0,32,32);
  const pixels=ctx.getImageData(0,0,32,32).data;
  for(let i=0;i<pixels.length;i+=4) {
    if(pixels[i]<253||pixels[i+1]<253||pixels[i+2]<253) return true
  }
  return false
}

async function decodeCover(url) {
  const image=new Image();
  image.src=url;
  await image.decode();
  if(!image.naturalWidth||!image.naturalHeight) throw new Error('Empty cover');
  return image
}

async function checkCoverJPEG(data) {
  if(!data.startsWith('data:image/jpeg')||!hasCoverArt(await decodeCover(data))) {
    throw new Error('Blank cover conversion')
  }
  return data
}

// Check only visible thumbnails, once per session. Keep the full image untouched.
const checkedThumbs=new Set();
function checkLibraryThumb(event) {
  const img=event.target,k=img.dataset?.th;
  if(!k) return;
  const key=k+'_th'+thSize();
  if(img._thumb!==key||checkedThumbs.has(key)) return;
  if(event.type==='load') {
    try {
      if(hasCoverArt(img)) { checkedThumbs.add(key); return }
    } catch(_) { /* Use the original if the thumbnail can't be read. */ }
  }
  forgetCover(key);
  loadThumb(k).then(original=>{
    if(original)document.querySelectorAll(`#lib img[src][data-th="${CSS.escape(k)}"]`).forEach(copy=>{copy._thumb='';copy.src=original})
  });
  if(covRef) covRef.doc(key).delete().catch(()=>{});
}
for(const event of ['load','error']) $('#lib').addEventListener(event,checkLibraryThumb,true);

/**
 * Reads a small copy of a cover for the library, making one in the background if needed.
 *
 * Args:
 *   k (string): Cover key.
 *
 * Returns:
 *   Promise<string>: The thumbnail if ready, otherwise the original image.
 */
const thQueue=new Set(),attemptedThumbs=new Set();
const thSize=() => { try { return localStorage.getItem('shelf.ui.q')==='600'? 600:900 } catch(e) { return 900 } };
let thBusy=false;
async function loadThumb(k) {
  const key=k+'_th'+thSize(),small=hasCover(key)&&await loadCover(key);
  if(small) return small;
  const d=await loadCover(k);
  // Small images are already light, and GIFs must stay animated.
  if(d.length>120000&&!d.startsWith('data:image/gif')&&!attemptedThumbs.has(key)) {
    thQueue.add(k);
    nextThumb()
  }
  return d
}

/**
 * Puts a cover into an image: the full picture for data-cover, a small copy for data-th.
 * A picture already in memory appears at once, so redrawing a page does not blink.
 */
async function showCover(img) {
  const full=img.dataset.cover,k=full||img.dataset.th,key=full||k+'_th'+thSize();
  img._wanted=true;
  const d=isPicture(covers[key])? covers[key]:await (full? loadCover(k):loadThumb(k));
  if(!d||!img._wanted||img.hasAttribute('src')||(img.dataset.cover||img.dataset.th)!==k) return;
  img._thumb=!full&&d===covers[key]? key:'';
  img.src=d
}

/**
 * Fills an element with a soft, still blur of a cover. Shrinking to a few
 * pixels does the blurring, so the page needs no live filter.
 *
 * Args:
 *   key (string): Cover key.
 *   img (HTMLImageElement): The copy already on the page, so nothing decodes twice.
 *   host (HTMLElement): Receives the picture in --glow.
 */
const coverGlows=new Map();
function coverGlow(key,img,host) {
  const art=artOf(key),saved=coverGlows.get(key);
  const show=url => host.style.setProperty('--glow',`url("${url}")`);
  if(saved?.art===art){show(saved.url);return}
  const make=() => {
    if(!img.naturalWidth||artOf(key)!==art) return;
    const small=document.createElement('canvas'),soft=document.createElement('canvas');
    try {
      small.width=8;small.height=12;soft.width=48;soft.height=72;
      const a=small.getContext('2d'),b=soft.getContext('2d');
      a.imageSmoothingQuality=b.imageSmoothingQuality='high';
      a.drawImage(img,0,0,8,12);
      b.drawImage(small,0,0,48,72);
      const url=soft.toDataURL('image/jpeg',.85);
      coverGlows.delete(key);
      coverGlows.set(key,{art,url});
      if(coverGlows.size>24) coverGlows.delete(coverGlows.keys().next().value);
      show(url)
    } catch(_) { /* The plain surface still reads well. */ }
    finally { small.width=soft.width=0 }
  };
  if(img.complete&&img.naturalWidth) make();
  else img.addEventListener('load',make,{once:true})
}

/**
 * Builds one queued thumbnail at a time so scrolling stays responsive.
 */
function nextThumb() {
  if(thBusy||!thQueue.size||renderActivity.paused) return;
  thBusy=true;
  const k=thQueue.values().next().value,size=thSize();
  const process=async () => {
    // A scroll may have started during the delay. Keep the queued key.
    if(renderActivity.paused){thBusy=false;return}
    try {
      attemptedThumbs.add(k+'_th'+size);
      const stamp=artOf(k),im=await decodeCover(await loadCover(k));
      if(im.naturalWidth<=size) return; // Already small enough. Avoid a second JPEG encode.
      const c=document.createElement('canvas');
      try {
        c.width=size;
        c.height=Math.max(1,Math.round(im.naturalHeight*size/im.naturalWidth));
        const x=c.getContext('2d');
        x.fillStyle='#fff';
        x.fillRect(0,0,c.width,c.height);
        x.imageSmoothingQuality='high';
        x.drawImage(im,0,0,c.width,c.height);
        // Encode away from the paint callback, retaining the existing data URL format.
        const encoded=await new Promise((resolve,reject)=>c.toBlob(blob=>{
          if(!blob)return reject(Error('Empty thumbnail'));
          const reader=new FileReader();
          reader.onload=()=>resolve(reader.result);
          reader.onerror=()=>reject(reader.error);
          reader.readAsDataURL(blob)
        },'image/jpeg',.9));
        const out=await checkCoverJPEG(encoded);
        if(artOf(k)!==stamp) return;
        const key=k+'_th'+size;
        checkedThumbs.add(key);
        covers[key]=out;
        if(size===thSize()) document.querySelectorAll(`img[src][data-th="${CSS.escape(k)}"]`).forEach(e => { e._thumb=key; e.src=out });
        if(covRef) {
          await covRef.doc(key).set({ d: out });
          coverKeys.add(key);
          keepRecent(key)
        }
      } finally { c.width=c.height=0 }
    } catch(e) { /* Leave the original displayed if conversion fails. */ }
    finally {
      thQueue.delete(k);
      thBusy=false;
      nextThumb()
    }
  };
  if(window.requestIdleCallback)requestIdleCallback(process,{timeout:600});
  else setTimeout(process,60)
}

addEventListener('shelf-render-activity',nextThumb);

/**
 * Stores one image.
 *
 * Args:
 *   k (string): Image key. Showcase keys start with s and stay in memory.
 *   d (string): Data URL.
 */
async function putCover(k,d,refresh=queueDraw) {
  covers[k]=d;
  coverStamps.set(k,(coverStamps.get(k)||0)+1);
  try {
    if(covRef) {
      await covRef.doc(k).set({ d });
      coverKeys.add(k);
      if(covers[k]===d&&!k.startsWith('s')) keepRecent(k)
    } else localStorage.setItem(KEY+'.c',JSON.stringify(covers))
  } catch(e) {
    warn('That cover couldn’t be saved.')
  }
  refresh()
}

const extra=m => String(m.gallery||'').split(',').filter(k => /^[\w-]+$/.test(k));

const imgs=m => [m.cover,...extra(m)].filter(hasCover);

const cq=() => {
  try {
    return localStorage.getItem('manhwaShelf.cq')==='high'? 'high':'standard'
  } catch(e) {
    return 'standard'
  }
};
/**
 * Compresses an image to fit size limits.
 *
 * Args:
 *   file (Blob): Source image.
 *   o (Object): Optional limits.
 *
 * Returns:
 *   Promise<string>: Image data URL.
 */
async function shrink(file,o={}) {
  const hi=cq()==='high',LIM=o.lim||(hi? 800000:400000),MAXD=o.maxd||(hi? 1800:1400);
  // Decode through the same image path used by the preview and library on Safari.
  const url=URL.createObjectURL(file),c=document.createElement('canvas');
  try {
    const im=await decodeCover(url),side=Math.max(im.naturalWidth,im.naturalHeight);
    if(/^image\/(jpeg|png|webp)$/.test(file.type)&&file.size*1.37<LIM&&side<=MAXD) {
      return await new Promise((ok,no) => {
        const r=new FileReader();
        r.onload=() => ok(r.result);
        r.onerror=() => no(r.error);
        r.readAsDataURL(file)
      })
    }

    const x=c.getContext('2d');
    let max=Math.min(side,MAXD),q=.92;
    for(let n=0;n<16;n++) {
      const k=max/side;
      c.width=Math.max(1,Math.round(im.naturalWidth*k));
      c.height=Math.max(1,Math.round(im.naturalHeight*k));
      x.fillStyle='#fff';
      x.fillRect(0,0,c.width,c.height);
      x.imageSmoothingQuality='high';
      x.drawImage(im,0,0,c.width,c.height);
      const out=c.toDataURL('image/jpeg',q);
      if(out.length<=LIM) return await checkCoverJPEG(out);
      if(q>.81) q-=.04; else max*=.9
    }
    throw new Error('Cover exceeds size limit')
  } finally {
    c.width=c.height=0;
    URL.revokeObjectURL(url)
  }
}
// Virtualise the artwork, keeping the lightweight card in the grid so mixed
// cover sizes, keyboard traversal and manual drag targets retain their positions.
const coverLoader=typeof IntersectionObserver==='function'?new IntersectionObserver(entries=>{
  for(const {target:img,isIntersecting} of entries){
    if(!img.isConnected)continue;
    if(isIntersecting){
      showCover(img);
      // Library cards reserve the space, so only they can let go off screen.
      if(img.dataset.cover)coverLoader.unobserve(img)
    }else if(img.dataset.th){img._wanted=false;img.removeAttribute('src')}
  }
},{rootMargin:'900px 0px'}):null;

// Any view can add <img data-cover="key">. It loads when it comes near the screen,
// or straight away with data-eager or when the picture is already in memory.
new MutationObserver(records=>{
  for(const {addedNodes} of records)for(const node of addedNodes){
    if(node.nodeType!==1)continue;
    for(const img of node.matches('img[data-cover]')?[node]:node.querySelectorAll('img[data-cover]')){
      if('eager' in img.dataset||!coverLoader||isPicture(covers[img.dataset.cover]))showCover(img);
      else coverLoader.observe(img)
    }
  }
}).observe(document.body,{childList:true,subtree:true});

function releaseCover(img){
  if(!img||!coverLoader)return;
  coverLoader.unobserve(img);
  img._wanted=false;
  img.removeAttribute('src')
}

const xy=p => {
  const n=({ top: '50 0',bottom: '50 100',left: '0 50',right: '100 50' }[p]||String(p||'')).split(' ').map(parseFloat);
  return n.length===2&&n.every(v => v>=0&&v<=100)? n:[50,50]
};

const zoomOf=m => Math.max(1,Math.min(3,+m.zoom||1));

const look=m => {
  const [x,y]=xy(m.pos);
  return `object-fit:${m.fit==='contain'? 'contain':'cover'};object-position:${x}% ${y}%;transform:scale(${zoomOf(m)});transform-origin:${x}% ${y}%`
};
