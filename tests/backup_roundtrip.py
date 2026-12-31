"""Transfer a JSON backup between two isolated Chromium profiles."""
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from shutil import which
from threading import Thread
from playwright.sync_api import sync_playwright
from library import Handler


def profile(browser, url):
    page = browser.new_page(service_workers='block')
    page.route('**/*', lambda r: r.continue_() if r.request.url.startswith(url) else r.abort())
    page.goto(url)
    page.wait_for_function('ready && !!window.FULLBACKUP')
    return page


def check(browser, url):
    source = profile(browser, url)
    backup = source.evaluate("""async()=>{
        list=[clean({title:'Test atlas',kind:TRK.def(),read:42,cover:'pic',
          journal:[{text:'First half',ch:21,t:20}],
          reviews:[{id:'r',text:'Great pacing',story:8.5,ch:42,t:30,good:['Art']}]
        })];
        covers.pic=document.createElement('canvas').toDataURL();
        localStorage.setItem('shelf.ui.mode','light');
        localStorage.setItem('shelf.cloud.session','excluded');
        return JSON.parse(JSON.stringify(await FULLBACKUP.build()));
    }""")
    source.close()
    assert 'shelf.cloud.session' not in backup['local']
    target = profile(browser, url)
    target.evaluate("""async data=>{
        localStorage.setItem('shelf.ui.mode','dark');
        await run('readwrite',o=>libraryStore.replace(o,[clean({title:'Original'})]));
        for (const bad of [{library:[{}]}, {covers:{pic:123}}, {local:{'shelf.ui.mode':42}}]) {
            let rejected=false;
            try { await FULLBACKUP.restore({...data,...bad}) } catch {rejected=true}
            if (!rejected || (await libraryStore.read()).items[0].title!=='Original' ||
                localStorage.getItem('shelf.ui.mode')!=='dark') throw Error('Unsafe restore');
        }
        await FULLBACKUP.restore(data);
    }""", backup)
    target.reload()
    target.wait_for_function('ready && list.length===1')
    result = target.evaluate('FULLBACKUP.build()')
    item = result['library'][0]
    assert item['title'] == 'Test atlas' and item['read'] == 42
    assert item['reviews'][0]['story'] == 8.5 and item['reviews'][0]['text'] == 'Great pacing'
    assert item['journal'][0]['text'] == 'First half'
    assert result['covers']['pic'] == backup['covers']['pic']
    assert result['local']['shelf.ui.mode'] == 'light'
    target.close()


if __name__ == '__main__':
    handler = partial(Handler, directory=str(Path(__file__).resolve().parents[1]))
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=which('chromium'))
        check(browser, f'http://127.0.0.1:{server.server_port}/')
        browser.close()
        server.shutdown()
