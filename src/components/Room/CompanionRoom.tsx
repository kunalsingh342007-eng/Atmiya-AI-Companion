import React, { useState } from 'react';
import { AvatarState, RoomConfig } from '../../types/companion';
import dayRoomImg from '../../assets/images/atmiya_room_day_1798208533889.jpg';
import eveningRoomImg from '../../assets/images/atmiya_room_evening_1798208531146.jpg';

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
  const isEvening = envId === 'evening-lounge';
  const isIndigoLoft = envId === 'indigo-loft';
  const isCreamSolarium = envId === 'cream-solarium';
  const hasPhotoAsset = envId === 'sunlit-study' || envId === 'evening-lounge';
  const currentImgFailed = Boolean(imgFailed[envId]);

  const baseBgColor = isEvening
    ? '#231b1f'
    : isIndigoLoft
    ? '#231d2d'
    : isCreamSolarium
    ? '#eadccf'
    : '#dfd0c2';

  const imgScaleClass = prefersReducedMotion ? 'scale-[1.0]' : 'scale-[1.01]';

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
            className={`absolute inset-0 w-full h-full object-cover object-center brightness-[0.88] dark:brightness-[0.80] contrast-[1.03] saturate-[0.94] transition-all duration-700 ${imgScaleClass}`}
          />
        ) : (
          <>
            {/* Light mode: sunlit warm cream & walnut anime study */}
            <img
              src={dayRoomImg}
              alt="Sunlit warm cream and walnut anime study room with sheer curtains and cozy window seat"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed((prev) => ({ ...prev, [envId]: true }))}
              className={`dark:hidden absolute inset-0 w-full h-full object-cover object-center brightness-[0.91] contrast-[1.02] saturate-[0.94] transition-all duration-700 ${imgScaleClass}`}
            />
            {/* Dark mode: matching cozy evening anime study so the VRoid character blends naturally */}
            <img
              src={eveningRoomImg}
              alt="Cozy anime evening study room with warm fairy lights, walnut bookshelf, and twilight window"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed((prev) => ({ ...prev, [envId]: true }))}
              className={`hidden dark:block absolute inset-0 w-full h-full object-cover object-center brightness-[0.82] contrast-[1.03] saturate-[0.92] transition-all duration-700 ${imgScaleClass}`}
            />
          </>
        )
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
      ) : (
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{
            background: isEvening
              ? 'radial-gradient(circle at 25% 30%, rgba(244, 193, 140, 0.2), transparent 46%), linear-gradient(160deg, #3c3135 0%, #2d2428 48%, #1d171b 100%)'
              : 'radial-gradient(circle at 22% 28%, rgba(255, 240, 218, 0.56), transparent 50%), linear-gradient(160deg, #e7d9ca 0%, #d4c0b0 48%, #bfa999 100%)',
          }}
        />
      )}

      {/* Soft Warm Dusty-Plum & Amber Room Grade (dark mode — harmonizes with cream/espresso VRoid avatar) */}
      <div
        aria-hidden="true"
        className="hidden dark:block absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at 50% 42%, rgba(245, 203, 167, 0.11) 0%, rgba(74, 52, 56, 0.12) 42%, rgba(19, 14, 17, 0.54) 90%)',
        }}
      />

      {/* Light Mode Gentle Warm Window Vignette */}
      <div
        aria-hidden="true"
        className="dark:hidden absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(circle at 24% 26%, rgba(255, 246, 232, 0.16), transparent 48%), radial-gradient(circle at 50% 44%, transparent 46%, rgba(58, 41, 34, 0.18) 100%)',
        }}
      />

      {/* Soft Center Depth-Separation Halo so Avatar Sits Naturally in Room */}
      <div
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            'radial-gradient(ellipse 38% 54% at 50% 52%, rgba(24, 16, 18, 0.22) 0%, transparent 72%)',
        }}
      />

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
