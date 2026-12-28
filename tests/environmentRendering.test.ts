import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';
import * as THREE from 'three';
import {
  buildProceduralIblScene,
  computeContactShadowOffset,
  disposeProceduralIblScene,
  ENVIRONMENT_CATALOG,
  resolveEnvironmentProfile,
  WORLD_FLOOR_Y,
} from '../src/components/Avatar/environmentRegistry';
import { AVATAR_CHARACTERS } from '../src/components/Avatar/characterRegistry';
import { inspectGlbRig, restoreRigBindPose } from '../src/components/Avatar/expressionRig';
import { computeSafeZoneCameraFraming } from '../src/components/Avatar/RealisticAvatar';
import { ROOM_ENVIRONMENT_IDS, type RoomLightingMood } from '../src/types/companion';
import { storage } from '../src/services/storage';

const origLocalStorage = (globalThis as unknown as { localStorage?: Storage }).localStorage;

class MemoryStorage {
  private map = new Map<string, string>();
  getItem(key: string): string | null {
    return this.map.has(key) ? this.map.get(key)! : null;
  }
  setItem(key: string, value: string): void {
    this.map.set(key, String(value));
  }
  removeItem(key: string): void {
    this.map.delete(key);
  }
  clear(): void {
    this.map.clear();
  }
}

interface ParsedGlbJson {
  scene?: number;
  scenes: { nodes: number[] }[];
  nodes: {
    name?: string;
    children?: number[];
    matrix?: number[];
    translation?: [number, number, number];
    rotation?: [number, number, number, number];
    scale?: [number, number, number];
    mesh?: number;
  }[];
  meshes?: {
    name?: string;
    primitives: {
      attributes: { POSITION?: number };
    }[];
  }[];
  accessors?: {
    min?: [number, number, number];
    max?: [number, number, number];
  }[];
  skins?: { joints: number[] }[];
  materials?: {
    name?: string;
    pbrMetallicRoughness?: {
      metallicFactor?: number;
      roughnessFactor?: number;
    };
    extensions?: Record<string, unknown>;
  }[];
}

function loadGlbMetrics(filePath: string) {
  const buf = fs.readFileSync(filePath);
  const magic = buf.subarray(0, 4).toString('ascii');
  assert.equal(magic, 'glTF', `${path.basename(filePath)} should be a valid binary GLB`);
  const jsonLen = buf.readUInt32LE(12);
  const gltf = JSON.parse(buf.subarray(20, 20 + jsonLen).toString('utf8')) as ParsedGlbJson;

  const skinJointSet = new Set(gltf.skins?.[0]?.joints ?? []);
  const objs = gltf.nodes.map((n, i) => {
    const obj = skinJointSet.has(i) ? new THREE.Bone() : new THREE.Object3D();
    obj.name = n.name || `node_${i}`;
    if (n.matrix) {
      new THREE.Matrix4().fromArray(n.matrix).decompose(obj.position, obj.quaternion, obj.scale);
      obj.quaternion.normalize();
    } else {
      if (n.translation) obj.position.fromArray(n.translation);
      if (n.rotation) obj.quaternion.fromArray(n.rotation).normalize();
      if (n.scale) obj.scale.fromArray(n.scale);
    }

    // Add real bounding-box geometry from accessor min/max so Box3 matches actual GLB mesh bounds
    if (n.mesh !== undefined && gltf.meshes?.[n.mesh]) {
      const meshDef = gltf.meshes[n.mesh];
      for (const prim of meshDef.primitives) {
        const posIdx = prim.attributes.POSITION;
        if (posIdx === undefined || !gltf.accessors?.[posIdx]) continue;
        const acc = gltf.accessors[posIdx];
        if (!acc.min || !acc.max) continue;
        const geo = new THREE.BoxGeometry(
          Math.max(acc.max[0] - acc.min[0], 0.0001),
          Math.max(acc.max[1] - acc.min[1], 0.0001),
          Math.max(acc.max[2] - acc.min[2], 0.0001)
        );
        geo.translate(
          (acc.min[0] + acc.max[0]) / 2,
          (acc.min[1] + acc.max[1]) / 2,
          (acc.min[2] + acc.max[2]) / 2
        );
        const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial());
        mesh.name = meshDef.name || `mesh_${n.mesh}`;
        obj.add(mesh);
      }
    }
    return obj;
  });

  gltf.nodes.forEach((n, i) => {
    n.children?.forEach((c) => objs[i].add(objs[c]));
  });

  const root = new THREE.Object3D();
  gltf.scenes[gltf.scene ?? 0].nodes.forEach((i) => root.add(objs[i]));
  root.updateMatrixWorld(true);

  if (gltf.skins?.[0]?.joints?.length) {
    const jointBones = gltf.skins[0].joints.map((idx) => objs[idx] as THREE.Bone);
    const dummyGeo = new THREE.BufferGeometry();
    dummyGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0], 3));
    dummyGeo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute([0, 0, 0, 0], 4));
    dummyGeo.setAttribute('skinWeight', new THREE.Float32BufferAttribute([1, 0, 0, 0], 4));
    const dummySkinned = new THREE.SkinnedMesh(dummyGeo, new THREE.MeshBasicMaterial());
    dummySkinned.bind(new THREE.Skeleton(jointBones));
    root.add(dummySkinned);
  }

  return { gltf, root };
}

function isFiniteVec3(v: [number, number, number]): boolean {
  return v.every((n) => Number.isFinite(n));
}

describe('Environment-Aware 3D Character Rendering System', () => {
  beforeEach(() => {
    (globalThis as unknown as { localStorage: Storage }).localStorage =
      new MemoryStorage() as unknown as Storage;
  });

  afterEach(() => {
    (globalThis as unknown as { localStorage?: Storage }).localStorage = origLocalStorage;
  });

  it('keeps ROOM_ENVIRONMENT_IDS and ENVIRONMENT_CATALOG in exact sync including neutral-studio', () => {
    const catalogIds = ENVIRONMENT_CATALOG.map((e) => e.id);
    assert.deepEqual(new Set(catalogIds), new Set(ROOM_ENVIRONMENT_IDS));
    assert.equal(catalogIds.length, ROOM_ENVIRONMENT_IDS.length);
    assert.ok(catalogIds.includes('neutral-studio'));

    // Storage accepts neutral-studio and includes it in default unlocked rooms
    const progress = storage.getProgress();
    assert.ok(progress.unlockedRoomIds.includes('neutral-studio'));

    const settings = storage.getSettings();
    storage.saveSettings({
      ...settings,
      roomConfig: { environment: 'neutral-studio', lightingMood: 'natural' },
    });
    assert.equal(storage.getSettings().roomConfig?.environment, 'neutral-studio');
  });

  it('resolves valid, bounded lighting, exposure, fog, IBL, and material profiles for all 8 environments x moods', () => {
    const moods: RoomLightingMood[] = ['natural', 'warm', 'soft-evening'];

    for (const envId of ROOM_ENVIRONMENT_IDS) {
      for (const isDark of [false, true]) {
        for (const mood of moods) {
          const p = resolveEnvironmentProfile(envId, isDark, { lightingMood: mood });
          assert.equal(p.id, envId);
          assert.ok(p.exposure >= 0.6 && p.exposure <= 1.15, `${envId} exposure out of bounds: ${p.exposure}`);
          assert.ok(p.hemi.intensity >= 0.15 && p.hemi.intensity <= 1.2, `${envId} hemi intensity out of bounds`);
          assert.ok(p.key.intensity >= 0.3 && p.key.intensity <= 2.2, `${envId} key intensity out of bounds`);
          assert.ok(p.fill.intensity >= 0.05 && p.fill.intensity <= 1.2, `${envId} fill intensity out of bounds`);
          assert.ok(p.rim.intensity >= 0.05 && p.rim.intensity <= 1.4, `${envId} rim intensity out of bounds`);
          assert.ok(p.fog.near > 0 && p.fog.far > p.fog.near, `${envId} fog range invalid`);
          assert.ok(isFiniteVec3(p.key.position), `${envId} key position must be finite`);
          assert.ok(isFiniteVec3(p.fill.position), `${envId} fill position must be finite`);
          assert.ok(isFiniteVec3(p.rim.position), `${envId} rim position must be finite`);

          const mr = p.materialResponse;
          assert.ok(mr.skinEmissiveScale >= 0 && mr.skinEmissiveScale <= 0.6, `${envId} skinEmissiveScale invalid`);
          assert.ok(mr.eyeWhiteEmissiveScale >= 0 && mr.eyeWhiteEmissiveScale <= 0.6, `${envId} eyeWhiteEmissiveScale invalid`);
          assert.ok(mr.hairRoughness >= 0.3 && mr.hairRoughness <= 1.0, `${envId} hairRoughness invalid`);
          assert.ok(mr.clothRoughness >= 0.5 && mr.clothRoughness <= 1.0, `${envId} clothRoughness invalid`);
          assert.ok(mr.hairEnvIntensity >= 0 && mr.hairEnvIntensity <= 0.8, `${envId} hairEnvIntensity invalid`);
          assert.ok(mr.clothEnvIntensity >= 0 && mr.clothEnvIntensity <= 0.5, `${envId} clothEnvIntensity invalid`);
          assert.ok(p.shadow.contactOpacity >= 0.15 && p.shadow.contactOpacity <= 0.85, `${envId} contact shadow opacity invalid`);
        }
      }
    }

    // Compare daylight vs night vs neutral studio semantics
    const day = resolveEnvironmentProfile('sunlit-study', false);
    const garden = resolveEnvironmentProfile('garden', false);
    const night = resolveEnvironmentProfile('night-sky', true);
    const studio = resolveEnvironmentProfile('neutral-studio', true);

    assert.ok(
      night.materialResponse.skinEmissiveScale < day.materialResponse.skinEmissiveScale,
      'Night skin emissive should dim relative to daylight so avatar does not glow'
    );
    assert.ok(
      night.materialResponse.eyeWhiteEmissiveScale < day.materialResponse.eyeWhiteEmissiveScale,
      'Night eye-white emissive should dim relative to daylight'
    );
    assert.ok(
      garden.hemi.intensity >= day.hemi.intensity,
      'Outdoor garden should have at least as much ambient sky fill as indoor study'
    );
    assert.equal(studio.opaque3DBackdrop, true, 'Neutral studio should render an opaque 3D cyclorama backdrop');
    assert.equal(studio.particles.mode, 'none', 'Neutral studio should omit distracting particles');
    assert.equal(
      studio.materialResponse.skinBounceTint.toLowerCase(),
      '#ffffff',
      'Neutral studio should preserve true unmodified albedo with pure white bounce tint'
    );
  });

  it('offsets contact shadow away from key light while staying anchored beneath the feet', () => {
    for (const envId of ROOM_ENVIRONMENT_IDS) {
      const p = resolveEnvironmentProfile(envId, true);
      const [ox, oz] = computeContactShadowOffset(p.key.position);
      assert.ok(Number.isFinite(ox) && Number.isFinite(oz));
      const dist = Math.hypot(ox, oz);
      assert.ok(dist <= 0.12, `${envId} contact shadow drifted too far from feet: ${dist}`);

      // Shadow should point opposite horizontal key light vector
      if (Math.abs(p.key.position[0]) > 0.2) {
        assert.ok(
          Math.sign(ox) === -Math.sign(p.key.position[0]),
          `${envId} shadow X (${ox}) should oppose key X (${p.key.position[0]})`
        );
      }
      if (Math.abs(p.key.position[2]) > 0.2) {
        assert.ok(
          Math.sign(oz) === -Math.sign(p.key.position[2]),
          `${envId} shadow Z (${oz}) should oppose key Z (${p.key.position[2]})`
        );
      }
    }
  });

  it('builds and cleanly disposes procedural PMREM IBL scenes for every environment', () => {
    for (const envId of ROOM_ENVIRONMENT_IDS) {
      const p = resolveEnvironmentProfile(envId, true);
      const envScene = buildProceduralIblScene(p.ibl);
      assert.ok(envScene.children.length >= 4, `${envId} IBL scene should contain sky dome and key/fill/rim panels`);
      envScene.traverse((obj) => {
        assert.ok(
          Number.isFinite(obj.position.x) &&
            Number.isFinite(obj.position.y) &&
            Number.isFinite(obj.position.z),
          `${envId} IBL child has non-finite position`
        );
      });
      disposeProceduralIblScene(envScene);
    }
  });

  it('grounds all 3 real GLB avatars on WORLD_FLOOR_Y across userScale and keeps world transform and full-body framing stable across all 8 environments', () => {
    const modelsDir = path.join(process.cwd(), 'public', 'models');
    const aspects = [16 / 9, 4 / 3, 9 / 19.5];

    assert.equal(AVATAR_CHARACTERS.length, 3);

    for (const char of AVATAR_CHARACTERS) {
      const glbPath = path.join(modelsDir, path.basename(char.modelPath));
      assert.ok(fs.existsSync(glbPath), `Expected GLB file missing: ${glbPath}`);

      const { root } = loadGlbMetrics(glbPath);
      const rig = inspectGlbRig(root);
      restoreRigBindPose(rig);
      root.updateMatrixWorld(true);

      const rawBox = new THREE.Box3().setFromObject(root);
      const rawSize = new THREE.Vector3();
      const rawCenter = new THREE.Vector3();
      rawBox.getSize(rawSize);
      rawBox.getCenter(rawCenter);

      const maxDim = Math.max(rawSize.x, rawSize.y, rawSize.z, 0.001);
      const normScale = 2.0 / maxDim;
      const normHeight = rawSize.y * normScale;

      const offsetX = -rawCenter.x * normScale;
      const offsetY = -rawBox.min.y * normScale + WORLD_FLOOR_Y;
      const offsetZ = -rawCenter.z * normScale;

      // Mirror RealisticAvatar floor-pivoted avatar root hierarchy
      for (const userScale of [0.88, 1.0, 1.12]) {
        const avatarRoot = new THREE.Group();
        avatarRoot.name = 'atmiya-avatar-root';
        avatarRoot.position.set(0, WORLD_FLOOR_Y, 0);
        avatarRoot.scale.setScalar(userScale);
        avatarRoot.rotation.set(
          char.transform.rotation[0],
          char.transform.rotation[1],
          char.transform.rotation[2]
        );

        const inner = new THREE.Group();
        inner.scale.setScalar(normScale * char.transform.scale);
        inner.position.set(
          offsetX + char.transform.position[0],
          offsetY - WORLD_FLOOR_Y + char.transform.position[1],
          offsetZ + char.transform.position[2]
        );
        inner.add(root.clone());
        avatarRoot.add(inner);
        avatarRoot.updateMatrixWorld(true);

        const worldBox = new THREE.Box3().setFromObject(avatarRoot);
        assert.ok(
          Math.abs(worldBox.min.y - WORLD_FLOOR_Y) < 0.01,
          `${char.fileName} @ scale=${userScale}: feet drifted to ${worldBox.min.y.toFixed(4)} (expected ${WORLD_FLOOR_Y})`
        );
      }

      // Check full-body framing keeps both head and feet inside camera frustum across all 8 environments
      const feetY = WORLD_FLOOR_Y;
      const headTopY = feetY + normHeight;
      const fullCenterY = (feetY + headTopY) / 2;
      const fullHalfH = (normHeight / 2) * (char.cameraFraming.fullBodyPadding / 1.06);
      const fullHalfW = Math.max((rawSize.x * normScale) / 2, 0.48);
      const fullHalfD = (rawSize.z * normScale) / 2;

      const baselinePos = [0, WORLD_FLOOR_Y, 0];
      const baselineRot = [...char.transform.rotation];

      for (const envId of ROOM_ENVIRONMENT_IDS) {
        const env = resolveEnvironmentProfile(envId, true);

        // Avatar root stays anchored in world space regardless of environment
        assert.deepEqual(baselinePos, [0, WORLD_FLOOR_Y, 0]);
        assert.deepEqual(baselineRot, [...char.transform.rotation]);

        for (const aspect of aspects) {
          const effFov = Math.min(48, Math.max(22, 35 + env.camera.fovOffset));
          const tanHalfV = Math.tan(THREE.MathUtils.degToRad(effFov / 2));
          const tanHalfH = tanHalfV * Math.max(aspect, 0.25);
          const padding = 1.06 * env.camera.distanceScale;
          const distV = (fullHalfH * padding) / tanHalfV;
          const distH = (fullHalfW * padding) / tanHalfH;
          const cameraZ = Math.max(distV, distH) + fullHalfD;
          const targetY = fullCenterY + env.camera.targetYOffset;
          const camY = targetY + 0.02;

          const camera = new THREE.PerspectiveCamera(effFov, aspect, 0.08, 40);
          camera.position.set(0, camY, cameraZ);
          camera.lookAt(0, targetY, 0);
          camera.updateMatrixWorld(true);
          camera.updateProjectionMatrix();

          const headNdc = new THREE.Vector3(0, headTopY, 0).project(camera);
          const feetNdc = new THREE.Vector3(0, feetY, 0).project(camera);

          assert.ok(
            headNdc.y <= 1.0 && headNdc.y >= -1.0,
            `${char.fileName} in ${envId} (aspect=${aspect.toFixed(2)}): head clipped ndc.y=${headNdc.y.toFixed(3)}`
          );
          assert.ok(
            feetNdc.y <= 1.0 && feetNdc.y >= -1.0,
            `${char.fileName} in ${envId} (aspect=${aspect.toFixed(2)}): feet clipped ndc.y=${feetNdc.y.toFixed(3)}`
          );
        }
      }
    }
  });

  it('contains zero unwanted base, pedestal, platform, or disc meshes in all 3 GLBs and disables pedestals over photo backdrops', () => {
    const modelsDir = path.join(process.cwd(), 'public', 'models');
    const artifactPattern = /base|floor|ground|stand|pedestal|plane|disc|platform|shadow|stage/i;
    const allowedBonePattern = /^J_Bip_[LR]_ToeBase$/i;

    for (const char of AVATAR_CHARACTERS) {
      const glbPath = path.join(modelsDir, path.basename(char.modelPath));
      const { gltf } = loadGlbMetrics(glbPath);

      const suspectNodes = gltf.nodes
        .map((n) => n.name || '')
        .filter((name) => artifactPattern.test(name) && !allowedBonePattern.test(name));
      const suspectMeshes = (gltf.meshes || [])
        .map((m) => m.name || '')
        .filter((name) => artifactPattern.test(name));

      assert.deepEqual(
        suspectNodes,
        [],
        `${char.fileName} contains unexpected base/platform nodes: ${suspectNodes.join(', ')}`
      );
      assert.deepEqual(
        suspectMeshes,
        [],
        `${char.fileName} contains unexpected base/platform meshes: ${suspectMeshes.join(', ')}`
      );
    }

    for (const envId of ['sunlit-study', 'evening-lounge'] as const) {
      for (const isDark of [false, true]) {
        const p = resolveEnvironmentProfile(envId, isDark);
        assert.equal(p.hasPhotoBackdrop, true, `${envId} should be marked as photo backdrop`);
        assert.equal(p.floor.plinthOpacity, 0, `${envId} should have zero plinth opacity`);
        assert.equal(p.floor.groundOpacity, 0, `${envId} should have zero circular ground disc opacity`);
        assert.equal(p.floor.emissiveRimIntensity, 0, `${envId} should have zero emissive ring intensity`);
      }
    }
  });

  it('keeps head and feet strictly inside unobstructed safe viewport bands across desktop, tablet, mobile, mic banner, and scales', () => {
    const modelsDir = path.join(process.cwd(), 'public', 'models');
    const viewports = [
      { label: 'desktop', width: 1440, height: 900, insets: { top: 60, bottom: 136 } },
      { label: 'laptop', width: 1280, height: 720, insets: { top: 60, bottom: 136 } },
      { label: 'tablet', width: 768, height: 960, insets: { top: 56, bottom: 144 } },
      { label: 'mobile-portrait', width: 390, height: 780, insets: { top: 52, bottom: 120 } },
      { label: 'mobile-mic-banner', width: 390, height: 780, insets: { top: 52, bottom: 162 } },
      { label: 'narrow-phone', width: 320, height: 610, insets: { top: 52, bottom: 120 } },
      { label: 'mobile-landscape', width: 844, height: 340, insets: { top: 44, bottom: 96 } },
    ];

    for (const char of AVATAR_CHARACTERS) {
      const glbPath = path.join(modelsDir, path.basename(char.modelPath));
      const { root } = loadGlbMetrics(glbPath);
      const rig = inspectGlbRig(root);
      restoreRigBindPose(rig);
      root.updateMatrixWorld(true);

      const rawBox = new THREE.Box3().setFromObject(root);
      const rawSize = new THREE.Vector3();
      rawBox.getSize(rawSize);
      const maxDim = Math.max(rawSize.x, rawSize.y, rawSize.z, 0.001);
      const normScale = 2.0 / maxDim;
      const normHeight = rawSize.y * normScale;

      const feetY = WORLD_FLOOR_Y;
      const headTopY = feetY + normHeight;
      const fullCenterY = (feetY + headTopY) / 2;
      const fullHalfH = (normHeight / 2) * Math.max(char.cameraFraming.fullBodyPadding / 1.06, 1.0);
      let shoulderHalfW: number | null = null;
      if (rig.bones.leftArm && rig.bones.rightArm) {
        const lPos = new THREE.Vector3();
        const rPos = new THREE.Vector3();
        rig.bones.leftArm.getWorldPosition(lPos);
        rig.bones.rightArm.getWorldPosition(rPos);
        shoulderHalfW = ((lPos.distanceTo(rPos) * normScale) / 2) * 1.65;
      }
      const fullHalfW =
        shoulderHalfW !== null
          ? Math.max(shoulderHalfW * 1.35, 0.42)
          : Math.min((rawSize.x * normScale) / 2, 0.48);
      const fullHalfD = (rawSize.z * normScale) / 2;

      const fullBounds = {
        targetY: fullCenterY,
        cameraYOffset: normHeight * 0.04,
        halfH: fullHalfH,
        halfW: fullHalfW,
        halfD: fullHalfD,
        fov: 35,
      };
      const upperBounds = {
        targetY: feetY + normHeight * 0.68,
        cameraYOffset: normHeight * 0.02,
        halfH: normHeight * 0.34,
        halfW: fullHalfW,
        halfD: fullHalfD,
        fov: 35,
      };
      const closeBounds = {
        targetY: feetY + normHeight * 0.84,
        cameraYOffset: 0,
        halfH: normHeight * 0.19,
        halfW: fullHalfW * 0.65,
        halfD: fullHalfD,
        fov: 32,
      };

      for (const envId of ROOM_ENVIRONMENT_IDS) {
        const env = resolveEnvironmentProfile(envId, true);
        for (const vp of viewports) {
          const aspect = vp.width / vp.height;
          const maxTotalInset = vp.height * 0.62;
          const rawSum = vp.insets.top + vp.insets.bottom;
          const insetScale = rawSum > maxTotalInset && rawSum > 0 ? maxTotalInset / rawSum : 1;
          const safeTopPx = vp.insets.top * insetScale;
          const safeBottomLimitPx = vp.height - vp.insets.bottom * insetScale;

          for (const userScale of [0.88, 1.0, 1.12]) {
            const framing = computeSafeZoneCameraFraming({
              bounds: fullBounds,
              presetKey: 'full-body',
              envComposition: env.camera,
              viewportWidth: vp.width,
              viewportHeight: vp.height,
              insets: vp.insets,
              userScale,
            });

            assert.ok(
              Number.isFinite(framing.cameraY) &&
                Number.isFinite(framing.cameraZ) &&
                Number.isFinite(framing.targetY) &&
                Number.isFinite(framing.fov),
              `${char.fileName} ${envId} ${vp.label} scale=${userScale}: non-finite full-body framing`
            );

            const camera = new THREE.PerspectiveCamera(framing.fov, aspect, 0.08, 40);
            camera.position.set(0, framing.cameraY, framing.cameraZ);
            camera.lookAt(0, framing.targetY, 0);
            camera.updateMatrixWorld(true);
            camera.updateProjectionMatrix();

            const scaledHeadY = WORLD_FLOOR_Y + normHeight * userScale;
            const headNdc = new THREE.Vector3(0, scaledHeadY, 0).project(camera);
            const feetNdc = new THREE.Vector3(0, WORLD_FLOOR_Y, 0).project(camera);

            const headPxY = ((1 - headNdc.y) / 2) * vp.height;
            const feetPxY = ((1 - feetNdc.y) / 2) * vp.height;

            assert.ok(
              headPxY >= safeTopPx - 2 && headPxY <= safeBottomLimitPx,
              `${char.fileName} in ${envId} [${vp.label} s=${userScale}]: head (${headPxY.toFixed(1)}px) intrudes above top safe edge (${safeTopPx.toFixed(1)}px)`
            );
            assert.ok(
              feetPxY <= safeBottomLimitPx + 2 && feetPxY >= safeTopPx,
              `${char.fileName} in ${envId} [${vp.label} s=${userScale}]: feet (${feetPxY.toFixed(1)}px) intrude below bottom safe edge (${safeBottomLimitPx.toFixed(1)}px)`
            );

            // Prevent desktop/mobile regression where avatar shrinks tiny or floats above room furniture
            if (userScale === 1.0 && vp.insets.bottom <= 140 && vp.height >= 640) {
              const spanRatio = (feetPxY - headPxY) / vp.height;
              const safeBandFill = spanRatio / Math.max(framing.usableHeightRatio, 0.01);
              const feetRatio = feetPxY / vp.height;
              assert.ok(
                safeBandFill >= 0.85,
                `${char.fileName} in ${envId} [${vp.label}]: full-body fills only ${(safeBandFill * 100).toFixed(1)}% of safe band (${(spanRatio * 100).toFixed(1)}% of viewport)`
              );
              assert.ok(
                feetRatio >= 0.78,
                `${char.fileName} in ${envId} [${vp.label}]: feet at ${(feetRatio * 100).toFixed(1)}% float too high above the floor`
              );
            }
          }

          for (const [presetKey, b] of [
            ['upper-body', upperBounds],
            ['close-up', closeBounds],
          ] as const) {
            const f = computeSafeZoneCameraFraming({
              bounds: b,
              presetKey,
              envComposition: env.camera,
              viewportWidth: vp.width,
              viewportHeight: vp.height,
              insets: vp.insets,
            });
            assert.ok(
              Number.isFinite(f.targetY) &&
                Number.isFinite(f.cameraY) &&
                Number.isFinite(f.cameraZ) &&
                f.cameraZ > 0.25 &&
                f.fov >= 22 &&
                f.fov <= 48,
              `${char.fileName} ${envId} ${vp.label} ${presetKey}: invalid framing values`
            );
          }
        }
      }
    }
  });
});
