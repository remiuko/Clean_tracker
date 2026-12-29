"""Local-only safety checks using a disposable browser and fake session."""
from pathlib import Path
from shutil import which
from urllib.parse import urlparse

from playwright.sync_api import sync_playwright


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=which('chromium'))
    page = browser.new_page(service_workers='block')
    calls = []

    def route(request):
        url = urlparse(request.request.url)
        if url.hostname == 'localhost':
            path = Path(__file__).resolve().parents[1] / (url.path.lstrip('/') or 'index.html')
            if path.is_file():
                return request.fulfill(path=path)
        if url.hostname and url.hostname.endswith('supabase.co'):
            calls.append(url.path)
        request.abort()

    page.route('**/*', route)
    page.add_init_script("""localStorage.setItem('ct.shelf.cloud.session',
        JSON.stringify({access:'synthetic',id:'test',exp:Date.now()+3600000}))""")
    page.goto('http://localhost/')
    page.wait_for_function('ready && !!window.FULLBACKUP')
    page.evaluate("""()=>{
        dispatchEvent(new Event('online'));
        document.dispatchEvent(new Event('visibilitychange'));
    }""")
    assert page.evaluate("""()=>['javascript:alert(1)','data:text/plain,test','//example.org','ftp://example.org']
        .every(link=>!readingUrl(link)&&!readingSite(link)) && !!readingSite('https://example.org')""")
    assert page.evaluate("""async()=>{
        localStorage.setItem('unrelated','keep');
        const snap=await FULLBACKUP.build();
        if('shelf.cloud.session' in snap.local)return false;
        localStorage.setItem('shelf.stale','keep on failure');
        const original=libraryStore.replace;
        let failed=false;
        libraryStore.replace=store=>{const req=store.get('test');store.transaction.abort();return req};
        try{await FULLBACKUP.restore(snap)}catch{failed=true}finally{libraryStore.replace=original}
        if(!failed||localStorage.getItem('shelf.stale')!=='keep on failure')return false;
        await FULLBACKUP.restore(snap);
        if(localStorage.getItem('shelf.stale')!==null||!localStorage.getItem('shelf.cloud.session'))return false;
        const host=document.createElement('div');
        cloudPanel(host);
        host.querySelector('button').click();
        return !localStorage.getItem('shelf.cloud.session')&&localStorage.getItem('unrelated')==='keep'
    }""")
    assert page.evaluate("""async()=>{
        await run('readwrite',store=>libraryStore.replace(store,[clean({title:'New revision'})]));
        const disk=await FULLBACKUP.build();
        list.push(clean({title:'Unsaved'}));
        pending=true;
        const recovery=await FULLBACKUP.build();
        pending=false;
        await push(list.map(m=>JSON.stringify(m)));
        const failedSave=await FULLBACKUP.build();
        if(!SYNC.pe||failedSave.library.at(-1)?.title!=='Unsaved')return false;
        return disk.library[0]?.title==='New revision' && recovery.library.at(-1)?.title==='Unsaved'
    }""")
    assert not calls, calls
    browser.close()
