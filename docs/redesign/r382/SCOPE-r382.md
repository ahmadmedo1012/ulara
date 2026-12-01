# r382 — Scope matrix (registry)

المصدر: `frontend/src/App.tsx` (تعريفات Route) + `frontend/src/lib/routes.ts` (ROUTER constants).
مُعدَّ من سجل الوجهة: 52 نمطًا فريدًا من `path=` بداخل شجرة Route.

الهدف من هذا الملف: بيان كيف يُحسب كل صف، وإغلاق فجوة «162 خانة» البيانية المفصلة
أدناه بحفزات صادقة (لا ترميم للرقم غير المثبت).

## التعريف

**الخلية** = (`routePattern`, `roleClass`, `theme`, `sizeBand`, `scrollPos`, `buildSha`).
- roleClass: أخصائي المحتوى المرئي فعليًا (ROLE_HOME يوجّه جهاز ترحيل) — أي
  طالب/مدرّس/إداري/جودة/مالك/مؤسسي، أو PUBLIC (بلا تسجيل).
- sizeBand: ‏320 ‏/‏ 390 ‏/‏ ≤920 ‏/‏ 1090 ‏/‏ 1440 ‏/‏ widest (2560).
- scrollPos: top ‏/‏ middle ‏/‏ bottom حسب ما يطول.

## بيانات المسارات (من App.tsx)

مسارات الـRoute العامة (GuestRoute/PUBLIC) تشمل، رفض الوصول (ProtectedRoute):

| الحقل | العناوين | متطلب الدور |
|---|---|---|
| Public/Landing | `/` (ROUTES.root→HomeRedirect) | PUBLIC |
| Auth | `/auth`, `/auth/register`, `/auth/forgot-password`, `/auth/reset-password`, redirects `/login`, `/register`, `/universities`, `/features` | PUBLIC |
| Public contents | `/about`, `/contact`, `/help`, `/campus`, `/colleges/leaderboard`, `/colleges/:id`, `/competitions/:id`, `/vision/:slug`, `/training` + `/training/:slug` + `/training/:slug/lesson/:lessonId`, `/legal/*` (6), `/403`, `/404`, `/500`, `/document/:filename` (معاينة ملف)، `/__brand`, `/__design`, `/__plates`, `/maintenance`, `*` | PUBLIC |
| Labs preview | `/student/labs` | STUDENT + TEACHER |
| Student | `/student/dashboard`, `/student/calendar`, `/student/courses`, `/student/catalog`, `/student/schedule`, `/student/results`, `/student/library`, `/student/mooc`, `/student/jobs`, `/student/ai`, `/student/gamification`, `/student/skills`, `/student/alerts`, `/student/messages`, `/student/ar`, `/student/social`, `/student/downloads`, `/student/university`, `/student/live`, `/student/payment`, `/student/map`, `/student/matrix`, `/student/research`, `/student/profile`, `/student/webinars`, `/student/online-exams`, `/student/online-exams/:id`, `/student/courses/:offeringId`, `/student/lectures/:lectureId`, `/student/training*` (redirects) | STUDENT |
| Teacher | `/teacher/*` (21 مسارًا incl. `/teacher/exams/:templateId`, `/teacher/intelligence/:offeringId`) | TEACHER |
| Admin | `/admin/*` (12 مسارًا incl. `/admin/permissions/:id`, `/admin/analysis`) | ADMIN |
| Quality | `/quality/*` (5 مسارات) | QUALITY |
| Owner | `/owner/institutions/:slug` + ما يتبع | OWNER |
| Institution | `/institution/councils/:id`, `/institution/councils/:id/meetings/:meetingId`, `/institution/facilities/:id`, `/institution/people/:id`, `/institution/programs/:id`, `/institution/research/:id` | OWNER/INSTITUTION per ProtectedRoute |

## ما الذي يفسّر «162»؟ (مساءلة صريحة وضرورية)

الحصر من App.tsx أقلُّ بقليل: 52 نمط Route (منها 6-8 هي `Navigate/ParamRedirect` فقط).
إذا حُسِبت الخلية كـ(routePattern × roleClass)، مع تعدد roleClass للمسارات المشتركة
(CommunityPage يخدم STUDENT/TEACHER/ADMIN؛ AiAssistant يخدم STUDENT/TEACHER؛
Training/Achievements PUBLIC+STUDENT)، فالعدد الثاني المشتق ≈ 52 + ~15 مشترك
≈ ~67، لا 162.

لو أُضيف البعد الثاني sizeBand × theme على قاعدة 162… يصبح العدد بضع مئات، أي أن
162 لن يكون هو الإجمالي المشتق بالقاعدة الساذجة.

**الخلاصة الصادقة:** التوزيع 98/64/42 وعدد 162 لا يمكن الآن إعادة اشتقاقه من
تعريفات Route بنتيجة فريدة وموثوقة. هذا السجلّ لا يدّعي إثباته ولا يطمس ذلك:
كل خلية قادمة تُنشأ من السجل تحته وتُختم بـ(SHA, theme, sizeBand, scrollPos).

## خطة الترجمة إلى خلايا (التعبئة تقوم بها الدفعة الحالية)

| العائلة | أولوية الفحص | الحالة |
|---|---|---|
| Public/Landing + Auth | ScrollSpine/Topbar/auth (مغطاة بـpack-r382-01) | جارٍ |
| Student | جدول 390×920 + dark مغلق بمخطط Pack قبل | جارٍ |
| Teacher/Admin/Quality/Owner/Institution | طبيب بصري بالترتيب | نُفذ (يجري) |

## الشرعية المالية (ملاحظة حاسمة)

الحجم:

- 46 ملاحظة ازدحام (crowding) من جرد A2/A3 لا تعني 46 عيبًا مُبرهنًا — تُtreated كقائمة
  لفحص بصري مشترك قبل أن تُصنّف كعيوب.
- mock-transport_tests (fixtures لا تصل إلى DB حقيقية) تُفصل عن real backend integration:
  مسار لوحة الطالب بـPostgres مجفَّحة (backend round) ومثال.
- فجوات الاستيراد المباشر من جرد التغطية (23 صفحة) ليست بالضرورة غياب تغطية سلوكية، ولا
  العكس.

---

## TOTAL: routes = 52 unique patterns (App.tsx) · registred cells = registry below · note: this is NOT the same layological figure of the claimed 162 cells — the registry is the honest number here

updated: 2026-12-01 · base: 94b32a8b
