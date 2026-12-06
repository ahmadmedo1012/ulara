/**
 * R334 B8 — states render net: the upgraded state seats.
 *
 * Covers: EmptyState room variants (r397 printmaking art + Arabic copy),
 * the additive ErrorState «إبلاغ عن مشكلة» action, OfflineState,
 * LoadingState — AND the backward-compat seats (legacy EmptyState props,
 * OfflineBanner) so every pre-R334 call site keeps rendering.
 */
import { describe, expect, it } from "@jest/globals";
import { render, act } from "@testing-library/react-native";
import {
  EmptyState,
  ErrorState,
  LoadingState,
  OfflineBanner,
  OfflineState,
  SkeletonList,
} from "./states";

/** A toJSON() node (string | null | { props, children }). */
type JsonNode = string | null | { props?: Record<string, unknown>; children?: unknown[] };

/** Collect a prop from every node in the serialized tree. */
function collectProp(node: JsonNode | JsonNode[], prop: string): unknown[] {
  const out: unknown[] = [];
  const walk = (n: JsonNode | JsonNode[]) => {
    if (Array.isArray(n)) {
      n.forEach(walk);
      return;
    }
    if (n == null || typeof n === "string") return;
    const value = n.props?.[prop];
    if (value !== undefined) out.push(value);
    if (Array.isArray(n.children)) n.children.forEach((c) => walk(c as JsonNode));
  };
  walk(node);
  return out;
}

describe("EmptyState (R334 room variants)", () => {
  it("stages the exam hall: plan sheet + «لا توجد امتحانات بعد»", async () => {
    const { getByText, toJSON } = await render(<EmptyState room="exam-hall" />);
    expect(getByText("لا توجد امتحانات بعد")).toBeTruthy();
    // The r397 printmaking plate is in the tree — react-native-svg serializes
    // the shared 320×320 state viewBox as vbWidth/vbHeight host props.
    expect(collectProp(toJSON(), "vbWidth")).toContain(320);
    expect(collectProp(toJSON(), "vbHeight")).toContain(320);
    expect(collectProp(toJSON(), "accessibilityLabel")).toContain("لوحة حبرية لقاعات الامتحان فارغة");
  });

  it("stages the library: «لا توجد ملفات»", async () => {
    const { getByText } = await render(<EmptyState room="library" />);
    expect(getByText("لا توجد ملفات")).toBeTruthy();
  });

  it("stages the lecture hall: «لا توجد محاضرات»", async () => {
    const { getByText } = await render(<EmptyState room="lecture-hall" />);
    expect(getByText("لا توجد محاضرات")).toBeTruthy();
  });

  it("stages the building: «لا يوجد محتوى»", async () => {
    const { getByText } = await render(<EmptyState room="building" />);
    expect(getByText("لا يوجد محتوى")).toBeTruthy();
  });

  it("explicit title/message override the room defaults", async () => {
    const { getByText, queryByText } = await render(
      <EmptyState room="library" title="رفّك خالٍ" message="لم تُرفع مواد بعد." />,
    );
    expect(getByText("رفّك خالٍ")).toBeTruthy();
    expect(queryByText("لا توجد ملفات")).toBeNull();
    expect(getByText("لم تُرفع مواد بعد.")).toBeTruthy();
  });

  it("BACKWARD COMPAT: legacy props render unchanged (no room)", async () => {
    const { getByText, toJSON } = await render(
      <EmptyState title="لا إشعارات" message="ستظهر الإشعارات هنا." />,
    );
    expect(getByText("لا إشعارات")).toBeTruthy();
    expect(getByText("ستظهر الإشعارات هنا.")).toBeTruthy();
    // no plan sheet sneaks in for legacy call sites
    expect(collectProp(toJSON(), "vbWidth")).toHaveLength(0);
  });
});

describe("ErrorState (R334 report action)", () => {
  it("renders retry + «إبلاغ عن مشكلة» when onReport is given", async () => {
    const { getByText } = await render(
      <ErrorState onRetry={() => undefined} onReport={() => undefined} />,
    );
    expect(getByText("إعادة المحاولة")).toBeTruthy();
    expect(getByText("إبلاغ عن مشكلة")).toBeTruthy();
  });

  it("BACKWARD COMPAT: without onReport only the retry seat renders", async () => {
    const { getByText, queryByText } = await render(<ErrorState onRetry={() => undefined} />);
    expect(getByText("إعادة المحاولة")).toBeTruthy();
    expect(queryByText("إبلاغ عن مشكلة")).toBeNull();
  });
});

describe("OfflineState", () => {
  it("renders the honest no-cache-offline copy", async () => {
    const { getByText } = await render(<OfflineState />);
    expect(getByText("أنت غير متصل بالإنترنت")).toBeTruthy();
    expect(
      getByText("لا توجد نسخة محفوظة من هذه الصفحة — سيتم تحميلها عند عودة الاتصال."),
    ).toBeTruthy();
  });

  it("surfaces «إعادة المحاولة» when a retry handler is given", async () => {
    const { getByText } = await render(<OfflineState onRetry={() => undefined} />);
    expect(getByText("إعادة المحاولة")).toBeTruthy();
  });
});

describe("LoadingState (compact seat)", () => {
  it("renders an honest busy row with an Arabic label", async () => {
    const { getByText, toJSON } = await render(<LoadingState label="جارٍ تحميل الدرجات…" />);
    expect(getByText("جارٍ تحميل الدرجات…")).toBeTruthy();
    expect(collectProp(toJSON(), "accessibilityRole")).toContain("progressbar");
    expect(collectProp(toJSON(), "accessibilityState")).toContainEqual({ busy: true });
  });
});

describe("OfflineBanner (backward compat)", () => {
  it("renders when visible, null when not", async () => {
    const { getByText, toJSON, rerender } = await render(<OfflineBanner visible />);
    expect(getByText(/لا يوجد اتصال/)).toBeTruthy();
    await act(async () => {
      rerender(<OfflineBanner visible={false} />);
    });
    expect(toJSON()).toBeNull();
  });
});

/**
 * r396 — the announcement layer. A state that only changes pixels leaves a
 * screen-reader user with silence: the error, the offline notice and the
 * connectivity banner must be role=alert with a polite live region so they
 * are spoken when they appear. Skeletons are the opposite case — decoration
 * that must never be read out as empty boxes.
 */
describe("r396 — states announce themselves (or stay silent)", () => {
  it("ErrorState is an alert with a polite live region", async () => {
    const { toJSON } = await render(<ErrorState message="انقطع الاتصال." onRetry={() => undefined} />);
    const roles = collectProp(toJSON() as JsonNode, "accessibilityRole");
    expect(roles).toContain("alert");
    expect(collectProp(toJSON() as JsonNode, "accessibilityLiveRegion")).toContain("polite");
  });

  it("OfflineState is an alert with a polite live region", async () => {
    const { toJSON } = await render(<OfflineState />);
    expect(collectProp(toJSON() as JsonNode, "accessibilityRole")).toContain("alert");
    expect(collectProp(toJSON() as JsonNode, "accessibilityLiveRegion")).toContain("polite");
  });

  it("OfflineBanner is an alert with a polite live region", async () => {
    const { toJSON } = await render(<OfflineBanner visible />);
    expect(collectProp(toJSON() as JsonNode, "accessibilityRole")).toContain("alert");
    expect(collectProp(toJSON() as JsonNode, "accessibilityLiveRegion")).toContain("polite");
  });

  it("SkeletonList's placeholder blocks are hidden from the accessibility tree", async () => {
    const { toJSON } = await render(<SkeletonList rows={2} />);
    // Every skeleton block declares itself hidden — no empty-box announcements.
    expect(collectProp(toJSON() as JsonNode, "accessibilityElementsHidden").length).toBeGreaterThan(0);
    expect(collectProp(toJSON() as JsonNode, "importantForAccessibility")).toContain("no-hide-descendants");
  });
});
