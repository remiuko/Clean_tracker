"""Upgrade a library saved before titles had permanent IDs, in a disposable profile."""
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from shutil import which
from threading import Thread

from playwright.sync_api import sync_playwright
from library import Handler
from two_tabs import IDLE, tab

SEED = """async()=>{
    const score={art:7,story:7,characters:7,world:7},best={art:9,story:9,characters:9,world:9};
    // Two titles share a creation time, as older bulk imports did. One has no date at all.
    const items=[['One',1],['Two',2],['Twin A',3],['Twin B',3],['Undated',''],['Six',6]]
        .map(([title,added])=>clean({title,added,kind:TRK.def(),read:4,cover:'pic',...score,
            reviews:[{id:'r',t:5,ch:4,text:'Kept',...score}]}));
    items.forEach(m=>{delete m.id});
    await run('readwrite',o=>{
        o.put({d:document.createElement('canvas').toDataURL()},'data/users/me/shelf/covers/pic');
        return libraryStore.replace(o,items)
    });
    const ids=['a1','a2','a3:Twin A','a3:Twin B','tUndated','a6'];
    const log=Array.from({length:20},(_,i)=>({id:'d'+i,timestamp:i+1,pillar:'art',outcome:'A',strength:'win',
        scoreA:7,scoreB:7,aId:ids[i%6],bId:ids[(i+1+i%2)%6]}));
    ARENA.import({eloVersion:2,series:{},log,unlockedOnce:true});
    localStorage.setItem('shelf.ui.cols',JSON.stringify([{n:'Best',t:['Two','Twin B','Gone']}]));
    localStorage.setItem('manhwa.ratingSlots.v1',JSON.stringify([{name:'Old',time:1,log:[],
        titles:items.map(m=>({key:JSON.stringify([m.added,m.title]),draft:null,
            scores:best,reviews:[{id:'r',t:5,ch:4,scores:best}]}))}]));
    return ids
}"""
DISK = "async()=>(await libraryStore.read()).items"
ELO = "()=>Object.fromEntries(list.map(m=>[m.title,ARENA.eloOf(m)]))"


def reload(page):
    page.reload()
    page.wait_for_function('ready && !!window.FULLBACKUP && list.length>0')
    page.wait_for_function(IDLE)


def check(context, url):
    page = tab(context, url)
    page.on('dialog', lambda d: d.accept())
    ids = page.evaluate(SEED)
    before = page.evaluate(DISK)
    reload(page)
    page.wait_for_function("async()=>(await libraryStore.read()).items.every(m=>m.id)")
    after = page.evaluate(DISK)
    assert [m['id'] for m in after] == ids
    assert [{k: v for k, v in m.items() if k != 'id'} for m in after] == before, 'only IDs may be added'
    elo = page.evaluate(ELO)
    assert len(set(elo.values())) > 2, 'the ranking history must still match its titles'

    # The library and settings from before the upgrade are kept, once.
    copy = page.evaluate('FULLBACKUP.oldCopy()')
    assert copy['library'] == before and 'Two' in copy['local']['shelf.ui.cols']
    page.evaluate("()=>{list[1].title='Two renamed';save()}")
    page.wait_for_function(IDLE)
    reload(page)
    assert page.evaluate('FULLBACKUP.oldCopy()') == copy

    # A rename keeps the rankings, collections and older rating saves.
    renamed = page.evaluate(ELO)
    assert renamed.pop('Two renamed') == elo.pop('Two') and renamed == elo
    page.evaluate("location.hash='me/collections'")
    assert page.locator('#me_body .rowc p a').all_inner_texts() == ['Two renamed', 'Twin B']
    page.evaluate("location.hash='me/settings'")
    page.locator('[data-rating-saves]').first.click()
    page.locator('#rating-saves [data-action=load]').first.click()
    page.wait_for_function("list.every(m=>m.art===9)")
    page.locator('#rating-saves [data-action=close]').click()

    # Links survive deletions and new positions. Old position links still open.
    page.evaluate("location.hash=titleLink(list[3])")
    page.wait_for_selector('#page h2')
    link = page.evaluate('location.hash')
    page.keyboard.press('e')
    assert page.evaluate("$('#dlg').open && $('#f').elements.title.value") == 'Twin B'
    page.evaluate("$('#dlg').close()")
    page.evaluate("()=>{list.splice(0,1);list.reverse();save()}")
    page.wait_for_function(IDLE)
    reload(page)
    assert page.evaluate('location.hash') == link
    assert page.locator('#page h2').first.inner_text() == 'Twin B'
    page.evaluate("location.hash='t-0'")
    page.wait_for_function("document.querySelector('#page h2').textContent==='Six'")
    assert page.evaluate("location.hash===titleLink(list[0])")
    page.evaluate("()=>{list.splice(0,1);save()}")
    page.wait_for_function("!document.querySelector('#lib').hidden")
    assert page.evaluate('list.length') == 4, 'a dead link must not reach another title'

    # Copies and new titles get their own ID, and it stays.
    page.evaluate("()=>{location.hash='';list.push(clean({...list[0],title:'Copy'}),clean({title:'New',added:50}));save()}")
    page.wait_for_function(IDLE)
    now = page.evaluate('list.map(m=>m.id)')
    assert len(set(now)) == 6 and all(now), now
    reload(page)
    assert page.evaluate('list.map(m=>m.id)') == now

    # The kept copy can be downloaded and restored like any full backup.
    assert page.evaluate("!$('#fbo').hidden")
    with page.expect_download() as download:
        page.evaluate("$('#fbo').click()")
    assert 'before' in download.value.suggested_filename
    page.evaluate('async()=>FULLBACKUP.restore(await FULLBACKUP.oldCopy())')
    reload(page)
    assert page.evaluate('list.map(m=>m.title)') == [m['title'] for m in before]
    assert page.evaluate('list.map(m=>m.id)') == ids and page.evaluate('!!covers.pic')


if __name__ == '__main__':
    handler = partial(Handler, directory=str(Path(__file__).resolve().parents[1]))
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=which('chromium'))
        url = f'http://127.0.0.1:{server.server_port}/'
        context = browser.new_context(service_workers='block', viewport=dict(width=1180, height=820))
        context.set_default_timeout(8000)
        context.route('**/*', lambda r: r.continue_() if r.request.url.startswith(url) else r.abort())
        check(context, url)
        browser.close()
        server.shutdown()
