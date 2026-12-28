import React from 'react';
import type { ActiveGameId } from '../../types/companion';

/**
 * Hand-crafted warm anime editorial SVG artwork for each of the 9 Play & Win games.
 * Matches Ātmiya's ivory/espresso, rose-plum, terracotta, antique gold, and sage palette.
 * Zero external image dependencies — crisp in both light and dark modes.
 */
export const GameArtwork: React.FC<{ gameId: ActiveGameId; className?: string }> = ({
  gameId,
  className = '',
}) => {
  switch (gameId) {
    case 'memory-match':
      return (
        <div
          aria-hidden="true"
          className={`relative overflow-hidden bg-gradient-to-br from-[#fae8f0] via-[#f1dae4] to-[#e5c2d3] dark:from-[#3d2532] dark:via-[#2d1c25] dark:to-[#1f131a] ${className}`}
        >
          <div className="pointer-events-none absolute -top-8 -right-8 h-28 w-28 rounded-full bg-[#cfa660]/25 blur-2xl" />
          <svg viewBox="0 0 240 120" className="relative w-full h-full" fill="none">
            <rect x="38" y="22" width="54" height="76" rx="11" transform="rotate(-11 38 22)" fill="currentColor" className="text-white/95 dark:text-[#33242c]" stroke="#8e4a62" strokeOpacity="0.35" strokeWidth="1.5" />
            <circle cx="66" cy="57" r="10" fill="#d4896c" fillOpacity="0.22" stroke="#b5654d" strokeWidth="1.7" />
            <rect x="93" y="20" width="54" height="78" rx="11" fill="#8e4a62" stroke="#fff7f1" strokeOpacity="0.35" strokeWidth="1.5" />
            <text x="120" y="67" textAnchor="middle" fill="#fff8f2" fontSize="29" fontFamily="serif">आ</text>
            <circle cx="120" cy="34" r="2.2" fill="#f3d395" />
            <rect x="148" y="18" width="54" height="76" rx="11" transform="rotate(9 148 18)" fill="currentColor" className="text-white/95 dark:text-[#33242c]" stroke="#cfa660" strokeOpacity="0.7" strokeWidth="1.5" />
            <circle cx="171" cy="55" r="12" stroke="#a67c37" strokeWidth="2" />
            <circle cx="171" cy="55" r="3.5" fill="#a67c37" />
            <circle cx="30" cy="24" r="2.5" fill="#8e4a62" fillOpacity="0.35" />
            <circle cx="212" cy="86" r="3" fill="#cfa660" fillOpacity="0.55" />
          </svg>
        </div>
      );

    case 'guess-character':
      return (
        <div
          aria-hidden="true"
          className={`relative overflow-hidden bg-gradient-to-br from-[#f8e6ee] via-[#ecdae8] to-[#dac5df] dark:from-[#362336] dark:via-[#281a2a] dark:to-[#1d131f] ${className}`}
        >
          <div className="pointer-events-none absolute -bottom-8 left-1/2 -translate-x-1/2 h-24 w-44 rounded-full bg-[#e4b5c4]/30 blur-2xl" />
          <svg viewBox="0 0 240 120" className="relative w-full h-full" fill="none">
            <circle cx="76" cy="50" r="19" fill="#5f4141" fillOpacity="0.55" />
            <path d="M48 104c0-20 12.5-33 28-33s28 13 28 33" fill="#5f4141" fillOpacity="0.48" />
            <circle cx="164" cy="50" r="19" fill="#473b59" fillOpacity="0.6" />
            <path d="M136 104c0-20 12.5-33 28-33s28 13 28 33" fill="#473b59" fillOpacity="0.52" />
            <circle cx="120" cy="42" r="24" fill="#8e4a62" stroke="#fff7f0" strokeOpacity="0.35" strokeWidth="1.5" />
            <path d="M86 106c0-22 15-37 34-37s34 15 34 37" fill="#8e4a62" />
            <text x="120" y="51" textAnchor="middle" fill="#fffaf4" fontSize="25" fontWeight="700">?</text>
            <path d="M42 26l2 5 5 2-5 2-2 5-2-5-5-2 5-2 2-5z" fill="#cfa660" />
            <path d="M198 22l1.8 4 4 1.8-4 1.8-1.8 4-1.8-4-4-1.8 4-1.8 1.8-4z" fill="#b5654d" fillOpacity="0.7" />
          </svg>
        </div>
      );

    case 'rock-paper-scissors':
      return (
        <div
          aria-hidden="true"
          className={`relative overflow-hidden bg-gradient-to-br from-[#fcebe0] via-[#f4dac9] to-[#e8c3ac] dark:from-[#3d251d] dark:via-[#2c1b15] dark:to-[#1f130f] ${className}`}
        >
          <div className="pointer-events-none absolute -top-6 -left-6 h-24 w-24 rounded-full bg-[#b5654d]/25 blur-2xl" />
          <svg viewBox="0 0 240 120" className="relative w-full h-full" fill="none">
            <circle cx="66" cy="60" r="24" fill="#b5654d" fillOpacity="0.2" stroke="#b5654d" strokeWidth="2.2" />
            <circle cx="66" cy="60" r="11" fill="#b5654d" fillOpacity="0.9" />
            <rect x="100" y="36" width="40" height="48" rx="8" fill="currentColor" className="text-white/95 dark:text-[#33231e]" stroke="#8e4a62" strokeWidth="2" />
            <path d="M111 52h18M111 61h18M111 70h11" stroke="#8e4a62" strokeWidth="2.2" strokeLinecap="round" />
            <circle cx="174" cy="60" r="24" fill="#cfa660" fillOpacity="0.22" stroke="#a67c37" strokeWidth="2.2" />
            <path d="M164 50l20 20M184 50l-20 20" stroke="#a67c37" strokeWidth="2.8" strokeLinecap="round" />
            <circle cx="174" cy="60" r="4" fill="#fffaf4" stroke="#a67c37" strokeWidth="1.5" />
          </svg>
        </div>
      );

    case 'word-quest':
      return (
        <div
          aria-hidden="true"
          className={`relative overflow-hidden bg-gradient-to-br from-[#faf1db] via-[#f1e3c2] to-[#e4cf9f] dark:from-[#382c18] dark:via-[#2a2112] dark:to-[#1d170d] ${className}`}
        >
          <div className="pointer-events-none absolute top-0 right-4 h-24 w-24 rounded-full bg-[#cfa660]/30 blur-2xl" />
          <svg viewBox="0 0 240 120" className="relative w-full h-full" fill="none">
            {['Q', 'U', 'E', 'S', 'T'].map((ch, i) => (
              <g key={ch} transform={`translate(${36 + i * 34}, ${i % 2 === 0 ? 39 : 46})`}>
                <rect
                  width="29"
                  height="36"
                  rx="7"
                  fill={i === 2 ? '#a67c37' : 'rgba(255,252,247,0.95)'}
                  stroke={i === 2 ? '#845f26' : '#a67c37'}
                  strokeOpacity={i === 2 ? 1 : 0.45}
                  strokeWidth="1.5"
                />
                <text x="14.5" y="23.5" textAnchor="middle" fill={i === 2 ? '#fffbf7' : '#3a2c1d'} fontSize="15" fontWeight="700">
                  {ch}
                </text>
              </g>
            ))}
            <path d="M44 93h152" stroke="#a67c37" strokeOpacity="0.45" strokeWidth="1.8" strokeDasharray="4 4" />
            <circle cx="120" cy="24" r="3" fill="#b5654d" fillOpacity="0.55" />
          </svg>
        </div>
      );

    case 'tic-tac-toe':
      return (
        <div
          aria-hidden="true"
          className={`relative overflow-hidden bg-gradient-to-br from-[#eceef5] via-[#e0e3ef] to-[#cfd4e6] dark:from-[#262a39] dark:via-[#1d202c] dark:to-[#151720] ${className}`}
        >
          <div className="pointer-events-none absolute -bottom-8 -right-6 h-28 w-28 rounded-full bg-[#8e4a62]/20 blur-2xl" />
          <svg viewBox="0 0 240 120" className="relative w-full h-full" fill="none">
            <rect x="64" y="16" width="112" height="88" rx="14" fill="currentColor" className="text-white/65 dark:text-white/[0.04]" />
            <path d="M102 22v76M138 22v76M74 48h92M74 72h92" stroke="#6d646b" strokeOpacity="0.45" strokeWidth="2.5" strokeLinecap="round" />
            <path d="M82 29l12 12M94 29L82 41" stroke="#8e4a62" strokeWidth="3.2" strokeLinecap="round" />
            <path d="M114 54l12 12M126 54l-12 12" stroke="#8e4a62" strokeWidth="3.2" strokeLinecap="round" />
            <path d="M146 79l12 12M158 79l-12 12" stroke="#8e4a62" strokeWidth="3.2" strokeLinecap="round" />
            <circle cx="152" cy="35" r="8.5" stroke="#b5654d" strokeWidth="3" />
            <circle cx="88" cy="85" r="8.5" stroke="#b5654d" strokeWidth="3" />
            <path d="M80 27l80 66" stroke="#cfa660" strokeWidth="2.8" strokeLinecap="round" strokeOpacity="0.9" />
          </svg>
        </div>
      );

    case 'quiz-duel':
      return (
        <div
          aria-hidden="true"
          className={`relative overflow-hidden bg-gradient-to-br from-[#f6e5ef] via-[#ebd7e5] to-[#dcc0d7] dark:from-[#362231] dark:via-[#291a25] dark:to-[#1d121a] ${className}`}
        >
          <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 h-24 w-24 rounded-full bg-[#cfa660]/30 blur-2xl" />
          <svg viewBox="0 0 240 120" className="relative w-full h-full" fill="none">
            <rect x="38" y="24" width="70" height="72" rx="14" fill="currentColor" className="text-white/95 dark:text-[#2e212a]" stroke="#8e4a62" strokeOpacity="0.45" strokeWidth="1.6" />
            <rect x="132" y="24" width="70" height="72" rx="14" fill="currentColor" className="text-white/95 dark:text-[#2e212a]" stroke="#b5654d" strokeOpacity="0.5" strokeWidth="1.6" />
            <text x="73" y="65" textAnchor="middle" fill="#8e4a62" fontSize="22" fontWeight="700">P1</text>
            <text x="167" y="65" textAnchor="middle" fill="#b5654d" fontSize="22" fontWeight="700">P2</text>
            <rect x="57" y="76" width="32" height="5" rx="2.5" fill="#8e4a62" fillOpacity="0.28" />
            <rect x="151" y="76" width="32" height="5" rx="2.5" fill="#b5654d" fillOpacity="0.28" />
            <circle cx="120" cy="60" r="16" fill="#a67c37" stroke="#fff9f1" strokeWidth="2" />
            <text x="120" y="65" textAnchor="middle" fill="#fffaf4" fontSize="12" fontWeight="700">VS</text>
          </svg>
        </div>
      );

    case 'star-catcher':
      return (
        <div
          aria-hidden="true"
          className={`relative overflow-hidden bg-gradient-to-br from-[#382742] via-[#271d32] to-[#171120] ${className}`}
        >
          <div className="pointer-events-none absolute top-2 left-1/2 -translate-x-1/2 h-20 w-44 rounded-full bg-[#cfa660]/25 blur-2xl" />
          <svg viewBox="0 0 240 120" className="relative w-full h-full" fill="none">
            <circle cx="48" cy="24" r="2" fill="#f5e6c8" fillOpacity="0.7" />
            <circle cx="186" cy="22" r="2.2" fill="#f5e6c8" fillOpacity="0.72" />
            <circle cx="148" cy="46" r="1.6" fill="#e4b5c4" fillOpacity="0.8" />
            <circle cx="88" cy="20" r="1.4" fill="#fff6e0" fillOpacity="0.6" />
            <path d="M120 14l5 10.2 11.2 1.6-8.1 7.9 1.9 11.1L120 39.6l-10 5.2 1.9-11.1-8.1-7.9 11.2-1.6L120 14z" fill="#e6be72" />
            <path d="M72 42l3.4 6.8 7.4 1.1-5.3 5.2 1.2 7.3L72 59l-6.7 3.4 1.2-7.3-5.3-5.2 7.4-1.1L72 42z" fill="#e4b5c4" />
            <path d="M170 55l2.8 5.6 6.2.9-4.5 4.4 1.1 6.1-5.6-2.9-5.6 2.9 1.1-6.1-4.5-4.4 6.2-.9 2.8-5.6z" fill="#d4896c" />
            <path d="M84 91h72l-9 16H93l-9-16z" fill="#8e4a62" stroke="#f5eee6" strokeOpacity="0.65" strokeWidth="1.6" />
            <ellipse cx="120" cy="91" rx="36" ry="5.5" fill="#e6be72" fillOpacity="0.34" />
          </svg>
        </div>
      );

    case 'draw-guess':
      return (
        <div
          aria-hidden="true"
          className={`relative overflow-hidden bg-gradient-to-br from-[#e7f1e7] via-[#d9e7d7] to-[#c7dac4] dark:from-[#212d23] dark:via-[#1a231b] dark:to-[#131914] ${className}`}
        >
          <div className="pointer-events-none absolute -top-6 right-4 h-24 w-24 rounded-full bg-[#b5654d]/20 blur-2xl" />
          <svg viewBox="0 0 240 120" className="relative w-full h-full" fill="none">
            <rect x="40" y="16" width="160" height="88" rx="14" fill="currentColor" className="text-[#fffcf7] dark:text-[#232d25]" stroke="#6f8772" strokeOpacity="0.45" strokeWidth="1.6" />
            <path d="M64 80c20-34 46-30 58-4s32-12 48-34" stroke="#8e4a62" strokeWidth="3.8" strokeLinecap="round" />
            <circle cx="170" cy="40" r="6" fill="#cfa660" />
            <circle cx="66" cy="36" r="4" fill="#6f8772" fillOpacity="0.45" />
            <path d="M148 82l26-26 7 7-26 26-10 3 3-10z" fill="#b5654d" stroke="#fffbf7" strokeWidth="1.5" />
          </svg>
        </div>
      );

    case 'companion-quest':
      return (
        <div
          aria-hidden="true"
          className={`relative overflow-hidden bg-gradient-to-br from-[#f8e7e0] via-[#eed7ce] to-[#e1c0b4] dark:from-[#362420] dark:via-[#291b18] dark:to-[#1d1311] ${className}`}
        >
          <div className="pointer-events-none absolute bottom-0 left-1/2 -translate-x-1/2 h-24 w-44 rounded-full bg-[#cfa660]/25 blur-2xl" />
          <svg viewBox="0 0 240 120" className="relative w-full h-full" fill="none">
            <path d="M48 26c0-6 5-10 11-10h61v84H59c-6 0-11 4-11 8V26z" fill="currentColor" className="text-[#fffcf7] dark:text-[#2e211e]" stroke="#8e4a62" strokeOpacity="0.42" strokeWidth="1.5" />
            <path d="M192 26c0-6-5-10-11-10h-61v84h61c6 0 11 4 11 8V26z" fill="currentColor" className="text-[#fff8f0] dark:text-[#291d1a]" stroke="#a67c37" strokeOpacity="0.48" strokeWidth="1.5" />
            <path d="M64 42h38M64 56h44M64 70h30" stroke="#8e4a62" strokeOpacity="0.48" strokeWidth="2.2" strokeLinecap="round" />
            <path d="M136 42h36M136 56h40" stroke="#a67c37" strokeOpacity="0.52" strokeWidth="2.2" strokeLinecap="round" />
            <path d="M156 72l2.8 5.6 6.2.9-4.5 4.4 1.1 6.1-5.6-2.9-5.6 2.9 1.1-6.1-4.5-4.4 6.2-.9 2.8-5.6z" fill="#cfa660" />
          </svg>
        </div>
      );
  }
};
