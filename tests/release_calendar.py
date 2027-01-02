"""Release calendar: filled by the sync button, and never changes the library."""
from functools import partial
from http.server import ThreadingHTTPServer
import os
from pathlib import Path
from shutil import which
from threading import Thread

from playwright.sync_api import sync_playwright
from catalogue_sync import CORS, Handler, Services

SHOTS = os.environ.get('SHOTS')


class Dated(Services):
    def chapter(self, route):
        ids = route.request.url.split('ids=')[1].split(',')
        if 'chapters' in self.down:
            return route.fulfill(status=500, headers=CORS)
        days = [{'date': '2026-12-30', 'from': 49, 'chapter': 49}, {'date': '2027-01-01', 'from': 50, 'chapter': 52}]
        route.fulfill(headers=CORS, json={'failed': [], 'chapters': {
            i: {'official': None, 'any': {'chapter': 52, 'date': '2027-01-01', 'group': 'T'},
                **({} if i == 'abc6' else {'recent': days})} for i in ids}})


def check(page, web):
    page.evaluate("""()=>{
        replaceLibrary([1,2,6,7,8].map(al=>clean({title:'Title '+al+(al===2?' <b>with a long name</b>':''),al,kind:TRK.def(),
            status:al===7?'Backlog':'Reading',read:al===1?52:49,latest:49})).concat(clean({title:'No link',kind:TRK.def(),status:'Reading'})));
        save(); location.hash='data/calendar'
    }""")
    page.locator('#calendar .rc-empty').wait_for()
    assert 'January 2027' in page.locator('#calendar h2').inner_text()
    page.locator('#calendar [data-check]').click()
    page.wait_for_function('!SYNC.al&&!writing&&!pending')
    new_year = page.locator('#calendar [data-day="2027-01-01"]')
    page.locator('#calendar .rc-day.has').first.wait_for()
    assert '4 titles' in new_year.get_attribute('aria-label')
    assert new_year.get_attribute('aria-pressed') == 'true', 'opens on the newest release'
    rows = page.locator('#calendar .rc-list li')
    assert rows.count() == 4 and 'Title 1' in rows.last.inner_text() and 'Read' in rows.last.inner_text()
    assert 'Chapters 50–52' in rows.first.inner_text() and 'chapter 49' in rows.first.inner_text()
    assert 'Title 7' not in page.locator('#calendar').inner_text(), 'only titles being read'
    assert page.locator('#calendar b b').count() == 0, 'titles are text'
    assert 'no AniList link' in page.locator('#calendar .rc-foot').inner_text()

    before = page.evaluate('JSON.stringify(list)')
    assert 'releases' not in before and '2027-01-01' not in before, 'nothing is added to titles'
    page.locator('#calendar [data-by="-1"]').click()
    assert 'December 2026' in page.locator('#calendar h2').inner_text()
    assert page.locator('#calendar [data-by="-1"]').is_disabled()
    assert page.locator('#calendar [aria-pressed=true]').get_attribute('data-day') == '2026-12-30'
    page.locator('#calendar [data-by="1"]').click()
    new_year.click()

    # A failed check keeps the dates, and they survive a reload.
    web.down = {'chapters'}
    page.locator('#calendar [data-check]').click()
    page.wait_for_function('!SYNC.al')
    page.reload()
    page.locator('#calendar .rc-day.has').first.wait_for()
    assert page.evaluate('JSON.stringify(list)') == before

    for width, height in ((1440, 900), (1024, 1366), (820, 1180), (390, 844)):
        page.set_viewport_size({'width': width, 'height': height})
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'), width
        assert page.evaluate("[...document.querySelectorAll('#calendar .rc-day')].every(d=>d.scrollWidth<=d.clientWidth+1)"), width
        if SHOTS:
            page.locator('#calendar [data-day="2027-01-01"]').click()
            page.screenshot(path=f'{SHOTS}/calendar-{width}.png')
    page.locator('#calendar [data-day="2027-01-01"]').click()
    page.locator('#calendar .rc-list a').first.click()
    page.wait_for_function('onTitlePage()')


if __name__ == '__main__':
    handler = partial(Handler, directory=str(Path(__file__).resolve().parents[1]))
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        url = f'http://127.0.0.1:{server.server_port}/'
        browser = pw.chromium.launch(executable_path=which('chromium'))
        page = browser.new_page(service_workers='block', viewport={'width': 1180, 'height': 820}, locale='en-GB')
        page.set_default_timeout(10000)
        page.clock.set_system_time('2027-01-02T12:00:00')
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.route('**/*', lambda r: r.continue_() if r.request.url.startswith(url) else r.abort())
        web = Dated(page)
        page.goto(url)
        page.wait_for_function('ready')
        check(page, web)
        assert not errors, errors
        browser.close()
        server.shutdown()
    print('calendar: ok')
