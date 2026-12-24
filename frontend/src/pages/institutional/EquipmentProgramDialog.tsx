import { useEffect, useState } from 'react';
import { InstFormDialog, type InstField } from './scaffold';
import { useEquipmentProgramOptions } from '../../hooks/institutional/queries';
import { useAuthStore } from '../../stores/auth.store';
import { TablePaginationFooter } from '../admin/TablePaginationFooter';
import type { Equipment, Program } from '../../lib/institutional/types';

export type EquipmentProgramTarget = { equipment: Equipment; mode: 'link' | 'unlink' };

function programFields(hint: string): InstField[] {
  return [
    { kind: 'search', name: 'programSearch', label: 'البحث عن برنامج', placeholder: 'ابحث بالاسم أو الرمز…', maxLength: 120 },
    { kind: 'select', name: 'programId', label: 'البرنامج', required: true, options: [], hint },
  ];
}
const LINK_FIELDS = programFields('الربط يوثّق أن هذا الجهاز يخدم البرنامج المحدد (معايير التدريب العملي).');
const UNLINK_FIELDS = programFields('يفصل الجهاز عن البرنامج المحدد. اختر البرنامج الذي تعرفه مربوطًا (الخادم يرفض غير المربوط).');
const PROGRAM_UNIT: [string, string, string, string] = ['برنامج واحد', 'برنامجان', 'برامج', 'برنامجًا'];

type ProgramWindow = { term: string; page: number; lastMeta?: { total: number; totalPages: number } };
const FIRST_PAGE: ProgramWindow = { term: '', page: 1 };

export function EquipmentProgramDialog({ scope, target, busy, onClose, onSave }: {
  scope: string | null;
  target: EquipmentProgramTarget | undefined;
  busy: boolean;
  onClose: () => void;
  onSave: (target: EquipmentProgramTarget, programId: string) => Promise<string | void>;
}) {
  const open = target !== undefined && scope !== null;
  const [search, setSearch] = useState('');
  const [current, setWindow] = useState(FIRST_PAGE);
  const [selection, setSelection] = useState<Program>();
  const optionsQuery = useEquipmentProgramOptions(current.page, current.term, open);
  const debouncing = search !== current.term;
  const pending = debouncing || optionsQuery.isPending || optionsQuery.isPlaceholderData;
  const matches = pending || optionsQuery.isError ? [] : optionsQuery.data?.data ?? [];
  const choices = selection && !matches.some(({ id }) => id === selection.id) ? [selection, ...matches] : matches;
  const paging = debouncing ? undefined : (optionsQuery.isPlaceholderData ? undefined : optionsQuery.data?.meta) ?? current.lastMeta;

  useEffect(() => {
    if (!open || !debouncing) return;
    const timer = window.setTimeout(() => setWindow({ term: search, page: 1 }), 250);
    return () => window.clearTimeout(timer);
  }, [open, search, debouncing]);

  const close = () => {
    setSearch('');
    setWindow(FIRST_PAGE);
    setSelection(undefined);
    onClose();
  };
  const unlink = target?.mode === 'unlink';
  const action = unlink ? 'فصل' : 'ربط';
  return (
    <InstFormDialog
      open={open}
      title={`${action} «${target?.equipment.nameAr ?? ''}» ${unlink ? 'عن برنامج' : 'ببرنامج'}`}
      fields={unlink ? UNLINK_FIELDS : LINK_FIELDS}
      submitLabel={action}
      busy={busy}
      selectOverrides={{ programId: {
        options: choices.map((program) => ({ value: program.id, label: program.code ? `${program.nameAr} (${program.code})` : program.nameAr })),
        status: <>
          {pending && <p className="inst-hint" role="status">جارٍ تحميل قائمة البرامج…</p>}
          {!pending && optionsQuery.isError && (
            <div role="alert" className="inst-filters">
              <p className="inst-hint">تعذَّر تحميل قائمة البرامج.</p>
              <button type="button" className="btn ghost sm" onClick={() => { void optionsQuery.refetch({ cancelRefetch: false }); }}>إعادة المحاولة</button>
            </div>
          )}
          {!pending && !optionsQuery.isError && matches.length === 0 && <p className="inst-hint" role="status">لا برامج في نتائج البحث.</p>}
          {paging && paging.totalPages > 1 && (
            <TablePaginationFooter
              page={current.page}
              totalPages={paging.totalPages}
              total={paging.total}
              unit={PROGRAM_UNIT}
              onPage={(page) => setWindow({ ...current, page, lastMeta: paging })}
            />
          )}
        </>,
      } }}
      onFieldChange={(name, value) => {
        if (name === 'programSearch') setSearch(String(value).trim());
        if (name === 'programId') setSelection(choices.find(({ id }) => id === value));
      }}
      onCancel={close}
      onSubmit={async ({ programId }) => {
        if (!target || !selection || selection.id !== programId || useAuthStore.getState().currentInstitution?.id !== scope) {
          return 'اختر برنامجًا من مؤسستك الحالية.';
        }
        const error = await onSave(target, selection.id);
        if (!error) close();
        return error;
      }}
    />
  );
}
