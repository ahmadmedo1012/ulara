"""Host-side harness contracts; not Android runtime evidence."""
import base64
import importlib.util
import io
from pathlib import Path
import subprocess
import tempfile
import unittest
from unittest.mock import patch
from xml.etree import ElementTree as ET

spec = importlib.util.spec_from_file_location(
    'lecture_probe', Path(__file__).resolve().parents[1] / 'p9-lecture-emulator-probe.py')
probe = importlib.util.module_from_spec(spec)
spec.loader.exec_module(probe)


def packet(xml, count, code=-1):
    return (b'INSTRUMENTATION_RESULT: probe_tree_b64=' + base64.b64encode(xml)
            + f'\r\nINSTRUMENTATION_RESULT: probe_nodes={count}\r\nINSTRUMENTATION_CODE: {code}\r\n'.encode())


def node(attrs=''):
    return f'<node class="android.widget.TextView" package="ly.ulara.app" {attrs} />'


class SnapshotParser(unittest.TestCase):
    def test_native_fields_are_not_conflated(self):
        fragment = ('<hierarchy><node package="ly.ulara.app" class="root" text="" content-desc="" '
                    'clickable="false" visible-to-user="true" bounds="[0,0][9,9]">'
                    + node('text="٠٠:٠٣" content-desc="الوقت الحالي" clickable="false" visible-to-user="true" bounds="[1,2][3,4]"')
                    + node('text="" content-desc="إيقاف مؤقت" clickable="true" visible-to-user="true" bounds="[1,2][3,4]"')
                    + '</node></hierarchy>').encode()
        raw, nodes = probe.decode_native_snapshot(packet(fragment, 3))
        self.assertEqual(raw, fragment)
        self.assertEqual(probe.clock_seconds(nodes), 3)
        self.assertEqual(probe.node_for(nodes, probe.PAUSE).get('bounds'), '[1,2][3,4]')
        self.assertIsNone(probe.node_for(nodes, probe.PLAY))

    def test_unknown_hierarchy_does_not_mean_hidden(self):
        valid = ('<hierarchy>' + node('text="" content-desc="" clickable="false" visible-to-user="true" bounds="[0,0][9,9]"') + '</hierarchy>').encode()
        for raw in (b'', packet(valid, 1, 0), packet(valid, 2), packet(b'<hierarchy />', 0),
                    packet(b'<invalid xml', 1), packet(valid.replace(b'ly.ulara.app', b'other'), 1),
                    packet(valid.replace(b' class="android.widget.TextView"', b''), 1),
                    packet(valid.replace(b'visible-to-user="true"', b'visible-to-user="false"'), 1),
                    packet(valid, 1) + packet(valid, 1)):
            with self.subTest(raw=raw), self.assertRaises(probe.CaptureError):
                probe.decode_native_snapshot(raw)

    def test_slow_pixels_do_not_shift_accepted_tree_timestamp(self):
        with tempfile.TemporaryDirectory() as directory, patch.object(probe, 'OUT', Path(directory)), \
             patch.object(probe, 'LOG', []), patch.object(probe.time, 'monotonic', return_value=100), \
             patch.object(probe, 'dump', return_value=(b'<hierarchy/>', [], 101)), \
             patch.object(probe, 'screenshot', return_value=(101.1, 109)):
            _, tree_at = probe.wait_for('reveal', lambda _: True, 4)
            self.assertEqual(tree_at, 101)
            self.assertEqual(probe.LOG[0]['pixel_ended_at_monotonic'], 109)

    def test_stale_pause_does_not_tap(self):
        n = ET.Element('node', {'content-desc': probe.PAUSE, 'clickable': 'true', 'bounds': '[1,2][3,4]'})
        with patch.object(probe.time, 'monotonic', return_value=104), patch.object(probe, 'adb') as adb:
            with self.assertRaisesRegex(AssertionError, 'stale'):
                probe.tap([n], probe.PAUSE, (10,10), by=103.2)
            adb.assert_not_called()

    def test_uncertain_install_removes_exact_helper_and_preserves_failure(self):
        with tempfile.TemporaryDirectory() as directory, patch.object(probe, 'OUT', Path(directory)), \
             patch.object(probe, 'helper_present', side_effect=[False, False, True, False]) as present, \
             patch.object(probe.time, 'sleep'), \
             patch.object(probe, 'adb', side_effect=[subprocess.TimeoutExpired('install', 35), b'Success']) as adb:
            with self.assertRaises(subprocess.TimeoutExpired):
                probe.run_with_helper(Path(directory)/'snapshot.apk', (10,10))
            self.assertEqual(present.call_count, 4)
            adb.assert_called_with('uninstall', probe.SNAPSHOT_APP, timeout=15)
            self.assertIn('"absence_verified": true', (Path(directory)/'snapshot-cleanup.json').read_text())

    def test_bad_png_is_never_reported_as_pixel_evidence(self):
        magic = b'\x89PNG\r\n\x1a\n'
        with tempfile.TemporaryDirectory() as directory, patch.object(probe, 'OUT', Path(directory)), \
             patch.object(probe, 'adb', return_value=magic):
            with self.assertRaisesRegex(probe.CaptureError, 'complete PNG'):
                probe.screenshot('bad')
            self.assertFalse((Path(directory) / 'bad.png').exists())
        from PIL import Image
        valid = io.BytesIO()
        Image.new('RGB', (10, 10)).save(valid, format='PNG')
        with tempfile.TemporaryDirectory() as directory, patch.object(probe, 'OUT', Path(directory)), \
             patch.object(probe, 'adb', return_value=valid.getvalue()):
            begin, end = probe.screenshot('good')
            self.assertLessEqual(begin, end)
            self.assertTrue((Path(directory) / 'good.png').exists())

    def test_no_cleanup_evidence_path_does_not_mask_original_error(self):
        with tempfile.TemporaryDirectory() as directory, patch.object(probe, 'OUT', Path(directory) / 'missing'), \
             patch.object(probe, 'helper_present', side_effect=[False, True]), \
             patch.object(probe, 'characterize_lecture', side_effect=ValueError('original failure')), \
             patch.object(probe, 'sys') as sys_mock, \
             patch.object(probe, 'adb', side_effect=[b'Success', b'Failure']):
            import sys
            sys_mock.exc_info = sys.exc_info
            sys_mock.stderr = io.StringIO()
            with self.assertRaisesRegex(ValueError, 'original failure'):
                probe.run_with_helper(Path(directory) / 'snapshot.apk', (10,10))
            self.assertIn('Could not write snapshot cleanup evidence', sys_mock.stderr.getvalue())
            self.assertIn('Separate snapshot cleanup failure', sys_mock.stderr.getvalue())


if __name__ == '__main__':
    unittest.main()
