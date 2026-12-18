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
  torso: THREE.Mesh;
  headGroup: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  leftLegPivot: THREE.Group;
  rightLegPivot: THREE.Group;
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

  // Police white center door/roof livery panels
  if (variant === 'police') {
    const whiteDoors = new THREE.Mesh(new THREE.BoxGeometry(width + 0.03, 0.5, 1.86), policeWhiteMat);
    whiteDoors.position.set(0, 0.66, 0.24);
    const whiteRoof = new THREE.Mesh(new THREE.BoxGeometry(width * 0.78, 0.12, 1.24), policeWhiteMat);
    whiteRoof.position.set(0, 1.4, 0.34);
    bodyGroup.add(whiteDoors, whiteRoof);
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

  const mirrorGeo = new THREE.BoxGeometry(0.18, 0.1, 0.14);
  const mL = new THREE.Mesh(mirrorGeo, paintMat);
  mL.position.set(-width * 0.52, 0.94, -0.45);
  const mR = new THREE.Mesh(mirrorGeo, paintMat);
  mR.position.set(width * 0.52, 0.94, -0.45);
  bodyGroup.add(mL, mR);

  // 4. Realistic LED Headlights & Tail Light Bar
  const hlGeo = new THREE.BoxGeometry(0.38, 0.12, 0.1);
  const hlL = new THREE.Mesh(hlGeo, headlightMat);
  hlL.position.set(-width * 0.34, 0.58, -length * 0.5 + 0.04);
  const hlR = new THREE.Mesh(hlGeo, headlightMat);
  hlR.position.set(width * 0.34, 0.58, -length * 0.5 + 0.04);
  bodyGroup.add(hlL, hlR);

  const tailBar = new THREE.Mesh(new THREE.BoxGeometry(width * 0.84, 0.12, 0.09), brakeLightMat);
  tailBar.position.set(0, 0.68, length * 0.5 + 0.01);
  bodyGroup.add(tailBar);

  // 5. Dual Chrome Exhaust Tips + Rear License Plate
  const exhaustGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.2, 10);
  exhaustGeo.rotateX(Math.PI / 2);
  const exL = new THREE.Mesh(exhaustGeo, chromeMat);
  exL.position.set(-0.52, 0.28, length * 0.5 + 0.08);
  const exR = new THREE.Mesh(exhaustGeo, chromeMat);
  exR.position.set(0.52, 0.28, length * 0.5 + 0.08);
  const plate = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 0.16, 0.03),
    new THREE.MeshStandardMaterial({ color: 0xf1f3f5, roughness: 0.4 }),
  );
  plate.position.set(0, 0.48, length * 0.5 + 0.02);
  bodyGroup.add(exL, exR, plate);

  // 6. Variant Signature Details
  let sirenRedMat: THREE.MeshStandardMaterial | undefined;
  let sirenBlueMat: THREE.MeshStandardMaterial | undefined;

  if (isSports) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(width * 0.9, 0.06, 0.28), darkTrimMat);
    wing.position.set(0, 1.06, 1.94);
    const strutGeo = new THREE.BoxGeometry(0.06, 0.22, 0.14);
    const sL = new THREE.Mesh(strutGeo, darkTrimMat);
    sL.position.set(-0.58, 0.94, 1.94);
    const sR = new THREE.Mesh(strutGeo, darkTrimMat);
    sR.position.set(0.58, 0.94, 1.94);
    bodyGroup.add(wing, sL, sR);
  } else if (isMuscle) {
    const scoop = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.13, 0.78), darkTrimMat);
    scoop.position.set(0, 0.94, -1.22);
    bodyGroup.add(scoop);
  } else if (variant === 'police') {
    const barBase = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.06, 0.22), darkTrimMat);
    barBase.position.set(0, 1.48, 0.26);
    sirenRedMat = new THREE.MeshStandardMaterial({
      color: 0xff2233,
      emissive: 0xff1122,
      emissiveIntensity: 2.2,
      roughness: 0.12,
    });
    sirenBlueMat = new THREE.MeshStandardMaterial({
      color: 0x2288ff,
      emissive: 0x1166ff,
      emissiveIntensity: 2.2,
      roughness: 0.12,
    });
    const redPod = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.2), sirenRedMat);
    redPod.position.set(-0.3, 1.55, 0.26);
    const bluePod = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.2), sirenBlueMat);
    bluePod.position.set(0.3, 1.55, 0.26);
    const pushBar = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.34, 0.12), darkTrimMat);
    pushBar.position.set(0, 0.54, -length * 0.5 - 0.1);
    bodyGroup.add(barBase, redPod, bluePod, pushBar);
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
  const gunMetal = new THREE.MeshStandardMaterial({ color: 0x20242c, roughness: 0.32, metalness: 0.85 });
  const gripMat = new THREE.MeshStandardMaterial({ color: 0x16171b, roughness: 0.85, metalness: 0.1 });

  if (id === 'sidearm') {
    const slide = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.075, 0.25), gunMetal);
    slide.position.set(0, 0.02, -0.12);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.13, 0.075), gripMat);
    grip.position.set(0, -0.05, -0.02);
    grip.rotation.x = 0.22;
    g.add(slide, grip);
  } else if (id === 'smg') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.1, 0.36), gunMetal);
    body.position.set(0, 0.02, -0.16);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.2, 0.065), gripMat);
    mag.position.set(0, -0.11, -0.18);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.16, 10), gunMetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.02, -0.39);
    g.add(body, mag, barrel);
  } else {
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.11, 0.54), gunMetal);
    receiver.position.set(0, 0.02, -0.22);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.28, 10), gunMetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.03, -0.59);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.1, 0.22), gripMat);
    stock.position.set(0, 0.0, 0.14);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.2, 0.075), gripMat);
    mag.position.set(0, -0.11, -0.24);
    g.add(receiver, barrel, stock, mag);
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

// Shared organic humanoid geometries for smooth real-world silhouettes
const headGeo = new THREE.SphereGeometry(0.145, 16, 14);
const neckGeo = new THREE.CylinderGeometry(0.055, 0.062, 0.1, 10);
const upperTorsoGeo = new THREE.CylinderGeometry(0.22, 0.175, 0.58, 14);
upperTorsoGeo.scale(1.12, 1, 0.66);
const pelvisGeo = new THREE.SphereGeometry(0.175, 12, 10);
pelvisGeo.scale(1.15, 0.72, 0.74);
const armCapsuleGeo = new THREE.CapsuleGeometry(0.068, 0.42, 6, 10);
const handGeo = new THREE.SphereGeometry(0.06, 10, 8);
const legCapsuleGeo = new THREE.CapsuleGeometry(0.086, 0.56, 6, 10);
const shoeGeo = new THREE.CapsuleGeometry(0.065, 0.14, 5, 8);
shoeGeo.rotateX(Math.PI / 2);

/**
 * Realistic organic-proportioned articulated humanoid (Player, Civilian, Officer, SWAT).
 * Smooth sculpted torso, tapered shoulders, rounded head/hair, tailored limbs, and ragdoll physics.
 */
export function createHumanoidRig(
  role: 'player' | 'civilian' | 'officer' | 'swat',
  palette: HumanoidPalette,
  contactShadowTex: THREE.Texture,
  castShadows: boolean,
): HumanoidRig {
  const group = new THREE.Group();
  const bodyPivot = new THREE.Group();
  bodyPivot.position.set(0, 0.92, 0);
  group.add(bodyPivot);

  const jacketMat = new THREE.MeshStandardMaterial({ color: palette.jacket, roughness: 0.84, metalness: 0.03 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: palette.pants, roughness: 0.88, metalness: 0.02 });
  const skinMat = new THREE.MeshStandardMaterial({ color: palette.skin, roughness: 0.58, metalness: 0.02 });
  const hairMat = new THREE.MeshStandardMaterial({ color: palette.hair, roughness: 0.75, metalness: 0.08 });
  const accentMat = new THREE.MeshStandardMaterial({ color: palette.accent, roughness: 0.45, metalness: 0.35 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x1c1f24, roughness: 0.72, metalness: 0.08 });

  // 1. Sculpted Pelvis & Tapered Torso
  const pelvis = new THREE.Mesh(pelvisGeo, pantsMat);
  pelvis.position.set(0, 0.02, 0);
  bodyPivot.add(pelvis);

  const torso = new THREE.Mesh(upperTorsoGeo, jacketMat);
  torso.position.set(0, 0.33, 0);
  torso.castShadow = castShadows;
  torso.receiveShadow = true;
  bodyPivot.add(torso);

  // Subtle shoulder caps for realistic athletic anatomy
  const shoulderGeo = new THREE.SphereGeometry(0.095, 10, 10);
  const shL = new THREE.Mesh(shoulderGeo, jacketMat);
  shL.position.set(-0.23, 0.55, 0);
  const shR = new THREE.Mesh(shoulderGeo, jacketMat);
  shR.position.set(0.23, 0.55, 0);
  bodyPivot.add(shL, shR);

  // Belt & Role Gear
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.185, 0.06, 14), shoeMat);
  belt.scale.set(1.13, 1, 0.7);
  belt.position.set(0, 0.05, 0);
  bodyPivot.add(belt);

  if (role === 'swat') {
    const vest = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.21, 0.46, 12), accentMat);
    vest.scale.set(1.12, 1, 0.75);
    vest.position.set(0, 0.35, 0);
    bodyPivot.add(vest);
  } else if (role === 'officer') {
    const badge = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.02, 8), accentMat);
    badge.rotation.x = Math.PI / 2;
    badge.position.set(0.1, 0.44, -0.145);
    bodyPivot.add(badge);
  } else if (role === 'player') {
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.07, 12), jacketMat);
    collar.position.set(0, 0.62, 0);
    const shirtFront = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.46, 0.03), accentMat);
    shirtFront.position.set(0, 0.34, -0.135);
    bodyPivot.add(collar, shirtFront);
  }

  // 2. Organic Neck, Head & Hair / Cap / Tactical Helmet
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.76, 0);
  const neck = new THREE.Mesh(neckGeo, skinMat);
  neck.position.set(0, -0.11, 0);
  const head = new THREE.Mesh(headGeo, skinMat);
  head.scale.set(0.92, 1.08, 0.98);
  head.castShadow = castShadows;
  headGroup.add(neck, head);

  if (role === 'officer') {
    const capCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.15, 0.09, 14), jacketMat);
    capCrown.position.set(0, 0.11, 0);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.16, 0.02, 12, 1, false, -0.9, 1.8), shoeMat);
    brim.position.set(0, 0.07, -0.06);
    headGroup.add(capCrown, brim);
  } else if (role === 'swat') {
    const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.165, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), hairMat);
    helmet.position.set(0, 0.03, 0);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.075, 0.06), autoGlassMat);
    visor.position.set(0, 0.02, -0.14);
    headGroup.add(helmet, visor);
  } else {
    const hairCap = new THREE.Mesh(
      new THREE.SphereGeometry(0.154, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58),
      hairMat,
    );
    hairCap.position.set(0, 0.025, 0.015);
    hairCap.rotation.x = -0.18;
    headGroup.add(hairCap);
    if (role === 'player') {
      const shades = new THREE.Mesh(new THREE.BoxGeometry(0.21, 0.05, 0.04), autoGlassMat);
      shades.position.set(0, 0.02, -0.135);
      headGroup.add(shades);
    }
  }
  bodyPivot.add(headGroup);

  // 3. Articulated Smooth Arms & Hands
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.26, 0.54, 0);
  const leftArm = new THREE.Mesh(armCapsuleGeo, jacketMat);
  leftArm.position.set(0, -0.24, 0);
  const leftHand = new THREE.Mesh(handGeo, skinMat);
  leftHand.position.set(0, -0.52, 0);
  leftArmPivot.add(leftArm, leftHand);
  bodyPivot.add(leftArmPivot);

  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.26, 0.54, 0);
  const rightArm = new THREE.Mesh(armCapsuleGeo, jacketMat);
  rightArm.position.set(0, -0.24, 0);
  const rightHand = new THREE.Mesh(handGeo, skinMat);
  rightHand.position.set(0, -0.52, 0);
  rightArmPivot.add(rightArm, rightHand);
  bodyPivot.add(rightArmPivot);

  const weaponMount = new THREE.Group();
  weaponMount.position.set(0, -0.52, -0.05);
  rightArmPivot.add(weaponMount);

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

  // 4. Articulated Smooth Legs & Footwear
  const leftLegPivot = new THREE.Group();
  leftLegPivot.position.set(-0.11, -0.02, 0);
  const leftLeg = new THREE.Mesh(legCapsuleGeo, pantsMat);
  leftLeg.position.set(0, -0.38, 0);
  const leftShoe = new THREE.Mesh(shoeGeo, shoeMat);
  leftShoe.position.set(0, -0.82, -0.045);
  leftLegPivot.add(leftLeg, leftShoe);
  bodyPivot.add(leftLegPivot);

  const rightLegPivot = new THREE.Group();
  rightLegPivot.position.set(0.11, -0.02, 0);
  const rightLeg = new THREE.Mesh(legCapsuleGeo, pantsMat);
  rightLeg.position.set(0, -0.38, 0);
  const rightShoe = new THREE.Mesh(shoeGeo, shoeMat);
  rightShoe.position.set(0, -0.82, -0.045);
  rightLegPivot.add(rightLeg, rightShoe);
  bodyPivot.add(rightLegPivot);

  // 5. Soft Contact Shadow
  const shadowDisc = new THREE.Mesh(
    new THREE.CircleGeometry(0.56, 18),
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.68,
    }),
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.02;
  group.add(shadowDisc);

  // 6. Simplified Raycast Hit Proxy
  const hitProxy = new THREE.Mesh(
    new THREE.BoxGeometry(0.82, 1.88, 0.68),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  hitProxy.position.set(0, 0.94, 0);
  group.add(hitProxy);

  return {
    group,
    bodyPivot,
    torso,
    headGroup,
    leftArmPivot,
    rightArmPivot,
    leftLegPivot,
    rightLegPivot,
    weaponMeshes,
    muzzleFlashMesh,
    telegraphLaserMesh,
    bodyMaterials: [jacketMat, pantsMat, skinMat],
    hitProxy,
    ragdollVelY: 0,
    ragdollPitch: 0,
    ragdollRoll: 0,
    ragdollPitchVel: 0,
    ragdollRollVel: 0,
    ragdollTimer: 0,
  };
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
    rig.leftArmPivot.rotation.set(-1.1, 0, -0.8);
    rig.rightArmPivot.rotation.set(-0.9, 0, 0.9);
    rig.leftLegPivot.rotation.set(0.35, 0, -0.25);
    rig.rightLegPivot.rotation.set(-0.2, 0, 0.3);
    if (rig.telegraphLaserMesh) rig.telegraphLaserMesh.visible = false;
    rig.muzzleFlashMesh.visible = false;
    return;
  }

  rig.bodyPivot.rotation.set(0, 0, 0);
  const moveAmp = Math.min(1, speed / 5.5);
  const swing = Math.sin(walkPhase) * moveAmp;
  const bob = Math.abs(Math.cos(walkPhase)) * 0.05 * moveAmp;
  rig.bodyPivot.position.y = 0.92 + bob;

  rig.leftLegPivot.rotation.set(swing * 0.75, 0, 0);
  rig.rightLegPivot.rotation.set(-swing * 0.75, 0, 0);

  if (isAiming) {
    rig.rightArmPivot.rotation.set(Math.PI * 0.48, 0, 0);
    rig.leftArmPivot.rotation.set(Math.PI * 0.42, 0.35, 0.2);
  } else if (isFleeing) {
    rig.leftArmPivot.rotation.set(2.3 + Math.sin(walkPhase * 1.4) * 0.35, 0, -0.3);
    rig.rightArmPivot.rotation.set(2.3 - Math.sin(walkPhase * 1.4) * 0.35, 0, 0.3);
  } else {
    rig.leftArmPivot.rotation.set(-swing * 0.62, 0, 0);
    rig.rightArmPivot.rotation.set(swing * 0.62, 0, 0);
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

/**
 * Realistic curved coastal palm tree with ringed bark trunk, arched feathered alpha-cutout fronds, and crown coconuts.
 */
export function createPalmTreeGroup(
  heightScale = 1,
  barkMap?: THREE.Texture,
  frondMap?: THREE.Texture,
): THREE.Group {
  const g = new THREE.Group();
  const barkMat = new THREE.MeshStandardMaterial({
    color: barkMap ? 0xffffff : 0x6f5c4a,
    map: barkMap || null,
    roughness: 0.92,
    metalness: 0.02,
  });

  // 3-segment gently sweeping organic trunk
  const seg1 = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.31, 2.5 * heightScale, 10), barkMat);
  seg1.position.set(0, 1.25 * heightScale, 0);
  seg1.rotation.z = 0.05;
  const seg2 = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.22, 2.5 * heightScale, 10), barkMat);
  seg2.position.set(-0.15, 3.65 * heightScale, 0);
  seg2.rotation.z = 0.1;
  const seg3 = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.17, 2.2 * heightScale, 10), barkMat);
  seg3.position.set(-0.38, 5.85 * heightScale, 0);
  seg3.rotation.z = 0.14;
  g.add(seg1, seg2, seg3);

  const crown = new THREE.Group();
  crown.position.set(-0.54, 6.9 * heightScale, 0);

  // Palm heart collar + coconut cluster
  const heart = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 8), coconutMat);
  crown.add(heart);
  const nutGeo = new THREE.SphereGeometry(0.14, 7, 7);
  for (let c = 0; c < 4; c++) {
    const nut = new THREE.Mesh(nutGeo, coconutMat);
    const a = (c / 4) * Math.PI * 2;
    nut.position.set(Math.cos(a) * 0.2, -0.22, Math.sin(a) * 0.2);
    crown.add(nut);
  }

  const frondMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: frondMap || null,
    alphaTest: 0.36,
    side: THREE.DoubleSide,
    roughness: 0.72,
    metalness: 0.02,
  });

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

export function createStreetLampGroup(): THREE.Group {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.6, 10), poleMat);
  base.position.y = 0.3;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 6.0, 10), poleMat);
  pole.position.y = 3.2;
  const arm = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.09, 0.09), poleMat);
  arm.position.set(0.8, 6.1, 0);
  const housing = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.14, 0.3), poleMat);
  housing.position.set(1.5, 6.08, 0);
  const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.08, 0.22), lampBulbMat);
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
