"""Exercise a Pages-style subpath, cache upgrade, and offline data reload."""
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
import re
from shutil import which
from threading import Thread
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

from library import Handler


ROOT = Path(__file__).resolve().parents[1]
PREFIX = '/pages/demo/'
VERSION = re.compile(rb"const VER='([^']+)';")


class PagesHandler(Handler):
    upgraded = False

    def translate_path(self, path):
        pathname = urlsplit(path).path
        if not pathname.startswith(PREFIX):
            return str(ROOT / '__outside_pages_prefix__')
        return super().translate_path('/' + pathname[len(PREFIX):])

    def do_GET(self):
        if not urlsplit(self.path).path.startswith(PREFIX):
            self.send_error(404)
            return
        if urlsplit(self.path).path == PREFIX + 'sw.js' and self.upgraded:
            source = (ROOT / 'sw.js').read_bytes()
            match = VERSION.search(source)
            assert match
            updated = match.group(1) + b'-offline-test'
            source = source[:match.start(1)] + updated + source[match.end(1):]
            self.send_response(200)
            self.send_header('Content-Type', 'text/javascript; charset=utf-8')
            self.send_header('Content-Length', str(len(source)))
            self.end_headers()
            self.wfile.write(source)
            return
        super().do_GET()


def startup_asset_audit():
    html = (ROOT / 'index.html').read_text()
    sw = (ROOT / 'sw.js').read_text()
    block = re.search(r'const SHELL=\[(.*?)\];', sw, re.S)
    assert block, 'Could not find the service-worker shell'
    shell = {urlsplit(path).path.removeprefix('./') + '?' + urlsplit(path).query
             if urlsplit(path).query else urlsplit(path).path.removeprefix('./')
             for path in re.findall(r"'([^']+)'", block.group(1))}
    startup = re.findall(r'<script\b[^>]*\bsrc="([^"]+)"', html)
    startup += re.findall(r'<link\b(?=[^>]*\brel="stylesheet")[^>]*\bhref="([^"]+)"', html)
    local = [url for url in startup if not urlsplit(url).scheme and not url.startswith('//')]
    missing = []
    for url in local:
        parsed = urlsplit(url)
        path = parsed.path.removeprefix('./')
        key = path + ('?' + parsed.query if parsed.query else '')
        if key not in shell:
            missing.append(f'{url} (absent or stale in SHELL)')
        if not (ROOT / path).is_file():
            missing.append(f'{url} (file missing)')
    assert not missing, 'Invalid versioned startup assets: ' + ', '.join(missing)
    return len(local)


def check(page, base_url):
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.goto(base_url + PREFIX)
    page.wait_for_function('ready && navigator.serviceWorker.controller')
    old_cache = page.evaluate("""async()=>{
        const keys=(await caches.keys()).filter(key=>key.startsWith('clean-shelf-'));
        if(keys.length!==1)throw new Error('Expected one active app cache: '+keys);
        return keys[0];
    }""")
    saved = page.evaluate("""async()=>{
        const titles=Array.from({length:164},(_,i)=>clean({
            title:i===163?'Upgrade sentinel':'Synthetic title '+i,
            kind:TRK.def(),added:i+1,status:i%2?'Reading':'Completed',read:i
        }));
        await run('readwrite',store=>libraryStore.replace(store,titles));
        return titles.length;
    }""")
    assert saved == 164
    page.wait_for_function("!writing")

    missing = page.evaluate("""async()=>{
        const key=(await caches.keys()).find(name=>name.startsWith('clean-shelf-'));
        const cached=new Set((await (await caches.open(key)).keys()).map(request=>request.url));
        return [...document.querySelectorAll('script[src],link[rel=stylesheet][href]')]
            .map(element=>new URL(element.src||element.href))
            .filter(url=>url.origin===location.origin && !cached.has(url.href))
            .map(url=>url.pathname+url.search);
    }""")
    assert not missing, f'Subpath startup assets absent or stale in cache: {missing}'

    PagesHandler.upgraded = True
    page.evaluate("""async()=>{
        const registration=await navigator.serviceWorker.getRegistration();
        window.previousWorker=navigator.serviceWorker.controller;
        await registration.update();
    }""")
    page.wait_for_function("""async old=>{
        const keys=await caches.keys();
        return !keys.includes(old) && keys.includes(old+'-offline-test') &&
            navigator.serviceWorker.controller !== window.previousWorker &&
            navigator.serviceWorker.controller?.state === 'activated';
    }""", arg=old_cache, timeout=30000)
    upgraded_cache = old_cache + '-offline-test'
    keys = page.evaluate("caches.keys()")
    assert upgraded_cache in keys, keys

    page.context.set_offline(True)
    response = page.reload()
    assert response and response.from_service_worker
    page.wait_for_function("""()=>ready && list.length===164 &&
        list.some(title=>title.title==='Upgrade sentinel')""", timeout=20000)
    assert page.evaluate("""async()=>{
        const record=await libraryStore.read();
        return list.length===164 && list.at(-1).title==='Upgrade sentinel' &&
            record.items?.length===164;
    }""")
    assert upgraded_cache in page.evaluate("caches.keys()")
    assert not errors, errors
    print(f'Pages subpath upgrade: {old_cache} -> {upgraded_cache}; offline reload retained 164 synthetic titles.')


if __name__ == '__main__':
    checked = startup_asset_audit()
    print(f'Startup asset audit: {checked} local script/style URLs match SHELL versions and files.')
    handler = partial(PagesHandler, directory=str(ROOT))
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=which('chromium'), args=[
            '--no-proxy-server', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'])
        context = browser.new_context(service_workers='allow')
        page = context.new_page()
        page.set_default_timeout(15000)
        check(page, f'http://127.0.0.1:{server.server_port}')
        context.close()
        browser.close()
        server.shutdown()
