"""The shared effect loop and the one quality setting, in a disposable profile."""
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from shutil import which
from threading import Thread

from playwright.sync_api import sync_playwright
from library import Handler

# Drive the loop by hand, so slow test machines cannot change the result.
MANUAL = """()=>{
    window.queue=[];window.realRaf=requestAnimationFrame;
    requestAnimationFrame=f=>queue.push(f);
    cancelAnimationFrame=id=>{queue[id-1]=null};
    window.clock=1000;
    window.step=(n=1,gap=1000/60)=>{while(n--){clock+=gap;const now=queue;queue=[];now.forEach(f=>f?.(clock))}};
}"""


def check(page, url):
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(url)
    page.wait_for_function('ready && window.FX')
    page.evaluate("FX.sync=()=>{};window.CANVASFX.stop();window.showcaseWeather.sync({})||0")
    page.wait_for_timeout(100)
    page.evaluate(MANUAL)

    # Two effects share one callback a frame, and each keeps its own rate.
    result = page.evaluate("""()=>{
        const log={a:0,b:0,resized:0};
        window.a=effectLoop.create({draw:()=>{log.a++;return true},resize:()=>log.resized++,interval:()=>15});
        window.b=effectLoop.create({draw:()=>{log.b++;return true},resize:()=>log.resized++,interval:()=>32});
        a.start();b.start();a.start();
        const queued=queue.length;
        step(60);
        const first={...log,queued,each:queue.length};
        // One slow effect lowers detail for both.
        step(120,50);
        const slow={scale:effectLoop.scale,resized:log.resized};
        // An effect that stops leaves the other running. Nothing runs once both stop.
        b.stop();const before=log.b;step(5);const still=log.b===before;
        a.stop();step(2);
        return {first,slow,still,idle:queue.length,reset:effectLoop.scale}
    }""")
    first = result['first']
    assert first['queued'] == 1 and first['each'] == 1, first
    assert first['a'] >= 58 and 28 <= first['b'] <= 32, first
    assert result['slow']['scale'] == .7 and result['slow']['resized'] >= 4, result
    assert result['still'] and result['idle'] == 0 and result['reset'] == 1, result

    # One broken effect is removed without stopping the others, and a finished one sleeps.
    assert page.evaluate("""()=>{
        let failed=0,good=0,once=0;
        const bad=effectLoop.create({draw(){throw Error('x')},error:()=>failed++});
        const ok=effectLoop.create({draw:()=>{good++;return true}});
        const still=effectLoop.create({draw:()=>{once++;return false}});
        bad.start();ok.start();still.start();step(10);
        const r=[failed,good>3,once,bad.running,ok.running,still.running];
        ok.stop();return r
    }""") == [1, True, 1, False, True, False]

    # A watched effect pauses while the page is hidden and resumes by itself.
    assert page.evaluate("""()=>{
        let n=0;
        const e=effectLoop.create({draw:()=>{n++;return true}});
        e.watch(document.body);e.start();step(4);
        const root=document.documentElement,drawn=n;
        Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});
        document.dispatchEvent(new Event('visibilitychange'));step(5);
        const paused=n===drawn;
        delete document.hidden;document.dispatchEvent(new Event('visibilitychange'));step(4);
        const resumed=n>drawn;e.stop();step(1);
        return drawn>0&&paused&&resumed&&queue.length===0
    }""")

    # The real effects use the loop: canvas effects, shader effects and weather share one callback.
    page.reload()
    page.wait_for_function('ready && window.FX')
    page.evaluate("localStorage.setItem('shelf.ui.anim','on');localStorage.setItem('shelf.ui.match','on');localStorage.setItem('shelf.weather.v1','{\"mode\":\"snow\"}')")
    page.reload()
    page.wait_for_function("ready && document.querySelector('.weather-layer')")
    page.evaluate("()=>{scApply({primary:'#346dee',secondary:'#8e43cb',accent:'#3ae2ee',highlight:'#ffeedd'});scSetTpl(13,false)}")
    page.wait_for_function("effectLoop.active>=2")
    page.evaluate("scSetTpl(20,false)")
    page.wait_for_function("effectLoop.active>=2 && document.querySelector('.fxcv')")

    # One setting reaches resolution, frame rate, particles and glass.
    standard = page.evaluate("[effectScale(13,1180,820),effectRate(32),effectDetail(1)]")
    page.evaluate("location.hash='me/settings'")
    page.locator('[data-set="effectQuality:high"]').click()
    high = page.evaluate("[effectScale(13,1180,820),effectRate(32),effectDetail(1)]")
    assert high[0] > standard[0] and high[1] < standard[1] == 32 and high[2] > standard[2] == 1, (standard, high)
    assert page.evaluate("document.documentElement.classList.contains('high-quality')")
    assert 'High performance' in page.inner_text('[data-set="effectQuality:high"]')
    page.locator('[data-set="effectQuality:standard"]').click()
    assert not page.evaluate("document.documentElement.classList.contains('high-quality')")
    assert not errors, errors


if __name__ == '__main__':
    handler = partial(Handler, directory=str(Path(__file__).resolve().parents[1]))
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        # Recent Chrome has no WebGL on machines without a graphics card unless this is set.
        browser = pw.chromium.launch(executable_path=which('chromium'), args=['--enable-unsafe-swiftshader'])
        url = f'http://127.0.0.1:{server.server_port}/'
        context = browser.new_context(service_workers='block', viewport=dict(width=1180, height=820), device_scale_factor=2)
        context.set_default_timeout(8000)
        context.route('**/*', lambda r: r.continue_() if r.request.url.startswith((url, 'data:', 'blob:')) else r.abort())
        check(context.new_page(), url)
        browser.close()
        server.shutdown()
