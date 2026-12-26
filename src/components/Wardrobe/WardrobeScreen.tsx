import React, { Suspense, lazy, useState } from 'react';
import {
  AVATAR_EMOTIONS,
  AVATAR_EMOTION_LABELS,
  AvatarAppearanceConfig,
  AvatarEmotion,
  CameraFramingPreset,
  CharacterOutfitTints,
  GameProgress,
  PortraitAccessoryId,
  RoomConfig,
  RoomEnvironmentId,
} from '../../types/companion';
import { DEFAULT_AVATAR_CONFIG, DEFAULT_ROOM_CONFIG } from '../../services/storage';
import { CompanionAvatar } from '../Avatar/CompanionAvatar';
import { CompanionRoom } from '../Room/CompanionRoom';
import type { GlbInspectionReport } from '../Avatar/RealisticAvatar';
import { CharacterSelector } from '../Avatar/CharacterSelector';
import {
  CHARACTER_OUTFIT_SLOTS,
  getOutfitTintsForCharacter,
  resolveCharacterOrFallback,
} from '../Avatar/characterRegistry';
import {
  ENVIRONMENT_CATALOG,
} from '../Avatar/environmentRegistry';
import { PageHeading, SubpageBackdrop } from '../Layout/CompanionPagePrimitives';
import {
  Aperture,
  ArrowLeft,
  Award,
  BookOpen,
  Box,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  Flower2,
  Image as ImageIcon,
  Info,
  Lock,
  Moon,
  Palette,
  RotateCcw,
  Smile,
  Sparkles,
  Star,
  Sun,
  Undo2,
  Users,
} from 'lucide-react';

const RealisticAvatar = lazy(() =>
  import('../Avatar/RealisticAvatar').then((m) => ({ default: m.RealisticAvatar }))
);

interface WardrobeScreenProps {
  config: AvatarAppearanceConfig;
  roomConfig?: RoomConfig;
  draftAvatar?: AvatarAppearanceConfig;
  draftRoom?: RoomConfig;
  onDraftChange?: (avatar: AvatarAppearanceConfig, room: RoomConfig) => void;
  progress: GameProgress;
  glbInspection?: GlbInspectionReport | null;
  previewEmotion?: AvatarEmotion | null;
  activeCameraPreset?: CameraFramingPreset;
  onSelectPreviewEmotion?: (emotion: AvatarEmotion | null) => void;
  onChangeCameraPreset?: (preset: CameraFramingPreset) => void;
  onResetCamera?: () => void;
  onPreviewOnStage?: () => void;
  onApplyWardrobe: (newAvatar: AvatarAppearanceConfig, newRoom: RoomConfig) => void;
  onNavigatePlay: () => void;
  embedded?: boolean;
  onBackToAppearance?: () => void;
}

const ENVIRONMENT_ICON_MAP: Record<
  RoomEnvironmentId,
  React.ComponentType<{ className?: string }>
> = {
  'sunlit-study': Sun,
  'evening-lounge': Moon,
  library: BookOpen,
  garden: Flower2,
  'night-sky': Star,
  'indigo-loft': Sparkles,
  'cream-solarium': Sun,
  'neutral-studio': Aperture,
};

export const STUDIO_ENVIRONMENTS: {
  id: RoomEnvironmentId;
  title: string;
  desc: string;
  lightingMood: RoomConfig['lightingMood'];
  requiredXp: number;
  icon: React.ComponentType<{ className?: string }>;
}[] = ENVIRONMENT_CATALOG.map((entry) => ({
  id: entry.id,
  title: entry.title,
  desc: entry.description,
  lightingMood: entry.lightingMood,
  requiredXp: entry.requiredXp,
  icon: ENVIRONMENT_ICON_MAP[entry.id],
}));

const OUTFIT_PALETTES = [
  { label: 'Rose Plum', color: '#8e4a62' },
  { label: 'Warm Terracotta', color: '#b5654d' },
  { label: 'Antique Gold', color: '#a67c37' },
  { label: 'Walnut Espresso', color: '#5c4036' },
  { label: 'Slate Twilight', color: '#4c4f61' },
];

const MATERIAL_TINT_SWATCHES: { label: string; hex: string }[] = [
  { label: 'Warm Ivory', hex: '#fff4ea' },
  { label: 'Dusty Rose', hex: '#e3b8c0' },
  { label: 'Muted Plum', hex: '#c8b4cc' },
  { label: 'Terracotta', hex: '#dfb09d' },
  { label: 'Sage Mist', hex: '#bfcbb8' },
  { label: 'Warm Slate', hex: '#aeb4bf' },
  { label: 'Cocoa', hex: '#9e8479' },
  { label: 'Charcoal', hex: '#6e6a6c' },
];

const ACCESSORIES: { id: PortraitAccessoryId; label: string; desc: string }[] = [
  { id: 'none', label: 'None', desc: 'Clean portrait look' },
  { id: 'lotus-pin', label: 'Lotus Pin', desc: 'Corner floral badge' },
  { id: 'star-clip', label: 'Starlight Clip', desc: 'Warm gold star accent' },
  { id: 'glasses-frame', label: 'Reading Glasses', desc: 'Scholarly frame badge' },
];

const CAMERA_PRESET_OPTIONS: {
  id: CameraFramingPreset;
  label: string;
  desc: string;
}[] = [
  { id: 'close-up', label: 'Close-Up', desc: 'Face & upper chest framing' },
  { id: 'upper-body', label: 'Upper Body', desc: 'Waist-up posture & room view' },
  { id: 'full-body', label: 'Full Body', desc: 'Complete figure grounded on floor' },
];

export const WardrobeScreen: React.FC<WardrobeScreenProps> = ({
  config,
  roomConfig = DEFAULT_ROOM_CONFIG,
  draftAvatar: controlledAvatar,
  draftRoom: controlledRoom,
  onDraftChange,
  progress,
  glbInspection,
  previewEmotion = null,
  activeCameraPreset = 'close-up',
  onSelectPreviewEmotion,
  onChangeCameraPreset,
  onResetCamera,
  onPreviewOnStage,
  onApplyWardrobe,
  onNavigatePlay,
  embedded = false,
  onBackToAppearance,
}) => {
  const [sectionTab, setSectionTab] = useState<
    'characters' | 'appearance' | 'camera-expressions' | 'room'
  >('characters');
  const [previewMode, setPreviewMode] = useState<'3d' | '2d'>('3d');
  const [localAvatar, setLocalAvatar] = useState<AvatarAppearanceConfig>(config);
  const [localRoom, setLocalRoom] = useState<RoomConfig>(roomConfig);

  const draftAvatar = controlledAvatar ?? localAvatar;
  const draftRoom = controlledRoom ?? localRoom;

  const activeCharacter = resolveCharacterOrFallback(
    draftAvatar.selectedCharacterId,
    draftAvatar.glbModelPath
  );
  const activeOutfitTints = getOutfitTintsForCharacter(
    activeCharacter.id,
    draftAvatar.characterOutfitTints
  );
  const characterOutfitSlots = CHARACTER_OUTFIT_SLOTS[activeCharacter.id];

  const updateDraft = (nextAvatar: AvatarAppearanceConfig, nextRoom: RoomConfig) => {
    if (onDraftChange) {
      onDraftChange(nextAvatar, nextRoom);
    } else {
      setLocalAvatar(nextAvatar);
      setLocalRoom(nextRoom);
    }
  };

  const updateCharacterOutfit = (patch: Partial<CharacterOutfitTints>) => {
    const current = getOutfitTintsForCharacter(
      activeCharacter.id,
      draftAvatar.characterOutfitTints
    );
    const merged: CharacterOutfitTints = { ...current, ...patch };
    // Strip undefined keys cleanly so reset detects exact match
    (Object.keys(merged) as Array<keyof CharacterOutfitTints>).forEach((k) => {
      if (merged[k] === undefined) delete merged[k];
    });

    updateDraft(
      {
        ...draftAvatar,
        characterOutfitTints: {
          ...(draftAvatar.characterOutfitTints ?? {}),
          [activeCharacter.id]: merged,
        },
      },
      draftRoom
    );
  };

  const resetCharacterOutfit = () => {
    const nextMap = { ...(draftAvatar.characterOutfitTints ?? {}) };
    delete nextMap[activeCharacter.id];
    updateDraft(
      {
        ...draftAvatar,
        characterOutfitTints: nextMap,
      },
      draftRoom
    );
  };

  const hasChanges =
    JSON.stringify(draftAvatar) !== JSON.stringify(config) ||
    JSON.stringify(draftRoom) !== JSON.stringify(roomConfig);

  const handleApply = () => {
    onApplyWardrobe(draftAvatar, draftRoom);
  };

  const handleDiscard = () => {
    updateDraft(config, roomConfig);
  };

  const handleReset = () => {
    const resetAvatar: AvatarAppearanceConfig = {
      ...DEFAULT_AVATAR_CONFIG,
      selectedCharacterId: draftAvatar.selectedCharacterId || DEFAULT_AVATAR_CONFIG.selectedCharacterId,
      glbModelPath: draftAvatar.glbModelPath || DEFAULT_AVATAR_CONFIG.glbModelPath,
      characterOutfitTints: {},
      customImagePath:
        config.customImagePath === '/avatars/atmiya.png' ? '' : config.customImagePath || '',
    };
    const resetRoom: RoomConfig = { ...DEFAULT_ROOM_CONFIG };
    updateDraft(resetAvatar, resetRoom);
    onSelectPreviewEmotion?.(null);
    onResetCamera?.();
    onApplyWardrobe(resetAvatar, resetRoom);
  };

  const activeType = draftAvatar.avatarType || '3d-glb';
  const defaultCamera = draftAvatar.defaultCameraPreset || activeCameraPreset || 'close-up';
  const canShowLive3D = activeType === '3d-glb' && previewMode === '3d';
  const hasActiveOutfitTint = Boolean(
    activeOutfitTints.topTint ||
      activeOutfitTints.bottomTint ||
      activeOutfitTints.shoesTint ||
      activeOutfitTints.hairTint ||
      (activeOutfitTints.scale !== undefined && activeOutfitTints.scale !== 1)
  );

  const slotKeyMap: Record<'top' | 'bottom' | 'shoes' | 'hair', keyof CharacterOutfitTints> = {
    top: 'topTint',
    bottom: 'bottomTint',
    shoes: 'shoesTint',
    hair: 'hairTint',
  };

  const content = (
    <div
      className={
        embedded
          ? 'w-full space-y-5'
          : 'flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6'
      }
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        {embedded ? (
          <div>
            <div className="flex items-center gap-2">
              {onBackToAppearance && (
                <button
                  type="button"
                  onClick={onBackToAppearance}
                  className="h-9 px-3 rounded-xl bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)] border border-[var(--border-hairline)] text-xs font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer transition"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back</span>
                </button>
              )}
              <h3 className="text-base font-bold text-[var(--text-primary)]">Avatar Studio</h3>
            </div>
            <p className="text-xs text-[var(--text-muted)] mt-1">
              Characters, material tints, expressions, camera framing, and 3D environments.
            </p>
          </div>
        ) : (
          <PageHeading
            title="Avatar Studio"
            subtitle="Switch companions, customize outfit & hair tones, preview expressions, and choose your 3D environment."
          />
        )}

        <div className="flex flex-wrap items-center gap-2">
          {hasChanges && (
            <button
              type="button"
              onClick={handleDiscard}
              className="h-10 px-3.5 rounded-xl atmiya-card hover:bg-[var(--bg-hover)] text-xs font-semibold text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer transition"
            >
              <Undo2 className="w-3.5 h-3.5" />
              <span>Discard</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleReset}
            className="h-10 px-4 rounded-xl atmiya-card hover:bg-[var(--bg-hover)] text-xs font-semibold text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer transition"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Default</span>
          </button>

          <button
            type="button"
            onClick={handleApply}
            disabled={!hasChanges}
            className={`h-10 px-5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer disabled:cursor-default ${
              hasChanges
                ? 'atmiya-btn-primary'
                : 'bg-[var(--bg-elevated)] text-[var(--text-muted)] border border-[var(--border-hairline)]'
            }`}
          >
            <Check className="w-3.5 h-3.5" />
            <span>{hasChanges ? 'Save Changes' : 'Saved'}</span>
          </button>
        </div>
      </div>

      {/* Unsaved Indicator Banner */}
      {hasChanges && (
        <div
          role="status"
          className="px-4 py-2.5 rounded-xl bg-[var(--accent-soft)] border border-[var(--accent-border)] text-xs text-[var(--accent-ink)] flex flex-wrap items-center justify-between gap-2"
        >
          <span>Previewing unsaved changes for {activeCharacter.shortName}.</span>
          <span className="font-semibold">Select Save Changes to keep them.</span>
        </div>
      )}

      {/* Section Tabs */}
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Avatar Studio sections">
        {[
          { id: 'characters' as const, label: 'Characters', icon: Users },
          { id: 'appearance' as const, label: 'Outfits & Style', icon: Palette },
          { id: 'camera-expressions' as const, label: 'Motion & Camera', icon: Camera },
          { id: 'room' as const, label: 'Environments', icon: Sparkles },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = sectionTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSectionTab(tab.id)}
              className={`min-h-[42px] sm:h-10 px-4 rounded-xl text-xs font-semibold inline-flex items-center gap-2 transition cursor-pointer ${
                active
                  ? 'atmiya-btn-primary'
                  : 'atmiya-card text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--accent-border)]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Characters Selection & Per-Character Motion Panel */}
      {sectionTab === 'characters' && (
        <section className="rounded-2xl atmiya-card p-5 shadow-xs">
          <CharacterSelector
            selectedCharacterId={draftAvatar.selectedCharacterId}
            glbModelPath={draftAvatar.glbModelPath}
            characterPreferences={draftAvatar.characterPreferences}
            glbInspection={glbInspection}
            previewEmotion={previewEmotion}
            onSelectCharacter={(characterId) => {
              const target = resolveCharacterOrFallback(characterId);
              const nextAvatar: AvatarAppearanceConfig = {
                ...draftAvatar,
                avatarType: '3d-glb',
                selectedCharacterId: target.id,
                glbModelPath: target.modelPath,
                localGlbMigrated: true,
              };
              updateDraft(nextAvatar, draftRoom);
              onApplyWardrobe(nextAvatar, draftRoom);
            }}
            onUpdateMotionSettings={(characterId, motionSettings) => {
              const nextAvatar: AvatarAppearanceConfig = {
                ...draftAvatar,
                characterPreferences: {
                  ...(draftAvatar.characterPreferences ?? {}),
                  [characterId]: motionSettings,
                },
              };
              updateDraft(nextAvatar, draftRoom);
              onApplyWardrobe(nextAvatar, draftRoom);
            }}
            onSelectPreviewEmotion={onSelectPreviewEmotion}
          />
        </section>
      )}

      {/* Main Studio Grid */}
      {sectionTab !== 'characters' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Column: Live 3D / 2D Stage Preview */}
          <div className="lg:col-span-5 space-y-4">
            <div className="rounded-2xl overflow-hidden atmiya-card shadow-sm">
              <div className="px-4 py-2.5 bg-[var(--bg-subtle)] border-b border-[var(--border-hairline)] flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-[var(--accent-ink)] truncate">
                  {activeCharacter.name}
                </span>
                {activeType === '3d-glb' ? (
                  <div
                    role="group"
                    aria-label="Preview renderer"
                    className="inline-flex items-center gap-0.5 p-0.5 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-hairline)]"
                  >
                    <button
                      type="button"
                      onClick={() => setPreviewMode('3d')}
                      className={`px-2 py-0.5 rounded-md text-[11px] font-medium cursor-pointer transition ${
                        previewMode === '3d'
                          ? 'bg-[var(--accent-primary)] text-white'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      3D
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewMode('2d')}
                      className={`px-2 py-0.5 rounded-md text-[11px] font-medium cursor-pointer transition ${
                        previewMode === '2d'
                          ? 'bg-[var(--accent-primary)] text-white'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      2D
                    </button>
                  </div>
                ) : (
                  <span className="text-[var(--text-muted)]">2D Preview</span>
                )}
              </div>

              <div className="h-80 sm:h-96 relative">
                <CompanionRoom roomConfig={draftRoom} avatarState="idle" prefersReducedMotion>
                  {canShowLive3D ? (
                    <Suspense
                      fallback={
                        <div className="flex-1 flex items-center justify-center p-4">
                          <CompanionAvatar
                            stageVariant="immersive"
                            state="idle"
                            emotion={previewEmotion ?? 'smile'}
                            config={draftAvatar}
                            compactPreview
                          />
                        </div>
                      }
                    >
                      <RealisticAvatar
                        stageVariant="immersive"
                        state="idle"
                        emotion={previewEmotion ?? 'smile'}
                        previewEmotion={previewEmotion}
                        config={draftAvatar}
                        cameraPreset={defaultCamera}
                        roomEnvironment={draftRoom.environment}
                        roomLightingMood={draftRoom.lightingMood}
                        interactiveCamera
                        hideStageChrome
                        className="w-full h-full"
                      />
                    </Suspense>
                  ) : (
                    <div className="flex-1 flex flex-col items-center justify-center p-4">
                      <CompanionAvatar
                        stageVariant="immersive"
                        state="idle"
                        emotion={previewEmotion ?? 'smile'}
                        config={draftAvatar}
                        compactPreview
                      />
                    </div>
                  )}
                </CompanionRoom>
              </div>

              <div className="px-4 py-2.5 border-t border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-2 bg-[var(--bg-subtle)] text-xs">
                <span className="text-[11px] text-[var(--text-muted)] truncate">
                  {STUDIO_ENVIRONMENTS.find((e) => e.id === draftRoom.environment)?.title ?? 'Cozy Room'}
                  {' · '}
                  {CAMERA_PRESET_OPTIONS.find((p) => p.id === defaultCamera)?.label}
                </span>
                {onPreviewOnStage && (
                  <button
                    type="button"
                    onClick={() => {
                      onChangeCameraPreset?.(defaultCamera);
                      onPreviewOnStage();
                    }}
                    className="text-xs font-semibold text-[var(--accent-ink)] hover:underline cursor-pointer whitespace-nowrap"
                  >
                    Open on Home Stage
                  </button>
                )}
              </div>
            </div>

            {/* Honest Asset & Outfit Compatibility Note */}
            <div className="rounded-2xl atmiya-card p-4 text-xs text-[var(--text-secondary)] space-y-1.5 leading-relaxed">
              <div className="font-semibold text-[var(--accent-ink)] flex items-center gap-1.5">
                <Info className="w-4 h-4 shrink-0" />
                <span>About Outfits &amp; Materials</span>
              </div>
              <p className="text-[11px] text-[var(--text-muted)]">
                All three GLB models ship a single integrated outfit mesh (Top, Bottoms, Shoes, and Hair). Material color tints apply live to the real 3D character without altering geometry. Settings are saved independently per character.
              </p>
            </div>

            {glbInspection && (
              <div className="rounded-2xl atmiya-card p-4 text-xs space-y-1.5">
                <div className="font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-[var(--accent-primary)] shrink-0" />
                  <span className="truncate">Active rig: {activeCharacter.fileName}</span>
                </div>
                <div className="text-[11px] text-[var(--text-muted)] tabular-nums">
                  {glbInspection.meshes.length} meshes · {glbInspection.bones.length} bones ·{' '}
                  {glbInspection.morphTargets.length} morphs · {glbInspection.animations.length} clips
                </div>
              </div>
            )}
          </div>

          {/* Right Column: Active Customization Group */}
          <div className="lg:col-span-7 space-y-5">
            {sectionTab === 'appearance' && (
              <section className="rounded-2xl atmiya-card p-5 space-y-6 shadow-xs">
                {/* Per-Character Real GLB Material Tint Slots */}
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-sm font-bold text-[var(--text-primary)]">
                        Outfit &amp; Hair Color Tints ({activeCharacter.shortName})
                      </h2>
                      <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                        Non-destructive tints applied directly to {activeCharacter.name}&apos;s GLB material slots.
                      </p>
                    </div>
                    {hasActiveOutfitTint && (
                      <button
                        type="button"
                        onClick={resetCharacterOutfit}
                        className="h-9 px-3 rounded-lg bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)] border border-[var(--border-hairline)] text-xs font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Restore Original</span>
                      </button>
                    )}
                  </div>

                  <div className="space-y-3.5">
                    {characterOutfitSlots.map((slotMeta) => {
                      const tintKey = slotKeyMap[slotMeta.slot];
                      const activeHex = activeOutfitTints[tintKey] as string | undefined;
                      return (
                        <div
                          key={slotMeta.slot}
                          className="pb-3 border-b border-[var(--border-hairline)] last:border-b-0 last:pb-0 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-semibold text-[var(--text-primary)]">
                              {slotMeta.label}
                            </span>
                            <span className="text-[11px] text-[var(--text-muted)] truncate">
                              {activeHex ? `Tinted (${activeHex})` : 'Original texture'}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => updateCharacterOutfit({ [tintKey]: undefined })}
                              className={`h-8 px-2.5 rounded-lg border text-[11px] font-medium cursor-pointer transition ${
                                !activeHex
                                  ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--accent-ink)] font-semibold'
                                  : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                              }`}
                            >
                              Original
                            </button>
                            {MATERIAL_TINT_SWATCHES.map((swatch) => {
                              const selected = activeHex?.toLowerCase() === swatch.hex.toLowerCase();
                              return (
                                <button
                                  key={swatch.hex}
                                  type="button"
                                  aria-label={`${slotMeta.label} ${swatch.label}`}
                                  title={swatch.label}
                                  onClick={() => updateCharacterOutfit({ [tintKey]: swatch.hex })}
                                  className={`h-8 w-8 rounded-lg border transition cursor-pointer flex items-center justify-center ${
                                    selected
                                      ? 'border-[var(--accent-primary)] ring-2 ring-[var(--accent-primary)]/40 scale-105'
                                      : 'border-black/15 dark:border-white/20 hover:scale-105'
                                  }`}
                                  style={{ backgroundColor: swatch.hex }}
                                >
                                  {selected && (
                                    <Check className="w-3.5 h-3.5 text-neutral-900 drop-shadow-[0_1px_1px_rgba(255,255,255,0.85)]" />
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Safe Per-Character Scale */}
                <div className="pt-4 border-t border-[var(--border-hairline)] space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <label
                      htmlFor="studio-character-scale"
                      className="font-semibold text-[var(--text-primary)]"
                    >
                      Character Scale ({activeCharacter.shortName})
                    </label>
                    <span className="font-semibold text-[var(--accent-ink)] tabular-nums">
                      {(activeOutfitTints.scale ?? 1).toFixed(2)}×
                    </span>
                  </div>
                  <input
                    id="studio-character-scale"
                    type="range"
                    min={0.88}
                    max={1.12}
                    step={0.01}
                    value={activeOutfitTints.scale ?? 1}
                    onChange={(e) =>
                      updateCharacterOutfit({ scale: parseFloat(e.target.value) })
                    }
                    className="w-full accent-[var(--accent-primary)] cursor-pointer"
                  />
                  <p className="text-[11px] text-[var(--text-muted)]">
                    Fine-tune how tall {activeCharacter.shortName} stands on the stage plinth (88%–112%).
                  </p>
                </div>

                {/* Display Name & Renderer Mode */}
                <div className="pt-4 border-t border-[var(--border-hairline)] grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="companion-name-input"
                      className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5"
                    >
                      Companion Display Name
                    </label>
                    <input
                      id="companion-name-input"
                      type="text"
                      value={draftAvatar.personaName}
                      onChange={(e) =>
                        updateDraft({ ...draftAvatar, personaName: e.target.value }, draftRoom)
                      }
                      placeholder="Ātmiya"
                      className="w-full h-11 atmiya-input rounded-xl px-3.5 text-sm"
                    />
                  </div>

                  <div>
                    <span className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                      Avatar Renderer Mode
                    </span>
                    <div className="grid grid-cols-3 gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          updateDraft(
                            {
                              ...draftAvatar,
                              avatarType: '3d-glb',
                              threeWsMigrated: true,
                              localGlbMigrated: true,
                              glbModelPath: draftAvatar.glbModelPath || '/models/atmiya-avatar.glb',
                            },
                            draftRoom
                          )
                        }
                        className={`h-11 px-2 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer transition ${
                          activeType === '3d-glb'
                            ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--accent-ink)]'
                            : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        <Box className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">3D GLB</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateDraft(
                            {
                              ...draftAvatar,
                              avatarType: 'three-ws',
                              threeWsMigrated: true,
                              localGlbMigrated: true,
                            },
                            draftRoom
                          )
                        }
                        className={`h-11 px-2 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer transition ${
                          activeType === 'three-ws'
                            ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--accent-ink)]'
                            : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        <Box className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">three.ws</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateDraft(
                            {
                              ...draftAvatar,
                              avatarType: 'custom-image',
                              threeWsMigrated: true,
                              localGlbMigrated: true,
                              customImagePath:
                                draftAvatar.customImagePath === '/avatars/atmiya.png'
                                  ? ''
                                  : draftAvatar.customImagePath || '',
                            },
                            draftRoom
                          )
                        }
                        className={`h-11 px-2 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer transition ${
                          activeType === 'custom-image'
                            ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--accent-ink)]'
                            : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        <ImageIcon className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">2D</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Warm Frame Palette Accent & 2D Portrait Badges */}
                <div className="pt-4 border-t border-[var(--border-hairline)] space-y-4">
                  <div>
                    <h3 className="text-xs font-bold text-[var(--text-primary)]">
                      Portrait Trim &amp; Rim Accent
                    </h3>
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      {OUTFIT_PALETTES.map((item) => {
                        const isSelected = (draftAvatar.outfitColor || '#8e4a62') === item.color;
                        return (
                          <button
                            key={item.label}
                            type="button"
                            onClick={() =>
                              updateDraft(
                                {
                                  ...draftAvatar,
                                  outfitColor: item.color,
                                  outfitStyleLabel: item.label,
                                  accentColor: item.color,
                                },
                                draftRoom
                              )
                            }
                            className={`h-9 px-3 rounded-xl border text-xs font-medium inline-flex items-center gap-2 transition cursor-pointer ${
                              isSelected
                                ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--accent-ink)] font-semibold'
                                : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                            }`}
                          >
                            <span
                              className="w-3 h-3 rounded-full border border-black/15 dark:border-white/30"
                              style={{ backgroundColor: item.color }}
                            />
                            <span>{item.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <h3 className="text-xs font-bold text-[var(--text-primary)]">
                      2D Portrait Overlay Accessories
                    </h3>
                    <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                      Shown only in 2D portrait fallback mode.
                    </p>
                    <div className="mt-2.5 grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {ACCESSORIES.map((acc) => {
                        const isSelected = (draftAvatar.accessory || 'none') === acc.id;
                        return (
                          <button
                            key={acc.id}
                            type="button"
                            onClick={() =>
                              updateDraft({ ...draftAvatar, accessory: acc.id }, draftRoom)
                            }
                            className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                              isSelected
                                ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--accent-ink)]'
                                : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                            }`}
                          >
                            <div className="text-xs font-semibold">{acc.label}</div>
                            <div className="text-[10px] text-[var(--text-muted)] mt-0.5">
                              {acc.desc}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </section>
            )}

            {sectionTab === 'camera-expressions' && (
              <div className="space-y-5">
                {/* Camera Framing Settings */}
                <section className="rounded-2xl atmiya-card p-5 space-y-3 shadow-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-sm font-bold text-[var(--text-primary)] flex items-center gap-1.5">
                        <Camera className="w-4 h-4 text-[var(--accent-primary)]" />
                        <span>Camera Framing Preset</span>
                      </h2>
                      <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                        Sets the default framing on the Home stage and Studio preview.
                      </p>
                    </div>
                    {onResetCamera && (
                      <button
                        type="button"
                        onClick={() => {
                          updateDraft(
                            { ...draftAvatar, defaultCameraPreset: 'upper-body' },
                            draftRoom
                          );
                          onChangeCameraPreset?.('upper-body');
                        }}
                        className="h-9 px-3 rounded-lg bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)] border border-[var(--border-hairline)] text-xs font-medium text-[var(--text-primary)] inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Upper Body</span>
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {CAMERA_PRESET_OPTIONS.map((preset) => {
                      const isSelected = defaultCamera === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => {
                            onChangeCameraPreset?.(preset.id);
                            updateDraft(
                              { ...draftAvatar, defaultCameraPreset: preset.id },
                              draftRoom
                            );
                          }}
                          className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                            isSelected
                              ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--text-primary)]'
                              : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:border-[var(--accent-border)]'
                          }`}
                        >
                          <div className="text-xs font-semibold flex items-center justify-between">
                            <span>{preset.label}</span>
                            {isSelected && (
                              <CheckCircle2 className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                            )}
                          </div>
                          <p className="text-[11px] text-[var(--text-muted)] mt-1 leading-snug">
                            {preset.desc}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </section>

                {/* Expression Preview Grid */}
                <section className="rounded-2xl atmiya-card p-5 space-y-3 shadow-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-sm font-bold text-[var(--text-primary)] flex items-center gap-1.5">
                        <Smile className="w-4 h-4 text-[var(--accent-primary)]" />
                        <span>Facial Expressions ({activeCharacter.shortName})</span>
                      </h2>
                      <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                        Select any supported expression to preview it live on the 3D character.
                      </p>
                    </div>
                    {previewEmotion && onSelectPreviewEmotion && (
                      <button
                        type="button"
                        onClick={() => onSelectPreviewEmotion(null)}
                        className="h-9 px-3 rounded-lg bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)] border border-[var(--border-hairline)] text-xs font-medium text-[var(--text-primary)] cursor-pointer"
                      >
                        Clear Preview
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {AVATAR_EMOTIONS.map((expr) => {
                      const isActive = previewEmotion === expr;
                      const isSupported =
                        !glbInspection || Boolean(glbInspection.supportedExpressions[expr]);
                      return (
                        <button
                          key={expr}
                          type="button"
                          disabled={!isSupported}
                          onClick={() => onSelectPreviewEmotion?.(isActive ? null : expr)}
                          className={`px-3 py-2 rounded-xl border text-left text-xs transition ${
                            !isSupported
                              ? 'border-[var(--border-subtle)] bg-[var(--bg-subtle)]/50 text-[var(--text-muted)] cursor-not-allowed opacity-60'
                              : isActive
                              ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--accent-ink)] font-semibold cursor-pointer'
                              : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:border-[var(--accent-border)] hover:text-[var(--text-primary)] cursor-pointer'
                          }`}
                        >
                          <span className="truncate block">{AVATAR_EMOTION_LABELS[expr]}</span>
                        </button>
                      );
                    })}
                  </div>
                </section>
              </div>
            )}

            {sectionTab === 'room' && (
              <section className="rounded-2xl atmiya-card p-5 space-y-4 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-bold text-[var(--text-primary)]">3D Environments</h2>
                    <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                      Each scene updates the room backdrop, lighting mood, plinth, and floating atmosphere particles.
                    </p>
                  </div>
                  <span className="text-[11px] text-[var(--accent-ink)] font-semibold tabular-nums">
                    {progress.unlockedRoomIds.length}/{STUDIO_ENVIRONMENTS.length} unlocked · {progress.xp} XP
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {STUDIO_ENVIRONMENTS.map((room) => {
                    const Icon = room.icon;
                    const isUnlocked =
                      room.requiredXp === 0 || progress.unlockedRoomIds.includes(room.id);
                    const isSelected = draftRoom.environment === room.id;

                    return (
                      <button
                        key={room.id}
                        type="button"
                        disabled={!isUnlocked}
                        onClick={() =>
                          updateDraft(draftAvatar, {
                            environment: room.id,
                            lightingMood: room.lightingMood,
                          })
                        }
                        className={`p-3.5 rounded-xl border text-left transition ${
                          !isUnlocked
                            ? 'border-[var(--border-subtle)] bg-[var(--bg-subtle)]/50 text-[var(--text-muted)] cursor-not-allowed opacity-70'
                            : isSelected
                            ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--text-primary)] cursor-pointer'
                            : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:border-[var(--accent-border)] cursor-pointer'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 font-semibold text-xs">
                          <span className="flex items-center gap-1.5">
                            <Icon className="w-4 h-4 text-[var(--accent-warm)] shrink-0" />
                            {room.title}
                          </span>
                          {!isUnlocked ? (
                            <span className="inline-flex items-center gap-1 text-[10px] text-[var(--accent-warm)] tabular-nums">
                              <Lock className="w-3 h-3" />
                              {room.requiredXp} XP
                            </span>
                          ) : isSelected ? (
                            <CheckCircle2 className="w-4 h-4 text-[var(--accent-primary)] shrink-0" />
                          ) : null}
                        </div>
                        <p className="text-[11px] text-[var(--text-muted)] mt-1 leading-snug">
                          {room.desc}
                        </p>
                      </button>
                    );
                  })}
                </div>

                {progress.unlockedRoomIds.length < STUDIO_ENVIRONMENTS.length && (
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-[var(--text-secondary)]">
                    <span>Play mini-games to earn XP and unlock Twilight Loft &amp; Cream Solarium.</span>
                    <button
                      type="button"
                      onClick={onNavigatePlay}
                      className="text-[var(--accent-ink)] hover:underline font-semibold cursor-pointer"
                    >
                      Go to Play Hub
                    </button>
                  </div>
                )}
              </section>
            )}
          </div>
        </div>
      )}

      {/* Companion Progress */}
      {sectionTab === 'room' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <section className="rounded-2xl atmiya-card p-5 space-y-3 shadow-xs">
            <h2 className="text-sm font-bold text-[var(--text-primary)] flex items-center gap-2">
              <Award className="w-4 h-4 text-[var(--accent-warm)]" />
              <span>Unlocked Achievements ({progress.achievements.length})</span>
            </h2>
            {progress.achievements.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)] py-4">
                Play any mini-game or greet your companion on Home to earn your first achievement.
              </p>
            ) : (
              <div className="space-y-2">
                {progress.achievements.map((ach) => (
                  <div
                    key={ach.id}
                    className="p-3 rounded-xl atmiya-card-subtle flex items-start justify-between gap-2"
                  >
                    <div>
                      <div className="text-xs font-semibold text-[var(--text-primary)]">
                        {ach.title}
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)]">
                        {ach.description}
                      </div>
                    </div>
                    <span className="text-[10px] text-[var(--text-muted)] shrink-0 tabular-nums">
                      {new Date(ach.unlockedAt).toLocaleDateString()}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-2xl atmiya-card p-5 space-y-3 shadow-xs">
            <h2 className="text-sm font-bold text-[var(--text-primary)] flex items-center gap-2">
              <Clock className="w-4 h-4 text-[var(--accent-primary)]" />
              <span>Recent Companion Activity</span>
            </h2>
            {progress.interactionHistory.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)] py-4">
                Your recent mini-game finishes and playful interactions will appear here.
              </p>
            ) : (
              <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
                {progress.interactionHistory.slice(0, 8).map((entry) => (
                  <div
                    key={entry.id}
                    className="px-3 py-2 rounded-xl atmiya-card-subtle flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="text-[var(--text-primary)] truncate">{entry.label}</span>
                    <span className="text-[var(--accent-ink)] font-semibold tabular-nums shrink-0">
                      +{entry.xpEarned} XP
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );

  return embedded ? content : <SubpageBackdrop>{content}</SubpageBackdrop>;
};
