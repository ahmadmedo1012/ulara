"""Host-side tests for fail-closed capture decoding; not Android runtime evidence."""
import base64
import importlib.util
from pathlib import Path
import unittest

spec = importlib.util.spec_from_file_location(
    'lecture_probe', Path(__file__).resolve().parents[1] / 'p9-lecture-emulator-probe.py')
probe = importlib.util.module_from_spec(spec)
spec.loader.exec_module(probe)


def packet(xml, code=-1):
    return (b'INSTRUMENTATION_RESULT: probe_tree_b64=' + base64.b64encode(xml)
            + b'\r\nINSTRUMENTATION_CODE: ' + str(code).encode() + b'\r\n')


class SnapshotParser(unittest.TestCase):
    def test_native_fields_are_not_conflated(self):
        fragment = ('<hierarchy><node package="ly.ulara.app"><node package="ly.ulara.app" '
                    'text="٠٠:٠٣" content-desc="الوقت الحالي" clickable="false" />'
                    '<node package="ly.ulara.app" content-desc="إيقاف مؤقت" clickable="true" '
                    'bounds="[1,2][3,4]" /></node></hierarchy>').encode()
        raw, nodes = probe.decode_native_snapshot(packet(fragment))
        self.assertEqual(raw, fragment)
        self.assertEqual(probe.clock_seconds(nodes), 3)
        self.assertEqual(probe.node_for(nodes, probe.PAUSE).get('bounds'), '[1,2][3,4]')
        self.assertIsNone(probe.node_for(nodes, probe.PLAY))

    def test_unknown_hierarchy_does_not_mean_hidden(self):
        valid = b'<hierarchy><node package="ly.ulara.app" /></hierarchy>'
        for raw in (b'', packet(valid, 0), packet(b'<hierarchy />'), packet(b'<invalid xml'),
                    packet(b'<hierarchy><node package="other" /></hierarchy>'),
                    packet(b'<hierarchy><node package="ly.ulara.app"><node package="other" />'
                           b'</node></hierarchy>'), packet(valid) + packet(valid)):
            with self.subTest(raw=raw), self.assertRaises(probe.CaptureError):
                probe.decode_native_snapshot(raw)


if __name__ == '__main__':
    unittest.main()
