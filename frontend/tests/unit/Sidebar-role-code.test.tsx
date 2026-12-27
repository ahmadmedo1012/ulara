/** The sidebar footer's role code is small enough to vanish inside the pixel
 *  check's 0.2% tolerance at 1024, so its presence is asserted here. */
import { describe, expect, it, afterEach, vi } from 'vitest';
import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Sidebar } from '../../src/components/layout/Sidebar';
import { useAuthStore } from '../../src/stores/auth.store';

const me = vi.hoisted(() => ({ data: undefined as unknown }));
vi.mock('../../src/hooks/useAuth', () => ({
  useMe: () => me,
  useLogout: () => ({ mutate: vi.fn(), isPending: false }),
}));

describe('sidebar role code', () => {
  afterEach(() => { me.data = undefined; useAuthStore.setState({ user: null }); });

  it.each([
    ['STUDENT', null, 'STU'],
    ['TEACHER', null, 'FAC'],
    ['TEACHER', 'DEPARTMENT_HEAD', 'DPT'],
    ['TEACHER', 'DEAN', 'DEA'],
    ['TEACHER', 'ASSOCIATE_DEAN', 'DEA'],
    ['ADMIN', null, 'ADM'],
    ['QUALITY', null, 'QUA'],
    ['OWNER', null, 'OWN'],
  ])('%s %s shows %s once', (role, position, code) => {
    me.data = { role, teacherProfile: position ? { position } : null };
    useAuthStore.setState({
      user: { id: 'u', email: 'u@zu.edu.ly', firstName: 'أ', lastName: 'ب', role: role as 'OWNER' },
      isHydrated: true,
    });
    const { container } = render(<MemoryRouter><Sidebar /></MemoryRouter>);
    const codes = container.ownerDocument.querySelectorAll('.sidebar-role-code');
    expect(Array.from(codes, node => node.textContent)).toEqual([code]);
  });
});
