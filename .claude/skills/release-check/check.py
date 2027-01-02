"""Read-only release audit: cache name, ?v= bumps and offline SHELL entries.

Usage: python3 .claude/skills/release-check/check.py [base]   (default origin/main)
Compares the working tree, including uncommitted files, with the merge base.
"""
from pathlib import Path
import posixpath
import re
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[3]
REF = re.compile(r'''["'`(]([^"'`()\s]+\.(?:js|css|json|webp|png|jpe?g|svg))\?v=(\d+)''')
VER = re.compile(r"const VER='clean-shelf-v(\d+)'")
FOLDERS = {'js/visuals/': re.compile(r'const VISUALS_VERSION=(\d+)'), 'js/themes/': re.compile(r'const THEMES_VERSION=(\d+)')}
SHELL = re.compile(r'const SHELL=\[(.*?)\];', re.S)


def git(*args):
    return subprocess.check_output(('git', *args), cwd=ROOT, text=True, errors='replace')


def is_source(path):
    return path in ('index.html', 'sw.js') or (
        path.startswith(('js/', 'css/')) and path.endswith(('.js', '.css')) and '/vendor/' not in path)


def is_runtime(path):
    return path in ('index.html', 'sw.js', 'manifest.json') or path.startswith(('js/', 'css/', 'assets/'))


def references(sources, files):
    """Map each local file to [(referencing file, version)]."""
    found = {}
    for source, text in sources.items():
        for url, version in REF.findall(text):
            if '://' in url:
                continue
            # Imports are relative to the script; page and worker URLs to the root.
            for base in (posixpath.dirname(source), ''):
                target = posixpath.normpath(posixpath.join(base, url))
                if target in files:
                    found.setdefault(target, []).append((source, int(version)))
                    break
    # Everything in these folders shares the version in its list.js, which adds it to its own file names.
    for folder, pattern in FOLDERS.items():
        version = pattern.search(sources.get(folder + 'list.js', ''))
        for path in files if version else ():
            if path.startswith(folder) and path.endswith(('.js', '.css')):
                found.setdefault(path, []).append((folder + 'list.js', int(version[1])))
    return found


def main():
    base = git('merge-base', sys.argv[1] if len(sys.argv) > 1 else 'origin/main', 'HEAD').strip()
    changed = set(git('diff', '--name-only', '--no-renames', '-z', base).split('\0'))
    changed |= set(git('ls-files', '--others', '--exclude-standard', '-z').split('\0'))
    changed = {path for path in changed if path and is_runtime(path)}

    tracked = git('ls-files', '--cached', '--others', '--exclude-standard', '-z').split('\0')
    files = {path for path in tracked if path and (ROOT / path).is_file()}
    old_files = set(git('ls-tree', '-r', '--name-only', '-z', base).split('\0')) - {''}
    new = {path: (ROOT / path).read_text() for path in files if is_source(path)}
    old = {path: new[path] if path in new and path not in changed else git('show', f'{base}:{path}')
           for path in old_files if is_source(path)}
    refs, old_refs = references(new, files), references(old, old_files)
    problems = []

    before, after = (int(VER.search(text['sw.js'])[1]) for text in (old, new))
    if changed and after <= before:
        problems.append(f'sw.js: VER is still v{after}; raise it above v{before}')

    for path, uses in sorted(refs.items()):
        if len({version for _, version in uses}) > 1:
            problems.append(f'{path}: mismatched versions: ' + ', '.join(f'{s} v={v}' for s, v in uses))
    for path in sorted(changed & files):
        previous = max((version for _, version in old_refs.get(path, [])), default=None)
        if previous is not None:
            for source, version in refs.get(path, []):
                if version <= previous:
                    problems.append(f'{path}: changed, but {source} still uses v={version}')
        if path.endswith(('.js', '.css')) and path != 'sw.js' and path not in refs:
            problems.append(f'{path}: changed, but nothing loads it with a ?v= version')

    shell = {url.removeprefix('./') for url in re.findall(r"'([^']+)'", SHELL.search(new['sw.js'])[1])}
    startup = re.findall(r'<script\b[^>]*\bsrc="([^"]+)"', new['index.html'])
    startup += re.findall(r'<link\b(?=[^>]*\brel="stylesheet")[^>]*\bhref="([^"]+)"', new['index.html'])
    for url in startup:
        if '://' not in url and url.removeprefix('./') not in shell:
            problems.append(f'index.html: {url} is missing from SHELL in sw.js')
    for url in sorted(shell):
        # The worker treats IMG_ icons as optional.
        if not url.startswith('IMG_') and url.split('?')[0] not in files:
            problems.append(f'sw.js: SHELL lists {url}, which does not exist')

    print(f'Base {base[:7]}; {len(changed)} runtime file(s) changed; VER v{before} -> v{after}')
    for problem in problems:
        print('FAIL', problem)
    if not problems:
        print('OK: cache versions and offline files are consistent.')
    return bool(problems)


if __name__ == '__main__':
    sys.exit(main())
