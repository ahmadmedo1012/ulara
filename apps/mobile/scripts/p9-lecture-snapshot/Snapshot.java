package ly.ulara.ciprobe;

import android.app.Activity;
import android.app.Instrumentation;
import android.app.UiAutomation;
import android.graphics.Rect;
import android.os.Bundle;
import android.util.Base64;
import android.util.Xml;
import android.view.accessibility.AccessibilityNodeInfo;
import java.io.ByteArrayOutputStream;
import org.xmlpull.v1.XmlSerializer;

/** Disposable hosted-emulator probe. Reads Android's live accessibility root. */
public final class Snapshot extends Instrumentation {
    private static final String TARGET = "ly.ulara.app";
    private static final int NODE_LIMIT = 1500;
    private int visited;

    @Override public void onCreate(Bundle args) {
        super.onCreate(args);
        start();
    }

    @Override public void onStart() {
        Bundle result = new Bundle();
        int code = Activity.RESULT_CANCELED;
        try {
            UiAutomation automation = getUiAutomation(UiAutomation.FLAG_DONT_SUPPRESS_ACCESSIBILITY_SERVICES);
            try (ByteArrayOutputStream bytes = new ByteArrayOutputStream()) {
                AccessibilityNodeInfo root = automation.getRootInActiveWindow();
                if (root == null) throw new IllegalStateException("No Android accessibility root");
                if (!TARGET.contentEquals(value(root.getPackageName()))) {
                    throw new IllegalStateException("Lecture app is not the active accessibility window");
                }
                if (!root.isVisibleToUser()) throw new IllegalStateException("Active app root is not visible");
                XmlSerializer xml = Xml.newSerializer();
                xml.setOutput(bytes, "UTF-8");
                xml.startDocument("UTF-8", true);
                xml.startTag(null, "hierarchy");
                visit(xml, root, 0, true);
                xml.endTag(null, "hierarchy");
                xml.endDocument();
                if (bytes.size() > 128 * 1024) throw new IllegalStateException("Native hierarchy exceeded byte boundary");
                result.putString("probe_tree_b64", Base64.encodeToString(bytes.toByteArray(), Base64.NO_WRAP));
                result.putInt("probe_nodes", visited);
                code = Activity.RESULT_OK;
            }
        } catch (Exception err) {
            result.putString("probe_capture_error", err.getClass().getSimpleName() + ": " + err.getMessage());
        }
        finish(code, result);
    }

    private void visit(XmlSerializer xml, AccessibilityNodeInfo node, int depth, boolean root) throws Exception {
        // Match the stock hierarchy's visible-child behavior; preserve native bounds.
        if (!root && (!node.isVisibleToUser() || !TARGET.contentEquals(value(node.getPackageName())))) return;
        if (++visited > NODE_LIMIT || depth > 64) throw new IllegalStateException("Native hierarchy exceeded capture boundary");
        Rect bounds = new Rect();
        node.getBoundsInScreen(bounds);
        xml.startTag(null, "node");
        xml.attribute(null, "package", value(node.getPackageName()));
        xml.attribute(null, "class", value(node.getClassName()));
        xml.attribute(null, "text", value(node.getText()));
        xml.attribute(null, "content-desc", value(node.getContentDescription()));
        xml.attribute(null, "clickable", Boolean.toString(node.isClickable()));
        xml.attribute(null, "visible-to-user", Boolean.toString(node.isVisibleToUser()));
        xml.attribute(null, "bounds", bounds.toShortString());
        int expectedChildren = node.getChildCount();
        for (int index = 0; index < expectedChildren; index++) {
            AccessibilityNodeInfo child = node.getChild(index);
            if (child == null) throw new IllegalStateException("Child changed while sampling native hierarchy");
            visit(xml, child, depth + 1, false);
        }
        if (node.getChildCount() != expectedChildren) throw new IllegalStateException("Child count changed while sampling");
        xml.endTag(null, "node");
    }

    private static String value(CharSequence text) {
        // Remove characters that XML 1.0 cannot carry without synthesizing any semantics.
        if (text == null) return "";
        StringBuilder result = new StringBuilder();
        text.toString().codePoints().filter(c -> c == 9 || c == 10 || c == 13
            || c >= 32 && c <= 0xD7FF || c >= 0xE000 && c <= 0xFFFD || c >= 0x10000 && c <= 0x10FFFF)
            .forEach(result::appendCodePoint);
        return result.toString();
    }
}
