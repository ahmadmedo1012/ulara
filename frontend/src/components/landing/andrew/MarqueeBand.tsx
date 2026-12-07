/**
 * MarqueeBand — grammar §2 (5) + plan §3: the giant spinning band as a
 * full-width dark divider between the light regions.
 *
 * The doubled copy of grammar §10 — every big line printed twice — is
 * done in CSS only: one span carries the phrase, `::after` repeats it
 * via `content: attr(data-text)`, and no DOM is duplicated. The band is
 * `aria-hidden` as a whole: repeated decorative text is noise for a
 * screen reader.
 */
import '../../../styles/andrew/marquee.css';

const PHRASE = 'مسارك كلّه في بطاقة واحدة · من أوّل فصل إلى التخرّج · ادرس · ابحث · علّم · انتمِ · ';
/* the line is repeated inside the copy itself so one copy always
   outlasts the viewport — the seamlessness rule of a doubled track */
const LINE = PHRASE.repeat(2);

export default function MarqueeBand() {
  return (
    <section className="andrew-marqueeband" data-andrew-dark="true" aria-hidden="true">
      <div className="andrew-marqueeband-track">
        <span className="andrew-marqueeband-line" data-text={LINE}>
          {LINE}
        </span>
      </div>
    </section>
  );
}
