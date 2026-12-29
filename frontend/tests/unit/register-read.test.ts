import { describe, expect, it } from 'vitest';
import { mayReadRegister, registerShown } from '../../src/lib/institutional/registerRead';
import { registerFor, visibleModules } from '../../src/components/institutional/modules';

const CAP = 'RESEARCH_PROJECTS_MANAGE';
const me = (role: string, membershipRole: string | null, capabilities: string[] = []) =>
  ({ role, membershipRole, capabilities });

describe('register sections follow the server read guard', () => {
  it('opens to owners, admins, quality and explicit holders only', () => {
    expect(mayReadRegister(me('OWNER', null), CAP)).toBe(true);
    expect(mayReadRegister(me('ADMIN', 'ADMIN'), CAP)).toBe(true);
    expect(mayReadRegister(me('QUALITY', 'QUALITY'), CAP)).toBe(true);
    expect(mayReadRegister(me('ADMIN', 'TEACHER'), CAP)).toBe(false);
    expect(mayReadRegister(me('QUALITY', 'STUDENT'), CAP)).toBe(false);
    expect(mayReadRegister(me('TEACHER', 'TEACHER', [CAP]), CAP)).toBe(true);
  });

  it('hides research from a caller the server would refuse', () => {
    const shown = (mayRead: boolean) =>
      visibleModules({ kind: null } as never, { has: () => false, mayRead: () => mayRead })
        .some((m) => m.to === '/institution/research');
    expect(shown(false)).toBe(false);
    expect(shown(true)).toBe(true);
  });
});

describe('register sections before and after permissions load', () => {
  it('stay hidden while loading and guard record URLs too', () => {
    expect(registerShown({}, CAP)).toBe(false);
    expect(registerShown({ isError: true }, CAP)).toBe(true);
    expect(registerShown({ data: { mayRead: () => true } }, CAP)).toBe(true);
    expect(registerFor('/institution/research/abc')).toBe(CAP);
    expect(registerFor('/institution/programs')).toBeUndefined();
  });
});
