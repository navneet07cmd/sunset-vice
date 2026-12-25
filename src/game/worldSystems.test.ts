import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeCrossingGateClosure,
  createAircraftState,
  createRiverBoats,
  createTrainState,
  findNearestMarketChaiStall,
  stepAircraftState,
  stepRiverBoats,
  stepTrainState,
  TRAIN_MAX_X,
  TRAIN_MIN_X,
  TRAIN_STOP_DURATION,
  type MarketStallDef,
} from './worldSystems';

test('Train cruises, brakes cleanly at Patna Junction, pauses for boarding, closes crossings, and loops', () => {
  const stationX = -20;
  const crossings = [-144, -24, 72];
  const train = createTrainState(-188, -140);

  assert.equal(computeCrossingGateClosure(train.x, -144), 1);
  assert.equal(computeCrossingGateClosure(train.x, 72), 0);

  let sawStopped = false;
  let sawHorn = false;
  for (let i = 0; i < 600; i++) {
    stepTrainState(train, 0.05, stationX, crossings);
    if (train.hornTriggered) sawHorn = true;
    if (train.phase === 'stopped') {
      sawStopped = true;
      assert.equal(train.speed, 0);
      assert.ok(Math.abs(train.x - stationX) < 1.2);
      break;
    }
  }
  assert.equal(sawStopped, true);
  assert.equal(sawHorn, true);

  for (let i = 0; i < Math.ceil((TRAIN_STOP_DURATION + 1) / 0.1); i++) {
    stepTrainState(train, 0.1, stationX, crossings);
  }
  assert.ok(train.speed > 0);

  train.x = TRAIN_MAX_X + 5;
  stepTrainState(train, 0.05, stationX, crossings);
  assert.equal(train.x, TRAIN_MIN_X);
  assert.equal(train.stationVisited, false);
});

test('Airport aircraft cycles through taxi, takeoff, climb, orbit, approach, touchdown, taxi_to_parking, and parked_deboarding', () => {
  const runwayZ = 368;
  const bay = {
    id: 'gate_1',
    label: 'G1',
    x: -138,
    z: 282,
    doorX: -142.2,
    doorZ: 276.5,
    terminalDoorX: -130,
    terminalDoorZ: 245,
    exitTaxiX: 214,
  };
  const jet = createAircraftState('jet_1', runwayZ, 'taxi', 0, bay, 322);
  const visited = new Set<string>([jet.phase]);
  let sawTouchdown = false;
  let sawDeboardingDoorOpen = false;

  for (let i = 0; i < 1200; i++) {
    stepAircraftState(jet, 0.1, runwayZ, -258, 258, i * 0.1);
    visited.add(jet.phase);
    if (jet.touchdownJustHappened) sawTouchdown = true;
    if (jet.phase === 'parked_deboarding' && jet.doorOpen && jet.passengersDeboarding) {
      sawDeboardingDoorOpen = true;
    }
    assert.ok(Number.isFinite(jet.x) && Number.isFinite(jet.y) && Number.isFinite(jet.z));
    assert.ok(jet.y >= 0.4);
  }

  for (const phase of [
    'taxi',
    'takeoff_roll',
    'climb',
    'cruise_orbit',
    'approach',
    'touchdown_rollout',
    'taxi_to_parking',
    'parked_deboarding',
  ]) {
    assert.equal(visited.has(phase), true, `aircraft should visit phase ${phase}`);
  }
  assert.equal(sawTouchdown, true);
  assert.equal(sawDeboardingDoorOpen, true);
});

test('River boats cruise continuously along Ganga River lanes and wrap smoothly', () => {
  const boats = createRiverBoats(92, 176);
  assert.equal(boats.length, 3);
  const startX = boats[0].x;
  for (let i = 0; i < 50; i++) {
    stepRiverBoats(boats, 0.1, i * 0.1);
  }
  assert.ok(boats[0].x > startX);
  assert.ok(Math.abs(boats[0].bobY) <= 0.2);

  boats[0].x = boats[0].maxX + 2;
  stepRiverBoats(boats, 0.1, 10);
  assert.equal(boats[0].x, boats[0].minX);
});

test('findNearestMarketChaiStall selects closest edible stall within range', () => {
  const stalls: MarketStallDef[] = [
    {
      id: 'silk',
      name: 'Silk Stall',
      x: -180,
      z: -10,
      width: 4,
      depth: 2.4,
      facing: 'south',
      canopyPrimary: 0x000,
      canopySecondary: 0xfff,
      goods: 'textiles',
    },
    {
      id: 'chai',
      name: 'Ganga Chai Corner',
      x: -182,
      z: -12,
      width: 4,
      depth: 2.4,
      facing: 'south',
      canopyPrimary: 0x000,
      canopySecondary: 0xfff,
      goods: 'chai',
    },
  ];
  assert.equal(findNearestMarketChaiStall(stalls, -182, -10, 5)?.id, 'chai');
  assert.equal(findNearestMarketChaiStall(stalls, -100, 0, 5), null);
});

import {
  AIRPORT_FENCE_MAX_X,
  AIRPORT_FENCE_MIN_X,
  AIRPORT_FENCE_NORTH_Z,
  AIRPORT_FENCE_SOUTH_Z,
  AIRPORT_GATE_RANGES,
  AIRPORT_PARKING_BAYS,
  AIRPORT_TAXIWAY_Z,
  EXPRESSWAY_HALF_WIDTH,
  EXPRESSWAY_Z,
  MAP_BOUND_MAX_Z,
  MARINA_LAKE_CENTER,
  MARKET_CENTER,
  MARKET_HALF_W,
  RAIL_CROSSING_XS,
  RAILWAY_Z,
  resolveCircleBuildings,
  STATION_X,
} from './cityLayout';

test('Airport, railway track, and station boundaries block trespassing while leaving all connecting roads open', () => {
  // Airport fences block outside gates
  assert.equal(resolveCircleBuildings(-90, AIRPORT_FENCE_NORTH_Z, 0.5).hit, true);
  assert.equal(resolveCircleBuildings(0, AIRPORT_FENCE_SOUTH_Z, 0.5).hit, true);
  assert.equal(resolveCircleBuildings(AIRPORT_FENCE_MIN_X, 250, 0.5).hit, true);
  assert.equal(resolveCircleBuildings(AIRPORT_FENCE_MAX_X, 224, 0.5).hit, true);
  assert.equal(resolveCircleBuildings(AIRPORT_FENCE_MAX_X, 244, 0.5).hit, true);
  assert.equal(resolveCircleBuildings(AIRPORT_FENCE_MAX_X, 268, 0.5).hit, true);

  // All 3 Airport connecting road gates stay completely unobstructed
  for (const [gMin, gMax] of AIRPORT_GATE_RANGES) {
    const midX = (gMin + gMax) * 0.5;
    assert.equal(resolveCircleBuildings(midX, AIRPORT_FENCE_NORTH_Z, 1.5).hit, false, `airport gate ${midX} should be open`);
  }

  // Railway boundary walls block non-road stretches on both sides
  assert.equal(resolveCircleBuildings(-110, RAILWAY_Z + 4.8, 0.5).hit, true);
  assert.equal(resolveCircleBuildings(-110, RAILWAY_Z - 4.8, 0.5).hit, true);
  assert.equal(resolveCircleBuildings(110, RAILWAY_Z + 4.8, 0.5).hit, true);
  assert.equal(resolveCircleBuildings(110, RAILWAY_Z - 4.8, 0.5).hit, true);

  // Every connecting road crossing has generous unobstructed width across the railway track
  for (const cx of RAIL_CROSSING_XS) {
    assert.equal(resolveCircleBuildings(cx, RAILWAY_Z + 4.8, 2.0).hit, false, `rail south crossing ${cx} should be open`);
    assert.equal(resolveCircleBuildings(cx, RAILWAY_Z - 4.8, 2.0).hit, false, `rail north crossing ${cx} should be open`);
  }

  // Station compound walls block sides & back, while North main entrance & flanking roads stay open
  assert.equal(resolveCircleBuildings(-58, -206, 0.5).hit, true);
  assert.equal(resolveCircleBuildings(10, -206, 0.5).hit, true);
  assert.equal(resolveCircleBuildings(-45, -221, 0.5).hit, true);
  assert.equal(resolveCircleBuildings(STATION_X, -221, 2.0).hit, false);
  assert.equal(resolveCircleBuildings(-72, -206, 2.0).hit, false);
  assert.equal(resolveCircleBuildings(24, -206, 2.0).hit, false);
});

test('Newly added Marina Lake, airport vehicles, gantry posts, and market gate pillars collide solidly', () => {
  // Marina Fountain Lake pushes out even from dead center
  const lakeHit = resolveCircleBuildings(MARINA_LAKE_CENTER.x, MARINA_LAKE_CENTER.z, 0.6);
  assert.equal(lakeHit.hit, true);
  assert.ok(Math.hypot(lakeHit.x - MARINA_LAKE_CENTER.x, lakeHit.z - MARINA_LAKE_CENTER.z) >= 10);

  // Parked airport tug & fuel tanker (clear of all parking bays & parallel taxiway z=322)
  assert.equal(resolveCircleBuildings(64, 266, 0.6).hit, true);
  assert.equal(resolveCircleBuildings(146, 266, 0.6).hit, true);
  assert.equal(resolveCircleBuildings(-86, AIRPORT_TAXIWAY_Z, 1.5).hit, false, 'parallel taxiway centerline must remain unobstructed');
  assert.equal(resolveCircleBuildings(-138, AIRPORT_TAXIWAY_Z, 1.5).hit, false, 'parallel taxiway centerline must remain unobstructed');
  assert.equal(MAP_BOUND_MAX_Z >= 440, true, 'south map boundary must accommodate expanded airport');

  // Verify generous wingtip clearance across all 4 airplane parking bays (23m wingspan -> >=48m center-to-center)
  assert.equal(AIRPORT_PARKING_BAYS.length, 4);
  for (let i = 0; i < AIRPORT_PARKING_BAYS.length; i++) {
    for (let j = i + 1; j < AIRPORT_PARKING_BAYS.length; j++) {
      const a = AIRPORT_PARKING_BAYS[i];
      const b = AIRPORT_PARKING_BAYS[j];
      const dist = Math.hypot(a.x - b.x, a.z - b.z);
      assert.ok(dist >= 48, `parking bays ${a.label} and ${b.label} too close (${dist.toFixed(1)}m)`);
    }
  }

  // Market Bazaar entrance gate pillars (straddling z=-24 bazaar boulevard cleanly)
  assert.equal(resolveCircleBuildings(MARKET_CENTER.x + MARKET_HALF_W - 1, -24 - 9.2, 0.5).hit, true);
  assert.equal(resolveCircleBuildings(MARKET_CENTER.x + MARKET_HALF_W - 1, -24 + 9.2, 0.5).hit, true);
  assert.equal(resolveCircleBuildings(MARKET_CENTER.x + MARKET_HALF_W - 1, -24, 1.5).hit, false);

  // Expressway NH-31 overhead gantry steel post (moved cleanly off intersection to x=±48)
  assert.equal(resolveCircleBuildings(-48, EXPRESSWAY_Z - EXPRESSWAY_HALF_WIDTH - 1.0, 0.5).hit, true);
  assert.equal(resolveCircleBuildings(48, EXPRESSWAY_Z + EXPRESSWAY_HALF_WIDTH + 1.0, 0.5).hit, true);

  // Patna Junction canopy pillar
  assert.equal(resolveCircleBuildings(STATION_X, RAILWAY_Z - 7.6, 0.4).hit, true);
});

import {
  ALL_FENCE_SEGMENTS,
  BOULDER_SPOTS,
  CITY_BUILDINGS,
  EXPRESSWAY_MEDIANS,
  INTERSECTIONS,
  isOnRoad,
  isPointInsideAnyBuilding,
  NORTH_RING_Z,
  OCEAN_START_Z,
  OUTER_PINE_TREES,
  PALM_TREE_SPOTS,
  RIVER_END_Z,
  ROAD_HALF_WIDTH,
  SOUTH_BANK_ROAD_Z,
  STREET_LAMP_SPOTS,
  WORLD_DISTRICTS,
} from './cityLayout';

test('Whole-map integrity: zero trees/boulders on roads, zero fences crossing roads, zero buildings blocking Expressway/Rail/River, and all medians/poles collide', () => {
  // No building blocks Expressway, Railway, River, North Ring, or South Bank Road
  for (const b of CITY_BUILDINGS) {
    const minZ = b.z - b.depth * 0.5;
    const maxZ = b.z + b.depth * 0.5;
    assert.ok(maxZ <= OCEAN_START_Z || minZ >= RIVER_END_Z, `${b.id} overlaps Ganga River`);
    assert.ok(maxZ <= RAILWAY_Z - 4.5 || minZ >= RAILWAY_Z + 4.5, `${b.id} overlaps railway track`);
    assert.ok(
      maxZ <= EXPRESSWAY_Z - EXPRESSWAY_HALF_WIDTH || minZ >= EXPRESSWAY_Z + EXPRESSWAY_HALF_WIDTH,
      `${b.id} overlaps Expressway NH-31`,
    );
    assert.ok(
      maxZ <= NORTH_RING_Z - ROAD_HALF_WIDTH || minZ >= NORTH_RING_Z + ROAD_HALF_WIDTH,
      `${b.id} overlaps North Ring Road`,
    );
    assert.ok(
      maxZ <= SOUTH_BANK_ROAD_Z - ROAD_HALF_WIDTH || minZ >= SOUTH_BANK_ROAD_Z + ROAD_HALF_WIDTH,
      `${b.id} overlaps South Bank Road`,
    );
  }

  // Zero trees or boulders on any road, river, railway, or inside buildings
  for (const [x, z] of [...PALM_TREE_SPOTS, ...OUTER_PINE_TREES, ...BOULDER_SPOTS]) {
    assert.equal(isOnRoad(x, z), false, `prop at (${x}, ${z}) should not be on a road`);
    assert.equal(isPointInsideAnyBuilding(x, z, 0.2), false, `prop at (${x}, ${z}) should not be inside a building`);
    assert.ok(Math.abs(z - RAILWAY_Z) >= 5.5, `prop at (${x}, ${z}) should clear railway track`);
    assert.ok(z <= OCEAN_START_Z - 1 || z >= RIVER_END_Z + 1, `prop at (${x}, ${z}) should not sit in river`);
  }

  // Zero railway/station fence segments cross any drivable road
  for (const seg of ALL_FENCE_SEGMENTS) {
    if (seg.kind === 'airport') continue;
    for (let i = 0; i <= 40; i++) {
      const t = i / 40;
      const x = seg.x1 + (seg.x2 - seg.x1) * t;
      const z = seg.z1 + (seg.z2 - seg.z1) * t;
      assert.equal(isOnRoad(x, z), false, `${seg.kind} fence at (${x.toFixed(1)}, ${z.toFixed(1)}) should not cross road`);
    }
  }

  // Every Expressway Jersey median barrier collides solidly
  assert.ok(EXPRESSWAY_MEDIANS.length > 20);
  for (const m of EXPRESSWAY_MEDIANS) {
    assert.equal(resolveCircleBuildings(m.x, m.z, 0.4).hit, true, `median at (${m.x}, ${m.z}) must collide`);
  }

  // Street lamps, traffic light corner posts, and railway OHE masts collide solidly
  for (const [lx, lz] of STREET_LAMP_SPOTS) {
    assert.equal(resolveCircleBuildings(lx, lz, 0.3).hit, true);
  }
  for (const inter of INTERSECTIONS) {
    assert.equal(resolveCircleBuildings(inter.x + 8.2, inter.z + 8.2, 0.3).hit, true);
  }
  assert.equal(resolveCircleBuildings(-288, RAILWAY_Z + 3.9, 0.3).hit, true);

  // Every Quick Travel destination spawns unobstructed (not inside a building, median, or pillar)
  for (const dest of WORLD_DISTRICTS) {
    assert.equal(resolveCircleBuildings(dest.x, dest.z, 0.45).hit, false, `district ${dest.id} spawn should be unobstructed`);
  }
});

import {
  BRIDGE_HALF_WIDTH,
  BRIDGE_PIER_TS,
  BRIDGE_X_COORDS,
  DIGHA_AIIMS_BENT_ZS,
  DIGHA_AIIMS_ELEVATED_RAMP_N_START_Z,
  DIGHA_AIIMS_ELEVATED_RAMP_S_END_Z,
  DIGHA_AIIMS_ELEVATED_X,
  DIGHA_AIIMS_ELEVATED_Y,
  DIGHA_AIIMS_ELEVATED_Z_MAX,
  DIGHA_AIIMS_ELEVATED_Z_MIN,
  EXPRESSWAY_TUNNEL_EAST_END_X,
  EXPRESSWAY_TUNNEL_EAST_PORTAL_X,
  EXPRESSWAY_TUNNEL_HALF_W,
  EXPRESSWAY_TUNNEL_NORTH_Z,
  EXPRESSWAY_TUNNEL_SOUTH_PORTAL_X,
  EXPRESSWAY_TUNNEL_SOUTH_Z,
  EXPRESSWAY_TUNNEL_WEST_END_X,
  EXPRESSWAY_TUNNEL_WEST_PORTAL_X,
  GANDHI_MAIDAN_POS,
  getBridgeDeckY,
  getElevatedRoadY,
  groundHeightAt,
  isInsideTunnel,
  JAGDEO_PATH_POS,
  JP_GANGA_ROAD_SPLINES,
  MARKET_PED_LOOPS,
  MARKET_STALLS,
  OUTER_BYPASS_XS,
} from './cityLayout';
import { MARKET_CHARACTERS } from './characters';
import {
  findNearestInteractiveMarketStall,
  MARKET_ITEM_EFFECTS,
  resolveCircleAircraftCollision,
  resolveCircleShipCollision,
} from './worldSystems';

test('Bridge piers/pylons, connected underground tunnels, ship clearance, bridge roads, and market vendors/rush', () => {
  // 1. Bridge deck height matches groundHeightAt continuously & pylon towers sit outside road lanes with solid collision
  const midZ = (OCEAN_START_Z + RIVER_END_Z) * 0.5;
  for (const bx of BRIDGE_X_COORDS) {
    assert.equal(groundHeightAt(bx, midZ), getBridgeDeckY(midZ));
    assert.equal(resolveCircleBuildings(bx, midZ, 1.0).hit, false, `bridge ${bx} center lane must stay open`);
    assert.equal(resolveCircleBuildings(bx - (BRIDGE_HALF_WIDTH + 0.1), midZ, 0.4).hit, true, `bridge ${bx} west pylon collides`);
    assert.equal(resolveCircleBuildings(bx + (BRIDGE_HALF_WIDTH + 0.1), midZ, 0.4).hit, true, `bridge ${bx} east pylon collides`);
    // North & south bridge entrance roads connect seamlessly
    assert.equal(isOnRoad(bx, 78), true, `bridge ${bx} north approach road connected`);
    assert.equal(isOnRoad(bx, 88), true, `bridge ${bx} boardwalk approach road connected`);
    assert.equal(isOnRoad(bx, RIVER_END_Z + 8), true, `bridge ${bx} south approach road connected`);
  }

  // 1b. Every river ship clears ALL bridge piers horizontally and ALL bridge deck soffits vertically
  const boats = createRiverBoats(OCEAN_START_Z, RIVER_END_Z);
  const bridgeSpan = RIVER_END_Z - OCEAN_START_Z;
  const pierZs = [
    ...BRIDGE_PIER_TS.map((pt) => OCEAN_START_Z + pt * bridgeSpan),
    midZ,
  ];
  for (const boat of boats) {
    const deckSoffitY = getBridgeDeckY(boat.z) - 0.58;
    const boatTopWorldY = -0.55 + 3.12 + 0.16;
    assert.ok(
      deckSoffitY - boatTopWorldY >= 1.2,
      `ship ${boat.id} at z=${boat.z} needs >=1.2m vertical clearance (got ${(deckSoffitY - boatTopWorldY).toFixed(2)}m)`,
    );
    for (const pz of pierZs) {
      assert.ok(
        Math.abs(boat.z - pz) >= 6.5,
        `ship ${boat.id} at z=${boat.z} overlaps bridge pier at z=${pz}`,
      );
    }
  }

  // 1c. No palm tree blocks any bridge entrance corridor
  for (const [px, pz] of PALM_TREE_SPOTS) {
    for (const bx of BRIDGE_X_COORDS) {
      if (pz >= 62 && pz <= 206) {
        assert.ok(
          Math.abs(px - bx) >= 11,
          `palm at (${px}, ${pz}) blocks bridge ${bx} entrance`,
        );
      }
    }
  }

  // 2. Connected West <-> North <-> East Underground Expressway Tunnel is open end-to-end & walled on outer/inner sides
  assert.equal(resolveCircleBuildings(EXPRESSWAY_TUNNEL_WEST_PORTAL_X - 40, EXPRESSWAY_Z - 5.2, 1.0).hit, false);
  assert.equal(resolveCircleBuildings(EXPRESSWAY_TUNNEL_EAST_PORTAL_X + 40, EXPRESSWAY_Z + 5.2, 1.0).hit, false);
  assert.equal(resolveCircleBuildings(EXPRESSWAY_TUNNEL_WEST_END_X, EXPRESSWAY_Z, 1.0).hit, false, 'west tunnel bend open');
  assert.equal(resolveCircleBuildings(EXPRESSWAY_TUNNEL_WEST_END_X, -228, 1.0).hit, false, 'west shaft open');
  assert.equal(resolveCircleBuildings(0, EXPRESSWAY_TUNNEL_NORTH_Z, 1.0).hit, false, 'north trans-mountain tunnel open');
  assert.equal(resolveCircleBuildings(EXPRESSWAY_TUNNEL_EAST_END_X, -228, 1.0).hit, false, 'east shaft open');
  assert.equal(resolveCircleBuildings(EXPRESSWAY_TUNNEL_EAST_END_X, EXPRESSWAY_Z, 1.0).hit, false, 'east tunnel bend open');
  assert.equal(resolveCircleBuildings(EXPRESSWAY_TUNNEL_WEST_PORTAL_X - 40, EXPRESSWAY_Z + EXPRESSWAY_TUNNEL_HALF_W, 0.5).hit, true);
  assert.equal(resolveCircleBuildings(0, EXPRESSWAY_TUNNEL_NORTH_Z - EXPRESSWAY_TUNNEL_HALF_W, 0.5).hit, true);
  assert.equal(resolveCircleBuildings(EXPRESSWAY_TUNNEL_WEST_END_X - EXPRESSWAY_TUNNEL_HALF_W, -228, 0.5).hit, true);
  assert.equal(isOnRoad(EXPRESSWAY_TUNNEL_WEST_END_X, -228), true);
  assert.equal(isOnRoad(0, EXPRESSWAY_TUNNEL_NORTH_Z), true);
  assert.equal(isOnRoad(EXPRESSWAY_TUNNEL_EAST_END_X, -228), true);

  // 2b. Zero Jersey medians inside tunnel mouths (|x| < 252)
  for (const m of EXPRESSWAY_MEDIANS) {
    assert.ok(Math.abs(m.x) < 252, `median at x=${m.x} encroaches on tunnel mouth`);
  }

  // 2c. Continuous r=1.6 car path trace through EVERY tunnel leg:
  // West Entry -> West Bend -> North Tunnel -> East T-Junction -> Under Ganga River -> South Bank Portal (OUTSIDE Airport fence!)
  // -> South Bank Road -> East Cargo Gate -> East Service Road -> Main Apron
  const traceSegment = (x0: number, z0: number, x1: number, z1: number, label: string, checkDry = false) => {
    const steps = Math.max(8, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 4));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const px = x0 + (x1 - x0) * t;
      const pz = z0 + (z1 - z0) * t;
      const res = resolveCircleBuildings(px, pz, 1.6);
      assert.equal(res.hit, false, `${label} blocked at (${px.toFixed(1)}, ${pz.toFixed(1)})`);
      assert.equal(isOnRoad(px, pz), true, `${label} not marked on-road at (${px.toFixed(1)}, ${pz.toFixed(1)})`);
      if (checkDry) {
        assert.equal(groundHeightAt(px, pz), 0.0, `${label} under-river road should stay dry (y=0) at z=${pz.toFixed(1)}`);
      }
    }
  };
  traceSegment(EXPRESSWAY_TUNNEL_WEST_PORTAL_X + 10, EXPRESSWAY_Z - 4.5, EXPRESSWAY_TUNNEL_WEST_END_X, EXPRESSWAY_Z - 4.5, 'west_entry');
  traceSegment(EXPRESSWAY_TUNNEL_WEST_END_X, EXPRESSWAY_Z, EXPRESSWAY_TUNNEL_WEST_END_X, EXPRESSWAY_TUNNEL_NORTH_Z, 'west_shaft');
  traceSegment(EXPRESSWAY_TUNNEL_WEST_END_X, EXPRESSWAY_TUNNEL_NORTH_Z, EXPRESSWAY_TUNNEL_EAST_END_X, EXPRESSWAY_TUNNEL_NORTH_Z, 'north_connector');
  traceSegment(EXPRESSWAY_TUNNEL_EAST_END_X, EXPRESSWAY_TUNNEL_NORTH_Z, EXPRESSWAY_TUNNEL_EAST_END_X, EXPRESSWAY_Z, 'east_north_shaft');
  traceSegment(EXPRESSWAY_TUNNEL_EAST_PORTAL_X - 10, EXPRESSWAY_Z + 4.5, EXPRESSWAY_TUNNEL_EAST_END_X, EXPRESSWAY_Z + 4.5, 'east_entry');
  traceSegment(EXPRESSWAY_TUNNEL_EAST_END_X, EXPRESSWAY_Z, EXPRESSWAY_TUNNEL_EAST_END_X, EXPRESSWAY_TUNNEL_SOUTH_Z, 'east_sub_river_shaft', true);
  traceSegment(EXPRESSWAY_TUNNEL_EAST_END_X, EXPRESSWAY_TUNNEL_SOUTH_Z, EXPRESSWAY_TUNNEL_SOUTH_PORTAL_X, EXPRESSWAY_TUNNEL_SOUTH_Z, 'south_bank_portal_tunnel');
  traceSegment(EXPRESSWAY_TUNNEL_SOUTH_PORTAL_X, EXPRESSWAY_TUNNEL_SOUTH_Z, -168, EXPRESSWAY_TUNNEL_SOUTH_Z, 'south_bank_airport_road');
  // Enter Airport cleanly via East Cargo Gate -> Expanded Main Apron
  traceSegment(168, EXPRESSWAY_TUNNEL_SOUTH_Z, 168, 248, 'east_cargo_gate_entry');
  traceSegment(168, 250, 25, 250, 'expanded_airport_apron_road');
  // Verify South Bank Tunnel Portal sits strictly OUTSIDE (north of) the Airport fence
  assert.ok(EXPRESSWAY_TUNNEL_SOUTH_Z + EXPRESSWAY_TUNNEL_HALF_W < AIRPORT_FENCE_NORTH_Z);

  // Verify isInsideTunnel suppresses rain across all 6 tunnel legs while leaving open roads wet
  assert.equal(isInsideTunnel(-320, EXPRESSWAY_Z), true, 'west entry tunnel');
  assert.equal(isInsideTunnel(320, EXPRESSWAY_Z), true, 'east entry tunnel');
  assert.equal(isInsideTunnel(EXPRESSWAY_TUNNEL_WEST_END_X, -220), true, 'west shaft');
  assert.equal(isInsideTunnel(0, EXPRESSWAY_TUNNEL_NORTH_Z), true, 'north mountain tunnel');
  assert.equal(isInsideTunnel(EXPRESSWAY_TUNNEL_EAST_END_X, 130), true, 'east sub-river shaft');
  assert.equal(isInsideTunnel(320, EXPRESSWAY_TUNNEL_SOUTH_Z), true, 'south bank tunnel');
  assert.equal(isInsideTunnel(0, EXPRESSWAY_Z), false, 'open NH-31');
  assert.equal(isInsideTunnel(210, EXPRESSWAY_TUNNEL_SOUTH_Z), false, 'south bank outside portal');
  assert.equal(isInsideTunnel(-102, 268), false, 'airport apron');
  assert.equal(isInsideTunnel(0, 0), false, 'downtown');

  // Relocated windsock mast collides at (192, 344) and leaves parallel taxiway clear
  assert.equal(resolveCircleBuildings(192, 344, 0.4).hit, true, 'windsock mast at (192, 344) should collide');
  assert.equal(resolveCircleBuildings(192, AIRPORT_TAXIWAY_Z, 1.5).hit, false, 'parallel taxiway must be clear');

  // Bridge edge margin keeps tires on deck near edges
  assert.equal(groundHeightAt(-24 + BRIDGE_HALF_WIDTH - 0.5, midZ), getBridgeDeckY(midZ));

  // 3. Patna Bazaar has 12 stalls covering 12 distinct item categories, all road-clear and interactive
  assert.equal(MARKET_STALLS.length, 12);
  const goodsSet = new Set(MARKET_STALLS.map((s) => s.goods));
  assert.equal(goodsSet.size, 12, 'every market stall should offer a distinct item category');
  for (const s of MARKET_STALLS) {
    assert.equal(isOnRoad(s.x, s.z), false, `stall ${s.id} should not sit on road`);
    assert.equal(resolveCircleBuildings(s.x, s.z, 0.4).hit, true, `stall ${s.id} should collide solidly`);
    assert.ok(MARKET_ITEM_EFFECTS[s.goods].itemLabel.length > 0);
  }
  assert.equal(findNearestInteractiveMarketStall(MARKET_STALLS, -188, -33.2, 4.0)?.id, 'st_chai');
  assert.equal(findNearestInteractiveMarketStall(MARKET_STALLS, -172, -13.8, 4.0)?.id, 'st_books');

  // 4. Market rush population & bazaar traffic loops are populated & valid
  assert.equal(MARKET_CHARACTERS.length, 12);
  const mIds = new Set(MARKET_CHARACTERS.map((c) => c.id));
  assert.equal(mIds.size, 12);
  assert.ok(MARKET_CHARACTERS.some((c) => c.gender === 'female') && MARKET_CHARACTERS.some((c) => c.gender === 'male'));
  assert.ok(MARKET_PED_LOOPS.length >= 4);
  assert.ok(JP_GANGA_ROAD_SPLINES.length >= 14, 'should include both elevated road express loops');

  // 5. Patna Google-Maps-inspired network: 4-way intersection roundabouts, NH-922/JP Ganga Path extensions, bypasses, Digha-AIIMS Elevated ramps & columns
  assert.deepEqual(GANDHI_MAIDAN_POS, { x: 144, z: -72 });
  assert.deepEqual(JAGDEO_PATH_POS, { x: -240, z: -72 });
  for (const center of [GANDHI_MAIDAN_POS, JAGDEO_PATH_POS]) {
    assert.equal(resolveCircleBuildings(center.x, center.z, 0.5).hit, true, 'roundabout central monument collides');
    // All 4 cardinal arms feed straight into the roundabout outer edge
    for (const [dx, dz] of [[0, -24], [0, 24], [-24, 0], [24, 0]]) {
      assert.equal(isOnRoad(center.x + dx, center.z + dz), true, '4-way arm feeds roundabout');
    }
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const rx = center.x + Math.cos(a) * 16.6;
      const rz = center.z + Math.sin(a) * 16.6;
      assert.equal(isOnRoad(rx, rz), true, 'roundabout ring road is drivable');
      assert.equal(resolveCircleBuildings(rx, rz, 1.4).hit, false, 'roundabout ring lane is clear');
    }
    // No AI road spline waypoint clips inside either roundabout's central island
    for (const spline of JP_GANGA_ROAD_SPLINES) {
      for (const wp of spline.points) {
        assert.ok(
          Math.hypot(wp.x - center.x, wp.z - center.z) >= 11.5,
          `spline ${spline.id} waypoint (${wp.x.toFixed(1)}, ${wp.z.toFixed(1)}) clips roundabout island`,
        );
      }
    }
  }
  for (const bx of OUTER_BYPASS_XS) {
    assert.equal(isOnRoad(bx, 0), true, 'outer bypass road is drivable');
    assert.equal(isOnRoad(bx, -72), true, 'NH-922 connects into outer bypass');
    assert.equal(isOnRoad(bx, 72), true, 'JP Ganga Path connects into outer bypass');
    assert.equal(resolveCircleBuildings(bx, 0, 1.4).hit, false, 'outer bypass clear of trees/boulders');
  }
  // Digha-AIIMS Elevated Road connected North/South ramps + dual-level pass-underneath heights
  const northMidZ = (DIGHA_AIIMS_ELEVATED_RAMP_N_START_Z + DIGHA_AIIMS_ELEVATED_Z_MIN) * 0.5;
  const southMidZ = (DIGHA_AIIMS_ELEVATED_Z_MAX + DIGHA_AIIMS_ELEVATED_RAMP_S_END_Z) * 0.5;
  assert.ok(Math.abs((getElevatedRoadY(DIGHA_AIIMS_ELEVATED_X, DIGHA_AIIMS_ELEVATED_RAMP_N_START_Z) ?? -1) - 0.015) < 0.05, 'north ramp lip flush with NH-31');
  assert.ok(Math.abs((getElevatedRoadY(DIGHA_AIIMS_ELEVATED_X, DIGHA_AIIMS_ELEVATED_RAMP_S_END_Z) ?? -1) - 0.015) < 0.05, 'south ramp lip flush with JP Ganga Path');
  assert.ok(Math.abs((getElevatedRoadY(DIGHA_AIIMS_ELEVATED_X, northMidZ) ?? -1) - (DIGHA_AIIMS_ELEVATED_Y + 0.015) * 0.5) < 0.05, 'north ramp rises linearly');
  assert.ok(Math.abs((getElevatedRoadY(DIGHA_AIIMS_ELEVATED_X, southMidZ) ?? -1) - (DIGHA_AIIMS_ELEVATED_Y + 0.015) * 0.5) < 0.05, 'south ramp descends linearly');
  assert.equal(getElevatedRoadY(DIGHA_AIIMS_ELEVATED_X, -24), DIGHA_AIIMS_ELEVATED_Y, 'flat viaduct deck elevation');
  assert.equal(groundHeightAt(DIGHA_AIIMS_ELEVATED_X, -24, 0), 0.0, 'ground lane passes underneath viaduct cleanly');
  assert.equal(groundHeightAt(DIGHA_AIIMS_ELEVATED_X, -24, DIGHA_AIIMS_ELEVATED_Y), DIGHA_AIIMS_ELEVATED_Y, 'elevated driver stays on viaduct deck');
  for (const bz of DIGHA_AIIMS_BENT_ZS) {
    assert.equal(resolveCircleBuildings(DIGHA_AIIMS_ELEVATED_X - 8.6, bz, 0.4).hit, true, 'elevated west pier collides');
    assert.equal(resolveCircleBuildings(DIGHA_AIIMS_ELEVATED_X + 8.6, bz, 0.4).hit, true, 'elevated east pier collides');
    assert.equal(resolveCircleBuildings(DIGHA_AIIMS_ELEVATED_X, bz, 1.5).hit, false, 'ground road under viaduct stays open');
  }
});

test('Airplane 2-box OBB collisions, touchdown oleo suspension, turbine spin, and river ship physics/collisions', () => {
  const jet = createAircraftState('test_jet_0', 368, 'parked_deboarding', 0);
  jet.x = 0;
  jet.y = 0.42;
  jet.z = 282;
  jet.yaw = -Math.PI / 2; // nose faces north (-Z), wings along X axis

  // Narrow fuselage hit + impact shake trigger
  const fuseHit = resolveCircleAircraftCollision(0.5, 274, 0.5, 1.0, [
    { id: jet.id, x: jet.x, y: jet.y, z: jet.z, yaw: jet.yaw, stateRef: jet },
  ]);
  assert.equal(fuseHit.hit, true);
  assert.equal(fuseHit.part, 'fuselage');
  assert.ok(jet.impactShake > 0);

  // Swept wingtip hit at x=+9m
  const wingHit = resolveCircleAircraftCollision(9.2, 282, 0.5, 1.0, [
    { id: jet.id, x: jet.x, y: jet.y, z: jet.z, yaw: jet.yaw, stateRef: jet },
  ]);
  assert.equal(wingHit.hit, true);
  assert.equal(wingHit.part, 'wing');

  // Empty corner beside nose/wing clears cleanly (proving tight 2-box OBB, not bloated circle)
  const cornerClear = resolveCircleAircraftCollision(9.0, 271, 0.5, 1.0, [
    { id: jet.id, x: jet.x, y: jet.y, z: jet.z, yaw: jet.yaw, stateRef: jet },
  ]);
  assert.equal(cornerClear.hit, false);

  // Airborne jet ignores ground-level collisions
  const airClear = resolveCircleAircraftCollision(0, 282, 0.5, 1.0, [
    { id: jet.id, x: 0, y: 40, z: 282, yaw: 0 },
  ]);
  assert.equal(airClear.hit, false);

  // Touchdown triggers oleo strut downward velocity impulse and advances turbine spin
  const lander = createAircraftState('test_jet_1', 368, 'approach', 6.98);
  lander.y = 1.2;
  const spinBefore = lander.turbineSpin;
  stepAircraftState(lander, 0.04, 368, -220, 220, 10.0);
  assert.equal(lander.phase, 'touchdown_rollout');
  assert.equal(lander.touchdownJustHappened, true);
  assert.ok(lander.suspensionVel < -1.0 && lander.suspensionY < 0, 'touchdown should compress landing gear oleo strut');
  assert.ok(lander.turbineSpin > spinBefore, 'turbines should keep spinning');

  // River ships: 2 passenger ferries + 1 cargo container ship
  const boats = createRiverBoats(OCEAN_START_Z, RIVER_END_Z);
  assert.equal(boats.filter((b) => b.kind === 'ferry').length, 2);
  assert.equal(boats.filter((b) => b.kind === 'cargo').length, 1);

  const propBefore = boats[0].propSpin;
  const radarBefore = boats[0].radarAngle;
  stepRiverBoats(boats, 0.25, 3.0);
  assert.ok(boats[0].propSpin > propBefore, 'propeller spins');
  assert.ok(boats[0].radarAngle > radarBefore, 'radar scanner spins');

  // Ship-to-ship separation pushes overlapping vessels apart & imparts roll impulse
  boats[0].x = 50;
  boats[1].x = 50;
  boats[0].z = 120;
  boats[1].z = 123;
  const z0Before = boats[0].z;
  const z1Before = boats[1].z;
  stepRiverBoats(boats, 0.1, 4.0);
  assert.ok(boats[0].z < z0Before && boats[1].z > z1Before, 'overlapping ships separate along Z');
  assert.ok(Math.abs(boats[0].rollImpulse) > 0 && Math.abs(boats[1].rollImpulse) > 0, 'separation imparts roll impulse');

  // Solid ship hull collision pushes actor out, rocks boat, and damps speed slightly
  const ship = boats[2];
  ship.speed = ship.baseSpeed;
  const rollImpBefore = ship.rollImpulse;
  const hullHit = resolveCircleShipCollision(ship.x, ship.z + ship.halfWidth - 0.2, 0.2, 1.5, boats, true);
  assert.equal(hullHit.hit, true);
  assert.equal(hullHit.boat?.id, ship.id);
  assert.ok(hullHit.z >= ship.z + ship.halfWidth + 1.49);
  assert.ok(ship.rollImpulse !== rollImpBefore, 'impact rocks ship');
  assert.ok(ship.speed < ship.baseSpeed, 'impact slows ship briefly');
  // Elevated bridge actors ignore ship hulls below
  assert.equal(resolveCircleShipCollision(ship.x, ship.z, 6.5, 1.5, boats, false).hit, false);
});



