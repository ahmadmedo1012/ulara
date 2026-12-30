/** Add one dated session to a run (web RunSessions form). */
import { useState } from "react";
import { View } from "react-native";
import { useMutation, useQuery } from "@tanstack/react-query";
import { adminApi, type SessionInput } from "@/api/admin";
import { institutionalApi } from "@/api/institutional";
import { useInstitutionScope } from "@/hooks/useInstitutionScope";
import { humanizeError } from "@/lib/errors";
import { sp } from "@/design/tokens";
import { T } from "@/components/ui/text";
import { Button } from "@/components/ui/pressables";
import { Field, SelectField, normalizeDigits } from "@/components/ui/fields";
import { toast } from "@/components/ui/toast";

const EMPTY = { date: "", from: "", to: "", trainerId: "", facilityId: "", room: "", link: "", topic: "" };

/** Local date and time to an instant; null when either is not a real value. */
export function localInstant(date: string, time: string): Date | null {
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  const t = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(time);
  if (!d || !t) return null;
  const at = new Date(+d[1]!, +d[2]! - 1, +d[3]!, +t[1]!, +t[2]!);
  // Date rolls "2026-02-30" into March; that is not what was typed.
  return at.getMonth() === +d[2]! - 1 && at.getDate() === +d[3]! ? at : null;
}

export function SessionForm({ offeringId, onAdded }: { offeringId: string; onAdded: () => void }) {
  const scope = useInstitutionScope();
  const [draft, setDraft] = useState(EMPTY);
  const set = (patch: Partial<typeof EMPTY>) => setDraft((current) => ({ ...current, ...patch }));
  const teachers = useQuery({
    queryKey: ["admin", "users", "teachers", scope],
    queryFn: () => adminApi.users({ role: "TEACHER", limit: 200 }),
  });
  // Venues are optional: without facility access the form still works.
  const venues = useQuery({
    queryKey: ["admin", "courses", "venues", scope],
    queryFn: () => institutionalApi.listFacilities({ status: "ACTIVE", limit: 100 }),
  });
  const trainerOptions = [
    { id: "", label: "مدرّب الدفعة" },
    ...(teachers.data?.data ?? []).map((u) => ({ id: u.id, label: `${u.firstName} ${u.lastName}`.trim() })),
  ];
  const venueOptions = (venues.data?.data ?? []).map((v) => ({ id: v.id, label: v.nameAr }));

  const startsAt = localInstant(draft.date, draft.from);
  const endsAt = localInstant(draft.date, draft.to);
  const error =
    draft.date && draft.from && draft.to && (!startsAt || !endsAt)
      ? "اكتب التاريخ بصيغة YYYY-MM-DD والوقت بصيغة HH:MM."
      : startsAt && endsAt && endsAt <= startsAt
        ? "وقت النهاية يجب أن يكون بعد وقت البداية"
        : null;

  // What was on screen travels with the request: an offline write runs later.
  const create = useMutation({
    mutationFn: (v: { offeringId: string; body: SessionInput }) => adminApi.createSession(v.offeringId, v.body),
    onSuccess: () => {
      toast.success("أُضيفت الجلسة.", "تمّ الحفظ");
      // Keep the trainer and place: the next session usually shares them.
      set({ date: "", topic: "" });
      onAdded();
    },
    onError: (e) => toast.error(humanizeError(e), "تعذّرت إضافة الجلسة"),
  });

  return (
    <View style={{ gap: sp[12] }}>
      <T variant="h4" weight="bold">جلسة جديدة</T>
      <Field label="التاريخ" value={draft.date} onChangeText={(v) => set({ date: normalizeDigits(v) })} hint="بصيغة YYYY-MM-DD" accessibilityLabel="التاريخ" />
      <Field label="من" value={draft.from} onChangeText={(v) => set({ from: normalizeDigits(v) })} hint="بصيغة HH:MM" accessibilityLabel="من" />
      <Field label="إلى" value={draft.to} onChangeText={(v) => set({ to: normalizeDigits(v) })} hint="بصيغة HH:MM" accessibilityLabel="إلى" />
      {error ? <T variant="sm" color="danger">{error}</T> : null}
      <SelectField
        label="المدرّب"
        value={trainerOptions.find((o) => o.id === draft.trainerId) ?? null}
        options={trainerOptions}
        onSelect={(trainerId) => set({ trainerId })}
        loading={teachers.isLoading}
      />
      {venueOptions.length > 0 ? (
        <SelectField
          label="المنشأة (اختياري)"
          value={venueOptions.find((o) => o.id === draft.facilityId) ?? null}
          options={[{ id: "", label: "بلا منشأة" }, ...venueOptions]}
          onSelect={(facilityId) => set({ facilityId })}
        />
      ) : null}
      <Field label="القاعة (اختياري)" value={draft.room} onChangeText={(room) => set({ room })} maxLength={200} accessibilityLabel="القاعة" />
      <Field label="رابط اللقاء (اختياري)" value={draft.link} onChangeText={(link) => set({ link })} maxLength={500} autoCapitalize="none" hint="رابط آمن (https) فقط" accessibilityLabel="رابط اللقاء" />
      <Field label="الموضوع (اختياري)" value={draft.topic} onChangeText={(topic) => set({ topic })} maxLength={200} accessibilityLabel="الموضوع" />
      <Button
        label="إضافة الجلسة"
        kind="accent"
        loading={create.isPending}
        disabled={!startsAt || !endsAt || !!error || create.isPending}
        onPress={() =>
          create.mutate({
            offeringId,
            body: {
              startsAt: startsAt!.toISOString(),
              endsAt: endsAt!.toISOString(),
              ...(draft.trainerId ? { trainerId: draft.trainerId } : {}),
              ...(draft.facilityId ? { facilityId: draft.facilityId } : {}),
              ...(draft.room.trim() ? { room: draft.room.trim() } : {}),
              ...(draft.link.trim() ? { link: draft.link.trim() } : {}),
              ...(draft.topic.trim() ? { topic: draft.topic.trim() } : {}),
            },
          })
        }
      />
    </View>
  );
}
