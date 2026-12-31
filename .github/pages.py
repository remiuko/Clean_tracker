"""Publish a release marker, verify Pages and recover a missed deployment once."""
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import time
from urllib.error import HTTPError
from urllib.parse import urlsplit
from urllib.request import urlopen

WORKFLOW = 'jekyll-gh-pages.yml'


def command(*args):
    return subprocess.check_output(args, text=True).strip()


def revision():
    # First-parent history includes the merge that delivered the site changes.
    return command('git', 'log', '-1', '--first-parent', '--format=%H', '--',
                   'assets', 'js', 'css', ':(top,glob)*.html', ':(top,glob)*.js',
                   ':!server.js', ':(top,glob)*.png', 'manifest.json', 'metadata.json',
                   '.github/pages.py', '.github/workflows/' + WORKFLOW)


def startup(root):
    html = (root / 'index.html').read_text()
    sw = (root / 'sw.js').read_text()
    items = re.findall(r'<script\b[^>]*\bsrc="([^"]+)"', html)
    items += re.findall(r'<link\b(?=[^>]*rel="stylesheet")[^>]*href="([^"]+)"', html)
    local = [u for u in items if not urlsplit(u).scheme and not u.startswith('//')]
    shell = re.search(r'const SHELL=\[(.*?)\];', sw, re.S)
    cached = {u.removeprefix('./') for u in re.findall("'([^']+)'", shell[1])}
    for url in local:
        if url.removeprefix('./') not in cached or not (root / urlsplit(url).path).is_file():
            raise ValueError('Missing or stale offline asset ' + url)
    return local


def fetch(base, path):
    sep = '&' if '?' in path else '?'
    with urlopen(base + path + sep + 'check=' + os.environ['GITHUB_RUN_ID'], timeout=12) as response:
        return response.read()


def matches(base, site, commit=None):
    try:
        marker = json.loads(fetch(base, 'version.json'))
    except HTTPError as error:
        if error.code != 404:
            raise
        return False
    except ValueError:
        return False
    if not isinstance(marker, dict) or marker.get('site') != site:
        return False
    if commit and marker.get('commit') != commit:
        return False

    def compare(path):
        try:
            return fetch(base, path) == Path(urlsplit(path).path).read_bytes()
        except HTTPError as error:
            if error.code != 404:
                raise
            return False

    if not all(map(compare, ['index.html', 'sw.js'])):
        return False
    if commit:
        with ThreadPoolExecutor(max_workers=6) as pool:
            return all(pool.map(compare, startup(Path('.'))))
    return True


def decision(site, runs):
    if any(run['status'] != 'completed' for run in runs):
        return 'busy'
    if any(run['display_title'] == 'Recover Pages ' + site for run in runs):
        return 'exhausted'
    return 'recover'


def watch(repo, base, site, commit):
    api = 'repos/' + repo
    # Include all runs since this site revision, even after unrelated commits.
    since = command('git', 'show', '-s', '--format=%ct', site)
    start = datetime.fromtimestamp(int(since)-60, timezone.utc).strftime('%Y-%m-%dT%H:%M:%SZ')
    endpoint = f'{api}/actions/workflows/{WORKFLOW}/runs?branch=main&per_page=100&created=%3E%3D{start}'
    runs = []
    for number in range(1, 11):
        page = json.loads(command('gh', 'api', endpoint + '&page=' + str(number)))
        runs.extend(page['workflow_runs'])
        if len(runs) >= page['total_count']:
            break
    else:
        sys.exit('Incomplete deployment history. Check Actions manually.')
    state = decision(site, runs)
    if state == 'busy' or command('gh', 'api', api+'/commits/main', '--jq', '.sha') != commit:
        print('Deployment pending or main moved. Check again next cycle.')
        return
    # After failed post-deploy verification recheck all startup assets.
    failed = runs and runs[0]['conclusion'] == 'failure'
    if matches(base, site, runs[0]['head_sha'] if failed else None):
        print('Live site revision, homepage and service worker match', site)
        return
    if state == 'exhausted':
        sys.exit('::error::Pages still differs after recovery. Inspect the deployment logs.')
    print('Requesting one Pages recovery for', site)
    command('gh', 'workflow', 'run', WORKFLOW, '-R', repo, '--ref', 'main', '-f', 'recovery='+site)


def main(mode):
    repo = os.environ['GITHUB_REPOSITORY']
    owner, name = repo.split('/')
    base = f'https://{owner.lower()}.github.io/{name}/'
    site, commit = revision(), command('git', 'rev-parse', 'HEAD')
    if mode == 'stamp':
        root = Path('_site')
        startup(root)
        marker = dict(site=site, commit=commit, built=datetime.now(timezone.utc).isoformat())
        (root / 'version.json').write_text(json.dumps(marker) + '\n')
    elif mode == 'watch':
        watch(repo, base, site, commit)
    elif mode == 'verify':
        for delay in (0, 8, 20, 40):
            time.sleep(delay)
            try:
                if matches(base, site, commit):
                    print('Verified live deployment and startup files', commit)
                    return
            except OSError as error:
                print('Verification request failed:', error)
        sys.exit('::error::Live Pages files differ from the build or could not be verified.')
    else:
        sys.exit('Expected stamp, watch or verify')


if __name__ == '__main__':
    main(sys.argv[1])
