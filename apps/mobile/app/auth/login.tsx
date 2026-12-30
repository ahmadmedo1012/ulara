import { useState } from "react";
import { Pressable, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { z } from "zod";
import { useSession, ROLE_HOME } from "@/auth/session";
import { sp, touchFloor } from "@/design/tokens";
import { AppStatusBar } from "@/design/statusbar";
import { FormScreen, useFormValidation } from "@/components/ui/form";
import { T } from "@/components/ui/text";
import { Field, SecretField } from "@/components/ui/fields";
import { Logo } from "@/brand";
import { resolveEntryDestination } from "@/components/ui/boot";
import { humanizeError } from "@/lib/errors";
import { haptics } from "@/haptics";
import { pressFeedback } from "@/motion";

const schema = z.object({
  identifier: z.string().trim().min(1, { message: "أدخل البريد الإلكتروني أو رقم التسجيل." }),
  password: z.string().min(1, { message: "أدخل كلمة المرور." }),
});

/**
 * /auth/login — تسجيل الدخول (mirrors the web AuthPage contract) on the
 * form foundation: KeyboardAwareScrollView + the «التالي/السابق/تم»
 * accessory toolbar, inline Arabic validation (useFormValidation), a
 * sticky primary action riding above the keyboard with async loading,
 * humanizeError for every failure, and haptic notification on submit
 * outcomes. ONE orange accent: the primary action.
 *
 * Error seats stay honest (R2 B4 review): field errors = validation
 * only; an API refusal (wrong password, locked account, waking server)
 * gets the form-level Arabic summary under the button — never blamed on
 * the email field.
 */
export default function SignIn() {
  const params = useLocalSearchParams<{ continue?: string | string[] }>();
  const login = useSession((s) => s.login);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const form = useFormValidation({ schema });

  const submit = async () => {
    if (busy) return;
    if (!form.validateAll()) {
      haptics.notify("error");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const user = await login(String(form.values.identifier).trim(), String(form.values.password));
      haptics.notify("success");
      router.replace(resolveEntryDestination(user, params.continue, ROLE_HOME) as never);
    } catch (err) {
      // humanizeError: Arabic always — API Arabic copy passes through,
      // lockout/rate-limit/network map to honest Arabic sentences.
      setError(humanizeError(err));
      haptics.notify("error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <AppStatusBar />
      <FormScreen
        onSubmit={submit}
        submitLabel={busy ? "جارٍ الدخول…" : "دخول"}
        submitLoading={busy}
        submitKind="accent"
        error={error}
        // r420-B3: the action flows directly under the fields (inline
        // seat) instead of pinning to the foot over a ~45% void on
        // tall screens (lead emulator measure @40eddaff). The centred
        // content container keeps the whole block composed.
        stickyAction={false}
        contentContainerStyle={{ justifyContent: "center" }}
        footer={
          <View style={{ gap: sp[12] }}>
            <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", rowGap: sp[4] }}>
              <Pressable
                accessibilityRole="link"
                onPress={() => router.push("/auth/forgot-password")}
                hitSlop={8}
                style={({ pressed }) => [{ minHeight: touchFloor, justifyContent: "center" }, pressed && { opacity: pressFeedback.linkOpacity }]}
              >
                <T variant="sm" color="link">نسيت كلمة المرور؟</T>
              </Pressable>
              <Pressable
                accessibilityRole="link"
                hitSlop={8}
                style={({ pressed }) => [{ minHeight: touchFloor, justifyContent: "center" }, pressed && { opacity: pressFeedback.linkOpacity }]}
                onPress={() =>
                  router.push(
                    params.continue
                      ? ({ pathname: "/auth/register", params: { continue: params.continue } } as never)
                      : "/auth/register",
                  )
                }
              >
                <T variant="sm" color="link">إنشاء حساب جديد</T>
              </Pressable>
            </View>
            <Pressable
              accessibilityRole="link"
              onPress={() => router.replace("/auth")}
              style={({ pressed }) => [{ alignItems: "center", paddingVertical: sp[8], minHeight: touchFloor, justifyContent: "center" }, pressed && { opacity: pressFeedback.linkOpacity }]}
            >
              <T variant="sm" color="muted">العودة إلى صفحة البداية</T>
            </Pressable>
          </View>
        }
      >
        <View style={{ alignItems: "center", gap: sp[8], paddingTop: sp[16] }}>
          <Logo variant="mark" size={48} />
          <T variant="h2" weight="bold" maxFontSizeMultiplier={1.4}>تسجيل الدخول</T>
          <T variant="sm" color="muted" maxFontSizeMultiplier={1.4}>أُلارا — نظام تشغيل المؤسسة التعليمية</T>
        </View>

        <View style={{ gap: sp[12] }}>
          <Field
            {...form.field("identifier")}
            fieldId="identifier"
            label="البريد الإلكتروني أو رقم التسجيل"
            placeholder="name@example.ly"
            testID="login-email"
            purpose="username"
            inputMode="email"
            required
          />
          <SecretField
            {...form.field("password")}
            fieldId="password"
            label="كلمة المرور"
            testID="login-password"
            purpose="password"
            required
          />
        </View>

      </FormScreen>
    </>
  );
}
