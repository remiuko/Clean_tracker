/* Shelf service worker: offline app shell + cached libraries/fonts.
   Bump VER whenever you change SHELL or LIBS, or ANY file other than index.html
   (that now includes everything in css/ and js/). Add every new css/js file to SHELL. */

const VER='clean-shelf-v126';

const SHELL=[
  './','./index.html','./manifest.json','./IMG_0708.png','./IMG_0709.png','./IMG_0710.png',
  // styles (load order)
  './css/01-base.css?v=86',
  './css/02-design-system.css?v=106',
  './css/03-arena-visibility-titlepage.css?v=88',
  './css/04-settings-nav.css?v=103',
  './css/05-dialogs-anilist-auth.css?v=86',
  './css/06-studio-trackers.css?v=86',
  './css/07-glass.css?v=86',
  './css/08-fx-layout-polish.css?v=111',
  './css/09-windows.css?v=104',
  './css/10-notion-editor.css?v=89',
  './css/11-ui-fixes.css?v=110',
  './css/12-customizer.css?v=107',
  './css/13-reading.css?v=90',
  './css/14-shelves.css?v=125',
  './css/15-verdict.css?v=108',
  // scripts (load order)
  './js/00-isolate.js?v=86',
  './js/01-core.js?v=106',
  './js/02-storage-sync.js?v=105',
  './js/03-library-render.js?v=125',
  './js/04-import-export.js?v=89',
  './js/05-reviews-insights.js?v=106',
  './js/06-showcase-color-engine.js?v=86',
  './js/06-showcase.js?v=125',
  './js/07-settings-theme-data.js?v=106',
  './js/08-anilist-backup-reminder.js?v=106',
  './js/09-edit-form.js?v=106',
  './js/10-popup-behaviour.js?v=91',
  './js/11-announce-undo-titlepage.js?v=92',
  './js/12-arena.js?v=92',
  './js/13-visibility.js?v=108',
  './js/14-studio-trackers.js?v=106',
  './js/15-covers-find-dialog.js?v=106',
  './js/16-number-boxes.js?v=86',
  './js/17-match-showcase.js?v=106',
  './js/18-webgl-sky.js?v=86',
  './js/19-glass-header.js?v=86',
  './assets/snow-fg-v2.webp',
  './js/island-light.js?v=126',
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
  './js/31-landscapes.js?v=126',
  './js/20-fx-controls.js?v=125',
  './js/21-ui-pass.js?v=91',
  './js/22-window-manager.js?v=104',
  './js/23-notion-editor.js?v=106',
  './js/24-scroll-flag.js?v=109',
  './js/25-showcase-add-tap.js?v=86',
  './js/26-cloud-sync.js?v=102',
  './js/27-customizer.js?v=107',
  './js/28-codrops-rain.js?v=125',
  './js/29-canvas-fx.js?v=125',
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
const OPTIONAL_ASSETS = [ ...SHELL.filter(u => /^\.\/IMG_/.test(u)), ...LIBS ];

self.addEventListener('install',e => {
  e.waitUntil((async () => {
    const c=await caches.open(VER);
    await Promise.all(REQUIRED_SHELL.map(u => c.add(new Request(u,{ cache: 'reload' }))));
    /* Optional cover images / CDN libraries may be unavailable without breaking the app. */
    await Promise.allSettled(OPTIONAL_ASSETS.map(u => c.add(new Request(u,{ mode: 'cors',credentials: 'omit', cache: 'reload' }))));
    await self.skipWaiting();
  })());
});


/** Deletes caches from older versions and takes control of open pages. */
self.addEventListener('activate',e => {
  e.waitUntil((async () => {
    for(const k of await caches.keys()) if(k.startsWith('clean-shelf-')&&k!==VER) await caches.delete(k);
    await self.clients.claim();
  })());
});


/** Page loads: network first. With a saved copy, give up after 2.5s so a weak signal doesn't stall launch. */
async function page(req) {
  const cache=await caches.open(VER);
  const saved=await cache.match(PAGE_KEY,{ ignoreSearch: true })||await cache.match('./',{ ignoreSearch: true });
  const net=fetch(req).then(r => {
    if(r&&r.ok&&/\/(index\.html)?$/.test(new URL(req.url).pathname)) cache.put(PAGE_KEY,r.clone());
    return r;
  });
  if(!saved) return net.catch(() => Response.error());
  try {
    const r=await Promise.race([net,new Promise((_,no) => setTimeout(() => no(new Error('timeout')),2500))]);
    return r.ok? r:saved;
  } catch(_) {
    net.catch(() => {});   // let the late request finish quietly and refresh the cache
    return saved;
  }
}

/** Everything else we host or depend on: cached copy now, refreshed in the background. */
async function asset(e) {
  const req=e.request,hit=await (await caches.open(VER)).match(req);   // this version only
  const net=fetch(req).then(r => {
    if(r&&(r.ok||r.type==='opaque')) {
      const cp=r.clone();
      caches.open(VER).then(c => c.put(req,cp));
    }
    return r;
  }).catch(() => hit||Response.error());
  if(hit) { e.waitUntil(net); return hit }
  return net;
}

self.addEventListener('fetch',e => {
  const req=e.request,url=new URL(req.url);
  if(req.method!=='GET'||url.pathname.startsWith('/.netlify/')) return;
  if(req.mode==='navigate') { e.respondWith(page(req)); return }
  if(url.origin===location.origin||HOSTS.includes(url.hostname)) e.respondWith(asset(e));
});
