"""Touch, wheel and interrupted Showcase gestures."""
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from shutil import which
from threading import Thread

from playwright.sync_api import sync_playwright
from library import Handler


def check(page, url):
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(url)
    wait, ev = page.wait_for_function, page.evaluate
    wait('ready')
    assert ev("""()=>{
        const el=document.createElement('button');
        document.body.append(el);
        const down=shelfMotion.press(el,.956);
        down.currentTime=18;
        const held=shelfMotion.sample(el)[0];
        const up=shelfMotion.press(el,1);
        const released=shelfMotion.sample(el)[0];
        up.cancel();
        el.remove();
        const input=shelfMotion.gesture();
        input.add(5,10); input.add(35,40);
        return held.value<1 && held.velocity<0 && released.velocity===held.velocity &&
            held.value===released.value && input.speed(50)===1000 && input.speed(150)===0
    }""")
    ev("""()=>{
      const c=document.createElement('canvas');
      c.getContext('2d').fillRect(0,0,90,90);
      const src=c.toDataURL();
      list=Array.from({length:42},(_,i)=>clean({title:'Title '+i,kind:TRK.def()}));
      covers.showcase=JSON.stringify(Array.from({length:18},(_,i)=>{
        const id='art'+i;
        covers[id]=covers[id+'t']=covers[id+'m']=src;
        return {id,k:TRK.def(),w:i%2?760:350,h:480}
      }));
      draw();renderShowcase();clearInterval(SC.t);
      window.send=(type,x,y=100)=>sc_track.dispatchEvent(new PointerEvent(type,{
        bubbles:true,pointerId:77,isPrimary:true,pointerType:'touch',clientX:x,clientY:y
      }));
      window.wheel=(dx,dy,ctrlKey=false)=>sc_track.dispatchEvent(new WheelEvent('wheel',{
        bubbles:true,cancelable:true,deltaX:dx,deltaY:dy,ctrlKey
      }));
    }""")
    wait('SC.built && scInView && SC.step>0')
    page.wait_for_timeout(250)
    # Native vertical panning through Showcase must reach the library.
    rect = page.locator('#sc_track').bounding_box()
    x,y = rect['x']+rect['width']/2,rect['y']+rect['height']*.7
    cdp = page.context.new_cdp_session(page)
    def touch(kind, dx=0, dy=0):
        cdp.send('Input.dispatchTouchEvent',dict(type='touch'+kind,
            touchPoints=[] if kind=='End' else [dict(x=x+dx,y=y+dy)]))
    touch('Start')
    for n in range(1,9):
        touch('Move',n,-n*18)
    page.wait_for_timeout(140)
    touch('End')
    wait('scrollY>60 && !renderActivity.scrolling')
    assert ev('SC.pos===0 && !SC.drag')
    ev('scrollTo(0,0)')
    wait('scrollY===0 && !renderActivity.scrolling')
    # One delivered move must count, even if input events were coalesced.
    ev("send('pointerdown',650);send('pointermove',650-SC.step*.8)")
    assert ev('SC.drag && SC.pos>.65'), ev('SC.pos')
    ev("send('pointercancel',0)")
    wait('!SC.drag && SC.goal==null && SC.pos===1')
    assert ev("wheel(2,60)&&wheel(50,0,true)&&!SC.drag")
    ev("wheel(30,0);send('pointerdown',600);send('pointermove',450)")
    page.wait_for_timeout(165)
    assert ev('SC.drag && SC.goal==null')
    ev("window.dispatchEvent(new Event('blur'))")
    wait('!SC.drag && SC.goal==null && !SC.dn')
    # A live horizontal gesture should commit just its final palette.
    page.wait_for_timeout(160)
    ev('''()=>{
        window.commits=[];const theme=scTheme;
        scTheme=m=>{commits.push(m.id);theme(m)};
        window.initial=SC.pos;
    }''')
    touch('Start')
    for n in range(1,10):
        touch('Move',-n*31,n)
    page.wait_for_timeout(130)
    assert ev("SC.drag && SC.pos>initial+.5 && commits.length===0"), ev("[SC.drag,SC.pos,initial,commits,SC.step]")
    touch('End')
    wait('SC.goal==null && !SC.drag && commits.length')
    assert ev("commits.length===1 && commits[0]===SC.items[SC.i].id && scrollY===0")
    # Replaying the same 200 ms spring at different refresh rates should
    # produce the same position. Cancel the scheduled frames between samples.
    positions = ev("""()=>{
        const results=[];
        for(const hz of [30,60,120]){
            SC.pos=0;SC.vel=0;SC.goal=1;SC.lt=100;
            for(let frame=1;frame<=hz/5;frame++){
                scTick(100+frame*1000/hz);
                cancelAnimationFrame(SC.raf);SC.raf=0
            }
            results.push(SC.pos)
        }
        SC.goal=null;SC.vel=0;
        return results
    }""")
    assert max(positions)-min(positions)<1e-6 and .58<positions[0]<.61
    assert ev("""()=>{
        for(const pos of [-19,-1,0,1,18,565]){
            SC.pos=pos;scPlace();
            const cards=sc_track.querySelectorAll('.on');
            if(cards.length!==1||+cards[0].dataset.i!==scMod(pos,SC.n))return false;
            const r=cards[0].getBoundingClientRect(),stage=sc_track.getBoundingClientRect();
            if(Math.abs(r.left+r.width/2-stage.left-stage.width/2)>1)return false;
        }
        return true
    }""")
    ev("commits.length=0;scGo(1);scGo(1);scGo(-1)")
    wait("SC.goal==null && commits.length")
    assert ev("SC.pos===566 && commits.length===1")
    # Only the Manage view needs the reorder strip. Short sets should move
    # their original nodes around the ring without ever repeating an item.
    ev("""()=>{
      window.manifest=JSON.parse(covers.showcase);
      window.showCount=n=>{
        covers.showcase=JSON.stringify(manifest.slice(0,n));
        renderShowcase();clearInterval(SC.t)
      }
    }""")
    for count in [1,2,3,4,5,6,9,18]:
        result = ev("""n=>{
          showCount(n);
          const nodes=[...sc_track.querySelectorAll('img')];
          const ids=nodes.map(img=>img.parentElement.dataset.i);
          if(nodes.length!==SC.S||nodes.length>n||sc_order.children.length)return 'extra images';
          const saved=covers.showcase;
          for(let step=-8*n;step<=8*n;step++){
            SC.pos=step/4;scPlace();
            const cards=[...sc_track.children],seen=cards.map(card=>card.dataset.i);
            if(new Set(seen).size!==SC.S)return 'repeated image';
            if(cards.some((card,i)=>card.querySelector('img')!==nodes[i]||
              (SC.S===n&&seen[i]!==ids[i])||card.style.transform.includes('NaN')))return 'slot changed';
            const focus=sc_track.querySelector('.on');
            if(+focus.dataset.i!==scMod(Math.round(SC.pos),n))return 'wrong image';
            if(step%4===0){
              const r=focus.getBoundingClientRect(),outer=sc_track.getBoundingClientRect();
              if(Math.abs(r.left+r.width/2-outer.left-outer.width/2)>1)return 'off centre'
            }
          }
          scSettle();
          if(covers.showcase!==saved)return 'changed saved items';
          sc_man.click();
          if(sc_order.children.length!==(n>1?n:0))return 'missing reorder cards';
          sc_man.click();
          return sc_order.children.length?'retained thumbnails':'ok'
        }""",count)
        assert result == 'ok', (count,result)
    ev("showCount(2);SC.pos=1;scPlace();scSettle();scGo(1)")
    wait('SC.pos===2 && SC.goal==null && SC.i===0')
    ev("scGo(-1)")
    wait('SC.pos===1 && SC.goal==null && SC.i===1')
    ev("scOpen()")
    wait("sc_vi.naturalWidth && sc_vi.src===scU.get('art1').u")
    ev("sc_view.close()")
    wait("!sc_vi.hasAttribute('src')")
    ev("showCount(0)")
    assert ev("!sc_track.children.length && !sc_order.children.length && !scU.size")
    assert not errors, errors


if __name__ == '__main__':
    handler = partial(Handler, directory=str(Path(__file__).resolve().parents[1]))
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=which('chromium'), args=[
            '--no-proxy-server', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'])
        page = browser.new_page(has_touch=True,device_scale_factor=2, viewport={'width': 1100, 'height': 800})
        page.set_default_timeout(5500)
        check(page, f'http://127.0.0.1:{server.server_port}/')
        browser.close()
        server.shutdown()
