import { initials } from "../lib/format";

// Simple drawn placeholders. Swap them for <img> tags once you have
// real photos of your shop and barbers.

/* Shared shapes, rendered once */
export function ArtDefs() {
  return (
    <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true">
      <defs>
        <linearGradient id="chr" x1="0" x2="1"><stop offset="0" stopColor="#9a9aa0" /><stop offset=".45" stopColor="#f4f4f5" /><stop offset="1" stopColor="#a5a5ab" /></linearGradient>
        <linearGradient id="seat" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3a3a3c" /><stop offset="1" stopColor="#151516" /></linearGradient>
        <g id="chair">
          <ellipse cx="0" cy="8" rx="150" ry="16" fill="#000" opacity=".12" />
          <ellipse cx="0" cy="0" rx="96" ry="14" fill="url(#chr)" />
          <rect x="-16" y="-72" width="32" height="72" fill="url(#chr)" />
          <path d="M-132 -34l70 -40" stroke="url(#chr)" strokeWidth="10" strokeLinecap="round" />
          <rect x="-150" y="-42" width="54" height="12" rx="6" fill="#d4d4d8" />
          <path d="M48 -258q0-22 22-22h32q22 0 22 22v150h-76z" fill="url(#seat)" />
          <path d="M58 -254q0-12 12-12h8v150h-20z" fill="#fff" opacity=".12" />
          <rect x="50" y="-312" width="70" height="30" rx="15" fill="url(#seat)" />
          <rect x="80" y="-286" width="10" height="12" fill="url(#chr)" />
          <rect x="-100" y="-120" width="226" height="54" rx="18" fill="url(#seat)" />
          <rect x="-90" y="-116" width="200" height="10" rx="5" fill="#fff" opacity=".14" />
          <rect x="-86" y="-162" width="170" height="16" rx="8" fill="url(#chr)" />
          <rect x="-74" y="-148" width="12" height="32" fill="url(#chr)" />
        </g>
      </defs>
    </svg>
  );
}

export function PoleIcon({ size = 26 }) {
  return (
    <svg width={size * 0.65} height={size} viewBox="0 0 22 34" aria-hidden="true">
      <rect x="4" y="3" width="14" height="28" rx="7" fill="#fff" stroke="currentColor" strokeWidth="1.5" />
      <path d="M5 10l12-5v5L5 15zm0 10l12-5v5L5 25z" fill="#c62828" />
      <rect x="2" y="0" width="18" height="4" rx="2" fill="currentColor" />
      <rect x="2" y="30" width="18" height="4" rx="2" fill="currentColor" />
    </svg>
  );
}

/* Hero picture: one chair, a mirror and a turning pole on a quiet wall */
export function HeroArt() {
  const stripes = Array.from({ length: 14 }, (_, i) => i);
  return (
    <svg className="hero-svg" viewBox="0 0 560 520" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
      <rect x="0" y="420" width="560" height="100" fill="var(--floor)" />
      <path d="M130 330V170a120 120 0 0 1 240 0v160z" fill="var(--wall2)" />
      <path d="M144 322V172a106 106 0 0 1 212 0v150z" fill="var(--glass)" stroke="url(#chr)" strokeWidth="6" />
      <path d="M190 150l50-42M200 196l84-72" stroke="#fff" strokeOpacity=".5" strokeWidth="8" strokeLinecap="round" />
      <rect x="120" y="326" width="260" height="12" rx="5" fill="url(#chr)" />
      <g transform="translate(250 492) scale(.85)"><use href="#chair" /></g>
      <clipPath id="pc"><rect x="452" y="150" width="40" height="200" rx="20" /></clipPath>
      <rect x="456" y="130" width="32" height="20" rx="6" fill="url(#chr)" />
      <g clipPath="url(#pc)">
        <rect x="452" y="150" width="40" height="200" fill="#fff" />
        <g className="stripes">
          {stripes.map((i) => <path key={i} d={`M446 ${170 + i * 24}l52 -30v12l-52 30z`} fill="#c62828" />)}
        </g>
        <rect x="452" y="150" width="10" height="200" fill="#000" opacity=".08" />
      </g>
      <rect x="456" y="348" width="32" height="20" rx="6" fill="url(#chr)" />
    </svg>
  );
}

// Barber photo, or their initials until a photo is uploaded
export function BarberPhoto({ b, className = "" }) {
  return b?.photo_url ? (
    <img className={"bphoto " + className} src={b.photo_url} alt="" loading="lazy" />
  ) : (
    <span className={"bphoto initials " + className} aria-hidden="true">{initials(b?.name)}</span>
  );
}
