import * as THREE from 'three';
import {
  BOARDWALK_START_Z,
  CITY_BUILDINGS,
  INTERSECTIONS,
  OCEAN_START_Z,
  ROAD_COORDS,
  ROAD_HALF_WIDTH,
  SIDEWALK_Y,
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

  // 1. Base Photorealistic Asphalt Ground Plane
  const asphaltMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.asphaltMap,
    bumpMap: textures.asphaltBump,
    bumpScale: 0.055,
    roughnessMap: textures.asphaltRoughness,
    roughness: 0.94,
    metalness: 0.04,
  });
  const groundPlane = new THREE.Mesh(new THREE.PlaneGeometry(260, 220), asphaltMat);
  groundPlane.rotation.x = -Math.PI / 2;
  groundPlane.position.set(0, 0, -18);
  groundPlane.receiveShadow = true;
  root.add(groundPlane);
  solidHitMeshes.push(groundPlane);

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

  // 4. Southern Beach Boardwalk, Natural Sand & Reflective Real-World Ocean Bay
  const boardwalkMat = new THREE.MeshStandardMaterial({ color: 0x9c8267, roughness: 0.86 });
  const boardwalk = new THREE.Mesh(new THREE.BoxGeometry(240, 0.24, 10), boardwalkMat);
  boardwalk.position.set(0, 0.12, BOARDWALK_START_Z + 5);
  boardwalk.receiveShadow = true;
  root.add(boardwalk);

  const railMat = new THREE.MeshStandardMaterial({ color: 0xcfd4da, roughness: 0.35, metalness: 0.75 });
  const railBar = new THREE.Mesh(new THREE.BoxGeometry(210, 0.09, 0.1), railMat);
  railBar.position.set(0, 1.05, OCEAN_START_Z - 0.8);
  root.add(railBar);

  const sandMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(360, 26),
    new THREE.MeshStandardMaterial({ color: 0xd6c4a3, roughness: 0.95 }),
  );
  sandMesh.rotation.x = -Math.PI / 2;
  sandMesh.position.set(0, -0.18, OCEAN_START_Z + 8);
  root.add(sandMesh);

  const oceanMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(460, 220),
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: textures.waterMap,
      bumpMap: textures.waterNormalBump,
      bumpScale: 0.08,
      roughness: 0.14,
      metalness: 0.42,
      clearcoat: 0.9,
      clearcoatRoughness: 0.1,
    }),
  );
  oceanMesh.rotation.x = -Math.PI / 2;
  oceanMesh.position.set(0, -0.35, OCEAN_START_Z + 110);
  root.add(oceanMesh);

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
    [-82, -122, 26, 62, 22],
    [-34, -124, 24, 54, 22],
    [18, -122, 28, 72, 24],
    [68, -120, 24, 52, 22],
    [118, -108, 22, 44, 22],
    [-124, -50, 20, 38, 24],
    [-124, 6, 22, 42, 26],
    [-124, 52, 20, 32, 22],
    [124, -46, 20, 44, 26],
    [124, 12, 22, 50, 24],
    [124, 56, 20, 34, 22],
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

  // Prevent unused roadSpan lint warning while keeping clear road geometry bounds
  void roadSpan;

  return { root, trafficLightRigs, oceanMesh, solidHitMeshes };
}
