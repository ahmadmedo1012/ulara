# B1 — benchmark (public sources only)

Third-party material is reference text only; nothing is copied.

| app | what it teaches | source |
|---|---|---|
| Duolingo | single guided path instead of a tree; one next step; practice built into the path; characters animate on success; "fun and motivation" first | https://blog.duolingo.com/new-duolingo-home-screen-design/ , https://developer.apple.com/news/?id=jhkvppla |
| Notion mobile | home tab with Home / Chat / Meetings / Inbox one swipe away; shorter routes to common destinations | https://21notion.com/en/notion-updates/mobile-home-tabs |
| Khan Academy | subject list into mastery progress into exercise; controls (hint, check) fixed at the lower edge; white content, navy headers, blue and green progress | https://swipefile.design/ref/mobile-khan-academy/ |
| Todoist | Material 3 rework: remove old components, adopt dynamic theming, large-screen layouts | https://webdesignerdepot.com/case-study-redesigning-todoist-for-android/ |
| Headspace | warm cream canvas, slow easing set (standard, emphasized, bounce), hand-drawn illustration for empty and onboarding moments | https://www.webdesignhot.com/design.md/headspace/ |
| Coursera | home with "continue learning" entry and enrolled-course progress | https://uilane.com/apps/coursera/screens/home-a3fe3b/ |
| Material 3 (platform rule) | default target size 48 | https://m3.material.io/foundations/layout/grids-spacing/density , https://m3.material.io/foundations/designing/structure |
| Apple HIG (platform rule) | controls large enough for limited dexterity (44 pt minimum) | https://developer.apple.com/design/human-interface-guidelines/accessibility.md |

## Gap table (ours vs benchmark)
| axis | benchmark norm | Ulara app now | gap | action |
|---|---|---|---|---|
| look | warm, one accent, illustration | cream/indigo, one accent, 40+ art pieces, soft shadows | none material | keep |
| themes | light/dark/system, system by default | light/dark/system, default is light | fresh installs ignore the device theme | B2.2 |
| touch | 48 dp (Material), 44 pt (Apple) | floor 44 everywhere, 13+ literals | below Android norm; owner order 48 | B2.1, B2.4 |
| comprehension | one clear next step on home | role tabs + dashboard; many tools per role (134 routes) | no single "continue" hero verified; needs device review | proposal |
| execution | skeletons, not spinners; haptics only on commits | 0 spinners, 90 skeleton files, haptic door with cooldown | none | keep |
| motion | slow-in easing, reduced-motion respected | one easing family, reduced motion honoured | none | keep |
| empty/error | illustrated, one action | EmptyState/ErrorState + art | none | keep |
| onboarding | short, illustrated | 4 art slides + gate | no data to rank | keep |
| wide screens | side rail / master-detail | 640 column only | proposal only (needs router layout, device) | proposal |
