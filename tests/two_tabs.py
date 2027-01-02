"""Edits made in two open tabs must all survive, using a disposable profile."""
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from shutil import which
from threading import Thread

from playwright.sync_api import sync_playwright
from library import Handler

IDLE = '!writing&&!pending&&!SYNC.pe'
DISK = """async()=>Object.fromEntries((await libraryStore.read()).items.map(m=>[m.title,m]))"""


def tab(context, url, count=None):
    page = context.new_page()
    page.goto(url)
    page.wait_for_function('ready && !!window.FULLBACKUP')
    if count is not None:
        page.wait_for_function('n=>list.length===n', arg=count)
    return page


def edit(page, script):
    page.evaluate(script)
    page.wait_for_function(IDLE)


def check(context, url):
    a = tab(context, url)
    edit(a, """()=>{
        list.push(...['One','Two','Three','Four'].map((title,i)=>clean({title,kind:TRK.def(),added:i+1,updated:i+1,read:10})));
        save()
    }""")
    b = tab(context, url, 4)
    # Reading-log totals are ready once the log has taken its first snapshot.
    b.wait_for_function("localStorage.getItem('shelf.log.since')")
    b.wait_for_timeout(400)

    # An idle tab picks up changes by itself, and does not log them as its own reading.
    edit(a, "()=>{list[0].read=12;save()}")
    b.wait_for_function('list[0].read===12')
    log = a.evaluate("localStorage.getItem('shelf.log')")
    edit(b, "()=>{list[1].genre='Drama';save()}")
    assert b.evaluate("localStorage.getItem('shelf.log')") == log
    assert b.locator('#ud').is_hidden()

    # An open editor is left alone. Saving it merges with what the other tab saved meanwhile.
    b.evaluate('open_(0)')
    edit(a, """()=>{
        list[0].read=15;list[0].updated=Date.now();
        putCover('newpic',document.createElement('canvas').toDataURL());
        list[2].cover='newpic';list[2].read=11;
        list.splice(3,1);
        list.unshift(clean({title:'Zero',kind:TRK.def(),added:99,updated:99}));
        save()
    }""")
    b.wait_for_timeout(300)
    assert b.evaluate('list[0].title+list[0].read+list.length') == 'One124'
    assert b.evaluate("async()=>(await FULLBACKUP.build()).library.length") == 4
    # Repeated saves behind an open editor, such as review drafts, must not undo the other tab.
    edit(b, "()=>{list[1].rel='Hiatus';save()}")
    edit(b, "()=>{list[1].rel='Ongoing';save()}")
    assert b.evaluate(DISK)['One']['read'] == 15 and b.evaluate('list[0].read') == 12
    # The close event, which saves the form, arrives after the dialog has gone. Nothing may move before it.
    assert b.evaluate("()=>{$('#f').elements.title.value='One renamed';$('#dlg').close('save');return !!tabBusy()}")
    b.wait_for_function("list.length===4 && list[0].title==='Zero'")
    b.wait_for_function(IDLE)
    for page in (a, b):
        page.wait_for_function("list.some(m=>m.title==='One renamed'&&m.read===15)")
    disk = b.evaluate(DISK)
    assert sorted(disk) == ['One renamed', 'Three', 'Two', 'Zero'], sorted(disk)
    assert disk['One renamed']['read'] == 15 and disk['Two']['genre'] == 'Drama' and disk['Three']['read'] == 11
    b.wait_for_function('!!covers.newpic')

    # Simultaneous saves, and a title page whose position moves.
    b.evaluate("location.hash='#t-'+list.findIndex(m=>m.title==='Three')")
    b.wait_for_selector('#page h2')
    a.evaluate("()=>{list.unshift(clean({title:'First',kind:TRK.def(),added:100}));save()}")
    b.evaluate("()=>{list.find(m=>m.title==='Three').rel='Hiatus';save();list.find(m=>m.title==='Two').read=20;save()}")
    for page in (a, b):
        page.wait_for_function("list.length===5 && list.some(m=>m.rel==='Hiatus') && list.some(m=>m.read===20)")
        page.wait_for_function(IDLE)
    assert b.evaluate("list[+location.hash.slice(3)].title") == 'Three'
    assert b.locator('#page h2').first.inner_text() == 'Three'

    # Undo takes back this tab's deletion only.
    edit(b, "()=>{location.hash='';list.splice(list.findIndex(m=>m.title==='Two'),1);save()}")
    a.wait_for_function('list.length===4')
    edit(a, "()=>{list.find(m=>m.title==='Three').read=30;save()}")
    b.wait_for_function("list.find(m=>m.title==='Three').read===30")
    b.locator('#ud [data-ud="1"]').click()
    a.wait_for_function("list.length===5 && list.find(m=>m.title==='Three').read===30")

    # A save announced while this tab is still checking for the previous one is not missed.
    a.evaluate("()=>{const check=ref.isBehind;ref.isBehind=async()=>{const late=await check();await new Promise(r=>setTimeout(r,400));return late}}")
    edit(b, "()=>{list[0].read=40;save()}")
    b.wait_for_timeout(150)
    edit(b, "()=>{list[0].read=41;save()}")
    a.wait_for_function('list[0].read===41')

    b.reload()
    b.wait_for_function('ready && list.length===5')
    assert b.evaluate('JSON.stringify(list)') == a.evaluate('JSON.stringify(list)')


def reminder(context, url):
    page = tab(context, url)
    page.evaluate("()=>{localStorage.setItem('shelf.bk.chg','40');list.push(clean({title:'One'}));save()}")
    bar = page.locator('#bk')
    bar.wait_for(state='visible')
    page.wait_for_timeout(3500)
    assert bar.is_visible(), 'the reminder must wait for an answer'
    page.evaluate("$('#xj').click()")
    assert bar.is_visible(), 'a titles-only export is not a full backup'
    page.evaluate("()=>{window.realSave=dl_.save;dl_.save=async()=>{throw Error('blocked')}}")
    bar.locator('[data-bk=now]').click()
    page.wait_for_function("$('#warn').textContent.includes('download')")
    assert bar.is_visible(), 'a failed backup must not count'
    page.evaluate("()=>{dl_.save=realSave}")
    with page.expect_download() as download:
        bar.locator('[data-bk=now]').click()
    assert download.value.suggested_filename == 'clean-tracker-full-backup.json'
    bar.wait_for(state='hidden')
    assert page.evaluate("localStorage.getItem('shelf.bk.chg')") == '0'


if __name__ == '__main__':
    handler = partial(Handler, directory=str(Path(__file__).resolve().parents[1]))
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=which('chromium'))
        url = f'http://127.0.0.1:{server.server_port}/'
        for run in (check, reminder):
            context = browser.new_context(service_workers='block', viewport=dict(width=1100, height=820))
            context.set_default_timeout(8000)
            context.route('**/*', lambda r: r.continue_() if r.request.url.startswith(url) else r.abort())
            run(context, url)
            context.close()
        browser.close()
        server.shutdown()
