import test from 'node:test';
import assert from 'node:assert/strict';
import { STORY_MISSIONS, StoryMissionManager } from './storyMissions';

test('StoryMissionManager progresses cleanly through all 6 varied Patna story missions and awards cash', () => {
  const sm = new StoryMissionManager();
  sm.reset();

  assert.equal(sm.missionIndex, 0);
  assert.equal(sm.campaignComplete, false);
  assert.equal(STORY_MISSIONS.length, 6);

  // Mission 1: Enter vehicle -> Drive to Bihar Motors
  let res = sm.update({
    dt: 0.1,
    playerX: -10,
    playerZ: 32,
    isDriving: false,
    isDrivingMissionVehicle: false,
    missionVehiclePos: null,
    wantedStars: 0,
    activeMissionTargetsRemaining: 0,
  });
  assert.equal(res.stepChanged, false);

  res = sm.update({
    dt: 0.1,
    playerX: -6.8,
    playerZ: 29.4,
    isDriving: true,
    isDrivingMissionVehicle: false,
    missionVehiclePos: null,
    wantedStars: 0,
    activeMissionTargetsRemaining: 0,
  });
  assert.equal(res.stepChanged, true);
  assert.equal(sm.stepIndex, 1);

  res = sm.update({
    dt: 0.1,
    playerX: -24,
    playerZ: -4,
    isDriving: true,
    isDrivingMissionVehicle: false,
    missionVehiclePos: null,
    wantedStars: 0,
    activeMissionTargetsRemaining: 0,
  });
  assert.equal(res.missionCompleted, true);
  assert.equal(res.rewardEarned, 1000);
  assert.equal(sm.missionIndex, 1);

  // Mission 2: Timed Riverfront Sprint (test timer countdown & reset, then completion)
  res = sm.update({
    dt: 0.1,
    playerX: -24,
    playerZ: -4,
    isDriving: true,
    isDrivingMissionVehicle: false,
    missionVehiclePos: null,
    wantedStars: 0,
    activeMissionTargetsRemaining: 0,
  });
  assert.equal(sm.timerActive, true);
  assert.ok(sm.timeRemainingSec > 49);

  // Let timer expire on step 2 -> resets cleanly to step 0
  sm.update({
    dt: 0.1,
    playerX: -48,
    playerZ: 72,
    isDriving: true,
    isDrivingMissionVehicle: false,
    missionVehiclePos: null,
    wantedStars: 0,
    activeMissionTargetsRemaining: 0,
  });
  assert.equal(sm.stepIndex, 1);
  res = sm.update({
    dt: 51,
    playerX: -40,
    playerZ: 72,
    isDriving: true,
    isDrivingMissionVehicle: false,
    missionVehiclePos: null,
    wantedStars: 0,
    activeMissionTargetsRemaining: 0,
  });
  assert.equal(res.timedOutReset, true);
  assert.equal(sm.stepIndex, 0);

  // Now complete all 3 race checkpoints in time
  const m2Coords = [
    { x: -48, z: 72 },
    { x: 0, z: 72 },
    { x: 64, z: 72 },
  ];
  for (let i = 0; i < m2Coords.length; i++) {
    res = sm.update({
      dt: 0.5,
      playerX: m2Coords[i].x,
      playerZ: m2Coords[i].z,
      isDriving: true,
      isDrivingMissionVehicle: false,
      missionVehiclePos: null,
      wantedStars: 0,
      activeMissionTargetsRemaining: 0,
    });
    assert.equal(res.stepChanged, true);
  }
  assert.equal(res.missionCompleted, true);
  assert.equal(res.rewardEarned, 1800);
  assert.equal(sm.missionIndex, 2);

  // Mission 3: Hijack Syndicate Sabre Turbo -> Deliver to Digha Ghat Club
  const spawnCarRes = sm.update({
    dt: 0.1,
    playerX: 64,
    playerZ: 72,
    isDriving: true,
    isDrivingMissionVehicle: false,
    missionVehiclePos: null,
    wantedStars: 0,
    activeMissionTargetsRemaining: 0,
  });
  assert.ok(spawnCarRes.spawnVehicle, 'Mission 3 should request spawning the Syndicate Sabre Turbo');

  // Hijack it
  res = sm.update({
    dt: 0.1,
    playerX: -48,
    playerZ: -24,
    isDriving: true,
    isDrivingMissionVehicle: true,
    missionVehiclePos: { x: -48, z: -24 },
    wantedStars: 0,
    activeMissionTargetsRemaining: 0,
  });
  assert.equal(res.stepChanged, true);

  // Reaching delivery point WITHOUT the mission vehicle does NOT complete step
  res = sm.update({
    dt: 0.1,
    playerX: -44,
    playerZ: 24,
    isDriving: false,
    isDrivingMissionVehicle: false,
    missionVehiclePos: { x: -48, z: -24 },
    wantedStars: 0,
    activeMissionTargetsRemaining: 0,
  });
  assert.equal(res.missionCompleted, false);

  // Delivering WITH the mission vehicle completes Mission 3
  res = sm.update({
    dt: 0.1,
    playerX: -44,
    playerZ: 24,
    isDriving: true,
    isDrivingMissionVehicle: true,
    missionVehiclePos: { x: -44, z: 24 },
    wantedStars: 0,
    activeMissionTargetsRemaining: 0,
  });
  assert.equal(res.missionCompleted, true);
  assert.equal(res.rewardEarned, 2200);
  assert.equal(sm.missionIndex, 3);

  // Mission 4: Patna Chai Ambush
  sm.update({
    dt: 0.1,
    playerX: 26,
    playerZ: 6,
    isDriving: false,
    isDrivingMissionVehicle: false,
    missionVehiclePos: null,
    wantedStars: 0,
    activeMissionTargetsRemaining: 0,
  });
  const ambushSpawn = sm.update({
    dt: 0.1,
    playerX: 26,
    playerZ: 6,
    isDriving: false,
    isDrivingMissionVehicle: false,
    missionVehiclePos: null,
    wantedStars: 0,
    activeMissionTargetsRemaining: 0,
  });
  assert.equal(ambushSpawn.spawnTargets?.length, 3);
  res = sm.update({
    dt: 0.1,
    playerX: 28,
    playerZ: 6,
    isDriving: false,
    isDrivingMissionVehicle: false,
    missionVehiclePos: null,
    wantedStars: 0,
    activeMissionTargetsRemaining: 0,
  });
  assert.equal(res.missionCompleted, true);
  assert.equal(res.refillArmor, true);
  assert.equal(sm.missionIndex, 4);

  // Mission 5: Lose the Patna Heat
  res = sm.update({
    dt: 0.1,
    playerX: 28,
    playerZ: 6,
    isDriving: true,
    isDrivingMissionVehicle: false,
    missionVehiclePos: null,
    wantedStars: 0,
    activeMissionTargetsRemaining: 0,
  });
  assert.equal(res.enforceMinWantedStars, 2);
  res = sm.update({
    dt: 0.1,
    playerX: 28,
    playerZ: 6,
    isDriving: true,
    isDrivingMissionVehicle: false,
    missionVehiclePos: null,
    wantedStars: 0,
    activeMissionTargetsRemaining: 0,
  });
  assert.equal(res.missionCompleted, true);
  assert.equal(sm.missionIndex, 5);

  // Mission 6: Sunset Over Ganga Boss Finale
  sm.update({
    dt: 0.1,
    playerX: -5,
    playerZ: -24,
    isDriving: false,
    isDrivingMissionVehicle: false,
    missionVehiclePos: null,
    wantedStars: 0,
    activeMissionTargetsRemaining: 0,
  });
  const bossSpawn = sm.update({
    dt: 0.1,
    playerX: -5,
    playerZ: -24,
    isDriving: false,
    isDrivingMissionVehicle: false,
    missionVehiclePos: null,
    wantedStars: 0,
    activeMissionTargetsRemaining: 0,
  });
  assert.equal(bossSpawn.spawnTargets?.length, 4);
  assert.equal(bossSpawn.spawnTargets?.[0].isBoss, true);

  sm.update({
    dt: 0.1,
    playerX: -5,
    playerZ: -30,
    isDriving: false,
    isDrivingMissionVehicle: false,
    missionVehiclePos: null,
    wantedStars: 0,
    activeMissionTargetsRemaining: 0,
  });
  const finale = sm.update({
    dt: 0.1,
    playerX: 0,
    playerZ: 18,
    isDriving: false,
    isDrivingMissionVehicle: false,
    missionVehiclePos: null,
    wantedStars: 0,
    activeMissionTargetsRemaining: 0,
  });
  assert.equal(finale.missionCompleted, true);
  assert.equal(finale.campaignCompleted, true);
  assert.equal(finale.rewardEarned, 5000);
  assert.equal(sm.campaignComplete, true);
});
