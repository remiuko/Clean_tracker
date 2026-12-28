/* Shelf service worker: offline app shell + cached libraries/fonts.
   Bump VER on every release, including HTML-only changes. Update the ?v=
   suffix for every changed script or stylesheet in both index.html and SHELL. */

const VER='clean-shelf-v154';

const SHELL=[
  './js/atmosphere.js?v=150',
  './js/panel-lights.js?v=152',
  './js/focal-worker.js?v=152',
  './index.html','./manifest.json','./IMG_0708.png','./IMG_0709.png','./IMG_0710.png',
  // styles (load order)
  './css/01-base.css?v=86',
  './css/02-design-system.css?v=127',
  './css/03-arena-visibility-titlepage.css?v=88',
  './css/04-settings-nav.css?v=133',
  './css/05-dialogs-anilist-auth.css?v=86',
  './css/06-studio-trackers.css?v=86',
  './css/07-glass.css?v=86',
  './css/08-fx-layout-polish.css?v=152',
  './css/09-windows.css?v=104',
  './css/10-notion-editor.css?v=89',
  './css/11-ui-fixes.css?v=146',
  './css/12-customizer.css?v=146',
  './css/13-reading.css?v=146',
  './css/14-shelves.css?v=128',
  './css/15-verdict.css?v=136',
  './css/16-materials.css?v=146',
  './css/taste-genome.css?v=153','./js/taste-genome.js?v=154',
  './css/constellation.css?v=154','./js/constellation.js?v=154',
  // scripts (load order)
  './js/00-isolate.js?v=86',
  './js/01-core.js?v=106',
  './js/02-storage-sync.js?v=131',
  './js/03-library-render.js?v=146',
  './js/04-import-export.js?v=127',
  './js/05-reviews-insights.js?v=146',
  './js/06-showcase-color-engine.js?v=147',
  './js/06-showcase.js?v=152',
  './js/07-settings-theme-data.js?v=154',
  './js/08-anilist-backup-reminder.js?v=106',
  './js/09-edit-form.js?v=106',
  './js/10-popup-behaviour.js?v=91',
  './js/11-announce-undo-titlepage.js?v=92',
  './js/12-arena.js?v=153',
  './js/13-visibility.js?v=108',
  './js/14-studio-trackers.js?v=136',
  './js/15-covers-find-dialog.js?v=106',
  './js/16-number-boxes.js?v=86',
  './js/17-match-showcase.js?v=106',
  './js/18-webgl-sky.js?v=86',
  './js/19-glass-header.js?v=86',
  './assets/snow-fg-v2.webp',
  './js/wallpaper-light.js?v=143',
  './js/island-light.js?v=143',
  './assets/snow-sunrise.webp',
  './assets/snow-aurora.webp',
  './assets/kame-pastel.webp',
  './assets/kame-magenta.webp',
  './assets/kame-crimson.webp',
  './assets/kame-emerald.webp',
  './assets/kame-night.webp',
  './assets/island.webp',
  './assets/island-rider.svg',
  './assets/island-matte.webp',
  './js/31-landscapes.js?v=145',
  './js/20-fx-controls.js?v=150',
  './js/21-ui-pass.js?v=91',
  './js/22-window-manager.js?v=146',
  './js/visual-search.js?v=151','./js/visual-worker.js?v=151','./js/visual-dna.js?v=151','./css/visual-search.css?v=151',
  './js/23-notion-editor.js?v=151',
  './js/01-motion.js?v=134',
  './js/24-scroll-flag.js?v=145',
  './js/25-showcase-add-tap.js?v=86',
  './js/26-cloud-sync.js?v=102',
  './js/27-customizer.js?v=107',
  './js/28-codrops-rain.js?v=145',
  './js/29-canvas-fx.js?v=145',
  './js/30-full-backup.js?v=102',
  './js/vendor/codrops-rain/raindrops.js',
  './js/vendor/codrops-rain/random.js',
  './js/vendor/codrops-rain/times.js',
  './js/vendor/codrops-rain/create-canvas.js',
  './assets/codrops-rain/drop-alpha.png',
  './assets/codrops-rain/drop-color.png'
];

const LIBS=[
  'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/fuse.js/7.0.0/fuse.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/Sortable/1.15.2/Sortable.min.js',
  'https://cdn.jsdelivr.net/npm/raindrop-fx@1.0.8/bundle/index.js'
];

const HOSTS=['cdnjs.cloudflare.com','cdn.jsdelivr.net','fonts.googleapis.com','fonts.gstatic.com'];

const PAGE_KEY='./index.html';


/* The HTML, styles and application scripts are essential: if any fail to cache,
   installation must fail so the currently working service worker remains active. */
const REQUIRED_SHELL = SHELL.filter(u => !/^\.\/IMG_/.test(u));
const OPTIONAL_ASSETS = [ '../Colour-extraction-test/focal_palette.js?v=10','../Colour-extraction-test/theme.js?v=12', ...SHELL.filter(u => /^\.\/IMG_/.test(u)), ...LIBS ];

self.addEventListener('install',e => {
  e.waitUntil((async () => {
    const c=await caches.open(VER);
    // Versioned code can be copied verbatim from the previous release.
    // Revalidate unversioned artwork and keep downloads bounded during launch.
    const prior=(await caches.keys()).filter(k=>k.startsWith('clean-shelf-')&&k!==VER).pop();
    const old=prior&&await caches.open(prior);
    const queue=REQUIRED_SHELL.slice();
    async function fill(){
      while(queue.length){
        const url=queue.shift();
        const hit=old&&/\?v=\d+$/.test(url)&&await old.match(url);
        if(hit)await c.put(url,hit);
        // Reuse fresh HTTP responses downloaded by this visit for immutable URLs.
        else await c.add(new Request(url,{cache:/\?v=\d+$/.test(url)?'default':'no-cache'}));
      }
    }
    await Promise.all(Array.from({length:4},fill));
    // Carry offline helpers across upgrades without waiting for a CDN.
    if(old)await Promise.allSettled(OPTIONAL_ASSETS.map(async url=>{
      const hit=await old.match(url);
      if(hit)await c.put(url,hit)
    }));
    await self.skipWaiting();
  })());
});


// Optional libraries must never block installation or first control. Retry
// missing entries on the next visit, sharing one job between open tabs.
let warming;
self.addEventListener('message',e=>{
  if(e.data!=='cache-optional')return;
  warming??=warmOptional().finally(()=>{warming=null});
  e.waitUntil(warming)
});
async function warmOptional(){
  const cache=await caches.open(VER);
  await Promise.allSettled(OPTIONAL_ASSETS.map(async url=>{
    if(await cache.match(url))return;
    await cache.add(new Request(url,{mode:'cors',credentials:'omit'}))
  }))
}

/** Deletes caches from older versions and takes control of open pages. */
self.addEventListener('activate',e => {
  e.waitUntil((async () => {
    for(const k of await caches.keys()) if(k.startsWith('clean-shelf-')&&k!==VER) await caches.delete(k);
    await self.clients.claim();
  })());
});


// Keep the HTML and its versioned assets together. The browser checks
// sw.js on each visit. A new release takes over on the next navigation.
const shellURLs=new Set(REQUIRED_SHELL.map(path=>new URL(path,self.location.href).href));
async function page(req) {
  const url=new URL(req.url);
  if(!/\/(index\.html)?$/.test(url.pathname))return fetch(req);
  const cache=await caches.open(VER);
  return await cache.match(PAGE_KEY)||fetch(req);
}

async function asset(req) {
  const cache=await caches.open(VER);
  const hit=await cache.match(req);
  if(hit&&(shellURLs.has(req.url)||LIBS.includes(req.url)))return hit;
  try{
    const response=await fetch(req);
    if(!response.ok)return hit||response;
    if(!hit||response.headers.get('etag')!==hit.headers.get('etag')){
      try{await cache.put(req,response.clone())}catch(_){}
    }
    return response;
  }catch(_){return hit||Response.error()}
}

self.addEventListener('fetch',e => {
  const req=e.request,url=new URL(req.url);
  if(req.method!=='GET'||url.pathname.startsWith('/.netlify/')) return;
  if(req.mode==='navigate') { e.respondWith(page(req)); return }
  if(url.origin===location.origin||HOSTS.includes(url.hostname)) e.respondWith(asset(req));
});
