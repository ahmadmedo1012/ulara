# ULARA r397 — Route Coverage (`COVERAGE.md`)

> **مولَّد آليًا — لا تُعدِّله يدويًا.** الجدول كله من `node docs/redesign/r397/gen-coverage.mjs` على رأس الفرع
> (158 عنصر `<Route path=…>` قياسًا آليًا من `frontend/src/App.tsx`) ثم جُسِّد بمُولِّد الموجة 7
> (تجميع عائلي + مكوّنات + بذور الحالة من بطارية P5 و sweep r376 — السكربت في
> `~/ulara-evidence/r397/p7-coverage/`، خارج Git). الـ «183» التاريخية كانت أثر
> `grep -o '<Route'`: 158 موجَّهًا + 19 غلاف `<Route element=…>` + 6 مكوّنات
> `<Route*` — الكود يغلب التوثيق.

**إحصاء الجدول المُجسَّد (2026-12-07، الموجة 7):**

| العائلة | المسارات | مُقاس (e2e) | سليم (sweep) | TODO | تحويل |
|---|---|---|---|---|---|
| الطالب (`student`) | 37 | 29 | 0 | 1 | 7 |
| الأستاذ (`teacher`) | 21 | 19 | 1 | 1 | 0 |
| الإدارة (`admin`) | 12 | 10 | 1 | 1 | 0 |
| الجودة (`quality`) | 10 | 8 | 2 | 0 | 0 |
| المالك (`owner`) | 14 | 12 | 1 | 1 | 0 |
| المؤسسي (`institution`) | 21 | 16 | 0 | 5 | 0 |
| الدخول (`auth`) | 4 | 2 | 2 | 0 | 0 |
| العام (`general`) | 39 | 16 | 12 | 7 | 4 |
| **المجموع** | **158** | **112** | **19** | **16** | **11** |

- **بذور الحالة:** «مُقاس» = ملف e2e حالي (بطارية P5 الكاملة 228/0/42، `de7e04ed` على `e27d4cfb`) يصل إلى صفحة المسار (استخراج آلي من `tests/e2e/*.e2e.ts`)؛ «سليم» = لا e2e لكن المصفوفة الكاملة r376 (`sweep-r2f-full.json`، 2026-12-06، 1344 خلية) مسحت خلاياه بلا P0/P1، أو المصفوفة العامة الطازجة p7 (2026-12-07، 448 خلية على معاينة :4318)؛ «TODO» = لا مصدر منهما. صفر صفوف يتيمة: كل مسار في `App.tsx` له صف.
- **عمود sweep:** `r2f P0/P1` = المصفوفة الكاملة r376؛ `p7 P0/P1` = المصفوفة العامة الطازجة (خلايا guest، 7 عروض × ثيمين). خلايا guest للمسارات المحمية (`/vision` `/competitions`) تقيس وجهة الارتداد `/auth` (P2 bounced) — التدقيق بلا جلسة أدناه هو القياس الصادق لكل مسار.
- **التدقيق بلا جلسة (الموجة 7):** المسارات العشرة العامة زُرعت بدون أي جلسة (متصفح حقيقي، بلا نقل وهمي) على معاينة :4318 — 60 خلية (390/768/1440 × فاتح/داكن): **P0 0 · P1 1** (الـ P1 الوحيد بيئي: `/colleges` تسجل خطأ وحدة تحكم 502 على `/api/v1/colleges` لأن المعاينة بلا خلفية؛ الصفحة تتحمل الرشاقة — h1 ظاهر، صفر أخطاء صفحة، صفر فيض أفقي). **3 مسارات تصير فعليًا بلا جلسة** (/ /capabilities /colleges)؛ الباقي يرتد إلى `/auth` في كل الخلايا (سلوك الحماية الصحيح — بيانات، لا عيب). التقرير: `~/ulara-evidence/r397/p7-unauthed/probe-unauthed.json`.
- **دخان المسارات الديناميكية (الموجة 7):** 6 مسارات ديناميكية عبر العائلات (`/student/courses/:offeringId` `/student/lectures/:lectureId` `/teacher/exams/:templateId` `/admin/permissions/:id` `/institution/people/:id` `/owner/institutions/:slug`) عبر sweep r376 بنقل وهمي مُوثَّق: **48 خلية، P0 0 · P1 0**، صفر ارتداد، كلٌّ يصيّر غلافه فعليًا (h1 حقيقي)؛ ملاحظة صادقة: `/owner/institutions/:slug` يحلّ الـ slug الوهمي `intro` إلى حالة «المؤسسة غير موجودة» — الغلاف يصير بلا أخطاء لكنه ليس صفحة تفاصيل معمّرة. التقرير: `~/ulara-evidence/r397/p7-dynamic/sweep-dynamic-4318.json`. المسارات الديناميكية المُجسَّدة: **20** من 158.
- الأدلة خارج Git: `/home/rh2011/ulara-evidence/r397/p7-{coverage,unauthed,dynamic}/`.

عمود «تدقيق بلا جلسة» معبّأ للمسارات العشرة فقط. ✓دخان دينامي = دخان الموجة 7.

## العائلة: الطالب (`student`) — 37 مسارًا

| # | المسار | المكوّن | e2e (P5) | sweep (P0/P1) | الحالة | تدقيق بلا جلسة |
|---|---|---|---|---|---|---|
| 13 | `/student/labs` | LabsPage | 1 ملف | r2f 0/0 | مُقاس (e2e) | — |
| 14 | `/student/dashboard` | StudentDashboardPage | 18 ملف | r2f 0/0 | مُقاس (e2e) | — |
| 15 | `/student/calendar` | StudentCalendarPage | 2 ملف | r2f 0/0 | مُقاس (e2e) | — |
| 16 | `/student/courses` | StudentCoursesPage | 7 ملف | r2f 0/0 | مُقاس (e2e) | — |
| 17 | `/student/catalog` | CatalogPage | 2 ملف | r2f 0/0 | مُقاس (e2e) | — |
| 18 | `/student/schedule` | SchedulePage | 4 ملف | r2f 0/0 | مُقاس (e2e) | — |
| 19 | `/student/results` | ResultsPage | 2 ملف | r2f 0/0 | مُقاس (e2e) | — |
| 20 | `/student/library` | LibraryPage | 5 ملف | r2f 0/0 | مُقاس (e2e) | — |
| 21 | `/student/mooc` | MoocPage | 1 ملف | r2f 0/0 | مُقاس (e2e) | — |
| 22 | `/student/jobs` | JobsPage | 1 ملف | r2f 0/0 | مُقاس (e2e) | — |
| 23 | `/student/ai` | AiAssistantPage | 3 ملف | r2f 0/0 | مُقاس (e2e) | — |
| 24 | `/student/gamification` | GamificationPage | 1 ملف | r2f 0/0 | مُقاس (e2e) | — |
| 25 | `/student/skills` | SkillsPage | 1 ملف | r2f 0/0 | مُقاس (e2e) | — |
| 26 | `/student/alerts` | AlertsPage | 1 ملف | r2f 0/0 | مُقاس (e2e) | — |
| 27 | `/student/messages` | StudentMessagesPage | 2 ملف | r2f 0/0 | مُقاس (e2e) | — |
| 28 | `/student/ar` | ArVrPage | 1 ملف | r2f 0/0 | مُقاس (e2e) | — |
| 29 | `/student/social` | SocialPage | 1 ملف | r2f 0/0 | مُقاس (e2e) | — |
| 30 | `/student/downloads` | DownloadsPage | 1 ملف | r2f 0/0 | مُقاس (e2e) | — |
| 31 | `/student/university` | UniversityInfoPage | 1 ملف | r2f 0/0 | مُقاس (e2e) | — |
| 32 | `/student/live` | LivePage | 1 ملف | r2f 0/0 | مُقاس (e2e) | — |
| 33 | `/student/payment` | PaymentPage | 1 ملف | r2f 0/0 | مُقاس (e2e) | — |
| 34 | `/student/map` | CampusMapPage | 1 ملف | r2f 0/0 | مُقاس (e2e) | — |
| 35 | `/student/courses/:offeringId` | CourseDetailPage | 1 ملف | — | مُقاس (e2e) ✓دخان دينامي | — |
| 36 | `/student/lectures/:lectureId` | LecturePlayerPage | 2 ملف | — | مُقاس (e2e) ✓دخان دينامي | — |
| 37 | `/student/matrix` | MatrixPage | 3 ملف | r2f 0/0 | مُقاس (e2e) | — |
| 38 | `/student/research` | StudentResearchPage | 1 ملف | r2f 0/0 | مُقاس (e2e) | — |
| 39 | `/student/profile` | ProfilePage | 3 ملف | — | مُقاس (e2e) | — |
| 40 | `/student/webinars` | WebinarsPage | 1 ملف | — | مُقاس (e2e) | — |
| 41 | `/student/exams` | ↳ Navigate | — | — | تحويل — بلا سطح | — |
| 42 | `/student/training` | ↳ Navigate | — | — | تحويل — بلا سطح | — |
| 43 | `/student/training/:slug` | ↳ ParamRedirect | — | — | تحويل — بلا سطح | — |
| 44 | `/student/training/:slug/lesson/:lessonId` | ↳ ParamRedirect | — | — | تحويل — بلا سطح | — |
| 45 | `/student/achievements` | ↳ Navigate | — | — | تحويل — بلا سطح | — |
| 46 | `/student/community` | ↳ Navigate | — | — | تحويل — بلا سطح | — |
| 47 | `/student/colleges` | ↳ Navigate | — | — | تحويل — بلا سطح | — |
| 52 | `/student/online-exams` | OnlineExamsPage | 3 ملف | r2f 0/0 | مُقاس (e2e) | — |
| 53 | `/student/online-exams/:id` | ExamTakerPage | — | — | TODO | — |

## العائلة: الأستاذ (`teacher`) — 21 مسارًا

| # | المسار | المكوّن | e2e (P5) | sweep (P0/P1) | الحالة | تدقيق بلا جلسة |
|---|---|---|---|---|---|---|
| 55 | `/teacher/dashboard` | TeacherDashboardPage | 6 ملف | r2f 0/0 | مُقاس (e2e) | — |
| 56 | `/teacher/schedule` | TeacherSchedulePage | 2 ملف | r2f 0/0 | مُقاس (e2e) | — |
| 57 | `/teacher/attendance` | AttendancePage | 1 ملف | r2f 0/0 | مُقاس (e2e) | — |
| 58 | `/teacher/grades` | GradesPage | 1 ملف | r2f 0/0 | مُقاس (e2e) | — |
| 59 | `/teacher/materials` | MaterialsPage | 1 ملف | r2f 0/0 | مُقاس (e2e) | — |
| 60 | `/teacher/research` | ResearchPage | 1 ملف | r2f 0/0 | مُقاس (e2e) | — |
| 61 | `/teacher/students` | StudentsListPage | 1 ملف | r2f 0/0 | مُقاس (e2e) | — |
| 62 | `/teacher/performance` | PerformancePage | 1 ملف | r2f 0/0 | مُقاس (e2e) | — |
| 63 | `/teacher/assignments` | AssignmentsPage | 2 ملف | r2f 0/0 | مُقاس (e2e) | — |
| 64 | `/teacher/exams` | ExamAuthoringPage | 2 ملف | r2f 0/0 | مُقاس (e2e) | — |
| 65 | `/teacher/exams/:templateId` | ExamTemplateDetailPage | 1 ملف | — | مُقاس (e2e) ✓دخان دينامي | — |
| 66 | `/teacher/messages` | MessagesPage | 1 ملف | r2f 0/0 | مُقاس (e2e) | — |
| 67 | `/teacher/ai` | AiAssistantPage | 1 ملف | r2f 0/0 | مُقاس (e2e) | — |
| 68 | `/teacher/library` | LibraryPage | 1 ملف | r2f 0/0 | مُقاس (e2e) | — |
| 69 | `/teacher/alerts` | AlertsPage | 1 ملف | r2f 0/0 | مُقاس (e2e) | — |
| 70 | `/teacher/intelligence` | TeacherIntelligencePage | 2 ملف | r2f 0/0 | مُقاس (e2e) | — |
| 71 | `/teacher/intelligence/:offeringId` | TeacherOfferingDetailPage | — | — | TODO | — |
| 72 | `/teacher/profile` | TeacherProfilePage | 1 ملف | r2f 0/0 | مُقاس (e2e) | — |
| 73 | `/teacher/live` | TeacherLivePage | 1 ملف | r2f 0/0 | مُقاس (e2e) | — |
| 74 | `/teacher/labs` | TeacherLabsPage | 1 ملف | r2f 0/0 | مُقاس (e2e) | — |
| 75 | `/teacher/community` | CommunityPage | — | r2f 0/0 | سليم (sweep) | — |

## العائلة: الإدارة (`admin`) — 12 مسارًا

| # | المسار | المكوّن | e2e (P5) | sweep (P0/P1) | الحالة | تدقيق بلا جلسة |
|---|---|---|---|---|---|---|
| 76 | `/admin/dashboard` | AdminDashboardPage | 6 ملف | r2f 0/0 | مُقاس (e2e) | — |
| 77 | `/admin/students` | AdminStudentsPage | 1 ملف | r2f 0/0 | مُقاس (e2e) | — |
| 78 | `/admin/teachers` | AdminTeachersPage | 1 ملف | r2f 0/0 | مُقاس (e2e) | — |
| 79 | `/admin/permissions/:id` | AdminPermissionsPage | — | — | TODO ✓دخان دينامي | — |
| 80 | `/admin/community` | CommunityPage | 1 ملف | r2f 0/0 | مُقاس (e2e) | — |
| 81 | `/admin/faculties` | AdminFacultiesPage | 1 ملف | r2f 0/0 | مُقاس (e2e) | — |
| 82 | `/admin/courses` | AdminCoursesPage | 2 ملف | r2f 0/0 | مُقاس (e2e) | — |
| 83 | `/admin/analysis` | AdminAnalysisPage | — | r2f 0/0 | سليم (sweep) | — |
| 84 | `/admin/digital` | AdminDigitalPage | 1 ملف | r2f 0/0 | مُقاس (e2e) | — |
| 85 | `/admin/reports` | AdminReportsPage | 1 ملف | r2f 0/0 | مُقاس (e2e) | — |
| 86 | `/admin/settings` | AdminSettingsPage | 1 ملف | r2f 0/0 | مُقاس (e2e) | — |
| 87 | `/admin/alerts` | AlertsPage | 1 ملف | r2f 0/0 | مُقاس (e2e) | — |

## العائلة: الجودة (`quality`) — 10 مسارًا

| # | المسار | المكوّن | e2e (P5) | sweep (P0/P1) | الحالة | تدقيق بلا جلسة |
|---|---|---|---|---|---|---|
| 88 | `/quality/dashboard` | QualityDashboardPage | 6 ملف | r2f 0/0 | مُقاس (e2e) | — |
| 89 | `/quality/courses` | QualityCoursesPage | 1 ملف | r2f 0/0 | مُقاس (e2e) | — |
| 90 | `/quality/professors` | QualityProfessorsPage | 1 ملف | r2f 0/0 | مُقاس (e2e) | — |
| 91 | `/quality/engagement` | QualityEngagementPage | 1 ملف | r2f 0/0 | مُقاس (e2e) | — |
| 92 | `/quality/reports` | QualityReportsPage | 1 ملف | r2f 0/0 | مُقاس (e2e) | — |
| 93 | `/quality/curriculum` | QualityCurriculumPage | 1 ملف | r2f 0/0 | مُقاس (e2e) | — |
| 94 | `/quality/notifications` | AlertsPage | — | r2f 0/0 | سليم (sweep) | — |
| 95 | `/quality/alerts` | QualityAlertsPage | 1 ملف | r2f 0/0 | مُقاس (e2e) | — |
| 96 | `/quality/exam-moderation` | ExamModerationPage | 2 ملف | r2f 0/0 | مُقاس (e2e) | — |
| 97 | `/quality/community` | CommunityPage | — | r2f 0/0 | سليم (sweep) | — |

## العائلة: المالك (`owner`) — 14 مسارًا

| # | المسار | المكوّن | e2e (P5) | sweep (P0/P1) | الحالة | تدقيق بلا جلسة |
|---|---|---|---|---|---|---|
| 98 | `/owner/dashboard` | OwnerDashboardPage | 6 ملف | r2f 0/0 | مُقاس (e2e) | — |
| 99 | `/owner/users` | OwnerUsersPage | 2 ملف | r2f 0/0 | مُقاس (e2e) | — |
| 100 | `/owner/institutions` | OwnerInstitutionsPage | 2 ملف | r2f 0/0 | مُقاس (e2e) | — |
| 101 | `/owner/institutions/:slug` | OwnerInstitutionDetailPage | — | — | TODO ✓دخان دينامي | — |
| 102 | `/owner/activity` | OwnerActivityPage | 3 ملف | r2f 0/0 | مُقاس (e2e) | — |
| 103 | `/owner/content` | OwnerContentPage | 1 ملف | r2f 0/0 | مُقاس (e2e) | — |
| 104 | `/owner/system` | OwnerSystemPage | 1 ملف | r2f 0/0 | مُقاس (e2e) | — |
| 105 | `/owner/education` | OwnerEducationPage | 2 ملف | r2f 0/0 | مُقاس (e2e) | — |
| 106 | `/owner/realtime` | OwnerRealtimePage | 1 ملف | r2f 0/0 | مُقاس (e2e) | — |
| 107 | `/owner/ai` | OwnerAiPage | 1 ملف | r2f 0/0 | مُقاس (e2e) | — |
| 108 | `/owner/notifications` | AlertsPage | — | r2f 0/0 | سليم (sweep) | — |
| 109 | `/owner/alerts` | OwnerAlertsPage | 1 ملف | r2f 0/0 | مُقاس (e2e) | — |
| 110 | `/owner/governance` | OwnerGovernancePage | 1 ملف | r2f 0/0 | مُقاس (e2e) | — |
| 111 | `/owner/feedback` | FeedbackInboxPage | 1 ملف | r2f 0/0 | مُقاس (e2e) | — |

## العائلة: المؤسسي (`institution`) — 21 مسارًا

| # | المسار | المكوّن | e2e (P5) | sweep (P0/P1) | الحالة | تدقيق بلا جلسة |
|---|---|---|---|---|---|---|
| 112 | `/institution` | InstitutionOverviewPage | 4 ملف | r2f 0/0 | مُقاس (e2e) | — |
| 113 | `/institution/organization` | InstitutionOrganizationPage | 3 ملف | r2f 0/0 | مُقاس (e2e) | — |
| 114 | `/institution/people` | InstitutionPeoplePage | 2 ملف | r2f 0/0 | مُقاس (e2e) | — |
| 115 | `/institution/people/:id` | InstitutionPersonDetailPage | — | — | TODO | — |
| 116 | `/institution/positions` | InstitutionPositionsPage | 2 ملف | r2f 0/0 | مُقاس (e2e) | — |
| 117 | `/institution/appointments/:id` | InstitutionAppointmentDetailPage | — | — | TODO | — |
| 118 | `/institution/access` | InstitutionAccessPage | 2 ملف | r2f 0/0 | مُقاس (e2e) | — |
| 119 | `/institution/councils` | InstitutionCouncilsPage | 3 ملف | r2f 0/0 | مُقاس (e2e) | — |
| 120 | `/institution/councils/:id` | InstitutionCouncilDetailPage | 1 ملف | — | مُقاس (e2e) | — |
| 121 | `/institution/councils/:id/meetings/:meetingId` | InstitutionMeetingDetailPage | 1 ملف | — | مُقاس (e2e) | — |
| 122 | `/institution/programs` | InstitutionProgramsPage | 2 ملف | r2f 0/0 | مُقاس (e2e) | — |
| 123 | `/institution/programs/:id` | InstitutionProgramDetailPage | — | — | TODO | — |
| 124 | `/institution/training` | InstitutionTrainingPage | 2 ملف | r2f 0/0 | مُقاس (e2e) | — |
| 125 | `/institution/students` | InstitutionStudentsPage | 2 ملف | r2f 0/0 | مُقاس (e2e) | — |
| 126 | `/institution/quality` | InstitutionQualityPage | 2 ملف | r2f 0/0 | مُقاس (e2e) | — |
| 127 | `/institution/licenses` | InstitutionLicensesPage | 2 ملف | r2f 0/1 | مُقاس (e2e) | — |
| 128 | `/institution/facilities` | InstitutionFacilitiesPage | 2 ملف | r2f 0/1 | مُقاس (e2e) | — |
| 129 | `/institution/facilities/:id` | InstitutionFacilityDetailPage | — | — | TODO | — |
| 130 | `/institution/research` | InstitutionResearchPage | 2 ملف | r2f 0/1 | مُقاس (e2e) | — |
| 131 | `/institution/research/:id` | InstitutionResearchDetailPage | — | — | TODO | — |
| 132 | `/institution/audit` | InstitutionAuditLogPage | 1 ملف | r2f 0/0 | مُقاس (e2e) | — |

## العائلة: الدخول (`auth`) — 4 مسارًا

| # | المسار | المكوّن | e2e (P5) | sweep (P0/P1) | الحالة | تدقيق بلا جلسة |
|---|---|---|---|---|---|---|
| 1 | `/auth` | AuthPage | 4 ملف | r2f 0/0 · p7 0/0 | مُقاس (e2e) | — |
| 2 | `/auth/register` | RegisterPage | 1 ملف | r2f 0/0 · p7 0/0 | مُقاس (e2e) | — |
| 3 | `/auth/forgot-password` | ForgotPasswordPage | — | r2f 0/0 · p7 0/0 | سليم (sweep) | — |
| 4 | `/auth/reset-password` | ResetPasswordPage | — | r2f 0/0 · p7 0/0 | سليم (sweep) | — |

## العائلة: العام (`general`) — 39 مسارًا

| # | المسار | المكوّن | e2e (P5) | sweep (P0/P1) | الحالة | تدقيق بلا جلسة |
|---|---|---|---|---|---|---|
| 5 | `/login` | ↳ Navigate | — | — | تحويل — بلا سطح | لا شيء — محميّ، يرتد إلى /auth (سلوك صحيح) |
| 6 | `/register` | ↳ Navigate | — | — | تحويل — بلا سطح | — |
| 7 | `/universities` | ↳ Navigate | — | — | تحويل — بلا سطح | — |
| 8 | `/features` | ↳ Navigate | — | — | تحويل — بلا سطح | — |
| 9 | `/__brand` | BrandPage | — | r2f 0/4 · p7 0/0 | TODO | — |
| 10 | `/__design` | DesignPage | — | r2f 0/0 · p7 0/0 | سليم (sweep) | — |
| 11 | `/__plates` | PlatesPage | — | r2f 0/0 · p7 0/0 | سليم (sweep) | — |
| 12 | `/` | HomeRedirect | 14 ملف | r2f 0/0 · p7 0/0 | مُقاس (e2e) | لا شيء |
| 48 | `/training` | TrainingCatalogPage | 2 ملف | r2f 0/0 | مُقاس (e2e) | لا شيء — محميّ، يرتد إلى /auth (سلوك صحيح) |
| 49 | `/training/:slug` | TrainingTrackPage | — | — | TODO | — |
| 50 | `/training/:slug/lesson/:lessonId` | TrainingLessonPage | — | — | TODO | — |
| 51 | `/achievements` | AchievementsPage | 1 ملف | r2f 0/0 | مُقاس (e2e) | لا شيء — محميّ، يرتد إلى /auth (سلوك صحيح) |
| 54 | `/community` | CommunityPage | 1 ملف | r2f 0/0 | مُقاس (e2e) | لا شيء — محميّ، يرتد إلى /auth (سلوك صحيح) |
| 133 | `/colleges` | CollegesIndexPage | 5 ملف | r2f 0/0 · p7 0/0 | مُقاس (e2e) | P1 (بيئي): 502 على /api/v1/colleges — المعاينة بلا خلفية؛ الصفحة تتحمّل الرشاقة (h1، صفر أخطاء، صفر فيض) |
| 134 | `/colleges/leaderboard` | CollegesLeaderboardPage | — | r2f 0/0 · p7 0/0 | سليم (sweep) | — |
| 135 | `/colleges/:id` | CollegeDetailPage | — | p7 0/0 | TODO | — |
| 136 | `/campus` | CampusLifePage | — | r2f 0/0 · p7 0/0 | سليم (sweep) | — |
| 137 | `/capabilities` | CapabilitiesPage | — | r2f 0/0 · p7 0/0 | سليم (sweep) | لا شيء |
| 138 | `/legal/privacy` | PrivacyPage | — | r2f 0/0 · p7 0/0 | سليم (sweep) | — |
| 139 | `/legal/terms` | TermsPage | — | r2f 0/0 · p7 0/0 | سليم (sweep) | — |
| 140 | `/legal/cookies` | CookiesPage | — | r2f 0/0 · p7 0/0 | سليم (sweep) | — |
| 141 | `/legal/accessibility` | AccessibilityPage | — | r2f 0/0 · p7 0/0 | سليم (sweep) | — |
| 142 | `/legal/security` | SecurityPage | — | r2f 0/0 · p7 0/0 | سليم (sweep) | — |
| 143 | `/legal/data` | DataPage | — | r2f 0/0 · p7 0/0 | سليم (sweep) | — |
| 144 | `/about` | AboutPage | 1 ملف | r2f 0/0 · p7 0/0 | مُقاس (e2e) | — |
| 145 | `/help` | HelpPage | 2 ملف | r2f 0/0 · p7 0/0 | مُقاس (e2e) | — |
| 146 | `/contact` | ContactPage | — | r2f 0/0 · p7 0/0 | سليم (sweep) | — |
| 147 | `/app` | AppDownloadPage | 2 ملف | r2f 0/0 · p7 0/0 | مُقاس (e2e) | — |
| 148 | `/vision` | VisionGalleryPage | 2 ملف | r2f 0/0 · p7 0/0 | مُقاس (e2e) | لا شيء — محميّ، يرتد إلى /auth (سلوك صحيح) |
| 149 | `/settings` | SettingsPage | 1 ملف | r2f 0/0 | مُقاس (e2e) | لا شيء — محميّ، يرتد إلى /auth (سلوك صحيح) |
| 150 | `/vision/:slug` | VisionDetailPage | — | p7 0/0 | TODO | — |
| 151 | `/document/:filename` | DocumentViewerPage | — | p7 0/0 | TODO | — |
| 152 | `/competitions` | CompetitionsIndexPage | 1 ملف | r2f 0/0 · p7 0/0 | مُقاس (e2e) | لا شيء — محميّ، يرتد إلى /auth (سلوك صحيح) |
| 153 | `/competitions/:id` | CompetitionDetailPage | — | p7 0/0 | TODO | — |
| 154 | `/404` | NotFoundPage | 3 ملف | r2f 0/0 · p7 0/0 | مُقاس (e2e) | — |
| 155 | `/500` | Error500Page | 1 ملف | r2f 0/0 · p7 0/0 | مُقاس (e2e) | — |
| 156 | `/403` | Error403Page | 1 ملف | r2f 0/0 · p7 0/0 | مُقاس (e2e) | — |
| 157 | `/maintenance` | MaintenancePage | 1 ملف | r2f 0/0 · p7 0/0 | مُقاس (e2e) | — |
| 158 | `*` | NotFoundPage | 1 ملف | — | مُقاس (e2e) | — |
