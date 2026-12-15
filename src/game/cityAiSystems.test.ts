import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ACTOR_POOL_CULL_DISTANCE_M,
  PED_FLEE_SPEED_MPS,
  PED_WANDER_SPEED_MPS,
  computeTrafficTargetSpeed,
  createClosedRoadSpline,
  evaluateActorPoolState,
  evaluatePedestrianThreat,
  forwardBoxTraceObstacles,
  isOverlappingRedLightTrigger,
  pickRandomReachableSidewalkPoint,
  sampleClosedSpline,
  stepSmoothSpeed,
} from './cityAiSystems';

test('ClosedRoadSpline wraps distance smoothly around closed loop with unit tangents', () => {
  const loop = createClosedRoadSpline('jp_ganga_path_loop', [
    { x: -72, z: 72 },
    { x: 72, z: 72 },
    { x: 72, z: -72 },
    { x: -72, z: -72 },
  ]);

  assert.ok(loop.totalLength > 500, 'outer riverfront loop should exceed 500m');
  const s0 = sampleClosedSpline(loop, 0);
  const sWrap = sampleClosedSpline(loop, loop.totalLength);
  assert.ok(Math.abs(s0.x - sWrap.x) < 1e-4 && Math.abs(s0.z - sWrap.z) < 1e-4);

  const sMid = sampleClosedSpline(loop, 40);
  const tangentLen = Math.hypot(sMid.dirX, sMid.dirZ);
  assert.ok(Math.abs(tangentLen - 1) < 1e-4, 'spline tangent must be normalized');
});

test('Forward box trace detects obstacles ahead and smoothly brakes traffic cars', () => {
  // Car at (0, 0) facing East (+X)
  const hitDist = forwardBoxTraceObstacles(0, 0, 1, 0, [
    { x: 7.5, z: 0.4, radius: 1.5 }, // Directly ahead at 6.0m clearance
    { x: 5.0, z: 6.0, radius: 1.5 }, // Adjacent lane -> ignored
    { x: -5.0, z: 0.0, radius: 1.5 }, // Behind -> ignored
  ]);
  assert.ok(hitDist !== null && Math.abs(hitDist - 6.0) < 0.01);

  const partialSpeed = computeTrafficTargetSpeed(12, false, hitDist);
  assert.ok(partialSpeed > 0 && partialSpeed < 12, 'partial obstacle distance should smoothly slow car');

  const stoppedSpeed = computeTrafficTargetSpeed(12, false, 3.0);
  assert.equal(stoppedSpeed, 0, 'close obstacle should command full stop');

  const redLightSpeed = computeTrafficTargetSpeed(12, true, null);
  assert.equal(redLightSpeed, 0, 'red light trigger should command full stop');

  const nextSpeed = stepSmoothSpeed(12, 0, 0.25);
  assert.ok(nextSpeed < 12 && nextSpeed > 0, 'smooth braking should decelerate gradually');
});

test('Red traffic-light trigger box stops only matching axis & direction on red/yellow', () => {
  const triggers = [
    { x: 24, z: 62, axis: 'ns' as const, dirSign: 1 as const, halfWidth: 3.5, halfDepth: 3.5 },
  ];

  // Heading South (+Z) into red NS trigger -> stops
  assert.equal(isOverlappingRedLightTrigger(24, 62, 0, 1, 'red', 'green', triggers), true);
  // Same trigger when NS light is green -> proceeds
  assert.equal(isOverlappingRedLightTrigger(24, 62, 0, 1, 'green', 'red', triggers), false);
  // Heading North (-Z) on opposite side -> unaffected
  assert.equal(isOverlappingRedLightTrigger(24, 62, 0, -1, 'red', 'green', triggers), false);
});

test('Pedestrian AI picks reachable sidewalk points and flees opposite direction from gunfire or speeding cars', () => {
  const loop = [
    { x: -15, z: -15 },
    { x: 15, z: -15 },
    { x: 15, z: 15 },
    { x: -15, z: 15 },
  ];
  const pt = pickRandomReachableSidewalkPoint(-15, 0, loop, 18, () => 0.5);
  assert.ok(Math.hypot(pt.x - -15, pt.z - 0) <= 18.01);

  // Slow car nearby does NOT trigger flee
  const calm = evaluatePedestrianThreat(10, 0, 4, 0, 3.0, false);
  assert.equal(calm.shouldFlee, false);
  assert.equal(calm.targetSpeed, PED_WANDER_SPEED_MPS);

  // Speeding car within 800-unit equivalent triggers flee in opposite (+X) direction
  const fleeCar = evaluatePedestrianThreat(10, 0, 4, 0, 14.0, false);
  assert.equal(fleeCar.shouldFlee, true);
  assert.ok(fleeCar.fleeDirX > 0.99);
  assert.equal(fleeCar.targetSpeed, PED_FLEE_SPEED_MPS);

  // Gunshot within range triggers flee in opposite direction
  const fleeGun = evaluatePedestrianThreat(0, 20, 0, 0, 0, true);
  assert.equal(fleeGun.shouldFlee, true);
  assert.ok(fleeGun.fleeDirZ > 0.99);
});

test('Actor pooling culls and flags actors beyond 150m (15,000 UE units)', () => {
  const near = evaluateActorPoolState(40, 30, 0, 0);
  assert.equal(near.active, true);
  assert.equal(near.shouldRecycle, false);

  const far = evaluateActorPoolState(ACTOR_POOL_CULL_DISTANCE_M + 10, 0, 0, 0);
  assert.equal(far.active, false);
  assert.equal(far.shouldRecycle, true);
});
