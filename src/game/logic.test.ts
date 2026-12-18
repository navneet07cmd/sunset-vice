import test from 'node:test';
import assert from 'node:assert/strict';
import {
  WantedManager,
  LOS_COOLDOWN_SECONDS,
  isPositionOutOfCameraView,
} from './wantedManager';
import {
  VEHICLE_SPECS,
  createVehicleBody,
  stepVehiclePhysics,
  computeLeftDoorExitPosition,
  computeVehicleHijackExitPosition,
  resolveVehiclePairCollision,
  getVehicleGearLabel,
} from './vehiclePhysics';
import { WeaponSystem, HealthComponent, WEAPON_SPECS } from './weapons';
import {
  CITY_BUILDINGS,
  createTrafficLightController,
  stepTrafficLights,
  getLightColorForAxis,
  resolveCircleBuildings,
  hasLineOfSight,
  SIDEWALK_LOOPS,
} from './cityLayout';

test('WantedManager singleton escalates 0 -> 5 stars and decays after 30s out of LOS', () => {
  const wm = WantedManager.getInstance();
  assert.equal(wm, WantedManager.getInstance());
  wm.reset();
  assert.equal(wm.stars, 0);

  // Stealing a car triggers 1 star immediately
  const stealRes = wm.reportCrime('steal_car', { x: 10, z: 20 });
  assert.equal(stealRes.starIncreased, true);
  assert.equal(wm.stars, 1);

  // Repeatedly damaging/killing police escalates all the way to 5 stars
  for (let i = 0; i < 6; i++) {
    wm.reportCrime('kill_police', { x: 10, z: 20 });
  }
  assert.equal(wm.stars, 5);
  const cfg5 = wm.getEscalationConfig();
  assert.ok(cfg5.maxActiveUnits >= 8);
  assert.ok(cfg5.allowedArchetypes.includes('swat'));

  // Staying out of LOS for 29s does not yet drop a star
  wm.update(29, { x: 50, z: 50 }, false, 10);
  assert.equal(wm.stars, 5);
  assert.equal(wm.inLineOfSight, false);

  // Crossing 30s drops 1 star
  const dropRes = wm.update(1.5, { x: 50, z: 50 }, false, 10);
  assert.equal(dropRes.starDropped, true);
  assert.equal(wm.stars, 4);

  // Regaining police LOS resets evasion timer
  wm.update(1.0, { x: 52, z: 50 }, true, 4);
  assert.equal(wm.inLineOfSight, true);
  assert.equal(wm.outOfSightTimer, 0);
  assert.equal(wm.lastKnownPlayerPos.x, 52);

  // Reset to 1 star and verify full clear after 30s hidden
  wm.reset();
  wm.reportCrime('damage_npc', { x: 0, z: 0 });
  assert.equal(wm.stars, 1);
  wm.update(LOS_COOLDOWN_SECONDS + 0.1, { x: 40, z: 40 }, false, 1);
  assert.equal(wm.stars, 0);
});

test('isPositionOutOfCameraView filters spawns behind/outside camera FOV', () => {
  const camPos = { x: 0, z: 0 };
  const camFwd = { x: 0, z: -1 }; // looking North

  // Directly in front at 45m -> inside view -> false
  assert.equal(isPositionOutOfCameraView({ x: 0, z: -45 }, camPos, camFwd), false);
  // Behind camera at 45m -> outside view -> true
  assert.equal(isPositionOutOfCameraView({ x: 0, z: 45 }, camPos, camFwd), true);
  // Too close behind camera -> false
  assert.equal(isPositionOutOfCameraView({ x: 0, z: 10 }, camPos, camFwd), false);
});

test('VehiclePhysics supports acceleration, reverse, steering, handbrake drift, impulse collisions, and driver exits', () => {
  const spec = VEHICLE_SPECS.sports;
  const body = createVehicleBody(-24, 24, 0); // on open road facing North (-Z)

  // Accelerate forward for 1.5s
  for (let i = 0; i < 30; i++) {
    stepVehiclePhysics(body, spec, { throttle: 1, brakeReverse: 0, steer: 0, handbrake: false }, 0.05);
  }
  assert.ok(body.forwardSpeed > 15, 'vehicle should accelerate smoothly');
  assert.ok(body.z < 10, 'vehicle facing North should move in -Z');
  assert.notEqual(getVehicleGearLabel(body.forwardSpeed), 'R');

  // Handbrake drift while turning left builds lateral slip
  for (let i = 0; i < 12; i++) {
    stepVehiclePhysics(body, spec, { throttle: 0.4, brakeReverse: 0, steer: 1, handbrake: true }, 0.05);
  }
  assert.ok(Math.abs(body.lateralSpeed) > 1.0, 'handbrake turn should produce lateral drift slip');
  assert.ok(body.yaw > 0.2, 'steering left should rotate yaw CCW');

  // Brake to stop then reverse
  const revBody = createVehicleBody(-24, 24, 0);
  for (let i = 0; i < 20; i++) {
    stepVehiclePhysics(revBody, spec, { throttle: 0, brakeReverse: 1, steer: 0, handbrake: false }, 0.05);
  }
  assert.ok(revBody.forwardSpeed < -2, 'holding brake/reverse from rest should reverse');
  assert.equal(getVehicleGearLabel(revBody.forwardSpeed), 'R');

  // Clean left-door exit position on open road facing North (yaw=0 -> left is -X)
  const parked = createVehicleBody(-24, 24, 0);
  const exit = computeLeftDoorExitPosition(parked, spec);
  assert.ok(exit.x < parked.x - 1.5, 'left door exit should place player to driver left (-X)');

  // Hijack exit places ejected NPC driver on opposite door from player
  const hijackExit = computeVehicleHijackExitPosition(parked, spec, -27, 24);
  assert.ok(hijackExit.x > parked.x + 1.5, 'ejected driver should exit opposite side from left-approaching player');

  // Impulse-based vehicle-to-vehicle collision transfers momentum & separates hulls
  const carA = createVehicleBody(-24, 24, 0);
  carA.vz = -18;
  const carB = createVehicleBody(-22.8, 21.6, Math.PI * 0.45);
  const pairOutcome = resolveVehiclePairCollision(carA, VEHICLE_SPECS.muscle, carB, VEHICLE_SPECS.sedan);
  assert.equal(pairOutcome.collided, true);
  assert.ok(pairOutcome.impactSpeed > 5, 'ramming should register high impact speed');
  assert.ok(carB.vz < -2, 'target car must receive forward momentum impulse');
  assert.ok(Math.abs(carB.yaw - Math.PI * 0.45) > 0.001, 'off-center crash should induce realistic yaw deflection');
});

test('WeaponSystem handles ADS spread, ammo consumption, reload, and HealthComponent ragdoll KO', () => {
  const weapons = new WeaponSystem();
  const adsShot = weapons.tryFire(true);
  assert.equal(adsShot.fired, true);
  assert.equal(weapons.getSlot().ammoInMag, WEAPON_SPECS.sidearm.magSize - 1);

  // ADS spread is tighter than hip spread
  weapons.reset();
  const hipShot = weapons.tryFire(false);
  assert.ok(adsShot.spread < hipShot.spread, 'ADS should tighten shot spread');

  // Empty magazine triggers auto-reload and restores full mag after reloadTime
  for (let i = 0; i < WEAPON_SPECS.sidearm.magSize; i++) {
    weapons.update(0.3);
    weapons.tryFire(true);
  }
  assert.equal(weapons.isReloading, true);
  const reloadRes = weapons.update(WEAPON_SPECS.sidearm.reloadTime + 0.1);
  assert.equal(reloadRes.reloadCompleted, true);
  assert.equal(weapons.getSlot().ammoInMag, WEAPON_SPECS.sidearm.magSize);

  // HealthComponent triggers ragdoll when HP reaches 0
  const npcHealth = new HealthComponent(60, 0);
  const hit1 = npcHealth.takeDamage(35, 2, -1);
  assert.equal(hit1.justDied, false);
  assert.equal(npcHealth.ragdollTriggered, false);

  const hit2 = npcHealth.takeDamage(35, 4, -2);
  assert.equal(hit2.justDied, true);
  assert.equal(npcHealth.hp, 0);
  assert.equal(npcHealth.isDead, true);
  assert.equal(npcHealth.ragdollTriggered, true);

  // Free-hand holster mode blocks firing and reloading; selecting a weapon draws it again
  weapons.reset();
  assert.equal(weapons.holstered, false);
  assert.equal(weapons.toggleHolster(), true);
  assert.equal(weapons.holstered, true);
  assert.equal(weapons.tryFire(false).fired, false);
  assert.equal(weapons.startReload(), false);
  assert.equal(weapons.selectWeapon('carbine'), true);
  assert.equal(weapons.holstered, false);
  assert.equal(weapons.activeWeapon, 'carbine');
});

test('CityLayout traffic lights cycle cleanly, buildings block LOS, and plaza props collide', () => {
  const tl = createTrafficLightController();
  assert.equal(getLightColorForAxis(tl.phase, 'ns'), 'green');
  assert.equal(getLightColorForAxis(tl.phase, 'ew'), 'red');

  stepTrafficLights(tl, tl.greenDuration + 0.1);
  assert.equal(getLightColorForAxis(tl.phase, 'ns'), 'yellow');
  assert.equal(getLightColorForAxis(tl.phase, 'ew'), 'red');

  stepTrafficLights(tl, tl.yellowDuration + 0.1);
  assert.equal(getLightColorForAxis(tl.phase, 'ns'), 'red');
  assert.equal(getLightColorForAxis(tl.phase, 'ew'), 'green');

  // Building collision pushes actor out of Sunset Spire
  const spire = CITY_BUILDINGS[0];
  const pushed = resolveCircleBuildings(spire.x, spire.z, 0.5);
  assert.equal(pushed.hit, true);

  // Plaza reflecting pool prop is solid
  const poolHit = resolveCircleBuildings(0, 9.2, 0.5);
  assert.equal(poolHit.hit, true);

  // LOS across Sunset Spire is blocked; LOS down open road x=-24 is clear
  assert.equal(hasLineOfSight(spire.x, spire.z - 20, spire.x, spire.z + 20), false);
  assert.equal(hasLineOfSight(-24, -60, -24, 60), true);

  // Sidewalk loops exist for all 9 blocks
  assert.equal(SIDEWALK_LOOPS.length, 9);
});
