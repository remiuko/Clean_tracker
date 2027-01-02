/* Shelf service worker: offline app shell + cached libraries/fonts.
   Bump VER on every release, including HTML-only changes. Update the ?v=
   suffix for every changed script or stylesheet in both index.html and SHELL. */

const VER='clean-shelf-v229';

// Names every effect, background and theme, so they are only listed once.
importScripts('js/visuals/list.js?v=228','js/themes/list.js?v=227');

const SHELL=[
  './js/atmosphere.js?v=166',
  './js/panel-lights.js?v=152',
  './js/focal-worker.js?v=166',
  './index.html','./manifest.json','./IMG_0708.png','./IMG_0709.png','./IMG_0710.png',
  // styles (load order)
  './css/core/base.css?v=227',
  './js/screens/showcase/showcase.css?v=226',
  './css/core/buttons.css?v=226',
  './js/screens/library/library.css?v=226',
  './js/screens/title-page/title-page.css?v=226',
  './js/screens/insights/insights.css?v=226',
  './js/screens/rankings/rankings.css?v=226',
  './js/screens/data/data.css?v=226',
  './js/screens/plugin-lab/plugin-lab.css?v=228',
  './js/screens/customizer/customizer.css?v=226',
  './js/screens/edit-form/edit-form.css?v=226',
  './js/screens/navigation/navigation.css?v=226',
  './js/screens/reviews/shared.css?v=226',
  './js/screens/reviews/reviews.css?v=226',
  './js/screens/settings/settings.css?v=226',
  './css/core/shared.css?v=226',
  './css/core/windows.css?v=226',
  './js/screens/taste-genome/taste-genome.css?v=226',
  './js/screens/title-graph/title-graph.css?v=226',
  './js/screens/visual-search/visual-search.css?v=226',
  './js/taste-genome.js?v=216',
  './js/constellation.js?v=216',
  // scripts (load order)
  './js/core/isolate.js?v=229',
  './js/core/helpers.js?v=229',
  './js/core/address.js?v=229',
  './js/core/motion.js?v=229',
  './js/core/effects-loop.js?v=229',
  './js/core/library-merge.js?v=229',
  './js/core/library-record.js?v=229',
  './js/core/status.js?v=229',
  './js/core/pictures.js?v=229',
  './js/core/library-data.js?v=229',
  './js/screens/title-page/lightbox.js?v=229',
  './js/screens/title-page/overview.js?v=229',
  './js/screens/library/sorting.js?v=229',
  './js/screens/data/rating-saves.js?v=229',
  './js/screens/data/full-backup.js?v=229',
  './js/03-library-render.js?v=229',
  './js/screens/library/catalogue-sync.js?v=225',
  './js/04-import-export.js?v=229',
  './js/review-studio.js?v=219',
  './js/05-reviews-insights.js?v=219',
  './js/06-showcase-color-engine.js?v=147',
  './js/06-showcase.js?v=229',
  './js/plugin-registry.js?v=195',
  './js/screens/plugin-lab/visual-check.js?v=228',
  './js/plugin-lab.js?v=228','./js/lab-history.js?v=205','./js/lab-covers.js?v=204','./js/lab-package.js?v=203','./js/lab-examples.js?v=206','./js/lab-library.js?v=219','./js/lab-chart.js?v=206',
  './js/07-settings-theme-data.js?v=228',
  './js/08-anilist-backup-reminder.js?v=229',
  './js/09-edit-form.js?v=166',
  './js/10-popup-behaviour.js?v=91',
  './js/11-announce-undo-titlepage.js?v=221',
  './js/12-arena.js?v=219',
  './js/13-visibility.js?v=216',
  './js/14-studio-trackers.js?v=226',
  './js/15-covers-find-dialog.js?v=229',
  './js/16-number-boxes.js?v=86',
  './js/17-match-showcase.js?v=226',
  './js/19-glass-header.js?v=86',
  './js/showcase-weather.js?v=223',
  './js/visuals/list.js?v=228',
  './js/visuals/engine/registry.js?v=228',
  './js/visuals/engine/light.js?v=228',
  './js/visuals/engine/canvas.js?v=228',
  './js/visuals/engine/shader.js?v=228',
  './js/visuals/engine/landscape.js?v=228',
  './js/visuals/engine/controls.js?v=228',
  './js/visuals/engine/colour.js?v=228',
  './js/visuals/engine/grade-worker.js?v=228',
  './js/21-ui-pass.js?v=91',
  './js/22-window-manager.js?v=187',
  './js/visual-search.js?v=219','./js/visual-worker.js?v=151','./js/visual-dna.js?v=151',
  './js/23-notion-editor.js?v=229',
  './js/25-showcase-add-tap.js?v=86',
  './js/26-cloud-sync.js?v=159',
  './js/27-customizer.js?v=216',
  './js/vendor/raindrop-fx@1.0.8/bundle/index.js',
  './js/vendor/fuse.js@7.0.0/fuse.min.js?v=217',
  './js/vendor/sortablejs@1.15.2/Sortable.min.js?v=217',
  './js/vendor/read-excel-file@9.3.35/read-excel-file.min.js?v=217',
  // effects and backgrounds
  ...visualScripts(true),
  // themes
  './js/themes/registry.js?v=227',
  './js/themes/list.js?v=227',
  ...themeShell()
];

const HOSTS=['cdnjs.cloudflare.com','cdn.jsdelivr.net','fonts.googleapis.com','fonts.gstatic.com'];

const PAGE_KEY='./index.html';


/* The HTML, styles and application scripts are essential: if any fail to cache,
   installation must fail so the currently working service worker remains active. */
const REQUIRED_SHELL = SHELL.filter(u => !/^\.\/IMG_/.test(u));
const OPTIONAL_ASSETS = [ '../Colour-extraction-test/focal_palette.js?v=10','../Colour-extraction-test/theme.js?v=12', ...SHELL.filter(u => /^\.\/IMG_/.test(u)) ];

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
  if(hit&&shellURLs.has(req.url))return hit;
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
  // Sibling dashboards manage their own navigation and assets.
  if(url.origin===location.origin && !url.href.startsWith(self.registration.scope))return;
  if(req.method!=='GET') return;
  // Cache edition paintings on demand so switching to a plain theme
  // never requires downloading the whole set for offline installation.
  if(url.origin===location.origin && /\/assets\/themes\/[^/]+\.webp$/.test(url.pathname)){
    e.respondWith(asset(req));return
  }
  // Sky is procedural and Rain ships locally. Leave landscape paintings to
  // normal browser caching, without adding them to the offline installation.
  if(url.origin===location.origin && /\/assets\/(?:themes\/)?[^/]+\.(?:webp|jpe?g)$/.test(url.pathname))return;
  if(req.mode==='navigate') { e.respondWith(page(req)); return }
  if(url.origin===location.origin||HOSTS.includes(url.hostname)) e.respondWith(asset(req));
});
