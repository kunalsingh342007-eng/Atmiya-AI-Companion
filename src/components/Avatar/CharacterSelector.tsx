import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AvatarEmotion,
  CharacterMotionSettings,
} from '../../types/companion';
import type { GlbInspectionReport } from './RealisticAvatar';
import {
  AVATAR_CHARACTERS,
  AvatarCharacterConfig,
  AvatarCharacterId,
  resolveCharacterOrFallback,
} from './characterRegistry';
import { getCharacterPortraitUrl } from './characterPortraits';
import { ArrowRight, Check, Volume2, X } from 'lucide-react';

interface CharacterPortraitImageProps {
  character: AvatarCharacterConfig;
  className?: string;
}

const CharacterPortraitImage: React.FC<CharacterPortraitImageProps> = ({
  character,
  className = '',
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const src = useMemo(() => getCharacterPortraitUrl(character.id), [character.id]);

  if (imgFailed) {
    return (
      <div
        className={`flex flex-col items-center justify-center text-white/90 select-none ${className}`}
        style={{
          background: `linear-gradient(155deg, ${character.palette.backdropFrom}, ${character.palette.backdropTo})`,
        }}
        role="img"
        aria-label={`${character.name} portrait preview`}
      >
        <span className="font-display text-4xl tracking-tight">आ</span>
        <span className="mt-1.5 text-xs font-medium opacity-85">{character.shortName}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={`${character.name} character portrait`}
      referrerPolicy="no-referrer"
      onError={() => setImgFailed(true)}
      className={`object-cover object-top ${className}`}
    />
  );
};

function getModelDisplayLabel(character: AvatarCharacterConfig): string {
  switch (character.id) {
    case 'atmiya-original':
      return 'Atmiya Model';
    case 'atmiya-b':
      return 'Atmiyan Model B';
    case 'atmiya-c':
      return 'Atmiyan Model C';
    default:
      return character.name;
  }
}

function getVoiceIdentityText(character: AvatarCharacterConfig): string {
  const voiceName = character.voiceProfile.geminiVoiceByLanguage.auto;
  const delivery =
    character.voiceProfile.preference === 'masculine' ? 'Male voice' : 'Female voice';
  return `${delivery} · ${voiceName}`;
}

export interface CharacterSelectorProps {
  selectedCharacterId?: string;
  glbModelPath?: string;
  /** Kept optional for caller compatibility; Motion Settings UI has been removed. */
  characterPreferences?: Partial<Record<string, CharacterMotionSettings>>;
  glbInspection?: GlbInspectionReport | null;
  previewEmotion?: AvatarEmotion | null;
  onSelectCharacter: (characterId: AvatarCharacterId) => void;
  /** Kept optional for caller compatibility; Motion Settings UI has been removed. */
  onUpdateMotionSettings?: (
    characterId: AvatarCharacterId,
    settings: CharacterMotionSettings
  ) => void;
  onSelectPreviewEmotion?: (emotion: AvatarEmotion | null) => void;
  onPreviewGreeting?: () => void;
  onPreviewSpeaking?: () => void;
  onOpenCustomize?: () => void;
  onClose?: () => void;
  compact?: boolean;
}

export const CharacterSelector: React.FC<CharacterSelectorProps> = ({
  selectedCharacterId,
  glbModelPath,
  onSelectCharacter,
  onOpenCustomize,
  onClose,
}) => {
  const activeCharacter = useMemo(
    () => resolveCharacterOrFallback(selectedCharacterId, glbModelPath),
    [selectedCharacterId, glbModelPath]
  );

  const [pendingId, setPendingId] = useState<AvatarCharacterId>(activeCharacter.id);
  const [justSelectedId, setJustSelectedId] = useState<AvatarCharacterId | null>(null);
  const carouselRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<Partial<Record<AvatarCharacterId, HTMLButtonElement | null>>>({});

  useEffect(() => {
    setPendingId(activeCharacter.id);
  }, [activeCharacter.id]);

  useEffect(() => {
    if (!justSelectedId) return;
    const t = window.setTimeout(() => setJustSelectedId(null), 550);
    return () => window.clearTimeout(t);
  }, [justSelectedId]);

  const pendingCharacter = useMemo(
    () => resolveCharacterOrFallback(pendingId),
    [pendingId]
  );

  const isPendingAlreadyActive = pendingCharacter.id === activeCharacter.id;

  const selectCard = (id: AvatarCharacterId, scrollIntoView = false) => {
    setPendingId(id);
    setJustSelectedId(id);
    onSelectCharacter(id);
    if (scrollIntoView) {
      cardRefs.current[id]?.scrollIntoView({
        behavior: 'smooth',
        inline: 'center',
        block: 'nearest',
      });
    }
  };

  const handleCardKeyDown = (e: React.KeyboardEvent, idx: number) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      const next = AVATAR_CHARACTERS[(idx + 1) % AVATAR_CHARACTERS.length];
      selectCard(next.id, true);
      cardRefs.current[next.id]?.focus();
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      const prev =
        AVATAR_CHARACTERS[(idx - 1 + AVATAR_CHARACTERS.length) % AVATAR_CHARACTERS.length];
      selectCard(prev.id, true);
      cardRefs.current[prev.id]?.focus();
    }
  };

  const handleConfirmEnter = () => {
    if (!isPendingAlreadyActive) {
      onSelectCharacter(pendingCharacter.id);
    }
    onClose?.();
  };

  return (
    <div className="w-full space-y-4 sm:space-y-5 text-[var(--text-primary)]">
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <h2 className="text-lg sm:text-xl font-bold tracking-tight text-[var(--text-primary)] [text-wrap:balance]">
            Choose your companion
          </h2>
          <p className="text-xs sm:text-[13px] text-[var(--text-muted)] leading-snug">
            Each companion keeps its own appearance, personality, and assigned voice.
          </p>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close character selector"
            className="min-h-[44px] min-w-[44px] h-11 w-11 rounded-full border border-[var(--border-hairline)] bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center justify-center shrink-0 cursor-pointer transition-colors active:scale-95"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Mobile Swipeable Carousel / Tablet & Desktop 3-Column Grid */}
      <div
        ref={carouselRef}
        role="radiogroup"
        aria-label="Available companions"
        className="flex gap-3 overflow-x-auto snap-x snap-mandatory pb-1 -mx-1 px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:mx-0 sm:px-0 sm:pb-0 sm:grid sm:grid-cols-3 sm:gap-4 sm:overflow-visible"
      >
        {AVATAR_CHARACTERS.map((character, idx) => {
          const isSelected = character.id === pendingCharacter.id;
          const isPulsing = justSelectedId === character.id;
          const modelLabel = getModelDisplayLabel(character);
          const voiceText = getVoiceIdentityText(character);

          return (
            <button
              key={character.id}
              ref={(el) => {
                cardRefs.current[character.id] = el;
              }}
              type="button"
              role="radio"
              aria-checked={isSelected}
              tabIndex={isSelected ? 0 : -1}
              onKeyDown={(e) => handleCardKeyDown(e, idx)}
              onClick={() => selectCard(character.id, false)}
              className={`group relative shrink-0 w-[76%] max-w-[268px] sm:w-auto sm:max-w-none snap-center text-left rounded-2xl overflow-hidden flex flex-col border transition-all duration-200 cursor-pointer active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)] ${
                isSelected
                  ? 'border-[var(--accent-primary)] bg-[var(--bg-elevated)] shadow-md ring-2 ring-[var(--accent-border)]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-surface)] hover:border-[var(--accent-border)]'
              } ${isPulsing ? 'scale-[1.01]' : ''}`}
            >
              {/* Prominent Portrait */}
              <div className="relative aspect-[4/5] sm:aspect-[3/4] w-full overflow-hidden bg-[var(--bg-subtle)]">
                <CharacterPortraitImage
                  character={character}
                  className="w-full h-full transition-transform duration-300 motion-reduce:transition-none group-hover:scale-[1.03]"
                />
                <div
                  className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/82 via-black/40 to-transparent pointer-events-none"
                  aria-hidden="true"
                />

                {/* Selected indicator check */}
                {isSelected && (
                  <span
                    aria-hidden="true"
                    className="absolute top-3 right-3 h-7 w-7 rounded-full bg-[var(--accent-primary)] text-white shadow-md inline-flex items-center justify-center ring-2 ring-white/80"
                  >
                    <Check className="w-4 h-4 stroke-[2.5]" />
                  </span>
                )}

                <div className="absolute inset-x-0 bottom-0 p-3.5 text-white space-y-0.5">
                  <div className="text-[11px] font-medium text-white/80 leading-tight">
                    {modelLabel}
                  </div>
                  <div className="text-base font-bold leading-tight truncate">
                    {character.name}
                  </div>
                </div>
              </div>

              {/* Compact Details Footer */}
              <div className="p-3.5 flex-1 flex flex-col justify-between gap-2.5">
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed line-clamp-2">
                  {character.description}
                </p>

                <div className="pt-2 border-t border-[var(--border-subtle)] flex items-center justify-between gap-2 text-[11px]">
                  <span className="inline-flex items-center gap-1.5 text-[var(--text-muted)] truncate">
                    <Volume2 className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" aria-hidden="true" />
                    <span className="truncate">{voiceText}</span>
                  </span>
                  <span
                    className={`font-semibold whitespace-nowrap shrink-0 ${
                      isSelected ? 'text-[var(--accent-ink)]' : 'text-[var(--text-muted)]'
                    }`}
                  >
                    {isSelected ? 'Selected' : 'Tap'}
                  </span>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {/* Mobile Carousel Quick Dots */}
      <div className="flex sm:hidden items-center justify-center gap-2" aria-label="Switch companion slide">
        {AVATAR_CHARACTERS.map((character) => {
          const active = character.id === pendingCharacter.id;
          return (
            <button
              key={character.id}
              type="button"
              onClick={() => selectCard(character.id, true)}
              aria-label={`Select ${getModelDisplayLabel(character)}`}
              className="min-h-[32px] px-1.5 inline-flex items-center justify-center cursor-pointer"
            >
              <span
                className={`h-2 rounded-full transition-all duration-200 ${
                  active
                    ? 'w-6 bg-[var(--accent-primary)]'
                    : 'w-2 bg-[var(--border-hairline)] hover:bg-[var(--accent-border)]'
                }`}
              />
            </button>
          );
        })}
      </div>

      {/* Primary Enter Action + Optional Customize Link */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 pt-1">
        <div className="text-xs text-[var(--text-muted)] text-center sm:text-left truncate">
          <span className="font-semibold text-[var(--text-primary)]">
            {getModelDisplayLabel(pendingCharacter)}
          </span>
          <span aria-hidden="true" className="mx-1.5">·</span>
          <span>{getVoiceIdentityText(pendingCharacter)}</span>
        </div>

        <div className="flex items-center gap-2.5 justify-end">
          {onOpenCustomize && (
            <button
              type="button"
              onClick={onOpenCustomize}
              className="min-h-[46px] px-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)] text-xs font-semibold text-[var(--text-primary)] transition-colors cursor-pointer whitespace-nowrap"
            >
              Customize
            </button>
          )}
          <button
            type="button"
            onClick={handleConfirmEnter}
            className="flex-1 sm:flex-initial min-h-[48px] px-6 rounded-xl atmiya-btn-primary text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap active:scale-[0.985] transition-transform"
          >
            <span>
              {onClose ? `Continue with ${pendingCharacter.shortName}` : `Using ${pendingCharacter.shortName}`}
            </span>
            {onClose && <ArrowRight className="w-4 h-4 shrink-0" />}
          </button>
        </div>
      </div>
    </div>
  );
};

interface CharacterPickerModalProps extends CharacterSelectorProps {
  isOpen: boolean;
  onClose: () => void;
}

export const CharacterPickerModal: React.FC<CharacterPickerModalProps> = ({
  isOpen,
  onClose,
  ...rest
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Choose companion character"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-6 bg-black/55 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[92dvh] overflow-y-auto rounded-t-3xl sm:rounded-2xl atmiya-modal bg-[var(--bg-surface)] px-4 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Mobile sheet drag indicator */}
        <div
          aria-hidden="true"
          className="sm:hidden w-10 h-1.5 rounded-full bg-[var(--border-hairline)] mx-auto mb-3"
        />
        <CharacterSelector {...rest} onClose={onClose} />
      </div>
    </div>
  );
};
