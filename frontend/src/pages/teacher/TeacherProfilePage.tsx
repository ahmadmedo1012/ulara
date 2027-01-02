/**
 * Teacher self-profile.
 *
 * Path: /teacher/profile
 * Restricted: TEACHER role.
 *
 * Sections (order matches PRD):
 *   1. Header (name, rank, faculty, verification badge)
 *   2. Workload summary KPIs
 *   3. Bio + contact + office hours (editable inline)
 *   4. Specialty & subject keywords
 *   5. Certifications & degree
 *   6. Publications & awards
 *   7. Courses currently teaching
 */
import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  GraduationCap, Award, BookOpen, Users2, MapPin, Clock,
  ShieldCheck, AlertCircle, Edit3, Save, X, FileText,
  ChevronLeft,
} from 'lucide-react';
import { Card, Badge, UserAvatar, FormField } from '../../components/primitives';
/* R359 (A3 · W2-c) — the sheet grammar joins the profile: the
 * workload strip re-keys onto the KpiBand and the major regions ride
 * framed SheetSections ([nn] index + Latin caption + Arabic title).
 * The counted Card subtitles move to the head rule's aside — the
 * pinned zero-case copy stays byte-exact. */
import { SheetSection, KpiBand } from '../../components/patterns';
import { ErrorState, EmptyState, Skeleton, CardSkeleton } from '../../components/primitives/States';
import { Icon } from '../../components/Icon';
import { PageGlyph } from '../../components/primitives/PageGlyph';
import { EmojiIcon } from '../../components/EmojiIcon';
import { useDiscardGuard } from '../../components/curriculum/AuthoringModal';
import {
  useMyTeacherProfile, useUpdateTeacherProfile, apiErrorMessage,
} from '../../hooks/useResources';
import { countAr } from '../../lib/format';
import { formatDate } from '../../utils/numbers';
import '../../styles/teacher/ds-core.css'; // R305 DS: §0 primitives + §E tax- composition
/* R342-09 — the [nn] section-index register (.w11-idx, inner.css §W11):
 * the same gutter grammar the done teacher pages speak, so the
 * profile's section heads read on the numeral axis. */
import '../../styles/landing/inner.css';
import { useTenantWords } from '../../hooks/useTenantWords';

const RANK_LABEL: Record<string, string> = {
  LECTURER: 'مُعيد / محاضر',
  ASSISTANT_PROFESSOR: 'أستاذ مساعد',
  ASSOCIATE_PROFESSOR: 'أستاذ مشارك',
  PROFESSOR: 'أستاذ',
};
const DEGREE_LABEL: Record<string, string> = {
  BACHELORS: 'بكالوريوس',
  MASTERS: 'ماجستير',
  PHD: 'دكتوراه',
};

export default function TeacherProfilePage() {
  const words = useTenantWords();
  const { data: profile, isPending, isError, error, refetch } = useMyTeacherProfile();
  const update = useUpdateTeacherProfile();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<{
    bio: string;
    officeLocation: string;
    officeHours: string;
    websiteUrl: string;
  } | null>(null);
  // Inline mutation feedback (audit 0-e P0-12): the previous saveEdit
  // awaited mutateAsync with no catch — API-down left the edit silently
  // stuck + an unhandled rejection.
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<number | null>(null);

  /* r157 / 6A9 — cancelEdit routes through the shared useDiscardGuard
   * (the same confirm the curriculum builders and both grading modals
   * use): the four inline fields are minutes of typing the old cancel
   * dropped silently. Dirty → confirm → «متابعة التحرير» keeps the
   * draft, «التخلّي عن التعديلات» discards it.
   *
   * HOOK ORDER: this block runs BEFORE the pending/error/no-profile
   * early returns below — a hook after an early return is the LabsPage
   * conditional-skip crash pattern (never skip a hook). */
  const dirty = editing
    && draft !== null
    && profile != null
    && (draft.bio !== (profile.bio ?? '')
      || draft.officeLocation !== (profile.officeLocation ?? '')
      || draft.officeHours !== (profile.officeHours ?? '')
      || draft.websiteUrl !== (profile.websiteUrl ?? ''));
  const discardDraft = useCallback(() => {
    setDraft(null);
    setSaveError(null);
    setEditing(false);
  }, []);
  const { requestClose: requestCancelEdit, guard: discardGuard } = useDiscardGuard({
    dirty,
    pending: update.isPending,
    onClose: discardDraft,
  });

  if (isPending) {
    /* R190 D-2: shape-matched to what lands — masthead + teacher card
     * + the workload stat strip + content cards (the generic
     * DetailSkeleton painted icon-card KPI tiles the strip replaced). */
    return (
      <div className="hr-scope">
      <div className="page page-profile" aria-busy="true" aria-live="polite">
        <div className="page-header">
          <div className="page-title-block">
            <Skeleton width="min(220px, 100%)" height={28} />
            <Skeleton width="min(420px, 100%)" height={12} />
          </div>
        </div>
        <Card>
          <div className="teacher-header">
            <Skeleton width={72} height={72} rounded="50%" />
            <div className="flex-col gap-2 flex-1">
              <Skeleton width="40%" height={20} />
              <Skeleton width="60%" height={12} />
            </div>
          </div>
        </Card>
        <div className="stat-strip">
          {[0, 1, 2].map((i) => (
            <div key={i} className="stat-cell" aria-hidden>
              <Skeleton width={70} height={11} />
              <div style={{ marginBlock: 'var(--sp-1)' }}>
                <Skeleton width={80} height={28} />
              </div>
              <Skeleton width={100} height={11} />
            </div>
          ))}
        </div>
        <CardSkeleton lines={4} />
        <CardSkeleton lines={3} />
      </div>
      </div>
    );
  }
  if (isError) {
    return (
      <div className="hr-scope">
      <div className="page">
        <header className="page-header">
          <PageGlyph icon={GraduationCap} />
          <div className="page-title-block">
            <h1 className="page-title">الملف الأكاديمي</h1>
          </div>
        </header>
        <ErrorState
          message="تعذَّر تحميل ملفك الأكاديمي"
          error={error}
          onRetry={() => refetch()}
        />
      </div>
      </div>
    );
  }
  if (!profile) {
    // Resolved, but the account has no teacher profile attached — an
    // honest distinct state (previously conflated with API errors).
    return (
      <div className="hr-scope">
      <div className="page">
        <header className="page-header">
          <PageGlyph icon={GraduationCap} />
          <div className="page-title-block">
            <h1 className="page-title">الملف الأكاديمي</h1>
          </div>
        </header>
        <Card>
          <EmptyState illustration="empty-list"
            icon={AlertCircle}
            title={words.provider ? 'لا يوجد ملف مدرّب مرتبط بهذا الحساب' : 'لا يوجد ملف أستاذ مرتبط بهذا الحساب'}
            /* r351 A2 (Q3): trimmed to the one action — the registrar is
             * the only one who can link the profile. */
            description="تواصل مع المسجل العام."
          />
        </Card>
      </div>
      </div>
    );
  }

  const startEdit = () => {
    setDraft({
      bio: profile.bio ?? '',
      officeLocation: profile.officeLocation ?? '',
      officeHours: profile.officeHours ?? '',
      websiteUrl: profile.websiteUrl ?? '',
    });
    setSaveError(null);
    setSavedAt(null);
    setEditing(true);
  };

  // r157 / 6A9 — cancelEdit IS requestCancelEdit (the discard guard
  // above); a clean form cancels directly, a dirty one confirms first.
  const cancelEdit = requestCancelEdit;

  const saveEdit = async () => {
    if (!draft) return;
    setSaveError(null);
    try {
      await update.mutateAsync({
        bio: draft.bio || null,
        officeLocation: draft.officeLocation || null,
        officeHours: draft.officeHours || null,
        websiteUrl: draft.websiteUrl || null,
      });
      setEditing(false);
      setDraft(null);
      setSavedAt(Date.now());
    } catch (err) {
      // Keep the edit open with the entered values; the Arabic error
      // renders inline so the teacher can retry without losing work.
      setSaveError(apiErrorMessage(err, 'تعذَّر حفظ تعديلات الملف. تحقّق من اتصالك ثم أعد المحاولة.'));
    }
  };

  return (
    <div className="hr-scope">
    <div className="page page-profile">
      <header className="page-header">
        <PageGlyph icon={GraduationCap} />
        <div className="page-title-block">
          <span className="hr-brow">{words.provider ? 'المدرّب' : 'عضو هيئة التدريس'}</span>
          <h1 className="page-title">الملف الأكاديمي</h1>
          {/* r351 A2 (Q3): subtitle trimmed to the audience fact (who sees
              it); the keep-it-updated advice retired. */}
          <p className="page-subtitle keep-phone">{words.provider ? 'يظهر لإدارة المركز ومكتب الجودة والمتدرّبين.' : 'يظهر للمسجل العام ومكتب الجودة والطلاب.'}</p>
        </div>
        {!editing ? (
          /* R305 → R342-09: the surface's one primary action rides the
           * accent register (the D8 family law — the ONE ember action
           * per view, the same seat the daily-work pages' create/edit
           * verbs hold), keeping the .hr-cta emphasis cap. */
          <button type="button" className="btn accent hr-cta" onClick={startEdit}>
            <Icon icon={Edit3} size={16} /> تعديل البيانات الشخصية
          </button>
        ) : (
          <div className="flex gap-2">
            <button type="button" className="btn ghost" onClick={cancelEdit} disabled={update.isPending}>
              <Icon icon={X} size={16} /> إلغاء
            </button>
            <button type="button" className="btn accent hr-cta" onClick={() => void saveEdit()} disabled={update.isPending}>
              <Icon icon={Save} size={16} /> {update.isPending ? 'جارٍ الحفظ…' : 'حفظ'}
            </button>
          </div>
        )}
      </header>

      {/* Save feedback — success confirms, failure names the action + retry */}
      {(saveError || savedAt !== null) && (
        <div
          className={`form-feedback${saveError ? ' fail' : ' ok'}`}
          role={saveError ? 'alert' : 'status'}
        >
          <Icon icon={saveError ? AlertCircle : ShieldCheck} size={16} />
          <span className="flex-1">
            {saveError ?? 'تمّ حفظ تعديلات ملفك الأكاديمي.'}
          </span>
          {saveError && (
            <button type="button" className="btn ghost sm" onClick={() => void saveEdit()} disabled={update.isPending}>
              <Icon icon={Save} size={16} /> إعادة المحاولة
            </button>
          )}
        </div>
      )}

      {/* Header: avatar + name + rank + verification — R359: the
          [01] IDENTITY frame. */}
      <SheetSection title="البطاقة الأكاديمية">
        <div className="teacher-header">
          <UserAvatar
            initials={profile.avatarInitials ?? `${profile.firstName?.[0] ?? profile.name?.[0] ?? ''}${profile.lastName?.[0] ?? ''}`}
            color={profile.avatarColor ?? undefined}
            /* R342-09 rung hygiene: 72 → 75 — the initials land on the
             * 30px type rung (72×0.4 = 28.8 ≈ 29 was off every rung). */
            size={75}
          />
          <div className="flex-1">
            <p className="teacher-name">
              {words.title}{profile.name}
              {profile.verifiedAt && (
                <span className="teacher-verified" title={`موثَّق منذ ${formatDate(profile.verifiedAt)}`}>
                  <Icon icon={ShieldCheck} size={16} /> موثَّق
                </span>
              )}
            </p>
            <div className="teacher-meta">
              <Badge color="brand">{words.provider ? 'مدرّب' : RANK_LABEL[profile.rank] ?? profile.rank}</Badge>
              <span>{profile.specialty}</span>
              {!words.provider && profile.department && (
                <>
                  <span>·</span>
                  <span>{profile.department}</span>
                </>
              )}
              {profile.faculty && (
                <>
                  <span>·</span>
                  <span>{profile.faculty}</span>
                </>
              )}
            </div>
            <div className="teacher-contact font-mono text-xxs">
              {/* email is a Latin run inside an RTL line — isolate it so
                  punctuation never reorders */}
              <bdi>{profile.email}</bdi>
            </div>
          </div>
        </div>
      </SheetSection>

      {/* Workload — R359: the typographic KpiBand (mono numerals +
       * count-in); the degree renders verbatim (a string datum, not a
       * count — no count-in on a word). */}
      <KpiBand
        items={[
          {
            label: words.provider ? 'الدورات هذه الدفعة' : 'المقرّرات هذا الفصل',
            value: profile.workload.courseCount,
            delta: words.provider ? undefined : countAr(profile.workload.totalCredits, ['وحدة معتمدة واحدة', 'وحدتان معتمدتان', 'وحدات معتمدة', 'وحدة معتمدة']),
          },
          {
            label: 'إجمالي التسجيلات',
            value: profile.workload.totalEnrolled,
          },
          {
            label: 'الدرجة العلمية',
            value: DEGREE_LABEL[profile.degreeLevel] ?? profile.degreeLevel,
            delta: countAr(profile.yearsExperience, ['سنة خبرة واحدة', 'سنتا خبرة', 'سنوات خبرة', 'سنة خبرة']),
          },
        ]}
      />

      {/* Bio + contact (editable) — R359: [02] BIO. */}
      <SheetSection title="الملف المهني">
        {editing && draft ? (
          /* r152c (A2): the four edit-mode controls were placeholder-ONLY
             — no accessible name at all. FormField gives each a real
             (visually matching) label. */
          <FormField label="نبذة" id="teacher-bio-field">
            <textarea
              className="input"
              rows={5}
              placeholder="اكتب نبذة عن خبرتك الأكاديمية والبحثية وأهم اهتماماتك العلمية…"
              value={draft.bio}
              onChange={(e) => setDraft({ ...draft, bio: e.target.value })}
            />
          </FormField>
        ) : profile.bio ? (
          <p className="profile-bio">{profile.bio}</p>
        ) : (
          /* r351 A2 (Q3): trimmed — the edit button sits in the header. */
          <div className="text-sm text-muted">لم تُضف نبذة بعد.</div>
        )}
      </SheetSection>

      <div className="grid-2">
        <SheetSection><h3 className="profile-subhead">المكتب وساعات العمل</h3>
          {editing && draft ? (
            <div className="flex-col gap-2">
              <FormField label="موقع المكتب" id="teacher-office-location-field">
                <input
                  className="input"
                  placeholder={words.provider ? 'مثال: مبنى المركز - مكتب 305' : 'مثال: مبنى الكلّيّة - مكتب 305'}
                  value={draft.officeLocation}
                  onChange={(e) => setDraft({ ...draft, officeLocation: e.target.value })}
                />
              </FormField>
              <FormField label="ساعات العمل" id="teacher-office-hours-field">
                <input
                  className="input"
                  placeholder="مثال: الأحد والثلاثاء 10-12"
                  value={draft.officeHours}
                  onChange={(e) => setDraft({ ...draft, officeHours: e.target.value })}
                />
              </FormField>
            </div>
          ) : (
            <div className="flex-col gap-2">
              {profile.officeLocation ? (
                <div className="kv-row">
                  <Icon icon={MapPin} size={16} className="text-subtle" />
                  <span>{profile.officeLocation}</span>
                </div>
              ) : (
                <div className="text-xs text-muted">لم يُحدد موقع المكتب.</div>
              )}
              {profile.officeHours ? (
                <div className="kv-row">
                  <Icon icon={Clock} size={16} className="text-subtle" />
                  <span>{profile.officeHours}</span>
                </div>
              ) : (
                <div className="text-xs text-muted">لم تُحدَّد ساعات العمل.</div>
              )}
            </div>
          )}
        </SheetSection>

        <SheetSection><h3 className="profile-subhead">الموقع الإلكتروني</h3>
          {editing && draft ? (
            <FormField
              label="الموقع الإلكتروني"
              id="teacher-website-field"
              /* r416: the backend's updateProfileSchema runs the URL
                 through isSanctionedMediaUrl — a bare domain (no https://)
                 answers 400 with a wire message the Arabic error mapper
                 drops, leaving «تحقّق من اتصالك» on a validation error.
                 The MaterialFormModal twin guards the same contract
                 client-side; the hint teaches the shape up front. */
              hint="أدخل رابطاً كاملاً يبدأ بـ https:// — مثال: https://example.com/profile"
            >
              <input
                className="input"
                dir="ltr"
                placeholder="https://example.com/profile"
                value={draft.websiteUrl}
                onChange={(e) => setDraft({ ...draft, websiteUrl: e.target.value })}
              />
            </FormField>
          ) : profile.websiteUrl ? (
            <a href={profile.websiteUrl} target="_blank" rel="noreferrer noopener" className="font-mono text-xs" dir="ltr">
              {profile.websiteUrl}
            </a>
          ) : (
            <div className="text-xs text-muted">لم يُضف موقع شخصي.</div>
          )}
        </SheetSection>
      </div>

      {/* Subject keywords + degree summary */}
      <div className="grid-2">
        <SheetSection><h3 className="profile-subhead">مجالات الاهتمام البحثي</h3>
          {profile.subjectKeywords.length === 0 ? (
            <div className="text-sm text-muted">لم تُسجَّل مجالات بحثية بعد.</div>
          ) : (
            <div className="flex flex-wrap gap-2">
              {profile.subjectKeywords.map((kw) => <Badge key={kw}>{kw}</Badge>)}
            </div>
          )}
        </SheetSection>
        <SheetSection
          title="السجل العلمي"
          /* r157 / 6A9 — countAr grammar: «3 شهادات» (the old
           * `${n} شهادة` template broke at 0 and 2); the zero case
           * names the reality like the body copy does. */
          aside={(
            <span className="sg-label">
              {profile.certifications.length + profile.publications.length + profile.awards.length === 0
                ? 'سجل فارغ'
                : countAr(profile.certifications.length + profile.publications.length + profile.awards.length,
                    ['قيد واحد', 'قيشان', 'قيود', 'قيدًا'])}
            </span>
          )}
        >
          {profile.certifications.length === 0 ? (
            <div className="text-sm text-muted">لم تُضف شهادات.</div>
          ) : (
            <div className="flex-col gap-2">
              {profile.certifications.map((c, i) => (
                <div key={i} className="cert-row">
                  <Icon icon={GraduationCap} size={16} style={{ color: 'var(--accent-ink)' }} />
                  <div className="flex-1">
                    <div className="cert-row-title">{c.title}</div>
                    <div className="text-xxs text-subtle">{c.issuer} · <bdi>{c.year}</bdi></div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </SheetSection>
      </div>

      {/* Publications & awards — R359: [07] PUBLICATIONS. */}
      <SheetSection><h3 className="profile-subhead">المنشورات العلمية</h3>
        {profile.publications.length === 0 ? (
          <EmptyState illustration="empty-research"
            icon={FileText}
            title="لم تُضف منشورات بعد"
            /* r351 A2 (Q3): trimmed to the honest manager fact — this
             * card has no add affordance by design. */
            description="تُدار من قِبَل المسجل العام."
          />
        ) : (
          <div className="flex-col gap-2">
            {profile.publications.map((p, i) => (
              <div key={i} className="publication-row">
                <bdi className="font-mono text-xxs text-subtle">{p.year}</bdi>
                <div className="flex-1">
                  <div className="cert-row-title">{p.title}</div>
                  {p.venue && <div className="text-xxs text-subtle">{p.venue}</div>}
                </div>
                {p.url && (
                  <a href={p.url} target="_blank" rel="noreferrer noopener" className="btn ghost sm">
                    عرض <Icon icon={ChevronLeft} size={16} />
                  </a>
                )}
              </div>
            ))}
          </div>
        )}
      </SheetSection>

      <SheetSection><h3 className="profile-subhead">التكريمات والجوائز</h3>
        {profile.awards.length === 0 ? (
          /* r351 A2 (Q3): the managed-by note retired — the publications
             * card directly above already states the registrar manages
             * these sections. */
          <EmptyState illustration="achievement"
            icon={Award}
            title="لم تُضف جوائز بعد"
            description=""
          />
        ) : (
          <div className="flex-col gap-2">
            {profile.awards.map((a, i) => (
              <div key={i} className="cert-row">
                <Icon icon={Award} size={16} style={{ color: 'var(--gold-ink)' }} />
                <div className="flex-1">
                  <div className="cert-row-title">{a.title}</div>
                  <div className="text-xxs text-subtle">
                    {a.issuer ? `${a.issuer} · ` : ''}<bdi>{a.year}</bdi>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </SheetSection>

      {/* Courses currently teaching — R359: [09] CURRENT COURSES. */}
      <SheetSection
        title={words.provider ? 'الدورات الحالية' : 'المقرّرات الحالية'}
        aside={(
          <span className="sg-label">
            {countAr(profile.courses.length, [words.provider ? 'دورة واحدة هذه الدفعة' : 'مقرّر واحد هذا الفصل', words.provider ? 'دورتان هذه الدفعة' : 'مقرّران هذا الفصل', words.provider ? 'دورات هذه الدفعة' : 'مقرّرات هذا الفصل', words.provider ? 'دورة هذه الدفعة' : 'مقرّراً هذا الفصل'])}
          </span>
        )}
      >
        {profile.courses.length === 0 ? (
          /* r351 A2 (Q3): empty-state prose retired — the title states
             * the assignment fact. */
          <EmptyState illustration="empty-courses"
            icon={BookOpen}
            title={words.provider ? 'لم تُسند إليك أي دورة بعد' : 'لم يُسند إليك أي مقرّر بعد'}
            description=""
          />
        ) : (
          /* r241 (Superlist): the current courses are a LIST — one row
              per offering with the tinted icon well, code·term kicker,
              honest counts, and the deep-dive one tap away. */
          <div className="tq-rows" role="group">
            {profile.courses.map((c) => (
              <CourseRow key={c.offeringId} course={c} />
            ))}
          </div>
        )}
      </SheetSection>

      {/* r157 / 6A9 — the discard-confirm for cancelEdit (portal-mounted). */}
      {discardGuard}
    </div>
    </div>
  );
}

/** r241 (Superlist): one teaching assignment = one row — tinted icon
 * well, code·term kicker, course name, enrolled + credits inline, and
 * the deep-dive chevron trailing. */
function CourseRow({ course: c }: {
  course: {
    offeringId: string; code: string; term: string; name: string;
    iconEmoji?: string | null; themeColor?: string | null;
    enrolled: number; credits: number;
  };
}) {
  const words = useTenantWords();
  return (
    <Link
      to={`/teacher/intelligence/${c.offeringId}`}
      className="tq-row"
      style={{ ['--tq-accent' as never]: c.themeColor ?? 'var(--accent)' }}
    >
      <span className="tq-row-icon">
        <EmojiIcon emoji={c.iconEmoji ?? '📚'} size={22} />
      </span>
      <span className="tq-row-body">
        <span className="tq-row-kicker"><bdi>{c.code}</bdi> · {c.term}</span>
        <span className="tq-row-title" title={c.name}>{c.name}</span>
        <span className="tq-row-meta">
          <span><Icon icon={Users2} size={16} /> {countAr(c.enrolled, [words.provider ? 'متدرّب واحد' : 'طالب واحد', words.provider ? 'متدرّبان' : 'طالبان', words.provider ? 'متدرّبين' : 'طلاب', words.provider ? 'متدرّباً' : 'طالباً'])}</span>
          {!words.provider && <span>{countAr(c.credits, ['وحدة واحدة', 'وحدتان', 'وحدات', 'وحدة'])}</span>}
        </span>
      </span>
      <Icon icon={ChevronLeft} size={16} className="tq-row-chevron" />
    </Link>
  );
}
