/** Decorative drafting illustration for the sign-in layout. */
export function AuthCampusAtlas() {
  return <svg className="auth-campus-atlas" viewBox="0 0 360 284" aria-hidden="true" focusable="false">
    <g className="auth-atlas-buildings" fill="none">
      <path d="M44 117 108 85 174 117 107 152ZM44 117v40l63 36 67-36v-40m-67 35v41" />
      <path d="M187 72 237 47 285 72 237 98ZM187 72v34l50 28 48-28V72m-48 26v36" />
      <path d="M193 171 249 143 315 177 256 207ZM193 171v34l63 36 59-32v-32m-59 30v34" />
    </g>
    <path className="auth-atlas-path" d="m89 182 63 32 44-25-31-17 72-40 41 17" pathLength="1" fill="none" />
    <g className="auth-atlas-stations" textAnchor="middle">
      <circle cx="89" cy="182" r="3" /><circle cx="237" cy="132" r="3" /><circle cx="278" cy="149" r="3" />
      <text x="78" y="207">الجدول</text><text x="228" y="160">المواد</text><text x="275" y="127">النتائج</text>
    </g>
  </svg>;
}
