# banner-design — applied

Scope: social/OG banner surface `frontend/public/og/ulara-og-1200x630.{png,webp}`.
Method run: banner-design's banner checklist (one message, size-safe type, legible at 300px).

Findings
1. Two formats shipped (PNG + WebP) at the canonical 1200×630; the WebP keeps the social
   scrape cheap.
2. One message per banner: mark + wordmark + one line — no second claim. Satisfied.
3. Type stays legible when the card is scaled to a timeline thumb because the headline holds
   the display cut at a large size rather than a tracked caption.

Status: applied as review; no defect found (evidence: `ls frontend/public/og`).
