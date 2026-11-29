/**
 * r376 sweep — the per-context init script, as PLAIN JS on purpose.
 *
 * Playwright serializes the function it is given; the sweep runs through
 * `tsx`, whose esbuild transform wraps every named function in a `__name`
 * helper (keepNames) that does not exist inside the page. A file read as
 * text and passed as a string cannot be transformed, so the probe stays
 * honest. See sweep.impl.mts.
 */
(function r376Init() {
  window.__r376cls = 0;
  try {
    new PerformanceObserver(function (list) {
      for (const entry of list.getEntries()) {
        if (!entry.hadRecentInput) window.__r376cls += entry.value;
      }
    }).observe({ type: 'layout-shift', buffered: true });
  } catch (_) {
    /* layout-shift unsupported (Firefox < 108) — CLS stays 0 */
  }
  try {
    sessionStorage.setItem('ulara-intro-skip', '1');
  } catch (_) {
    /* storage blocked — the intro plays, the probe still measures */
  }
})();
