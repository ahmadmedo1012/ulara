import importlib.util
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

SCRIPT = Path(__file__).with_name("android-native-crash.py")
SPEC = importlib.util.spec_from_file_location("android_native_crash", SCRIPT)
MODULE = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(MODULE)


class DetectorTests(unittest.TestCase):
    def test_libc_pid_attribution(self):
        lines = [
            "F libc    : Fatal signal 7 (SIGBUS), code 2, in tid 432 (worker), pid 123 (ly.ulara.app)",
            "F libc    : Fatal signal 11 (SIGSEGV), code 1, in tid 444 (worker), pid 124 (ly.ulara.app:sub)",
            "F libc    : Fatal signal 7 (SIGBUS), code 2, in tid 420 (worker), pid 125 (ly.ulara.app.other)",
            "F libc    : Fatal signal 7 (SIGBUS), code 2, in tid 400 (ly.ulara.app), pid 126 (com.android.launcher3)",
            "I ActivityManager: Killing 123:ly.ulara.app/u0a123 (user requested force-stop)",
        ]
        self.assertEqual(list(MODULE.scan(lines)), [1, 2])

    def test_debug_tombstone_identity_is_bounded(self):
        lines = [
            "F DEBUG   : *** *** *** ***",
            "F DEBUG   : Cmdline: ly.ulara.app",
            "F DEBUG   : signal 7 (SIGBUS), code 2 (BUS_ADRERR), fault addr 0x0",
            "F DEBUG   : *** *** *** ***",
            "F DEBUG   : Cmdline: ly.ulara.app",
            "F DEBUG   : *** *** *** ***",
            "F DEBUG   : signal 11 (SIGSEGV), code 1 (SEGV_MAPERR), fault addr 0x0",
            "F DEBUG   : Cmdline: com.android.launcher3",
            "F DEBUG   : pid: 42, tid: 53, name: test  >>> com.android.launcher3 <<<",
            "F DEBUG   : signal 7 (SIGBUS), code 2 (BUS_ADRERR)",
            "F DEBUG   : *** *** *** ***",
            "F DEBUG   : pid: 246, tid: 252, name: worker  >>> ly.ulara.app <<<",
            "F DEBUG   : signal 11 (SIGSEGV), code 1 (SEGV_MAPERR)",
        ]
        self.assertEqual(list(MODULE.scan(lines)), [3, 13])

    def test_brief_pid_and_grep_prefixed_artifact(self):
        lines = [
            "1:F/libc    (  481): Fatal signal 7 (SIGBUS), code 2, in tid 901 (work), pid 481 (ly.ulara.app)",
            "F/libc    (  491): Fatal signal 7 (SIGBUS), code 2, in tid 992 (ly.ulara.app), pid 491 (com.android.launcher3)",
            "5-F/DEBUG  ( 1331): *** *** *** ***",
            "F/DEBUG  ( 1331): Cmdline: ly.ulara.app",
            "F/DEBUG  ( 4522): signal 7 (SIGBUS), code 2 (BUS_ADRERR)",
            "F/DEBUG  ( 1331): pid: 481, tid: 901, name: work  >>> ly.ulara.app <<<",
            "F/DEBUG  ( 1331): signal 7 (SIGBUS), code 2 (BUS_ADRERR)",
            "I/OtherTag(  481): mentions F/libc ( 481): Fatal signal 7 (SIGBUS), pid 481 (ly.ulara.app)",
            "F/DEBUG  ( 1331): signal 11 (SIGSEGV), code 2 (SEGV_ACCERR)",
        ]
        self.assertEqual(list(MODULE.scan(lines)), [1, 7])

    def test_time_format_native_signal_and_optional_excerpt_prefix(self):
        common = "03-10 13:14:20.014 "
        stamp_variants = [common, "78:" + common, "2-" + common, "2026-" + common]
        for stamp in stamp_variants:
            with self.subTest(stamp=stamp):
                lines = [
                    stamp + "F/libc (  123): Fatal signal 7 (SIGBUS), code 2, in tid 987 (worker), pid 123 (ly.ulara.app)",
                    stamp + "F/DEBUG (  782): *** *** *** ***",
                    stamp + "F/DEBUG (  782): Cmdline: com.android.launcher3",
                    stamp + "F/DEBUG (  782): signal 7 (SIGBUS), code 2 (BUS_ADRERR)",
                    stamp + "F/DEBUG (  781): *** *** *** ***",
                    stamp + "F/DEBUG (  781): Cmdline: ly.ulara.app",
                    stamp + "F/DEBUG (  781): signal 7 (SIGBUS), code 2 (BUS_ADRERR)",
                    stamp + "I/Other(  123): F/libc (  123): Fatal signal 7 (SIGBUS), pid 123 (ly.ulara.app)",
                ]
                self.assertEqual(list(MODULE.scan(lines)), [1, 7])

    def test_threadtime_pid_and_exact_proc_attribution(self):
        lines = [
            "12-20 06:52:06.126   481   901 F libc    : Fatal signal 7 (SIGBUS), code 2, in tid 901 (work), pid 481 (ly.ulara.app)",
            "12-20 06:52:06.127   481   901 F libc    : Fatal signal 7 (SIGBUS), code 2, in tid 901 (work), pid 481 (ly.ulara.app.debug)",
            "12-20 06:52:06.332  1331  1331 F DEBUG   : *** *** *** ***",
            "12-20 06:52:06.333  1331  1331 F DEBUG   : Cmdline: ly.ulara.app:worker",
            "12-20 06:52:06.334  1442  1442 F DEBUG   : signal 11 (SIGSEGV), code 2 (SEGV_ACCERR)",
            "12-20 06:52:06.335  1331  1331 F DEBUG   : signal 7 (SIGBUS), code 2 (BUS_ADRERR)",
        ]
        self.assertEqual(list(MODULE.scan(lines)), [1, 6])

    def test_cli_scans_nested_flow_when_end_of_job_logs_are_clean(self):
        with tempfile.TemporaryDirectory() as tmp:
            base = Path(tmp)
            crash, device = base / "crash.txt", base / "device.txt"
            crash.touch()
            device.write_text("I ActivityManager: app resumed\n", encoding="utf-8")
            debug = base / "maestro"
            flow = debug / "r373" / "step-11"
            flow.mkdir(parents=True)
            args = [sys.executable, str(SCRIPT), "--crash-buffer", str(crash),
                    "--device-log", str(device), "--maestro-dir", str(debug)]
            self.assertEqual(subprocess.run(args, capture_output=True).returncode, 0)
            (flow / "device-logcat.txt").write_text(
                "F libc: Fatal signal 7 (SIGBUS), code 2, in tid 42 (worker), pid 8 (ly.ulara.app)\n",
                encoding="utf-8",
            )
            failed = subprocess.run(args, capture_output=True, text=True)
            self.assertEqual(failed.returncode, 1)
            self.assertIn("step-11/device-logcat.txt:1", failed.stdout)
            self.assertNotIn("Fatal signal 7 (SIGBUS)", failed.stdout)
            crash.unlink()
            missing = subprocess.run(args, capture_output=True, text=True)
            self.assertEqual(missing.returncode, 2)
            self.assertIn("Missing or unreadable expected log", missing.stderr)
            self.assertIn("step-11/device-logcat.txt:1", missing.stdout)

            crash.mkdir()  # Exists, but cannot be opened as a log file.
            self.assertEqual(subprocess.run(args, capture_output=True).returncode, 2)
            crash.rmdir()
            crash.touch()
            cmd = args[:-1] + [str(base / "missing-maestro")]
            self.assertEqual(subprocess.run(cmd, capture_output=True).returncode, 2)

            device.write_text("", encoding="utf-8")
            self.assertEqual(subprocess.run(args, capture_output=True).returncode, 2)


if __name__ == "__main__":
    unittest.main()
