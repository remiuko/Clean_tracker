"""Exercise optional weather, direction, motion policy and host changes in a browser."""
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from shutil import which
from threading import Thread

from playwright.sync_api import sync_playwright
from library import Handler


def check(p, url):
    errors, requests = [], []
    p.on('pageerror', lambda error: errors.append(str(error)))
    p.on('request', lambda req: requests.append(req.url))
    p.add_init_script("""{
        window.paints=0;
        const proto=CanvasRenderingContext2D.prototype, clear=proto.clearRect;
        proto.clearRect=function(...args){
            if(this.canvas.matches('.weather-layer'))window.paints++;
            return clear.apply(this,args)
        };
    }""")
    p.goto(url)
    wait, ev = p.wait_for_function, p.evaluate
    wait("ready")
    ev("""async()=>{
        const c=document.createElement('canvas');
        const ctx=c.getContext('2d');ctx.fillStyle='#823451';ctx.fillRect(0,0,300,150);
        await scAdd([new File([await new Promise(r=>c.toBlob(r))],'sample.png',{type:'image/png'})]);
    }""")
    wait("SC.n===1 && !scPendingCount && SCP.cur && !SC.drag && SC.goal==null")
    ev("scSetTpl(23,false)")
    p.tap('#sc_studio>summary')
    p.tap('#sc_weather summary')
    assert not any('weather-particles' in req or 'steerkit' in req for req in requests)
    p.tap('[data-weather=petals]')
    wait("paints>1")
    assert ev("""()=>{
      window.weather=sc_bg.querySelector('.weather-layer');
      return weather && getComputedStyle(weather).pointerEvents==='none' && SCP.tpl===23
    }""")
    p.locator('#sc_weather [name=wind]').fill('-80')
    p.locator('#sc_weather [name=density]').fill('78')
    assert ev("showcaseWeather.drift<0 && windValue.innerText==='80% left'")
    ev("localStorage.setItem('shelf.ui.match','on');PGM.sync();FX.sync()")
    wait("weather.parentNode===pgbg && weather.width===innerWidth")
    for mode in ['flies','leaves','rain','snow']:
        p.tap(f'[data-weather={mode}]')
        start = ev('paints')
        wait(f'paints>{start+1}')
        assert ev("""()=>{
            const pixels=weather.getContext('2d').getImageData(0,0,weather.width,weather.height).data;
            return pixels.some((x,i)=>i%4===3 && x>15)
        }"""), mode
        assert p.locator('.weather-layer').count() == 1
    p.set_viewport_size(dict(width=375, height=812))
    wait("weather.width===375 && weather.height===812")
    assert ev('sc_weather.scrollWidth<=sc_weather.clientWidth+1')
    p.emulate_media(reduced_motion='reduce')
    wait("!FX.animOn() && sc_weather.innerText.includes('Still preview')")
    p.wait_for_timeout(300)
    still = ev('paints')
    p.wait_for_timeout(300)
    assert ev('paints') == still
    p.reload()
    wait("ready && paints>0 && document.querySelector('#pgbg .weather-layer')")
    assert ev("""document.querySelector('[data-weather=snow]').getAttribute('aria-pressed')==='true'
        && showcaseWeather.drift<0 && densityValue.textContent==='78%'""")
    p.emulate_media(reduced_motion='no-preference')
    ev('scSetTpl(5,false)')
    wait("""()=>{
      const gl=pgbg.querySelector('.fxcv')?.getContext('webgl');
      if(!gl)return false;
      const program=gl.getParameter(gl.CURRENT_PROGRAM);
      return gl.getUniform(program,gl.getUniformLocation(program,'uWindOffset'))<0;
    }""")
    ev("document.documentElement.classList.add('wmx-busy')")
    wait("renderActivity.suspended")
    still = ev('paints')
    p.wait_for_timeout(300)
    assert ev('paints') == still
    ev("document.documentElement.classList.remove('wmx-busy')")
    wait(f"paints>{still}")
    ev("document.querySelector('[data-weather=off]').click()")
    assert not p.locator('.weather-layer').count()
    assert ev("showcaseWeather.drift===1 && SCP.tpl===5 && SC.n===1")
    assert not errors, errors


if __name__ == '__main__':
    repo = Path(__file__).resolve().parents[1]
    with ThreadingHTTPServer(('127.0.0.1', 0), partial(Handler, directory=repo.parent)) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=which('chromium'))
        page = browser.new_page(viewport={'width': 1024, 'height': 768}, has_touch=True, service_workers='block')
        origin = f'http://127.0.0.1:{server.server_port}'
        page.route('**/*', lambda r: r.continue_() if r.request.url.startswith(origin) else r.abort())
        check(page, f'{origin}/{repo.name}/')
        browser.close()
        server.shutdown()
