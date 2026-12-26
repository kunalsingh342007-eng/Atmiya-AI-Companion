import * as THREE from 'three';
import type { RoomEnvironmentId, RoomLightingMood } from '../../types/companion';

export type EnvironmentCategory = 'indoor' | 'outdoor' | 'night' | 'studio';
export type EnvironmentFloorStyle = 'wood' | 'plaster' | 'garden-stone' | 'terrace' | 'studio';
export type EnvironmentParticleMode = 'dust' | 'petals' | 'stars' | 'none';

export interface PracticalLightConfig {
  id: string;
  position: [number, number, number];
  color: string;
  intensity: number;
  distance: number;
  decay: number;
}

export interface EnvironmentIblConfig {
  skyColor: string;
  horizonColor: string;
  groundColor: string;
  keyPanelColor: string;
  keyPanelPosition: [number, number, number];
  keyPanelIntensity: number;
  fillPanelColor: string;
  fillPanelPosition: [number, number, number];
  fillPanelIntensity: number;
  rimPanelColor: string;
  rimPanelPosition: [number, number, number];
  rimPanelIntensity: number;
  blur: number;
}

export interface EnvironmentMaterialResponse {
  /** Multiplier applied to base skin emissive so skin stays readable without glowing in dark rooms. */
  skinEmissiveScale: number;
  /** Subtle warm/cool ambient bounce emissive tint for skin. */
  skinEmissiveColor: string;
  /** Gentle multiplicative color-bounce tint (near white so original albedo stays faithful). */
  skinBounceTint: string;
  /** Multiplier for eye-white emissive (dimmed slightly at night so eyes don't look neon). */
  eyeWhiteEmissiveScale: number;
  /** Subtle multiplier for unlit eye-iris / brow / eyeline overlays. */
  eyeOverlayTint: string;
  /** Subtle multiplier for unlit eye catchlight highlights. */
  eyeHighlightTint: string;
  /** Subtle anime-safe reflection intensity for hair (VRoid GLBs have no normal/roughness maps). */
  hairEnvIntensity: number;
  hairRoughness: number;
  /** Subtle response for clothing fabrics (kept matte so garments never look metallic). */
  clothEnvIntensity: number;
  clothRoughness: number;
  /** Slightly smoother response for shoes/footwear accessories where supported. */
  shoesEnvIntensity: number;
  shoesRoughness: number;
}

export interface EnvironmentCameraComposition {
  /** Subtle framing multiplier (>1 pulls slightly back to show more room; 1.0 keeps standard fit). */
  distanceScale: number;
  /** Subtle vertical target offset in normalized world units (never moves the character). */
  targetYOffset: number;
  /** Slight FOV delta in degrees applied per environment. */
  fovOffset: number;
}

export interface EnvironmentProfile {
  id: RoomEnvironmentId;
  title: string;
  shortTitle: string;
  description: string;
  category: EnvironmentCategory;
  defaultLightingMood: RoomLightingMood;
  requiredXp: number;
  /** Whether the 3D scene paints a full opaque background & horizon floor (e.g. neutral studio). */
  opaque3DBackdrop: boolean;
  /** Whether CompanionRoom should show bundled photo backdrop art behind the transparent canvas. */
  hasPhotoBackdrop: boolean;
  backdropColor: string;
  horizonColor: string;
  /** CSS gradient origin (percentage) matching the key light side for 2D/3D coherence. */
  keyLightCssOrigin: string;
  fog: {
    color: string;
    near: number;
    far: number;
  };
  exposure: number;
  hemi: {
    sky: string;
    ground: string;
    intensity: number;
  };
  key: {
    position: [number, number, number];
    color: string;
    intensity: number;
  };
  fill: {
    position: [number, number, number];
    color: string;
    intensity: number;
  };
  rim: {
    position: [number, number, number];
    color: string;
    intensity: number;
    /** How strongly companion state color (listening/thinking/speaking) blends into the rim light. */
    stateTintBlend: number;
  };
  practicals: PracticalLightConfig[];
  ibl: EnvironmentIblConfig;
  floor: {
    style: EnvironmentFloorStyle;
    baseColor: string;
    secondaryColor: string;
    rimAccentColor: string;
    roughness: number;
    metalness: number;
    envMapIntensity: number;
    plinthRadius: number;
    /** Subtle full-horizon floor plane radius so avatar never looks pasted on a floating disc. */
    groundRadius: number;
    groundOpacity: number;
    plinthOpacity: number;
    emissiveRimIntensity: number;
  };
  shadow: {
    mapSize: 512 | 1024 | 2048;
    radius: number;
    bias: number;
    normalBias: number;
    frustumHalfSize: number;
    contactOpacity: number;
    contactScale: number;
  };
  materialResponse: EnvironmentMaterialResponse;
  camera: EnvironmentCameraComposition;
  particles: {
    mode: EnvironmentParticleMode;
    color: string;
    opacity: number;
    size: number;
  };
}

/**
 * Canonical normalized world Y plane where character feet are grounded across every avatar model
 * and environment. Avatar bounding boxes are calibrated so min.y aligns exactly with WORLD_FLOOR_Y.
 */
export const WORLD_FLOOR_Y = -1.0;

/**
 * Authoritative metadata for every supported environment (shared by Wardrobe UI, CompanionRoom,
 * and 3D rendering pipeline). Only assets that actually exist or procedural 3D scenes are referenced.
 */
export interface EnvironmentCatalogEntry {
  id: RoomEnvironmentId;
  title: string;
  shortTitle: string;
  description: string;
  category: EnvironmentCategory;
  lightingMood: RoomLightingMood;
  requiredXp: number;
}

export const ENVIRONMENT_CATALOG: readonly EnvironmentCatalogEntry[] = [
  {
    id: 'sunlit-study',
    title: 'Cozy Room · Day',
    shortTitle: 'Cozy Day',
    description: 'Warm sunlit study with window light from the left, oak floor, and soft dust motes.',
    category: 'indoor',
    lightingMood: 'natural',
    requiredXp: 0,
  },
  {
    id: 'evening-lounge',
    title: 'Cozy Room · Evening',
    shortTitle: 'Cozy Evening',
    description: 'Twilight window, warm amber bedside glow from the right, and soft plum shadows.',
    category: 'indoor',
    lightingMood: 'soft-evening',
    requiredXp: 0,
  },
  {
    id: 'library',
    title: 'Quiet Library',
    shortTitle: 'Library',
    description: 'Walnut bookshelves, warm brass reading lamp key light, and dark oak flooring.',
    category: 'indoor',
    lightingMood: 'warm',
    requiredXp: 0,
  },
  {
    id: 'garden',
    title: 'Blossom Garden',
    shortTitle: 'Garden',
    description: 'Natural outdoor daylight, botanical trellis arch, stone patio, and drifting petals.',
    category: 'outdoor',
    lightingMood: 'natural',
    requiredXp: 0,
  },
  {
    id: 'night-sky',
    title: 'Night Sky Terrace',
    shortTitle: 'Night Sky',
    description: 'Cool moonlit rim, low ambient fill, warm terrace lanterns, and grounded slate floor.',
    category: 'night',
    lightingMood: 'soft-evening',
    requiredXp: 0,
  },
  {
    id: 'indigo-loft',
    title: 'Twilight Loft',
    shortTitle: 'Twilight Loft',
    description: 'Skylight dusk ambience balanced with warm interior practical glow.',
    category: 'night',
    lightingMood: 'soft-evening',
    requiredXp: 25,
  },
  {
    id: 'cream-solarium',
    title: 'Warm Cream Solarium',
    shortTitle: 'Solarium',
    description: 'Airy sunlit glasshouse with warm plaster stone floor and soft bounce fill.',
    category: 'indoor',
    lightingMood: 'warm',
    requiredXp: 50,
  },
  {
    id: 'neutral-studio',
    title: 'Neutral Studio',
    shortTitle: 'Studio',
    description: 'Balanced neutral lighting and matte cyclorama floor for inspecting materials and proportions.',
    category: 'studio',
    lightingMood: 'natural',
    requiredXp: 0,
  },
];

function applyMoodAdjustment(
  profile: EnvironmentProfile,
  mood: RoomLightingMood
): EnvironmentProfile {
  if (mood === profile.defaultLightingMood || profile.category === 'studio') {
    return profile;
  }

  const keyColor = new THREE.Color(profile.key.color);
  const hemiSky = new THREE.Color(profile.hemi.sky);

  if (mood === 'warm') {
    keyColor.lerp(new THREE.Color('#ffd9ad'), 0.28);
    hemiSky.lerp(new THREE.Color('#f7e4cd'), 0.2);
    return {
      ...profile,
      key: { ...profile.key, color: `#${keyColor.getHexString()}` },
      hemi: { ...profile.hemi, sky: `#${hemiSky.getHexString()}` },
      exposure: Number((profile.exposure * 0.99).toFixed(3)),
    };
  }

  if (mood === 'soft-evening') {
    keyColor.lerp(new THREE.Color('#f2c8a2'), 0.22);
    hemiSky.lerp(new THREE.Color('#c7bcd8'), 0.26);
    return {
      ...profile,
      key: {
        ...profile.key,
        color: `#${keyColor.getHexString()}`,
        intensity: Number((profile.key.intensity * 0.9).toFixed(3)),
      },
      hemi: {
        ...profile.hemi,
        sky: `#${hemiSky.getHexString()}`,
        intensity: Number((profile.hemi.intensity * 0.9).toFixed(3)),
      },
      exposure: Number((profile.exposure * 0.96).toFixed(3)),
      materialResponse: {
        ...profile.materialResponse,
        skinEmissiveScale: Number(
          Math.max(0.28, profile.materialResponse.skinEmissiveScale * 0.86).toFixed(3)
        ),
        eyeOverlayTint: '#cbc1c0',
      },
    };
  }

  // 'natural' mood pulls subtly toward neutral daylight without erasing environment identity
  keyColor.lerp(new THREE.Color('#fff4e8'), 0.2);
  hemiSky.lerp(new THREE.Color('#eef2f6'), 0.16);
  return {
    ...profile,
    key: { ...profile.key, color: `#${keyColor.getHexString()}` },
    hemi: { ...profile.hemi, sky: `#${hemiSky.getHexString()}` },
  };
}

/**
 * Resolves a complete, physically coherent EnvironmentProfile for the selected environment,
 * dark/light UI theme, optional mood modifier, and character accent fallback.
 */
export function resolveEnvironmentProfile(
  environment: RoomEnvironmentId,
  isDark: boolean,
  options?: {
    lightingMood?: RoomLightingMood;
    rimAccentFallback?: string;
  }
): EnvironmentProfile {
  const rimFallback = options?.rimAccentFallback || '#b5654d';
  let base: EnvironmentProfile;

  switch (environment) {
    case 'neutral-studio':
      base = {
        id: 'neutral-studio',
        title: 'Neutral Studio',
        shortTitle: 'Studio',
        description: 'Balanced neutral studio for inspecting proportions and materials.',
        category: 'studio',
        defaultLightingMood: 'natural',
        requiredXp: 0,
        opaque3DBackdrop: true,
        hasPhotoBackdrop: false,
        backdropColor: isDark ? '#2b2d33' : '#dfe2e6',
        horizonColor: isDark ? '#353840' : '#cfd3d9',
        keyLightCssOrigin: '64% 26%',
        fog: {
          color: isDark ? '#2b2d33' : '#dfe2e6',
          near: 5.5,
          far: 16.5,
        },
        exposure: isDark ? 0.96 : 0.98,
        hemi: {
          sky: isDark ? '#e6e9ef' : '#f4f6f9',
          ground: isDark ? '#3b3e46' : '#8b8f96',
          intensity: isDark ? 0.62 : 0.72,
        },
        key: {
          position: [2.2, 2.9, 3.0],
          color: '#faf8f5',
          intensity: isDark ? 1.1 : 1.18,
        },
        fill: {
          position: [-2.4, 1.8, 2.3],
          color: '#eef1f6',
          intensity: isDark ? 0.44 : 0.5,
        },
        rim: {
          position: [0.0, 2.4, -2.8],
          color: '#e8ecf2',
          intensity: isDark ? 0.58 : 0.42,
          stateTintBlend: 0.12,
        },
        practicals: [],
        ibl: {
          skyColor: isDark ? '#b8bcc4' : '#f2f4f7',
          horizonColor: isDark ? '#585c66' : '#d2d6dc',
          groundColor: isDark ? '#2b2d33' : '#8d9299',
          keyPanelColor: '#ffffff',
          keyPanelPosition: [4, 4, 3],
          keyPanelIntensity: 2.2,
          fillPanelColor: '#e8edf5',
          fillPanelPosition: [-4, 2.5, 2.5],
          fillPanelIntensity: 1.5,
          rimPanelColor: '#dfe6f0',
          rimPanelPosition: [0, 3.5, -4],
          rimPanelIntensity: 1.2,
          blur: 0.04,
        },
        floor: {
          style: 'studio',
          baseColor: isDark ? '#363942' : '#d4d8de',
          secondaryColor: isDark ? '#2d3038' : '#c6cbd2',
          rimAccentColor: isDark ? '#707582' : '#9ca3af',
          roughness: 0.88,
          metalness: 0.02,
          envMapIntensity: 0.25,
          plinthRadius: 0.82,
          groundRadius: 12,
          groundOpacity: 1.0,
          plinthOpacity: 0.86,
          emissiveRimIntensity: 0.02,
        },
        shadow: {
          mapSize: 1024,
          radius: 3.5,
          bias: -0.00035,
          normalBias: 0.018,
          frustumHalfSize: 1.5,
          contactOpacity: isDark ? 0.5 : 0.36,
          contactScale: 1.05,
        },
        materialResponse: {
          skinEmissiveScale: 0.32,
          skinEmissiveColor: '#f7f4f0',
          skinBounceTint: '#ffffff',
          eyeWhiteEmissiveScale: 0.38,
          eyeOverlayTint: '#ebe9e6',
          eyeHighlightTint: '#f5f5f5',
          hairEnvIntensity: 0.24,
          hairRoughness: 0.72,
          clothEnvIntensity: 0.16,
          clothRoughness: 0.9,
          shoesEnvIntensity: 0.28,
          shoesRoughness: 0.62,
        },
        camera: {
          distanceScale: 1.02,
          targetYOffset: 0,
          fovOffset: 0,
        },
        particles: {
          mode: 'none',
          color: '#ffffff',
          opacity: 0,
          size: 0.01,
        },
      };
      break;

    case 'garden':
      base = {
        id: 'garden',
        title: 'Blossom Garden',
        shortTitle: 'Garden',
        description: 'Natural outdoor daylight with soft botanical fill and stone patio floor.',
        category: 'outdoor',
        defaultLightingMood: 'natural',
        requiredXp: 0,
        opaque3DBackdrop: false,
        hasPhotoBackdrop: false,
        backdropColor: isDark ? '#1e2720' : '#d8e4d3',
        horizonColor: isDark ? '#2a342a' : '#c7d6be',
        keyLightCssOrigin: '68% 18%',
        fog: {
          color: isDark ? '#1e2720' : '#d9e5d4',
          near: 5.5,
          far: 18,
        },
        exposure: isDark ? 0.94 : 1.0,
        hemi: {
          sky: isDark ? '#b8d0c4' : '#dff0ff',
          ground: isDark ? '#2a3324' : '#738562',
          intensity: isDark ? 0.58 : 0.78,
        },
        key: {
          position: [2.3, 3.8, 2.4],
          color: isDark ? '#f7dfbe' : '#fff5de',
          intensity: isDark ? 1.02 : 1.24,
        },
        fill: {
          position: [-2.5, 2.0, 2.0],
          color: isDark ? '#9ec0c8' : '#d2e6ec',
          intensity: isDark ? 0.36 : 0.46,
        },
        rim: {
          position: [-1.0, 2.6, -2.5],
          color: isDark ? '#e6c8c0' : '#fff2df',
          intensity: isDark ? 0.58 : 0.54,
          stateTintBlend: 0.25,
        },
        practicals: [
          {
            id: 'garden-lantern-left',
            position: [-1.24, WORLD_FLOOR_Y + 0.18, -1.3],
            color: '#ffd7a1',
            intensity: isDark ? 0.5 : 0.18,
            distance: 2.6,
            decay: 2,
          },
          {
            id: 'garden-lantern-right',
            position: [1.24, WORLD_FLOOR_Y + 0.18, -1.3],
            color: '#ffd7a1',
            intensity: isDark ? 0.5 : 0.18,
            distance: 2.6,
            decay: 2,
          },
        ],
        ibl: {
          skyColor: isDark ? '#7a9690' : '#cfe8ff',
          horizonColor: isDark ? '#4a5c4c' : '#e6eedd',
          groundColor: isDark ? '#242e20' : '#657a55',
          keyPanelColor: '#fff4d6',
          keyPanelPosition: [4, 6, 3],
          keyPanelIntensity: 2.5,
          fillPanelColor: '#cbe4f2',
          fillPanelPosition: [-4, 3, 2],
          fillPanelIntensity: 1.6,
          rimPanelColor: '#f5ded8',
          rimPanelPosition: [-1, 3.5, -4],
          rimPanelIntensity: 1.1,
          blur: 0.05,
        },
        floor: {
          style: 'garden-stone',
          baseColor: isDark ? '#444c40' : '#a8ae9e',
          secondaryColor: isDark ? '#2f3a2c' : '#7d9270',
          rimAccentColor: '#d9a4a8',
          roughness: 0.9,
          metalness: 0.02,
          envMapIntensity: 0.22,
          plinthRadius: 0.86,
          groundRadius: 8.5,
          groundOpacity: isDark ? 0.65 : 0.42,
          plinthOpacity: 0.94,
          emissiveRimIntensity: isDark ? 0.18 : 0.06,
        },
        shadow: {
          mapSize: 1024,
          radius: 4,
          bias: -0.0004,
          normalBias: 0.02,
          frustumHalfSize: 1.6,
          contactOpacity: isDark ? 0.46 : 0.36,
          contactScale: 1.08,
        },
        materialResponse: {
          skinEmissiveScale: isDark ? 0.34 : 0.38,
          skinEmissiveColor: '#f7f1e6',
          skinBounceTint: isDark ? '#e6ebe3' : '#f8fbf5',
          eyeWhiteEmissiveScale: isDark ? 0.4 : 0.45,
          eyeOverlayTint: isDark ? '#d8ddd8' : '#e6ebe4',
          eyeHighlightTint: isDark ? '#e4ece8' : '#f6faf8',
          hairEnvIntensity: 0.28,
          hairRoughness: 0.68,
          clothEnvIntensity: 0.16,
          clothRoughness: 0.88,
          shoesEnvIntensity: 0.26,
          shoesRoughness: 0.66,
        },
        camera: {
          distanceScale: 1.04,
          targetYOffset: 0.01,
          fovOffset: 0,
        },
        particles: {
          mode: 'petals',
          color: '#f5d2d6',
          opacity: isDark ? 0.52 : 0.58,
          size: 0.036,
        },
      };
      break;

    case 'night-sky':
      base = {
        id: 'night-sky',
        title: 'Night Sky Terrace',
        shortTitle: 'Night Sky',
        description: 'Cool moonlit terrace with low ambient illumination and warm practical lanterns.',
        category: 'night',
        defaultLightingMood: 'soft-evening',
        requiredXp: 0,
        opaque3DBackdrop: false,
        hasPhotoBackdrop: false,
        backdropColor: '#131020',
        horizonColor: '#1f1a33',
        keyLightCssOrigin: '72% 22%',
        fog: {
          color: '#151223',
          near: 5.0,
          far: 16.5,
        },
        exposure: 0.86,
        hemi: {
          sky: '#7f89b8',
          ground: '#181426',
          intensity: 0.36,
        },
        key: {
          position: [2.2, 3.0, 1.8],
          color: '#c9d2f2',
          intensity: 0.72,
        },
        fill: {
          position: [-2.1, 1.6, 2.3],
          color: '#f0cfa8',
          intensity: 0.42,
        },
        rim: {
          position: [1.5, 2.6, -2.6],
          color: '#d8defa',
          intensity: 0.82,
          stateTintBlend: 0.3,
        },
        practicals: [
          {
            id: 'terrace-lantern-left',
            position: [-1.15, WORLD_FLOOR_Y + 0.36, 0.35],
            color: '#ffc67e',
            intensity: 0.85,
            distance: 3.4,
            decay: 2,
          },
          {
            id: 'terrace-lantern-right',
            position: [1.15, WORLD_FLOOR_Y + 0.36, -0.55],
            color: '#ffc67e',
            intensity: 0.65,
            distance: 3.2,
            decay: 2,
          },
        ],
        ibl: {
          skyColor: '#2c3258',
          horizonColor: '#3a3052',
          groundColor: '#120f1c',
          keyPanelColor: '#bcc8f2',
          keyPanelPosition: [4, 5, -1],
          keyPanelIntensity: 1.4,
          fillPanelColor: '#f0b97e',
          fillPanelPosition: [-3.5, 1.5, 2.2],
          fillPanelIntensity: 0.9,
          rimPanelColor: '#d0daf8',
          rimPanelPosition: [1.8, 3.2, -3.5],
          rimPanelIntensity: 1.6,
          blur: 0.05,
        },
        floor: {
          style: 'terrace',
          baseColor: '#252236',
          secondaryColor: '#1c1829',
          rimAccentColor: '#cfa660',
          roughness: 0.62,
          metalness: 0.08,
          envMapIntensity: 0.45,
          plinthRadius: 0.86,
          groundRadius: 8.0,
          groundOpacity: 0.72,
          plinthOpacity: 0.94,
          emissiveRimIntensity: 0.42,
        },
        shadow: {
          mapSize: 1024,
          radius: 4.5,
          bias: -0.0004,
          normalBias: 0.02,
          frustumHalfSize: 1.5,
          contactOpacity: 0.54,
          contactScale: 1.06,
        },
        materialResponse: {
          skinEmissiveScale: 0.24,
          skinEmissiveColor: '#b8bdd6',
          skinBounceTint: '#cfd4ea',
          eyeWhiteEmissiveScale: 0.3,
          eyeOverlayTint: '#b9bfd8',
          eyeHighlightTint: '#dde4fa',
          hairEnvIntensity: 0.36,
          hairRoughness: 0.62,
          clothEnvIntensity: 0.2,
          clothRoughness: 0.86,
          shoesEnvIntensity: 0.32,
          shoesRoughness: 0.58,
        },
        camera: {
          distanceScale: 1.04,
          targetYOffset: 0.01,
          fovOffset: 0,
        },
        particles: {
          mode: 'stars',
          color: '#f7ead2',
          opacity: 0.74,
          size: 0.032,
        },
      };
      break;

    case 'indigo-loft':
      base = {
        id: 'indigo-loft',
        title: 'Twilight Loft',
        shortTitle: 'Twilight Loft',
        description: 'Skylight dusk ambience with warm practical loft lamp fill.',
        category: 'night',
        defaultLightingMood: 'soft-evening',
        requiredXp: 25,
        opaque3DBackdrop: false,
        hasPhotoBackdrop: false,
        backdropColor: '#211b2b',
        horizonColor: '#2e243a',
        keyLightCssOrigin: '26% 24%',
        fog: {
          color: '#1e1828',
          near: 5.2,
          far: 17,
        },
        exposure: 0.88,
        hemi: {
          sky: '#a694c4',
          ground: '#211a26',
          intensity: 0.4,
        },
        key: {
          position: [-2.0, 2.7, 2.1],
          color: '#f2cfb8',
          intensity: 0.84,
        },
        fill: {
          position: [2.2, 1.8, 2.0],
          color: '#a399c8',
          intensity: 0.36,
        },
        rim: {
          position: [-0.8, 2.5, -2.5],
          color: '#d4b8dc',
          intensity: 0.72,
          stateTintBlend: 0.32,
        },
        practicals: [
          {
            id: 'loft-lamp',
            position: [1.18, WORLD_FLOOR_Y + 0.9, -0.6],
            color: '#ffcca0',
            intensity: 0.78,
            distance: 3.4,
            decay: 2,
          },
        ],
        ibl: {
          skyColor: '#4c3e68',
          horizonColor: '#5c4158',
          groundColor: '#1d1624',
          keyPanelColor: '#f5cfa8',
          keyPanelPosition: [-4, 3.5, 2.5],
          keyPanelIntensity: 1.5,
          fillPanelColor: '#9e92cc',
          fillPanelPosition: [4, 2.8, 1.5],
          fillPanelIntensity: 1.1,
          rimPanelColor: '#e0bed8',
          rimPanelPosition: [-1, 3.2, -3.8],
          rimPanelIntensity: 1.4,
          blur: 0.05,
        },
        floor: {
          style: 'terrace',
          baseColor: '#2f263a',
          secondaryColor: '#241c2c',
          rimAccentColor: '#c69aa8',
          roughness: 0.7,
          metalness: 0.05,
          envMapIntensity: 0.36,
          plinthRadius: 0.84,
          groundRadius: 7.5,
          groundOpacity: 0.68,
          plinthOpacity: 0.92,
          emissiveRimIntensity: 0.34,
        },
        shadow: {
          mapSize: 1024,
          radius: 4.2,
          bias: -0.0004,
          normalBias: 0.02,
          frustumHalfSize: 1.5,
          contactOpacity: 0.52,
          contactScale: 1.05,
        },
        materialResponse: {
          skinEmissiveScale: 0.27,
          skinEmissiveColor: '#d8c8d4',
          skinBounceTint: '#dfd5e3',
          eyeWhiteEmissiveScale: 0.34,
          eyeOverlayTint: '#cbc3d4',
          eyeHighlightTint: '#ede4f2',
          hairEnvIntensity: 0.32,
          hairRoughness: 0.66,
          clothEnvIntensity: 0.18,
          clothRoughness: 0.88,
          shoesEnvIntensity: 0.28,
          shoesRoughness: 0.6,
        },
        camera: {
          distanceScale: 1.02,
          targetYOffset: 0,
          fovOffset: 0,
        },
        particles: {
          mode: 'stars',
          color: '#f1d6b8',
          opacity: 0.56,
          size: 0.028,
        },
      };
      break;

    case 'library':
      base = {
        id: 'library',
        title: 'Quiet Library',
        shortTitle: 'Library',
        description: 'Walnut bookshelves with warm brass desk lamp illumination.',
        category: 'indoor',
        defaultLightingMood: 'warm',
        requiredXp: 0,
        opaque3DBackdrop: false,
        hasPhotoBackdrop: false,
        backdropColor: isDark ? '#1e1511' : '#e6d8c8',
        horizonColor: isDark ? '#2d1f18' : '#d5c1ad',
        keyLightCssOrigin: '24% 30%',
        fog: {
          color: isDark ? '#1d1512' : '#e2d2c0',
          near: 5.2,
          far: 17,
        },
        exposure: isDark ? 0.9 : 0.96,
        hemi: {
          sky: isDark ? '#d8bc98' : '#f7e9d6',
          ground: '#2f2119',
          intensity: isDark ? 0.44 : 0.6,
        },
        key: {
          position: [-2.1, 2.3, 2.4],
          color: isDark ? '#ffd098' : '#ffe8c4',
          intensity: isDark ? 1.0 : 1.14,
        },
        fill: {
          position: [2.2, 1.7, 2.1],
          color: isDark ? '#9e8878' : '#d4c3b2',
          intensity: isDark ? 0.28 : 0.38,
        },
        rim: {
          position: [0.6, 2.3, -2.4],
          color: isDark ? '#f0be88' : '#f7d8b0',
          intensity: 0.58,
          stateTintBlend: 0.28,
        },
        practicals: [
          {
            id: 'library-lamp',
            position: [-1.18, WORLD_FLOOR_Y + 0.95, -0.75],
            color: '#ffca88',
            intensity: isDark ? 0.9 : 0.45,
            distance: 3.6,
            decay: 2,
          },
        ],
        ibl: {
          skyColor: isDark ? '#664a35' : '#e6d2b8',
          horizonColor: isDark ? '#4a3324' : '#ccb398',
          groundColor: '#241812',
          keyPanelColor: '#ffd8a8',
          keyPanelPosition: [-4, 3, 2.8],
          keyPanelIntensity: 1.9,
          fillPanelColor: '#b59d88',
          fillPanelPosition: [4, 2, 2],
          fillPanelIntensity: 1.0,
          rimPanelColor: '#f2ca98',
          rimPanelPosition: [0.5, 3, -4],
          rimPanelIntensity: 1.2,
          blur: 0.06,
        },
        floor: {
          style: 'wood',
          baseColor: isDark ? '#463226' : '#8b6850',
          secondaryColor: isDark ? '#2c1e16' : '#5e4432',
          rimAccentColor: '#b58d52',
          roughness: 0.72,
          metalness: 0.04,
          envMapIntensity: 0.28,
          plinthRadius: 0.84,
          groundRadius: 7.5,
          groundOpacity: isDark ? 0.72 : 0.48,
          plinthOpacity: 0.94,
          emissiveRimIntensity: isDark ? 0.22 : 0.08,
        },
        shadow: {
          mapSize: 1024,
          radius: 3.8,
          bias: -0.0004,
          normalBias: 0.02,
          frustumHalfSize: 1.5,
          contactOpacity: isDark ? 0.52 : 0.4,
          contactScale: 1.05,
        },
        materialResponse: {
          skinEmissiveScale: isDark ? 0.3 : 0.36,
          skinEmissiveColor: '#f5d9be',
          skinBounceTint: isDark ? '#f2dfcc' : '#fcf1e6',
          eyeWhiteEmissiveScale: isDark ? 0.36 : 0.42,
          eyeOverlayTint: isDark ? '#d9c8bc' : '#ebe0d6',
          eyeHighlightTint: isDark ? '#f2dfd0' : '#faf0e6',
          hairEnvIntensity: 0.26,
          hairRoughness: 0.7,
          clothEnvIntensity: 0.16,
          clothRoughness: 0.88,
          shoesEnvIntensity: 0.28,
          shoesRoughness: 0.62,
        },
        camera: {
          distanceScale: 1.02,
          targetYOffset: 0,
          fovOffset: 0,
        },
        particles: {
          mode: 'dust',
          color: '#f3d7a4',
          opacity: isDark ? 0.46 : 0.28,
          size: 0.024,
        },
      };
      break;

    case 'cream-solarium':
      base = {
        id: 'cream-solarium',
        title: 'Warm Cream Solarium',
        shortTitle: 'Solarium',
        description: 'Sunlit glasshouse with warm plaster stone floor and airy window bounce.',
        category: 'indoor',
        defaultLightingMood: 'warm',
        requiredXp: 50,
        opaque3DBackdrop: false,
        hasPhotoBackdrop: false,
        backdropColor: isDark ? '#2a201b' : '#eadfd2',
        horizonColor: isDark ? '#3a2b24' : '#dccbbf',
        keyLightCssOrigin: '24% 24%',
        fog: {
          color: isDark ? '#2a201b' : '#e8dbd0',
          near: 5.8,
          far: 18,
        },
        exposure: isDark ? 0.92 : 0.98,
        hemi: {
          sky: isDark ? '#eedac8' : '#fff7ed',
          ground: isDark ? '#3a2d28' : '#9c826e',
          intensity: isDark ? 0.5 : 0.7,
        },
        key: {
          position: [-2.3, 3.1, 2.5],
          color: isDark ? '#ffe0c0' : '#fff0d8',
          intensity: isDark ? 1.0 : 1.18,
        },
        fill: {
          position: [2.3, 1.9, 2.1],
          color: isDark ? '#cfb9ac' : '#f0e0d4',
          intensity: isDark ? 0.34 : 0.44,
        },
        rim: {
          position: [0.2, 2.5, -2.6],
          color: isDark ? '#f2ceb4' : '#fff3e2',
          intensity: 0.54,
          stateTintBlend: 0.25,
        },
        practicals: [],
        ibl: {
          skyColor: isDark ? '#8a7262' : '#fff2e4',
          horizonColor: isDark ? '#5a463c' : '#e8d6c4',
          groundColor: isDark ? '#30241e' : '#967c6a',
          keyPanelColor: '#fff0d6',
          keyPanelPosition: [-4, 4, 2.5],
          keyPanelIntensity: 2.3,
          fillPanelColor: '#eedbd0',
          fillPanelPosition: [4, 2.5, 2],
          fillPanelIntensity: 1.5,
          rimPanelColor: '#f5dfc8',
          rimPanelPosition: [0, 3.2, -4],
          rimPanelIntensity: 1.1,
          blur: 0.05,
        },
        floor: {
          style: 'plaster',
          baseColor: isDark ? '#6c5a4c' : '#d8c4b2',
          secondaryColor: isDark ? '#4a3d34' : '#beaa98',
          rimAccentColor: '#b5654d',
          roughness: 0.84,
          metalness: 0.02,
          envMapIntensity: 0.24,
          plinthRadius: 0.84,
          groundRadius: 8.0,
          groundOpacity: isDark ? 0.62 : 0.38,
          plinthOpacity: 0.9,
          emissiveRimIntensity: 0.1,
        },
        shadow: {
          mapSize: 1024,
          radius: 4,
          bias: -0.0004,
          normalBias: 0.02,
          frustumHalfSize: 1.55,
          contactOpacity: isDark ? 0.48 : 0.36,
          contactScale: 1.06,
        },
        materialResponse: {
          skinEmissiveScale: isDark ? 0.33 : 0.38,
          skinEmissiveColor: '#fae8d6',
          skinBounceTint: isDark ? '#f2e4d8' : '#fff8f2',
          eyeWhiteEmissiveScale: isDark ? 0.38 : 0.44,
          eyeOverlayTint: isDark ? '#e0d3ca' : '#efe6de',
          eyeHighlightTint: isDark ? '#f5e8dc' : '#fff7f0',
          hairEnvIntensity: 0.26,
          hairRoughness: 0.72,
          clothEnvIntensity: 0.16,
          clothRoughness: 0.9,
          shoesEnvIntensity: 0.24,
          shoesRoughness: 0.68,
        },
        camera: {
          distanceScale: 1.02,
          targetYOffset: 0,
          fovOffset: 0,
        },
        particles: {
          mode: 'dust',
          color: '#ffe7c4',
          opacity: 0.4,
          size: 0.024,
        },
      };
      break;

    case 'evening-lounge':
      base = {
        id: 'evening-lounge',
        title: 'Cozy Room · Evening',
        shortTitle: 'Cozy Evening',
        description: 'Warm amber bedside glow paired with twilight window fill.',
        category: 'indoor',
        defaultLightingMood: 'soft-evening',
        requiredXp: 0,
        opaque3DBackdrop: false,
        hasPhotoBackdrop: true,
        backdropColor: '#231b1f',
        horizonColor: '#2c2026',
        keyLightCssOrigin: '76% 32%',
        fog: {
          color: '#1c1518',
          near: 5.2,
          far: 17,
        },
        exposure: isDark ? 0.86 : 0.9,
        hemi: {
          sky: '#d9c2bc',
          ground: '#2b1e21',
          intensity: 0.4,
        },
        key: {
          position: [2.2, 2.2, 2.5],
          color: '#ffd0a2',
          intensity: 0.92,
        },
        fill: {
          position: [-2.3, 1.8, 2.1],
          color: '#9e9ec0',
          intensity: 0.34,
        },
        rim: {
          position: [-0.8, 2.3, -2.5],
          color: '#e6b8a2',
          intensity: 0.58,
          stateTintBlend: 0.28,
        },
        practicals: [
          {
            id: 'evening-lamp',
            position: [1.3, WORLD_FLOOR_Y + 0.85, -0.5],
            color: '#ffc68c',
            intensity: 0.78,
            distance: 3.4,
            decay: 2,
          },
        ],
        ibl: {
          skyColor: '#5e4652',
          horizonColor: '#6c4d48',
          groundColor: '#24191c',
          keyPanelColor: '#ffcfa0',
          keyPanelPosition: [4, 2.8, 2.5],
          keyPanelIntensity: 1.7,
          fillPanelColor: '#8d92ba',
          fillPanelPosition: [-4, 2.5, 2],
          fillPanelIntensity: 1.1,
          rimPanelColor: '#f0bfa2',
          rimPanelPosition: [-0.5, 3, -3.8],
          rimPanelIntensity: 1.3,
          blur: 0.05,
        },
        floor: {
          style: 'wood',
          baseColor: '#3a2926',
          secondaryColor: '#281c1a',
          rimAccentColor: '#c48a69',
          roughness: 0.82,
          metalness: 0.0,
          envMapIntensity: 0.2,
          plinthRadius: 0,
          groundRadius: 12.0,
          groundOpacity: 0,
          plinthOpacity: 0,
          emissiveRimIntensity: 0,
        },
        shadow: {
          mapSize: 1024,
          radius: 4.5,
          bias: -0.0004,
          normalBias: 0.02,
          frustumHalfSize: 1.5,
          contactOpacity: 0.56,
          contactScale: 1.0,
        },
        materialResponse: {
          skinEmissiveScale: 0.28,
          skinEmissiveColor: '#f2d3be',
          skinBounceTint: '#eeddd2',
          eyeWhiteEmissiveScale: 0.34,
          eyeOverlayTint: '#d6c8c4',
          eyeHighlightTint: '#f2dfd4',
          hairEnvIntensity: 0.28,
          hairRoughness: 0.68,
          clothEnvIntensity: 0.16,
          clothRoughness: 0.88,
          shoesEnvIntensity: 0.28,
          shoesRoughness: 0.62,
        },
        camera: {
          distanceScale: 1.0,
          targetYOffset: 0,
          fovOffset: 0,
        },
        particles: {
          mode: 'dust',
          color: '#f4c99b',
          opacity: 0.44,
          size: 0.024,
        },
      };
      break;

    case 'sunlit-study':
    default:
      base = {
        id: 'sunlit-study',
        title: 'Cozy Room · Day',
        shortTitle: 'Cozy Day',
        description: 'Warm sunlit study with window light from the left and oak floor.',
        category: 'indoor',
        defaultLightingMood: 'natural',
        requiredXp: 0,
        opaque3DBackdrop: false,
        hasPhotoBackdrop: true,
        backdropColor: isDark ? '#1e1717' : '#dfd0c2',
        horizonColor: isDark ? '#2a2020' : '#cbb9a9',
        keyLightCssOrigin: isDark ? '74% 30%' : '24% 26%',
        fog: {
          color: isDark ? '#1a1414' : '#dfd0c2',
          near: 5.5,
          far: 18,
        },
        exposure: isDark ? 0.88 : 0.96,
        hemi: {
          sky: isDark ? '#d9c2bc' : '#fbf3e8',
          ground: isDark ? '#2d2326' : '#635042',
          intensity: isDark ? 0.44 : 0.64,
        },
        key: {
          position: isDark ? [2.2, 2.3, 2.5] : [-2.4, 2.6, 2.6],
          color: isDark ? '#ffd4ae' : '#ffefd6',
          intensity: isDark ? 0.96 : 1.15,
        },
        fill: {
          position: isDark ? [-2.3, 1.8, 2.1] : [2.3, 1.8, 2.1],
          color: isDark ? '#a8a2c2' : '#dfd6ce',
          intensity: isDark ? 0.32 : 0.4,
        },
        rim: {
          position: [0.3, 2.3, -2.5],
          color: isDark ? '#e6bfa8' : '#f7e4d2',
          intensity: isDark ? 0.6 : 0.5,
          stateTintBlend: 0.28,
        },
        practicals: isDark
          ? [
              {
                id: 'study-evening-lamp',
                position: [1.28, WORLD_FLOOR_Y + 0.86, -0.55],
                color: '#ffc68c',
                intensity: 0.72,
                distance: 3.3,
                decay: 2,
              },
            ]
          : [],
        ibl: {
          skyColor: isDark ? '#5c4650' : '#f5ece0',
          horizonColor: isDark ? '#664d47' : '#e0d1c0',
          groundColor: isDark ? '#261b1c' : '#735e4e',
          keyPanelColor: isDark ? '#ffd0a2' : '#fff2db',
          keyPanelPosition: isDark ? [4, 3, 2.5] : [-4, 3.5, 2.8],
          keyPanelIntensity: isDark ? 1.7 : 2.1,
          fillPanelColor: isDark ? '#9894ba' : '#e0d6ce',
          fillPanelPosition: isDark ? [-4, 2.4, 2] : [4, 2.5, 2],
          fillPanelIntensity: isDark ? 1.1 : 1.4,
          rimPanelColor: '#f2dac6',
          rimPanelPosition: [0, 3.2, -3.8],
          rimPanelIntensity: 1.2,
          blur: 0.05,
        },
        floor: {
          style: 'wood',
          baseColor: isDark ? '#3a2b28' : '#b89f86',
          secondaryColor: isDark ? '#291e1c' : '#8d745c',
          rimAccentColor: rimFallback,
          roughness: 0.82,
          metalness: 0.0,
          envMapIntensity: 0.2,
          plinthRadius: 0,
          groundRadius: 12.0,
          groundOpacity: 0,
          plinthOpacity: 0,
          emissiveRimIntensity: 0,
        },
        shadow: {
          mapSize: 1024,
          radius: 4.5,
          bias: -0.0004,
          normalBias: 0.02,
          frustumHalfSize: 1.5,
          contactOpacity: isDark ? 0.54 : 0.4,
          contactScale: 1.0,
        },
        materialResponse: {
          skinEmissiveScale: isDark ? 0.28 : 0.36,
          skinEmissiveColor: isDark ? '#f2d8c4' : '#fff0e2',
          skinBounceTint: isDark ? '#efdfd4' : '#fffaf4',
          eyeWhiteEmissiveScale: isDark ? 0.34 : 0.42,
          eyeOverlayTint: isDark ? '#d8cbc4' : '#ece4de',
          eyeHighlightTint: isDark ? '#f0dfd6' : '#fbf4ee',
          hairEnvIntensity: 0.25,
          hairRoughness: 0.72,
          clothEnvIntensity: 0.15,
          clothRoughness: 0.9,
          shoesEnvIntensity: 0.26,
          shoesRoughness: 0.64,
        },
        camera: {
          distanceScale: 1.0,
          targetYOffset: 0,
          fovOffset: 0,
        },
        particles: {
          mode: 'dust',
          color: '#f8e3c4',
          opacity: isDark ? 0.36 : 0.26,
          size: 0.024,
        },
      };
      break;
  }

  return options?.lightingMood ? applyMoodAdjustment(base, options.lightingMood) : base;
}

/**
 * Computes the soft contact-shadow horizontal offset so the grounding shadow subtly leans away
 * from the active key light direction without detaching from the character's feet.
 */
export function computeContactShadowOffset(keyPosition: [number, number, number]): [number, number] {
  const [kx, ky, kz] = keyPosition;
  const safeY = Math.max(Math.abs(ky), 1.0);
  const maxShift = 0.075;
  const ox = THREE.MathUtils.clamp((-kx / safeY) * 0.055, -maxShift, maxShift);
  const oz = THREE.MathUtils.clamp((-kz / safeY) * 0.055, -maxShift, maxShift);
  return [Number(ox.toFixed(4)), Number(oz.toFixed(4))];
}

/**
 * Builds a lightweight, zero-dependency procedural Three.js Scene representing the environment's
 * sky/horizon/ground dome and softbox light panels for baking into a PMREM environment map.
 */
export function buildProceduralIblScene(ibl: EnvironmentIblConfig): THREE.Scene {
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(ibl.horizonColor);

  // Gradient dome (sky / horizon / ground bounce) via simple hemisphere shells
  const domeGeo = new THREE.SphereGeometry(12, 16, 12);
  const positions = domeGeo.attributes.position as THREE.BufferAttribute;
  const colors = new Float32Array(positions.count * 3);
  const sky = new THREE.Color(ibl.skyColor);
  const horizon = new THREE.Color(ibl.horizonColor);
  const ground = new THREE.Color(ibl.groundColor);
  const tmp = new THREE.Color();

  for (let i = 0; i < positions.count; i += 1) {
    const ny = THREE.MathUtils.clamp(positions.getY(i) / 12, -1, 1);
    if (ny >= 0) {
      tmp.copy(horizon).lerp(sky, Math.pow(ny, 0.7));
    } else {
      tmp.copy(horizon).lerp(ground, Math.pow(-ny, 0.65));
    }
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }
  domeGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const domeMat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    side: THREE.BackSide,
  });
  envScene.add(new THREE.Mesh(domeGeo, domeMat));

  const addPanel = (
    color: string,
    pos: [number, number, number],
    intensity: number,
    width: number,
    height: number
  ) => {
    const geo = new THREE.PlaneGeometry(width, height);
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(intensity),
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.lookAt(0, 0, 0);
    envScene.add(mesh);
  };

  addPanel(ibl.keyPanelColor, ibl.keyPanelPosition, ibl.keyPanelIntensity, 3.6, 3.0);
  addPanel(ibl.fillPanelColor, ibl.fillPanelPosition, ibl.fillPanelIntensity, 4.2, 3.2);
  addPanel(ibl.rimPanelColor, ibl.rimPanelPosition, ibl.rimPanelIntensity, 3.2, 2.2);

  return envScene;
}

export function disposeProceduralIblScene(envScene: THREE.Scene): void {
  envScene.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const mesh = obj as THREE.Mesh;
      mesh.geometry.dispose();
      const mat = mesh.material;
      if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
      else mat?.dispose();
    }
  });
}

/**
 * Generates a soft radial alpha contact-shadow CanvasTexture (power-of-2, zero external files).
 */
export function createContactShadowTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.clearRect(0, 0, size, size);
  const cx = size / 2;
  const grad = ctx.createRadialGradient(cx, cx, size * 0.04, cx, cx, size * 0.48);
  grad.addColorStop(0.0, 'rgba(8, 6, 10, 0.92)');
  grad.addColorStop(0.32, 'rgba(10, 8, 14, 0.56)');
  grad.addColorStop(0.68, 'rgba(12, 10, 16, 0.16)');
  grad.addColorStop(1.0, 'rgba(12, 10, 16, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

/**
 * Generates a subtle procedural floor albedo CanvasTexture matching the environment style
 * (oak planks, stone pavers, plaster wash, slate terrace, or matte cyclorama).
 */
export function createProceduralFloorTexture(
  style: EnvironmentFloorStyle,
  baseColor: string,
  secondaryColor: string,
  maxAnisotropy = 4
): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, size, size);

  const seed = (n: number) => {
    const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
    return s - Math.floor(s);
  };

  if (style === 'wood') {
    const plankCount = 8;
    const plankH = size / plankCount;
    for (let p = 0; p < plankCount; p += 1) {
      const y = p * plankH;
      ctx.globalAlpha = 0.06 + seed(p * 3.1) * 0.08;
      ctx.fillStyle = p % 2 === 0 ? secondaryColor : '#ffffff';
      ctx.fillRect(0, y, size, plankH);

      ctx.globalAlpha = 0.24;
      ctx.fillStyle = secondaryColor;
      ctx.fillRect(0, y, size, 1.5);

      const seamX = Math.floor(((seed(p * 7.7) * 0.7) + 0.15) * size);
      ctx.fillRect(seamX, y, 1.5, plankH);

      // Soft grain streaks
      ctx.globalAlpha = 0.08;
      for (let g = 0; g < 6; g += 1) {
        const gy = y + 3 + seed(p * 11 + g * 2.3) * (plankH - 6);
        ctx.fillRect(0, gy, size, 1);
      }
    }
  } else if (style === 'garden-stone') {
    const tile = 64;
    for (let r = 0; r < size / tile; r += 1) {
      for (let c = 0; c < size / tile; c += 1) {
        const ox = (r % 2) * (tile / 2);
        const x = (c * tile + ox) % size;
        const y = r * tile;
        ctx.globalAlpha = 0.08 + seed(r * 13 + c * 7) * 0.12;
        ctx.fillStyle = seed(r + c * 5) > 0.5 ? '#ffffff' : secondaryColor;
        ctx.fillRect(x + 2, y + 2, tile - 4, tile - 4);
      }
    }
    ctx.globalAlpha = 0.22;
    ctx.strokeStyle = secondaryColor;
    ctx.lineWidth = 2;
    for (let r = 0; r <= size / tile; r += 1) {
      ctx.beginPath();
      ctx.moveTo(0, r * tile);
      ctx.lineTo(size, r * tile);
      ctx.stroke();
    }
  } else if (style === 'terrace') {
    const tile = 64;
    ctx.globalAlpha = 0.18;
    ctx.strokeStyle = secondaryColor;
    ctx.lineWidth = 2;
    for (let i = 0; i <= size; i += tile) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(size, i);
      ctx.stroke();
    }
    for (let r = 0; r < 4; r += 1) {
      for (let c = 0; c < 4; c += 1) {
        ctx.globalAlpha = 0.05 + seed(r * 9 + c * 4) * 0.06;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(c * tile + 2, r * tile + 2, tile - 4, tile - 4);
      }
    }
  } else if (style === 'plaster') {
    for (let i = 0; i < 42; i += 1) {
      const rx = seed(i * 4.1) * size;
      const ry = seed(i * 9.3) * size;
      const rad = 18 + seed(i * 2.7) * 34;
      ctx.globalAlpha = 0.06;
      ctx.fillStyle = i % 2 === 0 ? secondaryColor : '#ffffff';
      ctx.beginPath();
      ctx.arc(rx, ry, rad, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // 'studio': ultra-subtle calibrated matte grid so floor scale & proportions read cleanly
    ctx.globalAlpha = 0.08;
    ctx.strokeStyle = secondaryColor;
    ctx.lineWidth = 1;
    for (let i = 0; i <= size; i += 32) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(size, i);
      ctx.stroke();
    }
  }

  ctx.globalAlpha = 1;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(style === 'studio' ? 8 : 5, style === 'studio' ? 8 : 5);
  texture.anisotropy = Math.max(1, Math.min(8, maxAnisotropy));
  texture.needsUpdate = true;
  return texture;
}
