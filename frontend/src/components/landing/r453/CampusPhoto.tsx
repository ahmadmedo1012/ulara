import './campus-photo.css';

const PHOTO_ROOT = `${import.meta.env.BASE_URL}media/r453/campus-statement`;
const campusSrcSet = (crop: 'tall' | 'wide', type: 'avif' | 'webp') => {
  const widths = crop === 'tall' ? [640, 960] : [1440, 2240];
  return widths.map((width) => `${PHOTO_ROOT}-${crop}-${width}.${type} ${width}w`).join(', ');
};

/** Decorative photography for the S8 statement. The positioned stage owns the text. */
export function CampusPhoto({ className }: { className?: string }) {
  return (
    <div className={className ? `terminal-campus-photo ${className}` : 'terminal-campus-photo'} aria-hidden="true">
      <picture>
        <source media="(max-aspect-ratio: 4/5)" type="image/avif" srcSet={campusSrcSet('tall', 'avif')} sizes="100vw" />
        <source media="(max-aspect-ratio: 4/5)" type="image/webp" srcSet={campusSrcSet('tall', 'webp')} sizes="100vw" />
        <source type="image/avif" srcSet={campusSrcSet('wide', 'avif')} sizes="100vw" />
        <img src={`${PHOTO_ROOT}-wide-1440.webp`} srcSet={campusSrcSet('wide', 'webp')} sizes="100vw" width="1440" height="810" loading="lazy" decoding="async" alt="" />
      </picture>
    </div>
  );
}

/** Place this visible credit inside the statement, separate from its team attribution. */
export function CampusPhotoCredit({ className }: { className?: string }) {
  return (
    <small className={className ? `terminal-campus-photo-credit ${className}` : 'terminal-campus-photo-credit'}>
      صورة توضيحية لحرم جامعة النجاح الوطنية: <a href="https://commons.wikimedia.org/wiki/File:An-Najah_University_1.jpg">محمد حجاوي</a>
      {' · '}
      <a href="https://creativecommons.org/licenses/by-sa/4.0/" lang="en" dir="ltr">CC BY-SA 4.0</a>
      {' · معالجة واقتصاص'}
    </small>
  );
}
