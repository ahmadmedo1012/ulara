# الأدوات التي شُغّلت فعلًا

- transition-audit.mts / seam-audit.mts / section-stop-audit.mts / scroll-perf-ab.mts — نَtsx + Playwright chromium (رأس جلد)، preview 4173 في نفس الاستدعاء.
- الوحدات: npx vitest run tests/unit → 3010/3010. الحرس: playwright --project=r305 → الحدث 30/30 + بقية الحرس 34/34 (فشل واحد عابر أعِد تشغيله أخضر).
- البوابات: stylelint-gate (62/53/24 محفوظ) · colors · motion-tokens · raw-css · icons · csp · tokens --check · bundle 847.4/878 ✓ · zero-trace PASS.
- deadcode: المحللات مثبتة في /tmp/dt (knip@5.88.1 jscpd@5.4.2 depcruiser@18.7.2 tsc@5.7.2) — أداة تطوير فقط خارج الشجرة.
- WebKit لم يُشغَّل محليًا (كما هو معروف) — CI يغطيه. verify.sh --fast الكامل لم يُشغَّل (المهلة) — مكوناته شُغّلت منفردة كلها.
