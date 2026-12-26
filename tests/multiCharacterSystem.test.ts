import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, beforeEach, describe, it } from 'node:test';
import * as THREE from 'three';
import {
  AVATAR_CHARACTERS,
  CHARACTER_OUTFIT_SLOTS,
  DEFAULT_CHARACTER_ID,
  formatBytesCompact,
  getCharacterById,
  getCharacterModelUrl,
  getDefaultCharacter,
  getMotionSettingsForCharacter,
  getOutfitTintsForCharacter,
  isValidCharacterId,
  resolveCharacterOrFallback,
  sanitizeAllCharacterOutfitTints,
  sanitizeCharacterMotionSettings,
  sanitizeCharacterOutfitConfig,
  sanitizeCharacterPreferences,
} from '../src/components/Avatar/characterRegistry';
import { getEnvironmentLightingPreset } from '../src/components/Avatar/CompanionEnvironment3D';
import { ROOM_ENVIRONMENT_IDS } from '../src/types/companion';
import {
  createRigRuntime,
  inspectGlbRig,
  setAnimationSpeed,
  setAutoBlinkEnabled,
  setMotionIntensity,
  updateExpressionRig,
  updateHeadNeckRig,
} from '../src/components/Avatar/expressionRig';
import { storage } from '../src/services/storage';

const origLocalStorage = (globalThis as { localStorage?: Storage }).localStorage;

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

interface GltfBufferView {
  buffer?: number;
  byteOffset?: number;
  byteLength: number;
}

interface GltfJson {
  extensionsUsed?: string[];
  extensionsRequired?: string[];
  skins?: Array<{ joints: number[] }>;
  meshes?: Array<{ name?: string; primitives?: Array<{ targets?: unknown[] }> }>;
  animations?: unknown[];
  nodes?: Array<{ name?: string }>;
  bufferViews?: GltfBufferView[];
  buffers?: Array<{ byteLength: number }>;
}

const VROID_MORPH_NAMES = [
  'Fcl_ALL_Neutral',
  'Fcl_BRW_Angry',
  'Fcl_BRW_Fun',
  'Fcl_BRW_Joy',
  'Fcl_BRW_Sorrow',
  'Fcl_BRW_Surprised',
  'Fcl_EYE_Close_L',
  'Fcl_EYE_Close_R',
  'Fcl_EYE_Joy_L',
  'Fcl_EYE_Joy_R',
  'Fcl_EYE_Surprised',
  'Fcl_MTH_Close',
  'Fcl_MTH_Fun',
  'Fcl_MTH_Joy',
  'Fcl_MTH_Sorrow',
  'Fcl_MTH_A',
  'Fcl_MTH_I',
  'Fcl_MTH_U',
  'Fcl_MTH_E',
  'Fcl_MTH_O',
];

function createBone(name: string, parent: THREE.Object3D | null, x = 0, y = 0, z = 0): THREE.Object3D {
  const bone = new THREE.Object3D();
  bone.name = name;
  bone.position.set(x, y, z);
  if (parent) parent.add(bone);
  return bone;
}

function buildMinimalVroidScene() {
  const root = new THREE.Object3D();
  const hips = createBone('J_Bip_C_Hips', root, 0, 0.89, 0);
  const spine = createBone('J_Bip_C_Spine', hips, 0, 0.06, 0);
  const chest = createBone('J_Bip_C_Chest', spine, 0, 0.1, 0);
  const upperChest = createBone('J_Bip_C_UpperChest', chest, 0, 0.1, 0);
  const neck = createBone('J_Bip_C_Neck', upperChest, 0, 0.12, 0);
  const head = createBone('J_Bip_C_Head', neck, 0, 0.07, 0);
  createBone('J_Adj_L_FaceEye', head, 0.015, 0.06, 0.02);
  createBone('J_Adj_R_FaceEye', head, -0.015, 0.06, 0.02);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0], 3));
  const faceMesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial());
  faceMesh.name = 'Face';
  faceMesh.morphTargetDictionary = Object.fromEntries(VROID_MORPH_NAMES.map((n, i) => [n, i]));
  faceMesh.morphTargetInfluences = new Array(VROID_MORPH_NAMES.length).fill(0);
  root.add(faceMesh);
  root.updateMatrixWorld(true);

  return { root, faceMesh };
}

describe('Multi-Character 3D Avatar System', () => {
  beforeEach(() => {
    (globalThis as unknown as { localStorage?: MemoryStorage }).localStorage = new MemoryStorage();
  });

  afterEach(() => {
    (globalThis as { localStorage?: Storage }).localStorage = origLocalStorage;
  });

  it('validates all 3 GLB files on disk (magic, v2, exact byte sizes, BIN bounds, rig counts)', () => {
    const modelsDir = path.join(process.cwd(), 'public', 'models');
    assert.equal(AVATAR_CHARACTERS.length, 3);

    for (const character of AVATAR_CHARACTERS) {
      const fullPath = path.join(modelsDir, character.fileName);
      assert.ok(fs.existsSync(fullPath), `Missing GLB file: ${fullPath}`);

      const stat = fs.statSync(fullPath);
      assert.equal(
        stat.size,
        character.capabilities.fileSizeBytes,
        `Byte size mismatch for ${character.fileName}`
      );
      assert.ok(stat.size < 20_000_000, `GLB exceeds Cloud Run-safe limit: ${character.fileName}`);

      const buf = fs.readFileSync(fullPath);
      assert.equal(buf.subarray(0, 4).toString('ascii'), 'glTF', `Bad magic for ${character.fileName}`);
      assert.equal(buf.readUInt32LE(4), 2, `Expected glTF 2.0 for ${character.fileName}`);
      assert.equal(buf.readUInt32LE(8), buf.length, `Header length mismatch for ${character.fileName}`);

      const jsonLen = buf.readUInt32LE(12);
      assert.equal(buf.subarray(16, 20).toString('ascii'), 'JSON');
      const gltf = JSON.parse(buf.subarray(20, 20 + jsonLen).toString('utf8')) as GltfJson;

      // Validate BIN chunk header and every bufferView stays strictly inside the BIN chunk
      const binHeaderOffset = 20 + jsonLen;
      const binLen = buf.readUInt32LE(binHeaderOffset);
      assert.equal(buf.subarray(binHeaderOffset + 4, binHeaderOffset + 8).toString('ascii'), 'BIN\0');
      assert.ok(
        binHeaderOffset + 8 + binLen <= buf.length,
        `BIN chunk truncated for ${character.fileName}`
      );

      for (const [idx, bv] of (gltf.bufferViews ?? []).entries()) {
        const start = bv.byteOffset ?? 0;
        const end = start + bv.byteLength;
        assert.ok(
          start >= 0 && end <= binLen,
          `bufferView[${idx}] out of bounds (${end} > ${binLen}) in ${character.fileName}`
        );
      }

      assert.equal(gltf.extensionsRequired?.length ?? 0, 0);
      assert.ok(gltf.extensionsUsed?.includes('KHR_materials_unlit'));
      assert.equal(gltf.meshes?.length ?? 0, character.capabilities.meshCount);
      assert.equal(gltf.skins?.[0]?.joints.length ?? 0, character.capabilities.jointCount);
      assert.equal(gltf.animations?.length ?? 0, character.capabilities.embeddedClipCount);

      const morphCounts = (gltf.meshes ?? [])
        .map((m) => m.primitives?.[0]?.targets?.length ?? 0)
        .filter((n) => n > 0);
      assert.ok(morphCounts.length > 0, `Expected facial morph targets in ${character.fileName}`);
      assert.equal(Math.max(...morphCounts), character.capabilities.morphTargetCount);

      const jointSet = new Set(gltf.skins?.[0]?.joints ?? []);
      const nodes = gltf.nodes ?? [];
      const secondaryBones = [...jointSet].filter((idx) =>
        nodes[idx]?.name?.startsWith('J_Sec_')
      ).length;
      assert.equal(secondaryBones, character.capabilities.secondaryBoneCount);

      const nodeNames = new Set((gltf.nodes ?? []).map((n) => n.name));
      for (const coreBone of ['J_Bip_C_Hips', 'J_Bip_C_Spine', 'J_Bip_C_Neck', 'J_Bip_C_Head']) {
        assert.ok(nodeNames.has(coreBone), `Missing core bone ${coreBone} in ${character.fileName}`);
      }
    }
  });

  it('validates character registry helpers, uniqueness, fallbacks, and clamping', () => {
    const ids = new Set(AVATAR_CHARACTERS.map((c) => c.id));
    assert.equal(ids.size, 3, 'Character IDs must be unique');
    assert.equal(getDefaultCharacter().id, 'atmiya-original');
    assert.equal(DEFAULT_CHARACTER_ID, 'atmiya-original');

    assert.equal(isValidCharacterId('atmiya-original'), true);
    assert.equal(isValidCharacterId('atmiya-b'), true);
    assert.equal(isValidCharacterId('atmiya-c'), true);
    assert.equal(isValidCharacterId('unknown-char'), false);
    assert.equal(isValidCharacterId(null), false);

    assert.equal(getCharacterById('atmiya-b')?.fileName, 'atmiya-avatar-B.glb');
    assert.equal(getCharacterById('missing'), null);
    assert.equal(
      getCharacterModelUrl(getCharacterById('atmiya-c')!),
      '/models/atmiya-avatar-c.glb'
    );

    // Fallback by ID, by model URL path, and to default
    assert.equal(resolveCharacterOrFallback('atmiya-b').id, 'atmiya-b');
    assert.equal(resolveCharacterOrFallback('invalid', '/models/atmiya-avatar-c.glb').id, 'atmiya-c');
    assert.equal(resolveCharacterOrFallback('invalid', '/models/does-not-exist.glb').id, 'atmiya-original');
    assert.equal(resolveCharacterOrFallback(undefined).id, 'atmiya-original');

    // Sanitize & clamp motion settings
    const clampedHigh = sanitizeCharacterMotionSettings({
      idleEnabled: false,
      autoBlinkEnabled: false,
      motionIntensity: 99,
      animationSpeed: 4.2,
    });
    assert.deepEqual(clampedHigh, {
      idleEnabled: false,
      autoBlinkEnabled: false,
      motionIntensity: 1.5,
      animationSpeed: 1.6,
    });

    const clampedLow = sanitizeCharacterMotionSettings({
      motionIntensity: -2,
      animationSpeed: 0.1,
    });
    assert.equal(clampedLow.motionIntensity, 0);
    assert.equal(clampedLow.animationSpeed, 0.5);

    const prefs = sanitizeCharacterPreferences({
      'atmiya-b': { idleEnabled: true, autoBlinkEnabled: false, motionIntensity: 1.25, animationSpeed: 1.1 },
      'bogus-id': { idleEnabled: false, autoBlinkEnabled: false, motionIntensity: 0, animationSpeed: 0.5 },
    });
    assert.ok('atmiya-b' in prefs);
    assert.ok(!('bogus-id' in prefs));

    const bMotion = getMotionSettingsForCharacter('atmiya-b', prefs);
    assert.equal(bMotion.autoBlinkEnabled, false);
    assert.equal(bMotion.motionIntensity, 1.25);

    const cDefaultMotion = getMotionSettingsForCharacter('atmiya-c', prefs);
    assert.equal(cDefaultMotion.motionIntensity, 0.95);
    assert.equal(formatBytesCompact(4_766_776), '4.55 MB');
  });

  it('persists selectedCharacterId and per-character preferences across save/export/import', () => {
    const initial = storage.getSettings();
    assert.equal(initial.avatarConfig.selectedCharacterId, 'atmiya-original');

    storage.saveSettings({
      ...initial,
      avatarConfig: {
        ...initial.avatarConfig,
        selectedCharacterId: 'atmiya-b',
        characterPreferences: {
          'atmiya-b': {
            idleEnabled: true,
            autoBlinkEnabled: false,
            motionIntensity: 0.8,
            animationSpeed: 1.2,
          },
          'atmiya-c': {
            idleEnabled: false,
            autoBlinkEnabled: true,
            motionIntensity: 1.3,
            animationSpeed: 0.9,
          },
        },
      },
    });

    const reloaded = storage.getSettings();
    assert.equal(reloaded.avatarConfig.selectedCharacterId, 'atmiya-b');
    assert.equal(reloaded.avatarConfig.characterPreferences?.['atmiya-b']?.autoBlinkEnabled, false);
    assert.equal(reloaded.avatarConfig.characterPreferences?.['atmiya-c']?.motionIntensity, 1.3);

    const exported = storage.exportAllData();
    (globalThis as unknown as { localStorage?: MemoryStorage }).localStorage = new MemoryStorage();
    assert.equal(storage.importData(exported), true);

    const restored = storage.getSettings();
    assert.equal(restored.avatarConfig.selectedCharacterId, 'atmiya-b');
    assert.equal(restored.avatarConfig.characterPreferences?.['atmiya-b']?.animationSpeed, 1.2);
    assert.equal(restored.avatarConfig.characterPreferences?.['atmiya-c']?.idleEnabled, false);
  });

  it('honors runtime autoBlinkEnabled, motionIntensity, animationSpeed, and listening mouth stillness', () => {
    const { root, faceMesh } = buildMinimalVroidScene();
    const rig = inspectGlbRig(root);
    const runtime = createRigRuntime();

    setAutoBlinkEnabled(runtime, false);
    setMotionIntensity(runtime, 0);
    setAnimationSpeed(runtime, 1.4);
    assert.equal(runtime.animationSpeed, 1.4);
    assert.equal(runtime.motionIntensity, 0);
    assert.equal(runtime.autoBlinkEnabled, false);

    // Force blink timer to be overdue and run frames in listening state
    runtime.nextBlinkAt = 0;
    const dict = faceMesh.morphTargetDictionary!;
    const inf = faceMesh.morphTargetInfluences!;

    for (let i = 0; i < 60; i += 1) {
      const elapsed = i / 60;
      updateExpressionRig({
        rig,
        runtime,
        state: 'idle',
        emotion: 'neutral',
        emotionIntensity: 0.7,
        audioLevel: 0,
        prefersReducedMotion: false,
        elapsed,
        delta: 1 / 60,
      });
      updateHeadNeckRig({
        rig,
        runtime,
        state: 'idle',
        prefersReducedMotion: false,
        elapsed,
        delta: 1 / 60,
      });
    }

    assert.equal(runtime.blinkProgress, -1, 'Auto-blink must remain inactive when disabled');
    assert.equal(runtime.headYaw, 0, 'Idle head yaw must stay at 0 when motionIntensity is 0');
    assert.equal(runtime.headPitch, 0, 'Idle head pitch must stay at 0 when motionIntensity is 0');

    // Switch to listening and verify mouth stays closed and auto-blink stays off
    for (let i = 60; i < 120; i += 1) {
      updateExpressionRig({
        rig,
        runtime,
        state: 'listening',
        emotion: 'neutral',
        emotionIntensity: 0.7,
        audioLevel: 0,
        prefersReducedMotion: false,
        elapsed: i / 60,
        delta: 1 / 60,
      });
    }

    assert.equal(runtime.blinkProgress, -1, 'Auto-blink must remain inactive in listening state');
    assert.equal(inf[dict['Fcl_MTH_A']], 0, 'Mouth must remain closed during listening state');
  });

  it('verifies outfit tint sanitization, per-character GLB material slots, and all 3D environments', () => {
    const sanitized = sanitizeCharacterOutfitConfig({
      topTint: '#E3B8C0',
      bottomTint: 'not-a-hex',
      shoesTint: 'javascript:alert(1)',
      hairTint: '#c8b4cc',
      scale: 2.5,
    });
    assert.deepEqual(sanitized, {
      topTint: '#e3b8c0',
      hairTint: '#c8b4cc',
      scale: 1.12,
    });

    const lowScale = sanitizeCharacterOutfitConfig({ scale: 0.2 });
    assert.equal(lowScale.scale, 0.88);

    const map = sanitizeAllCharacterOutfitTints({
      'atmiya-b': { topTint: '#dfb09d', scale: 1.04 },
      'unknown-id': { topTint: '#112233' },
    });
    assert.ok('atmiya-b' in map);
    assert.ok(!('unknown-id' in map));
    assert.equal(getOutfitTintsForCharacter('atmiya-b', map).topTint, '#dfb09d');
    assert.equal(getOutfitTintsForCharacter('atmiya-c', map).topTint, undefined);

    // Ensure every declared clothing/hair slot exists inside the corresponding real GLB file
    for (const character of AVATAR_CHARACTERS) {
      const fullPath = path.join(process.cwd(), 'public', 'models', character.fileName);
      const buf = fs.readFileSync(fullPath);
      const jsonLen = buf.readUInt32LE(12);
      const gltf = JSON.parse(buf.subarray(20, 20 + jsonLen).toString('utf8')) as {
        materials?: Array<{ name?: string }>;
      };
      const matNames = (gltf.materials ?? []).map((m) => m.name ?? '');
      const slots = CHARACTER_OUTFIT_SLOTS[character.id];
      assert.equal(slots.length, 4);
      assert.ok(matNames.some((n) => /Tops/i.test(n)), `${character.fileName} missing Tops material`);
      assert.ok(matNames.some((n) => /Bottoms/i.test(n)), `${character.fileName} missing Bottoms material`);
      assert.ok(matNames.some((n) => /Shoes/i.test(n)), `${character.fileName} missing Shoes material`);
      assert.ok(matNames.some((n) => /Hair/i.test(n)), `${character.fileName} missing Hair material`);
    }

    // Verify all 7 room environments resolve valid lighting presets and storage keeps defaults unlocked
    assert.ok(ROOM_ENVIRONMENT_IDS.includes('library'));
    assert.ok(ROOM_ENVIRONMENT_IDS.includes('garden'));
    assert.ok(ROOM_ENVIRONMENT_IDS.includes('night-sky'));
    for (const envId of ROOM_ENVIRONMENT_IDS) {
      const darkPreset = getEnvironmentLightingPreset(envId, true, '#b5654d');
      const lightPreset = getEnvironmentLightingPreset(envId, false, '#b5654d');
      assert.ok(darkPreset.keyIntensity > 0 && lightPreset.keyIntensity > 0);
      assert.ok(darkPreset.plinthTop.startsWith('#'));
    }

    const progress = storage.getProgress();
    assert.ok(progress.unlockedRoomIds.includes('library'));
    assert.ok(progress.unlockedRoomIds.includes('garden'));
    assert.ok(progress.unlockedRoomIds.includes('night-sky'));
  });
});
