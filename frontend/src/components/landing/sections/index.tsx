/**
 * The plan's §5 DOM funnel — the five real HTML sections the threedee
 * journey lands on (`ProductsUI`, `TasteUI`, `CollectionUI`, `RetailUI`,
 * `FooterUI`). `FooterUI` is the r369 `Footer` (it already carries the
 * `#5` register/login pair); these four are the surfaces the band set did
 * not have, built here with the plan's own copy, colours and links.
 *
 * Every section exposes `data-surface="<PlanName>"` so a test (or a
 * reviewer) can prove the plan's name against a rendered element instead
 * of trusting a file name.
 */
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Glyph } from '../../icons';
import { ROUTES } from '../../../lib/routes';
import { PHASES, STATIONS } from '../experience/copy';

/* ── 1. ProductsUI — three problems → three solutions ─────────────── */

const PROBLEMS = [
  {
    problem: 'التشتت للمحاضرات والمواعيد',
    solution: 'مساحة الطالب الذكية',
    role: 'student',
    icon: 'student',
  },
  {
    problem: 'جبال الورق والتصحيح',
    solution: 'استوديو الأستاذ وبنك الأسئلة',
    role: 'teacher',
    icon: 'teacher',
  },
  {
    problem: 'تقارير متفرقة دون ربط',
    solution: 'لوحة الجودة والعمادة المباشرة',
    role: 'quality / dean',
    icon: 'quality',
  },
] as const;

export function ProductsUI() {
  return (
    <section
      className="w369-products"
      id="products"
      data-surface="ProductsUI"
      aria-labelledby="products-title"
    >
      <header className="w369-band-head">
        <div className="w369-band-stage">
          <p className="w369-band-kicker"><Glyph name="target" size={16} />المشكلات</p>
          <h2 className="w369-h2" id="products-title">
            ثلاث مشكلات،<br /><span className="w369-em">ثلاثة حلول</span>
          </h2>
          <p className="w369-body">
            كل مشكلة يومية في العمل الأكاديمي تقابلها مساحة واحدة تحلّها، وبياناتها
            تنتقل تلقائيًّا بين الأدوار.
          </p>
        </div>
      </header>
      <ul className="w369-prod-grid" data-stagger="">
        {PROBLEMS.map((p, i) => (
          <li key={p.solution}>
            <Link to={ROUTES.capabilities} className="w369-prod" data-track={p.role}>
            <span className="w369-prod-n">{String(i + 1).padStart(2, '0')}</span>
            <p className="w369-prod-problem">{p.problem}</p>
            <span className="w369-prod-arrow" aria-hidden="true">←</span>
            <h3 className="w369-h3">
              <Glyph name={p.icon} size={18} />{p.solution}
            </h3>
            <span className="w369-prod-role" dir="ltr">{p.role}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ── 2. TasteUI — the crimson display strip + the 20 stations ─────── */

export function TasteUI() {
  const [picked, setPicked] = useState(0);
  const station = STATIONS[picked] ?? STATIONS[0]!;
  return (
    <section
      className="w369-taste"
      id="levels"
      data-surface="TasteUI"
      aria-labelledby="taste-title"
    >
      <div className="w369-taste-inner">
        <p className="w369-taste-kicker">التجربة</p>
        <h2 className="w369-taste-title" id="taste-title">منصّة تعليمية تقنية مستقلّة</h2>
        <p className="w369-taste-lede">
          عشرون محطة إتقان حقيقية، أربع مراحل أكاديمية، ولكل محطة تعريف واضح لا
          يُقرأ إلا من الإتقان المسجَّل.
        </p>
        <div className="w369-taste-browser" role="group" aria-label="محطات الإتقان العشرون">
          <div className="w369-taste-read">
            <b className="w369-taste-name">{station.name}</b>
            <span>
              المحطة <bdi dir="ltr">{picked + 1} / {STATIONS.length}</bdi>
              {' · '}{station.phaseName}
            </span>
          </div>
          {PHASES.map((phase, phaseIndex) => (
            <ol key={phase} className="w369-taste-phase" aria-label={phase}>
              {STATIONS.filter((s) => s.phaseIndex === phaseIndex).map((s) => (
                <li key={s.index}>
                  <button
                    type="button"
                    className="w369-taste-station"
                    data-on={s.index === picked ? 'true' : 'false'}
                    aria-pressed={s.index === picked}
                    onClick={() => setPicked(s.index)}
                  >
                    <span className="w369-taste-idx">{s.index + 1}</span>{s.name}
                  </button>
                </li>
              ))}
            </ol>
          ))}
        </div>
        <Link to={ROUTES.authRegister} className="w369-taste-cta">سجّل الآن</Link>
      </div>
    </section>
  );
}

/* ── 3. CollectionUI — four tracks, demo workspaces, role doors ──── */

const TRACKS = [
  {
    id: 'student',
    title: 'الطالب',
    body: 'مقرّراتك، مسار إتقانك، وبحوثك في دفتر واحد منظّم.',
    icon: 'student',
    tone: 'sky',
  },
  {
    id: 'teacher',
    title: 'عضو الهيئة',
    body: 'صفّك كاملًا: من أنجز، ومن يحتاج متابعة، وأين الإتقان الحقيقي.',
    icon: 'teacher',
    tone: 'mint',
  },
  {
    id: 'quality',
    title: 'الجودة والعمادة',
    body: 'المؤشّرات والبرامج والاعتماد في لوحة مباشرة واحدة.',
    icon: 'quality',
    tone: 'yellow',
  },
  {
    id: 'admin',
    title: 'الإدارة والمالك',
    body: 'الصلاحيات والتقارير والمقرّرات من مساحة واحدة.',
    icon: 'admin',
    tone: 'sand',
  },
] as const;

export function CollectionUI() {
  return (
    <section
      className="w369-collection"
      id="roles"
      data-surface="CollectionUI"
      aria-labelledby="collection-title"
    >
      <header className="w369-band-head">
        <div className="w369-band-stage">
          <p className="w369-band-kicker"><Glyph name="users" size={16} />المجموعة</p>
          <h2 className="w369-h2" id="collection-title">
            أربعة مسارات،<br /><span className="w369-em">ودخولٌ لكل دور</span>
          </h2>
          <p className="w369-body">
            جرّب مساحة عمل أُلارا التجريبية من أي دور: البيانات اصطناعية بالكامل
            لأغراض العرض.
          </p>
        </div>
      </header>
      <ul className="w369-track-grid" data-stagger="">
        {TRACKS.map((t) => (
          <li key={t.id} className="w369-track" data-track={t.id} data-tone={t.tone}>
            <span className="w369-track-ico"><Glyph name={t.icon} size={22} /></span>
            <h3 className="w369-h3">{t.title}</h3>
            <p className="w369-body">{t.body}</p>
            <Link to={`/auth?role=${t.id}`} className="w369-track-demo">
              مساحة عمل أُلارا التجريبية
            </Link>
            <code className="w369-track-code" dir="ltr">/auth?role={t.id}</code>
          </li>
        ))}
      </ul>
      <p className="w369-collection-door">
        <Link to={ROUTES.auth} className="w369-link">
          الدخول إلى حسابك <Glyph name="arrowLeft" size={16} className="ui-glyph-nudge" />
        </Link>
      </p>
    </section>
  );
}

/* ── 4. RetailUI — the capabilities directory + the FAQ door ─────── */

const DIRECTORY = [
  { to: ROUTES.capabilities, label: 'القدرات', body: 'ما الذي تستطيعه أُلارا لكل دور.' },
  { to: ROUTES.colleges, label: 'الكليات', body: 'الدليل المؤسسي والبرامج المعتمدة.' },
  { to: '/exams', label: 'الاختبارات', body: 'الاختبارات الإلكترونية وسير الاعتماد.' },
  { to: '/legal/privacy', label: 'الخصوصية', body: 'كيف تُحفظ بياناتك ومن يراها.' },
  { to: '/legal/terms', label: 'الشروط', body: 'شروط الاستخدام وحدود المسؤولية.' },
  { to: '/legal/accessibility', label: 'الوصولية', body: 'التزامنا بالوصول للجميع.' },
] as const;

export function RetailUI() {
  return (
    <section
      className="w369-retail"
      id="capabilities"
      data-surface="RetailUI"
      aria-labelledby="retail-title"
    >
      <div className="w369-retail-grid">
        <header className="w369-retail-head">
          <h2 className="w369-h2" id="retail-title">القدرات</h2>
          <p className="w369-body">
            روابط المسارات القانونية والعلمية، ثم الأسئلة الشائعة قبل أن تبدأ.
          </p>
          <Link to={ROUTES.authRegister} className="w369-link">
            ابدأ الآن <Glyph name="arrowLeft" size={16} className="ui-glyph-nudge" />
          </Link>
          <a href="#faq" className="w369-link">الأسئلة الشائعة</a>
        </header>
        <ul className="w369-retail-list" aria-label="دليل القدرات">
          {DIRECTORY.map((d) => (
            <li key={d.to} className="w369-retail-item">
              <Link to={d.to} className="w369-retail-link">
                <b className="w369-retail-name">{d.label}</b>
                <span className="w369-retail-body">{d.body}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
