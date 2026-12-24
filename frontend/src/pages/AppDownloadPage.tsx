import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLegalMeta } from './legal/LegalSheet';
import { apiBaseURL } from '../lib/api';
import { PublicShell } from '../components/landing/r369/pages/PublicShell';
import { Em, PageHead } from '../components/landing/r369/pages/sections';
import AppFlowDemo from '../components/landing/world/AppFlowDemo';
import { StickyToc } from './public-kit/kit';
import { usePublicFragmentHistory } from '../hooks/usePublicFragmentHistory';
/* r420 P5 · the download action repeated in the phone thumb zone. */
import { StickyCta } from './public-kit/StickyCta';
import '../styles/public/public-editorial.css';
/* r424-a · A2 — install plates, phone constants, honesty chip. */
import '../styles/public/app-download-r424.css';
import { LegalCell, LegalSectionBar } from './legal/LegalSheet';
import { formatNum } from '../utils/numbers';
import { formatDateAr, formatDateWithYearAr } from '../lib/format';
import { APK_RELEASE_META } from '../data/apk-release.generated';
/* r369 slice B — the distribution sheet rides the warm world:
 * PublicShell chrome, the kit's PageHead, circled-number section bars
 * and world-card cells (the lg document family). Every URL, live-status
 * behaviour, honesty marker and word is UNCHANGED from the r341/r350
 * sheet; the pf and ap drafting grammar is retired.
 * r378 WP2 (D02): the sheet now carries the release's OWN facts —
 * exact APK size + sha256 (read from the release assets at build time),
 * the live version from /api/v1/status, numbered install steps, the
 * releases-page fallback and a QR for the DIRECT APK URL. Nothing is
 * invented: a value the build could not read renders «—», and the
 * releases page stays the durable source of truth. */

/**
 * /app — «تطبيق أُلارا: التنزيل والتحديث» (R327 D1 · M0.8).
 *
 * The distribution sheet in the public grammar (hairline cells · [nn]
 * bars · paper/ink). EVERY claim is honest and USER-FACING (r359 A1:
 * no internal ops wording — no channel names, no account/activation
 * roadmaps; the owner's runbook lives in RELEASE.md, never here):
 *   · the APK link is the DIRECT-CHANNEL artifact — one URL that always
 *     serves the newest Android build, with a stable signature so new
 *     installs upgrade in place;
 *   · exact bytes and sha256 are a build-time snapshot, not a promise
 *     about the file the rolling link serves today;
 *   · iOS (r424-a): the unsigned SideStore IPA from the rolling
 *     `sidestore-latest` release, with live checksum and build-info links,
 *     honestly labelled unsigned (SideStore re-signs on device);
 *   · the version floor is read LIVE from /api/v1/status — the same
 *     endpoint the app's blocking gate consumes (M0.7).
 *
 * This URL is already wired in the wild: the backend serves it as
 * `updateUrl` in /api/v1/status, so the app's «يلزم تحديث التطبيق»
 * screen lands here.
 */

/* The direct Android channel (Phase Ω): the rolling «latest» GitHub
 * Release, rebuilt automatically whenever apps/mobile or shared/ change
 * — the URL below is ALWAYS the newest build. The releases page is the
 * durable source of truth (history + checksums). */
const ANDROID_APK_URL =
  'https://github.com/ahmadmedo1012/ulara/releases/latest/download/ulara.apk';
const ANDROID_RELEASE_URL =
  'https://github.com/ahmadmedo1012/ulara/releases/tag/latest';
/* The IPA updates independently of this site. Link the release's own
 * build info and checksum instead of embedding an older file's facts. */
const IOS_RELEASE_URL = 'https://github.com/ahmadmedo1012/ulara/releases/tag/sidestore-latest';
const IOS_DOWNLOADS = 'https://github.com/ahmadmedo1012/ulara/releases/download/sidestore-latest';
const IOS_IPA_URL = `${IOS_DOWNLOADS}/Ulara.ipa`;
const IOS_BUILD_INFO_URL = `${IOS_DOWNLOADS}/build-info.json`;
const IOS_CHECKSUM_URL = `${IOS_DOWNLOADS}/SHA256SUMS.txt`;
const IOS_MINIMUM_OS = '16.4';

const STATUS_TIMEOUT_MS = 10_000;

interface StatusShape {
  ok: boolean;
  buildId?: string | null;
  minAppVersion?: string | null;
  latestAppVersion?: string | null;
  minVersionCode?: number | null;
  latestVersionCode?: number | null;
  updateUrl?: string | null;
}

/** Exact bytes → «112.4 ميغابايت» — Latin digits, one decimal, the one
 * number formatter (no space before the unit's word, Arabic joins it). */
function formatApkSize(bytes: number): string {
  return `${formatNum(bytes / 1_000_000, { maximumFractionDigits: 1 })} ميغابايت`;
}

export function AppDownloadPage() {
  useLegalMeta({
    title: 'تطبيق أُلارا: التنزيل والتحديث',
    path: '/app',
    ogImage: 'product',
    description:
      'تنزيل تطبيق أُلارا لأندرويد مباشرة، حالة iOS، خطوات التثبيت، وقنوات التحديث.',
  });

  // Keep Back/Forward on this sheet's own contents headings.
  usePublicFragmentHistory(true, '.p369-main .app-sheet h2.lg-bar[id]');

  // The live floor — the same status the app's version gate reads (M0.7).
  const [status, setStatus] = useState<StatusShape | null>(null);
  const [statusState, setStatusState] = useState<'loading' | 'ok' | 'error'>('loading');
  /* r405 · W5 — the browser's own install offer, surfaced honestly:
   * the card renders ONLY when the browser fired beforeinstallprompt
   * (Chrome/Edge PWA install); everywhere else it never exists. */
  const [installPrompt, setInstallPrompt] = useState<(() => Promise<void>) | null>(null);
  /* r420 A6: the sticky bar repeats the head's download action —
     it retires while the in-flow button is on screen. */
  const primaryRef = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      const ev = e as Event & { prompt: () => Promise<void> };
      setInstallPrompt(() => ev.prompt.bind(ev));
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    return () => window.removeEventListener('beforeinstallprompt', onBeforeInstall);
  }, []);
  useEffect(() => {
    const ctrl = new AbortController();
    let active = true;
    const deadline = window.setTimeout(() => ctrl.abort(), STATUS_TIMEOUT_MS);
    fetch(`${apiBaseURL}/status`, { signal: ctrl.signal, headers: { Accept: 'application/json' } })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('status'))))
      .then((body) => {
        if (!active) return;
        const data = (body?.data ?? body) as StatusShape;
        setStatus(data ?? null);
        setStatusState('ok');
      })
      .catch(() => {
        // An active timeout is a failure; an unmount or StrictMode
        // cleanup must not overwrite the next request's loading state.
        if (active) setStatusState('error');
      })
      .finally(() => window.clearTimeout(deadline));
    return () => {
      active = false;
      window.clearTimeout(deadline);
      ctrl.abort();
    };
  }, []);

  const minBuild = status?.minVersionCode ?? null;
  const latestBuild = status?.latestVersionCode ?? null;

  // The server's advertised version is separate from the APK snapshot.
  const snapshotDate = formatDateWithYearAr(APK_RELEASE_META.generatedAt);

  return (
    <PublicShell>
      <StickyToc
        label="محتويات الصفحة"
        items={[
          { id: 'app-flow', label: 'داخل التطبيق' },
          { id: 'app-android', label: 'تنزيل أندرويد' },
          { id: 'app-install', label: 'خطوات التثبيت' },
          { id: 'app-qr', label: 'رمز QR' },
          { id: 'app-ios', label: 'نسخة iOS' },
          { id: 'app-updates', label: 'التحديثات' },
          { id: 'app-min-version', label: 'حالة الإصدارات' },
          { id: 'app-requirements', label: 'المتطلبات' },
        ]}
      />
      <div className="lg app-sheet p369-t1">
        {/* r420e · A — the colon rides INSIDE the emphasised span
         * (an inline-block): at 320–390 the break used to fall
         * between the Em box and the colon, orphaning «:» at the
         * start of line two. The words are unchanged; the title now
         * breaks cleanly before «التنزيل» at any phone width. */}
        <PageHead
          n="03"
          icon="download"
          kicker="وثيقة التوزيع"
          title={<>تطبيق <Em>أُلارا:</Em> التنزيل والتحديث</>}
          lead={<>تنزيل أندرويد المباشر، خطوات التثبيت، حالة <bdi dir="ltr">iOS</bdi>، وكيف تصل التحديثات.</>}
          actions={(
            <>
              <a className="w369-btn w369-btn-primary" href={ANDROID_APK_URL} ref={(el) => { primaryRef.current = el; }}>تنزيل <bdi dir="ltr">APK</bdi></a>
              <Link to="/" className="w369-btn w369-btn-ghost">الصفحة الرئيسية</Link>
            </>
          )}
        />

          {installPrompt && (
            <div className="r405-install-card" data-w2-reveal>
              <p className="r405-install-copy">متصفحك يعرض الآن خيار التثبيت المباشر للتطبيق على جهازك.</p>
              <button
                type="button"
                className="w369-btn w369-btn-primary"
                onClick={() => {
                  void installPrompt()?.catch(() => undefined);
                  setInstallPrompt(null);
                }}
              >
                ثبّت التطبيق من المتصفح
              </button>
            </div>
          )}

          {/* LIFE ROUND: the phone plays the real student flow in HTML/CSS
              (rebuilt, never captured) — see AppFlowDemo. */}
          <section aria-labelledby="app-flow">
            <LegalSectionBar index={1} title="ما يجده الطالب في التطبيق" id="app-flow" />
            <LegalCell>
              <div className="w2-flow-host">
                <AppFlowDemo />
              </div>
            </LegalCell>
          </section>

          <section aria-labelledby="app-android">
            {/* r420 A6: the phone break pins before «حقائق» so the
                colon closes line one with its parenthetical instead
                of orphaning at line two's start (390 measured). The
                space text node survives the <br className="lg-bar-br"/>,
                so the heading text is byte-identical. */}
            <LegalSectionBar index={2} title={<>تنزيل أندرويد (APK): <br className="lg-bar-br" />حقائق الملف</>} id="app-android" />
            <LegalCell>
              <p className="lg-p">
                أحدث بناء موقّع تلقائيًا من أحدث شيفرة؛ نفس الرابط دائمًا،
                والتوقيع ثابت فتُثبَّت التحديثات فوق النسخة السابقة مباشرة.
              </p>
              <p className="lg-p">
                الحجم والبصمة أدناه لقطة من وقت بناء هذه الصفحة
                {snapshotDate ? <> بتاريخ <time dateTime={APK_RELEASE_META.generatedAt}>{snapshotDate}</time></> : null}.
                قد يتغيّر ملف التنزيل مستقلًا عن الصفحة. صفحة إصدار أندرويد الحالي هي المرجع للتحقّق من الملف.
              </p>
              <dl className="p369-rail" aria-label="لقطة حجم ملف أندرويد وبصمته">
                <div className="p369-rail-row">
                  <dt className="p369-rail-label">حجم الملف</dt>
                  <dd className="p369-rail-value">
                    {APK_RELEASE_META.sizeBytes ? (
                      <>
                        {formatApkSize(APK_RELEASE_META.sizeBytes)}{' '}
                        <span className="lg-mono" dir="ltr">({formatNum(APK_RELEASE_META.sizeBytes)} bytes)</span>
                      </>
                    ) : '—'}
                  </dd>
                </div>
                <div className="p369-rail-row">
                  <dt className="p369-rail-label">بصمة الملف SHA-256</dt>
                  <dd className="p369-rail-value">
                    {APK_RELEASE_META.sha256 ? (
                      <bdi className="lg-mono p369-rail-sha" dir="ltr">{APK_RELEASE_META.sha256}</bdi>
                    ) : '—'}
                    {APK_RELEASE_META.sha256 ? (
                      <span className="lg-pending"> (من ملف SHA256SUMS وقت بناء الصفحة)</span>
                    ) : null}
                  </dd>
                </div>
              </dl>
              <p className="lg-p lg-actions">
                <a className="btn primary sm" href={ANDROID_APK_URL} dir="ltr">
                  تنزيل APK
                </a>
                <a className="btn ghost sm" href={ANDROID_RELEASE_URL} target="_blank" rel="noreferrer noopener">
                  صفحة إصدار أندرويد الحالي
                </a>
              </p>
            </LegalCell>
          </section>

          <section aria-labelledby="app-install">
            <LegalSectionBar index={3} title="خطوات التثبيت على أندرويد" id="app-install" />
            <LegalCell>
              {/* r424-a · A2 — the four sentences ride THREE plates
                  (download / open+allow / finish+update); the step
                  numerals stay as the plate seats. */}
              <div className="r424-plates">
                <div className="r424-plate">
                  <div className="r424-plate-head">
                    <span className="r424-plate-num lg-mono" dir="ltr" aria-hidden="true">1</span>
                    <span className="r424-plate-title">التنزيل</span>
                  </div>
                  <p>نزّل ملف <bdi className="lg-mono" dir="ltr">ulara.apk</bdi> من الزر أعلاه.</p>
                </div>
                <div className="r424-plate">
                  <div className="r424-plate-head">
                    <span className="r424-plate-num lg-mono" dir="ltr" aria-hidden="true">2</span>
                    <span className="r424-plate-title">الفتح والسماح</span>
                  </div>
                  <p>افتح الملف من شريط الإشعارات أو من مجلد «التنزيلات». اسمح بـ«التثبيت من مصادر غير معروفة» حين يسألك النظام أول مرة، ومرة واحدة فقط.</p>
                </div>
                <div className="r424-plate">
                  <div className="r424-plate-head">
                    <span className="r424-plate-num lg-mono" dir="ltr" aria-hidden="true">3</span>
                    <span className="r424-plate-title">الإكمال والتحديث</span>
                  </div>
                  <p>أكمل التثبيت؛ عند التحديث لاحقًا ثبّت النسخة الجديدة فوق القديمة وتبقى بياناتك كما هي.</p>
                </div>
              </div>
            </LegalCell>
          </section>

          <section aria-labelledby="app-qr">
            <LegalSectionBar index={4} title="رمز QR: الرابط المباشر للملف" id="app-qr" />
            <LegalCell>
              <div className="lg-qr">
                <img
                  /* r378 WP2 (D02): the QR now encodes the DIRECT APK
                   * URL (the rolling «latest» download) — a phone camera
                   * starts the download without typing. Same construction
                   * as the page QR (R355): TRUE single-path SVG,
                   * crispEdges, fixed white scan plate + the approved
                   * ink; regenerated by the vite apk-release-plugin. */
                  src="/media/app/qr-apk.svg"
                  alt="رمز QR يؤدي إلى رابط تنزيل حزمة أندرويد المباشر"
                  width={168}
                  height={168}
                  loading="lazy"
                />
                <p className="lg-p lg-p-note">
                  امسح الرمز بكاميرا هاتفك فيبدأ تنزيل ملف APK مباشرة من صفحة الإصدارات، بلا وسيط.
                  لفتح هذه الصفحة نفسها على الجوال، استخدم الرابط المطبوع في تذييلها.
                </p>
              </div>
            </LegalCell>
          </section>

          <section aria-labelledby="app-ios">
            <LegalSectionBar index={5} title="نسخة iPhone وiPad" id="app-ios" />
            <LegalCell>
              <p className="lg-p">
                نسخة <bdi dir="ltr">iPhone</bdi> و<bdi dir="ltr">iPad</bdi> متاحة كملف <bdi className="lg-mono" dir="ltr">IPA</bdi> غير موقّع:
                تطبيق <bdi dir="ltr">SideStore</bdi> يعيد توقيعه على جهازك بحسابك، فلا حاجة لمتجر تطبيقات
                ولا حساب مطوّر مدفوع. كل حسابك وبياناتك واحد في النسختين.
              </p>
              <dl className="p369-rail" aria-label="حقائق ملف آيفون">
                <div className="p369-rail-row">
                  <dt className="p369-rail-label">الإصدار وحجم الملف</dt>
                  <dd className="p369-rail-value">
                    <a className="w369-btn w369-btn-ghost" href={IOS_BUILD_INFO_URL}>بيانات إصدار آيفون الحالي</a>
                  </dd>
                </div>
                <div className="p369-rail-row">
                  <dt className="p369-rail-label">بصمة الملف <bdi dir="ltr">SHA-256</bdi></dt>
                  <dd className="p369-rail-value">
                    <a className="w369-btn w369-btn-ghost" href={IOS_CHECKSUM_URL}>بصمة ملف آيفون الحالي</a>
                  </dd>
                </div>
                <div className="p369-rail-row">
                  <dt className="p369-rail-label">الحالة</dt>
                  <dd className="p369-rail-value">
                    غير موقّع — <bdi dir="ltr">SideStore</bdi> يوقّعه على جهازك عند التثبيت؛ الحد الأدنى{' '}
                    <span className="lg-mono" dir="ltr">iOS {IOS_MINIMUM_OS}+</span>
                  </dd>
                </div>
              </dl>
              <p className="lg-p lg-actions">
                <a className="btn primary sm" href={IOS_IPA_URL} dir="ltr">
                  تنزيل IPA
                </a>
                <a className="btn ghost sm" href={IOS_RELEASE_URL} target="_blank" rel="noreferrer noopener" dir="ltr">
                  صفحة الإصدارات (المرجع الدائم)
                </a>
              </p>
            </LegalCell>
          </section>

          <section aria-labelledby="app-updates">
            <LegalSectionBar index={6} title="تحديث التطبيق" id="app-updates" />
            <LegalCell>
              <p className="lg-p">
                على أندرويد، نزّل النسخة الجديدة من هذه الصفحة وثبّتها فوق نسختك الحالية للاحتفاظ ببياناتك؛
                للحجم والبصمة الحاليين، راجع صفحة إصدار أندرويد الحالي أعلاه.
              </p>
            </LegalCell>
          </section>

          <section aria-labelledby="app-min-version">
            <LegalSectionBar index={7} title="حالة الإصدارات والحد الأدنى" id="app-min-version" />
            <LegalCell>
              {statusState === 'loading' ? (
                <p className="lg-p">جارٍ قراءة حالة الخادم…</p>
              ) : statusState === 'error' ? (
                <p className="lg-p">
                  تعذّر قراءة حالة الإصدارات الآن. حاول مجددًا لاحقًا، أو راجع صفحة إصدار أندرويد الحالي للتحقّق من الملف.
                </p>
              ) : (
                <>
                  {(status?.latestAppVersion || latestBuild === null) && (
                    <p className="lg-p">
                      أحدث إصدار يعلنه الخادم: {status?.latestAppVersion ? (
                        <bdi className="lg-mono" dir="ltr">v{status.latestAppVersion}</bdi>
                      ) : 'غير معلن حاليًا'}.
                    </p>
                  )}
                  {latestBuild !== null && (
                    <p className="lg-p">
                      أحدث رقم بناء يعلنه الخادم: <bdi className="lg-mono" dir="ltr">{latestBuild}</bdi>.
                    </p>
                  )}
                  {minBuild !== null && (
                    <p className="lg-p">
                      الحد الأدنى لرقم البناء: <bdi className="lg-mono" dir="ltr">{minBuild}</bdi>.
                    </p>
                  )}
                  {status?.minAppVersion ? (
                    <p className="lg-p">
                      {minBuild === null ? (
                        <>
                          الخادم يفرض الآن حدًا أدنى{' '}
                          <bdi className="lg-mono" dir="ltr">{status.minAppVersion}</bdi>؛ إن كان
                          تطبيقك أقدم يعيدك إلى هذه الصفحة حتى تُحدّث.
                        </>
                      ) : (
                        <>
                          الحد الأدنى لإصدار التطبيق عند تعذّر مقارنة رقم البناء:{' '}
                          <bdi className="lg-mono" dir="ltr">{status.minAppVersion}</bdi>.
                        </>
                      )}
                    </p>
                  ) : minBuild === null && (
                    <p className="lg-p">
                      لا حدّ أدنى مفروض حاليًا؛ عند فرضه مستقبلًا تظهر قيمته هنا فورًا.
                    </p>
                  )}
                  <p className="lg-p lg-p-note">
                    إصدار الخادم الحالي: <span className="lg-mono" dir="ltr">{status?.buildId ?? '—'}</span>
                    {status?.updateUrl ? (
                      <>
                        {' '}· رابط التحديث الرسمي: {' '}
                        <span className="lg-mono" dir="ltr">{status.updateUrl}</span>
                      </>
                    ) : null}
                  </p>
                </>
              )}
            </LegalCell>
          </section>

          <section aria-labelledby="app-requirements">
            <LegalSectionBar index={8} title="المتطلبات والدعم" id="app-requirements" />
            <LegalCell>
              <p className="lg-p">
                أندرويد <bdi className="lg-mono" dir="ltr">8.0+</bdi> و<bdi className="lg-mono" dir="ltr">iOS {IOS_MINIMUM_OS}+</bdi>، عربية بالكامل بالوضعين الفاتح والداكن. للبلاغ عن
                مشكلة: <Link to="/contact" className="lg-link">قناة التواصل</Link>.
              </p>
            </LegalCell>
          </section>

        <footer className="lg-colophon">
          <p className="lg-colophon-line">منصّة مستقلّة · بيانات العرض اصطناعية بالكامل</p>
          <p className="lg-colophon-stamp">
            {/* r405 · W5 — the real build stamp (generated with the
                release facts), not a hardcoded date that goes stale.
                r431 slice 16 — the stamp speaks Arabic through
                formatDateAr (lib/format.ts: day+month, ar-LY,
                Asia/Amman), never a raw ISO slice; `|| '—'` keeps
                the absent convention for an unparseable value
                (formatDate returns '' there — the slice-14 guard).
                dir=ltr is dropped with the ISO: the Arabic month
                word is not a Latin run, and an LTR island would
                reverse the day→month reading order. lg-mono stays
                for the stamp's tabular digits + xs sizing. */}
            آخر تحديث: <span className="lg-mono">{formatDateAr(APK_RELEASE_META.generatedAt) || '—'}</span>
          </p>
        </footer>
      </div>
      <StickyCta twinRef={primaryRef}>
        <a className="w369-btn w369-btn-primary" href={ANDROID_APK_URL}>تنزيل <bdi dir="ltr">APK</bdi></a>
      </StickyCta>
    </PublicShell>
  );
}
