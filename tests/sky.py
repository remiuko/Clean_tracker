"""Optional sky simulation, motion policy, precipitation, persistence and fallback."""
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
    p.emulate_media(reduced_motion='reduce')
    p.goto(url)
    wait, ev = p.wait_for_function, p.evaluate
    wait("ready")
    ev("""()=>{
        localStorage.setItem('shelf.ui.match','on')
        scApply({primary:'#338abc',secondary:'#592553',accent:'#eb812d',highlight:'#bfeeec'})
        scSetTpl(5,false)
        sc_studio.hidden=false
        sc_studio.open=true
    }""")
    wait("pgbg.querySelector('.fxcv')")
    assert not any('sky/weather.js' in req or 'allweatherjs' in req for req in requests)
    p.tap('#cycleToggle')
    wait("pgbg.hasAttribute('data-cycle')")
    assert ev("sc_cycle.scrollWidth<=sc_cycle.clientWidth+1")
    p.locator('#sc_cycle input').fill('1320')
    wait("sc_cycle.querySelector('output').value.includes('22:00')")
    p.tap('[data-condition=rain]')
    wait("pgbg.querySelector('.weather-layer')?.style.getPropertyValue('--fall')==='1.00'")
    assert ev("""()=>{
        const gl=pgbg.querySelector('.fxcv').getContext('webgl')
        const program=gl.getParameter(gl.CURRENT_PROGRAM)
        const get=n=>gl.getUniform(program,gl.getUniformLocation(program,n))
        return get('uLight')[1]>.95 && get('uAir')[2]>.7 && gl.getError()===gl.NO_ERROR
    }""")
    ev("""document.querySelector('[data-weather=petals]').click();
      document.querySelector('[data-condition=clear]').click()""")
    wait("sc_cycle.querySelector('output').value.includes('Clear')")
    assert p.locator('.weather-layer').count()==1
    ev("document.querySelector('[data-weather=off]').click()")
    assert not p.locator('.weather-layer').count()
    ev("document.querySelector('[data-condition=snow]').click()")
    wait("pgbg.querySelector('.weather-layer')")
    ev("scSetTpl(33,false)")
    assert ev("sc_cycle.hidden && !pgbg.hasAttribute('data-cycle') && !pgbg.querySelector('.weather-layer')")
    ev("scSetTpl(5,false)")
    p.reload()
    wait("ready && pgbg.hasAttribute('data-cycle') && pgbg.querySelector('.weather-layer')")
    assert ev("sc_cycle.querySelector('output').value==='Snow · 22:00'")
    ev("document.querySelector('[data-clock=loop]').click()")
    p.wait_for_timeout(350)
    assert ev("sc_cycle.querySelector('output').value==='Snow · 22:00'")
    p.emulate_media(reduced_motion='no-preference')
    wait("sc_cycle.querySelector('output').value!=='Snow · 22:00'")
    ev("cycleToggle.click()")
    assert ev("!pgbg.hasAttribute('data-cycle') && pgbg.querySelector('.fxcv') && !pgbg.querySelector('.weather-layer')")
    p.route('**/sky/weather.js*', lambda route:route.abort())
    p.reload()
    wait("ready && pgbg.querySelector('.fxcv')")
    ev("cycleToggle.click()")
    wait("sc_cycle.querySelector('small').textContent.includes('unavailable')")
    assert ev("!pgbg.hasAttribute('data-cycle') && !!pgbg.querySelector('.fxcv')")
    assert not errors,errors


if __name__ == '__main__':
    repo = Path(__file__).resolve().parents[1]
    with ThreadingHTTPServer(('127.0.0.1', 0), partial(Handler, directory=repo.parent)) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=which('chromium'))
        page = browser.new_page(viewport={'width': 390, 'height': 720}, has_touch=True, service_workers='block')
        origin = f'http://127.0.0.1:{server.server_port}'
        page.route('**/*', lambda r: r.continue_() if r.request.url.startswith(origin) else r.abort())
        check(page, f'{origin}/{repo.name}/')
        browser.close()
        server.shutdown()
