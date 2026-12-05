#!/usr/bin/env bash
# r395 ownership gate — fails if the branch touches an OFF-LIMITS path.
# Usage: bash docs/redesign/r395/check-ownership.sh [base]
#   base defaults to origin/main.
set -u
BASE="${1:-origin/main}"
fail=0
while IFS= read -r f; do
  case "$f" in
    # backend agent
    backend/*|api/*|docs/api/*|apps/mobile/src/api/*) echo "OFF-LIMITS (backend): $f"; fail=1;;
    # flow agent (motion + continuity, shell, landing, public pages)
    frontend/src/styles/motion.css|frontend/src/styles/layers.css|frontend/src/styles/landing/*|frontend/src/styles/landing.css|frontend/src/styles/world.css|frontend/src/styles/shell/*|frontend/src/styles/base.css|frontend/src/styles/components.css|frontend/src/styles/layout.css|frontend/src/styles/patterns.css|frontend/src/styles/polish.css|frontend/src/styles/shared-design-system.css|frontend/src/styles/unified-parity.css|frontend/src/styles/shared/*|frontend/src/styles/tokens/*|frontend/src/styles/fonts.css)
      echo "OFF-LIMITS (flow/style shared): $f"; fail=1;;
    frontend/src/lib/motion/*|frontend/src/components/landing/*|frontend/src/components/layout/*|frontend/src/components/motion/*|frontend/src/components/overlays/*|frontend/src/components/primitives/*|frontend/src/components/patterns/*|frontend/src/components/icons/*)
      echo "OFF-LIMITS (flow/components): $f"; fail=1;;
    frontend/src/App.tsx|frontend/src/lib/routes.ts|frontend/src/lib/nav.ts|frontend/src/lib/motion*|frontend/src/pages/auth/*|frontend/src/pages/campus/*|frontend/src/pages/capabilities/*|frontend/src/pages/colleges/*|frontend/src/pages/vision*|frontend/src/pages/legal/*|frontend/src/pages/LandingPage.tsx)
      echo "OFF-LIMITS (flow/router/public): $f"; fail=1;;
    # integration / generated / shared
    shared/design-tokens.json|DESIGN.md|CHANGELOG.md|.github/workflows/*|scripts/gates/*baseline*|frontend/tests/**/*baseline*|package-lock.json|frontend/package-lock.json|backend/package-lock.json|apps/mobile/package-lock.json)
      echo "OFF-LIMITS (integration/generated): $f"; fail=1;;
  esac
done < <(git diff --name-only "$BASE"...HEAD 2>/dev/null)
if [ "$fail" = 0 ]; then
  echo "ownership: clean ($(git diff --name-only "$BASE"...HEAD | wc -l) files, all in-lane)"
fi
exit "$fail"
