# NORTH-STAR — auth `/auth`, `/auth/register`, `/auth/forgot-password`, `/auth/reset-password`
1. **User & task**: any role on any device, often mobile, sometimes mid-class; task: log in or create an account in under a minute.
2. **Protagonist & primary action**: the auth card (form); primary action «تسجيل الدخول» / «إنشاء حساب»; secondary = the other flow + forgot-password link. (r157 guest-gate contract: authed users bounce to role home.)
3. **Baseline & deviation**: category expects centered card + provider buttons + legal footnote. Keep card + footnote (legal-row links contract); deviate: no social-login claims unless the backend really supports them; validation copy plain and specific (better-writing).
4. **Direction**: one quiet card on warm paper — the form is the only protagonist.
5. **Type/colour/hero**: tokens; amber = submit, royal = links; mascot only in error/empty states; hero = the card itself (22px radius).
6. **Motion & states**: input focus feedback, submit → loading → success redirect; error state near the field, network-failure state, reset-link-sent state; every field 44px+; reduced-motion.
