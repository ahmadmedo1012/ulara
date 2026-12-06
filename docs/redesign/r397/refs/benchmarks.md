# Reference Benchmarks — Craft & Architecture Notes

> Measured via Playwright on 2026-12-05 (`~/ulara-evidence/r397/refs/ref-profiles.json`).

| Benchmark | Measured Profile | Key Craft Lesson for Ulara r397 |
|---|---|---|
| **Lando Norris** (`landonorris.com`) | `1440x900`: `11,338px` tall, `bodyBg rgb(40,44,32)`, `"Mona Sans Variable"`, multiple scoped WebGL2 + 2D canvases | **Tool-per-job:** Use WebGL2 only where fluid ink/shader depth pays off; keep UI/chrome in crisp DOM/CSS. |
| **MindMarket** (`mindmarket.com`) | Lightweight vector motion, always-visible primary CTAs | **Persistent conversion:** Header «ابدأ» + «دخول» stay visible and clickable at every act without blocking the canvas. |
| **Dropbox Brand** (`brand.dropbox.com`) | `1440x900`: `32 KB` CSS, `90 KB` fonts, `33` SVGs, `16` nav links, crisp grid | **Systemic discipline:** One token source driving typography, grid rhythm, and living styleguide (`/__design`, `/__brand`). |
| **Tracing Art** (chaptered storytelling) | Per-chapter lazy loading | **Per-act asset loading:** Load heavy art/data behind the visitor's progress; keep initial FCP document <= 40 KB gz. |
| **Terminal Industries** | Persistent demo CTA, pre-rendered/lightweight motion | **Product-first finale:** Experience ends in real Ulara product mini-demos («نموذج توضيحي») and flows via shared ink wipe into `/auth/register`. |
| **Ulara Live Baseline** (`ulara.vercel.app`) | `1440x900`: `22,171px` tall (`390`: `25,816px`), `#FBF6EC`, `Baloo Bhaijaan 2` + `Readex Pro`, `123` SVGs, `14` fonts (`225.5 KB`) | **What r397 replaces:** Retire the 22k-px scroll wall and split palette; unify into «القرمزي والحبر والورق» + The Ulara Experience (`تجربة أُلارا`). |
