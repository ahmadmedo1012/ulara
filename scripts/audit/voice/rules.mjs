// scripts/audit/voice/rules.mjs — the ONE voice-law rule set.
//
// Union of the four r405 lane copies (system · student · public ·
// landing — each wrote its own voice-scan before they ever met; this
// file is their union, maintained as one). Every lane's scope map is
// preserved verbatim in SCOPES below so no coverage is lost.
//
// THE LAW (docs/design/voice-law.md):
//   · banned marketing filler: 0 everywhere
//   · em-dash «—» density: ≤ 5% of visible Arabic strings (per area and
//     site-wide; the ratchet in scripts/audit/voice/ratchet.json only
//     goes down)
//   · rhetorical question-headings (strings ending «؟» under 80 chars): 0
//   · exclamation marks in visible copy: 0
//   · visible Arabic chunks > 140 chars: 0
//   · «ذكي/الذكية» allowed ONLY for the literal AI assistant (AI_OK
//     below anchors on Arabic letter boundaries so «التذكيرات» never
//     false-positives on its «ذكي» substring)
//   · no game vocabulary (مكافأة/شعلة/رانك/وسام/سلسلة أيام — the r376 law)

export const BANNED = [
  'في مكان واحد',
  'بنقرة واحدة', 'بلمسة واحدة', 'ضغطة واحدة', 'بنقرة', 'بلمسة',
  'بسلاسة', 'بسهولة', 'بكل سهولة',
  'كل ما تحتاجه', 'كل ما تحتاج إليه', 'كل ما تحتاج', 'كل ماتحتاجه',
  'رحلتك', 'رحلة التعلّم', 'رحلة التعلم', 'رحلة تعليمية', 'رحلتك التعليمية',
  'عالم متكامل', 'منظومة متكاملة', 'منظومة متكامل', 'نظام متكامل',
  'تجربة سلسة', 'تجربة سلسة وممتعة', 'تجربة متكاملة', 'تجربة سلس',
  'بشكل شامل', 'شاملًا', 'شامل',
  'مبتكر', 'ثورة', 'رائد', 'رائدة', 'الأفضل',
  'ارتقِ', 'اكتشف', 'استكشف', 'انطلق',
  'نمكّنك', 'يمكّنك', 'نساعدك على', 'نساعدك في',
  'ليس فقط', 'بل أيضاً', 'بل أيضًا',
  'خلال ثوان', 'خلال ثوانٍ', 'فورية', 'لحظية',
  'سلس', 'متكامل',
  /* game vocabulary (the r376 law rides along) */
  'مكافأة', 'مكافآت', 'شعلة', 'رانك', 'وسام', 'سلسلة أيام',
];

/* literal uses need a human eye, not a ban */
export const REVIEW = [
  'ذكي', 'الذكية', 'الذكاء الاصطناعي',
  'عالم', 'تجربة',
  /* «قوة» is the literal password-strength term in auth (قوة كلمة المرور);
     in any other seat it is marketing bravado — review. */
  'قوة',
];

/* «ذكي» is allowed ONLY in these literal AI-assistant shapes. */
export const AI_OK = /(مساعد\s*ذكي|الذكي المساعد|الذكاء الاصطناعي|الذكاء الأكاديمي)/;

/* one glossary — one name per concept (docs/design/voice-law.md) */
export const GLOSSARY = {
  المقرر: ['المساق', 'الكورس', 'المادة الدراسية'],
  المحاضرة: ['الدرس', 'الدرس المسجل', 'الفيديو المسجل'],
  الواجب: ['التكليف', 'الواجب المنزلي'],
  الاختبار: ['الامتحان', 'الاختبار النهائي الكبير'],
  'نقاط الإتقان': ['النقاط', 'النجوم', 'نقاط الخبرة'],
};

export const EM_DASH_BUDGET_PCT = 5;   // ≤ 5% of visible strings
export const MAX_CHUNK = 140;          // one idea per string
export const QUESTION_MAX = 80;        // headings/labels ending «؟»

/* the four lanes' scope maps — union preserved verbatim */
export const SCOPES = {
  system: [
    'components/layout', 'components/primitives', 'components/patterns',
    'components/overlays', 'components/feedback', 'components/messages',
    'components/charts', 'components/account', 'components/paper',
    'components/motion', 'components/admin', 'components/owner',
    'components/institutional', 'components/teacher', 'components/campus',
    'pages/admin', 'pages/owner', 'pages/teacher', 'pages/quality',
    'pages/institution', 'pages/colleges',
    'lib/nav', 'lib/roleHome', 'lib/routes', 'lib/search', 'lib/toast',
    'App.tsx', 'SettingsPage', 'DesignPage', 'LifeLabPage',
  ],
  student: [
    'pages/student', 'pages/exams', 'pages/community',
    'components/student', 'components/curriculum',
    'lib/format', 'lib/gamification', 'lib/courseMeta',
  ],
  public: [
    'pages/AppDownloadPage.tsx', 'pages/AuthPage.tsx', 'pages/RegisterPage.tsx',
    'pages/PublicPages.tsx', 'pages/Error403Page.tsx', 'pages/Error500Page.tsx',
    'pages/MaintenancePage.tsx', 'pages/NotFoundPage.tsx', 'pages/BrandPage.tsx',
    'pages/PlatesPage.tsx',
    'pages/auth', 'pages/legal', 'pages/vision', 'pages/competitions',
    'pages/colleges', 'pages/campus', 'pages/capabilities',
    'components/error', 'components/onboarding',
    'components/landing/world/AuthSidePanel.tsx',
    'components/landing/world/WorldPlatesGallery.tsx',
  ],
  landing: [
    'components/landing', 'pages/LandingPage', 'lib/landing',
  ],
};

/* run all four (or --all) */
export const ALL = ['system', 'student', 'public', 'landing'];
