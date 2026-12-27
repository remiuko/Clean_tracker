"""Run with python tests/library.py after installing Playwright and Chromium."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from shutil import which
from threading import Thread

from playwright.sync_api import sync_playwright


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def exercise(page):
    ev = page.evaluate

    def reload():
        page.reload()
        page.wait_for_function("ready && list.length===80")
        page.wait_for_timeout(350)  # allow reading log and undo initialisation

    def saved():
        page.wait_for_function("!writing")
        assert ev("!SYNC.pe")

    # Simulate an installation from before incremental saves.
    ev("""async () => {
        const items=Array.from({length:80},(_,i)=>clean({
            kind:TRK.def(),title:'Title '+i,read:i,cover:'sample',
            status:i%2?'Reading':'Completed'
        }));
        await run('readwrite',s=>{
            s.put({d:document.createElement('canvas').toDataURL()},'data/users/me/shelf/covers/sample');
            return s.put({items},'data/users/me/shelf')
        })
    }""")
    reload()
    first = page.locator('#list article[data-open="1"]')
    first.scroll_into_view_if_needed()
    page.wait_for_function("""() => {
        const images=[...document.querySelectorAll('#list img')];
        return images.some(i=>!i.hasAttribute('src')) && images.some(i=>i.naturalWidth)
    }""")
    first.evaluate("""card=>{
        window.originalImage=card.querySelector('img');
        card.querySelector('[data-k=plus]').click()
    }""")
    saved()
    assert first.evaluate("card=>card.querySelector('img')===originalImage")
    assert ev("list[1].read==2")
    # First write upgrades the old document. Subsequent edits only update a slot.
    ev("list[1].read=3;save()")
    saved()
    assert ev("async()=> (await run('readonly',s=>s.get('data/users/me/shelf/edits/1'))).item.read==3")
    ev("so='title';tab='Reading';selOn=true;draw()")
    assert page.locator("#list article").count() == 40
    assert first.locator(".nx-q").is_hidden()
    ev("tab='';selOn=false;view='rows';draw()")
    assert page.locator("#list article.row").count() == 80
    ev("for(let i=0;i<12;i++){list[i%3].read++;save()}")
    saved()
    reload()
    assert ev("list.slice(0,3).map(m=>+m.read)") == [4, 7, 6]
    ev("list.pop();save()")
    saved()
    ev("document.querySelector('#ud [data-ud=\"1\"]').click()")
    saved()
    assert ev("list.length===80")
    ev("list[1].read=42;save()")
    saved()
    ev("async()=>{window.backup=await FULLBACKUP.build()}")
    ev("list[1].read=50;save()")
    saved()
    ev("async()=>FULLBACKUP.restore(backup)")
    # A stale writer cannot overwrite the restored version.
    ev("list[1].read=55;save()")
    page.wait_for_function("!writing && SYNC.pe")
    reload()
    assert ev("list[1].read==42 && !!covers.sample")


if __name__ == "__main__":
    handler = partial(Handler, directory=str(Path(__file__).resolve().parents[1]))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        url = f"http://127.0.0.1:{server.server_port}/"
        browser = pw.chromium.launch(executable_path=which("chromium"))
        page = browser.new_page(service_workers="block")
        page.set_default_timeout(6000)
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.route("**/*", lambda r: r.continue_() if r.request.url.startswith(url) else r.abort())
        page.goto(url)
        page.wait_for_function("ready")
        exercise(page)
        assert not errors, errors
        browser.close()
        server.shutdown()
