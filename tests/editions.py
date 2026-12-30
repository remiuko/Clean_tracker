"""Exercise the real theme picker and the offline shell with isolated storage."""
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from shutil import which
from threading import Thread

from playwright.sync_api import sync_playwright
from library import Handler

ILLUSTRATED = ['Folio', 'Vespers', 'Cloud Sect', 'Jianghu', 'Orrery', 'Iris']
EDITIONS = ['Apex 07', *ILLUSTRATED, 'Calibre', 'Atelier', 'Transit']
REMOVED = {'Kintsugi', 'Botanical Press', 'Stained Glass', 'Bauhaus',
           'Cassette Deck', 'Moon Pool', 'Rushes', 'Par Avion'}


def check(page, url):
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.route('**/*', lambda r: r.continue_() if r.request.url.startswith(url) else r.abort())
    page.goto(url)
    page.wait_for_function('ready')
    page.evaluate("localStorage.setItem('shelf.ui.theme','Moon Pool')")
    page.reload()
    page.wait_for_function('ready')
    assert page.locator('html').get_attribute('data-skin') == 'main'
    assert page.evaluate("localStorage.getItem('shelf.ui.theme')") == 'Moon Pool'
    page.locator('#um_set').tap()
    page.locator('#um_dlg [data-pg=theme]').tap()
    names = page.locator('#um_dlg .um-card').evaluate_all(
        "cards => cards.map(c=>c.dataset.set.slice(6))")
    assert REMOVED.isdisjoint(names)
    assert names[names.index('Comick')+1:] == EDITIONS + ['Custom']
    for mode, width in [('dark', 1194), ('light', 390), ('dark', 768)]:
        page.set_viewport_size(dict(width=width, height=820))
        page.locator(f'#um_dlg [data-set="mode:{mode}"]').tap()
        for name in EDITIONS:
            button = page.locator(f'#um_dlg [data-set="theme:{name}"]')
            button.tap()
            assert button.get_attribute('aria-pressed') == 'true', name
            assert page.locator('html').get_attribute('data-mode') == mode
            assert page.locator('html').get_attribute('data-skin') == button.get_attribute('data-plate')
            assert page.locator('#theme_bg').is_visible() == (name in ILLUSTRATED), name
            assert page.locator('#view-painting').is_visible() == (name in ILLUSTRATED), name
            assert page.evaluate("""async () => {
                const bg = getComputedStyle(document.querySelector('#theme_bg'), '::before');
                if (!document.documentElement.hasAttribute('data-plain-theme')) {
                    const img = new Image();
                    img.src = bg.backgroundImage.slice(5,-2);
                    await img.decode();
                    if (img.naturalWidth < 1400 || bg.backgroundSize !== 'cover') return false;
                    const navBottom = document.querySelector('#nav').getBoundingClientRect().bottom;
                    if (Math.abs(parseFloat(bg.top) - navBottom) > 3) return false;
                } else if (bg.backgroundImage !== 'none') return false;
                const nav = document.querySelector('#nav');
                return nav.scrollWidth <= innerWidth+1
                  && document.querySelector('#trk').clientWidth > 75
                  && document.documentElement.scrollWidth <= innerWidth+1;
            }"""), (name, mode)
    page.locator('#um_dlg [data-set="theme:Custom"]').tap()
    assert page.locator('#um_dlg [data-col]').count() == 3
    page.locator('#um_dlg [data-set="theme:Comick"]').tap()
    assert page.locator('html[data-edition]').count() == 0
    assert not page.locator('#theme_bg').is_visible()
    page.locator('#um_dlg [data-set="theme:Cloud Sect"]').tap()
    page.locator('#um_dlg [data-set="art.summit:off"]').tap()
    assert not page.locator('#theme_bg').is_visible()
    page.locator('#um_dlg [data-set="theme:Folio"]').tap()
    assert page.locator('#theme_bg').is_visible()
    page.locator('#um_dlg [data-set="art.folio:off"]').tap()
    assert not page.locator('#theme_bg').is_visible()
    page.locator('#um_dlg [data-set="theme:Cloud Sect"]').tap()
    assert not page.locator('#theme_bg').is_visible()
    page.locator('#um_dlg [data-set="art.summit:on"]').tap()
    page.wait_for_function('navigator.serviceWorker.controller !== null')
    page.context.set_offline(True)
    page.reload()
    page.wait_for_function('ready')
    assert page.locator('html').get_attribute('data-skin') == 'summit'
    assert page.locator('#theme_bg').is_visible()
    assert page.evaluate("""async () => {
        const image = new Image();
        image.src = getComputedStyle(document.querySelector('#theme_bg'),'::before').backgroundImage.slice(5,-2);
        await image.decode();
        return image.naturalWidth > 1400 && image.src.endsWith('/summit.webp');
    }""")
    page.locator('#view-painting').tap()
    page.locator('#painting-view:popover-open').wait_for()
    page.locator('#painting-view').tap()
    assert not page.locator('#painting-view').is_visible()
    page.locator('#um_set').tap()
    page.locator('#um_dlg [data-pg=theme]').tap()
    page.locator('#um_dlg [data-set="theme:Folio"]').tap()
    assert not page.locator('#theme_bg').is_visible()
    assert not errors, errors


if __name__ == '__main__':
    handler = partial(Handler, directory=str(Path(__file__).resolve().parents[1]))
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=which('chromium'))
        page = browser.new_page(has_touch=True)
        page.set_default_timeout(7000)
        check(page, f'http://127.0.0.1:{server.server_port}/')
        browser.close()
        server.shutdown()
