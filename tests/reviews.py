"""Check posted review actions with duplicate legacy IDs in a fresh browser."""
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from shutil import which
from threading import Thread
from playwright.sync_api import sync_playwright
from library import Handler


def check(browser, width):
    page = browser.new_page(has_touch=True, viewport={'width': width, 'height': 810})
    errors = []
    page.on('pageerror', lambda e: errors.append(e) or print(e.stack))
    page.set_default_timeout(5000)
    page.goto(url, wait_until='domcontentloaded')
    page.wait_for_function('ready')
    page.evaluate("""()=>{
        list=[clean({title:'One',kind:TRK.def(),added:1,read:30,reviews:[
            {id:'old',ch:2,text:'Earlier post',t:10,art:7},
            {id:'old',ch:4,text:'Second',t:20,art:8,coverage:'First half'}
        ]})];
        save(); location.hash='t-0'
    }""")

    page.locator("[data-studio=view]").tap()

    search = page.locator('#reviews .studio-tools input')
    pick = page.get_by_label('Filter reviews')
    search.fill('missing')
    pick.select_option('pinned')
    page.locator('[data-reset-reviews]').tap()
    assert search.input_value() == pick.input_value() == ''
    assert page.locator('[data-clear-title]').inner_text().startswith('One')
    assert page.locator('.review-card').count() == 2

    def act(text, action):
        row = page.locator('.review-card').filter(has_text=text)
        row.locator('.review-more').tap()
        row.locator('[data-rv^="'+action+':"]').tap()

    def reload():
        page.wait_for_function('!writing && !pending')
        page.reload(wait_until='domcontentloaded')
        page.wait_for_function('ready')
        page.wait_for_selector('.review-card')

    act('Earlier post', 'pin')
    reload()
    assert 'Pinned' in page.locator('.review-card').first.inner_text()
    act('Earlier post', 'pin')
    assert not page.locator('.pinned').count()
    act('Second', 'ed')
    page.locator('[data-d=text]').fill('Updated')
    page.locator('[data-rv=post]').tap()
    reload()
    assert page.locator('.review-card').count() == 2
    assert 'First half' in page.locator('.review-card').filter(has_text='Updated').inner_text()
    act('Updated', 'ed')
    page.locator('[data-rv=cancel]').tap()
    act('Updated', 'del')
    page.keyboard.press('Escape')
    act('Updated', 'del')
    assert page.locator('.review-card').count() == 2
    page.get_by_text('Confirm delete', exact=True).tap()
    assert not page.locator('.reviewbox').count()
    reload()
    assert page.evaluate('list[0].reviews.map(r=>r.text)') == ['Earlier post']
    assert page.evaluate('list[0].read') == 30
    page.locator('[data-review-tab=reassess]').tap()
    page.locator('[data-write]').tap()
    assert page.locator('[data-d=text]').input_value() == ''
    page.locator('[data-d=text]').fill('New assessment')
    page.locator('[data-d=art]').select_option('9')
    page.locator('#reviewFiles').set_input_files(Path(__file__).resolve().parents[1] / 'drop-alpha.png')
    page.wait_for_selector('#review-editor .atts img')
    page.locator('[data-rv=draft]').tap()
    reload()
    page.locator('[data-review-tab=drafts]').tap()
    page.locator('[data-write]').tap()
    assert page.locator('[data-d=text]').input_value() == 'New assessment'
    page.locator('[data-rv=post]').tap()
    assert 'Art 7 → 9' in page.locator('.studio-result').inner_text()
    page.locator('[data-review-tab=all]').tap()
    reload()
    assert page.evaluate('list[0].reviews.map(r=>r.text)') == ['New assessment','Earlier post']
    assert page.evaluate('list[0].reviewDraft') is None
    page.wait_for_function("document.querySelector('.review-photos img')?.naturalWidth > 0")
    page.locator('[data-new-review]').tap()
    page.locator('#review-editor input[type=search]').fill('one')
    page.locator('#review-editor [data-write]').tap()
    page.locator('[data-close-review]').tap()
    page.evaluate("location.hash='t-0'")
    page.locator('[data-studio=write]').tap()
    page.wait_for_selector('#review-editor .reviewbox')
    page.locator('[data-close-review]').tap()
    assert page.evaluate('document.body.scrollWidth<=innerWidth')
    assert not errors, errors
    page.close()
    print(width, 'passed')


if __name__ == '__main__':
    server = ThreadingHTTPServer(('127.0.0.1', 0), partial(Handler, directory=Path(__file__).resolve().parents[1]))
    Thread(target=server.serve_forever, daemon=True).start()
    url = f'http://127.0.0.1:{server.server_port}/'
    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=which('chromium'), args=['--no-sandbox'])
        for width in (1100, 390):
            check(browser, width)
    server.shutdown()
