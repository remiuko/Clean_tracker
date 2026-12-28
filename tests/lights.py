"""Test Living panels independently from Atmosphere."""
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
      SC.hold=Date.now()+120000;
      const files=[];
      for(const width of [480,1600,480]){
        const c=document.createElement('canvas');c.width=width;c.height=360;
        const ctx=c.getContext('2d');
        ctx.fillStyle='#101224';ctx.fillRect(0,0,width,360);
        if(files.length<2){
          const x=width*.6,y=135;
          const g=ctx.createRadialGradient(x,y,0,x,y,54);
          g.addColorStop(0,'white');g.addColorStop(.21,'#ffbc70');g.addColorStop(.65,'#ab3a16');g.addColorStop(1,'#101224');
          ctx.fillStyle=g;ctx.fillRect(0,0,width,360);
        }
        files.push(new File([await new Promise(r=>c.toBlob(r))],'art.png',{type:'image/png'}))
      }
      await scAdd(files);SC.hold=Date.now()+120000;
    }""")
    p.wait_for_function('SC.n===3 && !scPendingCount && SC.items.every(m=>SCP.pal[m.id]?.focal)')
    p.click('#sc_studio>summary')
    assert not p.locator('.panel-lights').count()
    p.click('#panelAuto')
    p.wait_for_selector('.sci.on .panel-lights span')
    assert p.evaluate("!scAtmos.enabled && scLiving")
    p.evaluate('scTo(1)')
    p.wait_for_function("SC.i===1 && SC.goal==null && document.querySelector('.sci.on .panel-lights span')")
    def aligned():
        return p.evaluate("""()=>{
          const slot=document.querySelector('.sci.on'),spot=slot.querySelector('.panel-lights span');
          const w=slot.offsetWidth,h=slot.offsetHeight;
          return Math.abs(parseFloat(spot.style.left)-(w/2+.1*h*1600/360))<h*.05 &&
            Math.abs(parseFloat(spot.style.top)-135*h/360)<h*.05;
        }""")
    assert aligned()
    p.set_viewport_size({'width':460,'height':840})
    p.wait_for_function("SC.w<=460 && !SC.goal")
    assert aligned()
    p.emulate_media(reduced_motion='reduce')
    assert p.locator('.panel-lights span').first.evaluate("el=>getComputedStyle(el).animationName")== 'none'
    p.evaluate('scTo(0);scTo(1);scTo(2)')
    p.wait_for_function("SC.i===2 && SC.goal==null && document.querySelector('#panelInfo').textContent.startsWith('No distinct')")
    assert not p.locator('.panel-lights').count()
    p.evaluate('scTo(0)')
    p.wait_for_selector('.sci.on .panel-lights span')
    p.click('#panelAuto')
    assert not p.locator('.panel-lights').count()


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
