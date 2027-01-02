"""Exercise storage isolation and migration using disposable synthetic browser data."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from shutil import which
from threading import Thread

from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[1]


class Handler(SimpleHTTPRequestHandler):
    def do_GET(self):
        if self.path == '/':
            body = b'<!doctype html><title>Migration test</title>'
            self.send_response(200)
            self.send_header('Content-Type', 'text/html; charset=utf-8')
            self.send_header('Content-Length', str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
        super().do_GET()

    def log_message(self, *args):
        pass


def seed(page, destination=False):
    page.evaluate("""async destination=>{
        const values={
          'manhwaShelf.preferences':'{"view":"grid"}',
          'manhwa.reader':'{"chapter":4}',
          'shelf.ui.theme':'Synthetic theme',
          'shelf.cloud.session':'synthetic-session',
          'shelf.cloud.meta':'synthetic-account',
          'manhwaShelf.v1':'unused legacy value',
          'manhwaShelf.v1.c':'unused legacy cover'
        };
        for(const [key,value] of Object.entries(values))localStorage.setItem(key,value);
        localStorage.setItem('unrelated.synthetic','untouched');
        const open=name=>new Promise((resolve,reject)=>{
          const request=indexedDB.open(name,1);
          request.onupgradeneeded=()=>request.result.createObjectStore('d');
          request.onsuccess=()=>resolve(request.result);
          request.onerror=()=>reject(request.error)
        });
        const legacy=await open('manhwa-shelf');
        const records=[
          [{items:[{title:'Synthetic legacy title',status:'Reading'}],incremental:false},
            'data/users/me/shelf'],
          [{d:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jU5kAAAAASUVORK5CYII='},
            'data/users/me/shelf/covers/synthetic-title']
        ];
        await new Promise((resolve,reject)=>{
          const tx=legacy.transaction('d','readwrite');
          for(const [value,key] of records)tx.objectStore('d').put(value,key);
          tx.oncomplete=resolve;tx.onabort=tx.onerror=()=>reject(tx.error)
        });
        legacy.close();
        if(destination){
          const target=await open('clean-tracker');
          await new Promise((resolve,reject)=>{
            const tx=target.transaction('d','readwrite');
            tx.objectStore('d').put({note:'pre-existing destination record'},'synthetic-target-only');
            tx.oncomplete=resolve;tx.onabort=tx.onerror=()=>reject(tx.error)
          });
          target.close()
        }
    }""", destination)


def snapshot_local_storage(page, keys=None):
    return page.evaluate("""keys=>{
        const selected=keys||Object.keys(localStorage);
        return Object.fromEntries(selected.map(key=>[key,window.__nativeStorageGet.call(localStorage,key)]))
    }""", keys)


def snapshot_database(page, name):
    return page.evaluate("""name=>new Promise((resolve,reject)=>{
        const request=indexedDB.open(name);
        request.onerror=()=>reject(request.error);
        request.onsuccess=()=>{
          const db=request.result;
          if(!db.objectStoreNames.contains('d')){db.close();resolve([]);return}
          const tx=db.transaction('d','readonly'),store=tx.objectStore('d');
          const keys=store.getAllKeys(),values=store.getAll();
          tx.oncomplete=()=>{db.close();resolve(keys.result.map((key,i)=>[key,values.result[i]]))};
          tx.onabort=tx.onerror=()=>reject(tx.error)
        }
    })""", name)


def migrate(page, origin):
    page.add_script_tag(url=f'{origin}/js/core/isolate.js')
    return page.evaluate("window.CT_DB.then(db=>db.name)")


def assert_sources_unchanged(page, local, database):
    assert snapshot_local_storage(page, list(local)) == local, (
        'Migration changed an original localStorage value'
    )
    assert snapshot_database(page, 'manhwa-shelf') == database, (
        'Migration changed the original IndexedDB records'
    )


def run_scenario(browser, origin, scenario):
    context = browser.new_context()
    page = context.new_page()
    page.add_init_script("window.__nativeStorageGet=Storage.prototype.getItem")
    page.goto(origin)

    if scenario == 'fresh install':
        page.evaluate("localStorage.setItem('unrelated.synthetic','untouched')")
        local = snapshot_local_storage(page)
        assert migrate(page, origin) == 'clean-tracker', 'Fresh install did not open the target database'
        assert page.evaluate("localStorage.getItem('ct.migrated')") == '1', (
            'Fresh install did not mark migration complete'
        )
        assert snapshot_database(page, 'clean-tracker') == [], 'Fresh install copied unexpected records'
        assert page.evaluate("localStorage.getItem('unrelated.synthetic')") == 'untouched'
        assert_sources_unchanged(page, local, [])

    elif scenario in ('legacy data and skipped credentials', 'transaction abort and retry',
                      'repeat launch after edits', 'existing target without flag'):
        seed(page, destination=scenario == 'existing target without flag')
        local = snapshot_local_storage(page)
        source = snapshot_database(page, 'manhwa-shelf')

        if scenario == 'transaction abort and retry':
            page.evaluate("""()=>{
                const put=IDBObjectStore.prototype.put;
                IDBObjectStore.prototype.put=function(...args){
                  const request=put.apply(this,args);
                  if(this.transaction.db.name==='clean-tracker'&&!window.__migrationAborted){
                    window.__migrationAborted=true;
                    this.transaction.abort()
                  }
                  return request
                }
            }""")
            page.add_script_tag(url=f'{origin}/js/core/isolate.js')
            error = page.evaluate("window.CT_DB.then(()=>null,e=>String(e))")
            assert error, 'Aborted target transaction unexpectedly succeeded'
            assert page.evaluate("localStorage.getItem('ct.migrated')") is None, (
                'Failed transaction incorrectly set the migration flag'
            )
            assert snapshot_database(page, 'clean-tracker') == [], (
                'Aborted target transaction left partial records'
            )
            assert_sources_unchanged(page, local, source)
            page.reload()
            assert migrate(page, origin) == 'clean-tracker', 'Retry did not open the target database'
            assert page.evaluate("localStorage.getItem('ct.migrated')") == '1', (
                'Successful retry did not set the migration flag'
            )
            assert snapshot_database(page, 'clean-tracker') == source, (
                'Successful retry did not copy all source records'
            )
            assert_sources_unchanged(page, local, source)

        elif scenario == 'repeat launch after edits':
            migrate(page, origin)
            page.evaluate("""async()=>{
                localStorage.setItem('shelf.ui.theme','Edited synthetic theme');
                const db=await CT_DB;
                await new Promise((resolve,reject)=>{
                  const tx=db.transaction('d','readwrite');
                  tx.objectStore('d').put({note:'edited after migration'},'synthetic-target-edit');
                  tx.oncomplete=resolve;tx.onabort=tx.onerror=()=>reject(tx.error)
                });
                db.close()
            }""")
            page.reload()
            assert migrate(page, origin) == 'clean-tracker', 'Second launch did not open the target database'
            assert page.evaluate("""()=>{
                const value=window.__nativeStorageGet.call(localStorage,'ct.shelf.ui.theme');
                return value==='Edited synthetic theme'
            }"""), 'Second launch overwrote an edited destination preference'
            target = snapshot_database(page, 'clean-tracker')
            assert ['synthetic-target-edit', {'note': 'edited after migration'}] in target, (
                'Second launch overwrote an edited destination record'
            )
            assert_sources_unchanged(page, local, source)

        elif scenario == 'existing target without flag':
            assert migrate(page, origin) == 'clean-tracker', 'Migration did not open the existing target database'
            target = snapshot_database(page, 'clean-tracker')
            assert ['synthetic-target-only', {'note': 'pre-existing destination record'}] in target, (
                'Migration removed a pre-existing target-only record'
            )
            assert all(record in target for record in source), (
                'Missing migration flag did not trigger the source copy'
            )
            assert page.evaluate("localStorage.getItem('ct.migrated')") == '1', (
                'Existing target migration did not set the flag'
            )
            assert_sources_unchanged(page, local, source)

        if scenario == 'legacy data and skipped credentials':
            assert migrate(page, origin) == 'clean-tracker', 'Legacy migration did not open the target database'
            assert snapshot_database(page, 'clean-tracker') == source, (
                'Migration did not preserve legacy titles and the original cover'
            )
            assert page.evaluate("""()=>{
                const get=window.__nativeStorageGet;
                return get.call(localStorage,'ct.manhwaShelf.preferences')==='{"view":"grid"}' &&
                  get.call(localStorage,'ct.manhwa.reader')==='{"chapter":4}' &&
                  get.call(localStorage,'ct.shelf.ui.theme')==='Synthetic theme' &&
                  get.call(localStorage,'ct.shelf.cloud.session')===null &&
                  get.call(localStorage,'ct.shelf.cloud.meta')===null &&
                  get.call(localStorage,'ct.manhwaShelf.v1')===null &&
                  get.call(localStorage,'ct.manhwaShelf.v1.c')===null &&
                  get.call(localStorage,'shelf.cloud.session')==='synthetic-session' &&
                  get.call(localStorage,'shelf.cloud.meta')==='synthetic-account'
            }"""), 'Legacy preferences, skipped cloud credentials, or excluded keys changed unexpectedly'
            assert_sources_unchanged(page, local, source)

    context.close()


if __name__ == '__main__':
    handler = partial(Handler, directory=str(ROOT))
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=which('chromium'), args=[
            '--no-proxy-server', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'])
        base = f'http://127.0.0.1:{server.server_port}'
        for case in (
            'fresh install',
            'legacy data and skipped credentials',
            'repeat launch after edits',
            'transaction abort and retry',
            'existing target without flag',
        ):
            try:
                run_scenario(browser, base, case)
            except AssertionError as error:
                raise AssertionError(f'{case}: {error}') from error
            print(f'PASS: {case}')
        browser.close()
        server.shutdown()
