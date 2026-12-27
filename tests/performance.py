"""Rendering regression checks. Run with python tests/performance.py."""
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from shutil import which
from threading import Thread

from playwright.sync_api import sync_playwright

from library import Handler


def check_sort(page):
    ev = page.evaluate
    ev("""() => {
        list=Array.from({length:160},(_,i)=>clean({
            kind:TRK.def(),title:'Book '+String(159-i).padStart(3,'0'),read:i,
            status:i%2?'Reading':'Completed'
        }));
        so='read';draw();
        window.firstCard=document.querySelector('#list article[data-open="0"]');
        window.orderOfCards=()=>Array.from(document.querySelectorAll('#list article'))
          .sort((a,b)=>Number(a.style.order)-Number(b.style.order))
          .map(el=>Number(el.dataset.open));
    }""")
    ev("so='title';draw()")
    assert ev("""() => {
        const cards=Array.from(document.querySelectorAll('#list article'));
        const byPosition=cards.map(card=>[card.getBoundingClientRect(),+card.dataset.open]);
        byPosition.sort(([a],[b])=>a.y-b.y||a.x-b.x);
        return byPosition.every(([,index],i)=>index===159-i)
    }""")
    assert ev("orderOfCards()") == list(reversed(range(160)))
    ev("so='score';draw()")
    assert ev("orderOfCards()") == list(range(160))
    assert ev("firstCard===document.querySelector('#list article[data-open=\"0\"]')")
    ev("tab='Reading';draw()")
    assert ev("orderOfCards()") == list(range(1, 160, 2))
    ev("tab='';so='manual';draw()")
    assert ev("orderOfCards()") == list(range(160))
    assert ev("!document.querySelector('#list article[style*=order]')")
    # Force the fallback on Chromium too. Only one card should be detached.
    moves = ev("""() => {
        const grid=document.querySelector('#list');
        const observer=new MutationObserver(()=>{});
        observer.observe(grid,{childList:true});
        const cards=Array.from(grid.children);
        cards.push(cards.shift());
        reconcileCards(grid,cards);
        const removed=observer.takeRecords().reduce((n,r)=>n+r.removedNodes.length,0);
        observer.disconnect();
        return removed
    }""")
    assert moves == 1
    assert ev("orderOfCards()") == list(range(1, 160))+[0]


def check_effects(page):
    # Instrument the engine interface so this test needs no CDN or GPU.
    page.route('**/raindrop-fx@*/bundle/index.js', lambda r: r.fulfill(
        content_type='text/javascript', headers={'Access-Control-Allow-Origin': '*'},
        body="""window.RaindropFX=class {
          constructor(options){this.options=options}
          async start(){window.loads++}
          stop(){}
          resize(){}
          async setBackground(){window.uploads++}
          update(){window.framesDrawn++}
        }"""))
    ev = page.evaluate
    ev("""() => {
        document.querySelector('#sc_stage').hidden=false;
        document.querySelector('#sc').style.display='block';
        document.querySelector('#sc_bg').style.cssText='display:block;width:440px;height:240px';
        window.framesDrawn=window.loads=window.uploads=0;
        window.rain=color=>CODROPS_RAIN.sync({s:50,i:40,d:0},true,{'--color-primary':color});
        rain('#832377')
    }""")
    page.wait_for_function("framesDrawn>2")
    ev("scrollTo(0,2200)")
    page.wait_for_function("!renderActivity.paused && scrollY>1500")
    page.wait_for_timeout(260)
    idle = ev("framesDrawn")
    page.wait_for_timeout(180)
    assert ev("framesDrawn") == idle
    ev("scrollTo(0,0)")
    page.wait_for_function(f"framesDrawn>{idle}")
    ev("rain('#832377')")
    page.wait_for_timeout(150)
    assert ev("uploads===0 && loads===1")
    ev("rain('#24ac74')")
    page.wait_for_function("uploads>1")
    ev("CODROPS_RAIN.sync({s:0,i:40,d:0},false,{'--color-primary':'#24ac74'})")
    page.wait_for_timeout(1750)
    idle = ev("framesDrawn")
    ev("document.dispatchEvent(new Event('scroll'))")
    page.wait_for_timeout(390)
    assert ev("framesDrawn") == idle
    ev("""() => {
        CODROPS_RAIN.stop();
        const ctx=CanvasRenderingContext2D.prototype, clear=ctx.clearRect;
        ctx.clearRect=function(...args){
            if(this.canvas.matches('.cfx'))window.framesDrawn++;
            return clear.apply(this,args)
        };
        window.framesDrawn=0;
        CANVASFX.sync(14,{s:50},true,{})
    }""")
    page.wait_for_function("framesDrawn>2")
    ev("document.documentElement.classList.add('wmx-busy')")
    page.wait_for_function("renderActivity.paused")
    idle = ev("framesDrawn")
    page.wait_for_timeout(150)
    assert ev("framesDrawn") == idle
    ev("document.documentElement.classList.remove('wmx-busy')")
    page.wait_for_function(f"framesDrawn>{idle}")


def check_landscapes(page):
    ev = page.evaluate
    page.reload()
    page.wait_for_function("ready")
    ev("""()=>{
        const proto=WebGLRenderingContext.prototype,draw=proto.drawArrays;
        window.draws=0;
        proto.drawArrays=function(...args){
            if(this.canvas.closest('#pgbg'))draws++;
            return draw.apply(this,args)
        };
        localStorage.setItem('shelf.ui.match','on');
        document.body.style.minHeight='3400px';
        scApply({primary:'#264eba',secondary:'#8736bf',accent:'#ff8855',highlight:'#ffeedd'});
        window.choose=id=>document.querySelector('[data-tp="'+id+'"]').click()
    }""")
    for scene in [15,16]:
        count = ev("draws")
        ev("id=>choose(id)",scene)
        page.wait_for_function(f"draws>{count+2}")
        assert ev("document.querySelectorAll('.sctabs [aria-pressed=true]').length===1")
        assert ev("sc_backgrounds.previousElementSibling===sc_tabs")
        assert ev("scLs('sc.tpl')") == str(scene)
        # With dimming off, neither layer should veil the original artwork.
        assert ev("""[pgbg,sc_bg].every(el=>{
            const style=getComputedStyle(el,'::after');
            return style.backgroundImage==='none' && style.backgroundColor==='rgba(0, 0, 0, 0)'
        })""")
        # Keep firing vertical scroll events for longer than the idle timeout.
        assert ev("""async()=>{
            const first=draws;
            for(let i=0;i<10;i++){
                scrollBy(0,20);
                await new Promise(r=>setTimeout(r,48))
            }
            return renderActivity.scrolling && draws>first+1
        }""")
    ev("""()=>{
        localStorage.setItem('shelf.ui.anim','off');
        FX.sync()
    }""")
    page.wait_for_timeout(500)
    idle = ev('draws')
    page.wait_for_timeout(200)
    assert ev('draws') == idle
    ev("scApply({primary:'#ee8811',secondary:'#dd3377',accent:'#55aa33',highlight:'#fffecc'})")
    page.wait_for_function(f"draws>{idle+2}")
    ev("choose(7)")
    assert not page.locator('#pgbg .fxcv').count()


if __name__ == '__main__':
    handler = partial(Handler, directory=str(Path(__file__).resolve().parents[1]))
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        url = f'http://127.0.0.1:{server.server_port}/'
        browser = pw.chromium.launch(executable_path=which('chromium'))
        page = browser.new_page(service_workers='block')
        page.set_default_timeout(6000)
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.route('**/*', lambda r: r.continue_() if r.request.url.startswith(url) else r.abort())
        page.goto(url)
        page.wait_for_function('ready')
        check_sort(page)
        check_effects(page)
        check_landscapes(page)
        assert not errors, errors
        browser.close()
        server.shutdown()
