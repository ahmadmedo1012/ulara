/**
 * AppFlowDemo — /app: a phone mockup that plays a REAL student flow.
 *
 * Rebuilt in pure HTML/CSS (never captured video, never a screenshot):
 * the dashboard hands off to a course whose progress fills, then the
 * lesson completes and a grade notification arrives — the same three
 * beats the product actually plays, looped while the demo is on
 * screen (IO-gated, tab-aware, RM = the static dashboard frame).
 * Data mirrors the public preview fixtures and is marked «بيانات
 * تجريبية».
 */
import { useLifeGate } from './life/hooks';
/* r420 A6: the demo's sheet rides the component — landing.css
   (which @imports landing/life.css, home of every .w2-flow rule)
   loads only via WorldLanding, so a DIRECT /app navigation
   rendered the phone unstyled: screens stacked as flat text and
   the KPI/row values glued into their Arabic labels (measured:
   «المعدل3.42الحضور4المقررات87٪»). Importing life.css here
   (deduped by Vite where landing already carries it) seats the
   phone frame + grid/flex separation on every mount. */
import '../../../styles/landing/life.css';

export default function AppFlowDemo() {
  const gate = useLifeGate<HTMLDivElement>(0.5);

  return (
    <div className="w2-flow" ref={gate}>
      <div className="w2-flow-phone" aria-hidden="true">
        <div className="w2-flow-screen" data-beat="dashboard">
          <b className="w2-flow-name">أحمد الزاوي</b>
          <span className="w2-flow-sub">الفصل 2026S · كلية الهندسة</span>
          <div className="w2-flow-kpis">
            <span><b>3.42</b>المعدّل</span>
            <span><b>87٪</b>الحضور</span>
            <span><b>4</b>المقررات</span>
          </div>
          <div className="w2-flow-row"><i data-dot="ok" /><div><b>مقدمة في الخوارزميات</b><span>09:00 · قاعة A2</span></div></div>
          <div className="w2-flow-row"><i data-dot="next" /><div><b>قواعد البيانات المتقدمة</b><span>11:00 · قاعة B1</span></div></div>
        </div>
        <div className="w2-flow-screen" data-beat="course">
          <b className="w2-flow-name">مقدمة في الخوارزميات</b>
          <span className="w2-flow-sub">تقدّمك في المقرر</span>
          <div className="w2-flow-progress"><i data-life-demo="flow-fill" /></div>
          <div className="w2-flow-row"><i data-num="✓" /><div><b>الفرز بالقسمة: Quicksort</b><span>51 دقيقة</span></div></div>
          <div className="w2-flow-row" data-current="true"><i data-num="3" /><div><b>البرمجة الطماعية: Greedy</b><span>38 دقيقة</span></div></div>
        </div>
        <div className="w2-flow-toast">
          <span className="w2-flow-toast-dot" />
          <span>اكتملت المحاضرة — تقدّمك 62٪</span>
        </div>
      </div>
      <p className="w2-flow-note">
        عرض حيّ لتيار الطالب الحقيقي: اللوحة ← المقرر ← اكتمال المحاضرة. بيانات تجريبية من بيئة
        العرض المعزولة، ويتوقف العرض عند مغادرة المشهد أو تقليل الحركة.
      </p>
    </div>
  );
}
