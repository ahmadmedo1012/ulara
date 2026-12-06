# ULARA r397 — Specification (`spec/specify.md`)

## Surface 1: The Ulara Experience (`/` — تجربة أُلارا)
- **Hero & Narrative:** RTL comic-book panels following **قطرة حبر** (the ink drop) and **يد الورّاق** (scribe's nib) through Acts 0..V:
  - **Act 0:** Ink drop + calligraphy stroke-draw of «أُلارا» (from logo kit `WORDMARK_AR`), audio opt-in («تشغيل الصوت؟» [نعم] [لا]), always-available «تخطّي».
  - **Act I («ما قبل الخريطة»):** Chaos of drifting deadlines/papers settling into ordered columns on `ADVANCE`, ending on the monumental 3-line lapis mantra: «اقرأ بعمق / مارس بدقّة / أتقن بثبات».
  - **Act II («اختر موقعك من الحكاية»):** 3 flat fields (lapis/ink/paper-and-gold) for طالب / أستاذ / مؤسسة; selection persists in `sessionStorage` and tints subsequent copy & CTA deep link.
  - **Act III («ارسم طريقك إلى الإتقان»):** 20-station mastery path across 4 phases (التأسيس، التمكّن، التوسّع، الإتقان) with real station names. Visitor draws smoothed spline (`Catmull-Rom`); ink flows & bleeds along it; touched stations seal in gold; mastery ring fills; blooms into live mastery matrix (`نموذج توضيحي`). Full keyboard/AT path (Arrow keys, Enter, Backspace, polite live-region announcements) + 4s idle scribe demo.
  - **Act IV («مجموعة أُلارا»):** 4 framed parallax plates (مصفوفة الإتقان · مسار الإتقان · الفصول المقلوبة · دورة البحوث) opening live mini-demos.
  - **Act V («الباب مفتوح»):** Swirling ink vortex door with primary «ابدأ دراستك» -> `/auth/register` and secondary «لدي حساب» -> `/auth`, continuing seamlessly via shared ink wipe.
- **Persistent Chrome & Funnel:** Slim header with wordmark, «ابدأ» (primary), «دخول» (secondary), audio toggle, skip-to-content, theme toggle. Preserves the 5 register CTAs + 5 login affordances funnel contract and progressive-enhanced semantic HTML document (1 `h1`, 7 bands, FAQ `details/summary`, 9 legal/support footer links).

## Surface 2: App-Wide Identity Rollout
- Apply القرمزي والحبر والورق tokens, typography, shapes, gold rules, custom ink-blot state illustrations, and unified component recipes across all 144 non-redirect routes (Public, Auth, Shells, Student, Teacher, Admin, Quality, Owner, Institutional, Errors, Documents, `/__design`, `/__brand`, `/__plates`), Resend email templates, PWA/OG assets, and `apps/mobile`.
