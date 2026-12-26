import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import * as THREE from 'three';
import {
  applyStaticRelaxedArmPose,
  applyViseme,
  createRigRuntime,
  inspectGlbRig,
  resetAllAvatarPoses,
  restoreRigBindPose,
  updateArmHandRig,
  updateFullBodyAndLowerRig,
} from '../src/components/Avatar/expressionRig';

const GLB_PATH = path.join(process.cwd(), 'public', 'models', 'atmiya-avatar.glb');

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

function buildSyntheticVroidScene() {
  const root = new THREE.Object3D();
  root.name = 'Root';

  const hips = createBone('J_Bip_C_Hips', root, 0, 0.8954, 0.0044);
  const spine = createBone('J_Bip_C_Spine', hips, 0, 0.0571, 0.0053);
  const chest = createBone('J_Bip_C_Chest', spine, 0, 0.1065, -0.0127);
  const upperChest = createBone('J_Bip_C_UpperChest', chest, 0, 0.1024, -0.0013);
  const neck = createBone('J_Bip_C_Neck', upperChest, 0, 0.1246, 0.007);
  const head = createBone('J_Bip_C_Head', neck, 0, 0.0718, 0.0004);
  const leftEye = createBone('J_Adj_L_FaceEye', head, 0.0146, 0.0633, 0.0232);
  const rightEye = createBone('J_Adj_R_FaceEye', head, -0.0146, 0.0633, 0.0232);

  const lShoulder = createBone('J_Bip_L_Shoulder', upperChest, 0.0202, 0.0993, 0.0062);
  const lUpperArm = createBone('J_Bip_L_UpperArm', lShoulder, 0.0609, -0.0001, 0);
  const lLowerArm = createBone('J_Bip_L_LowerArm', lUpperArm, 0.2536, 0, 0);
  const lHand = createBone('J_Bip_L_Hand', lLowerArm, 0.2266, 0, 0);

  const rShoulder = createBone('J_Bip_R_Shoulder', upperChest, -0.0202, 0.0993, 0.0062);
  const rUpperArm = createBone('J_Bip_R_UpperArm', rShoulder, -0.0609, -0.0001, 0);
  const rLowerArm = createBone('J_Bip_R_LowerArm', rUpperArm, -0.2536, 0, 0);
  const rHand = createBone('J_Bip_R_Hand', rLowerArm, -0.2266, 0, 0);

  // Match real VRoid thumb rest matrix orientation from GLB so Y-axis curl check is realistic
  const addFingers = (side: 'L' | 'R', hand: THREE.Object3D, sign: number) => {
    const thumb1 = new THREE.Object3D();
    thumb1.name = `J_Bip_${side}_Thumb1`;
    const thumbMat =
      side === 'R'
        ? new THREE.Matrix4().fromArray([
            0.7591, 0.0443, -0.6494, 0,
            0.6499, -0.1079, 0.7523, 0,
            -0.0368, -0.9932, -0.1107, 0,
            -0.0029, -0.0084, 0.0133, 1,
          ])
        : new THREE.Matrix4().fromArray([
            0.7591, -0.0443, 0.6494, 0,
            -0.6499, -0.1079, 0.7523, 0,
            0.0368, -0.9932, -0.1107, 0,
            0.0029, -0.0084, 0.0133, 1,
          ]);
    thumbMat.decompose(thumb1.position, thumb1.quaternion, thumb1.scale);
    thumb1.quaternion.normalize();
    hand.add(thumb1);
    const thumb2 = createBone(`J_Bip_${side}_Thumb2`, thumb1, 0.025 * sign, 0, 0);
    createBone(`J_Bip_${side}_Thumb3`, thumb2, 0.025 * sign, 0, 0);

    for (const f of ['Index', 'Middle', 'Ring', 'Little']) {
      const f1 = createBone(`J_Bip_${side}_${f}1`, hand, 0.0544 * sign, 0.0062, 0.0164);
      const f2 = createBone(`J_Bip_${side}_${f}2`, f1, 0.025 * sign, 0, 0);
      createBone(`J_Bip_${side}_${f}3`, f2, 0.02 * sign, 0, 0);
    }
  };
  addFingers('L', lHand, 1);
  addFingers('R', rHand, -1);

  const lUpLeg = createBone('J_Bip_L_UpperLeg', hips, 0.0695, -0.0362, 0.0012);
  const lLeg = createBone('J_Bip_L_LowerLeg', lUpLeg, 0, -0.3649, 0);
  const lFoot = createBone('J_Bip_L_Foot', lLeg, 0, -0.4092, 0.0024);
  createBone('J_Bip_L_ToeBase', lFoot, 0, -0.05, 0.12);

  const rUpLeg = createBone('J_Bip_R_UpperLeg', hips, -0.0695, -0.0362, 0.0012);
  const rLeg = createBone('J_Bip_R_LowerLeg', rUpLeg, 0, -0.3649, 0);
  const rFoot = createBone('J_Bip_R_Foot', rLeg, 0, -0.4092, 0.0024);
  createBone('J_Bip_R_ToeBase', rFoot, 0, -0.05, 0.12);

  const faceGeo = new THREE.BufferGeometry();
  faceGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0], 3));
  const faceMesh = new THREE.Mesh(faceGeo, new THREE.MeshBasicMaterial());
  faceMesh.name = 'Face';
  faceMesh.morphTargetDictionary = Object.fromEntries(VROID_MORPH_NAMES.map((n, i) => [n, i]));
  faceMesh.morphTargetInfluences = new Array(VROID_MORPH_NAMES.length).fill(0);
  root.add(faceMesh);

  root.updateMatrixWorld(true);
  return { root, faceMesh, lUpperArm, lLowerArm, lHand, rUpperArm, rLowerArm, rHand, lLeg, lFoot, leftEye, rightEye };
}

function buildSyntheticRpmScene() {
  const root = new THREE.Object3D();
  const hips = createBone('Hips', root, 0, 0.9, 0);
  const spine = createBone('Spine', hips, 0, 0.1, 0);
  const spine1 = createBone('Spine1', spine, 0, 0.1, 0);
  const spine2 = createBone('Spine2', spine1, 0, 0.1, 0);
  const neck = createBone('Neck', spine2, 0, 0.12, 0);
  createBone('Head', neck, 0, 0.1, 0);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0, 0, 0, 1, 0], 3));
  const headMesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial());
  headMesh.name = 'Wolf3D_Head';
  const morphs = ['eyeBlinkLeft', 'eyeBlinkRight', 'jawOpen', 'viseme_aa', 'viseme_O', 'mouthSmileLeft', 'mouthSmileRight'];
  headMesh.morphTargetDictionary = Object.fromEntries(morphs.map((n, i) => [n, i]));
  headMesh.morphTargetInfluences = new Array(morphs.length).fill(0);
  root.add(headMesh);
  return root;
}

describe('VRoid GLB Asset & Rig Compatibility', () => {
  it('validates real public/models/atmiya-avatar.glb structure (VRoid 91-joint / 57-morph / 0-clip, Cloud Run-safe size)', () => {
    const stat = fs.statSync(GLB_PATH);
    assert.ok(stat.size > 1_000_000, `Expected VRoid GLB > 1 MB, got ${stat.size}`);
    assert.ok(stat.size < 20_000_000, `Expected Cloud Run-safe GLB < 20 MB, got ${stat.size}`);

    const buf = fs.readFileSync(GLB_PATH);
    assert.equal(buf.subarray(0, 4).toString('ascii'), 'glTF');
    assert.equal(buf.readUInt32LE(4), 2);

    const jsonLen = buf.readUInt32LE(12);
    const gltf = JSON.parse(buf.subarray(20, 20 + jsonLen).toString('utf8')) as {
      extensionsUsed?: string[];
      extensionsRequired?: string[];
      skins?: Array<{ joints: number[] }>;
      meshes?: Array<{ name?: string; primitives?: Array<{ targets?: unknown[] }> }>;
      animations?: unknown[];
      nodes?: Array<{ name?: string }>;
    };

    assert.ok(gltf.extensionsUsed?.includes('KHR_materials_unlit'));
    assert.equal(gltf.extensionsRequired?.length ?? 0, 0);
    assert.equal(gltf.skins?.length, 15);
    assert.equal(gltf.skins?.[0]?.joints.length, 91);
    assert.equal(gltf.animations?.length ?? 0, 0);

    const morphMeshes = (gltf.meshes ?? []).filter((m) => (m.primitives?.[0]?.targets?.length ?? 0) === 57);
    assert.equal(morphMeshes.length, 7);

    const nodeNames = new Set((gltf.nodes ?? []).map((n) => n.name));
    for (const expected of [
      'J_Bip_C_Hips',
      'J_Bip_C_Spine',
      'J_Bip_C_Chest',
      'J_Bip_C_UpperChest',
      'J_Bip_C_Neck',
      'J_Bip_C_Head',
      'J_Adj_L_FaceEye',
      'J_Adj_R_FaceEye',
      'J_Bip_L_UpperArm',
      'J_Bip_R_UpperArm',
      'J_Bip_L_Little1',
      'J_Bip_R_Little1',
    ]) {
      assert.ok(nodeNames.has(expected), `Missing expected bone ${expected}`);
    }
  });

  it('auto-detects VRoid rig profile, maps core morphs/vowels, and binds Chest/UpperChest/Eyes/Little fingers', () => {
    const { root } = buildSyntheticVroidScene();
    const rig = inspectGlbRig(root);

    assert.equal(rig.rigProfile, 'vroid');
    assert.equal(rig.bones.hips?.name, 'J_Bip_C_Hips');
    assert.equal(rig.bones.spine?.name, 'J_Bip_C_Spine');
    assert.equal(rig.bones.spine1?.name, 'J_Bip_C_Chest');
    assert.equal(rig.bones.spine2?.name, 'J_Bip_C_UpperChest');
    assert.equal(rig.bones.neck?.name, 'J_Bip_C_Neck');
    assert.equal(rig.bones.head?.name, 'J_Bip_C_Head');
    assert.equal(rig.bones.leftEye?.name, 'J_Adj_L_FaceEye');
    assert.equal(rig.bones.rightEye?.name, 'J_Adj_R_FaceEye');
    assert.equal(rig.bones.leftFingers.pinky.length, 3);
    assert.equal(rig.bones.rightFingers.pinky.length, 3);
    assert.equal(rig.verifiedArmHand.hasRightArmReady, true);
    assert.equal(rig.verifiedArmHand.hasLeftArmReady, true);
    assert.equal(rig.verifiedFullBody.hasLeftLeg, true);
    assert.equal(rig.verifiedFullBody.hasRightLeg, true);
    assert.equal(rig.verifiedFullBody.hasToes, true);

    assert.equal(rig.verifiedCoreMorphs.eyeBlinkLeft, true);
    assert.equal(rig.verifiedCoreMorphs.eyeBlinkRight, true);
    assert.equal(rig.verifiedCoreMorphs.jawOpen, true);
    assert.equal(rig.verifiedCoreMorphs.mouthSmileLeft, true);
    assert.equal(rig.verifiedCoreMorphs.mouthSmileRight, true);
    for (const vowel of ['Fcl_MTH_A', 'Fcl_MTH_I', 'Fcl_MTH_U', 'Fcl_MTH_E', 'Fcl_MTH_O', 'Fcl_MTH_Close']) {
      assert.ok(rig.activeVisemeMorphs.includes(vowel), `Missing active viseme ${vowel}`);
    }
  });

  it('lowers VRoid arms toward -Y, curls thumbs inward, waves overhead, bends knees forward, and restores bind pose with zero drift', () => {
    const fixture = buildSyntheticVroidScene();
    const rig = inspectGlbRig(fixture.root);
    const lThumb3 = fixture.root.getObjectByName('J_Bip_L_Thumb3')!;
    const rThumb3 = fixture.root.getObjectByName('J_Bip_R_Thumb3')!;

    fixture.root.updateMatrixWorld(true);
    const restLThumbLocalY = lThumb3.getWorldPosition(new THREE.Vector3()).y;
    const restRThumbLocalY = rThumb3.getWorldPosition(new THREE.Vector3()).y;

    applyStaticRelaxedArmPose(rig);
    fixture.root.updateMatrixWorld(true);

    const lUa = fixture.lUpperArm.getWorldPosition(new THREE.Vector3());
    const lLa = fixture.lLowerArm.getWorldPosition(new THREE.Vector3());
    const lHand = fixture.lHand.getWorldPosition(new THREE.Vector3());
    const rUa = fixture.rUpperArm.getWorldPosition(new THREE.Vector3());
    const rLa = fixture.rLowerArm.getWorldPosition(new THREE.Vector3());
    const rHand = fixture.rHand.getWorldPosition(new THREE.Vector3());

    assert.ok(lLa.y < lUa.y - 0.18, `Expected left forearm well below shoulder, got ${lLa.y} vs ${lUa.y}`);
    assert.ok(lHand.y < lLa.y - 0.15, `Expected left hand below elbow, got ${lHand.y} vs ${lLa.y}`);
    assert.ok(rLa.y < rUa.y - 0.18, `Expected right forearm well below shoulder, got ${rLa.y} vs ${rUa.y}`);
    assert.ok(rHand.y < rLa.y - 0.15, `Expected right hand below elbow, got ${rHand.y} vs ${rLa.y}`);

    // Verify thumbs curled slightly inward (toward palm/down in T-pose local arm frame)
    restoreRigBindPose(rig);
    const relaxedOnly = buildSyntheticVroidScene();
    const relaxedRig = inspectGlbRig(relaxedOnly.root);
    // Apply only thumb delta check by restoring arm to bind before measuring thumb world Y
    applyStaticRelaxedArmPose(relaxedRig);
    relaxedRig.bones.leftArm!.quaternion.copy(relaxedRig.boneInitialQuaternions.get(relaxedRig.bones.leftArm!)!);
    relaxedRig.bones.leftForeArm!.quaternion.copy(relaxedRig.boneInitialQuaternions.get(relaxedRig.bones.leftForeArm!)!);
    relaxedRig.bones.leftHand!.quaternion.copy(relaxedRig.boneInitialQuaternions.get(relaxedRig.bones.leftHand!)!);
    relaxedRig.bones.rightArm!.quaternion.copy(relaxedRig.boneInitialQuaternions.get(relaxedRig.bones.rightArm!)!);
    relaxedRig.bones.rightForeArm!.quaternion.copy(relaxedRig.boneInitialQuaternions.get(relaxedRig.bones.rightForeArm!)!);
    relaxedRig.bones.rightHand!.quaternion.copy(relaxedRig.boneInitialQuaternions.get(relaxedRig.bones.rightHand!)!);
    relaxedOnly.root.updateMatrixWorld(true);
    assert.ok(relaxedOnly.root.getObjectByName('J_Bip_L_Thumb3')!.getWorldPosition(new THREE.Vector3()).y < restLThumbLocalY);
    assert.ok(relaxedOnly.root.getObjectByName('J_Bip_R_Thumb3')!.getWorldPosition(new THREE.Vector3()).y < restRThumbLocalY);

    // Run repeated wave frames + standing knee bend check
    const runtime = createRigRuntime();
    runtime.armGesture = 'wave';
    runtime.armGestureSide = 'right';
    runtime.armGestureElapsed = 0.8;
    runtime.armGestureDuration = 2.4;

    for (let i = 0; i < 40; i += 1) {
      updateArmHandRig({
        rig,
        runtime,
        prefersReducedMotion: false,
        delta: 1 / 60,
        postureMode: 'standing',
        state: 'speaking',
        elapsed: i / 60,
      });
      updateFullBodyAndLowerRig({
        rig,
        runtime,
        prefersReducedMotion: false,
        delta: 1 / 60,
        postureMode: 'standing',
        presentationMode: 'full-body',
        state: 'speaking',
        elapsed: i / 60,
      });
    }
    fixture.root.updateMatrixWorld(true);
    const waveHandPos = fixture.rHand.getWorldPosition(new THREE.Vector3());
    const waveUaPos = fixture.rUpperArm.getWorldPosition(new THREE.Vector3());
    assert.ok(waveHandPos.y > waveUaPos.y, `Expected waving hand above shoulder, got ${waveHandPos.y} vs ${waveUaPos.y}`);

    const kneeZ = fixture.lLeg.getWorldPosition(new THREE.Vector3()).z;
    const footZ = fixture.lFoot.getWorldPosition(new THREE.Vector3()).z;
    assert.ok(kneeZ >= footZ - 0.005, `Expected VRoid knee bending forward (kneeZ=${kneeZ} >= footZ=${footZ})`);

    // Reset + restore bind pose produces zero drift
    resetAllAvatarPoses(runtime);
    restoreRigBindPose(rig);
    for (const [bone, initQ] of rig.boneInitialQuaternions.entries()) {
      assert.ok(bone.quaternion.angleTo(initQ) < 1e-6, `Quaternion drift on ${bone.name}`);
    }
  });

  it('maps applyViseme to VRoid vowel morphs cleanly without clobbering active slots', () => {
    const { root, faceMesh } = buildSyntheticVroidScene();
    const rig = inspectGlbRig(root);
    const dict = faceMesh.morphTargetDictionary!;
    const inf = faceMesh.morphTargetInfluences!;

    applyViseme(rig, 'viseme_aa', 0.72);
    assert.ok(Math.abs(inf[dict['Fcl_MTH_A']] - 0.72) < 1e-6);
    assert.equal(inf[dict['Fcl_MTH_O']], 0);

    applyViseme(rig, 'viseme_O', 0.85);
    assert.equal(inf[dict['Fcl_MTH_A']], 0);
    assert.ok(Math.abs(inf[dict['Fcl_MTH_O']] - 0.85) < 1e-6);

    applyViseme(rig, null, 0);
    assert.equal(inf[dict['Fcl_MTH_A']], 0);
    assert.equal(inf[dict['Fcl_MTH_O']], 0);
    assert.equal(inf[dict['Fcl_MTH_Close']], 0);
  });

  it('preserves Ready Player Me rigProfile detection', () => {
    const rpmRoot = buildSyntheticRpmScene();
    const rig = inspectGlbRig(rpmRoot);
    assert.equal(rig.rigProfile, 'rpm');
    assert.equal(rig.verifiedCoreMorphs.eyeBlinkLeft, true);
    assert.equal(rig.verifiedCoreMorphs.jawOpen, true);
  });

  it('waves with palm facing viewer (+Z), thumb inward, fingers up, and side-to-side swing on all 3 real GLBs (both arms)', () => {
    const modelsDir = path.join(process.cwd(), 'public', 'models');
    const glbFiles = ['atmiya-avatar.glb', 'atmiya-avatar-B.glb', 'atmiya-avatar-c.glb'];

    const loadGlbNodes = (filePath: string) => {
      const buf = fs.readFileSync(filePath);
      const jsonLen = buf.readUInt32LE(12);
      const gltf = JSON.parse(buf.subarray(20, 20 + jsonLen).toString('utf8')) as {
        scene?: number;
        scenes: Array<{ nodes: number[] }>;
        skins?: Array<{ joints: number[] }>;
        nodes: Array<{
          name?: string;
          children?: number[];
          matrix?: number[];
          translation?: [number, number, number];
          rotation?: [number, number, number, number];
          scale?: [number, number, number];
        }>;
      };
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
        return obj;
      });
      gltf.nodes.forEach((n, i) => {
        n.children?.forEach((c) => objs[i].add(objs[c]));
      });
      const root = new THREE.Object3D();
      gltf.scenes[gltf.scene ?? 0].nodes.forEach((i) => root.add(objs[i]));
      root.updateMatrixWorld(true);
      const jointBones = (gltf.skins?.[0]?.joints ?? []).map((idx) => objs[idx] as THREE.Bone);
      const dummyGeo = new THREE.BufferGeometry();
      dummyGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0], 3));
      const dummySkinned = new THREE.SkinnedMesh(dummyGeo, new THREE.MeshBasicMaterial());
      dummySkinned.bind(new THREE.Skeleton(jointBones));
      root.add(dummySkinned);
      return root;
    };

    for (const file of glbFiles) {
      for (const side of ['right', 'left'] as const) {
        const m = side === 'right' ? 1 : -1;
        const pref = side === 'right' ? 'J_Bip_R_' : 'J_Bip_L_';
        const root = loadGlbNodes(path.join(modelsDir, file));
        const rig = inspectGlbRig(root);
        const runtime = createRigRuntime();
        assert.equal(rig.rigProfile, 'vroid', `${file} should detect as VRoid`);

        const dt = 1 / 60;
        // Settle in standing idle first
        for (let i = 0; i < 60; i += 1) {
          updateArmHandRig({
            rig,
            runtime,
            prefersReducedMotion: false,
            delta: dt,
            postureMode: 'standing',
            state: 'idle',
            elapsed: i * dt,
          });
        }

        // Start full greeting wave
        runtime.armGesture = 'wave';
        runtime.armGestureSide = side;
        runtime.armGestureElapsed = 0;
        runtime.armGestureDuration = 2.8;

        const wp = (name: string) => root.getObjectByName(name)!.getWorldPosition(new THREE.Vector3());
        let minTipX = Infinity;
        let maxTipX = -Infinity;
        let minTipZ = Infinity;
        let maxTipZ = -Infinity;
        let centerPalm = new THREE.Vector3();
        let centerFinger = new THREE.Vector3();
        let centerThumb = new THREE.Vector3();
        let sampledCenter = false;

        for (let frame = 0; frame < 180; frame += 1) {
          updateArmHandRig({
            rig,
            runtime,
            prefersReducedMotion: false,
            delta: dt,
            postureMode: 'standing',
            state: 'speaking',
            elapsed: frame * dt,
          });
          root.updateMatrixWorld(true);
          const tNorm = (frame * dt) / 2.8;
          if (tNorm >= 0.34 && tNorm <= 0.72) {
            const idx1 = wp(`${pref}Index1`);
            const idx3 = wp(`${pref}Index3`);
            const mid3 = wp(`${pref}Middle3`);
            const lit1 = wp(`${pref}Little1`);
            const thm1 = wp(`${pref}Thumb1`);
            const thm3 = wp(`${pref}Thumb3`);

            const fingerDir = idx3.clone().sub(idx1).normalize();
            const thumbDir = thm3.clone().sub(thm1).normalize();
            const acrossToThumb = idx1.clone().sub(lit1).normalize();
            const palm =
              side === 'right'
                ? new THREE.Vector3().crossVectors(acrossToThumb, fingerDir).normalize()
                : new THREE.Vector3().crossVectors(fingerDir, acrossToThumb).normalize();

            assert.ok(palm.z > 0.9, `${file} (${side}) t=${tNorm.toFixed(2)} palm.z=${palm.z.toFixed(3)} should face +Z`);
            assert.ok(fingerDir.y > 0.85, `${file} (${side}) t=${tNorm.toFixed(2)} fingerDir.y=${fingerDir.y.toFixed(3)} should point up`);
            assert.ok(thumbDir.x * m > 0.35, `${file} (${side}) t=${tNorm.toFixed(2)} thumbDir.x*m=${(thumbDir.x * m).toFixed(3)} should point inward`);
            assert.ok(Math.abs(thumbDir.z) < 0.35, `${file} (${side}) t=${tNorm.toFixed(2)} thumbDir.z=${thumbDir.z.toFixed(3)} should not point at camera`);

            minTipX = Math.min(minTipX, mid3.x);
            maxTipX = Math.max(maxTipX, mid3.x);
            minTipZ = Math.min(minTipZ, mid3.z);
            maxTipZ = Math.max(maxTipZ, mid3.z);

            if (!sampledCenter && Math.abs(tNorm - 0.5) < 0.02) {
              sampledCenter = true;
              centerPalm = palm;
              centerFinger = fingerDir;
              centerThumb = thumbDir;
            }
          }
        }

        const dx = maxTipX - minTipX;
        const dz = maxTipZ - minTipZ;
        assert.ok(sampledCenter, `${file} (${side}) should sample wave center`);
        assert.ok(centerPalm.z > 0.95, `${file} (${side}) center palm.z=${centerPalm.z.toFixed(3)}`);
        assert.ok(centerFinger.y > 0.9, `${file} (${side}) center fingerDir.y=${centerFinger.y.toFixed(3)}`);
        assert.ok(centerThumb.x * m > 0.45, `${file} (${side}) center thumbDir.x*m=${(centerThumb.x * m).toFixed(3)}`);
        assert.ok(dx > 0.08, `${file} (${side}) wave side-to-side span dx=${dx.toFixed(3)} should be clearly visible`);
        assert.ok(dx > dz * 3, `${file} (${side}) wave should sweep side-to-side (dx=${dx.toFixed(3)} > 3*dz=${(dz * 3).toFixed(3)})`);
        assert.equal(runtime.armGesture, 'none', `${file} (${side}) wave should auto-complete back to idle`);

        resetAllAvatarPoses(runtime);
        restoreRigBindPose(rig);
        for (const [bone, initQ] of rig.boneInitialQuaternions.entries()) {
          assert.ok(bone.quaternion.angleTo(initQ) < 1e-6, `${file} (${side}) drift on ${bone.name}`);
        }
      }
    }
  });
});
