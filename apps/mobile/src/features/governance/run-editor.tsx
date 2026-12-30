/** Status, dates, delivery mode and price of a provider's run (web RunEditor). */
import { useState } from "react";
import { View } from "react-native";
import { useMutation } from "@tanstack/react-query";
import { adminApi, type CourseRun, type RunUpdate } from "@/api/admin";
import { localInstant } from "@/features/governance/session-form";
import { humanizeError } from "@/lib/errors";
import { sp } from "@/design/tokens";
import { T } from "@/components/ui/text";
import { Button } from "@/components/ui/pressables";
import { Field, SelectField, normalizeDigits } from "@/components/ui/fields";
import { toast } from "@/components/ui/toast";

export const RUN_STATUS_LABEL: Record<NonNullable<CourseRun["runStatus"]>, string> = {
  DRAFT: "مسودة",
  OPEN: "مفتوحة",
  CLOSED: "التسجيل مغلق",
  CANCELLED: "ملغاة",
};

const MODE_LABEL: Record<NonNullable<CourseRun["deliveryMode"]>, string> = {
  IN_PERSON: "حضوري",
  ONLINE: "عن بُعد",
  HYBRID: "مدمج",
};

const MAX_PRICE_DINARS = 1_000_000;

const options = (labels: Record<string, string>) => Object.entries(labels).map(([id, label]) => ({ id, label }));

const localDate = (iso: string | null): string => {
  if (!iso) return "";
  const d = new Date(iso);
  const two = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
};

const draftOf = (run: CourseRun) => ({
  status: run.runStatus ?? "",
  start: localDate(run.startsAt),
  end: localDate(run.endsAt),
  mode: run.deliveryMode ?? "",
  price: run.priceMillimes === null ? "" : String(run.priceMillimes / 1000),
  capacity: String(run.capacity),
});

export function RunEditor({ run, onSaved }: { run: CourseRun; onSaved: () => void }) {
  const [before] = useState(() => draftOf(run));
  const [draft, setDraft] = useState(before);
  const set = (patch: Partial<typeof before>) => setDraft((current) => ({ ...current, ...patch }));

  // Dates cover the whole local day.
  const startsAt = draft.start ? localInstant(draft.start, "00:00") : null;
  const endsAt = draft.end ? localInstant(draft.end, "23:59") : null;
  endsAt?.setSeconds(59);
  const price = Number(draft.price);
  const capacity = Number(draft.capacity);
  const error =
    (draft.start && !startsAt) || (draft.end && !endsAt)
      ? "اكتب التاريخ بصيغة YYYY-MM-DD."
      : startsAt && endsAt && endsAt < startsAt
        ? "تاريخ النهاية يسبق تاريخ البداية"
        : draft.price && !(price >= 0 && price <= MAX_PRICE_DINARS)
          ? "السعر غير صالح"
          : draft.capacity !== before.capacity && !(Number.isInteger(capacity) && capacity >= 1 && capacity <= 10000)
            ? "السعة عدد صحيح من 1 إلى 10000"
            : null;

  // Only what changed, so untouched times are not rewritten. A cleared field is null.
  const changes: RunUpdate = {
    ...(draft.status !== before.status ? { runStatus: (draft.status || null) as CourseRun["runStatus"] } : {}),
    ...(draft.start !== before.start ? { startsAt: startsAt?.toISOString() ?? null } : {}),
    ...(draft.end !== before.end ? { endsAt: endsAt?.toISOString() ?? null } : {}),
    ...(draft.mode !== before.mode ? { deliveryMode: (draft.mode || null) as CourseRun["deliveryMode"] } : {}),
    ...(draft.price !== before.price ? { priceMillimes: draft.price ? Math.round(price * 1000) : null } : {}),
    ...(draft.capacity !== before.capacity ? { capacity } : {}),
  };

  const save = useMutation({
    mutationFn: (v: { id: string; changes: RunUpdate }) => adminApi.updateRun(v.id, v.changes),
    onSuccess: () => {
      toast.success(`حُفظت دفعة «${run.term}».`, "تمّ الحفظ");
      onSaved();
    },
    onError: (e) => toast.error(humanizeError(e), "تعذّر حفظ الدفعة"),
  });

  const statusOptions = options(RUN_STATUS_LABEL);
  const modeOptions = [{ id: "", label: "غير محدّدة" }, ...options(MODE_LABEL)];

  return (
    <View style={{ gap: sp[12] }}>
      <SelectField
        label="الحالة"
        value={statusOptions.find((o) => o.id === draft.status) ?? null}
        options={statusOptions}
        onSelect={(status) => set({ status: status as typeof before.status })}
      />
      <T variant="xs" color="muted">
        المسودة والمغلقة والملغاة لا تقبل تسجيلًا جديدًا. المسجّلون يبقون ولا يُشعَرون تلقائيًا. الإلغاء يلغي الجلسات القادمة
      </T>
      <Field label="تاريخ البداية (اختياري)" value={draft.start} onChangeText={(v) => set({ start: normalizeDigits(v) })} hint="بصيغة YYYY-MM-DD" accessibilityLabel="تاريخ البداية" />
      <Field label="تاريخ النهاية (اختياري)" value={draft.end} onChangeText={(v) => set({ end: normalizeDigits(v) })} hint="بصيغة YYYY-MM-DD" accessibilityLabel="تاريخ النهاية" />
      <SelectField
        label="طريقة التقديم (اختياري)"
        value={modeOptions.find((o) => o.id === draft.mode) ?? null}
        options={modeOptions}
        onSelect={(mode) => set({ mode: mode as typeof before.mode })}
      />
      <Field label="السعة" value={draft.capacity} onChangeText={(v) => set({ capacity: normalizeDigits(v) })} keyboardType="number-pad" accessibilityLabel="السعة" />
      <Field
        label="السعر بالدينار (اختياري)"
        value={draft.price}
        onChangeText={(v) => set({ price: normalizeDigits(v).replace("٫", ".") })}
        keyboardType="decimal-pad"
        hint="يُحفظ مع الدورة. لا يُحصَّل عبر المنصّة"
        accessibilityLabel="السعر"
      />
      {error ? <T variant="sm" color="danger">{error}</T> : null}
      <Button
        label="حفظ الدفعة"
        kind="accent"
        loading={save.isPending}
        disabled={Object.keys(changes).length === 0 || !!error || save.isPending}
        onPress={() => save.mutate({ id: run.id, changes })}
      />
    </View>
  );
}
