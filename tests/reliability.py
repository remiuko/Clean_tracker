"""Local release checks. Run serially so rendering tests have the GPU to themselves."""
from pathlib import Path
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]


def check(*args):
    print('+', *args, flush=True)
    result = subprocess.run(args, cwd=ROOT)
    if result.returncode:
        sys.exit(result.returncode)


if __name__ == '__main__':
    for script in ['server.js', 'sw.js', *sorted(p for p in ROOT.glob('js/**/*.js') if 'vendor' not in p.parts)]:
        check('node', '--check', script)
    check('node', '--test', *sorted(ROOT.glob('tests/*.mjs')))
    check('npm', '--prefix', '_api', 'test')
    check(sys.executable, '-B', '.github/test_gemini.py')
    check(sys.executable, '-B', '.github/test_pages.py')
    for suite in ('protection', 'migration', 'backup_roundtrip', 'dropbox_backup', 'sync_devices', 'two_tabs', 'title_ids', 'covers', 'launch', 'pages_upgrade', 'library', 'catalogue_sync', 'release_calendar', 'activity', 'imports', 'plugin_views', 'effects', 'change_event', 'screens', 'taste', 'constellation', 'performance'):
        check(sys.executable, f'tests/{suite}.py')
    check(sys.executable, 'tests/visual_check.py')
    check(sys.executable, 'tests/plugin_lab.py')
