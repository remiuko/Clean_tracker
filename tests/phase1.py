"""Large libraries, Showcase prediction and adaptive frame pacing."""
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
    page.goto(url)
    wait, ev = page.wait_for_function, page.evaluate
    wait("ready")
    ev("""()=>{
        const c=document.createElement('canvas'),x=c.getContext('2d');
        x.fillStyle='#135';x.fillRect(0,0,300,150);
        x.fillStyle='#abc';x.fillRect(30,30,80,80);
        covers.art=c.toDataURL('image/jpeg');
        covers.preview=c.toDataURL();
        list=Array.from({length:600},(_,i)=>clean({
            title:'Title '+i,kind:TRK.def(),cover:'art',status:i%2?'Reading':'Completed'
        }));
        so='score';draw();
    }""")
    cards = page.locator('#list article')
    assert cards.count() == 42
    cards.first.scroll_into_view_if_needed()
    wait("document.querySelector('#list img').naturalWidth")
    cards.last.scroll_into_view_if_needed()
    wait("!document.querySelector('#list img').hasAttribute('src')")
    assert ev("document.querySelectorAll('#list img[src]').length") < 42
    page.click('#library-pages [data-page="15"]')
    assert cards.count() == 12
    assert cards.first.get_attribute('data-open') == '588'
    cards.first.locator('.cv').click()
    wait("location.hash===titleLink(list[588]) && document.querySelector('#lib').hidden")
    page.go_back()
    wait("!document.querySelector('#lib').hidden")
    assert cards.first.get_attribute('data-open') == '588'
    page.click('#sel_b')
    cards.first.locator('.cv').click()
    page.click('#library-pages [data-page="1"]')
    cards.first.locator('.cv').click()
    assert ev("sel.has(588)&&sel.has(0)&&sel.size===2")
    page.click('#selbar [data-sa=show]')
    assert cards.count() == 2 and page.locator('#library-pages').is_hidden()
    page.click('#sel_b')
    # Edits can move a title across page boundaries. Return to its new position.
    ev("so='read';draw()")
    page.emulate_media(reduced_motion='reduce')
    page.click('#library-pages [data-page="15"]')
    assert ev("!document.querySelectorAll('#list article')[0].getAnimations().length")
    cards.first.locator('.cv').click()
    wait("location.hash===titleLink(list[588]) && document.querySelector('#lib').hidden")
    ev("list[588].read=20;draw()")
    page.go_back()
    wait("!document.querySelector('#lib').hidden")
    assert ev("libraryPage===1 && document.querySelector('#list [data-open=\"588\"]')!==null")
    page.emulate_media(reduced_motion='no-preference')
    ev("""()=>{
        covers.showcase=JSON.stringify(Array.from({length:60},(_,i)=>{
            const id='pic'+i;
            covers[id]=covers.art;
            covers[id+'m']=covers[id+'t']=covers.preview;
            return {id,k:TRK.def(),w:360,h:510}
        }));
        scrollTo(0,0);renderShowcase();clearInterval(SC.t)
    }""")
    wait("SC.built && scInView && !renderActivity.paused")
    ev("""async()=>{
        for(let j=0;j<=SC.n;j++){
            SC.pos=j;scPlace();scSettle();await new Promise(requestAnimationFrame)
        }
    }""")
    wait("predicted?.item===SC.items[1]")
    assert ev("scU.size<=SC.S+2")
    ev("window.preloaded=predicted.url;scGo(1)")
    wait("SC.goal==null && SC.el[scMod(61,SC.S)]._f==='pic1'")
    assert ev("SC.el[scMod(61,SC.S)].art.src===preloaded")
    assert ev("""()=>{
        const p=createEffectPacer();
        let t=0;
        const step=(n,ms,busy=false)=>{while(n--)p.sample(t+=ms,busy)};
        step(80,33,true);step(1,500);step(1,60);step(80,16);
        if(p.scale!==1)return false;
        step(100,1000/30);
        if(p.scale!==1)return false;
        step(110,42);
        if(p.scale!==.7||p.interval(15)!==48)return false;
        step(700,16);
        return p.scale===1&&p.interval(15)===15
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
