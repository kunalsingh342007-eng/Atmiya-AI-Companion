import React, { Component, ComponentRef, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { OrbitControls, useGLTF } from '@react-three/drei';
import {
  AVATAR_EMOTIONS,
  AVATAR_EMOTION_LABELS,
  AvatarAppearanceConfig,
  AvatarEmotion,
  AvatarState,
  RoomEnvironmentId,
  RoomLightingMood,
  UnifiedAnimationState,
} from '../../types/companion';
import { CompanionEnvironment3D, EnvironmentLightingRig } from './CompanionEnvironment3D';
import {
  EnvironmentProfile,
  resolveEnvironmentProfile,
  WORLD_FLOOR_Y,
} from './environmentRegistry';
import { CompanionAvatar } from './CompanionAvatar';
import { speechService } from '../../services/speech';
import {
  applyStaticRelaxedArmPose,
  ArmGestureName,
  AvatarGesture,
  BodyPresentationMode,
  cancelArmGesture,
  clearAllRigMorphs,
  clearSpeechHeadTilt,
  createRigRuntime,
  findAnimationClipsByRole,
  HandPoseTarget,
  HeadPoseTarget,
  IdleMovementIntensity,
  inspectGlbRig,
  resetAllAvatarPoses,
  resetArmPose,
  resetBodyPose,
  resetHeadPose,
  resetSpeechMorphs,
  restoreRigBindPose,
  RigAnimationRuntime,
  RigCapabilities,
  setAnimationSpeed,
  setAutoBlinkEnabled,
  setHandPose,
  setHeadIdleEnabled,
  setIdleMovementIntensity,
  setMotionIntensity,
  setSpeechHeadTilt,
  startArmGesture,
  tiltHeadLeft,
  tiltHeadRight,
  triggerHeadNod,
  turnHeadLeft,
  turnHeadRight,
  updateArmHandRig,
  updateExpressionRig,
  updateFullBodyAndLowerRig,
  updateHeadNeckRig,
  VerifiedArmHandSummary,
  VerifiedCoreMorphs,
  VerifiedFullBodySummary,
  VerifiedSkeletonMap,
} from './expressionRig';
import {
  AvatarCharacterConfig,
  CharacterMaterialTuning,
  CharacterMotionSettings,
  CharacterOutfitConfig,
  getDefaultCharacter,
  getMotionSettingsForCharacter,
  getOutfitTintsForCharacter,
  resolveCharacterOrFallback,
} from './characterRegistry';
import {
  createSpeechGestureRunner,
  resetSpeechGestureRunner,
  SpeechGesturePlan,
  stepSpeechGesturePlan,
} from './UnifiedAnimationController';
import {
  AlertCircle,
  Loader2,
  Mic,
  PauseCircle,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal,
  Smile,
  Sparkles,
  UserCheck,
  Volume2,
  X,
} from 'lucide-react';

export type CameraPreset = 'close-up' | 'upper-body' | 'full-body';

export interface GlbInspectionReport {
  modelUrl: string;
  meshes: string[];
  materials: string[];
  bones: string[];
  animations: { name: string; duration: number }[];
  morphTargets: string[];
  verifiedCoreMorphs: VerifiedCoreMorphs;
  verifiedSkeleton: VerifiedSkeletonMap;
  verifiedArmHand: VerifiedArmHandSummary;
  verifiedFullBody: VerifiedFullBodySummary;
  skeletonLimitations: string[];
  activeIdleClip: string | null;
  hasGreetingClip: boolean;
  hasGoodbyeClip: boolean;
  usingProceduralWaveFallback: boolean;
  activeSpeechMorphs: string[];
  activeVisemeMorphs: string[];
  activeBlinkMorphs: string[];
  hasFacialControls: boolean;
  capabilities: RigCapabilities;
  supportedExpressions: Record<AvatarEmotion, boolean>;
  boundingSize: [number, number, number];
}

export interface StageViewportInsets {
  top: number;
  bottom: number;
}

interface RealisticAvatarProps {
  stageVariant?: 'circle' | 'immersive';
  state: AvatarState;
  unifiedState?: UnifiedAnimationState;
  emotion?: AvatarEmotion;
  emotionIntensity?: number;
  previewEmotion?: AvatarEmotion | null;
  activeGesture?: AvatarGesture;
  gestureNonce?: number;
  speechPlan?: SpeechGesturePlan | null;
  expressionsEnabled?: boolean;
  hideStageChrome?: boolean;
  onSelectPreviewEmotion?: (emotion: AvatarEmotion | null) => void;
  onTriggerGesture?: (gesture: AvatarGesture) => void;
  onResetPose?: () => void;
  audioLevel?: number;
  config?: AvatarAppearanceConfig;
  onInterrupt?: () => void;
  onTapAvatar?: () => void;
  onInspectionComplete?: (report: GlbInspectionReport) => void;
  onOpenCustomize?: () => void;
  cameraPreset?: CameraPreset;
  onChangeCameraPreset?: (preset: CameraPreset) => void;
  resetCameraNonce?: number;
  isExpressionsOpen?: boolean;
  onSetExpressionsOpen?: (open: boolean) => void;
  roomEnvironment?: RoomEnvironmentId;
  roomLightingMood?: RoomLightingMood;
  /** Measured pixel heights of floating top/bottom UI chrome so the avatar centers in the usable visible area. */
  stageInsets?: StageViewportInsets;
  /** When true, enables interactive OrbitControls (drag/zoom). Disabled on normal Home companion view so the avatar stays anchored in the room. */
  interactiveCamera?: boolean;
  className?: string;
}

// WebGL availability & software WebGL detector so rendering degrades and paces cleanly
const probeWebGLCapabilities = (): { supported: boolean; isSoftware: boolean } => {
  if (typeof document === 'undefined') return { supported: true, isSoftware: false };
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return { supported: false, isSoftware: true };
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return {
      supported: true,
      isSoftware: /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu),
    };
  } catch {
    return { supported: false, isSoftware: true };
  }
};

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

class AvatarErrorBoundary extends Component<
  { children: React.ReactNode; onError: (msg: string) => void },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false, errorMessage: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, errorMessage: error?.message || '3D rendering error' };
  }

  componentDidCatch(error: Error) {
    this.props.onError(error?.message || 'Failed to render 3D avatar');
  }

  render() {
    if (this.state.hasError) {
      return null;
    }
    return this.props.children;
  }
}

// Reactive detector for Tailwind 'dark' class on <html> so 3D exposure & VRoid materials match the room theme
const useIsDarkTheme = (): boolean => {
  const [isDark, setIsDark] = useState<boolean>(() => {
    if (typeof document === 'undefined') return true;
    return document.documentElement.classList.contains('dark');
  });

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    const sync = () => setIsDark(root.classList.contains('dark'));
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(root, { attributes: true, attributeFilter: ['class'] });
    return () => observer.disconnect();
  }, []);

  return isDark;
};

type VroidMaterialKind =
  | 'face-skin'
  | 'eye-white'
  | 'eye-overlay'
  | 'eye-highlight'
  | 'hair'
  | 'top-light'
  | 'dark-cloth';

const classifyVroidMaterial = (name: string): VroidMaterialKind => {
  if (/EyeHighlight/i.test(name)) return 'eye-highlight';
  if (/EyeIris|FaceBrow|FaceEyeline/i.test(name)) return 'eye-overlay';
  if (/EyeWhite/i.test(name)) return 'eye-white';
  if (/FaceMouth|Face_00_SKIN|Body_00_SKIN|_SKIN|_Face/i.test(name)) return 'face-skin';
  if (/Hair/i.test(name)) return 'hair';
  if (/Bottoms|Shoes/i.test(name)) return 'dark-cloth';
  return 'top-light';
};

type MaterialSlot = 'top' | 'bottom' | 'shoes' | 'hair' | null;

const classifyMaterialSlot = (name: string): MaterialSlot => {
  if (/Tops|Shirt|Hoodie|Jacket|Sweater|Dress|Coat/i.test(name)) return 'top';
  if (/Bottoms|Pants|Skirt|Shorts/i.test(name)) return 'bottom';
  if (/Shoes|Boots|Footwear/i.test(name)) return 'shoes';
  if (/Hair/i.test(name)) return 'hair';
  return null;
};

interface MaterialToneTarget {
  color: THREE.Color;
  emissive?: THREE.Color;
  emissiveIntensity?: number;
  roughness?: number;
  envMapIntensity?: number;
}

const _tintScratch = new THREE.Color();
const _bounceScratch = new THREE.Color();
const _targetColorScratch = new THREE.Color();

const computeVroidMaterialTarget = (
  kind: VroidMaterialKind,
  isDark: boolean,
  tuning: CharacterMaterialTuning,
  envProfile: EnvironmentProfile,
  slot?: MaterialSlot,
  outfitTints?: CharacterOutfitConfig
): MaterialToneTarget => {
  const mr = envProfile.materialResponse;
  const targetColor = new THREE.Color();

  let emissive: THREE.Color | undefined;
  let emissiveIntensity: number | undefined;
  let roughness: number | undefined;
  let envMapIntensity: number | undefined;

  switch (kind) {
    case 'face-skin':
      targetColor.set(isDark ? tuning.skinDark : tuning.skinLight);
      _bounceScratch.set(mr.skinBounceTint);
      targetColor.multiply(_bounceScratch);
      emissive = new THREE.Color(mr.skinEmissiveColor);
      emissiveIntensity = mr.skinEmissiveScale;
      roughness = 0.94;
      envMapIntensity = Math.min(0.14, mr.clothEnvIntensity * 0.72);
      break;
    case 'eye-white':
      targetColor.set(isDark ? '#b2a8a2' : '#ccc2ba');
      _bounceScratch.set(mr.skinBounceTint);
      targetColor.multiply(_bounceScratch);
      emissive = new THREE.Color(mr.skinEmissiveColor);
      emissiveIntensity = mr.eyeWhiteEmissiveScale;
      roughness = 0.88;
      envMapIntensity = 0.08;
      break;
    case 'hair':
      targetColor.set(isDark ? tuning.hairDark : tuning.hairLight);
      emissive = new THREE.Color(tuning.hairEmissive);
      emissiveIntensity = envProfile.category === 'night' ? 0.06 : isDark ? 0.1 : 0.07;
      roughness = mr.hairRoughness;
      envMapIntensity = mr.hairEnvIntensity;
      break;
    case 'dark-cloth':
      targetColor.set(isDark ? tuning.darkClothDark : tuning.darkClothLight);
      emissive = new THREE.Color('#1f1a1c');
      emissiveIntensity = envProfile.category === 'night' ? 0.05 : isDark ? 0.08 : 0.05;
      roughness = slot === 'shoes' ? mr.shoesRoughness : mr.clothRoughness;
      envMapIntensity = slot === 'shoes' ? mr.shoesEnvIntensity : mr.clothEnvIntensity;
      break;
    case 'eye-highlight':
      targetColor.set(mr.eyeHighlightTint);
      break;
    case 'eye-overlay':
      targetColor.set(mr.eyeOverlayTint);
      break;
    case 'top-light':
    default:
      targetColor.set(isDark ? tuning.topDark : tuning.topLight);
      emissive = new THREE.Color('#2a211d');
      emissiveIntensity = envProfile.category === 'night' ? 0.04 : isDark ? 0.08 : 0.05;
      roughness = mr.clothRoughness;
      envMapIntensity = mr.clothEnvIntensity;
      break;
  }

  // Apply non-destructive per-character outfit/hair tint on real GLB clothing slots
  if (outfitTints && slot) {
    const tintHex =
      slot === 'top'
        ? outfitTints.topTint
        : slot === 'bottom'
        ? outfitTints.bottomTint
        : slot === 'shoes'
        ? outfitTints.shoesTint
        : slot === 'hair'
        ? outfitTints.hairTint
        : undefined;
    if (tintHex) {
      _tintScratch.set(tintHex);
      targetColor.multiply(_tintScratch);
    }
  }

  return {
    color: targetColor,
    emissive,
    emissiveIntensity,
    roughness,
    envMapIntensity,
  };
};

const applyMaterialTargetImmediate = (mat: THREE.Material, target: MaterialToneTarget) => {
  if (mat instanceof THREE.MeshStandardMaterial) {
    mat.color.copy(target.color);
    if (target.emissive) mat.emissive.copy(target.emissive);
    if (target.emissiveIntensity !== undefined) mat.emissiveIntensity = target.emissiveIntensity;
    if (target.roughness !== undefined) mat.roughness = target.roughness;
    if (target.envMapIntensity !== undefined) mat.envMapIntensity = target.envMapIntensity;
  } else if (mat instanceof THREE.MeshBasicMaterial) {
    mat.color.copy(target.color);
  }
};

const stepMaterialTargetDamped = (
  mat: THREE.Material,
  target: MaterialToneTarget,
  alpha: number,
  dt: number,
  lambda: number
): number => {
  let maxErr = 0;
  const colorErr = (curr: THREE.Color, dst: THREE.Color) =>
    Math.abs(curr.r - dst.r) + Math.abs(curr.g - dst.g) + Math.abs(curr.b - dst.b);

  if (mat instanceof THREE.MeshStandardMaterial) {
    maxErr = Math.max(maxErr, colorErr(mat.color, target.color));
    mat.color.lerp(target.color, alpha);
    if (target.emissive) {
      maxErr = Math.max(maxErr, colorErr(mat.emissive, target.emissive));
      mat.emissive.lerp(target.emissive, alpha);
    }
    if (target.emissiveIntensity !== undefined) {
      maxErr = Math.max(maxErr, Math.abs(mat.emissiveIntensity - target.emissiveIntensity));
      mat.emissiveIntensity = THREE.MathUtils.damp(
        mat.emissiveIntensity,
        target.emissiveIntensity,
        lambda,
        dt
      );
    }
    if (target.roughness !== undefined) {
      maxErr = Math.max(maxErr, Math.abs(mat.roughness - target.roughness));
      mat.roughness = THREE.MathUtils.damp(mat.roughness, target.roughness, lambda, dt);
    }
    if (target.envMapIntensity !== undefined) {
      maxErr = Math.max(maxErr, Math.abs(mat.envMapIntensity - target.envMapIntensity));
      mat.envMapIntensity = THREE.MathUtils.damp(
        mat.envMapIntensity,
        target.envMapIntensity,
        lambda,
        dt
      );
    }
  } else if (mat instanceof THREE.MeshBasicMaterial) {
    _targetColorScratch.copy(target.color);
    maxErr = Math.max(maxErr, colorErr(mat.color, _targetColorScratch));
    mat.color.lerp(_targetColorScratch, alpha);
  }

  return maxErr;
};

// Single-flight bounded in-memory cache so each GLB is fetched once with automatic retry
// and older unused character blobs are evicted safely without touching the active model.
const MAX_CACHED_GLBS = 2;
const glbBlobUrlCache = new Map<string, string>();
const glbInFlightPromises = new Map<string, Promise<string>>();

const clearGlbBlobCache = (modelUrl: string): void => {
  glbInFlightPromises.delete(modelUrl);
  const existing = glbBlobUrlCache.get(modelUrl);
  if (existing) {
    glbBlobUrlCache.delete(modelUrl);
    if (existing.startsWith('blob:')) {
      try {
        useGLTF.clear(existing);
        URL.revokeObjectURL(existing);
      } catch {
        // ignore revoke errors
      }
    }
  }
};

const pruneGlbBlobCache = (activeUrl: string): void => {
  if (glbBlobUrlCache.size <= MAX_CACHED_GLBS) return;
  for (const key of Array.from(glbBlobUrlCache.keys())) {
    if (glbBlobUrlCache.size <= MAX_CACHED_GLBS) break;
    if (key === activeUrl) continue;
    clearGlbBlobCache(key);
  }
};

const fetchGlbBlobUrlWithRetry = async (modelUrl: string): Promise<string> => {
  const cached = glbBlobUrlCache.get(modelUrl);
  if (cached) return cached;

  const existingPromise = glbInFlightPromises.get(modelUrl);
  if (existingPromise) return existingPromise;

  const loadPromise = (async () => {
    const maxAttempts = 3;
    const retryDelaysMs = [350, 900];
    let lastError: unknown = null;

    for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
      try {
        const res = await fetch(modelUrl, {
          method: 'GET',
          credentials: 'same-origin',
        });
        const contentType = res.headers.get('content-type') || '';

        // Fail fast on deterministic client errors / HTML SPA fallback
        if (res.status === 404 || contentType.includes('text/html')) {
          throw Object.assign(new Error(`3D GLB not found at ${modelUrl}.`), {
            nonRetryable: true,
            isMissing: true,
          });
        }
        if (!res.ok) {
          const err = new Error(`Failed to fetch ${modelUrl} (HTTP ${res.status}).`);
          if (res.status >= 400 && res.status < 500) {
            throw Object.assign(err, { nonRetryable: true });
          }
          throw err;
        }

        const buffer = await res.arrayBuffer();
        if (buffer.byteLength < 12) {
          throw Object.assign(
            new Error(`File at ${modelUrl} is empty or truncated.`),
            { nonRetryable: true }
          );
        }
        const magicBytes = new Uint8Array(buffer, 0, 4);
        const magic = String.fromCharCode(...magicBytes);
        if (magic !== 'glTF') {
          throw Object.assign(
            new Error(`File at ${modelUrl} is not a valid binary .glb asset.`),
            { nonRetryable: true }
          );
        }

        const blob = new Blob([buffer], { type: 'model/gltf-binary' });
        const blobUrl = URL.createObjectURL(blob);
        glbBlobUrlCache.set(modelUrl, blobUrl);
        return blobUrl;
      } catch (err) {
        lastError = err;
        const typedErr = err as { nonRetryable?: boolean };
        if (typedErr?.nonRetryable) {
          throw err;
        }
        if (attempt < maxAttempts - 1) {
          const delay = retryDelaysMs[attempt] ?? 900;
          await new Promise<void>((resolve) => {
            window.setTimeout(resolve, delay);
          });
        }
      }
    }

    throw lastError instanceof Error
      ? lastError
      : new Error(`Unable to fetch ${modelUrl}`);
  })();

  glbInFlightPromises.set(modelUrl, loadPromise);
  try {
    return await loadPromise;
  } finally {
    glbInFlightPromises.delete(modelUrl);
  }
};

// Lighting & procedural PMREM IBL are coordinated centrally by EnvironmentLightingRig.

export interface CameraFramingBounds {
  targetY: number;
  cameraYOffset: number;
  halfW: number;
  halfH: number;
  halfD: number;
  fov: number;
}

export type CameraPresetBoundsMap = Record<CameraPreset, CameraFramingBounds>;

const DEFAULT_CAMERA_PRESETS: CameraPresetBoundsMap = {
  'close-up': {
    targetY: 0.707,
    cameraYOffset: 0.015,
    halfW: 0.27,
    halfH: 0.366,
    halfD: 0.18,
    fov: 28,
  },
  'upper-body': {
    targetY: 0.56,
    cameraYOffset: 0.02,
    halfW: 0.45,
    halfH: 0.48,
    halfD: 0.22,
    fov: 32,
  },
  'full-body': {
    targetY: 0,
    cameraYOffset: 0.02,
    halfW: 0.5,
    halfH: 1.0,
    halfD: 0.23,
    fov: 35,
  },
};

interface GlbModelSceneProps {
  modelUrl: string;
  loadUrl: string;
  characterConfig: AvatarCharacterConfig;
  motionSettings: CharacterMotionSettings;
  state: AvatarState;
  unifiedState?: UnifiedAnimationState;
  emotion: AvatarEmotion;
  emotionIntensity: number;
  expressionsEnabled: boolean;
  audioLevel: number;
  activeGesture: AvatarGesture;
  gestureNonce: number;
  speechPlan?: SpeechGesturePlan | null;
  headActionNonce: number;
  presentationMode: BodyPresentationMode;
  rigRuntimeRef: React.MutableRefObject<RigAnimationRuntime>;
  prefersReducedMotion: boolean;
  isDarkTheme: boolean;
  environmentProfile: EnvironmentProfile;
  outfitTints?: CharacterOutfitConfig;
  onInspected: (report: GlbInspectionReport) => void;
  onPresetsReady: (presets: CameraPresetBoundsMap) => void;
  onArmGestureStateChange?: (gesture: ArmGestureName) => void;
}

const GlbModelScene: React.FC<GlbModelSceneProps> = React.memo(({
  modelUrl,
  loadUrl,
  characterConfig,
  motionSettings,
  state,
  unifiedState,
  emotion,
  emotionIntensity,
  expressionsEnabled,
  audioLevel,
  activeGesture,
  gestureNonce,
  speechPlan = null,
  headActionNonce,
  presentationMode,
  rigRuntimeRef,
  prefersReducedMotion,
  isDarkTheme,
  environmentProfile,
  outfitTints,
  onInspected,
  onPresetsReady,
  onArmGestureStateChange,
}) => {
  const gltf = useGLTF(loadUrl, false, false);
  const { invalidate } = useThree();
  const mixerRef = useRef<THREE.AnimationMixer | null>(null);
  const clipActionsRef = useRef<{
    idle: THREE.AnimationAction | null;
    greeting: THREE.AnimationAction | null;
    goodbye: THREE.AnimationAction | null;
  }>({ idle: null, greeting: null, goodbye: null });
  const prevStateRef = useRef<AvatarState>(state);
  const lastHandledGestureNonceRef = useRef<number>(gestureNonce);
  const prevActiveGesturePropRef = useRef<AvatarGesture>(activeGesture);
  const lastReportedArmGestureRef = useRef<ArmGestureName>('none');
  const speechRunnerRef = useRef(createSpeechGestureRunner());
  const speechArmControlledRef = useRef(false);

  // Measure actual GLB bounding box, inspect bones/clips/morphs, and calibrate framing presets
  const modelMetrics = useMemo(() => {
    const sceneRoot = gltf.scene;
    sceneRoot.position.set(0, 0, 0);
    sceneRoot.rotation.set(0, 0, 0);
    sceneRoot.scale.set(1, 1, 1);
    sceneRoot.updateMatrixWorld(true);

    const meshes: string[] = [];
    const materialsSet = new Set<string>();
    const bonesSet = new Set<string>();

    const tunedVroidMaterials: Array<{
      mat: THREE.Material;
      kind: VroidMaterialKind;
      slot: MaterialSlot;
    }> = [];

    sceneRoot.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        meshes.push(mesh.name || 'UnnamedMesh');
        mesh.castShadow = true;
        mesh.receiveShadow = true;

        if ((mesh as THREE.SkinnedMesh).isSkinnedMesh) {
          const skinned = mesh as THREE.SkinnedMesh;
          skinned.skeleton?.bones.forEach((b) => {
            if (b.name) bonesSet.add(b.name);
          });
          skinned.skeleton?.update();
          skinned.computeBoundingBox();
          skinned.computeBoundingSphere();
          // Quantized GLB vertex coordinates sit in local [-1, 1] before skinning; prevent false culling
          skinned.frustumCulled = false;
        }

        const mats: THREE.Material[] = Array.isArray(mesh.material)
          ? mesh.material
          : [mesh.material];
        const isArrayMat = Array.isArray(mesh.material);
        let hasAlphaBlend = false;
        const replacedMats: THREE.Material[] = mats.map((mat: THREE.Material) => {
          if (!mat) return mat;
          materialsSet.add(mat.name || mat.type);
          if (mat.transparent && !(mat.alphaTest > 0)) {
            hasAlphaBlend = true;
          }

          // Upgrade VRoid KHR_materials_unlit MeshBasicMaterials once so the model responds softly to room lighting
          // instead of glowing at full flat unlit brightness.
          const existingKind = mat.userData?.__atmiyaVroidKind as VroidMaterialKind | undefined;
          if (existingKind) {
            const existingSlot =
              (mat.userData?.__atmiyaMaterialSlot as MaterialSlot | undefined) ??
              classifyMaterialSlot(mat.name || mesh.name || '');
            tunedVroidMaterials.push({ mat, kind: existingKind, slot: existingSlot });
            return mat;
          }

          const isVroidUnlit =
            mat instanceof THREE.MeshBasicMaterial &&
            (/^(N00_|F00_|M00_)|EyeIris|EyeHighlight|EyeWhite|FaceBrow|FaceEyeline|FaceMouth|Face_00|Body_00|Tops_0|Bottoms_0|Shoes_0|Hair_0/i.test(
              mat.name || ''
            ) ||
              /Face|Eye|Body|Tops|Bottoms|Shoes|HAIR/i.test(mesh.name || ''));

          if (isVroidUnlit) {
            const kind = classifyVroidMaterial(mat.name || mesh.name || '');
            const slot = classifyMaterialSlot(mat.name || mesh.name || '');
            let nextMat: THREE.Material = mat;

            if (kind !== 'eye-overlay' && kind !== 'eye-highlight') {
              const std = new THREE.MeshStandardMaterial({
                name: mat.name,
                map: mat.map ?? null,
                emissiveMap:
                  kind === 'face-skin' || kind === 'eye-white' ? (mat.map ?? null) : null,
                roughness: kind === 'hair' ? 0.85 : kind === 'face-skin' ? 0.96 : 0.94,
                metalness: 0.0,
                transparent: mat.transparent,
                opacity: mat.opacity,
                alphaTest: mat.alphaTest,
                side: mat.side,
                depthWrite: mat.depthWrite,
                depthTest: mat.depthTest,
              });
              std.userData = {
                ...mat.userData,
                __atmiyaVroidKind: kind,
                __atmiyaMaterialSlot: slot,
              };
              nextMat = std;
            } else {
              mat.userData = {
                ...mat.userData,
                __atmiyaVroidKind: kind,
                __atmiyaMaterialSlot: slot,
              };
            }
            tunedVroidMaterials.push({ mat: nextMat, kind, slot });
            return nextMat;
          }

          if ('envMapIntensity' in mat) {
            (mat as THREE.MeshStandardMaterial).envMapIntensity = 0.42;
          }
          return mat;
        });

        mesh.material = isArrayMat ? replacedMats : replacedMats[0];
        if (hasAlphaBlend) {
          mesh.castShadow = false;
        }
      }
    });

    const rig = inspectGlbRig(sceneRoot);
    restoreRigBindPose(rig);
    sceneRoot.updateMatrixWorld(true);

    // Compute raw bounding box over the actual skinned character geometry in canonical bind pose
    const rawBox = new THREE.Box3().setFromObject(sceneRoot);
    const rawSize = new THREE.Vector3();
    const rawCenter = new THREE.Vector3();
    if (rawBox.isEmpty()) {
      rawSize.set(1.0, 1.75, 0.4);
      rawCenter.set(0, 0.875, 0);
      rawBox.setFromCenterAndSize(rawCenter, rawSize);
    } else {
      rawBox.getSize(rawSize);
      rawBox.getCenter(rawCenter);
    }

    const maxDim = Math.max(rawSize.x, rawSize.y, rawSize.z, 0.001);
    const normScale = 2.0 / maxDim;
    const normHeight = rawSize.y * normScale;

    // Anchor normalized feet strictly on WORLD_FLOOR_Y (-1.0) while keeping X/Z centered on origin
    // so every avatar stays grounded on the exact same floor plane across environment switches.
    const offsetX = -rawCenter.x * normScale;
    const offsetY = -rawBox.min.y * normScale + WORLD_FLOOR_Y;
    const offsetZ = -rawCenter.z * normScale;

    const toNormY = (bone: THREE.Object3D | null): number | null => {
      if (!bone) return null;
      const wp = new THREE.Vector3();
      bone.getWorldPosition(wp);
      return wp.y * normScale + offsetY;
    };

    const hairTopY = rawBox.max.y * normScale + offsetY;
    const headTopBoneY = toNormY(rig.bones.headTop);
    const headBoneY = toNormY(rig.bones.head);
    const neckBoneY = toNormY(rig.bones.neck);
    const spine2Y = toNormY(rig.bones.spine2 ?? rig.bones.spine1 ?? rig.bones.spine);
    const hipsY = toNormY(rig.bones.hips);

    let shoulderHalfW: number | null = null;
    if (rig.bones.leftArm && rig.bones.rightArm) {
      const lPos = new THREE.Vector3();
      const rPos = new THREE.Vector3();
      rig.bones.leftArm.getWorldPosition(lPos);
      rig.bones.rightArm.getWorldPosition(rPos);
      shoulderHalfW = (lPos.distanceTo(rPos) * normScale) / 2 * 1.65;
    }

    const spine1Y = toNormY(rig.bones.spine1 ?? rig.bones.spine);

    const portraitTopY = Math.max(hairTopY, headTopBoneY ?? hairTopY) + 0.05;
    const closeBottomY =
      spine1Y !== null
        ? spine1Y - 0.15
        : spine2Y !== null
        ? spine2Y - 0.28
        : neckBoneY !== null
        ? neckBoneY - 0.40
        : headBoneY !== null
        ? headBoneY - 0.51
        : normHeight * 0.12;

    const upperTopY = Math.max(hairTopY, headTopBoneY ?? hairTopY) + 0.065;
    const upperBottomY = hipsY !== null ? hipsY - 0.06 : normHeight * 0.05;

    const feetY = WORLD_FLOOR_Y;
    const headTopY = feetY + normHeight;
    const fullCenterY = (feetY + headTopY) / 2;
    const fullHalfH = normHeight / 2;
    const relaxedFullHalfW =
      shoulderHalfW !== null
        ? Math.max(shoulderHalfW * 1.35, 0.42)
        : Math.min((rawSize.x * normScale) / 2, 0.48);

    const presets: CameraPresetBoundsMap = {
      'close-up': {
        targetY:
          (portraitTopY + closeBottomY) / 2 + characterConfig.cameraFraming.closeUpTargetYOffset,
        cameraYOffset: 0.015,
        halfW: shoulderHalfW !== null ? Math.max(shoulderHalfW * 0.88, 0.26) : 0.26,
        halfH: Math.max((portraitTopY - closeBottomY) / 2, 0.36),
        halfD: 0.18,
        fov: 28,
      },
      'upper-body': {
        targetY:
          (upperTopY + upperBottomY) / 2 + characterConfig.cameraFraming.upperBodyTargetYOffset,
        cameraYOffset: 0.02,
        halfW: shoulderHalfW !== null ? Math.max(shoulderHalfW * 1.9, 0.44) : 0.45,
        halfH: Math.max((upperTopY - upperBottomY) / 2, 0.38),
        halfD: 0.22,
        fov: 32,
      },
      'full-body': {
        // Exact bounding-box center & half-height; CameraRig fits closely into the resting chrome band
        // so both head and shoes stay prominently grounded on the floor plane across desktop & mobile.
        targetY: fullCenterY,
        cameraYOffset: normHeight * 0.04,
        halfW: relaxedFullHalfW,
        halfH: fullHalfH * Math.max(characterConfig.cameraFraming.fullBodyPadding / 1.06, 1.0),
        halfD: (rawSize.z * normScale) / 2,
        fov: 35,
      },
    };

    const clips = gltf.animations || [];
    const clipRoles = findAnimationClipsByRole(clips);
    const idleClip = clipRoles.idle;

    const report: GlbInspectionReport = {
      modelUrl,
      meshes,
      materials: Array.from(materialsSet),
      bones: Array.from(bonesSet),
      animations: clips.map((c) => ({ name: c.name || 'UnnamedClip', duration: c.duration })),
      morphTargets: Array.from(rig.availableMorphKeys),
      verifiedCoreMorphs: rig.verifiedCoreMorphs,
      verifiedSkeleton: rig.verifiedSkeleton,
      verifiedArmHand: rig.verifiedArmHand,
      verifiedFullBody: rig.verifiedFullBody,
      skeletonLimitations: rig.skeletonLimitations,
      activeIdleClip: idleClip ? idleClip.name || 'Clip[0]' : null,
      hasGreetingClip: Boolean(clipRoles.greeting),
      hasGoodbyeClip: Boolean(clipRoles.goodbye),
      usingProceduralWaveFallback: !clipRoles.greeting && rig.capabilities.hasArmBones,
      activeSpeechMorphs: rig.activeSpeechMorphs,
      activeVisemeMorphs: rig.activeVisemeMorphs,
      activeBlinkMorphs: rig.activeBlinkMorphs,
      hasFacialControls: rig.capabilities.hasSpeechMorphs || rig.capabilities.hasExpressionMorphs,
      capabilities: rig.capabilities,
      supportedExpressions: rig.supportedExpressions,
      boundingSize: [
        Number(rawSize.x.toFixed(3)),
        Number(rawSize.y.toFixed(3)),
        Number(rawSize.z.toFixed(3)),
      ],
    };

    return {
      normScale: normScale * characterConfig.transform.scale,
      offset: [
        offsetX + characterConfig.transform.position[0],
        offsetY + characterConfig.transform.position[1],
        offsetZ + characterConfig.transform.position[2],
      ] as [number, number, number],
      rotation: characterConfig.transform.rotation,
      presets,
      rig,
      clipRoles,
      idleClip,
      report,
      tunedVroidMaterials,
    };
  }, [gltf, modelUrl, characterConfig]);

  // Compute reversible environment-aware material targets and smoothly transition on environment changes
  const materialTargets = useMemo(
    () =>
      modelMetrics.tunedVroidMaterials.map((entry) => ({
        mat: entry.mat,
        target: computeVroidMaterialTarget(
          entry.kind,
          isDarkTheme,
          characterConfig.materialTuning,
          environmentProfile,
          entry.slot,
          outfitTints
        ),
      })),
    [
      modelMetrics.tunedVroidMaterials,
      isDarkTheme,
      characterConfig.materialTuning,
      environmentProfile,
      outfitTints,
    ]
  );
  const materialSettledRef = useRef(false);
  const hasAppliedMaterialsRef = useRef(false);

  useLayoutEffect(() => {
    if (!hasAppliedMaterialsRef.current || prefersReducedMotion) {
      hasAppliedMaterialsRef.current = true;
      materialSettledRef.current = true;
      for (const item of materialTargets) {
        applyMaterialTargetImmediate(item.mat, item.target);
      }
      invalidate();
      return;
    }
    materialSettledRef.current = false;
    invalidate();
  }, [materialTargets, prefersReducedMotion, invalidate]);

  useLayoutEffect(() => {
    applyStaticRelaxedArmPose(modelMetrics.rig);
    if (rigRuntimeRef.current.armDeltaQuats.size === 0 && rigRuntimeRef.current.armGesture === 'none') {
      updateArmHandRig({
        rig: modelMetrics.rig,
        runtime: rigRuntimeRef.current,
        prefersReducedMotion,
        postureMode: 'standing',
        state: 'idle',
        elapsed: 0,
        delta: 10,
      });
    }
    invalidate();
    // Only snap baseline on mount / model rig change; state transitions are smoothed inside useFrame.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modelMetrics.rig, rigRuntimeRef, invalidate]);

  useEffect(() => {
    if (import.meta.env.DEV) {
      console.debug('[Ātmiya Rig Inspection]', {
        modelUrl: modelMetrics.report.modelUrl,
        clipsCount: modelMetrics.report.animations.length,
        hasGreetingClip: modelMetrics.report.hasGreetingClip,
        usingProceduralWaveFallback: modelMetrics.report.usingProceduralWaveFallback,
        closeUp: modelMetrics.presets['close-up'],
        torso: modelMetrics.rig.verifiedFullBody.torsoChain,
        limitations: modelMetrics.rig.verifiedFullBody.limitations,
      });
    }
    onInspected(modelMetrics.report);
    onPresetsReady(modelMetrics.presets);
  }, [modelMetrics, onInspected, onPresetsReady]);

  // Setup AnimationMixer ONLY if actual clips exist in the GLB
  useEffect(() => {
    const sceneRoot = gltf.scene;
    const { idle, greeting, goodbye } = modelMetrics.clipRoles;
    if (!idle && !greeting && !goodbye) {
      mixerRef.current = null;
      clipActionsRef.current = { idle: null, greeting: null, goodbye: null };
      return;
    }

    const mixer = new THREE.AnimationMixer(sceneRoot);
    const idleAction = idle ? mixer.clipAction(idle) : null;
    const greetingAction = greeting ? mixer.clipAction(greeting) : null;
    const goodbyeAction = goodbye ? mixer.clipAction(goodbye) : null;

    if (idleAction) {
      idleAction.setEffectiveTimeScale(0.85);
      idleAction.play();
    }
    if (greetingAction) {
      greetingAction.setLoop(THREE.LoopOnce, 1);
      greetingAction.clampWhenFinished = false;
    }
    if (goodbyeAction) {
      goodbyeAction.setLoop(THREE.LoopOnce, 1);
      goodbyeAction.clampWhenFinished = false;
    }

    mixerRef.current = mixer;
    clipActionsRef.current = {
      idle: idleAction,
      greeting: greetingAction,
      goodbye: goodbyeAction,
    };

    return () => {
      idleAction?.stop();
      greetingAction?.stop();
      goodbyeAction?.stop();
      mixer.stopAllAction();
      mixer.uncacheRoot(sceneRoot);
      mixerRef.current = null;
      clipActionsRef.current = { idle: null, greeting: null, goodbye: null };
    };
  }, [gltf.scene, modelMetrics.clipRoles]);

  useEffect(() => {
    if (clipActionsRef.current.idle) {
      clipActionsRef.current.idle.setEffectiveTimeScale(0.85 * motionSettings.animationSpeed);
    }
  }, [motionSettings.animationSpeed]);

  // Trigger GLB wave clip (if present) or Phase 2/3 procedural nod/wave seamlessly
  useEffect(() => {
    const prevProp = prevActiveGesturePropRef.current;
    prevActiveGesturePropRef.current = activeGesture;

    if (prevProp === 'wave' && activeGesture === 'none' && rigRuntimeRef.current.armGesture === 'wave') {
      cancelArmGesture(rigRuntimeRef.current);
      lastReportedArmGestureRef.current = 'none';
      onArmGestureStateChange?.('none');
      invalidate();
    }

    if (gestureNonce === lastHandledGestureNonceRef.current) return;
    lastHandledGestureNonceRef.current = gestureNonce;
    if (activeGesture === 'nod') {
      triggerHeadNod(rigRuntimeRef.current, { intensity: 0.72, duration: 0.78 });
      invalidate();
    } else if (activeGesture === 'wave') {
      const clipToPlay =
        unifiedState === 'goodbye'
          ? clipActionsRef.current.goodbye
          : clipActionsRef.current.greeting;

      if (clipToPlay && mixerRef.current) {
        clipToPlay.reset().fadeIn(0.25).play();
        if (clipActionsRef.current.idle) {
          clipActionsRef.current.idle.crossFadeTo(clipToPlay, 0.25, false);
        }
        invalidate();
      } else {
        const preferredSide =
          modelMetrics.rig.verifiedArmHand.preferredWaveSide === 'left' ? 'left' : 'right';
        speechArmControlledRef.current = false;
        startArmGesture(rigRuntimeRef.current, 'wave', { side: preferredSide });
        lastReportedArmGestureRef.current = 'wave';
        onArmGestureStateChange?.('wave');
        invalidate();
      }
    }
  }, [
    activeGesture,
    gestureNonce,
    unifiedState,
    modelMetrics.rig.verifiedArmHand.preferredWaveSide,
    rigRuntimeRef,
    invalidate,
    onArmGestureStateChange,
  ]);

  // Wake demand frameloop whenever explicit head or arm test actions occur
  useEffect(() => {
    if (headActionNonce > 0) {
      invalidate();
    }
  }, [headActionNonce, invalidate]);

  // Immediately reset mouth/jaw targets on speech finish/cancel + single gentle nod on listening start + clean speech gesture settle
  useEffect(() => {
    const prevState = prevStateRef.current;
    prevStateRef.current = state;

    if (state === 'interrupted' || state === 'error') {
      resetSpeechMorphs(modelMetrics.rig);
      clearSpeechHeadTilt(rigRuntimeRef.current);
      if (speechArmControlledRef.current) {
        cancelArmGesture(rigRuntimeRef.current);
        speechArmControlledRef.current = false;
      }
      resetSpeechGestureRunner(speechRunnerRef.current);
      invalidate();
    } else if (prevState === 'speaking' && state !== 'speaking') {
      if (prefersReducedMotion) {
        resetSpeechMorphs(modelMetrics.rig);
      }
      clearSpeechHeadTilt(rigRuntimeRef.current);
      if (speechArmControlledRef.current) {
        cancelArmGesture(rigRuntimeRef.current);
        speechArmControlledRef.current = false;
      }
      resetSpeechGestureRunner(speechRunnerRef.current);
      invalidate();
    }

    if (prevState !== 'listening' && state === 'listening' && !prefersReducedMotion) {
      triggerHeadNod(rigRuntimeRef.current, { intensity: 0.45, duration: 0.65 });
      invalidate();
    }
  }, [state, prefersReducedMotion, modelMetrics.rig, rigRuntimeRef, invalidate]);

  // Reset speech tilt/runner immediately if speechPlan clears or changes session
  useEffect(() => {
    if (!speechPlan) {
      clearSpeechHeadTilt(rigRuntimeRef.current);
      if (speechArmControlledRef.current && state !== 'speaking') {
        cancelArmGesture(rigRuntimeRef.current);
        speechArmControlledRef.current = false;
      }
      resetSpeechGestureRunner(speechRunnerRef.current);
      invalidate();
    }
  }, [speechPlan, state, rigRuntimeRef, invalidate]);

  // Single coordinated per-frame loop: Phase 1 face + Phase 2 head/neck + Phase 3 arms/hands + Phase 4 torso/breathing/legs
  useFrame((frameState, rawDelta) => {
    const delta = Math.min(rawDelta, 0.1);
    const elapsed = frameState.clock.elapsedTime;

    if (mixerRef.current && !prefersReducedMotion) {
      mixerRef.current.update(delta * motionSettings.animationSpeed);
    }

    const lipSyncFrame = speechService.sampleLipSyncFrame();

    const isSpeakingNow = state === 'speaking' || unifiedState === 'speaking';
    const speechStep = stepSpeechGesturePlan({
      runner: speechRunnerRef.current,
      plan: speechPlan,
      delta,
      isSpeaking: isSpeakingNow,
      isVoiced: lipSyncFrame.isActive ? lipSyncFrame.isVoiced : isSpeakingNow,
      speechPausedSec: rigRuntimeRef.current.speechPausedSec,
      activeGesture,
      runtimeArmGesture: rigRuntimeRef.current.armGesture,
      prefersReducedMotion,
    });

    if (speechStep.clearTilt) {
      clearSpeechHeadTilt(rigRuntimeRef.current);
    }

    if (speechStep.cue) {
      const cue = speechStep.cue;
      if (cue.kind === 'arm' && cue.armGesture) {
        const preferredSide =
          cue.side ??
          (modelMetrics.rig.verifiedArmHand.preferredWaveSide === 'left' ? 'left' : 'right');
        startArmGesture(rigRuntimeRef.current, cue.armGesture, {
          side: preferredSide,
          duration: cue.durationSec,
        });
        speechArmControlledRef.current = true;
      } else if (cue.kind === 'nod') {
        triggerHeadNod(rigRuntimeRef.current, {
          intensity: cue.intensity ?? 0.56,
          duration: cue.durationSec,
        });
      } else if (cue.kind === 'tilt' && cue.headPose) {
        setSpeechHeadTilt(rigRuntimeRef.current, cue.headPose, cue.intensity ?? 0.48);
      }
    }

    const exprStatus = updateExpressionRig({
      rig: modelMetrics.rig,
      runtime: rigRuntimeRef.current,
      state,
      unifiedState,
      emotion,
      emotionIntensity,
      expressionsEnabled,
      audioLevel,
      lipSyncFrame,
      prefersReducedMotion,
      elapsed,
      delta,
    });

    const headStatus = updateHeadNeckRig({
      rig: modelMetrics.rig,
      runtime: rigRuntimeRef.current,
      state,
      unifiedState,
      lipSyncFrame,
      prefersReducedMotion,
      elapsed,
      delta,
    });

    const armStatus = updateArmHandRig({
      rig: modelMetrics.rig,
      runtime: rigRuntimeRef.current,
      prefersReducedMotion,
      postureMode: 'standing',
      state,
      unifiedState,
      elapsed,
      delta,
    });

    if (armStatus.activeGesture === 'none') {
      speechArmControlledRef.current = false;
    }

    const bodyStatus = updateFullBodyAndLowerRig({
      rig: modelMetrics.rig,
      runtime: rigRuntimeRef.current,
      state,
      unifiedState,
      presentationMode,
      postureMode: 'standing',
      prefersReducedMotion,
      elapsed,
      delta,
    });

    if (armStatus.activeGesture !== lastReportedArmGestureRef.current) {
      lastReportedArmGestureRef.current = armStatus.activeGesture;
      onArmGestureStateChange?.(armStatus.activeGesture);
    }

    let materialTransitioning = false;
    if (!materialSettledRef.current) {
      const matLambda = 6.5;
      const matAlpha = 1 - Math.exp(-matLambda * delta);
      let maxMatErr = 0;
      for (const item of materialTargets) {
        const err = stepMaterialTargetDamped(item.mat, item.target, matAlpha, delta, matLambda);
        if (err > maxMatErr) maxMatErr = err;
      }
      if (maxMatErr < 0.004) {
        materialSettledRef.current = true;
      } else {
        materialTransitioning = true;
      }
    }

    if (
      exprStatus.isAnimating ||
      headStatus.isAnimating ||
      armStatus.isAnimating ||
      bodyStatus.isAnimating ||
      materialTransitioning
    ) {
      frameState.invalidate();
    }
  });

  // Restore bind pose, clear morphs, and reset runtime/speech runner cleanly on unmount
  // (Keep shared useGLTF cache intact so rapid Home <-> Play transitions never dispose active meshes)
  useEffect(() => {
    const runtime = rigRuntimeRef.current;
    const speechRunner = speechRunnerRef.current;
    return () => {
      resetSpeechGestureRunner(speechRunner);
      speechArmControlledRef.current = false;
      resetAllAvatarPoses(runtime);
      runtime.armDeltaQuats.clear();
      runtime.bodyDeltaQuats.clear();
      runtime.hipsOffset.set(0, 0, 0);
      clearAllRigMorphs(modelMetrics.rig);
      restoreRigBindPose(modelMetrics.rig);
    };
  }, [modelMetrics.rig, rigRuntimeRef]);

  // Pivot user scale around the feet on WORLD_FLOOR_Y so scaling never floats or sinks the avatar
  const userScale = outfitTints?.scale ?? 1;
  return (
    <group
      name="atmiya-avatar-root"
      position={[0, WORLD_FLOOR_Y, 0]}
      scale={userScale}
      rotation={modelMetrics.rotation}
    >
      <group
        scale={modelMetrics.normScale}
        position={[
          modelMetrics.offset[0],
          modelMetrics.offset[1] - WORLD_FLOOR_Y,
          modelMetrics.offset[2],
        ]}
      >
        <primitive object={gltf.scene} />
      </group>
    </group>
  );
});

GlbModelScene.displayName = 'GlbModelScene';

const WebGLContextLifecycle: React.FC<{
  onContextLost: () => void;
  onContextRestored: () => void;
}> = ({ onContextLost, onContextRestored }) => {
  const { gl } = useThree();

  useEffect(() => {
    const canvasEl = gl.domElement;
    const handleLost = (ev: Event) => {
      ev.preventDefault();
      onContextLost();
    };
    const handleRestored = () => {
      onContextRestored();
    };

    canvasEl.addEventListener('webglcontextlost', handleLost);
    canvasEl.addEventListener('webglcontextrestored', handleRestored);
    return () => {
      canvasEl.removeEventListener('webglcontextlost', handleLost);
      canvasEl.removeEventListener('webglcontextrestored', handleRestored);
    };
  }, [gl, onContextLost, onContextRestored]);

  return null;
};

const DEFAULT_STAGE_INSETS: StageViewportInsets = { top: 0, bottom: 0 };

/**
 * Pure camera-fit helper shared by CameraRig and automated framing tests.
 * Fits the avatar bounds inside the usable pixel rectangle between floating top/bottom chrome
 * while preserving natural proportions and standing eye-level perspective.
 */
export function computeSafeZoneCameraFraming(params: {
  bounds: CameraFramingBounds;
  presetKey: CameraPreset;
  envComposition: EnvironmentProfile['camera'];
  viewportWidth: number;
  viewportHeight: number;
  insets?: StageViewportInsets;
  userScale?: number;
}): {
  targetY: number;
  cameraY: number;
  cameraZ: number;
  fov: number;
  usableHeightRatio: number;
  centerNdcY: number;
} {
  const {
    bounds,
    presetKey,
    envComposition,
    viewportWidth,
    viewportHeight,
    insets = DEFAULT_STAGE_INSETS,
    userScale = 1,
  } = params;

  const safeW = Math.max(viewportWidth, 1);
  const safeH = Math.max(viewportHeight, 1);
  const aspect = safeW / safeH;

  // Clamp measured insets so degenerate tiny heights never invert or crush the usable band
  const maxTotalInset = safeH * 0.62;
  const rawTop = Math.max(0, insets.top);
  const rawBottom = Math.max(0, insets.bottom);
  const rawSum = rawTop + rawBottom;
  const insetScale = rawSum > maxTotalInset && rawSum > 0 ? maxTotalInset / rawSum : 1;
  const topPx = rawTop * insetScale;
  const bottomPx = rawBottom * insetScale;

  const usableH = Math.max(safeH - topPx - bottomPx, safeH * 0.38);
  const usableHeightRatio = usableH / safeH;

  const effectiveFov = Math.min(48, Math.max(22, bounds.fov + envComposition.fovOffset));
  const tanHalfV = Math.tan(THREE.MathUtils.degToRad(effectiveFov / 2));
  const tanHalfH = tanHalfV * Math.max(aspect, 0.25);

  if (presetKey === 'full-body') {
    // Full-body grounding: anchor feet close to the resting floor line right above bottom controls,
    // keep crisp headroom under the top header, and avoid pushing the camera back by full hair depth
    // (which made the desktop avatar look tiny and hovering above room furniture).
    const topReserve = Math.min(18, usableH * 0.03);
    const bottomReserve = Math.min(4, usableH * 0.008);
    const bandTop = topPx + topReserve;
    const bandBottom = Math.max(bandTop + safeH * 0.32, safeH - bottomPx - bottomReserve);
    const bandH = bandBottom - bandTop;
    const bandCenterY = (bandTop + bandBottom) / 2;
    const centerNdcY = 1 - (2 * bandCenterY) / safeH;
    const floorNdcY = 1 - (2 * bandBottom) / safeH;

    const scaleBoost = Math.max(userScale, 1.0);
    // Keep room composition multiplier subtle so full-body never shrinks into a distant figure
    const roomScale = Math.min(Math.max(envComposition.distanceScale, 0.98), 1.04);
    const effectiveScale = roomScale * scaleBoost;
    const scaledHalfH = bounds.halfH * scaleBoost;
    const feetY = bounds.targetY - bounds.halfH;
    const scaledCenterY = feetY + scaledHalfH;
    const depthAllowance = bounds.halfD * 0.28;

    const distV = (bounds.halfH * effectiveScale * (safeH / Math.max(bandH, 1))) / Math.max(tanHalfV, 0.001);
    const distH = (bounds.halfW * 1.04 * effectiveScale) / Math.max(tanHalfH, 0.001);
    const cameraZ = Math.max(distV, distH) + depthAllowance;

    const visibleHalfH = Math.max(cameraZ - depthAllowance, 0.1) * tanHalfV;
    // When narrow portrait viewports constrain by width, keep feet planted on the floor line instead of floating
    const targetY =
      distH > distV
        ? feetY - floorNdcY * visibleHalfH + envComposition.targetYOffset
        : scaledCenterY + envComposition.targetYOffset - centerNdcY * visibleHalfH;

    return {
      targetY,
      cameraY: targetY + bounds.cameraYOffset,
      cameraZ,
      fov: effectiveFov,
      usableHeightRatio,
      centerNdcY,
    };
  }

  // Close-up and upper-body keep gentle offset so face stays comfortably clear of top chrome
  const centerNdcY = (bottomPx - topPx) / safeH;
  const padding = 1.08 * envComposition.distanceScale;
  const heightRatioForFit = THREE.MathUtils.lerp(1.0, usableHeightRatio, 0.45);
  const centerShiftFactor = presetKey === 'upper-body' ? 0.55 : 0.3;

  const effectiveHalfH = bounds.halfH / Math.max(heightRatioForFit, 0.38);
  const distV = (effectiveHalfH * padding) / Math.max(tanHalfV, 0.001);
  const distH = (bounds.halfW * padding) / Math.max(tanHalfH, 0.001);
  const cameraZ = Math.max(distV, distH) + bounds.halfD;

  const visibleHalfH = Math.max(cameraZ - bounds.halfD, 0.1) * tanHalfV;
  const shiftedTargetY =
    bounds.targetY + envComposition.targetYOffset - centerNdcY * centerShiftFactor * visibleHalfH;

  return {
    targetY: shiftedTargetY,
    cameraY: shiftedTargetY + bounds.cameraYOffset,
    cameraZ,
    fov: effectiveFov,
    usableHeightRatio,
    centerNdcY,
  };
}

const CameraRig: React.FC<{
  bounds: CameraFramingBounds;
  presetKey: CameraPreset;
  envComposition: EnvironmentProfile['camera'];
  envKey: string;
  resetTrigger: number;
  enableDamping: boolean;
  interactiveCamera: boolean;
  stageInsets?: StageViewportInsets;
  userScale?: number;
}> = React.memo(
  ({
    bounds,
    presetKey,
    envComposition,
    envKey,
    resetTrigger,
    enableDamping,
    interactiveCamera,
    stageInsets = DEFAULT_STAGE_INSETS,
    userScale = 1,
  }) => {
    const { camera, size, invalidate } = useThree();
    const controlsRef = useRef<ComponentRef<typeof OrbitControls>>(null);
    const isTransitioningRef = useRef(false);
    const hasMountedRef = useRef(false);
    const lastPresetRef = useRef<CameraPreset>(presetKey);
    const lastEnvKeyRef = useRef<string>(envKey);
    const lastResetRef = useRef<number>(resetTrigger);
    const lastInsetKeyRef = useRef<string>(
      `${Math.round(stageInsets.top)}:${Math.round(stageInsets.bottom)}`
    );
    const currentLookTargetYRef = useRef<number>(bounds.targetY);

    const framing = useMemo(
      () =>
        computeSafeZoneCameraFraming({
          bounds,
          presetKey,
          envComposition,
          viewportWidth: size.width,
          viewportHeight: size.height,
          insets: stageInsets,
          userScale,
        }),
      [
        bounds,
        presetKey,
        envComposition,
        size.width,
        size.height,
        stageInsets.top,
        stageInsets.bottom,
        userScale,
      ]
    );

    useEffect(() => {
      const persp = camera as THREE.PerspectiveCamera;
      const nextInsetKey = `${Math.round(stageInsets.top)}:${Math.round(stageInsets.bottom)}`;
      const isIntentionalChange =
        hasMountedRef.current &&
        (lastPresetRef.current !== presetKey ||
          lastEnvKeyRef.current !== envKey ||
          lastResetRef.current !== resetTrigger ||
          lastInsetKeyRef.current !== nextInsetKey);

      lastPresetRef.current = presetKey;
      lastEnvKeyRef.current = envKey;
      lastResetRef.current = resetTrigger;
      lastInsetKeyRef.current = nextInsetKey;

      if (!isIntentionalChange || !enableDamping) {
        hasMountedRef.current = true;
        isTransitioningRef.current = false;
        currentLookTargetYRef.current = framing.targetY;
        if (Math.abs(persp.fov - framing.fov) > 0.01) {
          persp.fov = framing.fov;
          persp.updateProjectionMatrix();
        }
        camera.position.set(0, framing.cameraY, framing.cameraZ);
        camera.lookAt(0, framing.targetY, 0);
        if (controlsRef.current) {
          controlsRef.current.target.set(0, framing.targetY, 0);
          controlsRef.current.update();
        }
        invalidate();
        return;
      }

      isTransitioningRef.current = true;
      invalidate();
    }, [
      camera,
      framing.targetY,
      framing.cameraY,
      framing.cameraZ,
      framing.fov,
      presetKey,
      envKey,
      resetTrigger,
      stageInsets.top,
      stageInsets.bottom,
      enableDamping,
      invalidate,
    ]);

    useFrame((_, rawDelta) => {
      if (!isTransitioningRef.current) return;
      const delta = Math.min(rawDelta, 0.1);
      const persp = camera as THREE.PerspectiveCamera;
      const lambda = 9;

      camera.position.x = THREE.MathUtils.damp(camera.position.x, 0, lambda, delta);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, framing.cameraY, lambda, delta);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, framing.cameraZ, lambda, delta);

      if (Math.abs(persp.fov - framing.fov) > 0.02) {
        persp.fov = THREE.MathUtils.damp(persp.fov, framing.fov, lambda, delta);
        persp.updateProjectionMatrix();
      }

      currentLookTargetYRef.current = THREE.MathUtils.damp(
        currentLookTargetYRef.current,
        framing.targetY,
        lambda,
        delta
      );

      if (controlsRef.current) {
        controlsRef.current.target.x = THREE.MathUtils.damp(
          controlsRef.current.target.x,
          0,
          lambda,
          delta
        );
        controlsRef.current.target.y = currentLookTargetYRef.current;
        controlsRef.current.target.z = THREE.MathUtils.damp(
          controlsRef.current.target.z,
          0,
          lambda,
          delta
        );
        controlsRef.current.update();
      } else {
        // Keep camera looking cleanly at damped target even when OrbitControls is unmounted
        camera.lookAt(0, currentLookTargetYRef.current, 0);
      }

      const posErr =
        Math.abs(camera.position.x) +
        Math.abs(camera.position.y - framing.cameraY) +
        Math.abs(camera.position.z - framing.cameraZ);
      const targetErr = Math.abs(currentLookTargetYRef.current - framing.targetY);

      if (posErr < 0.003 && targetErr < 0.003) {
        currentLookTargetYRef.current = framing.targetY;
        camera.position.set(0, framing.cameraY, framing.cameraZ);
        if (Math.abs(persp.fov - framing.fov) > 0.001) {
          persp.fov = framing.fov;
          persp.updateProjectionMatrix();
        }
        if (controlsRef.current) {
          controlsRef.current.target.set(0, framing.targetY, 0);
          controlsRef.current.update();
        } else {
          camera.lookAt(0, framing.targetY, 0);
        }
        isTransitioningRef.current = false;
      } else {
        invalidate();
      }
    });

    // Only mount OrbitControls when explicitly opted in (e.g., Wardrobe studio preview).
    // Normal Home companion view keeps the camera anchored so dragging/scrolling never moves the avatar.
    if (!interactiveCamera) {
      return null;
    }

    return (
      <OrbitControls
        ref={controlsRef}
        target={[0, framing.targetY, 0]}
        enableDamping={enableDamping}
        dampingFactor={0.07}
        enablePan={false}
        enableZoom={true}
        onStart={() => {
          isTransitioningRef.current = false;
        }}
        minDistance={Math.max(0.46, framing.cameraZ * 0.42)}
        maxDistance={Math.max(5.5, framing.cameraZ * 2.4)}
        minPolarAngle={Math.PI * 0.28}
        maxPolarAngle={Math.PI * 0.68}
        minAzimuthAngle={-Math.PI * 0.35}
        maxAzimuthAngle={Math.PI * 0.35}
      />
    );
  }
);

CameraRig.displayName = 'CameraRig';

const StageLoadingPlaceholder: React.FC<{ label: string; sublabel?: string }> = ({
  label,
  sublabel,
}) => (
  <div className="w-full h-full flex flex-col items-center justify-center px-4">
    <div className="w-44 h-44 sm:w-52 sm:h-52 rounded-full atmiya-glass-strong flex flex-col items-center justify-center gap-2.5">
      <Loader2 className="w-7 h-7 text-[var(--accent-primary)] animate-spin" />
      <div className="text-center px-4">
        <span className="block text-xs font-semibold text-[var(--text-primary)]">{label}</span>
        {sublabel && (
          <span className="block text-[11px] text-[var(--text-secondary)] mt-0.5">{sublabel}</span>
        )}
      </div>
    </div>
  </div>
);

interface ExpressionPreviewDrawerProps {
  activeEmotion: AvatarEmotion;
  previewEmotion: AvatarEmotion | null;
  supportedExpressions?: Record<AvatarEmotion, boolean>;
  hasGlbLoaded: boolean;
  verifiedSkeleton?: VerifiedSkeletonMap;
  verifiedArmHand?: VerifiedArmHandSummary;
  verifiedFullBody?: VerifiedFullBodySummary;
  skeletonLimitations?: string[];
  idleMovementEnabled: boolean;
  idleIntensity: IdleMovementIntensity;
  activeHeadPose: HeadPoseTarget;
  activeArmGesture: ArmGestureName;
  activeHandPose: HandPoseTarget;
  onToggleIdleMovement: () => void;
  onChangeIdleIntensity: (intensity: IdleMovementIntensity) => void;
  onTestHeadNod: () => void;
  onTestHeadPose: (pose: HeadPoseTarget) => void;
  onTriggerArmGesture: (gesture: Exclude<ArmGestureName, 'none'>) => void;
  onResetArmPose: () => void;
  onResetFullPose: () => void;
  onSelectHandPose: (pose: HandPoseTarget) => void;
  onSelect: (emotion: AvatarEmotion | null) => void;
  onClose: () => void;
}

const ExpressionPreviewDrawer: React.FC<ExpressionPreviewDrawerProps> = ({
  activeEmotion,
  previewEmotion,
  supportedExpressions,
  hasGlbLoaded,
  verifiedSkeleton,
  verifiedArmHand,
  verifiedFullBody,
  skeletonLimitations = [],
  idleMovementEnabled,
  idleIntensity,
  activeHeadPose,
  activeArmGesture,
  activeHandPose,
  onToggleIdleMovement,
  onChangeIdleIntensity,
  onTestHeadNod,
  onTestHeadPose,
  onTriggerArmGesture,
  onResetArmPose,
  onResetFullPose,
  onSelectHandPose,
  onSelect,
  onClose,
}) => (
  <div className="mt-3 w-full max-w-md max-h-[58vh] overflow-y-auto rounded-2xl atmiya-glass-strong atmiya-blur-fade p-3.5 text-left">
    <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[var(--border-hairline)]">
      <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-ink)]">
        <Smile className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
        <span>Expression &amp; Full-Body Rig Controls</span>
      </div>
      <div className="flex items-center gap-2">
        {previewEmotion && (
          <button
            type="button"
            onClick={() => onSelect(null)}
            className="text-[11px] px-2 py-0.5 rounded-md bg-[var(--bg-subtle)] hover:bg-[var(--bg-hover)] border border-[var(--border-hairline)] text-[var(--text-primary)] cursor-pointer"
          >
            Auto
          </button>
        )}
        <button
          type="button"
          onClick={onClose}
          className="text-[var(--text-muted)] hover:text-[var(--text-primary)] p-1 rounded-md hover:bg-[var(--bg-hover)] cursor-pointer"
          aria-label="Close expression preview"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>

    <div className="mt-2.5 grid grid-cols-2 sm:grid-cols-4 gap-1.5">
      {AVATAR_EMOTIONS.map((expr) => {
        const isActive = (previewEmotion ?? activeEmotion) === expr;
        const isSupportedInGlb = Boolean(hasGlbLoaded && supportedExpressions?.[expr]);
        return (
          <button
            key={expr}
            type="button"
            onClick={() => onSelect(previewEmotion === expr ? null : expr)}
            className={`px-2 py-1.5 rounded-lg border text-[11px] text-left transition cursor-pointer flex items-center justify-between gap-1 ${
              isActive
                ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--accent-ink)] font-semibold'
                : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:border-[var(--accent-border)] hover:text-[var(--text-primary)]'
            }`}
            title={
              hasGlbLoaded
                ? isSupportedInGlb
                  ? 'Supported by loaded 3D GLB morph/rig'
                  : 'Not supported by loaded 3D GLB morph targets'
                : 'No 3D GLB loaded yet (previewing fallback state only)'
            }
          >
            <span className="truncate">{AVATAR_EMOTION_LABELS[expr]}</span>
            <span
              className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                !hasGlbLoaded
                  ? 'bg-amber-400/70'
                  : isSupportedInGlb
                  ? 'bg-emerald-500 dark:bg-emerald-400'
                  : 'bg-[var(--text-muted)]/50'
              }`}
            />
          </button>
        );
      })}
    </div>

    {hasGlbLoaded && (
      <div className="mt-3 pt-2.5 border-t border-[var(--border-hairline)] space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold text-[var(--text-primary)]">
            Head &amp; Neck Movement
          </span>
          <button
            type="button"
            onClick={onToggleIdleMovement}
            className={`px-2 py-0.5 rounded-md border text-[10px] font-semibold transition cursor-pointer ${
              idleMovementEnabled
                ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-300 dark:border-emerald-500/40 text-emerald-700 dark:text-emerald-300'
                : 'bg-[var(--bg-subtle)] border-[var(--border-hairline)] text-[var(--text-secondary)]'
            }`}
          >
            Idle: {idleMovementEnabled ? 'On' : 'Off'}
          </button>
        </div>

        <div className="grid grid-cols-3 gap-1.5">
          <button
            type="button"
            onClick={onTestHeadNod}
            className="px-2 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] hover:border-[var(--accent-border)] text-[11px] font-medium text-[var(--text-primary)] transition cursor-pointer"
          >
            Head Nod
          </button>
          <button
            type="button"
            onClick={() => onTestHeadPose(activeHeadPose === 'turn-left' ? 'neutral' : 'turn-left')}
            className={`px-2 py-1.5 rounded-lg border text-[11px] font-medium transition cursor-pointer ${
              activeHeadPose === 'turn-left'
                ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--accent-ink)] font-semibold'
                : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:border-[var(--accent-border)]'
            }`}
          >
            Turn Left
          </button>
          <button
            type="button"
            onClick={() => onTestHeadPose(activeHeadPose === 'turn-right' ? 'neutral' : 'turn-right')}
            className={`px-2 py-1.5 rounded-lg border text-[11px] font-medium transition cursor-pointer ${
              activeHeadPose === 'turn-right'
                ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--accent-ink)] font-semibold'
                : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:border-[var(--accent-border)]'
            }`}
          >
            Turn Right
          </button>
          <button
            type="button"
            onClick={() => onTestHeadPose(activeHeadPose === 'tilt-left' ? 'neutral' : 'tilt-left')}
            className={`px-2 py-1.5 rounded-lg border text-[11px] font-medium transition cursor-pointer ${
              activeHeadPose === 'tilt-left'
                ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--accent-ink)] font-semibold'
                : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:border-[var(--accent-border)]'
            }`}
          >
            Tilt Left
          </button>
          <button
            type="button"
            onClick={() => onTestHeadPose(activeHeadPose === 'tilt-right' ? 'neutral' : 'tilt-right')}
            className={`px-2 py-1.5 rounded-lg border text-[11px] font-medium transition cursor-pointer ${
              activeHeadPose === 'tilt-right'
                ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--accent-ink)] font-semibold'
                : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:border-[var(--accent-border)]'
            }`}
          >
            Tilt Right
          </button>
          <button
            type="button"
            onClick={() => onTestHeadPose('neutral')}
            className="px-2 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-elevated)] hover:border-amber-400 text-[11px] font-medium text-[var(--text-primary)] transition cursor-pointer"
          >
            Neutral
          </button>
        </div>

        {verifiedSkeleton && (
          <div className="flex flex-wrap items-center gap-1 pt-0.5">
            {(['head', 'neck', 'spine', 'spine1', 'spine2'] as const).map((k) => {
              const info = verifiedSkeleton[k];
              return (
                <span
                  key={k}
                  className={`px-1.5 py-0.5 rounded text-[10px] border ${
                    info.detected
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                      : 'bg-slate-100 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-400 dark:text-slate-500'
                  }`}
                  title={
                    info.detected
                      ? `${info.actualName} (parent: ${info.parentName || 'Root'})`
                      : `${info.expectedName} missing`
                  }
                >
                  {info.expectedName}
                </span>
              );
            })}
          </div>
        )}

        {skeletonLimitations.length > 0 && (
          <p className="text-[10px] text-amber-600 dark:text-amber-300 leading-snug">
            {skeletonLimitations.join(' ')}
          </p>
        )}

        {/* Phase 3: Arms, Hands & Fingers */}
        <div className="pt-2.5 border-t border-[var(--border-hairline)] space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-[var(--text-primary)]">
              Arms, Hands &amp; Fingers
            </span>
            {activeArmGesture !== 'none' && (
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--accent-soft)] border border-[var(--accent-border)] text-[var(--accent-ink)] font-medium">
                Active: {activeArmGesture}
              </span>
            )}
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                { id: 'wave', label: 'Wave' },
                { id: 'open-palm', label: 'Open Palm' },
                { id: 'raise-hand', label: 'Raise Hand' },
                { id: 'conversational', label: 'Converse' },
              ] as const
            ).map((item) => {
              const isActive = activeArmGesture === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onTriggerArmGesture(item.id)}
                  className={`px-2 py-1.5 rounded-lg border text-[11px] font-medium transition cursor-pointer ${
                    isActive
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--accent-ink)] font-semibold'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-primary)] hover:border-[var(--accent-border)]'
                  }`}
                  title={isActive ? 'Click again to cancel smoothly' : `Trigger ${item.label} gesture`}
                >
                  {isActive ? `Cancel ${item.label}` : item.label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={onResetArmPose}
              className="px-2 py-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-elevated)] hover:border-amber-400 text-[11px] font-medium text-[var(--text-primary)] transition cursor-pointer col-span-2"
              title="Smoothly return arm, hand, and fingers to relaxed resting baseline"
            >
              Reset Arm Pose
            </button>
          </div>

          <div className="flex items-center gap-1.5 pt-0.5">
            <span className="text-[10px] font-medium text-[var(--text-muted)] shrink-0">
              Hand Pose:
            </span>
            <div className="grid grid-cols-3 gap-1 flex-1">
              {(
                [
                  { id: 'relaxed', label: 'Relaxed' },
                  { id: 'open', label: 'Open' },
                  { id: 'curl', label: 'Curl' },
                ] as const
              ).map((pose) => (
                <button
                  key={pose.id}
                  type="button"
                  onClick={() => onSelectHandPose(pose.id)}
                  className={`px-2 py-1 rounded-md border text-[10px] font-medium transition cursor-pointer ${
                    activeHandPose === pose.id
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--accent-ink)] font-semibold'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:border-[var(--accent-border)]'
                  }`}
                >
                  {pose.label}
                </button>
              ))}
            </div>
          </div>

          {verifiedArmHand && (
            <div className="flex flex-wrap items-center gap-1 pt-0.5">
              <span
                className={`px-1.5 py-0.5 rounded text-[10px] border ${
                  verifiedArmHand.hasRightArmReady
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                    : 'bg-[var(--bg-subtle)] border-[var(--border-subtle)] text-[var(--text-muted)]'
                }`}
                title={
                  [
                    verifiedArmHand.rightArmChain.shoulder,
                    verifiedArmHand.rightArmChain.arm,
                    verifiedArmHand.rightArmChain.foreArm,
                    verifiedArmHand.rightArmChain.hand,
                  ]
                    .filter(Boolean)
                    .join(' -> ') || 'Right arm missing'
                }
              >
                Right Arm
              </span>
              <span
                className={`px-1.5 py-0.5 rounded text-[10px] border ${
                  verifiedArmHand.hasLeftArmReady
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                    : 'bg-[var(--bg-subtle)] border-[var(--border-subtle)] text-[var(--text-muted)]'
                }`}
                title={
                  [
                    verifiedArmHand.leftArmChain.shoulder,
                    verifiedArmHand.leftArmChain.arm,
                    verifiedArmHand.leftArmChain.foreArm,
                    verifiedArmHand.leftArmChain.hand,
                  ]
                    .filter(Boolean)
                    .join(' -> ') || 'Left arm missing'
                }
              >
                Left Arm
              </span>
              <span
                className={`px-1.5 py-0.5 rounded text-[10px] border ${
                  verifiedArmHand.hasFingerRig
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                    : 'bg-[var(--bg-subtle)] border-[var(--border-subtle)] text-[var(--text-muted)]'
                }`}
                title={`Right: ${verifiedArmHand.rightFingerBones.length} bones, Left: ${verifiedArmHand.leftFingerBones.length} bones`}
              >
                Fingers ({verifiedArmHand.rightFingerBones.length + verifiedArmHand.leftFingerBones.length})
              </span>
            </div>
          )}

          {verifiedArmHand && verifiedArmHand.limitations.length > 0 && (
            <p className="text-[10px] text-amber-600 dark:text-amber-300 leading-snug">
              {verifiedArmHand.limitations.join(' ')}
            </p>
          )}
        </div>

        {/* Phase 4: Breathing, Torso & Lower-Body Idle */}
        <div className="pt-2.5 border-t border-[var(--border-hairline)] space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-[var(--text-primary)]">
              Body Breathing &amp; Standing Idle
            </span>
            <button
              type="button"
              onClick={onResetFullPose}
              className="px-2 py-0.5 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-elevated)] hover:border-amber-400 text-[10px] font-medium text-[var(--text-primary)] transition cursor-pointer"
              title="Reset face preview, head, arms, torso, and legs smoothly back to neutral pose"
            >
              Reset Pose
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-[10px] font-medium text-[var(--text-muted)] shrink-0">
              Idle Intensity:
            </span>
            <div className="grid grid-cols-3 gap-1 flex-1">
              {(
                [
                  { id: 'low', label: 'Low' },
                  { id: 'medium', label: 'Medium' },
                  { id: 'high', label: 'High' },
                ] as const
              ).map((lvl) => (
                <button
                  key={lvl.id}
                  type="button"
                  disabled={!idleMovementEnabled}
                  onClick={() => onChangeIdleIntensity(lvl.id)}
                  className={`px-2 py-1 rounded-md border text-[10px] font-medium transition cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                    idleIntensity === lvl.id
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)] text-[var(--accent-ink)] font-semibold'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:border-[var(--accent-border)]'
                  }`}
                >
                  {lvl.label}
                </button>
              ))}
            </div>
          </div>

          {verifiedFullBody && (
            <div className="flex flex-wrap items-center gap-1 pt-0.5">
              {(
                [
                  { key: 'hips', label: 'Hips', ok: verifiedFullBody.hasHips, detail: verifiedFullBody.torsoChain.hips },
                  { key: 'torso', label: 'Torso/Chest', ok: verifiedFullBody.hasTorsoBreathing, detail: verifiedFullBody.torsoChain.spine2 || verifiedFullBody.torsoChain.spine },
                  { key: 'lleg', label: 'Left Leg', ok: verifiedFullBody.hasLeftLeg, detail: [verifiedFullBody.leftLegChain.upLeg, verifiedFullBody.leftLegChain.leg, verifiedFullBody.leftLegChain.foot].filter(Boolean).join(' -> ') },
                  { key: 'rleg', label: 'Right Leg', ok: verifiedFullBody.hasRightLeg, detail: [verifiedFullBody.rightLegChain.upLeg, verifiedFullBody.rightLegChain.leg, verifiedFullBody.rightLegChain.foot].filter(Boolean).join(' -> ') },
                  { key: 'feet', label: 'Feet/Toes', ok: verifiedFullBody.hasFeet, detail: [verifiedFullBody.leftLegChain.foot, verifiedFullBody.leftLegChain.toeBase, verifiedFullBody.rightLegChain.foot, verifiedFullBody.rightLegChain.toeBase].filter(Boolean).join(', ') },
                ] as const
              ).map((item) => (
                <span
                  key={item.key}
                  className={`px-1.5 py-0.5 rounded text-[10px] border ${
                    item.ok
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300'
                      : 'bg-slate-100 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-400 dark:text-slate-500'
                  }`}
                  title={item.detail || `${item.label} missing`}
                >
                  {item.label}
                </span>
              ))}
            </div>
          )}

          {verifiedFullBody && verifiedFullBody.limitations.length > 0 && (
            <p className="text-[10px] text-amber-600 dark:text-amber-300 leading-snug">
              {verifiedFullBody.limitations.join(' ')}
            </p>
          )}
        </div>
      </div>
    )}

    <p className="mt-2.5 text-[10px] text-[var(--text-muted)] leading-snug">
      {hasGlbLoaded
        ? 'Green dot = morphs/bones detected on loaded GLB. Gray dot = requires additional blendshapes on the model.'
        : 'Amber dot = no 3D GLB model loaded at /models/atmiya-avatar.glb yet (preview applies 2D aura/posture fallback).'}
    </p>
  </div>
);

export const RealisticAvatar: React.FC<RealisticAvatarProps> = React.memo(({
  stageVariant = 'circle',
  state,
  unifiedState,
  emotion = 'neutral',
  emotionIntensity = 0.7,
  previewEmotion = null,
  activeGesture = 'none',
  gestureNonce = 0,
  speechPlan = null,
  expressionsEnabled = true,
  hideStageChrome = false,
  onSelectPreviewEmotion,
  onTriggerGesture,
  onResetPose,
  audioLevel = 0,
  config,
  onInterrupt,
  onTapAvatar,
  onInspectionComplete,
  onOpenCustomize,
  cameraPreset: controlledCameraPreset,
  onChangeCameraPreset,
  resetCameraNonce: controlledResetCameraNonce,
  isExpressionsOpen: controlledExpressionsOpen,
  onSetExpressionsOpen,
  roomEnvironment = 'sunlit-study',
  roomLightingMood,
  stageInsets,
  interactiveCamera = false,
  className = '',
}) => {
  const requestedCharacter = useMemo(
    () => resolveCharacterOrFallback(config?.selectedCharacterId, config?.glbModelPath),
    [config?.selectedCharacterId, config?.glbModelPath]
  );
  const [fallbackToDefault, setFallbackToDefault] = useState(false);
  const [fallbackNotice, setFallbackNotice] = useState<string>('');
  const activeCharacter = useMemo(
    () => (fallbackToDefault ? getDefaultCharacter() : requestedCharacter),
    [fallbackToDefault, requestedCharacter]
  );
  const modelUrl = activeCharacter.modelPath;
  const activeMotionSettings = useMemo(
    () =>
      getMotionSettingsForCharacter(activeCharacter.id, config?.characterPreferences),
    [activeCharacter.id, config?.characterPreferences]
  );
  const activeOutfitTints = useMemo(
    () => getOutfitTintsForCharacter(activeCharacter.id, config?.characterOutfitTints),
    [activeCharacter.id, config?.characterOutfitTints]
  );
  const isImmersive = stageVariant === 'immersive';
  const hasExternalStageControls = Boolean(onChangeCameraPreset || onSetExpressionsOpen);

  const [assetStatus, setAssetStatus] = useState<'checking' | 'ready' | 'missing' | 'error'>('checking');
  const [resolvedLoadUrl, setResolvedLoadUrl] = useState<string | null>(null);
  const [errorReason, setErrorReason] = useState<string>('');
  const [inspection, setInspection] = useState<GlbInspectionReport | null>(null);
  const [internalCameraPreset, setInternalCameraPreset] = useState<CameraPreset>('close-up');
  const [cameraPresetsMap, setCameraPresetsMap] = useState<CameraPresetBoundsMap>(DEFAULT_CAMERA_PRESETS);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const [isTabHidden, setIsTabHidden] = useState(false);
  const [retryCounter, setRetryCounter] = useState(0);
  const [internalResetCameraTrigger, setInternalResetCameraTrigger] = useState(0);
  const [internalExpressionPanelOpen, setInternalExpressionPanelOpen] = useState(false);
  const [isStageControlsOpen, setIsStageControlsOpen] = useState(false);
  const [idleMovementEnabled, setIdleMovementEnabled] = useState(activeMotionSettings.idleEnabled);
  const [idleIntensity, setIdleIntensity] = useState<IdleMovementIntensity>('medium');
  const [activeHeadPose, setActiveHeadPose] = useState<HeadPoseTarget>('neutral');
  const [activeArmGesture, setActiveArmGesture] = useState<ArmGestureName>('none');
  const [activeHandPose, setActiveHandPose] = useState<HandPoseTarget>('relaxed');
  const [headActionNonce, setHeadActionNonce] = useState(0);
  const [contextLost, setContextLost] = useState(false);
  const activeLoadTokenRef = useRef(0);

  const cameraPreset = controlledCameraPreset ?? internalCameraPreset;
  const resetCameraTrigger = controlledResetCameraNonce ?? internalResetCameraTrigger;
  const isExpressionPanelOpen = controlledExpressionsOpen ?? internalExpressionPanelOpen;

  const setCameraPreset = useCallback(
    (next: CameraPreset) => {
      setInternalCameraPreset(next);
      onChangeCameraPreset?.(next);
    },
    [onChangeCameraPreset]
  );

  const triggerResetCamera = useCallback(() => {
    setInternalResetCameraTrigger((n) => n + 1);
  }, []);

  const setIsExpressionPanelOpen = useCallback(
    (updater: boolean | ((prev: boolean) => boolean)) => {
      const nextVal =
        typeof updater === 'function' ? updater(isExpressionPanelOpen) : updater;
      setInternalExpressionPanelOpen(nextVal);
      onSetExpressionsOpen?.(nextVal);
    },
    [isExpressionPanelOpen, onSetExpressionsOpen]
  );
  const rigRuntimeRef = useRef<RigAnimationRuntime>(createRigRuntime());
  const pointerDownPosRef = useRef<{ x: number; y: number } | null>(null);
  const onInspectionCompleteRef = useRef(onInspectionComplete);
  onInspectionCompleteRef.current = onInspectionComplete;

  const handleToggleIdleMovement = useCallback(() => {
    setIdleMovementEnabled((prev) => {
      const next = !prev;
      setHeadIdleEnabled(rigRuntimeRef.current, next);
      setHeadActionNonce((n) => n + 1);
      return next;
    });
  }, []);

  const handleChangeIdleIntensity = useCallback((intensity: IdleMovementIntensity) => {
    setIdleIntensity(intensity);
    setIdleMovementIntensity(rigRuntimeRef.current, intensity);
    setHeadActionNonce((n) => n + 1);
  }, []);

  const handleTestHeadNod = useCallback(() => {
    triggerHeadNod(rigRuntimeRef.current, { intensity: 0.78, duration: 0.78 });
    setHeadActionNonce((n) => n + 1);
  }, []);

  const handleTestHeadPose = useCallback((pose: HeadPoseTarget) => {
    setActiveHeadPose(pose);
    switch (pose) {
      case 'turn-left':
        turnHeadLeft(rigRuntimeRef.current, 1);
        break;
      case 'turn-right':
        turnHeadRight(rigRuntimeRef.current, 1);
        break;
      case 'tilt-left':
        tiltHeadLeft(rigRuntimeRef.current, 1);
        break;
      case 'tilt-right':
        tiltHeadRight(rigRuntimeRef.current, 1);
        break;
      case 'neutral':
      default:
        resetHeadPose(rigRuntimeRef.current);
        break;
    }
    setHeadActionNonce((n) => n + 1);
  }, []);

  const handleTriggerArmGesture = useCallback(
    (gesture: Exclude<ArmGestureName, 'none'>) => {
      if (rigRuntimeRef.current.armGesture === gesture) {
        cancelArmGesture(rigRuntimeRef.current);
        setActiveArmGesture('none');
      } else {
        const preferredSide =
          inspection?.verifiedArmHand.preferredWaveSide === 'left' ? 'left' : 'right';
        startArmGesture(rigRuntimeRef.current, gesture, { side: preferredSide });
        setActiveArmGesture(gesture);
      }
      setHeadActionNonce((n) => n + 1);
    },
    [inspection?.verifiedArmHand.preferredWaveSide]
  );

  const handleResetArmPose = useCallback(() => {
    resetArmPose(rigRuntimeRef.current);
    setActiveArmGesture('none');
    setActiveHandPose('relaxed');
    setHeadActionNonce((n) => n + 1);
  }, []);

  const handleSelectHandPose = useCallback((pose: HandPoseTarget) => {
    setHandPose(rigRuntimeRef.current, pose);
    setActiveHandPose(pose);
    setHeadActionNonce((n) => n + 1);
  }, []);

  const handleResetFullPose = useCallback(() => {
    resetHeadPose(rigRuntimeRef.current);
    resetArmPose(rigRuntimeRef.current);
    resetBodyPose(rigRuntimeRef.current);
    setActiveHeadPose('neutral');
    setActiveArmGesture('none');
    setActiveHandPose('relaxed');
    onResetPose?.();
    onSelectPreviewEmotion?.(null);
    setHeadActionNonce((n) => n + 1);
  }, [onResetPose, onSelectPreviewEmotion]);

  const handleArmGestureStateChange = useCallback((gesture: ArmGestureName) => {
    setActiveArmGesture(gesture);
  }, []);

  const handleInspected = useCallback((report: GlbInspectionReport) => {
    setInspection(report);
    onInspectionCompleteRef.current?.(report);
  }, []);

  const handlePresetsReady = useCallback((next: CameraPresetBoundsMap) => {
    setCameraPresetsMap((prev) => {
      const sameClose =
        Math.abs(prev['close-up'].targetY - next['close-up'].targetY) < 1e-4 &&
        Math.abs(prev['close-up'].halfH - next['close-up'].halfH) < 1e-4 &&
        Math.abs(prev['full-body'].halfH - next['full-body'].halfH) < 1e-4;
      return sameClose ? prev : next;
    });
  }, []);

  const webglProbe = useMemo(() => probeWebGLCapabilities(), []);
  const isSoftwareGl = webglProbe.isSoftware;
  const isDarkTheme = useIsDarkTheme();
  const effectiveEmotion = expressionsEnabled ? (previewEmotion ?? emotion) : 'neutral';

  useEffect(() => {
    if (typeof window !== 'undefined' && window.matchMedia) {
      const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
      setPrefersReducedMotion(mq.matches);
      const listener = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
      mq.addEventListener('change', listener);
      return () => mq.removeEventListener('change', listener);
    }
  }, []);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const onVisibilityChange = () => setIsTabHidden(document.hidden);
    setIsTabHidden(document.hidden);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, []);

  useEffect(() => {
    if (!isStageControlsOpen && !isExpressionPanelOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsStageControlsOpen(false);
        setIsExpressionPanelOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isStageControlsOpen, isExpressionPanelOpen]);

  // Clear fallback flag whenever user explicitly switches requested character
  useEffect(() => {
    setFallbackToDefault(false);
    setFallbackNotice('');
  }, [requestedCharacter.id]);

  // Synchronize per-character motion preferences live onto the rig runtime
  useEffect(() => {
    setIdleMovementEnabled(activeMotionSettings.idleEnabled);
    setHeadIdleEnabled(rigRuntimeRef.current, activeMotionSettings.idleEnabled);
    setAutoBlinkEnabled(rigRuntimeRef.current, activeMotionSettings.autoBlinkEnabled);
    setMotionIntensity(rigRuntimeRef.current, activeMotionSettings.motionIntensity);
    setAnimationSpeed(rigRuntimeRef.current, activeMotionSettings.animationSpeed);
    setHeadActionNonce((n) => n + 1);
  }, [activeMotionSettings]);

  // Single-flight binary GLB fetch with stale-switch token protection, bounded cache eviction,
  // automatic retry, and graceful fallback to Ātmiya Original if a secondary model cannot load.
  useEffect(() => {
    const token = (activeLoadTokenRef.current += 1);
    let cancelled = false;
    if (!webglProbe.supported) {
      setAssetStatus('error');
      setResolvedLoadUrl(null);
      setErrorReason('WebGL 3D acceleration is unavailable in this browser.');
      return;
    }

    const cached = glbBlobUrlCache.get(modelUrl);
    if (cached) {
      pruneGlbBlobCache(modelUrl);
      setResolvedLoadUrl(cached);
      setErrorReason('');
      setAssetStatus('ready');
      return;
    }

    setAssetStatus('checking');
    setResolvedLoadUrl(null);
    setErrorReason('');

    fetchGlbBlobUrlWithRetry(modelUrl)
      .then((blobUrl) => {
        if (cancelled || token !== activeLoadTokenRef.current) return;
        pruneGlbBlobCache(modelUrl);
        setResolvedLoadUrl(blobUrl);
        setAssetStatus('ready');
      })
      .catch((err) => {
        if (cancelled || token !== activeLoadTokenRef.current) return;
        const msg = err?.message || `Unable to fetch ${modelUrl}`;
        if (!fallbackToDefault && activeCharacter.id !== getDefaultCharacter().id) {
          setFallbackToDefault(true);
          setFallbackNotice(`${activeCharacter.name} could not load — showing Ātmiya Original.`);
          return;
        }
        const isMissing = Boolean((err as { isMissing?: boolean })?.isMissing);
        setAssetStatus(isMissing ? 'missing' : 'error');
        setResolvedLoadUrl(null);
        setErrorReason(msg);
      });

    return () => {
      cancelled = true;
    };
  }, [modelUrl, retryCounter, webglProbe.supported, fallbackToDefault, activeCharacter.id, activeCharacter.name]);

  const handleRetry = () => {
    const cached = glbBlobUrlCache.get(modelUrl);
    if (cached) {
      useGLTF.clear(cached);
    }
    useGLTF.clear(modelUrl);
    clearGlbBlobCache(modelUrl);
    setResolvedLoadUrl(null);
    setContextLost(false);
    setRetryCounter((c) => c + 1);
  };

  // Rim light color driven by companion state (softened warm tone on idle to match the cozy anime room)
  const rimLightColor = useMemo(() => {
    switch (state) {
      case 'listening':
        return '#67c8d6';
      case 'thinking':
        return '#f5c478';
      case 'preparing_audio':
        return '#93c5eb';
      case 'speaking':
        return '#e8b39a';
      case 'error':
        return '#e17a87';
      default:
        return isDarkTheme ? '#e0b8a4' : '#f2dccb';
    }
  }, [state, isDarkTheme]);

  // Fallback to 2D portrait avatar cleanly when GLB is missing, errors, or WebGL context drops
  if (assetStatus === 'missing' || assetStatus === 'error' || contextLost) {
    return (
      <div className={`relative flex flex-col items-center ${className}`}>
        <CompanionAvatar
          stageVariant={stageVariant}
          state={state}
          emotion={effectiveEmotion}
          emotionIntensity={emotionIntensity}
          audioLevel={audioLevel}
          config={config}
          onInterrupt={onInterrupt}
          onTapAvatar={onTapAvatar}
        />

        {isImmersive ? (
          <div className="mt-2 px-3 py-1.5 rounded-xl atmiya-glass-strong text-[11px] text-[var(--text-primary)] flex items-center gap-2">
            <AlertCircle className="w-3.5 h-3.5 text-[var(--accent-warm)] shrink-0" />
            <span className="truncate max-w-[200px] sm:max-w-xs">
              {contextLost
                ? '3D display paused (using 2D portrait)'
                : errorReason || 'Using 2D portrait fallback'}
            </span>
            <button
              type="button"
              onClick={handleRetry}
              className="text-[var(--accent-ink)] hover:underline font-semibold cursor-pointer whitespace-nowrap"
              title={errorReason}
            >
              Retry 3D
            </button>
            {onOpenCustomize && (
              <>
                <span className="text-[var(--text-muted)]" aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={onOpenCustomize}
                  className="text-[var(--text-secondary)] hover:text-[var(--text-primary)] underline cursor-pointer whitespace-nowrap"
                >
                  Customize
                </button>
              </>
            )}
          </div>
        ) : (
          <div className="mt-3 max-w-md px-3.5 py-2 rounded-xl bg-amber-50 dark:bg-slate-900/90 border border-amber-300 dark:border-amber-500/40 text-[11px] text-amber-900 dark:text-amber-200 flex items-center gap-2 shadow-lg">
            <AlertCircle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
            <span className="flex-1 text-left">
              {errorReason} Using 2D portrait fallback.
            </span>
            <div className="flex items-center gap-1.5 shrink-0">
              {onSelectPreviewEmotion && (
                <button
                  type="button"
                  onClick={() => setIsExpressionPanelOpen((v) => !v)}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-transparent text-slate-700 dark:text-slate-200 font-medium transition cursor-pointer"
                  title="Preview 16 expressions"
                >
                  <Smile className="w-3 h-3" />
                  Expressions
                </button>
              )}
              <button
                type="button"
                onClick={handleRetry}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-500/20 dark:bg-amber-600/30 hover:bg-amber-500/35 dark:hover:bg-amber-600/50 text-amber-900 dark:text-amber-100 font-medium transition cursor-pointer"
                title="Retry loading 3D GLB model"
              >
                <RefreshCw className="w-3 h-3" />
                Retry
              </button>
            </div>
          </div>
        )}

        {isExpressionPanelOpen && onSelectPreviewEmotion && (
          <ExpressionPreviewDrawer
            activeEmotion={emotion}
            previewEmotion={previewEmotion}
            hasGlbLoaded={false}
            idleMovementEnabled={idleMovementEnabled}
            idleIntensity={idleIntensity}
            activeHeadPose={activeHeadPose}
            activeArmGesture={activeArmGesture}
            activeHandPose={activeHandPose}
            onToggleIdleMovement={handleToggleIdleMovement}
            onChangeIdleIntensity={handleChangeIdleIntensity}
            onTestHeadNod={handleTestHeadNod}
            onTestHeadPose={handleTestHeadPose}
            onTriggerArmGesture={handleTriggerArmGesture}
            onResetArmPose={handleResetArmPose}
            onResetFullPose={handleResetFullPose}
            onSelectHandPose={handleSelectHandPose}
            onSelect={onSelectPreviewEmotion}
            onClose={() => setIsExpressionPanelOpen(false)}
          />
        )}
      </div>
    );
  }

  const pauseContinuousLoop =
    isTabHidden ||
    (prefersReducedMotion &&
      state === 'idle' &&
      (!unifiedState || unifiedState === 'idle') &&
      !previewEmotion &&
      activeHeadPose === 'neutral' &&
      activeArmGesture === 'none');

  const stageContainerClasses = isImmersive
    ? 'relative w-full h-full min-h-[200px]'
    : 'relative w-56 h-56 sm:w-80 sm:h-80 md:w-96 md:h-96 rounded-full overflow-hidden border border-[#e8d6c6]/18 bg-gradient-to-b from-[#2c211f] via-[#1f1716] to-[#16100f] shadow-2xl transition-shadow duration-300';

  return (
    <div
      className={`relative flex flex-col items-center justify-center select-none ${
        isImmersive ? 'w-full h-full min-h-0' : ''
      } ${className}`}
    >
      {/* Discreet Top-Right Stage Controls Toggle only when external More controls aren't mounted */}
      {isImmersive && !hideStageChrome && !hasExternalStageControls && assetStatus === 'ready' && (
        <div className="absolute top-1 right-1 z-30 flex flex-col items-end">
          <button
            type="button"
            onClick={() => setIsStageControlsOpen((v) => !v)}
            aria-expanded={isStageControlsOpen}
            aria-label="Toggle 3D camera and expression controls"
            title="Camera & Expressions"
            className={`h-8 px-2.5 rounded-xl text-[11px] font-semibold inline-flex items-center gap-1.5 transition cursor-pointer ${
              isStageControlsOpen || isExpressionPanelOpen || previewEmotion
                ? 'bg-[var(--accent-primary)] border border-[var(--accent-primary)] text-white shadow-sm'
                : 'atmiya-glass-interactive text-[var(--text-primary)]'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">View</span>
          </button>

          {isStageControlsOpen && (
            <div className="mt-1.5 p-2 rounded-2xl atmiya-glass-strong atmiya-blur-fade flex flex-col gap-1.5 min-w-[196px]">
              <div
                role="group"
                aria-label="Camera framing presets"
                className="grid grid-cols-3 gap-1 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] p-0.5"
              >
                {(
                  [
                    { id: 'close-up', label: 'Close-Up' },
                    { id: 'upper-body', label: 'Upper' },
                    { id: 'full-body', label: 'Full' },
                  ] as const
                ).map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      setCameraPreset(preset.id);
                      triggerResetCamera();
                    }}
                    className={`px-2 py-1 rounded-lg text-[11px] font-medium transition cursor-pointer ${
                      cameraPreset === preset.id
                        ? 'bg-[var(--accent-primary)] text-white shadow-xs'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-col gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setCameraPreset('close-up');
                    triggerResetCamera();
                  }}
                  className="w-full px-2.5 py-1.5 rounded-lg hover:bg-[var(--bg-hover)] text-left text-[11px] font-medium text-[var(--text-primary)] inline-flex items-center gap-2 transition cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                  <span>Reset Camera</span>
                </button>

                {onSelectPreviewEmotion && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsExpressionPanelOpen((v) => !v);
                      setIsStageControlsOpen(false);
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg hover:bg-[var(--bg-hover)] text-left text-[11px] font-medium text-[var(--text-primary)] inline-flex items-center gap-2 transition cursor-pointer"
                  >
                    <Smile className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                    <span>Expressions &amp; Rig</span>
                  </button>
                )}

                {(onResetPose || onTriggerGesture) && (
                  <button
                    type="button"
                    onClick={() => {
                      handleResetFullPose();
                      setIsStageControlsOpen(false);
                    }}
                    className="w-full px-2.5 py-1.5 rounded-lg hover:bg-[var(--bg-hover)] text-left text-[11px] font-medium text-[var(--text-primary)] inline-flex items-center gap-2 transition cursor-pointer"
                  >
                    <UserCheck className="w-3.5 h-3.5 text-[var(--accent-warm)]" />
                    <span>Neutral Pose</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}
      {/* 3D Stage Container */}
      <div
        className={`${stageContainerClasses} ${onTapAvatar ? 'cursor-pointer' : ''}`}
        onPointerDown={(e) => {
          const target = e.target as HTMLElement | null;
          if (target?.closest('button,a,input,select,textarea,[role="button"],[role="menu"]')) {
            pointerDownPosRef.current = null;
            return;
          }
          pointerDownPosRef.current = { x: e.clientX, y: e.clientY };
        }}
        onPointerUp={(e) => {
          if (!onTapAvatar || !pointerDownPosRef.current) return;
          const dx = e.clientX - pointerDownPosRef.current.x;
          const dy = e.clientY - pointerDownPosRef.current.y;
          pointerDownPosRef.current = null;
          if (Math.hypot(dx, dy) < 6) {
            onTapAvatar();
          }
        }}
        style={
          isImmersive
            ? undefined
            : {
                boxShadow:
                  state === 'speaking'
                    ? `0 0 ${24 + audioLevel * 38}px rgba(59, 130, 246, ${0.42 + audioLevel * 0.35})`
                    : state === 'preparing_audio'
                    ? '0 0 28px rgba(56, 189, 248, 0.35)'
                    : state === 'listening'
                    ? '0 0 32px rgba(6, 182, 212, 0.45)'
                    : state === 'thinking'
                    ? '0 0 28px rgba(245, 158, 11, 0.35)'
                    : '0 20px 50px rgba(0, 0, 0, 0.75)',
              }
        }
      >
        {assetStatus === 'checking' || !resolvedLoadUrl ? (
          <StageLoadingPlaceholder label="Loading 3D Companion..." sublabel="Checking avatar model" />
        ) : (
          <AvatarErrorBoundary
            onError={(msg) => {
              setAssetStatus('error');
              setErrorReason(msg);
            }}
          >
            <Suspense
              fallback={
                <StageLoadingPlaceholder label="Preparing 3D Scene..." sublabel="Setting up lighting & rig" />
              }
            >
              {fallbackNotice && (
                <div
                  role="status"
                  className="absolute top-14 left-1/2 -translate-x-1/2 z-30 max-w-[min(28rem,calc(100%-2rem))] px-3.5 py-2 rounded-xl atmiya-glass-strong text-[11px] text-[var(--text-primary)] flex items-center gap-2 shadow-md"
                >
                  <AlertCircle className="w-3.5 h-3.5 text-[var(--accent-warm)] shrink-0" />
                  <span className="truncate">{fallbackNotice}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setFallbackToDefault(false);
                      setFallbackNotice('');
                      clearGlbBlobCache(requestedCharacter.modelPath);
                      setRetryCounter((c) => c + 1);
                    }}
                    className="text-[var(--accent-ink)] hover:underline font-semibold whitespace-nowrap cursor-pointer"
                  >
                    Retry
                  </button>
                  <button
                    type="button"
                    onClick={() => setFallbackNotice('')}
                    aria-label="Dismiss notice"
                    className="text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
              {(() => {
                const envProfile = resolveEnvironmentProfile(roomEnvironment, isDarkTheme, {
                  lightingMood: roomLightingMood,
                  rimAccentFallback: activeCharacter.palette.accent,
                });
                // Character-specific exposure ratio relative to original model baseline (0.84 dark / 0.90 light)
                const baseCharExp = isDarkTheme ? 0.84 : 0.9;
                const charExp = isDarkTheme
                  ? activeCharacter.materialTuning.exposureDark
                  : activeCharacter.materialTuning.exposureLight;
                const charExposureScale = charExp / Math.max(baseCharExp, 0.5);

                const initialCam =
                  cameraPreset === 'full-body'
                    ? { fov: 35, near: 0.08, far: 40, position: [0, 0.11, 3.6] as [number, number, number] }
                    : cameraPreset === 'upper-body'
                    ? { fov: 32, near: 0.08, far: 40, position: [0, 0.58, 2.25] as [number, number, number] }
                    : { fov: 28, near: 0.08, far: 40, position: [0, 0.722, 1.72] as [number, number, number] };

                return (
                  <Canvas
                    frameloop={pauseContinuousLoop ? 'demand' : 'always'}
                    dpr={isSoftwareGl ? 1 : [1, 2]}
                    shadows={!isSoftwareGl}
                    camera={initialCam}
                    gl={{
                      alpha: isImmersive,
                      antialias: !isSoftwareGl,
                      powerPreference: 'high-performance',
                      toneMapping: THREE.ACESFilmicToneMapping,
                      toneMappingExposure: envProfile.exposure * charExposureScale,
                    }}
                    className="w-full h-full block"
                  >
                    <WebGLContextLifecycle
                      onContextLost={() => setContextLost(true)}
                      onContextRestored={() => setContextLost(false)}
                    />
                    <EnvironmentLightingRig
                      profile={envProfile}
                      stateRimColor={rimLightColor}
                      characterExposureScale={charExposureScale}
                      isSoftwareGl={isSoftwareGl}
                      prefersReducedMotion={prefersReducedMotion}
                    />
                    <CompanionEnvironment3D
                      environment={roomEnvironment}
                      lightingMood={roomLightingMood}
                      isDark={isDarkTheme}
                      prefersReducedMotion={prefersReducedMotion}
                      floorY={WORLD_FLOOR_Y}
                      rimAccentColor={activeCharacter.palette.accent}
                      profile={envProfile}
                    />
                    <GlbModelScene
                      key={activeCharacter.id}
                      modelUrl={modelUrl}
                      loadUrl={resolvedLoadUrl || modelUrl}
                      characterConfig={activeCharacter}
                      motionSettings={activeMotionSettings}
                      state={state}
                      unifiedState={unifiedState}
                      emotion={effectiveEmotion}
                      emotionIntensity={emotionIntensity}
                      expressionsEnabled={expressionsEnabled}
                      audioLevel={audioLevel}
                      activeGesture={activeGesture}
                      gestureNonce={gestureNonce}
                      speechPlan={speechPlan}
                      headActionNonce={headActionNonce}
                      presentationMode={cameraPreset}
                      rigRuntimeRef={rigRuntimeRef}
                      prefersReducedMotion={prefersReducedMotion}
                      isDarkTheme={isDarkTheme}
                      environmentProfile={envProfile}
                      outfitTints={activeOutfitTints}
                      onInspected={handleInspected}
                      onPresetsReady={handlePresetsReady}
                      onArmGestureStateChange={handleArmGestureStateChange}
                    />
                    <CameraRig
                      bounds={cameraPresetsMap[cameraPreset]}
                      presetKey={cameraPreset}
                      envComposition={envProfile.camera}
                      envKey={envProfile.id}
                      resetTrigger={resetCameraTrigger}
                      enableDamping={!isSoftwareGl}
                      interactiveCamera={interactiveCamera}
                      stageInsets={stageInsets}
                      userScale={activeOutfitTints?.scale ?? 1}
                    />
                  </Canvas>
                );
              })()}
            </Suspense>
          </AvatarErrorBoundary>
        )}
      </div>

      {/* Viewer Controls below 3D Avatar (non-immersive / wardrobe preview mode) */}
      <div className={isImmersive ? 'relative' : 'mt-2 flex flex-col items-center gap-2'}>
        {!isImmersive && (
          <div className="flex flex-wrap items-center justify-center gap-2">
            {state === 'listening' ? (
              <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[var(--accent-cyan-soft)] border border-[var(--accent-cyan-border)] text-[var(--accent-cyan-ink)] text-xs font-medium shadow-sm dark:shadow-lg">
                <Mic className="w-3.5 h-3.5 text-[var(--accent-cyan)]" />
                <span>Listening to you...</span>
              </div>
            ) : state === 'thinking' ? (
              <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-amber-50 dark:bg-amber-950/85 border border-amber-300 dark:border-amber-500/50 text-amber-800 dark:text-amber-200 text-xs font-medium shadow-sm dark:shadow-lg">
                <Sparkles className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 animate-spin" />
                <span>Ātmiya is thinking...</span>
              </div>
            ) : state === 'preparing_audio' ? (
              <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[var(--accent-soft)] border border-[var(--accent-border)] text-[var(--accent-ink)] text-xs font-medium shadow-sm dark:shadow-lg">
                <Loader2 className="w-3.5 h-3.5 text-[var(--accent-primary)] animate-spin" />
                <span>Preparing voice...</span>
              </div>
            ) : state === 'speaking' ? (
              <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[var(--accent-soft)] border border-[var(--accent-border)] text-[var(--accent-ink)] text-xs font-medium shadow-sm dark:shadow-lg">
                <Volume2 className="w-3.5 h-3.5 text-[var(--accent-primary)]" />
                <span>
                  {inspection?.capabilities.hasSpeechMorphs || inspection?.capabilities.hasJawBone
                    ? 'Ātmiya is speaking...'
                    : 'Speaking (audio active)...'}
                </span>
              </div>
            ) : state === 'interrupted' ? (
              <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-amber-50 dark:bg-amber-950/80 border border-amber-300 dark:border-amber-500/50 text-amber-800 dark:text-amber-200 text-xs font-medium">
                <span>Interrupted</span>
              </div>
            ) : state === 'error' ? (
              <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-rose-50 dark:bg-rose-950/80 border border-rose-300 dark:border-rose-500/50 text-rose-800 dark:text-rose-200 text-xs font-medium">
                <AlertCircle className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
                <span>Needs attention</span>
              </div>
            ) : (
              <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full atmiya-glass text-[var(--text-primary)] text-xs font-medium">
                <span>
                  {effectiveEmotion !== 'neutral'
                    ? `3D Avatar · ${AVATAR_EMOTION_LABELS[effectiveEmotion]}`
                    : '3D Avatar Ready'}
                </span>
              </div>
            )}

            {assetStatus === 'ready' && (
              <>
                <div
                  role="group"
                  aria-label="Camera framing presets"
                  className="inline-flex items-center rounded-xl atmiya-glass p-0.5"
                >
                  {(
                    [
                      { id: 'close-up', label: 'Close-Up' },
                      { id: 'upper-body', label: 'Upper' },
                      { id: 'full-body', label: 'Full' },
                    ] as const
                  ).map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        setCameraPreset(preset.id);
                        triggerResetCamera();
                      }}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-medium transition cursor-pointer ${
                        cameraPreset === preset.id
                          ? 'bg-[var(--accent-primary)] text-white shadow-xs'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                      title={`Switch to ${preset.label} camera view`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setCameraPreset('close-up');
                    triggerResetCamera();
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl atmiya-glass-interactive text-[var(--text-primary)] text-[11px] font-medium cursor-pointer"
                  title="Reset 3D camera to close-up portrait framing"
                >
                  <RotateCcw className="w-3 h-3 text-[var(--accent-primary)]" />
                  <span>Reset Camera</span>
                </button>

                {onSelectPreviewEmotion && (
                  <button
                    type="button"
                    onClick={() => setIsExpressionPanelOpen((v) => !v)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-medium transition cursor-pointer ${
                      isExpressionPanelOpen || previewEmotion
                        ? 'bg-[var(--accent-primary)] border border-[var(--accent-primary)] text-white shadow-sm'
                        : 'atmiya-glass-interactive text-[var(--text-primary)]'
                    }`}
                    title="Test 16 facial expressions & inspect GLB rig support"
                  >
                    <Smile className="w-3 h-3" />
                    <span>Expressions</span>
                  </button>
                )}

                {(onResetPose || onTriggerGesture) && (
                  <button
                    type="button"
                    onClick={handleResetFullPose}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-medium transition cursor-pointer ${
                      activeGesture !== 'none' ||
                      previewEmotion ||
                      activeHeadPose !== 'neutral' ||
                      activeArmGesture !== 'none' ||
                      activeHandPose !== 'relaxed'
                        ? 'bg-amber-500/95 hover:bg-amber-500 border border-amber-400 text-white shadow-sm'
                        : 'atmiya-glass-interactive text-[var(--text-primary)]'
                    }`}
                    title="Return expression, head, arm, and body smoothly to neutral pose"
                  >
                    <UserCheck className="w-3 h-3" />
                    <span>Neutral Pose</span>
                  </button>
                )}
              </>
            )}
          </div>
        )}

        {!isImmersive && (state === 'speaking' || state === 'preparing_audio') && onInterrupt && (
          <button
            type="button"
            onClick={onInterrupt}
            className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold rounded-full bg-rose-600/85 hover:bg-rose-500 text-white shadow-lg border border-rose-400/30 transition cursor-pointer"
          >
            <PauseCircle className="w-3.5 h-3.5" />
            <span>Interrupt</span>
          </button>
        )}

        {isExpressionPanelOpen && onSelectPreviewEmotion && !isImmersive && (
          <div className="w-full flex justify-center">
            <ExpressionPreviewDrawer
              activeEmotion={emotion}
              previewEmotion={previewEmotion}
              supportedExpressions={inspection?.supportedExpressions}
              hasGlbLoaded={assetStatus === 'ready' && Boolean(inspection)}
              verifiedSkeleton={inspection?.verifiedSkeleton}
              verifiedArmHand={inspection?.verifiedArmHand}
              verifiedFullBody={inspection?.verifiedFullBody}
              skeletonLimitations={inspection?.skeletonLimitations}
              idleMovementEnabled={idleMovementEnabled}
              idleIntensity={idleIntensity}
              activeHeadPose={activeHeadPose}
              activeArmGesture={activeArmGesture}
              activeHandPose={activeHandPose}
              onToggleIdleMovement={handleToggleIdleMovement}
              onChangeIdleIntensity={handleChangeIdleIntensity}
              onTestHeadNod={handleTestHeadNod}
              onTestHeadPose={handleTestHeadPose}
              onTriggerArmGesture={handleTriggerArmGesture}
              onResetArmPose={handleResetArmPose}
              onResetFullPose={handleResetFullPose}
              onSelectHandPose={handleSelectHandPose}
              onSelect={onSelectPreviewEmotion}
              onClose={() => setIsExpressionPanelOpen(false)}
            />
          </div>
        )}
      </div>

      {isExpressionPanelOpen && onSelectPreviewEmotion && isImmersive && (
        <div
          className="absolute top-16 right-3 z-30 w-[min(22rem,calc(100%-1.5rem))] max-h-[calc(100%-11rem)] overflow-y-auto rounded-2xl shadow-2xl"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <ExpressionPreviewDrawer
            activeEmotion={emotion}
            previewEmotion={previewEmotion}
            supportedExpressions={inspection?.supportedExpressions}
            hasGlbLoaded={assetStatus === 'ready' && Boolean(inspection)}
            verifiedSkeleton={inspection?.verifiedSkeleton}
            verifiedArmHand={inspection?.verifiedArmHand}
            verifiedFullBody={inspection?.verifiedFullBody}
            skeletonLimitations={inspection?.skeletonLimitations}
            idleMovementEnabled={idleMovementEnabled}
            idleIntensity={idleIntensity}
            activeHeadPose={activeHeadPose}
            activeArmGesture={activeArmGesture}
            activeHandPose={activeHandPose}
            onToggleIdleMovement={handleToggleIdleMovement}
            onChangeIdleIntensity={handleChangeIdleIntensity}
            onTestHeadNod={handleTestHeadNod}
            onTestHeadPose={handleTestHeadPose}
            onTriggerArmGesture={handleTriggerArmGesture}
            onResetArmPose={handleResetArmPose}
            onResetFullPose={handleResetFullPose}
            onSelectHandPose={handleSelectHandPose}
            onSelect={onSelectPreviewEmotion}
            onClose={() => setIsExpressionPanelOpen(false)}
          />
        </div>
      )}
    </div>
  );
});

RealisticAvatar.displayName = 'RealisticAvatar';
