import * as THREE from 'three';
import type { BuildingDef, WeaponId } from '../types';
import {
  createBuildingFacadeTexture,
  createStorefrontSignTexture,
  type ProceduralTexturePack,
} from './textures';

export interface VehicleRig {
  group: THREE.Group;
  bodyGroup: THREE.Group;
  frontWheelPivots: THREE.Group[];
  wheelMeshes: THREE.Object3D[];
  brakeLightMat: THREE.MeshStandardMaterial;
  sirenRedMat?: THREE.MeshStandardMaterial;
  sirenBlueMat?: THREE.MeshStandardMaterial;
  hitMeshes: THREE.Mesh[];
}

export interface HumanoidRig {
  group: THREE.Group;
  bodyPivot: THREE.Group;
  waistPivot: THREE.Group;
  torso: THREE.Mesh;
  headGroup: THREE.Group;
  mouthMesh: THREE.Mesh;
  leftArmPivot: THREE.Group;
  leftElbowPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  rightElbowPivot: THREE.Group;
  leftLegPivot: THREE.Group;
  leftKneePivot: THREE.Group;
  rightLegPivot: THREE.Group;
  rightKneePivot: THREE.Group;
  clothPivot?: THREE.Group;
  weaponMount: THREE.Group;
  weaponMeshes: Record<WeaponId, THREE.Group>;
  muzzleFlashMesh: THREE.Mesh;
  telegraphLaserMesh?: THREE.Mesh;
  bodyMaterials: THREE.MeshStandardMaterial[];
  hitProxy: THREE.Mesh;
  ragdollVelY: number;
  ragdollPitch: number;
  ragdollRoll: number;
  ragdollPitchVel: number;
  ragdollRollVel: number;
  ragdollTimer: number;
  stumblePitch: number;
  stumbleRoll: number;
  stumblePitchVel: number;
  stumbleRollVel: number;
  clothSwing: number;
  weaponRecoilZ: number;
  punchTimer: number;
  punchDuration: number;
  punchHand: 'left' | 'right';
  punchCombo: 0 | 1 | 2;
}

export interface TrafficLightRig {
  group: THREE.Group;
  nsRed: THREE.MeshStandardMaterial;
  nsYellow: THREE.MeshStandardMaterial;
  nsGreen: THREE.MeshStandardMaterial;
  ewRed: THREE.MeshStandardMaterial;
  ewYellow: THREE.MeshStandardMaterial;
  ewGreen: THREE.MeshStandardMaterial;
}

// Shared realistic automotive tire + recessed 5-spoke alloy wheel geometry
const wheelTireGeo = new THREE.CylinderGeometry(0.35, 0.35, 0.27, 22);
wheelTireGeo.rotateZ(Math.PI / 2);
const wheelSidewallGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.285, 18);
wheelSidewallGeo.rotateZ(Math.PI / 2);
const wheelHubGeo = new THREE.CylinderGeometry(0.08, 0.08, 0.3, 12);
wheelHubGeo.rotateZ(Math.PI / 2);
const spokeGeo = new THREE.BoxGeometry(0.295, 0.045, 0.42);

const tireMat = new THREE.MeshStandardMaterial({ color: 0x16181d, roughness: 0.92, metalness: 0.04 });
const alloyMat = new THREE.MeshStandardMaterial({ color: 0xd4dae2, roughness: 0.2, metalness: 0.92 });
const brakeDiscMat = new THREE.MeshStandardMaterial({ color: 0x3b4048, roughness: 0.45, metalness: 0.78 });
const darkTrimMat = new THREE.MeshStandardMaterial({ color: 0x181b21, roughness: 0.58, metalness: 0.28 });
const autoGlassMat = new THREE.MeshPhysicalMaterial({
  color: 0x0e1824,
  roughness: 0.06,
  metalness: 0.85,
  clearcoat: 1.0,
  clearcoatRoughness: 0.05,
});
const headlightMat = new THREE.MeshStandardMaterial({
  color: 0xffffff,
  emissive: 0xfff2d6,
  emissiveIntensity: 1.8,
  roughness: 0.1,
  metalness: 0.2,
});
const chromeMat = new THREE.MeshStandardMaterial({
  color: 0xebeff5,
  roughness: 0.12,
  metalness: 0.96,
});

// Sculpted aerodynamic car side-profile ExtrudeGeometry builder (smooth curves + beveled panels)
function createSculptedCarBodyGeometry(
  variant: 'sports' | 'muscle' | 'sedan' | 'police',
  width: number,
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  if (variant === 'sports') {
    // Sleek low-slung supercar profile (local +X in shape maps to -Z forward after rotation)
    shape.moveTo(-2.18, 0.26);
    shape.lineTo(-2.22, 0.58);
    shape.lineTo(-1.85, 0.74);
    shape.lineTo(-0.85, 0.84); // long low hood
    shape.lineTo(-0.18, 1.24); // raked windshield
    shape.lineTo(0.75, 1.25); // sleek coupe roof
    shape.lineTo(1.72, 0.9); // fastback rear deck
    shape.lineTo(2.16, 0.82);
    shape.lineTo(2.2, 0.44);
    shape.lineTo(2.05, 0.26);
    shape.closePath();
  } else if (variant === 'muscle') {
    shape.moveTo(-2.22, 0.28);
    shape.lineTo(-2.26, 0.68);
    shape.lineTo(-1.95, 0.84);
    shape.lineTo(-0.78, 0.88);
    shape.lineTo(-0.22, 1.32);
    shape.lineTo(0.82, 1.32);
    shape.lineTo(1.52, 0.94);
    shape.lineTo(2.2, 0.88);
    shape.lineTo(2.24, 0.42);
    shape.lineTo(2.08, 0.28);
    shape.closePath();
  } else {
    // Realistic modern 4-door sedan / police interceptor profile
    shape.moveTo(-2.24, 0.28);
    shape.lineTo(-2.28, 0.64);
    shape.lineTo(-2.02, 0.82);
    shape.lineTo(-0.85, 0.9);
    shape.lineTo(-0.28, 1.38);
    shape.lineTo(0.95, 1.38);
    shape.lineTo(1.56, 0.94);
    shape.lineTo(2.22, 0.88);
    shape.lineTo(2.26, 0.42);
    shape.lineTo(2.1, 0.28);
    shape.closePath();
  }

  const extrudeWidth = width - 0.24;
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: extrudeWidth,
    bevelEnabled: true,
    bevelThickness: 0.12,
    bevelSize: 0.08,
    bevelSegments: 3,
    curveSegments: 8,
  });
  // Center extruded width along Z, then rotate so profile length (-X..+X) aligns with car forward (-Z..+Z)
  geo.translate(0, 0, -extrudeWidth * 0.5);
  geo.rotateY(Math.PI / 2);
  // After rotateY(+PI/2), shape -X maps to +Z and shape +X maps to -Z; flip Y by PI so front nose (-X) points to -Z!
  geo.rotateY(Math.PI);
  geo.computeVertexNormals();
  return geo;
}

const carBodyGeometries: Record<'sports' | 'muscle' | 'sedan' | 'police', THREE.BufferGeometry> = {
  sports: createSculptedCarBodyGeometry('sports', 1.94),
  muscle: createSculptedCarBodyGeometry('muscle', 1.92),
  sedan: createSculptedCarBodyGeometry('sedan', 1.88),
  police: createSculptedCarBodyGeometry('police', 1.92),
};

// Shared procedural Datsun 240K GT (C110 Kenmeri Skyline) assets matching the user's reference image
function createDatsunPlateTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#14171c';
    ctx.fillRect(0, 0, 256, 128);
    ctx.strokeStyle = '#d4d8df';
    ctx.lineWidth = 6;
    ctx.strokeRect(6, 6, 244, 116);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = 'bold 24px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('240K GT', 128, 40);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 58px sans-serif';
    ctx.fillText('93-10', 128, 98);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const datsunPlateTex = typeof document !== 'undefined' ? createDatsunPlateTexture() : null;
const datsunPlateMat = new THREE.MeshStandardMaterial({
  color: 0xffffff,
  map: datsunPlateTex || null,
  roughness: 0.35,
  metalness: 0.25,
});

function createDatsunBodyGeometry(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  // +X = front nose (maps to -Z forward after rotateY(+PI/2)), -X = rear tail (+Z)
  // Keep nose/tail at ±2.16 so bevelSize (0.04) ends cleanly at ±2.20 behind the front/rear fascias
  shape.moveTo(2.08, 0.26); // front chin valence
  shape.lineTo(2.16, 0.52); // lower nose edge
  shape.lineTo(2.12, 0.72); // upper nose brow
  shape.lineTo(0.64, 0.85); // long slightly sloped hood
  shape.lineTo(0.06, 1.29); // raked C110 windshield / A-pillar
  shape.lineTo(-0.78, 1.30); // classic coupe roofline
  shape.lineTo(-1.66, 0.90); // sweeping fastback C-pillar slope
  shape.lineTo(-2.12, 0.83); // short squared rear trunk deck
  shape.lineTo(-2.16, 0.44); // vertical rear tail panel
  shape.lineTo(-2.02, 0.26); // rear lower valance
  shape.closePath();

  const extrudeWidth = 1.62;
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: extrudeWidth,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.04,
    bevelSegments: 2,
    curveSegments: 6,
  });
  geo.translate(0, 0, -extrudeWidth * 0.5);
  geo.rotateY(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

// Tapered side-glass silhouette matching the C110 Kenmeri upswept rear quarter window kink
function createDatsunSideGlassGeometry(): THREE.BufferGeometry {
  const s = new THREE.Shape();
  // +X = front (-Z after rotateY(+PI/2)), -X = rear (+Z)
  s.moveTo(0.56, 0.88);
  s.lineTo(0.08, 1.23);
  s.lineTo(-0.84, 1.23);
  s.lineTo(-1.12, 1.00); // iconic upswept Kenmeri quarter-window corner
  s.lineTo(-0.92, 0.87);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 1.795,
    bevelEnabled: false,
  });
  geo.translate(0, 0, -1.795 * 0.5);
  geo.rotateY(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

const datsunBodyGeo = createDatsunBodyGeometry();
const datsunSideGlassGeo = createDatsunSideGlassGeometry();

// Shared detailed component geometries
const datsunFlareGeo = new THREE.TorusGeometry(0.428, 0.052, 10, 24, Math.PI * 1.04);
datsunFlareGeo.rotateY(Math.PI / 2);
datsunFlareGeo.rotateX(-0.06);
const datsunWellGeo = new THREE.CylinderGeometry(0.375, 0.375, 0.025, 20);
datsunWellGeo.rotateZ(Math.PI / 2);
const datsunHeadlightOuterGeo = new THREE.CylinderGeometry(0.105, 0.105, 0.08, 18);
datsunHeadlightOuterGeo.rotateX(Math.PI / 2);
const datsunHeadlightLensGeo = new THREE.CylinderGeometry(0.084, 0.084, 0.098, 18);
datsunHeadlightLensGeo.rotateX(Math.PI / 2);
const datsunTaillightOuterGeo = new THREE.CylinderGeometry(0.098, 0.098, 0.08, 16);
datsunTaillightOuterGeo.rotateX(Math.PI / 2);
const datsunTaillightLensGeo = new THREE.CylinderGeometry(0.078, 0.078, 0.096, 16);
datsunTaillightLensGeo.rotateX(Math.PI / 2);
const datsunWheelTireGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.27, 24);
datsunWheelTireGeo.rotateZ(Math.PI / 2);
const datsunDishLipGeo = new THREE.TorusGeometry(0.228, 0.024, 10, 24);
datsunDishLipGeo.rotateY(Math.PI / 2);
const datsunRimBarrelGeo = new THREE.CylinderGeometry(0.222, 0.222, 0.276, 20);
datsunRimBarrelGeo.rotateZ(Math.PI / 2);
const datsunSpokeGeo = new THREE.BoxGeometry(0.292, 0.052, 0.41);
const datsunHubCapGeo = new THREE.CylinderGeometry(0.072, 0.072, 0.308, 12);
datsunHubCapGeo.rotateZ(Math.PI / 2);
const datsunMirrorPodGeo = new THREE.SphereGeometry(0.072, 12, 10);
datsunMirrorPodGeo.scale(1.15, 0.85, 1.35);
const datsunMirrorStalkGeo = new THREE.CylinderGeometry(0.014, 0.02, 0.21, 8);
const datsunFuelCapGeo = new THREE.CylinderGeometry(0.085, 0.09, 0.04, 18);
datsunFuelCapGeo.rotateZ(Math.PI / 2);
const datsunExhaustGeo = new THREE.CylinderGeometry(0.042, 0.042, 0.26, 12);
datsunExhaustGeo.rotateX(Math.PI / 2);

const datsunFlareMat = new THREE.MeshStandardMaterial({
  color: 0x20232a,
  roughness: 0.42,
  metalness: 0.55,
});
const datsunGrilleMat = new THREE.MeshStandardMaterial({
  color: 0x111318,
  roughness: 0.72,
  metalness: 0.35,
});
const datsunGunmetalMat = new THREE.MeshStandardMaterial({
  color: 0x22262e,
  roughness: 0.42,
  metalness: 0.72,
});
const datsunSpokeMat = new THREE.MeshStandardMaterial({
  color: 0x8e99aa,
  roughness: 0.24,
  metalness: 0.88,
});
const datsunMirrorMat = new THREE.MeshStandardMaterial({
  color: 0x2c3038,
  roughness: 0.3,
  metalness: 0.72,
});
const datsunLouverMat = new THREE.MeshStandardMaterial({
  color: 0x1b1e24,
  roughness: 0.52,
  metalness: 0.35,
});
const datsunGlassMat = new THREE.MeshPhysicalMaterial({
  color: 0x101c28,
  metalness: 0.88,
  roughness: 0.06,
  clearcoat: 1.0,
  clearcoatRoughness: 0.04,
});
const datsunAmberMat = new THREE.MeshStandardMaterial({
  color: 0xf59e0b,
  emissive: 0xd97706,
  emissiveIntensity: 0.55,
  roughness: 0.22,
});
const datsunHeadlightMat = new THREE.MeshStandardMaterial({
  color: 0xfff8e6,
  emissive: 0xffe8b0,
  emissiveIntensity: 2.2,
  roughness: 0.12,
});
const datsunChromeMat = new THREE.MeshStandardMaterial({
  color: 0xf0f4f8,
  metalness: 0.96,
  roughness: 0.1,
});
const datsunTireMat = new THREE.MeshStandardMaterial({
  color: 0x181b20,
  roughness: 0.9,
  metalness: 0.05,
});
const datsunGtBadgeMat = new THREE.MeshStandardMaterial({
  color: 0x2563eb,
  emissive: 0x1d4ed8,
  emissiveIntensity: 0.4,
  roughness: 0.3,
});

function populateDatsun240KGT(
  parent: THREE.Group,
  bodyMat: THREE.Material,
  brakeLightMat: THREE.Material,
  castShadows: boolean,
): THREE.Mesh {
  // 1. Main Sculpted Fastback Body Shell
  const chassis = new THREE.Mesh(datsunBodyGeo, bodyMat);
  chassis.castShadow = castShadows;
  chassis.receiveShadow = true;
  parent.add(chassis);

  // Subtle metallic lower sill trim along doors (proud of ±0.89 body to prevent Z-fighting)
  const rockerGeo = new THREE.BoxGeometry(1.808, 0.075, 1.98);
  const rockers = new THREE.Mesh(rockerGeo, datsunGrilleMat);
  rockers.position.set(0, 0.265, 0);
  parent.add(rockers);

  // Sculpted Hood Center & Side Crease Ridges + Cowl Vent Grille (proud of +0.04 hood bevel)
  const hoodSlopeAngle = -Math.atan2(0.13, 1.48);
  const centerRidge = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.024, 1.32), bodyMat);
  centerRidge.position.set(0, 0.832, -1.40);
  centerRidge.rotation.x = hoodSlopeAngle;
  const ridgeL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.02, 1.32), bodyMat);
  ridgeL.position.set(-0.62, 0.83, -1.40);
  ridgeL.rotation.x = hoodSlopeAngle;
  const ridgeR = ridgeL.clone();
  ridgeR.position.x = 0.62;
  const cowlVent = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.02, 0.11), datsunGrilleMat);
  cowlVent.position.set(0, 0.888, -0.74);
  cowlVent.rotation.x = hoodSlopeAngle;
  parent.add(centerRidge, ridgeL, ridgeR, cowlVent);

  // 2. Raked Windshield + Chrome Surround Frame + Wipers (exact A-pillar angle: atan2(0.44, 0.58) = 0.649 rad)
  const wsGroup = new THREE.Group();
  wsGroup.position.set(0, 1.092, -0.378);
  wsGroup.rotation.x = -0.649;
  const wsGlass = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.024, 0.70), datsunGlassMat);
  const wsTop = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.032, 0.036), datsunChromeMat);
  wsTop.position.set(0, 0.008, 0.35);
  const wsBot = wsTop.clone();
  wsBot.position.z = -0.35;
  const wsSideL = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.032, 0.73), datsunChromeMat);
  wsSideL.position.set(-0.77, 0.008, 0);
  const wsSideR = wsSideL.clone();
  wsSideR.position.x = 0.77;
  // Windshield wipers resting near cowl (-Z front edge)
  const wiperGeo = new THREE.BoxGeometry(0.46, 0.016, 0.02);
  const wiperL = new THREE.Mesh(wiperGeo, datsunGrilleMat);
  wiperL.position.set(-0.28, 0.018, -0.27);
  wiperL.rotation.y = 0.1;
  const wiperR = new THREE.Mesh(wiperGeo, datsunGrilleMat);
  wiperR.position.set(0.28, 0.018, -0.27);
  wiperR.rotation.y = 0.1;
  wsGroup.add(wsGlass, wsTop, wsBot, wsSideL, wsSideR, wiperL, wiperR);
  parent.add(wsGroup);

  // 3. Signature C110 Side Glass with Upswept Quarter Window + Chrome Molding + B-Pillar
  const sideGlass = new THREE.Mesh(datsunSideGlassGeo, datsunGlassMat);
  parent.add(sideGlass);

  [-0.902, 0.902].forEach((sideX) => {
    const sign = sideX < 0 ? -1 : 1;
    // Lower window chrome beltline
    const belt = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.028, 1.54), datsunChromeMat);
    belt.position.set(sideX, 0.885, 0.19);
    // Upper chrome window header
    const header = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.026, 0.98), datsunChromeMat);
    header.position.set(sideX, 1.24, 0.37);
    // Angled rear quarter-window chrome edge (Kenmeri kink)
    const qEdge = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.028, 0.38), datsunChromeMat);
    qEdge.position.set(sideX, 1.115, 0.98);
    qEdge.rotation.x = 0.72;
    const qBot = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.026, 0.26), datsunChromeMat);
    qBot.position.set(sideX, 0.945, 1.02);
    qBot.rotation.x = -0.58;
    // Slim dark B-pillar divider
    const bPillar = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.36, 0.05), datsunGrilleMat);
    bPillar.position.set(sideX, 1.06, 0.36);

    // Chrome door handle
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.036, 0.17), datsunChromeMat);
    handle.position.set(sideX + sign * 0.015, 0.79, 0.18);
    const handleRecess = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.052, 0.19), datsunGrilleMat);
    handleRecess.position.set(sideX + sign * 0.004, 0.79, 0.18);

    // Amber front fender side marker repeater
    const sideMarker = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.032, 0.078), datsunAmberMat);
    sideMarker.position.set(sideX + sign * 0.012, 0.62, -1.78);

    parent.add(belt, header, qEdge, qBot, bPillar, handle, handleRecess, sideMarker);
  });

  // 4. Matte Black Rear Fastback Window Louvers (6 slatted steps)
  const louverBacking = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.035, 0.94), datsunGlassMat);
  louverBacking.position.set(0, 1.125, 1.24);
  louverBacking.rotation.x = 0.43;
  parent.add(louverBacking);

  for (let i = 0; i < 6; i++) {
    const t = i / 5;
    const slat = new THREE.Mesh(new THREE.BoxGeometry(1.38 - t * 0.08, 0.032, 0.12), datsunLouverMat);
    slat.position.set(0, 1.275 - t * 0.31, 0.92 + t * 0.67);
    slat.rotation.x = 0.12;
    parent.add(slat);
  }
  // Louver side rail spines
  [-0.64, 0.64].forEach((lx) => {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.055, 0.94), datsunLouverMat);
    rail.position.set(lx, 1.14, 1.24);
    rail.rotation.x = 0.43;
    parent.add(rail);
  });

  // 5. Iconic Round Chrome Racing Fuel Filler Cap (left C-pillar)
  const fuelCapRing = new THREE.Mesh(datsunFuelCapGeo, datsunGrilleMat);
  fuelCapRing.position.set(-0.905, 0.99, 1.24);
  const fuelCapInner = new THREE.Mesh(datsunFuelCapGeo, datsunChromeMat);
  fuelCapInner.scale.set(0.75, 0.72, 0.72);
  fuelCapInner.position.set(-0.916, 0.99, 1.24);
  parent.add(fuelCapRing, fuelCapInner);

  // 6. Front Fascia: Recessed Black Grille, Chrome Surround, Quad Round Headlights, Bumper, Plate (proud of z=-2.20)
  const grilleRecess = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.28, 0.10), datsunGrilleMat);
  grilleRecess.position.set(0, 0.56, -2.215);
  // Chrome grille bezel frame
  const gTop = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.034, 0.08), datsunChromeMat);
  gTop.position.set(0, 0.70, -2.24);
  const gBot = gTop.clone();
  gBot.position.y = 0.42;
  const gSideL = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.31, 0.08), datsunChromeMat);
  gSideL.position.set(-0.84, 0.56, -2.24);
  const gSideR = gSideL.clone();
  gSideR.position.x = 0.84;
  // Subtle chrome DATSUN badge bar + tiny GT badge
  const badgeBar = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.03, 0.03), datsunChromeMat);
  badgeBar.position.set(-0.04, 0.56, -2.27);
  const gtBadge = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.045, 0.032), datsunGtBadgeMat);
  gtBadge.position.set(0.28, 0.56, -2.272);
  parent.add(grilleRecess, gTop, gBot, gSideL, gSideR, badgeBar, gtBadge);

  // Quad round headlights (2 per side inside chrome bezels)
  [-0.71, -0.49, 0.49, 0.71].forEach((hx) => {
    const bezel = new THREE.Mesh(datsunHeadlightOuterGeo, datsunChromeMat);
    bezel.position.set(hx, 0.56, -2.25);
    const lens = new THREE.Mesh(datsunHeadlightLensGeo, datsunHeadlightMat);
    lens.position.set(hx, 0.56, -2.255);
    parent.add(bezel, lens);
  });

  // Classic Chrome Front Bumper + Dark Lower Air Dam Chin + JDM License Plate (93-10)
  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.11, 0.16), datsunChromeMat);
  frontBumper.position.set(0, 0.37, -2.30);
  const frontChin = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.13, 0.18), datsunGrilleMat);
  frontChin.position.set(0, 0.25, -2.18);
  const frontPlate = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.18, 0.03), datsunPlateMat);
  frontPlate.position.set(0, 0.33, -2.40);
  // Bumper amber turn signal lamps
  [-0.64, 0.64].forEach((tx) => {
    const sig = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.048, 0.04), datsunAmberMat);
    sig.position.set(tx, 0.29, -2.285);
    parent.add(sig);
  });
  parent.add(frontBumper, frontChin, frontPlate);

  // 7. Iconic Fender-Mounted Bullet Side Mirrors (seated solidly on both front fenders)
  [-0.73, 0.73].forEach((mx) => {
    const sign = mx < 0 ? -1 : 1;
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.055, 0.095), datsunGrilleMat);
    base.position.set(mx, 0.812, -1.52);
    const stalk = new THREE.Mesh(datsunMirrorStalkGeo, datsunGrilleMat);
    stalk.position.set(mx + sign * 0.022, 0.905, -1.52);
    stalk.rotation.z = -sign * 0.22;
    const pod = new THREE.Mesh(datsunMirrorPodGeo, datsunMirrorMat);
    pod.position.set(mx + sign * 0.048, 0.995, -1.52);
    parent.add(base, stalk, pod);
  });

  // 8. Rear Fascia: Recessed Black Tail Panel, Quad Round Skyline Taillights, Chrome Bumper, Exhausts
  const rearPanel = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.28, 0.10), datsunGrilleMat);
  rearPanel.position.set(0, 0.62, 2.215);
  const rTop = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.032, 0.08), datsunChromeMat);
  rTop.position.set(0, 0.76, 2.24);
  const rBot = rTop.clone();
  rBot.position.y = 0.48;
  parent.add(rearPanel, rTop, rBot);

  // Quad round Skyline taillights (linked to brakeLightMat so all 4 flare brightly on braking)
  [-0.64, -0.4, 0.4, 0.64].forEach((tx) => {
    const bezel = new THREE.Mesh(datsunTaillightOuterGeo, datsunChromeMat);
    bezel.position.set(tx, 0.62, 2.25);
    const lens = new THREE.Mesh(datsunTaillightLensGeo, brakeLightMat);
    lens.position.set(tx, 0.62, 2.255);
    parent.add(bezel, lens);
  });

  const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.11, 0.16), datsunChromeMat);
  rearBumper.position.set(0, 0.38, 2.30);
  const rearPlate = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.18, 0.03), datsunPlateMat);
  rearPlate.position.set(0, 0.61, 2.285);
  const exL = new THREE.Mesh(datsunExhaustGeo, datsunChromeMat);
  exL.position.set(-0.46, 0.25, 2.27);
  const exR = exL.clone();
  exR.position.x = 0.46;
  parent.add(rearBumper, rearPlate, exL, exR);

  // 9. Black Bolted Over-Fender Arch Flares & Thin Recessed Arch Backing Discs
  const archCoords: [number, number][] = [
    [-0.92, -1.36],
    [0.92, -1.36],
    [-0.92, 1.35],
    [0.92, 1.35],
  ];
  for (const [ax, az] of archCoords) {
    const sign = ax < 0 ? -1 : 1;
    const well = new THREE.Mesh(datsunWellGeo, datsunGrilleMat);
    well.position.set(sign * 0.896, 0.365, az);
    const flare = new THREE.Mesh(datsunFlareGeo, datsunFlareMat);
    flare.position.set(ax, 0.37, az);
    parent.add(well, flare);
  }

  return chassis;
}

function buildDatsunWheel(castShadows: boolean): THREE.Group {
  const spinGroup = new THREE.Group();
  const tire = new THREE.Mesh(datsunWheelTireGeo, datsunTireMat);
  tire.castShadow = castShadows;
  const barrel = new THREE.Mesh(datsunRimBarrelGeo, datsunGunmetalMat);
  const spoke1 = new THREE.Mesh(datsunSpokeGeo, datsunSpokeMat);
  const spoke2 = new THREE.Mesh(datsunSpokeGeo, datsunSpokeMat);
  spoke2.rotation.x = Math.PI / 3;
  const spoke3 = new THREE.Mesh(datsunSpokeGeo, datsunSpokeMat);
  spoke3.rotation.x = (Math.PI * 2) / 3;
  const hub = new THREE.Mesh(datsunHubCapGeo, datsunChromeMat);
  const lipOuterL = new THREE.Mesh(datsunDishLipGeo, datsunChromeMat);
  lipOuterL.position.x = -0.145;
  const lipOuterR = new THREE.Mesh(datsunDishLipGeo, datsunChromeMat);
  lipOuterR.position.x = 0.145;
  spinGroup.add(tire, barrel, spoke1, spoke2, spoke3, hub, lipOuterL, lipOuterR);
  return spinGroup;
}

/**
 * Procedural 3D Classic Datsun 240K GT (C110 Kenmeri Skyline) Coupe for Three.js
 * Returns a THREE.Group with car.userData.wheels = [FL, FR, RL, RR]
 */
export function createSportsCar(colorHex = 0xc89b3c): THREE.Group {
  const car = new THREE.Group();
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: colorHex,
    metalness: 0.78,
    roughness: 0.24,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });
  const taillightMat = new THREE.MeshStandardMaterial({
    color: 0xe6192e,
    emissive: 0xcc1122,
    emissiveIntensity: 1.5,
    roughness: 0.16,
  });

  populateDatsun240KGT(car, bodyMat, taillightMat, true);

  const wheelPositions: [number, number, number][] = [
    [-0.9, 0.36, -1.36],
    [0.9, 0.36, -1.36],
    [-0.9, 0.36, 1.35],
    [0.9, 0.36, 1.35],
  ];
  const wheels = wheelPositions.map(([x, y, z]) => {
    const w = buildDatsunWheel(true);
    w.position.set(x, y, z);
    car.add(w);
    return w;
  });

  car.userData.wheels = wheels;
  return car;
}

/**
 * Realistic sculpted multi-part vehicle using beveled ExtrudeGeometry (and the classic
 * Datsun 240K GT builder for `sports`), automotive MeshPhysicalMaterial clearcoat paint,
 * tinted cabin glass, alloy rims, headlights, taillights, and contact shadow.
 */
export function createVehicleRig(
  variant: 'sports' | 'muscle' | 'sedan' | 'police',
  primaryColor: number,
  contactShadowTex: THREE.Texture,
  castShadows: boolean,
): VehicleRig {
  const group = new THREE.Group();
  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);

  const isSports = variant === 'sports';
  const isMuscle = variant === 'muscle';

  // Use the detailed Datsun 240K GT (C110 Kenmeri Skyline) model for `sports` (front = -Z)
  if (isSports) {
    const bodyMat = new THREE.MeshPhysicalMaterial({
      color: primaryColor,
      metalness: 0.78,
      roughness: 0.24,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
    });
    const brakeLightMat = new THREE.MeshStandardMaterial({
      color: 0xe6192e,
      emissive: 0xcc1122,
      emissiveIntensity: 1.2,
      roughness: 0.16,
    });

    const chassis = populateDatsun240KGT(bodyGroup, bodyMat, brakeLightMat, castShadows);

    // 4 Deep-Dish Retro Wheels with front steering pivots and userData.wheels = [FL, FR, RL, RR]
    const frontWheelPivots: THREE.Group[] = [];
    const wheelMeshes: THREE.Object3D[] = [];
    const wheelPositions: [number, number, number, boolean][] = [
      [-0.9, 0.36, -1.36, true], // Front Left
      [0.9, 0.36, -1.36, true], // Front Right
      [-0.9, 0.36, 1.35, false], // Rear Left
      [0.9, 0.36, 1.35, false], // Rear Right
    ];

    for (const [wx, wy, wz, isFront] of wheelPositions) {
      const steerPivot = new THREE.Group();
      steerPivot.position.set(wx, wy, wz);
      const wheelSpinGroup = buildDatsunWheel(castShadows);
      steerPivot.add(wheelSpinGroup);
      group.add(steerPivot);
      if (isFront) frontWheelPivots.push(steerPivot);
      wheelMeshes.push(wheelSpinGroup);
    }

    group.userData.wheels = wheelMeshes;

    // Soft Grounded Contact Shadow
    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(3.35, 5.75),
      new THREE.MeshBasicMaterial({
        map: contactShadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.8,
      }),
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0.025;
    group.add(shadowPlane);

    return {
      group,
      bodyGroup,
      frontWheelPivots,
      wheelMeshes,
      brakeLightMat,
      hitMeshes: [chassis],
    };
  }

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: variant === 'police' ? 0x171b22 : primaryColor,
    roughness: 0.22,
    metalness: variant === 'police' ? 0.35 : 0.62,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
  });

  const policeWhiteMat = new THREE.MeshPhysicalMaterial({
    color: 0xeef1f6,
    roughness: 0.22,
    metalness: 0.2,
    clearcoat: 1.0,
    clearcoatRoughness: 0.07,
  });

  const brakeLightMat = new THREE.MeshStandardMaterial({
    color: 0xc81422,
    emissive: 0x990c18,
    emissiveIntensity: 0.9,
    roughness: 0.16,
  });

  const length = 4.44;
  const width = 1.9;

  // 1. Sculpted Beveled Car Body Shell
  const chassisMesh = new THREE.Mesh(carBodyGeometries[variant], paintMat);
  chassisMesh.castShadow = castShadows;
  chassisMesh.receiveShadow = true;
  bodyGroup.add(chassisMesh);

  // Police white center door/roof livery panels + crisp procedural badge door decal
  if (variant === 'police') {
    let doorMat: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial = policeWhiteMat;
    if (typeof document !== 'undefined') {
      const dc = document.createElement('canvas');
      dc.width = 512;
      dc.height = 160;
      const dctx = dc.getContext('2d');
      if (dctx) {
        dctx.fillStyle = '#eef1f6';
        dctx.fillRect(0, 0, 512, 160);
        // Dark interceptor lower trim & dual speed stripes
        dctx.fillStyle = '#182233';
        dctx.fillRect(0, 122, 512, 38);
        dctx.fillStyle = '#1d4ed8';
        dctx.fillRect(0, 108, 512, 10);
        dctx.fillStyle = '#eab308';
        dctx.fillRect(0, 100, 512, 6);
        // Door badge emblem
        dctx.fillStyle = '#eab308';
        dctx.beginPath();
        dctx.arc(215, 58, 22, 0, Math.PI * 2);
        dctx.fill();
        dctx.fillStyle = '#101828';
        dctx.beginPath();
        dctx.arc(215, 58, 16, 0, Math.PI * 2);
        dctx.fill();
        dctx.fillStyle = '#facc15';
        dctx.font = 'bold 14px system-ui, sans-serif';
        dctx.textAlign = 'center';
        dctx.textBaseline = 'middle';
        dctx.fillText('100', 215, 59);
        // Crisp bold side text
        dctx.fillStyle = '#111827';
        dctx.font = '900 36px system-ui, Arial, sans-serif';
        dctx.textAlign = 'left';
        dctx.fillText('POLICE', 250, 58);
        dctx.fillStyle = '#475569';
        dctx.font = 'bold 16px system-ui, Arial, sans-serif';
        dctx.fillText('PATNA · INTERCEPTOR', 250, 84);
      }
      const doorTex = new THREE.CanvasTexture(dc);
      doorTex.colorSpace = THREE.SRGBColorSpace;
      doorMat = new THREE.MeshPhysicalMaterial({
        map: doorTex,
        roughness: 0.22,
        metalness: 0.16,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
      });
    }
    const whiteDoors = new THREE.Mesh(
      new THREE.BoxGeometry(width + 0.032, 0.52, 1.88),
      [doorMat, doorMat, policeWhiteMat, policeWhiteMat, policeWhiteMat, policeWhiteMat],
    );
    whiteDoors.position.set(0, 0.66, 0.24);
    const whiteRoof = new THREE.Mesh(new THREE.BoxGeometry(width * 0.78, 0.12, 1.24), policeWhiteMat);
    whiteRoof.position.set(0, 1.4, 0.34);
    // Subtle dark hood badge stripe
    const hoodStripe = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.025, 0.92), darkTrimMat);
    hoodStripe.position.set(0, 0.91, -1.32);
    bodyGroup.add(whiteDoors, whiteRoof, hoodStripe);
  }

  // 2. Crisp Flush-Mounted Tinted Windshield, Fastback Rear Glass & Side Cabin Windows
  const sideGlass = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.02, isSports ? 0.24 : 0.31, isSports ? 0.94 : 1.28),
    autoGlassMat,
  );
  sideGlass.position.set(0, isSports ? 1.07 : 1.18, isSports ? 0.24 : 0.28);
  bodyGroup.add(sideGlass);

  // Offset slightly outward along A-pillar normal so glossy dark windshield sits cleanly above the clearcoat bevel
  const frontGlass = new THREE.Mesh(
    new THREE.BoxGeometry(width - 0.3, 0.055, isSports ? 0.72 : isMuscle ? 0.66 : 0.68),
    autoGlassMat,
  );
  frontGlass.position.set(
    0,
    isSports ? 1.125 : isMuscle ? 1.18 : 1.225,
    isSports ? -0.57 : isMuscle ? -0.56 : -0.63,
  );
  frontGlass.rotation.x = isSports ? -0.54 : isMuscle ? -0.66 : -0.69;
  bodyGroup.add(frontGlass);

  // Offset slightly outward along C-pillar / fastback normal so rear tinted glass reads crisply
  const rearGlass = new THREE.Mesh(
    new THREE.BoxGeometry(width - 0.32, 0.055, isSports ? 0.9 : isMuscle ? 0.74 : 0.68),
    autoGlassMat,
  );
  rearGlass.position.set(
    0,
    isSports ? 1.155 : isMuscle ? 1.205 : 1.235,
    isSports ? 1.27 : isMuscle ? 1.23 : 1.32,
  );
  rearGlass.rotation.x = isSports ? 0.35 : isMuscle ? 0.5 : 0.62;
  bodyGroup.add(rearGlass);

  // 3. Front Grille with Chrome Bar, Lower Carbon Splitter, Side Skirts & Side Mirrors
  const grille = new THREE.Mesh(new THREE.BoxGeometry(width * 0.56, 0.22, 0.12), darkTrimMat);
  grille.position.set(0, 0.46, -length * 0.5 + 0.01);
  const grilleBar = new THREE.Mesh(new THREE.BoxGeometry(width * 0.52, 0.035, 0.14), chromeMat);
  grilleBar.position.set(0, 0.48, -length * 0.5);
  const splitter = new THREE.Mesh(new THREE.BoxGeometry(width * 0.98, 0.09, 0.28), darkTrimMat);
  splitter.position.set(0, 0.25, -length * 0.5 + 0.06);
  const diffuser = new THREE.Mesh(new THREE.BoxGeometry(width * 0.94, 0.18, 0.24), darkTrimMat);
  diffuser.position.set(0, 0.32, length * 0.5 - 0.02);
  // Subtle lower rocker panels along flanks
  const skirtGeo = new THREE.BoxGeometry(width + 0.03, 0.11, 2.05);
  const sideSkirts = new THREE.Mesh(skirtGeo, darkTrimMat);
  sideSkirts.position.set(0, 0.27, 0);
  bodyGroup.add(grille, grilleBar, splitter, diffuser, sideSkirts);

  // Dark sculpted wheel-arch housings framing each tire
  const archGeo = new THREE.CylinderGeometry(0.41, 0.41, 0.18, 16, 1, false, 0, Math.PI);
  archGeo.rotateZ(Math.PI / 2);
  archGeo.rotateX(Math.PI / 2);
  const archOffsets: [number, number][] = [
    [-width * 0.46, -1.36],
    [width * 0.46, -1.36],
    [-width * 0.46, 1.34],
    [width * 0.46, 1.34],
  ];
  for (const [ax, az] of archOffsets) {
    const arch = new THREE.Mesh(archGeo, darkTrimMat);
    arch.position.set(ax, 0.36, az);
    bodyGroup.add(arch);
  }

  // Door panel chrome handles & subtle B-pillar divider frames
  const handleGeo = new THREE.BoxGeometry(0.035, 0.032, 0.16);
  const bPillarGeo = new THREE.BoxGeometry(width + 0.038, 0.32, 0.07);
  const bPillar = new THREE.Mesh(bPillarGeo, darkTrimMat);
  bPillar.position.set(0, 1.18, 0.28);
  const hFL = new THREE.Mesh(handleGeo, chromeMat);
  hFL.position.set(-width * 0.505, 0.84, -0.05);
  const hFR = new THREE.Mesh(handleGeo, chromeMat);
  hFR.position.set(width * 0.505, 0.84, -0.05);
  const hRL = new THREE.Mesh(handleGeo, chromeMat);
  hRL.position.set(-width * 0.505, 0.84, 0.72);
  const hRR = new THREE.Mesh(handleGeo, chromeMat);
  hRR.position.set(width * 0.505, 0.84, 0.72);
  bodyGroup.add(bPillar, hFL, hFR, hRL, hRR);

  // Wing mirror stalks + sleek aerodynamic housings
  const stalkGeo = new THREE.BoxGeometry(0.11, 0.035, 0.05);
  const mirrorGeo = new THREE.BoxGeometry(0.18, 0.1, 0.13);
  const sL = new THREE.Mesh(stalkGeo, darkTrimMat);
  sL.position.set(-width * 0.48, 0.92, -0.45);
  const sR = new THREE.Mesh(stalkGeo, darkTrimMat);
  sR.position.set(width * 0.48, 0.92, -0.45);
  const mL = new THREE.Mesh(mirrorGeo, paintMat);
  mL.position.set(-width * 0.55, 0.95, -0.45);
  const mR = new THREE.Mesh(mirrorGeo, paintMat);
  mR.position.set(width * 0.55, 0.95, -0.45);
  bodyGroup.add(sL, sR, mL, mR);

  // 4. Realistic Projector LED Headlights, Amber Corners & Segmented Tail Lights
  const amberMat = new THREE.MeshStandardMaterial({
    color: 0xff9f1c,
    emissive: 0xd97706,
    emissiveIntensity: 0.75,
    roughness: 0.2,
  });
  const hlHousingGeo = new THREE.BoxGeometry(0.44, 0.14, 0.11);
  const hlLensGeo = new THREE.BoxGeometry(0.32, 0.09, 0.04);
  const amberGeo = new THREE.BoxGeometry(0.08, 0.09, 0.06);

  const hlHouseL = new THREE.Mesh(hlHousingGeo, darkTrimMat);
  hlHouseL.position.set(-width * 0.34, 0.58, -length * 0.5 + 0.035);
  const hlHouseR = new THREE.Mesh(hlHousingGeo, darkTrimMat);
  hlHouseR.position.set(width * 0.34, 0.58, -length * 0.5 + 0.035);
  const hlL = new THREE.Mesh(hlLensGeo, headlightMat);
  hlL.position.set(-width * 0.32, 0.58, -length * 0.5 - 0.005);
  const hlR = new THREE.Mesh(hlLensGeo, headlightMat);
  hlR.position.set(width * 0.32, 0.58, -length * 0.5 - 0.005);
  const ambL = new THREE.Mesh(amberGeo, amberMat);
  ambL.position.set(-width * 0.44, 0.58, -length * 0.5 + 0.01);
  const ambR = new THREE.Mesh(amberGeo, amberMat);
  ambR.position.set(width * 0.44, 0.58, -length * 0.5 + 0.01);
  bodyGroup.add(hlHouseL, hlHouseR, hlL, hlR, ambL, ambR);

  // Realistic segmented rear taillight fascia with reverse light inserts
  const tailFascia = new THREE.Mesh(new THREE.BoxGeometry(width * 0.88, 0.16, 0.08), darkTrimMat);
  tailFascia.position.set(0, 0.68, length * 0.5 + 0.005);
  const tailL = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.1, 0.05), brakeLightMat);
  tailL.position.set(-width * 0.28, 0.68, length * 0.5 + 0.03);
  const tailR = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.1, 0.05), brakeLightMat);
  tailR.position.set(width * 0.28, 0.68, length * 0.5 + 0.03);
  const revMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, emissive: 0xcbd5e1, emissiveIntensity: 0.35, roughness: 0.2 });
  const revL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.045, 0.045), revMat);
  revL.position.set(-0.24, 0.68, length * 0.5 + 0.035);
  const revR = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.045, 0.045), revMat);
  revR.position.set(0.24, 0.68, length * 0.5 + 0.035);
  bodyGroup.add(tailFascia, tailL, tailR, revL, revR);

  // 5. Dual Chrome Exhaust Tips + Front & Rear License Plates
  const exhaustGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.22, 10);
  exhaustGeo.rotateX(Math.PI / 2);
  const exL = new THREE.Mesh(exhaustGeo, chromeMat);
  exL.position.set(-0.52, 0.28, length * 0.5 + 0.08);
  const exR = new THREE.Mesh(exhaustGeo, chromeMat);
  exR.position.set(0.52, 0.28, length * 0.5 + 0.08);
  const plateMat = new THREE.MeshStandardMaterial({
    color: variant === 'police' ? 0xf8fafc : 0xf1f3f5,
    roughness: 0.38,
  });
  const plateR = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.14, 0.03), plateMat);
  plateR.position.set(0, 0.46, length * 0.5 + 0.02);
  const plateF = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.12, 0.03), plateMat);
  plateF.position.set(0, 0.35, -length * 0.5 - 0.02);
  bodyGroup.add(exL, exR, plateR, plateF);

  // 6. Variant Signature Details
  let sirenRedMat: THREE.MeshStandardMaterial | undefined;
  let sirenBlueMat: THREE.MeshStandardMaterial | undefined;

  if (isMuscle) {
    // Classic muscle hood shaker scoop + dual racing stripes + rear deck lip spoiler
    const scoop = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.12, 0.82), darkTrimMat);
    scoop.position.set(0, 0.94, -1.24);
    const intake = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.06, 0.05), chromeMat);
    intake.position.set(0, 0.95, -1.65);
    const stripeMat = new THREE.MeshStandardMaterial({ color: 0x17191e, roughness: 0.35, metalness: 0.2 });
    const stL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.02, 1.05), stripeMat);
    stL.position.set(-0.14, 0.91, -1.35);
    const stR = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.02, 1.05), stripeMat);
    stR.position.set(0.14, 0.91, -1.35);
    const lip = new THREE.Mesh(new THREE.BoxGeometry(width * 0.86, 0.08, 0.14), darkTrimMat);
    lip.position.set(0, 0.93, length * 0.5 - 0.08);
    bodyGroup.add(scoop, intake, stL, stR, lip);
  } else if (variant === 'police') {
    // Low-profile aerodynamic LED lightbar with white center takedown bar & red/blue pods
    const barBase = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.055, 0.24), darkTrimMat);
    barBase.position.set(0, 1.48, 0.26);
    const footL = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.18), darkTrimMat);
    footL.position.set(-0.5, 1.45, 0.26);
    const footR = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.18), darkTrimMat);
    footR.position.set(0.5, 1.45, 0.26);
    sirenRedMat = new THREE.MeshStandardMaterial({
      color: 0xff2233,
      emissive: 0xff1122,
      emissiveIntensity: 2.8,
      roughness: 0.1,
    });
    sirenBlueMat = new THREE.MeshStandardMaterial({
      color: 0x2288ff,
      emissive: 0x1166ff,
      emissiveIntensity: 2.8,
      roughness: 0.1,
    });
    const whiteCenterMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      emissive: 0xe2e8f0,
      emissiveIntensity: 0.9,
      roughness: 0.15,
    });
    const redPod = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.11, 0.21), sirenRedMat);
    redPod.position.set(-0.37, 1.54, 0.26);
    const whiteMid = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.1, 0.2), whiteCenterMat);
    whiteMid.position.set(0, 1.54, 0.26);
    const bluePod = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.11, 0.21), sirenBlueMat);
    bluePod.position.set(0.37, 1.54, 0.26);

    // Sculpted Police Interceptor Push-Bar Bullbar (dual uprights + top/mid crossbars)
    const pbUpL = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.44, 0.16), darkTrimMat);
    pbUpL.position.set(-0.4, 0.52, -length * 0.5 - 0.12);
    const pbUpR = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.44, 0.16), darkTrimMat);
    pbUpR.position.set(0.4, 0.52, -length * 0.5 - 0.12);
    const pbTop = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.08, 0.12), darkTrimMat);
    pbTop.position.set(0, 0.69, -length * 0.5 - 0.14);
    const pbMid = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.075, 0.11), darkTrimMat);
    pbMid.position.set(0, 0.46, -length * 0.5 - 0.14);

    // Rear radio antenna whip
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.014, 0.62, 6), darkTrimMat);
    ant.position.set(0.44, 1.24, 1.82);
    ant.rotation.x = 0.12;

    bodyGroup.add(barBase, footL, footR, redPod, whiteMid, bluePod, pbUpL, pbUpR, pbTop, pbMid, ant);
  }

  // 7. 4 Realistic Alloy Wheel Assemblies (front 2 steer)
  const frontWheelPivots: THREE.Group[] = [];
  const wheelMeshes: THREE.Object3D[] = [];
  const wheelPositions: [number, number, number, boolean][] = [
    [-width * 0.48, 0.35, -1.36, true],
    [width * 0.48, 0.35, -1.36, true],
    [-width * 0.48, 0.35, 1.34, false],
    [width * 0.48, 0.35, 1.34, false],
  ];

  for (const [wx, wy, wz, isFront] of wheelPositions) {
    const steerPivot = new THREE.Group();
    steerPivot.position.set(wx, wy, wz);
    const wheelSpinGroup = new THREE.Group();
    const tire = new THREE.Mesh(wheelTireGeo, tireMat);
    const disc = new THREE.Mesh(wheelSidewallGeo, brakeDiscMat);
    const hub = new THREE.Mesh(wheelHubGeo, alloyMat);
    const sp1 = new THREE.Mesh(spokeGeo, alloyMat);
    const sp2 = new THREE.Mesh(spokeGeo, alloyMat);
    sp2.rotation.x = Math.PI / 3;
    const sp3 = new THREE.Mesh(spokeGeo, alloyMat);
    sp3.rotation.x = (Math.PI * 2) / 3;
    wheelSpinGroup.add(tire, disc, hub, sp1, sp2, sp3);
    steerPivot.add(wheelSpinGroup);
    group.add(steerPivot);
    if (isFront) frontWheelPivots.push(steerPivot);
    wheelMeshes.push(wheelSpinGroup);
  }

  // 8. Soft Grounded Contact Shadow
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(width + 1.35, length + 1.35),
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.78,
    }),
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.025;
  group.add(shadowPlane);

  return {
    group,
    bodyGroup,
    frontWheelPivots,
    wheelMeshes,
    brakeLightMat,
    sirenRedMat,
    sirenBlueMat,
    hitMeshes: [chassisMesh],
  };
}

function createWeaponModel(id: WeaponId): THREE.Group {
  const g = new THREE.Group();
  const gunMetal = new THREE.MeshStandardMaterial({ color: 0x252a34, roughness: 0.28, metalness: 0.88 });
  const brushedSteel = new THREE.MeshStandardMaterial({ color: 0x9aa3af, roughness: 0.26, metalness: 0.92 });
  const polymerMat = new THREE.MeshStandardMaterial({ color: 0x17191e, roughness: 0.82, metalness: 0.08 });
  const sightDotMat = new THREE.MeshStandardMaterial({ color: 0x4ade80, emissive: 0x22c55e, emissiveIntensity: 0.9 });

  if (id === 'sidearm') {
    // Realistic 9mm Semi-Auto Pistol (slide, ejection port, sights, lower frame, trigger guard, angled grip)
    const slide = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.046, 0.235), gunMetal);
    slide.position.set(0, 0.042, -0.105);
    const barrelTip = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.05, 10), brushedSteel);
    barrelTip.rotation.x = Math.PI / 2;
    barrelTip.position.set(0, 0.038, -0.228);
    const ejection = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.022, 0.058), brushedSteel);
    ejection.position.set(0.002, 0.048, -0.095);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.03, 0.215), polymerMat);
    frame.position.set(0, 0.008, -0.095);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.125, 0.068), polymerMat);
    grip.position.set(0, -0.055, -0.018);
    grip.rotation.x = 0.24;
    const triggerGuard = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.04, 0.062), polymerMat);
    triggerGuard.position.set(0, -0.022, -0.085);
    const frontSight = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.014, 0.016), sightDotMat);
    frontSight.position.set(0, 0.071, -0.205);
    const rearSight = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.014, 0.014), gunMetal);
    rearSight.position.set(0, 0.071, -0.012);
    g.add(slide, barrelTip, ejection, frame, grip, triggerGuard, frontSight, rearSight);
  } else if (id === 'smg') {
    // Realistic Micro SMG (upper receiver, vented shroud, threaded barrel, rail, curved mag, folding stock)
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.074, 0.31), gunMetal);
    upper.position.set(0, 0.034, -0.145);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.014, 0.22), brushedSteel);
    rail.position.set(0, 0.076, -0.145);
    const shroud = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.14, 10), gunMetal);
    shroud.rotation.x = Math.PI / 2;
    shroud.position.set(0, 0.032, -0.35);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.09, 10), brushedSteel);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.032, -0.435);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.125, 0.06), polymerMat);
    grip.position.set(0, -0.055, -0.02);
    grip.rotation.x = 0.2;
    const foreGrip = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.095, 0.04), polymerMat);
    foreGrip.position.set(0, -0.04, -0.255);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.21, 0.055), polymerMat);
    mag.position.set(0, -0.105, -0.165);
    mag.rotation.x = -0.12;
    const stockBar = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.02, 0.18), brushedSteel);
    stockBar.position.set(0, 0.035, 0.09);
    const stockPad = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.09, 0.03), polymerMat);
    stockPad.position.set(0, 0.015, 0.185);
    const optic = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.036, 0.06), polymerMat);
    optic.position.set(0, 0.095, -0.13);
    g.add(upper, rail, shroud, barrel, grip, foreGrip, mag, stockBar, stockPad, optic);
  } else {
    // Realistic Tactical Carbine Rifle (receiver, quad-rail handguard, long barrel, muzzle brake, optic, stock, curved mag)
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.088, 0.34), gunMetal);
    receiver.position.set(0, 0.036, -0.14);
    const handguard = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.062, 0.26), polymerMat);
    handguard.position.set(0, 0.035, -0.43);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.016, 0.24, 10), gunMetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.036, -0.64);
    const brake = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.055, 8), brushedSteel);
    brake.rotation.x = Math.PI / 2;
    brake.position.set(0, 0.036, -0.755);
    const bufferTube = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.18, 8), gunMetal);
    bufferTube.rotation.x = Math.PI / 2;
    bufferTube.position.set(0, 0.038, 0.11);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.115, 0.16), polymerMat);
    stock.position.set(0, 0.012, 0.21);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.125, 0.058), polymerMat);
    grip.position.set(0, -0.058, -0.02);
    grip.rotation.x = 0.24;
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.215, 0.064), gunMetal);
    mag.position.set(0, -0.112, -0.22);
    mag.rotation.x = -0.18;
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.014, 0.44), brushedSteel);
    rail.position.set(0, 0.082, -0.25);
    const optic = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.048, 0.095), polymerMat);
    optic.position.set(0, 0.106, -0.14);
    const lens = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.028, 0.015), sightDotMat);
    lens.position.set(0, 0.108, -0.185);
    g.add(receiver, handguard, barrel, brake, bufferTube, stock, grip, mag, rail, optic, lens);
  }
  return g;
}

export interface HumanoidPalette {
  jacket: number;
  pants: number;
  skin: number;
  hair: number;
  accent: number;
}

// ==================== SCULPTED ANATOMICAL HUMANOID GEOMETRIES ====================
// Smooth lathe torso: tapered waist -> athletic ribcage/chest -> natural sloped traps/shoulders
function buildAnatomicalTorsoGeo(broadFactor: number, depthFactor: number): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0.01, -0.28),
    new THREE.Vector2(0.145 * broadFactor, -0.27), // lower waist / belt seam
    new THREE.Vector2(0.142 * broadFactor, -0.17), // natural tapered waist
    new THREE.Vector2(0.165 * broadFactor, -0.02), // mid ribs
    new THREE.Vector2(0.198 * broadFactor, 0.14),  // full chest / lats
    new THREE.Vector2(0.205 * broadFactor, 0.22),  // upper pecs / deltoid line
    new THREE.Vector2(0.155 * broadFactor, 0.275), // sloped trapezius
    new THREE.Vector2(0.072, 0.295),               // collar base
    new THREE.Vector2(0.01, 0.295),
  ];
  const geo = new THREE.LatheGeometry(pts, 20);
  geo.scale(1.06, 1.0, 0.72 * depthFactor);
  geo.computeVertexNormals();
  return geo;
}

// Smooth anatomical head with gentle jaw taper toward chin (front faces -Z)
function buildSculptedHeadGeo(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(0.138, 24, 20);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    // Elongate skull slightly & flatten cheek sides softly
    x *= 0.89;
    y *= 1.09;
    z *= 0.98;
    if (y < 0) {
      // Taper lower face into realistic jawline & subtly project chin forward (-Z)
      const jawT = Math.min(1, -y / 0.15);
      const taper = 1 - jawT * 0.28;
      x *= taper;
      if (z < 0) {
        z *= 0.98 + jawT * 0.08;
      } else {
        z *= 1 - jawT * 0.16;
      }
    }
    if (y > 0.03 && z < -0.06) {
      // Subtle brow ridge fullness
      z -= 0.008 * Math.exp(-Math.pow((y - 0.055) / 0.025, 2));
    }
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

// Tapered anatomical limb segment (BOTTOM-TO-TOP lathe so outward vertex normals are 100% correct!)
function buildTaperedLimbGeo(rTop: number, rMid: number, rBot: number, length: number): THREE.BufferGeometry {
  const pts = [
    new THREE.Vector2(0.004, -length - rBot * 0.55),
    new THREE.Vector2(rBot * 0.72, -length - rBot * 0.3),
    new THREE.Vector2(rBot * 0.96, -length + rBot * 0.05),
    new THREE.Vector2(rBot * 1.06, -length * 0.76),
    new THREE.Vector2(rMid, -length * 0.42),
    new THREE.Vector2(rTop, -length * 0.14),
    new THREE.Vector2(rTop * 0.96, -rTop * 0.05),
    new THREE.Vector2(rTop * 0.74, rTop * 0.38),
    new THREE.Vector2(0.004, rTop * 0.68),
  ];
  const geo = new THREE.LatheGeometry(pts, 16);
  geo.computeVertexNormals();
  return geo;
}

// Contoured shoe/boot upper (rounded toe box + curved heel counter, forward is -Z)
function buildContouredFootGeo(isBoot: boolean): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.048, -0.07);
  shape.quadraticCurveTo(-0.056, 0.02, -0.048, 0.085);
  shape.quadraticCurveTo(-0.042, 0.128, 0, 0.132);
  shape.quadraticCurveTo(0.042, 0.128, 0.048, 0.085);
  shape.quadraticCurveTo(0.056, 0.02, 0.048, -0.07);
  shape.quadraticCurveTo(0, -0.086, -0.048, -0.07);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: isBoot ? 0.08 : 0.058,
    bevelEnabled: true,
    bevelThickness: 0.014,
    bevelSize: 0.009,
    bevelSegments: 3,
    curveSegments: 8,
  });
  geo.rotateX(-Math.PI / 2); // shape +Y maps to -Z (forward toe)
  geo.translate(0, isBoot ? -0.04 : -0.03, 0.012);
  geo.computeVertexNormals();
  return geo;
}

function buildShoeSoleGeo(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.052, -0.076);
  shape.quadraticCurveTo(-0.06, 0.02, -0.052, 0.09);
  shape.quadraticCurveTo(-0.046, 0.136, 0, 0.14);
  shape.quadraticCurveTo(0.046, 0.136, 0.052, 0.09);
  shape.quadraticCurveTo(0.06, 0.02, 0.052, -0.076);
  shape.quadraticCurveTo(0, -0.092, -0.052, -0.076);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.022,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.004,
    bevelSegments: 2,
    curveSegments: 8,
  });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, -0.062, 0.012);
  geo.computeVertexNormals();
  return geo;
}

// Smooth tapered neck bridging collar and skull
const neckGeo = new THREE.CylinderGeometry(0.052, 0.068, 0.125, 14);
const headGeo = buildSculptedHeadGeo();
const earGeo = new THREE.SphereGeometry(0.026, 10, 8);
earGeo.scale(0.65, 1.15, 0.9);
const noseBridgeGeo = new THREE.CapsuleGeometry(0.013, 0.028, 4, 8);
const noseTipGeo = new THREE.SphereGeometry(0.018, 10, 8);
noseTipGeo.scale(1.08, 0.78, 1.0);
const torsoGeoAvg = buildAnatomicalTorsoGeo(1.0, 1.0);
const torsoGeoBroad = buildAnatomicalTorsoGeo(1.13, 1.12);
const torsoGeoSlim = buildAnatomicalTorsoGeo(0.92, 0.94);
const pelvisGeo = new THREE.SphereGeometry(0.168, 18, 14);
pelvisGeo.scale(1.12, 0.74, 0.76);
const shoulderCapGeo = new THREE.SphereGeometry(0.064, 14, 10);
const elbowCapGeo = new THREE.SphereGeometry(0.044, 10, 8);
const kneeCapGeo = new THREE.SphereGeometry(0.056, 12, 8);
const upperArmGeo = buildTaperedLimbGeo(0.058, 0.053, 0.046, 0.255);
const foreArmGeo = buildTaperedLimbGeo(0.047, 0.043, 0.035, 0.235);
const thighGeo = buildTaperedLimbGeo(0.086, 0.076, 0.06, 0.39);
const shinGeo = buildTaperedLimbGeo(0.06, 0.057, 0.043, 0.39);
const palmGeo = new THREE.SphereGeometry(0.038, 10, 8);
palmGeo.scale(0.82, 1.12, 1.05);
const thumbGeo = new THREE.CapsuleGeometry(0.011, 0.028, 4, 6);
const shoeUpperGeo = buildContouredFootGeo(false);
const bootUpperGeo = buildContouredFootGeo(true);
const shoeSoleGeo = buildShoeSoleGeo();
const bootShaftGeo = new THREE.CylinderGeometry(0.06, 0.058, 0.125, 14);
const watchBezelGeo = new THREE.CylinderGeometry(0.019, 0.019, 0.009, 12);
watchBezelGeo.rotateZ(Math.PI / 2);

const eyeSocketMat = new THREE.MeshStandardMaterial({ color: 0x000000, transparent: true, opacity: 0.14, roughness: 0.9 });
const eyeWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf4f6f9, roughness: 0.22 });
const irisMat = new THREE.MeshStandardMaterial({ color: 0x2b2019, roughness: 0.18 });
const eyeSpecMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
const mouthMat = new THREE.MeshStandardMaterial({ color: 0x8b4c47, roughness: 0.56 });
const glassesFrameMat = new THREE.MeshStandardMaterial({ color: 0x161920, roughness: 0.32, metalness: 0.58 });
const glassesLensMat = new THREE.MeshPhysicalMaterial({
  color: 0xd4ecff,
  transparent: true,
  opacity: 0.26,
  roughness: 0.05,
  metalness: 0.3,
  clearcoat: 1,
});

const jerseyTexCache = new Map<string, THREE.CanvasTexture>();
function getJerseyTexture(num: string, baseHex: number, accentHex: number): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const key = `${num}_${baseHex}_${accentHex}`;
  const cached = jerseyTexCache.get(key);
  if (cached) return cached;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = `#${baseHex.toString(16).padStart(6, '0')}`;
    ctx.fillRect(0, 0, 256, 256);
    const acc = `#${accentHex.toString(16).padStart(6, '0')}`;
    ctx.strokeStyle = acc;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(128, 128, 72, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = acc;
    ctx.font = '900 76px system-ui, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(num, 128, 132);
    ctx.fillRect(0, 0, 16, 256);
    ctx.fillRect(240, 0, 16, 256);
    ctx.fillRect(0, 0, 256, 18);
    ctx.fillRect(0, 238, 256, 18);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  jerseyTexCache.set(key, tex);
  return tex;
}

const floralSkirtTexCache = new Map<string, THREE.CanvasTexture>();
function getFloralTexture(baseHex: number, petalHex: number): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const key = `${baseHex}_${petalHex}`;
  const cached = floralSkirtTexCache.get(key);
  if (cached) return cached;
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = `#${baseHex.toString(16).padStart(6, '0')}`;
    ctx.fillRect(0, 0, 128, 128);
    const petal = `#${petalHex.toString(16).padStart(6, '0')}`;
    ctx.fillStyle = petal;
    for (let y = 16; y < 128; y += 32) {
      for (let x = 16; x < 128; x += 32) {
        const ox = (y / 32) % 2 === 0 ? 0 : 12;
        ctx.beginPath();
        ctx.arc((x + ox) % 128, y, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#e6e8ec';
        ctx.beginPath();
        ctx.arc((x + ox + 8) % 128, (y + 10) % 128, 3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = petal;
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  floralSkirtTexCache.set(key, tex);
  return tex;
}

/**
 * Helper to create an organic curved open garment shell wrapping cleanly around the torso.
 * Eliminates flat protruding cardboard boxes on trench coats, jackets & flowing coat tails!
 */
function createCurvedShell(
  topR: number,
  botR: number,
  height: number,
  thetaStart: number,
  thetaLength: number,
  scaleX: number,
  scaleZ: number,
  mat: THREE.Material,
): THREE.Mesh {
  const geo = new THREE.CylinderGeometry(topR, botR, height, 18, 2, true, thetaStart, thetaLength);
  geo.scale(scaleX, 1, scaleZ);
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, mat);
}

/**
 * High-detail sculpted humanoid (Hero Aarav with smooth curved trench coat/hoodie/glasses/gloves/watch/boots,
 * all 21 diverse street characters, Police Officers, and SWAT).
 * Features anatomical LatheGeometry torsos, seamless spherical joints, curved arc-shell outerwear,
 * sculpted facial features, organic layered hair, talking mouths, and secondary cloth physics.
 */
export function createHumanoidRig(
  role: 'player' | 'civilian' | 'officer' | 'swat',
  palette: HumanoidPalette,
  contactShadowTex: THREE.Texture,
  castShadows: boolean,
  appearance?: import('../characters').CharacterAppearance,
): HumanoidRig {
  const group = new THREE.Group();
  const bodyPivot = new THREE.Group();
  bodyPivot.position.set(0, 0.92, 0);
  group.add(bodyPivot);

  const build = appearance?.build ?? 'average';
  const heightScale = appearance?.heightScale ?? 1.0;
  const widthScale =
    build === 'broad' ? 1.13 : build === 'slim' ? 0.92 : build === 'petite' ? 0.95 : 1.0;
  const depthScale = build === 'broad' ? 1.12 : build === 'petite' ? 1.04 : build === 'slim' ? 0.94 : 1.0;

  group.scale.setScalar(heightScale);

  const topHex = appearance?.topColor ?? palette.jacket;
  const innerHex = appearance?.innerColor ?? palette.accent;
  const bottomHex = appearance?.bottomColor ?? palette.pants;
  const skinHex = appearance?.skin ?? palette.skin;
  const hairHex = appearance?.hair ?? palette.hair;
  const accentHex = appearance?.accentColor ?? palette.accent;
  const shoeHex = appearance?.shoeColor ?? 0x1c1f24;
  const topStyle = appearance?.topStyle ?? (role === 'player' ? 'trench_hoodie' : 'jacket');
  const bottomStyle = appearance?.bottomStyle ?? 'pants';
  const hairStyle = appearance?.hairStyle ?? 'short';
  const shoeStyle = appearance?.shoeStyle ?? (role === 'player' ? 'boots' : 'sneakers');

  const topMat = new THREE.MeshStandardMaterial({ color: topHex, roughness: 0.78, metalness: 0.04 });
  const topDoubleMat = new THREE.MeshStandardMaterial({
    color: topHex,
    roughness: 0.78,
    metalness: 0.04,
    side: THREE.DoubleSide,
  });
  const innerMat = new THREE.MeshStandardMaterial({ color: innerHex, roughness: 0.84, metalness: 0.02 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: bottomHex, roughness: 0.86, metalness: 0.02 });
  const pantsDoubleMat = new THREE.MeshStandardMaterial({
    color: bottomHex,
    roughness: 0.86,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  const skinMat = new THREE.MeshStandardMaterial({ color: skinHex, roughness: 0.52, metalness: 0.02 });
  const resolvedHairHex = hairHex > 0xdcdcdc ? 0xc2c8d2 : hairHex;
  const hairMat = new THREE.MeshStandardMaterial({ color: resolvedHairHex, roughness: 0.72, metalness: 0.06 });
  const accentMat = new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.38, metalness: 0.36 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: shoeHex, roughness: 0.58, metalness: 0.12 });
  const soleMat = new THREE.MeshStandardMaterial({
    color: shoeStyle === 'boots' ? 0x1a1715 : 0xdde2e8,
    roughness: 0.86,
    metalness: 0.04,
  });
  const gloveMat = new THREE.MeshStandardMaterial({ color: 0x2f2620, roughness: 0.68, metalness: 0.14 });
  const chainMat = new THREE.MeshStandardMaterial({ color: 0xd8dfe8, roughness: 0.22, metalness: 0.92 });
  const watchGoldMat = new THREE.MeshStandardMaterial({ color: 0xd4a85a, roughness: 0.24, metalness: 0.88 });

  const bodyMaterials: THREE.MeshStandardMaterial[] = [
    topMat,
    topDoubleMat,
    innerMat,
    pantsMat,
    pantsDoubleMat,
    skinMat,
  ];

  // 1. Sculpted Pelvis & Waist Twist Pivot
  const pelvis = new THREE.Mesh(pelvisGeo, pantsMat);
  pelvis.scale.set(widthScale, 1, depthScale);
  pelvis.position.set(0, 0.015, 0);
  bodyPivot.add(pelvis);

  const waistPivot = new THREE.Group();
  waistPivot.position.set(0, 0.055, 0);
  bodyPivot.add(waistPivot);

  // Smooth anatomical LatheGeometry torso
  let torsoMat: THREE.MeshStandardMaterial = topMat;
  if (topStyle === 'trench_hoodie') {
    torsoMat = innerMat; // Charcoal hoodie shirt visible down the center
  } else if (topStyle === 'suit_tie') {
    torsoMat = topMat;
  } else if (topStyle === 'jersey') {
    const jTex = getJerseyTexture(appearance?.jerseyNumber ?? '30', topHex, accentHex);
    torsoMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: jTex ?? undefined,
      roughness: 0.74,
      metalness: 0.05,
    });
    bodyMaterials.push(torsoMat);
  } else if (topStyle === 'blouse' && appearance?.hairStyle === 'bun' && appearance.hair > 0x999999) {
    const fTex = getFloralTexture(topHex, accentHex);
    torsoMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: fTex ?? undefined,
      roughness: 0.82,
      metalness: 0.02,
    });
    bodyMaterials.push(torsoMat);
  }

  const chosenTorsoGeo = build === 'broad' ? torsoGeoBroad : build === 'slim' ? torsoGeoSlim : torsoGeoAvg;
  const torso = new THREE.Mesh(chosenTorsoGeo, torsoMat);
  torso.position.set(0, 0.275, 0);
  torso.castShadow = castShadows;
  torso.receiveShadow = true;
  waistPivot.add(torso);

  // Sleeves vs bare upper shoulders
  const bareUpperArms = topStyle === 'tank' || topStyle === 'sundress' || topStyle === 'jersey';
  const shortSleeves =
    topStyle === 'tee' ||
    (topStyle === 'collared' && appearance?.build === 'average' && appearance.skin < 0x999999);
  const armBaseMat = bareUpperArms ? skinMat : topMat;
  const foreArmBaseMat = bareUpperArms || shortSleeves || topStyle === 'blouse' ? skinMat : topMat;

  // Rounded anatomical deltoid shoulder caps
  const shL = new THREE.Mesh(shoulderCapGeo, armBaseMat);
  shL.position.set(-0.206 * widthScale, 0.482, 0);
  const shR = new THREE.Mesh(shoulderCapGeo, armBaseMat);
  shR.position.set(0.206 * widthScale, 0.482, 0);
  waistPivot.add(shL, shR);

  // Contoured leather belt & polished buckle
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.168, 0.172, 0.048, 20), shoeMat);
  belt.scale.set(1.09 * widthScale, 1, 0.72 * depthScale);
  belt.position.set(0, -0.004, 0);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.04, 0.018), chainMat);
  buckle.position.set(0, -0.004, -0.125 * depthScale);
  waistPivot.add(belt, buckle);

  // Secondary animated cloth pivot (curved trench coat tails / midi skirt)
  let clothPivot: THREE.Group | undefined;

  if (role === 'swat') {
    const vest = createCurvedShell(0.215, 0.195, 0.4, 0, Math.PI * 2, 1.09, 0.78, accentMat);
    vest.position.set(0, 0.295, 0);
    waistPivot.add(vest);
  } else if (role === 'officer') {
    const badge = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.025, 0.016, 8), accentMat);
    badge.rotation.x = Math.PI / 2;
    badge.position.set(0.09, 0.375, -0.146);
    const epauletteGeo = new THREE.CapsuleGeometry(0.016, 0.075, 4, 6);
    epauletteGeo.rotateZ(Math.PI / 2);
    for (const side of [-1, 1]) {
      const ep = new THREE.Mesh(epauletteGeo, accentMat);
      ep.position.set(side * 0.17, 0.545, 0);
      ep.rotation.z = side * -0.18;
      waistPivot.add(ep);
    }
    waistPivot.add(badge);
  } else if (topStyle === 'trench_hoodie') {
    // HERO AARAV: Sculpted Curved Trench Coat wrapping seamlessly over charcoal hoodie (NO flat box slabs!)
    // Bunched draped charcoal hood collar behind & around neck
    const hoodCollar = new THREE.Mesh(
      new THREE.TorusGeometry(0.118, 0.044, 10, 20, Math.PI * 1.48),
      innerMat,
    );
    hoodCollar.rotation.x = Math.PI / 2 + 0.24;
    hoodCollar.rotation.z = Math.PI * 0.76;
    hoodCollar.position.set(0, 0.545, 0.028);
    waistPivot.add(hoodCollar);

    // Hood drawstrings resting softly down chest
    const stringGeo = new THREE.CapsuleGeometry(0.006, 0.14, 3, 6);
    for (const side of [-1, 1]) {
      const ds = new THREE.Mesh(stringGeo, gloveMat);
      ds.position.set(side * 0.042, 0.41, -0.142);
      ds.rotation.z = side * 0.06;
      waistPivot.add(ds);
    }

    // Smooth curved open trench body shell wrapping back, sides & front lapels (leaves front center open!)
    // In CylinderGeometry theta=0 is +Z (back), PI is -Z (front). Span from PI + 0.42 around back to PI - 0.42.
    const coatShell = createCurvedShell(
      0.214,
      0.194,
      0.55,
      Math.PI + 0.46,
      Math.PI * 2 - 0.92,
      1.09 * widthScale,
      0.79 * depthScale,
      topDoubleMat,
    );
    coatShell.position.set(0, 0.265, 0);
    coatShell.castShadow = castShadows;
    waistPivot.add(coatShell);

    // Sculpted folded trench lapels + epaulettes + dark buttons + dangling tie belt
    const lapelShape = new THREE.Shape();
    lapelShape.moveTo(0, 0);
    lapelShape.lineTo(0.068, 0.06);
    lapelShape.lineTo(0.052, 0.22);
    lapelShape.lineTo(0, 0.16);
    lapelShape.closePath();
    const lapelGeo = new THREE.ExtrudeGeometry(lapelShape, {
      depth: 0.016,
      bevelEnabled: true,
      bevelThickness: 0.004,
      bevelSize: 0.004,
      bevelSegments: 2,
    });
    for (const side of [-1, 1]) {
      const lapel = new THREE.Mesh(lapelGeo, topMat);
      lapel.scale.x = side;
      lapel.position.set(side * 0.072, 0.35, -0.145);
      lapel.rotation.y = side * -0.45;
      lapel.rotation.z = side * -0.14;
      waistPivot.add(lapel);

      const ep = new THREE.Mesh(new THREE.CapsuleGeometry(0.016, 0.08, 4, 6), topMat);
      ep.rotation.z = Math.PI / 2 + side * -0.22;
      ep.position.set(side * 0.165, 0.542, 0);
      waistPivot.add(ep);

      for (const by of [0.14, 0.26, 0.38]) {
        const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.014, 10), gloveMat);
        btn.rotation.x = Math.PI / 2;
        btn.position.set(side * 0.112, by, -0.15);
        waistPivot.add(btn);
      }

      const strap = new THREE.Mesh(new THREE.CapsuleGeometry(0.016, 0.18, 4, 8), gloveMat);
      strap.scale.set(1.2, 1, 0.55);
      strap.position.set(side * 0.135, -0.025, -0.145);
      strap.rotation.z = side * -0.16;
      waistPivot.add(strap);
    }

    // Subtle draped silver wallet chain
    const chain = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.008, 6, 16, Math.PI * 0.65), chainMat);
    chain.rotation.x = Math.PI * 0.38;
    chain.rotation.z = Math.PI * 1.15;
    chain.position.set(-0.025, 0.022, -0.132);
    waistPivot.add(chain);

    // Split curved swinging lower trench coat tails (open at front, flows naturally behind legs!)
    clothPivot = new THREE.Group();
    clothPivot.position.set(0, 0.02, 0);
    const coatTail = createCurvedShell(
      0.194,
      0.242,
      0.38,
      Math.PI + 0.5,
      Math.PI * 2 - 1.0,
      1.09 * widthScale,
      0.8 * depthScale,
      topDoubleMat,
    );
    coatTail.position.set(0, -0.19, 0);
    coatTail.castShadow = false;
    clothPivot.add(coatTail);
    bodyPivot.add(clothPivot);
  } else if (topStyle === 'suit_tie') {
    const shirtFront = createCurvedShell(
      0.212,
      0.184,
      0.42,
      Math.PI - 0.28,
      0.56,
      1.07 * widthScale,
      0.75 * depthScale,
      innerMat,
    );
    shirtFront.position.set(0, 0.33, 0);
    const tie = new THREE.Mesh(new THREE.CapsuleGeometry(0.017, 0.25, 4, 6), accentMat);
    tie.scale.set(1.22, 1, 0.42);
    tie.position.set(0, 0.295, -0.156 * depthScale);
    const tieKnot = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 8), accentMat);
    tieKnot.scale.set(1.08, 0.88, 0.68);
    tieKnot.position.set(0, 0.458, -0.154 * depthScale);
    waistPivot.add(shirtFront, tie, tieKnot);
  } else if (topStyle === 'jacket') {
    // Curved open denim/street jacket shell + collar (zero flat protruding slabs!)
    const jCollar = new THREE.Mesh(
      new THREE.TorusGeometry(0.1, 0.024, 8, 18, Math.PI * 1.45),
      topMat,
    );
    jCollar.rotation.x = Math.PI / 2 + 0.16;
    jCollar.rotation.z = Math.PI * 0.78;
    jCollar.position.set(0, 0.538, 0.018);
    const jShell = createCurvedShell(
      0.211 * widthScale,
      0.176 * widthScale,
      0.49,
      Math.PI + 0.32,
      Math.PI * 2 - 0.64,
      1.06,
      0.76 * depthScale,
      topDoubleMat,
    );
    jShell.position.set(0, 0.265, 0);
    const innerTee = createCurvedShell(
      0.203 * widthScale,
      0.168 * widthScale,
      0.47,
      Math.PI - 0.34,
      0.68,
      1.05,
      0.73 * depthScale,
      innerMat,
    );
    innerTee.position.set(0, 0.265, 0);
    waistPivot.add(jCollar, jShell, innerTee);
  } else if (topStyle === 'collared') {
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.092, 0.02, 8, 16), topMat);
    collar.rotation.x = Math.PI / 2 + 0.1;
    collar.position.set(0, 0.542, 0.01);
    waistPivot.add(collar);
  } else if (topStyle === 'sundress') {
    const band = createCurvedShell(
      0.18 * widthScale,
      0.172 * widthScale,
      0.085,
      0,
      Math.PI * 2,
      1.07,
      0.74 * depthScale,
      accentMat,
    );
    band.position.set(0, 0.12, 0);
    waistPivot.add(band);
  }

  // Flowing curved midi skirt for skirt characters
  if (bottomStyle === 'skirt') {
    clothPivot = new THREE.Group();
    clothPivot.position.set(0, 0.02, 0);
    const skirt = new THREE.Mesh(
      new THREE.CylinderGeometry(0.175 * widthScale, 0.258 * widthScale, 0.48, 20, 2, true),
      pantsDoubleMat,
    );
    skirt.scale.set(1.06, 1, 0.79 * depthScale);
    skirt.position.set(0, -0.24, 0);
    clothPivot.add(skirt);
    bodyPivot.add(clothPivot);
  }

  // 2. Sculpted Expressive Head & Layered Organic Hair (ZERO box planks!)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.695, 0);
  const neck = new THREE.Mesh(neckGeo, skinMat);
  neck.position.set(0, -0.115, 0);
  const head = new THREE.Mesh(headGeo, skinMat);
  head.castShadow = castShadows;

  const earL = new THREE.Mesh(earGeo, skinMat);
  earL.position.set(-0.124, 0.002, 0.012);
  const earR = new THREE.Mesh(earGeo, skinMat);
  earR.position.set(0.124, 0.002, 0.012);

  // Sculpted nose bridge + rounded tip
  const noseBridge = new THREE.Mesh(noseBridgeGeo, skinMat);
  noseBridge.position.set(0, 0.0, -0.132);
  noseBridge.rotation.x = 0.34;
  const noseTip = new THREE.Mesh(noseTipGeo, skinMat);
  noseTip.position.set(0, -0.02, -0.145);

  // Subtle eye socket shading + sclera + iris + tiny specular highlight catchlight
  const browColorMat = hairStyle === 'bald' ? shoeMat : hairMat;
  for (const side of [-1, 1]) {
    const socket = new THREE.Mesh(new THREE.CircleGeometry(0.024, 10), eyeSocketMat);
    socket.position.set(side * 0.044, 0.022, -0.12);
    socket.rotation.y = Math.PI;
    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.018, 10, 8), eyeWhiteMat);
    sclera.scale.set(1.15, 0.78, 0.8);
    sclera.position.set(side * 0.044, 0.02, -0.123);
    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.0105, 8, 8), irisMat);
    iris.position.set(side * 0.044, 0.02, -0.135);
    const catchLight = new THREE.Mesh(new THREE.SphereGeometry(0.0032, 6, 6), eyeSpecMat);
    catchLight.position.set(side * 0.041, 0.024, -0.144);
    const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.0055, 0.036, 4, 6), browColorMat);
    brow.rotation.z = Math.PI / 2 + side * -0.08;
    brow.position.set(side * 0.045, 0.047, -0.128);
    headGroup.add(socket, sclera, iris, catchLight, brow);
  }

  // Smooth curved lips / animating talking mouth
  const mouthMesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.0085, 0.038, 4, 8), mouthMat);
  mouthMesh.rotation.z = Math.PI / 2;
  mouthMesh.scale.set(1, 1, 0.65);
  mouthMesh.position.set(0, -0.06, appearance?.beard ? -0.134 : -0.125);

  headGroup.add(neck, head, earL, earR, noseBridge, noseTip, mouthMesh);

  if (role === 'officer') {
    const capCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.144, 0.134, 0.082, 18), topMat);
    capCrown.position.set(0, 0.115, 0.006);
    const capBand = new THREE.Mesh(new THREE.CylinderGeometry(0.136, 0.136, 0.022, 18), shoeMat);
    capBand.position.set(0, 0.08, 0.006);
    const brim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.146, 0.16, 0.014, 16, 1, false, Math.PI - 0.85, 1.7),
      shoeMat,
    );
    brim.position.set(0, 0.072, -0.028);
    const capBadge = new THREE.Mesh(new THREE.SphereGeometry(0.015, 8, 8), accentMat);
    capBadge.position.set(0, 0.112, -0.132);
    headGroup.add(capCrown, capBand, brim, capBadge);
  } else if (role === 'swat') {
    const helmet = new THREE.Mesh(
      new THREE.SphereGeometry(0.158, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.62),
      hairMat,
    );
    helmet.position.set(0, 0.032, 0.004);
    const visor = new THREE.Mesh(
      new THREE.CylinderGeometry(0.15, 0.15, 0.07, 14, 1, true, Math.PI - 0.85, 1.7),
      autoGlassMat,
    );
    visor.position.set(0, 0.022, -0.002);
    headGroup.add(helmet, visor);
  } else {
    // Organic layered hairstyles (smooth curved domes + sculpted strand volumes, zero flat boxes!)
    if (hairStyle !== 'bald') {
      const crownScale = hairStyle === 'silver_sides' ? 0.94 : 1.01;
      const hairCap = new THREE.Mesh(
        new THREE.SphereGeometry(0.141 * crownScale, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.54),
        hairMat,
      );
      hairCap.scale.set(0.92, 1.02, 1.02);
      hairCap.position.set(0, hairStyle === 'silver_sides' ? 0.028 : 0.026, 0.016);
      hairCap.rotation.x = hairStyle === 'silver_sides' ? 0.46 : 0.38;
      headGroup.add(hairCap);
    }
    if (hairStyle === 'swept') {
      // Sculpted hero Aarav swept wave quiff + temple tapers
      const quiff = new THREE.Mesh(new THREE.SphereGeometry(0.112, 16, 12), hairMat);
      quiff.scale.set(1.06, 0.54, 1.18);
      quiff.position.set(0.008, 0.128, -0.015);
      quiff.rotation.set(-0.22, 0.1, -0.1);
      const waveLock = new THREE.Mesh(new THREE.CapsuleGeometry(0.028, 0.088, 5, 10), hairMat);
      waveLock.rotation.set(0.35, 0.1, 1.38);
      waveLock.position.set(-0.026, 0.105, -0.102);
      const sideFadeL = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), hairMat);
      sideFadeL.scale.set(0.65, 1.35, 1.1);
      sideFadeL.position.set(-0.105, 0.045, 0.01);
      const sideFadeR = sideFadeL.clone();
      sideFadeR.position.x = 0.105;
      headGroup.add(quiff, waveLock, sideFadeL, sideFadeR);
    } else if (hairStyle === 'bun') {
      const bun = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 10), hairMat);
      bun.position.set(0, 0.068, 0.145);
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.009, 6, 12), accentMat);
      band.position.set(0, 0.066, 0.115);
      headGroup.add(bun, band);
    } else if (hairStyle === 'long' || hairStyle === 'long_elder') {
      // Flowing rounded curved back mane built from tapered strand clusters (NO flat plank!)
      const backCurve = new THREE.Mesh(
        new THREE.CylinderGeometry(0.112, 0.142, 0.34, 16, 2, false, -0.95, 1.9),
        hairMat,
      );
      backCurve.scale.set(1.02, 1, 0.9);
      backCurve.position.set(0, -0.075, 0.032);
      backCurve.rotation.x = 0.08;
      headGroup.add(backCurve);
      for (const side of [-1, 1]) {
        const lock = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.2, 6, 10), hairMat);
        lock.position.set(side * 0.112, -0.045, 0.036);
        lock.rotation.z = side * 0.06;
        headGroup.add(lock);
      }
    }
  }

  // Natural contoured beard/stubble strictly on jaw/chin
  if (appearance?.beard) {
    const beard = new THREE.Mesh(
      new THREE.SphereGeometry(0.112, 14, 10, Math.PI * 1.12, Math.PI * 0.76, Math.PI * 0.48, Math.PI * 0.42),
      hairMat,
    );
    beard.scale.set(0.95, 0.74, 0.9);
    beard.position.set(0, -0.056, -0.038);
    headGroup.add(beard);
  }

  // Signature sleek matte eyeglasses (Hero Aarav)
  if (appearance?.glasses || role === 'player') {
    for (const side of [-1, 1]) {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.037, 0.0072, 8, 20), glassesFrameMat);
      rim.position.set(side * 0.044, 0.022, -0.145);
      rim.scale.set(1.08, 0.92, 1);
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.034, 16), glassesLensMat);
      lens.position.set(side * 0.044, 0.022, -0.145);
      lens.scale.set(1.08, 0.92, 1);
      lens.rotation.y = Math.PI;
      const temple = new THREE.Mesh(new THREE.CapsuleGeometry(0.0048, 0.145, 3, 6), glassesFrameMat);
      temple.rotation.x = Math.PI / 2;
      temple.position.set(side * 0.088, 0.026, -0.072);
      headGroup.add(rim, lens, temple);
    }
    const bridge = new THREE.Mesh(new THREE.CapsuleGeometry(0.0048, 0.022, 3, 6), glassesFrameMat);
    bridge.rotation.z = Math.PI / 2;
    bridge.position.set(0, 0.026, -0.147);
    headGroup.add(bridge);
  }

  waistPivot.add(headGroup);

  // 3. Articulated Tapered Arms -> Seamless Elbows -> Forearms -> Sculpted Hands/Thumbs/Gloves
  const makeArm = (side: -1 | 1) => {
    const armPivot = new THREE.Group();
    armPivot.position.set(side * (0.208 * widthScale), 0.48, 0);
    const upper = new THREE.Mesh(upperArmGeo, armBaseMat);
    upper.castShadow = false;

    const elbowPivot = new THREE.Group();
    elbowPivot.position.set(0, -0.255, 0);
    const elbowJoint = new THREE.Mesh(elbowCapGeo, foreArmBaseMat);
    const lower = new THREE.Mesh(foreArmGeo, foreArmBaseMat);
    lower.castShadow = false;

    // Sculpted palm + thumb silhouette
    const handGroup = new THREE.Group();
    handGroup.position.set(0, -0.258, 0);
    const palm = new THREE.Mesh(palmGeo, skinMat);
    const thumb = new THREE.Mesh(thumbGeo, skinMat);
    thumb.position.set(side * -0.026, 0.004, -0.024);
    thumb.rotation.set(0.45, 0, side * 0.35);
    handGroup.add(palm, thumb);

    elbowPivot.add(elbowJoint, lower, handGroup);
    if (appearance?.fingerlessGloves) {
      const glove = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.041, 0.072, 14), gloveMat);
      glove.position.set(0, -0.236, 0);
      elbowPivot.add(glove);
    }
    // Classic analog wristwatch on Hero Aarav's left wrist
    if (role === 'player' && side === -1) {
      const watchStrap = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.04, 0.024, 14), gloveMat);
      watchStrap.position.set(0, -0.195, 0);
      const watchDial = new THREE.Mesh(watchBezelGeo, watchGoldMat);
      watchDial.position.set(-0.041, -0.195, -0.006);
      elbowPivot.add(watchStrap, watchDial);
    }

    armPivot.add(upper, elbowPivot);
    waistPivot.add(armPivot);
    return { armPivot, elbowPivot };
  };

  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  const weaponMount = new THREE.Group();
  weaponMount.position.set(0, -0.27, -0.04);
  rightArm.elbowPivot.add(weaponMount);

  const weaponMeshes: Record<WeaponId, THREE.Group> = {
    sidearm: createWeaponModel('sidearm'),
    smg: createWeaponModel('smg'),
    carbine: createWeaponModel('carbine'),
  };
  weaponMeshes.sidearm.visible = role === 'player' || role === 'officer';
  weaponMeshes.smg.visible = false;
  weaponMeshes.carbine.visible = role === 'swat';
  weaponMount.add(weaponMeshes.sidearm, weaponMeshes.smg, weaponMeshes.carbine);

  const muzzleMat = new THREE.MeshBasicMaterial({ color: 0xffe48f });
  const muzzleFlashMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), muzzleMat);
  muzzleFlashMesh.position.set(0, 0.02, -0.52);
  muzzleFlashMesh.visible = false;
  weaponMount.add(muzzleFlashMesh);

  let telegraphLaserMesh: THREE.Mesh | undefined;
  if (role === 'officer' || role === 'swat') {
    const laserGeo = new THREE.CylinderGeometry(0.014, 0.014, 18, 6);
    laserGeo.rotateX(Math.PI / 2);
    laserGeo.translate(0, 0, -9);
    telegraphLaserMesh = new THREE.Mesh(
      laserGeo,
      new THREE.MeshBasicMaterial({ color: 0xff2b4f, transparent: true, opacity: 0.78 }),
    );
    telegraphLaserMesh.position.set(0, 0.02, -0.35);
    telegraphLaserMesh.visible = false;
    weaponMount.add(telegraphLaserMesh);
  }

  // 4. Articulated Tapered Thighs -> Seamless Knees -> Shins -> Contoured Footwear
  const shinMat = bottomStyle === 'shorts' || bottomStyle === 'skirt' ? skinMat : pantsMat;
  const makeLeg = (side: -1 | 1) => {
    const legPivot = new THREE.Group();
    legPivot.position.set(side * (0.1 * widthScale), -0.02, 0);
    const thigh = new THREE.Mesh(thighGeo, pantsMat);
    thigh.castShadow = false;

    const kneePivot = new THREE.Group();
    kneePivot.position.set(0, -0.39, 0);
    const kneeJoint = new THREE.Mesh(kneeCapGeo, shinMat);
    const shin = new THREE.Mesh(shinGeo, shinMat);
    shin.castShadow = false;

    if (shoeStyle === 'boots') {
      const boot = new THREE.Mesh(bootUpperGeo, shoeMat);
      boot.position.set(0, -0.425, -0.018);
      const sole = new THREE.Mesh(shoeSoleGeo, soleMat);
      sole.position.set(0, -0.425, -0.018);
      const cuff = new THREE.Mesh(bootShaftGeo, shoeMat);
      cuff.position.set(0, -0.35, 0);
      kneePivot.add(boot, sole, cuff);
    } else {
      const shoe = new THREE.Mesh(shoeUpperGeo, shoeMat);
      shoe.position.set(0, -0.425, -0.018);
      const sole = new THREE.Mesh(shoeSoleGeo, soleMat);
      sole.position.set(0, -0.425, -0.018);
      kneePivot.add(shoe, sole);
    }
    kneePivot.add(kneeJoint, shin);
    legPivot.add(thigh, kneePivot);
    bodyPivot.add(legPivot);
    return { legPivot, kneePivot };
  };

  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  // 5. Soft Ground Contact Shadow
  const shadowDisc = new THREE.Mesh(
    new THREE.CircleGeometry(0.56, 20),
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.66,
    }),
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.02;
  group.add(shadowDisc);

  // 6. Simplified Raycast Hit Proxy
  const hitProxy = new THREE.Mesh(
    new THREE.BoxGeometry(0.84, 1.9, 0.7),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hitProxy.position.set(0, 0.95, 0);
  group.add(hitProxy);

  return {
    group,
    bodyPivot,
    waistPivot,
    torso,
    headGroup,
    mouthMesh,
    leftArmPivot: leftArm.armPivot,
    leftElbowPivot: leftArm.elbowPivot,
    rightArmPivot: rightArm.armPivot,
    rightElbowPivot: rightArm.elbowPivot,
    leftLegPivot: leftLeg.legPivot,
    leftKneePivot: leftLeg.kneePivot,
    rightLegPivot: rightLeg.legPivot,
    rightKneePivot: rightLeg.kneePivot,
    clothPivot,
    weaponMount,
    weaponMeshes,
    muzzleFlashMesh,
    telegraphLaserMesh,
    bodyMaterials,
    hitProxy,
    ragdollVelY: 0,
    ragdollPitch: 0,
    ragdollRoll: 0,
    ragdollPitchVel: 0,
    ragdollRollVel: 0,
    ragdollTimer: 0,
    stumblePitch: 0,
    stumbleRoll: 0,
    stumblePitchVel: 0,
    stumbleRollVel: 0,
    clothSwing: 0,
    weaponRecoilZ: 0,
    punchTimer: 0,
    punchDuration: 0.28,
    punchHand: 'left',
    punchCombo: 0,
  };
}

export function applyHumanoidStumble(
  rig: HumanoidRig,
  impulseLocalX: number,
  impulseLocalZ: number,
): void {
  rig.stumblePitchVel += THREE.MathUtils.clamp(-impulseLocalZ * 5.2, -6.5, 6.5);
  rig.stumbleRollVel += THREE.MathUtils.clamp(impulseLocalX * 5.2, -6.5, 6.5);
}

export function updateHumanoidPose(
  rig: HumanoidRig,
  dt: number,
  speed: number,
  walkPhase: number,
  isAiming: boolean,
  isFleeing: boolean,
  isRagdoll: boolean,
  hitFlashTimer: number,
  deathImpulseX = 0,
  deathImpulseZ = 0,
  isTalking = false,
  talkPhase = 0,
  greetingAnim: 'wave' | 'nod' | 'gesture' = 'gesture',
): void {
  const flashVal = hitFlashTimer > 0 ? 0.8 : 0;
  for (const m of rig.bodyMaterials) {
    m.emissive.setRGB(flashVal, flashVal * 0.85, flashVal * 0.85);
  }

  if (isRagdoll) {
    if (rig.ragdollTimer === 0) {
      rig.ragdollVelY = 2.6;
      const impSign = deathImpulseX + deathImpulseZ >= 0 ? 1 : -1;
      rig.ragdollPitchVel = 4.6;
      rig.ragdollRollVel = impSign * 2.8;
    }
    rig.ragdollTimer += dt;
    rig.ragdollVelY -= 16 * dt;
    rig.bodyPivot.position.y = Math.max(0.24, rig.bodyPivot.position.y + rig.ragdollVelY * dt);
    if (rig.bodyPivot.position.y <= 0.24 && rig.ragdollVelY < 0) {
      rig.ragdollVelY = -rig.ragdollVelY * 0.28;
      rig.ragdollPitchVel *= 0.45;
      rig.ragdollRollVel *= 0.45;
    }
    rig.ragdollPitch = Math.min(Math.PI * 0.48, rig.ragdollPitch + rig.ragdollPitchVel * dt);
    rig.ragdollRoll = THREE.MathUtils.clamp(rig.ragdollRoll + rig.ragdollRollVel * dt, -0.75, 0.75);
    rig.bodyPivot.rotation.set(-rig.ragdollPitch, 0, rig.ragdollRoll);
    rig.waistPivot.rotation.set(0.15, 0, 0);
    rig.leftArmPivot.rotation.set(-1.1, 0, -0.8);
    rig.leftElbowPivot.rotation.set(-0.6, 0, 0);
    rig.rightArmPivot.rotation.set(-0.9, 0, 0.9);
    rig.rightElbowPivot.rotation.set(-0.5, 0, 0);
    rig.leftLegPivot.rotation.set(0.35, 0, -0.25);
    rig.leftKneePivot.rotation.set(0.45, 0, 0);
    rig.rightLegPivot.rotation.set(-0.2, 0, 0.3);
    rig.rightKneePivot.rotation.set(0.55, 0, 0);
    if (rig.telegraphLaserMesh) rig.telegraphLaserMesh.visible = false;
    rig.muzzleFlashMesh.visible = false;
    return;
  }

  // Damped spring physics for realistic bump/push stumble recovery
  const springK = 36;
  const damping = 8.5;
  rig.stumblePitchVel += (-springK * rig.stumblePitch - damping * rig.stumblePitchVel) * dt;
  rig.stumbleRollVel += (-springK * rig.stumbleRoll - damping * rig.stumbleRollVel) * dt;
  rig.stumblePitch = THREE.MathUtils.clamp(rig.stumblePitch + rig.stumblePitchVel * dt, -0.42, 0.42);
  rig.stumbleRoll = THREE.MathUtils.clamp(rig.stumbleRoll + rig.stumbleRollVel * dt, -0.42, 0.42);

  const moveAmp = Math.min(1, speed / 5.5);
  const sprintFactor = Math.max(0, Math.min(1, (speed - 3.0) / 4.0));
  const swing = Math.sin(walkPhase) * moveAmp;
  const bob = Math.abs(Math.cos(walkPhase)) * (0.045 + sprintFactor * 0.03) * moveAmp;
  const idleBreath = Math.sin(talkPhase * 2.2) * 0.012 * (1 - moveAmp);

  rig.bodyPivot.position.y = 0.92 + bob + idleBreath;
  // Forward lean when running + dynamic bump stumble spring
  const runLean = -moveAmp * (0.04 + sprintFactor * 0.14);
  rig.bodyPivot.rotation.set(runLean + rig.stumblePitch, 0, rig.stumbleRoll);
  // Realistic shoulder counter-twist matching opposite leg stride
  rig.waistPivot.rotation.set(0, swing * 0.12, 0);

  // Articulated legs + natural backward knee bend during lift-off
  const legSwing = 0.72 + sprintFactor * 0.24;
  rig.leftLegPivot.rotation.set(swing * legSwing, 0, 0);
  rig.rightLegPivot.rotation.set(-swing * legSwing, 0, 0);
  const leftKneeBend = Math.max(0, Math.sin(walkPhase - 0.9)) * (0.78 + sprintFactor * 0.45) * moveAmp;
  const rightKneeBend = Math.max(0, Math.sin(walkPhase + Math.PI - 0.9)) * (0.78 + sprintFactor * 0.45) * moveAmp;
  rig.leftKneePivot.rotation.set(-leftKneeBend, 0, 0);
  rig.rightKneePivot.rotation.set(-rightKneeBend, 0, 0);

  // Secondary trench coat tail / skirt flutter physics (negative X trails BACKWARD in wind!)
  if (rig.clothPivot) {
    const targetCloth = moveAmp * (0.12 + sprintFactor * 0.28) + Math.abs(Math.sin(walkPhase)) * 0.06 * moveAmp;
    rig.clothSwing = THREE.MathUtils.damp(rig.clothSwing, targetCloth, 9, dt);
    rig.clothPivot.rotation.x = -rig.clothSwing;
  }

  // Talking facial & gesture animation (smoothly settle back to neutral when silent)
  if (isTalking) {
    const jawOpen = 1 + Math.abs(Math.sin(talkPhase * 11.5)) * 1.6;
    rig.mouthMesh.scale.set(1, jawOpen, 1);
    rig.headGroup.rotation.x =
      greetingAnim === 'nod' ? Math.sin(talkPhase * 5.2) * 0.12 : Math.sin(talkPhase * 3.1) * 0.06;
  } else {
    rig.mouthMesh.scale.set(1, 1, 1);
    rig.headGroup.rotation.x = THREE.MathUtils.damp(rig.headGroup.rotation.x, 0, 10, dt);
  }

  // Articulated arms + elbows (supports Aiming, Boxing Punch Combo, Flee, Talking, Walk/Run)
  if (rig.punchTimer > 0) {
    rig.punchTimer = Math.max(0, rig.punchTimer - dt);
    const t = 1 - rig.punchTimer / Math.max(0.05, rig.punchDuration);
    // Snappy punch curve: fast extension peaking at ~38%, smooth retraction back to guard
    const strike = t < 0.36 ? Math.sin((t / 0.36) * (Math.PI / 2)) : Math.cos(((t - 0.36) / 0.64) * (Math.PI / 2));
    const isLeft = rig.punchHand === 'left';
    const isHook = rig.punchCombo === 2;
    const twistSign = isLeft ? -1 : 1;

    // Power waist torque + forward lean into the punch
    rig.waistPivot.rotation.set(0, twistSign * strike * (isHook ? 0.56 : 0.42), 0);
    rig.bodyPivot.rotation.x += -strike * (isHook ? 0.14 : 0.1);

    const strikeArm = isLeft ? rig.leftArmPivot : rig.rightArmPivot;
    const strikeElbow = isLeft ? rig.leftElbowPivot : rig.rightElbowPivot;
    const guardArm = isLeft ? rig.rightArmPivot : rig.leftArmPivot;
    const guardElbow = isLeft ? rig.rightElbowPivot : rig.leftElbowPivot;

    if (isHook) {
      // Sweeping wide heavy hook
      strikeArm.rotation.set(
        Math.PI * 0.46,
        twistSign * (0.45 - strike * 0.92),
        twistSign * (0.38 - strike * 0.28),
      );
      strikeElbow.rotation.set(0.75 + (1 - strike) * 0.35, 0, twistSign * -0.2);
    } else {
      // Crisp straight jab / cross snapping out toward target
      strikeArm.rotation.set(Math.PI * 0.15 + strike * Math.PI * 0.42, -twistSign * strike * 0.16, twistSign * 0.08);
      strikeElbow.rotation.set((1 - strike) * 1.1 + 0.06, 0, 0);
    }
    // Opposite hand tucked up protecting chin in classic fighting guard
    guardArm.rotation.set(Math.PI * 0.34, -twistSign * 0.28, -twistSign * 0.16);
    guardElbow.rotation.set(1.18, 0, 0);
    rig.weaponMount.rotation.set(-0.35, 0, 0);
    rig.weaponMount.position.set(0, -0.265, -0.02);
  } else if (isAiming) {
    rig.rightArmPivot.rotation.set(Math.PI * 0.48, 0, 0);
    rig.rightElbowPivot.rotation.set(0.04, 0, 0);
    rig.leftArmPivot.rotation.set(Math.PI * 0.42, 0.38, 0.22);
    rig.leftElbowPivot.rotation.set(0.32, 0, 0);
    // Counter-rotate weapon mount so the barrel points dead-level forward along -Z instead of up!
    const totalArmX = rig.rightArmPivot.rotation.x + rig.rightElbowPivot.rotation.x;
    rig.weaponMount.rotation.set(-totalArmX, 0, 0);
    rig.weaponRecoilZ = THREE.MathUtils.damp(rig.weaponRecoilZ, 0, 18, dt);
    rig.weaponMount.position.set(0, -0.265, -0.02 + rig.weaponRecoilZ);
  } else if (isFleeing) {
    rig.leftArmPivot.rotation.set(2.3 + Math.sin(walkPhase * 1.4) * 0.35, 0, -0.3);
    rig.leftElbowPivot.rotation.set(0.65, 0, 0);
    rig.rightArmPivot.rotation.set(2.3 - Math.sin(walkPhase * 1.4) * 0.35, 0, 0.3);
    rig.rightElbowPivot.rotation.set(0.65, 0, 0);
    rig.weaponMount.rotation.set(-0.35, 0, 0);
    rig.weaponMount.position.set(0, -0.265, -0.02);
  } else if (isTalking && moveAmp < 0.25) {
    if (greetingAnim === 'wave') {
      rig.rightArmPivot.rotation.set(1.65, 0.15, 0.28 + Math.sin(talkPhase * 6.5) * 0.2);
      rig.rightElbowPivot.rotation.set(0.55 + Math.sin(talkPhase * 6.5) * 0.16, 0, 0);
      rig.leftArmPivot.rotation.set(0.18, 0, -0.1);
      rig.leftElbowPivot.rotation.set(0.22, 0, 0);
    } else {
      rig.rightArmPivot.rotation.set(0.32 + Math.sin(talkPhase * 3.8) * 0.12, 0.1, 0.1);
      rig.rightElbowPivot.rotation.set(0.58 + Math.cos(talkPhase * 3.8) * 0.14, 0, 0);
      rig.leftArmPivot.rotation.set(0.24 + Math.cos(talkPhase * 3.2) * 0.1, -0.08, -0.08);
      rig.leftElbowPivot.rotation.set(0.45, 0, 0);
    }
    rig.weaponMount.rotation.set(-0.25, 0, 0);
    rig.weaponMount.position.set(0, -0.265, -0.02);
  } else {
    const armSwing = 0.62 + sprintFactor * 0.26;
    rig.leftArmPivot.rotation.set(-swing * armSwing, 0, -0.05);
    rig.rightArmPivot.rotation.set(swing * armSwing, 0, 0.05);
    const elbowBase = 0.14 + moveAmp * (0.28 + sprintFactor * 0.65);
    rig.leftElbowPivot.rotation.set(elbowBase + Math.max(0, -swing) * 0.25, 0, 0);
    rig.rightElbowPivot.rotation.set(elbowBase + Math.max(0, swing) * 0.25, 0, 0);
    // Low-ready natural firearm carry angle (barrel angled slightly down-forward)
    const armX = rig.rightArmPivot.rotation.x + rig.rightElbowPivot.rotation.x;
    rig.weaponMount.rotation.set(-0.42 - armX * 0.55, 0, 0);
    rig.weaponRecoilZ = THREE.MathUtils.damp(rig.weaponRecoilZ, 0, 18, dt);
    rig.weaponMount.position.set(0, -0.265, -0.02 + rig.weaponRecoilZ);
  }
}

/**
 * Photorealistic urban architectural tower & storefront with real-world travertine/glass facade,
 * recessed street-level glazing, architectural parapet, rooftop HVAC equipment, and backlit fascia signage.
 */
export function createBuildingGroup(
  def: BuildingDef,
  textures: ProceduralTexturePack,
  castShadows: boolean,
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(def.x, 0, def.z);

  const isGlass = def.style === 'glass_tower';
  const facadeTexFrontBack = createBuildingFacadeTexture(
    textures.buildingFacadeBase,
    def.width,
    def.height,
  );
  const facadeTexSides = createBuildingFacadeTexture(
    textures.buildingFacadeBase,
    def.depth,
    def.height,
  );

  // Subtle realistic architectural tone tint (white/limestone vs cool steel curtain-wall)
  const tintHex = isGlass ? 0xc2d5e5 : def.style === 'storefront' ? 0xf2ece4 : 0xfaf7f2;

  const makeFacadeMat = (map: THREE.Texture) =>
    new THREE.MeshStandardMaterial({
      color: tintHex,
      map,
      roughness: isGlass ? 0.24 : 0.46,
      metalness: isGlass ? 0.55 : 0.22,
    });

  const roofConcreteMat = new THREE.MeshStandardMaterial({
    color: 0x646870,
    roughness: 0.88,
    metalness: 0.05,
  });

  const podiumStoneMat = new THREE.MeshStandardMaterial({
    color: 0x3b3f47,
    roughness: 0.72,
    metalness: 0.16,
  });

  const corniceMat = new THREE.MeshStandardMaterial({
    color: 0xd8d1c7,
    roughness: 0.62,
    metalness: 0.12,
  });

  // 1. Ground-floor Architectural Podium with Realistic Glazed Retail Storefronts
  const podiumH = Math.min(4.4, def.height * 0.34);
  const podium = new THREE.Mesh(
    new THREE.BoxGeometry(def.width + 0.36, podiumH, def.depth + 0.36),
    podiumStoneMat,
  );
  podium.position.y = podiumH * 0.5;
  podium.receiveShadow = true;
  group.add(podium);

  // World-scaled glazed retail storefront wrap (warm recessed interiors + mullions + glass reflection)
  const sfMatEW = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: textures.storefrontMap,
    roughness: 0.18,
    metalness: 0.32,
    clearcoat: 0.85,
    clearcoatRoughness: 0.12,
  });
  const lobbyGlass = new THREE.Mesh(
    new THREE.BoxGeometry(def.width + 0.44, podiumH * 0.84, def.depth - 0.9),
    sfMatEW,
  );
  lobbyGlass.position.y = podiumH * 0.46;
  const lobbyGlassEW = new THREE.Mesh(
    new THREE.BoxGeometry(def.width - 0.9, podiumH * 0.84, def.depth + 0.44),
    sfMatEW,
  );
  lobbyGlassEW.position.y = podiumH * 0.46;
  group.add(lobbyGlass, lobbyGlassEW);

  // Architectural canopy lip above ground floor
  const canopy = new THREE.Mesh(
    new THREE.BoxGeometry(def.width + 0.9, 0.34, def.depth + 0.9),
    corniceMat,
  );
  canopy.position.y = podiumH + 0.12;
  group.add(canopy);

  // 2. Main Architectural Tower Shaft (world-proportioned per-face UV maps!)
  const shaftH = def.height - podiumH;
  const matSides = makeFacadeMat(facadeTexSides);
  const matFrontBack = makeFacadeMat(facadeTexFrontBack);
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(def.width, shaftH, def.depth), [
    matSides,
    matSides,
    roofConcreteMat,
    roofConcreteMat,
    matFrontBack,
    matFrontBack,
  ]);
  shaft.position.y = podiumH + shaftH * 0.5;
  shaft.castShadow = castShadows;
  shaft.receiveShadow = true;
  group.add(shaft);

  // 3. Real-world Architectural Roof Parapet + Rooftop Mechanical Penthouse
  const parapet = new THREE.Mesh(
    new THREE.BoxGeometry(def.width + 0.42, 0.72, def.depth + 0.42),
    corniceMat,
  );
  parapet.position.y = def.height + 0.34;
  group.add(parapet);

  if (def.style === 'plaza_spire') {
    const tierTex = createBuildingFacadeTexture(textures.buildingFacadeBase, def.width * 0.66, 8);
    const tierMat = makeFacadeMat(tierTex);
    const tier2 = new THREE.Mesh(
      new THREE.BoxGeometry(def.width * 0.66, 8.2, def.depth * 0.66),
      [tierMat, tierMat, roofConcreteMat, roofConcreteMat, tierMat, tierMat],
    );
    tier2.position.y = def.height + 4.1;
    tier2.castShadow = castShadows;
    const crownCap = new THREE.Mesh(
      new THREE.BoxGeometry(def.width * 0.7, 0.55, def.depth * 0.7),
      corniceMat,
    );
    crownCap.position.y = def.height + 8.3;
    const spireNeedle = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.95, 13, 12), chromeMat);
    spireNeedle.position.y = def.height + 14.8;
    const aviationLight = new THREE.Mesh(
      new THREE.SphereGeometry(0.4, 10, 10),
      new THREE.MeshStandardMaterial({
        color: 0xff2b38,
        emissive: 0xff2233,
        emissiveIntensity: 3.0,
      }),
    );
    aviationLight.position.y = def.height + 21.4;
    group.add(tier2, crownCap, spireNeedle, aviationLight);
  } else {
    const hvac = new THREE.Mesh(
      new THREE.BoxGeometry(def.width * 0.38, 1.8, def.depth * 0.38),
      roofConcreteMat,
    );
    hvac.position.set(def.width * 0.1, def.height + 1.0, -def.depth * 0.08);
    const hvac2 = new THREE.Mesh(
      new THREE.BoxGeometry(2.2, 1.1, 1.8),
      new THREE.MeshStandardMaterial({ color: 0x8f969e, roughness: 0.55, metalness: 0.45 }),
    );
    hvac2.position.set(-def.width * 0.22, def.height + 0.7, def.depth * 0.16);
    group.add(hvac, hvac2);
  }

  // 4. Realistic Backlit Architectural Channel-Letter Storefront Signage
  if (def.neonSign) {
    const signTex = createStorefrontSignTexture(def.neonSign.text, def.neonSign.color);
    const signW = Math.min(def.width * 0.76, 8.4);
    const signH = 1.85;
    const signMesh = new THREE.Mesh(
      new THREE.BoxGeometry(signW, signH, 0.28),
      new THREE.MeshStandardMaterial({
        map: signTex,
        emissiveMap: signTex,
        emissive: 0xffffff,
        emissiveIntensity: 0.65,
        roughness: 0.3,
        metalness: 0.3,
      }),
    );
    const signY = podiumH + 1.35;
    if (def.neonSign.facing === 'south') {
      signMesh.position.set(0, signY, def.depth * 0.5 + 0.28);
    } else if (def.neonSign.facing === 'north') {
      signMesh.position.set(0, signY, -def.depth * 0.5 - 0.28);
      signMesh.rotation.y = Math.PI;
    } else if (def.neonSign.facing === 'east') {
      signMesh.position.set(def.width * 0.5 + 0.28, signY, 0);
      signMesh.rotation.y = Math.PI / 2;
    } else {
      signMesh.position.set(-def.width * 0.5 - 0.28, signY, 0);
      signMesh.rotation.y = -Math.PI / 2;
    }
    group.add(signMesh);
  }

  return group;
}

const coconutMat = new THREE.MeshStandardMaterial({ color: 0x543924, roughness: 0.88, metalness: 0.02 });

// Gracefully curved & V-creased feathered palm frond card geometry (base at origin, arches outward along +Z)
function createCurvedPalmFrondGeometry(): THREE.BufferGeometry {
  const geo = new THREE.PlaneGeometry(1.75, 3.8, 2, 6);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i); // -0.875 .. +0.875
    const y = pos.getY(i); // -1.9 (base) .. +1.9 (tip)
    const t = (y + 1.9) / 3.8; // 0 at base, 1 at tip
    const zOut = t * 3.8;
    // Parabolic tropical arch: rises near base, droops gracefully toward tip, subtle V-crease across leaf width
    const archY = Math.sin(t * Math.PI * 0.82) * 0.52 - t * t * 1.15 - Math.abs(x) * 0.18;
    pos.setXYZ(i, x, archY, zOut);
  }
  geo.computeVertexNormals();
  return geo;
}

const curvedFrondGeo = createCurvedPalmFrondGeometry();

const palmBarkMatCache = new Map<string, THREE.MeshStandardMaterial>();
const palmFrondMatCache = new Map<string, THREE.MeshStandardMaterial>();
const palmHeartGeo = new THREE.SphereGeometry(0.24, 8, 6);
const palmNutGeo = new THREE.SphereGeometry(0.14, 6, 6);

function getPalmBarkMat(barkMap?: THREE.Texture): THREE.MeshStandardMaterial {
  const key = barkMap ? barkMap.uuid : 'none';
  let mat = palmBarkMatCache.get(key);
  if (!mat) {
    mat = new THREE.MeshStandardMaterial({
      color: barkMap ? 0xffffff : 0x6f5c4a,
      map: barkMap || null,
      roughness: 0.92,
      metalness: 0.02,
    });
    palmBarkMatCache.set(key, mat);
  }
  return mat;
}

function getPalmFrondMat(frondMap?: THREE.Texture): THREE.MeshStandardMaterial {
  const key = frondMap ? frondMap.uuid : 'none';
  let mat = palmFrondMatCache.get(key);
  if (!mat) {
    mat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: frondMap || null,
      alphaTest: 0.36,
      side: THREE.DoubleSide,
      roughness: 0.72,
      metalness: 0.02,
    });
    palmFrondMatCache.set(key, mat);
  }
  return mat;
}

/**
 * Realistic curved coastal palm tree with ringed bark trunk, arched feathered alpha-cutout fronds, and crown coconuts.
 */
export function createPalmTreeGroup(
  heightScale = 1,
  barkMap?: THREE.Texture,
  frondMap?: THREE.Texture,
): THREE.Group {
  const g = new THREE.Group();
  const barkMat = getPalmBarkMat(barkMap);

  // Seamless continuous tapered curved trunk (CatmullRomCurve3 TubeGeometry with subtle natural ring taper!)
  const trunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.04, 0),
    new THREE.Vector3(-0.08 * heightScale, 2.2 * heightScale, 0.02),
    new THREE.Vector3(-0.28 * heightScale, 4.6 * heightScale, 0.04),
    new THREE.Vector3(-0.56 * heightScale, 6.95 * heightScale, 0.02),
  ]);
  const tubSegs = 14;
  const radSegs = 8;
  const trunkGeo = new THREE.TubeGeometry(trunkCurve, tubSegs, 1, radSegs, false);
  const posAttr = trunkGeo.attributes.position;
  const frames = trunkCurve.computeFrenetFrames(tubSegs, false);
  for (let i = 0; i <= tubSegs; i++) {
    const t = i / tubSegs;
    const center = trunkCurve.getPointAt(t);
    // Root flare at base tapering smoothly up toward slender upper palm neck
    const rootFlare = Math.pow(1 - t, 4) * 0.14;
    const ringMod = Math.sin(t * Math.PI * 18) * 0.012;
    const r = (0.28 - t * 0.145 + rootFlare + ringMod) * Math.max(0.85, Math.min(1.15, heightScale));
    for (let j = 0; j <= radSegs; j++) {
      const idx = i * (radSegs + 1) + j;
      const theta = (j / radSegs) * Math.PI * 2;
      const sin = Math.sin(theta);
      const cos = -Math.cos(theta);
      const N = frames.normals[i];
      const B = frames.binormals[i];
      posAttr.setXYZ(
        idx,
        center.x + r * (cos * N.x + sin * B.x),
        center.y + r * (cos * N.y + sin * B.y),
        center.z + r * (cos * N.z + sin * B.z),
      );
    }
  }
  trunkGeo.computeVertexNormals();
  const trunkMesh = new THREE.Mesh(trunkGeo, barkMat);
  g.add(trunkMesh);

  const crown = new THREE.Group();
  crown.position.set(-0.56 * heightScale, 6.92 * heightScale, 0.02);

  // Palm heart collar + coconut cluster
  const heart = new THREE.Mesh(palmHeartGeo, coconutMat);
  crown.add(heart);
  for (let c = 0; c < 4; c++) {
    const nut = new THREE.Mesh(palmNutGeo, coconutMat);
    const a = (c / 4) * Math.PI * 2;
    nut.position.set(Math.cos(a) * 0.2, -0.22, Math.sin(a) * 0.2);
    crown.add(nut);
  }

  const frondMat = getPalmFrondMat(frondMap);

  // 8 outer sweeping fronds + 5 upper sunlit crown fronds
  for (let i = 0; i < 8; i++) {
    const frond = new THREE.Mesh(curvedFrondGeo, frondMat);
    frond.rotation.y = (i / 8) * Math.PI * 2 + (i % 2) * 0.14;
    frond.rotation.x = -0.08 + (i % 3) * 0.09;
    frond.scale.setScalar(0.92 + (i % 2) * 0.14);
    crown.add(frond);
  }

  for (let i = 0; i < 5; i++) {
    const frond = new THREE.Mesh(curvedFrondGeo, frondMat);
    frond.rotation.y = (i / 5) * Math.PI * 2 + 0.35;
    frond.rotation.x = -0.52;
    frond.scale.setScalar(0.76);
    crown.add(frond);
  }

  g.add(crown);
  return g;
}

const poleMat = new THREE.MeshStandardMaterial({ color: 0x30353e, roughness: 0.42, metalness: 0.78 });
const lampBulbMat = new THREE.MeshStandardMaterial({
  color: 0xfff5e0,
  emissive: 0xffd79a,
  emissiveIntensity: 1.5,
  roughness: 0.18,
});
const lampBaseGeo = new THREE.CylinderGeometry(0.18, 0.24, 0.6, 8);
const lampPoleGeo = new THREE.CylinderGeometry(0.08, 0.12, 6.0, 8);
const lampArmGeo = new THREE.BoxGeometry(1.7, 0.09, 0.09);
const lampHousingGeo = new THREE.BoxGeometry(0.55, 0.14, 0.3);
const lampBulbGeo = new THREE.BoxGeometry(0.44, 0.08, 0.22);

export function createStreetLampGroup(): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(lampBaseGeo, poleMat);
  base.position.y = 0.3;
  const pole = new THREE.Mesh(lampPoleGeo, poleMat);
  pole.position.y = 3.2;
  const arm = new THREE.Mesh(lampArmGeo, poleMat);
  arm.position.set(0.8, 6.1, 0);
  const housing = new THREE.Mesh(lampHousingGeo, poleMat);
  housing.position.set(1.5, 6.08, 0);
  const bulb = new THREE.Mesh(lampBulbGeo, lampBulbMat);
  bulb.position.set(1.5, 5.99, 0);
  g.add(base, pole, arm, housing, bulb);
  return g;
}

export function createTrafficLightGantry(): TrafficLightRig {
  const group = new THREE.Group();

  const makeLensMat = (color: number) =>
    new THREE.MeshStandardMaterial({
      color: 0x1a1a1a,
      emissive: color,
      emissiveIntensity: 0.05,
      roughness: 0.18,
    });

  const nsRed = makeLensMat(0xff2b38);
  const nsYellow = makeLensMat(0xffc933);
  const nsGreen = makeLensMat(0x22e584);
  const ewRed = makeLensMat(0xff2b38);
  const ewYellow = makeLensMat(0xffc933);
  const ewGreen = makeLensMat(0x22e584);

  const buildPost = (
    px: number,
    pz: number,
    rotY: number,
    rMat: THREE.MeshStandardMaterial,
    yMat: THREE.MeshStandardMaterial,
    gMat: THREE.MeshStandardMaterial,
  ) => {
    const post = new THREE.Group();
    post.position.set(px, 0, pz);
    post.rotation.y = rotY;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 5.8, 10), poleMat);
    shaft.position.y = 2.9;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.12, 0.12), poleMat);
    arm.position.set(1.85, 5.55, 0);
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.16, 0.34), darkTrimMat);
    box.position.set(3.25, 5.2, 0);

    const lensGeo = new THREE.CircleGeometry(0.11, 12);
    const addLenses = (zSide: number, flipY: number) => {
      const rL = new THREE.Mesh(lensGeo, rMat);
      rL.position.set(3.25, 5.52, zSide);
      rL.rotation.y = flipY;
      const yL = new THREE.Mesh(lensGeo, yMat);
      yL.position.set(3.25, 5.2, zSide);
      yL.rotation.y = flipY;
      const gL = new THREE.Mesh(lensGeo, gMat);
      gL.position.set(3.25, 4.88, zSide);
      gL.rotation.y = flipY;
      post.add(rL, yL, gL);
    };
    addLenses(0.18, 0);
    addLenses(-0.18, Math.PI);

    post.add(shaft, arm, box);
    group.add(post);
  };

  buildPost(8.2, -8.2, Math.PI, nsRed, nsYellow, nsGreen);
  buildPost(-8.2, 8.2, 0, nsRed, nsYellow, nsGreen);
  buildPost(-8.2, -8.2, -Math.PI / 2, ewRed, ewYellow, ewGreen);
  buildPost(8.2, 8.2, Math.PI / 2, ewRed, ewYellow, ewGreen);

  return { group, nsRed, nsYellow, nsGreen, ewRed, ewYellow, ewGreen };
}
