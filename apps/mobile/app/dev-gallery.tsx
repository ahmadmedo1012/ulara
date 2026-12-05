/**
 * r396 — THE PRIMITIVES GALLERY (developer-only).
 *
 * DESIGN-MOBILE.md says every screen renders the same grammar: one type
 * ladder, one radius ladder, one press feedback, one state set. This route
 * is where that grammar is inspected side by side — every primitive × its
 * states × light/dark × RTL — without signing in, picking a role, or
 * hunting for a screen that happens to use the component.
 *
 * ACCESS: it renders nothing but an honest notice unless the build is a
 * development build (`__DEV__`) or a preview export opts in with
 * `EXPO_PUBLIC_SHOW_GALLERY=1`. A production binary therefore carries no
 * gallery surface, no seeded data, no debug affordance — the route stays
 * reachable only by an explicit deep link (`ulara://dev-gallery`), and it
 * is not linked from anywhere.
 *
 * WHAT IT DOES NOT DO: it does not fake a font scale (the OS owns that —
 * test it with Settings › Font size, the README recipe), and it does not
 * replay device gestures. It is a static specimen sheet: what the token
 * actually paints, in both themes, in the app's forced RTL.
 */
import { View } from "react-native";
import { useState } from "react";
import { StackHeader } from "@/components/shell/AppTopBar";
import {
  ActionSheet,
  AppSheet,
  Avatar,
  Badge,
  Button,
  Card,
  ChipGroup,
  ConfirmSheet,
  ErrorState,
  EmptyState,
  Field,
  FilterSheet,
  Glyph,
  Hairline,
  IconButton,
  KpiCard,
  LedgerRow,
  OfflineBanner,
  OfflineState,
  ProgressBar,
  Screen,
  SearchBar,
  SecretField,
  SectionBar,
  Segmented,
  SelectField,
  SkeletonList,
  StatLine,
  T,
  toast,
} from "@/components/ui";
import type { GlyphName } from "@/components/ui";
import { GLYPHS } from "@/components/ui/glyphs";
import { CountUp, PressableScale, RingProgress, Skeleton } from "@/motion";
import { setThemePreference, usePalette, useTheme } from "@/design/theme";
import { radius, sp, type } from "@/design/tokens";
import { haptics } from "@/haptics";
import { latn, pct } from "@/lib/format";
import X from "lucide-react-native/icons/x";

const DEV = typeof __DEV__ !== "undefined" ? __DEV__ : false;
const OPTED_IN = process.env.EXPO_PUBLIC_SHOW_GALLERY === "1";
const VISIBLE = DEV || OPTED_IN;

function Row({ children }: { children: React.ReactNode }) {
  return <View style={{ flexDirection: "row", flexWrap: "wrap", gap: sp[8], alignItems: "center" }}>{children}</View>;
}

export default function DevGallery() {
  const { name } = useTheme();
  const p = usePalette();
  /* A7-28: the sheet seats mount on demand (the engines load on first
     OPEN — the same lazy law every screen rides). */
  const [appSheet, setAppSheet] = useState(false);
  const [confirmSheet, setConfirmSheet] = useState(false);
  const [actionSheet, setActionSheet] = useState(false);
  const [filterSheet, setFilterSheet] = useState(false);
  const [segment, setSegment] = useState("a");
  const [chip, setChip] = useState("general");
  const [secret, setSecret] = useState("");
  const [search, setSearch] = useState("");

  if (!VISIBLE) {
    return (
      <Screen>
        <StackHeader title="معرض المكوّنات" right onBack={() => undefined} />
        <EmptyState
          title="غير متاح في هذه النسخة"
          message="معرض المكوّنات يُفتح في نسخة التطوير فقط. النسخة المنشورة لا تحتويه."
          room="building"
        />
      </Screen>
    );
  }

  return (
    <Screen>
      <StackHeader title="معرض المكوّنات" kicker="r396 · dev only" right onBack={() => undefined} />

      <SectionBar index="01" title="الأزرار" />
      <Card>
        <Row>
          <Button label="أساسي" onPress={() => haptics.impact("light")} />
          <Button label="إبراز" kind="accent" onPress={() => undefined} />
          <Button label="ثانوي" kind="ghost" onPress={() => undefined} />
          <Button label="خطر" kind="danger" onPress={() => undefined} />
        </Row>
        <Row>
          <Button label="صغير" small onPress={() => undefined} />
          <Button label="يعمل…" loading onPress={() => undefined} />
          <Button label="معطّل" disabled onPress={() => undefined} />
          <IconButton label="إغلاق" onPress={() => undefined}>
            <X size={20} color={p.text} />
          </IconButton>
        </Row>
      </Card>

      <SectionBar index="02" title="الطباعة" />
      <Card>
        {(["display", "h1", "h2", "h3", "h4", "bodyLg", "body", "sm", "xs"] as const).map((v) => (
          <T key={v} variant={v}>
            {`${v} — ${latn(type[v === "bodyLg" ? "bodyLg" : v === "display" ? "display" : v] ?? 0)}px — أُلارا`}
          </T>
        ))}
        <T variant="mono">MONO · DRAFTING LABEL</T>
      </Card>

      <SectionBar index="03" title="الحالات" />
      <Card>
        <T variant="h4" weight="bold">
          تحميل
        </T>
        <SkeletonList rows={2} />
        <Hairline />
        <T variant="h4" weight="bold">
          فراغ
        </T>
        <EmptyState room="library" />
        <T variant="h4" weight="bold">
          خطأ
        </T>
        <ErrorState message="تعذّر تحميل البيانات التجريبية." onRetry={() => undefined} />
        <T variant="h4" weight="bold">
          بلا اتصال
        </T>
        <OfflineState onRetry={() => undefined} />
        <OfflineBanner visible />
      </Card>

      <SectionBar index="04" title="الحقول" />
      <Card>
        <Field label="البريد الجامعي" value="" onChangeText={() => undefined} hint="مثال: name@univ.edu.ly" />
        <Field
          label="بحقل خطأ"
          value="خطأ"
          onChangeText={() => undefined}
          error="أدخل بريدًا صحيحًا."
        />
        <Field label="حقل معطّل" value="" onChangeText={() => undefined} editable={false} />
      </Card>

      <SectionBar index="05" title="الشرائح والأرقام" />
      <Card>
        <Row>
          <Badge label="حاضر" tone="mint" />
          <Badge label="متأخر" tone="yellow" />
          <Badge label="غائب" tone="rose" />
          <Badge label="معلومات" tone="sky" />
          <Badge label="عام" tone="grey" />
        </Row>
        <Row>
          <CountUp value={128} />
          <T variant="body">{pct(0.73)}</T>
          <RingProgress progress={0.73} accessibilityLabel="نسبة الإتقان 73 بالمئة" labelInset />
        </Row>
      </Card>

      <SectionBar index="06" title="الحركة واللمس" />
      <Card>
        <PressableScale onPress={() => haptics.selection()}>
          <View style={{ padding: sp[16], borderRadius: radius.md, backgroundColor: p.surface }}>
            <T variant="body">اضغط لتجربة انضغاط اللمس</T>
          </View>
        </PressableScale>
        <Skeleton width="60%" height={12} />
      </Card>

      <SectionBar index="07" title="السلالم" />
      <Card>
        <Row>
          {(["xs", "sm", "md", "lg", "xl", "2xl", "3xl"] as const).map((r) => (
            <View
              key={r}
              style={{ width: 56, height: 56, borderRadius: radius[r], borderWidth: 1, borderColor: p.border, alignItems: "center", justifyContent: "center" }}
            >
              <T variant="xs">{r}</T>
            </View>
          ))}
        </Row>
      </Card>

      <SectionBar index="08" title="المظهر" />
      <Row>
        <Button label={name === "light" ? "إلى الداكن" : "إلى الفاتح"} kind="ghost" onPress={() => setThemePreference(name === "light" ? "dark" : "light")} />
        <Button label="إشعار تجريبي" kind="ghost" onPress={() => toast.info("هذه رسالة معرض فقط.")} />
      </Row>

      <SectionBar index="09" title="بقية الحقول" />
      <Card>
        <SecretField label="كلمة المرور" value={secret} onChangeText={setSecret} secureToggle />
        <SelectField label="اختر قيمة" value={null} options={[{ id: "1", label: "خيار واحد" }, { id: "2", label: "خياران" }]} onSelect={() => undefined} />
        <SearchBar value={search} onChange={setSearch} placeholder="ابحث…" />
      </Card>

      <SectionBar index="10" title="الشرائح المقطعية والمجموعات" />
      <Card>
        <Segmented
          selectedId={segment}
          onSelect={setSegment}
          options={[
            { id: "a", label: "أول" },
            { id: "b", label: "ثانٍ" },
            { id: "c", label: "ثالث" },
          ]}
        />
        <ChipGroup
          selectedId={chip}
          onSelect={setChip}
          options={[
            { id: "general", label: "عام" },
            { id: "featured", label: "مُميّز" },
            { id: "calm", label: "هادئ" },
          ]}
        />
      </Card>

      <SectionBar index="11" title="البيانات والقياس" />
      <Card>
        <KpiCard label="الطلاب" value={128} />
        <StatLine label="الحضور" value="92%" />
        <ProgressBar ratio={0.64} label="تقدّم 64 بالمئة" />
        <Row>
          <Avatar initials="أح" />
          <Avatar initials="سـ" />
        </Row>
      </Card>
      <Card>
        <LedgerRow accessibilityLabel="صف دفتر تجريبي">
          <T variant="body">صف دفتر (LedgerRow) — أول سطر</T>
          <T variant="sm" color="muted">سطر ثانٍ هادئ</T>
        </LedgerRow>
      </Card>

      <SectionBar index="12" title="الرسوم الثنائية (كل التعريفات)" />
      <Card>
        <Row>
          {(Object.keys(GLYPHS) as GlyphName[]).map((g) => (
            <Glyph key={g} name={g} size={22} color={p.text} accessibilityLabel={g} />
          ))}
        </Row>
      </Card>

      <SectionBar index="13" title="الأوراق (تُحمَّل عند أول فتح)" />
      <Card>
        <Row>
          <Button label="ورقة عامة" kind="ghost" onPress={() => setAppSheet(true)} />
          <Button label="تأكيد" kind="ghost" onPress={() => setConfirmSheet(true)} />
          <Button label="إجراءات" kind="ghost" onPress={() => setActionSheet(true)} />
          <Button label="تصفية" kind="ghost" onPress={() => setFilterSheet(true)} />
        </Row>
      </Card>

      {appSheet ? (
        <AppSheet open onClose={() => setAppSheet(false)} title="ورقة عامة" snap="md">
          <T variant="body">محتوى تجريبي للورقة العامة.</T>
        </AppSheet>
      ) : null}
      {confirmSheet ? (
        <ConfirmSheet
          open
          onClose={() => setConfirmSheet(false)}
          title="تأكيد الإجراء"
          message="هذا تأكيد تجريبي — لا يمس أي بيانات."
          confirmLabel="تأكيد"
          onConfirm={() => setConfirmSheet(false)}
        />
      ) : null}
      {actionSheet ? (
        <ActionSheet
          open
          onClose={() => setActionSheet(false)}
          title="إجراءات تجريبية"
          actions={[{ label: "مشاركة", onPress: () => setActionSheet(false) }, { label: "إلغاء", onPress: () => setActionSheet(false) }]}
        />
      ) : null}
      {filterSheet ? (
        <FilterSheet
          open={filterSheet}
          onClose={() => setFilterSheet(false)}
          title="تصفية تجريبية"
          onApply={() => setFilterSheet(false)}
          onReset={() => undefined}
        >
          <T variant="body">جسم التصفية التجريبية — خانات اختيار هنا.</T>
        </FilterSheet>
      ) : null}
    </Screen>
  );
}
