export interface MarketStallDef {
  id: string;
  name: string;
  x: number;
  z: number;
  width: number;
  depth: number;
  facing: 'north' | 'south' | 'east' | 'west';
  canopyPrimary: number;
  canopySecondary: number;
  goods:
    | 'produce'
    | 'fruits'
    | 'spices'
    | 'textiles'
    | 'saree'
    | 'chai'
    | 'samosa'
    | 'sweets'
    | 'flowers'
    | 'pottery'
    | 'electronics'
    | 'books';
}

export interface MarketItemEffect {
  itemLabel: string;
  hp: number;
  armor: number;
  score: number;
  ammoRefillFraction: number;
  speedBoostSec: number;
  burstColor: number;
  summary: string;
}

export const MARKET_ITEM_EFFECTS: Record<MarketStallDef['goods'], MarketItemEffect> = {
  chai: { itemLabel: 'Kulhad Chai', hp: 25, armor: 0, score: 15, ammoRefillFraction: 0, speedBoostSec: 0, burstColor: 0xfde047, summary: '+25 HP' },
  samosa: { itemLabel: 'Hot Samosa Plate', hp: 35, armor: 5, score: 20, ammoRefillFraction: 0, speedBoostSec: 0, burstColor: 0xf59e0b, summary: '+35 HP · +5 ARM' },
  sweets: { itemLabel: 'Mithai Box', hp: 30, armor: 0, score: 35, ammoRefillFraction: 0, speedBoostSec: 4, burstColor: 0xfb923c, summary: '+30 HP · +$35' },
  fruits: { itemLabel: 'Fresh Mangoes', hp: 20, armor: 0, score: 20, ammoRefillFraction: 0, speedBoostSec: 12, burstColor: 0xfacc15, summary: '+20 HP · Speed' },
  produce: { itemLabel: 'Sabzi Basket', hp: 22, armor: 0, score: 25, ammoRefillFraction: 0, speedBoostSec: 0, burstColor: 0x4ade80, summary: '+22 HP · +$25' },
  spices: { itemLabel: 'Masala Pack', hp: 12, armor: 0, score: 55, ammoRefillFraction: 0, speedBoostSec: 6, burstColor: 0xef4444, summary: '+$55 · Speed' },
  textiles: { itemLabel: 'Silk Shawl', hp: 0, armor: 22, score: 30, ammoRefillFraction: 0, speedBoostSec: 0, burstColor: 0xc084fc, summary: '+22 ARM · +$30' },
  saree: { itemLabel: 'Apparel Pack', hp: 0, armor: 28, score: 25, ammoRefillFraction: 0, speedBoostSec: 0, burstColor: 0xf472b6, summary: '+28 ARM' },
  flowers: { itemLabel: 'Marigold Garland', hp: 15, armor: 0, score: 45, ammoRefillFraction: 0, speedBoostSec: 0, burstColor: 0xfbbf24, summary: '+15 HP · +$45' },
  pottery: { itemLabel: 'Clay Matka & Diya', hp: 10, armor: 18, score: 35, ammoRefillFraction: 0, speedBoostSec: 0, burstColor: 0xd97706, summary: '+18 ARM · +$35' },
  electronics: { itemLabel: 'Gear & Ammo Kit', hp: 0, armor: 10, score: 0, ammoRefillFraction: 0.6, speedBoostSec: 0, burstColor: 0x38bdf8, summary: '+Ammo · +10 ARM' },
  books: { itemLabel: 'Bazaar Journal', hp: 5, armor: 10, score: 80, ammoRefillFraction: 0, speedBoostSec: 0, burstColor: 0x60a5fa, summary: '+$80 · +10 ARM' },
};

export interface TrainState {
  x: number;
  z: number;
  speed: number; // m/s (+X eastbound)
  phase: 'cruise' | 'braking' | 'stopped' | 'accelerating';
  stopTimer: number;
  stationVisited: boolean;
  headlightIntensity: number;
  crossingAlert: boolean;
  hornTriggered: boolean;
}

export type AircraftPhase =
  | 'taxi'
  | 'takeoff_roll'
  | 'climb'
  | 'cruise_orbit'
  | 'approach'
  | 'touchdown_rollout'
  | 'taxi_to_parking'
  | 'parked_deboarding';

export interface AircraftParkingBay {
  id: string;
  label: string;
  x: number;
  z: number;
  doorX: number;
  doorZ: number;
  terminalDoorX: number;
  terminalDoorZ: number;
  exitTaxiX: number;
}

export interface AircraftState {
  id: string;
  x: number;
  y: number;
  z: number;
  yaw: number; // radians; 0 = facing +X eastbound runway, -PI/2 = nose facing North (-Z) terminal
  pitch: number; // radians; positive = nose up
  roll: number; // radians; banking angle
  speed: number; // m/s
  phase: AircraftPhase;
  phaseTime: number;
  gearDown: boolean;
  strobeOn: boolean;
  touchdownJustHappened: boolean;
  bayId: string;
  parkingX: number;
  parkingZ: number;
  taxiwayZ: number;
  exitTaxiX: number;
  passengersDeboarding: boolean;
  doorOpen: boolean;
  /** 0..1 progress across the parked turnaround (0..0.55 deboarding, 0.55..1.0 boarding). */
  deboardProgress: number;
  /** Captures rollout finish X so taxi_to_parking glides smoothly with zero teleport jump. */
  turnoffStartX: number;
  /** Accumulated turbofan blade rotation angle (radians). */
  turbineSpin: number;
  /** Smoothly interpolated landing-gear suspension squat / bump offset (meters). */
  suspensionY: number;
  suspensionVel: number;
  /** Door slide/open interpolation 0..1 for smooth animated cabin door. */
  doorAnim: number;
  /** Subtle wing flex factor driven by lift & touchdown G-load. */
  wingFlex: number;
  /** Brief shudder/shake magnitude on wheel/vehicle impact. */
  impactShake: number;
}

export type ShipKind = 'ferry' | 'cargo';

export interface RiverBoatState {
  id: string;
  kind: ShipKind;
  x: number;
  z: number;
  dir: 1 | -1; // +1 eastbound, -1 westbound
  speed: number;
  baseSpeed: number;
  halfLength: number;
  halfWidth: number;
  bobPhase: number;
  bobY: number;
  bobVel: number;
  pitch: number;
  roll: number;
  rollImpulse: number;
  rollVel: number;
  pitchVel: number;
  propSpin: number;
  radarAngle: number;
  minX: number;
  maxX: number;
}

export interface AircraftCollisionResult {
  hit: boolean;
  x: number;
  z: number;
  nx: number;
  nz: number;
  jetId: string | null;
  part: 'fuselage' | 'wing' | 'none';
}

export interface ShipCollisionResult {
  hit: boolean;
  x: number;
  z: number;
  nx: number;
  nz: number;
  boat: RiverBoatState | null;
}

function lerpAngle(current: number, target: number, alpha: number): number {
  let diff = target - current;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * Math.max(0, Math.min(1, alpha));
}

export const TRAIN_LENGTH = 56;
export const TRAIN_HALF_LENGTH = TRAIN_LENGTH * 0.5;
export const TRAIN_HALF_WIDTH = 2.05;
export const TRAIN_MAX_SPEED = 30;
export const TRAIN_STOP_DURATION = 5.5;
export const TRAIN_MIN_X = -356;
export const TRAIN_MAX_X = 356;
export const AIRCRAFT_PARKED_DURATION = 16.0;

export function createTrainState(z: number, startX = -155): TrainState {
  return {
    x: startX,
    z,
    speed: TRAIN_MAX_SPEED,
    phase: 'cruise',
    stopTimer: 0,
    stationVisited: false,
    headlightIntensity: 1,
    crossingAlert: false,
    hornTriggered: false,
  };
}

export function stepTrainState(
  state: TrainState,
  dt: number,
  stationX: number,
  crossingXs: readonly number[],
): void {
  state.hornTriggered = false;

  if (state.phase === 'cruise') {
    const targetSpeed = TRAIN_MAX_SPEED;
    state.speed += Math.min(targetSpeed - state.speed, 9 * dt);
    const distToStation = stationX - state.x;
    if (!state.stationVisited && distToStation > 0 && distToStation <= 82) {
      state.phase = 'braking';
      state.hornTriggered = true;
    }
  } else if (state.phase === 'braking') {
    const distToStation = Math.max(0.1, stationX - state.x);
    const desiredSpeed = Math.sqrt(Math.max(0, 2 * 5.6 * distToStation));
    state.speed = Math.min(state.speed, Math.max(0, desiredSpeed));
    if (distToStation <= 1.1 || state.speed <= 0.35) {
      state.x = stationX;
      state.speed = 0;
      state.phase = 'stopped';
      state.stopTimer = TRAIN_STOP_DURATION;
      state.stationVisited = true;
    }
  } else if (state.phase === 'stopped') {
    state.speed = 0;
    state.stopTimer -= dt;
    if (state.stopTimer <= 0) {
      state.phase = 'accelerating';
      state.hornTriggered = true;
    }
  } else if (state.phase === 'accelerating') {
    state.speed = Math.min(TRAIN_MAX_SPEED, state.speed + 7.5 * dt);
    if (state.speed >= TRAIN_MAX_SPEED - 0.1) {
      state.phase = 'cruise';
    }
  }

  state.x += state.speed * dt;

  if (state.x > TRAIN_MAX_X) {
    state.x = TRAIN_MIN_X;
    state.phase = 'cruise';
    state.speed = TRAIN_MAX_SPEED;
    state.stationVisited = false;
  }

  state.crossingAlert = crossingXs.some((cx) => Math.abs(state.x - cx) < TRAIN_HALF_LENGTH + 44);
  state.headlightIntensity = state.phase === 'stopped' ? 0.65 : 1.0;
}

export function computeCrossingGateClosure(trainX: number, crossingX: number): number {
  const dist = Math.abs(trainX - crossingX) - TRAIN_HALF_LENGTH;
  const fullCloseDist = 26;
  const beginCloseDist = 56;
  if (dist <= fullCloseDist) return 1;
  if (dist >= beginCloseDist) return 0;
  return 1 - (dist - fullCloseDist) / (beginCloseDist - fullCloseDist);
}

export function createAircraftState(
  id: string,
  runwayZ: number,
  phase: AircraftPhase = 'taxi',
  phaseTime = 0,
  bay?: AircraftParkingBay,
  taxiwayZ = runwayZ - 46,
): AircraftState {
  const parkingX = bay?.x ?? -138;
  const parkingZ = bay?.z ?? runwayZ - 86;
  const exitTaxiX = bay?.exitTaxiX ?? 214;
  const state: AircraftState = {
    id,
    x: -175,
    y: 0.45,
    z: runwayZ,
    yaw: 0,
    pitch: 0,
    roll: 0,
    speed: 0,
    phase,
    phaseTime,
    gearDown: true,
    strobeOn: true,
    touchdownJustHappened: false,
    bayId: bay?.id ?? 'default',
    parkingX,
    parkingZ,
    taxiwayZ,
    exitTaxiX,
    passengersDeboarding: false,
    doorOpen: false,
    deboardProgress: 0,
    turnoffStartX: exitTaxiX,
    turbineSpin: 0,
    suspensionY: 0,
    suspensionVel: 0,
    doorAnim: phase === 'parked_deboarding' ? 1 : 0,
    wingFlex: 0,
    impactShake: 0,
  };
  if (phase === 'parked_deboarding') {
    state.x = parkingX;
    state.z = parkingZ;
    state.y = 0.42;
    state.yaw = -Math.PI / 2;
    state.speed = 0;
    state.gearDown = true;
    state.doorOpen = true;
    state.passengersDeboarding = true;
    state.deboardProgress = Math.min(1, phaseTime / AIRCRAFT_PARKED_DURATION);
  } else if (phase === 'taxi_to_parking') {
    state.x = exitTaxiX;
    state.z = runwayZ;
    state.y = 0.42;
    state.yaw = -Math.PI / 2;
    state.speed = 9;
    state.turnoffStartX = exitTaxiX;
  } else if (phase === 'approach') {
    state.x = -360;
    state.y = 42;
    state.z = runwayZ;
    state.yaw = 0;
    state.speed = 50;
    state.gearDown = true;
  } else if (phase === 'cruise_orbit') {
    state.x = 60;
    state.y = 74;
    state.z = runwayZ - 210;
    state.yaw = Math.PI;
    state.speed = 68;
    state.gearDown = false;
  }
  return state;
}

export function stepAircraftState(
  state: AircraftState,
  dt: number,
  runwayZ: number,
  runwayMinX: number,
  runwayMaxX: number,
  clockSec: number,
): void {
  state.touchdownJustHappened = false;
  state.phaseTime += dt;
  state.strobeOn = Math.floor(clockSec * 2.4 + state.id.length) % 2 === 0;

  const departureEntryX = runwayMinX + 44;
  const takeoffEndX = runwayMaxX - 62;

  switch (state.phase) {
    case 'parked_deboarding': {
      state.x = state.parkingX;
      state.z = state.parkingZ;
      state.y = 0.42;
      state.yaw = -Math.PI / 2;
      state.pitch = 0;
      state.roll = 0;
      state.speed = 0;
      state.gearDown = true;
      state.doorOpen = true;
      state.passengersDeboarding = true;
      state.deboardProgress = Math.min(1, state.phaseTime / AIRCRAFT_PARKED_DURATION);
      state.turbineSpin += dt * 1.4; // slow windmilling APU idle
      state.doorAnim += (1 - state.doorAnim) * Math.min(1, dt * 4.5);
      state.wingFlex += (0 - state.wingFlex) * Math.min(1, dt * 5);
      if (state.phaseTime >= AIRCRAFT_PARKED_DURATION) {
        state.phase = 'taxi';
        state.phaseTime = 0;
        state.doorOpen = false;
        state.passengersDeboarding = false;
        state.deboardProgress = 0;
      }
      break;
    }
    case 'taxi': {
      // Smooth pushback from Parking Bay -> Parallel Taxiway -> West Runway Threshold -> Align East
      const totalDur = 14.0;
      const t = Math.min(1, state.phaseTime / totalDur);
      state.doorOpen = false;
      state.passengersDeboarding = false;
      state.gearDown = true;
      state.y = 0.42;
      state.pitch = 0;
      state.roll = 0;
      let targetYaw = state.yaw;

      if (t < 0.25) {
        const u = t / 0.25;
        state.x = state.parkingX;
        state.z = state.parkingZ + (state.taxiwayZ - state.parkingZ) * u;
        targetYaw = -Math.PI / 2;
        state.speed = 4.5;
      } else if (t < 0.65) {
        const u = (t - 0.25) / 0.4;
        state.x = state.parkingX + (departureEntryX - state.parkingX) * u;
        state.z = state.taxiwayZ;
        targetYaw = Math.PI; // facing West (-X)
        state.speed = 11.5;
      } else if (t < 0.88) {
        const u = (t - 0.65) / 0.23;
        state.x = departureEntryX;
        state.z = state.taxiwayZ + (runwayZ - state.taxiwayZ) * u;
        targetYaw = Math.PI / 2; // facing South (+Z)
        state.speed = 8.5;
      } else {
        const u = (t - 0.88) / 0.12;
        state.x = departureEntryX;
        state.z = runwayZ;
        targetYaw = (1 - u) * (Math.PI / 2);
        state.speed = 3.0;
      }
      state.yaw = lerpAngle(state.yaw, targetYaw, dt * 4.5);
      state.turbineSpin += dt * (4.5 + state.speed * 0.65);
      state.doorAnim += (0 - state.doorAnim) * Math.min(1, dt * 5.0);
      state.wingFlex += (0.01 * Math.sin(clockSec * 3.0) - state.wingFlex) * Math.min(1, dt * 4);

      if (state.phaseTime >= totalDur) {
        state.phase = 'takeoff_roll';
        state.phaseTime = 0;
        state.z = runwayZ;
        state.yaw = 0;
      }
      break;
    }
    case 'takeoff_roll': {
      state.doorOpen = false;
      state.passengersDeboarding = false;
      state.speed = Math.min(72, state.speed + 12.5 * dt);
      state.x += state.speed * dt;
      state.z = runwayZ;
      state.y = 0.42;
      state.yaw = 0;
      state.roll = 0;
      const progress = Math.max(0, (state.x - departureEntryX) / Math.max(1, takeoffEndX - departureEntryX));
      state.pitch = progress > 0.72 ? Math.min(0.2, (progress - 0.72) * 0.72) : 0;
      state.gearDown = true;
      state.turbineSpin += dt * (18 + state.speed * 0.45);
      state.doorAnim = 0;
      state.wingFlex += (progress * 0.08 - state.wingFlex) * Math.min(1, dt * 6);
      if (state.x >= takeoffEndX) {
        state.phase = 'climb';
        state.phaseTime = 0;
      }
      break;
    }
    case 'climb': {
      state.speed = 64;
      const t = Math.min(1, state.phaseTime / 6.0);
      state.x += Math.cos(state.yaw) * state.speed * dt;
      state.z += Math.sin(state.yaw) * state.speed * dt;
      state.y = 0.42 + t * 72;
      state.pitch = 0.22 * (1 - t * 0.65);
      state.roll = t > 0.45 ? -0.18 * ((t - 0.45) / 0.55) : 0;
      state.yaw = t > 0.45 ? -Math.PI * 0.35 * ((t - 0.45) / 0.55) : 0;
      state.gearDown = t < 0.38;
      state.turbineSpin += dt * 42;
      state.wingFlex += (0.09 - state.wingFlex) * Math.min(1, dt * 4);
      if (state.phaseTime >= 6.0) {
        state.phase = 'cruise_orbit';
        state.phaseTime = 0;
      }
      break;
    }
    case 'cruise_orbit': {
      const orbitDur = 22.0;
      const u = Math.min(1, state.phaseTime / orbitDur);
      const angle = u * Math.PI * 2;
      const cx = 10;
      const cz = runwayZ - 210;
      const rx = 250;
      const rz = 165;
      const nextX = cx + Math.cos(angle) * rx;
      const nextZ = cz - Math.sin(angle) * rz;
      const dx = nextX - state.x;
      const dz = nextZ - state.z;
      if (Math.hypot(dx, dz) > 0.01) {
        state.yaw = Math.atan2(dz, dx);
      }
      state.x = nextX;
      state.z = nextZ;
      state.y = 72 + Math.sin(angle * 2) * 8;
      state.pitch = Math.cos(angle * 2) * 0.04;
      state.roll = -0.22;
      state.speed = 70;
      state.gearDown = false;
      state.turbineSpin += dt * 38;
      state.wingFlex += (0.065 - state.wingFlex) * Math.min(1, dt * 4);
      if (state.phaseTime >= orbitDur) {
        state.phase = 'approach';
        state.phaseTime = 0;
        state.x = runwayMinX - 180;
        state.y = 48;
        state.z = runwayZ;
        state.yaw = 0;
        state.roll = 0;
        state.gearDown = true;
      }
      break;
    }
    case 'approach': {
      const approachDur = 7.0;
      const t = Math.min(1, state.phaseTime / approachDur);
      const targetTouchX = runwayMinX + 68;
      const startX = runwayMinX - 180;
      state.x = startX + (targetTouchX - startX) * t;
      state.z = runwayZ;
      state.y = 48 * Math.pow(1 - t, 1.18) + 0.42;
      state.yaw = 0;
      state.roll = 0;
      state.pitch = t > 0.85 ? 0.06 : -0.1;
      state.speed = 54 - t * 10;
      state.gearDown = true;
      state.turbineSpin += dt * 24;
      state.wingFlex += (0.045 - state.wingFlex) * Math.min(1, dt * 4);
      if (t >= 1) {
        state.phase = 'touchdown_rollout';
        state.phaseTime = 0;
        state.y = 0.42;
        state.pitch = 0;
        state.touchdownJustHappened = true;
        // Landing-gear oleo strut squat impulse on touchdown
        state.suspensionVel = -2.4;
        state.wingFlex = -0.04;
      }
      break;
    }
    case 'touchdown_rollout': {
      state.speed = Math.max(8, state.speed - 9.0 * dt);
      state.x += state.speed * dt;
      state.z = runwayZ;
      state.y = 0.42;
      state.yaw = 0;
      state.pitch = -0.03 * Math.max(0, 1 - state.phaseTime * 1.4);
      state.roll = 0;
      state.gearDown = true;
      state.turbineSpin += dt * (10 + state.speed * 0.35);
      state.wingFlex += (0 - state.wingFlex) * Math.min(1, dt * 7);
      if (state.x >= state.exitTaxiX || state.x >= runwayMaxX - 38) {
        state.phase = 'taxi_to_parking';
        state.phaseTime = 0;
        state.turnoffStartX = state.x;
        state.speed = 11;
      }
      break;
    }
    case 'taxi_to_parking': {
      // Glide cleanly off runway -> parallel taxiway -> assigned parking stand facing north terminal!
      const totalDur = 14.0;
      const t = Math.min(1, state.phaseTime / totalDur);
      state.y = 0.42;
      state.pitch = 0;
      state.roll = 0;
      state.gearDown = true;
      state.doorOpen = false;
      state.passengersDeboarding = false;

      let targetYaw = state.yaw;
      if (t < 0.25) {
        const u = t / 0.25;
        state.x = state.turnoffStartX;
        state.z = runwayZ + (state.taxiwayZ - runwayZ) * u;
        targetYaw = -Math.PI / 2; // North (-Z)
        state.speed = 10;
      } else if (t < 0.72) {
        const u = (t - 0.25) / 0.47;
        state.x = state.turnoffStartX + (state.parkingX - state.turnoffStartX) * u;
        state.z = state.taxiwayZ;
        targetYaw = state.parkingX <= state.turnoffStartX ? Math.PI : 0;
        state.speed = 12;
      } else {
        const u = (t - 0.72) / 0.28;
        state.x = state.parkingX;
        state.z = state.taxiwayZ + (state.parkingZ - state.taxiwayZ) * u;
        targetYaw = -Math.PI / 2; // nose faces North terminal!
        state.speed = (1 - u) * 7.5;
      }
      state.yaw = lerpAngle(state.yaw, targetYaw, dt * 4.2);
      state.turbineSpin += dt * (4.0 + state.speed * 0.55);
      state.doorAnim += (0 - state.doorAnim) * Math.min(1, dt * 5.0);

      if (state.phaseTime >= totalDur) {
        state.x = state.parkingX;
        state.z = state.parkingZ;
        state.yaw = -Math.PI / 2;
        state.speed = 0;
        state.phase = 'parked_deboarding';
        state.phaseTime = 0;
        state.doorOpen = true;
        state.passengersDeboarding = true;
        state.deboardProgress = 0;
      }
      break;
    }
  }

  // Spring-damper landing gear oleo suspension & impact shudder recovery
  const springK = 36;
  const springC = 7.5;
  const suspAcc = -springK * state.suspensionY - springC * state.suspensionVel;
  state.suspensionVel += suspAcc * dt;
  state.suspensionY = Math.max(-0.42, Math.min(0.28, state.suspensionY + state.suspensionVel * dt));
  state.impactShake = Math.max(0, state.impactShake - dt * 2.8);
}

/**
 * Tests a moving circle (player/car/bullet) against both fuselage AND swept wing
 * oriented bounding boxes for every aircraft at matching elevation.
 */
export function resolveCircleAircraftCollision(
  px: number,
  pz: number,
  py: number,
  radius: number,
  aircraftList: ReadonlyArray<{
    id: string;
    x: number;
    y: number;
    z: number;
    yaw: number;
    stateRef?: AircraftState;
  }>,
): AircraftCollisionResult {
  let outX = px;
  let outZ = pz;
  let hit = false;
  let nx = 0;
  let nz = 0;
  let jetId: string | null = null;
  let part: 'fuselage' | 'wing' | 'none' = 'none';

  const testLocalObb = (
    jetX: number,
    jetZ: number,
    yaw: number,
    minLX: number,
    maxLX: number,
    minLZ: number,
    maxLZ: number,
    tag: 'fuselage' | 'wing',
    id: string,
    stateRef?: AircraftState,
  ) => {
    const c = Math.cos(yaw);
    const s = Math.sin(yaw);
    // world = jet + R(yaw) * local  =>  local = R(-yaw) * (world - jet)
    // Match Three.js rotation.y = -yaw => local +X maps to (+cos(yaw), +sin(yaw))
    const dx = outX - jetX;
    const dz = outZ - jetZ;
    const lx = dx * c + dz * s;
    const lz = -dx * s + dz * c;

    const clampedX = Math.max(minLX, Math.min(maxLX, lx));
    const clampedZ = Math.max(minLZ, Math.min(maxLZ, lz));
    const diffX = lx - clampedX;
    const diffZ = lz - clampedZ;
    const distSq = diffX * diffX + diffZ * diffZ;
    if (distSq >= radius * radius) return;

    let lnx = 0;
    let lnz = 0;
    let push = 0;
    if (distSq > 1e-6) {
      const dist = Math.sqrt(distSq);
      lnx = diffX / dist;
      lnz = diffZ / dist;
      push = radius - dist;
    } else {
      const dl = Math.abs(lx - minLX);
      const dr = Math.abs(maxLX - lx);
      const db = Math.abs(lz - minLZ);
      const dt = Math.abs(maxLZ - lz);
      const minD = Math.min(dl, dr, db, dt);
      if (minD === dl) {
        lnx = -1;
        push = dl + radius;
      } else if (minD === dr) {
        lnx = 1;
        push = dr + radius;
      } else if (minD === db) {
        lnz = -1;
        push = db + radius;
      } else {
        lnz = 1;
        push = dt + radius;
      }
    }
    const wnx = lnx * c - lnz * s;
    const wnz = lnx * s + lnz * c;
    outX += wnx * push;
    outZ += wnz * push;
    nx = wnx;
    nz = wnz;
    hit = true;
    jetId = id;
    part = tag;
    if (stateRef) {
      stateRef.impactShake = Math.min(1, stateRef.impactShake + 0.35);
    }
  };

  for (const jet of aircraftList) {
    if (Math.abs(py - jet.y) > 4.6) continue;
    // Narrow fuselage hull (allows walking right up beside cabin door & airstairs)
    testLocalObb(jet.x, jet.z, jet.yaw, -14.8, 12.6, -1.78, 1.78, 'fuselage', jet.id, jet.stateRef);
    // Swept wings & twin turbofan engine nacelles
    testLocalObb(jet.x, jet.z, jet.yaw, -3.4, 2.2, -11.6, 11.6, 'wing', jet.id, jet.stateRef);
  }

  return { hit, x: outX, z: outZ, nx, nz, jetId, part };
}

export function createRiverBoats(riverMinZ: number, riverMaxZ: number): RiverBoatState[] {
  const midZ = (riverMinZ + riverMaxZ) * 0.5;
  return [
    {
      id: 'ferry_alpha',
      kind: 'ferry',
      x: -140,
      z: midZ - 16,
      dir: 1,
      speed: 7.4,
      baseSpeed: 7.4,
      halfLength: 8.6,
      halfWidth: 2.35,
      bobPhase: 0.4,
      bobY: 0,
      bobVel: 0,
      pitch: 0,
      roll: 0,
      rollImpulse: 0,
      rollVel: 0,
      pitchVel: 0,
      propSpin: 0,
      radarAngle: 0,
      minX: -320,
      maxX: 320,
    },
    {
      id: 'ferry_beta',
      kind: 'ferry',
      x: 110,
      z: midZ + 11,
      dir: -1,
      speed: 6.2,
      baseSpeed: 6.2,
      halfLength: 8.6,
      halfWidth: 2.35,
      bobPhase: 2.1,
      bobY: 0,
      bobVel: 0,
      pitch: 0,
      roll: 0,
      rollImpulse: 0,
      rollVel: 0,
      pitchVel: 0,
      propSpin: 0,
      radarAngle: 1.4,
      minX: -320,
      maxX: 320,
    },
    {
      id: 'cargo_ganga',
      kind: 'cargo',
      x: 24,
      z: midZ + 21,
      dir: 1,
      speed: 4.5,
      baseSpeed: 4.5,
      halfLength: 10.6,
      halfWidth: 2.65,
      bobPhase: 4.3,
      bobY: 0,
      bobVel: 0,
      pitch: 0,
      roll: 0,
      rollImpulse: 0,
      rollVel: 0,
      pitchVel: 0,
      propSpin: 0,
      radarAngle: 2.8,
      minX: -320,
      maxX: 320,
    },
  ];
}

export function stepRiverBoats(boats: RiverBoatState[], dt: number, clockSec: number): void {
  // Couple wave buoyancy spring-damper physics + speed recovery + ship-to-ship separation
  for (const b of boats) {
    // Recover cruise speed smoothly after bumps
    b.speed += (b.baseSpeed - b.speed) * Math.min(1, dt * 1.4);
    b.x += b.dir * b.speed * dt;
    if (b.dir === 1 && b.x > b.maxX) b.x = b.minX;
    if (b.dir === -1 && b.x < b.minX) b.x = b.maxX;

    // Coupled ocean/river wave height & slope driving spring-damper heave, pitch & roll
    const wave = clockSec * 1.85 + b.bobPhase + b.x * 0.045;
    const targetBob = Math.sin(wave) * 0.14;
    const targetPitch = Math.cos(wave * 0.92) * 0.022;
    const targetRoll = Math.sin(wave * 1.28) * 0.036;

    const bobAcc = 18 * (targetBob - b.bobY) - 4.2 * b.bobVel;
    b.bobVel += bobAcc * dt;
    b.bobY = Math.max(-0.2, Math.min(0.2, b.bobY + b.bobVel * dt));

    const pitchAcc = 14 * (targetPitch - b.pitch) - 3.8 * b.pitchVel;
    b.pitchVel += pitchAcc * dt;
    b.pitch = Math.max(-0.14, Math.min(0.14, b.pitch + b.pitchVel * dt));

    const rollAcc = 16 * (targetRoll - b.roll) - 3.2 * b.rollVel + b.rollImpulse * 12;
    b.rollVel += rollAcc * dt;
    b.roll = Math.max(-0.22, Math.min(0.22, b.roll + b.rollVel * dt));
    b.rollImpulse *= Math.exp(-5.0 * dt);

    b.propSpin += dt * (4.0 + b.speed * 1.6);
    b.radarAngle += dt * 2.1;
  }

  // Ship-to-ship solid bow/hull separation (keeps overtaking vessels cleanly apart)
  for (let i = 0; i < boats.length; i++) {
    for (let j = i + 1; j < boats.length; j++) {
      const a = boats[i];
      const b = boats[j];
      const minZGap = a.halfWidth + b.halfWidth + 2.5;
      const minXGap = a.halfLength + b.halfLength + 3.0;
      const dz = b.z - a.z;
      const dx = b.x - a.x;
      if (Math.abs(dz) < minZGap && Math.abs(dx) < minXGap) {
        const pushZ = (minZGap - Math.abs(dz)) * 0.5 * (dz >= 0 ? 1 : -1);
        a.z -= pushZ * 0.15;
        b.z += pushZ * 0.15;
        a.rollImpulse += dz >= 0 ? -0.22 : 0.22;
        b.rollImpulse += dz >= 0 ? 0.22 : -0.22;
      }
    }
  }
}

/**
 * Resolves solid hull collisions between a moving circle (player/car/projectile)
 * and cruising river ships, applying a realistic rocking roll impulse to the struck vessel.
 */
export function resolveCircleShipCollision(
  px: number,
  pz: number,
  py: number,
  radius: number,
  boats: ReadonlyArray<RiverBoatState>,
  applyImpulse = true,
): ShipCollisionResult {
  if (py > 3.8 || py < -1.5) {
    return { hit: false, x: px, z: pz, nx: 0, nz: 0, boat: null };
  }
  let outX = px;
  let outZ = pz;
  let hit = false;
  let nx = 0;
  let nz = 0;
  let hitBoat: RiverBoatState | null = null;

  for (const b of boats) {
    const minX = b.x - b.halfLength;
    const maxX = b.x + b.halfLength;
    const minZ = b.z - b.halfWidth;
    const maxZ = b.z + b.halfWidth;
    const cx = Math.max(minX, Math.min(maxX, outX));
    const cz = Math.max(minZ, Math.min(maxZ, outZ));
    const dx = outX - cx;
    const dz = outZ - cz;
    const distSq = dx * dx + dz * dz;
    if (distSq >= radius * radius) continue;

    let pushX = 0;
    let pushZ = 0;
    if (distSq > 1e-6) {
      const dist = Math.sqrt(distSq);
      nx = dx / dist;
      nz = dz / dist;
      const pen = radius - dist;
      pushX = nx * pen;
      pushZ = nz * pen;
    } else {
      const dl = Math.abs(outX - minX);
      const dr = Math.abs(maxX - outX);
      const db = Math.abs(outZ - minZ);
      const dt = Math.abs(maxZ - outZ);
      const minD = Math.min(dl, dr, db, dt);
      if (minD === dl) {
        nx = -1;
        nz = 0;
        pushX = -(dl + radius);
      } else if (minD === dr) {
        nx = 1;
        nz = 0;
        pushX = dr + radius;
      } else if (minD === db) {
        nx = 0;
        nz = -1;
        pushZ = -(db + radius);
      } else {
        nx = 0;
        nz = 1;
        pushZ = dt + radius;
      }
    }
    outX += pushX;
    outZ += pushZ;
    hit = true;
    hitBoat = b;
    if (applyImpulse) {
      b.rollImpulse += nz >= 0 ? -0.65 : 0.65;
      b.bobVel -= 0.45;
      b.speed = Math.max(b.baseSpeed * 0.45, b.speed - 0.8);
    }
  }

  return { hit, x: outX, z: outZ, nx, nz, boat: hitBoat };
}

export function findNearestInteractiveMarketStall(
  stalls: readonly MarketStallDef[],
  px: number,
  pz: number,
  maxDist = 5.4,
): MarketStallDef | null {
  let best: MarketStallDef | null = null;
  let bestD = maxDist;
  for (const s of stalls) {
    const d = Math.hypot(px - s.x, pz - s.z);
    if (d <= bestD) {
      bestD = d;
      best = s;
    }
  }
  return best;
}

export function findNearestMarketChaiStall(
  stalls: readonly MarketStallDef[],
  px: number,
  pz: number,
  maxDist = 5.2,
): MarketStallDef | null {
  let best: MarketStallDef | null = null;
  let bestD = maxDist;
  for (const s of stalls) {
    if (s.goods !== 'chai' && s.goods !== 'produce' && s.goods !== 'fruits' && s.goods !== 'samosa' && s.goods !== 'sweets') {
      continue;
    }
    const d = Math.hypot(px - s.x, pz - s.z);
    if (d <= bestD) {
      bestD = d;
      best = s;
    }
  }
  return best;
}
