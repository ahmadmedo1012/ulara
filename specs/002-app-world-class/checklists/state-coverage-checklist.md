# State Coverage Checklist: 002-app-world-class

**Purpose**: reviewer-owned gate that every data surface ships ALL mandatory states with honest semantics.
**Feature**: `specs/002-app-world-class/spec.md` (US4–US6; DESIGN-MOBILE §"5 mandatory data states").
**Marker semantics**: `[x]` = criterion reviewed and satisfied at requirements level; implementation ticks live in `tasks.md` with SHA + evidence.

## The five mandatory states (house law)
- [ ] Loading: skeleton matched to content geometry (no spinners; no layout jump on swap).
- [ ] Empty: illustrated (`EmptyState` + room art), mascot allowed HERE ONLY, one academic line + one pill action.
- [ ] Error: neutral system glyph + Arabic copy + error code from central strings; never the mascot; never a raw exception.
- [ ] Offline: distinct from error (`OfflineState` + `OfflineBanner`), NetInfo-driven, auto-dismiss on reconnect, retry idempotent.
- [ ] Simulated: any non-real number carries the «محاكاة»/«قيد التطوير» honesty marker (existing law, no exceptions).

## Data correctness under states
- [ ] Retry after error keeps loaded pages; re-issues only the failed request (call-count net).
- [ ] Cursor paging: no duplicates across pages (`dedupeById` + `usePagedList`), stable keys from item IDs, old-server safe.
- [ ] Images: `expo-image` with explicit sizes + placeholder (ThumbHash/blurhash) + `recyclingKey` on list images.
- [ ] Long scrolls: memory flat, no overdraw regressions (rig recording evidence per phase).

## Sweep
- [ ] Every screen group (student 30, institution 20, teacher 19, owner 14, shared 14, admin 12, quality 8, auth 5, colleges 3, training 3, vision 2, competitions 2, onboarding 1, select-institution 1, legal 1, modals 1, not-found 1) audited against this checklist in `CENSUS.md`; gaps become tasks in phases A4–A6.
