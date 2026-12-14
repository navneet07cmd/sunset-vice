export interface VirtualJoystickVector {
  /** Normalized horizontal movement (-1 = left, +1 = right) */
  x: number;
  /** Normalized forward movement (+1 = forward/up, -1 = backward/down) */
  y: number;
  /** Radial magnitude in [0, 1] after deadzone */
  magnitude: number;
  /** True when thumb is pushed into the outer sprint zone */
  sprinting: boolean;
}

export interface MobileInputState {
  // On-foot analog stick
  moveX: number;
  moveY: number;
  sprinting: boolean;

  // On-foot combat & movement actions
  fireHeld: boolean;
  fireJustPressed: boolean;
  aimToggled: boolean;
  jumpJustPressed: boolean;
  reloadJustPressed: boolean;

  // Shared interact
  interactJustPressed: boolean;

  // Driving controls
  throttleHeld: boolean;
  brakeHeld: boolean;
  steerLeftHeld: boolean;
  steerRightHeld: boolean;
  handbrakeHeld: boolean;
  radioJustPressed: boolean;
}

export function createEmptyMobileInput(): MobileInputState {
  return {
    moveX: 0,
    moveY: 0,
    sprinting: false,
    fireHeld: false,
    fireJustPressed: false,
    aimToggled: false,
    jumpJustPressed: false,
    reloadJustPressed: false,
    interactJustPressed: false,
    throttleHeld: false,
    brakeHeld: false,
    steerLeftHeld: false,
    steerRightHeld: false,
    handbrakeHeld: false,
    radioJustPressed: false,
  };
}

export function resetMobileInput(state: MobileInputState): void {
  state.moveX = 0;
  state.moveY = 0;
  state.sprinting = false;
  state.fireHeld = false;
  state.fireJustPressed = false;
  state.aimToggled = false;
  state.jumpJustPressed = false;
  state.reloadJustPressed = false;
  state.interactJustPressed = false;
  state.throttleHeld = false;
  state.brakeHeld = false;
  state.steerLeftHeld = false;
  state.steerRightHeld = false;
  state.handbrakeHeld = false;
  state.radioJustPressed = false;
}

export function clearMobileEdgeTriggers(state: MobileInputState): void {
  state.fireJustPressed = false;
  state.jumpJustPressed = false;
  state.reloadJustPressed = false;
  state.interactJustPressed = false;
  state.radioJustPressed = false;
}

/**
 * Converts raw touch pixel offset from joystick center into a normalized analog vector.
 * Screen +Y is downward, so upward thumb drag produces positive forward `y`.
 */
export function computeJoystickVector(
  dxPixels: number,
  dyPixels: number,
  maxRadiusPx: number,
  deadzoneRatio = 0.14,
  sprintThreshold = 0.84,
): VirtualJoystickVector {
  if (maxRadiusPx <= 0) {
    return { x: 0, y: 0, magnitude: 0, sprinting: false };
  }

  const dist = Math.hypot(dxPixels, dyPixels);
  const rawRatio = Math.min(1, dist / maxRadiusPx);
  if (rawRatio <= deadzoneRatio || dist < 1e-6) {
    return { x: 0, y: 0, magnitude: 0, sprinting: false };
  }

  // Smoothly rescale (deadzone..1) -> (0..1) for crisp micro-adjustments
  const scaledMag = (rawRatio - deadzoneRatio) / (1 - deadzoneRatio);
  const nx = (dxPixels / dist) * scaledMag;
  const ny = (-dyPixels / dist) * scaledMag;

  return {
    x: nx,
    y: ny,
    magnitude: scaledMag,
    sprinting: rawRatio >= sprintThreshold,
  };
}

/**
 * Merges keyboard digital axes with mobile analog/button inputs cleanly so both work simultaneously.
 */
export function mergeDrivingInputs(
  keyThrottle: number,
  keyBrake: number,
  keySteer: number,
  keyHandbrake: boolean,
  mobile: MobileInputState,
): { throttle: number; brakeReverse: number; steer: number; handbrake: boolean } {
  const throttle = Math.min(1, keyThrottle + (mobile.throttleHeld ? 1 : 0));
  const brakeReverse = Math.min(1, keyBrake + (mobile.brakeHeld ? 1 : 0));
  const mobileSteer = (mobile.steerLeftHeld ? 1 : 0) - (mobile.steerRightHeld ? 1 : 0);
  const steer = Math.max(-1, Math.min(1, keySteer + mobileSteer));
  const handbrake = keyHandbrake || mobile.handbrakeHeld;
  return { throttle, brakeReverse, steer, handbrake };
}
