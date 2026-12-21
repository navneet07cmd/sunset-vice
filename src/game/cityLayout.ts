import {
  createClosedRoadSpline,
  type ClosedRoadSpline,
  type RedLightTriggerBox,
} from './cityAiSystems';
import type { BuildingDef, TrafficLightPhase, Vec2 } from './types';
import type { MarketStallDef } from './worldSystems';

export const WORLD_HALF_SIZE = 380;
export const CITY_CORE_HALF_SIZE = 104;
export const OCEAN_START_Z = 92; // North riverbank shoreline (JP Ganga Path promenade)
export const BOARDWALK_START_Z = 82;
export const RIVER_END_Z = 176; // Wider 84m Ganga River across the valley
export const SOUTH_BANK_ROAD_Z = 196;
export const BRIDGE_X_COORDS = [-168, -24, 72, 168] as const;
export const BRIDGE_HALF_WIDTH = 8.4;

export const BRIDGE_PIER_TS = [0.1, 0.9] as const;

export function getBridgeDeckY(z: number): number {
  const t = Math.max(0, Math.min(1, (z - OCEAN_START_Z) / (RIVER_END_Z - OCEAN_START_Z)));
  return 0.16 + Math.pow(Math.sin(t * Math.PI), 0.85) * 6.0;
}

export const EXPRESSWAY_Z = -136;
export const EXPRESSWAY_HALF_WIDTH = 10.5;
export const EXPRESSWAY_TUNNEL_WEST_PORTAL_X = -256;
export const EXPRESSWAY_TUNNEL_WEST_END_X = -388;
export const EXPRESSWAY_TUNNEL_EAST_PORTAL_X = 256;
export const EXPRESSWAY_TUNNEL_EAST_END_X = 388;
export const EXPRESSWAY_TUNNEL_NORTH_Z = -320;
export const EXPRESSWAY_TUNNEL_SOUTH_Z = SOUTH_BANK_ROAD_Z; // Connects to South Bank Road (z=196), strictly OUTSIDE the Airport north fence (z=212)
export const EXPRESSWAY_TUNNEL_SOUTH_PORTAL_X = 256;
export const EXPRESSWAY_TUNNEL_HALF_W = EXPRESSWAY_HALF_WIDTH;
export const EXPRESSWAY_TUNNEL_HEIGHT = 8.4;
export const NORTH_RING_Z = -236;

export const RAILWAY_Z = -188;
export const STATION_X = -24;
export const STATION_PLATFORM_HALF_W = 31; // spans -55..+7 (leaves wide gaps to x=-72 and x=+24 roads)
export const RAIL_CROSSING_XS = [-240, -144, -72, 24, 72, 144, 240] as const;
export const RAIL_CROSSING_HALF_GAP = 9.4; // generous 18.8m wide opening for every connecting road
/** Railway OHE catenary mast X coordinates, guaranteed >= 24m clear of every level crossing */
export const RAILWAY_OHE_MAST_XS = [-288, -264, -216, -168, -120, -96, -48, 0, 48, 96, 120, 168, 216, 264, 288] as const;

// Airport Perimeter Fence (leaves 3 open road gates connecting to South Bank Expressway z=196)
export const AIRPORT_FENCE_MIN_X = -280;
export const AIRPORT_FENCE_MAX_X = 280;
export const AIRPORT_FENCE_NORTH_Z = 212;
export const AIRPORT_FENCE_SOUTH_Z = 412;
export const AIRPORT_GATE_RANGES: ReadonlyArray<readonly [number, number]> = [
  [-179, -157], // West Hangar / Bridge x=-168 access gate
  [-36, -12],   // Main Terminal / Bridge x=-24 access gate
  [157, 179],   // East Cargo / Bridge x=+168 access gate
];

export const MARKET_CENTER = { x: -192, z: -16 } as const;
export const MARKET_HALF_W = 28;
export const MARKET_HALF_D = 30;

export const AIRPORT_RUNWAY_Z = 368;
export const AIRPORT_RUNWAY_MIN_X = -258;
export const AIRPORT_RUNWAY_MAX_X = 258;
export const AIRPORT_RUNWAY_HALF_W = 14;
export const AIRPORT_TAXIWAY_Z = 322;
export const AIRPORT_TERMINAL_POS = { x: -96, z: 234 } as const;
export const AIRPORT_TOWER_POS = { x: 24, z: 232 } as const;
export const AIRPORT_HANGAR_POS = { x: -232, z: 236 } as const;

export const AIRPORT_PARKING_BAYS = [
  { id: 'gate_1', label: 'G1', x: -138, z: 282, doorX: -142.2, doorZ: 276.5, terminalDoorX: -142.2, terminalDoorZ: 245, exitTaxiX: 214 },
  { id: 'gate_2', label: 'G2', x: -86, z: 282, doorX: -90.2, doorZ: 276.5, terminalDoorX: -90.2, terminalDoorZ: 245, exitTaxiX: 214 },
  { id: 'gate_3', label: 'G3', x: -34, z: 282, doorX: -38.2, doorZ: 276.5, terminalDoorX: -38.2, terminalDoorZ: 247, exitTaxiX: 214 },
  { id: 'gate_4', label: 'G4', x: 112, z: 282, doorX: 107.8, doorZ: 276.5, terminalDoorX: 107.8, terminalDoorZ: 242, exitTaxiX: 214 },
] as const;

export const MARINA_LAKE_CENTER = { x: 192, z: -162 } as const;
export const MARINA_LAKE_RX = 34;
export const MARINA_LAKE_RZ = 11;

export type DistrictId =
  | 'downtown'
  | 'riverfront'
  | 'bridge'
  | 'expressway'
  | 'tunnel'
  | 'station'
  | 'market'
  | 'airport';

export const WORLD_DISTRICTS: ReadonlyArray<{
  id: DistrictId;
  label: string;
  x: number;
  z: number;
  yaw: number;
}> = [
  { id: 'downtown', label: 'Downtown', x: 0, z: 30, yaw: 0 },
  { id: 'riverfront', label: 'Ganga River', x: -24, z: 86, yaw: Math.PI },
  { id: 'bridge', label: 'Setu Bridge', x: -24, z: 102, yaw: Math.PI },
  { id: 'expressway', label: 'Expressway', x: 0, z: -130.5, yaw: -Math.PI / 2 },
  { id: 'tunnel', label: 'Exp. Tunnel', x: -249, z: -130.5, yaw: Math.PI / 2 },
  { id: 'station', label: 'Rail Station', x: -18, z: -193.5, yaw: Math.PI },
  { id: 'market', label: 'Market Bazaar', x: -162.5, z: -19.5, yaw: Math.PI * 0.45 },
  { id: 'airport', label: 'Airport', x: -70, z: 262, yaw: Math.PI },
];

export const MAP_BOUND_MIN_X = -320;
export const MAP_BOUND_MAX_X = 320;
export const MAP_BOUND_MIN_Z = -280;
export const MAP_BOUND_MAX_Z = 450;

export const ROAD_COORDS = [-72, -24, 24, 72] as const;
export const OUTER_ROAD_COORDS = [-240, 240] as const;
export const MID_RING_X_COORDS = [-144, 144] as const;
export const OUTER_BYPASS_XS = [-298, 298] as const;
export const GANDHI_MAIDAN_POS = { x: 144, z: -72 } as const;
export const JAGDEO_PATH_POS = { x: -240, z: -72 } as const;
export const ROUNDABOUT_OUTER_R = 21.0;
export const ROUNDABOUT_INNER_R = 12.2;
export const DIGHA_AIIMS_ELEVATED_X = -144;
export const DIGHA_AIIMS_ELEVATED_HALF_W = 5.7;
export const DIGHA_AIIMS_ELEVATED_RAMP_N_START_Z = -122;
export const DIGHA_AIIMS_ELEVATED_Z_MIN = -90;
export const DIGHA_AIIMS_ELEVATED_Z_MAX = 32;
export const DIGHA_AIIMS_ELEVATED_RAMP_S_END_Z = 64;
export const DIGHA_AIIMS_ELEVATED_Y = 5.6;
export const DIGHA_AIIMS_BENT_ZS = [-86, -48, 0, 32] as const;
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
  { id: 'patna_junction_hall', x: -24, z: -208, width: 44, depth: 14, height: 15, style: 'hotel', primaryColor: 0xf2dfc8, accentColor: 0xf97316, neonSign: { text: 'PATNA JUNCTION', color: '#fb923c', facing: 'south' } },
  { id: 'station_west_hotel', x: -108, z: -212, width: 22, depth: 16, height: 24, style: 'art_deco', primaryColor: 0xe6d5c3, accentColor: 0x38bdf8 },
  { id: 'station_east_depot', x: 108, z: -212, width: 26, depth: 14, height: 12, style: 'storefront', primaryColor: 0xd1d5db, accentColor: 0xf59e0b, neonSign: { text: 'RAIL FREIGHT', color: '#facc15', facing: 'south' } },
  { id: 'west_plaza_mall', x: -108, z: -48, width: 22, depth: 18, height: 20, style: 'storefront', primaryColor: 0xf3e8d8, accentColor: 0xff6b8b, neonSign: { text: 'MAURYA MALL', color: '#f472b6', facing: 'east' } },
  { id: 'west_tech_tower', x: -108, z: 0, width: 18, depth: 18, height: 36, style: 'glass_tower', primaryColor: 0x2a5473, accentColor: 0x38bdf8 },
  { id: 'west_residency', x: -108, z: 48, width: 20, depth: 18, height: 28, style: 'art_deco', primaryColor: 0xf5d6d0, accentColor: 0xfbbf24 },
  { id: 'east_tech_park', x: 108, z: -48, width: 24, depth: 18, height: 34, style: 'glass_tower', primaryColor: 0x274c68, accentColor: 0x22d3ee, neonSign: { text: 'BIHAR IT PARK', color: '#22d3ee', facing: 'west' } },
  { id: 'east_hospital', x: 108, z: 0, width: 22, depth: 18, height: 26, style: 'hotel', primaryColor: 0xeef2f6, accentColor: 0xef4444, neonSign: { text: 'PMCH TOWER', color: '#f87171', facing: 'west' } },
  { id: 'east_convention', x: 108, z: 48, width: 22, depth: 16, height: 22, style: 'art_deco', primaryColor: 0xdce6df, accentColor: 0x34d399 },
  { id: 'outer_east_tower_a', x: 192, z: -48, width: 22, depth: 20, height: 40, style: 'glass_tower', primaryColor: 0x1e3a5f, accentColor: 0x60a5fa },
  { id: 'outer_east_tower_b', x: 192, z: 0, width: 20, depth: 18, height: 28, style: 'hotel', primaryColor: 0xf0e1cc, accentColor: 0xff9f43, neonSign: { text: 'SKYLINE PLAZA', color: '#fbbf24', facing: 'west' } },
  { id: 'outer_east_condo', x: 192, z: 48, width: 24, depth: 18, height: 24, style: 'art_deco', primaryColor: 0xe9d5e3, accentColor: 0x2dd4bf },
  { id: 'exp_north_west', x: -192, z: -102, width: 24, depth: 18, height: 26, style: 'glass_tower', primaryColor: 0x355c7d, accentColor: 0x38bdf8 },
  { id: 'exp_center_west', x: -48, z: -102, width: 20, depth: 16, height: 30, style: 'glass_tower', primaryColor: 0x2d4f6c, accentColor: 0x4deeea, neonSign: { text: 'NH-31 HUB', color: '#38bdf8', facing: 'north' } },
  { id: 'exp_center_east', x: 48, z: -102, width: 22, depth: 16, height: 38, style: 'plaza_spire', primaryColor: 0xf2e4d8, accentColor: 0xff9f43, neonSign: { text: 'PATNA TOWER', color: '#fb923c', facing: 'north' } },
  { id: 'exp_north_east', x: 192, z: -102, width: 24, depth: 18, height: 22, style: 'storefront', primaryColor: 0xe5e7eb, accentColor: 0x10b981 },
  { id: 'west_bazaar_house', x: -278, z: -24, width: 18, depth: 22, height: 15, style: 'storefront', primaryColor: 0xf6d4bc, accentColor: 0xf97316, neonSign: { text: 'WEST GATE', color: '#fb923c', facing: 'east' } },
  { id: 'far_east_plaza', x: 278, z: -24, width: 18, depth: 20, height: 18, style: 'art_deco', primaryColor: 0xdbeafe, accentColor: 0x3b82f6, neonSign: { text: 'EAST PLAZA', color: '#60a5fa', facing: 'west' } },
  { id: 'airport_terminal', x: -96, z: 234, width: 100, depth: 22, height: 15, style: 'glass_tower', primaryColor: 0xe2e8f0, accentColor: 0x0ea5e9, neonSign: { text: 'PATNA INTL AIRPORT', color: '#38bdf8', facing: 'north' } },
  { id: 'airport_hangar', x: -232, z: 236, width: 42, depth: 24, height: 14, style: 'storefront', primaryColor: 0xcbd5e1, accentColor: 0xf59e0b },
  { id: 'airport_atc_base', x: 24, z: 232, width: 12, depth: 12, height: 32, style: 'plaza_spire', primaryColor: 0xf1f5f9, accentColor: 0xef4444 },
  { id: 'south_bank_resort', x: 112, z: 232, width: 36, depth: 20, height: 16, style: 'hotel', primaryColor: 0xf7e1cc, accentColor: 0x14b8a6, neonSign: { text: 'GATE 4 · LOUNGE', color: '#2dd4bf', facing: 'south' } },
  { id: 'south_bank_cargo', x: 228, z: 236, width: 42, depth: 24, height: 15, style: 'storefront', primaryColor: 0xd6d3d1, accentColor: 0xf97316, neonSign: { text: 'AIR CARGO', color: '#fb923c', facing: 'south' } },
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
  // Connected Trans-Mountain Underground Expressway Tunnel U-loop (West leg, North connector, East leg)
  if (
    Math.abs(z - EXPRESSWAY_TUNNEL_NORTH_Z) <= EXPRESSWAY_TUNNEL_HALF_W &&
    x >= EXPRESSWAY_TUNNEL_WEST_END_X - EXPRESSWAY_TUNNEL_HALF_W &&
    x <= EXPRESSWAY_TUNNEL_EAST_END_X + EXPRESSWAY_TUNNEL_HALF_W
  ) {
    return true;
  }
  if (
    Math.abs(x - EXPRESSWAY_TUNNEL_WEST_END_X) <= EXPRESSWAY_TUNNEL_HALF_W &&
    z >= EXPRESSWAY_TUNNEL_NORTH_Z - EXPRESSWAY_TUNNEL_HALF_W &&
    z <= EXPRESSWAY_Z + EXPRESSWAY_TUNNEL_HALF_W
  ) {
    return true;
  }
  if (
    Math.abs(x - EXPRESSWAY_TUNNEL_EAST_END_X) <= EXPRESSWAY_TUNNEL_HALF_W &&
    z >= EXPRESSWAY_TUNNEL_NORTH_Z - EXPRESSWAY_TUNNEL_HALF_W &&
    z <= EXPRESSWAY_TUNNEL_SOUTH_Z + EXPRESSWAY_TUNNEL_HALF_W
  ) {
    return true;
  }
  // South Bank Road connector tunnel (from East Sub-River Shaft x=388 to Portal x=256 at z=196, outside Airport boundary)
  if (
    Math.abs(z - EXPRESSWAY_TUNNEL_SOUTH_Z) <= EXPRESSWAY_TUNNEL_HALF_W &&
    x >= EXPRESSWAY_TUNNEL_SOUTH_PORTAL_X &&
    x <= EXPRESSWAY_TUNNEL_EAST_END_X + EXPRESSWAY_TUNNEL_HALF_W
  ) {
    return true;
  }
  if (z <= BOARDWALK_START_Z) {
    for (const c of ROAD_COORDS) {
      const northLimit = c === -24 ? EXPRESSWAY_Z - EXPRESSWAY_HALF_WIDTH : NORTH_RING_Z - ROAD_HALF_WIDTH;
      if (Math.abs(x - c) <= ROAD_HALF_WIDTH && z >= northLimit) return true;
      // Extend Bailey Road (NH-922, z=-72) & JP Ganga Path (z=72) to full outer bypass width (±298)
      const maxEwSpan = c === -72 || c === 72 ? 298 + ROAD_HALF_WIDTH : 240 + ROAD_HALF_WIDTH;
      if (Math.abs(z - c) <= ROAD_HALF_WIDTH && Math.abs(x) <= maxEwSpan) return true;
    }
    if (
      Math.abs(z - EXPRESSWAY_Z) <= EXPRESSWAY_HALF_WIDTH &&
      x >= EXPRESSWAY_TUNNEL_WEST_END_X - EXPRESSWAY_TUNNEL_HALF_W &&
      x <= EXPRESSWAY_TUNNEL_EAST_END_X + EXPRESSWAY_TUNNEL_HALF_W
    ) {
      return true;
    }
    if (Math.abs(z - NORTH_RING_Z) <= ROAD_HALF_WIDTH && Math.abs(x) <= 248) return true;
    for (const mx of MID_RING_X_COORDS) {
      if (Math.abs(x - mx) <= ROAD_HALF_WIDTH && z >= NORTH_RING_Z - ROAD_HALF_WIDTH && z <= 72 + ROAD_HALF_WIDTH) return true;
    }
    for (const ox of OUTER_ROAD_COORDS) {
      if (Math.abs(x - ox) <= ROAD_HALF_WIDTH && z >= NORTH_RING_Z - ROAD_HALF_WIDTH && z <= 72 + ROAD_HALF_WIDTH) return true;
    }
    // Danapur-Khagaul West Bypass (-298) & Zero Mile East Bypass (+298) connecting NH-31 <-> NH-922 <-> JP Ganga Path
    for (const bx of OUTER_BYPASS_XS) {
      if (
        Math.abs(x - bx) <= ROAD_HALF_WIDTH &&
        z >= EXPRESSWAY_Z - EXPRESSWAY_HALF_WIDTH &&
        z <= 72 + ROAD_HALF_WIDTH
      ) {
        return true;
      }
    }
    // Gandhi Maidan (144, -72) & Jagdeo Path (-240, -72) Roundabouts centered on real 4-way intersections
    for (const center of [GANDHI_MAIDAN_POS, JAGDEO_PATH_POS]) {
      const dist = Math.hypot(x - center.x, z - center.z);
      if (dist >= ROUNDABOUT_INNER_R && dist <= ROUNDABOUT_OUTER_R) return true;
    }
  }
  // North bank bridge approach connectors (linking z=72 riverside boulevard straight into all 4 bridges)
  if (z >= 72 - ROAD_HALF_WIDTH && z <= OCEAN_START_Z + 1) {
    for (const bx of BRIDGE_X_COORDS) {
      if (Math.abs(x - bx) <= BRIDGE_HALF_WIDTH) return true;
    }
  }
  if (isOnBridge(x, z, 0)) return true;
  if (z >= RIVER_END_Z) {
    if (
      Math.abs(z - SOUTH_BANK_ROAD_Z) <= EXPRESSWAY_HALF_WIDTH &&
      x >= -296 &&
      x <= EXPRESSWAY_TUNNEL_EAST_END_X + EXPRESSWAY_TUNNEL_HALF_W
    ) {
      return true;
    }
    for (const bx of BRIDGE_X_COORDS) {
      if (Math.abs(x - bx) <= ROAD_HALF_WIDTH && z <= SOUTH_BANK_ROAD_Z + ROAD_HALF_WIDTH) return true;
    }
    if (
      Math.abs(z - AIRPORT_RUNWAY_Z) <= AIRPORT_RUNWAY_HALF_W + 4 &&
      x >= AIRPORT_RUNWAY_MIN_X - 10 &&
      x <= AIRPORT_RUNWAY_MAX_X + 10
    ) {
      return true;
    }
    // Huge Main Airport Apron & 4 Parking Stands (z=245..310) + Parallel Taxiway (z=310..334) + Connectors
    if (x >= -260 && x <= 260 && z >= 245 && z <= 334) return true;
    // Taxiway connectors between Parallel Taxiway (z=322) and Main Runway (z=368)
    for (const cx of [-214, 20, 214]) {
      if (Math.abs(x - cx) <= 14 && z >= 322 && z <= AIRPORT_RUNWAY_Z) return true;
    }
    for (const [gMin, gMax] of AIRPORT_GATE_RANGES) {
      if (x >= gMin + 2 && x <= gMax - 2 && z <= 250) return true;
    }
  }
  return false;
}

/**
 * Returns the driving surface elevation on the Digha–AIIMS Elevated Road or its
 * connected North/South entrance-exit ramps, or null outside its footprint.
 */
export function getElevatedRoadY(x: number, z: number): number | null {
  if (Math.abs(x - DIGHA_AIIMS_ELEVATED_X) > DIGHA_AIIMS_ELEVATED_HALF_W) return null;
  if (z >= DIGHA_AIIMS_ELEVATED_Z_MIN && z <= DIGHA_AIIMS_ELEVATED_Z_MAX) {
    return DIGHA_AIIMS_ELEVATED_Y;
  }
  if (z >= DIGHA_AIIMS_ELEVATED_RAMP_N_START_Z && z < DIGHA_AIIMS_ELEVATED_Z_MIN) {
    const t =
      (z - DIGHA_AIIMS_ELEVATED_RAMP_N_START_Z) /
      (DIGHA_AIIMS_ELEVATED_Z_MIN - DIGHA_AIIMS_ELEVATED_RAMP_N_START_Z);
    return 0.015 + t * (DIGHA_AIIMS_ELEVATED_Y - 0.015);
  }
  if (z > DIGHA_AIIMS_ELEVATED_Z_MAX && z <= DIGHA_AIIMS_ELEVATED_RAMP_S_END_Z) {
    const t =
      (DIGHA_AIIMS_ELEVATED_RAMP_S_END_Z - z) /
      (DIGHA_AIIMS_ELEVATED_RAMP_S_END_Z - DIGHA_AIIMS_ELEVATED_Z_MAX);
    return 0.015 + t * (DIGHA_AIIMS_ELEVATED_Y - 0.015);
  }
  return null;
}

export function groundHeightAt(x: number, z: number, currentY?: number): number {
  if (currentY !== undefined) {
    const elevY = getElevatedRoadY(x, z);
    if (elevY !== null && Math.abs(elevY - currentY) <= 1.8) {
      return elevY;
    }
  }
  if (isOnBridge(x, z, -0.35)) {
    return getBridgeDeckY(z);
  }
  // Keep East Sub-River Tunnel dry and flat at y=0.0 beneath the Ganga River channel
  const inEastSubRiverTunnel =
    Math.abs(x - EXPRESSWAY_TUNNEL_EAST_END_X) <= EXPRESSWAY_TUNNEL_HALF_W + 0.8 &&
    z >= EXPRESSWAY_TUNNEL_NORTH_Z - EXPRESSWAY_TUNNEL_HALF_W &&
    z <= EXPRESSWAY_TUNNEL_SOUTH_Z + EXPRESSWAY_TUNNEL_HALF_W;
  if (inEastSubRiverTunnel) return 0.0;
  if (z >= OCEAN_START_Z && z <= RIVER_END_Z) return -0.55;
  if (z >= BOARDWALK_START_Z && z < OCEAN_START_Z) return 0.16;
  if (z > RIVER_END_Z) return isOnRoad(x, z) ? 0.18 : 0.24;
  if (
    Math.abs(x - STATION_X) <= STATION_PLATFORM_HALF_W &&
    z >= RAILWAY_Z - 12.1 &&
    z <= RAILWAY_Z - 3.5
  ) {
    return 1.05;
  }
  if (
    !isOnRoad(x, z) &&
    Math.abs(x - MARKET_CENTER.x) <= MARKET_HALF_W &&
    Math.abs(z - MARKET_CENTER.z) <= MARKET_HALF_D
  ) {
    return 0.12;
  }
  if (Math.abs(x) <= CITY_CORE_HALF_SIZE && z >= -CITY_CORE_HALF_SIZE) {
    return isOnRoad(x, z) ? 0.0 : SIDEWALK_Y;
  }
  return isOnRoad(x, z) ? 0.0 : 0.08;
}

/** True when (x, z) lies inside any covered underground tunnel leg (strictly outside open portals). */
export function isInsideTunnel(x: number, z: number, pad = 0): boolean {
  const hw = EXPRESSWAY_TUNNEL_HALF_W + 0.6 + pad;
  const inWestEntry =
    x <= EXPRESSWAY_TUNNEL_WEST_PORTAL_X + pad &&
    x >= EXPRESSWAY_TUNNEL_WEST_END_X - hw &&
    Math.abs(z - EXPRESSWAY_Z) <= hw;
  const inEastEntry =
    x >= EXPRESSWAY_TUNNEL_EAST_PORTAL_X - pad &&
    x <= EXPRESSWAY_TUNNEL_EAST_END_X + hw &&
    Math.abs(z - EXPRESSWAY_Z) <= hw;
  const inWestShaft =
    Math.abs(x - EXPRESSWAY_TUNNEL_WEST_END_X) <= hw &&
    z >= EXPRESSWAY_TUNNEL_NORTH_Z - hw &&
    z <= EXPRESSWAY_Z + hw;
  const inEastShaft =
    Math.abs(x - EXPRESSWAY_TUNNEL_EAST_END_X) <= hw &&
    z >= EXPRESSWAY_TUNNEL_NORTH_Z - hw &&
    z <= EXPRESSWAY_TUNNEL_SOUTH_Z + hw;
  const inNorthTunnel =
    Math.abs(z - EXPRESSWAY_TUNNEL_NORTH_Z) <= hw &&
    x >= EXPRESSWAY_TUNNEL_WEST_END_X - hw &&
    x <= EXPRESSWAY_TUNNEL_EAST_END_X + hw;
  const inSouthBankTunnel =
    x >= EXPRESSWAY_TUNNEL_SOUTH_PORTAL_X - pad &&
    x <= EXPRESSWAY_TUNNEL_EAST_END_X + hw &&
    Math.abs(z - EXPRESSWAY_TUNNEL_SOUTH_Z) <= hw;
  return inWestEntry || inEastEntry || inWestShaft || inEastShaft || inNorthTunnel || inSouthBankTunnel;
}

export function isPointInsideAnyBuilding(x: number, z: number, padding = 0): boolean {
  const pad = BUILDING_PODIUM_PAD * 0.5 + padding;
  for (const b of CITY_BUILDINGS) {
    const hw = b.width * 0.5 + pad;
    const hd = b.depth * 0.5 + pad;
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

// Outer ground-floor podium & lobby glass protrusion around every building (width + 0.44, depth + 0.44)
export const BUILDING_PODIUM_PAD = 0.44;

// Single source of truth for Palm Trees, Outer Pine Trees, and Roadside Boulders (rendered & collided!)
export const PALM_TREE_SPOTS: ReadonlyArray<readonly [number, number, number]> = [
  [-14.5, 14.5, 1.15], [14.5, 14.5, 1.12], [-14.5, -14.5, 1.1], [14.5, -14.5, 1.18],
  [-14.5, 33.5, 1.05], [14.5, 33.5, 1.08], [-80, 85.5, 1.2], [-58, 85.5, 1.12],
  [-42, 85.5, 1.16], [-4, 85.5, 1.1], [12, 85.5, 1.22], [30, 85.5, 1.14],
  [52, 85.5, 1.16], [90, 85.5, 1.12], [-128, 85.5, 1.18], [-104, 85.5, 1.1],
  [108, 85.5, 1.15], [130, 85.5, 1.2], [192, 85.5, 1.14], [216, 85.5, 1.1],
  [-196, 85.5, 1.16], [-218, 85.5, 1.1], [-33.5, -33.5, 1.05], [-33.5, 14.5, 1.12],
  [33.5, -33.5, 1.08], [33.5, 14.5, 1.14], [-38.5, 62.5, 1.0], [33.5, 62.5, 1.06],
  [-86, -34, 1.1], [-86, 34, 1.05], [86, -34, 1.12], [86, 34, 1.08],
  [-72, 209, 1.18], [-44, 209, 1.15], [20, 209, 1.2], [68, 209, 1.16], [144, 209, 1.18],
];

export const OUTER_PINE_TREES: ReadonlyArray<readonly [number, number, number]> = [
  [-295, -260, 1.3], [-245, -262, 1.2], [-195, -260, 1.35], [-145, -262, 1.15],
  [-92, -260, 1.3], [-38, -262, 1.22], [18, -260, 1.35], [72, -262, 1.2],
  [126, -260, 1.32], [182, -262, 1.18], [238, -260, 1.3], [292, -262, 1.25],
  [-312, -162, 1.25], [-312, -98, 1.15], [-312, -32, 1.3], [-312, 36, 1.2],
  [312, -162, 1.25], [312, -98, 1.2], [312, -32, 1.28], [312, 36, 1.15],
  [-276, 184, 1.18], [-226, 184, 1.2], [-118, 184, 1.15], [-76, 184, 1.24],
  [16, 184, 1.18], [120, 184, 1.22], [220, 184, 1.2], [278, 184, 1.26],
  [-250, 428, 1.3], [-160, 430, 1.2], [-60, 428, 1.28], [40, 430, 1.22],
  [140, 428, 1.3], [240, 430, 1.2],
];

export const BOULDER_SPOTS: ReadonlyArray<readonly [number, number, number]> = [
  [-294, -242, 1.5], [-162, -258, 1.2], [88, -256, 1.45], [286, -244, 1.35],
  [-312, 62, 1.3], [312, -68, 1.4], [-258, 426, 1.35], [268, 426, 1.4],
];

export const MARKET_STALLS: MarketStallDef[] = [
  // North Market Sidewalk Row (facing south onto z=-24 bazaar boulevard)
  { id: 'st_flower', name: 'Marigold Garland', x: -212, z: -35.8, width: 5.4, depth: 2.8, facing: 'south', canopyPrimary: 0xf59e0b, canopySecondary: 0xffffff, goods: 'flowers' },
  { id: 'st_veg', name: 'Green Sabzi Mandi', x: -204, z: -35.8, width: 5.4, depth: 2.8, facing: 'south', canopyPrimary: 0x15803d, canopySecondary: 0xdcfce7, goods: 'produce' },
  { id: 'st_fruit', name: 'Fresh Mango & Fruit', x: -196, z: -35.8, width: 5.4, depth: 2.8, facing: 'south', canopyPrimary: 0x16a34a, canopySecondary: 0xfef9c3, goods: 'fruits' },
  { id: 'st_chai', name: 'Ganga Chai Corner', x: -188, z: -35.8, width: 5.4, depth: 2.8, facing: 'south', canopyPrimary: 0xea580c, canopySecondary: 0xfef3c7, goods: 'chai' },
  { id: 'st_samosa', name: 'Hot Samosa & Chaat', x: -180, z: -35.8, width: 5.4, depth: 2.8, facing: 'south', canopyPrimary: 0xc2410c, canopySecondary: 0xfde68a, goods: 'samosa' },
  { id: 'st_sweets', name: 'Patna Mithai Bhandar', x: -172, z: -35.8, width: 5.4, depth: 2.8, facing: 'south', canopyPrimary: 0xd97706, canopySecondary: 0xfef3c7, goods: 'sweets' },
  // South Market Sidewalk Row (facing north onto z=-24 bazaar boulevard)
  { id: 'st_pottery', name: 'Clay Matka & Brass', x: -212, z: -11.2, width: 5.4, depth: 2.8, facing: 'north', canopyPrimary: 0x9a3412, canopySecondary: 0xffedd5, goods: 'pottery' },
  { id: 'st_elec', name: 'Bazaar Mobile & Tech', x: -204, z: -11.2, width: 5.4, depth: 2.8, facing: 'north', canopyPrimary: 0x0284c7, canopySecondary: 0xe0f2fe, goods: 'electronics' },
  { id: 'st_spice', name: 'Patna Spice House', x: -196, z: -11.2, width: 5.4, depth: 2.8, facing: 'north', canopyPrimary: 0xdc2626, canopySecondary: 0xfde68a, goods: 'spices' },
  { id: 'st_silk', name: 'Bhagalpuri Silks', x: -188, z: -11.2, width: 5.4, depth: 2.8, facing: 'north', canopyPrimary: 0x7c3aed, canopySecondary: 0xfde047, goods: 'textiles' },
  { id: 'st_saree', name: 'Maurya Saree & Apparel', x: -180, z: -11.2, width: 5.4, depth: 2.8, facing: 'north', canopyPrimary: 0xdb2777, canopySecondary: 0xfce7f3, goods: 'saree' },
  { id: 'st_books', name: 'Patna Book Corner', x: -172, z: -11.2, width: 5.4, depth: 2.8, facing: 'north', canopyPrimary: 0x1d4ed8, canopySecondary: 0xdbeafe, goods: 'books' },
];

export const MARKET_FEST_POLES_XS = [-212, -198, -184, -172] as const;

export const MARKET_PED_LOOPS: Vec2[][] = [
  // North market sidewalk promenade (right in front of produce/chai/samosa/sweets stalls)
  [
    { x: -217, z: -33.2 },
    { x: -167, z: -33.2 },
    { x: -167, z: -32.2 },
    { x: -217, z: -32.2 },
  ],
  // South market sidewalk promenade (right in front of pottery/tech/spices/silk/books stalls)
  [
    { x: -217, z: -14.8 },
    { x: -167, z: -14.8 },
    { x: -167, z: -13.8 },
    { x: -217, z: -13.8 },
  ],
  // South bazaar plaza rush corridor behind the south row
  [
    { x: -216, z: -6.5 },
    { x: -168, z: -6.5 },
    { x: -168, z: 10.0 },
    { x: -216, z: 10.0 },
  ],
  // North bazaar back-aisle rush corridor
  [
    { x: -216, z: -40.2 },
    { x: -168, z: -40.2 },
    { x: -168, z: -38.8 },
    { x: -216, z: -38.8 },
  ],
];

export interface FenceSegment {
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  kind: 'airport' | 'rail' | 'station';
}

function buildHorizontalSegments(
  minX: number,
  maxX: number,
  z: number,
  gaps: ReadonlyArray<readonly [number, number]>,
  kind: FenceSegment['kind'],
): FenceSegment[] {
  const sorted = [...gaps].sort((a, b) => a[0] - b[0]);
  const out: FenceSegment[] = [];
  let cursor = minX;
  for (const [gMin, gMax] of sorted) {
    if (gMin > cursor + 1.0) out.push({ x1: cursor, z1: z, x2: gMin, z2: z, kind });
    cursor = Math.max(cursor, gMax);
  }
  if (maxX > cursor + 1.0) out.push({ x1: cursor, z1: z, x2: maxX, z2: z, kind });
  return out;
}

export const AIRPORT_BOUNDARY_SEGMENTS: FenceSegment[] = [
  ...buildHorizontalSegments(
    AIRPORT_FENCE_MIN_X,
    AIRPORT_FENCE_MAX_X,
    AIRPORT_FENCE_SOUTH_Z,
    [],
    'airport',
  ),
  ...buildHorizontalSegments(
    AIRPORT_FENCE_MIN_X,
    AIRPORT_FENCE_MAX_X,
    AIRPORT_FENCE_NORTH_Z,
    AIRPORT_GATE_RANGES,
    'airport',
  ),
  { x1: AIRPORT_FENCE_MIN_X, z1: AIRPORT_FENCE_NORTH_Z, x2: AIRPORT_FENCE_MIN_X, z2: AIRPORT_FENCE_SOUTH_Z, kind: 'airport' },
  { x1: AIRPORT_FENCE_MAX_X, z1: AIRPORT_FENCE_NORTH_Z, x2: AIRPORT_FENCE_MAX_X, z2: AIRPORT_FENCE_SOUTH_Z, kind: 'airport' },
];

const railGaps = RAIL_CROSSING_XS.map(
  (cx) => [cx - RAIL_CROSSING_HALF_GAP, cx + RAIL_CROSSING_HALF_GAP] as const,
);
const railNorthGaps: ReadonlyArray<readonly [number, number]> = [
  ...railGaps,
  [STATION_X - STATION_PLATFORM_HALF_W - 1, STATION_X + STATION_PLATFORM_HALF_W + 1],
];

export const RAILWAY_BOUNDARY_SEGMENTS: FenceSegment[] = [
  ...buildHorizontalSegments(-316, 316, RAILWAY_Z + 4.8, railGaps, 'rail'),
  ...buildHorizontalSegments(-316, 316, RAILWAY_Z - 4.8, railNorthGaps, 'rail'),
];

export const STATION_BOUNDARY_SEGMENTS: FenceSegment[] = [
  // North forecourt wall with wide 18m main entrance opening to North Ring Road
  ...buildHorizontalSegments(-58, 10, -221, [[-33, -15]], 'station'),
  // West wall (leaves clear corridor next to x=-72 connecting road)
  { x1: -58, z1: -221, x2: -58, z2: RAILWAY_Z - 4.8, kind: 'station' },
  // East wall (leaves clear corridor next to x=+24 connecting road)
  { x1: 10, z1: -221, x2: 10, z2: RAILWAY_Z - 4.8, kind: 'station' },
];

export const ALL_FENCE_SEGMENTS: FenceSegment[] = [
  ...AIRPORT_BOUNDARY_SEGMENTS,
  ...RAILWAY_BOUNDARY_SEGMENTS,
  ...STATION_BOUNDARY_SEGMENTS,
];

function fenceSegmentToAabb(seg: FenceSegment, thickness = 0.72): SolidAabb {
  const isHoriz = Math.abs(seg.z2 - seg.z1) < 0.01;
  return isHoriz
    ? {
        x: (seg.x1 + seg.x2) * 0.5,
        z: seg.z1,
        width: Math.abs(seg.x2 - seg.x1),
        depth: thickness,
      }
    : {
        x: seg.x1,
        z: (seg.z1 + seg.z2) * 0.5,
        width: thickness,
        depth: Math.abs(seg.z2 - seg.z1),
      };
}

export const EXPRESSWAY_MEDIANS: ReadonlyArray<{ x: number; z: number; width: number; depth: number }> = (() => {
  const out: Array<{ x: number; z: number; width: number; depth: number }> = [];
  const interXs = [-240, -144, -72, -24, 24, 72, 144, 240];
  // Keep medians strictly inside the open valley (-246..+246) so tunnel mouths stay 100% clear
  for (let x = -246; x <= 246; x += 14) {
    if (interXs.some((rx) => Math.abs(x - rx) < 12)) continue;
    out.push({ x, z: EXPRESSWAY_Z, width: 10, depth: 0.68 });
  }
  return out;
})();

export const STREET_LAMP_SPOTS: ReadonlyArray<readonly [number, number, number]> = [
  [-15.8, 31.2, Math.PI / 2],
  [15.8, 31.2, Math.PI / 2],
  [-15.8, 16.8, -Math.PI / 2],
  [15.8, 16.8, -Math.PI / 2],
  [-32.2, 31.2, Math.PI / 2],
  [32.2, 31.2, Math.PI / 2],
  [-15.8, -16.8, Math.PI / 2],
  [15.8, -16.8, Math.PI / 2],
  [-35.0, 79.2, Math.PI / 2],
  [0, 79.2, Math.PI / 2],
  [32.2, 79.2, Math.PI / 2],
];

export const SOLID_PROP_AABBS: SolidAabb[] = [
  { x: 0, z: 9.2, width: 10.5, depth: 6.2 },
  { x: -7.4, z: 9.2, width: 1.5, depth: 1.5 },
  { x: 7.4, z: 9.2, width: 1.5, depth: 1.5 },
  { x: -7.4, z: 13.4, width: 1.5, depth: 1.5 },
  { x: 7.4, z: 13.4, width: 1.5, depth: 1.5 },
  ...MARKET_STALLS.map((s) => ({
    x: s.x,
    z: s.z,
    width: s.facing === 'east' || s.facing === 'west' ? s.depth : s.width,
    depth: s.facing === 'east' || s.facing === 'west' ? s.width : s.depth,
  })),
  // Patna Bazaar Entrance Gate Pillars (flanking z=-24 bazaar boulevard cleanly outside road width)
  { x: MARKET_CENTER.x + MARKET_HALF_W - 1, z: -24 - 9.2, width: 1.4, depth: 1.4 },
  { x: MARKET_CENTER.x + MARKET_HALF_W - 1, z: -24 + 9.2, width: 1.4, depth: 1.4 },
  // Patna Junction Platform Benches
  ...[-48, -36, -24, -12, 0].map((px) => ({
    x: px + 4,
    z: RAILWAY_Z - 8.4,
    width: 3.2,
    depth: 0.9,
  })),
  // Solid Expressway NH-31 Concrete Jersey Median Barriers
  ...EXPRESSWAY_MEDIANS,
  // Solid Airport, Railway Track, and Station Boundary Fences / Walls
  ...ALL_FENCE_SEGMENTS.map((seg) => fenceSegmentToAabb(seg, seg.kind === 'station' ? 0.8 : 0.65)),
  // Parked Airport Service Tug & Aviation Fuel Tanker (positioned cleanly in Gate 4 service bay, clear of taxiway & walkways)
  { x: 64, z: 266, width: 4.4, depth: 2.3 },
  { x: 146, z: 266, width: 7.2, depth: 2.8 },
];

export const SOLID_PROP_CIRCLES: SolidCircle[] = [
  // Palm tree trunks along boulevards, plaza, and boardwalk
  ...PALM_TREE_SPOTS.map(([x, z, scale]) => ({ x, z, radius: 0.36 + scale * 0.1 })),
  // Outer foothill & riverbank pine tree trunks
  ...OUTER_PINE_TREES.map(([x, z, scale]) => ({ x, z, radius: 0.42 + scale * 0.2 })),
  // Roadside granite boulders
  ...BOULDER_SPOTS.map(([x, z, scale]) => ({ x, z, radius: scale * 1.15 })),
  // Downtown & JP Ganga Path Street Lamp Poles
  ...STREET_LAMP_SPOTS.map(([x, z]) => ({ x, z, radius: 0.22 })),
  // All 64 Traffic Light Gantry Corner Posts (16 intersections × 4 corners at ±8.2)
  ...INTERSECTIONS.flatMap((inter) => [
    { x: inter.x + 8.2, z: inter.z - 8.2, radius: 0.28 },
    { x: inter.x - 8.2, z: inter.z + 8.2, radius: 0.28 },
    { x: inter.x - 8.2, z: inter.z - 8.2, radius: 0.28 },
    { x: inter.x + 8.2, z: inter.z + 8.2, radius: 0.28 },
  ]),
  // JP Ganga Path Highway Gantry Steel Posts (outside 7m road half-width)
  { x: -31.8, z: 8, radius: 0.35 },
  { x: -16.2, z: 8, radius: 0.35 },
  { x: 0, z: 64.2, radius: 0.35 },
  { x: 0, z: 79.8, radius: 0.35 },
  // Expressway NH-31 Overhead Gantry Steel Posts (clear of intersections, placed at x=±48)
  { x: -48, z: EXPRESSWAY_Z - EXPRESSWAY_HALF_WIDTH - 1.0, radius: 0.42 },
  { x: -48, z: EXPRESSWAY_Z + EXPRESSWAY_HALF_WIDTH + 1.0, radius: 0.42 },
  { x: 48, z: EXPRESSWAY_Z - EXPRESSWAY_HALF_WIDTH - 1.0, radius: 0.42 },
  { x: 48, z: EXPRESSWAY_Z + EXPRESSWAY_HALF_WIDTH + 1.0, radius: 0.42 },
  // Railway Overhead Electric Traction Catenary Masts (OHE), clear of all level crossings
  ...RAILWAY_OHE_MAST_XS.map((mx) => ({
    x: mx,
    z: RAILWAY_Z + 3.9,
    radius: 0.28,
  })),
  // Patna Junction Canopy Pillars
  ...[-48, -36, -24, -12, 0].map((px) => ({ x: px, z: RAILWAY_Z - 7.6, radius: 0.34 })),
  // Railway Crossing Gate Posts (both sides of every connecting road)
  ...RAIL_CROSSING_XS.flatMap((cx) => [
    { x: cx - 7.8, z: RAILWAY_Z + 4.4, radius: 0.38 },
    { x: cx + 7.8, z: RAILWAY_Z - 4.4, radius: 0.38 },
  ]),
  // Market Bazaar Festoon Light Poles (straddling z=-24 road cleanly on sidewalks)
  ...MARKET_FEST_POLES_XS.flatMap((px) => [
    { x: px, z: -32.2, radius: 0.16 },
    { x: px, z: -15.8, radius: 0.16 },
  ]),
  // Gandhi Maidan Memorial Pavilion & Jagdeo Path Clock Tower central monuments
  { x: GANDHI_MAIDAN_POS.x, z: GANDHI_MAIDAN_POS.z, radius: 3.2 },
  { x: JAGDEO_PATH_POS.x, z: JAGDEO_PATH_POS.z, radius: 2.6 },
  // Digha-AIIMS Elevated Flyover portal bent columns (strictly outside x=-144 ground road!)
  ...DIGHA_AIIMS_BENT_ZS.flatMap((bz) => [
    { x: DIGHA_AIIMS_ELEVATED_X - 8.6, z: bz, radius: 0.72 },
    { x: DIGHA_AIIMS_ELEVATED_X + 8.6, z: bz, radius: 0.72 },
  ]),
  // All 4 Ganga Bridge Pylon Towers (seated outside road guardrails)
  ...BRIDGE_X_COORDS.flatMap((bx) => [
    { x: bx - (BRIDGE_HALF_WIDTH + 0.1), z: (OCEAN_START_Z + RIVER_END_Z) * 0.5, radius: 0.95 },
    { x: bx + (BRIDGE_HALF_WIDTH + 0.1), z: (OCEAN_START_Z + RIVER_END_Z) * 0.5, radius: 0.95 },
  ]),
  // Airport Windsock Mast (north infield near East service apron, clear of runway & taxiway)
  { x: 192, z: 344, radius: 0.32 },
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
    // Expanded valley boundaries + continuous connected West ↔ North ↔ East Underground Expressway Tunnel loop!
    const tunInnerHalf = EXPRESSWAY_TUNNEL_HALF_W - 0.95 - radius;
    const inMainValley =
      rx >= MAP_BOUND_MIN_X + radius &&
      rx <= MAP_BOUND_MAX_X - radius &&
      rz >= MAP_BOUND_MIN_Z + radius &&
      rz <= MAP_BOUND_MAX_Z - radius;
    const inWestEntry =
      rx < EXPRESSWAY_TUNNEL_WEST_PORTAL_X + 0.5 &&
      rx >= EXPRESSWAY_TUNNEL_WEST_END_X - EXPRESSWAY_TUNNEL_HALF_W &&
      Math.abs(rz - EXPRESSWAY_Z) <= EXPRESSWAY_TUNNEL_HALF_W + 0.5;
    const inEastEntry =
      rx > EXPRESSWAY_TUNNEL_EAST_PORTAL_X - 0.5 &&
      rx <= EXPRESSWAY_TUNNEL_EAST_END_X + EXPRESSWAY_TUNNEL_HALF_W &&
      Math.abs(rz - EXPRESSWAY_Z) <= EXPRESSWAY_TUNNEL_HALF_W + 0.5;
    const inWestShaft =
      Math.abs(rx - EXPRESSWAY_TUNNEL_WEST_END_X) <= EXPRESSWAY_TUNNEL_HALF_W + 0.5 &&
      rz >= EXPRESSWAY_TUNNEL_NORTH_Z - EXPRESSWAY_TUNNEL_HALF_W &&
      rz <= EXPRESSWAY_Z + EXPRESSWAY_TUNNEL_HALF_W;
    const inEastShaft =
      Math.abs(rx - EXPRESSWAY_TUNNEL_EAST_END_X) <= EXPRESSWAY_TUNNEL_HALF_W + 0.5 &&
      rz >= EXPRESSWAY_TUNNEL_NORTH_Z - EXPRESSWAY_TUNNEL_HALF_W &&
      rz <= EXPRESSWAY_TUNNEL_SOUTH_Z + EXPRESSWAY_TUNNEL_HALF_W;
    const inNorthTunnel =
      Math.abs(rz - EXPRESSWAY_TUNNEL_NORTH_Z) <= EXPRESSWAY_TUNNEL_HALF_W + 0.5 &&
      rx >= EXPRESSWAY_TUNNEL_WEST_END_X - EXPRESSWAY_TUNNEL_HALF_W &&
      rx <= EXPRESSWAY_TUNNEL_EAST_END_X + EXPRESSWAY_TUNNEL_HALF_W;
    const inSouthBankTunnel =
      rx > EXPRESSWAY_TUNNEL_SOUTH_PORTAL_X - 0.5 &&
      rx <= EXPRESSWAY_TUNNEL_EAST_END_X + EXPRESSWAY_TUNNEL_HALF_W &&
      Math.abs(rz - EXPRESSWAY_TUNNEL_SOUTH_Z) <= EXPRESSWAY_TUNNEL_HALF_W + 0.5;

    const inAnyTunnelLeg =
      inWestEntry || inEastEntry || inWestShaft || inEastShaft || inNorthTunnel || inSouthBankTunnel;

    if (
      inAnyTunnelLeg &&
      !(inMainValley && rx > EXPRESSWAY_TUNNEL_WEST_PORTAL_X && rx < EXPRESSWAY_TUNNEL_EAST_PORTAL_X)
    ) {
      const outerMinX = EXPRESSWAY_TUNNEL_WEST_END_X - tunInnerHalf;
      const outerMaxX = EXPRESSWAY_TUNNEL_EAST_END_X + tunInnerHalf;
      const outerMinZ = EXPRESSWAY_TUNNEL_NORTH_Z - tunInnerHalf;
      const outerMaxExpZ = EXPRESSWAY_Z + tunInnerHalf;
      const outerMaxSouthZ = EXPRESSWAY_TUNNEL_SOUTH_Z + tunInnerHalf;

      // Clamp outer ring walls
      if (rx < outerMinX) {
        rx = outerMinX; hit = true; normalX = 1;
      } else if (rx > outerMaxX) {
        rx = outerMaxX; hit = true; normalX = -1;
      }
      if (rz < outerMinZ) {
        rz = outerMinZ; hit = true; normalZ = 1;
      } else if ((inWestShaft || inWestEntry || inEastEntry) && !inEastShaft && rz > outerMaxExpZ) {
        rz = outerMaxExpZ; hit = true; normalZ = -1;
      } else if ((inEastShaft || inSouthBankTunnel) && rz > outerMaxSouthZ) {
        rz = outerMaxSouthZ; hit = true; normalZ = -1;
      }

      // Clamp inner tunnel walls per leg (leaving all corners & East NH-31 T-junction wide open!)
      const nearWestCorner = rx < EXPRESSWAY_TUNNEL_WEST_END_X + tunInnerHalf + 0.5;
      const nearEastCorner = rx > EXPRESSWAY_TUNNEL_EAST_END_X - tunInnerHalf - 0.5;
      const nearNorthCorner = rz < EXPRESSWAY_TUNNEL_NORTH_Z + tunInnerHalf + 0.5;
      const nearExpCorner = rz > EXPRESSWAY_Z - tunInnerHalf - 0.5;
      const nearEastExpOpening = Math.abs(rz - EXPRESSWAY_Z) <= EXPRESSWAY_TUNNEL_HALF_W + 0.5;
      const nearSouthCorner = rz > EXPRESSWAY_TUNNEL_SOUTH_Z - tunInnerHalf - 0.5;

      if (inNorthTunnel && !nearWestCorner && !nearEastCorner) {
        const northInnerMaxZ = EXPRESSWAY_TUNNEL_NORTH_Z + tunInnerHalf;
        if (rz > northInnerMaxZ) {
          rz = northInnerMaxZ; hit = true; normalZ = -1;
        }
      }
      if (inWestShaft && !nearNorthCorner && !nearExpCorner) {
        const westInnerMaxX = EXPRESSWAY_TUNNEL_WEST_END_X + tunInnerHalf;
        if (rx > westInnerMaxX) {
          rx = westInnerMaxX; hit = true; normalX = -1;
        }
      }
      if (inEastShaft && !nearNorthCorner && !nearEastExpOpening && !nearSouthCorner) {
        const eastInnerMinX = EXPRESSWAY_TUNNEL_EAST_END_X - tunInnerHalf;
        if (rx < eastInnerMinX) {
          rx = eastInnerMinX; hit = true; normalX = 1;
        }
      }
      if (inWestEntry && !nearWestCorner && rz < EXPRESSWAY_Z - tunInnerHalf) {
        rz = EXPRESSWAY_Z - tunInnerHalf; hit = true; normalZ = 1;
      }
      if (inEastEntry && !nearEastCorner && rz < EXPRESSWAY_Z - tunInnerHalf) {
        rz = EXPRESSWAY_Z - tunInnerHalf; hit = true; normalZ = 1;
      }
      if (inEastEntry && !nearEastCorner && rz > EXPRESSWAY_Z + tunInnerHalf) {
        rz = EXPRESSWAY_Z + tunInnerHalf; hit = true; normalZ = -1;
      }
      if (inSouthBankTunnel && !nearEastCorner && rz < EXPRESSWAY_TUNNEL_SOUTH_Z - tunInnerHalf) {
        rz = EXPRESSWAY_TUNNEL_SOUTH_Z - tunInnerHalf; hit = true; normalZ = 1;
      }
    } else {
      const inExpresswayCorridor = Math.abs(rz - EXPRESSWAY_Z) <= EXPRESSWAY_TUNNEL_HALF_W - 0.3;
      const inSouthBankCorridor =
        Math.abs(rz - EXPRESSWAY_TUNNEL_SOUTH_Z) <= EXPRESSWAY_TUNNEL_HALF_W - 0.3 && rx >= 200;
      const minX = (inExpresswayCorridor ? EXPRESSWAY_TUNNEL_WEST_END_X - EXPRESSWAY_TUNNEL_HALF_W : MAP_BOUND_MIN_X) + radius;
      const maxX =
        (inExpresswayCorridor || inSouthBankCorridor ? EXPRESSWAY_TUNNEL_EAST_END_X + EXPRESSWAY_TUNNEL_HALF_W : MAP_BOUND_MAX_X) - radius;
      const minZ = MAP_BOUND_MIN_Z + radius;
      const maxZ = MAP_BOUND_MAX_Z - radius;

      if (rx < minX) {
        rx = minX; hit = true; normalX = 1;
      } else if (rx > maxX) {
        rx = maxX; hit = true; normalX = -1;
      }
      if (rz < minZ) {
        rz = minZ; hit = true; normalZ = 1;
      } else if (rz > maxZ) {
        rz = maxZ; hit = true; normalZ = -1;
      }
    }

    // Ganga River channel collision with drivable bridge decks AND East Sub-River Tunnel bypass!
    const inEastSubRiverBypass =
      Math.abs(rx - EXPRESSWAY_TUNNEL_EAST_END_X) <= EXPRESSWAY_TUNNEL_HALF_W + 0.5;
    const riverMinZ = OCEAN_START_Z - 1.2;
    const riverMaxZ = RIVER_END_Z + 1.2;
    if (!inEastSubRiverBypass && rz > riverMinZ - radius && rz < riverMaxZ + radius) {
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
      resolveAabb(b.x, b.z, b.width + BUILDING_PODIUM_PAD, b.depth + BUILDING_PODIUM_PAD);
    }
    for (const prop of SOLID_PROP_AABBS) {
      resolveAabb(prop.x, prop.z, prop.width, prop.depth);
    }
    for (const cyl of SOLID_PROP_CIRCLES) {
      const dx = rx - cyl.x;
      const dz = rz - cyl.z;
      const minD = radius + cyl.radius;
      const dSq = dx * dx + dz * dz;
      if (dSq < minD * minD) {
        if (dSq <= 1e-6) {
          rz = cyl.z + minD;
          normalX = 0;
          normalZ = 1;
        } else {
          const d = Math.sqrt(dSq);
          const nx = dx / d;
          const nz = dz / d;
          const push = minD - d;
          rx += nx * push;
          rz += nz * push;
          normalX = nx;
          normalZ = nz;
        }
        hit = true;
      }
    }

    // East Valley Marina Fountain Lake elliptical shoreline collision
    const lx = rx - MARINA_LAKE_CENTER.x;
    const lz = rz - MARINA_LAKE_CENTER.z;
    const rxEff = MARINA_LAKE_RX + radius;
    const rzEff = MARINA_LAKE_RZ + radius;
    const normDistSq = (lx * lx) / (rxEff * rxEff) + (lz * lz) / (rzEff * rzEff);
    if (normDistSq < 1.0) {
      if (normDistSq < 1e-6) {
        rz = MARINA_LAKE_CENTER.z + rzEff;
        normalX = 0;
        normalZ = 1;
      } else {
        const d = Math.sqrt(normDistSq);
        const nx = lx / (rxEff * d);
        const nz = lz / (rzEff * d);
        rx = MARINA_LAKE_CENTER.x + lx / d;
        rz = MARINA_LAKE_CENTER.z + lz / d;
        const nLen = Math.hypot(nx, nz) || 1;
        normalX = nx / nLen;
        normalZ = nz / nLen;
      }
      hit = true;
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
  createClosedRoadSpline('grand_expressway_loop', [
    { x: -240 + LANE_OFFSET, z: EXPRESSWAY_Z + 5.2 },
    { x: 240 - LANE_OFFSET, z: EXPRESSWAY_Z + 5.2 },
    { x: 240 - LANE_OFFSET, z: 72 - LANE_OFFSET },
    { x: 144 + LANE_OFFSET, z: 72 - LANE_OFFSET },
    { x: 144 + LANE_OFFSET, z: -55 },
    { x: 144 + 13.5, z: -59.5 },
    { x: 144 + 16.8, z: -72 },
    { x: 144 + 13.5, z: -84.5 },
    { x: 144 + LANE_OFFSET, z: -89 },
    { x: 144 + LANE_OFFSET, z: EXPRESSWAY_Z - 5.2 },
    { x: -240 + LANE_OFFSET, z: EXPRESSWAY_Z - 5.2 },
  ]),
  createClosedRoadSpline('river_bridge_express_loop', [
    { x: -168 - LANE_OFFSET, z: 72 + LANE_OFFSET },
    { x: -168 - LANE_OFFSET, z: SOUTH_BANK_ROAD_Z + LANE_OFFSET },
    { x: 168 + LANE_OFFSET, z: SOUTH_BANK_ROAD_Z + LANE_OFFSET },
    { x: 168 + LANE_OFFSET, z: 72 + LANE_OFFSET },
  ]),
  // 7. Patna Bazaar Rush-Hour Outer Loop (drives straight through z=-24 bazaar boulevard eastbound!)
  createClosedRoadSpline('market_rush_ew_loop', [
    { x: -240 + LANE_OFFSET, z: -24 + LANE_OFFSET },
    { x: -144 - LANE_OFFSET, z: -24 + LANE_OFFSET },
    { x: -144 - LANE_OFFSET, z: 24 - LANE_OFFSET },
    { x: -240 + LANE_OFFSET, z: 24 - LANE_OFFSET },
  ]),
  // 8. Patna Bazaar Rush-Hour North Loop (curves cleanly around Jagdeo Path roundabout ring!)
  createClosedRoadSpline('market_rush_north_loop', [
    { x: -144 - LANE_OFFSET, z: -24 - LANE_OFFSET },
    { x: -240 + LANE_OFFSET, z: -24 - LANE_OFFSET },
    { x: -240 + LANE_OFFSET, z: -51 },
    { x: -240 + 13.5, z: -59.5 },
    { x: -240 + 16.8, z: -72 + LANE_OFFSET },
    { x: -144 - LANE_OFFSET, z: -72 + LANE_OFFSET },
  ]),
  // 9. Connected End-to-End Trans-Mountain Underground Expressway Loop (West Tunnel -> North Mountain -> East Tunnel -> NH-31)
  createClosedRoadSpline('expressway_connected_tunnel_loop', [
    { x: EXPRESSWAY_TUNNEL_WEST_PORTAL_X + 20, z: EXPRESSWAY_Z - 4.8 },
    { x: EXPRESSWAY_TUNNEL_WEST_END_X - 4.2, z: EXPRESSWAY_Z - 4.8 },
    { x: EXPRESSWAY_TUNNEL_WEST_END_X - 4.2, z: EXPRESSWAY_TUNNEL_NORTH_Z - 4.2 },
    { x: EXPRESSWAY_TUNNEL_EAST_END_X + 4.2, z: EXPRESSWAY_TUNNEL_NORTH_Z - 4.2 },
    { x: EXPRESSWAY_TUNNEL_EAST_END_X + 4.2, z: EXPRESSWAY_Z - 4.8 },
    { x: EXPRESSWAY_TUNNEL_EAST_PORTAL_X - 20, z: EXPRESSWAY_Z - 4.8 },
    { x: EXPRESSWAY_TUNNEL_EAST_PORTAL_X - 20, z: EXPRESSWAY_Z + 4.8 },
    { x: EXPRESSWAY_TUNNEL_WEST_PORTAL_X + 20, z: EXPRESSWAY_Z + 4.8 },
  ]),
  // 10. East Sub-River Tunnel <-> South Bank Airport Road Loop (stays strictly OUTSIDE the Airport north fence z=212!)
  createClosedRoadSpline('airport_road_tunnel_loop', [
    { x: EXPRESSWAY_TUNNEL_EAST_PORTAL_X - 20, z: EXPRESSWAY_Z + 4.5 },
    { x: EXPRESSWAY_TUNNEL_EAST_END_X + 3.6, z: EXPRESSWAY_Z + 4.5 },
    { x: EXPRESSWAY_TUNNEL_EAST_END_X + 3.6, z: EXPRESSWAY_TUNNEL_SOUTH_Z + 3.6 },
    { x: 168, z: EXPRESSWAY_TUNNEL_SOUTH_Z + 3.6 },
    { x: 168, z: EXPRESSWAY_TUNNEL_SOUTH_Z - 3.6 },
    { x: EXPRESSWAY_TUNNEL_EAST_END_X - 3.6, z: EXPRESSWAY_TUNNEL_SOUTH_Z - 3.6 },
    { x: EXPRESSWAY_TUNNEL_EAST_END_X - 3.6, z: EXPRESSWAY_Z - 4.5 },
    { x: EXPRESSWAY_TUNNEL_EAST_PORTAL_X - 20, z: EXPRESSWAY_Z - 4.5 },
  ]),
  // 11. Gandhi Maidan Circular Roundabout Loop (144, -72)
  createClosedRoadSpline(
    'gandhi_maidan_roundabout',
    Array.from({ length: 16 }, (_, i) => {
      const a = (i / 16) * Math.PI * 2;
      return { x: GANDHI_MAIDAN_POS.x + Math.cos(a) * 16.6, z: GANDHI_MAIDAN_POS.z + Math.sin(a) * 16.6 };
    }),
  ),
  // 12. Jagdeo Path / NH-922 Roundabout Loop (-240, -72)
  createClosedRoadSpline(
    'jagdeo_path_roundabout',
    Array.from({ length: 16 }, (_, i) => {
      const a = (i / 16) * Math.PI * 2;
      return { x: JAGDEO_PATH_POS.x + Math.cos(a) * 16.6, z: JAGDEO_PATH_POS.z + Math.sin(a) * 16.6 };
    }),
  ),
  // 13. Digha–AIIMS Elevated Road Southbound Express Loop (real full-detail cars use North Ramp -> Viaduct -> South Ramp!)
  createClosedRoadSpline('elevated_southbound_loop', [
    { x: DIGHA_AIIMS_ELEVATED_X - 2.8, z: EXPRESSWAY_Z + 5.2 },
    { x: DIGHA_AIIMS_ELEVATED_X - 2.8, z: DIGHA_AIIMS_ELEVATED_RAMP_N_START_Z },
    { x: DIGHA_AIIMS_ELEVATED_X - 2.8, z: DIGHA_AIIMS_ELEVATED_Z_MIN },
    { x: DIGHA_AIIMS_ELEVATED_X - 2.8, z: 0 },
    { x: DIGHA_AIIMS_ELEVATED_X - 2.8, z: DIGHA_AIIMS_ELEVATED_Z_MAX },
    { x: DIGHA_AIIMS_ELEVATED_X - 2.8, z: DIGHA_AIIMS_ELEVATED_RAMP_S_END_Z },
    { x: DIGHA_AIIMS_ELEVATED_X - 2.8, z: 72 - LANE_OFFSET },
    { x: -240 + LANE_OFFSET, z: 72 - LANE_OFFSET },
    { x: -240 + LANE_OFFSET, z: -51 },
    { x: -240 + 13.5, z: -59.5 },
    { x: -240 + 16.8, z: -72 },
    { x: -240 + 13.5, z: -84.5 },
    { x: -240 + LANE_OFFSET, z: -89 },
    { x: -240 + LANE_OFFSET, z: EXPRESSWAY_Z + 5.2 },
  ]),
  // 14. Digha–AIIMS Elevated Road Northbound Express Loop (real full-detail cars use South Ramp -> Viaduct -> North Ramp!)
  createClosedRoadSpline('elevated_northbound_loop', [
    { x: DIGHA_AIIMS_ELEVATED_X + 2.8, z: 72 + LANE_OFFSET },
    { x: DIGHA_AIIMS_ELEVATED_X + 2.8, z: DIGHA_AIIMS_ELEVATED_RAMP_S_END_Z },
    { x: DIGHA_AIIMS_ELEVATED_X + 2.8, z: DIGHA_AIIMS_ELEVATED_Z_MAX },
    { x: DIGHA_AIIMS_ELEVATED_X + 2.8, z: 0 },
    { x: DIGHA_AIIMS_ELEVATED_X + 2.8, z: DIGHA_AIIMS_ELEVATED_Z_MIN },
    { x: DIGHA_AIIMS_ELEVATED_X + 2.8, z: DIGHA_AIIMS_ELEVATED_RAMP_N_START_Z },
    { x: DIGHA_AIIMS_ELEVATED_X + 2.8, z: EXPRESSWAY_Z - 5.2 },
    { x: -72 - LANE_OFFSET, z: EXPRESSWAY_Z - 5.2 },
    { x: -72 - LANE_OFFSET, z: 72 + LANE_OFFSET },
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

