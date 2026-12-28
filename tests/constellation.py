"""Exercise Library Constellation with a temporary in-memory shelf."""
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from shutil import which
from threading import Thread
from playwright.sync_api import sync_playwright
from library import Handler


def check(p):
    p.wait_for_function('ready')
    p.evaluate("""()=>{
      list=['Red Sky','Golden Hour','Glass Kingdom','After Dark','North Star'].map((title,i)=>{
        const n=[9,8,5,6,''][i];
        return clean({title,kind:TRK.def(),added:100+i,art:n,characters:n,world:n,story:n,
          genre:i<2||i===4?'Action, Fantasy':'Drama, Horror',status:i===4?'Backlog':'Reading',
          reviews:i<2?[{good:['Great art'],bad:['Slow pacing']}]:[]});
      });
      list[0].cover="test-cover";
      covers["test-cover"]=document.createElement("canvas").toDataURL();
      draw();
      location.hash='data/insights'
    }""")
    p.click('[data-gd=constellation]')
    p.wait_for_selector('#constellation h2')
    p.wait_for_selector('.lc-node')
    p.click('#constellation summary')
    graph=p.locator('#constellation details a').first
    assert graph.is_visible() and graph.get_attribute('href')=='https://remiuko.github.io/Title-graph-/?v=6'
    assert graph.get_attribute('rel')=='noopener noreferrer'
    p.click('#constellation summary')
    assert p.locator('.lc-node').count()==3
    p.wait_for_function("document.querySelector('.lc-node img')?.naturalWidth>0")
    assert 'Liked · Great art' in p.inner_text('.lc-links')
    p.click('.lc-tabs button:last-child')
    assert p.locator('.lc-node').count()==2
    p.click('.lc-node:last-child')
    assert p.inner_text('.lc-links h3')=='North Star'
    p.click('.lc-tabs button:first-child')
    p.select_option('#constellation select','0')
    p.set_viewport_size({'width':375,'height':820})
    assert p.evaluate("document.querySelector('#constellation').scrollWidth<=document.querySelector('#constellation').clientWidth+1")
    p.click('[data-gd=analytics]')
    assert p.is_hidden('#constellation')
    p.click('[data-gd=constellation]')
    p.locator('.lc-links a').filter(has_text='North Star').first.click()
    p.wait_for_function("location.hash==='#t-4' && document.querySelector('#dp').hidden")


if __name__ == '__main__':
    repo = Path(__file__).resolve().parents[1]
    with ThreadingHTTPServer(('127.0.0.1', 0), partial(Handler,directory=repo)) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser=pw.chromium.launch(executable_path=which('chromium'))
        p=browser.new_page(viewport={'width':1100,'height':880},service_workers='block')
        origin=f'http://127.0.0.1:{server.server_port}'
        p.route('**/*',lambda r:r.continue_() if r.request.url.startswith(origin) else r.abort())
        p.goto(origin+'/#data/constellation')
        p.wait_for_selector('#constellation h2',timeout=5000)
        assert p.is_hidden('#ins')
        check(p)
        browser.close()
        server.shutdown()
