import React from 'react';
import { AvatarEmotion, AvatarState } from '../../types/companion';
import type { AvatarGesture } from '../Avatar/expressionRig';
import { Hand, Mic } from 'lucide-react';

interface InteractionBarProps {
  avatarState: AvatarState;
  onTalk: () => void;
  onQuickReaction: (
    emotion: AvatarEmotion,
    label: string,
    line: string,
    gesture?: AvatarGesture
  ) => void;
}

export const InteractionBar: React.FC<InteractionBarProps> = ({
  avatarState,
  onTalk,
  onQuickReaction,
}) => {
  const isListening = avatarState === 'listening';
  const isBusy = avatarState === 'thinking' || avatarState === 'preparing_audio';
  const isSpeaking = avatarState === 'speaking';

  return (
    <div className="relative z-20 w-full max-w-md mx-auto px-3 sm:px-5 pb-1 flex items-center justify-center gap-2.5 sm:gap-3 pointer-events-auto shrink-0">
      {/* Primary Action: Talk */}
      <button
        type="button"
        onClick={onTalk}
        disabled={isBusy}
        aria-pressed={isListening}
        className={`min-h-[44px] min-w-[116px] sm:min-w-[136px] px-5 sm:px-7 rounded-full text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition cursor-pointer whitespace-nowrap shrink-0 active:scale-[0.97] disabled:opacity-55 disabled:cursor-not-allowed ${
          isListening
            ? 'bg-[#a85540] hover:bg-[#944734] text-white shadow-lg ring-2 ring-[#d4896c]/55'
            : 'atmiya-btn-primary'
        }`}
      >
        <Mic className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>{isListening ? 'Send Voice' : 'Talk'}</span>
      </button>

      {/* Primary Action: Wave */}
      <button
        type="button"
        disabled={isBusy || isSpeaking}
        onClick={() =>
          onQuickReaction(
            'happy',
            'Waved hello to Ātmiya',
            'Namaste! Great to see you. How is your energy today?',
            'wave'
          )
        }
        className="min-h-[44px] min-w-[104px] sm:min-w-[120px] px-4 sm:px-6 rounded-full atmiya-glass-interactive text-[var(--text-primary)] text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0 active:scale-[0.97] disabled:opacity-45 disabled:cursor-not-allowed"
      >
        <Hand className="w-4 h-4 text-[var(--accent-warm)] shrink-0" aria-hidden="true" />
        <span>Wave</span>
      </button>
    </div>
  );
};
