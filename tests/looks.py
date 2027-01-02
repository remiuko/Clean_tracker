"""Check the iPad and desktop layout and that light mode stays readable, with synthetic artwork."""
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from shutil import which
from threading import Thread
from playwright.sync_api import sync_playwright
from library import Handler

# Contrast of an element's text against a white page: every surface checked here is near white.
INK = """s=>{const e=[...document.querySelectorAll(s)].find(x=>x.offsetWidth);if(!e)return 'missing '+s;
    const c=document.createElement('canvas').getContext('2d');c.fillStyle=getComputedStyle(e).color;c.fillRect(0,0,1,1);
    const [r,g,b]=[...c.getImageData(0,0,1,1).data].map(v=>(v/=255)<=.03928?v/12.92:((v+.055)/1.055)**2.4);
    return 1.05/(.2126*r+.7152*g+.0722*b+.05)}"""


def readable(page, *selectors):
    for s in selectors:
        ratio = page.evaluate(INK, s)
        assert not isinstance(ratio, str) and ratio >= 4.5, (s, ratio)


def check(page):
    page.wait_for_function('ready')
    page.evaluate("""()=>{
        const c=document.createElement('canvas');c.width=180;c.height=240;
        const x=c.getContext('2d');x.fillStyle='#ec3424';x.fillRect(0,0,180,240);covers.art=c.toDataURL();
        list=Array.from({length:8},(_,i)=>clean({title:'Title '+i,kind:TRK.def(),added:i+1,cover:'art',
            ch:10+i,total:40,status:'Reading',rating:8}));
        draw()}""")
    card = page.locator('#list article').first
    cover, more = card.locator('.cv').bounding_box(), card.locator('[data-k="more"]').bounding_box()
    assert more['y'] >= cover['y'] + cover['height'] - 1, 'card buttons cover the artwork'
    page.click('#fb')
    panel = page.locator('#more').bounding_box()
    assert panel['width'] >= 400, panel
    label = page.locator('#more label').first
    assert label.evaluate("e=>e.scrollHeight<=e.clientHeight+1"), 'filter labels overlap'
    page.click('#fb')
    readable(page, '#list article h2', '#fb', '#nav .nl button')
    page.evaluate("location.hash=titleLink(list[0])")
    page.wait_for_function("document.querySelector('#page .cover-glow')?.style.getPropertyValue('--glow')")
    readable(page, '#page .title-hero h2', '#page .title-metrics')
    for fields, expected in (
        ("latest:135,total:'',read:120,rel:'Ongoing'", 'Latest chapter 135 You’re on 120 15 new'),
        ("latest:12.3,total:'',read:12.1,rel:'Ongoing'", 'Latest chapter 12.3 You’re on 12.1 0.2 new'),
        ("latest:135,total:'',read:135,rel:'Ongoing'", 'Latest chapter 135 All caught up'),
        ("latest:135,total:'',read:'',rel:'Ongoing'", 'Latest chapter 135 Not started'),
        ("latest:179,total:179,read:100,rel:'Completed'", 'Final chapter 179 You’re on 100 79 new'),
        ("latest:'',total:40,read:10,rel:'Ongoing'", 'Total chapters 40 You’re on 10 30 left'),
        ("latest:'',total:'',read:10,rel:'Ongoing'", 'You’re on chapter 10'),
        ("latest:'',total:'',read:'',rel:'Ongoing'", '')):
        got = page.evaluate("f=>{Object.assign(list[0],f);window.page();"
                            "return [...document.querySelectorAll('#page .title-chapters span')].map(e=>e.textContent).join(' ')}",
                            page.evaluate('()=>({' + fields + '})'))
        assert got == expected, (fields, got)
    page.evaluate("()=>{Object.assign(list[0],{latest:135,total:'',read:120});window.page()}")
    readable(page, '#page .title-chapters .newest', '#page .title-chapters .left')
    for width in (820, 1180, 1440):
        page.set_viewport_size({'width': width, 'height': 820})
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth"), width
    page.evaluate("document.querySelector('[data-nav=profile]').click()")
    page.wait_for_function("document.querySelector('#profile')?.offsetWidth")
    for width in (820, 1180, 1440):
        page.set_viewport_size({'width': width, 'height': 820})
        got = page.evaluate("document.querySelector('#profile').offsetWidth")
        assert got > width * .55, ('profile is squeezed', width, got)


if __name__ == '__main__':
    repo = Path(__file__).resolve().parents[1]
    with ThreadingHTTPServer(('127.0.0.1', 0), partial(Handler, directory=repo)) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=which('chromium'))
        page = browser.new_page(viewport={'width': 1180, 'height': 820}, service_workers='block')
        page.add_init_script("localStorage.setItem('shelf.ui.mode','light')")
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.goto(f'http://127.0.0.1:{server.server_port}/')
        check(page)
        assert not errors, errors
        browser.close()
    print('PASS: looks')
