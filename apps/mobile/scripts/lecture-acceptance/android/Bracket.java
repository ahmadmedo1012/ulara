package ly.ulara.proof;

import android.accessibilityservice.AccessibilityServiceInfo;
import android.app.Activity;
import android.app.Instrumentation;
import android.app.UiAutomation;
import android.content.Context;
import android.graphics.Point;
import android.graphics.Rect;
import android.hardware.display.DisplayManager;
import android.os.Bundle;
import android.os.ParcelFileDescriptor;
import android.os.SystemClock;
import android.util.Xml;
import android.view.Display;
import android.view.InputDevice;
import android.view.MotionEvent;
import android.view.accessibility.AccessibilityNodeInfo;
import org.xmlpull.v1.XmlSerializer;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

/**
 * XML/PNG/XML bracket that does not wait for UI idle, which a playing video
 * never gives. UiAutomation comes from Instrumentation, the supported route.
 * Node selection and attributes mirror AOSP AccessibilityNodeInfoDumper (what
 * `uiautomator dump` writes); preflight compares the two on an idle screen.
 */
public class Bracket extends Instrumentation {
    private Bundle args;
    private String step = "start";
    // Content description of the player's pause control, shown only while playing.
    private static final String PAUSE = "\u0625\u064a\u0642\u0627\u0641 \u0645\u0624\u0642\u062a";
    private boolean sawPause;

    @Override
    public void onCreate(Bundle arguments) {
        super.onCreate(arguments);
        args = arguments;
        start();
    }

    @Override
    public void onStart() {
        Bundle result = new Bundle();
        try {
            run();
            result.putString("bracket", "ok");
        } catch (Throwable error) {
            // Fixed step name only: no messages or screen content.
            result.putString("bracket", "failed-" + step);
        }
        finish(Activity.RESULT_OK, result);
    }

    private File file(String name) {
        return new File(getTargetContext().getFilesDir(), name);
    }

    private void text(String name, String value) throws Exception {
        try (OutputStream out = new FileOutputStream(file(name))) {
            out.write(value.getBytes(StandardCharsets.UTF_8));
        }
    }

    private void run() throws Exception {
        String phase = args.getString("phase");
        if (!("hidden".equals(phase) || "restored".equals(phase) || "probe".equals(phase))) {
            throw new IllegalArgumentException();
        }
        String base = "lecture-proof-" + phase;
        for (String suffix : new String[] {"-before.xml", ".png", "-after.xml", "-times.txt", "-warm.txt"}) {
            file(base + suffix).delete();
        }
        step = "connect";
        UiAutomation ui = getUiAutomation();
        AccessibilityServiceInfo info = ui.getServiceInfo();
        info.flags |= AccessibilityServiceInfo.FLAG_INCLUDE_NOT_IMPORTANT_VIEWS;
        ui.setServiceInfo(info);
        // First readable root before the timed part (bounded).
        step = "root";
        long connect = SystemClock.uptimeMillis();
        AccessibilityNodeInfo root = ui.getRootInActiveWindow();
        while (root == null && SystemClock.uptimeMillis() - connect < 10000) {
            SystemClock.sleep(100);
            root = ui.getRootInActiveWindow();
        }
        text(base + "-warm.txt", (root == null ? 0 : 1) + " " + (SystemClock.uptimeMillis() - connect) + "\n");
        if (root == null) throw new IllegalStateException();

        long start = SystemClock.uptimeMillis();
        if ("restored".equals(phase)) {
            step = "tap";
            tap(ui, Integer.parseInt(args.getString("x")), Integer.parseInt(args.getString("y")));
            SystemClock.sleep(400);
        }
        step = "before-xml";
        byte[] before = dump(ui);
        // The accessibility tree can trail the pixels after the reveal tap: resample, bounded,
        // until it lists the pause control. This only picks when to sample; the host
        // validator still judges both XML files and the time window from the tap.
        while ("restored".equals(phase) && !sawPause && SystemClock.uptimeMillis() - start < 1500) {
            SystemClock.sleep(100);
            before = dump(ui);
        }
        save(base + "-before.xml", before);
        long first = SystemClock.uptimeMillis() - start;
        step = "png";
        screencap(ui, base + ".png");
        long picture = SystemClock.uptimeMillis() - start;
        step = "after-xml";
        save(base + "-after.xml", dump(ui));
        long last = SystemClock.uptimeMillis() - start;
        step = "times";
        text(base + "-times.txt", first + " " + picture + " " + last + "\n");
    }

    private void tap(UiAutomation ui, int x, int y) {
        long down = SystemClock.uptimeMillis();
        for (int action : new int[] {MotionEvent.ACTION_DOWN, MotionEvent.ACTION_UP}) {
            MotionEvent event = MotionEvent.obtain(down, SystemClock.uptimeMillis(), action, x, y, 0);
            event.setSource(InputDevice.SOURCE_TOUCHSCREEN);
            boolean sent = ui.injectInputEvent(event, false);
            event.recycle();
            if (!sent) throw new IllegalStateException();
        }
    }

    private void screencap(UiAutomation ui, String name) throws Exception {
        try (InputStream in = new ParcelFileDescriptor.AutoCloseInputStream(ui.executeShellCommand("screencap -p"));
             OutputStream out = new FileOutputStream(file(name))) {
            byte[] buffer = new byte[65536];
            for (int n; (n = in.read(buffer)) > 0; ) out.write(buffer, 0, n);
        }
    }

    private void save(String name, byte[] data) throws Exception {
        try (OutputStream out = new FileOutputStream(file(name))) {
            out.write(data);
        }
    }

    private byte[] dump(UiAutomation ui) throws Exception {
        // Read the current tree, not nodes cached before the tap (API 34; the runtime is pinned to 34).
        ui.clearCache();
        sawPause = false;
        AccessibilityNodeInfo root = ui.getRootInActiveWindow();
        for (long end = SystemClock.uptimeMillis() + 1000; root == null && SystemClock.uptimeMillis() < end; ) {
            SystemClock.sleep(50);
            root = ui.getRootInActiveWindow();
        }
        if (root == null) throw new IllegalStateException();
        Display display = ((DisplayManager) getTargetContext().getSystemService(Context.DISPLAY_SERVICE))
                .getDisplay(Display.DEFAULT_DISPLAY);
        Point size = new Point();
        display.getRealSize(size);
        try (ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            XmlSerializer xml = Xml.newSerializer();
            xml.setOutput(out, "UTF-8");
            xml.startDocument("UTF-8", true);
            xml.startTag("", "hierarchy");
            xml.attribute("", "rotation", Integer.toString(display.getRotation()));
            node(xml, root, 0, size);
            xml.endTag("", "hierarchy");
            xml.endDocument();
            return out.toByteArray();
        }
    }

    private void node(XmlSerializer xml, AccessibilityNodeInfo node, int index, Point size) throws Exception {
        xml.startTag("", "node");
        if (PAUSE.contentEquals(safe(node.getContentDescription()))) sawPause = true;
        xml.attribute("", "index", Integer.toString(index));
        xml.attribute("", "text", safe(node.getText()));
        xml.attribute("", "resource-id", safe(node.getViewIdResourceName()));
        xml.attribute("", "class", safe(node.getClassName()));
        xml.attribute("", "package", safe(node.getPackageName()));
        xml.attribute("", "content-desc", safe(node.getContentDescription()));
        xml.attribute("", "clickable", Boolean.toString(node.isClickable()));
        xml.attribute("", "enabled", Boolean.toString(node.isEnabled()));
        Rect bounds = new Rect();
        node.getBoundsInScreen(bounds);
        // As AccessibilityNodeInfoHelper does: no overlap with the display means an empty Rect.
        if (!bounds.intersect(new Rect(0, 0, size.x, size.y))) bounds = new Rect();
        xml.attribute("", "bounds", bounds.toShortString());
        for (int i = 0, count = node.getChildCount(); i < count; i++) {
            AccessibilityNodeInfo child = node.getChild(i);
            if (child != null && child.isVisibleToUser()) node(xml, child, i, size);
        }
        xml.endTag("", "node");
    }

    /** Same XML-invalid ranges the platform dumper replaces with a dot. */
    private static String safe(CharSequence value) {
        if (value == null) return "";
        StringBuilder out = new StringBuilder(value.length());
        for (int i = 0; i < value.length(); i++) {
            char c = value.charAt(i);
            boolean bad = (c <= 0x8) || (c >= 0xB && c <= 0xC) || (c >= 0xE && c <= 0x1F)
                    || (c >= 0x7F && c <= 0x84) || (c >= 0x86 && c <= 0x9F)
                    || (c >= 0xFDD0 && c <= 0xFDDF) || c >= 0xFFFE;
            out.append(bad ? '.' : c);
        }
        return out.toString();
    }
}
