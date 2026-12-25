import * as THREE from 'three';
import {
  AIRPORT_BOUNDARY_SEGMENTS,
  AIRPORT_FENCE_NORTH_Z,
  AIRPORT_FENCE_SOUTH_Z,
  AIRPORT_GATE_RANGES,
  AIRPORT_PARKING_BAYS,
  AIRPORT_RUNWAY_HALF_W,
  AIRPORT_RUNWAY_MAX_X,
  AIRPORT_RUNWAY_MIN_X,
  AIRPORT_RUNWAY_Z,
  AIRPORT_TAXIWAY_Z,
  AIRPORT_TERMINAL_POS,
  AIRPORT_TOWER_POS,
  DIGHA_AIIMS_BENT_ZS,
  DIGHA_AIIMS_ELEVATED_HALF_W,
  DIGHA_AIIMS_ELEVATED_RAMP_N_START_Z,
  DIGHA_AIIMS_ELEVATED_RAMP_S_END_Z,
  DIGHA_AIIMS_ELEVATED_X,
  DIGHA_AIIMS_ELEVATED_Y,
  DIGHA_AIIMS_ELEVATED_Z_MAX,
  DIGHA_AIIMS_ELEVATED_Z_MIN,
  getElevatedRoadY,
  EXPRESSWAY_HALF_WIDTH,
  EXPRESSWAY_MEDIANS,
  EXPRESSWAY_TUNNEL_EAST_END_X,
  EXPRESSWAY_TUNNEL_EAST_PORTAL_X,
  EXPRESSWAY_TUNNEL_HALF_W,
  EXPRESSWAY_TUNNEL_HEIGHT,
  EXPRESSWAY_TUNNEL_NORTH_Z,
  EXPRESSWAY_TUNNEL_SOUTH_PORTAL_X,
  EXPRESSWAY_TUNNEL_SOUTH_Z,
  EXPRESSWAY_TUNNEL_WEST_END_X,
  EXPRESSWAY_TUNNEL_WEST_PORTAL_X,
  EXPRESSWAY_Z,
  GANDHI_MAIDAN_POS,
  JAGDEO_PATH_POS,
  MARINA_LAKE_CENTER,
  MARINA_LAKE_RX,
  MARINA_LAKE_RZ,
  OCEAN_START_Z,
  OUTER_BYPASS_XS,
  RIVER_END_Z,
  MARKET_CENTER,
  MARKET_FEST_POLES_XS,
  MARKET_HALF_D,
  MARKET_HALF_W,
  MARKET_STALLS,
  NORTH_RING_Z,
  OUTER_ROAD_COORDS,
  RAIL_CROSSING_XS,
  RAILWAY_BOUNDARY_SEGMENTS,
  RAILWAY_OHE_MAST_XS,
  RAILWAY_Z,
  ROAD_HALF_WIDTH,
  ROUNDABOUT_INNER_R,
  ROUNDABOUT_OUTER_R,
  SOUTH_BANK_ROAD_Z,
  STATION_BOUNDARY_SEGMENTS,
  STATION_PLATFORM_HALF_W,
  STATION_X,
  type FenceSegment,
} from '../cityLayout';
import { MARKET_CHARACTERS } from '../characters';
import type { MarketStallDef } from '../worldSystems';
import { createHumanoidRig, type HumanoidRig } from './models';
import type { ProceduralTexturePack } from './textures';

export interface CrossingGateRig {
  x: number;
  armLeft: THREE.Object3D;
  armRight: THREE.Object3D;
  bulbMat: THREE.MeshStandardMaterial;
}

export interface AircraftRig {
  group: THREE.Group;
  bodyPivot: THREE.Group;
  gearGroup: THREE.Group;
  strobeMat: THREE.MeshBasicMaterial;
  turbineRotors: THREE.Object3D[];
  wingGroupL: THREE.Group;
  wingGroupR: THREE.Group;
  doorMesh: THREE.Object3D;
  landingLightMat: THREE.MeshBasicMaterial;
}

export interface RiverBoatRig {
  group: THREE.Group;
  radar: THREE.Object3D;
  propeller: THREE.Object3D;
  wake: THREE.Mesh;
}

export interface WorldLandmarkArtifacts {
  trainGroup: THREE.Group;
  trainHeadlight: THREE.MeshBasicMaterial;
  crossingGates: CrossingGateRig[];
  aircraftRigs: AircraftRig[];
  riverBoatGroups: THREE.Group[];
  riverBoatRigs: RiverBoatRig[];
  radarDish: THREE.Object3D;
  atcBeaconMat: THREE.MeshBasicMaterial;
  runwayEdgeMats: THREE.MeshBasicMaterial[];
  marketVendors: THREE.Object3D[];
  marketVendorRigs: HumanoidRig[];
  fountainSpray: THREE.Object3D;
  windsockCone?: THREE.Object3D;
  tunnelFanRotors: THREE.Object3D[];
}

function makeWarningStripeTexture(colorA: string, colorB: string): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 64;
  const ctx = cv.getContext('2d')!;
  ctx.fillStyle = colorA;
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = colorB;
  for (let x = -64; x < 320; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 64);
    ctx.lineTo(x + 32, 64);
    ctx.lineTo(x + 64, 0);
    ctx.lineTo(x + 32, 0);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

function makeTunnelAsphaltTexture(): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 512;
  const ctx = cv.getContext('2d')!;
  // Rich dark charcoal highway tarmac
  ctx.fillStyle = '#20252d';
  ctx.fillRect(0, 0, 512, 512);
  // Subtle darker polished wheel tracks across lanes
  for (const trackX of [88, 152, 360, 424]) {
    const g = ctx.createLinearGradient(trackX - 28, 0, trackX + 28, 0);
    g.addColorStop(0, 'rgba(10,13,18,0)');
    g.addColorStop(0.5, 'rgba(10,13,18,0.45)');
    g.addColorStop(1, 'rgba(10,13,18,0)');
    ctx.fillStyle = g;
    ctx.fillRect(trackX - 28, 0, 56, 512);
  }
  // Fine mineral aggregate speckle (deterministic)
  for (let i = 0; i < 6500; i++) {
    const px = (i * 97 + (i >> 3) * 19) % 512;
    const py = (i * 151 + ((i * 29) % 512)) % 512;
    const shade = 24 + (i % 46);
    ctx.fillStyle = `rgb(${shade},${shade + 2},${shade + 6})`;
    ctx.fillRect(px, py, i % 3 === 0 ? 2 : 1, i % 4 === 0 ? 2 : 1);
  }
  // Faint expansion tar seams
  ctx.fillStyle = 'rgba(8,10,14,0.48)';
  ctx.fillRect(0, 254, 512, 3);
  ctx.fillRect(255, 0, 2, 512);

  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeTunnelWallTexture(): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = 512;
  cv.height = 256;
  const ctx = cv.getContext('2d')!;
  // Architectural precast concrete wall panels
  ctx.fillStyle = '#3b495c';
  ctx.fillRect(0, 0, 512, 256);
  for (let px = 0; px < 512; px += 128) {
    ctx.fillStyle = (px / 128) % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.045)';
    ctx.fillRect(px, 0, 128, 256);
    ctx.fillStyle = 'rgba(15,23,42,0.45)';
    ctx.fillRect(px, 0, 3, 256);
  }
  // Mid-wall silver reflective safety band
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(0, 120, 512, 16);
  ctx.fillStyle = '#64748b';
  ctx.fillRect(0, 114, 512, 6);
  ctx.fillRect(0, 136, 512, 6);
  // Dark splash plinth & upper shadow cornice
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 198, 512, 58);
  ctx.fillRect(0, 0, 512, 24);

  const tex = new THREE.CanvasTexture(cv);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeRunwayNumberTexture(label: string): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 256;
  const ctx = cv.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);
  ctx.fillStyle = 'rgba(248, 250, 252, 0.92)';
  ctx.font = '900 156px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 128, 134);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function buildBoundarySign(
  title: string,
  subtitle: string,
  bg: string,
  border: string,
  x: number,
  y: number,
  z: number,
  rotY: number,
  postH = 2.6,
): THREE.Group {
  const g = new THREE.Group();
  const postMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, metalness: 0.65 });
  const tex = makeBannerTexture(bg, border, '#facc15', title, subtitle, 512, 160);
  const faceMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.36 });
  const backMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.6 });
  const board = new THREE.Mesh(
    new THREE.BoxGeometry(3.8, 1.25, 0.14),
    [backMat, backMat, backMat, backMat, faceMat, faceMat],
  );
  board.position.y = postH;
  const pL = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, postH, 6), postMat);
  pL.position.set(-1.35, postH * 0.5, 0);
  const pR = pL.clone();
  pR.position.x = 1.35;
  g.add(pL, pR, board);
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  return g;
}

function buildFenceGeometry(
  root: THREE.Group,
  segments: FenceSegment[],
  opts: {
    baseY: number;
    wallHeight: number;
    totalHeight: number;
    stripeTex?: THREE.CanvasTexture;
    wallColor: number;
    railColor: number;
    postColor: number;
    postSpacing: number;
    thickness?: number;
    capColor?: number;
  },
): void {
  const thickness = opts.thickness ?? 0.55;
  const wallMat = new THREE.MeshStandardMaterial({ color: opts.wallColor, roughness: 0.82 });
  const railMat = new THREE.MeshStandardMaterial({ color: opts.railColor, roughness: 0.42, metalness: 0.65 });
  const postMat = new THREE.MeshStandardMaterial({ color: opts.postColor, roughness: 0.46, metalness: 0.6 });
  const capMat = opts.capColor ? new THREE.MeshStandardMaterial({ color: opts.capColor, roughness: 0.5 }) : null;
  const meshMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.6,
    metalness: 0.5,
    transparent: true,
    opacity: 0.42,
    side: THREE.DoubleSide,
  });

  const stripeWallMatCache = new Map<number, THREE.MeshStandardMaterial>();

  for (const seg of segments) {
    const isHoriz = Math.abs(seg.z2 - seg.z1) < 0.01;
    const len = isHoriz ? Math.abs(seg.x2 - seg.x1) : Math.abs(seg.z2 - seg.z1);
    if (len < 0.5) continue;
    const cx = (seg.x1 + seg.x2) * 0.5;
    const cz = (seg.z1 + seg.z2) * 0.5;

    // Concrete curb / low masonry wall
    let wallMatUse = wallMat;
    if (opts.stripeTex) {
      const reps = Math.max(1, Math.round(len / 8));
      let cached = stripeWallMatCache.get(reps);
      if (!cached) {
        const t = new THREE.CanvasTexture(opts.stripeTex.image as HTMLCanvasElement);
        t.colorSpace = THREE.SRGBColorSpace;
        t.wrapS = THREE.RepeatWrapping;
        t.wrapT = THREE.ClampToEdgeWrapping;
        t.repeat.set(reps, 1);
        t.needsUpdate = true;
        cached = new THREE.MeshStandardMaterial({ map: t, roughness: 0.72 });
        stripeWallMatCache.set(reps, cached);
      }
      wallMatUse = cached;
    }
    const baseWall = new THREE.Mesh(
      new THREE.BoxGeometry(isHoriz ? len : thickness, opts.wallHeight, isHoriz ? thickness : len),
      wallMatUse,
    );
    baseWall.position.set(cx, opts.baseY + opts.wallHeight * 0.5, cz);
    baseWall.receiveShadow = true;
    root.add(baseWall);

    // Semi-transparent chain-link / steel fence panel above curb
    const fenceH = opts.totalHeight - opts.wallHeight;
    if (fenceH > 0.15) {
      const panel = new THREE.Mesh(
        new THREE.BoxGeometry(isHoriz ? len : 0.08, fenceH, isHoriz ? 0.08 : len),
        meshMat,
      );
      panel.position.set(cx, opts.baseY + opts.wallHeight + fenceH * 0.5, cz);
      root.add(panel);

      // Top & middle horizontal rails
      for (const frac of [0.5, 1.0]) {
        const rail = new THREE.Mesh(
          new THREE.BoxGeometry(isHoriz ? len : 0.12, 0.12, isHoriz ? 0.12 : len),
          railMat,
        );
        rail.position.set(cx, opts.baseY + opts.wallHeight + fenceH * frac, cz);
        root.add(rail);
      }
    }

    // Regular steel or masonry vertical posts
    const postCount = Math.max(2, Math.round(len / opts.postSpacing) + 1);
    for (let i = 0; i < postCount; i++) {
      const t = i / (postCount - 1);
      const px = seg.x1 + (seg.x2 - seg.x1) * t;
      const pz = seg.z1 + (seg.z2 - seg.z1) * t;
      const postW = opts.capColor ? 0.62 : 0.2;
      const post = new THREE.Mesh(
        new THREE.BoxGeometry(postW, opts.totalHeight + 0.18, postW),
        postMat,
      );
      post.position.set(px, opts.baseY + (opts.totalHeight + 0.18) * 0.5, pz);
      root.add(post);
      if (capMat) {
        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.22, 0.76), capMat);
        cap.position.set(px, opts.baseY + opts.totalHeight + 0.26, pz);
        root.add(cap);
      }
    }
  }
}

function makeBannerTexture(
  bg: string,
  border: string,
  accent: string,
  topText: string,
  subText: string,
  w = 1024,
  h = 256,
): THREE.CanvasTexture {
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const ctx = cv.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = border;
  ctx.lineWidth = 10;
  ctx.strokeRect(14, 14, w - 28, h - 28);
  ctx.fillStyle = accent;
  ctx.fillRect(24, 24, w - 48, 9);
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 ${Math.round(h * 0.27)}px system-ui, -apple-system, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(topText, w * 0.5, h * 0.43, w - 80);
  ctx.fillStyle = '#e0f2fe';
  ctx.font = `bold ${Math.round(h * 0.16)}px system-ui, -apple-system, sans-serif`;
  ctx.fillText(subText, w * 0.5, h * 0.72, w - 80);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function buildSignGantry(
  topLine: string,
  subLine: string,
  span: number,
  bgColor: string,
  accentColor: string,
  x: number,
  z: number,
  rotY: number,
): THREE.Group {
  const g = new THREE.Group();
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.42, metalness: 0.7 });
  const height = 8.2;

  const pL = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, height, 10), steelMat);
  pL.position.set(-span * 0.5, height * 0.5, 0);
  const pR = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, height, 10), steelMat);
  pR.position.set(span * 0.5, height * 0.5, 0);
  const beam = new THREE.Mesh(new THREE.BoxGeometry(span + 0.8, 0.42, 0.42), steelMat);
  beam.position.set(0, height - 0.15, 0);

  const tex = makeBannerTexture(bgColor, '#f8fafc', accentColor, topLine, subLine);
  const faceMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.38, metalness: 0.1 });
  const backMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.65, metalness: 0.4 });
  const board = new THREE.Mesh(
    new THREE.BoxGeometry(Math.min(15.5, span - 3), 2.8, 0.24),
    [backMat, backMat, backMat, backMat, faceMat, faceMat],
  );
  board.position.set(0, height - 1.25, 0);
  g.add(pL, pR, beam, board);
  g.position.set(x, 0, z);
  g.rotation.y = rotY;
  return g;
}

function buildExpressTrain(): { group: THREE.Group; headlight: THREE.MeshBasicMaterial } {
  const group = new THREE.Group();
  const railTopY = 0.44;
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6, metalness: 0.7 });
  const bogieGeo = new THREE.BoxGeometry(2.6, 0.55, 2.5);
  const wheelGeo = new THREE.CylinderGeometry(0.45, 0.45, 0.24, 12);
  wheelGeo.rotateX(Math.PI / 2);

  const locoBlue = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.36, metalness: 0.45 });
  const locoSaffron = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.42, metalness: 0.2 });
  const creamMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.12, metalness: 0.85 });
  const winGlowMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  const headlight = new THREE.MeshBasicMaterial({ color: 0xfefce8 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.38, metalness: 0.75 });

  const loco = new THREE.Group();
  const locoBody = new THREE.Mesh(new THREE.BoxGeometry(13.6, 3.1, 3.25), locoBlue);
  locoBody.position.y = railTopY + 2.15;
  const locoStripe = new THREE.Mesh(new THREE.BoxGeometry(13.7, 0.52, 3.32), locoSaffron);
  locoStripe.position.y = railTopY + 1.4;
  const locoRoof = new THREE.Mesh(new THREE.BoxGeometry(12.8, 0.35, 2.7), steelMat);
  locoRoof.position.y = railTopY + 3.82;
  const nose = new THREE.Mesh(new THREE.BoxGeometry(2.1, 2.2, 3.15), locoSaffron);
  nose.position.set(7.4, railTopY + 1.72, 0);
  nose.rotation.z = -0.18;
  const windShield = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.9, 2.6), glassMat);
  windShield.position.set(6.95, railTopY + 2.95, 0);
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.3, 0.18, 12), headlight);
  lamp.rotation.z = Math.PI / 2;
  lamp.position.set(8.42, railTopY + 2.15, 0);
  const panto = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.95, 1.5), steelMat);
  panto.position.set(-2.5, railTopY + 4.4, 0);
  loco.add(locoBody, locoStripe, locoRoof, nose, windShield, lamp, panto);
  for (const bx of [-4.2, 4.2]) {
    const bogie = new THREE.Mesh(bogieGeo, wheelMat);
    bogie.position.set(bx, railTopY + 0.55, 0);
    loco.add(bogie);
    for (const wz of [-1.45, 1.45]) {
      const w1 = new THREE.Mesh(wheelGeo, wheelMat);
      w1.position.set(bx - 0.8, railTopY + 0.45, wz);
      const w2 = new THREE.Mesh(wheelGeo, wheelMat);
      w2.position.set(bx + 0.8, railTopY + 0.45, wz);
      loco.add(w1, w2);
    }
  }
  loco.position.x = 19.5;
  group.add(loco);

  const coachBodyMat = new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.44, metalness: 0.28 });
  const coachTrimMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.4, metalness: 0.2 });
  for (const cx of [4.5, -10.5, -25.5]) {
    const car = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.BoxGeometry(13.8, 2.95, 3.18), coachBodyMat);
    hull.position.y = railTopY + 2.1;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(13.9, 0.4, 3.24), creamMat);
    stripe.position.y = railTopY + 1.2;
    const topBand = new THREE.Mesh(new THREE.BoxGeometry(13.85, 0.28, 3.22), coachTrimMat);
    topBand.position.y = railTopY + 3.4;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(13.6, 0.3, 2.75), steelMat);
    roof.position.y = railTopY + 3.72;
    car.add(hull, stripe, topBand, roof);

    for (let wx = -5.2; wx <= 5.2; wx += 2.08) {
      for (const side of [-1, 1]) {
        const win = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.72), winGlowMat);
        win.position.set(wx, railTopY + 2.42, side * 1.61);
        win.rotation.y = side === 1 ? 0 : Math.PI;
        car.add(win);
      }
    }
    for (const bx of [-4.4, 4.4]) {
      const bogie = new THREE.Mesh(bogieGeo, wheelMat);
      bogie.position.set(bx, railTopY + 0.55, 0);
      car.add(bogie);
    }
    car.position.x = cx;
    group.add(car);
  }

  return { group, headlight };
}

function buildPassengerJet(
  tailHex = 0x0369a1,
  stripeHex = 0xf97316,
  bellyHex = 0xcbd5e1,
  castShadows = true,
): AircraftRig {
  const group = new THREE.Group();
  const bodyPivot = new THREE.Group();
  group.add(bodyPivot);

  const whiteMat = new THREE.MeshPhysicalMaterial({
    color: 0xf8fafc,
    roughness: 0.22,
    metalness: 0.14,
    clearcoat: 0.72,
    clearcoatRoughness: 0.18,
  });
  const bellyMat = new THREE.MeshStandardMaterial({
    color: bellyHex,
    roughness: 0.34,
    metalness: 0.52,
  });
  const tailMat = new THREE.MeshPhysicalMaterial({
    color: tailHex,
    roughness: 0.26,
    metalness: 0.25,
    clearcoat: 0.65,
    clearcoatRoughness: 0.22,
  });
  const stripeMat = new THREE.MeshStandardMaterial({ color: stripeHex, roughness: 0.32, metalness: 0.22 });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.38, metalness: 0.78 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.14, metalness: 0.92 });
  const rubberMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.92, metalness: 0.04 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x0c192c, roughness: 0.08, metalness: 0.92 });
  const cabinGlowMat = new THREE.MeshBasicMaterial({ color: 0xfef3c7 });
  const strobeMat = new THREE.MeshBasicMaterial({ color: 0xff2d55 });
  const landingLightMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3 });

  // 1. Sculpted aerodynamic narrowbody fuselage using LatheGeometry (smooth ogive nose -> cabin -> tapered APU tail)
  const fuseProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.01, -15.4),  // APU nozzle tip
    new THREE.Vector2(0.32, -14.8),  // APU tail end
    new THREE.Vector2(0.68, -13.2),
    new THREE.Vector2(1.12, -11.0),
    new THREE.Vector2(1.48, -8.8),
    new THREE.Vector2(1.6, -6.5),
    new THREE.Vector2(1.62, 7.6),
    new THREE.Vector2(1.52, 9.4),    // nose taper start
    new THREE.Vector2(1.26, 10.6),   // cockpit shoulder
    new THREE.Vector2(0.92, 11.6),
    new THREE.Vector2(0.5, 12.35),
    new THREE.Vector2(0.01, 12.65),  // sleek radome nose tip
  ];
  const fuseGeo = new THREE.LatheGeometry(fuseProfile, 26);
  fuseGeo.rotateZ(-Math.PI / 2); // Lathe +Y -> local +X nose
  const fuse = new THREE.Mesh(fuseGeo, whiteMat);
  fuse.position.y = 2.62;
  fuse.castShadow = castShadows;
  fuse.receiveShadow = true;
  bodyPivot.add(fuse);

  // Dark APU exhaust ring at very rear of tail cone
  const apuGeo = new THREE.CylinderGeometry(0.28, 0.34, 0.72, 14);
  apuGeo.rotateZ(Math.PI / 2);
  const apu = new THREE.Mesh(apuGeo, darkMetal);
  apu.position.set(-15.1, 2.62, 0);
  bodyPivot.add(apu);

  // Radome weather nose tip seam & sleek belly aerodynamic wing-root fairing
  const bellyFairing = new THREE.Mesh(
    new THREE.BoxGeometry(8.8, 0.92, 3.35),
    bellyMat,
  );
  bellyFairing.position.set(-0.3, 1.38, 0);
  const fairingNose = new THREE.Mesh(new THREE.SphereGeometry(1.12, 12, 8), bellyMat);
  fairingNose.scale.set(1.6, 0.42, 1.48);
  fairingNose.position.set(4.1, 1.38, 0);
  const fairingTail = fairingNose.clone();
  fairingTail.position.set(-4.7, 1.38, 0);
  bodyPivot.add(bellyFairing, fairingNose, fairingTail);

  // Dual livery cheatline stripes wrapping both fuselage flanks
  for (const side of [-1, 1]) {
    const mainStripe = new THREE.Mesh(new THREE.BoxGeometry(19.2, 0.34, 0.08), stripeMat);
    mainStripe.position.set(-0.8, 2.38, side * 1.6);
    const subStripe = new THREE.Mesh(new THREE.BoxGeometry(17.8, 0.14, 0.08), tailMat);
    subStripe.position.set(-1.1, 2.1, side * 1.59);
    bodyPivot.add(mainStripe, subStripe);
  }

  // Curved wraparound A320/737 cockpit windshield arc strictly proud of the lathe fuselage cone!
  // After rotateZ(-PI/2): old +Y -> +X (nose), old -X (theta=-PI/2) -> +Y (top roof)
  const visorGeo = new THREE.CylinderGeometry(1.30, 1.57, 1.22, 22, 1, true, -Math.PI / 2 - 1.02, 2.04);
  visorGeo.rotateZ(-Math.PI / 2);
  const visorMat = new THREE.MeshStandardMaterial({
    color: 0x0b192c,
    roughness: 0.08,
    metalness: 0.92,
    side: THREE.DoubleSide,
  });
  const cockpitVisor = new THREE.Mesh(visorGeo, visorMat);
  cockpitVisor.position.set(10.0, 2.62, 0);
  bodyPivot.add(cockpitVisor);
  // Crisp upper/lower dark gasket brow rim & three thin white fuselage divider mullions
  for (const mAngle of [-0.54, 0, 0.54]) {
    const mullionGeo = new THREE.CylinderGeometry(1.325, 1.595, 1.26, 4, 1, true, -Math.PI / 2 + mAngle - 0.035, 0.07);
    mullionGeo.rotateZ(-Math.PI / 2);
    const mullion = new THREE.Mesh(mullionGeo, whiteMat);
    mullion.position.set(10.0, 2.62, 0);
    bodyPivot.add(mullion);
  }
  const browGeo = new THREE.CylinderGeometry(1.29, 1.32, 0.12, 22, 1, true, -Math.PI / 2 - 1.06, 2.12);
  browGeo.rotateZ(-Math.PI / 2);
  const brow = new THREE.Mesh(browGeo, darkMetal);
  brow.position.set(10.62, 2.62, 0);
  bodyPivot.add(brow);
  // Subtle dark nose radome weather radar tip ring
  const radomeCap = new THREE.Mesh(new THREE.SphereGeometry(0.46, 12, 10), darkMetal);
  radomeCap.scale.set(0.85, 0.96, 0.96);
  radomeCap.position.set(12.32, 2.62, 0);
  bodyPivot.add(radomeCap);

  // Realistic spaced oval passenger cabin windows (warm glow + dark frame, clear of rear door!)
  const winFrameGeo = new THREE.BoxGeometry(0.42, 0.5, 0.07);
  const winPaneGeo = new THREE.BoxGeometry(0.28, 0.36, 0.09);
  for (let wx = -6.9; wx <= 4.1; wx += 0.92) {
    for (const side of [-1, 1]) {
      const wf = new THREE.Mesh(winFrameGeo, darkMetal);
      wf.position.set(wx, 2.92, side * 1.58);
      const wp = new THREE.Mesh(winPaneGeo, cabinGlowMat);
      wp.position.set(wx, 2.92, side * 1.59);
      bodyPivot.add(wf, wp);
    }
  }

  // Articulated Front-Left Boarding Door (world port side aligns with airstairs!) + recessed dark cabin interior
  const doorRecess = new THREE.Mesh(new THREE.BoxGeometry(1.16, 1.72, 0.14), glassMat);
  doorRecess.position.set(5.5, 2.46, -1.56);
  const doorGlow = new THREE.Mesh(new THREE.BoxGeometry(0.84, 1.44, 0.08), cabinGlowMat);
  doorGlow.position.set(5.5, 2.46, -1.52);
  const doorMesh = new THREE.Mesh(new THREE.BoxGeometry(1.04, 1.64, 0.12), whiteMat);
  doorMesh.position.set(5.5, 2.46, -1.62);
  const doorFrameTrim = new THREE.Mesh(new THREE.BoxGeometry(1.24, 1.8, 0.06), darkMetal);
  doorFrameTrim.position.set(5.5, 2.46, -1.59);
  bodyPivot.add(doorRecess, doorGlow, doorFrameTrim, doorMesh);

  // Rear service door markings & fuselage dorsal/ventral VHF antennas + anti-collision red beacon
  const rearDoor = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.55, 0.08), darkMetal);
  rearDoor.position.set(-8.6, 2.48, -1.52);
  const dorsalBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), strobeMat);
  dorsalBeacon.position.set(0.6, 4.24, 0);
  const antenna = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.48, 0.08), whiteMat);
  antenna.position.set(3.8, 4.35, 0);
  bodyPivot.add(rearDoor, dorsalBeacon, antenna);

  // 2. Swept Airfoil Wings (ExtrudeGeometry with dihedral, scimitar winglets & flap track fairings)
  const buildWingSide = (side: -1 | 1): { wingGroup: THREE.Group; rotor: THREE.Object3D } => {
    const wg = new THREE.Group();
    wg.position.set(0, 1.92, side * 1.45);
    wg.rotation.x = side * -0.055; // realistic subtle upward wing dihedral

    const wShape = new THREE.Shape();
    // Shape in (x = chordwise forward +X, y = spanwise outward +Y)
    wShape.moveTo(2.9, 0);
    wShape.lineTo(-2.35, 0);
    wShape.lineTo(-3.95, 10.1);
    wShape.lineTo(-2.15, 10.1);
    wShape.closePath();

    const wingGeo = new THREE.ExtrudeGeometry(wShape, {
      depth: 0.28,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.08,
      bevelSegments: 2,
    });
    wingGeo.rotateX(side === 1 ? Math.PI / 2 : -Math.PI / 2);
    const wingMesh = new THREE.Mesh(wingGeo, whiteMat);
    wingMesh.position.y = side === 1 ? 0.14 : -0.14;
    wingMesh.castShadow = castShadows;
    wg.add(wingMesh);

    // Metallic wing leading edge de-ice strip
    const leadLen = Math.hypot(5.05, 10.1);
    const leadBar = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.26, leadLen), chromeMat);
    leadBar.position.set(0.38, 0.02, side * 5.05);
    leadBar.rotation.y = side * -Math.atan2(5.05, 10.1);
    wg.add(leadBar);

    // Under-wing aerodynamic flap track fairings (classic jetliner detail)
    for (const [fx, fz] of [
      [-2.1, 2.5],
      [-2.8, 5.1],
      [-3.5, 7.6],
    ]) {
      const flap = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.26, 0.28), bellyMat);
      flap.position.set(fx, -0.26, side * fz);
      wg.add(flap);
    }

    // Swept scimitar winglet at tip + navigation light (port red / starboard green)
    const wlShape = new THREE.Shape();
    wlShape.moveTo(0.85, 0);
    wlShape.lineTo(-0.85, 0);
    wlShape.lineTo(-1.35, 1.85);
    wlShape.lineTo(-0.25, 1.85);
    wlShape.closePath();
    const wlGeo = new THREE.ExtrudeGeometry(wlShape, {
      depth: 0.12,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.04,
      bevelSegments: 2,
    });
    const winglet = new THREE.Mesh(wlGeo, tailMat);
    winglet.position.set(-3.05, 0.04, side * 10.05);
    winglet.rotation.x = side * -0.18;
    wg.add(winglet);

    const navLight = new THREE.Mesh(
      new THREE.SphereGeometry(0.14, 8, 8),
      side === -1 ? strobeMat : new THREE.MeshBasicMaterial({ color: 0x22c55e }),
    );
    navLight.position.set(-3.75, 1.84, side * 10.3);
    wg.add(navLight);

    // 3. Sculpted High-Bypass Turbofan Engine Nacelle with Spinning 12-Blade Fan Rotor!
    const engGroup = new THREE.Group();
    engGroup.position.set(1.25, -0.95, side * 3.15);

    const pylon = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.85, 0.34), bellyMat);
    pylon.position.set(-0.3, 0.72, 0);
    engGroup.add(pylon);

    const cowlProfile: THREE.Vector2[] = [
      new THREE.Vector2(0.56, -1.65),
      new THREE.Vector2(0.76, -1.05),
      new THREE.Vector2(0.86, 0.0),
      new THREE.Vector2(0.88, 1.1),
      new THREE.Vector2(0.82, 1.65),
      new THREE.Vector2(0.68, 1.68),
      new THREE.Vector2(0.66, 0.9),
    ];
    const cowlGeo = new THREE.LatheGeometry(cowlProfile, 18);
    cowlGeo.rotateZ(-Math.PI / 2);
    const cowl = new THREE.Mesh(cowlGeo, whiteMat);
    engGroup.add(cowl);

    // Polished chrome intake lip ring + dark compressor interior backing
    const lipGeo = new THREE.TorusGeometry(0.76, 0.1, 10, 20);
    lipGeo.rotateY(Math.PI / 2);
    const lip = new THREE.Mesh(lipGeo, chromeMat);
    lip.position.x = 1.64;
    const fanBack = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.14, 16), rubberMat);
    fanBack.rotation.z = Math.PI / 2;
    fanBack.position.x = 1.25;
    engGroup.add(lip, fanBack);

    // Exhaust core cone behind nacelle
    const exhGeo = new THREE.ConeGeometry(0.42, 1.25, 14);
    exhGeo.rotateZ(Math.PI / 2);
    const exh = new THREE.Mesh(exhGeo, darkMetal);
    exh.position.x = -2.0;
    engGroup.add(exh);

    // Spinning turbofan rotor assembly
    const rotor = new THREE.Group();
    rotor.position.x = 1.44;
    const spinner = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.56, 12), chromeMat);
    spinner.rotation.z = -Math.PI / 2;
    spinner.position.x = 0.22;
    rotor.add(spinner);
    const bladeGeo = new THREE.BoxGeometry(0.08, 0.62, 0.16);
    for (let bi = 0; bi < 10; bi++) {
      const ang = (bi / 10) * Math.PI * 2;
      const blade = new THREE.Mesh(bladeGeo, darkMetal);
      blade.position.set(0, Math.cos(ang) * 0.36, Math.sin(ang) * 0.36);
      blade.rotation.x = ang;
      blade.rotation.y = 0.42;
      rotor.add(blade);
    }
    engGroup.add(rotor);
    wg.add(engGroup);

    return { wingGroup: wg, rotor };
  };

  const builtL = buildWingSide(-1);
  const builtR = buildWingSide(1);
  bodyPivot.add(builtL.wingGroup, builtR.wingGroup);

  // 4. Swept Vertical Stabilizer & Horizontal Tailplanes (beveled ExtrudeGeometry)
  const vFinShape = new THREE.Shape();
  vFinShape.moveTo(2.4, 0);
  vFinShape.lineTo(-2.6, 0);
  vFinShape.lineTo(-4.4, 4.9);
  vFinShape.lineTo(-2.0, 4.9);
  vFinShape.closePath();
  const vFinGeo = new THREE.ExtrudeGeometry(vFinShape, {
    depth: 0.24,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.08,
    bevelSegments: 2,
  });
  const vFin = new THREE.Mesh(vFinGeo, tailMat);
  vFin.position.set(-11.2, 3.15, -0.12);
  vFin.castShadow = castShadows;
  // Diagonal livery stripe across tail fin
  const finStripe = new THREE.Mesh(new THREE.BoxGeometry(0.85, 4.2, 0.42), stripeMat);
  finStripe.position.set(-12.75, 5.2, 0);
  finStripe.rotation.z = 0.42;
  bodyPivot.add(vFin, finStripe);

  for (const side of [-1, 1]) {
    const hsShape = new THREE.Shape();
    hsShape.moveTo(1.25, 0);
    hsShape.lineTo(-1.15, 0);
    hsShape.lineTo(-2.25, 3.9);
    hsShape.lineTo(-0.95, 3.9);
    hsShape.closePath();
    const hsGeo = new THREE.ExtrudeGeometry(hsShape, {
      depth: 0.16,
      bevelEnabled: true,
      bevelThickness: 0.04,
      bevelSize: 0.04,
      bevelSegments: 2,
    });
    hsGeo.rotateX(side === 1 ? Math.PI / 2 : -Math.PI / 2);
    const hStab = new THREE.Mesh(hsGeo, whiteMat);
    hStab.position.set(-12.4, 2.95, side * 0.45);
    bodyPivot.add(hStab);
  }

  // 5. Realistic Dual-Wheel Landing Gear Bogies with Oleo Struts, Drag Braces & Nose Taxi Lamp
  const gearGroup = new THREE.Group();
  const buildWheelPair = (gx: number, gz: number, tireR: number, strutH: number) => {
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.1, strutH, 10), chromeMat);
    strut.position.set(gx, tireR + strutH * 0.5, gz);
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, strutH * 0.42, 10), darkMetal);
    collar.position.set(gx, tireR + strutH * 0.65, gz);
    const brace = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.95, 0.08), darkMetal);
    brace.position.set(gx - 0.32, tireR + strutH * 0.62, gz);
    brace.rotation.z = -0.58;
    gearGroup.add(strut, collar, brace);

    const tireGeo = new THREE.CylinderGeometry(tireR, tireR, 0.28, 14);
    tireGeo.rotateX(Math.PI / 2);
    const rimGeo = new THREE.CylinderGeometry(tireR * 0.48, tireR * 0.48, 0.3, 12);
    rimGeo.rotateX(Math.PI / 2);
    for (const wxOff of [-0.26, 0.26]) {
      const tire = new THREE.Mesh(tireGeo, rubberMat);
      tire.position.set(gx, tireR - 0.06, gz + wxOff);
      const rim = new THREE.Mesh(rimGeo, chromeMat);
      rim.position.set(gx, tireR - 0.06, gz + wxOff);
      gearGroup.add(tire, rim);
    }
  };
  buildWheelPair(8.5, 0, 0.36, 1.35);
  buildWheelPair(-1.1, -2.55, 0.46, 1.32);
  buildWheelPair(-1.1, 2.55, 0.46, 1.32);
  const taxiLamp = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), landingLightMat);
  taxiLamp.position.set(8.85, 0.95, 0);
  gearGroup.add(taxiLamp);
  group.add(gearGroup);

  return {
    group,
    bodyPivot,
    gearGroup,
    strobeMat,
    turbineRotors: [builtL.rotor, builtR.rotor],
    wingGroupL: builtL.wingGroup,
    wingGroupR: builtR.wingGroup,
    doorMesh,
    landingLightMat,
  };
}

function buildRiverBoat(kind: 'ferry' | 'cargo', accentColor: number, castShadows = true): RiverBoatRig {
  const g = new THREE.Group();
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.44, metalness: 0.14 });
  const redHullMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.56, metalness: 0.18 });
  const navyHullMat = new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.48, metalness: 0.26 });
  const deckMat = new THREE.MeshStandardMaterial({ color: kind === 'ferry' ? 0x92400e : 0x475569, roughness: 0.84 });
  const accentMat = new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.42, metalness: 0.24 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.35, metalness: 0.72 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.52, metalness: 0.65 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x0b192c, roughness: 0.1, metalness: 0.92 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.26, metalness: 0.88 });
  const wakeMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.46, depthWrite: false });
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  const navRed = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const navGreen = new THREE.MeshBasicMaterial({ color: 0x22c55e });

  const hullLen = kind === 'cargo' ? 18.8 : 15.2;
  const hullHalfW = kind === 'cargo' ? 2.45 : 2.1;

  // Sculpted flared ship hull profile (pointed V-bow at +X, flat transom stern at -X)
  const hullShape = new THREE.Shape();
  hullShape.moveTo(-hullLen * 0.5, -hullHalfW * 0.86);
  hullShape.lineTo(hullLen * 0.24, -hullHalfW);
  hullShape.quadraticCurveTo(hullLen * 0.46, -hullHalfW * 0.68, hullLen * 0.56, 0);
  hullShape.quadraticCurveTo(hullLen * 0.46, hullHalfW * 0.68, hullLen * 0.24, hullHalfW);
  hullShape.lineTo(-hullLen * 0.5, hullHalfW * 0.86);
  hullShape.closePath();

  // Lower anti-fouling red waterline keel hull
  const lowerGeo = new THREE.ExtrudeGeometry(hullShape, {
    depth: 0.62,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.08,
    bevelSegments: 2,
  });
  lowerGeo.rotateX(Math.PI / 2);
  const lowerHull = new THREE.Mesh(lowerGeo, redHullMat);
  lowerHull.position.y = 0.28;
  g.add(lowerHull);

  // Upper painted freeboard hull (slightly flared outward visually)
  const upperGeo = new THREE.ExtrudeGeometry(hullShape, {
    depth: 0.68,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.06,
    bevelSegments: 2,
  });
  upperGeo.rotateX(Math.PI / 2);
  const upperHull = new THREE.Mesh(upperGeo, kind === 'cargo' ? navyHullMat : whiteMat);
  upperHull.scale.set(1.03, 1, 1.05);
  upperHull.position.y = 0.94;
  upperHull.castShadow = castShadows;
  upperHull.receiveShadow = true;
  g.add(upperHull);

  // Top deck surface inlay
  const deckGeo = new THREE.ExtrudeGeometry(hullShape, { depth: 0.1, bevelEnabled: false });
  deckGeo.rotateX(Math.PI / 2);
  const deck = new THREE.Mesh(deckGeo, deckMat);
  deck.scale.set(0.95, 1, 0.9);
  deck.position.y = 1.02;
  g.add(deck);

  // Side rubber dock fenders (black tires along both hull flanks)
  const fenderGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.18, 10);
  fenderGeo.rotateX(Math.PI / 2);
  for (let fx = -hullLen * 0.36; fx <= hullLen * 0.16; fx += 2.8) {
    for (const side of [-1, 1]) {
      const f = new THREE.Mesh(fenderGeo, darkMat);
      f.position.set(fx, 0.62, side * (hullHalfW * 1.07));
      g.add(f);
    }
  }

  // Spinning Brass Stern Propeller (below waterline at stern)
  const propeller = new THREE.Group();
  propeller.position.set(-hullLen * 0.5 - 0.18, -0.05, 0);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.12, 0.42, 10), brassMat);
  hub.rotation.z = Math.PI / 2;
  propeller.add(hub);
  for (let bi = 0; bi < 4; bi++) {
    const bAng = (bi / 4) * Math.PI * 2;
    const pBlade = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.58, 0.22), brassMat);
    pBlade.position.set(0, Math.cos(bAng) * 0.32, Math.sin(bAng) * 0.32);
    pBlade.rotation.x = bAng;
    pBlade.rotation.y = 0.45;
    propeller.add(pBlade);
  }
  g.add(propeller);

  // Spinning Radar Scanner Bar (kept strictly <= 2.95m above waterline so ALL bridges clear >=1.2m!)
  const radar = new THREE.Group();
  const rBar = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.14, 0.22), whiteMat);
  rBar.position.y = 0.18;
  const rStem = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.28, 8), steelMat);
  radar.add(rStem, rBar);

  if (kind === 'ferry') {
    // Two-tier River Passenger Ferry with enclosed glazed cabin, railings, sun canopy & smokestack
    const saloon = new THREE.Mesh(new THREE.BoxGeometry(8.8, 1.08, 2.85), whiteMat);
    saloon.position.set(-0.6, 1.54, 0);
    g.add(saloon);

    // Recessed panoramic dark glass cabin windows along both flanks & bow front
    for (const side of [-1, 1]) {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.56, 0.09), glassMat);
      strip.position.set(-0.6, 1.66, side * 1.44);
      g.add(strip);
      // Side accent livery band (flush along parallel midbody hull flanks)
      const band = new THREE.Mesh(new THREE.BoxGeometry(hullLen * 0.56, 0.18, 0.08), accentMat);
      band.position.set(-1.35, 0.78, side * (hullHalfW * 1.07));
      g.add(band);
      // Life-buoy rings mounted along hull railings
      const buoy = new THREE.Mesh(
        new THREE.TorusGeometry(0.24, 0.07, 8, 12),
        new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.5 }),
      );
      buoy.position.set(1.2, 1.62, side * 1.48);
      g.add(buoy);
      // Upper deck steel railings
      const rail = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.07, 0.07), steelMat);
      rail.position.set(-0.5, 2.38, side * 1.56);
      g.add(rail);
    }

    // Sloped Navigation Wheelhouse / Bridge
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.62, 2.05), whiteMat);
    bridge.position.set(1.9, 2.36, 0);
    const bridgeGlass = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.34, 1.98), glassMat);
    bridgeGlass.position.set(2.85, 2.42, 0);
    bridgeGlass.rotation.z = -0.22;
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.16, 3.22), accentMat);
    canopy.position.set(-0.5, 2.16, 0);
    const funnel = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 0.76, 10), accentMat);
    funnel.position.set(-3.2, 2.48, 0);
    const funnelCap = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.16, 10), darkMat);
    funnelCap.position.set(-3.2, 2.8, 0);
    radar.position.set(1.75, 2.74, 0);

    // Bow masthead lamp & port/starboard navigation lamps
    const bowLight = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), lampMat);
    bowLight.position.set(7.6, 1.18, 0);
    const pNav = new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 6), navRed);
    pNav.position.set(2.8, 2.52, -1.06);
    const sNav = new THREE.Mesh(new THREE.SphereGeometry(0.12, 6, 6), navGreen);
    sNav.position.set(2.8, 2.52, 1.06);

    g.add(bridge, bridgeGlass, canopy, funnel, funnelCap, radar, bowLight, pNav, sNav);
  } else {
    // Heavy Ganga Cargo Container Ship (aft wheelhouse + stacked colorful ISO steel containers + bow winch!)
    const aftBase = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.12, 3.8), whiteMat);
    aftBase.position.set(-6.0, 1.56, 0);
    const aftTop = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.68, 3.2), whiteMat);
    aftTop.position.set(-6.0, 2.38, 0);
    const bridgeWin = new THREE.Mesh(new THREE.BoxGeometry(3.26, 0.3, 3.26), glassMat);
    bridgeWin.position.set(-5.95, 2.48, 0);
    const stack = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.72, 1.15), accentMat);
    stack.position.set(-7.6, 2.44, 0);
    const stackCap = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.16, 1.18), darkMat);
    stackCap.position.set(-7.6, 2.8, 0);
    radar.position.set(-5.8, 2.78, 0);

    // Corrugated ISO cargo containers stacked tightly forward of aft bridge
    const boxColors = [0xdc2626, 0x0284c7, 0xd97706, 0x15803d, 0x475569, 0x0f766e];
    const contGeo = new THREE.BoxGeometry(3.6, 0.92, 1.65);
    let ci = 0;
    for (const cx of [-2.0, 1.9, 5.8]) {
      for (const cz of [-0.95, 0.95]) {
        const cMat = new THREE.MeshStandardMaterial({ color: boxColors[ci % boxColors.length], roughness: 0.56, metalness: 0.35 });
        const cont1 = new THREE.Mesh(contGeo, cMat);
        cont1.position.set(cx, 1.46, cz);
        cont1.castShadow = castShadows;
        g.add(cont1);
        ci++;
        if (cx !== 5.8) {
          const cMat2 = new THREE.MeshStandardMaterial({ color: boxColors[(ci + 2) % boxColors.length], roughness: 0.54, metalness: 0.35 });
          const cont2 = new THREE.Mesh(contGeo, cMat2);
          cont2.position.set(cx, 2.38, cz);
          cont2.castShadow = castShadows;
          g.add(cont2);
        }
      }
    }

    // Bow mooring bollards & anchor winch capstan
    const winch = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.52, 0.58, 10), darkMat);
    winch.position.set(8.3, 1.24, 0);
    const bowLight = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 8), lampMat);
    bowLight.position.set(9.4, 1.28, 0);
    const pNav = new THREE.Mesh(new THREE.SphereGeometry(0.14, 6, 6), navRed);
    pNav.position.set(-4.35, 2.65, -1.65);
    const sNav = new THREE.Mesh(new THREE.SphereGeometry(0.14, 6, 6), navGreen);
    sNav.position.set(-4.35, 2.65, 1.65);

    g.add(aftBase, aftTop, bridgeWin, stack, stackCap, radar, winch, bowLight, pNav, sNav);
  }

  // Sculpted V-shaped translucent foam wake trailing stern
  const wakeShape = new THREE.Shape();
  wakeShape.moveTo(0, -hullHalfW * 0.48);
  wakeShape.lineTo(-14.5, -hullHalfW * 1.9);
  wakeShape.lineTo(-11.0, 0);
  wakeShape.lineTo(-14.5, hullHalfW * 1.9);
  wakeShape.lineTo(0, hullHalfW * 0.48);
  wakeShape.closePath();
  const wakeGeo = new THREE.ShapeGeometry(wakeShape);
  wakeGeo.rotateX(-Math.PI / 2);
  const wake = new THREE.Mesh(wakeGeo, wakeMat);
  wake.position.set(-hullLen * 0.45, 0.02, 0);
  g.add(wake);

  return { group: g, radar, propeller, wake };
}

function buildMarketStall(
  stall: MarketStallDef,
  vendorIdx: number,
  contactShadowMap: THREE.Texture,
): { group: THREE.Group; vendor: THREE.Object3D; vendorRig: HumanoidRig } {
  const g = new THREE.Group();
  const isEW = stall.facing === 'east' || stall.facing === 'west';
  const w = stall.width;
  const d = stall.depth;

  const woodMat = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.9 });
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x3f2a1d, roughness: 0.85 });
  const c1Mat = new THREE.MeshStandardMaterial({ color: stall.canopyPrimary, roughness: 0.72 });
  const c2Mat = new THREE.MeshStandardMaterial({ color: stall.canopySecondary, roughness: 0.72 });

  const counter = new THREE.Mesh(new THREE.BoxGeometry(w, 1.05, d * 0.72), woodMat);
  counter.position.set(0, 0.52, d * 0.1);
  g.add(counter);

  for (const px of [-w * 0.46, w * 0.46]) {
    for (const pz of [-d * 0.44, d * 0.44]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 2.9, 6), poleMat);
      post.position.set(px, 1.45, pz);
      g.add(post);
    }
  }

  const stripeCount = 6;
  const sw = w / stripeCount;
  for (let i = 0; i < stripeCount; i++) {
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(sw + 0.04, 0.12, d + 0.65),
      i % 2 === 0 ? c1Mat : c2Mat,
    );
    stripe.position.set(-w * 0.5 + sw * (i + 0.5), 2.86, 0.12);
    stripe.rotation.x = 0.2;
    g.add(stripe);
  }

  // Distinct, unmistakable 3D market goods & props per stall category
  const addMat = (color: number, roughness = 0.62, metalness = 0.08, emissive = 0) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness, emissive, emissiveIntensity: emissive ? 0.55 : 0 });

  switch (stall.goods) {
    case 'chai': {
      const kettle = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.42, 10), addMat(0xd97706, 0.3, 0.78));
      kettle.position.set(-1.35, 1.26, d * 0.12);
      const spout = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 0.32, 6), addMat(0xf59e0b, 0.3, 0.75));
      spout.position.set(-1.12, 1.32, d * 0.12);
      spout.rotation.z = -0.8;
      g.add(kettle, spout);
      const kulhadMat = addMat(0xb45309, 0.85);
      for (let i = 0; i < 6; i++) {
        const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.055, 0.16, 8), kulhadMat);
        cup.position.set(-0.35 + (i % 3) * 0.24, 1.13 + Math.floor(i / 3) * 0.15, d * 0.18);
        g.add(cup);
      }
      const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.38, 10), addMat(0xfef3c7, 0.35));
      jar.position.set(1.15, 1.24, d * 0.1);
      g.add(jar);
      const thermos = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.15, 0.52, 10), addMat(0xef4444, 0.4, 0.4));
      thermos.position.set(1.75, 1.3, d * 0.06);
      g.add(thermos);
      break;
    }
    case 'samosa': {
      const kadhai = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.3, 0.24, 12), addMat(0x1f2937, 0.55, 0.65));
      kadhai.position.set(-1.4, 1.16, d * 0.08);
      g.add(kadhai);
      const tray = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.52, 0.08, 14), addMat(0xeab308, 0.28, 0.8));
      tray.position.set(0.1, 1.09, d * 0.16);
      g.add(tray);
      const samMat = addMat(0xd97706, 0.72);
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        const sam = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.2, 3), samMat);
        sam.position.set(0.1 + Math.cos(ang) * 0.26, 1.22, d * 0.16 + Math.sin(ang) * 0.26);
        g.add(sam);
      }
      const greenBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.13, 0.14, 10), addMat(0x22c55e, 0.5));
      greenBowl.position.set(1.25, 1.12, d * 0.15);
      const redBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.13, 0.14, 10), addMat(0xdc2626, 0.5));
      redBowl.position.set(1.75, 1.12, d * 0.15);
      g.add(greenBowl, redBowl);
      break;
    }
    case 'sweets': {
      const glassCase = new THREE.Mesh(
        new THREE.BoxGeometry(3.4, 0.62, 0.9),
        new THREE.MeshStandardMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.34, roughness: 0.1 }),
      );
      glassCase.position.set(0, 1.36, d * 0.18);
      g.add(glassCase);
      const sweetColors = [0xf59e0b, 0xfbbf24, 0xf472b6, 0xf8fafc, 0xf97316];
      for (let t = 0; t < 4; t++) {
        const platter = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.06, 0.64), addMat(0xcbd5e1, 0.25, 0.85));
        platter.position.set(-1.2 + t * 0.8, 1.09, d * 0.18);
        g.add(platter);
        const sMat = addMat(sweetColors[t % sweetColors.length], 0.55);
        for (let k = 0; k < 4; k++) {
          const laddu = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), sMat);
          laddu.position.set(-1.35 + t * 0.8 + (k % 2) * 0.26, 1.19, d * 0.12 + Math.floor(k / 2) * 0.2);
          g.add(laddu);
        }
      }
      break;
    }
    case 'fruits': {
      const crateMat = addMat(0x92400e, 0.88);
      const fruitSpecs: Array<[number, number, number]> = [
        [-1.6, 0xfacc15, 0.16], // mangoes
        [-0.55, 0xef4444, 0.15], // apples
        [0.55, 0x16a34a, 0.26], // watermelons
        [1.6, 0xfb923c, 0.15], // oranges
      ];
      for (const [cx, col, r] of fruitSpecs) {
        const crate = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.22, 0.82), crateMat);
        crate.position.set(cx, 1.16, d * 0.16);
        g.add(crate);
        const fMat = addMat(col, 0.52);
        const count = r > 0.2 ? 3 : 6;
        for (let i = 0; i < count; i++) {
          const fr = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 8), fMat);
          fr.position.set(cx - 0.24 + (i % 3) * 0.24, 1.32 + Math.floor(i / 3) * 0.14, d * 0.08 + Math.floor(i / 3) * 0.18);
          g.add(fr);
        }
      }
      break;
    }
    case 'produce': {
      const basketMat = addMat(0xa16207, 0.9);
      const vegColors = [0xdc2626, 0x15803d, 0x7e22ce, 0xea580c];
      for (let i = 0; i < 4; i++) {
        const bx = -1.65 + i * 1.1;
        const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.34, 0.24, 10), basketMat);
        basket.position.set(bx, 1.16, d * 0.16);
        g.add(basket);
        const vMat = addMat(vegColors[i], 0.72);
        for (let k = 0; k < 5; k++) {
          const veg = new THREE.Mesh(new THREE.DodecahedronGeometry(0.15, 0), vMat);
          veg.position.set(bx + Math.cos(k * 1.3) * 0.18, 1.32 + (k % 2) * 0.08, d * 0.16 + Math.sin(k * 1.3) * 0.18);
          g.add(veg);
        }
      }
      break;
    }
    case 'spices': {
      const sackMat = addMat(0xa8a29e, 0.95);
      const spiceColors = [0xeab308, 0xdc2626, 0xf97316, 0x78350f];
      for (let i = 0; i < 4; i++) {
        const sx = -1.65 + i * 1.1;
        const sack = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, 0.34, 10), sackMat);
        sack.position.set(sx, 1.2, d * 0.16);
        const mound = new THREE.Mesh(new THREE.ConeGeometry(0.39, 0.34, 10), addMat(spiceColors[i], 0.9));
        mound.position.set(sx, 1.48, d * 0.16);
        g.add(sack, mound);
      }
      break;
    }
    case 'textiles':
    case 'saree': {
      const fabrics =
        stall.goods === 'textiles'
          ? [0x9333ea, 0xec4899, 0x0ea5e9, 0xfbbf24, 0x10b981]
          : [0xdb2777, 0xf43f5e, 0xf59e0b, 0x8b5cf6, 0x06b6d4];
      for (let i = 0; i < 5; i++) {
        const drape = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.35, 0.08), addMat(fabrics[i], 0.65));
        drape.position.set(-1.75 + i * 0.88, 2.08, d * 0.36);
        g.add(drape);
        const bolt = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.24, 0.72), addMat(fabrics[(i + 1) % fabrics.length], 0.68));
        bolt.position.set(-1.75 + i * 0.88, 1.16, d * 0.14);
        g.add(bolt);
      }
      break;
    }
    case 'flowers': {
      const garlandCols = [0xf59e0b, 0xfef08a, 0xf97316, 0xef4444];
      for (let i = 0; i < 7; i++) {
        const gx = -1.9 + i * 0.64;
        const gCol = garlandCols[i % garlandCols.length];
        for (let b = 0; b < 5; b++) {
          const bead = new THREE.Mesh(new THREE.SphereGeometry(0.11, 7, 7), addMat(gCol, 0.72));
          bead.position.set(gx, 2.58 - b * 0.22, d * 0.44);
          g.add(bead);
        }
      }
      for (let i = 0; i < 3; i++) {
        const pile = new THREE.Mesh(new THREE.SphereGeometry(0.38, 10, 8), addMat(garlandCols[i], 0.75));
        pile.scale.set(1.2, 0.55, 1.0);
        pile.position.set(-1.3 + i * 1.3, 1.2, d * 0.16);
        g.add(pile);
      }
      break;
    }
    case 'pottery': {
      const clayMat = addMat(0xb45309, 0.86);
      const brassMat = addMat(0xf59e0b, 0.26, 0.84);
      for (let i = 0; i < 4; i++) {
        const pot = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), clayMat);
        pot.position.set(-1.65 + i * 0.76, 1.3, d * 0.12);
        const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.14, 0.12, 10), clayMat);
        rim.position.set(-1.65 + i * 0.76, 1.6, d * 0.12);
        g.add(pot, rim);
      }
      for (let i = 0; i < 2; i++) {
        const brass = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.16, 0.34, 10), brassMat);
        brass.position.set(1.1 + i * 0.65, 1.22, d * 0.16);
        g.add(brass);
      }
      break;
    }
    case 'electronics': {
      const displayStand = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.42, 0.65), addMat(0x0f172a, 0.32, 0.65));
      displayStand.position.set(0, 1.26, d * 0.14);
      const ledBar = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.08, 0.1), addMat(0x38bdf8, 0.2, 0.2, 0x38bdf8));
      ledBar.position.set(0, 1.5, d * 0.46);
      g.add(displayStand, ledBar);
      for (let i = 0; i < 5; i++) {
        const phone = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.42, 0.05), addMat(0x1e293b, 0.15, 0.7));
        phone.position.set(-1.45 + i * 0.72, 1.56, d * 0.18);
        phone.rotation.x = -0.35;
        const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.34), addMat(i % 2 === 0 ? 0x38bdf8 : 0x22d3ee, 0.1, 0.1, 0x0ea5e9));
        screen.position.set(-1.45 + i * 0.72, 1.56, d * 0.21);
        screen.rotation.x = -0.35;
        g.add(phone, screen);
      }
      break;
    }
    case 'books': {
      const bookCols = [0xdc2626, 0x2563eb, 0x16a34a, 0xf59e0b, 0x7c3aed, 0x0ea5e9, 0xf43f5e];
      for (let s = 0; s < 10; s++) {
        const book = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.42, 0.48), addMat(bookCols[s % bookCols.length], 0.65));
        book.position.set(-1.85 + s * 0.41, 1.26, d * 0.14);
        book.rotation.z = (s % 3 === 0 ? 0.08 : -0.05);
        g.add(book);
      }
      const stack1 = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.22, 0.44), addMat(0xfef3c7, 0.78));
      stack1.position.set(1.4, 1.56, d * 0.14);
      g.add(stack1);
      break;
    }
  }

  // Crisp small stall signboard suspended cleanly under front canopy edge
  const stallSignTex = makeBannerTexture(
    `#${stall.canopyPrimary.toString(16).padStart(6, '0')}`,
    '#fef3c7',
    '#fde047',
    stall.name.toUpperCase(),
    stall.goods.toUpperCase(),
    512,
    128,
  );
  const stallSign = new THREE.Mesh(
    new THREE.BoxGeometry(3.4, 0.68, 0.1),
    new THREE.MeshStandardMaterial({ map: stallSignTex, roughness: 0.45 }),
  );
  stallSign.position.set(0, 2.52, d * 0.56);
  g.add(stallSign);

  // Real articulated 3D selling character behind the counter facing customers
  const archetype = MARKET_CHARACTERS[vendorIdx % MARKET_CHARACTERS.length];
  const vendorRig = createHumanoidRig(
    'civilian',
    {
      jacket: archetype.appearance.topColor,
      pants: archetype.appearance.bottomColor,
      skin: archetype.appearance.skin,
      hair: archetype.appearance.hair,
      accent: archetype.appearance.accentColor,
    },
    contactShadowMap,
    false,
    archetype.appearance,
  );
  // Rotate so vendor faces +Z (out across the stall counter toward shoppers)
  vendorRig.group.position.set(0, 0, -d * 0.44);
  vendorRig.group.rotation.y = Math.PI;
  vendorRig.rightArmPivot.rotation.x = -0.58;
  vendorRig.rightElbowPivot.rotation.x = -0.52;
  vendorRig.leftArmPivot.rotation.x = -0.28;
  vendorRig.leftElbowPivot.rotation.x = -0.35;
  g.add(vendorRig.group);

  g.position.set(stall.x, 0.12, stall.z);
  if (isEW) {
    g.rotation.y = stall.facing === 'west' ? -Math.PI / 2 : Math.PI / 2;
  } else if (stall.facing === 'north') {
    g.rotation.y = Math.PI;
  }

  return { group: g, vendor: vendorRig.group, vendorRig };
}

export function buildWorldLandmarks(
  root: THREE.Group,
  textures: ProceduralTexturePack,
  solidHitMeshes: THREE.Object3D[],
  castShadows = true,
): WorldLandmarkArtifacts {
  const hwMat = new THREE.MeshStandardMaterial({ color: 0x3b4048, roughness: 0.92, metalness: 0.04 });
  const yellowLineMat = new THREE.MeshStandardMaterial({ color: 0xd9a83e, roughness: 0.82, polygonOffset: true, polygonOffsetFactor: -1 });
  const whiteLineMat = new THREE.MeshStandardMaterial({ color: 0xe5e7eb, roughness: 0.82, polygonOffset: true, polygonOffsetFactor: -1 });
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.8 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.45, metalness: 0.65 });

  // 1. Grand 6-Lane Expressway (NH-31, Z = -136) + Underground Mountain Tunnels + Outer Ring Highways
  const expWidth = EXPRESSWAY_HALF_WIDTH * 2;
  const totalExpLen = EXPRESSWAY_TUNNEL_EAST_END_X - EXPRESSWAY_TUNNEL_WEST_END_X + 12;
  const expDeck = new THREE.Mesh(new THREE.PlaneGeometry(totalExpLen, expWidth), hwMat);
  expDeck.rotation.x = -Math.PI / 2;
  expDeck.position.set(0, 0.012, EXPRESSWAY_Z);
  expDeck.receiveShadow = true;
  root.add(expDeck);
  solidHitMeshes.push(expDeck);

  const northRing = new THREE.Mesh(new THREE.PlaneGeometry(496, ROAD_HALF_WIDTH * 2), hwMat);
  northRing.rotation.x = -Math.PI / 2;
  northRing.position.set(0, 0.01, NORTH_RING_Z);
  root.add(northRing);
  solidHitMeshes.push(northRing);

  for (const ox of OUTER_ROAD_COORDS) {
    const outerNS = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_HALF_WIDTH * 2, 322), hwMat);
    outerNS.rotation.x = -Math.PI / 2;
    outerNS.position.set(ox, 0.01, -82);
    root.add(outerNS);
    solidHitMeshes.push(outerNS);
  }

  const medianDashGeo = new THREE.BoxGeometry(10, 0.62, 0.68);
  const laneDashGeo = new THREE.PlaneGeometry(4.2, 0.22);
  laneDashGeo.rotateX(-Math.PI / 2);
  for (const m of EXPRESSWAY_MEDIANS) {
    const jersey = new THREE.Mesh(medianDashGeo, concreteMat);
    jersey.position.set(m.x, 0.31, m.z);
    jersey.receiveShadow = true;
    root.add(jersey);
  }
  const openExpLen = EXPRESSWAY_TUNNEL_EAST_PORTAL_X - EXPRESSWAY_TUNNEL_WEST_PORTAL_X;
  for (let x = EXPRESSWAY_TUNNEL_WEST_PORTAL_X + 6; x <= EXPRESSWAY_TUNNEL_EAST_PORTAL_X - 6; x += 12) {
    for (const lo of [-6.4, -3.2, 3.2, 6.4]) {
      const dash = new THREE.Mesh(laneDashGeo, whiteLineMat);
      dash.position.set(x, 0.035, EXPRESSWAY_Z + lo);
      root.add(dash);
    }
  }
  for (const edgeZ of [EXPRESSWAY_Z - EXPRESSWAY_HALF_WIDTH + 0.5, EXPRESSWAY_Z + EXPRESSWAY_HALF_WIDTH - 0.5]) {
    const line = new THREE.Mesh(new THREE.PlaneGeometry(openExpLen, 0.28), yellowLineMat);
    line.rotation.x = -Math.PI / 2;
    line.position.set(0, 0.036, edgeZ);
    root.add(line);
  }

  // Illuminated West & East Underground Expressway Tunnels bored cleanly through flanking hills
  const tunAsphaltBase = makeTunnelAsphaltTexture();
  const makeTunRoadMat = (repU: number, repV: number) => {
    const tex = tunAsphaltBase.clone();
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repU, repV);
    tex.needsUpdate = true;
    return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.78, metalness: 0.08 });
  };
  const tunWallTexBase = makeTunnelWallTexture();
  const tunWallMat = new THREE.MeshStandardMaterial({
    map: (() => {
      const t = tunWallTexBase.clone();
      t.repeat.set(8, 1);
      t.needsUpdate = true;
      return t;
    })(),
    roughness: 0.82,
    side: THREE.DoubleSide,
  });
  const tunCeilMat = new THREE.MeshStandardMaterial({ color: 0x161d29, roughness: 0.92, side: THREE.DoubleSide });
  const tunRibMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.72, metalness: 0.25 });
  const tunWalkMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.78 });
  const tunStripMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3 });
  const tunCyanStripMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const tunCurbGlowMat = new THREE.MeshBasicMaterial({ color: 0x22d3ee });
  const tunStudAmberMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
  const tunStudWhiteMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
  const tunStudCyanMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const tunExitMat = new THREE.MeshBasicMaterial({ color: 0x22c55e });
  const tunSosMat = new THREE.MeshBasicMaterial({ color: 0xf97316 });
  const tunHazardTex = makeWarningStripeTexture('#f59e0b', '#111827');
  const tunHazardMat = new THREE.MeshStandardMaterial({ map: tunHazardTex, roughness: 0.55 });
  const tunHillMat = new THREE.MeshStandardMaterial({ color: 0x3b593c, roughness: 0.94, flatShading: true });
  const fanMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.45, metalness: 0.75 });
  const fanBladeMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.35, metalness: 0.8 });
  const fanRingMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const tunnelFanRotors: THREE.Object3D[] = [];

  const addJetFan = (px: number, py: number, pz: number, isNS: boolean) => {
    const fg = new THREE.Group();
    const housing = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.72, 2.2, 12, 1, true), fanMat);
    housing.material.side = THREE.DoubleSide;
    const ringF = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.05, 6, 14), fanRingMat);
    ringF.rotation.x = Math.PI / 2;
    ringF.position.y = 1.08;
    const ringB = ringF.clone();
    ringB.position.y = -1.08;

    const rotor = new THREE.Group();
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.5, 8), fanBladeMat);
    rotor.add(hub);
    for (let b = 0; b < 4; b++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 1.24), fanBladeMat);
      blade.rotation.y = (b * Math.PI) / 2;
      blade.rotation.x = 0.25;
      rotor.add(blade);
    }
    const spinPivot = new THREE.Group();
    rotor.rotation.z = Math.PI / 2;
    spinPivot.add(rotor);
    tunnelFanRotors.push(spinPivot);

    fg.add(housing, ringF, ringB, spinPivot);
    if (isNS) {
      fg.rotation.x = Math.PI / 2;
    } else {
      fg.rotation.z = Math.PI / 2;
    }
    fg.position.set(px, py, pz);
    root.add(fg);
  };

  const addSosAlcove = (px: number, pz: number, rotY: number) => {
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.68, 1.15, 0.24), new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.45 }));
    const light = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.22, 0.28), tunSosMat);
    light.position.y = 0.72;
    const grp = new THREE.Group();
    grp.add(box, light);
    grp.position.set(px, 2.0, pz);
    grp.rotation.y = rotY;
    root.add(grp);
  };

  const addTunnelPortalFacade = (
    portalX: number,
    portalZ: number,
    title: string,
    subtitle: string,
    facingSign: 1 | -1,
    accentColor = '#f59e0b',
  ) => {
    const halfW = EXPRESSWAY_TUNNEL_HALF_W;
    const h = EXPRESSWAY_TUNNEL_HEIGHT;
    const portalHeader = new THREE.Mesh(new THREE.BoxGeometry(2.6, 3.4, halfW * 2 + 5.8), concreteMat);
    portalHeader.position.set(portalX, h + 1.4, portalZ);
    const chevronBand = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.0, halfW * 2 + 2.2), tunHazardMat);
    chevronBand.position.set(portalX + facingSign * 1.25, h + 0.1, portalZ);
    root.add(portalHeader, chevronBand);
    for (const side of [-1, 1]) {
      const wing = new THREE.Mesh(new THREE.BoxGeometry(2.8, h + 3.1, 2.4), concreteMat);
      wing.position.set(portalX, (h + 3.1) * 0.5, portalZ + side * (halfW + 1.4));
      root.add(wing);
      const beacon = new THREE.Mesh(new THREE.BoxGeometry(0.24, 2.8, 0.24), tunCyanStripMat);
      beacon.position.set(portalX + facingSign * 1.38, 3.0, portalZ + side * (halfW + 0.35));
      root.add(beacon);
    }

    const pTex = makeBannerTexture('#0f172a', accentColor, '#38bdf8', title, subtitle);
    const pBack = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 2.6, 17.6),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5 }),
    );
    pBack.position.set(portalX + facingSign * 1.38, h + 2.0, portalZ);
    const pFace = new THREE.Mesh(
      new THREE.PlaneGeometry(17.4, 2.5),
      new THREE.MeshStandardMaterial({
        map: pTex,
        emissive: 0xffffff,
        emissiveMap: pTex,
        emissiveIntensity: 0.32,
        roughness: 0.35,
      }),
    );
    pFace.position.set(portalX + facingSign * 1.56, h + 2.0, portalZ);
    pFace.rotation.y = facingSign === 1 ? Math.PI / 2 : -Math.PI / 2;
    root.add(pBack, pFace);
  };

  const buildExpresswayTunnel = (
    portalX: number,
    endX: number,
    label: string,
    facingSign: 1 | -1,
    cornerTitle: string,
    cornerSubtitle: string,
    tunnelZ = EXPRESSWAY_Z,
    accentColor = '#f59e0b',
    portalSubtitle = '6-LANE UNDERGROUND · CLEARANCE 8.4M',
  ) => {
    const fullLength = Math.abs(endX - portalX);
    const halfW = EXPRESSWAY_TUNNEL_HALF_W;
    const h = EXPRESSWAY_TUNNEL_HEIGHT;
    const wallInnerX = endX + facingSign * halfW;
    const wallLength = Math.max(8, Math.abs(wallInnerX - portalX));
    const wallCenterX = (portalX + wallInnerX) * 0.5;
    const fullCenterX = (portalX + endX) * 0.5;

    const isSouthBank = tunnelZ === EXPRESSWAY_TUNNEL_SOUTH_Z;
    const roadY = isSouthBank ? 0.185 : 0.025;
    const markY = roadY + 0.025;
    const studY = roadY + 0.04;
    const walkCenterY = isSouthBank ? 0.34 : 0.18;
    const guideY = isSouthBank ? 0.56 : 0.42;

    // Rich dark textured tarmac floor strictly up to inner shaft edge (so corner decks never bury shaft markings)
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(wallLength + 1.0, halfW * 2 + 0.6),
      makeTunRoadMat(Math.max(1, wallLength / 18), 1),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(wallCenterX, roadY, tunnelZ);
    floor.receiveShadow = true;
    root.add(floor);
    solidHitMeshes.push(floor);

    for (const side of [-1, 1]) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(wallLength, h, 1.2), tunWallMat);
      wall.position.set(wallCenterX, h * 0.5, tunnelZ + side * (halfW + 0.4));
      root.add(wall);
      solidHitMeshes.push(wall);

      const walkway = new THREE.Mesh(new THREE.BoxGeometry(wallLength, 0.34, 1.15), tunWalkMat);
      walkway.position.set(wallCenterX, walkCenterY, tunnelZ + side * (halfW - 0.55));
      root.add(walkway);

      const stripe = new THREE.Mesh(new THREE.BoxGeometry(wallLength, 0.65, 0.14), tunHazardMat);
      stripe.position.set(wallCenterX, walkCenterY + 0.72, tunnelZ + side * (halfW - 0.18));
      root.add(stripe);
    }

    // Double-yellow centerline + solid white shoulder edge lines + dashed white lane dividers
    for (const offZ of [-0.28, 0.28]) {
      const centerLine = new THREE.Mesh(new THREE.PlaneGeometry(wallLength, 0.2), yellowLineMat);
      centerLine.rotation.x = -Math.PI / 2;
      centerLine.position.set(wallCenterX, markY, tunnelZ + offZ);
      root.add(centerLine);
    }
    for (const side of [-1, 1]) {
      const edgeLine = new THREE.Mesh(new THREE.PlaneGeometry(wallLength, 0.24), whiteLineMat);
      edgeLine.rotation.x = -Math.PI / 2;
      edgeLine.position.set(wallCenterX, markY, tunnelZ + side * (halfW - 1.45));
      root.add(edgeLine);
    }
    const dashGeo = new THREE.PlaneGeometry(4.2, 0.18);
    dashGeo.rotateX(-Math.PI / 2);
    const studGeo = new THREE.BoxGeometry(0.28, 0.06, 0.18);
    const segStep = 10;
    const minSegX = Math.min(portalX, wallInnerX) + 4;
    const maxSegX = Math.max(portalX, wallInnerX) - 4;
    for (let sx = minSegX; sx <= maxSegX; sx += segStep) {
      for (const lo of [-6.4, -3.2, 3.2, 6.4]) {
        const dash = new THREE.Mesh(dashGeo, whiteLineMat);
        dash.position.set(sx, markY, tunnelZ + lo);
        root.add(dash);
      }
      const cStud = new THREE.Mesh(studGeo, tunStudAmberMat);
      cStud.position.set(sx, studY, tunnelZ);
      root.add(cStud);
      const shoulderMat = isSouthBank ? tunStudCyanMat : tunStudWhiteMat;
      for (const side of [-1, 1]) {
        const sStud = new THREE.Mesh(studGeo, shoulderMat);
        sStud.position.set(sx, studY, tunnelZ + side * (halfW - 1.45));
        root.add(sStud);
      }
    }

    const ceilSlab = new THREE.Mesh(new THREE.BoxGeometry(fullLength, 1.4, halfW * 2 + 2.4), tunCeilMat);
    ceilSlab.position.set(fullCenterX, h + 0.7, tunnelZ);
    root.add(ceilSlab);

    const ribCount = Math.floor(wallLength / 12);
    for (let i = 0; i <= ribCount; i++) {
      const rx = portalX + (wallInnerX - portalX) * (i / Math.max(1, ribCount));
      const topRib = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.55, halfW * 2 + 0.4), tunRibMat);
      topRib.position.set(rx, h - 0.28, tunnelZ);
      root.add(topRib);
      for (const side of [-1, 1]) {
        const colRib = new THREE.Mesh(new THREE.BoxGeometry(0.9, h, 0.48), tunRibMat);
        colRib.position.set(rx, h * 0.5, tunnelZ + side * (halfW - 0.2));
        root.add(colRib);
      }

      if (i > 0 && i < ribCount) {
        const stripMat = isSouthBank ? tunCyanStripMat : tunStripMat;
        for (const lz of [-5.2, 5.2]) {
          const strip = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.18, 0.52), stripMat);
          strip.position.set(rx, h - 0.62, tunnelZ + lz);
          root.add(strip);
        }
        for (const side of [-1, 1]) {
          const guide = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.12, 0.18), tunCurbGlowMat);
          guide.position.set(rx, guideY, tunnelZ + side * (halfW - 1.05));
          root.add(guide);
        }
        if (i % 2 === 0) {
          for (const side of [-1, 1]) {
            const exitSign = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.45, 0.12), tunExitMat);
            exitSign.position.set(rx, 3.2, tunnelZ + side * (halfW - 0.22));
            root.add(exitSign);
          }
          addJetFan(rx, h - 1.35, tunnelZ, false);
        }
        if (i % 4 === 2) {
          addSosAlcove(rx, tunnelZ - (halfW - 0.28), 0);
        }
      }
    }

    addTunnelPortalFacade(portalX, tunnelZ, label, portalSubtitle, facingSign, accentColor);

    // Sculpted earthen cap strictly ON TOP of concrete tunnel roof (NEVER dips below ceiling or overhangs NS shafts!)
    const moundLen = Math.max(8, wallLength - 6);
    const moundGeo = new THREE.BoxGeometry(moundLen, 6.0, halfW * 2 + 4, 8, 1, 6);
    const mPos = moundGeo.attributes.position;
    for (let vi = 0; vi < mPos.count; vi++) {
      const mx = mPos.getX(vi);
      const my = mPos.getY(vi);
      const mz = mPos.getZ(vi);
      const nz = Math.abs(mz) / (halfW + 2);
      const zCurve = Math.max(0, 1 - Math.pow(nz, 1.8));
      const nx = (mx * -facingSign + moundLen * 0.5) / moundLen;
      const xRise = Math.max(0.25, Math.min(1, 0.35 + Math.max(0, nx) * 0.8));
      if (my > 0) {
        mPos.setY(vi, -2.6 + zCurve * 8.2 * xRise);
      } else {
        // Keep base flush on top of ceiling slab (world y = h + 1.4 = 9.8 -> local y = -3.0 when mesh.y = h + 4.4)
        mPos.setY(vi, -3.0);
      }
    }
    moundGeo.computeVertexNormals();
    const mound = new THREE.Mesh(moundGeo, tunHillMat);
    mound.position.set(wallCenterX, h + 4.4, tunnelZ);
    root.add(mound);

    const cornerSignTex = makeBannerTexture('#0f172a', accentColor, '#38bdf8', cornerTitle, cornerSubtitle);
    const cornerBoard = new THREE.Mesh(
      new THREE.PlaneGeometry(16, 2.8),
      new THREE.MeshStandardMaterial({
        map: cornerSignTex,
        emissive: 0xffffff,
        emissiveMap: cornerSignTex,
        emissiveIntensity: 0.62,
        roughness: 0.35,
      }),
    );
    cornerBoard.position.set(endX + facingSign * (halfW - 1.15) * -1, 5.0, tunnelZ);
    cornerBoard.rotation.y = facingSign === 1 ? Math.PI / 2 : -Math.PI / 2;
    const cornerArrow = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.0, halfW * 1.4), tunHazardMat);
    cornerArrow.position.set(endX + facingSign * (halfW - 1.05) * -1, 1.9, tunnelZ);
    root.add(cornerBoard, cornerArrow);
  };

  buildExpresswayTunnel(
    EXPRESSWAY_TUNNEL_WEST_PORTAL_X,
    EXPRESSWAY_TUNNEL_WEST_END_X,
    'NH-31 WEST → EAST TUNNEL',
    1,
    'NORTH TUNNEL →',
    'TO EAST NH-31 & AIRPORT RD · 8.4M',
  );
  buildExpresswayTunnel(
    EXPRESSWAY_TUNNEL_EAST_PORTAL_X,
    EXPRESSWAY_TUNNEL_EAST_END_X,
    'NH-31 EAST → AIRPORT RD & NORTH',
    -1,
    '← NORTH  ·  AIRPORT RD →',
    'SUB-RIVER TUNNEL TO AIRPORT GATES',
  );
  buildExpresswayTunnel(
    EXPRESSWAY_TUNNEL_SOUTH_PORTAL_X,
    EXPRESSWAY_TUNNEL_EAST_END_X,
    'AIRPORT ROAD ↔ NH-31 TUNNEL',
    -1,
    '← TO NH-31 EXPRESSWAY',
    'UNDER GANGA RIVER · NORTH RING · 8.4M',
    EXPRESSWAY_TUNNEL_SOUTH_Z,
    '#38bdf8',
    'TO AIRPORT GATES (OUTSIDE BOUNDARY) · 8.4M',
  );

  // Blue highway gantry on South Bank Road (z=196, x=212) guiding exiting tunnel traffic cleanly to the 3 Airport Gates
  root.add(
    buildSignGantry(
      'PATNA AIRPORT APPROACH RD',
      '← EAST CARGO GATE  ·  MAIN TERMINAL  ·  WEST HANGAR',
      EXPRESSWAY_HALF_WIDTH * 2 + 2,
      '#0c4a6e',
      '#38bdf8',
      212,
      SOUTH_BANK_ROAD_Z,
      Math.PI / 2,
    ),
  );

  const addConnectorWallSegment = (
    fixedAxisPos: number,
    segStart: number,
    segEnd: number,
    isNS: boolean,
    side: -1 | 1,
  ) => {
    const segLen = Math.abs(segEnd - segStart);
    if (segLen < 1.0) return;
    const segMid = (segStart + segEnd) * 0.5;
    const halfW = EXPRESSWAY_TUNNEL_HALF_W;
    const h = EXPRESSWAY_TUNNEL_HEIGHT;

    const wall = new THREE.Mesh(
      new THREE.BoxGeometry(isNS ? 1.2 : segLen, h, isNS ? segLen : 1.2),
      tunWallMat,
    );
    wall.position.set(
      isNS ? fixedAxisPos + side * (halfW + 0.4) : segMid,
      h * 0.5,
      isNS ? segMid : fixedAxisPos + side * (halfW + 0.4),
    );
    root.add(wall);
    solidHitMeshes.push(wall);

    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(isNS ? 0.14 : segLen, 0.65, isNS ? segLen : 0.14),
      tunHazardMat,
    );
    stripe.position.set(
      isNS ? fixedAxisPos + side * (halfW - 0.16) : segMid,
      0.92,
      isNS ? segMid : fixedAxisPos + side * (halfW - 0.16),
    );
    root.add(stripe);

    const walk = new THREE.Mesh(
      new THREE.BoxGeometry(isNS ? 1.0 : segLen, 0.34, isNS ? segLen : 1.0),
      tunWalkMat,
    );
    walk.position.set(
      isNS ? fixedAxisPos + side * (halfW - 0.5) : segMid,
      0.17,
      isNS ? segMid : fixedAxisPos + side * (halfW - 0.5),
    );
    root.add(walk);
  };

  const buildConnectorTunnel = (
    x1: number,
    z1: number,
    x2: number,
    z2: number,
    isNS: boolean,
    innerGapZs: number[] = [],
  ) => {
    const cx = (x1 + x2) * 0.5;
    const cz = (z1 + z2) * 0.5;
    const minCoord = isNS ? Math.min(z1, z2) : Math.min(x1, x2);
    const maxCoord = isNS ? Math.max(z1, z2) : Math.max(x1, x2);
    const len = maxCoord - minCoord;
    const halfW = EXPRESSWAY_TUNNEL_HALF_W;
    const h = EXPRESSWAY_TUNNEL_HEIGHT;

    const isEastSubRiverShaft = isNS && cx > 0;
    const flatMaxZ = isEastSubRiverShaft ? 160 : maxCoord + halfW + 1;
    const floorLen = isNS ? flatMaxZ - (minCoord - halfW - 1) : len + halfW * 2 + 2;
    const floorCenterZ = isNS ? (minCoord - halfW - 1 + flatMaxZ) * 0.5 : cz;
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(isNS ? halfW * 2 + 2 : floorLen, isNS ? floorLen : halfW * 2 + 2),
      makeTunRoadMat(isNS ? 1 : Math.max(1, floorLen / 18), isNS ? Math.max(1, floorLen / 18) : 1),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(cx, 0.025, floorCenterZ);
    floor.receiveShadow = true;
    root.add(floor);
    solidHitMeshes.push(floor);

    // Smooth 25m sloped ramp (z=160 y=0.025 -> z=185 y=0.185) + flat SE corner deck (z=185..207 y=0.185)
    // stays safely above southLand (y=0.08) and meets South Bank Road (y=0.18) with zero seam or buried lines!
    if (isEastSubRiverShaft) {
      const rampGeo = new THREE.PlaneGeometry(halfW * 2 + 1.6, 25, 1, 1);
      rampGeo.rotateX(-Math.PI / 2);
      const rPos = rampGeo.attributes.position;
      for (let vi = 0; vi < rPos.count; vi++) {
        const vz = rPos.getZ(vi);
        rPos.setY(vi, vz < 0 ? 0.025 : 0.185);
      }
      rampGeo.computeVertexNormals();
      const rampMesh = new THREE.Mesh(rampGeo, makeTunRoadMat(1, 1.4));
      rampMesh.position.set(cx, 0, 172.5);
      rampMesh.receiveShadow = true;
      root.add(rampMesh);
      solidHitMeshes.push(rampMesh);

      const seCornerDeck = new THREE.Mesh(
        new THREE.PlaneGeometry(halfW * 2 + 1.8, halfW * 2 + 1.8),
        makeTunRoadMat(1, 1.2),
      );
      seCornerDeck.rotation.x = -Math.PI / 2;
      seCornerDeck.position.set(cx, 0.185, maxCoord);
      seCornerDeck.receiveShadow = true;
      root.add(seCornerDeck);
      solidHitMeshes.push(seCornerDeck);
    }

    const ceil = new THREE.Mesh(
      new THREE.BoxGeometry(isNS ? halfW * 2 + 2.8 : len + halfW * 2 + 2.8, 1.4, isNS ? len + halfW * 2 + 2.8 : halfW * 2 + 2.8),
      tunCeilMat,
    );
    ceil.position.set(cx, h + 0.7, cz);
    root.add(ceil);

    for (const side of [-1, 1] as const) {
      const outerSide = (isNS && cx < 0 && side === -1) || (isNS && cx > 0 && side === 1) || (!isNS && side === -1);
      if (outerSide) {
        addConnectorWallSegment(isNS ? cx : cz, minCoord - halfW - 0.6, maxCoord + halfW + 0.6, isNS, side);
      } else if (isNS && innerGapZs.length > 0) {
        const sortedGaps = [...innerGapZs].sort((a, b) => a - b);
        let cursor = minCoord + halfW;
        for (const gz of sortedGaps) {
          addConnectorWallSegment(cx, cursor, gz - halfW, true, side);
          cursor = gz + halfW;
        }
        addConnectorWallSegment(cx, cursor, maxCoord - halfW, true, side);
      } else {
        addConnectorWallSegment(isNS ? cx : cz, minCoord + halfW, maxCoord - halfW, isNS, side);
      }
    }

    // Crisp double-yellow centerline + white dashed lane dividers + solid shoulder edge lines + cat's-eye studs
    const lineEnd = isEastSubRiverShaft ? 159 : maxCoord - halfW;
    const lineStart = minCoord + halfW;
    const fullLineLen = Math.max(8, lineEnd - lineStart);
    const lineMid = (lineStart + lineEnd) * 0.5;
    for (const off of [-0.28, 0.28]) {
      const dbl = new THREE.Mesh(
        new THREE.PlaneGeometry(isNS ? 0.2 : fullLineLen, isNS ? fullLineLen : 0.2),
        yellowLineMat,
      );
      dbl.rotation.x = -Math.PI / 2;
      dbl.position.set(isNS ? cx + off : lineMid, 0.052, isNS ? lineMid : cz + off);
      root.add(dbl);
    }
    for (const side of [-1, 1]) {
      const edgeOff = side * (halfW - 1.45);
      const edge = new THREE.Mesh(
        new THREE.PlaneGeometry(isNS ? 0.24 : fullLineLen, isNS ? fullLineLen : 0.24),
        whiteLineMat,
      );
      edge.rotation.x = -Math.PI / 2;
      edge.position.set(isNS ? cx + edgeOff : lineMid, 0.052, isNS ? lineMid : cz + edgeOff);
      root.add(edge);
    }
    const cDashGeo = new THREE.PlaneGeometry(isNS ? 0.18 : 4.2, isNS ? 4.2 : 0.18);
    cDashGeo.rotateX(-Math.PI / 2);
    const cStudGeo = new THREE.BoxGeometry(isNS ? 0.18 : 0.28, 0.06, isNS ? 0.28 : 0.18);
    for (let s = lineStart + 6; s <= lineEnd - 4; s += 12) {
      const px = isNS ? cx : s;
      const pz = isNS ? s : cz;
      const underWater = isEastSubRiverShaft && pz >= OCEAN_START_Z && pz <= RIVER_END_Z;
      for (const lo of [-6.4, -3.2, 3.2, 6.4]) {
        const dash = new THREE.Mesh(cDashGeo, whiteLineMat);
        dash.position.set(isNS ? px + lo : px, 0.052, isNS ? pz : pz + lo);
        root.add(dash);
      }
      const cStud = new THREE.Mesh(cStudGeo, underWater ? tunStudCyanMat : tunStudAmberMat);
      cStud.position.set(px, 0.065, pz);
      root.add(cStud);
      for (const side of [-1, 1]) {
        const sStud = new THREE.Mesh(cStudGeo, underWater ? tunStudCyanMat : tunStudWhiteMat);
        sStud.position.set(isNS ? px + side * (halfW - 1.45) : px, 0.065, isNS ? pz : pz + side * (halfW - 1.45));
        root.add(sStud);
      }
    }

    const step = isNS ? 16 : 24;
    const count = Math.max(2, Math.floor(len / step));
    let placedUnderRiverSignN = false;
    let placedUnderRiverSignS = false;

    for (let i = 0; i <= count; i++) {
      const t = i / count;
      const px = x1 + (x2 - x1) * t;
      const pz = z1 + (z2 - z1) * t;
      const isUnderRiver = isNS && cx > 0 && pz >= OCEAN_START_Z && pz <= RIVER_END_Z;

      const rib = new THREE.Mesh(
        new THREE.BoxGeometry(isNS ? halfW * 2 + 0.4 : 0.9, 0.55, isNS ? 0.9 : halfW * 2 + 0.4),
        tunRibMat,
      );
      rib.position.set(px, h - 0.28, pz);
      root.add(rib);

      if (i > 0 && i < count) {
        const sMat = isUnderRiver ? tunCyanStripMat : tunStripMat;
        for (const lo of [-5.2, 5.2]) {
          const strip = new THREE.Mesh(
            new THREE.BoxGeometry(isNS ? 0.48 : 6.2, 0.16, isNS ? 6.2 : 0.48),
            sMat,
          );
          strip.position.set(isNS ? px + lo : px, h - 0.62, isNS ? pz : pz + lo);
          root.add(strip);
        }
        for (const side of [-1, 1]) {
          const guide = new THREE.Mesh(
            new THREE.BoxGeometry(isNS ? 0.18 : 0.85, 0.12, isNS ? 0.85 : 0.18),
            tunCurbGlowMat,
          );
          guide.position.set(isNS ? px + side * (halfW - 1.05) : px, 0.42, isNS ? pz : pz + side * (halfW - 1.05));
          root.add(guide);
        }

        if (isUnderRiver && !placedUnderRiverSignN && pz >= OCEAN_START_Z + 6) {
          placedUnderRiverSignN = true;
          const urTex = makeBannerTexture('#082f49', '#38bdf8', '#fde047', 'UNDER GANGA RIVER · -12M', 'AIRPORT GATES AHEAD · KEEP LANE');
          const urBoard = new THREE.Mesh(
            new THREE.PlaneGeometry(14, 2.2),
            new THREE.MeshStandardMaterial({ map: urTex, emissive: 0x38bdf8, emissiveMap: urTex, emissiveIntensity: 0.55 }),
          );
          urBoard.position.set(px, h - 2.1, pz);
          urBoard.rotation.y = Math.PI;
          root.add(urBoard);
        }
        if (isUnderRiver && !placedUnderRiverSignS && pz >= RIVER_END_Z - 26) {
          placedUnderRiverSignS = true;
          const urTex = makeBannerTexture('#082f49', '#38bdf8', '#fde047', 'UNDER GANGA RIVER · -12M', '↑ NH-31 EXPRESSWAY & NORTH RING');
          const urBoard = new THREE.Mesh(
            new THREE.PlaneGeometry(14, 2.2),
            new THREE.MeshStandardMaterial({ map: urTex, emissive: 0x38bdf8, emissiveMap: urTex, emissiveIntensity: 0.55 }),
          );
          urBoard.position.set(px, h - 2.1, pz);
          root.add(urBoard);
        }

        if (i % 2 === 0) {
          addJetFan(px, h - 1.35, pz, isNS);
          const exitS = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.45, 1.1), tunExitMat);
          exitS.position.set(
            isNS ? px + (cx < 0 ? -halfW + 0.25 : halfW - 0.25) : px,
            3.2,
            isNS ? pz : pz - halfW + 0.25,
          );
          if (!isNS) exitS.rotation.y = Math.PI / 2;
          root.add(exitS);
        }
        if (i % 4 === 2) {
          addSosAlcove(
            isNS ? px + (cx < 0 ? -halfW + 0.28 : halfW - 0.28) : px,
            isNS ? pz : pz - halfW + 0.28,
            isNS ? (cx < 0 ? Math.PI / 2 : -Math.PI / 2) : 0,
          );
        }
      }
    }
  };

  buildConnectorTunnel(
    EXPRESSWAY_TUNNEL_WEST_END_X,
    EXPRESSWAY_TUNNEL_NORTH_Z,
    EXPRESSWAY_TUNNEL_WEST_END_X,
    EXPRESSWAY_Z,
    true,
  );
  buildConnectorTunnel(
    EXPRESSWAY_TUNNEL_EAST_END_X,
    EXPRESSWAY_TUNNEL_NORTH_Z,
    EXPRESSWAY_TUNNEL_EAST_END_X,
    EXPRESSWAY_TUNNEL_SOUTH_Z,
    true,
    [EXPRESSWAY_Z],
  );
  buildConnectorTunnel(
    EXPRESSWAY_TUNNEL_WEST_END_X,
    EXPRESSWAY_TUNNEL_NORTH_Z,
    EXPRESSWAY_TUNNEL_EAST_END_X,
    EXPRESSWAY_TUNNEL_NORTH_Z,
    false,
  );

  // Watertight south end-cap wall at SW corner (x=-388, z=-125.1) so valley/sky NEVER leaks into the West tunnel bend!
  const westSouthEndCapWall = new THREE.Mesh(
    new THREE.BoxGeometry(EXPRESSWAY_TUNNEL_HALF_W * 2 + 2.4, EXPRESSWAY_TUNNEL_HEIGHT, 1.2),
    tunWallMat,
  );
  westSouthEndCapWall.position.set(
    EXPRESSWAY_TUNNEL_WEST_END_X,
    EXPRESSWAY_TUNNEL_HEIGHT * 0.5,
    EXPRESSWAY_Z + EXPRESSWAY_TUNNEL_HALF_W + 0.4,
  );
  root.add(westSouthEndCapWall);
  solidHitMeshes.push(westSouthEndCapWall);

  const westSouthEndStripe = new THREE.Mesh(
    new THREE.BoxGeometry(EXPRESSWAY_TUNNEL_HALF_W * 2 + 0.8, 0.65, 0.14),
    tunHazardMat,
  );
  westSouthEndStripe.position.set(
    EXPRESSWAY_TUNNEL_WEST_END_X,
    0.92,
    EXPRESSWAY_Z + EXPRESSWAY_TUNNEL_HALF_W - 0.16,
  );
  root.add(westSouthEndStripe);

  const westTurnTex = makeBannerTexture('#0f172a', '#f59e0b', '#38bdf8', '↑ NORTH MOUNTAIN TUNNEL', 'TO EAST NH-31 & AIRPORT RD');
  const westTurnSign = new THREE.Mesh(
    new THREE.PlaneGeometry(14.5, 2.5),
    new THREE.MeshStandardMaterial({ map: westTurnTex, emissive: 0xf59e0b, emissiveMap: westTurnTex, emissiveIntensity: 0.55 }),
  );
  westTurnSign.position.set(EXPRESSWAY_TUNNEL_WEST_END_X, 5.2, EXPRESSWAY_Z + EXPRESSWAY_TUNNEL_HALF_W - 0.65);
  westTurnSign.rotation.y = Math.PI;
  root.add(westTurnSign);

  // Watertight south end-cap wall at z = 206.9 (strictly NORTH of Airport fence z=212!)
  const southEndCapWall = new THREE.Mesh(
    new THREE.BoxGeometry(EXPRESSWAY_TUNNEL_HALF_W * 2 + 2.4, EXPRESSWAY_TUNNEL_HEIGHT, 1.2),
    tunWallMat,
  );
  southEndCapWall.position.set(
    EXPRESSWAY_TUNNEL_EAST_END_X,
    EXPRESSWAY_TUNNEL_HEIGHT * 0.5,
    EXPRESSWAY_TUNNEL_SOUTH_Z + EXPRESSWAY_TUNNEL_HALF_W + 0.4,
  );
  root.add(southEndCapWall);
  solidHitMeshes.push(southEndCapWall);

  const southEndStripe = new THREE.Mesh(
    new THREE.BoxGeometry(EXPRESSWAY_TUNNEL_HALF_W * 2 + 0.8, 0.65, 0.14),
    tunHazardMat,
  );
  southEndStripe.position.set(
    EXPRESSWAY_TUNNEL_EAST_END_X,
    1.08,
    EXPRESSWAY_TUNNEL_SOUTH_Z + EXPRESSWAY_TUNNEL_HALF_W - 0.16,
  );
  root.add(southEndStripe);

  const airTurnTex = makeBannerTexture('#082f49', '#38bdf8', '#facc15', 'PATNA AIRPORT GATES →', 'TURN RIGHT ONTO SOUTH BANK ROAD');
  const airTurnSign = new THREE.Mesh(
    new THREE.PlaneGeometry(14.5, 2.5),
    new THREE.MeshStandardMaterial({ map: airTurnTex, emissive: 0x38bdf8, emissiveMap: airTurnTex, emissiveIntensity: 0.62 }),
  );
  airTurnSign.position.set(EXPRESSWAY_TUNNEL_EAST_END_X, 5.2, EXPRESSWAY_TUNNEL_SOUTH_Z + EXPRESSWAY_TUNNEL_HALF_W - 0.65);
  airTurnSign.rotation.y = Math.PI;
  root.add(airTurnSign);

  root.add(
    buildSignGantry(
      'PATNA EXPRESSWAY · NH-31',
      '← WEST TUNNEL & BAZAAR   ↑ STATION   AIRPORT →',
      expWidth + 2,
      '#0c4a6e',
      '#f59e0b',
      -48,
      EXPRESSWAY_Z,
      Math.PI / 2,
    ),
  );
  root.add(
    buildSignGantry(
      'PATNA EXPRESSWAY (6-LANE)',
      '↑ RAILWAY STATION   |   EAST TUNNEL & BRIDGES →',
      expWidth + 2,
      '#0c4a6e',
      '#f59e0b',
      48,
      EXPRESSWAY_Z,
      -Math.PI / 2,
    ),
  );

  // 2. Railway Corridor, Working Level Crossings, Patna Junction & Live Train
  const ballastMat = new THREE.MeshStandardMaterial({ color: 0x6b645c, roughness: 0.96 });
  const sleeperMat = new THREE.MeshStandardMaterial({ color: 0x452f1d, roughness: 0.92 });
  const railMetalMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.28, metalness: 0.88 });

  const ballast = new THREE.Mesh(new THREE.BoxGeometry(640, 0.26, 6.8), ballastMat);
  ballast.position.set(0, 0.13, RAILWAY_Z);
  ballast.receiveShadow = true;
  root.add(ballast);

  for (const rz of [RAILWAY_Z - 1.15, RAILWAY_Z + 1.15]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(640, 0.22, 0.2), railMetalMat);
    rail.position.set(0, 0.34, rz);
    root.add(rail);
  }

  const sleeperGeo = new THREE.BoxGeometry(0.42, 0.14, 3.8);
  const sleeperCount = 320;
  const sleepers = new THREE.InstancedMesh(sleeperGeo, sleeperMat, sleeperCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < sleeperCount; i++) {
    dummy.position.set(-318 + i * 2.0, 0.25, RAILWAY_Z);
    dummy.updateMatrix();
    sleepers.setMatrixAt(i, dummy.matrix);
  }
  sleepers.instanceMatrix.needsUpdate = true;
  root.add(sleepers);

  const tunnelMat = new THREE.MeshStandardMaterial({ color: 0x374151, roughness: 0.88 });
  const portalBlack = new THREE.MeshBasicMaterial({ color: 0x090d16 });
  for (const px of [-319, 319]) {
    const arch = new THREE.Mesh(new THREE.BoxGeometry(4, 9.2, 11), tunnelMat);
    arch.position.set(px, 4.6, RAILWAY_Z);
    const hole = new THREE.Mesh(new THREE.BoxGeometry(4.2, 6.2, 6.0), portalBlack);
    hole.position.set(px, 3.1, RAILWAY_Z);
    root.add(arch, hole);
  }

  const platMat = new THREE.MeshStandardMaterial({ color: 0xcbc5bb, roughness: 0.84 });
  const platW = STATION_PLATFORM_HALF_W * 2;
  const platform = new THREE.Mesh(new THREE.BoxGeometry(platW, 1.05, 8.6), platMat);
  platform.position.set(STATION_X, 0.52, RAILWAY_Z - 7.8);
  platform.receiveShadow = true;
  root.add(platform);
  solidHitMeshes.push(platform);

  const safetyStripe = new THREE.Mesh(new THREE.BoxGeometry(platW, 0.06, 0.48), yellowLineMat);
  safetyStripe.position.set(STATION_X, 1.07, RAILWAY_Z - 3.9);
  root.add(safetyStripe);

  const canopy = new THREE.Mesh(
    new THREE.BoxGeometry(platW - 6, 0.42, 8.2),
    new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.46, metalness: 0.44 }),
  );
  canopy.position.set(STATION_X, 6.2, RAILWAY_Z - 7.6);
  root.add(canopy);
  const canopyTrim = new THREE.Mesh(
    new THREE.BoxGeometry(platW - 5.6, 0.22, 0.24),
    new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.4 }),
  );
  canopyTrim.position.set(STATION_X, 6.1, RAILWAY_Z - 3.45);
  root.add(canopyTrim);

  for (const px of [-48, -36, -24, -12, 0]) {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 5.2, 8), steelMat);
    pillar.position.set(px, 3.6, RAILWAY_Z - 7.6);
    root.add(pillar);
    const bench = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 0.55, 0.85),
      new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.82 }),
    );
    bench.position.set(px + 4, 1.32, RAILWAY_Z - 8.4);
    root.add(bench);
  }
  const stnSignTex = makeBannerTexture(
    '#facc15',
    '#18181b',
    '#ea580c',
    'PATNA JUNCTION',
    'PLATFORM 1 · EXPRESS LINE',
  );
  const stnSign = new THREE.Mesh(
    new THREE.BoxGeometry(11.8, 2.5, 0.28),
    new THREE.MeshStandardMaterial({
      map: stnSignTex,
      emissive: 0xffffff,
      emissiveMap: stnSignTex,
      emissiveIntensity: 0.28,
      roughness: 0.36,
    }),
  );
  stnSign.position.set(STATION_X, 7.0, RAILWAY_Z - 3.6);
  root.add(stnSign);

  // Digital Train Departure LED Board + Station Clock on Platform
  const ledTex = makeBannerTexture('#0f172a', '#38bdf8', '#facc15', '12309 RAJDHANI EXP', 'PF-1 · ON TIME · NEXT: HOWRAH', 512, 160);
  const ledBoard = new THREE.Mesh(
    new THREE.BoxGeometry(5.6, 1.65, 0.22),
    new THREE.MeshStandardMaterial({ map: ledTex, emissive: 0x38bdf8, emissiveMap: ledTex, emissiveIntensity: 0.35 }),
  );
  ledBoard.position.set(STATION_X - 16, 4.4, RAILWAY_Z - 5.2);
  root.add(ledBoard);

  const clockRim = new THREE.Mesh(
    new THREE.CylinderGeometry(0.85, 0.85, 0.22, 20),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0xfef9c3, emissiveIntensity: 0.28 }),
  );
  clockRim.rotation.x = Math.PI / 2;
  clockRim.position.set(STATION_X + 16, 4.6, RAILWAY_Z - 5.2);
  root.add(clockRim);

  // Railway Track Boundary Walls (Yellow-Black Striped Safety Barriers + Posts + Warning Boards)
  const railStripeTex = makeWarningStripeTexture('#eab308', '#18181b');
  buildFenceGeometry(root, RAILWAY_BOUNDARY_SEGMENTS, {
    baseY: 0,
    wallHeight: 0.9,
    totalHeight: 2.05,
    stripeTex: railStripeTex,
    wallColor: 0xeab308,
    railColor: 0x475569,
    postColor: 0x334155,
    postSpacing: 12,
    thickness: 0.48,
  });

  // Patna Junction Station Compound Boundary Wall + Grand North Entrance Arch
  buildFenceGeometry(root, STATION_BOUNDARY_SEGMENTS, {
    baseY: 0,
    wallHeight: 1.05,
    totalHeight: 2.5,
    wallColor: 0xf2dfc8,
    railColor: 0x1e3a5f,
    postColor: 0xea580c,
    postSpacing: 9,
    thickness: 0.72,
    capColor: 0xfacc15,
  });
  root.add(
    buildSignGantry(
      'PATNA JUNCTION',
      'MAIN ENTRANCE · PLATFORM 1 · TAXI & DROP-OFF',
      18.6,
      '#7c2d12',
      '#facc15',
      STATION_X,
      -221,
      0,
    ),
  );

  // Overhead Electric Traction Catenary Masts & Wires (OHE) along railway corridor
  const oheWireMat = new THREE.MeshBasicMaterial({ color: 0x1e293b });
  const oheWire = new THREE.Mesh(new THREE.BoxGeometry(636, 0.06, 0.06), oheWireMat);
  oheWire.position.set(0, 5.45, RAILWAY_Z);
  const oheMessenger = new THREE.Mesh(new THREE.BoxGeometry(636, 0.05, 0.05), oheWireMat);
  oheMessenger.position.set(0, 6.25, RAILWAY_Z);
  root.add(oheWire, oheMessenger);
  for (const mx of RAILWAY_OHE_MAST_XS) {
    const mast = new THREE.Mesh(new THREE.BoxGeometry(0.32, 6.8, 0.32), steelMat);
    mast.position.set(mx, 3.4, RAILWAY_Z + 3.9);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 4.4), steelMat);
    arm.position.set(mx, 6.1, RAILWAY_Z + 1.8);
    root.add(mast, arm);
  }

  // Paved Asphalt Level Crossing Aprons + Warning Signs at every connecting road
  const crossingMat = new THREE.MeshStandardMaterial({ color: 0x2f343d, roughness: 0.88 });
  const crossingGates: CrossingGateRig[] = [];
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.6 });
  for (const cx of RAIL_CROSSING_XS) {
    const apronSlab = new THREE.Mesh(new THREE.BoxGeometry(14.6, 0.28, 9.6), crossingMat);
    apronSlab.position.set(cx, 0.145, RAILWAY_Z);
    apronSlab.receiveShadow = true;
    root.add(apronSlab);
    solidHitMeshes.push(apronSlab);

    for (const bx of [-5.2, -2.6, 0, 2.6, 5.2]) {
      const boxMark = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 8.2), yellowLineMat);
      boxMark.rotation.x = -Math.PI / 2;
      boxMark.position.set(cx + bx, 0.295, RAILWAY_Z);
      root.add(boxMark);
    }

    root.add(
      buildBoundarySign('RAILWAY CROSSING', 'STOP · LOOK · NO TRESPASSING', '#991b1b', '#fef08a', cx + 11.4, 0, RAILWAY_Z + 5.6, 0, 2.3),
    );
    root.add(
      buildBoundarySign('RAILWAY CROSSING', 'STOP · LOOK · NO TRESPASSING', '#991b1b', '#fef08a', cx - 11.4, 0, RAILWAY_Z - 5.6, Math.PI, 2.3),
    );

    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0x7f1d1d,
      emissive: 0xef4444,
      emissiveIntensity: 0.1,
    });
    const makePost = (px: number, pz: number, sideSign: number) => {
      const pGroup = new THREE.Group();
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.45, 2.8, 0.45), steelMat);
      post.position.y = 1.4;
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 10), bulbMat);
      bulb.position.y = 3.05;
      const pivot = new THREE.Object3D();
      pivot.position.set(0, 1.35, 0);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.22, 0.22), stripeMat);
      arm.position.set(-sideSign * 3.6, 0, 0);
      const redTip = new THREE.Mesh(
        new THREE.BoxGeometry(1.4, 0.25, 0.25),
        new THREE.MeshStandardMaterial({ color: 0xdc2626 }),
      );
      redTip.position.set(-sideSign * 6.4, 0, 0);
      pivot.add(arm, redTip);
      pGroup.add(post, bulb, pivot);
      pGroup.position.set(px, 0, pz);
      root.add(pGroup);
      return pivot;
    };

    const armLeft = makePost(cx - 7.8, RAILWAY_Z + 4.4, -1);
    const armRight = makePost(cx + 7.8, RAILWAY_Z - 4.4, 1);
    crossingGates.push({ x: cx, armLeft, armRight, bulbMat });
  }

  const trainBuilt = buildExpressTrain();
  trainBuilt.group.position.set(-155, 0, RAILWAY_Z);
  root.add(trainBuilt.group);

  // 3. Lively Patna Bazaar Market Square — two raised sandstone promenades flanking the open z=-24 boulevard
  const marketPadMat = new THREE.MeshStandardMaterial({ color: 0xc59a72, roughness: 0.9 });
  const marketPadNorth = new THREE.Mesh(
    new THREE.BoxGeometry(MARKET_HALF_W * 2, 0.14, 15.0),
    marketPadMat,
  );
  marketPadNorth.position.set(MARKET_CENTER.x, 0.06, -38.5);
  marketPadNorth.receiveShadow = true;
  const marketPadSouth = new THREE.Mesh(
    new THREE.BoxGeometry(MARKET_HALF_W * 2, 0.14, 31.0),
    marketPadMat,
  );
  marketPadSouth.position.set(MARKET_CENTER.x, 0.06, -1.5);
  marketPadSouth.receiveShadow = true;
  root.add(marketPadNorth, marketPadSouth);
  solidHitMeshes.push(marketPadNorth, marketPadSouth);

  const gateTex = makeBannerTexture(
    '#9a3412',
    '#fde68a',
    '#facc15',
    'PATNA BAZAAR',
    'CHAI · SILKS · SPICES · FRESH MARKET',
  );
  const gatePostL = new THREE.Mesh(
    new THREE.BoxGeometry(1.4, 6.8, 1.4),
    new THREE.MeshStandardMaterial({ color: 0x7c2d12 }),
  );
  gatePostL.position.set(MARKET_CENTER.x + MARKET_HALF_W - 1, 3.4, -24 - 9.2);
  const gatePostR = gatePostL.clone();
  gatePostR.position.z = -24 + 9.2;
  const gateBoard = new THREE.Mesh(
    new THREE.BoxGeometry(0.65, 2.8, 19.8),
    new THREE.MeshStandardMaterial({ map: gateTex, roughness: 0.45 }),
  );
  gateBoard.position.set(MARKET_CENTER.x + MARKET_HALF_W - 1, 7.6, -24);
  root.add(gatePostL, gatePostR, gateBoard);

  const marketVendors: THREE.Object3D[] = [];
  const marketVendorRigs: HumanoidRig[] = [];
  for (let i = 0; i < MARKET_STALLS.length; i++) {
    const built = buildMarketStall(MARKET_STALLS[i], i, textures.contactShadowMap);
    root.add(built.group);
    marketVendors.push(built.vendor);
    marketVendorRigs.push(built.vendorRig);
  }

  // Festive overhead market lights stretched cleanly ABOVE the z=-24 bazaar boulevard & rush traffic
  const stringLightMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  const wireMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 });
  const bulbGeo = new THREE.SphereGeometry(0.16, 6, 6);
  for (const px of MARKET_FEST_POLES_XS) {
    for (const pz of [-32.2, -15.8]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 6.0, 6), wireMat);
      pole.position.set(px, 3.0, pz);
      root.add(pole);
    }
    const wirePts: THREE.Vector3[] = [];
    for (let z = -32.2; z <= -15.8; z += 1.64) {
      const t = Math.max(0, Math.min(1, (z + 32.2) / 16.4));
      const sag = Math.sin(t * Math.PI) * 0.52;
      wirePts.push(new THREE.Vector3(px, 5.85 - sag, z));
    }
    const wireCurve = new THREE.CatmullRomCurve3(wirePts);
    const wireMesh = new THREE.Mesh(new THREE.TubeGeometry(wireCurve, 16, 0.035, 5, false), wireMat);
    root.add(wireMesh);
    for (let i = 1; i < wirePts.length - 1; i++) {
      const p = wirePts[i];
      const bulb = new THREE.Mesh(bulbGeo, stringLightMat);
      bulb.position.set(p.x, p.y - 0.18, p.z);
      root.add(bulb);
    }
  }

  // 4. Expanded Patna International Airport (JPNI) — Wide Apron, 4 Parking Bays, Parallel Taxiway, ATC Tower & Jets
  const makeGateBadgeTexture = (label: string): THREE.CanvasTexture => {
    const cv = document.createElement('canvas');
    cv.width = 256;
    cv.height = 256;
    const ctx = cv.getContext('2d')!;
    ctx.fillStyle = '#facc15';
    ctx.fillRect(16, 16, 224, 224);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 14;
    ctx.strokeRect(24, 24, 208, 208);
    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 124px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 128, 134);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  };

  const runwayLen = AIRPORT_RUNWAY_MAX_X - AIRPORT_RUNWAY_MIN_X;
  const runwayCenterX = (AIRPORT_RUNWAY_MIN_X + AIRPORT_RUNWAY_MAX_X) * 0.5;
  const runway = new THREE.Mesh(
    new THREE.PlaneGeometry(runwayLen, AIRPORT_RUNWAY_HALF_W * 2),
    new THREE.MeshStandardMaterial({ color: 0x262930, roughness: 0.88 }),
  );
  runway.rotation.x = -Math.PI / 2;
  runway.position.set(runwayCenterX, 0.22, AIRPORT_RUNWAY_Z);
  runway.receiveShadow = true;
  root.add(runway);
  solidHitMeshes.push(runway);

  // Expanded Main Apron (x=-260..260, z=245..334) covering all 4 airplane parking bays & parallel taxiway!
  const apronMat = new THREE.MeshStandardMaterial({ color: 0x3b404a, roughness: 0.86 });
  const apron = new THREE.Mesh(new THREE.PlaneGeometry(520, 89), apronMat);
  apron.rotation.x = -Math.PI / 2;
  apron.position.set(0, 0.2, 289.5);
  apron.receiveShadow = true;
  root.add(apron);
  solidHitMeshes.push(apron);

  // Three wide north-south connector taxiways linking parallel taxiway (z=322) to Runway 07/25 (z=368)
  const taxiConnXs = [-214, 20, 214] as const;
  const taxiLineMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
  const taxiBlueMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
  const taxiConnMat = new THREE.MeshStandardMaterial({ color: 0x323741, roughness: 0.88 });
  const connLen = AIRPORT_RUNWAY_Z - AIRPORT_TAXIWAY_Z - AIRPORT_RUNWAY_HALF_W + 12;
  for (const cx of taxiConnXs) {
    const connSlab = new THREE.Mesh(new THREE.PlaneGeometry(24, connLen), taxiConnMat);
    connSlab.rotation.x = -Math.PI / 2;
    connSlab.position.set(cx, 0.205, (334 + (AIRPORT_RUNWAY_Z - AIRPORT_RUNWAY_HALF_W)) * 0.5);
    connSlab.receiveShadow = true;
    root.add(connSlab);
    solidHitMeshes.push(connSlab);

    const cLine = new THREE.Mesh(new THREE.PlaneGeometry(0.45, AIRPORT_RUNWAY_Z - AIRPORT_TAXIWAY_Z), taxiLineMat);
    cLine.rotation.x = -Math.PI / 2;
    cLine.position.set(cx, 0.232, (AIRPORT_TAXIWAY_Z + AIRPORT_RUNWAY_Z) * 0.5);
    root.add(cLine);

    for (const side of [-1, 1]) {
      for (let lz = 330; lz <= 350; lz += 10) {
        const bl = new THREE.Mesh(new THREE.SphereGeometry(0.18, 6, 6), taxiBlueMat);
        bl.position.set(cx + side * 11.4, 0.36, lz);
        root.add(bl);
      }
    }
  }

  // Parallel Taxiway yellow centerline (x=-214..214, z=322) & blue edge lights
  const taxiHoriz = new THREE.Mesh(new THREE.PlaneGeometry(428, 0.52), taxiLineMat);
  taxiHoriz.rotation.x = -Math.PI / 2;
  taxiHoriz.position.set(0, 0.232, AIRPORT_TAXIWAY_Z);
  root.add(taxiHoriz);
  for (let tx = -248; tx <= 248; tx += 22) {
    if (taxiConnXs.some((cx) => Math.abs(tx - cx) < 13)) continue;
    const bl = new THREE.Mesh(new THREE.SphereGeometry(0.18, 6, 6), taxiBlueMat);
    bl.position.set(tx, 0.36, 333.4);
    root.add(bl);
  }

  // Runway 07/25 centerline dashes, threshold keys & edge strobe lights
  const rwDashGeo = new THREE.PlaneGeometry(10, 0.8);
  rwDashGeo.rotateX(-Math.PI / 2);
  for (let x = AIRPORT_RUNWAY_MIN_X + 30; x <= AIRPORT_RUNWAY_MAX_X - 30; x += 24) {
    const dash = new THREE.Mesh(rwDashGeo, whiteLineMat);
    dash.position.set(x, 0.245, AIRPORT_RUNWAY_Z);
    root.add(dash);
  }
  const keyGeo = new THREE.PlaneGeometry(16, 1.25);
  keyGeo.rotateX(-Math.PI / 2);
  for (const endX of [AIRPORT_RUNWAY_MIN_X + 14, AIRPORT_RUNWAY_MAX_X - 14]) {
    for (let kz = -10.5; kz <= 10.5; kz += 3.5) {
      const k = new THREE.Mesh(keyGeo, whiteLineMat);
      k.position.set(endX, 0.246, AIRPORT_RUNWAY_Z + kz);
      root.add(k);
    }
  }

  const runwayEdgeMats: THREE.MeshBasicMaterial[] = [];
  const rwLightGeo = new THREE.SphereGeometry(0.28, 6, 6);
  for (let x = AIRPORT_RUNWAY_MIN_X + 8; x <= AIRPORT_RUNWAY_MAX_X - 8; x += 24) {
    const edgeMat = new THREE.MeshBasicMaterial({
      color: x < AIRPORT_RUNWAY_MIN_X + 36 ? 0x22c55e : x > AIRPORT_RUNWAY_MAX_X - 36 ? 0xef4444 : 0xfde047,
    });
    runwayEdgeMats.push(edgeMat);
    for (const side of [-1, 1]) {
      const l = new THREE.Mesh(rwLightGeo, edgeMat);
      l.position.set(x, 0.45, AIRPORT_RUNWAY_Z + side * (AIRPORT_RUNWAY_HALF_W + 1.2));
      root.add(l);
    }
  }

  // Painted Runway Threshold Numbers ("07" West / "25" East)
  const num07Tex = makeRunwayNumberTexture('07');
  const num25Tex = makeRunwayNumberTexture('25');
  const num07 = new THREE.Mesh(
    new THREE.PlaneGeometry(16, 12),
    new THREE.MeshBasicMaterial({ map: num07Tex, transparent: true }),
  );
  num07.rotation.x = -Math.PI / 2;
  num07.rotation.z = -Math.PI / 2;
  num07.position.set(AIRPORT_RUNWAY_MIN_X + 38, 0.252, AIRPORT_RUNWAY_Z);
  const num25 = new THREE.Mesh(
    new THREE.PlaneGeometry(16, 12),
    new THREE.MeshBasicMaterial({ map: num25Tex, transparent: true }),
  );
  num25.rotation.x = -Math.PI / 2;
  num25.rotation.z = Math.PI / 2;
  num25.position.set(AIRPORT_RUNWAY_MAX_X - 38, 0.252, AIRPORT_RUNWAY_Z);
  root.add(num07, num25);

  // 4 Marked Aircraft Parking Bays (G1..G4) with white box borders, yellow T-stop lines, striped walkways & rolling airstairs
  const walkwayGreenMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.78 });
  const stairYellowMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.42, metalness: 0.2 });
  const stairStepMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.5, metalness: 0.4 });
  const bayDarkMat = new THREE.MeshStandardMaterial({ color: 0x2f3540, roughness: 0.88 });
  for (const bay of AIRPORT_PARKING_BAYS) {
    // Concrete parking pad
    const pad = new THREE.Mesh(new THREE.PlaneGeometry(34, 38), bayDarkMat);
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(bay.x, 0.208, bay.z);
    pad.receiveShadow = true;
    root.add(pad);

    // White parking perimeter box lines
    const boxW = 30;
    const boxD = 36;
    for (const sx of [-boxW * 0.5, boxW * 0.5]) {
      const sideLine = new THREE.Mesh(new THREE.PlaneGeometry(0.45, boxD), whiteLineMat);
      sideLine.rotation.x = -Math.PI / 2;
      sideLine.position.set(bay.x + sx, 0.228, bay.z);
      root.add(sideLine);
    }
    const northBoxLine = new THREE.Mesh(new THREE.PlaneGeometry(boxW, 0.45), whiteLineMat);
    northBoxLine.rotation.x = -Math.PI / 2;
    northBoxLine.position.set(bay.x, 0.228, bay.z - boxD * 0.5);
    root.add(northBoxLine);

    // Yellow lead-in line from parallel taxiway (z=322) straight into nose-wheel stop bar
    const leadLen = AIRPORT_TAXIWAY_Z - (bay.z - 12);
    const leadLine = new THREE.Mesh(new THREE.PlaneGeometry(0.42, leadLen), taxiLineMat);
    leadLine.rotation.x = -Math.PI / 2;
    leadLine.position.set(bay.x, 0.232, (AIRPORT_TAXIWAY_Z + (bay.z - 12)) * 0.5);
    root.add(leadLine);
    const tStopBar = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 0.65), taxiLineMat);
    tStopBar.rotation.x = -Math.PI / 2;
    tStopBar.position.set(bay.x, 0.234, bay.z - 12);
    root.add(tStopBar);

    // Painted Gate Badge (G1..G4) neatly inside the front of the parking box
    const badge = new THREE.Mesh(
      new THREE.PlaneGeometry(4.4, 4.4),
      new THREE.MeshBasicMaterial({ map: makeGateBadgeTexture(bay.label), transparent: false }),
    );
    badge.rotation.x = -Math.PI / 2;
    badge.rotation.z = Math.PI;
    badge.position.set(bay.x, 0.235, bay.z - 15.2);
    root.add(badge);

    // Green/white striped passenger walkway connecting plane airstairs (doorX, doorZ) straight to terminal Arrivals door
    const walkMidX = (bay.doorX + bay.terminalDoorX) * 0.5;
    const walkMidZ = (bay.doorZ + bay.terminalDoorZ) * 0.5;
    const walkDX = bay.terminalDoorX - bay.doorX;
    const walkDZ = bay.terminalDoorZ - bay.doorZ;
    const walkLen = Math.hypot(walkDX, walkDZ);
    const walkYaw = Math.atan2(walkDX, walkDZ);
    const walkway = new THREE.Mesh(new THREE.PlaneGeometry(3.2, walkLen), walkwayGreenMat);
    walkway.rotation.x = -Math.PI / 2;
    walkway.rotation.z = -walkYaw;
    walkway.position.set(walkMidX, 0.222, walkMidZ);
    root.add(walkway);
    for (const side of [-1.45, 1.45]) {
      const edge = new THREE.Mesh(new THREE.PlaneGeometry(0.18, walkLen), whiteLineMat);
      edge.rotation.x = -Math.PI / 2;
      edge.rotation.z = -walkYaw;
      edge.position.set(walkMidX + Math.cos(walkYaw) * side, 0.228, walkMidZ - Math.sin(walkYaw) * side);
      root.add(edge);
    }

    // Mobile rolling boarding airstairs docked right beside the jet's front-left door (bay.x - 1.55, bay.z - 5.5)
    const stairs = new THREE.Group();
    const stairBase = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.45, 1.65), stairYellowMat);
    stairBase.position.y = 0.45;
    stairs.add(stairBase);
    for (let si = 0; si < 7; si++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.34, 1.38), stairStepMat);
      step.position.set(-1.15 + si * 0.36, 0.65 + si * 0.28, 0);
      stairs.add(step);
    }
    for (const side of [-0.72, 0.72]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(2.75, 0.1, 0.09), stairYellowMat);
      rail.position.set(-0.08, 1.92, side);
      rail.rotation.z = 0.72;
      stairs.add(rail);
    }
    // Elevated landing deck flush with jet door
    const topDeck = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.16, 1.55), stairStepMat);
    topDeck.position.set(1.25, 2.38, 0);
    stairs.add(topDeck);
    stairs.position.set(bay.x - 3.3, 0.2, bay.z - 5.5);
    root.add(stairs);
  }

  // Tall Apron Floodlight Masts illuminating parking bays & terminal frontage
  const floodLampMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3 });
  for (const fx of [-202, -112, -14, 72, 162, 224]) {
    const fPole = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.26, 18.5, 8), steelMat);
    fPole.position.set(fx, 9.4, 250);
    const fHead = new THREE.Mesh(
      new THREE.BoxGeometry(4.4, 0.9, 1.2),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.48, metalness: 0.7 }),
    );
    fHead.position.set(fx, 18.6, 250);
    const fGlow = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.55, 0.25), floodLampMat);
    fGlow.position.set(fx, 18.5, 250.65);
    root.add(fPole, fHead, fGlow);
  }

  // Airport Security Perimeter Fence (Concrete Base + Steel Mesh + Red-White Stripes + Warning Boards)
  const airportStripeTex = makeWarningStripeTexture('#ef4444', '#f8fafc');
  buildFenceGeometry(root, AIRPORT_BOUNDARY_SEGMENTS, {
    baseY: 0.2,
    wallHeight: 0.95,
    totalHeight: 3.1,
    stripeTex: airportStripeTex,
    wallColor: 0xe2e8f0,
    railColor: 0xdc2626,
    postColor: 0x334155,
    postSpacing: 14,
    thickness: 0.55,
  });

  // Airport Connecting Access Roads & Entry Gate Portals linking South Bank Expressway z=196 to Expanded Apron (z=245)
  const accessRoadMat = new THREE.MeshStandardMaterial({ color: 0x333842, roughness: 0.88 });
  const gateLabels = ['WEST HANGAR GATE', 'MAIN TERMINAL · DEPARTURES', 'CARGO & AERO GATE'];
  AIRPORT_GATE_RANGES.forEach(([gMin, gMax], idx) => {
    const gx = (gMin + gMax) * 0.5;
    const gateW = gMax - gMin;
    const roadLen = 52;
    const accessSlab = new THREE.Mesh(new THREE.PlaneGeometry(gateW - 3, roadLen), accessRoadMat);
    accessSlab.rotation.x = -Math.PI / 2;
    accessSlab.position.set(gx, 0.21, SOUTH_BANK_ROAD_Z + roadLen * 0.5);
    accessSlab.receiveShadow = true;
    root.add(accessSlab);
    solidHitMeshes.push(accessSlab);
    const centerLine = new THREE.Mesh(new THREE.PlaneGeometry(0.28, roadLen - 4), yellowLineMat);
    centerLine.rotation.x = -Math.PI / 2;
    centerLine.position.set(gx, 0.225, SOUTH_BANK_ROAD_Z + roadLen * 0.5);
    root.add(centerLine);

    root.add(
      buildSignGantry(
        'PATNA AIRPORT · JPNI',
        gateLabels[idx] ?? 'AIRPORT ENTRY',
        gateW,
        '#0c4a6e',
        '#f97316',
        gx,
        AIRPORT_FENCE_NORTH_Z,
        Math.PI,
      ),
    );
  });

  // Airport Restricted Area Warning Signs around north & south perimeter
  for (const sx of [-215, -95, 45, 110, 215]) {
    root.add(
      buildBoundarySign('RESTRICTED AREA', 'AIRPORT BOUNDARY · NO ENTRY', '#991b1b', '#f8fafc', sx, 0.2, AIRPORT_FENCE_NORTH_Z - 1.2, Math.PI, 2.5),
    );
    root.add(
      buildBoundarySign('RESTRICTED AREA', 'AIRPORT BOUNDARY · NO ENTRY', '#991b1b', '#f8fafc', sx, 0.2, AIRPORT_FENCE_SOUTH_Z - 1.6, 0, 2.5),
    );
  }

  // Expanded Terminal Cantilevered Glass Departure Canopy & Roof Sign
  const termRoof = new THREE.Mesh(
    new THREE.BoxGeometry(106, 1.35, 26),
    new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.35, metalness: 0.45 }),
  );
  termRoof.position.set(AIRPORT_TERMINAL_POS.x, 14.8, AIRPORT_TERMINAL_POS.z);
  const termAwning = new THREE.Mesh(
    new THREE.BoxGeometry(88, 0.45, 8.5),
    new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.2, metalness: 0.72, transparent: true, opacity: 0.78 }),
  );
  termAwning.position.set(AIRPORT_TERMINAL_POS.x, 5.2, AIRPORT_TERMINAL_POS.z + 13.8);
  const termSignTex = makeBannerTexture(
    '#0284c7',
    '#f8fafc',
    '#facc15',
    'PATNA INTERNATIONAL AIRPORT · JPNI',
    'ARRIVALS · DEPARTURES · GATES G1–G4 · RUNWAY 07/25',
  );
  const termSign = new THREE.Mesh(
    new THREE.BoxGeometry(30, 4.4, 0.3),
    new THREE.MeshStandardMaterial({ map: termSignTex, emissive: 0xffffff, emissiveMap: termSignTex, emissiveIntensity: 0.28 }),
  );
  termSign.position.set(AIRPORT_TERMINAL_POS.x, 17.8, AIRPORT_TERMINAL_POS.z + 11.2);
  for (const colOffX of [-36, -18, 0, 18, 36]) {
    const canopyCol = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 4.8, 8), steelMat);
    canopyCol.position.set(AIRPORT_TERMINAL_POS.x + colOffX, 2.6, AIRPORT_TERMINAL_POS.z + 17.0);
    root.add(canopyCol);
  }
  for (const strutOffX of [-11.5, 11.5]) {
    const signStrut = new THREE.Mesh(new THREE.BoxGeometry(0.45, 2.6, 0.45), steelMat);
    signStrut.position.set(AIRPORT_TERMINAL_POS.x + strutOffX, 15.8, AIRPORT_TERMINAL_POS.z + 11.2);
    root.add(signStrut);
  }
  root.add(termRoof, termAwning, termSign);

  // Parked Airport Service Tug & Aviation Fuel Tanker (collided via SOLID_PROP_AABBS)
  const tug = new THREE.Group();
  const tugBody = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.35, 2.1), new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45 }));
  tugBody.position.y = 0.85;
  const tugCab = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.9, 1.9), new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.2, metalness: 0.7 }));
  tugCab.position.set(0.5, 1.8, 0);
  tug.add(tugBody, tugCab);
  tug.position.set(64, 0.22, 266);
  root.add(tug);

  const tanker = new THREE.Group();
  const tankChassis = new THREE.Mesh(new THREE.BoxGeometry(7.0, 0.7, 2.5), new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6 }));
  tankChassis.position.y = 0.65;
  const tankCyl = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, 4.8, 12), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.32, metalness: 0.3 }));
  tankCyl.rotation.z = Math.PI / 2;
  tankCyl.position.set(-0.7, 1.75, 0);
  const tankCab = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.9, 2.3), new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.42 }));
  tankCab.position.set(2.45, 1.5, 0);
  tanker.add(tankChassis, tankCyl, tankCab);
  tanker.position.set(146, 0.22, 266);
  root.add(tanker);

  // Airport Windsock Mast & Animated Striped Cone (in infield grass between taxiway and runway)
  const wsPole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 7.6, 8), steelMat);
  wsPole.position.set(192, 4.0, 344);
  const windsockCone = new THREE.Group();
  windsockCone.position.set(192, 7.5, 344);
  for (let i = 0; i < 4; i++) {
    const seg = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42 - i * 0.06, 0.36 - i * 0.06, 0.75, 10),
      new THREE.MeshStandardMaterial({ color: i % 2 === 0 ? 0xf97316 : 0xf8fafc, roughness: 0.65 }),
    );
    seg.rotation.z = Math.PI / 2;
    seg.position.x = 0.4 + i * 0.74;
    windsockCone.add(seg);
  }
  root.add(wsPole, windsockCone);

  const atcCab = new THREE.Mesh(
    new THREE.CylinderGeometry(6.8, 5.2, 4.2, 8),
    new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.14, metalness: 0.85, transparent: true, opacity: 0.84 }),
  );
  atcCab.position.set(AIRPORT_TOWER_POS.x, 30.2, AIRPORT_TOWER_POS.z);
  const atcCap = new THREE.Mesh(
    new THREE.CylinderGeometry(7.2, 6.8, 1.0, 8),
    new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.4 }),
  );
  atcCap.position.set(AIRPORT_TOWER_POS.x, 32.8, AIRPORT_TOWER_POS.z);
  const radarDish = new THREE.Group();
  const dishBar = new THREE.Mesh(
    new THREE.BoxGeometry(6.4, 0.85, 0.35),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.6 }),
  );
  dishBar.position.y = 1.6;
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.28, 2.2, 8), steelMat);
  mast.position.y = 0.8;
  radarDish.add(mast, dishBar);
  radarDish.position.set(AIRPORT_TOWER_POS.x, 33.4, AIRPORT_TOWER_POS.z);
  const atcBeaconMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const atcBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.48, 8, 8), atcBeaconMat);
  atcBeacon.position.set(AIRPORT_TOWER_POS.x, 36.2, AIRPORT_TOWER_POS.z);
  root.add(atcCab, atcCap, radarDish, atcBeacon);

  const jet1 = buildPassengerJet(0x0369a1, 0xf97316, 0xcbd5e1, castShadows); // Air Patna (Saffron / Navy)
  const jet2 = buildPassengerJet(0x0f766e, 0xfacc15, 0xcbd5e1, castShadows); // Ganga Express (Teal / Gold)
  const jet3 = buildPassengerJet(0x991b1b, 0xf59e0b, 0xd1d5db, castShadows); // Bharat Sky (Crimson / Amber)
  // Static regional jet parked nose-in at Gate 4 (IndiBlue livery)
  const parkedJetG4 = buildPassengerJet(0x1e3a8a, 0x38bdf8, 0xcbd5e1, castShadows);
  const g4Bay = AIRPORT_PARKING_BAYS[3];
  parkedJetG4.group.position.set(g4Bay.x, 0.22, g4Bay.z);
  parkedJetG4.group.rotation.set(0, Math.PI / 2, 0, 'YXZ');
  root.add(jet1.group, jet2.group, jet3.group, parkedJetG4.group);

  // 5. Animated Ganga River Passenger Ferries & Cargo Container Ship
  const riverBoatRigs: RiverBoatRig[] = [
    buildRiverBoat('ferry', 0xf97316, castShadows),
    buildRiverBoat('ferry', 0x0284c7, castShadows),
    buildRiverBoat('cargo', 0xd97706, castShadows),
  ];
  const riverBoatGroups = riverBoatRigs.map((r) => r.group);
  for (const bg of riverBoatGroups) {
    root.add(bg);
  }

  const lakeGeo = new THREE.CircleGeometry(1, 32);
  lakeGeo.rotateX(-Math.PI / 2);
  const lakeMesh = new THREE.Mesh(
    lakeGeo,
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.waterMap,
      bumpMap: textures.waterNormalBump,
      bumpScale: 0.14,
      roughness: 0.42,
      metalness: 0.08,
    }),
  );
  lakeMesh.scale.set(MARINA_LAKE_RX, 1, MARINA_LAKE_RZ);
  lakeMesh.position.set(MARINA_LAKE_CENTER.x, 0.09, MARINA_LAKE_CENTER.z);
  root.add(lakeMesh);

  const lakeRim = new THREE.Mesh(new THREE.TorusGeometry(1, 0.04, 8, 32), concreteMat);
  lakeRim.rotation.x = Math.PI / 2;
  lakeRim.scale.set(MARINA_LAKE_RX + 0.5, MARINA_LAKE_RZ + 0.5, 1.4);
  lakeRim.position.set(MARINA_LAKE_CENTER.x, 0.18, MARINA_LAKE_CENTER.z);
  root.add(lakeRim);

  const fountainSpray = new THREE.Mesh(
    new THREE.ConeGeometry(1.6, 5.2, 12, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.55, side: THREE.DoubleSide }),
  );
  fountainSpray.rotation.x = Math.PI;
  fountainSpray.position.set(MARINA_LAKE_CENTER.x, 2.7, MARINA_LAKE_CENTER.z);
  root.add(fountainSpray);

  // =========================================================================
  // PATNA GOOGLE-MAPS-INSPIRED ROAD NETWORK EXPANSION
  // (Gandhi Maidan & Jagdeo Path Roundabouts, Extended NH-922 & JP Ganga Path,
  //  Danapur-Khagaul & Zero Mile Bypasses, Digha-AIIMS Elevated Flyover)
  // =========================================================================
  const patnaLawnMat = new THREE.MeshStandardMaterial({ color: 0x2f6b3c, roughness: 0.9 });
  const heritageCurbMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.72 });
  const marbleMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45, metalness: 0.08 });
  const sandstoneMat = new THREE.MeshStandardMaterial({ color: 0xd99b66, roughness: 0.68 });
  const goldAccentMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.35, metalness: 0.65 });
  const viaductMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.78, metalness: 0.12 });
  const viaductParapetMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.72 });
  const lampGlowMat = new THREE.MeshBasicMaterial({ color: 0xfde68a });

  // 1. Extended Bailey Road (NH-922, z=-72) & JP Ganga Path (z=72) out to ±298 + Outer Bypasses
  const extRoadHalf = ROAD_HALF_WIDTH;
  for (const ewZ of [-72, 72]) {
    for (const side of [-1, 1] as const) {
      const segLen = 65; // spans ±240..±305 cleanly
      const segX = side * 272.5;
      const extDeck = new THREE.Mesh(new THREE.PlaneGeometry(segLen, extRoadHalf * 2), hwMat);
      extDeck.rotation.x = -Math.PI / 2;
      extDeck.position.set(segX, 0.012, ewZ);
      extDeck.receiveShadow = true;
      root.add(extDeck);
      solidHitMeshes.push(extDeck);

      for (let dx = -24; dx <= 24; dx += 12) {
        const dashX = segX + dx;
        if (
          ewZ === -72 &&
          [GANDHI_MAIDAN_POS, JAGDEO_PATH_POS].some((c) => Math.abs(dashX - c.x) < ROUNDABOUT_OUTER_R + 1.8)
        ) {
          continue;
        }
        const dash = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 0.22), yellowLineMat);
        dash.rotation.x = -Math.PI / 2;
        dash.position.set(dashX, 0.036, ewZ);
        root.add(dash);
      }
      for (const ezOff of [-extRoadHalf + 0.55, extRoadHalf - 0.55]) {
        const edge = new THREE.Mesh(new THREE.PlaneGeometry(segLen, 0.2), whiteLineMat);
        edge.rotation.x = -Math.PI / 2;
        edge.position.set(segX, 0.036, ewZ + ezOff);
        root.add(edge);
      }
    }
  }

  for (const bx of OUTER_BYPASS_XS) {
    const bpMinZ = EXPRESSWAY_Z - EXPRESSWAY_HALF_WIDTH;
    const bpMaxZ = 72 + extRoadHalf;
    const bpLen = bpMaxZ - bpMinZ;
    const bpMidZ = (bpMinZ + bpMaxZ) * 0.5;
    const bpDeck = new THREE.Mesh(new THREE.PlaneGeometry(extRoadHalf * 2, bpLen), hwMat);
    bpDeck.rotation.x = -Math.PI / 2;
    bpDeck.position.set(bx, 0.013, bpMidZ);
    bpDeck.receiveShadow = true;
    root.add(bpDeck);
    solidHitMeshes.push(bpDeck);

    for (let z = bpMinZ + 12; z <= bpMaxZ - 12; z += 12) {
      if (Math.abs(z - -72) < 9 || Math.abs(z - 72) < 9) continue;
      const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 4.6), yellowLineMat);
      dash.rotation.x = -Math.PI / 2;
      dash.position.set(bx, 0.038, z);
      root.add(dash);
    }
    for (const exOff of [-extRoadHalf + 0.55, extRoadHalf - 0.55]) {
      const edge = new THREE.Mesh(new THREE.PlaneGeometry(0.2, bpLen), whiteLineMat);
      edge.rotation.x = -Math.PI / 2;
      edge.position.set(bx + exOff, 0.038, bpMidZ);
      root.add(edge);
    }
  }

  // 2. Iconic Civic Roundabouts centered on real 4-way intersections:
  //    Gandhi Maidan (144, -72) & Jagdeo Path (-240, -72)
  const buildRoundabout = (
    cx: number,
    cz: number,
    title: string,
    subtitle: string,
    isGandhiMaidan: boolean,
  ) => {
    // Asphalt circular ring road lifted cleanly above underlying 4-way road dashes (0.026..0.036)
    const ringGeo = new THREE.RingGeometry(ROUNDABOUT_INNER_R, ROUNDABOUT_OUTER_R, 56);
    const ringMesh = new THREE.Mesh(ringGeo, makeTunRoadMat(6, 2));
    ringMesh.rotation.x = -Math.PI / 2;
    ringMesh.position.set(cx, 0.068, cz);
    ringMesh.receiveShadow = true;
    root.add(ringMesh);
    solidHitMeshes.push(ringMesh);

    // Outer white ring border & dashed circular lane divider
    const outerLine = new THREE.Mesh(
      new THREE.RingGeometry(ROUNDABOUT_OUTER_R - 0.35, ROUNDABOUT_OUTER_R, 56),
      whiteLineMat,
    );
    outerLine.rotation.x = -Math.PI / 2;
    outerLine.position.set(cx, 0.088, cz);
    root.add(outerLine);

    const midR = (ROUNDABOUT_INNER_R + ROUNDABOUT_OUTER_R) * 0.5;
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const d = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.2), whiteLineMat);
      d.rotation.x = -Math.PI / 2;
      d.rotation.z = -a + Math.PI / 2;
      d.position.set(cx + Math.cos(a) * midR, 0.092, cz + Math.sin(a) * midR);
      root.add(d);
    }

    // Crisp zebra crosswalk bars on all 4 cardinal entering arms just outside the ring
    const cwDist = ROUNDABOUT_OUTER_R + 2.2;
    for (const dir of [-1, 1] as const) {
      for (let off = -5.0; off <= 5.0; off += 2.0) {
        const barNS = new THREE.Mesh(new THREE.PlaneGeometry(0.65, 2.4), whiteLineMat);
        barNS.rotation.x = -Math.PI / 2;
        barNS.position.set(cx + off, 0.072, cz + dir * cwDist);
        root.add(barNS);

        const barEW = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.65), whiteLineMat);
        barEW.rotation.x = -Math.PI / 2;
        barEW.position.set(cx + dir * cwDist, 0.072, cz + off);
        root.add(barEW);
      }
    }

    const innerCurb = new THREE.Mesh(
      new THREE.TorusGeometry(ROUNDABOUT_INNER_R + 0.1, 0.3, 6, 56),
      heritageCurbMat,
    );
    innerCurb.rotation.x = Math.PI / 2;
    innerCurb.position.set(cx, 0.2, cz);
    root.add(innerCurb);

    // Lush central civic park lawn
    const lawn = new THREE.Mesh(new THREE.CircleGeometry(ROUNDABOUT_INNER_R, 48), patnaLawnMat);
    lawn.rotation.x = -Math.PI / 2;
    lawn.position.set(cx, 0.16, cz);
    lawn.receiveShadow = true;
    root.add(lawn);
    solidHitMeshes.push(lawn);

    // Central Monument Landmark
    if (isGandhiMaidan) {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.6, 0.65, 16), marbleMat);
      base.position.set(cx, 0.48, cz);
      const step2 = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.4, 0.6, 16), sandstoneMat);
      step2.position.set(cx, 1.08, cz);
      const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.55, 5.2, 12), marbleMat);
      spire.position.set(cx, 3.92, cz);
      const finial = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 10), goldAccentMat);
      finial.position.set(cx, 6.68, cz);
      // Tall civic mast with saffron/white/green flag colors
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 6.2, 8), steelMat);
      pole.position.set(cx + 4.4, 3.12, cz);
      const flagS = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.42, 0.06), new THREE.MeshBasicMaterial({ color: 0xf97316 }));
      flagS.position.set(cx + 5.5, 5.77, cz);
      const flagW = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.42, 0.06), new THREE.MeshBasicMaterial({ color: 0xf8fafc }));
      flagW.position.set(cx + 5.5, 5.35, cz);
      const flagG = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.42, 0.06), new THREE.MeshBasicMaterial({ color: 0x16a34a }));
      flagG.position.set(cx + 5.5, 4.93, cz);
      root.add(base, step2, spire, finial, pole, flagS, flagW, flagG);
    } else {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.0, 0.6, 12), sandstoneMat);
      base.position.set(cx, 0.44, cz);
      const clock = new THREE.Mesh(new THREE.BoxGeometry(1.8, 4.6, 1.8), marbleMat);
      clock.position.set(cx, 3.02, cz);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(1.6, 1.4, 4), goldAccentMat);
      cap.rotation.y = Math.PI / 4;
      cap.position.set(cx, 6.02, cz);
      root.add(base, clock, cap);
    }

    // Heritage bollard lamps around the lawn rim
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.8, 6), steelMat);
      post.position.set(cx + Math.cos(a) * (ROUNDABOUT_INNER_R - 1.4), 1.02, cz + Math.sin(a) * (ROUNDABOUT_INNER_R - 1.4));
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.18, 6, 6), lampGlowMat);
      bulb.position.set(post.position.x, 2.0, post.position.z);
      root.add(post, bulb);
    }

    // Clean elevated roadside civic sign seated inside the central green lawn facing south
    const sTex = makeBannerTexture('#14532d', '#f8fafc', '#fde047', title, subtitle);
    const sBoard = new THREE.Mesh(
      new THREE.BoxGeometry(9.2, 1.75, 0.24),
      new THREE.MeshStandardMaterial({ map: sTex, emissive: 0xffffff, emissiveMap: sTex, emissiveIntensity: 0.24 }),
    );
    sBoard.position.set(cx, 3.4, cz + 6.8);
    const sPost = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 3.2, 6), steelMat);
    sPost.position.set(cx, 1.7, cz + 6.8);
    root.add(sBoard, sPost);
  };

  buildRoundabout(
    GANDHI_MAIDAN_POS.x,
    GANDHI_MAIDAN_POS.z,
    'GANDHI MAIDAN',
    'PATNA 4-WAY ROUNDABOUT · NH-922',
    true,
  );
  buildRoundabout(
    JAGDEO_PATH_POS.x,
    JAGDEO_PATH_POS.z,
    'JAGDEO PATH · NH-922',
    'PATNA 4-WAY ROUNDABOUT · MARKET RD',
    false,
  );

  // 3. Digha–AIIMS Elevated Flyover Viaduct with connected North & South Entrance/Exit Ramps
  const elevX = DIGHA_AIIMS_ELEVATED_X;
  const elevY = DIGHA_AIIMS_ELEVATED_Y;
  const elevZMin = DIGHA_AIIMS_ELEVATED_Z_MIN;
  const elevZMax = DIGHA_AIIMS_ELEVATED_Z_MAX;
  const rampNStartZ = DIGHA_AIIMS_ELEVATED_RAMP_N_START_Z;
  const rampSEndZ = DIGHA_AIIMS_ELEVATED_RAMP_S_END_Z;
  const elevLen = elevZMax - elevZMin;
  const elevMidZ = (elevZMin + elevZMax) * 0.5;
  const elevW = DIGHA_AIIMS_ELEVATED_HALF_W * 2;
  const elevDeckTarmacMat = makeTunRoadMat(1, Math.max(1, elevLen / 18));

  // Flat elevated box-girder deck & dark tarmac driving surface
  const elevGirder = new THREE.Mesh(new THREE.BoxGeometry(elevW, 0.9, elevLen), viaductMat);
  elevGirder.position.set(elevX, elevY - 0.45, elevMidZ);
  root.add(elevGirder);
  solidHitMeshes.push(elevGirder);

  const elevRoad = new THREE.Mesh(new THREE.PlaneGeometry(elevW - 0.8, elevLen + 0.1), elevDeckTarmacMat);
  elevRoad.rotation.x = -Math.PI / 2;
  elevRoad.position.set(elevX, elevY + 0.02, elevMidZ);
  root.add(elevRoad);
  solidHitMeshes.push(elevRoad);

  // Parapet safety walls, white edge lines & double-yellow centerline along flat viaduct
  for (const side of [-1, 1] as const) {
    const parapet = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.98, elevLen), viaductParapetMat);
    parapet.position.set(elevX + side * (elevW * 0.5 - 0.22), elevY + 0.49, elevMidZ);
    root.add(parapet);

    const edge = new THREE.Mesh(new THREE.PlaneGeometry(0.2, elevLen), whiteLineMat);
    edge.rotation.x = -Math.PI / 2;
    edge.position.set(elevX + side * (elevW * 0.5 - 0.85), elevY + 0.04, elevMidZ);
    root.add(edge);
  }
  for (const offX of [-0.22, 0.22]) {
    const cl = new THREE.Mesh(new THREE.PlaneGeometry(0.16, elevLen), yellowLineMat);
    cl.rotation.x = -Math.PI / 2;
    cl.position.set(elevX + offX, elevY + 0.042, elevMidZ);
    root.add(cl);
  }

  // Helper to build a solid sloped concrete ramp with retaining walls, parapets, tarmac, markings, and apron
  const buildElevatedRamp = (
    zLow: number,
    zHigh: number,
    apronOuterZ: number,
    title: string,
    subtitle: string,
    arrowDir: 1 | -1,
  ) => {
    const run = Math.abs(zHigh - zLow);
    const rise = elevY - 0.015;
    const slopeLen = Math.hypot(run, rise);
    const slopeAngle = Math.atan2(rise, run); // positive magnitude
    const midZ = (zLow + zHigh) * 0.5;
    const midY = (0.015 + elevY) * 0.5;
    // Direction sign: north ramp rises as +Z increases (zLow=-122 -> zHigh=-90); south rises as -Z increases
    const risingWithZ = zHigh > zLow;
    // In Three.js right-hand coords, a plane initially lying flat (normal +Y) tilted by rotX:
    //   rotX < 0 lifts the -Z edge and drops +Z; rotX > 0 drops -Z and lifts +Z.
    const pitchX = risingWithZ ? -slopeAngle : slopeAngle;

    // Ground approach apron seamlessly bridging NH-31 (z=-125.5) / JP Ganga Path (z=65) to ramp lip
    const apronLen = Math.abs(zLow - apronOuterZ) + 1.2;
    const apronMidZ = (zLow + apronOuterZ) * 0.5;
    const apron = new THREE.Mesh(new THREE.PlaneGeometry(elevW, apronLen), hwMat);
    apron.rotation.x = -Math.PI / 2;
    apron.position.set(elevX, 0.018, apronMidZ);
    apron.receiveShadow = true;
    root.add(apron);
    solidHitMeshes.push(apron);

    // Solid concrete wedge embankment beneath the ramp (closed side retaining walls + underside)
    const wedgeShape = new THREE.Shape();
    wedgeShape.moveTo(0, 0);
    wedgeShape.lineTo(run, 0);
    if (risingWithZ) {
      wedgeShape.lineTo(run, elevY - 0.02);
    } else {
      wedgeShape.lineTo(0, elevY - 0.02);
    }
    wedgeShape.closePath();
    const wedgeGeo = new THREE.ExtrudeGeometry(wedgeShape, { depth: elevW, bevelEnabled: false });
    // Local shape X maps to world Z (via -Math.PI/2 Y rotation: local +X -> world +Z, local +Z -> world -X)
    wedgeGeo.rotateY(-Math.PI / 2);
    // After rotateY(-PI/2): local x in [0,run] -> world z in [0,run]; local z in [0,elevW] -> world x in [-elevW,0]
    const zMinW = Math.min(zLow, zHigh);
    const wedgeMesh = new THREE.Mesh(wedgeGeo, viaductMat);
    wedgeMesh.position.set(elevX + elevW * 0.5, 0.0, zMinW);
    root.add(wedgeMesh);
    solidHitMeshes.push(wedgeMesh);

    // Sloped dark-tarmac driving surface
    const rampRoadMat = makeTunRoadMat(1, 2.2);
    const rampRoad = new THREE.Mesh(new THREE.PlaneGeometry(elevW - 0.8, slopeLen + 0.16), rampRoadMat);
    rampRoad.rotation.x = -Math.PI / 2 + pitchX;
    rampRoad.position.set(elevX, midY + 0.02, midZ);
    rampRoad.receiveShadow = true;
    root.add(rampRoad);
    solidHitMeshes.push(rampRoad);

    // Sloped concrete side parapets, white edge lines & double-yellow centerline
    const rampGroup = new THREE.Group();
    rampGroup.position.set(elevX, midY, midZ);
    rampGroup.rotation.x = pitchX;
    for (const side of [-1, 1] as const) {
      const pRail = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.96, slopeLen), viaductParapetMat);
      pRail.position.set(side * (elevW * 0.5 - 0.22), 0.48, 0);
      rampGroup.add(pRail);

      // Subtle reflective curb chevrons on ramp parapet top
      const strip = new THREE.Mesh(
        new THREE.BoxGeometry(0.14, 0.12, slopeLen - 0.4),
        new THREE.MeshBasicMaterial({ color: 0xf59e0b }),
      );
      strip.position.set(side * (elevW * 0.5 - 0.24), 0.98, 0);
      rampGroup.add(strip);

      const edge = new THREE.Mesh(new THREE.PlaneGeometry(0.2, slopeLen), whiteLineMat);
      edge.rotation.x = -Math.PI / 2;
      edge.position.set(side * (elevW * 0.5 - 0.85), 0.04, 0);
      rampGroup.add(edge);
    }
    for (const offX of [-0.22, 0.22]) {
      const cl = new THREE.Mesh(new THREE.PlaneGeometry(0.16, slopeLen), yellowLineMat);
      cl.rotation.x = -Math.PI / 2;
      cl.position.set(offX, 0.045, 0);
      rampGroup.add(cl);
    }
    // Painted white lane arrows matching right-hand traffic: entry points uphill, exit points onto highway
    const addLaneArrow = (laneX: number, localZ: number, dirZ: 1 | -1) => {
      const shaft = new THREE.Mesh(new THREE.PlaneGeometry(0.38, 2.2), whiteLineMat);
      shaft.rotation.x = -Math.PI / 2;
      shaft.position.set(laneX, 0.05, localZ);
      const head = new THREE.Mesh(new THREE.ConeGeometry(0.7, 1.15, 3), whiteLineMat);
      head.rotation.x = dirZ === 1 ? Math.PI / 2 : -Math.PI / 2;
      head.scale.set(1, 1, 0.05);
      head.position.set(laneX, 0.06, localZ + dirZ * 1.45);
      rampGroup.add(shaft, head);
    };
    const entryLaneX = -arrowDir * 2.8;
    const exitLaneX = arrowDir * 2.8;
    addLaneArrow(entryLaneX, -arrowDir * slopeLen * 0.28, arrowDir);
    addLaneArrow(exitLaneX, -arrowDir * slopeLen * 0.28, -arrowDir as 1 | -1);
    root.add(rampGroup);

    // Entrance/Exit overhead highway portal gantry seated right at the ramp mouth
    const gantry = buildSignGantry(
      title,
      subtitle,
      elevW + 1.8,
      '#0c4a6e',
      '#fde047',
      elevX,
      zLow,
      arrowDir === 1 ? Math.PI : 0,
    );
    root.add(gantry);
  };

  // North Ramp: meets NH-31 Expressway south edge (z=-125.5) -> climbs smoothly to z=-90 (y=5.6)
  buildElevatedRamp(
    rampNStartZ,
    elevZMin,
    EXPRESSWAY_Z + EXPRESSWAY_HALF_WIDTH,
    '↑ DIGHA–AIIMS FLYOVER ENTRY',
    'NON-STOP TO JP GANGA PATH · RAMP',
    1,
  );
  // South Ramp: climbs smoothly from JP Ganga Path north edge (z=65) -> crest z=32 (y=5.6)
  buildElevatedRamp(
    rampSEndZ,
    elevZMax,
    72 - ROAD_HALF_WIDTH,
    '↑ DIGHA–AIIMS FLYOVER ENTRY',
    'NON-STOP TO NH-31 EXPRESSWAY',
    -1,
  );

  // Portal bent columns strictly off ground road at x = -144 ± 8.6 (collided via SOLID_PROP_CIRCLES!)
  for (const bz of DIGHA_AIIMS_BENT_ZS) {
    for (const side of [-1, 1] as const) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.72, elevY, 10), viaductMat);
      col.position.set(elevX + side * 8.6, elevY * 0.5, bz);
      root.add(col);
    }
    const crossBeam = new THREE.Mesh(new THREE.BoxGeometry(19.2, 1.05, 1.5), viaductMat);
    crossBeam.position.set(elevX, elevY - 0.95, bz);
    root.add(crossBeam);

    // Tall amber streetlights along elevated viaduct
    for (const side of [-1, 1] as const) {
      const lp = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 3.8, 6), steelMat);
      lp.position.set(elevX + side * (elevW * 0.5 - 0.22), elevY + 2.3, bz);
      const lb = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.16, 0.26), lampGlowMat);
      lb.position.set(elevX + side * (elevW * 0.5 - 0.55), elevY + 4.15, bz);
      root.add(lp, lb);
    }
  }

  // Mid-span blue elevated highway sign gantry visible from Bailey Rd & Market Bazaar
  const elevSignTex = makeBannerTexture('#0c4a6e', '#f8fafc', '#fde047', 'DIGHA–AIIMS ELEVATED RD', 'NON-STOP CORRIDOR · NH-922');
  const elevSign = new THREE.Mesh(
    new THREE.BoxGeometry(10.8, 1.85, 0.26),
    new THREE.MeshStandardMaterial({ map: elevSignTex, emissive: 0xffffff, emissiveMap: elevSignTex, emissiveIntensity: 0.25 }),
  );
  elevSign.position.set(elevX, elevY + 4.4, -24);
  for (const side of [-1, 1] as const) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 4.6, 8), steelMat);
    post.position.set(elevX + side * 5.2, elevY + 2.3, -24);
    root.add(post);
  }
  root.add(elevSign);

  // Crisp Bailey Rd NH-922 & JP Ganga Path outer bypass highway signboards
  root.add(
    buildSignGantry('NH-922 · BAILEY ROAD', '← JAGDEO PATH   GANDHI MAIDAN →', 16, '#14532d', '#facc15', 240, -72, 0),
  );

  return {
    trainGroup: trainBuilt.group,
    trainHeadlight: trainBuilt.headlight,
    crossingGates,
    aircraftRigs: [jet1, jet2, jet3],
    riverBoatGroups,
    riverBoatRigs,
    radarDish,
    atcBeaconMat,
    runwayEdgeMats,
    marketVendors,
    marketVendorRigs,
    fountainSpray,
    windsockCone,
    tunnelFanRotors,
  };
}
