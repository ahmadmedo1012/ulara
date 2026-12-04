# r393 TOOLING — ما شُغّل وما نُصبت

| الأداة | الدور | ملاحظة |
|---|---|---|
| `scripts/gates/css-census.mjs` (جديد بهذه الجولة) | جرد W1 الساكن | بدون اعتماديات |
| `scripts/gates/stylelint-gate.sh` · `css-counts.mjs` | السقاطة | خط الأساس: 62/53/24 |
| `scripts/check-{colors,raw-css,motion-tokens,icons,csp-hash}.sh` + `tokens:check` | بوابات التصميم | تعمل قبل كل دفعة |
| culori (dev-only, /tmp) | حساب OKLCH/ΔE وتباين WCAG لجدول W2 | تثبيت في /tmp فقط — لا يمس lockfile |
| `docs/redesign/r387/clip-audit.mts` + probe | W6/W8 القصّات | الخدع المعروفة للبروب موثّقة في الموجز |
| `docs/redesign/r387/scroll-perf.mjs` | قياس p95 قبل/بعد W5 | chromium + CDP 4× |
| `bash scripts/verify.sh --fast` | بوابة الدفع | قبل كل دفعة وعند فتح PR |
| vitest shards ×8 | قبل فتح PR | `NO_COLOR=1 TZ=UTC` |

لن تُعد تثبيت خطوط البكسل من هذه الجولة (قائمة اللقطات المتوقعة في
HANDOFF.md إن وُجدت).
