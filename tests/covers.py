"""Title covers stay in the database until something shows them. Disposable profile, synthetic pictures."""
from functools import partial
from http.server import ThreadingHTTPServer
import json
from pathlib import Path
from shutil import which
from threading import Thread

from playwright.sync_api import sync_playwright
from library import Handler

SEED = """async()=>{
    const c=document.createElement('canvas'),x=c.getContext('2d');
    const paint=(w,h,colour)=>{c.width=w;c.height=h;x.fillStyle=colour;x.fillRect(0,0,w,h);
        x.fillStyle='#123';x.fillRect(0,0,w/3,h/3);return c.toDataURL()};
    const showcase=Array.from({length:2},(_,i)=>({id:'s'+i,w:60,h:90}));
    const items=Array.from({length:120},(_,i)=>clean({title:'Title '+String(i).padStart(3,'0'),added:i+1,updated:1000-i,
        kind:TRK.def(),read:1,status:'Reading',cover:'c'+i,gallery:i?'':'g1,g2',
        reviews:i?[]:[{id:'r',t:5,ch:1,text:'Look',art:8,attachments:['r1']}]}));
    await run('readwrite',o=>{
        const put=(k,d)=>o.put({d},'data/users/me/shelf/covers/'+k);
        items.forEach((m,i)=>put('c'+i,paint(60,90,`hsl(${i*3} 70% 60%)`)));
        for(const k of ['g1','g2','r1'])put(k,paint(50,80,'#a33'));
        for(const {id} of showcase)for(const end of ['','t','m','s'])put(id+end,paint(60,90,'#3a3'));
        put('showcase',JSON.stringify(showcase));
        return libraryStore.replace(o,items)
    });
}"""
# Every picture on the page that is near the screen has really drawn.
DRAWN = """s=>{const all=[...document.querySelectorAll(s)];
    return all.length>0&&all.every(i=>i.complete&&i.naturalWidth>0)}"""
TITLE_COVERS = "Object.keys(covers).filter(k=>/^c\\d+$/.test(k)).length"


def check(page, url):
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(url)
    page.wait_for_function('ready')
    page.evaluate(SEED)
    page.reload()
    page.wait_for_function("ready && document.querySelectorAll('#list article img').length===42")

    # Only covers near the screen are read. Showcase pictures load as before.
    page.wait_for_function(DRAWN, arg='#list article:nth-child(-n+5) img')
    assert 0 < page.evaluate(TITLE_COVERS) < 43, page.evaluate(TITLE_COVERS)
    assert page.evaluate("scAll().length===2 && ['','t','m','s'].every(e=>covers['s0'+e]&&covers['s1'+e])")

    # A title on the last page opens with its cover, though nothing had read it yet.
    page.evaluate("location.hash=titleLink(list[0])")
    page.wait_for_function(DRAWN, arg='#page .title-hero .cv img')
    assert 'View all covers (3)' in page.inner_text('#page .all-covers')
    page.locator('#page .all-covers').click()
    page.wait_for_function(DRAWN, arg='#lb .track img')
    assert page.locator('#lb .track img').count() == 3
    page.evaluate("$('#lb').close()")
    # Redrawing an open page must not blink the cover.
    assert page.evaluate("()=>{page();return Promise.resolve().then(()=>!!$('#page .title-hero .cv img').getAttribute('src'))}")
    page.evaluate("open_(0)")
    page.wait_for_function(DRAWN, arg='#prev')
    page.evaluate("$('#dlg').close()")

    page.evaluate("location.hash='data/reviews'")
    page.wait_for_function(DRAWN, arg='.studio-item .review-photos img')
    page.wait_for_function(DRAWN, arg='.studio-item > img')

    # Exports contain every picture, including those never shown.
    with page.expect_download() as download:
        page.evaluate("$('#xj').click()")
    rows = json.loads(Path(download.value.path()).read_text())
    assert len(rows) == 120 and all(r['coverData'].startswith('data:image/') for r in rows)
    assert [k for k, d in rows[0]['galleryData'] if d] == ['g1', 'g2'] and rows[0]['reviewImageData'][0][1]
    backup = page.evaluate('async()=>Object.keys((await FULLBACKUP.build()).covers).length')
    assert backup == 120 + 3 + 9, backup

    # Reading every cover keeps memory bounded, and unsaved pictures are never dropped.
    page.evaluate("location.hash=''")
    kept = page.evaluate("""async()=>{
        const big='data:image/png;base64,'+'A'.repeat(1e6),real=covRef;
        await run('readwrite',o=>{for(let i=0;i<60;i++)o.put({d:big},'data/users/me/shelf/covers/c'+i);return o.get('x')});
        covRef={doc:()=>({set:()=>Promise.reject(Error('full'))})};
        await putCover('cunsaved',big);
        covRef=real;
        for(let i=0;i<120;i++)if(!(await loadCover('c'+i)))return 'missing '+i;
        return [Object.entries(covers).filter(([k])=>!/^s/.test(k)).reduce((n,[,d])=>n+d.length,0),!!covers.cunsaved,!!covers.showcase]
    }""")
    assert kept[0] < 40e6 and kept[1] and kept[2], kept

    # A replaced, added or removed cover shows at once.
    page.evaluate("""async()=>{
        const c=document.createElement('canvas');c.width=40;c.height=60;c.getContext('2d').fillRect(0,0,20,20);
        await putCover('cnew',c.toDataURL());list[119].cover='cnew';save()
    }""")
    page.wait_for_function("""()=>{const i=document.querySelector('img[data-th=cnew]');return !i||i.naturalWidth===40}""")
    assert page.evaluate("hasCover('cnew') && !hasCover('nothing')")
    assert page.evaluate("async()=>(await run('readonly',o=>o.get('data/users/me/shelf/covers/cnew'))).d.startsWith('data:image/png')")
    assert not errors, errors


if __name__ == '__main__':
    handler = partial(Handler, directory=str(Path(__file__).resolve().parents[1]))
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=which('chromium'))
        url = f'http://127.0.0.1:{server.server_port}/'
        context = browser.new_context(service_workers='block', viewport=dict(width=1180, height=820))
        context.set_default_timeout(8000)
        context.route('**/*', lambda r: r.continue_() if r.request.url.startswith((url, 'data:', 'blob:')) else r.abort())
        check(context.new_page(), url)
        browser.close()
        server.shutdown()
