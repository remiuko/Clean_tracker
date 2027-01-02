"""Activity page: notes what was read, moved, added and reviewed, and never changes the library."""
from functools import partial
from http.server import ThreadingHTTPServer
import os
from shutil import which
from threading import Thread

from playwright.sync_api import sync_playwright
from dropbox_backup import ROOT
from library import Handler

SHOTS = os.environ.get('SHOTS')
LOG = "sharedData.get('activity').read().map(e=>[e.n,e.k,e.a,e.b])"


def check(page):
    page.evaluate("""()=>{
        const old=Date.now()-9e8;
        replaceLibrary([1,2,3].map(i=>clean({id:'a'+i,title:'Title '+i+(i===2?' <b>x</b>':''),added:old,updated:old,read:10,status:'Reading',kind:TRK.def()})));
        save({reading:false})
    }""")
    page.wait_for_function('!writing&&!pending')
    assert page.evaluate(LOG) == [], 'loading a library is not activity'
    edit = lambda script: page.evaluate('()=>{const at=id=>list.find(m=>m.id===id);' + script + ';save()}')
    edit("at('a1').read=12")
    edit("at('a1').read=15")
    edit("at('a2').read=11;at('a2').status='Completed'")
    edit("addTitle(clean({title:'New',added:Date.now(),read:40,status:'Reading',kind:TRK.def()}))")
    edit("at('a3').reviews=[{id:'r1',t:Date.now(),ch:10,characters:8,art:8,story:8,world:8,text:'ok'}]")
    assert page.evaluate(LOG) == [['Title 1', 'read', 10, 15], ['Title 2 <b>x</b>', 'read', 10, 11], ['Title 2 <b>x</b>', 'status', 'Reading', 'Completed'],
                                  ['New', 'added', None, None], ['Title 3', 'review', None, 8]]
    edit("at('a2').read=10")
    assert 'Title 2 <b>x</b>' not in [n for n, k, *_ in page.evaluate(LOG) if k == 'read'], 'taking a chapter back removes it'
    page.evaluate("()=>{list[0].read=99;save({auto:true});list[0].read=15;save({reading:false})}")
    assert len(page.evaluate(LOG)) == 4, 'changes by sync are not activity'

    # A deleted title keeps its history, and undo does not add it again.
    page.evaluate("()=>{removeTitles([list.findIndex(m=>m.id==='a1')]);save()}")
    page.locator('#ud [data-ud="1"]').click()
    page.wait_for_function("list.some(m=>m.id==='a1')&&!writing&&!pending")
    assert len(page.evaluate(LOG)) == 4
    page.evaluate("()=>{removeTitles([list.findIndex(m=>m.id==='a1')]);save()}")
    page.wait_for_function('!writing&&!pending')
    page.evaluate("location.hash='data/activity'")
    page.locator('#activity li').first.wait_for(timeout=10000)
    text = page.locator('#activity').inner_text()
    assert 'Read chapters 11–15' in text and 'No longer in your library' in text and 'Rated 8.00' in text and 'Finished' in text
    assert page.locator('#activity b b').count() == 0, 'titles are text'

    # Days from before this page existed still show their chapters.
    page.evaluate("""()=>{const d=new Date();const L={...JSON.parse(localStorage.getItem('shelf.log'))};
        for(let i=1;i<300;i++){d.setDate(d.getDate()-1);if(i%3)L[d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')]=i*7%23}
        localStorage.setItem('shelf.log',JSON.stringify(L))}""")
    page.reload()
    page.locator('#activity .ac-year').wait_for()
    before = page.evaluate('JSON.stringify(list)')
    if SHOTS:
        page.screenshot(path=f'{SHOTS}/activity.png')
    page.locator('#activity [data-day]').nth(-2).click()
    assert 'wasn’t recorded yet' in page.locator('#activity').inner_text()
    page.locator('#activity [data-all]').click()
    page.locator('#activity li a').first.click()
    page.locator('#page .title-hero').wait_for()
    assert page.evaluate('JSON.stringify(list)') == before

    # Several reading links: only web addresses, shown once each, and safe as text.
    page.evaluate("()=>{const i=list.findIndex(m=>m.id==='a2');open_(i)}")
    page.locator('#f [name="link"]').fill('https://one.example/a')
    more = page.locator('#f [name="links"]')
    more.fill('two.example/b\nnonsense')
    page.locator('#f button.main').click()
    assert page.locator('#dlg').evaluate('d=>d.open'), 'a line that is not a link is pointed out'
    more.fill('two.example/b?x=<i>\nhttps://two.example/b?x=<i>\nhttps://one.example/a')
    page.locator('#f button.main').click()
    page.wait_for_function('!writing&&!pending')
    page.evaluate("location.hash=titleLink(list.find(m=>m.id==='a2'))")
    links = page.locator('#page .reading-site a')
    links.nth(1).wait_for()
    assert [a.get_attribute('href') for a in links.all()] == ['https://one.example/a', 'https://two.example/b?x=%3Ci%3E']
    if SHOTS:
        page.screenshot(path=f'{SHOTS}/links.png')
    page.set_viewport_size({'width': 390, 'height': 844})
    page.evaluate("location.hash='data/activity'")
    page.locator('#activity .ac-year').wait_for()
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')


if __name__ == '__main__':
    server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Handler, directory=ROOT))
    Thread(target=server.serve_forever, daemon=True).start()
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=which('chromium'), args=['--no-sandbox'])
        page = browser.new_page(viewport={'width': 1180, 'height': 820}, service_workers='block')
        page.set_default_timeout(6000)
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.goto(f'http://127.0.0.1:{server.server_port}/')
        page.wait_for_function('ready')
        check(page)
        assert not errors, errors
        browser.close()
    server.shutdown()
    print('Activity passed.')
