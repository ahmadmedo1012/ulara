import android.os.SystemClock;
import com.android.uiautomator.testrunner.UiAutomatorTestCase;
import java.io.File;
import java.io.FileWriter;

/**
 * XML/PNG/XML bracket taken on the device without waiting for UI idle.
 * `uiautomator dump` needs an idle window, which a playing video never gives.
 * The XML comes from the same AccessibilityNodeInfo dumper that command uses.
 */
public class LectureBracket extends UiAutomatorTestCase {
    private static final String DIR = "/data/local/tmp/";

    public void testBracket() throws Exception {
        String phase = getParams().getString("phase");
        assertTrue("unknown phase", "hidden".equals(phase) || "restored".equals(phase) || "probe".equals(phase));
        String base = "lecture-proof-" + phase;
        for (String suffix : new String[] {"-before.xml", ".png", "-after.xml", "-times.txt"}) {
            new File(DIR + base + suffix).delete();
        }
        getUiDevice().setCompressedLayoutHeirarchy(false);
        long start = SystemClock.uptimeMillis();
        if ("restored".equals(phase)) {
            // One reveal tap, then the same 400 ms single-tap debounce wait.
            assertTrue("tap rejected", getUiDevice().click(
                    Integer.parseInt(getParams().getString("x")), Integer.parseInt(getParams().getString("y"))));
            SystemClock.sleep(400);
        }
        getUiDevice().dumpWindowHierarchy(base + "-before.xml");
        long first = SystemClock.uptimeMillis() - start;
        Process screencap = Runtime.getRuntime().exec(new String[] {"screencap", "-p", DIR + base + ".png"});
        assertEquals("screencap failed", 0, screencap.waitFor());
        long picture = SystemClock.uptimeMillis() - start;
        getUiDevice().dumpWindowHierarchy(base + "-after.xml");
        long last = SystemClock.uptimeMillis() - start;
        try (FileWriter out = new FileWriter(DIR + base + "-times.txt")) {
            out.write(first + " " + picture + " " + last + "\n");
        }
    }
}
