"""End-to-end test with the sibling Focal dashboard on the same origin."""
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from shutil import which
from threading import Thread

from playwright.sync_api import sync_playwright
from library import Handler


def check(p):
    p.wait_for_function('ready')
    p.evaluate("""async()=>{
     const files=[];
     for(const colour of ['#ff3300','#22ff88','#0044ff','#DDDDDD']){
     const c=document.createElement('canvas');c.width=500;c.height=350;const ctx=c.getContext('2d');ctx.fillStyle=colour==='#DDDDDD'?'#151515':'#151829';ctx.fillRect(0,0,500,350);ctx.fillStyle=colour;ctx.fillRect(220,141,42,40);
     files.push(new File([await new Promise(r=>c.toBlob(r))],'sample.png',{type:'image/png'}))}
     await scAdd(files);
    }""")
    p.wait_for_function('SC.n===4 && !scPendingCount && SC.items.every(m=>SCP.pal[m.id]?.focal)')
    grey = p.evaluate('SCP.pal[SC.items[3].id]')
    for role in ['primary', 'secondary', 'accent', 'highlight', 'base']:
        channels = bytes.fromhex(grey[role][1:])
        assert max(channels) - min(channels) <= 3, grey
    p.click('#sc_studio>summary')
    p.wait_for_function("!SC.drag && SC.goal==null && SCP.cur?.focal")
    p.click('#sc_tabs [data-tp="20"]')
    p.locator('#fx_s').fill('37')
    p.click('#sceneAuto')
    p.wait_for_function('scAtmos.scene && document.querySelector("#fx_s").disabled')
    assert not p.is_visible('#sc_tabs')
    p.evaluate('scTo(1);scTo(2);scTo(3)')
    p.wait_for_function('SC.i===3 && SC.goal==null && SCP.tpl===7 && scAtmos.scene===SCP.pal[scCurrent().id].focal.scene')
    assert 'Monochrome' in p.inner_text('#sceneInfo')
    p.evaluate('scTo(0)')
    p.wait_for_function('SC.i===0 && SC.goal==null && scAtmos.scene===SCP.pal[scCurrent().id].focal.scene')
    assert p.evaluate('SCP.tpl!==7')
    p.click('#sceneAuto')
    assert p.evaluate('SCP.tpl===20 && !scAtmos.scene')
    assert p.input_value('#fx_s')=='37'
    with p.context.expect_page() as popup:p.click('#focalOpen')
    q=popup.value
    q.wait_for_function("document.querySelector('#source')?.textContent.includes('Showcase image')",timeout=8000)
    assert q.inner_text('#hex')==p.evaluate('SCP.cur.primary')
    q.click('#teach')
    p.wait_for_function('SCP.cur.focal.personal')
    q.click('#sendTheme')
    p.bring_to_front()
    p.click('#focalPanel>summary')
    p.wait_for_selector('#focalPreview')
    p.click('#focalApply')
    assert p.inner_text('#focalMode')=='Custom'
    saved=p.evaluate('SCP.ov[scCurrent().id]')
    p.click('#focalAll')
    p.wait_for_function('!scPendingCount')
    assert saved==p.evaluate('SCP.ov[scCurrent().id]')
    p.once('dialog',lambda d:d.accept())
    p.click('#focalRetry')
    p.wait_for_function('!scPendingCount')
    assert p.inner_text('#focalMode')=='Personal'
    p.set_viewport_size(dict(width=375,height=850))
    p.wait_for_function("document.querySelector('.scsb').offsetWidth<=innerWidth")
    p.click('#sceneAuto')
    p.reload();p.wait_for_function('ready && SC.n===4 && SCP.cur?.focal?.personal')
    p.evaluate('scTo(1)')
    p.wait_for_function('SC.i===1 && SC.goal==null')
    p.wait_for_function('SCP.cur.primary===SCP.pal[scCurrent().id].primary')
    assert p.evaluate('scAtmos.enabled && scAtmos.scene===SCP.pal[scCurrent().id].focal.scene')


if __name__ == '__main__':
    repo = Path(__file__).resolve().parents[1]
    assert (repo.parent / 'Colour-extraction-test/focal_palette.js').exists()
    with ThreadingHTTPServer(('127.0.0.1', 0), partial(Handler, directory=repo.parent)) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=which('chromium'))
        page = browser.new_page(viewport={'width': 1100, 'height': 880}, service_workers='block')
        origin = f'http://127.0.0.1:{server.server_port}'
        page.route('**/*', lambda r: r.continue_() if r.request.url.startswith(origin) else r.abort())
        page.goto(f'{origin}/{repo.name}/')
        check(page)
        browser.close()
        server.shutdown()
