import React, { useEffect, useMemo, useState } from 'react';
import {
  AVATAR_EMOTIONS,
  AVATAR_EMOTION_LABELS,
  AvatarEmotion,
  CharacterMotionSettings,
} from '../../types/companion';
import type { GlbInspectionReport } from './RealisticAvatar';
import {
  AVATAR_CHARACTERS,
  AvatarCharacterConfig,
  AvatarCharacterId,
  DEFAULT_CHARACTER_MOTION,
  formatBytesCompact,
  getMotionSettingsForCharacter,
  resolveCharacterOrFallback,
} from './characterRegistry';
import { getCharacterPortraitUrl } from './characterPortraits';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Hand,
  MessageSquare,
  RotateCcw,
  Sliders,
  Smile,
  X,
} from 'lucide-react';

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
        <span className="text-3xl font-bold tracking-tight">आ</span>
        <span className="mt-1 text-xs font-medium opacity-80">{character.shortName}</span>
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

export interface CharacterSelectorProps {
  selectedCharacterId?: string;
  glbModelPath?: string;
  characterPreferences?: Partial<Record<string, CharacterMotionSettings>>;
  glbInspection?: GlbInspectionReport | null;
  previewEmotion?: AvatarEmotion | null;
  onSelectCharacter: (characterId: AvatarCharacterId) => void;
  onUpdateMotionSettings: (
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
  characterPreferences,
  glbInspection,
  previewEmotion = null,
  onSelectCharacter,
  onUpdateMotionSettings,
  onSelectPreviewEmotion,
  onPreviewGreeting,
  onPreviewSpeaking,
  onOpenCustomize,
  onClose,
  compact = false,
}) => {
  const activeCharacter = useMemo(
    () => resolveCharacterOrFallback(selectedCharacterId, glbModelPath),
    [selectedCharacterId, glbModelPath]
  );

  const [focusedId, setFocusedId] = useState<AvatarCharacterId>(activeCharacter.id);
  const [showMotionPanel, setShowMotionPanel] = useState<boolean>(!compact);
  const [showDiagnostics, setShowDiagnostics] = useState(false);

  useEffect(() => {
    setFocusedId(activeCharacter.id);
  }, [activeCharacter.id]);

  const focusedCharacter = useMemo(
    () => resolveCharacterOrFallback(focusedId),
    [focusedId]
  );

  const activeMotion = useMemo(
    () => getMotionSettingsForCharacter(activeCharacter.id, characterPreferences),
    [activeCharacter.id, characterPreferences]
  );

  const focusedMotion = useMemo(
    () => getMotionSettingsForCharacter(focusedCharacter.id, characterPreferences),
    [focusedCharacter.id, characterPreferences]
  );

  const isFocusedActive = focusedCharacter.id === activeCharacter.id;
  const inspectionMatchesFocused =
    Boolean(glbInspection) &&
    glbInspection?.modelUrl.toLowerCase() === focusedCharacter.modelPath.toLowerCase();

  const handleCardKeyDown = (e: React.KeyboardEvent, idx: number) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      const next = AVATAR_CHARACTERS[(idx + 1) % AVATAR_CHARACTERS.length];
      setFocusedId(next.id);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      const prev =
        AVATAR_CHARACTERS[(idx - 1 + AVATAR_CHARACTERS.length) % AVATAR_CHARACTERS.length];
      setFocusedId(prev.id);
    }
  };

  const updateFocusedMotion = (patch: Partial<CharacterMotionSettings>) => {
    const base = isFocusedActive ? activeMotion : focusedMotion;
    const next: CharacterMotionSettings = {
      ...base,
      ...patch,
    };
    onUpdateMotionSettings(focusedCharacter.id, next);
  };

  const resetFocusedMotion = () => {
    onUpdateMotionSettings(focusedCharacter.id, {
      ...DEFAULT_CHARACTER_MOTION,
      ...focusedCharacter.defaultMotionSettings,
    });
  };

  const blinkSupported = inspectionMatchesFocused
    ? Boolean(glbInspection?.capabilities.hasBlinking)
    : focusedCharacter.capabilities.supportsBlink;
  const lipSyncSupported = inspectionMatchesFocused
    ? Boolean(
        glbInspection?.capabilities.hasSpeechMorphs || glbInspection?.capabilities.hasJawBone
      )
    : focusedCharacter.capabilities.supportsLipSync;
  const expressionsSupported = inspectionMatchesFocused
    ? Boolean(glbInspection?.capabilities.hasExpressionMorphs)
    : focusedCharacter.capabilities.supportsExpressions;
  const armGesturesSupported = inspectionMatchesFocused
    ? Boolean(glbInspection?.capabilities.hasArmBones)
    : focusedCharacter.capabilities.supportsArmGestures;

  const isDev = import.meta.env.DEV;

  return (
    <div className="w-full space-y-5 text-[var(--text-primary)]">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-1">
          <h2 className="text-lg sm:text-xl font-bold tracking-tight text-[var(--text-primary)] [text-wrap:balance]">
            Choose your companion
          </h2>
          <p className="text-xs sm:text-[13px] text-[var(--text-muted)]">
            Switch between three 3D characters instantly. Each keeps its own motion settings and camera framing.
          </p>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close character selector"
            className="h-10 w-10 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center justify-center shrink-0 cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Character Card Grid */}
      <div
        role="radiogroup"
        aria-label="Available 3D characters"
        className="grid grid-cols-1 sm:grid-cols-3 gap-3.5"
      >
        {AVATAR_CHARACTERS.map((character, idx) => {
          const isActive = character.id === activeCharacter.id;
          const isFocused = character.id === focusedCharacter.id;

          return (
            <div
              key={character.id}
              role="radio"
              aria-checked={isActive}
              tabIndex={isFocused ? 0 : -1}
              onKeyDown={(e) => handleCardKeyDown(e, idx)}
              onClick={() => setFocusedId(character.id)}
              className={`group rounded-2xl overflow-hidden transition-colors cursor-pointer flex flex-col border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)] ${
                isFocused
                  ? 'border-[var(--accent-primary)] bg-[var(--bg-elevated)]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-card)] hover:border-[var(--accent-border)]'
              }`}
            >
              {/* Portrait */}
              <div className="relative aspect-[4/3] sm:aspect-[3/4] w-full overflow-hidden">
                <CharacterPortraitImage
                  character={character}
                  className="w-full h-full transition-transform duration-300 motion-reduce:transition-none group-hover:scale-[1.03]"
                />
                <div
                  className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/75 via-black/30 to-transparent pointer-events-none"
                  aria-hidden="true"
                />
                <div className="absolute inset-x-0 bottom-0 p-3 text-white flex items-end justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold leading-tight truncate">
                      {character.name}
                    </div>
                    <div className="text-[11px] text-white/80 mt-0.5 truncate">
                      {character.tagline}
                    </div>
                  </div>
                  {isActive && (
                    <span className="text-[11px] font-semibold text-amber-200 whitespace-nowrap shrink-0 inline-flex items-center gap-1">
                      <Check className="w-3.5 h-3.5" />
                      Active
                    </span>
                  )}
                </div>
              </div>

              {/* Card Footer */}
              <div className="p-3 flex flex-col gap-2.5 flex-1 justify-between">
                <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-[var(--text-muted)] tabular-nums">
                  <span>{character.capabilities.heightMeters.toFixed(2)} m</span>
                  <span aria-hidden="true">·</span>
                  <span>{character.capabilities.morphTargetCount} morphs</span>
                  <span aria-hidden="true">·</span>
                  <span>{formatBytesCompact(character.capabilities.fileSizeBytes)}</span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setFocusedId(character.id);
                      onSelectCharacter(character.id);
                    }}
                    className={`flex-1 min-h-[40px] px-3 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      isActive
                        ? 'bg-[var(--accent-soft)] text-[var(--accent-ink)] border border-[var(--accent-border)]'
                        : 'atmiya-btn-primary'
                    }`}
                  >
                    {isActive ? 'Selected' : 'Select'}
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setFocusedId(character.id);
                      setShowMotionPanel(true);
                    }}
                    className="min-h-[40px] px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Details
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Focused Character Preview & Per-Character Motion Controls */}
      <div className="border-t border-[var(--border-hairline)] pt-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-5 flex flex-col gap-3">
          <div className="relative rounded-2xl overflow-hidden border border-[var(--border-hairline)] aspect-[16/10] lg:aspect-auto lg:flex-1 lg:min-h-[220px]">
            <CharacterPortraitImage character={focusedCharacter} className="w-full h-full" />
            <div
              className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/80 via-black/35 to-transparent pointer-events-none"
              aria-hidden="true"
            />
            <div className="absolute inset-x-0 bottom-0 p-4 text-white space-y-1">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-bold leading-tight">{focusedCharacter.name}</h3>
                <span className="text-[11px] text-white/80 tabular-nums whitespace-nowrap">
                  {focusedCharacter.capabilities.jointCount} bones · {focusedCharacter.capabilities.embeddedClipCount} clips
                </span>
              </div>
              <p className="text-xs text-white/85 leading-relaxed line-clamp-2">
                {focusedCharacter.description}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-[var(--text-secondary)]">
            <span>
              Voice: {focusedCharacter.voiceProfile.geminiVoiceByLanguage.auto} (
              {focusedCharacter.voiceProfile.preference === 'masculine' ? 'Masculine' : 'Feminine'})
            </span>
            <span aria-hidden="true">·</span>
            <span>Blink: {blinkSupported ? 'Yes' : 'Unavailable'}</span>
            <span aria-hidden="true">·</span>
            <span>Lip-sync: {lipSyncSupported ? 'Yes' : 'Unavailable'}</span>
            <span aria-hidden="true">·</span>
            <span>Expressions: {expressionsSupported ? 'Yes' : 'Unavailable'}</span>
            <span aria-hidden="true">·</span>
            <span>Gestures: {armGesturesSupported ? 'Procedural' : 'Unavailable'}</span>
          </div>
        </div>

        <div className="lg:col-span-7 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setShowMotionPanel((v) => !v)}
              aria-expanded={showMotionPanel}
              className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)] cursor-pointer hover:text-[var(--accent-ink)] transition-colors"
            >
              <Sliders className="w-4 h-4 text-[var(--accent-primary)]" />
              <span>Motion settings for {focusedCharacter.shortName}</span>
              {showMotionPanel ? (
                <ChevronUp className="w-4 h-4 text-[var(--text-muted)]" />
              ) : (
                <ChevronDown className="w-4 h-4 text-[var(--text-muted)]" />
              )}
            </button>

            <div className="flex items-center gap-2">
              {!isFocusedActive && (
                <button
                  type="button"
                  onClick={() => onSelectCharacter(focusedCharacter.id)}
                  className="min-h-[36px] px-3 rounded-lg atmiya-btn-primary text-xs font-semibold cursor-pointer whitespace-nowrap"
                >
                  Switch to {focusedCharacter.shortName}
                </button>
              )}
              <button
                type="button"
                onClick={resetFocusedMotion}
                className="min-h-[36px] px-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)] text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset</span>
              </button>
            </div>
          </div>

          {showMotionPanel && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="flex items-center justify-between gap-3 py-2.5 px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] cursor-pointer min-h-[44px]">
                  <span className="text-xs font-medium text-[var(--text-primary)]">
                    Idle breathing &amp; sway
                  </span>
                  <input
                    type="checkbox"
                    checked={focusedMotion.idleEnabled}
                    onChange={(e) => updateFocusedMotion({ idleEnabled: e.target.checked })}
                    className="w-4 h-4 accent-[var(--accent-primary)] cursor-pointer"
                  />
                </label>

                <label
                  className={`flex items-center justify-between gap-3 py-2.5 px-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] min-h-[44px] ${
                    blinkSupported ? 'cursor-pointer' : 'opacity-55 cursor-not-allowed'
                  }`}
                  title={
                    blinkSupported
                      ? 'Automatic natural eye blinking'
                      : 'This character model has no blink morph targets'
                  }
                >
                  <span className="text-xs font-medium text-[var(--text-primary)]">
                    Auto eye blinking
                  </span>
                  <input
                    type="checkbox"
                    disabled={!blinkSupported}
                    checked={blinkSupported && focusedMotion.autoBlinkEnabled}
                    onChange={(e) => updateFocusedMotion({ autoBlinkEnabled: e.target.checked })}
                    className="w-4 h-4 accent-[var(--accent-primary)] cursor-pointer disabled:cursor-not-allowed"
                  />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <label
                      htmlFor={`motion-intensity-${focusedCharacter.id}`}
                      className="font-medium text-[var(--text-secondary)]"
                    >
                      Motion intensity
                    </label>
                    <span className="font-semibold text-[var(--text-primary)] tabular-nums">
                      {Math.round(focusedMotion.motionIntensity * 100)}%
                    </span>
                  </div>
                  <input
                    id={`motion-intensity-${focusedCharacter.id}`}
                    type="range"
                    min={0}
                    max={1.5}
                    step={0.05}
                    value={focusedMotion.motionIntensity}
                    disabled={!focusedMotion.idleEnabled}
                    onChange={(e) =>
                      updateFocusedMotion({ motionIntensity: parseFloat(e.target.value) })
                    }
                    className="w-full accent-[var(--accent-primary)] disabled:opacity-45 cursor-pointer"
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <label
                      htmlFor={`animation-speed-${focusedCharacter.id}`}
                      className="font-medium text-[var(--text-secondary)]"
                    >
                      Animation speed
                    </label>
                    <span className="font-semibold text-[var(--text-primary)] tabular-nums">
                      {focusedMotion.animationSpeed.toFixed(2)}×
                    </span>
                  </div>
                  <input
                    id={`animation-speed-${focusedCharacter.id}`}
                    type="range"
                    min={0.5}
                    max={1.6}
                    step={0.05}
                    value={focusedMotion.animationSpeed}
                    onChange={(e) =>
                      updateFocusedMotion({ animationSpeed: parseFloat(e.target.value) })
                    }
                    className="w-full accent-[var(--accent-primary)] cursor-pointer"
                  />
                </div>
              </div>

              {(onPreviewGreeting || onPreviewSpeaking || onOpenCustomize) && (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {onPreviewGreeting && (
                    <button
                      type="button"
                      disabled={!armGesturesSupported}
                      onClick={() => {
                        if (!isFocusedActive) onSelectCharacter(focusedCharacter.id);
                        onPreviewGreeting();
                      }}
                      className="min-h-[40px] px-3.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)] text-xs font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45 transition-colors whitespace-nowrap"
                    >
                      <Hand className="w-3.5 h-3.5 text-[var(--accent-warm)]" />
                      <span>Preview greeting</span>
                    </button>
                  )}
                  {onPreviewSpeaking && (
                    <button
                      type="button"
                      disabled={!lipSyncSupported}
                      onClick={() => {
                        if (!isFocusedActive) onSelectCharacter(focusedCharacter.id);
                        onPreviewSpeaking();
                      }}
                      className="min-h-[40px] px-3.5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)] text-xs font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45 transition-colors whitespace-nowrap"
                    >
                      <MessageSquare className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                      <span>Preview speaking</span>
                    </button>
                  )}
                  {onOpenCustomize && (
                    <button
                      type="button"
                      onClick={onOpenCustomize}
                      className="min-h-[40px] px-3.5 rounded-xl text-xs font-semibold text-[var(--accent-ink)] hover:underline cursor-pointer whitespace-nowrap"
                    >
                      More customization
                    </button>
                  )}
                </div>
              )}

              {onSelectPreviewEmotion && expressionsSupported && (
                <div className="space-y-2 pt-2 border-t border-[var(--border-hairline)]">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-[var(--text-secondary)] inline-flex items-center gap-1.5">
                      <Smile className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                      <span>Test facial expressions</span>
                    </span>
                    {previewEmotion && (
                      <button
                        type="button"
                        onClick={() => onSelectPreviewEmotion(null)}
                        className="text-[11px] font-medium text-[var(--accent-ink)] hover:underline cursor-pointer"
                      >
                        Reset expression
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {AVATAR_EMOTIONS.filter((expr) =>
                      inspectionMatchesFocused && glbInspection
                        ? glbInspection.supportedExpressions[expr]
                        : focusedCharacter.supportedEmotionsHint.includes(expr)
                    )
                      .slice(0, 10)
                      .map((expr) => {
                        const isOn = previewEmotion === expr;
                        return (
                          <button
                            key={expr}
                            type="button"
                            onClick={() => {
                              if (!isFocusedActive) onSelectCharacter(focusedCharacter.id);
                              onSelectPreviewEmotion(isOn ? null : expr);
                            }}
                            className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                              isOn
                                ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--accent-ink)]'
                                : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--accent-border)]'
                            }`}
                          >
                            {AVATAR_EMOTION_LABELS[expr]}
                          </button>
                        );
                      })}
                  </div>
                </div>
              )}

              <div className="text-[11px] text-[var(--text-muted)] space-y-1 pt-1">
                {focusedCharacter.capabilities.notes.map((note) => (
                  <p key={note} className="leading-snug">
                    {note}
                  </p>
                ))}
              </div>

              {isDev && (
                <div className="pt-2 border-t border-[var(--border-hairline)]">
                  <button
                    type="button"
                    onClick={() => setShowDiagnostics((v) => !v)}
                    aria-expanded={showDiagnostics}
                    className="text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--text-primary)] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <span>Model diagnostics</span>
                    {showDiagnostics ? (
                      <ChevronUp className="w-3.5 h-3.5" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5" />
                    )}
                  </button>
                  {showDiagnostics && (
                    <div className="mt-2 p-3 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[11px] text-[var(--text-secondary)] space-y-1 tabular-nums">
                      <div>
                        Asset: {focusedCharacter.fileName} ({formatBytesCompact(focusedCharacter.capabilities.fileSizeBytes)} optimized from {formatBytesCompact(focusedCharacter.capabilities.rawSourceSizeBytes)})
                      </div>
                      <div>
                        Bounds: {focusedCharacter.capabilities.widthMeters.toFixed(3)} m × {focusedCharacter.capabilities.heightMeters.toFixed(3)} m × {focusedCharacter.capabilities.depthMeters.toFixed(3)} m
                      </div>
                      <div>
                        Rig: {focusedCharacter.capabilities.rigProfile} · {focusedCharacter.capabilities.meshCount} meshes · {focusedCharacter.capabilities.vertexCount.toLocaleString()} verts · {focusedCharacter.capabilities.jointCount} joints ({focusedCharacter.capabilities.secondaryBoneCount} secondary)
                      </div>
                      <div>
                        Morphs: {focusedCharacter.capabilities.morphTargetCount} ({focusedCharacter.morphMappingProfile}) · Embedded clips: {focusedCharacter.capabilities.embeddedClipCount}
                      </div>
                      {inspectionMatchesFocused && glbInspection && (
                        <div>
                          Live inspection: {glbInspection.meshes.length} meshes · {glbInspection.bones.length} bones · {glbInspection.morphTargets.length} morphs · {glbInspection.animations.length} clips
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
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
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/55 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-card)] shadow-2xl p-5 sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <CharacterSelector {...rest} onClose={onClose} />
      </div>
    </div>
  );
};
