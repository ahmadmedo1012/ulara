interface PrintmakingBackdropProps {
  readonly beatIndex: number;
  readonly framePath: string;
}

export function PrintmakingBackdrop({ beatIndex, framePath }: PrintmakingBackdropProps) {
  const hatchId = `exp-print-hatch-${beatIndex}`;
  const etchId = `exp-print-etch-${beatIndex}`;
  const dotsId = `exp-print-dots-${beatIndex}`;

  return (
    <g aria-hidden="true">
      <defs>
        <pattern id={hatchId} width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <path d="M0 0V12" stroke="var(--paper)" strokeWidth={2} />
        </pattern>
        <pattern id={etchId} width="16" height="16" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <path d="M0 0V16" stroke="var(--paper)" strokeWidth={3} />
        </pattern>
        <pattern id={dotsId} width="16" height="16" patternUnits="userSpaceOnUse">
          <circle cx="4" cy="4" r="2.75" fill="var(--ink)" />
        </pattern>
      </defs>

      <rect width="1000" height="620" fill="var(--paper)" />
      {beatIndex === 2 ? (
        <g>
          <path d="M0 0H260V620H0Z" fill="var(--accent)" />
          <path d="M260 0H1000V620H260Z" fill={`url(#${dotsId})`} opacity={0.2} />
          <path
            d="M300 520C430 410 335 355 520 300S650 215 765 152"
            fill="none"
            stroke="var(--accent)"
            strokeWidth={16}
            strokeDasharray="22 20"
          />
          <g fill="var(--paper)" stroke="var(--ink)" strokeWidth={8}>
            <path d="M410 114 572 138 548 300 389 278Z" />
            <path d="M562 338 724 312 752 478 584 500Z" />
            <path d="M344 383 479 360 500 482 366 506Z" />
          </g>
          <g fill="none" stroke="var(--ink)" strokeWidth={7}>
            <path d="m430 168 104 16m-112 18 98 15" />
            <path d="m602 380 104-17m-96 40 112-18" />
            <path d="m376 417 82-14m-76 34 88-15" />
          </g>
        </g>
      ) : null}

      {beatIndex === 7 ? (
        <g>
          <rect width="1000" height="620" fill="var(--accent)" />
          <path d="M0 0H1000V620H0Z" fill={`url(#${hatchId})`} opacity={0.26} />
          <g className="exp-twin-mantra" direction="rtl" textAnchor="middle" fill="var(--accent-fg)">
            <text x="500" y="185">أقرأ بعمق</text>
            <text x="500" y="360">أمارس بدقّة</text>
            <text x="500" y="535">أتقن بثبات</text>
          </g>
        </g>
      ) : null}

      {beatIndex === 23 ? (
        <g>
          <rect width="1000" height="620" fill="var(--ink)" />
          <path d="M0 0H1000V620H0Z" fill={`url(#${hatchId})`} opacity={0.2} />
          <path d="M200 620V284a300 300 0 0 1 600 0v336Z" fill="var(--paper)" />
          <path d="M280 620V300a220 220 0 0 1 440 0v320Z" fill="var(--accent)" />
          <path d="M458 620V338a42 42 0 0 1 84 0v282Z" fill="var(--paper)" />
          <path d="M0 550H310v70H0Zm690 0h310v70H690Z" fill="var(--gold)" />
          <path d="M100 494h205v24H100Zm590 0h205v24H690Z" fill="var(--paper)" />
          <path d="M155 450h150v18H155Zm540 0h150v18H695Z" fill="var(--accent)" />
        </g>
      ) : null}

      {beatIndex !== 2 && beatIndex !== 7 && beatIndex !== 23 ? (
        <g>
          <path d="M0 0H214V620H0Z" fill="var(--accent)" />
          <path d="M214 0H1000V620H214Z" fill={`url(#${dotsId})`} opacity={0.17} />
        </g>
      ) : null}

      <path d={framePath} fill="none" stroke="var(--accent)" strokeWidth={10} transform="translate(6 4)" />
      <path d={framePath} fill="none" stroke="var(--ink)" strokeWidth={4} />
    </g>
  );
}
