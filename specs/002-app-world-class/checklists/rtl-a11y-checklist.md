# RTL & Accessibility Checklist: 002-app-world-class

**Purpose**: reviewer-owned requirements-quality gate for Arabic-first RTL + accessibility across every phase that touches UI.
**Feature**: `specs/002-app-world-class/spec.md` (US3–US7, phase A13).
**Marker semantics**: `[x]` = criterion reviewed and satisfied at requirements level; implementation ticks live in `tasks.md` with SHA + evidence.

## Language & numerals
- [ ] Every screen's copy comes from the central Arabic strings module; no inline untranslated strings.
- [ ] Numerals render only through the one formatter; formatPercent(0.784, 1) → «٧٨٫٤٪» with no U+061C; Latin/IDs wrapped in FSI/PDI isolates.
- [ ] No Latin mixing inside Arabic sentences without bidi isolation.

## Layout & mirroring
- [ ] No physical left/right in app code (design-law net); margins/paddings use logical start/end.
- [ ] Directional icons (back, chevrons, arrows) mirror in RTL; non-directional icons do not.
- [ ] Sheets/confirm-destructive pairs mirror so the destructive option never lands where the confirm thumb expects it.

## Touch & scale
- [ ] 48 dp touch floor everywhere (`target-size.test.tsx` green; height-only exception only for calendar 320 dp case).
- [ ] Text at font 2.0: no clipped diacritics, minHeight not height on fixed rows (`fixed-height-text` law), leading floors hold at 1.35 (body) and the documented rungs.

## Screen-reader & semantics
- [ ] Every interactive node labelled in Arabic (`a11y-labels` net), roles/states set (`pressable-role` net), no bare Pressables.
- [ ] Focus order follows reading order; sheets return focus to trigger on dismiss.
- [ ] Live regions announce: list count changes, mark-read, annotation delete, errors/offline/connectivity (existing pattern extended).
- [ ] Exam/assignment screens: silent (no haptics/sound) — net enforced.

## Motion & contrast
- [ ] Reduce-motion honored everywhere (entrance kit only; stack cross-fades) — no raw layout-animation presets.
- [ ] New color pairs pass AA (4.5:1 body / 3:1 large+non-text) in `contrast.test.ts` for BOTH themes; no raw hex outside tokens.
