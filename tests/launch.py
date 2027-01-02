"""Exercise the Pages app shell on first visit and offline, without CDNs."""
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from shutil import which
from threading import Event, Thread

from playwright.sync_api import sync_playwright
from library import Handler


class LaunchHandler(Handler):
    optional_requested = Event()
    release_optional = Event()

    def do_GET(self):
        # Hold a non-essential icon while the application installs offline.
        if self.path.endswith('/IMG_0710.png'):
            self.optional_requested.set()
            self.release_optional.wait(25)
        super().do_GET()


def check(page, url):
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.add_init_script("""{
        window.shifts=0;
        window.readOrder=[];
        const get=IDBObjectStore.prototype.get;
        IDBObjectStore.prototype.get=function(key){
            if(key==='data/users/me/shelf')readOrder.push('titles');
            return get.call(this,key)
        };
        const getAll=IDBObjectStore.prototype.getAllKeys;
        IDBObjectStore.prototype.getAllKeys=function(...args){
            if(args[0]?.lower==='data/users/me/shelf/covers/')readOrder.push('art');
            return getAll.apply(this,args)
        };
        new PerformanceObserver(list=>{
            for(const entry of list.getEntries())if(!entry.hadRecentInput)shifts+=entry.value
        }).observe({type:'layout-shift',buffered:true});
    }""")
    page.goto(url)
    page.wait_for_function("ready && !document.documentElement.classList.contains('launching')")
    try:
        page.wait_for_function("navigator.serviceWorker.controller")
        assert LaunchHandler.optional_requested.wait(5)
    finally:
        LaunchHandler.release_optional.set()
    assert page.evaluate("readOrder") == ['titles','art']
    assert page.evaluate("!document.querySelector('script[src*=excel]')")
    page.evaluate("""async ()=>{
        const items=Array.from({length:80},(_,i)=>clean({title:'Book '+i,kind:TRK.def()}));
        await run('readwrite',store=>libraryStore.replace(store,items));
        localStorage.setItem('shelf.ui.match','on');
        localStorage.setItem('shelf.sc.tpl','16');
    }""")
    # Check exact startup URLs, including cache versions. Use the cache
    # created by this install before an offline reload can mask omissions.
    missing = page.evaluate("""async () => {
        const names = (await caches.keys()).filter(k => k.startsWith('clean-shelf-'));
        const cache = await caches.open(names[0]);
        const cached = new Set((await cache.keys()).map(req => req.url));
        return [...document.querySelectorAll('script[src],link[rel="stylesheet"][href]')]
            .map(el => new URL(el.src || el.href))
            .filter(u => u.origin === location.origin && !cached.has(u.href))
            .map(u => u.pathname + u.search);
    }""")
    assert not missing, f"Startup assets missing from offline cache: {missing}"
    page.context.set_offline(True)
    assert page.reload().from_service_worker
    page.wait_for_function("ready && list.length===80 && document.querySelectorAll('#list article').length===42")
    assert page.evaluate("SCP.tpl===5 && scLs('sc.tpl')==='16'")
    # A future background should get the same fallback without another ID list.
    assert page.evaluate("""()=>{
        const menu=document.querySelector('#sc_backgrounds');
        const buttons=[...menu.querySelectorAll('[data-tp]'),document.querySelector('#sc_tabs [data-tp="26"]')];
        if(!buttons.length || !buttons.every(b=>b.disabled))return false;
        const future=document.createElement('button');
        future.dataset.tp='999';
        menu.append(future);
        try {
            return [...buttons,future].every(b=>{
                scSetTpl(+b.dataset.tp,false);
                return SCP.tpl===5 && scLs('sc.tpl')==='16';
            });
        } finally { future.remove() }
    }""")
    paths = page.evaluate("async()=> (await (await caches.open((await caches.keys()).find(k=>k.startsWith('clean-shelf-')))).keys()).map(r=>r.url)")
    assert not any(any(ext in url for ext in ('.webp','.jpg','.jpeg','/codrops-rain/')) for url in paths)
    assert any('raindrop-fx@1.0.8/bundle/index.js' in url for url in paths)
    assert any('read-excel-file.min.js' in url for url in paths)
    page.evaluate("scApply({primary:'#346dee',secondary:'#8e43cb',accent:'#3ae2ee',highlight:'#ffeedd'})")
    page.context.set_offline(False)
    page.wait_for_function("SCP.tpl===16")
    # Check exact startup URLs, including cache versions. Use the cache
    # created by this install before an offline reload can mask omissions.
    missing = page.evaluate("""async () => {
        const names = (await caches.keys()).filter(k => k.startsWith('clean-shelf-'));
        const cache = await caches.open(names[0]);
        const cached = new Set((await cache.keys()).map(req => req.url));
        return [...document.querySelectorAll('script[src],link[rel="stylesheet"][href]')]
            .map(el => new URL(el.src || el.href))
            .filter(u => u.origin === location.origin && !cached.has(u.href))
            .map(u => u.pathname + u.search);
    }""")
    assert not missing, f"Startup assets missing from offline cache: {missing}"
    page.context.set_offline(True)
    page.wait_for_function("SCP.tpl===5")
    page.evaluate("scSetTpl(6,false)")
    page.wait_for_function("!!document.querySelector('.codrops-rain-canvas')")
    assert page.evaluate("scLs('sc.tpl')==='6'")
    page.context.set_offline(False)
    page.wait_for_function("navigator.onLine")
    assert page.evaluate("SCP.tpl===6")
    page.evaluate("scSetTpl(16,false)")
    page.wait_for_function("document.querySelector('.sky-layer')?.style.opacity==='1'")
    assert page.evaluate("shifts < .1")
    assert page.evaluate("""()=>{
        const w=1366,h=1024;
        const standard=effectScale(14,w,h);
        const fine=[11,13,14].every(t=>effectScale(t,w,h)>=1.3);
        const normal=[1,2,8,12].every(t=>effectScale(t,w,h)>=1.2);
        localStorage.setItem('shelf.ui.effectQuality','high');
        const high=effectScale(14,w,h);
        return fine && normal && high>standard && effectScale(5,w,h)>1 &&
          effectScale(6,w,h)>1 && effectScale(7,w,h)===2 &&
          [1,2,5,6,7,8,11,12,13,14].every(t=>effectScale(t,3840,2160)**2*3840*2160<=5600001)
    }""")
    assert not errors, errors


if __name__ == '__main__':
    handler = partial(LaunchHandler, directory=str(Path(__file__).resolve().parents[1]))
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=which('chromium'), args=[
            '--enable-unsafe-swiftshader',
            '--no-proxy-server', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'])
        page = browser.new_page(device_scale_factor=2, viewport={'width': 1100, 'height': 800})
        page.set_default_timeout(15000)
        check(page, f'http://127.0.0.1:{server.server_port}/')
        browser.close()
        server.shutdown()
