import * as THREE from 'three';
import type { ProceduralTextureSet } from './textures';
import type { HouseKey } from './types';

function safeComputeTangents(geo: THREE.BufferGeometry): void {
  if (geo.index && geo.attributes.position && geo.attributes.normal && geo.attributes.uv) {
    geo.computeTangents();
  }
}

export interface RockCollider {
  x: number;
  z: number;
  radius: number;
  height: number;
}

export interface BroomRiderRig {
  group: THREE.Group;
  cloakMesh: THREE.Mesh;
  cloakBasePos: Float32Array;
  carriedEgg: THREE.Mesh;
  boostRing: THREE.Mesh;
}

export interface DragonRig {
  group: THREE.Group;
  bodyPivot: THREE.Group;
  neckPivot: THREE.Group;
  neckMidPivot: THREE.Group;
  headPivot: THREE.Group;
  jawPivot: THREE.Group;
  leftWingInner: THREE.Group;
  leftWingOuter: THREE.Group;
  rightWingInner: THREE.Group;
  rightWingOuter: THREE.Group;
  tailSegments: THREE.Group[];
  throatMat: THREE.MeshStandardMaterial;
  mouthMarker: THREE.Object3D;
  mouthLight: THREE.PointLight;
}

export interface BannerAnim {
  mesh: THREE.Mesh;
  basePos: Float32Array;
  phase: number;
}

export interface ArenaBuildResult {
  group: THREE.Group;
  skyDome: THREE.Mesh;
  colliders: RockCollider[];
  eggPos: THREE.Vector3;
  eggPedestalGroup: THREE.Group;
  eggMesh: THREE.Mesh;
  eggHalo: THREE.Mesh;
  eggBeacon: THREE.Mesh;
  eggLight: THREE.PointLight;
  banners: BannerAnim[];
  brazierFlames: THREE.Mesh[];
  brazierLights: THREE.PointLight[];
  spectatorsBody: THREE.InstancedMesh;
  spectatorsHead: THREE.InstancedMesh;
  spectatorsArms: THREE.InstancedMesh;
  spectatorsHats: THREE.InstancedMesh;
  spectatorTransforms: { x: number; y: number; z: number; rotY: number; phase: number; scale: number; hasHat: boolean }[];
}

export function createBroomRider(textures: ProceduralTextureSet): BroomRiderRig {
  const group = new THREE.Group();

  const woodMat = new THREE.MeshPhysicalMaterial({
    map: textures.wood,
    normalMap: textures.woodNormal,
    normalScale: new THREE.Vector2(0.8, 0.8),
    roughness: 0.16,
    metalness: 0.1,
    clearcoat: 1.0,
    clearcoatRoughness: 0.12,
    envMapIntensity: 1.65,
  });

  const goldMat = new THREE.MeshPhysicalMaterial({
    color: 0xe6b44c,
    roughness: 0.14,
    metalness: 0.96,
    clearcoat: 0.85,
    anisotropy: 0.75,
    envMapIntensity: 1.85,
  });

  const bristleMat = new THREE.MeshPhysicalMaterial({
    map: textures.bristle,
    color: 0x7c572b,
    roughness: 0.52,
    metalness: 0.04,
    clearcoat: 0.45,
    clearcoatRoughness: 0.35,
  });

  const robeOuterMat = new THREE.MeshPhysicalMaterial({
    color: 0x181b24,
    bumpMap: textures.robeFabricBump,
    bumpScale: 0.015,
    roughness: 0.44,
    metalness: 0.06,
    clearcoat: 0.58,
    clearcoatRoughness: 0.28,
    sheen: 0.72,
    sheenRoughness: 0.55,
    sheenColor: new THREE.Color(0x4c5566),
    envMapIntensity: 1.45,
    side: THREE.DoubleSide,
  });

  const crimsonTrimMat = new THREE.MeshPhysicalMaterial({
    color: 0x8a1d1f,
    bumpMap: textures.robeFabricBump,
    bumpScale: 0.014,
    roughness: 0.4,
    metalness: 0.08,
    clearcoat: 0.6,
    clearcoatRoughness: 0.26,
    sheen: 0.65,
    sheenColor: new THREE.Color(0xb8292d),
    side: THREE.DoubleSide,
  });

  const skinMat = new THREE.MeshPhysicalMaterial({
    color: 0xddb292,
    roughness: 0.42,
    metalness: 0.02,
    clearcoat: 0.24,
    clearcoatRoughness: 0.4,
  });

  const hairMat = new THREE.MeshPhysicalMaterial({
    color: 0x16100e,
    roughness: 0.38,
    metalness: 0.08,
    clearcoat: 0.52,
    clearcoatRoughness: 0.28,
  });

  const leatherMat = new THREE.MeshPhysicalMaterial({
    color: 0x2a1c16,
    roughness: 0.22,
    metalness: 0.12,
    clearcoat: 0.92,
    clearcoatRoughness: 0.16,
    envMapIntensity: 1.6,
  });

  // 1. Curved Sculpted Mahogany Broom Shaft (along -Z)
  const shaftCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.06, -1.92),
    new THREE.Vector3(0, -0.025, -0.78),
    new THREE.Vector3(0, 0.015, 0.34),
    new THREE.Vector3(0, 0.075, 1.24),
  ]);
  const shaftGeo = new THREE.TubeGeometry(shaftCurve, 28, 0.05, 12, false);
  safeComputeTangents(shaftGeo);
  const shaft = new THREE.Mesh(shaftGeo, woodMat);
  shaft.castShadow = true;
  group.add(shaft);

  const noseTip = new THREE.Mesh(new THREE.ConeGeometry(0.054, 0.24, 14), goldMat);
  noseTip.rotation.x = -Math.PI / 2;
  noseTip.position.set(0, 0.06, -2.02);
  group.add(noseTip);

  for (const zPos of [-1.25, 1.02, 1.18, 1.32]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.015, 8, 18), goldMat);
    ring.position.set(0, zPos > 0 ? 0.07 : 0.01, zPos);
    group.add(ring);
  }

  // 2. Dense Realistic Birch-Twig Broom Tail (165 layered twigs!)
  const tailGroup = new THREE.Group();
  tailGroup.position.set(0, 0.075, 1.18);
  group.add(tailGroup);

  const coreProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.11, 0.14),
    new THREE.Vector2(0.28, 0.48),
    new THREE.Vector2(0.24, 0.96),
    new THREE.Vector2(0.11, 1.3),
    new THREE.Vector2(0.0, 1.4),
  ];
  const coreGeo = new THREE.LatheGeometry(coreProfile, 18);
  coreGeo.rotateX(Math.PI / 2);
  const coreMesh = new THREE.Mesh(coreGeo, bristleMat);
  coreMesh.castShadow = true;
  tailGroup.add(coreMesh);

  const twigCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.055, 0.04, 0.55),
    new THREE.Vector3(0.135, -0.02, 1.15),
    new THREE.Vector3(0.17, -0.065, 1.56),
  ]);
  const twigGeo = new THREE.TubeGeometry(twigCurve, 7, 0.012, 4, false);
  const twigCount = 165;
  const twigs = new THREE.InstancedMesh(twigGeo, bristleMat, twigCount);
  const td = new THREE.Object3D();
  for (let i = 0; i < twigCount; i++) {
    const ang = (i / twigCount) * Math.PI * 2 * 3 + (Math.random() - 0.5) * 0.3;
    const rad = 0.04 + Math.random() * 0.21;
    td.position.set(Math.cos(ang) * rad * 0.42, Math.sin(ang) * rad * 0.42, 0.06 + Math.random() * 0.14);
    td.rotation.set((Math.random() - 0.5) * 0.14, (Math.random() - 0.5) * 0.14, ang);
    const sc = 0.72 + Math.random() * 0.46;
    td.scale.set(sc, sc, 0.8 + Math.random() * 0.36);
    td.updateMatrix();
    twigs.setMatrixAt(i, td.matrix);
  }
  twigs.computeBoundingSphere();
  tailGroup.add(twigs);

  // Brass footrest stirrups
  for (const side of [-1, 1]) {
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.36, 6), goldMat);
    strut.position.set(side * 0.14, -0.14, 0.1);
    strut.rotation.z = side * 0.28;
    group.add(strut);

    const stirrup = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.012, 6, 12), goldMat);
    stirrup.position.set(side * 0.19, -0.31, 0.1);
    stirrup.rotation.y = Math.PI / 2;
    group.add(stirrup);
  }

  // Boost shimmer ring
  const boostRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.32, 0.03, 8, 24),
    new THREE.MeshBasicMaterial({
      color: 0xfbbf24,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  boostRing.position.set(0, 0.07, 1.9);
  group.add(boostRing);

  // 3. Realistic Wizard Rider + Draped Hood Cowl + Tousled Hair + Flowing Cloth Cloak
  const rider = new THREE.Group();
  rider.position.set(0, 0.12, 0.1);
  group.add(rider);

  const seat = new THREE.Mesh(new THREE.SphereGeometry(0.21, 12, 10), robeOuterMat);
  seat.scale.set(0.95, 0.7, 1.1);
  seat.castShadow = true;
  rider.add(seat);

  for (const side of [-1, 1]) {
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.082, 0.33, 5, 10), robeOuterMat);
    thigh.position.set(side * 0.14, -0.06, -0.12);
    thigh.rotation.x = Math.PI / 2.6;
    thigh.rotation.z = -side * 0.22;
    rider.add(thigh);

    const boot = new THREE.Mesh(new THREE.CapsuleGeometry(0.062, 0.28, 5, 10), leatherMat);
    boot.position.set(side * 0.18, -0.28, 0.02);
    boot.rotation.x = -0.35;
    boot.castShadow = true;
    rider.add(boot);

    const bootSole = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.05, 0.22), leatherMat);
    bootSole.position.set(side * 0.19, -0.43, -0.04);
    rider.add(bootSole);
  }

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.21, 0.46, 8, 14), robeOuterMat);
  torso.position.set(0, 0.34, -0.24);
  torso.rotation.x = Math.PI / 3.1;
  torso.castShadow = true;
  rider.add(torso);

  // Structured Hogwarts shoulder yoke & folded hood cowl with crimson inner lining
  const collarTrim = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.052, 8, 18), crimsonTrimMat);
  collarTrim.position.set(0, 0.53, -0.36);
  collarTrim.rotation.x = Math.PI / 2.35;
  rider.add(collarTrim);

  const hoodCowl = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.075, 8, 16, Math.PI * 1.25), robeOuterMat);
  hoodCowl.position.set(0, 0.56, -0.31);
  hoodCowl.rotation.set(Math.PI / 2.1, 0, -Math.PI * 0.12);
  rider.add(hoodCowl);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.155, 16, 14), skinMat);
  head.position.set(0, 0.66, -0.5);
  head.castShadow = true;
  rider.add(head);

  const hairBase = new THREE.Mesh(
    new THREE.SphereGeometry(0.172, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.72),
    hairMat,
  );
  hairBase.position.set(0, 0.68, -0.49);
  hairBase.rotation.x = -0.35;
  rider.add(hairBase);

  for (let h = 0; h < 14; h++) {
    const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.046, 0.16, 5), hairMat);
    const a = (h / 14) * Math.PI * 2;
    tuft.position.set(Math.cos(a) * 0.11, 0.72 + Math.random() * 0.04, -0.49 + Math.sin(a) * 0.11);
    tuft.rotation.x = 0.6 + Math.random() * 0.55;
    tuft.rotation.z = -Math.cos(a) * 0.42;
    rider.add(tuft);
  }

  for (const side of [-1, 1]) {
    const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.42, 5, 10), robeOuterMat);
    sleeve.position.set(side * 0.16, 0.28, -0.54);
    sleeve.rotation.x = Math.PI / 2.3;
    sleeve.rotation.z = side * 0.24;
    sleeve.castShadow = true;
    rider.add(sleeve);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.052, 8, 8), leatherMat);
    hand.position.set(side * 0.07, 0.08, -0.74);
    rider.add(hand);
  }

  // Subdivided Sculpted Draped Hogwarts Cloak (real-time vertex cloth simulation!)
  const segX = 24;
  const segY = 18;
  const cloakGeo = new THREE.PlaneGeometry(1.0, 1.58, segX, segY);
  const posAttr = cloakGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < posAttr.count; i++) {
    const u = posAttr.getX(i);
    const v = 0.5 - posAttr.getY(i) / 1.58;
    const widthScale = 0.46 + v * 1.48;
    const x = u * widthScale;
    const y = 0.54 - v * 0.42 - Math.abs(u) * 0.14 * v;
    const z = -0.32 + v * 1.62;
    posAttr.setXYZ(i, x, y, z);
  }
  cloakGeo.computeVertexNormals();
  const cloakBasePos = new Float32Array(posAttr.array);

  const cloakMesh = new THREE.Mesh(cloakGeo, robeOuterMat);
  cloakMesh.castShadow = true;
  cloakMesh.receiveShadow = true;
  rider.add(cloakMesh);

  const hemGeo = cloakGeo.clone();
  const hemMesh = new THREE.Mesh(hemGeo, crimsonTrimMat);
  hemMesh.position.y = -0.016;
  hemMesh.scale.set(0.99, 1, 0.99);
  cloakMesh.add(hemMesh);

  // Carried Golden Egg
  const eggPts = [
    new THREE.Vector2(0, -0.22),
    new THREE.Vector2(0.12, -0.15),
    new THREE.Vector2(0.16, -0.02),
    new THREE.Vector2(0.13, 0.14),
    new THREE.Vector2(0.05, 0.24),
    new THREE.Vector2(0, 0.26),
  ];
  const eggGeo = new THREE.LatheGeometry(eggPts, 20);
  safeComputeTangents(eggGeo);
  const carriedEgg = new THREE.Mesh(
    eggGeo,
    new THREE.MeshPhysicalMaterial({
      map: textures.goldenEgg,
      normalMap: textures.goldenEggNormal,
      normalScale: new THREE.Vector2(0.7, 0.7),
      color: 0xffe073,
      metalness: 0.95,
      roughness: 0.15,
      anisotropy: 0.6,
      emissive: 0xb45309,
      emissiveIntensity: 0.65,
    }),
  );
  carriedEgg.position.set(0.24, 0.24, -0.58);
  carriedEgg.rotation.x = 0.4;
  carriedEgg.visible = false;
  group.add(carriedEgg);

  return { group, cloakMesh, cloakBasePos, carriedEgg, boostRing };
}

export function createDragon(textures: ProceduralTextureSet): DragonRig {
  const group = new THREE.Group();
  const bodyPivot = new THREE.Group();
  group.add(bodyPivot);

  const scaleMat = new THREE.MeshPhysicalMaterial({
    map: textures.paintedDragonScales,
    normalMap: textures.dragonScalesNormal,
    normalScale: new THREE.Vector2(1.4, 1.4),
    roughnessMap: textures.dragonScalesRoughness,
    color: 0xa08874,
    roughness: 0.28,
    metalness: 0.26,
    clearcoat: 0.92,
    clearcoatRoughness: 0.16,
    envMapIntensity: 1.85,
  });

  const bellyMat = new THREE.MeshPhysicalMaterial({
    map: textures.paintedDragonScales,
    normalMap: textures.dragonScalesNormal,
    normalScale: new THREE.Vector2(1.0, 1.0),
    color: 0xba9670,
    roughness: 0.36,
    metalness: 0.18,
    clearcoat: 0.78,
    clearcoatRoughness: 0.22,
    envMapIntensity: 1.55,
  });

  const hornMat = new THREE.MeshPhysicalMaterial({
    color: 0x1d1612,
    roughness: 0.18,
    metalness: 0.24,
    clearcoat: 0.95,
    clearcoatRoughness: 0.14,
    envMapIntensity: 1.75,
  });

  const fangMat = new THREE.MeshPhysicalMaterial({
    color: 0xf6ebd6,
    roughness: 0.14,
    metalness: 0.05,
    clearcoat: 0.96,
    clearcoatRoughness: 0.1,
  });

  const wingMembraneMat = new THREE.MeshPhysicalMaterial({
    map: textures.dragonWingMembrane,
    normalMap: textures.dragonWingNormal,
    normalScale: new THREE.Vector2(0.95, 0.95),
    emissiveMap: textures.dragonWingGlow,
    emissive: 0xd97706,
    emissiveIntensity: 0.78,
    color: 0x916744,
    roughness: 0.34,
    metalness: 0.08,
    clearcoat: 0.72,
    clearcoatRoughness: 0.24,
    sheen: 0.45,
    sheenColor: new THREE.Color(0xc26c1a),
    envMapIntensity: 1.45,
    side: THREE.DoubleSide,
  });

  const eyeIrisMat = new THREE.MeshStandardMaterial({
    color: 0xffaa00,
    emissive: 0xff5e00,
    emissiveIntensity: 3.8,
    roughness: 0.08,
  });

  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x050201 });

  const throatMat = new THREE.MeshStandardMaterial({
    color: 0xff6600,
    emissive: 0xff4400,
    emissiveIntensity: 1.0,
    roughness: 0.2,
  });

  // 1. Sculpted Anatomical Torso + Shoulder/Hip Musculature
  const torsoProfile = [
    new THREE.Vector2(0.0, -3.55),
    new THREE.Vector2(0.88, -3.1),
    new THREE.Vector2(2.1, -2.0),
    new THREE.Vector2(2.26, -0.9),
    new THREE.Vector2(1.56, 0.8),
    new THREE.Vector2(1.78, 2.2),
    new THREE.Vector2(1.06, 3.3),
    new THREE.Vector2(0.0, 3.65),
  ];
  const torsoGeo = new THREE.LatheGeometry(torsoProfile, 24);
  torsoGeo.rotateX(Math.PI / 2);
  safeComputeTangents(torsoGeo);
  const torso = new THREE.Mesh(torsoGeo, scaleMat);
  torso.scale.set(1.1, 0.92, 1.0);
  torso.castShadow = true;
  torso.receiveShadow = true;
  bodyPivot.add(torso);

  // Muscular chest pectorals & wing-scapula deltoid bulges
  for (const side of [-1, 1]) {
    const scapula = new THREE.Mesh(new THREE.SphereGeometry(1.18, 12, 10), scaleMat);
    scapula.scale.set(0.85, 0.92, 1.25);
    scapula.position.set(side * 1.45, 0.82, -1.45);
    scapula.castShadow = true;
    bodyPivot.add(scapula);
  }

  for (let r = 0; r < 6; r++) {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(1.48 - r * 0.08, 0.22, 8, 18, Math.PI), bellyMat);
    rib.position.set(0, -0.58, -2.1 + r * 0.72);
    rib.rotation.x = Math.PI;
    bodyPivot.add(rib);
  }

  const makeCurvedSpike = (height: number, thickness: number) => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, height * 0.55, height * 0.2),
      new THREE.Vector3(0, height, height * 0.58),
    ]);
    return new THREE.TubeGeometry(curve, 7, thickness, 6, false);
  };
  for (let i = 0; i < 10; i++) {
    const sp = new THREE.Mesh(makeCurvedSpike(1.42 - i * 0.055, 0.14 - i * 0.008), hornMat);
    sp.position.set(0, 1.66 - i * 0.04, -2.55 + i * 0.65);
    sp.castShadow = true;
    bodyPivot.add(sp);
  }

  for (const side of [-1, 1]) {
    const hindThigh = new THREE.Mesh(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0, 0),
          new THREE.Vector2(0.78, 0.4),
          new THREE.Vector2(0.56, 1.5),
          new THREE.Vector2(0.28, 2.2),
          new THREE.Vector2(0, 2.3),
        ],
        12,
      ),
      scaleMat,
    );
    hindThigh.position.set(side * 1.5, -0.35, 1.85);
    hindThigh.rotation.x = -0.85;
    hindThigh.rotation.z = side * 0.25;
    hindThigh.castShadow = true;
    bodyPivot.add(hindThigh);

    const foreArm = new THREE.Mesh(
      new THREE.LatheGeometry(
        [
          new THREE.Vector2(0, 0),
          new THREE.Vector2(0.54, 0.35),
          new THREE.Vector2(0.32, 1.5),
          new THREE.Vector2(0, 1.7),
        ],
        10,
      ),
      scaleMat,
    );
    foreArm.position.set(side * 1.5, -0.7, -1.75);
    foreArm.rotation.x = 0.65;
    foreArm.rotation.z = side * 0.2;
    foreArm.castShadow = true;
    bodyPivot.add(foreArm);

    for (let c = -1; c <= 1; c++) {
      const claw = new THREE.Mesh(makeCurvedSpike(0.7, 0.068), hornMat);
      claw.position.set(side * 1.7 + c * 0.16, -2.05, -0.8);
      claw.rotation.x = Math.PI * 0.88;
      bodyPivot.add(claw);
    }
  }

  // 2. Two-Joint Sinuous Neck & Hyper-Detailed Horned Skull
  const neckPivot = new THREE.Group();
  neckPivot.position.set(0, 0.65, -2.95);
  bodyPivot.add(neckPivot);

  const neck1Geo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(1.44, 0.2),
      new THREE.Vector2(1.18, 1.4),
      new THREE.Vector2(0.96, 2.3),
      new THREE.Vector2(0.0, 2.45),
    ],
    16,
  );
  neck1Geo.rotateX(-Math.PI / 2.25);
  safeComputeTangents(neck1Geo);
  const neckLower = new THREE.Mesh(neck1Geo, scaleMat);
  neckLower.castShadow = true;
  neckPivot.add(neckLower);

  // Armored throat gullet folds under neck
  const throatRidge = new THREE.Mesh(new THREE.CapsuleGeometry(0.68, 1.65, 5, 10), bellyMat);
  throatRidge.rotation.x = Math.PI / 2.25;
  throatRidge.position.set(0, -0.45, -1.0);
  neckPivot.add(throatRidge);

  const neckMidPivot = new THREE.Group();
  neckMidPivot.position.set(0, 0.45, -2.0);
  neckPivot.add(neckMidPivot);

  const neck2Geo = new THREE.LatheGeometry(
    [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(1.04, 0.2),
      new THREE.Vector2(0.86, 1.3),
      new THREE.Vector2(0.75, 2.1),
      new THREE.Vector2(0.0, 2.2),
    ],
    14,
  );
  neck2Geo.rotateX(-Math.PI / 2.05);
  safeComputeTangents(neck2Geo);
  const neckUpper = new THREE.Mesh(neck2Geo, scaleMat);
  neckUpper.castShadow = true;
  neckMidPivot.add(neckUpper);

  for (let i = 0; i < 4; i++) {
    const nSpike = new THREE.Mesh(makeCurvedSpike(0.98, 0.095), hornMat);
    nSpike.position.set(0, 0.85, -0.25 - i * 0.52);
    neckMidPivot.add(nSpike);
  }

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.35, -1.95);
  neckMidPivot.add(headPivot);

  const skullShape = new THREE.Shape();
  skullShape.moveTo(0.2, -0.25);
  skullShape.lineTo(-1.1, -0.28);
  skullShape.lineTo(-2.72, -0.18);
  skullShape.quadraticCurveTo(-3.12, 0.16, -2.55, 0.48);
  skullShape.lineTo(-1.45, 0.72);
  skullShape.lineTo(-0.55, 0.94);
  skullShape.lineTo(0.35, 0.78);
  skullShape.closePath();

  const skullGeo = new THREE.ExtrudeGeometry(skullShape, {
    depth: 1.25,
    bevelEnabled: true,
    bevelThickness: 0.28,
    bevelSize: 0.22,
    bevelSegments: 3,
  });
  skullGeo.translate(0, 0, -0.625);
  skullGeo.rotateY(-Math.PI / 2);
  safeComputeTangents(skullGeo);
  const skullMesh = new THREE.Mesh(skullGeo, scaleMat);
  skullMesh.castShadow = true;
  headPivot.add(skullMesh);

  // Nasal horn spike on snout bridge
  const nasalHorn = new THREE.Mesh(makeCurvedSpike(0.68, 0.09), hornMat);
  nasalHorn.position.set(0, 0.52, -2.42);
  nasalHorn.rotation.x = -0.3;
  headPivot.add(nasalHorn);

  // Upper Jagged Curved Ivory Fangs
  for (const side of [-1, 1]) {
    for (let f = 0; f < 6; f++) {
      const fang = new THREE.Mesh(new THREE.ConeGeometry(0.072, 0.44 - f * 0.032, 6), fangMat);
      fang.position.set(side * (0.58 - f * 0.065), -0.35, -1.2 - f * 0.32);
      fang.rotation.x = Math.PI - 0.16;
      headPivot.add(fang);
    }
  }

  // Molten Throat Glow + Mouth Marker + Real-Time Flickering Fire Light
  const throat = new THREE.Mesh(new THREE.SphereGeometry(0.68, 12, 12), throatMat);
  throat.position.set(0, -0.18, -1.65);
  headPivot.add(throat);

  const mouthMarker = new THREE.Object3D();
  mouthMarker.position.set(0, -0.25, -3.28);
  headPivot.add(mouthMarker);

  const mouthLight = new THREE.PointLight(0xff721c, 0, 92, 1.3);
  mouthLight.position.set(0, -0.25, -3.45);
  headPivot.add(mouthLight);

  const makeCurvedHorn = (len: number, radius: number, spreadX: number, liftY: number) => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(spreadX * 0.45, liftY * 0.55, len * 0.45),
      new THREE.Vector3(spreadX, liftY, len),
    ]);
    return new THREE.TubeGeometry(curve, 11, radius, 7, false);
  };

  for (const side of [-1, 1]) {
    // Realistic Glowing Amber Eye + Vertical Reptile Slit Pupil + Armored Brow Ridge
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.21, 12, 12), eyeIrisMat);
    eye.position.set(side * 0.82, 0.36, -1.25);
    headPivot.add(eye);

    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), pupilMat);
    pupil.scale.set(0.32, 1.35, 1.15);
    pupil.position.set(side * 0.94, 0.36, -1.31);
    headPivot.add(pupil);

    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.56), hornMat);
    brow.position.set(side * 0.78, 0.56, -1.25);
    brow.rotation.z = -side * 0.28;
    headPivot.add(brow);

    // Sweeping Horntail Crown & Cheek Horns
    const crownHorn = new THREE.Mesh(makeCurvedHorn(2.75, 0.175, side * 0.68, 0.98), hornMat);
    crownHorn.position.set(side * 0.58, 0.72, -0.05);
    headPivot.add(crownHorn);

    const midHorn = new THREE.Mesh(makeCurvedHorn(1.9, 0.13, side * 0.9, 0.34), hornMat);
    midHorn.position.set(side * 0.78, 0.38, -0.25);
    headPivot.add(midHorn);

    const cheekHorn = new THREE.Mesh(makeCurvedHorn(1.4, 0.1, side * 0.95, -0.25), hornMat);
    cheekHorn.position.set(side * 0.82, 0.02, -0.45);
    headPivot.add(cheekHorn);
  }

  // Sculpted Articulated Lower Jaw with Fangs & Glowing Inner Tongue
  const jawPivot = new THREE.Group();
  jawPivot.position.set(0, -0.28, -0.45);
  headPivot.add(jawPivot);

  const jawShape = new THREE.Shape();
  jawShape.moveTo(0.2, 0.15);
  jawShape.lineTo(-2.58, 0.05);
  jawShape.quadraticCurveTo(-2.78, -0.18, -2.38, -0.35);
  jawShape.lineTo(-0.3, -0.42);
  jawShape.closePath();

  const jawGeo = new THREE.ExtrudeGeometry(jawShape, {
    depth: 0.96,
    bevelEnabled: true,
    bevelThickness: 0.16,
    bevelSize: 0.14,
    bevelSegments: 2,
  });
  jawGeo.translate(0, 0, -0.48);
  jawGeo.rotateY(-Math.PI / 2);
  const jawMesh = new THREE.Mesh(jawGeo, scaleMat);
  jawPivot.add(jawMesh);

  for (const side of [-1, 1]) {
    for (let f = 0; f < 5; f++) {
      const lFang = new THREE.Mesh(new THREE.ConeGeometry(0.064, 0.35, 5), fangMat);
      lFang.position.set(side * (0.42 - f * 0.055), 0.12, -1.05 - f * 0.34);
      lFang.rotation.x = 0.16;
      jawPivot.add(lFang);
    }
  }

  // 3. Colossal Sculpted Wyvern Wings (~35m span with Wrist Knuckles & Scalloped Membranes)
  const buildWing = (side: number): { inner: THREE.Group; outer: THREE.Group } => {
    const inner = new THREE.Group();
    inner.position.set(side * 1.65, 1.1, -1.35);
    bodyPivot.add(inner);

    const innerCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(side * 3.1, 0.45, -0.35),
      new THREE.Vector3(side * 6.2, 0.15, -0.2),
    ]);
    const innerBone = new THREE.Mesh(new THREE.TubeGeometry(innerCurve, 12, 0.31, 8, false), scaleMat);
    innerBone.castShadow = true;
    inner.add(innerBone);

    const innerShape = new THREE.Shape();
    innerShape.moveTo(0, 0.35);
    innerShape.lineTo(side * 6.2, -0.2);
    innerShape.lineTo(side * 5.9, -4.8);
    innerShape.quadraticCurveTo(side * 3.1, -3.1, 0, -4.4);
    innerShape.closePath();

    const innerMemGeo = new THREE.ShapeGeometry(innerShape, 12);
    innerMemGeo.rotateX(-Math.PI / 2);
    safeComputeTangents(innerMemGeo);
    const innerMem = new THREE.Mesh(innerMemGeo, wingMembraneMat);
    innerMem.castShadow = true;
    inner.add(innerMem);

    const outer = new THREE.Group();
    outer.position.set(side * 6.2, 0.15, -0.2);
    inner.add(outer);

    const wristKnuckle = new THREE.Mesh(new THREE.SphereGeometry(0.36, 10, 8), scaleMat);
    outer.add(wristKnuckle);

    const thumbClaw = new THREE.Mesh(makeCurvedSpike(1.12, 0.12), hornMat);
    thumbClaw.position.set(side * 0.1, 0.18, -0.35);
    thumbClaw.rotation.x = -Math.PI / 2.6;
    outer.add(thumbClaw);

    const fingerConfigs: [number, number, number, number][] = [
      [side * 10.1, 1.35, -0.25, 0.22],
      [side * 7.8, 3.9, -0.45, 0.135],
      [side * 4.6, 5.0, -0.55, 0.115],
      [side * 1.4, 5.2, -0.45, 0.1],
    ];
    for (const [fx, fz, fy, rad] of fingerConfigs) {
      const fCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(fx * 0.52, fy * 0.3 + 0.35, fz * 0.45),
        new THREE.Vector3(fx, fy, fz),
      ]);
      const fBone = new THREE.Mesh(new THREE.TubeGeometry(fCurve, 10, rad, 6, false), scaleMat);
      fBone.castShadow = true;
      outer.add(fBone);
    }

    const outerShape = new THREE.Shape();
    outerShape.moveTo(0, 0);
    outerShape.quadraticCurveTo(side * 5.1, 0.2, side * 10.1, -1.35);
    outerShape.quadraticCurveTo(side * 8.3, -1.9, side * 7.8, -3.9);
    outerShape.quadraticCurveTo(side * 5.7, -3.4, side * 4.6, -5.0);
    outerShape.quadraticCurveTo(side * 2.7, -3.8, side * 1.4, -5.2);
    outerShape.quadraticCurveTo(side * 0.5, -3.9, 0, -4.6);
    outerShape.closePath();

    const outerMemGeo = new THREE.ShapeGeometry(outerShape, 12);
    outerMemGeo.rotateX(-Math.PI / 2);
    safeComputeTangents(outerMemGeo);
    const outerMem = new THREE.Mesh(outerMemGeo, wingMembraneMat);
    outerMem.castShadow = true;
    outer.add(outerMem);

    return { inner, outer };
  };

  const leftWing = buildWing(-1);
  const rightWing = buildWing(1);

  // 4. 7-Segment Articulated Whip Tail with Curved Spines & Mace Club
  const tailSegments: THREE.Group[] = [];
  let parentNode: THREE.Object3D = bodyPivot;
  for (let i = 0; i < 7; i++) {
    const segGroup = new THREE.Group();
    segGroup.position.set(0, i === 0 ? 0.08 : 0, i === 0 ? 3.25 : 1.6);
    parentNode.add(segGroup);

    const rTop = 0.94 - i * 0.11;
    const rBot = 0.8 - i * 0.11;
    const segMesh = new THREE.Mesh(new THREE.CylinderGeometry(rBot, rTop, 1.75, 10), scaleMat);
    segMesh.rotation.x = Math.PI / 2;
    segMesh.position.set(0, 0, 0.82);
    segMesh.castShadow = true;
    segGroup.add(segMesh);

    const segSpike = new THREE.Mesh(makeCurvedSpike(0.78 - i * 0.05, 0.08), hornMat);
    segSpike.position.set(0, rTop * 0.88, 0.82);
    segGroup.add(segSpike);

    if (i === 6) {
      const mace = new THREE.Mesh(new THREE.DodecahedronGeometry(0.72, 1), hornMat);
      mace.position.set(0, 0, 1.85);
      segGroup.add(mace);
      for (const ang of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
        const sp = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.95, 5), hornMat);
        sp.position.set(Math.cos(ang) * 0.56, Math.sin(ang) * 0.56, 1.9);
        sp.rotation.z = ang - Math.PI / 2;
        segGroup.add(sp);
      }
    }

    tailSegments.push(segGroup);
    parentNode = segGroup;
  }

  return {
    group,
    bodyPivot,
    neckPivot,
    neckMidPivot,
    headPivot,
    jawPivot,
    leftWingInner: leftWing.inner,
    leftWingOuter: leftWing.outer,
    rightWingInner: rightWing.inner,
    rightWingOuter: rightWing.outer,
    tailSegments,
    throatMat,
    mouthMarker,
    mouthLight,
  };
}

export function createTriwizardArena(textures: ProceduralTextureSet): ArenaBuildResult {
  const group = new THREE.Group();
  const colliders: RockCollider[] = [];

  // 1. Hand-Painted Stormy Highlands Dusk Sky Dome
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(560, 40, 24),
    new THREE.MeshBasicMaterial({ map: textures.paintedSky, side: THREE.BackSide, fog: false }),
  );
  group.add(skyDome);

  // 2. Rain-Varnished Glossy Flagstone Arena Floor (Painted Texture + Mirror Rain Clearcoat)
  const arenaGeo = new THREE.CircleGeometry(120, 72);
  safeComputeTangents(arenaGeo);
  const arenaMat = new THREE.MeshPhysicalMaterial({
    map: textures.paintedStoneArena,
    normalMap: textures.stoneArenaNormal,
    normalScale: new THREE.Vector2(1.25, 1.25),
    roughnessMap: textures.stoneArenaRoughness,
    roughness: 0.42,
    metalness: 0.12,
    clearcoat: 1.0,
    clearcoatRoughness: 0.12,
    clearcoatRoughnessMap: textures.stoneArenaRoughness,
    envMapIntensity: 1.85,
  });

  const terrainMat = new THREE.MeshPhysicalMaterial({
    map: textures.terrainGrassRock,
    roughness: 0.7,
    metalness: 0.04,
    clearcoat: 0.55,
    clearcoatRoughness: 0.35,
  });

  const gothicStoneMat = new THREE.MeshPhysicalMaterial({
    map: textures.gothicWall,
    normalMap: textures.gothicWallNormal,
    normalScale: new THREE.Vector2(1.1, 1.1),
    color: 0xa49e98,
    roughness: 0.38,
    metalness: 0.1,
    clearcoat: 0.82,
    clearcoatRoughness: 0.2,
    envMapIntensity: 1.55,
  });

  const castleMat = new THREE.MeshPhysicalMaterial({
    map: textures.gothicCastle,
    emissive: 0x452b12,
    emissiveMap: textures.gothicCastle,
    emissiveIntensity: 0.85,
    roughness: 0.42,
    metalness: 0.12,
    clearcoat: 0.78,
    clearcoatRoughness: 0.22,
    envMapIntensity: 1.5,
  });

  const rockMat = new THREE.MeshPhysicalMaterial({
    map: textures.gothicWall,
    normalMap: textures.gothicWallNormal,
    normalScale: new THREE.Vector2(1.4, 1.4),
    color: 0x6e6862,
    roughness: 0.44,
    metalness: 0.08,
    clearcoat: 0.8,
    clearcoatRoughness: 0.24,
    envMapIntensity: 1.45,
  });

  const slateRoofMat = new THREE.MeshPhysicalMaterial({
    color: 0x1d2530,
    roughness: 0.22,
    metalness: 0.2,
    clearcoat: 0.96,
    clearcoatRoughness: 0.12,
    envMapIntensity: 1.8,
  });

  const outerGround = new THREE.Mesh(new THREE.CircleGeometry(550, 64), terrainMat);
  outerGround.rotation.x = -Math.PI / 2;
  outerGround.position.y = -0.2;
  outerGround.receiveShadow = true;
  group.add(outerGround);

  const arenaFloor = new THREE.Mesh(arenaGeo, arenaMat);
  arenaFloor.rotation.x = -Math.PI / 2;
  arenaFloor.position.y = 0.02;
  arenaFloor.receiveShadow = true;
  group.add(arenaFloor);

  // Etched Triwizard Concentric Magic Rings
  const runeLineMat = new THREE.MeshBasicMaterial({
    color: 0xbfb39a,
    transparent: true,
    opacity: 0.28,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  for (const [rIn, rOut] of [
    [22, 23.1],
    [52, 53.0],
    [88, 89.2],
  ]) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(rIn, rOut, 64), runeLineMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.05;
    group.add(ring);
  }

  // Real-Life Scorched Dragon Fire Craters & Soot Scorch Marks on the Stone Floor
  const scorchMat = new THREE.MeshBasicMaterial({
    color: 0x0b0908,
    transparent: true,
    opacity: 0.54,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    depthWrite: false,
  });
  for (const [sx, sz, sr] of [
    [-8, -56, 7.5],
    [12, -48, 8.5],
    [-16, -24, 6.2],
    [18, -14, 7.8],
    [0, -64, 9.2],
    [-10, 12, 6.8],
    [14, 24, 7.2],
  ]) {
    const scorch = new THREE.Mesh(new THREE.CircleGeometry(sr, 20), scorchMat);
    scorch.rotation.x = -Math.PI / 2;
    scorch.position.set(sx, 0.04, sz);
    group.add(scorch);
  }

  // Heavy Rusted Forged Iron Dragon Anchor Stakes & Broken Chains
  const chainMat = new THREE.MeshStandardMaterial({ color: 0x262220, roughness: 0.45, metalness: 0.88 });
  for (const [ax, az, endX, endZ] of [
    [-22, -52, -10, -40],
    [24, -50, 11, -38],
  ]) {
    const stake = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.65, 3.2, 8), chainMat);
    stake.position.set(ax, 1.5, az);
    stake.rotation.z = ax < 0 ? -0.22 : 0.22;
    stake.castShadow = true;
    group.add(stake);

    const chainCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(ax, 2.5, az),
      new THREE.Vector3((ax + endX) * 0.5, 0.25, (az + endZ) * 0.5),
      new THREE.Vector3(endX, 0.16, endZ),
    ]);
    const chain = new THREE.Mesh(new THREE.TubeGeometry(chainCurve, 14, 0.14, 6, false), chainMat);
    chain.castShadow = true;
    group.add(chain);
  }

  // Scattered Natural Arena Rubble Stones (InstancedMesh)
  const rubbleGeo = new THREE.DodecahedronGeometry(0.55, 0);
  const rubbleCount = 220;
  const rubble = new THREE.InstancedMesh(rubbleGeo, rockMat, rubbleCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < rubbleCount; i++) {
    const ang = Math.random() * Math.PI * 2;
    const rad = 14 + Math.random() * 96;
    const rx = Math.cos(ang) * rad;
    const rz = Math.sin(ang) * rad;
    const s = 0.45 + Math.random() * 1.45;
    dummy.position.set(rx, s * 0.22, rz);
    dummy.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
    dummy.scale.set(s * 1.25, s * 0.55, s);
    dummy.updateMatrix();
    rubble.setMatrixAt(i, dummy.matrix);
  }
  rubble.receiveShadow = true;
  rubble.computeBoundingSphere();
  group.add(rubble);

  // 3. Highland Mountain Backdrop + 450 Dark Scottish Pine Trees Ringing the Stadium Hills
  const mountainGeo = new THREE.ConeGeometry(52, 95, 7);
  const mountainMat = new THREE.MeshStandardMaterial({ color: 0x222832, roughness: 0.95, flatShading: true });
  const mountainCount = 32;
  const mountains = new THREE.InstancedMesh(mountainGeo, mountainMat, mountainCount);
  for (let i = 0; i < mountainCount; i++) {
    const angle = (i / mountainCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.12;
    const dist = 265 + Math.random() * 145;
    const s = 0.9 + Math.random() * 1.5;
    dummy.position.set(Math.cos(angle) * dist, 34 * s - 8, Math.sin(angle) * dist);
    dummy.rotation.set(0, Math.random() * Math.PI, 0);
    dummy.scale.set(s * 1.3, s, s * 1.3);
    dummy.updateMatrix();
    mountains.setMatrixAt(i, dummy.matrix);
  }
  mountains.computeBoundingSphere();
  group.add(mountains);

  const pineGeo = new THREE.ConeGeometry(3.2, 16, 6);
  const pineMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.94, flatShading: true });
  const pineCount = 450;
  const pines = new THREE.InstancedMesh(pineGeo, pineMat, pineCount);
  const pinePalette = [new THREE.Color(0x162218), new THREE.Color(0x1b2b1d), new THREE.Color(0x213020)];
  for (let i = 0; i < pineCount; i++) {
    const angle = (i / pineCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.15;
    const dist = 168 + Math.random() * 150;
    const s = 0.8 + Math.random() * 1.25;
    dummy.position.set(Math.cos(angle) * dist, 7.5 * s - 0.5, Math.sin(angle) * dist);
    dummy.rotation.set(0, Math.random() * Math.PI, 0);
    dummy.scale.set(s, s * (0.9 + Math.random() * 0.35), s);
    dummy.updateMatrix();
    pines.setMatrixAt(i, dummy.matrix);
    pines.setColorAt(i, pinePalette[i % pinePalette.length]);
  }
  pines.computeBoundingSphere();
  if (pines.instanceColor) pines.instanceColor.needsUpdate = true;
  group.add(pines);

  // Subtle Crepuscular Sunbeams (Volumetric Atmospheric God-Ray Cones piercing storm clouds)
  const rayMat = new THREE.MeshBasicMaterial({
    color: 0xffdfad,
    transparent: true,
    opacity: 0.036,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  for (const [rx, rz, rRad] of [
    [6, -72, 18],
    [32, -32, 22],
    [-28, -48, 20],
  ]) {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(rRad * 0.32, rRad, 150, 16, 1, true), rayMat);
    shaft.position.set(rx + 28, 70, rz - 22);
    shaft.rotation.z = 0.34;
    shaft.rotation.x = 0.24;
    group.add(shaft);
  }

  // 4. Towering Hogwarts Castle Cathedrals & Pointed Spires
  const buildCastleCluster = (cx: number, cz: number, scale: number, rotY: number) => {
    const cGroup = new THREE.Group();
    cGroup.position.set(cx, 0, cz);
    cGroup.rotation.y = rotY;
    cGroup.scale.setScalar(scale);

    const keep = new THREE.Mesh(new THREE.BoxGeometry(36, 52, 24), castleMat);
    keep.position.y = 26;
    cGroup.add(keep);

    const keepRoof = new THREE.Mesh(new THREE.ConeGeometry(22, 28, 4), slateRoofMat);
    keepRoof.position.y = 66;
    keepRoof.rotation.y = Math.PI / 4;
    cGroup.add(keepRoof);

    const centralTower = new THREE.Mesh(new THREE.CylinderGeometry(7.5, 9.5, 94, 12), castleMat);
    centralTower.position.set(0, 47, 0);
    cGroup.add(centralTower);

    const centralSpire = new THREE.Mesh(new THREE.ConeGeometry(9.4, 38, 12), slateRoofMat);
    centralSpire.position.set(0, 113, 0);
    cGroup.add(centralSpire);

    const turretSpecs = [
      { x: -19, z: 8, r: 5.5, h: 68, sh: 24 },
      { x: 18, z: 6, r: 6.2, h: 76, sh: 28 },
      { x: -12, z: -12, r: 4.8, h: 62, sh: 21 },
      { x: 14, z: -11, r: 5.0, h: 64, sh: 22 },
      { x: 28, z: -2, r: 4.4, h: 56, sh: 20 },
    ];
    for (const t of turretSpecs) {
      const cyl = new THREE.Mesh(new THREE.CylinderGeometry(t.r * 0.9, t.r, t.h, 10), castleMat);
      cyl.position.set(t.x, t.h / 2, t.z);
      cGroup.add(cyl);

      const spire = new THREE.Mesh(new THREE.ConeGeometry(t.r * 1.15, t.sh, 10), slateRoofMat);
      spire.position.set(t.x, t.h + t.sh / 2, t.z);
      cGroup.add(spire);
    }

    group.add(cGroup);
  };

  buildCastleCluster(24, -172, 1.55, -0.18);
  buildCastleCluster(-58, -168, 1.25, 0.28);
  buildCastleCluster(145, -135, 1.0, -0.75);

  // 5. Jagged Arena Rock Spires + Tight Defensive Basalt Pillars Around Egg Shrine
  const spireConfigs = [
    { x: -34, z: -26, r: 6.2, h: 19 },
    { x: 36, z: -22, r: 6.8, h: 22 },
    { x: -48, z: 22, r: 7.4, h: 23 },
    { x: 46, z: 26, r: 6.5, h: 20 },
    { x: -25, z: -56, r: 5.4, h: 16 },
    { x: 26, z: -54, r: 5.6, h: 17 },
    { x: -66, z: -4, r: 7.8, h: 25 },
    { x: 68, z: -6, r: 7.4, h: 24 },
    { x: -28, z: 52, r: 5.0, h: 14 },
    { x: 30, z: 54, r: 5.2, h: 15 },
    // Spaced basalt spires creating clean scenic lanes around the Shrine
    { x: -22, z: -60, r: 4.3, h: 18 },
    { x: 22, z: -60, r: 4.3, h: 18 },
    { x: -24, z: -94, r: 4.6, h: 20 },
    { x: 24, z: -94, r: 4.6, h: 20 },
  ];
  for (const cfg of spireConfigs) {
    const spireGroup = new THREE.Group();
    spireGroup.position.set(cfg.x, 0, cfg.z);

    const mainSpire = new THREE.Mesh(new THREE.ConeGeometry(cfg.r, cfg.h, 7), rockMat);
    mainSpire.position.y = cfg.h * 0.48;
    mainSpire.rotation.y = Math.random() * Math.PI;
    mainSpire.castShadow = true;
    mainSpire.receiveShadow = true;
    spireGroup.add(mainSpire);

    for (let b = 0; b < 3; b++) {
      const ang = (b / 3) * Math.PI * 2 + 0.5;
      const bSize = cfg.r * (0.45 + Math.random() * 0.25);
      const boulder = new THREE.Mesh(new THREE.DodecahedronGeometry(bSize, 0), rockMat);
      boulder.position.set(Math.cos(ang) * cfg.r * 0.65, bSize * 0.5, Math.sin(ang) * cfg.r * 0.65);
      boulder.castShadow = true;
      boulder.receiveShadow = true;
      spireGroup.add(boulder);
    }

    group.add(spireGroup);
    colliders.push({ x: cfg.x, z: cfg.z, radius: cfg.r * 0.9, height: cfg.h });
  }

  // 6. Monumental 4-Tier Gothic Colosseum with True Pointed Extruded Arches
  const lowerParapet = new THREE.Mesh(
    new THREE.CylinderGeometry(116, 117.5, 8.5, 64, 1, true),
    gothicStoneMat,
  );
  lowerParapet.position.y = 4.25;
  lowerParapet.material.side = THREE.DoubleSide;
  lowerParapet.receiveShadow = true;
  group.add(lowerParapet);

  const parapetCap = new THREE.Mesh(new THREE.TorusGeometry(116, 0.9, 8, 64), gothicStoneMat);
  parapetCap.rotation.x = Math.PI / 2;
  parapetCap.position.y = 8.6;
  group.add(parapetCap);

  const tierSpecs = [
    { inner: 117, outer: 126, y: 9.0 },
    { inner: 126, outer: 135, y: 16.5 },
    { inner: 135, outer: 144, y: 24.0 },
    { inner: 144, outer: 153, y: 31.5 },
  ];
  const galleryTorchBackMat = new THREE.MeshStandardMaterial({
    color: 0x261b14,
    emissive: 0x70370e,
    emissiveIntensity: 0.48,
    roughness: 0.9,
    side: THREE.DoubleSide,
  });

  for (const tier of tierSpecs) {
    const riser = new THREE.Mesh(
      new THREE.CylinderGeometry(tier.outer, tier.inner, 7.2, 64, 1, true),
      galleryTorchBackMat,
    );
    riser.position.y = tier.y - 3.4;
    group.add(riser);

    const deck = new THREE.Mesh(new THREE.RingGeometry(tier.inner, tier.outer, 64), gothicStoneMat);
    deck.rotation.x = -Math.PI / 2;
    deck.position.y = tier.y;
    deck.receiveShadow = true;
    group.add(deck);
  }

  const outerWall = new THREE.Mesh(new THREE.CylinderGeometry(153, 155, 42, 64, 1, true), gothicStoneMat);
  outerWall.position.y = 21;
  outerWall.material.side = THREE.DoubleSide;
  group.add(outerWall);

  const archShape = new THREE.Shape();
  archShape.moveTo(-4.8, 0);
  archShape.lineTo(-4.8, 7.6);
  archShape.lineTo(4.8, 7.6);
  archShape.lineTo(4.8, 0);
  archShape.lineTo(3.4, 0);
  archShape.lineTo(3.4, 4.4);
  archShape.quadraticCurveTo(3.2, 6.2, 0, 7.0);
  archShape.quadraticCurveTo(-3.2, 6.2, -3.4, 4.4);
  archShape.lineTo(-3.4, 0);
  archShape.closePath();

  const archGeo = new THREE.ExtrudeGeometry(archShape, {
    depth: 1.5,
    bevelEnabled: true,
    bevelThickness: 0.18,
    bevelSize: 0.14,
    bevelSegments: 2,
  });
  archGeo.translate(0, 0, -0.75);

  const archesPerTier = 48;
  const totalArches = archesPerTier * tierSpecs.length;
  const archInst = new THREE.InstancedMesh(archGeo, gothicStoneMat, totalArches);
  let aIdx = 0;
  for (const tier of tierSpecs) {
    const r = tier.outer - 1.2;
    const widthScale = (2 * Math.PI * r) / (archesPerTier * 9.5);
    for (let i = 0; i < archesPerTier; i++) {
      const ang = (i / archesPerTier) * Math.PI * 2;
      dummy.position.set(Math.cos(ang) * r, tier.y, Math.sin(ang) * r);
      dummy.rotation.set(0, Math.atan2(-Math.cos(ang), -Math.sin(ang)), 0);
      dummy.scale.set(widthScale, 1.0, 1.0);
      dummy.updateMatrix();
      archInst.setMatrixAt(aIdx++, dummy.matrix);
    }
  }
  archInst.computeBoundingSphere();
  group.add(archInst);

  // 7. Champions' Dressing Tent / Locker-Room Exit Gatehouse at South Arena Perimeter (z = +108)
  const tentExitGroup = new THREE.Group();
  tentExitGroup.position.set(0, 0, 108);
  group.add(tentExitGroup);

  const tentWallL = new THREE.Mesh(new THREE.BoxGeometry(3.4, 9.2, 10), gothicStoneMat);
  tentWallL.position.set(-6.4, 4.6, 4.2);
  tentExitGroup.add(tentWallL);

  const tentWallR = new THREE.Mesh(new THREE.BoxGeometry(3.4, 9.2, 10), gothicStoneMat);
  tentWallR.position.set(6.4, 4.6, 4.2);
  tentExitGroup.add(tentWallR);

  const tentLintel = new THREE.Mesh(new THREE.BoxGeometry(16.2, 2.6, 10), gothicStoneMat);
  tentLintel.position.set(0, 8.6, 4.2);
  tentExitGroup.add(tentLintel);

  const tentBackWall = new THREE.Mesh(
    new THREE.BoxGeometry(10.2, 7.8, 1.0),
    new THREE.MeshStandardMaterial({ color: 0x161214, roughness: 0.9 }),
  );
  tentBackWall.position.set(0, 3.9, 8.8);
  tentExitGroup.add(tentBackWall);

  const tentCanopyMat = new THREE.MeshPhysicalMaterial({
    color: 0x5c181d,
    bumpMap: textures.robeFabricBump,
    bumpScale: 0.015,
    roughness: 0.45,
    clearcoat: 0.42,
    side: THREE.DoubleSide,
  });
  const tentRoof = new THREE.Mesh(new THREE.ConeGeometry(9.2, 5.6, 4), tentCanopyMat);
  tentRoof.rotation.y = Math.PI / 4;
  tentRoof.position.set(0, 12.2, 3.6);
  tentExitGroup.add(tentRoof);

  for (const side of [-1, 1]) {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.15, 9.2, 10), gothicStoneMat);
    pillar.position.set(side * 5.0, 4.6, -1.0);
    tentExitGroup.add(pillar);

    const curtain = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.55, 8.2, 10, 1, true, 0, Math.PI), tentCanopyMat);
    curtain.position.set(side * 3.8, 4.1, -0.4);
    curtain.rotation.y = side > 0 ? Math.PI * 0.7 : -Math.PI * 0.3;
    tentExitGroup.add(curtain);
  }
  const tentDoorGlow = new THREE.PointLight(0xffad48, 34, 24, 1.4);
  tentDoorGlow.position.set(0, 5.8, 2.2);
  tentExitGroup.add(tentDoorGlow);

  // 8. 3,400 Detailed Sculpted Spectators (14-seg Cloaks & Shoulders, Diverse Skin Tones, Waving Arms & Wizard Hats!)
  const spectatorCount = 3400;

  // Sculpted organic cloak + waist + shoulders human torso (smooth lathe profile)
  const specBodyProfile = [
    new THREE.Vector2(0.0, -0.78),
    new THREE.Vector2(0.46, -0.78),
    new THREE.Vector2(0.42, -0.18),
    new THREE.Vector2(0.32, 0.16),
    new THREE.Vector2(0.44, 0.42),
    new THREE.Vector2(0.38, 0.62),
    new THREE.Vector2(0.16, 0.72),
    new THREE.Vector2(0.0, 0.74),
  ];
  const specBodyGeo = new THREE.LatheGeometry(specBodyProfile, 14);
  const specHeadGeo = new THREE.SphereGeometry(0.24, 12, 10);
  specHeadGeo.scale(0.92, 1.08, 0.96);

  // Paired raised cheering arms geometry (merged left+right waving silhouettes!)
  const armCurveL = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.36, 0.46, 0.04),
    new THREE.Vector3(-0.56, 0.78, 0.14),
    new THREE.Vector3(-0.48, 1.12, 0.18),
  ]);
  const armCurveR = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.36, 0.46, 0.04),
    new THREE.Vector3(0.56, 0.80, 0.14),
    new THREE.Vector3(0.48, 1.14, 0.18),
  ]);
  const lArmGeo = new THREE.TubeGeometry(armCurveL, 6, 0.085, 6, false);
  const rArmGeo = new THREE.TubeGeometry(armCurveR, 6, 0.085, 6, false);
  // Combine both raised arms cleanly into a single geometry
  const lPos = lArmGeo.attributes.position.array;
  const rPos = rArmGeo.attributes.position.array;
  const lNorm = lArmGeo.attributes.normal.array;
  const rNorm = rArmGeo.attributes.normal.array;
  const lIdx = lArmGeo.index!.array;
  const rIdx = rArmGeo.index!.array;
  const specArmsGeo = new THREE.BufferGeometry();
  const armPositions = new Float32Array(lPos.length + rPos.length);
  armPositions.set(lPos, 0);
  armPositions.set(rPos, lPos.length);
  const armNormals = new Float32Array(lNorm.length + rNorm.length);
  armNormals.set(lNorm, 0);
  armNormals.set(rNorm, lNorm.length);
  const armIndices = new Uint16Array(lIdx.length + rIdx.length);
  armIndices.set(lIdx, 0);
  const vOffset = lPos.length / 3;
  for (let k = 0; k < rIdx.length; k++) armIndices[lIdx.length + k] = rIdx[k] + vOffset;
  specArmsGeo.setAttribute('position', new THREE.BufferAttribute(armPositions, 3));
  specArmsGeo.setAttribute('normal', new THREE.BufferAttribute(armNormals, 3));
  specArmsGeo.setIndex(new THREE.BufferAttribute(armIndices, 1));
  lArmGeo.dispose();
  rArmGeo.dispose();

  // Wizard hat brim + pointed crown merged profile
  const hatProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.44, 0.0),
    new THREE.Vector2(0.43, 0.04),
    new THREE.Vector2(0.24, 0.06),
    new THREE.Vector2(0.14, 0.34),
    new THREE.Vector2(0.02, 0.62),
    new THREE.Vector2(0.0, 0.64),
  ];
  const specHatGeo = new THREE.LatheGeometry(hatProfile, 12);

  const specBodyMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.48,
    clearcoat: 0.42,
    clearcoatRoughness: 0.32,
  });
  const specHeadMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.44,
    clearcoat: 0.25,
  });
  const specHatMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.46,
    clearcoat: 0.45,
  });

  const spectatorsBody = new THREE.InstancedMesh(specBodyGeo, specBodyMat, spectatorCount);
  const spectatorsHead = new THREE.InstancedMesh(specHeadGeo, specHeadMat, spectatorCount);
  const spectatorsArms = new THREE.InstancedMesh(specArmsGeo, specBodyMat, spectatorCount);
  const spectatorsHats = new THREE.InstancedMesh(specHatGeo, specHatMat, spectatorCount);
  spectatorsBody.frustumCulled = false;
  spectatorsHead.frustumCulled = false;
  spectatorsArms.frustumCulled = false;
  spectatorsHats.frustumCulled = false;

  const outfitPalette = [
    new THREE.Color(0x881f22), // Gryffindor scarlet
    new THREE.Color(0x1b5e38), // Slytherin emerald
    new THREE.Color(0x21417d), // Ravenclaw sapphire
    new THREE.Color(0xb88b1e), // Hufflepuff amber
    new THREE.Color(0x4b245c), // Wizard plum
    new THREE.Color(0x2f3b4c), // Highland slate
    new THREE.Color(0x5b3724), // Chestnut wool
    new THREE.Color(0x252830), // Charcoal cloak
    new THREE.Color(0x6e4726), // Camel coat
    new THREE.Color(0x3a4d39), // Forest cloak
  ];
  const skinPalette = [
    new THREE.Color(0xf0c9ab),
    new THREE.Color(0xe2b18d),
    new THREE.Color(0xc9926c),
    new THREE.Color(0xa66e4e),
    new THREE.Color(0x7d4c32),
    new THREE.Color(0xdcb49a),
  ];

  const spectatorTransforms: ArenaBuildResult['spectatorTransforms'] = [];
  for (let i = 0; i < spectatorCount; i++) {
    const tier = tierSpecs[i % tierSpecs.length];
    const angle = (i / spectatorCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.04;
    const r = tier.inner + 0.75 + Math.random() * 7.2;
    const x = Math.cos(angle) * r;
    const z = Math.sin(angle) * r;
    const y = tier.y + 0.78;
    const rotY = Math.atan2(-x, -z);
    const scale = 0.88 + Math.random() * 0.3;
    const phase = Math.random() * Math.PI * 2;
    const hasHat = Math.random() < 0.42;

    spectatorTransforms.push({ x, y, z, rotY, phase, scale, hasHat });

    dummy.position.set(x, y, z);
    dummy.rotation.set(0, rotY, 0);
    dummy.scale.setScalar(scale);
    dummy.updateMatrix();
    spectatorsBody.setMatrixAt(i, dummy.matrix);
    spectatorsArms.setMatrixAt(i, dummy.matrix);

    dummy.position.set(x, y + 0.94 * scale, z);
    dummy.updateMatrix();
    spectatorsHead.setMatrixAt(i, dummy.matrix);

    if (hasHat) {
      dummy.position.set(x, y + 1.12 * scale, z);
      dummy.rotation.set((Math.random() - 0.5) * 0.15, rotY, (Math.random() - 0.5) * 0.12);
      dummy.scale.setScalar(scale);
    } else {
      dummy.position.set(0, -500, 0);
      dummy.scale.setScalar(0.001);
    }
    dummy.updateMatrix();
    spectatorsHats.setMatrixAt(i, dummy.matrix);

    const outfit = outfitPalette[(i * 7 + Math.floor(Math.random() * 5)) % outfitPalette.length];
    const hatCol = outfitPalette[(i * 3 + 2) % outfitPalette.length];
    spectatorsBody.setColorAt(i, outfit);
    spectatorsArms.setColorAt(i, outfit);
    spectatorsHead.setColorAt(i, skinPalette[i % skinPalette.length]);
    spectatorsHats.setColorAt(i, hatCol);
  }
  spectatorsBody.instanceMatrix.needsUpdate = true;
  spectatorsHead.instanceMatrix.needsUpdate = true;
  spectatorsArms.instanceMatrix.needsUpdate = true;
  spectatorsHats.instanceMatrix.needsUpdate = true;
  if (spectatorsBody.instanceColor) spectatorsBody.instanceColor.needsUpdate = true;
  if (spectatorsArms.instanceColor) spectatorsArms.instanceColor.needsUpdate = true;
  if (spectatorsHead.instanceColor) spectatorsHead.instanceColor.needsUpdate = true;
  if (spectatorsHats.instanceColor) spectatorsHats.instanceColor.needsUpdate = true;
  group.add(spectatorsBody, spectatorsHead, spectatorsArms, spectatorsHats);

  // 8. 16 Wind-Rippled Hanging House Tapestries + 24 Parapet Braziers
  const houses: HouseKey[] = ['gryffindor', 'slytherin', 'ravenclaw', 'hufflepuff'];
  const banners: BannerAnim[] = [];
  const brazierFlames: THREE.Mesh[] = [];
  const brazierLights: THREE.PointLight[] = [];
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xff9828, transparent: true, opacity: 0.95 });

  for (let i = 0; i < 16; i++) {
    const angle = (i / 16) * Math.PI * 2 + 0.1;
    const r = 131;
    const bx = Math.cos(angle) * r;
    const bz = Math.sin(angle) * r;
    const house = houses[i % houses.length];

    const bGeo = new THREE.PlaneGeometry(7.2, 18.5, 5, 10);
    const bPos = bGeo.attributes.position as THREE.BufferAttribute;
    const basePos = new Float32Array(bPos.array);

    const banner = new THREE.Mesh(
      bGeo,
      new THREE.MeshPhysicalMaterial({
        map: textures.houseBanners[house],
        bumpMap: textures.robeFabricBump,
        bumpScale: 0.01,
        roughness: 0.82,
        sheen: 0.3,
        side: THREE.DoubleSide,
      }),
    );
    banner.position.set(bx, 27, bz);
    banner.rotation.y = Math.atan2(-bx, -bz);
    group.add(banner);
    banners.push({ mesh: banner, basePos, phase: i * 0.7 });
  }

  for (let i = 0; i < 24; i++) {
    const angle = (i / 24) * Math.PI * 2;
    const px = Math.cos(angle) * 115.2;
    const pz = Math.sin(angle) * 115.2;
    const lookRot = Math.atan2(-px, -pz);

    const pier = new THREE.Mesh(new THREE.BoxGeometry(2.6, 11.2, 2.6), gothicStoneMat);
    pier.position.set(px, 5.6, pz);
    pier.rotation.y = lookRot;
    group.add(pier);

    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 0.9, 1.3, 8), slateRoofMat);
    bowl.position.set(px, 11.8, pz);
    group.add(bowl);

    const flame = new THREE.Mesh(new THREE.ConeGeometry(1.18, 3.4, 7), flameMat);
    flame.position.set(px, 14.0, pz);
    group.add(flame);
    brazierFlames.push(flame);

    if (i % 4 === 0) {
      const bLight = new THREE.PointLight(0xff8424, 26, 42, 1.55);
      bLight.position.set(px * 0.96, 14.5, pz * 0.96);
      group.add(bLight);
      brazierLights.push(bLight);
    }

    for (const offset of [-0.06, 0.06]) {
      const a2 = angle + offset;
      const wx = Math.cos(a2) * 114.6;
      const wz = Math.sin(a2) * 114.6;
      const house = houses[(i + (offset > 0 ? 1 : 0)) % houses.length];
      const smallBanner = new THREE.Mesh(
        new THREE.PlaneGeometry(2.4, 4.8),
        new THREE.MeshStandardMaterial({
          map: textures.houseBanners[house],
          roughness: 0.82,
          side: THREE.DoubleSide,
        }),
      );
      smallBanner.position.set(wx, 5.2, wz);
      smallBanner.rotation.y = Math.atan2(-wx, -wz);
      group.add(smallBanner);
    }
  }

  // 9. Ornate Octagonal Gothic Egg Pedestal Shrine + Radiant Golden Egg (z = -78)
  const eggPos = new THREE.Vector3(0, 6.2, -78);
  const eggPedestalGroup = new THREE.Group();
  eggPedestalGroup.position.set(eggPos.x, 0, eggPos.z);

  const dais1 = new THREE.Mesh(new THREE.CylinderGeometry(9.2, 10.6, 1.1, 8), gothicStoneMat);
  dais1.position.y = 0.55;
  dais1.receiveShadow = true;
  eggPedestalGroup.add(dais1);

  const dais2 = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 8.2, 1.0, 8), gothicStoneMat);
  dais2.position.y = 1.6;
  dais2.receiveShadow = true;
  eggPedestalGroup.add(dais2);

  const shrineCore = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 5.6, 3.2, 8), gothicStoneMat);
  shrineCore.position.y = 3.7;
  shrineCore.castShadow = true;
  shrineCore.receiveShadow = true;
  eggPedestalGroup.add(shrineCore);

  for (let p = 0; p < 8; p++) {
    const ang = (p / 8) * Math.PI * 2;
    const buttress = new THREE.Mesh(new THREE.BoxGeometry(1.1, 4.4, 1.3), gothicStoneMat);
    buttress.position.set(Math.cos(ang) * 5.6, 3.8, Math.sin(ang) * 5.6);
    buttress.rotation.y = -ang;
    buttress.castShadow = true;
    eggPedestalGroup.add(buttress);

    const finial = new THREE.Mesh(new THREE.ConeGeometry(0.68, 1.7, 4), rockMat);
    finial.position.set(Math.cos(ang) * 5.6, 6.8, Math.sin(ang) * 5.6);
    finial.rotation.y = -ang + Math.PI / 4;
    eggPedestalGroup.add(finial);

    if (p % 2 === 0) {
      const faceAng = ang + Math.PI / 8;
      const shrineBanner = new THREE.Mesh(
        new THREE.PlaneGeometry(2.4, 3.2),
        new THREE.MeshStandardMaterial({
          map: textures.houseBanners[houses[p % houses.length]],
          roughness: 0.8,
          side: THREE.DoubleSide,
        }),
      );
      shrineBanner.position.set(Math.cos(faceAng) * 5.35, 3.6, Math.sin(faceAng) * 5.35);
      shrineBanner.rotation.y = Math.atan2(Math.cos(faceAng), Math.sin(faceAng));
      eggPedestalGroup.add(shrineBanner);
    }
  }

  const chalice = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 1.4, 1.2, 12), rockMat);
  chalice.position.y = 5.6;
  eggPedestalGroup.add(chalice);

  const eggPts = [
    new THREE.Vector2(0, -1.2),
    new THREE.Vector2(0.72, -0.82),
    new THREE.Vector2(0.96, -0.05),
    new THREE.Vector2(0.78, 0.82),
    new THREE.Vector2(0.32, 1.38),
    new THREE.Vector2(0, 1.5),
  ];
  const eggGeo = new THREE.LatheGeometry(eggPts, 32);
  safeComputeTangents(eggGeo);
  const eggMesh = new THREE.Mesh(
    eggGeo,
    new THREE.MeshPhysicalMaterial({
      map: textures.goldenEgg,
      normalMap: textures.goldenEggNormal,
      normalScale: new THREE.Vector2(0.85, 0.85),
      color: 0xffe484,
      metalness: 0.96,
      roughness: 0.14,
      anisotropy: 0.65,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.2,
    }),
  );
  eggMesh.position.set(0, 7.2, 0);
  eggMesh.castShadow = true;
  eggPedestalGroup.add(eggMesh);

  const eggHalo = new THREE.Mesh(
    new THREE.SphereGeometry(2.35, 18, 16),
    new THREE.MeshBasicMaterial({
      color: 0xfde047,
      transparent: true,
      opacity: 0.25,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  eggHalo.position.set(0, 7.2, 0);
  eggPedestalGroup.add(eggHalo);

  const eggBeacon = new THREE.Mesh(
    new THREE.CylinderGeometry(1.1, 2.8, 56, 16, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.16,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  eggBeacon.position.set(0, 32, 0);
  eggPedestalGroup.add(eggBeacon);

  const eggLight = new THREE.PointLight(0xffcc40, 62, 56, 1.35);
  eggLight.position.set(0, 8.0, 0);
  eggPedestalGroup.add(eggLight);

  group.add(eggPedestalGroup);

  return {
    group,
    skyDome,
    colliders,
    eggPos,
    eggPedestalGroup,
    eggMesh,
    eggHalo,
    eggBeacon,
    eggLight,
    banners,
    brazierFlames,
    brazierLights,
    spectatorsBody,
    spectatorsHead,
    spectatorsArms,
    spectatorsHats,
    spectatorTransforms,
  };
}
