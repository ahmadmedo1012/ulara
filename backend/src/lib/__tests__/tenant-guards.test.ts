/**
 * r393 B1 — tenant-integrity guards (lib/tenant-guards.ts).
 *
 * The R352 model uses plain foreign keys, so these helpers are the ONLY
 * proof that a request-supplied FK belongs to the caller's institution.
 * Pinned here, DB-free (prisma mocked): a foreign or missing record is
 * refused with the SAME 404 shape (never leaking cross-tenant
 * existence), operational/compatibility rules, the polymorphic evidence
 * owner whitelist, the governance key parser, and the grant-authority
 * belt (OWNER passes; others must be covered by their scope).
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

const m = vi.hoisted(() => {
  const model = () => ({ findUnique: vi.fn() });
  return {
    organizationalUnit: model(),
    institutionalPerson: model(),
    program: model(),
    learnerProfile: model(),
    facility: model(),
    equipment: model(),
    course: model(),
    externalAccreditation: model(),
    correctiveActionPlan: model(),
    internalSelfAssessment: model(),
    regulatoryInspection: model(),
    operationalLicense: model(),
    covers: vi.fn(),
  };
});

vi.mock('../../db.js', () => ({ prisma: m }));
vi.mock('../permissions.js', () => ({ callerAuthorityCoversUnit: m.covers }));

import {
  assertActorMayGrantCapability,
  assertCourseInInstitution,
  assertEquipmentInInstitution,
  assertEvidenceOwnerInInstitution,
  assertFacilityInInstitution,
  assertFacilityUnitCompatible,
  assertLearnerInInstitution,
  assertOrgUnitInInstitution,
  assertPersonInInstitution,
  assertProgramInInstitution,
  governanceKeyInstitution,
  isEvidenceOwnerType,
} from '../tenant-guards.js';

const INST = 'inst-A';
const OTHER = 'inst-B';

beforeEach(() => {
  vi.clearAllMocks();
});

type SimpleCase = [string, (id: string, inst: string) => Promise<void>, { findUnique: ReturnType<typeof vi.fn> }];
const simple: SimpleCase[] = [
  ['org unit', assertOrgUnitInInstitution, m.organizationalUnit],
  ['person', assertPersonInInstitution, m.institutionalPerson],
  ['program', assertProgramInInstitution, m.program],
  ['learner', assertLearnerInInstitution, m.learnerProfile],
  ['equipment', assertEquipmentInInstitution, m.equipment],
  ['course', assertCourseInInstitution, m.course],
];

describe.each(simple)('assert %s in institution', (_name, fn, model) => {
  it('passes for the caller institution', async () => {
    model.findUnique.mockResolvedValue({ institutionId: INST });
    await expect(fn('x1', INST)).resolves.toBeUndefined();
  });

  it('refuses a foreign record with the same 404 as a missing one (no existence leak)', async () => {
    model.findUnique.mockResolvedValue({ institutionId: OTHER });
    const foreign = await fn('x1', INST).catch((e: unknown) => e);
    model.findUnique.mockResolvedValue(null);
    const missing = await fn('x1', INST).catch((e: unknown) => e);
    expect(foreign).toMatchObject({ status: 404, code: 'NOT_FOUND' });
    expect(missing).toMatchObject({ status: 404, code: 'NOT_FOUND' });
    expect((foreign as Error).message).toBe((missing as Error).message);
  });
});

describe('assertFacilityInInstitution', () => {
  it('refuses a foreign facility with 404', async () => {
    m.facility.findUnique.mockResolvedValue({ institutionId: OTHER, status: 'ACTIVE' });
    await expect(assertFacilityInInstitution('f1', INST)).rejects.toMatchObject({ status: 404 });
  });

  it('ignores status unless requireOperational is set', async () => {
    m.facility.findUnique.mockResolvedValue({ institutionId: INST, status: 'RETIRED' });
    await expect(assertFacilityInInstitution('f1', INST)).resolves.toBeUndefined();
  });

  it('refuses a non-ACTIVE facility with 409 when operational is required', async () => {
    m.facility.findUnique.mockResolvedValue({ institutionId: INST, status: 'RETIRED' });
    await expect(
      assertFacilityInInstitution('f1', INST, { requireOperational: true }),
    ).rejects.toMatchObject({ status: 409, code: 'FACILITY_NOT_OPERATIONAL' });
  });

  it('accepts an ACTIVE facility when operational is required', async () => {
    m.facility.findUnique.mockResolvedValue({ institutionId: INST, status: 'ACTIVE' });
    await expect(
      assertFacilityInInstitution('f1', INST, { requireOperational: true }),
    ).resolves.toBeUndefined();
  });
});

describe('assertFacilityUnitCompatible', () => {
  it('404s when the facility does not exist', async () => {
    m.facility.findUnique.mockResolvedValue(null);
    await expect(assertFacilityUnitCompatible('f1', 'u1')).rejects.toMatchObject({ status: 404 });
  });

  it('passes when the facility has no org-unit home', async () => {
    m.facility.findUnique.mockResolvedValue({ orgUnitId: null });
    await expect(assertFacilityUnitCompatible('f1', 'u1')).resolves.toBeUndefined();
    expect(m.organizationalUnit.findUnique).not.toHaveBeenCalled();
  });

  it('passes when the facility home is the unit itself', async () => {
    m.facility.findUnique.mockResolvedValue({ orgUnitId: 'u1' });
    await expect(assertFacilityUnitCompatible('f1', 'u1')).resolves.toBeUndefined();
  });

  it('passes when the facility home is an ancestor of the unit', async () => {
    m.facility.findUnique.mockResolvedValue({ orgUnitId: 'root' });
    const parents: Record<string, string | null> = { leaf: 'mid', mid: 'root', root: null };
    m.organizationalUnit.findUnique.mockImplementation(async ({ where }: { where: { id: string } }) => ({
      parentId: parents[where.id] ?? null,
    }));
    await expect(assertFacilityUnitCompatible('f1', 'leaf')).resolves.toBeUndefined();
  });

  it('refuses with 400 when the facility home is not on the unit ancestry', async () => {
    m.facility.findUnique.mockResolvedValue({ orgUnitId: 'elsewhere' });
    const parents: Record<string, string | null> = { leaf: 'mid', mid: 'root', root: null };
    m.organizationalUnit.findUnique.mockImplementation(async ({ where }: { where: { id: string } }) => ({
      parentId: parents[where.id] ?? null,
    }));
    await expect(assertFacilityUnitCompatible('f1', 'leaf')).rejects.toMatchObject({
      status: 400,
      code: 'EQUIPMENT_FACILITY_UNIT_MISMATCH',
    });
  });

  it('terminates on a cyclic ancestry instead of looping forever', async () => {
    m.facility.findUnique.mockResolvedValue({ orgUnitId: 'elsewhere' });
    m.organizationalUnit.findUnique.mockResolvedValue({ parentId: 'loop' });
    await expect(assertFacilityUnitCompatible('f1', 'loop')).rejects.toMatchObject({ status: 400 });
    expect(m.organizationalUnit.findUnique.mock.calls.length).toBeLessThanOrEqual(65);
  });
});

describe('evidence owner whitelist', () => {
  it('isEvidenceOwnerType accepts exactly the five tables', () => {
    for (const t of [
      'ExternalAccreditation',
      'CorrectiveActionPlan',
      'InternalSelfAssessment',
      'RegulatoryInspection',
      'OperationalLicense',
    ]) {
      expect(isEvidenceOwnerType(t)).toBe(true);
    }
    expect(isEvidenceOwnerType('User')).toBe(false);
    expect(isEvidenceOwnerType('externalaccreditation')).toBe(false);
    expect(isEvidenceOwnerType('')).toBe(false);
  });

  it('refuses an unsupported owner type with 400 before touching the DB', async () => {
    await expect(assertEvidenceOwnerInInstitution('User', 'u1', INST)).rejects.toMatchObject({
      status: 400,
      code: 'EVIDENCE_OWNER_TYPE_INVALID',
    });
    expect(m.externalAccreditation.findUnique).not.toHaveBeenCalled();
  });

  it.each([
    ['ExternalAccreditation', m.externalAccreditation, { institutionId: INST }, { institutionId: OTHER }],
    ['InternalSelfAssessment', m.internalSelfAssessment, { institutionId: INST }, { institutionId: OTHER }],
    ['RegulatoryInspection', m.regulatoryInspection, { institutionId: INST }, { institutionId: OTHER }],
    ['OperationalLicense', m.operationalLicense, { institutionId: INST }, { institutionId: OTHER }],
    [
      'CorrectiveActionPlan',
      m.correctiveActionPlan,
      { finding: { institutionId: INST } },
      { finding: { institutionId: OTHER } },
    ],
  ])('%s: passes in-tenant, 404s cross-tenant and missing', async (type, model, ok, foreign) => {
    model.findUnique.mockResolvedValue(ok);
    await expect(assertEvidenceOwnerInInstitution(type, 'o1', INST)).resolves.toBeUndefined();
    model.findUnique.mockResolvedValue(foreign);
    await expect(assertEvidenceOwnerInInstitution(type, 'o1', INST)).rejects.toMatchObject({ status: 404 });
    model.findUnique.mockResolvedValue(null);
    await expect(assertEvidenceOwnerInInstitution(type, 'o1', INST)).rejects.toMatchObject({ status: 404 });
  });
});

describe('governanceKeyInstitution', () => {
  it('extracts the institution id from a governance key', () => {
    expect(governanceKeyInstitution('governance/inst-A/7b1c.pdf')).toBe('inst-A');
  });

  it.each([
    'uploads/inst-A/file.pdf',
    'governance/inst-A/sub/file.pdf',
    'governance//file.pdf',
    'governance/inst-A/',
    'governance/inst-A/..%2Ffile',
    '../governance/inst-A/file.pdf',
    '',
  ])('refuses %j', (key) => {
    expect(governanceKeyInstitution(key)).toBeNull();
  });
});

describe('assertActorMayGrantCapability', () => {
  it('lets OWNER pass without consulting the scope', async () => {
    await expect(
      assertActorMayGrantCapability('a1', 'OWNER', INST, 'QUALITY_VIEW' as never, null),
    ).resolves.toBeUndefined();
    expect(m.covers).not.toHaveBeenCalled();
  });

  it('lets a non-owner pass only when the authority covers the target unit', async () => {
    m.covers.mockResolvedValue(true);
    await expect(
      assertActorMayGrantCapability('a1', 'ADMIN', INST, 'QUALITY_VIEW' as never, 'u1'),
    ).resolves.toBeUndefined();
    expect(m.covers).toHaveBeenCalledWith('a1', 'ADMIN', INST, 'QUALITY_VIEW', 'u1');
  });

  it('refuses with 403 GRANT_EXCEEDS_AUTHORITY when the scope is not covered', async () => {
    m.covers.mockResolvedValue(false);
    await expect(
      assertActorMayGrantCapability('a1', 'ADMIN', INST, 'QUALITY_VIEW' as never, 'u1'),
    ).rejects.toMatchObject({ status: 403, code: 'GRANT_EXCEEDS_AUTHORITY' });
  });
});
