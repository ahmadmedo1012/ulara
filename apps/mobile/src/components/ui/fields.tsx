import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentRef,
  type Ref,
} from "react";
import {
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
  type TextInputProps,
  type ReturnKeyTypeOptions,
  useWindowDimensions,
} from "react-native";
import Animated, {
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import ChevronDown from "lucide-react-native/icons/chevron-down";
import Eye from "lucide-react-native/icons/eye";
import EyeOff from "lucide-react-native/icons/eye-off";
import Search from "lucide-react-native/icons/search";
import X from "lucide-react-native/icons/x";
import { springConfig as lifeSpring } from "@/brand/life";
import { usePalette, useStatusTones } from "@/design/theme";
import { sp, terminalNativeRadius, touchFloor, type } from "@/design/tokens";
import {
  durations,
  easings,
  pressFeedback,
  PressableScale,
  useReduceMotion,
} from "@/motion";
import { T, wrapLineLimit } from "./text";
import { OptionSheet } from "./surfaces";
import { InlineBusy } from "./boot";
import { slotDeltaFromRects, withMeasuredRect } from "./measured-anchor";

/**
 * Form fields — hairline inputs on paper, 44px floors, Arabic labels,
 * inline error association (accessibilityLabel / error text paired).
 *
 * R334 B5 (forms & keyboard) — additive upgrade, every pre-existing
 * export and prop keeps working (all 30+ screens untouched):
 *   · `Field` gains: purpose→textContentType/autoComplete mapping,
 *     input masks (digits/phone/username), disabled + loading states,
 *     a focus ring from the palette tokens, error announcement for
 *     screen readers, and automatic returnKeyType chaining
 *     (next/done) when rendered inside `FormScreen`/`FormFieldsProvider`
 *     (./form.tsx) — the provider lives here so fields never import
 *     form.tsx (no cycle).
 *   · `SecretField` keeps its name/props; the toggle now shows the
 *     Arabic caption «إظهار»/«إخفاء» beside the eye icon.
 */

/* ── field-registration context (driven by <FormScreen> in ./form.tsx) ── */

export interface FormFieldsApi {
  /** Register a focusable field; returns its unregister function. */
  register: (field: { id: string; focus: () => void }) => () => void;
  /** True when `id` is the last registered field (its return key = «تم»). */
  isLast: (id: string) => boolean;
  /** Move focus to the field registered after `id`. */
  focusNext: (id: string) => void;
  /** The form's primary action (wired by FormScreen) for the last field. */
  submit?: () => void;
}

export const FormFieldsContext = createContext<FormFieldsApi | null>(null);

/** Read the ambient field registry (null outside a form provider). */
export function useFormFields(): FormFieldsApi | null {
  return useContext(FormFieldsContext);
}

/* ── purpose → autofill mapping ─────────────────────────────────────── */

export type FieldPurpose =
  | "email"
  | "username"
  | "name"
  | "password"
  | "newPassword"
  | "phone"
  | "oneTimeCode"
  | "url";

type PurposeDefaults = Partial<
  Pick<
    TextInputProps,
    | "textContentType"
    | "autoComplete"
    | "keyboardType"
    | "autoCapitalize"
    | "autoCorrect"
  >
>;

const PURPOSE_MAP: Record<FieldPurpose, PurposeDefaults> = {
  email: {
    textContentType: "emailAddress",
    autoComplete: "email",
    keyboardType: "email-address",
    autoCapitalize: "none",
    autoCorrect: false,
  },
  username: {
    textContentType: "username",
    autoComplete: "username",
    keyboardType: "default",
    autoCapitalize: "none",
    autoCorrect: false,
  },
  name: { textContentType: "name", autoComplete: "name" },
  password: { textContentType: "password", autoComplete: "password", autoCorrect: false },
  newPassword: { textContentType: "newPassword", autoComplete: "password-new", autoCorrect: false },
  phone: { textContentType: "telephoneNumber", autoComplete: "tel", keyboardType: "phone-pad" },
  oneTimeCode: { textContentType: "oneTimeCode", autoComplete: "sms-otp", keyboardType: "number-pad" },
  url: { textContentType: "URL", autoComplete: "url", autoCapitalize: "none", autoCorrect: false },
};

/* ── input masks ────────────────────────────────────────────────────── */

export type FieldMask = "digits" | "phone" | "username";

/** Arabic-Indic (٠-٩) and Persian (۰-۹) numerals → ASCII digits. */
export function normalizeDigits(text: string): string {
  const arabic = "٠١٢٣٤٥٦٧٨٩";
  const persian = "۰۱۲۳۴۵۶۷۸۹";
  return text.replace(/[٠-٩۰-۹]/g, (d) => {
    const a = arabic.indexOf(d);
    if (a >= 0) return String(a);
    const p = persian.indexOf(d);
    return p >= 0 ? String(p) : d;
  });
}

export function applyFieldMask(mask: FieldMask, text: string): string {
  switch (mask) {
    case "digits":
      return normalizeDigits(text).replace(/[^\d]/g, "");
    case "phone": {
      // digits only (Arabic-Indic normalized); a single leading "+" survives
      const hadPlus = text.trimStart().startsWith("+");
      const digits = normalizeDigits(text).replace(/[^\d]/g, "");
      return (hadPlus ? "+" : "") + digits;
    }
    case "username":
      return text
        .toLowerCase()
        .replace(/[^a-z0-9._-]/g, "")
        .replace(/^[._-]+/, "");
  }
}

/* ── Field ──────────────────────────────────────────────────────────── */

export interface FieldProps extends TextInputProps {
  label: string;
  error?: string | null;
  hint?: string | null;
  required?: boolean;
  containerStyle?: StyleProp<ViewStyle>;
  /** R334 B5: explicit registration id inside a form (default: the label). */
  fieldId?: string;
  /** R334 B5: autofill purpose — maps to textContentType/autoComplete. */
  purpose?: FieldPurpose;
  /** R334 B5: input mask applied on every change. */
  mask?: FieldMask;
  /** R334 B5: locks editing (async work in flight on this field). */
  loading?: boolean;
  /** R334 B5: disables editing with a quiet ink (still 48px tall). */
  disabled?: boolean;
  /** R334 B5: renders the «إظهار»/«إخفاء» secure toggle (SecretField). */
  secureToggle?: boolean;
  /** React 19 ref-as-prop — forwarded to the TextInput (RHF `register`). */
  ref?: Ref<ComponentRef<typeof TextInput>>;
}

export function Field({
  label,
  error,
  hint,
  required,
  containerStyle,
  fieldId,
  purpose,
  mask,
  loading,
  disabled,
  secureToggle,
  ref,
  ...input
}: FieldProps) {
  const p = usePalette();
  /* 2026: the error state rides the rose danger family — never the
   * accent (the royal signal is not an error state). */
  const tones = useStatusTones();
  const ctx = useContext(FormFieldsContext);
  const [focused, setFocused] = useState(false);
  const [show, setShow] = useState(false);
  const inputRef = useRef<ComponentRef<typeof TextInput> | null>(null);
  const reduced = useReduceMotion();

  /* LIFE — focus bloom: a soft ink ring settles IN with the control's own
   * physics (opacity, transform-only) instead of the border snapping. */
  const bloom = useSharedValue(0);
  useEffect(() => {
    const target = focused ? 1 : 0;
    bloom.value = reduced
      ? target
      : withTiming(target, { duration: durations.press, easing: easings.outCubic, reduceMotion: ReduceMotion.System });
  }, [focused, reduced, bloom]);
  const bloomStyle = useAnimatedStyle(() => ({
    opacity: bloom.value,
    transform: [{ scale: 1 + 0.005 * (1 - bloom.value) }],
  }));

  /* LIFE — the error nudge: the field itself answers a failed validation
   * with ONE small lateral settle (±4dp, < 300ms) — a nudge, never a
   * violent shake; reduced motion keeps the colour alone. */
  const nudgeX = useSharedValue(0);
  const firstError = useRef(true);
  useEffect(() => {
    if (!error) {
      firstError.current = true;
      return;
    }
    if (reduced || firstError.current) {
      // the initial render with a server error doesn't shake — only a NEW
      // validation failure on a field the user is working with does
      firstError.current = false;
      return;
    }
    nudgeX.value = withSequence(
      withTiming(-4, { duration: 60, easing: easings.outCubic, reduceMotion: ReduceMotion.System }),
      withTiming(4, { duration: 60, easing: easings.outCubic, reduceMotion: ReduceMotion.System }),
      withTiming(-2, { duration: 60, easing: easings.outCubic, reduceMotion: ReduceMotion.System }),
      withTiming(0, { duration: 80, easing: easings.outCubic, reduceMotion: ReduceMotion.System }),
    );
  }, [error, reduced, nudgeX]);
  const nudgeStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: nudgeX.value }],
  }));

  const id = fieldId ?? label;
  const isLastField = ctx?.isLast(id) ?? true;
  // depend on the STABLE register callback (not the api object — it is
  // recreated whenever the order state changes, which would unregister +
  // re-register every field on each pass: an update ping-pong loop).
  const register = ctx?.register;

  // register into the ambient form (focus chain + returnKeyType) —
  // fires once per field mount (register is useCallback-stable).
  useEffect(() => {
    if (!register) return;
    return register({
      id,
      focus: () => inputRef.current?.focus(),
    });
  }, [register, id]);

  // merged caller ref + internal ref (React 19 ref-as-prop)
  const setRef = (el: ComponentRef<typeof TextInput> | null) => {
    inputRef.current = el;
    if (typeof ref === "function") ref(el);
    else if (ref && typeof ref === "object") (ref as { current: ComponentRef<typeof TextInput> | null }).current = el;
  };

  // return-key chaining: explicit props win; inside a form the key reads
  // «التالي» until the last field («تم»), and submitting the last field
  // fires the form's primary action.
  const autoKey: ReturnKeyTypeOptions | undefined = ctx ? (isLastField ? "done" : "next") : undefined;
  const autoSubmit = useMemo(() => {
    if (!ctx) return undefined;
    return isLastField ? () => ctx.submit?.() : () => ctx.focusNext(id);
  }, [ctx, isLastField, id]);

  const merged: TextInputProps = purpose ? { ...PURPOSE_MAP[purpose], ...input } : input;
  const locked = disabled || loading;
  const leadingWidth = (secureToggle ? 64 : 0) + (loading ? touchFloor : 0);

  return (
    <View style={[{ gap: sp[6] }, containerStyle]}>
      <T variant="sm" weight="medium" color={error ? "danger" : "secondary"}>
        {label}
        {/* r420 B3 (lead emulator @200%): a plain space let the required
         * marker wrap onto its own line away from the label at 200% text;
         * NBSP binds it to the label's last word as one inline unit. */}
        {required ? "\u00A0*" : ""}
      </T>
      <View>
        <Animated.View style={nudgeStyle}>
          <TextInput
            ref={setRef}
            placeholderTextColor={p.textFaint}
            accessibilityLabel={input.accessibilityLabel ?? (error ? `${label} — ${error}` : label)}
            {...merged}
            secureTextEntry={secureToggle ? !show : merged.secureTextEntry}
            editable={locked ? false : merged.editable}
            accessibilityState={disabled ? { disabled: true } : merged.accessibilityState}
            onChangeText={(text) => {
              input.onChangeText?.(mask ? applyFieldMask(mask, text) : text);
            }}
            onFocus={(e) => {
              setFocused(true);
              input.onFocus?.(e);
            }}
            onBlur={(e) => {
              setFocused(false);
              input.onBlur?.(e);
            }}
            returnKeyType={input.returnKeyType ?? autoKey}
            onSubmitEditing={input.onSubmitEditing ?? autoSubmit}
            style={[
              {
                backgroundColor: p.surface,
                borderWidth: StyleSheet.hairlineWidth,
                borderRadius: terminalNativeRadius.control,
                borderColor: error ? tones.rose.ink : focused ? p.accentInk : p.border,
                paddingHorizontal: sp[12],
                paddingLeft: leadingWidth ? leadingWidth + sp[8] : sp[12],
                minHeight: 48,
                color: locked ? p.textMuted : p.text,
                fontSize: type.bodyLg,
                textAlign: "right",
                opacity: disabled ? 0.6 : 1,
              },
              merged.style as StyleProp<TextStyle>,
            ]}
          />
          {/* LIFE focus bloom — a quiet ink ring that settles over the
              field; decoration, never announced, never blocking. */}
          <Animated.View
            pointerEvents="none"
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={[
              StyleSheet.absoluteFill,
              bloomStyle,
              {
                borderWidth: 1.5,
                borderRadius: terminalNativeRadius.control,
                borderColor: error ? tones.rose.ink : p.accentInk,
              },
            ]}
          />
        </Animated.View>
        {secureToggle || loading ? (
          <View
            style={{
              position: "absolute",
              left: 0,
              bottom: 0,
              flexDirection: "row",
              alignItems: "center",
              height: 48,
            }}
          >
            {loading ? (
              <View style={{ width: touchFloor, height: 48, alignItems: "center", justifyContent: "center" }}>
                <InlineBusy size={12} color={p.textMuted} />
              </View>
            ) : null}
            {secureToggle ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={show ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"}
                onPress={() => setShow((v) => !v)}
                style={({ pressed }) => [{
                  minHeight: 48,
                  minWidth: touchFloor,
                  paddingHorizontal: sp[4],
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 2,
                }, pressed && { opacity: pressFeedback.linkOpacity }]}
              >
                {show ? <EyeOff size={18} color={p.textMuted} /> : <Eye size={18} color={p.textMuted} />}
                <T variant="xs" color="muted">
                  {show ? "إخفاء" : "إظهار"}
                </T>
              </Pressable>
            ) : null}
          </View>
        ) : null}
      </View>
      {error ? (
        <T variant="sm" color="danger" accessibilityRole="alert" accessibilityLiveRegion="polite">
          {error}
        </T>
      ) : hint ? (
        <T variant="sm" color="muted">
          {hint}
        </T>
      ) : null}
    </View>
  );
}

export function SecretField({
  label,
  error,
  hint,
  fieldId,
  loading,
  disabled,
  ...input
}: FieldProps) {
  return (
    <Field
      label={label}
      error={error}
      hint={hint}
      fieldId={fieldId}
      loading={loading}
      disabled={disabled}
      secureToggle
      autoCorrect={false}
      textContentType="password"
      {...input}
    />
  );
}

/** Enumerated choice rendered as a pressable input row opening an OptionSheet. */
export function SelectField({
  label,
  value,
  options,
  onSelect,
  placeholder = "اختر…",
  error,
  loading,
  disabled,
  sheetTitle,
  emptyLabel,
}: {
  label: string;
  value: { id: string; label: string } | null;
  options: { id: string; label: string; sub?: string | null }[];
  onSelect: (id: string) => void;
  placeholder?: string;
  error?: string | null;
  loading?: boolean;
  disabled?: boolean;
  sheetTitle?: string;
  emptyLabel?: string;
}) {
  const p = usePalette();
  /* 2026: the error state rides the rose danger family (see Field). */
  const tones = useStatusTones();
  const [open, setOpen] = useState(false);
  return (
    <View style={{ gap: sp[6] }}>
      <T variant="sm" weight="medium" color={error ? "danger" : "secondary"}>
        {label}
      </T>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        disabled={disabled}
        onPress={() => setOpen(true)}
        style={({ pressed }) => ({
          flexDirection: "row",
          alignItems: "center",
          gap: sp[8],
          backgroundColor: pressed ? p.surfaceHover : p.surface,
          borderWidth: StyleSheet.hairlineWidth,
          borderRadius: terminalNativeRadius.control,
          borderColor: error ? tones.rose.ink : p.border,
          paddingHorizontal: sp[12],
          minHeight: 48,
          opacity: disabled ? 0.5 : 1,
        })}
      >
        <View style={{ flex: 1 }}>
          <T variant="body" color={value ? "text" : "muted"}>
            {value ? value.label : placeholder}
          </T>
        </View>
        {loading ? <T variant="sm" color="muted">جارٍ التحميل…</T> : <ChevronDown size={18} color={p.textMuted} />}
      </Pressable>
      {error ? (
        <T variant="sm" color="danger">
          {error}
        </T>
      ) : null}
      <OptionSheet
        open={open}
        onClose={() => setOpen(false)}
        title={sheetTitle ?? label}
        options={options}
        onSelect={onSelect}
        selectedId={value?.id ?? null}
        loading={loading}
        emptyLabel={emptyLabel}
      />
    </View>
  );
}

/** Search pill for list headers. */
export function SearchBar({
  value,
  onChange,
  placeholder = "ابحث…",
  onClear,
  autoFocus,
}: {
  value: string;
  onChange: (q: string) => void;
  placeholder?: string;
  onClear?: () => void;
  autoFocus?: boolean;
}) {
  const p = usePalette();
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: sp[8],
        borderWidth: StyleSheet.hairlineWidth,
        borderRadius: terminalNativeRadius.control,
        borderColor: p.border,
        backgroundColor: p.surface,
        paddingHorizontal: sp[12],
        minHeight: 48,
      }}
    >
      <Search size={18} color={p.textMuted} />
      <TextInput
        accessibilityLabel={placeholder}
        placeholder={placeholder}
        placeholderTextColor={p.textFaint}
        value={value}
        onChangeText={onChange}
        autoFocus={autoFocus}
        returnKeyType="search"
        style={{ flex: 1, color: p.text, fontSize: type.bodyLg, textAlign: "right", paddingVertical: 12 }}
      />
      {value.length > 0 ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="مسح البحث"
          onPress={() => (onClear ? onClear() : onChange(""))}
          hitSlop={4}
          style={({ pressed }) => [{ width: touchFloor, height: touchFloor, alignItems: "center", justifyContent: "center" }, pressed && { opacity: pressFeedback.linkOpacity }]}
        >
          <X size={16} color={p.textMuted} />
        </Pressable>
      ) : null}
    </View>
  );
}

/**
 * The slab geometry for a segment, from Yoga-measured rects.
 *
 * r424-r2 B4 — measured, NOT direction-flagged: the old seat keyed
 * the slab's translate sign on `I18nManager.isRTL`, but on the
 * capture emulator the JS flag disagrees with Yoga's direction
 * (the r383 onboarding note), so slots ≥ 1 sent the slab
 * off-container and the selected label (primaryFg white) sat on
 * bare surface — «النظام» white-on-white in light theme (tour
 * frame 15). The shared grammar now lives in ./measured-anchor
 * (slotDeltaFromRects — the r424-r3 B7 extraction, reused by the
 * TabBar dot): logical `start` anchor under options[0] at offset
 * 0, spring to the physical rect delta. This wrapper keeps the
 * slab's 2dp inset. Returns null until both rects are measured
 * (no guessed slab).
 */
const SEGMENTED_SLAB_INSET = 2;

export function segmentedSlabGeometry(
  rects: ReadonlyArray<{ x: number; width: number } | undefined>,
  slot: number,
  physicalAnchorX?: number,
): { offset: number; width: number } | null {
  const delta = slotDeltaFromRects(rects, slot);
  const target = rects[slot];
  if (!delta || !target) return null;
  return {
    offset: physicalAnchorX === undefined ? delta.offset : target.x - physicalAnchorX + SEGMENTED_SLAB_INSET,
    width: delta.width - 2 * SEGMENTED_SLAB_INSET,
  };
}

/**
 * Segmented control — role tab pills. LIFE: the active slab is a REAL
 * sliding indicator — one primary pill that SPRINGS to the new segment
 * (transform-only, UI thread; the FLIP law's native form) instead of the
 * active background teleporting between items. Reduced motion: the slab
 * jumps instantly (colour still communicates the selection). The slab
 * (`primary` fill) always carries its paired `primaryFg` label ink —
 * the AA-pinned pair (contrast.test.ts) in BOTH themes; the measured
 * geometry above is what guarantees the fill is actually under the
 * label it inks.
 */
export function Segmented({
  options,
  selectedId,
  onSelect,
  style,
}: {
  options: { id: string; label: string }[];
  selectedId: string;
  onSelect: (id: string) => void;
  style?: StyleProp<ViewStyle>;
}) {
  const p = usePalette();
  /* r383 — at OS text ≥ 150 % a segment label wraps to two lines instead
   * of clipping inside its pill: the control grows taller, the glyphs
   * never shrink («الحل ليس التصغير أبدًا»). */
  const { fontScale } = useWindowDimensions();
  const reduced = useReduceMotion();

  /* ── the sliding slab (UI thread, transform only) ─────────────────── */
  const [rects, setRects] = useState<ReadonlyArray<{ x: number; width: number } | undefined>>([]);
  const slot = Math.max(
    options.findIndex((o) => o.id === selectedId),
    0,
  );
  const web = Platform.OS === "web";
  const [webAnchorX, setWebAnchorX] = useState<number>();
  const slabGeom = segmentedSlabGeometry(rects, slot, web ? webAnchorX : undefined);
  const slabTargetX = slabGeom?.offset ?? 0;
  const slabX = useSharedValue(0);
  const webSlabReady = useSharedValue(false);
  const slabPlaced = useRef(false);
  useEffect(() => {
    if (!slabGeom || (web && webAnchorX === undefined)) return;
    /* First measured frame: place instantly — springing from x=0 would
     * sweep the slab across the control on every mount. */
    if (!slabPlaced.current) {
      slabPlaced.current = true;
      slabX.value = slabTargetX;
      if (web) webSlabReady.value = true;
      return;
    }
    slabX.value = reduced ? slabTargetX : withSpring(slabTargetX, lifeSpring("snappy"));
  }, [slabGeom, slabTargetX, reduced, slabX, web, webAnchorX, webSlabReady]);
  const slabStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: slabX.value }],
    ...(web ? { opacity: webSlabReady.value ? 1 : 0 } : {}),
  }));

  return (
    <View
      style={[
        {
          flexDirection: "row",
          borderWidth: StyleSheet.hairlineWidth,
          borderRadius: terminalNativeRadius.control,
          borderColor: p.border,
          backgroundColor: p.surface,
        },
        style,
      ]}
    >
      {/* Keep Yoga's logical start anchor on native. React Native Web can
          localize `start` as LTR while CSS lays out the row as RTL. Use a
          physical left anchor there and measure it in the same untransformed
          coordinates as the tabs. Do not paint at the provisional origin. */}
      {slabGeom ? (
        <Animated.View
          testID="segmented-indicator"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          pointerEvents="none"
          onLayout={web ? ({ nativeEvent }) => setWebAnchorX(nativeEvent.layout.x) : undefined}
          style={[
            {
              position: "absolute",
              top: SEGMENTED_SLAB_INSET,
              bottom: SEGMENTED_SLAB_INSET,
              ...(web ? { left: SEGMENTED_SLAB_INSET } : { start: SEGMENTED_SLAB_INSET }),
              width: slabGeom.width,
              borderRadius: terminalNativeRadius.control,
              backgroundColor: p.primary,
            },
            slabStyle,
          ]}
        />
      ) : null}
      {options.map((o, i) => {
        const active = o.id === selectedId;
        return (
          <Pressable
            key={o.id}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onLayout={(e) => {
              const { x, width } = e.nativeEvent.layout;
              setRects((prev) => withMeasuredRect(prev, i, { x, width }));
            }}
            onPress={() => onSelect(o.id)}
            style={({ pressed }) => [{
              flex: 1,
              minHeight: touchFloor,
              alignItems: "center",
              justifyContent: "center",
              paddingHorizontal: sp[8],
            }, pressed && { opacity: pressFeedback.linkOpacity }]}
          >
            <T variant="sm" weight="bold" style={{ color: active ? p.primaryFg : p.textSecondary }} numberOfLines={wrapLineLimit(fontScale, 1)}>
              {o.label}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

/**
 * ChipGroup — the WRAPPING enum selector for option counts a Segmented
 * cannot seat (5+ labels, or long labels): a 320dp row gives a 6-way
 * Segmented ~47px per segment — «اختبار قصير» truncates mid-word. Same
 * active/inactive grammar as Segmented (primary slab + primaryFg ink on
 * surface), each chip a 44px touch floor; the row wraps instead of
 * scrolling (the horizontal-ScrollView idiom is retired — schedule.tsx
 * documents the smell).
 */
export function ChipGroup({
  options,
  selectedId,
  onSelect,
  style,
}: {
  options: { id: string; label: string }[];
  selectedId: string;
  onSelect: (id: string) => void;
  style?: StyleProp<ViewStyle>;
}) {
  const p = usePalette();
  /* r383 — same wrap rule as Segmented: chip labels never clip at
   * OS text ≥ 150 %; the chip grows, the row wraps on. */
  const { fontScale } = useWindowDimensions();
  return (
    <View style={[{ flexDirection: "row", flexWrap: "wrap", gap: sp[8] }, style]}>
      {options.map((o) => {
        const active = o.id === selectedId;
        /* LIFE: chips answer the finger with the ds press dip (UI-thread
         * scale + spring release) — selection then snaps the colours. */
        return (
          <PressableScale
            key={o.id}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            onPress={() => onSelect(o.id)}
            style={{
              minHeight: touchFloor,
              justifyContent: "center",
              paddingHorizontal: sp[12],
              borderWidth: StyleSheet.hairlineWidth,
              borderRadius: terminalNativeRadius.control,
              borderColor: active ? p.accentStrong : p.border,
              backgroundColor: active ? p.primary : p.surface,
            }}
          >
            <T variant="sm" weight="bold" style={{ color: active ? p.primaryFg : p.textSecondary }} numberOfLines={wrapLineLimit(fontScale, 1)}>
              {o.label}
            </T>
          </PressableScale>
        );
      })}
    </View>
  );
}
