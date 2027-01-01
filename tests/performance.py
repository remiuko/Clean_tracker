"""Rendering regression checks. Run with python tests/performance.py."""
from functools import partial
from http.server import ThreadingHTTPServer
import json
from pathlib import Path
from shutil import which
from threading import Thread
from time import perf_counter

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
        window.firstCard=document.querySelector('#list article[data-open="159"]');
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
    assert ev("firstCard===document.querySelector('#list article[data-open=\"159\"]')")
    def across_pages():
        result = ev("orderOfCards()")
        for n in range(2, page.locator('#library-pages button').count()+1):
            page.click(f'#library-pages [data-page="{n}"]')
            result += ev("orderOfCards()")
        return result
    assert across_pages() == list(reversed(range(160)))
    ev("so='score';draw()")
    assert across_pages() == list(range(160))
    ev("tab='Reading';draw()")
    assert across_pages() == list(range(1, 160, 2))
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

    def cycle():
        ev("""window.cardsByIndex=Object.fromEntries(
            [...document.querySelectorAll('#list article')].map(card=>[card.dataset.open,card]))""")
        ev("so='title';tab='';draw()")
        assert ev("""()=>{
            const cards=[...document.querySelectorAll('#list article')];
            const reused=cards.filter(card=>cardsByIndex[card.dataset.open]===card);
            return reused.length>0 && cards.every(card=>
                !cardsByIndex[card.dataset.open]||cardsByIndex[card.dataset.open]===card)
        }""")
        ev("""window.cardsByIndex=Object.fromEntries(
            [...document.querySelectorAll('#list article')].map(card=>[card.dataset.open,card]))""")
        ev("so='read';draw()")
        assert ev("""()=>{
            const cards=[...document.querySelectorAll('#list article')];
            const reused=cards.filter(card=>cardsByIndex[card.dataset.open]===card);
            return reused.length>0 && cards.every(card=>
                !cardsByIndex[card.dataset.open]||cardsByIndex[card.dataset.open]===card)
        }""")
        page.click('#library-pages [data-page="2"]')
        assert ev("orderOfCards()") == list(range(117, 75, -1))
        page.click('#library-pages [data-page="1"]')
        assert ev("orderOfCards()") == list(range(159, 117, -1))
        ev("""window.sortedCards=Object.fromEntries(
            [...document.querySelectorAll('#list article')].map(card=>[card.dataset.open,card]))""")
        ev("tab='Reading';draw()")
        assert ev("""()=>{
            const cards=[...document.querySelectorAll('#list article')];
            const reused=cards.filter(card=>sortedCards[card.dataset.open]===card);
            return reused.length>0 && cards.every(card=>
                !sortedCards[card.dataset.open]||sortedCards[card.dataset.open]===card)
        }""")
        ev("tab='';so='manual';draw()")
        page.click('#nav [data-nav=reviews]')
        page.wait_for_function("location.hash.includes('data/reviews')")
        page.click('#nav [data-nav=lib]')
        page.wait_for_function("!location.hash || location.hash==='#lib'")
        page.wait_for_function("document.querySelector('#list article')")

    cycle()
    cycle()
    baseline = page.evaluate("""() => ({
        nodes:document.querySelectorAll('*').length,
        resources:performance.getEntriesByType('resource').length,
        heap:performance.memory?.usedJSHeapSize ?? null
    })""")
    started = perf_counter()
    peak_nodes, peak_resources = baseline['nodes'], baseline['resources']
    for _ in range(12):
        cycle()
        sample = page.evaluate("""() => ({
            nodes:document.querySelectorAll('*').length,
            resources:performance.getEntriesByType('resource').length
        })""")
        peak_nodes = max(peak_nodes, sample['nodes'])
        peak_resources = max(peak_resources, sample['resources'])
    elapsed = perf_counter()-started
    final_heap = page.evaluate("performance.memory?.usedJSHeapSize ?? null")
    assert peak_nodes <= baseline['nodes']+250, (baseline, peak_nodes)
    assert peak_resources <= baseline['resources']+40, (baseline, peak_resources)
    print('large-library rendering:', json.dumps({
        'titles': 160,
        'warmup_cycles': 2,
        'measured_cycles': 12,
        'elapsed_seconds': round(elapsed, 3),
        'dom_nodes_baseline': baseline['nodes'],
        'dom_nodes_peak': peak_nodes,
        'resource_entries_baseline': baseline['resources'],
        'resource_entries_peak': peak_resources,
        'js_heap_used_baseline_bytes': baseline['heap'],
        'js_heap_used_after_bytes': final_heap,
        'memory_note': 'Chromium-only optional heap estimate; DOM/resource counts are proxies, not total process memory.'
    }), flush=True)


def check_effects(page):
    assert page.evaluate("""()=>{
        const c = document.createElement('canvas')
        c.width=400; c.height=225
        const ctx=c.getContext('2d')
        ctx.fillStyle='rgb(30,40,50)'
        ctx.fillRect(0,0,400,225)
        islandLight(ctx)
        const house=ctx.getImageData(150,166,1,1).data
        const ocean=ctx.getImageData(309,175,1,1).data
        return house.join()==='30,40,50,255' && ocean[2]>50 &&
            ctx.globalCompositeOperation==='source-over' &&
            ctx.globalAlpha===1 && ctx.getTransform().isIdentity
    }""")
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
    assert ev("""()=>{
        const cv=pgbg.querySelector('.cfx')||sc_bg.querySelector('.cfx')
        window.buffer=[cv.width,cv.height]
        document.documentElement.classList.add('is-scrolling')
        return cv.style.backgroundImage.includes('radial-gradient')
    }""")
    page.wait_for_timeout(180)
    assert ev("""()=>{
        const cv=document.querySelector('.cfx')
        document.documentElement.classList.remove('is-scrolling')
        return buffer[0]===cv.width && buffer[1]===cv.height
    }""")
    ev("document.documentElement.classList.add('wmx-busy')")
    page.wait_for_function("renderActivity.paused")
    idle = ev("framesDrawn")
    page.wait_for_timeout(150)
    assert ev("framesDrawn") == idle
    ev("document.documentElement.classList.remove('wmx-busy')")
    page.wait_for_function(f"framesDrawn>{idle}")


def check_wallpapers(page):
    page.evaluate("""()=>{
        localStorage.setItem('shelf.ui.match','on')
        localStorage.setItem('shelf.ui.anim','off')
        scApply({primary:'#346dee',secondary:'#8e43cb',accent:'#3ae2ee',highlight:'#ffeedd'})
    }""")
    assert page.locator('#sc_backgrounds button').all_text_contents() == ['Island','Astral Blade','Sand Dunes']
    assert page.evaluate('SC_VALID_TPL') == [5,6,7,8,11,13,14,16,20,26,29,33,34]
    assert not page.locator('[data-tp="27"],[data-tp="28"]').count()
    for i,name in [(20,'Fluid'),(26,'Starwater'),(29,'Eclipse')]:
        page.evaluate("id=>document.querySelector('[data-tp=\"'+id+'\"]').click()",i)
        page.wait_for_function("pgbg.querySelector('canvas.fxcv')?.width>0")
        if i == 26:
            page.wait_for_function("""()=>{
                const gl=pgbg.querySelector('canvas.fxcv').getContext('webgl');
                const program=gl.getParameter(gl.CURRENT_PROGRAM);
                const loc=gl.getUniformLocation(program,'uTexReady');
                return loc && gl.getUniform(program,loc)===1;
            }""")
        assert page.evaluate("""name=>{
            const gl=pgbg.querySelector('canvas.fxcv').getContext('webgl')
            return gl.getError()===gl.NO_ERROR && fx_panel.getAttribute('aria-label')===name &&
                fx_s.closest('label').style.display!=='none' &&
                sc_backgrounds.querySelector('[aria-pressed=true]')===null &&
                CSS.supports('background',SCT[SCP.tpl].css) && scExport().includes(SCT[SCP.tpl].css)
        }""",name), name
    page.evaluate("sc_studio.hidden=false;sc_studio.open=true")
    page.wait_for_selector('.scsb.wmx-portal[data-front-window]')
    assert page.evaluate("""()=>{
        const panel=document.querySelector('.scsb.wmx-portal')
        const style=getComputedStyle(panel)
        // The shared window material now uses a single translucent fill.
        const probe=document.createElement('span')
        probe.style.backgroundColor='var(--pane-fill)'
        panel.append(probe)
        const expected=getComputedStyle(probe).backgroundColor
        probe.remove()
        if(style.backgroundColor!==expected || expected==='rgba(0, 0, 0, 0)')return false
        document.documentElement.classList.add('wmx-busy')
        const cheap=style.backdropFilter==='none'
        document.documentElement.classList.remove('wmx-busy')
        return cheap && (lightDevice || style.backdropFilter.includes('blur'))
    }""")
    assert not page.locator('.scsb .sctabs strong').count()
    assert page.locator('.scsb .sctabs button:has(svg)').count()==13
    page.locator('.sc-export summary', has_text='CSS preview').click()
    assert page.locator('#sc_mock').is_visible() and page.locator('#sc_css').is_visible()
    page.locator('.sc-export summary', has_text='CSS preview').click()
    page.evaluate("fx_i.value=72;fx_i.dispatchEvent(new Event('input',{bubbles:true}))")
    assert page.evaluate("fx_i_v.textContent")== '72%'
    for width in [390,820]:
        page.set_viewport_size(dict(width=width,height=844))
        page.wait_for_timeout(250)
        assert page.evaluate("""()=>{
            const panel=document.querySelector('.scsb')
            return panel.scrollWidth<=panel.clientWidth+1 &&
                [...panel.querySelectorAll('[data-tp]')].every(b=>b.scrollWidth<=b.clientWidth+1)
        }""")
    page.set_viewport_size(dict(width=1280,height=720))
    page.reload()
    page.wait_for_function("ready")
    assert page.evaluate('SCP.tpl')==29
    assert page.evaluate('fx_i.value')=='72'
    page.evaluate("localStorage.removeItem('shelf.ui.anim')")


def check_landscapes(page):
    ev = page.evaluate
    ev("scLs('sc.tpl','27')")
    page.reload()
    page.wait_for_function("ready")
    assert ev("SCP.tpl") == 13
    ev("""()=>{
        localStorage.setItem('shelf.ui.match','on');
        document.body.style.minHeight='3400px';
        scApply({primary:'#264eba',secondary:'#8736bf',accent:'#ff8855',highlight:'#ffeedd'});
        window.choose=id=>document.querySelector('[data-tp="'+id+'"]').click();
        window.preset=k=>document.querySelector('.lsc-themes [data-k="'+k+'"]').click();
        window.paints=0;
        const post=Worker.prototype.postMessage;
        Worker.prototype.postMessage=function(task,...args){
            if(task.key&&!task.frame)window.paints++;
            return post.call(this,task,...args)
        };
        window.sky=()=>document.querySelector('#pgbg .sky-layer');
    }""")

    def settled(previous=''):
        page.wait_for_function("""old=>sky() && sky().src!==old && sky().naturalWidth &&
            sky().style.opacity==='1' && document.querySelectorAll('#pgbg .sky-layer').length===1""",
            arg=previous)
        return ev('sky().src')

    src = ''
    for scene in [33,16]:
        ev("id=>choose(id)",scene)
        src = settled(src)
        assert ev("document.querySelectorAll('.sctabs [aria-pressed=true]').length===1")
        assert ev("sc_backgrounds.previousElementSibling===sc_tabs")
        assert ev("scLs('sc.tpl')") == str(scene)
        assert ev("""[pgbg,sc_bg].every(el=>{
            const style=getComputedStyle(el,'::after');
            return style.backgroundImage==='none' && style.backgroundColor==='rgba(0, 0, 0, 0)'
        })""")
        # Motion is local to the artwork. Controls must not repeat grading.
        ev("""()=>{
            localStorage.setItem('shelf.ui.anim','on'); FX.sync()
            window.changeMotion=(slider,value)=>{
                slider.value=value
                slider.dispatchEvent(new Event('input',{bubbles:true}))
            }
            window.track=()=>pgbg.querySelector('.lsc-motion i')?.getAnimations()[0]
        }""")
        page.wait_for_function("track()?.playState==='running'")
        paints=ev('window.paints')
        ev("window.firstTrack=track();changeMotion(fx_s,75);changeMotion(fx_i,65)")
        page.wait_for_function("track()===firstTrack && track().playbackRate===1.5")
        ev("document.documentElement.classList.add('is-scrolling')")
        assert ev("track().playState==='running'")
        ev("document.documentElement.classList.remove('is-scrolling');changeMotion(fx_s,0)")
        assert not ev("track()")
        ev("changeMotion(fx_s,50);changeMotion(fx_i,0)")
        assert not ev("track()")
        ev("changeMotion(fx_i,50);localStorage.removeItem('shelf.ui.anim');FX.sync()")
        page.emulate_media(reduced_motion='reduce')
        page.wait_for_function("!track()")
        page.emulate_media(reduced_motion='no-preference')
        page.wait_for_function("track()?.playState==='running'")
        assert ev('window.paints')==paints and ev('sky().src')==src
        # Simulate collapsing browser chrome. Desktop Chromium changes all
        # viewport units together, so pin the host at the large viewport size.
        original_size = page.viewport_size
        pin = page.add_style_tag(content="""
            html:root.pgm #pgbg {height:900px!important; min-height:900px!important}
        """)
        def framing():
            return ev("""()=>[pgbg.querySelector('.lsc'),sky()].map(el=>{
                const {x,y,width,height}=el.getBoundingClientRect();
                return [x,y,width,height];
            })""")
        page.set_viewport_size(dict(width=1366,height=820))
        before_scroll = framing()
        ev('scrollBy(0,200)')
        page.wait_for_timeout(250)
        page.set_viewport_size(dict(width=1366,height=900))
        assert framing() == before_scroll, (before_scroll, framing())
        assert ev('sky().src') == src
        pin.evaluate('el=>el.remove()')
        page.set_viewport_size(original_size)
        assert src.startswith('blob:')
        assert ev("document.querySelector('.lsc-themes button').dataset.k==='palette'")
        assert ev("document.body.dataset.theme") == 'palette'
    assert src.startswith('blob:')
    assert ev("getComputedStyle(sky()).objectFit==='cover'")
    # Island reveals more scenery on cropped displays while keeping the
    # rider registered to the painting. Portrait already fits the full width.
    original_size = page.viewport_size
    for width, height, expected in [(1024,768,(1024,691)), (1440,640,(1296,640)),
                                    (390,844,(390,219))]:
        page.set_viewport_size(dict(width=width, height=height))
        assert ev("""()=>{
            const art=sky(), rider=pgbg.querySelector('.island-rider');
            return [art.clientWidth,art.clientHeight,rider.clientWidth,rider.clientHeight]
        }""") == list(expected)*2
    page.set_viewport_size(original_size)
    # The same untinted vector sits above the preset and all palette fades.
    ev("""()=>{
        window.rider=pgbg.querySelector('.island-rider');
        window.riderColours=()=>{
            const c=document.createElement('canvas');
            c.width=40; c.height=46;
            const ctx=c.getContext('2d');
            ctx.drawImage(rider,-1038,-424);
            return [[15,20],[25,32]].map(([x,y])=>Array.from(ctx.getImageData(x,y,1,1).data))
        };
    }""")
    page.wait_for_function("rider.naturalWidth && getComputedStyle(rider).opacity==='1'")
    hair, shirt = ev('riderColours()')
    assert max(hair[:3]) < 55 and hair[3] == 255
    assert shirt[0] > 185 and shirt[0] > shirt[1] > shirt[2] and shirt[3] == 255
    ev("preset('emerald');preset('crimson');preset('palette')")
    src = settled(src)
    assert src.startswith('blob:')
    assert ev("document.body.dataset.theme") == 'palette'
    assert ev('[sky().naturalWidth,sky().naturalHeight]') == [2576,1449]
    # Open sky keeps its own colour. Sample cloud body, folds and the pale billow separately.
    ev("""()=>{
        window.flightContrast=()=>{
            const c=document.createElement('canvas');
            c.width=1672; c.height=941;
            const ctx=c.getContext('2d');
            ctx.drawImage(sky(),0,0,c.width,c.height);
            const light=(x,y)=>{
                const [r,g,b]=ctx.getImageData(x,y,1,1).data;
                return .299*r+.587*g+.114*b;
            };
            const core=light(1048,500);
            return Math.min(light(1070,463),light(1010,506))-core;
        };
        window.samples=()=>{
            const c=document.createElement('canvas');
            c.width=100; c.height=100;
            const ctx=c.getContext('2d');
            ctx.drawImage(sky(),0,0,100,100);
            return [[84,7],[24,19],[15,22],[65,28]].map(([x,y])=>Array.from(ctx.getImageData(x,y,1,1).data).slice(0,3))
        };
        scApply({primary:'#cf9c63',secondary:'#b17a56',accent:'#c44122',highlight:'#f8cca9'});
        FX.sync();
    }""")
    src = settled(src)
    assert ev('flightContrast()') > 30
    sky, body, fold, highlight = ev('samples()')
    assert sky[2] > sky[0] + 20
    assert all(r > g > b for r,g,b in [body,fold,highlight])
    assert highlight[1] > body[1] + 25 and body[1] > fold[1] + 15
    ev("scApply({primary:'#242424',secondary:'#545454',accent:'#888888',highlight:'#eeeeee'});FX.sync()")
    assert settled(src).startswith('blob:')
    assert ev('flightContrast()') > 30
    sky, *clouds = ev('samples()')
    assert max(sky)-min(sky) > 20
    assert all(max(rgb)-min(rgb)<6 for rgb in clouds)
    assert min(min(rgb) for rgb in clouds) > 100  # dark swatches still produce sunlit clouds
    # A dark red secondary used to win over the orange accent and leave
    # a grey rim. Check the swirl, rim, shadow and clear sky independently.
    before = ev('sky().src')
    ev("scApply({primary:'#e1472c',secondary:'#71232a',accent:'#f68d30',highlight:'#f9c284'});FX.sync()")
    settled(before)
    core, rim, edge, sky, clear, halo, trail = ev("""()=>{
        const c=document.createElement('canvas');
        c.width=1672; c.height=941;
        const ctx=c.getContext('2d');
        ctx.drawImage(sky(),0,0,c.width,c.height);
        return [[1048,500],[1070,463],[144,499],[1450,122],
                [720,170],[720,195],[720,210]].map(([x,y])=>
            Array.from(ctx.getImageData(x,y,1,1).data).slice(0,3))
    }""")
    assert core[0] > core[1] > core[2]+40 and rim[0] > rim[2]+40
    # Across the arc the light falls away gradually into the open sky.
    assert clear[0]+20 < halo[0] < trail[0]-80
    assert trail[0] > trail[1] > trail[2]
    assert edge[0] > 110 and sky[2] > sky[0]+20
    assert ev('flightContrast()') > 30
    # Returning to a recent palette should decode a cached image without repainting.
    count = ev('paints')
    before = ev('sky().src')
    ev("scApply({primary:'#cf9c63',secondary:'#b17a56',accent:'#c44122',highlight:'#f8cca9'});FX.sync()")
    src = settled(before)
    assert count > 0 and ev('paints') == count
    assert ev('samples()')[1:] == [body,fold,highlight]
    assert ev("rider.isConnected && getComputedStyle(rider).opacity==='1'")
    assert ev('riderColours()') == [hair, shirt]
    # Scene changes must use the right artwork and retain per-scene preferences.
    for scene in (33,34):
        ev("id=>choose(id)",scene)
        src = settled(src)
        assert src.startswith('blob:'), scene
        assert ev("document.body.dataset.theme==='palette' && getComputedStyle(rider).opacity==='0'")
        ev("preset('original')")
        src = settled(src)
        assert '/assets/' in src, src
        ev("preset('palette')")
        src = settled(src)
        assert src.startswith('blob:')
    assert ev("async()=> (await fetch(sky().src)).headers.get('content-type')") == 'image/jpeg'
    before = ev('sky().src')
    ev("localStorage.setItem('shelf.ui.effectQuality','high');FX.sync()")
    settled(before)
    assert ev("async()=> (await fetch(sky().src)).headers.get('content-type')") == 'image/png'
    ev("choose(6)")
    assert not page.locator('#pgbg .lsc').count()
    ev("choose(16);preset('night');choose(7)")
    assert not page.locator('#pgbg .lsc').count()


if __name__ == '__main__':
    handler = partial(Handler, directory=str(Path(__file__).resolve().parents[1]))
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        url = f'http://127.0.0.1:{server.server_port}/'
        browser = pw.chromium.launch(executable_path=which('chromium'), args=['--enable-unsafe-swiftshader'])
        context = browser.new_context(service_workers='block')
        page = context.new_page()
        page.set_default_timeout(15000)
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.route('**/*', lambda r: r.continue_() if r.request.url.startswith(url) else r.abort())
        page.goto(url)
        page.wait_for_function('ready')
        check_sort(page)
        page.evaluate("scrollTo(0,0)")
        check_effects(page)
        check_wallpapers(page)
        check_landscapes(page)
        assert not errors, errors
        context.close()
        browser.close()
        server.shutdown()
