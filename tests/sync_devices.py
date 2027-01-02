"""Keep one library on two devices through a pretend Dropbox. The real service is never contacted."""
from functools import partial
from http.server import ThreadingHTTPServer
from shutil import which
from threading import Thread
import json

from playwright.sync_api import sync_playwright
from dropbox_backup import Dropbox, ROOT, connect, device
from library import Handler

FILE = '/sync/library.json'
IDLE = '!pending&&!writing&&!SYNC.pe'


def sync(page, options='{}'):
    """Runs one sync from start to end. The timers that normally start it are left out of the way."""
    page.wait_for_function(IDLE)
    page.evaluate("async o=>{await SHELFSYNC.sync(o)}", json.loads(options))
    page.wait_for_function(IDLE)


def edit(page, script):
    page.evaluate(script)
    page.wait_for_function(IDLE)


def titles(page):
    return page.evaluate("Object.fromEntries(list.map(m=>[m.title,m]))")


def press(page, name):
    page.locator(f'#sync_dlg [data-sync-do="{name}"]').click()


def status(page, text):
    page.locator('#sync_dlg [role="status"]', has_text=text).wait_for()


FILL = """async([from,to,art])=>{
    const paint=i=>{const c=document.createElement('canvas');c.width=c.height=8;const x=c.getContext('2d');x.fillStyle='hsl('+i*40+' 90% 50%)';x.fillRect(0,0,8,8);return c.toDataURL()};
    for(let i=from;i<to;i++){await putCover('c'+art+i,paint(i));addTitle(clean({id:'a'+(1000+i),title:'Title '+i,added:1000+i,updated:1000+i,read:i,cover:'c'+art+i,status:'Reading'}))}
    save()
}"""


def check(browser, url):
    dropbox = Dropbox()
    dropbox.page = 100
    pad = device(browser, url, dropbox)
    pad.evaluate(FILL, [0, 30, 'pad'])
    pad.wait_for_function(IDLE)
    pad.evaluate("""async()=>{
        localStorage.setItem('shelf.ui.smart',JSON.stringify([{n:'Eights',min:'8'}]));
        localStorage.setItem('shelf.log',JSON.stringify({'2026-12-30':5}));
        localStorage.setItem('shelf.ui.skin','padlook');
        await putCover('s1t',covers.cpad0);await putCover('s1',covers.cpad0);
        await putCover('showcase',JSON.stringify([{id:'s1',w:8,h:8,k:'manhwa'}]))
    }""")
    pad.reload()
    pad.wait_for_function('ready&&list.length===30')

    # Turning sync on from Settings, with nothing online yet.
    connect(pad, dropbox)
    pad.locator('#dbx_dlg [role="status"]', has_text='Backed up').wait_for()
    pad.locator('#dbx_dlg [data-dbx="close"]').click()
    assert FILE not in dropbox.files
    pad.locator('#um_set').click()
    pad.locator('#um_dlg [data-sync]').click()
    press(pad, 'prepare')
    status(pad, 'Up to date')
    shared = json.loads(dropbox.files[FILE])
    assert len(shared['titles']) == 30 and len(shared['pictures']) == 32 and shared['format'] == 2
    assert 'padlook' not in json.dumps(shared), 'the look is not part of the shared library'
    everything = b''.join(dropbox.files.values())
    assert b'"keep"' not in everything and b'"first"' not in everything, 'sign-in details were uploaded'
    press(pad, 'close')

    # A second device with a library of its own sees a preview, and nothing changes until it chooses.
    desk = device(browser, url, dropbox)
    desk.evaluate(FILL, [28, 33, 'desk'])
    desk.evaluate("()=>{list[0].read=99;list[0].status='Dropped';save();localStorage.setItem('shelf.log',JSON.stringify({'2026-12-30':7}))}")
    desk.wait_for_function(IDLE)
    connect(desk, dropbox)
    desk.locator('#dbx_dlg [role="status"]', has_text='Nothing was sent').wait_for()   # much smaller than the last copy
    desk.locator('#dbx_dlg [data-dbx="close"]').click()
    desk.locator('#um_set').click()
    desk.locator('#um_dlg [data-sync]').click()
    press(desk, 'prepare')
    desk.locator('#sync_dlg h4', has_text='What will be combined').wait_for()
    text = desk.locator('#sync_dlg').inner_text()
    assert '3 titles only on this device' in text and '28 titles only in the shared library' in text and '2 titles differ' in text, text
    assert desk.evaluate('list.length') == 5 and len(json.loads(dropbox.files[FILE])['titles']) == 30
    assert len(dropbox.libraries()) == 2, 'a copy of the second device is kept first'
    press(desk, 'theirs')
    status(desk, 'Up to date')
    both = titles(desk)
    assert len(both) == 33 and both['Title 28']['read'] == 28 and both['Title 28']['status'] == 'Reading'
    assert desk.evaluate("localStorage.getItem('shelf.ui.smart')") and desk.evaluate("localStorage.getItem('shelf.ui.skin')") != 'padlook'
    assert desk.evaluate("JSON.parse(localStorage.getItem('shelf.log'))") == {'2026-12-30': 7}, 'one day read on both devices counts once'
    desk.wait_for_function("scAll().length===1&&hasCover('cpad0')")
    assert desk.evaluate("loadCover('cpad5')").startswith('data:image/png')

    # What the choice replaced can be put back from the window.
    row = desk.locator('#sync_dlg .sync-entry', has_text='Chapters read: 99')
    row.wait_for()
    row.locator('button').click()
    desk.locator('#sync_dlg [role="status"]', has_text='Put back').wait_for()
    assert titles(desk)['Title 28']['read'] == 99
    press(desk, 'close')
    sync(desk)
    sync(pad)
    got = titles(pad)
    assert len(got) == 33 and got['Title 28']['read'] == 99 and got['Title 31']['cover'] == 'cdesk31'
    pad.wait_for_function("hasCover('cdesk31')")

    # Edits made offline on both are combined. Chapters read elsewhere are not logged as read here.
    for page in (pad, desk):
        page.context.set_offline(True)
    edit(pad, "()=>{const m=list.find(m=>m.id==='a1001');m.read=12;m.title='Renamed';save()}")
    edit(desk, "()=>{const m=list.find(m=>m.id==='a1001');m.status='Completed';list.find(m=>m.id==='a1002').read=5;save()}")
    day = desk.evaluate("()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}")
    assert pad.locator('#sync_b').get_attribute('data-state') == 'offline'
    assert 'waiting' in pad.locator('#sync_b').get_attribute('title')
    for page in (pad, desk):
        page.context.set_offline(False)
    sync(pad)
    # The pad saves between the desk's download and upload, so Dropbox refuses the desk's first try.
    edit(pad, "()=>{list.find(m=>m.id==='a1003').read=44;save()}")
    dropbox.before_upload = lambda: late.append(dropbox.save(FILE, json.dumps({**json.loads(dropbox.files[FILE]), 'order': 1}).encode()))
    late, before = [], dropbox.calls.count('upload')
    sync(desk)
    assert late and dropbox.calls.count('upload') >= before + 2
    sync(pad)
    sync(desk)
    for page in (pad, desk):
        now = titles(page)
        assert (now['Renamed']['read'], now['Renamed']['status'], now['Title 2']['read'], now['Title 3']['read']) == (12, 'Completed', 5, 44)
        logged = page.evaluate("JSON.parse(localStorage.getItem('shelf.log'))")
        assert logged[day] == 11 + 3 + 41, logged
    assert pad.evaluate('JSON.stringify(list)') == desk.evaluate('JSON.stringify(list)')
    saves = dropbox.saves
    sync(pad)
    sync(desk)
    sync(pad)
    assert dropbox.saves == saves, 'nothing changed, so nothing is sent'

    # Sync waits while a title is being edited, and leaves the edit alone.
    edit(desk, "()=>{list.find(m=>m.id==='a1004').read=50;save()}")
    sync(desk)
    pad.locator('#q').evaluate("()=>{const i=document.createElement('input');i.id='typing';document.body.append(i);i.focus()}")
    pad.evaluate("async()=>{await SHELFSYNC.sync()}")
    assert titles(pad)['Title 4']['read'] == 4 and 'Waiting' in pad.evaluate('SHELFSYNC.status()')
    pad.evaluate("document.getElementById('typing').remove()")
    sync(pad)
    assert titles(pad)['Title 4']['read'] == 50

    # A deleted title goes from both, unless the person edited it. An AniList update does not save it.
    edit(pad, "()=>{removeTitles([...list.keys()].filter(i=>['a1005','a1006','a1007'].includes(list[i].id)));save()}")
    edit(desk, "()=>{list.find(m=>m.id==='a1006').read=60;save()}")
    edit(desk, "()=>{list.find(m=>m.id==='a1007').latest=70;save({auto:true})}")
    sync(pad)
    sync(desk)
    sync(pad)
    for page in (pad, desk):
        now = titles(page)
        assert 'Title 5' not in now and 'Title 7' not in now and now['Title 6']['read'] == 60

    # Many deletions wait for an answer, and can be undone.
    edit(pad, "()=>{removeTitles([...list.keys()].slice(0,25));save()}")
    sync(pad)
    assert pad.locator('#sync_b').get_attribute('data-state') == 'error'
    sync(desk)
    assert desk.evaluate('list.length') == 31
    pad.locator('#sync_b').click()
    press(pad, 'undo')
    status(pad, 'Up to date')
    assert pad.evaluate('list.length') == 31
    press(pad, 'close')
    edit(pad, "()=>{removeTitles([...list.keys()].slice(0,25));save()}")
    sync(pad)
    sync(pad, '{"deletions":"send"}')
    sync(desk)
    assert desk.evaluate('list.length') == 6

    # A deleted title can be put back on both.
    desk.evaluate("async()=>{await SHELFSYNC.putBack((await SHELFSYNC.recoverable()).find(e=>e.kind==='title'&&e.title==='a1005'))}")
    sync(desk)
    sync(pad)
    assert 'Title 5' in titles(pad) and pad.evaluate('list.length') == 7

    # Duels, collections, views and trackers from both devices are kept.
    duel = "{id:'%s',aId:'a1005',bId:'a1006',pillar:'art',outcome:'A',strength:'win',timestamp:%d}"
    for page, n in ((pad, 1), (desk, 2)):
        page.evaluate("n=>{COLLECTIONS.create('List '+n);COLLECTIONS.addTitle(0,'a1005')}", n)
        page.evaluate("()=>{ARENA.import({...ARENA.export(),log:[...ARENA.export().log," + duel % (f'd{n}', n) + "]})}")
    sync(pad)
    sync(desk)
    sync(pad)
    for page in (pad, desk):
        assert page.evaluate("ARENA.export().log.map(d=>d.id)") == ['d1', 'd2']
        assert sorted(page.evaluate("COLLECTIONS.all().map(c=>c.n)")) == ['List 1', 'List 2']

    # The look is copied only when asked, and can be undone.
    # What was read on one device is in the other's activity, once.
    history = [p.evaluate("sharedData.get('activity').read().filter(e=>e.m==='a1001'&&e.k==='read').map(e=>[e.a,e.b])") for p in (pad, desk)]
    assert history == [[[1, 12]], [[1, 12]]], history

    # Safari and the Home Screen app on one iPad are told apart.
    for standalone, name in ((False, 'iPad Safari'), (True, 'iPad app')):
        pad.evaluate("s=>{Object.defineProperty(navigator,'userAgent',{value:'iPad',configurable:true});Object.defineProperty(navigator,'standalone',{value:s,configurable:true})}", standalone)
        sync(pad)
        assert [o['name'] for o in desk.evaluate("SHELFSYNC.looks()")] == [name]
    desk.evaluate("SHELFSYNC.sync()")
    with desk.expect_navigation():
        desk.evaluate("async()=>{SHELFSYNC.copyLook((await SHELFSYNC.looks())[0].look)}")
    desk.wait_for_function('ready&&list.length===7')
    assert desk.evaluate("localStorage.getItem('shelf.ui.skin')") == 'padlook' and desk.evaluate('SHELFSYNC.on()')
    with desk.expect_navigation():
        desk.evaluate("()=>{SHELFSYNC.undoLook()}")
    desk.wait_for_function('ready&&list.length===7')
    assert desk.evaluate("localStorage.getItem('shelf.ui.skin')") != 'padlook'

    # Storage that was cleared joins again as new and deletes nothing.
    desk.evaluate("async()=>{await run('readwrite',o=>libraryStore.replace(o,[]))}")
    desk.reload()
    desk.wait_for_function('ready&&list.length===0')
    sync(desk)
    sync(pad)
    assert desk.evaluate('list.length') == 7 and pad.evaluate('list.length') == 7

    # Restoring a backup pauses sync until the person chooses.
    desk.evaluate("""async()=>{const b=await FULLBACKUP.build();b.library=b.library.slice(0,5);b.library[0].title='From backup';await FULLBACKUP.restore(b)}""")
    desk.reload()
    desk.wait_for_function('ready&&list.length===5')
    saves = dropbox.saves
    sync(desk)
    assert dropbox.saves == saves and desk.evaluate('SHELFSYNC.ask().kind') == 'restored'
    sync(desk, '{"replace":true}')
    sync(pad)
    assert sorted(titles(pad)) == sorted(titles(desk)) and len(titles(pad)) == 5 and 'From backup' in titles(pad)

    # A newer version's library is left alone, and so is a damaged one.
    good = dropbox.files[FILE]
    for body, words in ((json.dumps({**json.loads(good), 'format': 3}).encode(), 'newer version'), (b'{"type":"sy', 'couldn’t be read')):
        dropbox.save(FILE, body)
        edit(pad, "()=>{list[0].read=+list[0].read+1;save()}")
        sync(pad)
        assert dropbox.files[FILE] == body and words in pad.evaluate('SHELFSYNC.status()') and pad.evaluate('list.length') == 5
    dropbox.save(FILE, good)
    sync(pad)
    assert 'Up to date' in pad.evaluate('SHELFSYNC.status()')

    # Turning it off leaves the library here and online.
    pad.evaluate("async()=>{await SHELFSYNC.stop()}")
    assert not pad.evaluate('SHELFSYNC.on()') and pad.evaluate('list.length') == 5 and FILE in dropbox.files
    for page in (pad, desk):
        assert page.errors == [], page.errors
        page.context.close()


if __name__ == '__main__':
    with ThreadingHTTPServer(('127.0.0.1', 0), partial(Handler, directory=str(ROOT))) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        path = which('chromium')
        browser = pw.chromium.launch(**({'executable_path': path} if path else {}))
        check(browser, f'http://127.0.0.1:{server.server_port}/')
        browser.close()
        server.shutdown()
