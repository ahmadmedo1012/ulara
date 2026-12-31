/** P22 rename: the sidebar control, and the PATCH it sends. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { AiSidebar } from '../../src/components/ai/AiSidebar';
import { renameAiConversation } from '../../src/hooks/resources/ai';
import { api } from '../../src/lib/api';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const noop = () => undefined;
function sidebar(onRename: (id: string, title: string) => Promise<void>) {
  render(
    <AiSidebar
      conversations={[{ id: 'c1', title: 'القديم', createdAt: new Date().toISOString() }]}
      isPending={false} isError={false} refetch={noop} deleteError={null} deletePending={false}
      confirmDeleteId={null} busy={false} suggestions={[]} showSuggestions={false}
      onOpen={noop} onNew={noop} onAskDelete={noop} onDelete={noop} onSuggestion={noop}
      onRename={onRename}
    />,
  );
  fireEvent.click(screen.getByRole('button', { name: 'إعادة تسمية: القديم' }));
  return screen.getByRole('textbox', { name: 'عنوان المحادثة' });
}

describe('conversation rename', () => {
  it('sends the trimmed title, closes, and returns focus to the pencil', async () => {
    const onRename = vi.fn(async () => undefined);
    const box = sidebar(onRename);
    expect(box).toHaveValue('القديم');
    expect(box).toHaveAttribute('maxlength', '120');
    fireEvent.change(box, { target: { value: '  الجديد  ' } });
    fireEvent.click(screen.getByRole('button', { name: 'حفظ' }));
    await waitFor(() => expect(screen.queryByRole('textbox', { name: 'عنوان المحادثة' })).toBeNull());
    expect(onRename).toHaveBeenCalledWith('c1', 'الجديد');
    expect(screen.getByRole('button', { name: 'إعادة تسمية: القديم' })).toHaveFocus();
  });

  it('keeps the draft and shows the server message when refused', async () => {
    const box = sidebar(async () => {
      throw { response: { data: { error: { message: 'المحادثة غير موجودة' } } } };
    });
    fireEvent.change(box, { target: { value: 'آخر' } });
    fireEvent.click(screen.getByRole('button', { name: 'حفظ' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('المحادثة غير موجودة');
    expect(box).toHaveValue('آخر');
  });

  it('cannot save a blank title; Escape cancels without a request', () => {
    const onRename = vi.fn(async () => undefined);
    const box = sidebar(onRename);
    fireEvent.change(box, { target: { value: '   ' } });
    expect(screen.getByRole('button', { name: 'حفظ' })).toBeDisabled();
    fireEvent.keyDown(box, { key: 'Escape' });
    expect(screen.queryByRole('textbox', { name: 'عنوان المحادثة' })).toBeNull();
    expect(onRename).not.toHaveBeenCalled();
  });

  it('PATCHes the conversation with { title }', async () => {
    const patch = vi.spyOn(api, 'patch').mockResolvedValue({ data: { data: { id: 'c1', title: 'ج' } } });
    await expect(renameAiConversation('c1', 'ج')).resolves.toMatchObject({ title: 'ج' });
    expect(patch).toHaveBeenCalledWith('/ai/conversations/c1', { title: 'ج' });
  });
});
