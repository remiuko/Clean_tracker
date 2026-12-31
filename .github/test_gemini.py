import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import gemini


class ReviewTest(unittest.TestCase):
    def test_rotation(self):
        self.assertEqual({gemini.assignment(d)[1] for d in range(7)},
                         {'js/'+name+'.js' for name in gemini.MODULES})

    @patch('gemini.http.client.HTTPSConnection')
    def test_quota(self, connect):
        connect.return_value.getresponse.return_value.status = 429
        with self.assertRaisesRegex(SystemExit, '429'):
            gemini.request('sample-key', 'models/test:generateContent', {'contents': []})
        connect.return_value.request.assert_called_once()
        connect.return_value.close.assert_called_once()

    @patch('gemini.http.client.HTTPSConnection')
    def test_failure_diagnostics(self, connect):
        for error, message in [(TimeoutError, 'timed out'), (ConnectionError, 'connection failed'),
                               (ValueError, 'Invalid JSON')]:
            with self.subTest(error=error):
                connect.reset_mock()
                conn = connect.return_value
                response = conn.getresponse.return_value
                response.status = 200
                response.read.side_effect = error('sample-key')
                with self.assertRaisesRegex(SystemExit, message) as failure:
                    gemini.request('sample-key', 'models/test:generateContent', {'contents': []})
                self.assertNotIn('sample-key', str(failure.exception))
                conn.request.assert_called_once()
                conn.close.assert_called_once()

    @patch('gemini.request')
    def test_report(self, api):
        with tempfile.TemporaryDirectory() as tmp:
            summary = Path(tmp)/'report'
            with patch.dict(os.environ, {'GEMINI_API_KEY':'sample-key',
                                         'GITHUB_STEP_SUMMARY':str(summary)}, clear=True):
                api.return_value = {'candidates': []}
                with self.assertRaises(SystemExit):
                    gemini.run()
                self.assertFalse(summary.exists())
                api.return_value = {'candidates':[{'finishReason':'STOP', 'content':{
                    'parts':[{'text':'sample-key <script>test</script>'}]}}]}
                gemini.run()
                self.assertNotIn('sample-key', summary.read_text())
                self.assertIn('&lt;script&gt;', summary.read_text())


if __name__ == '__main__':
    unittest.main()
