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
  hullOffset: number; // front/rear sphere offset from center along forward axis
  hullRadius: number; // radius of front/rear chassis collision spheres
  mass: number;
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
    hullOffset: 1.15,
    hullRadius: 1.02,
    mass: 1.05,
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
    hullOffset: 1.18,
    hullRadius: 1.05,
    mass: 1.25,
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
    hullOffset: 1.1,
    hullRadius: 1.0,
    mass: 1.0,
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
    hullOffset: 1.15,
    hullRadius: 1.04,
    mass: 1.3,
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

export interface VehiclePairCollisionOutcome {
  collided: boolean;
  impactSpeed: number;
  contactX: number;
  contactZ: number;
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

/**
 * Resolves a car's oriented front+rear dual-sphere chassis hull against buildings & solid props,
 * applying realistic wall-scrape deflection torque (yaw) and restitution impulse.
 */
export function resolveVehicleHullBuildings(
  body: VehicleBodyState,
  spec: VehicleSpec,
): VehicleStepOutcome {
  let collided = false;
  let maxImpact = 0;

  for (let pass = 0; pass < 2; pass++) {
    const fwdX = -Math.sin(body.yaw);
    const fwdZ = -Math.cos(body.yaw);

    const offsets = [spec.hullOffset, -spec.hullOffset];
    for (const off of offsets) {
      const sx = body.x + fwdX * off;
      const sz = body.z + fwdZ * off;
      const col = resolveCircleBuildings(sx, sz, spec.hullRadius);
      if (!col.hit) continue;

      collided = true;
      const dx = col.x - sx;
      const dz = col.z - sz;
      body.x += dx;
      body.z += dz;

      const vn = body.vx * col.normalX + body.vz * col.normalZ;
      if (vn < 0) {
        const imp = -vn;
        if (imp > maxImpact) maxImpact = imp;

        // Restitution + tangential wall-scrape friction
        const restitution = 0.28;
        body.vx -= (1 + restitution) * vn * col.normalX;
        body.vz -= (1 + restitution) * vn * col.normalZ;
        body.vx *= 0.82;
        body.vz *= 0.82;

        // Realistic off-center deflection yaw when front or rear bumper clips a corner
        const leverArm = off; // +front, -rear
        const torqueCross = fwdX * col.normalZ - fwdZ * col.normalX;
        body.yaw += Math.max(-0.22, Math.min(0.22, leverArm * torqueCross * Math.min(1, imp * 0.035)));
      }
    }
  }

  return { collided, impactSpeed: maxImpact };
}

/**
 * Impulse-based 2D rigid-body collision between two oriented multi-sphere vehicle hulls.
 * Computes mass-weighted separation, relative velocity bounce, tangential scraping, and PIT-style yaw spin.
 */
export function resolveVehiclePairCollision(
  a: VehicleBodyState,
  specA: VehicleSpec,
  b: VehicleBodyState,
  specB: VehicleSpec,
): VehiclePairCollisionOutcome {
  const fwdAX = -Math.sin(a.yaw);
  const fwdAZ = -Math.cos(a.yaw);
  const fwdBX = -Math.sin(b.yaw);
  const fwdBZ = -Math.cos(b.yaw);

  const offsetsA = [specA.hullOffset, 0, -specA.hullOffset];
  const offsetsB = [specB.hullOffset, 0, -specB.hullOffset];

  let bestPen = 0;
  let bestNx = 0;
  let bestNz = 0;
  let bestOffA = 0;
  let bestOffB = 0;
  let bestContactX = (a.x + b.x) * 0.5;
  let bestContactZ = (a.z + b.z) * 0.5;

  const minD = specA.hullRadius + specB.hullRadius;
  const minDSq = minD * minD;

  for (const offA of offsetsA) {
    const ax = a.x + fwdAX * offA;
    const az = a.z + fwdAZ * offA;
    for (const offB of offsetsB) {
      const bx = b.x + fwdBX * offB;
      const bz = b.z + fwdBZ * offB;
      const dx = ax - bx;
      const dz = az - bz;
      const dSq = dx * dx + dz * dz;
      if (dSq < minDSq && dSq > 1e-6) {
        const d = Math.sqrt(dSq);
        const pen = minD - d;
        if (pen > bestPen) {
          bestPen = pen;
          bestNx = dx / d;
          bestNz = dz / d;
          bestOffA = offA;
          bestOffB = offB;
          bestContactX = (ax + bx) * 0.5;
          bestContactZ = (az + bz) * 0.5;
        }
      }
    }
  }

  if (bestPen <= 0) {
    return { collided: false, impactSpeed: 0, contactX: 0, contactZ: 0 };
  }

  const invMassA = 1 / specA.mass;
  const invMassB = 1 / specB.mass;
  const totalInvMass = invMassA + invMassB;

  // Mass-weighted positional separation
  const sepA = bestPen * (invMassA / totalInvMass);
  const sepB = bestPen * (invMassB / totalInvMass);
  a.x += bestNx * sepA;
  a.z += bestNz * sepA;
  b.x -= bestNx * sepB;
  b.z -= bestNz * sepB;

  // Relative velocity along contact normal
  const rvx = a.vx - b.vx;
  const rvz = a.vz - b.vz;
  const relNormalSpeed = rvx * bestNx + rvz * bestNz;

  let impactSpeed = Math.max(0, -relNormalSpeed);
  if (relNormalSpeed < 0) {
    const restitution = 0.38;
    const j = (-(1 + restitution) * relNormalSpeed) / totalInvMass;

    a.vx += j * invMassA * bestNx;
    a.vz += j * invMassA * bestNz;
    b.vx -= j * invMassB * bestNx;
    b.vz -= j * invMassB * bestNz;

    // Subtle tangential scraping friction
    const tx = -bestNz;
    const tz = bestNx;
    const relTanSpeed = rvx * tx + rvz * tz;
    const jt = (-relTanSpeed * 0.16) / totalInvMass;
    a.vx += jt * invMassA * tx;
    a.vz += jt * invMassA * tz;
    b.vx -= jt * invMassB * tx;
    b.vz -= jt * invMassB * tz;

    // Angular yaw deflection (PIT maneuver / quarter-panel spin!)
    const crossA = fwdAX * bestNz - fwdAZ * bestNx;
    const crossB = fwdBX * -bestNz - fwdBZ * -bestNx;
    a.yaw += Math.max(-0.28, Math.min(0.28, bestOffA * crossA * j * invMassA * 0.032));
    b.yaw += Math.max(-0.34, Math.min(0.34, bestOffB * crossB * j * invMassB * 0.045));
  }

  // Keep both bodies out of buildings after collision impulse
  resolveVehicleHullBuildings(a, specA);
  resolveVehicleHullBuildings(b, specB);

  return {
    collided: true,
    impactSpeed,
    contactX: bestContactX,
    contactZ: bestContactZ,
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
      forwardSpeed = Math.max(0, forwardSpeed - input.brakeReverse * spec.brakeDecel * dt);
    } else {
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

  if (driftActive && Math.abs(input.steer) > 0.1) {
    nextLat -= input.steer * 4.5 * dt;
  }

  body.vx = newFwdX * nextFwd + newRightX * nextLat;
  body.vz = newFwdZ * nextFwd + newRightZ * nextLat;
  body.x += body.vx * dt;
  body.z += body.vz * dt;
  body.wheelSpin += nextFwd * dt * 2.4;

  // Oriented multi-sphere hull vs buildings & solid props
  const hullRes = resolveVehicleHullBuildings(body, spec);

  const finalFwdX = -Math.sin(body.yaw);
  const finalFwdZ = -Math.cos(body.yaw);
  const finalRightX = Math.cos(body.yaw);
  const finalRightZ = -Math.sin(body.yaw);

  body.forwardSpeed = body.vx * finalFwdX + body.vz * finalFwdZ;
  body.lateralSpeed = body.vx * finalRightX + body.vz * finalRightZ;
  body.isDrifting =
    (driftActive && Math.abs(body.lateralSpeed) > 1.8) ||
    (Math.abs(body.lateralSpeed) > 3.6 && Math.abs(body.forwardSpeed) > 7);

  return hullRes;
}

/**
 * Computes a clean exit spot outside the driver's left door (falling back to right door or rear if blocked).
 */
export function computeLeftDoorExitPosition(body: VehicleBodyState, spec: VehicleSpec): Vec2 {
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

/**
 * Computes where a vehicle's previous driver exits when the player enters/hijacks the vehicle.
 * Prefers the opposite side door from the player's approach so the ejected driver steps cleanly out onto the street.
 */
export function computeVehicleHijackExitPosition(
  body: VehicleBodyState,
  spec: VehicleSpec,
  playerX: number,
  playerZ: number,
): Vec2 {
  const leftX = -Math.cos(body.yaw);
  const leftZ = Math.sin(body.yaw);
  const fwdX = -Math.sin(body.yaw);
  const fwdZ = -Math.cos(body.yaw);

  const leftSpot = { x: body.x + leftX * (spec.leftDoorOffset + 0.3), z: body.z + leftZ * (spec.leftDoorOffset + 0.3) };
  const rightSpot = { x: body.x - leftX * (spec.leftDoorOffset + 0.3), z: body.z - leftZ * (spec.leftDoorOffset + 0.3) };
  const rearSpot = { x: body.x - fwdX * 3.2, z: body.z - fwdZ * 3.2 };

  const playerSideDot = (playerX - body.x) * leftX + (playerZ - body.z) * leftZ;
  const ordered = playerSideDot >= 0 ? [rightSpot, leftSpot, rearSpot] : [leftSpot, rightSpot, rearSpot];

  for (const c of ordered) {
    const resolved = resolveCircleBuildings(c.x, c.z, 0.55);
    if (!resolved.hit) {
      return c;
    }
  }
  const fallback = resolveCircleBuildings(ordered[0].x, ordered[0].z, 0.55);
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
