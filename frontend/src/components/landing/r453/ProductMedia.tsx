import './product-media.css';

type SourceSize = readonly [width: number, height: number];
type ProductSeat = { label: string; wide?: SourceSize; phone?: SourceSize };

const roleWide = [1280, 900] as const;
const rolePhone = [390, 720] as const;
const productSeats = {
  student: { label: 'لوحة الطالب' },
  teacher: { label: 'لوحة الأستاذ' },
  admin: { label: 'مساحة العمل المؤسسية' },
  attendance: { label: 'تسجيل الحضور', wide: [574, 410], phone: [350, 583] },
  materials: { label: 'ملفات المحاضرات والمواد التعليمية', wide: [884, 273], phone: [350, 628] },
  assignments: { label: 'تسليمات الواجبات', wide: [884, 326], phone: [350, 608] },
  grades: { label: 'متوسّط الدرجات والحضور', wide: [884, 274], phone: [350, 771] },
} as const satisfies Record<string, ProductSeat>;

export type R453ProductSeat = keyof typeof productSeats;

/** Actual app views captured against demo-only fixtures, never from a production session. */
export function R453ProductMedia({ seat, className }: { seat: R453ProductSeat; className?: string }) {
  const base = `${import.meta.env.BASE_URL}media/r453/product/${seat}`;
  const { label, wide, phone } = productSeats[seat] as ProductSeat;
  const [wideWidth, wideHeight] = wide ?? roleWide;
  const [phoneWidth, phoneHeight] = phone ?? rolePhone;
  return (
    <picture
      data-seat={seat}
      data-view={wide ? 'region' : 'role'}
      className={className ? `terminal-product-media ${className}` : 'terminal-product-media'}
    >
      <source media="(width < 768px)" type="image/avif" srcSet={`${base}-phone.avif`} width={phoneWidth} height={phoneHeight} />
      <source media="(width < 768px)" type="image/webp" srcSet={`${base}-phone.webp`} width={phoneWidth} height={phoneHeight} />
      <source type="image/avif" srcSet={`${base}-wide.avif`} />
      <img
        src={`${base}-wide.webp`}
        alt={`${label} في أُلارا، ببيانات تجريبية`}
        width={wideWidth}
        height={wideHeight}
        loading="lazy"
        decoding="async"
      />
    </picture>
  );
}
