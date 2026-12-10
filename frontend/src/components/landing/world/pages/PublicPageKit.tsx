/**
 * PublicPageKit — r404 W4 · the public pages family's shared
 * instruments. Imported from the owning page components (LegalSheet,
 * PublicPages) — never from main.tsx.
 *
 *   SheetToc            — the sticky table of contents with scroll-spy
 *                         (help + the legal family); built from the
 *                         sheet's own named h2 seats, never a second
 *                         copy of the headings.
 *   FaqSearch           — the help page's client-side search: filters
 *                         the nine answers, highlights matches, and
 *                         never changes what the DOM says (the FAQPage
 *                         JSON-LD reads the same textContent).
 *   RegisterRequestForm — the contact page's register-request
 *                         instrument: floating labels + inline
 *                         validation motion, and ONE honest door —
 *                         نموذج إنشاء الحساب is the channel, stated
 *                         plainly; nothing is invented and nothing is
 *                         sent (there is no other channel to send to).
 *
 * Motion: the LIFE springs only (token-fed CSS); the TOC spy and the
 * form notes are transform/opacity. Reduced motion: the tokens zero
 * the durations and the sheet's RM block pins the transforms.
 */
import { cloneElement, isValidElement, useEffect, useMemo, useState, type ReactElement, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Glyph } from '../../../icons';
import { arDigits } from '../preview/preview-data';
/* ── SheetToc ──────────────────────────────────────────────────────── */

/** The seat id the TOC indexes: every named section is a
 * `.p369-article-head`/`.lg-bar` h2 with an id (the ScrollSpine's
 * same contract). Read once on mount from the DOM — one source of
 * truth, no heading copy to drift. */
export function SheetToc({ title = 'في هذه الصفحة' }: { title?: string }) {
  const [items, setItems] = useState<ReadonlyArray<{ id: string; label: string }>>([]);
  const [active, setActive] = useState<string | null>(null);

  useEffect(() => {
    const heads = Array.from(document.querySelectorAll<HTMLElement>('.r4-toc-scope h2[id]'));
    const list = heads
      .map((h) => ({ id: h.id, label: h.textContent?.replace(/\s+/g, ' ').trim() ?? '' }))
      .filter((h) => h.id && h.label);
    setItems(list);
    if (list.length === 0) return undefined;

    /* Scroll-spy: the first seat whose top passed the reading line —
     * one passive scroll listener, rAF-throttled; IntersectionObserver
     * cannot express "the section I am inside" for short seats. */
    let raf = 0;
    const spy = () => {
      raf = 0;
      const line = 120;
      let current = list[0]?.id ?? null;
      for (const h of list) {
        const el = document.getElementById(h.id);
        if (!el) continue;
        if (el.getBoundingClientRect().top <= line) current = h.id;
      }
      setActive(current);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(spy);
    };
    spy();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  if (items.length === 0) return null;
  return (
    <nav className="r4-toc" aria-label={title}>
      <p className="r4-toc-title">
        <Glyph name="menu" size={14} />
        {title}
      </p>
      <ul>
        {items.map((it) => (
          <li key={it.id}>
            <a href={`#${it.id}`} aria-current={active === it.id ? 'true' : undefined}>
              {it.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/* ── the two-column sheet frame the TOC rides in ──────────────────── */

/** The legal/help sheet's reading frame: the body column + the sticky
 * TOC aside (≥1100px; below it the aside simply does not render). */
export function SheetFrame({ toc, children }: { toc: ReactNode; children: ReactNode }) {
  return (
    <div className="r4-sheet-grid">
      <div className="r4-sheet-body r4-toc-scope">{children}</div>
      {toc}
    </div>
  );
}

/* ── FaqSearch ─────────────────────────────────────────────────────── */

/** Wrap every matched substring of a text node in a highlight span,
 * recursing through elements — textContent is PRESERVED (the JSON-LD
 * effect reads it), so nothing can drift between what a visitor sees
 * and what a crawler reads. */
function highlight(node: ReactNode, query: string, keyBase: string): ReactNode {
  if (!query) return node;
  const lower = query.toLowerCase();
  if (typeof node === 'string') {
    const hay = node.toLowerCase();
    const at = hay.indexOf(lower);
    if (at === -1) return node;
    const parts: ReactNode[] = [
      node.slice(0, at),
      <mark className="r4-mark" key={`${keyBase}-m`}>{node.slice(at, at + query.length)}</mark>,
      node.slice(at + query.length),
    ];
    return parts;
  }
  if (Array.isArray(node)) {
    return node.map((child, i) => highlight(child, query, `${keyBase}-${i}`));
  }
  if (isValidElement(node) && node.props.children !== undefined) {
    const el = node as ReactElement<{ children?: ReactNode }>;
    return cloneElement(el, { children: highlight(el.props.children, query, `${keyBase}-c`) });
  }
  return node;
}

/** The plain text of an answer node (for the match test). */
function plainText(node: ReactNode): string {
  if (typeof node === 'string') return node;
  if (Array.isArray(node)) return node.map(plainText).join('');
  if (typeof node === 'object' && node !== null && 'props' in node) {
    const props = (node as { props?: { children?: ReactNode } }).props;
    return plainText(props?.children);
  }
  return '';
}

export interface FaqEntry {
  q: string;
  a: ReactNode;
}

/** Does one FAQ entry match the query (question OR answer text)? */
export function faqMatches(entry: FaqEntry, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return (
    entry.q.toLowerCase().includes(q) || plainText(entry.a).toLowerCase().includes(q)
  );
}

/**
 * FaqSearch — the help sheet's search field + live count. The PAGE owns
 * the query state (it renders the highlighted answers); this field
 * only reports it. Non-matching items are hidden by the page's map
 * (item.hidden), so the DOM keeps every h2 and the structured data
 * keeps every answer.
 */
export function FaqSearch({
  query,
  onQuery,
  itemsCount,
  hits,
}: {
  query: string;
  onQuery: (q: string) => void;
  itemsCount: number;
  hits: number;
}) {
  const trimmed = query.trim();
  return (
    <div className="r4-faq-search">
      <div className="r4-faq-field">
        <span className="r4-faq-glyph" aria-hidden="true">
          <Glyph name="search" size={16} />
        </span>
        <input
          type="search"
          className="r4-faq-input"
          value={query}
          onChange={(e) => onQuery(e.target.value)}
          placeholder="ابحث في الأسئلة التسعة…"
          aria-label="ابحث في الأسئلة الشائعة"
        />
        {query && (
          <button type="button" className="r4-faq-clear" onClick={() => onQuery('')} aria-label="مسح البحث">
            <Glyph name="close" size={13} />
          </button>
        )}
      </div>
      <span className="r4-faq-count" role="status">
        {trimmed
          ? `${arDigits(hits)} من ${arDigits(itemsCount)}`
          : `${arDigits(itemsCount)} أسئلة`}
      </span>
      {trimmed && hits === 0 && (
        <p className="r4-faq-empty" role="status">
          لا سؤال مطابق بين الأسئلة التسعة — جرّب كلمة أقصر، أو اسأل عبر{' '}
          <Link to="/contact" className="lg-link">قناة التواصل</Link>.
        </p>
      )}
    </div>
  );
}

/** The highlighted answer renderer the page uses for `.p369-faq-a`. */
export function withHighlight(node: ReactNode, query: string, keyBase: string): ReactNode {
  return highlight(node, query.trim(), keyBase);
}

/* ── the contact register-request instrument ──────────────────────── */

type FieldKey = 'name' | 'email' | 'role' | 'note';

const ROLE_OPTIONS = ['طالب', 'أستاذ', 'إدارة مؤسسة', 'أخصائي جودة', 'مالك منصّة'] as const;

interface FieldSpec {
  key: FieldKey;
  label: string;
  type: 'text' | 'email';
  textarea?: boolean;
  required: boolean;
  validate: (v: string) => string | null; // null = valid, string = the honest note
}

const FIELDS: ReadonlyArray<FieldSpec> = [
  {
    key: 'name',
    label: 'الاسم الكامل',
    type: 'text',
    required: true,
    validate: (v) => (v.trim().length >= 3 ? null : 'الاسم قصير — ثلاثة أحرف على الأقل.'),
  },
  {
    key: 'email',
    label: 'البريد الإلكتروني',
    type: 'email',
    required: true,
    validate: (v) => (/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) ? null : 'بريد غير مكتمل — تحقّق من الصيغة.'),
  },
  {
    key: 'role',
    label: 'صفتك في المنصّة',
    type: 'text',
    required: true,
    validate: (v) => ((ROLE_OPTIONS as readonly string[]).includes(v) ? null : 'اختر صفة من الخمسة.'),
  },
  {
    key: 'note',
    label: 'ملاحظة (اختياري)',
    type: 'text',
    textarea: true,
    required: false,
    validate: (v) => (v.length <= 500 ? null : 'الملاحظة أطول من ٥٠٠ حرف.'),
  },
];

/**
 * RegisterRequestForm — the honest contact instrument. It does NOT
 * invent a channel: it prepares the visitor's request with real
 * inline validation, then opens the ONE channel that exists —
 * نموذج إنشاء الحساب الجامعي (/auth/register). No submission, no
 * fake success: the prepared state says exactly that.
 */
export function RegisterRequestForm() {
  const [values, setValues] = useState<Record<FieldKey, string>>({ name: '', email: '', role: '', note: '' });
  const [touched, setTouched] = useState<Partial<Record<FieldKey, boolean>>>({});
  const [prepared, setPrepared] = useState(false);

  const state = useMemo(() => {
    const notes: Partial<Record<FieldKey, string | null>> = {};
    for (const f of FIELDS) notes[f.key] = values[f.key] ? f.validate(values[f.key]) : f.required && touched[f.key] ? 'هذا الحقل مطلوب.' : null;
    return notes;
  }, [values, touched]);

  const allValid = FIELDS.every((f) => (f.required ? values[f.key].trim() && !state[f.key] : !state[f.key]));

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setTouched({ name: true, email: true, role: true, note: true });
    if (allValid) setPrepared(true);
  };

  return (
    <form className="r4-form" data-prepared={prepared ? 'true' : 'false'} onSubmit={submit} noValidate>
      {!prepared && (
        <div className="r4-form-fields">
          {FIELDS.map((f) => (
            <div className="r4-field" key={f.key} data-state={state[f.key] ? 'invalid' : values[f.key] && !state[f.key] ? 'valid' : undefined}>
              {f.textarea ? (
                <textarea
                  id={`r4-${f.key}`}
                  className="r4-textarea"
                  placeholder=" "
                  rows={3}
                  value={values[f.key]}
                  onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))}
                  onBlur={() => setTouched((t) => ({ ...t, [f.key]: true }))}
                  aria-invalid={state[f.key] ? true : undefined}
                  aria-describedby={state[f.key] ? `r4-${f.key}-note` : undefined}
                />
              ) : f.key === 'role' ? (
                <select
                  id="r4-role"
                  className="r4-input"
                  value={values.role}
                  onChange={(e) => { setValues((v) => ({ ...v, role: e.target.value })); setTouched((t) => ({ ...t, role: true })); }}
                  aria-invalid={state.role ? true : undefined}
                  aria-describedby={state.role ? 'r4-role-note' : undefined}
                >
                  <option value="" disabled hidden />
                  {ROLE_OPTIONS.map((r) => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>
              ) : (
                <input
                  id={`r4-${f.key}`}
                  className="r4-input"
                  type={f.type}
                  placeholder=" "
                  value={values[f.key]}
                  onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))}
                  onBlur={() => setTouched((t) => ({ ...t, [f.key]: true }))}
                  aria-invalid={state[f.key] ? true : undefined}
                  aria-describedby={state[f.key] ? `r4-${f.key}-note` : undefined}
                />
              )}
              <label className="r4-label" htmlFor={`r4-${f.key}`}>{f.label}</label>
              <p className="r4-note" id={`r4-${f.key}-note`} data-show={state[f.key] ? 'true' : 'false'} data-tone={state[f.key] ? 'error' : 'ok'}>
                {state[f.key] ? <Glyph name="warning" size={13} /> : values[f.key] ? <Glyph name="check" size={13} /> : null}
                {state[f.key] ?? (values[f.key] ? 'سليم.' : '')}
              </p>
            </div>
          ))}
          <div className="r4-form-actions">
            <button type="submit" className="w369-btn w369-btn-primary">جهّز الطلب</button>
            <p className="r4-form-note">لا يُرسَل شيء من هنا — القناة الوحيدة اليوم هي نموذج إنشاء الحساب، والتجهيز يجعله أسرع.</p>
          </div>
        </div>
      )}
      {prepared && (
        <div className="r4-prepared" role="status">
          <p className="r4-form-note" style={{ margin: 0 }}>
            طلبك جاهز — هاتان البيانات التي ستطلبها القناة:
          </p>
          <ul className="r4-prepared-summary">
            <li>الاسم: {values.name}</li>
            <li>البريد: <bdi dir="ltr">{values.email}</bdi></li>
            <li>الصفة: {values.role}</li>
            {values.note && <li>الملاحظة: {values.note}</li>}
          </ul>
          <div className="r4-form-actions">
            <Link to="/auth/register" className="w369-btn w369-btn-primary">أكمل في نموذج إنشاء الحساب</Link>
            <button type="button" className="w369-btn w369-btn-ghost" onClick={() => setPrepared(false)}>عدّل البيانات</button>
          </div>
        </div>
      )}
    </form>
  );
}
