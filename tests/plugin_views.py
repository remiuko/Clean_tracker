"""Exercise the existing tracker routes with no external sites or user data."""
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
    page.route('**/*', lambda r: r.continue_() if r.request.url.startswith(url) else r.abort())
    page.route('**/Tracker-Insights/**', lambda r: r.fulfill(body='<p>Insights</p>', content_type='text/html'))
    page.route('**/Title-graph-/**', lambda r: r.fulfill(body='<p>Graph</p>', content_type='text/html'))
    page.goto(url)
    page.wait_for_function('ready && !!window.CleanTrackerPlugins')
    for key, selector in [('reviews', '.studio-list'), ('dashboard', 'iframe'),
                          ('constellation', 'iframe'), ('genome', ':first-child'),
                          ('dashboard', 'iframe'), ('reviews', '.studio-list')]:
        page.evaluate('key => location.hash="data/"+key', key)
        page.wait_for_selector(f'#{key} > {selector}')
        page.wait_for_function('key => [...document.querySelectorAll("#dp_body iframe")].every(f=>f.parentElement.id===key)', arg=key)
    page.evaluate('location.hash="data/dashboard"')
    page.wait_for_selector('#dashboard iframe')
    page.click('#um_set')
    page.click('#um_dlg [data-pg=plugins]')
    page.click('#um_dlg [data-plugin=dashboard]')
    assert not page.locator('#dashboard iframe').count()
    assert not page.locator('[data-gd=dashboard]').count()
    page.reload()
    page.wait_for_selector('#dashboard [data-pg=plugins]')
    page.click('#dashboard [data-pg=plugins]')
    page.click('#um_dlg [data-plugin=dashboard]')
    page.wait_for_selector('#dashboard iframe')
    page.click('#um_dlg [data-measure]')
    page.wait_for_selector('#um_dlg [aria-live=polite] p', timeout=12000)
    assert 'fps' in page.locator('#um_dlg [aria-live=polite]').inner_text()
    page.click('#um_dlg footer [data-x]')
    # Exercise the host contract using a test adapter on a fresh page.
    page.route('**/taste-genome.js*', lambda r: r.fulfill(content_type='text/javascript', body="""
        export function renderGenome(host, signal, api){
          if (window.testApi) return;
          window.testApi=api;
          window.testSignal=signal;
          api.frame(()=>api.openDialog('Plugin test',document.createTextNode(api.theme().name)));
        }
    """))
    page.goto(url)
    page.wait_for_function('ready')
    page.evaluate("""()=>{
      list=[clean({title:'Test',read:2,notes:'private',status:'Reading'})];
      location.hash='data/genome';
    }""")
    page.wait_for_selector('dialog[aria-label="Plugin test"]')
    assert page.evaluate("""()=>{
      const row=testApi.titles()[0];
      row.title='Changed';
      return testApi.version===1 && !('notes' in row) && list[0].title==='Test';
    }""")
    page.evaluate('location.hash="lib"')
    page.wait_for_function('testSignal.aborted')
    assert not page.locator('dialog[aria-label="Plugin test"]').count()
    assert not errors, errors



if __name__ == '__main__':
    handler = partial(Handler, directory=str(Path(__file__).resolve().parents[1]))
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=which('chromium'))
        page = browser.new_page(service_workers='block')
        page.set_default_timeout(7000)
        check(page, f'http://127.0.0.1:{server.server_port}/')
        browser.close()
        server.shutdown()
