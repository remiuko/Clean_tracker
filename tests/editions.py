"""Exercise the real theme picker and the offline shell with isolated storage."""
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from shutil import which
from threading import Thread

from playwright.sync_api import sync_playwright
from library import Handler

ILLUSTRATED = ['Vespers', 'Nocturne', 'Renaissance']
EDITIONS = ['Apex 07', *ILLUSTRATED, 'Transit']
CORE = ['Main', 'GitHub', 'Ukiyo-e', 'PS1 CRT', 'Comick']
REMOVED = {'Kintsugi', 'Botanical Press', 'Stained Glass', 'Bauhaus',
           'Cassette Deck', 'Moon Pool', 'Rushes', 'Par Avion', 'Folio', 'Cloud Sect', 'Jianghu'}


def renaissance(page):
    """Three paintings, each with Fit and Fill, and two indexes that press the tracker's own buttons."""
    page.set_viewport_size(dict(width=1194, height=834))
    page.locator('#um_dlg [data-set="theme:Renaissance"]').tap()
    for picture, file in [('valley', 'renaissance-valley.webp'), ('study', 'renaissance-study.webp'),
                          ('clouds', 'renaissance.webp')]:
        page.locator(f'#um_dlg [data-set="art.renaissance:{picture}"]').tap()
        for fit, size in [('fit', 'contain'), ('fill', 'cover')]:
            page.locator(f'#um_dlg [data-set="artFit.renaissance:{fit}"]').tap()
            look = page.evaluate("(s=>[s.backgroundImage,s.backgroundSize])(getComputedStyle(theme_bg,'::before'))")
            assert look[0].endswith(f'/{file}")') and look[1] == size, (picture, fit, look)
    page.evaluate("document.querySelector('#painting-view').showPopover()")
    assert 'renaissance.webp' in page.evaluate("getComputedStyle(document.querySelector('#painting-view')).backgroundImage")
    page.evaluate("document.querySelector('#painting-view').hidePopover()")
    page.locator('#um_dlg [data-set="art.renaissance:off"]').tap()
    assert not page.locator('#theme_bg').is_visible()
    assert page.locator('#um_dlg [data-set^="artFit."]').count() == 0
    page.evaluate('um_dlg.close()')
    frame, rail = page.locator('.ren-center-frame'), page.locator('.ren-bottom-index')
    frame.get_by_role('button', name='Plate II · Tuscan Valley').tap()
    assert page.locator('html').get_attribute('data-picture') == 'valley'
    frame.get_by_role('button', name='Reading').tap()
    assert page.locator('#tabs [data-t=Reading]').get_attribute('aria-pressed') == 'true'
    assert frame.locator('.is-on .ren-lbl').inner_text() == 'Reading'
    rail.get_by_role('button', name='Profile').tap()
    page.locator('#profile').wait_for()
    assert rail.locator('.ren-rail-list .is-on .ren-lbl').inner_text() == 'Profile'
    rail.get_by_role('button', name='Completed').tap()
    assert page.locator('#lib').is_visible()
    assert page.locator('#tabs [data-t=Completed]').get_attribute('aria-pressed') == 'true'
    frame.get_by_role('button', name='All titles').tap()
    frame.get_by_role('button', name='Hide').tap()
    assert not frame.is_visible()
    rail.get_by_role('button', name='Show frame').tap()
    assert frame.is_visible()
    rail.get_by_role('button', name='Settings').tap()
    page.locator('#um_dlg [data-pg=theme]').tap()


def check(page, url):
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.route('**/*', lambda r: r.continue_() if r.request.url.startswith(url) else r.abort())
    page.goto(url)
    page.wait_for_function('ready')
    for old in ['Moon Pool', 'Folio', 'Cloud Sect', 'Jianghu']:
        page.evaluate("name=>localStorage.setItem('shelf.ui.theme',name)", old)
        page.reload()
        page.wait_for_function('ready')
        assert page.locator('html').get_attribute('data-skin') == 'main'
        assert page.evaluate("localStorage.getItem('shelf.ui.theme')") == old
    page.locator('#um_set').tap()
    page.locator('#um_dlg [data-pg=theme]').tap()
    names = page.locator('#um_dlg .um-card').evaluate_all(
        "cards => cards.map(c=>c.dataset.set.slice(6))")
    assert REMOVED.isdisjoint(names)
    assert names == CORE + EDITIONS + ['Custom']
    for mode, width in [('dark', 1194), ('light', 390), ('dark', 768)]:
        page.set_viewport_size(dict(width=width, height=820))
        page.locator(f'#um_dlg [data-set="mode:{mode}"]').tap()
        for name in CORE + EDITIONS:
            button = page.locator(f'#um_dlg [data-set="theme:{name}"]')
            button.tap()
            assert button.get_attribute('aria-pressed') == 'true', name
            assert page.locator('html').get_attribute('data-mode') == mode
            desktop = name == 'PS1 CRT'
            assert page.locator('#nx_customize').count() == 1
            assert page.locator('#nav .nl #nx_customize').count() == int(desktop)
            if desktop:
                assert page.locator('#sync_b').evaluate('''button => {
                    const icon = button.querySelector('svg').getBoundingClientRect();
                    const box = button.getBoundingClientRect();
                    return icon.left >= box.left && icon.right <= box.right &&
                           icon.top >= box.top && icon.bottom <= box.bottom;
                }''')
            if name == 'Apex 07':
                assert page.locator('#tabs').evaluate('''el => {
                    const box = el.getBoundingClientRect();
                    const controls = [...el.querySelectorAll('button'), document.querySelector('#fb')];
                    const rects = controls.map(b => b.getBoundingClientRect());
                    return getComputedStyle(el).backgroundImage.includes('image/svg+xml')
                        && rects.every(r => r.top >= box.top-1 && r.bottom <= box.bottom+1)
                        && rects.slice(1,5).every((r,i) => r.left >= rects[i].right)
                        && rects.slice(6).every((r,i) => r.right <= rects[i+5].left);
                }'''), (name, width)
            if name in ('Transit', 'Ukiyo-e'):
                assert page.locator('#tabs').evaluate("""async el => {
                    const img = new Image();
                    img.src = getComputedStyle(el, '::before').backgroundImage.slice(5,-2);
                    await img.decode();
                    const rows = new Set(Array.from(el.querySelectorAll('button'), b=>b.offsetTop));
                    return img.naturalWidth >= 500 && el.scrollWidth <= el.clientWidth+1
                        && rows.size === (innerWidth <= 960 ? 2 : 1);
                }"""), (name, width)
            painted = name in ILLUSTRATED or name == 'Ukiyo-e'
            if painted:
                assert page.locator('html').get_attribute('data-skin') == button.get_attribute('data-plate')
            assert page.locator('#um_dlg .um-body').evaluate(
                'e=>e.scrollHeight<=e.clientHeight+1 && e.scrollWidth<=e.clientWidth+1'), (name, width)
            assert page.locator('html[data-painted]').count() == int(painted), name
            assert page.locator('#theme_bg').is_visible() == (painted or name == 'PS1 CRT'), name
            assert page.locator('#view-painting').is_visible() == painted, name
            assert page.evaluate("""async () => {
                const bg = getComputedStyle(document.querySelector('#theme_bg'), '::before');
                if (document.documentElement.hasAttribute('data-painted')) {
                    const img = new Image();
                    img.src = bg.backgroundImage.slice(5,-2);
                    await img.decode();
                    if (document.documentElement.dataset.skin === 'ukiyoe') {
                        if (img.naturalWidth < 2000 || bg.backgroundSize !== 'contain') return false;
                    } else if (img.naturalWidth < 1300 || bg.backgroundSize !== 'cover') return false;
                    // These two run behind the top bar. The others start under it.
                    const behind = ['nocturne', 'renaissance'].includes(document.documentElement.dataset.skin);
                    const navBottom = behind ? 0 : document.querySelector('#nav').getBoundingClientRect().bottom;
                    if (Math.abs(parseFloat(bg.top) - navBottom) > 3) return false;
                } else if (bg.backgroundImage.includes('url(')) return false;
                const nav = document.querySelector('#nav');
                return nav.scrollWidth <= innerWidth+1
                  && document.querySelector('#trk').clientWidth > 75
                  && document.documentElement.scrollWidth <= innerWidth+1;
            }"""), (name, mode)
    page.locator('#um_dlg [data-set="theme:Ukiyo-e"]').tap()
    for fit, size in [('fill', 'cover'), ('fit', 'contain')]:
        page.locator(f'#um_dlg [data-set="art.ukiyoe:{fit}"]').tap()
        assert page.evaluate("getComputedStyle(theme_bg,'::before').backgroundSize") == size
    renaissance(page)
    page.locator('#um_dlg [data-set="theme:Custom"]').tap()
    assert page.locator('.ren-center-frame, .ren-bottom-index').count() == 0
    assert page.locator('#lib .head h2 em').count() == 0
    assert page.locator('#um_dlg [data-col]').count() == 3
    page.locator('#um_dlg [data-set="theme:Comick"]').tap()
    assert page.locator('html[data-edition]').count() == 0
    assert not page.locator('#theme_bg').is_visible()
    page.locator('#um_dlg [data-set="theme:Vespers"]').tap()
    page.locator('#um_dlg [data-set="art.vespers:off"]').tap()
    assert not page.locator('#theme_bg').is_visible()
    page.locator('#um_dlg [data-set="theme:Ukiyo-e"]').tap()
    assert page.locator('#theme_bg').is_visible()
    page.locator('#um_dlg [data-set="art.ukiyoe:off"]').tap()
    assert not page.locator('#theme_bg').is_visible()
    page.locator('#um_dlg [data-set="theme:Vespers"]').tap()
    assert not page.locator('#theme_bg').is_visible()
    page.locator('#um_dlg [data-set="art.vespers:fill"]').tap()
    page.wait_for_function('navigator.serviceWorker.controller !== null')
    page.context.set_offline(True)
    page.reload()
    page.wait_for_function('ready')
    assert page.locator('html').get_attribute('data-skin') == 'vespers'
    assert page.locator('#theme_bg').is_visible()
    assert page.evaluate("""async () => {
        const image = new Image();
        image.src = getComputedStyle(document.querySelector('#theme_bg'),'::before').backgroundImage.slice(5,-2);
        await image.decode();
        return image.naturalWidth > 1400 && image.src.endsWith('/vespers.webp');
    }""")
    page.locator('#view-painting').tap()
    page.locator('#painting-view:popover-open').wait_for()
    page.locator('#painting-view').tap()
    assert not page.locator('#painting-view').is_visible()
    page.locator('#um_set').tap()
    page.locator('#um_dlg [data-pg=theme]').tap()
    page.locator('#um_dlg [data-set="theme:Ukiyo-e"]').tap()
    assert not page.locator('#theme_bg').is_visible()
    page.evaluate('um_dlg.close()')
    for name in ['Transit', 'Ukiyo-e', 'Apex 07']:
        page.locator('#um_set').tap()
        page.locator('#um_dlg [data-pg=theme]').tap()
        page.locator(f'#um_dlg [data-set="theme:{name}"]').tap()
        page.evaluate('um_dlg.close()')
        for selector in ['[data-t=Reading]', '[data-r]', '[data-t=""]']:
            button = page.locator('#tabs ' + selector)
            button.tap()
            assert button.get_attribute('aria-pressed') == 'true', name
        page.locator('#tabs [data-r]').tap()
    page.locator('#fb').tap()
    assert page.locator('#more').is_visible()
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
