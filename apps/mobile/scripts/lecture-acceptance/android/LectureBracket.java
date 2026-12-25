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

    /**
     * dumpWindowHierarchy writes nothing, silently, while the accessibility root
     * is still null (just after this process connects). Retry until the file exists.
     */
    private boolean dump(String name, long budgetMs) {
        File file = new File(DIR + name);
        long end = SystemClock.uptimeMillis() + budgetMs;
        while (true) {
            getUiDevice().dumpWindowHierarchy(name);
            if (file.length() > 0) return true;
            if (SystemClock.uptimeMillis() >= end) return false;
            SystemClock.sleep(100);
        }
    }

    public void testBracket() throws Exception {
        String phase = getParams().getString("phase");
        assertTrue("unknown phase", "hidden".equals(phase) || "restored".equals(phase) || "probe".equals(phase));
        String base = "lecture-proof-" + phase;
        for (String suffix : new String[] {"-before.xml", ".png", "-after.xml", "-times.txt", "-warm.xml", "-warm.txt"}) {
            new File(DIR + base + suffix).delete();
        }
        getUiDevice().setCompressedLayoutHeirarchy(false);
        // Wait for the first readable root before the timed part, so connection
        // start-up is not counted against, or hidden inside, the reveal budget.
        long connect = SystemClock.uptimeMillis();
        boolean ready = dump(base + "-warm.xml", 10000);
        try (FileWriter out = new FileWriter(DIR + base + "-warm.txt")) {
            out.write((ready ? 1 : 0) + " " + (SystemClock.uptimeMillis() - connect) + "\n");
        }
        new File(DIR + base + "-warm.xml").delete();
        assertTrue("phase needs a readable root", ready || "probe".equals(phase));
        long start = SystemClock.uptimeMillis();
        if ("restored".equals(phase)) {
            // One reveal tap, then the same 400 ms single-tap debounce wait.
            assertTrue("tap rejected", getUiDevice().click(
                    Integer.parseInt(getParams().getString("x")), Integer.parseInt(getParams().getString("y"))));
            SystemClock.sleep(400);
        }
        dump(base + "-before.xml", 1000);
        long first = SystemClock.uptimeMillis() - start;
        Process screencap = Runtime.getRuntime().exec(new String[] {"screencap", "-p", DIR + base + ".png"});
        assertEquals("screencap failed", 0, screencap.waitFor());
        long picture = SystemClock.uptimeMillis() - start;
        dump(base + "-after.xml", 1000);
        long last = SystemClock.uptimeMillis() - start;
        try (FileWriter out = new FileWriter(DIR + base + "-times.txt")) {
            out.write(first + " " + picture + " " + last + "\n");
        }
    }
}
