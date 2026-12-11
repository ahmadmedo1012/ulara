/**
 * GET /admin/unit-capabilities query boolean — `?includeSubtree=false`
 * must NOT widen the listing. The previous `z.coerce.boolean()` turned
 * every non-empty string (including 'false') into true, so a caller
 * asking for one unit's grants silently received every descendant
 * unit's grants too. The schema now parses strictly via
 * `z.stringbool()` and fails closed (catch → false) on junk — the
 * PUSH_ENABLED ruling from env.ts, applied to the query layer.
 * DB-free: the exported schema is the route's own validate() input.
 */
import { describe, expect, it } from 'vitest';
import { unitCapabilitiesListQuerySchema } from '../../src/http/routes/r352-unit-capabilities.routes.js';

const parse = (query: Record<string, string>) => unitCapabilitiesListQuerySchema.parse(query);

describe('unitCapabilitiesListQuerySchema includeSubtree', () => {
  it("parses the string 'false' as false — never widens the listing", () => {
    expect(parse({ includeSubtree: 'false' }).includeSubtree).toBe(false);
  });

  it("parses the string 'true' as true", () => {
    expect(parse({ includeSubtree: 'true' }).includeSubtree).toBe(true);
  });

  it('defaults to false when the parameter is absent', () => {
    expect(parse({}).includeSubtree).toBe(false);
  });

  it('fails closed (false) on junk spellings instead of coercing truthy', () => {
    expect(parse({ includeSubtree: 'yes-please' }).includeSubtree).toBe(false);
    expect(parse({ includeSubtree: '2' }).includeSubtree).toBe(false);
  });

  it('keeps the sibling fields intact (unitId/userId/pagination defaults)', () => {
    const out = parse({ unitId: 'unit1', includeSubtree: 'false' });
    expect(out.unitId).toBe('unit1');
    expect(out.userId).toBeUndefined();
    expect(out.page).toBe(1);
    expect(out.limit).toBe(20);
  });
});
