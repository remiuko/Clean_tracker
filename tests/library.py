"""Run with python tests/library.py after installing Playwright and Chromium."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from shutil import which
from threading import Thread

from playwright.sync_api import sync_playwright


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def profile_menu(page):
    avatar = page.locator('#um_me')
    menu = page.locator('#um_pop')
    profile = menu.locator('[data-go=profile]')
    avatar.tap()
    menu.wait_for(state='visible')
    avatar.tap()
    menu.wait_for(state='hidden')
    avatar.click()
    profile.click()
    page.wait_for_selector('#me #profile h2')
    assert menu.is_hidden()
    # Reselecting the current page does not fire hashchange.
    avatar.tap()
    profile.tap()
    assert menu.is_hidden()
    page.evaluate("location.hash=''")
    page.wait_for_selector('#lib')


def profile_layout(page):
    page.emulate_media(reduced_motion="reduce")
    page.set_viewport_size(dict(width=1100, height=820))
    page.evaluate("""()=>{
        localStorage.setItem('shelf_wmx',JSON.stringify({um_dlg:{l:15,t:40,w:620,h:720}}));
        localStorage.setItem('shelf.ui.mode','light');
        location.hash='';
    }""")
    page.reload()
    page.wait_for_function('ready')
    page.evaluate("""()=>{
        const ratings={art:7,story:7,characters:7,world:7};
        list=['One','Two'].map((title,i)=>clean({
            title,kind:TRK.def(),added:i+1,...ratings,
            reviews:i?[{...ratings,ch:1}]:[
                {...ratings,ch:4,story:8,text:'Long '.repeat(40),good:['Art']},
                {...ratings,ch:5,bad:['Slow pacing']}
            ]
        }));
        ARENA.import({eloVersion:2,series:{},log:Array.from({length:15},()=>({
            aId:'a1',bId:'a2',pillar:'art',outcome:'A',scoreA:6,scoreB:7
        }))});
        draw();
        document.querySelector('#ar_b').click();
    }""")
    page.wait_for_selector('#ar_dlg .ar_duel')
    assert 'Diagnostics' not in page.locator('#ar_dlg').inner_text()
    page.locator('#ar_dlg [data-o=CLOSE]').click()
    page.evaluate("location.hash='me/settings'")
    page.wait_for_selector('#me_body[data-tab=settings]')
    assert page.locator('#me_body').evaluate("el=>getComputedStyle(el).backgroundColor!=='rgba(0, 0, 0, 0)'")
    section = page.locator('#me_body .um-diagnostics')
    assert not section.locator('div').inner_html()
    section.locator('summary').tap()
    section.locator('li').first.wait_for()
    assert 'Top blended picks' in section.inner_text()
    section.locator('summary').tap()
    assert section.locator('div').is_hidden()
    page.locator('#nav [data-nav=reviews]').tap()
    cards = page.locator('.studio-item article.review-card')
    cards.first.wait_for()
    assert cards.count() == 3 and cards.first.locator('[data-title-index]').get_attribute('data-title-index') == '0'
    assert cards.nth(1).locator('.no').inner_text() == 'Slow pacing'
    assert page.locator(".studio-item").first.evaluate("el=>getComputedStyle(el).backgroundColor!=='rgba(0, 0, 0, 0)'")

    page.evaluate("location.hash='me/settings'")
    page.locator('#me [data-go=io]').wait_for()
    # Import shares the Settings shell. It must not inherit or overwrite a saved size.
    dialog = page.locator('#um_dlg')
    page.locator('#um_set').tap()
    assert dialog.bounding_box()['height'] == 720
    dialog.locator('footer button').tap()
    page.locator('#me [data-go=io]').tap()
    assert dialog.locator('[data-window-size],.wmx-rz').count() == 0
    assert dialog.locator('#iobox button:visible').count() == 6
    before = dialog.bounding_box()
    assert before['height'] < 400 and before['width'] < 450
    assert abs(dialog.locator('footer').bounding_box()['y'] + dialog.locator('footer').bounding_box()['height']
               - before['y'] - before['height']) < 3
    page.keyboard.press('Alt+Shift+ArrowDown')
    assert dialog.bounding_box() == before
    dialog.locator('footer button').tap()
    page.locator('#um_set').tap()
    assert dialog.bounding_box()['height'] == 720
    assert dialog.locator('[data-window-size]').is_visible()
    dialog.locator('[data-pg=vis]').tap()
    transparent = "el=>getComputedStyle(el).backgroundColor==='rgba(0, 0, 0, 0)'"
    assert dialog.locator('.vis').evaluate(transparent)
    dialog.locator('footer button').tap()

    page.evaluate("location.hash=''")
    page.locator('#nx_customize').tap()
    groups = page.locator('#nx_customizer .nx-c-group')
    groups.first.wait_for()
    assert all(group.evaluate(transparent) for group in groups.all())
    page.locator('#nx_customizer [data-nx-close]').tap()
    page.set_viewport_size(dict(width=390, height=800))
    page.locator('#add').tap()
    actions = page.locator('#dlg .cover-actions')
    toggle = actions.locator('button')
    assert actions.locator('label').bounding_box()['y'] == toggle.bounding_box()['y']
    assert actions.bounding_box()['height'] < 50
    toggle.tap()
    assert page.locator('#cover-options').is_visible()
    toggle.tap()
    assert page.locator('#cover-options').is_hidden()
    with page.expect_file_chooser() as chooser:
        actions.locator('label').tap()
    chooser.value.set_files(str(Path(__file__).resolve().parents[1] / 'drop-color.png'))
    page.wait_for_selector('#frame #prev:visible')
    toggle.tap()
    for width in (390, 320, 1024):
        page.set_viewport_size(dict(width=width, height=800))
        assert actions.evaluate('el=>el.scrollWidth<=el.clientWidth+1')
        assert page.locator('#cover-options').evaluate('el=>el.scrollWidth<=el.clientWidth+1')


def exercise(page):
    ev = page.evaluate

    def reload():
        page.reload()
        page.wait_for_function("ready && list.length===80")
        page.wait_for_timeout(350)  # allow reading log and undo initialisation

    def saved():
        page.wait_for_function("!writing")
        assert ev("!SYNC.pe")

    # Simulate an installation from before incremental saves.
    ev("""async () => {
        const items=Array.from({length:80},(_,i)=>clean({
            kind:TRK.def(),title:'Title '+i,read:i,cover:'sample',
            status:i%2?'Reading':'Completed'
        }));
        await run('readwrite',s=>{
            s.put({d:document.createElement('canvas').toDataURL()},'data/users/me/shelf/covers/sample');
            return s.put({items},'data/users/me/shelf')
        })
    }""")
    reload()
    first = page.locator('#list article[data-open="1"]')
    first.scroll_into_view_if_needed()
    page.wait_for_function("""() => {
        const images=[...document.querySelectorAll('#list img')];
        return images.some(i=>!i.hasAttribute('src')) && images.some(i=>i.naturalWidth)
    }""")
    first.evaluate("""card=>{
        window.originalImage=card.querySelector('img');
        card.querySelector('[data-k=plus]').click()
    }""")
    saved()
    assert first.evaluate("card=>card.querySelector('img')===originalImage")
    assert ev("list[1].read==2")
    # First write upgrades the old document. Subsequent edits only update a slot.
    ev("list[1].read=3;save()")
    saved()
    assert ev("async()=> (await run('readonly',s=>s.get('data/users/me/shelf/edits/1'))).item.read==3")
    ev("so='title';tab='Reading';selOn=true;draw()")
    assert page.locator("#list article").count() == 40
    assert first.locator(".nx-q").is_hidden()
    ev("tab='';selOn=false;view='rows';draw()")
    assert page.locator("#list article.row").count() == 42
    page.click('#library-pages [data-page="2"]')
    assert page.locator("#list article.row").count() == 38
    page.click('#library-pages [data-page="1"]')
    ev("for(let i=0;i<12;i++){list[i%3].read++;save()}")
    saved()
    reload()
    assert ev("list.slice(0,3).map(m=>+m.read)") == [4, 7, 6]
    ev("list.pop();save()")
    saved()
    ev("document.querySelector('#ud [data-ud=\"1\"]').click()")
    saved()
    assert ev("list.length===80")
    ev("list[1].read=42;save()")
    saved()
    ev("async()=>{window.backup=await FULLBACKUP.build()}")
    ev("list[1].read=50;save()")
    saved()
    ev("async()=>FULLBACKUP.restore(backup)")
    # A stale tab adds its new edit to the restored version without undoing the restore.
    ev("list[2].read=55;save()")
    saved()
    reload()
    assert ev("list[1].read==42 && list[2].read==55 && !!covers.sample")



def interactions(page):
    ev = page.evaluate
    page.set_viewport_size({"width": 390, "height": 820})
    ev("""() => {
        view='grid'; so='title';
        list.forEach((m,i)=>m.story=10-i/10);
        draw()
    }""")
    for reduced, selector in [
        (False, '#list [data-open="32"] .cv'),
        (True, '#shelf-ranking a:nth-child(8) .shelf-art'),
    ]:
        page.emulate_media(reduced_motion='reduce' if reduced else 'no-preference')
        card = page.locator(selector)
        card.evaluate("n=>n.scrollIntoView({block:'center',inline:'center'})")
        page.wait_for_timeout(400)
        before = card.bounding_box()
        card.tap()
        page.wait_for_selector('#page .title-hero')
        assert ev("scrollY===0")
        assert ev("document.querySelector('.book-info').getAnimations().length") == int(not reduced)
        if reduced:
            page.go_back()
        else:
            page.locator('#page .back').tap()
        page.wait_for_selector('#lib')
        page.wait_for_timeout(350)
        after = card.bounding_box()
        assert all(abs(before[k]-after[k]) < 3 for k in ('x','y')), (before,after)

    page.set_viewport_size({"width": 1100, "height": 880})
    page.locator('#um_set').tap()
    dialog = page.locator('#um_dlg')
    assert dialog.evaluate("el=>!el.getAnimations().length")
    page.emulate_media(reduced_motion='no-preference')
    # A hold gives feedback. Moving away must release it without a click.
    size_button = dialog.locator('[data-window-size]')
    bounds = size_button.bounding_box()
    page.mouse.move(bounds['x']+15,bounds['y']+15)
    page.mouse.down()
    page.wait_for_timeout(130)
    assert size_button.evaluate("el=>parseFloat(getComputedStyle(el).scale)<1")
    page.mouse.move(bounds['x']-70,bounds['y']+15)
    page.mouse.up()
    assert size_button.evaluate("el=>!el.getAnimations().some(a=>a.effect.getKeyframes()[0].scale)")
    # Retarget during maximise. The rendered rectangle and its velocity
    # should remain continuous until the restore spring takes over.
    assert size_button.evaluate("""button=>{
        const dialog=button.closest('dialog');
        button.click();
        const animation=dialog.getAnimations()[0];
        animation.pause();
        animation.currentTime=52;
        const before=dialog.getBoundingClientRect();
        const speed=shelfMotion.sample(dialog)[2].velocity;
        button.click();
        const after=dialog.getBoundingClientRect();
        return Math.abs(before.width-after.width)<1 && Math.abs(speed)>1 &&
            shelfMotion.sample(dialog)[2].velocity===speed
    }""")
    def await_geometry():
        dialog.evaluate("el=>Promise.allSettled(el.getAnimations().map(a=>a.finished))")
    await_geometry()
    original = dialog.bounding_box()
    size_button.tap()
    await_geometry()
    assert abs(dialog.bounding_box()['width']-1084)<2
    size_button.tap()
    await_geometry()
    assert abs(dialog.bounding_box()['width']-original['width'])<2
    header = dialog.locator(':scope > header').bounding_box()
    x, y = header['x']+100, header['y']+header['height']/2
    page.mouse.move(x,y)
    page.mouse.down()
    page.mouse.move(x+60,y,steps=5)
    page.mouse.up()
    assert abs(dialog.bounding_box()['x']-original['x']-60)<2
    assert ev("!document.documentElement.classList.contains('wmx-busy')")



def gestures(page):
    """Exercise actual touch sequences rather than dispatching synthetic clicks."""
    cdp = page.context.new_cdp_session(page)
    ev = page.evaluate

    def touch(kind, *points):
        cdp.send('Input.dispatchTouchEvent', {
            'type': 'touch'+kind,
            'touchPoints': [{'x': x, 'y': y} for x, y in points],
        })

    def drag(x, y, dx, dy):
        touch('Start', (x, y))
        for step in range(1, 9):
            touch('Move', (x+dx*step/8, y+dy*step/8))
        page.wait_for_timeout(65)
        touch('End')
        page.wait_for_timeout(360)

    for trigger, selector in [('#um_set', '#um_dlg'), ('#nx_customize', '#nx_customizer')]:
        dialog = page.locator(selector)
        if not dialog.is_visible():
            page.locator(trigger).tap()
        dialog.wait_for(state="visible")
        page.wait_for_timeout(350)
        rect = dialog.bounding_box()
        x, y = rect['x']+rect['width']/2, rect['y']+12
        drag(x, y, 0, 40)
        assert abs(dialog.bounding_box()['y']-rect['y'])<2
        drag(x, y, 0, 160)
        assert dialog.is_hidden()

    card = page.locator('#list [data-open="1"] .cv')
    def hold():
        card.evaluate("n=>n.scrollIntoView({block:'center'})")
        page.wait_for_timeout(400)
        rect = card.bounding_box()
        touch('Start', (rect['x']+40, rect['y']+68))
        page.wait_for_timeout(560)
        touch('End')
        page.wait_for_timeout(220)

    hold()
    assert page.locator('.cover-preview').is_visible()
    assert ev("!location.hash")
    page.locator('.nx-menu [data-a=open]').tap()
    page.wait_for_selector('#page .title-hero')
    page.wait_for_timeout(400)
    hero = page.locator('#page .title-hero').bounding_box()
    x, y = hero['x']+6, hero['y']+34
    drag(x, y, 60, 0)
    assert ev("location.hash===titleLink(list[1])")
    # The composer now lives in Reviews. A swipe must not lose an active draft.
    page.locator('#page [data-studio=write]').tap()
    editor = page.locator('#review-editor')
    editor.locator('[data-d=text]').fill('Keep this review')
    rect = editor.bounding_box()
    drag(rect['x']+42, rect['y']+108, 265, 0)
    assert ev("location.hash==='#data/reviews'")
    assert editor.locator('[data-d=text]').input_value() == 'Keep this review'
    editor.locator('[data-rv=draft]').tap()
    page.go_back()
    page.wait_for_selector('#page .title-hero')
    ev("scrollTo(0,0)")
    page.wait_for_timeout(400)
    hero = page.locator('#page .title-hero').bounding_box()
    x, y = hero['x']+6, hero['y']+34
    drag(x, y, 265, 0)
    assert ev("!location.hash")
    assert ev("""() => {
        document.querySelector('#tabs [data-t=Reading]').click();
        return tab==='Reading' && !!document.querySelector('#tabs .segment-indicator')
    }""")
    ev("tab='';so='manual';draw()")
    hold()
    assert page.locator('.cover-preview').count()==0
    ev("location.hash='';so='score';selOn=true;draw()")
    page.wait_for_selector('#lib')
    hold()
    assert page.locator('.cover-preview').count()==0


def title_page(page):
    ev = page.evaluate
    page.set_viewport_size({"width": 1366, "height": 820})
    ev("""() => {
        selOn=false;
        list=['JP','KR','CN','novel','unknown'].map((title,i)=>clean({
            title,al:i+1,kind:TRK.def(),genre:'Drama',read:47,goalChapter:80,
            desc:'A long synopsis with several chapters. '.repeat(80),
            journal:[{ch:21,text:'Remember this',t:1000}],
            reviews:[9,6,4].map((v,j)=>({id:'r'+j,ch:21,t:1000+j,story:v,
                art:v,world:v,characters:v,text:'Review '+j,good:[],bad:[],attachments:[]}))
        }));
        localStorage.setItem('shelf.ui.layout', JSON.stringify({blocks:{reviews:{h:120},hd:{h:120},desc:{h:220}}}));
        save()
    }""")
    page.wait_for_function("!writing")
    page.reload()
    page.wait_for_function("ready && list.length===5")

    def catalogue(route):
        query = route.request.post_data_json['query']
        if 'Media(id:' in query:
            return route.fulfill(json={'data':{'Media':{'id':1}}})
        assert 'countryOfOrigin' in query and 'format' in query
        media = [dict(id=i+1, format='NOVEL' if i==3 else 'MANGA', countryOfOrigin=c)
                 for i,c in enumerate(['JP','KR','CN','JP',None])]
        route.fulfill(json={'data':{'Page':{'media':media}}})

    page.route('https://graphql.anilist.co/**', catalogue)
    page.locator('#sync_b').click()
    page.wait_for_function("!SYNC.al && !writing && list[0].mediaType==='Manga'")
    assert ev('list.map(autoType)') == ['Manga','Manhwa','Manhua','Novel','Unknown']
    ev("location.hash='t-0'")
    page.wait_for_selector('#page .review-summary')
    assert not page.locator('#page .reader-verdict,#page .reviewbox,#page .review-card').count()
    assert page.locator('#page .type-group span').inner_text() == 'Manga'
    assert not page.locator('.plan-summary,.journal-preview').count()
    assert page.locator('#page .review-list .rvch').is_visible()
    assert page.get_by_role('button', name='Title hub', exact=True).is_visible()
    for count in [0, 1, 2, 3]:
        heading = ev("""n=>{
            const m={...list[0],reviews:list[0].reviews.slice(0,n)};
            const node=document.createElement('div');
            node.innerHTML=reviewsUI(m,reviewStats(m.reviews));
            return node.querySelector('.feed-head h3').textContent
        }""", count)
        assert heading == f"{count} review" + ("" if count == 1 else "s")
    for width in [1366,820,390]:
        page.set_viewport_size({'width':width,'height':820})
        assert ev("""() => document.body.scrollWidth<=innerWidth &&
            [...document.querySelectorAll('.review-feed,.reader-verdict,.review-list')]
            .every(n=>n.clientHeight>=n.scrollHeight-1)""")
        assert ev("""()=>{
            const summary=document.querySelector('#page .synopsis');
            const hero=document.querySelector('#page .title-hero');
            return summary.scrollHeight>summary.clientHeight &&
                getComputedStyle(hero).overflowY==='visible' &&
                getComputedStyle(summary).overflowY==='hidden'
        }""")
    summary=page.locator('#page .dsc summary')
    preview=summary.bounding_box()['height']
    summary.tap()
    assert summary.bounding_box()['height']>preview
    summary.tap()
    assert summary.bounding_box()['height']==preview
    page.locator('#page [data-p=edit]').click()
    page.locator('#dlg [name=typeOverride]').select_option('Webnovel')
    assert not page.locator('#dlg [name=read]').is_visible()
    page.locator('[data-editor=journal]').click()
    assert page.locator('[data-note]').input_value() == 'Remember this'
    page.locator('#dlg [value=save]').click()
    page.wait_for_function("!writing && list[0].typeOverride==='Webnovel'")
    ev("syncRun()")
    page.wait_for_function("!writing")
    assert ev("!SYNC.pe")
    page.goto(page.url.split('#')[0] + '?reopen')
    page.wait_for_function("ready && list.length===5", timeout=15000)
    ev("location.hash='t-0'")
    page.wait_for_selector('#page .type-group')
    assert page.locator('#page .type-group span').inner_text() == 'Webnovel'
    assert ev('list[1].mediaType') == 'Manhwa'
    assert ev('[list[0].read,list[0].goalChapter,list[0].journal[0].text]') == [47,80,'Remember this']


def studio_controls(page):
    page.evaluate("location.hash=''")
    page.reload()
    page.wait_for_function('ready')
    page.evaluate("""()=>{
        list=[0,1,2].map(i=>clean({title:'Book '+i,kind:TRK.def(),status:'Reading',
            genre:i?'Drama':'Thriller',read:10,latest:i===2?10:12,
            readAt:i?Date.now():1,added:1,updated:Date.now()}));
        save()
    }""")
    page.locator('#tabs [data-p]').tap()
    assert page.locator('#list article').count() == 2
    page.locator('#fb').tap()
    page.locator('#stale').check()
    assert page.locator('#list article').count() == 1
    assert page.locator('#fb .fb-cnt').inner_text() == '1'
    page.locator('#more_clr').tap()
    assert page.locator('#list article').count() == 3
    page.evaluate("if(!more.hidden)fb.click()")
    page.locator('#views [data-v=rows]').tap()
    page.locator('.row-step [data-step="1"]').first.tap()
    assert page.evaluate('list[0].read') == 11
    page.locator('.nx-undo').tap()
    assert page.evaluate('list[0].read') == 10
    page.keyboard.press('Control+k')
    search = page.locator('#nx_k input')
    search.fill('thriller')
    assert 'Book 0' in page.locator('#nx_k .res').inner_text()
    search.fill('add a title')
    page.keyboard.press('Enter')
    page.locator('#al_q').fill('Custom title')
    page.locator('#al_manual').tap()
    assert page.locator('#f [name=title]').input_value() == 'Custom title'
    page.locator('#dlg .ed-more summary').tap()
    assert page.locator('#dlg [name=link]').is_visible()
    page.locator('#dlg [value=save]').tap()
    page.wait_for_function("list.at(-1).title==='Custom title'")
    page.evaluate('open_(3)')
    page.locator('#del').tap()
    page.locator('#del').tap()
    assert page.evaluate('list.length') == 3
    page.locator('.nx-undo').tap()
    assert page.evaluate('list[3].title') == 'Custom title'


if __name__ == "__main__":
    handler = partial(Handler, directory=str(Path(__file__).resolve().parents[1]))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        url = f"http://127.0.0.1:{server.server_port}/"
        browser = pw.chromium.launch(executable_path=which("chromium"))
        page = browser.new_page(service_workers="block", has_touch=True)
        page.set_default_timeout(6000)
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.route("**/*", lambda r: r.continue_() if r.request.url.startswith(url) else r.abort())
        page.goto(url)
        page.wait_for_function("ready")
        profile_menu(page)
        exercise(page)
        interactions(page)
        gestures(page)
        title_page(page)
        profile_layout(page)
        studio_controls(page)
        assert not errors, errors
        browser.close()
        server.shutdown()
