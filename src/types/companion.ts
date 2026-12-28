export const COMPANION_LANGUAGES = ['auto', 'hi', 'hinglish', 'en'] as const;
export type CompanionLanguage = (typeof COMPANION_LANGUAGES)[number];

export const COMPANION_PERSONALITIES = [
  'calm',
  'friendly',
  'reflective',
  'study',
  'creative',
] as const;
export type CompanionPersonality = (typeof COMPANION_PERSONALITIES)[number];

export type AvatarState =
  | 'idle'
  | 'listening'
  | 'thinking'
  | 'preparing_audio'
  | 'speaking'
  | 'interrupted'
  | 'connecting'
  | 'error';

export const AVATAR_EMOTIONS = [
  'neutral',
  'happy',
  'smile',
  'laughing',
  'encouraging',
  'sad',
  'thinking',
  'confused',
  'surprised',
  'curious',
  'worried',
  'concerned',
  'empathetic',
  'excited',
  'calm',
  'disappointed',
  'winking',
  'talking',
] as const;

export type AvatarEmotion = (typeof AVATAR_EMOTIONS)[number];

export const AVATAR_GESTURE_HINTS = [
  'none',
  'gentle_nod',
  'nod',
  'wave',
  'open_palm',
  'head_tilt',
] as const;

export type AvatarGestureHint = (typeof AVATAR_GESTURE_HINTS)[number];

export interface StructuredEmotionResponse {
  text: string;
  emotion: AvatarEmotion;
  intensity: number;
  gesture: AvatarGestureHint;
}

export const CORE_COMPANION_EMOTIONS = [
  'neutral',
  'happy',
  'thinking',
  'concerned',
] as const;

export type CoreCompanionEmotion = (typeof CORE_COMPANION_EMOTIONS)[number];

export const UNIFIED_ANIMATION_STATES = [
  'idle',
  'greeting',
  'listening',
  'thinking',
  'preparing_audio',
  'speaking',
  'gesturing',
  'interrupted',
  'error',
  'happy',
  'concerned',
  'goodbye',
] as const;

export type UnifiedAnimationState = (typeof UNIFIED_ANIMATION_STATES)[number];

export interface AvatarAnimationRequest {
  animationState?: UnifiedAnimationState;
  emotion?: AvatarEmotion;
  gesture?: 'none' | 'wave' | 'nod';
  gestureHint?: AvatarGestureHint;
  speechText?: string;
  intensity?: number;
  durationMs?: number;
}

export const AVATAR_EMOTION_LABELS: Record<AvatarEmotion, string> = {
  neutral: 'Neutral / Listening',
  happy: 'Happy',
  smile: 'Natural Smile',
  laughing: 'Laughing',
  encouraging: 'Encouraging',
  sad: 'Sad',
  thinking: 'Thinking',
  confused: 'Confused',
  surprised: 'Surprised',
  curious: 'Curious',
  worried: 'Worried',
  concerned: 'Concerned',
  empathetic: 'Empathetic',
  excited: 'Excited',
  calm: 'Calm',
  disappointed: 'Disappointed',
  winking: 'Winking',
  talking: 'Talking',
};

export interface EmotionMetadata {
  emotion: AvatarEmotion;
  intensity: number;
  gesture?: AvatarGestureHint;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  content: string;
  timestamp: number;
  detectedLanguage?: string;
  emotion?: AvatarEmotion;
  emotionIntensity?: number;
  gestureHint?: AvatarGestureHint;
  audioUrl?: string;
  isVoiceInput?: boolean;
}

export interface ConversationSession {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  messages: ChatMessage[];
  personality: CompanionPersonality;
  language: CompanionLanguage;
}

export type ActiveNavTab =
  | 'home'
  | 'history'
  | 'play'
  | 'settings';

export interface UserProfile {
  displayName: string;
  avatarDataUrl?: string;
  bio?: string;
  onboardingCompleted: boolean;
  createdAt: number;
  updatedAt: number;
}

export const ROOM_ENVIRONMENT_IDS = [
  'sunlit-study',
  'evening-lounge',
  'library',
  'garden',
  'night-sky',
  'indigo-loft',
  'cream-solarium',
  'neutral-studio',
] as const;
export type RoomEnvironmentId = (typeof ROOM_ENVIRONMENT_IDS)[number];

export const PORTRAIT_ACCESSORY_IDS = [
  'none',
  'lotus-pin',
  'star-clip',
  'glasses-frame',
] as const;
export type PortraitAccessoryId = (typeof PORTRAIT_ACCESSORY_IDS)[number];

export const ROOM_LIGHTING_MOODS = ['natural', 'warm', 'soft-evening'] as const;
export type RoomLightingMood = (typeof ROOM_LIGHTING_MOODS)[number];

export interface RoomConfig {
  environment: RoomEnvironmentId;
  lightingMood: RoomLightingMood;
}

export type MicPermissionStatus = 'granted' | 'denied' | 'prompt' | 'unsupported' | 'unknown';

export const ACTIVE_GAME_IDS = [
  'memory-match',
  'guess-character',
  'rock-paper-scissors',
  'word-quest',
  'tic-tac-toe',
  'quiz-duel',
  'star-catcher',
  'draw-guess',
  'companion-quest',
] as const;

export type ActiveGameId = (typeof ACTIVE_GAME_IDS)[number];

/** Legacy game IDs retained for backward-compatible saved score sanitization. */
export const LEGACY_GAME_IDS = ['quick-quiz', 'pattern-match'] as const;
export type LegacyGameId = (typeof LEGACY_GAME_IDS)[number];

export type GameId = ActiveGameId | LegacyGameId;

export type GameOutcome = 'win' | 'loss' | 'draw' | 'completed';

export interface RecentGameEntry {
  id: string;
  gameId: GameId;
  gameTitle: string;
  score: number;
  xpEarned: number;
  outcome: GameOutcome;
  mode: string;
  timestamp: number;
}

export interface GamePlayStats {
  wins: number;
  losses: number;
  draws: number;
  lastPlayedGameId?: GameId;
  completedGameIds: GameId[];
  dailyChallengeDate?: string;
  recentGames: RecentGameEntry[];
}

export interface Achievement {
  id: string;
  title: string;
  description: string;
  unlockedAt: number;
}

export interface InteractionHistoryEntry {
  id: string;
  label: string;
  xpEarned: number;
  timestamp: number;
}

export interface GameProgress {
  xp: number;
  gamesCompleted: number;
  bestScores: Partial<Record<GameId, number>>;
  achievements: Achievement[];
  unlockedRoomIds: RoomEnvironmentId[];
  interactionHistory: InteractionHistoryEntry[];
  playStats?: GamePlayStats;
}

export const CAMERA_FRAMING_PRESETS = ['close-up', 'upper-body', 'full-body'] as const;
export type CameraFramingPreset = (typeof CAMERA_FRAMING_PRESETS)[number];

export const AVATAR_GENDER_VIBES = ['female', 'male', 'androgynous'] as const;
export const AVATAR_CLOTHING_STYLES = ['modern-casual', 'traditional-kurta', 'tech-hoodie'] as const;
export const AVATAR_TYPES = ['three-ws', '3d-glb', 'custom-image', 'vector'] as const;

export interface CharacterMotionSettings {
  idleEnabled: boolean;
  autoBlinkEnabled: boolean;
  motionIntensity: number;
  animationSpeed: number;
}

export interface CharacterOutfitTints {
  topTint?: string;
  bottomTint?: string;
  shoesTint?: string;
  hairTint?: string;
  scale?: number;
}

export interface AvatarAppearanceConfig {
  genderVibe: (typeof AVATAR_GENDER_VIBES)[number];
  personaName: string;
  accentColor: string;
  clothingStyle: (typeof AVATAR_CLOTHING_STYLES)[number];
  outfitColor?: string;
  outfitStyleLabel?: string;
  accessory?: PortraitAccessoryId;
  defaultCameraPreset?: CameraFramingPreset;
  avatarType?: (typeof AVATAR_TYPES)[number];
  selectedCharacterId?: string;
  characterPreferences?: Record<string, CharacterMotionSettings>;
  characterOutfitTints?: Record<string, CharacterOutfitTints>;
  customImagePath?: string;
  glbModelPath?: string;
  threeWsAvatarId?: string;
  threeWsModelUrl?: string;
  threeWsMigrated?: boolean;
  localGlbMigrated?: boolean;
  seatedDefaultMigrated?: boolean;
}

export const VOICE_ENGINES = ['gemini-native', 'browser-tts', 'none'] as const;
export type VoiceEngine = (typeof VOICE_ENGINES)[number];

export const VOICE_SELECTION_MODES = ['auto', 'manual'] as const;
export type VoiceSelectionMode = (typeof VOICE_SELECTION_MODES)[number];

export const THEME_MODES = ['auto', 'dark', 'light'] as const;
export type ThemeMode = (typeof THEME_MODES)[number];

export const SUPPORTED_TTS_VOICES = ['Kore', 'Puck', 'Fenrir', 'Zephyr', 'Charon'] as const;

export interface CompanionSettings {
  userName: string;
  language: CompanionLanguage;
  personality: CompanionPersonality;
  voiceEngine: VoiceEngine;
  /** 'auto' (default) follows the active avatar's voice; 'manual' uses selectedVoice override. */
  voiceSelectionMode?: VoiceSelectionMode;
  selectedVoice: string;
  speechRate: number;
  autoSpeakResponse: boolean;
  handsFreeMode: boolean;
  avatarConfig: AvatarAppearanceConfig;
  roomConfig?: RoomConfig;
  theme: ThemeMode;
  expressionsEnabled?: boolean;
  darkNavyDefaultMigrated?: boolean;
}

export interface SystemStatus {
  isKeyConfigured: boolean;
  model: string;
  ttsModel: string;
  transcribeModel: string;
  supportedVoices: string[];
}
