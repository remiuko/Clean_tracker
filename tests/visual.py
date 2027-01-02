"""Use Playwright to check cover search and navigation with synthetic artwork."""
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from shutil import which
from threading import Thread
from playwright.sync_api import sync_playwright
from library import Handler


def check(page):
    page.wait_for_function('ready')
    page.evaluate("""()=>{
        list=['Original','Same palette','Same layout','Dark','No art'].map((title,i)=>{
            const c=document.createElement('canvas');c.width=180;c.height=240;
            const ctx=c.getContext('2d');
            ctx.fillStyle='#201819';ctx.fillRect(0,0,180,240);
            ctx.fillStyle=i===2?'#2778fe':'#ec3424';
            if(i!==3)ctx.fillRect(i===1?90:0,0,90,240);
            const cover='testcover'+i;
            if(i!==4)covers[cover]=c.toDataURL();
            return clean({title,kind:TRK.def(),added:i+1,cover})
        });
        draw();
    }""")
    page.click('#list [data-open="0"] [data-k="more"]')
    page.click('.nx-menu [data-a="visual"]')
    page.wait_for_selector('.vs-results button')
    assert page.locator('.vs-results button').count()==3
    for mode, title in [('colour','Same palette'),('composition','Same layout')]:
        page.click(f'#visualSearch [data-mode="{mode}"]')
        assert page.locator('.vs-results span').first.inner_text()==title
    page.click('.vs-close')
    page.wait_for_selector('#visualSearch',state='detached')
    page.evaluate("""async()=>{
        await putCover('testcover3',covers.testcover0);
        for(let i=0;i<42;i++)list.push(clean({...list[1],title:'Extra '+i}));
        draw()
    }""")
    page.click('#list [data-open="0"] [data-k="more"]')
    page.click('.nx-menu [data-a="visual"]')
    page.wait_for_selector('.vs-results button')
    assert '45 compared' in page.inner_text('.vs-progress')
    assert page.locator('.vs-results button').count()==12
    assert page.locator('.vs-results span').first.inner_text()=='Dark'
    page.click('[data-mode="composition"]')
    page.set_viewport_size({'width':375,'height':800})
    page.wait_for_function("document.querySelector('#visualSearch').offsetWidth<=innerWidth")
    assert page.evaluate("document.querySelector('.vs-body').scrollWidth<=document.querySelector('.vs-body').clientWidth")
    page.locator('.vs-results button').filter(has_text='Same layout').click()
    page.wait_for_function("location.hash===titleLink(list[2]) && !document.querySelector('#visualSearch')")


if __name__ == '__main__':
    repo = Path(__file__).resolve().parents[1]
    with ThreadingHTTPServer(('127.0.0.1', 0), partial(Handler, directory=repo)) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=which('chromium'))
        page = browser.new_page(viewport={'width': 1100, 'height': 880}, service_workers='block')
        origin = f'http://127.0.0.1:{server.server_port}'
        page.route('**/*', lambda r: r.continue_() if r.request.url.startswith(origin) else r.abort())
        page.goto(origin)
        check(page)
        browser.close()
        server.shutdown()
