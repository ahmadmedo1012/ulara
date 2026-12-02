# r387 DEFECTS — eyes-first lead findings

| # | found | where | what | fix | status |
|---|---|---|---|---|---|
| D1 | V1 eyes pass @390 light, seat /features-01 | `frontend/src/pages/capabilities/CapabilityPages.tsx:61` | Public Arabic page leaked English chrome: "[06] live capabilities · source: system feature state" (lg-mono, dir=ltr) | Arabic «[NN] قدرات تعمل الآن · المصدر: حالة الميزات في النظام»; count kept LTR inside <bdi>; lg-mono and dir=ltr dropped | fix committed a8cab266; VERIFIED by eye 2026-12-02 14:54 (features-390-light seat-01: Arabic line renders, count LTR in bdi) |
