"""Exercise local drafts, worker isolation, error recovery and offline re-entry."""
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from shutil import which
from threading import Thread

from playwright.sync_api import sync_playwright, expect
from library import Handler


def check(page, url):
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(url)
    page.wait_for_function('ready && navigator.serviceWorker.controller')
    page.evaluate("""()=>{
        list=[clean({title:'Private sentinel',kind:TRK.def()})];
        localStorage.setItem('shelf.ui.testlab','unchanged');
    }""")
    page.context.set_offline(True)
    page.evaluate('location.hash="data/lab"')
    lab = page.locator('#lab')
    status = lab.locator('output')
    expect(status).to_have_text('Sample · Effect')
    expect(lab.locator('#motion')).to_have_text('Play')
    lab.locator('#motion').click()
    expect(lab.locator('#motion')).to_have_text('Pause')
    lab.locator('#motion').click()
    for name, kind in [('Score prism','Chart'), ('Cover rail','Layout')]:
        lab.locator('nav button', has_text=name).click()
        expect(status).to_have_text('Sample · '+kind)
    assert lab.locator('iframe').get_attribute('sandbox') == 'allow-scripts'
    lab.locator('#edit').click()
    code = lab.locator('textarea')
    code.fill("""function draw({ctx,titles}) {
        if (typeof document!=='undefined' || typeof localStorage!=='undefined' ||
            self.origin!=='null' || titles.length!==4 || JSON.stringify(titles).includes('Private sentinel'))
            throw Error('Unexpected access');
        ctx.fillRect(0,0,40,40);
    }""")
    lab.locator('#run').click()
    expect(status).to_have_text('Sample · Layout')
    with page.expect_download() as download:
        lab.locator('#save').click()
    assert download.value.path().read_text() == code.input_value()
    code.fill("function draw(){throw Error('Test failure')}")
    lab.locator('#run').click()
    expect(status).to_contain_text('Test failure')
    code.fill("function draw(){while(true){}}")
    lab.locator('#run').click()
    expect(status).to_contain_text('timed out',timeout=8000)
    page.once('dialog',lambda d:d.accept())
    lab.locator('#reset').click()
    expect(status).to_have_text('Sample · Layout')
    page.set_viewport_size({'width':390,'height':844})
    assert lab.evaluate('el=>el.scrollWidth<=el.clientWidth+1')
    page.evaluate('location.hash="lib"')
    expect(lab.locator('iframe')).to_have_count(0)
    assert page.evaluate("""()=>list[0].title==='Private sentinel' &&
        localStorage.getItem('shelf.ui.testlab')==='unchanged'""")
    page.evaluate('location.hash="data/lab"')
    expect(status).to_have_text('Sample · Effect')
    lab.locator('#edit').click()
    original = "function draw(){throw Error('saved code ran')}"
    code.fill(original)
    lab.locator('#name').fill('First <test>')
    lab.locator('.tools select').select_option('2')
    lab.locator('input[type=color]').fill('#aa3300')
    lab.locator('#store').click()
    expect(lab.locator('#notice')).to_have_text('Saved locally')
    lab.locator('#copy').click()
    expect(lab.locator('#saved option')).to_have_count(3)
    code.fill('function draw(){}')
    lab.locator('#store').click()
    expect(lab.locator('#notice')).to_have_text('Saved locally')
    page.reload()
    expect(status).to_have_text('Sample · Effect')
    lab.locator('#edit').click()
    picker = lab.locator('#saved')
    picker.select_option(label='First <test> · Effect')
    lab.locator('#open').click()
    expect(code).to_have_value(original)
    expect(lab.locator('iframe')).to_have_count(0)
    expect(lab.locator('.tools select')).to_have_value('2')
    expect(lab.locator('input[type=color]')).to_have_value('#aa3300')
    assert lab.evaluate('el=>el.scrollWidth<=el.clientWidth+1')
    other = page.context.new_page()
    other.goto(page.url)
    second = other.locator('#lab')
    second.locator('#edit').click()
    second.locator('#saved').select_option(label='First <test> · Effect')
    second.locator('#open').click()
    second.locator('textarea').fill('function draw(){/* newer */}')
    second.locator('#store').click()
    expect(second.locator('#notice')).to_have_text('Saved locally')
    other.close()
    code.fill('function draw(){/* older */}')
    lab.locator('#store').click()
    expect(lab.locator('#notice')).to_contain_text('changed in another tab')
    page.once('dialog',lambda d:d.accept())
    picker.select_option(label='First <test> (copy) · Effect')
    lab.locator('#open').click()
    expect(code).to_have_value('function draw(){}')
    page.once('dialog',lambda d:d.accept())
    lab.locator('#remove').click()
    expect(lab.locator('#saved option')).to_have_count(2)
    page.reload()
    lab.locator('#edit').click()
    picker.select_option(label='First <test> · Effect')
    lab.locator('#open').click()
    expect(code).to_have_value('function draw(){/* newer */}')
    lab.locator('#run').click()
    expect(status).to_have_text('Sample · Effect')
    assert not errors, errors


if __name__ == '__main__':
    handler = partial(Handler, directory=str(Path(__file__).resolve().parents[1]))
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=which('chromium'),args=[
            '--no-proxy-server','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'])
        page = browser.new_context(reduced_motion='reduce').new_page()
        page.set_default_timeout(15000)
        check(page, f'http://127.0.0.1:{server.server_port}/')
        browser.close()
        server.shutdown()
