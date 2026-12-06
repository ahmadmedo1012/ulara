/** r397 MT-B7 — engraved campus plan, fixed seed 20261206. */
import { EditorialPlate } from './EditorialPlate';

export const EDITORIAL_HOW_SEED = 20261206;

export function EditorialHowPlate({ title }: { title?: string } = {}): JSX.Element {
  return <EditorialPlate seed={EDITORIAL_HOW_SEED + 1} title={title} paths={[
    'M54 58H346V208H54Z', 'M70 74H330V192H70Z', 'M70 112H330', 'M70 154H330',
    'M152 74V192', 'M246 74V192', 'M94 88h30v12H94Z', 'M174 88h48v12H174Z',
    'M266 88h38v12H266Z', 'M94 130h42v12H94Z', 'M174 130h56v12H174Z',
    'M266 130h38v12H266Z', 'M94 170h42', 'M174 170h56', 'M266 170h38',
    'M78 216l5 12', 'M120 216l5 12', 'M162 216l5 12', 'M204 216l5 12', 'M246 216l5 12', 'M288 216l5 12',
    'M332 34l4 10 10 4-10 4-4 10-4-10-10-4 10-4Z',
  ]} gold={[21]} />;
}

export default EditorialHowPlate;
