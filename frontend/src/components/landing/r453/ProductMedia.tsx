import './product-media.css';

const productSeats = {
  student: 'لوحة الطالب',
  teacher: 'لوحة الأستاذ',
  admin: 'مساحة العمل المؤسسية',
} as const;

export type R453ProductSeat = keyof typeof productSeats;

/** Actual app views captured against demo-only fixtures, never from a production session. */
export function R453ProductMedia({ seat, className }: { seat: R453ProductSeat; className?: string }) {
  const base = `${import.meta.env.BASE_URL}media/r453/product/${seat}`;
  return (
    <picture data-seat={seat} className={className ? `terminal-product-media ${className}` : 'terminal-product-media'}>
      <source media="(width < 768px)" type="image/avif" srcSet={`${base}-phone.avif`} width="390" height="720" />
      <source media="(width < 768px)" type="image/webp" srcSet={`${base}-phone.webp`} width="390" height="720" />
      <source type="image/avif" srcSet={`${base}-wide.avif`} />
      <img
        src={`${base}-wide.webp`}
        alt={`${productSeats[seat]} في أُلارا، ببيانات تجريبية`}
        width="1280"
        height="900"
        loading="lazy"
        decoding="async"
      />
    </picture>
  );
}
