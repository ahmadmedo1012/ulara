/** r425 FS2 — the assistant sidebar: conversation title search +
 * the honest no-results empty (ChatGPT-class list hygiene). */
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { AiSidebar } from '../../src/components/ai/AiSidebar';

const CONVS = [
  { id: 'c1', title: 'خطة مراجعة قواعد البيانات', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
  { id: 'c2', title: 'سؤال عن الشبكات', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
] as never[];

function renderSidebar() {
  return render(
    <AiSidebar
      conversations={CONVS}
      isPending={false}
      isError={false}
      refetch={vi.fn()}
      deleteError={null}
      deletePending={false}
      confirmDeleteId={null}
      busy={false}
      suggestions={[]}
      showSuggestions={false}
      onOpen={vi.fn()}
      onNew={vi.fn()}
      onAskDelete={vi.fn()}
      onDelete={vi.fn()}
      onSuggestion={vi.fn()}
    />,
  );
}

describe('r425 FS2 — conversation search', () => {
  it('filters by title as the student types', () => {
    renderSidebar();
    const input = screen.getByLabelText('ابحث في محادثاتك');
    expect(screen.getByText('خطة مراجعة قواعد البيانات')).toBeInTheDocument();
    expect(screen.getByText('سؤال عن الشبكات')).toBeInTheDocument();
    fireEvent.change(input, { target: { value: 'قواعد' } });
    expect(screen.getByText('خطة مراجعة قواعد البيانات')).toBeInTheDocument();
    expect(screen.queryByText('سؤال عن الشبكات')).not.toBeInTheDocument();
  });

  it('a query with no matches shows the honest empty-filter cell', () => {
    renderSidebar();
    fireEvent.change(screen.getByLabelText('ابحث في محادثاتك'), { target: { value: 'لا يوجد هذا' } });
    expect(screen.getByText('لا نتائج مطابقة')).toBeInTheDocument();
  });
});
