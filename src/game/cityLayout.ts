import {
  createClosedRoadSpline,
  type ClosedRoadSpline,
  type RedLightTriggerBox,
} from './cityAiSystems';
import type { BuildingDef, TrafficLightPhase, Vec2 } from './types';

export const WORLD_HALF_SIZE = 240;
export const CITY_CORE_HALF_SIZE = 104;
export const OCEAN_START_Z = 92; // North riverbank shoreline (JP Ganga Path promenade)
export const BOARDWALK_START_Z = 82;
export const RIVER_END_Z = 166; // South riverbank shoreline across the Ganga River
export const SOUTH_BANK_ROAD_Z = 192;
export const BRIDGE_X_COORDS = [-24, 72] as const;
export const BRIDGE_HALF_WIDTH = 8.4;

// Exact playable outer map boundary coordinates (shared by physics clamp, 3D NO ENTRY walls & minimap)
export const MAP_BOUND_MIN_X = -196;
export const MAP_BOUND_MAX_X = 196;
export const MAP_BOUND_MIN_Z = -176;
export const MAP_BOUND_MAX_Z = 216;

// 4x4 core downtown road grid centerlines
export const ROAD_COORDS = [-72, -24, 24, 72] as const;
// Expanded outer ring scenic highway centerlines (North foothills, East/West valley loops)
export const OUTER_ROAD_COORDS = [-144, 144] as const;
export const ROAD_HALF_WIDTH = 7.0;
export const LANE_OFFSET = 3.2;
export const SIDEWALK_OUTER_OFFSET = 10.5;
export const SIDEWALK_Y = 0.14;

export interface IntersectionNode {
  id: string;
  ix: number;
  iz: number;
  x: number;
  z: number;
}

export interface TrafficLightController {
  phase: TrafficLightPhase;
  timer: number;
  greenDuration: number;
  yellowDuration: number;
}

export function createTrafficLightController(): TrafficLightController {
  return {
    phase: 'ns_green',
    timer: 0,
    greenDuration: 9.0,
    yellowDuration: 2.2,
  };
}

export function stepTrafficLights(ctrl: TrafficLightController, dt: number): void {
  ctrl.timer += dt;
  const limit =
    ctrl.phase === 'ns_green' || ctrl.phase === 'ew_green'
      ? ctrl.greenDuration
      : ctrl.yellowDuration;

  if (ctrl.timer >= limit) {
    ctrl.timer -= limit;
    switch (ctrl.phase) {
      case 'ns_green':
        ctrl.phase = 'ns_yellow';
        break;
      case 'ns_yellow':
        ctrl.phase = 'ew_green';
        break;
      case 'ew_green':
        ctrl.phase = 'ew_yellow';
        break;
      case 'ew_yellow':
        ctrl.phase = 'ns_green';
        break;
    }
  }
}

export function getLightColorForAxis(
  phase: TrafficLightPhase,
  axis: 'ns' | 'ew',
): 'green' | 'yellow' | 'red' {
  if (axis === 'ns') {
    if (phase === 'ns_green') return 'green';
    if (phase === 'ns_yellow') return 'yellow';
    return 'red';
  }
  if (phase === 'ew_green') return 'green';
  if (phase === 'ew_yellow') return 'yellow';
  return 'red';
}

export const INTERSECTIONS: IntersectionNode[] = [];
for (let iz = 0; iz < ROAD_COORDS.length; iz++) {
  for (let ix = 0; ix < ROAD_COORDS.length; ix++) {
    INTERSECTIONS.push({
      id: `i_${ix}_${iz}`,
      ix,
      iz,
      x: ROAD_COORDS[ix],
      z: ROAD_COORDS[iz],
    });
  }
}

export function getIntersection(ix: number, iz: number): IntersectionNode | null {
  if (ix < 0 || ix >= ROAD_COORDS.length || iz < 0 || iz >= ROAD_COORDS.length) {
    return null;
  }
  return INTERSECTIONS[iz * ROAD_COORDS.length + ix];
}

// 3x3 city blocks centered at [-48, 0, 48] x [-48, 0, 48], max block span 27m x 27m
export const CITY_BUILDINGS: BuildingDef[] = [
  // Center Block (0, 0): Iconic Sunset Spire Landmark in north half + open sunlit plaza in south half
  {
    id: 'sunset_spire',
    x: 0,
    z: -4.5,
    width: 14,
    depth: 13,
    height: 44,
    style: 'plaza_spire',
    primaryColor: 0xf4e4d4,
    accentColor: 0xff6b8b,
    neonSign: { text: 'JP GANGA PLAZA', color: '#ff9f43', facing: 'south' },
  },

  // North-West Block (-48, -48)
  {
    id: 'nw_tower',
    x: -54,
    z: -52,
    width: 12,
    depth: 14,
    height: 30,
    style: 'glass_tower',
    primaryColor: 0x3b6e8c,
    accentColor: 0x4deeea,
  },
  {
    id: 'nw_arcade',
    x: -41,
    z: -42,
    width: 11,
    depth: 11,
    height: 12,
    style: 'storefront',
    primaryColor: 0xf6c7b6,
    accentColor: 0xff5e9c,
    neonSign: { text: 'PATNA ARCADE', color: '#4deeea', facing: 'south' },
  },

  // North-Center Block (0, -48)
  {
    id: 'nc_hotel',
    x: -5,
    z: -48,
    width: 13,
    depth: 18,
    height: 34,
    style: 'hotel',
    primaryColor: 0xf5d6ba,
    accentColor: 0xff9f43,
    neonSign: { text: 'HOTEL GANGA', color: '#ffb347', facing: 'south' },
  },
  {
    id: 'nc_annex',
    x: 8,
    z: -44,
    width: 9,
    depth: 13,
    height: 18,
    style: 'art_deco',
    primaryColor: 0xc9e4de,
    accentColor: 0xff6b8b,
  },

  // North-East Block (48, -48)
  {
    id: 'ne_bank',
    x: 48,
    z: -48,
    width: 20,
    depth: 18,
    height: 28,
    style: 'glass_tower',
    primaryColor: 0x2c4a66,
    accentColor: 0xffb347,
  },

  // Mid-West Block (-48, 0)
  {
    id: 'mw_motors',
    x: -48,
    z: -4,
    width: 19,
    depth: 13,
    height: 13,
    style: 'storefront',
    primaryColor: 0xebe0d2,
    accentColor: 0x22d3ee,
    neonSign: { text: 'BIHAR MOTORS', color: '#22d3ee', facing: 'east' },
  },
  {
    id: 'mw_condo',
    x: -50,
    z: 8,
    width: 15,
    depth: 9,
    height: 22,
    style: 'art_deco',
    primaryColor: 0xf2c6de,
    accentColor: 0xff6b8b,
  },

  // Mid-East Block (48, 0)
  {
    id: 'me_tower',
    x: 52,
    z: -3,
    width: 14,
    depth: 16,
    height: 36,
    style: 'glass_tower',
    primaryColor: 0x355c7d,
    accentColor: 0x4deeea,
  },
  {
    id: 'me_diner',
    x: 40,
    z: 6,
    width: 9,
    depth: 11,
    height: 10,
    style: 'storefront',
    primaryColor: 0xf7e1c6,
    accentColor: 0xff6b8b,
    neonSign: { text: 'PATNA CHAI CO.', color: '#ff9f43', facing: 'west' },
  },

  // South-West Block (-48, 48)
  {
    id: 'sw_club',
    x: -44,
    z: 45,
    width: 15,
    depth: 13,
    height: 14,
    style: 'hotel',
    primaryColor: 0xebd3cb,
    accentColor: 0x4deeea,
    neonSign: { text: 'DIGHA GHAT CLUB', color: '#4deeea', facing: 'north' },
  },
  {
    id: 'sw_lofts',
    x: -55,
    z: 54,
    width: 10,
    depth: 10,
    height: 20,
    style: 'art_deco',
    primaryColor: 0xf7d8ba,
    accentColor: 0xff9f43,
  },

  // South-Center Block (0, 48) — Oceanfront resort left slightly setback so spawn boulevard feels wide & airy
  {
    id: 'sc_resort',
    x: 3,
    z: 51,
    width: 17,
    depth: 14,
    height: 24,
    style: 'hotel',
    primaryColor: 0xf5e5d5,
    accentColor: 0xff6b8b,
    neonSign: { text: 'GANGA HERITAGE', color: '#ffb347', facing: 'north' },
  },
  {
    id: 'sc_cafe',
    x: -9,
    z: 49,
    width: 7,
    depth: 10,
    height: 9,
    style: 'storefront',
    primaryColor: 0xd0ece7,
    accentColor: 0x22d3ee,
  },

  // South-East Block (48, 48)
  {
    id: 'se_condo',
    x: 48,
    z: 48,
    width: 19,
    depth: 17,
    height: 26,
    style: 'art_deco',
    primaryColor: 0xf3d1dc,
    accentColor: 0x4deeea,
    neonSign: { text: 'GANGA VIEW', color: '#4deeea', facing: 'south' },
  },
];

// Sidewalk perimeter loops around each of the 3x3 blocks (9 closed loops for Pedestrian NavMesh)
export const SIDEWALK_LOOPS: Vec2[][] = (() => {
  const centers = [-48, 0, 48];
  const loops: Vec2[][] = [];
  const half = 15.2; // right down the middle of the sidewalk band
  for (const cz of centers) {
    for (const cx of centers) {
      loops.push([
        { x: cx - half, z: cz - half },
        { x: cx + half, z: cz - half },
        { x: cx + half, z: cz + half },
        { x: cx - half, z: cz + half },
      ]);
    }
  }
  return loops;
})();

export function isOnBridge(x: number, z: number, margin = 0): boolean {
  if (z < OCEAN_START_Z - 2 || z > RIVER_END_Z + 2) return false;
  for (const bx of BRIDGE_X_COORDS) {
    if (Math.abs(x - bx) <= BRIDGE_HALF_WIDTH - margin) return true;
  }
  return false;
}

export function isOnRoad(x: number, z: number): boolean {
  // Core 4x4 grid + extended north/east/west arterial connectors out to outer ring
  if (z <= BOARDWALK_START_Z) {
    for (const c of ROAD_COORDS) {
      if (Math.abs(x - c) <= ROAD_HALF_WIDTH && z >= -144 - ROAD_HALF_WIDTH) return true;
      if (Math.abs(z - c) <= ROAD_HALF_WIDTH && Math.abs(x) <= 144 + ROAD_HALF_WIDTH) return true;
    }
    // Outer Mountain/Valley Ring Highways
    if (Math.abs(z - -144) <= ROAD_HALF_WIDTH && Math.abs(x) <= 144 + ROAD_HALF_WIDTH) return true;
    if (Math.abs(x - -144) <= ROAD_HALF_WIDTH && z >= -144 - ROAD_HALF_WIDTH && z <= 72 + ROAD_HALF_WIDTH) return true;
    if (Math.abs(x - 144) <= ROAD_HALF_WIDTH && z >= -144 - ROAD_HALF_WIDTH && z <= 72 + ROAD_HALF_WIDTH) return true;
  }
  // Ganga River bridges
  if (isOnBridge(x, z, 0)) return true;
  // South riverbank scenic highway connecting both bridges
  if (z >= RIVER_END_Z) {
    if (Math.abs(z - SOUTH_BANK_ROAD_Z) <= ROAD_HALF_WIDTH && Math.abs(x) <= 165) return true;
    for (const bx of BRIDGE_X_COORDS) {
      if (Math.abs(x - bx) <= ROAD_HALF_WIDTH && z <= SOUTH_BANK_ROAD_Z + ROAD_HALF_WIDTH) return true;
    }
  }
  return false;
}

export function groundHeightAt(x: number, z: number): number {
  if (isOnBridge(x, z, 0)) {
    // Gentle graceful arch profile peaking mid-river for a scenic crossing
    const t = Math.max(0, Math.min(1, (z - OCEAN_START_Z) / (RIVER_END_Z - OCEAN_START_Z)));
    return 0.16 + Math.sin(t * Math.PI) * 2.2;
  }
  if (z >= OCEAN_START_Z && z <= RIVER_END_Z) return -0.55;
  if (z >= BOARDWALK_START_Z && z < OCEAN_START_Z) return 0.16;
  if (z > RIVER_END_Z) return isOnRoad(x, z) ? 0.18 : 0.28;
  // Inside core downtown keep original raised sidewalks; outside downtown green valley meadows sit slightly below road
  if (Math.abs(x) <= CITY_CORE_HALF_SIZE && z >= -CITY_CORE_HALF_SIZE) {
    return isOnRoad(x, z) ? 0.0 : SIDEWALK_Y;
  }
  return isOnRoad(x, z) ? 0.0 : 0.08;
}

export function isPointInsideAnyBuilding(x: number, z: number, padding = 0): boolean {
  for (const b of CITY_BUILDINGS) {
    const hw = b.width * 0.5 + padding;
    const hd = b.depth * 0.5 + padding;
    if (Math.abs(x - b.x) < hw && Math.abs(z - b.z) < hd) {
      return true;
    }
  }
  return false;
}

export interface SolidAabb {
  x: number;
  z: number;
  width: number;
  depth: number;
}

export interface SolidCircle {
  x: number;
  z: number;
  radius: number;
}

// Solid architectural plaza fountain, stone planters, palm tree trunks, and highway gantry posts
export const SOLID_PROP_AABBS: SolidAabb[] = [
  // Sunset Spire / JP Ganga Plaza Limestone Reflecting Pool
  { x: 0, z: 9.2, width: 10.5, depth: 6.2 },
  // 4 Stone Planters
  { x: -7.4, z: 9.2, width: 1.5, depth: 1.5 },
  { x: 7.4, z: 9.2, width: 1.5, depth: 1.5 },
  { x: -7.4, z: 13.4, width: 1.5, depth: 1.5 },
  { x: 7.4, z: 13.4, width: 1.5, depth: 1.5 },
];

export const SOLID_PROP_CIRCLES: SolidCircle[] = [
  // Palm tree trunks along boulevards, plaza, and boardwalk
  { x: -14.5, z: 14.5, radius: 0.45 },
  { x: 14.5, z: 14.5, radius: 0.45 },
  { x: -14.5, z: -14.5, radius: 0.45 },
  { x: 14.5, z: -14.5, radius: 0.45 },
  { x: -14.5, z: 33.5, radius: 0.45 },
  { x: 14.5, z: 33.5, radius: 0.45 },
  { x: -80, z: 84, radius: 0.45 },
  { x: -58, z: 84, radius: 0.45 },
  { x: -36, z: 84, radius: 0.45 },
  { x: -14, z: 84, radius: 0.45 },
  { x: 8, z: 84, radius: 0.45 },
  { x: 30, z: 84, radius: 0.45 },
  { x: 52, z: 84, radius: 0.45 },
  { x: 74, z: 84, radius: 0.45 },
  { x: -33.5, z: -33.5, radius: 0.45 },
  { x: -33.5, z: 14.5, radius: 0.45 },
  { x: 33.5, z: -33.5, radius: 0.45 },
  { x: 33.5, z: 14.5, radius: 0.45 },
  { x: -33.5, z: 62.5, radius: 0.45 },
  { x: 33.5, z: 62.5, radius: 0.45 },
  { x: -82, z: -24, radius: 0.45 },
  { x: -82, z: 24, radius: 0.45 },
  { x: 82, z: -24, radius: 0.45 },
  { x: 82, z: 24, radius: 0.45 },
  // JP Ganga Path Highway Gantry Steel Posts (outside 7m road half-width)
  { x: -31.8, z: 8, radius: 0.35 },
  { x: -16.2, z: 8, radius: 0.35 },
  { x: 0, z: 64.2, radius: 0.35 },
  { x: 0, z: 79.8, radius: 0.35 },
];

export interface CollisionResult {
  x: number;
  z: number;
  hit: boolean;
  normalX: number;
  normalZ: number;
}

export function resolveCircleBuildings(
  x: number,
  z: number,
  radius: number,
): CollisionResult {
  let rx = x;
  let rz = z;
  let hit = false;
  let normalX = 0;
  let normalZ = 0;

  // Two-pass solver eliminates corner snagging between adjacent buildings & props
  for (let pass = 0; pass < 2; pass++) {
    // Expanded valley boundaries (mountain foothills N/E/W, south river hills S)
    const minX = MAP_BOUND_MIN_X + radius;
    const maxX = MAP_BOUND_MAX_X - radius;
    const minZ = MAP_BOUND_MIN_Z + radius;
    const maxZ = MAP_BOUND_MAX_Z - radius;

    if (rx < minX) {
      rx = minX;
      hit = true;
      normalX = 1;
    } else if (rx > maxX) {
      rx = maxX;
      hit = true;
      normalX = -1;
    }
    if (rz < minZ) {
      rz = minZ;
      hit = true;
      normalZ = 1;
    } else if (rz > maxZ) {
      rz = maxZ;
      hit = true;
      normalZ = -1;
    }

    // Ganga River channel collision with drivable bridge decks at x=-24 and x=72
    const riverMinZ = OCEAN_START_Z - 1.2;
    const riverMaxZ = RIVER_END_Z + 1.2;
    if (rz > riverMinZ - radius && rz < riverMaxZ + radius) {
      let onBridgeX: number | null = null;
      for (const bx of BRIDGE_X_COORDS) {
        if (Math.abs(rx - bx) <= BRIDGE_HALF_WIDTH - 0.6) {
          onBridgeX = bx;
          break;
        }
      }
      if (onBridgeX !== null) {
        // Keep actor/vehicle cleanly inside steel bridge side guardrails
        const deckMinX = onBridgeX - BRIDGE_HALF_WIDTH + 1.0 + radius;
        const deckMaxX = onBridgeX + BRIDGE_HALF_WIDTH - 1.0 - radius;
        if (rx < deckMinX) {
          rx = deckMinX;
          hit = true;
          normalX = 1;
        } else if (rx > deckMaxX) {
          rx = deckMaxX;
          hit = true;
          normalX = -1;
        }
      } else {
        // Push back onto nearest riverbank (north Patna Ghat promenade or south riverbank)
        const distNorth = Math.abs(rz - (riverMinZ - radius));
        const distSouth = Math.abs(rz - (riverMaxZ + radius));
        if (distNorth <= distSouth) {
          rz = riverMinZ - radius;
          normalZ = -1;
        } else {
          rz = riverMaxZ + radius;
          normalZ = 1;
        }
        hit = true;
      }
    }

    const resolveAabb = (cx: number, cz: number, w: number, d: number) => {
      const minBX = cx - w * 0.5;
      const maxBX = cx + w * 0.5;
      const minBZ = cz - d * 0.5;
      const maxBZ = cz + d * 0.5;

      const closestX = Math.max(minBX, Math.min(rx, maxBX));
      const closestZ = Math.max(minBZ, Math.min(rz, maxBZ));
      const dx = rx - closestX;
      const dz = rz - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq < radius * radius) {
        hit = true;
        if (distSq > 1e-6) {
          const dist = Math.sqrt(distSq);
          const push = radius - dist;
          const nx = dx / dist;
          const nz = dz / dist;
          rx += nx * push;
          rz += nz * push;
          normalX = nx;
          normalZ = nz;
        } else {
          const penLeft = Math.abs(rx - minBX);
          const penRight = Math.abs(maxBX - rx);
          const penTop = Math.abs(rz - minBZ);
          const penBottom = Math.abs(maxBZ - rz);
          const minPen = Math.min(penLeft, penRight, penTop, penBottom);
          if (minPen === penLeft) {
            rx = minBX - radius;
            normalX = -1;
          } else if (minPen === penRight) {
            rx = maxBX + radius;
            normalX = 1;
          } else if (minPen === penTop) {
            rz = minBZ - radius;
            normalZ = -1;
          } else {
            rz = maxBZ + radius;
            normalZ = 1;
          }
        }
      }
    };

    for (const b of CITY_BUILDINGS) {
      resolveAabb(b.x, b.z, b.width, b.depth);
    }
    for (const prop of SOLID_PROP_AABBS) {
      resolveAabb(prop.x, prop.z, prop.width, prop.depth);
    }
    for (const cyl of SOLID_PROP_CIRCLES) {
      const dx = rx - cyl.x;
      const dz = rz - cyl.z;
      const minD = radius + cyl.radius;
      const dSq = dx * dx + dz * dz;
      if (dSq < minD * minD && dSq > 1e-6) {
        const d = Math.sqrt(dSq);
        const nx = dx / d;
        const nz = dz / d;
        const push = minD - d;
        rx += nx * push;
        rz += nz * push;
        hit = true;
        normalX = nx;
        normalZ = nz;
      }
    }
  }

  return { x: rx, z: rz, hit, normalX, normalZ };
}

// Segment vs AABB slab check in XZ for clean line-of-sight (police LOS & camera occlusion)
function segmentIntersectsAABB(
  ax: number,
  az: number,
  bx: number,
  bz: number,
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
): boolean {
  const dx = bx - ax;
  const dz = bz - az;
  let tmin = 0;
  let tmax = 1;

  if (Math.abs(dx) < 1e-6) {
    if (ax < minX || ax > maxX) return false;
  } else {
    let t1 = (minX - ax) / dx;
    let t2 = (maxX - ax) / dx;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return false;
  }

  if (Math.abs(dz) < 1e-6) {
    if (az < minZ || az > maxZ) return false;
  } else {
    let t1 = (minZ - az) / dz;
    let t2 = (maxZ - az) / dz;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return false;
  }

  return true;
}

export function hasLineOfSight(ax: number, az: number, bx: number, bz: number): boolean {
  for (const b of CITY_BUILDINGS) {
    if (
      segmentIntersectsAABB(
        ax,
        az,
        bx,
        bz,
        b.x - b.width * 0.5,
        b.x + b.width * 0.5,
        b.z - b.depth * 0.5,
        b.z + b.depth * 0.5,
      )
    ) {
      return false;
    }
  }
  return true;
}

// Pick the lane point for a vehicle driving from intersection A toward intersection B
export function getLanePoint(x: number, z: number, dirX: number, dirZ: number): Vec2 {
  // Right-hand driving: right perpendicular of (dirX, dirZ) in XZ (where +X east, +Z south)
  // Forward north (0, -1) -> right is east (+1, 0): (-dirZ, dirX)
  const rightX = -dirZ;
  const rightZ = dirX;
  return {
    x: x + rightX * LANE_OFFSET,
    z: z + rightZ * LANE_OFFSET,
  };
}

// Closed-loop road splines (BP_RoadSpline equivalent) along JP Ganga Path & Patna arteries
export const JP_GANGA_ROAD_SPLINES: ClosedRoadSpline[] = [
  // 1. Grand JP Ganga Path Riverfront Outer Loop (CCW along Ganga Drive z=+72 -> East -> North -> West)
  createClosedRoadSpline('jp_ganga_outer_ccw', [
    { x: -72 + LANE_OFFSET, z: 72 + LANE_OFFSET },
    { x: 72 + LANE_OFFSET, z: 72 + LANE_OFFSET },
    { x: 72 + LANE_OFFSET, z: -72 - LANE_OFFSET },
    { x: -72 - LANE_OFFSET, z: -72 - LANE_OFFSET },
    { x: -72 - LANE_OFFSET, z: 72 + LANE_OFFSET },
  ]),
  // 2. Central Marine Drive Plaza Loop (CW around JP Ganga Plaza)
  createClosedRoadSpline('jp_ganga_plaza_cw', [
    { x: -24 - LANE_OFFSET, z: 24 + LANE_OFFSET },
    { x: -24 - LANE_OFFSET, z: -24 - LANE_OFFSET },
    { x: 24 + LANE_OFFSET, z: -24 - LANE_OFFSET },
    { x: 24 + LANE_OFFSET, z: 24 + LANE_OFFSET },
  ]),
  // 3. West Digha Ghat Corridor Loop (CCW)
  createClosedRoadSpline('patna_west_loop', [
    { x: -72 + LANE_OFFSET, z: 24 + LANE_OFFSET },
    { x: -24 + LANE_OFFSET, z: 24 + LANE_OFFSET },
    { x: -24 + LANE_OFFSET, z: -72 + LANE_OFFSET },
    { x: -72 + LANE_OFFSET, z: -72 + LANE_OFFSET },
  ]),
  // 4. East Gayghat Corridor Loop (CCW)
  createClosedRoadSpline('patna_east_loop', [
    { x: 24 - LANE_OFFSET, z: 72 - LANE_OFFSET },
    { x: 72 - LANE_OFFSET, z: 72 - LANE_OFFSET },
    { x: 72 - LANE_OFFSET, z: -24 + LANE_OFFSET },
    { x: 24 - LANE_OFFSET, z: -24 + LANE_OFFSET },
  ]),
];

// Red Traffic-Light Trigger Boxes right before every crosswalk stop line (BP_TrafficLightTrigger equivalent)
export const TRAFFIC_LIGHT_TRIGGER_BOXES: RedLightTriggerBox[] = (() => {
  const boxes: RedLightTriggerBox[] = [];
  const stopDist = ROAD_HALF_WIDTH + 4.2;
  for (const inter of INTERSECTIONS) {
    // Northbound (dirZ = -1) approaching from south
    boxes.push({
      x: inter.x + LANE_OFFSET,
      z: inter.z + stopDist,
      axis: 'ns',
      dirSign: -1,
      halfWidth: 3.1,
      halfDepth: 2.6,
    });
    // Southbound (dirZ = +1) approaching from north
    boxes.push({
      x: inter.x - LANE_OFFSET,
      z: inter.z - stopDist,
      axis: 'ns',
      dirSign: 1,
      halfWidth: 3.1,
      halfDepth: 2.6,
    });
    // Eastbound (dirX = +1) approaching from west
    boxes.push({
      x: inter.x - stopDist,
      z: inter.z + LANE_OFFSET,
      axis: 'ew',
      dirSign: 1,
      halfWidth: 2.6,
      halfDepth: 3.1,
    });
    // Westbound (dirX = -1) approaching from east
    boxes.push({
      x: inter.x + stopDist,
      z: inter.z - LANE_OFFSET,
      axis: 'ew',
      dirSign: -1,
      halfWidth: 2.6,
      halfDepth: 3.1,
    });
  }
  return boxes;
})();

