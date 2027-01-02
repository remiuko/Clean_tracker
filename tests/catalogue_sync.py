"""Sync button: what it asks for, what it changes, and what it keeps when a service fails."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from shutil import which
from threading import Thread

from playwright.sync_api import sync_playwright

PNG = bytes.fromhex('89504e470d0a1a0a0000000d4948445200000001000000010804000000b51c0c02'
                    '0000000b4944415478da6364f80f00010501012718e3660000000049454e44ae426082')
CORS = {'Access-Control-Allow-Origin': '*'}


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


class Services:
    """Stand-ins for AniList, MangaBaka, the chapter service and the cover host."""
    def __init__(self, page):
        self.queries, self.matches, self.chapters, self.covers = [], [], [], 0
        self.down, self.busy = set(), False
        page.route('https://graphql.anilist.co/**', self.anilist)
        page.route('https://api.mangabaka.org/**', self.mangabaka)
        page.route('https://cleantracker-fu-*/**', self.chapter)
        page.route('https://covers.test/**', self.cover)

    def anilist(self, route):
        if 'anilist' in self.down:
            return route.abort()
        body = route.request.post_data_json
        self.queries.append(body)
        full = 'description' in body['query']
        media = []
        for i in body['variables']['ids']:
            x = dict(id=i, status='FINISHED' if i == 3 else 'RELEASING', chapters=90 if i == 3 else None,
                     format='NOVEL' if i == 4 else 'MANGA', countryOfOrigin='KR')
            if full:
                x.update(genres=['Action'], description='About ' + str(i),
                         coverImage={'large': f'https://covers.test/{i}.png'})
            media.append(x)
        route.fulfill(json={'data': {'Page': {'media': media}}})

    def mangabaka(self, route):
        if 'mangabaka' in self.down:
            return route.fulfill(status=429, headers=CORS)
        al = int(route.request.url.rsplit('/', 1)[1])
        self.matches.append(al)
        if al == 5:
            return route.fulfill(status=404, headers=CORS, json={})
        route.fulfill(headers=CORS, json={'data': {'series': [{'source': {'manga_updates': {'id': f'abc{al}'}}}]}})

    def chapter(self, route):
        if 'chapters' in self.down:
            return route.fulfill(status=500, headers=CORS)
        ids = route.request.url.split('ids=')[1].split(',')
        self.chapters += ids
        hit = lambda n: {'chapter': n, 'date': '2027-01-01', 'group': 'Test'}
        route.fulfill(headers=CORS, json={'failed': [], 'chapters': {
            i: {'official': None, 'any': hit(50)} for i in ids}})

    def cover(self, route):
        if 'covers' in self.down:
            return route.abort()
        self.covers += 1
        route.fulfill(headers=CORS, content_type='image/png', body=PNG)


def seed(page):
    page.evaluate("""()=>{
        localStorage.removeItem(KEY+'.chapter-ids');
        list=[1,2,3,4,5].map(al=>clean({title:'Title '+al,al,kind:TRK.def(),status:al===2?'Reading':'Backlog',
            read:10,latest:al===2?60:20,score:7,added:al,updated:1,
            desc:al===1?'My own words':'',genre:al===1?'Drama':''}));
        save()
    }""")
    page.wait_for_function('!writing&&!pending')


def sync(page):
    page.locator('#sync_b').click()
    page.wait_for_function('!SYNC.al&&!writing&&!pending', timeout=30000)
    return page.locator('#note').inner_text()


def fills_gaps(page, web):
    seed(page)
    note = sync(page)
    assert page.evaluate('list.map(m=>+m.latest)') == [50, 60, 90, 20, 20], 'never lowered, English only when ongoing'
    assert page.evaluate('list.map(m=>m.desc)') == ['My own words', 'About 2', 'About 3', 'About 4', 'About 5']
    assert page.evaluate('list[0].genre') == 'Drama'
    assert page.evaluate('list.every(m=>hasCover(m.cover))') and web.covers == 5
    assert page.evaluate('list.every(m=>m.read===10)')
    assert sorted(web.matches) == [1, 2, 5] and web.matches[0] == 2, 'the title being read goes first'
    assert page.locator('#note a').count() == 2 and 'MangaUpdates' in note, note


def second_run_is_light(page, web):
    web.queries.clear(); web.matches.clear(); web.covers = 0
    note = sync(page)
    assert len(web.queries) == 1 and 'description' not in web.queries[0]['query']
    assert not web.matches and not web.covers
    assert 'already up to date' in note, note


def survives_failures(page, web):
    seed(page)
    web.down = {'chapters', 'covers'}
    note = sync(page)
    assert page.evaluate('list[1].desc') == 'About 2', 'details are kept'
    assert page.evaluate('list.map(m=>+m.latest)') == [20, 60, 90, 20, 20]
    assert 'English chapters couldn’t be checked' in note and 'couldn’t be downloaded' in note, note
    web.down = {'mangabaka'}
    sync(page)
    assert page.evaluate("localStorage.getItem(KEY+'.chapter-ids')") is not None
    web.down = {'anilist'}
    before = page.evaluate('JSON.stringify(list)')
    assert 'Couldn’t reach AniList' in sync(page)
    assert page.evaluate('JSON.stringify(list)') == before and page.evaluate('SYNC.ae')
    web.down = set()
    sync(page)
    page.reload()
    page.wait_for_function('ready&&list.length===5')
    assert page.evaluate('+list[0].latest') == 50 and page.evaluate('list.every(m=>hasCover(m.cover))')


if __name__ == '__main__':
    handler = partial(Handler, directory=str(Path(__file__).resolve().parents[1]))
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        url = f'http://127.0.0.1:{server.server_port}/'
        browser = pw.chromium.launch(executable_path=which('chromium'))
        page = browser.new_page(service_workers='block')
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.route('**/*', lambda r: r.continue_() if r.request.url.startswith(url) else r.abort())
        web = Services(page)
        page.goto(url)
        page.wait_for_function('ready')
        fills_gaps(page, web)
        second_run_is_light(page, web)
        survives_failures(page, web)
        assert not errors, errors
        browser.close()
        server.shutdown()
    print('catalogue sync: ok')
