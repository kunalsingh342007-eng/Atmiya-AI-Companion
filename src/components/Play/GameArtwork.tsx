import React from 'react';
import type { ActiveGameId } from '../../types/companion';

/**
 * Hand-crafted warm anime editorial SVG motifs for each of the 9 games.
 * Matches Ātmiya's ivory/espresso, rose-plum, terracotta, and antique gold palette.
 * Zero external image dependencies — instant rendering and crisp in both themes.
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
          className={`relative overflow-hidden bg-gradient-to-br from-[#f6e8ee] via-[#efe1e6] to-[#e9d5de] dark:from-[#302028] dark:via-[#261a20] dark:to-[#1d1418] ${className}`}
        >
          <svg viewBox="0 0 240 120" className="w-full h-full" fill="none">
            <rect x="44" y="20" width="52" height="72" rx="10" transform="rotate(-9 44 20)" fill="currentColor" className="text-white/90 dark:text-[#2f2329]" stroke="#8e4a62" strokeOpacity="0.35" strokeWidth="1.5" />
            <rect x="94" y="24" width="52" height="72" rx="10" fill="#8e4a62" fillOpacity="0.92" />
            <text x="120" y="67" textAnchor="middle" fill="#fff8f2" fontSize="26" fontFamily="serif">आ</text>
            <rect x="148" y="18" width="52" height="72" rx="10" transform="rotate(8 148 18)" fill="currentColor" className="text-white/90 dark:text-[#2f2329]" stroke="#cfa660" strokeOpacity="0.55" strokeWidth="1.5" />
            <circle cx="170" cy="54" r="11" stroke="#a67c37" strokeWidth="2" />
            <circle cx="170" cy="54" r="3" fill="#a67c37" />
          </svg>
        </div>
      );

    case 'guess-character':
      return (
        <div
          aria-hidden="true"
          className={`relative overflow-hidden bg-gradient-to-br from-[#f4e9ec] via-[#e9dce2] to-[#dfd0d8] dark:from-[#2d212b] dark:via-[#231922] dark:to-[#1a131a] ${className}`}
        >
          <svg viewBox="0 0 240 120" className="w-full h-full" fill="none">
            <circle cx="84" cy="48" r="18" fill="#5f4141" fillOpacity="0.55" />
            <path d="M58 98c0-18 12-30 26-30s26 12 26 30" fill="#5f4141" fillOpacity="0.45" />
            <circle cx="156" cy="48" r="18" fill="#473b59" fillOpacity="0.6" />
            <path d="M130 98c0-18 12-30 26-30s26 12 26 30" fill="#473b59" fillOpacity="0.5" />
            <circle cx="120" cy="42" r="22" fill="#8e4a62" />
            <path d="M88 102c0-21 14-35 32-35s32 14 32 35" fill="#8e4a62" fillOpacity="0.88" />
            <text x="120" y="50" textAnchor="middle" fill="#fffaf4" fontSize="22" fontWeight="700">?</text>
          </svg>
        </div>
      );

    case 'rock-paper-scissors':
      return (
        <div
          aria-hidden="true"
          className={`relative overflow-hidden bg-gradient-to-br from-[#f7ebe3] via-[#f1dfd3] to-[#ead1c1] dark:from-[#31221d] dark:via-[#261b17] dark:to-[#1d1412] ${className}`}
        >
          <svg viewBox="0 0 240 120" className="w-full h-full" fill="none">
            <circle cx="70" cy="60" r="22" fill="#b5654d" fillOpacity="0.22" stroke="#b5654d" strokeWidth="2" />
            <circle cx="70" cy="60" r="10" fill="#b5654d" fillOpacity="0.85" />
            <rect x="102" y="39" width="36" height="42" rx="6" fill="currentColor" className="text-white/90 dark:text-[#2e2320]" stroke="#8e4a62" strokeWidth="2" />
            <path d="M111 54h18M111 64h12" stroke="#8e4a62" strokeWidth="2" strokeLinecap="round" />
            <circle cx="170" cy="60" r="22" fill="#cfa660" fillOpacity="0.22" stroke="#a67c37" strokeWidth="2" />
            <path d="M161 51l18 18M179 51l-18 18" stroke="#a67c37" strokeWidth="2.5" strokeLinecap="round" />
          </svg>
        </div>
      );

    case 'word-quest':
      return (
        <div
          aria-hidden="true"
          className={`relative overflow-hidden bg-gradient-to-br from-[#f7f1e3] via-[#f0e6cf] to-[#e7d8b9] dark:from-[#2d2518] dark:via-[#241d13] dark:to-[#1b160f] ${className}`}
        >
          <svg viewBox="0 0 240 120" className="w-full h-full" fill="none">
            {['Q', 'U', 'E', 'S', 'T'].map((ch, i) => (
              <g key={ch} transform={`translate(${42 + i * 32}, ${i % 2 === 0 ? 42 : 48})`}>
                <rect width="26" height="32" rx="6" fill={i === 2 ? '#a67c37' : 'rgba(255,252,247,0.92)'} stroke="#a67c37" strokeOpacity={i === 2 ? 1 : 0.45} strokeWidth="1.5" />
                <text x="13" y="21" textAnchor="middle" fill={i === 2 ? '#fffbf7' : '#3a2c1d'} fontSize="14" fontWeight="700">
                  {ch}
                </text>
              </g>
            ))}
            <path d="M52 92h136" stroke="#a67c37" strokeOpacity="0.35" strokeWidth="1.5" strokeDasharray="4 4" />
          </svg>
        </div>
      );

    case 'tic-tac-toe':
      return (
        <div
          aria-hidden="true"
          className={`relative overflow-hidden bg-gradient-to-br from-[#ececef] via-[#e2e2e8] to-[#d6d7e0] dark:from-[#23252d] dark:via-[#1c1d24] dark:to-[#15161c] ${className}`}
        >
          <svg viewBox="0 0 240 120" className="w-full h-full" fill="none">
            <path d="M104 22v76M136 22v76M76 48h88M76 72h88" stroke="#6d646b" strokeOpacity="0.45" strokeWidth="2.5" strokeLinecap="round" />
            <path d="M84 30l12 12M96 30L84 42" stroke="#8e4a62" strokeWidth="3" strokeLinecap="round" />
            <path d="M114 54l12 12M126 54l-12 12" stroke="#8e4a62" strokeWidth="3" strokeLinecap="round" />
            <path d="M144 78l12 12M156 78l-12 12" stroke="#8e4a62" strokeWidth="3" strokeLinecap="round" />
            <circle cx="150" cy="36" r="8" stroke="#b5654d" strokeWidth="3" />
            <circle cx="90" cy="84" r="8" stroke="#b5654d" strokeWidth="3" />
            <path d="M82 28l76 64" stroke="#cfa660" strokeWidth="2.5" strokeLinecap="round" strokeOpacity="0.8" />
          </svg>
        </div>
      );

    case 'quiz-duel':
      return (
        <div
          aria-hidden="true"
          className={`relative overflow-hidden bg-gradient-to-br from-[#f3e8ee] via-[#e8dbe3] to-[#decbd6] dark:from-[#2c1f29] dark:via-[#221820] dark:to-[#191218] ${className}`}
        >
          <svg viewBox="0 0 240 120" className="w-full h-full" fill="none">
            <rect x="44" y="28" width="66" height="64" rx="12" fill="currentColor" className="text-white/90 dark:text-[#2a2027]" stroke="#8e4a62" strokeOpacity="0.4" strokeWidth="1.5" />
            <rect x="130" y="28" width="66" height="64" rx="12" fill="currentColor" className="text-white/90 dark:text-[#2a2027]" stroke="#b5654d" strokeOpacity="0.45" strokeWidth="1.5" />
            <text x="77" y="68" textAnchor="middle" fill="#8e4a62" fontSize="22" fontWeight="700">P1</text>
            <text x="163" y="68" textAnchor="middle" fill="#b5654d" fontSize="22" fontWeight="700">P2</text>
            <circle cx="120" cy="60" r="14" fill="#a67c37" />
            <text x="120" y="65" textAnchor="middle" fill="#fffaf4" fontSize="11" fontWeight="700">VS</text>
          </svg>
        </div>
      );

    case 'star-catcher':
      return (
        <div
          aria-hidden="true"
          className={`relative overflow-hidden bg-gradient-to-br from-[#2d2233] via-[#221a28] to-[#19131d] ${className}`}
        >
          <svg viewBox="0 0 240 120" className="w-full h-full" fill="none">
            <circle cx="62" cy="30" r="2" fill="#f5e6c8" fillOpacity="0.6" />
            <circle cx="178" cy="26" r="2.2" fill="#f5e6c8" fillOpacity="0.65" />
            <circle cx="145" cy="48" r="1.5" fill="#e4b5c4" fillOpacity="0.7" />
            <path d="M120 18l4.5 9.2 10.1 1.5-7.3 7.1 1.7 10.1L120 41l-9 4.9 1.7-10.1-7.3-7.1 10.1-1.5L120 18z" fill="#cfa660" />
            <path d="M74 44l3 6 6.5 1-4.7 4.6 1.1 6.5L74 59l-5.9 3.1 1.1-6.5-4.7-4.6 6.5-1 3-6z" fill="#e4b5c4" />
            <path d="M168 58l2.5 5 5.5.8-4 3.9.9 5.5-4.9-2.6-4.9 2.6.9-5.5-4-3.9 5.5-.8 2.5-5z" fill="#d4896c" />
            <path d="M88 92h64l-8 14H96l-8-14z" fill="#8e4a62" stroke="#f5eee6" strokeOpacity="0.6" strokeWidth="1.5" />
            <ellipse cx="120" cy="92" rx="32" ry="5" fill="#cfa660" fillOpacity="0.28" />
          </svg>
        </div>
      );

    case 'draw-guess':
      return (
        <div
          aria-hidden="true"
          className={`relative overflow-hidden bg-gradient-to-br from-[#ebf0ea] via-[#e1e8df] to-[#d5dfd2] dark:from-[#1f2621] dark:via-[#191f1b] dark:to-[#131815] ${className}`}
        >
          <svg viewBox="0 0 240 120" className="w-full h-full" fill="none">
            <rect x="44" y="18" width="152" height="84" rx="12" fill="currentColor" className="text-[#fffcf7] dark:text-[#232b25]" stroke="#6f8772" strokeOpacity="0.4" strokeWidth="1.5" />
            <path d="M68 78c18-32 42-28 54-4s32-12 46-32" stroke="#8e4a62" strokeWidth="3.5" strokeLinecap="round" />
            <circle cx="168" cy="42" r="5" fill="#cfa660" />
            <path d="M148 80l24-24 6 6-24 24-9 3 3-9z" fill="#b5654d" stroke="#fffbf7" strokeWidth="1.5" />
          </svg>
        </div>
      );

    case 'companion-quest':
      return (
        <div
          aria-hidden="true"
          className={`relative overflow-hidden bg-gradient-to-br from-[#f4e8e3] via-[#eadad3] to-[#dfc8bf] dark:from-[#2d201e] dark:via-[#231918] dark:to-[#1a1312] ${className}`}
        >
          <svg viewBox="0 0 240 120" className="w-full h-full" fill="none">
            <path d="M52 28c0-6 5-10 11-10h57v80H63c-6 0-11 4-11 8V28z" fill="currentColor" className="text-[#fffcf7] dark:text-[#2b201e]" stroke="#8e4a62" strokeOpacity="0.4" strokeWidth="1.5" />
            <path d="M188 28c0-6-5-10-11-10h-57v80h57c6 0 11 4 11 8V28z" fill="currentColor" className="text-[#fff8f0] dark:text-[#261d1b]" stroke="#a67c37" strokeOpacity="0.45" strokeWidth="1.5" />
            <path d="M66 42h36M66 56h42M66 70h28" stroke="#8e4a62" strokeOpacity="0.45" strokeWidth="2" strokeLinecap="round" />
            <path d="M136 42h34M136 56h38" stroke="#a67c37" strokeOpacity="0.5" strokeWidth="2" strokeLinecap="round" />
            <path d="M154 72l2.5 5 5.5.8-4 3.9.9 5.5-4.9-2.6-4.9 2.6.9-5.5-4-3.9 5.5-.8 2.5-5z" fill="#cfa660" />
          </svg>
        </div>
      );
  }
};
