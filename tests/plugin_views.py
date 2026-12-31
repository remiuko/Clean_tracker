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
