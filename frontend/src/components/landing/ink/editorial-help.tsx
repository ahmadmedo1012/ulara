/** r397 MT-B7 — engraved page and reading lamp, fixed seed 20261206. */
import { EditorialPlate } from './EditorialPlate';

export const EDITORIAL_HELP_SEED = 20261206;

export function EditorialHelpPlate({ title }: { title?: string } = {}): JSX.Element {
  return <EditorialPlate seed={EDITORIAL_HELP_SEED + 2} title={title} paths={[
    'M92 206V104Q92 96 100 96H248Q256 96 256 104V206', 'M106 112H242', 'M106 128H224',
    'M106 144H238', 'M106 160H220', 'M106 176H236', 'M274 72V206', 'M252 72h44l-8-20h-28Z',
    'M258 88l-14 20', 'M274 88v22', 'M290 88l14 20', 'M112 186l8 10', 'M134 187l8 10',
    'M156 188l8 10', 'M178 189l8 10', 'M200 190l8 10',
    'M310 64l4 10 10 4-10 4-4 10-4-10-10-4 10-4Z',
  ]} gold={[16]} />;
}

export default EditorialHelpPlate;
