import { resolveCircleBuildings } from './cityLayout';
import type { Vec2 } from './types';

export interface VehicleSpec {
  name: string;
  maxForwardSpeed: number; // m/s
  maxReverseSpeed: number; // m/s
  acceleration: number; // m/s^2
  brakeDecel: number; // m/s^2
  drag: number;
  steerRate: number; // rad/s at optimal speed
  lateralGrip: number; // higher = tighter cornering
  driftLateralGrip: number; // lower = wider slide while handbraking
  driftSteerBoost: number;
  collisionRadius: number;
  leftDoorOffset: number; // meters to driver's left side
}

export const VEHICLE_SPECS: Record<'sports' | 'muscle' | 'sedan' | 'police', VehicleSpec> = {
  sports: {
    name: 'Vice Turismo GT',
    maxForwardSpeed: 31,
    maxReverseSpeed: 10,
    acceleration: 18,
    brakeDecel: 26,
    drag: 0.55,
    steerRate: 2.35,
    lateralGrip: 9.5,
    driftLateralGrip: 2.1,
    driftSteerBoost: 1.38,
    collisionRadius: 2.1,
    leftDoorOffset: 2.05,
  },
  muscle: {
    name: 'Sabre Turbo',
    maxForwardSpeed: 28,
    maxReverseSpeed: 9.5,
    acceleration: 16.5,
    brakeDecel: 23,
    drag: 0.6,
    steerRate: 2.25,
    lateralGrip: 8.2,
    driftLateralGrip: 1.85,
    driftSteerBoost: 1.45,
    collisionRadius: 2.1,
    leftDoorOffset: 2.05,
  },
  sedan: {
    name: 'Bayside Cruiser',
    maxForwardSpeed: 22,
    maxReverseSpeed: 8.5,
    acceleration: 12.5,
    brakeDecel: 20,
    drag: 0.72,
    steerRate: 2.05,
    lateralGrip: 8.8,
    driftLateralGrip: 2.3,
    driftSteerBoost: 1.3,
    collisionRadius: 2.05,
    leftDoorOffset: 2.0,
  },
  police: {
    name: 'VCPD Interceptor',
    maxForwardSpeed: 29,
    maxReverseSpeed: 10,
    acceleration: 17,
    brakeDecel: 25,
    drag: 0.58,
    steerRate: 2.3,
    lateralGrip: 9.0,
    driftLateralGrip: 2.0,
    driftSteerBoost: 1.35,
    collisionRadius: 2.1,
    leftDoorOffset: 2.05,
  },
};

export interface VehicleBodyState {
  x: number;
  z: number;
  yaw: number;
  vx: number;
  vz: number;
  steerAngle: number;
  wheelSpin: number;
  isDrifting: boolean;
  forwardSpeed: number; // signed speed along car forward axis
  lateralSpeed: number; // signed sideways slide speed
}

export interface VehicleInput {
  throttle: number; // 0..1
  brakeReverse: number; // 0..1
  steer: number; // -1 (right) .. +1 (left)
  handbrake: boolean;
}

export interface VehicleStepOutcome {
  collided: boolean;
  impactSpeed: number;
}

export function createVehicleBody(x: number, z: number, yaw: number): VehicleBodyState {
  return {
    x,
    z,
    yaw,
    vx: 0,
    vz: 0,
    steerAngle: 0,
    wheelSpin: 0,
    isDrifting: false,
    forwardSpeed: 0,
    lateralSpeed: 0,
  };
}

export function stepVehiclePhysics(
  body: VehicleBodyState,
  spec: VehicleSpec,
  input: VehicleInput,
  dt: number,
): VehicleStepOutcome {
  // Forward vector for yaw=0 facing -Z: (-sin(yaw), -cos(yaw))
  const fwdX = -Math.sin(body.yaw);
  const fwdZ = -Math.cos(body.yaw);
  // Right vector: (cos(yaw), -sin(yaw))
  const rightX = Math.cos(body.yaw);
  const rightZ = -Math.sin(body.yaw);

  let forwardSpeed = body.vx * fwdX + body.vz * fwdZ;
  let lateralSpeed = body.vx * rightX + body.vz * rightZ;

  // Acceleration, braking, and reverse logic
  if (input.throttle > 0 && !input.handbrake) {
    forwardSpeed += input.throttle * spec.acceleration * dt;
  }

  if (input.brakeReverse > 0) {
    if (forwardSpeed > 0.6) {
      // Active braking
      forwardSpeed = Math.max(0, forwardSpeed - input.brakeReverse * spec.brakeDecel * dt);
    } else {
      // Smooth reverse gear
      forwardSpeed -= input.brakeReverse * spec.acceleration * 0.62 * dt;
    }
  }

  if (input.handbrake) {
    const hbDecel = spec.brakeDecel * 0.45 * dt;
    if (Math.abs(forwardSpeed) <= hbDecel) {
      forwardSpeed = 0;
    } else {
      forwardSpeed -= Math.sign(forwardSpeed) * hbDecel;
    }
  }

  // Natural rolling resistance / drag
  const dragFactor = Math.exp(-spec.drag * dt);
  if (input.throttle === 0 && input.brakeReverse === 0) {
    forwardSpeed *= dragFactor;
    if (Math.abs(forwardSpeed) < 0.08) forwardSpeed = 0;
  }

  forwardSpeed = Math.max(-spec.maxReverseSpeed, Math.min(spec.maxForwardSpeed, forwardSpeed));

  // Steering & Drift dynamics
  const targetSteer = input.steer * 0.52;
  body.steerAngle += (targetSteer - body.steerAngle) * Math.min(1, dt * 11);

  const absFwd = Math.abs(forwardSpeed);
  const speedFactor = Math.min(1, absFwd / 5.0) * (1 - 0.35 * Math.min(1, absFwd / spec.maxForwardSpeed));
  const reverseSign = forwardSpeed >= -0.05 ? 1 : -1;
  const driftActive = input.handbrake && absFwd > 6.5;

  const steerMultiplier = driftActive ? spec.driftSteerBoost : 1.0;
  body.yaw += input.steer * spec.steerRate * steerMultiplier * speedFactor * reverseSign * dt;

  // Recompute basis after yaw rotation so velocity transfers partially into lateral slip during drift
  const newFwdX = -Math.sin(body.yaw);
  const newFwdZ = -Math.cos(body.yaw);
  const newRightX = Math.cos(body.yaw);
  const newRightZ = -Math.sin(body.yaw);

  // Project pre-yaw velocity onto new basis to create realistic inertia & drift slip
  const worldVx = fwdX * forwardSpeed + rightX * lateralSpeed;
  const worldVz = fwdZ * forwardSpeed + rightZ * lateralSpeed;

  let nextFwd = worldVx * newFwdX + worldVz * newFwdZ;
  let nextLat = worldVx * newRightX + worldVz * newRightZ;

  // Apply lateral tire grip (lower grip during handbrake creates sweeping GTA drifts!)
  const grip = driftActive ? spec.driftLateralGrip : spec.lateralGrip;
  nextLat *= Math.exp(-grip * dt);

  // Slight kick to lateral slip when steering hard while handbraking
  if (driftActive && Math.abs(input.steer) > 0.1) {
    nextLat -= input.steer * 4.5 * dt;
  }

  body.vx = newFwdX * nextFwd + newRightX * nextLat;
  body.vz = newFwdZ * nextFwd + newRightZ * nextLat;
  body.x += body.vx * dt;
  body.z += body.vz * dt;
  body.wheelSpin += nextFwd * dt * 2.4;

  // Resolve building & shoreline collisions
  const col = resolveCircleBuildings(body.x, body.z, spec.collisionRadius);
  let impactSpeed = 0;
  if (col.hit) {
    body.x = col.x;
    body.z = col.z;
    const vn = body.vx * col.normalX + body.vz * col.normalZ;
    if (vn < 0) {
      impactSpeed = -vn;
      body.vx -= 1.35 * vn * col.normalX;
      body.vz -= 1.35 * vn * col.normalZ;
      body.vx *= 0.62;
      body.vz *= 0.62;
    }
  }

  body.forwardSpeed = body.vx * newFwdX + body.vz * newFwdZ;
  body.lateralSpeed = body.vx * newRightX + body.vz * newRightZ;
  body.isDrifting =
    (driftActive && Math.abs(body.lateralSpeed) > 1.8) ||
    (Math.abs(body.lateralSpeed) > 3.6 && Math.abs(body.forwardSpeed) > 7);

  return { collided: col.hit, impactSpeed };
}

/**
 * Computes a clean exit spot outside the driver's left door (falling back to right door or rear if blocked).
 */
export function computeLeftDoorExitPosition(body: VehicleBodyState, spec: VehicleSpec): Vec2 {
  // Left direction for yaw=0 facing -Z is (-cos(yaw), sin(yaw))
  const leftX = -Math.cos(body.yaw);
  const leftZ = Math.sin(body.yaw);
  const fwdX = -Math.sin(body.yaw);
  const fwdZ = -Math.cos(body.yaw);

  const candidates: Vec2[] = [
    { x: body.x + leftX * spec.leftDoorOffset, z: body.z + leftZ * spec.leftDoorOffset },
    { x: body.x - leftX * spec.leftDoorOffset, z: body.z - leftZ * spec.leftDoorOffset },
    { x: body.x - fwdX * 3.1, z: body.z - fwdZ * 3.1 },
  ];

  for (const c of candidates) {
    const resolved = resolveCircleBuildings(c.x, c.z, 0.55);
    if (!resolved.hit) {
      return c;
    }
  }
  const fallback = resolveCircleBuildings(candidates[0].x, candidates[0].z, 0.55);
  return { x: fallback.x, z: fallback.z };
}

export function getVehicleGearLabel(forwardSpeed: number): string {
  if (forwardSpeed < -0.5) return 'R';
  if (forwardSpeed < 0.6) return 'N';
  if (forwardSpeed < 8) return '1';
  if (forwardSpeed < 15) return '2';
  if (forwardSpeed < 22) return '3';
  if (forwardSpeed < 27) return '4';
  return '5';
}
