import React from 'react';

export const HeraldicShieldSvg: React.FC<{ className?: string }> = ({ className = 'h-14 w-12' }) => (
  <svg viewBox="0 0 64 76" fill="none" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="goldRim" x1="0" y1="0" x2="64" y2="76" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#f3d689" />
        <stop offset="50%" stopColor="#b98b3b" />
        <stop offset="100%" stopColor="#6c4d1d" />
      </linearGradient>
      <linearGradient id="crimsonField" x1="32" y1="6" x2="32" y2="70" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#8b1b1b" />
        <stop offset="100%" stopColor="#460b0b" />
      </linearGradient>
    </defs>
    {/* Shield Outer Frame */}
    <path
      d="M6 10 L32 4 L58 10 L56 42 C54 57 43 66 32 72 C21 66 10 57 8 42 Z"
      fill="url(#crimsonField)"
      stroke="url(#goldRim)"
      strokeWidth="4"
    />
    <path
      d="M11 14 L32 9 L53 14 L51 41 C49 53 40 61 32 66 C24 61 15 53 13 41 Z"
      stroke="#e3be68"
      strokeOpacity="0.45"
      strokeWidth="1.2"
    />
    {/* Rampant Lion Silhouette */}
    <path
      d="M27 21 C23 19 20 22 21 26 C18 28 19 32 23 33 L21 40 L17 44 L20 47 L25 43 L27 52 L22 57 L26 59 L31 53 L35 58 L39 56 L36 47 L42 41 L44 34 L39 36 L36 32 C40 30 41 25 38 22 C36 20 32 20 30 22 C29 20 28 20 27 21 Z"
      fill="url(#goldRim)"
    />
  </svg>
);

export const GoldenEggSvg: React.FC<{ obtained?: boolean; className?: string }> = ({
  obtained = false,
  className = 'h-10 w-8',
}) => (
  <svg viewBox="0 0 48 62" fill="none" className={className} aria-hidden="true">
    <defs>
      <radialGradient id="eggGold" cx="38%" cy="30%" r="70%">
        <stop offset="0%" stopColor={obtained ? '#fff8cc' : '#f7d97e'} />
        <stop offset="45%" stopColor={obtained ? '#eab308' : '#b88326'} />
        <stop offset="100%" stopColor="#5c3b0a" />
      </radialGradient>
    </defs>
    <path
      d="M24 4 C34 4 42 22 42 38 C42 50 34 58 24 58 C14 58 6 50 6 38 C6 22 14 4 24 4 Z"
      fill="url(#eggGold)"
      stroke="#f3d689"
      strokeWidth="2"
    />
    {/* Filigree bands */}
    <path d="M10 26 Q24 31 38 26" stroke="#fff0b5" strokeOpacity="0.65" strokeWidth="1.6" />
    <path d="M7 38 Q24 44 41 38" stroke="#fff0b5" strokeOpacity="0.65" strokeWidth="1.6" />
    <path d="M11 49 Q24 53 37 49" stroke="#fff0b5" strokeOpacity="0.55" strokeWidth="1.4" />
  </svg>
);

export const FeatherBoostSvg: React.FC<{ className?: string }> = ({ className = 'h-9 w-9' }) => (
  <svg viewBox="0 0 48 48" fill="none" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="featherGold" x1="10" y1="38" x2="38" y2="10" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#d99f42" />
        <stop offset="55%" stopColor="#f6df98" />
        <stop offset="100%" stopColor="#fff3c4" />
      </linearGradient>
    </defs>
    {/* Broom/Quill Spine & Bound Tail */}
    <path d="M10 38 L37 11" stroke="url(#featherGold)" strokeWidth="2.1" strokeLinecap="round" />
    <path d="M9 39 L15 33 M11 41 L17 35 M7 37 L13 31" stroke="#ebd08a" strokeWidth="1.4" strokeLinecap="round" />
    {/* Graceful Slanted Feather Plume */}
    <path
      d="M38 10 C30 9.5 22 14 16.5 21 C14.5 24 14 27.5 15 30.5 C18 31.5 22 30.5 26 27 C32.5 21.5 37.5 14.5 38 10 Z"
      fill="#f5d57a"
      fillOpacity="0.18"
      stroke="url(#featherGold)"
      strokeWidth="1.9"
      strokeLinejoin="round"
    />
    <path
      d="M25 14 L28 19 M20.5 19 L23.5 24 M17 24.5 L19.5 28.5"
      stroke="#f7e2a0"
      strokeWidth="1.3"
      strokeLinecap="round"
    />
  </svg>
);
