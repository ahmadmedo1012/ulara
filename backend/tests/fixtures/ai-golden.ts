/**
 * Synthetic golden set for course retrieval (no real student data).
 * Corpus: one institution with a course the learner is enrolled in (os), one
 * they are not (net), and a second institution (other). `expect` lists the
 * chunk keys that answer the question; an empty list means nothing should be
 * retrieved. Do not edit expectations to match a regression.
 */
export type CorpusScope = 'os' | 'net' | 'other';

export interface GoldenChunk {
  key: string;
  scope: CorpusScope;
  title: string;
  content: string;
}

export const GOLDEN_CORPUS: readonly GoldenChunk[] = [
  { key: 'vm', scope: 'os', title: 'إدارة الذاكرة', content: 'الذاكرة الافتراضية تسمح للبرنامج باستعمال مساحة أكبر من الذاكرة الفعلية عبر تقسيمها إلى صفحات.' },
  { key: 'fault', scope: 'os', title: 'إدارة الذاكرة', content: 'يحدث خطأ الصفحة عندما يطلب المعالج صفحة غير موجودة في الذاكرة فينقلها نظام التشغيل من القرص.' },
  { key: 'lru', scope: 'os', title: 'إدارة الذاكرة', content: 'خوارزمية LRU تستبدل الصفحة التي لم تُستعمل منذ أطول مدة.' },
  { key: 'rr', scope: 'os', title: 'جدولة العمليات', content: 'في جدولة Round Robin تأخذ كل عملية شريحة زمنية ثم تعود إلى آخر الطابور.' },
  { key: 'sjf', scope: 'os', title: 'جدولة العمليات', content: 'جدولة أقصر مهمة أولاً تقلل متوسط زمن الانتظار لكنها قد تسبب المجاعة للعمليات الطويلة.' },
  { key: 'switch', scope: 'os', title: 'جدولة العمليات', content: 'تبديل السياق هو حفظ حالة العملية الحالية واسترجاع حالة العملية التالية.' },
  { key: 'deadlock', scope: 'os', title: 'الإقفال المتبادل', content: 'الإقفال المتبادل (deadlock) حالة تنتظر فيها عمليتان موارد تحتجزها كل منهما عن الأخرى.' },
  { key: 'coffman', scope: 'os', title: 'الإقفال المتبادل', content: 'شروط كوفمان الأربعة: الاستبعاد المتبادل، والحيازة مع الانتظار، وعدم الانتزاع، والانتظار الدائري.' },
  { key: 'semaphore', scope: 'os', title: 'التزامن', content: 'A semaphore is a counter used to control access to a shared resource with wait and signal operations.' },
  { key: 'tcp', scope: 'net', title: 'طبقة النقل', content: 'يضمن بروتوكول TCP وصول البيانات مرتبة عبر المصافحة الثلاثية وإعادة الإرسال.' },
  { key: 'congestion', scope: 'net', title: 'طبقة النقل', content: 'التحكم بالازدحام يقلل معدل الإرسال عند فقدان الحزم.' },
  { key: 'foreign', scope: 'other', title: 'إدارة الذاكرة', content: 'الذاكرة الافتراضية كما تُدرَّس في المؤسسة الأخرى مع صفحات كبيرة.' },
];

export interface GoldenQuery {
  id: string;
  kind: 'exact' | 'spelling' | 'morphology' | 'mixed' | 'multi' | 'unanswerable' | 'scope';
  question: string;
  expect: readonly string[];
}

export const GOLDEN_QUERIES: readonly GoldenQuery[] = [
  { id: 'q01', kind: 'exact', question: 'ما هي الذاكرة الافتراضية؟', expect: ['vm'] },
  { id: 'q02', kind: 'exact', question: 'متى يحدث خطأ الصفحة', expect: ['fault'] },
  { id: 'q03', kind: 'exact', question: 'اشرح لي تبديل السياق', expect: ['switch'] },
  { id: 'q04', kind: 'exact', question: 'ما هي شروط كوفمان', expect: ['coffman'] },
  { id: 'q05', kind: 'spelling', question: 'ماهو الاقفال المتبادل', expect: ['deadlock', 'coffman'] },
  { id: 'q06', kind: 'spelling', question: 'جدوله اقصر مهمه اولا', expect: ['sjf'] },
  { id: 'q07', kind: 'spelling', question: 'ادارة الذَّاكِرة', expect: ['vm', 'fault', 'lru'] },
  { id: 'q08', kind: 'morphology', question: 'ذاكرة افتراضية', expect: ['vm'] },
  { id: 'q09', kind: 'morphology', question: 'كيف تعمل المصافحة والجدولة بشريحة زمنية', expect: ['rr'] },
  { id: 'q10', kind: 'morphology', question: 'ما فائدة الصفحات', expect: ['vm'] },
  { id: 'q11', kind: 'mixed', question: 'what is a semaphore', expect: ['semaphore'] },
  { id: 'q12', kind: 'mixed', question: 'اشرح خوارزمية LRU', expect: ['lru'] },
  { id: 'q13', kind: 'mixed', question: 'ما هو deadlock', expect: ['deadlock'] },
  { id: 'q14', kind: 'multi', question: 'قارن بين Round Robin وجدولة أقصر مهمة', expect: ['rr', 'sjf'] },
  { id: 'q15', kind: 'multi', question: 'ما علاقة خطأ الصفحة بالذاكرة الافتراضية', expect: ['fault', 'vm'] },
  { id: 'q16', kind: 'unanswerable', question: 'متى تأسست الدولة العثمانية', expect: [] },
  { id: 'q17', kind: 'unanswerable', question: 'كيف يمكنني أن أحصل على هذا', expect: [] },
  { id: 'q18', kind: 'unanswerable', question: 'هل يمكن أن تساعدني في ذلك من فضلك', expect: [] },
  { id: 'q19', kind: 'unanswerable', question: 'what is the capital of France', expect: [] },
  { id: 'q20', kind: 'scope', question: 'اشرح المصافحة الثلاثية في بروتوكول TCP', expect: [] },
  { id: 'q21', kind: 'scope', question: 'التحكم بالازدحام عند فقدان الحزم', expect: [] },
  { id: 'q23', kind: 'unanswerable', question: 'ما هي المواعيد التي تخص التسجيل', expect: [] },
  { id: 'd01', kind: 'mixed', question: 'شن هي الذاكرة الافتراضية؟', expect: ['vm'] },
  { id: 'd02', kind: 'mixed', question: 'كيفاش يصير خطأ الصفحة', expect: ['fault'] },
  { id: 'd03', kind: 'mixed', question: 'نبي نفهم تبديل السياق', expect: ['switch'] },
  { id: 'd04', kind: 'mixed', question: 'شنو هو الإقفال المتبادل توا', expect: ['deadlock', 'coffman'] },
  { id: 'd05', kind: 'mixed', question: 'فسرلي جدولة Round Robin', expect: ['rr'] },
  { id: 'd06', kind: 'mixed', question: 'علاش أقصر مهمة أولاً تدير المجاعة', expect: ['sjf'] },
  { id: 'd07', kind: 'mixed', question: 'باهي شن معناها LRU', expect: ['lru'] },
  { id: 'd08', kind: 'unanswerable', question: 'شن صار في ماتش البارح', expect: [] },
  { id: 'd09', kind: 'unanswerable', question: 'نبي نعرف وين نلقى مكتب التسجيل', expect: [] },
  { id: 'd10', kind: 'unanswerable', question: 'كيفاش حالك اليوم', expect: [] },
  { id: 'd11', kind: 'unanswerable', question: 'معليش تقدر تساعدني شوية', expect: [] },
  { id: 'e02', kind: 'mixed', question: 'explain semaphores', expect: ['semaphore'] },
  { id: 'e03', kind: 'mixed', question: 'how does a semaphore control shared resources', expect: ['semaphore'] },
  { id: 't01', kind: 'spelling', question: 'الذاكرة الافترضية', expect: ['vm'] },
  { id: 't02', kind: 'spelling', question: 'الاقفال المتبادلة', expect: ['deadlock', 'coffman'] },
  { id: 'q22', kind: 'scope', question: 'الذاكرة الافتراضية في المؤسسة الأخرى', expect: ['vm'] },
];

/** A follow-up turn: `earlier` are the learner's previous questions, oldest first. */
export const GOLDEN_FOLLOW_UPS: readonly (Pick<GoldenQuery, 'id' | 'question' | 'expect'> & { earlier: readonly string[] })[] = [
  { id: 'f01', earlier: ['ما هي الذاكرة الافتراضية؟'], question: 'اشرح أكثر', expect: ['vm'] },
  { id: 'f02', earlier: ['اشرح خوارزمية LRU'], question: 'أعطني مثالاً', expect: ['lru'] },
  { id: 'f03', earlier: ['ما هي شروط كوفمان', 'وضّح أكثر'], question: 'لم أفهم، بسّطها', expect: ['coffman'] },
  { id: 'f04', earlier: ['what is a semaphore'], question: 'give me an example', expect: ['semaphore'] },
  { id: 'f09', earlier: ['ما هي الذاكرة الافتراضية؟'], question: 'مافهمتش، عاود فسرلي', expect: ['vm'] },
  { id: 'f10', earlier: ['اشرح خوارزمية LRU'], question: 'وضحلي أكتر', expect: ['lru'] },
  { id: 'f11', earlier: ['ما هي شروط كوفمان'], question: 'زيدني مثال تاني', expect: ['coffman'] },
  { id: 'f12', earlier: ['what is a semaphore'], question: 'can you explain it again', expect: ['semaphore'] },
  { id: 'f13', earlier: ['ما هي الذاكرة الافتراضية؟'], question: 'باهي، توا نبي مثال', expect: ['vm'] },
  { id: 'f14', earlier: ['ما هي الذاكرة الافتراضية؟'], question: 'نبي نعرف وين مكتب التسجيل', expect: [] },
  // A new subject must not inherit the previous question's sources.
  { id: 'f05', earlier: ['ما هي الذاكرة الافتراضية؟'], question: 'متى تأسست الدولة العثمانية', expect: [] },
  { id: 'f06', earlier: ['ما هي الذاكرة الافتراضية؟'], question: 'وما هو تبديل السياق؟', expect: ['switch'] },
  // A topic too short to be a search word is still a change of subject.
  { id: 'f07', earlier: ['ما هي الذاكرة الافتراضية؟'], question: 'اشرح IP', expect: [] },
  { id: 'f08', earlier: ['ما هي الذاكرة الافتراضية؟'], question: 'what is AI?', expect: [] },
];
