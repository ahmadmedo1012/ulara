# r387 — FINAL (draft, lane H)

> No `R387-FINAL` marker: the done conditions are not all met (see NOT done).
> Facts below come from `COHERENCE.md`, the lane H patch reports (H69–H115)
> and Main's routing messages. Nothing here is estimated.

## Done

### Token-set collapse (measured, harmony-audit.mjs, clean+stress, 390+1440)
| metric | before | now | target |
|---|---|---|---|
| distinct font-size (resolved) | 34 | 32 | ≤9 base steps |
| border-radius | 8 | 7 | ≤5 |
| box-shadow strings | 14 | 13 | ≤3 (+accent) |
| icon boxes | 18 | 14–16 | {16,20,24,32} |
| off-token colours | 26 | 4 | 0 — the 4 left are 2 user-data avatar colours |
| cool-hue colours | 78 | 11 | the `--c-sky-*` token family, not leaks |
| line-height pairs | 72 | 71 | one per step |

### Icon ladder (patches 7–22, H99–H111)
- Off-ladder sizes 10/13/14/15 → 16 and 12 → 16 applied directory by directory
  (owner, student, teacher, admin, EmojiIcon, video player chrome, pdf
  annotations, auth/register, landing), each patch A/B-measured at 390+1440,
  both themes, page heights compared and changed frames eyed.
- Kept off-ladder with evidence (COHERENCE.md ledger): `.p369-status-k` 14px
  (+31px wrap regression at 390 when bumped), exam-taker submit icon (taker
  screens stay silent), DuotoneScene caption arrow (dead render path).
- Untouched by rule: ties 18 (24 uses) / 22 (9 uses), the 46px `.w369-arrow`
  control, all exam-taker screens.

### Font ladder
- Spot census (computed styles): 13px = --fs-sm/xs floor, 15px = --fs-chrome
  floor, 16px @390 = --fs-body floor, 16.56px @1440 = 1.15vw body-clamp
  midpoint. The 15/16/16.56 steps resolve exactly as designed (H112).
- Two below-floor sizes fixed to --fs-xxs 13px (H113): `.w369-float em`
  (0.8em → 13.248/12.8px) and `.w369-streak-day-short` (11px).
- Streak row: at 13px the 7-cell row cannot hold خميس (40px) ≤479px, so the
  strip wraps 4+3 there; per-label air ≥5.3px @320, ≥14 @390, ≥25 @479,
  light+dark; ≥480 unchanged (H113).

### Shell / navigation
- V3-O1: owner bottom-nav «المستخدمون» truncation. First fix (H109) broke the
  B1b five-equal-cells contract and was reverted on main (f49989b2). Redone
  as H114: equal tracks kept, allowance inside the cell + container cheeks at
  ≤430px. 390px fixed (76/76); ≤360 is a recorded known limit (5×76 = 380px
  > viewport; options b/c/d weighed and rejected; Main accepted ellipsis at
  ≤360, 2026-12-03). e2e r319-shell-states 6/6 green on the built preview.
- V2/V3 sweeps run (Main's routing); clip-audit reported 0 real findings.

### Line-height collapse (patches 25–28)
Four steps collapsed to token pairs; every accepted page-height delta recorded
in COHERENCE.md (bottom nav +4px @390; /auth /login −88px @1440; /colleges
+37/38px; home 390 −43px on the 32px step, etc.).

## NOT done (honest list)
- WebKit: blocked in the sandbox (no WebKit runner); Chromium-only evidence.
- Pixel baselines: pending the one late regen commit.
- Owner bottom-nav ≤360px: truncation stands (known limit, above).
- Known-tight frame: /capabilities status rows wrap one-word-per-line at 390
  (flex budget); the icon stays 14 until that layout is fixed.
- Line-height collapse incomplete: 71 pairs; the variant table in COHERENCE.md
  lists what remains; each collapse moves text and needs its own eyes-first sweep.
- Control heights: still 9 distinct (44:612, 95:156, 46:32, 65:24, 71:20,
  108:12, …); the buttons-that-are-cards classification is not done.
- Radius 7 (target ≤5) and shadows 13 (target ≤3): collapse not finished.
- 54 near-duplicate colour seats not merged: seat names are the mobile contract.
- D01: real-device (phone) pass and the secret rotation are owner-deferred.
- Some icon patches have dark-theme frames measured-but-not-eyed and 768px
  frames not captured (flagged per patch report).

## الرسالة الأخيرة للمالك (مسودة)

مسار التناغم (H) — ما تغيّر:
- الأيقونات: أحجام 10–15px صارت على مقعد 16 من السلّم في كل المسارات
  (طالب/أستاذ/مشرف/مالك/هبوط). استثناءات موثقة بالدليل: أيقونة صف الحالة في
  /capabilities بقيت 14 (التكبير كسر التفاف النص +31px)، وشاشات الممتحَن لم
  تُمَسّ، والروابط 18/22/46px بقيت كما هي بقرار.
- الخط: أرضية 13px للعربية طُبّقت في موضعين (فقاعات البطل، أيام الأسبوع)،
  وشريط الأيام صار سطرين 4+3 تحت 480px فلا يُقتطع أي حرف. خط المتصفح 15/16
  و16.56px@1440 تأكد أنه يطابق السلم المصمم.
- شريط التنقل السفلي للمالك: تبويب «المستخدمون» لم يعد مقصوصًا عند 390px
  مع بقاء الخلايا الخمس متساوية (اختبار B1b أخضر). عند 360px و320px يبقى
  مقصوصًا: خمس خلايا متساوية بعرض التسمية 76px تحتاج 380px من الشاشة —
  مستحيل حسابيًا دون كسر التساوي أو تغيير النص، والقرار المقبول هو القطع
  عند ≤360.

الأرقام (جهاز harmony-audit، قبل/بعد): أحجام الخط المميزة 34→32، أنصاف الأقطار
8→7، الظلال 14→13، صناديق الأيقونات 18→14–16، الألوان خارج الرموز 26→4
(الباقي ألوان صور مستخدمين)، الألوان الباردة 78→11 (عائلة رموز موثقة).
فحص القص (clip-audit): 0 نتائج حقيقية.

الصفحات الثلاث الأولى للمس: / (شريط الأيام وسكة الهدف)، /owner/dashboard
(شريط التنقل)، /capabilities (بطاقات الحالة).

ما يتبقى ولماذا: اختصار أزواج ارتفاع الأسطر (71 زوجًا، كل خطوة تحتاج مراجعة
عينية مستقلة)، ارتفاعات الضوابط (9 قيم، تحتاج تصنيف «أزرار أم بطاقات»)، نصف
القطر 7→5 والظلال 13→3 لم يكتملا، دمج 54 مقعد لون متقارب مؤجل (الأسماء عقد
الموبايل)، WebKit مغلق في بيئة العمل، والمرور على هاتف حقيقي (D01) مؤجل
للمالك. أرقام أداء التمرير (frames>50ms) تُلحق من تقرير مسار الأداء —
لا تنطق عنها هذه الوثيقة.
