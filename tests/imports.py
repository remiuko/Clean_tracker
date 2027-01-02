"""Import a Comix spreadsheet and AniList and MyAnimeList lists, with no outside network, in a disposable profile."""
import gzip
import json
from functools import partial
from http.server import ThreadingHTTPServer
from io import BytesIO
from pathlib import Path
from shutil import which
from threading import Thread
from xml.sax.saxutils import escape
from zipfile import ZIP_DEFLATED, ZipFile

from playwright.sync_api import sync_playwright
from library import Handler

MAIN = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'
REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
PACKAGE = 'http://schemas.openxmlformats.org/package/2006'
TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml'


def workbook(*sheets):
    """Build an .xlsx file. Text goes in the shared string table, as Excel saves it."""
    strings, files = [], {}

    def cell(ref, value):
        if value is None:
            return ''
        if isinstance(value, str):
            strings.append(value)
            return f'<c r="{ref}" t="s"><v>{len(strings) - 1}</v></c>'
        return f'<c r="{ref}"><v>{value}</v></c>'

    for n, rows in enumerate(sheets, 1):
        body = ''.join(f'<row r="{r}">' + ''.join(cell(f'{"ABCDEFG"[c]}{r}', v) for c, v in enumerate(row)) + '</row>'
                       for r, row in enumerate(rows, 1))
        files[f'xl/worksheets/sheet{n}.xml'] = f'<worksheet xmlns="{MAIN}"><sheetData>{body}</sheetData></worksheet>'
    ids = range(1, len(sheets) + 1)
    files['xl/sharedStrings.xml'] = f'<sst xmlns="{MAIN}">' + ''.join(
        f'<si><t xml:space="preserve">{escape(s)}</t></si>' for s in strings) + '</sst>'
    files['xl/workbook.xml'] = f'<workbook xmlns="{MAIN}" xmlns:r="{REL}"><sheets>' + ''.join(
        f'<sheet name="Sheet{n}" sheetId="{n}" r:id="rId{n}"/>' for n in ids) + '</sheets></workbook>'
    files['xl/_rels/workbook.xml.rels'] = f'<Relationships xmlns="{PACKAGE}/relationships">' + ''.join(
        f'<Relationship Id="rId{n}" Type="{REL}/worksheet" Target="worksheets/sheet{n}.xml"/>' for n in ids) + (
        f'<Relationship Id="rIdS" Type="{REL}/sharedStrings" Target="sharedStrings.xml"/></Relationships>')
    files['_rels/.rels'] = (f'<Relationships xmlns="{PACKAGE}/relationships"><Relationship Id="rId1" '
                            f'Type="{REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>')
    files['[Content_Types].xml'] = (
        f'<Types xmlns="{PACKAGE}/content-types"><Default Extension="rels" '
        'ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
        f'<Override PartName="/xl/workbook.xml" ContentType="{TYPE}.sheet.main+xml"/>'
        f'<Override PartName="/xl/sharedStrings.xml" ContentType="{TYPE}.sharedStrings+xml"/>' + ''.join(
            f'<Override PartName="/xl/worksheets/sheet{n}.xml" ContentType="{TYPE}.worksheet+xml"/>' for n in ids)
        + '</Types>')
    out = BytesIO()
    with ZipFile(out, 'w', ZIP_DEFLATED) as archive:
        for name, text in files.items():
            archive.writestr(name, '<?xml version="1.0" encoding="UTF-8"?>' + text)
    return out.getvalue()


def choose(page, name, data):
    page.locator('#file').set_input_files({'name': name, 'mimeType': '', 'buffer': data})


def check(page, url, outside):
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(url)
    page.wait_for_function('ready')
    # Search and drag sorting load without any other site.
    page.wait_for_function('!!(window.Fuse && window.Sortable)', timeout=5000)
    assert not any('cdnjs' in u for u in outside), outside

    page.evaluate("""()=>{
        list=[clean({title:'Kept Higher',read:50,status:'Reading',kind:TRK.def(),art:9}),
              clean({title:'Renamed Here',al:'105398',read:3,status:'Reading',kind:TRK.def(),
                     reviews:[{id:'r',t:5,ch:3,text:'Mine',art:8}]}),
              clean({title:'Not In Export',read:1,kind:TRK.def()})];
        return save()
    }""")
    before = page.evaluate('JSON.stringify(list)')

    # Files that are not a Comix export leave the library alone.
    for data in (b'not a spreadsheet', workbook([['name'], ['x']]), workbook([['title', 'chapter']]), workbook([])):
        page.evaluate("warn('')")
        choose(page, 'bad.xlsx', data)
        page.wait_for_function("document.body.innerText.includes('That file couldn’t be read')")
        assert page.evaluate('imp===null') and page.evaluate('JSON.stringify(list)') == before

    choose(page, 'Comix.XLSX', workbook([
        ['title', 'chapter', 'folder', 'url_al'],
        ['Kept Higher', 12, 'Reading', None],
        ['Solo & "Quotes" <b>ラノベ</b>', 12.5, 'Completed', 'https://anilist.co/manga/1/x'],
        [],
        ['Comix Name', 40, 'On Hold', 'https://anilist.co/manga/105398/x'],
        [1999, 0, 'Plan to Read', None],
        ['Text Chapter', '7', None, None],
    ], [['ignored'], ['second sheet']]))
    page.wait_for_function('imp')
    page.evaluate("document.querySelector('#rmd').close()")
    assert page.inner_text('#im') == 'Apply: 1 updated, 3 new'
    assert 'Kept Higher (50, Comix 12)' in page.inner_text('#note')
    page.evaluate("$('#im').click()")
    assert page.evaluate("list.map(m=>[m.title,String(m.read),m.status,String(m.al)])") == [
        ['Kept Higher', '50', 'Reading', ''],
        ['Renamed Here', '40', 'Backlog', '105398'],
        ['Not In Export', '1', page.evaluate('list[2].status'), ''],
        ['Solo & "Quotes" <b>ラノベ</b>', '12.5', 'Completed', '1'],
        ['1999', '0', 'Backlog', ''],
        ['Text Chapter', '7', page.evaluate('list[5].status'), ''],
    ]
    assert page.evaluate("list[0].art==9 && list[1].reviews[0].text==='Mine'")
    outside_lists(page)
    assert not any('cdnjs' in u for u in outside), outside
    assert not errors, errors


def outside_lists(page):
    """Lists from AniList and MyAnimeList add titles and raise chapters. They change nothing else the person set."""
    start = """()=>{
        replaceLibrary([clean({title:'Kept Higher',read:50,status:'Dropped',art:9}),
              clean({title:'Na Honjaman',read:3,status:'Dropped',reviews:[{id:'r',t:5,ch:3,text:'Mine',art:8}]}),
              clean({title:'Only Here',read:1})]);
        return save()
    }"""
    rows = "list.map(m=>[m.title,String(m.read),m.status,String(m.al)])"

    def xml(*entries):
        return ('<?xml version="1.0" encoding="UTF-8" ?><myanimelist><myinfo><user_id>1</user_id></myinfo>' + ''.join(
            f'<manga><manga_mangadb_id>{n}</manga_mangadb_id><manga_title><![CDATA[{title}]]></manga_title>'
            f'<my_read_chapters>{read}</my_read_chapters><my_score>7</my_score><my_status>{status}</my_status></manga>'
            for n, (title, read, status) in enumerate(entries, 1)) + '</myanimelist>').encode()

    page.evaluate(start)
    page.evaluate("warn('')")
    before = page.evaluate('JSON.stringify(list)')
    for name, data in (('a.xml', b'<myanimelist><manga>'), ('a.xml', b'<other/>'), ('a.xml.gz', b'not packed'),
                       ('a.xml', b'<myanimelist><anime><series_title>Show</series_title></anime></myanimelist>')):
        page.evaluate("warn('')")
        choose(page, name, data)
        page.wait_for_function("$('#warn').textContent!==''")
        assert page.evaluate('imp===null') and page.evaluate('JSON.stringify(list)') == before
    page.evaluate("warn('')")
    choose(page, 'mangalist.xml.gz', gzip.compress(xml(
        ('Kept Higher', 12, 'Reading'), ('Na Honjaman', 20, 'Completed'), ('A & <b>B</b>', 0, 'Plan to Read'), ('Paused One', 5, 'On-Hold'))))
    page.wait_for_function('imp')
    assert not page.evaluate("$('#rmd').open"), 'titles missing from an outside list must not be offered for removal'
    assert page.inner_text('#im') == 'Apply: 1 updated, 2 new'
    assert 'Kept Higher (50, MyAnimeList 12)' in page.inner_text('#note')
    page.evaluate("$('#im').click()")
    assert page.evaluate(rows) == [['Kept Higher', '50', 'Dropped', ''], ['Na Honjaman', '20', 'Dropped', ''],
                                   ['Only Here', '1', 'Reading', ''], ['A & <b>B</b>', '0', 'Backlog', ''],
                                   ['Paused One', '5', 'Backlog', '']]
    assert page.evaluate("list[0].art===9 && list[1].reviews[0].text==='Mine'")

    def media(n, english, romaji, **more):
        return {'id': n, 'status': 'FINISHED', 'chapters': 90, 'format': 'MANGA', 'countryOfOrigin': 'KR', 'genres': ['Action'],
                'title': {'english': english, 'romaji': romaji, 'native': None}, **more}

    solo = {'status': 'DROPPED', 'progress': 30, 'media': media(7, 'Solo Hunter', 'Na Honjaman')}
    asked = []

    def anilist(route):
        name = route.request.post_data_json['variables']['name']
        asked.append(name)
        if name != 'wren':
            return route.fulfill(status=404, json={'errors': [{'message': 'User not found'}], 'data': None},
                                 headers={'Access-Control-Allow-Origin': '*'})
        route.fulfill(json={'data': {'MediaListCollection': {'lists': [
            {'entries': [solo, {'status': 'PAUSED', 'progress': 4, 'media': media(8, None, 'Second')}]},
            {'entries': [solo]}]}}}, headers={'Access-Control-Allow-Origin': '*'})

    page.evaluate(start)
    page.route('https://graphql.anilist.co/**', anilist)
    answers = ['nobody', ' wren ']
    page.on('dialog', lambda d: d.accept(answers.pop(0)) if d.type == 'prompt' else d.accept())
    page.evaluate("$('#ial').click()")
    page.wait_for_function("$('#warn').textContent.includes('nobody')")
    assert page.evaluate('imp===null')
    page.evaluate("$('#ial').click()")
    page.wait_for_function('imp')
    assert page.inner_text('#im') == 'Apply: 1 updated, 1 new'
    page.evaluate("$('#im').click()")
    assert asked == ['nobody', 'wren']
    # The library's own name for a title is recognised, and the title gets linked.
    assert page.evaluate(rows)[1] == ['Na Honjaman', '30', 'Dropped', '7']
    assert page.evaluate("(m=>[m.title,m.status,m.rel,m.genre,m.mediaType,String(m.total)])(list[3])") == [
        'Second', 'Backlog', 'Completed', 'Action', 'Manhwa', '90']
    assert page.evaluate('list.length') == 4
    assert page.evaluate("new Set(list.map(m=>m.id)).size") == 4


if __name__ == '__main__':
    handler = partial(Handler, directory=str(Path(__file__).resolve().parents[1]))
    with ThreadingHTTPServer(('127.0.0.1', 0), handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(executable_path=which('chromium'))
        url = f'http://127.0.0.1:{server.server_port}/'
        context = browser.new_context(service_workers='block', viewport=dict(width=1180, height=820))
        context.set_default_timeout(8000)
        outside = []

        def route(r):
            if r.request.url.startswith((url, 'blob:', 'data:')):
                return r.continue_()
            outside.append(r.request.url)
            r.abort()
        context.route('**/*', route)
        check(context.new_page(), url, outside)
        browser.close()
        server.shutdown()
