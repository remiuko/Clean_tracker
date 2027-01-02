/* Shelf service worker: offline app shell + cached libraries/fonts.
   Bump VER on every release, including HTML-only changes. Update the ?v=
   suffix for every changed script or stylesheet in both index.html and SHELL. */

const VER='clean-shelf-v237';

// Names every effect, background and theme, so they are only listed once.
importScripts('js/visuals/list.js?v=230','js/themes/list.js?v=227');

const SHELL=[
  './js/screens/showcase/atmosphere.js?v=230',
  './js/screens/showcase/panel-lights.js?v=230',
  './js/screens/showcase/focal-worker.js?v=230',
  './index.html','./manifest.json','./IMG_0708.png','./IMG_0709.png','./IMG_0710.png',
  // styles (load order)
  './css/core/base.css?v=227',
  './js/screens/showcase/showcase.css?v=226',
  './css/core/buttons.css?v=226',
  './js/screens/library/library.css?v=226',
  './js/screens/title-page/title-page.css?v=234',
  './js/screens/insights/insights.css?v=226',
  './js/screens/rankings/rankings.css?v=226',
  './js/screens/data/data.css?v=231',
  './js/screens/sync/sync.css?v=236',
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
  './js/screens/calendar/calendar.css?v=235',
  './js/screens/calendar/calendar.js?v=235',
  './js/screens/activity/activity.css?v=237',
  './js/screens/activity/activity.js?v=237',
  './js/screens/taste-genome/taste-genome.js?v=230',
  './js/screens/title-graph/title-graph.js?v=230',
  // scripts (load order)
  './js/core/isolate.js?v=229',
  './js/core/helpers.js?v=237',
  './js/core/address.js?v=229',
  './js/core/motion.js?v=230',
  './js/core/effects-loop.js?v=230',
  './js/core/library-merge.js?v=236',
  './js/core/library-record.js?v=237',
  './js/core/shared-data.js?v=237',
  './js/core/status.js?v=236',
  './js/core/pictures.js?v=230',
  './js/core/library-data.js?v=236',
  './js/screens/title-page/lightbox.js?v=229',
  './js/screens/title-page/overview.js?v=230',
  './js/screens/library/sorting.js?v=229',
  './js/screens/data/rating-saves.js?v=236',
  './js/screens/data/full-backup.js?v=236',
  './js/screens/data/dropbox.js?v=236',
  './js/screens/data/dropbox-backup.js?v=236',
  './js/screens/sync/combine.js?v=237',
  './js/screens/sync/changes.js?v=237',
  './js/screens/sync/sync.js?v=237',
  './js/screens/sync/window.js?v=237',
  './js/core/icons.js?v=230',
  './js/screens/library/shelves.js?v=230',
  './js/screens/library/return-to-place.js?v=230',
  './js/screens/library/selection.js?v=230',
  './js/screens/insights/insights.js?v=230',
  './js/screens/title-page/title-page.js?v=237',
  './js/screens/edit-form/edit-form.js?v=237',
  './js/screens/library/library.js?v=230',
  './js/screens/data/export.js?v=230',
  './js/screens/data/import.js?v=232',
  './js/screens/data/list-import.js?v=232',
  './js/screens/reviews/draft.js?v=230',
  './js/screens/reviews/ratings.js?v=230',
  './js/screens/reviews/reviews.js?v=230',
  './js/screens/navigation/navigation.js?v=230',
  './js/screens/trends/trends.js?v=230',
  './js/screens/profile/profile.js?v=230',
  './js/screens/showcase/images.js?v=236',
  './js/screens/showcase/slider.js?v=230',
  './js/screens/showcase/colours.js?v=230',
  './js/screens/showcase/panel.js?v=230',
  './js/screens/library/catalogue-sync.js?v=236',
  './js/screens/reviews/studio.js?v=230',
  './js/screens/showcase/colour-math.js?v=230',
  './js/core/plugins.js?v=230',
  './js/screens/plugin-lab/visual-check.js?v=228',
  './js/screens/plugin-lab/plugin-lab.js?v=230','./js/screens/plugin-lab/history.js?v=230','./js/screens/plugin-lab/covers.js?v=230','./js/screens/plugin-lab/package.js?v=230','./js/screens/plugin-lab/examples.js?v=230','./js/screens/plugin-lab/library.js?v=230','./js/screens/plugin-lab/chart.js?v=230',
  './js/core/preferences.js?v=230',
  './js/screens/library/home-order.js?v=230',
  './js/screens/settings/theme.js?v=230',
  './js/screens/settings/rows.js?v=230',
  './js/screens/profile/collections.js?v=236',
  './js/screens/plugins/plugins.js?v=237',
  './js/screens/settings/settings.js?v=236',
  './js/core/shown.js?v=230',
  './js/screens/edit-form/find-title.js?v=230',
  './js/screens/data/backup-reminder.js?v=230',
  './js/screens/library/saved-views.js?v=236',
  './js/screens/data/reading-log.js?v=236',
  './js/screens/activity/record.js?v=237',
  './js/screens/data/duplicates.js?v=237',
  './js/screens/data/anilist-update.js?v=236',
  './js/screens/library/chapter-check.js?v=230',
  './js/screens/library/trackers.js?v=236',
  './js/screens/edit-form/anilist.js?v=230',
  './js/core/popups.js?v=230',
  './js/core/announce.js?v=230',
  './js/screens/rankings/rankings.js?v=236',
  './js/screens/settings/visibility.js?v=230',
  './js/screens/title-page/layout-editor.js?v=230',
  './js/screens/edit-form/find-covers.js?v=230',
  './js/core/number-boxes.js?v=230',
  './js/screens/showcase/match-page.js?v=230',
  './js/screens/navigation/header.js?v=230',
  './js/screens/showcase/weather.js?v=230',
  './js/visuals/list.js?v=230',
  './js/visuals/engine/registry.js?v=230',
  './js/visuals/engine/light.js?v=230',
  './js/visuals/engine/canvas.js?v=230',
  './js/visuals/engine/shader.js?v=230',
  './js/visuals/engine/landscape.js?v=230',
  './js/visuals/engine/controls.js?v=230',
  './js/visuals/engine/colour.js?v=230',
  './js/visuals/engine/grade-worker.js?v=230',
  './js/screens/navigation/sync-button.js?v=230',
  './js/core/windows.js?v=230',
  './js/screens/visual-search/visual-search.js?v=230','./js/screens/visual-search/visual-worker.js?v=230','./js/screens/visual-search/visual-dna.js?v=230',
  './js/screens/edit-form/title-hub.js?v=237',
  './js/screens/showcase/add-images.js?v=230',
  './js/screens/customizer/customizer.js?v=230',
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
