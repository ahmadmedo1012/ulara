/**
 * r405 plates — the public lane's own ink engravings (Agent 2 ·
 * ember-public). Built ON the r397 EditorialPlate renderer (imported
 * read-only; the renderer and its css belong to the landing's ink
 * family), minted here in the public kit so no landing-owned file is
 * touched. Same grammar as editorial-about/-help/-how: a fixed seed,
 * hand-authored stroke paths, one gold seal path.
 */
import { EditorialPlate } from '../../components/landing/ink/EditorialPlate';

/** The capabilities ledger: a checked sheet with a tally rail —
 *  one check per live capability, the [06] count at its foot. */
export const EDITORIAL_LEDGER_SEED = 20261210;

export function EditorialLedgerPlate({ title }: { title?: string }): JSX.Element {
  return <EditorialPlate seed={EDITORIAL_LEDGER_SEED} title={title} paths={[
    /* the sheet */
    'M128 34h148v192h-148z',
    /* its title lines */
    'M146 58h60', 'M146 72h36',
    /* five ruled rows with a check at each head (the sixth rides the
       foot count) */
    'M160 96h96', 'M160 122h96', 'M160 148h84', 'M160 174h96', 'M160 200h72',
    'M138 90l5 6 11-14', 'M138 116l5 6 11-14', 'M138 142l5 6 11-14',
    'M138 168l5 6 11-14', 'M138 194l5 6 11-14',
    /* the tally rail on the sheet's edge */
    'M288 96v104', 'M296 96h0', 'M296 104h8', 'M296 128h8', 'M296 152h8', 'M296 176h8',
    'M296 200h8',
    /* the gold seal star */
    'M110 40l5 12 12 5-12 5-5 12-5-12-12-5 12-5Z',
    /* the plates' shared base rules */
    'M54 222h292', 'M68 230h264',
  ]} gold={[18]} />;
}
