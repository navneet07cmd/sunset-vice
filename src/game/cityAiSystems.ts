import type { Vec2 } from './types';

// Scale correspondence with Unreal Engine 5 units (1m = 100 Unreal units):
// 600 UE units  -> 6.0m (box trace forward braking horizon; scaled slightly to 10.5m for arcade readability at high speeds, with 6.0m core stop zone)
// 800 UE units  -> 8.0m (speeding-car pedestrian flee trigger radius; scaled to 11.0m in city coordinates)
// 15000 UE units -> 150.0m (VRAM/CPU actor pooling & despawn/recycle cutoff)
export const BOX_TRACE_RANGE_M = 10.5;
export const BOX_TRACE_STOP_DIST_M = 4.2;
export const BOX_TRACE_HALF_WIDTH_M = 1.65;
export const PED_SPEEDING_FLEE_RADIUS_M = 11.0;
export const PED_SPEEDING_THRESHOLD_MPS = 7.0;
export const PED_WANDER_SPEED_MPS = 1.75;
export const PED_FLEE_SPEED_MPS = 5.6; // Equivalent to 500+ cm/s sprint flee
export const ACTOR_POOL_CULL_DISTANCE_M = 150.0; // Equivalent to 15,000 Unreal units

export interface SplineSample {
  x: number;
  z: number;
  dirX: number;
  dirZ: number;
  yaw: number;
}

export interface ClosedRoadSpline {
  id: string;
  points: Vec2[];
  cumulativeLengths: number[];
  totalLength: number;
}

/**
 * Builds an arc-length-parameterized closed-loop road spline with smooth chamfered corners
 * so spline-following traffic glides naturally around JP Ganga Path bends and intersections.
 */
export function createClosedRoadSpline(
  id: string,
  controlPoints: Vec2[],
  cornerRadius = 4.5,
  cornerSubdivisions = 4,
): ClosedRoadSpline {
  const n = controlPoints.length;
  if (n < 3) {
    throw new Error(`ClosedRoadSpline "${id}" requires at least 3 control points`);
  }

  const smoothPts: Vec2[] = [];
  for (let i = 0; i < n; i++) {
    const prev = controlPoints[(i - 1 + n) % n];
    const curr = controlPoints[i];
    const next = controlPoints[(i + 1) % n];

    const vInX = curr.x - prev.x;
    const vInZ = curr.z - prev.z;
    const lenIn = Math.hypot(vInX, vInZ) || 1;
    const vOutX = next.x - curr.x;
    const vOutZ = next.z - curr.z;
    const lenOut = Math.hypot(vOutX, vOutZ) || 1;

    const r = Math.min(cornerRadius, lenIn * 0.35, lenOut * 0.35);
    const pStart: Vec2 = {
      x: curr.x - (vInX / lenIn) * r,
      z: curr.z - (vInZ / lenIn) * r,
    };
    const pEnd: Vec2 = {
      x: curr.x + (vOutX / lenOut) * r,
      z: curr.z + (vOutZ / lenOut) * r,
    };

    // Quadratic Bezier fillet across the corner
    for (let s = 0; s <= cornerSubdivisions; s++) {
      const t = s / cornerSubdivisions;
      const omt = 1 - t;
      smoothPts.push({
        x: omt * omt * pStart.x + 2 * omt * t * curr.x + t * t * pEnd.x,
        z: omt * omt * pStart.z + 2 * omt * t * curr.z + t * t * pEnd.z,
      });
    }
  }

  const cumulativeLengths: number[] = [0];
  let totalLength = 0;
  for (let i = 0; i < smoothPts.length; i++) {
    const a = smoothPts[i];
    const b = smoothPts[(i + 1) % smoothPts.length];
    totalLength += Math.hypot(b.x - a.x, b.z - a.z);
    cumulativeLengths.push(totalLength);
  }

  return { id, points: smoothPts, cumulativeLengths, totalLength };
}

/**
 * Samples world position, unit forward tangent, and Three.js yaw (where yaw=0 faces -Z)
 * along a closed-loop spline at any distance (wraps cleanly modulo totalLength).
 */
export function sampleClosedSpline(spline: ClosedRoadSpline, rawDistance: number): SplineSample {
  const len = spline.totalLength;
  const dist = ((rawDistance % len) + len) % len;
  const pts = spline.points;
  const cum = spline.cumulativeLengths;

  // Binary search segment index
  let lo = 0;
  let hi = pts.length - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (cum[mid] <= dist) lo = mid;
    else hi = mid - 1;
  }

  const a = pts[lo];
  const b = pts[(lo + 1) % pts.length];
  const segLen = cum[lo + 1] - cum[lo];
  const t = segLen > 1e-6 ? (dist - cum[lo]) / segLen : 0;

  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const inv = 1 / (Math.hypot(dx, dz) || 1);
  const dirX = dx * inv;
  const dirZ = dz * inv;

  return {
    x: a.x + dx * t,
    z: a.z + dz * t,
    dirX,
    dirZ,
    yaw: Math.atan2(-dirX, -dirZ),
  };
}

export interface ObstacleBoxCandidate {
  x: number;
  z: number;
  radius: number;
}

/**
 * Forward oriented Box Trace By Channel equivalent.
 * Checks obstacles inside a box extending `traceRange` ahead of the vehicle bumper
 * with lateral half-width `halfWidth`, returning the closest obstacle distance or null.
 */
export function forwardBoxTraceObstacles(
  originX: number,
  originZ: number,
  fwdX: number,
  fwdZ: number,
  obstacles: ObstacleBoxCandidate[],
  traceRange = BOX_TRACE_RANGE_M,
  halfWidth = BOX_TRACE_HALF_WIDTH_M,
): number | null {
  const rightX = -fwdZ;
  const rightZ = fwdX;
  let closestDist: number | null = null;

  for (const obs of obstacles) {
    const dx = obs.x - originX;
    const dz = obs.z - originZ;
    const ahead = dx * fwdX + dz * fwdZ - obs.radius;
    const lateral = Math.abs(dx * rightX + dz * rightZ);

    if (ahead > 0.2 && ahead <= traceRange && lateral <= halfWidth + obs.radius * 0.65) {
      if (closestDist === null || ahead < closestDist) {
        closestDist = ahead;
      }
    }
  }
  return closestDist;
}

/**
 * Smoothly computes desired vehicle cruise speed given red-light trigger status
 * and forward box-trace obstacle distance (matching UE5 MapRangeClamped + FInterpTo).
 */
export function computeTrafficTargetSpeed(
  maxSpeed: number,
  inRedLightTrigger: boolean,
  obstacleDistance: number | null,
  stopDistance = BOX_TRACE_STOP_DIST_M,
  traceRange = BOX_TRACE_RANGE_M,
): number {
  if (inRedLightTrigger) return 0;
  if (obstacleDistance === null) return maxSpeed;
  if (obstacleDistance <= stopDistance) return 0;
  const ratio = (obstacleDistance - stopDistance) / Math.max(0.01, traceRange - stopDistance);
  return Math.max(0, Math.min(maxSpeed, maxSpeed * ratio));
}

export function stepSmoothSpeed(
  currentSpeed: number,
  targetSpeed: number,
  dt: number,
  brakeRate = 6.2,
  accelRate = 2.4,
): number {
  const rate = targetSpeed < currentSpeed ? brakeRate : accelRate;
  const alpha = 1 - Math.exp(-rate * dt);
  return currentSpeed + (targetSpeed - currentSpeed) * alpha;
}

export interface RedLightTriggerBox {
  x: number;
  z: number;
  axis: 'ns' | 'ew';
  dirSign: 1 | -1; // Traffic travel direction approaching stop line
  halfWidth: number;
  halfDepth: number;
}

/**
 * Checks whether a traffic vehicle at (x, z) moving along (dirX, dirZ) is currently
 * overlapping a red traffic-light trigger box matching its travel direction.
 */
export function isOverlappingRedLightTrigger(
  x: number,
  z: number,
  dirX: number,
  dirZ: number,
  nsLight: 'green' | 'yellow' | 'red',
  ewLight: 'green' | 'yellow' | 'red',
  triggers: RedLightTriggerBox[],
): boolean {
  for (const trig of triggers) {
    const lightColor = trig.axis === 'ns' ? nsLight : ewLight;
    if (lightColor === 'green') continue;

    // Only stop cars heading toward the intersection on this trigger's lane direction
    const dot = trig.axis === 'ns' ? dirZ * trig.dirSign : dirX * trig.dirSign;
    if (dot < 0.65) continue;

    if (
      Math.abs(x - trig.x) <= trig.halfWidth &&
      Math.abs(z - trig.z) <= trig.halfDepth
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Picks a random reachable point along a sidewalk NavMesh loop within wanderRadius
 * (equivalent to UE5 GetRandomReachablePointInRadius on NavMeshBoundsVolume).
 */
export function pickRandomReachableSidewalkPoint(
  currentX: number,
  currentZ: number,
  loop: Vec2[],
  wanderRadius = 18.0,
  rng: () => number = Math.random,
): Vec2 {
  const candidates: Vec2[] = [];
  for (let i = 0; i < loop.length; i++) {
    const a = loop[i];
    const b = loop[(i + 1) % loop.length];
    for (let s = 0; s < 4; s++) {
      const t = s / 4;
      const px = a.x + (b.x - a.x) * t;
      const pz = a.z + (b.z - a.z) * t;
      const d = Math.hypot(px - currentX, pz - currentZ);
      if (d >= 2.5 && d <= wanderRadius) {
        candidates.push({ x: px, z: pz });
      }
    }
  }
  if (candidates.length === 0) {
    return loop[Math.floor(rng() * loop.length)];
  }
  return candidates[Math.floor(rng() * candidates.length)];
}

export interface PedThreatEvaluation {
  shouldFlee: boolean;
  fleeDirX: number;
  fleeDirZ: number;
  targetSpeed: number;
}

/**
 * Evaluates whether a pedestrian should switch to the 'Flee' state due to a nearby
 * speeding vehicle (within 800 UE units / 11m) or gunfire, returning the opposite flee vector.
 */
export function evaluatePedestrianThreat(
  pedX: number,
  pedZ: number,
  threatX: number,
  threatZ: number,
  threatSpeedMps: number,
  isGunshot: boolean,
  speedingRadius = PED_SPEEDING_FLEE_RADIUS_M,
  gunshotRadius = 34.0,
): PedThreatEvaluation {
  const dx = pedX - threatX;
  const dz = pedZ - threatZ;
  const dist = Math.hypot(dx, dz);
  const triggered = isGunshot
    ? dist <= gunshotRadius
    : dist <= speedingRadius && threatSpeedMps >= PED_SPEEDING_THRESHOLD_MPS;

  if (!triggered) {
    return {
      shouldFlee: false,
      fleeDirX: 0,
      fleeDirZ: 0,
      targetSpeed: PED_WANDER_SPEED_MPS,
    };
  }

  const inv = 1 / (dist || 1);
  return {
    shouldFlee: true,
    fleeDirX: dx * inv,
    fleeDirZ: dz * inv,
    targetSpeed: PED_FLEE_SPEED_MPS,
  };
}

export interface PoolEvaluation {
  active: boolean;
  shouldRecycle: boolean;
}

/**
 * Evaluates lightweight VRAM/CPU actor pooling & culling distance
 * (equivalent to deactivating/pooling actors beyond 15,000 Unreal units = 150m).
 */
export function evaluateActorPoolState(
  actorX: number,
  actorZ: number,
  playerX: number,
  playerZ: number,
  cullDistance = ACTOR_POOL_CULL_DISTANCE_M,
): PoolEvaluation {
  const dist = Math.hypot(actorX - playerX, actorZ - playerZ);
  if (dist > cullDistance) {
    return { active: false, shouldRecycle: true };
  }
  return { active: true, shouldRecycle: false };
}
