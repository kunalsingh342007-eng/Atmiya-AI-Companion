import type { AvatarEmotion, CompanionLanguage } from '../../types/companion';

export type AvatarCharacterId = 'atmiya-original' | 'atmiya-b' | 'atmiya-c';

export const DEFAULT_CHARACTER_ID: AvatarCharacterId = 'atmiya-original';

export type VoiceGenderPreference = 'feminine' | 'masculine';

export type SupportedGeminiTtsVoice = 'Kore' | 'Zephyr' | 'Puck' | 'Charon' | 'Fenrir';

export interface GeminiVoiceCatalogEntry {
  id: SupportedGeminiTtsVoice;
  label: string;
  gender: VoiceGenderPreference;
  tone: string;
  description: string;
}

/**
 * Verified prebuilt voices supported by gemini-3.8-flash-lite-tts in this app.
 * Gender classification follows documented Gemini TTS voice profiles.
 */
export const GEMINI_VOICE_CATALOG: readonly GeminiVoiceCatalogEntry[] = [
  {
    id: 'Kore',
    label: 'Kore',
    gender: 'feminine',
    tone: 'Warm & grounded',
    description: 'Clear, calm, natural feminine voice (middle pitch)',
  },
  {
    id: 'Zephyr',
    label: 'Zephyr',
    gender: 'feminine',
    tone: 'Bright & gentle',
    description: 'Airy, expressive, gentle feminine voice',
  },
  {
    id: 'Charon',
    label: 'Charon',
    gender: 'masculine',
    tone: 'Calm & steady',
    description: 'Natural, calm, respectful masculine voice',
  },
  {
    id: 'Puck',
    label: 'Puck',
    gender: 'masculine',
    tone: 'Friendly & upbeat',
    description: 'Warm, approachable middle-pitch masculine voice',
  },
  {
    id: 'Fenrir',
    label: 'Fenrir',
    gender: 'masculine',
    tone: 'Rich & confident',
    description: 'Deeper, dynamic masculine voice',
  },
] as const;

export const DEFAULT_VOICE_BY_GENDER: Record<VoiceGenderPreference, SupportedGeminiTtsVoice> = {
  feminine: 'Kore',
  masculine: 'Charon',
};

export interface CharacterVoiceProfile {
  /** Explicit voice gender preference — never inferred from display name or filename at runtime. */
  preference: VoiceGenderPreference;
  /** Default verified Gemini TTS voice ID per language mode. */
  geminiVoiceByLanguage: Record<CompanionLanguage, SupportedGeminiTtsVoice>;
  /** Ordered same-gender fallback voices if the primary voice is unavailable. */
  fallbackGeminiVoices: readonly SupportedGeminiTtsVoice[];
  /** Concise delivery cue passed to TTS `speechMetadata.style` (max 120 chars). */
  ttsStyle: string;
  /** Browser SpeechSynthesis tuning hints (kept subtle and natural, never robotic or cartoonish). */
  browserTts: {
    pitch: number;
    rateMultiplier: number;
    preferredVoiceNames: readonly string[];
  };
  /** Character-specific speaking-style instruction injected into `/api/chat` system prompt. */
  speakingStylePrompt: string;
  /** Short sample lines per language for Settings voice preview. */
  previewSamples: Record<CompanionLanguage, string>;
}

export interface CharacterMotionSettings {
  idleEnabled: boolean;
  autoBlinkEnabled: boolean;
  /** Multiplier for idle sway, breathing, nod & gesture amplitude (0.0 – 1.5). */
  motionIntensity: number;
  /** Speed multiplier for procedural motion & embedded clips (0.5 – 1.6). */
  animationSpeed: number;
}

export interface CharacterMaterialTuning {
  exposureDark: number;
  exposureLight: number;
  skinDark: string;
  skinLight: string;
  hairDark: string;
  hairLight: string;
  hairEmissive: string;
  topDark: string;
  topLight: string;
  darkClothDark: string;
  darkClothLight: string;
}

export interface CharacterStateBehavior {
  idle: 'procedural-breathing' | 'clip';
  greeting: 'procedural-wave' | 'clip';
  listening: 'attentive-stillness';
  thinking: 'calm-focus';
  speaking: 'audio-lip-sync-with-gestures';
  farewell: 'procedural-wave' | 'clip';
}

export interface CharacterCapabilityMetadata {
  rigProfile: 'vroid' | 'rpm' | 'generic';
  meshCount: number;
  vertexCount: number;
  jointCount: number;
  secondaryBoneCount: number;
  morphTargetCount: number;
  embeddedClipCount: number;
  heightMeters: number;
  widthMeters: number;
  depthMeters: number;
  fileSizeBytes: number;
  rawSourceSizeBytes: number;
  supportsBlink: boolean;
  supportsExpressions: boolean;
  supportsLipSync: boolean;
  supportsEyeGazeFallback: boolean;
  supportsArmGestures: boolean;
  supportsHandFingers: boolean;
  supportsLowerBody: boolean;
  notes: string[];
}

export interface AvatarCharacterConfig {
  id: AvatarCharacterId;
  name: string;
  shortName: string;
  tagline: string;
  description: string;
  /** Exact relative URL under public/ (spaces safely URL-encoded). */
  modelPath: string;
  /** Exact filename in public/models/. */
  fileName: string;
  /** Explicit voice identity, provider voice IDs, and speaking-style profile. */
  voiceProfile: CharacterVoiceProfile;
  /** Visual palette sampled from the model's real embedded textures. */
  palette: {
    hair: string;
    eyes: string;
    outfit: string;
    accent: string;
    backdropFrom: string;
    backdropTo: string;
  };
  transform: {
    position: [number, number, number];
    rotation: [number, number, number];
    /** Additional scale multiplier on top of bounding-box normalization (default 1). */
    scale: number;
  };
  cameraFraming: {
    defaultPreset: 'close-up' | 'upper-body' | 'full-body';
    closeUpTargetYOffset: number;
    upperBodyTargetYOffset: number;
    fullBodyPadding: number;
  };
  materialTuning: CharacterMaterialTuning;
  clipMappings: {
    idle: string | null;
    greeting: string | null;
    listening: string | null;
    thinking: string | null;
    speaking: string | null;
    farewell: string | null;
  };
  morphMappingProfile: 'vroid-fcl' | 'rpm-arkit' | 'none';
  defaultMotionSettings: CharacterMotionSettings;
  stateBehavior: CharacterStateBehavior;
  capabilities: CharacterCapabilityMetadata;
  supportedEmotionsHint: AvatarEmotion[];
}

export const DEFAULT_CHARACTER_MOTION: CharacterMotionSettings = {
  idleEnabled: true,
  autoBlinkEnabled: true,
  motionIntensity: 1.0,
  animationSpeed: 1.0,
};

const VROID_SUPPORTED_EMOTIONS: AvatarEmotion[] = [
  'neutral',
  'smile',
  'happy',
  'excited',
  'laughing',
  'sad',
  'empathetic',
  'concerned',
  'worried',
  'disappointed',
  'calm',
  'encouraging',
  'thinking',
  'confused',
  'curious',
  'surprised',
  'talking',
  'winking',
];

export const AVATAR_CHARACTERS: readonly AvatarCharacterConfig[] = [
  {
    id: 'atmiya-original',
    name: 'Ātmiya Original',
    shortName: 'Original',
    tagline: 'Warm chestnut · Cream knit hoodie',
    description:
      'Your classic warm-hearted companion in a soft cream knit hoodie with amber-hazel eyes and natural everyday gestures.',
    modelPath: encodeURI('/models/atmiya-avatar.glb'),
    fileName: 'atmiya-avatar.glb',
    voiceProfile: {
      preference: 'feminine',
      geminiVoiceByLanguage: {
        auto: 'Kore',
        en: 'Kore',
        hi: 'Kore',
        hinglish: 'Kore',
      },
      fallbackGeminiVoices: ['Kore', 'Zephyr'],
      ttsStyle: 'Warm, calm, natural feminine companion voice; gentle, expressive, respectful delivery',
      browserTts: {
        pitch: 1.04,
        rateMultiplier: 1.0,
        preferredVoiceNames: ['Neerja', 'Swara', 'Heera', 'Lekha', 'Kavya', 'Google हिन्दी', 'Microsoft Aria', 'Samantha'],
      },
      speakingStylePrompt:
        'SPEAKING STYLE (Feminine companion persona): Speak in a natural, warm, calm, expressive, and respectful voice. Keep phrasing balanced, friendly, thoughtful, and equally capable on technical or everyday topics. When speaking Hindi or Hinglish, use natural feminine first-person verb forms (e.g., "main samajh rahi hoon", "main sun rahi hoon") seamlessly — never announce or draw artificial attention to gender, and avoid overly sweet or exaggerated wording.',
      previewSamples: {
        auto: 'Namaste! Main Ātmiya hoon — aaj aapka din kaisa chal raha hai?',
        en: 'Hi there! I am right here and happy to chat whenever you are ready.',
        hi: 'नमस्ते! मैं यहाँ हूँ और आपकी बात सुनने के लिए तैयार हूँ। बताइए, आज क्या चल रहा है?',
        hinglish: 'Namaste! Main bilkul yahin hoon — batao aaj kis baare mein baat karni hai?',
      },
    },
    palette: {
      hair: '#5F4141',
      eyes: '#6E524B',
      outfit: '#F3E8DF',
      accent: '#C48A69',
      backdropFrom: '#453231',
      backdropTo: '#241B1D',
    },
    transform: {
      position: [0, 0, 0],
      rotation: [0, 0, 0],
      scale: 1.0,
    },
    cameraFraming: {
      defaultPreset: 'close-up',
      closeUpTargetYOffset: 0,
      upperBodyTargetYOffset: 0,
      fullBodyPadding: 1.06,
    },
    materialTuning: {
      exposureDark: 0.84,
      exposureLight: 0.9,
      skinDark: '#a8968b',
      skinLight: '#c2b0a4',
      hairDark: '#c4b6ae',
      hairLight: '#dcd0c8',
      hairEmissive: '#2c1c1c',
      topDark: '#b8a99e',
      topLight: '#d4c8bd',
      darkClothDark: '#d2c8c2',
      darkClothLight: '#e6ddd6',
    },
    clipMappings: {
      idle: null,
      greeting: null,
      listening: null,
      thinking: null,
      speaking: null,
      farewell: null,
    },
    morphMappingProfile: 'vroid-fcl',
    defaultMotionSettings: {
      idleEnabled: true,
      autoBlinkEnabled: true,
      motionIntensity: 1.0,
      animationSpeed: 1.0,
    },
    stateBehavior: {
      idle: 'procedural-breathing',
      greeting: 'procedural-wave',
      listening: 'attentive-stillness',
      thinking: 'calm-focus',
      speaking: 'audio-lip-sync-with-gestures',
      farewell: 'procedural-wave',
    },
    capabilities: {
      rigProfile: 'vroid',
      meshCount: 15,
      vertexCount: 94016,
      jointCount: 91,
      secondaryBoneCount: 36,
      morphTargetCount: 57,
      embeddedClipCount: 0,
      heightMeters: 1.558,
      widthMeters: 1.372,
      depthMeters: 0.282,
      fileSizeBytes: 4766776,
      rawSourceSizeBytes: 48218720,
      supportsBlink: true,
      supportsExpressions: true,
      supportsLipSync: true,
      supportsEyeGazeFallback: true,
      supportsArmGestures: true,
      supportsHandFingers: true,
      supportsLowerBody: true,
      notes: [
        'No embedded animation clips; uses procedural breathing, nods, and wave gestures.',
        'No eyeLook* morph targets; uses conservative eye-bone gaze fallback.',
        'No dynamic hair/cloth spring physics solver on J_Sec_* bones.',
      ],
    },
    supportedEmotionsHint: VROID_SUPPORTED_EMOTIONS,
  },
  {
    id: 'atmiya-b',
    name: 'Ātmiya Plum',
    shortName: 'Plum (B)',
    tagline: 'Long plum hair · Dusty rose & slate',
    description:
      'Graceful evening-toned look with long flowing plum-violet hair, golden-hazel eyes, and a slate-lavender outfit paired with dusty rose.',
    modelPath: encodeURI('/models/atmiya-avatar-B.glb'),
    fileName: 'atmiya-avatar-B.glb',
    voiceProfile: {
      preference: 'feminine',
      geminiVoiceByLanguage: {
        auto: 'Zephyr',
        en: 'Zephyr',
        hi: 'Zephyr',
        hinglish: 'Zephyr',
      },
      fallbackGeminiVoices: ['Zephyr', 'Kore'],
      ttsStyle: 'Gentle, clear, poised feminine companion voice; expressive, serene, natural cadence',
      browserTts: {
        pitch: 1.06,
        rateMultiplier: 0.98,
        preferredVoiceNames: ['Swara', 'Neerja', 'Heera', 'Veena', 'Kavya', 'Microsoft Jenny', 'Samantha', 'Victoria'],
      },
      speakingStylePrompt:
        'SPEAKING STYLE (Feminine companion persona): Speak in a poised, gentle, clear, reflective, and respectful voice. Keep phrasing warm, encouraging, and naturally expressive without sounding overly sweet or dramatic. When speaking Hindi or Hinglish, use natural feminine first-person verb forms (e.g., "main samajh rahi hoon", "mujhe lagta hai") effortlessly — never repetitively state your gender.',
      previewSamples: {
        auto: 'Hello! Main yahin hoon — chaliye aaram se baat karte hain.',
        en: 'Hello! It is lovely to spend some quiet time talking with you today.',
        hi: 'नमस्ते! चलिए आराम से बात करते हैं — आज आपके मन में क्या चल रहा है?',
        hinglish: 'Hello! Chalo aaram se baat karte hain — aaj kaisa feel kar rahe ho?',
      },
    },
    palette: {
      hair: '#473B59',
      eyes: '#806A50',
      outfit: '#605B66',
      accent: '#C98FA0',
      backdropFrom: '#3B2F4A',
      backdropTo: '#1E1826',
    },
    transform: {
      position: [0, 0, 0],
      rotation: [0, 0, 0],
      scale: 1.0,
    },
    cameraFraming: {
      defaultPreset: 'close-up',
      closeUpTargetYOffset: -0.01,
      upperBodyTargetYOffset: 0,
      fullBodyPadding: 1.08,
    },
    materialTuning: {
      exposureDark: 0.86,
      exposureLight: 0.92,
      skinDark: '#ad9a90',
      skinLight: '#c7b5aa',
      hairDark: '#cfc4d8',
      hairLight: '#e2dae8',
      hairEmissive: '#261e30',
      topDark: '#cfc6d2',
      topLight: '#e2dce4',
      darkClothDark: '#c9b7be',
      darkClothLight: '#dfd0d6',
    },
    clipMappings: {
      idle: null,
      greeting: null,
      listening: null,
      thinking: null,
      speaking: null,
      farewell: null,
    },
    morphMappingProfile: 'vroid-fcl',
    defaultMotionSettings: {
      idleEnabled: true,
      autoBlinkEnabled: true,
      motionIntensity: 0.92,
      animationSpeed: 0.95,
    },
    stateBehavior: {
      idle: 'procedural-breathing',
      greeting: 'procedural-wave',
      listening: 'attentive-stillness',
      thinking: 'calm-focus',
      speaking: 'audio-lip-sync-with-gestures',
      farewell: 'procedural-wave',
    },
    capabilities: {
      rigProfile: 'vroid',
      meshCount: 17,
      vertexCount: 118663,
      jointCount: 113,
      secondaryBoneCount: 58,
      morphTargetCount: 57,
      embeddedClipCount: 0,
      heightMeters: 1.567,
      widthMeters: 1.344,
      depthMeters: 0.471,
      fileSizeBytes: 5602908,
      rawSourceSizeBytes: 48977892,
      supportsBlink: true,
      supportsExpressions: true,
      supportsLipSync: true,
      supportsEyeGazeFallback: true,
      supportsArmGestures: true,
      supportsHandFingers: true,
      supportsLowerBody: true,
      notes: [
        'No embedded animation clips; uses procedural breathing, nods, and wave gestures.',
        'Longer hair volume (0.47 m depth) framed slightly wider in full-body view.',
        '58 J_Sec_* bones present without a live spring physics solver.',
      ],
    },
    supportedEmotionsHint: VROID_SUPPORTED_EMOTIONS,
  },
  {
    id: 'atmiya-c',
    name: 'Ātmiya Slate',
    shortName: 'Slate (C)',
    tagline: 'Tall silhouette · Light gray hoodie',
    description:
      'Poised, taller companion with dark espresso hair, deep crimson-brown eyes, and a clean light-gray casual hoodie over dark charcoal.',
    modelPath: encodeURI('/models/atmiya-avatar-c.glb'),
    fileName: 'atmiya-avatar-c.glb',
    voiceProfile: {
      preference: 'masculine',
      geminiVoiceByLanguage: {
        auto: 'Charon',
        en: 'Charon',
        hi: 'Charon',
        hinglish: 'Charon',
      },
      fallbackGeminiVoices: ['Charon', 'Puck', 'Fenrir'],
      ttsStyle: 'Natural, calm, warm masculine companion voice; friendly, steady, respectful delivery',
      browserTts: {
        pitch: 0.94,
        rateMultiplier: 0.99,
        preferredVoiceNames: ['Prabhat', 'Madhur', 'Rishi', 'Hemant', 'Ravi', 'Microsoft Guy', 'Microsoft David', 'Daniel', 'Alex'],
      },
      speakingStylePrompt:
        'SPEAKING STYLE (Masculine companion persona): Speak in a natural, warm, calm, confident, and respectful conversational voice. Keep phrasing friendly, clear, encouraging, and equally empathetic and capable on technical or personal topics. When speaking Hindi or Hinglish, use natural masculine first-person verb forms (e.g., "main samajh raha hoon", "main sun raha hoon") seamlessly — never announce or draw artificial attention to gender, and avoid stiff, overly deep, or stereotypical phrasing.',
      previewSamples: {
        auto: 'Namaste! Main Ātmiya hoon — batao aaj kis cheez mein help chahiye?',
        en: 'Hey! Good to see you. Take your time and tell me what is on your mind today.',
        hi: 'नमस्ते! मैं यहाँ हूँ। बताइए, आज मैं आपकी क्या मदद कर सकता हूँ?',
        hinglish: 'Hey! Main yahin hoon — batao aaj kya chal raha hai ya kya discuss karein?',
      },
    },
    palette: {
      hair: '#393230',
      eyes: '#733030',
      outfit: '#CFCFCF',
      accent: '#9E6262',
      backdropFrom: '#2F343D',
      backdropTo: '#181B21',
    },
    transform: {
      position: [0, 0, 0],
      rotation: [0, 0, 0],
      scale: 1.0,
    },
    cameraFraming: {
      defaultPreset: 'close-up',
      closeUpTargetYOffset: 0.01,
      upperBodyTargetYOffset: 0.01,
      fullBodyPadding: 1.08,
    },
    materialTuning: {
      exposureDark: 0.83,
      exposureLight: 0.89,
      skinDark: '#a69387',
      skinLight: '#bfa99b',
      hairDark: '#cac1be',
      hairLight: '#dfd8d4',
      hairEmissive: '#221c1c',
      topDark: '#aeb2b8',
      topLight: '#c8ccd2',
      darkClothDark: '#ced2d8',
      darkClothLight: '#e0e3e8',
    },
    clipMappings: {
      idle: null,
      greeting: null,
      listening: null,
      thinking: null,
      speaking: null,
      farewell: null,
    },
    morphMappingProfile: 'vroid-fcl',
    defaultMotionSettings: {
      idleEnabled: true,
      autoBlinkEnabled: true,
      motionIntensity: 0.95,
      animationSpeed: 1.0,
    },
    stateBehavior: {
      idle: 'procedural-breathing',
      greeting: 'procedural-wave',
      listening: 'attentive-stillness',
      thinking: 'calm-focus',
      speaking: 'audio-lip-sync-with-gestures',
      farewell: 'procedural-wave',
    },
    capabilities: {
      rigProfile: 'vroid',
      meshCount: 12,
      vertexCount: 66655,
      jointCount: 87,
      secondaryBoneCount: 32,
      morphTargetCount: 57,
      embeddedClipCount: 0,
      heightMeters: 1.767,
      widthMeters: 1.612,
      depthMeters: 0.346,
      fileSizeBytes: 3623004,
      rawSourceSizeBytes: 43697336,
      supportsBlink: true,
      supportsExpressions: true,
      supportsLipSync: true,
      supportsEyeGazeFallback: true,
      supportsArmGestures: true,
      supportsHandFingers: true,
      supportsLowerBody: true,
      notes: [
        'Taller 1.77 m figure with wider shoulders; camera framing adapts automatically.',
        'No embedded animation clips; uses procedural breathing, nods, and wave gestures.',
        'Lighter hoodie texture toned slightly warmer so it never clips in evening lighting.',
      ],
    },
    supportedEmotionsHint: VROID_SUPPORTED_EMOTIONS,
  },
];

export function getDefaultCharacter(): AvatarCharacterConfig {
  return AVATAR_CHARACTERS[0];
}

export function isValidCharacterId(id: unknown): id is AvatarCharacterId {
  return (
    typeof id === 'string' && AVATAR_CHARACTERS.some((character) => character.id === id)
  );
}

export function getCharacterById(id: string | undefined | null): AvatarCharacterConfig | null {
  if (!id) return null;
  return AVATAR_CHARACTERS.find((character) => character.id === id) ?? null;
}

export function resolveCharacterOrFallback(
  id: string | undefined | null,
  fallbackModelPath?: string
): AvatarCharacterConfig {
  const byId = getCharacterById(id);
  if (byId) return byId;

  if (fallbackModelPath) {
    const normalized = fallbackModelPath.trim().toLowerCase();
    const byPath = AVATAR_CHARACTERS.find(
      (c) =>
        c.modelPath.toLowerCase() === normalized ||
        encodeURI(c.modelPath).toLowerCase() === normalized ||
        `/models/${c.fileName}`.toLowerCase() === normalized
    );
    if (byPath) return byPath;
  }

  return getDefaultCharacter();
}

export function getCharacterModelUrl(character: AvatarCharacterConfig): string {
  return character.modelPath;
}

export function sanitizeCharacterMotionSettings(
  raw: unknown,
  fallback: CharacterMotionSettings = DEFAULT_CHARACTER_MOTION
): CharacterMotionSettings {
  if (!raw || typeof raw !== 'object') {
    return { ...fallback };
  }
  const obj = raw as Record<string, unknown>;
  const rawIntensity =
    typeof obj.motionIntensity === 'number' && Number.isFinite(obj.motionIntensity)
      ? obj.motionIntensity
      : fallback.motionIntensity;
  const rawSpeed =
    typeof obj.animationSpeed === 'number' && Number.isFinite(obj.animationSpeed)
      ? obj.animationSpeed
      : fallback.animationSpeed;

  return {
    idleEnabled: typeof obj.idleEnabled === 'boolean' ? obj.idleEnabled : fallback.idleEnabled,
    autoBlinkEnabled:
      typeof obj.autoBlinkEnabled === 'boolean'
        ? obj.autoBlinkEnabled
        : fallback.autoBlinkEnabled,
    motionIntensity: Math.min(1.5, Math.max(0, Number(rawIntensity.toFixed(2)))),
    animationSpeed: Math.min(1.6, Math.max(0.5, Number(rawSpeed.toFixed(2)))),
  };
}

export function sanitizeCharacterPreferences(
  raw: unknown
): Partial<Record<AvatarCharacterId, CharacterMotionSettings>> {
  const out: Partial<Record<AvatarCharacterId, CharacterMotionSettings>> = {};
  if (!raw || typeof raw !== 'object') return out;
  const obj = raw as Record<string, unknown>;

  for (const character of AVATAR_CHARACTERS) {
    if (obj[character.id] && typeof obj[character.id] === 'object') {
      out[character.id] = sanitizeCharacterMotionSettings(
        obj[character.id],
        character.defaultMotionSettings
      );
    }
  }
  return out;
}

export function getMotionSettingsForCharacter(
  characterId: string | undefined | null,
  preferences?: Partial<Record<string, CharacterMotionSettings>>
): CharacterMotionSettings {
  const character = resolveCharacterOrFallback(characterId);
  const saved = preferences?.[character.id];
  return saved
    ? sanitizeCharacterMotionSettings(saved, character.defaultMotionSettings)
    : { ...character.defaultMotionSettings };
}

export interface CharacterOutfitSlotMetadata {
  slot: 'top' | 'bottom' | 'shoes' | 'hair';
  label: string;
  materialName: string;
}

export interface CharacterOutfitConfig {
  topTint?: string;
  bottomTint?: string;
  shoesTint?: string;
  hairTint?: string;
  scale?: number;
}

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export const CHARACTER_OUTFIT_SLOTS: Record<AvatarCharacterId, CharacterOutfitSlotMetadata[]> = {
  'atmiya-original': [
    { slot: 'top', label: 'Top (Hoodie)', materialName: 'N00_005_01_Tops_01_CLOTH' },
    { slot: 'bottom', label: 'Bottoms', materialName: 'N00_001_02_Bottoms_01_CLOTH' },
    { slot: 'shoes', label: 'Shoes', materialName: 'N00_001_01_Shoes_01_CLOTH' },
    { slot: 'hair', label: 'Hair', materialName: 'N00_000_Hair_00_HAIR_01..04' },
  ],
  'atmiya-b': [
    { slot: 'top', label: 'Top', materialName: 'N00_007_01_Tops_01_CLOTH' },
    { slot: 'bottom', label: 'Bottoms', materialName: 'N00_001_03_Bottoms_01_CLOTH' },
    { slot: 'shoes', label: 'Shoes', materialName: 'N00_005_01_Shoes_01_CLOTH' },
    { slot: 'hair', label: 'Hair', materialName: 'N00_000_Hair_00_HAIR_01..06' },
  ],
  'atmiya-c': [
    { slot: 'top', label: 'Top (Hoodie)', materialName: 'N00_005_01_Tops_01_CLOTH' },
    { slot: 'bottom', label: 'Bottoms', materialName: 'N00_001_01_Bottoms_01_CLOTH' },
    { slot: 'shoes', label: 'Shoes', materialName: 'N00_006_01_Shoes_01_CLOTH' },
    { slot: 'hair', label: 'Hair', materialName: 'N00_000_Hair_00_HAIR' },
  ],
};

function sanitizeHexColor(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return HEX_COLOR_RE.test(trimmed) ? trimmed.toLowerCase() : undefined;
}

export function sanitizeCharacterOutfitConfig(raw: unknown): CharacterOutfitConfig {
  if (!raw || typeof raw !== 'object') return {};
  const obj = raw as Record<string, unknown>;
  const out: CharacterOutfitConfig = {};
  const topTint = sanitizeHexColor(obj.topTint);
  const bottomTint = sanitizeHexColor(obj.bottomTint);
  const shoesTint = sanitizeHexColor(obj.shoesTint);
  const hairTint = sanitizeHexColor(obj.hairTint);
  if (topTint) out.topTint = topTint;
  if (bottomTint) out.bottomTint = bottomTint;
  if (shoesTint) out.shoesTint = shoesTint;
  if (hairTint) out.hairTint = hairTint;
  if (typeof obj.scale === 'number' && Number.isFinite(obj.scale)) {
    out.scale = Math.min(1.12, Math.max(0.88, Number(obj.scale.toFixed(2))));
  }
  return out;
}

export function sanitizeAllCharacterOutfitTints(
  raw: unknown
): Partial<Record<AvatarCharacterId, CharacterOutfitConfig>> {
  const out: Partial<Record<AvatarCharacterId, CharacterOutfitConfig>> = {};
  if (!raw || typeof raw !== 'object') return out;
  const obj = raw as Record<string, unknown>;
  for (const character of AVATAR_CHARACTERS) {
    if (obj[character.id] && typeof obj[character.id] === 'object') {
      out[character.id] = sanitizeCharacterOutfitConfig(obj[character.id]);
    }
  }
  return out;
}

export function getOutfitTintsForCharacter(
  characterId: string | undefined | null,
  map?: Partial<Record<string, CharacterOutfitConfig>>
): CharacterOutfitConfig {
  const character = resolveCharacterOrFallback(characterId);
  return sanitizeCharacterOutfitConfig(map?.[character.id]);
}

export function formatBytesCompact(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function isSupportedGeminiVoice(value: unknown): value is SupportedGeminiTtsVoice {
  return (
    typeof value === 'string' &&
    GEMINI_VOICE_CATALOG.some((entry) => entry.id === value)
  );
}

export function getGeminiVoiceMetadata(voiceId: string | undefined | null): GeminiVoiceCatalogEntry | null {
  if (!voiceId) return null;
  return GEMINI_VOICE_CATALOG.find((entry) => entry.id === voiceId) ?? null;
}

export function getCharacterVoiceProfile(
  characterId: string | undefined | null,
  fallbackModelPath?: string
): CharacterVoiceProfile {
  return resolveCharacterOrFallback(characterId, fallbackModelPath).voiceProfile;
}

export interface ResolvedVoiceSelection {
  characterId: AvatarCharacterId;
  characterName: string;
  voiceMode: 'auto' | 'manual';
  voicePreference: VoiceGenderPreference;
  geminiVoice: SupportedGeminiTtsVoice;
  ttsStyle: string;
  speakingStylePrompt: string;
  language: CompanionLanguage;
  isFallback: boolean;
  /** Distinct cache key segment isolating audio across character, voice, style, and language. */
  cacheKeyPrefix: string;
}

/**
 * Resolves the effective voice and speaking-style configuration for the active avatar.
 * - `auto` mode (default): always derives the voice from `character.voiceProfile`.
 * - `manual` mode: honors the user's explicit voice override without changing the avatar.
 * - If an override or preferred voice is missing/unavailable in `availableVoices`, falls back
 *   safely to the closest available same-gender voice, then to any available voice.
 */
export function resolveCharacterVoice(params: {
  characterId?: string | null;
  fallbackModelPath?: string;
  language?: CompanionLanguage;
  voiceSelectionMode?: 'auto' | 'manual';
  manualVoice?: string | null;
  availableVoices?: readonly string[];
}): ResolvedVoiceSelection {
  const character = resolveCharacterOrFallback(params.characterId, params.fallbackModelPath);
  const profile = character.voiceProfile;
  const language: CompanionLanguage = params.language ?? 'auto';
  const mode: 'auto' | 'manual' = params.voiceSelectionMode === 'manual' ? 'manual' : 'auto';
  const availableSet =
    params.availableVoices && params.availableVoices.length > 0
      ? new Set(params.availableVoices)
      : null;

  const isAvailable = (voice: SupportedGeminiTtsVoice): boolean =>
    !availableSet || availableSet.has(voice);

  const primaryVoice = profile.geminiVoiceByLanguage[language] ?? profile.geminiVoiceByLanguage.auto;
  let chosen: SupportedGeminiTtsVoice | null = null;
  let isFallback = false;

  if (mode === 'manual' && isSupportedGeminiVoice(params.manualVoice)) {
    if (isAvailable(params.manualVoice)) {
      chosen = params.manualVoice;
    } else {
      isFallback = true;
    }
  }

  if (!chosen) {
    if (isAvailable(primaryVoice)) {
      chosen = primaryVoice;
    } else {
      isFallback = true;
      for (const candidate of profile.fallbackGeminiVoices) {
        if (isAvailable(candidate)) {
          chosen = candidate;
          break;
        }
      }
    }
  }

  if (!chosen && availableSet) {
    isFallback = true;
    // Prefer any available voice matching the character's gender preference before cross-gender fallback.
    const sameGender = GEMINI_VOICE_CATALOG.find(
      (entry) => entry.gender === profile.preference && availableSet.has(entry.id)
    );
    if (sameGender) {
      chosen = sameGender.id;
    } else {
      const anySupported = GEMINI_VOICE_CATALOG.find((entry) => availableSet.has(entry.id));
      chosen = anySupported?.id ?? DEFAULT_VOICE_BY_GENDER[profile.preference];
    }
  }

  const finalVoice = chosen ?? DEFAULT_VOICE_BY_GENDER[profile.preference];
  const resolvedMeta = getGeminiVoiceMetadata(finalVoice);
  const effectivePreference: VoiceGenderPreference =
    mode === 'manual' && !isFallback && resolvedMeta
      ? resolvedMeta.gender
      : profile.preference;

  return {
    characterId: character.id,
    characterName: character.name,
    voiceMode: mode,
    voicePreference: effectivePreference,
    geminiVoice: finalVoice,
    ttsStyle: profile.ttsStyle,
    speakingStylePrompt: profile.speakingStylePrompt,
    language,
    isFallback,
    cacheKeyPrefix: `${character.id}|${finalVoice}|${language}|${effectivePreference}`,
  };
}

export function getCharacterVoicePreviewText(
  characterId: string | undefined | null,
  language: CompanionLanguage = 'auto'
): string {
  const profile = getCharacterVoiceProfile(characterId);
  return profile.previewSamples[language] || profile.previewSamples.auto;
}
