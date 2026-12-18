import * as THREE from 'three';
import {
  BOARDWALK_START_Z,
  BRIDGE_HALF_WIDTH,
  BRIDGE_X_COORDS,
  CITY_BUILDINGS,
  INTERSECTIONS,
  MAP_BOUND_MAX_X,
  MAP_BOUND_MAX_Z,
  MAP_BOUND_MIN_X,
  MAP_BOUND_MIN_Z,
  OCEAN_START_Z,
  OUTER_ROAD_COORDS,
  RIVER_END_Z,
  ROAD_COORDS,
  ROAD_HALF_WIDTH,
  SIDEWALK_Y,
  SOUTH_BANK_ROAD_Z,
  WORLD_HALF_SIZE,
} from '../cityLayout';
import {
  createBuildingGroup,
  createPalmTreeGroup,
  createStreetLampGroup,
  createTrafficLightGantry,
  type TrafficLightRig,
} from './models';
import type { ProceduralTexturePack } from './textures';

export interface CitySceneArtifacts {
  root: THREE.Group;
  trafficLightRigs: TrafficLightRig[];
  oceanMesh: THREE.Mesh;
  solidHitMeshes: THREE.Object3D[];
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
  const valleyGround = new THREE.Mesh(new THREE.PlaneGeometry(760, 420), valleyGrassMat);
  valleyGround.rotation.x = -Math.PI / 2;
  valleyGround.position.set(0, -0.04, -126);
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

  // Expanded Outer Scenic Mountain/Valley Ring Highways & Connectors
  const hwMat = new THREE.MeshStandardMaterial({
    color: 0x3f434c,
    roughness: 0.92,
    metalness: 0.04,
  });
  const hwWidth = ROAD_HALF_WIDTH * 2;
  // North foothills highway (z = -144, x = -152..152)
  const northHw = new THREE.Mesh(new THREE.PlaneGeometry(304, hwWidth), hwMat);
  northHw.rotation.x = -Math.PI / 2;
  northHw.position.set(0, 0.005, OUTER_ROAD_COORDS[0]);
  northHw.receiveShadow = true;
  // West & East valley highways (x = ±144, z = -151..82 connecting cleanly to boardwalk)
  const westHw = new THREE.Mesh(new THREE.PlaneGeometry(hwWidth, 233), hwMat);
  westHw.rotation.x = -Math.PI / 2;
  westHw.position.set(OUTER_ROAD_COORDS[0], 0.005, -34.5);
  westHw.receiveShadow = true;
  const eastHw = new THREE.Mesh(new THREE.PlaneGeometry(hwWidth, 233), hwMat);
  eastHw.rotation.x = -Math.PI / 2;
  eastHw.position.set(OUTER_ROAD_COORDS[1], 0.005, -34.5);
  eastHw.receiveShadow = true;
  root.add(northHw, westHw, eastHw);
  solidHitMeshes.push(northHw, westHw, eastHw);

  // Extend the 4 core avenues smoothly out to the outer ring highways
  for (const rc of ROAD_COORDS) {
    const extN = new THREE.Mesh(new THREE.PlaneGeometry(hwWidth, 46), hwMat);
    extN.rotation.x = -Math.PI / 2;
    extN.position.set(rc, 0.004, -124);
    const extW = new THREE.Mesh(new THREE.PlaneGeometry(46, hwWidth), hwMat);
    extW.rotation.x = -Math.PI / 2;
    extW.position.set(-124, 0.004, rc);
    const extE = new THREE.Mesh(new THREE.PlaneGeometry(46, hwWidth), hwMat);
    extE.rotation.x = -Math.PI / 2;
    extE.position.set(124, 0.004, rc);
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
    for (let z = -92; z <= 76; z += 7.5) {
      if (ROAD_COORDS.some((rz) => Math.abs(z - rz) < ROAD_HALF_WIDTH + 1.5)) continue;
      const dash = new THREE.Mesh(dashGeoNS, yellowLineMat);
      dash.position.set(rx, 0.026, z);
      root.add(dash);
    }
  }
  for (const rz of ROAD_COORDS) {
    for (let x = -96; x <= 96; x += 7.5) {
      if (ROAD_COORDS.some((rx) => Math.abs(x - rx) < ROAD_HALF_WIDTH + 1.5)) continue;
      const dash = new THREE.Mesh(dashGeoEW, yellowLineMat);
      dash.position.set(x, 0.026, rz);
      root.add(dash);
    }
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
  const boardwalk = new THREE.Mesh(new THREE.BoxGeometry(420, 0.24, 10), boardwalkMat);
  boardwalk.position.set(0, 0.12, BOARDWALK_START_Z + 5);
  boardwalk.receiveShadow = true;
  root.add(boardwalk);

  // North promenade guardrail segmented cleanly around the two bridge entrances at x=-24 and x=72
  const railMat = new THREE.MeshStandardMaterial({ color: 0xcfd4da, roughness: 0.35, metalness: 0.75 });
  const railSegments: [number, number][] = [
    [-200, -24 - BRIDGE_HALF_WIDTH],
    [-24 + BRIDGE_HALF_WIDTH, 72 - BRIDGE_HALF_WIDTH],
    [72 + BRIDGE_HALF_WIDTH, 200],
  ];
  for (const [rStart, rEnd] of railSegments) {
    const segLen = rEnd - rStart;
    if (segLen <= 1) continue;
    const railBar = new THREE.Mesh(new THREE.BoxGeometry(segLen, 0.12, 0.14), railMat);
    railBar.position.set((rStart + rEnd) * 0.5, 1.05, OCEAN_START_Z - 0.8);
    root.add(railBar);
  }

  // Sandy riverbank beaches along BOTH North (Patna Ghat) and South shores
  const sandMat = new THREE.MeshStandardMaterial({ color: 0xd6c4a3, roughness: 0.95 });
  const northSand = new THREE.Mesh(new THREE.PlaneGeometry(820, 14), sandMat);
  northSand.rotation.x = -Math.PI / 2;
  northSand.position.set(0, -0.22, OCEAN_START_Z + 5);
  const southSand = new THREE.Mesh(new THREE.PlaneGeometry(820, 14), sandMat);
  southSand.rotation.x = -Math.PI / 2;
  southSand.position.set(0, -0.14, RIVER_END_Z + 2);
  root.add(northSand, southSand);

  // Wide Flowing Ganga River Water Surface (z = 92 .. 166, extending east-west across the whole valley!)
  const riverDepth = RIVER_END_Z - OCEAN_START_Z + 20;
  const oceanMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(880, riverDepth),
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: textures.waterMap,
      bumpMap: textures.waterNormalBump,
      bumpScale: 0.09,
      roughness: 0.14,
      metalness: 0.44,
      clearcoat: 0.9,
      clearcoatRoughness: 0.1,
    }),
  );
  oceanMesh.rotation.x = -Math.PI / 2;
  oceanMesh.position.set(0, -0.55, (OCEAN_START_Z + RIVER_END_Z) * 0.5);
  root.add(oceanMesh);

  // South Riverbank Green Peninsula & Scenic Highway (connecting both bridges!)
  const southLand = new THREE.Mesh(new THREE.PlaneGeometry(760, 180), valleyGrassMat);
  southLand.rotation.x = -Math.PI / 2;
  southLand.position.set(0, 0.08, RIVER_END_Z + 93);
  southLand.receiveShadow = true;
  root.add(southLand);
  solidHitMeshes.push(southLand);

  const southRoad = new THREE.Mesh(new THREE.PlaneGeometry(330, hwWidth), hwMat);
  southRoad.rotation.x = -Math.PI / 2;
  southRoad.position.set(0, 0.18, SOUTH_BANK_ROAD_Z);
  southRoad.receiveShadow = true;
  root.add(southRoad);
  solidHitMeshes.push(southRoad);
  for (let x = -156; x <= 156; x += 9) {
    if (BRIDGE_X_COORDS.some((bx) => Math.abs(x - bx) < hwWidth * 0.6)) continue;
    const dash = new THREE.Mesh(dashGeoEW, yellowLineMat);
    dash.position.set(x, 0.21, SOUTH_BANK_ROAD_Z);
    root.add(dash);
  }
  for (let x = -140; x <= 140; x += 10) {
    if (ROAD_COORDS.some((rx) => Math.abs(x - rx) < hwWidth * 0.6)) continue;
    const dash = new THREE.Mesh(dashGeoEW, yellowLineMat);
    dash.position.set(x, 0.032, OUTER_ROAD_COORDS[0]);
    root.add(dash);
  }
  for (const hx of OUTER_ROAD_COORDS) {
    for (let z = -138; z <= 74; z += 10) {
      if (ROAD_COORDS.some((rz) => Math.abs(z - rz) < hwWidth * 0.6)) continue;
      const dash = new THREE.Mesh(dashGeoNS, yellowLineMat);
      dash.position.set(hx, 0.032, z);
      root.add(dash);
    }
  }

  for (const bx of BRIDGE_X_COORDS) {
    const conn = new THREE.Mesh(new THREE.PlaneGeometry(hwWidth, SOUTH_BANK_ROAD_Z - RIVER_END_Z + 12), hwMat);
    conn.rotation.x = -Math.PI / 2;
    conn.position.set(bx, 0.185, (RIVER_END_Z + SOUTH_BANK_ROAD_Z) * 0.5);
    conn.receiveShadow = true;
    root.add(conn);
    solidHitMeshes.push(conn);
  }

  // Two Grand Arched Cable-Stayed Ganga River Bridges (JP Setu West x=-24 & East x=72)
  const bridgeConcreteMat = new THREE.MeshStandardMaterial({ color: 0x9aa2ae, roughness: 0.78 });
  const bridgeDeckMat = new THREE.MeshStandardMaterial({ color: 0x454a54, roughness: 0.88 });
  const bridgeSteelMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.36, metalness: 0.65 });
  const cableMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.4, metalness: 0.75 });
  const bridgeSpan = RIVER_END_Z - OCEAN_START_Z;
  const bridgeSegs = 12;

  for (const bx of BRIDGE_X_COORDS) {
    const segLen = bridgeSpan / bridgeSegs;
    for (let i = 0; i < bridgeSegs; i++) {
      const t0 = i / bridgeSegs;
      const t1 = (i + 1) / bridgeSegs;
      const tm = (t0 + t1) * 0.5;
      const y0 = 0.16 + Math.sin(t0 * Math.PI) * 2.2;
      const y1 = 0.16 + Math.sin(t1 * Math.PI) * 2.2;
      const ym = (y0 + y1) * 0.5;
      const tilt = Math.atan2(y1 - y0, segLen);
      const len = Math.hypot(segLen, y1 - y0) + 0.12;

      const deck = new THREE.Mesh(new THREE.BoxGeometry(BRIDGE_HALF_WIDTH * 2, 0.55, len), bridgeDeckMat);
      deck.position.set(bx, ym - 0.28, OCEAN_START_Z + tm * bridgeSpan);
      deck.rotation.x = -tilt;
      deck.receiveShadow = true;
      root.add(deck);
      solidHitMeshes.push(deck);

      // Side concrete parapets
      for (const side of [-1, 1]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.05, len), bridgeConcreteMat);
        rail.position.set(bx + side * (BRIDGE_HALF_WIDTH - 0.3), ym + 0.42, OCEAN_START_Z + tm * bridgeSpan);
        rail.rotation.x = -tilt;
        root.add(rail);
      }
    }

    // Center cable-stayed twin pylon towers + glowing stay cables + river piers
    const midZ = (OCEAN_START_Z + RIVER_END_Z) * 0.5;
    for (const side of [-1, 1]) {
      const pylon = new THREE.Mesh(new THREE.BoxGeometry(1.4, 24, 1.8), bridgeSteelMat);
      pylon.position.set(bx + side * (BRIDGE_HALF_WIDTH - 0.5), 11.5, midZ);
      root.add(pylon);
      // Submerged concrete pier under deck
      const pier = new THREE.Mesh(new THREE.BoxGeometry(2.4, 4.0, 3.0), bridgeConcreteMat);
      pier.position.set(bx + side * (BRIDGE_HALF_WIDTH - 2.0), 0.3, midZ);
      root.add(pier);

      // Diagonal stay cables fanning down to north & south bridge deck edges
      for (const cOff of [-24, -14, 14, 24]) {
        const targetY = 2.1;
        const targetZ = midZ + cOff;
        const dy = 21.5 - targetY;
        const dz = targetZ - midZ;
        const cLen = Math.hypot(dy, dz);
        const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, cLen, 6), cableMat);
        cable.position.set(bx + side * (BRIDGE_HALF_WIDTH - 0.5), (21.5 + targetY) * 0.5, midZ + cOff * 0.5);
        cable.rotation.x = Math.atan2(dz, dy);
        root.add(cable);
      }
    }
    const crossBeam = new THREE.Mesh(new THREE.BoxGeometry(BRIDGE_HALF_WIDTH * 2, 1.2, 1.6), bridgeSteelMat);
    crossBeam.position.set(bx, 18.8, midZ);
    root.add(crossBeam);

    // Bridge yellow median dashes pitched cleanly with the arched deck
    for (let z = OCEAN_START_Z + 4; z < RIVER_END_Z - 2; z += 7) {
      const t = (z - OCEAN_START_Z) / bridgeSpan;
      const y = 0.21 + Math.sin(t * Math.PI) * 2.2;
      const slope = (Math.cos(t * Math.PI) * Math.PI * 2.2) / bridgeSpan;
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
      const y = mask * maxHeight * (0.24 + hNorm * 0.98);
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

  // Dramatic North Himalayan Foothill Range (pulled cleanly behind north boundary z=-176)
  root.add(buildMountainRange(760, 160, 72, 24, 0, -262, 114, 68, 0.8));
  // West Ridge Range (pulled cleanly behind west boundary x=-196)
  root.add(buildMountainRange(150, 440, 20, 48, -274, -20, 78, 58, 2.3));
  // East Ridge Range (pulled cleanly behind east boundary x=+196)
  root.add(buildMountainRange(150, 440, 20, 48, 274, -20, 76, 56, 4.1));
  // Rolling Green South River Hills (pulled cleanly behind south boundary z=+216)
  root.add(buildMountainRange(740, 126, 60, 18, 0, 284, 58, 999, 5.7));

  // Low-cost Pine/Foothill Trees & Roadside Boulders framing outer valley highways & south bank
  const pineTrunkGeo = new THREE.CylinderGeometry(0.22, 0.32, 2.4, 7);
  const pineConeGeo1 = new THREE.ConeGeometry(2.2, 5.4, 7);
  const pineConeGeo2 = new THREE.ConeGeometry(1.7, 4.6, 7);
  const pineTrunkMat = new THREE.MeshStandardMaterial({ color: 0x4b3828, roughness: 0.92 });
  const pineFoliageMat = new THREE.MeshStandardMaterial({ color: 0x26482b, roughness: 0.86 });
  const boulderMat = new THREE.MeshStandardMaterial({ color: 0x62666e, roughness: 0.92, flatShading: true });
  const boulderGeo = new THREE.DodecahedronGeometry(1.4, 0);

  const treeCoords: [number, number, number][] = [
    [-162, -162, 1.25], [-128, -162, 1.15], [-92, -162, 1.3], [-58, -160, 1.1],
    [-10, -162, 1.35], [32, -162, 1.2], [74, -160, 1.3], [116, -162, 1.15],
    [158, -162, 1.28], [-164, -110, 1.1], [-164, -66, 1.25], [-164, -12, 1.2],
    [-164, 42, 1.15], [164, -112, 1.25], [164, -58, 1.1], [164, -8, 1.3],
    [164, 48, 1.15], [-112, 178, 1.1], [-72, 178, 1.22], [-4, 178, 1.12],
    [32, 178, 1.26], [108, 178, 1.18], [148, 178, 1.2], [-96, 208, 1.3],
    [-38, 210, 1.18], [22, 208, 1.28], [84, 210, 1.22], [136, 208, 1.16],
  ];
  for (const [tx, tz, ts] of treeCoords) {
    const tGroup = new THREE.Group();
    const tr = new THREE.Mesh(pineTrunkGeo, pineTrunkMat);
    tr.position.y = 1.2;
    const c1 = new THREE.Mesh(pineConeGeo1, pineFoliageMat);
    c1.position.y = 4.2;
    const c2 = new THREE.Mesh(pineConeGeo2, pineFoliageMat);
    c2.position.y = 6.9;
    tGroup.add(tr, c1, c2);
    tGroup.scale.setScalar(ts);
    tGroup.position.set(tx, tz >= RIVER_END_Z ? 0.25 : 0.05, tz);
    root.add(tGroup);
  }
  const boulderSpots: [number, number, number][] = [
    [-176, -158, 1.4], [-102, -168, 1.1], [54, -166, 1.5], [178, -154, 1.3],
    [-174, 12, 1.2], [174, -22, 1.4], [-62, 206, 1.25], [118, 204, 1.35],
  ];
  for (const [bx, bz, bs] of boulderSpots) {
    const b = new THREE.Mesh(boulderGeo, boulderMat);
    b.scale.set(bs * 1.3, bs * 0.75, bs);
    b.position.set(bx, 0.45, bz);
    root.add(b);
  }

  // 5. All 14 Photorealistic Architectural Buildings + Storefront Signs
  for (const b of CITY_BUILDINGS) {
    const bGroup = createBuildingGroup(b, textures, castShadows);
    root.add(bGroup);
    solidHitMeshes.push(bGroup);
  }

  // 6. Distant Atmospheric Skyline Towers (glazed aerial perspective + rooftop crowns)
  const silhouetteMat = new THREE.MeshStandardMaterial({
    color: 0xcbd7e4,
    map: textures.distantSkylineMap,
    roughness: 0.58,
    metalness: 0.28,
  });
  const skylineCapMat = new THREE.MeshStandardMaterial({
    color: 0x8d9aa8,
    roughness: 0.74,
    metalness: 0.22,
  });
  const distantCoords: [number, number, number, number, number][] = [
    [-124, -108, 22, 48, 20],
    [-98, -122, 24, 58, 22],
    [-48, -124, 24, 54, 22],
    [0, -122, 26, 70, 24],
    [48, -120, 24, 52, 22],
    [98, -120, 24, 46, 22],
    [124, -108, 22, 44, 22],
    [-124, -48, 20, 38, 22],
    [-124, 0, 22, 42, 22],
    [-124, 48, 20, 32, 22],
    [124, -48, 20, 44, 22],
    [124, 0, 22, 50, 22],
    [124, 48, 20, 34, 22],
  ];
  for (const [dx, dz, w, h, d] of distantCoords) {
    const tower = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), silhouetteMat);
    tower.position.set(dx, h * 0.5, dz);
    root.add(tower);
    if (h >= 44) {
      const cap = new THREE.Mesh(new THREE.BoxGeometry(w * 0.62, 3.6, d * 0.62), skylineCapMat);
      cap.position.set(dx, h + 1.8, dz);
      root.add(cap);
    }
    if (h >= 54) {
      const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.55, 11, 6), skylineCapMat);
      spire.position.set(dx, h + 8.5, dz);
      root.add(spire);
    }
  }

  // 7. Realistic Coastal Palm Trees lining boulevards, plaza, and oceanfront boardwalk
  const palmSpots: [number, number, number][] = [
    [-14.5, 14.5, 1.15],
    [14.5, 14.5, 1.12],
    [-14.5, -14.5, 1.1],
    [14.5, -14.5, 1.18],
    [-14.5, 33.5, 1.05],
    [14.5, 33.5, 1.08],
    [-80, 84, 1.2],
    [-58, 84, 1.12],
    [-36, 84, 1.18],
    [-14, 84, 1.1],
    [8, 84, 1.22],
    [30, 84, 1.14],
    [52, 84, 1.16],
    [74, 84, 1.1],
    [-33.5, -33.5, 1.05],
    [-33.5, 14.5, 1.12],
    [33.5, -33.5, 1.08],
    [33.5, 14.5, 1.14],
    [-33.5, 62.5, 1.0],
    [33.5, 62.5, 1.06],
    [-82, -24, 1.1],
    [-82, 24, 1.05],
    [82, -24, 1.12],
    [82, 24, 1.08],
  ];
  for (const [px, pz, sc] of palmSpots) {
    const palm = createPalmTreeGroup(sc, textures.palmBarkMap, textures.palmFrondMap);
    palm.position.set(px, SIDEWALK_Y, pz);
    palm.rotation.y = (px * 0.37 + pz * 0.21) % (Math.PI * 2);
    root.add(palm);
  }

  // 8. Street Lamps along main Sunset Boulevard & Central Avenue
  const lampSpots: [number, number, number][] = [
    [-15.8, 31.2, Math.PI / 2],
    [15.8, 31.2, Math.PI / 2],
    [-15.8, 16.8, -Math.PI / 2],
    [15.8, 16.8, -Math.PI / 2],
    [-32.2, 31.2, Math.PI / 2],
    [32.2, 31.2, Math.PI / 2],
    [-15.8, -16.8, Math.PI / 2],
    [15.8, -16.8, Math.PI / 2],
    [-32.2, 79.2, Math.PI / 2],
    [0, 79.2, Math.PI / 2],
    [32.2, 79.2, Math.PI / 2],
  ];
  for (const [lx, lz, rot] of lampSpots) {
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
    const tex = hazardBaseTex.clone();
    tex.needsUpdate = true;
    tex.repeat.set(Math.max(1, len / 6.5), 1);

    const wallMat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.72,
      metalness: 0.12,
    });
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

  // North boundary (z = -176, faces south +Z -> rotY = 0)
  addBoundarySegment(
    MAP_BOUND_MIN_X,
    MAP_BOUND_MIN_Z,
    MAP_BOUND_MAX_X,
    MAP_BOUND_MIN_Z,
    0,
    0,
    [-144, -108, -72, -24, 0, 24, 72, 108, 144],
  );
  // South boundary (z = 216, faces north -Z -> rotY = Math.PI)
  addBoundarySegment(
    MAP_BOUND_MIN_X,
    MAP_BOUND_MAX_Z,
    MAP_BOUND_MAX_X,
    MAP_BOUND_MAX_Z,
    0.08,
    Math.PI,
    [-144, -96, -24, 24, 72, 144],
  );
  // West boundary north of river & south bank (x = -196, faces east +X -> rotY = Math.PI / 2)
  addBoundarySegment(
    MAP_BOUND_MIN_X,
    MAP_BOUND_MIN_Z,
    MAP_BOUND_MIN_X,
    OCEAN_START_Z,
    0,
    Math.PI / 2,
    [-144, -72, -24, 24, 72],
  );
  addBoundarySegment(
    MAP_BOUND_MIN_X,
    RIVER_END_Z,
    MAP_BOUND_MIN_X,
    MAP_BOUND_MAX_Z,
    0.08,
    Math.PI / 2,
    [192],
  );
  // East boundary north of river & south bank (x = 196, faces west -X -> rotY = -Math.PI / 2)
  addBoundarySegment(
    MAP_BOUND_MAX_X,
    MAP_BOUND_MIN_Z,
    MAP_BOUND_MAX_X,
    OCEAN_START_Z,
    0,
    -Math.PI / 2,
    [-144, -72, -24, 24, 72],
  );
  addBoundarySegment(
    MAP_BOUND_MAX_X,
    RIVER_END_Z,
    MAP_BOUND_MAX_X,
    MAP_BOUND_MAX_Z,
    0.08,
    -Math.PI / 2,
    [192],
  );

  // Corner steel cap pillars sealing all four boundary intersections cleanly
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

  // Prevent unused roadSpan lint warning while keeping clear road geometry bounds
  void roadSpan;

  return { root, trafficLightRigs, oceanMesh, solidHitMeshes };
}
