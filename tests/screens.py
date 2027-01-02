"""Screens change each other only through the calls in STRUCTURE.md. Opens each one in a disposable profile."""
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from shutil import which
from threading import Thread

from playwright.sync_api import sync_playwright
from library import Handler

ROOT = Path(__file__).resolve().parents[1]


def check(page, url):
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('dialog', lambda d: d.accept('Nine plus') if d.type == 'prompt' else d.accept())
    page.goto(url)
    page.wait_for_function('ready')
    page.evaluate("""()=>{
        replaceLibrary(['Alpha','Beta','Gamma','Alpha'].map((title,i)=>clean({title,added:Date.now()-i*1e6,read:i+1,genre:'Action',status:i?'Reading':'Backlog',
            characters:9-i,art:9-i,story:9-i,world:9-i,reviews:[{id:'r'+i,t:Date.now()-i*9e8,characters:8,art:8,story:8,world:8,text:'Good'}]})));
        save()}""")
    cards = page.locator('#list article[data-open]')

    # Every page draws.
    for address, seen in (('#data/insights', '#ins .stack'), ('#data/analytics', '#ins .hist'), ('#data/trends', '#trends section'),
                          ('#me/profile', '#profile section,#profile div'), ('#me/collections', '#me [data-new]'), ('#data/reviews', '#reviews')):
        page.evaluate('a=>{location.hash=a}', address)
        page.locator(seen).first.wait_for(state='visible')
    page.locator('#nav [data-nav="lib"]').first.click()
    cards.first.wait_for()
    assert not page.evaluate('insOn')

    # Hiding the sort in use falls back to Top rated. It can be shown again.
    page.evaluate("setLibraryView({so:'title'});redraw();SHOWN.toggle('s_title')")
    assert page.evaluate('so') == 'score'
    assert page.evaluate("JSON.parse(localStorage.getItem('shelf.ui.vis')).s_title") is True
    page.evaluate("SHOWN.toggle('s_title')")
    assert not page.evaluate("SHOWN.hidden('s_title')")

    # A saved view brings its filters back.
    page.locator('#tabs [data-t="Reading"]').click()
    page.evaluate("$('#sv_b').click()")
    page.locator('#tabs [data-t=""]').click()
    assert cards.count() == 4
    page.evaluate("$('#sv [data-ap]').click()")
    assert cards.count() == 3 and page.evaluate('tab') == 'Reading'
    page.evaluate("setLibraryView({tab:''});redraw()")

    # Changing tracker unticks titles but keeps selecting.
    page.evaluate("$('#sel_b').click();sel.add(1);onlySel=true;redraw()")
    page.evaluate("document.querySelector('#trk [data-trk=\"manhwa\"]').click()")
    assert page.evaluate('[selOn,onlySel,sel.size]') == [True, False, 0]
    page.evaluate("$('#sel_b').click()")
    page.evaluate("document.querySelector('#trk [data-stu=\"trackers\"]').click()")
    page.locator('#trk_dlg[open] .trow').first.wait_for()
    page.evaluate("$('#trk_dlg').close()")

    # Merging duplicates can be undone.
    page.evaluate('shelfDup()')
    page.locator('#dp_dlg [data-mg]').first.click()
    assert page.evaluate('list.length') == 3
    page.evaluate("$('#dp_dlg').close()")
    page.locator('#ud [data-ud="1"]').click()
    assert page.evaluate('list.length') == 4

    # The title-page editor hides a block and resets it.
    page.evaluate("location.hash=titleLink(list[1])")
    page.locator('#page .hd').wait_for()
    page.evaluate('STUDIO.openLayout()')
    page.locator('#page [data-stu="hide"][data-id="reviews"]').click()
    page.locator('#page .review-feed').wait_for(state='hidden')
    page.locator('#page .lay-top [data-stu="reset"]').click()
    page.locator('#page .review-feed').wait_for()
    assert not page.evaluate("SHOWN.hidden('tp_reviews')")

    # Deleting from the form closes that title's page.
    page.evaluate("open_(routeIndex())")
    page.evaluate("()=>{const b=$('#del');b.click();b.click()}")
    page.locator('#lib').wait_for()
    assert page.evaluate('[list.length,location.hash]') == [3, '']

    # Every settings screen opens, and a theme, a collection and a new name are kept.
    page.locator('#um_set').click()
    for name in ('theme', 'main', 'vis', 'main', 'plugins', 'main'):
        page.locator(f'#um_dlg [data-pg="{name}"]').first.click()
    page.evaluate("document.querySelector('#um_dlg [data-pg=\"theme\"]').click()")
    page.locator('#um_dlg [data-set="theme:GitHub"]').click()
    assert page.evaluate("[document.documentElement.dataset.skin,localStorage.getItem('shelf.ui.theme')]") == ['github', 'GitHub']
    page.locator('#um_dlg [data-reset="theme"]').click()
    assert page.evaluate("localStorage.getItem('shelf.ui.theme')") == 'Main'
    page.locator('#um_dlg footer [data-x]').click()
    page.evaluate("location.hash='#me/collections'")
    page.locator('#me [data-new]').click()
    page.locator('#me [data-add]').select_option(index=1)
    assert page.evaluate("COLLECTIONS.all()[0].t[0]===list[0].id")
    page.locator('#me [data-rm]').click()
    page.locator('#me [data-del]').click()
    assert page.evaluate("COLLECTIONS.all()") == []
    page.evaluate("location.hash='#me/edit'")
    page.locator('#um_name').fill('Wren Ito')
    page.locator('#um_name').blur()
    assert page.locator('#um_me').inner_text() == 'WI'
    # Changing page closes open windows, so wait for that event and not only for the new address.
    page.evaluate("addEventListener('hashchange',()=>{window.arrived=location.hash},{once:true})")
    page.locator('#nav [data-nav="plugins"]').first.click()
    page.wait_for_function("window.arrived==='#data/genome'")

    # Both AniList dialogs open.
    page.evaluate("$('#al_b').click()")
    page.locator('#al_dlg[open]').wait_for()
    page.evaluate("$('#al_dlg').close();shelfAlu()")
    page.locator('#au_dlg[open] [data-au="scan"]').wait_for()
    assert errors == [], errors


if __name__ == '__main__':
    server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Handler, directory=ROOT))
    Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as p:
            path = which('chromium')
            browser = p.chromium.launch(**({'executable_path': path} if path else {}))
            page = browser.new_page(viewport={'width': 1180, 'height': 820})
            check(page, f'http://127.0.0.1:{server.server_port}/')
            browser.close()
    finally:
        server.shutdown()
