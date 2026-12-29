import { describe, expect, it } from 'vitest';
import { mayReadRegister } from '../../src/lib/institutional/registerRead';
import { visibleModules } from '../../src/components/institutional/modules';

const CAP = 'RESEARCH_PROJECTS_MANAGE';
const me = (role: string, membershipRole: string | null, capabilities: string[] = [], roleDefaults: string[] = []) =>
  ({ role, membershipRole, capabilities, roleDefaults });

describe('register sections follow the server read guard', () => {
  it('opens to owners, admins, quality and explicit holders only', () => {
    expect(mayReadRegister(me('OWNER', null), CAP)).toBe(true);
    expect(mayReadRegister(me('ADMIN', 'ADMIN'), CAP)).toBe(true);
    expect(mayReadRegister(me('QUALITY', 'QUALITY'), CAP)).toBe(true);
    // Lowered by the membership: the account role's defaults do not count.
    expect(mayReadRegister(me('ADMIN', 'TEACHER', [CAP], [CAP]), CAP)).toBe(false);
    expect(mayReadRegister(me('QUALITY', 'STUDENT'), CAP)).toBe(false);
    expect(mayReadRegister(me('ADMIN', 'TEACHER', [CAP], []), CAP)).toBe(true);
    expect(mayReadRegister(me('TEACHER', 'TEACHER', [CAP], []), CAP)).toBe(true);
  });

  it('hides research from a caller the server would refuse', () => {
    const shown = (mayRead: boolean) =>
      visibleModules({ kind: null } as never, { has: () => false, mayRead: () => mayRead })
        .some((m) => m.to === '/institution/research');
    expect(shown(false)).toBe(false);
    expect(shown(true)).toBe(true);
  });
});
