/** r397 MT-B7 — engraved vessel and construction grid, fixed seed 20261206. */
import { MARK_STAR, MARK_STAR_PATH, MARK_VESSEL_PATH } from '../../../brand/mark';
import { EditorialPlate } from './EditorialPlate';

export const EDITORIAL_BRAND_SEED = 20261206;

export function EditorialBrandPlate({ title }: { title?: string } = {}): JSX.Element {
  const paths = [
    ...Array.from({ length: 9 }, (_, i) => `M${64 + i * 34} 28V232`),
    ...Array.from({ length: 6 }, (_, i) => `M32 ${36 + i * 36}H368`),
    'M64 220H336', 'M76 228H324',
  ];
  return (
    <EditorialPlate seed={EDITORIAL_BRAND_SEED + 3} title={title} paths={paths}>
      <g transform="translate(144 44) scale(1.75)">
        <path d={MARK_VESSEL_PATH} fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
        <path d={MARK_STAR_PATH} transform={`translate(${MARK_STAR.x} ${MARK_STAR.y}) rotate(${MARK_STAR.rotate}) scale(.55)`} className="ink-seal" fill="none" strokeWidth={MARK_STAR.stroke / 2} />
      </g>
    </EditorialPlate>
  );
}

export default EditorialBrandPlate;
