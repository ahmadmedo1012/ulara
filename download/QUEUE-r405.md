# QUEUE — r405 integration (GLM) — rows ticked only with evidence
| # | id | area | task | skill | acceptance | status | SHA | evidence |
|---|----|------|------|-------|------------|--------|-----|----------|
| 1 | I0 | intake | baseline main (tsc/vite/vitest/checks/stylelint) + CI conclusions table | ulara-repo-ops | before-table in INTEGRATION-R405.md | done | ee59d8a3 | runs 48414023312/4; mobile ledger green@30d350e4 (42 commits stale); capture red (foojay 1.0.0 unresolvable → fix with mavenCentral in build-apk step or template patch); mobile workflow red@02717834 |
| 2 | I1a | merge | merge feat/r405-system → integrate/r405 + F1 gates | ulara-integrate | conflicts resolved+recorded; tsc/build/checks green | done | a58a5156→464eb84e | tsc/build/vitest green per merge
| 3 | I1b | merge | merge feat/r405-student | ulara-integrate | idem | done | 70a7051f | re-pins r327/r371 in-commit
| 4 | I1c | merge | merge feat/r405-public | ulara-integrate | idem | done | 464eb84e | offline button re-pin
| 5 | I1d | merge | merge feat/r405-landing | ulara-integrate | idem | done | 6adc6289 | landing instruments archived
| 6 | I2a | instruments | unify 4× voice-scan + 4× click-audit + p4 tools → scripts/audit/; check:voice + check:click gates | ulara-repo-ops | one README one schema; CI ratchets | done | (voice/click) | static 0; ratchet seeded
| 7 | I2b | voice | site-wide voice scan + glossary unification incl toasts/labels/OG | writing-guidelines | banned 0; chunks>140 0; density ≤5% | done | voice pass | 0/0/0/0; 6 pins re-pinned
| 8 | I2c | chrome | one header/footer/shell; kill duplicate links; one 404 family | better-interface | click-audit 44px ×5 widths | partial | | header/footer audit not run yet
| 9 | I2d | naming | r404/r405 styles → semantic seats; r4-/r5- prefixes codemod | ulara-repo-ops | tests+pixels re-pinned same commit | I2f done; d/e next session | | 
| 10 | I2e | contracts | --w/--life byte-identical; motion blocks fixed (public-editorial block-size; 2 dup selectors) | animation-performance | check-motion green | I2f done; d/e next session | | 
| 11 | I2f | hygiene | apk-release.generated.ts never dirty by build; CI clean-tree check | ulara-repo-ops | build leaves tree clean | I2f done; d/e next session | | 
| 12 | I3 | gates | full pass; PR integrate→main; pixel re-pin; Lighthouse + smoke | vercel-optimize | conclusions green; deploy READY | pending | | |
| 13 | I6 | mobile | voice/glossary/48dp parity + fix capture rig (foojay) + mobile workflow red | expo-native-ui | typecheck+jest green; capture green once | pending | | |
