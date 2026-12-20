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
  | 'touchdown_rollout';

export interface AircraftState {
  id: string;
  x: number;
  y: number;
  z: number;
  yaw: number; // radians; 0 = facing +X eastbound runway
  pitch: number; // radians; positive = nose up
  roll: number; // radians; banking angle
  speed: number; // m/s
  phase: AircraftPhase;
  phaseTime: number;
  gearDown: boolean;
  strobeOn: boolean;
  touchdownJustHappened: boolean;
}

export interface RiverBoatState {
  id: string;
  x: number;
  z: number;
  dir: 1 | -1; // +1 eastbound, -1 westbound
  speed: number;
  bobPhase: number;
  bobY: number;
  pitch: number;
  roll: number;
  minX: number;
  maxX: number;
}

export const TRAIN_LENGTH = 56;
export const TRAIN_HALF_LENGTH = TRAIN_LENGTH * 0.5;
export const TRAIN_HALF_WIDTH = 2.05;
export const TRAIN_MAX_SPEED = 30;
export const TRAIN_STOP_DURATION = 5.5;
export const TRAIN_MIN_X = -356;
export const TRAIN_MAX_X = 356;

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
): AircraftState {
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
  };
  if (phase === 'cruise_orbit') {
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

  const apronStartX = runwayMinX + 46;
  const takeoffEndX = runwayMaxX - 58;

  switch (state.phase) {
    case 'taxi': {
      const t = Math.min(1, state.phaseTime / 6.0);
      state.x = apronStartX - 28 + 28 * t;
      state.z = runwayZ - 14 * (1 - t);
      state.y = 0.42;
      state.yaw = (1 - t) * -0.45;
      state.pitch = 0;
      state.roll = 0;
      state.speed = t < 0.92 ? 7 : 0;
      state.gearDown = true;
      if (state.phaseTime >= 6.5) {
        state.phase = 'takeoff_roll';
        state.phaseTime = 0;
        state.z = runwayZ;
        state.yaw = 0;
      }
      break;
    }
    case 'takeoff_roll': {
      state.speed = Math.min(72, state.speed + 12.5 * dt);
      state.x += state.speed * dt;
      state.z = runwayZ;
      state.y = 0.42;
      state.yaw = 0;
      state.roll = 0;
      const progress = Math.max(0, (state.x - apronStartX) / Math.max(1, takeoffEndX - apronStartX));
      state.pitch = progress > 0.72 ? Math.min(0.2, (progress - 0.72) * 0.72) : 0;
      state.gearDown = true;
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
      if (t >= 1) {
        state.phase = 'touchdown_rollout';
        state.phaseTime = 0;
        state.y = 0.42;
        state.pitch = 0;
        state.touchdownJustHappened = true;
      }
      break;
    }
    case 'touchdown_rollout': {
      state.speed = Math.max(0, state.speed - 9.2 * dt);
      state.x += state.speed * dt;
      state.z = runwayZ;
      state.y = 0.42;
      state.yaw = 0;
      state.pitch = 0;
      state.roll = 0;
      state.gearDown = true;
      if (state.speed <= 0.4 || state.x >= runwayMaxX - 36) {
        state.phase = 'taxi';
        state.phaseTime = 0;
        state.x = apronStartX - 28;
        state.z = runwayZ - 14;
      }
      break;
    }
  }
}

export function createRiverBoats(riverMinZ: number, riverMaxZ: number): RiverBoatState[] {
  const midZ = (riverMinZ + riverMaxZ) * 0.5;
  return [
    {
      id: 'ferry_alpha',
      x: -140,
      z: midZ - 16,
      dir: 1,
      speed: 7.4,
      bobPhase: 0.4,
      bobY: 0,
      pitch: 0,
      roll: 0,
      minX: -320,
      maxX: 320,
    },
    {
      id: 'ferry_beta',
      x: 110,
      z: midZ + 11,
      dir: -1,
      speed: 6.2,
      bobPhase: 2.1,
      bobY: 0,
      pitch: 0,
      roll: 0,
      minX: -320,
      maxX: 320,
    },
    {
      id: 'cargo_ganga',
      x: 24,
      z: midZ + 21,
      dir: 1,
      speed: 4.5,
      bobPhase: 4.3,
      bobY: 0,
      pitch: 0,
      roll: 0,
      minX: -320,
      maxX: 320,
    },
  ];
}

export function stepRiverBoats(boats: RiverBoatState[], dt: number, clockSec: number): void {
  for (const b of boats) {
    b.x += b.dir * b.speed * dt;
    if (b.dir === 1 && b.x > b.maxX) b.x = b.minX;
    if (b.dir === -1 && b.x < b.minX) b.x = b.maxX;
    const wave = clockSec * 1.9 + b.bobPhase;
    b.bobY = Math.sin(wave) * 0.16;
    b.pitch = Math.cos(wave * 0.9) * 0.025;
    b.roll = Math.sin(wave * 1.25) * 0.04;
  }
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
