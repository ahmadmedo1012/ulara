/** Decorative, original axonometric campus map for the auth entrances. */
export function AuthCampusAtlas() {
  return (
    <svg className="auth-campus-atlas" viewBox="0 0 360 284" aria-hidden="true" focusable="false">
      <g className="auth-atlas-grid" fill="none" strokeWidth=".5">
        <path d="M0 48h360M0 96h360M0 144h360M0 192h360M0 240h360M48 0v284m48-284v284m48-284v284m48-284v284m48-284v284m48-284v284m48-284v284" />
        <path d="M18 37V18h22m280 0h22v19M18 247v19h22m280 0h22v-19" strokeWidth="1" />
      </g>
      <g className="auth-atlas-ground" fill="none" stroke="currentColor" strokeWidth=".75">
        <path d="m22 165 174-91 141 74-173 91Zm28 15 171-91m-143 105 172-90m-145 104 172-90m-141 105 170-90m-256 17 142 74m-112-90 141 74m-112-90 141 75m-112-90 142 74m-112-90 142 74" />
        <path d="m5 170 22-12m124 87 18-9m163-88 21-11" />
      </g>
      <g className="auth-atlas-buildings" fill="none" strokeWidth=".8">
        {/* The roof, tall street facade and shadow side read separately. */}
        <path d="m51 108 56-29 65 34-57 30Z" fill="currentColor" fillOpacity=".16" />
        <path d="M51 108v37l64 34v-36Zm64 35 57-30v36l-57 30Z" fill="currentColor" fillOpacity=".07" />
        <path d="m65 102 42-21 51 27m-93 16 40 22m-40-12 40 22m-40-12 40 22m19-18 36-19m-36 26 36-19m-36 26 36-19" />
        <path d="m96 101 14-7 21 11-14 8Z" fill="currentColor" fillOpacity=".12" />
        {/* Lecture hall, with the stepped roof set back from the quad. */}
        <path d="m191 87 44-23 55 29-43 24Z" fill="currentColor" fillOpacity=".13" />
        <path d="M191 87v30l56 29v-29Zm56 30 43-24v30l-43 23Z" fill="currentColor" fillOpacity=".06" />
        <path d="m205 77 29-15 28 15-30 16Zm0 0v11l27 15V93m0 10 30-16V77m-7 49 26-14m-21 17 21-11" />
        {/* The third volume anchors the other side of the crossing. */}
        <path d="m209 168 46-24 54 28-47 25Z" fill="currentColor" fillOpacity=".16" />
        <path d="M209 168v26l53 29v-26Zm53 29 47-25v26l-47 25Z" fill="currentColor" fillOpacity=".08" />
        <path d="m218 178 35 19m-35-11 35 19m18-4 30-16m-30 23 30-16" />
      </g>
      <path className="auth-atlas-path" d="m93 176 66 35 30-16-26-14 53-28 15 8 18-10" pathLength="1" fill="none" />
      <g className="auth-atlas-stations">
        <circle cx="93" cy="176" r="3" />
        <circle cx="163" cy="181" r="3" />
        <circle cx="249" cy="151" r="3" />
      </g>
      <g className="auth-atlas-labels" fontSize="12" textAnchor="middle" direction="rtl">
        <text x="69" y="192">الجدول</text>
        <text x="164" y="170">المقررات</text>
        <text x="278" y="143">النتائج</text>
      </g>
      <g className="auth-atlas-labels" direction="rtl" fillOpacity=".86" fontSize="13">
        <text x="321" y="41">خريطة المسار الأكاديمي</text>
      </g>
      <g className="auth-atlas-grid" fill="none" strokeDasharray="2 4">
        <path d="M34 245h292" />
      </g>
    </svg>
  );
}
