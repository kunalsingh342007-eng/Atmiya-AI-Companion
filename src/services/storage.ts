import {
  Achievement,
  ACTIVE_GAME_IDS,
  AVATAR_CLOTHING_STYLES,
  AVATAR_EMOTIONS,
  AVATAR_GENDER_VIBES,
  AVATAR_GESTURE_HINTS,
  AVATAR_TYPES,
  CAMERA_FRAMING_PRESETS,
  ChatMessage,
  COMPANION_LANGUAGES,
  COMPANION_PERSONALITIES,
  CompanionLanguage,
  CompanionPersonality,
  CompanionSettings,
  ConversationSession,
  GameId,
  GameOutcome,
  GamePlayStats,
  GameProgress,
  InteractionHistoryEntry,
  LEGACY_GAME_IDS,
  PORTRAIT_ACCESSORY_IDS,
  RecentGameEntry,
  ROOM_ENVIRONMENT_IDS,
  ROOM_LIGHTING_MOODS,
  RoomEnvironmentId,
  SUPPORTED_TTS_VOICES,
  THEME_MODES,
  UserProfile,
  VOICE_ENGINES,
  VOICE_SELECTION_MODES,
} from '../types/companion';
import { getErrorName, isPlainObject } from '../utils/errors';
import { isValidProfileImageUrl } from '../utils/profileImage';
import {
  DEFAULT_CHARACTER_ID,
  resolveCharacterOrFallback,
  sanitizeAllCharacterOutfitTints,
  sanitizeCharacterPreferences,
} from '../components/Avatar/characterRegistry';

function pickEnum<T extends string>(
  value: unknown,
  allowed: readonly T[],
  fallback: T
): T {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value)
    ? (value as T)
    : fallback;
}

function clampSpeechRate(value: unknown, fallback = 1.0): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.max(0.7, Math.min(1.4, Number(value.toFixed(2))));
}

function safeRemoveItem(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    // ignore storage access errors in restricted browsing contexts
  }
}

function sanitizeProfileAvatarUrl(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  return isValidProfileImageUrl(trimmed) ? trimmed : undefined;
}

function sanitizeSafeAssetUrl(
  value: unknown,
  fallback: string,
  allowDataImage = false
): string {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  if (!trimmed) return fallback;
  if (trimmed === '/avatars/atmiya.png') return '';
  if (trimmed.startsWith('/') && !trimmed.startsWith('//') && !trimmed.includes('..')) {
    return trimmed;
  }
  if (allowDataImage && /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? trimmed : fallback;
  } catch {
    return fallback;
  }
}

const SETTINGS_KEY = 'atmiya_companion_settings_v1';
const PROFILE_KEY = 'atmiya_user_profile_v1';
const CONVERSATIONS_KEY = 'atmiya_conversations_v1';
const ACTIVE_CONV_ID_KEY = 'atmiya_active_conv_id_v1';
const PROGRESS_KEY = 'atmiya_game_progress_v1';
const HOME_HINT_KEY = 'atmiya_home_hint_dismissed_v1';

export const DEFAULT_AVATAR_CONFIG: CompanionSettings['avatarConfig'] = {
  genderVibe: 'female',
  personaName: 'Ātmiya',
  accentColor: '#b86c86', // warm rose-plum accent
  clothingStyle: 'modern-casual',
  outfitColor: '#8e4a62',
  outfitStyleLabel: 'Rose Plum',
  accessory: 'none',
  defaultCameraPreset: 'close-up',
  avatarType: '3d-glb',
  selectedCharacterId: DEFAULT_CHARACTER_ID,
  characterPreferences: {},
  characterOutfitTints: {},
  customImagePath: '',
  glbModelPath: '/models/atmiya-avatar.glb',
  threeWsAvatarId: '7f2a722a-ce89-4f13-adba-443f9d962c47',
  threeWsModelUrl:
    'https://three.ws/cdn/u/32cbe0d2-f178-4ef7-8d82-a29f6c6a18cb/wren-9c74a4/mwqqnhw6.glb',
  threeWsMigrated: true,
  localGlbMigrated: true,
  seatedDefaultMigrated: true,
};

export const DEFAULT_ROOM_CONFIG: NonNullable<CompanionSettings['roomConfig']> = {
  environment: 'sunlit-study',
  lightingMood: 'natural',
};

export const DEFAULT_SETTINGS: CompanionSettings = {
  userName: '',
  language: 'auto',
  personality: 'calm',
  voiceEngine: 'gemini-native',
  voiceSelectionMode: 'auto',
  selectedVoice: 'Kore',
  speechRate: 1.0,
  autoSpeakResponse: true,
  handsFreeMode: false,
  theme: 'dark',
  expressionsEnabled: true,
  darkNavyDefaultMigrated: true,
  avatarConfig: DEFAULT_AVATAR_CONFIG,
  roomConfig: DEFAULT_ROOM_CONFIG,
};

const ALL_VALID_GAME_IDS: readonly GameId[] = [...ACTIVE_GAME_IDS, ...LEGACY_GAME_IDS];
const VALID_GAME_OUTCOMES: readonly GameOutcome[] = ['win', 'loss', 'draw', 'completed'];

export const DEFAULT_PLAY_STATS: GamePlayStats = {
  wins: 0,
  losses: 0,
  draws: 0,
  completedGameIds: [],
  recentGames: [],
};

export const DEFAULT_PROGRESS: GameProgress = {
  xp: 0,
  gamesCompleted: 0,
  bestScores: {},
  achievements: [],
  unlockedRoomIds: [
    'sunlit-study',
    'evening-lounge',
    'library',
    'garden',
    'night-sky',
    'neutral-studio',
  ],
  interactionHistory: [],
  playStats: DEFAULT_PLAY_STATS,
};

function computeUnlockedRooms(xp: number, existing: RoomEnvironmentId[]): RoomEnvironmentId[] {
  const unlocked = new Set<RoomEnvironmentId>([
    'sunlit-study',
    'evening-lounge',
    'library',
    'garden',
    'night-sky',
    'neutral-studio',
    ...existing,
  ]);
  if (xp >= 25) unlocked.add('indigo-loft');
  if (xp >= 50) unlocked.add('cream-solarium');
  return Array.from(unlocked);
}

function addAchievementIfMissing(
  list: Achievement[],
  id: string,
  title: string,
  description: string
): Achievement[] {
  if (list.some((a) => a.id === id)) return list;
  return [
    ...list,
    {
      id,
      title,
      description,
      unlockedAt: Date.now(),
    },
  ];
}

function sanitizeAvatarConfig(
  raw: unknown,
  options: { runMigrations?: boolean; forceCloseUp?: boolean } = {}
): CompanionSettings['avatarConfig'] {
  const parsedAvatar = isPlainObject(raw) ? raw : {};
  const mergedAvatar: CompanionSettings['avatarConfig'] = {
    ...DEFAULT_AVATAR_CONFIG,
    genderVibe: pickEnum(parsedAvatar.genderVibe, AVATAR_GENDER_VIBES, DEFAULT_AVATAR_CONFIG.genderVibe),
    personaName:
      typeof parsedAvatar.personaName === 'string' && parsedAvatar.personaName.trim()
        ? parsedAvatar.personaName.trim().slice(0, 60)
        : DEFAULT_AVATAR_CONFIG.personaName,
    accentColor:
      typeof parsedAvatar.accentColor === 'string' && parsedAvatar.accentColor.trim()
        ? parsedAvatar.accentColor.trim().slice(0, 32)
        : DEFAULT_AVATAR_CONFIG.accentColor,
    clothingStyle: pickEnum(
      parsedAvatar.clothingStyle,
      AVATAR_CLOTHING_STYLES,
      DEFAULT_AVATAR_CONFIG.clothingStyle
    ),
    outfitColor:
      typeof parsedAvatar.outfitColor === 'string'
        ? parsedAvatar.outfitColor
        : DEFAULT_AVATAR_CONFIG.outfitColor,
    outfitStyleLabel:
      typeof parsedAvatar.outfitStyleLabel === 'string'
        ? parsedAvatar.outfitStyleLabel
        : DEFAULT_AVATAR_CONFIG.outfitStyleLabel,
    accessory: pickEnum(
      parsedAvatar.accessory,
      PORTRAIT_ACCESSORY_IDS,
      DEFAULT_AVATAR_CONFIG.accessory ?? 'none'
    ),
    defaultCameraPreset: pickEnum(
      parsedAvatar.defaultCameraPreset,
      CAMERA_FRAMING_PRESETS,
      DEFAULT_AVATAR_CONFIG.defaultCameraPreset ?? 'close-up'
    ),
    avatarType: pickEnum(
      parsedAvatar.avatarType,
      AVATAR_TYPES,
      DEFAULT_AVATAR_CONFIG.avatarType ?? '3d-glb'
    ),
    selectedCharacterId: (() => {
      const candidatePath = sanitizeSafeAssetUrl(
        parsedAvatar.glbModelPath,
        DEFAULT_AVATAR_CONFIG.glbModelPath || '/models/atmiya-avatar.glb'
      );
      return resolveCharacterOrFallback(
        typeof parsedAvatar.selectedCharacterId === 'string'
          ? parsedAvatar.selectedCharacterId
          : undefined,
        candidatePath
      ).id;
    })(),
    characterPreferences: sanitizeCharacterPreferences(parsedAvatar.characterPreferences),
    characterOutfitTints: sanitizeAllCharacterOutfitTints(parsedAvatar.characterOutfitTints),
    customImagePath: sanitizeSafeAssetUrl(parsedAvatar.customImagePath, '', true),
    glbModelPath: sanitizeSafeAssetUrl(
      parsedAvatar.glbModelPath,
      DEFAULT_AVATAR_CONFIG.glbModelPath || '/models/atmiya-avatar.glb'
    ),
    threeWsAvatarId:
      typeof parsedAvatar.threeWsAvatarId === 'string'
        ? parsedAvatar.threeWsAvatarId
        : DEFAULT_AVATAR_CONFIG.threeWsAvatarId,
    threeWsModelUrl: sanitizeSafeAssetUrl(
      parsedAvatar.threeWsModelUrl,
      DEFAULT_AVATAR_CONFIG.threeWsModelUrl || ''
    ),
    threeWsMigrated:
      typeof parsedAvatar.threeWsMigrated === 'boolean'
        ? parsedAvatar.threeWsMigrated
        : DEFAULT_AVATAR_CONFIG.threeWsMigrated,
    localGlbMigrated:
      typeof parsedAvatar.localGlbMigrated === 'boolean'
        ? parsedAvatar.localGlbMigrated
        : false,
    seatedDefaultMigrated:
      typeof parsedAvatar.seatedDefaultMigrated === 'boolean'
        ? parsedAvatar.seatedDefaultMigrated
        : false,
  };

  if (options.runMigrations) {
    if (!parsedAvatar.localGlbMigrated) {
      mergedAvatar.avatarType = '3d-glb';
      mergedAvatar.glbModelPath = mergedAvatar.glbModelPath || '/models/atmiya-avatar.glb';
      mergedAvatar.localGlbMigrated = true;
    }
    if (!parsedAvatar.seatedDefaultMigrated) {
      mergedAvatar.defaultCameraPreset = 'close-up';
      mergedAvatar.seatedDefaultMigrated = true;
    }
  }
  if (options.forceCloseUp) {
    mergedAvatar.defaultCameraPreset = 'close-up';
  }
  return mergedAvatar;
}

function sanitizeRoomConfig(raw: unknown): NonNullable<CompanionSettings['roomConfig']> {
  const parsedRoom = isPlainObject(raw) ? raw : {};
  return {
    environment: pickEnum(
      parsedRoom.environment,
      ROOM_ENVIRONMENT_IDS,
      DEFAULT_ROOM_CONFIG.environment
    ),
    lightingMood: pickEnum(
      parsedRoom.lightingMood,
      ROOM_LIGHTING_MOODS,
      DEFAULT_ROOM_CONFIG.lightingMood
    ),
  };
}

function sanitizeSettingsObject(
  parsed: Record<string, unknown>,
  options: { runMigrations?: boolean } = {}
): { resolved: CompanionSettings; needsDarkNavyMigration: boolean } {
  const needsDarkNavyMigration = Boolean(options.runMigrations && !parsed.darkNavyDefaultMigrated);
  const resolved: CompanionSettings = {
    userName: typeof parsed.userName === 'string' ? parsed.userName.slice(0, 80) : '',
    language: pickEnum(parsed.language, COMPANION_LANGUAGES, DEFAULT_SETTINGS.language),
    personality: pickEnum(parsed.personality, COMPANION_PERSONALITIES, DEFAULT_SETTINGS.personality),
    voiceEngine: pickEnum(parsed.voiceEngine, VOICE_ENGINES, DEFAULT_SETTINGS.voiceEngine),
    voiceSelectionMode: pickEnum(
      parsed.voiceSelectionMode,
      VOICE_SELECTION_MODES,
      DEFAULT_SETTINGS.voiceSelectionMode ?? 'auto'
    ),
    selectedVoice: pickEnum(
      parsed.selectedVoice,
      SUPPORTED_TTS_VOICES,
      DEFAULT_SETTINGS.selectedVoice as (typeof SUPPORTED_TTS_VOICES)[number]
    ),
    speechRate: clampSpeechRate(parsed.speechRate, DEFAULT_SETTINGS.speechRate),
    autoSpeakResponse:
      typeof parsed.autoSpeakResponse === 'boolean'
        ? parsed.autoSpeakResponse
        : DEFAULT_SETTINGS.autoSpeakResponse,
    handsFreeMode:
      typeof parsed.handsFreeMode === 'boolean'
        ? parsed.handsFreeMode
        : DEFAULT_SETTINGS.handsFreeMode,
    theme: needsDarkNavyMigration
      ? 'dark'
      : pickEnum(parsed.theme, THEME_MODES, DEFAULT_SETTINGS.theme),
    expressionsEnabled:
      typeof parsed.expressionsEnabled === 'boolean' ? parsed.expressionsEnabled : true,
    darkNavyDefaultMigrated: true,
    avatarConfig: sanitizeAvatarConfig(parsed.avatarConfig, {
      runMigrations: options.runMigrations,
      forceCloseUp: needsDarkNavyMigration,
    }),
    roomConfig: sanitizeRoomConfig(parsed.roomConfig),
  };
  return { resolved, needsDarkNavyMigration };
}

function sanitizeProgressObject(raw: unknown): GameProgress {
  if (!isPlainObject(raw)) return DEFAULT_PROGRESS;
  const xp = typeof raw.xp === 'number' && Number.isFinite(raw.xp) && raw.xp >= 0 ? raw.xp : 0;
  const gamesCompleted =
    typeof raw.gamesCompleted === 'number' && Number.isFinite(raw.gamesCompleted) && raw.gamesCompleted >= 0
      ? Math.floor(raw.gamesCompleted)
      : 0;
  const existingRooms = Array.isArray(raw.unlockedRoomIds)
    ? raw.unlockedRoomIds.filter((r): r is RoomEnvironmentId =>
        typeof r === 'string' && (ROOM_ENVIRONMENT_IDS as readonly string[]).includes(r)
      )
    : [];

  const bestScores: Partial<Record<GameId, number>> = {};
  if (isPlainObject(raw.bestScores)) {
    for (const gameId of ALL_VALID_GAME_IDS) {
      const score = raw.bestScores[gameId];
      if (typeof score === 'number' && Number.isFinite(score) && score >= 0) {
        bestScores[gameId] = score;
      }
    }
  }

  const achievements: Achievement[] = Array.isArray(raw.achievements)
    ? raw.achievements
        .filter(
          (a): a is Record<string, unknown> =>
            isPlainObject(a) && typeof a.id === 'string' && typeof a.title === 'string'
        )
        .map((a) => ({
          id: a.id as string,
          title: a.title as string,
          description: typeof a.description === 'string' ? a.description : '',
          unlockedAt:
            typeof a.unlockedAt === 'number' && Number.isFinite(a.unlockedAt)
              ? a.unlockedAt
              : Date.now(),
        }))
    : [];

  const interactionHistory: InteractionHistoryEntry[] = Array.isArray(raw.interactionHistory)
    ? raw.interactionHistory
        .filter(
          (e): e is Record<string, unknown> =>
            isPlainObject(e) && typeof e.id === 'string' && typeof e.label === 'string'
        )
        .map((e) => ({
          id: e.id as string,
          label: e.label as string,
          xpEarned:
            typeof e.xpEarned === 'number' && Number.isFinite(e.xpEarned) ? e.xpEarned : 0,
          timestamp:
            typeof e.timestamp === 'number' && Number.isFinite(e.timestamp)
              ? e.timestamp
              : Date.now(),
        }))
        .slice(0, 20)
    : [];

  const rawStats = isPlainObject(raw.playStats) ? raw.playStats : {};
  const completedGameIds = Array.isArray(rawStats.completedGameIds)
    ? Array.from(
        new Set(
          rawStats.completedGameIds.filter(
            (id): id is GameId =>
              typeof id === 'string' && (ALL_VALID_GAME_IDS as readonly string[]).includes(id)
          )
        )
      )
    : [];
  const recentGames: RecentGameEntry[] = Array.isArray(rawStats.recentGames)
    ? rawStats.recentGames
        .filter(
          (entry): entry is Record<string, unknown> =>
            isPlainObject(entry) &&
            typeof entry.id === 'string' &&
            typeof entry.gameId === 'string' &&
            (ALL_VALID_GAME_IDS as readonly string[]).includes(entry.gameId) &&
            typeof entry.gameTitle === 'string'
        )
        .map((entry) => ({
          id: entry.id as string,
          gameId: entry.gameId as GameId,
          gameTitle: entry.gameTitle as string,
          score:
            typeof entry.score === 'number' && Number.isFinite(entry.score) && entry.score >= 0
              ? Math.round(entry.score)
              : 0,
          xpEarned:
            typeof entry.xpEarned === 'number' && Number.isFinite(entry.xpEarned) && entry.xpEarned >= 0
              ? Math.round(entry.xpEarned)
              : 0,
          outcome: pickEnum(entry.outcome, VALID_GAME_OUTCOMES, 'completed'),
          mode: typeof entry.mode === 'string' ? entry.mode.slice(0, 32) : 'Solo',
          timestamp:
            typeof entry.timestamp === 'number' && Number.isFinite(entry.timestamp)
              ? entry.timestamp
              : Date.now(),
        }))
        .slice(0, 16)
    : [];

  const playStats: GamePlayStats = {
    wins:
      typeof rawStats.wins === 'number' && Number.isFinite(rawStats.wins) && rawStats.wins >= 0
        ? Math.floor(rawStats.wins)
        : 0,
    losses:
      typeof rawStats.losses === 'number' && Number.isFinite(rawStats.losses) && rawStats.losses >= 0
        ? Math.floor(rawStats.losses)
        : 0,
    draws:
      typeof rawStats.draws === 'number' && Number.isFinite(rawStats.draws) && rawStats.draws >= 0
        ? Math.floor(rawStats.draws)
        : 0,
    lastPlayedGameId:
      typeof rawStats.lastPlayedGameId === 'string' &&
      (ALL_VALID_GAME_IDS as readonly string[]).includes(rawStats.lastPlayedGameId)
        ? (rawStats.lastPlayedGameId as GameId)
        : undefined,
    completedGameIds,
    dailyChallengeDate:
      typeof rawStats.dailyChallengeDate === 'string'
        ? rawStats.dailyChallengeDate.slice(0, 16)
        : undefined,
    recentGames,
  };

  return {
    xp,
    gamesCompleted,
    bestScores,
    achievements,
    unlockedRoomIds: computeUnlockedRooms(xp, existingRooms),
    interactionHistory,
    playStats,
  };
}

function sanitizeConversationList(raw: unknown): ConversationSession[] {
  if (!Array.isArray(raw)) return [];
  const now = Date.now();
  return raw
    .filter(
      (c): c is Record<string, unknown> =>
        isPlainObject(c) && typeof c.id === 'string' && Boolean(c.id.trim())
    )
    .map((c) => {
      const messages: ChatMessage[] = Array.isArray(c.messages)
        ? c.messages
            .filter(
              (m): m is Record<string, unknown> =>
                isPlainObject(m) &&
                typeof m.content === 'string' &&
                (m.role === 'user' || m.role === 'model')
            )
            .map((m, idx) => ({
              id: typeof m.id === 'string' && m.id ? m.id : `msg_${now}_${idx}`,
              role: m.role as 'user' | 'model',
              content: m.content as string,
              timestamp:
                typeof m.timestamp === 'number' && Number.isFinite(m.timestamp)
                  ? m.timestamp
                  : now,
              ...(typeof m.detectedLanguage === 'string'
                ? { detectedLanguage: m.detectedLanguage }
                : {}),
              ...(typeof m.emotion === 'string' &&
              (AVATAR_EMOTIONS as readonly string[]).includes(m.emotion)
                ? { emotion: m.emotion as ChatMessage['emotion'] }
                : {}),
              ...(typeof m.emotionIntensity === 'number' && Number.isFinite(m.emotionIntensity)
                ? { emotionIntensity: Math.max(0, Math.min(1, m.emotionIntensity)) }
                : {}),
              ...(typeof m.gestureHint === 'string' &&
              (AVATAR_GESTURE_HINTS as readonly string[]).includes(m.gestureHint)
                ? { gestureHint: m.gestureHint as ChatMessage['gestureHint'] }
                : {}),
              ...(typeof m.isVoiceInput === 'boolean' ? { isVoiceInput: m.isVoiceInput } : {}),
            }))
        : [];

      return {
        id: c.id as string,
        title: typeof c.title === 'string' && c.title.trim() ? c.title : 'Conversation',
        createdAt:
          typeof c.createdAt === 'number' && Number.isFinite(c.createdAt) ? c.createdAt : now,
        updatedAt:
          typeof c.updatedAt === 'number' && Number.isFinite(c.updatedAt) ? c.updatedAt : now,
        messages,
        personality: pickEnum(
          c.personality,
          COMPANION_PERSONALITIES,
          DEFAULT_SETTINGS.personality
        ),
        language: pickEnum(c.language, COMPANION_LANGUAGES, DEFAULT_SETTINGS.language),
      };
    });
}

export const storage = {
  getSettings(): CompanionSettings {
    try {
      const data = localStorage.getItem(SETTINGS_KEY);
      if (!data) return DEFAULT_SETTINGS;
      const parsed: unknown = JSON.parse(data);
      if (!isPlainObject(parsed)) {
        return DEFAULT_SETTINGS;
      }
      const { resolved, needsDarkNavyMigration } = sanitizeSettingsObject(parsed, {
        runMigrations: true,
      });
      if (needsDarkNavyMigration) {
        try {
          localStorage.setItem(SETTINGS_KEY, JSON.stringify(resolved));
        } catch {
          // ignore storage quota errors
        }
      }
      return resolved;
    } catch {
      return DEFAULT_SETTINGS;
    }
  },

  saveSettings(settings: CompanionSettings): void {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch (e) {
      console.error('Failed to save settings:', e);
    }
  },

  getProfile(): UserProfile {
    const now = Date.now();
    try {
      const raw = localStorage.getItem(PROFILE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          return {
            displayName: typeof parsed.displayName === 'string' ? parsed.displayName : '',
            avatarDataUrl: sanitizeProfileAvatarUrl(parsed.avatarDataUrl),
            bio: typeof parsed.bio === 'string' ? parsed.bio : '',
            onboardingCompleted: Boolean(parsed.onboardingCompleted),
            createdAt: typeof parsed.createdAt === 'number' ? parsed.createdAt : now,
            updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : now,
          };
        }
      }

      // Migrate returning pre-v1 users who already configured a name or saved conversations
      const existingSettings = this.getSettings();
      const existingConvs = this.getConversations();
      const hasPriorUsage =
        Boolean(existingSettings.userName?.trim()) ||
        existingConvs.some((c) => Array.isArray(c.messages) && c.messages.length > 0);

      if (hasPriorUsage) {
        const migrated: UserProfile = {
          displayName: existingSettings.userName?.trim() || '',
          bio: '',
          onboardingCompleted: true,
          createdAt: now,
          updatedAt: now,
        };
        this.saveProfile(migrated);
        return migrated;
      }
    } catch {
      // fall through to clean default
    }

    return {
      displayName: '',
      bio: '',
      onboardingCompleted: false,
      createdAt: now,
      updatedAt: now,
    };
  },

  saveProfile(profile: UserProfile): { ok: boolean; error?: string } {
    try {
      const sanitized: UserProfile = {
        ...profile,
        displayName: profile.displayName.trim().slice(0, 80),
        avatarDataUrl: sanitizeProfileAvatarUrl(profile.avatarDataUrl),
        bio: profile.bio ? profile.bio.trim().slice(0, 240) : '',
        updatedAt: Date.now(),
      };
      localStorage.setItem(PROFILE_KEY, JSON.stringify(sanitized));
      return { ok: true };
    } catch (e: unknown) {
      console.error('Failed to save user profile:', e);
      return {
        ok: false,
        error:
          getErrorName(e) === 'QuotaExceededError'
            ? 'Browser storage is full. Try removing or using a smaller profile image.'
            : 'Could not save profile to browser storage.',
      };
    }
  },

  getProgress(): GameProgress {
    try {
      const data = localStorage.getItem(PROGRESS_KEY);
      if (!data) return DEFAULT_PROGRESS;
      const parsed: unknown = JSON.parse(data);
      return sanitizeProgressObject(parsed);
    } catch {
      return DEFAULT_PROGRESS;
    }
  },

  saveProgress(progress: GameProgress): void {
    try {
      localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
    } catch (e) {
      console.error('Failed to save game progress:', e);
    }
  },

  recordGameCompletion(params: {
    gameId: GameId;
    gameTitle: string;
    score: number;
    xpReward: number;
    outcome?: GameOutcome;
    mode?: string;
    isDailyFeatured?: boolean;
  }): { progress: GameProgress; newAchievements: Achievement[]; newlyUnlockedRooms: RoomEnvironmentId[] } {
    const current = this.getProgress();
    const safeScore = Number.isFinite(params.score) && params.score >= 0 ? Math.round(params.score) : 0;
    const safeXp = Number.isFinite(params.xpReward) && params.xpReward >= 0 ? Math.round(params.xpReward) : 0;
    const outcome: GameOutcome = params.outcome ?? 'completed';
    const mode = params.mode?.trim() || 'Solo';
    const todayKey = new Date().toISOString().slice(0, 10);
    const prevStats = current.playStats ?? DEFAULT_PLAY_STATS;
    const grantsDailyBonus = Boolean(
      params.isDailyFeatured && prevStats.dailyChallengeDate !== todayKey
    );
    const totalXpEarned = safeXp + (grantsDailyBonus ? 10 : 0);

    const nextXp = current.xp + totalXpEarned;
    const prevBest = current.bestScores[params.gameId] ?? 0;

    let achievements = [...current.achievements];
    achievements = addAchievementIfMissing(
      achievements,
      'first-play',
      'Playful Start',
      'Completed your first mini-game with Ātmiya.'
    );

    const gameAchievements: Partial<Record<GameId, [string, string, string]>> = {
      'memory-match': ['memory-master', 'Memory Match Finisher', 'Matched all pairs in Memory Match.'],
      'guess-character': ['character-detective', 'Sharp Observer', 'Completed a round of Guess the Character.'],
      'rock-paper-scissors': ['rps-champion', 'Quick Reflexes', 'Finished a match of Rock Paper Scissors.'],
      'word-quest': ['word-explorer', 'Word Explorer', 'Solved scrambles and riddles in Word Quest.'],
      'tic-tac-toe': ['tactician', 'Grid Tactician', 'Completed a match of Tic-Tac-Toe.'],
      'quiz-duel': ['quiz-whiz', 'Curious Mind', 'Completed a round of Quiz Duel.'],
      'star-catcher': ['star-collector', 'Star Collector', 'Caught falling stars in Star Catcher.'],
      'draw-guess': ['sketch-artist', 'Cozy Sketcher', 'Shared a drawing round in Draw & Guess.'],
      'companion-quest': ['story-wanderer', 'Story Wanderer', 'Reached an ending in Companion Quest.'],
      'quick-quiz': ['quiz-whiz', 'Curious Mind', 'Completed a round of Quick Quiz.'],
      'pattern-match': ['pattern-pro', 'Pattern Seeker', 'Completed a Pattern Match session.'],
    };

    const matchedAch = gameAchievements[params.gameId];
    if (matchedAch) {
      achievements = addAchievementIfMissing(achievements, matchedAch[0], matchedAch[1], matchedAch[2]);
    }

    const completedSet = new Set<GameId>([...prevStats.completedGameIds, params.gameId]);
    const activePlayedCount = ACTIVE_GAME_IDS.filter((id) => completedSet.has(id)).length;
    if (activePlayedCount >= ACTIVE_GAME_IDS.length) {
      achievements = addAchievementIfMissing(
        achievements,
        'all-rounder',
        'Arcade All-Rounder',
        'Played every single game in Play & Win.'
      );
    }

    const nextRooms = computeUnlockedRooms(nextXp, current.unlockedRoomIds);
    const newlyUnlockedRooms = nextRooms.filter((r) => !current.unlockedRoomIds.includes(r));

    if (nextRooms.length >= ROOM_ENVIRONMENT_IDS.length) {
      achievements = addAchievementIfMissing(
        achievements,
        'theme-collector',
        'Room Stylist',
        'Unlocked every cozy room atmosphere.'
      );
    }

    const newAchievements = achievements.filter(
      (a) => !current.achievements.some((prev) => prev.id === a.id)
    );

    const nextPlayStats: GamePlayStats = {
      wins: prevStats.wins + (outcome === 'win' ? 1 : 0),
      losses: prevStats.losses + (outcome === 'loss' ? 1 : 0),
      draws: prevStats.draws + (outcome === 'draw' ? 1 : 0),
      lastPlayedGameId: params.gameId,
      completedGameIds: Array.from(completedSet),
      dailyChallengeDate: grantsDailyBonus ? todayKey : prevStats.dailyChallengeDate,
      recentGames: [
        {
          id: 'gm_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
          gameId: params.gameId,
          gameTitle: params.gameTitle,
          score: safeScore,
          xpEarned: totalXpEarned,
          outcome,
          mode,
          timestamp: Date.now(),
        },
        ...prevStats.recentGames,
      ].slice(0, 16),
    };

    const nextProgress: GameProgress = {
      xp: nextXp,
      gamesCompleted: current.gamesCompleted + 1,
      bestScores: {
        ...current.bestScores,
        [params.gameId]: Math.max(prevBest, safeScore),
      },
      achievements,
      unlockedRoomIds: nextRooms,
      interactionHistory: [
        {
          id: 'act_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
          label: `Completed ${params.gameTitle} (Score: ${safeScore})`,
          xpEarned: totalXpEarned,
          timestamp: Date.now(),
        },
        ...current.interactionHistory,
      ].slice(0, 20),
      playStats: nextPlayStats,
    };

    this.saveProgress(nextProgress);
    return { progress: nextProgress, newAchievements, newlyUnlockedRooms };
  },

  recordInteraction(label: string, xpReward = 5): {
    progress: GameProgress;
    newlyUnlockedRooms: RoomEnvironmentId[];
  } {
    const current = this.getProgress();
    const nextXp = current.xp + xpReward;
    const nextRooms = computeUnlockedRooms(nextXp, current.unlockedRoomIds);
    const newlyUnlockedRooms = nextRooms.filter((r) => !current.unlockedRoomIds.includes(r));

    let achievements = [...current.achievements];
    achievements = addAchievementIfMissing(
      achievements,
      'warm-welcome',
      'Friendly Hello',
      'Shared an interactive moment with Ātmiya.'
    );

    const nextProgress: GameProgress = {
      ...current,
      xp: nextXp,
      achievements,
      unlockedRoomIds: nextRooms,
      interactionHistory: [
        {
          id: 'act_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
          label,
          xpEarned: xpReward,
          timestamp: Date.now(),
        },
        ...current.interactionHistory,
      ].slice(0, 20),
    };

    this.saveProgress(nextProgress);
    return { progress: nextProgress, newlyUnlockedRooms };
  },

  isHomeHintDismissed(): boolean {
    try {
      return localStorage.getItem(HOME_HINT_KEY) === 'true';
    } catch {
      return false;
    }
  },

  dismissHomeHint(): void {
    try {
      localStorage.setItem(HOME_HINT_KEY, 'true');
    } catch {
      // ignore storage failure
    }
  },

  getConversations(): ConversationSession[] {
    try {
      const data = localStorage.getItem(CONVERSATIONS_KEY);
      if (!data) return [];
      const parsed: unknown = JSON.parse(data);
      return sanitizeConversationList(parsed);
    } catch {
      return [];
    }
  },

  saveConversations(sessions: ConversationSession[]): void {
    try {
      localStorage.setItem(CONVERSATIONS_KEY, JSON.stringify(sessions));
    } catch (e) {
      console.error('Failed to save conversations:', e);
    }
  },

  getActiveConversationId(): string | null {
    try {
      return localStorage.getItem(ACTIVE_CONV_ID_KEY);
    } catch {
      return null;
    }
  },

  setActiveConversationId(id: string): void {
    try {
      localStorage.setItem(ACTIVE_CONV_ID_KEY, id);
    } catch (e) {
      console.error('Failed to set active conversation:', e);
    }
  },

  createConversation(
    personality: CompanionPersonality = DEFAULT_SETTINGS.personality,
    language: CompanionLanguage = DEFAULT_SETTINGS.language
  ): ConversationSession {
    const newConv: ConversationSession = {
      id: 'conv_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8),
      title: 'New Conversation',
      createdAt: Date.now(),
      updatedAt: Date.now(),
      messages: [],
      personality,
      language,
    };
    const list = this.getConversations();
    list.unshift(newConv);
    this.saveConversations(list);
    this.setActiveConversationId(newConv.id);
    return newConv;
  },

  updateConversation(id: string, updates: Partial<ConversationSession>): void {
    const list = this.getConversations().map((c) =>
      c.id === id ? { ...c, ...updates, updatedAt: Date.now() } : c
    );
    this.saveConversations(list);
  },

  deleteConversation(id: string): void {
    const list = this.getConversations().filter((c) => c.id !== id);
    this.saveConversations(list);
    if (this.getActiveConversationId() === id) {
      if (list.length > 0) {
        this.setActiveConversationId(list[0].id);
      } else {
        safeRemoveItem(ACTIVE_CONV_ID_KEY);
      }
    }
  },

  clearAllConversations(): void {
    this.saveConversations([]);
    safeRemoveItem(ACTIVE_CONV_ID_KEY);
  },

  exportAllData(): string {
    const exportObject = {
      appName: 'Ātmiya AI Companion',
      version: '1.0.0',
      exportedAt: new Date().toISOString(),
      profile: this.getProfile(),
      settings: this.getSettings(),
      conversations: this.getConversations(),
      progress: this.getProgress(),
    };
    return JSON.stringify(exportObject, null, 2);
  },

  importData(jsonString: string): boolean {
    try {
      const data: unknown = JSON.parse(jsonString);
      if (!isPlainObject(data)) {
        return false;
      }

      let importedAny = false;
      if (isPlainObject(data.profile)) {
        this.saveProfile({
          displayName: typeof data.profile.displayName === 'string' ? data.profile.displayName : '',
          avatarDataUrl: sanitizeProfileAvatarUrl(data.profile.avatarDataUrl),
          bio: typeof data.profile.bio === 'string' ? data.profile.bio : '',
          onboardingCompleted: Boolean(data.profile.onboardingCompleted),
          createdAt:
            typeof data.profile.createdAt === 'number' && Number.isFinite(data.profile.createdAt)
              ? data.profile.createdAt
              : Date.now(),
          updatedAt: Date.now(),
        });
        importedAny = true;
      }
      if (isPlainObject(data.settings)) {
        const { resolved } = sanitizeSettingsObject(data.settings, { runMigrations: false });
        this.saveSettings(resolved);
        importedAny = true;
      }
      if (Array.isArray(data.conversations)) {
        const validConversations = sanitizeConversationList(data.conversations);
        this.saveConversations(validConversations);
        if (validConversations.length > 0) {
          this.setActiveConversationId(validConversations[0].id);
        }
        importedAny = true;
      }
      if (isPlainObject(data.progress)) {
        this.saveProgress(sanitizeProgressObject(data.progress));
        importedAny = true;
      }
      return importedAny;
    } catch (e: unknown) {
      console.error('Failed to import data:', e);
      return false;
    }
  },
};
