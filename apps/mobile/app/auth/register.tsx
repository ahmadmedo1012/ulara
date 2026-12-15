import { useMemo, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import GraduationCap from "lucide-react-native/icons/graduation-cap";
import School from "lucide-react-native/icons/school";
import { ApiError, get } from "@/api/client";
import { useSession, ROLE_HOME } from "@/auth/session";
import { usePalette } from "@/design/theme";
import { sp, touchFloor } from "@/design/tokens";
import { AppStatusBar } from "@/design/statusbar";
import { FormScreen } from "@/components/ui/form";
import { SectionBar } from "@/components/ui/screen";
import { T } from "@/components/ui/text";
import { Field, SecretField, SelectField } from "@/components/ui/fields";
import { Logo } from "@/brand";
import { humanizeError } from "@/lib/errors";
import { safeContinueParam } from "@/components/ui/boot";
import { pickerLoadError } from "@/features/onboarding/pickerState";
import { haptics } from "@/haptics";
import { pressFeedback } from "@/motion";

interface InstitutionRow { id: string; name: string; slug: string }
interface FacultyRow { id: string; name: string; departments: { id: string; name: string }[] }

const YEARS = [1, 2, 3, 4, 5, 6, 7, 8].map((y) => ({ id: String(y), label: `السنة ${y}` }));
const RANKS = [
  { id: "LECTURER", label: "محاضر" },
  { id: "ASSISTANT_PROFESSOR", label: "أستاذ مساعد" },
  { id: "ASSOCIATE_PROFESSOR", label: "أستاذ مشارك" },
  { id: "PROFESSOR", label: "أستاذ" },
];

/**
 * /auth/register — two-step wizard (role → academic identity) on the form
 * foundation: KeyboardAwareScrollView + the «التالي/السابق/تم» toolbar
 * for step 2's long field chain, a sticky primary action with async
 * loading, humanizeError for every failure, haptic outcomes. Inline
 * Arabic validation keeps its local seat (SelectField choices and the
 * invite-check interplay don't fit the per-field zod adapter).
 */
export default function Register() {
  const p = usePalette();
  const params = useLocalSearchParams<{ continue?: string | string[] }>();
  const register = useSession((s) => s.register);
  const [step, setStep] = useState<0 | 1>(0);
  const [role, setRole] = useState<"STUDENT" | "TEACHER">("STUDENT");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [institutionId, setInstitutionId] = useState<string | null>(null);
  const [facultyId, setFacultyId] = useState<string | null>(null);
  const [departmentId, setDepartmentId] = useState<string | null>(null);
  const [universityId, setUniversityId] = useState("");
  const [year, setYear] = useState<string | null>(null);
  const [specialty, setSpecialty] = useState("");
  const [rank, setRank] = useState<string | null>(null);
  const [inviteCode, setInviteCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const institutions = useQuery({
    queryKey: ["institutions"],
    queryFn: () => get<InstitutionRow[]>("/institutions"),
  });

  const faculties = useQuery({
    queryKey: ["faculties", institutionId],
    enabled: !!institutionId,
    queryFn: async () => {
      const inst = institutions.data?.find((i) => i.id === institutionId);
      const rows = await get<FacultyRow[]>("/faculties", { institutionSlug: inst?.slug });
      return rows;
    },
  });

  const inviteCheck = useQuery({
    queryKey: ["invite", inviteCode, role],
    enabled: inviteCode.trim().length >= 4,
    queryFn: async () => {
      try {
        const res = await get<{ valid: boolean; scopeLabel?: string }>(`/invites/${encodeURIComponent(inviteCode.trim())}/validate`, { role });
        return { ok: true as const, scopeLabel: res?.valid ? (res.scopeLabel ?? null) : null };
      } catch (err) {
        return { ok: false as const, message: (err as ApiError).message };
      }
    },
  });

  const facultyOptions = useMemo(
    () => (faculties.data ?? []).map((f) => ({ id: f.id, label: f.name })),
    [faculties.data],
  );
  const departmentOptions = useMemo(() => {
    const f = (faculties.data ?? []).find((x) => x.id === facultyId);
    return (f?.departments ?? []).map((d) => ({ id: d.id, label: d.name }));
  }, [faculties.data, facultyId]);

  const validate = (): boolean => {
    const errs: Record<string, string> = {};
    if (!firstName.trim()) errs.firstName = "الاسم الأول مطلوب.";
    if (!lastName.trim()) errs.lastName = "اسم العائلة مطلوب.";
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) errs.email = "بريد إلكتروني غير صالح.";
    if (password.length < 12) errs.password = "كلمة المرور 12 حرفًا على الأقل (حتى 72).";
    else if (password.length > 72) errs.password = "كلمة المرور أطول من الحد (72 حرفًا).";
    if (!institutionId) errs.institution = "اختر المؤسّسة.";
    if (!facultyId) errs.faculty = "اختر الكلية.";
    if (role === "STUDENT") {
      if (!universityId.trim()) errs.universityId = "رقم التسجيل الجامعي مطلوب.";
      if (!year) errs.year = "اختر السنة.";
    } else {
      if (!specialty.trim()) errs.specialty = "التخصّص مطلوب.";
      if (!rank) errs.rank = "اختر الرتبة.";
    }
    if (inviteCode.trim() && !inviteCheck.data?.ok) errs.inviteCode = inviteCheck.data?.message ?? "رمز الدعوة غير صالح.";
    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const submit = async () => {
    if (busy) return;
    if (!validate()) {
      haptics.notify("error");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const user = await register({
        email: email.trim().toLowerCase(),
        password,
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        role,
        institutionId: institutionId!,
        facultyId: facultyId ?? undefined,
        departmentId: departmentId ?? undefined,
        universityId: role === "STUDENT" ? universityId.trim() : undefined,
        year: role === "STUDENT" && year ? Number(year) : undefined,
        specialty: role === "TEACHER" ? specialty.trim() : undefined,
        rank: role === "TEACHER" && rank ? rank : undefined,
        inviteCode: inviteCode.trim() || undefined,
      });
      haptics.notify("success");
      // r430 B2: the shared safe reader — a malformed/external continue
      // can no longer throw AFTER the account exists (it read as a
      // registration failure) or open-redirect the fresh session.
      const cont = safeContinueParam(params.continue);
      router.replace(
        (user.currentInstitution ? cont ?? ROLE_HOME[user.role] ?? "/student/dashboard" : "/select-institution") as never,
      );
    } catch (err) {
      setError(humanizeError(err));
      haptics.notify("error");
    } finally {
      setBusy(false);
    }
  };

  if (step === 0) {
    return (
      <>
        <AppStatusBar />
        <FormScreen
          onSubmit={() => setStep(1)}
          submitLabel="التالي"
          // r420-B3 slice-3: same grounding as login — the action flows
          // under the footnote instead of pinning to the foot over a
          // ~38% void (lead emulator measure, register step 1).
          stickyAction={false}
          footer={
            <Pressable
              accessibilityRole="link"
              // r430 B1: cold deep-link lands here with no back stack —
              // رجوع must still reach the Welcome.
              onPress={() => (router.canGoBack() ? router.back() : router.replace("/auth"))}
              style={({ pressed }) => [{ alignItems: "center", paddingVertical: sp[8], minHeight: touchFloor, justifyContent: "center" }, pressed && { opacity: pressFeedback.linkOpacity }]}
            >
              <T variant="sm" color="muted">رجوع</T>
            </Pressable>
          }
        >
          <View style={{ alignItems: "center", gap: sp[8], paddingTop: sp[16] }}>
            <Logo variant="mark" size={40} />
            <T variant="h2" weight="bold" maxFontSizeMultiplier={1.4}>إنشاء حساب</T>
            <T variant="sm" color="muted">خطوة 1 من 2 — اختر صفة حسابك</T>
          </View>
          {(["STUDENT", "TEACHER"] as const).map((r) => (
            <Pressable
              key={r}
              accessibilityRole="button"
              accessibilityState={{ selected: r === role }}
              onPress={() => {
                if (r !== role) haptics.selection();
                setRole(r);
              }}
              style={({ pressed }) => [{
                flexDirection: "row",
                alignItems: "center",
                gap: sp[12],
                padding: sp[16],
                minHeight: 84,
                borderWidth: r === role ? 2 : StyleSheet.hairlineWidth,
                borderColor: r === role ? p.accent : p.border,
                backgroundColor: p.surface,
              }, pressed && { opacity: pressFeedback.linkOpacity }]}
            >
              {r === "STUDENT" ? <GraduationCap size={28} color={p.text} /> : <School size={28} color={p.text} />}
              <View style={{ flex: 1, gap: 2 }}>
                <T variant="h4" weight="bold">{r === "STUDENT" ? "طالب" : "أستاذ"}</T>
                <T variant="sm" color="muted">
                  {r === "STUDENT"
                    ? "دخول إلى المقرّرات والمحاضرات والاختبارات والبحوث"
                    : "دخول إلى التدريس والحضور والتصحيح والبحوث"}
                </T>
              </View>
            </Pressable>
          ))}
          <T variant="xs" color="faint">
            الأدوار الأخرى (إدارة المؤسسة، الجودة، المالك) تُمنح بتعيين فقط — تواصل مع إدارة مؤسّستك.
          </T>
        </FormScreen>
      </>
    );
  }

  return (
    <>
      <AppStatusBar />
      <FormScreen
        onSubmit={submit}
        submitLabel={busy ? "جارٍ الإنشاء…" : "إنشاء الحساب"}
        submitLoading={busy}
        submitKind="accent"
        error={error}
        footer={
          <Pressable
            accessibilityRole="link"
            onPress={() => setStep(0)}
            style={({ pressed }) => [{ alignItems: "center", paddingVertical: sp[8], minHeight: touchFloor, justifyContent: "center" }, pressed && { opacity: pressFeedback.linkOpacity }]}
          >
            <T variant="sm" color="muted">رجوع — تغيير الصفة</T>
          </Pressable>
        }
      >
        <SectionBar index={1} title="بيانات الحساب الأكاديمي" />
        <T variant="xs" color="faint">
          الصفة: {role === "STUDENT" ? "طالب" : "أستاذ"} — للتغيير اضغط «رجوع».
        </T>
        <View style={{ flexDirection: "row", gap: sp[8] }}>
          <View style={{ flex: 1 }}>
            <Field
              label="الاسم الأول"
              value={firstName}
              onChangeText={setFirstName}
              purpose="name"
              error={fieldErrors.firstName}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Field
              label="اسم العائلة"
              value={lastName}
              onChangeText={setLastName}
              purpose="name"
              error={fieldErrors.lastName}
            />
          </View>
        </View>
        <Field
          label="البريد الإلكتروني"
          value={email}
          onChangeText={setEmail}
          purpose="email"
          error={fieldErrors.email}
        />
        <SecretField
          label="كلمة المرور"
          value={password}
          onChangeText={setPassword}
          purpose="newPassword"
          error={fieldErrors.password}
          hint="12 حرفًا على الأقل — تجنّب كلمات المرور الشائعة."
        />
        <SelectField
          label="المؤسّسة"
          value={
            institutionId
              ? { id: institutionId, label: institutions.data?.find((i) => i.id === institutionId)?.name ?? "" }
              : null
          }
          options={(institutions.data ?? []).map((i) => ({ id: i.id, label: i.name }))}
          onSelect={setInstitutionId}
          loading={institutions.isLoading}
          error={fieldErrors.institution ?? pickerLoadError(institutions, "المؤسّسات")}
          sheetTitle="اختر المؤسّسة"
        />
        {institutions.isError || faculties.isError ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="إعادة تحميل القوائم"
            onPress={() => {
              if (institutions.isError) void institutions.refetch();
              if (faculties.isError) void faculties.refetch();
            }}
            style={({ pressed }) => [{ minHeight: touchFloor, justifyContent: "center" }, pressed && { opacity: pressFeedback.linkOpacity }]}
          >
            <T variant="sm" color="muted">إعادة تحميل القوائم</T>
          </Pressable>
        ) : null}
        <SelectField
          label="الكلية"
          value={facultyId ? { id: facultyId, label: faculties.data?.find((f) => f.id === facultyId)?.name ?? "" } : null}
          options={facultyOptions}
          onSelect={(id) => {
            setFacultyId(id);
            setDepartmentId(null);
          }}
          loading={faculties.isLoading}
          disabled={!institutionId}
          error={fieldErrors.faculty ?? pickerLoadError(faculties, "الكليات")}
          sheetTitle="اختر الكلية"
        />
        <SelectField
          label="القسم (اختياري)"
          value={departmentId ? { id: departmentId, label: departmentOptions.find((d) => d.id === departmentId)?.label ?? "" } : null}
          options={departmentOptions}
          onSelect={setDepartmentId}
          disabled={!facultyId}
          sheetTitle="اختر القسم"
          emptyLabel="لا توجد أقسام مسجّلة في هذه الكلية"
        />
        {role === "STUDENT" ? (
          <>
            <Field label="رقم التسجيل الجامعي" value={universityId} onChangeText={setUniversityId} error={fieldErrors.universityId} />
            <SelectField
              label="السنة الدراسية"
              value={year ? { id: year, label: YEARS.find((y) => y.id === year)?.label ?? "" } : null}
              options={YEARS}
              onSelect={setYear}
              error={fieldErrors.year}
              sheetTitle="اختر السنة"
            />
          </>
        ) : (
          <>
            <Field label="التخصّص" value={specialty} onChangeText={setSpecialty} error={fieldErrors.specialty} />
            <SelectField
              label="الرتبة الأكاديمية"
              value={rank ? { id: rank, label: RANKS.find((r) => r.id === rank)?.label ?? "" } : null}
              options={RANKS}
              onSelect={setRank}
              error={fieldErrors.rank}
              sheetTitle="اختر الرتبة"
            />
          </>
        )}
        <Field
          label="رمز دعوة (اختياري)"
          value={inviteCode}
          onChangeText={setInviteCode}
          autoCapitalize="characters"
          hint={inviteCode.trim() && inviteCheck.data?.ok ? `رمز صالح — ${inviteCheck.data.scopeLabel ?? ""}` : "إن كانت لديك دعوة من أستاذ أو إدارة."}
          error={fieldErrors.inviteCode}
        />
      </FormScreen>
    </>
  );
}
