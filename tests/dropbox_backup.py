"""Back up to a pretend Dropbox and restore on a second device. The real service is never contacted."""
from base64 import urlsafe_b64encode
from functools import partial
from hashlib import sha256
from http.server import ThreadingHTTPServer
from pathlib import Path
from shutil import which
from threading import Thread
from urllib.parse import parse_qs, urlparse
import json
import re

from playwright.sync_api import sync_playwright
from library import Handler

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'js/screens/data/dropbox.js'
HEADERS = {'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*',
           'Access-Control-Expose-Headers': '*'}


class Dropbox:
    """Keeps files the way the app folder does, and can be told to fail."""

    def __init__(self):
        self.files, self.calls, self.token, self.challenge = {}, [], 'first', None
        self.busy = 0          # answer this many uploads with "too many writes"
        self.revoked = False
        self.page = 2          # files per listing page, to exercise paging
        self.revs, self.saves, self.before_upload = {}, 0, None

    def answer(self, route, body, status=200, **headers):
        text = body if isinstance(body, (str, bytes)) else json.dumps(body)
        route.fulfill(status=status, body=text, headers={**HEADERS, **headers})

    def save(self, path, body):
        self.saves += 1
        self.files[path], self.revs[path] = body, f'{self.saves:09x}'

    def handle(self, route):
        request, url = route.request, urlparse(route.request.url)
        if request.method == 'OPTIONS':
            return self.answer(route, '')
        name = url.path.removeprefix('/2/files/').removeprefix('/')
        self.calls.append(name)
        if name == 'oauth2/token':
            form = {k: v[0] for k, v in parse_qs(request.post_data).items()}
            assert form['client_id'] == 'testkey' and 'client_secret' not in form
            if form['grant_type'] == 'authorization_code':
                made = urlsafe_b64encode(sha256(form['code_verifier'].encode()).digest()).decode().rstrip('=')
                if form['code'] != 'good' or made != self.challenge:
                    return self.answer(route, {'error': 'invalid_grant'}, 400)
                return self.answer(route, {'access_token': self.token, 'refresh_token': 'keep', 'expires_in': 14400})
            if self.revoked or form['refresh_token'] != 'keep':
                return self.answer(route, {'error': 'invalid_grant'}, 400)
            return self.answer(route, {'access_token': self.token, 'expires_in': 14400})
        if request.headers.get('authorization') != 'Bearer ' + self.token:
            return self.answer(route, {'error_summary': 'expired_access_token/'}, 401)
        if name in ('upload', 'download'):
            arg = json.loads(request.headers['dropbox-api-arg'])
            path = arg['path']
            if name == 'download':
                path = next((p for p, rev in self.revs.items() if 'rev:' + rev == path), path)
                if path not in self.files:
                    return self.answer(route, {'error_summary': 'path/not_found/'}, 409)
                return self.answer(route, self.files[path])
            if self.busy:
                self.busy -= 1
                return self.answer(route, {'error_summary': 'too_many_write_operations/'}, 429, **{'Retry-After': '0'})
            if self.before_upload and path.startswith('/sync/library'):
                run, self.before_upload = self.before_upload, None
                run()
            # As documented: "update" with an old rev, or a strict "add" over a file, is a conflict. Nothing is written.
            mode = arg['mode']
            if isinstance(mode, dict) and self.revs.get(path) != mode['update'] or mode == 'add' and path in self.files:
                return self.answer(route, {'error_summary': 'path/conflict/file/...'}, 409)
            self.save(path, request.post_data_buffer)
            return self.answer(route, {'path_display': path, 'rev': self.revs[path]})
        body = request.post_data_json
        if name == 'get_metadata':
            if body['path'] not in self.files:
                return self.answer(route, {'error_summary': 'path/not_found/'}, 409)
            return self.answer(route, {'.tag': 'file', 'rev': self.revs[body['path']]})
        if name == 'delete_v2':
            self.files.pop(body['path'])
            return self.answer(route, {})
        start = int(body['cursor'].split('|')[1]) if name.endswith('continue') else 0
        folder = body['cursor'].split('|')[0] if name.endswith('continue') else body['path']
        found = sorted(p for p in self.files if p.startswith(folder + '/'))
        if not found:
            return self.answer(route, {'error_summary': 'path/not_found/'}, 409)
        entries = [{'.tag': 'file', 'name': p.split('/')[-1], 'path_lower': p, 'size': len(self.files[p])}
                   for p in found[start:start + self.page]]
        self.answer(route, {'entries': entries, 'cursor': f'{folder}|{start + self.page}',
                            'has_more': start + self.page < len(found)})

    def libraries(self):
        return [p for p in sorted(self.files) if p.startswith('/backups/')]

    def pictures(self):
        return [p for p in self.files if p.startswith('/pictures/')]


def device(browser, url, dropbox, key='testkey'):
    context = browser.new_context(service_workers='block', viewport={'width': 1180, 'height': 820})
    page = context.new_page()
    page.errors = []
    page.set_default_timeout(8000)
    page.on('pageerror', lambda e: page.errors.append(str(e)))
    page.route('**/*', lambda r: r.continue_() if r.request.url.startswith(url) else r.abort())
    source, found = re.subn(r"const APP_KEY='\w*';", f"const APP_KEY='{key}';", SOURCE.read_text())
    assert found == 1
    page.route('**/data/dropbox.js*', lambda r: r.fulfill(body=source, content_type='text/javascript'))
    page.route('https://*.dropboxapi.com/**', dropbox.handle)
    page.route('https://api.dropbox.com/**', dropbox.handle)
    page.goto(url)
    page.wait_for_function('ready && !!window.FULLBACKUP')
    return page


def connect(page, dropbox, code='good'):
    page.evaluate("DROPBOX.open()")
    if page.locator('#dbx_dlg [data-dbx="start"]').count():   # after a wrong code the link is still there
        page.locator('#dbx_dlg [data-dbx="start"]').click()
    link = parse_qs(urlparse(page.locator('#dbx_dlg a[target="_blank"]').get_attribute('href')).query)
    assert link['client_id'] == ['testkey'] and link['token_access_type'] == ['offline']
    assert link['code_challenge_method'] == ['S256'] and link['response_type'] == ['code']
    dropbox.challenge = link['code_challenge'][0]
    page.locator('#dbx_code').fill(code)
    page.locator('#dbx_dlg [data-dbx="finish"]').click()


def backup(page):
    page.evaluate("async()=>{await DROPBOX.backup({manual:true})}")


def fill(page, count):
    page.evaluate("""async n=>{
        const art=i=>{const c=document.createElement('canvas');c.width=c.height=8;const x=c.getContext('2d');x.fillStyle='hsl('+i*40+' 90% 50%)';x.fillRect(0,0,8,8);return c.toDataURL()};
        const items=[];
        for(let i=0;i<n;i++){await putCover('pic'+i,art(i%4));items.push(clean({title:'Title '+i,read:i,cover:'pic'+i,reviews:[{id:'r'+i,text:'Kept '+i,story:8,t:5}]}))}
        replaceLibrary(items);save();
        localStorage.setItem('shelf.ui.name','Wren');
    }""", count)
    page.wait_for_function('!pending&&!writing')


def check(browser, url):
    dropbox = Dropbox()

    # Nothing shows without an app key.
    page = device(browser, url, dropbox, key='')
    assert page.evaluate("!window.DROPBOX")
    page.locator('#um_set').click()
    assert page.locator('#um_dlg [data-dropbox]').count() == 0
    page.context.close()

    page = device(browser, url, dropbox)
    fill(page, 6)
    page.locator('#um_set').click()
    page.locator('#um_dlg [data-dropbox]').click()
    page.locator('#dbx_dlg[open]').wait_for()

    # A wrong code is explained and leaves the device unconnected.
    connect(page, dropbox, 'bad')
    page.locator('#dbx_dlg [role="status"]', has_text='didn’t accept').wait_for()
    assert not page.evaluate('DROPBOX.connected()')

    # Connecting backs up straight away. Equal pictures are stored once.
    connect(page, dropbox)
    page.locator('#dbx_dlg [role="status"]', has_text='Backed up').wait_for()
    assert len(dropbox.libraries()) == 1 and len(dropbox.pictures()) == 4
    saved = json.loads(dropbox.files[dropbox.libraries()[0]])
    assert len(saved['library']) == 6 and len(saved['pictures']) == 6 and saved['covers'] == {}
    everything = b''.join(dropbox.files.values())
    assert b'keep' not in everything and b'first' not in everything, 'sign-in details were uploaded'
    assert 'keep' not in json.dumps(page.evaluate('FULLBACKUP.build()')), 'sign-in details were in a backup file'

    # The next copy sends only the library, renews an expired sign-in and waits when Dropbox is busy.
    dropbox.token, dropbox.busy, before = 'second', 2, dropbox.calls.count('upload')
    page.evaluate("list[0].read=99;save()")
    page.wait_for_function('!pending&&!writing')
    backup(page)
    assert dropbox.calls.count('upload') - before == 3, 'expected two busy answers and one upload'
    assert len(dropbox.libraries()) == 2 and len(dropbox.pictures()) == 4

    # Nothing changed, so an automatic run adds no copy.
    page.evaluate("DROPBOX.backup()")
    assert len(dropbox.libraries()) == 2

    # An empty or much smaller library never goes up by itself, and a person has to agree.
    kept = page.evaluate("()=>{const all=structuredClone(list);window.kept=all;removeTitles(list.keys().filter(i=>i>0));save();return all.length}")
    assert kept == 6
    page.wait_for_function('!pending&&!writing')
    page.evaluate("DROPBOX.backup()")
    assert len(dropbox.libraries()) == 2
    page.once('dialog', lambda d: d.dismiss())
    backup(page)
    assert len(dropbox.libraries()) == 2
    page.evaluate("removeTitles(list.keys());save()")
    page.wait_for_function('!pending&&!writing')
    backup(page)
    assert len(dropbox.libraries()) == 2
    page.evaluate("replaceLibrary(kept);save()")
    page.wait_for_function('!pending&&!writing')

    # Only the newest copies stay. Pictures are never deleted.
    newest = dropbox.libraries()[-1]
    for day in range(1, 32):
        dropbox.files[f'/backups/2026-01-{day:02}t00-00-00.json'] = dropbox.files[newest]
    page.evaluate("list[0].read=100;save()")
    page.wait_for_function('!pending&&!writing')
    backup(page)
    assert len(dropbox.libraries()) == 30 and newest in dropbox.libraries() and len(dropbox.pictures()) == 4

    # A revoked sign-in asks for a new one and keeps the library.
    dropbox.token, dropbox.revoked = 'third', True
    page.evaluate("list[0].read=101;save()")
    page.wait_for_function('!pending&&!writing')
    backup(page)
    assert not page.evaluate('DROPBOX.connected()') and page.evaluate('list.length') == 6
    dropbox.revoked = False
    assert page.errors == [], page.errors
    page.context.close()

    # A second device restores it all. A damaged picture is reported, and the rest still comes back.
    other = device(browser, url, dropbox)
    fill(other, 1)
    other.evaluate("localStorage.setItem('shelf.ui.name','Other')")
    lost = sorted(dropbox.pictures())[0]
    dropbox.files[lost] = b'data:image/png;base64,broken'
    connect(other, dropbox)
    other.locator('#dbx_dlg [data-restore]').nth(1).wait_for()
    asked = []
    other.on('dialog', lambda d: (asked.append(d.message), d.accept()))
    with other.expect_navigation():
        other.locator('#dbx_dlg [data-restore]', has_text='6 titles').first.click()
    other.wait_for_function('ready && list.length===6')
    assert 'missing' in asked[0]
    result = other.evaluate('FULLBACKUP.build()')
    assert {m['title'] for m in result['library']} == {f'Title {i}' for i in range(6)}
    assert result['library'][0]['reviews'][0]['text'].startswith('Kept')
    assert result['local']['shelf.ui.name'] == 'Wren'
    assert other.evaluate('DROPBOX.connected()'), 'restoring signed this device out'
    whole = [k for k, h in saved['pictures'].items() if f'/pictures/{h}.txt' != lost]
    assert all(result['covers'][k].startswith('data:image/png') for k in whole)
    other.context.close()


if __name__ == '__main__':
    with ThreadingHTTPServer(('127.0.0.1', 0), partial(Handler, directory=str(ROOT))) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        path = which('chromium')
        browser = pw.chromium.launch(**({'executable_path': path} if path else {}))
        check(browser, f'http://127.0.0.1:{server.server_port}/')
        browser.close()
        server.shutdown()
