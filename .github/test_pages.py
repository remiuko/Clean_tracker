import json
import unittest
from unittest.mock import patch
from pathlib import Path
import pages


class Watchdog(unittest.TestCase):
    def simulate(self, runs, live=False, head='abc', expected=0, error=False):
        dispatch = []

        def command(*args):
            if args[:2] == ('git', 'show'):
                return '1800000000'
            if args[:2] == ('gh', 'workflow'):
                dispatch.append(args)
            elif args[-1] == '.sha':
                return head
            else:
                return json.dumps(dict(total_count=len(runs), workflow_runs=runs))

        with patch.object(pages, 'command', command), patch.object(pages, 'matches', return_value=live):
            if error:
                with self.assertRaisesRegex(SystemExit, 'after recovery'):
                    pages.watch('owner/site', '', 'site1', 'abc')
            else:
                pages.watch('owner/site', '', 'site1', 'abc')
        self.assertEqual(len(dispatch), expected)
        if expected:
            self.assertEqual(dispatch[0][-1], 'recovery=site1')

    def test_missing_or_failed(self):
        self.simulate([], expected=1)
        failed = dict(status='completed', display_title='Publish Pages', conclusion='failure', head_sha='abc')
        self.simulate([failed], expected=1)
        self.simulate([dict(failed, display_title='Recover Pages site1')], error=True)

    def test_no_duplicates(self):
        self.simulate([], live=True)
        self.simulate([], head='newer')
        for status in ('queued', 'waiting', 'in_progress'):
            self.simulate([dict(status=status)])

    def test_verify(self):
        def serve(base, url):
            if url == 'version.json':
                return b'{"site":"site1","commit":"abc"}'
            return Path(url.split('?')[0]).read_bytes()
        with patch.object(pages, 'fetch', serve):
            self.assertTrue(pages.matches('', 'site1', 'abc'))
            self.assertFalse(pages.matches('', 'site1', 'older'))
        with patch.object(pages, 'fetch', side_effect=lambda b,u: b'stale' if u=='sw.js' else serve(b,u)):
            self.assertFalse(pages.matches('', 'site1'))
        with patch.object(pages, 'fetch', side_effect=lambda b,u: b'stale' if '?' in u else serve(b,u)):
            self.assertFalse(pages.matches('', 'site1', 'abc'))


if __name__ == '__main__':
    unittest.main()
