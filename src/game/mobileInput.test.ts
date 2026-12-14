import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clearMobileEdgeTriggers,
  computeJoystickVector,
  createEmptyMobileInput,
  mergeDrivingInputs,
  resetMobileInput,
} from './mobileInput';

test('computeJoystickVector filters deadzone, clamps radius, and triggers auto-sprint on outer rim', () => {
  // Inside deadzone (10% of 50px = 5px < 14%)
  const tiny = computeJoystickVector(4, -3, 50);
  assert.equal(tiny.x, 0);
  assert.equal(tiny.y, 0);
  assert.equal(tiny.magnitude, 0);
  assert.equal(tiny.sprinting, false);

  // Mid walk forward (dy = -25 -> 50% push)
  const walk = computeJoystickVector(0, -25, 50);
  assert.ok(walk.y > 0.3 && walk.y < 0.6);
  assert.equal(Math.abs(walk.x) < 1e-6, true);
  assert.equal(walk.sprinting, false);

  // Full forward push beyond maxRadius -> clamped to magnitude 1 + sprinting
  const sprint = computeJoystickVector(0, -90, 50);
  assert.ok(Math.abs(sprint.y - 1) < 1e-6);
  assert.ok(Math.abs(sprint.magnitude - 1) < 1e-6);
  assert.equal(sprint.sprinting, true);

  // Diagonal clamping (down-right)
  const diag = computeJoystickVector(80, 80, 50);
  assert.ok(diag.x > 0.7 && diag.y < -0.7);
  assert.ok(Math.abs(Math.hypot(diag.x, diag.y) - 1) < 1e-6);
  assert.equal(diag.sprinting, true);
});

test('mergeDrivingInputs combines keyboard and touch pedals cleanly without exceeding bounds', () => {
  const m = createEmptyMobileInput();
  m.throttleHeld = true;
  m.steerLeftHeld = true;
  m.handbrakeHeld = true;

  const merged = mergeDrivingInputs(1, 0, 1, false, m);
  assert.equal(merged.throttle, 1);
  assert.equal(merged.brakeReverse, 0);
  assert.equal(merged.steer, 1);
  assert.equal(merged.handbrake, true);

  // Opposing touch steer cancels out
  m.steerRightHeld = true;
  const straight = mergeDrivingInputs(0, 1, 0, false, m);
  assert.equal(straight.steer, 0);
  assert.equal(straight.brakeReverse, 1);
});

test('clearMobileEdgeTriggers preserves held controls while resetMobileInput clears everything', () => {
  const m = createEmptyMobileInput();
  m.fireHeld = true;
  m.fireJustPressed = true;
  m.jumpJustPressed = true;
  m.aimToggled = true;
  m.moveY = 0.8;

  clearMobileEdgeTriggers(m);
  assert.equal(m.fireJustPressed, false);
  assert.equal(m.jumpJustPressed, false);
  assert.equal(m.fireHeld, true);
  assert.equal(m.aimToggled, true);
  assert.equal(m.moveY, 0.8);

  resetMobileInput(m);
  assert.equal(m.fireHeld, false);
  assert.equal(m.aimToggled, false);
  assert.equal(m.moveY, 0);
});
