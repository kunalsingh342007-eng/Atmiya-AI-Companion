import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import type { RoomEnvironmentId, RoomLightingMood } from '../../types/companion';
import {
  buildProceduralIblScene,
  computeContactShadowOffset,
  createContactShadowTexture,
  createProceduralFloorTexture,
  disposeProceduralIblScene,
  EnvironmentProfile,
  resolveEnvironmentProfile,
  WORLD_FLOOR_Y,
} from './environmentRegistry';

// Backward-compatible summary export used by any legacy callers inspecting room lighting tokens
export interface EnvironmentLightingPreset {
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  keyColor: string;
  keyIntensity: number;
  fillColor: string;
  fillIntensity: number;
  rimIntensity: number;
  fogColor: string;
  fogNear: number;
  fogFar: number;
  plinthTop: string;
  plinthRim: string;
  particleColor: string;
  particleOpacity: number;
}

export function getEnvironmentLightingPreset(
  environment: RoomEnvironmentId,
  isDark: boolean,
  rimAccentFallback: string
): EnvironmentLightingPreset {
  const p = resolveEnvironmentProfile(environment, isDark, { rimAccentFallback });
  return {
    hemiSky: p.hemi.sky,
    hemiGround: p.hemi.ground,
    hemiIntensity: p.hemi.intensity,
    keyColor: p.key.color,
    keyIntensity: p.key.intensity,
    fillColor: p.fill.color,
    fillIntensity: p.fill.intensity,
    rimIntensity: p.rim.intensity,
    fogColor: p.fog.color,
    fogNear: p.fog.near,
    fogFar: p.fog.far,
    plinthTop: p.floor.baseColor,
    plinthRim: p.floor.rimAccentColor,
    particleColor: p.particles.color,
    particleOpacity: p.particles.opacity,
  };
}

// Pre-allocated scratch helpers outside useFrame for zero per-frame garbage collection
const _targetColorA = new THREE.Color();
const _targetColorB = new THREE.Color();
const _targetVec = new THREE.Vector3();

interface EnvironmentLightingRigProps {
  profile: EnvironmentProfile;
  /** Companion state rim hue (listening/thinking/speaking/error). */
  stateRimColor: string;
  /** Character exposure multiplier relative to canonical baseline (keeps exposure consistent across avatars). */
  characterExposureScale: number;
  isSoftwareGl: boolean;
  prefersReducedMotion: boolean;
}

/**
 * Single authoritative lighting, shadow, fog, tone-mapping exposure, and procedural IBL controller.
 * Smoothly damps every light parameter whenever the environment changes so switching feels organic.
 */
export const EnvironmentLightingRig: React.FC<EnvironmentLightingRigProps> = React.memo(
  ({ profile, stateRimColor, characterExposureScale, isSoftwareGl, prefersReducedMotion }) => {
    const { gl, scene, invalidate } = useThree();
    const hemiRef = useRef<THREE.HemisphereLight>(null);
    const keyRef = useRef<THREE.DirectionalLight>(null);
    const fillRef = useRef<THREE.DirectionalLight>(null);
    const rimRef = useRef<THREE.DirectionalLight>(null);
    const fogRef = useRef<THREE.Fog>(null);
    const iblCacheRef = useRef<Map<string, THREE.WebGLRenderTarget>>(new Map());
    const hasMountedRef = useRef(false);
    const settlingRef = useRef(false);

    const targetExposure = useMemo(
      () => THREE.MathUtils.clamp(profile.exposure * characterExposureScale, 0.72, 1.16),
      [profile.exposure, characterExposureScale]
    );

    const blendedRimHex = useMemo(() => {
      const envRim = new THREE.Color(profile.rim.color);
      const stateRim = new THREE.Color(stateRimColor);
      envRim.lerp(stateRim, profile.rim.stateTintBlend);
      return `#${envRim.getHexString()}`;
    }, [profile.rim.color, profile.rim.stateTintBlend, stateRimColor]);

    // Procedural PMREM environment map per environment (cached up to 4 entries, zero network fetches)
    useEffect(() => {
      const cacheKey = `${profile.id}:${profile.ibl.skyColor}:${profile.ibl.groundColor}`;
      let target = iblCacheRef.current.get(cacheKey);
      if (!target) {
        try {
          const pmrem = new THREE.PMREMGenerator(gl);
          const envScene = buildProceduralIblScene(profile.ibl);
          target = pmrem.fromScene(envScene, profile.ibl.blur);
          disposeProceduralIblScene(envScene);
          pmrem.dispose();

          // Bound cache memory so frequent environment switching never grows GPU memory unboundedly
          if (iblCacheRef.current.size >= 4) {
            const oldestKey = iblCacheRef.current.keys().next().value;
            if (oldestKey && oldestKey !== cacheKey) {
              iblCacheRef.current.get(oldestKey)?.dispose();
              iblCacheRef.current.delete(oldestKey);
            }
          }
          iblCacheRef.current.set(cacheKey, target);
        } catch {
          target = undefined;
        }
      }

      if (target) {
        scene.environment = target.texture;
      }

      if (profile.opaque3DBackdrop) {
        scene.background = new THREE.Color(profile.backdropColor);
      } else {
        scene.background = null;
      }
      invalidate();
    }, [gl, scene, profile.id, profile.ibl, profile.opaque3DBackdrop, profile.backdropColor, invalidate]);

    // Dispose all cached PMREM render targets on unmount
    useEffect(() => {
      const cache = iblCacheRef.current;
      return () => {
        scene.environment = null;
        scene.background = null;
        cache.forEach((rt) => rt.dispose());
        cache.clear();
      };
    }, [scene]);

    // Snap cleanly on initial mount or when reduced motion is active; otherwise damp smoothly in useFrame
    useEffect(() => {
      if (!hasMountedRef.current || prefersReducedMotion) {
        hasMountedRef.current = true;
        settlingRef.current = false;
        gl.toneMappingExposure = targetExposure;
        if (hemiRef.current) {
          hemiRef.current.color.set(profile.hemi.sky);
          hemiRef.current.groundColor.set(profile.hemi.ground);
          hemiRef.current.intensity = profile.hemi.intensity;
        }
        if (keyRef.current) {
          keyRef.current.position.set(...profile.key.position);
          keyRef.current.color.set(profile.key.color);
          keyRef.current.intensity = profile.key.intensity;
          keyRef.current.shadow.radius = profile.shadow.radius;
        }
        if (fillRef.current) {
          fillRef.current.position.set(...profile.fill.position);
          fillRef.current.color.set(profile.fill.color);
          fillRef.current.intensity = profile.fill.intensity;
        }
        if (rimRef.current) {
          rimRef.current.position.set(...profile.rim.position);
          rimRef.current.color.set(blendedRimHex);
          rimRef.current.intensity = profile.rim.intensity;
        }
        if (fogRef.current) {
          fogRef.current.color.set(profile.fog.color);
          fogRef.current.near = profile.fog.near;
          fogRef.current.far = profile.fog.far;
        }
        invalidate();
        return;
      }

      settlingRef.current = true;
      invalidate();
    }, [profile, blendedRimHex, targetExposure, prefersReducedMotion, gl, invalidate]);

    useFrame((_, rawDelta) => {
      if (!settlingRef.current) return;
      const dt = Math.min(rawDelta, 0.1);
      const lambda = 6.5;
      const alpha = 1 - Math.exp(-lambda * dt);
      let maxErr = 0;

      const dampColor = (curr: THREE.Color, hex: string) => {
        _targetColorA.set(hex);
        const err =
          Math.abs(curr.r - _targetColorA.r) +
          Math.abs(curr.g - _targetColorA.g) +
          Math.abs(curr.b - _targetColorA.b);
        curr.lerp(_targetColorA, alpha);
        if (err > maxErr) maxErr = err;
      };

      const dampVec = (curr: THREE.Vector3, target: [number, number, number]) => {
        _targetVec.set(target[0], target[1], target[2]);
        const err = curr.distanceTo(_targetVec);
        curr.lerp(_targetVec, alpha);
        if (err > maxErr) maxErr = err;
      };

      const expErr = Math.abs(gl.toneMappingExposure - targetExposure);
      gl.toneMappingExposure = THREE.MathUtils.damp(
        gl.toneMappingExposure,
        targetExposure,
        lambda,
        dt
      );
      if (expErr > maxErr) maxErr = expErr;

      if (hemiRef.current) {
        dampColor(hemiRef.current.color, profile.hemi.sky);
        dampColor(hemiRef.current.groundColor, profile.hemi.ground);
        const e = Math.abs(hemiRef.current.intensity - profile.hemi.intensity);
        hemiRef.current.intensity = THREE.MathUtils.damp(
          hemiRef.current.intensity,
          profile.hemi.intensity,
          lambda,
          dt
        );
        if (e > maxErr) maxErr = e;
      }

      if (keyRef.current) {
        dampVec(keyRef.current.position, profile.key.position);
        dampColor(keyRef.current.color, profile.key.color);
        const e = Math.abs(keyRef.current.intensity - profile.key.intensity);
        keyRef.current.intensity = THREE.MathUtils.damp(
          keyRef.current.intensity,
          profile.key.intensity,
          lambda,
          dt
        );
        keyRef.current.shadow.radius = profile.shadow.radius;
        if (e > maxErr) maxErr = e;
      }

      if (fillRef.current) {
        dampVec(fillRef.current.position, profile.fill.position);
        dampColor(fillRef.current.color, profile.fill.color);
        const e = Math.abs(fillRef.current.intensity - profile.fill.intensity);
        fillRef.current.intensity = THREE.MathUtils.damp(
          fillRef.current.intensity,
          profile.fill.intensity,
          lambda,
          dt
        );
        if (e > maxErr) maxErr = e;
      }

      if (rimRef.current) {
        dampVec(rimRef.current.position, profile.rim.position);
        dampColor(rimRef.current.color, blendedRimHex);
        const e = Math.abs(rimRef.current.intensity - profile.rim.intensity);
        rimRef.current.intensity = THREE.MathUtils.damp(
          rimRef.current.intensity,
          profile.rim.intensity,
          lambda,
          dt
        );
        if (e > maxErr) maxErr = e;
      }

      if (fogRef.current) {
        dampColor(fogRef.current.color, profile.fog.color);
        fogRef.current.near = THREE.MathUtils.damp(
          fogRef.current.near,
          profile.fog.near,
          lambda,
          dt
        );
        fogRef.current.far = THREE.MathUtils.damp(
          fogRef.current.far,
          profile.fog.far,
          lambda,
          dt
        );
      }

      if (profile.opaque3DBackdrop && scene.background instanceof THREE.Color) {
        _targetColorB.set(profile.backdropColor);
        scene.background.lerp(_targetColorB, alpha);
      }

      if (maxErr < 0.004) {
        settlingRef.current = false;
      } else {
        invalidate();
      }
    });

    const fSize = profile.shadow.frustumHalfSize;

    return (
      <>
        <fog
          ref={fogRef}
          attach="fog"
          args={[profile.fog.color, profile.fog.near, profile.fog.far]}
        />
        <hemisphereLight
          ref={hemiRef}
          args={[profile.hemi.sky, profile.hemi.ground, profile.hemi.intensity]}
        />
        <directionalLight
          ref={keyRef}
          position={profile.key.position}
          intensity={profile.key.intensity}
          color={profile.key.color}
          castShadow={!isSoftwareGl}
          shadow-mapSize-width={profile.shadow.mapSize}
          shadow-mapSize-height={profile.shadow.mapSize}
          shadow-camera-near={0.5}
          shadow-camera-far={14}
          shadow-camera-left={-fSize}
          shadow-camera-right={fSize}
          shadow-camera-top={fSize + 0.25}
          shadow-camera-bottom={-fSize}
          shadow-bias={profile.shadow.bias}
          shadow-normalBias={profile.shadow.normalBias}
          shadow-radius={profile.shadow.radius}
        />
        <directionalLight
          ref={fillRef}
          position={profile.fill.position}
          intensity={profile.fill.intensity}
          color={profile.fill.color}
        />
        <directionalLight
          ref={rimRef}
          position={profile.rim.position}
          intensity={profile.rim.intensity}
          color={blendedRimHex}
        />
        {/* Controlled practical lights (no shadow casting for smooth laptop performance) */}
        {profile.practicals.map((p) => (
          <pointLight
            key={p.id}
            position={p.position}
            color={p.color}
            intensity={p.intensity}
            distance={p.distance}
            decay={p.decay}
          />
        ))}
      </>
    );
  }
);

EnvironmentLightingRig.displayName = 'EnvironmentLightingRig';

interface CompanionEnvironment3DProps {
  environment: RoomEnvironmentId;
  lightingMood?: RoomLightingMood;
  isDark: boolean;
  prefersReducedMotion: boolean;
  floorY?: number;
  rimAccentColor?: string;
  profile?: EnvironmentProfile;
}

const PARTICLE_COUNT = 36;

export const CompanionEnvironment3D: React.FC<CompanionEnvironment3DProps> = React.memo(
  ({
    environment,
    lightingMood,
    isDark,
    prefersReducedMotion,
    floorY = WORLD_FLOOR_Y,
    rimAccentColor = '#b5654d',
    profile: providedProfile,
  }) => {
    const { gl } = useThree();
    const profile = useMemo(
      () =>
        providedProfile ??
        resolveEnvironmentProfile(environment, isDark, {
          lightingMood,
          rimAccentFallback: rimAccentColor,
        }),
      [providedProfile, environment, isDark, lightingMood, rimAccentColor]
    );

    const pointsRef = useRef<THREE.Points>(null);

    // Procedural floor surface texture (zero external image downloads, proper sRGB & anisotropy)
    const floorTexture = useMemo(() => {
      const maxAniso = gl?.capabilities?.getMaxAnisotropy?.() ?? 4;
      return createProceduralFloorTexture(
        profile.floor.style,
        profile.floor.baseColor,
        profile.floor.secondaryColor,
        maxAniso
      );
    }, [gl, profile.floor.style, profile.floor.baseColor, profile.floor.secondaryColor]);

    useEffect(() => {
      return () => {
        floorTexture?.dispose();
      };
    }, [floorTexture]);

    // Soft radial contact shadow texture directly beneath the character's feet (works on all GPUs + SwiftShader)
    const contactShadowTexture = useMemo(() => createContactShadowTexture(), []);

    useEffect(() => {
      return () => {
        contactShadowTexture?.dispose();
      };
    }, [contactShadowTexture]);

    const [shadowOffX, shadowOffZ] = useMemo(
      () => computeContactShadowOffset(profile.key.position),
      [profile.key.position]
    );

    // Deterministic gentle floating particles (dust motes, petals, or starlight)
    const { particleGeometry, basePositions, phases } = useMemo(() => {
      const positions = new Float32Array(PARTICLE_COUNT * 3);
      const base = new Float32Array(PARTICLE_COUNT * 3);
      const phaseArr = new Float32Array(PARTICLE_COUNT);
      const isNight = profile.particles.mode === 'stars';

      for (let i = 0; i < PARTICLE_COUNT; i += 1) {
        const s1 = Math.sin(i * 12.9898 + 4.1414) * 43758.5453;
        const s2 = Math.sin(i * 78.233 + 1.981) * 29483.234;
        const s3 = Math.sin(i * 39.425 + 8.312) * 19283.141;
        const r1 = s1 - Math.floor(s1);
        const r2 = s2 - Math.floor(s2);
        const r3 = s3 - Math.floor(s3);

        const angle = r1 * Math.PI * 2;
        const radius = isNight ? 1.5 + r2 * 2.2 : 0.78 + r2 * 1.5;
        const x = Math.cos(angle) * radius;
        const z = Math.sin(angle) * radius - (isNight ? 0.9 : 0.25);
        const y = floorY + (isNight ? 0.9 + r3 * 2.4 : 0.25 + r3 * 1.95);

        positions[i * 3] = x;
        positions[i * 3 + 1] = y;
        positions[i * 3 + 2] = z;
        base[i * 3] = x;
        base[i * 3 + 1] = y;
        base[i * 3 + 2] = z;
        phaseArr[i] = r1 * Math.PI * 2;
      }

      const geom = new THREE.BufferGeometry();
      geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
      return { particleGeometry: geom, basePositions: base, phases: phaseArr };
    }, [profile.particles.mode, floorY]);

    useEffect(() => {
      return () => {
        particleGeometry.dispose();
      };
    }, [particleGeometry]);

    useFrame((state) => {
      if (prefersReducedMotion || !pointsRef.current || profile.particles.mode === 'none') return;
      const attr = pointsRef.current.geometry.getAttribute('position') as THREE.BufferAttribute;
      const t = state.clock.elapsedTime;

      for (let i = 0; i < PARTICLE_COUNT; i += 1) {
        const p = phases[i];
        const bx = basePositions[i * 3];
        const by = basePositions[i * 3 + 1];
        const bz = basePositions[i * 3 + 2];

        if (profile.particles.mode === 'petals') {
          const driftY = ((t * 0.08 + p) % 1.9) - 0.95;
          attr.setXYZ(i, bx + Math.sin(t * 0.45 + p) * 0.14, by - driftY * 0.45, bz);
        } else if (profile.particles.mode === 'stars') {
          attr.setXYZ(i, bx, by + Math.sin(t * 0.35 + p) * 0.03, bz);
        } else {
          attr.setXYZ(
            i,
            bx + Math.sin(t * 0.25 + p) * 0.06,
            by + Math.cos(t * 0.3 + p) * 0.05,
            bz
          );
        }
      }
      attr.needsUpdate = true;
    });

    const isNightSky = environment === 'night-sky' || environment === 'indigo-loft';
    const isLibrary = environment === 'library';
    const isGarden = environment === 'garden';
    const isSolarium = environment === 'cream-solarium';
    const isStudio = environment === 'neutral-studio';

    return (
      <group name={`atmiya-env-${environment}`}>
        {/* Seamless Floor & Shadow Catcher:
            - Illustrated room photos (sunlit-study, evening-lounge) already depict a real floor,
              so use an invisible shadow-catcher plane instead of overlaying a fake circular disc or plinth.
            - Procedural 3D environments render an extended grounded floor plane with no raised pedestal. */}
        {profile.hasPhotoBackdrop ? (
          <mesh
            position={[0, floorY, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
            receiveShadow
          >
            <planeGeometry args={[12, 12]} />
            <shadowMaterial
              color={isDark ? '#140c0b' : '#3a2a20'}
              transparent
              opacity={isDark ? 0.34 : 0.22}
            />
          </mesh>
        ) : (
          <mesh
            position={[0, floorY - 0.002, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
            receiveShadow
          >
            <circleGeometry args={[profile.floor.groundRadius, 64]} />
            <meshStandardMaterial
              color="#ffffff"
              map={floorTexture ?? undefined}
              roughness={profile.floor.roughness}
              metalness={profile.floor.metalness}
              envMapIntensity={profile.floor.envMapIntensity}
              transparent={profile.floor.groundOpacity < 0.999}
              opacity={profile.floor.groundOpacity}
            />
          </mesh>
        )}

        {/* Grounded dual-layer soft contact shadow directly beneath the feet:
            a soft ambient falloff offset away from the key light plus a tighter shoe-base anchor
            so the feet visibly meet the room floor on both GPU and SwiftShader. */}
        {contactShadowTexture && (
          <>
            <mesh
              position={[shadowOffX, floorY + 0.002, shadowOffZ]}
              rotation={[-Math.PI / 2, 0, 0]}
              renderOrder={1}
            >
              <planeGeometry
                args={[0.78 * profile.shadow.contactScale, 0.56 * profile.shadow.contactScale]}
              />
              <meshBasicMaterial
                map={contactShadowTexture}
                color={profile.hasPhotoBackdrop ? '#241614' : '#141014'}
                transparent
                opacity={profile.shadow.contactOpacity * 0.62}
                depthWrite={false}
                polygonOffset
                polygonOffsetFactor={-1}
                polygonOffsetUnits={-1}
              />
            </mesh>
            <mesh
              position={[shadowOffX * 0.3, floorY + 0.003, shadowOffZ * 0.3]}
              rotation={[-Math.PI / 2, 0, 0]}
              renderOrder={2}
            >
              <planeGeometry
                args={[0.42 * profile.shadow.contactScale, 0.28 * profile.shadow.contactScale]}
              />
              <meshBasicMaterial
                map={contactShadowTexture}
                color="#120b0a"
                transparent
                opacity={Math.min(0.72, profile.shadow.contactOpacity * 0.85)}
                depthWrite={false}
                polygonOffset
                polygonOffsetFactor={-2}
                polygonOffsetUnits={-2}
              />
            </mesh>
          </>
        )}

        {/* Neutral Studio: subtle seamless curved cyclorama sweep */}
        {isStudio && (
          <group position={[0, floorY, 0]}>
            <mesh position={[0, 1.9, -3.4]} receiveShadow>
              <planeGeometry args={[12, 4.4]} />
              <meshStandardMaterial
                color={profile.horizonColor}
                roughness={0.94}
                metalness={0.0}
                envMapIntensity={0.14}
              />
            </mesh>
            {/* Subtle calibration ring on the studio floor for proportion reading */}
            <mesh position={[0, 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[0.74, 0.755, 64]} />
              <meshBasicMaterial
                color={profile.floor.rimAccentColor}
                transparent
                opacity={0.35}
                depthWrite={false}
              />
            </mesh>
          </group>
        )}

        {/* Night Sky / Twilight Loft: crescent moon silhouette & grounded terrace lanterns */}
        {isNightSky && (
          <>
            <group position={[0.96, floorY + 1.62, -2.5]}>
              <mesh>
                <circleGeometry args={[0.26, 36]} />
                <meshBasicMaterial color="#fce7be" transparent opacity={0.92} />
              </mesh>
              <mesh position={[0.09, 0.05, 0.01]}>
                <circleGeometry args={[0.23, 36]} />
                <meshBasicMaterial color={profile.backdropColor} />
              </mesh>
            </group>

            {/* Terrace balustrade rail */}
            <group position={[0, floorY, -1.85]}>
              <mesh position={[0, 0.42, 0]} receiveShadow>
                <boxGeometry args={[3.4, 0.045, 0.08]} />
                <meshStandardMaterial
                  color="#2c263c"
                  roughness={0.62}
                  metalness={0.18}
                  envMapIntensity={0.35}
                />
              </mesh>
              {[-1.4, -0.7, 0, 0.7, 1.4].map((x) => (
                <mesh key={x} position={[x, 0.21, 0]}>
                  <boxGeometry args={[0.05, 0.42, 0.05]} />
                  <meshStandardMaterial
                    color="#252035"
                    roughness={0.68}
                    metalness={0.15}
                  />
                </mesh>
              ))}
            </group>

            {/* Grounded warm practical terrace lanterns */}
            {(
              [
                [-1.15, 0.35],
                [1.15, -0.55],
              ] as const
            ).map(([lx, lz]) => (
              <group key={`${lx}:${lz}`} position={[lx, floorY, lz]}>
                <mesh position={[0, 0.08, 0]} castShadow>
                  <cylinderGeometry args={[0.075, 0.095, 0.16, 12]} />
                  <meshStandardMaterial color="#362f42" roughness={0.62} metalness={0.35} />
                </mesh>
                <mesh position={[0, 0.22, 0]}>
                  <cylinderGeometry args={[0.058, 0.058, 0.13, 12]} />
                  <meshStandardMaterial
                    color="#ffe2a8"
                    emissive="#ffbd6b"
                    emissiveIntensity={1.4}
                    roughness={0.3}
                    metalness={0.0}
                  />
                </mesh>
                <mesh position={[0, 0.305, 0]}>
                  <coneGeometry args={[0.095, 0.07, 12]} />
                  <meshStandardMaterial color="#2c2638" roughness={0.55} metalness={0.42} />
                </mesh>
              </group>
            ))}
          </>
        )}

        {/* Quiet Library: walnut bookcases & grounded brass reading lamp */}
        {isLibrary && (
          <group position={[0, floorY, -1.68]}>
            {[-1.22, 1.22].map((xPos) => (
              <group key={xPos} position={[xPos, 0.9, 0]}>
                <mesh receiveShadow>
                  <boxGeometry args={[0.56, 1.8, 0.18]} />
                  <meshStandardMaterial
                    color="#3a281e"
                    roughness={0.82}
                    metalness={0.04}
                    envMapIntensity={0.22}
                  />
                </mesh>
                {[-0.48, -0.02, 0.44].map((shelfY) => (
                  <group key={shelfY} position={[0, shelfY, 0.1]}>
                    <mesh>
                      <boxGeometry args={[0.5, 0.032, 0.08]} />
                      <meshStandardMaterial color="#5e4332" roughness={0.72} metalness={0.06} />
                    </mesh>
                    {/* Subtle book spines for multi-part depth */}
                    <mesh position={[-0.14, 0.1, -0.01]}>
                      <boxGeometry args={[0.045, 0.17, 0.055]} />
                      <meshStandardMaterial color="#6e3f3b" roughness={0.84} metalness={0.02} />
                    </mesh>
                    <mesh position={[-0.08, 0.085, -0.01]}>
                      <boxGeometry args={[0.04, 0.14, 0.05]} />
                      <meshStandardMaterial color="#4f5f47" roughness={0.84} metalness={0.02} />
                    </mesh>
                    <mesh position={[0.1, 0.095, -0.01]}>
                      <boxGeometry args={[0.05, 0.16, 0.055]} />
                      <meshStandardMaterial color="#8f6b47" roughness={0.8} metalness={0.05} />
                    </mesh>
                  </group>
                ))}
              </group>
            ))}
            {/* Slender brass floor lamp matching the library key practical */}
            <group position={[-1.08, 0, 0.85]}>
              <mesh position={[0, 0.02, 0]}>
                <cylinderGeometry args={[0.12, 0.14, 0.04, 16]} />
                <meshStandardMaterial color="#7d6034" roughness={0.42} metalness={0.68} />
              </mesh>
              <mesh position={[0, 0.56, 0]}>
                <cylinderGeometry args={[0.014, 0.018, 1.08, 10]} />
                <meshStandardMaterial color="#9e7a44" roughness={0.36} metalness={0.72} />
              </mesh>
              <mesh position={[0, 1.06, 0]}>
                <cylinderGeometry args={[0.1, 0.17, 0.18, 16, 1, true]} />
                <meshStandardMaterial
                  color="#f5dcad"
                  emissive="#ffca80"
                  emissiveIntensity={isDark ? 1.1 : 0.45}
                  roughness={0.85}
                  side={THREE.DoubleSide}
                />
              </mesh>
            </group>
          </group>
        )}

        {/* Blossom Garden: botanical trellis arch & stone lanterns */}
        {isGarden && (
          <group position={[0, floorY, -1.55]}>
            <mesh>
              <torusGeometry args={[1.32, 0.032, 10, 48, Math.PI]} />
              <meshStandardMaterial
                color="#6f8463"
                roughness={0.74}
                metalness={0.12}
                envMapIntensity={0.2}
              />
            </mesh>
            {[-1.32, 1.32].map((xPos) => (
              <mesh key={xPos} position={[xPos, 0.06, 0]}>
                <cylinderGeometry args={[0.07, 0.09, 0.12, 12]} />
                <meshStandardMaterial color="#787d72" roughness={0.9} metalness={0.0} />
              </mesh>
            ))}
            {[-1.24, 1.24].map((xPos) => (
              <group key={xPos} position={[xPos, 0, 0.25]}>
                <mesh position={[0, 0.09, 0]}>
                  <cylinderGeometry args={[0.075, 0.098, 0.18, 12]} />
                  <meshStandardMaterial color="#4e4740" roughness={0.72} metalness={0.22} />
                </mesh>
                <mesh position={[0, 0.2, 0]}>
                  <sphereGeometry args={[0.052, 12, 10]} />
                  <meshStandardMaterial
                    color="#ffe8bd"
                    emissive="#ffd08a"
                    emissiveIntensity={isDark ? 1.2 : 0.35}
                    roughness={0.4}
                  />
                </mesh>
              </group>
            ))}
          </group>
        )}

        {/* Cream Solarium: airy arched glasshouse framing */}
        {isSolarium && (
          <group position={[0, floorY, -1.65]}>
            <mesh>
              <torusGeometry args={[1.36, 0.03, 10, 48, Math.PI]} />
              <meshStandardMaterial
                color="#bfa084"
                roughness={0.68}
                metalness={0.18}
                envMapIntensity={0.3}
              />
            </mesh>
            {[-1.36, 1.36].map((xPos) => (
              <mesh key={xPos} position={[xPos, 0.12, 0]}>
                <cylinderGeometry args={[0.06, 0.08, 0.24, 14]} />
                <meshStandardMaterial color="#ccb6a2" roughness={0.82} metalness={0.05} />
              </mesh>
            ))}
          </group>
        )}

        {/* Lightweight Ambient Particles (dust motes / petals / stars; omitted in Neutral Studio) */}
        {profile.particles.mode !== 'none' && (
          <points ref={pointsRef} geometry={particleGeometry}>
            <pointsMaterial
              color={profile.particles.color}
              size={profile.particles.size}
              transparent
              opacity={profile.particles.opacity}
              depthWrite={false}
              sizeAttenuation
            />
          </points>
        )}
      </group>
    );
  }
);

CompanionEnvironment3D.displayName = 'CompanionEnvironment3D';
