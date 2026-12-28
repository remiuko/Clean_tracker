"""Exercise the Pages app shell on first visit and offline, without CDNs."""
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from shutil import which
from threading import Thread

from playwright.sync_api import sync_playwright
from library import Handler


def check(page, url):
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.add_init_script("""{
        window.shifts=0;
        new PerformanceObserver(list=>{
            for(const entry of list.getEntries())if(!entry.hadRecentInput)shifts+=entry.value
        }).observe({type:'layout-shift',buffered:true});
    }""")
    page.goto(url)
    page.wait_for_function("ready && !document.documentElement.classList.contains('launching')")
    page.wait_for_function("navigator.serviceWorker.controller")
    assert page.evaluate("!document.querySelector('script[src*=xlsx]')")
    page.evaluate("""async ()=>{
        const items=Array.from({length:80},(_,i)=>clean({title:'Book '+i,kind:TRK.def()}));
        await run('readwrite',store=>libraryStore.replace(store,items));
        localStorage.setItem('shelf.ui.match','on');
        localStorage.setItem('shelf.sc.tpl','16');
    }""")
    page.context.set_offline(True)
    assert page.reload().from_service_worker
    page.wait_for_function("ready && list.length===80 && document.querySelectorAll('#list article').length===42")
    page.wait_for_function("document.querySelector('.sky-layer')?.style.opacity==='1'")
    assert page.evaluate("shifts < .1")
    assert page.evaluate("""()=>{
        const w=1366,h=1024;
        const standard=effectScale(14,w,h);
        localStorage.setItem('shelf.ui.effectQuality','high');
        const high=effectScale(14,w,h);
        return high>standard && standard>=1 && effectScale(5,w,h)>.72 &&
          [1,2,5,6,7,8,11,12,13,14].every(t=>effectScale(t,3840,2160)**2*3840*2160<=5600001)
    }""")
    assert not errors, errors


if __name__ == '__main__':
    handler = partial(Handler, directory=str(Path(__file__).resolve().parents[1]))
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=which('chromium'), args=[
            '--no-proxy-server', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'])
        page = browser.new_page(device_scale_factor=2, viewport={'width': 1100, 'height': 800})
        page.set_default_timeout(15000)
        check(page, f'http://127.0.0.1:{server.server_port}/')
        browser.close()
        server.shutdown()
