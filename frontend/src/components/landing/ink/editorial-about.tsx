/** r397 MT-B7 — engraved identity folio, fixed seed 20261206. */
import { EditorialPlate } from './EditorialPlate';

export const EDITORIAL_ABOUT_SEED = 20261206;

export function EditorialAboutPlate({ title }: { title?: string }): JSX.Element {
  return <EditorialPlate seed={EDITORIAL_ABOUT_SEED} title={title} paths={[
    'M88 210V68Q88 60 96 60H304Q312 60 312 68V210',
    'M200 60V210', 'M102 82h84', 'M102 94h70', 'M214 82h84', 'M214 94h70',
    'M102 112h84', 'M214 112h84', 'M102 128h84', 'M214 128h84',
    'M102 144h70', 'M214 144h84', 'M102 160h84', 'M214 160h70',
    'M110 181l8 16', 'M125 181l8 16', 'M140 181l8 16', 'M155 181l8 16', 'M170 181l8 16',
    'M176 47l5 13 13 5-13 5-5 13-5-13-13-5 13-5Z', 'M54 222h292', 'M68 230h264',
  ]} gold={[19]} />;
}

export default EditorialAboutPlate;
