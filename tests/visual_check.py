"""Every listed effect and background: speed, clean-up, the Plugin Lab preview, and the starters in tools/new.mjs."""
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from shutil import copytree, ignore_patterns, which
from statistics import median
from subprocess import run
from tempfile import TemporaryDirectory
from threading import Thread
import os

from playwright.sync_api import sync_playwright
from library import Handler

ROOT = Path(__file__).resolve().parents[1]
# Milliseconds to draw one frame at iPad size. At 30 frames a second a frame lasts 33 ms. Test machines
# draw without a graphics chip, so an iPad should be well under this. Topology is the heaviest, at about 24.
DRAW_LIMIT = 33
# Cost per pixel compared with a plain shader of 40 noise samples, so the machine's own speed cancels out.
# Sky is the heaviest, at about 4.5.
SHADER_LIMIT = 6

SHADER_COST = """()=>{
    const canvas=document.createElement('canvas'),gl=canvas.getContext('webgl');
    canvas.width=canvas.height=256;gl.viewport(0,0,256,256);
    const real=HTMLCanvasElement.prototype.getContext;
    const compile=(type,source)=>{const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);return s};
    const vertex=compile(gl.VERTEX_SHADER,'attribute vec2 aPos;void main(){gl_Position=vec4(aPos,0.0,1.0);}');
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    window.cost=source=>{
        const p=gl.createProgram();gl.bindAttribLocation(p,0,'aPos');
        gl.attachShader(p,vertex);gl.attachShader(p,compile(gl.FRAGMENT_SHADER,source));gl.linkProgram(p);
        if(!gl.getProgramParameter(p,gl.LINK_STATUS))return null;
        gl.useProgram(p);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
        const at=name=>gl.getUniformLocation(p,name);
        gl.uniform2f(at('uRes'),256,256);gl.uniform1f(at('uTime'),9);gl.uniform1f(at('uIntensity'),1);
        for(const name of ['uZenith','uMid','uCloudLit','uSun','uHorizon'])gl.uniform3f(at(name),.3,.5,.8);
        const pixel=new Uint8Array(4),times=[];
        for(let i=0;i<7;i++){
            const start=performance.now();
            gl.drawArrays(gl.TRIANGLE_STRIP,0,4);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
            times.push(performance.now()-start)
        }
        return times.slice(1).sort((a,b)=>a-b)[2]
    };
}"""


def open_page(browser, url, errors):
    context = browser.new_context(service_workers='block', viewport=dict(width=1180, height=820), device_scale_factor=2)
    context.set_default_timeout(15000)
    context.route('**/*', lambda r: r.continue_() if r.request.url.startswith((url, 'data:', 'blob:')) else r.abort())
    context.add_init_script("localStorage.setItem('shelf.ui.anim','on');localStorage.setItem('ct.shelf.ui.anim','on')")
    page = context.new_page()
    # Playwright's own set-up script fails inside the Lab's sandboxed previews.
    page.on('pageerror', lambda e: None if 'document is sandboxed' in str(e) or 'context is sandboxed' in str(e) else errors.append(f'{e}\n{e.stack}'))
    page.goto(url)
    page.wait_for_function('ready && window.FX')
    return page


def check_speed(page):
    """Draws every canvas visual by hand, and compares every shader with the plain one."""
    page.evaluate(SHADER_COST)
    visuals = page.evaluate("VISUALS.all().map(({id,name,kind})=>({id,name,kind}))")
    assert len(visuals) >= 2
    plain = """precision highp float;uniform vec2 uRes;
        float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
        void main(){float s=0.;for(int i=0;i<40;i++)s+=h(gl_FragCoord.xy/uRes+float(i));gl_FragColor=vec4(s/40.);}"""
    base = median(page.evaluate("s=>[cost(s),cost(s),cost(s)]", plain))
    for visual in visuals:
        if visual['kind'] == 'shader':
            time = page.evaluate("id=>cost(VISUALS.get(id).shader.fragment(SHADER.glsl))", visual['id'])
            assert time, f"{visual['name']} does not compile"
            ratio = time / base
            print(f"  {visual['name']}: {ratio:.2f} times the plain shader")
            assert ratio <= SHADER_LIMIT, f"{visual['name']} costs {ratio:.1f} times the plain shader. Use fewer loops or noise calls."
        elif visual['kind'] == 'canvas':
            time = page.evaluate("""async id=>{
                const host=document.createElement('div');
                host.style.cssText='position:fixed;inset:0;width:1180px;height:820px';
                document.body.append(host);FX.preview(id,host);
                await new Promise(done=>setTimeout(done,3000));
                const result=await effectLoop.measure(1200);
                const live=!!host.querySelector('canvas');FX.preview();
                const left=host.querySelectorAll('canvas').length;host.remove();
                return {...result,live,left}
            }""", visual['id'])
            print(f"  {visual['name']}: {time['draw']:.1f} ms a frame")
            assert time['live'] and time['drawn'] > 3, (visual, time)
            assert time['left'] == 0, f"{visual['name']} leaves its canvas behind"
            assert time['draw'] <= DRAW_LIMIT, f"{visual['name']} takes {time['draw']:.0f} ms to draw a frame"


def check_lab(page):
    """The Lab shows the real visuals and puts everything back."""
    page.evaluate("()=>{scSetTpl(13,false);location.hash='data/lab'}")
    page.wait_for_selector('.vcheck-host canvas')
    assert page.locator('.vcheck [data-show]').count() == page.evaluate('VISUALS.all().length')
    shader = page.evaluate("VISUALS.all().find(v=>v.kind==='shader').id")
    page.locator(f'.vcheck [data-show="{shader}"]').click()
    page.wait_for_selector('.vcheck-host .fxcv')
    assert page.evaluate('SCP.tpl') == 13
    page.locator('[data-check=one]').click()
    page.wait_for_selector('.vcheck-stage.full')
    page.wait_for_selector('.vcheck-results li')
    assert page.locator('.vcheck-stage.full').count() == 0
    page.evaluate("location.hash=''")
    page.wait_for_function("!document.querySelector('.vcheck') && VISUALS.host.id==='sc_bg' && !document.querySelector('.fxcv')")


def check_starters(pw_browser, errors):
    """tools/new.mjs makes an effect and a theme that work without any edits."""
    with TemporaryDirectory() as folder:
        copy = Path(folder) / 'site'
        copytree(ROOT, copy, ignore=ignore_patterns('.git', 'node_modules', '_api', 'tests'))
        for kind, name in [('canvas', 'Test Dots'), ('shader', "Test Waves"), ('theme', "Test Night's Market")]:
            run(['node', str(copy / 'tools/new.mjs'), kind, name], check=True, capture_output=True,
                env={**os.environ, 'TRACKER_ROOT': f'{copy}/'})
        with ThreadingHTTPServer(('127.0.0.1', 0), partial(Handler, directory=str(copy))) as server:
            Thread(target=server.serve_forever, daemon=True).start()
            page = open_page(pw_browser, f'http://127.0.0.1:{server.server_port}/', errors)
            check_speed(page)
            made = page.evaluate("VISUALS.all().filter(v=>v.name.startsWith('test-')).map(v=>[v.label,v.group])")
            assert made == [['Test Dots', 'effects'], ['Test Waves', 'effects']], made
            page.evaluate("()=>{location.hash='';um_set.click();document.querySelector('#um_dlg [data-pg=theme]').click()}")
            page.locator('#um_dlg .um-card', has_text="Test Night's Market").click()
            assert page.locator('html').get_attribute('data-skin') == 'test-night-s-market'
            server.shutdown()


if __name__ == '__main__':
    with ThreadingHTTPServer(('127.0.0.1', 0), partial(Handler, directory=str(ROOT))) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=which('chromium'), args=['--enable-unsafe-swiftshader'])
        errors = []
        lab = open_page(browser, f'http://127.0.0.1:{server.server_port}/', errors)
        check_lab(lab)
        check_starters(browser, errors)
        assert not errors, errors
        browser.close()
        server.shutdown()
