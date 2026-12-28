import React, { useState } from 'react';
import { AvatarState, RoomConfig } from '../../types/companion';
import dayRoomImg from '../../assets/images/atmiya_room_day_1798208533889.jpg';
import eveningRoomImg from '../../assets/images/atmiya_room_evening_1798208531146.jpg';
import { resolveEnvironmentProfile } from '../Avatar/environmentRegistry';

interface CompanionRoomProps {
  roomConfig?: RoomConfig;
  avatarState: AvatarState;
  prefersReducedMotion?: boolean;
  children?: React.ReactNode;
}

export const CompanionRoom: React.FC<CompanionRoomProps> = ({
  roomConfig = { environment: 'sunlit-study', lightingMood: 'natural' },
  avatarState,
  prefersReducedMotion = false,
  children,
}) => {
  const [imgFailed, setImgFailed] = useState<Record<string, boolean>>({});

  const envId = roomConfig.environment || 'sunlit-study';
  const envProfile = resolveEnvironmentProfile(envId, true, {
    lightingMood: roomConfig.lightingMood,
  });
  const lightEnvProfile = resolveEnvironmentProfile(envId, false, {
    lightingMood: roomConfig.lightingMood,
  });
  const isEvening = envId === 'evening-lounge';
  const isLibrary = envId === 'library';
  const isGarden = envId === 'garden';
  const isNightSky = envId === 'night-sky';
  const isIndigoLoft = envId === 'indigo-loft';
  const isCreamSolarium = envId === 'cream-solarium';
  const isNeutralStudio = envId === 'neutral-studio';
  const hasPhotoAsset = envProfile.hasPhotoBackdrop;
  const currentImgFailed = Boolean(imgFailed[envId]);

  const baseBgColor = envProfile.backdropColor;

  const imgScaleClass = 'scale-[1.0]';

  return (
    <div
      className="relative h-full w-full overflow-hidden select-none"
      style={{ backgroundColor: baseBgColor }}
    >
      {/* Room Backdrop Layer */}
      {hasPhotoAsset && !currentImgFailed ? (
        isEvening ? (
          <img
            src={eveningRoomImg}
            alt="Cozy anime evening study room with warm fairy lights, walnut bookshelf, and twilight window"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed((prev) => ({ ...prev, [envId]: true }))}
            className={`absolute inset-0 w-full h-full object-cover object-[55%_bottom] md:object-[52%_bottom] brightness-[0.88] dark:brightness-[0.80] contrast-[1.03] saturate-[0.94] transition-all duration-700 ${imgScaleClass}`}
          />
        ) : (
          <>
            {/* Light mode: sunlit warm cream & walnut anime study framed so open rug sits beneath avatar */}
            <img
              src={dayRoomImg}
              alt="Sunlit warm cream and walnut anime study room with sheer curtains and cozy window seat"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed((prev) => ({ ...prev, [envId]: true }))}
              className={`dark:hidden absolute inset-0 w-full h-full object-cover object-[78%_bottom] md:object-[76%_bottom] brightness-[0.91] contrast-[1.02] saturate-[0.94] transition-all duration-700 ${imgScaleClass}`}
            />
            {/* Dark mode: matching cozy evening anime study so the VRoid character blends naturally */}
            <img
              src={eveningRoomImg}
              alt="Cozy anime evening study room with warm fairy lights, walnut bookshelf, and twilight window"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed((prev) => ({ ...prev, [envId]: true }))}
              className={`hidden dark:block absolute inset-0 w-full h-full object-cover object-[55%_bottom] md:object-[52%_bottom] brightness-[0.82] contrast-[1.03] saturate-[0.92] transition-all duration-700 ${imgScaleClass}`}
            />
          </>
        )
      ) : isLibrary ? (
        /* Quiet Walnut Library */
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 22% 28%, rgba(244, 198, 138, 0.2), transparent 46%), radial-gradient(circle at 78% 24%, rgba(208, 152, 108, 0.14), transparent 48%), linear-gradient(168deg, #2d1f18 0%, #3d2a20 42%, #1a120e 100%)',
          }}
        >
          <svg
            viewBox="0 0 1200 720"
            preserveAspectRatio="xMidYMid slice"
            className="w-full h-full opacity-40"
          >
            {/* Left & Right Bookshelves */}
            <rect x="30" y="60" width="250" height="600" rx="8" fill="#1d130e" fillOpacity="0.65" stroke="#8f6b4a" strokeOpacity="0.3" strokeWidth="2" />
            <rect x="920" y="60" width="250" height="600" rx="8" fill="#1d130e" fillOpacity="0.65" stroke="#8f6b4a" strokeOpacity="0.3" strokeWidth="2" />
            {[160, 260, 360, 460, 560].map((y) => (
              <g key={y}>
                <line x1="36" y1={y} x2="274" y2={y} stroke="#a67c52" strokeOpacity="0.32" strokeWidth="4" />
                <line x1="926" y1={y} x2="1164" y2={y} stroke="#a67c52" strokeOpacity="0.32" strokeWidth="4" />
                <rect x="52" y={y - 52} width="16" height="50" rx="2" fill="#7c4a46" fillOpacity="0.55" />
                <rect x="72" y={y - 44} width="14" height="42" rx="2" fill="#5e6b52" fillOpacity="0.5" />
                <rect x="90" y={y - 56} width="18" height="54" rx="2" fill="#b38858" fillOpacity="0.45" />
                <rect x="945" y={y - 48} width="15" height="46" rx="2" fill="#6b505c" fillOpacity="0.55" />
                <rect x="965" y={y - 58} width="17" height="56" rx="2" fill="#8f6848" fillOpacity="0.5" />
              </g>
            ))}
            {/* Arched Reading Window */}
            <path d="M430 500 L430 220 A170 170 0 0 1 770 220 L770 500 Z" fill="#181214" fillOpacity="0.3" stroke="#d4af78" strokeOpacity="0.22" strokeWidth="2.5" />
            <ellipse cx="600" cy="680" rx="480" ry="70" fill="#120c09" fillOpacity="0.52" />
          </svg>
        </div>
      ) : isGarden ? (
        /* Sunlit Blossom Garden */
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 26% 20%, rgba(255, 248, 228, 0.72), transparent 50%), radial-gradient(circle at 76% 32%, rgba(235, 192, 198, 0.28), transparent 46%), linear-gradient(180deg, #dde7d7 0%, #c8d7be 54%, #9bb08f 100%)',
          }}
        >
          <svg
            viewBox="0 0 1200 720"
            preserveAspectRatio="xMidYMid slice"
            className="w-full h-full opacity-45"
          >
            <path d="M0 540 Q300 470 600 535 T1200 505 L1200 720 L0 720 Z" fill="#718464" fillOpacity="0.4" />
            <path d="M0 585 Q340 520 680 580 T1200 560 L1200 720 L0 720 Z" fill="#596d4e" fillOpacity="0.42" />
            <path d="M360 540 L360 250 A240 240 0 0 1 840 250 L840 540" fill="none" stroke="#859676" strokeOpacity="0.4" strokeWidth="4" />
            <circle cx="240" cy="180" r="120" fill="#f3d6db" fillOpacity="0.28" />
            <circle cx="960" cy="210" r="140" fill="#f3d6db" fillOpacity="0.26" />
          </svg>
        </div>
      ) : isNightSky ? (
        /* Starlight Terrace */
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 72% 24%, rgba(252, 231, 190, 0.14), transparent 36%), radial-gradient(circle at 26% 32%, rgba(164, 146, 200, 0.16), transparent 50%), linear-gradient(178deg, #131020 0%, #201a34 52%, #181326 100%)',
          }}
        >
          <svg
            viewBox="0 0 1200 720"
            preserveAspectRatio="xMidYMid slice"
            className="w-full h-full opacity-55"
          >
            {[
              [140, 120, 2.2],
              [260, 86, 1.6],
              [390, 175, 2.0],
              [520, 94, 1.5],
              [670, 140, 2.2],
              [840, 110, 1.8],
              [980, 195, 2.1],
              [1090, 105, 1.6],
              [190, 260, 1.5],
              [470, 280, 1.7],
              [780, 265, 1.4],
              [1040, 310, 1.9],
            ].map(([cx, cy, r], idx) => (
              <circle key={idx} cx={cx} cy={cy} r={r} fill="#fff3dc" fillOpacity="0.82" />
            ))}
            <path d="M0 590 Q360 545 640 578 T1200 562 L1200 720 L0 720 Z" fill="#120e1c" fillOpacity="0.7" />
          </svg>
        </div>
      ) : isIndigoLoft ? (
        /* Dusty Twilight Loft (unlocked at 25 XP) */
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 24% 26%, rgba(244, 200, 170, 0.16), transparent 46%), radial-gradient(circle at 78% 28%, rgba(167, 139, 175, 0.18), transparent 48%), radial-gradient(circle at 50% 82%, rgba(214, 158, 138, 0.12), transparent 54%), linear-gradient(165deg, #272030 0%, #3a2d3d 44%, #18131a 100%)',
          }}
        >
          {/* Architectural Skylight Window Frame */}
          <svg
            viewBox="0 0 1200 720"
            preserveAspectRatio="xMidYMid slice"
            className="w-full h-full opacity-35"
          >
            <rect x="85" y="70" width="310" height="390" rx="22" fill="#171219" fillOpacity="0.45" stroke="#d8b9a8" strokeOpacity="0.3" strokeWidth="3" />
            <line x1="240" y1="70" x2="240" y2="460" stroke="#d8b9a8" strokeOpacity="0.24" strokeWidth="2.5" />
            <line x1="85" y1="255" x2="395" y2="255" stroke="#d8b9a8" strokeOpacity="0.24" strokeWidth="2.5" />
            <circle cx="165" cy="150" r="24" fill="#fde6c4" fillOpacity="0.72" />
            <circle cx="315" cy="135" r="2.5" fill="#fff2e2" />
            <circle cx="290" cy="190" r="2" fill="#fff2e2" />
            <circle cx="145" cy="215" r="2" fill="#fff2e2" />
            <rect x="820" y="130" width="290" height="440" rx="18" fill="#231a26" fillOpacity="0.42" stroke="#c8a6b4" strokeOpacity="0.22" strokeWidth="2" />
            <line x1="820" y1="245" x2="1110" y2="245" stroke="#c8a6b4" strokeOpacity="0.22" strokeWidth="2" />
            <line x1="820" y1="365" x2="1110" y2="365" stroke="#c8a6b4" strokeOpacity="0.22" strokeWidth="2" />
            <ellipse cx="600" cy="670" rx="460" ry="75" fill="#120d13" fillOpacity="0.45" />
          </svg>
        </div>
      ) : isCreamSolarium ? (
        /* Warm Cream Solarium (unlocked at 50 XP) */
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 24% 24%, rgba(255, 241, 224, 0.72), transparent 50%), radial-gradient(circle at 80% 30%, rgba(226, 182, 168, 0.28), transparent 48%), linear-gradient(160deg, #eadfd2 0%, #dccbbe 48%, #c9b5a6 100%)',
          }}
        >
          <svg
            viewBox="0 0 1200 720"
            preserveAspectRatio="xMidYMid slice"
            className="w-full h-full opacity-35"
          >
            <path d="M90 480 L90 210 A160 160 0 0 1 410 210 L410 480 Z" fill="#fff6eb" fillOpacity="0.52" stroke="#9e8270" strokeOpacity="0.42" strokeWidth="3" />
            <line x1="250" y1="50" x2="250" y2="480" stroke="#9e8270" strokeOpacity="0.32" strokeWidth="2.5" />
            <line x1="90" y1="265" x2="410" y2="265" stroke="#9e8270" strokeOpacity="0.32" strokeWidth="2.5" />
            <path d="M840 480 L840 210 A140 140 0 0 1 1120 210 L1120 480 Z" fill="#fff6eb" fillOpacity="0.42" stroke="#9e8270" strokeOpacity="0.32" strokeWidth="3" />
            <ellipse cx="600" cy="670" rx="500" ry="85" fill="#7c6352" fillOpacity="0.2" />
          </svg>
        </div>
      ) : isNeutralStudio ? (
        /* Neutral Studio calibrated cyclorama fallback (used when WebGL is unavailable) */
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{
            background: `radial-gradient(circle at ${lightEnvProfile.keyLightCssOrigin}, rgba(255, 255, 255, 0.22), transparent 55%), linear-gradient(180deg, ${lightEnvProfile.horizonColor} 0%, ${lightEnvProfile.backdropColor} 100%)`,
          }}
        />
      ) : (
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{
            background: isEvening
              ? `radial-gradient(circle at ${envProfile.keyLightCssOrigin}, rgba(244, 193, 140, 0.2), transparent 46%), linear-gradient(160deg, #3c3135 0%, #2d2428 48%, #1d171b 100%)`
              : `radial-gradient(circle at ${lightEnvProfile.keyLightCssOrigin}, rgba(255, 240, 218, 0.56), transparent 50%), linear-gradient(160deg, #e7d9ca 0%, #d4c0b0 48%, #bfa999 100%)`,
          }}
        />
      )}

      {/* Soft Warm Dusty-Plum & Amber Room Grade (skipped for neutral studio so color inspection stays accurate) */}
      {!isNeutralStudio && (
        <div
          aria-hidden="true"
          className="hidden dark:block absolute inset-0 pointer-events-none"
          style={{
            background: `radial-gradient(circle at ${envProfile.keyLightCssOrigin}, rgba(245, 203, 167, 0.13) 0%, rgba(74, 52, 56, 0.10) 42%, rgba(19, 14, 17, 0.54) 90%)`,
          }}
        />
      )}

      {/* Light Mode Gentle Window Vignette aligned with key light origin */}
      {!isNeutralStudio && (
        <div
          aria-hidden="true"
          className="dark:hidden absolute inset-0 pointer-events-none"
          style={{
            background: `radial-gradient(circle at ${lightEnvProfile.keyLightCssOrigin}, rgba(255, 246, 232, 0.18), transparent 48%), radial-gradient(circle at 50% 44%, transparent 46%, rgba(58, 41, 34, 0.18) 100%)`,
          }}
        />
      )}

      {/* Soft Center Depth-Separation Halo so Avatar Sits Naturally in Room */}
      {!isNeutralStudio && (
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'radial-gradient(ellipse 38% 54% at 50% 52%, rgba(24, 16, 18, 0.20) 0%, transparent 72%)',
          }}
        />
      )}

      {/* Responsive State Lighting Tint (muted & warm-harmonized) */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none transition-opacity duration-500"
        style={{
          background:
            avatarState === 'listening'
              ? 'radial-gradient(circle at 50% 46%, rgba(103, 200, 214, 0.16), transparent 58%)'
              : avatarState === 'preparing_audio'
              ? 'radial-gradient(circle at 50% 46%, rgba(147, 197, 235, 0.12), transparent 58%)'
              : avatarState === 'speaking'
              ? 'radial-gradient(circle at 50% 46%, rgba(226, 168, 142, 0.18), transparent 58%)'
              : avatarState === 'thinking'
              ? 'radial-gradient(circle at 50% 46%, rgba(245, 196, 120, 0.14), transparent 58%)'
              : 'none',
        }}
      />

      {/* Subtle Top & Bottom Legibility Vignettes */}
      <div
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-[#2b1f1c]/16 dark:from-[#120d10]/68 to-transparent pointer-events-none"
      />
      <div
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-[#2b1f1c]/22 dark:from-[#120d10]/82 via-transparent to-transparent pointer-events-none"
      />

      {/* Room Foreground Content Layer */}
      <div className="relative z-10 flex flex-col h-full w-full">
        {children}
      </div>
    </div>
  );
};
