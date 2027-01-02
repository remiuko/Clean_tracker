"""Every edit goes through one save that announces itself, in a disposable profile."""
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
import re
from shutil import which
from threading import Thread

from playwright.sync_api import sync_playwright
from library import Handler

ROOT = Path(__file__).resolve().parents[1]


def check(page, url):
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    # Features listen for changes. None may replace the shared functions.
    for script in sorted(p for p in (ROOT / 'js').rglob('*.js') if 'vendor' not in p.parts):
        text = re.sub(r'/\*.*?\*/', '', script.read_text(), flags=re.S)
        found = re.search(r'(?<![\w.$-])(save|draw|page|insights|syncUI)=(function|\()', text)
        assert not found or re.search(r'(const|let|var) [^;\n]*' + re.escape(found[0]), text), (script.name, found[0])

    page.goto(url)
    page.wait_for_function('ready')
    page.evaluate("""async()=>{
        list=Array.from({length:3},(_,i)=>clean({title:'Book '+i,added:i+1,kind:TRK.def(),read:5,status:'Reading'}));
        save();
        await new Promise(r=>setTimeout(r,200));
        window.seen=[];
        for(const name of ['shelf-change','shelf-draw','shelf-page'])
            addEventListener(name,e=>seen.push(name+(e.detail?.rows?':'+e.detail.rows.length:'')));
    }""")
    before = page.evaluate("[+localStorage.getItem('shelf.bk.chg'),Object.values(JSON.parse(localStorage.getItem('shelf.log')||'{}')).reduce((a,b)=>a+b,0)]")

    # One edit: one change, one draw, in that order.
    page.evaluate("list[0].read=8;save()")
    assert page.evaluate("seen") == ['shelf-change:3', 'shelf-page', 'shelf-draw']
    after = page.evaluate("[+localStorage.getItem('shelf.bk.chg'),Object.values(JSON.parse(localStorage.getItem('shelf.log'))).reduce((a,b)=>a+b,0)]")
    assert after == [before[0] + 1, before[1] + 3], (before, after)

    # A broken listener cannot stop an edit from being saved or shown.
    page.evaluate("""()=>{addEventListener('shelf-change',()=>{throw Error('listener')},{once:true});
        list[1].title='Renamed';save()}""")
    page.wait_for_function("document.querySelector('#list').innerText.includes('Renamed')")
    page.wait_for_function("async()=>(await libraryStore.read()).items[1].title==='Renamed'")
    assert [e for e in errors if 'listener' not in e] == [], errors
    errors.clear()

    # Deleting offers undo. Drawing alone is not a change.
    page.evaluate("seen.length=0;draw()")
    assert not any('change' in s for s in page.evaluate('seen'))
    page.evaluate("list.splice(2,1);save()")
    page.wait_for_selector('#ud [data-ud="1"]')
    page.locator('#ud [data-ud="1"]').click()
    page.wait_for_function('list.length===3')

    # The list changes in one place. Selected titles stay selected, and a removed title's page closes.
    page.evaluate("()=>{$('#sel_b').click();sel.add(2);draw()}")
    picked = page.evaluate("list[2].title")
    page.evaluate("()=>{addTitle(clean({title:'First',added:9,kind:TRK.def()}),0);save()}")
    assert page.evaluate("[...sel].map(i=>list[i].title)") == [picked]
    page.evaluate("()=>{removeTitles([1]);save()}")
    assert page.evaluate("[...sel].map(i=>list[i].title)") == [picked]
    page.evaluate("reorderTo([2,1,0])")
    assert page.evaluate("[...sel].map(i=>list[i].title)") == [picked]
    assert page.evaluate("()=>{const m=list[0];replaceTitle(0,clean({...m,read:99}));return list[0].read}") == 99
    page.evaluate("()=>{$('#sel_b').click();location.hash=titleLink(list[0])}")
    page.wait_for_function("!$('#page').hidden")
    page.evaluate("()=>{removeTitles([0]);save()}")
    page.wait_for_function("!location.hash&&$('#page').hidden")

    # A failed write leaves the list as it was.
    assert page.evaluate("""async()=>{const real=ref,before=list;ref={write:()=>Promise.reject(Error('full'))};
        let failed;try{await storeLibrary([])}catch(e){failed=true}ref=real;return failed&&list===before}""")

    # Nothing is announced before the library has loaded.
    page.evaluate("seen.length=0;ready=false;save();ready=true")
    assert page.evaluate('seen') == []
    assert not errors, errors


if __name__ == '__main__':
    with ThreadingHTTPServer(('127.0.0.1', 0), partial(Handler, directory=str(ROOT))) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=which('chromium'))
        url = f'http://127.0.0.1:{server.server_port}/'
        context = browser.new_context(service_workers='block', viewport=dict(width=1180, height=820))
        context.set_default_timeout(8000)
        context.route('**/*', lambda r: r.continue_() if r.request.url.startswith((url, 'data:', 'blob:')) else r.abort())
        check(context.new_page(), url)
        browser.close()
        server.shutdown()
