"""Exercise Taste Genome with a temporary in-memory shelf."""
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
      ARENA.export().log=[{aId:'a100',bId:'a102',pillar:'art',outcome:'B',scoreA:9,scoreB:5}];
      draw();
      location.hash='data/insights'
    }""")
    p.click('[data-gd=genome]')
    p.wait_for_selector('#genome h2')
    body=p.inner_text('#genome')
    for phrase in ['Great art','Slow pacing','Glass Kingdom','North Star']:
        assert phrase in body,body
    p.click('#genome summary')
    assert p.locator('#genome details[open]').first.is_visible()
    p.set_viewport_size({'width':375,'height':820})
    assert p.evaluate("document.querySelector('#genome').scrollWidth<=document.querySelector('#genome').clientWidth+1")
    p.evaluate("location.hash='#data/analytics'")
    p.wait_for_selector('#ins',state='visible')
    assert p.is_hidden('#genome')
    p.click('[data-gd=genome]')
    p.locator('#genome a').filter(has_text='North Star').first.click()
    p.wait_for_function("location.hash===titleLink(list[4]) && document.querySelector('#dp').hidden")


if __name__ == '__main__':
    repo = Path(__file__).resolve().parents[1]
    with ThreadingHTTPServer(('127.0.0.1', 0), partial(Handler,directory=repo)) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser=pw.chromium.launch(executable_path=which('chromium'))
        p=browser.new_page(viewport={'width':1100,'height':880},service_workers='block')
        origin=f'http://127.0.0.1:{server.server_port}'
        p.route('**/*',lambda r:r.continue_() if r.request.url.startswith(origin) else r.abort())
        p.goto(origin+'/#data/genome')
        p.wait_for_selector('#genome h2',timeout=5000)
        assert p.is_hidden('#ins')
        check(p)
        browser.close()
        server.shutdown()
