import React from 'react';

interface GiftBoxSvgProps {
  variant: 'blush' | 'mint' | 'butter';
  opened?: boolean;
}

export function GiftBoxSvg({ variant, opened = false }: GiftBoxSvgProps) {
  const palette =
    variant === 'mint'
      ? {
          box: '#e4f2e7',
          lid: '#d5eadb',
          border: '#7a5c61',
          ribbon: '#e56b86',
          cheek: '#f4a7b9',
        }
      : variant === 'butter'
        ? {
            box: '#fdf3d7',
            lid: '#fbe9be',
            border: '#7a5c61',
            ribbon: '#d95375',
            cheek: '#f4a7b9',
          }
        : {
            box: '#fff7f8',
            lid: '#fde8ed',
            border: '#7a5c61',
            ribbon: '#c8325b',
            cheek: '#f4a7b9',
          };

  return (
    <svg
      viewBox="0 0 160 150"
      className="w-32 h-32 sm:w-36 sm:h-36 drop-shadow-sm transition-transform duration-200 group-hover:-translate-y-1.5"
      aria-hidden="true"
    >
      {/* Shadow */}
      <ellipse cx="80" cy="138" rx="48" ry="7" fill="rgba(122, 92, 97, 0.12)" />

      {/* Gift Body */}
      <rect
        x="28"
        y="60"
        width="104"
        height="74"
        rx="12"
        fill={palette.box}
        stroke={palette.border}
        strokeWidth="3"
      />

      {/* Vertical Ribbon on Body */}
      <rect x="72" y="60" width="16" height="74" fill={palette.ribbon} opacity="0.88" />

      {/* Kawaii Eyes & Smile */}
      <circle cx="56" cy="96" r="3.8" fill={palette.border} />
      <circle cx="104" cy="96" r="3.8" fill={palette.border} />
      <ellipse cx="48" cy="103" rx="5" ry="2.8" fill={palette.cheek} opacity="0.7" />
      <ellipse cx="112" cy="103" rx="5" ry="2.8" fill={palette.cheek} opacity="0.7" />
      <path
        d="M 73 102 Q 80 109 87 102"
        fill="none"
        stroke={palette.border}
        strokeWidth="2.8"
        strokeLinecap="round"
      />

      {/* Lid Group (lifts slightly if opened) */}
      <g transform={opened ? 'translate(0, -6) rotate(-3 80 55)' : undefined}>
        <rect
          x="22"
          y="44"
          width="116"
          height="22"
          rx="8"
          fill={palette.lid}
          stroke={palette.border}
          strokeWidth="3"
        />
        <rect x="72" y="44" width="16" height="22" fill={palette.ribbon} />

        {/* Bow Loops */}
        <path
          d="M 80 44 C 65 20, 40 28, 52 44 Z"
          fill={palette.ribbon}
          stroke={palette.border}
          strokeWidth="2.6"
          strokeLinejoin="round"
        />
        <path
          d="M 80 44 C 95 20, 120 28, 108 44 Z"
          fill={palette.ribbon}
          stroke={palette.border}
          strokeWidth="2.6"
          strokeLinejoin="round"
        />
        <circle
          cx="80"
          cy="43"
          r="6.5"
          fill={palette.ribbon}
          stroke={palette.border}
          strokeWidth="2.6"
        />
      </g>
    </svg>
  );
}

interface TulipButtonSvgProps {
  color?: 'rose' | 'coral' | 'blush';
  opened?: boolean;
}

export function TulipSvg({ color = 'rose', opened = false }: TulipButtonSvgProps) {
  const petal =
    color === 'coral'
      ? { outer: '#fb7185', inner: '#f43f5e' }
      : color === 'blush'
        ? { outer: '#f9a8d4', inner: '#ec4899' }
        : { outer: '#f472b6', inner: '#db2777' };

  return (
    <svg
      viewBox="0 0 80 96"
      className="w-16 h-20 sm:w-20 sm:h-24 transition-transform duration-200 group-hover:scale-110"
      aria-hidden="true"
    >
      {/* Stem */}
      <path
        d="M 40 48 Q 38 72 40 90"
        fill="none"
        stroke="#4d8b5d"
        strokeWidth="4"
        strokeLinecap="round"
      />
      {/* Leaves */}
      <path
        d="M 40 76 Q 22 70 20 58 Q 32 62 40 72 Z"
        fill="#69a878"
        stroke="#3f734c"
        strokeWidth="1.5"
      />
      <path
        d="M 40 72 Q 58 64 60 52 Q 48 56 40 68 Z"
        fill="#7bbf8a"
        stroke="#3f734c"
        strokeWidth="1.5"
      />

      {/* Tulip Petals */}
      <path
        d="M 40 12 C 30 22, 26 42, 40 50 C 54 42, 50 22, 40 12 Z"
        fill={petal.inner}
      />
      <path
        d="M 22 20 C 18 38, 28 52, 40 50 C 34 38, 30 24, 22 20 Z"
        fill={petal.outer}
      />
      <path
        d="M 58 20 C 62 38, 52 52, 40 50 C 46 38, 50 24, 58 20 Z"
        fill={petal.outer}
      />
      {opened && (
        <circle cx="40" cy="30" r="4" fill="#fffbeb" opacity="0.95" />
      )}
    </svg>
  );
}

export function HeartEnvelopeSvg() {
  return (
    <svg
      viewBox="0 0 300 200"
      className="w-full max-w-[300px] h-auto drop-shadow-sm"
      aria-hidden="true"
    >
      {/* Envelope Base */}
      <rect
        x="16"
        y="24"
        width="268"
        height="160"
        rx="20"
        fill="#fbcfe8"
        stroke="#be185d"
        strokeWidth="3"
      />
      {/* Bottom Flap */}
      <path
        d="M 20 178 L 150 96 L 280 178"
        fill="#fce7f3"
        stroke="#be185d"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      {/* Top Flap */}
      <path
        d="M 18 30 L 150 118 L 282 30"
        fill="#f9a8d4"
        stroke="#be185d"
        strokeWidth="2.8"
        strokeLinejoin="round"
      />
      {/* Center Heart Wax Seal */}
      <circle cx="150" cy="112" r="24" fill="#be185d" stroke="#fff1f2" strokeWidth="3" />
      <path
        d="M 150 123 C 150 123, 137 114, 137 106 C 137 101.5, 141 98.5, 145 98.5 C 147.8 98.5, 149.4 100.2, 150 101.5 C 150.6 100.2, 152.2 98.5, 155 98.5 C 159 98.5, 163 101.5, 163 106 C 163 114, 150 123, 150 123 Z"
        fill="#fff1f2"
      />
    </svg>
  );
}
