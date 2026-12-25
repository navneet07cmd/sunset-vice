import * as THREE from 'three';
import {
  BOARDWALK_START_Z,
  BOULDER_SPOTS,
  BRIDGE_HALF_WIDTH,
  BRIDGE_PIER_TS,
  BRIDGE_X_COORDS,
  CITY_BUILDINGS,
  EXPRESSWAY_HALF_WIDTH,
  EXPRESSWAY_TUNNEL_EAST_END_X,
  EXPRESSWAY_TUNNEL_NORTH_Z,
  EXPRESSWAY_TUNNEL_SOUTH_PORTAL_X,
  EXPRESSWAY_TUNNEL_SOUTH_Z,
  EXPRESSWAY_TUNNEL_WEST_END_X,
  EXPRESSWAY_Z,
  getBridgeDeckY,
  groundHeightAt,
  INTERSECTIONS,
  MAP_BOUND_MAX_X,
  MAP_BOUND_MAX_Z,
  MAP_BOUND_MIN_X,
  MAP_BOUND_MIN_Z,
  MID_RING_X_COORDS,
  NORTH_RING_Z,
  OCEAN_START_Z,
  OUTER_PINE_TREES,
  OUTER_ROAD_COORDS,
  PALM_TREE_SPOTS,
  RIVER_END_Z,
  ROAD_COORDS,
  ROAD_HALF_WIDTH,
  SIDEWALK_Y,
  SOUTH_BANK_ROAD_Z,
  STREET_LAMP_SPOTS,
  WORLD_HALF_SIZE,
} from '../cityLayout';
import {
  createBuildingGroup,
  createPalmTreeGroup,
  createStreetLampGroup,
  createTrafficLightGantry,
  type TrafficLightRig,
} from './models';
import { batchStaticCityMeshes } from './staticBatcher';
import type { ProceduralTexturePack } from './textures';
import { buildWorldLandmarks, type WorldLandmarkArtifacts } from './worldAssets';

export interface CitySceneArtifacts {
  root: THREE.Group;
  trafficLightRigs: TrafficLightRig[];
  oceanMesh: THREE.Mesh;
  solidHitMeshes: THREE.Object3D[];
  landmarks: WorldLandmarkArtifacts;
}

export function buildCityEnvironment(
  textures: ProceduralTexturePack,
  castShadows: boolean,
): CitySceneArtifacts {
  const root = new THREE.Group();
  const solidHitMeshes: THREE.Object3D[] = [];
  const trafficLightRigs: TrafficLightRig[] = [];

  // 1. Expanded Lush Valley Terrain & Photorealistic Downtown Asphalt Base
  const valleyGrassMat = new THREE.MeshStandardMaterial({
    color: 0x3b5839,
    roughness: 0.94,
    metalness: 0.02,
  });
  const valleyGround = new THREE.Mesh(new THREE.PlaneGeometry(1180, 560), valleyGrassMat);
  valleyGround.rotation.x = -Math.PI / 2;
  valleyGround.position.set(0, -0.04, -186);
  valleyGround.receiveShadow = true;
  root.add(valleyGround);
  solidHitMeshes.push(valleyGround);

  const asphaltMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.asphaltMap,
    bumpMap: textures.asphaltBump,
    bumpScale: 0.055,
    roughnessMap: textures.asphaltRoughness,
    roughness: 0.94,
    metalness: 0.04,
  });
  const groundPlane = new THREE.Mesh(new THREE.PlaneGeometry(210, 194), asphaltMat);
  groundPlane.rotation.x = -Math.PI / 2;
  groundPlane.position.set(0, 0, -14);
  groundPlane.receiveShadow = true;
  root.add(groundPlane);
  solidHitMeshes.push(groundPlane);

  const hwMat = new THREE.MeshStandardMaterial({
    color: 0x3f434c,
    roughness: 0.92,
    metalness: 0.04,
  });
  const hwWidth = ROAD_HALF_WIDTH * 2;
  for (const mx of [-144, 144]) {
    const midHw = new THREE.Mesh(new THREE.PlaneGeometry(hwWidth, 322), hwMat);
    midHw.rotation.x = -Math.PI / 2;
    midHw.position.set(mx, 0.005, -82);
    midHw.receiveShadow = true;
    root.add(midHw);
    solidHitMeshes.push(midHw);
  }
  for (const rc of ROAD_COORDS) {
    // Terminate x=-24 boulevard cleanly at Expressway NH-31 T-junction (no road into station wall!)
    const extNLen = rc === -24 ? 44 : 144;
    const extNCenterZ = rc === -24 ? -114 : -170;
    const extN = new THREE.Mesh(new THREE.PlaneGeometry(hwWidth, extNLen), hwMat);
    extN.rotation.x = -Math.PI / 2;
    extN.position.set(rc, 0.004, extNCenterZ);
    const extW = new THREE.Mesh(new THREE.PlaneGeometry(148, hwWidth), hwMat);
    extW.rotation.x = -Math.PI / 2;
    extW.position.set(-170, 0.004, rc);
    const extE = new THREE.Mesh(new THREE.PlaneGeometry(148, hwWidth), hwMat);
    extE.rotation.x = -Math.PI / 2;
    extE.position.set(170, 0.004, rc);
    root.add(extN, extW, extE);
    solidHitMeshes.push(extN, extW, extE);
  }

  // 2. Realistic Slightly Weathered Traffic Road Markings (offset +0.025 on Y to prevent Z-fighting)
  const yellowLineMat = new THREE.MeshStandardMaterial({
    color: 0xd9a83e,
    roughness: 0.85,
    metalness: 0.0,
    transparent: true,
    opacity: 0.86,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const whiteLineMat = new THREE.MeshStandardMaterial({
    color: 0xdcdad4,
    roughness: 0.88,
    metalness: 0.0,
    transparent: true,
    opacity: 0.82,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const roadMin = -WORLD_HALF_SIZE;
  const roadMax = BOARDWALK_START_Z;
  const roadSpan = roadMax - roadMin;

  const dashGeoNS = new THREE.PlaneGeometry(0.2, 3.4);
  dashGeoNS.rotateX(-Math.PI / 2);
  const dashGeoEW = new THREE.PlaneGeometry(3.4, 0.2);
  dashGeoEW.rotateX(-Math.PI / 2);

  for (const rx of ROAD_COORDS) {
    const minDashZ = rx === -24 ? EXPRESSWAY_Z + 14 : NORTH_RING_Z + 10;
    for (let z = minDashZ; z <= 76; z += 7.5) {
      if (ROAD_COORDS.some((rz) => Math.abs(z - rz) < ROAD_HALF_WIDTH + 1.5)) continue;
      if (Math.abs(z - EXPRESSWAY_Z) < 13) continue;
      if (Math.abs(z - -188) < 7) continue;
      const dash = new THREE.Mesh(dashGeoNS, yellowLineMat);
      dash.position.set(rx, 0.026, z);
      root.add(dash);
    }
  }
  for (const mx of MID_RING_X_COORDS) {
    for (let z = NORTH_RING_Z + 10; z <= 74; z += 10) {
      if (ROAD_COORDS.some((rz) => Math.abs(z - rz) < ROAD_HALF_WIDTH + 2)) continue;
      if (Math.abs(z - EXPRESSWAY_Z) < 13 || Math.abs(z - -188) < 7) continue;
      const dash = new THREE.Mesh(dashGeoNS, yellowLineMat);
      dash.position.set(mx, 0.026, z);
      root.add(dash);
    }
  }
  for (const rz of ROAD_COORDS) {
    for (let x = -232; x <= 232; x += 8.5) {
      if ([...ROAD_COORDS, ...MID_RING_X_COORDS, ...OUTER_ROAD_COORDS].some((rx) => Math.abs(x - rx) < ROAD_HALF_WIDTH + 1.8)) continue;
      const dash = new THREE.Mesh(dashGeoEW, yellowLineMat);
      dash.position.set(x, 0.026, rz);
      root.add(dash);
    }
  }
  for (let x = -230; x <= 230; x += 10) {
    if ([...ROAD_COORDS, ...MID_RING_X_COORDS, ...OUTER_ROAD_COORDS].some((rx) => Math.abs(x - rx) < ROAD_HALF_WIDTH + 2)) continue;
    const dash = new THREE.Mesh(dashGeoEW, yellowLineMat);
    dash.position.set(x, 0.026, NORTH_RING_Z);
    root.add(dash);
  }

  // Crosswalk stripes at all 16 intersections
  const stripeGeoNS = new THREE.PlaneGeometry(0.6, 2.5);
  stripeGeoNS.rotateX(-Math.PI / 2);
  const stripeGeoEW = new THREE.PlaneGeometry(2.5, 0.6);
  stripeGeoEW.rotateX(-Math.PI / 2);

  for (const inter of INTERSECTIONS) {
    for (let s = -4.5; s <= 4.5; s += 1.8) {
      const cwN = new THREE.Mesh(stripeGeoNS, whiteLineMat);
      cwN.position.set(inter.x + s, 0.028, inter.z - ROAD_HALF_WIDTH - 1.3);
      const cwS = new THREE.Mesh(stripeGeoNS, whiteLineMat);
      cwS.position.set(inter.x + s, 0.028, inter.z + ROAD_HALF_WIDTH + 1.3);
      const cwW = new THREE.Mesh(stripeGeoEW, whiteLineMat);
      cwW.position.set(inter.x - ROAD_HALF_WIDTH - 1.3, 0.028, inter.z + s);
      const cwE = new THREE.Mesh(stripeGeoEW, whiteLineMat);
      cwE.position.set(inter.x + ROAD_HALF_WIDTH + 1.3, 0.028, inter.z + s);
      root.add(cwN, cwS, cwW, cwE);
    }
  }

  // 3. Raised Photorealistic Poured Concrete Sidewalk Blocks + Concrete Curb Rim
  const sidewalkMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.sidewalkMap,
    bumpMap: textures.sidewalkBump,
    bumpScale: 0.045,
    roughness: 0.88,
    metalness: 0.02,
  });
  const curbMat = new THREE.MeshStandardMaterial({
    color: 0xb2ada4,
    roughness: 0.9,
    metalness: 0.02,
  });

  const blockCenters = [-48, 0, 48];
  const blockSize = 34;
  for (const cz of blockCenters) {
    for (const cx of blockCenters) {
      const slab = new THREE.Mesh(
        new THREE.BoxGeometry(blockSize, SIDEWALK_Y, blockSize),
        [curbMat, curbMat, sidewalkMat, curbMat, curbMat, curbMat],
      );
      slab.position.set(cx, SIDEWALK_Y * 0.5, cz);
      slab.receiveShadow = true;
      root.add(slab);
      solidHitMeshes.push(slab);
    }
  }

  // Realistic Architectural Limestone Fountain & Reflecting Pool on Sunset Spire Plaza
  const plazaRimMat = new THREE.MeshStandardMaterial({ color: 0xd8d2c7, roughness: 0.72, metalness: 0.05 });
  const poolRim = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.52, 6.2), plazaRimMat);
  poolRim.position.set(0, SIDEWALK_Y + 0.26, 9.2);
  const poolWater = new THREE.Mesh(
    new THREE.PlaneGeometry(9.4, 5.1),
    new THREE.MeshPhysicalMaterial({
      color: 0x1a758c,
      roughness: 0.08,
      metalness: 0.35,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      bumpMap: textures.waterNormalBump,
      bumpScale: 0.03,
    }),
  );
  poolWater.rotation.x = -Math.PI / 2;
  poolWater.position.set(0, SIDEWALK_Y + 0.45, 9.2);
  root.add(poolRim, poolWater);

  // Subtle architectural stone planters flanking Sunset Spire reflecting pool
  const shrubMat = new THREE.MeshStandardMaterial({ color: 0x3b6338, roughness: 0.85, metalness: 0.02 });
  const planterCoords: [number, number][] = [
    [-7.4, 9.2],
    [7.4, 9.2],
    [-7.4, 13.4],
    [7.4, 13.4],
  ];
  for (const [plx, plz] of planterCoords) {
    const planterBox = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.56, 1.5), plazaRimMat);
    planterBox.position.set(plx, SIDEWALK_Y + 0.28, plz);
    planterBox.receiveShadow = true;
    const shrub = new THREE.Mesh(new THREE.DodecahedronGeometry(0.68, 1), shrubMat);
    shrub.scale.set(1.05, 0.72, 1.05);
    shrub.position.set(plx, SIDEWALK_Y + 0.72, plz);
    root.add(planterBox, shrub);
  }

  // 4. Expanded Ganga Riverfront Promenade, Two Arched Bridges, Wide Flowing River & South Bank Highway
  const boardwalkMat = new THREE.MeshStandardMaterial({ color: 0x9c8267, roughness: 0.86 });
  const boardwalk = new THREE.Mesh(new THREE.BoxGeometry(640, 0.24, 10), boardwalkMat);
  boardwalk.position.set(0, 0.12, BOARDWALK_START_Z + 5);
  boardwalk.receiveShadow = true;
  root.add(boardwalk);

  const railMat = new THREE.MeshStandardMaterial({ color: 0xcfd4da, roughness: 0.35, metalness: 0.75 });
  const railSegments: [number, number][] = [];
  let cursorX = -320;
  for (const bx of BRIDGE_X_COORDS) {
    railSegments.push([cursorX, bx - BRIDGE_HALF_WIDTH]);
    cursorX = bx + BRIDGE_HALF_WIDTH;
  }
  railSegments.push([cursorX, 320]);
  for (const [rStart, rEnd] of railSegments) {
    const segLen = rEnd - rStart;
    if (segLen <= 1) continue;
    const railBar = new THREE.Mesh(new THREE.BoxGeometry(segLen, 0.12, 0.14), railMat);
    railBar.position.set((rStart + rEnd) * 0.5, 1.05, OCEAN_START_Z - 0.8);
    root.add(railBar);
  }

  const sandMat = new THREE.MeshStandardMaterial({ color: 0xd6c4a3, roughness: 0.95 });
  const northSand = new THREE.Mesh(new THREE.PlaneGeometry(1280, 14), sandMat);
  northSand.rotation.x = -Math.PI / 2;
  northSand.position.set(0, -0.22, OCEAN_START_Z + 5);
  const southSand = new THREE.Mesh(new THREE.PlaneGeometry(1280, 14), sandMat);
  southSand.rotation.x = -Math.PI / 2;
  southSand.position.set(0, -0.14, RIVER_END_Z + 2);
  root.add(northSand, southSand);

  const riverDepth = RIVER_END_Z - OCEAN_START_Z + 22;
  const oceanMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1280, riverDepth),
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.waterMap,
      bumpMap: textures.waterNormalBump,
      bumpScale: 0.14,
      roughness: 0.42,
      metalness: 0.08,
    }),
  );
  oceanMesh.rotation.x = -Math.PI / 2;
  oceanMesh.position.set(0, -0.55, (OCEAN_START_Z + RIVER_END_Z) * 0.5);
  root.add(oceanMesh);

  const southLand = new THREE.Mesh(new THREE.PlaneGeometry(1240, 440), valleyGrassMat);
  southLand.rotation.x = -Math.PI / 2;
  southLand.position.set(0, 0.08, RIVER_END_Z + 220);
  southLand.receiveShadow = true;
  root.add(southLand);
  solidHitMeshes.push(southLand);

  const southRoad = new THREE.Mesh(new THREE.PlaneGeometry(554, hwWidth + 3), hwMat);
  southRoad.rotation.x = -Math.PI / 2;
  southRoad.position.set(-21, 0.18, SOUTH_BANK_ROAD_Z);
  southRoad.receiveShadow = true;
  root.add(southRoad);
  solidHitMeshes.push(southRoad);
  for (let x = -286; x <= 246; x += 10) {
    if (BRIDGE_X_COORDS.some((bx) => Math.abs(x - bx) < hwWidth * 0.6)) continue;
    const dash = new THREE.Mesh(dashGeoEW, yellowLineMat);
    dash.position.set(x, 0.21, SOUTH_BANK_ROAD_Z);
    root.add(dash);
  }
  for (const hx of OUTER_ROAD_COORDS) {
    for (let z = -226; z <= 74; z += 12) {
      if (ROAD_COORDS.some((rz) => Math.abs(z - rz) < hwWidth * 0.6)) continue;
      const dash = new THREE.Mesh(dashGeoNS, yellowLineMat);
      dash.position.set(hx, 0.032, z);
      root.add(dash);
    }
  }
  for (const bx of BRIDGE_X_COORDS) {
    // South bank approach road (links bridge south exit cleanly to South Bank Highway z=196)
    const connS = new THREE.Mesh(new THREE.PlaneGeometry(BRIDGE_HALF_WIDTH * 2, SOUTH_BANK_ROAD_Z - RIVER_END_Z + 14), hwMat);
    connS.rotation.x = -Math.PI / 2;
    connS.position.set(bx, 0.185, (RIVER_END_Z + SOUTH_BANK_ROAD_Z) * 0.5);
    connS.receiveShadow = true;
    root.add(connS);
    solidHitMeshes.push(connS);
    for (let z = RIVER_END_Z + 4; z < SOUTH_BANK_ROAD_Z - 4; z += 7) {
      const dash = new THREE.Mesh(dashGeoNS, yellowLineMat);
      dash.position.set(bx, 0.215, z);
      root.add(dash);
    }

    // North bank approach road (links z=72 riverfront boulevard straight across boardwalk onto all 4 bridges)
    const connNLen = OCEAN_START_Z - 72 + 4;
    const connN = new THREE.Mesh(new THREE.PlaneGeometry(BRIDGE_HALF_WIDTH * 2, connNLen), hwMat);
    connN.rotation.x = -Math.PI / 2;
    connN.position.set(bx, 0.255, (72 + OCEAN_START_Z) * 0.5);
    connN.receiveShadow = true;
    root.add(connN);
    solidHitMeshes.push(connN);
    for (let z = 75; z < OCEAN_START_Z - 1; z += 6.5) {
      const dash = new THREE.Mesh(dashGeoNS, yellowLineMat);
      dash.position.set(bx, 0.282, z);
      root.add(dash);
    }
    // Concrete curb edges flanking every north bridge entrance
    for (const side of [-1, 1]) {
      const curbN = new THREE.Mesh(
        new THREE.BoxGeometry(0.65, 0.42, OCEAN_START_Z - BOARDWALK_START_Z + 1.5),
        new THREE.MeshStandardMaterial({ color: 0x9aa2ae, roughness: 0.78 }),
      );
      curbN.position.set(bx + side * (BRIDGE_HALF_WIDTH - 0.32), 0.28, (BOARDWALK_START_Z + OCEAN_START_Z) * 0.5);
      root.add(curbN);
    }
  }

  // Four Grand Arched Cable-Stayed Ganga River Bridges (exact quaternion-oriented cables & deep riverbed piers)
  const bridgeConcreteMat = new THREE.MeshStandardMaterial({ color: 0x9aa2ae, roughness: 0.78 });
  const bridgePierDarkMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.85 });
  const bridgeDeckMat = new THREE.MeshStandardMaterial({ color: 0x454a54, roughness: 0.88 });
  const bridgeSteelMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.34, metalness: 0.68 });
  const cableMat = new THREE.MeshStandardMaterial({ color: 0xdbeafe, roughness: 0.32, metalness: 0.72 });
  const anchorMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.7 });
  const beaconRedMat = new THREE.MeshBasicMaterial({ color: 0xff3b30 });
  const bridgeSpan = RIVER_END_Z - OCEAN_START_Z;
  const bridgeSegs = 14;
  const _upAxis = new THREE.Vector3(0, 1, 0);
  const addCableBetween = (
    p1: THREE.Vector3,
    p2: THREE.Vector3,
    radius: number,
    mat: THREE.Material,
  ) => {
    const dir = new THREE.Vector3().subVectors(p2, p1);
    const len = dir.length();
    if (len < 0.05) return;
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, len, 6), mat);
    cyl.position.copy(p1).add(p2).multiplyScalar(0.5);
    cyl.quaternion.setFromUnitVectors(_upAxis, dir.normalize());
    root.add(cyl);
  };

  for (const bx of BRIDGE_X_COORDS) {
    const segLen = bridgeSpan / bridgeSegs;
    for (let i = 0; i < bridgeSegs; i++) {
      const t0 = i / bridgeSegs;
      const t1 = (i + 1) / bridgeSegs;
      const tm = (t0 + t1) * 0.5;
      const z0 = OCEAN_START_Z + t0 * bridgeSpan;
      const z1 = OCEAN_START_Z + t1 * bridgeSpan;
      const zm = OCEAN_START_Z + tm * bridgeSpan;
      const y0 = getBridgeDeckY(z0);
      const y1 = getBridgeDeckY(z1);
      const ym = (y0 + y1) * 0.5;
      const tilt = Math.atan2(y1 - y0, segLen);
      const len = Math.hypot(segLen, y1 - y0) + 0.14;

      const deck = new THREE.Mesh(new THREE.BoxGeometry(BRIDGE_HALF_WIDTH * 2, 0.58, len), bridgeDeckMat);
      deck.position.set(bx, ym - 0.29, zm);
      deck.rotation.x = -tilt;
      deck.receiveShadow = true;
      root.add(deck);
      solidHitMeshes.push(deck);

      // Side concrete parapets seated flush on deck edges
      for (const side of [-1, 1]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.0, len), bridgeConcreteMat);
        rail.position.set(bx + side * (BRIDGE_HALF_WIDTH - 0.32), ym + 0.48, zm);
        rail.rotation.x = -tilt;
        root.add(rail);
      }
    }

    // Continuous tensioned steel safety guardrail ropes & concrete posts along both parapets
    const postCount = 12;
    for (const side of [-1, 1]) {
      const px = bx + side * (BRIDGE_HALF_WIDTH - 0.32);
      const prevTop = new THREE.Vector3();
      const prevMid = new THREE.Vector3();
      for (let pi = 0; pi <= postCount; pi++) {
        const pz = OCEAN_START_Z + (pi / postCount) * bridgeSpan;
        const py = getBridgeDeckY(pz);
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.15, 0.24), bridgeSteelMat);
        post.position.set(px, py + 1.12, pz);
        root.add(post);
        const curTop = new THREE.Vector3(px, py + 1.62, pz);
        const curMid = new THREE.Vector3(px, py + 1.24, pz);
        if (pi > 0) {
          addCableBetween(prevTop, curTop, 0.045, cableMat);
          addCableBetween(prevMid, curMid, 0.032, cableMat);
        }
        prevTop.copy(curTop);
        prevMid.copy(curMid);
      }
    }

    // Deep concrete bank piers positioned near shores (t = 0.10 / 0.90) leaving wide pier-free north & south ship channels
    for (const pt of BRIDGE_PIER_TS) {
      const pz = OCEAN_START_Z + pt * bridgeSpan;
      const py = getBridgeDeckY(pz);
      const pierCap = new THREE.Mesh(new THREE.BoxGeometry(BRIDGE_HALF_WIDTH * 2 + 1.2, 0.75, 2.2), bridgeConcreteMat);
      pierCap.position.set(bx, py - 0.85, pz);
      root.add(pierCap);
      for (const side of [-1, 1]) {
        const shaftH = Math.max(2.0, py - 1.1 + 3.6);
        const shaft = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.25, shaftH, 12), bridgePierDarkMat);
        shaft.position.set(bx + side * (BRIDGE_HALF_WIDTH - 2.6), -3.6 + shaftH * 0.5, pz);
        root.add(shaft);
      }
    }

    // Center cable-stayed twin portal pylon towers directly over deep riverbed piers
    const midZ = (OCEAN_START_Z + RIVER_END_Z) * 0.5;
    const midDeckY = getBridgeDeckY(midZ);
    const pylonTopY = 27.5;
    const pylonH = pylonTopY - (midDeckY - 0.4);
    for (const side of [-1, 1]) {
      const pylonX = bx + side * (BRIDGE_HALF_WIDTH + 0.1);
      // Submerged concrete caisson pier directly centered under pylon tower
      const caissonH = midDeckY + 4.0;
      const caisson = new THREE.Mesh(new THREE.BoxGeometry(2.6, caissonH, 3.8), bridgePierDarkMat);
      caisson.position.set(pylonX, -4.0 + caissonH * 0.5, midZ);
      root.add(caisson);
      // Waterline collar footing
      const collar = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.9, 4.5), bridgeConcreteMat);
      collar.position.set(pylonX, 0.05, midZ);
      root.add(collar);
      // Pier cap seat
      const seat = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.7, 3.4), bridgeConcreteMat);
      seat.position.set(pylonX, midDeckY - 0.25, midZ);
      root.add(seat);

      // Steel portal pylon tower standing squarely on pier seat
      const pylon = new THREE.Mesh(new THREE.BoxGeometry(1.35, pylonH, 1.7), bridgeSteelMat);
      pylon.position.set(pylonX, midDeckY - 0.4 + pylonH * 0.5, midZ);
      root.add(pylon);
      // Red aviation warning beacon on top of each tower
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 8), beaconRedMat);
      beacon.position.set(pylonX, pylonTopY + 0.35, midZ);
      root.add(beacon);

      // Properly oriented harp/fan stay cables anchored EXACTLY from pylon saddles to deck parapet blocks
      const stayPairs: ReadonlyArray<readonly [number, number]> = [
        [26.2, -32],
        [24.4, -23],
        [22.6, -14],
        [26.2, 32],
        [24.4, 23],
        [22.6, 14],
      ];
      for (const [topY, cOff] of stayPairs) {
        const targetZ = midZ + cOff;
        const deckY = getBridgeDeckY(targetZ);
        const anchorX = bx + side * (BRIDGE_HALF_WIDTH - 0.32);
        const anchorY = deckY + 0.98;

        // Concrete cable anchor block sitting firmly on parapet
        const socket = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.55, 0.95), anchorMat);
        socket.position.set(anchorX, deckY + 0.85, targetZ);
        root.add(socket);

        const pTop = new THREE.Vector3(pylonX, topY, midZ);
        const pDeck = new THREE.Vector3(anchorX, anchorY, targetZ);
        addCableBetween(pTop, pDeck, 0.085, cableMat);
      }
    }

    // Two overhead portal crossbeams spanning pylon-to-pylon above the high shipping arch
    const lowerCrossBeam = new THREE.Mesh(new THREE.BoxGeometry(BRIDGE_HALF_WIDTH * 2 + 0.6, 1.0, 1.35), bridgeSteelMat);
    lowerCrossBeam.position.set(bx, 18.6, midZ);
    const upperCrossBeam = new THREE.Mesh(new THREE.BoxGeometry(BRIDGE_HALF_WIDTH * 2 + 0.6, 1.25, 1.55), bridgeSteelMat);
    upperCrossBeam.position.set(bx, 25.8, midZ);
    root.add(lowerCrossBeam, upperCrossBeam);

    // Bridge yellow median dashes pitched cleanly with the arched deck
    for (let z = OCEAN_START_Z + 4; z < RIVER_END_Z - 2; z += 7) {
      const y = getBridgeDeckY(z) + 0.05;
      const slope = getBridgeDeckY(z + 0.5) - getBridgeDeckY(z - 0.5);
      const dash = new THREE.Mesh(dashGeoNS, yellowLineMat);
      dash.position.set(bx, y, z);
      dash.rotation.x = -Math.atan(slope);
      root.add(dash);
    }
  }

  // 4b. Sculpted Continuous Multi-Peak Mountain Ranges Framing North, West, East & South Horizons!
  const buildMountainRange = (
    width: number,
    depth: number,
    segX: number,
    segZ: number,
    posX: number,
    posZ: number,
    maxHeight: number,
    snowStart: number,
    seed: number,
  ): THREE.Mesh => {
    const geo = new THREE.PlaneGeometry(width, depth, segX, segZ);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const col = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const lx = pos.getX(i);
      const lz = pos.getZ(i);
      // Taper cleanly to 0 at edges so ranges melt smoothly into valley meadows
      const nx = lx / (width * 0.5);
      const nz = lz / (depth * 0.5);
      const edgeX = Math.max(0, 1 - Math.pow(Math.abs(nx), 2.4));
      const edgeZ = Math.max(0, 1 - Math.pow(Math.abs(nz), 1.9));
      const mask = edgeX * edgeZ;

      const wx = posX + lx;
      const wz = posZ + lz;
      // Multi-octave ridged alpine peak shaping
      const ridge1 = Math.abs(Math.sin(wx * 0.017 + seed) * Math.cos(wz * 0.021 - seed * 0.6));
      const ridge2 = 1 - Math.abs(Math.sin(wx * 0.039 - wz * 0.034 + seed * 1.3));
      const ridge3 = Math.abs(Math.sin(wx * 0.085 + wz * 0.072 + seed * 2.1));
      const hNorm = Math.pow(ridge1 * 0.56 + ridge2 * 0.30 + ridge3 * 0.14, 1.3);
      let y = mask * maxHeight * (0.24 + hNorm * 0.98);
      // Lift mountain slopes cleanly above ALL 6 legs of the connected tunnel network (generous margin so coarse triangles never sag inside)
      const tunPad = EXPRESSWAY_HALF_WIDTH + 20;
      const inEntryCorridor =
        ((posX < -300 && wx <= -258) || (posX > 300 && wx >= 258)) &&
        Math.abs(wz - EXPRESSWAY_Z) < tunPad;
      const inWestShaft =
        wz <= EXPRESSWAY_Z + tunPad &&
        wz >= EXPRESSWAY_TUNNEL_NORTH_Z - tunPad &&
        Math.abs(wx - EXPRESSWAY_TUNNEL_WEST_END_X) < tunPad;
      const inEastSubRiverShaft =
        wz <= EXPRESSWAY_TUNNEL_SOUTH_Z + tunPad &&
        wz >= EXPRESSWAY_TUNNEL_NORTH_Z - tunPad &&
        Math.abs(wx - EXPRESSWAY_TUNNEL_EAST_END_X) < tunPad;
      const inNorthConnector =
        wx >= EXPRESSWAY_TUNNEL_WEST_END_X - tunPad &&
        wx <= EXPRESSWAY_TUNNEL_EAST_END_X + tunPad &&
        Math.abs(wz - EXPRESSWAY_TUNNEL_NORTH_Z) < tunPad;
      const inSouthBankConnector =
        posX > 300 &&
        wx >= EXPRESSWAY_TUNNEL_SOUTH_PORTAL_X + 6 &&
        wx <= EXPRESSWAY_TUNNEL_EAST_END_X + tunPad &&
        Math.abs(wz - EXPRESSWAY_TUNNEL_SOUTH_Z) < tunPad;
      if (inEntryCorridor || inWestShaft || inEastSubRiverShaft || inNorthConnector || inSouthBankConnector) {
        y = Math.max(y, 12.6);
      }
      pos.setY(i, y - 0.35);

      // Elevation-based geological vertex colors (grass -> warm rock -> alpine slate -> sunlit snow peaks)
      const rel = y / Math.max(1, maxHeight);
      if (y > snowStart) {
        col.setRGB(0.91, 0.93, 0.97); // crisp snow-capped peak
      } else if (rel > 0.48) {
        col.setRGB(0.39, 0.39, 0.44); // alpine slate rock
      } else if (rel > 0.24) {
        col.setRGB(0.40, 0.36, 0.30); // warm granite mid-slope
      } else {
        col.setRGB(0.22, 0.36, 0.21); // lush valley foothill grass
      }
      colors[i * 3] = col.r;
      colors[i * 3 + 1] = col.g;
      colors[i * 3 + 2] = col.b;
    }

    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();

    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.93,
      metalness: 0.03,
      flatShading: true,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(posX, 0, posZ);
    mesh.receiveShadow = true;
    return mesh;
  };

  root.add(buildMountainRange(1180, 190, 84, 24, 0, -384, 132, 76, 0.8));
  root.add(buildMountainRange(180, 920, 22, 66, -412, 95, 88, 62, 2.3));
  root.add(buildMountainRange(180, 920, 22, 66, 412, 95, 86, 60, 4.1));
  root.add(buildMountainRange(1240, 160, 72, 18, 0, 550, 68, 999, 5.7));

  // Sculpted Multi-Tier Foothill Pine Trees & Roadside Granite Boulders (single source of truth with collisions)
  const pineRootGeo = new THREE.CylinderGeometry(0.28, 0.44, 0.85, 8);
  const pineTrunkGeo = new THREE.CylinderGeometry(0.14, 0.3, 4.6, 8);
  const pineTier1Geo = new THREE.ConeGeometry(2.5, 3.6, 9);
  const pineTier2Geo = new THREE.ConeGeometry(2.0, 3.3, 9);
  const pineTier3Geo = new THREE.ConeGeometry(1.38, 2.9, 8);
  const pineTier4Geo = new THREE.ConeGeometry(0.76, 2.1, 7);
  const pineTrunkMat = new THREE.MeshStandardMaterial({ color: 0x4a3525, roughness: 0.92, metalness: 0.02 });
  const pineFoliageDark = new THREE.MeshStandardMaterial({ color: 0x1f4025, roughness: 0.88, metalness: 0.02 });
  const pineFoliageMid = new THREE.MeshStandardMaterial({ color: 0x2d5a34, roughness: 0.84, metalness: 0.02 });
  const boulderMat = new THREE.MeshStandardMaterial({ color: 0x676b73, roughness: 0.92, flatShading: true });
  const boulderGeo = new THREE.DodecahedronGeometry(1.35, 1);

  for (const [tx, tz, ts] of OUTER_PINE_TREES) {
    const tGroup = new THREE.Group();
    const flare = new THREE.Mesh(pineRootGeo, pineTrunkMat);
    flare.position.y = 0.38;
    const tr = new THREE.Mesh(pineTrunkGeo, pineTrunkMat);
    tr.position.y = 2.3;
    tr.castShadow = castShadows;
    const c1 = new THREE.Mesh(pineTier1Geo, pineFoliageDark);
    c1.position.y = 3.2;
    c1.rotation.y = (tx * 0.43 + tz * 0.17) % Math.PI;
    c1.castShadow = castShadows;
    const c2 = new THREE.Mesh(pineTier2Geo, pineFoliageMid);
    c2.position.y = 4.95;
    c2.rotation.y = (tx * 0.21 + tz * 0.61) % Math.PI;
    c2.castShadow = castShadows;
    const c3 = new THREE.Mesh(pineTier3Geo, pineFoliageDark);
    c3.position.y = 6.55;
    c3.rotation.y = (tx * 0.55 - tz * 0.31) % Math.PI;
    const c4 = new THREE.Mesh(pineTier4Geo, pineFoliageMid);
    c4.position.y = 7.95;
    tGroup.add(flare, tr, c1, c2, c3, c4);
    tGroup.scale.setScalar(ts);
    const baseY = tz >= RIVER_END_Z ? 0.08 : groundHeightAt(tx, tz);
    tGroup.position.set(tx, baseY, tz);
    root.add(tGroup);
    solidHitMeshes.push(tr);
  }
  for (const [bx, bz, bs] of BOULDER_SPOTS) {
    const b = new THREE.Mesh(boulderGeo, boulderMat);
    b.scale.set(bs * 1.25, bs * 0.72, bs * 1.05);
    const baseY = bz >= RIVER_END_Z ? 0.08 : groundHeightAt(bx, bz);
    b.position.set(bx, baseY + bs * 0.36, bz);
    b.rotation.set(0.15, (bx * 0.3 + bz * 0.2) % Math.PI, 0.08);
    b.receiveShadow = true;
    root.add(b);
    solidHitMeshes.push(b);
  }

  // 5. All 14 Photorealistic Architectural Buildings + Storefront Signs
  for (const b of CITY_BUILDINGS) {
    const bGroup = createBuildingGroup(b, textures, castShadows);
    root.add(bGroup);
    solidHitMeshes.push(bGroup);
  }

  // 6. Removed obsolete pre-expansion uncollided distant skyline boxes that blocked Expressway NH-31 & West/East roads.
  // The expanded map now features 37 real, fully collided CITY_BUILDINGS extending across all outer districts.

  // 7. Realistic Coastal Palm Trees lining boulevards, plaza, and oceanfront boardwalk (synced with SOLID_PROP_CIRCLES)
  for (const [px, pz, sc] of PALM_TREE_SPOTS) {
    const palm = createPalmTreeGroup(sc, textures.palmBarkMap, textures.palmFrondMap);
    // Ground palms accurately on south bank (0.08), boardwalk (0.24), or downtown sidewalk (SIDEWALK_Y)
    const groundY = pz >= RIVER_END_Z ? 0.08 : pz >= BOARDWALK_START_Z ? 0.24 : SIDEWALK_Y;
    palm.position.set(px, groundY, pz);
    palm.rotation.y = (px * 0.37 + pz * 0.21) % (Math.PI * 2);
    root.add(palm);
  }

  // 8. Street Lamps along main Sunset Boulevard & Central Avenue (synced with SOLID_PROP_CIRCLES)
  for (const [lx, lz, rot] of STREET_LAMP_SPOTS) {
    const lamp = createStreetLampGroup();
    lamp.position.set(lx, SIDEWALK_Y, lz);
    lamp.rotation.y = rot;
    root.add(lamp);
  }

  // 9. Interactive Traffic Light Gantries at all 16 intersections
  for (const inter of INTERSECTIONS) {
    const rig = createTrafficLightGantry();
    rig.group.position.set(inter.x, 0, inter.z);
    root.add(rig.group);
    trafficLightRigs.push(rig);
  }

  // 10. Iconic Bihar / JP Ganga Path Overhead Blue Highway Gantries & Black-Yellow Median Dividers
  const createHighwayGantry = (
    topLine: string,
    subLine: string,
    x: number,
    z: number,
    rotY: number,
  ): THREE.Group => {
    const g = new THREE.Group();
    const steelMat = new THREE.MeshStandardMaterial({
      color: 0xbec6cf,
      roughness: 0.42,
      metalness: 0.72,
    });
    const span = 15.6;
    const height = 6.8;

    const leftPost = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, height, 10), steelMat);
    leftPost.position.set(-span * 0.5, height * 0.5, 0);
    const rightPost = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, height, 10), steelMat);
    rightPost.position.set(span * 0.5, height * 0.5, 0);
    const topBeam = new THREE.Mesh(new THREE.BoxGeometry(span + 0.6, 0.34, 0.34), steelMat);
    topBeam.position.set(0, height - 0.15, 0);
    g.add(leftPost, rightPost, topBeam);

    // Reflective NHAI/Bihar Blue Overhead Signboard Canvas
    const cv = document.createElement('canvas');
    cv.width = 1024;
    cv.height = 256;
    const ctx = cv.getContext('2d')!;
    ctx.fillStyle = '#0d4785';
    ctx.fillRect(0, 0, 1024, 256);
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 10;
    ctx.strokeRect(14, 14, 996, 228);

    // Subtle Bihar saffron-green accent ribbon at top inner border
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(24, 24, 976, 8);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 68px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(topLine, 512, 106);

    ctx.fillStyle = '#dbeafe';
    ctx.font = 'bold 40px system-ui, -apple-system, sans-serif';
    ctx.fillText(subLine, 512, 184);

    const signTex = new THREE.CanvasTexture(cv);
    signTex.colorSpace = THREE.SRGBColorSpace;
    const boardMat = new THREE.MeshStandardMaterial({
      map: signTex,
      roughness: 0.36,
      metalness: 0.12,
    });
    const backMat = new THREE.MeshStandardMaterial({ color: 0x7b8694, roughness: 0.65, metalness: 0.4 });
    const signBoard = new THREE.Mesh(
      new THREE.BoxGeometry(10.8, 2.35, 0.18),
      [backMat, backMat, backMat, backMat, boardMat, boardMat],
    );
    signBoard.position.set(0, height - 1.05, 0);
    g.add(signBoard);

    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    return g;
  };

  // Place iconic JP Ganga Path highway signboards on the main riverfront & central boulevard
  root.add(
    createHighwayGantry(
      'JP GANGA PATH · PATNA',
      '← DIGHA GHAT   ↑ PATNA MARINE DRIVE   GAYGHAT →',
      -24,
      8,
      0,
    ),
  );
  root.add(
    createHighwayGantry(
      'JP GANGA PATH (BIHAR)',
      '↑ PMCH · KANKARBAGH   |   GANGA RIVERFRONT →',
      0,
      72,
      Math.PI / 2,
    ),
  );

  // Yellow & Black painted Bihar highway median curb strips along main boulevards (between intersections)
  const yellowCurbMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.72 });
  const blackCurbMat = new THREE.MeshStandardMaterial({ color: 0x1e2229, roughness: 0.78 });
  const curbGeoEW = new THREE.BoxGeometry(2.2, 0.16, 0.36);
  const curbGeoNS = new THREE.BoxGeometry(0.36, 0.16, 2.2);

  for (let x = -60; x <= 60; x += 2.4) {
    if (ROAD_COORDS.some((rx) => Math.abs(x - rx) < ROAD_HALF_WIDTH + 3.2)) continue;
    const isYellow = Math.floor((x + 80) / 2.4) % 2 === 0;
    const m1 = new THREE.Mesh(curbGeoEW, isYellow ? yellowCurbMat : blackCurbMat);
    m1.position.set(x, 0.08, 72);
    const m2 = new THREE.Mesh(curbGeoEW, isYellow ? yellowCurbMat : blackCurbMat);
    m2.position.set(x, 0.08, 24);
    root.add(m1, m2);
  }
  for (let z = -60; z <= 60; z += 2.4) {
    if (ROAD_COORDS.some((rz) => Math.abs(z - rz) < ROAD_HALF_WIDTH + 3.2)) continue;
    const isYellow = Math.floor((z + 80) / 2.4) % 2 === 0;
    const m = new THREE.Mesh(curbGeoNS, isYellow ? yellowCurbMat : blackCurbMat);
    m.position.set(-24, 0.08, z);
    root.add(m);
  }

  // 8. Exact Map Perimeter Boundary Barricades & High-Visibility "NO ENTRY" Signs
  const makeHazardStripeTexture = (): THREE.CanvasTexture => {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 64;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 128, 64);
    ctx.fillStyle = '#dc2626';
    for (let i = -64; i < 192; i += 32) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 18, 0);
      ctx.lineTo(i - 14, 64);
      ctx.lineTo(i - 32, 64);
      ctx.closePath();
      ctx.fill();
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    return tex;
  };

  const makeNoEntrySignTexture = (): THREE.CanvasTexture => {
    const W = 1024;
    const H = 512;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d')!;

    // Deep crimson background with crisp outer white border
    ctx.fillStyle = '#b91c1c';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 22;
    ctx.strokeRect(20, 20, W - 40, H - 40);

    // Subtle darker inner frame for strong contrast
    ctx.fillStyle = '#991b1b';
    ctx.fillRect(36, 36, W - 72, H - 72);

    // Classic international No Entry roundel on left side
    const cx = 186;
    const cy = 222;
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(cx, cy, 108, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 18;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(cx - 72, cy - 22, 144, 44);

    // Bold "NO ENTRY" lettering constrained inside right column so it NEVER clips
    const textCenterX = 636;
    const maxTextWidth = 620;
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 124px system-ui, -apple-system, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('NO ENTRY', textCenterX, 190, maxTextWidth);

    // Secondary crisp yellow warning subtitle
    ctx.fillStyle = '#fde047';
    ctx.font = '800 48px system-ui, -apple-system, Arial, sans-serif';
    ctx.fillText('MAP BOUNDARY', textCenterX, 304, maxTextWidth);

    // Clipped bottom yellow-and-black hazard stripe band inside the inner frame
    const stripX = 36;
    const stripY = 406;
    const stripW = W - 72;
    const stripH = 68;
    ctx.save();
    ctx.beginPath();
    ctx.rect(stripX, stripY, stripW, stripH);
    ctx.clip();
    ctx.fillStyle = '#facc15';
    ctx.fillRect(stripX, stripY, stripW, stripH);
    ctx.fillStyle = '#18181b';
    for (let x = stripX - 80; x < stripX + stripW + 80; x += 72) {
      ctx.beginPath();
      ctx.moveTo(x, stripY);
      ctx.lineTo(x + 36, stripY);
      ctx.lineTo(x + 2, stripY + stripH);
      ctx.lineTo(x - 34, stripY + stripH);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    return tex;
  };

  const hazardBaseTex = makeHazardStripeTexture();
  const noEntrySignTex = makeNoEntrySignTexture();
  const boundaryPostMat = new THREE.MeshStandardMaterial({ color: 0x1f242d, roughness: 0.65, metalness: 0.5 });
  const signBackMat = new THREE.MeshStandardMaterial({ color: 0x262a33, roughness: 0.8, metalness: 0.3 });
  const signFaceMat = new THREE.MeshStandardMaterial({
    map: noEntrySignTex,
    emissive: 0xffffff,
    emissiveMap: noEntrySignTex,
    emissiveIntensity: 0.16,
    roughness: 0.42,
    metalness: 0.08,
  });
  const signBoardGeo = new THREE.BoxGeometry(9.6, 4.8, 0.3);
  const signPostGeo = new THREE.CylinderGeometry(0.18, 0.22, 3.6, 8);
  const barrierPostGeo = new THREE.BoxGeometry(0.45, 2.55, 0.45);
  const cornerPillarGeo = new THREE.BoxGeometry(1.05, 2.75, 1.05);
  const railCapMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.55, metalness: 0.25 });

  const hazardWallMatCache = new Map<number, THREE.MeshStandardMaterial>();

  const addBoundarySegment = (
    x1: number,
    z1: number,
    x2: number,
    z2: number,
    baseY: number,
    inwardRotY: number,
    signPositions: number[],
  ) => {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    const isEW = Math.abs(dx) >= Math.abs(dz);
    const reps = Math.max(1, Math.round(len / 6.5));
    let wallMat = hazardWallMatCache.get(reps);
    if (!wallMat) {
      const tex = new THREE.CanvasTexture(hazardBaseTex.image as HTMLCanvasElement);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.repeat.set(reps, 1);
      wallMat = new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.72,
        metalness: 0.12,
      });
      hazardWallMatCache.set(reps, wallMat);
    }
    const wall = new THREE.Mesh(
      isEW ? new THREE.BoxGeometry(len, 1.45, 0.65) : new THREE.BoxGeometry(0.65, 1.45, len),
      wallMat,
    );
    wall.position.set((x1 + x2) * 0.5, baseY + 0.72, (z1 + z2) * 0.5);
    root.add(wall);
    solidHitMeshes.push(wall);

    // Bright red top warning rail
    const topRail = new THREE.Mesh(
      isEW ? new THREE.BoxGeometry(len, 0.24, 0.36) : new THREE.BoxGeometry(0.36, 0.24, len),
      railCapMat,
    );
    topRail.position.set((x1 + x2) * 0.5, baseY + 2.25, (z1 + z2) * 0.5);
    root.add(topRail);

    // Dark steel barrier posts every ~16m
    const postCount = Math.max(2, Math.round(len / 16));
    for (let i = 0; i <= postCount; i++) {
      const t = i / postCount;
      const post = new THREE.Mesh(barrierPostGeo, boundaryPostMat);
      post.position.set(x1 + dx * t, baseY + 1.25, z1 + dz * t);
      root.add(post);
    }

    // Tall double-sided "NO ENTRY" signboards aligned with roads & regular intervals
    for (const coord of signPositions) {
      const sx = isEW ? coord : x1;
      const sz = isEW ? z1 : coord;
      const sg = new THREE.Group();
      // Posts terminate cleanly inside the bottom edge of the signboard so neither face is obstructed
      const leftPost = new THREE.Mesh(signPostGeo, boundaryPostMat);
      leftPost.position.set(-3.1, baseY + 1.8, 0);
      const rightPost = new THREE.Mesh(signPostGeo, boundaryPostMat);
      rightPost.position.set(3.1, baseY + 1.8, 0);
      const board = new THREE.Mesh(signBoardGeo, [
        signBackMat,
        signBackMat,
        signBackMat,
        signBackMat,
        signFaceMat,
        signFaceMat,
      ]);
      board.position.set(0, baseY + 5.7, 0);
      sg.add(leftPost, rightPost, board);
      sg.position.set(sx, 0, sz);
      sg.rotation.y = inwardRotY;
      root.add(sg);
    }
  };

  addBoundarySegment(MAP_BOUND_MIN_X, MAP_BOUND_MIN_Z, MAP_BOUND_MAX_X, MAP_BOUND_MIN_Z, 0, 0, [-240, -168, -96, -24, 48, 120, 192, 260]);
  addBoundarySegment(MAP_BOUND_MIN_X, MAP_BOUND_MAX_Z, MAP_BOUND_MAX_X, MAP_BOUND_MAX_Z, 0.08, Math.PI, [-240, -156, -72, 12, 96, 180, 260]);
  // Leave clean wide open portals across Expressway NH-31 Underground Tunnels on West & East boundaries
  addBoundarySegment(MAP_BOUND_MIN_X, MAP_BOUND_MIN_Z, MAP_BOUND_MIN_X, EXPRESSWAY_Z - 12.5, 0, Math.PI / 2, [-240, -190]);
  addBoundarySegment(MAP_BOUND_MIN_X, EXPRESSWAY_Z + 12.5, MAP_BOUND_MIN_X, OCEAN_START_Z, 0, Math.PI / 2, [-64, 8, 72]);
  addBoundarySegment(MAP_BOUND_MIN_X, RIVER_END_Z, MAP_BOUND_MIN_X, MAP_BOUND_MAX_Z, 0.08, Math.PI / 2, [196, 264]);
  addBoundarySegment(MAP_BOUND_MAX_X, MAP_BOUND_MIN_Z, MAP_BOUND_MAX_X, EXPRESSWAY_Z - 12.5, 0, -Math.PI / 2, [-240, -190]);
  addBoundarySegment(MAP_BOUND_MAX_X, EXPRESSWAY_Z + 12.5, MAP_BOUND_MAX_X, OCEAN_START_Z, 0, -Math.PI / 2, [-64, 8, 72]);
  addBoundarySegment(MAP_BOUND_MAX_X, RIVER_END_Z, MAP_BOUND_MAX_X, SOUTH_BANK_ROAD_Z - 12.5, 0.08, -Math.PI / 2, []);
  addBoundarySegment(MAP_BOUND_MAX_X, SOUTH_BANK_ROAD_Z + 12.5, MAP_BOUND_MAX_X, MAP_BOUND_MAX_Z, 0.08, -Math.PI / 2, [264]);

  const cornerSpots: [number, number, number][] = [
    [MAP_BOUND_MIN_X, 0, MAP_BOUND_MIN_Z],
    [MAP_BOUND_MAX_X, 0, MAP_BOUND_MIN_Z],
    [MAP_BOUND_MIN_X, 0.08, MAP_BOUND_MAX_Z],
    [MAP_BOUND_MAX_X, 0.08, MAP_BOUND_MAX_Z],
  ];
  for (const [cx, cy, cz] of cornerSpots) {
    const cap = new THREE.Mesh(cornerPillarGeo, boundaryPostMat);
    cap.position.set(cx, cy + 1.375, cz);
    root.add(cap);
  }

  const landmarks = buildWorldLandmarks(root, textures, solidHitMeshes, castShadows);
  void roadSpan;

  const skipObjects: THREE.Object3D[] = [
    oceanMesh,
    landmarks.trainGroup,
    landmarks.radarDish,
    landmarks.fountainSpray,
    ...trafficLightRigs.map((t) => t.group),
    ...landmarks.crossingGates.flatMap((g) => [g.armLeft, g.armRight]),
    ...landmarks.aircraftRigs.map((a) => a.group),
    ...landmarks.riverBoatGroups,
    ...landmarks.riverBoatRigs.map((r) => r.group),
    ...landmarks.marketVendors,
    ...landmarks.marketVendorRigs.map((r) => r.group),
    ...landmarks.tunnelFanRotors,
  ];
  if (landmarks.windsockCone) {
    skipObjects.push(landmarks.windsockCone);
  }
  const skipMaterials: THREE.Material[] = [
    landmarks.trainHeadlight,
    landmarks.atcBeaconMat,
    ...landmarks.runwayEdgeMats,
    ...landmarks.crossingGates.map((g) => g.bulbMat),
  ];

  const batchedSolidHitMeshes = batchStaticCityMeshes(
    root,
    skipObjects,
    skipMaterials,
    solidHitMeshes,
  );

  return { root, trafficLightRigs, oceanMesh, solidHitMeshes: batchedSolidHitMeshes, landmarks };
}
