'use client';

/**
 * Animated geometric red/orange laser-line backdrop for the Hero section.
 * Pure SVG + CSS keyframes for razor-sharp retina rendering and low CPU usage.
 */
export default function GeometricHeroCanvas() {
  return (
    <div
      className="pointer-events-none absolute inset-0 overflow-hidden select-none"
      aria-hidden="true"
    >
      {/* Subtle deep crimson/orange atmospheric glow anchors */}
      <div
        className="ic27-glow-orb absolute -top-32 right-[-8%] h-[520px] w-[520px] rounded-full"
        style={{
          background:
            'radial-gradient(circle, rgba(239,68,68,0.22) 0%, rgba(249,115,22,0.10) 42%, rgba(5,5,7,0) 72%)',
        }}
      />
      <div
        className="ic27-glow-orb absolute bottom-[-160px] left-[-10%] h-[480px] w-[480px] rounded-full"
        style={{
          animationDelay: '-3.5s',
          background:
            'radial-gradient(circle, rgba(249,115,22,0.16) 0%, rgba(220,38,38,0.08) 45%, rgba(5,5,7,0) 72%)',
        }}
      />

      {/* Precision structural grid */}
      <div className="ic27-grid-bg absolute inset-0 opacity-80" />

      {/* Diagonal glowing geometric vectors */}
      <svg
        className="absolute inset-0 h-full w-full"
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        fill="none"
      >
        <defs>
          <linearGradient id="ic27LineRed" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#EF4444" stopOpacity="0" />
            <stop offset="45%" stopColor="#EF4444" stopOpacity="0.9" />
            <stop offset="100%" stopColor="#F97316" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="ic27LineOrange" x1="1" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#F97316" stopOpacity="0" />
            <stop offset="50%" stopColor="#FB923C" stopOpacity="0.85" />
            <stop offset="100%" stopColor="#DC2626" stopOpacity="0" />
          </linearGradient>
          <filter id="ic27Glow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="3.5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Static hairline geometric frame lines */}
        <path d="M-80 760 L620 60 L1520 60" stroke="rgba(239,68,68,0.16)" strokeWidth="1" />
        <path d="M-40 860 L780 40 L1520 40" stroke="rgba(249,115,22,0.12)" strokeWidth="1" />
        <path d="M180 960 L1020 120 L1540 120" stroke="rgba(239,68,68,0.14)" strokeWidth="1" />
        <path d="M920 -40 L1460 500" stroke="rgba(249,115,22,0.14)" strokeWidth="1" />
        <path d="M740 -60 L1460 660" stroke="rgba(239,68,68,0.12)" strokeWidth="1" />
        <path d="M-60 220 L380 220 L740 580" stroke="rgba(249,115,22,0.10)" strokeWidth="1" />

        {/* Architectural geometric octagon/node on right side */}
        <g opacity="0.55" transform="translate(1060, 420)">
          <polygon
            points="-190,-90 -90,-190 90,-190 190,-90 190,90 90,190 -90,190 -190,90"
            stroke="rgba(239,68,68,0.22)"
            strokeWidth="1"
          />
          <polygon
            points="-130,-60 -60,-130 60,-130 130,-60 130,60 60,130 -60,130 -130,60"
            stroke="rgba(249,115,22,0.3)"
            strokeWidth="1"
          />
          <line x1="-220" y1="0" x2="220" y2="0" stroke="rgba(249,115,22,0.14)" strokeWidth="1" />
          <line x1="0" y1="-220" x2="0" y2="220" stroke="rgba(239,68,68,0.14)" strokeWidth="1" />
          <circle cx="0" cy="0" r="4" fill="#F97316" filter="url(#ic27Glow)" />
          <circle cx="-130" cy="-60" r="2.5" fill="#EF4444" />
          <circle cx="130" cy="60" r="2.5" fill="#F97316" />
          <circle cx="60" cy="-130" r="2.5" fill="#FB923C" />
        </g>

        {/* Animated traveling laser pulses */}
        <path
          d="M-80 760 L620 60 L1520 60"
          stroke="url(#ic27LineRed)"
          strokeWidth="2"
          filter="url(#ic27Glow)"
          className="ic27-beam"
        />
        <path
          d="M180 960 L1020 120 L1540 120"
          stroke="url(#ic27LineOrange)"
          strokeWidth="1.75"
          filter="url(#ic27Glow)"
          className="ic27-beam-slow"
        />
        <path
          d="M740 -60 L1460 660"
          stroke="url(#ic27LineRed)"
          strokeWidth="1.5"
          filter="url(#ic27Glow)"
          className="ic27-beam"
          style={{ animationDelay: '-4s' }}
        />
      </svg>

      {/* Bottom vignette fading seamlessly into next section */}
      <div
        className="absolute inset-x-0 bottom-0 h-40"
        style={{ background: 'linear-gradient(to bottom, rgba(5,5,7,0) 0%, #050507 100%)' }}
      />
    </div>
  );
}
